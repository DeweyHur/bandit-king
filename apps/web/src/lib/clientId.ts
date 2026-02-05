export function getOrCreateClientId(): string {
  const key = 'bk_client_id';
  const existing = localStorage.getItem(key);
  if (existing && existing.length >= 6) return existing;

  const created = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `cid_${Math.random().toString(16).slice(2)}`;
  localStorage.setItem(key, created);
  return created;
}
