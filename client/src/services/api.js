import axios from 'axios';

const api = axios.create({
    baseURL: process.env.REACT_APP_API_URL || 'http://localhost:5001',
});

export const getNewErrors = (minutes, envs) => {
    const params = { minutes };
    if (envs && envs.length > 0) params.envs = envs.join(',');
    return api.get('/new-errors', { params }).then(r => r.data);
};

export const analyzeDigest = (digest) =>
    api.get(`/analyze/${digest}`).then(r => r.data);

export const getEnvironments = () =>
    api.get('/environments').then(r => r.data);

export const getDashboardStats = (minutes = 60, statusFilter = '') => {
    const params = { minutes };
    if (statusFilter) params.statusFilter = statusFilter;
    return api.get('/dashboard/stats', { params }).then(r => r.data);
};

export const getErrorDetail = (digest) =>
    api.get(`/error/${digest}/detail`).then(r => r.data);

export const getErrorTrends = (digests, minutes, buckets = 12) =>
    api.post('/error-trends', { digests, minutes, buckets }).then(r => r.data);

export const searchLogs = (query, opts = {}) => {
    const { from, size } = opts;
    const params = {};
    if (from != null) params.from = from;
    if (size != null) params.size = size;
    return api.post('/get-dsl', { query })
        .then(r => r.data.dsl.query)
        .then(dslQuery => {
            params.query = JSON.stringify(dslQuery);
            return api.get('/get-logs', { params });
        })
        .then(r => r.data);
};

export const getDsl = (query) =>
    api.post('/get-dsl', { query }).then(r => r.data);

export const getLogs = (query, params = {}) =>
    api.get('/get-logs', { params: { query: JSON.stringify(query), ...params } }).then(r => r.data);

export const sendNotification = ({ channel, webhookUrl, team, errors, minutes }) =>
    api.post('/notify', { channel, webhookUrl, team, errors, minutes }).then(r => r.data);

export default api;



