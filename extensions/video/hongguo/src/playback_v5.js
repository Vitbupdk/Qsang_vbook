// SPDX-License-Identifier: GPL-3.0-only
// Current V5 environment: PhoenixReadApi (MIT, see PHOENIXREADAPI-LICENSE.txt).
// ES5 port of hongguo-drama/src/native/playback-v5.js; N3urda/hongguoTV
// 18c37c2afd0567520135abcae312352542f09083, originally drpys 22261ad.
// Protocol constants, not account credentials. Uses comment_sign.js byte/64-bit helpers.
var HV_MAGIC = HG_h2b('2d4b4fca49750d433fb5ae2c226dcc56');
var HV_SIGN_KEY = HG_h2b('b23c2a470a20d105dc3f8c4438f8272ed46d6c89ffdcdedd5108698d26e9489d');
var HV_SBOX = HG_h2b('53290fe9e51f316f90f74a7e034d367784ab49237cd0135cdc632c322fd3be0e2624a417ecd9151a7ff64f60730a87f9445ec6ada2f865d22b696c4188f24c0df37b75510b939f6bc2fe6883e68bc8c722181ba0bdb08c9871b50c9a16b46eea8eed20ba4b8a14e0fcf1468dbbef05a93e5a9d7dcf06898635c1fd99f5de287a80c594daaab19b6279fbd75070cb52eb2555c456e39e7839853874e2f0013ac0b64742d8ca10e4b79c955de8b843ce4ed464a6a72ed508091c92e7b3eedd1e1dd12afac321618fa3d65f9167c982f43d66a53c6a1997585b346dbf9672ff37cdbc073b2dae11453304df00815476b2a13fccdb30b957a8acafe127400248591238922563e36406d37a24100b7902a028044e218453c2a399199c9d13dc40c55ba67e502273850ebdc1a2e2188b8f2d9e3cb909b8c46a2a9f4a6dd93007eafa65b7b3a881aa908cc74f0ad76bbbb58617c37012ca05a469fd44e62eecf1e4272ce860c0ae5eadf99b20d8f0234174006f3f110d7657d01645d4eff8f71471cbfe1cb2f52648727bf3c9de55153e031b4d61757db63dbf7782eeafe9018a8891362fb14759ac32bab03b349aeb5a377c5156be4c8dfbe13a684bda39cf836697c894545fe0f2491acea9fc6252f4ff1e0fe72bd2df6e67a7f635e5bcc6d1a5dd951d89960887a18eb40c785cdb1f80ed42299333ab98cdd67f316cd54346585dccd759fb722789b08807cc0fda293f7e5e1819bb0353517020b31d3d00374952bea2c421e862040a9ec892a05b266b7a0d0cc316f483b81af39715657ffe32ad8de0c13077646035236ee5363e5f900e9a7cf850a81cd9960b6df73317226f99eaa6fff15cec34acb98246639b918ab2851466a7cdfc4ad1b52c2ae95a58d3734e47ddd5b7560193f644ef9c408b7dee39b4d6aabf4de761e3252d4c7ba3843187745d55e6a5db05d42b45caed43c0c5d0b64bfa9d94a4a9d8f2f0e1a108dcfd288fd2bc1fc7bd675412138169cb09249875ba3b68cfb11180afae104fc9789571c6dfce02413886796ae21e3c488cc21b9f423a066c2eabf98e2fdeeb5776e4f5d09a515ba58cbbab3e37b09fd4f6d9244df80512e84cd7956be301cf64f1429d58577cc241f3a2c655144f81aaf95a4e108da894b38970561ae9002619fbbac91fa922ed202bfc62cb08e0de2a7f3631435f8b47c8a3c563b4db4071ce74c46da6fa696a9e282d1e825d663b93bfd56c48dce1884bb10fccea063929f746443fd830a4232e53da21a1f2d1bdfebc3a02c10a1b8ad31d04fd616590d272ac737e98eb33af60528716bee78ec0ee8699031177277d9cff32542c67caf5f44591681335ae0e178f3409a7803db83892dde5b9b7f0c750e24aef077badd678a09b850b84ec1597e4963cb5e675df1c0d6fb618496ecd76c35c798325590c2fb27a5e');
var HV_HASH_TABLE = [0xebb64faf,0x7aadcc2,0xcf3187bf,0xe01138ff,0x6d0bfcff,0x5a30a3be,0xb41ad638,0x34180eb8,0xf233eb6f,0xb1a584cc,0xccc30dc7,0x47d1db51,0xd55653de,0x70a84fa1,0x57473c12,0xf76f0288,0x2c077f0a,0xda0dcad0,0xfbb86f6c,0xfdc4cf00,0x688a020d,0xe676c6a6,0x8cd6338b,0x1a3c8d0e,0xcce8b06b,0x6ad0ed0b,0xa0522717,0xdc71ac83,0x2285db71,0xd5b4dda6,0x736f8650,0x6560306c,0x617ce2a6,0xe423417e,0xa40e143,0x544e4032,0x88dffb2a,0x716c1ae0,0x4c467a88,0x5b23bb3,0xe1d0b866,0xbaa3dcb8,0xae3374d3,0xc3381a50,0x1702f75b,0xfe6da368,0xf0b4cf48,0x4e0ffbb8,0x72aad10d,0x26c53a3d,0xf2bce0f6,0xb4557581,0x4a257fdd,0x8c3182a2,0xab0b3b86,0x3d5dfb14,0x4f103634,0xd37b52d7,0x444eff16,0xeb0a33d1,0x6ca86f6e,0x284ba7,0x8387cfa,0x5fb37586];
var HV_NONCE = HG_b64(HG_rnd(18)).replace(/\+/g,'-').replace(/\//g,'_');
var HV_STARTED = Date.now();
function HV_le32(n) { return new Uint8Array([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]); }
function HV_xor(a,b) { var out=new Uint8Array(a.length);for(var i=0;i<a.length;i++)out[i]=a[i]^b[i];return out; }
function HV_rol(n,c) { c=c&31;return ((n<<c)|(n>>>((32-c)&31)))>>>0; }
function HV_ror(n,c) { return HV_rol(n,-c); }
function HV_proto(fields) {
    return HG_cat.apply(null,fields.map(function(row) {
        if(row[2]==='float')return HG_cat(HG_ev(row[0]*8+5),new Uint8Array(4));
        if(row[2]==='sint')return HG_pbv(row[0],row[1]<0?-row[1]*2-1:row[1]*2);
        var b=typeof row[1]==='string'?HG_u8(row[1]):row[1];
        return b.length?HG_pbb(row[0],b):new Uint8Array(0);
    }));
}
function HV_iv(initial,bytes) {
    var value=initial;for(var i=0;i<bytes.length;i++)value=(i&1)===0?(value>>>4)^value^(value<<6)^bytes[i]:~((value>>>7)^value^(bytes[i]|(value<<12)));return value>>>0;
}
function HV_branch(query,body,ts) { return HV_iv(HV_iv(HV_iv(0x20230928,query),body),HV_le32(ts))&15; }
function HV_sum(bytes) {
    var check=0x20220420;for(var i=0;i<12;i++){var temp=(check>>>((i&1)===0?3:5))^check;check=((i&1)===0?bytes[i]^(check<<7):~(bytes[i]|(check<<11)))^temp;}return ((check|4)^0x1000000)>>>0;
}
function HV_f13(query,body,ts) {
    if(HV_branch(query,body,ts)!==12)throw new Error('Nhánh chữ ký V5 không hợp lệ.');
    var seed=0x9d4a97c2,count=(seed+ts)>>>0,table=HV_HASH_TABLE.map(function(v){return HV_ror(v,count+1);}),shift=(count+2)&7;
    var pad=new Uint8Array([0xfa,0x45,0x61,0xd7].map(function(v){return ((v|(v<<8))>>>shift)&255;}));
    var data=HG_cat(query,body,HV_le32(ts),pad,HG_h2b('00000000000001a0')),schedule=[],i;
    for(i=0;i<data.length;i+=4)schedule.push((data[i]*16777216+(data[i+1]<<16)+(data[i+2]<<8)+data[i+3])>>>0);
    for(i=0;i<112;i++){var x=schedule[i+1],y=schedule[i+14];schedule.push((schedule[i]+schedule[i+9]+(HV_rol(x,14)^HV_rol(x,25)^(x>>>3))+(HV_rol(y,13)^HV_rol(y,15)^(y>>>10)))>>>0);}
    var initial=[0x7aba4fc8,0x67166507,0x6403fa00,0x340f512f,984304912,3005047866,2874125293,2152413264].map(function(v){return HV_ror(v,count);}),state=initial.slice();
    for(i=0;i<96;i++){
        var base=seed+i,n1=((state[4]^state[0])&state[1])^state[4],n2=HV_rol(state[1],26)^HV_rol(state[1],21)^HV_rol(state[1],7);
        var n4=(schedule[base&127]+n1+n2+table[base&63]+state[6])>>>0,n5=HV_rol(state[3],30)^HV_rol(state[3],19)^HV_rol(state[3],10),n6=(state[3]&state[5])|((state[3]|state[5])&state[2]),old=state[7];
        state.unshift(state.pop());state[7]=(n5+n6+n4)>>>0;state[0]=(old+n4)>>>0;
    }
    var output=new Uint8Array(32);
    for(i=0;i<8;i++){var n=(state[i]+initial[i])>>>0;output[i*4]=n>>>24;output[i*4+1]=(n>>>16)&255;output[i*4+2]=(n>>>8)&255;output[i*4+3]=n&255;}
    var folded=HV_xor(HG_copy(output,0,16),HG_copy(output,16));return HG_cat(folded,HV_le32(HV_sum(folded)|0x20));
}
function HV_Carrier(key,ts) {
    var word=ts&3;this.box=HG_copy(HV_SBOX,word*256,(word+1)*256);
    this.con=[[2,0,3,1],[1,3,2,0],[3,2,1,0],[2,3,1,0]][word];
    this.order=[[0,9,14,15,4,13,2,7,8,1,6,3,12,5,10,11],[0,9,14,11,4,13,2,3,8,1,6,15,12,5,10,7],[0,9,14,3,4,13,2,15,8,1,6,11,12,5,10,7],[0,9,14,15,4,13,2,3,8,1,6,11,12,5,10,7]][word];
    var initial=[0xbbb5de72,0xd4638d5b,0x92a5f73b,0x89f8a1c9][word],part=HV_le32(initial),expanded=HG_cat(HV_xor(HG_cat(part,part,part,part),key),new Uint8Array(32)),rounds=8;
    for(var i=4;i<12;i++){
        var at=4*(i-1),a=expanded[at],b=expanded[at+1],c=expanded[at+2],d=expanded[at+3];
        if((i&3)===0){var temp=((initial>>(rounds&24))^this.box[b])&255;b=this.box[c];c=this.box[d];d=this.box[a];a=temp;}
        rounds+=2;expanded[at+4]=a^expanded[at-12];expanded[at+5]=b^expanded[at-11];expanded[at+6]=c^expanded[at-10];expanded[at+7]=d^expanded[at-9];
    }
    this.keys=[];for(var j=0;j<12;j++)this.keys.push(HG_copy(expanded,j*4,j*4+4));
}
HV_Carrier.prototype.block=function(value) {
    var rows=[],self=this,i,j,round;
    for(i=0;i<4;i++)rows.push(Array.prototype.slice.call(value,i*4,i*4+4));
    function add(offset){for(var i=0;i<4;i++)for(var j=0;j<4;j++)rows[i][j]^=self.keys[offset+i][self.con[j]];}
    function xt(x){return ((x<<1)^((x&128)?0x1b:0))&255;}
    add(0);
    for(round=1;round<=2;round++){
        var before=rows.map(function(row){return row.map(function(v){return self.box[v];});}),flat=[];
        for(i=0;i<4;i++)flat=flat.concat(before[this.con[i]]);
        rows=[];for(i=0;i<4;i++)rows.push(this.order.slice(i*4,i*4+4).map(function(at){return flat[at];}));
        if(round===1){
            rows=rows.map(function(row){return self.con.map(function(at){return row[at];});});
            for(i=0;i<4;i++){var t=rows[0][i]^rows[1][i]^rows[2][i]^rows[3][i],u=rows[0][i];rows[0][i]^=t^xt(rows[0][i]^rows[1][i]);rows[1][i]^=t^xt(rows[1][i]^rows[2][i]);rows[2][i]^=t^xt(rows[2][i]^rows[3][i]);rows[3][i]^=t^xt(rows[3][i]^u);}
        }
        add(round*4);
    }
    var out=[];for(i=0;i<4;i++)for(j=0;j<4;j++)out.push(rows[i][j]^this.keys[4+i][j]);return new Uint8Array(out);
};
HV_Carrier.prototype.encrypt=function(source,iv) {
    if(source.length<248)throw new Error('Carrier V5 quá ngắn.');
    var wire=[6,5,3,4,2,7,1,0],compact=[1,7,3,6,2,0,4,5],plain=new Uint8Array(32),i,j;
    for(i=0;i<31;i++)for(j=0;j<8;j++)plain[i]|=((source[i*8+j]>>>wire[j])&1)<<compact[j];
    plain[31]=1;
    var first=this.block(HV_xor(HG_copy(plain,0,16),iv)),key=HG_cat(first,this.block(HV_xor(HG_copy(plain,16),first))),out=HG_copy(source);
    for(i=0;i<31;i++)for(j=0;j<8;j++){var at=i*8+j;out[at]=(out[at]&~(1<<wire[j]))|(((key[i]>>>compact[j])&1)<<wire[j]);}
    return HG_cat(HG_copy(key,31),out);
};
function HV_xmxor(data,key) {
    var encoded=new Uint8Array(data.length),i;
    for(i=0;i<data.length;i++){var at=(i*4)&28,d0=key[at],d1=key[at+1],value=(~((((data[i]<<4)|(data[i]>>>4))&255)+d0))^d1;value=(((value&255)<<3)|((value&255)>>>5))&255;encoded[data.length-i-1]=~(((value+d1)&255)^d0)&255;}
    var last=encoded[encoded.length-1]^encoded[encoded.length-2],first=encoded[0];encoded[0]=(~last+first)&255;encoded[1]=((encoded[0]^encoded[encoded.length-1]^254)+encoded[1])&255;
    encoded[2]=(encoded[2]+((last-first)^(((encoded[1]<<3)|(encoded[1]>>>5))&255)^2))&255;
    for(i=0;i<encoded.length-4;i++){var temp=(((encoded[i+2]<<3)|(encoded[i+2]>>>5))&255)^encoded[i+1]^(i+3);encoded[i+3]=(~temp+encoded[i+3])&255;}
    encoded[encoded.length-1]^=encoded[encoded.length-2];var sum=0;for(i=1;i<encoded.length;i++)sum+=encoded[i];encoded[0]=((encoded[0]^encoded[1])+sum)&255;return encoded;
}
function HV_medusa(query,f13,ts,who) {
    var flags=new Uint8Array(8),device=HV_proto([[1,1,'sint'],[2,2,'sint'],[3,'8662'],[4,who.device_id],[5,HV_NONCE],[6,'!noperm!'],[12,'Asia/Shanghai,8'],[13,'zh_CN'],[22,who.os_version],[25,HV_STARTED,'sint'],[30,who.device_type],[31,'HONOR'],[32,who.device_type],[34,'HONOR']]);
    var env=HV_proto([[6,'v04.10.03.04-bugfix'],[8,who.channel],[12,device],[14,who.version_name]]);
    var message=HV_proto([[1,HV_MAGIC],[2,5,'sint'],[3,HG_r32(HG_rnd(4)),'sint'],[4,'8662'],[5,who.device_id],[6,'646637794'],[7,who.version_name],[8,'v04.10.03-ml-android'],[9,0x040a0300,'sint'],[10,flags],[12,ts,'sint'],[13,f13],[14,HG_copy(query,0,6)],[15,HV_proto([[1,1,'sint'],[2,1,'sint'],[3,1,'sint'],[5,1,'sint']])],[17,ts,'sint'],[20,'none'],[21,377,'sint'],[23,env],[24,'{"cmr":16777216,"cmr2":16777216,"un_h":11,"vpn":0,"kd":0,"dyn":"","do":1,"tk":true}']]);
    if(who.device_brand){
    // hongguoTV b993185: fresh anonymous sessions require zero envelope flags and field 21=369.
    var token='A'+HV_NONCE.slice(0,24),flags=new Uint8Array(8),device=HV_proto([[1,1,'sint'],[2,2,'sint'],[3,'8662'],[4,who.device_id],[5,token],[6,'!noperm!'],[7,-888888,'sint'],[8,-888888,'sint'],[9,3,'sint'],[10,-888888,'sint'],[11,'!notset!'],[12,'Asia/Shanghai,8'],[13,'zh_CN'],[14,4,'sint'],[16,0,'float'],[17,0,'float'],[18,0,'float'],[19,0,'float'],[20,0,'float'],[21,0,'float'],[22,who.os_version],[23,41,'sint'],[24,36,'sint'],[25,HV_STARTED,'sint'],[26,HV_STARTED,'sint'],[27,HV_STARTED,'sint'],[28,ts*1000,'sint'],[29,-1,'sint'],[30,who.device_type],[31,who.device_brand],[32,who.device_type],[33,who.device_type],[34,who.device_brand],[35,who.device_brand],[36,who.device_brand],[38,31,'sint']]);
    var env=HV_proto([[1,100+Math.floor(Math.random()*21),'sint'],[2,247235599,'sint'],[3,247235596,'sint'],[5,7,'sint'],[6,'v04.10.03.04-bugfix'],[7,10001+Math.floor(Math.random()*2000),'sint'],[8,who.channel],[12,device],[13,HV_proto([[1,ts,'sint'],[2,-2,'sint'],[4,200,'sint']])],[14,who.version_name]]);
    var message=HV_proto([[1,HV_MAGIC],[2,5,'sint'],[3,HG_r32(HG_rnd(4)),'sint'],[4,'8662'],[5,who.device_id],[6,'646637794'],[7,who.version_name],[8,'v04.10.03-ml-android'],[9,0x040a0300,'sint'],[10,flags],[12,ts,'sint'],[13,f13],[14,HG_copy(query,0,6)],[15,HV_proto([[1,305,'sint'],[2,4,'sint'],[3,694367,'sint'],[5,1621072674,'sint']])],[16,token],[17,ts,'sint'],[20,'none'],[21,369,'sint'],[23,env],[24,'{"cmr":16777216,"cmr2":16777216,"un_h":11,"vpn":0,"kd":0,"dyn":"","do":1,"tk":true}']]);
    }
    var nonce=HG_r32(HG_rnd(4)),high=(nonce>>>16)&255,hash=HG_sm3(HG_cat(HV_SIGN_KEY,HV_le32(nonce),HV_SIGN_KEY)),seed=HV_le32(~(((high<<11)|(nonce>>>24))^(high>>>5)^high));
    var transformed=HG_rev(HG_cat(flags,HV_xmxor(message,hash)));for(var i=0;i<transformed.length;i++)transformed[i]^=seed[(~i)&3];
    var check=0x18000001|((query[0]&63)<<14)|((f13[0]&63)<<8),packed=HG_cat(new Uint8Array([0xca]),HG_rnd(4),HV_le32(check),transformed,new Uint8Array([nonce>>>16,nonce>>>24]));
    var encrypted=new HV_Carrier(HG_md5(HG_copy(HV_SIGN_KEY,0,16)),ts).encrypt(packed,HG_md5(HG_copy(HV_SIGN_KEY,16))),prefix=HG_cat(HV_le32(5),HV_MAGIC),time=HV_le32(ts);
    for(i=0;i<prefix.length;i++)prefix[i]^=time[i&3];return HG_b64(HG_cat(prefix,new Uint8Array([nonce,nonce>>>8,0,1]),encrypted));
}
function HV_helios(ts) {
    var nonce=HG_rnd(4),keys=HG_lrk(nonce,8662),data=HG_pad(HG_u8(ts+'-646637794-8662')),parts=[];
    for(var i=0;i<data.length;i+=16)parts.push(HG_lEnc(HG_copy(data,i,i+16),keys));return HG_b64(HG_cat(nonce,HG_cat.apply(null,parts)));
}
function HV_sign(base,who,body,now) {
    var ts=Math.floor(now/1000),bodyHash=HG_md5(body);
    function encode(v){return encodeURIComponent(String(v)).replace(/[!'()]/g,function(c){return '%'+c.charCodeAt(0).toString(16).toUpperCase();});}
    for(var offset=0;offset<1024;offset++){
        var ticket=String(now+offset),keys=Object.keys(who),pairs=keys.map(function(k){return encode(k)+'='+encode(who[k]);});pairs.push('_rticket='+ticket);
        var query=pairs.join('&'),queryHash=HG_sm3(HG_u8(query));if(HV_branch(queryHash,bodyHash,ts)!==12)continue;
        return {url:base+'?'+query,headers:{'x-khronos':String(ts),'x-helios':HV_helios(ts),'x-medusa':HV_medusa(queryHash,HV_f13(queryHash,bodyHash,ts),ts,who),'x-ss-stub':HG_hx(bodyHash).toUpperCase(),'x-ss-req-ticket':ticket}};
    }
    throw new Error('Không tạo được chữ ký phát V5.');
}
// Stored DEFLATE blocks are valid gzip. Small request bodies need no compression library.
function HV_gzip(bytes) {
    var parts=[new Uint8Array([31,139,8,0,0,0,0,0,0,255])],crc=0xffffffff;
    for(var i=0;i<bytes.length;i++){crc^=bytes[i];for(var bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
    for(var at=0;at<bytes.length||at===0;at+=65535){var n=Math.min(65535,bytes.length-at),final=at+n>=bytes.length;parts.push(new Uint8Array([final?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255]));parts.push(HG_copy(bytes,at,at+n));}
    parts.push(HV_le32((crc^0xffffffff)>>>0),HV_le32(bytes.length));return HG_cat.apply(null,parts);
}
