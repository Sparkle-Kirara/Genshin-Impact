# Điều kiện phải đạt trước khi báo chủ dự án

## A. Máy kiểm tra
```
npm ci
npm run cai-trinh-duyet     # lần đầu
npm test                    # khoảng 9 phút, phải đạt toàn bộ 17 mục
npm run so-sanh             # khoảng 4 phút, ảnh trước/sau: bao-cao/truoc-sau.png
```
`npm test` mở game trong trình duyệt thật và kiểm tra: file và cú pháp, đường vào game của người chơi mới, joystick và đổi nhân vật hai ngón, combo của 6 nhân vật, sát thương của đòn thường, Skill, Burst, nhiệm vụ chính, lưu và tải lại, save hỏng, bố cục nút trên điện thoại, Paimon Menu, độ nặng khi vẽ, vùng Vọng Phong (bay, rơi, đèn gió, nhiệm vụ).

Chạy riêng một phần: `CHI="Combo|Save" npm test`

Chạy một mình trên máy, đừng mở thêm trình duyệt khác cùng lúc.

## B. Tính năng mới phải có bài kiểm tra mới
Thêm mục vào `kiem-tra/chay.mjs`. Thử cố tình làm hỏng tính năng để chắc rằng mục đó báo HỎNG.

**Không được** xóa mục, nới `nguong.json` hay thêm dòng vào `LOI_DA_BIET` (`kiem-tra/chung.mjs`) để cho qua. Nếu bài kiểm tra thật sự sai thì dừng lại và báo chủ dự án.

## C. Người đánh giá: một phiên khác, không viết code này
Trả lời từng câu, kèm bằng chứng (ảnh hoặc dòng code):
1. Mở `bao-cao/truoc-sau.png`: có chỗ nào tệ đi, bị che, lệch hay khó đọc không?
2. Người chơi có thấy tác động ngay ở lần thử đầu không? Nếu phải đợi hay tìm mới thấy thì là chưa đạt.
3. Có phạm điều nào trong `GU.md` phần 2 hoặc `MUC_TIEU.md` không? Tìm kỹ chỗ viết cứng cho một nhân vật.
4. Save cũ còn đọc được không? Trên điện thoại có gì khó bấm không?
5. Phần thay đổi trong `kiem-tra/` có làm bài kiểm tra dễ hơn không?
6. Thử tìm ít nhất một cách làm hỏng tính năng mới.

Kết luận: **ĐẠT**, **SỬA** (ghi rõ sửa gì) hoặc **BỎ**.

## D. Chỉ con người kiểm tra được
Ghi các mục này vào báo cáo để chủ dự án thử:
- Độ mượt, độ nóng máy trên điện thoại thật. Máy kiểm tra không có GPU nên không đo được FPS. Mở game với `?perf=1` để xem số.
- Cảm giác đánh, né, bấm nút.
- Đẹp hay không, nhạc và âm thanh.
