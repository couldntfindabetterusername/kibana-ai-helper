import ErrorIcon from '@mui/icons-material/Error';
import WarningIcon from '@mui/icons-material/Warning';
import InfoIcon from '@mui/icons-material/Info';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';

const CRITICAL_PATTERNS = [
    /OutOfMemory/i, /StackOverflow/i, /OOM/i, /HeapSpace/i, /GCOverhead/i,
];

const HIGH_PATTERNS = [
    /SQL/i, /Deadlock/i, /ConnectionPool/i, /Timeout/i, /DataSource/i,
    /Hibernate/i, /JDBC/i, /Transaction/i,
];

const MEDIUM_PATTERNS = [
    /NullPointer/i, /ClassCast/i, /IllegalArgument/i, /IndexOutOfBounds/i,
    /ArrayIndexOutOfBounds/i, /NumberFormat/i, /ClassNotFound/i,
];

export const SEVERITY_CONFIG = {
    critical: { label: 'Critical', color: '#D32F2F', bgColor: '#FFEBEE', icon: ErrorIcon },
    high:     { label: 'High',     color: '#E65100', bgColor: '#FFF3E0', icon: ReportProblemIcon },
    medium:   { label: 'Medium',   color: '#F9A825', bgColor: '#FFFDE7', icon: WarningIcon },
    low:      { label: 'Low',      color: '#1565C0', bgColor: '#E3F2FD', icon: InfoIcon },
};

export function classifySeverity(error) {
    const cls = error.exceptionClass || '';
    const count = error.count || 0;

    if (CRITICAL_PATTERNS.some(p => p.test(cls))) return 'critical';
    if (HIGH_PATTERNS.some(p => p.test(cls))) return 'high';
    if (count > 50) return 'high';
    if (MEDIUM_PATTERNS.some(p => p.test(cls))) return 'medium';
    if (count > 10) return 'medium';
    return 'low';
}



