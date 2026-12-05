// home.js - tab tinh trang chu Project Gutenberg (khong fetch trang chu).
function execute() {
    return Response.success([
        { title: "Phổ biến", input: "/ebooks/search/?sort_order=downloads", script: "book.js" },
        { title: "Mới phát hành", input: "/ebooks/search/?sort_order=release_date", script: "book.js" },
        { title: "Tiểu thuyết", input: "/ebooks/search/?query=fiction&sort_order=downloads", script: "book.js" },
        { title: "Theo tên A-Z", input: "/ebooks/search/?sort_order=title", script: "book.js" }
    ]);
}
