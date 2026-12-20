/** Prefill visible account fields from a same-tab landing handoff only.
 * No contact notes, phone, or email query parameters belong in URLs. */
export function readTerminalRegistration(state: unknown) {
  const seed = typeof state === 'object' && state !== null && 'terminalRegistration' in state
    ? state.terminalRegistration : null;
  if (typeof seed !== 'object' || seed === null) return { firstName: '', lastName: '', email: '' };
  const name = 'fullName' in seed && typeof seed.fullName === 'string' ? seed.fullName.trim() : '';
  const splitAt = name.search(/\s/);
  const firstName = splitAt >= 0 ? name.slice(0, splitAt) : name;
  const lastName = splitAt >= 0 ? name.slice(splitAt).trim() : '';
  const email = 'email' in seed && typeof seed.email === 'string' ? seed.email.trim() : '';
  return { firstName: firstName.slice(0, 60), lastName: lastName.slice(0, 60), email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254 ? email : '' };
}
