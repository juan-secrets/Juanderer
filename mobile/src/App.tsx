import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from './theme';

export default function App() {
  return (
    <View style={styles.screen}>
      <Text style={styles.title} accessibilityRole="header">
        Juanderer
      </Text>
      <Text style={styles.subtitle}>Your character sheet and dice, at the table.</Text>
      <StatusBar style="dark" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: colors.parchment,
  },
  title: {
    fontSize: 40,
    fontWeight: '600',
    color: colors.ink,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 17,
    textAlign: 'center',
    color: colors.inkMuted,
  },
});
