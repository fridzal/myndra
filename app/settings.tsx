import { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, ActivityIndicator, Switch
} from 'react-native';
import { useRouter } from 'expo-router';
import Icon from '@/components/Icon';
import { Moon, Bell, Lock, Trash2, ChevronRight, Info, FileText, Shield, LogOut } from 'lucide-react-native';
import { logout, deleteAccount } from '@/services/auth';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';
import { useThemeStore } from '@/store/themeStore';
import { useSettingsStore } from '@/store/settingsStore';

export default function SettingsScreen() {
  const router = useRouter();
  const { themeMode, setThemeMode } = useThemeStore();
  const { confettiEnabled, setConfettiEnabled } = useSettingsStore();
  const colors = useColors();
  const styles = createStyles(colors);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  async function handleDeleteAccount() {
    setShowDeleteModal(true);
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteAccount();
    } catch (e: any) {
      if (e.code === 'auth/requires-recent-login') {
        setDeleteError('Av säkerhetsskäl behöver du logga in igen innan du kan ta bort ditt konto.');
      } else {
        setDeleteError('Kunde inte ta bort kontot. Försök igen.');
      }
      setDeleting(false);
    }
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
                <Text style={styles.settingLabel}>Tema</Text>
              </View>
            </View>
          </View>
          <View style={styles.themeOptions}>
            <TouchableOpacity
              style={[styles.themeOption, themeMode === 'light' && styles.themeOptionActive]}
              onPress={() => setThemeMode('light')}
            >
              <Text style={[styles.themeOptionText, themeMode === 'light' && styles.themeOptionTextActive]}>Ljust</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.themeOption, themeMode === 'dark' && styles.themeOptionActive]}
              onPress={() => setThemeMode('dark')}
            >
              <Text style={[styles.themeOptionText, themeMode === 'dark' && styles.themeOptionTextActive]}>Mörkt</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.themeOption, themeMode === 'auto' && styles.themeOptionActive]}
              onPress={() => setThemeMode('auto')}
            >
              <Text style={[styles.themeOptionText, themeMode === 'auto' && styles.themeOptionTextActive]}>Auto</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.divider} />

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Text style={{ fontSize: 20 }}>🎉</Text>
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Konfetti</Text>
                <Text style={styles.settingDesc}>Visa konfetti när du avklarar en uppgift</Text>
              </View>
            </View>
            <Switch
              value={confettiEnabled}
              onValueChange={setConfettiEnabled}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={confettiEnabled ? colors.primary : colors.textSecondary}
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

          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/privacy' as any)}>
            <Icon icon={Shield} size={20} color={colors.primary} />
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
          <TouchableOpacity style={styles.settingRow}>
            <Icon icon={Info} size={20} color={colors.primary} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Version</Text>
            </View>
            <Text style={styles.settingDesc}>1.0.0</Text>
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/terms' as any)}>
            <Icon icon={FileText} size={20} color={colors.primary} />
            <View style={styles.settingText}>
              <Text style={styles.settingLabel}>Användarvillkor</Text>
            </View>
            <Icon icon={ChevronRight} size={14} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={styles.divider} />

          <TouchableOpacity style={styles.settingRow} onPress={() => router.push('/privacy' as any)}>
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

      {/* Ta bort konto-modal */}
      <Modal visible={showDeleteModal} transparent animationType="fade" onRequestClose={() => setShowDeleteModal(false)}>
        <TouchableOpacity style={styles.deleteModalOverlay} activeOpacity={1} onPress={() => !deleting && setShowDeleteModal(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.deleteModalContent}>
            <Icon icon={Trash2} size={32} color={colors.error} />
            <Text style={styles.deleteModalTitle}>Ta bort konto</Text>
            <Text style={styles.deleteModalText}>
              Är du säker? All din data raderas permanent och du tas bort från alla projekt. Detta kan inte ångras.
            </Text>

            {deleteError ? <Text style={styles.deleteModalError}>{deleteError}</Text> : null}

            <View style={styles.deleteModalButtons}>
              <TouchableOpacity
                style={styles.deleteModalCancel}
                onPress={() => { setShowDeleteModal(false); setDeleteError(''); }}
                disabled={deleting}
              >
                <Text style={styles.deleteModalCancelText}>Avbryt</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteModalConfirm}
                onPress={confirmDelete}
                disabled={deleting}
              >
                {deleting ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.deleteModalConfirmText}>Ta bort</Text>
                )}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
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
  themeOptions: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  themeOption: {
    flex: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  themeOptionActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  themeOptionText: {
    fontSize: 14,
    fontFamily: fonts.medium,
    color: colors.textSecondary,
  },
  themeOptionTextActive: {
    color: colors.primary,
  },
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
  deleteModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  deleteModalContent: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg + spacing.sm,
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
  },
  deleteModalTitle: {
    fontSize: 20,
    fontFamily: fonts.bold,
    color: colors.error,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  deleteModalText: {
    fontSize: 14,
    fontFamily: fonts.regular,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: spacing.md,
  },
  deleteModalError: {
    fontSize: 13,
    fontFamily: fonts.regular,
    color: colors.error,
    backgroundColor: colors.error + '15',
    padding: spacing.sm,
    borderRadius: radius.sm,
    textAlign: 'center',
    marginBottom: spacing.md,
    width: '100%',
  },
  deleteModalButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  deleteModalCancel: {
    flex: 1,
    padding: 14,
    borderRadius: radius.sm,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  deleteModalCancelText: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.textPrimary,
  },
  deleteModalConfirm: {
    flex: 1,
    padding: 14,
    borderRadius: radius.sm,
    alignItems: 'center',
    backgroundColor: colors.error,
  },
  deleteModalConfirmText: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: '#fff',
  },
});
}
