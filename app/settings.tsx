import { useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import Icon from '@/components/Icon';
import { Moon, Bell, Lock, Trash2, ChevronRight, Info, FileText, Shield, LogOut } from 'lucide-react-native';
import { logout } from '@/services/auth';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';
import { useThemeStore } from '@/store/themeStore';

export default function SettingsScreen() {
  const router = useRouter();
  const { isDarkMode, setDarkMode, loadTheme } = useThemeStore();
  const colors = useColors();
  const styles = createStyles(colors);

  useEffect(() => {
    loadTheme();
  }, []);

  function handleDeleteAccount() {
    Alert.alert(
      'Ta bort konto',
      'Är du säker på att du vill ta bort ditt konto? Detta kan inte ångras.',
      [
        { text: 'Avbryt', style: 'cancel' },
        { text: 'Ta bort', style: 'destructive', onPress: () => {
          // TODO: Implementera borttagning av konto
          Alert.alert('Inte implementerat', 'Kontoborttagning kommer snart.');
        }}
      ]
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backButtonText}>← Tillbaka</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Inställningar</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Utseende */}
        <Text style={styles.sectionTitle}>Utseende</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Icon icon={Moon} size={20} color={colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Mörkt läge</Text>
                <Text style={styles.settingDesc}>Använd mörkt tema i appen</Text>
              </View>
            </View>
            <Switch
              value={isDarkMode}
              onValueChange={setDarkMode}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={isDarkMode ? colors.primary : colors.textSecondary}
            />
          </View>
        </View>

        {/* Konto */}
        <Text style={styles.sectionTitle}>Konto</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/notifications' as any)}>
            <Icon icon={Bell} size={18} color={colors.primary} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Notiser</Text>
            </View>
            <Icon icon={ChevronRight} size={14} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => Alert.alert('Kommer snart', 'Sekretessinställningar kommer snart.')}>
            <Icon icon={Lock} size={20} color={colors.primary} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Sekretess</Text>
            </View>
            <Icon icon={ChevronRight} size={14} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.settingRow} onPress={handleDeleteAccount}>
            <Icon icon={Trash2} size={20} color={colors.error} />
            <View style={styles.settingText}>
              <Text style={[styles.settingLabel, { color: colors.error }]}>Ta bort konto</Text>
            </View>
            <Icon icon={ChevronRight} size={14} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Om */}
        <Text style={styles.sectionTitle}>Om</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.settingRow} onPress={() => Alert.alert('Version', 'GroupAI v1.0.0')}>
            <Icon icon={Info} size={20} color={colors.primary} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Version</Text>
            </View>
            <Text style={styles.settingDesc}>1.0.0</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => Alert.alert('Kommer snart', 'Användarvillkor kommer snart.')}>
            <Icon icon={FileText} size={20} color={colors.primary} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Användarvillkor</Text>
            </View>
            <Icon icon={ChevronRight} size={14} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => Alert.alert('Kommer snart', 'Integritetspolicy kommer snart.')}>
            <Icon icon={Shield} size={20} color={colors.primary} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Integritetspolicy</Text>
            </View>
            <Icon icon={ChevronRight} size={14} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Logga ut */}
        <TouchableOpacity style={styles.logoutButton} onPress={() => logout()}>
          <Icon icon={LogOut} size={20} color={colors.error} />
          <Text style={styles.logoutButtonText}>Logga ut</Text>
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
  sectionTitle: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    marginTop: spacing.lg,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.md,
    minHeight: 56,
  },
  settingInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: spacing.md,
  },
  settingText: { flex: 1 },
  settingLabel: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.textPrimary,
  },
  settingDesc: {
    ...typography.small,
    color: colors.textSecondary,
    marginTop: 2,
  },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: radius.md,
    marginTop: spacing.xl,
    borderWidth: 1.5,
    borderColor: colors.error,
  },
  logoutButtonText: {
    fontSize: 16,
    fontFamily: fonts.medium,
    color: colors.error,
  },
});
}
