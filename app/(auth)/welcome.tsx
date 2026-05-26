import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, Platform, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';
import GoogleLogo from '@/components/GoogleLogo';
import { useGoogleAuth } from '@/services/googleAuth';

export default function WelcomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { signIn } = useGoogleAuth();

  async function handleGoogleSignIn() {
    setGoogleLoading(true);
    try {
      const success = await signIn();
      if (!success) {
        Alert.alert('Avbrutet', 'Google-inloggningen avbröts.');
      }
    } catch (error: any) {
      console.error('Google sign-in error:', error);
      Alert.alert('Inte tillgängligt', error.message || 'Kunde inte logga in med Google.');
    } finally {
      setGoogleLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.illustration}>
        <Image source={require('@/assets/images/icon.png')} style={styles.logo} resizeMode="contain" />
      </View>
      <Text style={styles.title}>Hej!</Text>
      <Text style={styles.subtitle}>
        Välkommen till Myndra – din smarta assistent för grupparbeten.
      </Text>

      <TouchableOpacity style={styles.buttonPrimary} onPress={() => router.push('/(auth)/login' as any)}>
        <Text style={styles.buttonPrimaryText}>Logga in</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.buttonSecondary} onPress={() => router.push('/(auth)/register' as any)}>
        <Text style={styles.buttonSecondaryText}>Skapa konto</Text>
      </TouchableOpacity>

      <View style={styles.dividerRow}>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        <Text style={styles.dividerText}>eller</Text>
        <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      </View>

      <TouchableOpacity
        style={styles.googleButton}
        onPress={handleGoogleSignIn}
        disabled={googleLoading}
      >
        {googleLoading ? (
          <ActivityIndicator size="small" color={colors.textPrimary} />
        ) : (
          <>
            <GoogleLogo size={20} />
            <Text style={styles.googleButtonText}>Fortsätt med Google</Text>
          </>
        )}
      </TouchableOpacity>
    </View>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  illustration: {
    width: 120,
    height: 120,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 24,
  },
  title: {
    ...typography.title,
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.subtitle,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl + spacing.md,
  },
  buttonPrimary: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: radius.full,
    width: 220,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  buttonPrimaryText: { ...typography.button, color: colors.white },
  buttonSecondary: {
    borderWidth: 2,
    borderColor: colors.primary,
    paddingVertical: 14,
    paddingHorizontal: 48,
    borderRadius: radius.full,
    width: 220,
    alignItems: 'center',
  },
  buttonSecondaryText: { ...typography.button, color: colors.primary },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: spacing.lg,
    width: 220,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 13,
    fontFamily: fonts.regular,
    color: colors.textSecondary,
    marginHorizontal: spacing.md,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.inputBg,
    borderWidth: 1.5,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    width: 220,
    gap: spacing.md,
  },
  googleButtonText: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.textPrimary,
  },
});
}
