// home.js — cac tab trang chu (chi tra tab tinh, KHONG fetch — quy tac 9).
// 23 tab video = dung 23 muc duoc phep (Anh chot mo lai 23/11 16:46,
// task 254; 4 muc phim truong xep truoc) + 1 tab Phim ngan (short-dramas,
// them 23/11); moi tab tro ve search.js voi input la duong dan danh sach
// cua API. KHONG co muc bai dang (3/12/26) va muc da tat (11/29) — xem
// dau file helper.js. Khong can nap file nao vi home.js khong fetch gi ca.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "麻豆传媒", input: "/api/v1/videos?categoryId=9", script: "search.js" },
        { title: "麻豆原创AI", input: "/api/v1/videos?categoryId=6", script: "search.js" },
        { title: "麻豆x性吧联合原创", input: "/api/v1/videos?categoryId=10", script: "search.js" },
        { title: "AV - 中文字幕", input: "/api/v1/videos?categoryId=2", script: "search.js" },
        { title: "国产自拍（最新更新）", input: "/api/v1/videos?categoryId=1", script: "search.js" },
        { title: "探花大神", input: "/api/v1/videos?categoryId=4", script: "search.js" },
        { title: "91大神", input: "/api/v1/videos?categoryId=7", script: "search.js" },
        { title: "AV - 无码流出", input: "/api/v1/videos?categoryId=8", script: "search.js" },
        { title: "清纯少女", input: "/api/v1/videos?categoryId=13", script: "search.js" },
        { title: "重口调教", input: "/api/v1/videos?categoryId=14", script: "search.js" },
        { title: "直播大秀", input: "/api/v1/videos?categoryId=15", script: "search.js" },
        { title: "网红主播", input: "/api/v1/videos?categoryId=16", script: "search.js" },
        { title: "媚黑母狗", input: "/api/v1/videos?categoryId=17", script: "search.js" },
        { title: "白虎少女", input: "/api/v1/videos?categoryId=18", script: "search.js" },
        { title: "黑料吃瓜", input: "/api/v1/videos?categoryId=19", script: "search.js" },
        { title: "破解偷拍", input: "/api/v1/videos?categoryId=20", script: "search.js" },
        { title: "反差母狗", input: "/api/v1/videos?categoryId=21", script: "search.js" },
        { title: "白虎嫩妹", input: "/api/v1/videos?categoryId=22", script: "search.js" },
        { title: "家庭乱伦", input: "/api/v1/videos?categoryId=23", script: "search.js" },
        { title: "熟女偷情", input: "/api/v1/videos?categoryId=24", script: "search.js" },
        { title: "网黄原创", input: "/api/v1/videos?categoryId=25", script: "search.js" },
        { title: "每日更新", input: "/api/v1/videos?categoryId=27", script: "search.js" },
        { title: "世界杯专栏", input: "/api/v1/videos?categoryId=28", script: "search.js" },
        { title: "Phim ngắn", input: "/api/v1/short-dramas?productId=1&sortBy=heat", script: "search.js" }
    ]);
}
