import React, { useState } from 'react';
import { View } from 'react-native';
import { GoogleSignin, isSuccessResponse } from '@react-native-google-signin/google-signin';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Form, Field, Button, ErrorText, Text, useUI, Brand, Divider } from '../components/ui';
export default function LoginScreen({ navigation }) {
  const { s } = useUI();
  const { signIn, storageError } = useAuth();
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function login() {
    setBusy(true); setError('');
    try { await signIn(await api.request('/auth/login', { method: 'POST', body: { email: email.trim(), password } })); }
    catch (e) { if (e.code === 'EMAIL_NOT_VERIFIED') navigation.navigate('RegisterOtp', { email: e.email, verify: true }); else setError(e.message); }
    finally { setBusy(false); }
  }
  async function google() {
    setBusy(true); setError('');
    try {
      const config = await api.request('/config');
      if (!config.googleClientId) throw Error('Google sign-in is not configured. Please sign in with email.');
      GoogleSignin.configure({ webClientId: config.googleClientId });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (isSuccessResponse(result)) {
        if (!result.data.idToken) throw Error('Google did not return a sign-in token. Please try again.');
        await signIn(await api.request('/auth/google', { method: 'POST', body: { credential: result.data.idToken } }));
      }
    } catch (e) { setError(e.code === '10' || e.code === 'DEVELOPER_ERROR' ? 'Google sign-in is not available for this app signature yet. Please use email sign-in.' : e.message); }
    finally { setBusy(false); }
  }
  return <Form style={{ padding: 16, gap: 22 }}><Brand /><View style={{ paddingVertical: 24, gap: 12 }}><Text style={s.label}>WELCOME TO RECONNECT</Text><Text style={s.pageTitle}>Sign in</Text><Text style={s.muted}>Connect with builders. Form your next team.</Text></View><View style={s.row}><Button title="Sign In" style={{ flex: 1 }} /><Button secondary title="Join Reconnect" style={{ flex: 1 }} onPress={() => navigation.navigate('RegisterOtp')} /></View><Button secondary title="Continue with Google" icon="logo-google" busy={busy} onPress={google} /><Divider title="or continue with email" /><Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" /><Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" /><ErrorText message={error || storageError} /><Button title="Sign in" onPress={login} busy={busy} disabled={!email.trim() || password.length < 8} /><Button secondary title="Forgot password?" onPress={() => navigation.navigate('ForgotPassword')} /></Form>;
}
