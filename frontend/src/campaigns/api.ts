import type {
  Campaign,
  CampaignList,
  CampaignSummary,
  CreateCampaignInput,
  JoinCampaignInput,
  RenameCampaignInput,
} from 'juanderer-shared';
import { api } from '../api/client';

// Calls to the campaigns service

export async function listCampaigns(): Promise<CampaignSummary[]> {
  return (await api<CampaignList>('/campaigns')).campaigns;
}

export function getCampaign(id: string): Promise<Campaign> {
  return api<Campaign>(`/campaigns/${encodeURIComponent(id)}`);
}

export function createCampaign(input: CreateCampaignInput): Promise<Campaign> {
  return api<Campaign>('/campaigns', { method: 'POST', body: input });
}

export function joinCampaign(input: JoinCampaignInput): Promise<Campaign> {
  return api<Campaign>('/campaigns/join', { method: 'POST', body: input });
}

export function renameCampaign(id: string, input: RenameCampaignInput): Promise<Campaign> {
  return api<Campaign>(`/campaigns/${id}`, { method: 'PATCH', body: input });
}

export function replaceJoinCode(id: string): Promise<Campaign> {
  return api<Campaign>(`/campaigns/${id}/join-code`, { method: 'POST' });
}

export function deleteCampaign(id: string): Promise<void> {
  return api<void>(`/campaigns/${id}`, { method: 'DELETE' });
}

// The GM removing a player, or a player leaving (their own id)
export function removeMember(campaignId: string, userId: string): Promise<void> {
  return api<void>(`/campaigns/${campaignId}/members/${userId}`, { method: 'DELETE' });
}
