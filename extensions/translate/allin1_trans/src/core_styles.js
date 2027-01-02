// Allin1_Trans: Lightweight 27-style metadata list (25 genres + bien-tap + tu-nhien).
// Single global symbol: CoreStyles. Strict ES5.
var CoreStyles = (function () {
    var LIST = [
        { id: "huyen-huyen", name: "Huyền huyễn / Tiên hiệp", description: "Tu chân, huyền huyễn, cổ phong hào hùng, Hán Việt chọn lọc" },
        { id: "tu-tien-cau-dao", name: "Tu tiên Cẩu đạo / Hài ngầm", description: "Trường sinh, cẩu mệnh, bình thản đời thường xen cổ phong, hài thâm" },
        { id: "kiem-hiep", name: "Kiếm hiệp / Võ lâm", description: "Giang hồ cổ điển, đao kiếm hào sảng, nội công chiêu thức" },
        { id: "do-thi", name: "Đô thị hiện đại", description: "Đời sống hiện đại, công sở, thương chiến, thần hào, showbiz" },
        { id: "do-thi-di-nang", name: "Đô thị dị năng", description: "Hiện đại pha siêu năng lực, linh khí khôi phục, tổ chức bí mật" },
        { id: "khoa-huyen", name: "Khoa huyễn / Cơ giáp", description: "Sci-fi, tinh tế, cơ giáp, chiến hạm, công nghệ tương lai" },
        { id: "mat-the", name: "Mạt thế / Tận thế", description: "Sinh tồn, tang thi, dị năng, căn cứ, tài nguyên khan hiếm" },
        { id: "fantasy", name: "Fantasy phương Tây", description: "Ma pháp, hiệp sĩ, chủng tộc, giáo hội, học viện, sử thi" },
        { id: "light-novel", name: "Light Novel Nhật", description: "Học đường, isekai, đời thường Nhật, đối thoại nhanh nhẹ" },
        { id: "han-hunter", name: "Hunter / Hầm ngục (Hàn)", description: "Thợ săn, Cổng, Hầm ngục, Thức tỉnh giả, leo tháp kiểu Hàn" },
        { id: "ngon-tinh-hien-dai", name: "Ngôn tình hiện đại", description: "Tình cảm hiện đại, học đường, công sở, hào môn, tinh tế" },
        { id: "ngon-tinh-co-dai", name: "Ngôn tình cổ đại", description: "Cổ phong thanh nhã, gia đấu, tình cảm cổ đại nhẹ nhàng" },
        { id: "cung-dau", name: "Cung đấu / Trạch đấu", description: "Hậu cung, gia tộc, lễ nghi nghiêm ngặt, đấu trí lời hai mặt" },
        { id: "lich-su-quan-su", name: "Lịch sử / Quân sự", description: "Triều chính, chiến tranh, binh pháp, trang trọng chuẩn sử" },
        { id: "quan-truong", name: "Quan trường / Đấu trí", description: "Chính trường, quan chế, quyền mưu, đối đáp thâm sâu" },
        { id: "trinh-tham-kinh-di", name: "Trinh thám / Kinh dị", description: "Phá án, tâm lý, huyền nghi, linh dị, bảo toàn manh mối" },
        { id: "vo-han-luu", name: "Vô hạn lưu / Phó bản", description: "Phó bản, quy tắc sinh tử, luân hồi, suy luận luật chơi" },
        { id: "game-he-thong", name: "Game / Hệ thống", description: "Võng du, eSports, bảng chỉ số, kỹ năng, trang bị, nhiệm vụ" },
        { id: "dien-van-chua-lanh", name: "Điền văn / Ẩm thực / Chữa lành", description: "Đời thường, gia đình, nấu ăn, làm ruộng, ấm áp mộc mạc" },
        { id: "ta-dao", name: "Tà thư / Kỳ dị u tối", description: "Kỳ dị, u tối, phản anh hùng, châm biếm đen, không tô đẹp" },
        { id: "dong-nhan", name: "Đồng nhân / Xuyên nhanh", description: "Phái sinh anime/manga/novel, đa thế giới, nhiệm vụ luân phiên" },
        { id: "hai-huoc", name: "Hài hước / Sa điêu", description: "Tấu hài, cà khịa, chơi chữ, giải trí duyên dáng" },
        { id: "truong-thanh-18", name: "Trưởng thành / Sắc hiệp tinh tế", description: "18+ trưởng thành, gợi cảm văn học, dịch trọn vẹn không kiểm duyệt" },
        { id: "cao-h-bao-mieng", name: "18+ Bạo miệng / Cao H", description: "Trần trụi thô thật, giữ trọn nhịp hành động & thoại bạo miệng, cấm y khoa/cổ phong sến" },
        { id: "dam-my", name: "Đam mỹ / Bách hợp", description: "Tình cảm đồng giới (nam-nam / nữ-nữ), hiện đại hoặc cổ đại" },
        { id: "bien-tap", name: "Biên tập bản convert", description: "Sửa bản convert/QT thô thành tiếng Việt mượt, giữ nguyên ý" },
        { id: "tu-nhien", name: "Tự nhiên đa ngôn ngữ", description: "Chuẩn xuất bản cho mọi ngôn ngữ nguồn/đích và mọi thể loại" }
    ];

    var ADULT_OR_DARK = {
        "truong-thanh-18": 1,
        "cao-h-bao-mieng": 1,
        "ta-dao": 1
    };

    function getAll() { return LIST.slice(0); }
    function normalize(style) { var s = String(style || "").trim(); return s || "huyen-huyen"; }
    function isAdultOrDark(styleId) { return !!ADULT_OR_DARK[String(styleId || "").trim()]; }
    return { LIST: LIST, getAll: getAll, normalize: normalize, isAdultOrDark: isAdultOrDark };
})();
