// home.js — tab tinh trang chu Gimy (gimyai.tw), khong fetch /.
// Tuong thich Rhino ES6: chi dung var/function.
load('config.js');

function execute() {
    return Response.success([
        { title: "最新更新", input: "/index.php/ajax/data?mid=1", script: "search.js" },
        { title: "電視劇", input: "/index.php/ajax/data?mid=1&tid=2", script: "search.js" },
        { title: "動漫", input: "/index.php/ajax/data?mid=1&tid=4", script: "search.js" },
        { title: "綜藝", input: "/index.php/ajax/data?mid=1&tid=29", script: "search.js" },
        { title: "短劇", input: "/index.php/ajax/data?mid=1&tid=34", script: "search.js" },
        { title: "AI漫劇", input: "/index.php/ajax/data?mid=1&tid=38", script: "search.js" }
    ]);
}
