import { useMemo, useState } from "react";
import { CatemyMiniCatSvg } from "../../../components/ui/CatemyMascot";
import { errorMessage } from "../pages/parentFormat";
import { ChildGate } from "./ChildGate";
import { ArtTile, LessonCard } from "./LessonArt";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { RangePicker } from "./RangePicker";
import { firstName } from "./dates";
import { artSlots, learnState, lessonCat, topicGroups } from "./learning";

/** What the child has learned, grouped by the same topics the child sees (and the teacher's library shows). Each lesson opens its own page. */
export function ParentLearningPage() {
  const { child, progress } = useChildData();
  const [onlyHelp, setOnlyHelp] = useState(false);
  const skills = useMemo(() => progress.data?.skills ?? [], [progress.data]);
  const groups = useMemo(() => topicGroups(skills), [skills]);
  const slots = useMemo(() => artSlots(skills), [skills]);
  const startedCount = groups.reduce((sum, group) => sum + group.started.length, 0);
  const helpCount = skills.filter((skill) => learnState(skill).key === "help").length;
  const name = child ? firstName(child.fullName) : "con";
  const shown = groups
    .filter((group) => group.started.length > 0)
    .map((group) => ({ ...group, lessons: onlyHelp ? group.started.filter((skill) => learnState(skill).key === "help") : group.all }))
    .filter((group) => group.lessons.length > 0);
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
                <button type="button" aria-pressed={!onlyHelp} onClick={() => setOnlyHelp(false)}>Tất cả bài học</button>
                <button type="button" aria-pressed={onlyHelp} onClick={() => setOnlyHelp(true)}>Cần luyện thêm · {helpCount}</button>
              </div>
            </div>
          )}
          {shown.length === 0 && <section className="panel tc-empty"><CatemyMiniCatSvg variant="yellow" className="ph-empty-cat" aria-hidden="true" />
            <h2>{onlyHelp ? "Không có bài nào cần luyện thêm" : `${name} chưa học bài nào`}</h2></section>}
          {shown.map((group) => {
            const slot = slots.topicSlot(group.raw);
            return (
              <section className="panel ph-topic" key={group.name} aria-label={group.name}>
                <header className="ph-topic-head">
                  <CatemyMiniCatSvg variant={lessonCat({ topic: slot.topic, lesson: -1 })} className="ph-topic-cat" aria-hidden="true" />
                  <span><small>Chủ đề {slot.topic + 1}</small><h2>{group.name}</h2></span>
                  <span className="tv4-count">{group.started.length}/{group.total} bài đã học</span>
                </header>
                <div className="ph-lgrid">{group.lessons.map((skill) => <LessonCard key={skill.skillCode} skill={skill} slots={slots} />)}</div>
              </section>
            );
          })}
          {!onlyHelp && untouched.length > 0 && (
            <section className="panel ph-untouched" aria-label="Chủ đề chưa học">
              <div className="panelTitle spread"><h2><span className="sectionName">Chưa học</span></h2><span className="tv4-count">{untouched.length} chủ đề</span></div>
              <div className="ph-lgrid ph-lgrid-sm">{untouched.map((group) => (
                <article className="ph-lcard ph-tcard" key={group.name} aria-label={`${group.name}. Chưa học. ${group.total} bài`}>
                  <ArtTile slot={slots.topicSlot(group.raw)} chip="Chưa học" tone="new" />
                  <span className="ph-lbody"><b>{group.name}</b><small>{group.total} bài học đang chờ {name}</small></span>
                </article>
              ))}</div>
            </section>
          )}
        </>}
    </ChildGate>
  );
}
