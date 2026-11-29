import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Form, Field, Button, ErrorText, Text, useUI } from '../components/ui';
export default function RegisterOtpScreen({ route }) {
  const { s } = useUI();
  const { signIn } = useAuth();
  const [email, setEmail] = useState(route.params?.email || ''), [fullName, setName] = useState(''), [password, setPassword] = useState(''), [verify, setVerify] = useState(!!route.params?.verify), [otp, setOtp] = useState(''), [until, setUntil] = useState(route.params?.verify ? Date.now() + 45000 : 0), [seconds, setSeconds] = useState(0), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { const update = () => setSeconds(Math.max(0, Math.ceil((until - Date.now()) / 1000))); update(); const timer = setInterval(update, 1000); return () => clearInterval(timer); }, [until]);
  async function submit() { setBusy(true); setError(''); try {
    if (verify) await signIn(await api.request('/auth/verify-email', { method: 'POST', body: { email: email.trim(), otp } }));
    else { const result = await api.request('/auth/register', { method: 'POST', body: { email: email.trim(), fullName, password } }); setEmail(result.email); setVerify(true); setPassword(''); setUntil(Date.now() + (result.retryAfter || 45) * 1000); }
  } catch (e) { setError(e.message); } finally { setBusy(false); } }
  async function resend() { setBusy(true); setError(''); try { const result = await api.request('/auth/resend-verification', { method: 'POST', body: { email } }); setUntil(Date.now() + (result.retryAfter || 45) * 1000); } catch (e) { setError(e.message); if (e.status === 429) setUntil(Date.now() + 45000); } finally { setBusy(false); } }
  const masked = email.replace(/^(.{1,2})[^@]*@/, '$1•••@');
  return <Form><Text style={s.label}>{verify ? 'ONE LAST STEP' : 'FIND YOUR PEOPLE'}</Text><Text style={s.title}>{verify ? 'Verify your email' : 'Build your next chapter'}</Text><Text style={s.muted}>{verify ? `Enter the six-digit code sent to ${masked}. The code expires in 10 minutes.` : 'Create your Reconnect account and verify your email to get started.'}</Text><View style={s.card}>{!verify ? <><Field label="Full name" value={fullName} onChangeText={setName} maxLength={100} /><Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" /><Field label="Password (at least 8 characters)" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" /></> : <Field label="Verification code" value={otp} onChangeText={v => setOtp(v.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" maxLength={6} autoComplete="sms-otp" textContentType="oneTimeCode" style={{ fontSize: 30, letterSpacing: 10, textAlign: 'center' }} />}<ErrorText message={error} /><Button title={verify ? 'Verify & sign in' : 'Send verification code'} busy={busy} disabled={verify ? otp.length !== 6 : !fullName.trim() || !email.trim() || password.length < 8} onPress={submit} />{verify && <Button secondary title={seconds ? `Resend code in ${seconds}s` : 'Resend code'} disabled={seconds > 0 || busy} onPress={resend} />}</View></Form>;
}
