# NUM-11–NUM-16: Các số đến 100

## Chương trình

| Skill | Bài học | Topic | Tiên quyết | Yêu cầu cần đạt |
| --- | --- | --- | --- | --- |
| NUM-11 | Đếm số lượng trong phạm vi 100 | Các số trong phạm vi 100 | NUM-05, NUM-10 | M1-N01 |
| NUM-12 | Đọc số trong phạm vi 100 | Các số trong phạm vi 100 | NUM-06, NUM-10 | M1-N01 |
| NUM-13 | Viết số trong phạm vi 100 | Các số trong phạm vi 100 | NUM-07, NUM-10 | M1-N01 |
| NUM-14 | So sánh hai số trong phạm vi 10 | Các số từ 0 đến 10 | NUM-01, NUM-02 | M1-N03 |
| NUM-15 | So sánh hai số trong phạm vi 100 | Các số trong phạm vi 100 | NUM-10, NUM-12, NUM-14 | M1-N03 |
| NUM-16 | Sắp xếp tối đa bốn số trong phạm vi 100 | Các số trong phạm vi 100 | NUM-15 | M1-N03 |

Mỗi skill có tám câu luyện tập, bốn gợi ý và hai bộ kiểm tra luân phiên, mỗi bộ năm câu. Học liệu có văn bản/TTS và trạng thái video `NONE`; tiên quyết là khuyến nghị, không khóa bài.

NUM-11 dùng bó chục/que rời và điền số đến 100. NUM-12 nối tên số và nghe chọn ký hiệu; những thao tác này đo nhận biết ký hiệu, không chứng minh phát âm. NUM-13 viết tay theo mẫu như bài trong phạm vi 10: mỗi chữ số có một canvas, số 100 có ba canvas. Mô hình nhận diện từng chữ số và ghép theo thứ tự; độ chính xác với chữ viết trẻ em chưa được xác thực. NUM-14 chọn hoặc kéo dấu so sánh; NUM-15 so sánh và sắp hai số; NUM-16 sắp tối đa bốn số tăng hoặc giảm bằng cách kéo hoặc nút mũi tên.

Practice dùng PracticeRun và chỉ chấm khi nhấn Kiểm tra. Assessment lưu nháp, không Hint và không hiển thị đúng/sai từng câu; kết quả công bố sau khi nộp toàn bài. NUM-11, 14, 15 và 16 dùng ngưỡng mock năm câu, 80%, không Hint và ít nhất hai cách biểu diễn. NUM-12 và NUM-13 hiện tối đa `NEARLY_MASTERED` vì chưa có bằng chứng trực tiếp đủ tin cậy cho đọc thành tiếng/viết tay. Quy tắc này là giới hạn thận trọng của mock, chưa được giáo viên xác thực.

## Ranh giới và kiểm chứng

Chấm điểm và dữ liệu học vẫn chạy trong bộ nhớ MSW, mất khi tải lại; answer key không được bảo mật trong trình duyệt. Chưa thêm migration hoặc thay đổi authentication. Cần giáo viên rà soát nội dung và kiểm tra tương tác chuột, bàn phím, chạm, TTS và bố cục trên thiết bị thật trước khi dùng với học sinh.

Nguồn chính: `frontend/src/features/learning/data/numbersToHundred.ts`, `components/CompareExercise.tsx`, `components/NumberSequenceExercises.tsx`, `mocks/learningStore.ts` và `domain/mastery.ts`.
