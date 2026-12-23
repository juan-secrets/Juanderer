import type { Campaign } from 'juanderer-shared';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../../auth/AuthContext';
import { getCampaign } from '../../campaigns/api';
import { playersLabel, roleLabel } from '../../campaigns/labels';
import SignInRequired from '../../components/SignInRequired';
import usePageTitle from '../../hooks/usePageTitle';
import './campaigns.css';

function CampaignView({ campaign }: { campaign: Campaign }) {
  usePageTitle(campaign.name);
  const { user } = useAuth();
  const isGm = campaign.role === 'gm';

  return (
    <main id="main" className="campaign">
      <p className="campaign__back">
        <Link to="/play">Back to your campaigns</Link>
      </p>
      <header className="campaigns__header">
        <h1 className="campaigns__title">{campaign.name}</h1>
        <p className="campaigns__lead">
          {isGm ? 'You are the Game Master of this campaign.' : 'You play in this campaign.'}
        </p>
      </header>

      <div className="campaigns__layout">
        <section className="campaign-panel" aria-labelledby="party-title">
          <h2 id="party-title" className="campaign-panel__title">
            Party
          </h2>
          <p>{playersLabel(campaign.players)}</p>
          <ul className="party">
            {campaign.members.map((member) => (
              <li key={member.userId} className="party__member">
                <span className="party__name">
                  {member.displayName}
                  {member.userId === user?.id && ' (you)'}
                </span>
                <span className={`campaign-role campaign-role--${member.role}`}>
                  {roleLabel(member.role)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}

function CampaignLoader({ id }: { id: string }) {
  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCampaign(id).then(setCampaign, (err: Error) => setError(err.message));
  }, [id]);

  if (error) {
    return (
      <main id="main" className="sign-in-required">
        <h1 className="sign-in-required__title">Campaign not found</h1>
        <p>{error}</p>
        <Link className="campaign__back-link" to="/play">
          Back to your campaigns
        </Link>
      </main>
    );
  }
  if (!campaign || campaign.id !== id) {
    return (
      <main id="main" className="campaign" aria-busy="true">
        <p role="status">Loading the campaign…</p>
      </main>
    );
  }
  return <CampaignView campaign={campaign} />;
}

// /play/<campaign id>: the party
export default function CampaignPage({ id }: { id: string }) {
  return (
    <SignInRequired reason="Sign in to open your campaign.">
      <CampaignLoader id={id} />
    </SignInRequired>
  );
}
