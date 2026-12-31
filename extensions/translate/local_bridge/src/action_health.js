load('helper.js');

function formatProbeLine(tag, ep, probe) {
    if (!probe || !probe.ok || !probe.data || probe.data.ok !== true) {
        var detail = probe && probe.status && probe.status !== 504 && probe.status !== 0
            ? ("HTTP " + probe.status)
            : "OFFLINE";
        return tag + " " + ep.url + ": " + detail;
    }
    var stats = probe.data.stats || {};
    return [
        tag + " " + ep.url + ": OK (" + probe.elapsedMs + " ms)",
        "default=" + (probe.data.default_profile || "?"),
        "cache=" + (stats.cache_entries || 0),
        "glossary=" + (stats.glossary_entries || 0),
        "profiles=" + (stats.book_profiles || 0),
        "backends=" + JSON.stringify(probe.data.backends || {})
    ].join(" | ");
}

function execute() {
    clearPrimaryCooldown();
    var mode = getBridgeMode();
    var lastRole = readPrivateState(PRIV_KEY_LAST_ROLE) || "chưa có";
    var primary = getPrimaryEndpoint();
    var local = getLocalEndpoint();
    var sameUrl = primary.url === local.url;

    var pProbe = probeEndpointHealth(primary, PRIMARY_PROBE_TIMEOUT_MS);
    var lProbe = sameUrl ? pProbe : probeEndpointHealth(local, PRIMARY_PROBE_TIMEOUT_MS);

    var lines = ["Chế độ: " + mode + " | Endpoint hoạt động gần nhất: " + lastRole];
    var pLine = formatProbeLine("[Chính]", primary, pProbe);
    lines.push(pLine);
    logMessage("[Local Bridge] " + pLine);

    if (!sameUrl) {
        var lLine = formatProbeLine("[Dự phòng]", local, lProbe);
        lines.push(lLine);
        logMessage("[Local Bridge] " + lLine);
    }

    var primaryOk = !!(pProbe && pProbe.ok && pProbe.data && pProbe.data.ok === true);
    var localOk = !!(lProbe && lProbe.ok && lProbe.data && lProbe.data.ok === true);

    var okByMode = false;
    if (mode === "primary") {
        okByMode = primaryOk;
    } else if (mode === "local") {
        okByMode = localOk;
    } else {
        okByMode = primaryOk || localOk;
    }

    var summary = lines.join("\n");
    if (!okByMode) {
        logMessage("[Local Bridge] LỖI: Không có Bridge khả dụng cho chế độ '" + mode + "'.");
        return Response.error(summary);
    }
    return Response.success(summary);
}
