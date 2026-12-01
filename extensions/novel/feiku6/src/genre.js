// genre.js — 6 nhom the loai SSR tren trang chu feiku6.com (khong bi Geetest).
function execute() {
    return Response.success([
        { title: "中文经典", input: "section:中文经典", script: "book.js" },
        { title: "经典名著", input: "section:经典名著", script: "book.js" },
        { title: "言情穿越", input: "section:言情穿越", script: "book.js" },
        { title: "悬疑推理", input: "section:悬疑推理", script: "book.js" },
        { title: "影视原著", input: "section:影视原著", script: "book.js" },
        { title: "金庸作品集", input: "section:金庸作品集", script: "book.js" }
    ]);
}
