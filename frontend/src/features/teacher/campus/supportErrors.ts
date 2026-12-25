import type { TeacherDifficultyGroup } from "../../../types/teacher";

/** Errors produced by speech or handwriting recognition describe the recogniser, not the child, so Teacher screens never show them. */
const RECOGNISER_ERRORS = new Set(["SPOKEN_NUMBER_MISMATCH", "WRITTEN_NUMBER_MISMATCH"]);

export const isRecogniserError = (errorCode: string) => RECOGNISER_ERRORS.has(errorCode);

const TONES = [
  { bg: "#ffe9e0", fg: "#b3400a" }, { bg: "#e3efff", fg: "#1d4fb8" }, { bg: "#e2f8ea", fg: "#0a7a3e" },
  { bg: "#f1e6ff", fg: "#6a1fc2" }, { bg: "#fff4cc", fg: "#8a6100" }, { bg: "#ffe3f0", fg: "#b3195f" },
];
/** A stable colour for each error label so the teacher recognises it at a glance. */
export function errorTone(errorCode: string) {
  let hash = 0;
  for (const char of errorCode) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

/**
 * Students who need support: the same error on at least two attempts (BR-08). One wrong answer is only worth watching.
 * Support and Reports both count from this, so the two numbers always agree.
 */
export function studentsNeedingSupport(groups: TeacherDifficultyGroup[]) {
  const ids = new Set<number>();
  for (const group of groups) {
    if (group.patternStatus !== "STABLE_PATTERN" || isRecogniserError(group.errorCode)) continue;
    group.students.forEach((student) => ids.add(student.studentId));
  }
  return ids;
}
