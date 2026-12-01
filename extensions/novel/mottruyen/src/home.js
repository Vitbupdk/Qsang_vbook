// home.js — cac tab trang chu tinh cho mottruyen.app (khong fetch).
function execute() {
    return Response.success([
        { title: "Truyện mới", input: "collection:NEW", script: "book.js" },
        { title: "Truyện hot", input: "collection:POPULAR", script: "book.js" },
        { title: "Truyện full", input: "collection:FULL", script: "book.js" },
        { title: "Tất cả truyện", input: "collection:SEARCH", script: "book.js" }
    ]);
}
