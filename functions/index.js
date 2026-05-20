const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();

// Triggar vid nytt meddelande i gruppchatten
exports.sendChatPushNotification = onDocumentCreated(
  'projects/{projectId}/messages/{messageId}',
  async (event) => {
    const { projectId } = event.params;
    const message = event.data.data();
    const senderId = message.senderId;
    const senderName = message.senderName;
    const text = message.text;

    console.log(`[Push] New message in project ${projectId} from ${senderName}`);

    // Hämta projektets medlemmar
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
      title: `💬 ${senderName}`,
      body: text.length > 100 ? text.substring(0, 100) + '...' : text,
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
  }
);
