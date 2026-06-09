import { useState, useCallback, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator, Animated, Keyboard, Pressable,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Bot, Send, Users, X } from 'lucide-react-native';
import Icon from '@/components/Icon';
import { useProjectId } from './_layout';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import { useColors, spacing, radius, fonts } from '@/constants/theme';
import { doc, getDoc, collection, addDoc, query, orderBy, onSnapshot, serverTimestamp, setDoc, deleteField, updateDoc } from 'firebase/firestore';
import { db } from '@/services/firebase';
import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI('AIzaSyBxszIE8krR6xb7EfD9VJHNNy26kYlT8zI');

type LinkedTask = {
  id: string;
  title: string;
  description: string;
};

type Message = {
  id: string;
  text: string;
  senderId: string;
  senderName: string;
  timestamp: Date;
  isAI?: boolean;
  isSystem?: boolean;
  linkedTask?: LinkedTask;
  reactions?: { [emoji: string]: string[] }; // emoji -> array of user uids
};

type Tab = 'group' | 'ai';

function TypingDot({ delay, colors }: { delay: number; colors: any }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(anim, { toValue: -4, duration: 200, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.delay(400 - delay),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Animated.View
      style={{
        width: 7,
        height: 7,
        borderRadius: 3.5,
        backgroundColor: colors.textPrimary,
        transform: [{ translateY: anim }],
      }}
    />
  );
}

function ReactionPickerAnimated({ children }: { children: React.ReactNode }) {
  const scale = useRef(new Animated.Value(0.5)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 100, friction: 8 }),
      Animated.timing(opacity, { toValue: 1, duration: 100, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ transform: [{ scale }], opacity }}>
      {children}
    </Animated.View>
  );
}

export default function ChatScreen() {
  const id = useProjectId();
  const { user, userName } = useAuthStore();
  const { clearUnread, setChatActive } = useChatStore();
  const colors = useColors();
  const styles = createStyles(colors);
  const params = useLocalSearchParams();
  const groupScrollRef = useRef<ScrollView>(null);
  const aiScrollRef = useRef<ScrollView>(null);

  const [activeTab, setActiveTab] = useState<Tab>(params.taskId ? 'ai' : 'group');
  const [message, setMessage] = useState('');
  const [groupMessages, setGroupMessages] = useState<Message[]>([]);
  const [aiMessages, setAiMessages] = useState<Message[]>([]);
  const [sending, setSending] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [projectContext, setProjectContext] = useState('');
  const [linkedTask, setLinkedTask] = useState<LinkedTask | null>(null);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [reactionMessageId, setReactionMessageId] = useState<string | null>(null);
  const [emojiPickingMsgId, setEmojiPickingMsgId] = useState<string | null>(null);
  const emojiInputRef = useRef<any>(null);
  const pendingReactionMsgId = useRef<string | null>(null);
  const typingTimeout = useRef<any>(null);

  const REACTIONS = ['👍', '❤️', '😂', '😳', '😢', '❓'];

  // Ladda projektkontext och hantera länkad uppgift
  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      clearUnread(id);
      setChatActive(true, id);

      return () => { setChatActive(false); };

      async function loadContext() {
        const docRef = doc(db, 'projects', id!);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          
          // Hämta alla medlemmars profiler
          const memberDetails: string[] = [];
          for (const uid of (data.members || [])) {
            const userDoc = await getDoc(doc(db, 'users', uid));
            if (userDoc.exists()) {
              const u = userDoc.data();
              memberDetails.push(`  - ${u.name || 'Okänd'} (uid: ${uid})${u.strengths?.length ? ', styrkor: ' + u.strengths.join(', ') : ''}${u.interests?.length ? ', intressen: ' + u.interests.join(', ') : ''}${u.workStyle ? ', arbetsstil: ' + u.workStyle : ''}`);
            }
          }

          let context = `PROJEKTINFORMATION:
Titel: ${data.title}
Ämne: ${data.subject || 'Ej angivet'}
Beskrivning: ${data.description || 'Ingen'}
AI-beskrivning av uppgiften: ${data.aiDescription || 'Ingen'}
Deadline: ${data.deadline?.toDate().toLocaleDateString('sv-SE') || 'Ej satt'}
Inbjudningskod: ${data.inviteCode || ''}

MEDLEMMAR:
${memberDetails.join('\n')}`;

          // Filer
          if (data.files && data.files.length > 0) {
            context += '\n\nUPPLADDADE FILER:';
            data.files.forEach((f: any) => {
              context += `\n  - ${f.name} (${f.type}, ${f.size} bytes)`;
            });
          }

          // Uppgifter
          if (data.aiTasks && data.aiTasks.length > 0) {
            const memberNames: { [uid: string]: string } = {};
            for (const uid of (data.members || [])) {
              const userDoc = await getDoc(doc(db, 'users', uid));
              if (userDoc.exists()) {
                memberNames[uid] = userDoc.data().name || 'Okänd';
              }
            }
            
            context += '\n\nUPPGIFTER:';
            data.aiTasks.forEach((task: any, i: number) => {
              const assignedUids = Array.isArray(task.assignedTo) ? task.assignedTo : task.assignedTo ? [task.assignedTo] : [];
              const assignedName = assignedUids.length > 0 ? assignedUids.map((uid: string) => memberNames[uid] || 'Okänd').join(', ') : 'Ej tilldelad';
              context += `\n  ${i + 1}. ${task.title}`;
              context += `\n     Beskrivning: ${task.description}`;
              context += `\n     Tilldelad: ${assignedName}`;
              context += `\n     Deadline: ${task.deadline}`;
              context += `\n     Prioritet: ${task.priority}`;
              context += `\n     Status: ${task.completed ? 'Klar' : 'Ej klar'}`;
            });
          }
          
          setProjectContext(context);
        }
      }
      loadContext();

      // Om vi kom hit med en länkad uppgift
      if (params.taskId && params.taskTitle) {
        setActiveTab('ai');
        setLinkedTask({
          id: params.taskId as string,
          title: decodeURIComponent(params.taskTitle as string),
          description: params.taskDesc ? decodeURIComponent(params.taskDesc as string) : '',
        });
      }
    }, [id])
  );

  // Hantera länkad uppgift från params
  useEffect(() => {
    if (params.taskId && params.taskTitle) {
      setActiveTab('ai');
      setLinkedTask({
        id: params.taskId as string,
        title: decodeURIComponent(params.taskTitle as string),
        description: params.taskDesc ? decodeURIComponent(params.taskDesc as string) : '',
      });
    }
  }, [params.taskId, params.taskTitle]);

  // Lyssna på gruppmeddelanden
  useEffect(() => {
    if (!id) return;

    const messagesRef = collection(db, 'projects', id, 'messages');
    const q = query(messagesRef, orderBy('timestamp', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs: Message[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        msgs.push({
          id: doc.id,
          text: data.text,
          senderId: data.senderId,
          senderName: data.senderName,
          timestamp: data.timestamp?.toDate() || new Date(),
          isSystem: data.isSystem || false,
          reactions: data.reactions || {},
        });
      });
      setGroupMessages(msgs);
    });

    return unsubscribe;
  }, [id]);

  // Lyssna på typing-status
  useEffect(() => {
    if (!id || !user) return;

    const typingRef = doc(db, 'projects', id, 'meta', 'typing');
    const unsubscribe = onSnapshot(typingRef, (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        const now = Date.now();
        // Visa bara användare som skrivit senaste 3 sekunderna
        const active = Object.entries(data)
          .filter(([uid, timestamp]) => uid !== user!.uid && now - (timestamp as number) < 3000)
          .map(([uid]) => data[uid + '_name'] || 'Någon');
        setTypingUsers(active);
      } else {
        setTypingUsers([]);
      }
    });

    return unsubscribe;
  }, [id, user]);

  // Lyssna på AI-meddelanden i realtid (privat per användare)
  useEffect(() => {
    if (!id || !user) return;

    const aiMessagesRef = collection(db, 'projects', id, 'aiChats', user.uid, 'messages');
    const q = query(aiMessagesRef, orderBy('timestamp', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs: Message[] = [];
      snapshot.forEach((doc) => {
        const data = doc.data();
        msgs.push({
          id: doc.id,
          text: data.text,
          senderId: data.senderId,
          senderName: data.senderName,
          timestamp: data.timestamp?.toDate() || new Date(),
          isAI: data.isAI || false,
          linkedTask: data.linkedTask || undefined,
        });
      });
      setAiMessages(msgs);
    });

    return unsubscribe;
  }, [id, user]);
  const prevGroupCount = useRef(groupMessages.length);
  const prevAiCount = useRef(aiMessages.length);

  useEffect(() => {
    // Scrolla bara vid nya meddelanden eller typing, inte vid reaktioner
    if (groupMessages.length > prevGroupCount.current || typingUsers.length > 0) {
      setTimeout(() => {
        groupScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
    prevGroupCount.current = groupMessages.length;
  }, [groupMessages.length, typingUsers]);

  useEffect(() => {
    if (aiMessages.length > prevAiCount.current) {
      setTimeout(() => {
        aiScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
    prevAiCount.current = aiMessages.length;
  }, [aiMessages.length]);

  // Scrolla ner när tangentbordet öppnas
  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => {
        if (activeTab === 'group') {
          groupScrollRef.current?.scrollToEnd({ animated: true });
        } else {
          aiScrollRef.current?.scrollToEnd({ animated: true });
        }
      }, 100);
    });
    return () => sub.remove();
  }, [activeTab]);

  async function handleReaction(messageId: string, emoji: string) {
    if (!id || !user) return;
    setReactionMessageId(null);

    try {
      const msgRef = doc(db, 'projects', id, 'messages', messageId);
      const msgDoc = await getDoc(msgRef);
      if (!msgDoc.exists()) return;

      const data = msgDoc.data();
      const reactions: { [key: string]: string[] } = { ...(data.reactions || {}) };
      const users: string[] = reactions[emoji] || [];

      if (users.includes(user.uid)) {
        const updated = users.filter((uid: string) => uid !== user.uid);
        if (updated.length === 0) {
          delete reactions[emoji];
        } else {
          reactions[emoji] = updated;
        }
      } else {
        reactions[emoji] = [...users, user.uid];
      }

      // Spara hela reactions-objektet (ersätt helt)
      await updateDoc(msgRef, { reactions: reactions });
    } catch (e) {
      console.error('Error adding reaction:', e);
    }
  }

  async function handleSendGroup() {
    if (!message.trim() || !id || !user) return;

    // Rensa typing-status
    const typingRef = doc(db, 'projects', id, 'meta', 'typing');
    setDoc(typingRef, { [user.uid]: deleteField(), [user.uid + '_name']: deleteField() }, { merge: true });

    const text = message.trim();
    setMessage('');
    setSending(true);

    try {
      const messagesRef = collection(db, 'projects', id, 'messages');
      await addDoc(messagesRef, {
        text,
        senderId: user.uid,
        senderName: userName || 'Okänd',
        timestamp: serverTimestamp(),
      });
    } catch (error) {
      console.error('Error sending message:', error);
    } finally {
      setSending(false);
    }
  }

  async function buildPromptWithFiles(textPrompt: string, projectId: string) {
    // Hämta projektets filer
    const docRef = doc(db, 'projects', projectId);
    const docSnap = await getDoc(docRef);
    const files = docSnap.exists() ? (docSnap.data().files || []) : [];

    if (files.length === 0 || Platform.OS === 'web') {
      // På web kan vi inte ladda filer pga CORS — skicka bara text
      return textPrompt;
    }

    // Bygg multimodal content med filer
    const parts: any[] = [{ text: textPrompt }];

    for (const file of files) {
      try {
        // Ladda ner filen som base64
        const response = await fetch(file.downloadUrl);
        const blob = await response.blob();
        
        // Konvertera blob till base64
        const base64 = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1]); // Ta bort "data:...;base64," prefixet
          };
          reader.readAsDataURL(blob);
        });

        // Bestäm MIME-typ
        const mimeType = file.type || 'application/octet-stream';
        
        // Gemini stödjer: PDF, bilder, text
        if (mimeType.includes('pdf') || mimeType.includes('image') || mimeType.includes('text')) {
          parts.push({
            inlineData: {
              mimeType,
              data: base64,
            },
          });
          parts.push({ text: `[Ovanstående är innehållet i filen "${file.name}"]` });
        }
      } catch (err) {
        console.log('Could not load file:', file.name, err);
      }
    }

    return { contents: [{ role: 'user', parts }] };
  }

  async function handleSendAI() {
    if (!message.trim() && !linkedTask) return;
    if (!id || !user) return;

    const text = message.trim();
    setMessage('');
    const taskAttachment = linkedTask;
    setLinkedTask(null);

    // Spara användarens meddelande till Firestore (privat per användare)
    const aiMessagesRef = collection(db, 'projects', id, 'aiChats', user.uid, 'messages');
    await addDoc(aiMessagesRef, {
      text: text || 'Berätta mer om denna uppgift',
      senderId: user.uid,
      senderName: userName || 'Du',
      timestamp: serverTimestamp(),
      isAI: false,
      linkedTask: taskAttachment || null,
    });

    setAiThinking(true);

    try {
      // Ladda färsk projektkontext varje gång
      let freshContext = '';
      const docRef = doc(db, 'projects', id);
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const data = docSnap.data();
        
        const memberDetails: string[] = [];
        const memberNames: { [uid: string]: string } = {};
        for (const uid of (data.members || [])) {
          const userDoc = await getDoc(doc(db, 'users', uid));
          if (userDoc.exists()) {
            const u = userDoc.data();
            memberNames[uid] = u.name || 'Okänd';
            memberDetails.push(`  - ${u.name || 'Okänd'} (uid: ${uid})${u.strengths?.length ? ', styrkor: ' + u.strengths.join(', ') : ''}${u.interests?.length ? ', intressen: ' + u.interests.join(', ') : ''}${u.workStyle ? ', arbetsstil: ' + u.workStyle : ''}`);
          }
        }

        freshContext = `PROJEKTINFORMATION:
Titel: ${data.title}
Ämne: ${data.subject || 'Ej angivet'}
Beskrivning: ${data.description || 'Ingen'}
AI-beskrivning av uppgiften: ${data.aiDescription || 'Ingen'}
Deadline: ${data.deadline?.toDate().toLocaleDateString('sv-SE') || 'Ej satt'}`;

        if (data.files && data.files.length > 0) {
          freshContext += '\n\nUPPLADDADE FILER (innehållet bifogas separat):';
          data.files.forEach((f: any) => {
            freshContext += `\n  - ${f.name} (${f.type})`;
          });
        }

        if (data.aiTasks && data.aiTasks.length > 0) {
          freshContext += '\n\nUPPGIFTER:';
          data.aiTasks.forEach((task: any, i: number) => {
            const assignedUids = Array.isArray(task.assignedTo) ? task.assignedTo : task.assignedTo ? [task.assignedTo] : [];
            const assignedName = assignedUids.length > 0 ? assignedUids.map((uid: string) => memberNames[uid] || 'Okänd').join(', ') : 'Ej tilldelad';
            freshContext += `\n  ${i + 1}. ${task.title} — ${task.description} (tilldelad: ${assignedName}, deadline: ${task.deadline}, prioritet: ${task.priority}, status: ${task.completed ? 'klar' : 'ej klar'})`;
          });
        }

        freshContext += `\n\nMEDLEMMAR:\n${memberDetails.join('\n')}`;
      }

      const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

      const chatHistory = aiMessages.slice(-10).map(m => `${m.isAI ? 'AI' : 'Användare'}: ${m.text}`).join('\n');

      let taskContext = '';
      if (taskAttachment) {
        taskContext = `\n\nAnvändaren frågar om följande uppgift som är tilldelad till dem:\nTitel: ${taskAttachment.title}\nBeskrivning: ${taskAttachment.description}\nDenna uppgift är användarens eget ansvar.`;
      }

      const prompt = `Du är en hjälpsam AI-assistent för ett skolprojekt. Svara kort och koncist på svenska.

VIKTIGA REGLER:
- Svara ENBART baserat på informationen nedan. Hitta ALDRIG på information som inte finns i kontexten.
- Om du inte vet svaret, säg att du inte har den informationen och föreslå att användaren lägger till mer detaljer i projektbeskrivningen.
- Ge konkreta, personliga råd till användaren.
- När du rekommenderar resurser (artiklar, hemsidor, verktyg, program): rekommendera BARA välkända, etablerade källor som du är säker på existerar. Ange aldrig påhittade URLs. Förklara kort varför källan är pålitlig. Prioritera officiell dokumentation, akademiska källor, och välkända verktyg.
- Om du inte kan ge en specifik länk, beskriv istället vad användaren ska söka efter och var (t.ex. "Sök på Google Scholar efter..." eller "Kolla officiella dokumentationen för...").

Användaren som frågar heter: ${userName || 'Okänd'}

${freshContext}${taskContext}

Tidigare konversation:
${chatHistory}

Användare: ${text || 'Berätta mer om denna uppgift'}

VIKTIGT: Om användaren frågar om en specifik uppgift som är tilldelad till dem, ge råd som riktar sig till dem personligen. Föreslå inte att de ska delegera till andra — uppgiften är deras ansvar. Ge konkreta steg för hur just de kan börja och genomföra uppgiften.`;

      const result = await model.generateContent(await buildPromptWithFiles(prompt, id));
      const response = result.response.text();

      // Spara AI-svaret till Firestore
      await addDoc(aiMessagesRef, {
        text: response,
        senderId: 'ai',
        senderName: 'AI-assistent',
        timestamp: serverTimestamp(),
        isAI: true,
      });
    } catch (error) {
      console.error('Error getting AI response:', error);
      await addDoc(aiMessagesRef, {
        text: 'Kunde inte få svar just nu. Försök igen.',
        senderId: 'ai',
        senderName: 'AI-assistent',
        timestamp: serverTimestamp(),
        isAI: true,
      });
    } finally {
      setAiThinking(false);
    }
  }

  function handleSend() {
    if (activeTab === 'group') {
      handleSendGroup();
    } else {
      handleSendAI();
    }
  }

  function renderFormattedText(text: string, isOwn: boolean) {
    // Split into lines to handle headings and lists
    const lines = text.split('\n');
    return (
      <Text style={[styles.messageText, isOwn && styles.messageTextOwn]}>
        {lines.map((line, lineIndex) => {
          // Handle headings
          const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
          if (headingMatch) {
            const content = headingMatch[2];
            return (
              <Text key={lineIndex}>
                {lineIndex > 0 && '\n'}
                <Text style={{ fontFamily: fonts.bold }}>{content}</Text>
              </Text>
            );
          }

          // Handle bullet points (* item or - item), with optional leading whitespace
          const bulletMatch = line.match(/^(\s*)[\*\-]\s+(.+)$/);
          if (bulletMatch) {
            const indent = bulletMatch[1];
            const content = bulletMatch[2];
            // Handle bold within bullet
            const parts = content.split(/(\*\*[^*]+\*\*)/g);
            return (
              <Text key={lineIndex}>
                {lineIndex > 0 && '\n'}
                {indent}{'• '}
                {parts.map((part, i) => {
                  if (part.startsWith('**') && part.endsWith('**')) {
                    return <Text key={i} style={{ fontFamily: fonts.bold }}>{part.slice(2, -2)}</Text>;
                  }
                  return part;
                })}
              </Text>
            );
          }

          // Handle bold within line
          const parts = line.split(/(\*\*[^*]+\*\*)/g);
          return (
            <Text key={lineIndex}>
              {lineIndex > 0 && '\n'}
              {parts.map((part, i) => {
                if (part.startsWith('**') && part.endsWith('**')) {
                  return (
                    <Text key={i} style={{ fontFamily: fonts.bold }}>
                      {part.slice(2, -2)}
                    </Text>
                  );
                }
                return part;
              })}
            </Text>
          );
        })}
      </Text>
    );
  }

  function formatTime(date: Date) {
    return date.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });
  }

  function getDateLabel(date: Date): string {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Idag';
    if (date.toDateString() === yesterday.toDateString()) return 'Igår';
    return date.toLocaleDateString('sv-SE', { day: 'numeric', month: 'long' });
  }

  function shouldShowDateSeparator(msg: Message, index: number, messages: Message[]): boolean {
    if (index === 0) return true;
    const prevMsg = messages[index - 1];
    return msg.timestamp.toDateString() !== prevMsg.timestamp.toDateString();
  }

  const [showTimestamps] = useState(false);

  function renderMessage(msg: Message, index: number, messages: Message[]) {
    const isOwn = msg.senderId === user?.uid;
    const isAI = msg.isAI;
    const isSystem = msg.isSystem || msg.senderId === 'system';
    const emojiOnly = !isSystem && isOnlyEmojis(msg.text);
    const prevMsg = index > 0 ? messages[index - 1] : null;
    const isGrouped = prevMsg && prevMsg.senderId === msg.senderId && !isSystem;
    const showDate = shouldShowDateSeparator(msg, index, messages);

    const dateSeparator = showDate ? (
      <View style={styles.dateSeparator}>
        <Text style={styles.dateSeparatorText}>{getDateLabel(msg.timestamp)}</Text>
      </View>
    ) : null;

    if (isSystem) {
      return (
        <View key={msg.id}>
          {dateSeparator}
          <View style={styles.systemMessage}>
            <Text style={styles.systemMessageText}>{msg.text}</Text>
          </View>
        </View>
      );
    }

    return (
      <View key={msg.id}>
        {dateSeparator}
        <View style={[isGrouped ? { marginTop: 2 } : { marginTop: spacing.md }, { alignItems: isOwn ? 'flex-end' : 'flex-start' }]}>
          {!isOwn && !isGrouped && (
            <Text style={[styles.messageSender, isAI && styles.messageSenderAI]}>
              {msg.senderName}
            </Text>
          )}
          {(reactionMessageId === msg.id || emojiPickingMsgId === msg.id) && (
            <ReactionPickerAnimated>
              <View style={[styles.reactionPicker, isOwn ? { right: 0 } : { left: 0 }]}>
              {REACTIONS.map((emoji) => (
                <TouchableOpacity key={emoji} onPress={() => handleReaction(msg.id, emoji)} style={styles.reactionPickerItem}>
                  <Text style={styles.reactionPickerEmoji}>{emoji}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity onPress={() => {
                pendingReactionMsgId.current = msg.id;
                setEmojiPickingMsgId(msg.id);
                setTimeout(() => emojiInputRef.current?.focus(), 100);
              }} style={styles.reactionPickerItem}>
                <Text style={styles.reactionPickerPlus}>+</Text>
              </TouchableOpacity>
              </View>
            </ReactionPickerAnimated>
          )}
          <Pressable
            onPress={() => { if (reactionMessageId) setReactionMessageId(null); }}
            onLongPress={activeTab === 'group' ? () => setReactionMessageId(reactionMessageId === msg.id ? null : msg.id) : undefined}
            delayLongPress={300}
            style={[
              styles.messageBubble,
              isOwn && styles.messageBubbleOwn,
              isAI && styles.messageBubbleAI,
              emojiOnly && styles.emojiBubble,
            ]}
          >
            {msg.linkedTask && (
              <View style={styles.linkedTaskCard}>
                <View style={styles.linkedTaskHeader}>
                  <Icon icon={Bot} size={12} color={colors.primary} />
                  <Text style={styles.linkedTaskLabel}>Länkad uppgift</Text>
                </View>
                <Text style={styles.linkedTaskTitle}>{msg.linkedTask.title}</Text>
              </View>
            )}
            {emojiOnly ? (
              <Text style={styles.emojiMessage}>{msg.text}</Text>
            ) : (
              renderFormattedText(msg.text, isOwn)
            )}
          </Pressable>
          {msg.reactions && Object.keys(msg.reactions).length > 0 && (
            <View style={styles.reactionsRow}>
              {Object.entries(msg.reactions).map(([emoji, users]) => (
                <TouchableOpacity
                  key={emoji}
                  style={[styles.reactionBadge, (users as string[]).includes(user?.uid || '') && styles.reactionBadgeOwn]}
                  onPress={() => handleReaction(msg.id, emoji)}
                >
                  <Text style={styles.reactionBadgeEmoji}>{emoji}</Text>
                  <Text style={styles.reactionBadgeCount}>{(users as string[]).length}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  }

  function isOnlyEmojis(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed) return false;
    // Ta bort alla emoji-relaterade tecken och kolla om något blir kvar
    const withoutEmojis = trimmed.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}\uFE0F\u200D\u20E3]/gu, '');
    if (withoutEmojis.trim().length > 0) return false;
    // Räkna emojis (segmenterade)
    const segments = [...new Intl.Segmenter().segment(trimmed)].map(s => s.segment);
    return segments.length >= 1 && segments.length <= 3;
  }

  function renderEmptyState(tab: Tab) {
    return (
      <View style={styles.emptyState}>
        <Icon icon={tab === 'group' ? Users : Bot} size={48} color={colors.border} />
        <Text style={styles.emptyTitle}>
          {tab === 'group' ? 'Inga meddelanden ännu' : 'Fråga AI:n om projektet'}
        </Text>
        <Text style={styles.emptyDesc}>
          {tab === 'group'
            ? 'Skriv ett meddelande för att starta konversationen med ditt team.'
            : 'Ställ frågor om uppgifter, be om tips eller få hjälp med planering.'}
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={60}
    >
      {/* Tab-switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'group' && styles.tabActive]}
          onPress={() => setActiveTab('group')}
        >
          <Icon icon={Users} size={16} color={activeTab === 'group' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'group' && styles.tabTextActive]}>Gruppchatt</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, activeTab === 'ai' && styles.tabActive]}
          onPress={() => setActiveTab('ai')}
        >
          <Icon icon={Bot} size={16} color={activeTab === 'ai' ? colors.primary : colors.textSecondary} />
          <Text style={[styles.tabText, activeTab === 'ai' && styles.tabTextActive]}>AI-chatt</Text>
        </TouchableOpacity>
      </View>

      {/* Chat content */}
      {activeTab === 'group' ? (
        <ScrollView
          ref={groupScrollRef}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          onScrollBeginDrag={() => setReactionMessageId(null)}
          onMomentumScrollBegin={() => setReactionMessageId(null)}
          decelerationRate="normal"
          scrollEventThrottle={16}
        >
          {groupMessages.length === 0 && renderEmptyState('group')}
          {groupMessages.map((msg, i) => renderMessage(msg, i, groupMessages))}
          {typingUsers.length > 0 && (
            <View style={styles.typingBubble}>
              <View style={styles.typingDots}>
                <TypingDot delay={0} colors={colors} />
                <TypingDot delay={150} colors={colors} />
                <TypingDot delay={300} colors={colors} />
              </View>
            </View>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          ref={aiScrollRef}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
        >
          {aiMessages.length === 0 && !aiThinking && renderEmptyState('ai')}
          {aiMessages.map((msg, i) => renderMessage(msg, i, aiMessages))}
          {aiThinking && (
            <View style={[styles.messageBubble, styles.messageBubbleAI]}>
              <Text style={styles.messageSenderAI}>AI-assistent</Text>
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          )}
        </ScrollView>
      )}

      {/* Länkad uppgift-indikator */}
      {linkedTask && activeTab === 'ai' && (
        <View style={styles.linkedTaskBar}>
          <View style={styles.linkedTaskBarContent}>
            <Icon icon={Bot} size={14} color={colors.primary} />
            <Text style={styles.linkedTaskBarText} numberOfLines={1}>{linkedTask.title}</Text>
          </View>
          <TouchableOpacity onPress={() => setLinkedTask(null)}>
            <Icon icon={X} size={16} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>
      )}

      {/* Input */}
      <View style={styles.inputBar}>
        <TextInput
          ref={emojiInputRef}
          style={{ position: 'absolute', opacity: 0, height: 0, width: 0 }}
          onChangeText={(text) => {
            if (text && pendingReactionMsgId.current) {
              const emoji = [...text].pop() || '';
              // Bara tillåt emojis, inte vanlig text
              const emojiRegex = /\p{Emoji_Presentation}|\p{Extended_Pictographic}/u;
              if (emoji && emojiRegex.test(emoji)) {
                handleReaction(pendingReactionMsgId.current, emoji);
                pendingReactionMsgId.current = null;
                setEmojiPickingMsgId(null);
              }
            }
            emojiInputRef.current?.clear();
          }}
          onBlur={() => setEmojiPickingMsgId(null)}
        />
        <TextInput
          style={styles.input}
          placeholder={activeTab === 'group' ? 'Skriv ett meddelande...' : 'Fråga AI:n...'}
          placeholderTextColor={colors.textSecondary}
          value={message}
          onChangeText={(text) => {
            setMessage(text);
            if (activeTab === 'group' && id && user && text.trim()) {
              const typingRef = doc(db, 'projects', id, 'meta', 'typing');
              setDoc(typingRef, { [user.uid]: Date.now(), [user.uid + '_name']: userName || 'Någon' }, { merge: true });
              if (typingTimeout.current) clearTimeout(typingTimeout.current);
              typingTimeout.current = setTimeout(() => {
                setDoc(typingRef, { [user.uid]: deleteField(), [user.uid + '_name']: deleteField() }, { merge: true });
              }, 2000);
            }
          }}
          multiline
          maxLength={1000}
          autoCapitalize="sentences"
          autoCorrect={true}
          spellCheck={true}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!message.trim() && !linkedTask) && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={(!message.trim() && !linkedTask) || sending}
        >
          <Icon icon={Send} size={18} color={(message.trim() || linkedTask) ? colors.buttonText : colors.textSecondary} />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}


function createStyles(colors: any) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    tabBar: {
      flexDirection: 'row',
      backgroundColor: colors.background,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingHorizontal: spacing.md,
    },
    tab: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.md,
      borderBottomWidth: 2,
      borderBottomColor: 'transparent',
    },
    tabActive: {
      borderBottomColor: colors.primary,
    },
    tabText: {
      fontSize: 14,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
    },
    tabTextActive: {
      color: colors.primary,
    },
    messagesList: {
      flex: 1,
    },
    messagesContent: {
      padding: spacing.md,
      paddingBottom: spacing.lg,
      flexGrow: 1,
    },
    emptyState: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: spacing.xl * 3,
      gap: spacing.sm,
    },
    emptyTitle: {
      fontSize: 16,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
      marginTop: spacing.md,
    },
    emptyDesc: {
      fontSize: 13,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      textAlign: 'center',
      paddingHorizontal: spacing.xl,
      lineHeight: 18,
    },
    messageBubble: {
      maxWidth: '80%',
      backgroundColor: colors.white,
      borderRadius: radius.lg,
      padding: spacing.sm,
      borderWidth: 1,
      borderColor: colors.border,
    },
    messageBubbleOwn: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    messageBubbleAI: {
      backgroundColor: colors.primaryLight,
      borderColor: colors.primaryLight,
    },
    messageSender: {
      fontSize: 11,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      marginBottom: 2,
      marginLeft: 4,
    },
    messageSenderAI: {
      color: colors.primary,
      fontFamily: fonts.medium,
      fontSize: 11,
      marginBottom: 4,
    },
    messageText: {
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
      lineHeight: 20,
    },
    messageTextOwn: {
      color: colors.buttonText,
    },
    emojiMessage: {
      fontSize: 42,
      lineHeight: 52,
    },
    systemMessage: {
      alignItems: 'center',
      marginVertical: spacing.md,
      paddingHorizontal: spacing.lg,
    },
    systemMessageText: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      fontStyle: 'italic',
      textAlign: 'center',
    },
    dateSeparator: {
      alignItems: 'center',
      marginVertical: spacing.md,
    },
    dateSeparatorText: {
      fontSize: 12,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: 4,
      borderRadius: radius.sm,
      overflow: 'hidden',
    },
    emojiBubble: {
      backgroundColor: 'transparent',
      borderWidth: 0,
      borderColor: 'transparent',
      padding: 0,
    },
    reactionPicker: {
      flexDirection: 'row',
      backgroundColor: colors.white,
      borderRadius: radius.full,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      position: 'absolute',
      top: -44,
      zIndex: 100,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.15,
      shadowRadius: 8,
      elevation: 5,
      borderWidth: 1,
      borderColor: colors.border,
    },
    reactionPickerItem: {
      paddingHorizontal: 6,
    },
    reactionPickerEmoji: {
      fontSize: 24,
    },
    reactionPickerPlus: {
      fontSize: 22,
      color: colors.textSecondary,
      fontWeight: 'bold',
    },
    reactionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 4,
      marginTop: 4,
    },
    reactionBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.background,
      borderRadius: radius.full,
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 2,
    },
    reactionBadgeOwn: {
      borderColor: colors.primary,
      backgroundColor: colors.primaryLight,
    },
    reactionBadgeEmoji: {
      fontSize: 14,
    },
    reactionBadgeCount: {
      fontSize: 11,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
    },
    linkedTaskCard: {
      backgroundColor: colors.white,
      borderRadius: radius.sm,
      padding: spacing.sm,
      marginBottom: spacing.sm,
      borderLeftWidth: 3,
      borderLeftColor: colors.primary,
    },
    linkedTaskHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginBottom: 2,
    },
    linkedTaskLabel: {
      fontSize: 10,
      fontFamily: fonts.medium,
      color: colors.primary,
      textTransform: 'uppercase',
    },
    linkedTaskTitle: {
      fontSize: 13,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },
    linkedTaskBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.primaryLight,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    linkedTaskBarContent: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      flex: 1,
    },
    linkedTaskBarText: {
      fontSize: 13,
      fontFamily: fonts.medium,
      color: colors.primary,
      flex: 1,
    },
    inputBar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      padding: spacing.md,
      backgroundColor: colors.white,
      borderTopLeftRadius: radius.lg,
      borderTopRightRadius: radius.lg,
      gap: spacing.sm,
    },
    typingBubble: {
      alignSelf: 'flex-start',
      backgroundColor: colors.primaryLight,
      borderRadius: radius.lg,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      marginTop: spacing.sm,
      marginBottom: spacing.sm,
    },
    typingDots: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 14,
    },
    input: {
      flex: 1,
      backgroundColor: colors.background,
      borderRadius: radius.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontSize: 14,
      fontFamily: fonts.regular,
      color: colors.textPrimary,
      maxHeight: 100,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sendButton: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    sendButtonDisabled: {
      backgroundColor: colors.border,
    },
  });
}
