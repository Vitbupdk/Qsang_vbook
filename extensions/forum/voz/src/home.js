// home.js — tra cac tab trang chu theo cau hinh settings.js.
// Giu duong zero-fetch mac dinh (AGENTS.md 3.7): chi fetch danh sach board khi
// nguoi dung chon mot tab khong nam trong FIXED_TABS.
load('config.js');

function execute() {
    var wanted = [];
    var needsBoards = false;
    var i;
    for (i = 1; i <= TAB_SLOTS; i++) {
        var val = slotValue(i);
        if (!val || val === NO_TAB) continue;
        wanted.push(val);
        if (!isFixedTabLabel(val)) {
            needsBoards = true;
        }
    }

    var boards = needsBoards ? (loadBoards(false) || []) : [];
    var catalog = tabCatalog(boards);
    var byLabel = {};
    for (i = 0; i < catalog.length; i++) {
        byLabel[catalog[i].label] = catalog[i];
    }

    var tabs = [];
    var seen = {};
    for (i = 0; i < wanted.length; i++) {
        var label = wanted[i];
        var item = byLabel[label];
        if (!item || seen[item.input]) continue;
        seen[item.input] = true;
        tabs.push({
            title: item.title,
            input: item.input,
            script: item.script
        });
    }

    if (tabs.length === 0) {
        tabs.push({
            title: FIXED_TABS[0].title,
            input: FIXED_TABS[0].input,
            script: FIXED_TABS[0].script
        });
    }
    return Response.success(tabs);
}
