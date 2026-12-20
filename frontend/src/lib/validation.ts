const EMAIL_REGEX = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const INVITE_REGEX = /^[A-Z0-9]{4,12}$/;

const MUSIC_HOSTS: Record<string, string> = {
  'open.spotify.com': 'Spotify',
  'spotify.link': 'Spotify',
  'music.apple.com': 'Apple Music',
  'www.youtube.com': 'YouTube',
  'youtube.com': 'YouTube',
  'youtu.be': 'YouTube',
  'music.youtube.com': 'YouTube Music',
};

export function validateEmail(email: string): string | null {
  const value = email.trim();
  if (!value) return 'Email address is required.';
  if (!EMAIL_REGEX.test(value)) return 'Enter an address like name@example.com.';
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) return 'Password is required.';
  if (password.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Z]/.test(password)) return 'Include at least one uppercase letter.';
  if (!/[0-9]/.test(password)) return 'Include at least one number.';
  return null;
}

export function validateConfirmPassword(password: string, confirm: string): string | null {
  if (!confirm) return 'Please confirm your password.';
  if (password !== confirm) return 'Passwords do not match.';
  return null;
}

export function validateBudget(raw: string): string | null {
  const num = Number(raw);
  if (!raw.trim() || Number.isNaN(num)) return 'Enter a valid gift budget.';
  if (num <= 0) return 'Budget must be greater than zero.';
  if (num > 1_000_000) return 'Budget must be 1,000,000 or less.';
  return null;
}

export function validateFutureDate(raw: string): string | null {
  if (!raw.trim()) return 'Choose an exchange date.';
  const selected = new Date(`${raw}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (Number.isNaN(selected.getTime())) return 'Choose a valid calendar date.';
  if (selected < today) return 'The exchange date cannot be in the past.';
  return null;
}

export function validateInviteCode(raw: string): string | null {
  const cleaned = raw.trim().toUpperCase().replace(/[-\s]/g, '');
  if (!cleaned) return 'Enter the invitation code.';
  if (!INVITE_REGEX.test(cleaned)) return 'Codes are 4–12 letters and numbers.';
  return null;
}

export function validateOptionalUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return 'Link must start with https:// or http://.';
    }
    return null;
  } catch {
    return 'Enter a complete link starting with https://.';
  }
}

export function validateSongUrl(raw: string): { error: string | null; provider: string } {
  const value = raw.trim();
  if (!value) return { error: 'Paste a Spotify, Apple Music, or YouTube link.', provider: '' };
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { error: 'Link must start with https://.', provider: '' };
    }
    const provider = MUSIC_HOSTS[parsed.hostname.toLowerCase()];
    if (!provider) {
      return {
        error: 'Supported providers: Spotify, Apple Music, or YouTube.',
        provider: '',
      };
    }
    return { error: null, provider };
  } catch {
    return { error: 'Enter a complete link starting with https://.', provider: '' };
  }
}
