import type { RedactedRoll, RollEntry, StoredRoll } from 'juanderer-shared';

export interface Viewer {
  userId: string;
  // GM of the roll's campaign. Always false until the campaigns service exists.
  isGm: boolean;
}

// public: everyone. private: the roller and the GM. hidden: the GM only, so a player's hidden
// roll stays secret even from that player (a blind roll).
export function canSeeRoll(roll: StoredRoll, viewer: Viewer): boolean {
  if (roll.visibility === 'public') return true;
  if (viewer.isGm) return true;
  return roll.visibility === 'private' && roll.userId === viewer.userId;
}

// What the viewer gets: the whole roll, or only the fact that it happened
export function shownTo(roll: StoredRoll, viewer: Viewer): RollEntry {
  if (canSeeRoll(roll, viewer)) return roll;
  return {
    shown: false,
    id: roll.id,
    userId: roll.userId,
    campaignId: roll.campaignId,
    visibility: roll.visibility as RedactedRoll['visibility'],
    createdAt: roll.createdAt,
  };
}
