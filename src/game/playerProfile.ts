export const DEFAULT_PLAYER_NAME = 'Aarav';
export const PLAYER_NAME_STORAGE_KEY = 'sunset_vice_player_name';
export const PLAYER_NAME_MAX_LENGTH = 20;

/**
 * Cleans user-entered player names into a safe, concise display string.
 * Removes control characters, collapses repeated spaces, and caps length.
 */
export function sanitizePlayerName(raw: string): string {
  const cleaned = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, PLAYER_NAME_MAX_LENGTH);
  return cleaned.length > 0 ? cleaned : DEFAULT_PLAYER_NAME;
}

/**
 * Validates raw input when the user submits the player name form.
 * Returns an inline error message if empty, otherwise null.
 */
export function validatePlayerNameInput(raw: string): string | null {
  const stripped = raw
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (stripped.length === 0) {
    return 'Please enter your name before starting.';
  }
  return null;
}

/**
 * Replaces the {PLAYER} dialogue token with the active player name.
 */
export function formatPlayerDialogue(text: string, playerName: string): string {
  const safeName = sanitizePlayerName(playerName);
  return text.replace(/\{PLAYER\}/g, safeName);
}

export function loadSavedPlayerName(): string {
  if (typeof window === 'undefined') return '';
  try {
    const raw = window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (!raw) return '';
    return raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim().slice(0, PLAYER_NAME_MAX_LENGTH);
  } catch {
    return '';
  }
}

export function savePlayerName(raw: string): string {
  const safe = sanitizePlayerName(raw);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, safe);
    } catch {
      // Ignore storage restrictions
    }
  }
  return safe;
}
