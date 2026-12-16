# Hướng dẫn kết nối & dùng chung Database Supabase (AI Tutor)

Tài liệu này ghi lại cách dự án AI Tutor đã kết nối lên **Supabase PostgreSQL**, những gì thành viên nhóm cần chỉnh trong `backend/.env` để dùng chung DB, và quy trình tạo/cấp tài khoản Admin.

---

## 1. Cách dự án đã kết nối với Supabase

- **Nền tảng:** Supabase PostgreSQL (Region `Southeast Asia — Singapore`, PostgreSQL 17).
- **Phương thức kết nối:** **Session Pooler** (cổng **`5432`**, hỗ trợ IPv4 và tương thích với khóa phiên của Flyway).
  - *Không dùng Direct connection* (Free Tier chỉ mở IPv6) và *không dùng Transaction pooler (cổng `6543`)* (Flyway không chạy được migration trên Transaction mode).
  - **Data API** trên Supabase được tắt vì Backend Spring Boot kết nối trực tiếp qua JDBC.
- **Cấu hình Backend đã cập nhật** ([application-database.yml](../../backend/src/main/resources/application-database.yml)):
  - Thêm `?sslmode=${DB_SSLMODE:prefer}` vào JDBC URL (local giữ `prefer`, Supabase đặt `require`).
  - Giới hạn HikariCP pool (`DB_POOL_MAX_SIZE=4`, `DB_POOL_MIN_IDLE=1`, `idle-timeout=60000`) để 3–4 thành viên chạy Backend cùng lúc không bị chạm trần kết nối của gói Free Tier (`MaxClientsInSessionMode`).
- **Schema & Dữ liệu:** Toàn bộ **25 Flyway migration (`V1` → `V25`)** nằm trong schema **`aitutor`** *(khi xem trên Supabase **Table Editor**, nhớ đổi dropdown `schema: public` → **`aitutor`**)*.

---

## 2. Thành viên nhóm cần thay đổi & thêm gì trong `backend/.env`

> **Bảo mật:** Tuyệt đối **không commit `backend/.env`** lên Git (file đã được chặn trong `.gitignore`). Nhận thông tin kết nối từ trưởng nhóm qua kênh riêng (Zalo/Discord).

### A. Chỉ sửa 5 dòng cũ và thêm 3 dòng mới ở nhóm `DB_*`
```env
# --- Thay 5 dòng cũ ---
DB_HOST=aws-0-ap-southeast-1.pooler.supabase.com
DB_PORT=5432
DB_NAME=postgres
DB_USERNAME=postgres.<project_ref>
DB_PASSWORD=<mat_khau_db_nhom_chia_se>

# --- Thêm mới 3 dòng ---
DB_SSLMODE=require
DB_POOL_MAX_SIZE=4
DB_POOL_MIN_IDLE=1
```
*(Nếu muốn giữ lại cấu hình local cũ để tiện chuyển qua lại, thêm dấu `#` vào đầu 5 dòng local cũ trước khi dán 8 dòng trên.)*

### B. Đồng bộ khóa dùng chung (nếu cùng đăng nhập Admin MFA / OTP)
- Lấy cùng giá trị `MFA_ENCRYPTION_KEY` và `OTP_HMAC_SECRET` từ người khởi tạo DB để phiên MFA của Admin giải mã thống nhất trên mọi máy.

### C. Giữ nguyên tất cả các dòng còn lại
- `SERVER_PORT`, `CORS_ALLOWED_ORIGIN`, `FRONTEND_ORIGIN`, `COOKIE_SECURE`
- `OTP_EXPIRY_SECONDS`, `OTP_RESEND_COOLDOWN_SECONDS`, `OTP_MAX_ATTEMPTS`, `MAIL_*`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`
- `APP_AI_PROVIDER`, `APP_AI_GEMINI_MODEL`, `GEMINI_API_KEY`

### D. Khởi chạy Backend (CMD)
```cmd
cd /d <duong_dan_du_an>\backend
mvn spring-boot:run -Dspring-boot.run.profiles=database
```
*(Khi thấy `Tomcat started on port 8080` là kết nối thành công — Flyway sẽ tự kiểm tra thấy DB đã ở bản `v25` và bỏ qua không chạy lại.)*

---

## 3. Quy trình tạo tài khoản Admin

### Trường hợp A — Tạo tài khoản Admin ĐẦU TIÊN trên DB mới tinh (chỉ làm 1 lần duy nhất)
Hệ thống dùng `AdminBootstrapRunner` (chỉ chạy khi bảng `aitutor.users` chưa có bất kỳ `ADMIN` nào).

**Bước 1 — Chạy lệnh bootstrap trong CMD:**
```cmd
cd /d <duong_dan_du_an>\backend
set ADMIN_BOOTSTRAP=true
mvn spring-boot:run -Dspring-boot.run.profiles=database
```
*(Nếu dùng PowerShell: `$env:ADMIN_BOOTSTRAP="true"; mvn -f backend/pom.xml spring-boot:run "-Dspring-boot.run.profiles=database"`)*

**Bước 2 — Nhập thông tin trên terminal:**
- `Admin username:` 3–80 ký tự (`A-Z`, `a-z`, `0-9`, `_`, `.`, `-`)
- `Admin email:` email hợp lệ
- `Admin password:` tối thiểu 10 ký tự, có **chữ hoa + chữ thường + số** *(lưu ý: CMD ẩn hoàn toàn ký tự khi gõ — nên gõ sẵn ra Notepad rồi copy-paste bằng chuột phải)*.

**Bước 3 — Tắt cờ bootstrap và chạy lại Backend bình thường:**
Bấm `Ctrl + C` để dừng, sau đó chạy:
```cmd
set ADMIN_BOOTSTRAP=
mvn spring-boot:run -Dspring-boot.run.profiles=database
```

**Bước 4 — Kích hoạt bảo mật 2 lớp (MFA):**
- Mở trình duyệt vào `/admin/login` → đăng nhập bằng email & mật khẩu vừa tạo.
- Quét mã QR bằng **Google Authenticator**, nhập mã 6 số và lưu lại bộ **Recovery Codes**.

---

### Trường hợp B — Tạo thêm tài khoản Admin cho đồng đội (khi DB đã có sẵn 1 Admin)
Không cần (và không chạy lại được) `ADMIN_BOOTSTRAP=true`. Thay vào đó:
1. Đồng đội vào `/register` đăng ký một tài khoản bình thường bằng email của họ.
2. Admin hiện tại đăng nhập `/admin` → vào mục **Tài khoản** → tìm tài khoản đồng đội → đổi vai trò thành **`ADMIN`**.
3. Lần đầu đồng đội đăng nhập tại `/admin/login`, hệ thống sẽ yêu cầu quét QR Google Authenticator để thiết lập MFA riêng cho họ.

---

### Xử lý nhanh nếu quên mật khẩu Admin vừa bootstrap trên DB mới
Vào **Supabase → SQL Editor**, chạy 4 dòng sau để xóa Admin cũ rồi làm lại **Trường hợp A**:
```sql
DELETE FROM aitutor.audit_logs WHERE actor_user_id IN (SELECT id FROM aitutor.users WHERE role = 'ADMIN');
DELETE FROM aitutor.admin_recovery_codes WHERE user_id IN (SELECT id FROM aitutor.users WHERE role = 'ADMIN');
DELETE FROM aitutor.admin_mfa_credentials WHERE user_id IN (SELECT id FROM aitutor.users WHERE role = 'ADMIN');
DELETE FROM aitutor.users WHERE role = 'ADMIN';
```

---

## 4. Reset toàn bộ DB về trạng thái sạch ban đầu (khi cần)
Vào **Supabase → SQL Editor**, chạy:
```sql
DROP SCHEMA IF EXISTS aitutor CASCADE;
```
Sau đó khởi động lại Backend, Flyway sẽ tự dựng mới toàn bộ từ `V1` đến `V25`.
