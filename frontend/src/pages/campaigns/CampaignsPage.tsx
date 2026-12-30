import { CreateCampaignInput, type CampaignSummary } from 'juanderer-shared';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { createCampaign, listCampaigns } from '../../campaigns/api';
import { playersLabel, roleLabel } from '../../campaigns/labels';
import FormField from '../../components/FormField';
import SignInRequired from '../../components/SignInRequired';
import { useForm } from '../../hooks/useForm';
import usePageTitle from '../../hooks/usePageTitle';
import './campaigns.css';

function CampaignList() {
  const [campaigns, setCampaigns] = useState<CampaignSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listCampaigns().then(setCampaigns, (err: Error) => setError(err.message));
  }, []);

  if (error) {
    return (
      <p className="campaign-alert" role="alert">
        {error}
      </p>
    );
  }
  if (!campaigns) return <p role="status">Loading your campaigns…</p>;
  if (campaigns.length === 0) {
    return <p className="campaigns__empty">No campaign yet: start one, or join your GM’s.</p>;
  }

  return (
    <ul className="campaign-cards">
      {campaigns.map((campaign) => (
        <li key={campaign.id} className="campaign-card">
          <h3 className="campaign-card__name">
            <Link to={`/play/${campaign.id}`}>{campaign.name}</Link>
          </h3>
          <p className="campaign-card__meta">
            <span className={`campaign-role campaign-role--${campaign.role}`}>
              {roleLabel(campaign.role)}
            </span>
            <span>{playersLabel(campaign.players)}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}

function NewCampaignForm() {
  const navigate = useNavigate();
  const { formRef, fields, alert, pending, onSubmit } = useForm(
    CreateCampaignInput,
    async (input) => {
      const campaign = await createCampaign(input);
      navigate(`/play/${campaign.id}`);
    },
  );

  return (
    <form ref={formRef} className="campaign-form" noValidate onSubmit={onSubmit}>
      {alert && (
        <p className="campaign-alert" role="alert" tabIndex={-1}>
          {alert}
        </p>
      )}
      <FormField label="Name" name="name" autoComplete="off" error={fields.name} />
      <button className="campaign-button" type="submit" aria-disabled={pending}>
        {pending ? 'Creating…' : 'Create the campaign'}
      </button>
    </form>
  );
}

// /play: the campaigns you run or play in, and the ways to get a new one
export default function CampaignsPage() {
  usePageTitle('Your campaigns');

  return (
    <SignInRequired reason="Sign in to see your campaigns, start one or join your GM’s.">
      <main id="main" className="campaigns">
        <header className="campaigns__header">
          <h1 className="campaigns__title">Your campaigns</h1>
          <p className="campaigns__lead">
            Run a campaign as its Game Master, or join one with the code your GM shows at the table.
          </p>
        </header>
        <div className="campaigns__layout">
          <section className="campaigns__list" aria-labelledby="campaign-list-title">
            <h2 id="campaign-list-title" className="campaign-panel__title">
              Campaigns
            </h2>
            <CampaignList />
          </section>
          <div className="campaigns__side">
            <section className="campaign-panel" aria-labelledby="new-campaign-title">
              <h2 id="new-campaign-title" className="campaign-panel__title">
                Start a campaign
              </h2>
              <p>You will be its Game Master.</p>
              <NewCampaignForm />
            </section>
            <section className="campaign-panel" aria-labelledby="join-campaign-title">
              <h2 id="join-campaign-title" className="campaign-panel__title">
                Join a campaign
              </h2>
              <p>Your GM shows a code at the table.</p>
              <Link className="campaign-button campaign-button--secondary" to="/join">
                Enter a code
              </Link>
            </section>
          </div>
        </div>
      </main>
    </SignInRequired>
  );
}
