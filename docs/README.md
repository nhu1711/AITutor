# Mục lục tài liệu dự án AI Tutor (`docs/`)

Toàn bộ tài liệu kỹ thuật, đặc tả API, kiến trúc và hướng dẫn cài đặt được phân nhóm theo từng phân hệ như sau:

---

## 1. Tổng quan, Cài đặt & Bàn giao (`docs/general/`)
- [architecture.md](./general/architecture.md) — Kiến trúc tổng thể hệ thống.
- [use-case-specification-v2.md](./general/use-case-specification-v2.md) — Đặc tả Use Case phiên bản 2.0 (UC-01 đến UC-32) đối chiếu trực tiếp với mã nguồn thực tế.
- [huong-dan-cai-dat-du-an.md](./general/huong-dan-cai-dat-du-an.md) — Hướng dẫn cài đặt & chạy local trên Windows.
- [database-connection.md](./general/database-connection.md) — Cấu hình kết nối PostgreSQL & kiểm thử DB.
- [project-handoff.md](./general/project-handoff.md) — Tài liệu bàn giao dự án tổng quan.
- [antigravity-handoff.md](./general/antigravity-handoff.md) — Ghi chú bàn giao kỹ thuật.
- [antigravity-student-profile-handoff.md](./general/antigravity-student-profile-handoff.md) — Bàn giao phần Hồ sơ học sinh.

## 2. Phân hệ AI Tutor — UC-07 & UC-28 (`docs/ai-tutor/`)
- [ai-tutor-architecture.md](./ai-tutor/ai-tutor-architecture.md) — Kiến trúc luồng xử lý, Context Builder, Strategy Engine, Provider Adapter & schema `V25`.
- [ai-tutor-api-contract.md](./ai-tutor/ai-tutor-api-contract.md) — Hợp đồng REST API cho Student (UC-07) & Admin (UC-28).
- [ai-tutor-configuration.md](./ai-tutor/ai-tutor-configuration.md) — Versioning cấu hình, hiệu lực BR-18 (`NORMAL_DISABLE` vs `EMERGENCY_DISABLE`) & guardrail bất biến.
- [ai-tutor-security.md](./ai-tutor/ai-tutor-security.md) — Bảo mật API key, chống Prompt Injection, chống rò rỉ đáp án & quyền riêng tư trẻ em.
- [ai-tutor-evaluation.md](./ai-tutor/ai-tutor-evaluation.md) — Bộ 30 tình huống đánh giá & kết quả đo thực tế trên Stub và `gemini-3.5-flash-lite`.

## 3. Phân hệ Quản trị — Admin (`docs/admin/`)
- [admin-module.md](./admin/admin-module.md) — Tài liệu tổng hợp phân hệ Admin: MFA, UC-23, UC-24, UC-25, UC-26, UC-27 & `V24`.
- [admin-assessment-set-design.md](./admin/admin-assessment-set-design.md) — Thiết kế quản lý Bộ đề đánh giá có phiên bản.

## 4. Phân hệ Giáo viên, Phụ huynh & Giao bài UC-04 (`docs/teacher-parent/`)
- [teacher-parent-updates.md](./teacher-parent/teacher-parent-updates.md) — Tổng hợp các chỉnh sửa Giáo viên, Phụ huynh, UC-04 & migration `V22`–`V23`.
- [teacher-parent-api.md](./teacher-parent/teacher-parent-api.md) — Hợp đồng API phân hệ Giáo viên & Phụ huynh.
- [teacher-assignment-api.md](./teacher-parent/teacher-assignment-api.md) — Hợp đồng API Giao bài tập / Đánh giá.
- [teacher-parent-runbook.md](./teacher-parent/teacher-parent-runbook.md) — Runbook chạy và kiểm thử DB Giáo viên / Phụ huynh.
- [teacher-parent-static-testing.md](./teacher-parent/teacher-parent-static-testing.md) — Báo cáo kiểm thử tĩnh Giáo viên / Phụ huynh.

## 5. Phân hệ Học tập & Cá nhân hóa — Student (`docs/learning/`)
- [learning-attempt-mastery-flow.md](./learning/learning-attempt-mastery-flow.md) — Luồng Attempt, Practice, Assessment & Mastery.
- [learning-data-personalization-db-audit.md](./learning/learning-data-personalization-db-audit.md) — Rà soát dữ liệu học tập & cá nhân hóa.
- [learning-ui-design.md](./learning/learning-ui-design.md) — Thiết kế giao diện học tập thân thiện trẻ lớp 1.

## 6. Lịch sử & Đặc tả từng giai đoạn phát triển (`docs/phases/`)
- **Phase 0 & 2:** [phase-0c1-assessment-schema.md](./phases/phase-0c1-assessment-schema.md), [phase-0c2-assessment-workflow.md](./phases/phase-0c2-assessment-workflow.md), [phase-0d-mastery-infrastructure.md](./phases/phase-0d-mastery-infrastructure.md), [phase-0e-frontend-integration.md](./phases/phase-0e-frontend-integration.md), [phase-2-mock-to-real.md](./phases/phase-2-mock-to-real.md).
- **Phase 3 (NUM-02..16):** [phase-3b-recognition.md](./phases/phase-3b-recognition.md), [phase-3c-num04.md](./phases/phase-3c-num04.md), [phase-3d-num05-num08.md](./phases/phase-3d-num05-num08.md), [phase-3e-tens-units.md](./phases/phase-3e-tens-units.md), [phase-3f-num11-num16.md](./phases/phase-3f-num11-num16.md).
- **Tích hợp DB NUM & OPS:** [phase-num02-database-integration.md](./phases/phase-num02-database-integration.md), [phase-num03-database-integration.md](./phases/phase-num03-database-integration.md), [phase-num04-num08-database-integration.md](./phases/phase-num04-num08-database-integration.md), [phase-num09-num16-database-integration.md](./phases/phase-num09-num16-database-integration.md), [phase-ops01-ops09.md](./phases/phase-ops01-ops09.md), [phase-ops01-ops09-database-integration.md](./phases/phase-ops01-ops09-database-integration.md).
