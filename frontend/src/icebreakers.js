export function icebreakers(person = {}) {
  const skill = person.skills?.[0], topic = person.projects?.[0]?.title || (typeof skill === 'string' ? skill : skill?.name);
  const role = person.headline || person.roleTag || (typeof skill === 'string' ? skill : skill?.name);
  return [topic ? `Loved your ${topic} work—open to teaming up for a hackathon?` : 'Would love to learn about your work—open to teaming up for a hackathon?',
    role ? `Looking for a ${role} teammate for our squad—interested?` : 'Looking for a teammate for our squad—interested?',
    "Let's connect and share hackathon notes!"];
}
export function installIcebreakers(form, input, getPerson) {
  const row = document.createElement('div'); row.className = 'icebreakers'; row.setAttribute('aria-label', 'Builder icebreakers');
  ['Ask about teaming up', 'Invite to a squad', 'Share hackathon notes'].forEach((label, i) => {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
    button.onclick = () => { input.value = icebreakers(getPerson())[i].slice(0, input.maxLength > 0 ? input.maxLength : 5000); input.focus(); input.dispatchEvent(new Event('input', { bubbles: true })); };
    row.append(button);
  });
  form.prepend(row);
}
