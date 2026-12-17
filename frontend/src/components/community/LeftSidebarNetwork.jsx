import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserRound, MessageSquare, Bell, LayoutGrid, Users } from 'lucide-react';
import { followsService } from '../../services/followsService';
import { groupsService } from '../../services/feedService';
import { IntegrationState } from './LiveWidgets';

const NAVY = '#0B1F3A';

/** Contactos reales del usuario: seguidores y seguidos (/api/follows). */
export const NetworkCounts = ({ userId }) => {
  const [counts, setCounts] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.all([followsService.count('user', userId), followsService.me()])
      .then(([followers, mine]) => {
        if (!alive) return;
        setCounts({ followers: followers?.count ?? 0, following: (mine?.follows?.user || []).length });
      })
      .catch(() => alive && setCounts('error'));
    return () => { alive = false; };
  }, [userId]);

  if (counts === 'error') return <div className="pc-fx-net-note" data-testid="left-sidebar-contacts-error">Contactos no disponibles</div>;
  return (
    <Link to={`/u/${userId}`} className="pc-fx-net-counts" data-testid="left-sidebar-contacts">
      <span><b data-testid="left-sidebar-followers">{counts ? counts.followers : '·'}</b> seguidores</span>
      <span><b data-testid="left-sidebar-following">{counts ? counts.following : '·'}</b> siguiendo</span>
    </Link>
  );
};

const openChat = (e) => {
  if (!window.__pcChatDockMounted) return;
  e.preventDefault();
  window.dispatchEvent(new CustomEvent('pc:chat-open', { detail: {} }));
};

/** Accesos reales a la actividad del usuario. */
export const MyActivityBlock = ({ user }) => (
  <nav className="pc-fx-side-card" aria-label="Mi actividad" data-testid="left-sidebar-activity">
    <div className="pc-fx-side-title">MI ACTIVIDAD</div>
    <Link to={`/u/${user.id}`} className="pc-fx-side-link" data-testid="left-sidebar-my-posts"><UserRound size={15} /> Mi perfil y publicaciones</Link>
    <Link to="/mensajes" onClick={openChat} className="pc-fx-side-link" data-testid="left-sidebar-messages"><MessageSquare size={15} /> Mensajes</Link>
    <Link to="/notificaciones" className="pc-fx-side-link" data-testid="left-sidebar-notifications"><Bell size={15} /> Notificaciones</Link>
    <Link to="/mi-espacio" className="pc-fx-side-link" data-testid="left-sidebar-workspace"><LayoutGrid size={15} /> Mi Espacio</Link>
  </nav>
);

/** Grupos reales (/api/groups): los míos primero; si no tengo, los más activos. */
export const GroupsBlock = ({ isAuthed }) => {
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState(false);
  const load = () => {
    setError(false);
    groupsService.list({ limit: 30 }).then((d) => setGroups(d.items || [])).catch(() => setError(true));
  };
  useEffect(load, [isAuthed]);

  const mine = (groups || []).filter((g) => g.is_member);
  const shown = (mine.length ? mine : groups || []).slice(0, 4);
  const title = mine.length ? 'MIS GRUPOS' : 'GRUPOS DE LA COMUNIDAD';

  return (
    <div className="pc-fx-side-card" data-testid="left-sidebar-groups">
      <div className="pc-fx-side-title">{title}</div>
      {error && <IntegrationState kind="error" testid="left-sidebar-groups-state" onRetry={load} />}
      {!error && groups === null && <div className="pc-fx-skel" style={{ height: 64, borderRadius: 10 }} data-testid="left-sidebar-groups-loading" />}
      {!error && groups?.length === 0 && (
        <div className="pc-fx-net-note" data-testid="left-sidebar-groups-empty">Aún no hay grupos. Crea el primero en Comunidad.</div>
      )}
      {shown.map((g) => (
        <Link key={g.id} to={`/comunidad?grupo=${encodeURIComponent(g.id)}`} className="pc-fx-side-link is-group"
          data-testid={`left-sidebar-group-${g.id}`}>
          <span className="pc-fx-side-group-icon"><Users size={13} /></span>
          <span style={{ minWidth: 0 }}>
            <span className="pc-fx-side-group-name">{g.name}</span>
            <span className="pc-fx-side-group-meta">{g.members_count} {g.members_count === 1 ? 'miembro' : 'miembros'}{g.privacy === 'private' ? ' · privado' : ''}</span>
          </span>
        </Link>
      ))}
      <Link to="/comunidad" className="pc-fx-side-more" data-testid="left-sidebar-groups-all">Ver grupos en Comunidad →</Link>
    </div>
  );
};

const VERTICALS = [
  { to: '/noticias', label: 'Noticias' }, { to: '/videos', label: 'Videos' },
  { to: '/empleos', label: 'Empleos' }, { to: '/empresas', label: 'Empresas' },
  { to: '/eventos', label: 'Eventos' }, { to: '/ia', label: 'IA', ai: true },
  { to: '/capital', label: 'Capital' },
];

export const VerticalsBlock = () => (
  <nav className="pc-fx-side-card" aria-label="Verticales del ecosistema" data-testid="left-sidebar-verticals">
    <div className="pc-fx-side-title">VERTICALES</div>
    <div className="pc-fx-side-chips">
      {VERTICALS.map((v) => (
        <Link key={v.to} to={v.to} className={`pc-fx-side-chip${v.ai ? ' is-ai' : ''}`}
          data-testid={`left-sidebar-vertical-${v.to.slice(1)}`} style={{ color: NAVY }}>{v.label}</Link>
      ))}
    </div>
  </nav>
);

/** Móvil (<900px): perfil compacto y accesos, porque las columnas laterales se ocultan. */
export const MobileNetworkStrip = ({ user }) => {
  const isAuthed = !!user && typeof user === 'object';
  return (
    <div className="pc-fx-mobile-strip" data-testid="mobile-network-strip">
      {isAuthed ? (
        <Link to={`/u/${user.id}`} className="pc-fx-mobile-me" data-testid="mobile-network-me">
          {user.picture
            ? <img src={user.picture} alt="" referrerPolicy="no-referrer" />
            : <span>{(user.name || 'M').charAt(0).toUpperCase()}</span>}
          <b>{user.name}</b>
        </Link>
      ) : (
        <Link to="/join" className="pc-fx-mobile-me" data-testid="mobile-network-join"><b>Unirse a la comunidad</b></Link>
      )}
      <nav className="pc-fx-mobile-links" aria-label="Accesos rápidos">
        {isAuthed && <Link to="/mensajes" onClick={openChat} data-testid="mobile-network-messages">Mensajes</Link>}
        <Link to="/comunidad" data-testid="mobile-network-groups">Grupos</Link>
        {isAuthed && <Link to="/notificaciones" data-testid="mobile-network-notifications">Notificaciones</Link>}
        <Link to="/eventos" data-testid="mobile-network-events">Eventos</Link>
        <Link to="/ia" data-testid="mobile-network-ai" className="is-ai">IA</Link>
      </nav>
    </div>
  );
};
