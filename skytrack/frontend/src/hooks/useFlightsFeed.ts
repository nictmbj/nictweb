import { useCallback, useEffect, useRef, useState } from 'react';
import { FeedResponse } from '../types/aviation';
import { fetchLiveFlights, getWsUrl } from '../utils/api';

export interface Bbox {
  lamin: number;
  lomin: number;
  lamax: number;
  lomax: number;
}

export function useFlightsFeed(autoRefresh = true) {
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const wsRef = useRef<WebSocket | null>(null);
  const bboxRef = useRef<Bbox | undefined>(undefined);

  const loadViaRest = useCallback(async (bbox?: Bbox) => {
    try {
      const data = await fetchLiveFlights(bbox);
      setFeed(data);
      setError(data.status === 'unavailable' ? (data.message ?? 'Live feed unavailable') : null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch live flights');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadViaRest();
  }, [loadViaRest]);

  useEffect(() => {
    if (!autoRefresh) {
      wsRef.current?.close();
      wsRef.current = null;
      setWsConnected(false);
      return;
    }

    let closedByUser = false;
    let reconnectTimer: number | undefined;
    let pollTimer: number | undefined;

    const connectWs = () => {
      try {
        const ws = new WebSocket(getWsUrl());
        wsRef.current = ws;

        ws.onopen = () => {
          setWsConnected(true);
          if (bboxRef.current) {
            ws.send(JSON.stringify({ type: 'subscribe', bbox: bboxRef.current }));
          }
        };

        ws.onmessage = (event) => {
          try {
            const msg = JSON.parse(event.data as string) as {
              type?: string;
              payload?: FeedResponse;
            };
            if (msg.type === 'feed_update' && msg.payload) {
              setFeed(msg.payload);
              setLoading(false);
              setError(
                msg.payload.status === 'unavailable'
                  ? (msg.payload.message ?? 'Live feed unavailable')
                  : null
              );
            }
          } catch {
            // Ignore malformed message
          }
        };

        ws.onclose = () => {
          setWsConnected(false);
          if (!closedByUser) {
            reconnectTimer = window.setTimeout(connectWs, 8000);
          }
        };

        ws.onerror = () => {
          setWsConnected(false);
        };
      } catch {
        setWsConnected(false);
      }
    };

    connectWs();

    // REST fallback poll every 20s if WebSocket is disconnected
    pollTimer = window.setInterval(() => {
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        void loadViaRest(bboxRef.current);
      }
    }, 20_000);

    return () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (pollTimer) clearInterval(pollTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [autoRefresh, loadViaRest]);

  const setViewportBbox = useCallback((bbox?: Bbox) => {
    bboxRef.current = bbox;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && bbox) {
      wsRef.current.send(JSON.stringify({ type: 'subscribe', bbox }));
    }
  }, []);

  const refreshNow = useCallback(() => {
    setLoading(true);
    return loadViaRest(bboxRef.current);
  }, [loadViaRest]);

  return {
    feed,
    loading,
    error,
    wsConnected,
    setViewportBbox,
    refreshNow,
  };
}
