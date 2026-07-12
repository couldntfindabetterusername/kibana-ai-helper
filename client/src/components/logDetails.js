import React, { useState } from 'react';
import {
    Accordion, AccordionDetails, AccordionSummary, Box, Button, Chip,
    IconButton, Modal, Paper, Tooltip, Typography
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { Link } from 'react-router-dom';
import { analyzeDigest } from "../services/api";
import { classifySeverity, SEVERITY_CONFIG } from "../config/severity";
import AnalysisPopup from "./analysisPopup";
import StackTraceViewer from "./common/StackTraceViewer";

const shortClass = (cls) => cls?.split(".")?.pop() || cls || "Unknown Error";

const LogDetails = ({ log }) => {
    const [analysisData, setAnalysisData] = useState(null);
    const [analysisOpen, setAnalysisOpen] = useState(false);

    const { exception, mdc } = log;
    const severity = classifySeverity({ exceptionClass: exception?.exception_class, count: 1 });
    const severityConfig = SEVERITY_CONFIG[severity];
    const digest = exception?.digest;
    const timestamp = log["@timestamp"];
    const env = log["env.id"];
    const company = mdc && Object.keys(mdc).length > 0 ? mdc.company?.id : "53570";
    const artifact = log["artifact.version"];

    const handleAnalyse = () => {
        setAnalysisData(null);
        setAnalysisOpen(true);
        analyzeDigest(digest).then(setAnalysisData).catch(console.error);
    };

    return (
        <Paper variant="outlined" sx={{
            overflow: 'hidden', mb: 2,
            borderLeft: '4px solid', borderLeftColor: severityConfig?.color || '#999',
        }}>
            {/* Header */}
            <Box sx={{
                px: 2.5, py: 1.5, display: 'flex', alignItems: 'center',
                justifyContent: 'space-between', flexWrap: 'wrap', gap: 1,
                bgcolor: `${severityConfig?.color || '#999'}08`,
            }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0 }}>
                    <Chip
                        label={severityConfig?.label || 'Unknown'}
                        size="small"
                        sx={{
                            height: 22, fontSize: '0.72rem', fontWeight: 700,
                            bgcolor: severityConfig?.bgColor, color: severityConfig?.color,
                        }}
                    />
                    <Tooltip title={exception?.exception_class}>
                        <Typography variant="subtitle2" fontWeight={700} color="error.dark" noWrap>
                            {shortClass(exception?.exception_class)}
                        </Typography>
                    </Tooltip>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {timestamp && (
                        <Typography variant="caption" color="text.secondary">
                            {new Date(timestamp).toLocaleString()}
                        </Typography>
                    )}
                    <Button size="small" variant="contained" color="primary" onClick={handleAnalyse}>
                        Analyse
                    </Button>
                    {digest && (
                        <Tooltip title="View error details">
                            <IconButton component={Link} to={`/errors/${digest}`} size="small" color="primary">
                                <OpenInNewIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    )}
                </Box>
            </Box>

            {/* Metadata chips */}
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {env && <Chip label={`Env: ${env}`} size="small" variant="outlined" sx={{ fontSize: '0.8rem' }} />}
                {company && <Chip label={`Company: ${company}`} size="small" variant="outlined" sx={{ fontSize: '0.8rem' }} />}
                {artifact && <Chip label={`Artifact: ${artifact}`} size="small" variant="outlined" sx={{ fontSize: '0.8rem' }} />}
            </Box>

            {/* Stack trace accordion */}
            {exception?.stacktrace && (
                <Accordion disableGutters elevation={0} sx={{ '&:before': { display: 'none' }, borderTop: '1px solid', borderColor: 'divider' }}>
                    <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 2.5, minHeight: 40, '& .MuiAccordionSummary-content': { my: 0.5 } }}>
                        <Typography variant="caption" fontWeight={600} color="text.secondary">
                            Stack Trace
                        </Typography>
                    </AccordionSummary>
                    <AccordionDetails sx={{ px: 2.5, pt: 0, pb: 2 }}>
                        <StackTraceViewer stacktrace={exception.stacktrace} />
                    </AccordionDetails>
                </Accordion>
            )}

            {/* Metadata accordion */}
            <Accordion disableGutters elevation={0} sx={{ '&:before': { display: 'none' }, borderTop: '1px solid', borderColor: 'divider' }}>
                <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ px: 2.5, minHeight: 40, '& .MuiAccordionSummary-content': { my: 0.5 } }}>
                    <Typography variant="caption" fontWeight={600} color="text.secondary">
                        Additional Details
                    </Typography>
                </AccordionSummary>
                <AccordionDetails sx={{ px: 2.5, pt: 0, pb: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        {digest && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 60 }}>Digest:</Typography>
                                <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{digest}</Typography>
                                <Tooltip title="Copy digest">
                                    <IconButton size="small" onClick={() => navigator.clipboard.writeText(digest)}>
                                        <ContentCopyIcon sx={{ fontSize: 14 }} />
                                    </IconButton>
                                </Tooltip>
                            </Box>
                        )}
                        {log.logger_name && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 60 }}>Logger:</Typography>
                                <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{log.logger_name}</Typography>
                            </Box>
                        )}
                        {mdc?.task?.type && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 60 }}>Task:</Typography>
                                <Typography variant="caption">{mdc.task.type}</Typography>
                            </Box>
                        )}
                        {mdc?.trace?.id && (
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography variant="caption" color="text.secondary" sx={{ minWidth: 60 }}>Trace ID:</Typography>
                                <Typography variant="caption" sx={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{mdc.trace.id}</Typography>
                            </Box>
                        )}
                    </Box>
                </AccordionDetails>
            </Accordion>

            {/* Analysis modal */}
            <Modal open={analysisOpen} onClose={() => setAnalysisOpen(false)}>
                <AnalysisPopup resp={analysisData} onClose={() => setAnalysisOpen(false)} />
            </Modal>
        </Paper>
    );
};

export default LogDetails;



