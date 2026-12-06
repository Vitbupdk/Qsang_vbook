// genre.js - danh sach the loai da xac minh cua Gimy (MacCMS ajax/data).
// Tuong thich Rhino ES6: chi dung var/function.
load('config.js');

function execute() {
    return Response.success([
        { title: "電視劇", input: "/index.php/ajax/data?mid=1&tid=22", script: "search.js" },
        { title: "韓劇", input: "/index.php/ajax/data?mid=1&tid=40", script: "search.js" },
        { title: "電影", input: "/index.php/ajax/data?mid=1&tid=21", script: "search.js" },
        { title: "劇情片", input: "/index.php/ajax/data?mid=1&tid=31", script: "search.js" },
        { title: "動漫", input: "/index.php/ajax/data?mid=1&tid=24", script: "search.js" },
        { title: "綜藝", input: "/index.php/ajax/data?mid=1&tid=49", script: "search.js" },
        { title: "短劇網微劇", input: "/index.php/ajax/data?mid=1&tid=54", script: "search.js" },
        { title: "AI漫劇", input: "/index.php/ajax/data?mid=1&tid=58", script: "search.js" }
    ]);
}
