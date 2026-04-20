const clients = new Set();
let heartbeat = setInterval(() => {
    const ping = `event: ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;
    for (const client of clients) {
        client.write(ping);
    }
}, 20000);
export const addRealtimeClient = (res) => {
    clients.add(res);
};
export const removeRealtimeClient = (res) => {
    clients.delete(res);
};
export const broadcastEvent = ({ type, payload }) => {
    const message = `event: ${type}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const client of clients) {
        client.write(message);
    }
};
export const closeRealtimeStream = () => {
    if (heartbeat) {
        clearInterval(heartbeat);
        heartbeat = null;
    }
    for (const client of clients) {
        client.end();
    }
    clients.clear();
};
