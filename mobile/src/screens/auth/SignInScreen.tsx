import { LoginInput } from 'juanderer-shared';
import { Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import Button from '../../components/Button';
import FormField from '../../components/FormField';
import Screen from '../../components/Screen';
import { authStyles as styles } from './styles';
import { useAuthForm } from './useAuthForm';

interface SignInScreenProps {
  onRegister: () => void;
}

// Sign-in form. Once signed in, App shows the home screen instead.
export default function SignInScreen({ onRegister }: SignInScreenProps) {
  const { signIn } = useAuth();
  const form = useAuthForm(['email', 'password'], LoginInput, signIn);

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          Sign in
        </Text>
        <Text style={styles.lead}>Welcome back! Your table is waiting.</Text>
        {form.alert && <Text style={styles.alert}>{form.alert}</Text>}
        <FormField
          label="Email"
          {...form.field('email')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
        />
        <FormField
          label="Password"
          {...form.field('password')}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
        />
        <Button
          label={form.pending ? 'Signing in…' : 'Sign in'}
          busy={form.pending}
          onPress={form.onSubmit}
        />
      </View>
      <View style={styles.switch}>
        <Text style={styles.switchText}>New to Juanderer?</Text>
        <Button variant="link" label="Create an account" onPress={onRegister} />
      </View>
    </Screen>
  );
}
