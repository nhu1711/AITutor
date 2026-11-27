# Hướng dẫn clone và chạy Catemy trên Windows

Hướng dẫn này dùng **PowerShell**, chạy ứng dụng trên máy cá nhân. Ví dụ bên dưới giả sử repository đã được push lên GitHub và bạn có quyền truy cập repository đó.

## 1. Chuẩn bị

Cài các công cụ sau:

| Công cụ | Yêu cầu | Dùng để |
|---|---|---|
| Git | Phiên bản hiện hành | Clone và cập nhật mã nguồn. |
| Node.js và npm | Node.js 20 trở lên; npm đi kèm Node.js | Chạy frontend React. |
| JDK | Java 17 | Chạy backend Spring Boot. |
| Maven | 3.9 trở lên | Cài dependency và chạy backend. |
| PostgreSQL | 15 trở lên | Lưu dữ liệu xác thực. Có thể cài thêm pgAdmin để quản lý. |
| Docker Desktop | Tùy chọn | Chạy Mailpit để nhận email OTP thử nghiệm. |

Mở PowerShell mới sau khi cài, kiểm tra lệnh đã nhận diện:

```powershell
git --version
node --version
npm --version
java -version
mvn --version
psql --version
```

Nếu `java` hoặc `mvn` không nhận diện, kiểm tra `JAVA_HOME` trỏ đến JDK 17 và cấu hình `PATH`. Nếu `psql` không nhận diện, bạn vẫn có thể tạo database bằng pgAdmin hoặc thêm thư mục `bin` của PostgreSQL vào `PATH`.

## 2. Clone dự án

Chọn nơi lưu dự án rồi chạy:

```powershell
cd D:\
git clone https://github.com/nhu1711/AITutor.git
cd AITutor
```

Nếu GitHub yêu cầu quyền truy cập, chủ repository cần cấp quyền cho tài khoản của bạn. Nếu đã clone nhưng không thấy thay đổi mới nhất, vào thư mục `AITutor` và dùng `git pull` sau khi kiểm tra các thay đổi cục bộ.

Cấu trúc liên quan:

```text
AITutor/
├── frontend/
│   ├── .env.example
│   └── .env             ← tạo trên máy của bạn
├── backend/
│   ├── .env.example
│   └── .env             ← tạo trên máy của bạn
├── .env.example
└── docs/
```

## 3. Tạo file môi trường

Các file `.env` thật được Git bỏ qua và **không có sẵn sau khi clone**. Có hai cách:

1. Tự tạo từ file mẫu bằng lệnh bên dưới, rồi điền giá trị phù hợp với máy của bạn. Đây là cách nên dùng.
2. Nếu người quản lý dự án cung cấp file cấu hình qua kênh riêng an toàn, đặt file frontend vào `AITutor/frontend/.env` và file backend vào `AITutor/backend/.env`. Không đăng lên GitHub hay gửi trong nhóm công khai; xem lại cấu hình database/email trước khi chạy.

Từ thư mục gốc `AITutor`, tạo bản sao nếu các file chưa tồn tại:

```powershell
Copy-Item frontend/.env.example frontend/.env
Copy-Item backend/.env.example backend/.env
```

Không chạy lệnh sao chép đè lên `.env` đã có cấu hình cần giữ. Lưu tên chính xác là `.env`, không phải `.env.txt`. File `.env.example` ở thư mục gốc là mẫu riêng; các lệnh chạy dưới đây dùng hai file trong `frontend` và `backend`, không yêu cầu tạo `.env` gốc.

### Frontend

Mở `frontend/.env` và đặt:

```ini
VITE_API_MODE=real
VITE_API_BASE_URL=http://localhost:8080/api/v1
```

File mẫu mặc định là `VITE_API_MODE=mock`; đổi sang `real` để frontend khôi phục phiên đăng nhập qua backend thật. Trong chế độ phát triển, các API học tập vẫn được MSW phục vụ bằng mock. Không đặt mật khẩu hay secret trong frontend vì biến `VITE_` có thể xuất hiện trong mã gửi đến trình duyệt.

### Backend

Mở `backend/.env`, giữ các thiết lập localhost phù hợp và điền tối thiểu:

```ini
SERVER_PORT=8080
DB_HOST=localhost
DB_PORT=5432
DB_NAME=ai_tutor
DB_USERNAME=ai_tutor
DB_PASSWORD=<mat-khau-postgresql-cua-ban>
CORS_ALLOWED_ORIGIN=http://localhost:5173
FRONTEND_ORIGIN=http://localhost:5173
COOKIE_SECURE=false
OTP_HMAC_SECRET=<chuoi-ngau-nhien-dai>
```

Thay cả dấu `<...>` bằng giá trị thật của bạn; tên database, user và mật khẩu phải khớp cấu hình PostgreSQL ở bước 4. Có thể tạo chuỗi ngẫu nhiên cho `OTP_HMAC_SECRET` bằng lệnh sau, rồi tự dán kết quả vào file `.env`:

```powershell
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
[Convert]::ToBase64String($bytes)
```

Nếu PowerShell cũ không hỗ trợ `Fill`, dùng `openssl rand -base64 32` nếu đã cài OpenSSL. Không chia sẻ khóa hoặc lưu vào repository. `COOKIE_SECURE=false` chỉ phù hợp với HTTP localhost; cấu hình môi trường HTTPS riêng khi triển khai.

Các biến `MAIL_*` trong mẫu mặc định hướng tới Mailpit tại `localhost:1025`. `MFA_ENCRYPTION_KEY` chỉ cần khi dùng luồng admin MFA; tạo khóa riêng bằng `./backend/scripts/generate-mfa-key.ps1` từ gốc dự án và bảo quản ổn định. `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` dành cho đăng nhập Google; chỉ điền thông tin OAuth của môi trường được phép sử dụng. Chưa có thông tin đó thì chưa thể kiểm thử đăng nhập Google.

## 4. Tạo database PostgreSQL

Đảm bảo PostgreSQL đang chạy. Dùng pgAdmin hoặc tài khoản PostgreSQL có quyền quản trị để tạo database riêng cho máy phát triển. Ví dụ, mở `psql` với tài khoản quản trị và thực hiện:

```sql
CREATE USER ai_tutor WITH PASSWORD 'mat-khau-rieng-cua-ban';
CREATE DATABASE ai_tutor OWNER ai_tutor;
```

Đây là giá trị minh họa: tự chọn mật khẩu, rồi đặt đúng trong `backend/.env`. Nếu user/database đã tồn tại, không chạy lại lệnh tạo tương ứng; kiểm tra quyền và cấu hình thay vì xóa dữ liệu. User kết nối cần quyền tạo schema trong database mới và quyền thao tác trên schema. Không dùng database có dữ liệu quan trọng để thử thiết lập mới.

Khi chạy backend với profile `database`, Flyway được cấu hình tạo schema `aitutor` và chạy các migration hiện có. Không chỉnh sửa hoặc xóa migration đã áp dụng. Nếu kết nối vào database đã có schema/dữ liệu, kiểm tra trạng thái Flyway và backup trước khi chạy; không tự ý baseline hay xóa dữ liệu.

## 5. Chạy backend

Mở PowerShell tại thư mục `AITutor`:

```powershell
cd backend
$env:SPRING_PROFILES_ACTIVE = 'database'
mvn spring-boot:run
```

Giữ cửa sổ này mở. Lần đầu Maven cần tải dependency. Backend mặc định chạy ở `http://localhost:8080`; kiểm tra `http://localhost:8080/actuator/health` khi ứng dụng khởi động xong. Chạy lệnh từ thư mục `backend` để Spring đọc đúng `backend/.env`.

Biến `$env:SPRING_PROFILES_ACTIVE` chỉ áp dụng trong cửa sổ PowerShell hiện tại. Nếu mở cửa sổ mới để chạy lại backend, đặt lại biến đó. Nếu backend không khởi động, đọc lỗi đầu tiên trong terminal: thường cần kiểm tra PostgreSQL đang chạy, thông tin DB, quyền schema hoặc cổng 8080 đang được sử dụng.

## 6. Chạy frontend

Mở **một cửa sổ PowerShell khác**, vào thư mục dự án rồi chạy:

```powershell
cd D:\AITutor\frontend
npm install
npm run dev
```

Nếu clone ở nơi khác, thay `D:\AITutor` bằng đường dẫn thực tế. Giữ terminal mở và vào `http://localhost:5173`. Nếu Vite chọn cổng khác vì 5173 đang bận, sửa `CORS_ALLOWED_ORIGIN` và `FRONTEND_ORIGIN` trong backend cho khớp origin mới, rồi khởi động lại backend. Sau khi đổi `.env` frontend, khởi động lại Vite.

## 7. Kiểm tra đăng ký và đăng nhập

Đăng ký Student/Teacher bằng email cần dịch vụ SMTP để nhận OTP. Với cấu hình Mailpit mặc định và Docker Desktop đang chạy, mở terminal thứ ba:

```powershell
docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit
```

Mở `http://localhost:8025` để xem hộp thư thử nghiệm. Tại ứng dụng, đăng ký tài khoản, lấy mã OTP trong Mailpit, xác thực rồi đăng nhập. Mailpit chỉ là hộp thư phát triển cục bộ, không gửi email thật. Nếu dùng SMTP khác, cập nhật các biến `MAIL_*` tương ứng và khởi động lại backend.

Sau khi đăng nhập, có thể vào khu vực học sinh để xem bài học và luyện tập. **Nội dung và tiến độ học tập hiện dùng mock trong bộ nhớ trình duyệt**, nên có thể bị đặt lại khi tải lại trang; không nhầm với tài khoản xác thực đã lưu PostgreSQL.

Google OAuth và admin MFA là các luồng tùy chọn có cấu hình bổ sung; xem [README](../README.md) trước khi thử. Nếu không cấu hình Google mà backend báo lỗi liên quan OAuth client, kiểm tra cấu hình client trong log và trao đổi với người quản lý dự án; không dùng thông tin OAuth thật của người khác tùy tiện.

## 8. Kiểm tra thường gặp

| Hiện tượng | Cách kiểm tra |
|---|---|
| `git clone` bị từ chối | Kiểm tra URL, quyền repository và phương thức xác thực GitHub. |
| `npm`, `java`, `mvn` không nhận | Cài công cụ, kiểm tra `PATH`/`JAVA_HOME`, mở terminal mới. |
| Không kết nối được database | Kiểm tra PostgreSQL, host/port, database, user/mật khẩu và quyền trong `.env`. |
| Không thấy OTP | Xem Mailpit/Docker có đang chạy và `MAIL_HOST`/`MAIL_PORT` đúng không. |
| Frontend không gọi được backend | Kiểm tra hai terminal, URL, `VITE_API_MODE=real`, CORS và cổng. |
| Nội dung học thiếu | Xác nhận đang chạy `npm run dev`, MSW khởi động thành công và mã nguồn đã được push/clone đầy đủ. |

Dừng ứng dụng bằng `Ctrl+C` trong từng terminal. Trước khi đóng góp mã, dùng `git status` để kiểm tra file sắp commit; không thêm `.env` hay bí mật vào Git.
