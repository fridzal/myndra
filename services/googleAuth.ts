import { Platform } from 'react-native';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth, db } from './firebase';
import { doc, setDoc } from 'firebase/firestore';
import { getUserProfile } from './auth';

const GOOGLE_WEB_CLIENT_ID = '209536607873-ql0vs7uti5cdp2nsnlr1brsviu84glhp.apps.googleusercontent.com';

async function ensureProfile(user: any) {
  const profile = await getUserProfile(user.uid);
  if (!profile) {
    await setDoc(doc(db, 'users', user.uid), {
      name: user.displayName || '',
      email: user.email || '',
      interests: [],
      strengths: [],
      workStyle: '',
      preferredTasks: [],
      createdAt: new Date(),
      createdVia: 'google',
    });
  }
}

export function useGoogleAuth() {
  async function signIn(): Promise<boolean> {
    if (Platform.OS === 'web') {
      return signInWeb();
    }
    return signInNative();
  }

  return { signIn };
}

async function signInWeb(): Promise<boolean> {
  const provider = new GoogleAuthProvider();
  provider.addScope('profile');
  provider.addScope('email');
  const result = await signInWithPopup(auth, provider);
  await ensureProfile(result.user);
  return true;
}

async function signInNative(): Promise<boolean> {
  // Google Sign-In kräver native build - fungerar inte i Expo Go
  return false;
}
