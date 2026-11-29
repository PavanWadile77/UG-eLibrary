import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getFunctions } from "firebase/functions";
import { getMessaging, isSupported, type Messaging } from "firebase/messaging";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "",
  authDomain: `${import.meta.env.VITE_FIREBASE_PROJECT_ID || "ug-elibrary"}.firebaseapp.com`,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "ug-elibrary",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "",
  vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY || ""
};

let appInstance: any;
let authInstance: any;
let dbInstance: any;
let functionsInstance: any;
let isDemo = false;

if (!firebaseConfig.apiKey || firebaseConfig.apiKey.includes("your_firebase_key")) {
  isDemo = true;
  console.warn("Firebase configuration credentials not set. Bootstrapping Admin Console in Demo Mode.");
} else {
  try {
    appInstance = initializeApp(firebaseConfig);
    authInstance = getAuth(appInstance);
    dbInstance = getFirestore(appInstance);
    functionsInstance = getFunctions(appInstance, "us-central1");
  } catch (e) {
    console.error("Firebase initialization failed:", e);
    isDemo = true;
  }
}

export const isFirebaseDemo = isDemo;
export const auth = authInstance;
export const db = dbInstance;
export const functions = functionsInstance;
export { firebaseConfig };
export async function getClientMessaging(): Promise<Messaging | null> {
  if (!appInstance || !(await isSupported())) return null;
  return getMessaging(appInstance);
}
export default appInstance;
