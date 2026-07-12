import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    Autocomplete, Box, Button, Chip, Dialog, DialogActions,
    DialogContent, DialogTitle, Divider, FormControl, Grid, IconButton,
    InputAdornment, InputLabel, MenuItem, Modal, Paper, Select, Tab,
    Tabs, TextField, Tooltip, Typography
} from "@mui/material";
import NewReleasesIcon from "@mui/icons-material/NewReleases";
import NotificationsIcon from "@mui/icons-material/Notifications";
import RefreshIcon from "@mui/icons-material/Refresh";
import ScheduleIcon from "@mui/icons-material/Schedule";
import SearchIcon from "@mui/icons-material/Search";
import SortIcon from "@mui/icons-material/Sort";
import FiberNewIcon from "@mui/icons-material/FiberNew";
import DnsIcon from "@mui/icons-material/Dns";
import { useNavigate } from 'react-router-dom';
import { LineChart, Line, ResponsiveContainer } from 'recharts';
import AnalysisPopup from "./analysisPopup";
import { TEAMS } from "../config/teams";
import { classifySeverity, SEVERITY_CONFIG } from "../config/severity";
import { getNewErrors, analyzeDigest, getEnvironments, getErrorTrends, sendNotification } from "../services/api";
import { ErrorCardSkeleton } from "./common/Skeletons";
import EmptyState from "./common/EmptyState";

// Configuration
const TIME_OPTIONS = [
    { label: "15m", minutes: 15  },
    { label: "30m", minutes: 30  },
    { label: "1h",  minutes: 60  },
    { label: "6h",  minutes: 360 },
];

const REFRESH_OPTIONS = [
    { label: "30s",  secs: 30  },
    { label: "1m",   secs: 60  },
    { label: "2m",   secs: 120 },
    { label: "5m",   secs: 300 },
    { label: "10m",  secs: 600 },
];

const SORT_OPTIONS = [
    { label: "Most Occurrences", key: "count" },
    { label: "Most Recent",     key: "recent" },
    { label: "Severity",        key: "severity" },
];

const SEVERITY_ORDER = { critical: 0, high: 1, medium: 2, low: 3 };

// Generate a consistent color from an environment string
const envColor = (env) => {
    let hash = 0;
    for (let i = 0; i < env.length; i++) hash = env.charCodeAt(i) + ((hash << 5) - hash);
    const colors = ['#0052CC', '#6554C0', '#00A3BF', '#00875A', '#FF8B00', '#DE350B', '#5243AA', '#008DA6', '#006644', '#B65300'];
    return colors[Math.abs(hash) % colors.length];
};

const timeAgo = (ms) => {
    const diff = Date.now() - ms;
    const mins = Math.floor(diff / 60000);
    if (mins < 1)  return "just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24)  return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
};

const shortClass = (cls) => cls?.split(".")?.pop() || cls || "Unknown Error";
const fmtWindow = (mins) => mins < 60 ? `${mins}m` : `${mins / 60}h`;

// Sparkline component
const Sparkline = ({ data = [], color = '#E53935' }) => {
    if (!data || data.length === 0) return null;
    const chartData = data.map((v) => ({ v }));
    return (
        <ResponsiveContainer width={80} height={24}>
            <LineChart data={chartData}>
                <Line type="monotone" dataKey="v" stroke={color} strokeWidth={1.5} dot={false} />
            </LineChart>
        </ResponsiveContainer>
    );
};

// Severity badge
const SeverityBadge = ({ severity }) => {
    const config = SEVERITY_CONFIG[severity];
    if (!config) return null;
    return (
        <Chip
            label={config.label}
            size="small"
            sx={{
                height: 20, fontSize: '0.7rem', fontWeight: 700,
                bgcolor: config.bgColor, color: config.color,
                border: `1px solid ${config.color}30`,
            }}
        />
    );
};

// Error card
const ErrorCard = ({ err, onAnalyse, sparkline, navigate }) => {
    const severity = classifySeverity(err);
    const severityConfig = SEVERITY_CONFIG[severity];
    const isNew = Date.now() - err.firstSeen < 5 * 60_000;
    const team = TEAMS.find(t => t.id === (err.teamId || 'other'));

    return (
        <Paper
            variant="outlined"
            onClick={() => navigate(`/errors/${err.digest}`)}
            sx={{
                p: 2, height: '100%', display: 'flex', flexDirection: 'column', gap: 0.8,
                borderLeft: '3px solid', borderLeftColor: severityConfig?.color || '#999',
                transition: 'all 0.2s', cursor: 'pointer',
                '&:hover': { boxShadow: 4, transform: 'translateY(-1px)' },
                ...(isNew && {
                    animation: 'pulse 2s ease-in-out infinite',
                    '@keyframes pulse': {
                        '0%, 100%': { boxShadow: '0 0 0 0 rgba(211,47,47,0)' },
                        '50%': { boxShadow: '0 0 0 3px rgba(211,47,47,0.15)' },
                    },
                }),
            }}
        >
            {/* Header: exception class + severity */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                <Tooltip title={err.exceptionClass}>
                    <Typography variant="subtitle2" fontWeight={700} color="error.dark" noWrap sx={{ flex: 1 }}>
                        {isNew && <FiberNewIcon sx={{ fontSize: 16, mr: 0.5, verticalAlign: 'text-bottom', color: 'error.main' }} />}
                        {shortClass(err.exceptionClass)}
                    </Typography>
                </Tooltip>
                <SeverityBadge severity={severity} />
            </Box>

            {/* Logger */}
            <Typography variant="caption" color="text.secondary" sx={{
                fontFamily: "monospace", overflow: "hidden", textOverflow: "ellipsis",
                display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical",
            }}>
                {err.logger || err.exceptionClass}
            </Typography>

            {/* Sparkline */}
            {sparkline && sparkline.length > 0 && (
                <Box sx={{ my: 0.5 }}>
                    <Sparkline data={sparkline} color={severityConfig?.color} />
                </Box>
            )}

            {/* Team + Environment chips */}
            <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {team && team.id !== 'other' && (
                    <Chip
                        label={team.label}
                        size="small"
                        sx={{
                            height: 18, fontSize: '0.68rem',
                            bgcolor: `${team.color}18`, color: team.color, border: `1px solid ${team.color}30`,
                        }}
                    />
                )}
                {err.envs && err.envs.slice(0, 3).map(env => (
                    <Chip
                        key={env}
                        label={env}
                        size="small"
                        sx={{
                            height: 18, fontSize: '0.65rem',
                            bgcolor: `${envColor(env)}12`, color: envColor(env),
                            border: `1px solid ${envColor(env)}30`,
                        }}
                    />
                ))}
                {err.envs && err.envs.length > 3 && (
                    <Chip label={`+${err.envs.length - 3}`} size="small"
                        sx={{ height: 18, fontSize: '0.65rem', bgcolor: 'grey.100', color: 'text.secondary' }}
                    />
                )}
            </Box>

            {/* Footer */}
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 'auto', pt: 1 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                    <Typography variant="caption" color="text.secondary">
                        First seen: <strong>{timeAgo(err.firstSeen)}</strong>
                    </Typography>
                    <Chip
                        label={`${err.count} occurrence${err.count !== 1 ? "s" : ""}`}
                        size="small" color="error" variant="outlined"
                        sx={{ mt: 0.5, fontSize: "0.8rem", height: 22 }}
                    />
                </Box>
                <Button
                    size="small" variant="contained" color="error"
                    onClick={(e) => { e.stopPropagation(); onAnalyse(err.digest); }}
                    sx={{ fontSize: "0.85rem", minWidth: 75 }}
                >
                    Analyse
                </Button>
            </Box>
        </Paper>
    );
};

// Notification dialog
const NOTIFY_CHANNELS = [
    { value: "msteams",   label: "Microsoft Teams",   placeholder: "https://outlook.office.com/webhook/...", supported: true },
    { value: "slack",     label: "Slack",             placeholder: "https://hooks.slack.com/services/...",  supported: true },
    { value: "email",     label: "Email",             placeholder: "team@company.com",                     supported: false },
    { value: "pagerduty", label: "PagerDuty",         placeholder: "Routing Key",                          supported: false },
];

const NotifyDialog = ({ open, onClose, team, minutes }) => {
    const [channel,    setChannel]    = useState("msteams");
    const [webhookUrl, setWebhookUrl] = useState("");
    const [sending,    setSending]    = useState(false);
    const [result,     setResult]     = useState(null); // { type: 'success'|'error', message }

    if (!team) return null;

    const ch = NOTIFY_CHANNELS.find(c => c.value === channel);
    const canSend = ch?.supported && webhookUrl.trim().startsWith('http');

    const handleSend = () => {
        setSending(true);
        setResult(null);
        sendNotification({
            channel,
            webhookUrl: webhookUrl.trim(),
            team: { id: team.id, label: team.label, color: team.color },
            errors: team.errors.map(e => ({
                digest: e.digest,
                exceptionClass: e.exceptionClass,
                count: e.count,
                firstSeen: e.firstSeen,
                logger: e.logger,
            })),
            minutes,
        })
            .then(data => setResult({ type: 'success', message: data.message || 'Notification sent!' }))
            .catch(err => {
                const msg = err.response?.data?.error || err.message || 'Failed to send notification';
                setResult({ type: 'error', message: msg });
            })
            .finally(() => setSending(false));
    };

    const handleClose = () => {
        setResult(null);
        onClose();
    };

    return (
        <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ pb: 0.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: team.color }} />
                    Notify {team.label} Team
                </Box>
                <Typography variant="caption" color="text.secondary" display="block">
                    {team.errors.length} new error{team.errors.length !== 1 ? "s" : ""} in the last {fmtWindow(minutes)}
                </Typography>
            </DialogTitle>
            <DialogContent sx={{ pt: 1 }}>
                <Typography variant="subtitle2" gutterBottom sx={{ mt: 1 }}>Errors to report</Typography>
                <Paper variant="outlined" sx={{ p: 1.5, mb: 2, maxHeight: 160, overflowY: "auto" }}>
                    {team.errors.slice(0, 8).map(err => (
                        <Box key={err.digest} sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", py: 0.4 }}>
                            <Typography variant="caption" noWrap sx={{ flex: 1, fontFamily: "monospace" }}>
                                {shortClass(err.exceptionClass)}
                            </Typography>
                            <Chip label={`x${err.count}`} size="small" color="error" variant="outlined" sx={{ height: 18, fontSize: "0.72rem", ml: 1 }} />
                        </Box>
                    ))}
                    {team.errors.length > 8 && (
                        <Typography variant="caption" color="text.secondary">+{team.errors.length - 8} more...</Typography>
                    )}
                </Paper>
                <Divider sx={{ mb: 2 }} />
                <FormControl fullWidth size="small" sx={{ mb: 2 }}>
                    <InputLabel>Notification Channel</InputLabel>
                    <Select value={channel} onChange={e => { setChannel(e.target.value); setResult(null); }} label="Notification Channel">
                        {NOTIFY_CHANNELS.map(c => (
                            <MenuItem key={c.value} value={c.value} disabled={!c.supported}>
                                {c.label}{!c.supported ? ' (coming soon)' : ''}
                            </MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <TextField
                    fullWidth size="small"
                    label="Webhook URL"
                    placeholder={ch?.placeholder || ""}
                    value={webhookUrl}
                    onChange={e => { setWebhookUrl(e.target.value); setResult(null); }}
                    sx={{ mb: 2 }}
                    helperText={
                        channel === 'msteams'
                            ? 'Paste your MS Teams Incoming Webhook URL'
                            : channel === 'slack'
                            ? 'Paste your Slack Incoming Webhook URL'
                            : ''
                    }
                />

                {/* How-to help */}
                {channel === 'msteams' && (
                    <Box sx={{ p: 1.5, bgcolor: 'info.light', borderRadius: 1, border: '1px solid', borderColor: 'info.main', mb: 2, opacity: 0.85 }}>
                        <Typography variant="caption" color="info.dark" fontWeight={600} display="block">
                            How to get a Teams webhook URL:
                        </Typography>
                        <Typography variant="caption" color="info.dark" display="block" sx={{ mt: 0.3, lineHeight: 1.6 }}>
                            1. In Teams, go to the channel &rarr; &#8226;&#8226;&#8226; &rarr; Connectors<br />
                            2. Find "Incoming Webhook" &rarr; Configure<br />
                            3. Name it (e.g. "Error Alerts"), paste the generated URL above
                        </Typography>
                    </Box>
                )}
                {channel === 'slack' && (
                    <Box sx={{ p: 1.5, bgcolor: 'info.light', borderRadius: 1, border: '1px solid', borderColor: 'info.main', mb: 2, opacity: 0.85 }}>
                        <Typography variant="caption" color="info.dark" fontWeight={600} display="block">
                            How to get a Slack webhook URL:
                        </Typography>
                        <Typography variant="caption" color="info.dark" display="block" sx={{ mt: 0.3, lineHeight: 1.6 }}>
                            1. Go to api.slack.com/apps &rarr; Create App &rarr; Incoming Webhooks<br />
                            2. Activate and add to a channel<br />
                            3. Copy the webhook URL and paste above
                        </Typography>
                    </Box>
                )}

                {/* Result feedback */}
                {result && (
                    <Box sx={{
                        p: 1.5, borderRadius: 1, border: '1px solid', mb: 1,
                        bgcolor: result.type === 'success' ? 'success.light' : 'error.light',
                        borderColor: result.type === 'success' ? 'success.main' : 'error.main',
                    }}>
                        <Typography variant="caption" fontWeight={600}
                            color={result.type === 'success' ? 'success.dark' : 'error.dark'}
                        >
                            {result.message}
                        </Typography>
                    </Box>
                )}
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button onClick={handleClose} color="inherit">
                    {result?.type === 'success' ? 'Done' : 'Cancel'}
                </Button>
                <Button
                    variant="contained"
                    startIcon={<NotificationsIcon />}
                    disabled={!canSend || sending}
                    onClick={handleSend}
                    sx={{ ml: 1 }}
                >
                    {sending ? 'Sending...' : 'Send Notification'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

// Renders a grid of error cards, optionally grouped by team
const ErrorCardGrid = ({ errors, groupByTeam, trends, handleAnalyse, navigate, setNotifyTeam, setNotifyOpen }) => {
    if (errors.length === 0) {
        return (
            <EmptyState
                icon={<SearchIcon sx={{ fontSize: 48 }} />}
                title="No matching errors"
                description="Try adjusting your search, severity, or environment filter."
            />
        );
    }

    if (!groupByTeam) {
        return (
            <Grid container spacing={2}>
                {errors.map(err => (
                    <Grid item xs={12} sm={6} md={4} key={err.digest}>
                        <ErrorCard err={err} onAnalyse={handleAnalyse} sparkline={trends[err.digest]} navigate={navigate} />
                    </Grid>
                ))}
            </Grid>
        );
    }

    // Group by team
    const teamsWithErrors = TEAMS.map(team => ({
        ...team,
        errors: errors.filter(err => (err.teamId || 'other') === team.id),
    })).filter(t => t.errors.length > 0);

    if (teamsWithErrors.length === 0) {
        return (
            <EmptyState
                icon={<SearchIcon sx={{ fontSize: 48 }} />}
                title="No matching errors"
                description="Try adjusting your search, severity, or environment filter."
            />
        );
    }

    return (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
            {teamsWithErrors.map(team => (
                <Box key={team.id}>
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 1.5 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                            <Box sx={{ width: 10, height: 10, borderRadius: "50%", bgcolor: team.color, flexShrink: 0 }} />
                            <Typography variant="subtitle2" fontWeight={700} sx={{ color: team.color }}>{team.label}</Typography>
                            <Chip label={team.errors.length} size="small" sx={{ height: 18, fontSize: "0.72rem", bgcolor: team.color, color: "white" }} />
                        </Box>
                        <Tooltip title={`Notify ${team.label} team`}>
                            <IconButton size="small" onClick={() => { setNotifyTeam(team); setNotifyOpen(true); }} sx={{ color: team.color }}>
                                <NotificationsIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    </Box>
                    <Grid container spacing={2}>
                        {team.errors.map(err => (
                            <Grid item xs={12} sm={6} md={4} key={err.digest}>
                                <ErrorCard err={err} onAnalyse={handleAnalyse} sparkline={trends[err.digest]} navigate={navigate} />
                            </Grid>
                        ))}
                    </Grid>
                </Box>
            ))}
        </Box>
    );
};

// Main component
const NewErrors = () => {
    const navigate = useNavigate();
    const [errors, setErrors]             = useState([]);
    const [loading, setLoading]           = useState(false);
    const [minutes, setMinutes]           = useState(15);
    const [refreshSecs, setRefreshSecs]   = useState(60);
    const [activeTabId, setActiveTabId]   = useState('all');
    const [activeEnvId, setActiveEnvId]   = useState('all');
    const [lastUpdated, setLastUpdated]   = useState(null);
    const [countdown, setCountdown]       = useState(60);
    const [analysisOpen, setAnalysisOpen] = useState(false);
    const [analysisData, setAnalysisData] = useState(null);
    const [notifyOpen, setNotifyOpen]     = useState(false);
    const [notifyTeam, setNotifyTeam]     = useState(null);

    // Filter state
    const [environments, setEnvironments]     = useState([]);
    const [selectedEnvs, setSelectedEnvs]     = useState([]);
    const [searchText, setSearchText]         = useState('');
    const [severityFilter, setSeverityFilter] = useState('all');
    const [sortBy, setSortBy]                 = useState('count');
    const [trends, setTrends]                 = useState({});

    const refreshTimerRef   = useRef(null);
    const countdownTimerRef = useRef(null);

    // Fetch environments on mount
    useEffect(() => {
        getEnvironments().then(setEnvironments).catch(() => {});
    }, []);

    // Data fetching
    const fetchNewErrors = useCallback((mins, envs) => {
        setLoading(true);
        getNewErrors(mins, envs)
            .then(data => {
                const errorList = data.flat || data || [];
                setErrors(errorList);
                setLastUpdated(new Date());

                // Fetch trends for all digests
                const digests = errorList.map(e => e.digest).slice(0, 20);
                if (digests.length > 0) {
                    getErrorTrends(digests, mins).then(setTrends).catch(() => {});
                }
            })
            .catch(() => setErrors([]))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        fetchNewErrors(minutes, selectedEnvs);
        setCountdown(refreshSecs);
        clearInterval(refreshTimerRef.current);
        refreshTimerRef.current = setInterval(() => fetchNewErrors(minutes, selectedEnvs), refreshSecs * 1000);
        return () => clearInterval(refreshTimerRef.current);
    }, [minutes, refreshSecs, selectedEnvs, fetchNewErrors]);

    useEffect(() => {
        if (!lastUpdated) return;
        setCountdown(refreshSecs);
        clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = setInterval(() => {
            setCountdown(prev => (prev <= 1 ? refreshSecs : prev - 1));
        }, 1000);
        return () => clearInterval(countdownTimerRef.current);
    }, [lastUpdated, refreshSecs]);

    // Analysis
    const handleAnalyse = (digest) => {
        setAnalysisData(null);
        setAnalysisOpen(true);
        analyzeDigest(digest).then(setAnalysisData).catch(console.error);
    };

    // Filter and sort
    const filteredErrors = errors.filter(err => {
        if (searchText) {
            const search = searchText.toLowerCase();
            const matchesClass = (err.exceptionClass || '').toLowerCase().includes(search);
            const matchesLogger = (err.logger || '').toLowerCase().includes(search);
            if (!matchesClass && !matchesLogger) return false;
        }
        if (severityFilter !== 'all') {
            if (classifySeverity(err) !== severityFilter) return false;
        }
        return true;
    });

    const sortedErrors = [...filteredErrors].sort((a, b) => {
        if (sortBy === 'count') return b.count - a.count;
        if (sortBy === 'recent') return b.firstSeen - a.firstSeen;
        if (sortBy === 'severity') return (SEVERITY_ORDER[classifySeverity(a)] || 3) - (SEVERITY_ORDER[classifySeverity(b)] || 3);
        return 0;
    });

    // Extract unique envs from errors for env tabs
    const errorEnvs = useMemo(() => {
        const envSet = new Set();
        errors.forEach(err => {
            if (err.envs) err.envs.forEach(e => envSet.add(e));
        });
        return Array.from(envSet).sort();
    }, [errors]);

    // Team grouping
    const teamsWithErrors = TEAMS.map(team => ({
        ...team,
        errors: sortedErrors.filter(err => (err.teamId || 'other') === team.id),
    }));

    // Team tabs
    const teamTabs = [
        { id: 'all', label: 'All', color: '#42526E', errors: sortedErrors },
        ...teamsWithErrors,
    ];
    const activeTeamTab = teamTabs.find(t => t.id === activeTabId) ?? teamTabs[0];

    // Apply env tab filter on top of team tab
    const applyEnvFilter = (errs) => {
        if (activeEnvId === 'all') return errs;
        return errs.filter(err => err.envs && err.envs.includes(activeEnvId));
    };

    const displayErrors = applyEnvFilter(activeTeamTab.errors);

    // Count errors per env within current team tab
    const envTabCounts = useMemo(() => {
        const counts = {};
        activeTeamTab.errors.forEach(err => {
            if (err.envs) err.envs.forEach(e => { counts[e] = (counts[e] || 0) + 1; });
        });
        return counts;
    }, [activeTeamTab.errors]);

    // Reset env tab if env disappears
    useEffect(() => {
        if (activeEnvId !== 'all' && !errorEnvs.includes(activeEnvId)) {
            setActiveEnvId('all');
        }
    }, [errorEnvs, activeEnvId]);

    return (
        <Paper elevation={2} sx={{ p: 3 }}>
            {/* Header */}
            <Box sx={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", mb: 2, flexWrap: "wrap", gap: 1 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                    <NewReleasesIcon color="error" />
                    <Typography variant="h6" fontWeight={700}>Recently Appeared Errors</Typography>
                    {!loading && errors.length > 0 && (
                        <Chip label={errors.length} color="error" size="small" />
                    )}
                </Box>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                    {lastUpdated && !loading && (
                        <Typography variant="caption" color="text.secondary">
                            {lastUpdated.toLocaleTimeString()} Â· next in {countdown}s
                        </Typography>
                    )}
                    <Box sx={{ display: "flex", gap: 0.5 }}>
                        {TIME_OPTIONS.map(opt => (
                            <Chip key={opt.label} label={opt.label} onClick={() => setMinutes(opt.minutes)}
                                color={minutes === opt.minutes ? "error" : "default"}
                                variant={minutes === opt.minutes ? "filled" : "outlined"}
                                size="small" clickable disabled={loading}
                            />
                        ))}
                    </Box>
                    <FormControl size="small" variant="outlined" sx={{ minWidth: 95 }}>
                        <Select value={refreshSecs} onChange={e => setRefreshSecs(e.target.value)} displayEmpty
                            startAdornment={<InputAdornment position="start"><ScheduleIcon sx={{ fontSize: 14, color: "text.disabled" }} /></InputAdornment>}
                            sx={{ fontSize: "0.82rem", height: 28 }}
                        >
                            {REFRESH_OPTIONS.map(opt => (<MenuItem key={opt.secs} value={opt.secs}>{opt.label}</MenuItem>))}
                        </Select>
                    </FormControl>
                    <Tooltip title="Refresh now">
                        <span>
                            <IconButton onClick={() => fetchNewErrors(minutes, selectedEnvs)} size="small" disabled={loading}>
                                <RefreshIcon fontSize="small" sx={loading ? { animation: "spin 1s linear infinite", "@keyframes spin": { "0%": { transform: "rotate(0deg)" }, "100%": { transform: "rotate(360deg)" } } } : {}} />
                            </IconButton>
                        </span>
                    </Tooltip>
                </Box>
            </Box>

            {/* Filters row: environment, search, severity, sort */}
            <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                {/* Environment filter (backend-level) */}
                <Autocomplete
                    multiple
                    size="small"
                    options={environments}
                    value={selectedEnvs}
                    onChange={(_, val) => setSelectedEnvs(val)}
                    renderInput={(params) => <TextField {...params} placeholder="Filter environments..." variant="outlined" />}
                    sx={{ minWidth: 240, flex: 1, maxWidth: 400 }}
                    ChipProps={{ size: 'small' }}
                />

                {/* Search */}
                <TextField
                    size="small"
                    placeholder="Search errors..."
                    value={searchText}
                    onChange={e => setSearchText(e.target.value)}
                    InputProps={{
                        startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18, color: 'text.disabled' }} /></InputAdornment>,
                    }}
                    sx={{ minWidth: 180 }}
                />

                {/* Severity filter chips */}
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                    <Chip label="All" size="small" clickable
                        color={severityFilter === 'all' ? 'primary' : 'default'}
                        variant={severityFilter === 'all' ? 'filled' : 'outlined'}
                        onClick={() => setSeverityFilter('all')}
                    />
                    {Object.entries(SEVERITY_CONFIG).map(([key, cfg]) => (
                        <Chip key={key} label={cfg.label} size="small" clickable
                            onClick={() => setSeverityFilter(key)}
                            sx={{
                                bgcolor: severityFilter === key ? cfg.color : 'transparent',
                                color: severityFilter === key ? 'white' : cfg.color,
                                borderColor: cfg.color,
                                fontWeight: severityFilter === key ? 700 : 500,
                            }}
                            variant={severityFilter === key ? 'filled' : 'outlined'}
                        />
                    ))}
                </Box>

                {/* Sort */}
                <FormControl size="small" sx={{ minWidth: 160 }}>
                    <Select value={sortBy} onChange={e => setSortBy(e.target.value)}
                        startAdornment={<InputAdornment position="start"><SortIcon sx={{ fontSize: 16, color: 'text.disabled' }} /></InputAdornment>}
                        sx={{ fontSize: '0.82rem', height: 32 }}
                    >
                        {SORT_OPTIONS.map(opt => (<MenuItem key={opt.key} value={opt.key}>{opt.label}</MenuItem>))}
                    </Select>
                </FormControl>
            </Box>

            {/* Team tabs */}
            <Tabs
                value={activeTeamTab.id}
                onChange={(_, val) => { setActiveTabId(val); setActiveEnvId('all'); }}
                variant="scrollable" scrollButtons="auto"
                sx={{
                    borderBottom: "1px solid", borderColor: "divider", mb: 0, minHeight: 42,
                    "& .MuiTabs-indicator": { backgroundColor: activeTeamTab.color, height: 3 },
                }}
            >
                {teamTabs.map(tab => (
                    <Tab key={tab.id} value={tab.id} sx={{ textTransform: "none", fontWeight: activeTabId === tab.id ? 700 : 500, minHeight: 42, px: 2, color: activeTabId === tab.id ? tab.color : "text.secondary", "&.Mui-selected": { color: tab.color } }}
                        label={
                            <Box sx={{ display: "flex", alignItems: "center", gap: 0.6 }}>
                                {tab.id !== 'all' && <Box sx={{ width: 8, height: 8, borderRadius: "50%", bgcolor: tab.color, flexShrink: 0 }} />}
                                <span>{tab.label}</span>
                                {tab.errors.length > 0 && (
                                    <Chip label={tab.errors.length} size="small" sx={{ height: 17, fontSize: "0.70rem", bgcolor: activeTabId === tab.id ? tab.color : "grey.400", color: "white", pointerEvents: "none" }} />
                                )}
                            </Box>
                        }
                    />
                ))}
            </Tabs>

            {/* Environment tabs */}
            {errorEnvs.length > 0 && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, pt: 1.5, pb: 0.5, borderBottom: '1px solid', borderColor: 'divider', overflowX: 'auto' }}>
                    <DnsIcon sx={{ fontSize: 16, color: 'text.disabled', flexShrink: 0 }} />
                    <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 600, letterSpacing: 0.3, textTransform: 'uppercase', fontSize: '0.68rem', flexShrink: 0 }}>
                        ENV
                    </Typography>
                    <Chip
                        label="All"
                        size="small"
                        clickable
                        onClick={() => setActiveEnvId('all')}
                        color={activeEnvId === 'all' ? 'primary' : 'default'}
                        variant={activeEnvId === 'all' ? 'filled' : 'outlined'}
                        sx={{ fontSize: '0.72rem', height: 24 }}
                    />
                    {errorEnvs.map(env => {
                        const count = envTabCounts[env] || 0;
                        const ec = envColor(env);
                        const active = activeEnvId === env;
                        return (
                            <Chip
                                key={env}
                                clickable
                                onClick={() => setActiveEnvId(env)}
                                size="small"
                                sx={{
                                    fontSize: '0.72rem', height: 24, flexShrink: 0,
                                    bgcolor: active ? ec : 'transparent',
                                    color: active ? 'white' : ec,
                                    borderColor: ec,
                                    fontWeight: active ? 700 : 500,
                                    '&:hover': { bgcolor: active ? ec : `${ec}18` },
                                }}
                                variant={active ? 'filled' : 'outlined'}
                                label={
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                        <span>{env}</span>
                                        {count > 0 && (
                                            <Box component="span" sx={{
                                                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                                                bgcolor: active ? 'rgba(255,255,255,0.3)' : `${ec}20`,
                                                borderRadius: '8px', px: 0.5, fontSize: '0.65rem', fontWeight: 700,
                                                minWidth: 16, height: 14,
                                            }}>
                                                {count}
                                            </Box>
                                        )}
                                    </Box>
                                }
                            />
                        );
                    })}
                </Box>
            )}

            {/* Tab panel */}
            <Box sx={{ pt: 2.5 }}>
                {/* Notify team button */}
                {activeTabId !== 'all' && displayErrors.length > 0 && (
                    <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 2 }}>
                        <Button variant="outlined" size="small" startIcon={<NotificationsIcon />}
                            onClick={() => { setNotifyTeam(activeTeamTab); setNotifyOpen(true); }}
                            sx={{ borderColor: activeTeamTab.color, color: activeTeamTab.color, "&:hover": { borderColor: activeTeamTab.color, bgcolor: `${activeTeamTab.color}12` } }}
                        >
                            Notify {activeTeamTab.label} Team
                        </Button>
                    </Box>
                )}

                {/* Loading */}
                {loading ? (
                    <Grid container spacing={2}>
                        {[0,1,2].map(i => (
                            <Grid item xs={12} sm={6} md={4} key={i}>
                                <ErrorCardSkeleton />
                            </Grid>
                        ))}
                    </Grid>

                /* Empty â€” no errors at all */
                ) : errors.length === 0 ? (
                    <EmptyState
                        icon={<NewReleasesIcon sx={{ fontSize: 48 }} />}
                        title={`No new errors in the last ${fmtWindow(minutes)}`}
                        description="All clear! No new exception digests appeared that weren't present in the previous window."
                    />

                /* All tab â€” show grouped by team */
                ) : activeTabId === 'all' ? (
                    <ErrorCardGrid
                        errors={displayErrors}
                        groupByTeam={true}
                        trends={trends}
                        handleAnalyse={handleAnalyse}
                        navigate={navigate}
                        setNotifyTeam={setNotifyTeam}
                        setNotifyOpen={setNotifyOpen}
                    />

                /* Team-specific tab */
                ) : (
                    <ErrorCardGrid
                        errors={displayErrors}
                        groupByTeam={false}
                        trends={trends}
                        handleAnalyse={handleAnalyse}
                        navigate={navigate}
                        setNotifyTeam={setNotifyTeam}
                        setNotifyOpen={setNotifyOpen}
                    />
                )}
            </Box>

            {/* Analysis modal */}
            <Modal open={analysisOpen} onClose={() => setAnalysisOpen(false)}>
                <AnalysisPopup resp={analysisData} onClose={() => setAnalysisOpen(false)} />
            </Modal>

            {/* Notification dialog */}
            <NotifyDialog open={notifyOpen} onClose={() => setNotifyOpen(false)} team={notifyTeam} minutes={minutes} />
        </Paper>
    );
};

export default NewErrors;



