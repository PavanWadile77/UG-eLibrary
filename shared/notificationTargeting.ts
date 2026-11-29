export type EducationCategory =
  | "Engineering"
  | "Pharmacy"
  | "Polytechnic"
  | "B.Sc. Nursing"
  | "BCA";

export interface NotificationTarget {
  educationCategory: string;
  collegeCode: string;
  branch: string;
  semester: string | number;
}

export interface NormalizedNotificationTarget {
  educationCategory: EducationCategory;
  collegeCode: string;
  branch: string;
  semester: string;
}

const CATEGORY_ALIASES: Record<string, EducationCategory> = {
  engineering: "Engineering",
  "engineering/b.tech": "Engineering",
  "engineering / b.tech": "Engineering",
  "b.tech": "Engineering",
  pharmacy: "Pharmacy",
  polytechnic: "Polytechnic",
  "polytechnic / diploma": "Polytechnic",
  diploma: "Polytechnic",
  "b.sc. nursing": "B.Sc. Nursing",
  "bsc nursing": "B.Sc. Nursing",
  "b.sc nursing": "B.Sc. Nursing",
  bca: "BCA",
};

const BRANCH_ALIASES: Record<string, string> = {
  // Explicit short forms already recognized by admin_panel/src/utils/branchUtils.ts.
  cse: "computerscienceandengineering",
  it: "informationtechnology",
  aiandds: "artificialintelligenceanddatascience",
  aiandml: "artificialintelligenceandmachinelearning",
  entc: "electronicstelecommunicationengineering",
  extc: "electronicstelecommunicationengineering",
};

export function normalizeEducationCategory(value: unknown): EducationCategory | null {
  if (typeof value !== "string") return null;
  return CATEGORY_ALIASES[value.trim().toLocaleLowerCase("en-US")] ?? null;
}

export function normalizeCollegeCode(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const code = String(value).trim().toLocaleUpperCase("en-US");
  return code.length > 0 && code.length <= 24 ? code : null;
}

export function normalizeBranch(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const branch = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "");
  const canonicalBranch = BRANCH_ALIASES[branch] ?? branch;
  return canonicalBranch.length > 0 && canonicalBranch.length <= 100 ? canonicalBranch : null;
}

export function normalizeSemester(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const match = String(value).trim().match(/^(?:(?:sem(?:ester)?)\s*)?([1-8])$/i);
  return match?.[1] ?? null;
}

export function normalizeNotificationTarget(
  target: NotificationTarget,
): NormalizedNotificationTarget | null {
  const educationCategory = normalizeEducationCategory(target.educationCategory);
  const collegeCode = normalizeCollegeCode(target.collegeCode);
  const branch = normalizeBranch(target.branch);
  const semester = normalizeSemester(target.semester);
  if (!educationCategory || !collegeCode || !branch || !semester) return null;
  return { educationCategory, collegeCode, branch, semester };
}

export function notificationTopic(target: NormalizedNotificationTarget): string {
  return `college_${target.collegeCode.toLocaleLowerCase("en-US")}_${target.educationCategory
    .toLocaleLowerCase("en-US")
    .replace(/[^a-z0-9]+/g, "")}_${target.branch}_sem_${target.semester}`;
}

export function notificationTopicsForStudent(topic: string | null): string[] {
  return topic ? [...new Set([topic, "announcements"])] : [];
}

export function recipientNotificationId(sourceId: string, recipientUid: string): string {
  return `${sourceId}__${recipientUid}`;
}

export function hasMatchingTarget(
  left: NotificationTarget,
  right: NotificationTarget,
): boolean {
  const a = normalizeNotificationTarget(left);
  const b = normalizeNotificationTarget(right);
  return !!a && !!b && a.educationCategory === b.educationCategory &&
    a.collegeCode === b.collegeCode && a.branch === b.branch && a.semester === b.semester;
}

export function isAuthorizedUploaderForTarget(
  profile: Record<string, unknown>,
  uid: string,
  target: NormalizedNotificationTarget,
): boolean {
  if (!uid || profile.userId !== uid || profile.status === "suspended") return false;
  if (profile.role === "admin") return true;
  if (profile.role !== "teacher" || profile.status !== "active" || profile.approved === false) return false;
  const collegeCode = profile.dteCode ?? profile.collegeCode;
  const uploaderTarget = normalizeNotificationTarget({
    educationCategory: typeof profile.educationCategory === "string" ? profile.educationCategory : "",
    collegeCode: typeof collegeCode === "string" ? collegeCode : typeof collegeCode === "number" ? String(collegeCode) : "",
    branch: typeof profile.branch === "string" ? profile.branch : "",
    semester: target.semester,
  });
  return !!uploaderTarget && targetsMatch(uploaderTarget, target);
}

function targetsMatch(left: NormalizedNotificationTarget, right: NormalizedNotificationTarget): boolean {
  return left.educationCategory === right.educationCategory && left.collegeCode === right.collegeCode &&
    left.branch === right.branch && left.semester === right.semester;
}

export function createdAfterEligibility(
  createdAtMillis: number | null | undefined,
  eligibleFromMillis: number | null | undefined,
): boolean {
  return typeof createdAtMillis === "number" && Number.isFinite(createdAtMillis) &&
    typeof eligibleFromMillis === "number" && Number.isFinite(eligibleFromMillis) &&
    createdAtMillis >= eligibleFromMillis;
}

export function notificationRecipientMismatchReason(
  profile: Record<string, unknown>,
  documentUid: string,
  target: NormalizedNotificationTarget,
  createdAtMillis: number | null | undefined,
  eligibleFromMillis: number | null | undefined,
): string | null {
  if (!documentUid || profile.userId !== documentUid) return "profile-uid-mismatch";
  if (profile.role !== "student") return "profile-not-student";
  if (profile.status !== "active") return "profile-not-active";
  if (profile.approved === false) return "profile-not-approved";
  if (typeof eligibleFromMillis !== "number" || !Number.isFinite(eligibleFromMillis)) return "missing-eligibility-cutoff";
  if (!createdAfterEligibility(createdAtMillis, eligibleFromMillis)) return "resource-before-eligibility-cutoff";

  const profileCollegeCode = profile.dteCode ?? profile.collegeCode;
  const currentTarget = normalizeNotificationTarget({
    educationCategory: typeof profile.educationCategory === "string" ? profile.educationCategory : "",
    collegeCode: typeof profileCollegeCode === "string" || typeof profileCollegeCode === "number" ? String(profileCollegeCode) : "",
    branch: typeof profile.branch === "string" ? profile.branch : "",
    semester: typeof profile.semester === "string" || typeof profile.semester === "number" ? profile.semester : "",
  });
  if (!currentTarget) return "profile-target-incomplete-or-invalid";
  if (currentTarget.educationCategory !== target.educationCategory) return "education-category-mismatch";
  if (currentTarget.collegeCode !== target.collegeCode) return "college-code-mismatch";
  if (currentTarget.branch !== target.branch) return "branch-mismatch";
  if (currentTarget.semester !== target.semester) return "semester-mismatch";
  return null;
}

export interface NotificationVisibilityRecord {
  recipientUserId: string;
  targetType: "academic" | "general";
  isRead: boolean;
  educationCategoryNormalized?: string;
  collegeCodeNormalized?: string;
  branchNormalized?: string;
  semesterNormalized?: string;
}

export function isNotificationVisibleToStudent(
  notification: NotificationVisibilityRecord,
  recipientUid: string,
  profile: NotificationTarget,
  createdAtMillis: number | null | undefined,
  eligibleFromMillis: number | null | undefined,
): boolean {
  if (!recipientUid || notification.recipientUserId !== recipientUid || notification.isRead !== false ||
      !createdAfterEligibility(createdAtMillis, eligibleFromMillis)) return false;
  if (notification.targetType === "general") return true;
  if (notification.targetType !== "academic") return false;
  const target = normalizeNotificationTarget(profile);
  if (!target) return false;
  return notification.educationCategoryNormalized === target.educationCategory.toLocaleLowerCase("en-US").replace(/[^a-z0-9]+/g, "") &&
    notification.collegeCodeNormalized === target.collegeCode &&
    notification.branchNormalized === target.branch && notification.semesterNormalized === target.semester;
}

export function unreadCountDeltaForTransition(
  wasUnread: boolean,
  isUnread: boolean,
  currentlyUnread: boolean,
  wasCounted: boolean,
): -1 | 0 | 1 {
  const delta = !wasUnread && isUnread ? 1 : wasUnread && !isUnread ? -1 : 0;
  if (delta === 1 && (!currentlyUnread || wasCounted)) return 0;
  if (delta === -1 && (currentlyUnread || !wasCounted)) return 0;
  return delta as -1 | 0 | 1;
}
