import React, { useEffect, useState } from 'react';
import { AppState, Image, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Button, Text, useUI } from './ui';
const artwork = { light: require('../../assets/hero/light.webp'), dark: require('../../assets/hero/dark.webp') };
export default function Hero({ onDiscover }) {
  const { s, mode, reduceMotion } = useUI(), focused = useIsFocused();
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => { const sub = AppState.addEventListener('change', value => setActive(value === 'active')); return () => sub.remove(); }, []);
  return <View style={{ minHeight: 650, marginHorizontal: -18, overflow: 'hidden' }}>{!reduceMotion && focused && active && <Image accessible={false} source={artwork[mode]} resizeMode="cover" style={{ position: 'absolute', top: 100, left: 0, width: '100%', height: 700 }} />}<View style={{ paddingHorizontal: 18, paddingTop: 65, alignItems: 'center', gap: 22 }}><Text style={s.label}>LESS NOISE. MORE BUILDING.</Text><Text style={{ fontSize: 54, lineHeight: 56.16, fontWeight: '500', letterSpacing: -3.51, textAlign: 'center' }}>Bridging the{'\n'}Talent Gap.</Text><Text style={[s.muted, { textAlign: 'center', maxWidth: 330 }]}>Bridging the Talent Gap — Where Builders Connect &amp; Form Winning Teams.</Text><Button title="Find your people ↗" onPress={onDiscover} /><Text style={s.label}>REAL SKILLS. REAL CONNECTIONS.</Text></View></View>;
}
