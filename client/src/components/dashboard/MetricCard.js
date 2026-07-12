import React from 'react';
import { Box, Paper, Skeleton, Typography } from '@mui/material';

const MetricCard = ({ icon, title, value, color = '#0052CC', loading }) => (
    <Paper
        elevation={1}
        sx={{
            p: 2.5, display: 'flex', alignItems: 'center', gap: 2,
            borderLeft: '4px solid', borderLeftColor: color,
            transition: 'box-shadow 0.2s', '&:hover': { boxShadow: 4 },
        }}
    >
        <Box sx={{
            width: 44, height: 44, borderRadius: 2,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            bgcolor: `${color}14`,
        }}>
            {icon && React.cloneElement(icon, { sx: { color, fontSize: 24 } })}
        </Box>
        <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.3, textTransform: 'uppercase', fontSize: '0.72rem' }}>
                {title}
            </Typography>
            {loading ? (
                <Skeleton width={60} height={32} />
            ) : (
                <Typography variant="h5" fontWeight={700} sx={{ color, lineHeight: 1.2 }}>
                    {typeof value === 'number' ? value.toLocaleString() : value}
                </Typography>
            )}
        </Box>
    </Paper>
);

export default MetricCard;



