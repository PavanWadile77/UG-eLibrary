import { createHash } from "node:crypto";
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldPath, FieldValue, Timestamp } from "firebase-admin/firestore";
import { getMessaging } from "firebase-admin/messaging";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { onDocumentCreated, onDocumentWritten } from "firebase-functions/v2/firestore";
import { logger } from "firebase-functions";
import {
  normalizeNotificationTarget,
  isAuthorizedUploaderForTarget,
  notificationTopic,
  notificationTopicsForStudent,
  notificationRecipientMismatchReason,
  recipientNotificationId,
  unreadCountDeltaForTransition,
  type NormalizedNotificationTarget,
} from "../../shared/notificationTargeting";

initializeApp();
const db = getFirestore();
const REGION = "us-central1";
const PAGE_SIZE = 400;

type Profile = FirebaseFirestore.DocumentData;

function profileTarget(profile: Profile): NormalizedNotificationTarget | null {
  return normalizeNotificationTarget({
    educationCategory: profile.educationCategory,
    collegeCode: profile.dteCode ?? profile.collegeCode,
    branch: profile.branch,
    semester: profile.semester,
  });
}

function targetsMatch(left: NormalizedNotificationTarget, right: NormalizedNotificationTarget): boolean {
  return left.educationCategory === right.educationCategory && left.collegeCode === right.collegeCode &&
    left.branch === right.branch && left.semester === right.semester;
}

function profileIsEligible(profile: Profile, uid?: string): boolean {
  return (!uid || profile.userId === uid) && profile.role === "student" && profile.status === "active" &&
    profile.approved !== false && !!profile.notificationEligibleFrom && !!profileTarget(profile);
}

function timestampMillis(value: unknown): number | null {
  if (value instanceof Timestamp) return value.toMillis();
  if (value instanceof Date) return value.getTime();
  return null;
}

function safeResourceUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function sourceTarget(source: Profile, uploader: Profile): NormalizedNotificationTarget | null {
  return normalizeNotificationTarget({
    educationCategory: source.educationCategory ?? source.targetEducationCategory ?? uploader.educationCategory,
    collegeCode: source.collegeCode ?? source.targetCollegeDte ?? source.dteCode ?? uploader.dteCode,
    branch: source.branch ?? source.targetBranch ?? uploader.branch,
    semester: source.semester,
  });
}

function notificationTargetFields(target: NormalizedNotificationTarget) {
  return {
    educationCategory: target.educationCategory,
    educationCategoryNormalized: target.educationCategory.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, ""),
    collegeCode: target.collegeCode,
    collegeCodeNormalized: target.collegeCode,
    branch: target.branch,
    branchNormalized: target.branch,
    semester: target.semester,
    semesterNormalized: target.semester,
  };
}

async function getActiveRecipients(
  target: NormalizedNotificationTarget,
  createdAt: Timestamp,
  cursor?: FirebaseFirestore.QueryDocumentSnapshot,
) {
  let query = db.collection("users")
    .where("role", "==", "student")
    .where("status", "==", "active")
    .where("educationCategoryNormalized", "==", target.educationCategory.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, ""))
    .where("collegeCodeNormalized", "==", target.collegeCode)
    .where("branchNormalized", "==", target.branch)
    .where("semesterNormalized", "==", target.semester)
    .where("notificationEligibleFrom", "<=", createdAt)
    .orderBy("notificationEligibleFrom")
    .orderBy(FieldPath.documentId())
    .limit(PAGE_SIZE);
  if (cursor) query = query.startAfter(cursor) as typeof query;
  const snapshot = await query.get();
  const recipients: FirebaseFirestore.QueryDocumentSnapshot[] = [];
  const rejectionReasons: Record<string, number> = {};
  for (const doc of snapshot.docs) {
    const profile = doc.data();
    const rejectionReason = notificationRecipientMismatchReason(
      profile,
      doc.id,
      target,
      createdAt.toMillis(),
      timestampMillis(profile.notificationEligibleFrom),
    );
    if (rejectionReason) rejectionReasons[rejectionReason] = (rejectionReasons[rejectionReason] || 0) + 1;
    else recipients.push(doc);
  }
  if (Object.keys(rejectionReasons).length > 0) {
    logger.warn("Notification recipient candidates failed exact profile revalidation", {
      mismatchReasonCounts: rejectionReasons,
    });
  }
  return { docs: snapshot.docs, recipients };
}

async function fanOutTargetedNotification(args: {
  sourceId: string;
  source: Profile;
  target: NormalizedNotificationTarget;
  createdAt: Timestamp;
  kind: "file" | "folder";
}) {
  const writer = db.bulkWriter();
  const now = args.createdAt;
  let recipientCount = 0;
  let cursor: FirebaseFirestore.QueryDocumentSnapshot | undefined;
  while (true) {
    const page = await getActiveRecipients(args.target, args.createdAt, cursor);
    if (page.docs.length === 0) break;
    cursor = page.docs[page.docs.length - 1];
    recipientCount += page.recipients.length;
    for (const recipient of page.recipients) {
      const recipientUid = recipient.id;
      const id = recipientNotificationId(args.sourceId, recipientUid);
      const ref = db.collection("notifications").doc(id);
      const url = safeResourceUrl(args.source.url ?? args.source.fileUrl);
      const body = args.source.description?.trim() ||
        `${args.source.uploadedByName || "A teacher"} added ${args.source.title || args.source.name || "new material"}.`;
      writer.create(ref, {
        notificationId: id,
        sourceId: args.sourceId,
        idempotencyKey: `${args.kind}:${args.sourceId}:${recipientUid}`,
        recipientUserId: recipientUid,
        title: `${args.kind === "file" ? "New material" : "New folder"}: ${String(args.source.title || args.source.name || "Study resource").slice(0, 90)}`,
        body: String(body).slice(0, 500),
        type: String(args.source.type ?? args.source.category ?? args.kind).slice(0, 40),
        targetType: "academic",
        ...notificationTargetFields(args.target),
        createdAt: now,
        isRead: false,
        readAt: null,
        relatedFileId: args.kind === "file" ? args.sourceId : null,
        folderId: args.kind === "folder" ? args.sourceId : args.source.folderId ?? null,
        url,
        sourceUploaderUid: args.source.uploadedBy ?? args.source.createdBy ?? null,
      }).catch((error: unknown) => {
        const code = (error as { code?: number }).code;
        if (code !== 6) throw error;
      });
    }
    if (page.docs.length < PAGE_SIZE) break;
  }
  await writer.close();

  // FCM carries only the target resource key and uses the exact four-part topic.
  // Firestore recipient records remain the authoritative inbox.
  try {
    await getMessaging().send({
      topic: notificationTopic(args.target),
      notification: {
        title: String(args.source.title || args.source.name || "New study material").slice(0, 120),
        body: String(args.source.description || "Open UG eLibrary to view the new resource.").slice(0, 240),
      },
      data: {
        targetType: "academic",
        resourceType: args.kind,
        resourceId: args.sourceId,
        collegeCode: args.target.collegeCode,
        educationCategory: args.target.educationCategory,
        branch: args.target.branch,
        semester: args.target.semester,
      },
    });
  } catch (error) {
    logger.error("FCM notification delivery failed; recipient records were retained", {
      sourceId: args.sourceId,
      kind: args.kind,
      error,
    });
    // Throwing enables Firestore's event retry. Deterministic record IDs prevent
    // duplicate in-app notifications during retry.
    throw error;
  }
  logger.info("Targeted notification fan-out completed", {
    sourceId: args.sourceId,
    recipients: recipientCount,
    kind: args.kind,
  });
}

export const notifyOnResourceCreated = onDocumentCreated({
  document: "resources/{resourceId}",
  region: REGION,
  timeoutSeconds: 540,
  memory: "512MiB",
  retry: true,
}, async (event) => {
  const source = event.data?.data();
  if (!source || source.isCompetitive === true) return;
  const uploaderUid = typeof source.uploadedBy === "string" ? source.uploadedBy : "";
  if (!uploaderUid) return;
  const uploaderSnap = await db.doc(`users/${uploaderUid}`).get();
  const uploader = uploaderSnap.data();
  if (!uploader) {
    logger.warn("Resource has no verified uploader; no notifications created", { resourceId: event.params.resourceId });
    return;
  }
  const target = sourceTarget(source, uploader);
  const createdAt = source.createdAt instanceof Timestamp ? source.createdAt : event.time ? Timestamp.fromDate(new Date(event.time)) : null;
  if (!target || !createdAt) {
    logger.warn("Resource is missing a complete normalized target tuple", { resourceId: event.params.resourceId });
    return;
  }
  if (!isAuthorizedUploaderForTarget(uploader, uploaderUid, target)) {
    logger.warn("Resource target is outside uploader's verified scope", { resourceId: event.params.resourceId, uploaderUid });
    return;
  }
  await fanOutTargetedNotification({
    sourceId: event.params.resourceId,
    source,
    target,
    createdAt,
    kind: "file",
  });
});
export const notifyOnFolderCreated = onDocumentCreated({
  document: "folders/{folderId}",
  region: REGION,
  timeoutSeconds: 540,
  memory: "512MiB",
  retry: true,
}, async (event) => {
  const source = event.data?.data();
  if (!source || typeof source.createdBy !== "string") return;
  const uploaderSnap = await db.doc(`users/${source.createdBy}`).get();
  const uploader = uploaderSnap.data();
  if (!uploader) return;
  const target = sourceTarget(source, uploader);
  const createdAt = source.createdAt instanceof Timestamp ? source.createdAt : null;
  if (!target || !createdAt || !isAuthorizedUploaderForTarget(uploader, source.createdBy, target)) return;
  await fanOutTargetedNotification({
    sourceId: event.params.folderId,
    source,
    target,
    createdAt,
    kind: "folder",
  });
});

export const updateUnreadNotificationCount = onDocumentWritten({
  document: "notifications/{notificationId}",
  region: REGION,
  retry: true,
}, async (event) => {
  const beforeExists = !!event.data?.before.exists;
  const beforeUnread = beforeExists && event.data?.before.get("isRead") === false;
  const afterExists = !!event.data?.after.exists;
  const afterUnread = afterExists && event.data?.after.get("isRead") === false;
  if (beforeUnread === afterUnread) return;
  const recipientUid = event.data?.after.get("recipientUserId") ?? event.data?.before.get("recipientUserId");
  if (typeof recipientUid !== "string" || !recipientUid) return;
  const notificationRef = event.data?.after.ref ?? event.data?.before.ref;
  if (!notificationRef) return;
  const countRef = db.doc(`notificationCounts/${recipientUid}`);

  await db.runTransaction(async (transaction) => {
    const [notificationSnap, countSnap] = await Promise.all([
      transaction.get(notificationRef),
      transaction.get(countRef),
    ]);
    if (!notificationSnap.exists) return;
    const currentIsRead = notificationSnap.get("isRead") === true;
    const applied = notificationSnap.get("unreadCountApplied") === true;
    const delta = unreadCountDeltaForTransition(beforeUnread, afterUnread, !currentIsRead, applied);
    if (delta === 0) return;
    const currentCount = Number(countSnap.get("unreadCount") || 0);
    transaction.set(countRef, {
      userId: recipientUid,
      unreadCount: Math.max(0, currentCount + delta),
      updatedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    transaction.update(notificationRef, { unreadCountApplied: delta === 1 });
  });
});

export const normalizeUserNotificationProfile = onDocumentWritten({
  document: "users/{userId}",
  region: REGION,
  retry: true,
}, async (event) => {
  const after = event.data?.after.data();
  if (!after || after.role !== "student" || after.userId !== event.params.userId) return;
  const userRef = event.data?.after.ref;
  if (!userRef) return;
  const eventTarget = profileTarget(after);
  await db.runTransaction(async (transaction) => {
    const currentSnap = await transaction.get(userRef);
    const current = currentSnap.data();
    if (!current || current.userId !== event.params.userId || current.role !== "student") return;
    if (current.status != null && current.status !== "active") return;
    if (current.approved === false) return;
    const target = profileTarget(current);
    if (!target || !eventTarget || current.status !== after.status || current.approved !== after.approved ||
        !targetsMatch(target, eventTarget)) return;
    const fields = notificationTargetFields(target);
    const patch: Record<string, unknown> = {};
    const previous = event.data?.before.data();
    const becameEligible = !!previous && (previous.role !== "student" || previous.status !== "active" || previous.approved === false);
    if (current.educationCategoryNormalized !== fields.educationCategoryNormalized ||
        current.collegeCodeNormalized !== fields.collegeCodeNormalized ||
        current.branchNormalized !== fields.branchNormalized || current.semesterNormalized !== fields.semesterNormalized) {
      Object.assign(patch, fields);
    }
    if (!(current.notificationEligibleFrom instanceof Timestamp) || becameEligible) {
      patch.notificationEligibleFrom = event.data?.after.updateTime ?? FieldValue.serverTimestamp();
    }
    if (current.status == null) patch.status = "active";
    if (Object.keys(patch).length > 0) transaction.update(userRef, patch);
  });
});

export const ensureNotificationEligibility = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const userRef = db.doc(`users/${request.auth.uid}`);
  const snap = await userRef.get();
  const profile = snap.data();
  if (!profile || profile.userId !== request.auth.uid || profile.role !== "student" ||
      (profile.status != null && profile.status !== "active") || profile.approved === false || !profileTarget(profile)) {
    throw new HttpsError("failed-precondition", "Complete an active student profile before enabling notifications.");
  }
  await db.runTransaction(async (transaction) => {
    const currentSnap = await transaction.get(userRef);
    const current = currentSnap.data();
    if (!current || current.role !== "student" || (current.status != null && current.status !== "active") ||
        current.approved === false || !profileTarget(current)) return;
    const target = profileTarget(current)!;
    const fields = notificationTargetFields(target);
    const patch: Record<string, unknown> = {};
    if (!(current.notificationEligibleFrom instanceof Timestamp)) patch.notificationEligibleFrom = FieldValue.serverTimestamp();
    if (current.status == null) patch.status = "active";
    if (current.educationCategoryNormalized !== fields.educationCategoryNormalized ||
        current.collegeCodeNormalized !== fields.collegeCodeNormalized ||
        current.branchNormalized !== fields.branchNormalized || current.semesterNormalized !== fields.semesterNormalized) {
      Object.assign(patch, fields);
    }
    if (Object.keys(patch).length > 0) transaction.update(userRef, patch);
  });
  const refreshed = await userRef.get();
  const refreshedProfile = refreshed.data();
  if (!refreshedProfile || !profileIsEligible(refreshedProfile)) {
    throw new HttpsError("failed-precondition", "The student profile is not active for notifications.");
  }
  const eligibleFrom = refreshed.get("notificationEligibleFrom") as Timestamp | undefined;
  if (!eligibleFrom) throw new HttpsError("internal", "Notification eligibility could not be initialized.");
  return { eligibleFromMillis: eligibleFrom.toMillis() };
});

function isAdminProfile(profile: Profile | undefined, uid: string): boolean {
  return !!profile && profile.userId === uid && profile.role === "admin" && profile.status !== "suspended";
}

export const sendGeneralAnnouncement = onCall({ region: REGION, timeoutSeconds: 540 }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const adminSnap = await db.doc(`users/${request.auth.uid}`).get();
  if (!isAdminProfile(adminSnap.data(), request.auth.uid)) throw new HttpsError("permission-denied", "Admin access is required.");
  const title = typeof request.data?.title === "string" ? request.data.title.trim() : "";
  const body = typeof request.data?.body === "string" ? request.data.body.trim() : "";
  const requestId = typeof request.data?.requestId === "string" ? request.data.requestId : "";
  if (!title || title.length > 120 || !body || body.length > 500 || !/^[A-Za-z0-9_-]{12,80}$/.test(requestId)) {
    throw new HttpsError("invalid-argument", "Enter a title up to 120 characters and a message up to 500 characters.");
  }

  const createdAt = Timestamp.now();
  const campaignId = `general_${request.auth.uid}_${requestId}`;
  const campaignRef = db.doc(`notificationCampaigns/${campaignId}`);
  const existingCampaign = await campaignRef.get();
  if (existingCampaign.exists && existingCampaign.get("deliveryCompletedAt")) return {
    campaignId,
    recipientCount: existingCampaign.get("recipientCount") ?? 0,
    alreadySent: true,
  };
  const campaignCreatedAt = existingCampaign.exists && existingCampaign.get("createdAt") instanceof Timestamp
    ? existingCampaign.get("createdAt") as Timestamp
    : createdAt;
  const savedTitle = existingCampaign.exists ? String(existingCampaign.get("title") || title) : title;
  const savedBody = existingCampaign.exists ? String(existingCampaign.get("body") || body) : body;
  if (!existingCampaign.exists) {
    await campaignRef.create({ campaignId, title: savedTitle, body: savedBody, targetType: "general", createdBy: request.auth.uid, createdAt: campaignCreatedAt });
  }

  let cursor: FirebaseFirestore.QueryDocumentSnapshot | undefined;
  let recipientCount = 0;
  const writer = db.bulkWriter();
  while (true) {
    let query = db.collection("users").where("role", "==", "student").orderBy("__name__").limit(PAGE_SIZE);
    if (cursor) query = query.startAfter(cursor) as typeof query;
    const page = await query.get();
    if (page.empty) break;
    cursor = page.docs[page.docs.length - 1];
    for (const recipient of page.docs) {
      const profile = recipient.data();
      const eligibleFrom = timestampMillis(profile.notificationEligibleFrom);
      if (!profileIsEligible(profile, recipient.id) || !eligibleFrom || campaignCreatedAt.toMillis() < eligibleFrom) continue;
      const id = recipientNotificationId(campaignId, recipient.id);
      recipientCount += 1;
      writer.create(db.doc(`notifications/${id}`), {
        notificationId: id,
        sourceId: campaignId,
        idempotencyKey: `general:${campaignId}:${recipient.id}`,
        recipientUserId: recipient.id,
        title: savedTitle,
        body: savedBody,
        type: "announcement",
        targetType: "general",
        educationCategory: "General",
        educationCategoryNormalized: "general",
        collegeCode: "*",
        collegeCodeNormalized: "*",
        branch: "*",
        branchNormalized: "*",
        semester: "*",
        semesterNormalized: "*",
        createdAt: campaignCreatedAt,
        isRead: false,
        readAt: null,
        relatedFileId: null,
        folderId: null,
        url: null,
      }).catch((error: unknown) => {
        const code = (error as { code?: number }).code;
        if (code !== 6) throw error;
      });
    }
    if (page.size < PAGE_SIZE) break;
  }
  await writer.close();
  try {
    await getMessaging().send({
      topic: "announcements",
      notification: { title: savedTitle, body: savedBody.slice(0, 240) },
      data: { targetType: "general", campaignId },
    });
  } catch (error) {
    logger.error("General announcement push failed; recipient records were retained", { campaignId, error });
    throw error;
  }
  await campaignRef.update({ recipientCount, deliveryCompletedAt: FieldValue.serverTimestamp() });
  return { campaignId, recipientCount };
});

function tokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function studentTopic(profile: Profile | undefined, uid: string): Promise<string | null> {
  if (!profile || !profileIsEligible(profile, uid)) return null;
  const target = profileTarget(profile);
  return target ? notificationTopic(target) : null;
}

export const registerNotificationDevice = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const token = typeof request.data?.token === "string" ? request.data.token : "";
  if (token.length < 40 || token.length > 4096) throw new HttpsError("invalid-argument", "Invalid notification token.");
  const uid = request.auth.uid;
  const hash = tokenHash(token);
  const deviceRef = db.doc(`notificationDevices/${hash}`);
  const existing = await deviceRef.get();
  const previous = existing.data();
  const profile = (await db.doc(`users/${uid}`).get()).data();
  const topic = await studentTopic(profile, uid);
  if (!topic) {
    if (previous) {
      if (previous.topic) await getMessaging().unsubscribeFromTopic([token], previous.topic);
      await getMessaging().unsubscribeFromTopic([token], "announcements");
      await deviceRef.delete();
    }
    return { registered: false };
  }
  if (previous?.topic && (previous.uid !== uid || previous.topic !== topic)) {
    await getMessaging().unsubscribeFromTopic([token], previous.topic);
  }
  await getMessaging().subscribeToTopic([token], topic);
  await getMessaging().subscribeToTopic([token], "announcements");
  await deviceRef.set({ uid, token, topic, updatedAt: FieldValue.serverTimestamp() });
  return { registered: true, topic };
});

export const unregisterNotificationDevice = onCall({ region: REGION }, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Sign in to continue.");
  const token = typeof request.data?.token === "string" ? request.data.token : "";
  if (token.length < 40 || token.length > 4096) return { unregistered: true };
  const deviceRef = db.doc(`notificationDevices/${tokenHash(token)}`);
  const snap = await deviceRef.get();
  const device = snap.data();
  if (!device || device.uid !== request.auth.uid) return { unregistered: true };
  if (device.topic) await getMessaging().unsubscribeFromTopic([token], device.topic);
  await getMessaging().unsubscribeFromTopic([token], "announcements");
  await deviceRef.delete();
  return { unregistered: true };
});

export const updateNotificationTopicsForProfile = onDocumentWritten({
  document: "users/{userId}",
  region: REGION,
  retry: true,
}, async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  const uid = event.params.userId;
  const oldTopic = await studentTopic(before, uid);
  const newTopic = after ? await studentTopic(after, uid) : null;
  const oldTarget = before ? profileTarget(before) : null;
  const newTarget = after ? profileTarget(after) : null;
  const accessChanged = !after || (!!before && (before.role !== after.role || before.status !== after.status || before.approved !== after.approved));
  const shouldArchiveAll = accessChanged && (!after || after.role !== "student" || after.status !== "active" || after.approved === false);
  const targetChanged = !!oldTarget && (accessChanged || !newTarget || oldTarget.educationCategory !== newTarget.educationCategory ||
    oldTarget.collegeCode !== newTarget.collegeCode || oldTarget.branch !== newTarget.branch || oldTarget.semester !== newTarget.semester);
  if (shouldArchiveAll) {
    while (true) {
      const oldUnread = await db.collection("notifications")
        .where("recipientUserId", "==", uid)
        .where("isRead", "==", false)
        .orderBy("createdAt", "desc")
        .limit(PAGE_SIZE)
        .get();
      if (oldUnread.empty) break;
      const archiveWriter = db.bulkWriter();
      oldUnread.docs.forEach((item) => archiveWriter.update(item.ref, {
        isRead: true,
        readAt: FieldValue.serverTimestamp(),
      }));
      await archiveWriter.close();
      if (oldUnread.size < PAGE_SIZE) break;
    }
  } else if (targetChanged && oldTarget) {
    while (true) {
      const oldUnread = await db.collection("notifications")
        .where("recipientUserId", "==", uid)
        .where("isRead", "==", false)
        .where("educationCategoryNormalized", "==", oldTarget.educationCategory.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, ""))
        .where("collegeCodeNormalized", "==", oldTarget.collegeCode)
        .where("branchNormalized", "==", oldTarget.branch)
        .where("semesterNormalized", "==", oldTarget.semester)
        .limit(PAGE_SIZE)
        .get();
      if (oldUnread.empty) break;
      const archiveWriter = db.bulkWriter();
      oldUnread.docs.forEach((item) => archiveWriter.update(item.ref, {
        isRead: true,
        readAt: FieldValue.serverTimestamp(),
      }));
      await archiveWriter.close();
      if (oldUnread.size < PAGE_SIZE) break;
    }
  }
  if (oldTopic === newTopic && after) return;
  const devices = await db.collection("notificationDevices").where("uid", "==", uid).limit(100).get();
  for (const device of devices.docs) {
    const token = device.get("token");
    const currentTopic = device.get("topic");
    if (typeof token !== "string") continue;
    const desiredTopics = notificationTopicsForStudent(newTopic);
    if (currentTopic && !desiredTopics.includes(currentTopic)) {
      await getMessaging().unsubscribeFromTopic([token], currentTopic);
    }
    if (!desiredTopics.includes("announcements")) {
      await getMessaging().unsubscribeFromTopic([token], "announcements");
    }
    for (const topic of desiredTopics) await getMessaging().subscribeToTopic([token], topic);
    if (after) await device.ref.update({ topic: newTopic, updatedAt: FieldValue.serverTimestamp() });
    else {
      await device.ref.delete();
    }
  }
});
