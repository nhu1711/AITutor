import {
  adminCurriculumOverviewSchema,
  adminCurriculumSkillSchema,
  adminLessonSchema,
  adminOutcomeSchema,
  adminSubjectSchema,
  adminTopicSchema,
} from "../../../schemas/admin";
import type {
  AdminCurriculumOverview,
  AdminCurriculumSkill,
  AdminLesson,
  AdminOutcome,
  AdminSubject,
  AdminTopic,
  LessonSkillRole,
  PublishStatus,
  SkillReviewStatus,
  SubjectStatus,
} from "../../../types/admin";
import { adminRequest } from "./adminAuthApi";

export const adminCurriculumApi = {
  async overview(): Promise<AdminCurriculumOverview> {
    const raw = await adminRequest<unknown>("/admin/curriculum/overview");
    return adminCurriculumOverviewSchema.parse(raw);
  },

  async createSubject(body: {
    code: string;
    name: string;
    description?: string;
    gradeIds?: number[];
  }): Promise<AdminSubject> {
    const raw = await adminRequest<unknown>("/admin/curriculum/subjects", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminSubjectSchema.parse(raw);
  },

  async updateSubject(
    id: number,
    body: {
      name: string;
      description?: string;
      status: SubjectStatus;
      gradeIds?: number[];
    },
  ): Promise<AdminSubject> {
    const raw = await adminRequest<unknown>(`/admin/curriculum/subjects/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminSubjectSchema.parse(raw);
  },

  async createTopic(body: {
    gradeId: number;
    subjectId: number;
    code: string;
    name: string;
    description?: string;
    orderIndex?: number;
    status?: PublishStatus;
  }): Promise<AdminTopic> {
    const raw = await adminRequest<unknown>("/admin/curriculum/topics", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminTopicSchema.parse(raw);
  },

  async updateTopic(
    id: number,
    body: {
      name: string;
      description?: string;
      orderIndex: number;
      status: PublishStatus;
    },
  ): Promise<AdminTopic> {
    const raw = await adminRequest<unknown>(`/admin/curriculum/topics/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminTopicSchema.parse(raw);
  },

  async createOutcome(body: {
    gradeId: number;
    subjectId: number;
    code: string;
    description: string;
    sourceDocument?: string;
    sourcePage?: string;
  }): Promise<AdminOutcome> {
    const raw = await adminRequest<unknown>("/admin/curriculum/outcomes", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminOutcomeSchema.parse(raw);
  },

  async updateOutcome(
    id: number,
    body: {
      description: string;
      sourceDocument?: string;
      sourcePage?: string;
    },
  ): Promise<AdminOutcome> {
    const raw = await adminRequest<unknown>(`/admin/curriculum/outcomes/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminOutcomeSchema.parse(raw);
  },

  async createSkill(body: {
    gradeId: number;
    subjectId: number;
    code: string;
    name: string;
    description?: string;
    observableIndicator?: string;
    evidenceExample?: string;
    reviewStatus?: SkillReviewStatus;
    outcomeIds?: number[];
    prerequisiteSkillIds?: number[];
  }): Promise<AdminCurriculumSkill> {
    const raw = await adminRequest<unknown>("/admin/curriculum/skills", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminCurriculumSkillSchema.parse(raw);
  },

  async updateSkill(
    id: number,
    body: {
      name: string;
      description?: string;
      observableIndicator?: string;
      evidenceExample?: string;
      reviewStatus: SkillReviewStatus;
      outcomeIds?: number[];
      prerequisiteSkillIds?: number[];
    },
  ): Promise<AdminCurriculumSkill> {
    const raw = await adminRequest<unknown>(`/admin/curriculum/skills/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminCurriculumSkillSchema.parse(raw);
  },

  async createLesson(body: {
    topicId: number;
    code: string;
    title: string;
    description?: string;
    orderIndex?: number;
    status?: PublishStatus;
    skills?: Array<{ skillId: number; role?: LessonSkillRole }>;
  }): Promise<AdminLesson> {
    const raw = await adminRequest<unknown>("/admin/curriculum/lessons", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return adminLessonSchema.parse(raw);
  },

  async updateLesson(
    id: number,
    body: {
      topicId: number;
      title: string;
      description?: string;
      orderIndex: number;
      status: PublishStatus;
      skills?: Array<{ skillId: number; role?: LessonSkillRole }>;
    },
  ): Promise<AdminLesson> {
    const raw = await adminRequest<unknown>(`/admin/curriculum/lessons/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return adminLessonSchema.parse(raw);
  },
};
