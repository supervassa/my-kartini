// Aturan password. Sama dengan src/utils/password.js (ubah keduanya bersamaan).

export const MIN_PASSWORD = 8;

export function passwordMemenuhi(password: string): boolean {
  return (
    password.length >= MIN_PASSWORD &&
    /[a-z]/.test(password) &&
    /[A-Z]/.test(password) &&
    /[0-9]/.test(password)
  );
}
