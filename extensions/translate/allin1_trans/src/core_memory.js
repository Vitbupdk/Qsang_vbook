// Allin1_Trans: Unified Knowledge Bus (T0-T5 precedence, fingerprint cache,
// bigram matching, reverse lookup for traTu, epoch snapshots, conflict log, anti-poisoning).
// Single global symbol: CoreMemory. Strict ES5.
var CoreMemory = (function () {
    var BUS_V = 2;
    var BUS_TTL_MS = 120000;
    var TABLE_NGHIA = "nghia";
    var TABLE_MEM = "translation_memory";
    var TABLE_GLOSS = "bridge_glossary";
    var TABLE_PROF = "bridge_book_profile";
    var TABLE_CAND = "a1_candidates";
    var MAX_MEM_ROWS = 2000;
    var MAX_CONFLICTS = 60;

    var SURNAMES_RE = /[王李张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶阎余潘杜戴夏钟汪田任姜范方石姚谭廖邹熊金陆郝孔白崔康毛邱秦江史顾侯邵孟龙万段雷钱汤尹黎易常武乔贺赖龚文]/;

    function fpList(rows) {
        var h = 0;
        if (!Array.isArray(rows)) return "0:0";
        for (var i = 0; i < rows.length; i++) {
            var r = rows[i];
            if (!r) continue;
            var s = String(r.key || "") + "=" + String(r.value || "");
            for (var j = 0; j < s.length; j++) {
                h = ((h * 31) + s.charCodeAt(j)) | 0;
            }
        }
        return rows.length + ":" + h;
    }

    function fpMap(obj) {
        if (!obj || typeof obj !== "object") return "0:0";
        var ks = Object.keys(obj).sort();
        var h = 0;
        for (var i = 0; i < ks.length; i++) {
            var s = ks[i] + "=" + String(obj[ks[i]]);
            for (var j = 0; j < s.length; j++) {
                h = ((h * 31) + s.charCodeAt(j)) | 0;
            }
        }
        return ks.length + ":" + h;
    }

    function safeBookNames() {
        try {
            if (typeof localBook !== "undefined" && localBook && typeof localBook.getNames === "function") {
                return localBook.getNames() || {};
            }
        } catch (e) {}
        return {};
    }

    function safeQtNames() {
        try {
            if (typeof localBook !== "undefined" && localBook && typeof localBook.getQtNames === "function") {
                return localBook.getQtNames() || {};
            }
        } catch (e) {}
        return {};
    }

    function safeQtVp() {
        try {
            if (typeof localBook !== "undefined" && localBook && typeof localBook.getQtVietPhrases === "function") {
                return localBook.getQtVietPhrases() || {};
            }
        } catch (e) {}
        return {};
    }

    function readDauBlacklist(bookId) {
        if (!bookId) return {};
        var raw = CoreEnv.privGet("a1_dau_bl:" + String(bookId));
        var obj = CoreEnv.safeJsonParse(raw);
        if (!obj || typeof obj !== "object") return {};
        return obj.bo && typeof obj.bo === "object" ? obj.bo : obj;
    }

    function saveDauBlacklist(bookId, dauHash, boMap) {
        if (!bookId) return;
        CoreEnv.privSet("a1_dau_bl:" + String(bookId), JSON.stringify({
            dau: String(dauHash || ""),
            bo: boMap && typeof boMap === "object" ? boMap : {},
            at: Date.now()
        }));
        CoreEnv.verBump(String(bookId), "dau_blacklist");
        invalidate(bookId);
    }

    function fingerprint(bookId) {
        var bId = String(bookId || "");
        var nghiaBook = CoreEnv.dbList(bId, TABLE_NGHIA, 1000);
        var nghiaGlobal = CoreEnv.dbList("", TABLE_NGHIA, 1000);
        var qtNames = safeQtNames();
        var qtCount = Object.keys(qtNames).length;
        return [
            BUS_V,
            fpList(nghiaBook),
            fpList(nghiaGlobal),
            CoreEnv.verGet(bId, TABLE_MEM),
            CoreEnv.dbCount(bId, TABLE_MEM),
            CoreEnv.verGet(bId, TABLE_GLOSS),
            CoreEnv.dbCount(bId, TABLE_GLOSS),
            CoreEnv.verGet(bId, TABLE_CAND),
            CoreEnv.dbCount(bId, TABLE_CAND),
            fpMap(safeBookNames()),
            qtCount,
            CoreEnv.verGet(bId, "dau_blacklist")
        ].join("|");
    }

    function parseGlossValue(rawVal, defaultKind) {
        var s = String(rawVal || "").trim();
        if (!s) return null;
        if (s.charAt(0) === "{") {
            var o = CoreEnv.safeJsonParse(s);
            if (o && typeof o === "object") {
                var dst = String(o.dst || o.value || o.target || "").trim();
                if (dst) {
                    var hasK = !!(o.kind || o.type);
                    return {
                        dst: dst,
                        kind: String(o.kind || o.type || defaultKind || "term").trim() || "term",
                        explicitKind: hasK,
                        note: String(o.note || "").trim(),
                        gender: String(o.gender || "").trim(),
                        role: String(o.role || "").trim(),
                        aliases: Array.isArray(o.aliases) ? o.aliases : [],
                        relationships: Array.isArray(o.relationships) ? o.relationships : [],
                        autoNote: String(o.autoNote || "").trim(),
                        origin: String(o.origin || "").trim(),
                        updatedAt: Number(o.updatedAt || 0)
                    };
                }
            }
        }
        if (s.indexOf(" | ") !== -1) {
            var parts = s.split(" | ");
            var pd = String(parts[0] || "").trim();
            if (pd) {
                return {
                    dst: pd,
                    kind: String(parts[1] || defaultKind || "term").trim() || "term",
                    explicitKind: true,
                    note: parts.length > 2 ? parts.slice(2).join(" | ").trim() : "",
                    gender: "", role: "", aliases: [], relationships: [], autoNote: "", origin: "", updatedAt: 0
                };
            }
        }
        return { dst: s, kind: defaultKind || "term", explicitKind: false, note: "", gender: "", role: "", aliases: [], relationships: [], autoNote: "", origin: "", updatedAt: 0 };
    }

    function normalizeKind(k) {
        var v = String(k || "term").toLowerCase().trim();
        if (v === "character") return "person";
        if (v === "organization") return "sect";
        if (v === "common_term" || v === "common") return "common";
        if (v === "relational_title" || v === "relational") return "relational";
        if (v === "person" || v === "place" || v === "sect" || v === "title" || v === "item" ||
            v === "address" || v === "term" || v === "common" || v === "relational" ||
            v === "realm" || v === "technique") {
            return v;
        }
        return "term";
    }

    function classifyKind(src, kind) {
        var k = normalizeKind(kind);
        if (CoreLang.isGenericHanTerm && CoreLang.isGenericHanTerm(src)) return "common";
        if (CoreLang.isRelationalHanTitle && CoreLang.isRelationalHanTitle(src)) return "relational";
        return k;
    }

    function isPersonOrPlace(kind) {
        var k = normalizeKind(kind);
        return k === "person" || k === "place";
    }

    function isPoisoned(src, dst, allowHanDst) {
        if (!src || !dst) return true;
        if (src === dst) return true;
        if (!allowHanDst && CoreLang.hasHan(dst)) return true;
        return false;
    }

    // Precedence rules (T0 highest -> T5 lowest):
    // T0: nghia[bookId], localBook.getNames() (Han keys)
    // T1: translation_memory (manual/analyze), bridge_glossary
    // T2: nghia[""] global (beats T1 for term/address; loses to T1 for person/place)
    // T3: translation_memory (auto)
    // T4: a1_candidates (Dau /ten quarantined)
    // T5: QT Names (minus Dau /loc blacklist), QT VietPhrases
    function effectiveRank(tier, kind) {
        if (tier === 0) return 0;
        if (tier === 2 && !isPersonOrPlace(kind)) return 0.5;
        return tier;
    }

    function insertEntry(map, conflicts, src, entry, tier, origin, allowHanDst) {
        var k = String(src || "").trim();
        var d = String(entry.dst || "").trim();
        if (isPoisoned(k, d, allowHanDst)) return;
        if (origin === "mem_alias" && CoreLang.isGenericHanTerm && (CoreLang.isGenericHanTerm(k) || CoreLang.isRelationalHanTitle(k))) return;
        var existing = map[k];
        var kind = classifyKind(k, (!entry.explicitKind && tier === 2 && existing) ? existing.kind : entry.kind);
        var rank = effectiveRank(tier, kind);
        if (!existing) {
            map[k] = {
                src: k,
                dst: d,
                kind: kind,
                note: String(entry.note || "").trim(),
                gender: String(entry.gender || "").trim(),
                role: String(entry.role || "").trim(),
                aliases: Array.isArray(entry.aliases) ? entry.aliases.slice(0) : [],
                relationships: Array.isArray(entry.relationships) ? entry.relationships.slice(0) : [],
                autoNote: String(entry.autoNote || "").trim(),
                tier: tier,
                rank: rank,
                origin: origin || entry.origin || "",
                updatedAt: Number(entry.updatedAt || 0)
            };
            return;
        }
        if (existing.dst !== d && existing.tier <= 3 && tier <= 3 && conflicts.length < MAX_CONFLICTS) {
            conflicts.push({
                src: k,
                winner: existing.rank <= rank ? (existing.origin + ":" + existing.dst) : (origin + ":" + d),
                loser: existing.rank <= rank ? (origin + ":" + d) : (existing.origin + ":" + existing.dst)
            });
        }
        var shouldReplace = rank < existing.rank || (rank === existing.rank && (entry.updatedAt || 0) > (existing.updatedAt || 0));
        if (shouldReplace) {
            map[k] = {
                src: k,
                dst: d,
                kind: kind,
                note: String(entry.note || existing.note || "").trim(),
                gender: String(entry.gender || existing.gender || "").trim(),
                role: String(entry.role || existing.role || "").trim(),
                aliases: (entry.aliases && entry.aliases.length) ? entry.aliases.slice(0) : existing.aliases,
                relationships: (entry.relationships && entry.relationships.length) ? entry.relationships.slice(0) : existing.relationships,
                autoNote: String(entry.autoNote || existing.autoNote || "").trim(),
                tier: tier,
                rank: rank,
                origin: origin || entry.origin || "",
                updatedAt: Number(entry.updatedAt || 0)
            };
        }
    }

    function buildIndex(bookId, allowHanDst) {
        var bId = String(bookId || "");
        var map = {};
        var conflicts = [];
        var bl = readDauBlacklist(bId);

        // T0: nghia[bookId] & user book Names (Han keys only)
        if (bId) {
            var nb = CoreEnv.dbList(bId, TABLE_NGHIA, 2000);
            for (var i = 0; i < nb.length; i++) {
                var p0 = parseGlossValue(nb[i].value, "person");
                if (p0) insertEntry(map, conflicts, nb[i].key, p0, 0, "nghia_book", allowHanDst);
            }
        }
        var uNames = safeBookNames();
        var uKeys = Object.keys(uNames);
        for (var u = 0; u < uKeys.length; u++) {
            var uk = uKeys[u];
            if (CoreLang.hasHan(uk)) {
                insertEntry(map, conflicts, uk, { dst: String(uNames[uk] || ""), kind: "person" }, 0, "vbook_name", allowHanDst);
            }
        }

        // T1: bridge_glossary & manual/analyze translation_memory; T3: auto translation_memory
        if (bId) {
            var glossRows = CoreEnv.dbList(bId, TABLE_GLOSS, 3000);
            for (var g = 0; g < glossRows.length; g++) {
                var pg = parseGlossValue(glossRows[g].value, "term");
                if (pg) insertEntry(map, conflicts, glossRows[g].key, pg, 1, "bridge_glossary", allowHanDst);
            }
            var memRows = CoreEnv.dbList(bId, TABLE_MEM, MAX_MEM_ROWS);
            for (var m = 0; m < memRows.length; m++) {
                var pm = parseGlossValue(memRows[m].value, "term");
                if (!pm) continue;
                var tier = pm.origin === "auto" ? 3 : 1;
                insertEntry(map, conflicts, memRows[m].key, pm, tier, pm.origin === "auto" ? "mem_auto" : "mem_analyze", allowHanDst);
                // Index aliases for matching
                if (Array.isArray(pm.aliases)) {
                    for (var ai = 0; ai < pm.aliases.length; ai++) {
                        var al = String(pm.aliases[ai] || "").trim();
                        if (al && al !== memRows[m].key && !map[al] &&
                            !(CoreLang.isGenericHanTerm && CoreLang.isGenericHanTerm(al)) &&
                            !(CoreLang.isRelationalHanTitle && CoreLang.isRelationalHanTitle(al))) {
                            insertEntry(map, conflicts, al, { dst: pm.dst, kind: pm.kind, note: "alias của " + memRows[m].key }, tier, "mem_alias", allowHanDst);
                        }
                    }
                }
            }
        }

        // T2: nghia[""] global
        var ng = CoreEnv.dbList("", TABLE_NGHIA, 2000);
        for (var j = 0; j < ng.length; j++) {
            var p2 = parseGlossValue(ng[j].value, "term");
            if (p2) insertEntry(map, conflicts, ng[j].key, p2, 2, "nghia_global", allowHanDst);
        }

        // T4: a1_candidates (Dau /ten quarantined)
        if (bId) {
            var cRows = CoreEnv.dbList(bId, TABLE_CAND, 500);
            for (var c = 0; c < cRows.length; c++) {
                var pc = parseGlossValue(cRows[c].value, "person");
                if (pc) insertEntry(map, conflicts, cRows[c].key, pc, 4, "dau_candidate", allowHanDst);
            }
        }

        // T5: QT Names (minus Dau /loc blacklist) & QT VietPhrases
        var qtN = safeQtNames();
        var qtNKeys = Object.keys(qtN);
        for (var q = 0; q < qtNKeys.length; q++) {
            var qk = qtNKeys[q];
            if (bl[qk]) continue;
            if (CoreLang.hasHan(qk)) {
                insertEntry(map, conflicts, qk, { dst: String(qtN[qk] || ""), kind: "person" }, 5, "qt_name", allowHanDst);
            }
        }
        var qtV = safeQtVp();
        var qtVKeys = Object.keys(qtV);
        for (var v = 0; v < qtVKeys.length; v++) {
            var vk = qtVKeys[v];
            if (CoreLang.hasHan(vk)) {
                insertEntry(map, conflicts, vk, { dst: String(qtV[vk] || ""), kind: "term" }, 5, "qt_vp", allowHanDst);
            }
        }

        var keys = Object.keys(map);
        keys.sort(function (a, b) {
            if (b.length !== a.length) return b.length - a.length;
            return a < b ? -1 : (a > b ? 1 : 0);
        });

        if (bId && conflicts.length > 0) {
            CoreEnv.privSet("a1_conflicts:" + bId, JSON.stringify(conflicts));
        }

        return { keys: keys, map: map, conflicts: conflicts };
    }

    function loadBus(bookId, forceRebuild, allowHanDst) {
        var bId = String(bookId || "");
        var key = "a1_bus:" + bId + (allowHanDst ? ":han" : "");
        var fp = fingerprint(bId);
        if (!forceRebuild) {
            var raw = CoreEnv.cacheGet(key);
            if (raw) {
                var cached = CoreEnv.safeJsonParse(raw);
                if (cached && cached.fp === fp && cached.idx && (Date.now() - Number(cached.at || 0) < BUS_TTL_MS)) {
                    return cached.idx;
                }
            }
        }
        var idx = buildIndex(bId, !!allowHanDst);
        CoreEnv.cacheSet(key, JSON.stringify({ fp: fp, at: Date.now(), idx: idx }));
        return idx;
    }

    function invalidate(bookId) {
        var bId = String(bookId || "");
        CoreEnv.cacheRemove("a1_bus:" + bId);
        CoreEnv.cacheRemove("a1_bus:" + bId + ":han");
    }

    function isCoveredEverywhere(text, needle, hits) {
        if (hits.length === 0) return false;
        var pos = text.indexOf(needle);
        if (pos < 0) return true;
        var safety = 0;
        while (pos >= 0 && safety < 20) {
            safety++;
            var end = pos + needle.length;
            var covered = false;
            for (var i = 0; i < hits.length; i++) {
                var hs = hits[i].src;
                if (hs.length <= needle.length || hs.indexOf(needle) < 0) continue;
                var hp = hits[i].p;
                if (hp <= pos && hp + hs.length >= end) { covered = true; break; }
            }
            if (!covered) return false;
            pos = text.indexOf(needle, pos + 1);
        }
        return true;
    }

    // Bigram-accelerated deterministic matcher, removes subsumed terms and HV-redundant common words.
    function matchText(idx, text, cap, opts) {
        var src = String(text || "");
        if (!idx || !src || cap <= 0) return [];
        var o = opts || {};
        var skipHvRedundant = o.skipHvRedundant === true;
        var bg = {};
        for (var i = 0; i + 1 < src.length; i++) {
            bg[src.substr(i, 2)] = 1;
        }
        var hits = [];
        for (var k = 0; k < idx.keys.length; k++) {
            var s = idx.keys[k];
            if (s.length >= 2 && !bg[s.substr(0, 2)]) continue;
            var e = idx.map[s];
            if (!e) continue;
            if (o.maxTier !== undefined && e.tier > o.maxTier) continue;
            var p = src.indexOf(s);
            if (p < 0) continue;
            if (isCoveredEverywhere(src, s, hits)) continue;
            if (skipHvRedundant && e.kind !== "person" && e.kind !== "title" && e.kind !== "address" && CoreLang.hasHan(s)) {
                var hv = CoreEnv.tryQtTranslate(s, "hv", { first_capitalize: false });
                if (hv && hv.toLowerCase().trim() === e.dst.toLowerCase().trim()) continue;
            }
            hits.push({ src: s, p: p, e: e });
            if (hits.length >= cap) break;
        }
        hits.sort(function (a, b) {
            if (a.p !== b.p) return a.p - b.p;
            return b.src.length - a.src.length;
        });
        return hits;
    }

    // Format for Local Bridge: stable short note ONLY (keeps glossary_hash invariant for prefetch!).
    function toBridgeGlossary(idx, text, cap) {
        var hits = matchText(idx, text, cap || 120, { maxTier: 4 });
        var out = [];
        for (var i = 0; i < hits.length; i++) {
            var e = hits[i].e;
            var stableCode = "";
            if (e.gender && e.gender !== "unknown") stableCode = e.gender === "male" ? "nam" : (e.gender === "female" ? "nu" : e.gender);
            if (e.tier <= 1 && e.kind === "person" && !stableCode) stableCode = "chinh";
            out.push({
                src: e.src,
                dst: e.dst,
                kind: e.kind,
                note: stableCode
            });
        }
        return out;
    }

    // Format for Muse / Meta: compact text + pairwise relationships when BOTH sides appear in chunk.
    function toLlmPrompt(idx, text, cap, relCap) {
        var hits = matchText(idx, text, cap || 80, { skipHvRedundant: true });
        if (hits.length === 0) return "";
        var lines = [];
        var present = {};
        for (var i = 0; i < hits.length; i++) {
            var e = hits[i].e;
            present[e.src] = e.dst;
            var info = [];
            if (e.gender && e.gender !== "unknown") info.push(e.gender === "male" ? "nam" : (e.gender === "female" ? "nữ" : e.gender));
            if (e.kind === "common") info.push("danh từ chung, không gắn tên riêng");
            if (e.kind === "relational") info.push("xưng hô quan hệ, không đổi thành tên người");
            var cleanRole = CoreLang.stripHanForPrompt ? CoreLang.stripHanForPrompt(e.role || "") : String(e.role || "");
            var cleanNote = CoreLang.stripHanForPrompt ? CoreLang.stripHanForPrompt(e.note || "") : String(e.note || "");
            if (cleanRole) info.push(cleanRole.substring(0, 60));
            if (cleanNote) info.push(cleanNote.substring(0, 80));
            lines.push(e.src + "=" + e.dst + (info.length ? " (" + info.join(", ") + ")" : ""));
        }
        var relLines = [];
        var rCap = typeof relCap === "number" ? relCap : 20;
        var seenRel = {};
        for (var j = 0; j < hits.length && relLines.length < rCap; j++) {
            var srcE = hits[j].e;
            if (!Array.isArray(srcE.relationships)) continue;
            for (var r = 0; r < srcE.relationships.length && relLines.length < rCap; r++) {
                var rel = srcE.relationships[r];
                if (!rel || !rel.with || !present[rel.with]) continue;
                var rk = srcE.src + "->" + rel.with;
                if (seenRel[rk]) continue;
                seenRel[rk] = 1;
                var parts = [srcE.dst + "→" + present[rel.with] + ": " + String(rel.type || "")];
                if (rel.addressTo) parts.push('gọi "' + rel.addressTo + '"');
                if (rel.addressFrom) parts.push('được gọi "' + rel.addressFrom + '"');
                relLines.push(parts.join(", "));
            }
        }
        var out = "Dùng chính xác tên riêng/thuật ngữ dưới đây (không đổi hoặc diễn giải lại):\n" + lines.join("\n");
        if (relLines.length > 0) {
            out += "\nQuan hệ & xưng hô:\n" + relLines.join("\n");
        }
        return out;
    }

    // Reverse lookup (target / alias -> source) for traTu fallback on LLM-translated chapters.
    function reverseLookup(bookId, vietPhrase) {
        var q = String(vietPhrase || "").replace(/\s+/g, " ").trim().toLowerCase();
        if (!q || q.length > 100) return [];
        var idx = loadBus(bookId, false, false);
        var hits = [];
        for (var i = 0; i < idx.keys.length && hits.length < 5; i++) {
            var e = idx.map[idx.keys[i]];
            if (!e || e.tier > 4) continue;
            var d = String(e.dst || "").replace(/\s+/g, " ").trim().toLowerCase();
            if (d === q || (q.length >= 3 && d.indexOf(q) >= 0) || (d.length >= 3 && q.indexOf(d) >= 0)) {
                hits.push(e);
            }
        }
        return hits;
    }

    // Snapshot T0-T1 mixin for Dau /name (updated per epoch or action, NOT every chapter).
    function getDauNameMixin(bookId, forceRefresh) {
        var bId = String(bookId || "");
        if (!bId) return {};
        var snapKey = "a1_dau_mix:" + bId;
        var epoch = CoreCfg.cfgInt("prefetch_chapters", 3, 1, 10);
        var counterKey = "a1_dau_mix_cnt:" + bId;
        var cnt = parseInt(CoreEnv.privGet(counterKey) || "0", 10) || 0;
        if (!forceRefresh) {
            var raw = CoreEnv.privGet(snapKey);
            if (raw && cnt > 0 && cnt < epoch) {
                var parsed = CoreEnv.safeJsonParse(raw);
                if (parsed && typeof parsed === "object") {
                    CoreEnv.privSet(counterKey, String(cnt + 1));
                    return parsed;
                }
            }
        }
        var idx = loadBus(bId, false, false);
        var mixin = {};
        for (var i = 0; i < idx.keys.length; i++) {
            var e = idx.map[idx.keys[i]];
            // Put T0-T1 Han->Vi items into Dau's `name` slot so /loc still inspects them.
            if (e && e.tier <= 1 && CoreLang.hasHan(e.src) && !CoreLang.hasHan(e.dst) && e.origin !== "nghia_book") {
                mixin[e.src] = e.dst;
            }
        }
        CoreEnv.privSet(snapKey, JSON.stringify(mixin));
        CoreEnv.privSet(counterKey, "1");
        return mixin;
    }

    function readBookProfile(bookId) {
        var bId = String(bookId || "");
        if (!bId) return null;
        var out = {};
        var keys = ["book_prompt", "suggested_style", "summary", "model_used", "updated_at"];
        for (var i = 0; i < keys.length; i++) {
            var v = CoreEnv.dbGet(bId, TABLE_PROF, keys[i]);
            if (v) out[keys[i]] = v.trim();
        }
        return Object.keys(out).length > 0 ? out : null;
    }

    function saveBookProfile(bookId, profile) {
        var bId = String(bookId || "");
        if (!bId || !profile || typeof profile !== "object") return false;
        var map = {
            book_prompt: String(profile.book_prompt || ""),
            suggested_style: String(profile.suggested_style || ""),
            summary: String(profile.summary || ""),
            model_used: String(profile.model_used || ""),
            updated_at: String(profile.updated_at || Date.now())
        };
        return CoreEnv.dbUpsertMap(bId, TABLE_PROF, map) > 0;
    }

    function saveBridgeGlossary(bookId, items) {
        var bId = String(bookId || "");
        if (!bId || !Array.isArray(items) || items.length === 0) return 0;
        var map = {};
        for (var i = 0; i < items.length; i++) {
            var it = items[i];
            if (!it || !it.src || !it.dst) continue;
            var s = String(it.src).trim();
            var d = String(it.dst).trim();
            if (isPoisoned(s, d, false)) continue;
            var kind = normalizeKind(it.kind);
            var note = String(it.note || "").trim();
            map[s] = note ? (d + " | " + kind + " | " + note) : (kind !== "term" ? (d + " | " + kind) : d);
        }
        invalidate(bId);
        return CoreEnv.dbUpsertMap(bId, TABLE_GLOSS, map);
    }

    function readConflicts(bookId) {
        var arr = CoreEnv.safeJsonParse(CoreEnv.privGet("a1_conflicts:" + String(bookId || "")));
        return Array.isArray(arr) ? arr : [];
    }

    // Heuristic to skip wasteful LLM auto-memory extraction (~60-80% fewer calls).
    function shouldLearnMemory(bookId, text, idx) {
        var everyN = CoreCfg.cfgInt("llm_memory_every_n", 5, 1, 50);
        var ck = "a1_learn_cnt:" + String(bookId || "");
        var cnt = (parseInt(CoreEnv.privGet(ck) || "0", 10) || 0) + 1;
        CoreEnv.privSet(ck, String(cnt));
        if (cnt >= everyN) {
            CoreEnv.privSet(ck, "0");
            return true;
        }
        var matches = String(text || "").match(/(?:[\u3400-\u9fff]){2,4}/g) || [];
        var fresh = {};
        var freshCount = 0;
        for (var i = 0; i < matches.length; i++) {
            var w = matches[i];
            if (fresh[w] || !SURNAMES_RE.test(w.charAt(0))) continue;
            if (idx && idx.map && idx.map[w]) continue;
            fresh[w] = 1;
            freshCount++;
            if (freshCount >= 3) {
                CoreEnv.privSet(ck, "0");
                return true;
            }
        }
        return false;
    }

    return {
        TABLE_NGHIA: TABLE_NGHIA,
        TABLE_MEM: TABLE_MEM,
        TABLE_GLOSS: TABLE_GLOSS,
        TABLE_PROF: TABLE_PROF,
        TABLE_CAND: TABLE_CAND,
        fingerprint: fingerprint,
        loadBus: loadBus,
        invalidate: invalidate,
        matchText: matchText,
        toBridgeGlossary: toBridgeGlossary,
        toLlmPrompt: toLlmPrompt,
        reverseLookup: reverseLookup,
        getDauNameMixin: getDauNameMixin,
        readDauBlacklist: readDauBlacklist,
        saveDauBlacklist: saveDauBlacklist,
        readBookProfile: readBookProfile,
        saveBookProfile: saveBookProfile,
        saveBridgeGlossary: saveBridgeGlossary,
        readConflicts: readConflicts,
        shouldLearnMemory: shouldLearnMemory,
        safeQtNames: safeQtNames,
        safeQtVp: safeQtVp,
        safeBookNames: safeBookNames,
        isPoisoned: isPoisoned,
        normalizeKind: normalizeKind,
        classifyKind: classifyKind
    };
})();
