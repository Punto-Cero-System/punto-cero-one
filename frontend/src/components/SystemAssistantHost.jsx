import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

const pageReferences = { '/': 'home', '/mi-espacio': 'my-space', '/ia': 'ai-catalog' };

// The official SDK and the host's authorized executor are supplied together.
// Until the authority chain is installed, no assistant or private context is exposed.
export default function SystemAssistantHost({ integration }) {
  const slot = useRef(null);
  const { pathname } = useLocation();
  const { user, token, systemContext, accessContext, authFetch } = useAuth();
  const [revision, setRevision] = useState(0);
  const page = pageReferences[pathname];

  useLayoutEffect(() => {
    if (!integration || !page || !user || !token) return undefined;
    const controller = new AbortController();
    let unmount;
    let unsubscribe;
    async function start() {
      const response = await authFetch(`/api/assistant/context?page=${page}`, {
        signal: controller.signal,
      });
      if (!response.ok) return;
      let snapshot = await response.json();
      if (controller.signal.aborted) return;
      unmount = integration.mountAssistant(slot.current, {
        surface: 'One',
        current: () => snapshot,
        onChange: (clear) => {
          unsubscribe = integration.subscribeToAuthorityChanges(() => {
            snapshot = undefined;
            clear();
            setRevision(value => value + 1);
          });
          return () => unsubscribe?.();
        },
        execute: (...args) => {
          if (!snapshot || controller.signal.aborted) throw new Error('Asistente sin autorización vigente');
          return integration.execute(...args);
        },
      });
    }
    start().catch(() => {});
    return () => {
      controller.abort();
      unmount?.();
    };
  }, [integration, pathname, page, user, token, systemContext, accessContext, authFetch, revision]);

  return integration ? <div ref={slot} /> : null;
}
