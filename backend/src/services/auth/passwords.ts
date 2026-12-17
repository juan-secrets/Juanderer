import argon2 from 'argon2';

// OWASP's recommended minimum for argon2id: 19 MiB of memory, 2 passes, 1 thread.
// Slow enough to make guessing expensive, light enough for the 512 MB free server.
const OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, OPTIONS);
}

// Checked when the email matches no account, so that a wrong email takes as long as a wrong
// password: the answer time must not reveal which emails have an account
let unknownAccountHash: Promise<string> | undefined;

// hash: null when no account has this email
export async function verifyPassword(hash: string | null, password: string): Promise<boolean> {
  if (hash === null) {
    unknownAccountHash ??= hashPassword('no account has this email');
    await argon2.verify(await unknownAccountHash, password);
    return false;
  }
  return argon2.verify(hash, password);
}
