import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import cat from "../../teacher/campus/assets/03-meo-vang.svg";
import { useParentHome } from "./ParentHomeContext";

type Mood = "sleep" | "mumble" | "awake" | "teach";

const SLEEPY = [
  "Zzz… cho mình ngủ thêm 5 phút nữa thôi…",
  "Mình đang mơ thấy con cá to ơi là to…",
  "Suỵt… mèo đang sạc pin. Chạm lần nữa để gọi mình dậy nhé.",
];
const TIPS: Record<string, { tip: string; board: string }> = {
  "/parent": { tip: "Cột xanh là luyện tập, cột vàng là bài đánh giá con tự làm.", board: "2 + 3 = 5" },
  "/parent/skills": { tip: "Chấm xanh lá là con đã thành thạo kỹ năng đó rồi!", board: "1 2 3 4 5" },
  "/parent/assignments": { tip: "Bấm vào một bài để xem hạn nộp và kết quả của con.", board: "4 − 1 = 3" },
  "/parent/activity": { tip: "Ô lịch càng cam đậm là hôm đó con học càng nhiều.", board: "7 > 5" },
  "/parent/link": { tip: "Mỗi mã liên kết chỉ dùng được một lần thôi nha.", board: "A B C" },
  "/parent/account": { tip: "Nhớ đổi mật khẩu định kỳ cho an toàn nhé.", board: "1 + 1 = 2" },
};
const IDLE_MS = 40_000;

/** Sidebar cat: sleeps, talks in its sleep, wakes with a line about this page, and teaches after a quiet spell. */
export function CatBuddy() {
  const { catLine } = useParentHome();
  const { pathname } = useLocation();
  const [mood, setMood] = useState<Mood>("sleep");
  const [line, setLine] = useState("");
  const back = useRef<number>(0);
  const idle = useRef<number>(0);
  const sleepy = useRef(0);
  const page = TIPS[pathname.replace(/\/$/, "")] ?? TIPS["/parent"];

  const show = useCallback((next: Mood, text: string, ms: number) => {
    window.clearTimeout(back.current);
    setMood(next);
    setLine(text);
    back.current = window.setTimeout(() => setMood("sleep"), ms);
  }, []);

  useEffect(() => {
    const arm = () => {
      window.clearTimeout(idle.current);
      idle.current = window.setTimeout(() => show("teach", page.tip, 9000), IDLE_MS);
    };
    arm();
    const events = ["pointerdown", "keydown", "wheel"] as const;
    events.forEach((name) => window.addEventListener(name, arm, { passive: true }));
    return () => {
      window.clearTimeout(idle.current);
      events.forEach((name) => window.removeEventListener(name, arm));
    };
  }, [page.tip, show]);
  useEffect(() => () => window.clearTimeout(back.current), []);
  useEffect(() => { setMood("sleep"); }, [pathname]);

  function poke() {
    if (mood === "sleep") {
      show("mumble", SLEEPY[sleepy.current++ % SLEEPY.length], 4000);
    } else {
      show("awake", catLine || page.tip, 7000);
    }
  }

  return (
    <div className={`ph-cat is-${mood}`}>
      {mood !== "sleep" && <p className="ph-bubble" role="status">{line}</p>}
      <button type="button" className="ph-cat-hit" onClick={poke}
        aria-label={mood === "sleep" ? "Mèo đang ngủ, bấm để gọi" : "Bấm để mèo nói tiếp"}>
        {mood === "sleep" || mood === "mumble" ? (
          <span className="napbox"><span className="nap" /><b className="zzz">ᴢ z Z</b></span>
        ) : (
          <span className="ph-cat-up">
            {mood === "teach" && <span className="ph-board" aria-hidden="true">{page.board}</span>}
            <img src={cat} alt="" draggable="false" />
            {mood === "teach" && (
              <svg className="ph-cap" viewBox="0 0 70 44" aria-hidden="true">
                <path d="M35 4 68 16 35 28 2 16Z" fill="#30244f" /><path d="M16 22v10q19 10 38 0V22L35 28Z" fill="#4a3b78" />
                <path d="M60 19v14" stroke="#ffc53d" strokeWidth="3" /><circle cx="60" cy="35" r="4" fill="#ffc53d" />
              </svg>
            )}
            {mood === "teach" && <svg className="ph-pointer" viewBox="0 0 60 60" aria-hidden="true"><path d="M6 54 54 6" stroke="#a45c3a" strokeWidth="5" strokeLinecap="round" /></svg>}
          </span>
        )}
      </button>
    </div>
  );
}
