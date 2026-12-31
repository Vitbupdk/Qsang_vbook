// settings.js — dynamic config sinh 8 slot tuy bien tab Trang chu cho VOZ Forum.
// Tach rieng khoi config.js de tranh dung thu vien dung chung (runtime.md).
load('config.js');

function execute() {
    var boards = loadBoards(false) || [];
    var catalog = tabCatalog(boards);
    var values = [NO_TAB];
    for (var i = 0; i < catalog.length; i++) {
        values.push(catalog[i].label);
    }

    var cfg = {};
    for (var slot = 1; slot <= TAB_SLOTS; slot++) {
        cfg["home_tab_" + slot] = {
            title: "Tab " + slot,
            default: slotDefault(slot),
            values: values,
            mode: "select"
        };
    }
    return Response.success(cfg);
}
