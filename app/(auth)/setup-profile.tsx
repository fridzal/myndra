import { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { updateUserProfile } from '@/services/auth';
import { useAuthStore } from '@/store/authStore';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';

const INTERESTS = ['Teknik', 'Historia', 'Naturvetenskap', 'Matematik', 'Språk', 'Konst', 'Musik', 'Sport', 'Ekonomi', 'Samhälle'];
const STRENGTHS = ['Skrivande', 'Matematik', 'Presentationer', 'Research', 'Problemlösning', 'Kreativitet', 'Kommunikation', 'Organisering'];
const WORK_STYLES = [
  { id: 'leader', label: '👑 Ledare', desc: 'Tar ansvar och koordinerar gruppen' },
  { id: 'doer', label: '⚡ Genomförare', desc: 'Fokuserar på att få saker gjorda' },
  { id: 'creative', label: '💡 Idéspruta', desc: 'Kommer med nya idéer och lösningar' },
  { id: 'analyst', label: '🔍 Analytiker', desc: 'Analyserar och kvalitetssäkrar' },
];
const PREFERRED_TASKS = ['Research', 'Skrivande', 'Design', 'Kodning', 'Presentation', 'Planering', 'Granskning', 'Kommunikation'];

const STEPS = [
  { key: 'interests', title: 'Vad är du intresserad av?', subtitle: 'Välj de ämnen som intresserar dig mest.' },
  { key: 'strengths', title: 'Vad är du bra på i skolan?', subtitle: 'Välj dina starkaste områden.' },
  { key: 'workStyle', title: 'Hur jobbar du helst?', subtitle: 'Välj den roll som passar dig bäst i en grupp.' },
  { key: 'preferredTasks', title: 'Vad gör du helst?', subtitle: 'Välj de uppgifter du föredrar i ett projekt.' },
];

function ChipSelector({ options, selected, onToggle, colors }: {
  options: string[];
  selected: string[];
  onToggle: (val: string) => void;
  colors: any;
}) {
  const styles = createChipStyles(colors);
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const active = selected.includes(opt);
        return (
          <TouchableOpacity
            key={opt}
            style={[styles.chip, active && styles.chipActive]}
            onPress={() => onToggle(opt)}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function createChipStyles(colors: any) {
  return StyleSheet.create({
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    chip: {
      borderWidth: 1.5,
      borderColor: colors.border,
      borderRadius: radius.full,
      paddingVertical: 8,
      paddingHorizontal: 16,
      backgroundColor: colors.white,
    },
    chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    chipText: { ...typography.small, color: colors.textPrimary },
    chipTextActive: { color: colors.white },
  });
}

export default function SetupProfileScreen() {
  const [step, setStep] = useState(0);
  const [interests, setInterests] = useState<string[]>([]);
  const [strengths, setStrengths] = useState<string[]>([]);
  const [workStyle, setWorkStyle] = useState('');
  const [preferredTasks, setPreferredTasks] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user } = useAuthStore();
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);

  function toggle(list: string[], setList: (v: string[]) => void, val: string) {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  }

  function handleNext() {
    setError('');
    if (step === 2 && !workStyle) {
      setError('Välj en arbetsstil för att fortsätta.');
      return;
    }
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      handleSave();
    }
  }

  async function handleSave() {
    if (!user) return;
    setLoading(true);
    try {
      await updateUserProfile(user.uid, { interests, strengths, workStyle, preferredTasks });
      router.replace('/(tabs)');
    } catch {
      setError('Något gick fel. Försök igen.');
    } finally {
      setLoading(false);
    }
  }

  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <View style={styles.outer}>
      <View style={styles.inner}>
        {/* Progressbar */}
        <View style={styles.progressContainer}>
          {STEPS.map((_, i) => (
            <View key={i} style={[styles.progressDot, i <= step && styles.progressDotActive]} />
          ))}
        </View>

      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.stepLabel}>Steg {step + 1} av {STEPS.length}</Text>
        <Text style={styles.title}>{current.title}</Text>
        <Text style={styles.subtitle}>{current.subtitle}</Text>

        {step === 0 && (
          <ChipSelector options={INTERESTS} selected={interests} onToggle={(v) => toggle(interests, setInterests, v)} colors={colors} />
        )}
        {step === 1 && (
          <ChipSelector options={STRENGTHS} selected={strengths} onToggle={(v) => toggle(strengths, setStrengths, v)} colors={colors} />
        )}
        {step === 2 && (
          <View style={styles.workStyleGrid}>
            {WORK_STYLES.map((ws) => (
              <TouchableOpacity
                key={ws.id}
                style={[styles.workStyleCard, workStyle === ws.id && styles.workStyleCardActive]}
                onPress={() => setWorkStyle(ws.id)}
              >
                <Text style={styles.workStyleLabel}>{ws.label}</Text>
                <Text style={styles.workStyleDesc}>{ws.desc}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}
        {step === 3 && (
          <ChipSelector options={PREFERRED_TASKS} selected={preferredTasks} onToggle={(v) => toggle(preferredTasks, setPreferredTasks, v)} colors={colors} />
        )}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.buttonRow}>
          {step > 0 && (
            <TouchableOpacity style={styles.backButton} onPress={() => setStep(step - 1)}>
              <Text style={styles.backButtonText}>Tillbaka</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={[styles.button, step > 0 && { flex: 1 }]} onPress={handleNext} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : (
              <Text style={styles.buttonText}>{isLast ? 'Spara profil' : 'Nästa'}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
      </View>
    </View>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
  outer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 480,
  },
  progressContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    width: '100%',
    maxWidth: 480,
  },
  progressDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.border,
  },
  progressDotActive: { backgroundColor: colors.primary },
  container: { padding: spacing.lg, paddingBottom: 48 },
  stepLabel: { ...typography.small, color: colors.textSecondary, marginBottom: spacing.xs },
  title: { ...typography.title, color: colors.primary, marginBottom: spacing.xs },
  subtitle: { ...typography.subtitle, color: colors.textSecondary, marginBottom: spacing.xl },
  workStyleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  workStyleCard: {
    width: '47%',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    backgroundColor: colors.white,
  },
  workStyleCardActive: { borderColor: colors.primary, backgroundColor: colors.primaryLight },
  workStyleLabel: { fontSize: 15, fontFamily: fonts.bold, marginBottom: 4, color: colors.textPrimary },
  workStyleDesc: { ...typography.small, color: colors.textSecondary },
  buttonRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xl },
  button: {
    backgroundColor: colors.primary,
    padding: 14,
    borderRadius: radius.sm,
    alignItems: 'center',
    flex: 1,
  },
  buttonText: { ...typography.button, color: colors.white },
  backButton: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    padding: 14,
    borderRadius: radius.sm,
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  backButtonText: { ...typography.button, color: colors.primary },
  error: {
    backgroundColor: colors.error + '15',
    borderRadius: radius.sm,
    padding: spacing.sm,
    marginTop: spacing.md,
    color: colors.error,
    ...typography.small,
    textAlign: 'center',
  },
});
}
