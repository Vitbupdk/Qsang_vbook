// Allin1_Trans: Language tables, unified CJK regex (incl. F900 + Ext-B surrogates),
// script detection, untranslated / refusal / truncation checks, and safe web-junk filter.
// Single global symbol: CoreLang. Strict ES5.
var CoreLang = (function () {
    var CONVERT_LANG = "vi-convert";
    var HAN_RE = /[\u3400-\u9fff\uf900-\ufaff]|[\ud840-\ud87f][\udc00-\udfff]/;
    var HAN_GLOBAL_RE = /[\u3400-\u9fff\uf900-\ufaff]|[\ud840-\ud87f][\udc00-\udfff]/g;
    var HAN_RUN_RE = /(?:[\u3400-\u9fff\uf900-\ufaff]|[\ud840-\ud87f][\udc00-\udfff])+/g;
    var VI_DIACRITIC_RE = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹĂÂĐÊÔƠƯ]/;
    var VI_DIACRITIC_G = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹĂÂĐÊÔƠƯ]/g;

    var JUNK_RE = /(全手打|无错站|无错小说|记住(?:我们|本站|本书|网址)|请记住|一秒记住|首发域名|最新网址|备用网址|最新章节.{0,12}(?:阅读|首发|更新|请)|免费阅读全文|无弹窗|笔趣[阁閣]|加入书签|收藏本站|下一页继续|点击下一页|手机(?:版|用户).{0,12}(?:阅读|浏览|访问)|本章完|本章未完|未完待续|求月票|求推荐票|www\.|https?:\/\/|[a-z0-9]{2,}\.(?:com|net|cc|org|info|xyz|la)\b)/i;
    var JUNK_SPAN_RE = /[【\[(（][^【】\[\]()（）\n]{0,40}(?:网址|笔趣[阁閣]|www\.|\.com|\.net|一秒记住|无弹窗|记住本站)[^【】\[\]()（）\n]{0,40}[】\])）]/g;

    var REF_EN_RE = /\b(?:I\s*(?:am|'m)\s*(?:sorry|unable)|I\s*(?:cannot|can't|can not|won't)\s+(?:help|assist|translate|provide|continue|comply|fulfill)|cannot\s+translate\s+(?:this|the)\s+(?:content|text|passage)|against\s+(?:my|our|the)\s+(?:guidelines|polic(?:y|ies)|safety)|violat\w*\s+(?:my|our|the)?\s*(?:guidelines|polic(?:y|ies)|safety)|as an ai\b|inappropriate or explicit content)\b/i;
    var REF_VI_RE = /^\s*(?:xin lỗi|rất tiếc|tôi xin lỗi|mình xin lỗi)[^\n]{0,80}(?:không thể|không được phép|không hỗ trợ)[^\n]{0,60}(?:dịch|hỗ trợ|giúp|tiếp tục|cung cấp|xử lý)/i;

    var NAMES = {
        "zh": "tiếng Trung", "zh-CN": "tiếng Trung giản thể", "zh-TW": "tiếng Trung phồn thể",
        "en": "tiếng Anh", "vi": "tiếng Việt", "ja": "tiếng Nhật", "ko": "tiếng Hàn",
        "hi": "tiếng Hindi", "ar": "tiếng Ả Rập", "ru": "tiếng Nga", "de": "tiếng Đức",
        "fr": "tiếng Pháp", "es": "tiếng Tây Ban Nha", "pt": "tiếng Bồ Đào Nha", "it": "tiếng Ý",
        "tr": "tiếng Thổ Nhĩ Kỳ", "id": "tiếng Indonesia", "th": "tiếng Thái", "af": "tiếng Afrikaans",
        "sq": "tiếng Albania", "hy": "tiếng Armenia", "az": "tiếng Azerbaijan", "eu": "tiếng Basque",
        "be": "tiếng Belarus", "bn": "tiếng Bengal", "bs": "tiếng Bosnia", "hr": "tiếng Croatia",
        "cs": "tiếng Séc", "da": "tiếng Đan Mạch", "nl": "tiếng Hà Lan", "et": "tiếng Estonia",
        "fil": "tiếng Filipino", "fi": "tiếng Phần Lan", "gl": "tiếng Galicia", "ka": "tiếng Gruzia",
        "el": "tiếng Hy Lạp", "gu": "tiếng Gujarat", "he": "tiếng Do Thái", "hu": "tiếng Hungary",
        "is": "tiếng Iceland", "ga": "tiếng Ireland", "kn": "tiếng Kannada", "kk": "tiếng Kazakh",
        "lv": "tiếng Latvia", "lt": "tiếng Litva", "mk": "tiếng Macedonia", "ms": "tiếng Mã Lai",
        "ml": "tiếng Malayalam", "mr": "tiếng Marathi", "mn": "tiếng Mông Cổ", "ne": "tiếng Nepal",
        "no": "tiếng Na Uy", "fa": "tiếng Ba Tư", "pl": "tiếng Ba Lan", "pa": "tiếng Punjab",
        "ro": "tiếng Romania", "sr": "tiếng Serbia", "sk": "tiếng Slovakia", "sl": "tiếng Slovenia",
        "sw": "tiếng Swahili", "sv": "tiếng Thụy Điển", "ta": "tiếng Tamil", "te": "tiếng Telugu",
        "uk": "tiếng Ukraina", "ur": "tiếng Urdu", "uz": "tiếng Uzbek", "cy": "tiếng Wales"
    };

    var SCRIPTS = {
        kana: /[\u3040-\u30ff\u31f0-\u31ff]/g,
        hangul: /[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g,
        han: HAN_GLOBAL_RE,
        cyrillic: /[\u0400-\u04ff]/g,
        arabic: /[\u0600-\u06ff\u0750-\u077f]/g,
        hebrew: /[\u0590-\u05ff]/g,
        greek: /[\u0370-\u03ff]/g,
        thai: /[\u0e00-\u0e7f]/g,
        devanagari: /[\u0900-\u097f]/g,
        bengali: /[\u0980-\u09ff]/g,
        latin: /[A-Za-z\u00c0-\u024f\u1e00-\u1eff]/g
    };

    var LANG_SCRIPT = {
        "zh": "han", "zh-CN": "han", "zh-TW": "han", "ja": "kana", "ko": "hangul",
        "ru": "cyrillic", "uk": "cyrillic", "be": "cyrillic", "mk": "cyrillic", "sr": "cyrillic",
        "kk": "cyrillic", "mn": "cyrillic", "ar": "arabic", "fa": "arabic", "ur": "arabic",
        "he": "hebrew", "el": "greek", "th": "thai", "hi": "devanagari", "mr": "devanagari",
        "ne": "devanagari", "bn": "bengali", "hy": "armenian", "ka": "georgian", "gu": "gujarati",
        "pa": "gurmukhi", "ta": "tamil", "te": "telugu", "kn": "kannada", "ml": "malayalam"
    };

    var SCRIPT_LANG = { han: "zh", kana: "ja", hangul: "ko", thai: "th" };

    function hasHan(text) {
        return HAN_RE.test(String(text || ""));
    }

    function countHan(text) {
        var m = String(text || "").match(HAN_GLOBAL_RE);
        return m ? m.length : 0;
    }

    function hasViDiacritic(text) {
        return VI_DIACRITIC_RE.test(String(text || ""));
    }

    function languageName(code) {
        var v = String(code || "");
        if (!v || v === "auto") return "ngôn ngữ nguồn được tự động nhận diện";
        return NAMES[v] ? (NAMES[v] + " (" + v + ")") : v;
    }

    function countScript(text, script) {
        var pat = SCRIPTS[script];
        if (!pat) return 0;
        var m = String(text || "").match(pat);
        return m ? m.length : 0;
    }

    function dominantScript(text) {
        var v = String(text || "");
        var kana = countScript(v, "kana");
        var han = countScript(v, "han");
        if (kana > 0 && kana * 10 >= han) return "kana";
        var best = "";
        var bestCount = 0;
        for (var sc in SCRIPTS) {
            if (!SCRIPTS.hasOwnProperty(sc) || sc === "kana") continue;
            var c = countScript(v, sc);
            if (c > bestCount) { best = sc; bestCount = c; }
        }
        return best;
    }

    function languageScript(code) {
        return LANG_SCRIPT[String(code || "")] || "latin";
    }

    function looksVietnamese(text) {
        var v = String(text || "");
        var letters = countScript(v, "latin");
        if (letters < 20) return false;
        var marks = v.match(VI_DIACRITIC_G);
        return (marks ? marks.length : 0) >= letters * 0.03;
    }

    function detectLanguage(text) {
        var sc = dominantScript(text);
        if (sc === "latin") return looksVietnamese(text) ? "vi" : "";
        return SCRIPT_LANG[sc] || "";
    }

    function writesHan(code) {
        var sc = languageScript(code);
        return sc === "han" || sc === "kana";
    }

    function isChineseCode(code) {
        var v = String(code || "").toLowerCase();
        return v === "zh" || v.indexOf("zh-") === 0;
    }

    function isChineseSource(text, from) {
        if (isChineseCode(from)) return true;
        var f = String(from || "auto").toLowerCase();
        if (f !== "auto" && f !== "") return false;
        return dominantScript(text) === "han";
    }

    function isZhToVi(from, to) {
        var f = String(from || "").toLowerCase();
        var t = String(to || "").toLowerCase();
        var zhOk = f === "zh" || f === "zh-cn" || f === "zh-tw" || f === "auto" || f === "";
        var viOk = t === "vi" || t === "";
        return zhOk && viOk;
    }

    function sourceDiffers(text, from, to) {
        var src = String(from || "auto");
        var dst = String(to || "");
        if (!dst) return false;
        if (src !== "auto" && src !== "") {
            if (isChineseCode(src) && isChineseCode(dst)) return false;
            return src !== dst;
        }
        var sc = dominantScript(text);
        if (!sc) return false;
        var dstSc = languageScript(dst);
        if (sc !== "latin" || dstSc !== "latin") return sc !== dstSc;
        var vi = looksVietnamese(text);
        return dst === "vi" ? !vi : vi;
    }

    function compareWords(text) {
        var m = String(text || "").toLowerCase().match(/[a-z\u00c0-\u024f\u1e00-\u1eff\u0400-\u04ff]{3,}/g);
        return m || [];
    }

    function isUntranslated(translated, original, from, to) {
        var out = String(translated || "");
        var inp = String(original || "");
        if (!out.trim() || !sourceDiffers(inp, from, to)) return false;
        if (out.replace(/\s+/g, " ").trim() === inp.replace(/\s+/g, " ").trim()) {
            return inp.trim().length >= 8;
        }
        var sc = dominantScript(inp);
        if (sc && sc !== "latin" && sc !== languageScript(to)) {
            var origCount = countScript(inp, sc);
            if (origCount < 10) return false;
            if (sc === "han" && languageScript(to) === "kana") {
                return countScript(out, "kana") < Math.max(5, origCount * 0.05);
            }
            var rem = countScript(out, sc);
            var ratio = sc === "han" ? 0.2 : 0.5;
            return rem >= 10 && rem >= origCount * ratio;
        }
        if (sc === "latin" && languageScript(to) === "latin") {
            var sw = compareWords(inp);
            if (sw.length < 12) return false;
            var ow = {};
            var pw = compareWords(out);
            for (var i = 0; i < pw.length; i++) ow[pw[i]] = 1;
            var shared = 0;
            for (var j = 0; j < sw.length; j++) {
                if (ow[sw[j]]) shared++;
            }
            return shared >= sw.length * 0.75;
        }
        return false;
    }

    function nonEmptyLines(text) {
        var m = String(text || "").match(/[^\s][^\n]*/g);
        return m ? m.length : 0;
    }

    // Strict refusal check: short output relative to source Han count + refusal phrasing at head (never dialogue).
    function isLlmRefusal(out, src, to) {
        var han = countHan(src);
        if (han < 120) return false;
        var o = String(out || "").replace(/^\s+|\s+$/g, "");
        if (!o) return false;
        if (o.length >= han * 0.9) return false;
        var head = o.slice(0, 400);
        if (String(to || "vi") === "vi" && REF_EN_RE.test(head)) return true;
        if (REF_VI_RE.test(head) && !/^[“"「『—\-]/.test(head)) return true;
        return false;
    }

    function isTruncated(out, src) {
        var han = countHan(src);
        if (han < 300) return false;
        var inL = nonEmptyLines(src);
        var outL = nonEmptyLines(out);
        return String(out || "").length < han * 1.6 && outL < inL * 0.5;
    }

    // Safe web-junk line filter for LLM inputs ONLY (NEVER run before Dau).
    function filterWebJunkLines(raw) {
        var text = String(raw || "");
        if (!text) return text;
        var lines = text.split("\n");
        var keep = [];
        var dropLines = 0;
        var dropChars = 0;
        for (var i = 0; i < lines.length; i++) {
            var ln = lines[i].replace(JUNK_SPAN_RE, "");
            var t = ln.replace(/^\s+|\s+$/g, "");
            if (t && t.length <= 60 && JUNK_RE.test(t) && countHan(t.replace(JUNK_RE, "")) < 6) {
                dropLines++;
                dropChars += lines[i].length;
                continue;
            }
            keep.push(ln);
        }
        var joined = keep.join("\n");
        if ((lines.length >= 6 && dropLines > lines.length * 0.3) || dropChars > text.length * 0.25 || countHan(joined) < 50) {
            return text;
        }
        return joined;
    }

    function isBoundaryChar(ch) {
        return !ch || !/[0-9A-Za-z\u00c0-\u024f\u1e00-\u1eff\u0370-\u03ff\u0400-\u04ff\u0590-\u05ff\u0600-\u06ff]/.test(ch);
    }

    function termInText(text, term) {
        var val = String(text || "");
        var needle = String(term || "");
        if (!needle) return false;
        if (/[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff\uac00-\ud7af\u0e00-\u0e7f]/.test(needle) || HAN_RE.test(needle)) {
            return val.indexOf(needle) >= 0;
        }
        var pos = val.indexOf(needle);
        while (pos >= 0) {
            if (isBoundaryChar(val.charAt(pos - 1)) && isBoundaryChar(val.charAt(pos + needle.length))) {
                return true;
            }
            pos = val.indexOf(needle, pos + 1);
        }
        return false;
    }

    function isMemoryTerm(term, target, text, chineseSource) {
        var src = String(term || "").trim();
        if (!src || src === String(target || "").trim()) return false;
        if (chineseSource) {
            return HAN_RE.test(src) && String(text || "").indexOf(src) >= 0;
        }
        if (!termInText(text, src)) return false;
        var f = src.charAt(0);
        return f !== f.toLowerCase() || f === f.toUpperCase();
    }

    function collectHanRuns(text, limit) {
        var matches = String(text || "").match(HAN_RUN_RE) || [];
        var seen = {};
        var items = [];
        for (var i = 0; i < matches.length; i++) {
            var frag = String(matches[i]);
            if (seen[frag]) continue;
            seen[frag] = 1;
            items.push(frag);
            if (limit > 0 && items.length >= limit) break;
        }
        items.sort(function (a, b) { return b.length - a.length; });
        return items;
    }

    function replaceHanFragment(text, frag, replacement) {
        var parts = String(text || "").split(frag);
        var out = parts[0];
        for (var i = 1; i < parts.length; i++) {
            var before = out.charAt(out.length - 1);
            var after = parts[i].charAt(0);
            var v = replacement;
            if (/[0-9A-Za-z\u00c0-\u024f\u1e00-\u1eff]/.test(before)) v = " " + v;
            if (/[0-9A-Za-z\u00c0-\u024f\u1e00-\u1eff]/.test(after)) v += " ";
            out += v + parts[i];
        }
        return out;
    }

    function applyHanReplacements(text, mapObj) {
        var keys = Object.keys(mapObj || {});
        keys.sort(function (a, b) { return b.length - a.length; });
        var out = String(text || "");
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i];
            var rep = String(mapObj[k] || "")
                .replace(/\s*[(\uff08][^()\uff08\uff09]*(?:[\u3400-\u9fff\uf900-\ufaff]|[\ud840-\ud87f][\udc00-\udfff])[^()\uff08\uff09]*[)\uff09]/g, "")
                .trim();
            if (!rep || hasHan(rep)) continue;
            out = replaceHanFragment(out, k, rep);
        }
        return out;
    }

    function surgicalQtRepair(text, to) {
        if (String(to || "vi") !== "vi") return String(text || "");
        var frags = collectHanRuns(text, 0);
        if (frags.length === 0) return String(text || "");
        var rep = {};
        for (var i = 0; i < frags.length; i++) {
            var f = frags[i];
            var v = CoreEnv.tryQtTranslate(f, "vp", { first_capitalize: false });
            if (!v || hasHan(v)) v = CoreEnv.tryQtTranslate(f, "hv", { first_capitalize: false });
            if (v) rep[f] = v.trim();
        }
        return applyHanReplacements(text, rep);
    }

    var GENERIC_HAN_TERMS = {
        "商会": 1, "寺庙": 1, "宗门": 1, "长老": 1, "弟子": 1, "家族": 1,
        "城池": 1, "客栈": 1, "酒楼": 1, "商铺": 1, "店铺": 1
    };
    var RELATIONAL_HAN_TITLES = {
        "大师兄": 1, "二师兄": 1, "三师兄": 1, "师兄": 1, "师弟": 1,
        "师姐": 1, "师妹": 1, "师父": 1, "师傅": 1, "前辈": 1, "晚辈": 1,
        "道友": 1, "施主": 1, "少主": 1, "家主": 1, "宗主": 1
    };

    function isGenericHanTerm(term) {
        return !!GENERIC_HAN_TERMS[String(term || "").trim()];
    }

    function isRelationalHanTitle(term) {
        return !!RELATIONAL_HAN_TITLES[String(term || "").trim()];
    }

    function stripHanForPrompt(text) {
        return String(text || "")
            .replace(/(?:[\u3400-\u9fff\uf900-\ufaff]|[\ud840-\ud87f][\udc00-\udfff])+/g, " ")
            .replace(/\(\s*\)|\[\s*\]/g, " ")
            .replace(/\s+/g, " ")
            .replace(/\s+([,.;:])/g, "$1")
            .replace(/^\s*[,;:：\-]+|[,;:：\-]+\s*$/g, "")
            .trim();
    }

    // Anchored at start of line (or optional short bracket prefix like [Tên truyện]) so normal prose containing "Chương N" is never truncated.
    function normalizeChapterTitleLine(line) {
        var s = String(line || "").replace(/\s+/g, " ").trim();
        if (!s || s.length > 140) return s;
        if (/^[“"‘'「『—\-]/.test(s)) return s;
        var m = s.match(/^(?:[【\[]\s*[^】\]]{1,40}[】\]]\s*)?Chương\s*(\d+)\s*[:：.\-]?\s*(.*)$/i);
        if (!m) return s;
        var rest = String(m[2] || "").replace(/^[\s:：.\-]+|[\s:：.\-]+$/g, "");
        return rest ? ("Chương " + m[1] + ": " + rest) : ("Chương " + m[1]);
    }

    // Unicode-safe Vietnamese style normalization (no ASCII \w bug on accented Vietnamese words).
    function normalizeVietnameseStyle(text) {
        var out = String(text || "");
        var realms = ["Trúc Cơ", "Kim Đan", "Nguyên Anh", "Luyện Khí", "Hóa Thần"];
        for (var i = 0; i < realms.length; i++) {
            out = out.split(realms[i] + " Kỳ").join(realms[i] + " kỳ");
        }
        return out.replace(/(^|[\s,.;:!?“"‘'—\-])([^\s,.;:!?“"‘'—\-]{1,20}\s+nói xong)\s+liền(?=$|[\s,.;:!?])/gi, "$1$2,");
    }

    function qaMetrics(source, draft) {
        var src = String(source || "");
        var out = String(draft || "");
        var lines = out.split("\n");
        var hanLines = 0;
        for (var i = 0; i < lines.length; i++) {
            if (hasHan(lines[i])) hanLines++;
        }
        var convertPhrases = ["chỉ thấy", "không khỏi", "nói xong liền", "trong lòng thầm nghĩ",
            "mặt đầy", "ánh mắt lóe", "một tia", "một mạt"];
        var low = out.toLowerCase();
        var convertHits = 0;
        for (var j = 0; j < convertPhrases.length; j++) {
            var pos = 0;
            while (true) {
                pos = low.indexOf(convertPhrases[j], pos);
                if (pos < 0) break;
                convertHits++;
                pos += convertPhrases[j].length;
            }
        }
        var sourceLines = nonEmptyLines(src);
        var draftLines = nonEmptyLines(out);
        return {
            hanChars: countHan(out),
            hanLines: hanLines,
            sourceLines: sourceLines,
            draftLines: draftLines,
            lineRatio: sourceLines ? Math.round((draftLines / sourceLines) * 100) / 100 : 0,
            convertHits: convertHits
        };
    }

    function postCleanTranslation(text) {
        var s = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
        if (!s) return "";
        // 1. Strip outer markdown code fence ONLY when it wraps the entire output (no inner fence lines)
        var fence = s.match(/^\x60{3}[a-zA-Z0-9_-]*[ \t]*\n([\s\S]*?)\n\x60{3}$/);
        if (fence && fence[1].indexOf("\n\x60\x60\x60") === -1) {
            s = fence[1].trim();
        }
        // 2. Strip echoed XML wrapper tags ONLY (preserves HTML tags like <p>, <br>, <div>)
        s = s.replace(/^<(?:input|output|result|translation)>\s*/i, "")
             .replace(/\s*<\/(?:input|output|result|translation)>$/i, "")
             .trim();
        if (!s) return "";

        var lines = s.split("\n");
        // 3. Strip leading AI meta preamble line(s) — MUST contain explicit translation/skill cue, NEVER dialogue
        var metaHeadRe = /^(?:(?:dưới đây là|đây là|sau đây là)\s+(?:bản dịch|phần dịch|kết quả dịch|chương(?:\s+truyện)?\s+đã dịch)[^\n]{0,120}(?::|\.|!)?|bản dịch(?:\s+(?:hoàn chỉnh|đầy đủ|tiếng việt|sạch|chương[^\n]{0,40}))?\s*:|(?:here is|below is)\s+(?:the\s+)?(?:complete\s+|clean\s+|vietnamese\s+)?translation[^\n]{0,100}:?|translation\s*:|kết quả dịch\s*:|(?:không tìm thấy file(?:\s+skill)?|file skill)[^\n]{0,140}(?::|\.|!)?|(?:đã dịch xong|dịch xong rồi|em đã đọc|tôi đã đọc|mình đã đọc|đã nạp)[^\n]{0,120}(?:skill|quy tắc|hồ sơ|glossary|bản dịch|pha\s*1|ngay bên dưới)[^\n]{0,60}(?::|\.|!)?)\s*$/i;
        var cutHead = 0;
        var strippedHead = 0;
        while (cutHead < lines.length && cutHead < 8 && strippedHead < 3) {
            var ln = lines[cutHead].replace(/^\s+|\s+$/g, "");
            if (!ln) { cutHead++; continue; }
            if (ln.length <= 180 && !/^[“"‘'「『—\-–\[]/.test(ln) && metaHeadRe.test(ln)) {
                cutHead++;
                strippedHead++;
                continue;
            }
            break;
        }
        if (strippedHead > 0 && cutHead < lines.length) {
            var remainHead = lines.slice(cutHead).join("\n").trim();
            if (remainHead) lines = lines.slice(cutHead);
        }

        // 4. Strip trailing AI meta note / disclaimer — MUST contain AI/translator meta cue
        var metaTailRe = /^(?:(?:lưu ý|ghi chú|chú thích|note|disclaimer)\s*[:：]?\s*[^\n]{0,180}(?:bản dịch|đã dịch|dịch giả|tôi đã|mình đã|em đã|nguyên tác|nguyên văn|văn phong|xưng hô|thuật ngữ|glossary|kiểm duyệt|giữ nguyên|chỉnh sửa|chuyển ngữ|hán việt|translation|translated|original|context)|nếu (?:bạn|anh|chị) (?:muốn|cần)[^\n]{0,140}(?:sửa|đổi|dịch|xưng hô|văn phong|tiếp|chương)|hy vọng bản dịch[^\n]{0,120}|(?:mình|em|tôi) đã (?:dịch|giữ nguyên|chuyển ngữ|cập nhật)[^\n]{0,140}(?:bản dịch|chương|nguyên tác|văn phong|xưng hô))[^\n]{0,80}$/i;
        var dividerRe = /^(?:-{3,}|\*{3,}|_{3,})$/;
        var strippedTail = 0;
        while (lines.length > 1 && strippedTail < 4) {
            var last = lines[lines.length - 1].replace(/^\s+|\s+$/g, "");
            if (!last) { lines.pop(); continue; }
            if (strippedTail > 0 && dividerRe.test(last)) {
                lines.pop();
                continue;
            }
            if (last.length <= 220 && !/^[“"‘'「『—\-–\[]/.test(last) && metaTailRe.test(last)) {
                lines.pop();
                strippedTail++;
                continue;
            }
            break;
        }
        for (var n = 0; n < lines.length; n++) {
            if (lines[n].trim()) {
                lines[n] = normalizeChapterTitleLine(lines[n]);
                break;
            }
        }
        return normalizeVietnameseStyle(lines.join("\n").replace(/\n{3,}/g, "\n\n").trim());
    }

    function resolveStyle(style, chineseSource) {
        var s = String(style || "").trim();
        if (s && s !== "natural" && s !== "auto") return s;
        return chineseSource ? "huyen-huyen" : "tu-nhien";
    }

    function nonChineseNote(chineseSource) {
        if (chineseSource) return "";
        return "Nguyên tác không phải tiếng Trung: bỏ qua mọi chỉ dẫn chỉ dành cho truyện Trung Quốc " +
            "(Hán Việt, xưng hô cổ phong, địa danh hay văn hóa Trung Quốc). Tên riêng giữ nguyên hoặc phiên âm " +
            "theo ngôn ngữ gốc của truyện, xưng hô dựa trên quan hệ và văn hóa của nguyên tác.";
    }

    return {
        CONVERT_LANG: CONVERT_LANG,
        HAN_RE: HAN_RE,
        HAN_GLOBAL_RE: HAN_GLOBAL_RE,
        HAN_RUN_RE: HAN_RUN_RE,
        VI_DIACRITIC_RE: VI_DIACRITIC_RE,
        hasHan: hasHan,
        countHan: countHan,
        hasViDiacritic: hasViDiacritic,
        languageName: languageName,
        dominantScript: dominantScript,
        detectLanguage: detectLanguage,
        writesHan: writesHan,
        isChineseCode: isChineseCode,
        isChineseSource: isChineseSource,
        isZhToVi: isZhToVi,
        sourceDiffers: sourceDiffers,
        nonEmptyLines: nonEmptyLines,
        isUntranslated: isUntranslated,
        isLlmRefusal: isLlmRefusal,
        isTruncated: isTruncated,
        filterWebJunkLines: filterWebJunkLines,
        termInText: termInText,
        isMemoryTerm: isMemoryTerm,
        collectHanRuns: collectHanRuns,
        replaceHanFragment: replaceHanFragment,
        applyHanReplacements: applyHanReplacements,
        surgicalQtRepair: surgicalQtRepair,
        isGenericHanTerm: isGenericHanTerm,
        isRelationalHanTitle: isRelationalHanTitle,
        stripHanForPrompt: stripHanForPrompt,
        normalizeChapterTitleLine: normalizeChapterTitleLine,
        normalizeVietnameseStyle: normalizeVietnameseStyle,
        qaMetrics: qaMetrics,
        postCleanTranslation: postCleanTranslation,
        resolveStyle: resolveStyle,
        nonChineseNote: nonChineseNote
    };
})();
