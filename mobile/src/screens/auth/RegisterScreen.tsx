import { RegisterInput } from 'juanderer-shared';
import { Text, View } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import Button from '../../components/Button';
import FormField from '../../components/FormField';
import Screen from '../../components/Screen';
import { authStyles as styles } from './styles';
import { useAuthForm } from './useAuthForm';

interface RegisterScreenProps {
  onSignIn: () => void;
}

// Account creation. The new account is signed in straight away.
export default function RegisterScreen({ onSignIn }: RegisterScreenProps) {
  const { register } = useAuth();
  const form = useAuthForm(['displayName', 'email', 'password'], RegisterInput, register);

  return (
    <Screen>
      <View style={styles.card}>
        <Text style={styles.title} accessibilityRole="header">
          Create an account
        </Text>
        <Text style={styles.lead}>Free for Game Masters and players alike.</Text>
        {form.alert && <Text style={styles.alert}>{form.alert}</Text>}
        <FormField
          label="Name"
          hint="Shown to the other players at your table."
          {...form.field('displayName')}
          maxLength={40}
          autoCapitalize="words"
          autoComplete="nickname"
          textContentType="nickname"
        />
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
          hint="At least 8 characters."
          {...form.field('password')}
          secureTextEntry
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <Button
          label={form.pending ? 'Creating your account…' : 'Create my account'}
          busy={form.pending}
          onPress={form.onSubmit}
        />
      </View>
      <View style={styles.switch}>
        <Text style={styles.switchText}>Already have an account?</Text>
        <Button variant="link" label="Sign in" onPress={onSignIn} />
      </View>
    </Screen>
  );
}
