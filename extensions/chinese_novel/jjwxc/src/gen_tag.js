load("auth.js");
load("crypto.js");
load("discovery.js");

function execute(url, page) {

    var type = "";
    var id = "";

    if (url.indexOf("bq=") !== -1) {
        type = "bq";
        id = url.split("bq=")[1].split("&")[0];
    }
    else if (url.indexOf("lx=") !== -1) {
        type = "lx";
        id = url.split("lx=")[1].split("&")[0];
    }
    else if (url.indexOf("::::") !== -1) {
        var arr = url.split("::::");
        id = arr[1];
        type = arr[2];
    }

    if (!type || !id) {
        return Response.success([]);
    }

    var currentPage = Math.max(1, parseInt(String(page || "").replace(/^old:/, ""), 10) || 1);
    var offset = (currentPage - 1) * 20;

    var explicitChannel = url.match(/(?:^|&)xx=(0|1|2|3|5|6)(?:&|$)/);
    var xx = explicitChannel ? Number(explicitChannel[1]) : 0;

    // tagsSearchV1 does not apply xx or lx filters.
    var useTags = type === "bq" && id !== "0" && !xx;
    if (useTags && !/^old:/.test(page)) {
        var tags = jjSearch526("tagsSearchV1", {
            versionCode: "526", liketag: id, customized_id: "0", page: String(currentPage),
            token: jjToken(), sortType: "4", filterFav: "0"
        });
        if (tags && (tags.items.length || currentPage > 1)) return jjSearchPage(tags, currentPage, "");
        if (currentPage > 1) return Response.error("Không tải được trang thẻ tiếp theo.");
    }

    var api = "https://app.jjwxc.org/search/getSearchForKeyWords"
        + "?versionCode=313"
        + "&offset=" + offset
        + "&limit=20"
        + "&removetags=0"
        + "&fw=0"
        + "&yc=0"
        + "&xx=" + xx
        + "&sd=0"
        + "&fg=0"
        + "&mainview=0"
        + "&fbsj=0"
        + "&collectionTypes=ors"
        + "&isfinish=0"
        + "&sortType=0"
        + "&token=" + encodeURIComponent(jjToken())
        + "&" + type + "=" + id;

    var response = fetch(api, {
        headers: {
            "User-Agent": "okhttp/3.12.1",
            "versionCode": "313",
            "Accept": "application/json"
        }
    });

    if (!response || !response.ok) {
        return Response.success([]);
    }

    var json = JSON.parse(response.text());
    var list = [];

    if (json.data) {
        list = json.data.items || json.data.searchList || [];
    } else if (json.items || json.searchList) {
        list = json.items || json.searchList || [];
    }

    if (!list || list.length === 0) {
        return Response.success([]);
    }

    var data = [];

    for (var i = 0; i < list.length; i++) {

        var item = list[i];
        if (!item) continue;

        var name =
            item.novelName ||
            item.novelname ||
            item.name ||
            item.title ||
            "";

        var author =
            item.authorName ||
            item.authorname ||
            item.author ||
            "";

        var novelId =
            item.novelId ||
            item.novelid ||
            item.id ||
            item.nid ||
            "";

        var cover =
            item.cover ||
            item.image ||
            item.pic ||
            item.novelCover ||
            "";

        if (cover && cover.indexOf("//") === 0) {
            cover = "https:" + cover;
        }

        if (cover) {
            cover = "https://images.weserv.nl/?url="
                + encodeURIComponent(cover)
                + "&output=jpg&w=300";
        }

        if (name && novelId) {
            data.push({
                name: name,
                detail: author,
                cover: cover,
                link: "https://www.jjwxc.net/onebook.php?novelid=" + novelId,
                host: "https://www.jjwxc.net"
            });
        }
    }

    var totalPages = json.data && json.data.total_page;
    var hasNext = totalPages !== undefined ? currentPage < Number(totalPages) : list.length === 20;
    return Response.success(data, hasNext ? (useTags ? "old:" : "") + (currentPage + 1) : "");
}
