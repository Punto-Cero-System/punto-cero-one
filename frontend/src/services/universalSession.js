/**
 * Login Universal → capa social.
 * Añade el token del Login Universal (`pcl_token`) a las llamadas al API de
 * Punto Cero One que no traen su propia cabecera Authorization. El backend lo
 * valida con las mismas reglas que /api/auth/me; no se crean sesiones nuevas.
 */
const API = process.env.REACT_APP_BACKEND_URL;
const TOKEN_KEY = 'pcl_token';

const isSocialApi = (url) => {
  if (!url.startsWith(`${API}/api/`)) return false;
  const path = url.slice(API.length);
  return !path.startsWith('/api/auth/');
};

export const installUniversalAuthFetch = () => {
  if (typeof window === 'undefined' || window.__pcUniversalFetch) return;
  const nativeFetch = window.fetch.bind(window);
  window.__pcUniversalFetch = true;
  window.fetch = (input, init = {}) => {
    const url = typeof input === 'string' ? input : input?.url || '';
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token || !isSocialApi(url)) return nativeFetch(input, init);
    const headers = new Headers(init.headers || (typeof input === 'object' ? input.headers : undefined));
    if (!headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
    return nativeFetch(input, { ...init, headers });
  };
};
