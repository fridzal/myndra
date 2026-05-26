import { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, KeyboardAvoidingView, ScrollView, Platform, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { changePassword } from '@/services/auth';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';

export default function ChangePasswordScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleChange() {
    setError('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('Fyll i alla fält.');
      return;
    }
    if (newPassword.length < 6) {
      setError('Nya lösenordet måste vara minst 6 tecken.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Lösenorden matchar inte.');
      return;
    }
    if (currentPassword === newPassword) {
      setError('Nya lösenordet måste vara annorlunda.');
      return;
    }

    setLoading(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess(true);
    } catch (e: any) {
      if (e.code === 'auth/wrong-password' || e.code === 'auth/invalid-credential') {
        setError('Nuvarande lösenord är fel.');
      } else if (e.code === 'auth/weak-password') {
        setError('Nya lösenordet är för svagt. Minst 6 tecken.');
      } else {
        setError('Kunde inte byta lösenord. Försök igen.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backButtonText}>← Tillbaka</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Byt lösenord</Text>
          <View style={{ width: 80 }} />
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {success ? (
            <View style={styles.successCard}>
              <Text style={styles.successEmoji}>✓</Text>
              <Text style={styles.successTitle}>Lösenord ändrat!</Text>
              <Text style={styles.successText}>Ditt lösenord har uppdaterats.</Text>
              <TouchableOpacity style={styles.doneButton} onPress={() => router.back()}>
                <Text style={styles.doneButtonText}>Klar</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>Nuvarande lösenord</Text>
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={colors.textSecondary}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
              />

              <Text style={styles.label}>Nytt lösenord</Text>
              <TextInput
                style={styles.input}
                placeholder="Minst 6 tecken"
                placeholderTextColor={colors.textSecondary}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
              />

              <Text style={styles.label}>Bekräfta nytt lösenord</Text>
              <TextInput
                style={styles.input}
                placeholder="Skriv igen"
                placeholderTextColor={colors.textSecondary}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
              />

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <TouchableOpacity style={styles.button} onPress={handleChange} disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.buttonText}>Byt lösenord</Text>
                )}
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.md,
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: { width: 80 },
    backButtonText: { fontSize: 16, fontFamily: fonts.regular, color: colors.primary },
    headerTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.textPrimary },
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingBottom: 48 },
    form: {},
    label: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
      marginBottom: spacing.xs,
      marginTop: spacing.md,
    },
    input: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.sm,
      padding: spacing.md,
      fontSize: 15,
      fontFamily: fonts.regular,
      backgroundColor: colors.inputBg,
      color: colors.textPrimary,
    },
    error: {
      backgroundColor: colors.error + '15',
      borderRadius: radius.sm,
      padding: spacing.sm,
      marginTop: spacing.md,
      color: colors.error,
      fontSize: 13,
      fontFamily: fonts.regular,
      textAlign: 'center',
      borderWidth: 1,
      borderColor: colors.error,
      overflow: 'hidden',
    },
    button: {
      backgroundColor: colors.primary,
      padding: 14,
      borderRadius: radius.sm,
      alignItems: 'center',
      marginTop: spacing.lg,
    },
    buttonText: { ...typography.button, color: colors.white },
    successCard: {
      alignItems: 'center',
      paddingVertical: spacing.xl * 2,
    },
    successEmoji: {
      fontSize: 48,
      color: colors.primary,
      fontWeight: 'bold',
      marginBottom: spacing.md,
    },
    successTitle: {
      fontSize: 20,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    successText: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      marginBottom: spacing.lg,
    },
    doneButton: {
      backgroundColor: colors.primary,
      paddingVertical: 14,
      paddingHorizontal: 48,
      borderRadius: radius.sm,
    },
    doneButtonText: { ...typography.button, color: colors.white },
  });
}
