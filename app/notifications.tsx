import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Switch, ActivityIndicator, Alert
} from 'react-native';
import { useRouter } from 'expo-router';
import Icon from '@/components/Icon';
import { Bell, Clock, CheckSquare, MessageCircle, Folder, FolderOpen } from 'lucide-react-native';
import { useAuthStore } from '@/store/authStore';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';
import { doc, getDoc, setDoc, collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/services/firebase';

type NotificationSettings = {
  allEnabled: boolean;
  deadlineReminders: boolean;
  taskNotifications: boolean;
  chatNotifications: boolean;
  memberJoinedNotifications: boolean;
  taskCompletedNotifications: boolean;
  disabledProjects: string[];
};

type Project = {
  id: string;
  title: string;
};

export default function NotificationsScreen() {
  const { user } = useAuthStore();
  const router = useRouter();
  const colors = useColors();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<NotificationSettings>({
    allEnabled: true,
    deadlineReminders: true,
    taskNotifications: true,
    chatNotifications: true,
    memberJoinedNotifications: true,
    taskCompletedNotifications: true,
    disabledProjects: [],
  });
  const [projects, setProjects] = useState<Project[]>([]);

  useEffect(() => {
    loadSettings();
    loadProjects();
  }, [user]);

  async function loadSettings() {
    if (!user) return;
    try {
      const docRef = doc(db, 'users', user.uid, 'settings', 'notifications');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        setSettings({ ...settings, ...docSnap.data() });
      }
    } catch (error) {
      console.error('Error loading notification settings:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadProjects() {
    if (!user) return;
    try {
      const q = query(
        collection(db, 'projects'),
        where('members', 'array-contains', user.uid)
      );
      const snapshot = await getDocs(q);
      const projectList: Project[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        if (data.deleted) return;
        projectList.push({
          id: doc.id,
          title: data.title,
        });
      });
      setProjects(projectList);
    } catch (error) {
      console.error('Error loading projects:', error);
    }
  }

  async function saveSettings(newSettings: NotificationSettings) {
    if (!user) return;
    setSaving(true);
    try {
      const docRef = doc(db, 'users', user.uid, 'settings', 'notifications');
      await setDoc(docRef, newSettings);
      setSettings(newSettings);
    } catch (error) {
      Alert.alert('Fel', 'Kunde inte spara inställningar. Försök igen.');
      console.error('Error saving settings:', error);
    } finally {
      setSaving(false);
    }
  }

  function toggleSetting(key: keyof NotificationSettings) {
    const newSettings = { ...settings, [key]: !settings[key] };
    saveSettings(newSettings);
  }

  function toggleProjectNotifications(projectId: string) {
    const disabledProjects = settings.disabledProjects.includes(projectId)
      ? settings.disabledProjects.filter(id => id !== projectId)
      : [...settings.disabledProjects, projectId];
    
    const newSettings = { ...settings, disabledProjects };
    saveSettings(newSettings);
  }

  function isProjectEnabled(projectId: string) {
    return !settings.disabledProjects.includes(projectId);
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
        <Text style={styles.headerTitle}>Notiser</Text>
        <View style={{ width: 80 }} />
      </View>

      <ScrollView 
        style={styles.scroll} 
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Globala inställningar */}
        <Text style={styles.sectionTitle}>Globala inställningar</Text>
        <View style={styles.card}>
          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Icon icon={Bell} size={20} color={colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Alla notiser</Text>
                <Text style={styles.settingDesc}>Aktivera eller inaktivera alla notiser</Text>
              </View>
            </View>
            <Switch
              value={settings.allEnabled}
              onValueChange={() => toggleSetting('allEnabled')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.allEnabled ? colors.primary : colors.textSecondary}
              disabled={saving}
            />
          </View>

          <View style={styles.divider} />

          <View style={[styles.settingRow, !settings.allEnabled && styles.settingDisabled]}>
            <View style={styles.settingInfo}>
              <Icon icon={Clock} size={20} color={colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Deadline-påminnelser</Text>
                <Text style={styles.settingDesc}>Notiser 3 dagar och 1 dag innan deadline</Text>
              </View>
            </View>
            <Switch
              value={settings.deadlineReminders && settings.allEnabled}
              onValueChange={() => toggleSetting('deadlineReminders')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.deadlineReminders ? colors.primary : colors.textSecondary}
              disabled={!settings.allEnabled || saving}
            />
          </View>

          <View style={styles.divider} />

          <View style={[styles.settingRow, !settings.allEnabled && styles.settingDisabled]}>
            <View style={styles.settingInfo}>
              <Icon icon={CheckSquare} size={20} color={colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Uppgiftsnotiser</Text>
                <Text style={styles.settingDesc}>Notiser när uppgifter tilldelas dig</Text>
              </View>
            </View>
            <Switch
              value={settings.taskNotifications && settings.allEnabled}
              onValueChange={() => toggleSetting('taskNotifications')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.taskNotifications ? colors.primary : colors.textSecondary}
              disabled={!settings.allEnabled || saving}
            />
          </View>

          <View style={styles.divider} />

          <View style={[styles.settingRow, !settings.allEnabled && styles.settingDisabled]}>
            <View style={styles.settingInfo}>
              <Icon icon={MessageCircle} size={20} color={colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Chattnotiser</Text>
                <Text style={styles.settingDesc}>Notiser vid nya meddelanden i chatten</Text>
              </View>
            </View>
            <Switch
              value={settings.chatNotifications && settings.allEnabled}
              onValueChange={() => toggleSetting('chatNotifications')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.chatNotifications ? colors.primary : colors.textSecondary}
              disabled={!settings.allEnabled || saving}
            />
          </View>

          <View style={styles.divider} />

          <View style={[styles.settingRow, !settings.allEnabled && styles.settingDisabled]}>
            <View style={styles.settingInfo}>
              <Icon icon={Bell} size={20} color={colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Nya medlemmar</Text>
                <Text style={styles.settingDesc}>Notis när någon går med i ditt projekt</Text>
              </View>
            </View>
            <Switch
              value={settings.memberJoinedNotifications && settings.allEnabled}
              onValueChange={() => toggleSetting('memberJoinedNotifications')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.memberJoinedNotifications ? colors.primary : colors.textSecondary}
              disabled={!settings.allEnabled || saving}
            />
          </View>

          <View style={styles.divider} />

          <View style={[styles.settingRow, !settings.allEnabled && styles.settingDisabled]}>
            <View style={styles.settingInfo}>
              <Icon icon={CheckSquare} size={20} color={colors.primary} />
              <View style={styles.settingText}>
                <Text style={styles.settingLabel}>Avklarade uppgifter</Text>
                <Text style={styles.settingDesc}>Notis när en annan medlem avklarar en uppgift</Text>
              </View>
            </View>
            <Switch
              value={settings.taskCompletedNotifications && settings.allEnabled}
              onValueChange={() => toggleSetting('taskCompletedNotifications')}
              trackColor={{ false: colors.border, true: colors.primaryLight }}
              thumbColor={settings.taskCompletedNotifications ? colors.primary : colors.textSecondary}
              disabled={!settings.allEnabled || saving}
            />
          </View>
        </View>

        {/* Per-projekt inställningar */}
        {projects.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Notiser per projekt</Text>
            <Text style={styles.sectionDesc}>
              Stäng av notiser för specifika projekt
            </Text>
            <View style={styles.card}>
              {projects.map((project, index) => (
                <View key={project.id}>
                  {index > 0 && <View style={styles.divider} />}
                  <View style={[styles.settingRow, !settings.allEnabled && styles.settingDisabled]}>
                    <View style={styles.settingInfo}>
                      <Icon icon={Folder} size={18} color={colors.primary} />
                      <View style={styles.settingText}>
                        <Text style={styles.settingLabel}>{project.title}</Text>
                      </View>
                    </View>
                    <Switch
                      value={isProjectEnabled(project.id) && settings.allEnabled}
                      onValueChange={() => toggleProjectNotifications(project.id)}
                      trackColor={{ false: colors.border, true: colors.primaryLight }}
                      thumbColor={isProjectEnabled(project.id) ? colors.primary : colors.textSecondary}
                      disabled={!settings.allEnabled || saving}
                    />
                  </View>
                </View>
              ))}
            </View>
          </>
        )}

        {projects.length === 0 && (
          <View style={styles.emptyState}>
            <Icon icon={FolderOpen} size={48} color={colors.border} />
            <Text style={styles.emptyTitle}>Inga projekt ännu</Text>
            <Text style={styles.emptyText}>
              När du skapar eller går med i projekt kan du hantera notiser för dem här.
            </Text>
          </View>
        )}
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
  content: { flexGrow: 1, padding: spacing.lg, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  sectionTitle: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
    marginTop: spacing.lg,
  },
  sectionDesc: {
    ...typography.small,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    overflow: 'hidden',
    marginBottom: spacing.md,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
  },
  settingDisabled: { opacity: 0.5 },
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
    marginBottom: 2,
  },
  settingDesc: {
    ...typography.small,
    color: colors.textSecondary,
  },
  divider: { height: 1, backgroundColor: colors.border, marginHorizontal: spacing.md },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl * 2,
    gap: spacing.sm,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: fonts.medium,
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  emptyText: {
    ...typography.small,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
});
}
