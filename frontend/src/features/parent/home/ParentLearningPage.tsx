import { useMemo, useState } from "react";
import { CatemyMiniCatSvg, type MiniCatVariant } from "../../../components/ui/CatemyMascot";
import { errorMessage } from "../pages/parentFormat";
import { ChildGate } from "./ChildGate";
import { LessonCard } from "./LessonArt";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { RangePicker } from "./RangePicker";
import { firstName } from "./dates";
import { learnState, topicGroups } from "./learning";

const CATS: MiniCatVariant[] = ["catemy", "orange", "yellow", "blue", "black", "pinkpatch"];

/** What the child has learned, grouped by the same topics the child sees. Each lesson opens its own page. */
export function ParentLearningPage() {
  const { child, progress } = useChildData();
  const [onlyHelp, setOnlyHelp] = useState(false);
  const skills = useMemo(() => progress.data?.skills ?? [], [progress.data]);
  const groups = useMemo(() => topicGroups(skills), [skills]);
  const startedCount = groups.reduce((sum, group) => sum + group.started.length, 0);
  const helpCount = skills.filter((skill) => learnState(skill).key === "help").length;
  const name = child ? firstName(child.fullName) : "con";
  const shown = groups
    .map((group) => ({ ...group, started: onlyHelp ? group.started.filter((skill) => learnState(skill).key === "help") : group.started }))
    .filter((group) => group.started.length > 0);
  const untouched = groups.filter((group) => group.started.length === 0);

  return (
    <ChildGate>
      <ParentPageHeader tag="VIỆC HỌC" title={`${name} đang học gì`} seed={(child?.studentId ?? 0) + 1}
        count={progress.data ? `${startedCount}/${skills.length} bài đã học` : undefined} action={<RangePicker />} />

      {progress.isLoading ? <p className="muted">Đang tải việc học của {name}…</p>
        : progress.error ? <p role="alert">{errorMessage(progress.error)}</p> : <>
          {helpCount > 0 && (
            <div className="ph-toolbar">
              <div className="ph-tabs" role="group" aria-label="Lọc bài học">
                <button type="button" aria-pressed={!onlyHelp} onClick={() => setOnlyHelp(false)}>Tất cả bài đã học</button>
                <button type="button" aria-pressed={onlyHelp} onClick={() => setOnlyHelp(true)}>Cần luyện thêm · {helpCount}</button>
              </div>
            </div>
          )}
          {shown.length === 0 && <section className="panel tc-empty"><CatemyMiniCatSvg variant="yellow" className="ph-empty-cat" aria-hidden="true" />
            <h2>{onlyHelp ? "Không có bài nào cần luyện thêm" : `${name} chưa học bài nào trong khoảng này`}</h2></section>}
          {shown.map((group, index) => (
            <section className="panel ph-topic" key={group.name} aria-label={group.name}>
              <header className="ph-topic-head">
                <CatemyMiniCatSvg variant={CATS[index % CATS.length]} className="ph-topic-cat" aria-hidden="true" />
                <span><small>Chủ đề</small><h2>{group.name}</h2></span>
                <span className="tv4-count">{group.started.length}/{group.total} bài đã học</span>
              </header>
              <div className="ph-lgrid">{group.started.map((skill) => <LessonCard key={skill.skillCode} skill={skill} />)}</div>
            </section>
          ))}
          {!onlyHelp && untouched.length > 0 && (
            <section className="panel ph-untouched">
              <h2>Chưa học</h2>
              <ul>{untouched.map((group) => <li key={group.name}>{group.name}<b>{group.total} bài</b></li>)}</ul>
            </section>
          )}
        </>}
    </ChildGate>
  );
}
