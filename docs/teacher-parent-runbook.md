# Chạy Teacher và Parent module

## Điều kiện

- Java 17, Maven và Node.js/npm.
- PostgreSQL đã hoạt động; dùng database phát triển riêng, không reset database đang có dữ liệu.
- Cấu hình kết nối database đặt trong file `.env` cục bộ đã được ignore hoặc biến môi trường. Không chép credential vào source hay tài liệu.

## Khởi động backend

Từ thư mục `backend`, cấu hình profile `database` và database target theo `docs/database-connection.md`, sau đó chạy:

```powershell
$env:SPRING_PROFILES_ACTIVE = "database"
mvn spring-boot:run
```

Flyway áp dụng tuần tự các migration hiện có đến V13. V13 thêm metadata review cho Recommendation và quan hệ/code liên kết Parent; không sửa V1–V13 đã được tạo/applied. Trước khi chạy trên database dùng chung, kiểm tra database name và lịch sử Flyway để xác nhận đúng đích.

## Khởi động frontend

Từ thư mục `frontend`, đặt `VITE_API_MODE=real` trong cấu hình môi trường cục bộ đã ignore, rồi chạy:

```powershell
npm install
npm run dev
```

Teacher: đăng nhập bằng tài khoản Teacher đã active, email verified, approval `APPROVED`; mở `/teacher` và `/teacher/analytics`.

Trong **Nhóm theo Error Evidence**, mở từng Student để tải danh sách occurrence từ API drill-down. Mỗi dòng cho biết Attempt ID, Exercise/version và thời điểm phát hiện; API được giới hạn theo lớp Teacher sở hữu. Ngưỡng recommendation cùng Error Type trên ít nhất hai Attempt là guard kỹ thuật tạm thời, chưa phải Business Rule đã duyệt.

Parent: đăng ký role Phụ huynh, xác minh email, đăng nhập; yêu cầu học sinh đăng nhập và phát hành mã tại `/student/parent-link`, sau đó nhập mã trong `/parent`.

## Kiểm thử

Kiểm thử không cần database:

```powershell
# backend
mvn test
# frontend
npm run lint
npm run typecheck
npm test
npm run build
```

Các database tests dùng profile `database` và chỉ chạy khi biến `TEACHER_DB_TEST=true` được đặt. Chúng yêu cầu PostgreSQL test database đã migrate và có Seed curriculum; các test tự tạo fixture trong transaction và rollback. Ví dụ:

```powershell
foreach ($line in Get-Content .env) {
  if ($line -match '^\s*(DB_HOST|DB_PORT|DB_USERNAME|DB_PASSWORD)\s*=\s*(.*)\s*$') {
    $key = $matches[1]
    $value = $matches[2].Trim().Trim('"').Trim("'")
    Set-Item -Path "Env:$key" -Value $value
  }
}
$env:DB_NAME = 'ai_tutor_num01_test'
$env:TEST_DB_NAME = 'ai_tutor_num01_test'
$env:TEST_DB_HOST = $env:DB_HOST
$env:TEST_DB_PORT = $env:DB_PORT
$env:TEST_DB_USERNAME = $env:DB_USERNAME
$env:TEST_DB_PASSWORD = $env:DB_PASSWORD
$env:TEACHER_DB_TEST = 'true'
$env:DB_CONNECTION_TEST = 'true'
mvn test
```

Script trên chỉ nạp biến kết nối vào tiến trình PowerShell; không in credential. Xác minh tên database thử nghiệm trước khi chạy và không dùng lệnh này với database production.

Không chạy integration tests trên database sản xuất. `mvn test` không có biến trên sẽ báo các database tests là skipped, không phải đã kiểm thử PostgreSQL.

Parent report lọc số liệu hoạt động theo `from`/`to`; trường Mastery là trạng thái hiện tại khi đọc. Không diễn giải nó như snapshot lịch sử.
