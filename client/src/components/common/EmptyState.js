import React from 'react';
import { Box, Button, Typography } from '@mui/material';

const EmptyState = ({ icon, title, description, actionLabel, onAction }) => (
    <Box sx={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        justifyContent: 'center', py: 8, px: 3, textAlign: 'center',
    }}>
        {icon && (
            <Box sx={{ color: 'text.disabled', mb: 2, opacity: 0.4 }}>
                {icon}
            </Box>
        )}
        <Typography variant="h6" color="text.secondary" fontWeight={600} sx={{ mb: 1 }}>
            {title}
        </Typography>
        {description && (
            <Typography variant="body2" color="text.disabled" sx={{ maxWidth: 400, mb: actionLabel ? 3 : 0 }}>
                {description}
            </Typography>
        )}
        {actionLabel && onAction && (
            <Button variant="outlined" onClick={onAction}>
                {actionLabel}
            </Button>
        )}
    </Box>
);

export default EmptyState;



