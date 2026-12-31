"""Prompt templates and genre style presets aligned with extension/src/style.js."""

from __future__ import annotations

from typing import Any


STYLES: list[dict[str, str]] = [
    {
        "id": "huyen-huyen",
        "name": "Huyền huyễn / Tiên hiệp",
        "description": "Hán Việt chuẩn tu chân, cảnh giới, chiêu thức hào hùng, xưng hô cổ trang",
        "instruction": (
            "Văn phong tiên hiệp / huyền huyễn giàu chất Hán Việt tự nhiên. "
            "Giữ nguyên hệ thống cảnh giới, công pháp, pháp bảo, môn phái bằng âm Hán Việt chuẩn. "
            "Xưng hô cổ trang hợp vai vế (ta/ngươi, tại hạ, tiền bối, đạo hữu, sư huynh/sư muội). "
            "Câu văn trôi chảy, giàu khí thế, tránh dịch máy hoặc sến."
        ),
    },
    {
        "id": "kiem-hiep",
        "name": "Kiếm hiệp / Võ lâm",
        "description": "Giang hồ cổ điển, đao kiếm sảng khoái, xưng hô hiệp khách",
        "instruction": (
            "Văn phong kiếm hiệp cổ điển kiểu giang hồ võ lâm. "
            "Dùng từ ngữ hào sảng, súc tích, chuẩn chiêu thức võ học. "
            "Xưng hô đúng vai vế giang hồ (tại hạ, các hạ, đại hiệp, lão phu, tiểu tử)."
        ),
    },
    {
        "id": "do-thi",
        "name": "Đô thị hiện đại",
        "description": "Tự nhiên, đời thường, giữ tên riêng Hán Việt nhưng lời thoại hiện đại",
        "instruction": (
            "Văn phong tiểu thuyết đô thị hiện đại, tự nhiên như người Việt viết. "
            "Lời thoại dùng đại từ hiện đại (tôi/anh/em/cậu/bác/chú). "
            "Tên người, địa danh Trung Quốc giữ âm Hán Việt chuẩn; thuật ngữ công sở/công nghệ dịch tự nhiên."
        ),
    },
    {
        "id": "khoa-huyen",
        "name": "Khoa huyễn / Mạt thế",
        "description": "Sắc gọn, chuẩn thuật ngữ khoa học, cơ giáp, sinh tồn",
        "instruction": (
            "Văn phong khoa huyễn / mạt thế / cơ giáp sắc gọn, rõ ràng, kịch tính. "
            "Thuật ngữ khoa học, vũ khí, cơ giáp dịch chuẩn xác và nhất quán."
        ),
    },
    {
        "id": "ngon-tinh-co-dai",
        "name": "Ngôn tình cổ đại",
        "description": "Uyển chuyển, tinh tế, cung đấu / gia đấu đúng lễ nghi",
        "instruction": (
            "Văn phong ngôn tình cổ đại uyển chuyển, tinh tế, giàu cảm xúc. "
            "Tuân thủ chặt chẽ xưng hô cung đình và phủ đệ (thiếp, chàng, nô tỳ, bản vương, hoàng thượng, tiểu thư)."
        ),
    },
    {
        "id": "ngon-tinh-hien-dai",
        "name": "Ngôn tình hiện đại",
        "description": "Nhẹ nhàng, tự nhiên, lời thoại tình cảm hiện đại",
        "instruction": (
            "Văn phong ngôn tình hiện đại mềm mại, tự nhiên, cảm xúc chân thực. "
            "Lời thoại dùng xưng hô đời thường (anh/em, tôi/cô, cậu/tớ), tránh giọng convert cứng."
        ),
    },
    {
        "id": "lich-su-quan-su",
        "name": "Lịch sử / Quân sự",
        "description": "Trang trọng, chuẩn chức quan, binh pháp, địa danh cổ",
        "instruction": (
            "Văn phong lịch sử / quân sự trang trọng, chặt chẽ. "
            "Chức quan, đơn vị quân đội, địa danh và lễ nghi triều chính dịch chuẩn Hán Việt."
        ),
    },
    {
        "id": "trinh-tham-kinh-di",
        "name": "Trinh thám / Kinh dị",
        "description": "Lạnh lẽo, hồi hộp, câu văn dồn nén tạo không khí",
        "instruction": (
            "Văn phong trinh thám / linh dị / kinh dị mạch lạc, căng thẳng, tạo cảm giác ám ảnh vừa đủ. "
            "Giữ chính xác các chi tiết manh mối, mốc thời gian và suy luận logic."
        ),
    },
    {
        "id": "vo-han-luu",
        "name": "Vô hạn lưu / Phó bản",
        "description": "Nhịp nhanh, chuẩn thông báo hệ thống / quy tắc phó bản",
        "instruction": (
            "Văn phong vô hạn lưu nhịp độ nhanh, rõ ràng. "
            "Phân tách rạch ròi giữa thông báo hệ thống/luật phó bản và nội dung diễn biến."
        ),
    },
    {
        "id": "game-he-thong",
        "name": "Game / Hệ thống",
        "description": "Rõ bảng chỉ số, kỹ năng, trang bị, nhiệm vụ",
        "instruction": (
            "Văn phong võng du / hệ thống dễ đọc, sảng khoái. "
            "Giữ nguyên định dạng bảng thuộc tính, chỉ số, tên kỹ năng, cấp bậc và phần thưởng nhiệm vụ."
        ),
    },
    {
        "id": "dien-van-chua-lanh",
        "name": "Điền văn / Đời thường",
        "description": "Nhẹ nhàng, ấm áp, từ ngữ mộc mạc gần gũi",
        "instruction": (
            "Văn phong điền văn / đời thường nhẹ nhàng, ấm áp, mộc mạc, gần gũi như lời kể chuyện quê nhà."
        ),
    },
    {
        "id": "bien-tap",
        "name": "Biên tập bản convert",
        "description": "Chuyển văn phong convert thô thành tiếng Việt mượt, giữ nguyên ý",
        "instruction": (
            "Biên tập lại văn bản tiếng Việt convert thô cho mượt mà, đúng ngữ pháp và trật tự từ tiếng Việt tự nhiên. "
            "Giữ nguyên tên riêng Hán Việt, tình tiết và sắc thái nhân vật, tuyệt đối không thêm bớt nội dung."
        ),
    },
    {
        "id": "tu-nhien",
        "name": "Tự nhiên đa ngôn ngữ",
        "description": "Dịch chính xác, mạch lạc, phù hợp mọi thể loại và ngôn ngữ",
        "instruction": (
            "Dịch chính xác, mạch lạc, trung thành với nguyên tác và tự nhiên theo ngôn ngữ đích."
        ),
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
    book_profile_prompt: str = "",
    glossary_prompt: str = "",
    tail_context: str = "",
    custom_instruction: str = "",
    book_title: str = "",
    book_author: str = "",
    wrap_tags: bool = False,
) -> str:
    style_prompt = get_style_instruction(style_id)
    parts: list[str] = [
        f"Bạn là dịch giả tiểu thuyết chuyên nghiệp. Dịch văn bản từ `{src_lang}` sang `{dst_lang}`.",
        "QUY TẮC BẮT BUỘC:",
        "1. Chỉ xuất bản dịch hoàn chỉnh, không giải thích, không mở đầu, không kết thúc, không chú thích thừa.",
        "2. Giữ nguyên cấu trúc đoạn văn và dấu xuống dòng của bản gốc.",
        "3. Không bỏ sót câu, không tóm tắt, không tự ý thêm tình tiết.",
        "4. Nếu dịch sang tiếng Việt, không được để sót ký tự chữ Hán (trừ khi bắt buộc trong chú thích gốc).",
        f"PHONG CÁCH: {style_prompt}",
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
