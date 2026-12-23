import { z } from 'zod';

// Campaigns: the campaigns service, reached at /api/campaigns/*. A GM creates a campaign and
// shows its join code at the table; each player types it in the app to join.

export const CampaignRole = z.enum(['gm', 'player']);
export type CampaignRole = z.infer<typeof CampaignRole>;

export const CampaignName = z
  .string()
  .trim()
  .min(1, 'Give your campaign a name.')
  .max(60, 'Use at most 60 characters.');

export const CreateCampaignInput = z.object({ name: CampaignName });
export type CreateCampaignInput = z.infer<typeof CreateCampaignInput>;

export const RenameCampaignInput = z.object({ name: CampaignName });
export type RenameCampaignInput = z.infer<typeof RenameCampaignInput>;

// Join codes use letters and digits that cannot be mistaken for one another when read from a
// screen across the table: no 0/O, 1/I/L
export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const JOIN_CODE_LENGTH = 6;

// Typed by players: case, spaces and the dash of the displayed form ("K7P-Q2M") do not matter
export const JoinCode = z
  .string()
  .transform((code) => code.toUpperCase().replace(/[\s-]/g, ''))
  .pipe(
    z
      .string()
      .min(1, 'Enter the code your GM shows.')
      .regex(
        new RegExp(`^[${JOIN_CODE_ALPHABET}]{${JOIN_CODE_LENGTH}}$`),
        'A code has 6 letters and digits, like K7P-Q2M.',
      ),
  );

export const JoinCampaignInput = z.object({ code: JoinCode });
export type JoinCampaignInput = z.input<typeof JoinCampaignInput>;

// "K7PQ2M" is shown as "K7P-Q2M": two halves are easier to read out and to type
export function formatJoinCode(code: string): string {
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}

export const CampaignMember = z.object({
  userId: z.uuid(),
  displayName: z.string(),
  role: CampaignRole,
  joinedAt: z.iso.datetime(),
});
export type CampaignMember = z.infer<typeof CampaignMember>;

// One line of GET /campaigns: the campaigns you run or play in
export const CampaignSummary = z.object({
  id: z.uuid(),
  name: z.string(),
  // Your role in it
  role: CampaignRole,
  players: z.number().int(),
  createdAt: z.iso.datetime(),
});
export type CampaignSummary = z.infer<typeof CampaignSummary>;

export const CampaignList = z.object({ campaigns: z.array(CampaignSummary) });
export type CampaignList = z.infer<typeof CampaignList>;

// GET /campaigns/:id, and the answer of every change
export const Campaign = CampaignSummary.extend({
  // Only the GM gets it: a player cannot hand it out behind the GM's back
  joinCode: z.string().nullable(),
  // The GM first, then the players in the order they joined
  members: z.array(CampaignMember),
});
export type Campaign = z.infer<typeof Campaign>;
