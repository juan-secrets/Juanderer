import { Alegreya_400Regular } from '@expo-google-fonts/alegreya/400Regular';
import { Alegreya_700Bold } from '@expo-google-fonts/alegreya/700Bold';
import { GrenzeGotisch_600SemiBold } from '@expo-google-fonts/grenze-gotisch/600SemiBold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from './auth/AuthContext';
import AuthProvider from './auth/AuthProvider';
import HomeScreen from './screens/HomeScreen';
import RegisterScreen from './screens/auth/RegisterScreen';
import SignInScreen from './screens/auth/SignInScreen';
import { LoadingScreen, UnreachableScreen } from './screens/StatusScreens';

export default function App() {
  // The web's fonts (see theme.ts). If they fail to load, the app goes on with the system font.
  const [fontsLoaded, fontsError] = useFonts({
    GrenzeGotisch_600SemiBold,
    Alegreya_400Regular,
    Alegreya_700Bold,
  });

  return (
    <SafeAreaProvider>
      <AuthProvider>{fontsLoaded || fontsError ? <CurrentScreen /> : null}</AuthProvider>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

// Signed-out visitors see the sign-in and register forms, signed-in ones the home screen
function CurrentScreen() {
  const { status, user } = useAuth();
  const [form, setForm] = useState<'sign-in' | 'register'>('sign-in');

  if (status === 'loading') return <LoadingScreen />;
  if (status === 'unreachable') return <UnreachableScreen />;
  if (user) return <HomeScreen />;
  return form === 'sign-in' ? (
    <SignInScreen onRegister={() => setForm('register')} />
  ) : (
    <RegisterScreen onSignIn={() => setForm('sign-in')} />
  );
}
