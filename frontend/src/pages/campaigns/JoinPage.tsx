import { JoinCampaignInput } from 'juanderer-shared';
import { Link, useNavigate } from 'react-router';
import { joinCampaign } from '../../campaigns/api';
import FormField from '../../components/FormField';
import SignInRequired from '../../components/SignInRequired';
import { useForm } from '../../hooks/useForm';
import usePageTitle from '../../hooks/usePageTitle';
import './campaigns.css';

function JoinForm() {
  const navigate = useNavigate();
  const { formRef, fields, alert, pending, onSubmit } = useForm(
    JoinCampaignInput,
    async (input) => {
      const campaign = await joinCampaign(input);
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
      <FormField
        label="Code"
        name="code"
        hint="6 letters and digits, like K7P-Q2M"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        className="form-field__input join-page__input"
        error={fields.code}
      />
      <button className="campaign-button" type="submit" aria-disabled={pending}>
        {pending ? 'Joining…' : 'Join the campaign'}
      </button>
    </form>
  );
}

// /join: a player types the code their GM shows at the table
export default function JoinPage() {
  usePageTitle('Join a campaign');

  return (
    <SignInRequired reason="Sign in to join your GM’s campaign.">
      <main id="main" className="join-page">
        <section className="join-page__card" aria-labelledby="join-title">
          <h1 id="join-title" className="campaigns__title">
            Join a campaign
          </h1>
          <p className="campaigns__lead">Type the code your Game Master shows at the table.</p>
          <JoinForm />
          <p>
            <Link className="campaign__back-link" to="/play">
              Back to your campaigns
            </Link>
          </p>
        </section>
      </main>
    </SignInRequired>
  );
}
