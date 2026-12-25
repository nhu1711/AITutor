import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Lightbulb } from "lucide-react";
import { useParams } from "react-router-dom";
import { parentApi } from "../api/parentApi";
import { errorMessage } from "../pages/parentFormat";
import { ActivityItem } from "./ActivityItem";
import { ChildGate } from "./ChildGate";
import { ArtTile, Stars } from "./LessonArt";
import { useChildData } from "./ParentHomeContext";
import { ParentPageHeader } from "./ParentPageHeader";
import { RangePicker } from "./RangePicker";
import { MasteryLine } from "./charts";
import { dayMonth, firstName, localDayOf } from "./dates";
import { artSlots, learnState, lessonLine, lessonName, parentTip } from "./learning";

type Kind = "ALL" | "PRACTICE" | "ASSESSMENT";

/** One lesson of the child: how it is going, the test scores over time, and every try. */
export function ParentLessonPage() {
  const { skillCode = "" } = useParams();
  const { studentId, child, progress, from, to } = useChildData();
  const [kind, setKind] = useState<Kind>("ALL");
  const [shown, setShown] = useState(8);
  const skill = progress.data?.skills.find((item) => item.skillCode === skillCode);
  const slots = useMemo(() => artSlots(progress.data?.skills ?? []), [progress.data]);
  const history = useQuery({
    queryKey: ["parent", "skill-history", studentId, skillCode, from, to],
    queryFn: () => parentApi.skillHistory(studentId ?? 0, skillCode, from, to), enabled: studentId !== null && Boolean(skillCode),
  });
  const name = child ? firstName(child.fullName) : "con";
  const attempts = useMemo(() => {
    const all = [...(history.data?.assessments ?? []), ...(history.data?.practice ?? [])].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
    return kind === "ALL" ? all : all.filter((item) => item.kind === kind);
  }, [history.data, kind]);
  const points = (history.data?.masteryHistory ?? []).slice().sort((a, b) => a.completedAt.localeCompare(b.completedAt)).map((point) => ({
    key: String(point.sessionId), level: point.masteryLevel,
    value: point.questionCount ? point.correctCount / point.questionCount : point.normalizedScore,
    label: dayMonth(localDayOf(point.completedAt)),
    title: `${new Date(point.completedAt).toLocaleDateString("vi-VN")}: ${point.correctCount}/${point.questionCount} câu`,
  }));
  const practiceCount = history.data?.practice.length ?? 0;
  const testCount = history.data?.assessments.length ?? 0;
  const title = skill ? lessonName(skill) : "Bài học";
  const state = skill ? learnState(skill) : null;

  return (
    <ChildGate>
      <ParentPageHeader tag="BÀI HỌC" title={title} seed={(child?.studentId ?? 0) + 1}
        back={{ to: "/parent/learning", label: `Việc học của ${name}` }} action={<RangePicker />} />
      {progress.isLoading ? <p className="muted">Đang tải…</p> : progress.error ? <p role="alert">{errorMessage(progress.error)}</p>
        : !skill || !state ? <section className="panel tc-empty"><h2>Không tìm thấy bài học này</h2></section> : <>
          <section className="ph-feature" aria-label="Tình hình bài học">
            <div className="ph-feature-copy ph-lesson-copy">
              <ArtTile slot={slots.skillSlot(skill)} lesson chip={state.label} tone={state.key} />
              <div>
                <Stars count={state.stars} />
                <p><Lightbulb aria-hidden="true" size={16} /> {parentTip(skill, name)}</p>
              </div>
            </div>
            <div className="ph-feature-days">
              <strong>{skill.latestAssessmentTotal !== null ? <>{skill.latestAssessmentCorrect}<small>/{skill.latestAssessmentTotal}</small></> : "–"}</strong>
              <span>{skill.latestAssessmentTotal !== null ? "câu đúng ở bài kiểm tra gần nhất" : "chưa làm bài kiểm tra"}</span>
              <span className="ph-feature-line">{lessonLine(skill)}</span>
            </div>
          </section>

          {history.error ? <p role="alert">{errorMessage(history.error)}</p> : (
            <div className="ph-grid even">
              <section className="panel">
                <div className="panelTitle"><h2><span className="sectionName">Điểm các bài kiểm tra</span></h2></div>
                {history.isLoading ? <p className="muted">Đang tải…</p> : points.length ? <MasteryLine points={points} />
                  : <p className="ph-empty">Chưa có bài kiểm tra nào hoàn thành trong khoảng ngày đã chọn.</p>}
              </section>
              <section className="panel">
                <div className="panelTitle spread"><h2><span className="sectionName">Các lần {name} làm</span></h2></div>
                <div className="ph-tabs" role="group" aria-label="Loại lượt làm">
                  {([["ALL", "Tất cả", practiceCount + testCount], ["PRACTICE", "Luyện tập", practiceCount], ["ASSESSMENT", "Kiểm tra", testCount]] as const).map(([value, label, count]) => (
                    <button key={value} type="button" aria-pressed={kind === value} disabled={count === 0}
                      onClick={() => { setKind(value); setShown(8); }}>{label} · {count}</button>
                  ))}
                </div>
                {!attempts.length ? <p className="ph-empty">Chưa có lượt làm nào trong khoảng ngày đã chọn.</p>
                  : attempts.slice(0, shown).map((item) => <ActivityItem key={`${item.kind}-${item.activityId}`} activity={item} withDate />)}
                {attempts.length > shown && <div className="ph-more"><button type="button" className="link" onClick={() => setShown((n) => n + 10)}>Xem thêm</button></div>}
              </section>
            </div>
          )}
        </>}
    </ChildGate>
  );
}
