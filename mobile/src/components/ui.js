import React, { useEffect, useRef, useState } from 'react';
import { View, Text as NativeText, TextInput, Pressable, StyleSheet, Image, ScrollView, KeyboardAvoidingView, Platform, Animated, Easing, Modal } from 'react-native';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { mediaUrl } from '../api/client';
import { useUI } from '../theme/ThemeProvider';
export { useUI } from '../theme/ThemeProvider';
export function Text({ style, ...props }) {
  const { colors } = useUI(); const flat = StyleSheet.flatten(style) || {}, weight = String(flat.fontWeight || '400');
  return <NativeText {...props} style={[{ color: colors.text }, style, { fontFamily: `Inter${weight === 'bold' ? '700' : weight === 'normal' ? '400' : weight}`, fontWeight: undefined }]} />;
}
export function Brand({ compact = false }) {
  const { colors } = useUI();
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Svg width={36} height={32} viewBox="0 0 48 40"><Path d="M2 25 12 15h11l4 4-4 4h-8m-13 8 8-8 7 7 7-7M46 15 36 25H25l-4-4 4-4h8m13-8-8 8-7-7-7 7" fill="none" stroke={colors.text} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>{!compact && <Text style={{ fontSize: 20, fontWeight: '900', letterSpacing: -1 }}>Reconnect</Text>}</View>;
}
export function Button({ title, onPress, secondary = false, disabled = false, busy = false, icon, style }) {
  const { colors, s, reduceMotion, motion } = useUI(); const y = useRef(new Animated.Value(0)).current;
  const move = value => Animated.timing(y, { toValue: value, duration: reduceMotion ? 0 : motion.press, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start();
  return <Animated.View style={[style, { transform: [{ translateY: y }] }]}><Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: disabled || busy, busy }} onPress={onPress} onPressIn={() => move(-2)} onPressOut={() => move(0)} disabled={disabled || busy} style={({ pressed }) => [s.button, secondary && { backgroundColor: colors.panel, borderColor: colors.line }, pressed && { backgroundColor: secondary ? colors.soft : colors.pressed, borderColor: colors.accent }, (disabled || busy) && { opacity: 0.55 }]}>{icon && <Ionicons name={icon} size={18} color={secondary ? colors.text : colors.onAccent} />}<Text style={[s.buttonText, secondary && { color: colors.text }]}>{busy ? `${title}…` : title}</Text></Pressable></Animated.View>;
}
export function Field({ label, style, ...props }) {
  const { colors, s } = useUI(); const [focused, focus] = useState(false);
  return <View style={{ gap: 6 }}><Text style={{ fontSize: 12, lineHeight: 20.4 }}>{label}</Text><TextInput accessibilityLabel={label} placeholderTextColor={colors.muted} selectionColor={colors.accent} autoCapitalize="sentences" {...props} onFocus={e => { focus(true); props.onFocus?.(e); }} onBlur={e => { focus(false); props.onBlur?.(e); }} style={[s.input, props.multiline && { minHeight: 100, textAlignVertical: 'top' }, style, focused && { outlineWidth: 2, outlineOffset: 1, outlineColor: colors.accent }]} /></View>;
}
export function Avatar({ uri, name = 'Builder', size = 44 }) {
  const { colors } = useUI(); const src = mediaUrl(uri), [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  return src && !failed ? <Image accessibilityLabel={name} onError={() => setFailed(true)} source={{ uri: src }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.tag }} /> : <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.tag, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: size > 60 ? 34 : 16, fontWeight: '500' }}>{name?.slice(0, 1).toUpperCase()}</Text></View>;
}
export function Chip({ title, selected, onPress }) {
  const { colors } = useUI();
  return <Pressable accessibilityRole={onPress ? 'button' : 'text'} accessibilityState={{ selected: !!selected }} onPress={onPress} disabled={!onPress} style={{ borderRadius: onPress ? 999 : 6, paddingHorizontal: onPress ? 16 : 8, paddingVertical: onPress ? 10 : 4, minHeight: onPress ? 44 : undefined, justifyContent: 'center', backgroundColor: selected ? colors.accent : colors.tag, borderWidth: 1, borderColor: selected ? colors.accent : colors.tagLine }}><Text style={{ fontSize: onPress ? 13 : 11, lineHeight: onPress ? 18.2 : 16.5, color: selected ? colors.onAccent : colors.tagText }}>{title}</Text></Pressable>;
}
export function Empty({ title = 'Nothing here yet', message = 'Your next connection starts here.' }) { const { s, colors } = useUI(); return <View style={{ paddingVertical: 60, paddingHorizontal: 24, alignItems: 'center', gap: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line, borderRadius: 16 }}><Text style={[s.heading, { textAlign: 'center' }]}>{title}</Text><Text style={[s.muted, { textAlign: 'center' }]}>{message}</Text></View>; }
export function ErrorText({ message }) { const { s } = useUI(); return message ? <Text accessibilityRole="alert" style={s.error}>{message}</Text> : null; }
export function Form({ children, style }) { const { s } = useUI(), inset = useSafeAreaInsets(); return <KeyboardAvoidingView style={s.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={80}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[s.content, { paddingBottom: Math.max(32, inset.bottom + 16) }, style]}>{children}</ScrollView></KeyboardAvoidingView>; }
export function Skeleton({ count = 3 }) {
  const { colors, s, reduceMotion } = useUI(); const fade = useRef(new Animated.Value(0.55)).current;
  useEffect(() => { if (reduceMotion) return; const loop = Animated.loop(Animated.sequence([Animated.timing(fade, { toValue: 1, duration: 550, useNativeDriver: true }), Animated.timing(fade, { toValue: 0.55, duration: 550, useNativeDriver: true })])); loop.start(); return () => loop.stop(); }, [fade, reduceMotion]);
  return <Animated.View accessibilityLabel="Loading content" accessibilityRole="progressbar" style={{ opacity: fade, gap: 18 }}>{Array.from({ length: count }, (_, i) => <View key={i} style={s.card}><View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.line }} />{[0.7, 0.95, 0.5].map(w => <View key={w} style={{ width: `${w * 100}%`, height: 13, borderRadius: 6, backgroundColor: colors.line }} />)}</View>)}</Animated.View>;
}
export function Divider({ title }) { const { s } = useUI(); return <View style={s.row}><View style={[s.divider, { flex: 1 }]} /><Text style={{ ...s.muted, fontSize: 12 }}>{title}</Text><View style={[s.divider, { flex: 1 }]} /></View>; }
let present = () => {}, notify = () => {};
export const AppAlert = { alert: (title, message, actions) => present({ title, message, actions: actions || [{ text: 'OK' }] }) };
export const toast = message => notify(message);
export function photoOptions(onChoose) { AppAlert.alert('Add a photo', 'Choose a source', [{ text: 'Camera', onPress: () => onChoose(true) }, { text: 'Gallery', onPress: () => onChoose(false) }, { text: 'Cancel', style: 'cancel' }]); }
export function FeedbackProvider({ children }) {
  const { s, colors } = useUI(), inset = useSafeAreaInsets(); const [dialog, setDialog] = useState(null), [message, setMessage] = useState('');
  useEffect(() => { present = setDialog; notify = setMessage; return () => { present = () => {}; notify = () => {}; }; }, []);
  useEffect(() => { if (message) { const timer = setTimeout(() => setMessage(''), 4500); return () => clearTimeout(timer); } }, [message]);
  return <>{children}{!!message && <View accessibilityRole="alert" style={{ position: 'absolute', bottom: Math.max(14, inset.bottom + 14), left: 14, right: 14, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 10, backgroundColor: colors.accent }}><Text style={{ fontSize: 13, color: colors.onAccent }}>{message}</Text></View>}<Modal transparent visible={!!dialog} animationType="fade" onRequestClose={() => setDialog(null)}><View style={{ flex: 1, backgroundColor: colors.backdrop, justifyContent: 'flex-end' }}><SafeAreaView edges={['bottom']} style={{ backgroundColor: colors.panel }}><View style={[s.content, { padding: 16 }]}><Text style={s.heading}>{dialog?.title}</Text><Text style={s.muted}>{dialog?.message}</Text>{dialog?.actions.map((action, i) => <Button key={i} title={action.text} secondary={action.style !== 'destructive'} onPress={() => { setDialog(null); action.onPress?.(); }} />)}</View></SafeAreaView></View></Modal></>;
}
