function execute() {
    return Response.success([
        { id: "zh-CN", name: "Tiếng Trung (Giản thể)" },
        { id: "zh-TW", name: "Tiếng Trung (Phồn thể)" },
        { id: "zh", name: "Tiếng Trung" },
        { id: "vi", name: "Tiếng Việt" },
        { id: "vi-convert", name: "Việt Convert (Biên tập mượt)", type: "from" },
        { id: "en", name: "Tiếng Anh" },
        { id: "ja", name: "Tiếng Nhật" },
        { id: "ko", name: "Tiếng Hàn" }
    ]);
}
