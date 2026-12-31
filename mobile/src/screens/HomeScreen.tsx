import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import Button from '../components/Button';
import Screen from '../components/Screen';
import { colors, fonts } from '../theme';

// First screen once signed in. The character sheet and the dice roller will start from here.
export default function HomeScreen() {
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function onSignOut() {
    setSigningOut(true);
    // Never fails: the session is forgotten on the phone even when the server cannot be told
    await signOut();
  }

  return (
    <Screen>
      <Text style={styles.title} accessibilityRole="header">
        Juanderer
      </Text>
      <Text style={styles.greeting}>Welcome, {user?.displayName}!</Text>
      <Text style={styles.lead}>Your character sheet and dice, at the table.</Text>
      <Button
        label={signingOut ? 'Signing out…' : 'Sign out'}
        busy={signingOut}
        onPress={onSignOut}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: fonts.display,
    fontSize: 48,
    lineHeight: 52,
    textAlign: 'center',
    color: colors.crimson,
  },
  greeting: {
    fontFamily: fonts.bodyBold,
    fontSize: 20,
    textAlign: 'center',
    color: colors.ink,
  },
  lead: {
    fontFamily: fonts.body,
    fontSize: 17,
    textAlign: 'center',
    color: colors.inkMuted,
  },
});
