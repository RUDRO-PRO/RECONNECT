import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { api } from '../api/client';
import { Avatar, Button, ErrorText, Form, Skeleton, Text, useUI } from '../components/ui';
export default function RosterScreen({ route, navigation }) {
  const { s } = useUI(), [team, setTeam] = useState(null), [error, setError] = useState(''), [attempt, setAttempt] = useState(0);
  useEffect(() => { let alive = true; api.request(`/teams/${route.params.teamId}/roster`, { fresh: true }).then(t => { if (alive) { setTeam(t); setError(''); } }).catch(e => { if (alive) setError(e.message); }); return () => { alive = false; }; }, [route.params.teamId, attempt]);
  return <Form><Text style={s.title}>{team?.name || 'Team members'}</Text><ErrorText message={error} />{!team && !error && <Skeleton />}{error && <Button secondary title="Retry" onPress={() => setAttempt(n => n + 1)} />}{team?.members.map(m => <View key={m.id} style={s.person}><Avatar name={m.name} uri={m.avatar} /><View style={{ flex: 1 }}><Text style={s.text}>{m.name}</Text><Text style={s.muted}>{m.lead ? 'Lead' : m.role}</Text><Text style={s.muted}>{m.headline}</Text>{m.profileId && <Button secondary title="View profile" onPress={() => navigation.navigate('BuilderProfile', { profileId: m.profileId })} />}</View></View>)}</Form>;
}
