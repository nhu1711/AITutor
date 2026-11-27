import { useState } from "react";
import { DndContext, DragOverlay, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import type { Exercise } from "../../../types/learning";

function NumberCard({ item, selected, onSelect }: { item: Exercise["objects"][number]; selected: boolean; onSelect: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: item.id });
  return <button ref={setNodeRef} type="button" className={`round-sort-number ${selected ? "is-selected" : ""} ${isDragging ? "is-dragging" : ""}`} onClick={onSelect} {...attributes} {...listeners} aria-label={`Chọn hoặc kéo ${item.label}`} aria-pressed={selected}>{item.symbol}</button>;
}
function CategoryZone({ id, label, items, selectedId, onChoose, onSelect }: { id: string; label: string; items: Exercise["objects"]; selectedId?: string; onChoose: () => void; onSelect: (id: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <div ref={setNodeRef} className={`round-sort-zone ${isOver ? "is-over" : ""}`}><button type="button" className="round-sort-zone-button" onClick={onChoose} disabled={!selectedId} aria-label={`Đưa thẻ đã chọn vào ${label}`}><strong>{label}</strong><span className="round-sort-zone-hint">{items.length ? `${items.length} thẻ` : "Thả thẻ vào đây"}</span></button><div className="round-sort-zone-items">{items.map((item) => <NumberCard key={item.id} item={item} selected={selectedId === item.id} onSelect={() => onSelect(item.id)} />)}</div></div>;
}
export function RoundTensSorting({ exercise, values, onChange }: { exercise: Exercise; values: Record<string, string>; onChange: (values: Record<string, string>) => void }) {
  const [selectedId, setSelectedId] = useState<string>();
  const [draggedId, setDraggedId] = useState<string>();
  const categories = exercise.sortingCategories ?? [];
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  function assign(item: string, category: string) { if (exercise.objects.some((entry) => entry.id === item) && categories.some((entry) => entry.id === category)) { onChange({ ...values, [item]: category }); setSelectedId(undefined); } }
  function start(event: DragStartEvent) { setDraggedId(String(event.active.id)); }
  function drop(event: DragEndEvent) { if (event.over) assign(String(event.active.id), String(event.over.id)); setDraggedId(undefined); }
  const active = exercise.objects.find((item) => item.id === draggedId);
  return <DndContext sensors={sensors} onDragStart={start} onDragEnd={drop} onDragCancel={() => setDraggedId(undefined)}><div className="round-sort" aria-label="Phân loại số"><div className="round-sort-cards" aria-label="Thẻ chưa phân loại">{exercise.objects.filter((item) => !values[item.id]).map((item) => <NumberCard key={item.id} item={item} selected={selectedId === item.id} onSelect={() => setSelectedId((current) => current === item.id ? undefined : item.id)} />)}</div><div className="round-sort-zones">{categories.map((category) => <CategoryZone key={category.id} id={category.id} label={category.label} items={exercise.objects.filter((item) => values[item.id] === category.id)} selectedId={selectedId} onChoose={() => selectedId && assign(selectedId, category.id)} onSelect={(id) => setSelectedId((current) => current === id ? undefined : id)} />)}</div><p className="round-sort-status" role="status">{selectedId ? "Chọn khay cho thẻ vừa chọn." : `Đã xếp ${Object.keys(values).length}/${exercise.objects.length} thẻ.`}</p></div><DragOverlay dropAnimation={null}>{active ? <div className="round-sort-number round-sort-overlay">{active.symbol}</div> : null}</DragOverlay></DndContext>;
}
