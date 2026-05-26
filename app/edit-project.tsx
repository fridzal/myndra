import { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Alert, KeyboardAvoidingView, Platform
} from 'react-native';
import Icon from '@/components/Icon';
import { ArrowLeft, Calendar as CalendarIcon, ChevronDown } from 'lucide-react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useColors, spacing, radius, fonts } from '@/constants/theme';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/services/firebase';
import Calendar from '@/components/Calendar';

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

function formatModalDate(date: Date) {
  return date.toLocaleDateString('sv-SE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export default function EditProjectScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const colors = useColors();
  const styles = createStyles(colors);
  
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    loadProject();
  }, [id]);

  async function loadProject() {
    if (!id || typeof id !== 'string') return;
    
    try {
      const docRef = doc(db, 'projects', id);
      const docSnap = await getDoc(docRef);
      
      if (docSnap.exists()) {
        const data = docSnap.data();
        setTitle(data.title || '');
        setSubject(data.subject || '');
        setDescription(data.description || '');
        setDeadline(data.deadline.toDate());
      }
    } catch (error) {
      console.error('Error loading project:', error);
      Alert.alert('Fel', 'Kunde inte ladda projektet.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!title.trim()) {
      setError('Titel krävs');
      return;
    }

    setSaving(true);
    setError('');

    try {
      if (id && typeof id === 'string') {
        const docRef = doc(db, 'projects', id);
        await updateDoc(docRef, {
          title: title.trim(),
          subject: subject || '',
          description: description.trim(),
          deadline: deadline,
        });

        Alert.alert('Sparat!', 'Projektet har uppdaterats.');
        router.back();
      }
    } catch (error) {
      console.error('Error updating project:', error);
      setError('Kunde inte spara projektet. Försök igen.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Icon icon={ArrowLeft} size={20} color={colors.primary} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Redigera projekt</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={colors.primary} size="large" />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Icon icon={ArrowLeft} size={20} color={colors.primary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Redigera projekt</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
        <Text style={styles.label}>Beskrivning</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          placeholder="Beskriv projektet och vad ni ska göra..."
          placeholderTextColor={colors.textSecondary}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={4}
          maxLength={500}
        />

        {/* Deadline */}
        <Text style={styles.label}>Deadline</Text>
        <TouchableOpacity 
          style={styles.dateButton} 
          onPress={() => setShowDatePicker(true)}
        >
          <Icon icon={CalendarIcon} size={18} color={colors.primary} />
          <Text style={styles.dateButtonText}>{formatModalDate(deadline)}</Text>
          <Icon icon={ChevronDown} size={14} color={colors.textSecondary} />
        </TouchableOpacity>

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {/* Spara-knapp */}
        <TouchableOpacity 
          style={[styles.saveButton, saving && styles.saveButtonDisabled]} 
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.buttonText} />
          ) : (
            <Text style={styles.saveButtonText}>Spara ändringar</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Kalender Modal */}
      <Calendar
        visible={showDatePicker}
        selectedDate={deadline}
        onSelectDate={(date) => setDeadline(date)}
        onClose={() => setShowDatePicker(false)}
        minimumDate={new Date()}
      />
    </View>
    </KeyboardAvoidingView>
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
      paddingTop: spacing.xl + 20,
      paddingBottom: spacing.md,
      backgroundColor: colors.white,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    backButton: { width: 40 },
    headerTitle: { fontSize: 18, fontFamily: fonts.bold, color: colors.textPrimary },
    scroll: { flex: 1 },
    content: { padding: spacing.lg, paddingBottom: 48 },
    loadingContainer: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    label: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
      marginBottom: spacing.sm,
      marginTop: spacing.md,
    },
    input: {
      backgroundColor: colors.white,
      borderRadius: radius.md,
      padding: spacing.md,
      fontSize: 15,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
      borderWidth: 1,
      borderColor: colors.border,
    },
    inputError: {
      borderColor: colors.error,
    },
    textArea: {
      minHeight: 100,
      textAlignVertical: 'top',
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
    },
    chip: {
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: colors.white,
      borderWidth: 1,
      borderColor: colors.border,
    },
    chipActive: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primary,
    },
    chipText: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
    },
    chipTextActive: {
      color: colors.primary,
      fontFamily: fonts.medium,
    },
    dateButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: colors.white,
      borderRadius: radius.md,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    dateButtonText: {
      flex: 1,
      fontSize: 15,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
    },
    errorText: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.error,
      marginTop: spacing.sm,
    },
    saveButton: {
      backgroundColor: colors.primary,
      borderRadius: radius.md,
      paddingVertical: 16,
      alignItems: 'center',
      marginTop: spacing.xl,
    },
    saveButtonDisabled: {
      opacity: 0.6,
    },
    saveButtonText: {
      fontSize: 16,
      fontFamily: fonts.bold,
      color: colors.buttonText,
    },
  });
}
