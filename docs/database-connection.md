# Kết nối PostgreSQL cục bộ

## Profile và cấu hình

Profile mặc định là `mock`, không cần PostgreSQL. Profile `database` đọc các thuộc tính `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` từ môi trường hoặc file `backend/.env` bị Git ignore. Không ghi giá trị credential vào tài liệu hoặc source code.

`application-database.yml` bật Flyway, dùng schema `aitutor` và để Hibernate ở chế độ `ddl-auto=validate`. Khi khởi động bằng profile `database`, Flyway sẽ áp dụng các migration chưa có trong `flyway_schema_history` (hiện tại đến V13). Vì vậy, trước khi chạy trên cơ sở dữ liệu có sẵn, xác nhận database đích và trạng thái migration; chỉ dùng database phát triển/thử nghiệm đã được chỉ định. Không reset database và không sửa migration đã áp dụng.

Ví dụ khởi chạy từ thư mục `backend`:

```powershell
$env:SPRING_PROFILES_ACTIVE = "database"
mvn spring-boot:run
```

## Kiểm tra kết nối chỉ đọc

Test `DatabaseConnectionTest` dùng profile `integration-test`, các biến `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_NAME`, `TEST_DB_USERNAME`, `TEST_DB_PASSWORD`; profile này tắt Flyway. Test chỉ xác nhận PostgreSQL trả lời truy vấn metadata.

```powershell
$env:DB_CONNECTION_TEST = "true"
mvn -Dtest=DatabaseConnectionTest test
```

Để chạy các Teacher/Parent database integration tests, xem `docs/teacher-parent-runbook.md`. Các test đó dùng profile `database`; Spring có thể áp dụng migration đang chờ trước khi chạy test. Chỉ trỏ chúng tới database thử nghiệm riêng, không chạy trên production hoặc dữ liệu quan trọng.
