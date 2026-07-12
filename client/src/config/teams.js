// â”€â”€ Shared team definitions â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Teams are classified by matching `exception.stacktrace` content.
// `stacktracePatterns` are matched case-insensitively against the stacktrace.
// `esRegexp` is the Elasticsearch regexp used for server-side filtering.

export const TEAMS = [
    {
        id: 'hr',
        label: 'HR',
        color: '#0052CC',
        stacktracePatterns: ['hcm', '.hr.', 'workforce', 'employee', 'talent', 'recruit'],
        esRegexp: 'zeyt.*.hcm.*|zeyt.*.hr.*|zeyt.*.workforce.*|zeyt.*.employee.*|zeyt.*.talent.*|zeyt.*.recruit.*',
    },
    {
        id: 'payroll',
        label: 'Payroll',
        color: '#6554C0',
        stacktracePatterns: ['payroll', 'paystmt', 'paystatement', 'deduction', 'earning', 'paycode'],
        esRegexp: 'zeyt.*.payroll.*|zeyt.*.paystmt.*|zeyt.*.paystatement.*|zeyt.*.deduction.*|zeyt.*.earning.*|zeyt.*.paycode.*',
    },
    {
        id: 'accruals2',
        label: 'Accruals 2.0',
        color: '#00A3BF',
        stacktracePatterns: ['accruals2'],
        esRegexp: 'zeyt.*.accruals2.*',
    },
    {
        id: 'accruals',
        label: 'Accruals',
        color: '#0097A7',
        stacktracePatterns: ['accruals', 'accrual', 'accrue', 'timeoff', 'leaveaccrual'],
        esRegexp: 'zeyt.*.accruals.*',
    },
    {
        id: 'scheduler',
        label: 'Scheduler',
        color: '#00875A',
        stacktracePatterns: ['scheduler', 'batchjob', 'jobtask', 'taskexecutor', 'cron'],
        esRegexp: 'zeyt.*.scheduler.*|zeyt.*.batchjob.*|zeyt.*.jobtask.*|zeyt.*.taskexecutor.*|zeyt.*.cron.*',
    },
    {
        id: 'reports',
        label: 'Reports',
        color: '#FF8B00',
        stacktracePatterns: ['report', 'emailer', 'export', 'dataview'],
        esRegexp: 'zeyt.*.report.*|zeyt.*.emailer.*|zeyt.*.export.*|zeyt.*.dataview.*',
    },
    {
        id: 'database',
        label: 'Database',
        color: '#DE350B',
        stacktracePatterns: ['hibernate', 'jdbc', 'datasource', 'sqlexception', 'jpa', 'repository'],
        esRegexp: '.*hibernate.*|.*jdbc.*|.*datasource.*|.*sqlexception.*|.*jpa.*|.*repository.*',
    },
    {
        id: 'other',
        label: 'Other',
        color: '#5E6C84',
        stacktracePatterns: [],
        esRegexp: '',
    },
];

// Map a stacktrace string to a team id (frontend use).
// Note: accruals2 must be checked before accruals to avoid false matches.
export const getTeamId = (stacktrace) => {
    if (!stacktrace) return 'other';
    const lower = stacktrace.toLowerCase();
    for (const team of TEAMS.slice(0, -1)) { // skip 'other' catch-all
        if (team.stacktracePatterns.some(k => lower.includes(k))) return team.id;
    }
    return 'other';
};

// Build an Elasticsearch regexp filter clause for a team (query use).
// Returns null when teamId is 'all' or 'other' (no restriction needed).
export const buildTeamFilter = (teamId) => {
    if (!teamId || teamId === 'all' || teamId === 'other') return null;
    const team = TEAMS.find(t => t.id === teamId);
    if (!team || !team.esRegexp) return null;
    return {
        regexp: {
            "exception.stacktrace": team.esRegexp,
        },
    };
};



