load('core_cfg.js');
load('core_styles.js');

function execute() {
    var styles = CoreStyles.getAll();
    var seen = {};
    for (var i = 0; i < styles.length; i++) seen[styles[i].id] = 1;

    var br = CoreCfg.readCachedBridgeStyles();
    for (var j = 0; j < br.length; j++) {
        if (!seen[br[j].id]) { seen[br[j].id] = 1; styles.push(br[j]); }
    }

    try {
        if (typeof localDatabase !== "undefined" && localDatabase && typeof localDatabase.list === "function") {
            var rows = localDatabase.list("", "translation_prompts") || [];
            for (var r = 0; r < rows.length; r++) {
                var id = String(rows[r].key || "").trim();
                if (!id || seen[id]) continue;
                var val = String(rows[r].value || "").replace(/\s+/g, " ").trim();
                styles.push({
                    id: id,
                    name: id,
                    description: val ? ("Tùy chỉnh: " + val.substring(0, 120)) : "Prompt tùy chỉnh"
                });
                seen[id] = 1;
            }
        }
    } catch (e) {}

    return Response.success(styles);
}
