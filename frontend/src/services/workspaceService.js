/**
 * workspaceService - persistence for Mi Espacio.
 *
 *   getMine()               -> { workspace, defaults }
 *   save(workspace)         -> PUT full replacement
 *   patch(partial)          -> PATCH partial update
 *   reset()                 -> wipe + return defaults
 *
 * Auth: cookie (community session, OAuth) y, si existe, JWT del Login
 * Universal (pcl_token) como Authorization: Bearer.
 */
const API = process.env.REACT_APP_BACKEND_URL;
const TOKEN_KEY = 'pcl_token';

const authHeaders = (extra = {}) => {
  const headers = { ...extra };
  try {
    const token = window.localStorage.getItem(TOKEN_KEY);
    if (token) headers.Authorization = `Bearer ${token}`;
  } catch { /* storage no disponible: solo cookie */ }
  return headers;
};

const asJson = (r) => (r.ok ? r.json() : Promise.reject(new Error(`workspace ${r.status}`)));

export const workspaceService = {
  getMine: () => fetch(`${API}/api/workspace/me`, {
    credentials: 'include',
    headers: authHeaders(),
  }).then(asJson),

  save: (workspace) => fetch(`${API}/api/workspace/me`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(workspace),
  }).then(asJson),

  patch: (partial) => fetch(`${API}/api/workspace/me`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    credentials: 'include',
    body: JSON.stringify(partial),
  }).then(asJson),

  reset: () => fetch(`${API}/api/workspace/me/reset`, {
    method: 'POST',
    headers: authHeaders(),
    credentials: 'include',
  }).then(asJson),
};