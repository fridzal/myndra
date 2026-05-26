import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, ScrollView, Platform, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { resetPassword } from '@/services/auth';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);

  async function handleSend() {
    if (!email.trim()) return;
    setLoading(true);
    try {
      await resetPassword(email.trim());
    } catch {
      // Visa alltid samma meddelande oavsett om e-posten finns
    }
    setLoading(false);
    setSent(true);
  }

  async function handleResend() {
    setLoading(true);
    try {
      await resetPassword(email.trim());
    } catch {}
    setLoading(false);
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.title}>Glömt lösenord</Text>
          <Text style={styles.subtitle}>
            Ange din e-postadress så skickar vi en länk för att återställa ditt lösenord.
          </Text>

          <Text style={styles.label}>E-post</Text>
          <TextInput
            style={styles.input}
            placeholder="din@epost.se"
            placeholderTextColor={colors.textSecondary}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            editable={!sent}
          />

          {!sent ? (
            <TouchableOpacity
              style={[styles.button, !email.trim() && styles.buttonDisabled]}
              onPress={handleSend}
              disabled={!email.trim() || loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.buttonText}>Skicka återställningslänk</Text>
              )}
            </TouchableOpacity>
          ) : (
            <View style={styles.sentContainer}>
              <View style={styles.sentBadge}>
                <Text style={styles.sentEmoji}>✉️</Text>
                <Text style={styles.sentText}>
                  Om det finns ett konto med den e-postadressen har vi skickat en återställningslänk.
                </Text>
              </View>

              <Text style={styles.helpText}>
                Inte fått mailet? Kolla din skräppost eller skicka ett nytt mail.
              </Text>

              <TouchableOpacity
                style={styles.resendButton}
                onPress={handleResend}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={colors.primary} size="small" />
                ) : (
                  <Text style={styles.resendText}>Skicka igen</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity onPress={() => router.back()} style={styles.backLink}>
            <Text style={styles.backLinkText}>← Tillbaka till inloggning</Text>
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
    title: {
      ...typography.title,
      color: colors.primary,
      marginBottom: spacing.xs,
    },
    subtitle: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      lineHeight: 20,
      marginBottom: spacing.lg,
    },
    label: {
      ...typography.small,
      color: colors.textPrimary,
      marginBottom: spacing.xs,
    },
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
    },
    buttonDisabled: {
      opacity: 0.5,
    },
    buttonText: {
      ...typography.button,
      color: colors.white,
    },
    sentContainer: {
      marginBottom: spacing.md,
    },
    sentBadge: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: colors.primaryLight,
      padding: spacing.md,
      borderRadius: radius.md,
      gap: spacing.sm,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    sentEmoji: {
      fontSize: 20,
    },
    sentText: {
      flex: 1,
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.primary,
      lineHeight: 20,
    },
    helpText: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      textAlign: 'center',
      marginBottom: spacing.sm,
    },
    resendButton: {
      alignItems: 'center',
      padding: spacing.sm,
    },
    resendText: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.primary,
    },
    backLink: {
      alignItems: 'center',
      paddingVertical: spacing.sm,
    },
    backLinkText: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.primary,
    },
  });
}
