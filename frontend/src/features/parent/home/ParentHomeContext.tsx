import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { useQuery } from "@tanstack/react-query";
import { validateDateRange } from "../../teacher-parent/components";
import { parentApi } from "../api/parentApi";
import type { ParentChild } from "../../../types/parent";
import { presetRange, type RangePreset } from "./dates";

type ParentHome = {
  children: ParentChild[];
  childrenLoading: boolean;
  childrenError: unknown;
  studentId: number | null;
  child: ParentChild | undefined;
  selectChild: (studentId: number) => void;
  preset: RangePreset;
  setPreset: (preset: RangePreset) => void;
  custom: { from: string; to: string };
  setCustom: (range: { from: string; to: string }) => void;
  from: string;
  to: string;
  rangeError: string | null;
  catLine: string;
  setCatLine: (line: string) => void;
};

const Context = createContext<ParentHome | null>(null);
const STORAGE_KEY = "catemy.parent.child";

export function ParentHomeProvider({ children: content }: PropsWithChildren) {
  const list = useQuery({ queryKey: ["parent", "children"], queryFn: parentApi.children });
  const [studentId, setStudentId] = useState<number | null>(() => {
    const saved = Number(window.localStorage.getItem(STORAGE_KEY));
    return Number.isInteger(saved) && saved > 0 ? saved : null;
  });
  const [preset, setPreset] = useState<RangePreset>("7");
  const [custom, setCustom] = useState({ from: "", to: "" });
  const [catLine, setCatLine] = useState("");

  const children = useMemo(() => list.data ?? [], [list.data]);
  useEffect(() => {
    if (!list.data) return;
    if (!children.some((item) => item.studentId === studentId)) setStudentId(children[0]?.studentId ?? null);
  }, [list.data, children, studentId]);

  const range = presetRange(preset, custom);
  const rangeError = preset === "custom"
    ? (!range.from || !range.to ? "Chọn ngày bắt đầu và ngày kết thúc." : validateDateRange(range.from, range.to))
    : null;

  const value: ParentHome = {
    children,
    childrenLoading: list.isLoading,
    childrenError: list.error,
    studentId,
    child: children.find((item) => item.studentId === studentId),
    selectChild: (id) => { setStudentId(id); window.localStorage.setItem(STORAGE_KEY, String(id)); },
    preset, setPreset, custom, setCustom,
    from: range.from, to: range.to, rangeError,
    catLine, setCatLine,
  };
  return <Context.Provider value={value}>{content}</Context.Provider>;
}

export function useParentHome() {
  const value = useContext(Context);
  if (!value) throw new Error("useParentHome must be used inside ParentHomeProvider");
  return value;
}

/** Progress (skills, activities, assignments) and report for the selected child and range. */
export function useChildData() {
  const home = useParentHome();
  const enabled = home.studentId !== null && !home.rangeError;
  const progress = useQuery({
    queryKey: ["parent", "progress", home.studentId, home.from, home.to],
    queryFn: () => parentApi.progress(home.studentId ?? 0, home.from, home.to), enabled,
  });
  const report = useQuery({
    queryKey: ["parent", "report", home.studentId, home.from, home.to],
    queryFn: () => parentApi.report(home.studentId ?? 0, home.from, home.to), enabled,
  });
  const assignments = useQuery({
    queryKey: ["parent", "assignments", home.studentId],
    queryFn: () => parentApi.assignments(home.studentId ?? 0), enabled: home.studentId !== null,
  });
  return { ...home, progress, report, assignments };
}

/** Lets a page give the sidebar cat a line about what is on screen. */
export function useCatLine(line: string | null) {
  const { setCatLine } = useParentHome();
  useEffect(() => {
    if (line) setCatLine(line);
  }, [line, setCatLine]);
}
