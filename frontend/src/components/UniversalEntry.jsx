import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { hydrateSession, launchVertical } from '../system/sessionManager';
import { fetchSpaces } from '../system/accessBridgeClient';

export default function UniversalEntry() {
  const { user, token, accessContext } = useAuth();
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const entitlements = accessContext?.entitlements ?? [];
  const canOpenLegal = Boolean(user && token && entitlements.includes('workspace.open.legal'));

  async function openLegal() {
    if (!canOpenLegal || opening) return;
    setOpening(true);
    setError('');
    try {
      const { spaces } = await fetchSpaces();
      await hydrateSession({ user, token, entitlements, workspaces: spaces ?? [] });
      if (!(await launchVertical('legal'))) {
        setError('One no pudo confirmar el acceso entre dominios. Puedes iniciar sesión en Legal con su acceso habitual.');
      }
    } catch {
      setError('El acceso a Legal no está disponible en este momento.');
    } finally {
      setOpening(false);
    }
  }

  return (
    <section aria-labelledby="universal-entry-title" className="mx-auto max-w-6xl px-4 py-8">
      <h2 id="universal-entry-title" className="text-2xl font-semibold text-[#0B1F3A]">Acceso a Punto Cero System</h2>
      {user ? (
        <Link className="underline" to="/mi-espacio">Mi espacio</Link>
      ) : (
        <div className="flex flex-wrap gap-4 py-2">
          <Link className="underline" to="/join">Iniciar sesión</Link>
          <Link className="underline" to="/join?modo=registro">Registro en One</Link>
        </div>
      )}
      <ul className="mt-4 grid gap-4 sm:grid-cols-2">
        <li className="rounded-xl border bg-white p-4">
          <h3 className="font-semibold">Punto Cero Legal</h3>
          <p>Gestión del trabajo jurídico en el Workspace Universal.</p>
          {canOpenLegal ? (
            <button type="button" className="mt-2 underline" disabled={opening} onClick={openLegal}>
              {opening ? 'Abriendo…' : 'Abrir Workspace'}
            </button>
          ) : <p className="mt-2">Requiere sesión y acceso autorizado.</p>}
          {error && <p role="alert">{error}</p>}
        </li>
        <li className="rounded-xl border bg-white p-4">
          <h3 className="font-semibold">Punto Cero Medical</h3>
          <p>Espacio para profesionales de la salud. Acceso pendiente de habilitación.</p>
        </li>
        <li className="rounded-xl border bg-white p-4">
          <h3 className="font-semibold">Punto Cero Business</h3>
          <p>Espacio para organizaciones. Acceso pendiente de habilitación.</p>
        </li>
        <li className="rounded-xl border bg-white p-4">
          <h3 className="font-semibold">Punto Cero AI</h3>
          <p>El asistente universal todavía no está disponible en One.</p>
          <Link className="underline" to="/ia">Explorar el catálogo de IA</Link>
        </li>
      </ul>
      <p className="mt-4">Planes, suscripciones y activación de productos pendientes de habilitación.</p>
    </section>
  );
}
