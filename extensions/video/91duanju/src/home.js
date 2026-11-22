// home.js — cac tab trang chu 91成人短剧 (tab tinh, KHONG fetch).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "Mới nhất", input: "/duanju/", script: "search.js" },
        { title: "Hot nhất", input: "/duanju/?sort=hot", script: "search.js" }
    ]);
}
