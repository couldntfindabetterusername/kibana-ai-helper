import React, { useCallback, useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
    Box, Button, Chip, Grid, IconButton, Modal, Paper,
    Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
    Tooltip, Typography
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import EventIcon from '@mui/icons-material/Event';
import UpdateIcon from '@mui/icons-material/Update';
import RepeatIcon from '@mui/icons-material/Repeat';
import DnsIcon from '@mui/icons-material/Dns';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import MetricCard from '../components/dashboard/MetricCard';
import ErrorTrendChart from '../components/dashboard/ErrorTrendChart';
import StackTraceViewer from '../components/common/StackTraceViewer';
import EmptyState from '../components/common/EmptyState';
import AnalysisPopup from '../components/analysisPopup';
import { classifySeverity, SEVERITY_CONFIG } from '../config/severity';
import { getErrorDetail, analyzeDigest } from '../services/api';

const fmtDate = (ms) => ms ? new Date(ms).toLocaleString() : 'â€”';

const ErrorDetailPage = () => {
    const { digest } = useParams();
    const [detail, setDetail] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [analysisOpen, setAnalysisOpen] = useState(false);
    const [analysisData, setAnalysisData] = useState(null);

    const fetchDetail = useCallback(() => {
        setLoading(true);
        getErrorDetail(digest)
            .then(data => { setDetail(data); setError(null); })
            .catch(() => setError('Failed to load error detail'))
            .finally(() => setLoading(false));
    }, [digest]);

    useEffect(() => { fetchDetail(); }, [fetchDetail]);

    const handleAnalyse = () => {
        setAnalysisData(null);
        setAnalysisOpen(true);
        analyzeDigest(digest).then(setAnalysisData).catch(console.error);
    };

    if (loading) {
        return (
            <Box>
                <Typography color="text.secondary">Loading error details...</Typography>
            </Box>
        );
    }

    if (error || !detail) {
        return (
            <Box>
                <Button component={Link} to="/errors" startIcon={<ArrowBackIcon />} sx={{ mb: 2 }}>
                    Back to Error Monitor
                </Button>
                <EmptyState
                    icon={<ErrorOutlineIcon sx={{ fontSize: 56 }} />}
                    title="Error not found"
                    description={error || "Could not load details for this error digest."}
                />
            </Box>
        );
    }

    const severity = classifySeverity({ exceptionClass: detail.exceptionClass, count: detail.totalCount });
    const severityConfig = SEVERITY_CONFIG[severity];
    const shortClass = detail.exceptionClass?.split('.')?.pop() || 'Unknown';

    return (
        <Box>
            {/* Back link */}
            <Button component={Link} to="/errors" startIcon={<ArrowBackIcon />} size="small" sx={{ mb: 2 }}>
                Back to Error Monitor
            </Button>

            {/* Heading */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1, flexWrap: 'wrap' }}>
                <Typography variant="h5" fontWeight={700}>
                    {shortClass}
                </Typography>
                <Chip
                    label={severityConfig?.label}
                    size="small"
                    sx={{
                        height: 24, fontWeight: 700,
                        bgcolor: severityConfig?.bgColor, color: severityConfig?.color,
                        border: `1px solid ${severityConfig?.color}40`,
                    }}
                />
                <Button variant="contained" color="primary" size="small" onClick={handleAnalyse}>
                    Analyse
                </Button>
            </Box>

            {/* Full exception class + digest */}
            <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', display: 'block', mb: 0.5 }}>
                {detail.exceptionClass}
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                <Typography variant="caption" color="text.disabled" sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }}>
                    Logger: {detail.logger}
                </Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 3 }}>
                <Typography variant="caption" color="text.disabled" sx={{ fontFamily: 'monospace', fontSize: '0.72rem' }}>
                    Digest: {digest}
                </Typography>
                <Tooltip title="Copy digest">
                    <IconButton size="small" onClick={() => navigator.clipboard.writeText(digest)}>
                        <ContentCopyIcon sx={{ fontSize: 14 }} />
                    </IconButton>
                </Tooltip>
            </Box>

            {/* Metric cards */}
            <Grid container spacing={2} sx={{ mb: 3 }}>
                <Grid item xs={12} sm={6} md={3}>
                    <MetricCard
                        icon={<EventIcon />}
                        title="First Seen"
                        value={detail.firstSeen ? new Date(detail.firstSeen).toLocaleDateString() : 'â€”'}
                        color="#0052CC"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <MetricCard
                        icon={<UpdateIcon />}
                        title="Last Seen"
                        value={detail.lastSeen ? new Date(detail.lastSeen).toLocaleDateString() : 'â€”'}
                        color="#6554C0"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <MetricCard
                        icon={<RepeatIcon />}
                        title="Total Occurrences"
                        value={detail.totalCount}
                        color="#D32F2F"
                    />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                    <MetricCard
                        icon={<DnsIcon />}
                        title="Environments"
                        value={detail.environments?.length || 0}
                        color="#00A3BF"
                    />
                </Grid>
            </Grid>

            {/* Trend chart */}
            {detail.trend && detail.trend.length > 0 && (
                <Box sx={{ mb: 3 }}>
                    <ErrorTrendChart
                        data={detail.trend}
                        title="Error Trend (24h)"
                    />
                </Box>
            )}

            {/* Environments */}
            {detail.environments && detail.environments.length > 0 && (
                <Paper elevation={1} sx={{ p: 2.5, mb: 3 }}>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                        Affected Environments
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                        {detail.environments.map(e => (
                            <Chip
                                key={e.env}
                                label={`${e.env} (${e.count})`}
                                size="small"
                                variant="outlined"
                                color="primary"
                            />
                        ))}
                    </Box>
                </Paper>
            )}

            {/* Stack trace */}
            {detail.stacktrace && (
                <Paper elevation={1} sx={{ p: 2.5, mb: 3 }}>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                        Stack Trace
                    </Typography>
                    <StackTraceViewer stacktrace={detail.stacktrace} />
                </Paper>
            )}

            {/* Recent occurrences table */}
            {detail.recentOccurrences && detail.recentOccurrences.length > 0 && (
                <Paper elevation={1} sx={{ p: 2.5, mb: 3 }}>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                        Recent Occurrences
                    </Typography>
                    <TableContainer>
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Timestamp</TableCell>
                                    <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Environment</TableCell>
                                    <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Company</TableCell>
                                    <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Artifact</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {detail.recentOccurrences.map((occ, i) => (
                                    <TableRow key={i} hover>
                                        <TableCell>
                                            <Typography variant="caption">{fmtDate(occ.timestamp ? new Date(occ.timestamp).getTime() : null)}</Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip label={occ.env || 'â€”'} size="small" variant="outlined" sx={{ fontSize: '0.75rem' }} />
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="caption">{occ.company || 'â€”'}</Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.75rem' }}>
                                                {occ.artifact || 'â€”'}
                                            </Typography>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            )}

            {/* Inline Analysis section */}
            {analysisData && !analysisOpen && (
                <Paper elevation={1} sx={{ p: 2.5, mb: 3 }}>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>
                        AI Analysis
                    </Typography>
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.8 }}>
                        {analysisData?.agentResponse?.solution || 'No analysis available.'}
                    </Typography>
                </Paper>
            )}

            {/* Analysis modal */}
            <Modal open={analysisOpen} onClose={() => setAnalysisOpen(false)}>
                <AnalysisPopup resp={analysisData} onClose={() => setAnalysisOpen(false)} />
            </Modal>
        </Box>
    );
};

export default ErrorDetailPage;



