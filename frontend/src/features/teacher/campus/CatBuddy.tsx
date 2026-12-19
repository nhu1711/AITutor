import { useEffect, useRef, useState } from "react";
import teacherCat from "./assets/03-meo-vang.svg";
import "./catBuddy.css";

const SLEEP_LINES = [
  "Suỵt… mình đang mơ thấy bảng cửu chương 😴",
  "Cho mình ngủ thêm 5 phút nữa thôi…",
  "Zzz… cô/thầy cứ làm việc đi, mình canh lớp cho!",
];
const WAKE_LINES: Record<string, string> = {
  "/teacher": "Mình cùng xem việc cần làm hôm nay nhé!",
  "/teacher/classes": "Thêm học sinh vào lớp từ đây nhé!",
  "/teacher/students": "Mình cùng xem các bạn trong lớp nhé!",
  "/teacher/assignments": "Mình cùng giao và theo dõi bài nhé!",
  "/teacher/library": "Chọn chủ đề để tìm bài học nhé!",
  "/teacher/reports": "Xem tiến độ cả lớp cùng mình nhé!",
  "/teacher/errors": "Mình cùng tìm lỗi cần chú ý nhé!",
  "/teacher/recommendations": "Mình cùng duyệt đề xuất ôn tập nhé!",
};

export function CatBuddy({ lines, variant = "banner", page = "/teacher" }: { lines: string[]; variant?: "banner" | "sidebar"; page?: string }) {
  const [speech, setSpeech] = useState("");
  const [awake, setAwake] = useState(() => variant === "sidebar" && sessionStorage.getItem("teacher-cat-awake") === "1");
  const clicks = useRef(0);
  const clearSpeech = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastInteraction = useRef(Date.now());

  useEffect(() => {
    if (variant !== "sidebar" || awake) return;
    const wake = setTimeout(() => { setAwake(true); sessionStorage.setItem("teacher-cat-awake", "1"); }, 60_000);
    return () => clearTimeout(wake);
  }, [variant, awake]);

  useEffect(() => {
    if (variant !== "sidebar" || !awake) return;
    const track = () => { lastInteraction.current = Date.now(); };
    document.addEventListener("pointerdown", track);
    document.addEventListener("keydown", track);
    const timer = setInterval(() => {
      if (Date.now() - lastInteraction.current >= 120_000) {
        setSpeech("Ngáp… mình nghỉ một chút nhé!");
        clearTimeout(clearSpeech.current);
        clearSpeech.current = setTimeout(() => setSpeech(""), 3_000);
        setAwake(false); sessionStorage.setItem("teacher-cat-awake", "0"); clicks.current = 0;
      }
    }, 5_000);
    return () => { clearInterval(timer); document.removeEventListener("pointerdown", track); document.removeEventListener("keydown", track); };
  }, [awake, variant]);

  useEffect(() => () => clearTimeout(clearSpeech.current), []);

  function talk() {
    lastInteraction.current = Date.now();
    if (variant === "sidebar" && !awake) {
      clicks.current += 1;
      if (clicks.current >= 3) { setAwake(true); sessionStorage.setItem("teacher-cat-awake", "1"); }
    }
    const choices = variant === "sidebar" ? (awake ? [WAKE_LINES[page] ?? WAKE_LINES["/teacher"]] : SLEEP_LINES) : lines;
    const next = choices[Math.floor(Math.random() * choices.length)] ?? "Xin chào cô/thầy!";
    setSpeech(next);
    clearTimeout(clearSpeech.current);
    clearSpeech.current = setTimeout(() => setSpeech(""), 3_000);
  }

  return <div className={`tc-buddy tc-buddy-${variant}${awake ? " is-awake" : ""}`}>
    {variant === "sidebar" && <div className="tc-buddy-art" aria-hidden="true">
      {awake ? <><span className="tc-buddy-board" /><img src={teacherCat} alt="" /><svg className="tc-buddy-props" viewBox="0 0 140 100"><g fill="none" stroke="#49336c" strokeWidth="3"><circle cx="62" cy="42" r="10"/><circle cx="86" cy="42" r="10"/><path d="M72 42h4M52 40l-8-3M96 40l8-3"/></g><path d="M115 36l-16 39" stroke="#a87643" strokeWidth="3" strokeLinecap="round"/></svg></> : <><span className="nap" /><b className="zzz">ᴢ z Z</b></>}
    </div>}
    <button type="button" className="tc-buddy-button" onClick={talk} aria-label={variant === "sidebar" ? "Trò chuyện với mèo" : "Nghe mèo gợi ý"} />
    <span className="tc-buddy-speech" aria-live="polite">{speech}</span>
  </div>;
}
