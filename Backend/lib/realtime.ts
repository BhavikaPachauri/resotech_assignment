import type { Response } from "express";

type EventPayload = {
  type: string;
  payload: unknown;
};

const clients = new Set<Response>();

let heartbeat: NodeJS.Timeout | null = setInterval(() => {
  const ping = `event: ping\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`;

  for (const client of clients) {
    client.write(ping);
  }
}, 20000);

export const addRealtimeClient = (res: Response) => {
  clients.add(res);
};

export const removeRealtimeClient = (res: Response) => {
  clients.delete(res);
};

export const broadcastEvent = ({ type, payload }: EventPayload) => {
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
