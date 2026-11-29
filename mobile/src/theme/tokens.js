// Final CSS cascade from frontend/src/style.css; CSS pixels translate to native dp.
export const palettes = {
  light: { bg: '#ffffff', panel: '#ffffff', soft: '#fafafa', text: '#000000', muted: '#525252', line: '#e5e5e5', accent: '#000000', onAccent: '#ffffff', green: '#525252', danger: '#525252', tag: '#fafafa', tagLine: '#e5e5e5', tagText: '#000000', pressed: '#262626', destructive: '#b91c1c', backdrop: '#00000066', status: '#43805b', workspaceBorder: '#80808040', workspaceTrack: '#80808025' },
  dark: { bg: '#000000', panel: '#0a0a0a', soft: '#111111', text: '#ffffff', muted: '#a3a3a3', line: '#222222', accent: '#ffffff', onAccent: '#000000', green: '#a3a3a3', danger: '#e5e5e5', tag: '#171717', tagLine: '#262626', tagText: '#e5e5e5', pressed: '#e5e5e5', destructive: '#fca5a5', backdrop: '#00000099', status: '#43805b', workspaceBorder: '#80808040', workspaceTrack: '#80808025' },
};
export const radii = { card: 16, section: 14, input: 8, tag: 6, chat: 12, sheet: 0, pill: 999, toast: 10 };
export const spacing = { page: 18, sheet: 16, card: 25, grid: 18, field: 6, controlX: 16, controlY: 10 };
export const motion = { theme: 300, wipe: 550, press: 200, nav: 180, progress: 400, heroLoop: 20000 };
export const typography = {
  brand: { fontSize: 20, fontWeight: '900', letterSpacing: -1 },
  hero: { fontSize: 54, fontWeight: '500', lineHeight: 56.16, letterSpacing: -3.51 },
  page: { fontSize: 38, fontWeight: '500', letterSpacing: -1 },
  title: { fontSize: 26, fontWeight: '500', letterSpacing: -1 },
  heading: { fontSize: 20, fontWeight: '500', lineHeight: 28 },
  dialog: { fontSize: 23, fontWeight: '500', letterSpacing: -0.6 },
  text: { fontSize: 14, lineHeight: 22.4 }, muted: { fontSize: 13, lineHeight: 22.1 },
  label: { fontSize: 10, fontWeight: '600', letterSpacing: 1.6 },
  button: { fontSize: 13, lineHeight: 18.2, fontWeight: '500' }, input: { fontSize: 16, lineHeight: 24 },
};
