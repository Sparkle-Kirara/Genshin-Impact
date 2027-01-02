            // Vòng 4: cỏ, trời, nắng, chất liệu mặt đất nằm ở 20-world-look.js (window.WorldLook). Ở đây chỉ gọi.
            function createGrassBlades() { WorldLook.meadow(scene); }

            function initThree() {
                scene = new THREE.Scene();
                WorldLook.atmosphere(scene);      // trời, sương, nắng (bóng đi theo người chơi), mây

                camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

                renderer = new THREE.WebGLRenderer({ antialias: true });
                renderer.setSize(window.innerWidth, window.innerHeight);
                renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
                renderer.shadowMap.enabled = true;
                renderer.shadowMap.type = THREE.PCFSoftShadowMap;
                container.appendChild(renderer.domElement);

                const groundSize = 100;
                // Sử dụng Segment cao (120x120) để thể hiện đường cong mượt mà của lòng hồ
                const groundGeo = new THREE.PlaneGeometry(groundSize, groundSize, 120, 120);
                
                // Thay đổi cao độ các Vertex của Plane để khớp với hàm getTerrainHeight
                const posAttr = groundGeo.attributes.position;
                for (let i = 0; i < posAttr.count; i++) {
                    const vx = posAttr.getX(i);
                    const vy = posAttr.getY(i);
                    // Sau khi Plane được xoay -90 độ quanh trục X, local X giữ nguyên, còn local Y trở thành world Z
                    // với DẤU NGƯỢC (xoay -90° quanh X: y_local -> z_world = -y_local). Alpha M4 (KI-122): trước đây
                    // gọi getTerrainHeight(vx, vy) -> mặt đất NHÌN THẤY là mặt đất va chạm lật theo trục Z (đồi, lòng hồ,
                    // đường mòn hiện ở vị trí đối xứng; người/quái/đồ vật trông lún hoặc lơ lửng). Lấy đúng z thế giới.
                    const height = getTerrainHeight(vx, -vy);
                    posAttr.setZ(i, height); // Z chính là cao độ (elevation) trước khi xoay Plane
                }
                groundGeo.computeVertexNormals();

                // Màu cỏ, đường mòn, cát ven hồ: WorldLook tô theo toạ độ thế giới.
                groundMat = WorldLook.ground(groundGeo);
                const ground = WorldLook.groundTiles(groundGeo, groundMat, 5);
                ground.rotation.x = -Math.PI / 2;
                scene.add(ground);

                createGrassBlades();
                WorldLook.cliffs(scene); WorldLook.farIsles(scene);

                // ============================================================
                // PARTY SYSTEM (Pre-Alpha v0.8.5) — dựng mesh cho TỪNG Character trong Party
                // ============================================================
                // Alpha v1.0 — Character Foundation: buildCharacterMesh() viết lại HOÀN TOÀN theo
                // visual style CHÍNH THỨC của game — hình học tối giản kiểu Slime mở rộng, KHÔNG mô
                // phỏng humanoid model: 1 sphere Core (đầu), 2 sphere LeftHand/RightHand, KHÔNG
                // torso, KHÔNG chân, lơ lửng trên mặt đất. Weapon là CON của RightHand (không phải
                // con ngang hàng playerGroup như bố cục cylinder cũ trước Alpha v1.0).
                //
                // Hierarchy mới:
                //   playerGroup (root — KHÔNG đổi tên biến trả về "group", tránh phải sửa
                //                initParty()/switchToCharacter() ngoài phạm vi cần thiết)
                //   └── tiltRoot (Group MỚI — chịu trách nhiệm procedural tilt/lean hiện có; TRƯỚC
                //       Alpha v1.0, 21 chỗ trong 08-physics-combat-camera-loop.js/combat.js tilt
                //       trực tiếp player.mesh.children[0]/[1] THEO INDEX — đã sửa toàn bộ sang ghi
                //       player.tiltRoot.rotation.* thay vì children[index], xem ghi chú ở các file đó)
                //       ├── core (Sphere)
                //       ├── leftHand (Sphere)
                //       └── rightHand (Sphere)
                //           └── weapon (sword — con của rightHand, transform tương đối theo
                //               visualConfig.weaponGrip, KHÔNG còn transform tuyệt đối theo playerGroup)
                //
                // visor (khối mặt nhỏ) đã BỊ XÓA — không thuộc thiết kế Core/Hand/Hand mới (quyết
                // định đã xác nhận, không phải sơ suất).
                //
                // Nhận `visualConfig` (object đầy đủ từ CHARACTER_ROSTER, xem 10-character-roster.js)
                // thay vì tham số `bodyColor` đơn lẻ như trước — đọc toàn bộ cấu hình hình học
                // (coreColor/handColor/coreRadius/handRadius/floatingHeight/vị trí từng bộ phận/
                // weaponGrip) thay vì chỉ màu, đúng tinh thần data-driven: KHÔNG hard-code kích
                // thước/vị trí một Character cụ thể vào hàm dựng mesh dùng chung cho MỌI Character.
                //
                // Trả về { group, tiltRoot, core, leftHand, rightHand, sword, slashWave, gliderGroup }
                // — thêm tiltRoot/core/leftHand/rightHand so với trước, GIỮ NGUYÊN các field cũ
                // (group/sword/slashWave/gliderGroup) để không phá initParty()/switchToCharacter()
                // ngoài phạm vi cần thiết. switchToCharacter() dùng để cập nhật lại toàn bộ con trỏ
                // player.* mỗi khi đổi Character đang điều khiển.
                // ============================================================
                // Weapon Visual System (data-driven) — buildWeaponMesh(weaponType)
                // ============================================================
                // Tách phần tạo GEOMETRY/MATERIAL của weapon ra khỏi buildCharacterMesh() — trước
                // đây swordGeo/swordMat/sword được hard-code THẲNG trong buildCharacterMesh(), mọi
                // Character (kể cả archer_test/weaponType:'bow') đều nhận CÙNG 1 hình dạng kiếm.
                //
                // Trách nhiệm: buildWeaponMesh() CHỈ trả về 1 THREE.Mesh đã có geometry+material
                // đúng loại vũ khí, position/rotation LOCAL mặc định (0,0,0) — buildCharacterMesh()
                // vẫn là nơi DUY NHẤT gán weaponGrip.position/rotation (đọc từ visualConfig) và
                // rightHand.add(weapon), giữ đúng phân chia "geometry ở đây, attachment ở kia" để
                // weaponGrip tiếp tục hoạt động giống hệt cho MỌI loại vũ khí — không cần biết bên
                // trong buildWeaponMesh() dựng hình gì.
                //
                // weaponType không nhận diện được (typo/chưa implement) -> fallback về 'sword', AN
                // TOÀN NGƯỢC 100% cho mọi character hiện có (VD traveler_hydro
                // không khai báo weaponType trong roster -> undefined -> rơi vào default -> Sword y
                // hệt trước khi có hệ thống này).
                //
                // Mở rộng sau này (polearm/claymore/catalyst/...): chỉ cần thêm 1 case mới trong
                // switch bên dưới, KHÔNG đụng buildCharacterMesh() hay bất kỳ chỗ gọi nào khác.
                function buildWeaponMesh(weaponType) {
                    switch (weaponType) {
                        case 'bow':
                            return buildBowVisual();
                        case 'polearm':
                            return buildPolearmVisual();
                        case 'claymore':
                            return buildClaymoreVisual();
                        case 'catalyst':
                            return buildCatalystVisual();
                        case 'sword':
                        default:
                            return buildSwordVisual();
                    }
                }
                window.buildWeaponMesh = buildWeaponMesh;

                // Character #5 — Trọng kiếm (placeholder procedural, KHÔNG dùng asset ngoài). Cùng quy ước với
                // kiếm: gốc cục bộ tại CHUÔI, lưỡi chạy theo +Z (weaponGrip của nhân vật neo vào điểm này).
                // Lưỡi rộng/dày/dài hơn kiếm đơn (~2.05 đơn vị) + chắn tay ngang + chuôi, để nhìn ra "nặng".
                function buildClaymoreVisual() {
                    const g = new THREE.Group();
                    const steel = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.55, metalness: 0.35 });
                    const dark = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.9, metalness: 0.1 });
                    const bladeGeo = new THREE.BoxGeometry(0.34, 0.08, 1.75, 1, 1, 4);
                    const pos = bladeGeo.attributes.position;
                    for (let i = 0; i < pos.count; i++) {           // mũi vát nhọn ở đầu lưỡi
                        const z = pos.getZ(i);
                        if (z > 0.6) pos.setX(i, pos.getX(i) * (1 - (z - 0.6) * 0.8));
                    }
                    bladeGeo.translate(0, 0, 0.30 + 0.875);          // lưỡi bắt đầu sau chắn tay
                    bladeGeo.computeVertexNormals();
                    const blade = new THREE.Mesh(bladeGeo, steel);
                    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.12), dark);
                    guard.position.set(0, 0, 0.26);
                    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.36), dark);
                    grip.position.set(0, 0, 0.02);
                    [blade, guard, grip].forEach(m => { m.castShadow = true; g.add(m); });
                    g.userData.tip = blade;
                    g.userData.tipLocal = { x: 0, y: 0, z: 1.95 };  // vệt vũ khí theo mũi trọng kiếm
                    return g;
                }

                // Character #6 — Pháp khí (placeholder procedural): cuốn sách nhỏ + quả cầu sáng lơ lửng phía trên.
                // Quả cầu là "mũi" để vẽ vệt/điểm phóng. emissive gốc lưu ở userData.baseEmissive để
                // setWeaponEmissive(0) (file 08) trả về đúng ánh sáng gốc thay vì tắt hẳn.
                function buildCatalystVisual() {
                    const g = new THREE.Group();
                    const cover = new THREE.MeshStandardMaterial({ color: 0x6b2150, roughness: 0.8, metalness: 0.05 });
                    const pages = new THREE.MeshStandardMaterial({ color: 0xf5f0e6, roughness: 1.0, metalness: 0.0 });
                    const book = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.44), cover);
                    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.06, 0.40), pages);
                    paper.position.set(0.02, 0, 0);
                    const orbMat = new THREE.MeshStandardMaterial({ color: 0xfbcfe8, emissive: 0xf472b6, emissiveIntensity: 1.2, roughness: 0.3 });
                    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), orbMat);
                    orb.position.set(0, 0.26, 0.05);
                    orb.userData.baseEmissive = 0xf472b6;
                    orb.userData.isWeaponTip = true;
                    [book, paper, orb].forEach(m => { m.castShadow = true; g.add(m); });
                    g.userData.tip = orb;
                    g.userData.tipLocal = { x: 0, y: 0, z: 0 };
                    return g;
                }

                // buildSwordVisual(): NGUYÊN VẸN 100% geometry/material/translate-offset đã có trong
                // buildCharacterMesh() trước đây — chỉ DI CHUYỂN vị trí code, KHÔNG đổi 1 con số nào
                // (kể cả swordGeo.translate(0,0,0.725) bù trừ gốc tọa độ tại chuôi kiếm, xem chú thích
                // gốc bên trong hàm). Sword visual/behavior của Character #1 GIỮ NGUYÊN tuyệt đối.
                function buildSwordVisual() {
                    const swordGeo = new THREE.BoxGeometry(0.16, 0.04, 1.45, 1, 1, 6);
                    const posAttrSword = swordGeo.attributes.position;
                    for (let i = 0; i < posAttrSword.count; i++) {
                        const z = posAttrSword.getZ(i);
                        let wScale = 1.0;
                        if (z > 0.4) wScale = 1.0 - (z - 0.4) * 0.75;
                        const curveX = z * z * 0.08;
                        posAttrSword.setX(i, posAttrSword.getX(i) * wScale - curveX);
                    }
                    // Alpha v1.0 — Character Foundation: BoxGeometry mặc định có TÂM tại gốc
                    // (0,0,0), tức trước dòng translate() này, xoay/di chuyển sword.rotation/
                    // sword.position sẽ xoay quanh ĐIỂM GIỮA lưỡi kiếm — không thuận tiện cho
                    // animation Attack (vung kiếm cần xoay quanh CHUÔI, nơi tay cầm). Dịch toàn bộ
                    // geometry +0.725 theo Z (= nửa chiều dài 1.45) để đầu CHUÔI (z=-0.725 trước khi
                    // dịch, xác định bằng công thức wScale ở trên: z<=0.4 giữ nguyên bản rộng =
                    // chuôi, z>0.4 thu hẹp dần = mũi) trở thành gốc tọa độ cục bộ (0,0,0) của Mesh.
                    //
                    // QUAN TRỌNG — HỆ QUẢ VỀ VỊ TRÍ HIỂN THỊ (khác với suy nghĩ ban đầu): translate()
                    // đổi Ý NGHĨA của gốc cục bộ (0,0,0) — trước đây đại diện cho TÂM lưỡi kiếm, giờ
                    // đại diện cho CHUÔI kiếm. Vì weaponGrip.position/rotation neo vào ĐÚNG điểm gốc
                    // cục bộ này, toàn bộ hình dạng lưỡi kiếm sẽ HIỂN THỊ LỆCH ĐI khoảng nửa chiều dài
                    // kiếm (~0.725 đơn vị theo hướng lưỡi) so với trước, NẾU weaponGrip.position giữ
                    // nguyên giá trị cũ (vốn được tinh chỉnh cho trường hợp gốc ở giữa kiếm). Cần vào
                    // 10-character-roster.js chỉnh lại weaponGrip.position cho từng nhân vật để bù trừ
                    // độ lệch này, đưa lưỡi kiếm về đúng vị trí hiển thị mong muốn trên màn hình.
                    swordGeo.translate(0, 0, 0.725);
                    swordGeo.computeVertexNormals();

                    const swordMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 1.0, metalness: 0.0 });
                    const swordMesh = new THREE.Mesh(swordGeo, swordMat);
                    // Task 3 (Combat VFX): điểm mũi kiếm (toạ độ cục bộ, geometry đã dịch gốc về chuôi,
                    // lưỡi dài 1.45) — updateCharacterCombatVisuals() đọc để vẽ vệt kiếm. Không đổi hình.
                    swordMesh.userData.tip = swordMesh;
                    swordMesh.userData.tipLocal = { x: 0, y: 0, z: 1.35 };
                    return swordMesh;
                }

                // buildBowVisual(): weapon visual MỚI cho weaponType:'bow' — placeholder đơn giản,
                // KHÔNG cần đẹp/phức tạp (yêu cầu đã xác nhận), chỉ cần NHÌN RÕ LÀ 1 CÂY CUNG. Dùng
                // Group (không phải 1 Mesh đơn) vì cung gồm 2 phần hình học khác nhau (thân cong +
                // dây thẳng) — buildCharacterMesh() gắn NGUYÊN group này vào rightHand qua weaponGrip
                // giống hệt cách gắn 1 Mesh đơn (THREE.Group cũng có position/rotation, tương thích
                // 100% với rightHand.add(weapon) + weaponGrip.position/rotation.set() hiện có).
                //
                // Gốc cục bộ (0,0,0) của group đặt tại ĐIỂM GIỮA thân cung (tay cầm) — cùng TRIẾT LÝ
                // với sword (gốc tại điểm cầm nắm, không phải điểm giữa hình học tổng thể) để
                // weaponGrip.position/rotation của archer_test (10-character-roster.js) căn chỉnh tự
                // nhiên, không cần bù trừ offset lệch phức tạp như sword.
                function buildBowVisual() {
                    const bowGroup = new THREE.Group();
                    const bowMat = new THREE.MeshStandardMaterial({ color: 0x7c4a1e, roughness: 0.9, metalness: 0.05 });

                    // Thân cung: nửa vòng TorusGeometry (arc = PI) làm đường cong đơn giản, dựng đứng
                    // (xoay quanh trục Z 90°) rồi xoay quanh Y 90° để mặt cong hướng về phía trước —
                    // đủ để nhận ra hình dạng cây cung mà không cần geometry tùy biến phức tạp.
                    const limbRadius = 0.55;
                    const limbGeo = new THREE.TorusGeometry(limbRadius, 0.025, 6, 16, Math.PI);
                    const limbMesh = new THREE.Mesh(limbGeo, bowMat);
                    // TorusGeometry mặc định vẽ arc quanh mặt phẳng XY, bắt đầu tại góc 0 (trục +X) —
                    // xoay Z +90° để 2 đầu cung (2 điểm mút của nửa vòng tròn) nằm dọc trục Y (đầu
                    // trên/đầu dưới cây cung, đúng hướng cầm tự nhiên), sau đó xoay Y +90° để mặt
                    // cong của cung hướng ra trước player (dọc trục Z cục bộ) thay vì sang ngang.
                    limbMesh.rotation.z = Math.PI / 2;
                    limbMesh.rotation.y = Math.PI / 2;
                    limbMesh.castShadow = true;
                    bowGroup.add(limbMesh);

                    // Dây cung: 1 đoạn thẳng mảnh nối 2 đầu mút thân cung — với arc = PI xoay như
                    // trên, 2 đầu mút nằm tại (0, ±limbRadius, 0) trong hệ cục bộ của bowGroup (bán
                    // kính TorusGeometry đo từ tâm arc, tâm arc trùng gốc bowGroup vì limbMesh không
                    // dịch position). Dây đặt LÙI về phía sau thân cung 1 khoảng nhỏ (offset Z) để
                    // không xuyên qua/trùng mặt phẳng thân cung, đúng hình dạng cây cung thật.
                    const stringGeo = new THREE.CylinderGeometry(0.008, 0.008, limbRadius * 2, 4);
                    const stringMat = new THREE.MeshBasicMaterial({ color: 0xe5e5e0 });
                    const stringMesh = new THREE.Mesh(stringGeo, stringMat);
                    // CylinderGeometry mặc định dựng đứng dọc trục Y — ĐÚNG hướng cần (nối 2 đầu mút
                    // trên/dưới đã xác định ở trên), không cần xoay thêm, chỉ lùi nhẹ theo Z.
                    stringMesh.position.set(0, 0, -0.05);
                    bowGroup.add(stringMesh);

                    return bowGroup;
                }

                // buildPolearmVisual(): Character #3 (Polearm) Validation — weapon visual MỚI cho
                // weaponType:'polearm', ĐÚNG TINH THẦN buildBowVisual() ở trên (placeholder đơn giản,
                // KHÔNG cần đẹp/phức tạp — spec mục 2 xác nhận "Polearm baseline chỉ cần đơn giản...
                // không cần model 3D phức tạp"). Dùng Group (2 phần hình học: shaft + spearhead, ĐÚNG
                // spec mục 2 "shaft, spearhead/blade") — tương thích 100% với cách buildCharacterMesh()
                // gắn weapon vào rightHand qua weaponGrip.position/rotation (Group cũng có
                // position/rotation, không cần code gắn kết riêng cho Polearm).
                //
                // Gốc cục bộ (0,0,0) của group đặt tại ĐIỂM CẦM (gần giữa shaft, hơi lệch về phía đuôi
                // cán) — ĐÚNG TRIẾT LÝ sword/bow (gốc tại điểm cầm nắm tự nhiên, không phải điểm giữa
                // hình học tổng thể) để weaponGrip.position/rotation của Character #3 test fixture
                // (10-character-roster.js) căn chỉnh tự nhiên, không cần bù trừ offset lệch phức tạp.
                //
                // Kích thước: shaft dài hơn sword (1.45) rõ rệt để phân biệt bằng mắt ngay cả khi đứng
                // yên (spec mục 15, Test 1-2: "Polearm mesh xuất hiện đúng", "không dùng Sword
                // geometry") — polearm thật (Genshin) luôn dài hơn sword đáng kể.
                function buildPolearmVisual() {
                    const polearmGroup = new THREE.Group();
                    const shaftLength = 2.1; // dài hơn sword (1.45) rõ rệt — phân biệt ngay bằng mắt
                    const gripOffset = 0.5;  // điểm cầm cách đuôi cán 0.5 (không cầm ngay chính giữa,
                                              // giống cách cầm giáo/thương thật — phần shaft phía TRƯỚC
                                              // điểm cầm dài hơn phần phía SAU)

                    // Shaft (cán): CylinderGeometry mảnh, dựng dọc trục Z cục bộ (Genshin polearm cầm
                    // theo chiều dọc cơ thể khi idle — xoay -PI/2 quanh X để trục dài CylinderGeometry
                    // mặc định theo Y chuyển sang theo Z).
                    const shaftGeo = new THREE.CylinderGeometry(0.035, 0.035, shaftLength, 8);
                    shaftGeo.rotateX(Math.PI / 2);
                    // Dịch geometry để điểm cầm (gripOffset tính từ đuôi cán) trở thành gốc cục bộ —
                    // ĐÚNG CÁCH sword.translate() đã làm (dòng ~269), chỉ khác trục (Z thay vì cũng Z
                    // nhưng offset khác vì tỉ lệ cán/lưỡi khác nhau).
                    shaftGeo.translate(0, 0, shaftLength / 2 - gripOffset);
                    const shaftMat = new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.85, metalness: 0.05 });
                    const shaftMesh = new THREE.Mesh(shaftGeo, shaftMat);
                    shaftMesh.castShadow = true;
                    polearmGroup.add(shaftMesh);

                    // Spearhead (mũi giáo): ConeGeometry đơn giản gắn tại đầu XA của shaft (đầu đối
                    // diện đuôi cán) — vị trí Z = (shaftLength - gripOffset) tính từ gốc cục bộ vừa dịch
                    // ở trên (đầu shaft, KHÔNG phải điểm cầm).
                    const spearheadLength = 0.35;
                    const spearheadGeo = new THREE.ConeGeometry(0.09, spearheadLength, 6);
                    spearheadGeo.rotateX(Math.PI / 2);
                    const spearheadMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, roughness: 0.4, metalness: 0.7 });
                    const spearheadMesh = new THREE.Mesh(spearheadGeo, spearheadMat);
                    spearheadMesh.position.set(0, 0, (shaftLength - gripOffset) + spearheadLength / 2);
                    spearheadMesh.castShadow = true;
                    // Readability Batch: đánh dấu mũi giáo — buildCharacterMesh() tô màu nguyên tố
                    // (visualConfig.weaponAccentColor) và 09-character-system.js lấy vị trí world của
                    // nó để vẽ vệt đường đâm (attackTrailColor). Không đổi hình dạng/kích thước.
                    spearheadMesh.userData.isWeaponTip = true;
                    polearmGroup.userData.tip = spearheadMesh;
                    polearmGroup.add(spearheadMesh);

                    return polearmGroup;
                }

                function buildCharacterMesh(visualConfig, weaponType) {
                    const playerGroup = new THREE.Group();

                    // tiltRoot: node trung gian RỖNG (không tự có geometry) — mọi procedural tilt/lean
                    // (nghiêng khi bơi/rơi/đi/tấn công...) ghi rotation lên ĐÂY thay vì lên từng mesh
                    // con riêng lẻ, để Core + 2 tay + Weapon nghiêng ĐỒNG BỘ như 1 khối.
                    const tiltRoot = new THREE.Group();
                    tiltRoot.position.set(0, visualConfig.floatingHeight, 0);
                    playerGroup.add(tiltRoot);

                    const coreGeo = new THREE.SphereGeometry(visualConfig.coreRadius, 16, 12);
                    const coreMat = new THREE.MeshStandardMaterial({ color: visualConfig.coreColor, roughness: 1.0, metalness: 0.0 });
                    const core = new THREE.Mesh(coreGeo, coreMat);
                    core.position.set(visualConfig.corePosition.x, visualConfig.corePosition.y, visualConfig.corePosition.z);
                    core.castShadow = true; core.receiveShadow = true;
                    tiltRoot.add(core);

                    const handGeo = new THREE.SphereGeometry(visualConfig.handRadius, 12, 10);
                    const handMat = new THREE.MeshStandardMaterial({ color: visualConfig.handColor, roughness: 1.0, metalness: 0.0 });

                    const leftHand = new THREE.Mesh(handGeo, handMat);
                    leftHand.position.set(visualConfig.leftHandPosition.x, visualConfig.leftHandPosition.y, visualConfig.leftHandPosition.z);
                    leftHand.castShadow = true;
                    tiltRoot.add(leftHand);

                    // rightHand dùng CHUNG handGeo (SphereGeometry không bị ghi transform trực tiếp lên
                    // geometry, an toàn để 2 Mesh share 1 BufferGeometry) nhưng material RIÊNG bản sao —
                    // không bắt buộc trong Alpha v1.0 (leftHand/rightHand luôn cùng màu theo handColor),
                    // dùng chung handMat cũng an toàn; giữ đơn giản, không tự thêm phức tạp ngoài cần thiết.
                    const rightHand = new THREE.Mesh(handGeo, handMat);
                    rightHand.position.set(visualConfig.rightHandPosition.x, visualConfig.rightHandPosition.y, visualConfig.rightHandPosition.z);
                    rightHand.castShadow = true;
                    tiltRoot.add(rightHand);

                    // Weapon Visual System (data-driven): geometry/material giờ đọc qua
                    // buildWeaponMesh(weaponType) thay vì hard-code Sword tại đây — weaponType đến từ
                    // rosterEntry.weaponType (xem 02-collision-and-stats-core.js, initParty()).
                    // weaponType undefined (character chưa khai báo field này, VD traveler_hydro/
                    // nhân vật chưa khai báo weaponType) -> buildWeaponMesh(undefined) -> switch rơi vào default ->
                    // Sword y hệt trước đây. Việc GẮN vào rightHand qua weaponGrip GIỮ NGUYÊN 100%
                    // logic cũ, áp dụng đồng nhất cho MỌI loại vũ khí (Mesh đơn hay Group nhiều phần
                    // như Bow đều có position/rotation, tương thích transform này).
                    const sword = buildWeaponMesh(weaponType);

                    // Readability Batch — nhận diện nguyên tố trên vũ khí (data-driven, optional): nếu
                    // visualConfig.weaponAccentColor có khai báo, mũi vũ khí (userData.isWeaponTip) phát
                    // sáng màu đó. Nhân vật không khai báo field này -> vũ khí giữ nguyên 100%.
                    if (typeof visualConfig.weaponAccentColor === 'number') {
                        sword.traverse(function (o) {
                            if (o.isMesh && o.userData && o.userData.isWeaponTip) {
                                o.material = new THREE.MeshStandardMaterial({
                                    color: visualConfig.weaponAccentColor,
                                    emissive: visualConfig.weaponAccentColor,
                                    emissiveIntensity: 0.55, roughness: 0.35, metalness: 0.4
                                });
                                o.userData.baseEmissive = visualConfig.weaponAccentColor; // setWeaponEmissive(0) trả về màu này (file 08)
                            }
                        });
                    }

                    // weapon là CON của rightHand — transform CỤC BỘ đọc từ visualConfig.weaponGrip
                    // (tương đối so với tâm rightHand), KHÔNG còn transform tuyệt đối theo playerGroup
                    // như bố cục cylinder cũ. Đây là "điểm attachment rõ ràng" cho animation Attack sau
                    // này (vung kiếm = xoay rightHand hoặc sword quanh gốc gắn kết này).
                    sword.position.set(visualConfig.weaponGrip.position.x, visualConfig.weaponGrip.position.y, visualConfig.weaponGrip.position.z);
                    sword.rotation.set(visualConfig.weaponGrip.rotation.x, visualConfig.weaponGrip.rotation.y, visualConfig.weaponGrip.rotation.z);
                    rightHand.add(sword);

                    const slashGeo = new THREE.RingGeometry(0.8, 1.6, 32, 1, 0, Math.PI);
                    const slashMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.75 });
                    const slash = new THREE.Mesh(slashGeo, slashMat);
                    slash.rotation.x = Math.PI / 2; slash.position.set(0, 0.2, 0.9); slash.visible = false;
                    // slashWave KHÔNG thuộc phạm vi Character Foundation (không phải Core/Hand/Weapon)
                    // — giữ nguyên làm con TRỰC TIẾP của playerGroup như bố cục cũ, KHÔNG di chuyển vào
                    // tiltRoot (giữ đúng hành vi cũ, tránh thay đổi ngoài phạm vi cần thiết).
                    playerGroup.add(slash);

                    const gliderGroup = new THREE.Group();
                    const wingMat = new THREE.MeshBasicMaterial({
                        color: 0x22d3ee,
                        transparent: true,
                        opacity: 0.75,
                        side: THREE.DoubleSide
                    });

                    const leftWingGeo = new THREE.BufferGeometry();
                    const leftVertices = new Float32Array([
                        0, 0, 0,
                        -2.4, 0.35, -0.6,
                        -1.8, -0.6, -0.4,
                        0, -0.5, -0.1
                    ]);
                    const indices = [
                        0, 1, 2,
                        0, 2, 3
                    ];
                    leftWingGeo.setAttribute('position', new THREE.BufferAttribute(leftVertices, 3));
                    leftWingGeo.setIndex(indices);
                    leftWingGeo.computeVertexNormals();
                    const leftWingMesh = new THREE.Mesh(leftWingGeo, wingMat);
                    leftWingMesh.position.set(-0.35, 0.4, -0.22);
                    gliderGroup.add(leftWingMesh);

                    const rightWingGeo = new THREE.BufferGeometry();
                    const rightVertices = new Float32Array([
                        0, 0, 0,
                        2.4, 0.35, -0.6,
                        1.8, -0.6, -0.4,
                        0, -0.5, -0.1
                    ]);
                    rightWingGeo.setAttribute('position', new THREE.BufferAttribute(rightVertices, 3));
                    rightWingGeo.setIndex(indices);
                    rightWingGeo.computeVertexNormals();
                    const rightWingMesh = new THREE.Mesh(rightWingGeo, wingMat);
                    rightWingMesh.position.set(0.35, 0.4, -0.22);
                    gliderGroup.add(rightWingMesh);

                    const ribMat = new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.9 });
                    const ribGeo = new THREE.BoxGeometry(0.04, 0.04, 1.1);

                    const leftRib = new THREE.Mesh(ribGeo, ribMat);
                    leftRib.position.set(-0.9, 0.15, -0.4);
                    leftRib.rotation.set(0.2, 0.38, -0.28);
                    gliderGroup.add(leftRib);

                    const rightRib = new THREE.Mesh(ribGeo, ribMat);
                    rightRib.position.set(0.9, 0.15, -0.4);
                    rightRib.rotation.set(0.2, -0.38, 0.28);
                    gliderGroup.add(rightRib);

                    gliderGroup.position.set(0, 0, 0);
                    gliderGroup.visible = false;
                    // gliderGroup cũng KHÔNG thuộc phạm vi Character Foundation — giữ nguyên làm con
                    // trực tiếp của playerGroup như bố cục cũ.
                    playerGroup.add(gliderGroup);

                    playerGroup.visible = false; // Mặc định ẩn — initParty() sẽ hiện đúng 1 mesh (active)
                    scene.add(playerGroup);

                    return { group: playerGroup, tiltRoot, core, leftHand, rightHand, sword, slashWave: slash, gliderGroup };
                }
                window.buildCharacterMesh = buildCharacterMesh;

                initParty(); // Dựng partyState + mesh cho từng Character, active mesh đầu tiên = Traveler

                cameraState.currentFocus.set(player.position.x, player.position.y + cameraState.targetYOffset, player.position.z);
                cameraState.targetFocus.copy(cameraState.currentFocus);

                createObstacles();
                createEnvironmentProps();
                createWaterAreas();
                createCamps();
                createChests();
                createTestEnemies();
                createInteractables();
                // Alpha M3: cột sáng bắt đầu encounter (Interactable) + HUD encounter — TRƯỚC applySaveData() để thế giới
                // mặc định đầy đủ trước khi khôi phục save (cờ "đã nhận thưởng lần đầu" nằm trong module encounter).
                // Vòng 1: đảo bay Vọng Phong dựng TRƯỚC encounter — cột sáng trên đảo cần mặt đảo có sẵn để đứng lên.
                if (window.initSkyIsles) window.initSkyIsles();
                if (window.initEncounters) window.initEncounters();
                // Alpha M4/M6: điểm tham quan của vùng Alpha (tháp, bia đá, rương thế giới, NPC) + nhiệm vụ chính — dựng ở
                // trạng thái mặc định TRƯỚC applySaveData() (save chỉ chỉnh lại: rương đã mở bị gỡ, tiến trình nhiệm vụ...).
                if (window.initWorldPoi) window.initWorldPoi();
                if (window.initStoryQuest) window.initStoryQuest();
                WorldLook.flush(scene); WorldLook.ready();      // mọi cây, đá, hoa đã gieo xong -> gộp thành InstancedMesh

                // Infrastructure Update #1 — Save System: áp dụng dữ liệu đã lưu (nếu có) NGAY SAU KHI
                // toàn bộ world (slime, chest, quest board...) đã được tạo xong ở trạng thái mặc định —
                // applySaveData() sẽ ghi đè lên đúng những gì cần khôi phục (vị trí player, inventory,
                // quest, chu kỳ camp/chest...). Nếu chưa từng lưu (loadGameData() trả về null),
                // applySaveData() no-op, game giữ nguyên trạng thái mặc định vừa khởi tạo — tự động là
                // "hành trình mới" đúng yêu cầu mục 1 spec, không cần logic New Game riêng.
                const existingSaveData = loadGameData();
                applySaveData(existingSaveData);
                // Alpha M5 (Save v2): save không đọc được / của bản mới hơn -> báo cho người chơi (không im lặng ghi đè).
                if (window.SaveSystem && window.SaveSystem.reportLoadIssue) window.SaveSystem.reportLoadIssue();

                // GỠ BỎ (v0.9 — dọn dẹp code chết): trước đây có gọi window.showPlayerNamePrompt() ở
                // đây (Pre-Alpha v0.8, popup nhập tên cũ #player-name-prompt-overlay) cho hành trình
                // mới. Từ v0.9, Character Name Popup ĐÃ được tích hợp vào Opening/Title Screen
                // (scripts/opening.js — runBackgroundStage(), dùng chung đúng window.setCharacterName()
                // + window.requestSave()) và chạy TRƯỚC KHI initThree() từng được gọi (enterGameplay()
                // gọi window.startGameplay() sau khi người chơi đã xác nhận tên xong ở Opening Screen).
                // Gọi lại ở đây là thừa (đường gọi cũ đã bị thay thế hoàn toàn) và từng có race
                // condition với debounce 300ms của requestSave() (initThree() chạy đồng bộ ngay sau khi
                // Confirm Name, có thể sớm hơn lúc requestSave() thực sự ghi xong localStorage — khiến
                // loadGameData() ở dòng 306 phía trên vẫn trả về null ngay cả khi tên vừa được xác nhận
                // xong). Xoá hẳn thay vì sửa timing vì luồng nhập tên chính thức giờ là Opening Screen,
                // không cần đường dự phòng này nữa.

                playtestMetrics.lastPosition.copy(player.position);
            }
            window.initThree = initThree;

            // --- FONT LƯỚI ĐIỂM 5x7 (DOT-MATRIX) + generateTextWall() ---
            // Thay cho việc gõ tay từng khối [x,y,z,w,h,d] cho mỗi chữ cái (cách cũ dùng để dựng chữ W
            // — xem lịch sử: 14 khối zigzag thủ công, không đồng bộ font, tốn công nhân bản cho từng
            // chữ). Chuẩn "dot-matrix 5x7" là bảng bit quen thuộc (kiểu LED sign/Arduino): mỗi ký tự là
            // lưới 7 hàng x 5 cột, hàng đầu tiên trong mảng là ĐỈNH chữ (duyệt xuống = Y giảm dần khi
            // build). Bit 1 = có khối đá tại ô đó, bit 0 = để trống (không tạo mesh, tiết kiệm
            // obstacles). Chỉ cần thêm ký tự mới vào FONT_5x7 là dùng được ngay, không đụng gì logic
            // generateTextWall() bên dưới.
            const FONT_5x7 = {
                'A': ["01110","10001","10001","11111","10001","10001","10001"],
                'B': ["11110","10001","10001","11110","10001","10001","11110"],
                'C': ["01111","10000","10000","10000","10000","10000","01111"],
                'D': ["11110","10001","10001","10001","10001","10001","11110"],
                'E': ["11111","10000","10000","11110","10000","10000","11111"],
                'F': ["11111","10000","10000","11110","10000","10000","10000"],
                'G': ["01111","10000","10000","10011","10001","10001","01111"],
                'H': ["10001","10001","10001","11111","10001","10001","10001"],
                'I': ["11111","00100","00100","00100","00100","00100","11111"],
                'J': ["00111","00010","00010","00010","00010","10010","01100"],
                'K': ["10001","10010","10100","11000","10100","10010","10001"],
                'L': ["10000","10000","10000","10000","10000","10000","11111"],
                'M': ["10001","11011","10101","10101","10001","10001","10001"],
                'N': ["10001","11001","10101","10101","10011","10001","10001"],
                'O': ["01110","10001","10001","10001","10001","10001","01110"],
                'P': ["11110","10001","10001","11110","10000","10000","10000"],
                'Q': ["01110","10001","10001","10001","10101","10010","01101"],
                'R': ["11110","10001","10001","11110","10100","10010","10001"],
                'S': ["01111","10000","10000","01110","00001","00001","11110"],
                'T': ["11111","00100","00100","00100","00100","00100","00100"],
                'U': ["10001","10001","10001","10001","10001","10001","01110"],
                'V': ["10001","10001","10001","10001","10001","01010","00100"],
                'W': ["10001","10001","10001","10101","10101","10101","01010"],
                'X': ["10001","10001","01010","00100","01010","10001","10001"],
                'Y': ["10001","10001","01010","00100","00100","00100","00100"],
                'Z': ["11111","00001","00010","00100","01000","10000","11111"],
                ' ': ["00000","00000","00000","00000","00000","00000","00000"],
                // --- Ký tự đặc biệt (dấu câu, ký hiệu bàn phím) — cùng lưới 5x7, dùng chung
                // generateTextWall(), không cần hàm riêng. Thêm ký tự mới chỉ cần thêm 1 dòng ở đây.
                ':': ["00000","01100","01100","00000","01100","01100","00000"],
                ',': ["00000","00000","00000","00000","00000","01100","01000"],
                '.': ["00000","00000","00000","00000","00000","01100","01100"],
                '!': ["00100","00100","00100","00100","00100","00000","00100"],
                '@': ["01110","10001","10111","10101","10111","10000","01111"],
                '#': ["01010","01010","11111","01010","11111","01010","01010"],
                '$': ["00100","01111","10100","01110","00101","11110","00100"],
                '^': ["00100","01010","10001","00000","00000","00000","00000"],
                '&': ["01100","10010","10100","01000","10101","10010","01101"],
                '*': ["00000","10101","01110","11111","01110","10101","00000"],
                '(': ["00010","00100","01000","01000","01000","00100","00010"],
                ')': ["01000","00100","00010","00010","00010","00100","01000"],
            };

            // generateTextWall(lines, opts) — sinh mảng entries [x,y,z,w,h,d] cho nhiều dòng chữ, mỗi
            // dòng center-align riêng theo dòng RỘNG NHẤT (không phải theo world gốc), để cả khối text
            // nhìn thẳng hàng ở giữa dù độ dài từng dòng khác nhau (VD "WELCOME TO" ngắn hơn "GENSHIN
            // IMPACT" — spec Hidden Update, checkpoint chữ WELCOME).
            //   lines: mảng string, VD ["WELCOME TO", "GENSHIN IMPACT"]
            //   opts.centerX/opts.topY/opts.z: tâm X, đỉnh Y của DÒNG ĐẦU TIÊN, và mặt phẳng Z cố định
            //   opts.spacing: khoảng cách tâm-tâm giữa 2 pixel liền kề (>= blockSize để có khe hở)
            //   opts.blockSize: cạnh khối lập phương (mặc định 2.0, khớp CLIMB_WALL_CONFIGS hiện có)
            //   opts.lineGap: khoảng trống Y thêm giữa 2 dòng, ngoài 7 hàng của font (mặc định = spacing)
            function generateTextWall(lines, opts) {
                const { centerX = 0, topY = 0, z = 60, spacing = 2.5, blockSize = 2.0, lineGap = spacing } = opts;
                const COLS = 5, ROWS = 7;
                const entries = [];

                // Bề rộng (số cột pixel, kể cả khoảng trắng giữa các chữ) của 1 dòng — dùng để center-align.
                function lineWidthInCols(line) {
                    // Mỗi ký tự chiếm COLS cột + 1 cột đệm ngăn cách với ký tự kế (trừ ký tự cuối).
                    return line.length * COLS + (line.length - 1);
                }
                const maxCols = Math.max(...lines.map(lineWidthInCols));

                lines.forEach((line, lineIndex) => {
                    const lineCols = lineWidthInCols(line);
                    // Căn giữa: dòng ngắn hơn dịch vào trong (maxCols - lineCols) / 2 cột so với dòng dài nhất.
                    const startCol = (maxCols - lineCols) / 2;
                    const lineTopY = topY - lineIndex * (ROWS * spacing + lineGap);

                    let col = startCol;
                    for (const ch of line) {
                        const glyph = FONT_5x7[ch.toUpperCase()];
                        if (!glyph) { col += COLS + 1; continue; } // ký tự không có trong font — bỏ qua, vẫn chừa chỗ

                        for (let row = 0; row < ROWS; row++) {
                            for (let c = 0; c < COLS; c++) {
                                if (glyph[row][c] !== '1') continue;
                                const x = centerX + (col + c - maxCols / 2) * spacing;
                                const y = lineTopY - row * spacing;
                                entries.push([x, y, z, blockSize, blockSize, blockSize]);
                            }
                        }
                        col += COLS + 1; // qua ký tự kế, +1 cột đệm
                    }
                });

                return entries;
            }

            // --- generateIconWall(grid, opts) — LƯỚI BIT TÙY Ý CHO ICON/LOGO/KÝ HIỆU ---
            // Khác generateTextWall() ở chỗ KHÔNG ép cứng lưới 5x7 theo từng ký tự — nhận thẳng 1 lưới
            // bit hình chữ nhật kích thước bất kỳ (VD 24x24 cho icon chi tiết, hay chữ nhật lệch như
            // 30x18), phù hợp logo nguyên tố, hình vẽ tự do (trái tim, ngôi sao...), hoặc bất kỳ pixel
            // art nào bạn tự phác thảo bằng chuỗi '0'/'1' viết tay theo từng hàng — cùng quy ước với
            // FONT_5x7: hàng đầu tiên trong mảng = ĐỈNH hình, bit '1' = có khối, '0' = trống.
            //   grid: mảng string, mỗi string 1 hàng, TẤT CẢ cùng độ dài (số cột phải đều nhau)
            //   opts.centerX/opts.centerY/opts.z: tâm X, tâm Y (không phải đỉnh — icon thường muốn
            //     canh giữa theo cả 2 trục thay vì theo đỉnh như dòng chữ dài)
            //   opts.targetWidth: BỀ RỘNG MONG MUỐN theo mét — hàm tự tính spacing = targetWidth / số
            //     cột, để tránh lặp lại lỗi tỉ lệ đã gặp với generateTextWall() (spacing cố định 2.5
            //     từng khiến "GENSHIN IMPACT" rộng ~210m ngoài ý muốn). Bắt buộc cung cấp, không có
            //     giá trị mặc định — buộc phải cân nhắc quy mô icon trước khi sinh khối.
            //   opts.blockSizeRatio: blockSize = spacing * blockSizeRatio (mặc định 0.85 — khối gần
            //     khít spacing nhưng vẫn có khe nhỏ phân biệt từng "pixel", đồng thời đủ lớn để leo
            //     được ở target width vừa phải theo đúng lựa chọn đã chốt — "vẫn va chạm/leo được").
            function generateIconWall(grid, opts) {
                const { centerX = 0, centerY = 0, z = 60, targetWidth, blockSizeRatio = 0.85 } = opts;
                if (!targetWidth) {
                    console.warn('generateIconWall: thiếu opts.targetWidth — bắt buộc để tránh icon sinh ra sai tỉ lệ world.');
                    return [];
                }
                const ROWS = grid.length;
                const COLS = grid[0].length;
                const spacing = targetWidth / COLS;
                const blockSize = spacing * blockSizeRatio;
                const entries = [];

                for (let row = 0; row < ROWS; row++) {
                    for (let c = 0; c < COLS; c++) {
                        if (grid[row][c] !== '1') continue;
                        const x = centerX + (c - COLS / 2) * spacing;
                        const y = centerY + (ROWS / 2 - row) * spacing; // hàng đầu = đỉnh = Y lớn nhất
                        entries.push([x, y, z, blockSize, blockSize, blockSize]);
                    }
                }
                return entries;
            }
            // Mỗi cụm núi giờ là NHIỀU khối hộp chữ nhật xếp lệch/chồng tầng (không còn 1 box đơn to
            // trơ trọi) — vẫn là AABB thẳng trục (bắt buộc, detectClimbableWall chỉ nhận diện đúng mặt
            // phẳng vuông góc X/Z) nhưng bố trí lệch tâm + kích thước giảm dần theo tầng để nhìn như
            // núi đá tự nhiên xếp chồng, đồng thời người chơi thực sự leo được nhiều mặt khác nhau tùy
            // vị trí tiếp cận (không phải lớp vỏ trang trí bọc ngoài 1 lõi ẩn) — detectClimbableWall
            // KHÔNG cần sửa gì vì nó vốn đã duyệt + chọn mặt gần nhất trong TOÀN BỘ obstacles.
            // Data-driven: mỗi entry [x, y, z, w, h, d] — muốn thêm/bớt khối chỉ cần sửa mảng.
            //   CLUSTER_A (Camp A, Đông): 6 khối, 3 tầng (đế/giữa/đỉnh), đỉnh cao ~7.4m.
            //   CLUSTER_B (Camp B, Tây Bắc): 7 khối, 3 tầng, dàn dài theo trục X (vai trò chắn lối đi
            //   như bản gốc), đỉnh cao ~7.5m.
            const CLIMB_WALL_CONFIGS = [
                // --- Cụm núi đá Camp A ---
                [29.0, 2.0, -19.5, 4.5, 4.0, 5.0],   // đế lớn phía sau
                [31.5, 1.6, -16.5, 3.6, 3.2, 4.2],   // đế phải phía trước
                [27.2, 1.3, -15.8, 2.8, 2.6, 3.2],   // đế trái phía trước (nhỏ, thấp hơn — bất đối xứng)
                [29.8, 4.2, -19.0, 3.2, 3.0, 3.6],   // tầng giữa sau
                [30.5, 3.4, -16.8, 2.6, 2.4, 2.8],   // tầng giữa trước-phải
                [29.5, 6.3, -18.5, 2.0, 2.2, 2.2],   // đỉnh
                // --- Cụm núi đá Camp B (chắn lối đi, dàn dài theo X như bản gốc) ---
                [-31.0, 2.2, 21.5, 3.2, 4.4, 3.6],   // đế trái
                [-28.5, 1.8, 22.8, 3.0, 3.6, 3.0],   // đế giữa (lệch Z ra trước)
                [-26.2, 2.0, 21.2, 2.8, 4.0, 3.2],   // đế phải
                [-24.0, 1.5, 22.5, 2.4, 3.0, 2.6],   // đế cực phải (nhỏ, thấp hơn — thoải dần ra rìa)
                [-30.5, 4.6, 21.8, 2.6, 2.8, 2.8],   // tầng giữa trái
                [-27.0, 4.4, 21.5, 2.4, 2.6, 2.6],   // tầng giữa phải
                [-30.0, 6.6, 21.6, 1.8, 1.8, 2.0],    // đỉnh (lệch về phía trái, không đối xứng)
                // Núi
                [41.0, 0.0, 25.0, 16.0, 25.0, 16.0],
                [36.0, 0.0, 28.0, 15.0, 31.0, 15.0],
                [45.0, 0.0, 35.0, 9.0, 38.0, 9.0],
                [40.0, 0.0, 30.0, 8.0, 50.0, 8.0],
            ];

            // Alpha M1 (BUG-11): chữ khối "WELCOME TO / GENSHIN IMPACT :)" nằm NGOÀI mặt đất chơi được (z = 60,
            // mặt đất là 100 x 100 quanh gốc toạ độ) -> chỉ còn là TRANG TRÍ: vẫn dựng mesh như cũ nhưng KHÔNG đưa
            // vào obstacles (trước M1: 361 khối nằm trong danh sách va chạm, bị duyệt mỗi frame bởi physics người
            // chơi, ground-check của từng slime, getGroundYForPosition...). CLIMB_WALL_CONFIGS phía trên chỉ còn
            // khối đá/núi thật của thế giới — giữ va chạm/leo trèo như cũ.
            const DECORATIVE_TEXT_WALL_CONFIGS = [
                // Welcome (Hidden Update — checkpoint chữ WELCOME): thay toàn bộ khối gõ tay cũ (14
                // khối zigzag riêng cho chữ W, các chữ còn lại chưa làm) bằng generateTextWall() — 1
                // dòng cấu hình sinh ra cả 2 dòng chữ, đồng bộ font 5x7 cho MỌI ký tự kể cả W (không
                // còn kiểu zigzag khác biệt của bản cũ). Đổi text/vị trí/spacing chỉ cần sửa object
                // dưới đây, không đụng gì logic generateTextWall() hay createObstacles().
                // LƯU Ý TỈ LỆ: spacing 2.5 (bằng blockSize gốc 2.0 của chữ W cũ) khiến dòng dài nhất
                // "GENSHIN IMPACT" (14 ký tự, 83 cột font) rộng tới ~210m — quá khổ so với world hiện
                // tại (~±40m quanh các cụm núi). Đã hạ spacing xuống 0.9 + blockSize 0.8 (90% spacing,
                // khối vẫn đủ lớn để leo được) để dòng dài nhất còn ~75m — quy mô landmark nhìn từ xa
                // theo đúng lựa chọn đã chốt, không còn nuốt hết bản đồ.
                ...generateTextWall(["WELCOME TO", "GENSHIN IMPACT :)"], {
                    centerX: 0.0,   // tâm X ước lượng quanh vị trí chữ W cũ (30 → 12), giữ nguyên khu vực
                    topY: 25.0,      // đỉnh dòng đầu — khớp Y cao nhất của chữ W cũ
                    z: 60.0,
                    spacing: 1.25,
                    blockSize: 1.5,
                }),
            ];

            function createObstacles() {
                const rockLook = WorldLook.look({ vc: true, brush: 0.42 });

                CLIMB_WALL_CONFIGS.forEach(([x, y, z, w, h, d], i) => {
                    // Vòng 4: bề mặt đẽo chỉ lõm VÀO trong hộp va chạm, nên leo và đứng vẫn khớp.
                    const mesh = new THREE.Mesh(WorldLook.rockBox(w, h, d, i + 3, { cell: h > 20 ? 2.1 : 1.05, bite: h > 20 ? 0.62 : 0.15 }), rockLook);
                    mesh.position.set(x, y, z);
                    // LƯU Ý: KHÔNG xoay mesh.rotation.y ở đây — AABB.updateFromObject() bên dưới bỏ
                    // qua rotation hoàn toàn (chỉ dùng position + w/h/d thẳng trục world-space), nên
                    // xoay mesh sẽ khiến hình ảnh lệch khỏi vùng va chạm thực tế (visual xoay nhưng
                    // player vẫn va vào hộp vô hình thẳng trục cũ) — đúng loại lỗi "va chạm với
                    // khoảng không" cần tránh (spec mục 4). Phá vỡ cảm giác khối hộp đơn thuần bằng
                    // cách xếp lệch tâm + kích thước giảm dần theo tầng (đã đủ hiệu quả hình ảnh) thay
                    // vì xoay.
                    mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
                    const aabb = new AABB(); aabb.updateFromObject(mesh, w, h, d);
                    obstacles.push({ mesh, aabb }); obstacleMeshes.push(mesh);
                    if (h > 20) [[-0.25, -0.2, 1], [0.22, 0.24, 0.8], [0.28, -0.3, 0.65]].forEach(([a, b, s], k) => {
                        const X = x + a * w, Z = z + b * d, top = y + h / 2;      // không trồng chỗ khối đá bên cạnh cao hơn che mất
                        if (!CLIMB_WALL_CONFIGS.some(([qx, qy, qz, qw, qh, qd], j) => j !== i && qy + qh / 2 > top && Math.abs(X - qx) < qw / 2 + 1.2 && Math.abs(Z - qz) < qd / 2 + 1.2)) WorldLook.plant('tree', X, top - 0.1, Z, i + k * 2, s * 0.9, ['#6fb04e', '#86bd55', '#5a9e4f'][k]);
                    });
                });

                // Alpha M1 (BUG-11): chữ trang trí — cùng vật liệu/cách dựng như trước (hình ảnh không đổi), nhưng
                // không có AABB, không vào obstacles/obstacleMeshes.
                // Vòng 4: 361 khối chữ gộp thành 1 mesh (trước là 361 lệnh vẽ).
                const sign = new WorldLook.Shape();
                DECORATIVE_TEXT_WALL_CONFIGS.forEach(([x, y, z, w, h, d], j) => sign.add(new THREE.BoxGeometry(w, h, d), ['#e9e2d2', '#ddd4c0', '#f3ecdd'][j % 3], x, y, z));
                const signMesh = sign.mesh(); signMesh.castShadow = false; scene.add(signMesh);
            }





