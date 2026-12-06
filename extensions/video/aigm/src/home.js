// home.js — tab tinh trang chu Gimy (aigm.tv), khong fetch /.
// Tuong thich Rhino ES6: chi dung var/function.
load('config.js');

function execute() {
    return Response.success([
        { title: "最新更新", input: "/index.php/ajax/data?mid=1", script: "search.js" },
        { title: "電視劇", input: "/index.php/ajax/data?mid=1&tid=22", script: "search.js" },
        { title: "電影", input: "/index.php/ajax/data?mid=1&tid=21", script: "search.js" },
        { title: "動漫 · 綜藝", input: "/index.php/ajax/data?mid=1&tid=24", script: "search.js" },
        { title: "短劇", input: "/index.php/ajax/data?mid=1&tid=54", script: "search.js" },
        { title: "AI漫劇", input: "/index.php/ajax/data?mid=1&tid=58", script: "search.js" }
    ]);
}
