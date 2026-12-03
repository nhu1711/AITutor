# Bàn giao cho Antigravity — Catemy learning backend

**Cập nhật sau bàn giao:** NUM-03 đã được triển khai trong working tree với migration V14 và policy thử nghiệm; đọc `phase-num03-database-integration.md`. Các mục trạng thái bên dưới mô tả thời điểm bàn giao trước đó và cần đối chiếu source/Git.

Cập nhật: 03/12/2026. Đây là ảnh chụp trạng thái khi bàn giao, không thay thế việc kiểm tra Git, source và môi trường tại thời điểm tiếp tục. Workspace: `D:\TLCN\aitutor\AITutor`.

## Bắt đầu từ đây

1. Đọc `AGENTS.md`, các file `.agent/rules/` liên quan, `docs/project-handoff.md` và tài liệu của feature được yêu cầu. Kiểm tra `git status --short --branch` trước khi sửa; giữ nguyên toàn bộ thay đổi chưa commit.
2. Xác nhận yêu cầu mới của người dùng và phạm vi. Không tự ý tiếp tục NUM-03–16, thay ngưỡng mastery, kết nối database phát triển, chạy migration, commit hoặc push.
3. Đọc trực tiếp các file liên quan. Một số tài liệu Phase 0C/0D là **lịch sử tại thời điểm viết**: nhận định “chỉ NUM-01” hoặc “chưa có snapshot” trong đó có thể đã được thay thế bởi Phase 0D và NUM-02.
4. Người dùng ưu tiên giao diện thân thiện với trẻ: rõ hành động, ít chữ, có thể dùng chạm/bàn phím, không tiết lộ đáp án. Xem `.agent/rules/frontend.md` và `docs/learning-ui-design.md` khi làm UI. Trong hội thoại gần đây người dùng yêu cầu trả lời tiếng Việt.

## Git và ranh giới công việc

- Nhánh lúc bàn giao: `feat/learning-backend`. Checkpoint đã commit: `48834ce9c2bd1647d365ee93fffa76b093247808`, message `checkpoint: complete learning backend phases 0A-0D`. Không push trong phiên trước; không suy đoán trạng thái remote hiện tại.
- Working tree còn **nhiều thay đổi chưa commit** từ Phase 0E và NUM-02. Đặc biệt có các file untracked quan trọng: `frontend/src/features/learning/api/learningSource.ts`, `frontend/src/mocks/publicExercise.ts`, test liên quan, `backend/src/main/resources/db/migration/V13__seed_num02.sql`, `Num02VersionedMasteryPolicy.java` và tài liệu Phase 0E/NUM-02. Không dùng `git reset`, `clean`, checkout hoặc xóa để làm sạch chúng.
- Đồng đội đang phát triển Teacher và Parent. Không sửa module hoặc hợp đồng của họ khi chưa phối hợp; đảm bảo dữ liệu học và ý nghĩa các trường họ đọc không bị thay đổi ngoài phạm vi được duyệt.

## Trạng thái learning hiện tại

| Skill | Trạng thái trong source | Lưu ý |
|---|---|---|
| NUM-01 | Đã có luồng database thật trước checkpoint; được giữ tương thích trong công việc sau. | Không coi dữ liệu lịch sử cũ là đã có snapshot nếu thực tế không có. |
| NUM-02 | Code tích hợp database và V13 **đã viết, chưa commit**; test với PostgreSQL tạm đã đạt. | Chưa xác nhận trên database phát triển hoặc browser/microphone thật. |
| NUM-03–16 | Mock trong development. | Không tự bật database routing hoặc suy ra mastery đã được phê duyệt. |

`frontend/src/features/learning/api/learningSource.ts` hiện chọn NUM-01 (`lesson-num-count`, `skill-num-01`) và NUM-02 (`lesson-num-read`, `skill-num-02`) là real khi `VITE_API_MODE=real`; mock mode dùng mock khi development. Production không chạy MSW và mock-only content bị từ chối. Định danh nguồn của exercise, assessment, run, session và attempt được giữ trong memory/sessionStorage; xung đột cùng loại ID giữa hai nguồn bị từ chối, chưa hỗ trợ đồng thời hai ID giống hệt nhau. Real API lỗi không fallback mock. Mock store nằm trong bộ nhớ và **không khôi phục dữ liệu học sau reload**, dù source binding có thể còn trong tab.

Authentication thật dùng Spring Boot/session cookie, PostgreSQL và CSRF. Không thay đổi hoặc làm yếu xác thực. Client gửi cookies và lấy CSRF cho thao tác real; phần mock chỉ là công cụ phát triển. `learningApi.ts` hợp nhất catalog real/mock trong development; nếu API thật lỗi, không được báo mock thành công thay thế.

## Phase 0A–0D đã checkpoint

- **0A:** cải thiện tra cứu learning/curriculum qua quan hệ sẵn có, bảo toàn NUM-01. Source hiện tại vẫn có nhiều quyết định và public IDs riêng NUM-01/02; không coi lookup đã tổng quát hoàn toàn.
- **0B:** `GradingDispatcher.java` kiểm tra input và key ở server, hỗ trợ nhiều dạng như `FILL_BLANK`, `ORDERING`, `MATCHING`, `SORTING`, `PLACE_VALUE`, nói/viết cùng các dạng NUM-01. Có giới hạn theo từng loại: ví dụ nhận diện giọng nói server hiện chỉ nhận số 0–20; xem code và test trước khi tích hợp skill.
- **0C:** V11 thêm publication version, assessment question sets và session pin version. NUM-01 chỉ chuyển sang các bộ versioned nếu vượt các kiểm tra tương thích; nếu không có published/retired registration thì giữ legacy path. Không sửa V11 hoặc viết lại version đã published. Xem `docs/phase-0c1-assessment-schema.md` và `docs/phase-0c2-assessment-workflow.md` để hiểu các bước và cảnh báo lịch sử; đối chiếu implementation mới hơn.
- **0D:** V12 thêm snapshot kết quả mỗi assessment và registry policy theo skill/version. Completion, snapshot và latest `mastery` là một transaction; kết quả có snapshot không được chấm lại theo policy mới. Legacy hoàn thành trước V12 không được backfill policy/snapshot giả. Xem `docs/phase-0d-mastery-infrastructure.md`.
- `independent_correct_count` trong NUM-01 gắn với `directInteraction`, không tự đồng nghĩa “không dùng hint” hoặc bằng chứng phù hợp với mọi skill. Với dạng mới, cần thống nhất ý nghĩa evidence và phối hợp Teacher/Parent. V12 yêu cầu `valid_count = question_count`; một snapshot gắn session với một skill. Không giả định hỗ trợ hoàn thành một phần hoặc multi-skill assessment.

## Phase 0E chưa hoàn tất

Chi tiết ở `docs/phase-0e-frontend-integration.md`; file đó mô tả baseline trước NUM-02, vì vậy theo trạng thái routing hiện tại ở trên. Đã thêm source selection, lỗi HTTP/network, hỗ trợ retry UI và tách các thẻ MATCHING/SORTING trong response mock khỏi mapping chấm trực tiếp. `matchingLeftCards`/`matchingRightCards` là hợp đồng hiển thị mock; mock vẫn giữ key và chấm trong browser, nên **không phải ranh giới bảo mật**. Không đưa mock key, mapping hoặc câu trả lời vào payload student từ backend thật; cần review từng loại trước khi bật skill mới. Không tuyên bố hoàn tất toàn bộ Phase 0E.

Các status nhận diện UI bao gồm thành công, lỗi kỹ thuật, không có kết quả, không chắc chắn và từ chối quyền. Không ghi các trường hợp không hợp lệ thành đáp án sai. Không tự động coi transcript do client gửi là bằng chứng phát âm được xác minh.

## NUM-02: quyết định và implementation

Tài liệu đầy đủ: `docs/phase-num02-database-integration.md`.

- V13 là migration mới, **chưa được áp dụng vào database phát triển trong công việc này**. Nó thêm metadata skill/lesson/material, 11 bài practice, 44 hint, 11 câu assessment và hai question set A/B đã published; hai bộ dùng cùng 11 chữ số, chỉ khác thứ tự. Existing conflict làm migration dừng thay vì ghi đè. Schema V11/V12 và quyền publication là tiền đề.
- Người dùng đã chọn policy thử nghiệm NUM-02: assessment đủ 11 câu, **10–11 đúng MASTERED, 8–9 NEARLY_MASTERED, 0–7 DEVELOPING**. Khi transcript hợp lệ khớp đáp án thì chấm đúng, khác thì sai. Practice không cập nhật mastery. Không suy rộng phê duyệt này sang các skill khác.
- Transcript lưu tại `attempts.answer_data`; không lưu audio thô. Web Speech có thể gửi âm thanh tới dịch vụ ngoài sau checkbox đồng ý. Transcript được client cung cấp và chưa xác minh; `interaction_evidence`/snapshot ghi `CLIENT_REPORTED_UNVERIFIED`, `independent_correct_count` không được thổi phồng thành bằng chứng phát âm. Đây là giới hạn về độ tin cậy, không phải đánh giá sư phạm chính thức; test với giọng nói trẻ em chưa được thực hiện.
- Backend: `CurriculumLearningService.java`, `LearningRepository.java`, `StudentLearningService.java`, `Num02VersionedMasteryPolicy.java`; frontend: `learningSource.ts`, `learningApi.ts`, các component giọng nói. Source real đã bật NUM-02 nhưng nếu database đích chưa có V13 thì bài real sẽ không hoạt động.

## Database và migration — bắt buộc an toàn

Migration nằm trong `backend/src/main/resources/db/migration/`. **Không sửa V1–V12 hay migration đã được áp dụng; không xóa/reset dữ liệu.** Tạo migration forward-only mới nếu được ủy quyền và thực sự cần; không tự ý seed dữ liệu shared. `SPRING_PROFILES_ACTIVE=database` khiến Spring Boot/Flyway tự áp dụng migration đang chờ khi khởi động, nên không khởi động backend profile này trên database phát triển trước khi kiểm tra và được cho phép. Trong công việc vừa rồi chỉ dùng PostgreSQL cách ly; trạng thái thực của database phát triển hiện chưa được xác minh.

README có cảnh báo V7: database cũ có assessment attempts cần được kiểm tra trước khi chạy V7. V11/V12/V13 cần được review; V13 dùng publisher function của V11 và có thể dừng nếu có mã/title trùng. Kiểm tra backup, quyền migration-owner/publisher/runtime và môi trường trên bản sao/instance dùng một lần. Không dùng tài khoản owner/superuser cho student-facing runtime; PUBLIC revocations không hạn chế owner/superuser. Không ghi secret, credential hoặc dữ liệu học sinh vào docs/test/log.

`VersionedAssessmentMigrationTest` là opt-in: chỉ chạy với PostgreSQL tạm đã xác minh cluster name `aitutor_v11_disposable`, user `isolated_admin`, `AITUTOR_V11_DISPOSABLE_PORT` và `AITUTOR_V11_DISPOSABLE_DATADIR` trỏ vào thư mục cha tên `aitutor_v11_disposable_*`. Test kiểm tra identity trước khi tạo database ngẫu nhiên. Không trỏ các biến này vào database thật. Test cũ target V12 để bảo vệ fixture NUM-01; test NUM-02 target V13. Flyway hiện cảnh báo PostgreSQL 18 mới hơn phạm vi hỗ trợ đã kiểm thử của phiên bản Flyway; cần kiểm tra lại trên phiên bản PostgreSQL dự kiến dùng.

## Kiểm thử đã chạy và chưa chạy

Kết quả từ lượt NUM-02, không mặc định còn đúng sau thay đổi tiếp theo:

- Frontend: `npm run typecheck`, `npm run lint`, `npm test -- --maxWorkers=2 --minWorkers=2`: **150 test đạt**, và `npm run build` đạt; build cảnh báo bundle lớn.
- Backend: `mvn -o test -q`: **60 test, 0 lỗi, 9 skipped** trong lượt mặc định. Nhóm PostgreSQL opt-in được chạy riêng trên cluster cách ly: **8 test đạt**; sau chỉnh thứ tự, test NUM-02/V13 được chạy lại riêng và đạt, gồm dữ liệu NUM-01 cơ bản, hint, quyền ownership, lỗi nhận diện, đáp án sai, 11/11, 9/11, snapshot và Teacher repository read.
- Test này gọi service và database tạm, không chứng minh đã đăng xuất/đăng nhập thật hoặc kiểm tra browser/microphone/thiết bị cảm ứng thật. Không có test DB phát triển. Không được mô tả đó là kiểm thử thủ công đã hoàn tất.

Chạy lại test phù hợp với thay đổi tiếp theo. Trong môi trường trước, Maven cache dùng chung cần quyền ghi/khóa và local socket test cần quyền môi trường; nếu không khả dụng, báo chính xác phần bị bỏ qua, không chuyển sang database phát triển.

## Việc còn lại / khi được giao tiếp

1. Với NUM-02, xác minh end-to-end trên môi trường được người dùng cho phép: backup và review migration trước, sau đó lesson, practice, hint, sai/đúng, assessment, reload/resume và đăng nhập lại; kiểm tra microphone thật và trình duyệt. Đánh giá quyền dữ liệu transcript, consent và retention cùng người phụ trách.
2. Trước skill tiếp theo, rà soát chính sách, nội dung, answer-key riêng, ID/version, ownership, hint, evidence và assessment; test backend/frontend và hồi quy NUM-01/02 trên DB cách ly. Không tự phê duyệt ngưỡng hoặc nhận diện.
3. Nếu chọn NUM-04 sau này: mock có 8 practice và hai bộ 5 câu; `num04-b04` dùng cùng các số và chiều sắp xếp với `num04-p06` dù thứ tự đầu khác, cần giáo viên duyệt hoặc thay. `FILL_BLANK`/`ORDERING` hiện trả `directInteraction=false`; không dùng lại cách đếm independent của NUM-01 một cách máy móc. Tiên quyết NUM-02 đã có trong V13 nhưng database đích phải được xác minh.
4. NUM-06/07 còn bất nhất đề 5 câu so với logic nhận diện 11 câu; NUM-12/13 cần giới hạn về bằng chứng đọc/viết. Phase 0E còn các blocker nêu ở trên. Cần phối hợp Teacher/Parent về DTO, lịch sử assessment, meaning của latest mastery, điểm và evidence.

Không commit, push, triển khai, thay dữ liệu shared hoặc sửa các thay đổi hiện có nếu chưa được yêu cầu. Khi bàn giao tiếp, ghi branch/Git status, thay đổi, test thực tế, database đã thao tác và những gì chưa kiểm chứng.
