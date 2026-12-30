import type { RollEntry, StoredRoll } from 'juanderer-shared';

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

// Whether the viewer may even learn that the roll happened. A hidden roll never reaches the
// players, not even without its result (subject, block 03). listRolls applies the same rule in
// its query, so that pages stay full and nextBefore is never a hidden roll's id.
export function canKnowOf(roll: StoredRoll, viewer: Viewer): boolean {
  return roll.visibility !== 'hidden' || canSeeRoll(roll, viewer);
}

// What the viewer gets of a roll they may know of: the whole roll, or only the fact that it
// happened. Call canKnowOf first: a hidden roll the viewer may not see throws.
export function shownTo(roll: StoredRoll, viewer: Viewer): RollEntry {
  if (canSeeRoll(roll, viewer)) return roll;
  if (roll.visibility !== 'private') {
    throw new Error(`Roll ${roll.id} is ${roll.visibility}: it must not reach this viewer.`);
  }
  return {
    shown: false,
    id: roll.id,
    userId: roll.userId,
    campaignId: roll.campaignId,
    visibility: roll.visibility,
    createdAt: roll.createdAt,
  };
}
