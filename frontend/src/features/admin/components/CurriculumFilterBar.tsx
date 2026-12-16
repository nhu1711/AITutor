import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { AdminCurriculumOverview } from "../../../types/admin";
import { adminCurriculumApi } from "../api/adminCurriculumApi";

export type CurriculumFilterMatchInput = {
  subjectIds?: number[];
  gradeIds?: number[];
  topicIds?: number[];
  skillIds?: number[];
  skillCodes?: string[];
  lessonIds?: number[];
};

export function useCurriculumFilter(externalOverview?: AdminCurriculumOverview | null) {
  const [subjectId, setSubjectIdRaw] = useState<string>("ALL");
  const [gradeId, setGradeIdRaw] = useState<string>("ALL");
  const [topicId, setTopicIdRaw] = useState<string>("ALL");
  const [skillId, setSkillIdRaw] = useState<string>("ALL");

  const overviewQuery = useQuery({
    queryKey: ["admin", "curriculum", "overview"],
    queryFn: adminCurriculumApi.overview,
    enabled: externalOverview === undefined,
    staleTime: 60_000,
    retry: false,
  });

  const overview = externalOverview ?? overviewQuery.data ?? null;

  const setSubjectId = (next: string) => {
    setSubjectIdRaw(next);
    setTopicIdRaw("ALL");
    setSkillIdRaw("ALL");
  };

  const setGradeId = (next: string) => {
    setGradeIdRaw(next);
    setTopicIdRaw("ALL");
    setSkillIdRaw("ALL");
  };

  const setTopicId = (next: string) => {
    setTopicIdRaw(next);
    setSkillIdRaw("ALL");
  };

  const setSkillId = (next: string) => {
    setSkillIdRaw(next);
  };

  const reset = () => {
    setSubjectIdRaw("ALL");
    setGradeIdRaw("ALL");
    setTopicIdRaw("ALL");
    setSkillIdRaw("ALL");
  };

  const subjects = useMemo(() => overview?.subjects ?? [], [overview]);
  const grades = useMemo(() => {
    const list = overview?.grades ?? [];
    if (subjectId === "ALL") return list;
    const selectedSubject = subjects.find((s) => String(s.id) === subjectId);
    if (!selectedSubject || !selectedSubject.gradeIds.length) return list;
    return list.filter((g) => selectedSubject.gradeIds.includes(g.id));
  }, [overview, subjects, subjectId]);

  const topics = useMemo(() => {
    const list = overview?.topics ?? [];
    return list.filter((t) => {
      if (subjectId !== "ALL" && String(t.subjectId) !== subjectId) return false;
      if (gradeId !== "ALL" && String(t.gradeId) !== gradeId) return false;
      return true;
    });
  }, [overview, subjectId, gradeId]);

  // Map each skillId -> Set of topicIds via lessons
  const skillTopicMap = useMemo(() => {
    const map = new Map<number, Set<number>>();
    if (overview) {
      for (const l of overview.lessons) {
        for (const ls of l.skills) {
          let set = map.get(ls.skillId);
          if (!set) {
            set = new Set<number>();
            map.set(ls.skillId, set);
          }
          set.add(l.topicId);
        }
      }
    }
    return map;
  }, [overview]);

  const skills = useMemo(() => {
    const list = overview?.skills ?? [];
    return list.filter((s) => {
      if (subjectId !== "ALL" && String(s.subjectId) !== subjectId) return false;
      if (gradeId !== "ALL" && String(s.gradeId) !== gradeId) return false;
      if (topicId !== "ALL") {
        const linkedTopics = skillTopicMap.get(s.id);
        if (!linkedTopics || !linkedTopics.has(Number(topicId))) return false;
      }
      return true;
    });
  }, [overview, subjectId, gradeId, topicId, skillTopicMap]);

  // Lookup maps for fast item matching
  const lookup = useMemo(() => {
    const skillById = new Map<
      number,
      { topicIds: Set<number>; gradeId: number; subjectId: number }
    >();
    const skillByCode = new Map<
      string,
      { id: number; topicIds: Set<number>; gradeId: number; subjectId: number }
    >();
    const topicById = new Map<number, { gradeId: number; subjectId: number }>();
    const lessonById = new Map<number, { topicId: number; gradeId: number; subjectId: number }>();

    if (overview) {
      for (const t of overview.topics) {
        topicById.set(t.id, { gradeId: t.gradeId, subjectId: t.subjectId });
      }
      for (const s of overview.skills) {
        const tIds = skillTopicMap.get(s.id) ?? new Set<number>();
        skillById.set(s.id, { topicIds: tIds, gradeId: s.gradeId, subjectId: s.subjectId });
        skillByCode.set(s.code, {
          id: s.id,
          topicIds: tIds,
          gradeId: s.gradeId,
          subjectId: s.subjectId,
        });
      }
      for (const l of overview.lessons) {
        const topic = topicById.get(l.topicId);
        if (topic) {
          lessonById.set(l.id, {
            topicId: l.topicId,
            gradeId: topic.gradeId,
            subjectId: topic.subjectId,
          });
        }
      }
    }

    return { skillById, skillByCode, topicById, lessonById };
  }, [overview, skillTopicMap]);

  const hasActiveFilter =
    subjectId !== "ALL" || gradeId !== "ALL" || topicId !== "ALL" || skillId !== "ALL";

  const matchesItem = (input: CurriculumFilterMatchInput): boolean => {
    if (!hasActiveFilter) return true;

    const itemSubjectIds = new Set<number>(input.subjectIds ?? []);
    const itemGradeIds = new Set<number>(input.gradeIds ?? []);
    const itemTopicIds = new Set<number>(input.topicIds ?? []);
    const itemSkillIds = new Set<number>(input.skillIds ?? []);

    for (const tid of input.topicIds ?? []) {
      const t = lookup.topicById.get(tid);
      if (t) {
        itemGradeIds.add(t.gradeId);
        itemSubjectIds.add(t.subjectId);
      }
    }
    for (const sid of input.skillIds ?? []) {
      const s = lookup.skillById.get(sid);
      if (s) {
        for (const tid of s.topicIds) itemTopicIds.add(tid);
        itemGradeIds.add(s.gradeId);
        itemSubjectIds.add(s.subjectId);
      }
    }
    for (const code of input.skillCodes ?? []) {
      const s = lookup.skillByCode.get(code);
      if (s) {
        itemSkillIds.add(s.id);
        for (const tid of s.topicIds) itemTopicIds.add(tid);
        itemGradeIds.add(s.gradeId);
        itemSubjectIds.add(s.subjectId);
      }
    }
    for (const lid of input.lessonIds ?? []) {
      const l = lookup.lessonById.get(lid);
      if (l) {
        itemTopicIds.add(l.topicId);
        itemGradeIds.add(l.gradeId);
        itemSubjectIds.add(l.subjectId);
      }
    }

    if (subjectId !== "ALL" && !itemSubjectIds.has(Number(subjectId))) return false;
    if (gradeId !== "ALL" && !itemGradeIds.has(Number(gradeId))) return false;
    if (topicId !== "ALL" && !itemTopicIds.has(Number(topicId))) return false;
    if (skillId !== "ALL" && !itemSkillIds.has(Number(skillId))) return false;

    return true;
  };

  return {
    overview,
    subjectId,
    gradeId,
    topicId,
    skillId,
    setSubjectId,
    setGradeId,
    setTopicId,
    setSkillId,
    reset,
    hasActiveFilter,
    subjects,
    grades,
    topics,
    skills,
    matchesItem,
  };
}

export type CurriculumFilterState = ReturnType<typeof useCurriculumFilter>;

export function CurriculumFilterControls({
  filter,
  showTopic = true,
  showSkill = true,
}: {
  filter: CurriculumFilterState;
  showTopic?: boolean;
  showSkill?: boolean;
}) {
  if (!filter.overview) return null;

  return (
    <>
      <label style={{ flex: "0 1 145px" }}>
        Môn học
        <select
          aria-label="Lọc theo môn học"
          value={filter.subjectId}
          onChange={(e) => filter.setSubjectId(e.target.value)}
        >
          <option value="ALL">Tất cả môn</option>
          {filter.subjects.map((s) => (
            <option key={s.id} value={String(s.id)}>
              {s.name}
            </option>
          ))}
        </select>
      </label>

      <label style={{ flex: "0 1 130px" }}>
        Khối lớp
        <select
          aria-label="Lọc theo khối lớp"
          value={filter.gradeId}
          onChange={(e) => filter.setGradeId(e.target.value)}
        >
          <option value="ALL">Tất cả khối</option>
          {filter.grades.map((g) => (
            <option key={g.id} value={String(g.id)}>
              {g.name}
            </option>
          ))}
        </select>
      </label>

      {showTopic && (
        <label style={{ flex: "1 1 180px" }}>
          Chủ đề
          <select
            aria-label="Lọc theo chủ đề"
            value={filter.topicId}
            onChange={(e) => filter.setTopicId(e.target.value)}
          >
            <option value="ALL">Tất cả chủ đề</option>
            {filter.topics.map((t) => (
              <option key={t.id} value={String(t.id)}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {showSkill && (
        <label style={{ flex: "1 1 180px" }}>
          Kỹ năng
          <select
            aria-label="Lọc theo kỹ năng"
            value={filter.skillId}
            onChange={(e) => filter.setSkillId(e.target.value)}
          >
            <option value="ALL">Tất cả kỹ năng</option>
            {filter.skills.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.code} · {s.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {filter.hasActiveFilter && (
        <button
          type="button"
          className="admin-btn-secondary"
          onClick={filter.reset}
          style={{ flexShrink: 0 }}
        >
          Xóa lọc
        </button>
      )}
    </>
  );
}
