import { CampaignRole } from 'juanderer-shared';
import { z } from 'zod';
import { internalGet } from './internal';

// Who someone is in a campaign, for the services that store campaign data (dice, maps,
// table...). The campaigns service owns the members and answers
// GET /internal/:campaignId/members/:userId.

export const CampaignAccessAnswer = z.object({ role: CampaignRole });

// 'gm', 'player', or null when the user is not in the campaign (or it does not exist)
export type CampaignAccess = (campaignId: string, userId: string) => Promise<CampaignRole | null>;

export function createCampaignAccess(campaignsUrl: string, internalToken: string): CampaignAccess {
  const uuid = z.uuid();
  return async (campaignId, userId) => {
    // Not an id: no campaign can match, and the URL stays well formed
    if (!uuid.safeParse(campaignId).success || !uuid.safeParse(userId).success) return null;
    const answer = await internalGet(
      `${campaignsUrl}/internal/${campaignId}/members/${userId}`,
      internalToken,
      CampaignAccessAnswer,
    );
    return answer?.role ?? null;
  };
}
