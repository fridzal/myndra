import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Konfigurera notis-beteende
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: false,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: false,
    shouldShowList: false,
  }),
});

export async function requestNotificationPermissions() {
  if (Platform.OS === 'web') return false;
  
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;
  
  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  
  return finalStatus === 'granted';
}

export async function registerPushToken(userId: string) {
  if (Platform.OS === 'web') return;
  
  const hasPermission = await requestNotificationPermissions();
  if (!hasPermission) {
    console.log('[Push] Permission not granted');
    return;
  }

  try {
    const token = await Notifications.getExpoPushTokenAsync({
      projectId: 'cbbc6f09-d925-482c-a090-ee7637765530',
    });

    console.log('[Push] Token registered:', token.data);

    // Spara token till Firestore
    const { doc, setDoc } = await import('firebase/firestore');
    const { db } = await import('./firebase');
    await setDoc(doc(db, 'users', userId, 'settings', 'pushToken'), {
      token: token.data,
      updatedAt: new Date(),
    });
  } catch (error) {
    console.error('[Push] Error registering token:', error);
  }
}

export async function scheduleDeadlineReminder(projectId: string, projectTitle: string, deadline: Date) {
  if (Platform.OS === 'web') return;

  // Avbryt eventuella befintliga notiser för detta projekt
  await cancelProjectReminders(projectId);

  const reminderDate = new Date(deadline.getTime() - 7 * 24 * 60 * 60 * 1000); // 7 dagar innan
  reminderDate.setHours(12, 0, 0, 0); // Skicka kl 12:00
  const now = new Date();

  // Schemalägg bara om påminnelsen är i framtiden
  if (reminderDate > now) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: '📅 Deadline om 1 vecka',
        body: `"${projectTitle}" har deadline om 1 vecka.`,
        data: { projectId },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminderDate,
      },
      identifier: `deadline_${projectId}`,
    });
  }
}

export async function cancelProjectReminders(projectId: string) {
  if (Platform.OS === 'web') return;
  
  try {
    await Notifications.cancelScheduledNotificationAsync(`deadline_${projectId}`);
  } catch {
    // Ignorera om notisen inte finns
  }
}


export async function sendChatNotification(senderName: string, message: string, projectId: string) {
  if (Platform.OS === 'web') return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: `💬 ${senderName}`,
      body: message.length > 100 ? message.substring(0, 100) + '...' : message,
      data: { projectId, type: 'chat' },
    },
    trigger: null, // Omedelbart
  });
}


export async function sendMemberJoinedNotification(memberName: string, projectTitle: string) {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: projectTitle,
      body: `${memberName} gick med i projektet`,
      data: { type: 'memberJoined' },
    },
    trigger: null,
  });
}

export async function sendTaskAssignedNotification(taskTitle: string, projectTitle: string) {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: projectTitle,
      body: `Du har tilldelats uppgiften "${taskTitle}"`,
      data: { type: 'taskAssigned' },
    },
    trigger: null,
  });
}

export async function sendTaskCompletedNotification(memberName: string, taskTitle: string, projectTitle: string) {
  if (Platform.OS === 'web') return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: projectTitle,
      body: `${memberName} blev klar med "${taskTitle}"`,
      data: { type: 'taskCompleted' },
    },
    trigger: null,
  });
}
