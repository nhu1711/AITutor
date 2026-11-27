import type { Assessment, AssessmentQuestionSet, Exercise, Hint, LearningMaterial, Lesson } from "../../../types/learning";

const lesson = (number: string, title: string, prerequisite: string): Lesson => ({
  id: `lesson-num-${number}`, topicId: "topic-tens-units", code: `L-NUM-${number}`, title,
  summary: number === "09" ? "Nhận biết các số tròn chục và biểu diễn bằng bó que." : "Nhận biết hàng chục và hàng đơn vị của số có hai chữ số.", minutes: 14,
  skills: [{ role: "PRIMARY", skill: { id: `skill-num-${number}`, code: `NUM-${number}`, name: title, observableIndicator: number === "09" ? "Nhận biết và biểu diễn số tròn chục từ 10 đến 90." : "Phân tích và tạo số có hai chữ số từ các chục và đơn vị.", prerequisiteSkillIds: [prerequisite], learningOutcome: { id: "outcome-m1-n02", code: "M1-N02", description: "Nhận biết chục và đơn vị trong số có hai chữ số." } } }],
});
export const tensUnitsLessons = [lesson("09", "Nhận biết số tròn chục", "skill-num-08"), lesson("10", "Xác định chục và đơn vị", "skill-num-08")];
export const tensUnitsMaterials: LearningMaterial[] = tensUnitsLessons.map((item) => ({ id: `material-${item.id}`, lessonId: item.id, title: item.title, components: [{ type: "TEXT", text: item.summary }, { type: "TEXT", text: item.id.endsWith("09") ? "Một bó có 10 que. Hai bó là 20; ba bó là 30. Số tròn chục có chữ số 0 ở hàng đơn vị." : "Ví dụ số 34 gồm 3 chục và 4 đơn vị. Ba bó mười và bốn que rời tạo thành 34." }, { type: "TTS", text: item.summary }, { type: "VIDEO" }], video: { kind: "NONE" } }));

function sorting(id: string, values: number[]): Exercise {
  return { id, versionId: `${id}-v1`, code: id.toUpperCase(), representationId: "round-tens-sorting", skillId: "skill-num-09", type: "SORTING", title: "Phân loại số tròn chục", difficulty: "MEDIUM", instruction: "Xếp từng số vào nhóm phù hợp rồi nhấn Kiểm tra.", instructionTts: "Xếp từng số vào nhóm phù hợp rồi nhấn kiểm tra.", objects: values.map((value, index) => ({ id: `${id}-${index}`, label: `số ${value}`, symbol: String(value) })), sortingCategories: [{ id: "round", label: "Số tròn chục" }, { id: "other", label: "Không tròn chục" }], sortingCorrectCategoryByObjectId: Object.fromEntries(values.map((value, index) => [`${id}-${index}`, value % 10 === 0 ? "round" : "other"])) };
}
function matching(id: string, values: number[]): Exercise {
  return { id, versionId: `${id}-v1`, code: id.toUpperCase(), representationId: "round-tens-bundles", skillId: "skill-num-09", type: "MATCHING", title: "Nối bó chục với số", difficulty: "MEDIUM", instruction: "Đếm các bó chục và nối với thẻ số tương ứng.", instructionTts: "Đếm các bó chục và nối với thẻ số tương ứng.", objects: [], matchingPairs: values.map((value) => ({ leftId: `ten-units-${value}`, leftLabel: `${value / 10} bó một chục`, rightId: `number-${value}`, rightLabel: String(value) })) };
}
function placeValue(id: string, number: number, mode: "BUILD" | "DECOMPOSE"): Exercise {
  const instruction = mode === "BUILD" ? `Tạo số ${number} bằng bó chục và que đơn vị.` : `Số ${number} gồm mấy chục và mấy đơn vị?`;
  return { id, versionId: `${id}-v1`, code: id.toUpperCase(), representationId: `place-value-${mode.toLowerCase()}`, skillId: "skill-num-10", type: "PLACE_VALUE", title: mode === "BUILD" ? "Tạo số bằng que tính" : "Tìm chục và đơn vị", difficulty: "MEDIUM", instruction, instructionTts: instruction, objects: [], displayedNumber: number, placeValueMode: mode };
}
export const tensUnitsPractice: Exercise[] = [
  ...[[20, 35, 40, 71], [60, 14, 90, 58], [10, 82, 50, 49], [30, 46, 80, 27]].map((values, i) => sorting(`num09-p${i + 1}`, values)),
  ...[[20, 30, 40], [50, 70, 90], [10, 60, 80], [30, 50, 90]].map((values, i) => matching(`num09-p${i + 5}`, values)),
  ...[34, 40, 19, 90, 46, 52, 20, 78].map((value, i) => placeValue(`num10-p${i + 1}`, value, i < 4 ? "BUILD" : "DECOMPOSE")),
];
const sets: Record<string, Exercise[][]> = {
  "09": [[sorting("num09-a1", [10, 24, 70, 53]), matching("num09-a2", [10, 40, 80]), sorting("num09-a3", [20, 36, 90, 61]), matching("num09-a4", [20, 60, 90]), sorting("num09-a5", [50, 18, 30, 75])], [sorting("num09-b1", [30, 29, 80, 61]), matching("num09-b2", [30, 50, 70]), sorting("num09-b3", [40, 34, 60, 88]), matching("num09-b4", [10, 50, 90]), sorting("num09-b5", [70, 13, 20, 46])]],
  "10": [[27, 63, 50, 81, 36], [45, 71, 60, 23, 98]].map((numbers, set) => numbers.map((value, index) => placeValue(`num10-${set ? "b" : "a"}${index + 1}`, value, index % 2 ? "DECOMPOSE" : "BUILD"))),
};
export const tensUnitsAssessments: Assessment[] = tensUnitsLessons.map((item) => ({ id: `assessment-${item.skills[0]!.skill.id}`, lessonId: item.id, title: `Kiểm tra ${item.title.toLocaleLowerCase("vi-VN")}`, description: "Em hãy tự làm từng câu. Bài kiểm tra không có gợi ý.", exercises: sets[item.id.slice(-2)]![0]! }));
export const tensUnitsQuestionSets: Record<string, AssessmentQuestionSet[]> = Object.fromEntries(tensUnitsAssessments.map((item) => [item.id, sets[item.lessonId.slice(-2)]!.map((exercises, index) => ({ version: `${item.id}-set-${index + 1}`, exercises }))]));
export function tensUnitsHints(exercise: Exercise): Hint[] { const texts = exercise.skillId === "skill-num-09" ? ["Hãy quan sát chữ số hàng đơn vị.", "Số tròn chục có chữ số nào ở cuối?", "Đếm từng bó mười và đối chiếu với thẻ số.", "Kiểm tra còn que đơn vị rời hay không."] : ["Hãy nhìn hàng chục và hàng đơn vị.", "Mỗi bó có mười que tính.", "Đếm các bó mười rồi đếm các que rời.", "Đọc lại số và đối chiếu hai hàng."]; return texts.map((text, index) => ({ id: `${exercise.id}-hint-${index + 1}`, sequenceNumber: (index + 1) as Hint["sequenceNumber"], supportLevel: index === 0 ? "LOW" : index === 1 ? "MEDIUM" : "HIGH", text })); }
