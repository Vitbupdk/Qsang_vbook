// genre.js — danh sach the loai (tag) cua 91成人短剧 (tab tinh, khong fetch).
// Tag lay tu /biaoqian/ (xep theo luot dung). Khong dua tag luanlun (乱伦)
// va muzi (母子) vao danh sach — theo quyet dinh pham vi giong nguon 2048ai.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
function execute() {
    return Response.success([
        { title: "AI短剧", input: "/biaoqian/aiduanju/", script: "search.js" },
        { title: "高颜值", input: "/biaoqian/gaoyanzhi/", script: "search.js" },
        { title: "剧情", input: "/biaoqian/juqing/", script: "search.js" },
        { title: "女神", input: "/biaoqian/nvshen/", script: "search.js" },
        { title: "都市", input: "/biaoqian/doushi/", script: "search.js" },
        { title: "逆袭", input: "/biaoqian/nixi/", script: "search.js" },
        { title: "现代", input: "/biaoqian/xiandai/", script: "search.js" },
        { title: "古装", input: "/biaoqian/guzhuang/", script: "search.js" },
        { title: "爱情", input: "/biaoqian/aiqing/", script: "search.js" },
        { title: "豪门", input: "/biaoqian/haomen/", script: "search.js" },
        { title: "悬疑", input: "/biaoqian/xuanyi/", script: "search.js" },
        { title: "职场", input: "/biaoqian/zhichang/", script: "search.js" },
        { title: "清纯", input: "/biaoqian/qingchun/", script: "search.js" },
        { title: "先婚后爱", input: "/biaoqian/xianhunhouai/", script: "search.js" }
    ]);
}
