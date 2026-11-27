import type { Exercise } from "../../../types/learning";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";

export function FillBlankExercise({ exercise, value, onChange }: {
  exercise: Exercise;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="number-sequence" aria-label={exercise.numberSequence ? "Dãy số" : "Điền số"}>
      {exercise.visualCount ? <div className="matching-visual" aria-label="Quan sát các bó chục và que rời">{Array.from({ length: exercise.visualCount.tens }, (_, index) => <span className="matching-bundle" key={index} aria-hidden="true">{Array.from({ length: 10 }, (_, i) => <i key={i} />)}</span>)}<span className="matching-units" aria-hidden="true">{Array.from({ length: exercise.visualCount.units }, (_, index) => <i key={index} />)}</span></div> : null}
      {!exercise.numberSequence ? <input aria-label="Số cần điền" type="number" inputMode="numeric" min={0} max={100} step={1} value={value} onChange={(event) => onChange(event.target.value)} /> : null}
      {exercise.numberSequence?.map((number, index) => number === null ? (
        <input
          key={index}
          aria-label="Số còn thiếu"
          type="number"
          inputMode="numeric"
          min={0}
          max={exercise.skillId === "skill-num-04" ? 10 : 20}
          step={1}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : <span key={index} className="number-sequence-card">{number}</span>)}
    </div>
  );
}

export function OrderingExercise({ numbers, onChange }: {
  numbers: number[];
  onChange: (numbers: number[]) => void;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  function move(index: number, delta: number) {
    const next = [...numbers];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }
  return (
    <DndContext sensors={sensors} onDragEnd={(event: DragEndEvent) => { const from = numbers.indexOf(Number(event.active.id)); const to = numbers.indexOf(Number(event.over?.id)); if (from < 0 || to < 0 || from === to) return; const next = [...numbers]; const [value] = next.splice(from, 1); next.splice(to, 0, value); onChange(next); }}><div className="number-sequence" aria-label="Thứ tự các số">
      {numbers.map((number, index) => (
        <OrderingCard key={number} number={number} index={index} total={numbers.length} move={move} />
      ))}
    </div></DndContext>
  );
}

function OrderingCard({ number, index, total, move }: { number: number; index: number; total: number; move: (index: number, delta: number) => void }) {
  const draggable = useDraggable({ id: String(number) });
  const droppable = useDroppable({ id: String(number) });
  return <div ref={droppable.setNodeRef} className="number-order-card"><button ref={draggable.setNodeRef} className="number-order-drag" type="button" {...draggable.attributes} {...draggable.listeners} aria-label={`Kéo số ${number}`} style={draggable.transform ? { transform: `translate3d(${draggable.transform.x}px, ${draggable.transform.y}px, 0)` } : undefined}>{number}</button><div className="number-order-actions"><button type="button" aria-label={`Đưa số ${number} sang trái`} disabled={index === 0} onClick={() => move(index, -1)}>←</button><button type="button" aria-label={`Đưa số ${number} sang phải`} disabled={index === total - 1} onClick={() => move(index, 1)}>→</button></div></div>;
}

export function NumberLine() {
  return (
    <svg className="number-line" viewBox="0 0 690 80" role="img" aria-label="Tia số từ 0 đến 10">
      <line x1="30" y1="30" x2="655" y2="30" stroke="currentColor" strokeWidth="3" />
      <path d="M 645 22 L 655 30 L 645 38" fill="none" stroke="currentColor" strokeWidth="3" />
      {Array.from({ length: 11 }, (_, number) => (
        <g key={number}>
          <line x1={40 + number * 60} y1="22" x2={40 + number * 60} y2="38" stroke="currentColor" strokeWidth="3" />
          <text x={40 + number * 60} y="65" textAnchor="middle">{number}</text>
        </g>
      ))}
    </svg>
  );
}
