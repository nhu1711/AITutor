import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { api } from "../../../api/client";
import { useTeacherCampus } from "../campus/TeacherClassContext";
import type { Activity, AssessmentDetail, HistoryFilters, HistoryItem, Page, PracticeDetail, Skill, StudentAccount } from "../../student-profile/api";

export function useTeacherProfileData() {
  const { studentId: rawId } = useParams();
  const studentId = Number(rawId);
  const classId = useTeacherCampus()?.classId;
  return useMemo(() => {
    const root = `/teacher/classes/${classId}/students/${studentId}/profile`;
    const studentProfileApi = {
      account: () => api<StudentAccount>(`${root}/account`),
      skills: () => api<Skill[]>(`${root}/skills`),
      history: (type: string, page: number, filters?: HistoryFilters) => {
        const query = new URLSearchParams({ type, page: String(page) });
        if (filters?.grade) query.set("grade", String(filters.grade));
        if (filters?.subject) query.set("subject", filters.subject);
        if (filters?.topic) query.set("topic", filters.topic);
        if (filters?.skill) query.set("skill", filters.skill);
        return api<Page<Activity>>(`${root}/history?${query}`);
      },
      practice: (id: number) => api<PracticeDetail>(`${root}/practice/${id}`),
      assessment: (id: number) => api<AssessmentDetail>(`${root}/assessment/${id}`),
      skillHistory: (code: string, page: number) => api<Page<HistoryItem>>(`${root}/skills/${encodeURIComponent(code)}/history?page=${page}`),
    };
    return { classId, profile: studentId > 0 && classId ? { id: studentId, username: "" } : null, studentProfileApi };
  }, [classId, studentId]);
}
