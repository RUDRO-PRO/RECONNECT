import { createClient } from './transport.mjs';
let expired = () => {};
export const api = createClient({ onUnauthorized: () => expired() });
export function onSessionExpired(callback) { expired = callback; return () => { expired = () => {}; }; }
export { query, mediaUrl } from './transport.mjs';
