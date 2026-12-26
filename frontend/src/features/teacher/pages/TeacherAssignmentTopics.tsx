import type { ReactNode } from "react";
import { BookOpen } from "lucide-react";
import type { AssignmentTopic } from "./assignmentTopics";

/** Assigned work grouped under the chủ đề it belongs to. */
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
      {group.items.length > 0
        ? <div className="tc-assignment-v4-grid">{group.items.map((item) => render(item, index++))}</div>
        : <p className="tc-topic-empty">Chưa giao bài nào trong chủ đề này.</p>}
    </section>;
  })}</div>;
}
