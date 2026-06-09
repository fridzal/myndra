import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { Stack, useRouter, useSegments } from 'expo-router';
import { useFonts, DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { VarelaRound_400Regular } from '@expo-google-fonts/varela-round';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { onAuthChange, getUserProfile } from '../services/auth';
import { useAuthStore } from '../store/authStore';
import { useThemeStore } from '../store/themeStore';
import { useChatStore } from '../store/chatStore';
import { useColors } from '../constants/theme';
import { requestNotificationPermissions, sendChatNotification, registerPushToken } from '../services/notifications';
import { collection, query, where, getDocs, onSnapshot, orderBy, limit } from 'firebase/firestore';
import { db } from '../services/firebase';
import Toast from '../components/Toast';


// Förhindra att splash screen döljs automatiskt
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { user, isLoading, setUser, setLoading, setUserName } = useAuthStore();
  const { isDarkMode, loadTheme } = useThemeStore();
  const { setUnread } = useChatStore();
  const colors = useColors();
  const router = useRouter();
  const segments = useSegments();
  const [toast, setToast] = useState({ visible: false, message: '', projectId: '' });

  // Ladda typsnitt
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
    VarelaRound_400Regular,
  });

  useEffect(() => {
    loadTheme();
    import('@/store/settingsStore').then(({ useSettingsStore }) => useSettingsStore.getState().loadSettings());
    requestNotificationPermissions();
  }, []);

  useEffect(() => {
    if (fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  useEffect(() => {
    const unsubscribe = onAuthChange(async (user) => {
      setUser(user);
      if (user) {
        const profile = await getUserProfile(user.uid);
        if (profile?.name) setUserName(profile.name);
        registerPushToken(user.uid);
      }
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  // Global chattnotis-lyssnare
  useEffect(() => {
    if (!user) return;

    // Hämta användarens projekt
    async function setupListeners() {
      const q = query(
        collection(db, 'projects'),
        where('members', 'array-contains', user!.uid)
      );
      const snapshot = await getDocs(q);
      
      const unsubscribes: (() => void)[] = [];

      snapshot.forEach((projectDoc) => {
        const projectData = projectDoc.data();
        if (projectData.deleted) return;

        const messagesRef = collection(db, 'projects', projectDoc.id, 'messages');
        const messagesQuery = query(messagesRef, orderBy('timestamp', 'desc'), limit(1));

        let isFirst = true;
        const unsub = onSnapshot(messagesQuery, (msgSnapshot) => {
          // Skippa första snapshot (befintliga meddelanden)
          if (isFirst) {
            isFirst = false;
            return;
          }

          msgSnapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
              const data = change.doc.data();
              console.log('[Chat Notification] New message from:', data.senderName, '- isFirst:', isFirst);
              // Visa inte notis för egna meddelanden eller systemmeddelanden
              if (data.senderId !== user!.uid && data.senderId !== 'system') {
                const chatState = useChatStore.getState();
                if (!chatState.isChatActive || chatState.activeProjectId !== projectDoc.id) {
                  setUnread(projectDoc.id);
                  setToast({
                    visible: true,
                    message: `${data.senderName}: ${data.text}`,
                    projectId: projectDoc.id,
                  });
                  sendChatNotification(data.senderName, data.text, projectDoc.id);
                }
              }
            }
          });
        });

        unsubscribes.push(unsub);
      });

      return () => unsubscribes.forEach(unsub => unsub());
    }

    const cleanup = setupListeners();
    return () => { cleanup.then(fn => fn && fn()); };
  }, [user]);

  useEffect(() => {
    if (isLoading || !fontsLoaded) return;
    const inAuthGroup = (segments[0] as string) === '(auth)';
    if (!user && !inAuthGroup) {
      router.replace('/(auth)/welcome' as any);
    } else if (user && inAuthGroup) {
      // Kolla om profilen är ifylld
      getUserProfile(user.uid).then((profile) => {
        if (!profile?.workStyle) {
          router.replace('/(auth)/setup-profile' as any);
        } else {
          router.replace('/(tabs)');
        }
      });
    }
  }, [user, isLoading, segments, fontsLoaded]);

  if (!fontsLoaded) {
    return null;
  }

  return (
    <SafeAreaProvider style={{ backgroundColor: colors.background }}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: Constants.statusBarHeight }}>
        <Stack screenOptions={{ headerShown: false, gestureEnabled: true, fullScreenGestureEnabled: true, contentStyle: { backgroundColor: colors.background } }}>
          <Stack.Screen name="(auth)" options={{ gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
        </Stack>
      </View>
      <Toast
        message={toast.message}
        type="chat"
        visible={toast.visible}
        onHide={() => setToast({ visible: false, message: '', projectId: '' })}
        onPress={() => {
          setToast({ visible: false, message: '', projectId: '' });
          if (toast.projectId) {
            router.push(`/project/${toast.projectId}/chat` as any);
          }
        }}
        duration={4000}
      />
    </SafeAreaProvider>
  );
}
