import test from "node:test";
import assert from "node:assert/strict";
import { markThenHideNotification } from "../../shared/notificationRead";
import {
  createdAfterEligibility,
  hasMatchingTarget,
  isAuthorizedUploaderForTarget,
  isNotificationVisibleToStudent,
  normalizeNotificationTarget,
  notificationTopic,
  notificationTopicsForStudent,
  recipientNotificationId,
  unreadCountDeltaForTransition,
} from "../../shared/notificationTargeting";

const engineeringSem3 = {
  educationCategory: "Engineering / B.Tech",
  collegeCode: "05545",
  branch: "Computer Engineering",
  semester: "Semester 3",
};

test("normalizes category, DTE code, branch, and semester consistently", () => {
  const target = normalizeNotificationTarget(engineeringSem3);
  assert.deepEqual(target, {
    educationCategory: "Engineering",
    collegeCode: "05545",
    branch: "computerengineering",
    semester: "3",
  });
  assert.equal(notificationTopic(target!), "college_05545_engineering_computerengineering_sem_3");
});

test("receives only the exact four-field tuple", () => {
  assert.equal(hasMatchingTarget(engineeringSem3, { ...engineeringSem3, semester: "Sem 3" }), true);
  assert.equal(hasMatchingTarget(engineeringSem3, { ...engineeringSem3, semester: "Sem 4" }), false);
  assert.equal(hasMatchingTarget(engineeringSem3, { ...engineeringSem3, branch: "Electrical Engineering" }), false);
  assert.equal(hasMatchingTarget(engineeringSem3, { ...engineeringSem3, collegeCode: "6006" }), false);
  assert.equal(hasMatchingTarget(engineeringSem3, { ...engineeringSem3, educationCategory: "Pharmacy" }), false);
});

test("missing eligibility timestamps fail closed and old items stay hidden", () => {
  assert.equal(createdAfterEligibility(100, undefined), false);
  assert.equal(createdAfterEligibility(99, 100), false);
  assert.equal(createdAfterEligibility(100, 100), true);
  assert.equal(createdAfterEligibility(101, 100), true);
});

test("recipient document IDs are deterministic across retries and unique per user", () => {
  const first = recipientNotificationId("resource-123", "user-a");
  assert.equal(first, recipientNotificationId("resource-123", "user-a"));
  assert.notEqual(first, recipientNotificationId("resource-123", "user-b"));
});

test("inbox visibility requires its recipient, exact academic tuple, and eligibility cutoff", () => {
  const notification = {
    recipientUserId: "student-a",
    targetType: "academic" as const,
    isRead: false,
    educationCategoryNormalized: "engineering",
    collegeCodeNormalized: "05545",
    branchNormalized: "computerengineering",
    semesterNormalized: "3",
  };
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", engineeringSem3, 101, 100), true);
  assert.equal(isNotificationVisibleToStudent(notification, "student-b", engineeringSem3, 101, 100), false);
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", engineeringSem3, 99, 100), false);
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", { ...engineeringSem3, semester: "4" }, 101, 100), false);
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", { ...engineeringSem3, branch: "Electrical Engineering" }, 101, 100), false);
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", { ...engineeringSem3, collegeCode: "6006" }, 101, 100), false);
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", { ...engineeringSem3, educationCategory: "Pharmacy" }, 101, 100), false);
  assert.equal(isNotificationVisibleToStudent({ ...notification, isRead: true }, "student-a", engineeringSem3, 101, 100), false);
});

test("general notification inbox records are visible only to their own eligible recipient", () => {
  const notification = {
    recipientUserId: "student-a",
    targetType: "general" as const,
    isRead: false,
    educationCategoryNormalized: "general",
    collegeCodeNormalized: "*",
    branchNormalized: "*",
    semesterNormalized: "*",
  };
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", engineeringSem3, 101, 100), true);
  assert.equal(isNotificationVisibleToStudent(notification, "student-b", engineeringSem3, 101, 100), false);
  assert.equal(isNotificationVisibleToStudent(notification, "student-a", engineeringSem3, 99, 100), false);
});

test("topic changes move the device from the old tuple to the new tuple", () => {
  const oldTarget = normalizeNotificationTarget(engineeringSem3)!;
  const newTarget = normalizeNotificationTarget({ ...engineeringSem3, semester: "4" })!;
  const oldTopics = notificationTopicsForStudent(notificationTopic(oldTarget));
  const newTopics = notificationTopicsForStudent(notificationTopic(newTarget));
  assert.ok(oldTopics.includes("college_05545_engineering_computerengineering_sem_3"));
  assert.ok(newTopics.includes("college_05545_engineering_computerengineering_sem_4"));
  assert.ok(oldTopics.includes("announcements"));
  assert.ok(newTopics.includes("announcements"));
  assert.notEqual(oldTopics.find((topic) => topic.startsWith("college_")), newTopics.find((topic) => topic.startsWith("college_")));
  assert.deepEqual(notificationTopicsForStudent(null), []);
});

test("unread counter transitions are idempotent across trigger retries", () => {
  assert.equal(unreadCountDeltaForTransition(false, true, true, false), 1);
  assert.equal(unreadCountDeltaForTransition(false, true, true, true), 0);
  assert.equal(unreadCountDeltaForTransition(false, true, false, false), 0);
  assert.equal(unreadCountDeltaForTransition(true, false, false, true), -1);
  assert.equal(unreadCountDeltaForTransition(true, false, false, false), 0);
  assert.equal(unreadCountDeltaForTransition(true, false, true, true), 0);
  assert.equal(unreadCountDeltaForTransition(true, true, true, true), 0);
});

test("teacher fan-out is limited to an active uploader's verified category, college, and branch", () => {
  const target = normalizeNotificationTarget(engineeringSem3)!;
  const teacher = {
    userId: "teacher-1",
    role: "teacher",
    status: "active",
    approved: true,
    educationCategory: "Engineering",
    dteCode: "05545",
    branch: "Computer Engineering",
  };
  assert.equal(isAuthorizedUploaderForTarget(teacher, "teacher-1", target), true);
  assert.equal(isAuthorizedUploaderForTarget({ ...teacher, branch: "Electrical Engineering" }, "teacher-1", target), false);
  assert.equal(isAuthorizedUploaderForTarget({ ...teacher, dteCode: "6006" }, "teacher-1", target), false);
  assert.equal(isAuthorizedUploaderForTarget({ ...teacher, educationCategory: "Pharmacy" }, "teacher-1", target), false);
  assert.equal(isAuthorizedUploaderForTarget({ ...teacher, status: "pending_approval" }, "teacher-1", target), false);
  assert.equal(isAuthorizedUploaderForTarget({ ...teacher, approved: false }, "teacher-1", target), false);
  assert.equal(isAuthorizedUploaderForTarget(teacher, "different-uid", target), false);
});

test("a read failure keeps the item visible and reports the error", async () => {
  const events: string[] = [];
  const completed = await markThenHideNotification(
    "notice-1",
    async () => { events.push("write"); throw new Error("permission-denied"); },
    () => events.push("hide"),
    () => events.push("error"),
  );
  assert.equal(completed, false);
  assert.deepEqual(events, ["write", "error"]);
});

test("a notification is hidden only after its read write succeeds", async () => {
  const events: string[] = [];
  const completed = await markThenHideNotification(
    "notice-1",
    async () => { events.push("write-start"); await Promise.resolve(); events.push("write-complete"); },
    (id) => events.push(`hide:${id}`),
    () => events.push("error"),
  );
  assert.equal(completed, true);
  assert.deepEqual(events, ["write-start", "write-complete", "hide:notice-1"]);
});
