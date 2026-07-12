import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Chip, Grid, Typography } from '@mui/material';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import FingerprintIcon from '@mui/icons-material/Fingerprint';
import DnsIcon from '@mui/icons-material/Dns';
import GroupWorkIcon from '@mui/icons-material/GroupWork';
import FilterListIcon from '@mui/icons-material/FilterList';
import MetricCard from '../components/dashboard/MetricCard';
import ErrorTrendChart from '../components/dashboard/ErrorTrendChart';
import TeamErrorChart from '../components/dashboard/TeamErrorChart';
import TopExceptionsTable from '../components/dashboard/TopExceptionsTable';
import EmptyState from '../components/common/EmptyState';
import { getDashboardStats } from '../services/api';
import { TEAMS } from '../config/teams';

const STATUS_FILTERS = [
    { label: 'All Errors', value: '' },
    { label: '4xx Client Errors', value: '4xx', color: '#FF8B00' },
    { label: '5xx Server Errors', value: '5xx', color: '#D32F2F' },
];

const DashboardPage = () => {
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(true);
    const [minutes, setMinutes] = useState(60);
    const [statusFilter, setStatusFilter] = useState('');
    const [lastUpdated, setLastUpdated] = useState(null);
    const timerRef = useRef(null);

    const fetchStats = useCallback((mins, sf) => {
        setLoading(true);
        getDashboardStats(mins, sf)
            .then(data => {
                setStats(data);
                setLastUpdated(new Date());
            })
            .catch(() => setStats(null))
            .finally(() => setLoading(false));
    }, []);

    useEffect(() => {
        fetchStats(minutes, statusFilter);
        clearInterval(timerRef.current);
        timerRef.current = setInterval(() => fetchStats(minutes, statusFilter), 60_000);
        return () => clearInterval(timerRef.current);
    }, [minutes, statusFilter, fetchStats]);

    const handleRangeChange = (newMinutes) => {
        setMinutes(newMinutes);
    };

    // Find most active team
    const mostActiveTeam = stats?.errorsByTeam
        ? Object.entries(stats.errorsByTeam).sort((a, b) => b[1] - a[1])[0]
        : null;
    const mostActiveTeamLabel = mostActiveTeam
        ? TEAMS.find(t => t.id === mostActiveTeam[0])?.label || mostActiveTeam[0]
        : '\u2014';

    const isEmpty = !loading && stats && stats.totalErrors === 0;

    return (
        <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="h5" fontWeight={700}>
                    Dashboard
                </Typography>
                {lastUpdated && (
                    <Typography variant="caption" color="text.secondary">
                        Updated {lastUpdated.toLocaleTimeString()}
                    </Typography>
                )}
            </Box>

            {/* Status filter chips */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3, flexWrap: 'wrap' }}>
                <FilterListIcon sx={{ fontSize: 16, color: 'text.disabled' }} />
                <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 600, letterSpacing: 0.3, mr: 0.5 }}>
                    FILTER
                </Typography>
                {STATUS_FILTERS.map(sf => (
                    <Chip
                        key={sf.value}
                        label={sf.label}
                        size="small"
                        clickable
                        onClick={() => setStatusFilter(sf.value)}
                        variant={statusFilter === sf.value ? 'filled' : 'outlined'}
                        sx={{
                            borderRadius: '20px',
                            fontWeight: statusFilter === sf.value ? 700 : 500,
                            borderColor: sf.color || 'primary.main',
                            color: statusFilter === sf.value ? 'white' : (sf.color || 'primary.main'),
                            bgcolor: statusFilter === sf.value ? (sf.color || 'primary.main') : 'transparent',
                            '&:hover': {
                                bgcolor: sf.color || 'primary.main',
                                color: 'white',
                                borderColor: sf.color || 'primary.main',
                            },
                        }}
                    />
                ))}
            </Box>

            {isEmpty ? (
                <EmptyState
                    icon={<ErrorOutlineIcon sx={{ fontSize: 56 }} />}
                    title="No errors found"
                    description={statusFilter
                        ? `No ${statusFilter} errors detected in the selected time window. Try removing the filter or expanding the time range.`
                        : "No exceptions detected in the selected time window. Try expanding the time range."}
                />
            ) : (
                <>
                    {/* Metric cards */}
                    <Grid container spacing={2} sx={{ mb: 3 }}>
                        <Grid item xs={12} sm={6} md={3}>
                            <MetricCard
                                icon={<ErrorOutlineIcon />}
                                title={statusFilter ? `${statusFilter} Errors` : "Total Errors"}
                                value={stats?.totalErrors ?? 0}
                                color="#D32F2F"
                                loading={loading}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <MetricCard
                                icon={<FingerprintIcon />}
                                title="Unique Error Types"
                                value={stats?.uniqueDigests ?? 0}
                                color="#6554C0"
                                loading={loading}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <MetricCard
                                icon={<DnsIcon />}
                                title="Environments"
                                value={stats?.topEnvironments?.length ?? 0}
                                color="#00A3BF"
                                loading={loading}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6} md={3}>
                            <MetricCard
                                icon={<GroupWorkIcon />}
                                title="Most Active Team"
                                value={mostActiveTeamLabel}
                                color={TEAMS.find(t => t.id === mostActiveTeam?.[0])?.color || '#0052CC'}
                                loading={loading}
                            />
                        </Grid>
                    </Grid>

                    {/* Trend chart */}
                    <Box sx={{ mb: 3 }}>
                        <ErrorTrendChart
                            data={stats?.errorTrend || []}
                            selectedRange={minutes}
                            onRangeChange={handleRangeChange}
                        />
                    </Box>

                    {/* Two-column: Team chart + Top exceptions */}
                    <Grid container spacing={2}>
                        <Grid item xs={12} md={5}>
                            <TeamErrorChart data={stats?.errorsByTeam || {}} />
                        </Grid>
                        <Grid item xs={12} md={7}>
                            <TopExceptionsTable data={stats?.topExceptions || []} />
                        </Grid>
                    </Grid>
                </>
            )}
        </Box>
    );
};

export default DashboardPage;



