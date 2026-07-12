import { logs } from "../data/logs.js";
import { KIBANA_CLIENT, KIBANA_INDEX } from "../constants/constants.js";

export const getAllLogs = () => {
    return logs;
}

export const getLog = async (digest) => {
    const requestBody = `${KIBANA_INDEX}\n{"version":true,"size":1,"sort":[{"@timestamp":{"order":"asc","unmapped_type":"boolean"}}],"_source":{"excludes":[]},"stored_fields":["*"],"script_fields":{},"docvalue_fields":[{"field":"@timestamp","format":"date_time"}],"query":{"bool":{"must":[{"match_all":{}},{"match_phrase":{"exception.digest":{"query":"${digest}"}}}],"filter":[],"should":[],"must_not":[]}},"highlight":{"pre_tags":["@kibana-highlighted-field@"],"post_tags":["@/kibana-highlighted-field@"],"fields":{"*":{}},"fragment_size":2147483647},"timeout":"30000ms"}\n`

    try {
        console.log("--- getlog ---: ", requestBody);

        const response = await KIBANA_CLIENT.post("/_msearch?rest_total_hits_as_int=true&ignore_throttled=true", requestBody);
        const hit = response.data.responses[0].hits.hits[0];
        if (hit) return hit;
    } catch (error) {
        console.log("Kibana unavailable, falling back to static data");
    }

    const staticLog = logs.find(log => log._source?.exception?.digest === digest);
    if (!staticLog) throw new Error(`Log with digest ${digest} not found`);
    return staticLog;
}

export const getTopFiles = (stacktrace, num) => {
    const regex = /at ([\w.]+)\.([\w$]+)\(([^:]+):(\d+)\)/g;

    const results = [];
    let match;
    while ((match = regex.exec(stacktrace)) !== null) {
        const fileName = match[3];
        const lineNumber = match[4]; 

        results.push({
            fileName,
            lineNumber: parseInt(lineNumber, 10),
        });
    }

    return results.slice(0, num);
}

const extractFileDir = (entirePackageName) => {
    const parts = entirePackageName.split('.');
    return parts.slice(0, -1).join('/');
}


