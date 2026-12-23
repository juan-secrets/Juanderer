import type { RedactedRoll, RollEntry, StoredRoll } from 'juanderer-shared';

export interface Viewer {
  userId: string;
  // GM of the roll's campaign
  isGm: boolean;
}

// public: everyone. private: the roller and the GM. hidden: only the GM can make one, and only
// the GM sees it. So the roller always sees their own roll.
export function canSeeRoll(roll: StoredRoll, viewer: Viewer): boolean {
  return roll.visibility === 'public' || viewer.isGm || roll.userId === viewer.userId;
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
