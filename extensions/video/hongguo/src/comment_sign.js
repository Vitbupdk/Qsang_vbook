// Legacy comment signing: ES5 port shared with FQ-Video; protocol verified against
// hongguo-drama/src/native/danmaku-sign.js (GPL-3.0, dawei233 adaptation).
// Adapted from the user-supplied Legado source 7947 (ch6vip/fqapp reference).
// Protocol signing constants are source-wide, not a captured personal profile.
function HG_words(bytes){var words=[];for(var i=0;i<bytes.length;i++)words[i>>>2]=(words[i>>>2]||0)|((bytes[i]&255)<<(24-(i%4)*8));return CryptoJS.lib.WordArray.create(words,bytes.length);}
function HG_bytes(words){var bytes=new Uint8Array(words.sigBytes);for(var i=0;i<bytes.length;i++)bytes[i]=(words.words[i>>>2]>>>(24-(i%4)*8))&255;return bytes;}
function HG_copy(bytes,start,end){start=start||0;end=end===undefined?bytes.length:end;var result=new Uint8Array(end-start);for(var i=start;i<end;i++)result[i-start]=bytes[i];return result;}
function HG_fill(bytes,value,start){for(var i=start;i<bytes.length;i++)bytes[i]=value;}
function HG_hx(u8){var s='';for(var i=0;i<u8.length;i++){var b=u8[i]&0xff;s+=(b<16?'0':'')+b.toString(16);}return s;}
function HG_h2b(h){var b=new Uint8Array(h.length/2);for(var i=0;i<b.length;i++)b[i]=parseInt(h.substr(i*2,2),16);return b;}
function HG_u8(s){var r=[];for(var i=0;i<s.length;i++){var c=s.charCodeAt(i);if(c<0x80)r.push(c);else if(c<0x800){r.push(0xc0|(c>>6),0x80|(c&0x3f));}else{r.push(0xe0|(c>>12),0x80|((c>>6)&0x3f),0x80|(c&0x3f));}}return new Uint8Array(r);}
function HG_cat(){var ps=[].slice.call(arguments),n=0,i;for(i=0;i<ps.length;i++){var p=(ps[i] instanceof Uint8Array)?ps[i]:new Uint8Array(ps[i]||[]);n+=p.length;}
var o=new Uint8Array(n),o2=0;for(i=0;i<ps.length;i++){var p2=(ps[i] instanceof Uint8Array)?ps[i]:new Uint8Array(ps[i]||[]);o.set(p2,o2);o2+=p2.length;}return o;}
function HG_rnd(l){var o=new Uint8Array(l);for(var i=0;i<l;i++)o[i]=Math.floor(Math.random()*256);return o;}
function HG_rev(b){var o=new Uint8Array(b.length);for(var i=0;i<b.length;i++)o[i]=b[b.length-i-1];return o;}
function HG_ev(v){var o=[],r=v;while(r>=0x80){o.push((r%0x80)|0x80);r=Math.floor(r/0x80);}o.push(r);return new Uint8Array(o);}
function HG_pbv(f,v){return HG_cat(HG_ev(f*8),HG_ev(v));}
function HG_pbb(f,v){var e=(v instanceof Uint8Array)?v:HG_u8(String(v));return HG_cat(HG_ev(f*8+2),HG_ev(e.length),e);}
function HG_w64(lo,hi){return {lo:lo>>>0,hi:hi>>>0};}
function HG_xor(){var lo=0,hi=0;for(var i=0;i<arguments.length;i++){lo^=arguments[i].lo;hi^=arguments[i].hi;}return HG_w64(lo,hi);}
function HG_a64(a,b){return HG_w64(a.lo&b.lo,a.hi&b.hi);}
function HG_n64(v){return HG_w64(~v.lo,~v.hi);}
function HG_add64(a,b){var lo=(a.lo+b.lo)>>>0;return HG_w64(lo,(a.hi+b.hi+(lo<a.lo?1:0))>>>0);}
function HG_rol(v,c){var s=((c%64)+64)%64;if(s===0)return HG_w64(v.lo,v.hi);
if(s<32)return HG_w64((v.lo<<s)|(v.hi>>>(32-s)),(v.hi<<s)|(v.lo>>>(32-s)));
if(s===32)return HG_w64(v.hi,v.lo);var r=s-32;return HG_w64((v.hi<<r)|(v.lo>>>(32-r)),(v.lo<<r)|(v.hi>>>(32-r)));}
function HG_ror(v,c){return HG_rol(v,64-(c%64));}
function HG_r64(b,o){o=o||0;return HG_w64((b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0,(b[o+4]|(b[o+5]<<8)|(b[o+6]<<16)|(b[o+7]<<24))>>>0);}
function HG_w64le(o,off,v){for(var i=0;i<4;i++){o[off+i]=(v.lo>>>(i*8))&0xff;o[off+4+i]=(v.hi>>>(i*8))&0xff;}}
function HG_r32(b){return (b[0]|(b[1]<<8)|(b[2]<<16)|(b[3]<<24))>>>0;}
function HG_md5(u8){return HG_bytes(CryptoJS.MD5(HG_words(u8)));}
function HG_sm3(u8){
var rotl=function(x,n){n=n&31;return ((x<<n)|(x>>>(32-n)))>>>0;};
var s='';for(var q=0;q<u8.length;q++)s+=String.fromCharCode(u8[q]&255);
var len=s.length,bitLen=len*8,arr=[];
for(var i=0;i<len;i++)arr.push(s.charCodeAt(i)&255);
arr.push(0x80);
while(arr.length%64!==56)arr.push(0);
var hi=Math.floor(bitLen/4294967296),lo=bitLen>>>0;
arr.push((hi>>>24)&255,(hi>>>16)&255,(hi>>>8)&255,hi&255);
arr.push((lo>>>24)&255,(lo>>>16)&255,(lo>>>8)&255,lo&255);
var V=[0x7380166f,0x4914b2b9,0x172442d7,0xda8a0600,0xa96f30bc,0x163138aa,0xe38dee4d,0xb0fb0e4e];
for(var b=0;b<arr.length;b+=64){
var W=[];
for(var i=0;i<16;i++)W.push(((arr[b+i*4]<<24)|(arr[b+i*4+1]<<16)|(arr[b+i*4+2]<<8)|arr[b+i*4+3])>>>0);
for(var j=16;j<68;j++){var x=(W[j-16]^W[j-9]^rotl(W[j-3],15))>>>0;x=(x^rotl(x,15)^rotl(x,23))>>>0;W.push((x^rotl(W[j-13],7)^W[j-6])>>>0);}
var W1=[];for(var j=0;j<64;j++)W1.push((W[j]^W[j+4])>>>0);
var A=V[0],B=V[1],C=V[2],D=V[3],E=V[4],F=V[5],G=V[6],H=V[7];
for(var j=0;j<64;j++){
var Tj=(j<16)?0x79cc4519:0x7a879d8a;
var SS1=rotl((rotl(A,12)+E+rotl(Tj,j&31))>>>0,7);
var SS2=(SS1^rotl(A,12))>>>0;
var FFj=(j<16)?((A^B^C)>>>0):(((A&B)|(A&C)|(B&C))>>>0);
var GGj=(j<16)?((E^F^G)>>>0):(((E&F)|((~E)&G))>>>0);
var TT1=(FFj+D+SS2+W1[j])>>>0;
var TT2=(GGj+H+SS1+W[j])>>>0;
D=C;C=rotl(B,9);B=A;A=TT1;H=G;G=rotl(F,19);F=E;E=(TT2^rotl(TT2,9)^rotl(TT2,17))>>>0;
}
V[0]=(V[0]^A)>>>0;V[1]=(V[1]^B)>>>0;V[2]=(V[2]^C)>>>0;V[3]=(V[3]^D)>>>0;
V[4]=(V[4]^E)>>>0;V[5]=(V[5]^F)>>>0;V[6]=(V[6]^G)>>>0;V[7]=(V[7]^H)>>>0;
}
var out=new Uint8Array(32);
for(var i=0;i<8;i++){
var v=V[i];
out[i*4]=(v>>>24)&255;out[i*4+1]=(v>>>16)&255;out[i*4+2]=(v>>>8)&255;out[i*4+3]=v&255;
}
return out;
}
var HG_SK=HG_h2b('ac1adaae95a7af94a5114ab3b3a97dd80050aa0a39314c40528caec95256c28c');
var HG_AH=HG_h2b('3ccc'),HG_AP=HG_h2b('a6e783ee7001100918'),HG_AS=HG_h2b('567b'),HG_AX=HG_h2b('d04ffdff');
var HG_LID=1611921764,HG_MAID=3019,HG_SVS=135135744,HG_CV=1388734;
var HG_SZ=HG_w64(0x046d678b,0x3dc94c3a);
function HG_zbit(i){return HG_w64(i<32?((HG_SZ.lo>>>i)&1):((HG_SZ.hi>>>(i-32))&1),0);}
function HG_srk(key){var w=[];for(var i=0;i<4;i++)w.push(HG_r64(key,i*8));
for(var x=4;x<72;x++){var m=HG_xor(HG_ror(w[x-1],3),w[x-3]);m=HG_xor(m,HG_ror(m,1));
w.push(HG_xor(HG_n64(w[x-4]),m,HG_zbit((x-4)%62),HG_w64(3,0)));}return w;}
function HG_sEnc(b,keys){var l=HG_r64(b,0),r=HG_r64(b,8);
for(var i=0;i<keys.length;i++){var o2=r;var nl=HG_a64(HG_rol(r,1),HG_rol(r,8));r=HG_xor(l,nl,HG_rol(r,2),keys[i]);l=o2;}
var o=new Uint8Array(16);HG_w64le(o,0,l);HG_w64le(o,8,r);return o;}
function HG_pad(d){var p=16-(d.length%16);if(p===0)p=16;var o=new Uint8Array(d.length+p);o.set(d,0);for(var i=d.length;i<o.length;i++)o[i]=p;return o;}
function HG_aProto(q,stub,ts,op){op=op||{};
var bi=(/^[0-9a-f]{32}$/i.test(stub))?HG_h2b(stub):new Uint8Array(16);
var rv=(op.argusRandom==null)?HG_r32(HG_rnd(4)):(op.argusRandom>>>0);
var sc=(op.argusSignCount==null)?2+(HG_rnd(1)[0]%49)*2:op.argusSignCount;
var nest=HG_cat(HG_pbv(1,sc),HG_pbv(2,HG_CV),HG_pbv(3,HG_CV),HG_pbv(4,HG_CV));
return HG_cat(HG_pbv(1,0x20200929*2),HG_pbv(2,2),HG_pbv(3,rv),HG_pbb(4,HG_MAID),HG_pbb(6,HG_LID),
HG_pbb(7,'6.8.1.32'),HG_pbb(8,'v04.07.01-ml-android'),HG_pbv(9,HG_SVS),HG_pbb(10,new Uint8Array(8)),
HG_pbv(12,ts*2),HG_pbb(13,HG_copy(HG_sm3(bi),0,6)),HG_pbb(14,HG_copy(HG_sm3(HG_u8(q)),0,6)),
HG_pbb(15,nest),HG_pbb(20,'none'),HG_pbv(21,738));}
function HG_b64(u8){return CryptoJS.enc.Base64.stringify(HG_words(u8));}
function HG_aesE(data,key,iv){return HG_bytes(CryptoJS.AES.encrypt(HG_words(data),HG_words(key),{iv:HG_words(iv),mode:CryptoJS.mode.CBC,padding:CryptoJS.pad.Pkcs7}).ciphertext);}
function HG_argus(q,stub,ts,op){op=op||{};
var pb=HG_pad(HG_aProto(q,stub,ts,op));
var sk=HG_sm3(HG_cat(HG_SK,HG_AH,HG_AS,HG_SK));var keys=HG_srk(sk);var enc=[];
for(var o1=0;o1<pb.length;o1+=16)enc.push(HG_sEnc(HG_copy(pb,o1,o1+16),keys));
var encAll=HG_cat.apply(null,enc);var encoded=HG_cat(HG_AX,HG_AX,encAll);
for(var i=8;i<encoded.length;i++)encoded[i]^=encoded[i%8];
var cont=HG_cat(HG_AP,HG_rev(encoded),HG_AS);
var key=HG_h2b(HG_hx(HG_md5(HG_copy(HG_SK,0,16))));var iv=HG_h2b(HG_hx(HG_md5(HG_copy(HG_SK,16))));
return HG_b64(HG_cat(HG_AH,HG_aesE(cont,key,iv)));}
function HG_lrk(rp,aid){var dg=HG_u8(HG_hx(HG_md5(HG_cat(rp,HG_u8(String(aid))))));
var t=new Uint8Array(288);t.set(dg);var q=[];for(var i=0;i<4;i++)q.push(HG_r64(t,i*8));
var l=q.shift(),r=q.shift();
for(var x=0;x<0x22;x++){var m=HG_xor(HG_add64(HG_ror(r,8),l),HG_w64(x,0));q.push(m);
l=HG_xor(m,HG_ror(l,61));HG_w64le(t,(x+1)*8,l);r=q.shift();}
var ks=[];for(var y=0;y<0x22;y++)ks.push(HG_r64(t,y*8));return ks;}
function HG_lEnc(b,keys){var l=HG_r64(b,0),r=HG_r64(b,8);
for(var i=0;i<keys.length;i++){r=HG_xor(keys[i],HG_add64(l,HG_ror(r,8)));l=HG_xor(r,HG_ror(l,61));}
var o=new Uint8Array(16);HG_w64le(o,0,l);HG_w64le(o,8,r);return o;}
function HG_ladon(ts,aid,op){op=op||{};
var rp=(op.ladonRandom==null)?HG_rnd(4):new Uint8Array(op.ladonRandom);
var data=HG_u8(ts+'-'+HG_LID+'-'+HG_MAID);
var ps=Math.ceil(data.length/16)*16;var pd=new Uint8Array(ps);pd.set(data);
var pad2=16-(data.length%16);if(data.length+pad2<=ps)HG_fill(pd,pad2,data.length);
var ks=HG_lrk(rp,aid);var ct=[];
for(var o1=0;o1<pd.length;o1+=16)ct.push(HG_lEnc(HG_copy(pd,o1,o1+16),ks));
return HG_b64(HG_cat(rp,HG_cat.apply(null,ct)));}
function HG_md5p(v){var b=(v instanceof Uint8Array)?v:HG_u8(String(v));return HG_copy(HG_md5(b),0,4);}
function HG_qs(url){var t=String(url||'');var q=t.indexOf('?');if(q<0)return '';
var h=t.indexOf('#',q);return t.slice(q+1,h<0?undefined:h);}
function HG_hdr(h,n){var e=String(n).toLowerCase();for(var k in (h||{})){if(k.toLowerCase()===e&&h[k]!=null)return String(h[k]);}return '';}
function HG_gSeed(url,o){o=o||{};var kh=o.khronos;
var stub=String(HG_hdr(o.headers,'x-ss-stub')||'').trim();
var bp=new Uint8Array(4);
if(/^[0-9a-f]{32}$/i.test(stub))bp=HG_h2b(stub.slice(0,8));
else if(o.body!=null){var bb=(o.body instanceof Uint8Array)?o.body:HG_u8(String(o.body));if(bb.length>0)bp=HG_md5p(bb);}
var ck=HG_hdr(o.headers,'cookie');
var ts=new Uint8Array([(kh>>>24)&0xff,(kh>>>16)&0xff,(kh>>>8)&0xff,kh&0xff]);
return HG_cat(HG_md5p(HG_qs(url)),bp,ck?HG_md5p(ck):new Uint8Array(4),new Uint8Array([0,1,7,4]),ts);}
function HG_rbits(v){var r=((v<<1)&0xaa)|((v>>>1)&0x55);r=((r<<2)&0xcc)|((r>>>2)&0x33);return ((r<<4)|(r>>>4))&0xff;}
function HG_tSeed(seed,o){o=o||{};var inp=(seed instanceof Uint8Array)?seed:new Uint8Array(seed||[]);
if(inp.length!==20)return new Uint8Array(0);
var key=new Uint8Array([0x4a,(o.parameter||0)&0xff,0x16,o.headerByte3,0x47,0x6c,((o.parameter||0)>>>8)&0xff,o.headerByte2]);
var sb=new Uint8Array(256);for(var i=0;i<256;i++)sb[i]=i;var j=0;
for(var i2=0;i2<256;i2++){j=(j+sb[i2]+key[i2&7])&0xff;sb[i2]=sb[j];}
var pl=new Uint8Array(inp);var i3=0;j=0;
for(var of2=0;of2<pl.length;of2++){i3=(i3+1)&0xff;j=(j+sb[i3])&0xff;sb[i3]=sb[j];pl[of2]^=sb[(sb[i3]+sb[j])&0xff];}
var lm=(~pl.length)&0xff;
for(var of3=0;of3<pl.length;of3++){var sn=((pl[of3]<<4)|(pl[of3]>>>4))&0xff;
pl[of3]=HG_rbits(sn^pl[(of3+1)%pl.length])^lm;}
return HG_cat(new Uint8Array([0x84,0x04,o.headerByte2,o.headerByte3,(o.parameter||0)&0xff,((o.parameter||0)>>>8)&0xff]),pl);}
function HG_qp(url,n){var e=String(n);var ps=HG_qs(url).split('&');
for(var i=0;i<ps.length;i++){if(!ps[i])continue;var s=ps[i].indexOf('=');
var k=s<0?ps[i]:ps[i].slice(0,s);if(decodeURIComponent(k)===e)return decodeURIComponent(s<0?'':ps[i].slice(s+1));}
return null;}
function HG_sign(url,op){op=op||{};
var ts=(op.timestamp==null)?Math.floor(new Date().getTime()/1000):op.timestamp;
var aid=parseInt(HG_qp(url,'aid'),10);
var rb=HG_rnd(2);
var hb2=(op.headerByte2==null)?((rb[0]%7)+1)<<5:op.headerByte2;
var hb3=(op.headerByte3==null)?(0xe0|(rb[1]&0x0f)):op.headerByte3;
var hdrs=op.headers||{};
var sd=HG_gSeed(url,{headers:hdrs,body:op.body,khronos:ts});
var res={};
res['X-Argus']=HG_argus(HG_qs(url),String(HG_hdr(hdrs,'x-ss-stub')||'').trim(),ts,op);
res['X-Gorgon']=HG_hx(HG_tSeed(sd,{headerByte2:hb2,headerByte3:hb3,parameter:op.parameter||0}));
res['X-Khronos']=String(ts);
res['X-Ladon']=HG_ladon(ts,aid,op);
return res;}
