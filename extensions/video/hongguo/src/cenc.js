// Progressive MP4 needs clear samples before ExoPlayer reads its NAL lengths.
// Download/decrypt approach: jackotom/hongguo-drama, ab030441df7ab22ddb407d086dcd7fe9dce1e239.
// Samples are decrypted in place, then remuxed into independent HLS fMP4 segments.
var HG_CENC_MAX_BYTES = 64 * 1024 * 1024;
var HG_CENC_RANGE_BYTES = 3 * 1024 * 1024;
var HG_CENC_PLAYLIST_CHARS = 96 * 1024 * 1024;

function hongguoCencTrack(url, key, kid) {
    var response, total = 0, offset = 0, etag = '', browser = null, rangeBytes = HG_CENC_RANGE_BYTES;
    try {
        while (!total || offset < total) {
            var end, requestHeaders;
            for (var attempt = 0; attempt < 3; attempt++) {
                end = total ? Math.min(total - 1, offset + rangeBytes - 1) : rangeBytes - 1;
                requestHeaders = {'User-Agent':'Mozilla/5.0',Range:'bytes=' + offset + '-' + end};
                if (etag) requestHeaders['If-Range'] = etag;
                response = fetch(url, {timeout:15000,headers:requestHeaders});
                if (response && response.ok) break;
                var failedStatus = Number(response && response.status || 504);
                if (attempt === 2 || !/^(408|429|500|502|503|504)$/.test(String(failedStatus))) {
                    throw new Error('Không tải được video CENC: HTTP ' + failedStatus + ' tại byte ' + offset + '.');
                }
                // Resume the failed range, keeping verified bytes instead of restarting the episode.
                rangeBytes = Math.max(256 * 1024, Math.floor(rangeBytes / 2));
                sleep(300 * (attempt + 1));
            }
            var headers = response.headers || {}, status = Number(response.status);
            var range = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(String(headers['content-range'] || headers['Content-Range'] || ''));
            var size = Number(headers['content-length'] || headers['Content-Length'] || 0);
            var declared = range ? Number(range[3]) : status === 200 ? size : 0;
            if (!(declared > 0) || declared % 1 || declared > HG_CENC_MAX_BYTES) throw new Error('Tập CENC vượt giới hạn an toàn 64 MiB hoặc thiếu kích thước hợp lệ.');
            if (!total) {
                total = declared;
                etag = String(headers.etag || headers.ETag || '');
                browser = Engine.newBrowser();
                browser.launch('about:blank', 1000);
                browser.callJs('var HG_CENC_INPUT=new Uint8Array(' + total + '),HG_CENC_CLEAR="";"ready"', 10000);
            }
            if (declared !== total || (range && (status !== 206 || Number(range[1]) !== offset || Number(range[2]) !== Math.min(end, total - 1))) ||
                (!range && (status !== 200 || offset !== 0 || total > HG_CENC_RANGE_BYTES))) throw new Error('CDN không trả đúng phần video CENC; không tải toàn bộ vào bộ nhớ.');
            var expected = range ? Number(range[2]) - offset + 1 : total;
            if (size && size !== expected) throw new Error('Kích thước phần CENC không khớp.');
            var encoded = String(response.base64()).replace(/\s/g, '');
            response = null;
            var bytes = encoded.length / 4 * 3 - (/==$/.test(encoded) ? 2 : /=$/.test(encoded) ? 1 : 0);
            if (encoded.length % 4 || bytes !== expected) throw new Error('Phần video CENC tải chưa đầy đủ.');
            var written = 0, chunk = 512 * 1024;
            for (var i = 0; i < encoded.length; i += chunk) {
                var part = encoded.substring(i, i + chunk);
                browser.callJs('(function(){var s=atob(' + JSON.stringify(part) + ');for(var i=0;i<s.length;i++)HG_CENC_INPUT[' + (offset + written) + '+i]=s.charCodeAt(i);return "ok";})()', 10000);
                written += part.length / 4 * 3 - (/==$/.test(part) ? 2 : /=$/.test(part) ? 1 : 0);
            }
            encoded = null;
            offset += written;
        }
        // Decode in place in a packed byte buffer; do not round-trip a full-file Base64 string.
        var expression = 'JSON.stringify((function(){var HG_CENC_MAX_BYTES=' + HG_CENC_MAX_BYTES + ';' + hongguoAes128.toString() + '\n' + hongguoVvcConfig.toString() + '\n' + hongguoDecryptMp4.toString() +
            '\ntry{HG_CENC_CLEAR=hongguoDecryptMp4(HG_CENC_INPUT,' + JSON.stringify(key) + ',' + JSON.stringify(kid) +
            ',true);HG_CENC_INPUT=null;return {length:HG_CENC_CLEAR.length};}catch(e){HG_CENC_INPUT=null;return {error:String(e.message||e)};}})())';
        var state = JSON.parse(String(browser.callJs(expression, 120000).text()));
        if (state.error) throw new Error(state.error);
        if (!(state.length > 0) || state.length > HG_CENC_PLAYLIST_CHARS) throw new Error('Dữ liệu HLS vượt giới hạn an toàn.');
        var parts = [], chunk = 512 * 1024;
        for (var at = 0; at < state.length; at += chunk) {
            parts.push(JSON.parse(String(browser.callJs('JSON.stringify(HG_CENC_CLEAR.substring(' + at + ',' + (at + chunk) + '))', 10000).text())));
        }
        var clear = parts.join('');
        if (clear.indexOf('#EXTM3U\n') !== 0 || !/#EXT-X-ENDLIST\n$/.test(clear)) throw new Error('WebView chưa trả đủ dữ liệu video đã giải mã.');
        return clear;
    } finally { if (browser) browser.close(); }
}

function hongguoVvcConfig(data) {
    function fail() { throw new Error('Cấu hình ByteVC2 không hợp lệ.'); }
    var arrays = [], types = [], p = 0, i, count;
    function add(type, nal) {
        if (nal.length < 2 || nal.length > 65535 || ((nal[1] >>> 3) & 31) !== type) fail();
        var index = types.indexOf(type);
        if (index < 0) { index = types.length; types.push(type); arrays.push([]); }
        arrays[index].push(nal);
    }
    if (data[0] === 1) {
        if (data.length < 19 || (data[1] & 3) !== 3) fail();
        count = data[18]; p = 19;
        if (!count || count > 32) fail();
        for (i = 0; i < count; i++) {
            if (p + 3 > data.length) fail();
            var type = data[p++] & 31, n = data[p++] * 256 + data[p++];
            if (!n || n > 1024) fail();
            for (var j = 0; j < n; j++) {
                if (p + 2 > data.length) fail();
                var size = data[p++] * 256 + data[p++];
                if (p + size > data.length) fail();
                add(type, data.slice(p, p + size)); p += size;
            }
        }
    } else {
        while (p < data.length) {
            if (p + 4 > data.length) fail();
            var length = data[p] * 16777216 + data[p + 1] * 65536 + data[p + 2] * 256 + data[p + 3]; p += 4;
            if (length < 2 || p + length > data.length) fail();
            add((data[p + 1] >>> 3) & 31, data.slice(p, p + length)); p += length;
        }
    }
    if (p !== data.length || types.indexOf(15) < 0 || types.indexOf(16) < 0) fail();
    // ISO 14496-15 VVC FullBox: four-byte NAL lengths, no optional PTL.
    // Rebuild the record, not just its tag: bv2C has a different header.
    var result = [0, 0, 0, 0, 254, arrays.length];
    for (i = 0; i < arrays.length; i++) {
        result.push(128 | types[i]);
        if (types[i] === 12 || types[i] === 13) { if (arrays[i].length !== 1) fail(); }
        else result.push(arrays[i].length >>> 8, arrays[i].length & 255);
        for (var k = 0; k < arrays[i].length; k++) {
            var nal = arrays[i][k];
            result.push(nal.length >>> 8, nal.length & 255);
            for (var b = 0; b < nal.length; b++) result.push(nal[b]);
        }
    }
    return result;
}

// AES-128 encryption, used as a CTR keystream. Independent of the bridge's text-only binary conversions.
function hongguoAes128(keyHex) {
    if (!/^[0-9a-f]{32}$/i.test(keyHex)) throw new Error('Khóa CENC không hợp lệ.');
    function xtime(x) { return ((x << 1) ^ (x & 128 ? 283 : 0)) & 255; }
    function multiply(a, b) {
        var out = 0;
        while (b) { if (b & 1) out ^= a; a = xtime(a); b >>>= 1; }
        return out;
    }
    var s = [], tables = [[], [], [], []], keys = [], i, j;
    for (i = 0; i < 256; i++) {
        var inverse = 0;
        if (i) {
            inverse = 1;
            var base = i, power = 254;
            while (power) { if (power & 1) inverse = multiply(inverse, base); base = multiply(base, base); power >>>= 1; }
        }
        var value = inverse ^ 99;
        for (j = 1; j <= 4; j++) value ^= ((inverse << j) | (inverse >>> (8 - j))) & 255;
        s[i] = value;
        var twice = xtime(value);
        var word = (twice << 24) | (value << 16) | (value << 8) | (twice ^ value);
        for (j = 0; j < 4; j++) { tables[j][i] = word; word = (word >>> 8) | (word << 24); }
    }
    for (i = 0; i < 4; i++) keys[i] = parseInt(keyHex.substr(i * 8, 8), 16) | 0;
    var roundConstant = 1;
    for (i = 4; i < 44; i++) {
        var previous = keys[i - 1];
        if (i % 4 === 0) {
            previous = (s[(previous >>> 16) & 255] << 24) | (s[(previous >>> 8) & 255] << 16) | (s[previous & 255] << 8) | s[previous >>> 24];
            previous ^= roundConstant << 24;
            roundConstant = xtime(roundConstant);
        }
        keys[i] = keys[i - 4] ^ previous;
    }
    return function(input) {
        var state = [], next = [], round, column;
        for (column = 0; column < 4; column++) state[column] = input[column] ^ keys[column];
        for (round = 1; round < 10; round++) {
            for (column = 0; column < 4; column++) next[column] =
                tables[0][state[column] >>> 24] ^ tables[1][(state[(column + 1) % 4] >>> 16) & 255] ^
                tables[2][(state[(column + 2) % 4] >>> 8) & 255] ^ tables[3][state[(column + 3) % 4] & 255] ^ keys[round * 4 + column];
            var swap = state; state = next; next = swap;
        }
        for (column = 0; column < 4; column++) next[column] =
            ((s[state[column] >>> 24] << 24) | (s[(state[(column + 1) % 4] >>> 16) & 255] << 16) |
            (s[(state[(column + 2) % 4] >>> 8) & 255] << 8) | s[state[(column + 3) % 4] & 255]) ^ keys[40 + column];
        return next;
    };
}

function hongguoDecryptMp4(encoded, key, kid, hls) {
    var alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    var binary = encoded && Object.prototype.toString.call(encoded) === '[object Uint8Array]' ? encoded : null;
    if (!binary) encoded = String(encoded).replace(/\s/g, '');
    var length = binary ? binary.length : encoded.length / 4 * 3 - (/==$/.test(encoded) ? 2 : /=$/.test(encoded) ? 1 : 0);
    if (!length || length > HG_CENC_MAX_BYTES || (!binary && encoded.length % 4)) throw new Error('Kích thước video CENC không hợp lệ hoặc vượt ' + (HG_CENC_MAX_BYTES / 1048576) + ' MiB.');
    var words = binary ? null : new Uint32Array(Math.ceil(length / 4)), accumulator = 0, bits = 0, position = 0, i;
    function fail() { throw new Error('Chỉ mục MP4/CENC không được hỗ trợ hoặc video tải chưa đầy đủ.'); }
    function byte(at) { if (at < 0 || at >= length) fail(); return binary ? binary[at] : (words[at >>> 2] >>> (24 - (at % 4) * 8)) & 255; }
    function put(at, value) {
        if (binary) { binary[at] = value & 255; return; }
        var shift = 24 - (at % 4) * 8;
        words[at >>> 2] = (words[at >>> 2] & ~(255 << shift)) | ((value & 255) << shift);
    }
    for (i = 0; !binary && i < encoded.length && encoded.charAt(i) !== '='; i++) {
        var digit = alphabet.indexOf(encoded.charAt(i));
        if (digit < 0) fail();
        accumulator = (accumulator << 6) | digit; bits += 6;
        if (bits >= 8) { bits -= 8; put(position++, accumulator >>> bits); }
    }
    if (!binary && position !== length) fail();
    encoded = null;
    function u32(at) { return byte(at) * 16777216 + (byte(at + 1) << 16) + (byte(at + 2) << 8) + byte(at + 3); }
    function u64(at) { var n = u32(at) * 4294967296 + u32(at + 4); if (n > 9007199254740991) fail(); return n; }
    function text(at) { return String.fromCharCode(byte(at), byte(at + 1), byte(at + 2), byte(at + 3)); }
    function tag(at, value) { for (var k = 0; k < 4; k++) put(at + k, value.charCodeAt(k)); }
    function boxes(start, end) {
        var out = [];
        while (start < end) {
            if (end - start < 8) fail();
            var size = u32(start), header = 8;
            if (size === 1) { size = u64(start + 8); header = 16; }
            if (size === 0) size = end - start;
            if (size < header || start + size > end) fail();
            out.push({start: start, body: start + header, end: start + size, type: text(start + 4)});
            start += size;
        }
        return out;
    }
    function find(list, name) { for (var k = 0; k < list.length; k++) if (list[k].type === name) return list[k]; fail(); }
    function child(parent, name) { return find(boxes(parent.body, parent.end), name); }
    function checked(box, at, count, width) { if (count > length || at + count * width > box.end) fail(); }
    var encrypt = hongguoAes128(key), decryptedTracks = 0, ranges = [];
    var moov = find(boxes(0, length), 'moov');
    var tracks = boxes(moov.body, moov.end);
    for (var trackIndex = 0; trackIndex < tracks.length; trackIndex++) {
        if (tracks[trackIndex].type !== 'trak') continue;
        var stbl = child(child(child(tracks[trackIndex], 'mdia'), 'minf'), 'stbl');
        var table = boxes(stbl.body, stbl.end), stsd = find(table, 'stsd');
        if (u32(stsd.body + 4) !== 1) fail();
        var entry = boxes(stsd.body + 8, stsd.end)[0];
        if (entry.type !== 'encv' && entry.type !== 'enca') continue;
        var children = boxes(entry.body + (entry.type === 'encv' ? 78 : 28), entry.end);
        var sinf = find(children, 'sinf'), scheme = child(sinf, 'schm'), original = child(sinf, 'frma');
        var tenc = child(child(sinf, 'schi'), 'tenc');
        if (text(scheme.body + 4) !== 'cenc' || byte(tenc.body + 6) !== 1) fail();
        var ivSize = byte(tenc.body + 7);
        if (ivSize !== 8 && ivSize !== 16) fail();
        var trackKid = '';
        for (i = 0; i < 16; i++) trackKid += ('0' + byte(tenc.body + 8 + i).toString(16)).slice(-2);
        if (trackKid !== String(kid).replace(/-/g, '').toLowerCase()) throw new Error('KID CENC không khớp video.');
        var stsz = find(table, 'stsz'), stsc = find(table, 'stsc'), senc = find(table, 'senc');
        var chunks = null;
        for (i = 0; i < table.length; i++) if (table[i].type === 'stco' || table[i].type === 'co64') chunks = table[i];
        if (!chunks || (u32(senc.body) & 1)) fail();
        var count = u32(stsz.body + 8), fixedSize = u32(stsz.body + 4);
        if (u32(senc.body + 4) !== count) fail();
        if (!fixedSize) checked(stsz, stsz.body + 12, count, 4);
        var chunkCount = u32(chunks.body + 4), chunkWidth = chunks.type === 'co64' ? 8 : 4;
        checked(chunks, chunks.body + 8, chunkCount, chunkWidth);
        var mappingCount = u32(stsc.body + 4);
        checked(stsc, stsc.body + 8, mappingCount, 12);
        if (!mappingCount || u32(stsc.body + 8) !== 1) fail();
        var sampleIndex = 0, mapping = 0, aux = senc.body + 8;
        for (var chunk = 1; chunk <= chunkCount; chunk++) {
            while (mapping + 1 < mappingCount && u32(stsc.body + 8 + (mapping + 1) * 12) <= chunk) mapping++;
            var perChunk = u32(stsc.body + 12 + mapping * 12);
            var offsetAt = chunks.body + 8 + (chunk - 1) * chunkWidth;
            var offset = chunkWidth === 8 ? u64(offsetAt) : u32(offsetAt);
            if (!perChunk || perChunk > count - sampleIndex) fail();
            for (var sample = 0; sample < perChunk; sample++, sampleIndex++) {
                var size = fixedSize || u32(stsz.body + 12 + sampleIndex * 4);
                if (!size || offset < moov.end || offset + size > length || aux + ivSize > senc.end) fail();
                ranges.push({start: offset, end: offset + size});
                var counter = [0, 0, 0, 0];
                for (i = 0; i < ivSize; i++) counter[i >>> 2] |= byte(aux + i) << (24 - (i % 4) * 8);
                aux += ivSize;
                var stream = [], used = 16;
                function crypt(start, stop) {
                    for (var at = start; at < stop; at++) {
                        if (used === 16) {
                            stream = encrypt(counter); used = 0;
                            for (var c = 3; c >= 0; c--) { counter[c] = (counter[c] + 1) | 0; if (counter[c] !== 0) break; }
                        }
                        put(at, byte(at) ^ (stream[used >>> 2] >>> (24 - (used % 4) * 8))); used++;
                    }
                }
                if (u32(senc.body) & 2) {
                    if (aux + 2 > senc.end) fail();
                    var parts = (byte(aux) << 8) | byte(aux + 1); aux += 2;
                    checked(senc, aux, parts, 6);
                    var cursor = offset;
                    for (var part = 0; part < parts; part++) {
                        cursor += (byte(aux) << 8) | byte(aux + 1);
                        var encryptedSize = u32(aux + 2); aux += 6;
                        if (cursor + encryptedSize > offset + size) fail();
                        crypt(cursor, cursor + encryptedSize); cursor += encryptedSize;
                    }
                    if (cursor !== offset + size) fail();
                } else crypt(offset, offset + size);
                offset += size;
            }
        }
        if (sampleIndex !== count || aux !== senc.end) fail();
        tag(entry.start + 4, text(original.body));
        tag(sinf.start + 4, 'free');
        for (i = 0; i < table.length; i++) if (/^(senc|saiz|saio)$/.test(table[i].type)) tag(table[i].start + 4, 'free');
        decryptedTracks++;
    }
    if (!decryptedTracks) fail();
    ranges.sort(function(a, b) { return a.start - b.start; });
    for (i = 1; i < ranges.length; i++) if (ranges[i - 1].end > ranges[i].start) fail();
    function base64(parts) {
        var output = [], segment = '', acc = 0, bits = 0;
        for (var p = 0; p < parts.length; p++) {
            var part = parts[p], n = part.end === undefined ? part.length : part.end - part.start;
            for (var at = 0; at < n; at++) {
                acc = (acc << 8) | (part.end === undefined ? part[at] : byte(part.start + at)); bits += 8;
                while (bits >= 6) { bits -= 6; segment += alphabet.charAt((acc >>> bits) & 63); }
                if (segment.length >= 8192) { output.push(segment); segment = ''; }
            }
        }
        if (bits) segment += alphabet.charAt((acc << (6 - bits)) & 63);
        while (segment.length % 4) segment += '=';
        output.push(segment);
        return output.join('');
    }
    if (!hls) return base64([{start: 0, end: length}]);
    function number(value) { return [(value >>> 24) & 255, (value >>> 16) & 255, (value >>> 8) & 255, value & 255]; }
    function box(name, parts) {
        var payload = [];
        for (var p = 0; p < parts.length; p++) for (var at = 0; at < parts[p].length; at++) payload.push(parts[p][at]);
        return number(payload.length + 8).concat([name.charCodeAt(0), name.charCodeAt(1), name.charCodeAt(2), name.charCodeAt(3)], payload);
    }
    function copy(start, end) { var out = []; for (var at = start; at < end; at++) out.push(byte(at)); return out; }
    var media = [], trex = [];
    for (var ti = 0; ti < tracks.length; ti++) {
        var trak = tracks[ti];
        if (trak.type !== 'trak') continue;
        var mdia = child(trak, 'mdia'), mdhd = child(mdia, 'mdhd'), tkhd = child(trak, 'tkhd');
        var timescale = u32(mdhd.body + (byte(mdhd.body) === 1 ? 20 : 12));
        var id = u32(tkhd.body + (byte(tkhd.body) === 1 ? 20 : 12));
        var table = boxes(child(child(mdia, 'minf'), 'stbl').body, child(child(mdia, 'minf'), 'stbl').end);
        var sizes = find(table, 'stsz'), count = u32(sizes.body + 8), fixed = u32(sizes.body + 4);
        if (!timescale || !count || count > 500000) fail();
        if (!fixed) checked(sizes, sizes.body + 12, count, 4);
        var samples = [], dts = 0, stts = find(table, 'stts'), timingCount = u32(stts.body + 4);
        checked(stts, stts.body + 8, timingCount, 8);
        for (var t = 0; t < timingCount; t++) {
            var repeat = u32(stts.body + 8 + t * 8), delta = u32(stts.body + 12 + t * 8);
            if (!delta || repeat > count - samples.length) fail();
            for (var s = 0; s < repeat; s++) { samples.push({dts: dts, duration: delta, cts: 0, sync: true}); dts += delta; }
        }
        if (samples.length !== count) fail();
        for (var f = 0; f < table.length; f++) {
            var optional = table[f], entries = u32(optional.body + 4), index = 0;
            if (optional.type === 'ctts') {
                checked(optional, optional.body + 8, entries, 8);
                for (t = 0; t < entries; t++) {
                    repeat = u32(optional.body + 8 + t * 8);
                    var shift = u32(optional.body + 12 + t * 8);
                    if (byte(optional.body) === 1) shift = shift | 0;
                    if (repeat > count - index) fail();
                    for (s = 0; s < repeat; s++) samples[index++].cts = shift;
                }
                if (index !== count) fail();
            } else if (optional.type === 'stss') {
                checked(optional, optional.body + 8, entries, 4);
                for (s = 0; s < count; s++) samples[s].sync = false;
                for (t = 0; t < entries; t++) {
                    index = u32(optional.body + 8 + t * 4) - 1;
                    if (index < 0 || index >= count) fail();
                    samples[index].sync = true;
                }
            }
        }
        var chunks = null, stsc = find(table, 'stsc');
        for (f = 0; f < table.length; f++) if (table[f].type === 'stco' || table[f].type === 'co64') chunks = table[f];
        if (!chunks) fail();
        var chunkCount = u32(chunks.body + 4), width = chunks.type === 'co64' ? 8 : 4;
        var mappings = u32(stsc.body + 4), mapping = 0, sampleIndex = 0;
        checked(chunks, chunks.body + 8, chunkCount, width); checked(stsc, stsc.body + 8, mappings, 12);
        if (!mappings || u32(stsc.body + 8) !== 1) fail();
        for (var c = 1; c <= chunkCount; c++) {
            while (mapping + 1 < mappings && u32(stsc.body + 8 + (mapping + 1) * 12) <= c) mapping++;
            var perChunk = u32(stsc.body + 12 + mapping * 12), address = chunks.body + 8 + (c - 1) * width;
            var offset = width === 8 ? u64(address) : u32(address);
            if (!perChunk || perChunk > count - sampleIndex) fail();
            for (s = 0; s < perChunk; s++, sampleIndex++) {
                var size = fixed || u32(sizes.body + 12 + sampleIndex * 4);
                if (!size || offset < moov.end || offset + size > length) fail();
                samples[sampleIndex].start = offset; samples[sampleIndex].end = offset + size; offset += size;
            }
        }
        if (sampleIndex !== count) fail();
        media.push({id: id, scale: timescale, samples: samples, cursor: 0, duration: dts / timescale,
            video: text(child(mdia, 'hdlr').body + 8) === 'vide'});
        trex.push(box('trex', [number(0), number(id), number(1), number(0), number(0), number(0)]));
    }
    // HLS requires an empty initialization movie and real moof/tfdt/trun fragments.
    function initBox(item) {
        if (item.type === 'stsd') {
            var entries = boxes(item.body + 8, item.end), descriptions = [copy(item.body, item.body + 8)];
            for (var e = 0; e < entries.length; e++) {
                var entry = entries[e];
                if (entry.type !== 'bvc2') { descriptions.push(copy(entry.start, entry.end)); continue; }
                var children = boxes(entry.body + 78, entry.end), fields = [copy(entry.body, entry.body + 78)], configured = false;
                for (var c = 0; c < children.length; c++) {
                    var field = children[c];
                    if (field.type === 'bv2C') { fields.push(box('vvcC', [hongguoVvcConfig(copy(field.body, field.end))])); configured = true; }
                    else if (field.type !== 'free') fields.push(copy(field.start, field.end));
                }
                if (!configured) fail();
                // vvi1 permits parameter sets in media samples; their bytes stay unchanged.
                descriptions.push(box('vvi1', fields));
            }
            return box('stsd', descriptions);
        }
        if (item.type === 'stbl') return box('stbl', [initBox(child(item, 'stsd')),
            box('stts', [number(0), number(0)]), box('stsc', [number(0), number(0)]),
            box('stsz', [number(0), number(0), number(0)]), box('stco', [number(0), number(0)])]);
        if (/^(moov|trak|mdia|minf)$/.test(item.type)) {
            var contents = [], children = boxes(item.body, item.end);
            for (var k = 0; k < children.length; k++) if (!/^(mvex|pssh)$/.test(children[k].type)) contents.push(initBox(children[k]));
            if (item.type === 'moov') contents.push(box('mvex', trex));
            return box(item.type, contents);
        }
        var data = copy(item.start, item.end);
        if (/^(mvhd|tkhd|mdhd)$/.test(item.type)) {
            var version1 = byte(item.body) === 1;
            var at = item.body - item.start + (item.type === 'tkhd' ? (version1 ? 28 : 20) : (version1 ? 24 : 16));
            for (var z = 0; z < (version1 ? 8 : 4); z++) data[at + z] = 0;
        }
        return data;
    }
    var init = box('ftyp', [[105,115,111,54], number(1), [105,115,111,54,109,112,52,49]]).concat(initBox(moov));
    var primary = media[0], duration = 0;
    for (ti = 0; ti < media.length; ti++) { if (media[ti].video) primary = media[ti]; duration = Math.max(duration, media[ti].duration); }
    var cuts = [0];
    for (s = 1; s < primary.samples.length; s++) {
        var time = primary.samples[s].dts / primary.scale;
        if (primary.samples[s].sync && time - cuts[cuts.length - 1] >= 6) cuts.push(time);
    }
    cuts.push(duration);
    var segments = [], target = 1;
    for (var seq = 1; seq < cuts.length; seq++) {
        var groups = [], payloadSize = 0;
        for (ti = 0; ti < media.length; ti++) {
            var track = media[ti], selected = [], first = track.cursor;
            while (track.cursor < track.samples.length && track.samples[track.cursor].dts / track.scale < cuts[seq] - 0.000001) selected.push(track.samples[track.cursor++]);
            if (!selected.length) continue;
            var fields = [];
            for (s = 0; s < selected.length; s++) {
                var sample = selected[s];
                fields.push(number(sample.duration), number(sample.end - sample.start), number(sample.sync ? 0x02000000 : 0x01010000), number(sample.cts));
            }
            groups.push({track: track, samples: selected, fields: fields, offset: payloadSize, dts: track.samples[first].dts});
            for (s = 0; s < selected.length; s++) payloadSize += selected[s].end - selected[s].start;
        }
        function fragment(offset) {
            var traf = [];
            for (var g = 0; g < groups.length; g++) {
                var group = groups[g];
                traf.push(box('traf', [box('tfhd', [number(0x020000), number(group.track.id)]),
                    box('tfdt', [number(0x01000000), number(Math.floor(group.dts / 4294967296)), number(group.dts)]),
                    box('trun', [number(0x01000f01), number(group.samples.length), number(offset + group.offset)].concat(group.fields))]));
            }
            return box('moof', [box('mfhd', [number(0), number(seq)])].concat(traf));
        }
        var moofData = fragment(0); moofData = fragment(moofData.length + 8);
        var parts = [moofData, number(payloadSize + 8).concat([109,100,97,116])];
        for (var g = 0; g < groups.length; g++) for (s = 0; s < groups[g].samples.length; s++) parts.push(groups[g].samples[s]);
        var seconds = cuts[seq] - cuts[seq - 1]; target = Math.max(target, Math.ceil(seconds));
        segments.push('#EXTINF:' + seconds.toFixed(6) + ',\ndata:video/mp4;base64,' + base64(parts));
    }
    return '#EXTM3U\n#EXT-X-VERSION:7\n#EXT-X-TARGETDURATION:' + target + '\n#EXT-X-PLAYLIST-TYPE:VOD\n#EXT-X-MEDIA-SEQUENCE:0\n' +
        '#EXT-X-INDEPENDENT-SEGMENTS\n#EXT-X-MAP:URI="data:video/mp4;base64,' + base64([init]) + '"\n' + segments.join('\n') + '\n#EXT-X-ENDLIST\n';
}
