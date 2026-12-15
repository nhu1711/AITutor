import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Exercise } from "../../../types/learning";
import { RoundTensSorting } from "./RoundTensSorting";
import { MathObjectArtwork } from "./MathObjectArtwork";

export function MatchingExercise({ exercise, pairs, onChange }: { exercise: Exercise; pairs: Array<{ leftId: string; rightId: string }>; onChange: (pairs: Array<{ leftId: string; rightId: string }>) => void }) {
  const [selectedLeft, setSelectedLeft] = useState<string>();
  const [dragging, setDragging] = useState<{ side: "left" | "right"; id: string; x: number; y: number; startX: number; startY: number; moved: boolean; targetId?: string }>();
  const boardRef = useRef<HTMLDivElement>(null);
  const leftRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const rightRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [anchors, setAnchors] = useState<Record<string, { x: number; y: number }>>({});
  const didDrag = useRef(false);
  const definitions = useMemo(() => exercise.matchingLeftCards ?? (exercise.matchingPairs ?? []).map((pair) => ({ id: pair.leftId, label: pair.leftLabel, visualCount: (() => { const value = /^ten-units-(\d+)$/.exec(pair.leftId); const n = value ? Number(value[1]) : undefined; return n === undefined ? undefined : { tens: Math.floor(n / 10), units: n % 10 }; })() })), [exercise.matchingLeftCards, exercise.matchingPairs]);
  const rightCards = useMemo(() => exercise.matchingRightCards ?? [...(exercise.matchingPairs ?? [])].reverse().map((pair) => ({ id: pair.rightId, label: pair.rightLabel })), [exercise.matchingRightCards, exercise.matchingPairs]);
  function chooseRight(rightId: string) {
    if (!selectedLeft) return;
    onChange([...pairs.filter((pair) => pair.leftId !== selectedLeft && pair.rightId !== rightId), { leftId: selectedLeft, rightId }]);
    setSelectedLeft(undefined);
  }
  function position(event: PointerEvent) { const rect = boardRef.current?.getBoundingClientRect(); return rect ? { x: event.clientX - rect.left, y: event.clientY - rect.top } : { x: 0, y: 0 }; }
  function targetAt(event: PointerEvent, side: "left" | "right") { const refs = side === "left" ? leftRefs.current : rightRefs.current; const board = boardRef.current?.getBoundingClientRect(); if (!board) return undefined; const point = position(event); let closest: string | undefined; let distance = 64; for (const [id, element] of Object.entries(refs)) { if (!element) continue; const rect = element.getBoundingClientRect(); if (event.clientX >= rect.left - 24 && event.clientX <= rect.right + 24 && event.clientY >= rect.top - 24 && event.clientY <= rect.bottom + 24) return id; const anchor = anchors[id]; if (anchor) { const d = Math.hypot(anchor.x - point.x, anchor.y - point.y); if (d < distance) { distance = d; closest = id; } } } return closest; }
  function startDrag(event: PointerEvent<HTMLButtonElement>, side: "left" | "right", id: string) { if (event.pointerType === "mouse" && event.button !== 0) return; event.currentTarget.setPointerCapture(event.pointerId); const point = position(event); didDrag.current = false; setDragging({ side, id, ...point, startX: point.x, startY: point.y, moved: false }); }
  function finishDrag(event: PointerEvent) { if (dragging) { const moved = dragging.moved || Math.hypot(position(event).x - dragging.startX, position(event).y - dragging.startY) > 8; const target = targetAt(event, dragging.side === "left" ? "right" : "left"); if (moved) didDrag.current = true; if (moved && target) { const leftId = dragging.side === "left" ? dragging.id : target; const rightId = dragging.side === "right" ? dragging.id : target; onChange([...pairs.filter((pair) => pair.leftId !== leftId && pair.rightId !== rightId), { leftId, rightId }]); setSelectedLeft(undefined); } } setDragging(undefined); }
  useLayoutEffect(() => { const measure = () => { const board = boardRef.current?.getBoundingClientRect(); if (!board) return; const next: Record<string, { x: number; y: number }> = {}; definitions.forEach((card) => { const left = leftRefs.current[card.id]?.getBoundingClientRect(); if (left) next[card.id] = { x: left.right - board.left, y: left.top + left.height / 2 - board.top }; }); rightCards.forEach((card) => { const right = rightRefs.current[card.id]?.getBoundingClientRect(); if (right) next[card.id] = { x: right.left - board.left, y: right.top + right.height / 2 - board.top }; }); setAnchors(next); }; measure(); const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined; if (boardRef.current) observer?.observe(boardRef.current); window.addEventListener("resize", measure); window.addEventListener("scroll", measure, true); return () => { observer?.disconnect(); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); }; }, [definitions, rightCards]);
  return <div ref={boardRef} className="matching-board" aria-label="Nối hình biểu diễn với thẻ số" onPointerMove={(event) => { if (!dragging) return; const point = position(event); setDragging({ ...dragging, ...point, moved: dragging.moved || Math.hypot(point.x - dragging.startX, point.y - dragging.startY) > 8, targetId: targetAt(event, dragging.side === "left" ? "right" : "left") }); }} onPointerUp={finishDrag} onPointerCancel={() => setDragging(undefined)}>
    <svg className="matching-board-lines" aria-hidden="true">{pairs.map((match) => { const from = anchors[match.leftId]; const to = anchors[match.rightId]; return from && to ? <path key={match.leftId} d={`M ${from.x} ${from.y} C ${from.x + 50} ${from.y}, ${to.x - 50} ${to.y}, ${to.x} ${to.y}`} /> : null; })}{dragging?.moved && anchors[dragging.id] ? <path className="matching-live-path" d={`M ${anchors[dragging.id].x} ${anchors[dragging.id].y} L ${dragging.x} ${dragging.y}`} /> : null}</svg>
    <div className="matching-column"><h2>Hình biểu diễn</h2>{definitions.map((card) => <button ref={(element) => { leftRefs.current[card.id] = element; }} key={card.id} type="button" className={`choice-button matching-card matching-representation ${selectedLeft === card.id ? "is-selected" : ""}`} aria-label={card.label} aria-pressed={selectedLeft === card.id} onPointerDown={(event) => startDrag(event, "left", card.id)} onClick={() => { if (!didDrag.current) setSelectedLeft(card.id); didDrag.current = false; }}>{card.visualCount ? <span className="matching-visual" aria-hidden="true">{Array.from({ length: card.visualCount.tens }, (_, i) => <span className="matching-bundle" key={i}>{Array.from({ length: 10 }, (_, j) => <i key={j} />)}</span>)}<span className="matching-units">{Array.from({ length: card.visualCount.units }, (_, i) => <i key={i} />)}</span></span> : <span>{card.label}</span>}<i className="match-anchor" /></button>)}</div>
    <div className="matching-column"><h2>Thẻ số</h2>{rightCards.map((card) => <button ref={(element) => { rightRefs.current[card.id] = element; }} key={card.id} type="button" className={`choice-button matching-card matching-number ${pairs.some((item) => item.rightId === card.id) || dragging?.targetId === card.id ? "is-selected" : ""}`} aria-label={`Nối với số ${card.label}`} onPointerDown={(event) => startDrag(event, "right", card.id)} onClick={() => { if (!didDrag.current) chooseRight(card.id); didDrag.current = false; }}><i className="match-anchor" />{card.label}</button>)}</div>
    <p role="status">{selectedLeft ? "Chọn thẻ số phù hợp." : `${pairs.length}/${definitions.length} cặp đã nối.`}</p>
  </div>;
}

export function SortingExercise({ exercise, values, onChange }: { exercise: Exercise; values: Record<string, string>; onChange: (values: Record<string, string>) => void }) {
  const categories = exercise.sortingCategories ?? [];
  if (exercise.skillId === "skill-num-08" && exercise.objects.length === 1) {
    const group = exercise.objects[0]!;
    const stickCount = exercise.targetCount ?? 0;
    return <section className="num08-classification" aria-label="Nhận biết một chục">
      <div className="num08-stick-stage"><div className="num08-sticks" aria-label={group.label}>{Array.from({ length: stickCount }, (_, index) => <span className={`num08-stick num08-stick-${index % 5}`} key={index} aria-hidden="true"><i /></span>)}</div><p>Em hãy chỉ từng que và đếm thật chậm nhé!</p></div>
      <div className="num08-choices" role="radiogroup" aria-label="Chọn đáp án phân loại nhóm que tính">{categories.map((category) => <button key={category.id} type="button" role="radio" aria-checked={values[group.id] === category.id} className={`choice-button ${values[group.id] === category.id ? "is-selected" : ""}`} onClick={() => onChange({ [group.id]: category.id })}>{category.label}</button>)}</div>
      <p className="num08-choice-status" role="status">{values[group.id] ? "Em đã chọn. Nhấn Kiểm tra để xem kết quả." : "Em hãy chạm vào một đáp án."}</p>
    </section>;
  }
  if (exercise.skillId === "skill-num-09") return <RoundTensSorting exercise={exercise} values={values} onChange={onChange} />;
  return <div className="drag-drop-exercise" aria-label="Phân loại đồ vật">
    <div className="exercise-object-board">{exercise.objects.map((object) => <div className="number-order-card" key={object.id}><strong className="math-art-slot"><MathObjectArtwork symbol={object.symbol} className="math-object-art is-sort" /></strong><span>{object.label}</span><div className="number-order-actions">{categories.map((category) => <button key={category.id} type="button" aria-pressed={values[object.id] === category.id} className={values[object.id] === category.id ? "is-selected" : ""} onClick={() => onChange({ ...values, [object.id]: category.id })}>{category.label}</button>)}</div></div>)}</div>
    <div className="drop-zone"><strong>Đã phân loại</strong>{categories.map((category) => <p key={category.id}>{category.label}: {Object.values(values).filter((value) => value === category.id).length}</p>)}</div>
  </div>;
}
