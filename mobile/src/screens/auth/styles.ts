import { StyleSheet } from 'react-native';
import { colors, fonts, radius } from '../../theme';

// Sign-in and register screens: one parchment card, as on the web
export const authStyles = StyleSheet.create({
  card: {
    gap: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: colors.border,
    borderTopWidth: 4,
    borderTopColor: colors.crimson,
    borderRadius: radius.md,
    backgroundColor: colors.parchmentLight,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 44,
    color: colors.crimson,
  },
  lead: {
    fontFamily: fonts.body,
    fontSize: 17,
    color: colors.inkMuted,
  },
  // Error of the whole form, for example a wrong password
  alert: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderLeftWidth: 4,
    borderLeftColor: colors.crimson,
    borderRadius: radius.sm,
    backgroundColor: colors.parchmentDark,
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: colors.crimsonDark,
  },
  switch: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchText: {
    fontFamily: fonts.body,
    fontSize: 17,
    color: colors.ink,
  },
});
