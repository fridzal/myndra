import { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert, Modal,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Sparkles, CheckCircle2, Circle, User, Calendar as CalendarIcon, AlertTriangle, ArrowLeft, Flag, X, BotMessageSquare, Pencil } from 'lucide-react-native';
import Icon from '@/components/Icon';
import Calendar from '@/components/Calendar';
import BottomSheet from '@/components/BottomSheet';
import Confetti from '@/components/Confetti';
import { useProjectId } from './_layout';
import { useColors, spacing, radius, fonts } from '@/constants/theme';
import { doc, getDoc, updateDoc, collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { useAuthStore } from '@/store/authStore';
import { useSettingsStore } from '@/store/settingsStore';
import { generateTasks, AITask, MemberProfile } from '@/services/ai';

type Project = {
  id: string;
  title: string;
  description: string;
  aiDescription: string;
  deadline: Date;
  members: string[];
  files: { name: string }[];
};

type MemberMap = { [uid: string]: string };

export default function AIScreen() {
  const id = useProjectId();
  const router = useRouter();
  const { userName, user: authUser } = useAuthStore();
  const { confettiEnabled } = useSettingsStore();
  const colors = useColors();
  const styles = createStyles(colors);

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<AITask[]>([]);
  const [memberNames, setMemberNames] = useState<MemberMap>({});
  const [memberProfiles, setMemberProfiles] = useState<MemberProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [insufficientError, setInsufficientError] = useState(false);
  const [selectedTask, setSelectedTask] = useState<AITask | null>(null);
  const [editing, setEditing] = useState(false);
  const [showTaskCalendar, setShowTaskCalendar] = useState(false);

  const [showRegenerateConfirm, setShowRegenerateConfirm] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);

  function closeTaskModal() {
    setSelectedTask(null);
    setEditing(false);
  }

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      async function loadData() {
        if (!id) {
          setLoading(false);
          return;
        }

        try {
          const docRef = doc(db, 'projects', id);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists() && isMounted) {
            const data = docSnap.data();
            const members = data.members || [];
            setProject({
              id: docSnap.id,
              title: data.title,
              description: data.description || '',
              aiDescription: data.aiDescription || '',
              deadline: data.deadline.toDate(),
              members,
              files: data.files || [],
            });
            setTasks((data.aiTasks || []).map((t: any) => {
              let assignedTo = Array.isArray(t.assignedTo) ? t.assignedTo : t.assignedTo ? [t.assignedTo] : [];
              // Filtrera bort uid:s som inte längre är medlemmar
              assignedTo = assignedTo.filter((uid: string) => members.includes(uid));
              return { ...t, assignedTo };
            }));

            // Hämta medlemsnamn och profiler
            const names: MemberMap = {};
            const profiles: MemberProfile[] = [];
            for (const uid of members) {
              const userDoc = await getDoc(doc(db, 'users', uid));
              if (userDoc.exists()) {
                const userData = userDoc.data();
                names[uid] = userData.name || 'Okänd';
                profiles.push({
                  uid,
                  name: userData.name || 'Okänd',
                  strengths: userData.strengths || [],
                  interests: userData.interests || [],
                  workStyle: userData.workStyle || '',
                  preferredTasks: userData.preferredTasks || [],
                });
              } else {
                names[uid] = 'Okänd';
                profiles.push({ uid, name: 'Okänd', strengths: [], interests: [], workStyle: '', preferredTasks: [] });
              }
            }
            if (isMounted) {
              setMemberNames(names);
              setMemberProfiles(profiles);
            }
          }
        } catch (error) {
          console.error('Error loading project:', error);
        } finally {
          if (isMounted) setLoading(false);
        }
      }

      loadData();
      return () => { isMounted = false; };
    }, [id])
  );

  async function handleGenerate() {
    if (!project || !id) return;

    // Visa bekräftelse om det redan finns uppgifter
    if (tasks.length > 0) {
      setShowRegenerateConfirm(true);
      return;
    }

    doGenerate();
  }

  async function doGenerate() {
    if (!project || !id) return;
    setShowRegenerateConfirm(false);

    setGenerating(true);
    setInsufficientError(false);
    try {
      const newTasks = await generateTasks({
        projectTitle: project.title,
        projectDescription: project.description,
        aiDescription: project.aiDescription,
        deadline: project.deadline.toISOString().split('T')[0],
        members: memberProfiles,
        fileNames: project.files.map(f => f.name),
      });

      setTasks(newTasks);

      const docRef = doc(db, 'projects', id);
      await updateDoc(docRef, { aiTasks: newTasks });

      // Skicka notis om tilldelade uppgifter till nuvarande användare
      const { sendTaskAssignedNotification } = await import('@/services/notifications');
      const myTasks = newTasks.filter(t => t.assignedTo.includes(authUser?.uid || ''));
      for (const task of myTasks) {
        await sendTaskAssignedNotification(task.title, project.title);
      }
    } catch (error: any) {
      console.error('Error generating tasks:', error);
      if (error?.message === 'INSUFFICIENT_DESCRIPTION') {
        setInsufficientError(true);
      } else {
        Alert.alert('Fel', 'Kunde inte generera uppgifter. Försök igen.');
      }
    } finally {
      setGenerating(false);
    }
  }

  async function toggleTask(taskId: string) {
    if (!id) return;

    const task = tasks.find(t => t.id === taskId);
    const updated = tasks.map(t =>
      t.id === taskId ? { ...t, completed: !t.completed } : t
    );
    setTasks(updated);

    const docRef = doc(db, 'projects', id);
    await updateDoc(docRef, { aiTasks: updated });

    // Skicka systemmeddelande om uppgiften markeras som klar
    if (task && !task.completed) {
      if (confettiEnabled) setShowConfetti(true);
      const messagesRef = collection(db, 'projects', id, 'messages');
      await addDoc(messagesRef, {
        text: `${userName || 'Någon'} blev precis klar med "${task.title}"`,
        senderId: 'system',
        senderName: 'System',
        timestamp: serverTimestamp(),
        isSystem: true,
      });
    }
  }

  function getPriorityColor(priority: string) {
    switch (priority) {
      case 'high': return colors.error;
      case 'medium': return '#F59E0B';
      case 'low': return colors.primary;
      default: return colors.textSecondary;
    }
  }

  function getPriorityLabel(priority: string) {
    switch (priority) {
      case 'high': return 'Hög prioritet';
      case 'medium': return 'Medel prioritet';
      case 'low': return 'Låg prioritet';
      default: return priority;
    }
  }

  function getMemberName(uids: string[] | string | null) {
    if (!uids) return 'Ej tilldelad';
    const uidArray = Array.isArray(uids) ? uids : [uids];
    if (uidArray.length === 0) return 'Ej tilldelad';
    const names = uidArray
      .filter(uid => memberNames[uid])
      .map(uid => memberNames[uid]);
    return names.length > 0 ? names.join(', ') : 'Ej tilldelad';
  }

  function formatDeadline(dateStr: string) {
    const date = new Date(dateStr);
    return date.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
  }

  async function updateTaskField(taskId: string, field: string, value: any) {
    if (!id) return;

    const updated = tasks.map(t =>
      t.id === taskId ? { ...t, [field]: value } : t
    );
    setTasks(updated);
    setSelectedTask(prev => prev && prev.id === taskId ? { ...prev, [field]: value } : prev);

    const docRef = doc(db, 'projects', id);
    await updateDoc(docRef, { aiTasks: updated });
  }

  function getDeadlineOptions() {
    const options = [];
    const now = new Date();
    
    // Idag
    options.push({ label: 'Idag', value: now.toISOString().split('T')[0] });
    
    // Om 3 dagar
    const in3 = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    options.push({ label: formatDeadline(in3.toISOString().split('T')[0]), value: in3.toISOString().split('T')[0] });
    
    // Om 1 vecka
    const in7 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    options.push({ label: formatDeadline(in7.toISOString().split('T')[0]), value: in7.toISOString().split('T')[0] });
    
    // Om 2 veckor
    const in14 = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    options.push({ label: formatDeadline(in14.toISOString().split('T')[0]), value: in14.toISOString().split('T')[0] });

    // Projektdeadline
    if (project) {
      const projDeadline = project.deadline.toISOString().split('T')[0];
      options.push({ label: 'Projektdeadline', value: projDeadline });
    }

    return options;
  }

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const completedCount = tasks.filter(t => t.completed).length;
  const hasContext = project && (project.aiDescription || project.files.length > 0 || project.description);

  return (
    <View style={styles.container}>
      <Confetti visible={showConfetti} onDone={() => setShowConfetti(false)} />
      {/* Detaljmodal */}
      <BottomSheet visible={!!selectedTask} onClose={closeTaskModal}>
        {selectedTask && (
          <>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{selectedTask.title}</Text>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <TouchableOpacity onPress={() => setEditing(!editing)}>
                  <Icon icon={Pencil} size={20} color={editing ? colors.primary : colors.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity onPress={closeTaskModal}>
                  <Icon icon={X} size={24} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView style={styles.modalScroll}>
              {/* Status */}
              <View style={styles.modalSection}>
                <Text style={styles.modalLabel}>Status</Text>
                <View style={styles.modalStatusRow}>
                  <Icon
                    icon={selectedTask.completed ? CheckCircle2 : Circle}
                    size={18}
                    color={selectedTask.completed ? colors.primary : colors.textSecondary}
                  />
                  <Text style={styles.modalValue}>
                    {selectedTask.completed ? 'Klar' : 'Ej påbörjad'}
                  </Text>
                </View>
              </View>

              {/* Beskrivning */}
              <View style={styles.modalSection}>
                <Text style={styles.modalLabel}>Beskrivning</Text>
                <Text style={styles.modalDescription}>{selectedTask.description}</Text>
              </View>

              {/* Tilldelad */}
              <View style={styles.modalSection}>
                <Text style={styles.modalLabel}>Tilldelad till</Text>
                {editing ? (
                  <View style={styles.editOptionsRow}>
                    {Object.entries(memberNames).map(([uid, name]) => {
                      const assignedArray = Array.isArray(selectedTask.assignedTo) ? selectedTask.assignedTo : selectedTask.assignedTo ? [selectedTask.assignedTo] : [];
                      const isAssigned = assignedArray.includes(uid);
                      return (
                        <TouchableOpacity
                          key={uid}
                          style={[
                            styles.editChip,
                            isAssigned && styles.editChipActive,
                          ]}
                          onPress={() => {
                            let newAssigned: string[];
                            if (isAssigned) {
                              newAssigned = assignedArray.filter(id => id !== uid);
                              if (newAssigned.length === 0) newAssigned = [uid]; // Minst en måste vara tilldelad
                            } else {
                              newAssigned = [...assignedArray, uid];
                            }
                            updateTaskField(selectedTask.id, 'assignedTo', newAssigned);
                          }}
                        >
                          <Icon icon={User} size={14} color={isAssigned ? colors.primary : colors.textSecondary} />
                          <Text style={[
                            styles.editChipText,
                            isAssigned && styles.editChipTextActive,
                          ]}>{name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                ) : (
                  <View style={styles.modalStatusRow}>
                    <Icon icon={User} size={16} color={colors.primary} />
                    <Text style={styles.modalValue}>{getMemberName(selectedTask.assignedTo)}</Text>
                  </View>
                )}
              </View>

              {/* Deadline */}
              <View style={styles.modalSection}>
                <Text style={styles.modalLabel}>Ska vara klar senast</Text>
                {editing ? (
                  <TouchableOpacity style={styles.editDateButton} onPress={() => setShowTaskCalendar(true)}>
                    <Icon icon={CalendarIcon} size={16} color={colors.primary} />
                    <Text style={styles.editDateText}>{formatDeadline(selectedTask.deadline)}</Text>
                    <Text style={styles.editDateHint}>Ändra</Text>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.modalStatusRow}>
                    <Icon icon={CalendarIcon} size={16} color={colors.primary} />
                    <Text style={styles.modalValue}>{formatDeadline(selectedTask.deadline)}</Text>
                  </View>
                )}
              </View>

              {/* Prioritet */}
              <View style={styles.modalSection}>
                <Text style={styles.modalLabel}>Prioritet</Text>
                {editing ? (
                  <View style={styles.editOptionsRow}>
                    {(['low', 'medium', 'high'] as const).map((p) => (
                      <TouchableOpacity
                        key={p}
                        style={[
                          styles.editChip,
                          selectedTask.priority === p && { backgroundColor: getPriorityColor(p) + '20', borderColor: getPriorityColor(p) },
                        ]}
                        onPress={() => updateTaskField(selectedTask.id, 'priority', p)}
                      >
                        <Icon icon={Flag} size={12} color={selectedTask.priority === p ? getPriorityColor(p) : colors.textSecondary} />
                        <Text style={[
                          styles.editChipText,
                          selectedTask.priority === p && { color: getPriorityColor(p) },
                        ]}>{getPriorityLabel(p)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <View style={styles.modalStatusRow}>
                    <Icon icon={Flag} size={16} color={getPriorityColor(selectedTask.priority)} />
                    <Text style={[styles.modalValue, { color: getPriorityColor(selectedTask.priority) }]}>
                      {getPriorityLabel(selectedTask.priority)}
                    </Text>
                  </View>
                )}
              </View>
            </ScrollView>

            {/* Markera klar-knapp */}
            <TouchableOpacity
              style={[styles.modalActionButton, selectedTask.completed && styles.modalActionButtonCompleted]}
              onPress={() => {
                toggleTask(selectedTask.id);
                setSelectedTask({ ...selectedTask, completed: !selectedTask.completed });
              }}
            >
              <Icon
                icon={selectedTask.completed ? Circle : CheckCircle2}
                size={18}
                color={selectedTask.completed ? colors.textPrimary : colors.buttonText}
              />
              <Text style={[styles.modalActionText, selectedTask.completed && styles.modalActionTextCompleted]}>
                {selectedTask.completed ? 'Markera som ej klar' : 'Markera som klar'}
              </Text>
            </TouchableOpacity>

            {/* Fråga AI-knapp */}
            <TouchableOpacity
              style={styles.modalAskAiButton}
              onPress={() => {
                const task = selectedTask;
                closeTaskModal();
                router.push(`/project/${id}/chat?taskId=${task.id}&taskTitle=${encodeURIComponent(task.title)}&taskDesc=${encodeURIComponent(task.description)}` as any);
              }}
            >
              <Icon icon={BotMessageSquare} size={18} color={colors.primary} />
              <Text style={styles.modalAskAiText}>Fråga AI om uppgiften</Text>
            </TouchableOpacity>
          </>
        )}
      </BottomSheet>

      {/* Bekräftelse för omgenerering */}
      <Modal visible={showRegenerateConfirm} transparent animationType="fade" onRequestClose={() => setShowRegenerateConfirm(false)}>
        <TouchableOpacity style={styles.confirmOverlay} activeOpacity={1} onPress={() => setShowRegenerateConfirm(false)}>
          <View style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>Generera om uppgifter?</Text>
            <Text style={styles.confirmMessage}>
              Alla nuvarande uppgifter ersätts med nya. Uppgifter du redan börjat jobba på försvinner.
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity style={styles.confirmCancel} onPress={() => setShowRegenerateConfirm(false)}>
                <Text style={styles.confirmCancelText}>Avbryt</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmAction} onPress={doGenerate}>
                <Text style={styles.confirmActionText}>Generera om</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Kalender för uppgifts-deadline */}
      <Calendar
        visible={showTaskCalendar}
        selectedDate={selectedTask ? new Date(selectedTask.deadline) : new Date()}
        onSelectDate={(date) => {
          if (selectedTask) {
            const year = date.getFullYear();
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const day = String(date.getDate()).padStart(2, '0');
            const dateStr = `${year}-${month}-${day}`;
            updateTaskField(selectedTask.id, 'deadline', dateStr);
          }
        }}
        onClose={() => setShowTaskCalendar(false)}
        minimumDate={new Date()}
      />

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Icon icon={ArrowLeft} size={20} color={colors.primary} />
        </TouchableOpacity>

        <Text style={styles.title}>AI-assistent</Text>

        {/* Framsteg */}
        {tasks.length > 0 && (
          <View style={styles.progressCard}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressTitle}>Framsteg</Text>
              <Text style={styles.progressCount}>{completedCount}/{tasks.length} klara</Text>
            </View>
            <View style={styles.progressBar}>
              <View
                style={[styles.progressFill, { width: `${(completedCount / tasks.length) * 100}%` }]}
              />
            </View>
          </View>
        )}

        {/* Generera-knapp */}
        <TouchableOpacity
          style={[styles.generateButton, !hasContext && styles.generateButtonDisabled]}
          onPress={handleGenerate}
          disabled={generating || !hasContext}
        >
          {generating ? (
            <ActivityIndicator size="small" color={colors.buttonText} />
          ) : (
            <Icon icon={Sparkles} size={18} color={colors.buttonText} />
          )}
          <Text style={styles.generateButtonText}>
            {tasks.length > 0 ? 'Generera om uppgifter' : 'Generera uppgifter'}
          </Text>
        </TouchableOpacity>

        {!hasContext && (
          <View style={styles.warningBox}>
            <Icon icon={AlertTriangle} size={16} color="#F59E0B" />
            <Text style={styles.warningText}>
              Lägg till en beskrivning eller ladda upp filer i översikten först så att AI:n har något att arbeta med.
            </Text>
          </View>
        )}

        {insufficientError && (
          <View style={[styles.warningBox, { backgroundColor: colors.error + '15', borderWidth: 1, borderColor: colors.error }]}>
            <Icon icon={AlertTriangle} size={16} color={colors.error} />
            <Text style={[styles.warningText, { color: colors.error }]}>
              Den information som finns (beskrivning och/eller filer) är inte tillräckligt tydlig för att skapa uppgifter. Lägg till en tydligare beskrivning eller ladda upp relevanta filer i översikten.
            </Text>
          </View>
        )}

        {/* Uppgiftslista */}
        {tasks.length > 0 && (
          <View style={styles.tasksList}>
            <Text style={styles.sectionTitle}>Uppgifter</Text>
            {tasks.map((task) => (
              <TouchableOpacity
                key={task.id}
                style={[styles.taskCard, task.completed && styles.taskCardCompleted]}
                onPress={() => setSelectedTask(task)}
              >
                <View style={styles.taskHeader}>
                  <TouchableOpacity onPress={() => toggleTask(task.id)} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                    <Icon
                      icon={task.completed ? CheckCircle2 : Circle}
                      size={22}
                      color={task.completed ? colors.primary : colors.border}
                    />
                  </TouchableOpacity>
                  <Text style={[styles.taskTitle, task.completed && styles.taskTitleCompleted]}>
                    {task.title}
                  </Text>
                </View>

                <View style={styles.taskMeta}>
                  <View style={[styles.priorityBadge, { backgroundColor: getPriorityColor(task.priority) + '20' }]}>
                    <Icon icon={Flag} size={10} color={getPriorityColor(task.priority)} />
                    <Text style={[styles.priorityText, { color: getPriorityColor(task.priority) }]}>
                      {getPriorityLabel(task.priority)}
                    </Text>
                  </View>

                  <View style={styles.taskMetaItem}>
                    <Icon icon={CalendarIcon} size={12} color={colors.textSecondary} />
                    <Text style={styles.taskMetaText}>{formatDeadline(task.deadline)}</Text>
                  </View>

                  {task.assignedTo && (Array.isArray(task.assignedTo) ? task.assignedTo.length > 0 : true) && (
                    <View style={styles.taskMetaItem}>
                      <Icon icon={User} size={12} color={colors.textSecondary} />
                      <Text style={styles.taskMetaText}>{getMemberName(task.assignedTo)}</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {tasks.length === 0 && hasContext && (
          <View style={styles.emptyState}>
            <Icon icon={Sparkles} size={48} color={colors.border} />
            <Text style={styles.emptyTitle}>Inga uppgifter ännu</Text>
            <Text style={styles.emptyDescription}>
              Tryck på knappen ovan för att låta AI:n analysera projektet och skapa uppgifter.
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
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingBottom: 48 },
    loadingContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    backButton: {
      padding: spacing.xs,
      marginBottom: spacing.md,
      alignSelf: 'flex-start',
    },
    title: {
      fontSize: 28,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: spacing.lg,
    },
    progressCard: {
      backgroundColor: colors.white,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.lg,
      borderWidth: 1,
      borderColor: colors.border,
    },
    progressHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    progressTitle: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },
    progressCount: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.primary,
    },
    progressBar: {
      height: 6,
      backgroundColor: colors.border,
      borderRadius: 3,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      backgroundColor: colors.primary,
      borderRadius: 3,
    },
    generateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    generateButtonDisabled: {
      opacity: 0.5,
    },
    generateButtonText: {
      fontSize: 16,
      fontFamily: fonts.medium,
      color: colors.buttonText,
    },
    warningBox: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      backgroundColor: '#FEF3C7',
      padding: spacing.md,
      borderRadius: radius.md,
      gap: spacing.sm,
      marginBottom: spacing.lg,
    },
    warningText: {
      flex: 1,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: '#92400E',
      lineHeight: 18,
    },
    tasksList: {
      marginTop: spacing.xs,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: spacing.md,
    },
    taskCard: {
      backgroundColor: colors.white,
      borderRadius: radius.lg,
      padding: spacing.md,
      marginBottom: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    taskCardCompleted: {
      opacity: 0.7,
      backgroundColor: colors.background,
    },
    taskHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    taskTitle: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },
    taskTitleCompleted: {
      textDecorationLine: 'line-through',
      color: colors.textSecondary,
    },
    taskMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      marginLeft: 30,
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    taskMetaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
    },
    taskMetaText: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
    },
    priorityBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderRadius: radius.sm,
      gap: 4,
    },
    priorityText: {
      fontSize: 11,
      fontFamily: fonts.medium,
    },
    emptyState: {
      alignItems: 'center',
      paddingVertical: spacing.xl * 2,
      gap: spacing.sm,
    },
    emptyTitle: {
      fontSize: 18,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
      marginTop: spacing.md,
    },
    emptyDescription: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
      paddingHorizontal: spacing.lg,
    },
    // Modal styles
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'flex-end',
    },
    modalBackdrop: {
      flex: 1,
    },
    modalContent: {
      backgroundColor: colors.white,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      maxHeight: '80%',
      paddingBottom: 32,
    },
    modalHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: spacing.lg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    modalTitle: {
      flex: 1,
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginRight: spacing.md,
    },
    modalScroll: {
      padding: spacing.lg,
    },
    modalSection: {
      marginBottom: spacing.lg,
    },
    modalLabel: {
      fontSize: 12,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: spacing.xs,
    },
    modalValue: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },
    modalDescription: {
      fontSize: 15,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
      lineHeight: 22,
    },
    modalStatusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    editOptionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    editChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingVertical: spacing.xs,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.background,
    },
    editChipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    editChipText: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
    },
    editChipTextActive: {
      color: colors.primary,
    },
    editDateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.primary,
      borderRadius: radius.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
    },
    editDateText: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.primary,
    },
    editDateHint: {
      fontSize: 12,
      fontFamily: fonts.medium,
      color: colors.primary,
    },
    modalActionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primary,
      marginHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      gap: spacing.sm,
    },
    modalActionButtonCompleted: {
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalActionText: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.buttonText,
    },
    modalActionTextCompleted: {
      color: colors.textPrimary,
    },
    modalAskAiButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.primaryLight,
      marginHorizontal: spacing.lg,
      marginTop: spacing.sm,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      gap: spacing.sm,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    modalAskAiText: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.primary,
    },
    confirmOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    confirmDialog: {
      backgroundColor: colors.white,
      borderRadius: radius.lg,
      padding: spacing.lg,
      width: '100%',
      maxWidth: 320,
    },
    confirmTitle: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    confirmMessage: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      lineHeight: 20,
      marginBottom: spacing.lg,
    },
    confirmButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    confirmCancel: {
      flex: 1,
      padding: 12,
      borderRadius: radius.sm,
      alignItems: 'center',
      borderWidth: 1.5,
      borderColor: colors.border,
    },
    confirmCancelText: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },
    confirmAction: {
      flex: 1,
      padding: 12,
      borderRadius: radius.sm,
      alignItems: 'center',
      backgroundColor: colors.primary,
    },
    confirmActionText: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.buttonText,
    },
  });
}
