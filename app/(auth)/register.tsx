import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, ScrollView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { register } from '@/services/auth';
import { useColors, spacing, radius, typography } from '@/constants/theme';

export default function RegisterScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);

  function getDisplayName() {
    const first = firstName.trim();
    const last = lastName.trim();
    if (!last) return first;
    // Ta första bokstaven i varje efternamn (t.ex. "Lundberg Svensson Mörk" → "LSM")
    const lastInitials = last.split(/\s+/).map(n => n.charAt(0).toUpperCase()).join('');
    return `${first} ${lastInitials}`;
  }

  async function handleRegister() {
    setError('');
    if (!firstName.trim() || !lastName.trim() || !email || !password) {
      setError('Fyll i alla fält.');
      return;
    }
    setLoading(true);
    try {
      const displayName = getDisplayName();
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      await register(email, password, displayName, fullName);
    } catch (e: any) {
      if (e.code === 'auth/email-already-in-use') {
        setError('Ett konto med den här e-postadressen finns redan. Logga in istället.');
      } else if (e.code === 'auth/weak-password') {
        setError('Lösenordet måste vara minst 6 tecken.');
      } else if (e.code === 'auth/invalid-email') {
        setError('Ogiltig e-postadress.');
      } else {
        setError('Något gick fel. Försök igen.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>Skapa konto</Text>
          <Text style={styles.subtitle}>Kom igång med Myndra</Text>
          <Text style={styles.label}>Förnamn</Text>
          <TextInput
            style={styles.input}
            placeholder="Förnamn"
            placeholderTextColor={colors.textSecondary}
            value={firstName}
            onChangeText={setFirstName}
          />
          <Text style={styles.label}>Efternamn</Text>
          <TextInput
            style={styles.input}
            placeholder="Efternamn"
            placeholderTextColor={colors.textSecondary}
            value={lastName}
            onChangeText={setLastName}
          />
          <Text style={styles.label}>E-post</Text>
          <TextInput
            style={styles.input}
            placeholder="din@epost.se"
            placeholderTextColor={colors.textSecondary}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
          <Text style={styles.label}>Lösenord</Text>
          <TextInput
            style={styles.input}
            placeholder="••••••••"
            placeholderTextColor={colors.textSecondary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <TouchableOpacity style={styles.button} onPress={handleRegister} disabled={loading}>
            <Text style={styles.buttonText}>{loading ? 'Skapar konto...' : 'Registrera'}</Text>
          </TouchableOpacity>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity onPress={() => router.push('/(auth)/login' as any)}>
            <Text style={styles.link}>Har du redan ett konto? Logga in</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    padding: spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg + spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  title: { ...typography.title, color: colors.primary, marginBottom: spacing.xs },
  subtitle: { ...typography.subtitle, color: colors.textSecondary, marginBottom: spacing.lg },
  label: { ...typography.small, color: colors.textPrimary, marginBottom: spacing.xs },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...typography.body,
    backgroundColor: colors.inputBg,
    color: colors.textPrimary,
  },
  button: {
    backgroundColor: colors.primary,
    padding: 14,
    borderRadius: radius.sm,
    alignItems: 'center',
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  buttonText: { ...typography.button, color: colors.white },
  link: { textAlign: 'center', color: colors.secondary, ...typography.small },
  error: {
    backgroundColor: colors.error + '15',
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    color: colors.error,
    ...typography.small,
    textAlign: 'center',
  },
});
}
