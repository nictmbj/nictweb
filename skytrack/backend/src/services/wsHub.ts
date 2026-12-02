import { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { env } from '../config/env';
import { getLiveFlightsFeed } from './flightAggregator';
import { BoundingBox } from './opensky';

interface ClientSubscription {
  ws: WebSocket;
  bbox?: BoundingBox;
}

const clients = new Set<ClientSubscription>();
let broadcastTimer: NodeJS.Timeout | null = null;

function filterByBbox<T extends { latitude: number; longitude: number }>(
  items: T[],
  bbox?: BoundingBox
): T[] {
  if (!bbox) return items;
  return items.filter(
    (ac) =>
      ac.latitude >= bbox.lamin &&
      ac.latitude <= bbox.lamax &&
      ac.longitude >= bbox.lomin &&
      ac.longitude <= bbox.lomax
  );
}

export function initWebSocketHub(server: HttpServer): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', async (ws) => {
    const sub: ClientSubscription = { ws };
    clients.add(sub);

    // Immediately send current cached/live snapshot on connect
    try {
      const feed = await getLiveFlightsFeed();
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'feed_update', payload: feed }));
      }
    } catch {
      // Ignore initial push errors
    }

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as {
          type?: string;
          bbox?: BoundingBox;
        };
        if (msg.type === 'subscribe' && msg.bbox) {
          const { lamin, lomin, lamax, lomax } = msg.bbox;
          if (
            [lamin, lomin, lamax, lomax].every((n) => typeof n === 'number' && Number.isFinite(n))
          ) {
            sub.bbox = { lamin, lomin, lamax, lomax };
          } else {
            sub.bbox = undefined;
          }
          const feed = await getLiveFlightsFeed();
          if (ws.readyState === WebSocket.OPEN) {
            const filtered = filterByBbox(feed.aircraft, sub.bbox);
            ws.send(
              JSON.stringify({
                type: 'feed_update',
                payload: { ...feed, aircraft: filtered, totalInFeed: feed.totalInFeed },
              })
            );
          }
        } else if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
        }
      } catch {
        // Ignore malformed client messages
      }
    });

    ws.on('close', () => {
      clients.delete(sub);
    });
  });

  const intervalMs = Math.max(env.LIVE_CACHE_TTL_SECONDS, 15) * 1000;
  broadcastTimer = setInterval(async () => {
    if (clients.size === 0) return;
    try {
      const feed = await getLiveFlightsFeed();
      for (const sub of clients) {
        if (sub.ws.readyState !== WebSocket.OPEN) continue;
        const aircraft = filterByBbox(feed.aircraft, sub.bbox);
        sub.ws.send(
          JSON.stringify({
            type: 'feed_update',
            payload: { ...feed, aircraft, totalInFeed: feed.totalInFeed },
          })
        );
      }
    } catch {
      // Non-fatal
    }
  }, intervalMs);

  return wss;
}

export function stopWebSocketHub(): void {
  if (broadcastTimer) {
    clearInterval(broadcastTimer);
    broadcastTimer = null;
  }
}

export function getConnectedWsCount(): number {
  return clients.size;
}
