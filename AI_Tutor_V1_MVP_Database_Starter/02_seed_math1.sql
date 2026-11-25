-- SOURCE: Tài liệu 01 (outcomes), Tài liệu 02 (skill dictionary); demo lessons authored for prototype.

BEGIN;
SET search_path TO aitutor, public;

INSERT INTO grades (grade_number,name) VALUES (1,'Lớp 1') ON CONFLICT (grade_number) DO NOTHING;

INSERT INTO subjects (code,name,description) VALUES ('MATH','Toán','Toán tiểu học - GDPT 2018') ON CONFLICT (code) DO NOTHING;

INSERT INTO grade_subjects (grade_id,subject_id) SELECT g.id,s.id FROM grades g CROSS JOIN subjects s WHERE g.grade_number=1 AND s.code='MATH' ON CONFLICT DO NOTHING;

INSERT INTO users (username,full_name,role,grade_id) SELECT 'hs_demo','Học sinh minh họa','STUDENT',id FROM grades WHERE grade_number=1 ON CONFLICT(username) DO NOTHING;

INSERT INTO users (username,full_name,role) VALUES ('gv_demo','Giáo viên minh họa','TEACHER') ON CONFLICT(username) DO NOTHING;

INSERT INTO classrooms(name,class_code,grade_id,teacher_id,school_year) SELECT 'Lớp 1A','1A-MVP',g.id,u.id,'2026-2027' FROM grades g JOIN users u ON u.username='gv_demo' WHERE g.grade_number=1 ON CONFLICT(class_code) DO NOTHING;

INSERT INTO classroom_students(classroom_id,student_id) SELECT c.id,u.id FROM classrooms c JOIN users u ON u.username='hs_demo' WHERE c.class_code='1A-MVP' ON CONFLICT DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N01','Đếm, đọc, viết được các số trong phạm vi 10; trong phạm vi 20; trong phạm vi 100.','21' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N02','Nhận biết được chục và đơn vị, số tròn chục.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N03','Nhận biết được cách so sánh, xếp thứ tự các số trong phạm vi 100 (ở các nhóm có không quá 4 số).','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N04','Nhận biết được ý nghĩa của phép cộng, phép trừ.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N05','Thực hiện được phép cộng, phép trừ (không nhớ) các số trong phạm vi 100.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N06','Làm quen với việc thực hiện tính toán trong trường hợp có hai dấu phép tính cộng, trừ (theo thứ tự từ trái sang phải).','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N07','Thực hiện được việc cộng, trừ nhẩm trong phạm vi 10.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N08','Thực hiện được việc cộng, trừ nhẩm các số tròn chục.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N09','Nhận biết được ý nghĩa thực tiễn của phép tính (cộng, trừ) thông qua tranh ảnh, hình vẽ hoặc tình huống thực tiễn.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M1-N10','Nhận biết và viết được phép tính (cộng, trừ) phù hợp với câu trả lời của bài toán có lời văn và tính được kết quả đúng.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N01','Nhận biết được vị trí, định hướng trong không gian: trên – dưới, phải – trái, trước – sau, ở giữa.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N02','Nhận dạng được hình vuông, hình tròn, hình tam giác, hình chữ nhật thông qua việc sử dụng bộ đồ dùng học tập cá nhân hoặc vật thật.','22' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N03','Nhận dạng được khối lập phương, khối hộp chữ nhật thông qua việc sử dụng bộ đồ dùng học tập cá nhân hoặc vật thật.','22–23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N04','Nhận biết và thực hiện được việc lắp ghép, xếp hình gắn với sử dụng bộ đồ dùng học tập cá nhân hoặc vật thật.','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N05','Nhận biết được về “dài hơn”, “ngắn hơn”.','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N06','Nhận biết được đơn vị đo độ dài: cm (xăng-ti-mét); đọc và viết được số đo độ dài trong phạm vi 100cm.','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N07','Nhận biết được mỗi tuần lễ có 7 ngày và tên gọi, thứ tự các ngày trong tuần lễ.','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N08','Nhận biết được giờ đúng trên đồng hồ.','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N09','Thực hiện được việc đo và ước lượng độ dài theo đơn vị đo tự quy ước (gang tay, bước chân,...).','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N10','Thực hiện được việc đo độ dài bằng thước thẳng với đơn vị đo là cm.','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N11','Thực hiện được việc đọc giờ đúng trên đồng hồ.','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N12','Xác định được thứ, ngày trong tuần khi xem lịch (loại lịch tờ hàng ngày).','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO learning_outcomes(subject_id,grade_id,code,description,source_page) SELECT s.id,g.id,'M2-N13','Giải quyết được một số vấn đề thực tiễn đơn giản liên quan đến đo độ dài, đọc giờ đúng và xem lịch (loại lịch tờ hằng ngày).','23' FROM subjects s, grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-01','Đếm đối tượng trong phạm vi 10','Chỉ/đếm lần lượt mỗi đối tượng và nêu đúng số lượng ≤10','Đếm đồ vật rời, xáo trộn vị trí',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-02','Đọc số từ 0 đến 10','Nhìn ký hiệu số và đọc đúng tên số','Nhận dạng/đọc chữ số',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-03','Viết/chọn ký hiệu số từ 0 đến 10','Chọn hoặc viết đúng số biểu thị số lượng hay số được đọc','Ghép tập đồ vật với chữ số',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-04','Sắp thứ tự số trong phạm vi 10','Xác định số đứng trước/sau, điền số còn thiếu trong dãy 0–10','Điền ô trống trong dãy',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-05','Đếm đối tượng trong phạm vi 20','Đếm và nêu đúng số lượng ≤20','Đếm nhóm ≤20 vật',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-06','Đọc số trong phạm vi 20','Đọc đúng các số 11–20','Đọc/chọn số từ tiếng đọc',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-07','Viết số trong phạm vi 20','Viết/chọn đúng chữ số của số trong khoảng 0–20','Ghép số đọc và ký hiệu',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-08','Nhận biết nhóm một chục','Xác định 10 đơn vị tạo thành 1 chục','Ghép 10 que thành bó chục',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-09','Nhận biết số tròn chục','Chọn/đọc số 10, 20, …, 90 và nhận dạng biểu diễn theo chục','Phân biệt tròn chục / không tròn chục',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-10','Xác định chục và đơn vị','Biểu diễn số hai chữ số thành số chục và số đơn vị','Ghép bó chục–que rời với số',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-11','Đếm số lượng trong phạm vi 100','Đếm theo vật/bó chục và xác định số lượng đến 100','Đếm vật theo nhóm chục và đơn vị',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-12','Đọc số trong phạm vi 100','Đọc đúng số có một hoặc hai chữ số','Đọc/ghép số với cách đọc',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-13','Viết số trong phạm vi 100','Viết/chọn chữ số phù hợp cách đọc hoặc biểu diễn','Điền số cho biểu diễn chục/đơn vị',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-14','So sánh hai số trong phạm vi 10','Nhận biết số lớn hơn, bé hơn hoặc bằng nhau','Chọn dấu >, <, =',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-15','So sánh hai số trong phạm vi 100','So sánh theo chục và đơn vị hoặc vị trí trong dãy','Điền dấu so sánh',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'NUM-16','Sắp xếp tối đa bốn số trong phạm vi 100','Sắp dãy ≤4 số theo tăng/giảm','Kéo thả thứ tự 3–4 số',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-01','Nhận biết tình huống gộp/thêm','Nêu được tổng số khi hai nhóm gộp hoặc một nhóm được thêm','Tình huống gộp nhóm đồ vật',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-02','Nhận biết tình huống bớt/tách','Nêu được lượng còn lại khi lấy bớt hoặc tách nhóm','Tình huống bớt đồ vật',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-03','Liên hệ tình huống cộng với phép tính','Chọn/viết biểu thức cộng khớp tình huống tranh','Ghép tranh và phép tính cộng',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-04','Liên hệ tình huống trừ với phép tính','Chọn/viết biểu thức trừ khớp tình huống tranh','Ghép tranh và phép tính trừ',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-05','Cộng trong phạm vi 10 bằng đồ vật','Tìm tổng bằng gộp/đếm thêm với kết quả ≤10','Ghép 2 nhóm và nêu tổng',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-06','Trừ trong phạm vi 10 bằng đồ vật','Tìm hiệu bằng bớt/tách trong phạm vi 10','Bớt đối tượng rồi đếm số còn',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-07','Cộng nhẩm trong phạm vi 10','Tính kết quả phép cộng không cần thao tác đồ vật','Câu hỏi tính nhẩm ngắn',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-08','Trừ nhẩm trong phạm vi 10','Tính kết quả phép trừ không cần thao tác đồ vật','Câu hỏi tính nhẩm ngắn',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-09','Cộng với 0 / trừ 0 trong phạm vi 10','Xử lý đúng tình huống có số 0 trong phép cộng/trừ','Điền kết quả biểu thức chứa 0',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-10','Cộng không nhớ các số ≤100','Tính cộng các số trong phạm vi 100, không phát sinh nhớ','Đặt tính hoặc tính nhẩm 2 chữ số',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-11','Trừ không nhớ các số ≤100','Tính trừ các số trong phạm vi 100, không phải mượn','Đặt tính hoặc tính nhẩm 2 chữ số',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-12','Cộng nhẩm các số tròn chục','Tính nhẩm 10a+10b trong phạm vi 100','Nêu kết quả 20+30',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-13','Trừ nhẩm các số tròn chục','Tính nhẩm 10a−10b với kết quả không âm','Nêu kết quả 70−20',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-14','Tính hai phép liên tiếp trái sang phải','Tính biểu thức có hai dấu cộng/trừ theo thứ tự trái qua phải','Điền bước trung gian và kết quả',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-15','Nhận dạng bài toán gộp/thêm bằng lời','Xác định dữ kiện, câu hỏi và phép cộng phù hợp','Chọn phép tính cho bài toán 1 bước',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-16','Nhận dạng bài toán bớt/còn lại bằng lời','Xác định dữ kiện, câu hỏi và phép trừ phù hợp','Chọn phép tính cho bài toán 1 bước',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'OPS-17','Viết phép tính và tìm kết quả bài toán','Viết phép tính theo lời văn và tính đúng kết quả','Trả lời bài toán có lời văn 1 bước',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-01','Nhận biết trên / dưới','Xác định vị trí trên–dưới trong tranh hoặc vật thật','Chọn vật ở trên/dưới',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-02','Nhận biết trái / phải','Xác định vị trí trái–phải theo điểm nhìn được quy định','Chọn vật ở bên trái/phải',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-03','Nhận biết trước / sau','Nêu vị trí trước–sau trong chuỗi hoặc không gian','Xếp vị trí trước/sau',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-04','Nhận biết ở giữa','Xác định đối tượng nằm giữa hai đối tượng khác','Chọn vật ở giữa',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-05','Nhận dạng hình vuông','Chọn hình vuông trong nhóm hình/đồ vật','Phân loại hình phẳng',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-06','Nhận dạng hình tròn','Chọn hình tròn trong nhóm hình/đồ vật','Phân loại hình phẳng',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-07','Nhận dạng hình tam giác','Chọn hình tam giác trong nhóm hình/đồ vật','Phân loại hình phẳng',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-08','Nhận dạng hình chữ nhật','Chọn hình chữ nhật trong nhóm hình/đồ vật','Phân loại hình phẳng',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-09','Nhận dạng khối lập phương','Chọn vật hoặc mô hình dạng khối lập phương','Ghép vật thật với hình khối',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-10','Nhận dạng khối hộp chữ nhật','Chọn vật hoặc mô hình dạng khối hộp chữ nhật','Ghép vật thật với hình khối',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-11','Lắp ghép hình phẳng đơn giản','Ghép các mảnh hình để được hình mục tiêu','Kéo thả mảnh ghép thành hình',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'GEO-12','Xếp hình/khối theo mẫu','Sử dụng hình/khối đã học xếp theo một mẫu','Xếp các khối theo hình mẫu',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-01','So sánh dài hơn / ngắn hơn','Chỉ vật dài hơn, ngắn hơn bằng đối chiếu trực quan','Chọn đoạn/vật dài hơn',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-02','Nhận biết đơn vị xăng-ti-mét','Nhận dạng cm và cách ghi số đo độ dài','Ghép số đo với đơn vị cm',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-03','Đọc/viết số đo trong phạm vi 100 cm','Đọc hoặc viết số đo có đơn vị cm đúng','Chọn cách viết “12 cm”',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-04','Ước lượng bằng đơn vị tự quy ước','Ước lượng độ dài bằng gang tay, bước chân...','Chọn ước lượng theo gang tay',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-05','Đo bằng đơn vị tự quy ước','Đếm số gang tay/bước chân theo cách đo nhất quán','Đo bằng hình mô phỏng gang tay',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-06','Đo bằng thước thẳng theo cm','Đặt thước đúng mốc và đọc số đo theo cm','Đọc kết quả đo thước',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-07','Nhận biết tuần có bảy ngày','Nêu đúng số ngày trong một tuần','Chọn số ngày/tuần',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-08','Gọi tên và sắp thứ tự các thứ trong tuần','Sắp xếp thứ Hai–Chủ nhật theo trật tự','Điền thứ còn thiếu',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-09','Nhận biết giờ đúng trên đồng hồ','Phân biệt biểu diễn giờ đúng với phút ở vị trí 12','Chọn mặt đồng hồ chỉ giờ đúng',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-10','Đọc giờ đúng','Đọc đúng giờ từ mặt đồng hồ có kim','Nhìn đồng hồ và chọn giờ',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-11','Đọc thứ và ngày từ lịch tờ','Xác định thứ/ngày trên lịch tờ hằng ngày','Đọc thông tin trên một tờ lịch',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-12','Vận dụng đo độ dài vào tình huống','Giải quyết tình huống đơn giản có đo/so sánh độ dài','Chọn dụng cụ và kết quả đo',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-13','Vận dụng đọc giờ đúng','Giải quyết tình huống hằng ngày có giờ đúng','Chọn giờ bắt đầu hoạt động',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO skills(code,name,observable_indicator,evidence_example,subject_id,grade_id) SELECT 'MEA-14','Vận dụng xem lịch tờ','Xác định thứ/ngày từ lịch cho tình huống đơn giản','Chọn đúng thứ/ngày của sự kiện',s.id,g.id FROM subjects s,grades g WHERE s.code='MATH' AND g.grade_number=1 ON CONFLICT(code) DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-03' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-03' AND sp.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-03' AND sp.code='NUM-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-04' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-04' AND sp.code='NUM-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-05' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-05' AND sp.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-06' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-06' AND sp.code='NUM-02' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-06' AND sp.code='NUM-05' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-07' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-07' AND sp.code='NUM-03' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-07' AND sp.code='NUM-06' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N02' AND s.code='NUM-08' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-08' AND sp.code='NUM-05' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N02' AND s.code='NUM-09' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-09' AND sp.code='NUM-08' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N02' AND s.code='NUM-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-10' AND sp.code='NUM-08' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-11' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-11' AND sp.code='NUM-05' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-11' AND sp.code='NUM-10' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-12' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-12' AND sp.code='NUM-06' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-12' AND sp.code='NUM-10' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N01' AND s.code='NUM-13' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-13' AND sp.code='NUM-07' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-13' AND sp.code='NUM-10' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N03' AND s.code='NUM-14' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-14' AND sp.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-14' AND sp.code='NUM-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N03' AND s.code='NUM-15' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-15' AND sp.code='NUM-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-15' AND sp.code='NUM-12' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-15' AND sp.code='NUM-14' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N03' AND s.code='NUM-16' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='NUM-16' AND sp.code='NUM-15' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N04' AND s.code='OPS-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N09' AND s.code='OPS-01' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-01' AND sp.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N04' AND s.code='OPS-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N09' AND s.code='OPS-02' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-02' AND sp.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N04' AND s.code='OPS-03' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N09' AND s.code='OPS-03' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-03' AND sp.code='OPS-01' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-03' AND sp.code='NUM-03' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N04' AND s.code='OPS-04' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N09' AND s.code='OPS-04' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-04' AND sp.code='OPS-02' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-04' AND sp.code='NUM-03' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N05' AND s.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-05' AND sp.code='OPS-01' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-05' AND sp.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N05' AND s.code='OPS-06' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-06' AND sp.code='OPS-02' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-06' AND sp.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N07' AND s.code='OPS-07' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-07' AND sp.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N07' AND s.code='OPS-08' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-08' AND sp.code='OPS-06' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N05' AND s.code='OPS-09' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N07' AND s.code='OPS-09' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-09' AND sp.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-09' AND sp.code='OPS-06' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N05' AND s.code='OPS-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-10' AND sp.code='NUM-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-10' AND sp.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N05' AND s.code='OPS-11' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-11' AND sp.code='NUM-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-11' AND sp.code='OPS-06' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N08' AND s.code='OPS-12' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-12' AND sp.code='NUM-09' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-12' AND sp.code='OPS-07' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N08' AND s.code='OPS-13' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-13' AND sp.code='NUM-09' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-13' AND sp.code='OPS-08' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N06' AND s.code='OPS-14' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-14' AND sp.code='OPS-07' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-14' AND sp.code='OPS-08' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N10' AND s.code='OPS-15' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-15' AND sp.code='OPS-03' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N10' AND s.code='OPS-16' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-16' AND sp.code='OPS-04' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M1-N10' AND s.code='OPS-17' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-17' AND sp.code='OPS-15' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-17' AND sp.code='OPS-16' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-17' AND sp.code='OPS-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='OPS-17' AND sp.code='OPS-11' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N01' AND s.code='GEO-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N01' AND s.code='GEO-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N01' AND s.code='GEO-03' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N01' AND s.code='GEO-04' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='GEO-04' AND sp.code='GEO-03' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N02' AND s.code='GEO-05' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N02' AND s.code='GEO-06' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N02' AND s.code='GEO-07' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N02' AND s.code='GEO-08' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N03' AND s.code='GEO-09' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='GEO-09' AND sp.code='GEO-05' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N03' AND s.code='GEO-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='GEO-10' AND sp.code='GEO-08' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N04' AND s.code='GEO-11' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='GEO-11' AND sp.code='GEO-05' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='GEO-11' AND sp.code='GEO-07' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N04' AND s.code='GEO-12' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='GEO-12' AND sp.code='GEO-09' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='GEO-12' AND sp.code='GEO-10' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N05' AND s.code='MEA-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N06' AND s.code='MEA-02' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-02' AND sp.code='MEA-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N06' AND s.code='MEA-03' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-03' AND sp.code='NUM-13' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-03' AND sp.code='MEA-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N09' AND s.code='MEA-04' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-04' AND sp.code='MEA-01' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N09' AND s.code='MEA-05' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-05' AND sp.code='MEA-04' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N10' AND s.code='MEA-06' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-06' AND sp.code='MEA-02' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-06' AND sp.code='MEA-03' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N07' AND s.code='MEA-07' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N07' AND s.code='MEA-08' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-08' AND sp.code='MEA-07' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N08' AND s.code='MEA-09' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-09' AND sp.code='NUM-02' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N11' AND s.code='MEA-10' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-10' AND sp.code='MEA-09' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N12' AND s.code='MEA-11' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-11' AND sp.code='MEA-08' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N13' AND s.code='MEA-12' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-12' AND sp.code='MEA-06' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N13' AND s.code='MEA-13' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-13' AND sp.code='MEA-10' ON CONFLICT DO NOTHING;

INSERT INTO outcome_skills(outcome_id,skill_id) SELECT o.id,s.id FROM learning_outcomes o,skills s WHERE o.code='M2-N13' AND s.code='MEA-14' ON CONFLICT DO NOTHING;

INSERT INTO skill_prerequisites(skill_id,prerequisite_skill_id) SELECT s.id,sp.id FROM skills s,skills sp WHERE s.code='MEA-14' AND sp.code='MEA-11' ON CONFLICT DO NOTHING;

INSERT INTO topics(grade_id,subject_id,code,name,order_index) SELECT g.id,s.id,'TOP-NUM10','Các số từ 0 đến 10',1 FROM grades g,subjects s WHERE g.grade_number=1 AND s.code='MATH' ON CONFLICT(code) DO NOTHING;

INSERT INTO topics(grade_id,subject_id,code,name,order_index) SELECT g.id,s.id,'TOP-ADD10','Phép cộng trong phạm vi 10',2 FROM grades g,subjects s WHERE g.grade_number=1 AND s.code='MATH' ON CONFLICT(code) DO NOTHING;

INSERT INTO topics(grade_id,subject_id,code,name,order_index) SELECT g.id,s.id,'TOP-GEO2D','Hình phẳng quanh em',3 FROM grades g,subjects s WHERE g.grade_number=1 AND s.code='MATH' ON CONFLICT(code) DO NOTHING;

INSERT INTO lessons(topic_id,code,title,description,order_index,status) SELECT t.id,'L-NUM-COUNT','Em đếm các đồ vật','Đếm từng đồ vật rồi chọn số phù hợp',1,'PUBLISHED' FROM topics t WHERE t.code='TOP-NUM10' ON CONFLICT(code) DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'PRIMARY' FROM lessons l,skills s WHERE l.code='L-NUM-COUNT' AND s.code='NUM-01' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-NUM-COUNT' AND s.code='NUM-02' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-NUM-COUNT' AND s.code='NUM-03' ON CONFLICT DO NOTHING;

INSERT INTO lessons(topic_id,code,title,description,order_index,status) SELECT t.id,'L-NUM-ORDER','Số nào đứng trước, đứng sau?','Đọc số, nhận biết vị trí số',2,'PUBLISHED' FROM topics t WHERE t.code='TOP-NUM10' ON CONFLICT(code) DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'PRIMARY' FROM lessons l,skills s WHERE l.code='L-NUM-ORDER' AND s.code='NUM-04' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-NUM-ORDER' AND s.code='NUM-14' ON CONFLICT DO NOTHING;

INSERT INTO lessons(topic_id,code,title,description,order_index,status) SELECT t.id,'L-ADD-MEAN','Gộp hai nhóm đồ vật','Khám phá ý nghĩa của phép cộng',1,'PUBLISHED' FROM topics t WHERE t.code='TOP-ADD10' ON CONFLICT(code) DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'PRIMARY' FROM lessons l,skills s WHERE l.code='L-ADD-MEAN' AND s.code='OPS-01' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-ADD-MEAN' AND s.code='OPS-03' ON CONFLICT DO NOTHING;

INSERT INTO lessons(topic_id,code,title,description,order_index,status) SELECT t.id,'L-ADD-OBJECT','Cộng bằng đồ vật','Học phép cộng qua thao tác trực quan',2,'PUBLISHED' FROM topics t WHERE t.code='TOP-ADD10' ON CONFLICT(code) DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'PRIMARY' FROM lessons l,skills s WHERE l.code='L-ADD-OBJECT' AND s.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-ADD-OBJECT' AND s.code='OPS-03' ON CONFLICT DO NOTHING;

INSERT INTO lessons(topic_id,code,title,description,order_index,status) SELECT t.id,'L-ADD-MENTAL','Luyện cộng nhẩm','Luyện cộng trong phạm vi 10',3,'PUBLISHED' FROM topics t WHERE t.code='TOP-ADD10' ON CONFLICT(code) DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'PRIMARY' FROM lessons l,skills s WHERE l.code='L-ADD-MENTAL' AND s.code='OPS-07' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-ADD-MENTAL' AND s.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO lessons(topic_id,code,title,description,order_index,status) SELECT t.id,'L-GEO-SHAPE','Nhận biết các hình quanh em','Quan sát và phân loại hình',1,'PUBLISHED' FROM topics t WHERE t.code='TOP-GEO2D' ON CONFLICT(code) DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'PRIMARY' FROM lessons l,skills s WHERE l.code='L-GEO-SHAPE' AND s.code='GEO-05' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-GEO-SHAPE' AND s.code='GEO-06' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-GEO-SHAPE' AND s.code='GEO-07' ON CONFLICT DO NOTHING;

INSERT INTO lesson_skills(lesson_id,skill_id,role) SELECT l.id,s.id,'SUPPORTING' FROM lessons l,skills s WHERE l.code='L-GEO-SHAPE' AND s.code='GEO-08' ON CONFLICT DO NOTHING;

INSERT INTO learning_materials(code,title,material_type,description,status) VALUES ('MAT-ADD-DEMO','Học phép cộng bằng đồ vật','MULTIMEDIA','Học liệu nhiều thành phần: văn bản, TTS, hình ảnh, chỗ cắm video','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO lesson_materials(lesson_id,material_id,order_index) SELECT l.id,m.id,1 FROM lessons l,learning_materials m WHERE l.code IN ('L-ADD-MEAN','L-ADD-OBJECT') AND m.code='MAT-ADD-DEMO' ON CONFLICT DO NOTHING;

INSERT INTO material_skills(material_id,skill_id) SELECT m.id,s.id FROM learning_materials m,skills s WHERE m.code='MAT-ADD-DEMO' AND s.code IN ('OPS-01','OPS-05') ON CONFLICT DO NOTHING;

INSERT INTO material_components(material_id,component_type,order_index,content) SELECT m.id,'TEXT',1,'{"text": "Gộp hai nhóm đồ vật rồi đếm xem có tất cả bao nhiêu."}'::jsonb FROM learning_materials m WHERE m.code='MAT-ADD-DEMO' ON CONFLICT(material_id,order_index) DO NOTHING;

INSERT INTO material_components(material_id,component_type,order_index,content) SELECT m.id,'TTS',2,'{"text": "Có ba quả táo đỏ và hai quả táo xanh. Hãy đếm tất cả nhé.", "lang": "vi-VN", "repeatable": true}'::jsonb FROM learning_materials m WHERE m.code='MAT-ADD-DEMO' ON CONFLICT(material_id,order_index) DO NOTHING;

INSERT INTO material_components(material_id,component_type,order_index,content) SELECT m.id,'IMAGE',3,'{"emoji": "🍎🍎🍎 + 🍏🍏", "alt": "Ba quả táo đỏ và hai quả táo xanh"}'::jsonb FROM learning_materials m WHERE m.code='MAT-ADD-DEMO' ON CONFLICT(material_id,order_index) DO NOTHING;

INSERT INTO material_components(material_id,component_type,order_index,content) SELECT m.id,'VIDEO',4,'{"title": "Video giảng bài (bổ sung sau)", "placeholder": true, "captionsRequired": true}'::jsonb FROM learning_materials m WHERE m.code='MAT-ADD-DEMO' ON CONFLICT(material_id,order_index) DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-ADD-MCQ','Trắc nghiệm: 3 + 2','MULTIPLE_CHOICE','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"instruction": "3 + 2 = ?", "options": [{"id": "A", "text": "4"}, {"id": "B", "text": "5"}, {"id": "C", "text": "6"}], "tts": "Ba cộng hai bằng mấy?"}'::jsonb,'{"correctOptionIds": ["B"]}'::jsonb,'{"kind": "EXACT_OPTION"}'::jsonb FROM exercises e WHERE e.code='EX-ADD-MCQ' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-ADD-MCQ' AND s.code='OPS-07' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-ADD-MENTAL' AND e.code='EX-ADD-MCQ' ON CONFLICT DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-ADD-DRAG','Kéo thêm táo vào giỏ','DRAG_DROP','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"instruction": "Có 3 quả táo. Kéo thêm 2 quả vào giỏ.", "initialCount": 3, "targetAddCount": 2, "availableItems": 5, "item": "🍏", "tts": "Em hãy thêm hai quả táo vào giỏ."}'::jsonb,'{"expectedAddedCount": 2, "expectedTotal": 5}'::jsonb,'{"kind": "COUNT_AND_TOTAL"}'::jsonb FROM exercises e WHERE e.code='EX-ADD-DRAG' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-ADD-DRAG' AND s.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-ADD-OBJECT' AND e.code='EX-ADD-DRAG' ON CONFLICT DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-ADD-FILL','Điền số còn thiếu','FILL_BLANK','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"instruction": "4 + □ = 7", "blankId": "x", "inputMode": "numeric"}'::jsonb,'{"values": {"x": 3}}'::jsonb,'{"kind": "EXACT_VALUES"}'::jsonb FROM exercises e WHERE e.code='EX-ADD-FILL' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-ADD-FILL' AND s.code='OPS-07' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-ADD-MENTAL' AND e.code='EX-ADD-FILL' ON CONFLICT DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-NUM-MATCH','Ghép số với số lượng','MATCHING','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"left": [{"id": "A", "text": "2"}, {"id": "B", "text": "3"}], "right": [{"id": "x", "text": "🍎🍎🍎"}, {"id": "y", "text": "🍎🍎"}]}'::jsonb,'{"pairs": {"A": "y", "B": "x"}}'::jsonb,'{"kind": "MATCH_ALL"}'::jsonb FROM exercises e WHERE e.code='EX-NUM-MATCH' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-NUM-MATCH' AND s.code='NUM-03' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-NUM-COUNT' AND e.code='EX-NUM-MATCH' ON CONFLICT DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-NUM-ORDER','Xếp số từ bé đến lớn','ORDERING','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"items": [{"id": "a", "value": 7}, {"id": "b", "value": 2}, {"id": "c", "value": 5}]}'::jsonb,'{"orderedIds": ["b", "c", "a"]}'::jsonb,'{"kind": "EXACT_ORDER"}'::jsonb FROM exercises e WHERE e.code='EX-NUM-ORDER' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-NUM-ORDER' AND s.code='NUM-04' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-NUM-ORDER' AND e.code='EX-NUM-ORDER' ON CONFLICT DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-GEO-SORT','Phân loại hình phẳng','SORTING','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"bins": [{"id": "square", "label": "Hình vuông"}, {"id": "circle", "label": "Hình tròn"}], "items": [{"id": "i1", "symbol": "■"}, {"id": "i2", "symbol": "●"}]}'::jsonb,'{"assignments": {"i1": "square", "i2": "circle"}}'::jsonb,'{"kind": "EXACT_BUCKETS"}'::jsonb FROM exercises e WHERE e.code='EX-GEO-SORT' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-GEO-SORT' AND s.code='GEO-05' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-GEO-SHAPE' AND e.code='EX-GEO-SORT' ON CONFLICT DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-ADD-LINE','Nhảy trên tia số','NUMBER_LINE','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"start": 3, "jump": 2, "min": 0, "max": 10}'::jsonb,'{"end": 5}'::jsonb,'{"kind": "EXACT_POSITION"}'::jsonb FROM exercises e WHERE e.code='EX-ADD-LINE' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-ADD-LINE' AND s.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-ADD-OBJECT' AND e.code='EX-ADD-LINE' ON CONFLICT DO NOTHING;

INSERT INTO exercises(code,title,exercise_type,difficulty,status) VALUES ('EX-ADD-SPLIT','Tách nhóm thành hai phần','GROUP_SPLIT','EASY','APPROVED') ON CONFLICT(code) DO NOTHING;

INSERT INTO exercise_versions(exercise_id,version_number,question_data,answer_key,grading_rule) SELECT e.id,1,'{"total": 7, "left": 3, "instruction": "Chia 7 đồ vật thành nhóm 3 và nhóm còn lại"}'::jsonb,'{"right": 4}'::jsonb,'{"kind": "EXACT_GROUP_COUNT"}'::jsonb FROM exercises e WHERE e.code='EX-ADD-SPLIT' ON CONFLICT(exercise_id,version_number) DO NOTHING;

INSERT INTO exercise_skills(exercise_id,skill_id) SELECT e.id,s.id FROM exercises e,skills s WHERE e.code='EX-ADD-SPLIT' AND s.code='OPS-05' ON CONFLICT DO NOTHING;

INSERT INTO lesson_exercises(lesson_id,exercise_id) SELECT l.id,e.id FROM lessons l,exercises e WHERE l.code='L-ADD-OBJECT' AND e.code='EX-ADD-SPLIT' ON CONFLICT DO NOTHING;

INSERT INTO exercise_hints(exercise_version_id,level,hint_type,hint_content,status) SELECT v.id,1,'TEXT','{"text": "Em hãy nghĩ xem: khi thêm táo, số lượng tăng hay giảm?", "tts": "Em hãy nghĩ xem: khi thêm táo, số lượng tăng hay giảm?"}'::jsonb,'APPROVED' FROM exercise_versions v JOIN exercises e ON e.id=v.exercise_id WHERE e.code='EX-ADD-DRAG' AND v.version_number=1 ON CONFLICT(exercise_version_id,level) DO NOTHING;

INSERT INTO exercise_hints(exercise_version_id,level,hint_type,hint_content,status) SELECT v.id,2,'AUDIO','{"text": "Có ba quả ban đầu. Em đếm tiếp: bốn... rồi thêm một bước nữa nhé.", "tts": "Có ba quả ban đầu. Em đếm tiếp: bốn... rồi thêm một bước nữa nhé."}'::jsonb,'APPROVED' FROM exercise_versions v JOIN exercises e ON e.id=v.exercise_id WHERE e.code='EX-ADD-DRAG' AND v.version_number=1 ON CONFLICT(exercise_version_id,level) DO NOTHING;

INSERT INTO exercise_hints(exercise_version_id,level,hint_type,hint_content,status) SELECT v.id,3,'VISUAL','{"text": "Hãy kéo từng quả táo xanh vào giỏ, mỗi lần kéo đếm thêm một số.", "tts": "Hãy kéo từng quả táo xanh vào giỏ, mỗi lần kéo đếm thêm một số."}'::jsonb,'APPROVED' FROM exercise_versions v JOIN exercises e ON e.id=v.exercise_id WHERE e.code='EX-ADD-DRAG' AND v.version_number=1 ON CONFLICT(exercise_version_id,level) DO NOTHING;

INSERT INTO exercise_hints(exercise_version_id,level,hint_type,hint_content) SELECT v.id,1,'TEXT','{"text": "Đọc lại phép tính và nghĩ xem cần cộng hay trừ."}'::jsonb FROM exercise_versions v JOIN exercises e ON e.id=v.exercise_id WHERE e.code='EX-ADD-MCQ' AND v.version_number=1 ON CONFLICT(exercise_version_id,level) DO NOTHING;

INSERT INTO exercise_hints(exercise_version_id,level,hint_type,hint_content) SELECT v.id,2,'TEXT','{"text": "Dùng năm ngón tay để đếm từ 3 thêm 2."}'::jsonb FROM exercise_versions v JOIN exercises e ON e.id=v.exercise_id WHERE e.code='EX-ADD-MCQ' AND v.version_number=1 ON CONFLICT(exercise_version_id,level) DO NOTHING;

INSERT INTO exercise_hints(exercise_version_id,level,hint_type,hint_content) SELECT v.id,3,'TEXT','{"text": "Hãy vẽ ba chấm, rồi thêm hai chấm và đếm từ đầu."}'::jsonb FROM exercise_versions v JOIN exercises e ON e.id=v.exercise_id WHERE e.code='EX-ADD-MCQ' AND v.version_number=1 ON CONFLICT(exercise_version_id,level) DO NOTHING;

INSERT INTO assessments(title,description,status,hints_allowed) VALUES ('Kiểm tra cuối bài: phép cộng trong phạm vi 10','Kiểm tra độc lập, không gợi ý','PUBLISHED',FALSE);

INSERT INTO assessment_exercises(assessment_id,exercise_id,order_index) SELECT a.id,e.id,1 FROM assessments a,exercises e WHERE a.title='Kiểm tra cuối bài: phép cộng trong phạm vi 10' AND e.code='EX-ADD-MCQ' ON CONFLICT DO NOTHING;

INSERT INTO error_types(code,name,description) VALUES ('COUNTING_ERROR','Sai khi đếm','Số lượng đếm không chính xác'),('OPERATION_CONFUSION','Nhầm phép tính','Chưa phân biệt gộp và bớt'),('NUM_RECOGNITION','Nhầm chữ số','Nhận biết ký hiệu số chưa chắc chắn') ON CONFLICT(code) DO NOTHING;

COMMIT;
