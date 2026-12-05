// home.js - tab tinh trang chu Project Gutenberg (khong fetch truc tiep).
function execute() {
    return Response.success([
        { title: "Phổ biến nhất", input: "/ebooks/search/?sort_order=downloads", script: "book.js" },
        { title: "Mới phát hành", input: "/ebooks/search/?sort_order=release_date", script: "book.js" },
        { title: "Top 100", input: "/browse/scores/top", script: "book.js" },
        { title: "Theo tên A-Z", input: "/ebooks/search/?sort_order=title", script: "book.js" },
        { title: "Khoa học viễn tưởng", input: "/ebooks/search/?query=science+fiction&sort_order=downloads", script: "book.js" },
        { title: "Trinh thám", input: "/ebooks/search/?query=mystery+detective&sort_order=downloads", script: "book.js" },
        { title: "Kinh dị & Gothic", input: "/ebooks/search/?query=horror+gothic&sort_order=downloads", script: "book.js" },
        { title: "Lãng mạn", input: "/ebooks/search/?query=romance&sort_order=downloads", script: "book.js" }
    ]);
}
