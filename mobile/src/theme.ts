// The web palette (frontend/src/styles/theme.css), for React Native styles
export const colors = {
  parchment: '#efe3c8',
  parchmentLight: '#f8efda',
  parchmentDark: '#e2d2ae',
  leather: '#2b1d14',
  leatherLight: '#4a3424',
  gold: '#c8973f',
  goldLight: '#e8c98a',
  crimson: '#8e1f1a',
  crimsonDark: '#6e1612',
  teal: '#2e6b55',
  ink: '#2a1e16',
  inkMuted: '#6f5a45',
  border: '#cdb58a',
} as const;

// Loaded in App.tsx. On Android a custom font has no bold variant of its own: each weight is
// a family of its own, so bold text names the bold family instead of setting fontWeight.
export const fonts = {
  display: 'GrenzeGotisch_600SemiBold',
  body: 'Alegreya_400Regular',
  bodyBold: 'Alegreya_700Bold',
} as const;

export const radius = { sm: 4, md: 8 } as const;
