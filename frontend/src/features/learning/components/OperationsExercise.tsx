import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useState } from "react";
import type { Exercise, ExerciseAnswer } from "../../../types/learning";
import { MathObjectArtwork } from "./MathObjectArtwork";

type Answer = Extract<ExerciseAnswer, { type: "OPS_ACTIVITY" }>;
export function initialOperationsAnswer(exercise: Exercise): Answer { return { type: "OPS_ACTIVITY", selectedIds: [], cells: Array(10).fill(null), position: exercise.operations?.left ?? 0, jumps: 0, value: null }; }

function Movable({ id, label, symbol, onMove }: { id: string; label: string; symbol: string; onMove: () => void }) {
  const { setNodeRef, attributes, listeners, isDragging } = useDraggable({ id });
  return <button ref={setNodeRef} type="button" className={`ops-object ${isDragging ? "is-dragging" : ""}`} onClick={onMove} {...attributes} {...listeners} aria-label={label}><MathObjectArtwork symbol={symbol} className="math-object-art is-ops" /></button>;
}
function DropArea({ children }: { children: React.ReactNode }) { const { setNodeRef, isOver } = useDroppable({ id: "ops-destination" }); return <div ref={setNodeRef} className={`ops-area ${isOver ? "is-over" : ""}`}>{children}</div>; }

export function OperationsExercise({ exercise, answer, onChange }: { exercise: Exercise; answer: Answer; onChange: (answer: Answer) => void }) {
  const data = exercise.operations;
  const [dragged, setDragged] = useState<string>();
  const [cellGroup, setCellGroup] = useState<"A" | "B">("A");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  if (!data) return null;
  const moving = data.mode === "ADD_OBJECTS" || data.mode === "REMOVE_OBJECTS" || data.mode === "GROUP_SPLIT";
  const availableCount = data.mode === "ADD_OBJECTS" ? data.right : data.left;
  const items = Array.from({ length: availableCount }, (_, index) => `item-${index + 1}`);
  function toggle(id: string) { onChange({ ...answer, selectedIds: answer.selectedIds.includes(id) ? answer.selectedIds.filter((item) => item !== id) : [...answer.selectedIds, id] }); }
  function drop(event: DragEndEvent) { const id = String(event.active.id); if (event.over?.id === "ops-destination" && items.includes(id) && !answer.selectedIds.includes(id)) toggle(id); setDragged(undefined); }
  return <div className="ops-exercise">
    {moving ? <DndContext sensors={sensors} onDragStart={(event) => setDragged(String(event.active.id))} onDragEnd={drop} onDragCancel={() => setDragged(undefined)}><div className="ops-workspace"><div className="ops-area" aria-label={data.mode === "ADD_OBJECTS" ? "Đồ vật để thêm" : "Đồ vật ban đầu"}>{items.filter((id) => !answer.selectedIds.includes(id)).map((id) => <Movable key={id} id={id} symbol={data.symbol} label={`Chuyển ${data.objectLabel}`} onMove={() => toggle(id)} />)}</div><DropArea><strong>{data.mode === "ADD_OBJECTS" ? "Nhóm của em" : "Đã lấy ra"}</strong><div>{data.mode === "ADD_OBJECTS" ? Array.from({ length: data.left }, (_, index) => <span className="ops-static" key={index} aria-label={data.objectLabel}><MathObjectArtwork symbol={data.symbol} className="math-object-art is-ops" /></span>) : null}{answer.selectedIds.map((id) => <button className="ops-object" key={id} type="button" onClick={() => toggle(id)} aria-label={`Đưa ${data.objectLabel} trở lại`}><MathObjectArtwork symbol={data.symbol} className="math-object-art is-ops" /></button>)}</div></DropArea></div><DragOverlay dropAnimation={null}>{dragged ? <span className="ops-static" aria-hidden="true"><MathObjectArtwork symbol={data.symbol} className="math-object-art is-ops" /></span> : null}</DragOverlay></DndContext> : null}
    {data.mode === "TEN_FRAME" ? <><div className="ops-group-select"><button type="button" aria-pressed={cellGroup === "A"} onClick={() => setCellGroup("A")}>Nhóm đầu</button><button type="button" aria-pressed={cellGroup === "B"} onClick={() => setCellGroup("B")}>Nhóm thêm</button></div><div className="ops-ten-frame" aria-label="Khung mười ô">{answer.cells.map((cell, index) => <button key={index} type="button" aria-label={`Ô ${index + 1}: ${cell === "A" ? "nhóm đầu" : cell === "B" ? "nhóm thêm" : "trống"}`} onClick={() => { const cells = [...answer.cells]; cells[index] = cell === cellGroup ? null : cellGroup; onChange({ ...answer, cells }); }}>{cell === "A" ? "●" : cell === "B" ? "◆" : ""}</button>)}</div></> : null}
    {data.mode === "NUMBER_LINE" ? <div className="ops-number-line"><div aria-label="Tia số">{Array.from({ length: 11 }, (_, index) => <span key={index} className={answer.position === index ? "is-current" : ""}>{index}</span>)}</div><button type="button" className="button secondary" disabled={answer.jumps >= data.right} onClick={() => onChange({ ...answer, position: answer.position + (data.operator === "+" ? 1 : -1), jumps: answer.jumps + 1 })}>Nhảy {data.operator === "+" ? "tiến" : "lùi"} một bước</button><span>Đã nhảy {answer.jumps} bước</span></div> : null}
    {data.mode === "CHOICE" ? <div className="choice-list" aria-label="Các đáp án">{exercise.options?.map((option) => <button key={option.id} type="button" className={`choice-button ${answer.value === exercise.options?.indexOf(option) ? "is-selected" : ""}`} aria-pressed={answer.value === exercise.options?.indexOf(option)} onClick={() => onChange({ ...answer, value: exercise.options?.indexOf(option) ?? null })}>{option.label}</button>)}</div> : <label className="ops-result">{moving || data.mode === "TEN_FRAME" ? "Có tất cả / còn lại bao nhiêu?" : "Kết quả"}<input type="number" inputMode="numeric" min={0} max={10} value={answer.value ?? ""} onChange={(event) => onChange({ ...answer, value: event.target.value === "" ? null : Number(event.target.value) })} /></label>}
  </div>;
}
