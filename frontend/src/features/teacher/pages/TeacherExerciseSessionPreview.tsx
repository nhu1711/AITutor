import { useState, type SyntheticEvent } from "react";
import type { Exercise } from "../../../types/learning";
import type { TeacherContentPreview } from "../../../types/teacher";
import { teacherPreviewExerciseSchema } from "../../../schemas/teacher";
import { ExerciseRenderer } from "../../learning/components/ExerciseRenderer";
import { ExerciseSessionFrame } from "../../learning/components/ExerciseSessionFrame";
import "./teacherExerciseSessionPreview.css";

export function TeacherExerciseSessionPreview({ preview, mode }: { preview: TeacherContentPreview; mode: "PRACTICE" | "ASSESSMENT" }) {
  const [index, setIndex] = useState(0);
  const question = preview.questions[index];
  const parsed = teacherPreviewExerciseSchema.safeParse(question?.question);
  if (!preview.questions.length) return <p>Chưa có câu hỏi để xem.</p>;
  if (!parsed.success) return <p role="alert">Không thể hiển thị câu hỏi này vì dữ liệu chưa đầy đủ.</p>;
  const exercise = parsed.data as Exercise;
  function protect(event: SyntheticEvent) {
    const target = event.target;
    if (target instanceof Element && !target.closest(".exercise-instruction")) {
      event.preventDefault(); event.stopPropagation();
    }
  }
  return <div className="session-v4-page tc-session-preview">
    <p>Chế độ xem trước · không lưu câu trả lời</p>
    <ExerciseSessionFrame mode={mode} title={preview.title} current={index + 1} total={preview.questions.length}
      flaggedQuestionIndexes={new Set()} onToggleCurrentFlag={() => undefined} onGoToQuestion={setIndex}
      navigation={<><button type="button" className="button secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}>←</button><button type="button" className="button" disabled={index === preview.questions.length - 1} onClick={() => setIndex(index + 1)}>→</button></>}>
      <div onClickCapture={protect} onPointerDownCapture={protect} onKeyDownCapture={(event) => {
        if (event.key !== "Tab") protect(event);
      }}>
        <ExerciseRenderer key={exercise.id} exercise={exercise} current={index + 1} total={preview.questions.length} showProgress={false} assessmentMode={mode === "ASSESSMENT"}/>
      </div>
    </ExerciseSessionFrame>
  </div>;
}
