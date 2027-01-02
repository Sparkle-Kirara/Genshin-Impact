# Ý tưởng

Trạng thái: `chờ` · `đang làm` · `chờ duyệt` · `đã duyệt` · `bị loại`. Không đề xuất lại ý `bị loại`, trừ khi chủ dự án hỏi.

## Cách chấm (mỗi mục 1–5)
**Điểm = Hợp gu × 2 + Thấy rõ tác động × 2 + Mới lạ − Công sức − Rủi ro.** Cao nhất thì làm. Bằng điểm thì chọn ý ít công hơn.

Lỗi mức P0, P1 trong `ALPHA_KNOWN_ISSUES.md` được làm trước mọi ý tưởng, không cần chấm.

## Đang chờ
Lấy từ sổ lỗi và roadmap có sẵn. Chủ dự án chưa duyệt ý nào.

| Ý tưởng | Trạng thái | Ghi chú |
|---|---|---|
| **Vùng đất mới: Vọng Phong**, cụm đảo bay sau Tháp Canh | đã duyệt | Vòng 1. Chủ dự án chọn hướng, Claude chốt chi tiết |
| **Giao diện gọn hơn, nhất là trên điện thoại** | đã duyệt | Vòng 2, chủ dự án yêu cầu 02/01/2027: "bố cục chưa được gọn và vẫn hơi khó trải nghiệm và xem được màn hình đầy đủ" |
| **Opening mô phỏng hoạt cảnh kiểu Genshin** | đã duyệt | Vòng 3, chủ dự án yêu cầu 02/01/2027: học cách sắp xếp bố cục, "không cần copy y chang" |
| **Nâng đồ họa thế giới cho ngang màn mở đầu** | đã duyệt | Vòng 4, chủ dự án yêu cầu 02/01/2027, làm trước bản 1.2 |
| **Leo gần tới đỉnh vách thì hay bị rớt** | đã duyệt | Vòng 5, chủ dự án báo 02/01/2027: "khi gần đến vách để nhảy lên thì đôi lúc sẽ bị rớt xuống" |
| **Nâng đồ họa 6 nhân vật, vũ khí, hoạt ảnh** | chờ | Dời tới bản 1.4, chủ dự án yêu cầu 02/01/2027 |
| **Nâng đồ họa đòn đánh, kỹ năng, Nộ** | chờ | Gộp vào vòng 8 của bản 1.2, chủ dự án yêu cầu 02/01/2027 |
| Nhân vật gục thì tự đổi sang người còn sống, cả đội gục mới thua | chờ | KI-106. Cần chủ dự án chốt luật trước |
| Camera không chui vào cây và đá | chờ | PA-8. Ở Rừng Tây tán cây che gần hết màn hình |
| Cân lại độ khó sau khi có phản ứng | chờ | Chủ dự án 03/01/2027: "khi kết hợp phản ứng nguyên tố thì cảm giác quái dễ chết hơn hẳn". Vòng chỉ chỉnh số, làm sau vòng 9 |
| Cân lại nhịp năng lượng: trận đầu dùng được Burst | chờ | KI-126. Hiện cần 50–70 giây mới đầy, trận Thử Thách chỉ 35–40 giây. Vòng chỉ chỉnh số |
| Chỉnh lực đẩy và hất tung (số đang tạm) | chờ | Vòng chỉ chỉnh số |
| Hiệu ứng khi quái chết | chờ | PA-8 |
| Chân dung nhân vật vẽ bằng mã, thay chữ trên ô đội hình | đã duyệt | KI-118, làm chung trong Vòng 2 |
| Điện thoại: bỏ chữ "Nhấn F", thay bằng "Chạm để…" | đã duyệt | KI-341, làm chung trong Vòng 2: thay bằng hình bàn tay |
| Hết báo lỗi khi xoay máy ở màn tiêu đề | đã duyệt | `07-input-handlers.js`: `camera is not defined`. Làm chung trong Vòng 3 |
| Vật phẩm đã nhặt được nhớ sau khi tải lại | chờ | KI-201. Đụng tới save, phải hỏi trước |
| Trận đấu nhiều đợt quái | chờ | TD-14, nhiều công |
| **Bản 1.2, vòng 6: luật phản ứng nguyên tố** (Bốc Hơi, Điện Cảm, Quá Tải, Khuếch Tán), biểu tượng trên đầu quái, số sát thương có màu | đã duyệt | Chủ dự án chốt 02/01/2027. Máu quái giữ nguyên, chơi thử rồi mới cân |
| **Bản 1.2, vòng 7: hiệu ứng phản ứng và nguyên tố bám trên quái** (Điện Cảm giật liên tục, Quá Tải nổ điện lửa và hất văng mạnh nhất, Khuếch Tán, Bốc Hơi) | chờ duyệt | Chủ dự án góp ý 03/01/2027 sau khi chơi vòng 6 |
| **Bản 1.2, vòng 8: làm đẹp đòn đánh, kỹ năng, Nộ** của 6 nhân vật | chờ | Tách ra từ vòng hiệu ứng, dùng lại hệ hạt của vòng 7 |
| **Bản 1.2, vòng 9: thế giới phản ứng lại** (quái đi trong Hồ Gương thì dính Thủy, đốt bụi gai, thử thách ở Vọng Phong, nhiệm vụ ngắn) | chờ | Chủ dự án chốt 02/01/2027. Có thể dời sang 1.3 nếu hai vòng trước đã đủ |
| Nguyên tố đợt 2: Băng, Nham, Thảo | chờ | Khoảng 1.4 đến 1.5, đi cùng nhân vật slime mới và quái có nguyên tố |
| Nguyên tố và phản ứng do chủ dự án tự nghĩ ra | chờ | 1 hoặc 2 loại trước beta, còn lại thêm dần sau khi phát hành |
| Boss thế giới nhiều giai đoạn | chờ | Đưa ra ở vòng 1. Đài Vọng Phong là chỗ hợp để đặt |
| Cầu Nguyện và nuôi nhân vật | chờ | Đưa ra ở vòng 1. Phải đổi cấu trúc save |
| Nền nút điện thoại trong suốt vì class `bg-stone-850` không tồn tại | chờ | Thấy ở vòng 1. Trên đảo đã có nền tối riêng, khu cũ chưa |

**Hướng đã chốt cho vòng nhân vật (02/01/2027), chủ dự án nói "chưa cần làm ngay":** mọi nhân vật là quả cầu kiểu slime, khác nhau ở màu và vài đặc điểm riêng, thân mềm theo vật lý, mỗi nguyên tố có đặc tính riêng (nước văng, điện giật, lửa cháy). Lời gốc ở `GU.md`. Thay cho dự tính nhân vật dáng người ở bản 1.4.

## Đã duyệt và đã làm
Alpha v1.0, xem `CHANGELOG.md`.

## Bị loại
| Ý tưởng | Lý do |
|---|---|
