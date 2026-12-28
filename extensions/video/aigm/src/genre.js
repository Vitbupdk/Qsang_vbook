// genre.js — danh sach the loai da xac minh cua Gimy (gimyai.tw MacCMS ajax/data).
// Tuong thich Rhino ES6: chi dung var/function.
load('config.js');

function execute() {
    return Response.success([
        { title: "電視劇", input: "/index.php/ajax/data?mid=1&tid=2", script: "search.js" },
        { title: "陸劇", input: "/index.php/ajax/data?mid=1&tid=13", script: "search.js" },
        { title: "韓劇", input: "/index.php/ajax/data?mid=1&tid=20", script: "search.js" },
        { title: "日劇", input: "/index.php/ajax/data?mid=1&tid=15", script: "search.js" },
        { title: "台劇", input: "/index.php/ajax/data?mid=1&tid=14", script: "search.js" },
        { title: "港劇", input: "/index.php/ajax/data?mid=1&tid=21", script: "search.js" },
        { title: "動漫", input: "/index.php/ajax/data?mid=1&tid=4", script: "search.js" },
        { title: "綜藝", input: "/index.php/ajax/data?mid=1&tid=29", script: "search.js" },
        { title: "短劇", input: "/index.php/ajax/data?mid=1&tid=34", script: "search.js" },
        { title: "AI漫劇", input: "/index.php/ajax/data?mid=1&tid=38", script: "search.js" }
    ]);
}
