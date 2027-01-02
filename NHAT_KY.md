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

## Vòng 7 · 03/01/2027 (bản 1.2, phần 2)
- Ý tưởng: hiệu ứng riêng cho từng phản ứng và cho quái đang dính nguyên tố; Điện Cảm giật liên tục; Quá Tải nổ bằng điện và lửa, hất văng ở mức cao nhất. Không tham khảo trang web nào.
- Vì sao chọn: góp ý của chủ dự án sau khi chơi vòng 6 (xem mục vòng 6 và `GU.md`). Vòng hiệu ứng tách làm hai: vòng này là phản ứng, đòn đánh, kỹ năng và Nộ của 6 nhân vật là vòng 8.
- Nhánh: `vong-7-hieu-ung-phan-ung`
- Kiểm tra máy: 40/40 đạt (thêm 2 bài, bài luật phản ứng thêm phần cả bầy cùng nổ Quá Tải). Cài thử 16 lỗi, bắt được cả 16.
- Người đánh giá: SỬA. Lỗi nặng: một đòn vùng trúng cả bầy thì Quá Tải chỉ hất văng con đầu, các con khác bị chính đòn đó ghi đè lực đẩy; E của Veyla gây dừng hình nên hạt lửa không lên màn hình. Lỗi vừa: bài kiểm tra hiệu ứng không biết hạt có được vẽ hay không và có lúc báo hỏng oan, Điện Cảm cả bầy thành một búi tia, tia vẽ đè lên nhân vật, hiệu ứng viết cứng nguyên tố. Đã sửa hết, thêm bài kiểm tra cho hai lỗi nặng. Cũng đã sửa: Bốc Hơi còn nhạt, giọt nước trên slime lớn quá thưa, quái bị ngắt đòn đánh lại được ngay, hình nộm trôi theo nhịp Điện Cảm. Chưa nhờ đánh giá lại lần hai.
- Khác Genshin có chủ ý: Điện Cảm chia 2 nhịp hệ số 2 thành khoảng 6 nhịp hệ số 0,65 trong 2,4 giây, tổng gần bằng; Quá Tải hất được cả quái đang ra đòn và quái nặng.
- Số đo: hất xa 4,2 tới 6,6 m, đòn nặng nhất của trọng kiếm là 0,1 tới 1,5 m. Tám quái cùng Khuếch Tán: 506 lệnh vẽ, bản cũ 1509.
- Điểm còn nghi ngờ: ở Vọng Phong, Quá Tải đẩy quái đứng gần mép đảo rơi xuống vực là chết (một lần thử: 2/4 quái), nên trận ở đó dễ hơn. Giữ Thủy và Lôi liên tục 10 giây thì Điện Cảm gây nhiều hơn bản cũ khoảng 26%. Vòng loang dưới đất là tấm phẳng nên bị dốc che một phần. Slime đứng sát mép bản đồ có thể bị hất ra ngoài. Chưa đo độ mượt trên điện thoại thật; mới xem hiệu ứng bằng ảnh tĩnh.
- Chủ dự án: chờ duyệt.
- Bài học: một dòng ghi chú `//` viết chen giữa dòng dữ liệu đã nuốt mất giới hạn sát thương của Quá Tải, và bộ kiểm tra lúc đó không biết. Ghi chú luôn để dòng riêng; mỗi giới hạn trong bảng dữ liệu phải có một phép thử.

## Vòng 6 · 02/01/2027 (bản 1.2, phần 1)
- Ý tưởng: luật phản ứng nguyên tố: nguyên tố bám trên quái, Bốc Hơi, Quá Tải, Điện Cảm, Khuếch Tán, biểu tượng trên đầu quái, số sát thương có màu. Nguồn luật: thư viện KQM TCL, mục Elemental Gauge Theory và Transformative Reactions.
- Vì sao chọn: chủ dự án chốt bản 1.2 gồm ba vòng (luật, hiệu ứng, thế giới phản ứng lại). Dựng bằng bảng dữ liệu vì chủ dự án sẽ thêm nguyên tố và phản ứng tự nghĩ ra; có một bài kiểm tra thêm thử nguyên tố lạ chỉ bằng dữ liệu.
- Nhánh: `vong-6-phan-ung-nguyen-to`
- Kiểm tra máy: 38/38 đạt (thêm 3 bài, bài Chiến đấu soát thêm đòn nào mang nguyên tố). Cài thử 12 lỗi, bắt được 11; lỗi còn lại không gây hại vì đã có chỗ khác xử lý.
- Người đánh giá: SỬA. Điện Cảm nhân theo bình phương số quái khi gom bầy; Thủy khuếch tán ra vẫn gây sát thương (sai KQM); Quá Tải nổ 3,5 m thay vì 5 m; chữ phản ứng, số và HUD che nhau. Đã sửa hết và thêm bài kiểm tra. Chưa nhờ đánh giá lại lần hai.
- Khác Genshin có chủ ý: sát thương phản ứng nhân 0,5 (`reactionScale`), vì ở cấp 1 một phát Quá Tải đúng luật gần đủ hạ một slime nhỏ. Máu quái giữ nguyên như đã chốt.
- Điểm còn nghi ngờ: chưa biết trận Thử Thách ngắn đi bao nhiêu khi người thật chơi; chưa đo độ mượt trên điện thoại khi cả bầy dính Điện Cảm. Đèn gió vẫn nhận nguyên tố theo nhân vật, nên chém thường bằng Traveler vẫn thắp được đèn Thủy như trước. Bài Chiến đấu cho kỹ năng ngắm theo máy quay bắn lại một lần khi trượt.
- Chủ dự án: duyệt (gộp pull request #7). Góp ý sau khi chơi: quái dễ chết hơn hẳn; Điện Cảm chỉ thấy giật một lần, giống E của nhân vật vũ khí cán dài, chưa "đã"; Khuếch Tán ít hiệu ứng; Quá Tải phải hất văng ở mức cao nhất và nổ bằng điện và lửa; mọi phản ứng cần hình dễ thấy. Hồ nước nên gắn Thủy lên quái đi trong đó, để sau.
- Bài học: phản ứng lan giữa nhiều quái phải thử với cả bầy, thử một con thì không thấy lỗi nhân chồng. Viết luật theo một nguồn thì đọc lại chính nguồn đó trước khi viết bài kiểm tra, nếu không bài kiểm tra sẽ khẳng định luôn chỗ sai.

## Vòng 5 · 02/01/2027
- Ý tưởng: sửa lỗi leo gần tới đỉnh vách thì rớt xuống. Không tham khảo trang web nào.
- Vì sao chọn: chủ dự án báo: "khi gần đến vách để nhảy lên thì đôi lúc sẽ bị rớt xuống", và chọn sửa trước 1.2. Nhân vật dời sang vòng 6, đòn đánh và kỹ năng sang vòng 7.
- Nguyên nhân: cú nhún qua mép cố định 5 m/s, cao nhất 0,33 m, trong khi mép còn cách chân tới 0,35 m; va chạm với vách lại xóa đà ngang, còn input trên không thì bị khóa. Lên được hay không tùy nhịp khung hình: trên bản cũ, leo thẳng ở 60 fps rớt 221/228 lần, ở 12 fps rớt 28/228.
- Nhánh: `vong-5-leo-vach`
- Kiểm tra máy: 35/35 đạt (thêm 2 bài: 3648 lần leo trên 39 vật ở 4 nhịp khung hình, và một lần leo bằng joystick cảm ứng). Cố tình cài 5 lỗi: bắt được cả 5.
- Người đánh giá: ĐẠT. Chỉ ra bấm Đánh đúng lúc nhả vách thì đâm thẳng xuống: đã sửa và thêm vào bài kiểm tra.
- Điểm còn nghi ngờ: leo chéo ở góc mép đảo bay có lúc nhân vật giật ngang khoảng 0,6 m rồi vẫn lên được (6/590). Slime đứng sát mép thì chưa trèo qua được. Trên cột hẹp ở Đài Vọng Phong mà cứ giữ joystick thì đi luôn qua bên kia. Bài leo bằng joystick cảm ứng chạy khoảng 5 fps nên bản cũ cũng đạt, chỉ bài bước vật lý mới bắt được lỗi này.
- Có từ trước, chưa sửa: kẹt dưới phần đá nhô ra ở hai cụm đá ở trại; máy quay ngược hướng mà giữ joystick thì lên đỉnh xong đi lùi ra khỏi mép.
- Chủ dự án: duyệt (gộp pull request #6 ngày 02/01/2027, nhắn "Đã ổn").
- Bài học: máy kiểm tra chạy 5 fps giấu được lỗi chỉ có ở 60 fps. Chuyện di chuyển phải thử bằng cách tự bước vật lý ở nhiều nhịp khung hình.

## Vòng 4 · 02/01/2027
- Ý tưởng: nâng đồ họa vùng đất đã có (trại, Rừng Tây, Hồ Gương, núi, Tháp Canh Cổ, Vọng Phong) cho ngang màn mở đầu. Chỉ đổi hình, không đổi luật chơi. Không tham khảo trang web nào.
- Vì sao chọn: chủ dự án yêu cầu: "trước khi qua 1.2, mình muốn hoàn thiện một chút về mặt đồ hoạ cho các bản cập nhật trước (vùng đất đã có trước đó), ở phần opening mình thấy khá ổn về đồ hoạ và hiệu ứng, hoạt ảnh". Nhân vật là vòng 5, đòn đánh và kỹ năng là vòng 6.
- Nhánh: `vong-4-do-hoa-the-gioi`
- Kiểm tra máy: 33/33 đạt. Cố tình cài 15 lỗi: bắt được cả 15 (một bài đo cây che nhân vật phân biệt quá yếu, đã viết lại).
- Người đánh giá: SỬA. Lỗi nặng: Cổng Gió mất vòng đá vì dùng 6.2832 thay cho 2π. Lỗi vừa: tia ngắm xuyên qua cây và đá, đứng trên cột ở Đài Vọng Phong bị lún. Cùng các điểm nhẹ: cây cắm trong núi, HUD khó đọc trên nền sáng, vật nhặt khó nhận ra, dây leo xấu, hoa mọc giữa đường. Đã sửa hết và thêm bài kiểm tra cho ba lỗi đầu. Chưa nhờ đánh giá lại lần hai.
- Quyết định cần chủ dự án xem: rìa khu trại thành vách đá giữa biển mây; đường đất nối trại tới Tháp Canh và Cổng Gió; cây che nhân vật thì tự thưa đi; vật nhặt đổi từ viên ngọc xanh sang hình thật.
- Điểm còn nghi ngờ: lệnh vẽ còn khoảng một phần ba và tam giác ngang bản cũ, nhưng trên máy kiểm tra không có GPU mỗi khung lâu hơn khoảng 1,4 lần vì màu từng điểm ảnh tính nhiều hơn. Chưa đo trên điện thoại thật, nhất là trong Rừng Tây (`?perf=1`). Có từ trước, chưa sửa: góc thấp thì máy quay chui xuống đất; đi xuyên được cây và đá rời.
- Chủ dự án: duyệt (gộp pull request #5 ngày 02/01/2027). Báo thêm một lỗi có sẵn: "khi gần đến vách để nhảy lên thì đôi lúc sẽ bị rớt xuống", đồng ý sửa trước 1.2 thành vòng riêng.
- Bài học: hình đổi cách dựng có thể kéo theo luật chơi (tia ngắm bỏ qua hình gieo theo khối). Đổi hình thì phải tìm xem ai đang đọc hình đó. Ngưỡng độ nặng tính cả lượt vẽ bóng, đo thiếu sẽ tưởng là đạt.

## Vòng 3 · 02/01/2027
- Ý tưởng: làm lại màn mở đầu thành một cảnh 3D thật: đường đá nổi trên biển mây dẫn tới Cổng Gió, chạm một lần thì bay qua cổng vào game. Nguồn: ảnh màn tiêu đề Genshin chủ dự án gửi, chỉ học bố cục. Cổng, cột, diều, cờ, hoa văn đều tự dựng bằng mã.
- Vì sao chọn: chủ dự án yêu cầu: "mình muốn mô phỏng lại hoạt cảnh giống Genshin", "không cần copy y chang, nhưng học cách sắp xếp bố cục theo cho hợp".
- Nhánh: `vong-3-mo-dau`
- Kiểm tra máy: 28/28 đạt. Cố tình cài 15 lỗi ở màn mở đầu: bắt được cả 15.
- Người đánh giá: SỬA. Lỗi nặng: ai bật "Bỏ qua mở đầu" rồi thoát về màn hình chính thì kẹt cứng trên điện thoại, vì màn chữ giới thiệu không được gỡ. Kèm Enter ở ô tên không tác dụng, chuột bị khóa ở tiêu đề (có từ trước), nhân vật đi được trong lúc màn nạp còn che, một mẹo nói sai luật chơi, chữ chân màn hình khó đọc. Đã sửa các điểm đó và thêm bài kiểm tra. Chưa nhờ đánh giá lại lần hai.
- Quyết định cần chủ dự án xem: trời đổi theo giờ trên máy; màn chữ đầu tiên ghi rõ đây là game người hâm mộ tự làm; bỏ màn logo "CELESTIAL STUDIOS", nút Đăng xuất, server, ping và thẻ "Entering Game" (đều là đồ giả); không còn phát 5 video mở đầu (kho không có các file này); nhạc nền mới do Claude viết bằng mã.
- Điểm còn nghi ngờ: chưa nghe nhạc bằng tai thật, chưa thử trên điện thoại thật (độ mượt, bàn phím ảo có che ô tên không). Sau khi thoát về tiêu đề, máy giữ hai ngữ cảnh WebGL cùng lúc cho tới khi chơi tiếp.
- Chủ dự án: gộp PR #4. "Mọi thứ ổn".
- Bài học: thử bằng đúng thao tác của người chơi (chạm), không thay bằng phím tắt: phím Enter đi vòng qua lớp che nên bài kiểm tra báo đạt trong khi màn hình kẹt.

## Vòng 2 · 02/01/2027
- Ý tưởng: làm lại giao diện cho gọn, nhất là trên điện thoại. Nguồn: 4 ảnh chụp Genshin chủ dự án gửi, chỉ học cách xếp bố cục.
- Vì sao chọn: chủ dự án yêu cầu: "Giao diện trước giờ vẫn còn hơi rối, và nhất là trên điện thoại, bố cục chưa được gọn và vẫn hơi khó trải nghiệm và xem được màn hình đầy đủ".
- Nhánh: `vong-2-giao-dien` (tiếp trên vòng 1)
- Kiểm tra máy: 23/23 đạt. Cố tình cài 15 lỗi giao diện: bắt được cả 15.
- Người đánh giá: SỬA. Lỗi nặng: bấm thẳng nút Nhân vật trên HUD thì menu trượt ra đè lên trang; bài kiểm tra cũ bỏ sót vì nó mở menu, đợi, rồi mới mở trang. Cùng 5 nhóm điểm nhẹ hơn. Đã sửa các điểm đó và thêm bài kiểm tra cho ba điểm về menu. Chưa nhờ đánh giá lại lần hai.
- Quyết định cần chủ dự án xem: đội hình chuyển sang bên phải; nút Burst trên máy tính chuyển sang cạnh Skill; nút mờ bớt sau 5 giây không chạm; trang Kỹ năng cũ nhập vào trang Nhân vật; tên và lời mô tả 12 kỹ năng do Claude đặt.
- Điểm còn nghi ngờ: chưa thử trên điện thoại thật. Hàng đội hình cao 36 tới 41 px và xếp sát nhau, có thể dễ chạm nhầm hơn nút tròn cũ. Màn rất nhỏ (568×320) lời nhắc dài vẫn bị cắt.
- Chủ dự án: gộp PR #3.
- Bài học: bài kiểm tra phải đi đúng đường người chơi đi (chạm nút thật), không gọi thẳng hàm rồi đợi cho êm.

## Vòng 1 · 02/01/2027
- Ý tưởng: vùng đất mới **Vọng Phong**, cụm 5 đảo bay phía sau Tháp Canh Cổ. Không tham khảo trang web nào.
- Vì sao chọn: chủ dự án chọn hướng. Chi tiết do Claude chốt: đặt ngoài mép Nam để không đụng địa hình cũ, tận dụng leo và lượn đã có sẵn nhưng gần như chưa có chỗ dùng, và cho mỗi nguyên tố một việc để làm.
- Nhánh: `vong-1-vung-dat-moi`
- Kiểm tra máy: 17/17 đạt. Cố tình cài 12 lỗi vào vùng mới: bắt được cả 12 (một lỗi lọt ở lượt đầu, đã siết bài kiểm tra).
- Người đánh giá: SỬA. Lỗi nặng: bấm Đánh khi đang lượn ngoài đảo, được gió đưa về xong thì kẹt, không đánh được nữa. Cùng 6 điểm nhẹ hơn. Đã sửa cả 7 và thêm bài kiểm tra cho hai điểm nặng nhất. Chưa nhờ đánh giá lại lần hai.
- Quyết định cần chủ dự án xem: rơi khỏi đảo không mất máu; gục trên đảo thì hồi sinh ở Bến Diều; đánh văng quái khỏi đảo tính là hạ; nhiệm vụ 2 chỉ hiện trên màn hình sau khi nhận thưởng nhiệm vụ 1, nhưng bay tới sớm vẫn nhận được; trong cột gió mở cánh được ngay khi rời đất.
- Điểm còn nghi ngờ: chưa thử trên điện thoại thật; độ khó trận trên đài; 15 giây cho ba lò có vừa tay không.
- Chủ dự án: gộp PR #2.
- Bài học: mọi chỗ dịch chuyển người chơi phải trả `attackState` về `idle`. Ngưỡng mở cánh lượn trên điện thoại là 2,6 m trong khi cú nhảy cao khoảng 2,7 m, nên nhảy tại chỗ rồi lượn gần như không bấm kịp. Tính năng dựa vào lượn phải thử bằng chạm.

## Vòng 0 · 01/01/2027
- Quay lại dự án từ bản 15/10/2026. Lập bộ file cho Claude Duet và bộ kiểm tra. Không sửa code game.
- Kiểm tra máy: 12/12 đạt. Đã cố tình cài 11 lỗi, bộ kiểm tra bắt được cả 11.
- Lỗi combo cũ (đòn 1 lặp lại) không còn: cả 6 nhân vật đánh đúng thứ tự.
- Phát hiện: xoay máy ở màn tiêu đề báo lỗi `camera is not defined` (nhẹ, đã ghi vào `Y_TUONG.md`).
- Tài liệu lệch với kho: `README.md` nhắc tới `VERSION` và `tools/tests/` (42 file) nhưng cả hai không có trong kho. `scripts/index.html` là bản cũ, không được dùng. KI-302 nói màn Character luôn hiện Traveler, nhưng ảnh chụp cho thấy nó đã hiện đúng nhân vật đang chọn.
- Bài học: Slime ở gần kéo mục tiêu tự ngắm, nên bài kiểm tra chiến đấu phải giữ Slime ở xa.
