import React from 'react';
import { Paper, Typography } from '@mui/material';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { useNavigate } from 'react-router-dom';
import { TEAMS } from '../../config/teams';

const teamColorMap = Object.fromEntries(TEAMS.map(t => [t.id, t.color]));
const teamLabelMap = Object.fromEntries(TEAMS.map(t => [t.id, t.label]));

const TeamErrorChart = ({ data = {} }) => {
    const navigate = useNavigate();

    const chartData = Object.entries(data)
        .map(([teamId, count]) => ({
            teamId,
            label: teamLabelMap[teamId] || teamId,
            count,
            color: teamColorMap[teamId] || '#5E6C84',
        }))
        .sort((a, b) => b.count - a.count);

    if (chartData.length === 0) return null;

    return (
        <Paper elevation={1} sx={{ p: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>
                Errors by Team
            </Typography>
            <ResponsiveContainer width="100%" height={Math.max(200, chartData.length * 40)}>
                <BarChart data={chartData} layout="vertical" margin={{ top: 0, right: 10, left: 10, bottom: 0 }}>
                    <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                    <YAxis type="category" dataKey="label" tick={{ fontSize: 12 }} width={80} />
                    <Tooltip
                        formatter={(value) => [value, 'Errors']}
                        cursor={{ fill: 'rgba(0,0,0,0.04)' }}
                    />
                    <Bar
                        dataKey="count"
                        barSize={20}
                        radius={[0, 4, 4, 0]}
                        onClick={(entry) => navigate(`/errors?team=${entry.teamId}`)}
                        style={{ cursor: 'pointer' }}
                    >
                        {chartData.map((entry) => (
                            <Cell key={entry.teamId} fill={entry.color} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </Paper>
    );
};

export default TeamErrorChart;



