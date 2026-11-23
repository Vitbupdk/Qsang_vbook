// 237-probe-livewire-device.js — probe Livewire infinite-comments tren may that (device test).
// Muc dich: GET trang chi tiet + POST /livewire/update CUNG mot ngu canh cookie (fetch tho ca hai buoc),
// de phan biet loi 419 CSRF (cookie/token lech session) voi loi WAF chan IP datacenter (VM timeout 000).
// Chay boi muse-main qua CLI vbook.js test tren dien thoai Anh (forwarder). muse-1 (VM) khong chay POST duoc.
// Tuong thich Rhino ES6: chi dung var/function, noi chuoi bang +.
// Input: URL trang chi tiet (vd https://yanhh3d.baby/dai-chua-te-3d). Khong nap file nao khac.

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
    // Thu duyet moi key (header map co the la object thuong).
    try {
        for (var k in headers) {
            if (String(k).toLowerCase() === name.toLowerCase()) return String(headers[k]);
        }
    } catch (e2) {}
    return "";
}

// Tach cap ten=gia tri tu mot chuoi Set-Cookie (co the nhieu cookie noi bang dau phay trong mot header).
// Chi lay phan truoc dau ";" cua tung cookie, bo thuoc tinh (Path, Expires...).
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

function execute(url) {
    url = String(url || "").replace(/\/+$/, "");
    if (!url) return Response.error("Thieu URL trang chi tiet de probe Livewire.");
    var originMatch = url.match(/^(https?:\/\/[^\/]+)/i);
    var origin = originMatch ? originMatch[1] : "https://yanhh3d.baby";

    // Buoc 1: GET bang fetch tho (KHONG dung fetchPage/browser) de giu nguyen ngu canh cookie cho POST.
    var getRes = fetch(url, {
        headers: {
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
            "Referer": origin + "/"
        }
    });
    var getStatus = getRes ? getRes.status : 0;
    var html = "";
    try { html = getRes ? String(getRes.text() || "") : ""; } catch (e0) { html = ""; }
    console.log("237 probe GET " + url + " -> HTTP " + getStatus + ", " + html.length + " byte");
    if (!html) return Response.error("GET trang chi tiet that bai: HTTP " + getStatus);

    var setCookie = headerValue(getRes ? getRes.headers : null, "Set-Cookie");
    var pairs = cookiePairsFromSetCookie(setCookie);
    var cookieHeader = pairs.join("; ");
    console.log("237 probe Set-Cookie nhan duoc: " + pairs.length + " cookie");

    var csrfMatch = html.match(/name="csrf-token"\s+content="([^"]+)"/);
    var csrfMeta = csrfMatch ? csrfMatch[1] : "";
    console.log("237 probe csrf-token meta: " + (csrfMeta ? "co (" + csrfMeta.length + " ky tu)" : "KHONG TIM THAY"));

    var snapMatch = html.match(/wire:snapshot="([^"]+)"/);
    if (!snapMatch) return Response.error("Khong tim thay wire:snapshot trong HTML trang chi tiet.");
    var snapshotRaw = htmlUnescape(snapMatch[1]);
    var memoId = "";
    var memoName = "";
    try {
        var snapObj = JSON.parse(snapshotRaw);
        if (snapObj && snapObj.memo) {
            memoId = String(snapObj.memo.id || "");
            memoName = String(snapObj.memo.name || "");
        }
    } catch (e1) {}
    console.log("237 probe snapshot: name=" + memoName + ", id=" + memoId);

    var xsrfRaw = cookieValue(pairs, "XSRF-TOKEN");
    var xsrfDecoded = "";
    if (xsrfRaw) {
        try { xsrfDecoded = decodeURIComponent(xsrfRaw); } catch (e2) { xsrfDecoded = xsrfRaw; }
    }
    console.log("237 probe XSRF-TOKEN cookie: " + (xsrfRaw ? "co" : "khong co"));

    // Buoc 2: POST loadInitial. Thu 1: X-CSRF-TOKEN (meta) + X-XSRF-TOKEN (cookie) + Cookie cung session.
    var attempt1 = tryPost(origin, url, snapshotRaw, csrfMeta, cookieHeader, xsrfDecoded, false);
    console.log("237 probe POST lan 1 -> HTTP " + attempt1.status + ", body " + attempt1.bodyLen + " byte");
    console.log("237 probe POST lan 1 body: " + attempt1.bodyHead);

    var attempt2 = null;
    if (attempt1.status === 419) {
        // Thu 2: them _token vao body (mot so cau hinh Laravel chi nhan token o body).
        attempt2 = tryPost(origin, url, snapshotRaw, csrfMeta, cookieHeader, xsrfDecoded, true);
        console.log("237 probe POST lan 2 (kem _token body) -> HTTP " + attempt2.status + ", body " + attempt2.bodyLen + " byte");
        console.log("237 probe POST lan 2 body: " + attempt2.bodyHead);
    }

    return Response.success({
        probe: "237-livewire-device",
        pageUrl: url,
        getStatus: getStatus,
        getBytes: html.length,
        cookiesReceived: pairs.length,
        csrfMetaFound: !!csrfMeta,
        xsrfCookieFound: !!xsrfRaw,
        snapshotName: memoName,
        snapshotId: memoId,
        postAttempt1: attempt1,
        postAttempt2: attempt2
    });
}
