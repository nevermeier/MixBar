// Wo läuft MixBar gerade? Auf GitHub Pages / lokal als PWA – oder als Artifact in claude.ai.
// In claude.ai gibt es `window.claude.use(name)`: darüber fragt Mixxer Claude direkt über das
// Konto des Nutzers (ohne API-Schlüssel) und eigene Rezepte werden geräteübergreifend gespeichert.

export const inClaude = () => typeof window.claude?.use === 'function';

/** Fähigkeit aus claude.ai holen – `null`, wenn sie hier nicht verfügbar ist. */
export function capability(name) {
  if (!inClaude()) return Promise.resolve(null);
  try {
    return Promise.resolve(window.claude.use(name)).catch(() => null);
  } catch {
    return Promise.resolve(null);
  }
}

/** history.* kann in eingebetteten Seiten verboten sein – dann einfach weglassen. */
export function safeHistory(fn) {
  try { fn(); return true; } catch { return false; }
}
