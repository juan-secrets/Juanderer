import HeroMap from './HeroMap';
import './HomePage.css';

const HIGHLIGHTS = [
  'Free to play, right in the browser: nothing to install',
  'Every rule from the SRD 5.2.1, explained in plain words',
  'A Game Master screen and a player screen, always in sync',
];

// `link`: where the feature can already be tried
const FEATURES: { title: string; text: string; link?: { label: string; href: string } }[] = [
  {
    title: 'Two screens, one table',
    text: 'The Game Master sees everything. Players only see what their characters see.',
  },
  {
    title: 'Fog of war and line of sight',
    text: 'Walls and doors block vision, and the map reveals itself as the party explores.',
  },
  {
    title: 'Combat without the bookkeeping',
    text: 'Initiative, hit points, conditions and effects tracked for you, and every step can be undone.',
  },
  {
    title: 'Rules at hand',
    text: 'Spells, monsters and conditions in a glossary that stays open next to the map.',
    link: { label: 'Open the glossary', href: '/glossary' },
  },
];

const STEPS = [
  { title: 'Create an account', text: 'Free for Game Masters and players alike.' },
  { title: 'Start a campaign', text: 'Draw your first map or pick an encounter.' },
  { title: 'Invite your party', text: 'Send a link: your friends join in one click.' },
  { title: 'Play', text: 'Open the player view on a second screen and roll for initiative.' },
];

// Landing page for visitors: hero, features, getting started, then a last call to action
export default function HomePage() {
  return (
    <main id="main" className="home">
      <section className="home-hero" aria-labelledby="hero-title">
        <div className="home-hero__inner">
          <div className="home-hero__text">
            <p className="home-eyebrow">Virtual tabletop for fifth edition</p>
            <h1 id="hero-title" className="home-hero__title">
              Your table, wherever your party is
            </h1>
            <ul className="home-hero__highlights">
              {HIGHLIGHTS.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <a className="home-button" href="/register">
              Create a free account
            </a>
          </div>
          <div className="home-hero__image">
            <HeroMap />
          </div>
        </div>
      </section>

      <section className="home-section" aria-labelledby="features-title">
        <div className="home-section__inner">
          <h2 id="features-title" className="home-section__title">
            Everything you need at the table
          </h2>
          <p className="home-section__lead">
            Draw the map, place the monsters and run the fight: Juanderer handles the rules so you
            can focus on the story.
          </p>
          <ul className="home-features">
            {FEATURES.map((feature) => (
              <li key={feature.title} className="home-card">
                <h3 className="home-card__title">{feature.title}</h3>
                <p>{feature.text}</p>
                {feature.link && (
                  <a className="home-card__link" href={feature.link.href}>
                    {feature.link.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="home-section home-section--alt" aria-labelledby="steps-title">
        <div className="home-section__inner">
          <h2 id="steps-title" className="home-section__title">
            Start playing in four steps
          </h2>
          <ol className="home-steps">
            {STEPS.map((step) => (
              <li key={step.title} className="home-step">
                <h3 className="home-card__title">{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="home-cta" aria-labelledby="cta-title">
        <h2 id="cta-title" className="home-cta__title">
          Ready to start your adventure?
        </h2>
        <a className="home-button" href="/register">
          Create a free account
        </a>
      </section>
    </main>
  );
}
