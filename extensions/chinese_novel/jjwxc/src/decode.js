
function decryptContent(content) {
    // Được hỗ trợ bởi thám tử Đạt 009
    var key = CryptoJS.enc.Utf8.parse("KW8Dvm2N");
    var iv = CryptoJS.enc.Utf8.parse("1ae2c94b");
    var ciphertext = CryptoJS.enc.Base64.parse(content);
    var decrypted = CryptoJS.DES.decrypt({ ciphertext: ciphertext }, key, {
        iv: iv,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
        });
    return decrypted.toString(CryptoJS.enc.Utf8);
}


function decode(accesskey, keyString, content) {
    var v43, v38, dest;

    var accesskeyLen = accesskey.length;
    var v9 = 0;
    var v6 = accesskey.charCodeAt(accesskeyLen - 1);
    for (var i = 0; i < accesskeyLen; i++) {
        v9 += accesskey.charCodeAt(i);
    }
    var v15 = v9 % keyString.length;
    var v17 = Math.floor(v9 / 65);
    var v18 = keyString.length;
    if (v17 + v15 > v18) {
        v43 = keyString.substring(v15, v18);
    } else {
        v43 = keyString.substring(v15, v17 + v15);
    }
    var v32 = content.length;
    if (v6 & 1) {
        v38 = content.substring(v32 - 12, v32);
        dest = content.substring(0, v32 - 12);
    } else {
        v38 = content.substring(0, 12);
        dest = content.substring(12, content.length);
    }

    var key = md5Encode(v43 + v38).substring(0, 8);
    var iv = md5Encode(v38).substring(0, 8);

    try {
        content = decryptDES(dest, key, iv);
    } catch (e) {
        console.error(e);
    }

    return content;
}

function md5Encode(input) {
    return CryptoJS.MD5(input).toString();
}

function decryptDES(encrypted, key, iv) {
    var keyHex = CryptoJS.enc.Utf8.parse(key);
    var ivHex = CryptoJS.enc.Utf8.parse(iv);
    var decrypted = CryptoJS.DES.decrypt({
        ciphertext: CryptoJS.enc.Base64.parse(encrypted)
    }, keyHex, {
        iv: ivHex,
        mode: CryptoJS.mode.CBC,
        padding: CryptoJS.pad.Pkcs7
    });
    return decrypted.toString(CryptoJS.enc.Utf8);
}
