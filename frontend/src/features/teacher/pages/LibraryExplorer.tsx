import { useMemo, useState, type ReactNode } from "react";
import { Award, BookOpen, ClipboardCheck, ClipboardList, FileText, PencilLine, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { TeacherContent, TeacherCurriculumLesson } from "../../../types/teacher";
import { Drawer, stripSkillCode } from "../campus/TeacherVisuals";
import cat from "../campus/assets/03-meo-vang.svg";
import "./libraryExplorer.css";

type Topic = { key: string; title: string; lessons: TeacherCurriculumLesson[] };
type Tab = "MATERIAL" | "EXERCISE" | "ASSESSMENT";
const kinds: { key: Tab; label: string; icon: ReactNode }[] = [
  { key: "MATERIAL", label: "Học liệu", icon: <FileText size={15} /> },
  { key: "EXERCISE", label: "Bài tập", icon: <ClipboardList size={15} /> },
  { key: "ASSESSMENT", label: "Kiểm tra", icon: <ClipboardCheck size={15} /> },
];
const typeName: Record<string, string> = {
  MULTIPLE_CHOICE: "Trắc nghiệm", TAP_TO_COUNT: "Chạm đếm", DRAG_DROP: "Kéo thả", FILL_BLANK: "Điền số",
  ORDERING: "Sắp xếp", MATCHING: "Nối cặp", SORTING: "Phân loại", PLACE_VALUE: "Chục & đơn vị",
  OPS_ACTIVITY: "Phép tính", SPEAK_NUMBER: "Đọc số", WRITE_NUMBER: "Viết số",
};

function illustration(title: string) {
  const value = title.toLocaleLowerCase("vi-VN");
  if (/chục|đơn vị/.test(value)) return <svg viewBox="0 0 120 80" aria-hidden="true"><g stroke="#af714d" strokeWidth="5" strokeLinecap="round">{Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${22 + i * 4} 10l10 56`} />)}<path d="M85 14l10 48M98 12l10 48" /></g><path d="M17 42q23-12 51-7" fill="none" stroke="#ed6993" strokeWidth="7" /></svg>;
  if (/cộng|trừ|phép/.test(value)) return <svg viewBox="0 0 120 80" aria-hidden="true"><text x="5" y="59" fontSize="56" fill="#7049ca" fontWeight="900">+</text><text x="65" y="59" fontSize="56" fill="#f69a30" fontWeight="900">−</text></svg>;
  if (/số|đếm/.test(value)) return <svg viewBox="0 0 120 80" aria-hidden="true">{[1,2,3,4,5].map((n, i) => <g key={n}><circle cx={15 + i * 22} cy={53 - i * 9} r="14" fill={i % 2 ? "#ffe0a1" : "#dfd2ff"}/><text x={15 + i * 22} y={58 - i * 9} textAnchor="middle" fill="#403071" fontSize="16" fontWeight="900">{n}</text></g>)}</svg>;
  return <img src={cat} alt="" />;
}

export function LibraryExplorer({ curriculum, content, classId, renderPreview, renderContentPreview, loading, error }: {
  curriculum: TeacherCurriculumLesson[]; content: TeacherContent[]; classId: number;
  renderPreview: (materialId: number) => ReactNode; loading: boolean; error?: string;
  renderContentPreview: (item: TeacherContent) => ReactNode;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [topicKey, setTopicKey] = useState("");
  const [lesson, setLesson] = useState<TeacherCurriculumLesson | null>(null);
  const [tab, setTab] = useState<Tab>("MATERIAL");
  const [selected, setSelected] = useState<number[]>([]);
  const topics = useMemo(() => {
    const map = new Map<string, Topic>();
    for (const item of curriculum) {
      const key = `${item.subjectName}::${item.topicName}`;
      const group = map.get(key) ?? { key, title: item.topicName, lessons: [] };
      group.lessons.push(item); map.set(key, group);
    }
    return [...map.values()];
  }, [curriculum]);
  const activeTopic = topics.find((item) => item.key === topicKey) ?? topics[0];
  const byLesson = useMemo(() => {
    const map = new Map<string, TeacherContent[]>();
    for (const item of content) if (item.lessonCode) map.set(item.lessonCode, [...(map.get(item.lessonCode) ?? []), item]);
    return map;
  }, [content]);
  const counts = (lessons: TeacherCurriculumLesson[]) => {
    const items = lessons.flatMap((item) => byLesson.get(item.code) ?? []);
    return kinds.map(({ key }) => items.filter((item) => item.kind === key).length);
  };
  const search = query.trim().toLocaleLowerCase("vi-VN");
  const matches = search ? curriculum.filter((item) => {
    const contents = byLesson.get(item.code) ?? [];
    return `${item.title} ${item.topicName} ${contents.map((entry) => entry.title).join(" ")}`.toLocaleLowerCase("vi-VN").includes(search);
  }) : [];
  const lessonContent = lesson ? byLesson.get(lesson.code) ?? [] : [];
  const tabContent = lessonContent.filter((item) => item.kind === tab);
  const openLesson = (item: TeacherCurriculumLesson) => { setLesson(item); setTab("MATERIAL"); setSelected([]); };
  const selectedCount = selected.length;
  return <section className="card teacher-panel tc-library-explorer">
    <div className="tc-library-search"><Search aria-hidden="true" size={18}/><input type="search" aria-label="Tìm chủ đề, bài học hoặc nội dung" placeholder="Tìm chủ đề, bài học hoặc nội dung…" value={query} onChange={(event) => setQuery(event.target.value)} /></div>
    {error && <p role="alert">{error}</p>}
    {loading ? <p>Đang tải chương trình…</p> : !topics.length ? <p className="teacher-empty">Chưa có bài học cho khối lớp này.</p> : search ? <div className="tc-library-results">
      <h2>Kết quả tìm kiếm ({matches.length})</h2>
      {matches.length ? matches.map((item) => <button key={item.id} type="button" onClick={() => openLesson(item)}>
        <span><small>{item.topicName} › {item.title}</small><strong>{stripSkillCode(item.title)}</strong></span><span>Xem nội dung →</span>
      </button>) : <p className="teacher-empty">Không tìm thấy bài học phù hợp.</p>}
    </div> : <>
      <h2>Chọn chủ đề</h2>
      <div className="tc-topic-tiles">{topics.map((topic) => {
        const [materials, exercises, assessments] = counts(topic.lessons);
        return <button key={topic.key} type="button" className={`tc-topic-tile${activeTopic?.key === topic.key ? " is-active" : ""}`} aria-pressed={activeTopic?.key === topic.key} onClick={() => setTopicKey(topic.key)}>
          <span className="tc-topic-art">{illustration(topic.title)}</span><strong title={stripSkillCode(topic.title)}>{stripSkillCode(topic.title)}</strong><small>{topic.lessons.length} bài học</small>
          <span className="tc-topic-counts" aria-label={`${materials} học liệu · ${exercises} bài tập · ${assessments} kiểm tra`}>
            <span title={`${materials} học liệu`} aria-label={`${materials} học liệu`}><FileText aria-hidden="true" size={14}/>{materials}</span>
            <span title={`${exercises} bài tập`} aria-label={`${exercises} bài tập`}><PencilLine aria-hidden="true" size={14}/>{exercises}</span>
            <span title={`${assessments} kiểm tra`} aria-label={`${assessments} kiểm tra`}><Award aria-hidden="true" size={14}/>{assessments}</span>
          </span>
        </button>;
      })}</div>
      <h2>Bài học · {activeTopic?.title}</h2>
      <div className="tc-lesson-tiles">{activeTopic?.lessons.map((item, index) => {
        const [materials, exercises, assessments] = counts([item]);
        const lessonTitle = stripSkillCode(item.title);
        return <article key={item.id} className="tc-lesson-tile"><div className="tc-lesson-header"><BookOpen aria-hidden="true" size={22}/><span className="tc-lesson-number">Bài {index + 1}</span></div><h3 title={lessonTitle}>{lessonTitle}</h3>
          <div className="tc-lesson-counts">
            <span title={`${materials} học liệu`} aria-label={`${materials} học liệu`}><FileText aria-hidden="true" size={14}/>{materials}</span>
            <span title={`${exercises} bài tập`} aria-label={`${exercises} bài tập`}><PencilLine aria-hidden="true" size={14}/>{exercises}</span>
            <span title={`${assessments} kiểm tra`} aria-label={`${assessments} kiểm tra`}><Award aria-hidden="true" size={14}/>{assessments}</span>
          </div>
          <button type="button" onClick={() => openLesson(item)}>Xem nội dung →</button>
        </article>;
      })}</div>
    </>}
    <Drawer title={lesson ? `Bài ${Math.max((topics.find((topic) => topic.title === lesson.topicName)?.lessons.indexOf(lesson) ?? 0) + 1, 1)} · ${stripSkillCode(lesson.title)}` : "Bài học"} open={Boolean(lesson)} onClose={() => setLesson(null)} footer={<div className="tc-library-footer"><span>Đã chọn {selectedCount} bài</span><button type="button" disabled={!selectedCount} onClick={() => navigate("/teacher/assignments", { state: { contentIds: selected, classId } })}>Giao bài này</button></div>}>
      <div className="tc-library-tabs" role="tablist" aria-label="Loại nội dung">{kinds.map((kind) => {
        const count = lessonContent.filter((item) => item.kind === kind.key).length;
        return <button key={kind.key} type="button" role="tab" aria-selected={tab === kind.key} className={tab === kind.key ? "is-active" : ""} onClick={() => setTab(kind.key)}>{kind.icon}{kind.label} ({count})</button>;
      })}</div>
      <p className="tc-library-tab-intro">{tab === "EXERCISE" ? `${tabContent.length} câu luyện tập riêng biệt. Chọn từng câu để giao cho lớp.` : tab === "ASSESSMENT" ? "Bộ kiểm tra dùng để kiểm tra độc lập và cập nhật mức thành thạo của học sinh." : "Nội dung giúp giáo viên xem trước bài học. Học liệu không được giao như bài tập."}</p>
      {!tabContent.length && <p className="teacher-empty">Bài học này chưa có {kinds.find((kind) => kind.key === tab)?.label.toLocaleLowerCase("vi-VN")}.</p>}
      {tab === "MATERIAL" && tabContent.map((item) => <article className="tc-drawer-item" key={item.id}><div className="tc-material-thumb"><FileText size={30}/></div><strong>{item.title}</strong>{renderPreview(item.id)}</article>)}
      {tab === "EXERCISE" && tabContent.map((item, index) => <article className="tc-drawer-item tc-exercise-item" key={item.id}>
        <label className="tc-exercise-select"><input type="checkbox" checked={selected.includes(item.id)} onChange={() => setSelected((old) => old.includes(item.id) ? old.filter((id) => id !== item.id) : [...old, item.id])}/>
          <span className="tc-exercise-number" aria-hidden="true">{index + 1}</span>
          <span className="tc-exercise-copy"><strong>{stripSkillCode(item.title)}</strong><em>{typeName[item.exerciseType ?? ""] ?? "Bài tập"}</em></span>
        </label>{renderContentPreview(item)}
      </article>)}
      {tab === "ASSESSMENT" && tabContent.map((item) => <article className="tc-drawer-item tc-assessment-item" key={item.id}><div><ClipboardCheck size={22}/><strong>{stripSkillCode(item.title)}</strong><small>{item.activeSetCode ? `Bộ ${item.activeSetCode} · v${item.activeSetVersion ?? 1}` : "Kiểm tra"}</small></div>{renderContentPreview(item)}</article>)}
    </Drawer>
  </section>;
}
