export type InteractiveTheme = "sky" | "mint" | "night" | "sunset";

export type InteractiveSceneBase = {
  id: string;
  shortLabel: string;
  tag: string;
  theme: InteractiveTheme;
};

export type IntroScene = InteractiveSceneBase & {
  type: "INTRO";
  headline: string;
  numbers: number[];
  speech: string;
  audioUrl: string;
};

export type DemoCountScene = InteractiveSceneBase & {
  type: "DEMO_COUNT";
  symbol: string;
  count: number;
  speech: string;
  audioUrl: string;
  /** Exact seconds in audio when each item 1..count lights up */
  itemCueTimesSec: number[];
  /** Exact second in audio when the big total pops up */
  totalCueTimeSec: number;
};

export type DemoScatteredScene = InteractiveSceneBase & {
  type: "DEMO_SCATTERED";
  symbol: string;
  positions: Array<{ x: number; y: number }>;
  speech: string;
  audioUrl: string;
  itemCueTimesSec: number[];
};

export type DemoTrayScene = InteractiveSceneBase & {
  type: "DEMO_TRAY";
  symbol: string;
  targetCount: number;
  speech: string;
  audioUrl: string;
  itemCueTimesSec: number[];
  zeroCueTimeSec: number;
};

export type QuizChoiceScene = InteractiveSceneBase & {
  type: "QUIZ_CHOICE";
  symbol: string;
  count: number;
  layout: "row" | "groups";
  groups?: number[];
  options: number[];
  answer: number;
  prompt: string;
  audioPromptUrl: string;
  correctMsg: string;
  audioCorrectUrl: string;
  wrongMsg: string;
  audioWrongUrl: string;
  fixedMsg: string;
  audioFixedUrl: string;
  /** Exact seconds in audioFixedUrl when each object lights up */
  fixedItemCueTimesSec: number[];
  /** Exact second in audioFixedUrl when the right option highlights */
  fixedAnswerCueTimeSec: number;
};

export type QuizTapChoiceScene = InteractiveSceneBase & {
  type: "QUIZ_TAP_CHOICE";
  symbol: string;
  positions: Array<{ x: number; y: number }>;
  options: number[];
  answer: number;
  prompt: string;
  audioPromptUrl: string;
  correctMsg: string;
  audioCorrectUrl: string;
  wrongMsg: string;
  audioWrongUrl: string;
  fixedMsg: string;
  audioFixedUrl: string;
  fixedItemCueTimesSec: number[];
  fixedAnswerCueTimeSec: number;
};

export type OutroScene = InteractiveSceneBase & {
  type: "OUTRO";
  tips: string[];
  speech: string;
  audioUrl: string;
};

export type InteractiveScene =
  | IntroScene
  | DemoCountScene
  | DemoScatteredScene
  | DemoTrayScene
  | QuizChoiceScene
  | QuizTapChoiceScene
  | OutroScene;

export type InteractiveLessonScript = {
  lessonId: string;
  title: string;
  subtitle: string;
  scenes: InteractiveScene[];
};

const NUM_01_INTERACTIVE_LESSON: InteractiveLessonScript = {
  lessonId: "lesson-num-count",
  title: "Đếm đối tượng trong phạm vi 10",
  subtitle: "Học cùng Catemy qua 8 cảnh hoạt hình và 3 điểm dừng tương tác",
  scenes: [
    {
      id: "intro",
      shortLabel: "1. Mở đầu",
      tag: "Cảnh 1/8 · Mở đầu",
      type: "INTRO",
      theme: "sky",
      headline: "Đếm đồ vật trong phạm vi 10",
      numbers: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
      audioUrl: "/audio/num01/01-intro.wav",
      speech:
        "Xin chào các bạn nhỏ! Mình là Catemy đây! Hôm nay chúng mình cùng học cách đếm đồ vật thật chính xác trong phạm vi 10 nhé!",
    },
    {
      id: "demo-apples",
      shortLabel: "2. Mẫu táo",
      tag: "Cảnh 2/8 · Cách đếm thẳng hàng",
      type: "DEMO_COUNT",
      theme: "mint",
      symbol: "🍎",
      count: 3,
      audioUrl: "/audio/num01/02-demo-apples.wav",
      // Measured acoustic speech peaks in 02-demo-apples.wav (11.88s)
      itemCueTimesSec: [5.65, 6.40, 7.00],
      totalCueTimeSec: 8.55,
      speech:
        "Bí kíp số 1: Chỉ từng quả táo từ trái sang phải nhé! Một... Hai... Ba! Số cuối cùng là 3, vậy có tất cả 3 quả táo!",
    },
    {
      id: "quiz-apples",
      shortLabel: "Hỏi 1",
      tag: "Điểm dừng 1 · Đến lượt em!",
      type: "QUIZ_CHOICE",
      theme: "mint",
      symbol: "🍎",
      count: 4,
      layout: "row",
      options: [3, 4, 5],
      answer: 4,
      audioPromptUrl: "/audio/num01/03-quiz1-prompt.wav",
      prompt: "Đến lượt em! Trên màn hình có mấy quả táo? Em bấm vào số đúng nhé!",
      audioCorrectUrl: "/audio/num01/03-quiz1-correct.wav",
      correctMsg: "Giỏi quá! Có tất cả 4 quả táo!",
      audioWrongUrl: "/audio/num01/03-quiz1-wrong.wav",
      wrongMsg:
        "Chưa đúng rồi, không sao đâu! Mình cùng đếm lại từng quả táo với Catemy nhé!",
      audioFixedUrl: "/audio/num01/03-quiz1-fixed.wav",
      fixedMsg: "Một, hai, ba, bốn! Có tất cả 4 quả táo đấy! Em nhớ chưa nào?",
      // Measured peaks in 03-quiz1-fixed.wav (6.50s)
      fixedItemCueTimesSec: [0.60, 1.05, 1.85, 2.30],
      fixedAnswerCueTimeSec: 3.45,
    },
    {
      id: "demo-stars",
      shortLabel: "4. Mẫu sao",
      tag: "Cảnh 4/8 · Đếm đồ vật xếp rải rác",
      type: "DEMO_SCATTERED",
      theme: "night",
      symbol: "⭐",
      positions: [
        { x: 12, y: 12 },
        { x: 46, y: 6 },
        { x: 78, y: 18 },
        { x: 26, y: 58 },
        { x: 64, y: 60 },
      ],
      audioUrl: "/audio/num01/04-demo-stars.wav",
      // Measured peaks in 04-demo-stars.wav (14.51s)
      itemCueTimesSec: [9.15, 9.90, 10.25, 10.75, 11.40],
      speech:
        "Khi các ngôi sao xếp rải rác, bí kíp số 2 là mỗi vật chỉ đếm một lần và đánh dấu luôn nhé! Một... Hai... Ba... Bốn... Năm! Có tất cả 5 ngôi sao!",
    },
    {
      id: "quiz-stars",
      shortLabel: "Hỏi 2",
      tag: "Điểm dừng 2 · Chạm đếm ngôi sao",
      type: "QUIZ_TAP_CHOICE",
      theme: "night",
      symbol: "⭐",
      positions: [
        { x: 10, y: 10 },
        { x: 44, y: 6 },
        { x: 78, y: 14 },
        { x: 16, y: 58 },
        { x: 50, y: 62 },
        { x: 80, y: 56 },
      ],
      options: [5, 6, 7],
      answer: 6,
      audioPromptUrl: "/audio/num01/05-quiz2-prompt.wav",
      prompt: "Em chạm vào từng ngôi sao để đánh dấu, rồi chọn số đúng nhé!",
      audioCorrectUrl: "/audio/num01/05-quiz2-correct.wav",
      correctMsg: "Tuyệt vời! Em không bỏ sót ngôi sao nào — có tất cả 6 ngôi sao!",
      audioWrongUrl: "/audio/num01/05-quiz2-wrong.wav",
      wrongMsg: "Ôi thiếu hoặc dư một chút rồi! Nhìn Catemy đánh dấu cùng em nhé!",
      audioFixedUrl: "/audio/num01/05-quiz2-fixed.wav",
      fixedMsg: "Một, hai, ba, bốn, năm, sáu! Vậy có tất cả 6 ngôi sao nhé!",
      // Measured peaks in 05-quiz2-fixed.wav (5.93s)
      fixedItemCueTimesSec: [0.50, 0.95, 1.45, 2.20, 2.65, 3.10],
      fixedAnswerCueTimeSec: 4.05,
    },
    {
      id: "demo-tray",
      shortLabel: "6. Khay & 0",
      tag: "Cảnh 6/8 · Lấy đủ số lượng & Số 0",
      type: "DEMO_TRAY",
      theme: "sky",
      symbol: "🔵",
      targetCount: 4,
      audioUrl: "/audio/num01/06-demo-tray.wav",
      // Measured peaks in 06-demo-tray.wav (15.30s)
      itemCueTimesSec: [4.85, 5.90, 6.90, 7.85],
      zeroCueTimeSec: 13.45,
      speech:
        "Khi cần lấy đủ 4 quả bóng vào khay, mình đếm 1, 2, 3, 4 rồi dừng lại ngay! Còn nếu trong khay không có quả bóng nào thì đó là số 0 đấy!",
    },
    {
      id: "quiz-flowers",
      shortLabel: "Hỏi 3",
      tag: "Điểm dừng 3 · Thử thách 7 bông hoa",
      type: "QUIZ_CHOICE",
      theme: "sunset",
      symbol: "🌸",
      count: 7,
      layout: "groups",
      groups: [4, 3],
      options: [6, 7, 8],
      answer: 7,
      audioPromptUrl: "/audio/num01/07-quiz3-prompt.wav",
      prompt: "Câu cuối rồi! Em đếm cả hai cụm xem có tất cả mấy bông hoa nhé!",
      audioCorrectUrl: "/audio/num01/07-quiz3-correct.wav",
      correctMsg: "Xuất sắc luôn! Có tất cả 7 bông hoa!",
      audioWrongUrl: "/audio/num01/07-quiz3-wrong.wav",
      wrongMsg: "Gần đúng rồi! Mình cùng đếm cả hai cụm hoa với Catemy nhé!",
      audioFixedUrl: "/audio/num01/07-quiz3-fixed.wav",
      fixedMsg: "Bên trái 4 bông, thêm bên phải 5, 6, 7! Tổng cộng là 7 bông hoa đấy!",
      // Measured peaks in 07-quiz3-fixed.wav (8.00s)
      fixedItemCueTimesSec: [0.75, 1.05, 1.35, 1.65, 3.20, 4.20, 5.25],
      fixedAnswerCueTimeSec: 6.15,
    },
    {
      id: "outro",
      shortLabel: "8. Tổng kết",
      tag: "Cảnh 8/8 · Chốt 3 bí kíp",
      type: "OUTRO",
      theme: "mint",
      tips: ["Chỉ từng đồ vật", "Đếm đúng 1 lần", "Nhớ số cuối cùng"],
      audioUrl: "/audio/num01/08-outro.wav",
      speech:
        "Em nhớ 3 bí kíp đếm giỏi nhé: Chỉ từng vật, đếm một lần, nhớ số cuối cùng! Bây giờ mình sẵn sàng luyện tập cùng Catemy rồi!",
    },
  ],
};

export type InteractiveLessonCatalogEntry = {
  key: string;
  code: string;
  title: string;
  lesson: InteractiveLessonScript;
};

export const INTERACTIVE_LESSON_CATALOG: InteractiveLessonCatalogEntry[] = [
  {
    key: "/interactive/num-01",
    code: "NUM-01",
    title: "Bài giảng tương tác: Đếm đối tượng trong phạm vi 10",
    lesson: NUM_01_INTERACTIVE_LESSON,
  },
];

const INTERACTIVE_BY_KEY: Record<string, InteractiveLessonScript> = {
  "/interactive/num-01": NUM_01_INTERACTIVE_LESSON,
  "num-01": NUM_01_INTERACTIVE_LESSON,
  "lesson-num-count": NUM_01_INTERACTIVE_LESSON,
};

export function getInteractiveLessonByKey(
  key?: string | null,
): InteractiveLessonScript | undefined {
  if (!key) return undefined;
  return INTERACTIVE_BY_KEY[key.trim().toLowerCase()];
}

export function getInteractiveLesson(
  lessonId: string,
): InteractiveLessonScript | undefined {
  return INTERACTIVE_BY_KEY[lessonId.trim().toLowerCase()];
}

export function findInteractiveLessonFromComponents(
  components: Array<{ type: string; url?: string }>,
): InteractiveLessonScript | undefined {
  for (const component of components) {
    if (component.type === "INTERACTIVE") {
      const matched = getInteractiveLessonByKey(component.url);
      if (matched) return matched;
    }
  }
  return undefined;
}
