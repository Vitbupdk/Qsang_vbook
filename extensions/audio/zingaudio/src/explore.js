// explore.js — bo cuc trang Kham pha dung section song song (khong chan UI).
function execute() {
    return Response.success([
        {
            id: "latest",
            type: "horizontal_list",
            title: "Mới cập nhật",
            script: "search.js",
            input: "/moi-cap-nhat.html",
            more: { type: "list", name: "Mới cập nhật", script: "search.js", input: "/moi-cap-nhat.html" }
        },
        {
            id: "full",
            type: "grid",
            title: "Truyện Audio Full",
            script: "search.js",
            input: "/truyen-full.html",
            more: { type: "list", name: "Truyện Full", script: "search.js", input: "/truyen-full.html" }
        }
    ]);
}
