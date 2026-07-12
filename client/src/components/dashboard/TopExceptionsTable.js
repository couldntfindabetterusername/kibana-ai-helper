import React from 'react';
import { Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';

const shortClass = (cls) => cls?.split('.')?.pop() || cls || 'Unknown';

const timeAgo = (ms) => {
    if (!ms) return 'â€”';
    const diff = Date.now() - ms;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
};

const TopExceptionsTable = ({ data = [] }) => {
    const navigate = useNavigate();

    if (data.length === 0) return null;

    return (
        <Paper elevation={1} sx={{ p: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                Top Exceptions
            </Typography>
            <TableContainer>
                <Table size="small">
                    <TableHead>
                        <TableRow>
                            <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Exception</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Count</TableCell>
                            <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Last Seen</TableCell>
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {data.map((row, i) => (
                            <TableRow
                                key={i}
                                hover
                                onClick={() => row.digest && navigate(`/errors/${row.digest}`)}
                                sx={{ cursor: row.digest ? 'pointer' : 'default' }}
                            >
                                <TableCell>
                                    <Tooltip title={row.exceptionClass} placement="top-start">
                                        <Typography variant="body2" noWrap sx={{ maxWidth: 250, fontSize: '0.85rem' }}>
                                            {shortClass(row.exceptionClass)}
                                        </Typography>
                                    </Tooltip>
                                </TableCell>
                                <TableCell align="right">
                                    <Typography variant="body2" fontWeight={600} color="error.main" sx={{ fontSize: '0.85rem' }}>
                                        {row.count.toLocaleString()}
                                    </Typography>
                                </TableCell>
                                <TableCell align="right">
                                    <Typography variant="caption" color="text.secondary">
                                        {timeAgo(row.lastSeen)}
                                    </Typography>
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            </TableContainer>
        </Paper>
    );
};

export default TopExceptionsTable;



