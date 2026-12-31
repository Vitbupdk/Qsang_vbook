load('config.js');
load('crypto.js');
function execute(data) {
    var match = String(data || "").match(/^(yc|fc|bz)\$([0-9]+)$/i);
    if (!match) return Response.error("Dữ liệu bài hát không hợp lệ");
    var params = {
        appid: "3146",
        clienttime: Math.ceil(Date.now() / 1000).toString(),
        clientver: "610850",
        dfid: "-",
        from: "com.sing.client.player",
        mid: "114514",
        songfields: "ID,SN,SK,SW,SS,ST,SI,CT,M,S,ZQ,WO,ZC,HY,YG,CK,D,RQ,DD,E,R,RC,SG,C,CS,LV,LG,SY,UID,PT,SCSR,SC,KM5",
        songid: match[2],
        songtype: match[1].toLowerCase(),
        token: "",
        userfields: "ID,NN,I,YCRQ,FCRQ",
        uuid: "-"
    };
    var keys = Object.keys(params).sort();
    var signText = "";
    for (var i = 0; i < keys.length; i++) signText += keys[i] + "=" + params[keys[i]];
    var secret = "UqgPMZpjgRZQ7s8JAuUIP5DQdo5O5NB";
    var signature = CryptoJS.MD5(secret + signText + secret).toString();
    params.signature = signature;
    var response = fetch(API_URL, { headers: { "User-Agent": USER_AGENT }, queries: params });
    if (!response.ok) return Response.error("HTTP " + response.status);
    var json = response.json();
    if (!json.success || !json.data) return Response.error(json.message || "Không lấy được link audio");
    var song = json.data;
    var audioUrl = song.squrl || song.squrl_backup || song.hqurl || song.hqurl_backup || song.lqurl || song.lqurl_backup || "";
    if (!audioUrl) return Response.error("Không lấy được link audio");
    return Response.success({
        type: "native",
        data: audioUrl,
        host: BASE_URL,
        mimeType: "audio/mpeg",
        headers: { "User-Agent": USER_AGENT, "Referer": BASE_URL },
        audios: [],
        lyrics: []
    });
}
