import React, { useEffect, useRef, useState } from 'react';
import { View, FlatList, TextInput, KeyboardAvoidingView, Platform, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, query, mediaUrl } from '../api/client';
import { pickPhoto } from '../lib/images';
import { useAuth } from '../context/AuthContext';
import { useActivePoll } from '../hooks/useActivePoll';
import { mergeMessages, cursor } from '../lib/messages.mjs';
import { Button, Skeleton, Empty, ErrorText, Avatar, photoOptions, Text, useUI } from './ui';
export default function Chat({ endpoint, interval = 2500, team = false, community = false, members = [] }) {
  const { s, colors } = useUI();
  const { user } = useAuth(), inset = useSafeAreaInsets();
  const [messages, setMessages] = useState([]), [draft, setDraft] = useState(''), [attachment, setAttachment] = useState(''), [error, setError] = useState(''), [older, setOlder] = useState(true), [loadingOlder, setLoadingOlder] = useState(false);
  const saved = useRef([]), alive = useRef(true), initialized = useRef(false), sending = useRef(new Set());
  // Only fetched pages advance the polling cursor. A successful send may be
  // newer than unread messages and must not cause those messages to be skipped.
  const polledCursor = useRef({});
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const merge = incoming => { if (!alive.current) return; saved.current = mergeMessages(saved.current, incoming); setMessages(saved.current); };
  useActivePoll(async () => {
    try {
      // Drain bounded incremental pages without losing messages during busy chats.
      for (let page = 0; page < 4; page++) {
        const rows = await api.request(endpoint + query({ ...polledCursor.current, limit: 30 }), { fresh: true, ttl: 0 });
        if (!alive.current) return;
        if (!initialized.current) { setOlder(rows.length === 30); initialized.current = true; }
        merge(rows); if (rows.length) polledCursor.current = cursor(rows); if (rows.length < 30) break;
      }
      setError('');
    } catch (e) { if (alive.current) setError(e.message); throw e; }
  }, interval);
  async function history() { setLoadingOlder(true); try { const rows = await api.request(endpoint + query({ ...cursor(saved.current, 'before'), limit: 30 }), { fresh: true, ttl: 0 }); merge(rows); setOlder(rows.length === 30); } catch (e) { setError(e.message); } finally { if (alive.current) setLoadingOlder(false); } }
  async function transmit(message) {
    if (sending.current.has(message._id)) return;
    sending.current.add(message._id); merge([{ ...message, failed: false }]);
    try { const result = await api.request(endpoint, { method: 'POST', body: { text: message.text, clientMessageId: message.clientMessageId, ...(community ? { imageUrl: message.attachmentUrl } : team ? { attachmentUrl: message.attachmentUrl } : {}) } }); if (community) { saved.current = saved.current.filter(m => m._id !== message._id); } merge([result]); }
    catch (e) { if (alive.current && saved.current.some(m => m._id === message._id)) { merge([{ ...message, failed: true }]); setError(e.message); } }
    finally { sending.current.delete(message._id); }
  }
  function send() {
    const text = draft.trim(); if (!text && !attachment) return;
    const clientMessageId = `native-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const optimistic = { _id: clientMessageId, clientMessageId, text, attachmentUrl: attachment, senderId: user.id, senderName: user.name, createdAt: new Date().toISOString(), local: true };
    setDraft(''); setAttachment(''); merge([optimistic]); void transmit(optimistic);
  }
  return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
    <FlatList inverted data={[...messages].reverse()} keyExtractor={m => m._id} contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled" ListEmptyComponent={initialized.current ? <Empty title="Start the conversation" message="Say hello and share what you’re building." /> : <Skeleton count={2} />} ListFooterComponent={older && <Button secondary title="Load earlier messages" busy={loadingOlder} onPress={history} />} renderItem={({ item: m }) => {
      const sender = m.senderId?._id || m.senderId, own = sender === user.id, member = members.find(p => String(p.userId || p._id) === String(sender));
      return <View style={{ alignSelf: own ? 'flex-end' : 'flex-start', maxWidth: '95%', gap: 5 }}>
        {(team || community) && !own && <View style={s.row}><Avatar size={26} uri={member?.avatar} name={m.senderName} /><Text style={s.muted}>{m.senderName || m.senderId?.name || member?.name || 'Teammate'}{member?.role ? ` · ${member.role}` : ''}</Text></View>}
        <View style={{ backgroundColor: colors.soft, paddingVertical: 12, paddingHorizontal: 16, borderRadius: 12, gap: 8, borderWidth: 1, borderColor: own ? colors.muted : colors.line }}>{!!m.text && <Text selectable style={s.text}>{m.text}</Text>}{(m.attachmentUrl || m.imageUrl) && mediaUrl(m.attachmentUrl || m.imageUrl) && <Image source={{ uri: mediaUrl(m.attachmentUrl || m.imageUrl) }} style={{ width: 220, height: 180, borderRadius: 6 }} resizeMode="contain" />}<Text style={{ color: colors.muted, fontSize: 11 }}>{m.failed ? 'Not sent' : m.local ? 'Sending…' : new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>{m.failed && <Button secondary title="Retry message" onPress={() => transmit(m)} />}</View>
      </View>;
    }} />
    <View style={{ padding: 12, paddingBottom: Math.max(12, inset.bottom), gap: 8, borderTopWidth: 1, borderColor: colors.line }}><ErrorText message={error} />{attachment ? <View style={s.row}><Image source={{ uri: attachment }} style={{ width: 60, height: 60, borderRadius: 6 }} /><Button secondary title="Remove photo" onPress={() => setAttachment('')} /></View> : null}<View style={s.row}>{(team || community) && <Button secondary title="Photo" onPress={() => photoOptions(async camera => { try { const photo = await pickPhoto(camera); if (photo) setAttachment(photo); } catch (e) { setError(e.message); } })} />}<TextInput accessibilityLabel="Message" placeholder="Write a message…" placeholderTextColor={colors.muted} value={draft} onChangeText={setDraft} multiline maxLength={5000} style={[s.input, { flex: 1, maxHeight: 120 }]} /><Button title="Send" onPress={send} disabled={!draft.trim() && !attachment} /></View></View>
  </KeyboardAvoidingView>;
}
