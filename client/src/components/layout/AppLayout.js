import React, { useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
    AppBar, Box, Drawer, IconButton, List, ListItemButton,
    ListItemIcon, ListItemText, Toolbar, Tooltip, Typography, useMediaQuery,
    useTheme
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import SearchIcon from '@mui/icons-material/Search';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutline';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import BugReportIcon from '@mui/icons-material/BugReport';

const DRAWER_WIDTH = 240;
const DRAWER_COLLAPSED = 64;

const NAV_ITEMS = [
    { label: 'Dashboard',     path: '/',        icon: <DashboardIcon /> },
    { label: 'Log Search',    path: '/search',  icon: <SearchIcon /> },
    { label: 'Error Monitor', path: '/errors',  icon: <ErrorOutlineIcon /> },
];

const AppLayout = () => {
    const theme = useTheme();
    const isMobile = useMediaQuery(theme.breakpoints.down('lg'));
    const [open, setOpen] = useState(!isMobile);
    const location = useLocation();
    const navigate = useNavigate();

    const drawerWidth = open ? DRAWER_WIDTH : DRAWER_COLLAPSED;

    const isActive = (path) => {
        if (path === '/') return location.pathname === '/';
        return location.pathname.startsWith(path);
    };

    const drawerContent = (
        <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            {/* Drawer header */}
            <Box sx={{
                display: 'flex', alignItems: 'center', justifyContent: open ? 'space-between' : 'center',
                px: open ? 2 : 0, py: 1.5, minHeight: 48,
            }}>
                {open && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <BugReportIcon color="primary" sx={{ fontSize: 24 }} />
                        <Typography variant="subtitle2" fontWeight={700} color="primary.dark" noWrap>
                            Log Monitor
                        </Typography>
                    </Box>
                )}
                <IconButton onClick={() => setOpen(!open)} size="small">
                    {open ? <ChevronLeftIcon /> : <MenuIcon />}
                </IconButton>
            </Box>

            {/* Nav items */}
            <List sx={{ flex: 1, pt: 1 }}>
                {NAV_ITEMS.map(item => {
                    const active = isActive(item.path);
                    return (
                        <Tooltip key={item.path} title={open ? '' : item.label} placement="right">
                            <ListItemButton
                                onClick={() => navigate(item.path)}
                                sx={{
                                    mx: 1, mb: 0.5, borderRadius: 2,
                                    minHeight: 44, justifyContent: open ? 'initial' : 'center',
                                    bgcolor: active ? 'primary.main' : 'transparent',
                                    color: active ? 'white' : 'text.secondary',
                                    '&:hover': {
                                        bgcolor: active ? 'primary.dark' : 'action.hover',
                                    },
                                }}
                            >
                                <ListItemIcon sx={{
                                    minWidth: 0, mr: open ? 2 : 0,
                                    justifyContent: 'center',
                                    color: active ? 'white' : 'text.secondary',
                                }}>
                                    {item.icon}
                                </ListItemIcon>
                                {open && (
                                    <ListItemText
                                        primary={item.label}
                                        primaryTypographyProps={{
                                            fontSize: '0.9rem', fontWeight: active ? 700 : 500,
                                        }}
                                    />
                                )}
                            </ListItemButton>
                        </Tooltip>
                    );
                })}
            </List>

            {/* Status footer */}
            {open && (
                <Box sx={{ px: 2, py: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.72rem' }}>
                        AI-powered Java exception analysis
                    </Typography>
                </Box>
            )}
        </Box>
    );

    return (
        <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
            {/* Sidebar */}
            <Drawer
                variant="permanent"
                sx={{
                    width: drawerWidth,
                    flexShrink: 0,
                    transition: 'width 0.2s',
                    '& .MuiDrawer-paper': {
                        width: drawerWidth,
                        transition: 'width 0.2s',
                        boxSizing: 'border-box',
                        borderRight: '1px solid',
                        borderColor: 'divider',
                        overflowX: 'hidden',
                    },
                }}
            >
                {drawerContent}
            </Drawer>

            {/* Main content */}
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                {/* Slim AppBar */}
                <AppBar
                    position="sticky"
                    elevation={0}
                    sx={{
                        background: 'linear-gradient(135deg, #003D99 0%, #0065FF 100%)',
                        borderBottom: '1px solid rgba(255,255,255,0.1)',
                    }}
                >
                    <Toolbar sx={{ minHeight: '48px !important', gap: 1.5 }}>
                        <Typography variant="h6" sx={{ lineHeight: 1.2, fontSize: '1.05rem' }}>
                            {NAV_ITEMS.find(i => isActive(i.path))?.label || 'Log Monitoring Agent'}
                        </Typography>
                    </Toolbar>
                </AppBar>

                {/* Page content */}
                <Box sx={{ flex: 1, p: 3 }}>
                    <Outlet />
                </Box>
            </Box>
        </Box>
    );
};

export default AppLayout;



