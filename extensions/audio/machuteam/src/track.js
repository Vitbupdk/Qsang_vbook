load('config.js');

function execute(data) {
    var value = String(data || "");
    var audio = value;
    if (!/\.(?:mp3|m4a|aac|ogg|opus)(?:[?#]|$)/i.test(audio)) {
        var pageUrl = normalizeUrl(value);
        var response = fetch(pageUrl);
        if (!response.ok) return Response.error("HTTP " + response.status);
        audio = pageAudioInfo(response.text());
    }
    if (!audio) return Response.error("Không lấy được link audio");

    return Response.success({
        type: "native",
        data: audio,
        host: BASE_URL,
        mimeType: "audio/mpeg",
        headers: { "User-Agent": UserAgent.chrome(), "Referer": BASE_URL + "/" },
        audios: [],
        lyrics: []
    });
}
