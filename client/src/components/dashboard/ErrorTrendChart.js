import React from 'react';
import { Box, Chip, Paper, Typography, useTheme } from '@mui/material';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';

const TIME_RANGES = [
    { label: '1h',  minutes: 60 },
    { label: '6h',  minutes: 360 },
    { label: '24h', minutes: 1440 },
    { label: '7d',  minutes: 10080 },
];

const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <Paper sx={{ px: 1.5, py: 1, boxShadow: 3 }}>
            <Typography variant="caption" color="text.secondary">
                {new Date(label).toLocaleString()}
            </Typography>
            <Typography variant="body2" fontWeight={700} color="error.main">
                {payload[0].value} errors
            </Typography>
        </Paper>
    );
};

const ErrorTrendChart = ({ data = [], selectedRange, onRangeChange, title = 'Error Trend' }) => {
    const theme = useTheme();

    const formatXAxis = (ts) => {
        const d = new Date(ts);
        if (selectedRange >= 1440) return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
        return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <Paper elevation={1} sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="subtitle2" fontWeight={700}>
                    {title}
                </Typography>
                {onRangeChange && (
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                        {TIME_RANGES.map(r => (
                            <Chip
                                key={r.label}
                                label={r.label}
                                size="small"
                                clickable
                                onClick={() => onRangeChange(r.minutes)}
                                color={selectedRange === r.minutes ? 'primary' : 'default'}
                                variant={selectedRange === r.minutes ? 'filled' : 'outlined'}
                                sx={{ fontSize: '0.75rem', height: 24 }}
                            />
                        ))}
                    </Box>
                )}
            </Box>
            <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                        <linearGradient id="errorGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={theme.palette.error.main} stopOpacity={0.3} />
                            <stop offset="95%" stopColor={theme.palette.error.main} stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                    <XAxis dataKey="timestamp" tickFormatter={formatXAxis} tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                        type="monotone"
                        dataKey="count"
                        stroke={theme.palette.error.main}
                        strokeWidth={2}
                        fill="url(#errorGradient)"
                        dot={false}
                        activeDot={{ r: 4 }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </Paper>
    );
};

export default ErrorTrendChart;



