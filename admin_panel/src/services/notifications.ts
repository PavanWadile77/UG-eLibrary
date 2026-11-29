import { getToken, isSupported } from "firebase/messaging";
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type Timestamp,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { db, functions, firebaseConfig, getClientMessaging, isFirebaseDemo } from "../firebase";
import { isNotificationVisibleToStudent, normalizeNotificationTarget } from "../../../shared/notificationTargeting";

export interface InboxNotification {
  id: string;
  notificationId: string;
  recipientUserId: string;
  title: string;
  body: string;
  type: string;
  targetType: "academic" | "general";
  createdAt: Timestamp;
  isRead: boolean;
  readAt: Timestamp | null;
  relatedFileId?: string | null;
  folderId?: string | null;
  url?: string | null;
  sourceId?: string;
  educationCategoryNormalized?: string;
  collegeCodeNormalized?: string;
  branchNormalized?: string;
  semesterNormalized?: string;
}

export function listenForUnreadNotifications(
  uid: string,
  eligibleFrom: Timestamp | null,
  profile: Record<string, unknown>,
  onItems: (items: InboxNotification[]) => void,
  onError: (error: Error) => void,
) {
  if (isFirebaseDemo || !eligibleFrom || !uid) {
    onItems([]);
    return () => undefined;
  }
  const target = normalizeNotificationTarget({
    educationCategory: String(profile.educationCategory ?? ""),
    collegeCode: String(profile.dteCode ?? profile.collegeCode ?? ""),
    branch: String(profile.branch ?? ""),
    semester: String(profile.semester ?? ""),
  });
  if (!target) {
    onItems([]);
    return () => undefined;
  }
  const inboxQuery = query(
    collection(db, "notifications"),
    where("recipientUserId", "==", uid),
    where("isRead", "==", false),
    where("createdAt", ">=", eligibleFrom),
    orderBy("createdAt", "desc"),
    limit(50),
  );
  return onSnapshot(inboxQuery, (snapshot) => {
    onItems(snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() } as InboxNotification))
      .filter((item) => isNotificationVisibleToStudent(
        item,
        uid,
        target,
        item.createdAt?.toMillis?.(),
        eligibleFrom.toMillis(),
      )));
  }, (error) => onError(error));
}

export function listenForUnreadCount(
  uid: string,
  onCount: (count: number) => void,
  onError: (error: Error) => void,
) {
  if (isFirebaseDemo || !uid) {
    onCount(0);
    return () => undefined;
  }
  return onSnapshot(doc(db, "notificationCounts", uid), (snapshot) => {
    const count = snapshot.exists() ? Number(snapshot.get("unreadCount")) : 0;
    onCount(Number.isSafeInteger(count) && count > 0 ? count : 0);
  }, onError);
}

export async function markNotificationRead(notification: InboxNotification, uid: string) {
  if (notification.recipientUserId !== uid) throw new Error("This notification belongs to another account.");
  if (notification.isRead) return;
  await updateDoc(doc(db, "notifications", notification.id), {
    isRead: true,
    readAt: serverTimestamp(),
  });
}

async function getCurrentPushToken() {
  if (isFirebaseDemo || !firebaseConfig.vapidKey || !("Notification" in window) ||
      Notification.permission !== "granted" || !(await isSupported())) return null;
  const messaging = await getClientMessaging();
  if (!messaging) return null;
  const registration = await navigator.serviceWorker.register(
    `/firebase-messaging-sw.js?${new URLSearchParams({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
      appId: firebaseConfig.appId,
    }).toString()}`,
  );
  return getToken(messaging, { vapidKey: firebaseConfig.vapidKey, serviceWorkerRegistration: registration });
}

export async function registerCurrentPushDevice(uid: string) {
  if (!uid || !functions) return false;
  const token = await getCurrentPushToken();
  if (!token) return false;
  const result = await httpsCallable(functions, "registerNotificationDevice")({ token });
  return (result.data as { registered?: boolean }).registered === true;
}

export async function ensureStudentNotificationEligibility() {
  if (!functions) throw new Error("Notification services are unavailable.");
  return httpsCallable<void, { eligibleFromMillis: number }>(functions, "ensureNotificationEligibility")();
}

export async function unregisterCurrentPushDevice() {
  if (!functions) return;
  const token = await getCurrentPushToken();
  if (!token) return;
  await httpsCallable(functions, "unregisterNotificationDevice")({ token });
}
