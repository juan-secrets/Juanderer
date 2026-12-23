import { z } from 'zod';
import { internalGet } from './internal';

// Display names of accounts, for services that only know user ids (the gateway gives them the
// id alone). The auth service owns the names and answers GET /internal/users?ids=...

export const UserNames = z.object({
  users: z.array(z.object({ id: z.uuid(), displayName: z.string() })),
});
export type UserNames = z.infer<typeof UserNames>;

// Most ids asked in one call: a campaign's members fit many times over
export const MAX_USER_IDS = 100;

// id → display name. Ids without an account (deleted) are missing from the map.
export type UserDirectory = (ids: string[]) => Promise<Map<string, string>>;

export function createUserDirectory(authUrl: string, internalToken: string): UserDirectory {
  return async (ids) => {
    const unique = [...new Set(ids)];
    const names = new Map<string, string>();
    for (let i = 0; i < unique.length; i += MAX_USER_IDS) {
      const batch = unique.slice(i, i + MAX_USER_IDS).join(',');
      const answer = await internalGet(
        `${authUrl}/internal/users?ids=${batch}`,
        internalToken,
        UserNames,
      );
      for (const user of answer?.users ?? []) names.set(user.id, user.displayName);
    }
    return names;
  };
}
