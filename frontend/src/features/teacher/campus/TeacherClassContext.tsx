import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../../app/auth";
import { teacherApi } from "../api/teacherApi";
import type { TeacherClass } from "../../../types/teacher";

const STORAGE_KEY = "catemy-teacher-class";

type Selection = {
  classId: number | null;
  setClassId: (id: number | null) => void;
  classes: TeacherClass[];
  classesLoading: boolean;
  classesError: unknown;
  pendingApproval: boolean;
};

const TeacherClassContext = createContext<Selection | null>(null);

export function usePendingApproval() {
  const { profile } = useAuth();
  return Boolean(profile?.teacherApprovalStatus) && profile?.teacherApprovalStatus !== "APPROVED";
}

function readStored() {
  try {
    const value = Number(sessionStorage.getItem(STORAGE_KEY));
    return Number.isInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

/** The class picked in the campus header, shared by every Teacher page. */
export function TeacherClassProvider({ children }: PropsWithChildren) {
  const pendingApproval = usePendingApproval();
  const classes = useQuery({ queryKey: ["teacher", "classes"], queryFn: teacherApi.classes, enabled: !pendingApproval });
  const [classId, setClassIdState] = useState<number | null>(readStored);

  const list = classes.data ?? [];
  useEffect(() => {
    if (!classes.data) return;
    if (classes.data.length === 0) { if (classId !== null) setClassIdState(null); return; }
    if (classId === null || !classes.data.some((item) => item.id === classId)) setClassIdState(classes.data[0].id);
  }, [classes.data, classId]);

  const setClassId = useCallback((id: number | null) => {
    setClassIdState(id);
    try { if (id === null) sessionStorage.removeItem(STORAGE_KEY); else sessionStorage.setItem(STORAGE_KEY, String(id)); } catch { /* storage off */ }
  }, []);

  return (
    <TeacherClassContext.Provider value={{
      classId, setClassId, classes: list, classesLoading: classes.isLoading, classesError: classes.error, pendingApproval,
    }}>
      {children}
    </TeacherClassContext.Provider>
  );
}

/** Null outside the campus layout, so pages keep their own class picker there (and in tests). */
export function useTeacherCampus() {
  return useContext(TeacherClassContext);
}
