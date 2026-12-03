# Teacher và Parent API

Các API dưới đây dùng prefix `/api/v1`, session cookie của ứng dụng và CSRF token hiện tại. Frontend gửi credentials cùng request; mọi API kiểm tra vai trò và quan hệ dữ liệu ở backend.

## Teacher

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `GET` | `/teacher/classes/{classroomId}/progress` | Tiến độ từng học sinh: Mastery, bài được giao và tỷ lệ Assessment |
| `GET` | `/teacher/students/{studentId}/learning` | Hồ sơ tiến độ theo kỹ năng đã có từ learning-data module |
| `GET` | `/teacher/students/{studentId}/skills/{skillCode}/history` | Lịch sử Practice, Assessment, Hint và Error Evidence |
| `GET` | `/teacher/classes/{classroomId}/evidence-groups` | Tổng hợp Error Evidence theo kỹ năng/lỗi, kèm số lần quan sát và số Attempt riêng biệt mỗi học sinh |
| `POST` | `/teacher/classes/{classroomId}/recommendations/refresh` | Tạo/làm mới đề xuất ôn tập dựa trên Error Evidence |
| `GET` | `/teacher/classes/{classroomId}/recommendations` | Danh sách đề xuất trong lớp |
| `POST` | `/teacher/recommendations/{recommendationId}/review` | Giáo viên duyệt, đổi bài được duyệt, hoặc từ chối |

Ví dụ review:

```json
{"decision":"ACCEPTED","title":"Ôn tập phép đếm"}
```

```json
{"decision":"MODIFIED","exerciseId":123,"title":"Luyện thêm cách đếm"}
```

```json
{"decision":"REJECTED"}
```

Chỉ `TEACHER` đã xác thực, email đã xác minh, trạng thái được duyệt và sở hữu lớp mới đọc được dữ liệu. Recommendation hiện dùng `evidenceAttemptCount` cho cùng một Error Type, là số Attempt khác nhau ghi nhận loại lỗi đó. Guard tạm thời yêu cầu ít nhất 2 Attempt khác nhau có cùng Error Type, Mastery chưa là `MASTERED`, và có Exercise được duyệt thuộc Skill đó. Đây là ngưỡng kỹ thuật phòng tránh kết luận từ một lỗi đơn lẻ hoặc hai lỗi khác loại; nhóm chưa phê duyệt nó thành Business Rule. Nó không phải chẩn đoán về khó khăn hoặc năng lực học sinh. Nội dung giải thích nêu dữ liệu đã ghi. Đề xuất không tự giao bài. Khi duyệt/sửa, hệ thống dùng Teacher assignment service để tạo Practice assignment cho đúng học sinh/lớp và chỉ chọn Exercise đã duyệt cùng Skill. Quyết định và assignment ID được lưu trên hàng `recommendations`.

UC-16 hiện **PARTIAL**: `evidence-groups` trả tổng hợp theo lỗi, với số occurrence và `attemptCount` riêng biệt cho từng học sinh. API chưa trả ánh xạ từng occurrence cụ thể sang `attemptId`, nên giao diện chưa drill-down trực tiếp từ một Error Evidence tới lần làm tương ứng. `skill history` có danh sách Attempt và tổng hợp loại lỗi, nhưng hai dữ liệu đó chưa được nối theo từng Evidence.

## Parent

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `POST` | `/parent/link-code` | Student đang đăng nhập phát hành mã một lần, hạn 15 phút |
| `POST` | `/parent/links` | Parent nhập mã do Student chia sẻ để xác nhận quan hệ |
| `GET` | `/parent/children` | Danh sách học sinh đã liên kết |
| `DELETE` | `/parent/children/{studentId}` | Hủy quan hệ; không xóa lịch sử học tập |
| `GET` | `/parent/children/{studentId}/progress?from=YYYY-MM-DD&to=YYYY-MM-DD` | Hồ sơ kỹ năng, hoạt động và bài được giao |
| `GET` | `/parent/children/{studentId}/activities?from=YYYY-MM-DD&to=YYYY-MM-DD` | Practice và Assessment đã hoàn tất |
| `GET` | `/parent/children/{studentId}/report?from=YYYY-MM-DD&to=YYYY-MM-DD` | Tổng hợp đúng, Hint, Assessment và bài giao |

Nếu bỏ `from`/`to`, API dùng 30 ngày gần nhất theo UTC. Khoảng thời gian tối đa 365 ngày. Tỷ lệ không có dữ liệu trả `null`, không bị biến thành 0%. Các số liệu hoạt động được lọc theo khoảng ngày; Mastery trả về là mức hiện tại tại thời điểm đọc API. Schema chưa lưu snapshot Mastery theo từng thời điểm, vì vậy không được hiểu Mastery đó là mức tại ngày cuối của khoảng lọc. Parent UI cũng hiển thị lưu ý này. UC-22 còn **PARTIAL** cho tới khi có dữ liệu snapshot nếu nghiệp vụ yêu cầu xem Mastery lịch sử. Parent phải có role `PARENT`, trạng thái active và email đã xác minh. Backend kiểm tra bảng `parent_student_links` trước mọi lần đọc/xóa hồ sơ học sinh. Mã gốc không được lưu; database chỉ lưu SHA-256. Parent chỉ thấy lịch sử học tập và Assignment, không thấy answer key hoặc Recommendation đang chờ Teacher duyệt.

## Luồng liên kết

1. Student đăng nhập, vào `/student/parent-link`, chọn **Tạo mã liên kết** và tự chia sẻ mã với Parent.
2. Parent đăng ký role **Phụ huynh** qua luồng tài khoản hiện có, xác minh email rồi đăng nhập.
3. Parent nhập mã tại `/parent`. API chỉ tạo quan hệ khi mã chưa hết hạn/chưa dùng và role Parent hợp lệ.
4. Parent có thể hủy liên kết. Việc này chỉ xóa quan hệ truy cập, không thay đổi Attempt, AssessmentSession, Mastery hay Assignment.

## Giả định cần nhóm xác nhận

- Phạm vi UC đã xác nhận trong yêu cầu dự án được dùng làm nguồn nghiệp vụ. Bản BR/FR/NFR đầy đủ chưa có trong repository.
- Cơ chế Student phát hành mã một lần được chọn để yêu cầu sự đồng thuận của học sinh mà không cho Parent tra cứu tài khoản bằng username/email.
- UC-18 hiện chỉ đề xuất ôn tập khi có Error Evidence quan sát được và Exercise cùng Skill còn khả dụng. Chưa tự sinh Assessment hay xếp nhóm từ các lượt sai chưa được phân loại.
