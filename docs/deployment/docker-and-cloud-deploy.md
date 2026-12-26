# Hướng dẫn Deploy Catemy bằng Docker (Local & Online 24/7)

Bộ cấu hình Docker hỗ trợ **cả 2 môi trường** từ cùng một `Dockerfile`:
1. **Docker Local** (`docker-compose.yml`) — chạy trọn bộ Backend + Frontend trên máy cá nhân, kết nối Supabase.
2. **Deploy Online 24/7 miễn phí** — **Render Free (Docker Backend)** + **Vercel (Frontend)** + **UptimeRobot (giữ tỉnh 24/7)** + **Supabase (PostgreSQL)**.

---

## Phần 1: Chạy thử bằng Docker Local

Yêu cầu: Đã cài Docker Desktop và có sẵn file `backend/.env` (đã điền thông tin Supabase & `GEMINI_API_KEY`).

```bash
docker compose up --build
```

- Mở trình duyệt tại `http://localhost:5173` (Nginx tự chuyển tiếp `/api/*` sang container Backend).
- Kiểm tra health endpoint: `http://localhost:8080/api/v1/health` → trả về `{"status":"ok"}`.
- Dừng container: `docker compose down`.

---

## Phần 2: Deploy Online 24/7 (Render Free + Vercel + UptimeRobot)

### Bước 1 — Deploy Backend (Docker) lên Render
1. Vào [render.com](https://render.com) → **New +** → **Web Service** → chọn repo GitHub `AITutor`.
2. Cấu hình:
   - **Branch:** `feat/supabase-database`
   - **Root Directory:** `backend`
   - **Language / Runtime:** `Docker`
   - **Instance Type:** `Free`
3. Thêm các **Environment Variables** (copy từ `backend/.env`):
   - `SPRING_PROFILES_ACTIVE=database`
   - `DB_HOST`, `DB_PORT=5432`, `DB_NAME=postgres`, `DB_USERNAME`, `DB_PASSWORD`, `DB_SSLMODE=require`
   - `DB_POOL_MAX_SIZE=4`, `DB_POOL_MIN_IDLE=1`
   - `APP_AI_PROVIDER=gemini`, `GEMINI_API_KEY`, `APP_AI_GEMINI_MODEL=gemini-3.5-flash-lite`
   - `COOKIE_SECURE=true`
   - `CORS_ALLOWED_ORIGIN=https://<ten-app-cua-ban>.vercel.app`
4. Bấm **Create Web Service** → chờ build ~5 phút → lấy đường link Render (ví dụ `https://catemy-api.onrender.com`).
5. Mở `https://catemy-api.onrender.com/api/v1/health` thấy `{"status":"ok"}` là thành công!

### Bước 2 — Deploy Frontend lên Vercel
1. Sửa dòng `destination` trong `frontend/vercel.json`, thay `REPLACE-WITH-YOUR-RENDER-SERVICE.onrender.com` bằng đúng domain Render của bạn, rồi `git commit` + `git push`.
2. Vào [vercel.com](https://vercel.com) → **Add New Project** → chọn repo `AITutor`.
3. Cấu hình:
   - **Root Directory:** `frontend`
   - **Environment Variable:** `VITE_API_BASE_URL=/api/v1`
4. Bấm **Deploy** (~1–2 phút) → có ngay link HTTPS công khai `https://<ten-app-cua-ban>.vercel.app`.
5. Quay lại Render cập nhật `CORS_ALLOWED_ORIGIN` thành đúng link Vercel trên (nếu chưa điền ở Bước 1).

### Bước 3 — Giữ Backend tỉnh 24/7 (UptimeRobot miễn phí)
1. Vào [uptimerobot.com](https://uptimerobot.com) → **Add New Monitor**.
2. Chọn **HTTP(s)**, dán URL: `https://<ten-render-cua-ban>.onrender.com/api/v1/health`.
3. Đặt **Monitoring Interval:** `10 minutes` → lưu lại.
   *(Render Free cho 750 giờ/tháng — đủ giữ tỉnh liên tục 24/7 cho 1 Web Service!)*
