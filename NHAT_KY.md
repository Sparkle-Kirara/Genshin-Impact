# Nhật ký các vòng

Vòng mới nhất ở trên cùng. Mỗi vòng một mục theo mẫu:

```
## Vòng N · ngày
- Ý tưởng và nguồn tham khảo:
- Vì sao chọn (điểm):
- Nhánh:
- Kiểm tra máy: x/y đạt
- Người đánh giá: ĐẠT / SỬA / BỎ, lý do
- Điểm còn nghi ngờ:
- Chủ dự án: duyệt / sửa / bỏ, lý do
- Bài học cho vòng sau:
```

## Vòng 2 · 02/01/2027
- Ý tưởng: làm lại giao diện cho gọn, nhất là trên điện thoại. Nguồn: 4 ảnh chụp Genshin chủ dự án gửi, chỉ học cách xếp bố cục.
- Vì sao chọn: chủ dự án yêu cầu: "Giao diện trước giờ vẫn còn hơi rối, và nhất là trên điện thoại, bố cục chưa được gọn và vẫn hơi khó trải nghiệm và xem được màn hình đầy đủ".
- Nhánh: `vong-2-giao-dien` (tiếp trên vòng 1)
- Kiểm tra máy: 23/23 đạt. Cố tình cài 15 lỗi giao diện: bắt được cả 15.
- Người đánh giá: SỬA. Lỗi nặng: bấm thẳng nút Nhân vật trên HUD thì menu trượt ra đè lên trang; bài kiểm tra cũ bỏ sót vì nó mở menu, đợi, rồi mới mở trang. Cùng 5 nhóm điểm nhẹ hơn. Đã sửa các điểm đó và thêm bài kiểm tra cho ba điểm về menu. Chưa nhờ đánh giá lại lần hai.
- Quyết định cần chủ dự án xem: đội hình chuyển sang bên phải; nút Burst trên máy tính chuyển sang cạnh Skill; nút mờ bớt sau 5 giây không chạm; trang Kỹ năng cũ nhập vào trang Nhân vật; tên và lời mô tả 12 kỹ năng do Claude đặt.
- Điểm còn nghi ngờ: chưa thử trên điện thoại thật. Hàng đội hình cao 36 tới 41 px và xếp sát nhau, có thể dễ chạm nhầm hơn nút tròn cũ. Màn rất nhỏ (568×320) lời nhắc dài vẫn bị cắt.
- Chủ dự án:
- Bài học: bài kiểm tra phải đi đúng đường người chơi đi (chạm nút thật), không gọi thẳng hàm rồi đợi cho êm.

## Vòng 1 · 02/01/2027
- Ý tưởng: vùng đất mới **Vọng Phong**, cụm 5 đảo bay phía sau Tháp Canh Cổ. Không tham khảo trang web nào.
- Vì sao chọn: chủ dự án chọn hướng. Chi tiết do Claude chốt: đặt ngoài mép Nam để không đụng địa hình cũ, tận dụng leo và lượn đã có sẵn nhưng gần như chưa có chỗ dùng, và cho mỗi nguyên tố một việc để làm.
- Nhánh: `vong-1-vung-dat-moi`
- Kiểm tra máy: 17/17 đạt. Cố tình cài 12 lỗi vào vùng mới: bắt được cả 12 (một lỗi lọt ở lượt đầu, đã siết bài kiểm tra).
- Người đánh giá: SỬA. Lỗi nặng: bấm Đánh khi đang lượn ngoài đảo, được gió đưa về xong thì kẹt, không đánh được nữa. Cùng 6 điểm nhẹ hơn. Đã sửa cả 7 và thêm bài kiểm tra cho hai điểm nặng nhất. Chưa nhờ đánh giá lại lần hai.
- Quyết định cần chủ dự án xem: rơi khỏi đảo không mất máu; gục trên đảo thì hồi sinh ở Bến Diều; đánh văng quái khỏi đảo tính là hạ; nhiệm vụ 2 chỉ hiện trên màn hình sau khi nhận thưởng nhiệm vụ 1, nhưng bay tới sớm vẫn nhận được; trong cột gió mở cánh được ngay khi rời đất.
- Điểm còn nghi ngờ: chưa thử trên điện thoại thật; độ khó trận trên đài; 15 giây cho ba lò có vừa tay không.
- Chủ dự án:
- Bài học: mọi chỗ dịch chuyển người chơi phải trả `attackState` về `idle`. Ngưỡng mở cánh lượn trên điện thoại là 2,6 m trong khi cú nhảy cao khoảng 2,7 m, nên nhảy tại chỗ rồi lượn gần như không bấm kịp. Tính năng dựa vào lượn phải thử bằng chạm.

## Vòng 0 · 01/01/2027
- Quay lại dự án từ bản 15/10/2026. Lập bộ file cho Claude Duet và bộ kiểm tra. Không sửa code game.
- Kiểm tra máy: 12/12 đạt. Đã cố tình cài 11 lỗi, bộ kiểm tra bắt được cả 11.
- Lỗi combo cũ (đòn 1 lặp lại) không còn: cả 6 nhân vật đánh đúng thứ tự.
- Phát hiện: xoay máy ở màn tiêu đề báo lỗi `camera is not defined` (nhẹ, đã ghi vào `Y_TUONG.md`).
- Tài liệu lệch với kho: `README.md` nhắc tới `VERSION` và `tools/tests/` (42 file) nhưng cả hai không có trong kho. `scripts/index.html` là bản cũ, không được dùng. KI-302 nói màn Character luôn hiện Traveler, nhưng ảnh chụp cho thấy nó đã hiện đúng nhân vật đang chọn.
- Bài học: Slime ở gần kéo mục tiêu tự ngắm, nên bài kiểm tra chiến đấu phải giữ Slime ở xa.
