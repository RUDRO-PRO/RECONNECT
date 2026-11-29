import React, { createContext, useContext, useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { api, onSessionExpired } from '../api/client';
const Auth = createContext(null), KEY = 'reconnect.session.v1';
// Avoid storing base64 avatars in SecureStore: keep this encrypted record small.
const compact = user => ({ id: user.id, name: user.name, email: user.email, isVerified: user.isVerified });
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null), [ready, setReady] = useState(false), [storageError, setStorageError] = useState('');
  const clear = async () => { api.setToken(''); setUser(null); await SecureStore.deleteItemAsync(KEY); };
  useEffect(() => {
    const unsubscribe = onSessionExpired(() => { void clear().catch(() => {}); });
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync(KEY);
        if (raw) { const saved = JSON.parse(raw); if (saved.token && saved.user?.id) { api.setToken(saved.token); setUser(saved.user); } }
      } catch { setStorageError('Your saved session could not be restored. Please sign in again.'); }
      finally { setReady(true); }
    })();
    return unsubscribe;
  }, []);
  const signIn = async ({ token, user: person }) => {
    if (!token || !person?.id) throw Error('The server did not return a valid session.');
    await SecureStore.setItemAsync(KEY, JSON.stringify({ token, user: compact(person) }));
    api.setToken(token); setUser(person); setStorageError('');
  };
  const logout = async () => {
    try { await api.request('/auth/logout', { method: 'POST', body: {} }); } catch { /* Local sign-out must also work offline. */ }
    await clear();
  };
  return <Auth.Provider value={{ user, ready, signIn, logout, storageError }}>{children}</Auth.Provider>;
}
export const useAuth = () => useContext(Auth);
