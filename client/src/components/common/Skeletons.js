import React from 'react';
import { Box, Paper, Skeleton } from '@mui/material';

export const LogSkeleton = () => (
    <Paper sx={{ p: 3, mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
            <Skeleton width={200} height={28} />
            <Skeleton width={140} height={20} />
        </Box>
        <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
            <Skeleton width={80} height={28} variant="rounded" />
            <Skeleton width={100} height={28} variant="rounded" />
            <Skeleton width={120} height={28} variant="rounded" />
        </Box>
        <Skeleton width="100%" height={60} variant="rounded" />
        <Box sx={{ mt: 2 }}>
            <Skeleton width={90} height={36} variant="rounded" />
        </Box>
    </Paper>
);

export const ErrorCardSkeleton = () => (
    <Paper variant="outlined" sx={{ p: 2, borderLeft: '3px solid', borderLeftColor: 'grey.300' }}>
        <Skeleton width="70%" height={24} sx={{ mb: 1 }} />
        <Skeleton width="90%" height={16} sx={{ mb: 0.5 }} />
        <Skeleton width="60%" height={16} sx={{ mb: 2 }} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
                <Skeleton width={100} height={14} />
                <Skeleton width={80} height={22} variant="rounded" sx={{ mt: 0.5 }} />
            </Box>
            <Skeleton width={75} height={32} variant="rounded" />
        </Box>
    </Paper>
);

export const MetricCardSkeleton = () => (
    <Paper elevation={1} sx={{ p: 2.5, display: 'flex', alignItems: 'center', gap: 2, borderLeft: '4px solid', borderLeftColor: 'grey.300' }}>
        <Skeleton variant="rounded" width={44} height={44} />
        <Box>
            <Skeleton width={80} height={14} sx={{ mb: 0.5 }} />
            <Skeleton width={60} height={32} />
        </Box>
    </Paper>
);



