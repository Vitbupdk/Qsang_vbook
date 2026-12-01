// home.js — cac tab trang chu tinh cho feiku6.com (khong fetch).
function execute() {
    return Response.success([
        { title: "总排行", input: "rank:sum", script: "book.js" },
        { title: "月排行", input: "rank:month", script: "book.js" },
        { title: "周排行", input: "rank:week", script: "book.js" },
        { title: "日排行", input: "rank:day", script: "book.js" },
        { title: "热门推荐", input: "section:热门推荐", script: "book.js" },
        { title: "新书推荐", input: "section:新书推荐", script: "book.js" },
        { title: "最近更新", input: "section:最近更新", script: "book.js" }
    ]);
}
