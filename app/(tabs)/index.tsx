import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, TextInput, ActivityIndicator, Alert
} from 'react-native';
import Icon from '@/components/Icon';
import { Calendar as CalendarIcon, UsersRound, FolderOpen, Plus, X, ChevronDown, UserPlus } from 'lucide-react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import { useColors, spacing, radius, typography, fonts } from '@/constants/theme';
import { collection, addDoc, serverTimestamp, query, where, getDocs, updateDoc, doc, arrayUnion } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { scheduleDeadlineReminder } from '@/services/notifications';
import Calendar from '@/components/Calendar';
import BottomSheet from '@/components/BottomSheet';

type Project = {
  id: string;
  title: string;
  deadline: Date;
  members: number;
  progress: number;
};

const SUBJECTS = [
  'Matematik',
  'Svenska',
  'Engelska',
  'Historia',
  'Samhällskunskap',
  'Naturvetenskap',
  'Fysik',
  'Kemi',
  'Biologi',
  'Teknik',
  'Programmering',
  'Ekonomi',
  'Psykologi',
  'Filosofi',
  'Annat',
];

function daysUntil(date: Date) {
  const diff = date.getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

function formatDate(date: Date) {
  return date.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
}

function ProjectCard({ project }: { project: Project }) {
  const colors = useColors();
  const styles = createStyles(colors);
  const router = useRouter();
  const { unreadProjects } = useChatStore();
  const hasUnreadMsg = unreadProjects.has(project.id);
  const days = daysUntil(project.deadline);
  const urgent = days <= 3;

  return (
    <TouchableOpacity 
      style={styles.card}
      onPress={() => router.push(`/project/${project.id}` as any)}
    >
      <View style={styles.cardHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 6 }}>
          {hasUnreadMsg && <View style={styles.unreadDot} />}
          <Text style={styles.cardTitle} numberOfLines={2}>{project.title}</Text>
        </View>
        <View style={[styles.deadlineBadge, urgent && styles.deadlineBadgeUrgent]}>
          <Text style={[styles.deadlineText, urgent && styles.deadlineTextUrgent]}>
            {days <= 0 ? 'Förfallen' : `${days}d kvar`}
          </Text>
        </View>
      </View>
      <View style={styles.cardMeta}>
        <View style={styles.metaItem}>
          <Icon icon={CalendarIcon} size={12} color={colors.textSecondary} />
          <Text style={styles.metaText}>{formatDate(project.deadline)}</Text>
        </View>
        <View style={styles.metaItem}>
          <Icon icon={UsersRound} size={12} color={colors.textSecondary} />
          <Text style={styles.metaText}>{project.members} medlemmar</Text>
        </View>
      </View>
      <View style={styles.progressBar}>
        <View style={[styles.progressFill, { width: `${project.progress * 100}%` as any }]} />
      </View>
      <Text style={styles.progressText}>{Math.round(project.progress * 100)}% klart</Text>
    </TouchableOpacity>
  );
}

export default function HomeScreen() {
  const { user, userName } = useAuthStore();
  const router = useRouter();
  const colors = useColors();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState('');
  const scrollViewRef = useRef<ScrollView>(null);

  const styles = createStyles(colors);

  useEffect(() => {
    loadProjects();
  }, [user]);

  // Ladda om projekt när skärmen får fokus
  useFocusEffect(
    useCallback(() => {
      loadProjects();
    }, [user])
  );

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
        // Filtrera bort borttagna projekt
        if (data.deleted) return;
        
        projectList.push({
          id: doc.id,
          title: data.title,
          deadline: data.deadline.toDate(),
          members: data.members.length,
          progress: data.aiTasks && data.aiTasks.length > 0
            ? data.aiTasks.filter((t: any) => t.completed).length / data.aiTasks.length
            : 0,
        });
      });
      projectList.sort((a, b) => a.deadline.getTime() - b.deadline.getTime());
      setProjects(projectList);
      
      // Schemalägg deadline-påminnelser för alla projekt
      projectList.forEach(p => scheduleDeadlineReminder(p.id, p.title, p.deadline));
    } catch (error) {
      console.error('Error loading projects:', error);
    } finally {
      setLoading(false);
    }
  }

  function generateInviteCode() {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  }

  async function handleCreate() {
    if (!user) return;

    console.log('handleCreate called, title:', title);

    if (!title.trim()) {
      console.log('Setting error: title missing');
      setError('Ange en titel för projektet.');
      // Scrolla till toppen
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    console.log('Validation passed, creating project');
    setError('');
    setCreating(true);
    try {
      const projectData = {
        title: title.trim(),
        subject,
        description: description.trim(),
        deadline,
        createdBy: user.uid,
        members: [user.uid],
        inviteCode: generateInviteCode(),
        createdAt: serverTimestamp(),
        aiSuggestions: {
          roles: '',
          timeline: '',
          resources: '',
        },
      };

      const docRef = await addDoc(collection(db, 'projects'), projectData);
      
      // Schemalägg deadline-påminnelse
      scheduleDeadlineReminder(docRef.id, title.trim(), deadline);
      
      // Återställ formulär
      setTitle('');
      setSubject('');
      setDescription('');
      setDeadline(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
      setError('');
      setShowModal(false);
      
      // Ladda om projekt
      loadProjects();
    } catch (error) {
      console.error('Error creating project:', error);
      setError('Kunde inte skapa projektet. Försök igen.');
    } finally {
      setCreating(false);
    }
  }

  function formatDate(date: Date) {
    return date.toLocaleDateString('sv-SE', {
      day: 'numeric',
      month: 'short',
    });
  }

  function formatModalDate(date: Date) {
    return date.toLocaleDateString('sv-SE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  const upcomingDeadlines = projects.filter(p => daysUntil(p.deadline) <= 7).length;

  async function handleJoin() {
    if (!user) return;
    if (!joinCode.trim()) {
      setJoinError('Ange en inbjudningskod.');
      return;
    }

    setJoinError('');
    setJoining(true);

    try {
      const q = query(
        collection(db, 'projects'),
        where('inviteCode', '==', joinCode.trim().toUpperCase())
      );
      const snapshot = await getDocs(q);

      if (snapshot.empty) {
        setJoinError('Ingen projekt hittades med den koden.');
        setJoining(false);
        return;
      }

      const projectDoc = snapshot.docs[0];
      const projectData = projectDoc.data();

      if (projectData.members.includes(user.uid)) {
        setJoinError('Du är redan medlem i detta projekt.');
        setJoining(false);
        return;
      }

      if (projectData.deleted) {
        setJoinError('Detta projekt har tagits bort.');
        setJoining(false);
        return;
      }

      await updateDoc(doc(db, 'projects', projectDoc.id), {
        members: arrayUnion(user.uid),
      });

      // Integrera ny medlem i befintliga uppgifter
      const aiTasks = projectData.aiTasks || [];
      if (aiTasks.length > 0) {
        try {
          const { getUserProfile } = await import('@/services/auth');
          const { integrateNewMember } = await import('@/services/ai');
          
          const profile = await getUserProfile(user.uid);
          const newMember = {
            uid: user.uid,
            name: profile?.name || userName || 'Ny medlem',
            strengths: profile?.strengths || [],
            interests: profile?.interests || [],
            workStyle: profile?.workStyle || '',
            preferredTasks: profile?.preferredTasks || [],
          };

          // Hämta alla medlemmars profiler
          const allMembers = [];
          for (const uid of [...projectData.members, user.uid]) {
            const memberProfile = await getUserProfile(uid);
            allMembers.push({
              uid,
              name: memberProfile?.name || 'Okänd',
              strengths: memberProfile?.strengths || [],
              interests: memberProfile?.interests || [],
              workStyle: memberProfile?.workStyle || '',
              preferredTasks: memberProfile?.preferredTasks || [],
            });
          }

          const updatedTasks = await integrateNewMember({
            projectTitle: projectData.title,
            projectDescription: projectData.description || '',
            aiDescription: projectData.aiDescription || '',
            deadline: projectData.deadline.toDate().toISOString().split('T')[0],
            existingTasks: aiTasks,
            allMembers,
            newMember,
          });

          await updateDoc(doc(db, 'projects', projectDoc.id), { aiTasks: updatedTasks });
        } catch (e) {
          console.error('Error integrating new member tasks:', e);
        }
      }

      // Skicka systemmeddelande i chatten
      const messagesRef = collection(db, 'projects', projectDoc.id, 'messages');
      await addDoc(messagesRef, {
        text: `${userName || 'Någon'} gick precis med i projektet`,
        senderId: 'system',
        senderName: 'System',
        timestamp: serverTimestamp(),
        isSystem: true,
      });

      setJoinCode('');
      setShowJoinModal(false);
      loadProjects();
      Alert.alert('Gick med!', `Du har gått med i "${projectData.title}".`);
    } catch (error) {
      console.error('Error joining project:', error);
      setJoinError('Kunde inte gå med. Försök igen.');
    } finally {
      setJoining(false);
    }
  }

  return (
    <>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
        <Text style={styles.appName}>Myndra</Text>
        <View style={styles.header}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>Hej, {userName || 'där'}</Text>
            <Text style={styles.subGreeting}>
              {upcomingDeadlines > 0
                ? `Du har ${upcomingDeadlines} deadline${upcomingDeadlines > 1 ? 's' : ''} inom 7 dagar`
                : 'Inga kommande deadlines den närmaste veckan'}
            </Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Mina projekt</Text>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : projects.length === 0 ? (
          <View style={styles.empty}>
            <Icon icon={FolderOpen} size={48} color={colors.border} />
            <Text style={styles.emptyTitle}>Inga projekt ännu</Text>
            <Text style={styles.emptyText}>Tryck på + för att skapa ditt första grupparbete.</Text>
          </View>
        ) : (
          projects.map((project) => <ProjectCard key={project.id} project={project} />)
        )}
      </ScrollView>

      {/* Action buttons */}
      <View style={styles.fabRow}>
        <TouchableOpacity style={styles.fab} onPress={() => setShowJoinModal(true)}>
          <Icon icon={UserPlus} size={24} color={colors.white} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.fab} onPress={() => setShowModal(true)}>
          <Icon icon={Plus} size={24} color={colors.white} />
        </TouchableOpacity>
      </View>

      {/* Modal för att gå med i projekt */}
      <Modal
        visible={showJoinModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowJoinModal(false)}
      >
        <TouchableOpacity 
          style={styles.joinModalOverlay} 
          activeOpacity={1} 
          onPress={() => { setShowJoinModal(false); setJoinError(''); setJoinCode(''); }}
        >
          <TouchableOpacity activeOpacity={1} style={styles.joinModalContent}>
            <TouchableOpacity 
              style={styles.joinCloseButton}
              onPress={() => { setShowJoinModal(false); setJoinError(''); setJoinCode(''); }}
            >
              <Icon icon={X} size={20} color={colors.textSecondary} />
            </TouchableOpacity>

            <View style={styles.joinBody}>
              <View style={styles.joinIconCircle}>
                <Icon icon={UserPlus} size={28} color={colors.primary} />
              </View>
              
              <Text style={styles.joinTitle}>Gå med i projekt</Text>
              <Text style={styles.joinDescription}>
                Ange inbjudningskoden du fått av projektets ägare
              </Text>

              <TextInput
                style={[styles.joinInput, joinError && styles.inputError]}
                placeholder="ABC123"
                placeholderTextColor={colors.textSecondary}
                value={joinCode}
                onChangeText={(text) => { setJoinCode(text.toUpperCase()); setJoinError(''); }}
                autoCapitalize="characters"
                maxLength={10}
              />

              {joinError ? <Text style={styles.joinErrorText}>{joinError}</Text> : null}

              <TouchableOpacity
                style={[styles.joinActionButton, joining && styles.createButtonDisabled]}
                onPress={handleJoin}
                disabled={joining}
              >
                {joining ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.joinActionText}>Gå med</Text>
                )}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Modal för att skapa projekt */}
      <BottomSheet visible={showModal} onClose={() => setShowModal(false)}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Nytt projekt</Text>
          <TouchableOpacity onPress={() => setShowModal(false)}>
            <Icon icon={X} size={24} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <ScrollView 
          ref={scrollViewRef}
          style={styles.modalScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Titel */}
          <Text style={styles.label}>Titel *</Text>
          <TextInput
            style={[
              styles.input, 
              error && !title.trim() && styles.inputError
            ]}
            placeholder="T.ex. Gymnasiearbete om AI"
            placeholderTextColor={colors.textSecondary}
            value={title}
            onChangeText={(text) => {
              setTitle(text);
              if (error && text.trim()) setError('');
            }}
            maxLength={100}
          />

          {/* Ämne */}
          <Text style={styles.label}>Ämne (valfritt)</Text>
          <View style={styles.chipRow}>
            {SUBJECTS.map((subj) => (
              <TouchableOpacity
                key={subj}
                style={[styles.chip, subject === subj && styles.chipActive]}
                onPress={() => setSubject(subj)}
              >
                <Text style={[styles.chipText, subject === subj && styles.chipTextActive]}>
                  {subj}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Beskrivning */}
          <Text style={styles.label}>Beskrivning (valfritt)</Text>
          <TextInput
            style={[styles.input, styles.textArea]}
            placeholder="Beskriv projektet och vad ni ska göra..."
            placeholderTextColor={colors.textSecondary}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            maxLength={500}
            onFocus={() => setTimeout(() => scrollViewRef.current?.scrollToEnd({ animated: true }), 300)}
          />

          {/* Deadline */}
          <Text style={styles.label}>Deadline *</Text>
          <TouchableOpacity 
            style={styles.dateButton} 
            onPress={() => setShowDatePicker(true)}
          >
            <Icon icon={CalendarIcon} size={18} color={colors.primary} />
            <Text style={styles.dateButtonText}>{formatModalDate(deadline)}</Text>
            <Icon icon={ChevronDown} size={14} color={colors.textSecondary} />
          </TouchableOpacity>

          {/* Skapa-knapp */}
          <TouchableOpacity 
            style={[styles.createButton, creating && styles.createButtonDisabled]} 
            onPress={handleCreate}
            disabled={creating}
          >
            {creating ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.createButtonText}>Skapa projekt</Text>
            )}
          </TouchableOpacity>
        </ScrollView>

        {/* Kalender */}
        <Calendar
          visible={showDatePicker}
          selectedDate={deadline}
          onSelectDate={(date) => setDeadline(date)}
          onClose={() => setShowDatePicker(false)}
          minimumDate={new Date()}
        />
      </BottomSheet>
    </>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
  scroll: { backgroundColor: colors.background },
  container: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: 48 },
  appName: {
    fontSize: 16,
    fontFamily: 'VarelaRound_400Regular',
    fontWeight: 'bold',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
    marginTop: spacing.xs,
  },
  greeting: { fontSize: 26, fontFamily: fonts.bold, color: colors.primary, flexShrink: 1 },
  subGreeting: { ...typography.small, color: colors.textSecondary, marginTop: 4 },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  fabRow: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.md,
    flexDirection: 'column',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fabSecondary: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  sectionTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: spacing.md },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: spacing.md },
  cardTitle: { flex: 1, fontSize: 15, fontFamily: fonts.medium, color: colors.textPrimary, marginRight: spacing.sm },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.error,
  },
  deadlineBadge: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.full,
    paddingVertical: 3,
    paddingHorizontal: 10,
  },
  deadlineBadgeUrgent: { backgroundColor: colors.error + '15' },
  deadlineText: { fontSize: 12, fontFamily: fonts.medium, color: colors.primary },
  deadlineTextUrgent: { color: colors.error },
  cardMeta: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { ...typography.small, color: colors.textSecondary },
  progressBar: {
    height: 6,
    backgroundColor: colors.border,
    borderRadius: 3,
    marginBottom: 6,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
  progressText: { ...typography.small, color: colors.textSecondary },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl * 2,
    gap: spacing.sm,
  },
  emptyTitle: { fontSize: 18, fontFamily: fonts.medium, color: colors.textSecondary, marginTop: spacing.md },
  emptyText: { ...typography.small, color: colors.textSecondary, textAlign: 'center' },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xl * 2,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.lg * 2,
    borderTopRightRadius: radius.lg * 2,
    maxHeight: '90%',
    paddingBottom: spacing.xl,
  },
  modalSwipeHandle: {
    alignItems: 'center',
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  swipeIndicator: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: fonts.bold,
    color: colors.textPrimary,
  },
  modalScroll: {
    paddingBottom: spacing.lg,
  },
  label: {
    fontSize: 15,
    fontFamily: fonts.medium,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
    marginTop: spacing.md,
    paddingHorizontal: spacing.lg,
  },
  input: {
    backgroundColor: colors.inputBg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.md,
    fontSize: 15,
    fontFamily: fonts.regular,
    color: colors.textPrimary,
    marginHorizontal: spacing.lg,
  },
  inputError: {
    borderColor: colors.error,
    borderWidth: 2,
    backgroundColor: colors.error + '15',
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  chip: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: colors.white,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontFamily: fonts.regular, color: colors.textPrimary },
  chipTextActive: { color: colors.white, fontFamily: fonts.medium },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.inputBg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.md,
    marginHorizontal: spacing.lg,
  },
  dateButtonText: {
    flex: 1,
    fontSize: 15,
    fontFamily: fonts.regular,
    color: colors.textPrimary,
  },
  createButton: {
    backgroundColor: colors.primary,
    padding: 16,
    borderRadius: radius.sm,
    alignItems: 'center',
    marginHorizontal: spacing.lg,
    marginTop: spacing.lg,
  },
  createButtonDisabled: { opacity: 0.6 },
  createButtonText: { ...typography.button, color: colors.white },
  joinModalContent: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    marginHorizontal: spacing.lg,
    maxWidth: 400,
    width: '100%',
    overflow: 'hidden',
  },
  joinModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  joinCloseButton: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    zIndex: 1,
    padding: spacing.xs,
  },
  joinBody: {
    alignItems: 'center',
    padding: spacing.lg,
    paddingTop: spacing.lg + spacing.sm,
  },
  joinIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  joinTitle: {
    fontSize: 18,
    fontFamily: fonts.bold,
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  joinDescription: {
    fontSize: 13,
    fontFamily: fonts.regular,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
    lineHeight: 18,
  },
  joinInput: {
    width: '100%',
    textAlign: 'center',
    fontSize: 20,
    fontFamily: fonts.bold,
    letterSpacing: 6,
    backgroundColor: colors.inputBg,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.sm,
    padding: spacing.sm,
    color: colors.textPrimary,
  },
  joinActionButton: {
    width: '100%',
    backgroundColor: colors.primary,
    padding: 14,
    borderRadius: radius.sm,
    alignItems: 'center',
    marginTop: spacing.md,
  },
  joinActionText: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.white,
  },
  joinErrorText: {
    fontSize: 13,
    fontFamily: fonts.regular,
    color: colors.error,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
});
}
