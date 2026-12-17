# Teacher và Parent API

Các API dưới đây dùng prefix `/api/v1`, session cookie của ứng dụng và CSRF token hiện tại. Frontend gửi credentials cùng request; mọi API kiểm tra vai trò và quan hệ dữ liệu ở backend.

## Teacher

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `GET` | `/teacher/classes/{classroomId}/progress` | Tiến độ từng học sinh: Mastery, bài được giao, tỷ lệ Assessment, cùng số Practice, Practice đúng, tỷ lệ Practice, Hint và hỗ trợ AI |
| `GET` | `/teacher/students/{studentId}/learning?from&to` | Hồ sơ tiến độ theo kỹ năng; `from`/`to` (ISO-8601, `to` không bao gồm) là tùy chọn |
| `GET` | `/teacher/students/{studentId}/skills/{skillCode}/history?from&to` | Lịch sử Practice, Assessment, Hint, hỗ trợ AI và Error Evidence, lọc theo khoảng thời gian tùy chọn |
| `GET` | `/teacher/classes/{classroomId}/evidence-groups` | Tổng hợp Error Evidence theo kỹ năng/lỗi, kèm số lần quan sát và số Attempt riêng biệt mỗi học sinh |
| `GET` | `/teacher/classes/{classroomId}/evidence-groups/{skillCode}/{errorCode}/students/{studentId}/occurrences` | Drill-down từng occurrence tới Attempt thuộc học sinh trong lớp |
| `POST` | `/teacher/classes/{classroomId}/recommendations/refresh` | Tạo/làm mới đề xuất ôn tập dựa trên Error Evidence |
| `GET` | `/teacher/classes/{classroomId}/recommendations` | Danh sách đề xuất trong lớp |
| `POST` | `/teacher/recommendations/{recommendationId}/review` | Giáo viên duyệt, đổi bài được duyệt, hoặc từ chối; có thể kèm `availableFrom`/`dueAt` |
| `POST` | `/teacher/classes/{classroomId}/recommendations/review-batch?confirmedSimilar=` | Áp dụng một quyết định cho nhiều đề xuất PENDING cùng lớp và cùng Skill; duyệt/sửa tạo **một** Practice assignment cho tất cả học sinh liên quan |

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

```json
{"decision":"ACCEPTED","dueAt":"2026-12-20T10:00:00Z"}
```

Review theo nhóm (tối đa 60 đề xuất; trùng id, khác lớp, khác Skill hoặc đã xử lý đều bị từ chối, không có thay đổi nào được ghi):

```json
{"recommendationIds":[11,12],"decision":"MODIFIED","exerciseId":123,"dueAt":"2026-12-20T10:00:00Z"}
```

Cảnh báo bài tương tự (BR-19, HTTP 409 `SIMILAR_ASSIGNMENT`) áp dụng như khi giao bài thường; gửi lại với `confirmedSimilar=true` sau khi giáo viên xác nhận. Từ chối theo nhóm không tạo assignment.

"Hỗ trợ AI" là số lượt `hint_usages` có `source = 'AI'` đã được AI Tutor ghi nhận; chỉ đọc, không thay đổi luồng AI Tutor. Số Hint (`hint_count`) đã bao gồm các lượt này. Tiến độ lớp lọc phần Practice theo `skillCode`, `activity` và khoảng thời gian giống các chỉ số khác.

Khi giao bài (UC-12), giáo viên có thể chọn nhanh người nhận theo một nhóm khó khăn UC-17 của lớp (`difficulty-groups`). Nhóm được tính động từ Error Evidence, không lưu thành bảng riêng.

Chỉ `TEACHER` đã xác thực, email đã xác minh, trạng thái được duyệt và sở hữu lớp mới đọc được dữ liệu. Recommendation hiện dùng `evidenceAttemptCount` cho cùng một Error Type, là số Attempt khác nhau ghi nhận loại lỗi đó. Guard tạm thời yêu cầu ít nhất 2 Attempt khác nhau có cùng Error Type, Mastery chưa là `MASTERED`, và có Exercise được duyệt thuộc Skill đó. Đây là ngưỡng kỹ thuật phòng tránh kết luận từ một lỗi đơn lẻ hoặc hai lỗi khác loại; nhóm chưa phê duyệt nó thành Business Rule. Nó không phải chẩn đoán về khó khăn hoặc năng lực học sinh. Nội dung giải thích nêu dữ liệu đã ghi. Đề xuất không tự giao bài. Khi duyệt/sửa, hệ thống dùng Teacher assignment service để tạo Practice assignment cho đúng học sinh/lớp và chỉ chọn Exercise đã duyệt cùng Skill. Quyết định và assignment ID được lưu trên hàng `recommendations`.

UC-16: mở rộng một nhóm tại `/teacher/analytics` để xem từng occurrence cùng `evidenceId`, `attemptId`, loại Skill/lỗi, mô tả và độ tin cậy đã ghi, thời điểm phát hiện, Exercise/version, context, số lượt làm, thời điểm bắt đầu và nộp. API chỉ trả attempt đã nộp và Assessment đã hoàn tất. Teacher phải sở hữu lớp và Student vẫn phải là thành viên lớp đó; request cho lớp/học sinh ngoài phạm vi bị từ chối. Response không chứa `answer_data`, `answer_key`, hay answer/grading rule. Số lần và số Attempt riêng biệt vẫn được lấy từ `evidence-groups`.

UC-17 dùng ngưỡng kỹ thuật tạm thời: chỉ tạo đề xuất lặp lại khi cùng Error Type có Evidence trên ít nhất hai Attempt khác nhau, chưa MASTERED và còn Exercise được duyệt cùng Skill. UI phân biệt quan sát đơn lẻ với số Attempt và ghi rõ ngưỡng này chưa được phê duyệt thành Business Rule. Đây là gợi ý có căn cứ, không phải kết luận về năng lực hay nguyên nhân lỗi.

## Parent

| Method | Endpoint | Mục đích |
| --- | --- | --- |
| `POST` | `/parent/link-code` | Student đang đăng nhập phát hành mã một lần, hạn 15 phút |
| `POST` | `/parent/links` | Parent nhập mã do Student chia sẻ để xác nhận quan hệ |
| `GET` | `/parent/children` | Danh sách học sinh đã liên kết |
| `DELETE` | `/parent/children/{studentId}` | Hủy quan hệ; không xóa lịch sử học tập |
| `GET` | `/parent/children/{studentId}/progress?from=YYYY-MM-DD&to=YYYY-MM-DD` | Hồ sơ kỹ năng, hoạt động và bài được giao |
| `GET` | `/parent/children/{studentId}/activities?from=YYYY-MM-DD&to=YYYY-MM-DD` | Practice và Assessment đã hoàn tất |
| `GET` | `/parent/children/{studentId}/report?from=YYYY-MM-DD&to=YYYY-MM-DD` | Tổng hợp đúng, Hint, hỗ trợ AI, Assessment và bài giao |
| `GET` | `/parent/children/{studentId}/skills/{skillCode}/history?from=YYYY-MM-DD&to=YYYY-MM-DD` | Lịch sử một kỹ năng: Practice, Assessment và các mức Mastery đã ghi khi hoàn tất Assessment |

Nếu bỏ `from`/`to`, API dùng 30 ngày gần nhất theo UTC. Khoảng thời gian tối đa 365 ngày. Tỷ lệ không có dữ liệu trả `null`, không bị biến thành 0%. Số Practice, Hint, Assessment và Assignment trong report được lọc theo khoảng ngày; kiểm thử PostgreSQL đối chiếu các chỉ số với fixture và xác nhận thao tác đọc không làm thay đổi Mastery. Mastery trả về là **mức hiện tại tại thời điểm đọc API**, không phải mức ở ngày cuối khoảng lọc. UI cũng hiển thị lưu ý này. Lịch sử Mastery của một kỹ năng (`masteryHistory`) chỉ lấy từ `assessment_result_snapshots`, tức mức đã được ghi lại tại thời điểm hoàn tất từng Assessment trong khoảng lọc; hệ thống không suy diễn ngược mức Mastery từ mức hiện tại. Parent phải có role `PARENT`, trạng thái active và email đã xác minh. Backend kiểm tra bảng `parent_student_links` trước mọi lần đọc/xóa hồ sơ học sinh. Mã gốc không được lưu; database chỉ lưu SHA-256. Parent chỉ thấy lịch sử học tập và Assignment, không thấy answer key hoặc Recommendation đang chờ Teacher duyệt.

## Luồng liên kết

1. Student đăng nhập, vào `/student/parent-link`, chọn **Tạo mã liên kết** và tự chia sẻ mã với Parent.
2. Parent đăng ký role **Phụ huynh** qua luồng tài khoản hiện có, xác minh email rồi đăng nhập.
3. Parent nhập mã tại `/parent`. API chỉ tạo quan hệ khi mã chưa hết hạn/chưa dùng và role Parent hợp lệ.
4. Parent có thể hủy liên kết. Việc này chỉ xóa quan hệ truy cập, không thay đổi Attempt, AssessmentSession, Mastery hay Assignment.

## Giả định cần nhóm xác nhận

- Phạm vi UC đã xác nhận trong yêu cầu dự án được dùng làm nguồn nghiệp vụ. Bản BR/FR/NFR đầy đủ chưa có trong repository.
- Cơ chế Student phát hành mã một lần được chọn để yêu cầu sự đồng thuận của học sinh mà không cho Parent tra cứu tài khoản bằng username/email.
- UC-18 hiện chỉ đề xuất ôn tập khi có Error Evidence quan sát được và Exercise cùng Skill còn khả dụng. Chưa tự sinh Assessment hay xếp nhóm từ các lượt sai chưa được phân loại.
