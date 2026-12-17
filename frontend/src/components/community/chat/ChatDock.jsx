import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageSquare, X } from 'lucide-react';
import { messagingService } from '../../../services/coreServices';
import { useRealtime } from '../../../contexts/RealtimeContext';
import { useCommunityAuth } from '../../../contexts/CommunityAuthContext';
import ChatThread, { ChatAvatar } from './ChatThread';
import '../communityFx.css';

const preview = (c) => {
  const m = c.last_message;
  if (!m) return 'Sin mensajes todavía';
  return typeof m === 'string' ? m : (m.body || 'Archivo adjunto');
};

/**
 * ChatDock — ventana flotante de mensajería real (/api/messages + tiempo real).
 * Solo aparece con sesión iniciada. Otros componentes pueden abrir una
 * conversación con: window.dispatchEvent(new CustomEvent('pc:chat-open', { detail: { conversationId } })).
 */
const ChatDock = () => {
  const { user } = useCommunityAuth();
  const me = user && typeof user === 'object' ? user : null;
  const { subscribe } = useRealtime();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState(null);
  const [error, setError] = useState(false);
  const [active, setActive] = useState(null);

  const load = useCallback(() => {
    setError(false);
    messagingService.listConversations()
      .then((d) => setItems(d.items || []))
      .catch(() => setError(true));
  }, []);

  useEffect(() => { if (me) load(); else { setItems(null); setActive(null); setOpen(false); } }, [me, load]);

  useEffect(() => subscribe('message', (evt) => {
    const msg = evt?.message;
    if (!msg) return;
    setItems((prev) => {
      if (!prev) return prev;
      const idx = prev.findIndex((c) => c.id === evt.conversation_id);
      if (idx < 0) { load(); return prev; }
      const mine = msg.sender?.id === me?.id;
      const updated = {
        ...prev[idx], last_message: msg, updated_at: msg.created_at,
        unread_count: (prev[idx].unread_count || 0) + (mine ? 0 : 1),
      };
      return [updated, ...prev.filter((_, i) => i !== idx)];
    });
  }), [subscribe, load, me]);

  useEffect(() => {
    window.__pcChatDockMounted = true;
    return () => { window.__pcChatDockMounted = false; };
  }, []);

  useEffect(() => {
    const onOpen = (e) => {
      const id = e.detail?.conversationId;
      setOpen(true);
      messagingService.listConversations().then((d) => {
        const list = d.items || [];
        setItems(list);
        if (id) setActive(list.find((c) => c.id === id) || null);
      }).catch(() => setError(true));
    };
    window.addEventListener('pc:chat-open', onOpen);
    return () => window.removeEventListener('pc:chat-open', onOpen);
  }, []);

  const markRead = useCallback((id) => {
    setItems((prev) => prev && prev.map((c) => (c.id === id ? { ...c, unread_count: 0 } : c)));
  }, []);

  if (!me || pathname.startsWith('/mensajes')) return null;
  const unread = (items || []).reduce((n, c) => n + (c.unread_count || 0), 0);

  return (
    <div className={`pc-fx-chat-dock${open ? ' is-open' : ''}`} data-testid="chat-dock">
      {open && (
        <section className="pc-fx-chat-panel" role="dialog" aria-label="Mensajes" data-testid="chat-dock-panel">
          {active ? (
            <ChatThread conv={active} me={me} onRead={markRead}
              onBack={() => setActive(null)} onClose={() => { setActive(null); setOpen(false); }} />
          ) : (
            <>
              <header className="pc-fx-chat-head">
                <span className="pc-fx-chat-title">Mensajes</span>
                <Link to="/mensajes" className="pc-fx-chat-all" data-testid="chat-dock-open-all">Ver todo</Link>
                <button type="button" onClick={() => setOpen(false)} aria-label="Cerrar mensajes" data-testid="chat-dock-close">
                  <X size={16} />
                </button>
              </header>
              <div className="pc-fx-chat-body" data-testid="chat-dock-list">
                {items === null && !error && <div className="pc-fx-chat-note" data-testid="chat-dock-loading">Cargando conversaciones…</div>}
                {error && (
                  <div className="pc-fx-chat-note is-error" role="alert" data-testid="chat-dock-error">
                    No se pudieron cargar tus conversaciones. <button type="button" onClick={load}>Reintentar</button>
                  </div>
                )}
                {items?.length === 0 && (
                  <div className="pc-fx-chat-note" data-testid="chat-dock-empty">
                    Aún no tienes conversaciones. Abre el perfil de un profesional para escribirle.
                  </div>
                )}
                {items?.map((c) => {
                  const peer = c.participants.find((p) => p.id !== me.id) || c.participants[0] || {};
                  return (
                    <button key={c.id} type="button" onClick={() => setActive(c)}
                      className={`pc-fx-chat-row${c.unread_count ? ' is-unread' : ''}`}
                      data-testid={`chat-dock-conv-${c.id}`}>
                      <ChatAvatar person={peer} />
                      <span className="pc-fx-chat-row-text">
                        <b>{peer.name || 'Conversación'}</b>
                        <span>{preview(c)}</span>
                      </span>
                      {c.unread_count > 0 && (
                        <span className="pc-fx-chat-badge" data-testid={`chat-dock-conv-unread-${c.id}`}>{c.unread_count}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}
      <button type="button" className="pc-fx-chat-fab" onClick={() => setOpen((v) => !v)}
        aria-expanded={open} aria-label={unread ? `Mensajes, ${unread} sin leer` : 'Mensajes'}
        data-testid="chat-dock-toggle">
        <MessageSquare size={18} />
        <span className="pc-fx-chat-fab-label">Mensajes</span>
        {unread > 0 && <span className="pc-fx-chat-badge" data-testid="chat-dock-unread">{unread > 99 ? '99+' : unread}</span>}
      </button>
    </div>
  );
};

export default ChatDock;
