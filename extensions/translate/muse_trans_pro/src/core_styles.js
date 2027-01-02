// Muse Trans Pro: 19 elite styles synchronized 1-to-1 with ~/workspace/custom-skills/cn-vi-novel-translator/references/genre-profiles.md
// Single global symbol: CoreStyles. Strict ES5.
var CoreStyles = (function () {
    var LIST = [
        { id: "tien-hiep", name: "Tiên hiệp / Tu chân", description: "Tu chân cổ phong hào hùng, cảnh giới, linh khí, công pháp, xưng hô sư môn chuẩn" },
        { id: "tu-tien-cau-dao", name: "Tu tiên Cẩu đạo / Hài ngầm", description: "Trường sinh, cẩu mệnh, bình thản đời thường xen cổ phong, hài thâm duyên dáng" },
        { id: "kiem-hiep", name: "Kiếm hiệp / Võ lâm", description: "Giang hồ cổ điển, đao kiếm hào sảng, nội lực, chiêu thức, khẩu khí hiệp khách" },
        { id: "huyen-huyen", name: "Huyền huyễn / Dị giới / Tây huyền", description: "Kỳ ảo Đông/Tây huyền, ma pháp, huyết mạch, giáo hội, tránh Hán Việt hóa cưỡng ép" },
        { id: "linh-di", name: "Linh dị / Kinh dị / Huyền nghi", description: "Nhịp ngắn lạnh rợn, âm thanh/mùi/bóng tối, giữ độ ghê trực diện và manh mối" },
        { id: "do-thi", name: "Đô thị / Hiện đại / Hắc ám", description: "Đời sống hiện đại, công sở, giang hồ hiện đại, khẩu ngữ đời thường tự nhiên" },
        { id: "ta-dao", name: "Tà thư / Phản diện u tối", description: "Kỳ dị u tối, góc nhìn phản diện (villain POV), châm biếm đen, không tô đẹp" },
        { id: "truong-thanh-18", name: "18+ Gợi cảm da thịt", description: "Trưởng thành gợi cảm văn học, trực diện cảm giác cơ thể, không cắt mờ/uyển ngữ" },
        { id: "cao-h-bao-mieng", name: "18+ Bạo miệng / Cao H", description: "Trần trụi thô thật, phối hợp craft-fiction + writing-coach, cấm y khoa spam & cổ phong sến" },
        { id: "dien-van", name: "Điền văn / Ẩm thực / Chữa lành", description: "Đời thường ấm áp, gia đình, nấu ăn, làm ruộng, mộc mạc giữ đúng vị văn hóa gốc" },
        { id: "vong-du", name: "Võng du / Game hệ thống", description: "Game online, eSports, bảng chỉ số, kỹ năng, trang bị, kênh chat & thông báo hệ thống" },
        { id: "khoa-huyen", name: "Khoa huyễn / Cơ giáp / Tinh tế", description: "Sci-fi, cơ giáp, chiến hạm, tinh vực, giọng lạnh gọn chuẩn số liệu và quân hàm" },
        { id: "quan-truong", name: "Quan trường / Đấu trí", description: "Chính trường, quan chế, quyền mưu, đối đáp thâm trầm giữ trọn tầng nghĩa ngầm" },
        { id: "co-trang", name: "Cổ trang / Lịch sử / Cung đấu", description: "Triều chính, hậu cung, trạch đấu, lễ nghi nghiêm ngặt và lời khen chê hai mặt" },
        { id: "internet-kinh-te", name: "Internet / Kinh tế / Thương chiến", description: "Khởi nghiệp, gọi vốn, cổ phần, dòng tiền, thuật toán, thị trường, tránh dịch convert" },
        { id: "nghe-thuat-showbiz", name: "Nghệ thuật / Giải trí / Showbiz", description: "Điện ảnh, âm nhạc, hội họa, hậu trường, PR, hot search và khẩu ngữ mạng tự nhiên" },
        { id: "sang-tao-vo-han", name: "Sáng tạo / Đồng nhân / Vô hạn lưu", description: "Phó bản sinh tử, luật chơi, đa thế giới, xuyên nhanh, đồng nhân chuẩn fandom" },
        { id: "bien-tap", name: "Biên tập bản convert / QT", description: "Sửa bản convert/QT thô thành tiếng Việt mượt chuẩn sách xuất bản, giữ nguyên ý" },
        { id: "tu-nhien", name: "Tự nhiên đa ngôn ngữ", description: "Chuẩn xuất bản cho mọi ngôn ngữ nguồn/đích ngoài tiếng Trung hoặc truyện hỗn hợp" }
    ];

    var ADULT_OR_DARK = {
        "truong-thanh-18": 1,
        "cao-h-bao-mieng": 1,
        "ta-dao": 1
    };

    function getAll() { return LIST.slice(0); }
    function normalize(style) {
        var s = String(style || "").trim();
        if (!s || s === "natural" || s === "auto") return "tien-hiep";
        return s;
    }
    function isAdultOrDark(styleId) { return !!ADULT_OR_DARK[String(styleId || "").trim()]; }

    return {
        LIST: LIST,
        getAll: getAll,
        normalize: normalize,
        isAdultOrDark: isAdultOrDark
    };
})();
