import { createTheme } from "@mui/material/styles";

const theme = createTheme({
    typography: {
        fontFamily: "'Calibri', 'Carlito', 'Candara', 'Segoe UI', Arial, sans-serif",
        fontSize: 16,
        h6:      { fontWeight: 700, letterSpacing: 0.5, fontSize: "1.2rem" },
        subtitle1: { fontSize: "1.05rem" },
        body1:   { fontSize: "1rem" },
        body2:   { fontSize: "0.95rem" },
        caption: { fontSize: "0.85rem" },
        button:  { fontSize: "1rem" },
    },
    palette: {
        primary:    { main: "#0052CC", light: "#0065FF", dark: "#003D99" },
        secondary:  { main: "#6554C0" },
        background: { default: "#F0F4F8", paper: "#FFFFFF" },
    },
    shape: { borderRadius: 10 },
    components: {
        MuiButton: {
            styleOverrides: {
                root: { borderRadius: 8, textTransform: "none", fontWeight: 600,
                        fontFamily: "'Calibri', 'Carlito', sans-serif" },
            },
        },
        MuiChip: {
            styleOverrides: {
                root: { borderRadius: 6, fontFamily: "'Calibri', 'Carlito', sans-serif",
                        fontWeight: 500, fontSize: "0.9rem" },
            },
        },
        MuiToggleButton: {
            styleOverrides: {
                root: {
                    fontFamily: "'Calibri', 'Carlito', sans-serif",
                    textTransform: "none",
                    fontWeight: 500,
                    fontSize: "0.9rem",
                    "&.Mui-selected": { fontWeight: 700 },
                },
            },
        },
        MuiTextField: {
            styleOverrides: {
                root: { "& input, & textarea, & label": { fontFamily: "'Calibri', 'Carlito', sans-serif" } },
            },
        },
        MuiSelect: {
            styleOverrides: {
                select: { fontFamily: "'Calibri', 'Carlito', sans-serif" },
            },
        },
        MuiMenuItem: {
            styleOverrides: {
                root: { fontFamily: "'Calibri', 'Carlito', sans-serif" },
            },
        },
        MuiPaper: {
            styleOverrides: {
                root: { borderRadius: 12 },
            },
        },
        MuiTableCell: {
            styleOverrides: {
                root: { fontFamily: "'Calibri', 'Carlito', sans-serif" },
            },
        },
    },
});

export default theme;

