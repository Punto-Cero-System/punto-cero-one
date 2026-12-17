import React, { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Send, CornerDownRight, X } from 'lucide-react';

const NAVY = '#0B1F3A';

/** Comentarios en hilo (un nivel) dentro de la tarjeta del feed. */
const Avatar = ({ author, size = 30 }) => (author.picture ? (
  <img src={author.picture} alt={author.name} referrerPolicy="no-referrer" className="pc-fx-avatar"
    style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
) : (
  <div className="pc-fx-avatar" style={{
    width: size, height: size, borderRadius: '50%', background: NAVY, color: '#FFF', flexShrink: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.4, fontWeight: 700,
  }}>{(author.name || 'M').charAt(0).toUpperCase()}</div>
));

const CommentItem = ({ c, isReply, canReply, onReply }) => (
  <div data-testid={`feed-comment-${c.id}`} className={`pc-fx-enter pc-fx-comment${isReply ? ' is-reply' : ''}`}>
    <Avatar author={c.author} size={isReply ? 26 : 30} />
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="pc-fx-comment-bubble">
        <Link to={`/u/${c.author.id}`} className="pc-fx-comment-author" data-testid={`feed-comment-author-${c.id}`}>
          {c.author.name}
        </Link>
        <div style={{ fontSize: '0.85rem', color: 'rgba(11,31,58,0.85)', whiteSpace: 'pre-wrap' }}>{c.body}</div>
      </div>
      <div className="pc-fx-comment-meta">
        <span>{new Date(c.created_at).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
        {canReply && (
          <button type="button" onClick={() => onReply(c)} data-testid={`feed-comment-reply-${c.id}`}>Responder</button>
        )}
      </div>
    </div>
  </div>
);

const FeedComments = ({ postId, comments, loaded, error, isAuthed, onSubmit }) => {
  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [state, setState] = useState('idle');
  const inputRef = useRef(null);

  const threads = useMemo(() => {
    const roots = comments.filter((c) => !c.parent_id);
    const ids = new Set(roots.map((c) => c.id));
    const replies = {};
    comments.forEach((c) => {
      if (c.parent_id && ids.has(c.parent_id)) (replies[c.parent_id] ||= []).push(c);
    });
    return roots.map((r) => ({ root: r, replies: replies[r.id] || [] }));
  }, [comments]);

  const startReply = (c) => {
    setReplyTo({ id: c.parent_id || c.id, name: c.author.name });
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!body.trim() || state === 'sending') return;
    setState('sending');
    const ok = await onSubmit(body, replyTo?.id);
    if (ok) { setBody(''); setReplyTo(null); setState('idle'); } else setState('error');
  };

  return (
    <>
      {isAuthed ? (
        <form onSubmit={submit} style={{ marginBottom: '0.75rem' }}>
          {replyTo && (
            <div className="pc-fx-reply-chip" data-testid={`feed-post-reply-target-${postId}`}>
              <CornerDownRight size={12} /> Respondiendo a {replyTo.name}
              <button type="button" onClick={() => setReplyTo(null)} aria-label="Cancelar respuesta"
                data-testid={`feed-post-reply-cancel-${postId}`}><X size={12} /></button>
            </div>
          )}
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <input ref={inputRef} type="text" value={body} maxLength={2000}
              onChange={(e) => { setBody(e.target.value); if (state === 'error') setState('idle'); }}
              placeholder={replyTo ? `Responder a ${replyTo.name}…` : 'Escribe un comentario…'}
              data-testid={`feed-post-comment-input-${postId}`} className="pc-fx-input"
              style={{
                flex: 1, padding: '0.55rem 0.85rem', borderRadius: 100,
                border: '1px solid rgba(11,31,58,0.12)', outline: 'none', fontSize: '0.85rem',
              }} />
            <button type="submit" disabled={!body.trim() || state === 'sending'}
              data-testid={`feed-post-comment-submit-${postId}`} aria-label="Publicar comentario"
              className="pc-fx-btn"
              style={{
                padding: '0.5rem 0.85rem', borderRadius: 100, border: 'none', background: NAVY,
                color: '#FFFFFF', cursor: 'pointer', fontSize: '0.8rem', display: 'inline-flex', gap: 4,
              }}><Send size={12} /></button>
          </div>
          {state === 'error' && (
            <div role="alert" className="pc-fx-edit-error" data-testid={`feed-post-comment-error-${postId}`}>
              No se pudo publicar el comentario. Inténtalo de nuevo.
            </div>
          )}
        </form>
      ) : (
        <div className="pc-fx-comment-login" data-testid={`feed-post-comment-login-${postId}`}>
          <Link to="/join">Inicia sesión</Link> para comentar y responder.
        </div>
      )}
      {error && (
        <div role="alert" className="pc-fx-edit-error" data-testid={`feed-post-comments-error-${postId}`}>
          No se pudieron cargar los comentarios. Cierra y vuelve a abrir para reintentar.
        </div>
      )}
      {!loaded && !error && (
        <div className="pc-fx-skel" style={{ height: 38, borderRadius: 12 }} data-testid={`feed-post-comments-loading-${postId}`} />
      )}
      {loaded && comments.length === 0 && (
        <div style={{ fontSize: '0.8rem', color: 'rgba(11,31,58,0.5)' }}>Sé el primero en comentar.</div>
      )}
      {threads.map(({ root, replies }) => (
        <div key={root.id}>
          <CommentItem c={root} canReply={isAuthed} onReply={startReply} />
          {replies.map((r) => <CommentItem key={r.id} c={r} isReply canReply={isAuthed} onReply={startReply} />)}
        </div>
      ))}
    </>
  );
};

export default FeedComments;
