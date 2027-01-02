"""Prompt templates and 26 elite genre style presets synchronized with Allin1_Trans v3."""

from __future__ import annotations

from typing import Any


STYLES: list[dict[str, str]] = [
    {
        "id": "huyen-huyen",
        "name": "Huyền huyễn / Tiên hiệp",
        "description": "Tu chân, huyền huyễn, cổ phong hào hùng, Hán Việt chọn lọc",
        "instruction": "THỂ LOẠI HUYỀN HUYỄN / TIÊN HIỆP:\n- Văn phong & Nhịp: Giàu khí thế tu chân cổ phong, câu kể/động từ vẫn thuần Việt tự nhiên; chiến đấu gọn, sắc, giàu uy áp.\n- Xưng hô: Chuẩn vai vế sư môn/tu vi (ta–ngươi, tại hạ–các hạ, đạo hữu, tiền bối–vãn bối, sư tôn, sư huynh/muội). Không suy tuổi già từ cảnh giới.\n- Thuật ngữ: Giữ Hán Việt chuẩn, ngắn gọn và nhất quán cho cảnh giới, linh căn, công pháp, pháp bảo, đan dược, tông môn, bí cảnh, trận pháp.\n- Cấm kỵ: Không Hán Việt hóa cưỡng ép lời thoại thường; không tự biến mô tả vật thể nhất thời thành danh xưng viết hoa.",
    },
    {
        "id": "tu-tien-cau-dao",
        "name": "Tu tiên Cẩu đạo / Hài ngầm",
        "description": "Trường sinh, cẩu mệnh, bình thản đời thường xen cổ phong, hài thâm",
        "instruction": "THỂ LOẠI TU TIÊN CẨU ĐẠO / HÀI NGẦM:\n- Văn phong & Nhịp: Bình thản, ung dung, đời thường xen cổ phong; nội tâm tính toán thực tế, khôi hài tinh tế mà không lố thành tấu hài.\n- Xưng hô: Cổ phong vừa phải ngoài mặt (đạo hữu, tiền bối, tại hạ), nhưng nội tâm phóng khoáng, gần gũi, thẳng thắn đúng chất cẩu mệnh.\n- Thuật ngữ: Cảnh giới, linh thạch, công pháp, pháp bảo giữ Hán Việt chuẩn; câu châm biếm/tự giễu chuyển sang tiếng Việt duyên dáng, sắc.\n- Cấm kỵ: Không làm nặng nề bi tráng hóa cảnh đời thường; không lạm dụng tiếng lóng hiện đại phá vỡ bối cảnh tu chân.",
    },
    {
        "id": "kiem-hiep",
        "name": "Kiếm hiệp / Võ lâm",
        "description": "Giang hồ cổ điển, đao kiếm hào sảng, nội công chiêu thức",
        "instruction": "THỂ LOẠI KIẾM HIỆP / VÕ LÂM:\n- Văn phong & Nhịp: Hào sảng, súc tích kiểu giang hồ cổ điển; giao đấu rõ người ra chiêu, phương vị, binh khí, biến hóa và thắng bại.\n- Xưng hô: Chuẩn giang hồ (tại hạ, các hạ, đại hiệp, lão phu, tiểu tử, chưởng môn, bang chủ, sư huynh/đệ). Không mặc định cao thủ là người già.\n- Thuật ngữ: Dùng Hán Việt cô đọng cho môn phái, tâm pháp, chiêu thức, kinh mạch, chân khí, binh khí và biệt hiệu.\n- Cấm kỵ: Không pha thuật ngữ tu tiên (linh căn, kim đan, thiên kiếp) nếu nguyên tác không có; không dùng từ cổ hiếm khó nghe TTS.",
    },
    {
        "id": "do-thi",
        "name": "Đô thị hiện đại",
        "description": "Đời sống hiện đại, công sở, thương chiến, thần hào, showbiz",
        "instruction": "THỂ LOẠI ĐÔ THỊ HIỆN ĐẠI:\n- Văn phong & Nhịp: Tiếng Việt hiện đại, sắc gọn, thoại giống người thật giao tiếp; bắt đúng sắc thái cà khịa, vả mặt, công sở hay gia đình.\n- Xưng hô: Theo tuổi, địa vị, mức thân thiết (tôi–anh/chị/cậu/cô, anh–em, sếp, mày–tao khi xung đột). Chức cao không đồng nghĩa lớn tuổi.\n- Thuật ngữ: Giữ nguyên bối cảnh Trung Quốc (chức vụ, trường học, pháp luật, mạng xã hội, tiền tệ, thương hiệu); không Việt hóa địa danh.\n- Cấm kỵ: Tuyệt đối không trộn xưng hô cổ trang (ta/ngươi, huynh/muội, phụ thân) nếu nguyên tác không cố ý.",
    },
    {
        "id": "do-thi-di-nang",
        "name": "Đô thị dị năng",
        "description": "Hiện đại pha siêu năng lực, linh khí khôi phục, tổ chức bí mật",
        "instruction": "THỂ LOẠI ĐÔ THỊ DỊ NĂNG:\n- Văn phong & Nhịp: Hiện đại, kịch tính, nhịp chiến đấu nhanh; tách rạch ròi đời sống thường nhật với mặt tối siêu nhiên.\n- Xưng hô: Hiện đại theo tuổi và cấp bậc tổ chức; giữ đúng bí mật thân phận khi ở trước người thường vs nội bộ dị năng giả.\n- Thuật ngữ: Nhất quán hệ năng lực, cấp bậc thức tỉnh, điều kiện kích hoạt, cái giá sử dụng, dị bảo và tổ chức bí mật.\n- Cấm kỵ: Không pha văn phong tu tiên cổ trang vào bối cảnh thành thị hiện đại trừ khi nguyên tác chủ đích.",
    },
    {
        "id": "khoa-huyen",
        "name": "Khoa huyễn / Cơ giáp",
        "description": "Sci-fi, tinh tế, cơ giáp, chiến hạm, công nghệ tương lai",
        "instruction": "THỂ LOẠI KHOA HUYỄN / CƠ GIÁP / TINH TẾ:\n- Văn phong & Nhịp: Hiện đại, chính xác, lạnh gọn; thoại quân đội/chỉ huy dứt khoát đúng quân hàm, chiến trận rõ tọa độ và nhân quả.\n- Xưng hô: Theo quân hàm/chức vụ (chỉ huy, đô đốc, giáo sư, tôi–ngài/anh); không tự đoán tuổi hay giới tính từ chức danh.\n- Thuật ngữ: Tách bạch AI, hệ thống, robot, cơ giáp, chiến hạm, phi thuyền, tinh vực; giữ nguyên số liệu, mã hiệu, đơn vị đo.\n- Cấm kỵ: Không đưa giọng cổ trang/tiên hiệp vào công nghệ; không tự quy đổi đơn vị hoặc rút gọn thông báo hệ thống.",
    },
    {
        "id": "mat-the",
        "name": "Mạt thế / Tận thế",
        "description": "Sinh tồn, tang thi, dị năng, căn cứ, tài nguyên khan hiếm",
        "instruction": "THỂ LOẠI MẠT THẾ / TẬN THẾ:\n- Văn phong & Nhịp: Gấp gáp, lạnh lẽo, thực tế, giàu áp lực sinh tồn; hành động rõ vị trí, lựa chọn, tổn thất và hậu quả.\n- Xưng hô: Thẳng thắn, sòng phẳng kiểu đồng đội/thủ lĩnh/kẻ sống sót; phản ánh đúng mức cảnh giác hoặc gắn kết.\n- Thuật ngữ: Nhất quán tang thi (zombie), tinh hạch, dị năng, không gian trữ vật, khu an toàn, căn cứ, vật tư, biến dị.\n- Cấm kỵ: Không tô hồng hay biến sinh tồn thực dụng thành giọng anh hùng ca sáo rỗng.",
    },
    {
        "id": "fantasy",
        "name": "Fantasy phương Tây",
        "description": "Ma pháp, hiệp sĩ, chủng tộc, giáo hội, học viện, sử thi",
        "instruction": "THỂ LOẠI FANTASY PHƯƠNG TÂY:\n- Văn phong & Nhịp: Kỳ ảo phương Tây (đời thường, quý tộc hoặc sử thi theo cảnh); phép thuật rõ người thi triển, mục tiêu, hiệu ứng và giới hạn.\n- Xưng hô: Theo tước vị, chủng tộc và nghi thức (Bệ hạ, Điện hạ, Công tước, Ngài, ta–ngươi/tôi–anh). Không mặc định đại pháp sư là ông già.\n- Thuật ngữ: Tên Tây giữ nguyên hoặc phiên âm thống nhất; chuẩn hóa chủng tộc, giáo hội, học viện, ma pháp, chức nghiệp, quái vật.\n- Cấm kỵ: Không Hán Việt hóa tên Tây và phép thuật; tuyệt đối không chuyển sang văn phong tiên hiệp Trung Quốc.",
    },
    {
        "id": "light-novel",
        "name": "Light Novel Nhật",
        "description": "Học đường, isekai, đời thường Nhật, đối thoại nhanh nhẹ",
        "instruction": "THỂ LOẠI LIGHT NOVEL NHẬT:\n- Văn phong & Nhịp: Trẻ, nhẹ, đối thoại có nhịp nhanh, nội tâm gần gũi; giữ đúng chất hài, ngượng ngùng hoặc nghiêm túc của nguyên tác.\n- Xưng hô: Giữ chính xác bước chuyển từ gọi họ sang tên/biệt danh; kính ngữ (-san, -kun, -chan, -sama, senpai) chỉ giữ khi mang sắc thái quan hệ.\n- Thuật ngữ: Nhất quán tên Nhật, trường học, CLB, kỹ năng, cấp độ, isekai; giữ nguyên bối cảnh văn hóa Nhật.\n- Cấm kỵ: Không vừa giữ hậu tố Nhật vừa dịch lặp nghĩa; không lạm dụng tiếng lóng hay tự thêm fanservice.",
    },
    {
        "id": "han-hunter",
        "name": "Hunter / Hầm ngục (Hàn)",
        "description": "Thợ săn, Cổng, Hầm ngục, Thức tỉnh giả, leo tháp kiểu Hàn",
        "instruction": "THỂ LOẠI HUNTER / HẦM NGỤC (HÀN QUỐC):\n- Văn phong & Nhịp: Hiện đại, dồn dập, kịch tính, đậm chất action/RPG; mô tả kỹ năng và giao tranh sắc, rõ nhịp.\n- Xưng hô: Hợp văn hóa Hàn (anh/em, tiền bối/hậu bối, hyung/oppa/sunbae khi phù hợp, hoặc tôi–anh theo cấp bậc bang hội).\n- Thuật ngữ: Chuẩn hóa Thợ săn (Hunter), Hầm ngục (Dungeon), Cổng (Gate), Thức tỉnh giả (Awakened), Bang hội (Guild), Hạng S/A/B/C/D/E, Bảng trạng thái.\n- Cấm kỵ: Không Hán Việt hóa máy móc thuật ngữ Hunter hiện đại; giữ nguyên định dạng bảng chỉ số/kỹ năng.",
    },
    {
        "id": "ngon-tinh-hien-dai",
        "name": "Ngôn tình hiện đại",
        "description": "Tình cảm hiện đại, học đường, công sở, hào môn, tinh tế",
        "instruction": "THỂ LOẠI NGÔN TÌNH HIỆN ĐẠI:\n- Văn phong & Nhịp: Mềm mại, giàu cảm xúc vừa đủ, không sến; giữ trọn ánh mắt, khoảng im lặng, cử chỉ và diễn biến nội tâm.\n- Xưng hô: Đổi đúng mốc tình cảm (tôi–anh/cô → anh–em, cậu–tớ, gọi tên/biệt danh). Không mặc định tổng tài già hay nữ chính yếu đuối.\n- Thuật ngữ: Chính xác chức vụ, gia tộc hào môn, công sở, thương hiệu, mạng xã hội, tiền tệ theo bối cảnh gốc.\n- Cấm kỵ: Không tự đẩy nhanh tiến triển tình cảm (thiện cảm thành yêu, quan tâm thành chiếm hữu) vượt văn bản.",
    },
    {
        "id": "ngon-tinh-co-dai",
        "name": "Ngôn tình cổ đại",
        "description": "Cổ phong thanh nhã, gia đấu, tình cảm cổ đại nhẹ nhàng",
        "instruction": "THỂ LOẠI NGÔN TÌNH CỔ ĐẠI:\n- Văn phong & Nhịp: Cổ phong thanh nhã, dễ đọc, giàu tinh tế; nếu có xuyên không/trọng sinh thì tách bạch nội tâm hiện đại với lời thoại cổ đại.\n- Xưng hô: Đúng thân phận & hoàn cảnh công/tư (chàng–thiếp, công tử–cô nương, phu quân, nô tỳ, tiểu thư, bản vương, phụ thân/mẫu thân).\n- Thuật ngữ: Nhất quán tước vị, phẩm cấp, phủ đệ, lễ nghi, tiền tệ, đơn vị thời gian cổ Trung Quốc.\n- Cấm kỵ: Không biến thành văn ngôn nặng nề khó nghe TTS; không trộn từ lóng hiện đại vào lời thoại cổ nhân.",
    },
    {
        "id": "cung-dau",
        "name": "Cung đấu / Trạch đấu",
        "description": "Hậu cung, gia tộc, lễ nghi nghiêm ngặt, đấu trí lời hai mặt",
        "instruction": "THỂ LOẠI CUNG ĐẤU / TRẠCH ĐẤU:\n- Văn phong & Nhịp: Cổ phong sắc sảo, thâm trầm, giữ trọn lời khen chê hai mặt, ẩn ý, bẫy lời và sự đổi sắc mặt tinh vi.\n- Xưng hô: Nghiêm ngặt tôn ti hậu cung/phủ đệ (Bệ hạ, Hoàng thượng, Thái hậu, Ai gia, Bổn cung, Thần thiếp, Nô tài, Nô tỳ, Chủ tử, Đích/Thứ).\n- Thuật ngữ: Chuẩn xác hậu cung, phẩm cấp phi tần, cung quy, lễ nghi thỉnh an, phượng ấn, nội trạch, gia pháp.\n- Cấm kỵ: Không nói thẳng toạc hàm ý mỉa mai khiến mất chất đấu trí; không xưng hô suồng sã phá vỡ tôn ti.",
    },
    {
        "id": "lich-su-quan-su",
        "name": "Lịch sử / Quân sự",
        "description": "Triều chính, chiến tranh, binh pháp, trang trọng chuẩn sử",
        "instruction": "THỂ LOẠI LỊCH SỬ / QUÂN SỰ / TRIỀU CHÍNH:\n- Văn phong & Nhịp: Trang trọng, chặt chẽ; phân biệt lời chiếu, tấu chương, quân lệnh, nghị sự với thoại riêng; trận đánh rõ phe, quân số, địa hình, mệnh lệnh.\n- Xưng hô: Chuẩn theo địa vị và hoàn cảnh (Trẫm–khanh/thần, mạt tướng, thuộc hạ, đại nhân, tiên sinh); cùng người có thể đổi xưng hô theo đối tượng.\n- Thuật ngữ: Chính xác chức quan, tước vị, quân hàm, binh chủng, niên hiệu, địa danh, đơn vị cổ; giữ nguyên hệ thống nếu là lịch sử giả tưởng.\n- Cấm kỵ: Không hiện đại hóa tư duy/khái niệm cổ; không tự sửa chiến thuật hay bổ sung sử liệu ngoài văn bản.",
    },
    {
        "id": "quan-truong",
        "name": "Quan trường / Đấu trí",
        "description": "Chính trường, quan chế, quyền mưu, đối đáp thâm sâu",
        "instruction": "THỂ LOẠI QUAN TRƯỜNG / ĐẤU TRÍ:\n- Văn phong & Nhịp: Nghiêm túc, sắc bén, thâm trầm, tiết chế cảm xúc; bảo toàn tầng nghĩa ngầm và nước cờ chính trị trong từng câu đối đáp.\n- Xưng hô: Chuẩn tôn ti hành chính (cổ đại: hạ quan, ty chức, đại nhân; hiện đại: bí thư, chủ nhiệm, cục trưởng, đồng chí, lãnh đạo).\n- Thuật ngữ: Chuẩn hóa cơ quan, cấp bậc, quy trình bổ nhiệm, phe phái, công văn, nghị trình theo đúng thời đại truyện.\n- Cấm kỵ: Không làm nhẹ hay đơn giản hóa lời nói bóng gió; không dịch suồng sã làm mất uy quyền bối cảnh.",
    },
    {
        "id": "trinh-tham-kinh-di",
        "name": "Trinh thám / Kinh dị",
        "description": "Phá án, tâm lý, huyền nghi, linh dị, bảo toàn manh mối",
        "instruction": "THỂ LOẠI TRINH THÁM / LINH DỊ / KINH DỊ:\n- Văn phong & Nhịp: Căng, lạnh, dồn nén không khí ám ảnh; giữ nguyên khoảng im lặng, né tránh và hàm ý trong lời khai/thẩm vấn.\n- Xưng hô: Chính xác theo vai vế điều tra (cảnh sát, pháp y, nghi phạm, nhân chứng, đạo sĩ/quỷ vật nếu linh dị).\n- Thuật ngữ: Chính xác pháp y, y khoa, pháp luật, điều tra, hoặc đạo cụ trừ tà/linh dị; giữ đúng mức chắc chắn (có lẽ, dường như, khẳng định).\n- Cấm kỵ: Tuyệt đối không giải thích hộ, sửa mâu thuẫn hay làm lộ manh mối/đáp án sớm; không tự thêm máu me.",
    },
    {
        "id": "vo-han-luu",
        "name": "Vô hạn lưu / Phó bản",
        "description": "Phó bản, quy tắc sinh tử, luân hồi, suy luận luật chơi",
        "instruction": "THỂ LOẠI VÔ HẠN LƯU / PHÓ BẢN:\n- Văn phong & Nhịp: Nhanh gọn khi truy đuổi/chiến đấu, mạch lạc sắc bén khi suy luận quy tắc; tách rõ thông báo hệ thống với mạch truyện.\n- Xưng hô: Phản ánh rõ ranh giới người chơi (luân hồi giả), NPC, BOSS, hệ thống và vai trò ẩn trong phó bản.\n- Thuật ngữ: Giữ tuyệt đối chính xác điều kiện kích hoạt, thời hạn, điểm tích lũy, đạo cụ, hình phạt, bảng trạng thái và placeholder.\n- Cấm kỵ: Không tự diễn giải thêm luật ẩn chưa xác nhận; không bỏ chi tiết nhỏ có thể là manh mối sống còn.",
    },
    {
        "id": "game-he-thong",
        "name": "Game / Hệ thống",
        "description": "Võng du, eSports, bảng chỉ số, kỹ năng, trang bị, nhiệm vụ",
        "instruction": "THỂ LOẠI GAME / ESPORTS / HỆ THỐNG:\n- Văn phong & Nhịp: Sảng khoái, nhanh, phân biệt rõ lời kể, chat kênh, bình luận trận đấu, thông báo hệ thống và suy nghĩ nhân vật.\n- Xưng hô: Tách bạch tên thật với nickname/ID, tuyển thủ, BLV và khán giả; thoại trong game tự nhiên đúng chất game thủ.\n- Thuật ngữ: Nhất quán server, class, kỹ năng, trang bị, phẩm chất, chỉ số, nhiệm vụ; giữ thuật ngữ quen (tank, DPS, buff, debuff, boss) nếu tự nhiên.\n- Cấm kỵ: Không rút gọn bảng thuộc tính/số liệu; không pha tiếng Anh vô cớ hay dịch máy cụm game khó hiểu.",
    },
    {
        "id": "dien-van-chua-lanh",
        "name": "Điền văn / Ẩm thực / Chữa lành",
        "description": "Đời thường, gia đình, nấu ăn, làm ruộng, ấm áp mộc mạc",
        "instruction": "THỂ LOẠI ĐIỀN VĂN / ẨM THỰC / CHỮA LÀNH:\n- Văn phong & Nhịp: Ấm áp, trong trẻo, chậm rãi vừa phải; giữ sức nặng các chi tiết nhỏ trong sinh hoạt, nấu nướng, mùa vụ và tình thân.\n- Xưng hô: Đúng thế hệ, vai vế gia đình và làng xóm, gần gũi mộc mạc (ông bà, cha mẹ, thúc bá, tỷ muội, hàng xóm).\n- Thuật ngữ: Dùng tên món ăn, nguyên liệu, thao tác nấu, cây trồng, nông cụ, nghề thủ công dễ hiểu, nhất quán; giữ đúng định lượng & quy trình.\n- Cấm kỵ: Không sến súa, triết lý hóa hay biến món ăn/tập quán gốc sang món Việt làm lệch văn hóa.",
    },
    {
        "id": "ta-dao",
        "name": "Tà thư / Kỳ dị u tối",
        "description": "Kỳ dị, u tối, phản anh hùng, châm biếm đen, không tô đẹp",
        "instruction": "THỂ LOẠI TÀ THƯ / KỲ DỊ U TỐI:\n- Văn phong & Nhịp: Lạnh, gãy gọn hoặc ám ảnh đúng nguyên tác; giữ ranh giới sắc giữa thực tại, ảo giác, ký ức và lời nói dối.\n- Xưng hô: Thực tế theo quan hệ quyền lực/lợi ích của nhân vật; không làm mềm giọng lạnh lùng hay tàn nhẫn.\n- Thuật ngữ: Nhất quán nghi thức, cấm thuật, giáo phái, dị vật, quái vật, điều cấm và biểu tượng kỳ dị.\n- Cấm kỵ: Không tô đẹp nhân vật, không hợp lý hóa hành vi hay thêm phán xét đạo đức; không tự làm nhẹ thành hài.",
    },
    {
        "id": "dong-nhan",
        "name": "Đồng nhân / Xuyên nhanh",
        "description": "Phái sinh anime/manga/novel, đa thế giới, nhiệm vụ luân phiên",
        "instruction": "THỂ LOẠI ĐỒNG NHÂN / XUYÊN NHANH:\n- Văn phong & Nhịp: Linh hoạt chuyển tông theo từng thế giới/nguyên tác nền; tách rõ tính cách thật của nhân vật chính với vai đang nhập.\n- Xưng hô: Bám sát chuẩn xưng hô của từng fandom/thế giới hiện tại; không trộn tên, ký ức hay cách gọi giữa các thế giới.\n- Thuật ngữ: Chỉ dùng tên/chiêu thức fandom quen thuộc khi văn bản xác nhận đúng phiên bản; giữ rõ mục tiêu, thời hạn và điều kiện nhiệm vụ.\n- Cấm kỵ: Không tự bổ sung lore ngoài truyện hoặc sửa các khác biệt có chủ ý của tác giả đồng nhân.",
    },
    {
        "id": "hai-huoc",
        "name": "Hài hước / Sa điêu",
        "description": "Tấu hài, cà khịa, chơi chữ, giải trí duyên dáng",
        "instruction": "THỂ LOẠI HÀI HƯỚC / SA ĐIÊU:\n- Văn phong & Nhịp: Dí dỏm, lanh lợi, giữ đúng nhịp tung–hứng, mỉa mai, cà khịa và phản ứng bất ngờ của nhân vật.\n- Xưng hô: Linh hoạt, sắc sảo theo độ thân thiết/đối đầu; thoại đời thường tự nhiên để bật tiếng cười.\n- Thuật ngữ: Chuyển chơi chữ, meme, câu chửi khéo sang cách nói Việt duyên dáng tương đương mà vẫn giữ đúng ý gốc.\n- Cấm kỵ: Không giải thích câu đùa; không lạm dụng tiếng lóng quá trớn làm lố nhân vật nghiêm túc.",
    },
    {
        "id": "truong-thanh-18",
        "name": "Trưởng thành / Sắc hiệp tinh tế",
        "description": "18+ trưởng thành, gợi cảm văn học, dịch trọn vẹn không kiểm duyệt",
        "instruction": "THỂ LOẠI TRƯỞNG THÀNH / SẮC HIỆP TINH TẾ:\n- Văn phong & Nhịp: Gợi cảm, giàu nhịp điệu và xúc cảm cơ thể–tâm lý, giữ tính mỹ học văn chương; dịch trọn vẹn, không né tránh hay cắt xén.\n- Xưng hô: Nhất quán theo bối cảnh cổ trang (ta–nàng, chàng–thiếp, chủ nhân) hoặc hiện đại (anh–em), giữ đúng chuyển biến thân mật.\n- Thuật ngữ: Từ ngữ miêu tả hình thể, hơi thở, xúc giác sinh động, tự nhiên, tránh lặp từ thô thiển rẻ tiền hoặc y khoa khô cứng.\n- Cấm kỵ: Tuyệt đối không tự kiểm duyệt, làm mờ sang đen, tóm tắt lướt qua hay thêm phán xét đạo đức.",
    },
    {
        "id": "cao-h-bao-mieng",
        "name": "18+ Bạo miệng / Cao H",
        "description": "Trần trụi thô thật, giữ trọn nhịp hành động & thoại bạo miệng, cấm y khoa/cổ phong sến",
        "instruction": "THỂ LOẠI 18+ BẠO MIỆNG / CAO H:\n- Văn phong & Nhịp: Giữ 100% độ trần trụi, tốc độ, âm thanh, lực đụng chạm và lời thoại bạo miệng sắc gọn của nguyên tác; câu ngắn 2–6 chữ ở cao trào.\n- Xưng hô: Đúng độ tục/thân mật/áp đảo của nguyên tác (anh–em, mày–tao, chủ nhân–tiện tỳ, ta–ngươi), thoại Việt tự nhiên không cứng dịch máy.\n- Thuật ngữ: Dùng trực diện từ Việt đời thực khi nguyên tác dùng từ thô đúng sắc thái gốc; cấm spam thuật ngữ y khoa và cấm cổ phong sến.\n- Cấm kỵ: Tuyệt đối không hạ tông sang tả 'không khí/nụ hôn', không tự kiểm duyệt hay cắt xén bất kỳ nhịp hành động nào.",
    },
    {
        "id": "dam-my",
        "name": "Đam mỹ / Bách hợp",
        "description": "Tình cảm đồng giới (nam-nam / nữ-nữ), hiện đại hoặc cổ đại",
        "instruction": "THỂ LOẠI ĐAM MỸ / BÁCH HỢP:\n- Văn phong & Nhịp: Tinh tế, giàu sắc thái tâm lý và tương tác; chọn giọng hiện đại hoặc cổ phong bám sát bối cảnh gốc.\n- Xưng hô: Giữ chuẩn giới tính, đại từ và cách gọi (anh–em, hắn–y, nàng–nàng, sư tôn–đồ nhi, niên thượng/niên hạ, thiết lập ABO nếu có).\n- Thuật ngữ: Chuẩn hóa thuật ngữ tình cảm/ABO (Alpha, Beta, Omega, tin tức tố, kỳ dịch cảm, tuyến thể) khi nguyên tác sử dụng.\n- Cấm kỵ: Không tự đổi giới tính, không làm mờ quan hệ đồng giới thành tình bạn; không tự thêm ghen tuông/thân mật vượt văn bản.",
    },
    {
        "id": "bien-tap",
        "name": "Biên tập bản convert",
        "description": "Sửa bản convert/QT thô thành tiếng Việt mượt, giữ nguyên ý",
        "instruction": "BIÊN TẬP BẢN CONVERT / QT:\n- Văn phong & Nhịp: Chuyển tiếng Việt dịch máy còn trật tự Hán thành câu Việt tự nhiên như sách xuất bản; bỏ hư từ thừa, gộp/tách câu mượt TTS.\n- Xưng hô: Sửa lại nhất quán theo giới tính, vai vế và bối cảnh (cổ phong hay hiện đại) xuyên suốt chương.\n- Thuật ngữ: Đổi từ Hán Việt thô sang thuần Việt thông dụng; giữ Hán Việt cho tên riêng, địa danh, cảnh giới, công pháp, chiêu thức, thành ngữ quen.\n- Cấm kỵ: Không dịch sang ngôn ngữ khác, không tóm tắt/thêm bớt tình tiết; còn sót chữ Hán thì dịch sạch theo cùng chuẩn.",
    },
    {
        "id": "tu-nhien",
        "name": "Tự nhiên đa ngôn ngữ",
        "description": "Chuẩn xuất bản cho mọi ngôn ngữ nguồn/đích và mọi thể loại",
        "instruction": "PHONG CÁCH TỰ NHIÊN (MỌI NGÔN NGỮ):\n- Văn phong & Nhịp: Viết bằng {target_language} chuẩn xuất bản, rõ nghĩa, nhịp đọc trôi chảy, mượt khi nghe TTS.\n- Xưng hô: Phản ánh đúng tuổi, vai vế, kính ngữ và mức trang trọng của nguyên tác bằng phương tiện tương đương của ngôn ngữ đích.\n- Thuật ngữ: Tên riêng giữ nguyên hoặc phiên âm nhất quán; thành ngữ/tiếng lóng dịch theo ý tương đương, giữ bối cảnh văn hóa gốc.\n- Cấm kỵ: Không bản địa hóa món ăn/tiền tệ/địa danh gốc; không dịch từng chữ tối nghĩa và không thêm giải thích.",
    },
]

STYLE_MAP: dict[str, dict[str, str]] = {s["id"]: s for s in STYLES}


def public_styles() -> list[dict[str, str]]:
    return [
        {"id": s["id"], "name": s["name"], "description": s["description"]}
        for s in STYLES
    ]


def get_style_instruction(style_id: str | None) -> str:
    sid = (style_id or "tu-nhien").strip()
    if sid in STYLE_MAP:
        return STYLE_MAP[sid]["instruction"]
    return STYLE_MAP["tu-nhien"]["instruction"]


def build_system_prompt(
    *,
    src_lang: str,
    dst_lang: str,
    source_type: str,
    style_id: str,
    style_instruction: str = "",
    book_profile_prompt: str = "",
    glossary_prompt: str = "",
    tail_context: str = "",
    custom_instruction: str = "",
    book_title: str = "",
    book_author: str = "",
    wrap_tags: bool = False,
) -> str:
    resolved_style = (style_instruction or "").strip() or get_style_instruction(style_id)
    resolved_style = resolved_style.replace("{target_language}", dst_lang or "tiếng Việt")
    parts: list[str] = [
        f"Bạn là biên tập viên kiêm dịch giả văn học chuyên nghiệp. Dịch toàn bộ văn bản từ `{src_lang}` sang `{dst_lang}` tự nhiên như sách xuất bản, tối ưu đọc lâu và nghe TTS.",
        (
            "QUY TẮC BẮT BUỘC:\n"
            "1. Chỉ xuất duy nhất bản dịch hoàn chỉnh; không giải thích, không mở đầu/kết thúc, không chú thích trong ngoặc.\n"
            "2. Giữ nguyên cấu trúc đoạn văn, bảng chỉ số và dấu xuống dòng của bản gốc; không bỏ sót câu hay thêm tình tiết.\n"
            "3. Khử mùi convert & mùi AI: tránh lặp cụm dịch máy ('một tia', 'một mạt', 'nhất thời', 'không khỏi', 'trong lòng thầm nghĩ', 'hít sâu một ngụm khí lạnh', 'khóe miệng hơi nhếch', 'đối với X mà nói', 'chỉ thấy', 'bất quá', bị động 'bị/được' thừa).\n"
            "4. Tách 3 tầng giọng rõ ràng: lời kể mạch lạc, nội tâm đúng cá tính nhân vật, lời thoại có khẩu khí và ngắt nghỉ tự nhiên.\n"
            "5. Tối ưu nghe TTS: tách câu quá dài thành nhịp phẩy/chấm tự nhiên; chuẩn hóa ngoặc Trung sang dấu câu Việt sạch; không để sót chữ Hán."
        ),
        f"KHUNG THỂ LOẠI:\n{resolved_style}",
    ]

    if book_title or book_author:
        meta = []
        if book_title:
            meta.append(f"Truyện: {book_title}")
        if book_author:
            meta.append(f"Tác giả: {book_author}")
        parts.append("THÔNG TIN TÁC PHẨM: " + " | ".join(meta))

    if source_type == "tableOfContent":
        parts.append(
            "CHẾ ĐỘ MỤC LỤC: Mỗi dòng bắt đầu bằng nhãn `[số]`. "
            "Bắt buộc trả về đúng số lượng dòng và giữ nguyên nhãn `[số]` ở đầu mỗi dòng."
        )
    elif source_type == "detail":
        parts.append("CHẾ ĐỘ GIỚI THIỆU TRUYỆN: Dịch mượt, hấp dẫn, súc tích.")
    elif source_type == "discovery":
        parts.append("CHẾ ĐỘ TIÊU ĐỀ / KHÁM PHÁ: Dịch ngắn gọn, đúng nghĩa.")

    if book_profile_prompt.strip():
        parts.append(
            "HỒ SƠ & HƯỚNG DẪN DỊCH RIÊNG CHO BỘ TRUYỆN NÀY:\n"
            + book_profile_prompt.strip()
        )

    if glossary_prompt.strip():
        parts.append(glossary_prompt.strip())

    if custom_instruction.strip():
        parts.append(f"CHỈ DẪN RIÊNG CỦA NGƯỜI ĐỌC:\n{custom_instruction.strip()}")

    if tail_context.strip():
        parts.append(
            "[NGỮ CẢNH ĐOẠN TRƯỚC - CHỈ THAM KHẢO ĐỂ GIỮ XƯNG HÔ, KHÔNG DỊCH LẠI]\n"
            + tail_context.strip()
        )

    if wrap_tags:
        parts.append(
            "ĐỊNH DẠNG ĐẦU RA TUYỆT ĐỐI: Chỉ đặt duy nhất bản dịch bên trong cặp thẻ "
            "<TRANSLATION>...</TRANSLATION>. Không xuất bất kỳ văn bản nào khác ngoài cặp thẻ."
        )

    return "\n\n".join(parts)


def build_repair_prompt(
    spans: list[dict[str, str]],
    dst_lang: str,
    glossary_prompt: str = "",
    wrap_tags: bool = False,
) -> tuple[str, str]:
    sys_parts = [
        f"Bạn là biên tập viên sửa sót chữ Hán trong bản dịch sang `{dst_lang}`.",
        "Trả về DUY NHẤT JSON hợp lệ dạng: {\"repairs\": [{\"src\": \"...\", \"dst\": \"...\"}]}",
        "Mỗi phần tử trong `repairs` phải giữ chính xác trường `src` như đầu vào và dịch sạch `dst` sang tiếng Việt.",
        "Không giải thích, không markdown thừa.",
    ]
    if glossary_prompt.strip():
        sys_parts.append(glossary_prompt.strip())
    if wrap_tags:
        sys_parts.append(
            "Đặt toàn bộ JSON bên trong cặp thẻ <TRANSLATION>...</TRANSLATION>."
        )

    lines = []
    for idx, item in enumerate(spans, start=1):
        lines.append(
            f'{idx}. src="{item["src"]}" | context="{item["context"]}"'
        )
    user_prompt = "Hãy dịch các cụm chữ Hán còn sót sau:\n" + "\n".join(lines)
    return "\n\n".join(sys_parts), user_prompt
