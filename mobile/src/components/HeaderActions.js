import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useUI } from './ui';
export function HeaderActions() {
  const { colors, mode, toggle } = useUI();
  return <View style={{ flexDirection: 'row' }}>{[['Toggle theme', mode === 'dark' ? 'sunny-outline' : 'moon-outline', toggle], ['Notifications', 'notifications-outline', () => router.push('/notifications')], ['More', 'menu-outline', () => router.push('/more')]].map(([label, icon, press]) => <Pressable key={label} accessibilityLabel={label} accessibilityRole="button" onPress={press} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icon} size={20} color={colors.text} /></Pressable>)}</View>;
}
