import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAssessmentApi, type AdminAssessmentSet } from "../api/adminAssessmentApi";
import { CurriculumFilterControls, useCurriculumFilter } from "./CurriculumFilterBar";

function statusPillClass(status: string) {
  if (status === "PUBLISHED") return "admin-pill admin-pill--approved";
  if (status === "DRAFT") return "admin-pill admin-pill--pending";
  return "admin-pill admin-pill--neutral";
}

function statusLabel(status: string) {
  if (status === "DRAFT") return "Bản nháp";
  if (status === "PUBLISHED") return "Đã công bố";
  return "Ngừng sử dụng";
}

export function AdminAssessmentSets() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<AdminAssessmentSet | null>(null);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const curriculumFilter = useCurriculumFilter();

  const sets = useQuery({
    queryKey: ["admin-assessment-sets"],
    queryFn: adminAssessmentApi.list,
  });

  const questions = useQuery({
    queryKey: ["admin-set-questions", editing?.id],
    queryFn: () => {
      if (!editing) throw new Error("Chưa chọn bộ đề.");
      return adminAssessmentApi.questions(editing.id);
    },
    enabled: editing !== null,
  });

  const action = useMutation({
    mutationFn: async (work: () => Promise<unknown>) => work(),
    onSuccess: async () => {
      setNoticeIsError(false);
      setNotice("Đã lưu thay đổi.");
      await client.invalidateQueries({ queryKey: ["admin-assessment-sets"] });
      await client.invalidateQueries({ queryKey: ["admin-set-questions"] });
    },
    onError: (error) => {
      setNoticeIsError(true);
      setNotice(error instanceof Error ? error.message : "Không lưu được thay đổi.");
    },
  });

  function run(work: () => Promise<unknown>) {
    setNotice("");
    setNoticeIsError(false);
    action.mutate(work);
  }

  function move(index: number, direction: number) {
    if (!editing || !questions.data) return;
    const ids = questions.data.map((q) => q.exercise_version_id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(() => adminAssessmentApi.reorder(editing.id, ids));
  }

  const allSets = useMemo(() => sets.data ?? [], [sets.data]);

  const filteredSets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSets.filter((s) => {
      if (statusFilter !== "ALL" && s.status !== statusFilter) return false;
      if (!curriculumFilter.matchesItem({ skillCodes: [s.skill_code] })) return false;
      if (!q) return true;
      return `${s.skill_code} ${s.skill_name} ${s.set_code}`.toLowerCase().includes(q);
    });
  }, [allSets, search, statusFilter, curriculumFilter]);

  return (
    <>
      <section className="admin-hero">
        <h1 id="admin-sets-title">Bộ đề đánh giá</h1>
      </section>

      {notice && (
        <p
          role={noticeIsError ? "alert" : "status"}
          className={`admin-notice ${noticeIsError ? "admin-notice--error" : ""}`}
        >
          {notice}
        </p>
      )}

      <div className={`admin-split-view ${editing ? "" : "is-single"}`}>
        <section
          className="admin-split-main admin-table-card"
          aria-labelledby="admin-sets-title"
        >
          <div className="admin-filter-bar">
            <label>
              Tìm kỹ năng / bộ đề
              <input
                type="search"
                placeholder="NUM-01, Đọc số, Bộ A…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <CurriculumFilterControls filter={curriculumFilter} />
            <label style={{ flex: "0 1 155px" }}>
              Trạng thái
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="ALL">Tất cả</option>
                <option value="PUBLISHED">Đã công bố</option>
                <option value="DRAFT">Bản nháp</option>
                <option value="ARCHIVED">Ngừng sử dụng</option>
              </select>
            </label>
          </div>

          {sets.isLoading ? (
            <p className="admin-muted" style={{ padding: "1rem" }}>
              Đang tải bộ đề…
            </p>
          ) : sets.isError ? (
            <p className="admin-notice admin-notice--error" role="alert">
              Không tải được bộ đề. Kiểm tra kết nối backend và migration.
            </p>
          ) : filteredSets.length === 0 ? (
            <p className="admin-muted" style={{ padding: "1rem" }}>
              Chưa có bộ đề phù hợp.
            </p>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kỹ năng</th>
                    <th>Bộ / Phiên bản</th>
                    <th>Số câu</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSets.map((set) => {
                    const isSelected = editing?.id === set.id;
                    return (
                      <tr key={set.id} className={isSelected ? "is-selected" : ""}>
                        <td>
                          <div>
                            <span className="admin-pill admin-pill--code">{set.skill_code}</span>{" "}
                            <strong>{set.skill_name}</strong>
                          </div>
                        </td>
                        <td>
                          Bộ {set.set_code} · v{set.version_number}
                        </td>
                        <td>{set.question_count}</td>
                        <td>
                          <div className="admin-skill-chips">
                            <span className={statusPillClass(set.status)}>
                              {statusLabel(set.status)}
                            </span>
                            {set.selected && (
                              <span className="admin-pill admin-pill--code">Đang dùng</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div className="admin-inline-actions">
                            <button
                              type="button"
                              className={isSelected ? "admin-btn-primary" : "admin-btn-secondary"}
                              onClick={() => setEditing(set)}
                            >
                              Xem câu hỏi
                            </button>
                            {set.status === "PUBLISHED" && (
                              <button
                                type="button"
                                className="admin-btn-secondary"
                                disabled={action.isPending}
                                onClick={() => run(() => adminAssessmentApi.clone(set.id))}
                              >
                                Tạo bản nháp
                              </button>
                            )}
                            {set.status === "PUBLISHED" && !set.selected && (
                              <button
                                type="button"
                                className="admin-btn-primary"
                                disabled={action.isPending}
                                onClick={() => run(() => adminAssessmentApi.select(set.id))}
                              >
                                Chọn bộ này
                              </button>
                            )}
                            {set.status === "DRAFT" && (
                              <button
                                type="button"
                                className="admin-btn-approve"
                                disabled={action.isPending}
                                onClick={() =>
                                  run(async () => {
                                    await adminAssessmentApi.publish(set.id);
                                    setEditing(null);
                                  })
                                }
                              >
                                Công bố
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {editing && (
          <aside
            className="admin-split-detail"
            aria-label={`Câu hỏi bộ ${editing.set_code}`}
          >
            <div className="admin-split-detail-head">
              <div>
                <div className="admin-skill-chips">
                  <span className="admin-pill admin-pill--code">{editing.skill_code}</span>
                  <span className={statusPillClass(editing.status)}>
                    {statusLabel(editing.status)}
                  </span>
                </div>
                <h2 style={{ marginTop: "0.35rem" }}>
                  Bộ {editing.set_code} · v{editing.version_number} ({editing.skill_name})
                </h2>
              </div>
              <button
                type="button"
                className="admin-btn-secondary"
                onClick={() => setEditing(null)}
              >
                Đóng
              </button>
            </div>

            {questions.isLoading ? (
              <p className="admin-muted">Đang tải câu hỏi…</p>
            ) : questions.isError ? (
              <p className="admin-notice admin-notice--error" role="alert">
                Không tải được câu hỏi.
              </p>
            ) : (
              <ol className="admin-question-list">
                {questions.data?.map((q, i) => (
                  <li key={q.exercise_version_id} className="admin-question-item">
                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                      <span className="admin-question-index">{i + 1}</span>
                      <span>
                        <strong>{q.title}</strong>{" "}
                        <span className="admin-muted">
                          {q.displayed_number !== null ? `— ${q.displayed_number}` : `(${q.code})`}
                        </span>
                      </span>
                    </div>
                    {editing.status === "DRAFT" && (
                      <span className="admin-inline-actions">
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          aria-label={`Chuyển câu ${i + 1} lên`}
                          disabled={i === 0 || action.isPending}
                          onClick={() => move(i, -1)}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          aria-label={`Chuyển câu ${i + 1} xuống`}
                          disabled={i === questions.data.length - 1 || action.isPending}
                          onClick={() => move(i, 1)}
                        >
                          ↓
                        </button>
                      </span>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </aside>
        )}
      </div>
    </>
  );
}
