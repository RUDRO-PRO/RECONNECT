import React, { createContext, useContext, useEffect, useMemo, useState, useRef } from 'react';
import { AccessibilityInfo, StyleSheet, Animated, Easing } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as SystemUI from 'expo-system-ui';
import { palettes, radii, spacing, typography, motion } from './tokens';
const Theme = createContext(null);
export function ThemeProvider({ children }) {
  const [mode, setMode] = useState('light'), [ready, setReady] = useState(false), [reduceMotion, setReduced] = useState(false);
  useEffect(() => {
    SecureStore.getItemAsync('reconnect_theme').then(v => { if (v === 'dark') setMode('dark'); }).catch(() => {}).finally(() => setReady(true));
    AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced); return () => listener.remove();
  }, []);
  const colors = palettes[mode];
  const fade = useRef(new Animated.Value(1)).current;
  useEffect(() => { if (!reduceMotion) { fade.setValue(0.65); Animated.timing(fade, { toValue: 1, duration: motion.theme, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start(); } }, [mode, fade, reduceMotion]);
  useEffect(() => { void SystemUI.setBackgroundColorAsync(colors.bg).catch(() => {}); }, [colors.bg]);
  const toggle = () => { const next = mode === 'light' ? 'dark' : 'light'; setMode(next); void SecureStore.setItemAsync('reconnect_theme', next).catch(() => {}); };
  const s = useMemo(() => StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg }, content: { padding: spacing.page, paddingTop: 24, gap: 18, paddingBottom: 32 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12 }, wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    title: { ...typography.title, color: colors.text }, pageTitle: { ...typography.page, color: colors.text }, heading: { ...typography.heading, color: colors.text }, text: { ...typography.text, color: colors.text }, muted: { ...typography.muted, color: colors.muted }, label: { ...typography.label, color: colors.muted, textTransform: 'uppercase' },
    card: { backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radii.card, padding: spacing.card, gap: 12 },
    input: { ...typography.input, fontFamily: 'Inter400', color: colors.text, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, borderRadius: radii.input, padding: 11, minHeight: 44 },
    button: { minHeight: 44, borderRadius: radii.pill, backgroundColor: colors.accent, borderWidth: 1, borderColor: colors.accent, paddingHorizontal: 16, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 },
    buttonText: { ...typography.button, color: colors.onAccent }, error: { ...typography.muted, color: colors.danger }, divider: { height: 1, backgroundColor: colors.line },
    person: { paddingVertical: 12, gap: 12, borderBottomWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center' },
  }), [colors]);
  return <Theme.Provider value={{ colors, s, mode, toggle, ready, reduceMotion, motion }}><Animated.View style={{ flex: 1, backgroundColor: colors.bg, opacity: fade }}>{children}</Animated.View></Theme.Provider>;
}
export const useUI = () => useContext(Theme);
