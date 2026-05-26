import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithCredential,
  sendPasswordResetEmail,
  sendEmailVerification,
  deleteUser,
  User,
} from 'firebase/auth';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

export async function register(email: string, password: string, name: string, fullName?: string) {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const user = userCredential.user;

  await setDoc(doc(db, 'users', user.uid), {
    name,
    fullName: fullName || name,
    email,
    interests: [],
    strengths: [],
    workStyle: '',
    preferredTasks: [],
    createdAt: new Date(),
    hasPassword: true,
  });

  return user;
}

export async function login(email: string, password: string) {
  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    return userCredential.user;
  } catch (e: any) {
    // Kolla om kontot finns i Firestore med Google-koppling
    if (e.code === 'auth/invalid-credential' || e.code === 'auth/wrong-password' || e.code === 'auth/user-not-found') {
      // Sök efter användare med denna email i Firestore
      const { collection, query, where, getDocs } = await import('firebase/firestore');
      const q = query(collection(db, 'users'), where('email', '==', email.trim()));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        // Kontot finns — kolla om det saknar lösenord (Google-kopplat)
        // Om email finns i Firestore men signInWithPassword misslyckas = troligen Google-konto
        const userData = snapshot.docs[0].data();
        if (userData.createdVia === 'google' || !userData.hasPassword) {
          throw { code: 'auth/google-account', message: 'Google-kopplat konto' };
        }
      }
    }
    throw e;
  }
}

export async function logout() {
  await signOut(auth);
}

export function onAuthChange(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}

export async function getUserProfile(uid: string) {
  const docRef = doc(db, 'users', uid);
  const docSnap = await getDoc(docRef);
  return docSnap.exists() ? docSnap.data() : null;
}

export async function updateUserProfile(uid: string, data: {
  interests: string[];
  strengths: string[];
  workStyle: string;
  preferredTasks: string[];
}) {
  await setDoc(doc(db, 'users', uid), data, { merge: true });
}

export async function signInWithGoogle(idToken: string) {
  const credential = GoogleAuthProvider.credential(idToken);
  const userCredential = await signInWithCredential(auth, credential);
  const user = userCredential.user;

  // Skapa profil om den inte finns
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

  return user;
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(auth, email);
}

export async function resendVerificationEmail() {
  const user = auth.currentUser;
  if (user && !user.emailVerified) {
    await sendEmailVerification(user);
  }
}

export async function deleteAccount() {
  const user = auth.currentUser;
  if (!user) throw new Error('No user logged in');

  const { deleteDoc, doc, collection, query, where, getDocs, updateDoc, arrayRemove } = await import('firebase/firestore');

  // Ta bort användaren från alla projekt
  const q = query(collection(db, 'projects'), where('members', 'array-contains', user.uid));
  const snapshot = await getDocs(q);
  for (const projectDoc of snapshot.docs) {
    await updateDoc(projectDoc.ref, {
      members: arrayRemove(user.uid),
    });
  }

  // Ta bort användarens Firestore-profil
  await deleteDoc(doc(db, 'users', user.uid));

  // Ta bort Firebase Auth-kontot
  await deleteUser(user);
}

export async function changePassword(currentPassword: string, newPassword: string) {
  const { EmailAuthProvider, reauthenticateWithCredential, updatePassword } = await import('firebase/auth');
  const user = auth.currentUser;
  if (!user || !user.email) throw new Error('No user logged in');

  // Re-autentisera med nuvarande lösenord
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);

  // Uppdatera lösenord
  await updatePassword(user, newPassword);
}
