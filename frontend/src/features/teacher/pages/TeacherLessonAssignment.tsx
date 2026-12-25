import { useState, type FormEvent, type SyntheticEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, ClipboardCheck, RotateCcw } from "lucide-react";
import { CatemyHeroSceneSvg } from "../../../components/ui/CatemyMascot";
import type { Exercise } from "../../../types/learning";
import type { TeacherClass, TeacherContent, TeacherCurriculumLesson } from "../../../types/teacher";
import { teacherPreviewExerciseSchema } from "../../../schemas/teacher";
import { ExerciseRenderer } from "../../learning/components/ExerciseRenderer";
import "../../learning/pages/studentLessonDetailV4.css";
import { teacherApi } from "../api/teacherApi";

type AssignmentKind = "PRACTICE" | "ASSESSMENT";

function TeacherAssignmentActivityCard({ item, classId, index, kind }: {
  item: TeacherContent;
  classId: number;
  index: number;
  kind: AssignmentKind;
}) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const preview = useQuery({
    queryKey: ["teacher", classId, "assignment-content-preview", item.kind, item.id],
    queryFn: () => teacherApi.contentPreview(classId, item.id, item.kind as "EXERCISE" | "ASSESSMENT"),
  });
  const question = preview.data?.questions[questionIndex];
  const parsed = teacherPreviewExerciseSchema.safeParse(question?.question);

  function protectAnswerInput(event: SyntheticEvent) {
    const target = event.target;
    if (target instanceof Element && !target.closest(".exercise-instruction")) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  return <article className="tc-assignment-activity-card">
    <header className="tc-assignment-activity-card-head">
      <span>{index + 1}</span>
      <h4>{item.title}</h4>
    </header>
    <div className="tc-assignment-question-preview" aria-label={`Xem trước ${item.title}`}>
      {preview.isLoading ? <p role="status">Đang tải câu hỏi…</p>
        : preview.error ? <div className="tc-assignment-preview-error"><p role="alert">Không tải được bản xem trước.</p><button type="button" onClick={() => void preview.refetch()}><RotateCcw size={15} aria-hidden="true"/> Thử lại</button></div>
          : !preview.data?.questions.length ? <p>Bài này chưa có câu hỏi để xem.</p>
            : !parsed.success ? <p role="alert">Dữ liệu câu hỏi chưa đủ để hiển thị.</p>
              : <div onClickCapture={protectAnswerInput} onPointerDownCapture={protectAnswerInput} onKeyDownCapture={(event) => {
                if (event.key !== "Tab") protectAnswerInput(event);
              }}>
                <ExerciseRenderer key={parsed.data.id} exercise={parsed.data as Exercise} current={questionIndex + 1}
                  total={preview.data.questions.length} showProgress={false} assessmentMode={kind === "ASSESSMENT"}/>
              </div>}
    </div>
    {Boolean(preview.data && preview.data.questions.length > 1) && <nav className="tc-assignment-card-question-nav" aria-label={`Câu hỏi của ${item.title}`}>
      <button type="button" disabled={questionIndex === 0} onClick={() => setQuestionIndex((value) => value - 1)} aria-label="Câu trước">←</button>
      <span>Câu {questionIndex + 1}/{preview.data?.questions.length}</span>
      <button type="button" disabled={questionIndex === (preview.data?.questions.length ?? 1) - 1} onClick={() => setQuestionIndex((value) => value + 1)} aria-label="Câu tiếp">→</button>
    </nav>}
  </article>;
}

/** Suggested deadline for the date field: three days from now at 20:00 local time, which the teacher can still change. */
function defaultDueInput() {
  const due = new Date();
  due.setDate(due.getDate() + 3);
  due.setHours(20, 0, 0, 0);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${due.getFullYear()}-${pad(due.getMonth() + 1)}-${pad(due.getDate())}T${pad(due.getHours())}:${pad(due.getMinutes())}`;
}

export function TeacherLessonAssignment({ curriculum, content, classes, selectedClassId, studentCount, busy, initialLessonCode, initialKind, initialContentIds, onClassChange, onChooseFromLibrary, onAssign }: {
  curriculum: TeacherCurriculumLesson[];
  content: TeacherContent[];
  classes: TeacherClass[];
  selectedClassId: number;
  studentCount: number;
  busy: boolean;
  initialLessonCode?: string;
  initialKind?: AssignmentKind;
  initialContentIds: number[];
  onClassChange: (classId: number) => void;
  onChooseFromLibrary: () => void;
  onAssign: (kind: AssignmentKind, title: string, ids: number[], due: string) => void;
}) {
  const [due, setDue] = useState(defaultDueInput);
  // Ids repeat across exercises, assessments and materials, so look each one up within the kind being assigned.
  const wantedKind = initialKind ? (initialKind === "ASSESSMENT" ? "ASSESSMENT" : "EXERCISE") : undefined;
  const selected = initialContentIds
    .map((id) => content.find((item) => item.id === id && (!wantedKind || item.kind === wantedKind)))
    .filter((item): item is TeacherContent => Boolean(item));
  const selectedLessonCode = selected.find((item) => item.lessonCode)?.lessonCode ?? initialLessonCode;
  const lesson = curriculum.find((item) => item.code === selectedLessonCode);
  const kind = initialKind ?? (selected[0]?.kind === "ASSESSMENT" ? "ASSESSMENT" : "PRACTICE");
  const expectedContentKind = kind === "ASSESSMENT" ? "ASSESSMENT" : "EXERCISE";
  const selectedLessonCodes = new Set(selected.map((item) => item.lessonCode).filter((code): code is string => Boolean(code)));
  const validSelected = selected.filter((item) => item.kind === expectedContentKind && item.lessonCode === lesson?.code);
  const sameLesson = selectedLessonCodes.size <= 1 && (!selectedLessonCodes.size || selectedLessonCodes.has(lesson?.code ?? ""));
  const assessmentSelectionIsValid = kind !== "ASSESSMENT" || validSelected.length === 1;
  const ready = Boolean(lesson && sameLesson && validSelected.length && validSelected.length === selected.length && assessmentSelectionIsValid);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || !lesson) return;
    const label = kind === "PRACTICE" ? "Luyện tập" : "Kiểm tra";
    onAssign(kind, `${label}: ${lesson.title}`, validSelected.map((item) => item.id), due);
  }

  return <div className="teacher-form tc-new-assignment">
    <div className="tc-assignment-top-row">
      <label htmlFor="tc-assignment-class">Giao cho lớp
        <select id="tc-assignment-class" aria-label="Lớp nhận bài" value={selectedClassId} onChange={(event) => onClassChange(Number(event.target.value))}>
          {classes.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <button type="button" className="tc-assignment-change" onClick={onChooseFromLibrary}>Chọn nội dung khác</button>
    </div>
    {ready && lesson ? <form onSubmit={submit}>
      <section className="sldv4-hero tc-assignment-lesson-hero" aria-label={lesson.title}>
        <div className="sldv4-hero-body"><h3 className="sldv4-hero-title">{lesson.title}</h3></div>
        <div className="sldv4-hero-art"><CatemyHeroSceneSvg/></div>
      </section>
      <h3 className="tc-assignment-kind-heading">{kind === "PRACTICE" ? <BookOpen aria-hidden="true" size={21}/> : <ClipboardCheck aria-hidden="true" size={21}/>} {kind === "PRACTICE" ? "Bài luyện tập" : "Bài kiểm tra"}</h3>
      <div className="tc-assignment-activity-grid">
        {validSelected.map((item, index) => <TeacherAssignmentActivityCard key={item.id} item={item} classId={selectedClassId} index={index} kind={kind}/>) }
      </div>
      <div className="tc-assignment-submit">
        <label>Hạn hoàn thành<input type="datetime-local" required value={due} onChange={(event) => setDue(event.target.value)} /></label>
        <button className="button" disabled={busy || !studentCount || !due} type="submit">Giao bài cho lớp <ArrowRight aria-hidden="true" size={17}/></button>
      </div>
    </form> : <section className="tc-assignment-empty" role={selected.length ? "alert" : undefined}>
      <div className="tc-assignment-selection-icon" aria-hidden="true"><BookOpen size={23}/></div>
      <div>
        <h3>{selected.length ? (!lesson ? "Không tìm thấy bài học" : sameLesson ? "Bộ nội dung chưa hợp lệ" : "Nội dung không cùng bài học") : "Chọn bài trong kho bài tập"}</h3>
        <p>{selected.length ? (!lesson ? "Hãy mở lại kho bài tập và chọn lại bài học." : sameLesson && !assessmentSelectionIsValid ? "Mỗi lần giao chỉ nhận một bài kiểm tra. Hãy quay lại kho bài tập và chọn đúng bài kiểm tra của bài học này." : "Hãy quay lại kho bài tập và chọn nội dung thuộc cùng một bài học.") : "Chọn bài học, rồi xem trước trọn bộ bài luyện tập hoặc bài kiểm tra."}</p>
      </div>
      <button type="button" className="button" onClick={onChooseFromLibrary}>Mở kho bài tập <ArrowRight aria-hidden="true" size={17}/></button>
    </section>}
  </div>;
}
