import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useParams } from "react-router-dom";
import { UserRound } from "lucide-react";
import { useAuth } from "../../app/auth";
import { studentProfileApi, type Activity, type PracticeDetail, type AssessmentDetail, type HistoryItem } from "./api";

const real = import.meta.env.PROD || import.meta.env.VITE_API_MODE === "real";
const labels: Record<string,string> = { MASTERED: "Đã thành thạo", NEARLY_MASTERED: "Gần thành thạo", DEVELOPING: "Đang phát triển", NOT_STARTED: "Chưa đủ dữ liệu" };
function date(value: string | null) { if (!value) return "Chưa có thời gian"; const parsed = new Date(value); return Number.isNaN(parsed.valueOf()) ? "Chưa có thời gian" : parsed.toLocaleString("vi-VN"); }
function score(correct: number | null, total: number | null) { return correct === null || total === null ? "Chưa có kết quả" : `${correct}/${total} câu đúng`; }
function lessonPath(code: string) { if (code === "L-NUM-COUNT") return "lesson-num-count"; if (code === "LESSON-NUM-READ") return "lesson-num-read"; if (code === "LESSON-NUM-WRITE") return "lesson-num-write"; if (code === "L-NUM-ORDER") return "lesson-num-order"; return code.toLowerCase().replace(/^l-/, "lesson-"); }
function NoRealData() { return <p>Thông tin học tập thật chưa khả dụng trong chế độ này.</p>; }
function ErrorMessage() { return <p role="alert">Chưa tải được dữ liệu. Em hãy thử lại nhé.</p>; }
function Pages({ page, hasMore, setPage }: { page: number; hasMore: boolean; setPage: (page: number) => void }) { return <div className="profile-pagination"><button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</button><span>Trang {page + 1}</span><button type="button" disabled={!hasMore} onClick={() => setPage(page + 1)}>Trang tiếp</button></div>; }
function ScoreTrend({ items }: { items: HistoryItem[] }) {
  const points=items.filter((item) => item.snapshotAvailable && item.correctCount !== null && item.totalCount !== null && item.totalCount > 0);
  if(points.length < 2) return <p>Chưa đủ kết quả để xem thay đổi theo thời gian.</p>;
  return <section aria-label="Kết quả các bài đánh giá"><h4>Kết quả qua các bài</h4><p>Số câu đúng trong từng bài, không phải điểm thành thạo.</p><ol>{[...points].reverse().map((item,index) => <li key={`${item.completedAt}-${index}`}><span>{date(item.completedAt)} · {score(item.correctCount,item.totalCount)}</span><meter aria-label={`Bài ngày ${date(item.completedAt)}`} min={0} max={item.totalCount ?? 1} value={item.correctCount ?? 0} /></li>)}</ol></section>;
}

export function StudentProfileLayout() {
  return <section className="profile-shell"><nav className="profile-nav" aria-label="Hồ sơ của em"><h1>Hồ sơ của em</h1><NavLink to="/student/profile/info">Thông tin cá nhân</NavLink><NavLink to="/student/profile/results">Kết quả bài làm</NavLink><NavLink to="/student/profile/progress">Tiến độ học tập</NavLink></nav><div className="profile-content"><Outlet /></div></section>;
}
export function StudentPersonalInfoPage() {
  const { profile } = useAuth();
  const query=useQuery({ queryKey: ["student-profile",profile?.id,"account"], queryFn: studentProfileApi.account, enabled: real && Boolean(profile?.id) });
  return <article><h2>Thông tin cá nhân</h2>{real && query.isLoading ? <p>Đang tải thông tin…</p> : real && query.isError ? <ErrorMessage /> : <><div className="profile-person"><span className="profile-person-icon"><UserRound aria-hidden="true" size={34} /></span><div><strong>{query.data?.fullName || profile?.username || "Chưa có thông tin"}</strong><p>Tài khoản học sinh</p></div></div><p>Lớp: {query.data?.classroom || query.data?.gradeName || "Chưa có thông tin"}</p><p>Giáo viên: Chưa có thông tin</p></>}</article>;
}
function ActivityDetail({ activity }: { activity: Activity }) {
  const { profile } = useAuth();
  const query = useQuery<PracticeDetail | AssessmentDetail>({ queryKey: ["student-profile", profile?.id, "detail", activity.kind, activity.id], queryFn: () => activity.kind === "PRACTICE" ? studentProfileApi.practice(activity.id) : studentProfileApi.assessment(activity.id), enabled: real && Boolean(profile?.id) });
  if (query.isLoading) return <p>Đang tải bài làm…</p>;
  if (query.isError || !query.data) return <ErrorMessage />;
  const item = query.data;
  return <div className="profile-detail"><h3>{item.title}</h3>{"answerText" in item ? <><p>{item.instruction}</p><p>Em đã trả lời: {item.answerText}</p><p>Kết quả: {item.correct === null ? "Chưa có kết quả" : item.correct ? "Đúng" : "Chưa đúng"}</p><p>Đã dùng {item.hintCount} gợi ý</p></> : <><p>{score(item.correctCount, item.totalCount)}</p>{item.snapshotAvailable ? <p>Kết quả ghi nhận: {labels[item.recordedMastery ?? ""] ?? "Chưa đủ dữ liệu"} (thử nghiệm)</p> : <p>Bài làm cũ có thông tin giới hạn.</p>}<p>Chi tiết đáp án chưa được công bố.</p></>}<p>{date(item.completedAt)}</p></div>;
}
export function StudentResultsPage() {
  const [filter, setFilter] = useState("ALL"); const [page, setPage] = useState(0); const [selected, setSelected] = useState<Activity | null>(null);
  const { profile } = useAuth();
  const query = useQuery({ queryKey: ["student-profile", profile?.id, "history", filter, page], queryFn: () => studentProfileApi.history(filter,page), enabled: real && Boolean(profile?.id) });
  return <article><h2>Kết quả bài làm</h2>{!real ? <NoRealData /> : <><label>Chọn bài <select value={filter} onChange={(event) => { setFilter(event.target.value); setPage(0); setSelected(null); }}><option value="ALL">Tất cả</option><option value="PRACTICE">Luyện tập</option><option value="ASSESSMENT">Đánh giá</option></select></label>{query.isLoading ? <p>Đang tải kết quả…</p> : query.isError ? <ErrorMessage /> : query.data?.items.length ? <><ul className="profile-list">{query.data.items.map((item) => <li key={`${item.kind}-${item.id}`}><button type="button" onClick={() => setSelected(item)}><strong>{item.lessonTitle ?? item.title}</strong><span>{item.kind === "PRACTICE" ? "Luyện tập" : "Đánh giá"} · Đã hoàn thành · {date(item.completedAt)}</span>{item.kind === "ASSESSMENT" ? <span>{score(item.correctCount,item.totalCount)}</span> : <span>{item.correct === null ? "Chưa có kết quả" : item.correct ? "Đúng" : "Chưa đúng"}</span>}</button></li>)}</ul><Pages page={page} hasMore={query.data.hasMore} setPage={(next) => { setPage(next); setSelected(null); }} /></> : <p>Em chưa có bài làm hoàn thành.</p>}{selected ? <ActivityDetail activity={selected} /> : null}</>}</article>;
}
export function StudentProgressPage() {
  const { profile } = useAuth();
  const query = useQuery({ queryKey: ["student-profile", profile?.id, "skills"], queryFn: studentProfileApi.skills, enabled: real && Boolean(profile?.id) });
  const topics = [...new Set(query.data?.map((skill) => skill.topicName) ?? [])];
  return <article><h2>Tiến độ học tập</h2>{!real ? <NoRealData /> : query.isLoading ? <p>Đang tải tiến độ…</p> : query.isError ? <ErrorMessage /> : <><div className="profile-stats"><div><strong>{query.data?.length ?? 0}</strong><span>Kỹ năng trong chương trình</span></div><div><strong>{query.data?.filter((skill) => skill.hasSnapshotHistory).length ?? 0}</strong><span>Có kết quả đánh giá đã lưu</span></div><div><strong>—</strong><span>Đã thành thạo chính thức</span></div><div><strong>—</strong><span>Gần thành thạo chính thức</span></div><div><strong>—</strong><span>Đang phát triển chính thức</span></div><div><strong>—</strong><span>Chưa đủ dữ liệu chính thức</span></div></div><p>Chưa có thông tin phê duyệt mức thành thạo chính thức. Các mức bên dưới đang thử nghiệm.</p>{!topics.length ? <p>Chưa có tiến độ để hiển thị.</p> : topics.map((topic) => <section key={topic}><h3>{topic}</h3><ul className="profile-list">{query.data?.filter((skill) => skill.topicName === topic).map((skill) => <li key={skill.skillCode}><Link to={`/student/profile/progress/${skill.skillCode}`}><strong>{skill.skillName}</strong><span>{skill.recordedMastery ? `${labels[skill.recordedMastery] ?? "Chưa đủ dữ liệu"} (thử nghiệm)` : "Chưa đủ dữ liệu"}</span><span>{skill.practiceCount} bài luyện tập đã hoàn thành{skill.inProgress ? " · Đang làm bài đánh giá" : ""}</span>{skill.latestCompletedAt ? <span>Bài đánh giá gần nhất: {score(skill.latestCorrect,skill.latestTotal)} · {date(skill.latestCompletedAt)}</span> : null}</Link></li>)}</ul></section>)}</>}</article>;
}
export function StudentSkillProgressPage() {
  const { code = "" } = useParams(); const [page,setPage] = useState(0);
  const { profile } = useAuth();
  const skills = useQuery({ queryKey: ["student-profile", profile?.id, "skills"], queryFn: studentProfileApi.skills, enabled: real && Boolean(profile?.id) });
  const history = useQuery({ queryKey: ["student-profile", profile?.id, "skill-history",code,page], queryFn: () => studentProfileApi.skillHistory(code,page), enabled: real && Boolean(profile?.id) && Boolean(code) });
  const skill = skills.data?.find((item) => item.skillCode === code);
  return <article><Link to="/student/profile/progress">← Quay lại tiến độ</Link>{!real ? <NoRealData /> : skills.isLoading ? <p>Đang tải kỹ năng…</p> : skills.isError ? <ErrorMessage /> : !skill ? <p>Không tìm thấy kỹ năng.</p> : <><h2>{skill.skillName}</h2><p>{skill.recordedMastery ? `${labels[skill.recordedMastery] ?? "Chưa đủ dữ liệu"} (thử nghiệm)` : "Chưa đủ dữ liệu"}</p><p>Đã hoàn thành {skill.practiceCount} bài luyện tập{skill.inProgress ? " · Có bài đánh giá đang làm" : ""}</p><Link to={`/student/lessons/${lessonPath(skill.lessonCode)}/practice`}>Tiếp tục luyện tập</Link><h3>Các bài đánh giá</h3>{history.isLoading ? <p>Đang tải lịch sử…</p> : history.isError ? <ErrorMessage /> : history.data?.items.length ? <><ul>{history.data.items.map((item,index) => <li key={`${item.completedAt}-${index}`}>{date(item.completedAt)} · {score(item.correctCount,item.totalCount)} · {item.snapshotAvailable ? `${labels[item.recordedMastery ?? ""] ?? "Chưa đủ dữ liệu"} (thử nghiệm)` : "Bài làm cũ có thông tin giới hạn"}</li>)}</ul><Pages page={page} hasMore={history.data.hasMore} setPage={setPage} /><ScoreTrend items={history.data.items} /></> : <p>Chưa có bài đánh giá hoàn thành.</p>}</>}</article>;
}
