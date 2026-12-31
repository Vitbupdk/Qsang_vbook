function execute() {
    var genres = [["短片", 10104], ["剧情", 10050], ["喜剧", 10051], ["爱情", 10052], ["动作", 10053], ["恐怖", 10054], ["科幻", 10023], ["犯罪", 10055], ["惊悚", 10056], ["悬疑", 10057], ["奇幻", 10018], ["战争", 10058], ["动画", 10059], ["传记", 10060], ["家庭", 10061], ["歌舞", 10062], ["历史", 10033], ["冒险", 10032], ["纪实", 10063], ["灾难", 10064], ["漫画改", 10011], ["小说改", 10012]];
    var areas = [["中国大陆", 1], ["中国港台", "6,7"], ["美国", 3], ["日本", 2], ["韩国", 8], ["法国", 9], ["英国", 4], ["德国", 15], ["泰国", 10], ["意大利", 35], ["西班牙", 13], ["其他", "5,11,12,14,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,58,59,60,61,62,63,64,65,66,67,68,69,70"]];
    var result = [];
    var series = [["番剧", 1], ["电影", 2], ["纪录片", 3], ["国创", 4], ["电视剧", 5], ["综艺", 7]];
    series.forEach(function (item) {
        result.push({ title: item[0], input: "series:" + item[1], script: "browse.js" });
        result.push({ title: "排行榜 · " + item[0], input: "seriesRank:" + item[1], script: "browse.js" });
    });
    var regions = [["动画", 1], ["音乐", 3], ["舞蹈", 129], ["游戏", 4], ["科技", 36], ["生活", 160], ["鬼畜", 119], ["时尚", 155], ["娱乐", 5], ["影视", 181]];
    regions.forEach(function (item) {
        result.push({ title: "视频榜 · " + item[0], input: "rank:" + item[1], script: "browse.js" });
    });
    result.push({ title: "全部电影", input: "index:order=2", script: "search.js" });
    function addFilters(prefix, key, items) {
        items.forEach(function (item) {
            result.push({ title: prefix + item[0], input: "index:order=2&" + key + "=" + encodeURIComponent(String(item[1])), script: "search.js" });
        });
    }
    addFilters("", "style_id", genres);
    addFilters("地区 · ", "area", areas);
    var years = [];
    for (var year = new Date().getFullYear(); year >= 2016; year--) {
        years.push([String(year), "[" + year + "-01-01 00:00:00," + (year + 1) + "-01-01 00:00:00)"]);
    }
    var ranges = [["2015–2010", 2010, 2016], ["2009–2005", 2005, 2010], ["2004–2000", 2000, 2005], ["90年代", 1990, 2000], ["80年代", 1980, 1990], ["1980年以前", "", 1980]];
    ranges.forEach(function (item) {
        years.push([item[0], "[" + (item[1] ? item[1] + "-01-01 00:00:00" : "") + "," + item[2] + "-01-01 00:00:00)"]);
    });
    addFilters("年份 · ", "release_date", years);
    addFilters("付费类型 · ", "season_status", [["免费", 1], ["付费", "2,6"], ["大会员", "4,6"]]);
    return Response.success(result);
}
