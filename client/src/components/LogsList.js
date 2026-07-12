import React from 'react';
import { Box } from "@mui/material";
import LogDetails from "./logDetails";

const LogsList = ({ logsList }) => {
    return (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
            {logsList.map((log, index) => (
                <LogDetails key={index} log={log._source} />
            ))}
        </Box>
    );
};

export default LogsList;



