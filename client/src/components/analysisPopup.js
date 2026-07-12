import React from 'react';
import {
    Box, Button, Chip, CircularProgress, Divider,
    IconButton, Link, Paper, Tooltip, Typography
} from "@mui/material";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import CloseIcon from "@mui/icons-material/Close";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";

function getJiraLink(ticket) {
    if (!ticket || ticket === 'null' || ticket === '<UNKNOWN>') return null;
    if (ticket.startsWith("RS"))
        return `https://engjira.int.kronos.com/browse/${ticket}/`;
    return `https://wfrjira.int.kronos.com/browse/${ticket}/`;
}

const hasTicket = (ticket) =>
    ticket && ticket !== 'null' && ticket !== '<UNKNOWN>' && ticket !== 'unknown';

const SectionHeader = ({ icon, label }) => (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
        {icon}
        <Typography variant="overline" sx={{ fontWeight: 700, letterSpacing: 1, color: "text.secondary" }}>
            {label}
        </Typography>
    </Box>
);

const AnalysisPopup = ({ resp, onClose }) => {
    const ticket  = resp?.agentResponse?.ticket_id;
    const solution = resp?.agentResponse?.solution;
    const alts    = resp?.agentResponse?.alternate_diffs || [];
    const jiraLink = getJiraLink(ticket);

    return (
        <Box sx={{
            position: "absolute",
            top: "50%", left: "50%",
            transform: "translate(-50%, -50%)",
            width: { xs: "95vw", sm: "70vw" },
            maxWidth: 780,
            maxHeight: "88vh",
            bgcolor: "background.paper",
            borderRadius: 3,
            boxShadow: 24,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
        }}>

            {/* Header */}
            <Box sx={{
                px: 3, py: 2,
                background: "linear-gradient(135deg, #003D99 0%, #0065FF 100%)",
                display: "flex", alignItems: "center", justifyContent: "space-between",
            }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                    <CheckCircleOutlineIcon sx={{ color: "white", fontSize: 22 }} />
                    <Box>
                        <Typography variant="subtitle1" sx={{ color: "white", fontWeight: 700, lineHeight: 1.2 }}>
                            AI Exception Analysis
                        </Typography>
                        <Typography variant="caption" sx={{ color: "rgba(255,255,255,0.75)" }}>
                            Root cause identified via git diff correlation
                        </Typography>
                    </Box>
                </Box>
                {onClose && (
                    <IconButton onClick={onClose} size="small" sx={{ color: "white" }}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                )}
            </Box>

            {/* Body â€” scrollable */}
            <Box sx={{ overflowY: "auto", px: 3, py: 3, flex: 1 }}>

                {!resp ? (
                    /* Loading */
                    <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, py: 6 }}>
                        <CircularProgress />
                        <Typography variant="body2" color="text.secondary">
                            Correlating stack trace with git historyâ€¦
                        </Typography>
                    </Box>
                ) : (
                    <>
                        {/* JIRA Ticket */}
                        <Box sx={{ mb: 3 }}>
                            <SectionHeader
                                icon={<ConfirmationNumberOutlinedIcon fontSize="small" color="primary" />}
                                label="Responsible JIRA Ticket"
                            />
                            {hasTicket(ticket) ? (
                                <Chip
                                    label={ticket}
                                    color="primary"
                                    component={Link}
                                    href={jiraLink}
                                    target="_blank"
                                    clickable
                                    icon={<OpenInNewIcon />}
                                    sx={{ fontSize: "0.95rem", px: 1, fontWeight: 700, height: 36 }}
                                />
                            ) : (
                                <Chip
                                    label="No matching ticket found"
                                    variant="outlined"
                                    color="warning"
                                    sx={{ fontSize: "0.85rem" }}
                                />
                            )}
                        </Box>

                        <Divider sx={{ mb: 3 }} />

                        {/* Solution */}
                        <Box sx={{ mb: 3 }}>
                            <SectionHeader
                                icon={<LightbulbOutlinedIcon fontSize="small" sx={{ color: "warning.main" }} />}
                                label="Root Cause &amp; Solution"
                            />
                            <Paper variant="outlined" sx={{ p: 2.5, borderRadius: 2, bgcolor: "grey.50" }}>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        lineHeight: 1.8,
                                        whiteSpace: "pre-wrap",
                                        wordBreak: "break-word",
                                        color: "text.primary",
                                    }}
                                >
                                    {solution || "No solution provided."}
                                </Typography>
                            </Paper>
                        </Box>

                        {/* Alternate Candidates */}
                        {alts.length > 0 && (
                            <>
                                <Divider sx={{ mb: 3 }} />
                                <Box>
                                    <SectionHeader
                                        icon={<CompareArrowsIcon fontSize="small" color="secondary" />}
                                        label={`Alternate Candidates (${alts.length})`}
                                    />
                                    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
                                        {alts.map((alt, i) => {
                                            const altLink = getJiraLink(alt.ticket_id);
                                            return (
                                                <Paper key={i} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                                                    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                                                        <Tooltip title="Open in JIRA">
                                                            <Chip
                                                                label={alt.ticket_id}
                                                                size="small"
                                                                color="secondary"
                                                                variant="outlined"
                                                                component={altLink ? Link : "span"}
                                                                href={altLink || undefined}
                                                                target="_blank"
                                                                clickable={!!altLink}
                                                            />
                                                        </Tooltip>
                                                    </Box>
                                                    <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.6 }}>
                                                        {alt.reason}
                                                    </Typography>
                                                </Paper>
                                            );
                                        })}
                                    </Box>
                                </Box>
                            </>
                        )}
                    </>
                )}
            </Box>

            {/* Footer */}
            {resp && (
                <Box sx={{
                    px: 3, py: 2,
                    borderTop: "1px solid",
                    borderColor: "divider",
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: 1.5,
                    bgcolor: "grey.50",
                }}>
                    {jiraLink && hasTicket(ticket) && (
                        <Button
                            variant="outlined"
                            color="primary"
                            size="small"
                            startIcon={<OpenInNewIcon />}
                            component={Link}
                            href={jiraLink}
                            target="_blank"
                            sx={{ textDecoration: "none" }}
                        >
                            Open in JIRA
                        </Button>
                    )}
                    {onClose && (
                        <Button variant="contained" color="primary" size="small" onClick={onClose}>
                            Close
                        </Button>
                    )}
                </Box>
            )}
        </Box>
    );
};

export default AnalysisPopup;



