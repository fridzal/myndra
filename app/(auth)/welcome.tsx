import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { useColors, spacing, radius, typography } from '@/constants/theme';

export default function WelcomeScreen() {
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);

  return (
    <View style={styles.container}>
      <View style={styles.illustration}>
        <Text style={styles.emoji}>🎓</Text>
      </View>
      <Text style={styles.title}>Hej!</Text>
      <Text style={styles.subtitle}>
        Välkommen till GroupAI – din smarta assistent för grupparbeten.
      </Text>
      <TouchableOpacity style={styles.buttonPrimary} onPress={() => router.push('/(auth)/login' as any)}>
        <Text style={styles.buttonPrimaryText}>Logga in</Text>
      </TouchableOpacity>
      <TouchableOpacity style={styles.buttonSecondary} onPress={() => router.push('/(auth)/register' as any)}>
        <Text style={styles.buttonSecondaryText}>Skapa konto</Text>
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
    width: 160,
    height: 160,
    backgroundColor: colors.white,
    borderRadius: 80,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xl,
  },
  emoji: { fontSize: 72 },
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
});
}
