import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { getUserProfile, updateUserProfile } from '@/services/auth';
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
      borderWidth: 1.5, borderColor: colors.border,
      borderRadius: radius.full, paddingVertical: 6, paddingHorizontal: 14,
      backgroundColor: colors.white,
    },
    chipActive: { backgroundColor: colors.primaryLight, borderColor: colors.primary },
    chipText: { ...typography.small, color: colors.textPrimary },
    chipTextActive: { color: colors.primary, fontFamily: fonts.regular },
  });
}

export default function EditProfileScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const colors = useColors();
  const [interests, setInterests] = useState<string[]>([]);
  const [strengths, setStrengths] = useState<string[]>([]);
  const [workStyle, setWorkStyle] = useState('');
  const [preferredTasks, setPreferredTasks] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then((profile) => {
      if (profile) {
        setInterests(profile.interests || []);
        setStrengths(profile.strengths || []);
        setWorkStyle(profile.workStyle || '');
        setPreferredTasks(profile.preferredTasks || []);
      }
      setLoading(false);
    });
  }, [user]);

  function toggle(list: string[], setList: (v: string[]) => void, val: string) {
    setList(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  }

  async function handleSave() {
    if (!user) return;
    setSaving(true);
    try {
      await updateUserProfile(user.uid, { interests, strengths, workStyle, preferredTasks });
      Alert.alert('Sparat!', 'Din profil har uppdaterats.', [
        { text: 'OK', onPress: () => router.back() }
      ]);
    } catch {
      Alert.alert('Fel', 'Något gick fel. Försök igen.');
    } finally {
      setSaving(false);
    }
  }

  const styles = createStyles(colors);

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Tillbaka</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Redigera svar</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Intressen</Text>
        <ChipSelector options={INTERESTS} selected={interests} onToggle={(v) => toggle(interests, setInterests, v)} colors={colors} />

        <Text style={styles.sectionTitle}>Skolstyrkor</Text>
        <ChipSelector options={STRENGTHS} selected={strengths} onToggle={(v) => toggle(strengths, setStrengths, v)} colors={colors} />

        <Text style={styles.sectionTitle}>Arbetsstil</Text>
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

        <Text style={styles.sectionTitle}>Föredragna uppgifter</Text>
        <ChipSelector options={PREFERRED_TASKS} selected={preferredTasks} onToggle={(v) => toggle(preferredTasks, setPreferredTasks, v)} colors={colors} />

        <TouchableOpacity style={styles.saveButton} onPress={handleSave} disabled={saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Spara ändringar</Text>}
        </TouchableOpacity>
      </ScrollView>
    </View>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: { fontSize: 16, fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: spacing.sm, marginTop: spacing.lg },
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
  saveButton: {
    backgroundColor: colors.primary, padding: 14,
    borderRadius: radius.sm, alignItems: 'center', marginTop: spacing.xl,
  },
  saveButtonText: { ...typography.button, color: colors.white },
});
}
