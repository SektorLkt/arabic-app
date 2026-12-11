/** Ask the browser not to evict our data. */
export async function requestPersist(): Promise<boolean> {
  const s = (globalThis.navigator as Navigator | undefined)?.storage;
  if (!s?.persist) return false;
  try {
    return (await s.persisted?.()) || (await s.persist());
  } catch {
    return false;
  }
}

export async function isPersisted(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) ?? false;
  } catch {
    return false;
  }
}
