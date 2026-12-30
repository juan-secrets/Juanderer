import { type Campaign, formatJoinCode, RenameCampaignInput } from 'juanderer-shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ApiError } from '../../api/client';
import { useAuth } from '../../auth/AuthContext';
import {
  deleteCampaign,
  getCampaign,
  removeMember,
  renameCampaign,
  replaceJoinCode,
} from '../../campaigns/api';
import { playersLabel, roleLabel, spokenJoinCode } from '../../campaigns/labels';
import FormField from '../../components/FormField';
import SignInRequired from '../../components/SignInRequired';
import DiceTray, { type DiceTrayHandle } from '../../dice/DiceTray';
import RollHistory from '../../dice/RollHistory';
import { useRollHistory } from '../../dice/useRollHistory';
import { useForm } from '../../hooks/useForm';
import usePageTitle from '../../hooks/usePageTitle';
import './campaigns.css';

interface CampaignViewProps {
  campaign: Campaign;
  onChange: (campaign: Campaign) => void;
}

function RenameForm({ campaign, onChange }: CampaignViewProps) {
  const { formRef, fields, alert, pending, onSubmit } = useForm(
    RenameCampaignInput,
    async (input) => onChange(await renameCampaign(campaign.id, input)),
  );

  return (
    <form ref={formRef} className="campaign-form" noValidate onSubmit={onSubmit}>
      {alert && (
        <p className="campaign-alert" role="alert" tabIndex={-1}>
          {alert}
        </p>
      )}
      <FormField
        label="Name"
        name="name"
        autoComplete="off"
        defaultValue={campaign.name}
        error={fields.name}
      />
      <button
        className="campaign-button campaign-button--secondary"
        type="submit"
        aria-disabled={pending}
      >
        {pending ? 'Renaming…' : 'Rename'}
      </button>
    </form>
  );
}

// Asks for the campaign's latest rolls this often: they are not pushed live until the table exists
const ROLLS_REFRESH_MS = 5000;

// The tray and the campaign's rolls. The GM sees every roll; a player, the public ones and theirs.
function CampaignDice({ campaign, me }: { campaign: Campaign; me: string }) {
  const history = useRollHistory(campaign.id, ROLLS_REFRESH_MS);
  const tray = useRef<DiceTrayHandle>(null);
  const names = useMemo(
    () => new Map(campaign.members.map((member) => [member.userId, member.displayName])),
    [campaign.members],
  );

  return (
    <section className="campaign-panel" aria-labelledby="dice-title">
      <h2 id="dice-title" className="campaign-panel__title">
        Dice
      </h2>
      <div className="campaigns__layout">
        <DiceTray
          ref={tray}
          campaignId={campaign.id}
          isGm={campaign.role === 'gm'}
          onRolled={history.add}
        />
        <div className="campaign-dice__history">
          <h3 className="campaign-dice__title">Rolls</h3>
          <RollHistory
            history={history}
            me={me}
            names={names}
            onPick={(expression) => tray.current?.fill(expression)}
            empty="No rolls in this campaign yet."
          />
        </div>
      </div>
    </section>
  );
}

function CampaignView({ campaign, onChange }: CampaignViewProps) {
  usePageTitle(campaign.name);
  const { user } = useAuth();
  const navigate = useNavigate();
  // Announced to screen readers after each change
  const [status, setStatus] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const isGm = campaign.role === 'gm';

  // Runs an action after the person confirmed it, and says what happened or what went wrong
  async function act(question: string, work: () => Promise<string | void>) {
    if (!window.confirm(question)) return;
    setFailure(null);
    try {
      const done = await work();
      if (done) setStatus(done);
    } catch (err) {
      setFailure(err instanceof ApiError ? err.message : 'Something went wrong. Try again.');
    }
  }

  const newCode = () =>
    act(
      'Make a new code? The current one will stop working; players already in stay.',
      async () => {
        const updated = await replaceJoinCode(campaign.id);
        onChange(updated);
        return `New join code: ${spokenJoinCode(updated.joinCode!)}.`;
      },
    );

  const remove = (userId: string, name: string) =>
    act(`Remove ${name} from the campaign?`, async () => {
      await removeMember(campaign.id, userId);
      onChange(await getCampaign(campaign.id));
      return `${name} was removed from the campaign.`;
    });

  const leave = () =>
    act(`Leave “${campaign.name}”? You can come back with its code.`, async () => {
      await removeMember(campaign.id, user!.id);
      navigate('/play');
    });

  const destroy = () =>
    act(`Delete “${campaign.name}” for everyone? This cannot be undone.`, async () => {
      await deleteCampaign(campaign.id);
      navigate('/play');
    });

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

      <p className="campaign__status" role="status">
        {status}
      </p>
      {failure && (
        <p className="campaign-alert" role="alert">
          {failure}
        </p>
      )}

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
                {isGm && member.role === 'player' && (
                  <button
                    className="campaign-button campaign-button--small campaign-button--secondary"
                    type="button"
                    aria-label={`Remove ${member.displayName}`}
                    onClick={() => remove(member.userId, member.displayName)}
                  >
                    Remove
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>

        <div className="campaigns__side">
          {isGm && campaign.joinCode && (
            <section className="campaign-panel" aria-labelledby="join-code-title">
              <h2 id="join-code-title" className="campaign-panel__title">
                Join code
              </h2>
              <p className="join-code">
                <span aria-hidden="true">{formatJoinCode(campaign.joinCode)}</span>
                <span className="join-code__spoken">{spokenJoinCode(campaign.joinCode)}</span>
              </p>
              <p>Show it to your players: they type it in “Join a game”, on the web or the app.</p>
              <button
                className="campaign-button campaign-button--secondary"
                type="button"
                onClick={newCode}
              >
                Make a new code
              </button>
            </section>
          )}

          {isGm ? (
            <section className="campaign-panel" aria-labelledby="settings-title">
              <h2 id="settings-title" className="campaign-panel__title">
                Settings
              </h2>
              <RenameForm key={campaign.name} campaign={campaign} onChange={onChange} />
              <button
                className="campaign-button campaign-button--danger"
                type="button"
                onClick={destroy}
              >
                Delete the campaign
              </button>
            </section>
          ) : (
            <section className="campaign-panel" aria-labelledby="leave-title">
              <h2 id="leave-title" className="campaign-panel__title">
                Leave
              </h2>
              <p>You can come back later with the code.</p>
              <button
                className="campaign-button campaign-button--danger"
                type="button"
                onClick={leave}
              >
                Leave the campaign
              </button>
            </section>
          )}
        </div>
      </div>

      {user && <CampaignDice campaign={campaign} me={user.id} />}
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
  return <CampaignView campaign={campaign} onChange={setCampaign} />;
}

// /play/<campaign id>: the party, and for the GM the join code and the settings
export default function CampaignPage({ id }: { id: string }) {
  return (
    <SignInRequired reason="Sign in to open your campaign.">
      <CampaignLoader id={id} />
    </SignInRequired>
  );
}
