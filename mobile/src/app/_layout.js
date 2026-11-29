import React from 'react';
import { Stack } from 'expo-router';
import { ThemeProvider as NavigationTheme, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { HeaderActions } from '../components/HeaderActions';
import { ThemeProvider, useUI } from '../theme/ThemeProvider';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { Brand, FeedbackProvider } from '../components/ui';
void SplashScreen.preventAutoHideAsync();
function Navigation() {
  const { colors, mode, ready, reduceMotion } = useUI(), auth = useAuth();
  const [fonts, error] = useFonts({ Inter400: require('../../assets/fonts/Inter-400.ttf'), Inter500: require('../../assets/fonts/Inter-500.ttf'), Inter600: require('../../assets/fonts/Inter-600.ttf'), Inter700: require('../../assets/fonts/Inter-700.ttf'), Inter800: require('../../assets/fonts/Inter-800.ttf'), Inter900: require('../../assets/fonts/Inter-900.ttf') });
  React.useEffect(() => { if ((fonts || error) && ready && auth.ready) void SplashScreen.hideAsync(); }, [fonts, error, ready, auth.ready]);
  if (error) throw error;
  if (!fonts || !ready || !auth.ready) return null;
  const base = mode === 'dark' ? DarkTheme : DefaultTheme;
  return <NavigationTheme value={{ ...base, colors: { ...base.colors, background: colors.bg, card: colors.bg, text: colors.text, primary: colors.accent, border: colors.line } }}><StatusBar style={mode === 'dark' ? 'light' : 'dark'} /><FeedbackProvider><Stack screenOptions={{ headerTitle: () => <Brand compact />, headerRight: () => <HeaderActions />, headerShadowVisible: false, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.text, contentStyle: { backgroundColor: colors.bg }, animation: reduceMotion ? 'none' : 'fade_from_bottom', animationDuration: 200 }}><Stack.Screen name="(tabs)" options={{ headerShown: false }} /><Stack.Screen name="login" options={{ title: 'Sign in' }} /><Stack.Screen name="register" options={{ title: 'Join Reconnect' }} /></Stack></FeedbackProvider></NavigationTheme>;
}
export default function RootLayout() { return <SafeAreaProvider><ThemeProvider><AuthProvider><Navigation /></AuthProvider></ThemeProvider></SafeAreaProvider>; }
