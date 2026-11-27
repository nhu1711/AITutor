import type {
  Assessment,
  AssessmentQuestionSet,
  Exercise,
  Grade,
  Hint,
  LearningMaterial,
  Lesson,
  Subject,
  Topic,
} from "../../../types/learning";
import { sequencingLesson, sequencingMaterial, sequencingPractice, sequencingHints } from "./numberSequencingData";
import { withinTwentyLessons, withinTwentyMaterials, withinTwentyPractice, withinTwentyTopic, withinTwentyHints, tensUnitsTopic } from "./withinTwentyData";
import { tensUnitsLessons, tensUnitsMaterials, tensUnitsHints, tensUnitsPractice } from "./tensUnitsData";
import { hundredTopic, hundredLessons, hundredMaterials, hundredPractice, hundredHints } from "./numbersToHundred";
import { operationsTopic, operationsLessons, operationsMaterials, operationsPractice, operationsHints } from "./operationsData";

export const grades: Grade[] = [
  {
    id: "grade-1",
    code: "1",
    name: "Lớp 1",
    description: "Khởi đầu hành trình làm quen với những con số.",
  },
];

export const subjects: Subject[] = [
  {
    id: "subject-math-1",
    gradeId: "grade-1",
    code: "MATH",
    name: "Toán",
    description: "Khám phá số, hình và phép tính qua các hoạt động trực quan.",
    available: true,
  },
];

export const topics: Topic[] = [
  {
    id: "topic-num10",
    subjectId: "subject-math-1",
    code: "TOP-NUM10",
    name: "Các số từ 0 đến 10",
    description: "Cùng quan sát, chỉ từng đồ vật và đếm thật chính xác.",
  },
  withinTwentyTopic,
  tensUnitsTopic,
  hundredTopic,
  operationsTopic,
];

export const lessons: Lesson[] = [
  {
    id: "lesson-num-count",
    topicId: "topic-num10",
    code: "L-NUM-COUNT",
    title: "Đếm đối tượng trong phạm vi 10",
    summary: "Chỉ từng đồ vật, đếm lần lượt rồi chọn số lượng phù hợp.",
    minutes: 12,
    skills: [
      {
        role: "PRIMARY",
        skill: {
          id: "skill-num-01",
          code: "NUM-01",
          name: "Đếm đối tượng trong phạm vi 10",
          observableIndicator:
            "Chỉ và đếm lần lượt mỗi đối tượng, sau đó nêu đúng số lượng không quá 10.",
          learningOutcome: {
            id: "outcome-m1-n01",
            code: "M1-N01",
            description: "Đếm đồ vật rời, kể cả khi vị trí được xáo trộn.",
          },
        },
      },
      {
        role: "SUPPORTING",
        skill: {
          id: "skill-num-02",
          code: "NUM-02",
          name: "Đọc số từ 0 đến 10",
          observableIndicator: "Nhận biết và đọc số.",
          learningOutcome: {
            id: "outcome-m1-n01",
            code: "M1-N01",
            description: "Làm quen với các số trong phạm vi 10.",
          },
        },
      },
      {
        role: "SUPPORTING",
        skill: {
          id: "skill-num-03",
          code: "NUM-03",
          name: "Viết/chọn ký hiệu số từ 0 đến 10",
          observableIndicator: "Viết các chữ số từ 0 đến 10.",
          learningOutcome: {
            id: "outcome-m1-n01",
            code: "M1-N01",
            description: "Làm quen với các số trong phạm vi 10.",
          },
        },
      },
    ],
  },
];

export const materials: LearningMaterial[] = [
  {
    id: "material-num-count",
    lessonId: "lesson-num-count",
    title: "Cùng đếm từng đồ vật",
    components: [
      { type: "TEXT", text: "Em hãy chỉ từng đồ vật và đếm thật chậm nhé." },
      {
        type: "TTS",
        text: "Chỉ từng đồ vật, đếm lần lượt, rồi nói số cuối cùng.",
      },
      { type: "VIDEO" },
    ],
    video: { kind: "NONE" },
  },
];

for (const [index, id, title, summary] of [
  [1, "lesson-num-read", "Đọc số từ 0 đến 10", "Nhìn số và đọc thành tiếng."],
  [2, "lesson-num-write", "Viết/chọn ký hiệu số từ 0 đến 10", "Tập viết chữ số trên bảng."],
] as const) {
  const skill = lessons[0]?.skills[index]?.skill;
  if (!skill) continue;
  lessons.push({
    id,
    topicId: "topic-num10",
    code: id.toUpperCase(),
    title,
    summary,
    minutes: 10,
    skills: [{ role: "PRIMARY", skill }],
  });
  materials.push({
    id: `material-${id}`,
    lessonId: id,
    title,
    components: [
      { type: "TEXT", text: summary },
      {
        type: "TEXT",
        text:
          index === 1
            ? "Làm quen với các số: 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10. Nhấn micro và đọc rõ số em nhìn thấy."
            : "Quan sát hình dạng chữ số, rồi dùng chuột hoặc ngón tay viết vào ô. Chọn Xóa và viết lại khi cần.",
      },
    ],
    video: { kind: "NONE" },
  });
}

lessons.push(sequencingLesson);
materials.push(sequencingMaterial);
lessons.push(...withinTwentyLessons);
materials.push(...withinTwentyMaterials);
lessons.push(...tensUnitsLessons);
materials.push(...tensUnitsMaterials);
lessons.push(...hundredLessons);
materials.push(...hundredMaterials);
lessons.push(...operationsLessons);
materials.push(...operationsMaterials);

const objects = (
  prefix: string,
  count: number,
  symbol: string,
  label: string,
) =>
  Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index + 1}`,
    label,
    symbol,
  }));

export const recognitionPracticeExercises: Exercise[] = [
  {
    id: "exercise-n02-speak-8",
    versionId: "exercise-n02-speak-8-v1",
    representationId: "spoken-digit-8",
    code: "EX-N02-SPEAK-8",
    title: "Em đọc số",
    type: "SPEAK_NUMBER",
    difficulty: "EASY",
    instruction: "Nhìn chữ số rồi đọc vào micro nhé.",
    instructionTts: "Nhìn chữ số rồi đọc vào micro nhé.",
    displayedNumber: 8,
    objects: [],
    skillId: "skill-num-02",
  },
  {
    id: "exercise-n03-write-5",
    versionId: "exercise-n03-write-5-v1",
    representationId: "handwritten-digit-5",
    code: "EX-N03-WRITE-5",
    title: "Em tập viết số",
    type: "WRITE_NUMBER",
    difficulty: "EASY",
    instruction: "Hãy viết số 5 vào ô bên dưới.",
    instructionTts: "Hãy viết số năm vào ô bên dưới.",
    displayedNumber: 5,
    objects: [],
    skillId: "skill-num-03",
  },
];

export const practiceExercises: Exercise[] = [
  {
    id: "exercise-n01-01",
    versionId: "exercise-n01-01-v1",
    representationId: "apple-row",
    code: "EX-N01-01",
    title: "Cùng đếm quả táo",
    type: "MULTIPLE_CHOICE",
    difficulty: "EASY",
    instruction: "Có bao nhiêu quả táo? Hãy chỉ từng quả rồi chọn đáp án.",
    instructionTts: "Có bao nhiêu quả táo? Hãy chỉ từng quả rồi chọn đáp án.",
    objects: objects("apple", 3, "🍎", "quả táo"),
    options: [
      { id: "two", label: "2" },
      { id: "three", label: "3" },
      { id: "four", label: "4" },
    ],
    skillId: "skill-num-01",
  },
  {
    id: "exercise-n01-02",
    versionId: "exercise-n01-02-v1",
    representationId: "star-scatter",
    code: "EX-N01-02",
    title: "Chạm đếm ngôi sao",
    type: "TAP_TO_COUNT",
    difficulty: "EASY",
    instruction: "Chạm từng ngôi sao, rồi chọn số lượng.",
    instructionTts: "Chạm từng ngôi sao, rồi chọn số lượng.",
    objects: objects("star", 5, "⭐", "ngôi sao"),
    options: [4, 5, 6].map((count) => ({ id: `count-${count}`, label: String(count) })),
    skillId: "skill-num-01",
  },
  {
    id: "exercise-n01-03",
    versionId: "exercise-n01-03-v1",
    representationId: "ball-tray",
    code: "EX-N01-03",
    title: "Kéo đồ vật vào khay",
    type: "DRAG_DROP",
    difficulty: "EASY",
    instruction: "Kéo đúng 4 quả bóng vào khay.",
    instructionTts: "Đếm 4 quả bóng rồi đưa chúng vào khay.",
    objects: objects("ball", 6, "🔵", "quả bóng"),
    dropZoneLabel: "Khay của em",
    targetCount: 4,
    skillId: "skill-num-01",
  },
  {
    id: "exercise-n01-04",
    versionId: "exercise-n01-04-v1",
    representationId: "fish-two-rows",
    code: "EX-N01-04",
    title: "Cùng đếm con cá",
    type: "MULTIPLE_CHOICE",
    difficulty: "MEDIUM",
    instruction: "Đếm tất cả những con cá ở hai hàng rồi chọn đáp án.",
    instructionTts: "Đếm tất cả những con cá ở hai hàng rồi chọn đáp án.",
    objects: objects("fish", 6, "🐟", "con cá"),
    options: [
      { id: "five", label: "5" },
      { id: "six", label: "6" },
      { id: "seven", label: "7" },
    ],
    skillId: "skill-num-01",
  },
  {
    id: "exercise-n01-05",
    versionId: "exercise-n01-05-v1",
    representationId: "star-scatter-large",
    code: "EX-N01-05",
    title: "Chạm đếm các ngôi sao",
    type: "TAP_TO_COUNT",
    difficulty: "MEDIUM",
    instruction: "Chạm từng ngôi sao, rồi chọn số lượng.",
    instructionTts: "Chạm từng ngôi sao, rồi chọn số lượng.",
    objects: objects("mixed-star", 7, "⭐", "ngôi sao"),
    options: [6, 7, 8].map((count) => ({ id: `count-${count}`, label: String(count) })),
    skillId: "skill-num-01",
  },
  {
    id: "exercise-n01-06",
    versionId: "exercise-n01-06-v1",
    representationId: "tomato-tray",
    code: "EX-N01-06",
    title: "Kéo đồ vật vào khay",
    type: "DRAG_DROP",
    difficulty: "HARD",
    instruction: "Kéo đúng 9 quả cà chua vào khay của em.",
    instructionTts: "Đếm 9 quả cà chua rồi đưa chúng vào khay.",
    objects: objects("tomato", 11, "🍅", "quả cà chua"),
    dropZoneLabel: "Khay của em",
    targetCount: 9,
    skillId: "skill-num-01",
  },
  {
    id: "exercise-n01-07",
    versionId: "exercise-n01-07-v1",
    representationId: "flower-two-groups",
    code: "EX-N01-07",
    title: "Cùng đếm đồ vật",
    type: "MULTIPLE_CHOICE",
    difficulty: "HARD",
    instruction: "Có hai nhóm đồ vật. Hãy đếm cả hai nhóm rồi chọn đáp án.",
    instructionTts: "Hãy đếm cả hai nhóm đồ vật rồi chọn đáp án.",
    objects: objects("flower", 10, "🌼", "bông hoa"),
    options: [
      { id: "nine", label: "9" },
      { id: "ten", label: "10" },
      { id: "eleven", label: "11" },
    ],
    skillId: "skill-num-01",
  },
];


const assessmentExercise = (
  id: string,
  title: string,
  type: Exercise["type"],
  count: number,
  symbol: string,
  label: string,
): Exercise => ({
  id,
  versionId: `${id}-v1`,
  representationId: `${type.toLowerCase()}-${symbol}-${count}`,
  code: id.toUpperCase(),
  title,
  type,
  difficulty: "MEDIUM",
  instruction:
    type === "DRAG_DROP"
      ? `Đưa đủ ${count} ${label} vào khay, rồi nhấn Kiểm tra.`
      : type === "TAP_TO_COUNT"
        ? `Chạm từng ${label}, rồi chọn số lượng.`
        : `Đếm tất cả ${label} rồi chọn đáp án đúng.`,
  instructionTts:
    type === "DRAG_DROP"
      ? `Hãy đếm ${count} ${label} rồi đưa vào khay.`
      : type === "TAP_TO_COUNT"
        ? `Chạm từng ${label}, rồi chọn số lượng.`
        : `Hãy đếm các ${label} rồi chọn đáp án.`,
  objects: objects(id, type === "DRAG_DROP" ? count + 2 : count, symbol, label),
  options:
    type === "MULTIPLE_CHOICE" || type === "TAP_TO_COUNT"
      ? [
          { id: `count-${count - 1}`, label: String(count - 1) },
          { id: `count-${count}`, label: String(count) },
          { id: `count-${count + 1}`, label: String(count + 1) },
        ]
      : undefined,
  dropZoneLabel: type === "DRAG_DROP" ? "Khay kiểm tra" : undefined,
  targetCount: type === "DRAG_DROP" ? count : undefined,
  skillId: "skill-num-01",
});

export const assessment: Assessment = {
  id: "assessment-num-01-a",
  lessonId: "lesson-num-count",
  title: "Kiểm tra đếm đối tượng trong phạm vi 10",
  description: "Em sẽ làm 5 nhiệm vụ độc lập. Bài kiểm tra không có gợi ý.",
  exercises: [
    assessmentExercise(
      "asmt-n01-01",
      "Cùng đếm bông hoa",
      "MULTIPLE_CHOICE",
      4,
      "🌷",
      "bông hoa",
    ),
    assessmentExercise(
      "asmt-n01-02",
      "Chạm đếm con bướm",
      "TAP_TO_COUNT",
      6,
      "🦋",
      "con bướm",
    ),
    assessmentExercise(
      "asmt-n01-03",
      "Cùng đếm hình tròn",
      "MULTIPLE_CHOICE",
      8,
      "🔴",
      "hình tròn",
    ),
    assessmentExercise(
      "asmt-n01-04",
      "Kéo đồ vật vào khay",
      "DRAG_DROP",
      9,
      "🟣",
      "đồ vật",
    ),
    assessmentExercise(
      "asmt-n01-05",
      "Chạm đếm ngôi sao",
      "TAP_TO_COUNT",
      10,
      "⭐",
      "ngôi sao",
    ),
  ],
};

export const assessmentQuestionSets: AssessmentQuestionSet[] = [
  {
    version: "num01-assessment-set-a",
    exercises: assessment.exercises,
  },
  {
    version: "num01-assessment-set-b",
    exercises: [
      assessmentExercise(
        "asmt-n01-b-01",
        "Cùng đếm chiếc lá",
        "MULTIPLE_CHOICE",
        5,
        "🍃",
        "chiếc lá",
      ),
      assessmentExercise(
        "asmt-n01-b-02",
        "Chạm đếm quả bóng",
        "TAP_TO_COUNT",
        7,
        "⚽",
        "quả bóng",
      ),
      assessmentExercise(
        "asmt-n01-b-03",
        "Kéo khối hình vào khay",
        "DRAG_DROP",
        8,
        "🟦",
        "khối hình",
      ),
      assessmentExercise(
        "asmt-n01-b-04",
        "Cùng đếm bông hoa",
        "MULTIPLE_CHOICE",
        6,
        "🌻",
        "bông hoa",
      ),
      assessmentExercise(
        "asmt-n01-b-05",
        "Chạm đếm con cá",
        "TAP_TO_COUNT",
        9,
        "🐠",
        "con cá",
      ),
    ],
  },
];

export const recognitionAssessments: Assessment[] =
  recognitionPracticeExercises.map((template) => ({
    id: `assessment-${template.skillId}`,
    lessonId:
      template.type === "SPEAK_NUMBER" ? "lesson-num-read" : "lesson-num-write",
    title:
      template.type === "SPEAK_NUMBER" ? "Kiểm tra đọc số từ 0 đến 10" : "Kiểm tra viết/chọn ký hiệu số từ 0 đến 10",
    description: "Em hãy tự làm từng câu nhé.",
    exercises: Array.from({ length: 11 }, (_, number) => ({
      ...template,
      id: `assessment-${template.skillId}-${number}`,
      versionId: `assessment-${template.skillId}-${number}-v1`,
      representationId: `${template.type}-${number}`,
      displayedNumber: number,
      instruction:
        template.type === "WRITE_NUMBER"
          ? `Hãy viết số ${number} vào ô bên dưới.`
          : template.instruction,
      instructionTts:
        template.type === "WRITE_NUMBER"
          ? `Hãy viết số ${number} vào ô bên dưới.`
          : template.instructionTts,
    })),
  }));

for (const template of [...recognitionPracticeExercises]) {
  for (let number = 0; number <= 10; number += 1) {
    if (number === template.displayedNumber) continue;
    const id = `${template.skillId}-${template.type.toLowerCase()}-${number}`;
    recognitionPracticeExercises.push({
      ...template,
      id,
      versionId: `${id}-v1`,
      code: id.toUpperCase(),
      representationId: `${template.type.toLowerCase()}-${number}`,
      displayedNumber: number,
      instruction: template.type === "WRITE_NUMBER" ? `Hãy viết số ${number} vào ô bên dưới.` : template.instruction,
      instructionTts: template.type === "WRITE_NUMBER" ? `Hãy viết số ${number} vào ô bên dưới.` : template.instructionTts,
    });
  }
}

export const hintsByExerciseId: Record<string, Hint[]> = Object.fromEntries(
  [...practiceExercises, ...recognitionPracticeExercises].map((exercise) => [
    exercise.id,
    [
      {
        id: `${exercise.id}-hint-1`,
        sequenceNumber: 1,
        supportLevel: "LOW",
        text:
          exercise.type === "SPEAK_NUMBER"
            ? "Hãy nhìn kỹ chữ số rồi đọc rõ vào micro."
            : exercise.type === "WRITE_NUMBER"
              ? "Hãy viết chậm từng nét trong ô."
              : "Hãy chỉ vào từng đồ vật khi em đếm.",
      },
      {
        id: `${exercise.id}-hint-2`,
        sequenceNumber: 2,
        supportLevel: "LOW",
        text:
          exercise.type === "SPEAK_NUMBER"
            ? "Đưa micro lại gần và thử nói lại nhé."
            : exercise.type === "WRITE_NUMBER"
              ? "Em có thể xóa để viết lại."
              : "Mỗi đồ vật chỉ được đếm một lần thôi nhé.",
      },
      {
        id: `${exercise.id}-hint-3`,
        sequenceNumber: 3,
        supportLevel: "MEDIUM",
        text:
          exercise.type === "SPEAK_NUMBER"
            ? "Hãy nói một số duy nhất."
            : exercise.type === "WRITE_NUMBER"
              ? "Quan sát hình dạng chữ số trước khi viết."
              : "Đếm chậm từ 1, rồi nói số cuối cùng em vừa đếm.",
      },
      {
        id: `${exercise.id}-hint-4`,
        sequenceNumber: 4,
        supportLevel: "HIGH",
        text:
          exercise.type === "SPEAK_NUMBER"
            ? "Em hãy thử phát âm một lần nữa nhé."
            : exercise.type === "WRITE_NUMBER"
              ? "Em hãy viết lại chữ số thật rõ nhé."
              : `Hãy kiểm tra lại: có ${exercise.objects.length} ${exercise.objects[0]?.label ?? "đồ vật"}.`,
      },
    ],
  ]),
);

for (const exercise of sequencingPractice) {
  hintsByExerciseId[exercise.id] = sequencingHints(exercise);
}
for (const exercise of withinTwentyPractice) {
  hintsByExerciseId[exercise.id] = withinTwentyHints(exercise);
}
for (const exercise of tensUnitsPractice) hintsByExerciseId[exercise.id] = tensUnitsHints(exercise);
for (const exercise of hundredPractice) hintsByExerciseId[exercise.id] = hundredHints(exercise);
for (const exercise of operationsPractice) hintsByExerciseId[exercise.id] = operationsHints(exercise);
