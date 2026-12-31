function execute() {
    var tabs = [
        {title: "Hướng dẫn", input: "jjwxc_note", script: "gen.js"},
        {title: "Đăng nhập QR", type: "explore", input: "account", script: "qr.js"},
        {title: "❤️ 我的收藏", input: "favorites", script: "shelf.js"},
        {title: "💰 已购作品", input: "purchased", script: "purchased.js"},
        {title: "新书榜单", input: "https://app.jjwxc.org/androidapi/newDayList", script: "gen2.js"},
        {title: "VIP今日限免", input: "https://app.jjwxc.org/bookstore/getFullPage?channel=novelfree", script: "gen4.js"},
        {title: "完结高分", input: "https://www.jjwxc.net/topten.php?orderstr=20", script: "gen.js"},
        {title: "出版最新", input: "https://www.jjwxc.net/copyright.php?publisherid=2", script: "gen.js"}

    ];
    var ranks = [["yq", "言情"], ["dm", "纯爱"], ["tr", "衍生"], ["nocp_plus", "无CP"], ["bh", "百合"]];
    ranks.forEach(function (rank) { tabs.push({title: "百强榜·" + rank[1], input: rank[0], script: "rank.js"}); });
    tabs.push({title: "每日新文", input: "daily", script: "rank.js"});
    var authors = [];
    try { authors = JSON.parse(typeof FAVORITE_AUTHORS !== "undefined" ? String(FAVORITE_AUTHORS) : "[]"); } catch (e) {}
    var seen = {};
    if (Array.isArray(authors)) authors.forEach(function (value) {
        var match = /^(?:(.+?)::)?(\d+)$/.exec(String(value).trim());
        if (match && !seen[match[2]]) {
            seen[match[2]] = true;
            tabs.push({title: match[1] ? match[1].trim() : getAuthorName(match[2]), input: match[2], script: "author.js"});
        }
    });
    return Response.success(tabs);
}

function getAuthorName(id) {
    try {
        var response = fetch("https://app.jjwxc.org/androidapi/authorColumn?authorid=" + id, {
            headers: {"User-Agent": "okhttp/3.12.1", "versionCode": "486", "source": "android"},
            timeout: 5000
        });
        if (response.ok) {
            var json = response.json();
            if (String(json.authorId) === id && json.authorName) return String(json.authorName);
        }
    } catch (e) {}
    return "作者 " + id;
}
