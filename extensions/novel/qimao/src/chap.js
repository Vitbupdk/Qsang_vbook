load('config.js');
load('reader_comments.js');
load('crypto.js');
load('pako_inflate.es5.min.js');

function execute(url) {
    url = normalizeUrl(url);
    var bookId = getQueryValue(url, "id");
    var chapterId = getQueryValue(url, "chapterId");

    if (!bookId || !chapterId) return Response.error("Thiếu chapterId hoặc book id.");

    var useAgent = getQueryValue(url, "reader_agent") === "1";
    var params = { chapterId: chapterId, id: bookId };
    if (useAgent) params.reader_agent = "1";
    signParams(params);
    var response = fetch(API_KS_HOST + "/api/v1/chapter/content?" + queryString(params), {
        method: "GET",
        headers: getCommonHeaders()
    });
    if (!response || !response.ok) return Response.error("Không tải được nội dung chương.");

    var json = response.json();
    if (!json || !json.data || !json.data.content) {
        params = { chapterId: chapterId, id: bookId };
        if (!useAgent) params.reader_agent = "1";
        signParams(params);
        response = fetch(API_KS_HOST + "/api/v1/chapter/content?" + queryString(params), {
            method: "GET",
            headers: getCommonHeaders()
        });
        if (!response || !response.ok) return Response.error("Không tải được nội dung chương.");
        json = response.json();
    }
    if (!json || !json.data || !json.data.content) {
        return Response.error((json && json.message) ? json.message : "Dữ liệu chương không hợp lệ.");
    }

    try {
        var encryptedHex = CryptoJS.enc.Base64.parse(json.data.content).toString();
        var iv = encryptedHex.slice(0, 32);
        var bytes = decryptBytes(encryptedHex.slice(32), iv);
        var content = isZip(bytes) ? extractChapterFromEpub(bytes) : decodeUtf8(bytes);
        content = addReaderComments(content, bookId, chapterId, String(json.data.content_md5 || getQueryValue(url, "content_md5") || ""));
        content = cleanChapter(content);
        if (!content) return Response.error("Nội dung chương trống sau khi giải mã.");
        return Response.success(content);
    } catch (e) {
        return Response.error("Không giải nén được nội dung chương: " + String(e));
    }
}

function decryptBytes(data, iv) {
    var key = CryptoJS.enc.Hex.parse("32343263636238323330643730396531");
    var decrypted = CryptoJS.AES.decrypt(CryptoJS.enc.Base64.stringify(CryptoJS.enc.Hex.parse(data)), key, {
        iv: CryptoJS.enc.Hex.parse(iv),
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
    });
    return hexToBytes(CryptoJS.enc.Hex.stringify(decrypted));
}

function hexToBytes(hex) {
    var out = new Uint8Array(Math.floor(hex.length / 2));
    for (var i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
}

function isZip(bytes) {
    return bytes.length >= 4 && bytes[0] === 80 && bytes[1] === 75 && bytes[2] === 3 && bytes[3] === 4;
}

function read16(bytes, offset) {
    return bytes[offset] | (bytes[offset + 1] << 8);
}

function read32(bytes, offset) {
    return (bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16) | (bytes[offset + 3] << 24)) >>> 0;
}

function extractChapterFromEpub(bytes) {
    var end = bytes.length - 22;
    while (end >= Math.max(0, bytes.length - 65557)) {
        if (read32(bytes, end) === 0x06054b50 && end + 22 + read16(bytes, end + 20) === bytes.length) break;
        end--;
    }
    if (end < Math.max(0, bytes.length - 65557)) throw "Không tìm thấy ZIP central directory";
    var offset = read32(bytes, end + 16);
    var count = read16(bytes, end + 10);
    var chapters = [];
    for (var i = 0; i < count; i++) {
        if (offset + 46 > bytes.length || read32(bytes, offset) !== 0x02014b50) throw "ZIP central directory không hợp lệ";
        var method = read16(bytes, offset + 10);
        var size = read32(bytes, offset + 20);
        var nameLength = read16(bytes, offset + 28);
        var name = decodeUtf8(bytes.subarray(offset + 46, offset + 46 + nameLength));
        var local = read32(bytes, offset + 42);
        offset += 46 + nameLength + read16(bytes, offset + 30) + read16(bytes, offset + 32);
        if (!/\.x?html?$/i.test(name) || /(?:^|\/)(?:nav|toc|cover)\.x?html?$/i.test(name)) continue;
        if (local + 30 > bytes.length || read32(bytes, local) !== 0x04034b50) throw "ZIP entry không hợp lệ";
        var start = local + 30 + read16(bytes, local + 26) + read16(bytes, local + 28);
        if (start + size > bytes.length) throw "ZIP entry bị thiếu dữ liệu";
        var packed = bytes.subarray(start, start + size);
        var content;
        if (method === 0) content = decodeUtf8(packed);
        else if (method === 8) content = decodeUtf8(pako.inflateRaw(packed));
        else throw "ZIP compression không hỗ trợ: " + method;
        var body = /<body[^>]*>([\s\S]*?)<\/body>/i.exec(content);
        chapters.push(body ? body[1] : content);
    }
    if (!chapters.length) throw "Không tìm thấy nội dung HTML trong EPUB";
    return chapters.join("<br><br>");
}

function decodeUtf8(bytes) {
    var out = "";
    var i = 0;
    while (i < bytes.length) {
        var c = bytes[i++];
        if (c < 128) out += String.fromCharCode(c);
        else if (c < 224) out += String.fromCharCode(((c & 31) << 6) | (bytes[i++] & 63));
        else if (c < 240) out += String.fromCharCode(((c & 15) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63));
        else {
            var code = ((c & 7) << 18) | ((bytes[i++] & 63) << 12) | ((bytes[i++] & 63) << 6) | (bytes[i++] & 63);
            code -= 0x10000;
            out += String.fromCharCode(0xD800 + (code >> 10), 0xDC00 + (code & 1023));
        }
    }
    return out;
}

function cleanChapter(content) {
    var raw = String(content || "");
    if (!/<[a-z][^>]*>/i.test(raw.replace(/<comment\b[^>]*><\/comment>/g, ""))) {
        return raw
            .replace(/\r\n|\r|\n/g, "<br><br>")
            .replace(/(<br\s*\/?>\s*){3,}/gi, "<br><br>")
            .replace(/^(\s*<br\s*\/?>\s*)+/i, "")
            .replace(/(\s*<br\s*\/?>\s*)+$/i, "")
            .trim();
    }
    var doc = Html.parse(raw);
    doc.select("script,style,link,meta,title").remove();
    doc.select("h1[class^=chaptertitle],h2[class^=chaptertitle],h1[id^=isbn],h2[id^=isbn]").remove();
    var body = doc.select("body");
    var html = body.isEmpty() ? doc.html() : body.first().html();
    return String(html || "")
        .replace(/<\/?(?:html|head|body)[^>]*>/gi, "")
        .replace(/<p\b[^>]*>/gi, "")
        .replace(/<\/p>/gi, "<br><br>")
        .replace(/<div\b[^>]*>/gi, "")
        .replace(/<\/div>/gi, "<br>")
        .replace(/\r\n|\r|\n/g, "<br>")
        .replace(/(<br\s*\/?>\s*){3,}/gi, "<br><br>")
        .replace(/^(\s*<br\s*\/?>\s*)+/i, "")
        .replace(/(\s*<br\s*\/?>\s*)+$/i, "")
        .trim();
}
