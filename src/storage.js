const GAMES_KEY = "humcer_games";
const EVENTS_KEY = "humcer_events";
const ADMIN_KEY = "humcer_admin";
const SESSION_KEY = "humcer_admin_session";

export function loadStoredGames(fallback) {
  try {
    const stored = JSON.parse(localStorage.getItem(GAMES_KEY));
    return Array.isArray(stored) ? stored : fallback;
  } catch {
    return fallback;
  }
}

export function saveStoredGames(games) {
  localStorage.setItem(GAMES_KEY, JSON.stringify(games));
}

export function loadEvents() {
  try {
    const stored = JSON.parse(localStorage.getItem(EVENTS_KEY));
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function saveEvents(events) {
  localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
}

export function loadAdmin() {
  try {
    return JSON.parse(localStorage.getItem(ADMIN_KEY));
  } catch {
    return null;
  }
}

export function saveAdmin(admin) {
  localStorage.setItem(ADMIN_KEY, JSON.stringify(admin));
}

export function loadSession() {
  return localStorage.getItem(SESSION_KEY) === "active";
}

export function saveSession(active) {
  if (active) localStorage.setItem(SESSION_KEY, "active");
  else localStorage.removeItem(SESSION_KEY);
}

export async function hashPassword(password) {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
