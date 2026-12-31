// home.js — tab tinh khong fetch (AGENTS.md 3.7).
function execute() {
    return Response.success([
        { title: "Mới cập nhật", input: "/moi-cap-nhat.html", script: "search.js" },
        { title: "Truyện Full", input: "/truyen-full.html", script: "search.js" },
        { title: "Truyện Audio", input: "/truyen-audio", script: "search.js" },
        { title: "Tiên Hiệp", input: "/tien-hiep", script: "search.js" }
    ]);
}
