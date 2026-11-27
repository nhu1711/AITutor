import type { Assessment, AssessmentQuestionSet, Exercise, Hint, Lesson, LearningMaterial } from "../../../types/learning";

export const sequencingLesson: Lesson = {
  id: "lesson-num-order",
  topicId: "topic-num10",
  code: "L-NUM-ORDER",
  title: "Sắp thứ tự số trong phạm vi 10",
  summary: "Tìm số trước, số sau và sắp xếp các số.",
  minutes: 12,
  skills: [{
    role: "PRIMARY",
    skill: {
      id: "skill-num-04",
      code: "NUM-04",
      name: "Sắp thứ tự số trong phạm vi 10",
      prerequisiteSkillIds: ["skill-num-02"],
      observableIndicator: "Xác định số đứng trước, đứng sau, điền số còn thiếu và sắp xếp số từ 0 đến 10.",
      learningOutcome: { id: "outcome-m1-n01", code: "M1-N01", description: "Làm quen với các số trong phạm vi 10." },
    },
  }],
};

export const sequencingMaterial: LearningMaterial = {
  id: "material-num-order",
  lessonId: sequencingLesson.id,
  title: sequencingLesson.title,
  components: [
    { type: "TEXT", text: "Các số từ 0 đến 10 được xếp lần lượt trên tia số." },
    { type: "TEXT", text: "Số đứng trước nằm bên trái, số đứng sau nằm bên phải. Ví dụ: 3 đứng trước 4, 5 đứng sau 4." },
    { type: "TEXT", text: "Tìm số còn thiếu bằng cách đi từng vạch trên tia số: 3, 4, 5, 6." },
    { type: "TEXT", text: "Từ bé đến lớn: 2, 3, 4. Từ lớn đến bé: 4, 3, 2." },
  ],
  video: { kind: "NONE" },
};

function blank(id: string, sequence: (number | null)[], representation: string): Exercise {
  return {
    id, versionId: `${id}-v1`, representationId: representation, code: id.toUpperCase(),
    title: "Điền số còn thiếu", type: "FILL_BLANK", difficulty: "EASY",
    instruction: "Tìm số còn thiếu trong dãy.", instructionTts: "Tìm số còn thiếu trong dãy.",
    numberSequence: sequence, objects: [], skillId: "skill-num-04",
  };
}

function ordering(id: string, numbers: number[], direction: "ASCENDING" | "DESCENDING", representation: string): Exercise {
  const instruction = direction === "ASCENDING" ? "Sắp xếp từ bé đến lớn." : "Sắp xếp từ lớn đến bé.";
  return {
    id, versionId: `${id}-v1`, representationId: representation, code: id.toUpperCase(),
    title: "Sắp xếp các số", type: "ORDERING", difficulty: "MEDIUM",
    instruction, instructionTts: instruction, orderingNumbers: numbers,
    orderDirection: direction, objects: [], skillId: "skill-num-04",
  };
}

export const sequencingPractice: Exercise[] = [
  blank("num04-p01", [3, 4, null, 6], "sequence-ascending"),
  blank("num04-p02", [0, 1, null, 3], "sequence-ascending"),
  blank("num04-p03", [7, 8, null, 10], "sequence-ascending"),
  blank("num04-p04", [6, null, 8, 9], "sequence-ascending"),
  ordering("num04-p05", [3, 6, 4, 5], "ASCENDING", "cards-ascending"),
  ordering("num04-p06", [8, 5, 7, 6], "DESCENDING", "cards-descending"),
  ordering("num04-p07", [0, 2, 1, 3], "ASCENDING", "cards-ascending"),
  ordering("num04-p08", [10, 7, 9, 8], "ASCENDING", "cards-ascending"),
];

export const sequencingQuestionSets: AssessmentQuestionSet[] = [
  { version: "num04-set-a-v1", exercises: [
    blank("num04-a01", [1, 2, null, 4], "ascending-sequence"),
    blank("num04-a02", [9, 8, null, 6], "descending-sequence"),
    ordering("num04-a03", [2, 5, 3, 4], "ASCENDING", "ascending-cards"),
    ordering("num04-a04", [9, 6, 8, 7], "DESCENDING", "descending-cards"),
    blank("num04-a05", [null, 5, 6], "before-number"),
  ] },
  { version: "num04-set-b-v1", exercises: [
    blank("num04-b01", [2, null, 4, 5], "ascending-sequence"),
    blank("num04-b02", [10, null, 8, 7], "descending-sequence"),
    ordering("num04-b03", [4, 1, 3, 2], "ASCENDING", "ascending-cards"),
    ordering("num04-b04", [5, 8, 7, 6], "DESCENDING", "descending-cards"),
    blank("num04-b05", [8, 9, null], "after-number"),
  ] },
];

export const sequencingAssessment: Assessment = {
  id: "assessment-skill-num-04", lessonId: sequencingLesson.id,
  title: "Kiểm tra sắp thứ tự số trong phạm vi 10", description: "Em hãy tự làm từng câu nhé.",
  exercises: sequencingQuestionSets[0].exercises,
};

export function sequencingHints(exercise: Exercise): Hint[] {
  const sequenceValues = exercise.numberSequence?.filter((value): value is number => value !== null) ?? [];
  const decreasing = exercise.type === "ORDERING"
    ? exercise.orderDirection === "DESCENDING"
    : sequenceValues.length >= 2 && sequenceValues[0] > sequenceValues[1];
  const sequence = exercise.numberSequence?.filter((value): value is number => value !== null) ?? exercise.orderingNumbers ?? [];
  const start = Math.min(...sequence);
  const end = Math.max(...sequence);
  const messages = [
    "Em hãy nhìn quy luật số đứng trước, đứng sau.",
    decreasing ? "Khi đi từ lớn đến bé, số thay đổi như thế nào?" : "Khi đi từ bé đến lớn, số thay đổi như thế nào?",
    `Dùng tia số và đi từng vạch từ ${start} đến ${end}.`,
    "Đọc lại cả dãy và tìm chỗ chưa đúng thứ tự.",
  ];
  return messages.map((text, index) => ({
    id: `${exercise.id}-hint-${index + 1}`,
    sequenceNumber: (index + 1) as Hint["sequenceNumber"],
    supportLevel: index === 0 ? "LOW" : index === 1 ? "MEDIUM" : "HIGH",
    text,
  }));
}
