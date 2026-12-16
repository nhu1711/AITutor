# Hướng dẫn tạo Bài giảng Tương tác & Giọng đọc F5-TTS-Vietnamese trên Google Colab

Tài liệu này ghi lại quy trình chuẩn để xây dựng một **Bài giảng hoạt hình tương tác** (JSON-driven Interactive Lesson) cho học sinh tiểu học trên **Catemy**, sử dụng giọng đọc tiếng Việt miễn phí không giới hạn từ **F5-TTS-Vietnamese** chạy trên Google Colab (GPU T4) và đồng bộ chính xác hình động với lời nói.

*Bài mẫu tham chiếu:* `NUM-01` (`lesson-num-count` — Đếm đối tượng trong phạm vi 10).

---

## 1. Tổng quan kiến trúc

Thay vì dựng file video `.mp4` tĩnh một chiều (nặng dung lượng, không tương tác trực tiếp) hoặc gọi API TTS trực tiếp lúc học sinh đang học (tốn quota/độ trễ), Catemy sử dụng mô hình **bài giảng tương tác theo kịch bản**:

- **Trình phát tái sử dụng:** `frontend/src/features/learning/components/InteractiveLessonPlayer.tsx` + `interactiveLessonPlayer.css`.
- **Dữ liệu kịch bản:** `frontend/src/features/learning/data/interactiveLessons.ts` (đăng ký theo `lessonId`).
- **Đồ họa đồng bộ Catemy V4:** Tái sử dụng trực tiếp `CatemyAvatarSvg` (`CatemyMascot.tsx`) và `MathObjectArtwork.tsx`.
- **Âm thanh tĩnh (Offline TTS):** Lưu trong `frontend/public/audio/<ma-bai>/` (phát trực tiếp bằng `<audio>`, **0 lần gọi API AI lúc runtime**, tự fallback sang Web Speech TTS nếu thiếu file).
- **Hiển thị trên `LearnPage`:** Khi một `lessonId` có kịch bản trong `INTERACTIVE_LESSONS`, trang `/student/lessons/:lessonId/learn` tự động hiển thị thanh **tab lướt ngang** gồm:
  1. `Bài giảng tương tác`
  2. `Video bài giảng` *(nếu bài có link YouTube/video từ Admin)*
  3. `Tài liệu bài học` *(nếu bài có học liệu chữ/ảnh/tia số)*

---

## 2. Bước 1 — Soạn kịch bản bài giảng tương tác

### Nguyên tắc sư phạm cho học sinh lớp 1 (6–7 tuổi)
1. **Thời lượng gọn:** Khoảng 2–3 phút (6–8 cảnh), trong đó có **2–3 điểm dừng tương tác**.
2. **Mỗi điểm dừng chỉ 1 thao tác đơn giản:** Chạm đánh dấu đồ vật hoặc bấm chọn 1 trong 3 thẻ số lớn.
3. **Phản hồi nhẹ nhàng, không làm bé nản hoặc bị kẹt:**
   - **Chọn ĐÚNG:** Catemy nhảy ăn mừng + pháo hoa + khen 1 câu ngắn → tự chuyển cảnh sau ~1 giây.
   - **Chọn SAI:** Catemy **lắc đầu nhẹ** + nói 1 câu động viên ngắn → đợi đọc xong hẳn rồi **chỉnh mẫu trực tiếp ngay tại chỗ** (bật sáng từng đồ vật theo đúng nhịp đọc + khoanh vàng đáp án đúng) → hiện nút **Tiếp tục**.

### Quy tắc viết lời thoại cho F5-TTS-Vietnamese đọc chuẩn 100%
- **Viết chữ thường toàn bộ số:** Ghi `một, hai, ba, bốn, mười` thay vì `1, 2, 3, 4, 10`.
- **Phiên âm từ tiếng Anh / tên riêng:** Ghi `ca tê mi` thay vì `Catemy`.
- **Dùng dấu phẩy `,` để tạo nhịp nghỉ tự nhiên** khi đếm (VD: `một, hai, ba, bốn`).
- **Mỗi file audio nên dài 3–15 giây** để F5-TTS giữ ngữ điệu ổn định và dễ đồng bộ hình động.

---

## 3. Bước 2 — Tạo giọng đọc tiếng Việt trên Google Colab (F5-TTS-Vietnamese)

### Chuẩn bị
- **Repo:** `https://github.com/nguyenthienhy/F5-TTS-Vietnamese`
- **Checkpoint tiếng Việt (1.000 giờ ViVoice):** `hynt/F5-TTS-Vietnamese-ViVoice` trên Hugging Face.
- **File giọng mẫu (`ref.wav`):** Dài **5–10 giây**, giọng rõ, ít tạp âm, kèm câu `REF_TEXT` khớp **chính xác 100%** nội dung file mẫu.
  - *Mẹo:* Có thể thu âm giọng thật của bạn (6–10 giây), hoặc dùng 1 clip giọng mẫu chất lượng cao (VD: 1 câu mẫu 7 giây xuất từ Gemini TTS Kore) để nhân bản giọng đó không giới hạn.

### Tạo Notebook trên Google Colab
Mở `https://colab.research.google.com` → **Runtime → Change runtime type → T4 GPU → Save**, rồi chạy lần lượt 4 cell sau:

#### Cell 1: Cài đặt & tải checkpoint
> **Lưu ý quan trọng:** Trên Hugging Face `hynt/F5-TTS-Vietnamese-ViVoice`, file bảng chữ cái tên là **`config.json`** (không phải `vocab.txt`), nên cần copy sang `vocab.txt` để lệnh `f5-tts_infer-cli` không báo `FileNotFoundError`.

```python
!nvidia-smi
!git clone -q https://github.com/nguyenthienhy/F5-TTS-Vietnamese.git
%cd /content/F5-TTS-Vietnamese
!pip install -q -e . huggingface_hub

from huggingface_hub import snapshot_download
snapshot_download(
    repo_id="hynt/F5-TTS-Vietnamese-ViVoice",
    local_dir="/content/F5-TTS-Vietnamese-ViVoice",
    allow_patterns=["model_last.pt", "vocab.txt", "config.json"]
)
!cp /content/F5-TTS-Vietnamese-ViVoice/config.json /content/F5-TTS-Vietnamese-ViVoice/vocab.txt
print("Đã cài đặt xong F5-TTS-Vietnamese!")
```

#### Cell 2: Upload giọng mẫu `ref.wav` và khai báo `REF_TEXT`
```python
from google.colab import files
import shutil

uploaded = files.upload()
ref_filename = list(uploaded.keys())[0]
shutil.copy(ref_filename, "/content/ref.wav")

# Sửa đúng 100% nội dung trong file ref.wav bạn vừa upload
REF_TEXT = "đến lượt em trên màn hình có mấy quả táo em bấm vào số đúng nhé"
print("Đã nạp giọng mẫu:", ref_filename)
```

#### Cell 3: Nghe thử 1 câu trước khi xuất hàng loạt
```python
from IPython.display import Audio, display

!f5-tts_infer-cli \
  --model "F5TTS_Base" \
  --ref_audio "/content/ref.wav" \
  --ref_text "đến lượt em trên màn hình có mấy quả táo em bấm vào số đúng nhé" \
  --gen_text "xin chào các bạn nhỏ, mình là ca tê mi đây, cùng đếm với mình nhé, một, hai, ba" \
  --speed 0.95 \
  --vocoder_name vocos \
  --vocab_file "/content/F5-TTS-Vietnamese-ViVoice/vocab.txt" \
  --ckpt_file "/content/F5-TTS-Vietnamese-ViVoice/model_last.pt" \
  --output_dir "/content/test_out" \
  --output_file "test.wav"

display(Audio("/content/test_out/test.wav"))
```

#### Cell 4: Xuất trọn bộ audio của bài học & tải `.zip` về máy
```python
import os, subprocess, shutil
from google.colab import files

OUT_DIR = "/content/lesson-audio"
os.makedirs(OUT_DIR, exist_ok=True)

CLIPS = [
    ("01-intro.wav", "xin chào các bạn nhỏ, mình là ca tê mi đây..."),
    ("02-demo.wav", "bí kíp số một... một, hai, ba..."),
    # Thêm toàn bộ các cảnh & nhánh đúng / sai / chỉnh mẫu của bài học tại đây
]

for idx, (fname, text) in enumerate(CLIPS, 1):
    print(f"[{idx}/{len(CLIPS)}] Đang tạo {fname}...")
    subprocess.run([
        "f5-tts_infer-cli",
        "--model", "F5TTS_Base",
        "--ref_audio", "/content/ref.wav",
        "--ref_text", REF_TEXT,
        "--gen_text", text,
        "--speed", "0.95",
        "--vocoder_name", "vocos",
        "--vocab_file", "/content/F5-TTS-Vietnamese-ViVoice/vocab.txt",
        "--ckpt_file", "/content/F5-TTS-Vietnamese-ViVoice/model_last.pt",
        "--output_dir", OUT_DIR,
        "--output_file", fname
    ], check=True)

shutil.make_archive("/content/lesson-audio", "zip", OUT_DIR)
files.download("/content/lesson-audio.zip")
```

---

## 4. Bước 3 — Đo mốc giây đồng bộ hình động & lời nói

**Tuyệt đối không đoán mò `setTimeout` cố định** vì mỗi file giọng đọc có nhịp ngắt nghỉ khác nhau. Sau khi giải nén thư mục audio về máy, chạy script Python ngắn sau để tìm **chính xác từng mốc giây (tính bằng RMS 50ms)** nơi các tiếng đếm (*một, hai, ba…*) và câu chốt kết quả vang lên:

```python
import wave, struct, pathlib

audio_dir = pathlib.Path(r"frontend/public/audio/num01")
for f in sorted(audio_dir.glob("*.wav")):
    wf = wave.open(str(f))
    sr, n = wf.getframerate(), wf.getnframes()
    samples = struct.unpack(f"<{n}h", wf.readframes(n))
    win = int(sr * 0.05)  # cửa sổ 50ms
    rms = [(sum(s * s for s in samples[i:i + win]) / win) ** 0.5 for i in range(0, n - win, win)]
    thr = max(rms) * 0.08
    segs, in_s, st = [], False, 0.0
    for idx, v in enumerate(rms):
        if v > thr and not in_s:
            in_s, st = True, idx * 0.05
        elif v <= thr and in_s:
            in_s = False
            if idx * 0.05 - st >= 0.12:
                segs.append((round(st, 2), round(idx * 0.05, 2)))
    if in_s:
        segs.append((round(st, 2), round(n / sr, 2)))
    print(f"=== {f.name} ({n / sr:.2f}s) ===\n  {segs}")
```

Đọc các khoảng phát âm ngắn đứng tách biệt nhau (tương ứng *"một"*, *"hai"*, *"ba"*…) rồi điền thẳng mốc giây vào `itemCueTimesSec`, `totalCueTimeSec`, `fixedItemCueTimesSec`, `fixedAnswerCueTimeSec`.

Trình phát `InteractiveLessonPlayer` đọc `audio.currentTime` mỗi `50ms` để kích hoạt hiệu ứng đúng giây đó, nên khi học sinh bấm **Tạm dừng / Phát tiếp** thì hình động cũng dừng và chạy tiếp đồng bộ hoàn toàn.

---

## 5. Bước 4 — Tích hợp bài giảng mới vào dự án Catemy

1. **Chép âm thanh tĩnh** vào `frontend/public/audio/<ma-bai>/` (ví dụ `frontend/public/audio/num02/`).
2. **Khai báo kịch bản mới** trong `frontend/src/features/learning/data/interactiveLessons.ts` và đăng ký vào map `INTERACTIVE_LESSONS`:
   ```ts
   const INTERACTIVE_LESSONS: Record<string, InteractiveLessonScript> = {
     "lesson-num-count": NUM_01_INTERACTIVE_LESSON,
     "lesson-num-read": NUM_02_INTERACTIVE_LESSON, // thêm bài mới tại đây
   };
   ```
3. **Các loại cảnh đã hỗ trợ sẵn trong `InteractiveLessonPlayer`:**
   - `INTRO`: Mở đầu kèm dải số nhún nhảy.
   - `DEMO_COUNT`: Đếm mẫu xếp thẳng hàng (`itemCueTimesSec` + `totalCueTimeSec`).
   - `DEMO_SCATTERED`: Đếm mẫu xếp rải rác theo tọa độ `%`.
   - `DEMO_TRAY`: Mô phỏng lấy đủ số lượng vào khay + mẹo số `0`.
   - `QUIZ_CHOICE`: Điểm dừng chọn đáp án (dạng hàng ngang `row` hoặc chia cụm `groups`) + nhánh sửa sai đồng bộ.
   - `QUIZ_TAP_CHOICE`: Điểm dừng chạm trực tiếp từng đồ vật để đánh dấu rồi chọn đáp án.
   - `OUTRO`: Tổng kết 3 bí kíp + nút chuyển thẳng sang trang **Luyện tập ngay**.
4. Nếu cần đồ vật mới ngoài 19 hình Pop-Art hiện có, bổ sung thêm `case` SVG trong `frontend/src/features/learning/components/MathObjectArtwork.tsx`.

---

## 6. Bước 5 — Kiểm tra trước khi commit

Chạy đủ bộ kiểm tra Frontend từ thư mục gốc:

```powershell
npm.cmd --prefix frontend run typecheck
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend test -- --run src/features/learning/pages/LearningPages.test.tsx
npm.cmd --prefix frontend run build
```

**Checklist kiểm thử thủ công trên trình duyệt (`/student/lessons/<lessonId>/learn`):**
- [ ] Thanh tab hiển thị đủ `Bài giảng tương tác`, `Video bài giảng` (nếu có), `Tài liệu bài học` (nếu có); chuyển tab tự ngắt tiếng.
- [ ] Hình bật sáng `1, 2, 3…` khớp đúng nhịp đọc ở các cảnh mẫu.
- [ ] Thử chọn **ĐÚNG** ở mỗi điểm dừng: Catemy nhảy ăn mừng + pháo hoa + tự chuyển cảnh.
- [ ] Thử chọn **SAI** ở mỗi điểm dừng: Catemy lắc đầu nhẹ → đọc hết câu động viên → tự đếm mẫu khớp tiếng và khoanh vàng đáp án đúng.
- [ ] Nút **Tạm dừng / Phát tiếp**, **Nghe lại**, **Cảnh trước / Cảnh sau**, **Tắt/Bật giọng đọc** hoạt động trơn tru và ngắt tiếng khi rời trang.
