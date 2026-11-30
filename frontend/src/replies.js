import { escape } from './ui.js';
export const isReplySwipe = (dx, dy) => dy <= -48 && Math.abs(dy) > Math.abs(dx) * 1.5;
export function replyMarkup(message) {
  return `${message.replyTo ? `<blockquote class="message-quote"><strong>${escape(message.replyTo.author || "Builder")}</strong><br>${escape(message.replyTo.text)}</blockquote>` : ''}${message._id && !message.pending && !message.failed ? `<button type="button" class="message-reply" data-reply="${escape(message._id)}" aria-label="Reply to message">Reply ↥</button>` : ''}`;
}
export function installReplies(feed, form, messages, author = m => m.senderName || m.senderId?.name || 'Builder') {
  let target = null, drag = null;
  form.insertAdjacentHTML('afterbegin', '<div class="reply-preview" hidden role="status"><span></span><button type="button" aria-label="Cancel reply">×</button></div>');
  const preview = form.querySelector('.reply-preview');
  function clear() { target = null; preview.hidden = true; }
  function select(id) {
    const message = messages().find(m => m._id === id && !m.pending && !m.failed); if (!message) return;
    target = message; preview.hidden = false;
    preview.querySelector('span').textContent = `Replying to ${author(message)}: ${(message.text || 'Attachment').slice(0, 500)}`;
    form.elements.text.focus();
  }
  preview.querySelector('button').onclick = clear;
  feed.addEventListener('click', event => { const button = event.target.closest('[data-reply]'); if (button) select(button.dataset.reply); });
  feed.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('a, button, input')) return;
    const article = event.target.closest('[data-message-id]');
    if (article) drag = { id: article.dataset.messageId, x: event.clientX, y: event.clientY, pointer: event.pointerId };
  });
  feed.addEventListener('pointerup', event => {
    if (drag?.pointer === event.pointerId && isReplySwipe(event.clientX - drag.x, event.clientY - drag.y)) select(drag.id);
    drag = null;
  });
  feed.addEventListener('pointercancel', () => { drag = null; });
  form.addEventListener('reset', clear);
  return { clear, get: () => target ? { replyToId: target._id, replyTo: { messageId: target._id, author: author(target), text: (target.text || 'Attachment').slice(0, 500) } } : {} };
}
