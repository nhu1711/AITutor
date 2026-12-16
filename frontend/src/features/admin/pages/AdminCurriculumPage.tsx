import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { AdminLayout } from "../components/AdminLayout";
import {
  CurriculumFilterControls,
  useCurriculumFilter,
} from "../components/CurriculumFilterBar";
import { adminCurriculumApi } from "../api/adminCurriculumApi";
import type {
  AdminCurriculumOverview,
  AdminCurriculumSkill,
  AdminGrade,
  AdminLesson,
  AdminOutcome,
  AdminSubject,
  AdminTopic,
  LessonSkillRole,
  PublishStatus,
  SkillReviewStatus,
  SubjectStatus,
} from "../../../types/admin";

type CurriculumTab = "tree" | "topics" | "lessons" | "skills" | "subjects";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Thao tác chưa thành công.";

const PUBLISH_STATUS_LABEL: Record<PublishStatus, string> = {
  DRAFT: "Bản nháp",
  PUBLISHED: "Đã công bố",
  ARCHIVED: "Lưu trữ",
};

const SKILL_REVIEW_LABEL: Record<SkillReviewStatus, string> = {
  DRAFT: "Bản nháp",
  TEACHER_REVIEWED: "GV đã rà soát",
  APPROVED: "Đã duyệt",
  DEPRECATED: "Ngừng dùng",
};

const SUBJECT_STATUS_LABEL: Record<SubjectStatus, string> = {
  ACTIVE: "Hoạt động",
  INACTIVE: "Tạm ngưng",
};

function publishPillClass(status: PublishStatus) {
  if (status === "PUBLISHED") return "admin-pill admin-pill--approved";
  if (status === "DRAFT") return "admin-pill admin-pill--pending";
  return "admin-pill admin-pill--neutral";
}

function reviewPillClass(status: SkillReviewStatus) {
  if (status === "APPROVED") return "admin-pill admin-pill--approved";
  if (status === "TEACHER_REVIEWED") return "admin-pill admin-pill--code";
  if (status === "DRAFT") return "admin-pill admin-pill--pending";
  return "admin-pill admin-pill--rejected";
}

function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function CurriculumTreeTab({
  overview,
  onNavigateTab,
}: {
  overview: AdminCurriculumOverview;
  onNavigateTab: (tab: CurriculumTab) => void;
}) {
  const [search, setSearch] = useState("");
  const curriculumFilter = useCurriculumFilter(overview);
  const q = search.trim().toLowerCase();

  const skillById = useMemo(
    () => new Map(overview.skills.map((skill) => [skill.id, skill])),
    [overview.skills],
  );
  const outcomeById = useMemo(
    () => new Map(overview.outcomes.map((outcome) => [outcome.id, outcome])),
    [overview.outcomes],
  );
  const lessonsByTopic = useMemo(() => {
    const map = new Map<number, AdminLesson[]>();
    for (const lesson of overview.lessons) {
      const list = map.get(lesson.topicId) ?? [];
      list.push(lesson);
      map.set(lesson.topicId, list);
    }
    return map;
  }, [overview.lessons]);

  return (
    <>
      <section className="admin-panel">
        <div className="admin-error-card-head">
          <h2>Cây phân cấp: Môn học → Khối lớp → Chủ đề → Bài học → Kỹ năng</h2>
          <div className="admin-inline-actions">
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={() => onNavigateTab("topics")}
            >
              Quản lý chủ đề
            </button>
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={() => onNavigateTab("lessons")}
            >
              Quản lý bài học
            </button>
          </div>
        </div>

        <div className="admin-filter-bar">
          <label>
            Tìm trên cây chương trình
            <input
              type="search"
              placeholder="Tìm môn học, chủ đề, bài học hoặc mã kỹ năng (VD: NUM-01)…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <CurriculumFilterControls filter={curriculumFilter} showSkill={false} />
        </div>

        <div className="admin-tree">
          {overview.subjects
            .filter(
              (subject) =>
                curriculumFilter.subjectId === "ALL" ||
                String(subject.id) === curriculumFilter.subjectId,
            )
            .map((subject) => {
            const linkedGrades = overview.grades.filter(
              (g) =>
                subject.gradeIds.includes(g.id) &&
                (curriculumFilter.gradeId === "ALL" ||
                  String(g.id) === curriculumFilter.gradeId),
            );
            const subjectMatches =
              !q || `${subject.code} ${subject.name}`.toLowerCase().includes(q);

            const gradeBlocks = linkedGrades
              .map((grade) => {
                const topics = overview.topics.filter(
                  (t) =>
                    t.subjectId === subject.id &&
                    t.gradeId === grade.id &&
                    (curriculumFilter.topicId === "ALL" ||
                      String(t.id) === curriculumFilter.topicId),
                );
                const visibleTopics = topics
                  .map((topic) => {
                    const lessons = lessonsByTopic.get(topic.id) ?? [];
                    const topicMatches =
                      subjectMatches ||
                      `${topic.code} ${topic.name}`.toLowerCase().includes(q);
                    const visibleLessons = lessons.filter((lesson) => {
                      if (topicMatches) return true;
                      const hay = `${lesson.code} ${lesson.title} ${lesson.skills
                        .map((s) => `${s.skillCode} ${s.skillName}`)
                        .join(" ")}`.toLowerCase();
                      return hay.includes(q);
                    });
                    if (!topicMatches && !visibleLessons.length) return null;
                    return { topic, lessons: visibleLessons };
                  })
                  .filter(
                    (item): item is { topic: AdminTopic; lessons: AdminLesson[] } => item !== null,
                  );

                const unlinkedSkills = overview.skills.filter((skill) => {
                  if (skill.subjectId !== subject.id || skill.gradeId !== grade.id) return false;
                  const attached = overview.lessons.some((lesson) =>
                    lesson.skills.some((ls) => ls.skillId === skill.id),
                  );
                  if (attached) return false;
                  return !q || `${skill.code} ${skill.name}`.toLowerCase().includes(q);
                });

                if (
                  !subjectMatches &&
                  !visibleTopics.length &&
                  !unlinkedSkills.length &&
                  !grade.name.toLowerCase().includes(q)
                ) {
                  return null;
                }
                return { grade, visibleTopics, unlinkedSkills };
              })
              .filter((item): item is NonNullable<typeof item> => item !== null);

            if (!subjectMatches && !gradeBlocks.length) return null;

            return (
              <details key={subject.id} className="admin-tree-node" open>
                <summary>
                  <span className="admin-pill admin-pill--code">{subject.code}</span>
                  <span>{subject.name}</span>
                  <span
                    className={`admin-pill ${
                      subject.status === "ACTIVE" ? "admin-pill--active" : "admin-pill--neutral"
                    }`}
                  >
                    {SUBJECT_STATUS_LABEL[subject.status]}
                  </span>
                  <span className="admin-pill admin-pill--neutral">
                    {linkedGrades.length} khối lớp
                  </span>
                </summary>
                <div className="admin-tree-children">
                  {!gradeBlocks.length ? (
                    <small>Chưa gắn khối lớp nào.</small>
                  ) : (
                    gradeBlocks.map(({ grade, visibleTopics, unlinkedSkills }) => (
                      <details key={grade.id} className="admin-tree-node" open>
                        <summary>
                          <span>{grade.name}</span>
                          <span className="admin-pill admin-pill--neutral">
                            {visibleTopics.length} chủ đề
                          </span>
                        </summary>
                        <div className="admin-tree-children">
                          {!visibleTopics.length ? (
                            <small>Chưa có chủ đề nào trong khối này.</small>
                          ) : (
                            visibleTopics.map(({ topic, lessons }) => (
                              <details key={topic.id} className="admin-tree-node" open={Boolean(q)}>
                                <summary>
                                  <span className="admin-pill admin-pill--code">{topic.code}</span>
                                  <span>
                                    #{topic.orderIndex} · {topic.name}
                                  </span>
                                  <span className={publishPillClass(topic.status)}>
                                    {PUBLISH_STATUS_LABEL[topic.status]}
                                  </span>
                                  <span className="admin-pill admin-pill--neutral">
                                    {lessons.length} bài học
                                  </span>
                                </summary>
                                <div className="admin-tree-children">
                                  {!lessons.length ? (
                                    <small>Chưa có bài học nào trong chủ đề này.</small>
                                  ) : (
                                    lessons.map((lesson) => (
                                      <div key={lesson.id} className="admin-tree-leaf">
                                        <div className="admin-skill-chips">
                                          <span className="admin-pill admin-pill--code">
                                            {lesson.code}
                                          </span>
                                          <strong>
                                            #{lesson.orderIndex} · {lesson.title}
                                          </strong>
                                          <span className={publishPillClass(lesson.status)}>
                                            {PUBLISH_STATUS_LABEL[lesson.status]}
                                          </span>
                                          <span className="admin-pill admin-pill--neutral">
                                            v{lesson.version}
                                          </span>
                                        </div>
                                        <div className="admin-skill-chips">
                                          {lesson.skills.length ? (
                                            lesson.skills.map((link) => {
                                              const detail = skillById.get(link.skillId);
                                              return (
                                                <span key={link.skillId} className="admin-skill-chip">
                                                  <strong>{link.skillCode}</strong> ·{" "}
                                                  {link.skillName} (
                                                  {link.role === "PRIMARY" ? "Chính" : "Hỗ trợ"})
                                                  {detail?.outcomeIds.length
                                                    ? ` · ${detail.outcomeIds
                                                        .map((oid) => outcomeById.get(oid)?.code)
                                                        .filter(Boolean)
                                                        .join(", ")}`
                                                    : ""}
                                                </span>
                                              );
                                            })
                                          ) : (
                                            <small>Chưa gắn kỹ năng cho bài học này.</small>
                                          )}
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                              </details>
                            ))
                          )}
                          {unlinkedSkills.length > 0 && (
                            <div className="admin-tree-leaf">
                              <small>
                                Kỹ năng thuộc {grade.name} chưa gắn vào bài học nào (
                                {unlinkedSkills.length}):
                              </small>
                              <div className="admin-skill-chips">
                                {unlinkedSkills.map((skill) => (
                                  <span key={skill.id} className="admin-skill-chip">
                                    <strong>{skill.code}</strong> · {skill.name}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </details>
                    ))
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </>
  );
}

function TopicsTab({
  overview,
  busy,
  onAction,
}: {
  overview: AdminCurriculumOverview;
  busy: boolean;
  onAction: (work: () => Promise<unknown>, successText: string) => void;
}) {
  const defaultGradeId = overview.grades[0]?.id ?? 0;
  const defaultSubjectId = overview.subjects[0]?.id ?? 0;

  const [filterGradeId, setFilterGradeId] = useState<string>("ALL");
  const [filterSubjectId, setFilterSubjectId] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [gradeId, setGradeId] = useState<number>(defaultGradeId);
  const [subjectId, setSubjectId] = useState<number>(defaultSubjectId);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [orderIndex, setOrderIndex] = useState("1");
  const [status, setStatus] = useState<PublishStatus>("DRAFT");

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editOrder, setEditOrder] = useState("1");
  const [editStatus, setEditStatus] = useState<PublishStatus>("DRAFT");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return overview.topics.filter((topic) => {
      if (filterGradeId !== "ALL" && String(topic.gradeId) !== filterGradeId) return false;
      if (filterSubjectId !== "ALL" && String(topic.subjectId) !== filterSubjectId) return false;
      if (q && !`${topic.code} ${topic.name} ${topic.description ?? ""}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [overview.topics, filterGradeId, filterSubjectId, search]);

  function handleCreate(event: FormEvent) {
    event.preventDefault();
    const resolvedGrade = gradeId || defaultGradeId;
    const resolvedSubject = subjectId || defaultSubjectId;
    onAction(async () => {
      await adminCurriculumApi.createTopic({
        gradeId: resolvedGrade,
        subjectId: resolvedSubject,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || undefined,
        orderIndex: Math.max(0, Number(orderIndex) || 1),
        status,
      });
      setCode("");
      setName("");
      setDescription("");
      setOrderIndex("1");
      setStatus("DRAFT");
    }, "Đã thêm chủ đề mới vào chương trình học.");
  }

  function startEdit(topic: AdminTopic) {
    setEditingId(topic.id);
    setEditName(topic.name);
    setEditDesc(topic.description ?? "");
    setEditOrder(String(topic.orderIndex));
    setEditStatus(topic.status);
  }

  function submitEdit(event: FormEvent, topic: AdminTopic) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.updateTopic(topic.id, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        orderIndex: Math.max(0, Number(editOrder) || 0),
        status: editStatus,
      });
      setEditingId(null);
    }, `Đã cập nhật chủ đề ${topic.code}.`);
  }

  return (
    <>
      {showCreate && (
      <section className="admin-panel">
        <div className="admin-error-card-head">
          <h2>Thêm chủ đề mới</h2>
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => setShowCreate(false)}
          >
            Đóng
          </button>
        </div>
        <form className="admin-form" onSubmit={handleCreate}>
          <div className="admin-two-col">
            <label>
              Khối lớp
              <select
                value={gradeId || defaultGradeId}
                onChange={(event) => setGradeId(Number(event.target.value))}
              >
                {overview.grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Môn học
              <select
                value={subjectId || defaultSubjectId}
                onChange={(event) => setSubjectId(Number(event.target.value))}
              >
                {overview.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.code} · {subject.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="admin-two-col">
            <label>
              Mã chủ đề
              <input
                required
                maxLength={40}
                placeholder="Ví dụ: G1_MATH_SHAPES"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <label>
              Tên chủ đề
              <input
                required
                maxLength={255}
                placeholder="Ví dụ: Làm quen với hình khối"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          </div>
          <div className="admin-two-col">
            <label>
              Thứ tự hiển thị
              <input
                type="number"
                min={0}
                value={orderIndex}
                onChange={(event) => setOrderIndex(event.target.value)}
              />
            </label>
            <label>
              Trạng thái
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as PublishStatus)}
              >
                <option value="DRAFT">Bản nháp</option>
                <option value="PUBLISHED">Đã công bố</option>
                <option value="ARCHIVED">Lưu trữ</option>
              </select>
            </label>
          </div>
          <label>
            Mô tả chủ đề (không bắt buộc)
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <div>
            <Button type="submit" disabled={busy || !overview.grades.length || !overview.subjects.length}>
              Thêm chủ đề
            </Button>
          </div>
        </form>
      </section>
      )}

      <section className="admin-panel">
        <div className="admin-filter-bar">
          <label>
            Tìm chủ đề
            <input
              type="search"
              placeholder="Mã hoặc tên chủ đề…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            Khối lớp
            <select value={filterGradeId} onChange={(event) => setFilterGradeId(event.target.value)}>
              <option value="ALL">Tất cả khối</option>
              {overview.grades.map((grade) => (
                <option key={grade.id} value={String(grade.id)}>
                  {grade.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Môn học
            <select
              value={filterSubjectId}
              onChange={(event) => setFilterSubjectId(event.target.value)}
            >
              <option value="ALL">Tất cả môn</option>
              {overview.subjects.map((subject) => (
                <option key={subject.id} value={String(subject.id)}>
                  {subject.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={showCreate ? "admin-btn-secondary" : "admin-btn-primary"}
            onClick={() => setShowCreate((v) => !v)}
            style={{ flexShrink: 0 }}
          >
            {showCreate ? "Đóng biểu mẫu" : "+ Thêm chủ đề"}
          </button>
        </div>

        {!filtered.length ? (
          <p>Chưa có chủ đề nào phù hợp bộ lọc.</p>
        ) : (
          <div className="admin-error-list">
            {filtered.map((topic) => (
              <article key={topic.id} className="admin-error-card">
                <div className="admin-error-card-head">
                  <div className="admin-error-title">
                    <div className="admin-skill-chips">
                      <span className="admin-pill admin-pill--code">{topic.code}</span>
                      <span className={publishPillClass(topic.status)}>
                        {PUBLISH_STATUS_LABEL[topic.status]}
                      </span>
                      <span className="admin-pill admin-pill--neutral">
                        {topic.gradeName} · {topic.subjectName} · Thứ tự {topic.orderIndex}
                      </span>
                    </div>
                    <h3>{topic.name}</h3>
                    <p>{topic.description || "Chưa có mô tả."}</p>
                  </div>
                  <div className="admin-inline-actions">
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      disabled={busy}
                      onClick={() => (editingId === topic.id ? setEditingId(null) : startEdit(topic))}
                    >
                      {editingId === topic.id ? "Đóng sửa" : "Sửa chủ đề"}
                    </button>
                  </div>
                </div>

                {editingId === topic.id && (
                  <form className="admin-form" onSubmit={(event) => submitEdit(event, topic)}>
                    <div className="admin-two-col">
                      <label>
                        Tên chủ đề
                        <input
                          required
                          maxLength={255}
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                        />
                      </label>
                      <label>
                        Thứ tự hiển thị
                        <input
                          type="number"
                          min={0}
                          value={editOrder}
                          onChange={(event) => setEditOrder(event.target.value)}
                        />
                      </label>
                    </div>
                    <label>
                      Trạng thái
                      <select
                        value={editStatus}
                        onChange={(event) => setEditStatus(event.target.value as PublishStatus)}
                      >
                        <option value="DRAFT">Bản nháp</option>
                        <option value="PUBLISHED">Đã công bố</option>
                        <option value="ARCHIVED">Lưu trữ</option>
                      </select>
                    </label>
                    <label>
                      Mô tả
                      <textarea
                        maxLength={1000}
                        value={editDesc}
                        onChange={(event) => setEditDesc(event.target.value)}
                      />
                    </label>
                    <div className="admin-inline-actions">
                      <Button type="submit" disabled={busy}>
                        Lưu thay đổi
                      </Button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() => setEditingId(null)}
                      >
                        Hủy
                      </button>
                    </div>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function LessonSkillSelector({
  skills,
  selected,
  onChange,
}: {
  skills: AdminCurriculumSkill[];
  selected: Array<{ skillId: number; role: LessonSkillRole }>;
  onChange: (next: Array<{ skillId: number; role: LessonSkillRole }>) => void;
}) {
  const [keyword, setKeyword] = useState("");
  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter((skill) => `${skill.code} ${skill.name}`.toLowerCase().includes(q));
  }, [skills, keyword]);

  function toggle(skillId: number) {
    const exists = selected.some((item) => item.skillId === skillId);
    if (exists) {
      onChange(selected.filter((item) => item.skillId !== skillId));
    } else {
      onChange([...selected, { skillId, role: "PRIMARY" }]);
    }
  }

  function changeRole(skillId: number, role: LessonSkillRole) {
    onChange(selected.map((item) => (item.skillId === skillId ? { ...item, role } : item)));
  }

  return (
    <div className="admin-skill-picker">
      <input
        type="search"
        aria-label="Tìm kỹ năng gắn bài học"
        placeholder="Tìm kỹ năng theo mã hoặc tên…"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
      />
      <div className="admin-skill-picker-grid">
        {filtered.map((skill) => {
          const link = selected.find((item) => item.skillId === skill.id);
          return (
            <div
              key={skill.id}
              className={`admin-skill-option admin-lesson-skill-row ${link ? "is-checked" : ""}`}
            >
              <label className="admin-lesson-skill-check">
                <input
                  type="checkbox"
                  checked={Boolean(link)}
                  onChange={() => toggle(skill.id)}
                />
                <span>
                  {skill.code} · {skill.name}
                </span>
              </label>
              {link && (
                <select
                  aria-label={`Vai trò kỹ năng ${skill.code}`}
                  value={link.role}
                  onChange={(event) => changeRole(skill.id, event.target.value as LessonSkillRole)}
                >
                  <option value="PRIMARY">Chính</option>
                  <option value="SUPPORTING">Hỗ trợ</option>
                </select>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LessonsTab({
  overview,
  busy,
  onAction,
}: {
  overview: AdminCurriculumOverview;
  busy: boolean;
  onAction: (work: () => Promise<unknown>, successText: string) => void;
}) {
  const defaultTopicId = overview.topics[0]?.id ?? 0;

  const [filterTopicId, setFilterTopicId] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [formSubjectId, setFormSubjectId] = useState<string>("ALL");
  const [formGradeId, setFormGradeId] = useState<string>("ALL");
  const [topicId, setTopicId] = useState<number>(defaultTopicId);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [orderIndex, setOrderIndex] = useState("1");
  const [status, setStatus] = useState<PublishStatus>("DRAFT");
  const [selectedSkills, setSelectedSkills] = useState<
    Array<{ skillId: number; role: LessonSkillRole }>
  >([]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTopicId, setEditTopicId] = useState<number>(defaultTopicId);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editOrder, setEditOrder] = useState("1");
  const [editStatus, setEditStatus] = useState<PublishStatus>("DRAFT");
  const [editSkills, setEditSkills] = useState<Array<{ skillId: number; role: LessonSkillRole }>>(
    [],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return overview.lessons.filter((lesson) => {
      if (filterTopicId !== "ALL" && String(lesson.topicId) !== filterTopicId) return false;
      if (
        q &&
        !`${lesson.code} ${lesson.title} ${lesson.topicName} ${lesson.skills
          .map((s) => `${s.skillCode} ${s.skillName}`)
          .join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [overview.lessons, filterTopicId, search]);

  const formTopics = useMemo(
    () =>
      overview.topics.filter((t) => {
        if (formSubjectId !== "ALL" && String(t.subjectId) !== formSubjectId) return false;
        if (formGradeId !== "ALL" && String(t.gradeId) !== formGradeId) return false;
        return true;
      }),
    [overview.topics, formSubjectId, formGradeId],
  );

  const effectiveTopicId = useMemo(() => {
    if (formTopics.some((t) => t.id === topicId)) return topicId;
    return formTopics[0]?.id ?? defaultTopicId;
  }, [formTopics, topicId, defaultTopicId]);

  const activeTopic = useMemo(
    () => overview.topics.find((t) => t.id === effectiveTopicId) ?? null,
    [overview.topics, effectiveTopicId],
  );
  const createScopedSkills = useMemo(() => {
    if (!activeTopic) return overview.skills;
    return overview.skills.filter(
      (s) => s.gradeId === activeTopic.gradeId && s.subjectId === activeTopic.subjectId,
    );
  }, [overview.skills, activeTopic]);

  const editTopic = useMemo(
    () => overview.topics.find((t) => t.id === editTopicId) ?? null,
    [overview.topics, editTopicId],
  );
  const editScopedSkills = useMemo(() => {
    if (!editTopic) return overview.skills;
    return overview.skills.filter(
      (s) => s.gradeId === editTopic.gradeId && s.subjectId === editTopic.subjectId,
    );
  }, [overview.skills, editTopic]);

  function handleCreate(event: FormEvent) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.createLesson({
        topicId: effectiveTopicId,
        code: code.trim().toUpperCase(),
        title: title.trim(),
        description: description.trim() || undefined,
        orderIndex: Math.max(0, Number(orderIndex) || 1),
        status,
        skills: selectedSkills,
      });
      setCode("");
      setTitle("");
      setDescription("");
      setOrderIndex("1");
      setStatus("DRAFT");
      setSelectedSkills([]);
    }, "Đã thêm bài học mới.");
  }

  function startEdit(lesson: AdminLesson) {
    setEditingId(lesson.id);
    setEditTopicId(lesson.topicId);
    setEditTitle(lesson.title);
    setEditDesc(lesson.description ?? "");
    setEditOrder(String(lesson.orderIndex));
    setEditStatus(lesson.status);
    setEditSkills(lesson.skills.map((s) => ({ skillId: s.skillId, role: s.role })));
  }

  function submitEdit(event: FormEvent, lesson: AdminLesson) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.updateLesson(lesson.id, {
        topicId: editTopicId,
        title: editTitle.trim(),
        description: editDesc.trim() || undefined,
        orderIndex: Math.max(0, Number(editOrder) || 0),
        status: editStatus,
        skills: editSkills,
      });
      setEditingId(null);
    }, `Đã cập nhật bài học ${lesson.code}.`);
  }

  return (
    <>
      {showCreate && (
      <section className="admin-panel">
        <div className="admin-error-card-head">
          <h2>Thêm bài học mới</h2>
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => setShowCreate(false)}
          >
            Đóng
          </button>
        </div>
        <form className="admin-form" onSubmit={handleCreate}>
          <div className="admin-two-col">
            <label>
              Môn học
              <select
                value={formSubjectId}
                onChange={(event) => {
                  setFormSubjectId(event.target.value);
                  setSelectedSkills([]);
                }}
              >
                <option value="ALL">Tất cả môn</option>
                {overview.subjects.map((subject) => (
                  <option key={subject.id} value={String(subject.id)}>
                    {subject.code} · {subject.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Khối lớp
              <select
                value={formGradeId}
                onChange={(event) => {
                  setFormGradeId(event.target.value);
                  setSelectedSkills([]);
                }}
              >
                <option value="ALL">Tất cả khối</option>
                {overview.grades.map((grade) => (
                  <option key={grade.id} value={String(grade.id)}>
                    {grade.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="admin-two-col">
            <label>
              Chủ đề
              <select
                value={effectiveTopicId}
                onChange={(event) => setTopicId(Number(event.target.value))}
              >
                {formTopics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    [{topic.subjectCode} · {topic.gradeName}] {topic.code} · {topic.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mã bài học
              <input
                required
                maxLength={40}
                placeholder="Ví dụ: L1_SHAPES_01"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
          </div>
          <div className="admin-two-col">
            <label>
              Tên bài học
              <input
                required
                maxLength={255}
                placeholder="Ví dụ: Nhận biết hình vuông và hình tròn"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <label>
              Thứ tự hiển thị
              <input
                type="number"
                min={0}
                value={orderIndex}
                onChange={(event) => setOrderIndex(event.target.value)}
              />
            </label>
          </div>
          <label>
            Trạng thái
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value as PublishStatus)}
            >
              <option value="DRAFT">Bản nháp</option>
              <option value="PUBLISHED">Đã công bố</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </select>
          </label>
          <label>
            Mô tả bài học (không bắt buộc)
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <div>
            <strong>Gắn kỹ năng cho bài học (đã chọn {selectedSkills.length})</strong>
            <LessonSkillSelector
              skills={createScopedSkills}
              selected={selectedSkills}
              onChange={setSelectedSkills}
            />
          </div>
          <div>
            <Button type="submit" disabled={busy || !overview.topics.length}>
              Thêm bài học
            </Button>
          </div>
        </form>
      </section>
      )}

      <section className="admin-panel">
        <div className="admin-filter-bar">
          <label>
            Tìm bài học
            <input
              type="search"
              placeholder="Mã, tên bài học hoặc kỹ năng…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            Lọc theo chủ đề
            <select value={filterTopicId} onChange={(event) => setFilterTopicId(event.target.value)}>
              <option value="ALL">Tất cả chủ đề</option>
              {overview.topics.map((topic) => (
                <option key={topic.id} value={String(topic.id)}>
                  {topic.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={showCreate ? "admin-btn-secondary" : "admin-btn-primary"}
            onClick={() => setShowCreate((v) => !v)}
            style={{ flexShrink: 0 }}
          >
            {showCreate ? "Đóng biểu mẫu" : "+ Thêm bài học"}
          </button>
        </div>

        {!filtered.length ? (
          <p>Chưa có bài học nào phù hợp bộ lọc.</p>
        ) : (
          <div className="admin-error-list">
            {filtered.map((lesson) => (
              <article key={lesson.id} className="admin-error-card">
                <div className="admin-error-card-head">
                  <div className="admin-error-title">
                    <div className="admin-skill-chips">
                      <span className="admin-pill admin-pill--code">{lesson.code}</span>
                      <span className={publishPillClass(lesson.status)}>
                        {PUBLISH_STATUS_LABEL[lesson.status]}
                      </span>
                      <span className="admin-pill admin-pill--neutral">
                        {lesson.topicName} · Thứ tự {lesson.orderIndex} · v{lesson.version}
                      </span>
                    </div>
                    <h3>{lesson.title}</h3>
                    <p>{lesson.description || "Chưa có mô tả."}</p>
                  </div>
                  <div className="admin-inline-actions">
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      disabled={busy}
                      onClick={() => (editingId === lesson.id ? setEditingId(null) : startEdit(lesson))}
                    >
                      {editingId === lesson.id ? "Đóng sửa" : "Sửa bài học"}
                    </button>
                  </div>
                </div>

                <div className="admin-skill-chips" aria-label={`Kỹ năng của bài học ${lesson.code}`}>
                  {lesson.skills.length ? (
                    lesson.skills.map((skill) => (
                      <span key={skill.skillId} className="admin-skill-chip">
                        <strong>{skill.skillCode}</strong> · {skill.skillName} (
                        {skill.role === "PRIMARY" ? "Chính" : "Hỗ trợ"})
                      </span>
                    ))
                  ) : (
                    <small>Chưa gắn kỹ năng nào.</small>
                  )}
                </div>

                {editingId === lesson.id && (
                  <form className="admin-form" onSubmit={(event) => submitEdit(event, lesson)}>
                    <div className="admin-two-col">
                      <label>
                        Chủ đề
                        <select
                          value={editTopicId}
                          onChange={(event) => setEditTopicId(Number(event.target.value))}
                        >
                          {overview.topics.map((topic) => (
                            <option key={topic.id} value={topic.id}>
                              {topic.code} · {topic.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Tên bài học
                        <input
                          required
                          maxLength={255}
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                        />
                      </label>
                    </div>
                    <div className="admin-two-col">
                      <label>
                        Thứ tự hiển thị
                        <input
                          type="number"
                          min={0}
                          value={editOrder}
                          onChange={(event) => setEditOrder(event.target.value)}
                        />
                      </label>
                      <label>
                        Trạng thái
                        <select
                          value={editStatus}
                          onChange={(event) => setEditStatus(event.target.value as PublishStatus)}
                        >
                          <option value="DRAFT">Bản nháp</option>
                          <option value="PUBLISHED">Đã công bố</option>
                          <option value="ARCHIVED">Lưu trữ</option>
                        </select>
                      </label>
                    </div>
                    <label>
                      Mô tả
                      <textarea
                        maxLength={1000}
                        value={editDesc}
                        onChange={(event) => setEditDesc(event.target.value)}
                      />
                    </label>
                    <div>
                      <strong>Kỹ năng bài học ({editSkills.length})</strong>
                      <LessonSkillSelector
                        skills={editScopedSkills}
                        selected={editSkills}
                        onChange={setEditSkills}
                      />
                    </div>
                    <div className="admin-inline-actions">
                      <Button type="submit" disabled={busy}>
                        Lưu thay đổi
                      </Button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() => setEditingId(null)}
                      >
                        Hủy
                      </button>
                    </div>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function SkillsTab({
  overview,
  busy,
  onAction,
}: {
  overview: AdminCurriculumOverview;
  busy: boolean;
  onAction: (work: () => Promise<unknown>, successText: string) => void;
}) {
  const defaultGradeId = overview.grades[0]?.id ?? 0;
  const defaultSubjectId = overview.subjects[0]?.id ?? 0;

  const [filterReview, setFilterReview] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  const [gradeId, setGradeId] = useState<number>(defaultGradeId);
  const [subjectId, setSubjectId] = useState<number>(defaultSubjectId);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [indicator, setIndicator] = useState("");
  const [evidence, setEvidence] = useState("");
  const [reviewStatus, setReviewStatus] = useState<SkillReviewStatus>("DRAFT");
  const [outcomeIds, setOutcomeIds] = useState<number[]>([]);
  const [prereqIds, setPrereqIds] = useState<number[]>([]);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editIndicator, setEditIndicator] = useState("");
  const [editEvidence, setEditEvidence] = useState("");
  const [editReview, setEditReview] = useState<SkillReviewStatus>("DRAFT");
  const [editOutcomeIds, setEditOutcomeIds] = useState<number[]>([]);
  const [editPrereqIds, setEditPrereqIds] = useState<number[]>([]);

  const skillById = useMemo(
    () => new Map(overview.skills.map((skill) => [skill.id, skill])),
    [overview.skills],
  );
  const outcomeById = useMemo(
    () => new Map(overview.outcomes.map((outcome) => [outcome.id, outcome])),
    [overview.outcomes],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return overview.skills.filter((skill) => {
      if (filterReview !== "ALL" && skill.reviewStatus !== filterReview) return false;
      if (q && !`${skill.code} ${skill.name} ${skill.description ?? ""}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [overview.skills, filterReview, search]);

  const [prereqSearch, setPrereqSearch] = useState("");

  const scopedCreateOutcomes = useMemo(
    () =>
      overview.outcomes.filter(
        (outcome) =>
          outcome.gradeId === (gradeId || defaultGradeId) &&
          outcome.subjectId === (subjectId || defaultSubjectId),
      ),
    [overview.outcomes, gradeId, defaultGradeId, subjectId, defaultSubjectId],
  );

  const scopedCreatePrereqSkills = useMemo(() => {
    const activeSubject = subjectId || defaultSubjectId;
    const q = prereqSearch.trim().toLowerCase();
    return overview.skills.filter((skill) => {
      if (!prereqIds.includes(skill.id) && skill.subjectId !== activeSubject) return false;
      if (!q) return true;
      return `${skill.code} ${skill.name}`.toLowerCase().includes(q);
    });
  }, [overview.skills, subjectId, defaultSubjectId, prereqSearch, prereqIds]);

  function handleCreate(event: FormEvent) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.createSkill({
        gradeId: gradeId || defaultGradeId,
        subjectId: subjectId || defaultSubjectId,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || undefined,
        observableIndicator: indicator.trim() || undefined,
        evidenceExample: evidence.trim() || undefined,
        reviewStatus,
        outcomeIds,
        prerequisiteSkillIds: prereqIds,
      });
      setCode("");
      setName("");
      setDescription("");
      setIndicator("");
      setEvidence("");
      setReviewStatus("DRAFT");
      setOutcomeIds([]);
      setPrereqIds([]);
    }, "Đã thêm kỹ năng mới.");
  }

  function startEdit(skill: AdminCurriculumSkill) {
    setEditingId(skill.id);
    setEditName(skill.name);
    setEditDesc(skill.description ?? "");
    setEditIndicator(skill.observableIndicator ?? "");
    setEditEvidence(skill.evidenceExample ?? "");
    setEditReview(skill.reviewStatus);
    setEditOutcomeIds(skill.outcomeIds);
    setEditPrereqIds(skill.prerequisiteSkillIds);
  }

  function submitEdit(event: FormEvent, skill: AdminCurriculumSkill) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.updateSkill(skill.id, {
        name: editName.trim(),
        description: editDesc.trim() || undefined,
        observableIndicator: editIndicator.trim() || undefined,
        evidenceExample: editEvidence.trim() || undefined,
        reviewStatus: editReview,
        outcomeIds: editOutcomeIds,
        prerequisiteSkillIds: editPrereqIds,
      });
      setEditingId(null);
    }, `Đã cập nhật kỹ năng ${skill.code}.`);
  }

  return (
    <>
      {showCreate && (
      <section className="admin-panel">
        <div className="admin-error-card-head">
          <h2>Thêm kỹ năng mới</h2>
          <button
            type="button"
            className="admin-btn-secondary"
            onClick={() => setShowCreate(false)}
          >
            Đóng
          </button>
        </div>
        <form className="admin-form" onSubmit={handleCreate}>
          <div className="admin-two-col">
            <label>
              Khối lớp
              <select
                value={gradeId || defaultGradeId}
                onChange={(event) => setGradeId(Number(event.target.value))}
              >
                {overview.grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Môn học
              <select
                value={subjectId || defaultSubjectId}
                onChange={(event) => setSubjectId(Number(event.target.value))}
              >
                {overview.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.code} · {subject.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="admin-two-col">
            <label>
              Mã kỹ năng
              <input
                required
                maxLength={40}
                placeholder="Ví dụ: GEO-01"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <label>
              Tên kỹ năng
              <input
                required
                maxLength={255}
                placeholder="Ví dụ: Nhận dạng hình vuông, hình tròn"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          </div>
          <div className="admin-two-col">
            <label>
              Trạng thái phê duyệt
              <select
                value={reviewStatus}
                onChange={(event) => setReviewStatus(event.target.value as SkillReviewStatus)}
              >
                <option value="DRAFT">Bản nháp</option>
                <option value="TEACHER_REVIEWED">GV đã rà soát</option>
                <option value="APPROVED">Đã duyệt</option>
                <option value="DEPRECATED">Ngừng dùng</option>
              </select>
            </label>
            <label>
              Chỉ báo quan sát được
              <input
                maxLength={1000}
                placeholder="Biểu hiện cho thấy học sinh đạt kỹ năng…"
                value={indicator}
                onChange={(event) => setIndicator(event.target.value)}
              />
            </label>
          </div>
          <label>
            Mô tả kỹ năng (không bắt buộc)
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <label>
            Ví dụ minh chứng (không bắt buộc)
            <input
              maxLength={1000}
              value={evidence}
              onChange={(event) => setEvidence(event.target.value)}
            />
          </label>
          {scopedCreateOutcomes.length > 0 && (
            <div className="admin-skill-picker">
              <strong>Chuẩn đầu ra liên kết ({outcomeIds.length})</strong>
              <div className="admin-skill-picker-grid">
                {scopedCreateOutcomes.map((outcome) => {
                  const checked = outcomeIds.includes(outcome.id);
                  return (
                    <label
                      key={outcome.id}
                      className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setOutcomeIds((cur) => toggleId(cur, outcome.id))}
                      />
                      <span>
                        {outcome.code}
                        <small>{outcome.description}</small>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          {overview.skills.length > 0 && (
            <div className="admin-skill-picker">
              <strong>Kỹ năng tiên quyết ({prereqIds.length})</strong>
              <input
                type="search"
                aria-label="Tìm kỹ năng tiên quyết"
                placeholder="Tìm mã hoặc tên kỹ năng tiên quyết…"
                value={prereqSearch}
                onChange={(event) => setPrereqSearch(event.target.value)}
              />
              <div className="admin-skill-picker-grid">
                {scopedCreatePrereqSkills.map((skill) => {
                  const checked = prereqIds.includes(skill.id);
                  return (
                    <label
                      key={skill.id}
                      className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setPrereqIds((cur) => toggleId(cur, skill.id))}
                      />
                      <span>
                        {skill.code} · {skill.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          <div>
            <Button type="submit" disabled={busy || !overview.grades.length || !overview.subjects.length}>
              Thêm kỹ năng
            </Button>
          </div>
        </form>
      </section>
      )}

      <section className="admin-panel">
        <div className="admin-filter-bar">
          <label>
            Tìm kỹ năng
            <input
              type="search"
              placeholder="Mã hoặc tên kỹ năng…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            Trạng thái duyệt
            <select value={filterReview} onChange={(event) => setFilterReview(event.target.value)}>
              <option value="ALL">Tất cả trạng thái</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="TEACHER_REVIEWED">GV đã rà soát</option>
              <option value="APPROVED">Đã duyệt</option>
              <option value="DEPRECATED">Ngừng dùng</option>
            </select>
          </label>
          <button
            type="button"
            className={showCreate ? "admin-btn-secondary" : "admin-btn-primary"}
            onClick={() => setShowCreate((v) => !v)}
            style={{ flexShrink: 0 }}
          >
            {showCreate ? "Đóng biểu mẫu" : "+ Thêm kỹ năng"}
          </button>
        </div>

        {!filtered.length ? (
          <p>Chưa có kỹ năng nào phù hợp bộ lọc.</p>
        ) : (
          <div className="admin-error-list">
            {filtered.map((skill) => (
              <article key={skill.id} className="admin-error-card">
                <div className="admin-error-card-head">
                  <div className="admin-error-title">
                    <div className="admin-skill-chips">
                      <span className="admin-pill admin-pill--code">{skill.code}</span>
                      <span className={reviewPillClass(skill.reviewStatus)}>
                        {SKILL_REVIEW_LABEL[skill.reviewStatus]}
                      </span>
                    </div>
                    <h3>{skill.name}</h3>
                    <p>{skill.description || "Chưa có mô tả."}</p>
                    {skill.observableIndicator && (
                      <p>
                        <strong>Chỉ báo:</strong> {skill.observableIndicator}
                      </p>
                    )}
                  </div>
                  <div className="admin-inline-actions">
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      disabled={busy}
                      onClick={() => (editingId === skill.id ? setEditingId(null) : startEdit(skill))}
                    >
                      {editingId === skill.id ? "Đóng sửa" : "Sửa kỹ năng"}
                    </button>
                  </div>
                </div>

                <div className="admin-skill-chips">
                  {skill.outcomeIds.map((oid) => {
                    const outcome = outcomeById.get(oid);
                    return outcome ? (
                      <span key={`o-${oid}`} className="admin-skill-chip">
                        Chuẩn: <strong>{outcome.code}</strong>
                      </span>
                    ) : null;
                  })}
                  {skill.prerequisiteSkillIds.map((pid) => {
                    const prereq = skillById.get(pid);
                    return prereq ? (
                      <span key={`p-${pid}`} className="admin-skill-chip">
                        Tiên quyết: <strong>{prereq.code}</strong>
                      </span>
                    ) : null;
                  })}
                </div>

                {editingId === skill.id && (
                  <form className="admin-form" onSubmit={(event) => submitEdit(event, skill)}>
                    <div className="admin-two-col">
                      <label>
                        Tên kỹ năng
                        <input
                          required
                          maxLength={255}
                          value={editName}
                          onChange={(event) => setEditName(event.target.value)}
                        />
                      </label>
                      <label>
                        Trạng thái duyệt
                        <select
                          value={editReview}
                          onChange={(event) => setEditReview(event.target.value as SkillReviewStatus)}
                        >
                          <option value="DRAFT">Bản nháp</option>
                          <option value="TEACHER_REVIEWED">GV đã rà soát</option>
                          <option value="APPROVED">Đã duyệt</option>
                          <option value="DEPRECATED">Ngừng dùng</option>
                        </select>
                      </label>
                    </div>
                    <label>
                      Mô tả
                      <textarea
                        maxLength={1000}
                        value={editDesc}
                        onChange={(event) => setEditDesc(event.target.value)}
                      />
                    </label>
                    <div className="admin-two-col">
                      <label>
                        Chỉ báo quan sát được
                        <input
                          maxLength={1000}
                          value={editIndicator}
                          onChange={(event) => setEditIndicator(event.target.value)}
                        />
                      </label>
                      <label>
                        Ví dụ minh chứng
                        <input
                          maxLength={1000}
                          value={editEvidence}
                          onChange={(event) => setEditEvidence(event.target.value)}
                        />
                      </label>
                    </div>
                    {overview.outcomes.some(
                      (o) => o.gradeId === skill.gradeId && o.subjectId === skill.subjectId,
                    ) && (
                      <div className="admin-skill-picker">
                        <strong>Chuẩn đầu ra ({editOutcomeIds.length})</strong>
                        <div className="admin-skill-picker-grid">
                          {overview.outcomes
                            .filter(
                              (o) =>
                                o.gradeId === skill.gradeId && o.subjectId === skill.subjectId,
                            )
                            .map((outcome) => {
                            const checked = editOutcomeIds.includes(outcome.id);
                            return (
                              <label
                                key={outcome.id}
                                className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setEditOutcomeIds((cur) => toggleId(cur, outcome.id))
                                  }
                                />
                                <span>
                                  {outcome.code}
                                  <small>{outcome.description}</small>
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    <div className="admin-skill-picker">
                      <strong>Kỹ năng tiên quyết ({editPrereqIds.length})</strong>
                      <div className="admin-skill-picker-grid">
                        {overview.skills
                          .filter((candidate) => candidate.id !== skill.id)
                          .map((candidate) => {
                            const checked = editPrereqIds.includes(candidate.id);
                            return (
                              <label
                                key={candidate.id}
                                className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setEditPrereqIds((cur) => toggleId(cur, candidate.id))
                                  }
                                />
                                <span>
                                  {candidate.code} · {candidate.name}
                                </span>
                              </label>
                            );
                          })}
                      </div>
                    </div>
                    <div className="admin-inline-actions">
                      <Button type="submit" disabled={busy}>
                        Lưu thay đổi
                      </Button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() => setEditingId(null)}
                      >
                        Hủy
                      </button>
                    </div>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}

function SubjectsAndOutcomesTab({
  overview,
  busy,
  onAction,
}: {
  overview: AdminCurriculumOverview;
  busy: boolean;
  onAction: (work: () => Promise<unknown>, successText: string) => void;
}) {
  const defaultGradeId = overview.grades[0]?.id ?? 0;
  const defaultSubjectId = overview.subjects[0]?.id ?? 0;

  const [subCode, setSubCode] = useState("");
  const [subName, setSubName] = useState("");
  const [subDesc, setSubDesc] = useState("");
  const [subGradeIds, setSubGradeIds] = useState<number[]>(() =>
    defaultGradeId ? [defaultGradeId] : [],
  );

  const [editingSubId, setEditingSubId] = useState<number | null>(null);
  const [editSubName, setEditSubName] = useState("");
  const [editSubDesc, setEditSubDesc] = useState("");
  const [editSubStatus, setEditSubStatus] = useState<SubjectStatus>("ACTIVE");
  const [editSubGradeIds, setEditSubGradeIds] = useState<number[]>([]);

  const [outGradeId, setOutGradeId] = useState<number>(defaultGradeId);
  const [outSubjectId, setOutSubjectId] = useState<number>(defaultSubjectId);
  const [outCode, setOutCode] = useState("");
  const [outDesc, setOutDesc] = useState("");
  const [outDoc, setOutDoc] = useState("GDPT 2018 - Toán tiểu học");
  const [outPage, setOutPage] = useState("");

  const [editingOutId, setEditingOutId] = useState<number | null>(null);
  const [editOutDesc, setEditOutDesc] = useState("");
  const [editOutDoc, setEditOutDoc] = useState("");
  const [editOutPage, setEditOutPage] = useState("");

  const gradeById = useMemo(
    () => new Map<number, AdminGrade>(overview.grades.map((g) => [g.id, g])),
    [overview.grades],
  );

  function createSubject(event: FormEvent) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.createSubject({
        code: subCode.trim().toUpperCase(),
        name: subName.trim(),
        description: subDesc.trim() || undefined,
        gradeIds: subGradeIds,
      });
      setSubCode("");
      setSubName("");
      setSubDesc("");
    }, "Đã thêm môn học mới.");
  }

  function startEditSubject(subject: AdminSubject) {
    setEditingSubId(subject.id);
    setEditSubName(subject.name);
    setEditSubDesc(subject.description ?? "");
    setEditSubStatus(subject.status);
    setEditSubGradeIds(subject.gradeIds);
  }

  function submitEditSubject(event: FormEvent, subject: AdminSubject) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.updateSubject(subject.id, {
        name: editSubName.trim(),
        description: editSubDesc.trim() || undefined,
        status: editSubStatus,
        gradeIds: editSubGradeIds,
      });
      setEditingSubId(null);
    }, `Đã cập nhật môn học ${subject.code}.`);
  }

  function createOutcome(event: FormEvent) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.createOutcome({
        gradeId: outGradeId || defaultGradeId,
        subjectId: outSubjectId || defaultSubjectId,
        code: outCode.trim().toUpperCase(),
        description: outDesc.trim(),
        sourceDocument: outDoc.trim() || "GDPT 2018",
        sourcePage: outPage.trim() || undefined,
      });
      setOutCode("");
      setOutDesc("");
      setOutPage("");
    }, "Đã thêm chuẩn đầu ra mới.");
  }

  function startEditOutcome(outcome: AdminOutcome) {
    setEditingOutId(outcome.id);
    setEditOutDesc(outcome.description);
    setEditOutDoc(outcome.sourceDocument);
    setEditOutPage(outcome.sourcePage ?? "");
  }

  function submitEditOutcome(event: FormEvent, outcome: AdminOutcome) {
    event.preventDefault();
    onAction(async () => {
      await adminCurriculumApi.updateOutcome(outcome.id, {
        description: editOutDesc.trim(),
        sourceDocument: editOutDoc.trim() || undefined,
        sourcePage: editOutPage.trim() || undefined,
      });
      setEditingOutId(null);
    }, `Đã cập nhật chuẩn đầu ra ${outcome.code}.`);
  }

  return (
    <div className="admin-subpanel-grid">
      <section className="admin-panel">
        <h2>Quản lý môn học & Khối lớp áp dụng</h2>
        <form className="admin-form" onSubmit={createSubject}>
          <div className="admin-two-col">
            <label>
              Mã môn học
              <input
                required
                maxLength={30}
                placeholder="Ví dụ: VIETNAMESE"
                value={subCode}
                onChange={(event) => setSubCode(event.target.value)}
              />
            </label>
            <label>
              Tên môn học
              <input
                required
                maxLength={100}
                placeholder="Ví dụ: Tiếng Việt"
                value={subName}
                onChange={(event) => setSubName(event.target.value)}
              />
            </label>
          </div>
          <label>
            Mô tả môn học
            <input
              maxLength={1000}
              value={subDesc}
              onChange={(event) => setSubDesc(event.target.value)}
            />
          </label>
          <div className="admin-skill-chips">
            {overview.grades.map((grade) => {
              const checked = subGradeIds.includes(grade.id);
              return (
                <label
                  key={grade.id}
                  className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => setSubGradeIds((cur) => toggleId(cur, grade.id))}
                  />
                  <span>{grade.name}</span>
                </label>
              );
            })}
          </div>
          <div>
            <Button type="submit" disabled={busy}>
              Thêm môn học
            </Button>
          </div>
        </form>

        <div className="admin-error-list">
          {overview.subjects.map((subject) => (
            <article key={subject.id} className="admin-error-card">
              <div className="admin-error-card-head">
                <div className="admin-error-title">
                  <div className="admin-skill-chips">
                    <span className="admin-pill admin-pill--code">{subject.code}</span>
                    <span
                      className={`admin-pill ${
                        subject.status === "ACTIVE" ? "admin-pill--active" : "admin-pill--neutral"
                      }`}
                    >
                      {SUBJECT_STATUS_LABEL[subject.status]}
                    </span>
                  </div>
                  <h3>{subject.name}</h3>
                  <p>{subject.description || "Chưa có mô tả."}</p>
                  <div className="admin-skill-chips">
                    {subject.gradeIds.map((gid) => (
                      <span key={gid} className="admin-skill-chip">
                        {gradeById.get(gid)?.name ?? `Khối #${gid}`}
                      </span>
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  disabled={busy}
                  onClick={() =>
                    editingSubId === subject.id ? setEditingSubId(null) : startEditSubject(subject)
                  }
                >
                  {editingSubId === subject.id ? "Đóng sửa" : "Sửa"}
                </button>
              </div>
              {editingSubId === subject.id && (
                <form className="admin-form" onSubmit={(event) => submitEditSubject(event, subject)}>
                  <div className="admin-two-col">
                    <label>
                      Tên môn học
                      <input
                        required
                        maxLength={100}
                        value={editSubName}
                        onChange={(event) => setEditSubName(event.target.value)}
                      />
                    </label>
                    <label>
                      Trạng thái
                      <select
                        value={editSubStatus}
                        onChange={(event) => setEditSubStatus(event.target.value as SubjectStatus)}
                      >
                        <option value="ACTIVE">Hoạt động</option>
                        <option value="INACTIVE">Tạm ngưng</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Mô tả
                    <input
                      maxLength={1000}
                      value={editSubDesc}
                      onChange={(event) => setEditSubDesc(event.target.value)}
                    />
                  </label>
                  <div className="admin-skill-chips">
                    {overview.grades.map((grade) => {
                      const checked = editSubGradeIds.includes(grade.id);
                      return (
                        <label
                          key={grade.id}
                          className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => setEditSubGradeIds((cur) => toggleId(cur, grade.id))}
                          />
                          <span>{grade.name}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="admin-inline-actions">
                    <Button type="submit" disabled={busy}>
                      Lưu môn học
                    </Button>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      onClick={() => setEditingSubId(null)}
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="admin-panel">
        <h2>Chuẩn đầu ra (Learning Outcomes)</h2>
        <form className="admin-form" onSubmit={createOutcome}>
          <div className="admin-two-col">
            <label>
              Khối lớp
              <select
                value={outGradeId || defaultGradeId}
                onChange={(event) => setOutGradeId(Number(event.target.value))}
              >
                {overview.grades.map((grade) => (
                  <option key={grade.id} value={grade.id}>
                    {grade.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Môn học
              <select
                value={outSubjectId || defaultSubjectId}
                onChange={(event) => setOutSubjectId(Number(event.target.value))}
              >
                {overview.subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.code} · {subject.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="admin-two-col">
            <label>
              Mã chuẩn đầu ra
              <input
                required
                maxLength={30}
                placeholder="Ví dụ: MOET_G1_GEO_01"
                value={outCode}
                onChange={(event) => setOutCode(event.target.value)}
              />
            </label>
            <label>
              Tài liệu nguồn
              <input
                maxLength={100}
                value={outDoc}
                onChange={(event) => setOutDoc(event.target.value)}
              />
            </label>
          </div>
          <label>
            Mô tả yêu cầu cần đạt
            <textarea
              required
              maxLength={1000}
              value={outDesc}
              onChange={(event) => setOutDesc(event.target.value)}
            />
          </label>
          <label>
            Trang tham chiếu (không bắt buộc)
            <input
              maxLength={25}
              placeholder="Ví dụ: Trang 14"
              value={outPage}
              onChange={(event) => setOutPage(event.target.value)}
            />
          </label>
          <div>
            <Button type="submit" disabled={busy || !overview.grades.length || !overview.subjects.length}>
              Thêm chuẩn đầu ra
            </Button>
          </div>
        </form>

        <div className="admin-error-list">
          {overview.outcomes.map((outcome) => (
            <article key={outcome.id} className="admin-error-card">
              <div className="admin-error-card-head">
                <div className="admin-error-title">
                  <div className="admin-skill-chips">
                    <span className="admin-pill admin-pill--code">{outcome.code}</span>
                    <span className="admin-pill admin-pill--neutral">
                      {outcome.sourceDocument}
                      {outcome.sourcePage ? ` · ${outcome.sourcePage}` : ""}
                    </span>
                  </div>
                  <p>{outcome.description}</p>
                </div>
                <button
                  type="button"
                  className="admin-btn-secondary"
                  disabled={busy}
                  onClick={() =>
                    editingOutId === outcome.id ? setEditingOutId(null) : startEditOutcome(outcome)
                  }
                >
                  {editingOutId === outcome.id ? "Đóng sửa" : "Sửa"}
                </button>
              </div>
              {editingOutId === outcome.id && (
                <form className="admin-form" onSubmit={(event) => submitEditOutcome(event, outcome)}>
                  <label>
                    Mô tả yêu cầu cần đạt
                    <textarea
                      required
                      maxLength={1000}
                      value={editOutDesc}
                      onChange={(event) => setEditOutDesc(event.target.value)}
                    />
                  </label>
                  <div className="admin-two-col">
                    <label>
                      Tài liệu nguồn
                      <input
                        maxLength={255}
                        value={editOutDoc}
                        onChange={(event) => setEditOutDoc(event.target.value)}
                      />
                    </label>
                    <label>
                      Trang tham chiếu
                      <input
                        maxLength={50}
                        value={editOutPage}
                        onChange={(event) => setEditOutPage(event.target.value)}
                      />
                    </label>
                  </div>
                  <div className="admin-inline-actions">
                    <Button type="submit" disabled={busy}>
                      Lưu chuẩn đầu ra
                    </Button>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      onClick={() => setEditingOutId(null)}
                    >
                      Hủy
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function AdminCurriculumContent() {
  const cache = useQueryClient();
  const [activeTab, setActiveTab] = useState<CurriculumTab>("tree");
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const overviewQuery = useQuery({
    queryKey: ["admin", "curriculum", "overview"],
    queryFn: adminCurriculumApi.overview,
  });

  const mutate = useMutation({
    mutationFn: async (work: () => Promise<unknown>) => work(),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["admin", "curriculum", "overview"] });
    },
    onError: (error) => {
      setNoticeIsError(true);
      setNotice(errorMessage(error));
    },
  });

  function runAction(work: () => Promise<unknown>, successText: string) {
    setNotice("");
    setNoticeIsError(false);
    mutate.mutate(async () => {
      await work();
      setNotice(successText);
    });
  }

  const overview = overviewQuery.data;

  return (
    <>
      <section className="admin-hero">
        <h1>Chương trình học</h1>
      </section>

      {overview && (
        <section className="admin-kpi-grid" aria-label="Thống kê chương trình học">
          <div className="admin-kpi">
            <strong>{overview.grades.length}</strong>
            <span>Khối lớp</span>
          </div>
          <div className="admin-kpi">
            <strong>{overview.subjects.length}</strong>
            <span>Môn học</span>
          </div>
          <div className="admin-kpi">
            <strong>{overview.topics.length}</strong>
            <span>Chủ đề</span>
          </div>
          <div className="admin-kpi">
            <strong>{overview.lessons.length}</strong>
            <span>Bài học</span>
          </div>
          <div className="admin-kpi">
            <strong>{overview.skills.length}</strong>
            <span>Kỹ năng</span>
          </div>
          <div className="admin-kpi">
            <strong>{overview.outcomes.length}</strong>
            <span>Chuẩn đầu ra</span>
          </div>
        </section>
      )}

      {notice && (
        <p
          role={noticeIsError ? "alert" : "status"}
          className={`admin-notice ${noticeIsError ? "admin-notice--error" : ""}`}
        >
          {notice}
        </p>
      )}

      <div className="admin-tabs" role="tablist" aria-label="Phân mục chương trình học">
        {(
          [
            ["tree", "Cây chương trình"],
            ["topics", "Chủ đề"],
            ["lessons", "Bài học"],
            ["skills", "Kỹ năng"],
            ["subjects", "Môn học & Chuẩn đầu ra"],
          ] as Array<[CurriculumTab, string]>
        ).map(([tabKey, label]) => (
          <button
            key={tabKey}
            type="button"
            role="tab"
            aria-selected={activeTab === tabKey}
            className={`admin-tab ${activeTab === tabKey ? "is-active" : ""}`}
            onClick={() => setActiveTab(tabKey)}
          >
            {label}
          </button>
        ))}
      </div>

      {overviewQuery.isLoading ? (
        <section className="admin-panel">
          <p>Đang tải dữ liệu chương trình học…</p>
        </section>
      ) : overviewQuery.error ? (
        <p role="alert" className="admin-notice admin-notice--error">
          {errorMessage(overviewQuery.error)}
        </p>
      ) : overview ? (
        <>
          {activeTab === "tree" && (
            <CurriculumTreeTab overview={overview} onNavigateTab={setActiveTab} />
          )}
          {activeTab === "topics" && (
            <TopicsTab overview={overview} busy={mutate.isPending} onAction={runAction} />
          )}
          {activeTab === "lessons" && (
            <LessonsTab overview={overview} busy={mutate.isPending} onAction={runAction} />
          )}
          {activeTab === "skills" && (
            <SkillsTab overview={overview} busy={mutate.isPending} onAction={runAction} />
          )}
          {activeTab === "subjects" && (
            <SubjectsAndOutcomesTab overview={overview} busy={mutate.isPending} onAction={runAction} />
          )}
        </>
      ) : null}
    </>
  );
}

export function AdminCurriculumPage() {
  return (
    <AdminLayout>
      <AdminCurriculumContent />
    </AdminLayout>
  );
}
