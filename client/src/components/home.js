import React, { useRef, useState } from 'react';
import {
    Box, Button, Chip, CircularProgress,
    InputAdornment, Paper, TextField,
    ToggleButton, ToggleButtonGroup, Typography, Pagination
} from "@mui/material";
import LogsList from "./LogsList";
import SearchIcon from "@mui/icons-material/Search";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import Alert from '@mui/material/Alert';
import { TEAMS, buildTeamFilter } from "../config/teams";
import { getDsl, getLogs } from "../services/api";

const QUICK_SEARCHES = [
    {
        category: "Exceptions",
        items: [
            { label: "NullPointerException",    query: "show NullPointerException errors" },
            { label: "NoSuchMethodError",       query: "show NoSuchMethodError errors" },
            { label: "Concurrent Modification", query: "find CONCURRENT_DATA_MODIFICATION exceptions" },
        ],
    },
    {
        category: "Database",
        items: [
            { label: "SQL / DB Errors",         query: "find all SQL and database errors" },
        ],
    },
    {
        category: "Payroll",
        items: [
            { label: "Payroll Errors",          query: "show payroll related errors" },
            { label: "Deduction Errors",        query: "find deduction processing exceptions" },
            { label: "Pay Statement Errors",    query: "show errors related to pay statement" },
        ],
    },
    {
        category: "Services & Jobs",
        items: [
            { label: "Task / Scheduler",        query: "show errors from task executor or scheduler" },
            { label: "Report Emailer",          query: "show errors from report emailer" },
            { label: "Batch Job Failures",      query: "find import batch job failures" },
            { label: "Webservice Errors",       query: "show errors from webservice or endpoint classes" },
        ],
    },
];

const TIME_PRESETS = [
    { label: "1h",  hours: 1 },
    { label: "6h",  hours: 6 },
    { label: "24h", hours: 24 },
    { label: "7d",  hours: 24 * 7 },
    { label: "30d", hours: 24 * 30 },
];

const PAGE_SIZE = 10;

const Home = () => {
    const [logs, setLogs]               = useState();
    const [query, setQuery]             = useState("");
    const [message, setMessage]         = useState();
    const [loading, setLoading]         = useState(false);
    const [timePreset, setTimePreset]   = useState("24h");
    const [customDays, setCustomDays]   = useState("");
    const [customHours, setCustomHours] = useState("");
    const [customMins, setCustomMins]   = useState("");
    const [selectedTeam, setSelectedTeam] = useState('all');
    const [page, setPage]               = useState(1);
    const [totalHits, setTotalHits]     = useState(0);

    const queryRef = useRef("");

    const getTimeRangeEpoch = () => {
        let totalHours;
        if (timePreset === "custom") {
            const d = parseInt(customDays)  || 0;
            const h = parseInt(customHours) || 0;
            const m = parseInt(customMins)  || 0;
            totalHours = d * 24 + h + m / 60 || 24;
        } else {
            totalHours = TIME_PRESETS.find(t => t.label === timePreset)?.hours || 24;
        }
        const now = Date.now();
        return { from: now - totalHours * 3_600_000, to: now };
    };

    const buildQueryWithFilters = (dslQuery, from, to, teamId) => {
        const filters = [
            { range: { "@timestamp": { gte: from, lte: to, format: "epoch_millis" } } },
        ];
        const teamFilter = buildTeamFilter(teamId);
        if (teamFilter) filters.push(teamFilter);

        if (dslQuery.bool) {
            return {
                bool: {
                    must:     dslQuery.bool.must     || [{ match_all: {} }],
                    should:   dslQuery.bool.should   || [],
                    must_not: dslQuery.bool.must_not || [],
                    filter:   [...(dslQuery.bool.filter || []), ...filters],
                }
            };
        }
        return { bool: { must: [dslQuery], filter: filters } };
    };

    const runSearch = (searchQuery, teamId, pageNum) => {
        const q = searchQuery ?? queryRef.current;
        const t = teamId    ?? selectedTeam;
        const p = pageNum   ?? 1;
        if (!q?.trim()) return;
        queryRef.current = q;
        setMessage(null);
        setLoading(true);
        setLogs(undefined);
        setPage(p);

        const { from, to } = getTimeRangeEpoch();
        const fromOffset = (p - 1) * PAGE_SIZE;

        getDsl(q)
            .then(res => {
                const finalQuery = buildQueryWithFilters(res.dsl.query, from, to, t);
                return getLogs(finalQuery, { from: fromOffset, size: PAGE_SIZE });
            })
            .then(res => {
                const resp = res.responses[0];
                setLogs(resp.hits.hits);
                setTotalHits(resp.hits.total || 0);
            })
            .catch(err => {
                setMessage("Search failed â€” check server logs or try again.");
                console.error(err);
            })
            .finally(() => setLoading(false));
    };

    const handleTeamChange = (teamId) => {
        setSelectedTeam(teamId);
        if (queryRef.current.trim()) runSearch(queryRef.current, teamId, 1);
    };

    const handlePromptClick = (promptQuery) => {
        setQuery(promptQuery);
        runSearch(promptQuery, undefined, 1);
    };

    const handlePageChange = (_, newPage) => {
        runSearch(queryRef.current, selectedTeam, newPage);
    };

    const totalPages = Math.ceil(totalHits / PAGE_SIZE);

    return (
        <Box>
            {/* Search Card */}
            <Paper elevation={3} sx={{ borderRadius: 3, overflow: "hidden", mb: 3 }}>

                {/* Card header */}
                <Box sx={{
                    px: 3, py: 2,
                    background: "linear-gradient(135deg, #003D99 0%, #0065FF 100%)",
                }}>
                    <Typography variant="subtitle1" sx={{ color: "white", fontWeight: 700, lineHeight: 1.2 }}>
                        Search Application Logs
                    </Typography>
                    <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)" }}>
                        Describe what you're looking for in plain English â€” no query language needed
                    </Typography>
                </Box>

                <Box sx={{ p: 3 }}>

                    {/* Search input */}
                    <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", mb: 2 }}>
                        <TextField
                            fullWidth
                            multiline
                            minRows={1}
                            maxRows={3}
                            placeholder='e.g. "show NullPointerException errors from the last 6 hours"'
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            onKeyDown={e => {
                                if (e.key === "Enter" && !e.shiftKey) {
                                    e.preventDefault();
                                    runSearch(query);
                                }
                            }}
                            variant="outlined"
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon color="action" />
                                    </InputAdornment>
                                ),
                                sx: { borderRadius: 2, bgcolor: "grey.50", fontSize: "0.95rem" },
                            }}
                        />
                        <Button
                            variant="contained"
                            onClick={() => runSearch(query)}
                            disabled={!query.trim() || loading}
                            sx={{
                                height: 56, px: 3, borderRadius: 2, fontWeight: 700,
                                flexShrink: 0, minWidth: 110, textTransform: "none", fontSize: "0.95rem",
                            }}
                        >
                            {loading ? <CircularProgress size={20} color="inherit" /> : "Search"}
                        </Button>
                    </Box>

                    {/* Time filter */}
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", mb: 3 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                            <AccessTimeIcon sx={{ fontSize: 15, color: "text.disabled" }} />
                            <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 600, letterSpacing: 0.3 }}>
                                SEARCH WITHIN
                            </Typography>
                        </Box>
                        <ToggleButtonGroup
                            value={timePreset}
                            exclusive
                            onChange={(_, val) => val && setTimePreset(val)}
                            size="small"
                            sx={{
                                bgcolor: "grey.100", borderRadius: "20px", p: "2px",
                                "& .MuiToggleButtonGroup-grouped": {
                                    border: "none !important", borderRadius: "18px !important",
                                    px: 1.8, py: 0.4, fontSize: "0.88rem", fontWeight: 500,
                                    color: "text.secondary", transition: "all 0.15s",
                                    "&.Mui-selected": {
                                        bgcolor: "white", color: "primary.main", fontWeight: 700,
                                        boxShadow: "0 1px 4px rgba(0,0,0,0.12)",
                                    },
                                    "&:hover:not(.Mui-selected)": { bgcolor: "grey.200", color: "text.primary" },
                                },
                            }}
                        >
                            {TIME_PRESETS.map(({ label }) => (
                                <ToggleButton key={label} value={label}>{label}</ToggleButton>
                            ))}
                            <ToggleButton value="custom">Custom</ToggleButton>
                        </ToggleButtonGroup>

                        {timePreset === "custom" && (
                            <Box sx={{ display: "flex", gap: 0.8, alignItems: "center" }}>
                                {[
                                    { label: "Days",  value: customDays,  set: setCustomDays,  max: undefined },
                                    { label: "Hours", value: customHours, set: setCustomHours, max: 23 },
                                    { label: "Mins",  value: customMins,  set: setCustomMins,  max: 59 },
                                ].map(({ label, value, set, max }) => (
                                    <TextField
                                        key={label}
                                        label={label}
                                        type="number"
                                        size="small"
                                        value={value}
                                        onChange={e => set(e.target.value)}
                                        sx={{ width: 72, "& .MuiOutlinedInput-root": { borderRadius: 2 } }}
                                        inputProps={{ min: 0, ...(max !== undefined ? { max } : {}) }}
                                    />
                                ))}
                            </Box>
                        )}
                    </Box>

                    {/* Team filter */}
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, flexWrap: "wrap", mb: 3 }}>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                            <PeopleAltIcon sx={{ fontSize: 15, color: "text.disabled" }} />
                            <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 600, letterSpacing: 0.3 }}>
                                TEAM
                            </Typography>
                        </Box>
                        <Chip
                            label="All" size="small" clickable
                            onClick={() => handleTeamChange('all')}
                            variant={selectedTeam === 'all' ? "filled" : "outlined"}
                            color={selectedTeam === 'all' ? "primary" : "default"}
                            sx={{ borderRadius: "20px", fontWeight: selectedTeam === 'all' ? 700 : 500 }}
                        />
                        {TEAMS.filter(t => t.id !== 'other').map(team => (
                            <Chip
                                key={team.id}
                                label={team.label}
                                size="small"
                                clickable
                                onClick={() => handleTeamChange(team.id)}
                                variant={selectedTeam === team.id ? "filled" : "outlined"}
                                sx={{
                                    borderRadius: "20px", borderColor: team.color,
                                    color: selectedTeam === team.id ? "white" : team.color,
                                    bgcolor: selectedTeam === team.id ? team.color : "transparent",
                                    fontWeight: selectedTeam === team.id ? 700 : 500,
                                    "&:hover": { bgcolor: team.color, color: "white", borderColor: team.color },
                                }}
                            />
                        ))}
                    </Box>

                    {/* Quick Searches */}
                    <Box sx={{ border: "1px solid", borderColor: "grey.200", borderRadius: 2, p: 2, bgcolor: "grey.50" }}>
                        <Typography variant="caption" sx={{
                            display: "block", fontWeight: 700, textTransform: "uppercase",
                            letterSpacing: 0.6, color: "text.secondary", mb: 1.5,
                        }}>
                            Quick Searches
                        </Typography>
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                            {QUICK_SEARCHES.map(({ category, items }) => (
                                <Box key={category} sx={{ display: "flex", alignItems: "flex-start", gap: 1.5 }}>
                                    <Typography variant="caption" sx={{
                                        minWidth: 90, pt: "3px", fontWeight: 600, color: "text.disabled",
                                        fontSize: "0.78rem", textTransform: "uppercase", letterSpacing: 0.4, lineHeight: 1.8,
                                    }}>
                                        {category}
                                    </Typography>
                                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.7 }}>
                                        {items.map(({ label, query: q }) => (
                                            <Chip
                                                key={label} label={label}
                                                onClick={() => handlePromptClick(q)}
                                                clickable size="small" disabled={loading}
                                                color={query === q ? "primary" : "default"}
                                                variant={query === q ? "filled" : "outlined"}
                                                sx={{
                                                    borderRadius: "8px", fontWeight: query === q ? 700 : 400,
                                                    transition: "all 0.15s", bgcolor: query === q ? undefined : "white",
                                                    "&:hover": { borderColor: "primary.main", color: "primary.main" },
                                                }}
                                            />
                                        ))}
                                    </Box>
                                </Box>
                            ))}
                        </Box>
                    </Box>
                </Box>
            </Paper>

            {/* Search Results */}
            {logs && (
                <Box>
                    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mb: 2 }}>
                        <Typography variant="h6" sx={{ color: "primary.main", fontWeight: 700 }}>
                            Search Results
                        </Typography>
                        <Chip label={`${totalHits} total result${totalHits !== 1 ? "s" : ""}`} color="primary" size="small" />
                    </Box>
                    <LogsList logsList={logs} />
                    {totalPages > 1 && (
                        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                            <Pagination
                                count={totalPages}
                                page={page}
                                onChange={handlePageChange}
                                color="primary"
                                shape="rounded"
                            />
                        </Box>
                    )}
                </Box>
            )}

            {message && (
                <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>{message}</Alert>
            )}
        </Box>
    );
};

export default Home;



