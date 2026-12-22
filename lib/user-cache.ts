import type { User } from "./types";

/**
 * Remembers who a session belongs to for a few seconds so every page click does not have to
 * re-read the Users sheet. Role or status changes show up within TTL (and at once on this server).
 * Only active users are cached: an unknown or disabled user is looked up again every time.
 */
const TTL_MS = 8_000;
const cache = new Map<string, { user: User; ph: string; at: number }>();

export function getCachedUser(id: string): { user: User; ph: string } | undefined {
  const hit = cache.get(id);
  return hit && Date.now() - hit.at < TTL_MS ? { user: hit.user, ph: hit.ph } : undefined;
}

/** `ph` is the fingerprint of the user's current password hash. */
export function setCachedUser(id: string, user: User, ph: string) {
  if (cache.size > 200) cache.clear();
  cache.set(id, { user, ph, at: Date.now() });
}

export function clearUserCache() {
  cache.clear();
}
