load('config.js');
load('live_play.js');
load('crypto.js');
load('subtitles.js');
load('danmaku.js');
load('dash_hls.js');

function isAvc(video) {
    return Number(video.codecid) === 7 || /^avc/.test(video.codecs || "");
}

function dashQualityLimit() {
    var levels = { "4K": 120, "1080p60": 116, "1080p+": 112, "1080p": 80, "720p": 64, "480p": 32, "360p": 16 };
    return typeof BILI_QUALITY === "undefined" ? 0 : Number(levels[String(BILI_QUALITY)]) || 0;
}

function cdnHost(url) {
    var match = /^(?:https?:)?\/\/([a-z0-9.-]+)(?::\d+)?(?:[/?#]|$)/i.exec(String(url || ""));
    return match ? match[1].toLowerCase() : "";
}

function mediaUrls(stream, backupOnly) {
    var primary = stream.baseUrl || stream.base_url || stream.url || "";
    var urls = (backupOnly ? [] : [primary]).concat(stream.backupUrl || [], stream.backup_url || []);
    return urls.filter(function (url) {
        return cdnHost(url) && (!backupOnly || absoluteUrl(url) !== absoluteUrl(primary));
    }).map(absoluteUrl);
}

function mediaUrl(stream, backupOnly) {
    return mediaUrls(stream, backupOnly)[0] || "";
}

function selectCdn(candidates, video, headers, rotationKey) {
    var segment = video.SegmentBase || video.segment_base || {};
    var range = String(segment.Initialization || segment.initialization || "");
    var bounds = /^(\d+)-(\d+)$/.exec(range);
    if (!bounds || Number(bounds[2]) < Number(bounds[1])) return candidates[0];
    var requestHeaders = {
        "Referer": headers.Referer,
        "User-Agent": headers["User-Agent"],
        "Range": "bytes=" + range
    };
    var deadline = Date.now() + 1200;
    for (var i = 0; i < candidates.length; i++) {
        var probeKey = rotationKey + "-probe-" + cdnHost(candidates[i]) + "-" + range;
        if (Number(cacheStorage.getItem(probeKey)) > Date.now()) return candidates[i];
        var remaining = deadline - Date.now();
        if (remaining <= 0) continue;
        try {
            var response = fetch(candidates[i], {
                method: "GET", headers: requestHeaders, stream: true, timeout: Math.min(600, remaining)
            });
            var contentRange = /^bytes (\d+-\d+)\/\d+$/i.exec(String(response.header("Content-Range") || ""));
            if (Number(response.status) === 206 && contentRange && contentRange[1] === range) {
                cacheStorage.setItem(probeKey, String(Date.now() + 30000));
                return candidates[i];
            }
        } catch (error) {
            // The player may have a different network path. Keep rotation order if every probe fails.
        }
    }
    return candidates[0];
}

function execute(input) {
    try {
        var payload = String(input).charAt(0) === "{" ? JSON.parse(input) : null;
        requireLogin();
        var preference = typeof DANMAKU_DEFAULT !== "undefined" ? String(DANMAKU_DEFAULT) : "Gốc";
        var provider = preference === "Dịch Việt · Google" ? "google" : preference === "Dịch Việt · Bing" ? "bing" : "";
        if (preference === "Dịch Việt · QT VietPhrase" || preference === "Dịch Việt · VietPhrase") provider = "vp";
        if (payload && payload.room) {
            var live = liveTrack(payload.room, payload.qn);
            try {
                var recent = liveHistory(payload.room, 2000);
                if (recent.length) live.danmaku = liveDanmakuTracks(recent, provider);
            } catch (ignored) {
                // Chat availability must not block playback.
            }
            return Response.success(live);
        }
        if (!payload) {
            var episode = getEpisode(normalizeUrl(input));
            payload = { ep: episode.id, bvid: episode.bvid, aid: episode.aid, cid: episode.cid };
        }
        var isVideo = !payload.ep && !!payload.bvid;
        if (!(isVideo ? /^BV[0-9A-Za-z]{10}$/.test(String(payload.bvid)) : /^\d+$/.test(String(payload.ep))) || !/^\d+$/.test(String(payload.aid)) || !/^\d+$/.test(String(payload.cid))) return Response.error("Nguồn phát không hợp lệ.");
        var segmentedHevc = payload.mode === "dash-segmented-hevc";
        var backupOnly = payload.mode === "dash-segmented-backup" || payload.mode === "dash-backup";
        var rotateCdn = payload.mode === "dash-rotate";
        var segmentedDash = backupOnly || rotateCdn || segmentedHevc || payload.mode === "dash-segmented";
        var highQuality = segmentedDash || payload.mode === "dash-high";
        var useDash = highQuality || payload.mode === "dash";
        var endpoint = isVideo ? "/x/player/playurl?bvid=" + payload.bvid + "&cid=" + payload.cid : "/pgc/player/web/playurl?ep_id=" + payload.ep;
        var limit = useDash ? dashQualityLimit() : 0;
        var qn = limit || (highQuality ? 120 : 64);
        var query = useDash ? "&qn=" + qn + (qn === 120 ? "&fnval=144&fourk=1" : "&fnval=16&fourk=0")
            : "&qn=16&fnval=1&fourk=0";
        var data = requestJson(endpoint + query);
        var restriction = playbackRestriction(data);
        if (restriction) return Response.error(restriction);
        var headers = { "Referer": BASE_URL + "/", "User-Agent": BILI_UA };
        var result = { type: "native", mimeType: "video/mp4", headers: headers };
        var dash = data.dash;
        var rotationKey = "";
        var selectedHost = "";
        if (!useDash && (String(data.format).toLowerCase() !== "mp4" || !data.durl || data.durl.length !== 1)) {
            return Response.error("Tập này không có MP4 tương thích. Hãy chọn nguồn DASH.");
        }
        if (dash && dash.video && dash.video.length) {
            var videos = dash.video.filter(function (v) {
                // Bilibili can return representations above the requested qn.
                if (limit && !(Number(v.id) > 0 && Number(v.id) <= limit)) return false;
                var hevc = Number(v.codecid) === 12 || /^(?:hev1|hvc1)/.test(v.codecs || "");
                return mediaUrl(v, false) && (isAvc(v) || (highQuality && hevc));
            });
            videos.sort(function (a, b) {
                return Number(b.id) - Number(a.id) || Number(isAvc(b)) - Number(isAvc(a)) || Number(b.bandwidth) - Number(a.bandwidth);
            });
            if (!videos.length && limit) return Response.error("Không có luồng DASH phù hợp ở mức đã chọn hoặc thấp hơn. Hãy chọn Tự động.");
            if (!videos.length) return Response.error(highQuality ? "Không có luồng DASH H.264 hoặc H.265 phù hợp." : "Không có luồng H.264 phù hợp.");
            var video = videos[0];
            if (segmentedHevc) {
                var sameQuality = videos.filter(function (v) {
                    return !isAvc(v) && Number(v.id) === Number(video.id)
                        && Number(v.width) === Number(video.width) && Number(v.height) === Number(video.height);
                });
                if (!sameQuality.length) return Response.error("Bilibili không cấp luồng H.265 ở cùng mức chất lượng cho tập này.");
                video = sameQuality[0];
            }
            result.data = mediaUrl(video, backupOnly);
            if (backupOnly && !result.data) return Response.error("Bilibili không cấp CDN dự phòng cho luồng DASH chất lượng cao này.");
            if (rotateCdn) {
                var hosts = [];
                var candidates = mediaUrls(video, false).filter(function (url) {
                    var host = cdnHost(url);
                    if (hosts.indexOf(host) >= 0) return false;
                    hosts.push(host);
                    return true;
                });
                if (candidates.length > 1) {
                    rotationKey = "bili-dash-cdn-" + (isVideo ? payload.bvid + "-" + payload.cid : "ep" + payload.ep)
                        + "-" + video.id + "-" + video.codecid;
                    var last = hosts.indexOf(String(cacheStorage.getItem(rotationKey) || ""));
                    var first = (last < 0 ? 1 : last + 1) % candidates.length;
                    var ordered = candidates.slice(first).concat(candidates.slice(0, first));
                    result.data = selectCdn(ordered, video, headers, rotationKey);
                    selectedHost = cdnHost(result.data);
                }
            }
            var audioTracks = (dash.audio || []).filter(function (audio) { return mediaUrl(audio, false); });
            if (!audioTracks.length) return Response.error("Bilibili không trả luồng âm thanh.");
            if (segmentedDash) {
                audioTracks.sort(function (a, b) { return Number(b.bandwidth) - Number(a.bandwidth); });
                var audio = segmentedHevc && audioTracks.length > 1 ? audioTracks[1] : audioTracks[0];
                var audioUrl = mediaUrl(audio, false);
                var videoHost = selectedHost || (backupOnly ? cdnHost(result.data) : "");
                if (videoHost) {
                    var matchingAudio = mediaUrls(audio, false).filter(function (url) {
                        return cdnHost(url) === videoHost;
                    })[0];
                    audioUrl = matchingAudio || (backupOnly && mediaUrl(audio, true)) || audioUrl;
                }
                var alternateVideoUrl = mediaUrls(video, false).filter(function (url) {
                    return cdnHost(url) !== cdnHost(result.data);
                })[0];
                var alternateAudioUrl = alternateVideoUrl && mediaUrls(audio, false).filter(function (url) {
                    return cdnHost(url) === cdnHost(alternateVideoUrl) && cdnHost(url) !== cdnHost(audioUrl);
                })[0];
                result.host = BASE_URL;
                result.data = dashHlsPlaylist(video, result.data, audio, audioUrl, headers, alternateVideoUrl, alternateAudioUrl);
                result.mimeType = "application/x-mpegURL";
            } else {
                result.audios = audioTracks.map(function (audio) {
                    var matchingAudio = selectedHost && mediaUrls(audio, false).filter(function (url) {
                        return cdnHost(url) === selectedHost;
                    })[0];
                    var url = matchingAudio || (backupOnly && mediaUrl(audio, true)) || mediaUrl(audio, false);
                    return { data: url, type: "audio/mp4", label: "Audio " + Math.round(Number(audio.bandwidth) / 1000) + " kbps", language: "", headers: headers };
                });
            }
        } else if (!segmentedDash && data.durl && data.durl.length === 1 && (!highQuality || String(data.format).toLowerCase() === "mp4")) {
            if (limit && !(Number(data.quality) > 0 && Number(data.quality) <= limit)) return Response.error("Không có nguồn phát phù hợp với chất lượng đã chọn.");
            result.data = mediaUrl(data.durl[0], false);
        } else if (backupOnly) {
            return Response.error("Bilibili không trả luồng DASH có CDN dự phòng.");
        } else {
            return Response.error("Không có luồng phát được hỗ trợ; kiểm tra quyền xem/tài khoản Bilibili.");
        }
        if (!segmentedDash) {
            if (!/^https?:\/\//.test(result.data || "")) return Response.error("URL phát không hợp lệ.");
            result.host = result.data.match(/^https?:\/\/[^/]+/)[0];
        }
        var subtitles = [];
        var danmaku = [];
        if (payload.danmakuProvider === "vp") provider = "vp";
        if (provider) {
            try {
                danmaku = [buildDanmakuTrack(payload.cid, provider)];
                if (provider === "vp") danmaku = danmaku.concat(originalDanmakuTracks(payload.cid));
            }
            catch (error) {
                danmaku = originalDanmakuTracks(payload.cid);
                danmaku[0].label += " · Bản dịch " + danmakuProviderName(provider) + " không tải được";
            }
        }
        if (!provider) danmaku = originalDanmakuTracks(payload.cid);
        var preferVietPhrase = typeof SUBTITLE_DEFAULT !== "undefined" && String(SUBTITLE_DEFAULT) === "Dịch Việt · QT VietPhrase";
        try { subtitles = buildSubtitles(payload, payload.translate || "", payload.subtitle || "", payload.translateProvider, preferVietPhrase); }
        catch (error) { if (payload.translate || payload.subtitle) throw error; }
        result.danmaku = danmaku;
        if (subtitles.length) {
            result.subtitles = subtitles;
        }
        if (rotationKey) cacheStorage.setItem(rotationKey, selectedHost);
        return Response.success(result);
    } catch (e) { return errorResponse(e); }
}
