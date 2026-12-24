import { Route, Routes, Link, Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { RoleGuard } from "./Guard";
import { StudentLayout } from "../components/layout/Layouts";
import { TeacherCorePage } from "../features/teacher/pages/TeacherCorePage";
import { TeacherSupportPage } from "../features/teacher/pages/TeacherSupportPage";
import { TeacherSupportStudentPage } from "../features/teacher/pages/TeacherSupportStudentPage";
import { TeacherReportsPage } from "../features/teacher/pages/TeacherReportsPage";
import { TeacherStudentProfilePage } from "../features/teacher/pages/TeacherStudentProfilePage";
import { TeacherAccountPage } from "../features/teacher/pages/TeacherAccountPage";
import { ParentAccountPage, StudentParentLinkPage } from "../features/parent/pages/ParentPages";
import { ParentHomeLayout } from "../features/parent/home/ParentHomeLayout";
import { ParentOverviewPage } from "../features/parent/home/ParentOverviewPage";
import { ParentLearningPage } from "../features/parent/home/ParentLearningPage";
import { ParentLessonPage } from "../features/parent/home/ParentLessonPage";
import { ParentAssignmentPage } from "../features/parent/home/ParentAssignmentPage";
import { ParentAssignmentsPage } from "../features/parent/home/ParentAssignmentsPage";
import { ParentActivityPage } from "../features/parent/home/ParentActivityPage";
import { ParentLinkPage } from "../features/parent/home/ParentLinkPage";
import { TeacherCampusLayout } from "../features/teacher/campus/TeacherCampusLayout";
import { TeacherOverviewPage } from "../features/teacher/campus/TeacherOverviewPage";
import { LoginPage } from "../features/auth/pages/LoginPage";
import {
  OAuthCompleteRegistrationPage,
  OAuthErrorPage,
} from "../features/auth/pages/OAuthPages";
import {
  AdminAssessmentSetsPage,
  AdminDashboardPage,
  AdminLoginPage,
  AdminMfaSetupPage,
  AdminMfaVerifyPage,
  AdminRecoveryPage,
} from "../features/admin/pages/AdminPages";
import { AdminUsersPage } from "../features/admin/pages/AdminUsersPage";
import { AdminErrorTypesPage } from "../features/admin/pages/AdminErrorTypesPage";
import { AdminCurriculumPage } from "../features/admin/pages/AdminCurriculumPage";
import { AdminMaterialsPage } from "../features/admin/pages/AdminMaterialsPage";
import { AdminExercisesPage } from "../features/admin/pages/AdminExercisesPage";
import { AdminAiTutorConfigPage } from "../features/admin/pages/AdminAiTutorConfigPage";
import { AdminLayoutRoute } from "../features/admin/components/AdminLayout";
import { AdminAuditLogsPage } from "../features/admin/pages/AdminAuditLogsPage";
import {
  RegisterPage,
  VerifyEmailPage,
  ForgotPasswordPage,
  VerifyResetOtpPage,
  ResetPasswordPage,
  ChangePasswordPage,
} from "../features/auth/pages/AuthPages";
import {
  AssessmentPage,
  GradesPage,
  LearnPage,
  LessonDetailPage,
  LessonsPage,
  PracticePage,
  StudentDashboardPage,
  SubjectsPage,
  TopicsPage,
} from "../features/learning/pages/LearningPages";
import { StudentPracticeCatalogPageV4 } from "../features/learning/pages/StudentPracticeCatalogPageV4";
import {
  StudentPersonalInfoPage,
  StudentProfileLayout,
  StudentProgressPage,
  StudentResultsPage,
  StudentSkillProgressPage,
} from "../features/student-profile/StudentProfilePages";
import {
  AssignedAssessmentPage,
  AssignedPracticePage,
  StudentAssignmentsPage,
} from "../features/assignments/pages/StudentAssignmentsPages";
const NotFound = () => (
  <main className="shell">
    <h1>Không tìm thấy trang</h1>
    <Link className="button" to="/login">
      Về đăng nhập
    </Link>
  </main>
);
const Student = ({ children }: { children: ReactNode }) => (
  <RoleGuard role="STUDENT">
    <StudentLayout>{children}</StudentLayout>
  </RoleGuard>
);
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/oauth/complete-registration"
        element={<OAuthCompleteRegistrationPage />}
      />
      <Route path="/oauth/error" element={<OAuthErrorPage />} />
      <Route path="/admin/login" element={<AdminLoginPage />} />
      <Route path="/admin/mfa/setup" element={<AdminMfaSetupPage />} />
      <Route path="/admin/mfa/verify" element={<AdminMfaVerifyPage />} />
      <Route path="/admin/recovery" element={<AdminRecoveryPage />} />
      <Route element={<AdminLayoutRoute />}>
        <Route path="/admin" element={<AdminDashboardPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/curriculum" element={<AdminCurriculumPage />} />
        <Route path="/admin/materials" element={<AdminMaterialsPage />} />
        <Route path="/admin/exercises" element={<AdminExercisesPage />} />
        <Route path="/admin/errors" element={<AdminErrorTypesPage />} />
        <Route path="/admin/assessment-sets" element={<AdminAssessmentSetsPage />} />
        <Route path="/admin/ai-tutor-config" element={<AdminAiTutorConfigPage />} />
        <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
      </Route>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-email" element={<VerifyEmailPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/verify-reset-otp" element={<VerifyResetOtpPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/change-password" element={<ChangePasswordPage />} />
      <Route path="/student/profile" element={<Student><StudentProfileLayout /></Student>}>
        <Route index element={<Navigate to="info" replace />} />
        <Route path="info" element={<StudentPersonalInfoPage />} />
        <Route path="results" element={<StudentResultsPage />} />
        <Route path="progress" element={<StudentProgressPage />} />
        <Route path="progress/:code" element={<StudentSkillProgressPage />} />
      </Route>
      <Route path="/parent" element={<RoleGuard role="PARENT"><ParentHomeLayout /></RoleGuard>}>
        <Route index element={<ParentOverviewPage />} />
        <Route path="learning" element={<ParentLearningPage />} />
        <Route path="learning/:skillCode" element={<ParentLessonPage />} />
        <Route path="skills" element={<Navigate to="/parent/learning" replace />} />
        <Route path="assignments" element={<ParentAssignmentsPage />} />
        <Route path="assignments/:assignmentId" element={<ParentAssignmentPage />} />
        <Route path="activity" element={<ParentActivityPage />} />
        <Route path="link" element={<ParentLinkPage />} />
        <Route path="account" element={<ParentAccountPage />} />
      </Route>
      <Route
        path="/student"
        element={
          <Student>
            <StudentDashboardPage />
          </Student>
        }
      />
      <Route path="/student/parent-link" element={<Student><StudentParentLinkPage /></Student>} />
      <Route path="/student/practice" element={<Student><StudentPracticeCatalogPageV4 /></Student>} />
      <Route path="/student/practice/subjects/:subjectId" element={<Student><StudentPracticeCatalogPageV4 /></Student>} />
      <Route path="/student/assignments" element={<Student><StudentAssignmentsPage /></Student>} />
      <Route path="/student/assignments/:assignmentId/practice" element={<Student><AssignedPracticePage /></Student>} />
      <Route path="/student/assignments/:assignmentId/assessment" element={<Student><AssignedAssessmentPage /></Student>} />
      <Route
        path="/student/grades"
        element={
          <Student>
            <GradesPage />
          </Student>
        }
      />
      <Route
        path="/student/grades/:gradeId/subjects"
        element={
          <Student>
            <SubjectsPage />
          </Student>
        }
      />
      <Route
        path="/student/subjects/:subjectId/topics"
        element={
          <Student>
            <TopicsPage />
          </Student>
        }
      />
      <Route
        path="/student/topics/:topicId/lessons"
        element={
          <Student>
            <LessonsPage />
          </Student>
        }
      />
      <Route
        path="/student/lessons/:lessonId"
        element={
          <Student>
            <LessonDetailPage />
          </Student>
        }
      />
      <Route
        path="/student/lessons/:lessonId/learn"
        element={
          <Student>
            <LearnPage />
          </Student>
        }
      />
      <Route
        path="/student/lessons/:lessonId/practice"
        element={
          <Student>
            <PracticePage />
          </Student>
        }
      />
      <Route
        path="/student/lessons/:lessonId/assessment"
        element={
          <Student>
            <AssessmentPage />
          </Student>
        }
      />
      <Route path="/teacher" element={<RoleGuard role="TEACHER"><TeacherCampusLayout /></RoleGuard>}>
        <Route index element={<TeacherOverviewPage />} />
        <Route path="classes" element={<TeacherCorePage key="classes" section="classes" />} />
        <Route path="students" element={<TeacherCorePage key="students" section="students" />} />
        <Route path="students/:studentId/learning" element={<TeacherStudentProfilePage />} />
        <Route path="account" element={<TeacherAccountPage />} />
        <Route path="assignments" element={<TeacherCorePage key="assignments" section="assignments" />} />
        <Route path="library" element={<TeacherCorePage key="library" section="library" />} />
        <Route path="reports" element={<TeacherReportsPage />} />
        <Route path="errors" element={<TeacherSupportPage />} />
        <Route path="errors/students/:studentId" element={<TeacherSupportStudentPage />} />
        <Route path="recommendations" element={<Navigate to="/teacher/errors" replace />} />
        <Route path="analytics" element={<Navigate to="/teacher/reports" replace />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
