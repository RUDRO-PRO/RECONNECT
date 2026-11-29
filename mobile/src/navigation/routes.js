import React from 'react';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../context/AuthContext';
const paths = { Roster: '/roster', Main: '/', Discover: '/', Teams: '/teams', Messages: '/inbox', Network: '/notifications', Profile: '/profile', Login: '/login', RegisterOtp: '/register', ForgotPassword: '/forgot-password', DirectChat: '/chat', TeamWorkspace: '/team', CreateTeam: '/create-team', EditProfile: '/edit-profile', BuilderProfile: '/builder', Community: '/community', CreateCommunity: '/create-community', Resource: '/resource' };
export function routeScreen(Screen, options = {}) {
  return function RouteScreen() {
    const params = useLocalSearchParams(), { user } = useAuth();
    if (options.protected && !user) return <Redirect href="/login" />;
    if (options.auth && user) return <Redirect href="/" />;
    const destination = (name, values) => ({ pathname: paths[name] || name, params: values });
    const navigation = { navigate: (name, values) => router.push(destination(name, values)), replace: (name, values) => router.replace(destination(name, values)), goBack: () => router.canGoBack() ? router.back() : router.replace('/'), popToTop: () => router.dismissAll() };
    return <Screen navigation={navigation} route={{ params }} />;
  };
}
