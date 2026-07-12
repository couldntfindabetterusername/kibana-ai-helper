// Server-side team classification â€” mirrors client/src/config/teams.js
// Classification is based on exception.stacktrace content, not logger_name.
// accruals2 must appear before accruals to avoid false positive matches.

const TEAMS = [
    { id: 'hr',        label: 'HR',            color: '#0052CC', patterns: ['hcm', '.hr.', 'workforce', 'employee', 'talent', 'recruit'], esRegexp: 'zeyt.*.hcm.*|zeyt.*.hr.*|zeyt.*.workforce.*|zeyt.*.employee.*|zeyt.*.talent.*|zeyt.*.recruit.*' },
    { id: 'payroll',   label: 'Payroll',        color: '#6554C0', patterns: ['payroll', 'paystmt', 'paystatement', 'deduction', 'earning', 'paycode'], esRegexp: 'zeyt.*.payroll.*|zeyt.*.paystmt.*|zeyt.*.paystatement.*|zeyt.*.deduction.*|zeyt.*.earning.*|zeyt.*.paycode.*' },
    { id: 'accruals2', label: 'Accruals 2.0',   color: '#00A3BF', patterns: ['accruals2'], esRegexp: 'zeyt.*.accruals2.*' },
    { id: 'accruals',  label: 'Accruals',       color: '#0097A7', patterns: ['accruals', 'accrual', 'accrue', 'timeoff', 'leaveaccrual'], esRegexp: 'zeyt.*.accruals.*' },
    { id: 'scheduler', label: 'Scheduler',      color: '#00875A', patterns: ['scheduler', 'batchjob', 'jobtask', 'taskexecutor', 'cron'], esRegexp: 'zeyt.*.scheduler.*|zeyt.*.batchjob.*|zeyt.*.jobtask.*|zeyt.*.taskexecutor.*|zeyt.*.cron.*' },
    { id: 'reports',   label: 'Reports',        color: '#FF8B00', patterns: ['report', 'emailer', 'export', 'dataview'], esRegexp: 'zeyt.*.report.*|zeyt.*.emailer.*|zeyt.*.export.*|zeyt.*.dataview.*' },
    { id: 'database',  label: 'Database',       color: '#DE350B', patterns: ['hibernate', 'jdbc', 'datasource', 'sqlexception', 'jpa', 'repository'], esRegexp: '.*hibernate.*|.*jdbc.*|.*datasource.*|.*sqlexception.*|.*jpa.*|.*repository.*' },
    { id: 'other',     label: 'Other',          color: '#5E6C84', patterns: [], esRegexp: '' },
];

export function classifyByStacktrace(stacktrace) {
    if (!stacktrace) return 'other';
    const lower = stacktrace.toLowerCase();
    for (const team of TEAMS.slice(0, -1)) {
        if (team.patterns.some(k => lower.includes(k))) return team.id;
    }
    return 'other';
}

export { TEAMS };



