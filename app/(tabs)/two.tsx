import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Alert
} from 'react-native';
import Icon from '@/components/Icon';
import { Pencil, ChevronRight, Bell, Settings, LogOut, Lock } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { getUserProfile, logout } from '@/services/auth';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';

export default function ProfileScreen() {
  const { user, userName, setUserName } = useAuthStore();
  const router = useRouter();
  const colors = useColors();
  const [name, setName] = useState(userName);
  const [loading, setLoading] = useState(true);
  const [editingName, setEditingName] = useState(false);

  useEffect(() => {
    if (!user) return;
    getUserProfile(user.uid).then((profile) => {
      if (profile) {
        setName(profile.name || '');
      }
      setLoading(false);
    });
  }, [user]);

  function formatDisplayName(fullName: string): string {
    const parts = fullName.trim().split(/\s+/);
    if (parts.length <= 1) return fullName.trim();
    const firstName = parts[0];
    const lastNames = parts.slice(1);
    const lastInitials = lastNames.map(n => n.charAt(0).toUpperCase()).join('');
    return `${firstName} ${lastInitials}`;
  }

  async function handleSaveName() {
    if (!user) return;
    try {
      const displayName = formatDisplayName(name);
      const { doc, setDoc } = await import('firebase/firestore');
      const { db } = await import('@/services/firebase');
      await setDoc(doc(db, 'users', user.uid), { name: displayName, fullName: name.trim() }, { merge: true });
      setName(displayName);
      setUserName(displayName);
      setEditingName(false);
    } catch {
      Alert.alert('Fel', 'Kunde inte spara namnet. Försök igen.');
    }
  }

  const initials = name ? name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) : '?';
  const styles = createStyles(colors);

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={colors.primary} /></View>;
  }

  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      {/* Avatar */}
      <View style={styles.avatarSection}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>
        {editingName ? (
          <View style={styles.nameEditRow}>
            <TextInput
              style={styles.nameInput}
              value={name}
              onChangeText={setName}
              autoFocus
              onBlur={handleSaveName}
              onSubmitEditing={handleSaveName}
            />
          </View>
        ) : (
          <TouchableOpacity style={styles.nameRow} onPress={() => setEditingName(true)}>
            <Text style={styles.nameText}>{name}</Text>
            <Icon icon={Pencil} size={14} color={colors.textSecondary} />
          </TouchableOpacity>
        )}
        <Text style={styles.emailText}>{user?.email}</Text>
      </View>

      {/* Profilinställningar */}
      <Text style={styles.sectionTitle}>Profilinställningar</Text>
      <View style={styles.settingsCard}>
        <TouchableOpacity style={styles.settingsRow} onPress={() => router.push('/edit-profile' as any)}>
          <Icon icon={Pencil} size={18} color={colors.primary} />
          <Text style={styles.settingsText}>Redigera svar</Text>
          <Icon icon={ChevronRight} size={14} color={colors.textSecondary} style={styles.settingsArrow} />
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.settingsRow} onPress={() => router.push('/change-password' as any)}>
          <Icon icon={Lock} size={18} color={colors.primary} />
          <Text style={styles.settingsText}>Byt lösenord</Text>
          <Icon icon={ChevronRight} size={14} color={colors.textSecondary} style={styles.settingsArrow} />
        </TouchableOpacity>
      </View>

      {/* Inställningar */}
      <Text style={styles.sectionTitle}>Inställningar</Text>
      <View style={styles.settingsCard}>
        <TouchableOpacity style={styles.settingsRow} onPress={() => router.push('/notifications' as any)}>
          <Icon icon={Bell} size={18} color={colors.primary} />
          <Text style={styles.settingsText}>Notiser</Text>
          <Icon icon={ChevronRight} size={14} color={colors.textSecondary} style={styles.settingsArrow} />
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.settingsRow} onPress={() => router.push('/settings' as any)}>
          <Icon icon={Settings} size={18} color={colors.primary} />
          <Text style={styles.settingsText}>Inställningar</Text>
          <Icon icon={ChevronRight} size={14} color={colors.textSecondary} style={styles.settingsArrow} />
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.settingsRow} onPress={() => logout()}>
          <Icon icon={LogOut} size={18} color={colors.error} />
          <Text style={[styles.settingsText, { color: colors.error }]}>Logga ut</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
  scroll: { backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  avatarSection: { alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.xl },
  avatar: {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: { fontSize: 28, fontFamily: fonts.bold, color: colors.white },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  nameText: { fontSize: 22, fontFamily: fonts.bold, color: colors.textPrimary },
  nameEditRow: { marginBottom: spacing.xs },
  nameInput: {
    fontSize: 22, fontFamily: fonts.bold, color: colors.textPrimary,
    borderBottomWidth: 2, borderBottomColor: colors.primary,
    paddingBottom: 4, minWidth: 150, textAlign: 'center',
  },
  emailText: { ...typography.small, color: colors.textSecondary, marginTop: 4 },
  sectionTitle: { fontSize: 16, fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: spacing.sm, marginTop: spacing.lg },
  settingsCard: {
    backgroundColor: colors.white, borderRadius: radius.md,
    overflow: 'hidden', marginTop: spacing.sm,
  },
  settingsRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, gap: spacing.md },
  settingsText: { flex: 1, fontSize: 15, color: colors.textPrimary },
  settingsArrow: { marginLeft: 'auto' },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
});
}
