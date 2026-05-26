const functions = require('firebase-functions');
const admin = require('firebase-admin');

admin.initializeApp();
const db = admin.firestore();

// Triggar vid nytt meddelande i gruppchatten
exports.sendChatPushNotification = functions.firestore
  .document('projects/{projectId}/messages/{messageId}')
  .onCreate(async (snap, context) => {
    const { projectId } = context.params;
    const message = snap.data();
    const senderId = message.senderId;
    const senderName = message.senderName;
    const text = message.text;

    // Ignorera systemmeddelanden
    if (senderId === 'system' || message.isSystem) {
      console.log('[Push] System message, skipping');
      return;
    }

    console.log(`[Push] New message in project ${projectId} from ${senderName}`);

    // Hämta projektets medlemmar och titel
    const projectDoc = await db.collection('projects').doc(projectId).get();
    if (!projectDoc.exists) {
      console.log('[Push] Project not found');
      return;
    }

    const projectData = projectDoc.data();
    if (projectData.deleted) {
      console.log('[Push] Project is deleted, skipping');
      return;
    }

    const members = projectData.members || [];
    const projectTitle = projectData.title || 'Nytt meddelande';

    // Hämta push tokens för alla medlemmar utom avsändaren
    const tokens = [];
    for (const uid of members) {
      if (uid === senderId) continue;

      const tokenDoc = await db.collection('users').doc(uid).collection('settings').doc('pushToken').get();
      if (tokenDoc.exists && tokenDoc.data().token) {
        tokens.push(tokenDoc.data().token);
        console.log(`[Push] Found token for user ${uid}`);
      } else {
        console.log(`[Push] No token for user ${uid}`);
      }
    }

    if (tokens.length === 0) {
      console.log('[Push] No tokens to send to');
      return;
    }

    // Skicka via Expo Push API
    const messages = tokens.map(token => ({
      to: token,
      sound: 'default',
      title: projectTitle,
      body: `${senderName}: ${text.length > 100 ? text.substring(0, 100) + '...' : text}`,
      data: { projectId, type: 'chat' },
    }));

    console.log(`[Push] Sending ${messages.length} notifications`);

    try {
      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(messages),
      });
      const result = await response.json();
      console.log('[Push] Response:', JSON.stringify(result));
    } catch (error) {
      console.error('[Push] Error sending push notifications:', error);
    }
  });
