# Chạy Teacher và Parent module

## Điều kiện

- Java 17, Maven, Node.js/npm và PostgreSQL.
- Dùng database phát triển hoặc thử nghiệm riêng. Không reset database có dữ liệu.
- Đặt cấu hình kết nối trong file `.env` cục bộ đã được Git ignore hoặc biến môi trường. Không chép credential vào source hay tài liệu.

## Khởi động backend

Từ `backend`, chọn profile `database` và cấu hình database đích theo [database connection](../general/database-connection.md):

```powershell
$env:SPRING_PROFILES_ACTIVE = "database"
$env:DB_NAME = "ai_tutor_kha_uc07_uc28_test_20261210"
mvn spring-boot:run
```

Repository hiện có migration V1–V25 (V25 bổ sung AI Tutor sessions/config). Database tích hợp cũ ở V24 không phải đích cho lần xác minh này; chỉ dùng database mới riêng sau khi xác nhận đã tạo đúng target. Profile database chỉ áp dụng migration còn thiếu; Hibernate dùng `ddl-auto=validate`. Trước khi chạy trên database đã có dữ liệu, xác nhận `DB_NAME` là database thử nghiệm được chỉ định và kiểm tra `aitutor.flyway_schema_history`. Không sửa migration đã áp dụng, không reset database.

## Khởi động frontend

Đặt `VITE_API_MODE=real` trong môi trường cục bộ đã ignore, rồi chạy từ `frontend`:

```powershell
npm install
npm run dev
```

Teacher đăng nhập bằng tài khoản đã xác minh, active và được duyệt; mở `/teacher` hoặc `/teacher/analytics`. Parent cần có quan hệ liên kết hợp lệ: Student đăng nhập, phát hành mã tại `/student/parent-link`, rồi Parent nhập mã tại `/parent`.

## Phạm vi nội dung học tập đã seed

Database integration hiện có seed cho NUM-01–NUM-16 và OPS-01–OPS-09. Trong `VITE_API_MODE=real`, các skill/lesson này được định tuyến đến API backend; nội dung khác vẫn theo nguồn mock ở môi trường phát triển và không được coi là đã có API/database tương ứng. Chỉ những bộ nội dung và grading được kiểm tra thực tế mới được xem là đã xác minh; không suy ra từ việc một mã Skill có trong giao diện.

## Kiểm thử

Kiểm thử không cần database:

```powershell
# backend
mvn test
# frontend
npm run lint
npm run typecheck
npm test -- --run
npm run build
```

Các database integration tests chỉ chạy khi `TEACHER_DB_TEST=true`; `DatabaseConnectionTest` cần `DB_CONNECTION_TEST=true`. Ví dụ dưới đây giả định có file `backend/.env` cục bộ đã bị Git ignore. Worktree mới không tự nhận file ignored từ checkout khác; nếu thiếu, hãy nạp DB_* từ nguồn bí mật cục bộ vào process hiện tại hoặc cấu hình biến môi trường an toàn, không đưa credential vào Git hay chat. Từ thư mục `backend`, nạp các biến kết nối cục bộ vào **process hiện tại** mà không in giá trị, rồi đặt đúng đích test:

```powershell
foreach ($line in Get-Content .env) {
  if ($line -match '^\s*(DB_HOST|DB_PORT|DB_USERNAME|DB_PASSWORD)\s*=\s*(.*)\s*$') {
    $key = $matches[1]
    $value = $matches[2].Trim().Trim('"').Trim("'")
    Set-Item -Path "Env:$key" -Value $value
  }
}
$env:DB_NAME = 'ai_tutor_kha_uc07_uc28_test_20261210'
$env:TEST_DB_NAME = 'ai_tutor_kha_uc07_uc28_test_20261210'
$env:TEST_DB_HOST = $env:DB_HOST
$env:TEST_DB_PORT = $env:DB_PORT
$env:TEST_DB_USERNAME = $env:DB_USERNAME
$env:TEST_DB_PASSWORD = $env:DB_PASSWORD
$env:TEACHER_DB_TEST = 'true'
$env:DB_CONNECTION_TEST = 'true'
mvn test
```

Lệnh trên không hiển thị credential. Chỉ chạy khi đã xác nhận database đích là `ai_tutor_kha_uc07_uc28_test_20261210` hoặc một database test disposable được nhóm chỉ định. Test fixture tạo user duy nhất theo từng test và các database test dùng transaction rollback; chúng cần curriculum seed đã có. Không chạy trên production hoặc database quan trọng. Một số test riêng yêu cầu PostgreSQL disposable và sẽ được báo skipped nếu không cấu hình môi trường đó; skipped không phải là test đã chạy.

## Hợp đồng Teacher–Student

Student UI dùng `GET /api/v1/learning/assignments` để liệt kê bài được giao, `GET /api/v1/learning/assignments/{id}` để đọc một bài và `GET /api/v1/learning/assignments/{id}/exercises` để đọc Practice items. Practice bắt đầu/tiếp tục qua `POST /api/v1/learning/assignments/{id}/practice/exercises/{exerciseId}/runs`; Assessment qua `POST /api/v1/learning/assignments/{id}/assessment/sessions`. Nộp bài và hoàn tất dùng các API Attempt/session hiện có. Chi tiết request/response, điều kiện người nhận và deadline xem tại [teacher assignment API](./teacher-assignment-api.md).

Parent report lọc Practice, Hint, Assessment và Assignment theo khoảng ngày. Trường Mastery là **mức hiện tại tại thời điểm đọc**, không phải snapshot lịch sử.
