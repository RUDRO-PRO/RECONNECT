import React from 'react';
import Chat from '../components/Chat';
export default function DirectChatScreen({ route }) {
  return <Chat key={route.params.peerId} endpoint={`/messages/${route.params.peerId}`} interval={2500} />; }
