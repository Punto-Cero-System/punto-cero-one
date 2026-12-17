/**
 * RealtimeContext — Server-Sent Events wrapper.
 *
 * Public API (via useRealtime()):
 *   status:       'idle' | 'connecting' | 'open' | 'closed'
 *   presenceOf:   (userIds: string[]) => Promise<{ [id]: { status, last_seen } }>
 *   subscribe:    (eventType, handler) => unsubscribe fn
 *
 * Design
 * ------
 * - One stream (fetch + ReadableStream) per authenticated tab. If the user logs out we tear it down.
 * - Exponential backoff (max 30s) on error/close so we never storm the server.
 * - Consumers register per-eventType handlers; the context does not own state.
 *   This keeps the context tiny and future-proof: any new event kind (feed,
 *   presence, custom) is just another `subscribe('feed', fn)` call somewhere.
 */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useCommunityAuth } from './CommunityAuthContext';

const API = process.env.REACT_APP_BACKEND_URL;

const RealtimeContext = createContext(null);
const STREAM_EVENTS = ['system.hello', 'notification', 'message', 'feed', 'presence'];

export const RealtimeProvider = ({ children }) => {
  const { user } = useCommunityAuth();
  const [status, setStatus] = useState('idle');
  const esRef = useRef(null);
  const handlersRef = useRef(new Map());   // eventType -> Set<handler>
  const backoffRef = useRef(1000);         // ms, exponential
  const retryTimerRef = useRef(null);
  const teardownRef = useRef(null);

  const dispatch = useCallback((eventType, payload) => {
    const set = handlersRef.current.get(eventType);
    if (!set) return;
    set.forEach((fn) => {
      try { fn(payload); } catch { /* silent per-handler */ }
    });
  }, []);

  const connect = useCallback(() => {
    if (!user?.id) return;
    if (esRef.current) return;               // already connected

    setStatus('connecting');
    const url = `${API}/api/realtime/stream`;
    // fetch en lugar de EventSource: permite enviar el token del Login Universal.
    const ctrl = new AbortController();
    const conn = { close: () => ctrl.abort() };
    esRef.current = conn;

    const fail = () => {
      if (esRef.current !== conn) return;
      setStatus('closed');
      esRef.current = null;
      const wait = Math.min(backoffRef.current, 30_000);
      backoffRef.current = Math.min(backoffRef.current * 2, 30_000);
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = setTimeout(connect, wait);
    };

    const handleFrame = (frame) => {
      let name = 'message';
      const data = [];
      frame.split('\n').forEach((line) => {
        if (line.startsWith('event:')) name = line.slice(6).trim();
        else if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
      });
      if (!data.length || !STREAM_EVENTS.includes(name)) return;
      try {
        const parsed = JSON.parse(data.join('\n'));
        dispatch(name, parsed?.data || parsed);
      } catch { /* noop */ }
    };

    (async () => {
      try {
        const res = await fetch(url, {
          credentials: 'include', signal: ctrl.signal,
          headers: { Accept: 'text/event-stream' },
        });
        if (!res.ok || !res.body) throw new Error(`stream ${res.status}`);
        backoffRef.current = 1000;
        setStatus('open');
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');
          let idx;
          while ((idx = buffer.indexOf('\n\n')) >= 0) {
            handleFrame(buffer.slice(0, idx));
            buffer = buffer.slice(idx + 2);
          }
        }
        fail();
      } catch {
        if (!ctrl.signal.aborted) fail();
      }
    })();
  }, [user?.id, dispatch]);

  useEffect(() => {
    // Whenever user changes: rebuild the stream.
    if (teardownRef.current) teardownRef.current();

    teardownRef.current = () => {
      clearTimeout(retryTimerRef.current);
      if (esRef.current) {
        try { esRef.current.close(); } catch { /* noop */ }
        esRef.current = null;
      }
      setStatus('idle');
    };

    if (user?.id) {
      connect();
    } else {
      teardownRef.current();
    }

    return () => { if (teardownRef.current) teardownRef.current(); };
  }, [user?.id, connect]);

  const subscribe = useCallback((eventType, handler) => {
    if (!handlersRef.current.has(eventType)) {
      handlersRef.current.set(eventType, new Set());
    }
    handlersRef.current.get(eventType).add(handler);
    return () => {
      const set = handlersRef.current.get(eventType);
      if (set) set.delete(handler);
    };
  }, []);

  const presenceOf = useCallback(async (userIds = []) => {
    if (!userIds.length) return {};
    try {
      const res = await fetch(`${API}/api/realtime/presence?ids=${encodeURIComponent(userIds.join(','))}`, {
        credentials: 'include',
      });
      if (!res.ok) return {};
      const data = await res.json();
      return data.presence || {};
    } catch { return {}; }
  }, []);

  const value = useMemo(() => ({ status, subscribe, presenceOf }), [status, subscribe, presenceOf]);

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
};

export const useRealtime = () => {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    // Safe fallback: if the provider is missing (e.g., in isolated tests), return no-op API.
    return {
      status: 'idle',
      subscribe: () => () => {},
      presenceOf: async () => ({}),
    };
  }
  return ctx;
};
