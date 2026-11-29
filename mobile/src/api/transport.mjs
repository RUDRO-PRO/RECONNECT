export const BASE_URL = 'https://reconnect-network.vercel.app/api';
export function createClient({ fetcher = (...args) => fetch(...args), baseUrl = BASE_URL, onUnauthorized = () => {} } = {}) {
  let token = '', generation = 0;
  const cache = new Map(), pending = new Map();
  function setToken(next) { token = next || ''; generation++; cache.clear(); pending.clear(); }
  async function request(path, { method = 'GET', body, fresh = false, ttl = 15000 } = {}) {
    if (!path.startsWith('/') || path.startsWith('//')) throw Error('Invalid API path');
    const key = `${generation}:${path}`, epoch = generation, currentToken = token;
    if (method === 'GET') {
      if (pending.has(key)) return pending.get(key);
      const saved = cache.get(key);
      if (!fresh && saved?.expires > Date.now()) return saved.data;
    }
    const run = async () => {
      const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 20000);
      try {
        const response = await fetcher(baseUrl + path, { method, signal: controller.signal,
          headers: { Accept: 'application/json', ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}) },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
        let data; try { data = await response.json(); } catch { throw Error('The server returned an unreadable response. Please try again.'); }
        if (!response.ok) {
          const error = Object.assign(new Error(data.message || 'Request failed.'), { status: response.status, ...data });
          if (response.status === 401 && currentToken && epoch === generation) onUnauthorized();
          throw error;
        }
        if (epoch === generation) {
          if (method === 'GET' && ttl > 0) { if (cache.size > 100) cache.clear(); cache.set(key, { data, expires: Date.now() + ttl }); }
          else if (method !== 'GET') { generation++; cache.clear(); pending.clear(); }
        }
        return data;
      } catch (error) {
        if (error.name === 'AbortError') throw Error('Connection timed out. Please try again.');
        throw error;
      } finally { clearTimeout(timer); }
    };
    const promise = run();
    if (method === 'GET') pending.set(key, promise);
    try { return await promise; } finally { if (pending.get(key) === promise) pending.delete(key); }
  }
  return { request, setToken, clear: () => { generation++; cache.clear(); pending.clear(); } };
}
export function query(values) { return '?' + Object.entries(values).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&'); }
export function mediaUrl(value) { if (!value) return undefined; return value.startsWith('/api/') ? BASE_URL.replace(/\/api$/, '') + value : /^(https?:\/\/|data:image\/)/.test(value) ? value : undefined; }
