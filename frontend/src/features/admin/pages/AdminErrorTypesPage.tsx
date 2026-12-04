import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { AdminLayout } from "../components/AdminLayout";
import { adminErrorApi } from "../api/adminErrorApi";
import type { AdminErrorType, AdminSkillOption } from "../../../types/admin";

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Thao tác chưa thành công.";

function SkillCheckboxPicker({
  skills,
  selectedIds,
  onToggle,
  searchPlaceholder = "Tìm kỹ năng theo mã hoặc tên…",
}: {
  skills: AdminSkillOption[];
  selectedIds: number[];
  onToggle: (skillId: number) => void;
  searchPlaceholder?: string;
}) {
  const [keyword, setKeyword] = useState("");
  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q) return skills;
    return skills.filter((skill) =>
      `${skill.code} ${skill.name} ${skill.topicName ?? ""}`.toLowerCase().includes(q),
    );
  }, [keyword, skills]);

  return (
    <div className="admin-skill-picker">
      <input
        type="search"
        aria-label="Tìm kỹ năng ánh xạ"
        placeholder={searchPlaceholder}
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
      />
      <div className="admin-skill-picker-grid">
        {filtered.map((skill) => {
          const checked = selectedIds.includes(skill.id);
          return (
            <label
              key={skill.id}
              className={`admin-skill-option ${checked ? "is-checked" : ""}`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(skill.id)}
              />
              <span>
                {skill.code} · {skill.name}
                {skill.topicName ? <small>{skill.topicName}</small> : null}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

function ErrorTypeCard({
  item,
  skills,
  busy,
  onSaveEdit,
  onSaveSkills,
  onDelete,
}: {
  item: AdminErrorType;
  skills: AdminSkillOption[];
  busy: boolean;
  onSaveEdit: (id: number, name: string, description: string) => void;
  onSaveSkills: (id: number, skillIds: number[]) => void;
  onDelete: (id: number) => void;
}) {
  const [editingInfo, setEditingInfo] = useState(false);
  const [editingSkills, setEditingSkills] = useState(false);
  const [name, setName] = useState(item.name);
  const [description, setDescription] = useState(item.description ?? "");
  const [skillIds, setSkillIds] = useState<number[]>(() => item.skills.map((s) => s.id));

  function openInfo() {
    setName(item.name);
    setDescription(item.description ?? "");
    setEditingInfo((open) => !open);
    setEditingSkills(false);
  }

  function openSkills() {
    setSkillIds(item.skills.map((s) => s.id));
    setEditingSkills((open) => !open);
    setEditingInfo(false);
  }

  function toggleSkill(skillId: number) {
    setSkillIds((current) =>
      current.includes(skillId)
        ? current.filter((id) => id !== skillId)
        : [...current, skillId],
    );
  }

  function submitEdit(event: FormEvent) {
    event.preventDefault();
    onSaveEdit(item.id, name, description);
    setEditingInfo(false);
  }

  function submitSkills() {
    onSaveSkills(item.id, skillIds);
    setEditingSkills(false);
  }

  return (
    <article className="admin-error-card">
      <div className="admin-error-card-head">
        <div className="admin-error-title">
          <div className="admin-skill-chips">
            <span className="admin-pill admin-pill--code">{item.code}</span>
            <span className="admin-pill admin-pill--neutral">
              {item.evidenceCount} bản ghi học sinh
            </span>
          </div>
          <h3>{item.name}</h3>
          <p>{item.description || "Chưa có mô tả chi tiết."}</p>
        </div>
        <div className="admin-inline-actions">
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={busy}
            onClick={openInfo}
          >
            {editingInfo ? "Đóng sửa" : "Sửa thông tin"}
          </button>
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={busy}
            onClick={openSkills}
          >
            {editingSkills ? "Đóng ánh xạ" : `Ánh xạ kỹ năng (${item.skills.length})`}
          </button>
          <button
            type="button"
            className="admin-btn-reject"
            disabled={busy || item.evidenceCount > 0}
            title={
              item.evidenceCount > 0
                ? "Không thể xóa loại lỗi đã có dữ liệu ghi nhận từ học sinh"
                : "Xóa loại lỗi này"
            }
            onClick={() => {
              if (window.confirm(`Xóa loại lỗi ${item.code}?`)) {
                onDelete(item.id);
              }
            }}
          >
            Xóa
          </button>
        </div>
      </div>

      <div className="admin-skill-chips" aria-label={`Kỹ năng ánh xạ cho ${item.code}`}>
        {item.skills.length ? (
          item.skills.map((skill) => (
            <span key={skill.id} className="admin-skill-chip">
              <strong>{skill.code}</strong> · {skill.name}
            </span>
          ))
        ) : (
          <small>Chưa ánh xạ kỹ năng nào.</small>
        )}
      </div>

      {editingInfo && (
        <form className="admin-form" onSubmit={submitEdit}>
          <label>
            Tên loại lỗi
            <input
              required
              maxLength={200}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label>
            Mô tả quan sát
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <div className="admin-inline-actions">
            <Button type="submit" disabled={busy}>
              Lưu thông tin
            </Button>
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={() => setEditingInfo(false)}
            >
              Hủy
            </button>
          </div>
        </form>
      )}

      {editingSkills && (
        <div className="admin-form">
          <SkillCheckboxPicker
            skills={skills}
            selectedIds={skillIds}
            onToggle={toggleSkill}
          />
          <div className="admin-inline-actions">
            <Button type="button" disabled={busy} onClick={submitSkills}>
              Lưu ánh xạ ({skillIds.length} kỹ năng)
            </Button>
            <button
              type="button"
              className="admin-btn-secondary"
              onClick={() => setEditingSkills(false)}
            >
              Hủy
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function AdminErrorTypesContent() {
  const cache = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [initialSkillIds, setInitialSkillIds] = useState<number[]>([]);
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const errorTypesQuery = useQuery({
    queryKey: ["admin", "error-types"],
    queryFn: adminErrorApi.list,
  });

  const skillsQuery = useQuery({
    queryKey: ["admin", "error-types", "skills"],
    queryFn: adminErrorApi.skills,
  });

  const mutate = useMutation({
    mutationFn: async (work: () => Promise<unknown>) => work(),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["admin", "error-types"] });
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

  function handleCreate(event: FormEvent) {
    event.preventDefault();
    runAction(async () => {
      await adminErrorApi.create({
        code: code.trim().toUpperCase(),
        name: name.trim(),
        description: description.trim() || undefined,
        skillIds: initialSkillIds,
      });
      setCode("");
      setName("");
      setDescription("");
      setInitialSkillIds([]);
    }, "Đã thêm loại lỗi mới vào danh mục.");
  }

  const filteredErrors = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = errorTypesQuery.data ?? [];
    if (!q) return list;
    return list.filter((item) =>
      `${item.code} ${item.name} ${item.description ?? ""} ${item.skills
        .map((s) => `${s.code} ${s.name}`)
        .join(" ")}`
        .toLowerCase()
        .includes(q),
    );
  }, [errorTypesQuery.data, filter]);

  return (
    <>
      <section className="admin-hero">
        <div>
          <h1>Quản lý danh mục lỗi và ánh xạ lỗi–kỹ năng</h1>
          <p>
            Định nghĩa các loại lỗi quan sát được từ bài làm của học sinh và gắn với từng kỹ năng
            tương ứng trong chương trình.
          </p>
        </div>
      </section>

      {notice && (
        <p
          role={noticeIsError ? "alert" : "status"}
          className={`admin-notice ${noticeIsError ? "admin-notice--error" : ""}`}
        >
          {notice}
        </p>
      )}

      <section className="admin-panel">
        <h2>Thêm loại lỗi mới</h2>
        <form className="admin-form" onSubmit={handleCreate}>
          <div className="admin-two-col">
            <label>
              Mã lỗi (in hoa, gạch dưới)
              <input
                required
                maxLength={40}
                placeholder="Ví dụ: COUNTING_SKIP_OBJECT"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <label>
              Tên loại lỗi
              <input
                required
                maxLength={200}
                placeholder="Ví dụ: Đếm sót đồ vật"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </label>
          </div>
          <label>
            Mô tả quan sát (không bắt buộc)
            <textarea
              maxLength={1000}
              placeholder="Mô tả biểu hiện quan sát được trong câu trả lời của học sinh…"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>
          <div>
            <strong>Ánh xạ kỹ năng ban đầu (đã chọn {initialSkillIds.length})</strong>
            {skillsQuery.data ? (
              <SkillCheckboxPicker
                skills={skillsQuery.data}
                selectedIds={initialSkillIds}
                onToggle={(skillId) =>
                  setInitialSkillIds((current) =>
                    current.includes(skillId)
                      ? current.filter((id) => id !== skillId)
                      : [...current, skillId],
                  )
                }
              />
            ) : (
              <p>Đang tải danh sách kỹ năng…</p>
            )}
          </div>
          <div>
            <Button type="submit" disabled={mutate.isPending}>
              Thêm loại lỗi
            </Button>
          </div>
        </form>
      </section>

      <section className="admin-panel">
        <div className="admin-filter-bar">
          <label>
            Tìm trong danh mục lỗi
            <input
              type="search"
              placeholder="Mã lỗi, tên lỗi hoặc kỹ năng…"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </label>
        </div>

        {errorTypesQuery.isLoading ? (
          <p>Đang tải danh mục lỗi…</p>
        ) : errorTypesQuery.error ? (
          <p role="alert" className="admin-notice admin-notice--error">
            {errorMessage(errorTypesQuery.error)}
          </p>
        ) : !filteredErrors.length ? (
          <p>Chưa có loại lỗi nào phù hợp.</p>
        ) : (
          <div className="admin-error-list">
            {filteredErrors.map((item) => (
              <ErrorTypeCard
                key={item.id}
                item={item}
                skills={skillsQuery.data ?? []}
                busy={mutate.isPending}
                onSaveEdit={(id, nextName, nextDesc) =>
                  runAction(
                    () =>
                      adminErrorApi.update(id, {
                        name: nextName,
                        description: nextDesc || undefined,
                      }),
                    `Đã cập nhật loại lỗi ${item.code}.`,
                  )
                }
                onSaveSkills={(id, nextSkillIds) =>
                  runAction(
                    () => adminErrorApi.replaceSkills(id, { skillIds: nextSkillIds }),
                    `Đã lưu ánh xạ kỹ năng cho ${item.code}.`,
                  )
                }
                onDelete={(id) =>
                  runAction(
                    () => adminErrorApi.remove(id),
                    `Đã xóa loại lỗi ${item.code}.`,
                  )
                }
              />
            ))}
          </div>
        )}
      </section>
    </>
  );
}

export function AdminErrorTypesPage() {
  return (
    <AdminLayout>
      <AdminErrorTypesContent />
    </AdminLayout>
  );
}
