import React, {useState} from 'react';
import {Box, Button, LinearProgress, List, ListItem, ListItemText, Paper, TextField, Typography} from "@mui/material";

const AgentChat = () => {
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const sendMessage = () => {
        setMessages([...messages, {user: 'Agent', text: newMessage}]);
        setNewMessage('');
        setLoading(true);
    }

    return (
        <Box
            sx={{
                width: '100%',
                maxWidth: 500,
                margin: '0 auto',
                padding: 2,
                backgroundColor: '#f9f9f9',
                borderRadius: 2,
            }}
        >
            <Typography variant="h5" align="center" sx={{marginBottom: 2}}>
                Log Monitoring Agent Chat
            </Typography>

            {
                messages.length !==0 ? (
                    <Paper sx={{maxHeight: 400, overflowY: 'auto', marginBottom: 2, padding: 2}}>
                        <List>
                            {messages.map((message, index) => (
                                <ListItem key={index} sx={{marginBottom: 1}}>
                                    <ListItemText
                                        primary={<strong>{message.user}:</strong>}
                                        secondary={message.text}
                                    />
                                </ListItem>
                            ))}
                        </List>
                    </Paper>
                ) : null
            }
            {
                loading ? (
                    <LinearProgress sx={{marginBottom: 2}}/>
                ) : null
            }

            <Box sx={{display: 'flex', gap: 1}}>
                <TextField
                    fullWidth
                    label="Ask a question..."
                    variant="outlined"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    size="small"
                />
                <Button
                    variant="contained"
                    color="primary"
                    onClick={sendMessage}
                    sx={{height: '100%'}}
                    disabled={!newMessage || loading}
                >
                    Send
                </Button>
            </Box>
        </Box>

    );
}

export default AgentChat;


