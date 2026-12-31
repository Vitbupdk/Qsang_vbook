load('helper.js');

function readCustomDbStyles() {
    var out = [];
    try {
        if (typeof localDatabase === "undefined" || !localDatabase) {
            return out;
        }
        var info = safeGetBookInfo();
        var bookId = info ? info.id : "";
        var rows = null;
        if (typeof localDatabase.getAll === "function") {
            rows = localDatabase.getAll(bookId, "bridge_styles");
        } else if (typeof localDatabase.getItems === "function") {
            rows = localDatabase.getItems("bridge_styles");
        }
        if (Array.isArray(rows)) {
            for (var i = 0; i < rows.length; i++) {
                var r = rows[i];
                if (r && r.id && r.name) {
                    out.push({
                        id: String(r.id),
                        name: String(r.name),
                        description: String(r.description || "")
                    });
                }
            }
        }
    } catch (e) {
        // Ignore unavailable localDatabase
    }
    return out;
}

function execute() {
    var styles = getDefaultStyles();
    var seen = {};
    for (var i = 0; i < styles.length; i++) {
        seen[styles[i].id] = true;
    }

    // Merge remote styles from active Bridge if reachable
    try {
        var outcome = fetchBridge("/styles", {
            method: "GET",
            timeout: 2000
        });
        if (outcome && outcome.ok && outcome.res) {
            var res = outcome.res;
            var data = safeJsonParse(typeof res.text === "function" ? res.text() : "");
            if (data && data.ok === true && Array.isArray(data.styles)) {
                for (var j = 0; j < data.styles.length; j++) {
                    var rs = data.styles[j];
                    if (rs && rs.id && rs.name && !seen[rs.id]) {
                        seen[rs.id] = true;
                        styles.push({
                            id: String(rs.id),
                            name: String(rs.name),
                            description: String(rs.description || "")
                        });
                    }
                }
            }
        }
    } catch (e) {
        // Ignore offline Bridge
    }

    // Merge local database styles if present
    var dbStyles = readCustomDbStyles();
    for (var k = 0; k < dbStyles.length; k++) {
        var ds = dbStyles[k];
        if (!seen[ds.id]) {
            seen[ds.id] = true;
            styles.push(ds);
        }
    }

    return Response.success(styles);
}
