import {Box, Paper} from "@mui/material";
import React from "react";
import LogDetails from "./logDetails";

const Log = ({log}) => {

    return (
        <Paper sx={{ borderRadius: 2, boxShadow: 3, width: "100%"}}>
            <Box sx={{ p: 3 }}>
                <LogDetails log={log}/>
            </Box>
        </Paper>

    )
}

export default Log;


