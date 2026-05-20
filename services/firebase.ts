import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyDtm3qH-5zMUA7xG8nG1tPSTTCU4uatlKg',
  authDomain: 'groupai-87d14.firebaseapp.com',
  projectId: 'groupai-87d14',
  storageBucket: 'groupai-87d14.firebasestorage.app',
  messagingSenderId: '209536607873',
  appId: '1:209536607873:web:1c9e55c3f7f32631f3cf80',
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
