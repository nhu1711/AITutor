import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import type {
  AdminExercise,
  AdminExerciseValidationResult,
  AdminExerciseVersion,
  AuthorableExerciseType,
  ExerciseDifficulty,
  ExerciseHintType,
  ExerciseStatus,
} from "../../../types/admin";
import {
  adminExerciseApi,
  type AdminExerciseHintInput,
} from "../api/adminExerciseApi";
import { AdminLayout } from "../components/AdminLayout";

const INTERACTION_LABELS: Record<string, string> = {
  MULTIPLE_CHOICE: "Trắc nghiệm",
  TAP_TO_COUNT: "Chạm để đếm",
  DRAG_DROP: "Kéo thả vào khay",
  FILL_BLANK: "Điền số",
  ORDERING: "Sắp xếp số",
  MATCHING: "Nối cặp",
  SORTING: "Phân loại",
  PLACE_VALUE: "Chục & đơn vị",
};

const DIFFICULTY_LABELS: Record<ExerciseDifficulty, string> = {
  EASY: "Dễ",
  MEDIUM: "Trung bình",
  HARD: "Khó",
};

const STATUS_LABELS: Record<ExerciseStatus, string> = {
  DRAFT: "Bản nháp",
  APPROVED: "Đã phê duyệt",
  ARCHIVED: "Đã lưu trữ",
};

const HINT_TYPE_LABELS: Record<ExerciseHintType, string> = {
  TEXT: "Văn bản",
  AUDIO: "Âm thanh",
  VISUAL: "Hình ảnh",
  ACTION: "Thao tác",
  MULTIMODAL: "Đa phương tiện",
};

const TYPE_TEMPLATES: Record<
  AuthorableExerciseType,
  { questionData: Record<string, unknown>; answerKey: Record<string, unknown> }
> = {
  MULTIPLE_CHOICE: {
    questionData: {
      instruction: "Chọn đáp án đúng cho phép tính 3 + 2.",
      options: [
        { id: "opt-a", label: "4" },
        { id: "opt-b", label: "5" },
        { id: "opt-c", label: "6" },
      ],
    },
    answerKey: { optionId: "opt-b" },
  },
  TAP_TO_COUNT: {
    questionData: {
      instruction: "Chạm từng quả táo rồi chọn số lượng đúng.",
      objects: [
        { id: "obj-1", label: "quả táo", symbol: "🍎" },
        { id: "obj-2", label: "quả táo", symbol: "🍎" },
        { id: "obj-3", label: "quả táo", symbol: "🍎" },
      ],
      options: [
        { id: "opt-2", label: "2" },
        { id: "opt-3", label: "3" },
        { id: "opt-4", label: "4" },
      ],
    },
    answerKey: { optionId: "opt-3" },
  },
  DRAG_DROP: {
    questionData: {
      instruction: "Kéo đủ 2 ngôi sao vào khay.",
      objects: [
        { id: "obj-1", label: "ngôi sao", symbol: "⭐" },
        { id: "obj-2", label: "ngôi sao", symbol: "⭐" },
        { id: "obj-3", label: "ngôi sao", symbol: "⭐" },
      ],
      dropZoneLabel: "Khay của em",
      targetCount: 2,
    },
    answerKey: { count: 2 },
  },
  FILL_BLANK: {
    questionData: {
      instruction: "Điền số thích hợp vào ô trống: 4 + 3 = ?",
    },
    answerKey: { value: 7 },
  },
  ORDERING: {
    questionData: {
      instruction: "Sắp xếp các số theo thứ tự tăng dần.",
      orderingNumbers: [8, 2, 5],
      orderDirection: "ASCENDING",
    },
    answerKey: { numbers: [2, 5, 8] },
  },
  MATCHING: {
    questionData: {
      instruction: "Nối phép tính ở cột trái với kết quả đúng ở cột phải.",
      matchingLeftCards: [
        { id: "l1", label: "2 + 1" },
        { id: "l2", label: "3 + 2" },
      ],
      matchingRightCards: [
        { id: "r1", label: "3" },
        { id: "r2", label: "5" },
      ],
    },
    answerKey: {
      pairs: [
        { leftId: "l1", rightId: "r1" },
        { leftId: "l2", rightId: "r2" },
      ],
    },
  },
  SORTING: {
    questionData: {
      instruction: "Phân loại các số vào đúng nhóm chẵn / lẻ.",
      objects: [
        { id: "o1", label: "2" },
        { id: "o2", label: "3" },
      ],
      sortingCategories: [
        { id: "c1", label: "Số chẵn" },
        { id: "c2", label: "Số lẻ" },
      ],
    },
    answerKey: { categoryByObjectId: { o1: "c1", o2: "c2" } },
  },
  PLACE_VALUE: {
    questionData: {
      instruction: "Tạo số 24 bằng thanh chục và khối đơn vị.",
      placeValueMode: "BUILD",
    },
    answerKey: { tens: 2, units: 4 },
  },
};

type HintDraft = {
  level: number;
  hintType: ExerciseHintType;
  text: string;
};

function statusPillClass(status: ExerciseStatus) {
  if (status === "APPROVED") return "admin-pill admin-pill--approved";
  if (status === "DRAFT") return "admin-pill admin-pill--pending";
  return "admin-pill admin-pill--neutral";
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Không thể thực hiện thao tác.";
}

function formatJson(value: Record<string, unknown>) {
  return JSON.stringify(value, null, 2);
}

function parseJsonObject(raw: string, fieldLabel: string): Record<string, unknown> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`${fieldLabel} không đúng định dạng JSON hợp lệ.`);
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${fieldLabel} phải là một đối tượng JSON ({...}).`);
  }
  return parsed as Record<string, unknown>;
}

function normalizeHintsForSubmit(hints: HintDraft[]): AdminExerciseHintInput[] {
  return hints
    .filter((h) => h.text.trim().length > 0)
    .map((h) => ({
      level: h.level,
      hintType: h.hintType,
      text: h.text.trim(),
    }));
}

function renderPublicQuestionSummary(questionData: Record<string, unknown>) {
  const instruction =
    typeof questionData.instruction === "string" ? questionData.instruction : "(Chưa có hướng dẫn)";
  const options = Array.isArray(questionData.options) ? questionData.options : [];
  const objects = Array.isArray(questionData.objects) ? questionData.objects : [];
  const orderingNumbers = Array.isArray(questionData.orderingNumbers)
    ? questionData.orderingNumbers
    : [];

  return (
    <div className="admin-preview-block">
      <p className="admin-preview-text">
        <strong>Hướng dẫn:</strong> {instruction}
      </p>
      {objects.length > 0 && (
        <p className="admin-preview-text">
          <strong>Đối tượng hiển thị ({objects.length}):</strong>{" "}
          {objects
            .map((obj) => {
              if (!obj || typeof obj !== "object") return "";
              const rec = obj as Record<string, unknown>;
              return `${typeof rec.symbol === "string" ? rec.symbol : ""} ${typeof rec.label === "string" ? rec.label : ""}`.trim();
            })
            .filter(Boolean)
            .slice(0, 12)
            .join(", ")}
        </p>
      )}
      {options.length > 0 && (
        <p className="admin-preview-text">
          <strong>Các lựa chọn:</strong>{" "}
          {options
            .map((opt) => {
              if (!opt || typeof opt !== "object") return "";
              const rec = opt as Record<string, unknown>;
              return `${String(rec.id ?? "")}: ${String(rec.label ?? "")}`;
            })
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {orderingNumbers.length > 0 && (
        <p className="admin-preview-text">
          <strong>Dãy số cần sắp xếp:</strong> {orderingNumbers.join(", ")} (
          {String(questionData.orderDirection ?? "")})
        </p>
      )}
      {typeof questionData.targetCount === "number" && (
        <p className="admin-preview-text">
          <strong>Số lượng mục tiêu (targetCount):</strong> {questionData.targetCount}
        </p>
      )}
      {typeof questionData.placeValueMode === "string" && (
        <p className="admin-preview-text">
          <strong>Chế độ chục/đơn vị:</strong> {questionData.placeValueMode}
        </p>
      )}
    </div>
  );
}

export function AdminExercisesPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("ALL");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  // Expanded preview & version inspection state
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [selectedVersionByExercise, setSelectedVersionByExercise] = useState<
    Record<number, number>
  >({});
  const [validationResults, setValidationResults] = useState<
    Record<number, AdminExerciseValidationResult>
  >({});

  // Clone modal/inline state
  const [cloningExercise, setCloningExercise] = useState<AdminExercise | null>(null);
  const [cloneCode, setCloneCode] = useState("");
  const [cloneTitle, setCloneTitle] = useState("");

  // New draft version inline state
  const [versioningExercise, setVersioningExercise] = useState<AdminExercise | null>(null);
  const [newVersionQuestionJson, setNewVersionQuestionJson] = useState("");
  const [newVersionAnswerJson, setNewVersionAnswerJson] = useState("");
  const [newVersionHints, setNewVersionHints] = useState<HintDraft[]>([]);

  // Create / Edit Draft Exercise form state
  const [editingExerciseId, setEditingExerciseId] = useState<number | null>(null);
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [interactionType, setInteractionType] =
    useState<AuthorableExerciseType>("MULTIPLE_CHOICE");
  const [difficulty, setDifficulty] = useState<ExerciseDifficulty>("EASY");
  const [instructionAudioText, setInstructionAudioText] = useState("");
  const [questionJson, setQuestionJson] = useState(
    formatJson(TYPE_TEMPLATES.MULTIPLE_CHOICE.questionData),
  );
  const [answerJson, setAnswerJson] = useState(
    formatJson(TYPE_TEMPLATES.MULTIPLE_CHOICE.answerKey),
  );
  const [hints, setHints] = useState<HintDraft[]>([
    { level: 1, hintType: "TEXT", text: "" },
  ]);
  const [selectedSkillIds, setSelectedSkillIds] = useState<number[]>([]);
  const [selectedLessonIds, setSelectedLessonIds] = useState<number[]>([]);

  const exercisesQuery = useQuery({
    queryKey: ["admin", "exercises"],
    queryFn: () => adminExerciseApi.list(),
  });

  const referencesQuery = useQuery({
    queryKey: ["admin", "exercises", "references"],
    queryFn: () => adminExerciseApi.references(),
  });

  function refreshAll() {
    queryClient.invalidateQueries({ queryKey: ["admin", "exercises"] });
  }

  function resetForm() {
    setEditingExerciseId(null);
    setCode("");
    setTitle("");
    setInteractionType("MULTIPLE_CHOICE");
    setDifficulty("EASY");
    setInstructionAudioText("");
    setQuestionJson(formatJson(TYPE_TEMPLATES.MULTIPLE_CHOICE.questionData));
    setAnswerJson(formatJson(TYPE_TEMPLATES.MULTIPLE_CHOICE.answerKey));
    setHints([{ level: 1, hintType: "TEXT", text: "" }]);
    setSelectedSkillIds([]);
    setSelectedLessonIds([]);
  }

  function applyTemplate(nextType: AuthorableExerciseType) {
    setInteractionType(nextType);
    const tpl = TYPE_TEMPLATES[nextType];
    setQuestionJson(formatJson(tpl.questionData));
    setAnswerJson(formatJson(tpl.answerKey));
  }

  function startEditDraft(exercise: AdminExercise) {
    const latest = exercise.versions[0];
    setEditingExerciseId(exercise.id);
    setCode(exercise.code);
    setTitle(exercise.title);
    const resolvedType = (
      exercise.interactionType in TYPE_TEMPLATES
        ? exercise.interactionType
        : "MULTIPLE_CHOICE"
    ) as AuthorableExerciseType;
    setInteractionType(resolvedType);
    setDifficulty(exercise.difficulty);
    setInstructionAudioText(exercise.instructionAudioText ?? "");
    setQuestionJson(formatJson(latest?.questionData ?? TYPE_TEMPLATES[resolvedType].questionData));
    setAnswerJson(formatJson(latest?.answerKey ?? TYPE_TEMPLATES[resolvedType].answerKey));
    setHints(
      latest && latest.hints.length > 0
        ? latest.hints.map((h) => ({
            level: h.level,
            hintType: (h.hintType in HINT_TYPE_LABELS ? h.hintType : "TEXT") as ExerciseHintType,
            text: h.text,
          }))
        : [{ level: 1, hintType: "TEXT", text: "" }],
    );
    setSelectedSkillIds(exercise.skills.map((s) => s.skillId));
    setSelectedLessonIds(exercise.lessons.map((l) => l.lessonId));
    setNotice(`Đang chỉnh sửa bản nháp ${exercise.code}.`);
    setError("");
  }

  function startClone(exercise: AdminExercise) {
    setCloningExercise(exercise);
    setCloneCode(`${exercise.code}_COPY`);
    setCloneTitle(`${exercise.title} (Bản sao)`);
    setError("");
  }

  function startNewDraftVersion(exercise: AdminExercise) {
    const latest = exercise.versions[0];
    setVersioningExercise(exercise);
    setNewVersionQuestionJson(formatJson(latest?.questionData ?? { instruction: "" }));
    setNewVersionAnswerJson(formatJson(latest?.answerKey ?? {}));
    setNewVersionHints(
      latest && latest.hints.length > 0
        ? latest.hints.map((h) => ({
            level: h.level,
            hintType: (h.hintType in HINT_TYPE_LABELS ? h.hintType : "TEXT") as ExerciseHintType,
            text: h.text,
          }))
        : [],
    );
    setError("");
  }

  const createMutation = useMutation({
    mutationFn: () => {
      const parsedQuestion = parseJsonObject(questionJson, "Đề bài công khai (questionData)");
      const parsedAnswer = parseJsonObject(answerJson, "Đáp án riêng (answerKey)");
      return adminExerciseApi.create({
        code: code.trim().toUpperCase(),
        title: title.trim(),
        interactionType,
        difficulty,
        instructionAudioText: instructionAudioText.trim() || undefined,
        questionData: parsedQuestion,
        answerKey: parsedAnswer,
        hints: normalizeHintsForSubmit(hints),
        skillIds: selectedSkillIds,
        lessonIds: selectedLessonIds,
      });
    },
    onSuccess: (created) => {
      setNotice(`Đã tạo bài tập bản nháp ${created.code}.`);
      setError("");
      resetForm();
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const updateDraftMutation = useMutation({
    mutationFn: () => {
      if (editingExerciseId === null) throw new Error("Chưa chọn bài tập để cập nhật.");
      const parsedQuestion = parseJsonObject(questionJson, "Đề bài công khai (questionData)");
      const parsedAnswer = parseJsonObject(answerJson, "Đáp án riêng (answerKey)");
      return adminExerciseApi.updateDraft(editingExerciseId, {
        title: title.trim(),
        difficulty,
        instructionAudioText: instructionAudioText.trim() || undefined,
        questionData: parsedQuestion,
        answerKey: parsedAnswer,
        hints: normalizeHintsForSubmit(hints),
        skillIds: selectedSkillIds,
        lessonIds: selectedLessonIds,
      });
    },
    onSuccess: (updated) => {
      setNotice(`Đã cập nhật bản nháp ${updated.code}.`);
      setError("");
      resetForm();
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const createVersionMutation = useMutation({
    mutationFn: () => {
      if (!versioningExercise) throw new Error("Chưa chọn bài tập.");
      const parsedQuestion = parseJsonObject(
        newVersionQuestionJson,
        "Đề bài phiên bản mới (questionData)",
      );
      const parsedAnswer = parseJsonObject(
        newVersionAnswerJson,
        "Đáp án phiên bản mới (answerKey)",
      );
      return adminExerciseApi.createDraftVersion(versioningExercise.id, {
        questionData: parsedQuestion,
        answerKey: parsedAnswer,
        hints: normalizeHintsForSubmit(newVersionHints),
      });
    },
    onSuccess: (updated) => {
      setNotice(`Đã tạo phiên bản nháp v${updated.latestVersionNumber} cho ${updated.code}.`);
      setError("");
      setVersioningExercise(null);
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const validateMutation = useMutation({
    mutationFn: ({ exerciseId, versionId }: { exerciseId: number; versionId: number }) =>
      adminExerciseApi.validateVersion(exerciseId, versionId),
    onSuccess: (result, vars) => {
      setValidationResults((prev) => ({ ...prev, [vars.versionId]: result }));
      setNotice(
        result.valid
          ? "Kiểm định thành công: đề bài và đáp án hợp lệ, không lộ khóa đáp án."
          : `Kiểm định phát hiện ${result.errors.length} lỗi cần sửa.`,
      );
      setError("");
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const cloneMutation = useMutation({
    mutationFn: () => {
      if (!cloningExercise) throw new Error("Chưa chọn bài tập nguồn.");
      return adminExerciseApi.cloneToDraft(cloningExercise.id, {
        newCode: cloneCode.trim().toUpperCase(),
        newTitle: cloneTitle.trim() || undefined,
      });
    },
    onSuccess: (cloned) => {
      setNotice(`Đã nhân bản thành bài tập bản nháp mới ${cloned.code}.`);
      setError("");
      setCloningExercise(null);
      setCloneCode("");
      setCloneTitle("");
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: number) => adminExerciseApi.archive(id),
    onSuccess: (archived) => {
      setNotice(`Đã lưu trữ bài tập ${archived.code} (không xóa cứng).`);
      setError("");
      if (editingExerciseId === archived.id) resetForm();
      refreshAll();
    },
    onError: (reason) => setError(errorMessage(reason)),
  });

  const exercises = useMemo(() => exercisesQuery.data ?? [], [exercisesQuery.data]);
  const references = referencesQuery.data;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && item.interactionType !== typeFilter) return false;
      if (difficultyFilter !== "ALL" && item.difficulty !== difficultyFilter) return false;
      if (!q) return true;
      return (
        item.code.toLowerCase().includes(q) ||
        item.title.toLowerCase().includes(q) ||
        item.skills.some((s) => s.skillCode.toLowerCase().includes(q))
      );
    });
  }, [exercises, search, statusFilter, typeFilter, difficultyFilter]);

  const kpis = useMemo(() => {
    const approved = exercises.filter((e) => e.status === "APPROVED").length;
    const draft = exercises.filter((e) => e.status === "DRAFT").length;
    const archived = exercises.filter((e) => e.status === "ARCHIVED").length;
    return { total: exercises.length, approved, draft, archived };
  }, [exercises]);

  function toggleId(list: number[], id: number, setter: (next: number[]) => void) {
    setter(list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);
  }

  function handleFormSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    if (editingExerciseId !== null) {
      updateDraftMutation.mutate();
    } else {
      createMutation.mutate();
    }
  }

  function activeVersionFor(exercise: AdminExercise): AdminExerciseVersion | undefined {
    const pickedId = selectedVersionByExercise[exercise.id];
    if (pickedId) {
      const match = exercise.versions.find((v) => v.id === pickedId);
      if (match) return match;
    }
    return exercise.versions[0];
  }

  return (
    <AdminLayout>
      <section className="admin-hero">
        <div>
          <h1>Ngân hàng bài tập</h1>
          <p>
            Soạn bài tập bản nháp, quản lý lịch sử phiên bản, kiểm định cấu trúc và nhân bản an toàn
            từ bài tập đã phê duyệt. Đáp án chấm điểm chỉ hiển thị trong khu vực quản trị MFA.
          </p>
        </div>
      </section>

      {references && !references.publisherWorkflowAvailable && (
        <p className="admin-notice" role="status">
          <strong>Trạng thái xuất bản (chỉ đọc · V11):</strong> {references.publisherBlockedReason}
        </p>
      )}

      <section className="admin-kpi-grid" aria-label="Tổng quan ngân hàng bài tập">
        <div className="admin-kpi">
          <strong>{kpis.total}</strong>
          <span>Tổng bài tập</span>
        </div>
        <div className="admin-kpi">
          <strong>{kpis.approved}</strong>
          <span>Đã phê duyệt</span>
        </div>
        <div className="admin-kpi admin-kpi--highlight">
          <strong>{kpis.draft}</strong>
          <span>Bản nháp (DRAFT)</span>
        </div>
        <div className="admin-kpi">
          <strong>{kpis.archived}</strong>
          <span>Đã lưu trữ</span>
        </div>
      </section>

      {notice && (
        <p className="admin-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="admin-notice admin-notice--error" role="alert">
          {error}
        </p>
      )}

      {/* Create / Edit Draft Form */}
      <section className="admin-panel" aria-label="Soạn thảo bài tập bản nháp">
        <div className="admin-error-card-head">
          <h2>
            {editingExerciseId !== null
              ? `Chỉnh sửa bài tập bản nháp (${code})`
              : "Tạo bài tập bản nháp mới"}
          </h2>
          {editingExerciseId !== null && (
            <button type="button" className="admin-btn-secondary" onClick={resetForm}>
              Hủy chỉnh sửa
            </button>
          )}
        </div>

        <form className="admin-form" onSubmit={handleFormSubmit}>
          <div className="admin-two-col">
            <label>
              <span>Mã bài tập</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="VD: EX_NUM01_DRAFT_01"
                disabled={editingExerciseId !== null}
                required
              />
            </label>
            <label>
              <span>Tiêu đề bài tập</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Cùng đếm quả táo"
                required
              />
            </label>
          </div>

          <div className="admin-two-col">
            <label>
              <span>Loại tương tác</span>
              <select
                value={interactionType}
                disabled={editingExerciseId !== null}
                onChange={(e) => applyTemplate(e.target.value as AuthorableExerciseType)}
              >
                {(references?.authorableTypes ?? Object.keys(TYPE_TEMPLATES)).map((type) => (
                  <option key={type} value={type}>
                    {INTERACTION_LABELS[type] ?? type} ({type})
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Độ khó</span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as ExerciseDifficulty)}
              >
                <option value="EASY">Dễ (EASY)</option>
                <option value="MEDIUM">Trung bình (MEDIUM)</option>
                <option value="HARD">Khó (HARD)</option>
              </select>
            </label>
          </div>

          <label>
            <span>Văn bản đọc đề (TTS, tùy chọn)</span>
            <input
              value={instructionAudioText}
              onChange={(e) => setInstructionAudioText(e.target.value)}
              placeholder="Nội dung đọc bằng giọng nói cho học sinh (không lộ đáp án)"
            />
          </label>

          <div className="admin-exercise-split">
            <label>
              <span>Đề bài công khai (questionData JSON)</span>
              <textarea
                className="admin-json-textarea"
                rows={8}
                value={questionJson}
                onChange={(e) => setQuestionJson(e.target.value)}
                required
              />
            </label>
            <label>
              <span>Đáp án chấm điểm riêng (answerKey JSON)</span>
              <textarea
                className="admin-json-textarea"
                rows={8}
                value={answerJson}
                onChange={(e) => setAnswerJson(e.target.value)}
                required
              />
            </label>
          </div>

          {/* Hints */}
          <div className="admin-component-list">
            <div className="admin-error-card-head">
              <strong>Gợi ý phân tầng (tối đa cấp 1–5)</strong>
              <button
                type="button"
                className="admin-btn-secondary"
                disabled={hints.length >= 5}
                onClick={() => {
                  const used = new Set(hints.map((h) => h.level));
                  const nextLevel = [1, 2, 3, 4, 5].find((lvl) => !used.has(lvl)) ?? 1;
                  setHints([...hints, { level: nextLevel, hintType: "TEXT", text: "" }]);
                }}
              >
                + Thêm gợi ý
              </button>
            </div>
            {hints.map((hint, idx) => (
              <div key={`${hint.level}-${idx}`} className="admin-component-item">
                <div className="admin-two-col">
                  <label>
                    <span>Cấp độ gợi ý</span>
                    <select
                      aria-label={`Cấp độ gợi ý #${idx + 1}`}
                      value={hint.level}
                      onChange={(e) => {
                        const next = [...hints];
                        next[idx] = { ...hint, level: Number(e.target.value) };
                        setHints(next);
                      }}
                    >
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <option key={lvl} value={lvl}>
                          Cấp {lvl}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Loại gợi ý</span>
                    <select
                      aria-label={`Loại gợi ý #${idx + 1}`}
                      value={hint.hintType}
                      onChange={(e) => {
                        const next = [...hints];
                        next[idx] = { ...hint, hintType: e.target.value as ExerciseHintType };
                        setHints(next);
                      }}
                    >
                      {(Object.keys(HINT_TYPE_LABELS) as ExerciseHintType[]).map((ht) => (
                        <option key={ht} value={ht}>
                          {HINT_TYPE_LABELS[ht]}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label>
                  <span>Nội dung gợi ý</span>
                  <input
                    aria-label={`Nội dung gợi ý #${idx + 1}`}
                    value={hint.text}
                    onChange={(e) => {
                      const next = [...hints];
                      next[idx] = { ...hint, text: e.target.value };
                      setHints(next);
                    }}
                    placeholder="VD: Hãy đếm chậm từng đồ vật từ trái sang phải."
                  />
                </label>
                <div>
                  <button
                    type="button"
                    className="admin-btn-reject"
                    onClick={() => setHints(hints.filter((_, i) => i !== idx))}
                  >
                    Xóa gợi ý này
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Skills & Lessons */}
          <div className="admin-two-col">
            <div className="admin-skill-picker">
              <strong>Gắn kỹ năng ({selectedSkillIds.length} đã chọn)</strong>
              <div className="admin-skill-picker-grid">
                {(references?.skills ?? []).map((skill) => {
                  const checked = selectedSkillIds.includes(skill.id);
                  return (
                    <label
                      key={skill.id}
                      className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(selectedSkillIds, skill.id, setSelectedSkillIds)}
                      />
                      <span>
                        {skill.code} · {skill.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="admin-skill-picker">
              <strong>Gắn bài học ({selectedLessonIds.length} đã chọn)</strong>
              <div className="admin-skill-picker-grid">
                {(references?.lessons ?? []).map((lesson) => {
                  const checked = selectedLessonIds.includes(lesson.id);
                  return (
                    <label
                      key={lesson.id}
                      className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          toggleId(selectedLessonIds, lesson.id, setSelectedLessonIds)
                        }
                      />
                      <span>
                        {lesson.code} · {lesson.title}
                        {lesson.topicName && <small>{lesson.topicName}</small>}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="admin-inline-actions">
            <Button
              type="submit"
              disabled={createMutation.isPending || updateDraftMutation.isPending}
            >
              {editingExerciseId !== null ? "Lưu thay đổi bản nháp" : "Tạo bài tập bản nháp"}
            </Button>
            {editingExerciseId === null && (
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => applyTemplate(interactionType)}
              >
                Nạp mẫu chuẩn
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Clone inline panel */}
      {cloningExercise && (
        <section className="admin-panel" aria-label="Nhân bản bài tập sang bản nháp mới">
          <h2>Nhân bản từ {cloningExercise.code} sang bản nháp mới</h2>
          <form
            className="admin-form"
            onSubmit={(e) => {
              e.preventDefault();
              cloneMutation.mutate();
            }}
          >
            <div className="admin-two-col">
              <label>
                <span>Mã bài tập mới</span>
                <input
                  value={cloneCode}
                  onChange={(e) => setCloneCode(e.target.value)}
                  required
                />
              </label>
              <label>
                <span>Tiêu đề mới</span>
                <input value={cloneTitle} onChange={(e) => setCloneTitle(e.target.value)} />
              </label>
            </div>
            <div className="admin-inline-actions">
              <Button type="submit" disabled={cloneMutation.isPending}>
                Xác nhận nhân bản
              </Button>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => setCloningExercise(null)}
              >
                Đóng
              </button>
            </div>
          </form>
        </section>
      )}

      {/* New draft version inline panel */}
      {versioningExercise && (
        <section className="admin-panel" aria-label="Tạo phiên bản nháp mới">
          <h2>
            Tạo phiên bản nháp mới (v{versioningExercise.latestVersionNumber + 1}) cho{" "}
            {versioningExercise.code}
          </h2>
          <form
            className="admin-form"
            onSubmit={(e) => {
              e.preventDefault();
              createVersionMutation.mutate();
            }}
          >
            <div className="admin-exercise-split">
              <label>
                <span>Đề bài phiên bản mới (questionData JSON)</span>
                <textarea
                  className="admin-json-textarea"
                  rows={8}
                  value={newVersionQuestionJson}
                  onChange={(e) => setNewVersionQuestionJson(e.target.value)}
                  required
                />
              </label>
              <label>
                <span>Đáp án phiên bản mới (answerKey JSON)</span>
                <textarea
                  className="admin-json-textarea"
                  rows={8}
                  value={newVersionAnswerJson}
                  onChange={(e) => setNewVersionAnswerJson(e.target.value)}
                  required
                />
              </label>
            </div>
            <div className="admin-inline-actions">
              <Button type="submit" disabled={createVersionMutation.isPending}>
                Lưu phiên bản nháp mới
              </Button>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => setVersioningExercise(null)}
              >
                Đóng
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Exercise List & Filters */}
      <section className="admin-panel" aria-label="Danh sách ngân hàng bài tập">
        <h2>Danh sách bài tập ({filtered.length})</h2>
        <div className="admin-filter-bar">
          <label>
            <span>Tìm theo mã, tiêu đề hoặc kỹ năng</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="VD: EX-N01, đếm, NUM-01..."
            />
          </label>
          <label>
            <span>Trạng thái</span>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="ALL">Tất cả</option>
              <option value="DRAFT">Bản nháp (DRAFT)</option>
              <option value="APPROVED">Đã phê duyệt (APPROVED)</option>
              <option value="ARCHIVED">Đã lưu trữ (ARCHIVED)</option>
            </select>
          </label>
          <label>
            <span>Loại tương tác</span>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="ALL">Tất cả</option>
              {Object.entries(INTERACTION_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Độ khó</span>
            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
            >
              <option value="ALL">Tất cả</option>
              <option value="EASY">Dễ</option>
              <option value="MEDIUM">Trung bình</option>
              <option value="HARD">Khó</option>
            </select>
          </label>
        </div>

        {exercisesQuery.isLoading && <p>Đang tải danh sách bài tập…</p>}
        {exercisesQuery.isError && (
          <p className="admin-notice admin-notice--error" role="alert">
            {errorMessage(exercisesQuery.error)}
          </p>
        )}

        {!exercisesQuery.isLoading && filtered.length === 0 && (
          <p>Không có bài tập nào khớp bộ lọc hiện tại.</p>
        )}

        <div className="admin-error-list">
          {filtered.map((exercise) => {
            const isExpanded = expandedId === exercise.id;
            const activeVersion = activeVersionFor(exercise);
            const validation = activeVersion ? validationResults[activeVersion.id] : undefined;

            return (
              <article key={exercise.id} className="admin-error-card">
                <div className="admin-error-card-head">
                  <div className="admin-error-title">
                    <div className="admin-skill-chips">
                      <span className="admin-pill admin-pill--code">{exercise.code}</span>
                      <span className={statusPillClass(exercise.status)}>
                        {STATUS_LABELS[exercise.status]}
                      </span>
                      <span className="admin-pill admin-pill--neutral">
                        {INTERACTION_LABELS[exercise.interactionType] ?? exercise.interactionType}
                      </span>
                      <span className="admin-pill admin-pill--neutral">
                        {DIFFICULTY_LABELS[exercise.difficulty]}
                      </span>
                      <span className="admin-pill admin-pill--neutral">
                        v{exercise.latestVersionNumber} ({exercise.versions.length} phiên bản)
                      </span>
                      <span
                        className={
                          exercise.hasPublishedVersion
                            ? "admin-pill admin-pill--approved"
                            : "admin-pill admin-pill--neutral"
                        }
                      >
                        {exercise.hasPublishedVersion
                          ? "Đã xuất bản (chỉ đọc)"
                          : "Chưa xuất bản"}
                      </span>
                    </div>
                    <h3>{exercise.title}</h3>
                    <p>
                      Nguồn: {exercise.origin} · Tổng lượt làm: {exercise.totalAttempts}
                    </p>
                  </div>

                  <div className="admin-inline-actions">
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      onClick={() => setExpandedId(isExpanded ? null : exercise.id)}
                    >
                      {isExpanded ? "Ẩn chi tiết" : "Xem trước & Phiên bản"}
                    </button>
                    <button
                      type="button"
                      className="admin-btn-secondary"
                      onClick={() => startClone(exercise)}
                    >
                      Nhân bản bản nháp
                    </button>
                    {!exercise.lockedForInPlaceEdit && exercise.status === "DRAFT" && (
                      <>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => startEditDraft(exercise)}
                        >
                          Sửa bản nháp
                        </button>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          onClick={() => startNewDraftVersion(exercise)}
                        >
                          Thêm phiên bản nháp
                        </button>
                        <button
                          type="button"
                          className="admin-btn-reject"
                          disabled={archiveMutation.isPending}
                          onClick={() => archiveMutation.mutate(exercise.id)}
                        >
                          Lưu trữ
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {exercise.lockedForInPlaceEdit && exercise.lockReason && (
                  <p className="admin-preview-fallback">{exercise.lockReason}</p>
                )}

                <div className="admin-skill-chips">
                  {exercise.skills.map((skill) => (
                    <span key={skill.skillId} className="admin-skill-chip">
                      Kỹ năng: {skill.skillCode} · {skill.skillName}
                    </span>
                  ))}
                  {exercise.lessons.map((lesson) => (
                    <span key={lesson.lessonId} className="admin-skill-chip">
                      Bài học: {lesson.topicName ? `${lesson.topicName} → ` : ""}
                      {lesson.lessonCode}
                    </span>
                  ))}
                </div>

                {isExpanded && activeVersion && (
                  <div className="admin-preview-drawer">
                    <div className="admin-error-card-head">
                      <div className="admin-tabs" role="tablist" aria-label="Lịch sử phiên bản">
                        {exercise.versions.map((ver) => (
                          <button
                            key={ver.id}
                            type="button"
                            role="tab"
                            aria-selected={ver.id === activeVersion.id}
                            className={`admin-tab ${ver.id === activeVersion.id ? "is-active" : ""}`}
                            onClick={() =>
                              setSelectedVersionByExercise((prev) => ({
                                ...prev,
                                [exercise.id]: ver.id,
                              }))
                            }
                          >
                            v{ver.versionNumber}
                            {ver.currentPublication
                              ? " · Hiện hành"
                              : ver.published
                                ? " · Đã xuất bản"
                                : " · Nháp"}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        className="admin-btn-approve"
                        disabled={validateMutation.isPending}
                        onClick={() =>
                          validateMutation.mutate({
                            exerciseId: exercise.id,
                            versionId: activeVersion.id,
                          })
                        }
                      >
                        Kiểm định phiên bản v{activeVersion.versionNumber}
                      </button>
                    </div>

                    <p className="admin-preview-text">
                      <strong>Trạng thái xuất bản (chỉ đọc):</strong>{" "}
                      {activeVersion.published
                        ? activeVersion.currentPublication
                          ? "Đang là phiên bản xuất bản hiện hành"
                          : "Đã xuất bản trước đó"
                        : "Chưa xuất bản"}{" "}
                      · Lượt làm: {activeVersion.attemptCount} · Bộ đề đánh giá tham chiếu:{" "}
                      {activeVersion.assessmentSetCount}
                    </p>

                    {validation && (
                      <div
                        className={
                          validation.valid
                            ? "admin-notice"
                            : "admin-notice admin-notice--error"
                        }
                        role="status"
                      >
                        {validation.valid ? (
                          <strong>Kết quả kiểm định: Hợp lệ.</strong>
                        ) : (
                          <div>
                            <strong>Kết quả kiểm định không hợp lệ:</strong>
                            <ul>
                              {validation.errors.map((err, i) => (
                                <li key={i}>{err}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    <div className="admin-exercise-split">
                      <div className="admin-preview-block">
                        <strong>Đề bài công khai (questionData — hiển thị cho học sinh)</strong>
                        {renderPublicQuestionSummary(activeVersion.questionData)}
                        <pre className="admin-code-pre">
                          {formatJson(activeVersion.questionData)}
                        </pre>
                      </div>

                      <div className="admin-preview-block admin-answer-box">
                        <strong>
                          Đáp án chấm điểm riêng (answerKey — chỉ Admin MFA thấy)
                        </strong>
                        <pre className="admin-code-pre">
                          {formatJson(activeVersion.answerKey)}
                        </pre>
                        <strong>Gợi ý phân tầng ({activeVersion.hints.length})</strong>
                        {activeVersion.hints.length === 0 ? (
                          <p className="admin-preview-text">Chưa có gợi ý cho phiên bản này.</p>
                        ) : (
                          <ol className="admin-material-preview">
                            {activeVersion.hints.map((hint) => (
                              <li key={hint.id}>
                                <strong>Cấp {hint.level}</strong> ({hint.hintType}): {hint.text}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </section>
    </AdminLayout>
  );
}
