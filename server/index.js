import 'dotenv/config';
import express from "express";
import cors from "cors";
import axios from "axios";
import {KIBANA_CLIENT, KIBANA_INDEX} from "./constants/constants.js";
import { getFile, getFileContent, getGitDiffs } from "./utils/GitHelper.js";
import { getAllLogs, getLog, getTopFiles } from "./utils/LogsHelper.js";
import {generate, generate_dsl} from './utils/VertexAIHelper.js'
import bodyParser from "body-parser";
import {diffs, files, stacktrace, prompt} from "./utils/Prompts.js";
import { classifyByStacktrace, TEAMS } from "./constants/teams.js";


const app = express();
const jsonParser = bodyParser.json()

app.use(cors());

// PUBLIC APIS:
// 1. To fetch all logs
app.get('/logs', jsonParser, async (req, res) => {
    const query = req.body.query;
    const noOfLogs = 10;
    try {
        const dslQuery = await generate_dsl(query);

        const kibanaRequestBody = `${KIBANA_INDEX}\n{"version":true,"size":${noOfLogs},"sort":[{"@timestamp":{"order":"asc","unmapped_type":"boolean"}}],"_source":{"excludes":[]},"stored_fields":["*"],"script_fields":{},"docvalue_fields":[{"field":"@timestamp","format":"date_time"}],"query":${JSON.stringify(dslQuery.dsl.query)},"highlight":{"pre_tags":["@kibana-highlighted-field@"],"post_tags":["@/kibana-highlighted-field@"],"fields":{"*":{}},"fragment_size":2147483647},"timeout":"30000ms"}\n`;
        console.log("dsl -- req: ", kibanaRequestBody);


        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", kibanaRequestBody);
        return res.json(response.data);
    } catch (error) {
        // if error fetching the data from kibana
        console.log("----- ERROR -----", error);

        const response = getAllLogs();
        return res.json(response);
    }
})

// 2. Analyze the log by agent
app.get("/analyze/:digest", async (req, res) => {
    const digestId = req.params.digest;

    try {
        const logDoc = await getLog(digestId);

        const firstOcc = logDoc._source["@timestamp"];
        const stacktrace = logDoc._source.exception.stacktrace;

        const top5Files = getTopFiles(stacktrace, 5);

        if (top5Files.length === 0) {
            return res.status(422).json({
                error: "No Java source files found in stack trace. This may be a frontend/JavaScript error that cannot be correlated with Java git history."
            });
        }

        const diffs = await getGitDiffs(top5Files, firstOcc);

        const fileContents = await getFileContent(top5Files);

        const MAX_DIFF_CHARS = 3000;
        const processedDiffs = diffs
            .slice(0, 10)
            .map((diff, i) => `DIFF ${i+1}: (${diff.jira})\n${diff.diff.slice(0, MAX_DIFF_CHARS)}`);
        const resp = await generate(prompt, stacktrace, fileContents, processedDiffs);

        return res.json({agentResponse: resp, context: {
            prompt, stacktrace, fileContents, processedDiffs
        }});
    } catch (error) {
        console.log(error);
        return res.status(400).json(error);
    }
})

// fetch errors that appeared in the recent window but NOT in the equivalent previous window
app.get('/new-errors', async (req, res) => {
    // Accept minutes (preferred) or hours (legacy) â€” default 15 minutes
    const minutes  = parseInt(req.query.minutes) || (parseInt(req.query.hours) * 60) || 15;
    const envs     = req.query.envs ? req.query.envs.split(',').filter(Boolean) : [];
    const now      = Date.now();
    const recentFrom = now - minutes * 60_000;
    const prevFrom   = now - minutes * 2 * 60_000;

    const existsFilter = { exists: { field: "exception.digest" } };
    const baseFilters = [existsFilter];
    if (envs.length > 0) {
        baseFilters.push({
            bool: {
                should: envs.map(e => ({ term: { "env.id.keyword": e } })),
                minimum_should_match: 1
            }
        });
    }

    // Two searches in one _msearch call: recent period + previous period
    const recentBody = {
        size: 0,
        query: { bool: { filter: [...baseFilters, { range: { "@timestamp": { gte: recentFrom, lte: now, format: "epoch_millis" } } }] } },
        aggs: {
            by_class: {
                terms: { field: "exception.exception_class.keyword", size: 200 },
                aggs: {
                    digests: {
                        terms: { field: "exception.digest.keyword", size: 100, order: { _count: "desc" } },
                        aggs: {
                            first_seen: { min: { field: "@timestamp" } },
                            sample: { top_hits: { size: 1, _source: ["exception.exception_class", "exception.stacktrace", "logger_name"] } },
                            envs: { terms: { field: "env.id.keyword", size: 30 } }
                        }
                    }
                }
            }
        }
    };

    const prevBody = {
        size: 0,
        query: { bool: { filter: [...baseFilters, { range: { "@timestamp": { gte: prevFrom, lte: recentFrom, format: "epoch_millis" } } }] } },
        aggs: {
            digests: { terms: { field: "exception.digest.keyword", size: 500 } }
        }
    };

    const requestBody = `${KIBANA_INDEX}\n${JSON.stringify(recentBody)}\n${KIBANA_INDEX}\n${JSON.stringify(prevBody)}\n`;

    try {
        console.log("--- new-errors: calling kibana ---");
        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);

        const recentResp = response.data.responses[0];
        const prevResp   = response.data.responses[1];

        if (recentResp.error) {
            console.log("new-errors kibana recent error:", JSON.stringify(recentResp.error));
            return res.json({ flat: [], grouped: [] });
        }
        if (prevResp.error) {
            console.log("new-errors kibana prev error:", JSON.stringify(prevResp.error));
        }

        const classBuckets = recentResp.aggregations?.by_class?.buckets || [];
        const prevBuckets   = prevResp.aggregations?.digests?.buckets   || [];
        const prevDigests   = new Set(prevBuckets.map(b => b.key));

        console.log(`new-errors (${minutes}m window): ${classBuckets.length} class buckets, ${prevBuckets.length} previous digests`);

        // Build grouped structure
        const grouped = [];
        const flat = [];

        for (const classBucket of classBuckets) {
            const digestBuckets = classBucket.digests?.buckets || [];
            const newDigests = digestBuckets.filter(b => !prevDigests.has(b.key));
            if (newDigests.length === 0) continue;

            const digests = newDigests.map(b => {
                const src = b.sample?.hits?.hits[0]?._source || {};
                const st = src.exception?.stacktrace || '';
                const item = {
                    digest:         b.key,
                    count:          b.doc_count,
                    firstSeen:      b.first_seen.value,
                    exceptionClass: src.exception?.exception_class || classBucket.key,
                    logger:         src.logger_name || '',
                    envs:           (b.envs?.buckets || []).map(e => e.key),
                    teamId:         classifyByStacktrace(st),
                };
                flat.push(item);
                return item;
            });

            grouped.push({
                exceptionClass: classBucket.key,
                totalCount: newDigests.reduce((s, b) => s + b.doc_count, 0),
                firstSeen: Math.min(...newDigests.map(b => b.first_seen.value)),
                digests,
            });
        }

        // Sort flat by count desc, limit to 50
        flat.sort((a, b) => b.count - a.count);

        return res.json({ flat: flat.slice(0, 50), grouped });
    } catch (error) {
        console.log("Error fetching new errors:", error.message);
        return res.json({ flat: [], grouped: [] });
    }
})

// fetch distinct environments from Kibana
app.get('/environments', async (req, res) => {
    const requestBody = `${KIBANA_INDEX}\n{"size":0,"aggs":{"envs":{"terms":{"field":"env.id.keyword","size":200}}}}\n`;
    try {
        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);
        const buckets = response.data.responses[0].aggregations?.envs?.buckets || [];
        const envs = buckets.map(b => b.key).filter(Boolean).sort();
        return res.json(envs);
    } catch (error) {
        console.log("Error fetching environments:", error.message);
        return res.json([]);
    }
})

// Dashboard stats endpoint
app.get('/dashboard/stats', async (req, res) => {
    const minutes = parseInt(req.query.minutes) || 60;
    const statusFilter = req.query.statusFilter || ''; // '4xx', '5xx', or ''
    const now = Date.now();
    const from = now - minutes * 60_000;

    // Dynamic interval based on window
    let interval;
    if (minutes <= 60) interval = '5m';
    else if (minutes <= 360) interval = '1h';
    else if (minutes <= 1440) interval = '6h';
    else interval = '1d';

    const existsFilter = { exists: { field: "exception.digest" } };
    const timeRange = { range: { "@timestamp": { gte: from, lte: now, format: "epoch_millis" } } };

    const filters = [existsFilter, timeRange];
    if (statusFilter === '4xx') {
        filters.push({
            bool: {
                should: [
                    { regexp: { "exception.exception_class": ".*4[0-9][0-9].*" } },
                    { regexp: { "exception.stacktrace": ".*4[0-9][0-9].*" } },
                    { wildcard: { "exception.exception_class.keyword": "*ClientError*" } },
                    { wildcard: { "exception.exception_class.keyword": "*HttpClient*" } },
                    { wildcard: { "exception.exception_class.keyword": "*BadRequest*" } },
                    { wildcard: { "exception.exception_class.keyword": "*NotFound*" } },
                    { wildcard: { "exception.exception_class.keyword": "*Unauthorized*" } },
                    { wildcard: { "exception.exception_class.keyword": "*Forbidden*" } },
                ],
                minimum_should_match: 1
            }
        });
    } else if (statusFilter === '5xx') {
        filters.push({
            bool: {
                should: [
                    { regexp: { "exception.exception_class": ".*5[0-9][0-9].*" } },
                    { regexp: { "exception.stacktrace": ".*5[0-9][0-9].*" } },
                    { wildcard: { "exception.exception_class.keyword": "*ServerError*" } },
                    { wildcard: { "exception.exception_class.keyword": "*HttpServer*" } },
                    { wildcard: { "exception.exception_class.keyword": "*InternalServer*" } },
                    { wildcard: { "exception.exception_class.keyword": "*ServiceUnavailable*" } },
                    { wildcard: { "exception.exception_class.keyword": "*GatewayTimeout*" } },
                ],
                minimum_should_match: 1
            }
        });
    }

    const body = {
        size: 0,
        query: { bool: { filter: filters } },
        aggs: {
            uniqueDigests: { cardinality: { field: "exception.digest.keyword" } },
            errorTrend: {
                date_histogram: { field: "@timestamp", interval: interval, min_doc_count: 0, extended_bounds: { min: from, max: now } }
            },
            topExceptions: {
                terms: { field: "exception.exception_class.keyword", size: 10 },
                aggs: {
                    last_seen: { max: { field: "@timestamp" } },
                    sample_digest: { top_hits: { size: 1, _source: ["exception.digest"] } }
                }
            },
            topEnvironments: {
                terms: { field: "env.id.keyword", size: 10 }
            },
            by_digest_team: {
                terms: { field: "exception.digest.keyword", size: 200 },
                aggs: {
                    sample: { top_hits: { size: 1, _source: ["exception.stacktrace"] } }
                }
            }
        }
    };

    const requestBody = `${KIBANA_INDEX}\n${JSON.stringify(body)}\n`;

    try {
        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);
        const resp = response.data.responses[0];

        if (resp.error) {
            console.log("dashboard stats error:", JSON.stringify(resp.error));
            return res.json({ totalErrors: 0, uniqueDigests: 0, errorTrend: [], topExceptions: [], topEnvironments: [], errorsByTeam: {} });
        }

        const totalErrors = resp.hits.total || 0;
        const uniqueDigests = resp.aggregations?.uniqueDigests?.value || 0;

        const errorTrend = (resp.aggregations?.errorTrend?.buckets || []).map(b => ({
            timestamp: b.key,
            count: b.doc_count,
        }));

        const topExceptions = (resp.aggregations?.topExceptions?.buckets || []).map(b => ({
            exceptionClass: b.key,
            count: b.doc_count,
            lastSeen: b.last_seen?.value,
            digest: b.sample_digest?.hits?.hits[0]?._source?.exception?.digest || null,
        }));

        const topEnvironments = (resp.aggregations?.topEnvironments?.buckets || []).map(b => ({
            env: b.key,
            count: b.doc_count,
        }));

        // Classify by team using stacktrace
        const errorsByTeam = {};
        for (const b of (resp.aggregations?.by_digest_team?.buckets || [])) {
            const st = b.sample?.hits?.hits[0]?._source?.exception?.stacktrace || '';
            const teamId = classifyByStacktrace(st);
            errorsByTeam[teamId] = (errorsByTeam[teamId] || 0) + b.doc_count;
        }

        return res.json({ totalErrors, uniqueDigests, errorTrend, topExceptions, topEnvironments, errorsByTeam });
    } catch (error) {
        console.log("Error fetching dashboard stats:", error.message);
        return res.json({ totalErrors: 0, uniqueDigests: 0, errorTrend: [], topExceptions: [], topEnvironments: [], errorsByTeam: {} });
    }
});

// Error trend sparklines
app.post('/error-trends', jsonParser, async (req, res) => {
    const { digests = [], minutes = 15, buckets = 12 } = req.body;
    if (digests.length === 0) return res.json({});

    const now = Date.now();
    const from = now - minutes * 60_000;
    const interval = Math.max(Math.floor(minutes / buckets), 1) + 'm';

    // Build one search per digest
    let requestBody = '';
    for (const digest of digests.slice(0, 20)) {
        const body = {
            size: 0,
            query: {
                bool: {
                    filter: [
                        { term: { "exception.digest.keyword": digest } },
                        { range: { "@timestamp": { gte: from, lte: now, format: "epoch_millis" } } }
                    ]
                }
            },
            aggs: {
                trend: {
                    date_histogram: { field: "@timestamp", interval: interval, min_doc_count: 0, extended_bounds: { min: from, max: now } }
                }
            }
        };
        requestBody += `${KIBANA_INDEX}\n${JSON.stringify(body)}\n`;
    }

    try {
        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);
        const result = {};
        const responses = response.data.responses || [];
        digests.slice(0, 20).forEach((digest, i) => {
            const r = responses[i];
            if (r && !r.error) {
                result[digest] = (r.aggregations?.trend?.buckets || []).map(b => b.doc_count);
            } else {
                result[digest] = [];
            }
        });
        return res.json(result);
    } catch (error) {
        console.log("Error fetching error trends:", error.message);
        return res.json({});
    }
});

// Error detail endpoint
app.get('/error/:digest/detail', async (req, res) => {
    const digest = req.params.digest;
    const now = Date.now();
    const from24h = now - 24 * 60 * 60_000;

    const body = {
        size: 0,
        query: {
            bool: {
                filter: [
                    { term: { "exception.digest.keyword": digest } }
                ]
            }
        },
        aggs: {
            total_count: { value_count: { field: "@timestamp" } },
            first_seen: { min: { field: "@timestamp" } },
            last_seen: { max: { field: "@timestamp" } },
            environments: { terms: { field: "env.id.keyword", size: 50 } },
            trend: {
                date_histogram: {
                    field: "@timestamp",
                    interval: "1h",
                    min_doc_count: 0,
                    extended_bounds: { min: from24h, max: now }
                }
            },
            recent: {
                top_hits: {
                    size: 10,
                    sort: [{ "@timestamp": { order: "desc" } }],
                    _source: ["@timestamp", "env.id", "artifact.version", "mdc", "exception", "logger_name"]
                }
            },
            sample: {
                top_hits: {
                    size: 1,
                    _source: ["exception", "logger_name"]
                }
            }
        }
    };

    const requestBody = `${KIBANA_INDEX}\n${JSON.stringify(body)}\n`;

    try {
        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);
        const resp = response.data.responses[0];

        if (resp.error) {
            console.log("error detail error:", JSON.stringify(resp.error));
            return res.status(500).json({ error: "Failed to fetch error detail" });
        }

        const aggs = resp.aggregations || {};
        const sampleDoc = aggs.sample?.hits?.hits[0]?._source || {};

        const result = {
            digest,
            exceptionClass: sampleDoc.exception?.exception_class || 'Unknown',
            stacktrace: sampleDoc.exception?.stacktrace || '',
            logger: sampleDoc.logger_name || '',
            totalCount: aggs.total_count?.value || 0,
            firstSeen: aggs.first_seen?.value || null,
            lastSeen: aggs.last_seen?.value || null,
            environments: (aggs.environments?.buckets || []).map(b => ({ env: b.key, count: b.doc_count })),
            trend: (aggs.trend?.buckets || []).map(b => ({ timestamp: b.key, count: b.doc_count })),
            recentOccurrences: (aggs.recent?.hits?.hits || []).map(h => ({
                timestamp: h._source["@timestamp"],
                env: h._source["env.id"],
                company: h._source.mdc?.company?.id || '',
                artifact: h._source["artifact.version"] || '',
            })),
        };

        return res.json(result);
    } catch (error) {
        console.log("Error fetching error detail:", error.message);
        return res.status(500).json({ error: "Failed to fetch error detail" });
    }
});

// internal api to test kibana logs â€” now supports from/size pagination
app.get('/get-logs', async (req, res) => {
    const fromParam = parseInt(req.query.from) || 0;
    const sizeParam = parseInt(req.query.size) || 10;

    const requestBody = `{"index" : "wfr-*"}\n{"version":true,"size":${sizeParam},"from":${fromParam},"sort":[{"@timestamp":{"order":"asc","unmapped_type":"boolean"}}],"_source":{"excludes":[]},"stored_fields":["*"],"script_fields":{},"docvalue_fields":[{"field":"@timestamp","format":"date_time"}],"query":${req.query.query},"highlight":{"pre_tags":["@kibana-highlighted-field@"],"post_tags":["@/kibana-highlighted-field@"],"fields":{"*":{}},"fragment_size":2147483647},"timeout":"30000ms"}\n`
    console.log(requestBody)
    try {
        console.log("calling kibana api -------- ");

        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);
        console.log(response.data)
        return res.json(response.data);
    } catch (error) {
        console.log("error::", error);
    }

})

// internal api to test agent
app.get('/analyse-stacktrace', async (req, res) => {
    const response = await generate(prompt, stacktrace, files, diffs);
    return res.json(response);
})

// internal api to test dsl agent
app.post('/get-dsl',jsonParser, async (req, res) => {
    const response = await generate_dsl(req.body.query);
    return res.json(response);
})

// â”€â”€ Notification helpers â”€â”€

const KIBANA_BASE_URL = process.env.KIBANA_BASE_URL || 'https://wfrkibana.int.kronos.com';
const APP_URL         = process.env.APP_URL         || 'http://localhost:3000';

// Build a Kibana discover link filtered by exception digest
function kibanaLink(digest, minutes) {
    const timeFrom = minutes ? `now-${minutes}m` : 'now-1h';
    return `${KIBANA_BASE_URL}/app/kibana#/discover?_g=(time:(from:${timeFrom},to:now))&_a=(query:(query_string:(query:'exception.digest:%22${digest}%22')))`;
}

// Build and send one MS Teams MessageCard per error (separate messages)
async function sendTeamsCard(webhookUrl, { teamLabel, teamColor, windowLabel, errors, minutes, isAutoAlert }) {
    const titlePrefix = isAutoAlert ? '\u26A0\uFE0F AUTO ALERT' : '\u{1F6A8} Error Alert';

    for (const err of errors.slice(0, 8)) {
        const shortName = err.exceptionClass?.split('.')?.pop() || 'Unknown';
        const fullClass = err.exceptionClass || 'Unknown';

        // --- Facts row (structured key-value pairs) ---
        const facts = [
            { name: "\u{1F534} Exception Class", value: fullClass },
            { name: "\u{1F4C8} Occurrences",     value: `**${err.count}**` },
        ];

        if (err.logger) {
            facts.push({ name: "\u{1F4DD} Logger", value: err.logger });
        }
        if (err.environments && err.environments.length > 0) {
            facts.push({ name: "\u{1F30D} Environments", value: err.environments.join(' \u00B7 ') });
        }
        if (err.artifact) {
            facts.push({ name: "\u{1F4E6} Artifact", value: err.artifact });
        }
        if (err.firstSeen) {
            facts.push({ name: "\u{1F552} First Seen", value: new Date(err.firstSeen).toLocaleString() });
        }
        if (err.lastSeen) {
            facts.push({ name: "\u{1F55B} Last Seen", value: new Date(err.lastSeen).toLocaleString() });
        }
        if (err.digest) {
            facts.push({ name: "\u{1F50D} Digest", value: err.digest });
        }

        // --- Sections ---
        const sections = [
            {
                "activityTitle": `**${titlePrefix} \u2014 ${teamLabel}**`,
                "activitySubtitle": `\u{1F534} **${shortName}** \u2014 **${err.count}** occurrences in the last **${windowLabel}**`,
                "activityImage": "https://cdn-icons-png.flaticon.com/512/564/564619.png",
                "facts": facts,
                "markdown": true
            }
        ];

        // Stack trace as a single clean code block in its own section
        if (err.stackSnippet) {
            const traceLines = err.stackSnippet.split('\n').slice(0, 6)
                .map(l => l.trim().substring(0, 150)).join('\n');
            sections.push({
                "title": "\u{1F4DC} Stack Trace",
                "text": "```\n" + traceLines + "\n```",
                "markdown": true
            });
        } else if (err.message) {
            sections.push({
                "title": "\u{1F4AC} Message",
                "text": err.message,
                "markdown": true
            });
        }

        // --- Action buttons for this specific error ---
        const actions = [
            {
                "@type": "OpenUri",
                "name": "\u{1F50E} View in Kibana",
                "targets": [{ "os": "default", "uri": kibanaLink(err.digest, minutes) }]
            },
            {
                "@type": "OpenUri",
                "name": "\u{1F4C4} Error Details",
                "targets": [{ "os": "default", "uri": `${APP_URL}/errors/${err.digest}` }]
            },
            {
                "@type": "OpenUri",
                "name": "\u{1F4CA} Error Monitor",
                "targets": [{ "os": "default", "uri": `${APP_URL}/errors` }]
            }
        ];

        const card = {
            "@type": "MessageCard",
            "@context": "http://schema.org/extensions",
            "themeColor": teamColor,
            "summary": `${titlePrefix}: ${shortName} \u2014 ${err.count} occurrences \u2014 ${teamLabel}`,
            "sections": sections,
            "potentialAction": actions
        };

        await axios.post(webhookUrl, card, { headers: { 'Content-Type': 'application/json' } });

        // Small delay between cards to maintain order in Teams
        if (errors.length > 1) {
            await new Promise(r => setTimeout(r, 800));
        }
    }
}

// Send alert notification (MS Teams, Slack, etc.)
app.post('/notify', jsonParser, async (req, res) => {
    const { channel, webhookUrl, team, errors = [], minutes } = req.body;

    if (!webhookUrl) {
        return res.status(400).json({ error: 'webhookUrl is required' });
    }
    if (!errors.length) {
        return res.status(400).json({ error: 'No errors to report' });
    }

    const windowLabel = minutes < 60 ? `${minutes}m` : `${minutes / 60}h`;
    const teamLabel = team?.label || 'Unknown';
    const teamColor = (team?.color || '#D63333').replace('#', '');

    try {
        if (channel === 'msteams') {
            await sendTeamsCard(webhookUrl, { teamLabel, teamColor, windowLabel, errors, minutes, isAutoAlert: false });
            console.log(`MS Teams notification sent to ${teamLabel} team (${errors.length} errors)`);
            return res.json({ success: true, message: `Notification sent to MS Teams for ${teamLabel} team` });
        }

        if (channel === 'slack') {
            const errorLines = errors.slice(0, 10).map(err => {
                const shortName = err.exceptionClass?.split('.')?.pop() || 'Unknown';
                const kLink = err.digest ? ` â€” <${kibanaLink(err.digest, minutes)}|View in Kibana>` : '';
                return `â€¢ *${shortName}* â€” ${err.count} occurrence${err.count !== 1 ? 's' : ''}${kLink}`;
            });

            const payload = {
                text: `*Error Alert â€” ${teamLabel}*\n${errors.length} exception${errors.length !== 1 ? 's' : ''} in the last ${windowLabel}`,
                blocks: [
                    { type: "header", text: { type: "plain_text", text: `Error Alert â€” ${teamLabel}` } },
                    {
                        type: "section",
                        text: {
                            type: "mrkdwn",
                            text: `${errors.length} exception${errors.length !== 1 ? 's' : ''} in the last ${windowLabel}\n\n${errorLines.join('\n')}${errors.length > 10 ? `\n_...and ${errors.length - 10} more_` : ''}`
                        }
                    },
                    {
                        type: "actions",
                        elements: [
                            { type: "button", text: { type: "plain_text", text: "Open Error Monitor" }, url: `${APP_URL}/errors` }
                        ]
                    }
                ]
            };

            await axios.post(webhookUrl, payload, { headers: { 'Content-Type': 'application/json' } });
            console.log(`Slack notification sent to ${teamLabel} team (${errors.length} errors)`);
            return res.json({ success: true, message: `Notification sent to Slack for ${teamLabel} team` });
        }

        return res.status(400).json({ error: `Unsupported channel: ${channel}. Supported: msteams, slack` });
    } catch (error) {
        console.log("Error sending notification:", error.response?.data || error.message);
        const detail = error.response?.data ? JSON.stringify(error.response.data) : error.message;
        return res.status(502).json({ error: `Failed to send notification: ${detail}` });
    }
});

// â”€â”€ Auto-notification: alert when any error type exceeds a threshold â”€â”€

const AUTO_NOTIFY_WEBHOOK   = process.env.AUTO_NOTIFY_WEBHOOK   || '';
const AUTO_NOTIFY_THRESHOLD = parseInt(process.env.AUTO_NOTIFY_THRESHOLD) || 100;   // occurrence count
const AUTO_NOTIFY_MINUTES   = parseInt(process.env.AUTO_NOTIFY_MINUTES)   || 10;     // time window
const AUTO_NOTIFY_INTERVAL  = parseInt(process.env.AUTO_NOTIFY_INTERVAL)  || 120;    // check every N seconds
const AUTO_NOTIFY_COOLDOWN  = parseInt(process.env.AUTO_NOTIFY_COOLDOWN)  || 30;     // don't re-alert same digest for N minutes

// Track digests we've already alerted on to avoid spamming
const notifiedDigests = new Map(); // digest -> timestamp of last notification

async function autoNotifyCheck() {
    if (!AUTO_NOTIFY_WEBHOOK) return;

    const now = Date.now();
    const from = now - AUTO_NOTIFY_MINUTES * 60_000;

    const body = {
        size: 0,
        query: {
            bool: {
                filter: [
                    { exists: { field: "exception.digest" } },
                    { range: { "@timestamp": { gte: from, lte: now, format: "epoch_millis" } } }
                ]
            }
        },
        aggs: {
            by_digest: {
                terms: { field: "exception.digest.keyword", size: 50, min_doc_count: AUTO_NOTIFY_THRESHOLD },
                aggs: {
                    sample: { top_hits: { size: 1, _source: [
                        "exception.exception_class", "exception.stacktrace",
                        "logger_name", "env.id", "message", "artifact"
                    ] } },
                    first_seen: { min: { field: "@timestamp" } },
                    last_seen:  { max: { field: "@timestamp" } },
                    envs: { terms: { field: "env.id.keyword", size: 10 } }
                }
            }
        }
    };

    const requestBody = `${KIBANA_INDEX}\n${JSON.stringify(body)}\n`;

    try {
        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);
        const resp = response.data.responses[0];
        if (resp.error) {
            console.log("auto-notify ES error:", JSON.stringify(resp.error));
            return;
        }

        const buckets = resp.aggregations?.by_digest?.buckets || [];
        const cooldownMs = AUTO_NOTIFY_COOLDOWN * 60_000;

        // Filter to only digests we haven't recently notified about
        const alertErrors = [];
        let skippedCount = 0;
        for (const b of buckets) {
            const lastNotified = notifiedDigests.get(b.key);
            if (lastNotified && (now - lastNotified) < cooldownMs) {
                skippedCount++;
                continue;
            }

            const src = b.sample?.hits?.hits[0]?._source || {};
            const stacktrace = src.exception?.stacktrace || '';
            const stackLines = stacktrace.split('\n').filter(l => l.trim()).slice(0, 5);
            const envBuckets = b.envs?.buckets || [];
            alertErrors.push({
                digest:         b.key,
                count:          b.doc_count,
                exceptionClass: src.exception?.exception_class || 'Unknown',
                logger:         src.logger_name || '',
                env:            src.env?.id || '',
                artifact:       src.artifact || '',
                message:        (src.message || '').substring(0, 200),
                stackSnippet:   stackLines.join('\n'),
                environments:   envBuckets.map(e => `${e.key} (${e.doc_count})`),
                firstSeen:      b.first_seen?.value,
                lastSeen:       b.last_seen?.value,
            });
        }

        if (skippedCount > 0) {
            console.log(`[auto-notify] Skipped ${skippedCount} digest(s) still in ${AUTO_NOTIFY_COOLDOWN}m cooldown`);
        }
        if (alertErrors.length === 0) return;

        // Classify by team
        const byTeam = {};
        for (const err of alertErrors) {
            const teamId = classifyByStacktrace(err.stackSnippet);
            if (!byTeam[teamId]) byTeam[teamId] = [];
            byTeam[teamId].push(err);
        }

        // Send one card per team
        for (const [teamId, errors] of Object.entries(byTeam)) {
            const teamDef = TEAMS.find(t => t.id === teamId) || { label: 'Other', color: '#5E6C84' };
            const teamColor = teamDef.color.replace('#', '');

            try {
                await sendTeamsCard(AUTO_NOTIFY_WEBHOOK, {
                    teamLabel: teamDef.label,
                    teamColor,
                    windowLabel: `${AUTO_NOTIFY_MINUTES}m`,
                    errors,
                    minutes: AUTO_NOTIFY_MINUTES,
                    isAutoAlert: true,
                });

                // Mark all as notified
                for (const err of errors) {
                    notifiedDigests.set(err.digest, now);
                }

                console.log(`[auto-notify] Sent alert for ${teamDef.label} team: ${errors.length} error(s) above threshold ${AUTO_NOTIFY_THRESHOLD}`);
            } catch (sendErr) {
                console.log(`[auto-notify] Failed to send for ${teamDef.label}:`, sendErr.response?.data || sendErr.message);
            }
        }

        // Prune old entries from notifiedDigests (older than 2x cooldown)
        for (const [digest, ts] of notifiedDigests.entries()) {
            if (now - ts > cooldownMs * 2) notifiedDigests.delete(digest);
        }
    } catch (error) {
        console.log("[auto-notify] Check failed:", error.message);
    }
}

// GET endpoint to view/update auto-notify config at runtime
app.get('/auto-notify/config', (req, res) => {
    res.json({
        enabled:   !!AUTO_NOTIFY_WEBHOOK,
        webhook:   AUTO_NOTIFY_WEBHOOK ? '***configured***' : null,
        threshold: AUTO_NOTIFY_THRESHOLD,
        minutes:   AUTO_NOTIFY_MINUTES,
        intervalSecs: AUTO_NOTIFY_INTERVAL,
        cooldownMins: AUTO_NOTIFY_COOLDOWN,
        notifiedDigests: notifiedDigests.size,
    });
});

app.listen(5001, () => {
    console.log('Server running');

    // Start auto-notify polling
    if (AUTO_NOTIFY_WEBHOOK) {
        console.log(`[auto-notify] Enabled â€” checking every ${AUTO_NOTIFY_INTERVAL}s for errors with >${AUTO_NOTIFY_THRESHOLD} occurrences in ${AUTO_NOTIFY_MINUTES}m window (cooldown: ${AUTO_NOTIFY_COOLDOWN}m)`);
        setInterval(autoNotifyCheck, AUTO_NOTIFY_INTERVAL * 1000);
        // Run first check after a short delay to let the server settle
        setTimeout(autoNotifyCheck, 5000);
    } else {
        console.log('[auto-notify] Disabled â€” set AUTO_NOTIFY_WEBHOOK env var to enable');
    }
});



