import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import Button from '../components/Button';
import Screen from '../components/Screen';
import { colors, fonts } from '../theme';

// While the saved session is looked for, at launch
export function LoadingScreen() {
  return (
    <Screen>
      <ActivityIndicator size="large" color={colors.crimson} accessibilityLabel="Loading" />
    </Screen>
  );
}

// The saved session could not be checked: no network, or the server is down. The session is
// kept, so trying again later signs in without the password.
export function UnreachableScreen() {
  const { error, retry } = useAuth();

  return (
    <Screen>
      <Text style={styles.title} accessibilityRole="header">
        Cannot reach Juanderer
      </Text>
      <Text style={styles.message}>{error}</Text>
      <Button label="Try again" onPress={retry} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: fonts.display,
    fontSize: 36,
    lineHeight: 40,
    textAlign: 'center',
    color: colors.crimson,
  },
  message: {
    fontFamily: fonts.body,
    fontSize: 17,
    textAlign: 'center',
    color: colors.ink,
  },
});
