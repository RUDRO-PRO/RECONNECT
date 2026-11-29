import React, { useRef, useState } from 'react';
import { View, FlatList } from 'react-native';
import { api, query } from '../api/client';
import { useActivePoll } from '../hooks/useActivePoll';
import { Avatar, Button, Empty, Skeleton, ErrorText, Text, useUI, AppAlert as Alert } from '../components/ui';
export default function NotificationsScreen() {
  const { s, colors } = useUI();
  const [data, setData] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false), [action, setAction] = useState('');
  const [page, setPage] = useState(1), [more, setMore] = useState(false);
  const loading = useRef(false);
  async function load(next = 1) {
    if (loading.current) return;
    loading.current = true;
    setBusy(true);
    try {
      if (next === 1) {
        const sync = await api.request('/social/sync', { fresh: true, ttl: 0 });
        setData(sync); setMore(sync.notifications.length === 30);
      } else {
        const rows = await api.request('/notifications' + query({ page: next, limit: 30 }), { fresh: true, ttl: 0 });
        setData(old => ({ ...old, notifications: [...old.notifications, ...rows.filter(n => !old.notifications.some(o => o._id === n._id))] }));
        setMore(rows.length === 30);
      }
      setPage(next); setError('');
    } catch (e) { setError(e.message); throw e; } finally { loading.current = false; setBusy(false); }
  }
  useActivePoll(() => load(), 45000, page === 1);
  async function respond(n, choice) { setAction(n._id); try { await api.request(n.type === 'team_invite' ? `/team-invitations/${n._id}/respond` : `/notifications/${n._id}/respond`, { method: 'POST', body: { action: choice } }); await load(); } catch (e) { Alert.alert('Could not respond', e.message); } finally { setAction(''); } }
  async function read() { try { const ids = (data?.notifications || []).filter(n => !n.read).map(n => n._id); for (let offset = 0; offset < ids.length; offset += 200) await api.request('/notifications/read', { method: 'POST', body: { ids: ids.slice(offset, offset + 200) } }); await load(); } catch (e) { setError(e.message); } }
  return <View style={s.screen}><FlatList data={data?.notifications || []} keyExtractor={n => n._id} contentContainerStyle={s.content} refreshing={busy} onRefresh={() => load().catch(() => {})} ItemSeparatorComponent={() => <View style={{ height: 12 }} />} ListHeaderComponent={<View style={{ gap: 12, marginBottom: 16 }}><Text style={s.label}>YOUR NETWORK, GROWING</Text><Text style={s.title}>Invites & updates</Text><Text style={s.muted}>{data?.connections.length || 0} connections · {data?.unreadNotifications || 0} unread updates</Text><Button secondary title="Mark visible updates as read" onPress={read} disabled={!data?.notifications.some(n => !n.read)} /><ErrorText message={error} /></View>} renderItem={({ item: n }) => {
    const pending = n.type === 'invitation' ? n.invitationId?.status === 'pending' : ['team_invite', 'team_join_request'].includes(n.type) && n.status === 'pending';
    return <View style={{ gap: 12, paddingVertical: 18, borderBottomWidth: 1, borderColor: colors.line }}><View style={s.row}><Avatar name={n.senderId?.name || 'Reconnect'} /><View style={{ flex: 1 }}><Text style={s.heading}>{n.senderId?.name || 'Reconnect'}</Text><Text style={s.muted}>{new Date(n.createdAt).toLocaleDateString()}</Text></View>{!n.read && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.accent }} />}</View><Text style={s.text}>{n.message || (n.type === 'invitation' ? 'Would like to connect with you.' : n.type === 'accepted' ? 'Accepted your connection request.' : n.type === 'rejected' ? 'Declined your connection request.' : 'You have a new network update.')}</Text>{!!n.note && <Text style={s.muted}>{n.note}</Text>}{pending && <View style={s.row}><Button title="Accept" busy={action === n._id} disabled={!!action} onPress={() => respond(n, 'accept')} style={{ flex: 1 }} /><Button title="Decline" secondary disabled={!!action} onPress={() => respond(n, 'decline')} /></View>}{n.type === 'community' && n.inviteCode && <Button title="Join community" secondary onPress={async () => { try { await api.request(`/communities/${n.inviteCode}/join`, { method: 'POST', body: {} }); await load(); Alert.alert('Joined', 'You are now a member of this community.'); } catch (e) { Alert.alert('Could not join', e.message); } }} />}</View>;
  }} ListEmptyComponent={busy ? <Skeleton /> : <Empty title="You’re all caught up" message="Connection requests and team invitations will appear here." />} ListFooterComponent={more && <Button secondary title="Load older updates" busy={busy} onPress={() => load(page + 1).catch(() => {})} />} /></View>;
}
