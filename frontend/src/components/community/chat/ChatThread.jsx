import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send, X } from 'lucide-react';
import { messagingService } from '../../../services/coreServices';
import { useRealtime } from '../../../contexts/RealtimeContext';

const peerOf = (conv, me) => conv.participants.find((p) => p.id !== me.id) || conv.participants[0] || {};

export const ChatAvatar = ({ person, size = 34 }) => (person?.picture ? (
  <img src={person.picture} alt="" referrerPolicy="no-referrer" className="pc-fx-chat-avatar"
    style={{ width: size, height: size }} />
) : (
  <span className="pc-fx-chat-avatar is-fallback" style={{ width: size, height: size, fontSize: size * 0.4 }}>
    {(person?.name || 'M').charAt(0).toUpperCase()}
  </span>
));

/** Conversación abierta dentro de la ventana flotante. */
const ChatThread = ({ conv, me, onBack, onClose, onRead }) => {
  const [messages, setMessages] = useState(null);
  const [error, setError] = useState(false);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState('idle');
  const listRef = useRef(null);
  const { subscribe } = useRealtime();
  const peer = peerOf(conv, me);

  const load = useCallback(() => {
    setError(false);
    messagingService.listMessages(conv.id)
      .then((d) => { setMessages(Array.isArray(d) ? d : []); onRead(conv.id); })
      .catch(() => setError(true));
  }, [conv.id, onRead]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => subscribe('message', (evt) => {
    if (evt?.conversation_id !== conv.id || !evt.message) return;
    setMessages((prev) => (prev && !prev.some((m) => m.id === evt.message.id) ? [...prev, evt.message] : prev));
    onRead(conv.id);
  }), [subscribe, conv.id, onRead]);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages]);

  const send = async (e) => {
    e.preventDefault();
    const text = body.trim();
    if (!text || sending === 'sending') return;
    setSending('sending');
    try {
      const m = await messagingService.send(conv.id, { body: text });
      setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, m] : prev));
      setBody('');
      setSending('idle');
    } catch { setSending('error'); }
  };

  return (
    <>
      <header className="pc-fx-chat-head">
        <button type="button" onClick={onBack} aria-label="Volver a conversaciones" data-testid="chat-dock-back">
          <ArrowLeft size={16} />
        </button>
        <ChatAvatar person={peer} size={28} />
        <span className="pc-fx-chat-title" data-testid="chat-dock-thread-title">{peer.name || 'Conversación'}</span>
        <button type="button" onClick={onClose} aria-label="Cerrar mensajes" data-testid="chat-dock-close-thread">
          <X size={16} />
        </button>
      </header>
      <div ref={listRef} className="pc-fx-chat-body" data-testid="chat-dock-messages" aria-live="polite">
        {messages === null && !error && <div className="pc-fx-chat-note" data-testid="chat-dock-messages-loading">Cargando mensajes…</div>}
        {error && (
          <div className="pc-fx-chat-note is-error" role="alert" data-testid="chat-dock-messages-error">
            No se pudieron cargar los mensajes. <button type="button" onClick={load}>Reintentar</button>
          </div>
        )}
        {messages?.length === 0 && <div className="pc-fx-chat-note" data-testid="chat-dock-messages-empty">Aún no hay mensajes. Escribe el primero.</div>}
        {messages?.map((m) => {
          const mine = m.sender?.id === me.id;
          return (
            <div key={m.id} data-testid={`chat-dock-message-${m.id}`} className={`pc-fx-chat-msg${mine ? ' is-mine' : ''}`}>
              <span>{m.body}</span>
              <time>{new Date(m.created_at).toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' })}</time>
            </div>
          );
        })}
      </div>
      <form onSubmit={send} className="pc-fx-chat-form">
        <input value={body} onChange={(e) => { setBody(e.target.value); if (sending === 'error') setSending('idle'); }}
          maxLength={8000} placeholder="Escribe un mensaje…" aria-label="Escribe un mensaje"
          data-testid="chat-dock-input" />
        <button type="submit" disabled={!body.trim() || sending === 'sending'} aria-label="Enviar mensaje"
          data-testid="chat-dock-send"><Send size={14} /></button>
      </form>
      {sending === 'error' && (
        <div className="pc-fx-chat-note is-error" role="alert" data-testid="chat-dock-send-error">
          No se pudo enviar el mensaje. Inténtalo de nuevo.
        </div>
      )}
    </>
  );
};

export default ChatThread;
