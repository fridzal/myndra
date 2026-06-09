// Temporary file - will replace overview.tsx
import { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, TextInput, Modal, KeyboardAvoidingView, Platform, Share
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import Icon from '@/components/Icon';
import {
  Pencil, SquarePen, Share2, LogOut, Trash2, X,
  ArrowLeft, Menu, Calendar, UsersRound, Info,
  FileText, FileType, Image, FileText as FileWord, File,
  Folders, Upload,
} from 'lucide-react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useAuthStore } from '@/store/authStore';
import { useColors, spacing, radius, fonts } from '@/constants/theme';
import { doc, getDoc, updateDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '@/services/firebase';
import { cancelProjectReminders } from '@/services/notifications';
import { useProjectId } from './_layout';
import Avatar from '@/components/Avatar';

type ProjectFile = {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedBy: string;
  uploadedAt: Date;
  downloadUrl: string;
};

type Project = {
  id: string;
  title: string;
  subject: string;
  description: string;
  deadline: Date;
  members: string[];
  createdBy: string;
  inviteCode: string;
  files?: ProjectFile[];
  aiDescription?: string;
};

export default function OverviewScreen() {
  const id = useProjectId();
  const router = useRouter();
  const { user } = useAuthStore();
  const colors = useColors();
  const styles = createStyles(colors);
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [deletingFileId, setDeletingFileId] = useState<string | null>(null);
  const [showDescriptionInput, setShowDescriptionInput] = useState(false);
  const [aiDescription, setAiDescription] = useState('');
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [memberNames, setMemberNames] = useState<{ [uid: string]: string }>({});
  const [showMenu, setShowMenu] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [confirmAction, setConfirmAction] = useState<'leave' | 'delete' | null>(null);
  const [showInfoDialog, setShowInfoDialog] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');
  const [infoTitle, setInfoTitle] = useState('');
  const [showDeleteFileDialog, setShowDeleteFileDialog] = useState(false);
  const [fileToDelete, setFileToDelete] = useState<ProjectFile | null>(null);

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;

      async function loadProject() {
        if (!id) {
          setLoading(false);
          return;
        }

        try {
          const docRef = doc(db, 'projects', id);
          const docSnap = await getDoc(docRef);

          if (docSnap.exists() && isMounted) {
            const data = docSnap.data();
            setProject({
              id: docSnap.id,
              title: data.title,
              subject: data.subject || '',
              description: data.description || '',
              deadline: data.deadline.toDate(),
              members: data.members || [],
              createdBy: data.createdBy,
              inviteCode: data.inviteCode,
              files: data.files || [],
              aiDescription: data.aiDescription || '',
            });
            setAiDescription(data.aiDescription || '');

            // Hämta medlemsnamn
            const names: { [uid: string]: string } = {};
            for (const uid of (data.members || [])) {
              const userDoc = await getDoc(doc(db, 'users', uid));
              if (userDoc.exists()) {
                names[uid] = userDoc.data().name || 'Okänd';
              }
            }
            setMemberNames(names);
          }
        } catch (error) {
          console.error('Error loading project:', error);
        } finally {
          if (isMounted) {
            setLoading(false);
          }
        }
      }

      loadProject();

      return () => {
        isMounted = false;
      };
    }, [id])
  );

  async function handleSaveDescription() {
    try {
      if (id) {
        const docRef = doc(db, 'projects', id);
        await updateDoc(docRef, {
          aiDescription: aiDescription.trim(),
        });

        setShowDescriptionInput(false);
        
        // Update local state
        setProject(prev => prev ? { ...prev, aiDescription: aiDescription.trim() } : null);
      }
    } catch (error) {
      console.error('Error saving description:', error);
      setInfoTitle('Fel');
      setInfoMessage('Kunde inte spara beskrivningen. Försök igen.');
      setShowInfoDialog(true);
    }
  }

  async function handlePickDocument() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', 'text/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const file = result.assets[0];
      
      // Validera filtyp
      const allowedTypes = ['application/pdf', 'image/', 'text/'];
      const mimeType = file.mimeType || '';
      const isAllowed = allowedTypes.some(t => mimeType.includes(t));
      
      if (!isAllowed) {
        setInfoTitle('Ogiltig filtyp');
        setInfoMessage('Endast PDF, bilder och textfiler är tillåtna. Försök med en annan fil.');
        setShowInfoDialog(true);
        return;
      }
      
      setUploading(true);
      
      try {
        const fileId = Date.now().toString();
        const fileName = `${fileId}_${file.name}`;
        const storageRef = ref(storage, `projects/${id}/files/${fileName}`);
        
        const response = await fetch(file.uri);
        const blob = await response.blob();
        
        const metadata = {
          contentType: file.mimeType || 'application/octet-stream',
          customMetadata: {
            originalName: file.name,
          }
        };
        
        await uploadBytes(storageRef, blob, metadata);
        const downloadUrl = await getDownloadURL(storageRef);
        
        const newFile: ProjectFile = {
          id: fileId,
          name: file.name,
          type: file.mimeType || 'unknown',
          size: file.size || 0,
          uploadedBy: user?.uid || '',
          uploadedAt: new Date(),
          downloadUrl: downloadUrl,
        };

        if (id) {
          const docRef = doc(db, 'projects', id);
          await updateDoc(docRef, {
            files: arrayUnion(newFile),
          });

          setProject(prev => prev ? {
            ...prev,
            files: [...(prev.files || []), newFile],
          } : null);
        }
      } catch (uploadError: any) {
        console.error('Error uploading file:', uploadError);
        setInfoTitle('Fel');
        setInfoMessage(`Kunde inte ladda upp filen: ${uploadError.message || 'Okänt fel'}`);
        setShowInfoDialog(true);
      }
    } catch (error) {
      console.error('Error picking document:', error);
      setInfoTitle('Fel');
      setInfoMessage('Kunde inte välja fil. Försök igen.');
      setShowInfoDialog(true);
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteFile(file: ProjectFile) {
    setFileToDelete(file);
    setShowDeleteFileDialog(true);
  }

  async function confirmDeleteFile() {
    if (!fileToDelete) return;
    
    setShowDeleteFileDialog(false);
    setDeletingFileId(fileToDelete.id);
    
    try {
      const storageRef = ref(storage, `projects/${id}/files/${fileToDelete.id}_${fileToDelete.name}`);
      await deleteObject(storageRef);

      if (id) {
        const docRef = doc(db, 'projects', id);
        await updateDoc(docRef, {
          files: arrayRemove(fileToDelete),
        });

        setProject(prev => prev ? {
          ...prev,
          files: (prev.files || []).filter(f => f.id !== fileToDelete.id),
        } : null);
      }
    } catch (error) {
      console.error('Error deleting file:', error);
      setInfoTitle('Fel');
      setInfoMessage('Kunde inte ta bort filen. Försök igen.');
      setShowInfoDialog(true);
    } finally {
      setDeletingFileId(null);
      setFileToDelete(null);
    }
  }

  function handleEditProject() {
    setShowMenu(false);
    router.push(`/edit-project?id=${id}` as any);
  }

  function handleLeaveProject() {
    setShowMenu(false);
    
    const isOwner = project?.createdBy === user?.uid;
    const hasOtherMembers = (project?.members.length || 0) > 1;
    
    if (isOwner && !hasOtherMembers) {
      setInfoTitle('Kan inte lämna');
      setInfoMessage('Du är den enda medlemmen i projektet. Ta bort projektet istället eller bjud in fler medlemmar först.');
      setShowInfoDialog(true);
      return;
    }
    
    setConfirmAction('leave');
    setShowConfirmDialog(true);
  }

  async function confirmLeaveProject() {
    setShowConfirmDialog(false);
    
    try {
      if (id && user?.uid) {
        const isOwner = project?.createdBy === user?.uid;
        const docRef = doc(db, 'projects', id);
        
        const updatedMembers = (project?.members || []).filter(m => m !== user.uid);
        
        const updates: any = {
          members: updatedMembers,
        };
        
        if (isOwner && updatedMembers.length > 0) {
          updates.createdBy = updatedMembers[0];
        }
        
        await updateDoc(docRef, updates);
        
        setInfoTitle('Lämnat');
        setInfoMessage('Du har lämnat projektet.');
        setShowInfoDialog(true);
        
        setTimeout(() => {
          router.replace('/(tabs)' as any);
        }, 1500);
      }
    } catch (error) {
      console.error('Error leaving project:', error);
      setInfoTitle('Fel');
      setInfoMessage('Kunde inte lämna projektet. Försök igen.');
      setShowInfoDialog(true);
    }
  }

  function handleDeleteProject() {
    setShowMenu(false);
    setConfirmAction('delete');
    setShowConfirmDialog(true);
  }

  async function confirmDeleteProject() {
    setShowConfirmDialog(false);
    
    try {
      if (id) {
        const docRef = doc(db, 'projects', id);
        
        await updateDoc(docRef, {
          deleted: true,
          deletedAt: new Date(),
        });
        
        cancelProjectReminders(id);
        router.replace('/(tabs)' as any);
      }
    } catch (error) {
      console.error('Error deleting project:', error);
      setInfoTitle('Fel');
      setInfoMessage('Kunde inte ta bort projektet. Försök igen.');
      setShowInfoDialog(true);
    }
  }

  function handleShareProject() {
    if (!project) return;
    setShowMenu(false);
    const msg = `🎓 Myndra\n\nJag bjuder in dig till projektet "${project.title}"\n\nInbjudningskod: ${project.inviteCode}\n\nLadda ner Myndra och ange koden för att gå med!`;
    Share.share({ message: msg }).catch(() => {});
  }

  const [kickMemberUid, setKickMemberUid] = useState<string | null>(null);

  async function handleKickMember(uid: string) {
    if (!id || !project) return;
    try {
      const updatedMembers = project.members.filter(m => m !== uid);
      
      // Ta bort den kickade från alla uppgifter
      const docRef = doc(db, 'projects', id);
      const docSnap = await getDoc(docRef);
      const data = docSnap.data();
      let updatedTasks = data?.aiTasks || [];
      if (updatedTasks.length > 0) {
        updatedTasks = updatedTasks.map((task: any) => {
          const assignedTo = Array.isArray(task.assignedTo) ? task.assignedTo : task.assignedTo ? [task.assignedTo] : [];
          return { ...task, assignedTo: assignedTo.filter((id: string) => id !== uid) };
        });
      }

      await updateDoc(docRef, { members: updatedMembers, aiTasks: updatedTasks });
      setProject({ ...project, members: updatedMembers });
      const newNames = { ...memberNames };
      delete newNames[uid];
      setMemberNames(newNames);
      setKickMemberUid(null);
    } catch (error) {
      console.error('Error kicking member:', error);
      setKickMemberUid(null);
    }
  }

  function handleShareDirect() {
    if (!project) return;
    const msg = `🎓 Myndra\n\nJag bjuder in dig till projektet "${project.title}"\n\nInbjudningskod: ${project.inviteCode}\n\nLadda ner Myndra och ange koden för att gå med!`;
    Share.share({ message: msg }).catch(() => {});
  }

  function formatFileSize(bytes: number) {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function getFileIcon(type: string) {
    if (type.includes('pdf')) return FileType;
    if (type.includes('image')) return Image;
    if (type.includes('word') || type.includes('document')) return FileWord;
    if (type.includes('text')) return FileText;
    return File;
  }

  function formatShortDate(date: Date) {
    return date.toLocaleDateString('sv-SE', {
      month: 'short',
      day: 'numeric',
    });
  }

  function daysUntil(date: Date) {
    const diff = date.getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </View>
    );
  }

  if (!project) {
    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>Projektet kunde inte hittas</Text>
        </View>
      </View>
    );
  }

  const days = daysUntil(project.deadline);

  return (
    <View style={styles.container}>
      {/* Meny Modal */}
      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay} 
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View style={styles.menuModal}>
            <TouchableOpacity style={styles.menuItem} onPress={handleEditProject}>
              <Icon icon={Pencil} size={18} color={colors.textPrimary} />
              <Text style={styles.menuItemText}>Redigera projekt</Text>
            </TouchableOpacity>

              <View style={styles.menuDivider} />

              <TouchableOpacity style={styles.menuItem} onPress={handleLeaveProject}>
                <Icon icon={LogOut} size={18} color={colors.error} />
                <Text style={[styles.menuItemText, { color: colors.error }]}>Lämna projekt</Text>
              </TouchableOpacity>

              {project && project.createdBy === user?.uid && (
                <TouchableOpacity style={styles.menuItem} onPress={handleDeleteProject}>
                  <Icon icon={Trash2} size={18} color={colors.error} />
                  <Text style={[styles.menuItemText, { color: colors.error }]}>Ta bort projekt</Text>
                </TouchableOpacity>
              )}

              <View style={styles.menuDivider} />

              <TouchableOpacity style={styles.menuItem} onPress={() => setShowMenu(false)}>
                <Text style={[styles.menuItemText, { textAlign: 'center', flex: 1 }]}>Avbryt</Text>
              </TouchableOpacity>
            </View>
        </TouchableOpacity>
      </Modal>

      {/* Bekräftelsedialog */}
      <Modal
        visible={showConfirmDialog}
        transparent
        animationType="fade"
        onRequestClose={() => setShowConfirmDialog(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>
              {confirmAction === 'delete' ? 'Ta bort projekt' : 'Lämna projekt'}
            </Text>
            <Text style={styles.confirmMessage}>
              {confirmAction === 'delete' 
                ? 'Är du säker på att du vill ta bort detta projekt? Detta kan inte ångras.'
                : project?.createdBy === user?.uid
                  ? 'Du är ägare av projektet. Om du lämnar kommer ägarskapet att överföras till nästa medlem.'
                  : 'Är du säker på att du vill lämna detta projekt?'
              }
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity 
                style={styles.confirmCancelButton}
                onPress={() => setShowConfirmDialog(false)}
              >
                <Text style={styles.confirmCancelText}>Avbryt</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.confirmActionButton}
                onPress={() => {
                  if (confirmAction === 'delete') {
                    confirmDeleteProject();
                  } else {
                    confirmLeaveProject();
                  }
                }}
              >
                <Text style={styles.confirmActionText}>
                  {confirmAction === 'delete' ? 'Ta bort' : 'Lämna'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Info-dialog */}
      <Modal
        visible={showInfoDialog}
        transparent
        animationType="fade"
        onRequestClose={() => setShowInfoDialog(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>{infoTitle}</Text>
            <Text style={styles.confirmMessage}>{infoMessage}</Text>
            <TouchableOpacity 
              style={[styles.confirmActionButton, { backgroundColor: colors.primary }]}
              onPress={() => setShowInfoDialog(false)}
            >
              <Text style={styles.confirmActionText}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Radera fil-dialog */}
      <Modal
        visible={showDeleteFileDialog}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteFileDialog(false)}
      >
        <View style={styles.confirmOverlay}>
          <View style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>Ta bort fil</Text>
            <Text style={styles.confirmMessage}>
              Vill du ta bort {fileToDelete?.name}? Detta kan inte ångras.
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity 
                style={styles.confirmCancelButton}
                onPress={() => {
                  setShowDeleteFileDialog(false);
                  setFileToDelete(null);
                }}
              >
                <Text style={styles.confirmCancelText}>Avbryt</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.confirmActionButton}
                onPress={confirmDeleteFile}
              >
                <Text style={styles.confirmActionText}>Ta bort</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Beskrivnings-modal */}
      <Modal
        visible={showDescriptionInput}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDescriptionInput(false)}
      >
        <KeyboardAvoidingView style={styles.descriptionModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity 
            style={styles.descriptionModalBackdrop}
            activeOpacity={1}
            onPress={() => setShowDescriptionInput(false)}
          />
          <View style={styles.descriptionModalContent}>
            <View style={styles.descriptionModalHeader}>
              <Text style={styles.descriptionModalTitle}>Beskriv uppgiften</Text>
              <TouchableOpacity onPress={() => setShowDescriptionInput(false)}>
                <Icon icon={X} size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            
            <Text style={styles.descriptionLabel}>Beskriv uppgiften för AI:n</Text>
            <TextInput
              style={styles.descriptionInput}
              placeholder="Beskriv vad uppgiften går ut på, vilka krav som finns o.s.v..."
              placeholderTextColor={colors.textSecondary}
              value={aiDescription}
              onChangeText={setAiDescription}
              multiline
              numberOfLines={8}
              textAlignVertical="top"
            />
            
            <View style={styles.descriptionActions}>
              <TouchableOpacity 
                style={styles.cancelButton}
                onPress={() => setShowDescriptionInput(false)}
              >
                <Text style={styles.cancelButtonText}>Avbryt</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={styles.saveButton}
                onPress={handleSaveDescription}
              >
                <Text style={styles.saveButtonText}>Spara</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Medlemsmodal */}
      <Modal visible={showMembersModal} transparent animationType="fade" onRequestClose={() => setShowMembersModal(false)}>
        <TouchableOpacity style={styles.confirmOverlay} activeOpacity={1} onPress={() => setShowMembersModal(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>Medlemmar</Text>
            {project && project.members.map((uid) => (
              <View key={uid} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, gap: 10 }}>
                <Avatar name={memberNames[uid] || '?'} size={32} />
                <Text style={{ flex: 1, fontSize: 15, fontFamily: 'DMSans_500Medium', color: colors.textPrimary }}>
                  {memberNames[uid] || 'Laddar...'}
                </Text>
                {uid === project.createdBy && (
                  <Text style={{ fontSize: 11, fontFamily: 'DMSans_500Medium', color: colors.primary, backgroundColor: colors.primaryLight, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>Ägare</Text>
                )}
                {user?.uid === project.createdBy && uid !== project.createdBy && (
                  <TouchableOpacity onPress={() => setKickMemberUid(uid)} style={{ padding: 4 }}>
                    <Icon icon={X} size={16} color={colors.error} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
            <TouchableOpacity 
              style={{ marginTop: 16, padding: 14, borderRadius: 8, alignItems: 'center', borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.background }} 
              onPress={() => setShowMembersModal(false)}
            >
              <Text style={{ fontSize: 15, fontFamily: fonts.medium, color: colors.textPrimary }}>Stäng</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* Kicka medlem-modal */}
      <Modal visible={!!kickMemberUid} transparent animationType="fade" onRequestClose={() => setKickMemberUid(null)}>
        <TouchableOpacity style={styles.confirmOverlay} activeOpacity={1} onPress={() => setKickMemberUid(null)}>
          <View style={styles.confirmDialog}>
            <Text style={styles.confirmTitle}>Ta bort medlem</Text>
            <Text style={styles.confirmMessage}>
              Vill du ta bort {kickMemberUid ? (memberNames[kickMemberUid] || 'medlem') : ''} från projektet? Deras tilldelade uppgifter kommer att omfördelas.
            </Text>
            <View style={styles.confirmButtons}>
              <TouchableOpacity style={styles.confirmCancelButton} onPress={() => setKickMemberUid(null)}>
                <Text style={styles.confirmCancelText}>Avbryt</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.confirmActionButton} onPress={() => kickMemberUid && handleKickMember(kickMemberUid)}>
                <Text style={styles.confirmActionText}>Ta bort</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        {/* Tillbaka-knapp */}
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Icon icon={ArrowLeft} size={20} color={colors.primary} />
        </TouchableOpacity>

        {/* Header med titel och meny */}
        <View style={styles.titleRow}>
          <Text style={styles.title}>{project.title}</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <TouchableOpacity style={styles.menuButton} onPress={() => setShowMembersModal(true)}>
              <Icon icon={UsersRound} size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuButton} onPress={handleShareDirect}>
              <Icon icon={Share2} size={20} color={colors.textPrimary} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.menuButton} onPress={() => setShowMenu(true)}>
              <Text style={{ fontSize: 24, color: colors.textPrimary, lineHeight: 24 }}>···</Text>
            </TouchableOpacity>
          </View>
        </View>
        
        {/* Ämne och taggar */}
        <View style={styles.metaRow}>
          {project.subject && (
            <View style={styles.tag}>
              <Text style={styles.tagText}>{project.subject}</Text>
            </View>
          )}
          
          <View style={styles.tagsRow}>
            <View style={styles.tag}>
              <Icon icon={Calendar} size={12} color={colors.primary} />
              <Text style={styles.tagText}>
                {formatShortDate(project.deadline)}, {days <= 0 ? 'Förfallen' : `${days} dagar kvar`}
              </Text>
            </View>
            
            <View style={styles.tag}>
              <Icon icon={UsersRound} size={12} color={colors.primary} />
              <Text style={styles.tagText}>{project.members.length}</Text>
            </View>
          </View>
        </View>

        {/* Beskrivning */}
        {project.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Beskrivning</Text>
            <Text style={styles.description}>{project.description}</Text>
          </View>
        )}

        {/* Inbjudningskod */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Inbjudningskod</Text>
          <View style={styles.inviteCodeCard}>
            <Text style={styles.inviteCode}>{project.inviteCode}</Text>
            <Text style={styles.inviteCodeDesc}>Dela denna kod med andra för att bjuda in dem</Text>
          </View>
        </View>

        {/* Filer och dokument */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Filer & Dokument</Text>
          
          <View style={styles.filesCard}>
            <View style={styles.infoBox}>
              <Icon icon={Info} size={16} color={colors.primary} />
              <Text style={styles.infoBoxText}>
                Ladda upp filer eller beskriv uppgiften direkt. AI:n analyserar informationen för att förstå uppgiften bättre.{'\n'}Tillåtna filtyper: PDF, bilder och textfiler.
              </Text>
            </View>

            {/* Visa sparad beskrivning */}
            {!showDescriptionInput && project.aiDescription && (
              <View style={styles.savedDescriptionCard}>
                <View style={styles.savedDescriptionHeader}>
                  <Icon icon={FileText} size={16} color={colors.primary} />
                  <Text style={styles.savedDescriptionTitle}>AI-beskrivning</Text>
                  <TouchableOpacity onPress={() => setShowDescriptionInput(true)}>
                    <Icon icon={SquarePen} size={14} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <Text style={styles.savedDescriptionText} numberOfLines={3} ellipsizeMode="tail">
                  {project.aiDescription}
                </Text>
              </View>
            )}

            {project.files && project.files.length > 0 ? (
              <View style={styles.filesList}>
                {project.files.map((file) => (
                  <View key={file.id} style={styles.fileItem}>
                    <Icon icon={getFileIcon(file.type)} size={24} color={colors.primary} />
                    <View style={styles.fileInfo}>
                      <Text style={styles.fileName} numberOfLines={1}>{file.name}</Text>
                      <Text style={styles.fileSize}>{formatFileSize(file.size)}</Text>
                    </View>
                    <TouchableOpacity 
                      style={styles.fileAction}
                      onPress={() => handleDeleteFile(file)}
                      disabled={deletingFileId === file.id}
                    >
                      {deletingFileId === file.id ? (
                        <ActivityIndicator size="small" color={colors.error} />
                      ) : (
                        <Icon icon={Trash2} size={16} color={colors.error} />
                      )}
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            ) : !project.aiDescription ? (
              <View style={styles.emptyFiles}>
                <Icon icon={Folders} size={48} color={colors.border} />
                <Text style={styles.emptyFilesText}>Inga filer uppladdade ännu</Text>
                <Text style={styles.emptyFilesDesc}>Ladda upp filer eller beskriv uppgiften för AI:n</Text>
              </View>
            ) : null}

            {/* Knappar */}
            <View style={styles.actionButtons}>
              <TouchableOpacity 
                style={styles.describeButton} 
                onPress={() => setShowDescriptionInput(true)}
              >
                <Icon icon={SquarePen} size={14} color={colors.buttonText} />
                <Text style={styles.describeButtonText}>Beskriv uppgift</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.uploadButtonCenter} 
                onPress={handlePickDocument}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator size="small" color={colors.buttonText} />
                ) : (
                  <>
                    <Icon icon={Upload} size={14} color={colors.buttonText} />
                    <Text style={styles.uploadButtonText}>Ladda upp</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

// Styles will be in next message due to length

function createStyles(colors: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: 48 },
    backButton: {
      padding: spacing.xs,
      marginBottom: spacing.md,
      alignSelf: 'flex-start',
    },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
    },
    emptyText: {
      fontSize: 16,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    titleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: spacing.sm,
    },
    title: {
      flex: 1,
      fontSize: 22,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginRight: spacing.sm,
    },
    menuButton: {
      padding: spacing.sm,
      marginLeft: spacing.sm,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
      gap: spacing.md,
      flexWrap: 'wrap',
    },
    tagsRow: {
      flexDirection: 'row',
      gap: spacing.xs,
      flexShrink: 0,
    },
    tag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.primaryLight,
      paddingVertical: 4,
      paddingHorizontal: spacing.sm,
      borderRadius: 999,
    },
    tagText: {
      fontSize: 12,
      fontFamily: fonts.medium,
      color: colors.primary,
    },
    section: {
      marginTop: spacing.md,
    },
    sectionTitle: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    description: {
      fontSize: 15,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
      lineHeight: 22,
      marginTop: spacing.sm,
    },
    inviteCodeCard: {
      backgroundColor: colors.white,
      borderRadius: radius.md,
      padding: spacing.lg,
      alignItems: 'center',
      marginTop: spacing.sm,
    },
    inviteCode: {
      fontSize: 32,
      fontFamily: fonts.bold,
      color: colors.primary,
      letterSpacing: 4,
      marginBottom: spacing.sm,
    },
    inviteCodeDesc: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    filesCard: {
      backgroundColor: colors.white,
      borderRadius: radius.md,
      padding: spacing.lg,
    },
    infoBox: {
      flexDirection: 'row',
      gap: spacing.sm,
      backgroundColor: colors.primaryLight,
      padding: spacing.md,
      borderRadius: radius.sm,
      marginBottom: spacing.xs,
    },
    infoBoxText: {
      flex: 1,
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.primary,
      lineHeight: 18,
    },
    savedDescriptionCard: {
      marginTop: spacing.md,
      marginBottom: spacing.sm,
      padding: spacing.md,
      backgroundColor: colors.background,
      borderRadius: radius.md,
    },
    savedDescriptionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginBottom: spacing.sm,
    },
    savedDescriptionTitle: {
      flex: 1,
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.primary,
    },
    savedDescriptionText: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
      lineHeight: 20,
    },
    filesList: {
      gap: spacing.sm,
    },
    fileItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.md,
      backgroundColor: colors.background,
      borderRadius: radius.sm,
    },
    fileInfo: {
      flex: 1,
    },
    fileName: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    fileSize: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
    },
    fileAction: {
      padding: spacing.sm,
    },
    emptyFiles: {
      alignItems: 'center',
      paddingVertical: spacing.xl,
      gap: spacing.xs,
    },
    emptyFilesText: {
      fontSize: 15,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      marginTop: spacing.sm,
    },
    emptyFilesDesc: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      textAlign: 'center',
    },
    actionButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
      justifyContent: 'center',
    },
    describeButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      backgroundColor: colors.primary,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: radius.md,
    },
    describeButtonText: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.buttonText,
    },
    uploadButtonCenter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      backgroundColor: colors.primary,
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: radius.md,
    },
    uploadButtonText: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.buttonText,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-end',
    },
    menuModal: {
      backgroundColor: colors.white,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.xl,
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.lg,
    },
    menuItemText: {
      fontSize: 16,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },
    menuDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: spacing.sm,
    },
    confirmOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.lg,
    },
    confirmDialog: {
      backgroundColor: colors.white,
      borderRadius: radius.lg,
      padding: spacing.lg,
      width: '100%',
      maxWidth: 400,
    },
    confirmTitle: {
      fontSize: 18,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    confirmMessage: {
      fontSize: 15,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      lineHeight: 22,
      marginBottom: spacing.lg,
    },
    confirmButtons: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    confirmCancelButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      alignItems: 'center',
    },
    confirmCancelText: {
      fontSize: 16,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },
    confirmActionButton: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: radius.md,
      backgroundColor: colors.error,
      alignItems: 'center',
    },
    confirmActionText: {
      fontSize: 16,
      fontFamily: fonts.medium,
      color: '#FFFFFF',
    },
    descriptionModalOverlay: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    descriptionModalBackdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },
    descriptionModalContent: {
      backgroundColor: colors.white,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      padding: spacing.lg,
      maxHeight: '80%',
    },
    descriptionModalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.lg,
    },
    descriptionModalTitle: {
      fontSize: 20,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
    },
    descriptionLabel: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
    },
    descriptionInput: {
      backgroundColor: colors.white,
      borderRadius: radius.sm,
      padding: spacing.md,
      fontSize: 15,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
      minHeight: 120,
      borderWidth: 1,
      borderColor: colors.border,
    },
    descriptionActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.md,
      justifyContent: 'flex-end',
    },
    cancelButton: {
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: radius.full,
      backgroundColor: colors.background,
    },
    cancelButtonText: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
    },
    saveButton: {
      paddingVertical: 10,
      paddingHorizontal: 20,
      borderRadius: radius.full,
      backgroundColor: colors.primary,
    },
    saveButtonText: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: '#FFFFFF',
    },
  });
}
