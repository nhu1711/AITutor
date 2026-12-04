import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminAssessmentApi, type AdminAssessmentSet } from "../api/adminAssessmentApi";

export function AdminAssessmentSets() {
  const client = useQueryClient();
  const [editing, setEditing] = useState<AdminAssessmentSet | null>(null);
  const [notice, setNotice] = useState("");
  const sets = useQuery({ queryKey: ["admin-assessment-sets"], queryFn: adminAssessmentApi.list });
  const questions = useQuery({ queryKey: ["admin-set-questions", editing?.id], queryFn: () => {
    if (!editing) throw new Error("Chưa chọn bộ đề.");
    return adminAssessmentApi.questions(editing.id);
  }, enabled: editing !== null });
  const action = useMutation({
    mutationFn: async (work: () => Promise<unknown>) => work(),
    onSuccess: async () => { setNotice("Đã lưu thay đổi."); await client.invalidateQueries({ queryKey: ["admin-assessment-sets"] }); await client.invalidateQueries({ queryKey: ["admin-set-questions"] }); },
    onError: (error) => setNotice(error instanceof Error ? error.message : "Không lưu được thay đổi."),
  });
  function run(work: () => Promise<unknown>) { setNotice(""); action.mutate(work); }
  function move(index: number, direction: number) {
    if (!editing || !questions.data) return;
    const ids = questions.data.map((q) => q.exercise_version_id);
    const target = index + direction;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(() => adminAssessmentApi.reorder(editing.id, ids));
  }
  return <section className="admin-sets" aria-labelledby="admin-sets-title">
    <h2 id="admin-sets-title">Quản lý bộ đề</h2>
    <p>Mỗi bài kiểm tra dùng một bộ đang chọn. Những bài đang làm dở vẫn giữ bộ đề ban đầu.</p>
    <p>Hiển thị bộ đề đã đăng ký cho NUM-01–16 và OPS-01–09. Sao chép bộ đã công bố để tạo bản nháp và sắp xếp câu hỏi.</p>
    {notice && <p role="status">{notice}</p>}
    {sets.isLoading && <p>Đang tải bộ đề…</p>}
    {sets.isError && <p role="alert">Không tải được bộ đề. Kiểm tra kết nối backend và migration.</p>}
    {sets.data?.length === 0 && <p>Chưa có bộ đề.</p>}
    <div className="admin-set-list">{sets.data?.map((set) => <article className="admin-set-card" key={set.id}>
      <h3>{set.skill_name}</h3>
      <p>{set.skill_code} · Bộ {set.set_code} · Phiên bản {set.version_number} · {set.question_count} câu</p>
      <p>{set.status === "DRAFT" ? "Bản nháp" : set.status === "PUBLISHED" ? "Đã công bố" : "Ngừng sử dụng"}{set.selected ? " · Đang sử dụng" : ""}</p>
      <div className="admin-set-actions">
        <button type="button" onClick={() => setEditing(set)}>Xem câu hỏi</button>
        {set.status === "PUBLISHED" && <button type="button" disabled={action.isPending} onClick={() => run(() => adminAssessmentApi.clone(set.id))}>Tạo bản nháp</button>}
        {set.status === "PUBLISHED" && !set.selected && <button type="button" disabled={action.isPending} onClick={() => run(() => adminAssessmentApi.select(set.id))}>Chọn bộ này</button>}
        {set.status === "DRAFT" && <button type="button" disabled={action.isPending} onClick={() => run(async () => { await adminAssessmentApi.publish(set.id); setEditing(null); })}>Công bố</button>}
      </div>
    </article>)}</div>
    {editing && <section aria-label={`Câu hỏi bộ ${editing.set_code}`}>
      <h3>Bộ {editing.set_code} · phiên bản {editing.version_number}</h3>
      {editing.status === "DRAFT" && <p>Dùng mũi tên để thay đổi thứ tự. Bộ chỉ được công bố nếu đáp ứng quy tắc của skill.</p>}
      {questions.isLoading && <p>Đang tải câu hỏi…</p>}
      {questions.isError && <p role="alert">Không tải được câu hỏi.</p>}
      <ol>{questions.data?.map((q, i) => <li key={q.exercise_version_id}>
        {q.title} {q.displayed_number !== null ? `— ${q.displayed_number}` : `(${q.code})`}
        {editing.status === "DRAFT" && <span className="admin-set-actions">
          <button type="button" aria-label={`Chuyển câu ${i + 1} lên`} disabled={i === 0 || action.isPending} onClick={() => move(i, -1)}>↑</button>
          <button type="button" aria-label={`Chuyển câu ${i + 1} xuống`} disabled={i === questions.data.length - 1 || action.isPending} onClick={() => move(i, 1)}>↓</button>
        </span>}
      </li>)}</ol>
      <button type="button" onClick={() => setEditing(null)}>Đóng danh sách câu hỏi</button>
    </section>}
  </section>;
}
