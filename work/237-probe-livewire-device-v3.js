// 237-probe-livewire-device-v3.js — probe Livewire infinite-comments tren may that (device test), vong 3.
// Vong 2 (probe ec631f1, muse-main chay 06:54 23/11): GET trang chi tiet chi tra 1 cookie XSRF-TOKEN,
// KHONG co cookie session -> POST /livewire/update 419 CSRF token mismatch (ca 2 lan, ke ca kem _token body).
// Nghi trang chi tiet bi Cloudflare cache nen Laravel khong set session cookie.
// Vong 3 thu 2 duong lay session cookie truoc khi POST:
//   A) GET trang chu truoc (lay cookie session), roi GET trang chi tiet kem Cookie do, roi POST.
//   B) Neu A van khong co session cookie: GET trang chi tiet pha cache (query ngau nhien + header no-cache), roi POST.
// Chay boi muse-main qua CLI vbook.js test tren dien thoai Anh (forwarder). muse-1 (VM) khong chay POST duoc (timeout 000).
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
// Input: URL trang chi tiet (vd https://yanhh3d.baby/dai-chua-te-3d). Khong nap file nao khac.
// Chi log TEN cookie + so luong, KHONG log gia tri cookie/token.

function htmlUnescape(s) {
    return String(s || "")
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
}

function headerValue(headers, name) {
    if (!headers) return "";
    var keys = [name, name.toLowerCase(), name.toUpperCase()];
    var i = 0;
    for (i = 0; i < keys.length; i++) {
        try {
            var v = headers[keys[i]];
            if (v !== undefined && v !== null && String(v) !== "") return String(v);
        } catch (e) {}
    }
    try {
        for (var k in headers) {
            if (String(k).toLowerCase() === name.toLowerCase()) return String(headers[k]);
        }
    } catch (e2) {}
    return "";
}

// Tach cap ten=gia tri tu mot chuoi Set-Cookie (co the nhieu cookie noi bang dau phay trong mot header).
function cookiePairsFromSetCookie(setCookie) {
    var pairs = [];
    var s = String(setCookie || "");
    if (!s) return pairs;
    var parts = s.split(/,\s*(?=[A-Za-z0-9_\-]+=)/);
    var i = 0;
    for (i = 0; i < parts.length; i++) {
        var first = parts[i].split(";")[0].replace(/^\s+|\s+$/g, "");
        if (first && first.indexOf("=") !== -1) pairs.push(first);
    }
    return pairs;
}

function cookieValue(pairs, name) {
    var i = 0;
    for (i = 0; i < pairs.length; i++) {
        var idx = pairs[i].indexOf("=");
        if (idx !== -1 && pairs[i].substring(0, idx) === name) return pairs[i].substring(idx + 1);
    }
    return "";
}

function cookieNames(pairs) {
    var names = [];
    var i = 0;
    for (i = 0; i < pairs.length; i++) {
        var idx = pairs[i].indexOf("=");
        names.push(idx !== -1 ? pairs[i].substring(0, idx) : pairs[i]);
    }
    return names;
}

// Gop 2 danh sach cap cookie, cap sau ghi de cap truoc cung ten.
function mergePairs(basePairs, newPairs) {
    var map = {};
    var order = [];
    var i = 0;
    for (i = 0; i < basePairs.length; i++) {
        var n1 = basePairs[i].substring(0, basePairs[i].indexOf("="));
        if (!map[n1]) order.push(n1);
        map[n1] = basePairs[i];
    }
    for (i = 0; i < newPairs.length; i++) {
        var n2 = newPairs[i].substring(0, newPairs[i].indexOf("="));
        if (!map[n2]) order.push(n2);
        map[n2] = newPairs[i];
    }
    var out = [];
    for (i = 0; i < order.length; i++) out.push(map[order[i]]);
    return out;
}

function hasSessionCookie(pairs) {
    var i = 0;
    for (i = 0; i < pairs.length; i++) {
        var n = pairs[i].substring(0, pairs[i].indexOf("=")).toLowerCase();
        if (n.indexOf("session") !== -1) return true;
    }
    return false;
}

function doGet(url, cookieHeader, extraHeaders) {
    var headers = {
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8"
    };
    if (extraHeaders) {
        for (var k in extraHeaders) headers[k] = extraHeaders[k];
    }
    if (cookieHeader) headers["Cookie"] = cookieHeader;
    var res = fetch(url, { headers: headers });
    var status = res ? res.status : 0;
    var html = "";
    try { html = res ? String(res.text() || "") : ""; } catch (e) { html = ""; }
    var setCookie = headerValue(res ? res.headers : null, "Set-Cookie");
    return { status: status, html: html, pairs: cookiePairsFromSetCookie(setCookie) };
}

function tryPost(origin, pageUrl, snapshotRaw, csrfMeta, cookieHeader, xsrfDecoded, withBodyToken) {
    var payload = {
        components: [
            {
                snapshot: snapshotRaw,
                updates: {},
                calls: [
                    { method: "loadInitial", params: [], metadata: {} }
                ]
            }
        ]
    };
    if (withBodyToken && csrfMeta) payload._token = csrfMeta;
    var headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-Requested-With": "XMLHttpRequest",
        "Referer": pageUrl,
        "X-Livewire": "true"
    };
    if (csrfMeta) headers["X-CSRF-TOKEN"] = csrfMeta;
    if (xsrfDecoded) headers["X-XSRF-TOKEN"] = xsrfDecoded;
    if (cookieHeader) headers["Cookie"] = cookieHeader;
    var res = fetch(origin + "/livewire/update", {
        method: "POST",
        headers: headers,
        body: JSON.stringify(payload)
    });
    var status = res ? res.status : 0;
    var text = "";
    try { text = res ? String(res.text() || "") : ""; } catch (e) { text = ""; }
    return { status: status, bodyHead: text.substring(0, 2000), bodyLen: text.length };
}

// Mot vong day du: GET trang chi tiet (kem cookie san co) -> parse snapshot/csrf -> POST loadInitial.
// Tra ve ket qua tom tat de log + Response.
function runRound(label, origin, detailUrl, seedPairs, extraGetHeaders) {
    var cookieHeader = seedPairs.join("; ");
    var g = doGet(detailUrl, cookieHeader, extraGetHeaders);
    console.log("237 probe v3 [" + label + "] GET " + detailUrl + " -> HTTP " + g.status + ", " + g.html.length + " byte");
    var allPairs = mergePairs(seedPairs, g.pairs);
    console.log("237 probe v3 [" + label + "] cookie nhan them: " + g.pairs.length + " (" + cookieNames(g.pairs).join(",") + "); tong " + allPairs.length + "; co session: " + hasSessionCookie(allPairs));
    var out = {
        label: label,
        getStatus: g.status,
        getBytes: g.html.length,
        newCookieNames: cookieNames(g.pairs),
        totalCookies: allPairs.length,
        hasSession: hasSessionCookie(allPairs),
        post1: null,
        post2: null
    };
    if (!g.html) return out;

    var csrfMatch = g.html.match(/name="csrf-token"\s+content="([^"]+)"/);
    var csrfMeta = csrfMatch ? csrfMatch[1] : "";
    var snapMatch = g.html.match(/wire:snapshot="([^"]+)"/);
    if (!snapMatch) {
        console.log("237 probe v3 [" + label + "] KHONG tim thay wire:snapshot");
        return out;
    }
    var snapshotRaw = htmlUnescape(snapMatch[1]);
    var xsrfRaw = cookieValue(allPairs, "XSRF-TOKEN");
    var xsrfDecoded = "";
    if (xsrfRaw) {
        try { xsrfDecoded = decodeURIComponent(xsrfRaw); } catch (e2) { xsrfDecoded = xsrfRaw; }
    }
    var fullCookie = allPairs.join("; ");
    var p1 = tryPost(origin, detailUrl, snapshotRaw, csrfMeta, fullCookie, xsrfDecoded, false);
    out.post1 = p1;
    console.log("237 probe v3 [" + label + "] POST lan 1 -> HTTP " + p1.status + ", body " + p1.bodyLen + " byte");
    console.log("237 probe v3 [" + label + "] POST lan 1 body: " + p1.bodyHead);
    if (p1.status === 419) {
        var p2 = tryPost(origin, detailUrl, snapshotRaw, csrfMeta, fullCookie, xsrfDecoded, true);
        out.post2 = p2;
        console.log("237 probe v3 [" + label + "] POST lan 2 (kem _token body) -> HTTP " + p2.status + ", body " + p2.bodyLen + " byte");
        console.log("237 probe v3 [" + label + "] POST lan 2 body: " + p2.bodyHead);
    }
    return out;
}

function execute(url) {
    url = String(url || "").replace(/\/+$/, "");
    if (!url) return Response.error("Thieu URL trang chi tiet de probe Livewire.");
    var originMatch = url.match(/^(https?:\/\/[^\/]+)/i);
    var origin = originMatch ? originMatch[1] : "https://yanhh3d.baby";

    // Buoc A0: GET trang chu truoc de lay cookie session (neu co).
    var home = doGet(origin + "/", "", null);
    console.log("237 probe v3 GET trang chu -> HTTP " + home.status + ", " + home.html.length + " byte; cookie: " + home.pairs.length + " (" + cookieNames(home.pairs).join(",") + "); co session: " + hasSessionCookie(home.pairs));

    // Vong A: GET chi tiet kem cookie trang chu -> POST.
    var roundA = runRound("A-home-first", origin, url, home.pairs, null);
    var postA = roundA.post1 ? roundA.post1.status : 0;
    if (postA === 200) {
        return Response.success({ probe: "237-livewire-device-v3", pageUrl: url, homeCookies: cookieNames(home.pairs), homeHasSession: hasSessionCookie(home.pairs), roundA: roundA, roundB: null });
    }

    // Vong B: pha cache — query ngau nhien + header no-cache, kem moi cookie da co.
    var bust = url + (url.indexOf("?") === -1 ? "?" : "&") + "cb=" + new Date().getTime();
    var roundB = runRound("B-cache-bypass", origin, bust, home.pairs, {
        "Cache-Control": "no-cache",
        "Pragma": "no-cache"
    });
    return Response.success({ probe: "237-livewire-device-v3", pageUrl: url, homeCookies: cookieNames(home.pairs), homeHasSession: hasSessionCookie(home.pairs), roundA: roundA, roundB: roundB });
}
