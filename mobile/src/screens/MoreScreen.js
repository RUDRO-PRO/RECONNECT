import React from 'react';
import { Button, Form, Text, useUI } from '../components/ui';
import pages from '../content/pages.json';
export default function MoreScreen({ navigation }) {
  const { s } = useUI();
  return <Form><Text style={s.pageTitle}>Explore Reconnect</Text>{[['College Hubs', '/hubs'], ['Hackathon Calendar', '/calendar'], ['Open to Mentoring', '/mentorship'], ['System Status', '/status'], ...Object.entries(pages).map(([path, p]) => [p.title, path]), ...['github', 'linkedin', 'twitter', 'discord'].map(v => [v === 'twitter' ? 'X / Twitter' : v[0].toUpperCase() + v.slice(1), `/resources/${v}`])].map(([title, path]) => <Button key={path} secondary title={title} onPress={() => navigation.navigate('Resource', { path })} />)}</Form>;
}
