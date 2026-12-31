var HG_REQUESTED_QUALITY = '';
function hongguoQualityPreference() {
    var value = HG_REQUESTED_QUALITY;
    if (!value && typeof VIDEO_QUALITY !== 'undefined') value = String(VIDEO_QUALITY);
    return /^(1080p|720p|540p|480p|360p|Cao nhất|Tiết kiệm)$/.test(value) ? value : 'Cao nhất';
}
function hongguoQualityFromUrl(url) {
    var match = /[?&]quality=([^&#]*)/.exec(String(url || ''));
    if (!match) return '';
    var value = decodeURIComponent(match[1]);
    if (!/^(1080p|720p|540p|480p|360p|max|small)$/.test(value)) throw new Error('Chất lượng phim không hợp lệ.');
    return value === 'max' ? 'Cao nhất' : value === 'small' ? 'Tiết kiệm' : value;
}
function hongguoVideoResolution(video, meta) {
    var width = Number(meta.vwidth || video.vwidth || 0), height = Number(meta.vheight || video.vheight || 0);
    var labels = [video.definition, meta.definition, video.gear_des_key, meta.gear_des_key];
    var definition;
    for (var i = 0; i < labels.length && !definition; i++) {
        definition = /(?:^|\D)(\d{3,4})p(?:\D|$)/i.exec(String(labels[i] || ''));
    }
    var declared = definition ? Number(definition[1]) : 0;
    if (width > 0 && height > 0 && isFinite(width) && isFinite(height)) {
        var shortSide = Math.floor(Math.min(width, height));
        return declared ? Math.min(declared, shortSide) : shortSide;
    }
    // One known dimension is an upper bound, not the short side of a portrait video.
    if (!declared) return 0;
    if (isFinite(width) && width > 0) declared = Math.min(declared, Math.floor(width));
    if (isFinite(height) && height > 0) declared = Math.min(declared, Math.floor(height));
    return declared;
}
function hongguoQualityRank(resolution) {
    var preference = hongguoQualityPreference();
    if (!resolution) return 100000;
    if (preference === 'Cao nhất') return -resolution;
    if (preference === 'Tiết kiệm') return 0;
    var target = parseInt(preference, 10);
    return resolution <= target ? target - resolution : 10000 + resolution - target;
}
