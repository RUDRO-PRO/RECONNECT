import React, { useEffect, useRef } from 'react';
import { View, Pressable, Animated } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Brand, Text, useUI } from '../../components/ui';
import { HeaderActions } from '../../components/HeaderActions';
const items = { index: ['Home', 'compass-outline'], teams: ['Teams', 'people-outline'], communities: ['Community', 'planet-outline'], inbox: ['Inbox', 'chatbubble-outline'], profile: ['Profile', 'person-outline'] };
function ActiveLine({ active }) {
  const { colors, motion, reduceMotion } = useUI(), opacity = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => { Animated.timing(opacity, { toValue: active ? 1 : 0, duration: reduceMotion ? 0 : motion.nav, useNativeDriver: true }).start(); }, [active, opacity, motion.nav, reduceMotion]);
  return <Animated.View style={{ height: 2, width: 20, opacity, backgroundColor: colors.text }} />;
}
function TabBar({ state, navigation }) {
  const { colors } = useUI(), inset = useSafeAreaInsets();
  return <View style={{ flexDirection: 'row', backgroundColor: colors.bg, borderTopWidth: 1, borderColor: colors.line, paddingBottom: inset.bottom }}>{state.routes.map((route, i) => { const active = state.index === i; return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={items[route.name][0]} onPress={() => { const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true }); if (!active && !event.defaultPrevented) navigation.navigate(route.name); }} style={{ flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 5 }}><Ionicons name={items[route.name][1]} size={21} color={active ? colors.text : colors.muted} /><Text style={{ fontSize: 10, fontWeight: active ? '600' : '400', color: active ? colors.text : colors.muted }}>{items[route.name][0]}</Text><ActiveLine active={active} /></Pressable>; })}</View>;
}
export default function TabLayout() { const { colors } = useUI(); return <Tabs tabBar={props => <TabBar {...props} />} screenOptions={{ headerTitle: () => <Brand />, headerRight: () => <HeaderActions />, headerStyle: { backgroundColor: colors.bg }, headerShadowVisible: false, sceneStyle: { backgroundColor: colors.bg } }}>{Object.keys(items).map(name => <Tabs.Screen key={name} name={name} />)}</Tabs>; }
