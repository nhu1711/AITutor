export type Role = "STUDENT" | "TEACHER" | "PARENT";
export type Subject = {
  id: string;
  name: string;
  grade: string;
  description: string;
  available: boolean;
};
export type Topic = {
  id: string;
  subjectId: string;
  name: string;
  description: string;
};
export type Lesson = {
  id: string;
  topicId: string;
  title: string;
  summary: string;
  skill: string;
  minutes: number;
};
