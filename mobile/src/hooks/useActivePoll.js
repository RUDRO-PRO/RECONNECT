import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useIsFocused } from '@react-navigation/native';
// One non-overlapping loop per focused screen, suspended in background/offline.
export function useActivePoll(callback, delay = 45000, enabled = true) {
  const focused = useIsFocused(), current = useRef(callback); current.current = callback;
  useEffect(() => {
    if (!focused || !enabled) return;
    let stopped = false, busy = false, timer, online = true, active = AppState.currentState === 'active', failures = 0;
    const run = async () => {
      clearTimeout(timer);
      if (stopped || busy || !active || !online) return;
      busy = true;
      try { await current.current(); failures = 0; } catch { failures = Math.min(failures + 1, 4); }
      finally { busy = false; if (!stopped && active && online) timer = setTimeout(run, Math.min(60000, delay * 2 ** failures)); }
    };
    const app = AppState.addEventListener('change', value => { active = value === 'active'; clearTimeout(timer); if (active) void run(); });
    const net = NetInfo.addEventListener(state => { const was = online; online = state.isConnected !== false && state.isInternetReachable !== false; if (!online) clearTimeout(timer); else if (!was) void run(); });
    void run();
    return () => { stopped = true; clearTimeout(timer); app.remove(); net(); };
  }, [focused, enabled, delay]);
}
