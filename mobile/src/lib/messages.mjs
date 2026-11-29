export function mergeMessages(previous, incoming) {
  const ids = new Set(incoming.map(m => m._id));
  const clients = new Set(incoming.filter(m => m.clientMessageId).map(m => `${m.senderId}:${m.clientMessageId}`));
  return [...previous.filter(m => !ids.has(m._id) && !(m.clientMessageId && clients.has(`${m.senderId}:${m.clientMessageId}`))), ...incoming]
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id));
}
export function cursor(messages, direction = 'after') {
  const saved = messages.filter(m => !m.local);
  const last = direction === 'after' ? saved.at(-1) : saved[0];
  return last ? { [direction]: last.createdAt, [direction + 'Id']: last._id } : {};
}
