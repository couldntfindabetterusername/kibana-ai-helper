import React from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import GlobalStyles from "@mui/material/GlobalStyles";
import theme from "./theme";
import AppLayout from "./components/layout/AppLayout";
import DashboardPage from "./pages/DashboardPage";
import SearchPage from "./pages/SearchPage";
import ErrorMonitorPage from "./pages/ErrorMonitorPage";
import ErrorDetailPage from "./pages/ErrorDetailPage";

function App() {
    return (
        <ThemeProvider theme={theme}>
            <CssBaseline />
            <GlobalStyles styles={{
                "*, *::before, *::after": {
                    fontFamily: "'Calibri', 'Carlito', 'Candara', 'Segoe UI', Arial, sans-serif !important",
                },
            }} />
            <BrowserRouter>
                <Routes>
                    <Route element={<AppLayout />}>
                        <Route path="/" element={<DashboardPage />} />
                        <Route path="/search" element={<SearchPage />} />
                        <Route path="/errors" element={<ErrorMonitorPage />} />
                        <Route path="/errors/:digest" element={<ErrorDetailPage />} />
                    </Route>
                </Routes>
            </BrowserRouter>
        </ThemeProvider>
    );
}

export default App;



