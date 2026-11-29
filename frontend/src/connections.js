import { escape, avatar } from './ui.js';
export function connectionPage(people, query = '', page = 1) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = people.filter(p => words.every(word => [p.name, p.headline, p.email].join(' ').toLowerCase().includes(word)))
    .sort((a, b) => (a.name || '').localeCompare(b.name || '') || a.id.localeCompare(b.id));
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  page = Math.max(1, Math.min(page, pages));
  return { items: filtered.slice((page - 1) * 20, page * 20), page, pages, total: filtered.length };
}
export function connectionRow(c) {
  const profile = /^[a-f\d]{24}$/i.test(c.profileId || '');
  return `<article class="connection-row">${avatar(c)}<div class="connection-identity"><h2>${escape(c.name)}</h2><p>${escape(c.headline || 'Connected builder')}</p><a href="mailto:${escape(encodeURIComponent(c.email || ''))}">${escape(c.email)}</a></div><div class="connection-actions"><button data-message="${escape(c.id)}">Message</button>${profile ? `<a class="connection-profile" href="/profile/${c.profileId}" data-route>View Profile</a>` : '<button disabled title="This builder has no published profile">Profile unavailable</button>'}<button data-remove-connection="${escape(c.id)}">Remove Connection</button></div></article>`;
}
