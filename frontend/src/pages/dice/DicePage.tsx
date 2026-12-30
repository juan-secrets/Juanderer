import { useRef } from 'react';
import { useAuth } from '../../auth/AuthContext';
import SignInRequired from '../../components/SignInRequired';
import DiceTray, { type DiceTrayHandle } from '../../dice/DiceTray';
import RollHistory from '../../dice/RollHistory';
import { useRollHistory } from '../../dice/useRollHistory';
import usePageTitle from '../../hooks/usePageTitle';
import './DicePage.css';

function Dice() {
  const { user } = useAuth();
  const history = useRollHistory();
  const tray = useRef<DiceTrayHandle>(null);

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
          <DiceTray ref={tray} onRolled={history.add} chancesOpen />
        </section>
        <section className="dice-page__panel" aria-labelledby="history-title">
          <h2 id="history-title" className="dice-page__panel-title">
            Your rolls
          </h2>
          <RollHistory
            history={history}
            me={user!.id}
            onPick={(expression) => tray.current?.fill(expression)}
            empty="No rolls yet. They appear here, from every campaign."
          />
        </section>
      </div>
    </main>
  );
}

// /dice: a dice tray of your own, its chances, and your rolls from everywhere
export default function DicePage() {
  usePageTitle('Dice');
  return (
    <SignInRequired reason="Sign in to roll dice: rolls are made and kept on the server.">
      <Dice />
    </SignInRequired>
  );
}
