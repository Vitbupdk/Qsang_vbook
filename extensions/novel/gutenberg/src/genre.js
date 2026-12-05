// genre.js - danh muc chu de pho bien cua Project Gutenberg (tab tinh).
function execute() {
    return Response.success([
        { title: "Fiction", input: "/ebooks/search/?query=fiction&sort_order=downloads", script: "book.js" },
        { title: "Adventure", input: "/ebooks/search/?query=adventure&sort_order=downloads", script: "book.js" },
        { title: "Fantasy", input: "/ebooks/search/?query=fantasy&sort_order=downloads", script: "book.js" },
        { title: "Science Fiction", input: "/ebooks/search/?query=science+fiction&sort_order=downloads", script: "book.js" },
        { title: "Mystery & Detective", input: "/ebooks/search/?query=mystery&sort_order=downloads", script: "book.js" },
        { title: "Romance", input: "/ebooks/search/?query=romance&sort_order=downloads", script: "book.js" },
        { title: "Horror & Ghost", input: "/ebooks/search/?query=horror&sort_order=downloads", script: "book.js" },
        { title: "Historical Fiction", input: "/ebooks/search/?query=historical+fiction&sort_order=downloads", script: "book.js" },
        { title: "Short Stories", input: "/ebooks/search/?query=short+stories&sort_order=downloads", script: "book.js" },
        { title: "Children", input: "/ebooks/search/?query=children&sort_order=downloads", script: "book.js" },
        { title: "Poetry", input: "/ebooks/search/?query=poetry&sort_order=downloads", script: "book.js" },
        { title: "Drama", input: "/ebooks/search/?query=drama&sort_order=downloads", script: "book.js" },
        { title: "Philosophy", input: "/ebooks/search/?query=philosophy&sort_order=downloads", script: "book.js" },
        { title: "History", input: "/ebooks/search/?query=history&sort_order=downloads", script: "book.js" },
        { title: "Biography", input: "/ebooks/search/?query=biography&sort_order=downloads", script: "book.js" },
        { title: "Humor", input: "/ebooks/search/?query=humor&sort_order=downloads", script: "book.js" }
    ]);
}
