/** The password rules, as the server states them (backend/pawnup/adapters/api/auth.py). */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

export interface PasswordChangeForm {
  current: string;
  next: string;
  confirm: string;
}

/** The first thing wrong with a password change, in plain words, or null if it may be sent. */
export function passwordChangeError({
  current,
  next,
  confirm,
}: PasswordChangeForm): string | null {
  if (!current) return "Enter your current password.";
  if (next.length < PASSWORD_MIN)
    return `The new password needs at least ${PASSWORD_MIN} characters.`;
  if (next.length > PASSWORD_MAX)
    return `The new password can have at most ${PASSWORD_MAX} characters.`;
  if (next === current)
    return "The new password is the same as the current one.";
  if (next !== confirm) return "The two new passwords do not match.";
  return null;
}
