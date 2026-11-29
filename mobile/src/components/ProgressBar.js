import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { useUI } from './ui';
export default function ProgressBar({ value }) {
  const { colors, motion, reduceMotion } = useUI(), amount = useRef(new Animated.Value(value || 0)).current;
  useEffect(() => { Animated.timing(amount, { toValue: value || 0, duration: reduceMotion ? 0 : motion.progress, useNativeDriver: false }).start(); }, [amount, value, motion.progress, reduceMotion]);
  return <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: value || 0 }} style={{ height: 12, borderRadius: 20, backgroundColor: colors.workspaceTrack, overflow: 'hidden' }}><Animated.View style={{ width: amount.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] }), backgroundColor: colors.accent, height: '100%' }} /></View>;
}
