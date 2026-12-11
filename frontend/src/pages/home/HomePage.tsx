import HeroMap from './HeroMap';
import './HomePage.css';

const HIGHLIGHTS = [
  'Free to play, right in the browser: nothing to install',
  'Every rule from the SRD 5.2.1, explained in plain words',
  'A Game Master screen and a player screen, always in sync',
];

// Landing page for visitors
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
    </main>
  );
}
