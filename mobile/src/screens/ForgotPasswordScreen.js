import React, { useState } from 'react';
import { api } from '../api/client';
import { Form, Field, Button, ErrorText, Text, useUI, AppAlert as Alert } from '../components/ui';
export default function ForgotPasswordScreen({ navigation }) {
  const { s } = useUI();
  const [email, setEmail] = useState(''), [otp, setOtp] = useState(''), [password, setPassword] = useState(''), [sent, setSent] = useState(false), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function submit() { setBusy(true); setError(''); try {
    const result = await api.request(sent ? '/auth/reset-password' : '/auth/forgot-password', { method: 'POST', body: sent ? { email: email.trim(), otp, password } : { email: email.trim() } });
    if (sent) { Alert.alert('Password updated', result.message); navigation.replace('Login'); } else { setSent(true); Alert.alert('Check your inbox', result.message); }
  } catch (e) { setError(e.message); } finally { setBusy(false); } }
  return <Form><Text style={s.title}>Reset your password</Text><Text style={s.muted}>We’ll email a six-digit reset code. You can then choose a new password.</Text><Field label="Email" value={email} onChangeText={setEmail} editable={!sent} keyboardType="email-address" autoCapitalize="none" />{sent && <><Field label="Reset code" keyboardType="number-pad" value={otp} onChangeText={v => setOtp(v.replace(/\D/g, '').slice(0, 6))} maxLength={6} /><Field label="New password" value={password} onChangeText={setPassword} secureTextEntry /></>}<ErrorText message={error} /><Button title={sent ? 'Update password' : 'Send reset code'} busy={busy} disabled={!email || (sent && (otp.length !== 6 || password.length < 8))} onPress={submit} />{sent && <Button secondary title="Use another email" onPress={() => { setSent(false); setOtp(''); }} />}</Form>;
}
