import SignInRequired from '../../components/SignInRequired';
import DiceTray from '../../dice/DiceTray';
import usePageTitle from '../../hooks/usePageTitle';
import './DicePage.css';

function Dice() {
  return (
    <main id="main" className="dice-page">
      <header className="dice-page__header">
        <h1 className="dice-page__title">Dice</h1>
        <p className="dice-page__lead">
          Roll for yourself and see what to expect. To roll for your party, open your campaign from
          Play.
        </p>
      </header>
      <div className="dice-page__layout">
        <section className="dice-page__panel" aria-labelledby="tray-title">
          <h2 id="tray-title" className="dice-page__panel-title">
            Roll
          </h2>
          <DiceTray chancesOpen />
        </section>
      </div>
    </main>
  );
}

// /dice: a dice tray of your own and its chances
export default function DicePage() {
  usePageTitle('Dice');
  return (
    <SignInRequired reason="Sign in to roll dice: rolls are made and kept on the server.">
      <Dice />
    </SignInRequired>
  );
}
