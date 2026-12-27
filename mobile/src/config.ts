import Constants from 'expo-constants';

// Address of the gateway. EXPO_PUBLIC_API_URL wins when it is set: in a build, or when the phone
// cannot reach the computer directly (npm run mobile -- --tunnel). Otherwise, in development, the
// gateway runs on the computer that serves the app, on port 3000.
function developmentApiUrl(): string {
  const host = Constants.expoConfig?.hostUri?.split(':')[0] ?? 'localhost';
  return `http://${host}:3000`;
}

export const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? developmentApiUrl();
