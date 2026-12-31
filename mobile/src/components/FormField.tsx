import type { ComponentRef, Ref } from 'react';
import { StyleSheet, Text, TextInput, type TextInputProps, View } from 'react-native';
import { colors, fonts, radius } from '../theme';

interface FormFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  // Help shown under the label, for example the password rules
  hint?: string;
  error?: string;
  inputRef?: Ref<ComponentRef<typeof TextInput>>;
}

// Labelled input. Screen readers read its label, then its hint and error, on focus.
export default function FormField({ label, hint, error, inputRef, ...input }: FormFieldProps) {
  const description = [hint, error].filter(Boolean).join(' ');

  return (
    <View style={styles.field}>
      <Text style={styles.label} importantForAccessibility="no">
        {label}
      </Text>
      {hint && (
        <Text style={styles.hint} importantForAccessibility="no">
          {hint}
        </Text>
      )}
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        accessibilityHint={description || undefined}
        placeholderTextColor={colors.inkMuted}
        style={[styles.input, error ? styles.inputInvalid : null]}
        {...input}
      />
      {error && (
        <Text style={styles.error} importantForAccessibility="no">
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 4,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 17,
    color: colors.ink,
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.inkMuted,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: colors.inkMuted,
    borderRadius: radius.sm,
    backgroundColor: colors.parchmentLight,
    fontFamily: fonts.body,
    fontSize: 17,
    color: colors.ink,
  },
  // Thicker border on top of the message: the error is never shown by colour alone
  inputInvalid: {
    borderWidth: 2,
    borderColor: colors.crimson,
  },
  error: {
    fontFamily: fonts.bodyBold,
    fontSize: 16,
    color: colors.crimson,
  },
});
