# Mô Tả Chi Tiết Buddy Study

## Bài toán

Sinh viên thường khó duy trì thói quen học tập đều đặn vì quá trình học dễ bị khô khan, thiếu phản hồi tức thì và thiếu cảm giác được ghi nhận sau mỗi lần cố gắng. Các bài quiz truyền thống giúp kiểm tra kiến thức, nhưng chưa tạo đủ động lực để người học quay lại mỗi ngày.

## Giải pháp

Buddy Study là ứng dụng học tập kết hợp giải trí, giúp sinh viên có thêm động lực học thông qua vòng lặp:

**Làm quiz -> nhận phần thưởng -> tương tác với Buddy -> quay lại học tiếp.**

Người học có thể làm các bài quiz theo kỹ năng và trình độ, nhận XP, xu, nhiệm vụ, streak và phần thưởng sau khi hoàn thành. Những phần thưởng này được dùng để mở khóa hoặc tương tác với người bạn ảo Buddy 2D/3D trong Buddy Room. Nhờ đó, việc học không chỉ là trả lời câu hỏi mà trở thành một hành trình có mục tiêu, cảm xúc và sự đồng hành.

## Tính năng chính

- Dashboard hiển thị tiến độ học tập, level, XP, streak và nhiệm vụ hôm nay.
- Quiz hỗ trợ nhiều chế độ học như từ vựng, đọc hiểu và nghe.
- Hệ thống phần thưởng gồm XP, xu, nhiệm vụ, thành tựu và streak.
- Buddy Room cho phép người học tương tác với Buddy sau khi học.
- Buddy 2D/3D tạo cảm giác đồng hành và phản hồi trực quan.
- Hệ thống nhắc học giúp người dùng duy trì thói quen học mỗi ngày.
- Hỗ trợ giao diện tiếng Việt và tiếng Anh.

## Giải pháp kỹ thuật

Ứng dụng được xây dựng theo kiến trúc full-stack:

- Frontend sử dụng React, TypeScript, Vite và Tailwind CSS.
- Backend sử dụng FastAPI, JWT authentication và các API phục vụ quiz, tiến độ, nhiệm vụ, phần thưởng, Buddy và thông báo.
- Dữ liệu được lưu trữ bằng PostgreSQL/Supabase.
- Buddy 2D/3D sử dụng Live2D, Three.js, React Three Fiber và mô hình VRM.
- Hệ thống thông báo hỗ trợ Web Push và reminder.
- Ứng dụng có cấu hình deploy qua Vercel, Docker hoặc VPS.

## Guardrails

Một số cơ chế an toàn và kiểm soát đã được triển khai:

- Người dùng cần đăng nhập để truy cập các chức năng chính.
- Xác thực bằng JWT và email verification OTP.
- Quiz attempt chỉ được xem bởi đúng người dùng sở hữu.
- Quiz session có thời hạn và submission token để hạn chế lỗi khi gửi bài.
- Hệ thống shop/reward kiểm tra số xu, chặn mua trùng và xử lý rollback khi có lỗi.
- Newsfeed có giới hạn nguồn, timeout và cache để giảm rủi ro từ dữ liệu bên ngoài.
- Notification worker có cơ chế retry và trạng thái healthcheck.

## Evaluation Metrics

Các chỉ số có thể dùng để đánh giá hiệu quả sản phẩm:

| Metric | Baseline | Target |
| --- | --- | --- |
| Quiz completion rate | 0% trước khi dùng app | 70%+ |
| Buddy Room engagement sau quiz | 0% nếu không có reward loop | 60%+ |
| D1 return rate | 20% | 35%+ |
| API latency | dưới 1000ms | dưới 500ms |
| Test pass rate | cần kiểm tra trước khi nộp | 100% |
| Cost/user/month cho MVP | free-tier/dev | khoảng dưới $0.05 |

## Tính khả thi

Sản phẩm đã có các thành phần quan trọng để demo MVP: đăng nhập, dashboard, quiz, kết quả học tập, phần thưởng, nhiệm vụ, Buddy Room, Buddy 2D/3D, thông báo và cấu hình deploy. Luồng chính của sản phẩm có thể demo theo trình tự: đăng nhập, vào Dashboard, làm quiz, nhận kết quả, xem phần thưởng và tương tác với Buddy.

## Hướng phát triển

Trong tương lai, Buddy Study có thể mở rộng theo các hướng:

- Cá nhân hóa bài quiz dựa trên trình độ và lịch sử học.
- Tăng độ thông minh của Buddy để gợi ý nội dung học phù hợp.
- Bổ sung hệ thống lớp học, giáo viên hoặc nhóm học tập.
- Hoàn thiện shop, inventory và các vật phẩm mở khóa.
- Theo dõi dữ liệu học tập dài hạn để đánh giá hiệu quả duy trì thói quen.

## Tóm tắt

Buddy Study hướng tới việc biến học tập thành một trải nghiệm có động lực hơn. Thay vì chỉ làm quiz rồi kết thúc, người học được nhận phần thưởng, thấy tiến độ của mình và tương tác với Buddy. Đây là cách kết hợp học tập và giải trí để giúp sinh viên học đều hơn, có cảm giác được đồng hành và có lý do quay lại mỗi ngày.
