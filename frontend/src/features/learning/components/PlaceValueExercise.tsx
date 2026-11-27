import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import type { Exercise } from "../../../types/learning";

type Value = { tens: number; units: number };
function Token({ kind, onAdd }: { kind: "tens" | "units"; onAdd: () => void }) {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({ id: kind });
  return <button ref={setNodeRef} type="button" className="place-token" style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined} onClick={onAdd} {...attributes} {...listeners} aria-label={kind === "tens" ? "Thêm hoặc kéo bó 10 que" : "Thêm hoặc kéo que đơn vị"}>{kind === "tens" ? <span className="matching-bundle" aria-hidden="true">{Array.from({ length: 10 }, (_, index) => <i key={index} />)}</span> : <span className="place-unit" aria-hidden="true" />}</button>;
}
function Zone({ kind, value, onRemove }: { kind: "tens" | "units"; value: number; onRemove: () => void }) {
  const { isOver, setNodeRef } = useDroppable({ id: `zone-${kind}` });
  const label = kind === "tens" ? "chục" : "đơn vị";
  return <div ref={setNodeRef} className={`place-zone ${isOver ? "is-over" : ""}`} aria-label={`Vùng ${label}`}><strong>{label}</strong><div className="place-objects" aria-hidden="true">{Array.from({ length: value }, (_, index) => kind === "tens" ? <span className="matching-bundle" key={index}>{Array.from({ length: 10 }, (_, i) => <i key={i} />)}</span> : <span className="place-unit" key={index} />)}</div><span>{value} {label}</span><button type="button" className="button secondary" disabled={value === 0} onClick={onRemove}>Bớt 1 {label}</button></div>;
}
export function PlaceValueExercise({ exercise, value, onChange }: { exercise: Exercise; value: Value; onChange: (value: Value) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  function add(kind: "tens" | "units", delta: number) { onChange({ ...value, [kind]: Math.max(0, Math.min(9, value[kind] + delta)) }); }
  function drop(event: DragEndEvent) { const kind = event.active.id; if ((kind === "tens" || kind === "units") && event.over?.id === `zone-${kind}`) add(kind, 1); }
  if (exercise.placeValueMode === "DECOMPOSE") return <div className="place-inputs">{(["tens", "units"] as const).map((kind) => <label key={kind}>{kind === "tens" ? "Hàng chục" : "Hàng đơn vị"}<input type="number" min={0} max={9} value={value[kind] < 0 ? "" : value[kind]} onChange={(event) => onChange({ ...value, [kind]: event.target.value === "" ? -1 : Number(event.target.value) })} /></label>)}</div>;
  return <DndContext sensors={sensors} onDragEnd={drop}><div className="place-exercise"><div className="place-source"><Token kind="tens" onAdd={() => add("tens", 1)} /><Token kind="units" onAdd={() => add("units", 1)} /></div><div className="place-zones"><Zone kind="tens" value={Math.max(0, value.tens)} onRemove={() => add("tens", -1)} /><Zone kind="units" value={Math.max(0, value.units)} onRemove={() => add("units", -1)} /></div></div></DndContext>;
}
