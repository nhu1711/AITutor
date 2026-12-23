import { useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useSearchParams } from "react-router-dom";
import { teacherApi } from "../api/teacherApi";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import { CatemyHeroSceneSvg, CatemyMiniCatSvg, type MiniCatVariant } from "../../../components/ui/CatemyMascot";
import type { TeacherContent, TeacherCurriculumLesson } from "../../../types/teacher";
import { stripSkillCode } from "../campus/TeacherVisuals";
import "../../learning/pages/studentTopicsV4.css";
import "../../learning/pages/studentLessonDetailV4.css";
import "./teacherLibraryCampus.css";
import { TeacherTopicGallery } from "./TeacherTopicGallery";

type Mode = "learn" | "practice" | "test";
export function TeacherLibraryCampus({ curriculum, content, classId, loading, error, renderPreview, renderContentPreview, renderPracticePreview, assignmentFlow = false, onSelectAssignmentContent }: {
  curriculum: TeacherCurriculumLesson[]; content: TeacherContent[]; classId: number; loading: boolean; error?: string;
  renderPreview: (id: number) => ReactNode; renderContentPreview: (item: TeacherContent) => ReactNode;
  renderPracticePreview: (items: TeacherContent[]) => ReactNode;
  assignmentFlow?: boolean;
  onSelectAssignmentContent?: (kind: "PRACTICE" | "ASSESSMENT", lessonCode: string, ids: number[]) => void;
}) {
  const navigate = useNavigate();
  const campus = useTeacherCampus();
  const grades = useQuery({ queryKey: ["teacher", "grades"], queryFn: teacherApi.grades, retry: false });
  const gradeId = campus?.classes.find((item) => item.id === classId)?.gradeId;
  const gradeName = grades.data?.find((grade) => grade.id === gradeId)?.name;
  // "Toán · Lớp 1": the subject and grade the teacher is browsing, like Student's subject page.
  const libraryTitle = [curriculum[0]?.subjectName, gradeName].filter(Boolean).join(" · ") || "Kho học liệu";
  const [params, setParams] = useSearchParams();
  const [closedTopics, setClosedTopics] = useState<Set<string>>(() => new Set());
  const topics = useMemo(() => {
    const map = new Map<string, TeacherCurriculumLesson[]>();
    curriculum.forEach((item) => map.set(item.topicName, [...(map.get(item.topicName) ?? []), item]));
    return [...map.entries()];
  }, [curriculum]);
  const lesson = curriculum.find((item) => item.code === params.get("lesson"));
  const topicSelection = params.get("topic");
  const mode = params.get("mode") as Mode | null;
  const lessonItems = lesson ? content.filter((item) => item.lessonCode === lesson.code) : [];
  const lessonCatalogEntry = lesson ? content.find((item) => item.kind === "LESSON" && item.code === lesson.code) : undefined;
  const primarySkillCode = lessonCatalogEntry?.skillCode
    ?? lessonItems.find((item) => item.kind === "EXERCISE" && item.skillCode)?.skillCode;
  // Some catalog records can be attached through more than one lesson relation.
  // Keep exercise and assessment records aligned to the lesson's primary skill.
  const items = lessonItems.filter((item) =>
    !primarySkillCode || (item.kind !== "EXERCISE" && item.kind !== "ASSESSMENT") || item.skillCode === primarySkillCode,
  );
  const exercises = items.filter((item) => item.kind === "EXERCISE").sort((a, b) => a.code.localeCompare(b.code, "en", { numeric: true }));
  const assessments = items.filter((item) => item.kind === "ASSESSMENT");
  const materials = items.filter((item) => item.kind === "MATERIAL");
  const cats: MiniCatVariant[] = ["catemy", "orange", "yellow", "blue", "pinkpatch", "black"];
  function setLibraryView(next: { topic?: string; lesson?: string; mode?: Mode }) {
    const nextParams = new URLSearchParams();
    for (const key of ["topic", "lesson", "mode"] as const) {
      if (next[key]) nextParams.set(key, next[key]);
    }
    setParams(nextParams);
  }
  function openLesson(item: TeacherCurriculumLesson) { setLibraryView({ lesson: item.code, topic: item.topicName }); }
  function changeMode(next: Mode | null) {
    if (lesson) setLibraryView(next ? { lesson: lesson.code, topic: lesson.topicName, mode: next } : { lesson: lesson.code, topic: lesson.topicName });
  }
  function goToAssignment(kind: "PRACTICE" | "ASSESSMENT", ids: number[]) {
    if (!lesson || !ids.length) return;
    if (assignmentFlow && onSelectAssignmentContent) {
      onSelectAssignmentContent(kind, lesson.code, ids);
      return;
    }
    navigate("/teacher/assignments", { state: { classId, lessonCode: lesson.code, kind, contentIds: ids } });
  }

  if (error) return <section className="card teacher-panel"><p role="alert">{error}</p></section>;
  if (loading) return <p role="status">Đang tải chương trình…</p>;
  if (!topics.length) return <p>Chưa có bài học cho lớp này.</p>;

  return <div className={`tc-library-v4${!lesson && !topicSelection ? " is-gallery" : ""}`}>
    {lesson ? <>
      <button className="tc-library-v4-back" type="button" onClick={() => mode ? changeMode(null) : setLibraryView({ topic: lesson.topicName })}><ArrowLeft size={17} aria-hidden="true"/> {mode ? "Quay lại bài học" : "Quay lại chủ đề"}</button>
      <div className="sldv4-hero"><div className="sldv4-hero-body"><div className="sldv4-hero-pills"><span className="sldv4-pill">{exercises.length} bài luyện tập</span><span className="sldv4-pill sldv4-pill--yellow">{assessments.length} bài kiểm tra</span></div><h2 className="sldv4-hero-title">{stripSkillCode(lesson.title)}</h2></div><div className="sldv4-hero-art"><CatemyHeroSceneSvg/></div></div>
      {!mode ? <section className="sldv4-band sldv4-band--violet"><div className="sldv4-band-head"><h2 className="sldv4-band-title">Chọn hoạt động</h2><div className="sldv4-band-underline"/></div><div className="sldv4-action-grid">{([ ["learn", "Học bài", "catemy", "learn"], ["practice", "Luyện tập", "orange", "practice"], ["test", "Kiểm tra", "pinkpatch", "assess"] ] as const).map(([key, label, cat, style], index) => <article className="sldv4-action-card" key={key}><div className={`sldv4-action-top sldv4-action-top--${style}`}><div><span className="sldv4-action-step">Bước {index + 1}</span><h3 className="sldv4-action-name">{label}</h3></div><CatemyMiniCatSvg variant={cat} className="sldv4-action-cat"/></div><div className="sldv4-action-foot"><button type="button" className="tc-library-v4-button" onClick={() => changeMode(key)}>{label} <ArrowRight size={17}/></button></div></article>)}</div></section>
        : <section className="tc-library-v4-content"><h2>{mode === "learn" ? "Học bài" : mode === "practice" ? "Luyện tập" : "Kiểm tra"}</h2>
          {mode === "learn" ? materials.length ? materials.map((item) => <article key={item.id} className="tc-library-v4-item"><h3>{item.title}</h3>{renderPreview(item.id)}</article>) : <p>Chưa có học liệu cho bài học này.</p>
            : mode === "practice" ? exercises.length ? <>{renderPracticePreview(exercises)}{assignmentFlow && <button className="tc-library-v4-button" type="button" onClick={() => goToAssignment("PRACTICE", exercises.map((item) => item.id))}>Giao bài luyện tập cho lớp</button>}</> : <p>Chưa có bài luyện tập.</p>
              : assessments.length ? <>{assessments.map((item) => <article key={item.id} className="tc-library-v4-item"><h3>{stripSkillCode(item.title)}</h3>{renderContentPreview(item)}</article>)}{assignmentFlow && <button className="tc-library-v4-button" type="button" onClick={() => goToAssignment("ASSESSMENT", assessments.map((item) => item.id))}>Giao bài kiểm tra cho lớp</button>}</> : <p>Chưa có bài kiểm tra.</p>}
        </section>}
    </> : !topicSelection ? <TeacherTopicGallery title={assignmentFlow ? "Kho bài tập" : libraryTitle} topics={topics.map(([name]) => name)} onSelect={(topic) => setLibraryView({ topic })}/> : <><button className="tc-library-v4-back" type="button" onClick={() => setLibraryView({})}><ArrowLeft size={17}/> Quay lại các chủ đề</button><header className="tc-library-v4-heading"><h2>{assignmentFlow ? "Kho bài tập" : libraryTitle}</h2></header>
      {topics.map(([topic, lessons], topicIndex) => {
        const visible = topic === topicSelection ? lessons : [];
        if (!visible.length) return null;
        const expanded = !closedTopics.has(topic);
        return <section className="tc-library-v4-topic" key={topic}><button type="button" className="stv4-topic-toggle" aria-expanded={expanded} onClick={() => setClosedTopics((old) => { const next = new Set(old); if (next.has(topic)) next.delete(topic); else next.add(topic); return next; })}><span className="stv4-topic-toggle-left"><CatemyMiniCatSvg variant={cats[topicIndex % cats.length]} className="stv4-topic-cat"/><span><span className="stv4-topic-kicker">Chủ đề {topicIndex + 1}</span><strong className="stv4-topic-name">{topic}</strong></span></span><span className="stv4-topic-toggle-right"><span className="stv4-topic-count">{visible.length} bài</span>{expanded ? <ChevronUp/> : <ChevronDown/>}</span></button>
          {expanded && <div className="stv4-lesson-grid">{visible.map((item) => { const lessonIndex = lessons.indexOf(item); return <article className="stv4-lesson-card" key={item.id}><div className="stv4-lesson-top"><CatemyMiniCatSvg variant={cats[(topicIndex + lessonIndex + 1) % cats.length]} className="stv4-lesson-cat"/><span className="stv4-lesson-num">Bài {lessonIndex + 1}</span></div><h3 className="stv4-lesson-title">{stripSkillCode(item.title)}</h3><button type="button" className="tc-library-v4-button" onClick={() => openLesson(item)}>Vào bài học <ArrowRight size={17}/></button></article>; })}</div>}
        </section>;
      })}</>}
  </div>;
}
