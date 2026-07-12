import axios from "axios";
import https from "https";

const KIBANA_BASE_URL = process.env.KIBANA_BASE_URL;
if (!KIBANA_BASE_URL) {
    throw new Error("KIBANA_BASE_URL env variable is required");
}

export const KIBANA_INDEX = `{"index":"wfr-*","ignore_unavailable":true}`;
export const KIBANA_CLIENT = axios.create({
    baseURL: `${KIBANA_BASE_URL}/elasticsearch`,
    httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 100, maxFreeSockets: 10 }),
    headers: {
        "sec-ch-ua": "\" Not A;Brand\";v=\"99\", \"Chromium\";v=\"102\", \"Google Chrome\";v=\"116\"",
        "DNT": "1",
        "sec-ch-ua-mobile": "?0",
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/102.0.5005.63 Safari/537.36",
        "content-type": "application/x-ndjson",
        "Accept": "application/json, text/plain, */*",
        "kbn-version": "6.8.23",
        "sec-ch-ua-platform": "\"Windows\"",
        "host": new URL(KIBANA_BASE_URL).host,
        "Cache-Control": "no-cache",
        "Pragma": "no-cache"
    }
});


