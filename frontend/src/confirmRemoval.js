export function confirmRemoval(name, detail = 'This action cannot be undone.') {
  let dialog = document.getElementById('confirm-removal');
  if (!dialog) {
    dialog = document.createElement('dialog'); dialog.id = 'confirm-removal';
    dialog.setAttribute('aria-labelledby', 'confirm-removal-title');
    dialog.innerHTML = '<h2 id="confirm-removal-title"></h2><p></p><div class="dialog-footer"><button type="button" data-cancel autofocus>Cancel</button><button type="button" class="danger" data-confirm>Confirm removal</button></div>';
    document.body.append(dialog);
  }
  if (dialog.open) return Promise.resolve(false);
  dialog.querySelector('h2').textContent = `Remove ${name}?`;
  dialog.querySelector('p').textContent = detail;
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'confirm'), { once: true });
    dialog.querySelector('[data-cancel]').onclick = () => dialog.close('cancel');
    dialog.querySelector('[data-confirm]').onclick = () => dialog.close('confirm');
    dialog.showModal(); dialog.querySelector('[data-cancel]').focus();
  });
}
