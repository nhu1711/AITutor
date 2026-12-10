# Quản lý bộ đề trong trang quản trị

Trang `/admin` cho xem bộ đề đã đăng ký, sao chép bộ đã công bố thành bản nháp, đổi thứ tự câu trong bản nháp, công bố và chọn một bộ cho lượt kiểm tra mới. API kiểm tra phiên admin MFA, tài khoản còn hoạt động và ghi audit cho thay đổi. API học sinh không trả đáp án.

## Nội dung và phiên bản

- Bản nháp hiện chỉ hỗ trợ thay đổi thứ tự các câu đã có; chưa có giao diện thêm/bớt câu, sửa nội dung, sửa đáp án hoặc tạo câu hỏi mới. Đó là phần việc còn lại của yêu cầu biên soạn bộ đề. Không ghi đè phiên bản đã công bố.
- Chỉ công bố bản nháp sau khi chạy lại kiểm tra hiện có của từng skill. NUM-01 yêu cầu khớp chính xác bộ A/B trong manifest, bao gồm thứ tự; vì vậy bản nháp NUM-01 đổi thứ tự sẽ không được công bố. NUM-02/03 phải đủ 11 số khác nhau, không đặt số liền kề cạnh nhau và giữ đúng policy. Bộ đã công bố bất biến. Không xóa hoặc thay thế dữ liệu lịch sử.
- Mỗi assessment có một lựa chọn bộ đề đã công bố cho các lượt mới. Phiên kiểm tra đang làm tiếp tục dùng đúng phiên bản đã ghim. Nếu chưa có cấu hình thì dùng bộ A phiên bản 1; công bố phiên bản mới không tự đổi lựa chọn. Nếu bộ được chọn không còn hợp lệ thì báo lỗi thay vì tự chuyển đề.
- Chỉ bộ đề được đăng ký trong `assessment_question_sets` mới hiển thị. V13/V14 đăng ký NUM-02/03, V16 đăng ký NUM-04–08; V11 không tự đăng ký dữ liệu NUM-01 legacy, nên NUM-01 có thể chưa xuất hiện. Các skill mock chưa thể quản lý qua chức năng này. Muốn tạo/sửa nội dung phải bổ sung editor theo loại bài và kiểm tra policy phù hợp trước khi phát hành.

## Dữ liệu

V15 tạo bảng `assessment_set_selections` chứa assessment, skill, lesson, ID phiên bản bộ đề, admin chọn và thời điểm chọn; khóa ngoại đảm bảo các ID cùng thuộc một bộ. Trigger chỉ cho chọn bộ đã công bố. Migration không sửa V1–V14. Database profile tự chạy Flyway khi khởi động: cần xem xét V15 trước khi khởi động backend với database phát triển.

## Kiểm thử cần có

Kiểm tra quyền admin/MFA và CSRF, tạo và sửa bản nháp, từ chối sửa bộ đã công bố, xác thực đáp án và câu hỏi, công bố, chọn bộ, khôi phục phiên đã ghim, bảo mật đáp án, audit và hồi quy NUM-01–03. Kiểm thử migration và các luồng database trên PostgreSQL cách ly trước khi triển khai. Giao diện cần trạng thái tải/lỗi, khả dụng bàn phím và bố cục responsive.
