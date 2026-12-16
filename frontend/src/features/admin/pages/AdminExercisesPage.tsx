import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type {
  AdminExercise,
  AdminExerciseVersion,
  ExerciseDifficulty,
  ExerciseStatus,
} from "../../../types/admin";
import { adminExerciseApi } from "../api/adminExerciseApi";
import { AdminLayout } from "../components/AdminLayout";
import {
  CurriculumFilterControls,
  useCurriculumFilter,
} from "../components/CurriculumFilterBar";

const INTERACTION_LABELS: Record<string, string> = {
  MULTIPLE_CHOICE: "Trắc nghiệm",
  TAP_TO_COUNT: "Chạm để đếm",
  DRAG_DROP: "Kéo thả",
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
  APPROVED: "Đã duyệt",
  ARCHIVED: "Lưu trữ",
};

const HINT_TYPE_LABELS: Record<string, string> = {
  TEXT: "Văn bản",
  AUDIO: "Âm thanh",
  VISUAL: "Hình ảnh",
  ACTION: "Thao tác",
  MULTIMODAL: "Đa phương tiện",
};

function statusPillClass(status: ExerciseStatus) {
  if (status === "APPROVED") return "admin-pill admin-pill--approved";
  if (status === "DRAFT") return "admin-pill admin-pill--pending";
  return "admin-pill admin-pill--neutral";
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Không thể tải dữ liệu bài tập.";
}

function formatJson(value: Record<string, unknown>) {
  return JSON.stringify(value, null, 2);
}

function renderPublicQuestionSummary(questionData: Record<string, unknown>) {
  const instruction =
    typeof questionData.instruction === "string"
      ? questionData.instruction
      : "(Chưa có hướng dẫn)";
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
          <strong>Đối tượng ({objects.length}):</strong>{" "}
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
          <strong>Lựa chọn:</strong>{" "}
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
          <strong>Dãy số:</strong> {orderingNumbers.join(", ")} (
          {String(questionData.orderDirection ?? "")})
        </p>
      )}
      {typeof questionData.targetCount === "number" && (
        <p className="admin-preview-text">
          <strong>Số lượng mục tiêu:</strong> {questionData.targetCount}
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
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [typeFilter, setTypeFilter] = useState<string>("ALL");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("ALL");
  const curriculumFilter = useCurriculumFilter();

  const [previewTargetId, setPreviewTargetId] = useState<number | null>(null);
  const [selectedVersionNo, setSelectedVersionNo] = useState<number | null>(null);

  const exercisesQuery = useQuery({
    queryKey: ["admin", "exercises"],
    queryFn: adminExerciseApi.list,
  });

  const allExercises = useMemo(() => exercisesQuery.data ?? [], [exercisesQuery.data]);

  const exercises = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    return allExercises.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (typeFilter !== "ALL" && item.interactionType !== typeFilter) return false;
      if (difficultyFilter !== "ALL" && item.difficulty !== difficultyFilter) return false;
      if (
        !curriculumFilter.matchesItem({
          skillIds: item.skills.map((s) => s.skillId),
          skillCodes: item.skills.map((s) => s.skillCode),
          lessonIds: item.lessons.map((l) => l.lessonId),
        })
      ) {
        return false;
      }
      if (!keyword) return true;
      const haystack = [
        item.code,
        item.title,
        ...item.skills.map((s) => `${s.skillCode} ${s.skillName}`),
        ...item.lessons.map((l) => `${l.lessonCode} ${l.lessonTitle}`),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(keyword);
    });
  }, [allExercises, statusFilter, typeFilter, difficultyFilter, search, curriculumFilter]);

  const counts = useMemo(() => {
    const approved = allExercises.filter((e) => e.status === "APPROVED").length;
    const draft = allExercises.filter((e) => e.status === "DRAFT").length;
    const archived = allExercises.filter((e) => e.status === "ARCHIVED").length;
    return { total: allExercises.length, approved, draft, archived };
  }, [allExercises]);

  const previewTarget: AdminExercise | null = useMemo(
    () => allExercises.find((e) => e.id === previewTargetId) ?? null,
    [allExercises, previewTargetId],
  );

  const activePreviewVersion: AdminExerciseVersion | null = useMemo(() => {
    const list = previewTarget?.versions ?? [];
    if (!list.length) return null;
    if (selectedVersionNo !== null) {
      const matched = list.find((v) => v.versionNumber === selectedVersionNo);
      if (matched) return matched;
    }
    return list[0];
  }, [previewTarget, selectedVersionNo]);

  function openPreview(item: AdminExercise) {
    setPreviewTargetId(item.id);
    setSelectedVersionNo(null);
  }

  return (
    <AdminLayout>
      <div className="admin-hero">
        <h1>Ngân hàng bài tập</h1>
        <span className="admin-pill admin-pill--neutral">Chỉ xem</span>
      </div>

      <section className="admin-kpi-grid" aria-label="Tóm tắt ngân hàng bài tập">
        <div className="admin-kpi-card">
          <span>Tổng bài tập</span>
          <strong>{counts.total}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Đã duyệt</span>
          <strong>{counts.approved}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Bản nháp</span>
          <strong>{counts.draft}</strong>
        </div>
        <div className="admin-kpi-card">
          <span>Lưu trữ</span>
          <strong>{counts.archived}</strong>
        </div>
      </section>

      <div className={`admin-split-view ${previewTarget ? "" : "is-single"}`}>
        <section className="admin-split-main admin-table-card">
          <div className="admin-filter-bar">
            <label>
              Tìm kiếm
              <input
                type="search"
                placeholder="Mã, tiêu đề, kỹ năng…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <CurriculumFilterControls filter={curriculumFilter} />
            <label style={{ flex: "0 1 140px" }}>
              Trạng thái
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="ALL">Tất cả</option>
                <option value="APPROVED">Đã duyệt</option>
                <option value="DRAFT">Bản nháp</option>
                <option value="ARCHIVED">Lưu trữ</option>
              </select>
            </label>
            <label style={{ flex: "0 1 155px" }}>
              Dạng tương tác
              <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="ALL">Tất cả dạng</option>
                {Object.entries(INTERACTION_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label style={{ flex: "0 1 130px" }}>
              Độ khó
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

          {exercisesQuery.isLoading ? (
            <p className="admin-muted" style={{ padding: "1rem" }}>
              Đang tải danh sách bài tập…
            </p>
          ) : exercisesQuery.isError ? (
            <p className="admin-notice admin-notice--error" role="alert">
              {errorMessage(exercisesQuery.error)}
            </p>
          ) : exercises.length === 0 ? (
            <p className="admin-muted" style={{ padding: "1rem" }}>
              Không có bài tập phù hợp.
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Tiêu đề</th>
                    <th>Kỹ năng</th>
                    <th>Dạng / Độ khó</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {exercises.map((item) => {
                    const isSelected = previewTarget?.id === item.id;
                    return (
                      <tr key={item.id} className={isSelected ? "is-selected" : ""}>
                        <td>
                          <span className="admin-pill admin-pill--code">{item.code}</span>
                        </td>
                        <td>
                          <strong>{item.title}</strong>
                          <div className="admin-muted">
                            v{item.latestVersionNumber} · {item.totalAttempts} lượt
                          </div>
                        </td>
                        <td>
                          {item.skills.length > 0
                            ? item.skills.map((s) => s.skillCode).join(", ")
                            : "—"}
                        </td>
                        <td>
                          <div>{INTERACTION_LABELS[item.interactionType] ?? item.interactionType}</div>
                          <div className="admin-muted">{DIFFICULTY_LABELS[item.difficulty]}</div>
                        </td>
                        <td>
                          <span className={statusPillClass(item.status)}>
                            {STATUS_LABELS[item.status]}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={isSelected ? "admin-btn-primary" : "admin-btn-secondary"}
                            onClick={() => openPreview(item)}
                          >
                            Xem chi tiết &amp; Phiên bản
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {previewTarget && (
          <aside
            className="admin-split-detail"
            aria-label="Xem trước và lịch sử phiên bản bài tập"
          >
            <div className="admin-split-detail-head">
              <div>
                <span className="admin-pill admin-pill--code">{previewTarget.code}</span>
                <h2 style={{ marginTop: "0.35rem" }}>{previewTarget.title}</h2>
              </div>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => setPreviewTargetId(null)}
              >
                Đóng
              </button>
            </div>

            {previewTarget.versions.length > 0 && (
              <div className="admin-skill-chips">
                {previewTarget.versions.map((ver) => {
                  const isSelected = activePreviewVersion?.versionNumber === ver.versionNumber;
                  return (
                    <button
                      key={ver.id}
                      type="button"
                      className={isSelected ? "admin-btn-primary" : "admin-btn-secondary"}
                      onClick={() => setSelectedVersionNo(ver.versionNumber)}
                    >
                      v{ver.versionNumber}
                      {ver.currentPublication
                        ? " · Đang phát hành"
                        : ver.published
                          ? " · Đã phát hành"
                          : " · Bản nháp"}
                    </button>
                  );
                })}
              </div>
            )}

            {activePreviewVersion ? (
              <>
                <div className="admin-panel-sub">
                  <h3>Nội dung câu hỏi (questionData — công khai)</h3>
                  {renderPublicQuestionSummary(activePreviewVersion.questionData)}
                  <pre className="admin-json-pre">
                    {formatJson(activePreviewVersion.questionData)}
                  </pre>
                </div>

                <div className="admin-panel-sub">
                  <h3>Đáp án chấm điểm (answerKey — riêng tư)</h3>
                  <pre className="admin-json-pre">
                    {formatJson(activePreviewVersion.answerKey)}
                  </pre>
                </div>

                <div className="admin-panel-sub">
                  <h3>Gợi ý từng bậc ({activePreviewVersion.hints.length})</h3>
                  {activePreviewVersion.hints.length === 0 ? (
                    <p className="admin-muted">Chưa có gợi ý.</p>
                  ) : (
                    <ul className="admin-hint-preview-list">
                      {activePreviewVersion.hints.map((hint) => (
                        <li key={hint.id}>
                          <strong>
                            Bậc {hint.level} ({HINT_TYPE_LABELS[hint.hintType] ?? hint.hintType}):
                          </strong>{" "}
                          {hint.text}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            ) : (
              <p className="admin-muted">Bài tập này chưa có phiên bản nội dung.</p>
            )}
          </aside>
        )}
      </div>
    </AdminLayout>
  );
}
