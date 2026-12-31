load('shared.js');
function execute(input, page) {
    if (input !== "folders") {
        return Response.success([
            { id: "all_saved", type: "chip", items: [{ name: "全部收藏", action: { type: "list", name: "全部收藏", script: "saved.js", input: "" } }] },
            { id: "folders", type: "list", title: "收藏夹", script: "folders.js", input: "folders" }
        ]);
    }

    var browser = null;
    try {
        var cursor = String(page || "0");
        if (!/^\d+$/.test(cursor)) return Response.error("Trang thư mục không hợp lệ. Hãy tải lại tab.");

        browser = dyBrowser(DY_BASE + "/user/self");
        sleep(2500);
        dyVerifySession(browser);
        var result = dyApi(browser, "/aweme/v1/web/collects/list/?device_platform=webapp&aid=6383&channel=channel_pc_web&count=20&cursor=" + encodeURIComponent(cursor));
        var more = result.has_more === true || Number(result.has_more) === 1;
        if (result.collects_list === null && !more) return Response.success([], "");
        if (!Array.isArray(result.collects_list)) return Response.error("Douyin chưa trả danh sách thư mục hợp lệ.");

        var folders = [], seen = {};
        result.collects_list.forEach(function (folder) {
            if (!folder) return;
            var id = String(folder.collects_id_str || ""), name = String(folder.collects_name || "").trim();
            if (!/^\d+$/.test(id) || !name || seen[id]) return;
            seen[id] = true;
            var covers = folder.collects_cover && folder.collects_cover.url_list;
            folders.push({
                name: name, link: DY_BASE + "/user/self?collects_id=" + id,
                cover: covers && covers.length ? String(covers[0]) : "",
                description: folder.total_number == null ? "" : String(folder.total_number) + " 项",
                action: { type: "list", name: name, script: "saved.js", input: "folder:" + id }
            });
        });
        var next = String(result.cursor == null ? "" : result.cursor);
        return Response.success(folders, more && /^\d+$/.test(next) && next !== cursor ? next : "");
    } catch (e) { return Response.error(String(e)); }
    finally { if (browser) browser.close(); }
}
