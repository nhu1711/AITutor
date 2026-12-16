import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { AdminLayout } from "../components/AdminLayout";
import {
  CurriculumFilterControls,
  useCurriculumFilter,
} from "../components/CurriculumFilterBar";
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
}: {
  item: AdminErrorType;
  skills: AdminSkillOption[];
  busy: boolean;
  onSaveEdit: (id: number, name: string, description: string) => void;
  onSaveSkills: (id: number, skillIds: number[]) => void;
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
            {editingInfo ? "Đóng sửa" : "Sửa"}
          </button>
          <button
            type="button"
            className="admin-btn-secondary"
            disabled={busy}
            onClick={openSkills}
          >
            {editingSkills ? "Đóng ánh xạ" : `Ánh xạ kỹ năng (${item.skills.length})`}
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
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const curriculumFilter = useCurriculumFilter();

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

  const filteredErrors = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = errorTypesQuery.data ?? [];
    return list.filter((item) => {
      if (
        !curriculumFilter.matchesItem({
          skillIds: item.skills.map((s) => s.id),
          skillCodes: item.skills.map((s) => s.code),
        })
      ) {
        return false;
      }
      if (!q) return true;
      return `${item.code} ${item.name} ${item.description ?? ""} ${item.skills
        .map((s) => `${s.code} ${s.name}`)
        .join(" ")}`
        .toLowerCase()
        .includes(q);
    });
  }, [errorTypesQuery.data, filter, curriculumFilter]);

  return (
    <>
      <section className="admin-hero">
        <h1>Danh mục lỗi</h1>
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
          <CurriculumFilterControls filter={curriculumFilter} />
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
