import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import { INTERACTIVE_LESSON_CATALOG } from "../../learning/data/interactiveLessons";
import { AdminLayout } from "../components/AdminLayout";
import {
  CurriculumFilterControls,
  useCurriculumFilter,
} from "../components/CurriculumFilterBar";
import {
  adminMaterialApi,
  type AdminMaterialComponentInput,
  type AdminMaterialLessonOrderInput,
} from "../api/adminMaterialApi";
import type {
  AdminMaterial,
  AdminMaterialComponent,
  MaterialComponentType,
  MaterialStatus,
  MaterialType,
} from "../../../types/admin";

type ComponentDraft = {
  key: string;
  componentType: MaterialComponentType;
  text: string;
  storageUrl: string;
  mimeType: string;
  altText: string;
  transcript: string;
  rightsNote: string;
};

const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : "Thao tác chưa thành công.";

const MATERIAL_TYPE_LABEL: Record<MaterialType, string> = {
  TEXT: "Văn bản",
  IMAGE: "Hình ảnh",
  VIDEO: "Video",
  AUDIO: "Âm thanh",
  MULTIMEDIA: "Đa phương tiện",
  INTERACTIVE: "Tương tác",
  LINK: "Liên kết",
};

const MATERIAL_STATUS_LABEL: Record<MaterialStatus, string> = {
  DRAFT: "Bản nháp",
  APPROVED: "Đã phê duyệt",
  ARCHIVED: "Lưu trữ",
};

const MATERIAL_ORIGIN_LABEL: Record<"EDITORIAL" | "AI", string> = {
  EDITORIAL: "Biên tập",
  AI: "Hỗ trợ AI",
};

const COMPONENT_TYPE_LABEL: Record<MaterialComponentType, string> = {
  TEXT: "Đoạn văn bản",
  TTS: "Đọc thành tiếng (TTS)",
  IMAGE: "Hình ảnh",
  VIDEO: "Video",
  AUDIO: "Âm thanh",
  INTERACTIVE: "Tương tác",
  EMBED: "Nhúng liên kết",
};

function materialStatusPill(status: MaterialStatus) {
  if (status === "APPROVED") return "admin-pill admin-pill--approved";
  if (status === "DRAFT") return "admin-pill admin-pill--pending";
  return "admin-pill admin-pill--neutral";
}

function toggleId(list: number[], id: number): number[] {
  return list.includes(id) ? list.filter((item) => item !== id) : [...list, id];
}

function isSafePreviewUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  const lower = trimmed.toLowerCase();
  return lower.startsWith("https://") || lower.startsWith("http://") || trimmed.startsWith("/");
}

function formatDateTime(iso: string | null | undefined) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

let draftCounter = 1;
function createDraft(componentType: MaterialComponentType = "TEXT"): ComponentDraft {
  draftCounter += 1;
  return {
    key: `comp-${draftCounter}`,
    componentType,
    text: "",
    storageUrl: "",
    mimeType: "",
    altText: "",
    transcript: "",
    rightsNote: "",
  };
}

function toComponentInput(draft: ComponentDraft): AdminMaterialComponentInput {
  return {
    componentType: draft.componentType,
    text: draft.text.trim() || undefined,
    storageUrl: draft.storageUrl.trim() || undefined,
    mimeType: draft.mimeType.trim() || undefined,
    altText: draft.altText.trim() || undefined,
    transcript: draft.transcript.trim() || undefined,
    rightsNote: draft.rightsNote.trim() || undefined,
  };
}

function isMediaType(type: MaterialComponentType) {
  return type !== "TEXT" && type !== "TTS";
}

function MaterialComponentPreview({ comp }: { comp: AdminMaterialComponent }) {
  const [mediaFailed, setMediaFailed] = useState(false);
  const safeUrl = isSafePreviewUrl(comp.storageUrl) ? comp.storageUrl : null;

  return (
    <div className="admin-preview-block">
      <div className="admin-skill-chips">
        <span className="admin-pill admin-pill--code">
          #{comp.orderIndex} · {COMPONENT_TYPE_LABEL[comp.componentType]}
        </span>
        {comp.mimeType && <span className="admin-pill admin-pill--neutral">{comp.mimeType}</span>}
        {comp.durationSeconds != null && (
          <span className="admin-pill admin-pill--neutral">{comp.durationSeconds} giây</span>
        )}
      </div>

      {comp.text && <p className="admin-preview-text">{comp.text}</p>}

      {comp.componentType === "IMAGE" && (
        <>
          {safeUrl && !mediaFailed ? (
            <img
              className="admin-preview-image"
              src={safeUrl}
              alt={comp.altText || "Hình ảnh học liệu"}
              onError={() => setMediaFailed(true)}
            />
          ) : (
            <div className="admin-preview-fallback" role="alert">
              Không thể tải hình ảnh ({comp.storageUrl || "thiếu đường dẫn"}).
              {comp.altText ? ` Mô tả thay thế: ${comp.altText}` : ""}
            </div>
          )}
        </>
      )}

      {comp.componentType === "VIDEO" && (
        <>
          {safeUrl && !mediaFailed ? (
            <video
              className="admin-preview-media"
              controls
              src={safeUrl}
              onError={() => setMediaFailed(true)}
            />
          ) : (
            <div className="admin-preview-fallback" role="alert">
              Không thể phát video ({comp.storageUrl || "thiếu đường dẫn"}).
            </div>
          )}
        </>
      )}

      {comp.componentType === "AUDIO" && (
        <>
          {safeUrl && !mediaFailed ? (
            <audio
              className="admin-preview-media"
              controls
              src={safeUrl}
              onError={() => setMediaFailed(true)}
            />
          ) : (
            <div className="admin-preview-fallback" role="alert">
              Không thể phát âm thanh ({comp.storageUrl || "thiếu đường dẫn"}).
            </div>
          )}
        </>
      )}

      {(comp.componentType === "EMBED" || comp.componentType === "INTERACTIVE") && (
        <>
          {safeUrl ? (
            <a href={safeUrl} target="_blank" rel="noopener noreferrer">
              Mở tài nguyên liên kết: {safeUrl}
            </a>
          ) : (
            <div className="admin-preview-fallback" role="alert">
              Đường dẫn tài nguyên không hợp lệ hoặc bị chặn vì lý do an toàn.
            </div>
          )}
        </>
      )}

      {comp.transcript && (
        <small>
          <strong>Phụ đề / Bản ghi lời nói:</strong> {comp.transcript}
        </small>
      )}
      {comp.rightsNote && (
        <small>
          <strong>Nguồn / Bản quyền:</strong> {comp.rightsNote}
        </small>
      )}
    </div>
  );
}

function AdminMaterialsContent() {
  const cache = useQueryClient();

  const [editingMaterial, setEditingMaterial] = useState<AdminMaterial | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [previewId, setPreviewId] = useState<number | null>(null);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [materialType, setMaterialType] = useState<MaterialType>("TEXT");
  const [status, setStatus] = useState<MaterialStatus>("DRAFT");
  const [description, setDescription] = useState("");
  const [components, setComponents] = useState<ComponentDraft[]>(() => [createDraft("TEXT")]);
  const [lessonOrders, setLessonOrders] = useState<Record<number, number>>({});
  const [skillIds, setSkillIds] = useState<number[]>([]);
  const [lessonSearch, setLessonSearch] = useState("");
  const [skillSearch, setSkillSearch] = useState("");

  const [filterSearch, setFilterSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [filterType, setFilterType] = useState<string>("ALL");
  const curriculumFilter = useCurriculumFilter();
  const formScopeFilter = useCurriculumFilter();

  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);

  const materialsQuery = useQuery({
    queryKey: ["admin", "materials"],
    queryFn: adminMaterialApi.list,
  });

  const refsQuery = useQuery({
    queryKey: ["admin", "materials", "references"],
    queryFn: adminMaterialApi.references,
  });

  const mutate = useMutation({
    mutationFn: async (work: () => Promise<unknown>) => work(),
    onSuccess: async () => {
      await cache.invalidateQueries({ queryKey: ["admin", "materials"] });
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

  function resetForm() {
    setEditingMaterial(null);
    setShowForm(false);
    setCode("");
    setTitle("");
    setMaterialType("TEXT");
    setStatus("DRAFT");
    setDescription("");
    setComponents([createDraft("TEXT")]);
    setLessonOrders({});
    setSkillIds([]);
  }

  function startEdit(material: AdminMaterial) {
    setEditingMaterial(material);
    setShowForm(true);
    setCode(material.code);
    setTitle(material.title);
    setMaterialType(material.materialType);
    setStatus(material.status);
    setDescription(material.description ?? "");
    setComponents(
      material.components.length
        ? material.components.map((comp) => ({
            key: `existing-${comp.id}`,
            componentType: comp.componentType,
            text: comp.text ?? "",
            storageUrl: comp.storageUrl ?? "",
            mimeType: comp.mimeType ?? "",
            altText: comp.altText ?? "",
            transcript: comp.transcript ?? "",
            rightsNote: comp.rightsNote ?? "",
          }))
        : [createDraft("TEXT")],
    );
    const nextOrders: Record<number, number> = {};
    material.lessons.forEach((lesson, idx) => {
      nextOrders[lesson.id] = lesson.orderIndex ?? idx + 1;
    });
    setLessonOrders(nextOrders);
    setSkillIds(material.skills.map((s) => s.id));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function toggleLesson(lessonId: number) {
    setLessonOrders((current) => {
      if (lessonId in current) {
        const copy = { ...current };
        delete copy[lessonId];
        return copy;
      }
      return { ...current, [lessonId]: 1 };
    });
  }

  function setLessonOrder(lessonId: number, orderValue: string) {
    const parsed = Math.max(0, Number(orderValue) || 0);
    setLessonOrders((current) => ({ ...current, [lessonId]: parsed }));
  }

  function updateComponent(key: string, patch: Partial<ComponentDraft>) {
    setComponents((current) =>
      current.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  function moveComponent(index: number, delta: -1 | 1) {
    setComponents((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const copy = [...current];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  function removeComponent(key: string) {
    setComponents((current) => current.filter((item) => item.key !== key));
  }

  const componentsLocked = Boolean(
    editingMaterial &&
      editingMaterial.status === "APPROVED" &&
      editingMaterial.referencedCount > 0,
  );
  const draftLocked = Boolean(editingMaterial && editingMaterial.referencedCount > 0);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const mappedComponents = components.map(toComponentInput);
    const mappedLessonOrders: AdminMaterialLessonOrderInput[] = Object.entries(lessonOrders).map(
      ([idStr, orderIndex]) => ({ lessonId: Number(idStr), orderIndex }),
    );
    const selectedLessonIds = mappedLessonOrders.map((item) => item.lessonId);

    if (editingMaterial) {
      runAction(async () => {
        await adminMaterialApi.update(editingMaterial.id, {
          title: title.trim(),
          materialType,
          description: description.trim() || undefined,
          status,
          components: componentsLocked ? undefined : mappedComponents,
          lessonIds: selectedLessonIds,
          lessonOrders: mappedLessonOrders,
          skillIds,
        });
        resetForm();
      }, `Đã cập nhật học liệu ${editingMaterial.code}.`);
    } else {
      runAction(async () => {
        await adminMaterialApi.create({
          code: code.trim().toUpperCase(),
          title: title.trim(),
          materialType,
          description: description.trim() || undefined,
          status,
          components: mappedComponents,
          lessonIds: selectedLessonIds,
          lessonOrders: mappedLessonOrders,
          skillIds,
        });
        resetForm();
      }, "Đã tạo học liệu mới.");
    }
  }

  const materials = useMemo(() => materialsQuery.data ?? [], [materialsQuery.data]);
  const counts = useMemo(
    () => ({
      total: materials.length,
      approved: materials.filter((m) => m.status === "APPROVED").length,
      draft: materials.filter((m) => m.status === "DRAFT").length,
      archived: materials.filter((m) => m.status === "ARCHIVED").length,
    }),
    [materials],
  );

  const filteredMaterials = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    return materials.filter((item) => {
      if (filterStatus !== "ALL" && item.status !== filterStatus) return false;
      if (filterType !== "ALL" && item.materialType !== filterType) return false;
      if (
        !curriculumFilter.matchesItem({
          skillIds: item.skills.map((s) => s.id),
          skillCodes: item.skills.map((s) => s.code),
          lessonIds: item.lessons.map((l) => l.id),
        })
      ) {
        return false;
      }
      if (
        q &&
        !`${item.code} ${item.title} ${item.description ?? ""} ${item.lessons
          .map((l) => `${l.code} ${l.title} ${l.topicName ?? ""}`)
          .join(" ")} ${item.skills.map((s) => `${s.code} ${s.name}`).join(" ")}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [materials, filterSearch, filterStatus, filterType, curriculumFilter]);

  const filteredLessons = useMemo(() => {
    const list = refsQuery.data?.lessons ?? [];
    const q = lessonSearch.trim().toLowerCase();
    return list.filter((l) => {
      if (!(l.id in lessonOrders) && !formScopeFilter.matchesItem({ lessonIds: [l.id] })) {
        return false;
      }
      if (!q) return true;
      return `${l.code} ${l.title} ${l.topicName ?? ""}`.toLowerCase().includes(q);
    });
  }, [refsQuery.data?.lessons, lessonSearch, lessonOrders, formScopeFilter]);

  const filteredSkills = useMemo(() => {
    const list = refsQuery.data?.skills ?? [];
    const q = skillSearch.trim().toLowerCase();
    return list.filter((s) => {
      if (
        !skillIds.includes(s.id) &&
        !formScopeFilter.matchesItem({ skillIds: [s.id], skillCodes: [s.code] })
      ) {
        return false;
      }
      if (!q) return true;
      return `${s.code} ${s.name}`.toLowerCase().includes(q);
    });
  }, [refsQuery.data?.skills, skillSearch, skillIds, formScopeFilter]);

  const selectedLessonCount = Object.keys(lessonOrders).length;

  return (
    <>
      <section className="admin-hero">
        <h1>Học liệu</h1>
        <button
          type="button"
          className={showForm || editingMaterial ? "admin-btn-secondary" : "admin-btn-primary"}
          onClick={() => {
            if (showForm || editingMaterial) {
              resetForm();
            } else {
              setShowForm(true);
            }
          }}
        >
          {showForm || editingMaterial ? "Đóng biểu mẫu" : "+ Tạo học liệu"}
        </button>
      </section>

      <section className="admin-kpi-grid" aria-label="Thống kê học liệu">
        <div className="admin-kpi">
          <strong>{counts.total}</strong>
          <span>Tổng học liệu</span>
        </div>
        <div className="admin-kpi">
          <strong>{counts.approved}</strong>
          <span>Đã phê duyệt</span>
        </div>
        <div className="admin-kpi admin-kpi--highlight">
          <strong>{counts.draft}</strong>
          <span>Bản nháp chờ duyệt</span>
        </div>
        <div className="admin-kpi">
          <strong>{counts.archived}</strong>
          <span>Đã lưu trữ</span>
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

      {(showForm || editingMaterial) && (
      <section className="admin-panel">
        <div className="admin-error-card-head">
          <h2>
            {editingMaterial
              ? `Chỉnh sửa học liệu ${editingMaterial.code} (v${editingMaterial.version})`
              : "Tạo học liệu mới"}
          </h2>
          <button type="button" className="admin-btn-secondary" onClick={resetForm}>
            {editingMaterial ? "Hủy chỉnh sửa" : "Đóng"}
          </button>
        </div>

        {componentsLocked && (
          <p className="admin-notice" role="status">
            Học liệu này đã được phê duyệt và đang được tham chiếu trong{" "}
            {editingMaterial?.referencedCount} bài giao/gợi ý học tập. Thành phần nội dung được
            khóa để bảo toàn bằng chứng học tập lịch sử — bạn vẫn có thể cập nhật mô tả, thứ tự bài
            học, hoặc lưu trữ bản này rồi tạo học liệu mới.
          </p>
        )}

        <form className="admin-form" onSubmit={handleSubmit}>
          <div className="admin-two-col">
            <label>
              Mã học liệu
              <input
                required
                disabled={Boolean(editingMaterial)}
                maxLength={50}
                placeholder="Ví dụ: MAT_SHAPES_INTRO_01"
                value={code}
                onChange={(event) => setCode(event.target.value)}
              />
            </label>
            <label>
              Tiêu đề học liệu
              <input
                required
                maxLength={200}
                placeholder="Ví dụ: Giới thiệu hình vuông và hình tròn"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
          </div>

          <div className="admin-two-col">
            <label>
              Loại học liệu
              <select
                value={materialType}
                onChange={(event) => setMaterialType(event.target.value as MaterialType)}
              >
                {(Object.keys(MATERIAL_TYPE_LABEL) as MaterialType[]).map((type) => (
                  <option key={type} value={type}>
                    {MATERIAL_TYPE_LABEL[type]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Trạng thái
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as MaterialStatus)}
              >
                <option value="DRAFT" disabled={draftLocked}>
                  Bản nháp{draftLocked ? " (đang được giao bài)" : ""}
                </option>
                <option value="APPROVED">Đã phê duyệt</option>
                <option value="ARCHIVED">Lưu trữ</option>
              </select>
            </label>
          </div>

          <label>
            Mô tả ngắn (không bắt buộc)
            <textarea
              maxLength={1000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
            />
          </label>

          <div className="admin-component-list">
            <div className="admin-error-card-head">
              <strong>Thành phần nội dung ({components.length})</strong>
              {!componentsLocked && (
                <div className="admin-inline-actions">
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    onClick={() => setComponents((cur) => [...cur, createDraft("TEXT")])}
                  >
                    + Thêm văn bản
                  </button>
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    onClick={() => setComponents((cur) => [...cur, createDraft("TTS")])}
                  >
                    + Thêm đọc TTS
                  </button>
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    onClick={() => setComponents((cur) => [...cur, createDraft("IMAGE")])}
                  >
                    + Thêm hình/video
                  </button>
                  <button
                    type="button"
                    className="admin-btn-secondary"
                    onClick={() =>
                      setComponents((cur) => [
                        ...cur,
                        {
                          ...createDraft("INTERACTIVE"),
                          storageUrl: INTERACTIVE_LESSON_CATALOG[0]?.key ?? "/interactive/num-01",
                        },
                      ])
                    }
                  >
                    + Bài giảng tương tác
                  </button>
                </div>
              )}
            </div>

            {components.map((comp, index) => (
              <div key={comp.key} className="admin-component-item">
                <div className="admin-error-card-head">
                  <label>
                    Thành phần #{index + 1} · Loại
                    <select
                      disabled={componentsLocked}
                      value={comp.componentType}
                      onChange={(event) =>
                        updateComponent(comp.key, {
                          componentType: event.target.value as MaterialComponentType,
                        })
                      }
                    >
                      {(Object.keys(COMPONENT_TYPE_LABEL) as MaterialComponentType[]).map((t) => (
                        <option key={t} value={t}>
                          {COMPONENT_TYPE_LABEL[t]}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!componentsLocked && (
                    <div className="admin-inline-actions">
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={index === 0}
                        onClick={() => moveComponent(index, -1)}
                      >
                        Lên
                      </button>
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={index === components.length - 1}
                        onClick={() => moveComponent(index, 1)}
                      >
                        Xuống
                      </button>
                      <button
                        type="button"
                        className="admin-btn-reject"
                        disabled={components.length === 1}
                        onClick={() => removeComponent(comp.key)}
                      >
                        Xóa
                      </button>
                    </div>
                  )}
                </div>

                {!isMediaType(comp.componentType) ? (
                  <label>
                    {comp.componentType === "TTS"
                      ? "Nội dung đọc thành tiếng (TTS)"
                      : "Nội dung văn bản hiển thị"}
                    <textarea
                      required={!componentsLocked}
                      disabled={componentsLocked}
                      maxLength={4000}
                      placeholder="Nhập nội dung bài giảng ngắn gọn, dễ hiểu cho học sinh…"
                      value={comp.text}
                      onChange={(event) =>
                        updateComponent(comp.key, { text: event.target.value })
                      }
                    />
                  </label>
                ) : (
                  <>
                    {comp.componentType === "INTERACTIVE" && (
                      <label>
                        Chọn bài giảng tương tác có sẵn
                        <select
                          disabled={componentsLocked}
                          value={
                            INTERACTIVE_LESSON_CATALOG.some((item) => item.key === comp.storageUrl)
                              ? comp.storageUrl
                              : ""
                          }
                          onChange={(event) => {
                            if (event.target.value) {
                              updateComponent(comp.key, { storageUrl: event.target.value });
                            }
                          }}
                        >
                          <option value="">-- Nhập đường dẫn tùy chỉnh bên dưới --</option>
                          {INTERACTIVE_LESSON_CATALOG.map((item) => (
                            <option key={item.key} value={item.key}>
                              {item.code} · {item.title} ({item.key})
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="admin-two-col">
                      <label>
                        {comp.componentType === "INTERACTIVE"
                          ? "Mã / đường dẫn bài giảng tương tác (VD: /interactive/num-01)"
                          : "Đường dẫn media (https:// hoặc /images/…)"}
                        <input
                          required={!componentsLocked}
                          disabled={componentsLocked}
                          maxLength={1000}
                          placeholder={
                            comp.componentType === "INTERACTIVE"
                              ? "/interactive/num-01"
                              : "https://… hoặc /images/…"
                          }
                          value={comp.storageUrl}
                          onChange={(event) =>
                            updateComponent(comp.key, { storageUrl: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        Văn bản thay thế (alt text)
                        <input
                          disabled={componentsLocked}
                          maxLength={500}
                          placeholder="Mô tả hình ảnh/video cho trợ năng"
                          value={comp.altText}
                          onChange={(event) =>
                            updateComponent(comp.key, { altText: event.target.value })
                          }
                        />
                      </label>
                    </div>
                    <div className="admin-two-col">
                      <label>
                        Định dạng MIME (không bắt buộc)
                        <input
                          disabled={componentsLocked}
                          maxLength={120}
                          placeholder="Ví dụ: image/png, video/mp4, audio/mpeg"
                          value={comp.mimeType}
                          onChange={(event) =>
                            updateComponent(comp.key, { mimeType: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        Chú thích hiển thị kèm (không bắt buộc)
                        <input
                          disabled={componentsLocked}
                          maxLength={1000}
                          value={comp.text}
                          onChange={(event) =>
                            updateComponent(comp.key, { text: event.target.value })
                          }
                        />
                      </label>
                    </div>
                    <div className="admin-two-col">
                      <label>
                        Ghi chú bản quyền / nguồn (không bắt buộc)
                        <input
                          disabled={componentsLocked}
                          maxLength={500}
                          value={comp.rightsNote}
                          onChange={(event) =>
                            updateComponent(comp.key, { rightsNote: event.target.value })
                          }
                        />
                      </label>
                      <label>
                        Bản ghi lời nói / phụ đề (transcript)
                        <input
                          disabled={componentsLocked}
                          maxLength={4000}
                          value={comp.transcript}
                          onChange={(event) =>
                            updateComponent(comp.key, { transcript: event.target.value })
                          }
                        />
                      </label>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>

          {formScopeFilter.overview && (
            <div className="admin-filter-bar" aria-label="Lọc nhanh bài học và kỹ năng theo chương trình">
              <CurriculumFilterControls filter={formScopeFilter} showSkill={false} />
            </div>
          )}

          <div className="admin-two-col">
            <div className="admin-skill-picker">
              <strong>Gắn với bài học & thứ tự hiển thị ({selectedLessonCount})</strong>
              <input
                type="search"
                aria-label="Tìm bài học gắn học liệu"
                placeholder="Tìm bài học theo mã hoặc tên…"
                value={lessonSearch}
                onChange={(event) => setLessonSearch(event.target.value)}
              />
              <div className="admin-skill-picker-grid">
                {filteredLessons.map((lesson) => {
                  const checked = lesson.id in lessonOrders;
                  return (
                    <div
                      key={lesson.id}
                      className={`admin-skill-option admin-lesson-skill-row ${
                        checked ? "is-checked" : ""
                      }`}
                    >
                      <label className="admin-lesson-skill-check">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleLesson(lesson.id)}
                        />
                        <span>
                          {lesson.code} · {lesson.title}
                          {lesson.topicName ? <small>{lesson.topicName}</small> : null}
                        </span>
                      </label>
                      {checked && (
                        <label>
                          <small>Thứ tự trong bài</small>
                          <input
                            type="number"
                            min={0}
                            className="admin-lesson-order-input"
                            aria-label={`Thứ tự trong bài ${lesson.code}`}
                            value={lessonOrders[lesson.id]}
                            onChange={(event) => setLessonOrder(lesson.id, event.target.value)}
                          />
                        </label>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="admin-skill-picker">
              <strong>Gắn với kỹ năng ({skillIds.length})</strong>
              <input
                type="search"
                aria-label="Tìm kỹ năng gắn học liệu"
                placeholder="Tìm kỹ năng theo mã hoặc tên…"
                value={skillSearch}
                onChange={(event) => setSkillSearch(event.target.value)}
              />
              <div className="admin-skill-picker-grid">
                {filteredSkills.map((skill) => {
                  const checked = skillIds.includes(skill.id);
                  return (
                    <label
                      key={skill.id}
                      className={`admin-skill-option ${checked ? "is-checked" : ""}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => setSkillIds((cur) => toggleId(cur, skill.id))}
                      />
                      <span>
                        {skill.code} · {skill.name}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="admin-inline-actions">
            <Button type="submit" disabled={mutate.isPending}>
              {editingMaterial ? "Lưu thay đổi học liệu" : "Tạo học liệu"}
            </Button>
            <button type="button" className="admin-btn-secondary" onClick={resetForm}>
              Hủy
            </button>
          </div>
        </form>
      </section>
      )}

      <section className="admin-panel">
        <div className="admin-filter-bar">
          <label>
            Tìm học liệu
            <input
              type="search"
              placeholder="Mã, tiêu đề, chủ đề, bài học hoặc kỹ năng…"
              value={filterSearch}
              onChange={(event) => setFilterSearch(event.target.value)}
            />
          </label>
          <CurriculumFilterControls filter={curriculumFilter} />
          <label>
            Trạng thái
            <select value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}>
              <option value="ALL">Tất cả trạng thái</option>
              <option value="DRAFT">Bản nháp</option>
              <option value="APPROVED">Đã phê duyệt</option>
              <option value="ARCHIVED">Lưu trữ</option>
            </select>
          </label>
          <label>
            Loại học liệu
            <select value={filterType} onChange={(event) => setFilterType(event.target.value)}>
              <option value="ALL">Tất cả loại</option>
              {(Object.keys(MATERIAL_TYPE_LABEL) as MaterialType[]).map((type) => (
                <option key={type} value={type}>
                  {MATERIAL_TYPE_LABEL[type]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {materialsQuery.isLoading ? (
          <p>Đang tải danh sách học liệu…</p>
        ) : materialsQuery.error ? (
          <p role="alert" className="admin-notice admin-notice--error">
            {errorMessage(materialsQuery.error)}
          </p>
        ) : !filteredMaterials.length ? (
          <p>Chưa có học liệu nào phù hợp bộ lọc.</p>
        ) : (
          <div className="admin-error-list">
            {filteredMaterials.map((item) => {
              const createdLabel = formatDateTime(item.createdAt);
              const isPreviewOpen = previewId === item.id;
              return (
                <article key={item.id} className="admin-error-card">
                  <div className="admin-error-card-head">
                    <div className="admin-error-title">
                      <div className="admin-skill-chips">
                        <span className="admin-pill admin-pill--code">{item.code}</span>
                        <span className={materialStatusPill(item.status)}>
                          {MATERIAL_STATUS_LABEL[item.status]}
                        </span>
                        <span className="admin-pill admin-pill--neutral">
                          {MATERIAL_TYPE_LABEL[item.materialType]} ·{" "}
                          {MATERIAL_ORIGIN_LABEL[item.origin]} · v{item.version} ·{" "}
                          {item.components.length} thành phần
                        </span>
                        {item.referencedCount > 0 && (
                          <span className="admin-pill admin-pill--pending">
                            Đang dùng trong {item.referencedCount} bài giao/gợi ý
                          </span>
                        )}
                      </div>
                      <h3>{item.title}</h3>
                      <p>{item.description || "Chưa có mô tả."}</p>
                      {createdLabel && <small>Tạo lúc: {createdLabel}</small>}
                    </div>
                    <div className="admin-inline-actions">
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        onClick={() => setPreviewId(isPreviewOpen ? null : item.id)}
                      >
                        {isPreviewOpen ? "Ẩn xem trước" : "Xem trước"}
                      </button>
                      {item.status !== "APPROVED" && (
                        <button
                          type="button"
                          className="admin-btn-approve"
                          disabled={mutate.isPending}
                          onClick={() =>
                            runAction(
                              () => adminMaterialApi.updateStatus(item.id, "APPROVED"),
                              `Đã phê duyệt học liệu ${item.code}.`,
                            )
                          }
                        >
                          Phê duyệt
                        </button>
                      )}
                      {item.status !== "ARCHIVED" && (
                        <button
                          type="button"
                          className="admin-btn-reject"
                          disabled={mutate.isPending}
                          onClick={() =>
                            runAction(
                              () => adminMaterialApi.updateStatus(item.id, "ARCHIVED"),
                              `Đã lưu trữ học liệu ${item.code}.`,
                            )
                          }
                        >
                          Lưu trữ
                        </button>
                      )}
                      {item.status === "ARCHIVED" && item.referencedCount === 0 && (
                        <button
                          type="button"
                          className="admin-btn-secondary"
                          disabled={mutate.isPending}
                          onClick={() =>
                            runAction(
                              () => adminMaterialApi.updateStatus(item.id, "DRAFT"),
                              `Đã chuyển học liệu ${item.code} về bản nháp.`,
                            )
                          }
                        >
                          Chuyển nháp
                        </button>
                      )}
                      <button
                        type="button"
                        className="admin-btn-secondary"
                        disabled={mutate.isPending}
                        onClick={() => startEdit(item)}
                      >
                        Sửa
                      </button>
                    </div>
                  </div>

                  {isPreviewOpen ? (
                    <div className="admin-preview-drawer" aria-label={`Xem trước ${item.code}`}>
                      <strong>Xem trước nội dung học liệu ({item.components.length} thành phần)</strong>
                      {item.components.length ? (
                        item.components.map((comp) => (
                          <MaterialComponentPreview key={comp.id} comp={comp} />
                        ))
                      ) : (
                        <p>Học liệu chưa có thành phần nội dung.</p>
                      )}
                    </div>
                  ) : (
                    item.components.length > 0 && (
                      <ol className="admin-material-preview">
                        {item.components.map((comp) => (
                          <li key={comp.id}>
                            <strong>{COMPONENT_TYPE_LABEL[comp.componentType]}:</strong>{" "}
                            {comp.text || comp.storageUrl || "(không có nội dung)"}
                          </li>
                        ))}
                      </ol>
                    )
                  )}

                  <div className="admin-skill-chips">
                    {item.lessons.map((lesson) => (
                      <span key={`l-${lesson.id}`} className="admin-skill-chip">
                        {lesson.topicName ? `${lesson.topicName} → ` : ""}
                        <strong>{lesson.code}</strong> · {lesson.title}
                        {lesson.orderIndex != null ? ` (#${lesson.orderIndex})` : ""}
                      </span>
                    ))}
                    {item.skills.map((skill) => (
                      <span key={`s-${skill.id}`} className="admin-skill-chip">
                        Kỹ năng: <strong>{skill.code}</strong>
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}

export function AdminMaterialsPage() {
  return (
    <AdminLayout>
      <AdminMaterialsContent />
    </AdminLayout>
  );
}
