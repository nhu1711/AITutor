import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { useState } from "react";
import type { Exercise } from "../../../types/learning";

function Sign({ sign, selected, onSelect }: { sign: string; selected: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: sign });
  return <button ref={setNodeRef} type="button" className={`choice-button compare-sign ${selected ? "is-selected" : ""} ${isDragging ? "is-dragging" : ""}`} onClick={onSelect} {...attributes} {...listeners} aria-label={`Chọn hoặc kéo dấu ${sign}`} aria-pressed={selected}>{sign}</button>;
}
function SignZone({ selected }: { selected?: string }) { const { setNodeRef, isOver } = useDroppable({ id: "compare-zone" }); return <div ref={setNodeRef} className={`compare-zone ${isOver ? "is-over" : ""}`} aria-label="Vị trí dấu so sánh">{selected ?? "?"}</div>; }
export function CompareExercise({ exercise, selected, onSelect }: { exercise: Exercise; selected?: string; onSelect: (id: string) => void }) {
  const [dragged, setDragged] = useState<string>();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const [left, right] = exercise.comparisonNumbers ?? [0, 0];
  function end(event: DragEndEvent) { if (event.over?.id === "compare-zone") onSelect(String(event.active.id)); setDragged(undefined); }
  return <DndContext sensors={sensors} onDragStart={(event: DragStartEvent) => setDragged(String(event.active.id))} onDragEnd={end} onDragCancel={() => setDragged(undefined)}><div className="compare-board"><div className="number-sequence" aria-label="Hai số cần so sánh"><span className="number-sequence-card">{left}</span><SignZone selected={selected} /><span className="number-sequence-card">{right}</span></div><div className="choice-list" aria-label="Các dấu so sánh">{exercise.options?.map((option) => <Sign key={option.id} sign={option.id} selected={selected === option.id} onSelect={() => onSelect(option.id)} />)}</div></div><DragOverlay dropAnimation={null}>{dragged ? <div className="compare-overlay" aria-hidden="true">{dragged}</div> : null}</DragOverlay></DndContext>;
}
