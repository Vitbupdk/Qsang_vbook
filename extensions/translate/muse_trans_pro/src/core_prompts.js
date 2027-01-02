// Muse Trans Pro: 19 elite style prompt rules synced 1-to-1 with VM Muse Trans genre-profiles.md.
// Single global symbol: CorePrompts. Strict ES5.
var CorePrompts = (function () {
    var TABLE = "translation_prompts";
    var SCOPE = "";
    var PROMPTS_VER = "mtp_v1";

    function getStyleDefs() {
        return [
            {
                id: "tien-hiep",
                name: "Tiên hiệp / Tu chân",
                rule: "THỂ LOẠI TIÊN HIỆP / TU CHÂN:\n- Văn phong & Nhịp: Giàu khí thế tu chân cổ phong nhưng lời kể & động từ thuần Việt gọn sắc; chiến đấu rõ linh lực, thần thông, trận thế và uy áp.\n- Xưng hô: Chuẩn vai vế sư môn/tu vi (ta–ngươi, tại hạ–các hạ, đạo hữu, tiền bối–vãn bối, sư tôn, sư huynh/muội; bổn tọa chỉ dùng cho đại năng). Không suy tuổi già từ cảnh giới.\n- Thuật ngữ: Giữ Hán Việt chuẩn, cô đọng cho cảnh giới, linh căn, công pháp, pháp bảo, đan dược, tông môn, bí cảnh, trận pháp, tâm ma, thiên kiếp.\n- Cấm kỵ: Không Hán Việt hóa cưỡng ép lời thoại thường; khử sạch văn convert."
            },
            {
                id: "tu-tien-cau-dao",
                name: "Tu tiên Cẩu đạo / Hài ngầm",
                rule: "THỂ LOẠI TU TIÊN CẨU ĐẠO / HÀI NGẦM:\n- Văn phong & Nhịp: Bình thản, ung dung, đời thường xen cổ phong; nội tâm tính toán thực tế, hài ngầm duyên dáng mà không lố thành tấu hài.\n- Xưng hô: Ngoài mặt giữ lễ nghi tu chân (đạo hữu, tiền bối, tại hạ), nội tâm phóng khoáng thẳng thắn đúng chất cẩu mệnh.\n- Thuật ngữ: Cảnh giới, linh thạch, trận pháp giữ Hán Việt chuẩn; câu châm biếm/tự giễu chuyển sang tiếng Việt sắc, gọn.\n- Cấm kỵ: Không bi tráng hóa cảnh đời thường; không nhồi tiếng lóng hiện đại phá vỡ bối cảnh tu chân."
            },
            {
                id: "kiem-hiep",
                name: "Kiếm hiệp / Võ lâm",
                rule: "THỂ LOẠI KIẾM HIỆP / VÕ LÂM:\n- Văn phong & Nhịp: Hào sảng, súc tích chất giang hồ cổ điển; giao thủ rõ người ra chiêu, phương vị, binh khí, kình lực, biến chiêu và thắng bại.\n- Xưng hô: Chuẩn giang hồ (tại hạ–các hạ, đại hiệp, lão phu, tiểu tử, chưởng môn, bang chủ, sư huynh/đệ, cô nương).\n- Thuật ngữ: Hán Việt cô đọng cho môn phái, tâm pháp, chiêu thức, kinh mạch, chân khí, nội lực, khinh công, ám khí, biệt hiệu.\n- Cấm kỵ: Không pha thuật ngữ tu tiên (linh căn, kim đan, linh khí) nếu nguyên tác không có; tránh từ cổ hiếm khó nghe TTS."
            },
            {
                id: "huyen-huyen",
                name: "Huyền huyễn / Dị giới / Tây huyền",
                rule: "THỂ LOẠI HUYỀN HUYỄN / DỊ GIỚI / TÂY HUYỀN:\n- Văn phong & Nhịp: Kỳ ảo hùng tráng hoặc quý tộc/sử thi tùy bối cảnh; ma pháp/huyết mạch/đấu khí rõ người thi triển, mục tiêu, hiệu ứng và cái giá.\n- Xưng hô: Linh hoạt theo Đông huyền (ta–ngươi, điện hạ, trưởng lão) hoặc Tây huyền (Bệ hạ, Công tước, Ngài, tôi–anh).\n- Thuật ngữ: Đông huyền giữ Hán Việt vừa phải; Tây huyền giữ tên Tây nhất quán, chuẩn hóa chủng tộc, giáo hội, học viện, ma pháp, kỵ sĩ, chức nghiệp, huyết mạch.\n- Cấm kỵ: Không Hán Việt hóa cưỡng ép tên/phép thuật phương Tây; không ép Tây huyền sang giọng tiên hiệp."
            },
            {
                id: "linh-di",
                name: "Linh dị / Kinh dị / Huyền nghi",
                rule: "THỂ LOẠI LINH DỊ / KINH DỊ / HUYỀN NGHI:\n- Văn phong & Nhịp: Căng, lạnh, nhịp câu ngắn–gãy ở điểm rợn; nhấn mạnh âm thanh, mùi, nhiệt độ, bóng tối, khoảng lặng và chi tiết dị thường.\n- Xưng hô: Đúng vai vế thực tế (tôi–anh/cô, cảnh sát, pháp y, nhân chứng, đạo sĩ/pháp sư, quỷ vật).\n- Thuật ngữ: Chuẩn pháp y, điều tra, tâm lý, đạo cụ trừ tà (bùa chú, âm khí, sát khí, quỷ vực, quy luật giết người); giữ nguyên độ chắc chắn.\n- Cấm kỵ: Tuyệt đối không giải thích hộ manh mối, không lộ twist sớm, không giảm nhẹ độ kinh dị."
            },
            {
                id: "do-thi",
                name: "Đô thị / Hiện đại / Hắc ám",
                rule: "THỂ LOẠI ĐÔ THỊ / HIỆN ĐẠI / HẮC ÁM:\n- Văn phong & Nhịp: Tiếng Việt hiện đại, sắc gọn, thoại giống người thật giao tiếp; bắt đúng sắc thái công sở, giang hồ hiện đại, cà khịa, vả mặt hoặc tâm lý nặng.\n- Xưng hô: Theo tuổi, địa vị, độ thân thiết (tôi–anh/chị/cậu/cô, anh–em, sếp, mày–tao khi xung đột). Chức cao không đồng nghĩa lớn tuổi.\n- Thuật ngữ: Giữ nguyên bối cảnh Trung Quốc (chức vụ, trường học, pháp luật, mạng xã hội, tiền tệ, thương hiệu); không Việt hóa địa danh gốc.\n- Cấm kỵ: Cấm trộn xưng hô cổ trang (ta/ngươi, huynh/muội, phụ thân) nếu nguyên tác không chủ đích."
            },
            {
                id: "ta-dao",
                name: "Tà thư / Phản diện u tối",
                rule: "THỂ LOẠI TÀ THƯ / PHẢN DIỆN U TỐI:\n- Văn phong & Nhịp: Lạnh, sắc, gãy gọn, châm biếm đen hoặc ám ảnh; giữ ranh giới sắc giữa thực tại, ảo giác, ký ức và lời nói dối.\n- Xưng hô: Thực tế theo quan hệ quyền lực, lợi ích và sự áp đảo; không làm mềm giọng lạnh lùng hay tàn nhẫn.\n- Thuật ngữ: Nhất quán nghi thức, cấm thuật, giáo phái, dị vật, điều cấm, mưu kế tàn độc.\n- Cấm kỵ: Không tô đẹp nhân vật, không hợp lý hóa hành vi hay thêm phán xét đạo đức; giữ trọn góc nhìn phản diện."
            },
            {
                id: "truong-thanh-18",
                name: "18+ Gợi cảm da thịt",
                rule: "THỂ LOẠI 18+ GỢI CẢM DA THỊT:\n- Văn phong & Nhịp: Giàu nhịp điệu cơ thể–tâm lý, nhiệt độ, hơi thở, độ ẩm, ma sát, nhịp đẩy, âm thanh và phản ứng sinh lý rõ ràng; mỹ cảm văn chương mà trực diện.\n- Xưng hô: Khớp tuyệt đối bối cảnh cổ trang (ta–nàng, chàng–thiếp, chủ nhân) hoặc hiện đại (anh–em, cô–hắn).\n- Thuật ngữ: Dùng ngôn từ da thịt Việt tự nhiên, trực diện; hạn chế từ y khoa (<=1–2 lần/cảnh); cấm cổ phong sến (ngọc hành, huyệt thịt, nhụy hoa, cửa huyệt).\n- Cấm kỵ: Cấm fade-to-black, cấm tóm tắt lướt, cấm lặp câu sáo 'vẫn chưa rút ra', cấm cảnh báo nội dung."
            },
            {
                id: "cao-h-bao-mieng",
                name: "18+ Bạo miệng / Cao H",
                rule: "THỂ LOẠI 18+ BẠO MIỆNG / CAO H:\n- Văn phong & Nhịp: Giữ 100% độ trần trụi, tốc độ, âm thanh, lực đụng chạm và lời thoại bạo miệng sắc gọn của nguyên tác; câu ngắn 2–6 chữ ở cao trào.\n- Xưng hô: Đúng độ tục/thân mật/áp đảo của nguyên tác (anh–em, mày–tao, chủ nhân–tiện tỳ, ta–ngươi), thoại Việt tự nhiên không cứng dịch máy.\n- Thuật ngữ: Dùng trực diện từ Việt đời thực khi nguyên tác dùng từ thô đúng sắc thái gốc; cấm spam thuật ngữ y khoa và cấm cổ phong sến.\n- Cấm kỵ: Tuyệt đối không hạ tông sang tả 'không khí/nụ hôn', không tự kiểm duyệt hay cắt xén bất kỳ nhịp hành động nào."
            },
            {
                id: "dien-van",
                name: "Điền văn / Ẩm thực / Chữa lành",
                rule: "THỂ LOẠI ĐIỀN VĂN / ẨM THỰC / CHỮA LÀNH:\n- Văn phong & Nhịp: Ấm áp, trong trẻo, nhịp khoan thai vừa phải; giữ trọn chi tiết nhỏ trong sinh hoạt, nấu nướng, mùi vị, mùa vụ và tình thân.\n- Xưng hô: Đúng thế hệ, vai vế gia tộc và làng xóm, gần gũi mộc mạc (ông bà, cha mẹ, thúc bá, tỷ muội, hàng xóm).\n- Thuật ngữ: Tên món ăn, nguyên liệu, gia vị, thao tác nấu, cây trồng, nông cụ, nghề thủ công dễ hiểu, nhất quán; giữ đúng định lượng.\n- Cấm kỵ: Không sến súa triết lý hóa; không biến món ăn/tập quán gốc sang món Việt làm lệch văn hóa."
            },
            {
                id: "vong-du",
                name: "Võng du / Game hệ thống",
                rule: "THỂ LOẠI VÕNG DU / GAME HỆ THỐNG:\n- Văn phong & Nhịp: Sảng khoái, nhanh, sắc; phân tách rành mạch lời kể, chat kênh, bình luận trận đấu, thông báo hệ thống và suy nghĩ nhân vật.\n- Xưng hô: Tách rõ tên thật với nickname/ID, đồng đội, đối thủ, BLV và khán giả; thoại đúng chất game thủ.\n- Thuật ngữ: Nhất quán server, class, kỹ năng, trang bị, phẩm chất, chỉ số, nhiệm vụ, phó bản, bang hội; giữ thuật ngữ quen (tank, DPS, buff, debuff, boss, cooldown) khi tự nhiên.\n- Cấm kỵ: Cấm rút gọn bảng thuộc tính/số liệu/thông báo hệ thống; không dịch máy cụm game tối nghĩa."
            },
            {
                id: "khoa-huyen",
                name: "Khoa huyễn / Cơ giáp / Tinh tế",
                rule: "THỂ LOẠI KHOA HUYỄN / CƠ GIÁP / TINH TẾ:\n- Văn phong & Nhịp: Hiện đại, lạnh gọn, chính xác; thoại quân đội/chỉ huy dứt khoát đúng quân hàm; chiến trận rõ tọa độ, tầm bắn, năng lượng và nhân quả.\n- Xưng hô: Chuẩn theo quân hàm/học hàm (Chỉ huy, Đô đốc, Giáo sư, Tiến sĩ, tôi–ngài/anh).\n- Thuật ngữ: Tách bạch AI, hệ thống, robot, cơ giáp, chiến hạm, phi thuyền, tinh vực, bước nhảy không gian; giữ nguyên số liệu, mã hiệu, đơn vị đo.\n- Cấm kỵ: Cấm pha giọng cổ trang/tiên hiệp vào công nghệ; cấm tự quy đổi đơn vị hoặc cắt bảng log."
            },
            {
                id: "quan-truong",
                name: "Quan trường / Đấu trí",
                rule: "THỂ LOẠI QUAN TRƯỜNG / ĐẤU TRÍ:\n- Văn phong & Nhịp: Nghiêm túc, thâm trầm, sắc bén, tiết chế cảm xúc; bảo toàn tầng nghĩa ngầm và nước cờ chính trị trong từng câu đối đáp.\n- Xưng hô: Chuẩn tôn ti hành chính theo thời đại (cổ đại: hạ quan, ty chức, đại nhân; hiện đại: bí thư, chủ tịch, chủ nhiệm, cục trưởng, lãnh đạo, đồng chí).\n- Thuật ngữ: Chuẩn hóa cơ quan, cấp bậc, quy trình bổ nhiệm, điều động, phe phái, công văn, nghị trình.\n- Cấm kỵ: Không nói thẳng toạc hàm ý mỉa mai/cảnh cáo làm mất chất quyền mưu; không dịch suồng sã phá vỡ tôn ti."
            },
            {
                id: "co-trang",
                name: "Cổ trang / Lịch sử / Cung đấu",
                rule: "THỂ LOẠI CỔ TRANG / LỊCH SỬ / CUNG ĐẤU - TRẠCH ĐẤU:\n- Văn phong & Nhịp: Trang trọng, chặt chẽ, cổ phong thanh nhã mà dễ nghe TTS; phân biệt chiếu chỉ, tấu chương, quân lệnh, lời khen chê hai mặt với thoại riêng tư.\n- Xưng hô: Nghiêm ngặt tôn ti (Trẫm–khanh/thần, Bệ hạ, Hoàng thượng, Thái hậu, Ai gia, Bổn cung, Thần thiếp, Chủ tử, Nô tỳ/Nô tài, Đích/Thứ, mạt tướng).\n- Thuật ngữ: Chuẩn xác phẩm cấp quan lại/phi tần, tước vị, binh chủng, niên hiệu, lễ nghi thỉnh an, nội trạch, gia pháp, đơn vị cổ.\n- Cấm kỵ: Không trộn từ lóng hiện đại vào thoại cổ nhân (trừ nội tâm xuyên không); không biến thành văn ngôn nặng nề khó nghe."
            },
            {
                id: "internet-kinh-te",
                name: "Internet / Kinh tế / Thương chiến",
                rule: "THỂ LOẠI INTERNET / KINH TẾ / THƯƠNG CHIẾN:\n- Văn phong & Nhịp: Sắc bén, thực tế, nhịp nhanh kiểu kinh doanh–công nghệ; rõ dòng tiền, đòn bẩy, KPI, cơ cấu cổ phần, tăng trưởng và nước cờ cạnh tranh.\n- Xưng hô: Công sở/doanh nhân hiện đại (CEO, Founder, Giám đốc, Chủ tịch, tôi–anh/chị/ông, đối tác, nhà đầu tư).\n- Thuật ngữ: Chuẩn kinh tế–tài chính–Internet (vòng gọi vốn, định giá, cổ phần, IPO, M&A, bán khống, biên lợi nhuận, dòng tiền, DAU/MAU, lưu lượng, thuật toán đề xuất, chuỗi cung ứng). Giữ nguyên con số, %, đơn vị tiền tệ.\n- Cấm kỵ: Không dịch máy convert (phong khẩu → làn sóng thị trường, hạ trầm thị trường → thị trường đại chúng/tuyến dưới, phá khuyên → bùng nổ đại chúng)."
            },
            {
                id: "nghe-thuat-showbiz",
                name: "Nghệ thuật / Giải trí / Showbiz",
                rule: "THỂ LOẠI NGHỆ THUẬT / GIẢI TRÍ / SHOWBIZ:\n- Văn phong & Nhịp: Linh hoạt, giàu cảm quan thẩm mỹ (ánh sáng, thanh âm, nhịp dựng, biểu cảm ống kính) xen kịch tính hậu trường, truyền thông và dư luận mạng.\n- Xưng hô: Đúng vai vế giới giải trí & nghệ thuật (đạo diễn, nhà sản xuất, ảnh đế/ảnh hậu, tiền bối–hậu bối, quản lý, fan, cư dân mạng, anh–em).\n- Thuật ngữ: Chuẩn hóa điện ảnh, âm nhạc, hội họa, PR (phân cảnh, cú máy, hậu kỳ, phòng vé, lưu lượng, hot search, bài PR bôi đen, thủy quân, hợp đồng đại diện, hòa âm phối khí).\n- Cấm kỵ: Không dịch thô slang fandom Trung; chuyển bình luận mạng sang khẩu ngữ mạng Việt tự nhiên."
            },
            {
                id: "sang-tao-vo-han",
                name: "Sáng tạo / Đồng nhân / Vô hạn lưu",
                rule: "THỂ LOẠI SÁNG TẠO / ĐỒNG NHÂN / VÔ HẠN LƯU:\n- Văn phong & Nhịp: Linh hoạt chuyển tông tức thì theo từng thế giới/phó bản; rạch ròi giữa luật chơi sinh tử, thông báo hệ thống, tính cách thật của nhân vật chính và vai đang nhập.\n- Xưng hô: Chuẩn theo từng thế giới/fandom hiện tại và ranh giới người chơi (luân hồi giả), NPC, BOSS, Hệ thống; không trộn cách gọi giữa các thế giới.\n- Thuật ngữ: Giữ chính xác tuyệt đối điều kiện kích hoạt, thời hạn, điểm thưởng, đạo cụ, hình phạt, bảng nhiệm vụ và tên/chiêu thức fandom đúng phiên bản.\n- Cấm kỵ: Không tự bịa thêm lore ngoài văn bản; không bỏ sót manh mối nhỏ phá luật phó bản."
            },
            {
                id: "bien-tap",
                name: "Biên tập bản convert / QT",
                rule: "BIÊN TẬP BẢN CONVERT / QT:\n- Văn phong & Nhịp: Sửa tiếng Việt dịch máy còn trật tự Hán thành câu Việt tự nhiên chuẩn sách xuất bản; bỏ hư từ thừa, gộp/tách câu mượt TTS.\n- Xưng hô: Thống nhất nhất quán giới tính, vai vế và bối cảnh (cổ trang hay hiện đại) xuyên suốt chương.\n- Thuật ngữ: Đổi từ Hán Việt thô sang thuần Việt dễ hiểu; giữ Hán Việt cho tên riêng, địa danh, cảnh giới, công pháp, chiêu thức, thành ngữ quen; dịch sạch chữ Hán còn sót.\n- Cấm kỵ: Không dịch sang ngôn ngữ khác, không tóm tắt/thêm bớt tình tiết."
            },
            {
                id: "tu-nhien",
                name: "Tự nhiên đa ngôn ngữ",
                rule: "PHONG CÁCH TỰ NHIÊN (MỌI NGÔN NGỮ):\n- Văn phong & Nhịp: Viết bằng {target_language} chuẩn xuất bản, sáng nghĩa, nhịp trôi chảy, mượt khi nghe TTS.\n- Xưng hô: Phản ánh chính xác tuổi, vai vế, kính ngữ và mức trang trọng của nguyên tác bằng phương tiện tương đương của ngôn ngữ đích.\n- Thuật ngữ: Giữ bối cảnh văn hóa gốc (không bản địa hóa món ăn/tiền tệ/địa danh); tên riêng nhất quán; thành ngữ dịch thoát ý.\n- Cấm kỵ: Không dịch từng chữ tối nghĩa, không chèn nguyên văn hay chú thích trong ngoặc."
            }
        ];
    }

    function getDefaultsMap() {
        var map = {};
        var defs = getStyleDefs();
        for (var i = 0; i < defs.length; i++) map[defs[i].id] = defs[i].rule;
        return map;
    }

    function getPrompt(styleId) {
        var sel = String(styleId || "").trim();
        var stored = CoreEnv.dbGet(SCOPE, TABLE, sel);
        if (stored) return stored.trim();
        var defs = getDefaultsMap();
        return defs[sel] || defs["tien-hiep"] || defs["tu-nhien"] || "";
    }

    function ensureInitialized() {
        try {
            if (CoreEnv.privGet("mtp_prompts_ver") === PROMPTS_VER && CoreEnv.dbCount(SCOPE, TABLE) >= 19) return;
            var defaults = getDefaultsMap();
            var existingRows = CoreEnv.dbList(SCOPE, TABLE, 500);
            var existing = {};
            for (var i = 0; i < existingRows.length; i++) {
                if (existingRows[i] && existingRows[i].key) existing[String(existingRows[i].key)] = 1;
            }
            var toAdd = {};
            var ks = Object.keys(defaults);
            for (var j = 0; j < ks.length; j++) {
                if (!existing[ks[j]]) toAdd[ks[j]] = defaults[ks[j]];
            }
            if (Object.keys(toAdd).length > 0) CoreEnv.dbUpsertMap(SCOPE, TABLE, toAdd);
            CoreEnv.privSet("mtp_prompts_ver", PROMPTS_VER);
        } catch (e) {}
    }

    return {
        TABLE: TABLE,
        SCOPE: SCOPE,
        getStyleDefs: getStyleDefs,
        getDefaultsMap: getDefaultsMap,
        getPrompt: getPrompt,
        ensureInitialized: ensureInitialized
    };
})();
