import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts, radius } from '../theme';

interface ButtonProps {
  label: string;
  onPress: () => void;
  // solid: the main action of the screen. link: a lighter action, such as going to another form
  variant?: 'solid' | 'link';
  // The request it started is still running: pressing again does nothing
  busy?: boolean;
}

export default function Button({ label, onPress, variant = 'solid', busy = false }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole={variant === 'link' ? 'link' : 'button'}
      accessibilityState={{ busy }}
      onPress={busy ? undefined : onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'solid' && styles.solid,
        variant === 'solid' && (pressed || busy) && styles.solidPressed,
      ]}
    >
      <Text style={variant === 'solid' ? styles.solidLabel : styles.linkLabel}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 48 by 48 at least: the touch target Android recommends
  base: {
    minHeight: 48,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  solid: {
    borderRadius: radius.sm,
    backgroundColor: colors.crimson,
  },
  solidPressed: {
    backgroundColor: colors.crimsonDark,
  },
  solidLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: colors.parchmentLight,
  },
  linkLabel: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: colors.crimson,
    textDecorationLine: 'underline',
  },
});
