import type { TeacherContent, TeacherCurriculumLesson } from "../../../types/teacher";

/** What the topic view needs to know about an assignment (the Teacher assignment DTO satisfies it). */
export interface AssignmentLike {
  kind: "PRACTICE" | "ASSESSMENT";
  review: boolean;
  status: string;
  contentIds: number[];
}

export interface LessonCoverage {
  code: string;
  title: string;
  /** A practice or review assignment of this lesson is open or finished (not stopped). */
  practice: boolean;
  /** A test of this lesson has been given. */
  assessment: boolean;
}

export interface AssignmentTopic<T> {
  topic: string;
  items: T[];
  lessons: LessonCoverage[];
}

export const OTHER_TOPIC = "Chủ đề khác";

/** The lesson (and its topic) an assignment belongs to, found through its first exercise or assessment. */
function lessonOf(item: AssignmentLike, content: TeacherContent[]) {
  const wanted = item.kind === "ASSESSMENT" ? "ASSESSMENT" : "EXERCISE";
  const ids = new Set(item.contentIds);
  return content.find((entry) => entry.kind === wanted && ids.has(entry.id) && entry.lessonCode) ?? null;
}

/**
 * Splits assignments into the topics (chủ đề) of the curriculum and, for each topic, tells which lessons already got practice and a test.
 * `visible` are the assignments being listed (after the tab filter); coverage is always worked out from `all` so that a filter never hides what was given.
 * With `includeEmpty`, topics without any visible assignment are listed too, so the teacher can see what has not been assigned yet.
 */
export function groupAssignmentsByTopic<T extends AssignmentLike>(
  visible: T[], all: T[], content: TeacherContent[], curriculum: TeacherCurriculumLesson[], includeEmpty: boolean,
): AssignmentTopic<T>[] {
  const lessonsByTopic = new Map<string, TeacherCurriculumLesson[]>();
  for (const lesson of curriculum) lessonsByTopic.set(lesson.topicName, [...(lessonsByTopic.get(lesson.topicName) ?? []), lesson]);

  const given = { practice: new Set<string>(), assessment: new Set<string>() };
  for (const item of all) {
    if (item.status === "CLOSED") continue;
    const code = lessonOf(item, content)?.lessonCode;
    if (!code) continue;
    (item.kind === "ASSESSMENT" ? given.assessment : given.practice).add(code);
  }

  const itemsByTopic = new Map<string, T[]>();
  for (const item of visible) {
    const topic = lessonOf(item, content)?.topicName || OTHER_TOPIC;
    itemsByTopic.set(topic, [...(itemsByTopic.get(topic) ?? []), item]);
  }

  const topics = [...lessonsByTopic.keys(), ...[...itemsByTopic.keys()].filter((topic) => !lessonsByTopic.has(topic))];
  return topics
    .filter((topic) => includeEmpty || itemsByTopic.has(topic))
    .map((topic) => ({
      topic,
      items: itemsByTopic.get(topic) ?? [],
      lessons: (lessonsByTopic.get(topic) ?? []).map((lesson) => ({
        code: lesson.code, title: lesson.title, practice: given.practice.has(lesson.code), assessment: given.assessment.has(lesson.code),
      })),
    }))
    // "Chủ đề khác" (assignments whose lesson is unknown) always comes last.
    .sort((a, b) => Number(a.topic === OTHER_TOPIC) - Number(b.topic === OTHER_TOPIC));
}
