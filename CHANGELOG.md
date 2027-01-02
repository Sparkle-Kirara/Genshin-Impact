# CHANGELOG

Định dạng: mỗi bản ghi theo nhóm **Added / Improved / Fixed / Known Issues / Deferred**. Chỉ ghi thay đổi đã có trong
repository (kèm mã lỗi `KI-xxx` / `BUG-xx` trong `ALPHA_KNOWN_ISSUES.md` và test tương ứng trong `tools/tests/`).

## Chưa phát hành — Vòng 7: hiệu ứng phản ứng (bản 1.2, phần 2)

Test: `CHI="Hiệu ứng nguyên tố|Nguyên tố" npm test`.

### Added

- `scripts/game/22-element-vfx.js`: hệ hạt, tia điện, vòng loang và phễu lốc cho nguyên tố. Cả nghìn hạt chỉ tốn một lệnh vẽ.
- Quái đang dính nguyên tố nhìn là biết: ướt thì nhỏ giọt, cháy thì bốc lửa, nhiễm Lôi thì nháy điện.
- Mỗi phản ứng một hình riêng: Bốc Hơi bung hơi nước, Quá Tải nổ bằng sét và lửa, Khuếch Tán dựng lốc cuốn nguyên tố bay sang quái bên cạnh.

### Changed

- **Điện Cảm giật liên tục** khoảng 2,5 giây: 6 nhịp nhỏ cách nhau 0,4 giây thay cho 2 nhịp lớn, tổng sát thương tương đương; tia điện chạy quanh người,
  quái co giật, dây điện nối sang quái ướt. Giữ Thủy và Lôi liên tục thì tổng cao hơn bản cũ khoảng 26%.
- **Quá Tải luôn hất văng ở mức cao nhất**, mạnh hơn mọi đòn trọng kiếm, kể cả quái nặng và quái đang ra đòn. Quái đang bay thì đòn yếu hơn không làm khựng lại
  (`force` trong `REACTIONS`, `throwTime` trong `ELEMENT_CONFIG`, `forceLevel` trong
  `resolveHitReaction`).

## Chưa phát hành — Vòng 6: luật phản ứng nguyên tố (bản 1.2, phần 1)

Test: `CHI="Nguyên tố|Chiến đấu" npm test`. Máu quái, sát thương gốc của nhân vật và save giữ nguyên.

### Added

- `scripts/game/21-elements.js`: nguyên tố bám trên quái và bốn phản ứng **Bốc Hơi**, **Quá Tải**, **Điện Cảm**, **Khuếch Tán**, theo luật KQM TCL
  (đơn vị nguyên tố, thời gian tan, nhịp bám 2,5 giây / 3 đòn). Mỗi nguyên tố, mỗi phản ứng là một dòng trong `ELEMENTS` / `REACTIONS`.
- Biểu tượng nguyên tố trên đầu quái, nhấp nháy khi sắp tan; số sát thương theo màu nguyên tố; tên phản ứng hiện lên khi kích hoạt.

### Changed

- `withDamageSource(impact, nhân vật, loại đòn)`: thêm loại đòn để biết đòn có mang nguyên tố không. Kỹ năng và Nộ mang nguyên tố của nhân vật,
  chém và bắn thường là vật lý, pháp khí thì đòn nào cũng mang nguyên tố, mũi tên vận đầy mang Hỏa.
- Sát thương phản ứng nhân với `ELEMENT_CONFIG.reactionScale` = 0,5 (1 là đúng Genshin) vì máu quái chưa cân lại.
- Số phiên bản trong game: Alpha v1.1.

## Alpha v1.1 (2027-01-02) — Vòng 5: leo qua mép vách

Test: `CHI="Leo vách" npm test`. Tốc độ leo, thể lực, save và vị trí vách giữ nguyên.

### Fixed

- Leo gần tới đỉnh vách thì hay bị rớt xuống. Cú nhún qua mép trước đây cố định 5 m/s, cao nhất 0,33 m, trong khi mép còn cách chân
  tới 0,35 m, nên lên được hay không tùy nhịp khung hình (máy càng mượt càng rớt). Giờ cú nhún tính theo khoảng còn thiếu và
  giữ đà tiến vào cho tới khi đứng hẳn trong mép (`findLedge`, `startLedge`, `updateLedge` trong `02`).
- Bấm Nhảy hoặc Đánh dồn dập lúc trèo qua mép không còn bung cánh diều hay đâm thẳng xuống chân vách.

## Alpha v1.1 (2027-01-02) — Vòng 4: đồ họa thế giới

Test: `CHI="Thế giới|Độ nặng" npm test`. Chỉ đổi hình: vị trí vật nhặt, chướng ngại, vách leo, vùng bơi giữ nguyên.

### Added

- `scripts/game/20-world-look.js` (nạp sau `19`, trước `combat.js`): trời, biển mây, cỏ lay theo gió và rạp quanh chân, cây có tán
  lá, nước hồ có sóng và bọt bờ, bờ cát, đường mòn, đảo đá ở chân trời, hạt bụi nắng.
- Rìa khu trại là vách đá đổ xuống biển mây, cùng kiểu với Vọng Phong.
- Cây và bụi nằm giữa máy quay và nhân vật tự thưa đi.

### Improved

- Bóng nắng đi theo người chơi nên nét hơn, và Vọng Phong lần đầu có bóng.
- Tháp Canh Cổ, bia đá, đèn lồng, bảng nhiệm vụ, hàng rào, biển chỉ đường, rương, vật nhặt được và năm đảo Vọng Phong dựng lại.
- Mây ở màn mở đầu và trong game dùng chung một cách vẽ.
- HUD: nền joystick, ô nhiệm vụ và tên vùng đậm hơn để đọc được trên nền trời và cát sáng.
- Vật nhặt được có hình đúng tên (nấm, quả mọng, táo, hoa) và đốm sáng bốn cánh thay cho viên ngọc xanh.
- Lệnh vẽ ở trại 1103 còn khoảng 390, ở Hồ Gương 2591 còn khoảng 570. Số tam giác ở các khu không vượt 150 nghìn (bản cũ có chỗ 202 nghìn).

## Alpha v1.1 (2027-01-02) — Vòng 3: màn mở đầu Cổng Gió

Test: `CHI="Mở đầu|Người chơi mới" npm test`.

### Added

- `scripts/opening-scene.js`: cảnh 3D của màn tiêu đề (đường đá nổi, Cổng Gió, cột đá lơ lửng, diều, biển mây), dựng hoàn toàn bằng
  mã. Trời theo giờ trên máy: bình minh, ban ngày, hoàng hôn, đêm. Khoảng 370 lệnh vẽ, bằng một phần ba lúc chơi.
- Chạm một lần: máy quay bay dọc con đường, cổng mở, ánh sáng tràn ra rồi vào game. Chạm thêm khi đang bay thì bay nhanh hơn.
- Nhạc nền và tiếng cổng mở tổng hợp bằng Web Audio. Có file `assets/opening/title/background.mp3` thì vẫn dùng file đó.
- Nút toàn màn hình và bảng Có gì mới với nội dung thật.

### Improved

- `scripts/opening.js` viết lại (1161 dòng còn khoảng 200), hình thức chuyển sang `style/mo-dau.css`, bỏ khoảng 550 dòng CSS cũ.
- Từ lúc chạm tới lúc vào game: trước phải chạm hai lần và chờ tối thiểu khoảng 23 giây, nay một lần chạm và khoảng 7 giây.
- Thanh tải giả thay bằng bảy biểu tượng nguyên tố sáng theo tiến độ nạp thật. Mẹo viết lại bằng tiếng Việt, đúng với game này.
- Ô nhập tên: để trống thì lấy tên Traveler, trên điện thoại không tự bật bàn phím.

### Fixed

- Xoay màn hình khi còn ở màn tiêu đề không còn báo lỗi `camera is not defined`.
- Máy tính: thoát về màn hình chính không còn bị khóa chuột. Điều khiển chỉ mở khi màn nạp bắt đầu mờ đi.
- KI-303: hết dữ liệu giả ở màn tiêu đề (ping, server, tài khoản, sự kiện 4.8). KI-330: không còn 5 canvas đổi cỡ trong lúc chơi.

### Removed

- Màn logo, màn cửa hai bước, nút Đăng xuất, thẻ "Entering Game", và đường phát 5 video mở đầu (các file này không có trong kho).

## Alpha v1.1 (2027-01-02) — Vòng 2: giao diện gọn

Test: `CHI="HUD|Bố cục|Hội thoại|Các trang|Trang Nhân vật|Paimon" npm test`.

### Added

- `style/giao-dien.css` (nạp sau `style.css`) và `scripts/giao-dien.js` (nạp sau `ui.js`): toàn bộ lớp giao diện mới. Phông
  Philosopher (giấy phép OFL, có tiếng Việt) để sẵn trong `style/fonts/`.
- Trang Nhân vật toàn màn hình: xem được cả 6 nhân vật kể cả người ngoài đội, mô hình 3D xoay được bằng tay, thẻ Thuộc tính /
  Kỹ năng / Vũ khí. Vẽ trên canvas chính lúc game dừng, không mở thêm ngữ cảnh WebGL.
- Chân dung nhân vật chụp từ chính mô hình trong game (`getCharacterPortrait`), dùng ở đội hình, menu, trang Đội hình (KI-118).
- Nút Nhiệm vụ ở góc phải trên; nút bật / tắt toàn màn hình trong Paimon Menu.

### Improved

- Lúc chơi: giữa màn hình để trống. Nhiệm vụ còn hai dòng chữ không khung, đội hình sang cột bên phải, thanh máu mảnh ở đáy,
  cụm nút gọn lại quanh nút Đánh. Không chạm vài giây thì nút mờ bớt.
- Hội thoại: lời thoại nằm giữa đáy, lựa chọn bên phải, HUD tự ẩn.
- Menu và các trang tràn màn hình, chữ tiếng Việt. Thẻ hồ sơ hiện số liệu thật (trước đây là số viết sẵn).
- Trang Đội hình trên điện thoại nằm ngang: 4 ô và hàng nhân vật đầu nằm gọn trong một màn.
- Tên vùng mới khám phá hiện giữa màn hình, không xếp chung với thông báo nhặt đồ. Thông báo nhặt đồ tối đa 4 dòng.
- Máy tính: nút Burst nằm cạnh nút Skill (trước ở góc trái dưới).

### Fixed

- KI-341: lời nhắc không còn chữ "Nhấn F để" trên điện thoại. KI-302 đóng: trang Nhân vật đọc dữ liệu thật của mọi nhân vật.
- Bấm Esc hai lần nhanh không còn làm menu biến mất trong khi game vẫn dừng. Chạm đúp "Quay lại game" không mở lại menu.

### Removed

- Trang Kỹ năng cũ (hai mục tiếng Anh viết sẵn, chỉ nói về nhân vật đầu). Mục Kỹ năng nay mở thẻ Kỹ năng ở trang Nhân vật.
- Các ô và nút khóa trong menu (chưa làm gì, kể cả thư và chụp ảnh ở dải trái) gom thành dòng "Sắp có".

## Alpha v1.1 (2027-01-02) — Vòng 1: vùng đất Vọng Phong

Test: các mục "Vọng Phong" trong `kiem-tra/chay.mjs` (`CHI="Vọng" npm test`).

### Added

- **Vọng Phong** (`scripts/game/19-sky-isles.js`): 5 đảo bay phía sau Tháp Canh Cổ (Bến Diều, Mạch Nước, Lò Gốm, Cột Sét,
  Đài Vọng Phong). Tới bằng cột gió: mở cánh lượn trong cột thì được nâng lên.
- Ba đèn gió chỉ cháy bằng đúng nguyên tố: Thủy; Hỏa (3 lò phải cùng cháy trong 15 giây); Lôi (trên đỉnh cột đá phải leo).
  Thắp đủ thì cột gió lớn cao thêm, lên được Đài Vọng Phong.
- Nhiệm vụ chính thứ hai "Gió Gọi Cánh Diều" (4 bước), NPC Thợ diều Mộc Diên, trận "Kẻ Chiếm Đài Gió" (4 quái), 4 rương,
  8 Vụn Gió.
- Rơi khỏi đảo được gió đưa về, không mất máu. Gục trên đảo thì hồi sinh ở Bến Diều. Quái văng khỏi đảo tính là hạ.

### Improved

- `StoryQuest` chạy được nhiều nhiệm vụ: loại mục tiêu `activate`, nhiệm vụ nối tiếp (`after`), dấu !/? riêng cho từng NPC.
- Trong cột gió, mở cánh lượn được ngay khi rời đất (phím và cảm ứng). Ngoài cột gió giữ nguyên ngưỡng cũ.
- Arin nhắc tới cột gió sau tháp khi đã xong nhiệm vụ đầu.

### Save

- Không đổi cấu trúc: tiến trình nằm trong `world.activated` / `world.opened` / `story` sẵn có. Chỉ nới khoảng z hợp lệ của vị trí
  người chơi tới -145.

## Chưa phát hành — M7 Performance, bước P0 (đo)

### Added

- **Bảng đo hiệu năng `?perf=1`** (`scripts/perf-hud.js`): FPS, thời gian khung + tóm tắt 10 s (p95, max, số
  khung trên 33 / 50 ms), ms CPU của logic và `renderer.render()` (không gồm thời gian GPU), draw call pass chính + pass bóng
  (r128 không tính pass bóng vào `renderer.info`, nên đếm riêng), tam giác, geometry / texture / shader, quái sống, VFX
  (các danh sách VFX dùng chung), pixel ratio / độ phân giải canvas, heap (chỉ Chrome). Chạy trong chính vòng `animate()`
  (không thêm vòng lặp), cập nhật chữ 2 lần/giây, không nhận chạm/chuột. Không có `?perf=1`: không tạo DOM, không cài
  hook. Chưa có tối ưu nào (P1+ chờ số đo trên máy thật). Test: `tools/tests/m7/perf-hud.js`.

## Alpha v1.0 — 2026-09-30

Bản chốt Alpha (milestone M7 Mobile Optimization + M8 Alpha RC1 + M9 Finalization) dựng trên các milestone trước:
Pre-Alpha v0.9 → M0.1 Loop Integrity → nhân vật #3/#4/#5/#6 → Party → M1 Stabilization → M2/M3 Enemy & Encounter →
M4–M6 World, Save v2, Quest. Phiên bản: file `VERSION`.

### Added

- **Vòng chơi Alpha hoàn chỉnh**: Opening/Title → thế giới → nhận nhiệm vụ chính "Ngọn Lửa Tháp Canh" (4 bước: tới Tháp
  Canh Cổ → đọc bia đá → hạ quái ở Bãi Đá Thử Thách → báo cáo) → thưởng 1 lần → lưu → tải lại → chơi tiếp (M4–M6).
- **6 nhân vật chơi được**: #1 Traveler (kiếm, Hydro), #2 Archer Test (cung, Aim Mode, Decoy), #3 Polearm Test (Thunder
  State), #4 Windstep (kéo Anemo, field Burst), #5 Ironwake (trọng kiếm, Counter Stance), #6 Veyla (pháp khí, Violet Arc
  giữ/chạm, Lightning Rose).
- **Party 4 người**: đổi nhân vật (phím 1–4 / chạm), HUD Party mobile + PC, Paimon Menu › Party, bench giữ nguyên tiến trình.
- **Khung quái M2**: 3 kiểu quái (cận chiến, tầm xa có đạn né được, hạng nặng), đường đòn quái → người chơi dùng chung
  (kể cả Counter #5). **Encounter M3**: cột sáng, 3 quái, thắng/thua/thử lại, thưởng lần đầu lưu save.
- **Vùng Alpha M4**: Trinh sát Arin, đèn lồng dẫn đường, Tháp Canh Cổ leo được, bia đá, rương thế giới, 5 vùng khám phá,
  biên khu vực chơi.
- **Save v2 (M5)**: schema v2 trên cùng ô lưu, tự nâng cấp save v1 (giữ bản gốc), kiểm tra từng phần dữ liệu, không ghi đè
  save của phiên bản mới hơn, báo lỗi ghi thật, không ghi lặp.
- **Nhiệm vụ M6**: tracker, dấu 3D, dấu !/? trên NPC, trang Nhiệm Vụ trong Paimon Menu.
- **M7**: hỗ trợ tai thỏ / camera đục lỗ (`viewport-fit=cover` + vùng an toàn cho HUD, menu, hội thoại, màn hình tiêu đề);
  cột đổi nhân vật co theo chiều cao màn hình; chọn bộ điều khiển theo con trỏ chính (laptop cảm ứng dùng chuột + phím).
- **M8/M9**: `README.md` (cách chạy, danh sách asset không có trong repo), `VERSION`, `CHANGELOG.md`, `ALPHA_BASELINE.md`;
  công cụ debug eruda chỉ nạp khi mở với `?debug=1`.
- **Bộ test** `tools/tests/` (Playwright, 42 file / 46 lượt chạy trong `run-all.js`): combat từng nhân vật, năng lượng, party, menu, lỗi M1, quái/encounter,
  thế giới/save/nhiệm vụ, và mới ở M7–M8: `m7/` (input cảm ứng thật nhiều ngón, bố cục 11 cỡ màn hình + giả lập tai thỏ,
  vòng đời tài nguyên, chi phí mỗi khung hình), `m8/` (hành trình RC1 từ trạng thái sạch trên điện thoại + PC, save từ
  bản cũ, gián đoạn, kiểm tra build).

### Improved

- **Input cảm ứng (M7)**: đổi nhân vật được cả khi ngón khác đang giữ joystick / nút (KI-316); mỗi nút Attack/Skill chỉ
  nhận 1 ngón (KI-334); ngón "treo" (mất sự kiện kết thúc) tự được nhả ở lần chạm kế tiếp (KI-335); chạm trong lúc hội
  thoại không mở joystick/camera (KI-336).
- **Bố cục HUD điện thoại (M7)**: không còn điều khiển chồng nhau ở mọi cỡ đã đo (568×320 → 915×412, màn dọc 390×844,
  máy tính bảng); vùng chạm Túi đồ / Nhân vật / Đi bộ ≥ 44 px (giữ nguyên kích thước nhìn thấy); chữ nút Burst 7 → 9/8 px;
  thanh HP không bị nút che số; nút Thoát trong Paimon Menu không còn bị ép mất ở màn thấp; trang không còn cuộn được.
- **Hiệu năng mỗi khung hình (M7, đo được)**: HUD chỉ ghi DOM khi giá trị đổi — lúc đứng yên 20 → 0 lần ghi DOM/khung,
  layout 1 → 0/khung, không còn ~10 text node rác/khung; ~20 hiệu ứng CSS trong Paimon Menu đang đóng được tạm dừng.
- **Vòng đời tài nguyên (M7)**: video Opening dừng khi vào gameplay (video nền Title lặp vô hạn từng chạy ngầm).
- Thế giới M4: mặt đất hiển thị khớp va chạm (KI-122), Slime camp không đi lang thang (KI-125).

### Fixed

- **M7–M9**:
  - KI-315 — vùng joystick / nút Đi bộ che 1/3 phải slot đổi nhân vật 2–4 trên mọi cỡ điện thoại ngang; slot 4 ra
    ngoài màn hình ở màn cao ≤ 328 px.
  - KI-316 — chạm slot đổi nhân vật không có tác dụng khi ngón khác đang giữ joystick (trình duyệt không sinh `click`).
  - KI-340 — PC: bấm chuột "Xác nhận" tên rồi nhấn Enter ở màn Start làm lớp Start hiện lại và mỗi lần Enter chạy lại Door
    Intro (kẹt vòng lặp nếu chỉ dùng bàn phím).
  - KI-111 / BUG-16 — đổi nhân vật khi #2 đang ngắm bắn mũi tên cho nhân vật mới → nay huỷ ngắm (thiết kế M1).
  - KI-117 / BUG-17 — `touchcancel` làm phóng Violet Arc (#6), chém Counter (#5), bắn Aim (#1) → nay là huỷ.
  - KI-317 — giữ Attack rồi mở hội thoại: đóng hội thoại xong Charged Attack tự bắn.
  - KI-318 — giữ W lúc nhân vật gục: hồi sinh xong tự chạy (phím thả trên màn hình tử vong bị bỏ qua).
  - KI-319 — `requestPointerLock()` trả về undefined (Firefox, Safari cũ) làm lỗi TypeError, đóng menu không hiện lại nút.
  - KI-301 — laptop màn cảm ứng bị dùng HUD điện thoại, không đánh được bằng chuột.
  - KI-307 — không có vùng an toàn tai thỏ / thanh home.
  - KI-309 — vùng chạm nhỏ; KI-310 — eruda luôn nạp + markup thừa sau `</html>`; KI-313 — thông báo phần thưởng đè cột
    nhân vật / joystick (điện thoại).
  - KI-320 — video nền Title tiếp tục phát sau khi vào gameplay.
  - KI-321 (TD-22) — HUD ghi lại DOM mỗi khung hình; KI-322 — hiệu ứng CSS của menu đang đóng chạy mỗi khung hình.
  - KI-323 — nút Hồi sinh vô hình (màn hình gục đang ẩn) vẫn nhận chạm ở giữa-dưới màn hình.
  - KI-324 — nút Thoát của Paimon Menu bị ép còn 0 px ở màn cao ≤ 340 px.
  - KI-306 — danh sách nhạc có 1 file không tồn tại mỗi thư mục (~10 % lần chọn bài là im lặng + 404).
  - KI-325 — mỗi ván mới in cảnh báo "đội hình đã lưu có mục không hợp lệ" dù không có lỗi.
  - KI-326 — `preventDefault()` trên `touchcancel` sinh lỗi console trên Chrome.
  - KI-334 — 2 ngón trên nút Attack: ngón nhấc trước kết thúc lượt giữ của ngón kia; KI-335 — ngón mất sự kiện kết thúc
    giữ joystick mãi (nhân vật tự chạy) và id ngón treo sau khi mở menu; KI-336 — chạm vùng 3D lúc hội thoại mở vẫn bật
    joystick / camera.
  - KI-303 (phần phiên bản) — màn hình tiêu đề hiện "Ver. 4.8_LIVE" giả → "Alpha v1.0".
  - KI-333 — favicon khai báo sai kiểu MIME (`type="png"`).
- **M4–M6**: KI-122, KI-125, KI-205 (biên map), KI-308 (tracker chồng HUD), KI-007 mở rộng (không ghi đè save mới hơn), TD-09.
- **M1**: BUG-01 (tên người chơi), BUG-02 (dt nhảy sau khi đổi tab), BUG-03 (mesh Burst #2 tồn đọng), BUG-04 (Slime bẹp
  mãi), BUG-05 (Water Bubble không kéo), BUG-07 (render khi pause/title), BUG-08 (input kẹt khi mất focus / mở menu),
  BUG-11, BUG-12 (rò tài nguyên Slime), BUG-14.
- **M0.1 / Burst / Party**: KI-001 (mất level nhân vật active), KI-002 (Quest Board kẹt vĩnh viễn), KI-003, KI-004 (mở
  rương 2 lần), KI-005, KI-006, KI-007, KI-008, KI-009 (Burst khoá chéo), KI-010, KI-011.

### Known Issues

Không còn lỗi P0 (chặn) hay P1 (nghiêm trọng) đã biết. Còn các lỗi P2/P3 — danh sách đầy đủ (mức, khu vực, cách tái hiện,
có chặn Alpha không, milestone gợi ý) ở `ALPHA_KNOWN_ISSUES.md`. Nổi bật:

- Chưa thử trên điện thoại thật; hiệu năng GPU trên điện thoại chưa đo (mọi số đo từ Chromium headless + SwiftShader).
- Thư mục `assets/` không nằm trong repository (game có dự phòng khi thiếu).
- Tailwind dùng Play CDN (biên dịch CSS trong trình duyệt lúc chạy) — không dành cho production (KI-327).
- Nhân vật active gục là thua dù đội còn người (KI-106); vật phẩm nhặt tự nhiên không được lưu (KI-201); màn Character
  đọc dữ liệu tĩnh (KI-302); còn dữ liệu giả trong menu / title (KI-303).
- Cân bằng chưa playtest (KI-126): Burst cần ~50–70 s giao chiến để đầy, dài hơn trận Thử Thách (~35–40 s) — người chơi
  mới thường xong vòng Alpha mà chưa dùng Burst nếu không đánh ở chỗ khác trước.

### Deferred

Không thuộc Alpha v1.0 (xem `ALPHA_ROADMAP.md` mục "Phạm vi Alpha v1.0 đã chốt"): Wish/gacha, vùng đất / nhiệm vụ / quái /
nhân vật mới, progression mở rộng (vũ khí, thánh di vật, đột phá), inventory tiêu hao/chế tạo, party wipe tự đổi người,
bảng phản ứng nguyên tố đầy đủ, encounter nhiều wave, chuyển Slime sang khung quái M2, CSS Tailwind build sẵn cho
production, tối ưu render theo đo đạc trên máy thật (bóng đổ / pixel ratio / instancing / pool projectile), Restart,
loading thật.
