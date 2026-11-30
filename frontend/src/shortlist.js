// Browser-local, account-scoped snapshots; no private API data is stored here.
export function createShortlist(storage) {
  const key = user => `reconnect_shortlist:${user || 'guest'}:v1`;
  function read(user) {
    try { const value = JSON.parse(storage.getItem(key(user)) || '{}'); return { builders: Array.isArray(value.builders) ? value.builders : [], projects: Array.isArray(value.projects) ? value.projects : [] }; }
    catch { return { builders: [], projects: [] }; }
  }
  // Showcase API IDs contain array positions; use content identity across appends.
  const id = (kind, item) => kind === 'builders' ? String(item._id) : JSON.stringify([item.builder?.userId, item.title, item.repoUrl, item.liveUrl, item.videoUrl]);
  return {
    list: (user, kind) => read(user)[kind],
    has: (user, kind, item) => read(user)[kind].some(p => id(kind, p) === id(kind, item)),
    toggle(user, kind, item) {
      const data = read(user), index = data[kind].findIndex(p => id(kind, p) === id(kind, item));
      if (index >= 0) data[kind].splice(index, 1);
      else {
        if (data[kind].length >= 100) throw Error('Your shortlist is full. Remove a saved item first.');
        data[kind].push(item);
      }
      storage.setItem(key(user), JSON.stringify(data));
      return index < 0;
    },
  };
}
export const shortlist = createShortlist({ getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) });
