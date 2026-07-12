import React, { useState } from 'react';
import { Box, Button, IconButton, Tooltip, Typography } from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import UnfoldLessIcon from '@mui/icons-material/UnfoldLess';

const INITIAL_LINES = 8;

const parseLine = (line) => {
    const match = line.match(/^\s*at\s+([\w.$]+)\.([\w$<>]+)\(([^)]+)\)/);
    if (match) {
        return { type: 'frame', package: match[1], method: match[2], location: match[3] };
    }
    if (line.match(/^(Caused by:|[\w.]+(Exception|Error))/)) {
        return { type: 'exception', text: line };
    }
    return { type: 'plain', text: line };
};

const StackTraceViewer = ({ stacktrace }) => {
    const [expanded, setExpanded] = useState(false);
    const [copied, setCopied] = useState(false);

    if (!stacktrace) return null;

    const lines = stacktrace.split('\n').filter(l => l.trim());
    const visibleLines = expanded ? lines : lines.slice(0, INITIAL_LINES);
    const hasMore = lines.length > INITIAL_LINES;

    const handleCopy = () => {
        navigator.clipboard.writeText(stacktrace);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <Box sx={{
            bgcolor: '#1E1E2E', borderRadius: 2, p: 2, position: 'relative',
            fontFamily: '"JetBrains Mono", "Fira Code", monospace !important',
            fontSize: '0.78rem', lineHeight: 1.6, overflowX: 'auto',
        }}>
            {/* Copy button */}
            <Tooltip title={copied ? 'Copied!' : 'Copy stack trace'}>
                <IconButton
                    onClick={handleCopy}
                    size="small"
                    sx={{ position: 'absolute', top: 8, right: 8, color: 'grey.500', '&:hover': { color: 'white' } }}
                >
                    <ContentCopyIcon sx={{ fontSize: 16 }} />
                </IconButton>
            </Tooltip>

            {visibleLines.map((line, i) => {
                const parsed = parseLine(line);
                if (parsed.type === 'exception') {
                    return (
                        <Typography key={i} component="div" sx={{
                            fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit',
                            color: '#F44336', fontWeight: 700,
                        }}>
                            {parsed.text}
                        </Typography>
                    );
                }
                if (parsed.type === 'frame') {
                    return (
                        <Typography key={i} component="div" sx={{
                            fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit',
                            pl: 2,
                        }}>
                            <Box component="span" sx={{ color: '#6A6A8A' }}>at </Box>
                            <Box component="span" sx={{ color: '#8888AA' }}>{parsed.package}.</Box>
                            <Box component="span" sx={{ color: '#64B5F6', fontWeight: 600 }}>{parsed.method}</Box>
                            <Box component="span" sx={{ color: '#6A6A8A' }}>(</Box>
                            <Box component="span" sx={{ color: '#CE93D8' }}>{parsed.location}</Box>
                            <Box component="span" sx={{ color: '#6A6A8A' }}>)</Box>
                        </Typography>
                    );
                }
                return (
                    <Typography key={i} component="div" sx={{
                        fontFamily: 'inherit', fontSize: 'inherit', lineHeight: 'inherit',
                        color: '#BDBDBD',
                    }}>
                        {parsed.text}
                    </Typography>
                );
            })}

            {hasMore && (
                <Button
                    size="small"
                    onClick={() => setExpanded(!expanded)}
                    startIcon={expanded ? <UnfoldLessIcon /> : <UnfoldMoreIcon />}
                    sx={{
                        mt: 1, color: '#64B5F6', textTransform: 'none',
                        fontSize: '0.75rem', fontFamily: 'inherit',
                    }}
                >
                    {expanded ? 'Show less' : `Show all (${lines.length} lines)`}
                </Button>
            )}
        </Box>
    );
};

export default StackTraceViewer;



