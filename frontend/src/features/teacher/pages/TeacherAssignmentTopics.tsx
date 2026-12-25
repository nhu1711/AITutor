import type { ReactNode } from "react";
import { BookOpen, Check, Minus } from "lucide-react";
import { stripSkillCode } from "../campus/TeacherVisuals";
import type { AssignmentTopic, LessonCoverage } from "./assignmentTopics";

function Coverage({ lessons }: { lessons: LessonCoverage[] }) {
  return <ul className="tc-cover" aria-label="Các bài học trong chủ đề">{lessons.map((lesson) => {
    const full = lesson.practice && lesson.assessment;
    return <li key={lesson.code} className={full ? "is-full" : lesson.practice || lesson.assessment ? "is-part" : "is-none"}>
      <b>{stripSkillCode(lesson.title)}</b>
      <span className={`tc-cover-flag${lesson.practice ? " is-on" : ""}`} title={lesson.practice ? "Đã giao luyện tập" : "Chưa giao luyện tập"}>
        {lesson.practice ? <Check aria-hidden="true" size={13} /> : <Minus aria-hidden="true" size={13} />}Luyện tập</span>
      <span className={`tc-cover-flag${lesson.assessment ? " is-on" : ""}`} title={lesson.assessment ? "Đã giao kiểm tra" : "Chưa giao kiểm tra"}>
        {lesson.assessment ? <Check aria-hidden="true" size={13} /> : <Minus aria-hidden="true" size={13} />}Kiểm tra</span>
    </li>;
  })}</ul>;
}

/** Assigned work under the chủ đề it belongs to, with the lessons of that topic that have (not) been given practice and a test yet. */
export function TeacherAssignmentTopics<T extends { id: number }>({ topics, render }: {
  topics: AssignmentTopic<T>[]; render: (item: T, index: number) => ReactNode;
}) {
  let index = 0;
  return <div className="tc-topics">{topics.map((group) => {
    const full = group.lessons.filter((lesson) => lesson.practice && lesson.assessment).length;
    const done = group.lessons.length > 0 && full === group.lessons.length;
    return <section className="tc-topic" key={group.topic} aria-label={`Chủ đề ${group.topic}`}>
      <header className="tc-topic-head">
        <i className="tc-topic-ico" aria-hidden="true"><BookOpen size={20} /></i>
        <span className="tc-topic-text"><em>Chủ đề</em><h3>{group.topic}</h3></span>
        {group.lessons.length > 0 && <span className={`tc-topic-badge ${done ? "is-full" : "is-part"}`}>
          {done ? "Đã giao đủ luyện tập và kiểm tra" : `Đủ ${full}/${group.lessons.length} bài học`}</span>}
      </header>
      {group.lessons.length > 0 && <Coverage lessons={group.lessons} />}
      {group.items.length > 0
        ? <div className="tc-assignment-v4-grid">{group.items.map((item) => render(item, index++))}</div>
        : <p className="tc-topic-empty">Chưa giao bài nào trong chủ đề này.</p>}
    </section>;
  })}</div>;
}
