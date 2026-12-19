(()=>{var Rg=Object.defineProperty;var Pg=(r,t,e)=>t in r?Rg(r,t,{enumerable:!0,configurable:!0,writable:!0,value:e}):r[t]=e;var Ts=(r,t,e)=>Pg(r,typeof t!="symbol"?t+"":t,e);/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */var Fp=0,wh=1,Op=2;var ha=1,Bp=2,es=3,zn=0,ai=1,ce=2,Ji=0,ua=1,da=2,Ah=3,Eh=4,ol=5;var is=100,zp=101,kp=102,Gp=103,Vp=104,Hp=200,ll=201,Wp=202,Xp=203,jp=204,cl=205,qp=206,Yp=207,Zp=208,Kp=209,Jp=210,$p=211,Qp=212,tf=213,ef=214,Ch=0,Rh=1,Ph=2,hl=3,Ih=4,Lh=5,Dh=6,Uh=7,nf=0,rf=1,sf=2,Ui=0,Nh=1,Fh=2,Oh=3,Bh=4,zh=5,kh=6,Gh=7;var Vh=300,ns=301,cr=302,ul=303,dl=304,pa=306,Xr=1e3,Nn=1001,Fn=1002,_i=1003,af=1004;var fa=1005;var Ne=1006,pl=1007;var hr=1008;var mi=1009,Hh=1010,Wh=1011,rs=1012,fl=1013,xn=1014,Si=1015,$i=1016,ml=1017,gl=1018,ss=1020,Xh=35902,jh=35899,of=1021,lf=1022,Ni=1023,kn=1026,ur=1027,vl=1028,xl=1029,dr=1030,qh=1031;var Yh=1033,_l=33776,yl=33777,Ml=33778,Sl=33779,Zh=35840,Kh=35841,Jh=35842,$h=35843,Qh=36196,tu=37492,eu=37496,iu=37488,nu=37489,bl=37490,ru=37491,su=37808,au=37809,ou=37810,lu=37811,cu=37812,hu=37813,uu=37814,du=37815,pu=37816,fu=37817,mu=37818,gu=37819,vu=37820,xu=37821,_u=36492,yu=36494,Mu=36495,Su=36283,bu=36284,Tl=36285,Tu=36286;var Us=2300,fo=2301,uo=2302,fh=2303,mh=2400,gh=2401,vh=2402;var wu=0,cf=1,pr="",ui="srgb",Ns="srgb-linear",Fs="linear",te="srgb";var tr=7680;var hf=512,uf=513,df=514,wl=515,pf=516,ff=517,Al=518,mf=519,mo=35044,_n=35048;var Au="300 es",gn=2e3,jr=2001;function Ig(r){return ArrayBuffer.isView(r)&&!(r instanceof DataView)}function Os(r){return document.createElementNS("http://www.w3.org/1999/xhtml",r)}function gf(){let r=Os("canvas");return r.style.display="block",r}var sp={},qr=null;function Bs(...r){let t="THREE."+r.shift();qr?qr("log",t,...r):console.log(t,...r)}function vf(r){let t=r[0];if(typeof t=="string"&&t.startsWith("TSL:")){let e=r[1];e&&e.isStackTrace?r[0]+=" "+e.getLocation():r[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return r}function At(...r){let t="THREE."+(r=vf(r)).shift();if(qr)qr("warn",t,...r);else{let e=r[0];e&&e.isStackTrace?console.warn(e.getError(t)):console.warn(t,...r)}}function Et(...r){let t="THREE."+(r=vf(r)).shift();if(qr)qr("error",t,...r);else{let e=r[0];e&&e.isStackTrace?console.error(e.getError(t)):console.error(t,...r)}}function er(...r){let t=r.join(" ");t in sp||(sp[t]=!0,At(...r))}function xf(r,t,e){return new Promise(function(i,n){setTimeout(function s(){switch(r.clientWaitSync(t,r.SYNC_FLUSH_COMMANDS_BIT,0)){case r.WAIT_FAILED:n();break;case r.TIMEOUT_EXPIRED:setTimeout(s,e);break;default:i()}},e)})}var _f={[Ch]:1,[Ph]:6,[Ih]:7,[hl]:5,[Rh]:0,[Dh]:2,[Uh]:4,[Lh]:3},Zi=class{addEventListener(t,e){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[t]===void 0&&(i[t]=[]),i[t].indexOf(e)===-1&&i[t].push(e)}hasEventListener(t,e){let i=this._listeners;return i!==void 0&&i[t]!==void 0&&i[t].indexOf(e)!==-1}removeEventListener(t,e){let i=this._listeners;if(i===void 0)return;let n=i[t];if(n!==void 0){let s=n.indexOf(e);s!==-1&&n.splice(s,1)}}dispatchEvent(t){let e=this._listeners;if(e===void 0)return;let i=e[t.type];if(i!==void 0){t.target=this;let n=i.slice(0);for(let s=0,a=n.length;s<a;s++)n[s].call(this,t);t.target=null}}},We=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var po=Math.PI/180,go=180/Math.PI;function fn(){let r=4294967295*Math.random()|0,t=4294967295*Math.random()|0,e=4294967295*Math.random()|0,i=4294967295*Math.random()|0;return(We[255&r]+We[r>>8&255]+We[r>>16&255]+We[r>>24&255]+"-"+We[255&t]+We[t>>8&255]+"-"+We[t>>16&15|64]+We[t>>24&255]+"-"+We[63&e|128]+We[e>>8&255]+"-"+We[e>>16&255]+We[e>>24&255]+We[255&i]+We[i>>8&255]+We[i>>16&255]+We[i>>24&255]).toLowerCase()}function Gt(r,t,e){return Math.max(t,Math.min(e,r))}function Lg(r,t){return(r%t+t)%t}function kc(r,t,e){return(1-e)*r+e*t}function qi(r,t){switch(t.constructor){case Float32Array:return r;case Uint32Array:return r/4294967295;case Uint16Array:return r/65535;case Uint8Array:return r/255;case Int32Array:return Math.max(r/2147483647,-1);case Int16Array:return Math.max(r/32767,-1);case Int8Array:return Math.max(r/127,-1);default:throw new Error("THREE.MathUtils: Invalid component type.")}}function ne(r,t){switch(t.constructor){case Float32Array:return r;case Uint32Array:return Math.round(4294967295*r);case Uint16Array:return Math.round(65535*r);case Uint8Array:return Math.round(255*r);case Int32Array:return Math.round(2147483647*r);case Int16Array:return Math.round(32767*r);case Int8Array:return Math.round(127*r);default:throw new Error("THREE.MathUtils: Invalid component type.")}}var Iu=class Iu{constructor(t=0,e=0){this.x=t,this.y=e}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,e){return this.x=t,this.y=e,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;default:throw new Error("THREE.Vector2: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){let e=this.x,i=this.y,n=t.elements;return this.x=n[0]*e+n[3]*i+n[6],this.y=n[1]*e+n[4]*i+n[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,e){return this.x=Gt(this.x,t.x,e.x),this.y=Gt(this.y,t.y,e.y),this}clampScalar(t,e){return this.x=Gt(this.x,t,e),this.y=Gt(this.y,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Gt(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(Gt(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y;return e*e+i*i}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this}rotateAround(t,e){let i=Math.cos(e),n=Math.sin(e),s=this.x-t.x,a=this.y-t.y;return this.x=s*i-a*n+t.x,this.y=s*n+a*i+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Iu.prototype.isVector2=!0;var nt=Iu,pe=class{constructor(t=0,e=0,i=0,n=1){this.isQuaternion=!0,this._x=t,this._y=e,this._z=i,this._w=n}static slerpFlat(t,e,i,n,s,a,o){let l=i[n+0],c=i[n+1],h=i[n+2],u=i[n+3],p=s[a+0],d=s[a+1],m=s[a+2],f=s[a+3];if(u!==f||l!==p||c!==d||h!==m){let x=l*p+c*d+h*m+u*f;x<0&&(p=-p,d=-d,m=-m,f=-f,x=-x);let g=1-o;if(x<.9995){let v=Math.acos(x),_=Math.sin(v);g=Math.sin(g*v)/_,l=l*g+p*(o=Math.sin(o*v)/_),c=c*g+d*o,h=h*g+m*o,u=u*g+f*o}else{l=l*g+p*o,c=c*g+d*o,h=h*g+m*o,u=u*g+f*o;let v=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=v,c*=v,h*=v,u*=v}}t[e]=l,t[e+1]=c,t[e+2]=h,t[e+3]=u}static multiplyQuaternionsFlat(t,e,i,n,s,a){let o=i[n],l=i[n+1],c=i[n+2],h=i[n+3],u=s[a],p=s[a+1],d=s[a+2],m=s[a+3];return t[e]=o*m+h*u+l*d-c*p,t[e+1]=l*m+h*p+c*u-o*d,t[e+2]=c*m+h*d+o*p-l*u,t[e+3]=h*m-o*u-l*p-c*d,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,e,i,n){return this._x=t,this._y=e,this._z=i,this._w=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,e=!0){let i=t._x,n=t._y,s=t._z,a=t._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(n/2),u=o(s/2),p=l(i/2),d=l(n/2),m=l(s/2);switch(a){case"XYZ":this._x=p*h*u+c*d*m,this._y=c*d*u-p*h*m,this._z=c*h*m+p*d*u,this._w=c*h*u-p*d*m;break;case"YXZ":this._x=p*h*u+c*d*m,this._y=c*d*u-p*h*m,this._z=c*h*m-p*d*u,this._w=c*h*u+p*d*m;break;case"ZXY":this._x=p*h*u-c*d*m,this._y=c*d*u+p*h*m,this._z=c*h*m+p*d*u,this._w=c*h*u-p*d*m;break;case"ZYX":this._x=p*h*u-c*d*m,this._y=c*d*u+p*h*m,this._z=c*h*m-p*d*u,this._w=c*h*u+p*d*m;break;case"YZX":this._x=p*h*u+c*d*m,this._y=c*d*u+p*h*m,this._z=c*h*m-p*d*u,this._w=c*h*u-p*d*m;break;case"XZY":this._x=p*h*u-c*d*m,this._y=c*d*u-p*h*m,this._z=c*h*m+p*d*u,this._w=c*h*u+p*d*m;break;default:At("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return e===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,e){let i=e/2,n=Math.sin(i);return this._x=t.x*n,this._y=t.y*n,this._z=t.z*n,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(t){let e=t.elements,i=e[0],n=e[4],s=e[8],a=e[1],o=e[5],l=e[9],c=e[2],h=e[6],u=e[10],p=i+o+u;if(p>0){let d=.5/Math.sqrt(p+1);this._w=.25/d,this._x=(h-l)*d,this._y=(s-c)*d,this._z=(a-n)*d}else if(i>o&&i>u){let d=2*Math.sqrt(1+i-o-u);this._w=(h-l)/d,this._x=.25*d,this._y=(n+a)/d,this._z=(s+c)/d}else if(o>u){let d=2*Math.sqrt(1+o-i-u);this._w=(s-c)/d,this._x=(n+a)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+u-i-o);this._w=(a-n)/d,this._x=(s+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(t,e){let i=t.dot(e)+1;return i<1e-8?(i=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=i):(this._x=0,this._y=-t.z,this._z=t.y,this._w=i)):(this._x=t.y*e.z-t.z*e.y,this._y=t.z*e.x-t.x*e.z,this._z=t.x*e.y-t.y*e.x,this._w=i),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Gt(this.dot(t),-1,1)))}rotateTowards(t,e){let i=this.angleTo(t);if(i===0)return this;let n=Math.min(1,e/i);return this.slerp(t,n),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,e){let i=t._x,n=t._y,s=t._z,a=t._w,o=e._x,l=e._y,c=e._z,h=e._w;return this._x=i*h+a*o+n*c-s*l,this._y=n*h+a*l+s*o-i*c,this._z=s*h+a*c+i*l-n*o,this._w=a*h-i*o-n*l-s*c,this._onChangeCallback(),this}slerp(t,e){let i=t._x,n=t._y,s=t._z,a=t._w,o=this.dot(t);o<0&&(i=-i,n=-n,s=-s,a=-a,o=-o);let l=1-e;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,e=Math.sin(e*c)/h,this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+s*e,this._w=this._w*l+a*e,this._onChangeCallback()}else this._x=this._x*l+i*e,this._y=this._y*l+n*e,this._z=this._z*l+s*e,this._w=this._w*l+a*e,this.normalize();return this}slerpQuaternions(t,e,i){return this.copy(t).slerp(e,i)}random(){let t=2*Math.PI*Math.random(),e=2*Math.PI*Math.random(),i=Math.random(),n=Math.sqrt(1-i),s=Math.sqrt(i);return this.set(n*Math.sin(t),n*Math.cos(t),s*Math.sin(e),s*Math.cos(e))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,e=0){return this._x=t[e],this._y=t[e+1],this._z=t[e+2],this._w=t[e+3],this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._w,t}fromBufferAttribute(t,e){return this._x=t.getX(e),this._y=t.getY(e),this._z=t.getZ(e),this._w=t.getW(e),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},Lu=class Lu{constructor(t=0,e=0,i=0){this.x=t,this.y=e,this.z=i}set(t,e,i){return i===void 0&&(i=this.z),this.x=t,this.y=e,this.z=i,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;default:throw new Error("THREE.Vector3: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,e){return this.x=t.x*e.x,this.y=t.y*e.y,this.z=t.z*e.z,this}applyEuler(t){return this.applyQuaternion(ap.setFromEuler(t))}applyAxisAngle(t,e){return this.applyQuaternion(ap.setFromAxisAngle(t,e))}applyMatrix3(t){let e=this.x,i=this.y,n=this.z,s=t.elements;return this.x=s[0]*e+s[3]*i+s[6]*n,this.y=s[1]*e+s[4]*i+s[7]*n,this.z=s[2]*e+s[5]*i+s[8]*n,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,s=t.elements,a=1/(s[3]*e+s[7]*i+s[11]*n+s[15]);return this.x=(s[0]*e+s[4]*i+s[8]*n+s[12])*a,this.y=(s[1]*e+s[5]*i+s[9]*n+s[13])*a,this.z=(s[2]*e+s[6]*i+s[10]*n+s[14])*a,this}applyQuaternion(t){let e=this.x,i=this.y,n=this.z,s=t.x,a=t.y,o=t.z,l=t.w,c=2*(a*n-o*i),h=2*(o*e-s*n),u=2*(s*i-a*e);return this.x=e+l*c+a*u-o*h,this.y=i+l*h+o*c-s*u,this.z=n+l*u+s*h-a*c,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){let e=this.x,i=this.y,n=this.z,s=t.elements;return this.x=s[0]*e+s[4]*i+s[8]*n,this.y=s[1]*e+s[5]*i+s[9]*n,this.z=s[2]*e+s[6]*i+s[10]*n,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,e){return this.x=Gt(this.x,t.x,e.x),this.y=Gt(this.y,t.y,e.y),this.z=Gt(this.z,t.z,e.z),this}clampScalar(t,e){return this.x=Gt(this.x,t,e),this.y=Gt(this.y,t,e),this.z=Gt(this.z,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Gt(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,e){let i=t.x,n=t.y,s=t.z,a=e.x,o=e.y,l=e.z;return this.x=n*l-s*o,this.y=s*a-i*l,this.z=i*o-n*a,this}projectOnVector(t){let e=t.lengthSq();if(e===0)return this.set(0,0,0);let i=t.dot(this)/e;return this.copy(t).multiplyScalar(i)}projectOnPlane(t){return Gc.copy(this).projectOnVector(t),this.sub(Gc)}reflect(t){return this.sub(Gc.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){let e=Math.sqrt(this.lengthSq()*t.lengthSq());if(e===0)return Math.PI/2;let i=this.dot(t)/e;return Math.acos(Gt(i,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){let e=this.x-t.x,i=this.y-t.y,n=this.z-t.z;return e*e+i*i+n*n}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,e,i){let n=Math.sin(e)*t;return this.x=n*Math.sin(i),this.y=Math.cos(e)*t,this.z=n*Math.cos(i),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,e,i){return this.x=t*Math.sin(e),this.y=i,this.z=t*Math.cos(e),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this}setFromMatrixScale(t){let e=this.setFromMatrixColumn(t,0).length(),i=this.setFromMatrixColumn(t,1).length(),n=this.setFromMatrixColumn(t,2).length();return this.x=e,this.y=i,this.z=n,this}setFromMatrixColumn(t,e){return this.fromArray(t.elements,4*e)}setFromMatrix3Column(t,e){return this.fromArray(t.elements,3*e)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let t=Math.random()*Math.PI*2,e=2*Math.random()-1,i=Math.sqrt(1-e*e);return this.x=i*Math.cos(t),this.y=e,this.z=i*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};Lu.prototype.isVector3=!0;var b=Lu,Gc=new b,ap=new pe,Du=class Du{constructor(t,e,i,n,s,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,e,i,n,s,a,o,l,c)}set(t,e,i,n,s,a,o,l,c){let h=this.elements;return h[0]=t,h[1]=n,h[2]=o,h[3]=e,h[4]=s,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],this}extractBasis(t,e,i){return t.setFromMatrix3Column(this,0),e.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(t){let e=t.elements;return this.set(e[0],e[4],e[8],e[1],e[5],e[9],e[2],e[6],e[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,s=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],u=i[7],p=i[2],d=i[5],m=i[8],f=n[0],x=n[3],g=n[6],v=n[1],_=n[4],M=n[7],T=n[2],y=n[5],E=n[8];return s[0]=a*f+o*v+l*T,s[3]=a*x+o*_+l*y,s[6]=a*g+o*M+l*E,s[1]=c*f+h*v+u*T,s[4]=c*x+h*_+u*y,s[7]=c*g+h*M+u*E,s[2]=p*f+d*v+m*T,s[5]=p*x+d*_+m*y,s[8]=p*g+d*M+m*E,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[3]*=t,e[6]*=t,e[1]*=t,e[4]*=t,e[7]*=t,e[2]*=t,e[5]*=t,e[8]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[1],n=t[2],s=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8];return e*a*h-e*o*c-i*s*h+i*o*l+n*s*c-n*a*l}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],s=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=h*a-o*c,p=o*l-h*s,d=c*s-a*l,m=e*u+i*p+n*d;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let f=1/m;return t[0]=u*f,t[1]=(n*c-h*i)*f,t[2]=(o*i-n*a)*f,t[3]=p*f,t[4]=(h*e-n*l)*f,t[5]=(n*s-o*e)*f,t[6]=d*f,t[7]=(i*l-c*e)*f,t[8]=(a*e-i*s)*f,this}transpose(){let t,e=this.elements;return t=e[1],e[1]=e[3],e[3]=t,t=e[2],e[2]=e[6],e[6]=t,t=e[5],e[5]=e[7],e[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){let e=this.elements;return t[0]=e[0],t[1]=e[3],t[2]=e[6],t[3]=e[1],t[4]=e[4],t[5]=e[7],t[6]=e[2],t[7]=e[5],t[8]=e[8],this}setUvTransform(t,e,i,n,s,a,o){let l=Math.cos(s),c=Math.sin(s);return this.set(i*l,i*c,-i*(l*a+c*o)+a+t,-n*c,n*l,-n*(-c*a+l*o)+o+e,0,0,1),this}scale(t,e){return er("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Vc.makeScale(t,e)),this}rotate(t){return er("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Vc.makeRotation(-t)),this}translate(t,e){return er("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Vc.makeTranslation(t,e)),this}makeTranslation(t,e){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,e,0,0,1),this}makeRotation(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,i,e,0,0,0,1),this}makeScale(t,e){return this.set(t,0,0,0,e,0,0,0,1),this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<9;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<9;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t}clone(){return new this.constructor().fromArray(this.elements)}};Du.prototype.isMatrix3=!0;var Ut=Du,Vc=new Ut,op=new Ut().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),lp=new Ut().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function Dg(){let r={enabled:!0,workingColorSpace:Ns,spaces:{},convert:function(n,s,a){return this.enabled!==!1&&s!==a&&s&&a&&(this.spaces[s].transfer===te&&(n.r=mn(n.r),n.g=mn(n.g),n.b=mn(n.b)),this.spaces[s].primaries!==this.spaces[a].primaries&&(n.applyMatrix3(this.spaces[s].toXYZ),n.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===te&&(n.r=Wr(n.r),n.g=Wr(n.g),n.b=Wr(n.b))),n},workingToColorSpace:function(n,s){return this.convert(n,this.workingColorSpace,s)},colorSpaceToWorking:function(n,s){return this.convert(n,s,this.workingColorSpace)},getPrimaries:function(n){return this.spaces[n].primaries},getTransfer:function(n){return n===""?Fs:this.spaces[n].transfer},getToneMappingMode:function(n){return this.spaces[n].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(n,s=this.workingColorSpace){return n.fromArray(this.spaces[s].luminanceCoefficients)},define:function(n){Object.assign(this.spaces,n)},_getMatrix:function(n,s,a){return n.copy(this.spaces[s].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(n){return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(n=this.workingColorSpace){return this.spaces[n].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(n,s){return er("ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),r.workingToColorSpace(n,s)},toWorkingColorSpace:function(n,s){return er("ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),r.colorSpaceToWorking(n,s)}},t=[.64,.33,.3,.6,.15,.06],e=[.2126,.7152,.0722],i=[.3127,.329];return r.define({[Ns]:{primaries:t,whitePoint:i,transfer:Fs,toXYZ:op,fromXYZ:lp,luminanceCoefficients:e,workingColorSpaceConfig:{unpackColorSpace:ui},outputColorSpaceConfig:{drawingBufferColorSpace:ui}},[ui]:{primaries:t,whitePoint:i,transfer:te,toXYZ:op,fromXYZ:lp,luminanceCoefficients:e,outputColorSpaceConfig:{drawingBufferColorSpace:ui}}}),r}var qt=Dg();function mn(r){return r<.04045?.0773993808*r:Math.pow(.9478672986*r+.0521327014,2.4)}function Wr(r){return r<.0031308?12.92*r:1.055*Math.pow(r,.41666)-.055}var Lr,vo=class{static getDataURL(t,e="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let i;if(t instanceof HTMLCanvasElement)i=t;else{Lr===void 0&&(Lr=Os("canvas")),Lr.width=t.width,Lr.height=t.height;let n=Lr.getContext("2d");t instanceof ImageData?n.putImageData(t,0,0):n.drawImage(t,0,0,t.width,t.height),i=Lr}return i.toDataURL(e)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){let e=Os("canvas");e.width=t.width,e.height=t.height;let i=e.getContext("2d");i.drawImage(t,0,0,t.width,t.height);let n=i.getImageData(0,0,t.width,t.height),s=n.data;for(let a=0;a<s.length;a++)s[a]=255*mn(s[a]/255);return i.putImageData(n,0,0),e}if(t.data){let e=t.data.slice(0);for(let i=0;i<e.length;i++)e instanceof Uint8Array||e instanceof Uint8ClampedArray?e[i]=Math.floor(255*mn(e[i]/255)):e[i]=mn(e[i]);return{data:e,width:t.width,height:t.height}}return At("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}},Ug=0,Yr=class{constructor(t=null){this.isSource=!0,Object.defineProperty(this,"id",{value:Ug++}),this.uuid=fn(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){let e=this.data;return typeof HTMLVideoElement<"u"&&e instanceof HTMLVideoElement?t.set(e.videoWidth,e.videoHeight,0):typeof VideoFrame<"u"&&e instanceof VideoFrame?t.set(e.displayWidth,e.displayHeight,0):e!==null?t.set(e.width,e.height,e.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.images[this.uuid]!==void 0)return t.images[this.uuid];let i={uuid:this.uuid,url:""},n=this.data;if(n!==null){let s;if(Array.isArray(n)){s=[];for(let a=0,o=n.length;a<o;a++)n[a].isDataTexture?s.push(Hc(n[a].image)):s.push(Hc(n[a]))}else s=Hc(n);i.url=s}return e||(t.images[this.uuid]=i),i}};function Hc(r){return typeof HTMLImageElement<"u"&&r instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&r instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&r instanceof ImageBitmap?vo.getDataURL(r):r.data?{data:Array.from(r.data),width:r.width,height:r.height,type:r.data.constructor.name}:(At("Texture: Unable to serialize Texture."),{})}var Ng=0,Wc=new b,Ge=class r extends Zi{constructor(t=r.DEFAULT_IMAGE,e=r.DEFAULT_MAPPING,i=1001,n=1001,s=1006,a=1008,o=1023,l=1009,c=r.DEFAULT_ANISOTROPY,h=""){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:Ng++}),this.uuid=fn(),this.name="",this.source=new Yr(t),this.mipmaps=[],this.mapping=e,this.channel=0,this.wrapS=i,this.wrapT=n,this.magFilter=s,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new nt(0,0),this.repeat=new nt(1,1),this.center=new nt(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ut,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0,this.normalized=!1}get width(){return this.source.getSize(Wc).x}get height(){return this.source.getSize(Wc).y}get depth(){return this.source.getSize(Wc).z}get image(){return this.source.data}set image(t){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.normalized=t.normalized,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(let e in t){let i=t[e];if(i===void 0){At(`Texture.setValues(): parameter '${e}' has value of undefined.`);continue}let n=this[e];n!==void 0?n&&i&&n.isVector2&&i.isVector2||n&&i&&n.isVector3&&i.isVector3||n&&i&&n.isMatrix3&&i.isMatrix3?n.copy(i):this[e]=i:At(`Texture.setValues(): property '${e}' does not exist.`)}}toJSON(t){let e=t===void 0||typeof t=="string";if(!e&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),e||(t.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==Vh)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case Xr:t.x=t.x-Math.floor(t.x);break;case Nn:t.x=t.x<0?0:1;break;case Fn:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x)}if(t.y<0||t.y>1)switch(this.wrapT){case Xr:t.y=t.y-Math.floor(t.y);break;case Nn:t.y=t.y<0?0:1;break;case Fn:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y)}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}};Ge.DEFAULT_IMAGE=null,Ge.DEFAULT_MAPPING=Vh,Ge.DEFAULT_ANISOTROPY=1;var Uu=class Uu{constructor(t=0,e=0,i=0,n=1){this.x=t,this.y=e,this.z=i,this.w=n}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,e,i,n){return this.x=t,this.y=e,this.z=i,this.w=n,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,e){switch(t){case 0:this.x=e;break;case 1:this.y=e;break;case 2:this.z=e;break;case 3:this.w=e;break;default:throw new Error("THREE.Vector4: index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,e){return this.x=t.x+e.x,this.y=t.y+e.y,this.z=t.z+e.z,this.w=t.w+e.w,this}addScaledVector(t,e){return this.x+=t.x*e,this.y+=t.y*e,this.z+=t.z*e,this.w+=t.w*e,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,e){return this.x=t.x-e.x,this.y=t.y-e.y,this.z=t.z-e.z,this.w=t.w-e.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){let e=this.x,i=this.y,n=this.z,s=this.w,a=t.elements;return this.x=a[0]*e+a[4]*i+a[8]*n+a[12]*s,this.y=a[1]*e+a[5]*i+a[9]*n+a[13]*s,this.z=a[2]*e+a[6]*i+a[10]*n+a[14]*s,this.w=a[3]*e+a[7]*i+a[11]*n+a[15]*s,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);let e=Math.sqrt(1-t.w*t.w);return e<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/e,this.y=t.y/e,this.z=t.z/e),this}setAxisAngleFromRotationMatrix(t){let e,i,n,s,l=t.elements,c=l[0],h=l[4],u=l[8],p=l[1],d=l[5],m=l[9],f=l[2],x=l[6],g=l[10];if(Math.abs(h-p)<.01&&Math.abs(u-f)<.01&&Math.abs(m-x)<.01){if(Math.abs(h+p)<.1&&Math.abs(u+f)<.1&&Math.abs(m+x)<.1&&Math.abs(c+d+g-3)<.1)return this.set(1,0,0,0),this;e=Math.PI;let _=(c+1)/2,M=(d+1)/2,T=(g+1)/2,y=(h+p)/4,E=(u+f)/4,D=(m+x)/4;return _>M&&_>T?_<.01?(i=0,n=.707106781,s=.707106781):(i=Math.sqrt(_),n=y/i,s=E/i):M>T?M<.01?(i=.707106781,n=0,s=.707106781):(n=Math.sqrt(M),i=y/n,s=D/n):T<.01?(i=.707106781,n=.707106781,s=0):(s=Math.sqrt(T),i=E/s,n=D/s),this.set(i,n,s,e),this}let v=Math.sqrt((x-m)*(x-m)+(u-f)*(u-f)+(p-h)*(p-h));return Math.abs(v)<.001&&(v=1),this.x=(x-m)/v,this.y=(u-f)/v,this.z=(p-h)/v,this.w=Math.acos((c+d+g-1)/2),this}setFromMatrixPosition(t){let e=t.elements;return this.x=e[12],this.y=e[13],this.z=e[14],this.w=e[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,e){return this.x=Gt(this.x,t.x,e.x),this.y=Gt(this.y,t.y,e.y),this.z=Gt(this.z,t.z,e.z),this.w=Gt(this.w,t.w,e.w),this}clampScalar(t,e){return this.x=Gt(this.x,t,e),this.y=Gt(this.y,t,e),this.z=Gt(this.z,t,e),this.w=Gt(this.w,t,e),this}clampLength(t,e){let i=this.length();return this.divideScalar(i||1).multiplyScalar(Gt(i,t,e))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,e){return this.x+=(t.x-this.x)*e,this.y+=(t.y-this.y)*e,this.z+=(t.z-this.z)*e,this.w+=(t.w-this.w)*e,this}lerpVectors(t,e,i){return this.x=t.x+(e.x-t.x)*i,this.y=t.y+(e.y-t.y)*i,this.z=t.z+(e.z-t.z)*i,this.w=t.w+(e.w-t.w)*i,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,e=0){return this.x=t[e],this.y=t[e+1],this.z=t[e+2],this.w=t[e+3],this}toArray(t=[],e=0){return t[e]=this.x,t[e+1]=this.y,t[e+2]=this.z,t[e+3]=this.w,t}fromBufferAttribute(t,e){return this.x=t.getX(e),this.y=t.getY(e),this.z=t.getZ(e),this.w=t.getW(e),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Uu.prototype.isVector4=!0;var re=Uu,xo=class extends Zi{constructor(t=1,e=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Ne,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=t,this.height=e,this.depth=i.depth,this.scissor=new re(0,0,t,e),this.scissorTest=!1,this.viewport=new re(0,0,t,e),this.textures=[];let n={width:t,height:e,depth:i.depth},s=new Ge(n),a=i.count;for(let o=0;o<a;o++)this.textures[o]=s.clone(),this.textures[o].isRenderTargetTexture=!0,this.textures[o].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(t={}){let e={minFilter:Ne,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(e.mapping=t.mapping),t.wrapS!==void 0&&(e.wrapS=t.wrapS),t.wrapT!==void 0&&(e.wrapT=t.wrapT),t.wrapR!==void 0&&(e.wrapR=t.wrapR),t.magFilter!==void 0&&(e.magFilter=t.magFilter),t.minFilter!==void 0&&(e.minFilter=t.minFilter),t.format!==void 0&&(e.format=t.format),t.type!==void 0&&(e.type=t.type),t.anisotropy!==void 0&&(e.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(e.colorSpace=t.colorSpace),t.flipY!==void 0&&(e.flipY=t.flipY),t.generateMipmaps!==void 0&&(e.generateMipmaps=t.generateMipmaps),t.internalFormat!==void 0&&(e.internalFormat=t.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(e)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),t!==null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,e,i=1){if(this.width!==t||this.height!==e||this.depth!==i){this.width=t,this.height=e,this.depth=i;for(let n=0,s=this.textures.length;n<s;n++)this.textures[n].image.width=t,this.textures[n].image.height=e,this.textures[n].image.depth=i,this.textures[n].isData3DTexture!==!0&&(this.textures[n].isArrayTexture=this.textures[n].image.depth>1);this.dispose()}this.viewport.set(0,0,t,e),this.scissor.set(0,0,t,e)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let e=0,i=t.textures.length;e<i;e++){this.textures[e]=t.textures[e].clone(),this.textures[e].isRenderTargetTexture=!0,this.textures[e].renderTarget=this;let n=Object.assign({},t.textures[e].image);this.textures[e].source=new Yr(n)}return this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,t.depthTexture!==null&&(this.depthTexture=t.depthTexture.clone()),this.samples=t.samples,this.multiview=t.multiview,this.useArrayDepthTexture=t.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},pi=class extends xo{constructor(t=1,e=1,i={}){super(t,e,i),this.isWebGLRenderTarget=!0}},zs=class extends Ge{constructor(t=null,e=1,i=1,n=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=_i,this.minFilter=_i,this.wrapR=Nn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}};var _o=class extends Ge{constructor(t=null,e=1,i=1,n=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:e,height:i,depth:n},this.magFilter=_i,this.minFilter=_i,this.wrapR=Nn,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var al=class al{constructor(t,e,i,n,s,a,o,l,c,h,u,p,d,m,f,x){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,e,i,n,s,a,o,l,c,h,u,p,d,m,f,x)}set(t,e,i,n,s,a,o,l,c,h,u,p,d,m,f,x){let g=this.elements;return g[0]=t,g[4]=e,g[8]=i,g[12]=n,g[1]=s,g[5]=a,g[9]=o,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=p,g[3]=d,g[7]=m,g[11]=f,g[15]=x,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new al().fromArray(this.elements)}copy(t){let e=this.elements,i=t.elements;return e[0]=i[0],e[1]=i[1],e[2]=i[2],e[3]=i[3],e[4]=i[4],e[5]=i[5],e[6]=i[6],e[7]=i[7],e[8]=i[8],e[9]=i[9],e[10]=i[10],e[11]=i[11],e[12]=i[12],e[13]=i[13],e[14]=i[14],e[15]=i[15],this}copyPosition(t){let e=this.elements,i=t.elements;return e[12]=i[12],e[13]=i[13],e[14]=i[14],this}setFromMatrix3(t){let e=t.elements;return this.set(e[0],e[3],e[6],0,e[1],e[4],e[7],0,e[2],e[5],e[8],0,0,0,0,1),this}extractBasis(t,e,i){return this.determinantAffine()===0?(t.set(1,0,0),e.set(0,1,0),i.set(0,0,1),this):(t.setFromMatrixColumn(this,0),e.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(t,e,i){return this.set(t.x,e.x,i.x,0,t.y,e.y,i.y,0,t.z,e.z,i.z,0,0,0,0,1),this}extractRotation(t){if(t.determinantAffine()===0)return this.identity();let e=this.elements,i=t.elements,n=1/Dr.setFromMatrixColumn(t,0).length(),s=1/Dr.setFromMatrixColumn(t,1).length(),a=1/Dr.setFromMatrixColumn(t,2).length();return e[0]=i[0]*n,e[1]=i[1]*n,e[2]=i[2]*n,e[3]=0,e[4]=i[4]*s,e[5]=i[5]*s,e[6]=i[6]*s,e[7]=0,e[8]=i[8]*a,e[9]=i[9]*a,e[10]=i[10]*a,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromEuler(t){let e=this.elements,i=t.x,n=t.y,s=t.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(n),c=Math.sin(n),h=Math.cos(s),u=Math.sin(s);if(t.order==="XYZ"){let p=a*h,d=a*u,m=o*h,f=o*u;e[0]=l*h,e[4]=-l*u,e[8]=c,e[1]=d+m*c,e[5]=p-f*c,e[9]=-o*l,e[2]=f-p*c,e[6]=m+d*c,e[10]=a*l}else if(t.order==="YXZ"){let p=l*h,d=l*u,m=c*h,f=c*u;e[0]=p+f*o,e[4]=m*o-d,e[8]=a*c,e[1]=a*u,e[5]=a*h,e[9]=-o,e[2]=d*o-m,e[6]=f+p*o,e[10]=a*l}else if(t.order==="ZXY"){let p=l*h,d=l*u,m=c*h,f=c*u;e[0]=p-f*o,e[4]=-a*u,e[8]=m+d*o,e[1]=d+m*o,e[5]=a*h,e[9]=f-p*o,e[2]=-a*c,e[6]=o,e[10]=a*l}else if(t.order==="ZYX"){let p=a*h,d=a*u,m=o*h,f=o*u;e[0]=l*h,e[4]=m*c-d,e[8]=p*c+f,e[1]=l*u,e[5]=f*c+p,e[9]=d*c-m,e[2]=-c,e[6]=o*l,e[10]=a*l}else if(t.order==="YZX"){let p=a*l,d=a*c,m=o*l,f=o*c;e[0]=l*h,e[4]=f-p*u,e[8]=m*u+d,e[1]=u,e[5]=a*h,e[9]=-o*h,e[2]=-c*h,e[6]=d*u+m,e[10]=p-f*u}else if(t.order==="XZY"){let p=a*l,d=a*c,m=o*l,f=o*c;e[0]=l*h,e[4]=-u,e[8]=c*h,e[1]=p*u+f,e[5]=a*h,e[9]=d*u-m,e[2]=m*u-d,e[6]=o*h,e[10]=f*u+p}return e[3]=0,e[7]=0,e[11]=0,e[12]=0,e[13]=0,e[14]=0,e[15]=1,this}makeRotationFromQuaternion(t){return this.compose(Fg,t,Og)}lookAt(t,e,i){let n=this.elements;return ci.subVectors(t,e),ci.lengthSq()===0&&(ci.z=1),ci.normalize(),En.crossVectors(i,ci),En.lengthSq()===0&&(Math.abs(i.z)===1?ci.x+=1e-4:ci.z+=1e-4,ci.normalize(),En.crossVectors(i,ci)),En.normalize(),za.crossVectors(ci,En),n[0]=En.x,n[4]=za.x,n[8]=ci.x,n[1]=En.y,n[5]=za.y,n[9]=ci.y,n[2]=En.z,n[6]=za.z,n[10]=ci.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,e){let i=t.elements,n=e.elements,s=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],u=i[5],p=i[9],d=i[13],m=i[2],f=i[6],x=i[10],g=i[14],v=i[3],_=i[7],M=i[11],T=i[15],y=n[0],E=n[4],D=n[8],L=n[12],I=n[1],B=n[5],O=n[9],j=n[13],H=n[2],z=n[6],W=n[10],X=n[14],$=n[3],ht=n[7],wt=n[11],vt=n[15];return s[0]=a*y+o*I+l*H+c*$,s[4]=a*E+o*B+l*z+c*ht,s[8]=a*D+o*O+l*W+c*wt,s[12]=a*L+o*j+l*X+c*vt,s[1]=h*y+u*I+p*H+d*$,s[5]=h*E+u*B+p*z+d*ht,s[9]=h*D+u*O+p*W+d*wt,s[13]=h*L+u*j+p*X+d*vt,s[2]=m*y+f*I+x*H+g*$,s[6]=m*E+f*B+x*z+g*ht,s[10]=m*D+f*O+x*W+g*wt,s[14]=m*L+f*j+x*X+g*vt,s[3]=v*y+_*I+M*H+T*$,s[7]=v*E+_*B+M*z+T*ht,s[11]=v*D+_*O+M*W+T*wt,s[15]=v*L+_*j+M*X+T*vt,this}multiplyScalar(t){let e=this.elements;return e[0]*=t,e[4]*=t,e[8]*=t,e[12]*=t,e[1]*=t,e[5]*=t,e[9]*=t,e[13]*=t,e[2]*=t,e[6]*=t,e[10]*=t,e[14]*=t,e[3]*=t,e[7]*=t,e[11]*=t,e[15]*=t,this}determinant(){let t=this.elements,e=t[0],i=t[4],n=t[8],s=t[12],a=t[1],o=t[5],l=t[9],c=t[13],h=t[2],u=t[6],p=t[10],d=t[14],m=t[3],f=t[7],x=t[11],g=t[15],v=l*d-c*p,_=o*d-c*u,M=o*p-l*u,T=a*d-c*h,y=a*p-l*h,E=a*u-o*h;return e*(f*v-x*_+g*M)-i*(m*v-x*T+g*y)+n*(m*_-f*T+g*E)-s*(m*M-f*y+x*E)}determinantAffine(){let t=this.elements,e=t[0],i=t[4],n=t[8],s=t[1],a=t[5],o=t[9],l=t[2],c=t[6],h=t[10];return e*(a*h-o*c)-i*(s*h-o*l)+n*(s*c-a*l)}transpose(){let t=this.elements,e;return e=t[1],t[1]=t[4],t[4]=e,e=t[2],t[2]=t[8],t[8]=e,e=t[6],t[6]=t[9],t[9]=e,e=t[3],t[3]=t[12],t[12]=e,e=t[7],t[7]=t[13],t[13]=e,e=t[11],t[11]=t[14],t[14]=e,this}setPosition(t,e,i){let n=this.elements;return t.isVector3?(n[12]=t.x,n[13]=t.y,n[14]=t.z):(n[12]=t,n[13]=e,n[14]=i),this}invert(){let t=this.elements,e=t[0],i=t[1],n=t[2],s=t[3],a=t[4],o=t[5],l=t[6],c=t[7],h=t[8],u=t[9],p=t[10],d=t[11],m=t[12],f=t[13],x=t[14],g=t[15],v=e*o-i*a,_=e*l-n*a,M=e*c-s*a,T=i*l-n*o,y=i*c-s*o,E=n*c-s*l,D=h*f-u*m,L=h*x-p*m,I=h*g-d*m,B=u*x-p*f,O=u*g-d*f,j=p*g-d*x,H=v*j-_*O+M*B+T*I-y*L+E*D;if(H===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let z=1/H;return t[0]=(o*j-l*O+c*B)*z,t[1]=(n*O-i*j-s*B)*z,t[2]=(f*E-x*y+g*T)*z,t[3]=(p*y-u*E-d*T)*z,t[4]=(l*I-a*j-c*L)*z,t[5]=(e*j-n*I+s*L)*z,t[6]=(x*M-m*E-g*_)*z,t[7]=(h*E-p*M+d*_)*z,t[8]=(a*O-o*I+c*D)*z,t[9]=(i*I-e*O-s*D)*z,t[10]=(m*y-f*M+g*v)*z,t[11]=(u*M-h*y-d*v)*z,t[12]=(o*L-a*B-l*D)*z,t[13]=(e*B-i*L+n*D)*z,t[14]=(f*_-m*T-x*v)*z,t[15]=(h*T-u*_+p*v)*z,this}scale(t){let e=this.elements,i=t.x,n=t.y,s=t.z;return e[0]*=i,e[4]*=n,e[8]*=s,e[1]*=i,e[5]*=n,e[9]*=s,e[2]*=i,e[6]*=n,e[10]*=s,e[3]*=i,e[7]*=n,e[11]*=s,this}getMaxScaleOnAxis(){let t=this.elements,e=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],i=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],n=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(e,i,n))}makeTranslation(t,e,i){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,e,0,0,1,i,0,0,0,1),this}makeRotationX(t){let e=Math.cos(t),i=Math.sin(t);return this.set(1,0,0,0,0,e,-i,0,0,i,e,0,0,0,0,1),this}makeRotationY(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,0,i,0,0,1,0,0,-i,0,e,0,0,0,0,1),this}makeRotationZ(t){let e=Math.cos(t),i=Math.sin(t);return this.set(e,-i,0,0,i,e,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,e){let i=Math.cos(e),n=Math.sin(e),s=1-i,a=t.x,o=t.y,l=t.z,c=s*a,h=s*o;return this.set(c*a+i,c*o-n*l,c*l+n*o,0,c*o+n*l,h*o+i,h*l-n*a,0,c*l-n*o,h*l+n*a,s*l*l+i,0,0,0,0,1),this}makeScale(t,e,i){return this.set(t,0,0,0,0,e,0,0,0,0,i,0,0,0,0,1),this}makeShear(t,e,i,n,s,a){return this.set(1,i,s,0,t,1,a,0,e,n,1,0,0,0,0,1),this}compose(t,e,i){let n=this.elements,s=e._x,a=e._y,o=e._z,l=e._w,c=s+s,h=a+a,u=o+o,p=s*c,d=s*h,m=s*u,f=a*h,x=a*u,g=o*u,v=l*c,_=l*h,M=l*u,T=i.x,y=i.y,E=i.z;return n[0]=(1-(f+g))*T,n[1]=(d+M)*T,n[2]=(m-_)*T,n[3]=0,n[4]=(d-M)*y,n[5]=(1-(p+g))*y,n[6]=(x+v)*y,n[7]=0,n[8]=(m+_)*E,n[9]=(x-v)*E,n[10]=(1-(p+f))*E,n[11]=0,n[12]=t.x,n[13]=t.y,n[14]=t.z,n[15]=1,this}decompose(t,e,i){let n=this.elements;t.x=n[12],t.y=n[13],t.z=n[14];let s=this.determinantAffine();if(s===0)return i.set(1,1,1),e.identity(),this;let a=Dr.set(n[0],n[1],n[2]).length(),o=Dr.set(n[4],n[5],n[6]).length(),l=Dr.set(n[8],n[9],n[10]).length();s<0&&(a=-a),Ri.copy(this);let c=1/a,h=1/o,u=1/l;return Ri.elements[0]*=c,Ri.elements[1]*=c,Ri.elements[2]*=c,Ri.elements[4]*=h,Ri.elements[5]*=h,Ri.elements[6]*=h,Ri.elements[8]*=u,Ri.elements[9]*=u,Ri.elements[10]*=u,e.setFromRotationMatrix(Ri),i.x=a,i.y=o,i.z=l,this}makePerspective(t,e,i,n,s,a,o=2e3,l=!1){let c=this.elements,h=2*s/(e-t),u=2*s/(i-n),p=(e+t)/(e-t),d=(i+n)/(i-n),m,f;if(l)m=s/(a-s),f=a*s/(a-s);else if(o===gn)m=-(a+s)/(a-s),f=-2*a*s/(a-s);else{if(o!==jr)throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);m=-a/(a-s),f=-a*s/(a-s)}return c[0]=h,c[4]=0,c[8]=p,c[12]=0,c[1]=0,c[5]=u,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=m,c[14]=f,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(t,e,i,n,s,a,o=2e3,l=!1){let c=this.elements,h=2/(e-t),u=2/(i-n),p=-(e+t)/(e-t),d=-(i+n)/(i-n),m,f;if(l)m=1/(a-s),f=a/(a-s);else if(o===gn)m=-2/(a-s),f=-(a+s)/(a-s);else{if(o!==jr)throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);m=-1/(a-s),f=-s/(a-s)}return c[0]=h,c[4]=0,c[8]=0,c[12]=p,c[1]=0,c[5]=u,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=m,c[14]=f,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(t){let e=this.elements,i=t.elements;for(let n=0;n<16;n++)if(e[n]!==i[n])return!1;return!0}fromArray(t,e=0){for(let i=0;i<16;i++)this.elements[i]=t[i+e];return this}toArray(t=[],e=0){let i=this.elements;return t[e]=i[0],t[e+1]=i[1],t[e+2]=i[2],t[e+3]=i[3],t[e+4]=i[4],t[e+5]=i[5],t[e+6]=i[6],t[e+7]=i[7],t[e+8]=i[8],t[e+9]=i[9],t[e+10]=i[10],t[e+11]=i[11],t[e+12]=i[12],t[e+13]=i[13],t[e+14]=i[14],t[e+15]=i[15],t}};al.prototype.isMatrix4=!0;var Lt=al,Dr=new b,Ri=new Lt,Fg=new b(0,0,0),Og=new b(1,1,1),En=new b,za=new b,ci=new b,cp=new Lt,hp=new pe,Ki=class r{constructor(t=0,e=0,i=0,n=r.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=e,this._z=i,this._order=n}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,e,i,n=this._order){return this._x=t,this._y=e,this._z=i,this._order=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,e=this._order,i=!0){let n=t.elements,s=n[0],a=n[4],o=n[8],l=n[1],c=n[5],h=n[9],u=n[2],p=n[6],d=n[10];switch(e){case"XYZ":this._y=Math.asin(Gt(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-a,s)):(this._x=Math.atan2(p,c),this._z=0);break;case"YXZ":this._x=Math.asin(-Gt(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,s),this._z=0);break;case"ZXY":this._x=Math.asin(Gt(p,-1,1)),Math.abs(p)<.9999999?(this._y=Math.atan2(-u,d),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,s));break;case"ZYX":this._y=Math.asin(-Gt(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(p,d),this._z=Math.atan2(l,s)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(Gt(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,s)):(this._x=0,this._y=Math.atan2(o,d));break;case"XZY":this._z=Math.asin(-Gt(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(p,c),this._y=Math.atan2(o,s)):(this._x=Math.atan2(-h,d),this._y=0);break;default:At("Euler: .setFromRotationMatrix() encountered an unknown order: "+e)}return this._order=e,i===!0&&this._onChangeCallback(),this}setFromQuaternion(t,e,i){return cp.makeRotationFromQuaternion(t),this.setFromRotationMatrix(cp,e,i)}setFromVector3(t,e=this._order){return this.set(t.x,t.y,t.z,e)}reorder(t){return hp.setFromEuler(this),this.setFromQuaternion(hp,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],e=0){return t[e]=this._x,t[e+1]=this._y,t[e+2]=this._z,t[e+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Ki.DEFAULT_ORDER="XYZ";var ks=class{constructor(){this.mask=1}set(t){this.mask=1<<t>>>0}enable(t){this.mask|=1<<t}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t}disable(t){this.mask&=~(1<<t)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return!!(this.mask&1<<t)}},Bg=0,up=new b,Ur=new pe,on=new Lt,ka=new b,ws=new b,zg=new b,kg=new pe,dp=new b(1,0,0),pp=new b(0,1,0),fp=new b(0,0,1),mp={type:"added"},Gg={type:"removed"},Nr={type:"childadded",child:null},Xc={type:"childremoved",child:null},je=class r extends Zi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Bg++}),this.uuid=fn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=r.DEFAULT_UP.clone();let t=new b,e=new Ki,i=new pe,n=new b(1,1,1);e._onChange(function(){i.setFromEuler(e,!1)}),i._onChange(function(){e.setFromQuaternion(i,void 0,!1)}),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:e},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:n},modelViewMatrix:{value:new Lt},normalMatrix:{value:new Ut}}),this.matrix=new Lt,this.matrixWorld=new Lt,this.matrixAutoUpdate=r.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=r.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new ks,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,e){this.quaternion.setFromAxisAngle(t,e)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,e){return Ur.setFromAxisAngle(t,e),this.quaternion.multiply(Ur),this}rotateOnWorldAxis(t,e){return Ur.setFromAxisAngle(t,e),this.quaternion.premultiply(Ur),this}rotateX(t){return this.rotateOnAxis(dp,t)}rotateY(t){return this.rotateOnAxis(pp,t)}rotateZ(t){return this.rotateOnAxis(fp,t)}translateOnAxis(t,e){return up.copy(t).applyQuaternion(this.quaternion),this.position.add(up.multiplyScalar(e)),this}translateX(t){return this.translateOnAxis(dp,t)}translateY(t){return this.translateOnAxis(pp,t)}translateZ(t){return this.translateOnAxis(fp,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(on.copy(this.matrixWorld).invert())}lookAt(t,e,i){t.isVector3?ka.copy(t):ka.set(t,e,i);let n=this.parent;this.updateWorldMatrix(!0,!1),ws.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?on.lookAt(ws,ka,this.up):on.lookAt(ka,ws,this.up),this.quaternion.setFromRotationMatrix(on),n&&(on.extractRotation(n.matrixWorld),Ur.setFromRotationMatrix(on),this.quaternion.premultiply(Ur.invert()))}add(t){if(arguments.length>1){for(let e=0;e<arguments.length;e++)this.add(arguments[e]);return this}return t===this?(Et("Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(mp),Nr.child=t,this.dispatchEvent(Nr),Nr.child=null):Et("Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let e=this.children.indexOf(t);return e!==-1&&(t.parent=null,this.children.splice(e,1),t.dispatchEvent(Gg),Xc.child=t,this.dispatchEvent(Xc),Xc.child=null),this}removeFromParent(){let t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),on.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),on.multiply(t.parent.matrixWorld)),t.applyMatrix4(on),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(mp),Nr.child=t,this.dispatchEvent(Nr),Nr.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,e){if(this[t]===e)return this;for(let i=0,n=this.children.length;i<n;i++){let s=this.children[i].getObjectByProperty(t,e);if(s!==void 0)return s}}getObjectsByProperty(t,e,i=[]){this[t]===e&&i.push(this);let n=this.children;for(let s=0,a=n.length;s<a;s++)n[s].getObjectsByProperty(t,e,i);return i}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ws,t,zg),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(ws,kg,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);let e=this.matrixWorld.elements;return t.set(e[8],e[9],e[10]).normalize()}raycast(){}traverse(t){t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].traverseVisible(t)}traverseAncestors(t){let e=this.parent;e!==null&&(t(e),e.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let t=this.pivot;if(t!==null){let e=t.x,i=t.y,n=t.z,s=this.matrix.elements;s[12]+=e-s[0]*e-s[4]*i-s[8]*n,s[13]+=i-s[1]*e-s[5]*i-s[9]*n,s[14]+=n-s[2]*e-s[6]*i-s[10]*n}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);let e=this.children;for(let i=0,n=e.length;i<n;i++)e[i].updateMatrixWorld(t)}updateWorldMatrix(t,e,i=!1){let n=this.parent;if(t===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),e===!0){let s=this.children;for(let a=0,o=s.length;a<o;a++)s[a].updateWorldMatrix(!1,!0,i)}}toJSON(t){let e=t===void 0||typeof t=="string",i={};e&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let n={};function s(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(t)),l.uuid}if(n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.castShadow===!0&&(n.castShadow=!0),this.receiveShadow===!0&&(n.receiveShadow=!0),this.visible===!1&&(n.visible=!1),this.frustumCulled===!1&&(n.frustumCulled=!1),this.renderOrder!==0&&(n.renderOrder=this.renderOrder),this.static!==!1&&(n.static=this.static),Object.keys(this.userData).length>0&&(n.userData=this.userData),n.layers=this.layers.mask,n.matrix=this.matrix.toArray(),n.up=this.up.toArray(),this.pivot!==null&&(n.pivot=this.pivot.toArray()),this.matrixAutoUpdate===!1&&(n.matrixAutoUpdate=!1),this.morphTargetDictionary!==void 0&&(n.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(n.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(n.type="InstancedMesh",n.count=this.count,n.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(n.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(n.type="BatchedMesh",n.perObjectFrustumCulled=this.perObjectFrustumCulled,n.sortObjects=this.sortObjects,n.drawRanges=this._drawRanges,n.reservedRanges=this._reservedRanges,n.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),n.instanceInfo=this._instanceInfo.map(o=>({...o})),n.availableInstanceIds=this._availableInstanceIds.slice(),n.availableGeometryIds=this._availableGeometryIds.slice(),n.nextIndexStart=this._nextIndexStart,n.nextVertexStart=this._nextVertexStart,n.geometryCount=this._geometryCount,n.maxInstanceCount=this._maxInstanceCount,n.maxVertexCount=this._maxVertexCount,n.maxIndexCount=this._maxIndexCount,n.geometryInitialized=this._geometryInitialized,n.matricesTexture=this._matricesTexture.toJSON(t),n.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(n.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(n.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(n.boundingBox=this.boundingBox.toJSON())),this.isScene)this.background&&(this.background.isColor?n.background=this.background.toJSON():this.background.isTexture&&(n.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(n.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){n.geometry=s(t.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];s(t.shapes,u)}else s(t.shapes,l)}}if(this.isSkinnedMesh&&(n.bindMode=this.bindMode,n.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(t.skeletons,this.skeleton),n.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(s(t.materials,this.material[l]));n.material=o}else n.material=s(t.materials,this.material);if(this.children.length>0){n.children=[];for(let o=0;o<this.children.length;o++)n.children.push(this.children[o].toJSON(t).object)}if(this.animations.length>0){n.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];n.animations.push(s(t.animations,l))}}if(e){let o=a(t.geometries),l=a(t.materials),c=a(t.textures),h=a(t.images),u=a(t.shapes),p=a(t.skeletons),d=a(t.animations),m=a(t.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),p.length>0&&(i.skeletons=p),d.length>0&&(i.animations=d),m.length>0&&(i.nodes=m)}return i.object=n,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(t){return new this.constructor().copy(this,t)}copy(t,e=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.pivot=t.pivot!==null?t.pivot.clone():null,this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.static=t.static,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),e===!0)for(let i=0;i<t.children.length;i++){let n=t.children[i];this.add(n.clone())}return this}};je.DEFAULT_UP=new b(0,1,0),je.DEFAULT_MATRIX_AUTO_UPDATE=!0,je.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var pn=class extends je{constructor(){super(),this.isGroup=!0,this.type="Group"}},Vg={type:"move"},Zr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new pn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new pn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new b,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new b),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new pn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new b,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new b,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){let e=this._hand;if(e)for(let i of t.hand.values())this._getHandJoint(e,i)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,e,i){let n=null,s=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(t&&e.session.visibilityState!=="visible-blurred"){if(c&&t.hand){a=!0;for(let f of t.hand.values()){let x=e.getJointPose(f,i),g=this._getHandJoint(c,f);x!==null&&(g.matrix.fromArray(x.transform.matrix),g.matrix.decompose(g.position,g.rotation,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=x.radius),g.visible=x!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],p=h.position.distanceTo(u.position),d=.02,m=.005;c.inputState.pinching&&p>d+m?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!c.inputState.pinching&&p<=d-m&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else l!==null&&t.gripSpace&&(s=e.getPose(t.gripSpace,i),s!==null&&(l.matrix.fromArray(s.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,s.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(s.linearVelocity)):l.hasLinearVelocity=!1,s.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(s.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:t,target:this})));o!==null&&(n=e.getPose(t.targetRaySpace,i),n===null&&s!==null&&(n=s),n!==null&&(o.matrix.fromArray(n.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,n.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(n.linearVelocity)):o.hasLinearVelocity=!1,n.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(n.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Vg)))}return o!==null&&(o.visible=n!==null),l!==null&&(l.visible=s!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(t,e){if(t.joints[e.jointName]===void 0){let i=new pn;i.matrixAutoUpdate=!1,i.visible=!1,t.joints[e.jointName]=i,t.add(i)}return t.joints[e.jointName]}},yf={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Cn={h:0,s:0,l:0},Ga={h:0,s:0,l:0};function jc(r,t,e){return e<0&&(e+=1),e>1&&(e-=1),e<1/6?r+6*(t-r)*e:e<.5?t:e<2/3?r+6*(t-r)*(2/3-e):r}var Ot=class{constructor(t,e,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,e,i)}set(t,e,i){if(e===void 0&&i===void 0){let n=t;n&&n.isColor?this.copy(n):typeof n=="number"?this.setHex(n):typeof n=="string"&&this.setStyle(n)}else this.setRGB(t,e,i);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,e=ui){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(255&t)/255,qt.colorSpaceToWorking(this,e),this}setRGB(t,e,i,n=qt.workingColorSpace){return this.r=t,this.g=e,this.b=i,qt.colorSpaceToWorking(this,n),this}setHSL(t,e,i,n=qt.workingColorSpace){if(t=Lg(t,1),e=Gt(e,0,1),i=Gt(i,0,1),e===0)this.r=this.g=this.b=i;else{let s=i<=.5?i*(1+e):i+e-i*e,a=2*i-s;this.r=jc(a,s,t+1/3),this.g=jc(a,s,t),this.b=jc(a,s,t-1/3)}return qt.colorSpaceToWorking(this,n),this}setStyle(t,e=ui){function i(s){s!==void 0&&parseFloat(s)<1&&At("Color: Alpha component of "+t+" will be ignored.")}let n;if(n=/^(\w+)\(([^\)]*)\)/.exec(t)){let s,a=n[1],o=n[2];switch(a){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return i(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,e);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return i(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,e);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return i(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,e);break;default:At("Color: Unknown color model "+t)}}else if(n=/^\#([A-Fa-f\d]+)$/.exec(t)){let s=n[1],a=s.length;if(a===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,e);if(a===6)return this.setHex(parseInt(s,16),e);At("Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,e);return this}setColorName(t,e=ui){let i=yf[t.toLowerCase()];return i!==void 0?this.setHex(i,e):At("Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=mn(t.r),this.g=mn(t.g),this.b=mn(t.b),this}copyLinearToSRGB(t){return this.r=Wr(t.r),this.g=Wr(t.g),this.b=Wr(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=ui){return qt.workingToColorSpace(Xe.copy(this),t),65536*Math.round(Gt(255*Xe.r,0,255))+256*Math.round(Gt(255*Xe.g,0,255))+Math.round(Gt(255*Xe.b,0,255))}getHexString(t=ui){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,e=qt.workingColorSpace){qt.workingToColorSpace(Xe.copy(this),e);let i=Xe.r,n=Xe.g,s=Xe.b,a=Math.max(i,n,s),o=Math.min(i,n,s),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case i:l=(n-s)/u+(n<s?6:0);break;case n:l=(s-i)/u+2;break;case s:l=(i-n)/u+4}l/=6}return t.h=l,t.s=c,t.l=h,t}getRGB(t,e=qt.workingColorSpace){return qt.workingToColorSpace(Xe.copy(this),e),t.r=Xe.r,t.g=Xe.g,t.b=Xe.b,t}getStyle(t=ui){qt.workingToColorSpace(Xe.copy(this),t);let e=Xe.r,i=Xe.g,n=Xe.b;return t!==ui?`color(${t} ${e.toFixed(3)} ${i.toFixed(3)} ${n.toFixed(3)})`:`rgb(${Math.round(255*e)},${Math.round(255*i)},${Math.round(255*n)})`}offsetHSL(t,e,i){return this.getHSL(Cn),this.setHSL(Cn.h+t,Cn.s+e,Cn.l+i)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,e){return this.r=t.r+e.r,this.g=t.g+e.g,this.b=t.b+e.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,e){return this.r+=(t.r-this.r)*e,this.g+=(t.g-this.g)*e,this.b+=(t.b-this.b)*e,this}lerpColors(t,e,i){return this.r=t.r+(e.r-t.r)*i,this.g=t.g+(e.g-t.g)*i,this.b=t.b+(e.b-t.b)*i,this}lerpHSL(t,e){this.getHSL(Cn),t.getHSL(Ga);let i=kc(Cn.h,Ga.h,e),n=kc(Cn.s,Ga.s,e),s=kc(Cn.l,Ga.l,e);return this.setHSL(i,n,s),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){let e=this.r,i=this.g,n=this.b,s=t.elements;return this.r=s[0]*e+s[3]*i+s[6]*n,this.g=s[1]*e+s[4]*i+s[7]*n,this.b=s[2]*e+s[5]*i+s[8]*n,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,e=0){return this.r=t[e],this.g=t[e+1],this.b=t[e+2],this}toArray(t=[],e=0){return t[e]=this.r,t[e+1]=this.g,t[e+2]=this.b,t}fromBufferAttribute(t,e){return this.r=t.getX(e),this.g=t.getY(e),this.b=t.getZ(e),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Xe=new Ot;Ot.NAMES=yf;var ir=class extends je{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Ki,this.environmentIntensity=1,this.environmentRotation=new Ki,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,e){return super.copy(t,e),t.background!==null&&(this.background=t.background.clone()),t.environment!==null&&(this.environment=t.environment.clone()),t.fog!==null&&(this.fog=t.fog.clone()),this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),t.overrideMaterial!==null&&(this.overrideMaterial=t.overrideMaterial.clone()),this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){let e=super.toJSON(t);return this.fog!==null&&(e.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(e.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(e.object.backgroundIntensity=this.backgroundIntensity),e.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(e.object.environmentIntensity=this.environmentIntensity),e.object.environmentRotation=this.environmentRotation.toArray(),e}},Pi=new b,ln=new b,qc=new b,cn=new b,Fr=new b,Or=new b,gp=new b,Yc=new b,Zc=new b,Kc=new b,Jc=new re,$c=new re,Qc=new re,dn=class r{constructor(t=new b,e=new b,i=new b){this.a=t,this.b=e,this.c=i}static getNormal(t,e,i,n){n.subVectors(i,e),Pi.subVectors(t,e),n.cross(Pi);let s=n.lengthSq();return s>0?n.multiplyScalar(1/Math.sqrt(s)):n.set(0,0,0)}static getBarycoord(t,e,i,n,s){Pi.subVectors(n,e),ln.subVectors(i,e),qc.subVectors(t,e);let a=Pi.dot(Pi),o=Pi.dot(ln),l=Pi.dot(qc),c=ln.dot(ln),h=ln.dot(qc),u=a*c-o*o;if(u===0)return s.set(0,0,0),null;let p=1/u,d=(c*l-o*h)*p,m=(a*h-o*l)*p;return s.set(1-d-m,m,d)}static containsPoint(t,e,i,n){return this.getBarycoord(t,e,i,n,cn)!==null&&cn.x>=0&&cn.y>=0&&cn.x+cn.y<=1}static getInterpolation(t,e,i,n,s,a,o,l){return this.getBarycoord(t,e,i,n,cn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(s,cn.x),l.addScaledVector(a,cn.y),l.addScaledVector(o,cn.z),l)}static getInterpolatedAttribute(t,e,i,n,s,a){return Jc.setScalar(0),$c.setScalar(0),Qc.setScalar(0),Jc.fromBufferAttribute(t,e),$c.fromBufferAttribute(t,i),Qc.fromBufferAttribute(t,n),a.setScalar(0),a.addScaledVector(Jc,s.x),a.addScaledVector($c,s.y),a.addScaledVector(Qc,s.z),a}static isFrontFacing(t,e,i,n){return Pi.subVectors(i,e),ln.subVectors(t,e),Pi.cross(ln).dot(n)<0}set(t,e,i){return this.a.copy(t),this.b.copy(e),this.c.copy(i),this}setFromPointsAndIndices(t,e,i,n){return this.a.copy(t[e]),this.b.copy(t[i]),this.c.copy(t[n]),this}setFromAttributeAndIndices(t,e,i,n){return this.a.fromBufferAttribute(t,e),this.b.fromBufferAttribute(t,i),this.c.fromBufferAttribute(t,n),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return Pi.subVectors(this.c,this.b),ln.subVectors(this.a,this.b),.5*Pi.cross(ln).length()}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return r.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,e){return r.getBarycoord(t,this.a,this.b,this.c,e)}getInterpolation(t,e,i,n,s){return r.getInterpolation(t,this.a,this.b,this.c,e,i,n,s)}containsPoint(t){return r.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return r.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,e){let i=this.a,n=this.b,s=this.c,a,o;Fr.subVectors(n,i),Or.subVectors(s,i),Yc.subVectors(t,i);let l=Fr.dot(Yc),c=Or.dot(Yc);if(l<=0&&c<=0)return e.copy(i);Zc.subVectors(t,n);let h=Fr.dot(Zc),u=Or.dot(Zc);if(h>=0&&u<=h)return e.copy(n);let p=l*u-h*c;if(p<=0&&l>=0&&h<=0)return a=l/(l-h),e.copy(i).addScaledVector(Fr,a);Kc.subVectors(t,s);let d=Fr.dot(Kc),m=Or.dot(Kc);if(m>=0&&d<=m)return e.copy(s);let f=d*c-l*m;if(f<=0&&c>=0&&m<=0)return o=c/(c-m),e.copy(i).addScaledVector(Or,o);let x=h*m-d*u;if(x<=0&&u-h>=0&&d-m>=0)return gp.subVectors(s,n),o=(u-h)/(u-h+(d-m)),e.copy(n).addScaledVector(gp,o);let g=1/(x+f+p);return a=f*g,o=p*g,e.copy(i).addScaledVector(Fr,a).addScaledVector(Or,o)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}},yi=class{constructor(t=new b(1/0,1/0,1/0),e=new b(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=e}set(t,e){return this.min.copy(t),this.max.copy(e),this}setFromArray(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e+=3)this.expandByPoint(Ii.fromArray(t,e));return this}setFromBufferAttribute(t){this.makeEmpty();for(let e=0,i=t.count;e<i;e++)this.expandByPoint(Ii.fromBufferAttribute(t,e));return this}setFromPoints(t){this.makeEmpty();for(let e=0,i=t.length;e<i;e++)this.expandByPoint(t[e]);return this}setFromCenterAndSize(t,e){let i=Ii.copy(e).multiplyScalar(.5);return this.min.copy(t).sub(i),this.max.copy(t).add(i),this}setFromObject(t,e=!1){return this.makeEmpty(),this.expandByObject(t,e)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,e=!1){t.updateWorldMatrix(!1,!1);let i=t.geometry;if(i!==void 0){let s=i.getAttribute("position");if(e===!0&&s!==void 0&&t.isInstancedMesh!==!0)for(let a=0,o=s.count;a<o;a++)t.isMesh===!0?t.getVertexPosition(a,Ii):Ii.fromBufferAttribute(s,a),Ii.applyMatrix4(t.matrixWorld),this.expandByPoint(Ii);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Va.copy(t.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Va.copy(i.boundingBox)),Va.applyMatrix4(t.matrixWorld),this.union(Va)}let n=t.children;for(let s=0,a=n.length;s<a;s++)this.expandByObject(n[s],e);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,e){return e.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,Ii),Ii.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let e,i;return t.normal.x>0?(e=t.normal.x*this.min.x,i=t.normal.x*this.max.x):(e=t.normal.x*this.max.x,i=t.normal.x*this.min.x),t.normal.y>0?(e+=t.normal.y*this.min.y,i+=t.normal.y*this.max.y):(e+=t.normal.y*this.max.y,i+=t.normal.y*this.min.y),t.normal.z>0?(e+=t.normal.z*this.min.z,i+=t.normal.z*this.max.z):(e+=t.normal.z*this.max.z,i+=t.normal.z*this.min.z),e<=-t.constant&&i>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(As),Ha.subVectors(this.max,As),Br.subVectors(t.a,As),zr.subVectors(t.b,As),kr.subVectors(t.c,As),Rn.subVectors(zr,Br),Pn.subVectors(kr,zr),Kn.subVectors(Br,kr);let e=[0,-Rn.z,Rn.y,0,-Pn.z,Pn.y,0,-Kn.z,Kn.y,Rn.z,0,-Rn.x,Pn.z,0,-Pn.x,Kn.z,0,-Kn.x,-Rn.y,Rn.x,0,-Pn.y,Pn.x,0,-Kn.y,Kn.x,0];return!!th(e,Br,zr,kr,Ha)&&(e=[1,0,0,0,1,0,0,0,1],!!th(e,Br,zr,kr,Ha)&&(Wa.crossVectors(Rn,Pn),e=[Wa.x,Wa.y,Wa.z],th(e,Br,zr,kr,Ha)))}clampPoint(t,e){return e.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Ii).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=.5*this.getSize(Ii).length()),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()||(hn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),hn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),hn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),hn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),hn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),hn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),hn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),hn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(hn)),this}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}},hn=[new b,new b,new b,new b,new b,new b,new b,new b],Ii=new b,Va=new yi,Br=new b,zr=new b,kr=new b,Rn=new b,Pn=new b,Kn=new b,As=new b,Ha=new b,Wa=new b,Jn=new b;function th(r,t,e,i,n){for(let s=0,a=r.length-3;s<=a;s+=3){Jn.fromArray(r,s);let o=n.x*Math.abs(Jn.x)+n.y*Math.abs(Jn.y)+n.z*Math.abs(Jn.z),l=t.dot(Jn),c=e.dot(Jn),h=i.dot(Jn);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var ux=Hg();function Hg(){let r=new ArrayBuffer(4),t=new Float32Array(r),e=new Uint32Array(r),i=new Uint32Array(512),n=new Uint32Array(512);for(let l=0;l<256;++l){let c=l-127;c<-27?(i[l]=0,i[256|l]=32768,n[l]=24,n[256|l]=24):c<-14?(i[l]=1024>>-c-14,i[256|l]=1024>>-c-14|32768,n[l]=-c-1,n[256|l]=-c-1):c<=15?(i[l]=c+15<<10,i[256|l]=c+15<<10|32768,n[l]=13,n[256|l]=13):c<128?(i[l]=31744,i[256|l]=64512,n[l]=24,n[256|l]=24):(i[l]=31744,i[256|l]=64512,n[l]=13,n[256|l]=13)}let s=new Uint32Array(2048),a=new Uint32Array(64),o=new Uint32Array(64);for(let l=1;l<1024;++l){let c=l<<13,h=0;for(;!(8388608&c);)c<<=1,h-=8388608;c&=-8388609,h+=947912704,s[l]=c|h}for(let l=1024;l<2048;++l)s[l]=939524096+(l-1024<<13);for(let l=1;l<31;++l)a[l]=l<<23;a[31]=1199570944,a[32]=2147483648;for(let l=33;l<63;++l)a[l]=2147483648+(l-32<<23);a[63]=3347054592;for(let l=1;l<64;++l)l!==32&&(o[l]=1024);return{floatView:t,uint32View:e,baseTable:i,shiftTable:n,mantissaTable:s,exponentTable:a,offsetTable:o}}var we=new b,Xa=new nt,Wg=0,ti=class extends Zi{constructor(t,e,i=!1){if(super(),Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Wg++}),this.name="",this.array=t,this.itemSize=e,this.count=t!==void 0?t.length/e:0,this.normalized=i,this.usage=mo,this.updateRanges=[],this.gpuType=Si,this.version=0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this}copyAt(t,e,i){t*=this.itemSize,i*=e.itemSize;for(let n=0,s=this.itemSize;n<s;n++)this.array[t+n]=e.array[i+n];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let e=0,i=this.count;e<i;e++)Xa.fromBufferAttribute(this,e),Xa.applyMatrix3(t),this.setXY(e,Xa.x,Xa.y);else if(this.itemSize===3)for(let e=0,i=this.count;e<i;e++)we.fromBufferAttribute(this,e),we.applyMatrix3(t),this.setXYZ(e,we.x,we.y,we.z);return this}applyMatrix4(t){for(let e=0,i=this.count;e<i;e++)we.fromBufferAttribute(this,e),we.applyMatrix4(t),this.setXYZ(e,we.x,we.y,we.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)we.fromBufferAttribute(this,e),we.applyNormalMatrix(t),this.setXYZ(e,we.x,we.y,we.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)we.fromBufferAttribute(this,e),we.transformDirection(t),this.setXYZ(e,we.x,we.y,we.z);return this}set(t,e=0){return this.array.set(t,e),this}getComponent(t,e){let i=this.array[t*this.itemSize+e];return this.normalized&&(i=qi(i,this.array)),i}setComponent(t,e,i){return this.normalized&&(i=ne(i,this.array)),this.array[t*this.itemSize+e]=i,this}getX(t){let e=this.array[t*this.itemSize];return this.normalized&&(e=qi(e,this.array)),e}setX(t,e){return this.normalized&&(e=ne(e,this.array)),this.array[t*this.itemSize]=e,this}getY(t){let e=this.array[t*this.itemSize+1];return this.normalized&&(e=qi(e,this.array)),e}setY(t,e){return this.normalized&&(e=ne(e,this.array)),this.array[t*this.itemSize+1]=e,this}getZ(t){let e=this.array[t*this.itemSize+2];return this.normalized&&(e=qi(e,this.array)),e}setZ(t,e){return this.normalized&&(e=ne(e,this.array)),this.array[t*this.itemSize+2]=e,this}getW(t){let e=this.array[t*this.itemSize+3];return this.normalized&&(e=qi(e,this.array)),e}setW(t,e){return this.normalized&&(e=ne(e,this.array)),this.array[t*this.itemSize+3]=e,this}setXY(t,e,i){return t*=this.itemSize,this.normalized&&(e=ne(e,this.array),i=ne(i,this.array)),this.array[t+0]=e,this.array[t+1]=i,this}setXYZ(t,e,i,n){return t*=this.itemSize,this.normalized&&(e=ne(e,this.array),i=ne(i,this.array),n=ne(n,this.array)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this}setXYZW(t,e,i,n,s){return t*=this.itemSize,this.normalized&&(e=ne(e,this.array),i=ne(i,this.array),n=ne(n,this.array),s=ne(s,this.array)),this.array[t+0]=e,this.array[t+1]=i,this.array[t+2]=n,this.array[t+3]=s,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(t.name=this.name),this.usage!==mo&&(t.usage=this.usage),t}dispose(){this.dispatchEvent({type:"dispose"})}};var Gs=class extends ti{constructor(t,e,i){super(new Uint16Array(t),e,i)}};var Vs=class extends ti{constructor(t,e,i){super(new Uint32Array(t),e,i)}};var _t=class extends ti{constructor(t,e,i){super(new Float32Array(t),e,i)}},Xg=new yi,Es=new b,eh=new b,qe=class{constructor(t=new b,e=-1){this.isSphere=!0,this.center=t,this.radius=e}set(t,e){return this.center.copy(t),this.radius=e,this}setFromPoints(t,e){let i=this.center;e!==void 0?i.copy(e):Xg.setFromPoints(t).getCenter(i);let n=0;for(let s=0,a=t.length;s<a;s++)n=Math.max(n,i.distanceToSquared(t[s]));return this.radius=Math.sqrt(n),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){let e=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=e*e}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,e){let i=this.center.distanceToSquared(t);return e.copy(t),i>this.radius*this.radius&&(e.sub(this.center).normalize(),e.multiplyScalar(this.radius).add(this.center)),e}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;Es.subVectors(t,this.center);let e=Es.lengthSq();if(e>this.radius*this.radius){let i=Math.sqrt(e),n=.5*(i-this.radius);this.center.addScaledVector(Es,n/i),this.radius+=n}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(eh.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(Es.copy(t.center).add(eh)),this.expandByPoint(Es.copy(t.center).sub(eh))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}},jg=0,xi=new Lt,ih=new je,Gr=new b,hi=new yi,Cs=new yi,De=new b,Kt=class r extends Zi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:jg++}),this.uuid=fn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new((function(e){for(let i=e.length-1;i>=0;--i)if(e[i]>=65535)return!0;return!1})(t)?Vs:Gs)(t,1):this.index=t,this}setIndirect(t,e=0){return this.indirect=t,this.indirectOffset=e,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,e){return this.attributes[t]=e,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,e,i=0){this.groups.push({start:t,count:e,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(t,e){this.drawRange.start=t,this.drawRange.count=e}applyMatrix4(t){let e=this.attributes.position;e!==void 0&&(e.applyMatrix4(t),e.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let s=new Ut().getNormalMatrix(t);i.applyNormalMatrix(s),i.needsUpdate=!0}let n=this.attributes.tangent;return n!==void 0&&(n.transformDirection(t),n.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(t){return xi.makeRotationFromQuaternion(t),this.applyMatrix4(xi),this}rotateX(t){return xi.makeRotationX(t),this.applyMatrix4(xi),this}rotateY(t){return xi.makeRotationY(t),this.applyMatrix4(xi),this}rotateZ(t){return xi.makeRotationZ(t),this.applyMatrix4(xi),this}translate(t,e,i){return xi.makeTranslation(t,e,i),this.applyMatrix4(xi),this}scale(t,e,i){return xi.makeScale(t,e,i),this.applyMatrix4(xi),this}lookAt(t){return ih.lookAt(t),ih.updateMatrix(),this.applyMatrix4(ih.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Gr).negate(),this.translate(Gr.x,Gr.y,Gr.z),this}setFromPoints(t){let e=this.getAttribute("position");if(e===void 0){let i=[];for(let n=0,s=t.length;n<s;n++){let a=t[n];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new _t(i,3))}else{let i=Math.min(t.length,e.count);for(let n=0;n<i;n++){let s=t[n];e.setXYZ(n,s.x,s.y,s.z||0)}t.length>e.count&&At("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),e.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new yi);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute)return Et("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),void this.boundingBox.set(new b(-1/0,-1/0,-1/0),new b(1/0,1/0,1/0));if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),e)for(let i=0,n=e.length;i<n;i++){let s=e[i];hi.setFromBufferAttribute(s),this.morphTargetsRelative?(De.addVectors(this.boundingBox.min,hi.min),this.boundingBox.expandByPoint(De),De.addVectors(this.boundingBox.max,hi.max),this.boundingBox.expandByPoint(De)):(this.boundingBox.expandByPoint(hi.min),this.boundingBox.expandByPoint(hi.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Et('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new qe);let t=this.attributes.position,e=this.morphAttributes.position;if(t&&t.isGLBufferAttribute)return Et("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),void this.boundingSphere.set(new b,1/0);if(t){let i=this.boundingSphere.center;if(hi.setFromBufferAttribute(t),e)for(let s=0,a=e.length;s<a;s++){let o=e[s];Cs.setFromBufferAttribute(o),this.morphTargetsRelative?(De.addVectors(hi.min,Cs.min),hi.expandByPoint(De),De.addVectors(hi.max,Cs.max),hi.expandByPoint(De)):(hi.expandByPoint(Cs.min),hi.expandByPoint(Cs.max))}hi.getCenter(i);let n=0;for(let s=0,a=t.count;s<a;s++)De.fromBufferAttribute(t,s),n=Math.max(n,i.distanceToSquared(De));if(e)for(let s=0,a=e.length;s<a;s++){let o=e[s],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)De.fromBufferAttribute(o,c),l&&(Gr.fromBufferAttribute(t,c),De.add(Gr)),n=Math.max(n,i.distanceToSquared(De))}this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&Et('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let t=this.index,e=this.attributes;if(t===null||e.position===void 0||e.normal===void 0||e.uv===void 0)return void Et("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");let i=e.position,n=e.normal,s=e.uv,a=this.getAttribute("tangent");a!==void 0&&a.count===i.count||(a=new ti(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[];for(let D=0;D<i.count;D++)o[D]=new b,l[D]=new b;let c=new b,h=new b,u=new b,p=new nt,d=new nt,m=new nt,f=new b,x=new b;function g(D,L,I){c.fromBufferAttribute(i,D),h.fromBufferAttribute(i,L),u.fromBufferAttribute(i,I),p.fromBufferAttribute(s,D),d.fromBufferAttribute(s,L),m.fromBufferAttribute(s,I),h.sub(c),u.sub(c),d.sub(p),m.sub(p);let B=1/(d.x*m.y-m.x*d.y);isFinite(B)&&(f.copy(h).multiplyScalar(m.y).addScaledVector(u,-d.y).multiplyScalar(B),x.copy(u).multiplyScalar(d.x).addScaledVector(h,-m.x).multiplyScalar(B),o[D].add(f),o[L].add(f),o[I].add(f),l[D].add(x),l[L].add(x),l[I].add(x))}let v=this.groups;v.length===0&&(v=[{start:0,count:t.count}]);for(let D=0,L=v.length;D<L;++D){let I=v[D],B=I.start;for(let O=B,j=B+I.count;O<j;O+=3)g(t.getX(O+0),t.getX(O+1),t.getX(O+2))}let _=new b,M=new b,T=new b,y=new b;function E(D){T.fromBufferAttribute(n,D),y.copy(T);let L=o[D];_.copy(L),_.sub(T.multiplyScalar(T.dot(L))).normalize(),M.crossVectors(y,L);let I=M.dot(l[D])<0?-1:1;a.setXYZW(D,_.x,_.y,_.z,I)}for(let D=0,L=v.length;D<L;++D){let I=v[D],B=I.start;for(let O=B,j=B+I.count;O<j;O+=3)E(t.getX(O+0)),E(t.getX(O+1)),E(t.getX(O+2))}this._transformed=!0}computeVertexNormals(){let t=this.index,e=this.getAttribute("position");if(e!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==e.count)i=new ti(new Float32Array(3*e.count),3),this.setAttribute("normal",i);else for(let p=0,d=i.count;p<d;p++)i.setXYZ(p,0,0,0);let n=new b,s=new b,a=new b,o=new b,l=new b,c=new b,h=new b,u=new b;if(t)for(let p=0,d=t.count;p<d;p+=3){let m=t.getX(p+0),f=t.getX(p+1),x=t.getX(p+2);n.fromBufferAttribute(e,m),s.fromBufferAttribute(e,f),a.fromBufferAttribute(e,x),h.subVectors(a,s),u.subVectors(n,s),h.cross(u),o.fromBufferAttribute(i,m),l.fromBufferAttribute(i,f),c.fromBufferAttribute(i,x),o.add(h),l.add(h),c.add(h),i.setXYZ(m,o.x,o.y,o.z),i.setXYZ(f,l.x,l.y,l.z),i.setXYZ(x,c.x,c.y,c.z)}else for(let p=0,d=e.count;p<d;p+=3)n.fromBufferAttribute(e,p+0),s.fromBufferAttribute(e,p+1),a.fromBufferAttribute(e,p+2),h.subVectors(a,s),u.subVectors(n,s),h.cross(u),i.setXYZ(p+0,h.x,h.y,h.z),i.setXYZ(p+1,h.x,h.y,h.z),i.setXYZ(p+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let t=this.attributes.normal;for(let e=0,i=t.count;e<i;e++)De.fromBufferAttribute(t,e),De.normalize(),t.setXYZ(e,De.x,De.y,De.z)}toNonIndexed(){function t(o,l){let c=o.array,h=o.itemSize,u=o.normalized,p=new c.constructor(l.length*h),d=0,m=0;for(let f=0,x=l.length;f<x;f++){d=o.isInterleavedBufferAttribute?l[f]*o.data.stride+o.offset:l[f]*h;for(let g=0;g<h;g++)p[m++]=c[d++]}return new ti(p,h,u)}if(this.index===null)return At("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let e=new r,i=this.index.array,n=this.attributes;for(let o in n){let l=t(n[o],i);e.setAttribute(o,l)}let s=this.morphAttributes;for(let o in s){let l=[],c=s[o];for(let h=0,u=c.length;h<u;h++){let p=t(c[h],i);l.push(p)}e.morphAttributes[o]=l}e.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];e.addGroup(c.start,c.count,c.materialIndex)}return e}toJSON(){let t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,this.name!==""&&(t.name=this.name),Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(t[c]=l[c]);return t}t.data={attributes:{}};let e=this.index;e!==null&&(t.data.index={type:e.array.constructor.name,array:Array.prototype.slice.call(e.array)});let i=this.attributes;for(let l in i){let c=i[l];t.data.attributes[l]=c.toJSON(t.data)}let n={},s=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,p=c.length;u<p;u++){let d=c[u];h.push(d.toJSON(t.data))}h.length>0&&(n[l]=h,s=!0)}s&&(t.data.morphAttributes=n,t.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(t.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(t.data.boundingSphere=o.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let e={};this.name=t.name;let i=t.index;i!==null&&this.setIndex(i.clone());let n=t.attributes;for(let c in n){let h=n[c];this.setAttribute(c,h.clone(e))}let s=t.morphAttributes;for(let c in s){let h=[],u=s[c];for(let p=0,d=u.length;p<d;p++)h.push(u[p].clone(e));this.morphAttributes[c]=h}this.morphTargetsRelative=t.morphTargetsRelative;let a=t.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=t.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=t.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this._transformed=t._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},yo=class{constructor(t,e){this.isInterleavedBuffer=!0,this.array=t,this.stride=e,this.count=t!==void 0?t.length/e:0,this.usage=mo,this.updateRanges=[],this.version=0,this.uuid=fn()}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,e){this.updateRanges.push({start:t,count:e})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.array=new t.array.constructor(t.array),this.count=t.count,this.stride=t.stride,this.usage=t.usage,this}copyAt(t,e,i){t*=this.stride,i*=e.stride;for(let n=0,s=this.stride;n<s;n++)this.array[t+n]=e.array[i+n];return this}set(t,e=0){return this.array.set(t,e),this}clone(t){t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=fn()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let e=new this.array.constructor(t.arrayBuffers[this.array.buffer._uuid]),i=new this.constructor(e,this.stride);return i.setUsage(this.usage),i}onUpload(t){return this.onUploadCallback=t,this}toJSON(t){return t.arrayBuffers===void 0&&(t.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=fn()),t.arrayBuffers[this.array.buffer._uuid]===void 0&&(t.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}},Qe=new b,Hs=class r{constructor(t,e,i,n=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=t,this.itemSize=e,this.offset=i,this.normalized=n}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(t){this.data.needsUpdate=t}applyMatrix4(t){for(let e=0,i=this.data.count;e<i;e++)Qe.fromBufferAttribute(this,e),Qe.applyMatrix4(t),this.setXYZ(e,Qe.x,Qe.y,Qe.z);return this}applyNormalMatrix(t){for(let e=0,i=this.count;e<i;e++)Qe.fromBufferAttribute(this,e),Qe.applyNormalMatrix(t),this.setXYZ(e,Qe.x,Qe.y,Qe.z);return this}transformDirection(t){for(let e=0,i=this.count;e<i;e++)Qe.fromBufferAttribute(this,e),Qe.transformDirection(t),this.setXYZ(e,Qe.x,Qe.y,Qe.z);return this}getComponent(t,e){let i=this.array[t*this.data.stride+this.offset+e];return this.normalized&&(i=qi(i,this.array)),i}setComponent(t,e,i){return this.normalized&&(i=ne(i,this.array)),this.data.array[t*this.data.stride+this.offset+e]=i,this}setX(t,e){return this.normalized&&(e=ne(e,this.array)),this.data.array[t*this.data.stride+this.offset]=e,this}setY(t,e){return this.normalized&&(e=ne(e,this.array)),this.data.array[t*this.data.stride+this.offset+1]=e,this}setZ(t,e){return this.normalized&&(e=ne(e,this.array)),this.data.array[t*this.data.stride+this.offset+2]=e,this}setW(t,e){return this.normalized&&(e=ne(e,this.array)),this.data.array[t*this.data.stride+this.offset+3]=e,this}getX(t){let e=this.data.array[t*this.data.stride+this.offset];return this.normalized&&(e=qi(e,this.array)),e}getY(t){let e=this.data.array[t*this.data.stride+this.offset+1];return this.normalized&&(e=qi(e,this.array)),e}getZ(t){let e=this.data.array[t*this.data.stride+this.offset+2];return this.normalized&&(e=qi(e,this.array)),e}getW(t){let e=this.data.array[t*this.data.stride+this.offset+3];return this.normalized&&(e=qi(e,this.array)),e}setXY(t,e,i){return t=t*this.data.stride+this.offset,this.normalized&&(e=ne(e,this.array),i=ne(i,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=i,this}setXYZ(t,e,i,n){return t=t*this.data.stride+this.offset,this.normalized&&(e=ne(e,this.array),i=ne(i,this.array),n=ne(n,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this}setXYZW(t,e,i,n,s){return t=t*this.data.stride+this.offset,this.normalized&&(e=ne(e,this.array),i=ne(i,this.array),n=ne(n,this.array),s=ne(s,this.array)),this.data.array[t+0]=e,this.data.array[t+1]=i,this.data.array[t+2]=n,this.data.array[t+3]=s,this}clone(t){if(t===void 0){Bs("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[n+s])}return new ti(new this.array.constructor(e),this.itemSize,this.normalized)}return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.clone(t)),new r(t.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(t){if(t===void 0){Bs("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let e=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)e.push(this.data.array[n+s])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:e,normalized:this.normalized}}return t.interleavedBuffers===void 0&&(t.interleavedBuffers={}),t.interleavedBuffers[this.data.uuid]===void 0&&(t.interleavedBuffers[this.data.uuid]=this.data.toJSON(t)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}};var qg=0,nr=class extends Zi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:qg++}),this.uuid=fn(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Ot(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=tr,this.stencilZFail=tr,this.stencilZPass=tr,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(let e in t){let i=t[e];if(i===void 0){At(`Material: parameter '${e}' has value of undefined.`);continue}let n=this[e];n!==void 0?n&&n.isColor?n.set(i):n&&n.isVector2&&i&&i.isVector2||n&&n.isEuler&&i&&i.isEuler||n&&n.isVector3&&i&&i.isVector3?n.copy(i):this[e]=i:At(`Material: '${e}' is not a property of THREE.${this.type}.`)}}toJSON(t){let e=t===void 0||typeof t=="string";e&&(t={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};function n(s){let a=[];for(let o in s){let l=s[o];delete l.metadata,a.push(l)}return a}if(i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(t).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(t).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(t).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(t).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(t).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(t).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(t).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==1&&(i.blending=this.blending),this.side!==0&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==204&&(i.blendSrc=this.blendSrc),this.blendDst!==205&&(i.blendDst=this.blendDst),this.blendEquation!==100&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==3&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==519&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==tr&&(i.stencilFail=this.stencilFail),this.stencilZFail!==tr&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==tr&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.allowOverride===!1&&(i.allowOverride=!1),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData),e){let s=n(t.textures),a=n(t.images);s.length>0&&(i.textures=s),a.length>0&&(i.images=a)}return i}fromJSON(t,e){if(t.uuid!==void 0&&(this.uuid=t.uuid),t.name!==void 0&&(this.name=t.name),t.color!==void 0&&this.color!==void 0&&this.color.setHex(t.color),t.roughness!==void 0&&(this.roughness=t.roughness),t.metalness!==void 0&&(this.metalness=t.metalness),t.sheen!==void 0&&(this.sheen=t.sheen),t.sheenColor!==void 0&&(this.sheenColor=new Ot().setHex(t.sheenColor)),t.sheenRoughness!==void 0&&(this.sheenRoughness=t.sheenRoughness),t.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(t.emissive),t.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(t.specular),t.specularIntensity!==void 0&&(this.specularIntensity=t.specularIntensity),t.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(t.specularColor),t.shininess!==void 0&&(this.shininess=t.shininess),t.clearcoat!==void 0&&(this.clearcoat=t.clearcoat),t.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=t.clearcoatRoughness),t.dispersion!==void 0&&(this.dispersion=t.dispersion),t.iridescence!==void 0&&(this.iridescence=t.iridescence),t.iridescenceIOR!==void 0&&(this.iridescenceIOR=t.iridescenceIOR),t.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessRange=t.iridescenceThicknessRange),t.transmission!==void 0&&(this.transmission=t.transmission),t.thickness!==void 0&&(this.thickness=t.thickness),t.attenuationDistance!==void 0&&(this.attenuationDistance=t.attenuationDistance),t.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(t.attenuationColor),t.anisotropy!==void 0&&(this.anisotropy=t.anisotropy),t.anisotropyRotation!==void 0&&(this.anisotropyRotation=t.anisotropyRotation),t.fog!==void 0&&(this.fog=t.fog),t.flatShading!==void 0&&(this.flatShading=t.flatShading),t.blending!==void 0&&(this.blending=t.blending),t.combine!==void 0&&(this.combine=t.combine),t.side!==void 0&&(this.side=t.side),t.shadowSide!==void 0&&(this.shadowSide=t.shadowSide),t.opacity!==void 0&&(this.opacity=t.opacity),t.transparent!==void 0&&(this.transparent=t.transparent),t.alphaTest!==void 0&&(this.alphaTest=t.alphaTest),t.alphaHash!==void 0&&(this.alphaHash=t.alphaHash),t.depthFunc!==void 0&&(this.depthFunc=t.depthFunc),t.depthTest!==void 0&&(this.depthTest=t.depthTest),t.depthWrite!==void 0&&(this.depthWrite=t.depthWrite),t.colorWrite!==void 0&&(this.colorWrite=t.colorWrite),t.blendSrc!==void 0&&(this.blendSrc=t.blendSrc),t.blendDst!==void 0&&(this.blendDst=t.blendDst),t.blendEquation!==void 0&&(this.blendEquation=t.blendEquation),t.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=t.blendSrcAlpha),t.blendDstAlpha!==void 0&&(this.blendDstAlpha=t.blendDstAlpha),t.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=t.blendEquationAlpha),t.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(t.blendColor),t.blendAlpha!==void 0&&(this.blendAlpha=t.blendAlpha),t.stencilWriteMask!==void 0&&(this.stencilWriteMask=t.stencilWriteMask),t.stencilFunc!==void 0&&(this.stencilFunc=t.stencilFunc),t.stencilRef!==void 0&&(this.stencilRef=t.stencilRef),t.stencilFuncMask!==void 0&&(this.stencilFuncMask=t.stencilFuncMask),t.stencilFail!==void 0&&(this.stencilFail=t.stencilFail),t.stencilZFail!==void 0&&(this.stencilZFail=t.stencilZFail),t.stencilZPass!==void 0&&(this.stencilZPass=t.stencilZPass),t.stencilWrite!==void 0&&(this.stencilWrite=t.stencilWrite),t.wireframe!==void 0&&(this.wireframe=t.wireframe),t.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=t.wireframeLinewidth),t.wireframeLinecap!==void 0&&(this.wireframeLinecap=t.wireframeLinecap),t.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=t.wireframeLinejoin),t.rotation!==void 0&&(this.rotation=t.rotation),t.linewidth!==void 0&&(this.linewidth=t.linewidth),t.dashSize!==void 0&&(this.dashSize=t.dashSize),t.gapSize!==void 0&&(this.gapSize=t.gapSize),t.scale!==void 0&&(this.scale=t.scale),t.polygonOffset!==void 0&&(this.polygonOffset=t.polygonOffset),t.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=t.polygonOffsetFactor),t.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=t.polygonOffsetUnits),t.dithering!==void 0&&(this.dithering=t.dithering),t.alphaToCoverage!==void 0&&(this.alphaToCoverage=t.alphaToCoverage),t.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=t.premultipliedAlpha),t.forceSinglePass!==void 0&&(this.forceSinglePass=t.forceSinglePass),t.allowOverride!==void 0&&(this.allowOverride=t.allowOverride),t.visible!==void 0&&(this.visible=t.visible),t.toneMapped!==void 0&&(this.toneMapped=t.toneMapped),t.userData!==void 0&&(this.userData=t.userData),t.vertexColors!==void 0&&(typeof t.vertexColors=="number"?this.vertexColors=t.vertexColors>0:this.vertexColors=t.vertexColors),t.size!==void 0&&(this.size=t.size),t.sizeAttenuation!==void 0&&(this.sizeAttenuation=t.sizeAttenuation),t.map!==void 0&&(this.map=e[t.map]||null),t.matcap!==void 0&&(this.matcap=e[t.matcap]||null),t.alphaMap!==void 0&&(this.alphaMap=e[t.alphaMap]||null),t.bumpMap!==void 0&&(this.bumpMap=e[t.bumpMap]||null),t.bumpScale!==void 0&&(this.bumpScale=t.bumpScale),t.normalMap!==void 0&&(this.normalMap=e[t.normalMap]||null),t.normalMapType!==void 0&&(this.normalMapType=t.normalMapType),t.normalScale!==void 0){let i=t.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new nt().fromArray(i)}return t.displacementMap!==void 0&&(this.displacementMap=e[t.displacementMap]||null),t.displacementScale!==void 0&&(this.displacementScale=t.displacementScale),t.displacementBias!==void 0&&(this.displacementBias=t.displacementBias),t.roughnessMap!==void 0&&(this.roughnessMap=e[t.roughnessMap]||null),t.metalnessMap!==void 0&&(this.metalnessMap=e[t.metalnessMap]||null),t.emissiveMap!==void 0&&(this.emissiveMap=e[t.emissiveMap]||null),t.emissiveIntensity!==void 0&&(this.emissiveIntensity=t.emissiveIntensity),t.specularMap!==void 0&&(this.specularMap=e[t.specularMap]||null),t.specularIntensityMap!==void 0&&(this.specularIntensityMap=e[t.specularIntensityMap]||null),t.specularColorMap!==void 0&&(this.specularColorMap=e[t.specularColorMap]||null),t.envMap!==void 0&&(this.envMap=e[t.envMap]||null),t.envMapRotation!==void 0&&this.envMapRotation.fromArray(t.envMapRotation),t.envMapIntensity!==void 0&&(this.envMapIntensity=t.envMapIntensity),t.reflectivity!==void 0&&(this.reflectivity=t.reflectivity),t.refractionRatio!==void 0&&(this.refractionRatio=t.refractionRatio),t.lightMap!==void 0&&(this.lightMap=e[t.lightMap]||null),t.lightMapIntensity!==void 0&&(this.lightMapIntensity=t.lightMapIntensity),t.aoMap!==void 0&&(this.aoMap=e[t.aoMap]||null),t.aoMapIntensity!==void 0&&(this.aoMapIntensity=t.aoMapIntensity),t.gradientMap!==void 0&&(this.gradientMap=e[t.gradientMap]||null),t.clearcoatMap!==void 0&&(this.clearcoatMap=e[t.clearcoatMap]||null),t.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=e[t.clearcoatRoughnessMap]||null),t.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=e[t.clearcoatNormalMap]||null),t.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new nt().fromArray(t.clearcoatNormalScale)),t.iridescenceMap!==void 0&&(this.iridescenceMap=e[t.iridescenceMap]||null),t.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=e[t.iridescenceThicknessMap]||null),t.transmissionMap!==void 0&&(this.transmissionMap=e[t.transmissionMap]||null),t.thicknessMap!==void 0&&(this.thicknessMap=e[t.thicknessMap]||null),t.anisotropyMap!==void 0&&(this.anisotropyMap=e[t.anisotropyMap]||null),t.sheenColorMap!==void 0&&(this.sheenColorMap=e[t.sheenColorMap]||null),t.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=e[t.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;let e=t.clippingPlanes,i=null;if(e!==null){let n=e.length;i=new Array(n);for(let s=0;s!==n;++s)i[s]=e[s].clone()}return this.clippingPlanes=i,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.allowOverride=t.allowOverride,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}};var dx=new b,px=new b,fx=new b,mx=new nt,gx=new nt,vx=new Lt,xx=new b,_x=new b,yx=new b,Mx=new nt,Sx=new nt,bx=new nt;var Tx=new b,wx=new b;var un=new b,nh=new b,ja=new b,In=new b,rh=new b,qa=new b,sh=new b,rr=class{constructor(t=new b,e=new b(0,0,-1)){this.origin=t,this.direction=e}set(t,e){return this.origin.copy(t),this.direction.copy(e),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,e){return e.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,un)),this}closestPointToPoint(t,e){e.subVectors(t,this.origin);let i=e.dot(this.direction);return i<0?e.copy(this.origin):e.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){let e=un.subVectors(t,this.origin).dot(this.direction);return e<0?this.origin.distanceToSquared(t):(un.copy(this.origin).addScaledVector(this.direction,e),un.distanceToSquared(t))}distanceSqToSegment(t,e,i,n){nh.copy(t).add(e).multiplyScalar(.5),ja.copy(e).sub(t).normalize(),In.copy(this.origin).sub(nh);let s=.5*t.distanceTo(e),a=-this.direction.dot(ja),o=In.dot(this.direction),l=-In.dot(ja),c=In.lengthSq(),h=Math.abs(1-a*a),u,p,d,m;if(h>0)if(u=a*l-o,p=a*o-l,m=s*h,u>=0)if(p>=-m)if(p<=m){let f=1/h;u*=f,p*=f,d=u*(u+a*p+2*o)+p*(a*u+p+2*l)+c}else p=s,u=Math.max(0,-(a*p+o)),d=-u*u+p*(p+2*l)+c;else p=-s,u=Math.max(0,-(a*p+o)),d=-u*u+p*(p+2*l)+c;else p<=-m?(u=Math.max(0,-(-a*s+o)),p=u>0?-s:Math.min(Math.max(-s,-l),s),d=-u*u+p*(p+2*l)+c):p<=m?(u=0,p=Math.min(Math.max(-s,-l),s),d=p*(p+2*l)+c):(u=Math.max(0,-(a*s+o)),p=u>0?s:Math.min(Math.max(-s,-l),s),d=-u*u+p*(p+2*l)+c);else p=a>0?-s:s,u=Math.max(0,-(a*p+o)),d=-u*u+p*(p+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),n&&n.copy(nh).addScaledVector(ja,p),d}intersectSphere(t,e){un.subVectors(t.center,this.origin);let i=un.dot(this.direction),n=un.dot(un)-i*i,s=t.radius*t.radius;if(n>s)return null;let a=Math.sqrt(s-n),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,e):this.at(o,e)}intersectsSphere(t){return!(t.radius<0)&&this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){let e=t.normal.dot(this.direction);if(e===0)return t.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(t.normal)+t.constant)/e;return i>=0?i:null}intersectPlane(t,e){let i=this.distanceToPlane(t);return i===null?null:this.at(i,e)}intersectsPlane(t){let e=t.distanceToPoint(this.origin);return e===0?!0:t.normal.dot(this.direction)*e<0}intersectBox(t,e){let i,n,s,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,p=this.origin;return c>=0?(i=(t.min.x-p.x)*c,n=(t.max.x-p.x)*c):(i=(t.max.x-p.x)*c,n=(t.min.x-p.x)*c),h>=0?(s=(t.min.y-p.y)*h,a=(t.max.y-p.y)*h):(s=(t.max.y-p.y)*h,a=(t.min.y-p.y)*h),i>a||s>n?null:((s>i||isNaN(i))&&(i=s),(a<n||isNaN(n))&&(n=a),u>=0?(o=(t.min.z-p.z)*u,l=(t.max.z-p.z)*u):(o=(t.max.z-p.z)*u,l=(t.min.z-p.z)*u),i>l||o>n?null:((o>i||i!=i)&&(i=o),(l<n||n!=n)&&(n=l),n<0?null:this.at(i>=0?i:n,e)))}intersectsBox(t){return this.intersectBox(t,un)!==null}intersectTriangle(t,e,i,n,s){rh.subVectors(e,t),qa.subVectors(i,t),sh.crossVectors(rh,qa);let a,o=this.direction.dot(sh);if(o>0){if(n)return null;a=1}else{if(!(o<0))return null;a=-1,o=-o}In.subVectors(this.origin,t);let l=a*this.direction.dot(qa.crossVectors(In,qa));if(l<0)return null;let c=a*this.direction.dot(rh.cross(In));if(c<0||l+c>o)return null;let h=-a*In.dot(sh);return h<0?null:this.at(h/o,s)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},Ws=class extends nr{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Ot(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Ki,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}},vp=new Lt,$n=new rr,Ya=new qe,xp=new b,Za=new b,Ka=new b,Ja=new b,ah=new b,$a=new b,_p=new b,Qa=new b,Ht=class extends je{constructor(t=new Kt,e=new Ws){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=e,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,e){return super.copy(t,e),t.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=t.morphTargetInfluences.slice()),t.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){let t=this.geometry.morphAttributes,e=Object.keys(t);if(e.length>0){let i=t[e[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let n=0,s=i.length;n<s;n++){let a=i[n].name||String(n);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=n}}}}getVertexPosition(t,e){let i=this.geometry,n=i.attributes.position,s=i.morphAttributes.position,a=i.morphTargetsRelative;e.fromBufferAttribute(n,t);let o=this.morphTargetInfluences;if(s&&o){$a.set(0,0,0);for(let l=0,c=s.length;l<c;l++){let h=o[l],u=s[l];h!==0&&(ah.fromBufferAttribute(u,t),a?$a.addScaledVector(ah,h):$a.addScaledVector(ah.sub(e),h))}e.add($a)}return e}raycast(t,e){let i=this.geometry,n=this.material,s=this.matrixWorld;if(n!==void 0){if(i.boundingSphere===null&&i.computeBoundingSphere(),Ya.copy(i.boundingSphere),Ya.applyMatrix4(s),$n.copy(t.ray).recast(t.near),Ya.containsPoint($n.origin)===!1&&($n.intersectSphere(Ya,xp)===null||$n.origin.distanceToSquared(xp)>(t.far-t.near)**2))return;vp.copy(s).invert(),$n.copy(t.ray).applyMatrix4(vp),i.boundingBox!==null&&$n.intersectsBox(i.boundingBox)===!1||this._computeIntersections(t,e,$n)}}_computeIntersections(t,e,i){let n,s=this.geometry,a=this.material,o=s.index,l=s.attributes.position,c=s.attributes.uv,h=s.attributes.uv1,u=s.attributes.normal,p=s.groups,d=s.drawRange;if(o!==null)if(Array.isArray(a))for(let m=0,f=p.length;m<f;m++){let x=p[m],g=a[x.materialIndex];for(let v=Math.max(x.start,d.start),_=Math.min(o.count,Math.min(x.start+x.count,d.start+d.count));v<_;v+=3)n=to(this,g,t,i,c,h,u,o.getX(v),o.getX(v+1),o.getX(v+2)),n&&(n.faceIndex=Math.floor(v/3),n.face.materialIndex=x.materialIndex,e.push(n))}else for(let m=Math.max(0,d.start),f=Math.min(o.count,d.start+d.count);m<f;m+=3)n=to(this,a,t,i,c,h,u,o.getX(m),o.getX(m+1),o.getX(m+2)),n&&(n.faceIndex=Math.floor(m/3),e.push(n));else if(l!==void 0)if(Array.isArray(a))for(let m=0,f=p.length;m<f;m++){let x=p[m],g=a[x.materialIndex];for(let v=Math.max(x.start,d.start),_=Math.min(l.count,Math.min(x.start+x.count,d.start+d.count));v<_;v+=3)n=to(this,g,t,i,c,h,u,v,v+1,v+2),n&&(n.faceIndex=Math.floor(v/3),n.face.materialIndex=x.materialIndex,e.push(n))}else for(let m=Math.max(0,d.start),f=Math.min(l.count,d.start+d.count);m<f;m+=3)n=to(this,a,t,i,c,h,u,m,m+1,m+2),n&&(n.faceIndex=Math.floor(m/3),e.push(n))}};function to(r,t,e,i,n,s,a,o,l,c){r.getVertexPosition(o,Za),r.getVertexPosition(l,Ka),r.getVertexPosition(c,Ja);let h=(function(u,p,d,m,f,x,g,v){let _;if(_=p.side===1?m.intersectTriangle(g,x,f,!0,v):m.intersectTriangle(f,x,g,p.side===0,v),_===null)return null;Qa.copy(v),Qa.applyMatrix4(u.matrixWorld);let M=d.ray.origin.distanceTo(Qa);return M<d.near||M>d.far?null:{distance:M,point:Qa.clone(),object:u}})(r,t,e,i,Za,Ka,Ja,_p);if(h){let u=new b;dn.getBarycoord(_p,Za,Ka,Ja,u),n&&(h.uv=dn.getInterpolatedAttribute(n,o,l,c,u,new nt)),s&&(h.uv1=dn.getInterpolatedAttribute(s,o,l,c,u,new nt)),a&&(h.normal=dn.getInterpolatedAttribute(a,o,l,c,u,new b),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let p={a:o,b:l,c,normal:new b,materialIndex:0};dn.getNormal(Za,Ka,Ja,p.normal),h.face=p,h.barycoord=u}return h}var Ax=new re,Ex=new re,Cx=new re,Rx=new re,Px=new Lt,Ix=new b,Lx=new qe,Dx=new Lt,Ux=new rr;var sr=class extends Ge{constructor(t=null,e=1,i=1,n,s,a,o,l,c=1003,h=1003,u,p){super(null,a,o,l,c,h,n,s,u,p),this.isDataTexture=!0,this.image={data:t,width:e,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},Nx=new Lt,Fx=new Lt;var Mi=class extends ti{constructor(t,e,i,n=1){super(t,e,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=n}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){let t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}},Vr=new Lt,yp=new Lt,eo=[],Mp=new yi,Yg=new Lt,Rs=new Ht,Ps=new qe,Xs=class extends Ht{constructor(t,e,i){super(t,e),this.isInstancedMesh=!0,this.instanceMatrix=new Mi(new Float32Array(16*i),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let n=0;n<i;n++)this.setMatrixAt(n,Yg)}computeBoundingBox(){let t=this.geometry,e=this.count;this.boundingBox===null&&(this.boundingBox=new yi),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,Vr),Mp.copy(t.boundingBox).applyMatrix4(Vr),this.boundingBox.union(Mp)}computeBoundingSphere(){let t=this.geometry,e=this.count;this.boundingSphere===null&&(this.boundingSphere=new qe),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<e;i++)this.getMatrixAt(i,Vr),Ps.copy(t.boundingSphere).applyMatrix4(Vr),this.boundingSphere.union(Ps)}copy(t,e){return super.copy(t,e),this.instanceMatrix.copy(t.instanceMatrix),t.morphTexture!==null&&(this.morphTexture=t.morphTexture.clone()),t.instanceColor!==null&&(this.instanceColor=t.instanceColor.clone()),this.count=t.count,t.boundingBox!==null&&(this.boundingBox=t.boundingBox.clone()),t.boundingSphere!==null&&(this.boundingSphere=t.boundingSphere.clone()),this}getColorAt(t,e){return this.instanceColor===null?e.setRGB(1,1,1):e.fromArray(this.instanceColor.array,3*t)}getMatrixAt(t,e){return e.fromArray(this.instanceMatrix.array,16*t)}getMorphAt(t,e){let i=e.morphTargetInfluences,n=this.morphTexture.source.data.data,s=t*(i.length+1)+1;for(let a=0;a<i.length;a++)i[a]=n[s+a]}raycast(t,e){let i=this.matrixWorld,n=this.count;if(Rs.geometry=this.geometry,Rs.material=this.material,Rs.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Ps.copy(this.boundingSphere),Ps.applyMatrix4(i),t.ray.intersectsSphere(Ps)!==!1))for(let s=0;s<n;s++){this.getMatrixAt(s,Vr),yp.multiplyMatrices(i,Vr),Rs.matrixWorld=yp,Rs.raycast(t,eo);for(let a=0,o=eo.length;a<o;a++){let l=eo[a];l.instanceId=s,l.object=this,e.push(l)}eo.length=0}}setColorAt(t,e){return this.instanceColor===null&&(this.instanceColor=new Mi(new Float32Array(3*this.instanceMatrix.count).fill(1),3)),e.toArray(this.instanceColor.array,3*t),this}setMatrixAt(t,e){return e.toArray(this.instanceMatrix.array,16*t),this}setMorphAt(t,e){let i=e.morphTargetInfluences,n=i.length+1;this.morphTexture===null&&(this.morphTexture=new sr(new Float32Array(n*this.count),n,this.count,vl,Si));let s=this.morphTexture.source.data.data,a=0;for(let c=0;c<i.length;c++)a+=i[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=n*t;return s[l]=o,s.set(i,l+1),this}updateMorphTargets(){}dispose(){this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},oh=new b,Zg=new b,Kg=new Ut,ji=class{constructor(t=new b(1,0,0),e=0){this.isPlane=!0,this.normal=t,this.constant=e}set(t,e){return this.normal.copy(t),this.constant=e,this}setComponents(t,e,i,n){return this.normal.set(t,e,i),this.constant=n,this}setFromNormalAndCoplanarPoint(t,e){return this.normal.copy(t),this.constant=-e.dot(this.normal),this}setFromCoplanarPoints(t,e,i){let n=oh.subVectors(i,e).cross(Zg.subVectors(t,e)).normalize();return this.setFromNormalAndCoplanarPoint(n,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){let t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,e){return e.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,e,i=!0){let n=t.delta(oh),s=this.normal.dot(n);if(s===0)return this.distanceToPoint(t.start)===0?e.copy(t.start):null;let a=-(t.start.dot(this.normal)+this.constant)/s;return i===!0&&(a<0||a>1)?null:e.copy(t.start).addScaledVector(n,a)}intersectsLine(t){let e=this.distanceToPoint(t.start),i=this.distanceToPoint(t.end);return e<0&&i>0||i<0&&e>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,e){let i=e||Kg.getNormalMatrix(t),n=this.coplanarPoint(oh).applyMatrix4(t),s=this.normal.applyMatrix3(i).normalize();return this.constant=-n.dot(s),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}},Qn=new qe,Jg=new nt(.5,.5),io=new b,Li=class{constructor(t=new ji,e=new ji,i=new ji,n=new ji,s=new ji,a=new ji){this.planes=[t,e,i,n,s,a]}set(t,e,i,n,s,a){let o=this.planes;return o[0].copy(t),o[1].copy(e),o[2].copy(i),o[3].copy(n),o[4].copy(s),o[5].copy(a),this}copy(t){let e=this.planes;for(let i=0;i<6;i++)e[i].copy(t.planes[i]);return this}setFromProjectionMatrix(t,e=2e3,i=!1){let n=this.planes,s=t.elements,a=s[0],o=s[1],l=s[2],c=s[3],h=s[4],u=s[5],p=s[6],d=s[7],m=s[8],f=s[9],x=s[10],g=s[11],v=s[12],_=s[13],M=s[14],T=s[15];if(n[0].setComponents(c-a,d-h,g-m,T-v).normalize(),n[1].setComponents(c+a,d+h,g+m,T+v).normalize(),n[2].setComponents(c+o,d+u,g+f,T+_).normalize(),n[3].setComponents(c-o,d-u,g-f,T-_).normalize(),i)n[4].setComponents(l,p,x,M).normalize(),n[5].setComponents(c-l,d-p,g-x,T-M).normalize();else if(n[4].setComponents(c-l,d-p,g-x,T-M).normalize(),e===gn)n[5].setComponents(c+l,d+p,g+x,T+M).normalize();else{if(e!==jr)throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+e);n[5].setComponents(l,p,x,M).normalize()}return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),Qn.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{let e=t.geometry;e.boundingSphere===null&&e.computeBoundingSphere(),Qn.copy(e.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(Qn)}intersectsSprite(t){Qn.center.set(0,0,0);let e=Jg.distanceTo(t.center);return Qn.radius=.7071067811865476+e,Qn.applyMatrix4(t.matrixWorld),this.intersectsSphere(Qn)}intersectsSphere(t){let e=this.planes,i=t.center,n=-t.radius;for(let s=0;s<6;s++)if(e[s].distanceToPoint(i)<n)return!1;return!0}intersectsBox(t){let e=this.planes;for(let i=0;i<6;i++){let n=e[i];if(io.x=n.normal.x>0?t.max.x:t.min.x,io.y=n.normal.y>0?t.max.y:t.min.y,io.z=n.normal.z>0?t.max.z:t.min.z,n.distanceToPoint(io)<0)return!1}return!0}containsPoint(t){let e=this.planes;for(let i=0;i<6;i++)if(e[i].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},Sp=new Lt,Mo=class r{constructor(){this.coordinateSystem=gn,this._frustums=[],this._count=0}setFromArrayCamera(t){let e=t.cameras,i=this._frustums;for(let n=0;n<e.length;n++){let s=e[n];Sp.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),i[n]===void 0&&(i[n]=new Li),i[n].setFromProjectionMatrix(Sp,s.coordinateSystem,s.reversedDepth)}return this._count=e.length,this}intersectsObject(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsObject(t))return!0;return!1}intersectsSprite(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSprite(t))return!0;return!1}intersectsSphere(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsSphere(t))return!0;return!1}intersectsBox(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].intersectsBox(t))return!0;return!1}containsPoint(t){let e=this._frustums;for(let i=0;i<this._count;i++)if(e[i].containsPoint(t))return!0;return!1}copy(t){this.coordinateSystem=t.coordinateSystem;let e=this._frustums,i=t._frustums;for(let n=0;n<t._count;n++)e[n]===void 0&&(e[n]=new Li),e[n].copy(i[n]);return this._count=t._count,this}clone(){return new r().copy(this)}};var xh=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(t,e,i,n){let s=this.pool,a=this.list;this.index>=s.length&&s.push({start:-1,count:-1,z:-1,index:-1});let o=s[this.index];a.push(o),this.index++,o.start=t,o.count=e,o.z=i,o.index=n}reset(){this.list.length=0,this.index=0}},Ox=new Lt,Bx=new Ot(1,1,1),zx=new Li,kx=new Mo,Gx=new yi,Vx=new qe,Hx=new b,Wx=new b,Xx=new b,jx=new xh,qx=new Ht;var Yx=new b,Zx=new b,Kx=new Lt,Jx=new rr,$x=new qe,Qx=new b,t_=new b;var e_=new b,i_=new b;var n_=new Lt,r_=new rr,s_=new qe,a_=new b;var js=class extends Ge{constructor(t=[],e=301,i,n,s,a,o,l,c,h){super(t,e,i,n,s,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}},ar=class extends Ge{constructor(t,e,i,n,s,a,o,l,c){super(t,e,i,n,s,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var vn=class extends Ge{constructor(t,e,i=1014,n,s,a,o=1003,l=1003,c,h=1026,u=1){if(h!==kn&&h!==1027)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");super({width:t,height:e,depth:u},n,s,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new Yr(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){let e=super.toJSON(t);return this.compareFunction!==null&&(e.compareFunction=this.compareFunction),e}},So=class extends vn{constructor(t,e=1014,i=301,n,s,a=1003,o=1003,l,c=1026){let h={width:t,height:t,depth:1},u=[h,h,h,h,h,h];super(t,t,e,i,n,s,a,o,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(t){this.image=t}},qs=class extends Ge{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}copy(t){return super.copy(t),this.sourceTexture=t.sourceTexture,this}},or=class r extends Kt{constructor(t=1,e=1,i=1,n=1,s=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:e,depth:i,widthSegments:n,heightSegments:s,depthSegments:a};let o=this;n=Math.floor(n),s=Math.floor(s),a=Math.floor(a);let l=[],c=[],h=[],u=[],p=0,d=0;function m(f,x,g,v,_,M,T,y,E,D,L){let I=M/E,B=T/D,O=M/2,j=T/2,H=y/2,z=E+1,W=D+1,X=0,$=0,ht=new b;for(let wt=0;wt<W;wt++){let vt=wt*B-j;for(let yt=0;yt<z;yt++){let it=yt*I-O;ht[f]=it*v,ht[x]=vt*_,ht[g]=H,c.push(ht.x,ht.y,ht.z),ht[f]=0,ht[x]=0,ht[g]=y>0?1:-1,h.push(ht.x,ht.y,ht.z),u.push(yt/E),u.push(1-wt/D),X+=1}}for(let wt=0;wt<D;wt++)for(let vt=0;vt<E;vt++){let yt=p+vt+z*wt,it=p+vt+z*(wt+1),ut=p+(vt+1)+z*(wt+1),lt=p+(vt+1)+z*wt;l.push(yt,it,lt),l.push(it,ut,lt),$+=6}o.addGroup(d,$,L),d+=$,p+=X}m("z","y","x",-1,-1,i,e,t,a,s,0),m("z","y","x",1,-1,i,e,-t,a,s,1),m("x","z","y",1,1,t,i,e,n,a,2),m("x","z","y",1,-1,t,i,-e,n,a,3),m("x","y","z",1,-1,t,e,i,n,s,4),m("x","y","z",-1,-1,t,e,-i,n,s,5),this.setIndex(l),this.setAttribute("position",new _t(c,3)),this.setAttribute("normal",new _t(h,3)),this.setAttribute("uv",new _t(u,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}},bo=class r extends Kt{constructor(t=1,e=1,i=4,n=8,s=1){super(),this.type="CapsuleGeometry",this.parameters={radius:t,height:e,capSegments:i,radialSegments:n,heightSegments:s},e=Math.max(0,e),i=Math.max(1,Math.floor(i)),n=Math.max(3,Math.floor(n)),s=Math.max(1,Math.floor(s));let a=[],o=[],l=[],c=[],h=e/2,u=Math.PI/2*t,p=e,d=2*u+p,m=2*i+s,f=n+1,x=new b,g=new b;for(let v=0;v<=m;v++){let _=0,M=0,T=0,y=0;if(v<=i){let L=v/i,I=L*Math.PI/2;M=-h-t*Math.cos(I),T=t*Math.sin(I),y=-t*Math.cos(I),_=L*u}else if(v<=i+s){let L=(v-i)/s;M=L*e-h,T=t,y=0,_=u+L*p}else{let L=(v-i-s)/i,I=L*Math.PI/2;M=h+t*Math.sin(I),T=t*Math.cos(I),y=t*Math.sin(I),_=u+p+L*u}let E=Math.max(0,Math.min(1,_/d)),D=0;v===0?D=.5/n:v===m&&(D=-.5/n);for(let L=0;L<=n;L++){let I=L/n,B=I*Math.PI*2,O=Math.sin(B),j=Math.cos(B);g.x=-T*j,g.y=M,g.z=T*O,o.push(g.x,g.y,g.z),x.set(-T*j,y,T*O),x.normalize(),l.push(x.x,x.y,x.z),c.push(I+D,E)}if(v>0){let L=(v-1)*f;for(let I=0;I<n;I++){let B=L+I,O=L+I+1,j=v*f+I,H=v*f+I+1;a.push(B,O,j),a.push(O,H,j)}}}this.setIndex(a),this.setAttribute("position",new _t(o,3)),this.setAttribute("normal",new _t(l,3)),this.setAttribute("uv",new _t(c,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.height,t.capSegments,t.radialSegments,t.heightSegments)}},To=class r extends Kt{constructor(t=1,e=32,i=0,n=2*Math.PI){super(),this.type="CircleGeometry",this.parameters={radius:t,segments:e,thetaStart:i,thetaLength:n},e=Math.max(3,e);let s=[],a=[],o=[],l=[],c=new b,h=new nt;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let u=0,p=3;u<=e;u++,p+=3){let d=i+u/e*n;c.x=t*Math.cos(d),c.y=t*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[p]/t+1)/2,h.y=(a[p+1]/t+1)/2,l.push(h.x,h.y)}for(let u=1;u<=e;u++)s.push(u,u+1,0);this.setIndex(s),this.setAttribute("position",new _t(a,3)),this.setAttribute("normal",new _t(o,3)),this.setAttribute("uv",new _t(l,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.segments,t.thetaStart,t.thetaLength)}},Ys=class r extends Kt{constructor(t=1,e=1,i=1,n=32,s=1,a=!1,o=0,l=2*Math.PI){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:e,height:i,radialSegments:n,heightSegments:s,openEnded:a,thetaStart:o,thetaLength:l};let c=this;n=Math.floor(n),s=Math.floor(s);let h=[],u=[],p=[],d=[],m=0,f=[],x=i/2,g=0;function v(_){let M=m,T=new nt,y=new b,E=0,D=_===!0?t:e,L=_===!0?1:-1;for(let B=1;B<=n;B++)u.push(0,x*L,0),p.push(0,L,0),d.push(.5,.5),m++;let I=m;for(let B=0;B<=n;B++){let O=B/n*l+o,j=Math.cos(O),H=Math.sin(O);y.x=D*H,y.y=x*L,y.z=D*j,u.push(y.x,y.y,y.z),p.push(0,L,0),T.x=.5*j+.5,T.y=.5*H*L+.5,d.push(T.x,T.y),m++}for(let B=0;B<n;B++){let O=M+B,j=I+B;_===!0?h.push(j,j+1,O):h.push(j+1,j,O),E+=3}c.addGroup(g,E,_===!0?1:2),g+=E}(function(){let _=new b,M=new b,T=0,y=(e-t)/i;for(let E=0;E<=s;E++){let D=[],L=E/s,I=L*(e-t)+t;for(let B=0;B<=n;B++){let O=B/n,j=O*l+o,H=Math.sin(j),z=Math.cos(j);M.x=I*H,M.y=-L*i+x,M.z=I*z,u.push(M.x,M.y,M.z),_.set(H,y,z).normalize(),p.push(_.x,_.y,_.z),d.push(O,1-L),D.push(m++)}f.push(D)}for(let E=0;E<n;E++)for(let D=0;D<s;D++){let L=f[D][E],I=f[D+1][E],B=f[D+1][E+1],O=f[D][E+1];(t>0||D!==0)&&(h.push(L,I,O),T+=3),(e>0||D!==s-1)&&(h.push(I,B,O),T+=3)}c.addGroup(g,T,0),g+=T})(),a===!1&&(t>0&&v(!0),e>0&&v(!1)),this.setIndex(h),this.setAttribute("position",new _t(u,3)),this.setAttribute("normal",new _t(p,3)),this.setAttribute("uv",new _t(d,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},wo=class r extends Ys{constructor(t=1,e=1,i=32,n=1,s=!1,a=0,o=2*Math.PI){super(0,t,e,i,n,s,a,o),this.type="ConeGeometry",this.parameters={radius:t,height:e,radialSegments:i,heightSegments:n,openEnded:s,thetaStart:a,thetaLength:o}}static fromJSON(t){return new r(t.radius,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}},On=class r extends Kt{constructor(t=[],e=[],i=1,n=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:e,radius:i,detail:n};let s=[],a=[];function o(d,m,f,x){let g=x+1,v=[];for(let _=0;_<=g;_++){v[_]=[];let M=d.clone().lerp(f,_/g),T=m.clone().lerp(f,_/g),y=g-_;for(let E=0;E<=y;E++)v[_][E]=E===0&&_===g?M:M.clone().lerp(T,E/y)}for(let _=0;_<g;_++)for(let M=0;M<2*(g-_)-1;M++){let T=Math.floor(M/2);M%2==0?(l(v[_][T+1]),l(v[_+1][T]),l(v[_][T])):(l(v[_][T+1]),l(v[_+1][T+1]),l(v[_+1][T]))}}function l(d){s.push(d.x,d.y,d.z)}function c(d,m){let f=3*d;m.x=t[f+0],m.y=t[f+1],m.z=t[f+2]}function h(d,m,f,x){x<0&&d.x===1&&(a[m]=d.x-1),f.x===0&&f.z===0&&(a[m]=x/2/Math.PI+.5)}function u(d){return Math.atan2(d.z,-d.x)}function p(d){return Math.atan2(-d.y,Math.sqrt(d.x*d.x+d.z*d.z))}(function(d){let m=new b,f=new b,x=new b;for(let g=0;g<e.length;g+=3)c(e[g+0],m),c(e[g+1],f),c(e[g+2],x),o(m,f,x,d)})(n),(function(d){let m=new b;for(let f=0;f<s.length;f+=3)m.x=s[f+0],m.y=s[f+1],m.z=s[f+2],m.normalize().multiplyScalar(d),s[f+0]=m.x,s[f+1]=m.y,s[f+2]=m.z})(i),(function(){let d=new b;for(let m=0;m<s.length;m+=3){d.x=s[m+0],d.y=s[m+1],d.z=s[m+2];let f=u(d)/2/Math.PI+.5,x=p(d)/Math.PI+.5;a.push(f,1-x)}(function(){let m=new b,f=new b,x=new b,g=new b,v=new nt,_=new nt,M=new nt;for(let T=0,y=0;T<s.length;T+=9,y+=6){m.set(s[T+0],s[T+1],s[T+2]),f.set(s[T+3],s[T+4],s[T+5]),x.set(s[T+6],s[T+7],s[T+8]),v.set(a[y+0],a[y+1]),_.set(a[y+2],a[y+3]),M.set(a[y+4],a[y+5]),g.copy(m).add(f).add(x).divideScalar(3);let E=u(g);h(v,y+0,m,E),h(_,y+2,f,E),h(M,y+4,x,E)}})(),(function(){for(let m=0;m<a.length;m+=6){let f=a[m+0],x=a[m+2],g=a[m+4],v=Math.max(f,x,g),_=Math.min(f,x,g);v>.9&&_<.1&&(f<.2&&(a[m+0]+=1),x<.2&&(a[m+2]+=1),g<.2&&(a[m+4]+=1))}})()})(),this.setAttribute("position",new _t(s,3)),this.setAttribute("normal",new _t(s.slice(),3)),this.setAttribute("uv",new _t(a,2)),n===0?this.computeVertexNormals():this.normalizeNormals()}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.vertices,t.indices,t.radius,t.detail)}},Ao=class r extends On{constructor(t=1,e=0){let i=(1+Math.sqrt(5))/2,n=1/i;super([-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-n,-i,0,-n,i,0,n,-i,0,n,i,-n,-i,0,-n,i,0,n,-i,0,n,i,0,-i,0,-n,i,0,-n,-i,0,n,i,0,n],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9],t,e),this.type="DodecahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},no=new b,ro=new b,lh=new b,so=new dn,Eo=class extends Kt{constructor(t=null,e=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:t,thresholdAngle:e},t!==null){let n=Math.pow(10,4),s=Math.cos(po*e),a=t.getIndex(),o=t.getAttribute("position"),l=a?a.count:o.count,c=[0,0,0],h=["a","b","c"],u=new Array(3),p={},d=[];for(let m=0;m<l;m+=3){a?(c[0]=a.getX(m),c[1]=a.getX(m+1),c[2]=a.getX(m+2)):(c[0]=m,c[1]=m+1,c[2]=m+2);let{a:f,b:x,c:g}=so;if(f.fromBufferAttribute(o,c[0]),x.fromBufferAttribute(o,c[1]),g.fromBufferAttribute(o,c[2]),so.getNormal(lh),u[0]=`${Math.round(f.x*n)},${Math.round(f.y*n)},${Math.round(f.z*n)}`,u[1]=`${Math.round(x.x*n)},${Math.round(x.y*n)},${Math.round(x.z*n)}`,u[2]=`${Math.round(g.x*n)},${Math.round(g.y*n)},${Math.round(g.z*n)}`,u[0]!==u[1]&&u[1]!==u[2]&&u[2]!==u[0])for(let v=0;v<3;v++){let _=(v+1)%3,M=u[v],T=u[_],y=so[h[v]],E=so[h[_]],D=`${M}_${T}`,L=`${T}_${M}`;L in p&&p[L]?(lh.dot(p[L].normal)<=s&&(d.push(y.x,y.y,y.z),d.push(E.x,E.y,E.z)),p[L]=null):D in p||(p[D]={index0:c[v],index1:c[_],normal:lh.clone()})}}for(let m in p)if(p[m]){let{index0:f,index1:x}=p[m];no.fromBufferAttribute(o,f),ro.fromBufferAttribute(o,x),d.push(no.x,no.y,no.z),d.push(ro.x,ro.y,ro.z)}this.setAttribute("position",new _t(d,3))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}},fi=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){At("Curve: .getPoint() not implemented.")}getPointAt(t,e){let i=this.getUtoTmapping(t);return this.getPoint(i,e)}getPoints(t=5){let e=[];for(let i=0;i<=t;i++)e.push(this.getPoint(i/t));return e}getSpacedPoints(t=5){let e=[];for(let i=0;i<=t;i++)e.push(this.getPointAt(i/t));return e}getLength(){let t=this.getLengths();return t[t.length-1]}getLengths(t=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===t+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let e=[],i,n=this.getPoint(0),s=0;e.push(0);for(let a=1;a<=t;a++)i=this.getPoint(a/t),s+=i.distanceTo(n),e.push(s),n=i;return this.cacheArcLengths=e,e}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(t,e=null){let i=this.getLengths(),n=0,s=i.length,a;a=e||t*i[s-1];let o,l=0,c=s-1;for(;l<=c;)if(n=Math.floor(l+(c-l)/2),o=i[n]-a,o<0)l=n+1;else{if(!(o>0)){c=n;break}c=n-1}if(n=c,i[n]===a)return n/(s-1);let h=i[n];return(n+(a-h)/(i[n+1]-h))/(s-1)}getTangent(t,e){let n=t-1e-4,s=t+1e-4;n<0&&(n=0),s>1&&(s=1);let a=this.getPoint(n),o=this.getPoint(s),l=e||(a.isVector2?new nt:new b);return l.copy(o).sub(a).normalize(),l}getTangentAt(t,e){let i=this.getUtoTmapping(t);return this.getTangent(i,e)}computeFrenetFrames(t,e=!1){let i=new b,n=[],s=[],a=[],o=new b,l=new Lt;for(let d=0;d<=t;d++){let m=d/t;n[d]=this.getTangentAt(m,new b)}s[0]=new b,a[0]=new b;let c=Number.MAX_VALUE,h=Math.abs(n[0].x),u=Math.abs(n[0].y),p=Math.abs(n[0].z);h<=c&&(c=h,i.set(1,0,0)),u<=c&&(c=u,i.set(0,1,0)),p<=c&&i.set(0,0,1),o.crossVectors(n[0],i).normalize(),s[0].crossVectors(n[0],o),a[0].crossVectors(n[0],s[0]);for(let d=1;d<=t;d++){if(s[d]=s[d-1].clone(),a[d]=a[d-1].clone(),o.crossVectors(n[d-1],n[d]),o.length()>Number.EPSILON){o.normalize();let m=Math.acos(Gt(n[d-1].dot(n[d]),-1,1));s[d].applyMatrix4(l.makeRotationAxis(o,m))}a[d].crossVectors(n[d],s[d])}if(e===!0){let d=Math.acos(Gt(s[0].dot(s[t]),-1,1));d/=t,n[0].dot(o.crossVectors(s[0],s[t]))>0&&(d=-d);for(let m=1;m<=t;m++)s[m].applyMatrix4(l.makeRotationAxis(n[m],d*m)),a[m].crossVectors(n[m],s[m])}return{tangents:n,normals:s,binormals:a}}clone(){return new this.constructor().copy(this)}copy(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}toJSON(){let t={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return t.arcLengthDivisions=this.arcLengthDivisions,t.type=this.type,t}fromJSON(t){return this.arcLengthDivisions=t.arcLengthDivisions,this}},Kr=class extends fi{constructor(t=0,e=0,i=1,n=1,s=0,a=2*Math.PI,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=t,this.aY=e,this.xRadius=i,this.yRadius=n,this.aStartAngle=s,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(t,e=new nt){let i=e,n=2*Math.PI,s=this.aEndAngle-this.aStartAngle,a=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=n;for(;s>n;)s-=n;s<Number.EPSILON&&(s=a?0:n),this.aClockwise!==!0||a||(s===n?s=-n:s-=n);let o=this.aStartAngle+t*s,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),p=l-this.aX,d=c-this.aY;l=p*h-d*u+this.aX,c=p*u+d*h+this.aY}return i.set(l,c)}copy(t){return super.copy(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}toJSON(){let t=super.toJSON();return t.aX=this.aX,t.aY=this.aY,t.xRadius=this.xRadius,t.yRadius=this.yRadius,t.aStartAngle=this.aStartAngle,t.aEndAngle=this.aEndAngle,t.aClockwise=this.aClockwise,t.aRotation=this.aRotation,t}fromJSON(t){return super.fromJSON(t),this.aX=t.aX,this.aY=t.aY,this.xRadius=t.xRadius,this.yRadius=t.yRadius,this.aStartAngle=t.aStartAngle,this.aEndAngle=t.aEndAngle,this.aClockwise=t.aClockwise,this.aRotation=t.aRotation,this}},Co=class extends Kr{constructor(t,e,i,n,s,a){super(t,e,i,i,n,s,a),this.isArcCurve=!0,this.type="ArcCurve"}};function Eu(){let r=0,t=0,e=0,i=0;function n(s,a,o,l){r=s,t=o,e=-3*s+3*a-2*o-l,i=2*s-2*a+o+l}return{initCatmullRom:function(s,a,o,l,c){n(a,o,c*(o-s),c*(l-a))},initNonuniformCatmullRom:function(s,a,o,l,c,h,u){let p=(a-s)/c-(o-s)/(c+h)+(o-a)/h,d=(o-a)/h-(l-a)/(h+u)+(l-o)/u;p*=h,d*=h,n(a,o,p,d)},calc:function(s){let a=s*s;return r+t*s+e*a+i*(a*s)}}}var bp=new b,Tp=new b,ch=new Eu,hh=new Eu,uh=new Eu,Ro=class extends fi{constructor(t=[],e=!1,i="centripetal",n=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=t,this.closed=e,this.curveType=i,this.tension=n}getPoint(t,e=new b){let i=e,n=this.points,s=n.length,a=(s-(this.closed?0:1))*t,o,l,c=Math.floor(a),h=a-c;this.closed?c+=c>0?0:(Math.floor(Math.abs(c)/s)+1)*s:h===0&&c===s-1&&(c=s-2,h=1),this.closed||c>0?o=n[(c-1)%s]:(Tp.subVectors(n[0],n[1]).add(n[0]),o=Tp);let u=n[c%s],p=n[(c+1)%s];if(this.closed||c+2<s?l=n[(c+2)%s]:(bp.subVectors(n[s-1],n[s-2]).add(n[s-1]),l=bp),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,m=Math.pow(o.distanceToSquared(u),d),f=Math.pow(u.distanceToSquared(p),d),x=Math.pow(p.distanceToSquared(l),d);f<1e-4&&(f=1),m<1e-4&&(m=f),x<1e-4&&(x=f),ch.initNonuniformCatmullRom(o.x,u.x,p.x,l.x,m,f,x),hh.initNonuniformCatmullRom(o.y,u.y,p.y,l.y,m,f,x),uh.initNonuniformCatmullRom(o.z,u.z,p.z,l.z,m,f,x)}else this.curveType==="catmullrom"&&(ch.initCatmullRom(o.x,u.x,p.x,l.x,this.tension),hh.initCatmullRom(o.y,u.y,p.y,l.y,this.tension),uh.initCatmullRom(o.z,u.z,p.z,l.z,this.tension));return i.set(ch.calc(h),hh.calc(h),uh.calc(h)),i}copy(t){super.copy(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let n=t.points[e];this.points.push(n.clone())}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,i=this.points.length;e<i;e++){let n=this.points[e];t.points.push(n.toArray())}return t.closed=this.closed,t.curveType=this.curveType,t.tension=this.tension,t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let n=t.points[e];this.points.push(new b().fromArray(n))}return this.closed=t.closed,this.curveType=t.curveType,this.tension=t.tension,this}};function wp(r,t,e,i,n){let s=.5*(i-t),a=.5*(n-e),o=r*r;return(2*e-2*i+s+a)*(r*o)+(-3*e+3*i-2*s-a)*o+s*r+e}function Ls(r,t,e,i){return(function(n,s){let a=1-n;return a*a*s})(r,t)+(function(n,s){return 2*(1-n)*n*s})(r,e)+(function(n,s){return n*n*s})(r,i)}function Ds(r,t,e,i,n){return(function(s,a){let o=1-s;return o*o*o*a})(r,t)+(function(s,a){let o=1-s;return 3*o*o*s*a})(r,e)+(function(s,a){return 3*(1-s)*s*s*a})(r,i)+(function(s,a){return s*s*s*a})(r,n)}var Zs=class extends fi{constructor(t=new nt,e=new nt,i=new nt,n=new nt){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=t,this.v1=e,this.v2=i,this.v3=n}getPoint(t,e=new nt){let i=e,n=this.v0,s=this.v1,a=this.v2,o=this.v3;return i.set(Ds(t,n.x,s.x,a.x,o.x),Ds(t,n.y,s.y,a.y,o.y)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Po=class extends fi{constructor(t=new b,e=new b,i=new b,n=new b){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=t,this.v1=e,this.v2=i,this.v3=n}getPoint(t,e=new b){let i=e,n=this.v0,s=this.v1,a=this.v2,o=this.v3;return i.set(Ds(t,n.x,s.x,a.x,o.x),Ds(t,n.y,s.y,a.y,o.y),Ds(t,n.z,s.z,a.z,o.z)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this.v3.copy(t.v3),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t.v3=this.v3.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this.v3.fromArray(t.v3),this}},Ks=class extends fi{constructor(t=new nt,e=new nt){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=t,this.v2=e}getPoint(t,e=new nt){let i=e;return t===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(t).add(this.v1)),i}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new nt){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Io=class extends fi{constructor(t=new b,e=new b){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=t,this.v2=e}getPoint(t,e=new b){let i=e;return t===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(t).add(this.v1)),i}getPointAt(t,e){return this.getPoint(t,e)}getTangent(t,e=new b){return e.subVectors(this.v2,this.v1).normalize()}getTangentAt(t,e){return this.getTangent(t,e)}copy(t){return super.copy(t),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Js=class extends fi{constructor(t=new nt,e=new nt,i=new nt){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=t,this.v1=e,this.v2=i}getPoint(t,e=new nt){let i=e,n=this.v0,s=this.v1,a=this.v2;return i.set(Ls(t,n.x,s.x,a.x),Ls(t,n.y,s.y,a.y)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},$s=class extends fi{constructor(t=new b,e=new b,i=new b){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=t,this.v1=e,this.v2=i}getPoint(t,e=new b){let i=e,n=this.v0,s=this.v1,a=this.v2;return i.set(Ls(t,n.x,s.x,a.x),Ls(t,n.y,s.y,a.y),Ls(t,n.z,s.z,a.z)),i}copy(t){return super.copy(t),this.v0.copy(t.v0),this.v1.copy(t.v1),this.v2.copy(t.v2),this}toJSON(){let t=super.toJSON();return t.v0=this.v0.toArray(),t.v1=this.v1.toArray(),t.v2=this.v2.toArray(),t}fromJSON(t){return super.fromJSON(t),this.v0.fromArray(t.v0),this.v1.fromArray(t.v1),this.v2.fromArray(t.v2),this}},Qs=class extends fi{constructor(t=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=t}getPoint(t,e=new nt){let i=e,n=this.points,s=(n.length-1)*t,a=Math.floor(s),o=s-a,l=n[a===0?a:a-1],c=n[a],h=n[a>n.length-2?n.length-1:a+1],u=n[a>n.length-3?n.length-1:a+2];return i.set(wp(o,l.x,c.x,h.x,u.x),wp(o,l.y,c.y,h.y,u.y)),i}copy(t){super.copy(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let n=t.points[e];this.points.push(n.clone())}return this}toJSON(){let t=super.toJSON();t.points=[];for(let e=0,i=this.points.length;e<i;e++){let n=this.points[e];t.points.push(n.toArray())}return t}fromJSON(t){super.fromJSON(t),this.points=[];for(let e=0,i=t.points.length;e<i;e++){let n=t.points[e];this.points.push(new nt().fromArray(n))}return this}},Lo=Object.freeze({__proto__:null,ArcCurve:Co,CatmullRomCurve3:Ro,CubicBezierCurve:Zs,CubicBezierCurve3:Po,EllipseCurve:Kr,LineCurve:Ks,LineCurve3:Io,QuadraticBezierCurve:Js,QuadraticBezierCurve3:$s,SplineCurve:Qs}),Do=class extends fi{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(t){this.curves.push(t)}closePath(){let t=this.curves[0].getPoint(0),e=this.curves[this.curves.length-1].getPoint(1);if(!t.equals(e)){let i=t.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new Lo[i](e,t))}return this}getPoint(t,e){let i=t*this.getLength(),n=this.getCurveLengths(),s=0;for(;s<n.length;){if(n[s]>=i){let a=n[s]-i,o=this.curves[s],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,e)}s++}return null}getLength(){let t=this.getCurveLengths();return t[t.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let t=[],e=0;for(let i=0,n=this.curves.length;i<n;i++)e+=this.curves[i].getLength(),t.push(e);return this.cacheLengths=t,t}getSpacedPoints(t=40){let e=[];for(let i=0;i<=t;i++)e.push(this.getPoint(i/t));return this.autoClose&&e.push(e[0]),e}getPoints(t=12){let e=[],i;for(let n=0,s=this.curves;n<s.length;n++){let a=s[n],o=a.isEllipseCurve?2*t:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?t*a.points.length:t,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];i&&i.equals(h)||(e.push(h),i=h)}}return this.autoClose&&e.length>1&&!e[e.length-1].equals(e[0])&&e.push(e[0]),e}copy(t){super.copy(t),this.curves=[];for(let e=0,i=t.curves.length;e<i;e++){let n=t.curves[e];this.curves.push(n.clone())}return this.autoClose=t.autoClose,this}toJSON(){let t=super.toJSON();t.autoClose=this.autoClose,t.curves=[];for(let e=0,i=this.curves.length;e<i;e++){let n=this.curves[e];t.curves.push(n.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.autoClose=t.autoClose,this.curves=[];for(let e=0,i=t.curves.length;e<i;e++){let n=t.curves[e];this.curves.push(new Lo[n.type]().fromJSON(n))}return this}},ta=class extends Do{constructor(t){super(),this.type="Path",this.currentPoint=new nt,t&&this.setFromPoints(t)}setFromPoints(t){this.moveTo(t[0].x,t[0].y);for(let e=1,i=t.length;e<i;e++)this.lineTo(t[e].x,t[e].y);return this}moveTo(t,e){return this.currentPoint.set(t,e),this}lineTo(t,e){let i=new Ks(this.currentPoint.clone(),new nt(t,e));return this.curves.push(i),this.currentPoint.set(t,e),this}quadraticCurveTo(t,e,i,n){let s=new Js(this.currentPoint.clone(),new nt(t,e),new nt(i,n));return this.curves.push(s),this.currentPoint.set(i,n),this}bezierCurveTo(t,e,i,n,s,a){let o=new Zs(this.currentPoint.clone(),new nt(t,e),new nt(i,n),new nt(s,a));return this.curves.push(o),this.currentPoint.set(s,a),this}splineThru(t){let e=[this.currentPoint.clone()].concat(t),i=new Qs(e);return this.curves.push(i),this.currentPoint.copy(t[t.length-1]),this}arc(t,e,i,n,s,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(t+o,e+l,i,n,s,a),this}absarc(t,e,i,n,s,a){return this.absellipse(t,e,i,i,n,s,a),this}ellipse(t,e,i,n,s,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(t+c,e+h,i,n,s,a,o,l),this}absellipse(t,e,i,n,s,a,o,l){let c=new Kr(t,e,i,n,s,a,o,l);if(this.curves.length>0){let u=c.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(t){return super.copy(t),this.currentPoint.copy(t.currentPoint),this}toJSON(){let t=super.toJSON();return t.currentPoint=this.currentPoint.toArray(),t}fromJSON(t){return super.fromJSON(t),this.currentPoint.fromArray(t.currentPoint),this}},ea=class extends ta{constructor(t){super(t),this.uuid=fn(),this.type="Shape",this.holes=[]}getPointsHoles(t){let e=[];for(let i=0,n=this.holes.length;i<n;i++)e[i]=this.holes[i].getPoints(t);return e}extractPoints(t){return{shape:this.getPoints(t),holes:this.getPointsHoles(t)}}copy(t){super.copy(t),this.holes=[];for(let e=0,i=t.holes.length;e<i;e++){let n=t.holes[e];this.holes.push(n.clone())}return this}toJSON(){let t=super.toJSON();t.uuid=this.uuid,t.holes=[];for(let e=0,i=this.holes.length;e<i;e++){let n=this.holes[e];t.holes.push(n.toJSON())}return t}fromJSON(t){super.fromJSON(t),this.uuid=t.uuid,this.holes=[];for(let e=0,i=t.holes.length;e<i;e++){let n=t.holes[e];this.holes.push(new ta().fromJSON(n))}return this}};function $g(r,t,e=2){let i=t&&t.length,n=i?t[0]*e:r.length,s=Ap(r,0,n,e,!0),a=[];if(!s||s.next===s.prev)return a;let o,l,c;if(i&&(s=(function(h,u,p,d){let m=[];for(let f=0,x=u.length;f<x;f++){let g=Ap(h,u[f]*d,f<x-1?u[f+1]*d:h.length,d,!1);g===g.next&&(g.steiner=!0),m.push(a0(g))}m.sort(n0);for(let f=0;f<m.length;f++)p=r0(m[f],p);return p})(r,t,s,e)),r.length>80*e){o=r[0],l=r[1];let h=o,u=l;for(let p=e;p<n;p+=e){let d=r[p],m=r[p+1];d<o&&(o=d),m<l&&(l=m),d>h&&(h=d),m>u&&(u=m)}c=Math.max(h-o,u-l),c=c!==0?32767/c:0}return ia(s,a,e,o,l,c,0),a}function Ap(r,t,e,i,n){let s;if(n===(function(a,o,l,c){let h=0;for(let u=o,p=l-c;u<l;u+=c)h+=(a[p]-a[u])*(a[u+1]+a[p+1]),p=u;return h})(r,t,e,i)>0)for(let a=t;a<e;a+=i)s=Ep(a/i|0,r[a],r[a+1],s);else for(let a=e-i;a>=t;a-=i)s=Ep(a/i|0,r[a],r[a+1],s);return s&&Jr(s,s.next)&&(ra(s),s=s.next),s}function lr(r,t){if(!r)return r;t||(t=r);let e,i=r;do if(e=!1,i.steiner||!Jr(i,i.next)&&ve(i.prev,i,i.next)!==0)i=i.next;else{if(ra(i),i=t=i.prev,i===i.next)break;e=!0}while(e||i!==t);return t}function ia(r,t,e,i,n,s,a){if(!r)return;!a&&s&&(function(l,c,h,u){let p=l;do p.z===0&&(p.z=_h(p.x,p.y,c,h,u)),p.prevZ=p.prev,p.nextZ=p.next,p=p.next;while(p!==l);p.prevZ.nextZ=null,p.prevZ=null,(function(d){let m,f=1;do{let x,g=d;d=null;let v=null;for(m=0;g;){m++;let _=g,M=0;for(let y=0;y<f&&(M++,_=_.nextZ,_);y++);let T=f;for(;M>0||T>0&&_;)M!==0&&(T===0||!_||g.z<=_.z)?(x=g,g=g.nextZ,M--):(x=_,_=_.nextZ,T--),v?v.nextZ=x:d=x,x.prevZ=v,v=x;g=_}v.nextZ=null,f*=2}while(m>1)})(p)})(r,i,n,s);let o=r;for(;r.prev!==r.next;){let l=r.prev,c=r.next;if(s?t0(r,i,n,s):Qg(r))t.push(l.i,r.i,c.i),ra(r),r=c.next,o=c.next;else if((r=c)===o){a?a===1?ia(r=e0(lr(r),t),t,e,i,n,s,2):a===2&&i0(r,t,e,i,n,s):ia(lr(r),t,e,i,n,s,1);break}}}function Qg(r){let t=r.prev,e=r,i=r.next;if(ve(t,e,i)>=0)return!1;let n=t.x,s=e.x,a=i.x,o=t.y,l=e.y,c=i.y,h=Math.min(n,s,a),u=Math.min(o,l,c),p=Math.max(n,s,a),d=Math.max(o,l,c),m=i.next;for(;m!==t;){if(m.x>=h&&m.x<=p&&m.y>=u&&m.y<=d&&Is(n,o,s,l,a,c,m.x,m.y)&&ve(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function t0(r,t,e,i){let n=r.prev,s=r,a=r.next;if(ve(n,s,a)>=0)return!1;let o=n.x,l=s.x,c=a.x,h=n.y,u=s.y,p=a.y,d=Math.min(o,l,c),m=Math.min(h,u,p),f=Math.max(o,l,c),x=Math.max(h,u,p),g=_h(d,m,t,e,i),v=_h(f,x,t,e,i),_=r.prevZ,M=r.nextZ;for(;_&&_.z>=g&&M&&M.z<=v;){if(_.x>=d&&_.x<=f&&_.y>=m&&_.y<=x&&_!==n&&_!==a&&Is(o,h,l,u,c,p,_.x,_.y)&&ve(_.prev,_,_.next)>=0||(_=_.prevZ,M.x>=d&&M.x<=f&&M.y>=m&&M.y<=x&&M!==n&&M!==a&&Is(o,h,l,u,c,p,M.x,M.y)&&ve(M.prev,M,M.next)>=0))return!1;M=M.nextZ}for(;_&&_.z>=g;){if(_.x>=d&&_.x<=f&&_.y>=m&&_.y<=x&&_!==n&&_!==a&&Is(o,h,l,u,c,p,_.x,_.y)&&ve(_.prev,_,_.next)>=0)return!1;_=_.prevZ}for(;M&&M.z<=v;){if(M.x>=d&&M.x<=f&&M.y>=m&&M.y<=x&&M!==n&&M!==a&&Is(o,h,l,u,c,p,M.x,M.y)&&ve(M.prev,M,M.next)>=0)return!1;M=M.nextZ}return!0}function e0(r,t){let e=r;do{let i=e.prev,n=e.next.next;!Jr(i,n)&&Sf(i,e,e.next,n)&&na(i,n)&&na(n,i)&&(t.push(i.i,e.i,n.i),ra(e),ra(e.next),e=r=n),e=e.next}while(e!==r);return lr(e)}function i0(r,t,e,i,n,s){let a=r;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&o0(a,o)){let l=bf(a,o);return a=lr(a,a.next),l=lr(l,l.next),ia(a,t,e,i,n,s,0),void ia(l,t,e,i,n,s,0)}o=o.next}a=a.next}while(a!==r)}function n0(r,t){let e=r.x-t.x;return e===0&&(e=r.y-t.y,e===0)&&(e=(r.next.y-r.y)/(r.next.x-r.x)-(t.next.y-t.y)/(t.next.x-t.x)),e}function r0(r,t){let e=(function(n,s){let a=s,o=n.x,l=n.y,c,h=-1/0;if(Jr(n,a))return a;do{if(Jr(n,a.next))return a.next;if(l<=a.y&&l>=a.next.y&&a.next.y!==a.y){let f=a.x+(l-a.y)*(a.next.x-a.x)/(a.next.y-a.y);if(f<=o&&f>h&&(h=f,c=a.x<a.next.x?a:a.next,f===o))return c}a=a.next}while(a!==s);if(!c)return null;let u=c,p=c.x,d=c.y,m=1/0;a=c;do{if(o>=a.x&&a.x>=p&&o!==a.x&&Mf(l<d?o:h,l,p,d,l<d?h:o,l,a.x,a.y)){let f=Math.abs(l-a.y)/(o-a.x);na(a,n)&&(f<m||f===m&&(a.x>c.x||a.x===c.x&&s0(c,a)))&&(c=a,m=f)}a=a.next}while(a!==u);return c})(r,t);if(!e)return t;let i=bf(e,r);return lr(i,i.next),lr(e,e.next)}function s0(r,t){return ve(r.prev,r,t.prev)<0&&ve(t.next,r,r.next)<0}function _h(r,t,e,i,n){return(r=1431655765&((r=858993459&((r=252645135&((r=16711935&((r=(r-e)*n|0)|r<<8))|r<<4))|r<<2))|r<<1))|(t=1431655765&((t=858993459&((t=252645135&((t=16711935&((t=(t-i)*n|0)|t<<8))|t<<4))|t<<2))|t<<1))<<1}function a0(r){let t=r,e=r;do(t.x<e.x||t.x===e.x&&t.y<e.y)&&(e=t),t=t.next;while(t!==r);return e}function Mf(r,t,e,i,n,s,a,o){return(n-a)*(t-o)>=(r-a)*(s-o)&&(r-a)*(i-o)>=(e-a)*(t-o)&&(e-a)*(s-o)>=(n-a)*(i-o)}function Is(r,t,e,i,n,s,a,o){return!(r===a&&t===o)&&Mf(r,t,e,i,n,s,a,o)}function o0(r,t){return r.next.i!==t.i&&r.prev.i!==t.i&&!(function(e,i){let n=e;do{if(n.i!==e.i&&n.next.i!==e.i&&n.i!==i.i&&n.next.i!==i.i&&Sf(n,n.next,e,i))return!0;n=n.next}while(n!==e);return!1})(r,t)&&(na(r,t)&&na(t,r)&&(function(e,i){let n=e,s=!1,a=(e.x+i.x)/2,o=(e.y+i.y)/2;do n.y>o!=n.next.y>o&&n.next.y!==n.y&&a<(n.next.x-n.x)*(o-n.y)/(n.next.y-n.y)+n.x&&(s=!s),n=n.next;while(n!==e);return s})(r,t)&&(ve(r.prev,r,t.prev)||ve(r,t.prev,t))||Jr(r,t)&&ve(r.prev,r,r.next)>0&&ve(t.prev,t,t.next)>0)}function ve(r,t,e){return(t.y-r.y)*(e.x-t.x)-(t.x-r.x)*(e.y-t.y)}function Jr(r,t){return r.x===t.x&&r.y===t.y}function Sf(r,t,e,i){let n=oo(ve(r,t,e)),s=oo(ve(r,t,i)),a=oo(ve(e,i,r)),o=oo(ve(e,i,t));return n!==s&&a!==o||!(n!==0||!ao(r,e,t))||!(s!==0||!ao(r,i,t))||!(a!==0||!ao(e,r,i))||!(o!==0||!ao(e,t,i))}function ao(r,t,e){return t.x<=Math.max(r.x,e.x)&&t.x>=Math.min(r.x,e.x)&&t.y<=Math.max(r.y,e.y)&&t.y>=Math.min(r.y,e.y)}function oo(r){return r>0?1:r<0?-1:0}function na(r,t){return ve(r.prev,r,r.next)<0?ve(r,t,r.next)>=0&&ve(r,r.prev,t)>=0:ve(r,t,r.prev)<0||ve(r,r.next,t)<0}function bf(r,t){let e=yh(r.i,r.x,r.y),i=yh(t.i,t.x,t.y),n=r.next,s=t.prev;return r.next=t,t.prev=r,e.next=n,n.prev=e,i.next=e,e.prev=i,s.next=i,i.prev=s,i}function Ep(r,t,e,i){let n=yh(r,t,e);return i?(n.next=i.next,n.prev=i,i.next.prev=n,i.next=n):(n.prev=n,n.next=n),n}function ra(r){r.next.prev=r.prev,r.prev.next=r.next,r.prevZ&&(r.prevZ.nextZ=r.nextZ),r.nextZ&&(r.nextZ.prevZ=r.prevZ)}function yh(r,t,e){return{i:r,x:t,y:e,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}var Mh=class{static triangulate(t,e,i=2){return $g(t,e,i)}},Yi=class r{static area(t){let e=t.length,i=0;for(let n=e-1,s=0;s<e;n=s++)i+=t[n].x*t[s].y-t[s].x*t[n].y;return .5*i}static isClockWise(t){return r.area(t)<0}static triangulateShape(t,e){let i=[],n=[],s=[];Cp(t),Rp(i,t);let a=t.length;e.forEach(Cp);for(let l=0;l<e.length;l++)n.push(a),a+=e[l].length,Rp(i,e[l]);let o=Mh.triangulate(i,n);for(let l=0;l<o.length;l+=3)s.push(o.slice(l,l+3));return s}};function Cp(r){let t=r.length;t>2&&r[t-1].equals(r[0])&&r.pop()}function Rp(r,t){for(let e=0;e<t.length;e++)r.push(t[e].x),r.push(t[e].y)}var Uo=class r extends Kt{constructor(t=new ea([new nt(.5,.5),new nt(-.5,.5),new nt(-.5,-.5),new nt(.5,-.5)]),e={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:t,options:e},t=Array.isArray(t)?t:[t];let i=this,n=[],s=[];for(let o=0,l=t.length;o<l;o++)a(t[o]);function a(o){let l=[],c=e.curveSegments!==void 0?e.curveSegments:12,h=e.steps!==void 0?e.steps:1,u=e.depth!==void 0?e.depth:1,p=e.bevelEnabled===void 0||e.bevelEnabled,d=e.bevelThickness!==void 0?e.bevelThickness:.2,m=e.bevelSize!==void 0?e.bevelSize:d-.1,f=e.bevelOffset!==void 0?e.bevelOffset:0,x=e.bevelSegments!==void 0?e.bevelSegments:3,g=e.extrudePath,v=e.UVGenerator!==void 0?e.UVGenerator:l0,_,M,T,y,E,D=!1;if(g){_=g.getSpacedPoints(h),D=!0,p=!1;let R=!!g.isCatmullRomCurve3&&g.closed;M=g.computeFrenetFrames(h,R),T=new b,y=new b,E=new b}p||(x=0,d=0,m=0,f=0);let L=o.extractPoints(c),I=L.shape,B=L.holes;if(!Yi.isClockWise(I)){I=I.reverse();for(let R=0,F=B.length;R<F;R++){let S=B[R];Yi.isClockWise(S)&&(B[R]=S.reverse())}}function O(R){let F=10000000000000001e-36,S=R[0];for(let N=1;N<=R.length;N++){let U=N%R.length,C=R[U],V=C.x-S.x,q=C.y-S.y,Z=V*V+q*q,st=Math.max(Math.abs(C.x),Math.abs(C.y),Math.abs(S.x),Math.abs(S.y));Z<=F*st*st?(R.splice(U,1),N--):S=C}}O(I),B.forEach(O);let j=B.length,H=I;for(let R=0;R<j;R++){let F=B[R];I=I.concat(F)}function z(R,F,S){return F||Et("ExtrudeGeometry: vec does not exist"),R.clone().addScaledVector(F,S)}let W=I.length;function X(R,F,S){let N,U,C,V=R.x-F.x,q=R.y-F.y,Z=S.x-R.x,st=S.y-R.y,Mt=V*V+q*q,St=V*st-q*Z;if(Math.abs(St)>Number.EPSILON){let dt=Math.sqrt(Mt),Rt=Math.sqrt(Z*Z+st*st),et=F.x-q/dt,at=F.y+V/dt,rt=((S.x-st/Rt-et)*st-(S.y+Z/Rt-at)*Z)/(V*st-q*Z);N=et+V*rt-R.x,U=at+q*rt-R.y;let mt=N*N+U*U;if(mt<=2)return new nt(N,U);C=Math.sqrt(mt/2)}else{let dt=!1;V>Number.EPSILON?Z>Number.EPSILON&&(dt=!0):V<-Number.EPSILON?Z<-Number.EPSILON&&(dt=!0):Math.sign(q)===Math.sign(st)&&(dt=!0),dt?(N=-q,U=V,C=Math.sqrt(Mt)):(N=V,U=q,C=Math.sqrt(Mt/2))}return new nt(N/C,U/C)}let $=[];for(let R=0,F=H.length,S=F-1,N=R+1;R<F;R++,S++,N++)S===F&&(S=0),N===F&&(N=0),$[R]=X(H[R],H[S],H[N]);let ht=[],wt,vt,yt=$.concat();for(let R=0,F=j;R<F;R++){let S=B[R];wt=[];for(let N=0,U=S.length,C=U-1,V=N+1;N<U;N++,C++,V++)C===U&&(C=0),V===U&&(V=0),wt[N]=X(S[N],S[C],S[V]);ht.push(wt),yt=yt.concat(wt)}if(x===0)vt=Yi.triangulateShape(H,B);else{let R=[],F=[];for(let S=0;S<x;S++){let N=S/x,U=d*Math.cos(N*Math.PI/2),C=m*Math.sin(N*Math.PI/2)+f;for(let V=0,q=H.length;V<q;V++){let Z=z(H[V],$[V],C);gt(Z.x,Z.y,-U),N===0&&R.push(Z)}for(let V=0,q=j;V<q;V++){let Z=B[V];wt=ht[V];let st=[];for(let Mt=0,St=Z.length;Mt<St;Mt++){let dt=z(Z[Mt],wt[Mt],C);gt(dt.x,dt.y,-U),N===0&&st.push(dt)}N===0&&F.push(st)}}vt=Yi.triangulateShape(R,F)}let it=vt.length,ut=m+f;for(let R=0;R<W;R++){let F=p?z(I[R],yt[R],ut):I[R];D?(y.copy(M.normals[0]).multiplyScalar(F.x),T.copy(M.binormals[0]).multiplyScalar(F.y),E.copy(_[0]).add(y).add(T),gt(E.x,E.y,E.z)):gt(F.x,F.y,0)}for(let R=1;R<=h;R++)for(let F=0;F<W;F++){let S=p?z(I[F],yt[F],ut):I[F];D?(y.copy(M.normals[R]).multiplyScalar(S.x),T.copy(M.binormals[R]).multiplyScalar(S.y),E.copy(_[R]).add(y).add(T),gt(E.x,E.y,E.z)):gt(S.x,S.y,u/h*R)}for(let R=x-1;R>=0;R--){let F=R/x,S=d*Math.cos(F*Math.PI/2),N=m*Math.sin(F*Math.PI/2)+f;for(let U=0,C=H.length;U<C;U++){let V=z(H[U],$[U],N);gt(V.x,V.y,u+S)}for(let U=0,C=B.length;U<C;U++){let V=B[U];wt=ht[U];for(let q=0,Z=V.length;q<Z;q++){let st=z(V[q],wt[q],N);D?gt(st.x,st.y+_[h-1].y,_[h-1].x+S):gt(st.x,st.y,u+S)}}}function lt(R,F){let S=R.length;for(;--S>=0;){let N=S,U=S-1;U<0&&(U=R.length-1);for(let C=0,V=h+2*x;C<V;C++){let q=W*C,Z=W*(C+1);Q(F+N+q,F+U+q,F+U+Z,F+N+Z)}}}function gt(R,F,S){l.push(R),l.push(F),l.push(S)}function Ft(R,F,S){P(R),P(F),P(S);let N=n.length/3,U=v.generateTopUV(i,n,N-3,N-2,N-1);w(U[0]),w(U[1]),w(U[2])}function Q(R,F,S,N){P(R),P(F),P(N),P(F),P(S),P(N);let U=n.length/3,C=v.generateSideWallUV(i,n,U-6,U-3,U-2,U-1);w(C[0]),w(C[1]),w(C[3]),w(C[1]),w(C[2]),w(C[3])}function P(R){n.push(l[3*R+0]),n.push(l[3*R+1]),n.push(l[3*R+2])}function w(R){s.push(R.x),s.push(R.y)}(function(){let R=n.length/3;if(p){let F=0,S=W*F;for(let N=0;N<it;N++){let U=vt[N];Ft(U[2]+S,U[1]+S,U[0]+S)}F=h+2*x,S=W*F;for(let N=0;N<it;N++){let U=vt[N];Ft(U[0]+S,U[1]+S,U[2]+S)}}else{for(let F=0;F<it;F++){let S=vt[F];Ft(S[2],S[1],S[0])}for(let F=0;F<it;F++){let S=vt[F];Ft(S[0]+W*h,S[1]+W*h,S[2]+W*h)}}i.addGroup(R,n.length/3-R,0)})(),(function(){let R=n.length/3,F=0;lt(H,F),F+=H.length;for(let S=0,N=B.length;S<N;S++){let U=B[S];lt(U,F),F+=U.length}i.addGroup(R,n.length/3-R,1)})()}this.setAttribute("position",new _t(n,3)),this.setAttribute("uv",new _t(s,2)),this.computeVertexNormals()}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON();return(function(e,i,n){if(n.shapes=[],Array.isArray(e))for(let s=0,a=e.length;s<a;s++){let o=e[s];n.shapes.push(o.uuid)}else n.shapes.push(e.uuid);return n.options=Object.assign({},i),i.extrudePath!==void 0&&(n.options.extrudePath=i.extrudePath.toJSON()),n})(this.parameters.shapes,this.parameters.options,t)}static fromJSON(t,e){let i=[];for(let s=0,a=t.shapes.length;s<a;s++){let o=e[t.shapes[s]];i.push(o)}let n=t.options.extrudePath;return n!==void 0&&(t.options.extrudePath=new Lo[n.type]().fromJSON(n)),new r(i,t.options)}},l0={generateTopUV:function(r,t,e,i,n){let s=t[3*e],a=t[3*e+1],o=t[3*i],l=t[3*i+1],c=t[3*n],h=t[3*n+1];return[new nt(s,a),new nt(o,l),new nt(c,h)]},generateSideWallUV:function(r,t,e,i,n,s){let a=t[3*e],o=t[3*e+1],l=t[3*e+2],c=t[3*i],h=t[3*i+1],u=t[3*i+2],p=t[3*n],d=t[3*n+1],m=t[3*n+2],f=t[3*s],x=t[3*s+1],g=t[3*s+2];return Math.abs(o-h)<Math.abs(a-c)?[new nt(a,1-l),new nt(c,1-u),new nt(p,1-m),new nt(f,1-g)]:[new nt(o,1-l),new nt(h,1-u),new nt(d,1-m),new nt(x,1-g)]}},No=class r extends On{constructor(t=1,e=0){let i=(1+Math.sqrt(5))/2;super([-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],t,e),this.type="IcosahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},Fo=class r extends Kt{constructor(t=[new nt(0,-.5),new nt(.5,0),new nt(0,.5)],e=12,i=0,n=2*Math.PI){super(),this.type="LatheGeometry",this.parameters={points:t,segments:e,phiStart:i,phiLength:n},e=Math.floor(e),n=Gt(n,0,2*Math.PI);let s=[],a=[],o=[],l=[],c=[],h=1/e,u=new b,p=new nt,d=new b,m=new b,f=new b,x=0,g=0;for(let v=0;v<=t.length-1;v++)switch(v){case 0:x=t[v+1].x-t[v].x,g=t[v+1].y-t[v].y,d.x=1*g,d.y=-x,d.z=0*g,f.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case t.length-1:l.push(f.x,f.y,f.z);break;default:x=t[v+1].x-t[v].x,g=t[v+1].y-t[v].y,d.x=1*g,d.y=-x,d.z=0*g,m.copy(d),d.x+=f.x,d.y+=f.y,d.z+=f.z,d.normalize(),l.push(d.x,d.y,d.z),f.copy(m)}for(let v=0;v<=e;v++){let _=i+v*h*n,M=Math.sin(_),T=Math.cos(_);for(let y=0;y<=t.length-1;y++){u.x=t[y].x*M,u.y=t[y].y,u.z=t[y].x*T,a.push(u.x,u.y,u.z),p.x=v/e,p.y=y/(t.length-1),o.push(p.x,p.y);let E=l[3*y+0]*M,D=l[3*y+1],L=l[3*y+0]*T;c.push(E,D,L)}}for(let v=0;v<e;v++)for(let _=0;_<t.length-1;_++){let M=_+v*t.length,T=M,y=M+t.length,E=M+t.length+1,D=M+1;s.push(T,y,D),s.push(E,D,y)}this.setIndex(s),this.setAttribute("position",new _t(a,3)),this.setAttribute("uv",new _t(o,2)),this.setAttribute("normal",new _t(c,3))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.points,t.segments,t.phiStart,t.phiLength)}},Oo=class r extends On{constructor(t=1,e=0){super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],t,e),this.type="OctahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},ei=class r extends Kt{constructor(t=1,e=1,i=1,n=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:e,widthSegments:i,heightSegments:n};let s=t/2,a=e/2,o=Math.floor(i),l=Math.floor(n),c=o+1,h=l+1,u=t/o,p=e/l,d=[],m=[],f=[],x=[];for(let g=0;g<h;g++){let v=g*p-a;for(let _=0;_<c;_++){let M=_*u-s;m.push(M,-v,0),f.push(0,0,1),x.push(_/o),x.push(1-g/l)}}for(let g=0;g<l;g++)for(let v=0;v<o;v++){let _=v+c*g,M=v+c*(g+1),T=v+1+c*(g+1),y=v+1+c*g;d.push(_,M,y),d.push(M,T,y)}this.setIndex(d),this.setAttribute("position",new _t(m,3)),this.setAttribute("normal",new _t(f,3)),this.setAttribute("uv",new _t(x,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.width,t.height,t.widthSegments,t.heightSegments)}},$r=class r extends Kt{constructor(t=.5,e=1,i=32,n=1,s=0,a=2*Math.PI){super(),this.type="RingGeometry",this.parameters={innerRadius:t,outerRadius:e,thetaSegments:i,phiSegments:n,thetaStart:s,thetaLength:a},i=Math.max(3,i);let o=[],l=[],c=[],h=[],u=t,p=(e-t)/(n=Math.max(1,n)),d=new b,m=new nt;for(let f=0;f<=n;f++){for(let x=0;x<=i;x++){let g=s+x/i*a;d.x=u*Math.cos(g),d.y=u*Math.sin(g),l.push(d.x,d.y,d.z),c.push(0,0,1),m.x=(d.x/e+1)/2,m.y=(d.y/e+1)/2,h.push(m.x,m.y)}u+=p}for(let f=0;f<n;f++){let x=f*(i+1);for(let g=0;g<i;g++){let v=g+x,_=v,M=v+i+1,T=v+i+2,y=v+1;o.push(_,M,y),o.push(M,T,y)}}this.setIndex(o),this.setAttribute("position",new _t(l,3)),this.setAttribute("normal",new _t(c,3)),this.setAttribute("uv",new _t(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.innerRadius,t.outerRadius,t.thetaSegments,t.phiSegments,t.thetaStart,t.thetaLength)}},Bo=class r extends Kt{constructor(t=new ea([new nt(0,.5),new nt(-.5,-.5),new nt(.5,-.5)]),e=12){super(),this.type="ShapeGeometry",this.parameters={shapes:t,curveSegments:e};let i=[],n=[],s=[],a=[],o=0,l=0;if(Array.isArray(t)===!1)c(t);else for(let h=0;h<t.length;h++)c(t[h]),this.addGroup(o,l,h),o+=l,l=0;function c(h){let u=n.length/3,p=h.extractPoints(e),d=p.shape,m=p.holes;Yi.isClockWise(d)===!1&&(d=d.reverse());for(let x=0,g=m.length;x<g;x++){let v=m[x];Yi.isClockWise(v)===!0&&(m[x]=v.reverse())}let f=Yi.triangulateShape(d,m);for(let x=0,g=m.length;x<g;x++){let v=m[x];d=d.concat(v)}for(let x=0,g=d.length;x<g;x++){let v=d[x];n.push(v.x,v.y,0),s.push(0,0,1),a.push(v.x,v.y)}for(let x=0,g=f.length;x<g;x++){let v=f[x],_=v[0]+u,M=v[1]+u,T=v[2]+u;i.push(_,M,T),l+=3}}this.setIndex(i),this.setAttribute("position",new _t(n,3)),this.setAttribute("normal",new _t(s,3)),this.setAttribute("uv",new _t(a,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON();return(function(e,i){if(i.shapes=[],Array.isArray(e))for(let n=0,s=e.length;n<s;n++){let a=e[n];i.shapes.push(a.uuid)}else i.shapes.push(e.uuid);return i})(this.parameters.shapes,t)}static fromJSON(t,e){let i=[];for(let n=0,s=t.shapes.length;n<s;n++){let a=e[t.shapes[n]];i.push(a)}return new r(i,t.curveSegments)}},zo=class r extends Kt{constructor(t=1,e=32,i=16,n=0,s=2*Math.PI,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:t,widthSegments:e,heightSegments:i,phiStart:n,phiLength:s,thetaStart:a,thetaLength:o},e=Math.max(3,Math.floor(e)),i=Math.max(2,Math.floor(i));let l=Math.min(a+o,Math.PI),c=0,h=[],u=new b,p=new b,d=[],m=[],f=[],x=[];for(let g=0;g<=i;g++){let v=[],_=g/i,M=a+_*o,T=t*Math.cos(M),y=Math.sqrt(t*t-T*T),E=0;g===0&&a===0?E=.5/e:g===i&&l===Math.PI&&(E=-.5/e);for(let D=0;D<=e;D++){let L=D/e,I=n+L*s;u.x=-y*Math.cos(I),u.y=T,u.z=y*Math.sin(I),m.push(u.x,u.y,u.z),p.copy(u).normalize(),f.push(p.x,p.y,p.z),x.push(L+E,1-_),v.push(c++)}h.push(v)}for(let g=0;g<i;g++)for(let v=0;v<e;v++){let _=h[g][v+1],M=h[g][v],T=h[g+1][v],y=h[g+1][v+1];(g!==0||a>0)&&d.push(_,M,y),(g!==i-1||l<Math.PI)&&d.push(M,T,y)}this.setIndex(d),this.setAttribute("position",new _t(m,3)),this.setAttribute("normal",new _t(f,3)),this.setAttribute("uv",new _t(x,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.widthSegments,t.heightSegments,t.phiStart,t.phiLength,t.thetaStart,t.thetaLength)}},ko=class r extends On{constructor(t=1,e=0){super([1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],[2,1,0,0,3,2,1,3,0,2,3,1],t,e),this.type="TetrahedronGeometry",this.parameters={radius:t,detail:e}}static fromJSON(t){return new r(t.radius,t.detail)}},Go=class r extends Kt{constructor(t=1,e=.4,i=12,n=48,s=2*Math.PI,a=0,o=2*Math.PI){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:e,radialSegments:i,tubularSegments:n,arc:s,thetaStart:a,thetaLength:o},i=Math.floor(i),n=Math.floor(n);let l=[],c=[],h=[],u=[],p=new b,d=new b,m=new b;for(let f=0;f<=i;f++){let x=a+f/i*o;for(let g=0;g<=n;g++){let v=g/n*s;d.x=(t+e*Math.cos(x))*Math.cos(v),d.y=(t+e*Math.cos(x))*Math.sin(v),d.z=e*Math.sin(x),c.push(d.x,d.y,d.z),p.x=t*Math.cos(v),p.y=t*Math.sin(v),m.subVectors(d,p).normalize(),h.push(m.x,m.y,m.z),u.push(g/n),u.push(f/i)}}for(let f=1;f<=i;f++)for(let x=1;x<=n;x++){let g=(n+1)*f+x-1,v=(n+1)*(f-1)+x-1,_=(n+1)*(f-1)+x,M=(n+1)*f+x;l.push(g,v,M),l.push(v,_,M)}this.setIndex(l),this.setAttribute("position",new _t(c,3)),this.setAttribute("normal",new _t(h,3)),this.setAttribute("uv",new _t(u,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc)}},Vo=class r extends Kt{constructor(t=1,e=.4,i=64,n=8,s=2,a=3){super(),this.type="TorusKnotGeometry",this.parameters={radius:t,tube:e,tubularSegments:i,radialSegments:n,p:s,q:a},i=Math.floor(i),n=Math.floor(n);let o=[],l=[],c=[],h=[],u=new b,p=new b,d=new b,m=new b,f=new b,x=new b,g=new b;for(let _=0;_<=i;++_){let M=_/i*s*Math.PI*2;v(M,s,a,t,d),v(M+.01,s,a,t,m),x.subVectors(m,d),g.addVectors(m,d),f.crossVectors(x,g),g.crossVectors(f,x),f.normalize(),g.normalize();for(let T=0;T<=n;++T){let y=T/n*Math.PI*2,E=-e*Math.cos(y),D=e*Math.sin(y);u.x=d.x+(E*g.x+D*f.x),u.y=d.y+(E*g.y+D*f.y),u.z=d.z+(E*g.z+D*f.z),l.push(u.x,u.y,u.z),p.subVectors(u,d).normalize(),c.push(p.x,p.y,p.z),h.push(_/i),h.push(T/n)}}for(let _=1;_<=i;_++)for(let M=1;M<=n;M++){let T=(n+1)*(_-1)+(M-1),y=(n+1)*_+(M-1),E=(n+1)*_+M,D=(n+1)*(_-1)+M;o.push(T,y,D),o.push(y,E,D)}function v(_,M,T,y,E){let D=Math.cos(_),L=Math.sin(_),I=T/M*_,B=Math.cos(I);E.x=y*(2+B)*.5*D,E.y=y*(2+B)*L*.5,E.z=y*Math.sin(I)*.5}this.setIndex(o),this.setAttribute("position",new _t(l,3)),this.setAttribute("normal",new _t(c,3)),this.setAttribute("uv",new _t(h,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new r(t.radius,t.tube,t.tubularSegments,t.radialSegments,t.p,t.q)}},Ho=class r extends Kt{constructor(t=new $s(new b(-1,-1,0),new b(-1,1,0),new b(1,1,0)),e=64,i=1,n=8,s=!1){super(),this.type="TubeGeometry",this.parameters={path:t,tubularSegments:e,radius:i,radialSegments:n,closed:s};let a=t.computeFrenetFrames(e,s);this.tangents=a.tangents,this.normals=a.normals,this.binormals=a.binormals;let o=new b,l=new b,c=new nt,h=new b,u=[],p=[],d=[],m=[];function f(x){h=t.getPointAt(x/e,h);let g=a.normals[x],v=a.binormals[x];for(let _=0;_<=n;_++){let M=_/n*Math.PI*2,T=Math.sin(M),y=-Math.cos(M);l.x=y*g.x+T*v.x,l.y=y*g.y+T*v.y,l.z=y*g.z+T*v.z,l.normalize(),p.push(l.x,l.y,l.z),o.x=h.x+i*l.x,o.y=h.y+i*l.y,o.z=h.z+i*l.z,u.push(o.x,o.y,o.z)}}(function(){for(let x=0;x<e;x++)f(x);f(s===!1?e:0),(function(){for(let x=0;x<=e;x++)for(let g=0;g<=n;g++)c.x=x/e,c.y=g/n,d.push(c.x,c.y)})(),(function(){for(let x=1;x<=e;x++)for(let g=1;g<=n;g++){let v=(n+1)*(x-1)+(g-1),_=(n+1)*x+(g-1),M=(n+1)*x+g,T=(n+1)*(x-1)+g;m.push(v,_,T),m.push(_,M,T)}})()})(),this.setIndex(m),this.setAttribute("position",new _t(u,3)),this.setAttribute("normal",new _t(p,3)),this.setAttribute("uv",new _t(d,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}toJSON(){let t=super.toJSON();return t.path=this.parameters.path.toJSON(),t}static fromJSON(t){return new r(new Lo[t.path.type]().fromJSON(t.path),t.tubularSegments,t.radius,t.radialSegments,t.closed)}},Wo=class extends Kt{constructor(t=null){if(super(),this.type="WireframeGeometry",this.parameters={geometry:t},t!==null){let e=[],i=new Set,n=new b,s=new b;if(t.index!==null){let a=t.attributes.position,o=t.index,l=t.groups;l.length===0&&(l=[{start:0,count:o.count,materialIndex:0}]);for(let c=0,h=l.length;c<h;++c){let u=l[c],p=u.start;for(let d=p,m=p+u.count;d<m;d+=3)for(let f=0;f<3;f++){let x=o.getX(d+f),g=o.getX(d+(f+1)%3);n.fromBufferAttribute(a,x),s.fromBufferAttribute(a,g),Pp(n,s,i)===!0&&(e.push(n.x,n.y,n.z),e.push(s.x,s.y,s.z))}}}else{let a=t.attributes.position;for(let o=0,l=a.count/3;o<l;o++)for(let c=0;c<3;c++){let h=3*o+c,u=3*o+(c+1)%3;n.fromBufferAttribute(a,h),s.fromBufferAttribute(a,u),Pp(n,s,i)===!0&&(e.push(n.x,n.y,n.z),e.push(s.x,s.y,s.z))}}this.setAttribute("position",new _t(e,3))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}};function Pp(r,t,e){let i=`${r.x},${r.y},${r.z}-${t.x},${t.y},${t.z}`,n=`${t.x},${t.y},${t.z}-${r.x},${r.y},${r.z}`;return e.has(i)!==!0&&e.has(n)!==!0&&(e.add(i),e.add(n),!0)}var o_=Object.freeze({__proto__:null,BoxGeometry:or,CapsuleGeometry:bo,CircleGeometry:To,ConeGeometry:wo,CylinderGeometry:Ys,DodecahedronGeometry:Ao,EdgesGeometry:Eo,ExtrudeGeometry:Uo,IcosahedronGeometry:No,LatheGeometry:Fo,OctahedronGeometry:Oo,PlaneGeometry:ei,PolyhedronGeometry:On,RingGeometry:$r,ShapeGeometry:Bo,SphereGeometry:zo,TetrahedronGeometry:ko,TorusGeometry:Go,TorusKnotGeometry:Vo,TubeGeometry:Ho,WireframeGeometry:Wo});function fr(r){let t={};for(let e in r){t[e]={};for(let i in r[e]){let n=r[e][i];if(Ip(n))n.isRenderTargetTexture?(At("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[e][i]=null):t[e][i]=n.clone();else if(Array.isArray(n))if(Ip(n[0])){let s=[];for(let a=0,o=n.length;a<o;a++)s[a]=n[a].clone();t[e][i]=s}else t[e][i]=n.slice();else t[e][i]=n}}return t}function Ye(r){let t={};for(let e=0;e<r.length;e++){let i=fr(r[e]);for(let n in i)t[n]=i[n]}return t}function Ip(r){return r&&(r.isColor||r.isMatrix3||r.isMatrix4||r.isVector2||r.isVector3||r.isVector4||r.isTexture||r.isQuaternion)}function Cu(r){let t=r.getRenderTarget();return t===null?r.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:qt.workingColorSpace}var Tf={clone:fr,merge:Ye},Wt=class extends nr{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,this.fragmentShader=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=fr(t.uniforms),this.uniformsGroups=(function(e){let i=[];for(let n=0;n<e.length;n++)i.push(e[n].clone());return i})(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this.defaultAttributeValues=Object.assign({},t.defaultAttributeValues),this.index0AttributeName=t.index0AttributeName,this.uniformsNeedUpdate=t.uniformsNeedUpdate,this}toJSON(t){let e=super.toJSON(t);e.glslVersion=this.glslVersion,e.uniforms={};for(let n in this.uniforms){let s=this.uniforms[n].value;s&&s.isTexture?e.uniforms[n]={type:"t",value:s.toJSON(t).uuid}:s&&s.isColor?e.uniforms[n]={type:"c",value:s.getHex()}:s&&s.isVector2?e.uniforms[n]={type:"v2",value:s.toArray()}:s&&s.isVector3?e.uniforms[n]={type:"v3",value:s.toArray()}:s&&s.isVector4?e.uniforms[n]={type:"v4",value:s.toArray()}:s&&s.isMatrix3?e.uniforms[n]={type:"m3",value:s.toArray()}:s&&s.isMatrix4?e.uniforms[n]={type:"m4",value:s.toArray()}:e.uniforms[n]={value:s}}Object.keys(this.defines).length>0&&(e.defines=this.defines),e.vertexShader=this.vertexShader,e.fragmentShader=this.fragmentShader,e.lights=this.lights,e.clipping=this.clipping;let i={};for(let n in this.extensions)this.extensions[n]===!0&&(i[n]=!0);return Object.keys(i).length>0&&(e.extensions=i),e}fromJSON(t,e){if(super.fromJSON(t,e),t.uniforms!==void 0)for(let i in t.uniforms){let n=t.uniforms[i];switch(this.uniforms[i]={},n.type){case"t":this.uniforms[i].value=e[n.value]||null;break;case"c":this.uniforms[i].value=new Ot().setHex(n.value);break;case"v2":this.uniforms[i].value=new nt().fromArray(n.value);break;case"v3":this.uniforms[i].value=new b().fromArray(n.value);break;case"v4":this.uniforms[i].value=new re().fromArray(n.value);break;case"m3":this.uniforms[i].value=new Ut().fromArray(n.value);break;case"m4":this.uniforms[i].value=new Lt().fromArray(n.value);break;default:this.uniforms[i].value=n.value}}if(t.defines!==void 0&&(this.defines=t.defines),t.vertexShader!==void 0&&(this.vertexShader=t.vertexShader),t.fragmentShader!==void 0&&(this.fragmentShader=t.fragmentShader),t.glslVersion!==void 0&&(this.glslVersion=t.glslVersion),t.extensions!==void 0)for(let i in t.extensions)this.extensions[i]=t.extensions[i];return t.lights!==void 0&&(this.lights=t.lights),t.clipping!==void 0&&(this.clipping=t.clipping),this}},Xo=class extends Wt{constructor(t){super(t),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var jo=class extends nr{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}},qo=class extends nr{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}};function lo(r,t){return r&&r.constructor!==t?typeof t.BYTES_PER_ELEMENT=="number"?new t(r):Array.prototype.slice.call(r):r}var Bn=class{constructor(t,e,i,n){this.parameterPositions=t,this._cachedIndex=0,this.resultBuffer=n!==void 0?n:new e.constructor(i),this.sampleValues=e,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(t){let e=this.parameterPositions,i=this._cachedIndex,n=e[i],s=e[i-1];i:{t:{let a;e:{n:if(!(t<n)){for(let o=i+2;;){if(n===void 0){if(t<s)break n;return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(s=n,n=e[++i],t<n)break t}a=e.length;break e}if(!(t>=s)){let o=e[1];t<o&&(i=2,s=o);for(let l=i-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(n=s,s=e[--i-1],t>=s)break t}a=i,i=0;break e}break i}for(;i<a;){let o=i+a>>>1;t<e[o]?a=o:i=o+1}if(n=e[i],s=e[i-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===void 0)return i=e.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,s,n)}return this.interpolate_(i,s,t,n)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(t){let e=this.resultBuffer,i=this.sampleValues,n=this.valueSize,s=t*n;for(let a=0;a!==n;++a)e[a]=i[s+a];return e}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Yo=class extends Bn{constructor(t,e,i,n){super(t,e,i,n),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:mh,endingEnd:mh}}intervalChanged_(t,e,i){let n=this.parameterPositions,s=t-2,a=t+1,o=n[s],l=n[a];if(o===void 0)switch(this.getSettings_().endingStart){case gh:s=t,o=2*e-i;break;case vh:s=n.length-2,o=e+n[s]-n[s+1];break;default:s=t,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case gh:a=t,l=2*i-e;break;case vh:a=1,l=i+n[1]-n[0];break;default:a=t-1,l=e}let c=.5*(i-e),h=this.valueSize;this._weightPrev=c/(e-o),this._weightNext=c/(l-i),this._offsetPrev=s*h,this._offsetNext=a*h}interpolate_(t,e,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,p=this._weightPrev,d=this._weightNext,m=(i-e)/(n-e),f=m*m,x=f*m,g=-p*x+2*p*f-p*m,v=(1+p)*x+(-1.5-2*p)*f+(-.5+p)*m+1,_=(-1-d)*x+(1.5+d)*f+.5*m,M=d*x-d*f;for(let T=0;T!==o;++T)s[T]=g*a[h+T]+v*a[c+T]+_*a[l+T]+M*a[u+T];return s}},Zo=class extends Bn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=(i-e)/(n-e),u=1-h;for(let p=0;p!==o;++p)s[p]=a[c+p]*u+a[l+p]*h;return s}},Ko=class extends Bn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t){return this.copySampleValue_(t-1)}},Jo=class extends Bn{interpolate_(t,e,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=t*o,c=l-o,h=this.inTangents,u=this.outTangents;if(!h||!u){let m=(i-e)/(n-e),f=1-m;for(let x=0;x!==o;++x)s[x]=a[c+x]*f+a[l+x]*m;return s}let p=2*o,d=t-1;for(let m=0;m!==o;++m){let f=a[c+m],x=a[l+m],g=d*p+2*m,v=u[g],_=u[g+1],M=t*p+2*m,T=h[M],y=h[M+1],E,D,L,I,B,O=(i-e)/(n-e);for(let j=0;j<8;j++){E=O*O,D=E*O,L=1-O,I=L*L,B=I*L;let H=B*e+3*I*O*v+3*L*E*T+D*n-i;if(Math.abs(H)<1e-10)break;let z=3*I*(v-e)+6*L*O*(T-v)+3*E*(n-T);if(Math.abs(z)<1e-10)break;O-=H/z,O=Math.max(0,Math.min(1,O))}s[m]=B*f+3*I*O*_+3*L*E*y+D*x}return s}},di=class{constructor(t,e,i,n){if(t===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(e===void 0||e.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+t);this.name=t,this.times=lo(e,this.TimeBufferType),this.values=lo(i,this.ValueBufferType),this.setInterpolation(n||this.DefaultInterpolation)}static toJSON(t){let e=t.constructor,i;if(e.toJSON!==this.toJSON)i=e.toJSON(t);else{i={name:t.name,times:lo(t.times,Array),values:lo(t.values,Array)};let n=t.getInterpolation();n!==t.DefaultInterpolation&&(i.interpolation=n)}return i.type=t.ValueTypeName,i}InterpolantFactoryMethodDiscrete(t){return new Ko(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodLinear(t){return new Zo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodSmooth(t){return new Yo(this.times,this.values,this.getValueSize(),t)}InterpolantFactoryMethodBezier(t){let e=new Jo(this.times,this.values,this.getValueSize(),t);return this.settings&&(e.inTangents=this.settings.inTangents,e.outTangents=this.settings.outTangents),e}setInterpolation(t){let e;switch(t){case Us:e=this.InterpolantFactoryMethodDiscrete;break;case fo:e=this.InterpolantFactoryMethodLinear;break;case uo:e=this.InterpolantFactoryMethodSmooth;break;case fh:e=this.InterpolantFactoryMethodBezier}if(e===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0){if(t===this.DefaultInterpolation)throw new Error(i);this.setInterpolation(this.DefaultInterpolation)}return At("KeyframeTrack:",i),this}return this.createInterpolant=e,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Us;case this.InterpolantFactoryMethodLinear:return fo;case this.InterpolantFactoryMethodSmooth:return uo;case this.InterpolantFactoryMethodBezier:return fh}}getValueSize(){return this.values.length/this.times.length}shift(t){if(t!==0){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]+=t}return this}scale(t){if(t!==1){let e=this.times;for(let i=0,n=e.length;i!==n;++i)e[i]*=t}return this}trim(t,e){let i=this.times,n=i.length,s=0,a=n-1;for(;s!==n&&i[s]<t;)++s;for(;a!==-1&&i[a]>e;)--a;if(++a,s!==0||a!==n){s>=a&&(a=Math.max(a,1),s=a-1);let o=this.getValueSize();this.times=i.slice(s,a),this.values=this.values.slice(s*o,a*o)}return this}validate(){let t=!0,e=this.getValueSize();e-Math.floor(e)!==0&&(Et("KeyframeTrack: Invalid value size in track.",this),t=!1);let i=this.times,n=this.values,s=i.length;s===0&&(Et("KeyframeTrack: Track is empty.",this),t=!1);let a=null;for(let o=0;o!==s;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){Et("KeyframeTrack: Time is not a valid number.",this,o,l),t=!1;break}if(a!==null&&a>l){Et("KeyframeTrack: Out of order keys.",this,o,l,a),t=!1;break}a=l}if(n!==void 0&&Ig(n))for(let o=0,l=n.length;o!==l;++o){let c=n[o];if(isNaN(c)){Et("KeyframeTrack: Value is not a valid number.",this,o,c),t=!1;break}}return t}optimize(){let t=this.times.slice(),e=this.values.slice(),i=this.getValueSize(),n=this.getInterpolation()===uo,s=t.length-1,a=1;for(let o=1;o<s;++o){let l=!1,c=t[o];if(c!==t[o+1]&&(o!==1||c!==t[0]))if(n)l=!0;else{let h=o*i,u=h-i,p=h+i;for(let d=0;d!==i;++d){let m=e[h+d];if(m!==e[u+d]||m!==e[p+d]){l=!0;break}}}if(l){if(o!==a){t[a]=t[o];let h=o*i,u=a*i;for(let p=0;p!==i;++p)e[u+p]=e[h+p]}++a}}if(s>0){t[a]=t[s];for(let o=s*i,l=a*i,c=0;c!==i;++c)e[l+c]=e[o+c];++a}return a!==t.length?(this.times=t.slice(0,a),this.values=e.slice(0,a*i)):(this.times=t,this.values=e),this}clone(){let t=this.times.slice(),e=this.values.slice(),i=new this.constructor(this.name,t,e);return i.createInterpolant=this.createInterpolant,i}};di.prototype.ValueTypeName="",di.prototype.TimeBufferType=Float32Array,di.prototype.ValueBufferType=Float32Array,di.prototype.DefaultInterpolation=fo;var Dn=class extends di{constructor(t,e,i){super(t,e,i)}};Dn.prototype.ValueTypeName="bool",Dn.prototype.ValueBufferType=Array,Dn.prototype.DefaultInterpolation=Us,Dn.prototype.InterpolantFactoryMethodLinear=void 0,Dn.prototype.InterpolantFactoryMethodSmooth=void 0;var $o=class extends di{constructor(t,e,i,n){super(t,e,i,n)}};$o.prototype.ValueTypeName="color";var Qo=class extends di{constructor(t,e,i,n){super(t,e,i,n)}};Qo.prototype.ValueTypeName="number";var tl=class extends Bn{constructor(t,e,i,n){super(t,e,i,n)}interpolate_(t,e,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-e)/(n-e),c=t*o;for(let h=c+o;c!==h;c+=4)pe.slerpFlat(s,0,a,c-o,a,c,l);return s}},sa=class extends di{constructor(t,e,i,n){super(t,e,i,n)}InterpolantFactoryMethodLinear(t){return new tl(this.times,this.values,this.getValueSize(),t)}};sa.prototype.ValueTypeName="quaternion",sa.prototype.InterpolantFactoryMethodSmooth=void 0;var Un=class extends di{constructor(t,e,i){super(t,e,i)}};Un.prototype.ValueTypeName="string",Un.prototype.ValueBufferType=Array,Un.prototype.DefaultInterpolation=Us,Un.prototype.InterpolantFactoryMethodLinear=void 0,Un.prototype.InterpolantFactoryMethodSmooth=void 0;var el=class extends di{constructor(t,e,i,n){super(t,e,i,n)}};el.prototype.ValueTypeName="vector";var il=class{constructor(t,e,i){let n=this,s,a=!1,o=0,l=0,c=[];this.onStart=void 0,this.onLoad=t,this.onProgress=e,this.onError=i,this._abortController=null,this.itemStart=function(h){l++,a===!1&&n.onStart!==void 0&&n.onStart(h,o,l),a=!0},this.itemEnd=function(h){o++,n.onProgress!==void 0&&n.onProgress(h,o,l),o===l&&(a=!1,n.onLoad!==void 0&&n.onLoad())},this.itemError=function(h){n.onError!==void 0&&n.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),s?s(h):h},this.setURLModifier=function(h){return s=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,p=c.length;u<p;u+=2){let d=c[u],m=c[u+1];if(d.global&&(d.lastIndex=0),d.test(h))return m}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},wf=new il,nl=class{constructor(t){this.manager=t!==void 0?t:wf,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(t,e){let i=this;return new Promise(function(n,s){i.load(t,n,e,s)})}parse(){}setCrossOrigin(t){return this.crossOrigin=t,this}setWithCredentials(t){return this.withCredentials=t,this}setPath(t){return this.path=t,this}setResourcePath(t){return this.resourcePath=t,this}setRequestHeader(t){return this.requestHeader=t,this}abort(){return this}};nl.DEFAULT_MATERIAL_NAME="__DEFAULT";var aa=class extends je{constructor(t,e=1){super(),this.isLight=!0,this.type="Light",this.color=new Ot(t),this.intensity=e}dispose(){this.dispatchEvent({type:"dispose"})}copy(t,e){return super.copy(t,e),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){let e=super.toJSON(t);return e.object.color=this.color.getHex(),e.object.intensity=this.intensity,e}},oa=class extends aa{constructor(t,e,i){super(t,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(je.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Ot(e)}copy(t,e){return super.copy(t,e),this.groundColor.copy(t.groundColor),this}toJSON(t){let e=super.toJSON(t);return e.object.groundColor=this.groundColor.getHex(),e}},dh=new Lt,Lp=new b,Dp=new b,Sh=class{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new nt(512,512),this.mapType=mi,this.map=null,this.mapPass=null,this.matrix=new Lt,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Li,this._frameExtents=new nt(1,1),this._viewportCount=1,this._viewports=[new re(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(t){let e=this.camera,i=this.matrix;Lp.setFromMatrixPosition(t.matrixWorld),e.position.copy(Lp),Dp.setFromMatrixPosition(t.target.matrixWorld),e.lookAt(Dp),e.updateMatrixWorld(),dh.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse),this._frustum.setFromProjectionMatrix(dh,e.coordinateSystem,e.reversedDepth),e.coordinateSystem===jr||e.reversedDepth?i.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(dh)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this.biasNode=t.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let t={};return this.intensity!==1&&(t.intensity=this.intensity),this.bias!==0&&(t.bias=this.bias),this.normalBias!==0&&(t.normalBias=this.normalBias),this.radius!==1&&(t.radius=this.radius),this.mapSize.x===512&&this.mapSize.y===512||(t.mapSize=this.mapSize.toArray()),t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}},co=new b,ho=new pe,Xi=new b,Qr=class extends je{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Lt,this.projectionMatrix=new Lt,this.projectionMatrixInverse=new Lt,this.coordinateSystem=gn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,e){return super.copy(t,e),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorld.decompose(co,ho,Xi),Xi.x===1&&Xi.y===1&&Xi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(co,ho,Xi.set(1,1,1)).invert()}updateWorldMatrix(t,e,i=!1){super.updateWorldMatrix(t,e,i),this.matrixWorld.decompose(co,ho,Xi),Xi.x===1&&Xi.y===1&&Xi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(co,ho,Xi.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},Ln=new b,Up=new nt,Np=new nt,Ue=class extends Qr{constructor(t=50,e=1,i=.1,n=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=i,this.far=n,this.focus=10,this.aspect=e,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){let e=.5*this.getFilmHeight()/t;this.fov=2*go*Math.atan(e),this.updateProjectionMatrix()}getFocalLength(){let t=Math.tan(.5*po*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return 2*go*Math.atan(Math.tan(.5*po*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,e,i){Ln.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),e.set(Ln.x,Ln.y).multiplyScalar(-t/Ln.z),Ln.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(Ln.x,Ln.y).multiplyScalar(-t/Ln.z)}getViewSize(t,e){return this.getViewBounds(t,Up,Np),e.subVectors(Np,Up)}setViewOffset(t,e,i,n,s,a){this.aspect=t/e,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=this.near,e=t*Math.tan(.5*po*this.fov)/this.zoom,i=2*e,n=this.aspect*i,s=-.5*n,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;s+=a.offsetX*n/l,e-=a.offsetY*i/c,n*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(s+=t*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+n,e,e-i,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.fov=this.fov,e.object.zoom=this.zoom,e.object.near=this.near,e.object.far=this.far,e.object.focus=this.focus,e.object.aspect=this.aspect,this.view!==null&&(e.object.view=Object.assign({},this.view)),e.object.filmGauge=this.filmGauge,e.object.filmOffset=this.filmOffset,e}};var ts=class extends Qr{constructor(t=-1,e=1,i=1,n=-1,s=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=e,this.top=i,this.bottom=n,this.near=s,this.far=a,this.updateProjectionMatrix()}copy(t,e){return super.copy(t,e),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,e,i,n,s,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=e,this.view.offsetX=i,this.view.offsetY=n,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let t=(this.right-this.left)/(2*this.zoom),e=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,n=(this.top+this.bottom)/2,s=i-t,a=i+t,o=n+e,l=n-e;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=c*this.view.offsetX,a=s+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(s,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){let e=super.toJSON(t);return e.object.zoom=this.zoom,e.object.left=this.left,e.object.right=this.right,e.object.top=this.top,e.object.bottom=this.bottom,e.object.near=this.near,e.object.far=this.far,this.view!==null&&(e.object.view=Object.assign({},this.view)),e}},bh=class extends Sh{constructor(){super(new ts(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},la=class extends aa{constructor(t,e){super(t,e),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(je.DEFAULT_UP),this.updateMatrix(),this.target=new je,this.shadow=new bh}dispose(){super.dispose(),this.shadow.dispose()}copy(t){return super.copy(t),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}toJSON(t){let e=super.toJSON(t);return e.object.shadow=this.shadow.toJSON(),e.object.target=this.target.uuid,e}};var Di=class extends Kt{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(t){return super.copy(t),this.instanceCount=t.instanceCount,this}toJSON(){let t=super.toJSON();return t.instanceCount=this.instanceCount,t.isInstancedBufferGeometry=!0,t}};var l_=new Lt,c_=new Lt,h_=new Lt;var Hr=-90,rl=class extends je{constructor(t,e,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let n=new Ue(Hr,1,t,e);n.layers=this.layers,this.add(n);let s=new Ue(Hr,1,t,e);s.layers=this.layers,this.add(s);let a=new Ue(Hr,1,t,e);a.layers=this.layers,this.add(a);let o=new Ue(Hr,1,t,e);o.layers=this.layers,this.add(o);let l=new Ue(Hr,1,t,e);l.layers=this.layers,this.add(l);let c=new Ue(Hr,1,t,e);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let t=this.coordinateSystem,e=this.children.concat(),[i,n,s,a,o,l]=e;for(let c of e)this.remove(c);if(t===gn)i.up.set(0,1,0),i.lookAt(1,0,0),n.up.set(0,1,0),n.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else{if(t!==jr)throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);i.up.set(0,-1,0),i.lookAt(-1,0,0),n.up.set(0,-1,0),n.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1)}for(let c of e)this.add(c),c.updateMatrixWorld()}update(t,e){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:n}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());let[s,a,o,l,c,h]=this.children,u=t.getRenderTarget(),p=t.getActiveCubeFace(),d=t.getActiveMipmapLevel(),m=t.xr.enabled;t.xr.enabled=!1;let f=i.texture.generateMipmaps;i.texture.generateMipmaps=!1;let x=!1;x=t.isWebGLRenderer===!0?t.state.buffers.depth.getReversed():t.reversedDepthBuffer,t.setRenderTarget(i,0,n),x&&t.autoClear===!1&&t.clearDepth(),t.render(e,s),t.setRenderTarget(i,1,n),x&&t.autoClear===!1&&t.clearDepth(),t.render(e,a),t.setRenderTarget(i,2,n),x&&t.autoClear===!1&&t.clearDepth(),t.render(e,o),t.setRenderTarget(i,3,n),x&&t.autoClear===!1&&t.clearDepth(),t.render(e,l),t.setRenderTarget(i,4,n),x&&t.autoClear===!1&&t.clearDepth(),t.render(e,c),i.texture.generateMipmaps=f,t.setRenderTarget(i,5,n),x&&t.autoClear===!1&&t.clearDepth(),t.render(e,h),t.setRenderTarget(u,p,d),t.xr.enabled=m,i.texture.needsPMREMUpdate=!0}},sl=class extends Ue{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t}};var u_=new b,d_=new pe,p_=new b,f_=new b,m_=new b;var g_=new b,v_=new pe,x_=new b,__=new b;var Ru="\\[\\]\\.:\\/",c0=new RegExp("["+Ru+"]","g"),ph="[^"+Ru+"]",h0="[^"+Ru.replace("\\.","")+"]",u0=new RegExp("^"+/((?:WC+[\/:])*)/.source.replace("WC",ph)+/(WCOD+)?/.source.replace("WCOD",h0)+/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",ph)+/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",ph)+"$"),d0=["material","materials","bones","map"],ue=class r{constructor(t,e,i){this.path=e,this.parsedPath=i||r.parseTrackName(e),this.node=r.findNode(t,this.parsedPath.nodeName),this.rootNode=t,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(t,e,i){return t&&t.isAnimationObjectGroup?new r.Composite(t,e,i):new r(t,e,i)}static sanitizeNodeName(t){return t.replace(/\s/g,"_").replace(c0,"")}static parseTrackName(t){let e=u0.exec(t);if(e===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+t);let i={nodeName:e[2],objectName:e[3],objectIndex:e[4],propertyName:e[5],propertyIndex:e[6]},n=i.nodeName&&i.nodeName.lastIndexOf(".");if(n!==void 0&&n!==-1){let s=i.nodeName.substring(n+1);d0.indexOf(s)!==-1&&(i.nodeName=i.nodeName.substring(0,n),i.objectName=s)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+t);return i}static findNode(t,e){if(e===void 0||e===""||e==="."||e===-1||e===t.name||e===t.uuid)return t;if(t.skeleton){let i=t.skeleton.getBoneByName(e);if(i!==void 0)return i}if(t.children){let i=function(s){for(let a=0;a<s.length;a++){let o=s[a];if(o.name===e||o.uuid===e)return o;let l=i(o.children);if(l)return l}return null},n=i(t.children);if(n)return n}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(t,e){t[e]=this.targetObject[this.propertyName]}_getValue_array(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)t[e++]=i[n]}_getValue_arrayElement(t,e){t[e]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(t,e){this.resolvedProperty.toArray(t,e)}_setValue_direct(t,e){this.targetObject[this.propertyName]=t[e]}_setValue_direct_setNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(t,e){this.targetObject[this.propertyName]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=t[e++]}_setValue_array_setNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=t[e++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(t,e){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=t[e++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(t,e){this.resolvedProperty[this.propertyIndex]=t[e]}_setValue_arrayElement_setNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty[this.propertyIndex]=t[e],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(t,e){this.resolvedProperty.fromArray(t,e)}_setValue_fromArray_setNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(t,e){this.resolvedProperty.fromArray(t,e),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(t,e){this.bind(),this.getValue(t,e)}_setValue_unbound(t,e){this.bind(),this.setValue(t,e)}bind(){let t=this.node,e=this.parsedPath,i=e.objectName,n=e.propertyName,s=e.propertyIndex;if(t||(t=r.findNode(this.rootNode,e.nodeName),this.node=t),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!t)return void At("PropertyBinding: No target node found for track: "+this.path+".");if(i){let c=e.objectIndex;switch(i){case"materials":if(!t.material)return void Et("PropertyBinding: Can not bind to material as node does not have a material.",this);if(!t.material.materials)return void Et("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);t=t.material.materials;break;case"bones":if(!t.skeleton)return void Et("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);t=t.skeleton.bones;for(let h=0;h<t.length;h++)if(t[h].name===c){c=h;break}break;case"map":if("map"in t){t=t.map;break}if(!t.material)return void Et("PropertyBinding: Can not bind to material as node does not have a material.",this);if(!t.material.map)return void Et("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);t=t.material.map;break;default:if(t[i]===void 0)return void Et("PropertyBinding: Can not bind to objectName of node undefined.",this);t=t[i]}if(c!==void 0){if(t[c]===void 0)return void Et("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,t);t=t[c]}}let a=t[n];if(a===void 0)return void Et("PropertyBinding: Trying to update property for track: "+e.nodeName+"."+n+" but it wasn't found.",t);let o=this.Versioning.None;this.targetObject=t,t.isMaterial===!0?o=this.Versioning.NeedsUpdate:t.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(s!==void 0){if(n==="morphTargetInfluences"){if(!t.geometry)return void Et("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);if(!t.geometry.morphAttributes)return void Et("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);t.morphTargetDictionary[s]!==void 0&&(s=t.morphTargetDictionary[s])}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=s}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=n;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};ue.Composite=class{constructor(r,t,e){let i=e||ue.parseTrackName(t);this._targetGroup=r,this._bindings=r.subscribe_(t,i)}getValue(r,t){this.bind();let e=this._targetGroup.nCachedObjects_,i=this._bindings[e];i!==void 0&&i.getValue(r,t)}setValue(r,t){let e=this._bindings;for(let i=this._targetGroup.nCachedObjects_,n=e.length;i!==n;++i)e[i].setValue(r,t)}bind(){let r=this._bindings;for(let t=this._targetGroup.nCachedObjects_,e=r.length;t!==e;++t)r[t].bind()}unbind(){let r=this._bindings;for(let t=this._targetGroup.nCachedObjects_,e=r.length;t!==e;++t)r[t].unbind()}},ue.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},ue.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},ue.prototype.GetterByBindingType=[ue.prototype._getValue_direct,ue.prototype._getValue_array,ue.prototype._getValue_arrayElement,ue.prototype._getValue_toArray],ue.prototype.SetterByBindingTypeAndVersioning=[[ue.prototype._setValue_direct,ue.prototype._setValue_direct_setNeedsUpdate,ue.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[ue.prototype._setValue_array,ue.prototype._setValue_array_setNeedsUpdate,ue.prototype._setValue_array_setMatrixWorldNeedsUpdate],[ue.prototype._setValue_arrayElement,ue.prototype._setValue_arrayElement_setNeedsUpdate,ue.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[ue.prototype._setValue_fromArray,ue.prototype._setValue_fromArray_setNeedsUpdate,ue.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var y_=new Float32Array(1);var ca=class extends yo{constructor(t,e,i=1){super(t,e),this.isInstancedInterleavedBuffer=!0,this.meshPerAttribute=i}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}clone(t){let e=super.clone(t);return e.meshPerAttribute=this.meshPerAttribute,e}toJSON(t){let e=super.toJSON(t);return e.isInstancedInterleavedBuffer=!0,e.meshPerAttribute=this.meshPerAttribute,e}};var M_=new Lt;var Nu=class Nu{constructor(t,e,i,n){this.elements=[1,0,0,1],t!==void 0&&this.set(t,e,i,n)}identity(){return this.set(1,0,0,1),this}fromArray(t,e=0){for(let i=0;i<4;i++)this.elements[i]=t[i+e];return this}set(t,e,i,n){let s=this.elements;return s[0]=t,s[2]=e,s[1]=i,s[3]=n,this}};Nu.prototype.isMatrix2=!0;var Th=Nu,S_=new nt;var b_=new b,T_=new b,w_=new b,A_=new b,E_=new b,C_=new b,R_=new b;var P_=new b;var I_=new b,L_=new Lt,D_=new Lt;var U_=new b,N_=new Ot,F_=new Ot;var O_=new b,B_=new b,z_=new b;var k_=new b,G_=new Qr;var V_=new yi;var H_=new b;function Pu(r,t,e,i){let n=(function(s){switch(s){case mi:case Hh:return{byteLength:1,components:1};case rs:case Wh:case $i:return{byteLength:2,components:1};case ml:case gl:return{byteLength:2,components:4};case xn:case fl:case Si:return{byteLength:4,components:1};case Xh:case jh:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${s}.`)})(i);switch(e){case 1021:return r*t;case vl:case xl:return r*t/n.components*n.byteLength;case 1030:case 1031:return r*t*2/n.components*n.byteLength;case 1022:return r*t*3/n.components*n.byteLength;case Ni:case 1033:return r*t*4/n.components*n.byteLength;case 33776:case 33777:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*8;case 33778:case 33779:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case 35841:case 35843:return Math.max(r,16)*Math.max(t,8)/4;case 35840:case 35842:return Math.max(r,8)*Math.max(t,8)/2;case 36196:case 37492:case 37488:case 37489:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*8;case 37496:case 37490:case 37491:case 37808:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case 37809:return Math.floor((r+4)/5)*Math.floor((t+3)/4)*16;case 37810:return Math.floor((r+4)/5)*Math.floor((t+4)/5)*16;case 37811:return Math.floor((r+5)/6)*Math.floor((t+4)/5)*16;case 37812:return Math.floor((r+5)/6)*Math.floor((t+5)/6)*16;case 37813:return Math.floor((r+7)/8)*Math.floor((t+4)/5)*16;case 37814:return Math.floor((r+7)/8)*Math.floor((t+5)/6)*16;case 37815:return Math.floor((r+7)/8)*Math.floor((t+7)/8)*16;case 37816:return Math.floor((r+9)/10)*Math.floor((t+4)/5)*16;case 37817:return Math.floor((r+9)/10)*Math.floor((t+5)/6)*16;case 37818:return Math.floor((r+9)/10)*Math.floor((t+7)/8)*16;case 37819:return Math.floor((r+9)/10)*Math.floor((t+9)/10)*16;case 37820:return Math.floor((r+11)/12)*Math.floor((t+9)/10)*16;case 37821:return Math.floor((r+11)/12)*Math.floor((t+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(r/4)*Math.ceil(t/4)*16;case 36283:case 36284:return Math.ceil(r/4)*Math.ceil(t/4)*8;case 36285:case 36286:return Math.ceil(r/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${e} format.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"185"}})),typeof window<"u"&&(window.__THREE__?At("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="185");/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function Yf(){let r=null,t=!1,e=null,i=null;function n(s,a){e(s,a),i=r.requestAnimationFrame(n)}return{start:function(){t!==!0&&e!==null&&r!==null&&(i=r.requestAnimationFrame(n),t=!0)},stop:function(){r!==null&&r.cancelAnimationFrame(i),t=!1},setAnimationLoop:function(s){e=s},setContext:function(s){r=s}}}function f0(r){let t=new WeakMap;return{get:function(e){return e.isInterleavedBufferAttribute&&(e=e.data),t.get(e)},remove:function(e){e.isInterleavedBufferAttribute&&(e=e.data);let i=t.get(e);i&&(r.deleteBuffer(i.buffer),t.delete(e))},update:function(e,i){if(e.isInterleavedBufferAttribute&&(e=e.data),e.isGLBufferAttribute){let s=t.get(e);return void((!s||s.version<e.version)&&t.set(e,{buffer:e.buffer,type:e.type,bytesPerElement:e.elementSize,version:e.version}))}let n=t.get(e);if(n===void 0)t.set(e,(function(s,a){let o=s.array,l=s.usage,c=o.byteLength,h=r.createBuffer(),u;if(r.bindBuffer(a,h),r.bufferData(a,o,l),s.onUploadCallback(),o instanceof Float32Array)u=r.FLOAT;else if(typeof Float16Array<"u"&&o instanceof Float16Array)u=r.HALF_FLOAT;else if(o instanceof Uint16Array)u=s.isFloat16BufferAttribute?r.HALF_FLOAT:r.UNSIGNED_SHORT;else if(o instanceof Int16Array)u=r.SHORT;else if(o instanceof Uint32Array)u=r.UNSIGNED_INT;else if(o instanceof Int32Array)u=r.INT;else if(o instanceof Int8Array)u=r.BYTE;else if(o instanceof Uint8Array)u=r.UNSIGNED_BYTE;else{if(!(o instanceof Uint8ClampedArray))throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+o);u=r.UNSIGNED_BYTE}return{buffer:h,type:u,bytesPerElement:o.BYTES_PER_ELEMENT,version:s.version,size:c}})(e,i));else if(n.version<e.version){if(n.size!==e.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");(function(s,a,o){let l=a.array,c=a.updateRanges;if(r.bindBuffer(o,s),c.length===0)r.bufferSubData(o,0,l);else{c.sort((u,p)=>u.start-p.start);let h=0;for(let u=1;u<c.length;u++){let p=c[h],d=c[u];d.start<=p.start+p.count+1?p.count=Math.max(p.count,d.start+d.count-p.start):(++h,c[h]=d)}c.length=h+1;for(let u=0,p=c.length;u<p;u++){let d=c[u];r.bufferSubData(o,d.start*l.BYTES_PER_ELEMENT,l,d.start,d.count)}a.clearUpdateRanges()}a.onUploadCallback()})(n.buffer,e,i),n.version=e.version}}}}var Bt={alphahash_fragment:`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,alphahash_pars_fragment:`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,alphamap_fragment:`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,alphamap_pars_fragment:`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,alphatest_fragment:`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,alphatest_pars_fragment:`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,aomap_fragment:`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,aomap_pars_fragment:`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,batching_pars_vertex:`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec4 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 );
	}
#endif`,batching_vertex:`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,begin_vertex:`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,beginnormal_vertex:`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,bsdfs:`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,iridescence_fragment:`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,bumpmap_pars_fragment:`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,clipping_planes_fragment:`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,clipping_planes_pars_fragment:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,clipping_planes_pars_vertex:`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,clipping_planes_vertex:`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,color_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#endif`,color_pars_fragment:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#endif`,color_pars_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec4 vColor;
#endif`,color_vertex:`#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec4( 1.0 );
#endif
#ifdef USE_COLOR_ALPHA
	vColor *= color;
#elif defined( USE_COLOR )
	vColor.rgb *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.rgb *= instanceColor.rgb;
#endif
#ifdef USE_BATCHING_COLOR
	vColor *= getBatchingColor( getIndirectIndex( gl_DrawID ) );
#endif`,common:`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
#define inverseTransformDirection transformDirectionByInverseViewMatrix
vec3 transformNormalByInverseViewMatrix( in vec3 normal, in mat4 viewMatrix ) {
	return normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
}
vec3 transformDirectionByInverseViewMatrix( in vec3 dir, in mat4 viewMatrix ) {
	return normalize( ( vec4( dir, 0.0 ) * viewMatrix ).xyz );
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,cube_uv_reflection_fragment:`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,defaultnormal_vertex:`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
#endif`,displacementmap_pars_vertex:`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,displacementmap_vertex:`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,emissivemap_fragment:`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,emissivemap_pars_fragment:`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,colorspace_fragment:"gl_FragColor = linearToOutputTexel( gl_FragColor );",colorspace_pars_fragment:`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,envmap_fragment:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * reflectVec );
		#ifdef ENVMAP_BLENDING_MULTIPLY
			outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_MIX )
			outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
		#elif defined( ENVMAP_BLENDING_ADD )
			outgoingLight += envColor.xyz * specularStrength * reflectivity;
		#endif
	#endif
#endif`,envmap_common_pars_fragment:`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
#endif`,envmap_pars_fragment:`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,envmap_pars_vertex:`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,envmap_physical_pars_fragment:`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );
			reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,envmap_vertex:`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,fog_vertex:`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,fog_pars_vertex:`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,fog_fragment:`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,fog_pars_fragment:`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,gradientmap_pars_fragment:`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,lightmap_pars_fragment:`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,lights_lambert_fragment:`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,lights_lambert_pars_fragment:`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,lights_pars_begin:`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif
#include <lightprobes_pars_fragment>`,lights_toon_fragment:`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,lights_toon_pars_fragment:`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,lights_phong_fragment:`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,lights_phong_pars_fragment:`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,lights_physical_fragment:`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
material.metalness = metalnessFactor;
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor;
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = vec3( 0.04 );
	material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.0001, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,lights_physical_pars_fragment:`uniform sampler2D dfgLUT;
struct PhysicalMaterial {
	vec3 diffuseColor;
	vec3 diffuseContribution;
	vec3 specularColor;
	vec3 specularColorBlended;
	float roughness;
	float metalness;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
		vec3 iridescenceFresnelDielectric;
		vec3 iridescenceFresnelMetallic;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		return 0.5 / max( gv + gl, EPSILON );
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColorBlended;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transpose( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float rInv = 1.0 / ( roughness + 0.1 );
	float a = -1.9362 + 1.0678 * roughness + 0.4573 * r2 - 0.8469 * rInv;
	float b = -0.6014 + 0.5538 * roughness - 0.4670 * r2 - 0.1255 * rInv;
	float DG = exp( a * dotNV + b );
	return saturate( DG );
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 fab = texture2D( dfgLUT, vec2( roughness, dotNV ) ).rg;
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
vec3 BRDF_GGX_Multiscatter( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 singleScatter = BRDF_GGX( lightDir, viewDir, normal, material );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	vec2 dfgV = texture2D( dfgLUT, vec2( material.roughness, dotNV ) ).rg;
	vec2 dfgL = texture2D( dfgLUT, vec2( material.roughness, dotNL ) ).rg;
	vec3 FssEss_V = material.specularColorBlended * dfgV.x + material.specularF90 * dfgV.y;
	vec3 FssEss_L = material.specularColorBlended * dfgL.x + material.specularF90 * dfgL.y;
	float Ess_V = dfgV.x + dfgV.y;
	float Ess_L = dfgL.x + dfgL.y;
	float Ems_V = 1.0 - Ess_V;
	float Ems_L = 1.0 - Ess_L;
	vec3 Favg = material.specularColorBlended + ( 1.0 - material.specularColorBlended ) * 0.047619;
	vec3 Fms = FssEss_V * FssEss_L * Favg / ( 1.0 - Ems_V * Ems_L * Favg + EPSILON );
	float compensationFactor = Ems_V * Ems_L;
	vec3 multiScatter = Fms * compensationFactor;
	return singleScatter + multiScatter;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColorBlended * t2.x + ( material.specularF90 - material.specularColorBlended ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseContribution * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
		#ifdef USE_CLEARCOAT
			vec3 Ncc = geometryClearcoatNormal;
			vec2 uvClearcoat = LTC_Uv( Ncc, viewDir, material.clearcoatRoughness );
			vec4 t1Clearcoat = texture2D( ltc_1, uvClearcoat );
			vec4 t2Clearcoat = texture2D( ltc_2, uvClearcoat );
			mat3 mInvClearcoat = mat3(
				vec3( t1Clearcoat.x, 0, t1Clearcoat.y ),
				vec3(             0, 1,             0 ),
				vec3( t1Clearcoat.z, 0, t1Clearcoat.w )
			);
			vec3 fresnelClearcoat = material.clearcoatF0 * t2Clearcoat.x + ( material.clearcoatF90 - material.clearcoatF0 ) * t2Clearcoat.y;
			clearcoatSpecularDirect += lightColor * fresnelClearcoat * LTC_Evaluate( Ncc, viewDir, position, mInvClearcoat, rectCoords );
		#endif
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
 
 		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
 
 		float sheenAlbedoV = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
 		float sheenAlbedoL = IBLSheenBRDF( geometryNormal, directLight.direction, material.sheenRoughness );
 
 		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * max( sheenAlbedoV, sheenAlbedoL );
 
 		irradiance *= sheenEnergyComp;
 
 	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX_Multiscatter( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 diffuse = irradiance * BRDF_Lambert( material.diffuseContribution );
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		diffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectDiffuse += diffuse;
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness ) * RECIPROCAL_PI;
 	#endif
	vec3 singleScatteringDielectric = vec3( 0.0 );
	vec3 multiScatteringDielectric = vec3( 0.0 );
	vec3 singleScatteringMetallic = vec3( 0.0 );
	vec3 multiScatteringMetallic = vec3( 0.0 );
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnelDielectric, material.roughness, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.diffuseColor, material.specularF90, material.iridescence, material.iridescenceFresnelMetallic, material.roughness, singleScatteringMetallic, multiScatteringMetallic );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScatteringDielectric, multiScatteringDielectric );
		computeMultiscattering( geometryNormal, geometryViewDir, material.diffuseColor, material.specularF90, material.roughness, singleScatteringMetallic, multiScatteringMetallic );
	#endif
	vec3 singleScattering = mix( singleScatteringDielectric, singleScatteringMetallic, material.metalness );
	vec3 multiScattering = mix( multiScatteringDielectric, multiScatteringMetallic, material.metalness );
	vec3 totalScatteringDielectric = singleScatteringDielectric + multiScatteringDielectric;
	vec3 diffuse = material.diffuseContribution * ( 1.0 - totalScatteringDielectric );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	vec3 indirectSpecular = radiance * singleScattering;
	indirectSpecular += multiScattering * cosineWeightedIrradiance;
	vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;
	#ifdef USE_SHEEN
		float sheenAlbedo = IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
		float sheenEnergyComp = 1.0 - max3( material.sheenColor ) * sheenAlbedo;
		indirectSpecular *= sheenEnergyComp;
		indirectDiffuse *= sheenEnergyComp;
	#endif
	reflectedLight.indirectSpecular += indirectSpecular;
	reflectedLight.indirectDiffuse += indirectDiffuse;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,lights_fragment_begin:`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnelDielectric = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceFresnelMetallic = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.diffuseColor );
		material.iridescenceFresnel = mix( material.iridescenceFresnelDielectric, material.iridescenceFresnelMetallic, material.metalness );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS ) && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
	#ifdef USE_LIGHT_PROBES_GRID
		vec3 probeWorldPos = ( ( vec4( geometryPosition, 1.0 ) - viewMatrix[ 3 ] ) * viewMatrix ).xyz;
		vec3 probeWorldNormal = transformNormalByInverseViewMatrix( geometryNormal, viewMatrix );
		irradiance += getLightProbeGridIrradiance( probeWorldPos, probeWorldNormal );
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,lights_fragment_maps:`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
		#if defined( STANDARD ) || defined( LAMBERT ) || defined( PHONG )
			iblIrradiance += getIBLIrradiance( geometryNormal );
		#endif
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,lights_fragment_end:`#if defined( RE_IndirectDiffuse )
	#if defined( LAMBERT ) || defined( PHONG )
		irradiance += iblIrradiance;
	#endif
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,lightprobes_pars_fragment:`#ifdef USE_LIGHT_PROBES_GRID
uniform highp sampler3D probesSH;
uniform vec3 probesMin;
uniform vec3 probesMax;
uniform vec3 probesResolution;
vec3 getLightProbeGridIrradiance( vec3 worldPos, vec3 worldNormal ) {
	vec3 res = probesResolution;
	vec3 gridRange = probesMax - probesMin;
	vec3 resMinusOne = res - 1.0;
	vec3 probeSpacing = gridRange / resMinusOne;
	vec3 samplePos = worldPos + worldNormal * probeSpacing * 0.5;
	vec3 uvw = clamp( ( samplePos - probesMin ) / gridRange, 0.0, 1.0 );
	uvw = uvw * resMinusOne / res + 0.5 / res;
	float nz          = res.z;
	float paddedSlices = nz + 2.0;
	float atlasDepth  = 7.0 * paddedSlices;
	float uvZBase     = uvw.z * nz + 1.0;
	vec4 s0 = texture( probesSH, vec3( uvw.xy, ( uvZBase                       ) / atlasDepth ) );
	vec4 s1 = texture( probesSH, vec3( uvw.xy, ( uvZBase +       paddedSlices   ) / atlasDepth ) );
	vec4 s2 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 2.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s3 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 3.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s4 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 4.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s5 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 5.0 * paddedSlices   ) / atlasDepth ) );
	vec4 s6 = texture( probesSH, vec3( uvw.xy, ( uvZBase + 6.0 * paddedSlices   ) / atlasDepth ) );
	vec3 c0 = s0.xyz;
	vec3 c1 = vec3( s0.w, s1.xy );
	vec3 c2 = vec3( s1.zw, s2.x );
	vec3 c3 = s2.yzw;
	vec3 c4 = s3.xyz;
	vec3 c5 = vec3( s3.w, s4.xy );
	vec3 c6 = vec3( s4.zw, s5.x );
	vec3 c7 = s5.yzw;
	vec3 c8 = s6.xyz;
	float x = worldNormal.x, y = worldNormal.y, z = worldNormal.z;
	vec3 result = c0 * 0.886227;
	result += c1 * 2.0 * 0.511664 * y;
	result += c2 * 2.0 * 0.511664 * z;
	result += c3 * 2.0 * 0.511664 * x;
	result += c4 * 2.0 * 0.429043 * x * y;
	result += c5 * 2.0 * 0.429043 * y * z;
	result += c6 * ( 0.743125 * z * z - 0.247708 );
	result += c7 * 2.0 * 0.429043 * x * z;
	result += c8 * 0.429043 * ( x * x - y * y );
	return max( result, vec3( 0.0 ) );
}
#endif`,logdepthbuf_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,logdepthbuf_pars_fragment:`#if defined( USE_LOGARITHMIC_DEPTH_BUFFER )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_pars_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,logdepthbuf_vertex:`#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,map_fragment:`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,map_pars_fragment:`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,map_particle_fragment:`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,map_particle_pars_fragment:`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,metalnessmap_fragment:`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,metalnessmap_pars_fragment:`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,morphinstance_vertex:`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,morphcolor_vertex:`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,morphnormal_vertex:`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,morphtarget_pars_vertex:`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,morphtarget_vertex:`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,normal_fragment_begin:`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#ifdef DOUBLE_SIDED
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#ifdef DOUBLE_SIDED
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,normal_fragment_maps:`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#if defined( USE_PACKED_NORMALMAP )
		mapN = vec3( mapN.xy, sqrt( saturate( 1.0 - dot( mapN.xy, mapN.xy ) ) ) );
	#endif
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,normal_pars_fragment:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_pars_vertex:`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,normal_vertex:`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
		#ifdef FLIP_SIDED
			vBitangent = - vBitangent;
		#endif
	#endif
#endif`,normalmap_pars_fragment:`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,clearcoat_normal_fragment_begin:`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,clearcoat_normal_fragment_maps:`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,clearcoat_pars_fragment:`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,iridescence_pars_fragment:`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,opaque_fragment:`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,packing:`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	#ifdef USE_REVERSED_DEPTH_BUFFER
	
		return depth * ( far - near ) - far;
	#else
		return depth * ( near - far ) - near;
	#endif
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	
	#ifdef USE_REVERSED_DEPTH_BUFFER
		return ( near * far ) / ( ( near - far ) * depth - near );
	#else
		return ( near * far ) / ( ( far - near ) * depth - far );
	#endif
}`,premultiplied_alpha_fragment:`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,project_vertex:`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,dithering_fragment:`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,dithering_pars_fragment:`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,roughnessmap_fragment:`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,roughnessmap_pars_fragment:`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,shadowmap_pars_fragment:`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
			uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform sampler2DShadow spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#else
			uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		#endif
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#if defined( SHADOWMAP_TYPE_PCF )
			uniform samplerCubeShadow pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#elif defined( SHADOWMAP_TYPE_BASIC )
			uniform samplerCube pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		#endif
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float interleavedGradientNoise( vec2 position ) {
			return fract( 52.9829189 * fract( dot( position, vec2( 0.06711056, 0.00583715 ) ) ) );
		}
		vec2 vogelDiskSample( int sampleIndex, int samplesCount, float phi ) {
			const float goldenAngle = 2.399963229728653;
			float r = sqrt( ( float( sampleIndex ) + 0.5 ) / float( samplesCount ) );
			float theta = float( sampleIndex ) * goldenAngle + phi;
			return vec2( cos( theta ), sin( theta ) ) * r;
		}
	#endif
	#if defined( SHADOWMAP_TYPE_PCF )
		float getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			shadowCoord.z += shadowBias;
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
				float radius = shadowRadius * texelSize.x;
				float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
				shadow = (
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 0, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 1, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 2, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 3, 5, phi ) * radius, shadowCoord.z ) ) +
					texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( 4, 5, phi ) * radius, shadowCoord.z ) )
				) * 0.2;
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#elif defined( SHADOWMAP_TYPE_VSM )
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				vec2 distribution = texture2D( shadowMap, shadowCoord.xy ).rg;
				float mean = distribution.x;
				float variance = distribution.y * distribution.y;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					float hard_shadow = step( mean, shadowCoord.z );
				#else
					float hard_shadow = step( shadowCoord.z, mean );
				#endif
				
				if ( hard_shadow == 1.0 ) {
					shadow = 1.0;
				} else {
					variance = max( variance, 0.0000001 );
					float d = shadowCoord.z - mean;
					float p_max = variance / ( variance + d * d );
					p_max = clamp( ( p_max - 0.3 ) / 0.65, 0.0, 1.0 );
					shadow = max( hard_shadow, p_max );
				}
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#else
		float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
			float shadow = 1.0;
			shadowCoord.xyz /= shadowCoord.w;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				shadowCoord.z -= shadowBias;
			#else
				shadowCoord.z += shadowBias;
			#endif
			bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
			bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
			if ( frustumTest ) {
				float depth = texture2D( shadowMap, shadowCoord.xy ).r;
				#ifdef USE_REVERSED_DEPTH_BUFFER
					shadow = step( depth, shadowCoord.z );
				#else
					shadow = step( shadowCoord.z, depth );
				#endif
			}
			return mix( 1.0, shadow, shadowIntensity );
		}
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	#if defined( SHADOWMAP_TYPE_PCF )
	float getPointShadow( samplerCubeShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 bd3D = normalize( lightToPosition );
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			#ifdef USE_REVERSED_DEPTH_BUFFER
				float dp = ( shadowCameraNear * ( shadowCameraFar - viewSpaceZ ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp -= shadowBias;
			#else
				float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
				dp += shadowBias;
			#endif
			float texelSize = shadowRadius / shadowMapSize.x;
			vec3 absDir = abs( bd3D );
			vec3 tangent = absDir.x > absDir.z ? vec3( 0.0, 1.0, 0.0 ) : vec3( 1.0, 0.0, 0.0 );
			tangent = normalize( cross( bd3D, tangent ) );
			vec3 bitangent = cross( bd3D, tangent );
			float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;
			vec2 sample0 = vogelDiskSample( 0, 5, phi );
			vec2 sample1 = vogelDiskSample( 1, 5, phi );
			vec2 sample2 = vogelDiskSample( 2, 5, phi );
			vec2 sample3 = vogelDiskSample( 3, 5, phi );
			vec2 sample4 = vogelDiskSample( 4, 5, phi );
			shadow = (
				texture( shadowMap, vec4( bd3D + ( tangent * sample0.x + bitangent * sample0.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample1.x + bitangent * sample1.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample2.x + bitangent * sample2.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample3.x + bitangent * sample3.y ) * texelSize, dp ) ) +
				texture( shadowMap, vec4( bd3D + ( tangent * sample4.x + bitangent * sample4.y ) * texelSize, dp ) )
			) * 0.2;
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#elif defined( SHADOWMAP_TYPE_BASIC )
	float getPointShadow( samplerCube shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		vec3 absVec = abs( lightToPosition );
		float viewSpaceZ = max( max( absVec.x, absVec.y ), absVec.z );
		if ( viewSpaceZ - shadowCameraFar <= 0.0 && viewSpaceZ - shadowCameraNear >= 0.0 ) {
			float dp = ( shadowCameraFar * ( viewSpaceZ - shadowCameraNear ) ) / ( viewSpaceZ * ( shadowCameraFar - shadowCameraNear ) );
			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			float depth = textureCube( shadowMap, bd3D ).r;
			#ifdef USE_REVERSED_DEPTH_BUFFER
				depth = 1.0 - depth;
			#endif
			shadow = step( dp, depth );
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
	#endif
#endif`,shadowmap_pars_vertex:`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,shadowmap_vertex:`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	#ifdef HAS_NORMAL
		vec3 shadowWorldNormal = transformNormalByInverseViewMatrix( transformedNormal, viewMatrix );
	#else
		vec3 shadowWorldNormal = vec3( 0.0 );
	#endif
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,shadowmask_pars_fragment:`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0 && ( defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_BASIC ) )
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,skinbase_vertex:`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,skinning_pars_vertex:`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,skinning_vertex:`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,skinnormal_vertex:`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,specularmap_fragment:`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,specularmap_pars_fragment:`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,tonemapping_fragment:`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,tonemapping_pars_fragment:`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,transmission_fragment:`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = transformNormalByInverseViewMatrix( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseContribution, material.specularColorBlended, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,transmission_pars_fragment:`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,uv_pars_fragment:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_pars_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,uv_vertex:`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,worldpos_vertex:`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`,background_vert:`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,background_frag:`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,backgroundCube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,backgroundCube_frag:`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vWorldDirection );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,cube_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,cube_frag:`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,depth_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,depth_frag:`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSED_DEPTH_BUFFER
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,distance_vert:`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,distance_frag:`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = vec4( dist, 0.0, 0.0, 1.0 );
}`,equirect_vert:`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,equirect_frag:`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,linedashed_vert:`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,linedashed_frag:`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,meshbasic_vert:`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,meshbasic_frag:`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshlambert_vert:`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshlambert_frag:`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshmatcap_vert:`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,meshmatcap_frag:`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshnormal_vert:`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,meshnormal_frag:`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( normalize( normal ) * 0.5 + 0.5, diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,meshphong_vert:`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshphong_frag:`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshphysical_vert:`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,meshphysical_frag:`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
 
		outgoingLight = outgoingLight + sheenSpecularDirect + sheenSpecularIndirect;
 
 	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,meshtoon_vert:`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,meshtoon_frag:`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,points_vert:`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,points_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,shadow_vert:`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,shadow_frag:`uniform vec3 color;
uniform float opacity;
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,sprite_vert:`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,sprite_frag:`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`},ct={common:{diffuse:{value:new Ot(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ut},alphaMap:{value:null},alphaMapTransform:{value:new Ut},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ut}},envmap:{envMap:{value:null},envMapRotation:{value:new Ut},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ut}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ut}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ut},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ut},normalScale:{value:new nt(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ut},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ut}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ut}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ut}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Ot(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:null},probesMin:{value:new b},probesMax:{value:new b},probesResolution:{value:new b}},points:{diffuse:{value:new Ot(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ut},alphaTest:{value:0},uvTransform:{value:new Ut}},sprite:{diffuse:{value:new Ot(16777215)},opacity:{value:1},center:{value:new nt(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ut},alphaMap:{value:null},alphaMapTransform:{value:new Ut},alphaTest:{value:0}}},tn={basic:{uniforms:Ye([ct.common,ct.specularmap,ct.envmap,ct.aomap,ct.lightmap,ct.fog]),vertexShader:Bt.meshbasic_vert,fragmentShader:Bt.meshbasic_frag},lambert:{uniforms:Ye([ct.common,ct.specularmap,ct.envmap,ct.aomap,ct.lightmap,ct.emissivemap,ct.bumpmap,ct.normalmap,ct.displacementmap,ct.fog,ct.lights,{emissive:{value:new Ot(0)},envMapIntensity:{value:1}}]),vertexShader:Bt.meshlambert_vert,fragmentShader:Bt.meshlambert_frag},phong:{uniforms:Ye([ct.common,ct.specularmap,ct.envmap,ct.aomap,ct.lightmap,ct.emissivemap,ct.bumpmap,ct.normalmap,ct.displacementmap,ct.fog,ct.lights,{emissive:{value:new Ot(0)},specular:{value:new Ot(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Bt.meshphong_vert,fragmentShader:Bt.meshphong_frag},standard:{uniforms:Ye([ct.common,ct.envmap,ct.aomap,ct.lightmap,ct.emissivemap,ct.bumpmap,ct.normalmap,ct.displacementmap,ct.roughnessmap,ct.metalnessmap,ct.fog,ct.lights,{emissive:{value:new Ot(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Bt.meshphysical_vert,fragmentShader:Bt.meshphysical_frag},toon:{uniforms:Ye([ct.common,ct.aomap,ct.lightmap,ct.emissivemap,ct.bumpmap,ct.normalmap,ct.displacementmap,ct.gradientmap,ct.fog,ct.lights,{emissive:{value:new Ot(0)}}]),vertexShader:Bt.meshtoon_vert,fragmentShader:Bt.meshtoon_frag},matcap:{uniforms:Ye([ct.common,ct.bumpmap,ct.normalmap,ct.displacementmap,ct.fog,{matcap:{value:null}}]),vertexShader:Bt.meshmatcap_vert,fragmentShader:Bt.meshmatcap_frag},points:{uniforms:Ye([ct.points,ct.fog]),vertexShader:Bt.points_vert,fragmentShader:Bt.points_frag},dashed:{uniforms:Ye([ct.common,ct.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Bt.linedashed_vert,fragmentShader:Bt.linedashed_frag},depth:{uniforms:Ye([ct.common,ct.displacementmap]),vertexShader:Bt.depth_vert,fragmentShader:Bt.depth_frag},normal:{uniforms:Ye([ct.common,ct.bumpmap,ct.normalmap,ct.displacementmap,{opacity:{value:1}}]),vertexShader:Bt.meshnormal_vert,fragmentShader:Bt.meshnormal_frag},sprite:{uniforms:Ye([ct.sprite,ct.fog]),vertexShader:Bt.sprite_vert,fragmentShader:Bt.sprite_frag},background:{uniforms:{uvTransform:{value:new Ut},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Bt.background_vert,fragmentShader:Bt.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ut}},vertexShader:Bt.backgroundCube_vert,fragmentShader:Bt.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Bt.cube_vert,fragmentShader:Bt.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Bt.equirect_vert,fragmentShader:Bt.equirect_frag},distance:{uniforms:Ye([ct.common,ct.displacementmap,{referencePosition:{value:new b},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Bt.distance_vert,fragmentShader:Bt.distance_frag},shadow:{uniforms:Ye([ct.lights,ct.fog,{color:{value:new Ot(0)},opacity:{value:1}}]),vertexShader:Bt.shadow_vert,fragmentShader:Bt.shadow_frag}};tn.physical={uniforms:Ye([tn.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ut},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ut},clearcoatNormalScale:{value:new nt(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ut},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ut},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ut},sheen:{value:0},sheenColor:{value:new Ot(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ut},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ut},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ut},transmissionSamplerSize:{value:new nt},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ut},attenuationDistance:{value:0},attenuationColor:{value:new Ot(0)},specularColor:{value:new Ot(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ut},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ut},anisotropyVector:{value:new nt},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ut}}]),vertexShader:Bt.meshphysical_vert,fragmentShader:Bt.meshphysical_frag};var El={r:0,b:0,g:0},m0=new Lt,Zf=new Ut;function g0(r,t,e,i,n,s){let a=new Ot(0),o,l,c=n===!0?0:1,h=null,u=0,p=null;function d(f){let x=f.isScene===!0?f.background:null;if(x&&x.isTexture){let g=f.backgroundBlurriness>0;x=t.get(x,g)}return x}function m(f,x){f.getRGB(El,Cu(r)),e.buffers.color.setClear(El.r,El.g,El.b,x,s)}return{getClearColor:function(){return a},setClearColor:function(f,x=1){a.set(f),c=x,m(a,c)},getClearAlpha:function(){return c},setClearAlpha:function(f){c=f,m(a,c)},render:function(f){let x=!1,g=d(f);g===null?m(a,c):g&&g.isColor&&(m(g,1),x=!0);let v=r.xr.getEnvironmentBlendMode();v==="additive"?e.buffers.color.setClear(0,0,0,1,s):v==="alpha-blend"&&e.buffers.color.setClear(0,0,0,0,s),(r.autoClear||x)&&(e.buffers.depth.setTest(!0),e.buffers.depth.setMask(!0),e.buffers.color.setMask(!0),r.clear(r.autoClearColor,r.autoClearDepth,r.autoClearStencil))},addToRenderList:function(f,x){let g=d(x);g&&(g.isCubeTexture||g.mapping===pa)?(l===void 0&&(l=new Ht(new or(1,1,1),new Wt({name:"BackgroundCubeMaterial",uniforms:fr(tn.backgroundCube.uniforms),vertexShader:tn.backgroundCube.vertexShader,fragmentShader:tn.backgroundCube.fragmentShader,side:ai,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),l.geometry.deleteAttribute("uv"),l.onBeforeRender=function(v,_,M){this.matrixWorld.copyPosition(M.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(l)),l.material.uniforms.envMap.value=g,l.material.uniforms.backgroundBlurriness.value=x.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(m0.makeRotationFromEuler(x.backgroundRotation)).transpose(),g.isCubeTexture&&g.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(Zf),l.material.toneMapped=qt.getTransfer(g.colorSpace)!==te,h===g&&u===g.version&&p===r.toneMapping||(l.material.needsUpdate=!0,h=g,u=g.version,p=r.toneMapping),l.layers.enableAll(),f.unshift(l,l.geometry,l.material,0,0,null)):g&&g.isTexture&&(o===void 0&&(o=new Ht(new ei(2,2),new Wt({name:"BackgroundMaterial",uniforms:fr(tn.background.uniforms),vertexShader:tn.background.vertexShader,fragmentShader:tn.background.fragmentShader,side:zn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),o.geometry.deleteAttribute("normal"),Object.defineProperty(o.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(o)),o.material.uniforms.t2D.value=g,o.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,o.material.toneMapped=qt.getTransfer(g.colorSpace)!==te,g.matrixAutoUpdate===!0&&g.updateMatrix(),o.material.uniforms.uvTransform.value.copy(g.matrix),h===g&&u===g.version&&p===r.toneMapping||(o.material.needsUpdate=!0,h=g,u=g.version,p=r.toneMapping),o.layers.enableAll(),f.unshift(o,o.geometry,o.material,0,0,null))},dispose:function(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),o!==void 0&&(o.geometry.dispose(),o.material.dispose(),o=void 0)}}}function v0(r,t){let e=r.getParameter(r.MAX_VERTEX_ATTRIBS),i={},n=c(null),s=n,a=!1;function o(g){return r.bindVertexArray(g)}function l(g){return r.deleteVertexArray(g)}function c(g){let v=[],_=[],M=[];for(let T=0;T<e;T++)v[T]=0,_[T]=0,M[T]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:v,enabledAttributes:_,attributeDivisors:M,object:g,attributes:{},index:null}}function h(){let g=s.newAttributes;for(let v=0,_=g.length;v<_;v++)g[v]=0}function u(g){p(g,0)}function p(g,v){let _=s.newAttributes,M=s.enabledAttributes,T=s.attributeDivisors;_[g]=1,M[g]===0&&(r.enableVertexAttribArray(g),M[g]=1),T[g]!==v&&(r.vertexAttribDivisor(g,v),T[g]=v)}function d(){let g=s.newAttributes,v=s.enabledAttributes;for(let _=0,M=v.length;_<M;_++)v[_]!==g[_]&&(r.disableVertexAttribArray(_),v[_]=0)}function m(g,v,_,M,T,y,E){E===!0?r.vertexAttribIPointer(g,v,_,T,y):r.vertexAttribPointer(g,v,_,M,T,y)}function f(){x(),a=!0,s!==n&&(s=n,o(s.object))}function x(){n.geometry=null,n.program=null,n.wireframe=!1}return{setup:function(g,v,_,M,T){let y=!1,E=(function(D,L,I,B){let O=B.wireframe===!0,j=i[L.id];j===void 0&&(j={},i[L.id]=j);let H=D.isInstancedMesh===!0?D.id:0,z=j[H];z===void 0&&(z={},j[H]=z);let W=z[I.id];W===void 0&&(W={},z[I.id]=W);let X=W[O];return X===void 0&&(X=c(r.createVertexArray()),W[O]=X),X})(g,M,_,v);s!==E&&(s=E,o(s.object)),y=(function(D,L,I,B){let O=s.attributes,j=L.attributes,H=0,z=I.getAttributes();for(let W in z)if(z[W].location>=0){let X=O[W],$=j[W];if($===void 0&&(W==="instanceMatrix"&&D.instanceMatrix&&($=D.instanceMatrix),W==="instanceColor"&&D.instanceColor&&($=D.instanceColor)),X===void 0||X.attribute!==$||$&&X.data!==$.data)return!0;H++}return s.attributesNum!==H||s.index!==B})(g,M,_,T),y&&(function(D,L,I,B){let O={},j=L.attributes,H=0,z=I.getAttributes();for(let W in z)if(z[W].location>=0){let X=j[W];X===void 0&&(W==="instanceMatrix"&&D.instanceMatrix&&(X=D.instanceMatrix),W==="instanceColor"&&D.instanceColor&&(X=D.instanceColor));let $={};$.attribute=X,X&&X.data&&($.data=X.data),O[W]=$,H++}s.attributes=O,s.attributesNum=H,s.index=B})(g,M,_,T),T!==null&&t.update(T,r.ELEMENT_ARRAY_BUFFER),(y||a)&&(a=!1,(function(D,L,I,B){h();let O=B.attributes,j=I.getAttributes(),H=L.defaultAttributeValues;for(let z in j){let W=j[z];if(W.location>=0){let X=O[z];if(X===void 0&&(z==="instanceMatrix"&&D.instanceMatrix&&(X=D.instanceMatrix),z==="instanceColor"&&D.instanceColor&&(X=D.instanceColor)),X!==void 0){let $=X.normalized,ht=X.itemSize,wt=t.get(X);if(wt===void 0)continue;let vt=wt.buffer,yt=wt.type,it=wt.bytesPerElement,ut=yt===r.INT||yt===r.UNSIGNED_INT||X.gpuType===fl;if(X.isInterleavedBufferAttribute){let lt=X.data,gt=lt.stride,Ft=X.offset;if(lt.isInstancedInterleavedBuffer){for(let Q=0;Q<W.locationSize;Q++)p(W.location+Q,lt.meshPerAttribute);D.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=lt.meshPerAttribute*lt.count)}else for(let Q=0;Q<W.locationSize;Q++)u(W.location+Q);r.bindBuffer(r.ARRAY_BUFFER,vt);for(let Q=0;Q<W.locationSize;Q++)m(W.location+Q,ht/W.locationSize,yt,$,gt*it,(Ft+ht/W.locationSize*Q)*it,ut)}else{if(X.isInstancedBufferAttribute){for(let lt=0;lt<W.locationSize;lt++)p(W.location+lt,X.meshPerAttribute);D.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=X.meshPerAttribute*X.count)}else for(let lt=0;lt<W.locationSize;lt++)u(W.location+lt);r.bindBuffer(r.ARRAY_BUFFER,vt);for(let lt=0;lt<W.locationSize;lt++)m(W.location+lt,ht/W.locationSize,yt,$,ht*it,ht/W.locationSize*lt*it,ut)}}else if(H!==void 0){let $=H[z];if($!==void 0)switch($.length){case 2:r.vertexAttrib2fv(W.location,$);break;case 3:r.vertexAttrib3fv(W.location,$);break;case 4:r.vertexAttrib4fv(W.location,$);break;default:r.vertexAttrib1fv(W.location,$)}}}}d()})(g,v,_,M),T!==null&&r.bindBuffer(r.ELEMENT_ARRAY_BUFFER,t.get(T).buffer))},reset:f,resetDefaultState:x,dispose:function(){f();for(let g in i){let v=i[g];for(let _ in v){let M=v[_];for(let T in M){let y=M[T];for(let E in y)l(y[E].object),delete y[E];delete M[T]}}delete i[g]}},releaseStatesOfGeometry:function(g){if(i[g.id]===void 0)return;let v=i[g.id];for(let _ in v){let M=v[_];for(let T in M){let y=M[T];for(let E in y)l(y[E].object),delete y[E];delete M[T]}}delete i[g.id]},releaseStatesOfObject:function(g){for(let v in i){let _=i[v],M=g.isInstancedMesh===!0?g.id:0,T=_[M];if(T!==void 0){for(let y in T){let E=T[y];for(let D in E)l(E[D].object),delete E[D];delete T[y]}delete _[M],Object.keys(_).length===0&&delete i[v]}}},releaseStatesOfProgram:function(g){for(let v in i){let _=i[v];for(let M in _){let T=_[M];if(T[g.id]===void 0)continue;let y=T[g.id];for(let E in y)l(y[E].object),delete y[E];delete T[g.id]}}},initAttributes:h,enableAttribute:u,disableUnusedAttributes:d}}function x0(r,t,e){let i;this.setMode=function(n){i=n},this.render=function(n,s){r.drawArrays(i,n,s),e.update(s,i,1)},this.renderInstances=function(n,s,a){a!==0&&(r.drawArraysInstanced(i,n,s,a),e.update(s,i,a))},this.renderMultiDraw=function(n,s,a){if(a===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,n,0,s,0,a);let o=0;for(let l=0;l<a;l++)o+=s[l];e.update(o,i,1)}}function _0(r,t,e,i){let n;function s(h){if(h==="highp"){if(r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.HIGH_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.HIGH_FLOAT).precision>0)return"highp";h="mediump"}return h==="mediump"&&r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.MEDIUM_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let a=e.precision!==void 0?e.precision:"highp",o=s(a);o!==a&&(At("WebGLRenderer:",a,"not supported, using",o,"instead."),a=o);let l=e.logarithmicDepthBuffer===!0,c=e.reversedDepthBuffer===!0&&t.has("EXT_clip_control");return e.reversedDepthBuffer===!0&&c===!1&&At("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),{isWebGL2:!0,getMaxAnisotropy:function(){if(n!==void 0)return n;if(t.has("EXT_texture_filter_anisotropic")===!0){let h=t.get("EXT_texture_filter_anisotropic");n=r.getParameter(h.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else n=0;return n},getMaxPrecision:s,textureFormatReadable:function(h){return h===Ni||i.convert(h)===r.getParameter(r.IMPLEMENTATION_COLOR_READ_FORMAT)},textureTypeReadable:function(h){let u=h===$i&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(h!==mi&&i.convert(h)!==r.getParameter(r.IMPLEMENTATION_COLOR_READ_TYPE)&&h!==Si&&!u)},precision:a,logarithmicDepthBuffer:l,reversedDepthBuffer:c,maxTextures:r.getParameter(r.MAX_TEXTURE_IMAGE_UNITS),maxVertexTextures:r.getParameter(r.MAX_VERTEX_TEXTURE_IMAGE_UNITS),maxTextureSize:r.getParameter(r.MAX_TEXTURE_SIZE),maxCubemapSize:r.getParameter(r.MAX_CUBE_MAP_TEXTURE_SIZE),maxAttributes:r.getParameter(r.MAX_VERTEX_ATTRIBS),maxVertexUniforms:r.getParameter(r.MAX_VERTEX_UNIFORM_VECTORS),maxVaryings:r.getParameter(r.MAX_VARYING_VECTORS),maxFragmentUniforms:r.getParameter(r.MAX_FRAGMENT_UNIFORM_VECTORS),maxSamples:r.getParameter(r.MAX_SAMPLES),samples:r.getParameter(r.SAMPLES)}}function y0(r){let t=this,e=null,i=0,n=!1,s=!1,a=new ji,o=new Ut,l={value:null,needsUpdate:!1};function c(h,u,p,d){let m=h!==null?h.length:0,f=null;if(m!==0){if(f=l.value,d!==!0||f===null){let x=p+4*m,g=u.matrixWorldInverse;o.getNormalMatrix(g),(f===null||f.length<x)&&(f=new Float32Array(x));for(let v=0,_=p;v!==m;++v,_+=4)a.copy(h[v]).applyMatrix4(g,o),a.normal.toArray(f,_),f[_+3]=a.constant}l.value=f,l.needsUpdate=!0}return t.numPlanes=m,t.numIntersection=0,f}this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(h,u){let p=h.length!==0||u||i!==0||n;return n=u,i=h.length,p},this.beginShadows=function(){s=!0,c(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(h,u){e=c(h,u,0)},this.setState=function(h,u,p){let d=h.clippingPlanes,m=h.clipIntersection,f=h.clipShadows,x=r.get(h);if(!n||d===null||d.length===0||s&&!f)s?c(null):(function(){l.value!==e&&(l.value=e,l.needsUpdate=i>0),t.numPlanes=i,t.numIntersection=0})();else{let g=s?0:i,v=4*g,_=x.clippingState||null;l.value=_,_=c(d,u,v,p);for(let M=0;M!==v;++M)_[M]=e[M];x.clippingState=_,this.numIntersection=m?this.numPlanes:0,this.numPlanes+=g}}}Zf.set(-1,0,0,0,1,0,0,0,1);var Af=[.125,.215,.35,.446,.526,.582],ma=20,ga=new ts,Ef=new Ot,Fu=null,Ou=0,Bu=0,zu=!1,M0=new b,Rl=class{constructor(t){this._renderer=t,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._sizeLods=[],this._sigmas=[],this._lodMeshes=[],this._backgroundBox=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null}fromScene(t,e=0,i=.1,n=100,s={}){let{size:a=256,position:o=M0}=s;Fu=this._renderer.getRenderTarget(),Ou=this._renderer.getActiveCubeFace(),Bu=this._renderer.getActiveMipmapLevel(),zu=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(a);let l=this._allocateTargets();return l.depthBuffer=!0,this._sceneToCubeUV(t,i,n,l,o),e>0&&this._blur(l,0,0,e),this._applyPMREM(l),this._cleanup(l),l}fromEquirectangular(t,e=null){return this._fromTexture(t,e)}fromCubemap(t,e=null){return this._fromTexture(t,e)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=Pf(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Rf(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._backgroundBox!==null&&(this._backgroundBox.geometry.dispose(),this._backgroundBox.material.dispose())}_setSize(t){this._lodMax=Math.floor(Math.log2(t)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let t=0;t<this._lodMeshes.length;t++)this._lodMeshes[t].geometry.dispose()}_cleanup(t){this._renderer.setRenderTarget(Fu,Ou,Bu),this._renderer.xr.enabled=zu,t.scissorTest=!1,as(t,0,0,t.width,t.height)}_fromTexture(t,e){t.mapping===ns||t.mapping===cr?this._setSize(t.image.length===0?16:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4),Fu=this._renderer.getRenderTarget(),Ou=this._renderer.getActiveCubeFace(),Bu=this._renderer.getActiveMipmapLevel(),zu=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let i=e||this._allocateTargets();return this._textureToCubeUV(t,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){let t=3*Math.max(this._cubeSize,112),e=4*this._cubeSize,i={magFilter:Ne,minFilter:Ne,generateMipmaps:!1,type:$i,format:Ni,colorSpace:Ns,depthBuffer:!1},n=Cf(t,e,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==t||this._pingPongRenderTarget.height!==e){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Cf(t,e,i);let{_lodMax:s}=this;({lodMeshes:this._lodMeshes,sizeLods:this._sizeLods,sigmas:this._sigmas}=(function(a){let o=[],l=[],c=[],h=a,u=a-4+1+Af.length;for(let p=0;p<u;p++){let d=Math.pow(2,h);o.push(d);let m=1/d;p>a-4?m=Af[p-a+4-1]:p===0&&(m=0),l.push(m);let f=1/(d-2),x=-f,g=1+f,v=[x,x,g,x,g,g,x,x,g,g,x,g],_=6,M=6,T=3,y=2,E=1,D=new Float32Array(T*M*_),L=new Float32Array(y*M*_),I=new Float32Array(E*M*_);for(let O=0;O<_;O++){let j=O%3*2/3-1,H=O>2?0:-1,z=[j,H,0,j+2/3,H,0,j+2/3,H+1,0,j,H,0,j+2/3,H+1,0,j,H+1,0];D.set(z,T*M*O),L.set(v,y*M*O);let W=[O,O,O,O,O,O];I.set(W,E*M*O)}let B=new Kt;B.setAttribute("position",new ti(D,T)),B.setAttribute("uv",new ti(L,y)),B.setAttribute("faceIndex",new ti(I,E)),c.push(new Ht(B,null)),h>4&&h--}return{lodMeshes:c,sizeLods:o,sigmas:l}})(s)),this._blurMaterial=(function(a,o,l){let c=new Float32Array(ma),h=new b(0,1,0);return new Wt({name:"SphericalGaussianBlur",defines:{n:ma,CUBEUV_TEXEL_WIDTH:1/o,CUBEUV_TEXEL_HEIGHT:1/l,CUBEUV_MAX_MIP:`${a}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:c},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:h}},vertexShader:Pl(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:Ji,depthTest:!1,depthWrite:!1})})(s,t,e),this._ggxMaterial=(function(a,o,l){return new Wt({name:"PMREMGGXConvolution",defines:{GGX_SAMPLES:256,CUBEUV_TEXEL_WIDTH:1/o,CUBEUV_TEXEL_HEIGHT:1/l,CUBEUV_MAX_MIP:`${a}.0`},uniforms:{envMap:{value:null},roughness:{value:0},mipInt:{value:0}},vertexShader:Pl(),fragmentShader:`

			precision highp float;
			precision highp int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform float roughness;
			uniform float mipInt;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			#define PI 3.14159265359

			// Van der Corput radical inverse
			float radicalInverse_VdC(uint bits) {
				bits = (bits << 16u) | (bits >> 16u);
				bits = ((bits & 0x55555555u) << 1u) | ((bits & 0xAAAAAAAAu) >> 1u);
				bits = ((bits & 0x33333333u) << 2u) | ((bits & 0xCCCCCCCCu) >> 2u);
				bits = ((bits & 0x0F0F0F0Fu) << 4u) | ((bits & 0xF0F0F0F0u) >> 4u);
				bits = ((bits & 0x00FF00FFu) << 8u) | ((bits & 0xFF00FF00u) >> 8u);
				return float(bits) * 2.3283064365386963e-10; // / 0x100000000
			}

			// Hammersley sequence
			vec2 hammersley(uint i, uint N) {
				return vec2(float(i) / float(N), radicalInverse_VdC(i));
			}

			// GGX VNDF importance sampling (Eric Heitz 2018)
			// "Sampling the GGX Distribution of Visible Normals"
			// https://jcgt.org/published/0007/04/01/
			vec3 importanceSampleGGX_VNDF(vec2 Xi, vec3 V, float roughness) {
				float alpha = roughness * roughness;

				// Section 4.1: Orthonormal basis
				vec3 T1 = vec3(1.0, 0.0, 0.0);
				vec3 T2 = cross(V, T1);

				// Section 4.2: Parameterization of projected area
				float r = sqrt(Xi.x);
				float phi = 2.0 * PI * Xi.y;
				float t1 = r * cos(phi);
				float t2 = r * sin(phi);
				float s = 0.5 * (1.0 + V.z);
				t2 = (1.0 - s) * sqrt(1.0 - t1 * t1) + s * t2;

				// Section 4.3: Reprojection onto hemisphere
				vec3 Nh = t1 * T1 + t2 * T2 + sqrt(max(0.0, 1.0 - t1 * t1 - t2 * t2)) * V;

				// Section 3.4: Transform back to ellipsoid configuration
				return normalize(vec3(alpha * Nh.x, alpha * Nh.y, max(0.0, Nh.z)));
			}

			void main() {
				vec3 N = normalize(vOutputDirection);
				vec3 V = N; // Assume view direction equals normal for pre-filtering

				vec3 prefilteredColor = vec3(0.0);
				float totalWeight = 0.0;

				// For very low roughness, just sample the environment directly
				if (roughness < 0.001) {
					gl_FragColor = vec4(bilinearCubeUV(envMap, N, mipInt), 1.0);
					return;
				}

				// Tangent space basis for VNDF sampling
				vec3 up = abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
				vec3 tangent = normalize(cross(up, N));
				vec3 bitangent = cross(N, tangent);

				for(uint i = 0u; i < uint(GGX_SAMPLES); i++) {
					vec2 Xi = hammersley(i, uint(GGX_SAMPLES));

					// For PMREM, V = N, so in tangent space V is always (0, 0, 1)
					vec3 H_tangent = importanceSampleGGX_VNDF(Xi, vec3(0.0, 0.0, 1.0), roughness);

					// Transform H back to world space
					vec3 H = normalize(tangent * H_tangent.x + bitangent * H_tangent.y + N * H_tangent.z);
					vec3 L = normalize(2.0 * dot(V, H) * H - V);

					float NdotL = max(dot(N, L), 0.0);

					if(NdotL > 0.0) {
						// Sample environment at fixed mip level
						// VNDF importance sampling handles the distribution filtering
						vec3 sampleColor = bilinearCubeUV(envMap, L, mipInt);

						// Weight by NdotL for the split-sum approximation
						// VNDF PDF naturally accounts for the visible microfacet distribution
						prefilteredColor += sampleColor * NdotL;
						totalWeight += NdotL;
					}
				}

				if (totalWeight > 0.0) {
					prefilteredColor = prefilteredColor / totalWeight;
				}

				gl_FragColor = vec4(prefilteredColor, 1.0);
			}
		`,blending:Ji,depthTest:!1,depthWrite:!1})})(s,t,e)}return n}_compileMaterial(t){let e=new Ht(new Kt,t);this._renderer.compile(e,ga)}_sceneToCubeUV(t,e,i,n,s){let a=new Ue(90,1,e,i),o=[1,-1,1,1,1,1],l=[1,1,1,-1,-1,-1],c=this._renderer,h=c.autoClear,u=c.toneMapping;c.getClearColor(Ef),c.toneMapping=Ui,c.autoClear=!1,c.state.buffers.depth.getReversed()&&(c.setRenderTarget(n),c.clearDepth(),c.setRenderTarget(null)),this._backgroundBox===null&&(this._backgroundBox=new Ht(new or,new Ws({name:"PMREM.Background",side:ai,depthWrite:!1,depthTest:!1})));let p=this._backgroundBox,d=p.material,m=!1,f=t.background;f?f.isColor&&(d.color.copy(f),t.background=null,m=!0):(d.color.copy(Ef),m=!0);for(let x=0;x<6;x++){let g=x%3;g===0?(a.up.set(0,o[x],0),a.position.set(s.x,s.y,s.z),a.lookAt(s.x+l[x],s.y,s.z)):g===1?(a.up.set(0,0,o[x]),a.position.set(s.x,s.y,s.z),a.lookAt(s.x,s.y+l[x],s.z)):(a.up.set(0,o[x],0),a.position.set(s.x,s.y,s.z),a.lookAt(s.x,s.y,s.z+l[x]));let v=this._cubeSize;as(n,g*v,x>2?v:0,v,v),c.setRenderTarget(n),m&&c.render(p,a),c.render(t,a)}c.toneMapping=u,c.autoClear=h,t.background=f}_textureToCubeUV(t,e){let i=this._renderer,n=t.mapping===ns||t.mapping===cr;n?(this._cubemapMaterial===null&&(this._cubemapMaterial=Pf()),this._cubemapMaterial.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Rf());let s=n?this._cubemapMaterial:this._equirectMaterial,a=this._lodMeshes[0];a.material=s,s.uniforms.envMap.value=t;let o=this._cubeSize;as(e,0,0,3*o,2*o),i.setRenderTarget(e),i.render(a,ga)}_applyPMREM(t){let e=this._renderer,i=e.autoClear;e.autoClear=!1;let n=this._lodMeshes.length;for(let s=1;s<n;s++)this._applyGGXFilter(t,s-1,s);e.autoClear=i}_applyGGXFilter(t,e,i){let n=this._renderer,s=this._pingPongRenderTarget,a=this._ggxMaterial,o=this._lodMeshes[i];o.material=a;let l=a.uniforms,c=i/(this._lodMeshes.length-1),h=e/(this._lodMeshes.length-1),u=Math.sqrt(c*c-h*h)*(0+1.25*c),{_lodMax:p}=this,d=this._sizeLods[i],m=3*d*(i>p-4?i-p+4:0),f=4*(this._cubeSize-d);l.envMap.value=t.texture,l.roughness.value=u,l.mipInt.value=p-e,as(s,m,f,3*d,2*d),n.setRenderTarget(s),n.render(o,ga),l.envMap.value=s.texture,l.roughness.value=0,l.mipInt.value=p-i,as(t,m,f,3*d,2*d),n.setRenderTarget(t),n.render(o,ga)}_blur(t,e,i,n,s){let a=this._pingPongRenderTarget;this._halfBlur(t,a,e,i,n,"latitudinal",s),this._halfBlur(a,t,i,i,n,"longitudinal",s)}_halfBlur(t,e,i,n,s,a,o){let l=this._renderer,c=this._blurMaterial;a!=="latitudinal"&&a!=="longitudinal"&&Et("blur direction must be either latitudinal or longitudinal!");let h=this._lodMeshes[n];h.material=c;let u=c.uniforms,p=this._sizeLods[i]-1,d=isFinite(s)?Math.PI/(2*p):2*Math.PI/39,m=s/d,f=isFinite(s)?1+Math.floor(3*m):ma;f>ma&&At(`sigmaRadians, ${s}, is too large and will clip, as it requested ${f} samples when the maximum is set to 20`);let x=[],g=0;for(let M=0;M<ma;++M){let T=M/m,y=Math.exp(-T*T/2);x.push(y),M===0?g+=y:M<f&&(g+=2*y)}for(let M=0;M<x.length;M++)x[M]=x[M]/g;u.envMap.value=t.texture,u.samples.value=f,u.weights.value=x,u.latitudinal.value=a==="latitudinal",o&&(u.poleAxis.value=o);let{_lodMax:v}=this;u.dTheta.value=d,u.mipInt.value=v-i;let _=this._sizeLods[n];as(e,3*_*(n>v-4?n-v+4:0),4*(this._cubeSize-_),3*_,2*_),l.setRenderTarget(e),l.render(h,ga)}};function Cf(r,t,e){let i=new pi(r,t,e);return i.texture.mapping=pa,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function as(r,t,e,i,n){r.viewport.set(t,e,i,n),r.scissor.set(t,e,i,n)}function Rf(){return new Wt({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Pl(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Ji,depthTest:!1,depthWrite:!1})}function Pf(){return new Wt({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Pl(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Ji,depthTest:!1,depthWrite:!1})}function Pl(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}var Il=class extends pi{constructor(t=1,e={}){super(t,t,e),this.isWebGLCubeRenderTarget=!0;let i={width:t,height:t,depth:1},n=[i,i,i,i,i,i];this.texture=new js(n),this._setTextureOptions(e),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,e){this.texture.type=e.type,this.texture.colorSpace=e.colorSpace,this.texture.generateMipmaps=e.generateMipmaps,this.texture.minFilter=e.minFilter,this.texture.magFilter=e.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},n=new or(5,5,5),s=new Wt({name:"CubemapFromEquirect",uniforms:fr(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:ai,blending:Ji});s.uniforms.tEquirect.value=e;let a=new Ht(n,s),o=e.minFilter;return e.minFilter===hr&&(e.minFilter=Ne),new rl(1,10,this).update(t,a),e.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(t,e=!0,i=!0,n=!0){let s=t.getRenderTarget();for(let a=0;a<6;a++)t.setRenderTarget(this,a),t.clear(e,i,n);t.setRenderTarget(s)}};function S0(r){let t=new WeakMap,e=new WeakMap,i=null;function n(o,l){return l===ul?o.mapping=ns:l===dl&&(o.mapping=cr),o}function s(o){let l=o.target;l.removeEventListener("dispose",s);let c=t.get(l);c!==void 0&&(t.delete(l),c.dispose())}function a(o){let l=o.target;l.removeEventListener("dispose",a);let c=e.get(l);c!==void 0&&(e.delete(l),c.dispose())}return{get:function(o,l=!1){return o==null?null:l?(function(c){if(c&&c.isTexture){let h=c.mapping,u=h===ul||h===dl,p=h===ns||h===cr;if(u||p){let d=e.get(c),m=d!==void 0?d.texture.pmremVersion:0;if(c.isRenderTargetTexture&&c.pmremVersion!==m)return i===null&&(i=new Rl(r)),d=u?i.fromEquirectangular(c,d):i.fromCubemap(c,d),d.texture.pmremVersion=c.pmremVersion,e.set(c,d),d.texture;if(d!==void 0)return d.texture;{let f=c.image;return u&&f&&f.height>0||p&&f&&(function(x){let g=0,v=6;for(let _=0;_<v;_++)x[_]!==void 0&&g++;return g===v})(f)?(i===null&&(i=new Rl(r)),d=u?i.fromEquirectangular(c):i.fromCubemap(c),d.texture.pmremVersion=c.pmremVersion,e.set(c,d),c.addEventListener("dispose",a),d.texture):null}}}return c})(o):(function(c){if(c&&c.isTexture){let h=c.mapping;if(h===ul||h===dl){if(t.has(c))return n(t.get(c).texture,c.mapping);{let u=c.image;if(u&&u.height>0){let p=new Il(u.height);return p.fromEquirectangularTexture(r,c),t.set(c,p),c.addEventListener("dispose",s),n(p.texture,c.mapping)}return null}}}return c})(o)},dispose:function(){t=new WeakMap,e=new WeakMap,i!==null&&(i.dispose(),i=null)}}}function b0(r){let t={};function e(i){if(t[i]!==void 0)return t[i];let n=r.getExtension(i);return t[i]=n,n}return{has:function(i){return e(i)!==null},init:function(){e("EXT_color_buffer_float"),e("WEBGL_clip_cull_distance"),e("OES_texture_float_linear"),e("EXT_color_buffer_half_float"),e("WEBGL_multisampled_render_to_texture"),e("WEBGL_render_shared_exponent")},get:function(i){let n=e(i);return n===null&&er("WebGLRenderer: "+i+" extension not supported."),n}}}function T0(r,t,e,i){let n={},s=new WeakMap;function a(l){let c=l.target;c.index!==null&&t.remove(c.index);for(let u in c.attributes)t.remove(c.attributes[u]);c.removeEventListener("dispose",a),delete n[c.id];let h=s.get(c);h&&(t.remove(h),s.delete(c)),i.releaseStatesOfGeometry(c),c.isInstancedBufferGeometry===!0&&delete c._maxInstanceCount,e.memory.geometries--}function o(l){let c=[],h=l.index,u=l.attributes.position,p=0;if(u===void 0)return;if(h!==null){let f=h.array;p=h.version;for(let x=0,g=f.length;x<g;x+=3){let v=f[x+0],_=f[x+1],M=f[x+2];c.push(v,_,_,M,M,v)}}else{let f=u.array;p=u.version;for(let x=0,g=f.length/3-1;x<g;x+=3){let v=x+0,_=x+1,M=x+2;c.push(v,_,_,M,M,v)}}let d=new(u.count>=65535?Vs:Gs)(c,1);d.version=p;let m=s.get(l);m&&t.remove(m),s.set(l,d)}return{get:function(l,c){return n[c.id]===!0||(c.addEventListener("dispose",a),n[c.id]=!0,e.memory.geometries++),c},update:function(l){let c=l.attributes;for(let h in c)t.update(c[h],r.ARRAY_BUFFER)},getWireframeAttribute:function(l){let c=s.get(l);if(c){let h=l.index;h!==null&&c.version<h.version&&o(l)}else o(l);return s.get(l)}}}function w0(r,t,e){let i,n,s;this.setMode=function(a){i=a},this.setIndex=function(a){n=a.type,s=a.bytesPerElement},this.render=function(a,o){r.drawElements(i,o,n,a*s),e.update(o,i,1)},this.renderInstances=function(a,o,l){l!==0&&(r.drawElementsInstanced(i,o,n,a*s,l),e.update(o,i,l))},this.renderMultiDraw=function(a,o,l){if(l===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,o,0,n,a,0,l);let c=0;for(let h=0;h<l;h++)c+=o[h];e.update(c,i,1)}}function A0(r){let t={frame:0,calls:0,triangles:0,points:0,lines:0};return{memory:{geometries:0,textures:0},render:t,programs:null,autoReset:!0,reset:function(){t.calls=0,t.triangles=0,t.points=0,t.lines=0},update:function(e,i,n){switch(t.calls++,i){case r.TRIANGLES:t.triangles+=n*(e/3);break;case r.LINES:t.lines+=n*(e/2);break;case r.LINE_STRIP:t.lines+=n*(e-1);break;case r.LINE_LOOP:t.lines+=n*e;break;case r.POINTS:t.points+=n*e;break;default:Et("WebGLInfo: Unknown draw mode:",i)}}}}function E0(r,t,e){let i=new WeakMap,n=new re;return{update:function(s,a,o){let l=s.morphTargetInfluences,c=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,h=c!==void 0?c.length:0,u=i.get(a);if(u===void 0||u.count!==h){let D=function(){y.dispose(),i.delete(a),a.removeEventListener("dispose",D)};u!==void 0&&u.texture.dispose();let p=a.morphAttributes.position!==void 0,d=a.morphAttributes.normal!==void 0,m=a.morphAttributes.color!==void 0,f=a.morphAttributes.position||[],x=a.morphAttributes.normal||[],g=a.morphAttributes.color||[],v=0;p===!0&&(v=1),d===!0&&(v=2),m===!0&&(v=3);let _=a.attributes.position.count*v,M=1;_>t.maxTextureSize&&(M=Math.ceil(_/t.maxTextureSize),_=t.maxTextureSize);let T=new Float32Array(_*M*4*h),y=new zs(T,_,M,h);y.type=Si,y.needsUpdate=!0;let E=4*v;for(let L=0;L<h;L++){let I=f[L],B=x[L],O=g[L],j=_*M*4*L;for(let H=0;H<I.count;H++){let z=H*E;p===!0&&(n.fromBufferAttribute(I,H),T[j+z+0]=n.x,T[j+z+1]=n.y,T[j+z+2]=n.z,T[j+z+3]=0),d===!0&&(n.fromBufferAttribute(B,H),T[j+z+4]=n.x,T[j+z+5]=n.y,T[j+z+6]=n.z,T[j+z+7]=0),m===!0&&(n.fromBufferAttribute(O,H),T[j+z+8]=n.x,T[j+z+9]=n.y,T[j+z+10]=n.z,T[j+z+11]=O.itemSize===4?n.w:1)}}u={count:h,texture:y,size:new nt(_,M)},i.set(a,u),a.addEventListener("dispose",D)}if(s.isInstancedMesh===!0&&s.morphTexture!==null)o.getUniforms().setValue(r,"morphTexture",s.morphTexture,e);else{let p=0;for(let m=0;m<l.length;m++)p+=l[m];let d=a.morphTargetsRelative?1:1-p;o.getUniforms().setValue(r,"morphTargetBaseInfluence",d),o.getUniforms().setValue(r,"morphTargetInfluences",l)}o.getUniforms().setValue(r,"morphTargetsTexture",u.texture,e),o.getUniforms().setValue(r,"morphTargetsTextureSize",u.size)}}}function C0(r,t,e,i,n){let s=new WeakMap;function a(o){let l=o.target;l.removeEventListener("dispose",a),i.releaseStatesOfObject(l),e.remove(l.instanceMatrix),l.instanceColor!==null&&e.remove(l.instanceColor)}return{update:function(o){let l=n.render.frame,c=o.geometry,h=t.get(o,c);if(s.get(h)!==l&&(t.update(h),s.set(h,l)),o.isInstancedMesh&&(o.hasEventListener("dispose",a)===!1&&o.addEventListener("dispose",a),s.get(o)!==l&&(e.update(o.instanceMatrix,r.ARRAY_BUFFER),o.instanceColor!==null&&e.update(o.instanceColor,r.ARRAY_BUFFER),s.set(o,l))),o.isSkinnedMesh){let u=o.skeleton;s.get(u)!==l&&(u.update(),s.set(u,l))}return h},dispose:function(){s=new WeakMap}}}var R0={[Nh]:"LINEAR_TONE_MAPPING",[Fh]:"REINHARD_TONE_MAPPING",[Oh]:"CINEON_TONE_MAPPING",[Bh]:"ACES_FILMIC_TONE_MAPPING",[kh]:"AGX_TONE_MAPPING",[Gh]:"NEUTRAL_TONE_MAPPING",[zh]:"CUSTOM_TONE_MAPPING"};function P0(r,t,e,i,n,s){let a=new pi(t,e,{type:r,depthBuffer:n,stencilBuffer:s,samples:i?4:0,depthTexture:n?new vn(t,e):void 0}),o=new pi(t,e,{type:$i,depthBuffer:!1,stencilBuffer:!1}),l=new Kt;l.setAttribute("position",new _t([-1,3,0,-1,-1,0,3,-1,0],3)),l.setAttribute("uv",new _t([0,2,0,0,2,0],2));let c=new Xo({uniforms:{tDiffuse:{value:null}},vertexShader:`
			precision highp float;

			uniform mat4 modelViewMatrix;
			uniform mat4 projectionMatrix;

			attribute vec3 position;
			attribute vec2 uv;

			varying vec2 vUv;

			void main() {
				vUv = uv;
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}`,fragmentShader:`
			precision highp float;

			uniform sampler2D tDiffuse;

			varying vec2 vUv;

			#include <tonemapping_pars_fragment>
			#include <colorspace_pars_fragment>

			void main() {
				gl_FragColor = texture2D( tDiffuse, vUv );

				#ifdef LINEAR_TONE_MAPPING
					gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );
				#elif defined( REINHARD_TONE_MAPPING )
					gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );
				#elif defined( CINEON_TONE_MAPPING )
					gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );
				#elif defined( ACES_FILMIC_TONE_MAPPING )
					gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );
				#elif defined( AGX_TONE_MAPPING )
					gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );
				#elif defined( NEUTRAL_TONE_MAPPING )
					gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );
				#elif defined( CUSTOM_TONE_MAPPING )
					gl_FragColor.rgb = CustomToneMapping( gl_FragColor.rgb );
				#endif

				#ifdef SRGB_TRANSFER
					gl_FragColor = sRGBTransferOETF( gl_FragColor );
				#endif
			}`,depthTest:!1,depthWrite:!1}),h=new Ht(l,c),u=new ts(-1,1,1,-1,0,1),p,d=null,m=null,f=!1,x=null,g=[],v=!1;this.setSize=function(_,M){a.setSize(_,M),o.setSize(_,M);for(let T=0;T<g.length;T++){let y=g[T];y.setSize&&y.setSize(_,M)}},this.setEffects=function(_){g=_,v=g.length>0&&g[0].isRenderPass===!0;let M=a.width,T=a.height;for(let y=0;y<g.length;y++){let E=g[y];E.setSize&&E.setSize(M,T)}},this.begin=function(_,M){if(f||_.toneMapping===Ui&&g.length===0)return!1;if(x=M,M!==null){let T=M.width,y=M.height;a.width===T&&a.height===y||this.setSize(T,y)}return v===!1&&_.setRenderTarget(a),p=_.toneMapping,_.toneMapping=Ui,!0},this.hasRenderPass=function(){return v},this.end=function(_,M){_.toneMapping=p,f=!0;let T=a,y=o;for(let E=0;E<g.length;E++){let D=g[E];if(D.enabled!==!1&&(D.render(_,y,T,M),D.needsSwap!==!1)){let L=T;T=y,y=L}}if(d!==_.outputColorSpace||m!==_.toneMapping){d=_.outputColorSpace,m=_.toneMapping,c.defines={},qt.getTransfer(d)===te&&(c.defines.SRGB_TRANSFER="");let E=R0[m];E&&(c.defines[E]=""),c.needsUpdate=!0}c.uniforms.tDiffuse.value=T.texture,_.setRenderTarget(x),_.render(h,u),x=null,f=!1},this.isCompositing=function(){return f},this.dispose=function(){a.depthTexture&&a.depthTexture.dispose(),a.dispose(),o.dispose(),l.dispose(),c.dispose()}}var Kf=new Ge,Vu=new vn(1,1),Jf=new zs,$f=new _o,Qf=new js,If=[],Lf=[],Df=new Float32Array(16),Uf=new Float32Array(9),Nf=new Float32Array(4);function ls(r,t,e){let i=r[0];if(i<=0||i>0)return r;let n=t*e,s=If[n];if(s===void 0&&(s=new Float32Array(n),If[n]=s),t!==0){i.toArray(s,0);for(let a=1,o=0;a!==t;++a)o+=e,r[a].toArray(s,o)}return s}function Re(r,t){if(r.length!==t.length)return!1;for(let e=0,i=r.length;e<i;e++)if(r[e]!==t[e])return!1;return!0}function Pe(r,t){for(let e=0,i=t.length;e<i;e++)r[e]=t[e]}function Dl(r,t){let e=Lf[t];e===void 0&&(e=new Int32Array(t),Lf[t]=e);for(let i=0;i!==t;++i)e[i]=r.allocateTextureUnit();return e}function I0(r,t){let e=this.cache;e[0]!==t&&(r.uniform1f(this.addr,t),e[0]=t)}function L0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y||(r.uniform2f(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Re(e,t))return;r.uniform2fv(this.addr,t),Pe(e,t)}}function D0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y&&e[2]===t.z||(r.uniform3f(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else if(t.r!==void 0)e[0]===t.r&&e[1]===t.g&&e[2]===t.b||(r.uniform3f(this.addr,t.r,t.g,t.b),e[0]=t.r,e[1]=t.g,e[2]=t.b);else{if(Re(e,t))return;r.uniform3fv(this.addr,t),Pe(e,t)}}function U0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y&&e[2]===t.z&&e[3]===t.w||(r.uniform4f(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Re(e,t))return;r.uniform4fv(this.addr,t),Pe(e,t)}}function N0(r,t){let e=this.cache,i=t.elements;if(i===void 0){if(Re(e,t))return;r.uniformMatrix2fv(this.addr,!1,t),Pe(e,t)}else{if(Re(e,i))return;Nf.set(i),r.uniformMatrix2fv(this.addr,!1,Nf),Pe(e,i)}}function F0(r,t){let e=this.cache,i=t.elements;if(i===void 0){if(Re(e,t))return;r.uniformMatrix3fv(this.addr,!1,t),Pe(e,t)}else{if(Re(e,i))return;Uf.set(i),r.uniformMatrix3fv(this.addr,!1,Uf),Pe(e,i)}}function O0(r,t){let e=this.cache,i=t.elements;if(i===void 0){if(Re(e,t))return;r.uniformMatrix4fv(this.addr,!1,t),Pe(e,t)}else{if(Re(e,i))return;Df.set(i),r.uniformMatrix4fv(this.addr,!1,Df),Pe(e,i)}}function B0(r,t){let e=this.cache;e[0]!==t&&(r.uniform1i(this.addr,t),e[0]=t)}function z0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y||(r.uniform2i(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Re(e,t))return;r.uniform2iv(this.addr,t),Pe(e,t)}}function k0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y&&e[2]===t.z||(r.uniform3i(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Re(e,t))return;r.uniform3iv(this.addr,t),Pe(e,t)}}function G0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y&&e[2]===t.z&&e[3]===t.w||(r.uniform4i(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Re(e,t))return;r.uniform4iv(this.addr,t),Pe(e,t)}}function V0(r,t){let e=this.cache;e[0]!==t&&(r.uniform1ui(this.addr,t),e[0]=t)}function H0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y||(r.uniform2ui(this.addr,t.x,t.y),e[0]=t.x,e[1]=t.y);else{if(Re(e,t))return;r.uniform2uiv(this.addr,t),Pe(e,t)}}function W0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y&&e[2]===t.z||(r.uniform3ui(this.addr,t.x,t.y,t.z),e[0]=t.x,e[1]=t.y,e[2]=t.z);else{if(Re(e,t))return;r.uniform3uiv(this.addr,t),Pe(e,t)}}function X0(r,t){let e=this.cache;if(t.x!==void 0)e[0]===t.x&&e[1]===t.y&&e[2]===t.z&&e[3]===t.w||(r.uniform4ui(this.addr,t.x,t.y,t.z,t.w),e[0]=t.x,e[1]=t.y,e[2]=t.z,e[3]=t.w);else{if(Re(e,t))return;r.uniform4uiv(this.addr,t),Pe(e,t)}}function j0(r,t,e){let i=this.cache,n=e.allocateTextureUnit(),s;i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),this.type===r.SAMPLER_2D_SHADOW?(Vu.compareFunction=e.isReversedDepthBuffer()?Al:wl,s=Vu):s=Kf,e.setTexture2D(t||s,n)}function q0(r,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),e.setTexture3D(t||$f,n)}function Y0(r,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),e.setTextureCube(t||Qf,n)}function Z0(r,t,e){let i=this.cache,n=e.allocateTextureUnit();i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),e.setTexture2DArray(t||Jf,n)}function K0(r,t){r.uniform1fv(this.addr,t)}function J0(r,t){let e=ls(t,this.size,2);r.uniform2fv(this.addr,e)}function $0(r,t){let e=ls(t,this.size,3);r.uniform3fv(this.addr,e)}function Q0(r,t){let e=ls(t,this.size,4);r.uniform4fv(this.addr,e)}function t1(r,t){let e=ls(t,this.size,4);r.uniformMatrix2fv(this.addr,!1,e)}function e1(r,t){let e=ls(t,this.size,9);r.uniformMatrix3fv(this.addr,!1,e)}function i1(r,t){let e=ls(t,this.size,16);r.uniformMatrix4fv(this.addr,!1,e)}function n1(r,t){r.uniform1iv(this.addr,t)}function r1(r,t){r.uniform2iv(this.addr,t)}function s1(r,t){r.uniform3iv(this.addr,t)}function a1(r,t){r.uniform4iv(this.addr,t)}function o1(r,t){r.uniform1uiv(this.addr,t)}function l1(r,t){r.uniform2uiv(this.addr,t)}function c1(r,t){r.uniform3uiv(this.addr,t)}function h1(r,t){r.uniform4uiv(this.addr,t)}function u1(r,t,e){let i=this.cache,n=t.length,s=Dl(e,n),a;Re(i,s)||(r.uniform1iv(this.addr,s),Pe(i,s)),a=this.type===r.SAMPLER_2D_SHADOW?Vu:Kf;for(let o=0;o!==n;++o)e.setTexture2D(t[o]||a,s[o])}function d1(r,t,e){let i=this.cache,n=t.length,s=Dl(e,n);Re(i,s)||(r.uniform1iv(this.addr,s),Pe(i,s));for(let a=0;a!==n;++a)e.setTexture3D(t[a]||$f,s[a])}function p1(r,t,e){let i=this.cache,n=t.length,s=Dl(e,n);Re(i,s)||(r.uniform1iv(this.addr,s),Pe(i,s));for(let a=0;a!==n;++a)e.setTextureCube(t[a]||Qf,s[a])}function f1(r,t,e){let i=this.cache,n=t.length,s=Dl(e,n);Re(i,s)||(r.uniform1iv(this.addr,s),Pe(i,s));for(let a=0;a!==n;++a)e.setTexture2DArray(t[a]||Jf,s[a])}var Hu=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.setValue=(function(n){switch(n){case 5126:return I0;case 35664:return L0;case 35665:return D0;case 35666:return U0;case 35674:return N0;case 35675:return F0;case 35676:return O0;case 5124:case 35670:return B0;case 35667:case 35671:return z0;case 35668:case 35672:return k0;case 35669:case 35673:return G0;case 5125:return V0;case 36294:return H0;case 36295:return W0;case 36296:return X0;case 35678:case 36198:case 36298:case 36306:case 35682:return j0;case 35679:case 36299:case 36307:return q0;case 35680:case 36300:case 36308:case 36293:return Y0;case 36289:case 36303:case 36311:case 36292:return Z0}})(e.type)}},Wu=class{constructor(t,e,i){this.id=t,this.addr=i,this.cache=[],this.type=e.type,this.size=e.size,this.setValue=(function(n){switch(n){case 5126:return K0;case 35664:return J0;case 35665:return $0;case 35666:return Q0;case 35674:return t1;case 35675:return e1;case 35676:return i1;case 5124:case 35670:return n1;case 35667:case 35671:return r1;case 35668:case 35672:return s1;case 35669:case 35673:return a1;case 5125:return o1;case 36294:return l1;case 36295:return c1;case 36296:return h1;case 35678:case 36198:case 36298:case 36306:case 35682:return u1;case 35679:case 36299:case 36307:return d1;case 35680:case 36300:case 36308:case 36293:return p1;case 36289:case 36303:case 36311:case 36292:return f1}})(e.type)}},Xu=class{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,e,i){let n=this.seq;for(let s=0,a=n.length;s!==a;++s){let o=n[s];o.setValue(t,e[o.id],i)}}},ku=/(\w+)(\])?(\[|\.)?/g;function Ff(r,t){r.seq.push(t),r.map[t.id]=t}function m1(r,t,e){let i=r.name,n=i.length;for(ku.lastIndex=0;;){let s=ku.exec(i),a=ku.lastIndex,o=s[1],l=s[2]==="]",c=s[3];if(l&&(o|=0),c===void 0||c==="["&&a+2===n){Ff(e,c===void 0?new Hu(o,r,t):new Wu(o,r,t));break}{let h=e.map[o];h===void 0&&(h=new Xu(o),Ff(e,h)),e=h}}}var os=class{constructor(t,e){this.seq=[],this.map={};let i=t.getProgramParameter(e,t.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=t.getActiveUniform(e,a);m1(o,t.getUniformLocation(e,o.name),this)}let n=[],s=[];for(let a of this.seq)a.type===t.SAMPLER_2D_SHADOW||a.type===t.SAMPLER_CUBE_SHADOW||a.type===t.SAMPLER_2D_ARRAY_SHADOW?n.push(a):s.push(a);n.length>0&&(this.seq=n.concat(s))}setValue(t,e,i,n){let s=this.map[e];s!==void 0&&s.setValue(t,i,n)}setOptional(t,e,i){let n=e[i];n!==void 0&&this.setValue(t,i,n)}static upload(t,e,i,n){for(let s=0,a=e.length;s!==a;++s){let o=e[s],l=i[o.id];l.needsUpdate!==!1&&o.setValue(t,l.value,n)}}static seqWithValue(t,e){let i=[];for(let n=0,s=t.length;n!==s;++n){let a=t[n];a.id in e&&i.push(a)}return i}};function Of(r,t,e){let i=r.createShader(t);return r.shaderSource(i,e),r.compileShader(i),i}var g1=0,Bf=new Ut;function zf(r,t,e){let i=r.getShaderParameter(t,r.COMPILE_STATUS),n=(r.getShaderInfoLog(t)||"").trim();if(i&&n==="")return"";let s=/ERROR: 0:(\d+)/.exec(n);if(s){let a=parseInt(s[1]);return e.toUpperCase()+`

`+n+`

`+(function(o,l){let c=o.split(`
`),h=[],u=Math.max(l-6,0),p=Math.min(l+6,c.length);for(let d=u;d<p;d++){let m=d+1;h.push(`${m===l?">":" "} ${m}: ${c[d]}`)}return h.join(`
`)})(r.getShaderSource(t),a)}return n}function v1(r,t){let e=(function(i){qt._getMatrix(Bf,qt.workingColorSpace,i);let n=`mat3( ${Bf.elements.map(s=>s.toFixed(4))} )`;switch(qt.getTransfer(i)){case Fs:return[n,"LinearTransferOETF"];case te:return[n,"sRGBTransferOETF"];default:return At("WebGLProgram: Unsupported color space: ",i),[n,"LinearTransferOETF"]}})(t);return[`vec4 ${r}( vec4 value ) {`,`	return ${e[1]}( vec4( value.rgb * ${e[0]}, value.a ) );`,"}"].join(`
`)}var x1={[Nh]:"Linear",[Fh]:"Reinhard",[Oh]:"Cineon",[Bh]:"ACESFilmic",[kh]:"AgX",[Gh]:"Neutral",[zh]:"Custom"};function _1(r,t){let e=x1[t];return e===void 0?(At("WebGLProgram: Unsupported toneMapping:",t),"vec3 "+r+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+r+"( vec3 color ) { return "+e+"ToneMapping( color ); }"}var Cl=new b;function y1(){return qt.getLuminanceCoefficients(Cl),["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${Cl.x.toFixed(4)}, ${Cl.y.toFixed(4)}, ${Cl.z.toFixed(4)} );`,"	return dot( weights, rgb );","}"].join(`
`)}function va(r){return r!==""}function kf(r,t){let e=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return r.replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,e).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows)}function Gf(r,t){return r.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}var M1=/^[ \t]*#include +<([\w\d./]+)>/gm;function ju(r){return r.replace(M1,b1)}var S1=new Map;function b1(r,t){let e=Bt[t];if(e===void 0){let i=S1.get(t);if(i===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+t+">");e=Bt[i],At('WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',t,i)}return ju(e)}var T1=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function Vf(r){return r.replace(T1,w1)}function w1(r,t,e,i){let n="";for(let s=parseInt(t);s<parseInt(e);s++)n+=i.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return n}function Hf(r){let t=`precision ${r.precision} float;
	precision ${r.precision} int;
	precision ${r.precision} sampler2D;
	precision ${r.precision} samplerCube;
	precision ${r.precision} sampler3D;
	precision ${r.precision} sampler2DArray;
	precision ${r.precision} sampler2DShadow;
	precision ${r.precision} samplerCubeShadow;
	precision ${r.precision} sampler2DArrayShadow;
	precision ${r.precision} isampler2D;
	precision ${r.precision} isampler3D;
	precision ${r.precision} isamplerCube;
	precision ${r.precision} isampler2DArray;
	precision ${r.precision} usampler2D;
	precision ${r.precision} usampler3D;
	precision ${r.precision} usamplerCube;
	precision ${r.precision} usampler2DArray;
	`;return r.precision==="highp"?t+=`
#define HIGH_PRECISION`:r.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:r.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}var A1={[ha]:"SHADOWMAP_TYPE_PCF",[es]:"SHADOWMAP_TYPE_VSM"},E1={[ns]:"ENVMAP_TYPE_CUBE",[cr]:"ENVMAP_TYPE_CUBE",[pa]:"ENVMAP_TYPE_CUBE_UV"},C1={[cr]:"ENVMAP_MODE_REFRACTION"},R1={[nf]:"ENVMAP_BLENDING_MULTIPLY",[rf]:"ENVMAP_BLENDING_MIX",[sf]:"ENVMAP_BLENDING_ADD"};function P1(r,t,e,i){let n=r.getContext(),s=e.defines,a=e.vertexShader,o=e.fragmentShader,l=(function(B){return A1[B.shadowMapType]||"SHADOWMAP_TYPE_BASIC"})(e),c=(function(B){return B.envMap===!1?"ENVMAP_TYPE_CUBE":E1[B.envMapMode]||"ENVMAP_TYPE_CUBE"})(e),h=(function(B){return B.envMap===!1?"ENVMAP_MODE_REFLECTION":C1[B.envMapMode]||"ENVMAP_MODE_REFLECTION"})(e),u=(function(B){return B.envMap===!1?"ENVMAP_BLENDING_NONE":R1[B.combine]||"ENVMAP_BLENDING_NONE"})(e),p=(function(B){let O=B.envMapCubeUVHeight;if(O===null)return null;let j=Math.log2(O)-2,H=1/O;return{texelWidth:1/(3*Math.max(Math.pow(2,j),112)),texelHeight:H,maxMip:j}})(e),d=(function(B){return[B.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",B.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(va).join(`
`)})(e),m=(function(B){let O=[];for(let j in B){let H=B[j];H!==!1&&O.push("#define "+j+" "+H)}return O.join(`
`)})(s),f=n.createProgram(),x,g,v=e.glslVersion?"#version "+e.glslVersion+`
`:"";e.isRawShaderMaterial?(x=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m].filter(va).join(`
`),x.length>0&&(x+=`
`),g=["#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m].filter(va).join(`
`),g.length>0&&(g+=`
`)):(x=[Hf(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m,e.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",e.batching?"#define USE_BATCHING":"",e.batchingColor?"#define USE_BATCHING_COLOR":"",e.instancing?"#define USE_INSTANCING":"",e.instancingColor?"#define USE_INSTANCING_COLOR":"",e.instancingMorph?"#define USE_INSTANCING_MORPH":"",e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.map?"#define USE_MAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+h:"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.displacementMap?"#define USE_DISPLACEMENTMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.mapUv?"#define MAP_UV "+e.mapUv:"",e.alphaMapUv?"#define ALPHAMAP_UV "+e.alphaMapUv:"",e.lightMapUv?"#define LIGHTMAP_UV "+e.lightMapUv:"",e.aoMapUv?"#define AOMAP_UV "+e.aoMapUv:"",e.emissiveMapUv?"#define EMISSIVEMAP_UV "+e.emissiveMapUv:"",e.bumpMapUv?"#define BUMPMAP_UV "+e.bumpMapUv:"",e.normalMapUv?"#define NORMALMAP_UV "+e.normalMapUv:"",e.displacementMapUv?"#define DISPLACEMENTMAP_UV "+e.displacementMapUv:"",e.metalnessMapUv?"#define METALNESSMAP_UV "+e.metalnessMapUv:"",e.roughnessMapUv?"#define ROUGHNESSMAP_UV "+e.roughnessMapUv:"",e.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+e.anisotropyMapUv:"",e.clearcoatMapUv?"#define CLEARCOATMAP_UV "+e.clearcoatMapUv:"",e.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+e.clearcoatNormalMapUv:"",e.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+e.clearcoatRoughnessMapUv:"",e.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+e.iridescenceMapUv:"",e.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+e.iridescenceThicknessMapUv:"",e.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+e.sheenColorMapUv:"",e.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+e.sheenRoughnessMapUv:"",e.specularMapUv?"#define SPECULARMAP_UV "+e.specularMapUv:"",e.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+e.specularColorMapUv:"",e.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+e.specularIntensityMapUv:"",e.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+e.transmissionMapUv:"",e.thicknessMapUv?"#define THICKNESSMAP_UV "+e.thicknessMapUv:"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexNormals?"#define HAS_NORMAL":"",e.vertexColors?"#define USE_COLOR":"",e.vertexAlphas?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.flatShading?"#define FLAT_SHADED":"",e.skinning?"#define USE_SKINNING":"",e.morphTargets?"#define USE_MORPHTARGETS":"",e.morphNormals&&e.flatShading===!1?"#define USE_MORPHNORMALS":"",e.morphColors?"#define USE_MORPHCOLORS":"",e.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+e.morphTextureStride:"",e.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+e.morphTargetsCount:"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.sizeAttenuation?"#define USE_SIZEATTENUATION":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(va).join(`
`),g=[Hf(e),"#define SHADER_TYPE "+e.shaderType,"#define SHADER_NAME "+e.shaderName,m,e.useFog&&e.fog?"#define USE_FOG":"",e.useFog&&e.fogExp2?"#define FOG_EXP2":"",e.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",e.map?"#define USE_MAP":"",e.matcap?"#define USE_MATCAP":"",e.envMap?"#define USE_ENVMAP":"",e.envMap?"#define "+c:"",e.envMap?"#define "+h:"",e.envMap?"#define "+u:"",p?"#define CUBEUV_TEXEL_WIDTH "+p.texelWidth:"",p?"#define CUBEUV_TEXEL_HEIGHT "+p.texelHeight:"",p?"#define CUBEUV_MAX_MIP "+p.maxMip+".0":"",e.lightMap?"#define USE_LIGHTMAP":"",e.aoMap?"#define USE_AOMAP":"",e.bumpMap?"#define USE_BUMPMAP":"",e.normalMap?"#define USE_NORMALMAP":"",e.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",e.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",e.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",e.emissiveMap?"#define USE_EMISSIVEMAP":"",e.anisotropy?"#define USE_ANISOTROPY":"",e.anisotropyMap?"#define USE_ANISOTROPYMAP":"",e.clearcoat?"#define USE_CLEARCOAT":"",e.clearcoatMap?"#define USE_CLEARCOATMAP":"",e.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",e.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",e.dispersion?"#define USE_DISPERSION":"",e.iridescence?"#define USE_IRIDESCENCE":"",e.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",e.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",e.specularMap?"#define USE_SPECULARMAP":"",e.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",e.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",e.roughnessMap?"#define USE_ROUGHNESSMAP":"",e.metalnessMap?"#define USE_METALNESSMAP":"",e.alphaMap?"#define USE_ALPHAMAP":"",e.alphaTest?"#define USE_ALPHATEST":"",e.alphaHash?"#define USE_ALPHAHASH":"",e.sheen?"#define USE_SHEEN":"",e.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",e.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",e.transmission?"#define USE_TRANSMISSION":"",e.transmissionMap?"#define USE_TRANSMISSIONMAP":"",e.thicknessMap?"#define USE_THICKNESSMAP":"",e.vertexTangents&&e.flatShading===!1?"#define USE_TANGENT":"",e.vertexColors||e.instancingColor?"#define USE_COLOR":"",e.vertexAlphas||e.batchingColor?"#define USE_COLOR_ALPHA":"",e.vertexUv1s?"#define USE_UV1":"",e.vertexUv2s?"#define USE_UV2":"",e.vertexUv3s?"#define USE_UV3":"",e.pointsUvs?"#define USE_POINTS_UV":"",e.gradientMap?"#define USE_GRADIENTMAP":"",e.flatShading?"#define FLAT_SHADED":"",e.doubleSided?"#define DOUBLE_SIDED":"",e.flipSided?"#define FLIP_SIDED":"",e.shadowMapEnabled?"#define USE_SHADOWMAP":"",e.shadowMapEnabled?"#define "+l:"",e.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",e.numLightProbes>0?"#define USE_LIGHT_PROBES":"",e.numLightProbeGrids>0?"#define USE_LIGHT_PROBES_GRID":"",e.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",e.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",e.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",e.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",e.toneMapping!==Ui?"#define TONE_MAPPING":"",e.toneMapping!==Ui?Bt.tonemapping_pars_fragment:"",e.toneMapping!==Ui?_1("toneMapping",e.toneMapping):"",e.dithering?"#define DITHERING":"",e.opaque?"#define OPAQUE":"",Bt.colorspace_pars_fragment,v1("linearToOutputTexel",e.outputColorSpace),y1(),e.useDepthPacking?"#define DEPTH_PACKING "+e.depthPacking:"",`
`].filter(va).join(`
`)),a=ju(a),a=kf(a,e),a=Gf(a,e),o=ju(o),o=kf(o,e),o=Gf(o,e),a=Vf(a),o=Vf(o),e.isRawShaderMaterial!==!0&&(v=`#version 300 es
`,x=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,g=["#define varying in",e.glslVersion===Au?"":"layout(location = 0) out highp vec4 pc_fragColor;",e.glslVersion===Au?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+g);let _=v+x+a,M=v+g+o,T=Of(n,n.VERTEX_SHADER,_),y=Of(n,n.FRAGMENT_SHADER,M);function E(B){if(r.debug.checkShaderErrors){let O=n.getProgramInfoLog(f)||"",j=n.getShaderInfoLog(T)||"",H=n.getShaderInfoLog(y)||"",z=O.trim(),W=j.trim(),X=H.trim(),$=!0,ht=!0;if(n.getProgramParameter(f,n.LINK_STATUS)===!1)if($=!1,typeof r.debug.onShaderError=="function")r.debug.onShaderError(n,f,T,y);else{let wt=zf(n,T,"vertex"),vt=zf(n,y,"fragment");Et("WebGLProgram: Shader Error "+n.getError()+" - VALIDATE_STATUS "+n.getProgramParameter(f,n.VALIDATE_STATUS)+`

Material Name: `+B.name+`
Material Type: `+B.type+`

Program Info Log: `+z+`
`+wt+`
`+vt)}else z!==""?At("WebGLProgram: Program Info Log:",z):W!==""&&X!==""||(ht=!1);ht&&(B.diagnostics={runnable:$,programLog:z,vertexShader:{log:W,prefix:x},fragmentShader:{log:X,prefix:g}})}n.deleteShader(T),n.deleteShader(y),D=new os(n,f),L=(function(O,j){let H={},z=O.getProgramParameter(j,O.ACTIVE_ATTRIBUTES);for(let W=0;W<z;W++){let X=O.getActiveAttrib(j,W),$=X.name,ht=1;X.type===O.FLOAT_MAT2&&(ht=2),X.type===O.FLOAT_MAT3&&(ht=3),X.type===O.FLOAT_MAT4&&(ht=4),H[$]={type:X.type,location:O.getAttribLocation(j,$),locationSize:ht}}return H})(n,f)}let D,L;n.attachShader(f,T),n.attachShader(f,y),e.index0AttributeName!==void 0?n.bindAttribLocation(f,0,e.index0AttributeName):e.hasPositionAttribute===!0&&n.bindAttribLocation(f,0,"position"),n.linkProgram(f),this.getUniforms=function(){return D===void 0&&E(this),D},this.getAttributes=function(){return L===void 0&&E(this),L};let I=e.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return I===!1&&(I=n.getProgramParameter(f,37297)),I},this.destroy=function(){i.releaseStatesOfProgram(this),n.deleteProgram(f),this.program=void 0},this.type=e.shaderType,this.name=e.shaderName,this.id=g1++,this.cacheKey=t,this.usedTimes=1,this.program=f,this.vertexShader=T,this.fragmentShader=y,this}var I1=0,qu=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t,e,i){let n=this._getShaderCacheForMaterial(t);return n.has(e)===!1&&(n.add(e),e.usedTimes++),n.has(i)===!1&&(n.add(i),i.usedTimes++),this}remove(t){let e=this.materialCache.get(t);for(let i of e)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(t),this}getVertexShaderStage(t){return this._getShaderStage(t.vertexShader)}getFragmentShaderStage(t){return this._getShaderStage(t.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){let e=this.materialCache,i=e.get(t);return i===void 0&&(i=new Set,e.set(t,i)),i}_getShaderStage(t){let e=this.shaderCache,i=e.get(t);return i===void 0&&(i=new Yu(t),e.set(t,i)),i}},Yu=class{constructor(t){this.id=I1++,this.code=t,this.usedTimes=0}};function L1(r,t,e,i,n,s){let a=new ks,o=new qu,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,p=i.precision,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function m(f){return l.add(f),f===0?"uv":`uv${f}`}return{getParameters:function(f,x,g,v,_,M){let T=v.fog,y=_.geometry,E=f.isMeshStandardMaterial||f.isMeshLambertMaterial||f.isMeshPhongMaterial?v.environment:null,D=f.isMeshStandardMaterial||f.isMeshLambertMaterial&&!f.envMap||f.isMeshPhongMaterial&&!f.envMap,L=t.get(f.envMap||E,D),I=L&&L.mapping===pa?L.image.height:null,B=d[f.type];f.precision!==null&&(p=i.getMaxPrecision(f.precision),p!==f.precision&&At("WebGLProgram.getParameters:",f.precision,"not supported, using",p,"instead."));let O=y.morphAttributes.position||y.morphAttributes.normal||y.morphAttributes.color,j=O!==void 0?O.length:0,H,z,W,X,$=0;if(y.morphAttributes.position!==void 0&&($=1),y.morphAttributes.normal!==void 0&&($=2),y.morphAttributes.color!==void 0&&($=3),B){let wi=tn[B];H=wi.vertexShader,z=wi.fragmentShader}else{H=f.vertexShader,z=f.fragmentShader;let wi=o.getVertexShaderStage(f),qn=o.getFragmentShaderStage(f);o.update(f,wi,qn),W=wi.id,X=qn.id}let ht=r.getRenderTarget(),wt=r.state.buffers.depth.getReversed(),vt=_.isInstancedMesh===!0,yt=_.isBatchedMesh===!0,it=!!f.map,ut=!!f.matcap,lt=!!L,gt=!!f.aoMap,Ft=!!f.lightMap,Q=!!f.bumpMap&&f.wireframe===!1,P=!!f.normalMap,w=!!f.displacementMap,R=!!f.emissiveMap,F=!!f.metalnessMap,S=!!f.roughnessMap,N=f.anisotropy>0,U=f.clearcoat>0,C=f.dispersion>0,V=f.iridescence>0,q=f.sheen>0,Z=f.transmission>0,st=N&&!!f.anisotropyMap,Mt=U&&!!f.clearcoatMap,St=U&&!!f.clearcoatNormalMap,dt=U&&!!f.clearcoatRoughnessMap,Rt=V&&!!f.iridescenceMap,et=V&&!!f.iridescenceThicknessMap,at=q&&!!f.sheenColorMap,rt=q&&!!f.sheenRoughnessMap,mt=!!f.specularMap,oe=!!f.specularColorMap,Qt=!!f.specularIntensityMap,_e=Z&&!!f.transmissionMap,$e=Z&&!!f.thicknessMap,Tt=!!f.gradientMap,ee=!!f.alphaMap,zt=f.alphaTest>0,ze=!!f.alphaHash,le=!!f.extensions,Ee=Ui;f.toneMapped&&(ht!==null&&ht.isXRRenderTarget!==!0||(Ee=r.toneMapping));let xe={shaderID:B,shaderType:f.type,shaderName:f.name,vertexShader:H,fragmentShader:z,defines:f.defines,customVertexShaderID:W,customFragmentShaderID:X,isRawShaderMaterial:f.isRawShaderMaterial===!0,glslVersion:f.glslVersion,precision:p,batching:yt,batchingColor:yt&&_._colorsTexture!==null,instancing:vt,instancingColor:vt&&_.instanceColor!==null,instancingMorph:vt&&_.morphTexture!==null,outputColorSpace:ht===null?r.outputColorSpace:ht.isXRRenderTarget===!0?ht.texture.colorSpace:qt.workingColorSpace,alphaToCoverage:!!f.alphaToCoverage,map:it,matcap:ut,envMap:lt,envMapMode:lt&&L.mapping,envMapCubeUVHeight:I,aoMap:gt,lightMap:Ft,bumpMap:Q,normalMap:P,displacementMap:w,emissiveMap:R,normalMapObjectSpace:P&&f.normalMapType===cf,normalMapTangentSpace:P&&f.normalMapType===wu,packedNormalMap:P&&f.normalMapType===wu&&(gi=f.normalMap.format,gi===dr||gi===bl||gi===Tl),metalnessMap:F,roughnessMap:S,anisotropy:N,anisotropyMap:st,clearcoat:U,clearcoatMap:Mt,clearcoatNormalMap:St,clearcoatRoughnessMap:dt,dispersion:C,iridescence:V,iridescenceMap:Rt,iridescenceThicknessMap:et,sheen:q,sheenColorMap:at,sheenRoughnessMap:rt,specularMap:mt,specularColorMap:oe,specularIntensityMap:Qt,transmission:Z,transmissionMap:_e,thicknessMap:$e,gradientMap:Tt,opaque:f.transparent===!1&&f.blending===ua&&f.alphaToCoverage===!1,alphaMap:ee,alphaTest:zt,alphaHash:ze,combine:f.combine,mapUv:it&&m(f.map.channel),aoMapUv:gt&&m(f.aoMap.channel),lightMapUv:Ft&&m(f.lightMap.channel),bumpMapUv:Q&&m(f.bumpMap.channel),normalMapUv:P&&m(f.normalMap.channel),displacementMapUv:w&&m(f.displacementMap.channel),emissiveMapUv:R&&m(f.emissiveMap.channel),metalnessMapUv:F&&m(f.metalnessMap.channel),roughnessMapUv:S&&m(f.roughnessMap.channel),anisotropyMapUv:st&&m(f.anisotropyMap.channel),clearcoatMapUv:Mt&&m(f.clearcoatMap.channel),clearcoatNormalMapUv:St&&m(f.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:dt&&m(f.clearcoatRoughnessMap.channel),iridescenceMapUv:Rt&&m(f.iridescenceMap.channel),iridescenceThicknessMapUv:et&&m(f.iridescenceThicknessMap.channel),sheenColorMapUv:at&&m(f.sheenColorMap.channel),sheenRoughnessMapUv:rt&&m(f.sheenRoughnessMap.channel),specularMapUv:mt&&m(f.specularMap.channel),specularColorMapUv:oe&&m(f.specularColorMap.channel),specularIntensityMapUv:Qt&&m(f.specularIntensityMap.channel),transmissionMapUv:_e&&m(f.transmissionMap.channel),thicknessMapUv:$e&&m(f.thicknessMap.channel),alphaMapUv:ee&&m(f.alphaMap.channel),vertexTangents:!!y.attributes.tangent&&(P||N),vertexNormals:!!y.attributes.normal,vertexColors:f.vertexColors,vertexAlphas:f.vertexColors===!0&&!!y.attributes.color&&y.attributes.color.itemSize===4,pointsUvs:_.isPoints===!0&&!!y.attributes.uv&&(it||ee),fog:!!T,useFog:f.fog===!0,fogExp2:!!T&&T.isFogExp2,flatShading:f.wireframe===!1&&(f.flatShading===!0||y.attributes.normal===void 0&&P===!1&&(f.isMeshLambertMaterial||f.isMeshPhongMaterial||f.isMeshStandardMaterial||f.isMeshPhysicalMaterial)),sizeAttenuation:f.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:wt,skinning:_.isSkinnedMesh===!0,hasPositionAttribute:y.attributes.position!==void 0,morphTargets:y.morphAttributes.position!==void 0,morphNormals:y.morphAttributes.normal!==void 0,morphColors:y.morphAttributes.color!==void 0,morphTargetsCount:j,morphTextureStride:$,numDirLights:x.directional.length,numPointLights:x.point.length,numSpotLights:x.spot.length,numSpotLightMaps:x.spotLightMap.length,numRectAreaLights:x.rectArea.length,numHemiLights:x.hemi.length,numDirLightShadows:x.directionalShadowMap.length,numPointLightShadows:x.pointShadowMap.length,numSpotLightShadows:x.spotShadowMap.length,numSpotLightShadowsWithMaps:x.numSpotLightShadowsWithMaps,numLightProbes:x.numLightProbes,numLightProbeGrids:M.length,numClippingPlanes:s.numPlanes,numClipIntersection:s.numIntersection,dithering:f.dithering,shadowMapEnabled:r.shadowMap.enabled&&g.length>0,shadowMapType:r.shadowMap.type,toneMapping:Ee,decodeVideoTexture:it&&f.map.isVideoTexture===!0&&qt.getTransfer(f.map.colorSpace)===te,decodeVideoTextureEmissive:R&&f.emissiveMap.isVideoTexture===!0&&qt.getTransfer(f.emissiveMap.colorSpace)===te,premultipliedAlpha:f.premultipliedAlpha,doubleSided:f.side===ce,flipSided:f.side===ai,useDepthPacking:f.depthPacking>=0,depthPacking:f.depthPacking||0,index0AttributeName:f.index0AttributeName,extensionClipCullDistance:le&&f.extensions.clipCullDistance===!0&&e.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(le&&f.extensions.multiDraw===!0||yt)&&e.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:e.has("KHR_parallel_shader_compile"),customProgramCacheKey:f.customProgramCacheKey()};var gi;return xe.vertexUv1s=l.has(1),xe.vertexUv2s=l.has(2),xe.vertexUv3s=l.has(3),l.clear(),xe},getProgramCacheKey:function(f){let x=[];if(f.shaderID?x.push(f.shaderID):(x.push(f.customVertexShaderID),x.push(f.customFragmentShaderID)),f.defines!==void 0)for(let g in f.defines)x.push(g),x.push(f.defines[g]);return f.isRawShaderMaterial===!1&&((function(g,v){g.push(v.precision),g.push(v.outputColorSpace),g.push(v.envMapMode),g.push(v.envMapCubeUVHeight),g.push(v.mapUv),g.push(v.alphaMapUv),g.push(v.lightMapUv),g.push(v.aoMapUv),g.push(v.bumpMapUv),g.push(v.normalMapUv),g.push(v.displacementMapUv),g.push(v.emissiveMapUv),g.push(v.metalnessMapUv),g.push(v.roughnessMapUv),g.push(v.anisotropyMapUv),g.push(v.clearcoatMapUv),g.push(v.clearcoatNormalMapUv),g.push(v.clearcoatRoughnessMapUv),g.push(v.iridescenceMapUv),g.push(v.iridescenceThicknessMapUv),g.push(v.sheenColorMapUv),g.push(v.sheenRoughnessMapUv),g.push(v.specularMapUv),g.push(v.specularColorMapUv),g.push(v.specularIntensityMapUv),g.push(v.transmissionMapUv),g.push(v.thicknessMapUv),g.push(v.combine),g.push(v.fogExp2),g.push(v.sizeAttenuation),g.push(v.morphTargetsCount),g.push(v.morphAttributeCount),g.push(v.numDirLights),g.push(v.numPointLights),g.push(v.numSpotLights),g.push(v.numSpotLightMaps),g.push(v.numHemiLights),g.push(v.numRectAreaLights),g.push(v.numDirLightShadows),g.push(v.numPointLightShadows),g.push(v.numSpotLightShadows),g.push(v.numSpotLightShadowsWithMaps),g.push(v.numLightProbes),g.push(v.shadowMapType),g.push(v.toneMapping),g.push(v.numClippingPlanes),g.push(v.numClipIntersection),g.push(v.depthPacking)})(x,f),(function(g,v){a.disableAll(),v.instancing&&a.enable(0),v.instancingColor&&a.enable(1),v.instancingMorph&&a.enable(2),v.matcap&&a.enable(3),v.envMap&&a.enable(4),v.normalMapObjectSpace&&a.enable(5),v.normalMapTangentSpace&&a.enable(6),v.clearcoat&&a.enable(7),v.iridescence&&a.enable(8),v.alphaTest&&a.enable(9),v.vertexColors&&a.enable(10),v.vertexAlphas&&a.enable(11),v.vertexUv1s&&a.enable(12),v.vertexUv2s&&a.enable(13),v.vertexUv3s&&a.enable(14),v.vertexTangents&&a.enable(15),v.anisotropy&&a.enable(16),v.alphaHash&&a.enable(17),v.batching&&a.enable(18),v.dispersion&&a.enable(19),v.batchingColor&&a.enable(20),v.gradientMap&&a.enable(21),v.packedNormalMap&&a.enable(22),v.vertexNormals&&a.enable(23),g.push(a.mask),a.disableAll(),v.fog&&a.enable(0),v.useFog&&a.enable(1),v.flatShading&&a.enable(2),v.logarithmicDepthBuffer&&a.enable(3),v.reversedDepthBuffer&&a.enable(4),v.skinning&&a.enable(5),v.morphTargets&&a.enable(6),v.morphNormals&&a.enable(7),v.morphColors&&a.enable(8),v.premultipliedAlpha&&a.enable(9),v.shadowMapEnabled&&a.enable(10),v.doubleSided&&a.enable(11),v.flipSided&&a.enable(12),v.useDepthPacking&&a.enable(13),v.dithering&&a.enable(14),v.transmission&&a.enable(15),v.sheen&&a.enable(16),v.opaque&&a.enable(17),v.pointsUvs&&a.enable(18),v.decodeVideoTexture&&a.enable(19),v.decodeVideoTextureEmissive&&a.enable(20),v.alphaToCoverage&&a.enable(21),v.numLightProbeGrids>0&&a.enable(22),v.hasPositionAttribute&&a.enable(23),g.push(a.mask)})(x,f),x.push(r.outputColorSpace)),x.push(f.customProgramCacheKey),x.join()},getUniforms:function(f){let x=d[f.type],g;if(x){let v=tn[x];g=Tf.clone(v.uniforms)}else g=f.uniforms;return g},acquireProgram:function(f,x){let g=h.get(x);return g!==void 0?++g.usedTimes:(g=new P1(r,x,f,n),c.push(g),h.set(x,g)),g},releaseProgram:function(f){if(--f.usedTimes===0){let x=c.indexOf(f);c[x]=c[c.length-1],c.pop(),h.delete(f.cacheKey),f.destroy()}},releaseShaderCache:function(f){o.remove(f)},programs:c,dispose:function(){o.dispose()}}}function D1(){let r=new WeakMap;return{has:function(t){return r.has(t)},get:function(t){let e=r.get(t);return e===void 0&&(e={},r.set(t,e)),e},remove:function(t){r.delete(t)},update:function(t,e,i){r.get(t)[e]=i},dispose:function(){r=new WeakMap}}}function U1(r,t){return r.groupOrder!==t.groupOrder?r.groupOrder-t.groupOrder:r.renderOrder!==t.renderOrder?r.renderOrder-t.renderOrder:r.material.id!==t.material.id?r.material.id-t.material.id:r.materialVariant!==t.materialVariant?r.materialVariant-t.materialVariant:r.z!==t.z?r.z-t.z:r.id-t.id}function Wf(r,t){return r.groupOrder!==t.groupOrder?r.groupOrder-t.groupOrder:r.renderOrder!==t.renderOrder?r.renderOrder-t.renderOrder:r.z!==t.z?t.z-r.z:r.id-t.id}function Xf(){let r=[],t=0,e=[],i=[],n=[];function s(o){let l=0;return o.isInstancedMesh&&(l+=2),o.isSkinnedMesh&&(l+=1),l}function a(o,l,c,h,u,p){let d=r[t];return d===void 0?(d={id:o.id,object:o,geometry:l,material:c,materialVariant:s(o),groupOrder:h,renderOrder:o.renderOrder,z:u,group:p},r[t]=d):(d.id=o.id,d.object=o,d.geometry=l,d.material=c,d.materialVariant=s(o),d.groupOrder=h,d.renderOrder=o.renderOrder,d.z=u,d.group=p),t++,d}return{opaque:e,transmissive:i,transparent:n,init:function(){t=0,e.length=0,i.length=0,n.length=0},push:function(o,l,c,h,u,p){let d=a(o,l,c,h,u,p);c.transmission>0?i.push(d):c.transparent===!0?n.push(d):e.push(d)},unshift:function(o,l,c,h,u,p){let d=a(o,l,c,h,u,p);c.transmission>0?i.unshift(d):c.transparent===!0?n.unshift(d):e.unshift(d)},finish:function(){for(let o=t,l=r.length;o<l;o++){let c=r[o];if(c.id===null)break;c.id=null,c.object=null,c.geometry=null,c.material=null,c.group=null}},sort:function(o,l,c){e.length>1&&e.sort(o||U1),i.length>1&&i.sort(l||Wf),n.length>1&&n.sort(l||Wf),c&&(e.reverse(),i.reverse(),n.reverse())}}}function N1(){let r=new WeakMap;return{get:function(t,e){let i=r.get(t),n;return i===void 0?(n=new Xf,r.set(t,[n])):e>=i.length?(n=new Xf,i.push(n)):n=i[e],n},dispose:function(){r=new WeakMap}}}function F1(){let r={};return{get:function(t){if(r[t.id]!==void 0)return r[t.id];let e;switch(t.type){case"DirectionalLight":e={direction:new b,color:new Ot};break;case"SpotLight":e={position:new b,direction:new b,color:new Ot,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":e={position:new b,color:new Ot,distance:0,decay:0};break;case"HemisphereLight":e={direction:new b,skyColor:new Ot,groundColor:new Ot};break;case"RectAreaLight":e={color:new Ot,position:new b,halfWidth:new b,halfHeight:new b}}return r[t.id]=e,e}}}var O1=0;function B1(r,t){return(t.castShadow?2:0)-(r.castShadow?2:0)+(t.map?1:0)-(r.map?1:0)}function z1(r){let t=new F1,e=(function(){let o={};return{get:function(l){if(o[l.id]!==void 0)return o[l.id];let c;switch(l.type){case"DirectionalLight":case"SpotLight":c={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new nt};break;case"PointLight":c={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new nt,shadowCameraNear:1,shadowCameraFar:1e3}}return o[l.id]=c,c}}})(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let o=0;o<9;o++)i.probe.push(new b);let n=new b,s=new Lt,a=new Lt;return{setup:function(o){let l=0,c=0,h=0;for(let E=0;E<9;E++)i.probe[E].set(0,0,0);let u=0,p=0,d=0,m=0,f=0,x=0,g=0,v=0,_=0,M=0,T=0;o.sort(B1);for(let E=0,D=o.length;E<D;E++){let L=o[E],I=L.color,B=L.intensity,O=L.distance,j=null;if(L.shadow&&L.shadow.map&&(j=L.shadow.map.texture.format===dr?L.shadow.map.texture:L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)l+=I.r*B,c+=I.g*B,h+=I.b*B;else if(L.isLightProbe){for(let H=0;H<9;H++)i.probe[H].addScaledVector(L.sh.coefficients[H],B);T++}else if(L.isDirectionalLight){let H=t.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let z=L.shadow,W=e.get(L);W.shadowIntensity=z.intensity,W.shadowBias=z.bias,W.shadowNormalBias=z.normalBias,W.shadowRadius=z.radius,W.shadowMapSize=z.mapSize,i.directionalShadow[u]=W,i.directionalShadowMap[u]=j,i.directionalShadowMatrix[u]=L.shadow.matrix,x++}i.directional[u]=H,u++}else if(L.isSpotLight){let H=t.get(L);H.position.setFromMatrixPosition(L.matrixWorld),H.color.copy(I).multiplyScalar(B),H.distance=O,H.coneCos=Math.cos(L.angle),H.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),H.decay=L.decay,i.spot[d]=H;let z=L.shadow;if(L.map&&(i.spotLightMap[_]=L.map,_++,z.updateMatrices(L),L.castShadow&&M++),i.spotLightMatrix[d]=z.matrix,L.castShadow){let W=e.get(L);W.shadowIntensity=z.intensity,W.shadowBias=z.bias,W.shadowNormalBias=z.normalBias,W.shadowRadius=z.radius,W.shadowMapSize=z.mapSize,i.spotShadow[d]=W,i.spotShadowMap[d]=j,v++}d++}else if(L.isRectAreaLight){let H=t.get(L);H.color.copy(I).multiplyScalar(B),H.halfWidth.set(.5*L.width,0,0),H.halfHeight.set(0,.5*L.height,0),i.rectArea[m]=H,m++}else if(L.isPointLight){let H=t.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),H.distance=L.distance,H.decay=L.decay,L.castShadow){let z=L.shadow,W=e.get(L);W.shadowIntensity=z.intensity,W.shadowBias=z.bias,W.shadowNormalBias=z.normalBias,W.shadowRadius=z.radius,W.shadowMapSize=z.mapSize,W.shadowCameraNear=z.camera.near,W.shadowCameraFar=z.camera.far,i.pointShadow[p]=W,i.pointShadowMap[p]=j,i.pointShadowMatrix[p]=L.shadow.matrix,g++}i.point[p]=H,p++}else if(L.isHemisphereLight){let H=t.get(L);H.skyColor.copy(L.color).multiplyScalar(B),H.groundColor.copy(L.groundColor).multiplyScalar(B),i.hemi[f]=H,f++}}m>0&&(r.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=ct.LTC_FLOAT_1,i.rectAreaLTC2=ct.LTC_FLOAT_2):(i.rectAreaLTC1=ct.LTC_HALF_1,i.rectAreaLTC2=ct.LTC_HALF_2)),i.ambient[0]=l,i.ambient[1]=c,i.ambient[2]=h;let y=i.hash;y.directionalLength===u&&y.pointLength===p&&y.spotLength===d&&y.rectAreaLength===m&&y.hemiLength===f&&y.numDirectionalShadows===x&&y.numPointShadows===g&&y.numSpotShadows===v&&y.numSpotMaps===_&&y.numLightProbes===T||(i.directional.length=u,i.spot.length=d,i.rectArea.length=m,i.point.length=p,i.hemi.length=f,i.directionalShadow.length=x,i.directionalShadowMap.length=x,i.pointShadow.length=g,i.pointShadowMap.length=g,i.spotShadow.length=v,i.spotShadowMap.length=v,i.directionalShadowMatrix.length=x,i.pointShadowMatrix.length=g,i.spotLightMatrix.length=v+_-M,i.spotLightMap.length=_,i.numSpotLightShadowsWithMaps=M,i.numLightProbes=T,y.directionalLength=u,y.pointLength=p,y.spotLength=d,y.rectAreaLength=m,y.hemiLength=f,y.numDirectionalShadows=x,y.numPointShadows=g,y.numSpotShadows=v,y.numSpotMaps=_,y.numLightProbes=T,i.version=O1++)},setupView:function(o,l){let c=0,h=0,u=0,p=0,d=0,m=l.matrixWorldInverse;for(let f=0,x=o.length;f<x;f++){let g=o[f];if(g.isDirectionalLight){let v=i.directional[c];v.direction.setFromMatrixPosition(g.matrixWorld),n.setFromMatrixPosition(g.target.matrixWorld),v.direction.sub(n),v.direction.transformDirection(m),c++}else if(g.isSpotLight){let v=i.spot[u];v.position.setFromMatrixPosition(g.matrixWorld),v.position.applyMatrix4(m),v.direction.setFromMatrixPosition(g.matrixWorld),n.setFromMatrixPosition(g.target.matrixWorld),v.direction.sub(n),v.direction.transformDirection(m),u++}else if(g.isRectAreaLight){let v=i.rectArea[p];v.position.setFromMatrixPosition(g.matrixWorld),v.position.applyMatrix4(m),a.identity(),s.copy(g.matrixWorld),s.premultiply(m),a.extractRotation(s),v.halfWidth.set(.5*g.width,0,0),v.halfHeight.set(0,.5*g.height,0),v.halfWidth.applyMatrix4(a),v.halfHeight.applyMatrix4(a),p++}else if(g.isPointLight){let v=i.point[h];v.position.setFromMatrixPosition(g.matrixWorld),v.position.applyMatrix4(m),h++}else if(g.isHemisphereLight){let v=i.hemi[d];v.direction.setFromMatrixPosition(g.matrixWorld),v.direction.transformDirection(m),d++}}},state:i}}function jf(r){let t=new z1(r),e=[],i=[],n=[],s={lightsArray:e,shadowsArray:i,lightProbeGridArray:n,camera:null,lights:t,transmissionRenderTarget:{},textureUnits:0};return{init:function(a){s.camera=a,e.length=0,i.length=0,n.length=0},state:s,setupLights:function(){t.setup(e)},setupLightsView:function(a){t.setupView(e,a)},pushLight:function(a){e.push(a)},pushShadow:function(a){i.push(a)},pushLightProbeGrid:function(a){n.push(a)}}}function k1(r){let t=new WeakMap;return{get:function(e,i=0){let n=t.get(e),s;return n===void 0?(s=new jf(r),t.set(e,[s])):i>=n.length?(s=new jf(r),n.push(s)):s=n[i],s},dispose:function(){t=new WeakMap}}}var G1=[new b(1,0,0),new b(-1,0,0),new b(0,1,0),new b(0,-1,0),new b(0,0,1),new b(0,0,-1)],V1=[new b(0,-1,0),new b(0,-1,0),new b(0,0,1),new b(0,0,-1),new b(0,-1,0),new b(0,-1,0)],qf=new Lt,xa=new b,Gu=new b;function H1(r,t,e){let i=new Li,n=new nt,s=new nt,a=new re,o=new jo,l=new qo,c={},h=e.maxTextureSize,u={[zn]:ai,[ai]:zn,[ce]:ce},p=new Wt({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new nt},radius:{value:4}},vertexShader:`void main() {
	gl_Position = vec4( position, 1.0 );
}`,fragmentShader:`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ).rg;
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ).r;
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( max( 0.0, squared_mean - mean * mean ) );
	gl_FragColor = vec4( mean, std_dev, 0.0, 1.0 );
}`}),d=p.clone();d.defines.HORIZONTAL_PASS=1;let m=new Kt;m.setAttribute("position",new ti(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let f=new Ht(m,p),x=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=ha;let g=this.type;function v(y,E){let D=t.update(f);p.defines.VSM_SAMPLES!==y.blurSamples&&(p.defines.VSM_SAMPLES=y.blurSamples,d.defines.VSM_SAMPLES=y.blurSamples,p.needsUpdate=!0,d.needsUpdate=!0),y.mapPass===null&&(y.mapPass=new pi(n.x,n.y,{format:dr,type:$i})),p.uniforms.shadow_pass.value=y.map.depthTexture,p.uniforms.resolution.value=y.mapSize,p.uniforms.radius.value=y.radius,r.setRenderTarget(y.mapPass),r.clear(),r.renderBufferDirect(E,null,D,p,f,null),d.uniforms.shadow_pass.value=y.mapPass.texture,d.uniforms.resolution.value=y.mapSize,d.uniforms.radius.value=y.radius,r.setRenderTarget(y.map),r.clear(),r.renderBufferDirect(E,null,D,d,f,null)}function _(y,E,D,L){let I=null,B=D.isPointLight===!0?y.customDistanceMaterial:y.customDepthMaterial;if(B!==void 0)I=B;else if(I=D.isPointLight===!0?l:o,r.localClippingEnabled&&E.clipShadows===!0&&Array.isArray(E.clippingPlanes)&&E.clippingPlanes.length!==0||E.displacementMap&&E.displacementScale!==0||E.alphaMap&&E.alphaTest>0||E.map&&E.alphaTest>0||E.alphaToCoverage===!0){let O=I.uuid,j=E.uuid,H=c[O];H===void 0&&(H={},c[O]=H);let z=H[j];z===void 0&&(z=I.clone(),H[j]=z,E.addEventListener("dispose",T)),I=z}return I.visible=E.visible,I.wireframe=E.wireframe,I.side=L===es?E.shadowSide!==null?E.shadowSide:E.side:E.shadowSide!==null?E.shadowSide:u[E.side],I.alphaMap=E.alphaMap,I.alphaTest=E.alphaToCoverage===!0?.5:E.alphaTest,I.map=E.map,I.clipShadows=E.clipShadows,I.clippingPlanes=E.clippingPlanes,I.clipIntersection=E.clipIntersection,I.displacementMap=E.displacementMap,I.displacementScale=E.displacementScale,I.displacementBias=E.displacementBias,I.wireframeLinewidth=E.wireframeLinewidth,I.linewidth=E.linewidth,D.isPointLight===!0&&I.isMeshDistanceMaterial===!0&&(r.properties.get(I).light=D),I}function M(y,E,D,L,I){if(y.visible===!1)return;if(y.layers.test(E.layers)&&(y.isMesh||y.isLine||y.isPoints)&&(y.castShadow||y.receiveShadow&&I===es)&&(!y.frustumCulled||i.intersectsObject(y))){y.modelViewMatrix.multiplyMatrices(D.matrixWorldInverse,y.matrixWorld);let O=t.update(y),j=y.material;if(Array.isArray(j)){let H=O.groups;for(let z=0,W=H.length;z<W;z++){let X=H[z],$=j[X.materialIndex];if($&&$.visible){let ht=_(y,$,L,I);y.onBeforeShadow(r,y,E,D,O,ht,X),r.renderBufferDirect(D,null,O,ht,y,X),y.onAfterShadow(r,y,E,D,O,ht,X)}}}else if(j.visible){let H=_(y,j,L,I);y.onBeforeShadow(r,y,E,D,O,H,null),r.renderBufferDirect(D,null,O,H,y,null),y.onAfterShadow(r,y,E,D,O,H,null)}}let B=y.children;for(let O=0,j=B.length;O<j;O++)M(B[O],E,D,L,I)}function T(y){y.target.removeEventListener("dispose",T);for(let E in c){let D=c[E],L=y.target.uuid;L in D&&(D[L].dispose(),delete D[L])}}this.render=function(y,E,D){if(x.enabled===!1||x.autoUpdate===!1&&x.needsUpdate===!1||y.length===0)return;this.type===Bp&&(At("WebGLShadowMap: PCFSoftShadowMap has been deprecated. Using PCFShadowMap instead."),this.type=ha);let L=r.getRenderTarget(),I=r.getActiveCubeFace(),B=r.getActiveMipmapLevel(),O=r.state;O.setBlending(Ji),O.buffers.depth.getReversed()===!0?O.buffers.color.setClear(0,0,0,0):O.buffers.color.setClear(1,1,1,1),O.buffers.depth.setTest(!0),O.setScissorTest(!1);let j=g!==this.type;j&&E.traverse(function(H){H.material&&(Array.isArray(H.material)?H.material.forEach(z=>z.needsUpdate=!0):H.material.needsUpdate=!0)});for(let H=0,z=y.length;H<z;H++){let W=y[H],X=W.shadow;if(X===void 0){At("WebGLShadowMap:",W,"has no shadow.");continue}if(X.autoUpdate===!1&&X.needsUpdate===!1)continue;n.copy(X.mapSize);let $=X.getFrameExtents();n.multiply($),s.copy(X.mapSize),(n.x>h||n.y>h)&&(n.x>h&&(s.x=Math.floor(h/$.x),n.x=s.x*$.x,X.mapSize.x=s.x),n.y>h&&(s.y=Math.floor(h/$.y),n.y=s.y*$.y,X.mapSize.y=s.y));let ht=r.state.buffers.depth.getReversed();if(X.camera._reversedDepth=ht,X.map===null||j===!0){if(X.map!==null&&(X.map.depthTexture!==null&&(X.map.depthTexture.dispose(),X.map.depthTexture=null),X.map.dispose()),this.type===es){if(W.isPointLight){At("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}X.map=new pi(n.x,n.y,{format:dr,type:$i,minFilter:Ne,magFilter:Ne,generateMipmaps:!1}),X.map.texture.name=W.name+".shadowMap",X.map.depthTexture=new vn(n.x,n.y,Si),X.map.depthTexture.name=W.name+".shadowMapDepth",X.map.depthTexture.format=kn,X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=_i,X.map.depthTexture.magFilter=_i}else W.isPointLight?(X.map=new Il(n.x),X.map.depthTexture=new So(n.x,xn)):(X.map=new pi(n.x,n.y),X.map.depthTexture=new vn(n.x,n.y,xn)),X.map.depthTexture.name=W.name+".shadowMap",X.map.depthTexture.format=kn,this.type===ha?(X.map.depthTexture.compareFunction=ht?Al:wl,X.map.depthTexture.minFilter=Ne,X.map.depthTexture.magFilter=Ne):(X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=_i,X.map.depthTexture.magFilter=_i);X.camera.updateProjectionMatrix()}let wt=X.map.isWebGLCubeRenderTarget?6:1;for(let vt=0;vt<wt;vt++){if(X.map.isWebGLCubeRenderTarget)r.setRenderTarget(X.map,vt),r.clear();else{vt===0&&(r.setRenderTarget(X.map),r.clear());let yt=X.getViewport(vt);a.set(s.x*yt.x,s.y*yt.y,s.x*yt.z,s.y*yt.w),O.viewport(a)}if(W.isPointLight){let yt=X.camera,it=X.matrix,ut=W.distance||yt.far;ut!==yt.far&&(yt.far=ut,yt.updateProjectionMatrix()),xa.setFromMatrixPosition(W.matrixWorld),yt.position.copy(xa),Gu.copy(yt.position),Gu.add(G1[vt]),yt.up.copy(V1[vt]),yt.lookAt(Gu),yt.updateMatrixWorld(),it.makeTranslation(-xa.x,-xa.y,-xa.z),qf.multiplyMatrices(yt.projectionMatrix,yt.matrixWorldInverse),X._frustum.setFromProjectionMatrix(qf,yt.coordinateSystem,yt.reversedDepth)}else X.updateMatrices(W);i=X.getFrustum(),M(E,D,X.camera,W,this.type)}X.isPointLightShadow!==!0&&this.type===es&&v(X,D),X.needsUpdate=!1}g=this.type,x.needsUpdate=!1,r.setRenderTarget(L,I,B)}}function W1(r,t){let e=new function(){let S=!1,N=new re,U=null,C=new re(0,0,0,0);return{setMask:function(V){U===V||S||(r.colorMask(V,V,V,V),U=V)},setLocked:function(V){S=V},setClear:function(V,q,Z,st,Mt){Mt===!0&&(V*=st,q*=st,Z*=st),N.set(V,q,Z,st),C.equals(N)===!1&&(r.clearColor(V,q,Z,st),C.copy(N))},reset:function(){S=!1,U=null,C.set(-1,0,0,0)}}},i=new function(){let S=!1,N=!1,U=null,C=null,V=null;return{setReversed:function(q){if(N!==q){let Z=t.get("EXT_clip_control");q?Z.clipControlEXT(Z.LOWER_LEFT_EXT,Z.ZERO_TO_ONE_EXT):Z.clipControlEXT(Z.LOWER_LEFT_EXT,Z.NEGATIVE_ONE_TO_ONE_EXT),N=q;let st=V;V=null,this.setClear(st)}},getReversed:function(){return N},setTest:function(q){q?lt(r.DEPTH_TEST):gt(r.DEPTH_TEST)},setMask:function(q){U===q||S||(r.depthMask(q),U=q)},setFunc:function(q){if(N&&(q=_f[q]),C!==q){switch(q){case Ch:r.depthFunc(r.NEVER);break;case Rh:r.depthFunc(r.ALWAYS);break;case Ph:r.depthFunc(r.LESS);break;case hl:r.depthFunc(r.LEQUAL);break;case Ih:r.depthFunc(r.EQUAL);break;case Lh:r.depthFunc(r.GEQUAL);break;case Dh:r.depthFunc(r.GREATER);break;case Uh:r.depthFunc(r.NOTEQUAL);break;default:r.depthFunc(r.LEQUAL)}C=q}},setLocked:function(q){S=q},setClear:function(q){V!==q&&(V=q,N&&(q=1-q),r.clearDepth(q))},reset:function(){S=!1,U=null,C=null,V=null,N=!1}}},n=new function(){let S=!1,N=null,U=null,C=null,V=null,q=null,Z=null,st=null,Mt=null;return{setTest:function(St){S||(St?lt(r.STENCIL_TEST):gt(r.STENCIL_TEST))},setMask:function(St){N===St||S||(r.stencilMask(St),N=St)},setFunc:function(St,dt,Rt){U===St&&C===dt&&V===Rt||(r.stencilFunc(St,dt,Rt),U=St,C=dt,V=Rt)},setOp:function(St,dt,Rt){q===St&&Z===dt&&st===Rt||(r.stencilOp(St,dt,Rt),q=St,Z=dt,st=Rt)},setLocked:function(St){S=St},setClear:function(St){Mt!==St&&(r.clearStencil(St),Mt=St)},reset:function(){S=!1,N=null,U=null,C=null,V=null,q=null,Z=null,st=null,Mt=null}}},s=new WeakMap,a=new WeakMap,o={},l={},c={},h=new WeakMap,u=[],p=null,d=!1,m=null,f=null,x=null,g=null,v=null,_=null,M=null,T=new Ot(0,0,0),y=0,E=!1,D=null,L=null,I=null,B=null,O=null,j=r.getParameter(r.MAX_COMBINED_TEXTURE_IMAGE_UNITS),H=!1,z=0,W=r.getParameter(r.VERSION);W.indexOf("WebGL")!==-1?(z=parseFloat(/^WebGL (\d)/.exec(W)[1]),H=z>=1):W.indexOf("OpenGL ES")!==-1&&(z=parseFloat(/^OpenGL ES (\d)/.exec(W)[1]),H=z>=2);let X=null,$={},ht=r.getParameter(r.SCISSOR_BOX),wt=r.getParameter(r.VIEWPORT),vt=new re().fromArray(ht),yt=new re().fromArray(wt);function it(S,N,U,C){let V=new Uint8Array(4),q=r.createTexture();r.bindTexture(S,q),r.texParameteri(S,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(S,r.TEXTURE_MAG_FILTER,r.NEAREST);for(let Z=0;Z<U;Z++)S===r.TEXTURE_3D||S===r.TEXTURE_2D_ARRAY?r.texImage3D(N,0,r.RGBA,1,1,C,0,r.RGBA,r.UNSIGNED_BYTE,V):r.texImage2D(N+Z,0,r.RGBA,1,1,0,r.RGBA,r.UNSIGNED_BYTE,V);return q}let ut={};function lt(S){o[S]!==!0&&(r.enable(S),o[S]=!0)}function gt(S){o[S]!==!1&&(r.disable(S),o[S]=!1)}ut[r.TEXTURE_2D]=it(r.TEXTURE_2D,r.TEXTURE_2D,1),ut[r.TEXTURE_CUBE_MAP]=it(r.TEXTURE_CUBE_MAP,r.TEXTURE_CUBE_MAP_POSITIVE_X,6),ut[r.TEXTURE_2D_ARRAY]=it(r.TEXTURE_2D_ARRAY,r.TEXTURE_2D_ARRAY,1,1),ut[r.TEXTURE_3D]=it(r.TEXTURE_3D,r.TEXTURE_3D,1,1),e.setClear(0,0,0,1),i.setClear(1),n.setClear(0),lt(r.DEPTH_TEST),i.setFunc(hl),w(!1),R(wh),lt(r.CULL_FACE),P(Ji);let Ft={[is]:r.FUNC_ADD,[zp]:r.FUNC_SUBTRACT,[kp]:r.FUNC_REVERSE_SUBTRACT};Ft[Gp]=r.MIN,Ft[Vp]=r.MAX;let Q={[Hp]:r.ZERO,[ll]:r.ONE,[Wp]:r.SRC_COLOR,[jp]:r.SRC_ALPHA,[Jp]:r.SRC_ALPHA_SATURATE,[Zp]:r.DST_COLOR,[qp]:r.DST_ALPHA,[Xp]:r.ONE_MINUS_SRC_COLOR,[cl]:r.ONE_MINUS_SRC_ALPHA,[Kp]:r.ONE_MINUS_DST_COLOR,[Yp]:r.ONE_MINUS_DST_ALPHA,[$p]:r.CONSTANT_COLOR,[Qp]:r.ONE_MINUS_CONSTANT_COLOR,[tf]:r.CONSTANT_ALPHA,[ef]:r.ONE_MINUS_CONSTANT_ALPHA};function P(S,N,U,C,V,q,Z,st,Mt,St){if(S!==Ji){if(d===!1&&(lt(r.BLEND),d=!0),S===ol)V=V||N,q=q||U,Z=Z||C,N===f&&V===v||(r.blendEquationSeparate(Ft[N],Ft[V]),f=N,v=V),U===x&&C===g&&q===_&&Z===M||(r.blendFuncSeparate(Q[U],Q[C],Q[q],Q[Z]),x=U,g=C,_=q,M=Z),st.equals(T)!==!1&&Mt===y||(r.blendColor(st.r,st.g,st.b,Mt),T.copy(st),y=Mt),m=S,E=!1;else if(S!==m||St!==E){if(f===is&&v===is||(r.blendEquation(r.FUNC_ADD),f=is,v=is),St)switch(S){case ua:r.blendFuncSeparate(r.ONE,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case da:r.blendFunc(r.ONE,r.ONE);break;case Ah:r.blendFuncSeparate(r.ZERO,r.ONE_MINUS_SRC_COLOR,r.ZERO,r.ONE);break;case Eh:r.blendFuncSeparate(r.DST_COLOR,r.ONE_MINUS_SRC_ALPHA,r.ZERO,r.ONE);break;default:Et("WebGLState: Invalid blending: ",S)}else switch(S){case ua:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case da:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE,r.ONE,r.ONE);break;case Ah:Et("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case Eh:Et("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Et("WebGLState: Invalid blending: ",S)}x=null,g=null,_=null,M=null,T.set(0,0,0),y=0,m=S,E=St}}else d===!0&&(gt(r.BLEND),d=!1)}function w(S){D!==S&&(S?r.frontFace(r.CW):r.frontFace(r.CCW),D=S)}function R(S){S!==Fp?(lt(r.CULL_FACE),S!==L&&(S===wh?r.cullFace(r.BACK):S===Op?r.cullFace(r.FRONT):r.cullFace(r.FRONT_AND_BACK))):gt(r.CULL_FACE),L=S}function F(S,N,U){S?(lt(r.POLYGON_OFFSET_FILL),B===N&&O===U||(B=N,O=U,i.getReversed()&&(N=-N),r.polygonOffset(N,U))):gt(r.POLYGON_OFFSET_FILL)}return{buffers:{color:e,depth:i,stencil:n},enable:lt,disable:gt,bindFramebuffer:function(S,N){return c[S]!==N&&(r.bindFramebuffer(S,N),c[S]=N,S===r.DRAW_FRAMEBUFFER&&(c[r.FRAMEBUFFER]=N),S===r.FRAMEBUFFER&&(c[r.DRAW_FRAMEBUFFER]=N),!0)},drawBuffers:function(S,N){let U=u,C=!1;if(S){U=h.get(N),U===void 0&&(U=[],h.set(N,U));let V=S.textures;if(U.length!==V.length||U[0]!==r.COLOR_ATTACHMENT0){for(let q=0,Z=V.length;q<Z;q++)U[q]=r.COLOR_ATTACHMENT0+q;U.length=V.length,C=!0}}else U[0]!==r.BACK&&(U[0]=r.BACK,C=!0);C&&r.drawBuffers(U)},useProgram:function(S){return p!==S&&(r.useProgram(S),p=S,!0)},setBlending:P,setMaterial:function(S,N){S.side===ce?gt(r.CULL_FACE):lt(r.CULL_FACE);let U=S.side===ai;N&&(U=!U),w(U),S.blending===ua&&S.transparent===!1?P(Ji):P(S.blending,S.blendEquation,S.blendSrc,S.blendDst,S.blendEquationAlpha,S.blendSrcAlpha,S.blendDstAlpha,S.blendColor,S.blendAlpha,S.premultipliedAlpha),i.setFunc(S.depthFunc),i.setTest(S.depthTest),i.setMask(S.depthWrite),e.setMask(S.colorWrite);let C=S.stencilWrite;n.setTest(C),C&&(n.setMask(S.stencilWriteMask),n.setFunc(S.stencilFunc,S.stencilRef,S.stencilFuncMask),n.setOp(S.stencilFail,S.stencilZFail,S.stencilZPass)),F(S.polygonOffset,S.polygonOffsetFactor,S.polygonOffsetUnits),S.alphaToCoverage===!0?lt(r.SAMPLE_ALPHA_TO_COVERAGE):gt(r.SAMPLE_ALPHA_TO_COVERAGE)},setFlipSided:w,setCullFace:R,setLineWidth:function(S){S!==I&&(H&&r.lineWidth(S),I=S)},setPolygonOffset:F,setScissorTest:function(S){S?lt(r.SCISSOR_TEST):gt(r.SCISSOR_TEST)},activeTexture:function(S){S===void 0&&(S=r.TEXTURE0+j-1),X!==S&&(r.activeTexture(S),X=S)},bindTexture:function(S,N,U){U===void 0&&(U=X===null?r.TEXTURE0+j-1:X);let C=$[U];C===void 0&&(C={type:void 0,texture:void 0},$[U]=C),C.type===S&&C.texture===N||(X!==U&&(r.activeTexture(U),X=U),r.bindTexture(S,N||ut[S]),C.type=S,C.texture=N)},unbindTexture:function(){let S=$[X];S!==void 0&&S.type!==void 0&&(r.bindTexture(S.type,null),S.type=void 0,S.texture=void 0)},compressedTexImage2D:function(){try{r.compressedTexImage2D(...arguments)}catch(S){Et("WebGLState:",S)}},compressedTexImage3D:function(){try{r.compressedTexImage3D(...arguments)}catch(S){Et("WebGLState:",S)}},texImage2D:function(){try{r.texImage2D(...arguments)}catch(S){Et("WebGLState:",S)}},texImage3D:function(){try{r.texImage3D(...arguments)}catch(S){Et("WebGLState:",S)}},pixelStorei:function(S,N){l[S]!==N&&(r.pixelStorei(S,N),l[S]=N)},getParameter:function(S){return l[S]!==void 0?l[S]:r.getParameter(S)},updateUBOMapping:function(S,N){let U=a.get(N);U===void 0&&(U=new WeakMap,a.set(N,U));let C=U.get(S);C===void 0&&(C=r.getUniformBlockIndex(N,S.name),U.set(S,C))},uniformBlockBinding:function(S,N){let U=a.get(N).get(S);s.get(N)!==U&&(r.uniformBlockBinding(N,U,S.__bindingPointIndex),s.set(N,U))},texStorage2D:function(){try{r.texStorage2D(...arguments)}catch(S){Et("WebGLState:",S)}},texStorage3D:function(){try{r.texStorage3D(...arguments)}catch(S){Et("WebGLState:",S)}},texSubImage2D:function(){try{r.texSubImage2D(...arguments)}catch(S){Et("WebGLState:",S)}},texSubImage3D:function(){try{r.texSubImage3D(...arguments)}catch(S){Et("WebGLState:",S)}},compressedTexSubImage2D:function(){try{r.compressedTexSubImage2D(...arguments)}catch(S){Et("WebGLState:",S)}},compressedTexSubImage3D:function(){try{r.compressedTexSubImage3D(...arguments)}catch(S){Et("WebGLState:",S)}},scissor:function(S){vt.equals(S)===!1&&(r.scissor(S.x,S.y,S.z,S.w),vt.copy(S))},viewport:function(S){yt.equals(S)===!1&&(r.viewport(S.x,S.y,S.z,S.w),yt.copy(S))},reset:function(){r.disable(r.BLEND),r.disable(r.CULL_FACE),r.disable(r.DEPTH_TEST),r.disable(r.POLYGON_OFFSET_FILL),r.disable(r.SCISSOR_TEST),r.disable(r.STENCIL_TEST),r.disable(r.SAMPLE_ALPHA_TO_COVERAGE),r.blendEquation(r.FUNC_ADD),r.blendFunc(r.ONE,r.ZERO),r.blendFuncSeparate(r.ONE,r.ZERO,r.ONE,r.ZERO),r.blendColor(0,0,0,0),r.colorMask(!0,!0,!0,!0),r.clearColor(0,0,0,0),r.depthMask(!0),r.depthFunc(r.LESS),i.setReversed(!1),r.clearDepth(1),r.stencilMask(4294967295),r.stencilFunc(r.ALWAYS,0,4294967295),r.stencilOp(r.KEEP,r.KEEP,r.KEEP),r.clearStencil(0),r.cullFace(r.BACK),r.frontFace(r.CCW),r.polygonOffset(0,0),r.activeTexture(r.TEXTURE0),r.bindFramebuffer(r.FRAMEBUFFER,null),r.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),r.bindFramebuffer(r.READ_FRAMEBUFFER,null),r.useProgram(null),r.lineWidth(1),r.scissor(0,0,r.canvas.width,r.canvas.height),r.viewport(0,0,r.canvas.width,r.canvas.height),r.pixelStorei(r.PACK_ALIGNMENT,4),r.pixelStorei(r.UNPACK_ALIGNMENT,4),r.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,!1),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),r.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,r.BROWSER_DEFAULT_WEBGL),r.pixelStorei(r.PACK_ROW_LENGTH,0),r.pixelStorei(r.PACK_SKIP_PIXELS,0),r.pixelStorei(r.PACK_SKIP_ROWS,0),r.pixelStorei(r.UNPACK_ROW_LENGTH,0),r.pixelStorei(r.UNPACK_IMAGE_HEIGHT,0),r.pixelStorei(r.UNPACK_SKIP_PIXELS,0),r.pixelStorei(r.UNPACK_SKIP_ROWS,0),r.pixelStorei(r.UNPACK_SKIP_IMAGES,0),o={},l={},X=null,$={},c={},h=new WeakMap,u=[],p=null,d=!1,m=null,f=null,x=null,g=null,v=null,_=null,M=null,T=new Ot(0,0,0),y=0,E=!1,D=null,L=null,I=null,B=null,O=null,vt.set(0,0,r.canvas.width,r.canvas.height),yt.set(0,0,r.canvas.width,r.canvas.height),e.reset(),i.reset(),n.reset()}}}function X1(r,t,e,i,n,s,a){let o=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator<"u"&&/OculusBrowser/g.test(navigator.userAgent),c=new nt,h=new WeakMap,u=new Set,p,d=new WeakMap,m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function f(P,w){return m?new OffscreenCanvas(P,w):Os("canvas")}function x(P,w,R){let F=1,S=Q(P);if((S.width>R||S.height>R)&&(F=R/Math.max(S.width,S.height)),F<1){if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let N=Math.floor(F*S.width),U=Math.floor(F*S.height);p===void 0&&(p=f(N,U));let C=w?f(N,U):p;return C.width=N,C.height=U,C.getContext("2d").drawImage(P,0,0,N,U),At("WebGLRenderer: Texture has been resized from ("+S.width+"x"+S.height+") to ("+N+"x"+U+")."),C}return"data"in P&&At("WebGLRenderer: Image in DataTexture is too big ("+S.width+"x"+S.height+")."),P}return P}function g(P){return P.generateMipmaps}function v(P){r.generateMipmap(P)}function _(P){return P.isWebGLCubeRenderTarget?r.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?r.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?r.TEXTURE_2D_ARRAY:r.TEXTURE_2D}function M(P,w,R,F,S,N=!1){if(P!==null){if(r[P]!==void 0)return r[P];At("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let U;F&&(U=t.get("EXT_texture_norm16"),U||At("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let C=w;if(w===r.RED&&(R===r.FLOAT&&(C=r.R32F),R===r.HALF_FLOAT&&(C=r.R16F),R===r.UNSIGNED_BYTE&&(C=r.R8),R===r.UNSIGNED_SHORT&&U&&(C=U.R16_EXT),R===r.SHORT&&U&&(C=U.R16_SNORM_EXT)),w===r.RED_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.R8UI),R===r.UNSIGNED_SHORT&&(C=r.R16UI),R===r.UNSIGNED_INT&&(C=r.R32UI),R===r.BYTE&&(C=r.R8I),R===r.SHORT&&(C=r.R16I),R===r.INT&&(C=r.R32I)),w===r.RG&&(R===r.FLOAT&&(C=r.RG32F),R===r.HALF_FLOAT&&(C=r.RG16F),R===r.UNSIGNED_BYTE&&(C=r.RG8),R===r.UNSIGNED_SHORT&&U&&(C=U.RG16_EXT),R===r.SHORT&&U&&(C=U.RG16_SNORM_EXT)),w===r.RG_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.RG8UI),R===r.UNSIGNED_SHORT&&(C=r.RG16UI),R===r.UNSIGNED_INT&&(C=r.RG32UI),R===r.BYTE&&(C=r.RG8I),R===r.SHORT&&(C=r.RG16I),R===r.INT&&(C=r.RG32I)),w===r.RGB_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.RGB8UI),R===r.UNSIGNED_SHORT&&(C=r.RGB16UI),R===r.UNSIGNED_INT&&(C=r.RGB32UI),R===r.BYTE&&(C=r.RGB8I),R===r.SHORT&&(C=r.RGB16I),R===r.INT&&(C=r.RGB32I)),w===r.RGBA_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.RGBA8UI),R===r.UNSIGNED_SHORT&&(C=r.RGBA16UI),R===r.UNSIGNED_INT&&(C=r.RGBA32UI),R===r.BYTE&&(C=r.RGBA8I),R===r.SHORT&&(C=r.RGBA16I),R===r.INT&&(C=r.RGBA32I)),w===r.RGB&&(R===r.UNSIGNED_SHORT&&U&&(C=U.RGB16_EXT),R===r.SHORT&&U&&(C=U.RGB16_SNORM_EXT),R===r.UNSIGNED_INT_5_9_9_9_REV&&(C=r.RGB9_E5),R===r.UNSIGNED_INT_10F_11F_11F_REV&&(C=r.R11F_G11F_B10F)),w===r.RGBA){let V=N?Fs:qt.getTransfer(S);R===r.FLOAT&&(C=r.RGBA32F),R===r.HALF_FLOAT&&(C=r.RGBA16F),R===r.UNSIGNED_BYTE&&(C=V===te?r.SRGB8_ALPHA8:r.RGBA8),R===r.UNSIGNED_SHORT&&U&&(C=U.RGBA16_EXT),R===r.SHORT&&U&&(C=U.RGBA16_SNORM_EXT),R===r.UNSIGNED_SHORT_4_4_4_4&&(C=r.RGBA4),R===r.UNSIGNED_SHORT_5_5_5_1&&(C=r.RGB5_A1)}return C!==r.R16F&&C!==r.R32F&&C!==r.RG16F&&C!==r.RG32F&&C!==r.RGBA16F&&C!==r.RGBA32F||t.get("EXT_color_buffer_float"),C}function T(P,w){let R;return P?w===null||w===xn||w===ss?R=r.DEPTH24_STENCIL8:w===Si?R=r.DEPTH32F_STENCIL8:w===rs&&(R=r.DEPTH24_STENCIL8,At("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):w===null||w===xn||w===ss?R=r.DEPTH_COMPONENT24:w===Si?R=r.DEPTH_COMPONENT32F:w===rs&&(R=r.DEPTH_COMPONENT16),R}function y(P,w){return g(P)===!0||P.isFramebufferTexture&&P.minFilter!==_i&&P.minFilter!==Ne?Math.log2(Math.max(w.width,w.height))+1:P.mipmaps!==void 0&&P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?w.mipmaps.length:1}function E(P){let w=P.target;w.removeEventListener("dispose",E),(function(R){let F=i.get(R);if(F.__webglInit===void 0)return;let S=R.source,N=d.get(S);if(N){let U=N[F.__cacheKey];U.usedTimes--,U.usedTimes===0&&L(R),Object.keys(N).length===0&&d.delete(S)}i.remove(R)})(w),w.isVideoTexture&&h.delete(w),w.isHTMLTexture&&u.delete(w)}function D(P){let w=P.target;w.removeEventListener("dispose",D),(function(R){let F=i.get(R);if(R.depthTexture&&(R.depthTexture.dispose(),i.remove(R.depthTexture)),R.isWebGLCubeRenderTarget)for(let N=0;N<6;N++){if(Array.isArray(F.__webglFramebuffer[N]))for(let U=0;U<F.__webglFramebuffer[N].length;U++)r.deleteFramebuffer(F.__webglFramebuffer[N][U]);else r.deleteFramebuffer(F.__webglFramebuffer[N]);F.__webglDepthbuffer&&r.deleteRenderbuffer(F.__webglDepthbuffer[N])}else{if(Array.isArray(F.__webglFramebuffer))for(let N=0;N<F.__webglFramebuffer.length;N++)r.deleteFramebuffer(F.__webglFramebuffer[N]);else r.deleteFramebuffer(F.__webglFramebuffer);if(F.__webglDepthbuffer&&r.deleteRenderbuffer(F.__webglDepthbuffer),F.__webglMultisampledFramebuffer&&r.deleteFramebuffer(F.__webglMultisampledFramebuffer),F.__webglColorRenderbuffer)for(let N=0;N<F.__webglColorRenderbuffer.length;N++)F.__webglColorRenderbuffer[N]&&r.deleteRenderbuffer(F.__webglColorRenderbuffer[N]);F.__webglDepthRenderbuffer&&r.deleteRenderbuffer(F.__webglDepthRenderbuffer)}let S=R.textures;for(let N=0,U=S.length;N<U;N++){let C=i.get(S[N]);C.__webglTexture&&(r.deleteTexture(C.__webglTexture),a.memory.textures--),i.remove(S[N])}i.remove(R)})(w)}function L(P){let w=i.get(P);r.deleteTexture(w.__webglTexture);let R=P.source;delete d.get(R)[w.__cacheKey],a.memory.textures--}let I=0;function B(P,w){let R=i.get(P);if(P.isVideoTexture&&(function(F){let S=a.render.frame;h.get(F)!==S&&(h.set(F,S),F.update())})(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&R.__version!==P.version){let F=P.image;if(F===null)At("WebGLRenderer: Texture marked for update but no image data found.");else{if(F.complete!==!1)return void $(R,P,w);At("WebGLRenderer: Texture marked for update but image is incomplete")}}else P.isExternalTexture&&(R.__webglTexture=P.sourceTexture?P.sourceTexture:null);e.bindTexture(r.TEXTURE_2D,R.__webglTexture,r.TEXTURE0+w)}let O={[Xr]:r.REPEAT,[Nn]:r.CLAMP_TO_EDGE,[Fn]:r.MIRRORED_REPEAT},j={[_i]:r.NEAREST,[af]:r.NEAREST_MIPMAP_NEAREST,[fa]:r.NEAREST_MIPMAP_LINEAR,[Ne]:r.LINEAR,[pl]:r.LINEAR_MIPMAP_NEAREST,[hr]:r.LINEAR_MIPMAP_LINEAR},H={[hf]:r.NEVER,[mf]:r.ALWAYS,[uf]:r.LESS,[wl]:r.LEQUAL,[df]:r.EQUAL,[Al]:r.GEQUAL,[pf]:r.GREATER,[ff]:r.NOTEQUAL};function z(P,w){if(w.type!==Si||t.has("OES_texture_float_linear")!==!1||w.magFilter!==Ne&&w.magFilter!==pl&&w.magFilter!==fa&&w.magFilter!==hr&&w.minFilter!==Ne&&w.minFilter!==pl&&w.minFilter!==fa&&w.minFilter!==hr||At("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),r.texParameteri(P,r.TEXTURE_WRAP_S,O[w.wrapS]),r.texParameteri(P,r.TEXTURE_WRAP_T,O[w.wrapT]),P!==r.TEXTURE_3D&&P!==r.TEXTURE_2D_ARRAY||r.texParameteri(P,r.TEXTURE_WRAP_R,O[w.wrapR]),r.texParameteri(P,r.TEXTURE_MAG_FILTER,j[w.magFilter]),r.texParameteri(P,r.TEXTURE_MIN_FILTER,j[w.minFilter]),w.compareFunction&&(r.texParameteri(P,r.TEXTURE_COMPARE_MODE,r.COMPARE_REF_TO_TEXTURE),r.texParameteri(P,r.TEXTURE_COMPARE_FUNC,H[w.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(w.magFilter===_i||w.minFilter!==fa&&w.minFilter!==hr||w.type===Si&&t.has("OES_texture_float_linear")===!1)return;if(w.anisotropy>1||i.get(w).__currentAnisotropy){let R=t.get("EXT_texture_filter_anisotropic");r.texParameterf(P,R.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(w.anisotropy,n.getMaxAnisotropy())),i.get(w).__currentAnisotropy=w.anisotropy}}}function W(P,w){let R=!1;P.__webglInit===void 0&&(P.__webglInit=!0,w.addEventListener("dispose",E));let F=w.source,S=d.get(F);S===void 0&&(S={},d.set(F,S));let N=(function(U){let C=[];return C.push(U.wrapS),C.push(U.wrapT),C.push(U.wrapR||0),C.push(U.magFilter),C.push(U.minFilter),C.push(U.anisotropy),C.push(U.internalFormat),C.push(U.format),C.push(U.type),C.push(U.generateMipmaps),C.push(U.premultiplyAlpha),C.push(U.flipY),C.push(U.unpackAlignment),C.push(U.colorSpace),C.join()})(w);if(N!==P.__cacheKey){S[N]===void 0&&(S[N]={texture:r.createTexture(),usedTimes:0},a.memory.textures++,R=!0),S[N].usedTimes++;let U=S[P.__cacheKey];U!==void 0&&(S[P.__cacheKey].usedTimes--,U.usedTimes===0&&L(w)),P.__cacheKey=N,P.__webglTexture=S[N].texture}return R}function X(P,w,R){return Math.floor(Math.floor(P/R)/w)}function $(P,w,R){let F=r.TEXTURE_2D;(w.isDataArrayTexture||w.isCompressedArrayTexture)&&(F=r.TEXTURE_2D_ARRAY),w.isData3DTexture&&(F=r.TEXTURE_3D);let S=W(P,w),N=w.source;e.bindTexture(F,P.__webglTexture,r.TEXTURE0+R);let U=i.get(N);if(N.version!==U.__version||S===!0){if(e.activeTexture(r.TEXTURE0+R),!(typeof ImageBitmap<"u"&&w.image instanceof ImageBitmap)){let at=qt.getPrimaries(qt.workingColorSpace),rt=w.colorSpace===pr?null:qt.getPrimaries(w.colorSpace),mt=w.colorSpace===pr||at===rt?r.NONE:r.BROWSER_DEFAULT_WEBGL;e.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,w.flipY),e.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),e.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,mt)}e.pixelStorei(r.UNPACK_ALIGNMENT,w.unpackAlignment);let C=x(w.image,!1,n.maxTextureSize);C=Ft(w,C);let V=s.convert(w.format,w.colorSpace),q=s.convert(w.type),Z,st=M(w.internalFormat,V,q,w.normalized,w.colorSpace,w.isVideoTexture);z(F,w);let Mt=w.mipmaps,St=w.isVideoTexture!==!0,dt=U.__version===void 0||S===!0,Rt=N.dataReady,et=y(w,C);if(w.isDepthTexture)st=T(w.format===ur,w.type),dt&&(St?e.texStorage2D(r.TEXTURE_2D,1,st,C.width,C.height):e.texImage2D(r.TEXTURE_2D,0,st,C.width,C.height,0,V,q,null));else if(w.isDataTexture)if(Mt.length>0){St&&dt&&e.texStorage2D(r.TEXTURE_2D,et,st,Mt[0].width,Mt[0].height);for(let at=0,rt=Mt.length;at<rt;at++)Z=Mt[at],St?Rt&&e.texSubImage2D(r.TEXTURE_2D,at,0,0,Z.width,Z.height,V,q,Z.data):e.texImage2D(r.TEXTURE_2D,at,st,Z.width,Z.height,0,V,q,Z.data);w.generateMipmaps=!1}else St?(dt&&e.texStorage2D(r.TEXTURE_2D,et,st,C.width,C.height),Rt&&(function(at,rt,mt,oe){let Qt=at.updateRanges;if(Qt.length===0)e.texSubImage2D(r.TEXTURE_2D,0,0,0,rt.width,rt.height,mt,oe,rt.data);else{Qt.sort((zt,ze)=>zt.start-ze.start);let _e=0;for(let zt=1;zt<Qt.length;zt++){let ze=Qt[_e],le=Qt[zt],Ee=ze.start+ze.count,xe=X(le.start,rt.width,4),gi=X(ze.start,rt.width,4);le.start<=Ee+1&&xe===gi&&X(le.start+le.count-1,rt.width,4)===xe?ze.count=Math.max(ze.count,le.start+le.count-ze.start):(++_e,Qt[_e]=le)}Qt.length=_e+1;let $e=e.getParameter(r.UNPACK_ROW_LENGTH),Tt=e.getParameter(r.UNPACK_SKIP_PIXELS),ee=e.getParameter(r.UNPACK_SKIP_ROWS);e.pixelStorei(r.UNPACK_ROW_LENGTH,rt.width);for(let zt=0,ze=Qt.length;zt<ze;zt++){let le=Qt[zt],Ee=Math.floor(le.start/4),xe=Math.ceil(le.count/4),gi=Ee%rt.width,wi=Math.floor(Ee/rt.width),qn=xe;e.pixelStorei(r.UNPACK_SKIP_PIXELS,gi),e.pixelStorei(r.UNPACK_SKIP_ROWS,wi),e.texSubImage2D(r.TEXTURE_2D,0,gi,wi,qn,1,mt,oe,rt.data)}at.clearUpdateRanges(),e.pixelStorei(r.UNPACK_ROW_LENGTH,$e),e.pixelStorei(r.UNPACK_SKIP_PIXELS,Tt),e.pixelStorei(r.UNPACK_SKIP_ROWS,ee)}})(w,C,V,q)):e.texImage2D(r.TEXTURE_2D,0,st,C.width,C.height,0,V,q,C.data);else if(w.isCompressedTexture)if(w.isCompressedArrayTexture){St&&dt&&e.texStorage3D(r.TEXTURE_2D_ARRAY,et,st,Mt[0].width,Mt[0].height,C.depth);for(let at=0,rt=Mt.length;at<rt;at++)if(Z=Mt[at],w.format!==Ni)if(V!==null)if(St){if(Rt)if(w.layerUpdates.size>0){let mt=Pu(Z.width,Z.height,w.format,w.type);for(let oe of w.layerUpdates){let Qt=Z.data.subarray(oe*mt/Z.data.BYTES_PER_ELEMENT,(oe+1)*mt/Z.data.BYTES_PER_ELEMENT);e.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,at,0,0,oe,Z.width,Z.height,1,V,Qt)}w.clearLayerUpdates()}else e.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,at,0,0,0,Z.width,Z.height,C.depth,V,Z.data)}else e.compressedTexImage3D(r.TEXTURE_2D_ARRAY,at,st,Z.width,Z.height,C.depth,0,Z.data,0,0);else At("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else St?Rt&&e.texSubImage3D(r.TEXTURE_2D_ARRAY,at,0,0,0,Z.width,Z.height,C.depth,V,q,Z.data):e.texImage3D(r.TEXTURE_2D_ARRAY,at,st,Z.width,Z.height,C.depth,0,V,q,Z.data)}else{St&&dt&&e.texStorage2D(r.TEXTURE_2D,et,st,Mt[0].width,Mt[0].height);for(let at=0,rt=Mt.length;at<rt;at++)Z=Mt[at],w.format!==Ni?V!==null?St?Rt&&e.compressedTexSubImage2D(r.TEXTURE_2D,at,0,0,Z.width,Z.height,V,Z.data):e.compressedTexImage2D(r.TEXTURE_2D,at,st,Z.width,Z.height,0,Z.data):At("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):St?Rt&&e.texSubImage2D(r.TEXTURE_2D,at,0,0,Z.width,Z.height,V,q,Z.data):e.texImage2D(r.TEXTURE_2D,at,st,Z.width,Z.height,0,V,q,Z.data)}else if(w.isDataArrayTexture)if(St){if(dt&&e.texStorage3D(r.TEXTURE_2D_ARRAY,et,st,C.width,C.height,C.depth),Rt)if(w.layerUpdates.size>0){let at=Pu(C.width,C.height,w.format,w.type);for(let rt of w.layerUpdates){let mt=C.data.subarray(rt*at/C.data.BYTES_PER_ELEMENT,(rt+1)*at/C.data.BYTES_PER_ELEMENT);e.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,rt,C.width,C.height,1,V,q,mt)}w.clearLayerUpdates()}else e.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,0,C.width,C.height,C.depth,V,q,C.data)}else e.texImage3D(r.TEXTURE_2D_ARRAY,0,st,C.width,C.height,C.depth,0,V,q,C.data);else if(w.isData3DTexture)St?(dt&&e.texStorage3D(r.TEXTURE_3D,et,st,C.width,C.height,C.depth),Rt&&e.texSubImage3D(r.TEXTURE_3D,0,0,0,0,C.width,C.height,C.depth,V,q,C.data)):e.texImage3D(r.TEXTURE_3D,0,st,C.width,C.height,C.depth,0,V,q,C.data);else if(w.isFramebufferTexture){if(dt)if(St)e.texStorage2D(r.TEXTURE_2D,et,st,C.width,C.height);else{let at=C.width,rt=C.height;for(let mt=0;mt<et;mt++)e.texImage2D(r.TEXTURE_2D,mt,st,at,rt,0,V,q,null),at>>=1,rt>>=1}}else if(w.isHTMLTexture){if("texElementImage2D"in r){let at=r.canvas;if(at.hasAttribute("layoutsubtree")||at.setAttribute("layoutsubtree","true"),C.parentNode!==at)return at.appendChild(C),u.add(w),at.onpaint=rt=>{let mt=rt.changedElements;for(let oe of u)mt.includes(oe.image)&&(oe.needsUpdate=!0)},void at.requestPaint();if(r.texElementImage2D.length===3)r.texElementImage2D(r.TEXTURE_2D,r.RGBA8,C);else{let mt=r.RGBA,oe=r.RGBA,Qt=r.UNSIGNED_BYTE;r.texElementImage2D(r.TEXTURE_2D,0,mt,oe,Qt,C)}r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.LINEAR),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.CLAMP_TO_EDGE),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.CLAMP_TO_EDGE)}}else if(Mt.length>0){if(St&&dt){let at=Q(Mt[0]);e.texStorage2D(r.TEXTURE_2D,et,st,at.width,at.height)}for(let at=0,rt=Mt.length;at<rt;at++)Z=Mt[at],St?Rt&&e.texSubImage2D(r.TEXTURE_2D,at,0,0,V,q,Z):e.texImage2D(r.TEXTURE_2D,at,st,V,q,Z);w.generateMipmaps=!1}else if(St){if(dt){let at=Q(C);e.texStorage2D(r.TEXTURE_2D,et,st,at.width,at.height)}Rt&&e.texSubImage2D(r.TEXTURE_2D,0,0,0,V,q,C)}else e.texImage2D(r.TEXTURE_2D,0,st,V,q,C);g(w)&&v(F),U.__version=N.version,w.onUpdate&&w.onUpdate(w)}P.__version=w.version}function ht(P,w,R,F,S,N){let U=s.convert(R.format,R.colorSpace),C=s.convert(R.type),V=M(R.internalFormat,U,C,R.normalized,R.colorSpace),q=i.get(w),Z=i.get(R);if(Z.__renderTarget=w,!q.__hasExternalTextures){let st=Math.max(1,w.width>>N),Mt=Math.max(1,w.height>>N);S===r.TEXTURE_3D||S===r.TEXTURE_2D_ARRAY?e.texImage3D(S,N,V,st,Mt,w.depth,0,U,C,null):e.texImage2D(S,N,V,st,Mt,0,U,C,null)}e.bindFramebuffer(r.FRAMEBUFFER,P),gt(w)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,F,S,Z.__webglTexture,0,lt(w)):(S===r.TEXTURE_2D||S>=r.TEXTURE_CUBE_MAP_POSITIVE_X&&S<=r.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&r.framebufferTexture2D(r.FRAMEBUFFER,F,S,Z.__webglTexture,N),e.bindFramebuffer(r.FRAMEBUFFER,null)}function wt(P,w,R){if(r.bindRenderbuffer(r.RENDERBUFFER,P),w.depthBuffer){let F=w.depthTexture,S=F&&F.isDepthTexture?F.type:null,N=T(w.stencilBuffer,S),U=w.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;gt(w)?o.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,lt(w),N,w.width,w.height):R?r.renderbufferStorageMultisample(r.RENDERBUFFER,lt(w),N,w.width,w.height):r.renderbufferStorage(r.RENDERBUFFER,N,w.width,w.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,U,r.RENDERBUFFER,P)}else{let F=w.textures;for(let S=0;S<F.length;S++){let N=F[S],U=s.convert(N.format,N.colorSpace),C=s.convert(N.type),V=M(N.internalFormat,U,C,N.normalized,N.colorSpace);gt(w)?o.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,lt(w),V,w.width,w.height):R?r.renderbufferStorageMultisample(r.RENDERBUFFER,lt(w),V,w.width,w.height):r.renderbufferStorage(r.RENDERBUFFER,V,w.width,w.height)}}r.bindRenderbuffer(r.RENDERBUFFER,null)}function vt(P,w,R){let F=w.isWebGLCubeRenderTarget===!0;if(e.bindFramebuffer(r.FRAMEBUFFER,P),!w.depthTexture||!w.depthTexture.isDepthTexture)throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let S=i.get(w.depthTexture);if(S.__renderTarget=w,S.__webglTexture&&w.depthTexture.image.width===w.width&&w.depthTexture.image.height===w.height||(w.depthTexture.image.width=w.width,w.depthTexture.image.height=w.height,w.depthTexture.needsUpdate=!0),F){if(S.__webglInit===void 0&&(S.__webglInit=!0,w.depthTexture.addEventListener("dispose",E)),S.__webglTexture===void 0){S.__webglTexture=r.createTexture(),e.bindTexture(r.TEXTURE_CUBE_MAP,S.__webglTexture),z(r.TEXTURE_CUBE_MAP,w.depthTexture);let q=s.convert(w.depthTexture.format),Z=s.convert(w.depthTexture.type),st;w.depthTexture.format===kn?st=r.DEPTH_COMPONENT24:w.depthTexture.format===ur&&(st=r.DEPTH24_STENCIL8);for(let Mt=0;Mt<6;Mt++)r.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Mt,0,st,w.width,w.height,0,q,Z,null)}}else B(w.depthTexture,0);let N=S.__webglTexture,U=lt(w),C=F?r.TEXTURE_CUBE_MAP_POSITIVE_X+R:r.TEXTURE_2D,V=w.depthTexture.format===ur?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;if(w.depthTexture.format===kn)gt(w)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,V,C,N,0,U):r.framebufferTexture2D(r.FRAMEBUFFER,V,C,N,0);else{if(w.depthTexture.format!==ur)throw new Error("THREE.WebGLTextures: Unknown depthTexture format.");gt(w)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,V,C,N,0,U):r.framebufferTexture2D(r.FRAMEBUFFER,V,C,N,0)}}function yt(P){let w=i.get(P),R=P.isWebGLCubeRenderTarget===!0;if(w.__boundDepthTexture!==P.depthTexture){let F=P.depthTexture;if(w.__depthDisposeCallback&&w.__depthDisposeCallback(),F){let S=()=>{delete w.__boundDepthTexture,delete w.__depthDisposeCallback,F.removeEventListener("dispose",S)};F.addEventListener("dispose",S),w.__depthDisposeCallback=S}w.__boundDepthTexture=F}if(P.depthTexture&&!w.__autoAllocateDepthBuffer)if(R)for(let F=0;F<6;F++)vt(w.__webglFramebuffer[F],P,F);else{let F=P.texture.mipmaps;F&&F.length>0?vt(w.__webglFramebuffer[0],P,0):vt(w.__webglFramebuffer,P,0)}else if(R){w.__webglDepthbuffer=[];for(let F=0;F<6;F++)if(e.bindFramebuffer(r.FRAMEBUFFER,w.__webglFramebuffer[F]),w.__webglDepthbuffer[F]===void 0)w.__webglDepthbuffer[F]=r.createRenderbuffer(),wt(w.__webglDepthbuffer[F],P,!1);else{let S=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,N=w.__webglDepthbuffer[F];r.bindRenderbuffer(r.RENDERBUFFER,N),r.framebufferRenderbuffer(r.FRAMEBUFFER,S,r.RENDERBUFFER,N)}}else{let F=P.texture.mipmaps;if(F&&F.length>0?e.bindFramebuffer(r.FRAMEBUFFER,w.__webglFramebuffer[0]):e.bindFramebuffer(r.FRAMEBUFFER,w.__webglFramebuffer),w.__webglDepthbuffer===void 0)w.__webglDepthbuffer=r.createRenderbuffer(),wt(w.__webglDepthbuffer,P,!1);else{let S=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,N=w.__webglDepthbuffer;r.bindRenderbuffer(r.RENDERBUFFER,N),r.framebufferRenderbuffer(r.FRAMEBUFFER,S,r.RENDERBUFFER,N)}}e.bindFramebuffer(r.FRAMEBUFFER,null)}let it=[],ut=[];function lt(P){return Math.min(n.maxSamples,P.samples)}function gt(P){let w=i.get(P);return P.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&w.__useRenderToTexture!==!1}function Ft(P,w){let R=P.colorSpace,F=P.format,S=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||R!==Ns&&R!==pr&&(qt.getTransfer(R)===te?F===Ni&&S===mi||At("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Et("WebGLTextures: Unsupported texture color space:",R)),w}function Q(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=function(){let P=I;return P>=n.maxTextures&&At("WebGLTextures: Trying to use "+P+" texture units while this GPU supports only "+n.maxTextures),I+=1,P},this.resetTextureUnits=function(){I=0},this.getTextureUnits=function(){return I},this.setTextureUnits=function(P){I=P},this.setTexture2D=B,this.setTexture2DArray=function(P,w){let R=i.get(P);P.isRenderTargetTexture===!1&&P.version>0&&R.__version!==P.version?$(R,P,w):(P.isExternalTexture&&(R.__webglTexture=P.sourceTexture?P.sourceTexture:null),e.bindTexture(r.TEXTURE_2D_ARRAY,R.__webglTexture,r.TEXTURE0+w))},this.setTexture3D=function(P,w){let R=i.get(P);P.isRenderTargetTexture===!1&&P.version>0&&R.__version!==P.version?$(R,P,w):e.bindTexture(r.TEXTURE_3D,R.__webglTexture,r.TEXTURE0+w)},this.setTextureCube=function(P,w){let R=i.get(P);P.isCubeDepthTexture!==!0&&P.version>0&&R.__version!==P.version?(function(F,S,N){if(S.image.length!==6)return;let U=W(F,S),C=S.source;e.bindTexture(r.TEXTURE_CUBE_MAP,F.__webglTexture,r.TEXTURE0+N);let V=i.get(C);if(C.version!==V.__version||U===!0){e.activeTexture(r.TEXTURE0+N);let q=qt.getPrimaries(qt.workingColorSpace),Z=S.colorSpace===pr?null:qt.getPrimaries(S.colorSpace),st=S.colorSpace===pr||q===Z?r.NONE:r.BROWSER_DEFAULT_WEBGL;e.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,S.flipY),e.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,S.premultiplyAlpha),e.pixelStorei(r.UNPACK_ALIGNMENT,S.unpackAlignment),e.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,st);let Mt=S.isCompressedTexture||S.image[0].isCompressedTexture,St=S.image[0]&&S.image[0].isDataTexture,dt=[];for(let Tt=0;Tt<6;Tt++)dt[Tt]=Mt||St?St?S.image[Tt].image:S.image[Tt]:x(S.image[Tt],!0,n.maxCubemapSize),dt[Tt]=Ft(S,dt[Tt]);let Rt=dt[0],et=s.convert(S.format,S.colorSpace),at=s.convert(S.type),rt=M(S.internalFormat,et,at,S.normalized,S.colorSpace),mt=S.isVideoTexture!==!0,oe=V.__version===void 0||U===!0,Qt=C.dataReady,_e,$e=y(S,Rt);if(z(r.TEXTURE_CUBE_MAP,S),Mt){mt&&oe&&e.texStorage2D(r.TEXTURE_CUBE_MAP,$e,rt,Rt.width,Rt.height);for(let Tt=0;Tt<6;Tt++){_e=dt[Tt].mipmaps;for(let ee=0;ee<_e.length;ee++){let zt=_e[ee];S.format!==Ni?et!==null?mt?Qt&&e.compressedTexSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee,0,0,zt.width,zt.height,et,zt.data):e.compressedTexImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee,rt,zt.width,zt.height,0,zt.data):At("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):mt?Qt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee,0,0,zt.width,zt.height,et,at,zt.data):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee,rt,zt.width,zt.height,0,et,at,zt.data)}}}else{if(_e=S.mipmaps,mt&&oe){_e.length>0&&$e++;let Tt=Q(dt[0]);e.texStorage2D(r.TEXTURE_CUBE_MAP,$e,rt,Tt.width,Tt.height)}for(let Tt=0;Tt<6;Tt++)if(St){mt?Qt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,0,0,0,dt[Tt].width,dt[Tt].height,et,at,dt[Tt].data):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,0,rt,dt[Tt].width,dt[Tt].height,0,et,at,dt[Tt].data);for(let ee=0;ee<_e.length;ee++){let zt=_e[ee].image[Tt].image;mt?Qt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee+1,0,0,zt.width,zt.height,et,at,zt.data):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee+1,rt,zt.width,zt.height,0,et,at,zt.data)}}else{mt?Qt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,0,0,0,et,at,dt[Tt]):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,0,rt,et,at,dt[Tt]);for(let ee=0;ee<_e.length;ee++){let zt=_e[ee];mt?Qt&&e.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee+1,0,0,et,at,zt.image[Tt]):e.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Tt,ee+1,rt,et,at,zt.image[Tt])}}}g(S)&&v(r.TEXTURE_CUBE_MAP),V.__version=C.version,S.onUpdate&&S.onUpdate(S)}F.__version=S.version})(R,P,w):e.bindTexture(r.TEXTURE_CUBE_MAP,R.__webglTexture,r.TEXTURE0+w)},this.rebindTextures=function(P,w,R){let F=i.get(P);w!==void 0&&ht(F.__webglFramebuffer,P,P.texture,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,0),R!==void 0&&yt(P)},this.setupRenderTarget=function(P){let w=P.texture,R=i.get(P),F=i.get(w);P.addEventListener("dispose",D);let S=P.textures,N=P.isWebGLCubeRenderTarget===!0,U=S.length>1;if(U||(F.__webglTexture===void 0&&(F.__webglTexture=r.createTexture()),F.__version=w.version,a.memory.textures++),N){R.__webglFramebuffer=[];for(let C=0;C<6;C++)if(w.mipmaps&&w.mipmaps.length>0){R.__webglFramebuffer[C]=[];for(let V=0;V<w.mipmaps.length;V++)R.__webglFramebuffer[C][V]=r.createFramebuffer()}else R.__webglFramebuffer[C]=r.createFramebuffer()}else{if(w.mipmaps&&w.mipmaps.length>0){R.__webglFramebuffer=[];for(let C=0;C<w.mipmaps.length;C++)R.__webglFramebuffer[C]=r.createFramebuffer()}else R.__webglFramebuffer=r.createFramebuffer();if(U)for(let C=0,V=S.length;C<V;C++){let q=i.get(S[C]);q.__webglTexture===void 0&&(q.__webglTexture=r.createTexture(),a.memory.textures++)}if(P.samples>0&&gt(P)===!1){R.__webglMultisampledFramebuffer=r.createFramebuffer(),R.__webglColorRenderbuffer=[],e.bindFramebuffer(r.FRAMEBUFFER,R.__webglMultisampledFramebuffer);for(let C=0;C<S.length;C++){let V=S[C];R.__webglColorRenderbuffer[C]=r.createRenderbuffer(),r.bindRenderbuffer(r.RENDERBUFFER,R.__webglColorRenderbuffer[C]);let q=s.convert(V.format,V.colorSpace),Z=s.convert(V.type),st=M(V.internalFormat,q,Z,V.normalized,V.colorSpace,P.isXRRenderTarget===!0),Mt=lt(P);r.renderbufferStorageMultisample(r.RENDERBUFFER,Mt,st,P.width,P.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+C,r.RENDERBUFFER,R.__webglColorRenderbuffer[C])}r.bindRenderbuffer(r.RENDERBUFFER,null),P.depthBuffer&&(R.__webglDepthRenderbuffer=r.createRenderbuffer(),wt(R.__webglDepthRenderbuffer,P,!0)),e.bindFramebuffer(r.FRAMEBUFFER,null)}}if(N){e.bindTexture(r.TEXTURE_CUBE_MAP,F.__webglTexture),z(r.TEXTURE_CUBE_MAP,w);for(let C=0;C<6;C++)if(w.mipmaps&&w.mipmaps.length>0)for(let V=0;V<w.mipmaps.length;V++)ht(R.__webglFramebuffer[C][V],P,w,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+C,V);else ht(R.__webglFramebuffer[C],P,w,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+C,0);g(w)&&v(r.TEXTURE_CUBE_MAP),e.unbindTexture()}else if(U){for(let C=0,V=S.length;C<V;C++){let q=S[C],Z=i.get(q),st=r.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(st=P.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),e.bindTexture(st,Z.__webglTexture),z(st,q),ht(R.__webglFramebuffer,P,q,r.COLOR_ATTACHMENT0+C,st,0),g(q)&&v(st)}e.unbindTexture()}else{let C=r.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(C=P.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),e.bindTexture(C,F.__webglTexture),z(C,w),w.mipmaps&&w.mipmaps.length>0)for(let V=0;V<w.mipmaps.length;V++)ht(R.__webglFramebuffer[V],P,w,r.COLOR_ATTACHMENT0,C,V);else ht(R.__webglFramebuffer,P,w,r.COLOR_ATTACHMENT0,C,0);g(w)&&v(C),e.unbindTexture()}P.depthBuffer&&yt(P)},this.updateRenderTargetMipmap=function(P){let w=P.textures;for(let R=0,F=w.length;R<F;R++){let S=w[R];if(g(S)){let N=_(P),U=i.get(S).__webglTexture;e.bindTexture(N,U),v(N),e.unbindTexture()}}},this.updateMultisampleRenderTarget=function(P){if(P.samples>0){if(gt(P)===!1){let w=P.textures,R=P.width,F=P.height,S=r.COLOR_BUFFER_BIT,N=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,U=i.get(P),C=w.length>1;if(C)for(let q=0;q<w.length;q++)e.bindFramebuffer(r.FRAMEBUFFER,U.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.RENDERBUFFER,null),e.bindFramebuffer(r.FRAMEBUFFER,U.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.TEXTURE_2D,null,0);e.bindFramebuffer(r.READ_FRAMEBUFFER,U.__webglMultisampledFramebuffer);let V=P.texture.mipmaps;V&&V.length>0?e.bindFramebuffer(r.DRAW_FRAMEBUFFER,U.__webglFramebuffer[0]):e.bindFramebuffer(r.DRAW_FRAMEBUFFER,U.__webglFramebuffer);for(let q=0;q<w.length;q++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(S|=r.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(S|=r.STENCIL_BUFFER_BIT)),C){r.framebufferRenderbuffer(r.READ_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.RENDERBUFFER,U.__webglColorRenderbuffer[q]);let Z=i.get(w[q]).__webglTexture;r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,Z,0)}r.blitFramebuffer(0,0,R,F,0,0,R,F,S,r.NEAREST),l===!0&&(it.length=0,ut.length=0,it.push(r.COLOR_ATTACHMENT0+q),P.depthBuffer&&P.resolveDepthBuffer===!1&&(it.push(N),ut.push(N),r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,ut)),r.invalidateFramebuffer(r.READ_FRAMEBUFFER,it))}if(e.bindFramebuffer(r.READ_FRAMEBUFFER,null),e.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),C)for(let q=0;q<w.length;q++){e.bindFramebuffer(r.FRAMEBUFFER,U.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.RENDERBUFFER,U.__webglColorRenderbuffer[q]);let Z=i.get(w[q]).__webglTexture;e.bindFramebuffer(r.FRAMEBUFFER,U.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.TEXTURE_2D,Z,0)}e.bindFramebuffer(r.DRAW_FRAMEBUFFER,U.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.resolveDepthBuffer===!1&&l){let w=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,[w])}}},this.setupDepthRenderbuffer=yt,this.setupFrameBufferTexture=ht,this.useMultisampledRTT=gt,this.isReversedDepthBuffer=function(){return e.buffers.depth.getReversed()}}function j1(r,t){return{convert:function(e,i=pr){let n,s=qt.getTransfer(i);if(e===mi)return r.UNSIGNED_BYTE;if(e===ml)return r.UNSIGNED_SHORT_4_4_4_4;if(e===gl)return r.UNSIGNED_SHORT_5_5_5_1;if(e===Xh)return r.UNSIGNED_INT_5_9_9_9_REV;if(e===jh)return r.UNSIGNED_INT_10F_11F_11F_REV;if(e===Hh)return r.BYTE;if(e===Wh)return r.SHORT;if(e===rs)return r.UNSIGNED_SHORT;if(e===fl)return r.INT;if(e===xn)return r.UNSIGNED_INT;if(e===Si)return r.FLOAT;if(e===$i)return r.HALF_FLOAT;if(e===of)return r.ALPHA;if(e===lf)return r.RGB;if(e===Ni)return r.RGBA;if(e===kn)return r.DEPTH_COMPONENT;if(e===ur)return r.DEPTH_STENCIL;if(e===vl)return r.RED;if(e===xl)return r.RED_INTEGER;if(e===dr)return r.RG;if(e===qh)return r.RG_INTEGER;if(e===Yh)return r.RGBA_INTEGER;if(e===_l||e===yl||e===Ml||e===Sl)if(s===te){if(n=t.get("WEBGL_compressed_texture_s3tc_srgb"),n===null)return null;if(e===_l)return n.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(e===yl)return n.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(e===Ml)return n.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(e===Sl)return n.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else{if(n=t.get("WEBGL_compressed_texture_s3tc"),n===null)return null;if(e===_l)return n.COMPRESSED_RGB_S3TC_DXT1_EXT;if(e===yl)return n.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(e===Ml)return n.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(e===Sl)return n.COMPRESSED_RGBA_S3TC_DXT5_EXT}if(e===Zh||e===Kh||e===Jh||e===$h){if(n=t.get("WEBGL_compressed_texture_pvrtc"),n===null)return null;if(e===Zh)return n.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(e===Kh)return n.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(e===Jh)return n.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(e===$h)return n.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}if(e===Qh||e===tu||e===eu||e===iu||e===nu||e===bl||e===ru){if(n=t.get("WEBGL_compressed_texture_etc"),n===null)return null;if(e===Qh||e===tu)return s===te?n.COMPRESSED_SRGB8_ETC2:n.COMPRESSED_RGB8_ETC2;if(e===eu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:n.COMPRESSED_RGBA8_ETC2_EAC;if(e===iu)return n.COMPRESSED_R11_EAC;if(e===nu)return n.COMPRESSED_SIGNED_R11_EAC;if(e===bl)return n.COMPRESSED_RG11_EAC;if(e===ru)return n.COMPRESSED_SIGNED_RG11_EAC}if(e===su||e===au||e===ou||e===lu||e===cu||e===hu||e===uu||e===du||e===pu||e===fu||e===mu||e===gu||e===vu||e===xu){if(n=t.get("WEBGL_compressed_texture_astc"),n===null)return null;if(e===su)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:n.COMPRESSED_RGBA_ASTC_4x4_KHR;if(e===au)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:n.COMPRESSED_RGBA_ASTC_5x4_KHR;if(e===ou)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:n.COMPRESSED_RGBA_ASTC_5x5_KHR;if(e===lu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:n.COMPRESSED_RGBA_ASTC_6x5_KHR;if(e===cu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:n.COMPRESSED_RGBA_ASTC_6x6_KHR;if(e===hu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:n.COMPRESSED_RGBA_ASTC_8x5_KHR;if(e===uu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:n.COMPRESSED_RGBA_ASTC_8x6_KHR;if(e===du)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:n.COMPRESSED_RGBA_ASTC_8x8_KHR;if(e===pu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:n.COMPRESSED_RGBA_ASTC_10x5_KHR;if(e===fu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:n.COMPRESSED_RGBA_ASTC_10x6_KHR;if(e===mu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:n.COMPRESSED_RGBA_ASTC_10x8_KHR;if(e===gu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:n.COMPRESSED_RGBA_ASTC_10x10_KHR;if(e===vu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:n.COMPRESSED_RGBA_ASTC_12x10_KHR;if(e===xu)return s===te?n.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:n.COMPRESSED_RGBA_ASTC_12x12_KHR}if(e===_u||e===yu||e===Mu){if(n=t.get("EXT_texture_compression_bptc"),n===null)return null;if(e===_u)return s===te?n.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:n.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(e===yu)return n.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(e===Mu)return n.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}if(e===Su||e===bu||e===Tl||e===Tu){if(n=t.get("EXT_texture_compression_rgtc"),n===null)return null;if(e===Su)return n.COMPRESSED_RED_RGTC1_EXT;if(e===bu)return n.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(e===Tl)return n.COMPRESSED_RED_GREEN_RGTC2_EXT;if(e===Tu)return n.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}return e===ss?r.UNSIGNED_INT_24_8:r[e]!==void 0?r[e]:null}}}var Zu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,e){if(this.texture===null){let i=new qs(t.texture);t.depthNear===e.depthNear&&t.depthFar===e.depthFar||(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=i}}getMesh(t){if(this.texture!==null&&this.mesh===null){let e=t.cameras[0].viewport,i=new Wt({vertexShader:`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,fragmentShader:`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`,uniforms:{depthColor:{value:this.texture},depthWidth:{value:e.z},depthHeight:{value:e.w}}});this.mesh=new Ht(new ei(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Ku=class extends Zi{constructor(t,e){super();let i=this,n=null,s=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,p=null,d=null,m=null,f=typeof XRWebGLBinding<"u",x=new Zu,g={},v=e.getContextAttributes(),_=null,M=null,T=[],y=[],E=new nt,D=null,L=new Ue;L.viewport=new re;let I=new Ue;I.viewport=new re;let B=[L,I],O=new sl,j=null,H=null;function z(it){let ut=y.indexOf(it.inputSource);if(ut===-1)return;let lt=T[ut];lt!==void 0&&(lt.update(it.inputSource,it.frame,c||a),lt.dispatchEvent({type:it.type,data:it.inputSource}))}function W(){n.removeEventListener("select",z),n.removeEventListener("selectstart",z),n.removeEventListener("selectend",z),n.removeEventListener("squeeze",z),n.removeEventListener("squeezestart",z),n.removeEventListener("squeezeend",z),n.removeEventListener("end",W),n.removeEventListener("inputsourceschange",X);for(let it=0;it<T.length;it++){let ut=y[it];ut!==null&&(y[it]=null,T[it].disconnect(ut))}j=null,H=null,x.reset();for(let it in g)delete g[it];t.setRenderTarget(_),d=null,p=null,u=null,n=null,M=null,yt.stop(),i.isPresenting=!1,t.setPixelRatio(D),t.setSize(E.width,E.height,!1),i.dispatchEvent({type:"sessionend"})}function X(it){for(let ut=0;ut<it.removed.length;ut++){let lt=it.removed[ut],gt=y.indexOf(lt);gt>=0&&(y[gt]=null,T[gt].disconnect(lt))}for(let ut=0;ut<it.added.length;ut++){let lt=it.added[ut],gt=y.indexOf(lt);if(gt===-1){for(let Q=0;Q<T.length;Q++){if(Q>=y.length){y.push(lt),gt=Q;break}if(y[Q]===null){y[Q]=lt,gt=Q;break}}if(gt===-1)break}let Ft=T[gt];Ft&&Ft.connect(lt)}}this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(it){let ut=T[it];return ut===void 0&&(ut=new Zr,T[it]=ut),ut.getTargetRaySpace()},this.getControllerGrip=function(it){let ut=T[it];return ut===void 0&&(ut=new Zr,T[it]=ut),ut.getGripSpace()},this.getHand=function(it){let ut=T[it];return ut===void 0&&(ut=new Zr,T[it]=ut),ut.getHandSpace()},this.setFramebufferScaleFactor=function(it){s=it,i.isPresenting===!0&&At("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(it){o=it,i.isPresenting===!0&&At("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(it){c=it},this.getBaseLayer=function(){return p!==null?p:d},this.getBinding=function(){return u===null&&f&&(u=new XRWebGLBinding(n,e)),u},this.getFrame=function(){return m},this.getSession=function(){return n},this.setSession=async function(it){if(n=it,n!==null){if(_=t.getRenderTarget(),n.addEventListener("select",z),n.addEventListener("selectstart",z),n.addEventListener("selectend",z),n.addEventListener("squeeze",z),n.addEventListener("squeezestart",z),n.addEventListener("squeezeend",z),n.addEventListener("end",W),n.addEventListener("inputsourceschange",X),v.xrCompatible!==!0&&await e.makeXRCompatible(),D=t.getPixelRatio(),t.getSize(E),f&&"createProjectionLayer"in XRWebGLBinding.prototype){let ut=null,lt=null,gt=null;v.depth&&(gt=v.stencil?e.DEPTH24_STENCIL8:e.DEPTH_COMPONENT24,ut=v.stencil?ur:kn,lt=v.stencil?ss:xn);let Ft={colorFormat:e.RGBA8,depthFormat:gt,scaleFactor:s};u=this.getBinding(),p=u.createProjectionLayer(Ft),n.updateRenderState({layers:[p]}),t.setPixelRatio(1),t.setSize(p.textureWidth,p.textureHeight,!1),M=new pi(p.textureWidth,p.textureHeight,{format:Ni,type:mi,depthTexture:new vn(p.textureWidth,p.textureHeight,lt,void 0,void 0,void 0,void 0,void 0,void 0,ut),stencilBuffer:v.stencil,colorSpace:t.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:p.ignoreDepthValues===!1,resolveStencilBuffer:p.ignoreDepthValues===!1})}else{let ut={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:s};d=new XRWebGLLayer(n,e,ut),n.updateRenderState({baseLayer:d}),t.setPixelRatio(1),t.setSize(d.framebufferWidth,d.framebufferHeight,!1),M=new pi(d.framebufferWidth,d.framebufferHeight,{format:Ni,type:mi,colorSpace:t.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1})}M.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await n.requestReferenceSpace(o),yt.setContext(n),yt.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(n!==null)return n.environmentBlendMode},this.getDepthTexture=function(){return x.getDepthTexture()};let $=new b,ht=new b;function wt(it,ut){ut===null?it.matrixWorld.copy(it.matrix):it.matrixWorld.multiplyMatrices(ut.matrixWorld,it.matrix),it.matrixWorldInverse.copy(it.matrixWorld).invert()}this.updateCamera=function(it){if(n===null)return;let ut=it.near,lt=it.far;x.texture!==null&&(x.depthNear>0&&(ut=x.depthNear),x.depthFar>0&&(lt=x.depthFar)),O.near=I.near=L.near=ut,O.far=I.far=L.far=lt,j===O.near&&H===O.far||(n.updateRenderState({depthNear:O.near,depthFar:O.far}),j=O.near,H=O.far),O.layers.mask=6|it.layers.mask,L.layers.mask=-5&O.layers.mask,I.layers.mask=-3&O.layers.mask;let gt=it.parent,Ft=O.cameras;wt(O,gt);for(let Q=0;Q<Ft.length;Q++)wt(Ft[Q],gt);Ft.length===2?(function(Q,P,w){$.setFromMatrixPosition(P.matrixWorld),ht.setFromMatrixPosition(w.matrixWorld);let R=$.distanceTo(ht),F=P.projectionMatrix.elements,S=w.projectionMatrix.elements,N=F[14]/(F[10]-1),U=F[14]/(F[10]+1),C=(F[9]+1)/F[5],V=(F[9]-1)/F[5],q=(F[8]-1)/F[0],Z=(S[8]+1)/S[0],st=N*q,Mt=N*Z,St=R/(-q+Z),dt=St*-q;if(P.matrixWorld.decompose(Q.position,Q.quaternion,Q.scale),Q.translateX(dt),Q.translateZ(St),Q.matrixWorld.compose(Q.position,Q.quaternion,Q.scale),Q.matrixWorldInverse.copy(Q.matrixWorld).invert(),F[10]===-1)Q.projectionMatrix.copy(P.projectionMatrix),Q.projectionMatrixInverse.copy(P.projectionMatrixInverse);else{let Rt=N+St,et=U+St,at=st-dt,rt=Mt+(R-dt),mt=C*U/et*Rt,oe=V*U/et*Rt;Q.projectionMatrix.makePerspective(at,rt,mt,oe,Rt,et),Q.projectionMatrixInverse.copy(Q.projectionMatrix).invert()}})(O,L,I):O.projectionMatrix.copy(L.projectionMatrix),(function(Q,P,w){w===null?Q.matrix.copy(P.matrixWorld):(Q.matrix.copy(w.matrixWorld),Q.matrix.invert(),Q.matrix.multiply(P.matrixWorld)),Q.matrix.decompose(Q.position,Q.quaternion,Q.scale),Q.updateMatrixWorld(!0),Q.projectionMatrix.copy(P.projectionMatrix),Q.projectionMatrixInverse.copy(P.projectionMatrixInverse),Q.isPerspectiveCamera&&(Q.fov=2*go*Math.atan(1/Q.projectionMatrix.elements[5]),Q.zoom=1)})(it,O,gt)},this.getCamera=function(){return O},this.getFoveation=function(){if(p!==null||d!==null)return l},this.setFoveation=function(it){l=it,p!==null&&(p.fixedFoveation=it),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=it)},this.hasDepthSensing=function(){return x.texture!==null},this.getDepthSensingMesh=function(){return x.getMesh(O)},this.getCameraTexture=function(it){return g[it]};let vt=null,yt=new Yf;yt.setAnimationLoop(function(it,ut){if(h=ut.getViewerPose(c||a),m=ut,h!==null){let lt=h.views;d!==null&&(t.setRenderTargetFramebuffer(M,d.framebuffer),t.setRenderTarget(M));let gt=!1;lt.length!==O.cameras.length&&(O.cameras.length=0,gt=!0);for(let Q=0;Q<lt.length;Q++){let P=lt[Q],w=null;if(d!==null)w=d.getViewport(P);else{let F=u.getViewSubImage(p,P);w=F.viewport,Q===0&&(t.setRenderTargetTextures(M,F.colorTexture,F.depthStencilTexture),t.setRenderTarget(M))}let R=B[Q];R===void 0&&(R=new Ue,R.layers.enable(Q),R.viewport=new re,B[Q]=R),R.matrix.fromArray(P.transform.matrix),R.matrix.decompose(R.position,R.quaternion,R.scale),R.projectionMatrix.fromArray(P.projectionMatrix),R.projectionMatrixInverse.copy(R.projectionMatrix).invert(),R.viewport.set(w.x,w.y,w.width,w.height),Q===0&&(O.matrix.copy(R.matrix),O.matrix.decompose(O.position,O.quaternion,O.scale)),gt===!0&&O.cameras.push(R)}let Ft=n.enabledFeatures;if(Ft&&Ft.includes("depth-sensing")&&n.depthUsage=="gpu-optimized"&&f){u=i.getBinding();let Q=u.getDepthInformation(lt[0]);Q&&Q.isValid&&Q.texture&&x.init(Q,n.renderState)}if(Ft&&Ft.includes("camera-access")&&f){t.state.unbindTexture(),u=i.getBinding();for(let Q=0;Q<lt.length;Q++){let P=lt[Q].camera;if(P){let w=g[P];w||(w=new qs,g[P]=w);let R=u.getCameraImage(P);w.sourceTexture=R}}}}for(let lt=0;lt<T.length;lt++){let gt=y[lt],Ft=T[lt];gt!==null&&Ft!==void 0&&Ft.update(gt,ut,c||a)}vt&&vt(it,ut),ut.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:ut}),m=null}),this.setAnimationLoop=function(it){vt=it},this.dispose=function(){}}},q1=new Lt,tm=new Ut;function Y1(r,t){function e(n,s){n.matrixAutoUpdate===!0&&n.updateMatrix(),s.value.copy(n.matrix)}function i(n,s){n.opacity.value=s.opacity,s.color&&n.diffuse.value.copy(s.color),s.emissive&&n.emissive.value.copy(s.emissive).multiplyScalar(s.emissiveIntensity),s.map&&(n.map.value=s.map,e(s.map,n.mapTransform)),s.alphaMap&&(n.alphaMap.value=s.alphaMap,e(s.alphaMap,n.alphaMapTransform)),s.bumpMap&&(n.bumpMap.value=s.bumpMap,e(s.bumpMap,n.bumpMapTransform),n.bumpScale.value=s.bumpScale,s.side===ai&&(n.bumpScale.value*=-1)),s.normalMap&&(n.normalMap.value=s.normalMap,e(s.normalMap,n.normalMapTransform),n.normalScale.value.copy(s.normalScale),s.side===ai&&n.normalScale.value.negate()),s.displacementMap&&(n.displacementMap.value=s.displacementMap,e(s.displacementMap,n.displacementMapTransform),n.displacementScale.value=s.displacementScale,n.displacementBias.value=s.displacementBias),s.emissiveMap&&(n.emissiveMap.value=s.emissiveMap,e(s.emissiveMap,n.emissiveMapTransform)),s.specularMap&&(n.specularMap.value=s.specularMap,e(s.specularMap,n.specularMapTransform)),s.alphaTest>0&&(n.alphaTest.value=s.alphaTest);let a=t.get(s),o=a.envMap,l=a.envMapRotation;o&&(n.envMap.value=o,n.envMapRotation.value.setFromMatrix4(q1.makeRotationFromEuler(l)).transpose(),o.isCubeTexture&&o.isRenderTargetTexture===!1&&n.envMapRotation.value.premultiply(tm),n.reflectivity.value=s.reflectivity,n.ior.value=s.ior,n.refractionRatio.value=s.refractionRatio),s.lightMap&&(n.lightMap.value=s.lightMap,n.lightMapIntensity.value=s.lightMapIntensity,e(s.lightMap,n.lightMapTransform)),s.aoMap&&(n.aoMap.value=s.aoMap,n.aoMapIntensity.value=s.aoMapIntensity,e(s.aoMap,n.aoMapTransform))}return{refreshFogUniforms:function(n,s){s.color.getRGB(n.fogColor.value,Cu(r)),s.isFog?(n.fogNear.value=s.near,n.fogFar.value=s.far):s.isFogExp2&&(n.fogDensity.value=s.density)},refreshMaterialUniforms:function(n,s,a,o,l){s.isNodeMaterial?s.uniformsNeedUpdate=!1:s.isMeshBasicMaterial?i(n,s):s.isMeshLambertMaterial?(i(n,s),s.envMap&&(n.envMapIntensity.value=s.envMapIntensity)):s.isMeshToonMaterial?(i(n,s),(function(c,h){h.gradientMap&&(c.gradientMap.value=h.gradientMap)})(n,s)):s.isMeshPhongMaterial?(i(n,s),(function(c,h){c.specular.value.copy(h.specular),c.shininess.value=Math.max(h.shininess,1e-4)})(n,s),s.envMap&&(n.envMapIntensity.value=s.envMapIntensity)):s.isMeshStandardMaterial?(i(n,s),(function(c,h){c.metalness.value=h.metalness,h.metalnessMap&&(c.metalnessMap.value=h.metalnessMap,e(h.metalnessMap,c.metalnessMapTransform)),c.roughness.value=h.roughness,h.roughnessMap&&(c.roughnessMap.value=h.roughnessMap,e(h.roughnessMap,c.roughnessMapTransform)),h.envMap&&(c.envMapIntensity.value=h.envMapIntensity)})(n,s),s.isMeshPhysicalMaterial&&(function(c,h,u){c.ior.value=h.ior,h.sheen>0&&(c.sheenColor.value.copy(h.sheenColor).multiplyScalar(h.sheen),c.sheenRoughness.value=h.sheenRoughness,h.sheenColorMap&&(c.sheenColorMap.value=h.sheenColorMap,e(h.sheenColorMap,c.sheenColorMapTransform)),h.sheenRoughnessMap&&(c.sheenRoughnessMap.value=h.sheenRoughnessMap,e(h.sheenRoughnessMap,c.sheenRoughnessMapTransform))),h.clearcoat>0&&(c.clearcoat.value=h.clearcoat,c.clearcoatRoughness.value=h.clearcoatRoughness,h.clearcoatMap&&(c.clearcoatMap.value=h.clearcoatMap,e(h.clearcoatMap,c.clearcoatMapTransform)),h.clearcoatRoughnessMap&&(c.clearcoatRoughnessMap.value=h.clearcoatRoughnessMap,e(h.clearcoatRoughnessMap,c.clearcoatRoughnessMapTransform)),h.clearcoatNormalMap&&(c.clearcoatNormalMap.value=h.clearcoatNormalMap,e(h.clearcoatNormalMap,c.clearcoatNormalMapTransform),c.clearcoatNormalScale.value.copy(h.clearcoatNormalScale),h.side===ai&&c.clearcoatNormalScale.value.negate())),h.dispersion>0&&(c.dispersion.value=h.dispersion),h.iridescence>0&&(c.iridescence.value=h.iridescence,c.iridescenceIOR.value=h.iridescenceIOR,c.iridescenceThicknessMinimum.value=h.iridescenceThicknessRange[0],c.iridescenceThicknessMaximum.value=h.iridescenceThicknessRange[1],h.iridescenceMap&&(c.iridescenceMap.value=h.iridescenceMap,e(h.iridescenceMap,c.iridescenceMapTransform)),h.iridescenceThicknessMap&&(c.iridescenceThicknessMap.value=h.iridescenceThicknessMap,e(h.iridescenceThicknessMap,c.iridescenceThicknessMapTransform))),h.transmission>0&&(c.transmission.value=h.transmission,c.transmissionSamplerMap.value=u.texture,c.transmissionSamplerSize.value.set(u.width,u.height),h.transmissionMap&&(c.transmissionMap.value=h.transmissionMap,e(h.transmissionMap,c.transmissionMapTransform)),c.thickness.value=h.thickness,h.thicknessMap&&(c.thicknessMap.value=h.thicknessMap,e(h.thicknessMap,c.thicknessMapTransform)),c.attenuationDistance.value=h.attenuationDistance,c.attenuationColor.value.copy(h.attenuationColor)),h.anisotropy>0&&(c.anisotropyVector.value.set(h.anisotropy*Math.cos(h.anisotropyRotation),h.anisotropy*Math.sin(h.anisotropyRotation)),h.anisotropyMap&&(c.anisotropyMap.value=h.anisotropyMap,e(h.anisotropyMap,c.anisotropyMapTransform))),c.specularIntensity.value=h.specularIntensity,c.specularColor.value.copy(h.specularColor),h.specularColorMap&&(c.specularColorMap.value=h.specularColorMap,e(h.specularColorMap,c.specularColorMapTransform)),h.specularIntensityMap&&(c.specularIntensityMap.value=h.specularIntensityMap,e(h.specularIntensityMap,c.specularIntensityMapTransform))})(n,s,l)):s.isMeshMatcapMaterial?(i(n,s),(function(c,h){h.matcap&&(c.matcap.value=h.matcap)})(n,s)):s.isMeshDepthMaterial?i(n,s):s.isMeshDistanceMaterial?(i(n,s),(function(c,h){let u=t.get(h).light;c.referencePosition.value.setFromMatrixPosition(u.matrixWorld),c.nearDistance.value=u.shadow.camera.near,c.farDistance.value=u.shadow.camera.far})(n,s)):s.isMeshNormalMaterial?i(n,s):s.isLineBasicMaterial?((function(c,h){c.diffuse.value.copy(h.color),c.opacity.value=h.opacity,h.map&&(c.map.value=h.map,e(h.map,c.mapTransform))})(n,s),s.isLineDashedMaterial&&(function(c,h){c.dashSize.value=h.dashSize,c.totalSize.value=h.dashSize+h.gapSize,c.scale.value=h.scale})(n,s)):s.isPointsMaterial?(function(c,h,u,p){c.diffuse.value.copy(h.color),c.opacity.value=h.opacity,c.size.value=h.size*u,c.scale.value=.5*p,h.map&&(c.map.value=h.map,e(h.map,c.uvTransform)),h.alphaMap&&(c.alphaMap.value=h.alphaMap,e(h.alphaMap,c.alphaMapTransform)),h.alphaTest>0&&(c.alphaTest.value=h.alphaTest)})(n,s,a,o):s.isSpriteMaterial?(function(c,h){c.diffuse.value.copy(h.color),c.opacity.value=h.opacity,c.rotation.value=h.rotation,h.map&&(c.map.value=h.map,e(h.map,c.mapTransform)),h.alphaMap&&(c.alphaMap.value=h.alphaMap,e(h.alphaMap,c.alphaMapTransform)),h.alphaTest>0&&(c.alphaTest.value=h.alphaTest)})(n,s):s.isShadowMaterial?(n.color.value.copy(s.color),n.opacity.value=s.opacity):s.isShaderMaterial&&(s.uniformsNeedUpdate=!1)}}}function Z1(r,t,e,i){let n={},s={},a=[],o=r.getParameter(r.MAX_UNIFORM_BUFFER_BINDINGS);function l(p,d,m,f){if((function(x,g,v,_){let M=x.value,T=g+"_"+v;if(_[T]===void 0)return typeof M=="number"||typeof M=="boolean"?_[T]=M:ArrayBuffer.isView(M)?_[T]=M.slice():_[T]=M.clone(),!0;{let y=_[T];if(typeof M=="number"||typeof M=="boolean"){if(y!==M)return _[T]=M,!0}else{if(ArrayBuffer.isView(M))return!0;if(y.equals(M)===!1)return y.copy(M),!0}}return!1})(p,d,m,f)===!0){let x=p.__offset,g=p.value;if(Array.isArray(g)){let v=0;for(let _=0;_<g.length;_++){let M=g[_],T=h(M);c(M,p.__data,v),typeof M=="number"||typeof M=="boolean"||M.isMatrix3||ArrayBuffer.isView(M)||(v+=T.storage/Float32Array.BYTES_PER_ELEMENT)}}else c(g,p.__data,0);r.bufferSubData(r.UNIFORM_BUFFER,x,p.__data)}}function c(p,d,m){typeof p=="number"||typeof p=="boolean"?d[0]=p:p.isMatrix3?(d[0]=p.elements[0],d[1]=p.elements[1],d[2]=p.elements[2],d[3]=0,d[4]=p.elements[3],d[5]=p.elements[4],d[6]=p.elements[5],d[7]=0,d[8]=p.elements[6],d[9]=p.elements[7],d[10]=p.elements[8],d[11]=0):ArrayBuffer.isView(p)?d.set(new p.constructor(p.buffer,p.byteOffset,d.length)):p.toArray(d,m)}function h(p){let d={boundary:0,storage:0};return typeof p=="number"||typeof p=="boolean"?(d.boundary=4,d.storage=4):p.isVector2?(d.boundary=8,d.storage=8):p.isVector3||p.isColor?(d.boundary=16,d.storage=12):p.isVector4?(d.boundary=16,d.storage=16):p.isMatrix3?(d.boundary=48,d.storage=48):p.isMatrix4?(d.boundary=64,d.storage=64):p.isTexture?At("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(p)?(d.boundary=16,d.storage=p.byteLength):At("WebGLRenderer: Unsupported uniform value type.",p),d}function u(p){let d=p.target;d.removeEventListener("dispose",u);let m=a.indexOf(d.__bindingPointIndex);a.splice(m,1),r.deleteBuffer(n[d.id]),delete n[d.id],delete s[d.id]}return{bind:function(p,d){let m=d.program;i.uniformBlockBinding(p,m)},update:function(p,d){let m=n[p.id];m===void 0&&((function(g){let v=g.uniforms,_=0,M=16;for(let y=0,E=v.length;y<E;y++){let D=Array.isArray(v[y])?v[y]:[v[y]];for(let L=0,I=D.length;L<I;L++){let B=D[L],O=Array.isArray(B.value)?B.value:[B.value];for(let j=0,H=O.length;j<H;j++){let z=h(O[j]),W=_%M,X=W%z.boundary,$=W+X;_+=X,$!==0&&M-$<z.storage&&(_+=M-$),B.__data=new Float32Array(z.storage/Float32Array.BYTES_PER_ELEMENT),B.__offset=_,_+=z.storage}}}let T=_%M;T>0&&(_+=M-T),g.__size=_,g.__cache={}})(p),m=(function(g){let v=(function(){for(let y=0;y<o;y++)if(a.indexOf(y)===-1)return a.push(y),y;return Et("WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0})();g.__bindingPointIndex=v;let _=r.createBuffer(),M=g.__size,T=g.usage;return r.bindBuffer(r.UNIFORM_BUFFER,_),r.bufferData(r.UNIFORM_BUFFER,M,T),r.bindBuffer(r.UNIFORM_BUFFER,null),r.bindBufferBase(r.UNIFORM_BUFFER,v,_),_})(p),n[p.id]=m,p.addEventListener("dispose",u));let f=d.program;i.updateUBOMapping(p,f);let x=t.render.frame;s[p.id]!==x&&((function(g){let v=n[g.id],_=g.uniforms,M=g.__cache;r.bindBuffer(r.UNIFORM_BUFFER,v);for(let T=0,y=_.length;T<y;T++){let E=_[T];if(Array.isArray(E))for(let D=0,L=E.length;D<L;D++)l(E[D],T,D,M);else l(E,T,0,M)}r.bindBuffer(r.UNIFORM_BUFFER,null)})(p),s[p.id]=x)},dispose:function(){for(let p in n)r.deleteBuffer(n[p]);a=[],n={},s={}}}}tm.set(-1,0,0,0,1,0,0,0,1);var K1=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Qi=null,Ll=class{constructor(t={}){let{canvas:e=gf(),context:i=null,depth:n=!0,stencil:s=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:p=!1,outputBufferType:d=mi}=t,m;if(this.isWebGLRenderer=!0,i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=i.getContextAttributes().alpha}else m=a;let f=d,x=new Set([Yh,qh,xl]),g=new Set([mi,xn,rs,ss,ml,gl]),v=new Uint32Array(4),_=new Int32Array(4),M=new b,T=null,y=null,E=[],D=[],L=null;this.domElement=e,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Ui,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let I=this,B=!1,O=null,j=null,H=null,z=null;this._outputColorSpace=ui;let W=0,X=0,$=null,ht=-1,wt=null,vt=new re,yt=new re,it=null,ut=new Ot(0),lt=0,gt=e.width,Ft=e.height,Q=1,P=null,w=null,R=new re(0,0,gt,Ft),F=new re(0,0,gt,Ft),S=!1,N=new Li,U=!1,C=!1,V=new Lt,q=new b,Z=new re,st={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Mt=!1;function St(){return $===null?Q:1}let dt,Rt,et,at,rt,mt,oe,Qt,_e,$e,Tt,ee,zt,ze,le,Ee,xe,gi,wi,qn,Gi,wn,Na,k=i;function Vd(A,G){return e.getContext(A,G)}try{let A={alpha:!0,depth:n,stencil:s,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in e&&e.setAttribute("data-engine",`three.js r${"185"}`),e.addEventListener("webglcontextlost",Wd,!1),e.addEventListener("webglcontextrestored",Xd,!1),e.addEventListener("webglcontextcreationerror",jd,!1),k===null){let G="webgl2";if(k=Vd(G,A),k===null)throw Vd(G)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}}catch(A){throw Et("WebGLRenderer: "+A.message),A}function Hd(){dt=new b0(k),dt.init(),Gi=new j1(k,dt),Rt=new _0(k,dt,t,Gi),et=new W1(k,dt),Rt.reversedDepthBuffer&&p&&et.buffers.depth.setReversed(!0),j=k.createFramebuffer(),H=k.createFramebuffer(),z=k.createFramebuffer(),at=new A0(k),rt=new D1,mt=new X1(k,dt,et,rt,Rt,Gi,at),oe=new S0(I),Qt=new f0(k),wn=new v0(k,Qt),_e=new T0(k,Qt,at,wn),$e=new C0(k,_e,Qt,wn,at),gi=new E0(k,Rt,mt),le=new y0(rt),Tt=new L1(I,oe,dt,Rt,wn,le),ee=new Y1(I,rt),zt=new N1,ze=new k1(dt),xe=new g0(I,oe,et,$e,m,l),Ee=new H1(I,$e,Rt),Na=new Z1(k,at,Rt,et),wi=new x0(k,dt,at),qn=new w0(k,dt,at),at.programs=Tt.programs,I.capabilities=Rt,I.extensions=dt,I.properties=rt,I.renderLists=zt,I.shadowMap=Ee,I.state=et,I.info=at}Hd(),f!==mi&&(L=new P0(f,e.width,e.height,o,n,s));let Se=new Ku(I,k);function Wd(A){A.preventDefault(),Bs("WebGLRenderer: Context Lost."),B=!0}function Xd(){Bs("WebGLRenderer: Context Restored."),B=!1;let A=at.autoReset,G=Ee.enabled,Y=Ee.autoUpdate,J=Ee.needsUpdate,K=Ee.type;Hd(),at.autoReset=A,Ee.enabled=G,Ee.autoUpdate=Y,Ee.needsUpdate=J,Ee.type=K}function jd(A){Et("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function qd(A){let G=A.target;G.removeEventListener("dispose",qd),(function(Y){(function(J){let K=rt.get(J).programs;K!==void 0&&(K.forEach(function(ot){Tt.releaseProgram(ot)}),J.isShaderMaterial&&Tt.releaseShaderCache(J))})(Y),rt.remove(Y)})(G)}function Yd(A,G,Y){A.transparent===!0&&A.side===ce&&A.forceSinglePass===!1?(A.side=ai,A.needsUpdate=!0,Oa(A,G,Y),A.side=zn,A.needsUpdate=!0,Oa(A,G,Y),A.side=ce):Oa(A,G,Y)}this.xr=Se,this.getContext=function(){return k},this.getContextAttributes=function(){return k.getContextAttributes()},this.forceContextLoss=function(){let A=dt.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){let A=dt.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return Q},this.setPixelRatio=function(A){A!==void 0&&(Q=A,this.setSize(gt,Ft,!1))},this.getSize=function(A){return A.set(gt,Ft)},this.setSize=function(A,G,Y=!0){Se.isPresenting?At("WebGLRenderer: Can't change size while VR device is presenting."):(gt=A,Ft=G,e.width=Math.floor(A*Q),e.height=Math.floor(G*Q),Y===!0&&(e.style.width=A+"px",e.style.height=G+"px"),L!==null&&L.setSize(e.width,e.height),this.setViewport(0,0,A,G))},this.getDrawingBufferSize=function(A){return A.set(gt*Q,Ft*Q).floor()},this.setDrawingBufferSize=function(A,G,Y){gt=A,Ft=G,Q=Y,e.width=Math.floor(A*Y),e.height=Math.floor(G*Y),this.setViewport(0,0,A,G)},this.setEffects=function(A){if(f!==mi){if(A){for(let G=0;G<A.length;G++)if(A[G].isOutputPass===!0){At("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}L.setEffects(A||[])}else Et("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.")},this.getCurrentViewport=function(A){return A.copy(vt)},this.getViewport=function(A){return A.copy(R)},this.setViewport=function(A,G,Y,J){A.isVector4?R.set(A.x,A.y,A.z,A.w):R.set(A,G,Y,J),et.viewport(vt.copy(R).multiplyScalar(Q).round())},this.getScissor=function(A){return A.copy(F)},this.setScissor=function(A,G,Y,J){A.isVector4?F.set(A.x,A.y,A.z,A.w):F.set(A,G,Y,J),et.scissor(yt.copy(F).multiplyScalar(Q).round())},this.getScissorTest=function(){return S},this.setScissorTest=function(A){et.setScissorTest(S=A)},this.setOpaqueSort=function(A){P=A},this.setTransparentSort=function(A){w=A},this.getClearColor=function(A){return A.copy(xe.getClearColor())},this.setClearColor=function(){xe.setClearColor(...arguments)},this.getClearAlpha=function(){return xe.getClearAlpha()},this.setClearAlpha=function(){xe.setClearAlpha(...arguments)},this.clear=function(A=!0,G=!0,Y=!0){let J=0;if(A){let K=!1;if($!==null){let ot=$.texture.format;K=x.has(ot)}if(K){let ot=$.texture.type,pt=g.has(ot),xt=xe.getClearColor(),bt=xe.getClearAlpha(),Pt=xt.r,Yt=xt.g,Zt=xt.b;pt?(v[0]=Pt,v[1]=Yt,v[2]=Zt,v[3]=bt,k.clearBufferuiv(k.COLOR,0,v)):(_[0]=Pt,_[1]=Yt,_[2]=Zt,_[3]=bt,k.clearBufferiv(k.COLOR,0,_))}else J|=k.COLOR_BUFFER_BIT}G&&(J|=k.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),Y&&(J|=k.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),J!==0&&k.clear(J)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),O=A},this.dispose=function(){e.removeEventListener("webglcontextlost",Wd,!1),e.removeEventListener("webglcontextrestored",Xd,!1),e.removeEventListener("webglcontextcreationerror",jd,!1),xe.dispose(),zt.dispose(),ze.dispose(),rt.dispose(),oe.dispose(),$e.dispose(),wn.dispose(),Na.dispose(),Tt.dispose(),Se.dispose(),Se.removeEventListener("sessionstart",Zd),Se.removeEventListener("sessionend",Kd),Yn.stop()},this.renderBufferDirect=function(A,G,Y,J,K,ot){G===null&&(G=st);let pt=K.isMesh&&K.matrixWorld.determinantAffine()<0,xt=(function(jt,me,ke,It,Nt){me.isScene!==!0&&(me=st),mt.resetTextureUnits();let Ai=me.fog,Uc=It.isMeshStandardMaterial||It.isMeshLambertMaterial||It.isMeshPhongMaterial?me.environment:null,Ba=$===null?I.outputColorSpace:$.isXRRenderTarget===!0?$.texture.colorSpace:qt.workingColorSpace,bs=It.isMeshStandardMaterial||It.isMeshLambertMaterial&&!It.envMap||It.isMeshPhongMaterial&&!It.envMap,Vi=oe.get(It.envMap||Uc,bs),Cr=It.vertexColors===!0&&!!ke.attributes.color&&ke.attributes.color.itemSize===4,an=!!ke.attributes.tangent&&(!!It.normalMap||It.anisotropy>0),Nc=!!ke.morphAttributes.position,Rr=!!ke.morphAttributes.normal,Ag=!!ke.morphAttributes.color,ip=Ui;It.toneMapped&&($!==null&&$.isXRRenderTarget!==!0||(ip=I.toneMapping));let np=ke.morphAttributes.position||ke.morphAttributes.normal||ke.morphAttributes.color,Eg=np!==void 0?np.length:0,Dt=rt.get(It),Zn=y.state.lights;if(U===!0&&(C===!0||jt!==wt)){let Te=jt===wt&&It.id===ht;le.setState(It,jt,Te)}let Ei=!1;It.version===Dt.__version?Dt.needsLights&&Dt.lightsStateVersion!==Zn.state.version||Dt.outputColorSpace!==Ba||Nt.isBatchedMesh&&Dt.batching===!1?Ei=!0:Nt.isBatchedMesh||Dt.batching!==!0?Nt.isBatchedMesh&&Dt.batchingColor===!0&&Nt.colorTexture===null||Nt.isBatchedMesh&&Dt.batchingColor===!1&&Nt.colorTexture!==null||Nt.isInstancedMesh&&Dt.instancing===!1?Ei=!0:Nt.isInstancedMesh||Dt.instancing!==!0?Nt.isSkinnedMesh&&Dt.skinning===!1?Ei=!0:Nt.isSkinnedMesh||Dt.skinning!==!0?Nt.isInstancedMesh&&Dt.instancingColor===!0&&Nt.instanceColor===null||Nt.isInstancedMesh&&Dt.instancingColor===!1&&Nt.instanceColor!==null||Nt.isInstancedMesh&&Dt.instancingMorph===!0&&Nt.morphTexture===null||Nt.isInstancedMesh&&Dt.instancingMorph===!1&&Nt.morphTexture!==null||Dt.envMap!==Vi||It.fog===!0&&Dt.fog!==Ai?Ei=!0:Dt.numClippingPlanes===void 0||Dt.numClippingPlanes===le.numPlanes&&Dt.numIntersection===le.numIntersection?(Dt.vertexAlphas!==Cr||Dt.vertexTangents!==an||Dt.morphTargets!==Nc||Dt.morphNormals!==Rr||Dt.morphColors!==Ag||Dt.toneMapping!==ip||Dt.morphTargetsCount!==Eg||!!Dt.lightProbeGrid!=y.state.lightProbeGridArray.length>0)&&(Ei=!0):Ei=!0:Ei=!0:Ei=!0:Ei=!0:(Ei=!0,Dt.__version=It.version);let An=Dt.currentProgram;Ei===!0&&(An=Oa(It,me,Nt),O&&It.isNodeMaterial&&O.onUpdateProgram(It,An,Dt));let rp=!1,Pr=!1,Fc=!1,ge=An.getUniforms(),vi=Dt.uniforms;if(et.useProgram(An.program)&&(rp=!0,Pr=!0,Fc=!0),It.id!==ht&&(ht=It.id,Pr=!0),Dt.needsLights){let Te=(function(Wi,Bc){if(Wi.length===0)return null;if(Wi.length===1)return Wi[0].texture!==null?Wi[0]:null;M.setFromMatrixPosition(Bc.matrixWorld);for(let Ir=0,Cg=Wi.length;Ir<Cg;Ir++){let zc=Wi[Ir];if(zc.texture!==null&&zc.boundingBox.containsPoint(M))return zc}return null})(y.state.lightProbeGridArray,Nt);Dt.lightProbeGrid!==Te&&(Dt.lightProbeGrid=Te,Pr=!0)}if(rp||wt!==jt){et.buffers.depth.getReversed()&&jt.reversedDepth!==!0&&(jt._reversedDepth=!0,jt.updateProjectionMatrix()),ge.setValue(k,"projectionMatrix",jt.projectionMatrix),ge.setValue(k,"viewMatrix",jt.matrixWorldInverse);let Te=ge.map.cameraPosition;Te!==void 0&&Te.setValue(k,q.setFromMatrixPosition(jt.matrixWorld)),Rt.logarithmicDepthBuffer&&ge.setValue(k,"logDepthBufFC",2/(Math.log(jt.far+1)/Math.LN2)),(It.isMeshPhongMaterial||It.isMeshToonMaterial||It.isMeshLambertMaterial||It.isMeshBasicMaterial||It.isMeshStandardMaterial||It.isShaderMaterial)&&ge.setValue(k,"isOrthographic",jt.isOrthographicCamera===!0),wt!==jt&&(wt=jt,Pr=!0,Fc=!0)}if(Dt.needsLights&&(Zn.state.directionalShadowMap.length>0&&ge.setValue(k,"directionalShadowMap",Zn.state.directionalShadowMap,mt),Zn.state.spotShadowMap.length>0&&ge.setValue(k,"spotShadowMap",Zn.state.spotShadowMap,mt),Zn.state.pointShadowMap.length>0&&ge.setValue(k,"pointShadowMap",Zn.state.pointShadowMap,mt)),Nt.isSkinnedMesh){ge.setOptional(k,Nt,"bindMatrix"),ge.setOptional(k,Nt,"bindMatrixInverse");let Te=Nt.skeleton;Te&&(Te.boneTexture===null&&Te.computeBoneTexture(),ge.setValue(k,"boneTexture",Te.boneTexture,mt))}Nt.isBatchedMesh&&(ge.setOptional(k,Nt,"batchingTexture"),ge.setValue(k,"batchingTexture",Nt._matricesTexture,mt),ge.setOptional(k,Nt,"batchingIdTexture"),ge.setValue(k,"batchingIdTexture",Nt._indirectTexture,mt),ge.setOptional(k,Nt,"batchingColorTexture"),Nt._colorsTexture!==null&&ge.setValue(k,"batchingColorTexture",Nt._colorsTexture,mt));let Oc=ke.morphAttributes;if(Oc.position===void 0&&Oc.normal===void 0&&Oc.color===void 0||gi.update(Nt,ke,An),(Pr||Dt.receiveShadow!==Nt.receiveShadow)&&(Dt.receiveShadow=Nt.receiveShadow,ge.setValue(k,"receiveShadow",Nt.receiveShadow)),(It.isMeshStandardMaterial||It.isMeshLambertMaterial||It.isMeshPhongMaterial)&&It.envMap===null&&me.environment!==null&&(vi.envMapIntensity.value=me.environmentIntensity),vi.dfgLUT!==void 0&&(vi.dfgLUT.value=(Qi===null&&(Qi=new sr(K1,16,16,dr,$i),Qi.name="DFG_LUT",Qi.minFilter=Ne,Qi.magFilter=Ne,Qi.wrapS=Nn,Qi.wrapT=Nn,Qi.generateMipmaps=!1,Qi.needsUpdate=!0),Qi)),Pr){if(ge.setValue(k,"toneMappingExposure",I.toneMappingExposure),Dt.needsLights&&(Ci=Fc,(Hi=vi).ambientLightColor.needsUpdate=Ci,Hi.lightProbe.needsUpdate=Ci,Hi.directionalLights.needsUpdate=Ci,Hi.directionalLightShadows.needsUpdate=Ci,Hi.pointLights.needsUpdate=Ci,Hi.pointLightShadows.needsUpdate=Ci,Hi.spotLights.needsUpdate=Ci,Hi.spotLightShadows.needsUpdate=Ci,Hi.rectAreaLights.needsUpdate=Ci,Hi.hemisphereLights.needsUpdate=Ci),Ai&&It.fog===!0&&ee.refreshFogUniforms(vi,Ai),ee.refreshMaterialUniforms(vi,It,Q,Ft,y.state.transmissionRenderTarget[jt.id]),Dt.needsLights&&Dt.lightProbeGrid){let Te=Dt.lightProbeGrid;vi.probesSH.value=Te.texture,vi.probesMin.value.copy(Te.boundingBox.min),vi.probesMax.value.copy(Te.boundingBox.max),vi.probesResolution.value.copy(Te.resolution)}os.upload(k,tp(Dt),vi,mt)}var Hi,Ci;if(It.isShaderMaterial&&It.uniformsNeedUpdate===!0&&(os.upload(k,tp(Dt),vi,mt),It.uniformsNeedUpdate=!1),It.isSpriteMaterial&&ge.setValue(k,"center",Nt.center),ge.setValue(k,"modelViewMatrix",Nt.modelViewMatrix),ge.setValue(k,"normalMatrix",Nt.normalMatrix),ge.setValue(k,"modelMatrix",Nt.matrixWorld),It.uniformsGroups!==void 0){let Te=It.uniformsGroups;for(let Wi=0,Bc=Te.length;Wi<Bc;Wi++){let Ir=Te[Wi];Na.update(Ir,An),Na.bind(Ir,An)}}return An})(A,G,Y,J,K);et.setMaterial(J,pt);let bt=Y.index,Pt=1;if(J.wireframe===!0){if(bt=_e.getWireframeAttribute(Y),bt===void 0)return;Pt=2}let Yt=Y.drawRange,Zt=Y.attributes.position,Ct=Yt.start*Pt,Jt=(Yt.start+Yt.count)*Pt;ot!==null&&(Ct=Math.max(Ct,ot.start*Pt),Jt=Math.min(Jt,(ot.start+ot.count)*Pt)),bt!==null?(Ct=Math.max(Ct,0),Jt=Math.min(Jt,bt.count)):Zt!=null&&(Ct=Math.max(Ct,0),Jt=Math.min(Jt,Zt.count));let Ce=Jt-Ct;if(Ce<0||Ce===1/0)return;let be;wn.setup(K,J,xt,Y,bt);let fe=wi;if(bt!==null&&(be=Qt.get(bt),fe=qn,fe.setIndex(be)),K.isMesh)J.wireframe===!0?(et.setLineWidth(J.wireframeLinewidth*St()),fe.setMode(k.LINES)):fe.setMode(k.TRIANGLES);else if(K.isLine){let jt=J.linewidth;jt===void 0&&(jt=1),et.setLineWidth(jt*St()),K.isLineSegments?fe.setMode(k.LINES):K.isLineLoop?fe.setMode(k.LINE_LOOP):fe.setMode(k.LINE_STRIP)}else K.isPoints?fe.setMode(k.POINTS):K.isSprite&&fe.setMode(k.TRIANGLES);if(K.isBatchedMesh)if(dt.get("WEBGL_multi_draw"))fe.renderMultiDraw(K._multiDrawStarts,K._multiDrawCounts,K._multiDrawCount);else{let jt=K._multiDrawStarts,me=K._multiDrawCounts,ke=K._multiDrawCount,It=bt?Qt.get(bt).bytesPerElement:1,Nt=rt.get(J).currentProgram.getUniforms();for(let Ai=0;Ai<ke;Ai++)Nt.setValue(k,"_gl_DrawID",Ai),fe.render(jt[Ai]/It,me[Ai])}else if(K.isInstancedMesh)fe.renderInstances(Ct,Ce,K.count);else if(Y.isInstancedBufferGeometry){let jt=Y._maxInstanceCount!==void 0?Y._maxInstanceCount:1/0,me=Math.min(Y.instanceCount,jt);fe.renderInstances(Ct,Ce,me)}else fe.render(Ct,Ce)},this.compile=function(A,G,Y=null){Y===null&&(Y=A),y=ze.get(Y),y.init(G),D.push(y),Y.traverseVisible(function(K){K.isLight&&K.layers.test(G.layers)&&(y.pushLight(K),K.castShadow&&y.pushShadow(K))}),A!==Y&&A.traverseVisible(function(K){K.isLight&&K.layers.test(G.layers)&&(y.pushLight(K),K.castShadow&&y.pushShadow(K))}),y.setupLights();let J=new Set;return A.traverse(function(K){if(!(K.isMesh||K.isPoints||K.isLine||K.isSprite))return;let ot=K.material;if(ot)if(Array.isArray(ot))for(let pt=0;pt<ot.length;pt++){let xt=ot[pt];Yd(xt,Y,K),J.add(xt)}else Yd(ot,Y,K),J.add(ot)}),y=D.pop(),J},this.compileAsync=function(A,G,Y=null){let J=this.compile(A,G,Y);return new Promise(K=>{function ot(){J.forEach(function(pt){rt.get(pt).currentProgram.isReady()&&J.delete(pt)}),J.size!==0?setTimeout(ot,10):K(A)}dt.get("KHR_parallel_shader_compile")!==null?ot():setTimeout(ot,10)})};let Lc=null;function Zd(){Yn.stop()}function Kd(){Yn.start()}let Yn=new Yf;function Dc(A,G,Y,J){if(A.visible===!1)return;if(A.layers.test(G.layers)){if(A.isGroup)Y=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(G);else if(A.isLightProbeGrid)y.pushLightProbeGrid(A);else if(A.isLight)y.pushLight(A),A.castShadow&&y.pushShadow(A);else if(A.isSprite){if(!A.frustumCulled||N.intersectsSprite(A)){J&&Z.setFromMatrixPosition(A.matrixWorld).applyMatrix4(V);let ot=$e.update(A),pt=A.material;pt.visible&&T.push(A,ot,pt,Y,Z.z,null)}}else if((A.isMesh||A.isLine||A.isPoints)&&(!A.frustumCulled||N.intersectsObject(A))){let ot=$e.update(A),pt=A.material;if(J&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),Z.copy(A.boundingSphere.center)):(ot.boundingSphere===null&&ot.computeBoundingSphere(),Z.copy(ot.boundingSphere.center)),Z.applyMatrix4(A.matrixWorld).applyMatrix4(V)),Array.isArray(pt)){let xt=ot.groups;for(let bt=0,Pt=xt.length;bt<Pt;bt++){let Yt=xt[bt],Zt=pt[Yt.materialIndex];Zt&&Zt.visible&&T.push(A,ot,Zt,Y,Z.z,Yt)}}else pt.visible&&T.push(A,ot,pt,Y,Z.z,null)}}let K=A.children;for(let ot=0,pt=K.length;ot<pt;ot++)Dc(K[ot],G,Y,J)}function Jd(A,G,Y,J){let{opaque:K,transmissive:ot,transparent:pt}=A;y.setupLightsView(Y),U===!0&&le.setGlobalState(I.clippingPlanes,Y),J&&et.viewport(vt.copy(J)),K.length>0&&Fa(K,G,Y),ot.length>0&&Fa(ot,G,Y),pt.length>0&&Fa(pt,G,Y),et.buffers.depth.setTest(!0),et.buffers.depth.setMask(!0),et.buffers.color.setMask(!0),et.setPolygonOffset(!1)}function $d(A,G,Y,J){if((Y.isScene===!0?Y.overrideMaterial:null)!==null)return;if(y.state.transmissionRenderTarget[J.id]===void 0){let Zt=dt.has("EXT_color_buffer_half_float")||dt.has("EXT_color_buffer_float");y.state.transmissionRenderTarget[J.id]=new pi(1,1,{generateMipmaps:!0,type:Zt?$i:mi,minFilter:hr,samples:Math.max(4,Rt.samples),stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:qt.workingColorSpace})}let K=y.state.transmissionRenderTarget[J.id],ot=J.viewport||vt;K.setSize(ot.z*I.transmissionResolutionScale,ot.w*I.transmissionResolutionScale);let pt=I.getRenderTarget(),xt=I.getActiveCubeFace(),bt=I.getActiveMipmapLevel();I.setRenderTarget(K),I.getClearColor(ut),lt=I.getClearAlpha(),lt<1&&I.setClearColor(16777215,.5),I.clear(),Mt&&xe.render(Y);let Pt=I.toneMapping;I.toneMapping=Ui;let Yt=J.viewport;if(J.viewport!==void 0&&(J.viewport=void 0),y.setupLightsView(J),U===!0&&le.setGlobalState(I.clippingPlanes,J),Fa(A,Y,J),mt.updateMultisampleRenderTarget(K),mt.updateRenderTargetMipmap(K),dt.has("WEBGL_multisampled_render_to_texture")===!1){let Zt=!1;for(let Ct=0,Jt=G.length;Ct<Jt;Ct++){let Ce=G[Ct],{object:be,geometry:fe,material:jt,group:me}=Ce;if(jt.side===ce&&be.layers.test(J.layers)){let ke=jt.side;jt.side=ai,jt.needsUpdate=!0,Qd(be,Y,J,fe,jt,me),jt.side=ke,jt.needsUpdate=!0,Zt=!0}}Zt===!0&&(mt.updateMultisampleRenderTarget(K),mt.updateRenderTargetMipmap(K))}I.setRenderTarget(pt,xt,bt),I.setClearColor(ut,lt),Yt!==void 0&&(J.viewport=Yt),I.toneMapping=Pt}function Fa(A,G,Y){let J=G.isScene===!0?G.overrideMaterial:null;for(let K=0,ot=A.length;K<ot;K++){let pt=A[K],{object:xt,geometry:bt,group:Pt}=pt,Yt=pt.material;Yt.allowOverride===!0&&J!==null&&(Yt=J),xt.layers.test(Y.layers)&&Qd(xt,G,Y,bt,Yt,Pt)}}function Qd(A,G,Y,J,K,ot){A.onBeforeRender(I,G,Y,J,K,ot),A.modelViewMatrix.multiplyMatrices(Y.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),K.onBeforeRender(I,G,Y,J,A,ot),K.transparent===!0&&K.side===ce&&K.forceSinglePass===!1?(K.side=ai,K.needsUpdate=!0,I.renderBufferDirect(Y,G,J,K,A,ot),K.side=zn,K.needsUpdate=!0,I.renderBufferDirect(Y,G,J,K,A,ot),K.side=ce):I.renderBufferDirect(Y,G,J,K,A,ot),A.onAfterRender(I,G,Y,J,K,ot)}function Oa(A,G,Y){G.isScene!==!0&&(G=st);let J=rt.get(A),K=y.state.lights,ot=y.state.shadowsArray,pt=K.state.version,xt=Tt.getParameters(A,K.state,ot,G,Y,y.state.lightProbeGridArray),bt=Tt.getProgramCacheKey(xt),Pt=J.programs;J.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?G.environment:null,J.fog=G.fog;let Yt=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;J.envMap=oe.get(A.envMap||J.environment,Yt),J.envMapRotation=J.environment!==null&&A.envMap===null?G.environmentRotation:A.envMapRotation,Pt===void 0&&(A.addEventListener("dispose",qd),Pt=new Map,J.programs=Pt);let Zt=Pt.get(bt);if(Zt!==void 0){if(J.currentProgram===Zt&&J.lightsStateVersion===pt)return ep(A,xt),Zt}else xt.uniforms=Tt.getUniforms(A),O!==null&&A.isNodeMaterial&&O.build(A,Y,xt),A.onBeforeCompile(xt,I),Zt=Tt.acquireProgram(xt,bt),Pt.set(bt,Zt),J.uniforms=xt.uniforms;let Ct=J.uniforms;return(A.isShaderMaterial||A.isRawShaderMaterial)&&A.clipping!==!0||(Ct.clippingPlanes=le.uniform),ep(A,xt),J.needsLights=(function(Jt){return Jt.isMeshLambertMaterial||Jt.isMeshToonMaterial||Jt.isMeshPhongMaterial||Jt.isMeshStandardMaterial||Jt.isShadowMaterial||Jt.isShaderMaterial&&Jt.lights===!0})(A),J.lightsStateVersion=pt,J.needsLights&&(Ct.ambientLightColor.value=K.state.ambient,Ct.lightProbe.value=K.state.probe,Ct.directionalLights.value=K.state.directional,Ct.directionalLightShadows.value=K.state.directionalShadow,Ct.spotLights.value=K.state.spot,Ct.spotLightShadows.value=K.state.spotShadow,Ct.rectAreaLights.value=K.state.rectArea,Ct.ltc_1.value=K.state.rectAreaLTC1,Ct.ltc_2.value=K.state.rectAreaLTC2,Ct.pointLights.value=K.state.point,Ct.pointLightShadows.value=K.state.pointShadow,Ct.hemisphereLights.value=K.state.hemi,Ct.directionalShadowMatrix.value=K.state.directionalShadowMatrix,Ct.spotLightMatrix.value=K.state.spotLightMatrix,Ct.spotLightMap.value=K.state.spotLightMap,Ct.pointShadowMatrix.value=K.state.pointShadowMatrix),J.lightProbeGrid=y.state.lightProbeGridArray.length>0,J.currentProgram=Zt,J.uniformsList=null,Zt}function tp(A){if(A.uniformsList===null){let G=A.currentProgram.getUniforms();A.uniformsList=os.seqWithValue(G.seq,A.uniforms)}return A.uniformsList}function ep(A,G){let Y=rt.get(A);Y.outputColorSpace=G.outputColorSpace,Y.batching=G.batching,Y.batchingColor=G.batchingColor,Y.instancing=G.instancing,Y.instancingColor=G.instancingColor,Y.instancingMorph=G.instancingMorph,Y.skinning=G.skinning,Y.morphTargets=G.morphTargets,Y.morphNormals=G.morphNormals,Y.morphColors=G.morphColors,Y.morphTargetsCount=G.morphTargetsCount,Y.numClippingPlanes=G.numClippingPlanes,Y.numIntersection=G.numClipIntersection,Y.vertexAlphas=G.vertexAlphas,Y.vertexTangents=G.vertexTangents,Y.toneMapping=G.toneMapping}Yn.setAnimationLoop(function(A){Lc&&Lc(A)}),typeof self<"u"&&Yn.setContext(self),this.setAnimationLoop=function(A){Lc=A,Se.setAnimationLoop(A),A===null?Yn.stop():Yn.start()},Se.addEventListener("sessionstart",Zd),Se.addEventListener("sessionend",Kd),this.render=function(A,G){if(G!==void 0&&G.isCamera!==!0)return void Et("WebGLRenderer.render: camera is not an instance of THREE.Camera.");if(B===!0)return;O!==null&&O.renderStart(A,G);let Y=Se.enabled===!0&&Se.isPresenting===!0,J=L!==null&&($===null||Y)&&L.begin(I,$);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),G.parent===null&&G.matrixWorldAutoUpdate===!0&&G.updateMatrixWorld(),Se.enabled!==!0||Se.isPresenting!==!0||L!==null&&L.isCompositing()!==!1||(Se.cameraAutoUpdate===!0&&Se.updateCamera(G),G=Se.getCamera()),A.isScene===!0&&A.onBeforeRender(I,A,G,$),y=ze.get(A,D.length),y.init(G),y.state.textureUnits=mt.getTextureUnits(),D.push(y),V.multiplyMatrices(G.projectionMatrix,G.matrixWorldInverse),N.setFromProjectionMatrix(V,gn,G.reversedDepth),C=this.localClippingEnabled,U=le.init(this.clippingPlanes,C),T=zt.get(A,E.length),T.init(),E.push(T),Se.enabled===!0&&Se.isPresenting===!0){let ot=I.xr.getDepthSensingMesh();ot!==null&&Dc(ot,G,-1/0,I.sortObjects)}Dc(A,G,0,I.sortObjects),T.finish(),I.sortObjects===!0&&T.sort(P,w,G.reversedDepth),Mt=Se.enabled===!1||Se.isPresenting===!1||Se.hasDepthSensing()===!1,Mt&&xe.addToRenderList(T,A),this.info.render.frame++,this.info.autoReset===!0&&this.info.reset(),U===!0&&le.beginShadows();let K=y.state.shadowsArray;if(Ee.render(K,A,G),U===!0&&le.endShadows(),(J&&L.hasRenderPass())===!1){let ot=T.opaque,pt=T.transmissive;if(y.setupLights(),G.isArrayCamera){let xt=G.cameras;if(pt.length>0)for(let bt=0,Pt=xt.length;bt<Pt;bt++)$d(ot,pt,A,xt[bt]);Mt&&xe.render(A);for(let bt=0,Pt=xt.length;bt<Pt;bt++){let Yt=xt[bt];Jd(T,A,Yt,Yt.viewport)}}else pt.length>0&&$d(ot,pt,A,G),Mt&&xe.render(A),Jd(T,A,G)}$!==null&&X===0&&(mt.updateMultisampleRenderTarget($),mt.updateRenderTargetMipmap($)),J&&L.end(I),A.isScene===!0&&A.onAfterRender(I,A,G),wn.resetDefaultState(),ht=-1,wt=null,D.pop(),D.length>0?(y=D[D.length-1],mt.setTextureUnits(y.state.textureUnits),U===!0&&le.setGlobalState(I.clippingPlanes,y.state.camera)):y=null,E.pop(),T=E.length>0?E[E.length-1]:null,O!==null&&O.renderEnd()},this.getActiveCubeFace=function(){return W},this.getActiveMipmapLevel=function(){return X},this.getRenderTarget=function(){return $},this.setRenderTargetTextures=function(A,G,Y){let J=rt.get(A);J.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,J.__autoAllocateDepthBuffer===!1&&(J.__useRenderToTexture=!1),rt.get(A.texture).__webglTexture=G,rt.get(A.depthTexture).__webglTexture=J.__autoAllocateDepthBuffer?void 0:Y,J.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,G){let Y=rt.get(A);Y.__webglFramebuffer=G,Y.__useDefaultFramebuffer=G===void 0},this.setRenderTarget=function(A,G=0,Y=0){$=A,W=G,X=Y;let J=null,K=!1,ot=!1;if(A){let pt=rt.get(A);if(pt.__useDefaultFramebuffer!==void 0)return et.bindFramebuffer(k.FRAMEBUFFER,pt.__webglFramebuffer),vt.copy(A.viewport),yt.copy(A.scissor),it=A.scissorTest,et.viewport(vt),et.scissor(yt),et.setScissorTest(it),void(ht=-1);if(pt.__webglFramebuffer===void 0)mt.setupRenderTarget(A);else if(pt.__hasExternalTextures)mt.rebindTextures(A,rt.get(A.texture).__webglTexture,rt.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){let Pt=A.depthTexture;if(pt.__boundDepthTexture!==Pt){if(Pt!==null&&rt.has(Pt)&&(A.width!==Pt.image.width||A.height!==Pt.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");mt.setupDepthRenderbuffer(A)}}let xt=A.texture;(xt.isData3DTexture||xt.isDataArrayTexture||xt.isCompressedArrayTexture)&&(ot=!0);let bt=rt.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(J=Array.isArray(bt[G])?bt[G][Y]:bt[G],K=!0):J=A.samples>0&&mt.useMultisampledRTT(A)===!1?rt.get(A).__webglMultisampledFramebuffer:Array.isArray(bt)?bt[Y]:bt,vt.copy(A.viewport),yt.copy(A.scissor),it=A.scissorTest}else vt.copy(R).multiplyScalar(Q).floor(),yt.copy(F).multiplyScalar(Q).floor(),it=S;if(Y!==0&&(J=j),et.bindFramebuffer(k.FRAMEBUFFER,J)&&et.drawBuffers(A,J),et.viewport(vt),et.scissor(yt),et.setScissorTest(it),K){let pt=rt.get(A.texture);k.framebufferTexture2D(k.FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_CUBE_MAP_POSITIVE_X+G,pt.__webglTexture,Y)}else if(ot){let pt=G;for(let xt=0;xt<A.textures.length;xt++){let bt=rt.get(A.textures[xt]);k.framebufferTextureLayer(k.FRAMEBUFFER,k.COLOR_ATTACHMENT0+xt,bt.__webglTexture,Y,pt)}}else if(A!==null&&Y!==0){let pt=rt.get(A.texture);k.framebufferTexture2D(k.FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_2D,pt.__webglTexture,Y)}ht=-1},this.readRenderTargetPixels=function(A,G,Y,J,K,ot,pt,xt=0){if(!A||!A.isWebGLRenderTarget)return void Et("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let bt=rt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&pt!==void 0&&(bt=bt[pt]),bt){et.bindFramebuffer(k.FRAMEBUFFER,bt);try{let Pt=A.textures[xt],Yt=Pt.format,Zt=Pt.type;if(A.textures.length>1&&k.readBuffer(k.COLOR_ATTACHMENT0+xt),!Rt.textureFormatReadable(Yt))return void Et("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");if(!Rt.textureTypeReadable(Zt))return void Et("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");G>=0&&G<=A.width-J&&Y>=0&&Y<=A.height-K&&k.readPixels(G,Y,J,K,Gi.convert(Yt),Gi.convert(Zt),ot)}finally{let Pt=$!==null?rt.get($).__webglFramebuffer:null;et.bindFramebuffer(k.FRAMEBUFFER,Pt)}}},this.readRenderTargetPixelsAsync=async function(A,G,Y,J,K,ot,pt,xt=0){if(!A||!A.isWebGLRenderTarget)throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let bt=rt.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&pt!==void 0&&(bt=bt[pt]),bt){if(G>=0&&G<=A.width-J&&Y>=0&&Y<=A.height-K){et.bindFramebuffer(k.FRAMEBUFFER,bt);let Pt=A.textures[xt],Yt=Pt.format,Zt=Pt.type;if(A.textures.length>1&&k.readBuffer(k.COLOR_ATTACHMENT0+xt),!Rt.textureFormatReadable(Yt))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Rt.textureTypeReadable(Zt))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ct=k.createBuffer();k.bindBuffer(k.PIXEL_PACK_BUFFER,Ct),k.bufferData(k.PIXEL_PACK_BUFFER,ot.byteLength,k.STREAM_READ),k.readPixels(G,Y,J,K,Gi.convert(Yt),Gi.convert(Zt),0);let Jt=$!==null?rt.get($).__webglFramebuffer:null;et.bindFramebuffer(k.FRAMEBUFFER,Jt);let Ce=k.fenceSync(k.SYNC_GPU_COMMANDS_COMPLETE,0);return k.flush(),await xf(k,Ce,4),k.bindBuffer(k.PIXEL_PACK_BUFFER,Ct),k.getBufferSubData(k.PIXEL_PACK_BUFFER,0,ot),k.deleteBuffer(Ct),k.deleteSync(Ce),ot}throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(A,G=null,Y=0){let J=Math.pow(2,-Y),K=Math.floor(A.image.width*J),ot=Math.floor(A.image.height*J),pt=G!==null?G.x:0,xt=G!==null?G.y:0;mt.setTexture2D(A,0),k.copyTexSubImage2D(k.TEXTURE_2D,Y,0,0,pt,xt,K,ot),et.unbindTexture()},this.copyTextureToTexture=function(A,G,Y=null,J=null,K=0,ot=0){let pt,xt,bt,Pt,Yt,Zt,Ct,Jt,Ce,be=A.isCompressedTexture?A.mipmaps[ot]:A.image;if(Y!==null)pt=Y.max.x-Y.min.x,xt=Y.max.y-Y.min.y,bt=Y.isBox3?Y.max.z-Y.min.z:1,Pt=Y.min.x,Yt=Y.min.y,Zt=Y.isBox3?Y.min.z:0;else{let Vi=Math.pow(2,-K);pt=Math.floor(be.width*Vi),xt=Math.floor(be.height*Vi),bt=A.isDataArrayTexture?be.depth:A.isData3DTexture?Math.floor(be.depth*Vi):1,Pt=0,Yt=0,Zt=0}J!==null?(Ct=J.x,Jt=J.y,Ce=J.z):(Ct=0,Jt=0,Ce=0);let fe=Gi.convert(G.format),jt=Gi.convert(G.type),me;G.isData3DTexture?(mt.setTexture3D(G,0),me=k.TEXTURE_3D):G.isDataArrayTexture||G.isCompressedArrayTexture?(mt.setTexture2DArray(G,0),me=k.TEXTURE_2D_ARRAY):(mt.setTexture2D(G,0),me=k.TEXTURE_2D),et.activeTexture(k.TEXTURE0),et.pixelStorei(k.UNPACK_FLIP_Y_WEBGL,G.flipY),et.pixelStorei(k.UNPACK_PREMULTIPLY_ALPHA_WEBGL,G.premultiplyAlpha),et.pixelStorei(k.UNPACK_ALIGNMENT,G.unpackAlignment);let ke=et.getParameter(k.UNPACK_ROW_LENGTH),It=et.getParameter(k.UNPACK_IMAGE_HEIGHT),Nt=et.getParameter(k.UNPACK_SKIP_PIXELS),Ai=et.getParameter(k.UNPACK_SKIP_ROWS),Uc=et.getParameter(k.UNPACK_SKIP_IMAGES);et.pixelStorei(k.UNPACK_ROW_LENGTH,be.width),et.pixelStorei(k.UNPACK_IMAGE_HEIGHT,be.height),et.pixelStorei(k.UNPACK_SKIP_PIXELS,Pt),et.pixelStorei(k.UNPACK_SKIP_ROWS,Yt),et.pixelStorei(k.UNPACK_SKIP_IMAGES,Zt);let Ba=A.isDataArrayTexture||A.isData3DTexture,bs=G.isDataArrayTexture||G.isData3DTexture;if(A.isDepthTexture){let Vi=rt.get(A),Cr=rt.get(G),an=rt.get(Vi.__renderTarget),Nc=rt.get(Cr.__renderTarget);et.bindFramebuffer(k.READ_FRAMEBUFFER,an.__webglFramebuffer),et.bindFramebuffer(k.DRAW_FRAMEBUFFER,Nc.__webglFramebuffer);for(let Rr=0;Rr<bt;Rr++)Ba&&(k.framebufferTextureLayer(k.READ_FRAMEBUFFER,k.COLOR_ATTACHMENT0,rt.get(A).__webglTexture,K,Zt+Rr),k.framebufferTextureLayer(k.DRAW_FRAMEBUFFER,k.COLOR_ATTACHMENT0,rt.get(G).__webglTexture,ot,Ce+Rr)),k.blitFramebuffer(Pt,Yt,pt,xt,Ct,Jt,pt,xt,k.DEPTH_BUFFER_BIT,k.NEAREST);et.bindFramebuffer(k.READ_FRAMEBUFFER,null),et.bindFramebuffer(k.DRAW_FRAMEBUFFER,null)}else if(K!==0||A.isRenderTargetTexture||rt.has(A)){let Vi=rt.get(A),Cr=rt.get(G);et.bindFramebuffer(k.READ_FRAMEBUFFER,H),et.bindFramebuffer(k.DRAW_FRAMEBUFFER,z);for(let an=0;an<bt;an++)Ba?k.framebufferTextureLayer(k.READ_FRAMEBUFFER,k.COLOR_ATTACHMENT0,Vi.__webglTexture,K,Zt+an):k.framebufferTexture2D(k.READ_FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_2D,Vi.__webglTexture,K),bs?k.framebufferTextureLayer(k.DRAW_FRAMEBUFFER,k.COLOR_ATTACHMENT0,Cr.__webglTexture,ot,Ce+an):k.framebufferTexture2D(k.DRAW_FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_2D,Cr.__webglTexture,ot),K!==0?k.blitFramebuffer(Pt,Yt,pt,xt,Ct,Jt,pt,xt,k.COLOR_BUFFER_BIT,k.NEAREST):bs?k.copyTexSubImage3D(me,ot,Ct,Jt,Ce+an,Pt,Yt,pt,xt):k.copyTexSubImage2D(me,ot,Ct,Jt,Pt,Yt,pt,xt);et.bindFramebuffer(k.READ_FRAMEBUFFER,null),et.bindFramebuffer(k.DRAW_FRAMEBUFFER,null)}else bs?A.isDataTexture||A.isData3DTexture?k.texSubImage3D(me,ot,Ct,Jt,Ce,pt,xt,bt,fe,jt,be.data):G.isCompressedArrayTexture?k.compressedTexSubImage3D(me,ot,Ct,Jt,Ce,pt,xt,bt,fe,be.data):k.texSubImage3D(me,ot,Ct,Jt,Ce,pt,xt,bt,fe,jt,be):A.isDataTexture?k.texSubImage2D(k.TEXTURE_2D,ot,Ct,Jt,pt,xt,fe,jt,be.data):A.isCompressedTexture?k.compressedTexSubImage2D(k.TEXTURE_2D,ot,Ct,Jt,be.width,be.height,fe,be.data):k.texSubImage2D(k.TEXTURE_2D,ot,Ct,Jt,pt,xt,fe,jt,be);et.pixelStorei(k.UNPACK_ROW_LENGTH,ke),et.pixelStorei(k.UNPACK_IMAGE_HEIGHT,It),et.pixelStorei(k.UNPACK_SKIP_PIXELS,Nt),et.pixelStorei(k.UNPACK_SKIP_ROWS,Ai),et.pixelStorei(k.UNPACK_SKIP_IMAGES,Uc),ot===0&&G.generateMipmaps&&k.generateMipmap(me),et.unbindTexture()},this.initRenderTarget=function(A){rt.get(A).__webglFramebuffer===void 0&&mt.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?mt.setTextureCube(A,0):A.isData3DTexture?mt.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?mt.setTexture2DArray(A,0):mt.setTexture2D(A,0),et.unbindTexture()},this.resetState=function(){W=0,X=0,$=null,et.reset(),wn.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return gn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;let e=this.getContext();e.drawingBufferColorSpace=qt._getDrawingBufferColorSpace(t),e.unpackColorSpace=qt._getUnpackColorSpace()}};var Ju=Math.PI,se=Ju*2,Fi=Ju/180,mr=180/Ju,ft=(r,t,e)=>r<t?t:r>e?e:r,gr=r=>ft(r,0,1),he=(r,t,e)=>r+(t-r)*e,en=(r,t,e,i)=>he(r,t,1-Math.exp(-e*i));var $t=(r,t,e)=>{let i=gr((e-r)/(t-r));return i*i*(3-2*i)},Ul=(r,t)=>(r%t+t)%t,Ie=(r,t=2)=>String(Math.round(r)).padStart(t,"0"),Nl=r=>Ie(Math.floor(r/60))+":"+Ie(Math.floor(r)%60);function Fe(r){return()=>{r=r+1831565813|0;let t=Math.imul(r^r>>>15,1|r);return t^=t+Math.imul(t^t>>>7,61|t),((t^t>>>14)>>>0)/4294967296}}var ya=2048,Ze=ya+1,yn=24,$u=ya*yn,vr=$u/2;var _a=-400,Fl=16,Oi={x:-2380,z:3350,alt:22,length:2400},Mn={x1:-1620,x2:1930,z:6350,alt:62},em=[{x:-3370,z:4720,w:1160,h:860,alt:26},{x:2560,z:6390,w:1370,h:1220,alt:36},{x:8070,z:-5040,w:1580,h:980,alt:24},{x:-11550,z:-3940,w:880,h:1240,alt:39}],Ol=class{constructor(t,e=4){if(t.length!==Ze*Ze*e)throw Error("Invalid height field");let i=this.data=new Uint16Array(Ze*Ze);for(let n=0,s=0;n<i.length;n++,s+=e)i[n]=t[s]*256+t[s+1]}surface(t,e){if(Math.abs(t)>=vr||Math.abs(e)>=vr)return _a;let i=(t+vr)/yn,n=(e+vr)/yn,s=i|0,a=n|0,o=a*Ze+s,l=i-s,c=n-a,h=this.data;return he(he(h[o],h[o+1],l),he(h[o+Ze],h[o+Ze+1],l),c)/Fl+_a}at(t,e){return Math.max(0,this.surface(t,e))}range(t,e,i){let n=65535,s=0;for(let a=e;a<=e+i;a++){let o=a*Ze+t+i;for(let l=o-i;l<=o;l++){let c=this.data[l];c<n&&(n=c),c>s&&(s=c)}}return[n/Fl+_a,s/Fl+_a]}encode(t){return ft(Math.round((t-_a)*Fl),0,65535)}};function Bl(r){return globalThis.XFiles?.[r]??new URL("./assets/"+r,document.baseURI).href}var J1=r=>Bl(r+".png");async function im(){let r=Bl("foley.bin"),t=await fetch(r);if(!t.ok)throw Error("foley.bin \u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093\u3002");return t.arrayBuffer()}function $1(r,t){let e=new Ge(r);return e.flipY=!1,t&&(e.wrapS=e.wrapT=Xr),e.needsUpdate=!0,e}async function nm(r=()=>{}){let t=["elevation","terrain","normal","grain","wave","grove","crag","cumulus","blue","amber","squall","dawn"],e=0,i={};return await Promise.all(t.map(async n=>{let s=new Image;s.src=J1(n);try{await s.decode()}catch{throw Error(n+".png \u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093\u3002")}if(n==="elevation"){let a=document.createElement("canvas");a.width=a.height=Ze;let o=a.getContext("2d");o.drawImage(s,0,0);let l=o.getImageData(0,0,Ze,Ze).data;i.field=new Ol(l);let c=i[n]=new sr(new Uint8Array(l.buffer),Ze,Ze);c.minFilter=c.magFilter=Ne,c.needsUpdate=!0,a.width=a.height=1}else{let a=i[n]=$1(s,["grain","wave","grove","crag"].includes(n));(n==="crag"||n==="grove")&&(a.wrapS=a.wrapT=Fn,a.anisotropy=2)}r(++e/t.length)})),i}function Q1(){let r=document.createElement("canvas");r.width=r.height=256;let t=r.getContext("2d");t.translate(128,128),t.scale(10,10),t.fillStyle="#fff";for(let i of[-1,1]){t.save(),t.scale(i,1),t.beginPath(),t.moveTo(-.05,-10.6),t.quadraticCurveTo(.83,-8,.92,-5.06);for(let[n,s]of[[2.12,-3.51],[2.32,-1.36],[7,2.28],[7.09,3.43],[2.17,3.87],[4.82,7.07],[4.71,8.29],[1.91,7.61],[1.86,7.99],[.34,7.99],[-.02,8.66]])t.lineTo(n,s);t.closePath(),t.fill(),t.restore()}let e=new ar(r);return e.flipY=!1,e}var Qu=()=>({value:new b});function rm(){return{uShadeX:Qu(),uShadeZ:Qu(),uJet:Qu(),uJetSoft:{value:0},uJetAlpha:{value:0},uJetMark:{value:Q1()}}}function sm(r,t){if(r.uJetAlpha.value=0,!t.alive||t.agl>=325)return;let e=r.uSun.value,i=e.dot(t.up),n=Math.abs(i);n<.051||(r.uJet.value.copy(t.pos),r.uShadeX.value.copy(t.right).addScaledVector(t.up,-e.dot(t.right)/i).multiplyScalar(1/25.6),r.uShadeZ.value.copy(t.forward).addScaledVector(t.up,-e.dot(t.forward)/i).multiplyScalar(-1/25.6),r.uJetAlpha.value=.64*$t(.051,.18,n)*(1-$t(46,325,t.agl))*(1-.54*r.uStorm.value),r.uJetSoft.value=Math.min(5,Math.log2(2+Math.max(0,t.agl)*.142)))}var zl=`
uniform vec3 uShadeX,uShadeZ,uJet;
uniform float uJetAlpha,uJetSoft;
uniform sampler2D uJetMark;
float aircraftShade(vec3 pos) {
  if(uJetAlpha<.001||pos.y>=uJet.y)return 1.;
  vec3 d=pos-uJet;
  vec2 uv=vec2(dot(d,uShadeX),dot(d,uShadeZ));
  if(any(greaterThan(abs(uv),vec2(.5))))return 1.;
  float shadow=textureLod(uJetMark,uv+.5,uJetSoft).a;
  return 1.-shadow*uJetAlpha;
}
`;var kl=(r,t)=>r===2?1-$t(2030,3430,t):0,Gl=r=>(r+7)%18.5;var tv=r=>new b((r>>16)/255,(r>>8&255)/255,(r&255)/255),ev=[{id:"blue",name:"\u9752\u7A7A",horizon:11524599,top:535908,sea:408165,shelf:2210748,sun:[.63,.51,-.58],key:16775396,glow:16771514,ambient:9286369,haze:13429502,uv:[.92,.82,.47],fog:1,sunlight:1,clouds:1,dusk:0,cloudTop:16776954,cloudBottom:5271962},{id:"amber",name:"\u5915\u713C\u3051",horizon:16163198,top:1579844,sea:1582666,shelf:5601433,sun:[-.47,.116,-.88],key:16756840,glow:16758867,ambient:9539251,haze:16761232,uv:[.96,.87,.56],fog:1.12,sunlight:1.12,clouds:.8,dusk:1,cloudTop:16759153,cloudBottom:4798801},{id:"squall",name:"\u901A\u308A\u96E8",horizon:13683650,top:1055015,sea:731458,shelf:4759196,sun:[.72,.36,-.56],key:16771525,glow:16771256,ambient:7703980,haze:16774354,uv:[.944,.81,.51],fog:1.46,sunlight:.63,clouds:1.2,dusk:.5,cloudTop:14607333,cloudBottom:1912648},{id:"dawn",name:"\u671D\u713C\u3051",horizon:16303800,top:1453686,sea:1128294,shelf:4961990,sun:[.81,.19,.55],key:16767680,glow:16762250,ambient:9673947,haze:16767680,uv:[.943,.9,.11],fog:1.02,sunlight:1.15,clouds:.87,dusk:.68,cloudTop:16769229,cloudBottom:6512265}],kt=r=>({value:r}),Gn=`
uniform vec3 uHorizon, uHaze, uKey, uAmbient, uSun, uGlow;
uniform float uFog, uFlash, uStrength, uDusk, uTime;
varying vec3 vWorld;
float sq(float x) {return x*x;}
vec3 skyBase(float sunAngle) {
  float f=max(0.,sunAngle);
  return mix(uHorizon, uHaze, sq(sq(f))*.88) + uFlash*vec3(.39,.48,.69);
}
float mist(float dist) {
  float r=dist*uFog*.000048;
  return 1.-exp(-r*(.66+1.48*r));
}
vec3 air(vec3 color, vec3 ray, float dist) {
  vec3 fog=skyBase(dot(ray,uSun));
  return mix(color, fog, mist(dist));
}
`,Vl=class{constructor(t,e){this.assets=e;let i=this.u=rm();for(let n of["uTime","uFog","uFlash","uStrength","uDusk","uStorm","uQuality"])i[n]=kt(0);for(let n of["uHorizon","uHaze","uSun","uKey","uGlow","uAmbient","uTop","uSea","uShelf","uUv","uCloudTop","uCloudBottom"])i[n]=kt(new b);i.uSky=kt(null),i.uGrain=kt(e.grain),this.hemi=new oa(16777215,6645866,1.7),this.sun=new la(16777215,2.6),t.add(this.hemi,this.sun),this.set(0)}set(t){if(this.id===t)return;this.id=t;let e=this.theme=ev[t],i=this.u;for(let n of["horizon","haze","key","glow","ambient","sea","shelf","top","cloudTop","cloudBottom"])i["u"+n[0].toUpperCase()+n.slice(1)].value.copy(tv(e[n]));i.uSun.value.fromArray(e.sun).normalize(),i.uUv.value.fromArray(e.uv),i.uSky.value=this.assets[e.id],i.uSky.value.wrapS=Fn,i.uFog.value=e.fog,i.uStrength.value=e.sunlight,i.uDusk.value=e.dusk,i.uStorm.value=t===2?1:0,this.sun.position.copy(i.uSun.value).multiplyScalar(1e4),this.sun.color.setHex(e.key),this.hemi.color.setHex(e.ambient),this.hemi.groundColor.setHex(e.sea).lerp(new Ot(10986654),.45)}update(t,e){let i=this.u;i.uTime.value=t,i.uQuality.value=e;let n=0;if(this.id===2){let s=Gl(t);n=.38*(Math.exp(-s*11)+.6*Math.exp(-Math.abs(s-.23)*25))}i.uFlash.value=n,this.sun.intensity=2.42*this.theme.sunlight,this.hemi.intensity=1.8+n}};function am(r,t,e){let i=new Kt;i.setAttribute("position",new _t([-1,-1,0,3,-1,0,-1,3,0],3));let n=new Wt({uniforms:{...t.u,uInverse:kt(e.projectionMatrixInverse),uCamera:kt(e.matrixWorld)},depthWrite:!1,vertexShader:`
      uniform mat4 uInverse,uCamera;
      varying vec3 vDir;
      void main() {
        vDir=mat3(uCamera)*(uInverse*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,1.,1.);
      }`,fragmentShader:Gn+`
      uniform vec3 uTop,uUv;
      uniform sampler2D uSky;
      uniform float uStorm;
      varying vec3 vDir;
      void main() {
        vec3 d=normalize(vDir);
        float az=atan(d.x,-d.z)*.318309886;
        // The mirrored panorama is constant at both meridians. Fade it out
        // close to the zenith, where cylindrical mapping compresses detail.
        // Keep the image blend entirely above the edge of the ocean
        // mesh, including at altitude and while banking over a corner.
        float el=asin(clamp(d.y,-1.,1.)) + min(.056,cameraPosition.y*.0000061);
        vec2 uv=vec2(az+uUv.z+.022*sin(az*6.283+1.3),uUv.x-el*uUv.y);
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        dx.x-=2.*floor(dx.x*.5+.5);
        dy.x-=2.*floor(dy.x*.5+.5);
        vec3 sky=textureGrad(uSky,uv,dx,dy).rgb;
        sky=mix(sky,uTop,smoothstep(.84,1.4,el));
        float s=dot(d,uSun);
        vec3 glow=uGlow*(1.-uStorm*.76);
        float a=max(0.,1.-s);
        float corona=.017/(a+.043)+.00115/(a+.0016);
        sky+=glow*corona*(.45+.38*uDusk);
        sky=mix(sky,vec3(1.), (1.-smoothstep(.000115,.00017,a))*(1.-uStorm));
        sky+=uFlash*vec3(.64,.72,.96);
        sky=mix(skyBase(s),sky,smoothstep(.001,.099,el));
        gl_FragColor=vec4(sky,1.);
      }`}),s=new Ht(i,n);return s.frustumCulled=!1,s.renderOrder=100,r.add(s),s}var Ma=32,cs=Ma*yn,iv=[[1e3,2800,5200,9300,20500],[1600,3700,6900,12400,23900],[2200,4800,9600,16400,26800]],td=`
uniform sampler2D uElevation,uNormal,uGround,uGrain;
uniform float uQuality,uStorm;
vec2 mapUv(vec2 point) {return point/${(Ze*yn).toFixed(1)}+.5;}
float elevationAt(vec2 uv) {
  return dot(texture2D(uElevation,uv).rg,vec2(4080.,15.9375))-400.;
}
`,om=zl+`
float cloudShade(vec2 p) {
  vec2 uv=(p+uTime*vec2(-9.,4.))*vec2(.000048,.000062);
  float t=texture2D(uGrain,uv).x;
  return mix(.62-uStorm*.27,1.,smoothstep(.29,.57,t));
}
`;function nv(r,t){let e=new Di,i=[],n=[];for(let a=0;a<=r;a++)for(let o=0;o<=r;o++)if(i.push(o,0,a),a<r&&o<r){let l=a*(r+1)+o;n.push(l,l+r+1,l+1,l+1,l+r+1,l+r+2)}e.setAttribute("position",new _t(i,3)),e.setIndex(n);let s=new Mi(new Float32Array(t*2),2);return s.setUsage(_n),e.setAttribute("offset",s),e.instanceCount=0,e}function rv(r,t,e){let i={...t.u,uElevation:kt(r.elevation),uNormal:kt(r.normal),uGround:kt(r.terrain),uGrove:kt(r.grove),uCrag:kt(r.crag),uGrid:kt(e),uMorph:kt(new nt)};return new Wt({uniforms:i,vertexShader:td+`
      attribute vec2 offset;
      uniform float uGrid;
      uniform vec2 uMorph;
      varying vec3 vWorld;
      void main() {
        vec2 xz=offset+position.xz*uGrid;
        float y=elevationAt(mapUv(xz));
        float d=length(cameraPosition-vec3(xz.x,max(0.,y),xz.y));
        // Collapse odd samples onto their parent grid as the camera recedes.
        if(d>uMorph.x) {
          xz-=mod(position.xz,2.)*uGrid*smoothstep(uMorph.x,uMorph.y,d);
          y=elevationAt(mapUv(xz));
        }
        vWorld=vec3(xz.x,y,xz.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,fragmentShader:Gn+td+om+`
      uniform sampler2D uGrove,uCrag;
      void main() {
        vec3 delta=vWorld-cameraPosition;
        float d=length(delta);
        vec3 dir=delta/d;
        if(d*uFog>35100.) {
          gl_FragColor=vec4(skyBase(dot(dir,uSun)),1.);
          return;
        }
        vec2 uv=mapUv(vWorld.xz);
        vec3 encoded=texture2D(uNormal,uv).rgb;
        vec2 xz=encoded.rg*2.-1.;
        vec3 n=vec3(xz.x,sqrt(max(.001,1.-dot(xz,xz))),xz.y);
        vec3 base=texture2D(uGround,uv).rgb;
        float endDetail=uQuality<.5?7600.:11800.;
        if(d<endDetail) {
          vec2 grain=texture2D(uGrain,vWorld.xz*.00103).gb-.5;
          float detail=1.-smoothstep(endDetail*.39,endDetail,d);
          vec2 forestUv=(vWorld.xz+grain*29.)*.00135;
          vec2 cliffUv=vec2(vWorld.x*.81+vWorld.z*.63,vWorld.z*.81-vWorld.x*.63-vWorld.y*.76)*.0016;
          vec3 grove=texture2D(uGrove,forestUv,-.47).rgb;
          vec3 crag=texture2D(uCrag,cliffUv,-.37).rgb;
          float grass=smoothstep(.035,.095,base.g-base.r);
          float variation=mix(dot(crag,vec3(.65,1.,.54))-.96,grove.g*2.89-.99,grass);
          base=mix(base,base*.43+grove*vec3(.47,.56,.58),grass*.85*detail);
          base*=1.+(variation*.78+grain.x*.43+grain.y*.4)*detail;
        }
        if (uQuality>.5 && d<3000.) {
          vec3 micro=texture2D(uGrain,vWorld.xz*.008).rgb-.5;
          base*=1.+dot(micro,vec3(.18,.72,.42))*(1.-smoothstep(900.,3000.,d));
        }
        float shadow=cloudShade(vWorld.xz);
        float sun=max(0.,dot(n,uSun)*.85+.15);
        vec3 light=uAmbient*(.45+.24*n.y)+uKey*(sun*1.01*shadow*uStrength);
        vec3 color=base*light*encoded.b;
        color=mix(color,vec3(.28,.37,.49)*color.b,uStorm*.17);
        vec3 finalColor=air(color*aircraftShade(vWorld),dir,d);
        gl_FragColor=vec4(finalColor,1.);
      }`})}var Hl=class{constructor(t,e,i){this.tiles=[];for(let n=0;n<ya;n+=Ma)for(let s=0;s<ya;s+=Ma){let[a,o]=e.field.range(s,n,Ma);if(o<0)continue;let l=s*yn-vr,c=n*yn-vr,h=new b(l+cs/2,(Math.max(0,a)+o)/2,c+cs/2),u=new qe(h,Math.hypot(cs/2,cs/2,o-h.y)+10);this.tiles.push({x:l,z:c,center:h,sphere:u,low:Math.max(0,a),high:o})}this.levels=[];for(let n=0;n<5;n++){let s=nv(Ma>>n,this.tiles.length),a=rv(e,i,yn<<n),o=new Ht(s,a);o.frustumCulled=!1,o.renderOrder=10+n,t.add(o),this.levels.push({mesh:o,geo:s,morph:a.uniforms.uMorph.value,offset:s.getAttribute("offset")})}this.counts=[0,0,0,0,0]}update(t,e,i){let n=iv[i],s=t.position,a=this.counts;a.fill(0);let o=0;for(let l of this.tiles){if(!e.intersectsSphere(l.sphere))continue;let c=Math.max(0,Math.abs(l.center.x-s.x)-cs*.5),h=Math.max(0,Math.abs(l.center.z-s.z)-cs*.5),u=Math.max(0,s.y-l.high,l.low-s.y),p=Math.sqrt(c*c+h*h+u*u),d=0;for(;d<5&&p>=n[d];)d++;d!==5&&this.levels[d].offset.setXY(a[d]++,l.x,l.z)}for(let l=0;l<5;l++){let{mesh:c,geo:h,morph:u,offset:p}=this.levels[l],d=a[l];h.instanceCount=d,c.visible=d>0,d&&(u.set(n[l]*.79,n[l]),p.clearUpdateRanges(),p.addUpdateRange(0,d*2),p.needsUpdate=!0,o+=d*(h.index.count/3))}this.triangles=o}};function lm(r,t,e){let i=new Wt({uniforms:{...e.u,uElevation:kt(t.elevation),uWave:kt(t.wave)},vertexShader:`
      varying vec3 vWorld;
      void main() {
        vWorld=vec3(position.x,0.,-position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,fragmentShader:Gn+td+om+`
      uniform vec3 uSea,uShelf;
      uniform sampler2D uWave;
      void main() {
        vec3 delta=vWorld-cameraPosition;
        float dist=length(delta);
        vec3 view=delta/dist;
        if(dist*uFog>35100.) {
          gl_FragColor=vec4(skyBase(dot(view,uSun)),1.);
          return;
        }
        vec2 p=vWorld.xz;
        vec2 drift=uTime*vec2(.018,-.008);
        vec3 ripple=texture2D(uWave,p*.00084+drift*.24).rgb-.5;
        vec3 waves=texture2D(uWave,p*.0041+drift*.53).rgb-.5;
        vec2 n=ripple.rg*.47+waves.rg*.38;
        if(uQuality>.5 && dist<4400.) {
          n+=(texture2D(uWave,p.yx*.013-drift).rg-.5)*.36*(1.-smoothstep(1500.,4400.,dist));
        }
        n*=.8+uStorm*.63;
        vec3 normal=normalize(vec3(n.x,1.,n.y));
        float b=texture2D(uElevation,mapUv(p)).b;
        float depth=clamp(125.-b*159.375,0.,125.);
        float shoal=1.-smoothstep(1.,88.,depth+31.*ripple.b+16.*waves.b);
        vec3 water=mix(uSea,uShelf,shoal);
        float c=clamp(-dot(normal,view),0.,1.);
        float fresnel=pow(1.-c,4.);
        float shade=cloudShade(p);
        float light=smoothstep(-.5,.6,dot(normal,uSun));
        vec3 ocean=water*(.62+.46*shade*light+.11*waves.b+.12*ripple.b);
        vec3 sky=skyBase(dot(view,uSun));
        float swell=ripple.b*2.+waves.b;
        float edge=1.-smoothstep(.6,7.,depth+swell*3.);
        float wash=max(0.,sin(depth*1.3+swell*3.+uTime*1.25));
        float foam=edge*(.45+.42*wash)+smoothstep(.56,1.02,swell)*.23;
        ocean=mix(ocean,vec3(.82,.96,1.)*uAmbient,foam*.9);
        ocean=mix(ocean,sky,.038+.43*fresnel);
        ocean*=.98+n.y*.46+n.x*.36;
        vec3 reflectDir=reflect(view,normal);
        float spec=max(0.,dot(reflectDir,uSun));
        float s=pow(spec,86.)*.5+pow(spec,460.)*1.5;
        ocean+=uGlow*s*shade*uStrength*(.6+.55*fresnel);
        gl_FragColor=vec4(air(ocean*aircraftShade(vWorld),view,dist),1.);
      }`}),n=new Ht(new ei(17e4,17e4),i);return n.renderOrder=20,n.frustumCulled=!1,r.add(n),n}var Wl=class{constructor(t,e,i){this.light=i,this.list=[],this.active=[],this.sphere=new qe;let n=Fe(197856),s=(h,u,p,d,m,f)=>{this.list.push({x:h,y:u,z:p,w:d,h:d*(.41+n()*.13),atlas:m,alpha:f,seed:n(),dist:0,opacity:0})};for(let h=0;h<245;h++){let u=(n()-.5)*51e3,p=(n()-.5)*51e3,d=h<113,m=d?2350+n()*4280:800+n()*1520,f=d?2300+n()*1680:720+n()*710;Math.abs(u)<1650&&p>-4400&&p<8400||(s(u,f,p,m,d?h%3:1+h%3,d?.96:.79),d&&h%2===0&&s(u+m*.2,f-m*.12,p-m*.07,m*.68,3,.84))}let a=new ei(1,1),o=this.geo=new Di;o.setAttribute("position",a.attributes.position),o.setAttribute("uv",a.attributes.uv),o.setIndex(a.index),this.origin=new Mi(new Float32Array(this.list.length*4),4),this.params=new Mi(new Float32Array(this.list.length*4),4);for(let[h,u]of[["origin",this.origin],["params",this.params]])o.setAttribute(h,u.setUsage(_n));let l=new Wt({uniforms:{...i.u,uAtlas:kt(e.cumulus)},depthWrite:!1,transparent:!0,vertexShader:`
        attribute vec4 origin,params;
        uniform vec3 uSun;
        varying vec2 vUv;
        varying vec3 vShade;
        varying float vAlpha;
        void main(){
          vec3 toEye=normalize(cameraPosition-origin.xyz);
          vec3 right=normalize(vec3(toEye.z,0.,-toEye.x));
          vec3 up=cross(toEye,right);
          vec3 world=origin.xyz+right*(position.x*origin.w)+up*(position.y*params.x);
          float face=step(0.,dot(right,uSun));
          vec2 atlas=vec2(mod(params.y,2.),floor(params.y*.5));
          vUv=(atlas+vec2(mix(1.-uv.x,uv.x,face),1.-uv.y))*.5;
          vShade=vec3(uv.y,params.w,dot(-toEye,uSun));
          vAlpha=params.z;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,fragmentShader:`
        varying vec2 vUv;
        varying vec3 vShade;
        varying float vAlpha;
        uniform sampler2D uAtlas;
        uniform vec3 uCloudTop,uCloudBottom,uHorizon,uGlow;
        uniform float uFlash;
        void main() {
          vec4 src=texture2D(uAtlas,vUv);
          float value=smoothstep(.45,.99,src.r*.82+src.g*.18);
          vec3 col=mix(uCloudBottom,uCloudTop,value*.86+.14*vShade.x);
          float rim=pow(max(vShade.z,0.),8.)*(1.-src.a)*.86;
          col+=uGlow*rim+vec3(.65,.79,.98)*uFlash;
          col=mix(col,uHorizon,vShade.y);
          vec2 local=abs(fract(vUv*2.)-.5);
          float edge=1.-smoothstep(.466,.5,max(local.x,local.y));
          gl_FragColor=vec4(col,src.a*vAlpha*edge);
        }`}),c=this.mesh=new Ht(o,l);c.frustumCulled=!1,c.renderOrder=1,t.add(c)}update(t,e,i,n){let{active:s,list:a,sphere:o}=this,l=[12800,16300,18800][i],c=t.position,h=1250*Math.sin(n*.006);s.length=0;let u=this.light.theme.clouds,p=0;for(let d of a){let m=d.x+h;o.center.set(m,d.y,d.z),o.radius=d.w*.58;let f=o.center.distanceTo(c);if(f>l||(p=Math.max(p,$t(d.w*.29,0,f)),!e.intersectsSphere(o)))continue;let x=1-$t(l*.67,l,f),g=$t(.32,.89,f/d.w),v=d.alpha*x*g*u;v<.015||(d.dist=f,d.opacity=Math.min(1,v),s.push(d))}s.sort((d,m)=>m.dist-d.dist);for(let d=0;d<s.length;d++){let m=s[d];this.origin.setXYZW(d,m.x+h,m.y,m.z,m.w),this.params.setXYZW(d,m.h,m.atlas,m.opacity,Math.min(.67,m.dist*4e-5))}if(this.mesh.visible=s.length>0,this.geo.instanceCount=s.length,s.length)for(let d of[this.origin,this.params])d.clearUpdateRanges(),d.addUpdateRange(0,s.length*4),d.needsUpdate=!0;this.inside=p}};var Bi=(r,t)=>[r[0]+t[0],r[1]+t[1],r[2]+t[2]],hs=(r,t)=>[r[0]-t[0],r[1]-t[1],r[2]-t[2]],us=(r,t)=>[r[0]*t,r[1]*t,r[2]*t],ed=(r,t,e)=>Bi(r,us(hs(t,r),e)),Xl=(r,t)=>[r[1]*t[2]-r[2]*t[1],r[2]*t[0]-r[0]*t[2],r[0]*t[1]-r[1]*t[0]],jl=r=>us(r,1/(Math.hypot(...r)||1)),id=[0,1,0],ii=class{constructor(){Ts(this,"position",[]);Ts(this,"normal",[]);Ts(this,"paint",[]);Ts(this,"index",[])}vertex(t,e,i,n=0,s=1){let a=this.position.length/3;return this.position.push(...t),this.normal.push(...e),this.paint.push((i>>16&255)/255*s,(i>>8&255)/255*s,(i&255)/255*s,n),a}face(t,e,i=0,n=null){let[s,a,o]=t;n=n||jl(Xl(hs(a,s),hs(o,s)));let l=this.position.length/3;for(let c of t)this.vertex(c,n,e,i);for(let c=2;c<t.length;c++)this.index.push(l,l+c-1,l+c)}box(t,e,i,n,s,a,o,l=0,c=o){let h=n/2,u=s/2,p=a/2,d=[t-h,e-u,i-p],m=[t+h,e-u,i-p],f=[t+h,e-u,i+p],x=[t-h,e-u,i+p],g=[t-h,e+u,i-p],v=[t+h,e+u,i-p],_=[t+h,e+u,i+p],M=[t-h,e+u,i+p];this.face([d,g,v,m],o,l),this.face([m,v,_,f],o,l),this.face([f,_,M,x],o,l),this.face([x,M,g,d],o,l),this.face([d,m,f,x],o,l),this.face([g,M,_,v],c,l)}pipe(t,e,i,n,s,a=0,o=8,l=!0){let c=jl(hs(e,t)),h=jl(Xl(c,Math.abs(c[1])>.95?[0,0,1]:id)),u=Xl(c,h),p=[],d=[];for(let m=0;m<o;m++){let f=m*se/o,x=Bi(us(h,Math.cos(f)),us(u,Math.sin(f)));p.push(Bi(t,us(x,i))),d.push(Bi(e,us(x,n)))}this.skin([p,d],s,a),l&&(i>0&&this.face(p.reverse(),s,a),n>0&&this.face(d,s,a))}skin(t,e,i=0,n=!0){let s=t[0].length,a=this.position.length/3;for(let o=0;o<t.length;o++){let l=t[o],c=t[o-1]||l,h=t[o+1]||l;for(let u=0;u<s;u++){let p=l[u-1]||(n?l[s-1]:l[0]),d=l[u+1]||(n?l[0]:l[s-1]),m=jl(Xl(hs(d,p),hs(h[u],c[u])));if(this.vertex(l[u],m,typeof e=="function"?e(o,u):e,i),o===0||!n&&u===s-1)continue;let f=a+(o-1)*s,x=f+u,g=f+(u+1)%s;this.index.push(x,g,x+s,g,g+s,x+s)}}}ellipsoid(t,e,i,n=0,s=12,a=6){let o=[];for(let l=0;l<=a;l++){let c=(l/a-.5)*(Math.PI-1e-4),h=[];for(let u=0;u<s;u++){let p=se*u/s;h.push(Bi(t,[e[0]*Math.cos(p)*Math.cos(c),e[1]*Math.sin(p)*Math.cos(c),e[2]*Math.sin(c)]))}o.push(h)}this.skin(o,i,n)}build(){let t=new Kt;return t.setAttribute("position",new _t(this.position,3)),t.setAttribute("normal",new _t(this.normal,3)),t.setAttribute("paint",new _t(this.paint,4)),t.setIndex(this.index),t.computeBoundingSphere(),t}};var bi=Fe(5160137),Sa=[-781,1024],rd=em.map(r=>{let t=[],e=[],i=Math.floor(r.w/116),n=Math.floor(r.h/122),s=Fe(8751+Math.abs(r.x));for(let a=0;a<n;a++)for(let o=0;o<i;o++){let l=(o+.5)/i-.5,c=(a+.5)/n-.5,h=r.x+l*r.w,u=r.z+c*r.h,p=bi()+Math.max(0,.59-Math.hypot(l,c)),d=Math.hypot(l,c),m=d<.389||d<.453+s()*.135,f=m&&s()<.074+Math.max(0,d-.28)*.31;e.push({x:h,z:u,active:m,greenspace:f,dense:d<.341});let x=p>1.04?1:2;for(let g=0;g<x;g++){if(x===2&&bi()<.17)continue;let v=x===1?34+bi()*39:26+bi()*15,_=30+bi()*47,M=x===1?67+bi()*bi()*149:12+bi()*31,T=h+(x===1?0:(g-.5)*49)+bi()*6-3,y=u+bi()*13-6,E={x:T,z:y,w:v,d:_,h:M,style:Math.floor(bi()*6),aerial:bi()>.75};m&&!f&&t.push(E)}}return{...r,nx:i,nz:n,towers:t,lots:e}}),sd=Array.from({length:7},(r,t)=>({x:Oi.x-209,z:Oi.z-930+t*202,w:104,h:20,d:131})),ql={x:Oi.x-179,z:Oi.z+521,w:39,h:79,d:39};function nd(r,t,e){return Math.abs(r-e.x)<e.w/2+4&&Math.abs(t-e.z)<e.d/2+4}function Yl(r,t,e){if(Math.abs(t-Mn.z)<30&&r>=Mn.x1&&r<=Mn.x2){if(Sa.some(i=>Math.abs(i-r)<18)&&Math.abs(t-Mn.z)>12)return 313;if(e>=Mn.alt-13)return Mn.alt+2}if(Math.abs(r-Oi.x)<300&&Math.abs(t-Oi.z)<1210){if(nd(r,t,ql))return Oi.alt+ql.h;if(sd.some(i=>nd(r,t,i)))return Oi.alt+21}for(let i of rd)if(!(Math.abs(r-i.x)>i.w/2+10||Math.abs(t-i.z)>i.h/2+10)){for(let n of i.towers)if(nd(r,t,n))return i.alt+n.h}return 0}var oi=15131601,Zl=8820125,ba=10986648,nn=5264994,Vn=14106915;var Kl=4277839;var sv=1,av=2,Jl=3,ov=[7113631,13946048,11708579,8891581,13680810,5400441],lv=[8490639,12956842,10460548,10857903,12420715,6780024];function Sn(r,t,e,i,n,s,a,o=0){r.face([[t-n/2,e,i-s/2],[t-n/2,e,i+s/2],[t+n/2,e,i+s/2],[t+n/2,e,i-s/2]],a,o,id)}function cm(r,t){let e=new ii,i=r.alt,n=Fe(3451+Math.abs(r.x));if(t){let s=r.w/r.nx,a=r.h/r.nz;for(let o=0;o<r.lots.length;o++){let{x:l,z:c,active:h,greenspace:u,dense:p}=r.lots[o];if(h){!u&&p&&Sn(e,l,i+.36,c,s-12,a-12,n()<.6?9473923:8750711);for(let d of[-1,1]){if(d===1||!o||o%r.nx===0||!r.lots[o-1].active){let m=l+s*.5*d;Sn(e,m,i+.74,c,13,a+12,Kl),Sn(e,m,i+.91,c,.93,a-27,12368519)}if(d===1||!r.lots[o-r.nx]?.active){let m=c+a*.5*d;Sn(e,l,i+1.07,m,s-12,13,Kl),Sn(e,l,i+1.24,m,s-24,.82,12828553)}}}if(u||!h){let d=4+Math.floor(n()*6);for(let m=0;m<d;m++){let f=l+(n()-.5)*s*.78,x=c+(n()-.5)*a*.78,g=5+n()*8,v=n()<.6?5143609:3171650,_=[f,i+g*1.92,x],M=[[f-g,i,x],[f,i,x+g],[f+g,i,x],[f,i,x-g]];for(let T=0;T<4;T++)e.face([M[T],M[(T+1)%4],_],v)}}}}for(let{x:s,z:a,w:o,h:l,d:c,style:h,aerial:u}of r.towers){if(!t&&l<51)continue;let p=ov[h];t&&(Sn(e,s,i+.51,a,o+13,c+12,8750982),Sn(e,s-4,i+.66,a+4,o+9,c+9,4540737)),e.box(s,i+l/2-4,a,o,l+8,c,p,t?sv:0,lv[h]),t&&(l>76&&e.box(s,i+l-3,a,o+.66,6,c+.66,oi),(l>42||h%2===0)&&e.box(s+2,i+l+2,a-4,o*.41,5,c*.44,h%2?Zl:oi),l>56&&(e.box(s,i+7,a,o+4,12,c+4,4936544,0,ba),h%3===1&&e.box(s+o*.29,i+l+2,a+c*.31,8,7,8,nn)),u&&l>84&&(e.pipe([s,i+l,a],[s,i+l+28,a],1.68,.62,nn,0,5),e.box(s,i+l+28,a,1.95,1.95,1.95,Vn,Jl)))}return e.build()}function hm(r){let t=new ii,{x:e,z:i,alt:n,length:s}=Oi,a=(l,c,h,u,p,d=.73,m=0)=>Sn(t,e+l,n+d,i+c,h,u,p,m);a(0,0,78,s,Kl),a(-129,0,27,s-180,nn),a(-186,-282,171,1530,ba);for(let l of[-1,1])if(a(l*35,0,1.64,s-26,oi,1.33),a(-65,l*1070,121,26,nn,.66),r){a(-65,l*403,122,31,nn,.67);for(let c=0;c<12;c++)a((c-5.5)*5,l*1134,3.54,48,oi,1.32);for(let c of[-1,1]){a(c*17,l*884,8,47,oi,1.33);for(let h=0;h<4;h++)a(c*17,l*(599-h*43),6,22,oi,1.33)}for(let c=0;c<35;c++)a(l*40,(c-17)*67,2.43,3.11,16773046,1.58,av)}for(let l=0;l<=30;l++)a(0,(l-15)*65,2.7,29,oi,1.29);for(let l of sd)if(t.box(l.x,n+9,l.z,l.w,24,l.d,9870490,0,oi),r){for(let c of[-1,1])t.box(l.x+52,n+9.1,l.z+c*29,1,16,52,nn);t.box(l.x,n+22,l.z,15,3.5,l.d,Zl)}let o=ql;if(t.box(o.x,n+26,o.z,21,62,21,oi),t.box(o.x,n+56,o.z,35,6,35,nn),t.box(o.x,n+66,o.z,32,14,32,2179931),t.box(o.x,n+75,o.z,39,4,39,oi),t.pipe([o.x,n+74,o.z],[o.x,n+101,o.z],1.6,.93,nn,0,5),t.box(o.x,n+101,o.z,3,4,3,Vn,Jl),r){t.ellipsoid([e-206,n+31,i+795],[16,16,16],15067114,0,12,8),t.box(e-206,n+11,i+795,19,25,19,Zl);for(let l=0;l<7;l++)t.box(e-188,n+8,i+902+l*35,72,16,25,l%3===0?Zl:ba),t.box(e-187,n+17,i+902+l*35,72,3,26,nn);for(let l=0;l<4;l++)t.pipe([e-271,n+29*l,i+1054],[e-271,n+29*(l+1),i+1054],5-l*.81,4.19-l*.81,l%2===0?Vn:oi,0,6);t.box(e-271,n+117,i+1054,4,5,4,Vn,Jl)}return t.build()}function um(r){let t=new ii,{x1:e,x2:i,z:n,alt:s}=Mn,a=i-e,o=(e+i)/2;t.box(o,s-4,n,a,8,48,Vn,0,Kl),Sn(t,o,s+1,n,a,2.9,oi);for(let l of Sa){for(let c of[-1,1])t.box(l,148,n+21*c,26,330,15,Vn),t.box(l,9,n+21*c,49,23,37,ba),t.box(l,314,n+21*c,5,4,5,16737857,Jl);for(let c of[45,188,281])t.box(l,c,n,23,17,49,Vn)}for(let l of[-21,21]){t.box(o,s+1,n+l,a,3,3,15326931);for(let c=0;c<3;c++){let h=[e,...Sa][c],u=[...Sa,i][c],p=r?36:11,d=null;for(let m=0;m<=p;m++){let f=m/p,x=c===0?f*f:c===2?(1-f)*(1-f):Math.pow(2*f-1,2),g=c===1?111+192*x:62+241*x,v=[he(h,u,f),g,n+l];d&&t.pipe(d,v,r?2.56:4.2,r?2.56:4.2,15102284,0,4,!1),r&&g>63&&t.box(v[0],(g+s)/2,v[2],1.57,g-s,1.57,9134926),d=v}}}for(let l of[e+286,i-267])t.box(l,25,n,31,65,32,ba);return t.build()}function cv(r,t,e=1){let i=new ii,n=(o,l,c)=>[r+o*e,l*e,t+c*e],s=[n(-13,12,98),n(13,12,98),n(16,12,-58),n(0,12,-106),n(-16,12,-58)],a=[n(-10,-2,96),n(10,-2,96),n(12,-2,-55),n(0,-2,-93),n(-12,-2,-55)];for(let o=0;o<5;o++)i.face([s[o],s[(o+1)%5],a[(o+1)%5],a[o]],3157556);i.face(s,7034950);for(let o=0;o<6;o++)for(let l=0;l<4;l++)i.box(...n((l-1.5)*6.5,18,-55+o*20),6*e,12*e,18*e,[9979698,12162407,5864327,14077103][(o*3+l)%4]);i.box(...n(0,21,70),21*e,18*e,21*e,oi),i.box(...n(0,31,70),29*e,4*e,16*e,nn),i.box(...n(0,34,70),31*e,1.5*e,17*e,oi),i.box(...n(0,34,87),9*e,12*e,8*e,Vn);for(let o of[-1,1])i.face([n(0,.68,-101),n(19*o,.75,-56),n(30*o,.71,126),n(14*o,.82,55)],13032419);return i.build()}var hv=`
attribute vec4 paint;
varying vec3 vWorld,vN;
varying vec4 vPaint;
void main() {
  vPaint=paint;
  vN=normal;
  vWorld=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`,uv=Gn+zl+`
varying vec4 vPaint;
varying vec3 vN;
void main() {
  vec3 ray=vWorld-cameraPosition;
  float d=length(ray);
  ray/=d;
  vec3 n=normalize(vN);
  if(dot(n,ray)>0.)n=-n;
  float sun=max(0.,dot(n,uSun));
  vec3 base=vPaint.rgb;
  vec3 color=base*(uAmbient*(.39+.22*n.y)+uKey*sun*.78*uStrength);
  if (vPaint.a>1.5) {
    color=mix(base*.77,base*1.63,vPaint.a>2.5?step(.38,sin(uTime*6.)):.74);
  } else if (vPaint.a>.5 && abs(n.y)<.4 && d<4800.) {
    vec2 uv=vec2(vWorld.x+vWorld.z,vWorld.y)*vec2(.187,.235);
    float windowMask=smoothstep(.06,.18,fract(uv.x))*smoothstep(.16,.33,fract(uv.y));
    float phase=fract(sin(dot(floor(uv),vec2(.12,12.42)))*857.7);
    vec3 glass=mix(vec3(.064,.152,.207),uHorizon,.21+.35*max(0.,ray.y));
    glass+=vec3(1.,.7,.27)*uDusk*step(.74,phase);
    color=mix(color,glass,windowMask*(1.-smoothstep(1700.,4800.,d)));
  }
  gl_FragColor=vec4(air(color*aircraftShade(vWorld),ray,d),1.);
}`,$l=class{constructor(t,e){let i=new Wt({uniforms:e.u,vertexShader:hv,fragmentShader:uv,side:ce});this.sets=[];let n=(s,a,o,l)=>{let c=new Ht(s,i);c.renderOrder=2,t.add(c),this.sets.push({base:s,fine:a,range:o,far:l,mesh:c})};for(let s of rd)n(cm(s,!1),cm(s,!0),5550,14600);n(hm(!1),hm(!0),5100,13200),n(um(!1),um(!0),5300,17e3);for(let[s,a,o]of[[-685,1990,.96],[445,3850,1.09],[95,753,.69],[-9484,3203,.78]])n(cv(s,a,o),null,0,8600)}update(t,e){let i=[.66,1,1.31][e];for(let n of this.sets){let{mesh:s,base:a,fine:o,range:l,far:c}=n,h=a.boundingSphere.center.distanceTo(t.position);s.visible=h<c,s.geometry=o&&h<l*i?o:a}}};var Ql=class{constructor(t,e,{msaa:i=!0}={}){this.canvas=t,this.assets=e;let n=this.renderer=new Ll({canvas:t,antialias:i,alpha:!1,powerPreference:"high-performance",stencil:!1});n.setClearColor(8895963),n.info.autoReset=!1;let s=this.scene=new ir,a=this.camera=new Ue(58,16/9,1.25,108e3);this.frustum=new Li,this.vp=new Lt,this.light=new Vl(s,e),am(s,this.light,a),this.land=new Hl(s,e,this.light),lm(s,e,this.light),this.clouds=new Wl(s,e,this.light),this.ports=new $l(s,this.light),this.resize(innerWidth,innerHeight,900),this.quality=1}resize(t,e,i){let n=Math.min(devicePixelRatio,i/Math.max(1,e),i*2.12/Math.max(1,t)),s=Math.max(4,Math.round(t*n/2)*2),a=Math.max(4,Math.round(e*n/2)*2);(s!==this.canvas.width||a!==this.canvas.height)&&this.renderer.setSize(s,a,!1),this.camera.aspect=t/Math.max(1,e),this.camera.updateProjectionMatrix()}frame(t,e=0){let{camera:i,scene:n,light:s,quality:a,frustum:o,renderer:l}=this;s.set(e),s.update(t,a),i.updateMatrixWorld(!0),this.vp.multiplyMatrices(i.projectionMatrix,i.matrixWorldInverse),o.setFromProjectionMatrix(this.vp),this.land.update(i,o,a),this.clouds.update(i,o,a,t),this.ports.update(i,a),l.info.reset(),l.render(n,i)}stats(){let{render:t,memory:e}=this.renderer.info;return{resolution:[this.canvas.width,this.canvas.height],calls:t.calls,triangles:t.triangles,land:this.land.triangles,tiles:[...this.land.counts],clouds:this.clouds.active.length,geometry:e.geometries,textures:e.textures}}};var fm=13752799,dv=1125970,pv=16730147,mm=[{name:"\u84BC\u7FFC",code:"AZURE",body:fm,stripe:pv,spine:dv,trim:6522275,glass:11891769},{name:"\u591C\u9DF9",code:"NIGHT",body:3753299,stripe:5039615,spine:1055017,trim:6451587,glass:5870765},{name:"\u98DB\u71D5",code:"BLAZE",body:13447204,stripe:16766328,spine:5379882,trim:16153152,glass:10902061}],gm={body:6318706,stripe:16729408,spine:4204083,trim:2434612,glass:11887169},vm={body:2237227,stripe:16761691,spine:9903647,trim:12030049,glass:11691048},dm=1450033,tc=528155,ad=7502212,rn=3752788,Ke=1,fv=2,od=3,Ta=4,ye=5,mv=6,pm=(r,t)=>Math.sign(r)*Math.pow(Math.abs(r),t),xr=(r,t,e,i,n,s,a=1)=>Array.from({length:r},(o,l)=>{let c=se*l/r;return[t+n*pm(Math.cos(c),a),i+s*pm(Math.sin(c),a),e]});function xm(r,t=0,e=!1){let i=t===0,n=t<=1,s=t<=2,a=new ii,o=new ii,{body:l,stripe:c,spine:h,trim:u}=r,p=[28,14,8,4][t],d=(v,_,M,T=0,y=p)=>{let E=_.map(([D,L,I,B,O])=>xr(y,v,D,L,I,B,O));return a.skin(E,M,T),E},m=(v,_,M,T,y=ye)=>a.pipe(v,_,M,M,T,y,5,!1);if(!s){let v=[0,.15,-10],_=[0,.1,8],M=[0,1.2,-3],T=[0,-1,1];for(let y of[-1,1]){let E=[2*y,.2,-1],D=[1.94*y,0,7];a.face([v,E,M],l,ye),a.face([v,E,T],l,ye),a.face([E,M,_,D],h,ye),a.face([E,T,_,D],l,ye),a.face([E,[7.05*y,0,2.1],[7.05*y,0,3.33],[y*1.8,0,3.9]],l,ye),a.face([[1.7*y,0,4.2],[2.9*y,3.3,6.73],[3*y,3.3,8],[2*y,0,7.8]],h,ye),a.face([[y*1.53,0,4.1],[4.83*y,-.1,7.32],[4.55*y,0,8.47],[y,0,7.58]],l,ye),a.face([[y*.46,-.6,8],[y*1.7,-.5,8],[y*1.1,.5,8]],16750168,Ta)}return{hull:a.build()}}let f=[[-10.3,.03,.023,.023],[-9.64,.06,.251,.23],[-8.55,.04,.53,.48],[-7.35,0,.705,.675],[-6.05,-.01,.81,.79],[-4.7,-.01,1.04,.87,.78],[-3.45,-.03,.95,.93,.8],[-2,.01,1.61,.94,.67],[-.15,.06,1.98,.89,.66],[2.4,.051,1.97,.777,.66],[4.1,.08,1.83,.66,.68],[5.35,.04,1.53,.56,.7],[6.48,.07,1.04,.412,.8],[7.5,.05,.38,.25],[8.35,0,.16,.128],[8.7,0,.01,.01]],x=n?f:f.filter((v,_)=>[0,3,5,8,10,12,15].includes(_));d(0,x,(v,_)=>{let M=x[v][0],T=Math.sin(se*_/p);return M<-7.36?9873074:M<-7.3?10990528:T>(M>0?.63:.36)&&M<7.6?h:l}),n&&(d(0,[[-7.45,0,.704,.671],[-7.408,0,.709,.675]],rn,ye),d(0,[[-10.86,.03,.009,.009],[-10.2,.03,.041,.041]],ad,Ke,8),d(0,[[-4,.59,.72,.4],[-2.14,.63,.879,.58],[.63,.6,.885,.53],[2.95,.55,.715,.37],[5.65,.41,.37,.26],[7.23,.247,.16,.1]],h));let g=[[-7.11,.64,.064,.085],[-6.61,.668,.414,.344],[-5.91,.715,.61,.649],[-5.18,.743,.715,.893],[-4.44,.761,.762,.982],[-3.63,.763,.772,.968],[-2.92,.759,.735,.79],[-2.12,.719,.635,.485],[-1.72,.67,.54,.29]];if(n){d(0,[[-7.41,.57,.07,.095],[-6.73,.59,.495,.257],[-5.61,.646,.78,.359],[-4.32,.65,.855,.39],[-2.58,.72,.862,.427],[-1.19,.7,.84,.418]],h);let v=g.map(([_,M,T,y])=>xr(p,0,_,M,T,y));o.skin(v,r.glass,fv);for(let[_,M,T,y]of[g[2],g[6]])d(0,[[_-.057,M,T+.018,y+.014],[_+.052,M,T+.027,y+.036]],dm,Ke);if(i){a.box(0,1.02,-3.87,.68,.78,.43,tc,ye),a.box(0,1.339,-3.91,.48,.34,.38,rn,ye),a.ellipsoid([0,1.095,-4.44],[.366,.311,.29],5592640,ye),a.ellipsoid([0,1.403,-4.54],[.24,.251,.23],14144188,ye),a.ellipsoid([0,1.412,-4.66],[.231,.151,.179],1187893,Ke),a.ellipsoid([0,1.276,-4.72],[.123,.108,.12],4538684,ye),a.ellipsoid([0,1.02,-5.64],[.49,.17,.39],tc,ye);for(let _ of[-1,1])m([.29*_,1.07,-4.53],[.178*_,1.02,-4.96],.087,5328696),m([.18*_,1.217,-4.31],[.15*_,1.01,-4.75],.035,9930079)}}else d(0,[g[0],g[3],g[5],g[8]],r.glass,Ke);for(let v of[-1,1]){let _=v*1.065;if(n){let E=[xr(p,1.64*v,-3.38,-.489,.689,.636,.38),xr(p,1.485*v,-2.76,-.433,.818,.743,.39),...[[-.89,-.25,1.07,.81,.54],[1.87,-.17,1.071,.9,.74],[4.4,-.103,1.029,.936,.89],[5.51,-.088,.96,.928],[6.12,-.078,.877,.839]].map(([z,W,X,$,ht])=>xr(p,_,z,W,X,$,ht))];for(let z of E[0])z[2]-=.38*(z[1]+.489),z[0]+=.28*v*(z[1]+.489);a.skin(E,l);let D=E[0],L=D.map(z=>ed([1.64*v,-.489,-3.82],z,.876));a.skin([D,L],u,Ke);let I=L.map(z=>Bi(ed([1.64*v,-.47,-3.5],z,.88),[0,0,.54]));a.skin([L,I],3424337,ye),a.face(I,tc,ye);let O=d(_,[[5.82,-.08,.927,.89],[5.923,-.08,.943,.92],[6.17,-.08,.884,.866],[6.69,-.08,.888,.867],[6.82,-.08,.855,.859],[7.05,-.08,.845,.839],[7.92,-.08,.759,.748],[8.009,-.08,.741,.739]],(z,W)=>z===0||z===1||z===4||z===7?rn:W%2?10195333:7695719,Ke),j=xr(p,_,8.007,-.08,.683,.683),H=xr(p,_,7.55,-.08,.563,.563);if(a.skin([O.at(-1),j,H],5325114,Ke),a.face(H,16747571,Ta),i){for(let z=0;z<p;z+=2){let W=se*z/p,X=se*(z+1.78)/p,$=(ht,wt,vt)=>[_+Math.cos(ht)*vt,-.08+Math.sin(ht)*vt,wt];a.face([$(W,6.86,.869),$(X,6.86,.869),$(X,7.98,.766),$(W,7.98,.766)],z%4?9338993:10523784,Ke),m($(W,6.81,.873),$(W+.03,7.944,.777),.016,rn,Ke),m($(W,7.57,.565),$(W,7.63,.201),.025,16764784,Ta)}d(_,[[7.57,-.08,.23,.23],[7.87,-.08,.03,.03]],16775642,Ta,12)}}else{let E=d(_,[[-3.31,-.3,.885,.66,.4],[2.41,-.13,1,.96],[6.21,-.08,.86,.85],[7.98,-.08,.76,.76]],l);a.face(E[0],tc,ye),a.face(E.at(-1),16755265,Ta)}let M=(E,D,L=0)=>{let I=E.map(([B,O,j,H,z])=>{let W=(X,$)=>[B*v,O+$*z,he(j,H,X)];return n?[W(0,0),W(.09,.61),W(.37,1),W(.77,.58),W(1,0),W(.8,-.42),W(.33,-.61),W(.05,-.32)]:[W(0,0),W(.38,1),W(1,0),W(.44,-.8)]});a.skin(I,D,L),a.face(I.at(-1),D,L)};if(M([[.74,.09,-6.04,3.7,.44],[1.48,.125,-4.35,3.96,.433],[2.014,.117,-2.8,3.91,.26],[2.65,.09,-1.14,3.86,.178],[6.97,-.112,e?1.96:2.42,3.36,.077]],l),M([[1.42,-.09,3.36,7.83,.186],[2.1,-.05,4.02,8.26,.127],[4.816,-.219,7.08,8.425,.047]],l),n){for(let[E,D,L]of[[2.44,6.96,c]]){let I=(B,O,j=0)=>{let H=(B-2.65)/4.32,z=he(-1.14,e?1.96:2.42,H),W=he(3.86,3.36,H),X=he(.09,-.112,H)+he(.178,.077,H)*(1-Math.abs(.37-O)*1.05);return[v*B,X+.021+j,he(z,W,O)]};a.face([I(E,.29),I(E,.37),I(D,.37),I(D,.29)],L,ye,[0,1,0]),a.face([I(E,.37),I(E,.46),I(D,.46),I(D,.37)],L,ye,[0,1,0]);for(let B of[.094,.77])m(I(2.64,B,-.013),I(6.97,B,-.013),.013,rn);m(I(4.87,.78),I(4.87,.995,-.043),.012,rn),m(I(2.82,.08),I(2.82,.93),.009,rn)}if(a.pipe([v*6.99,-.097,2.02],[v*6.99,-.097,3.7],.113,.081,u,Ke,9),a.pipe([v*6.99,-.097,1.734],[v*6.99,-.097,2.02],.014,.112,ad,Ke,9),a.ellipsoid([v*7.047,-.075,2.22],[.063,.058,.167],v>0?4063186:16722210,od,8,4),a.face([[1.43*v,-.62,4.21],[1.78*v,-1.57,5.78],[1.73*v,-1.51,6.16],[1.41*v,-.53,6.08]],u),d(1.75*v,[[2.59,.35,.052,.065],[3.5,.387,.263,.285],[5.11,.36,.282,.339],[6.64,.25,.232,.315],[7.92,.12,.055,.075]],u,Ke,10),i){for(let E=0;E<6;E++){let D=-2.8+E*.109;m([1.538*v,.381,D],[1.83*v,.287,D+.135],.025,dm)}for(let E of[2.96,4.83,6.14])a.pipe([v*E,-.025,3.16],[v*E,-.042,3.95-(E-2.96)*.114],.075,.035,u,Ke,7);for(let E of[3.16,4.57,5.86]){let D=(E-3)*.36+.46;a.box(E*v,-.195,D+1,.143,.367,1.3,u,Ke);let L=E>5?2.63:3.69,I=E>5?-.354:-.402,B=j=>[E*v,I,D+j],O=e?ye:10+(E>5?8:E>4?6:4)-(v<0?1:0);a.pipe(B(-1.12),B(-.58),.017,.119,rn,O,8),a.pipe(B(-.58),B(L-1.12),.118,.118,fm,O,8),a.pipe(B(-.33),B(-.232),.122,.122,16759861,O,8);for(let j of[-1,1])a.face([B(L-1.85),Bi(B(L-1.37),[.266*j,-.216,0]),Bi(B(L-1.05),[.266*j,-.216,0]),B(L-1.18)],ad,O)}}}let T=n?[0,.14,.6,.72,.85,.965,1]:[0,.72,.92,1],y=(E,D,L=0)=>{let I=he(2.51,6.444,E),B=he(7.55,7.91,E);return[(1.7+E*(e?1.52:1.08)+L*he(.133,.054,E))*v,.324+E*(e?2.95:3.35),he(I,B,D)]};for(let E=1;E<T.length;E++){let D=T[E-1],L=T[E],I=L>=.85&&L<1?c:h;for(let B of[-1,1]){let O=(j,H)=>y(j,H,B);a.face([O(D,0),O(D,1),O(L,1),O(L,0)],I,mv)}for(let B of[0,1])a.face([y(D,B,-1),y(D,B,1),y(L,B,1),y(L,B,-1)],u,Ke)}a.face([y(1,0,-1),y(1,0,1),y(1,1,1),y(1,1,-1)],u,Ke),n&&(m(y(.08,.74,1.03),y(.93,.74,1.03),.018,rn),m(y(.09,.74,1.04),y(.09,1,1.04),.015,rn),m(y(1,-.035),y(1,1.082),.052,h),a.ellipsoid(y(1,1.061),[.056,.058,.101],14807039,od,8,4))}return i&&(a.face([[0,1.03,.44],[0,1.523,1.25],[0,1.493,1.53],[0,1,1.68]],h),a.ellipsoid([0,1.043,1.797],[.1,.073,.12],16732729,od,8,4)),{hull:a.build(),glass:n?o.build():null}}function _m(r,t,e){let i=document.createElement("canvas");i.width=r,i.height=t,e(i.getContext("2d"));let n=new ar(i);return n.flipY=!1,n.anisotropy=4,n}var ld=(r,t,e,i,n)=>{r.save(),r.translate(t,e),r.scale(i/120,i/120),r.fillStyle=n;for(let s of[-1,1])r.save(),r.scale(s,1),r.beginPath(),r.moveTo(0,-46),r.lineTo(59,20),r.lineTo(20,4),r.lineTo(0,40),r.lineTo(0,12),r.lineTo(14,-7),r.lineTo(0,-26),r.closePath(),r.fill(),r.restore();r.restore()};function cd(r=!1){let t=Fe(201613),e=_m(1536,2048,n=>{n.scale(96,96),n.translate(8,11),n.lineCap="round";let s=(o,l,c)=>{n.beginPath();for(let[h,u]of o)n.lineTo(h,u);n.lineWidth=c,n.strokeStyle=l,n.stroke()};function a(o,l=.016){s(o,"#0a152b88",l),s(o.map(([c,h])=>[c+.012,h+.016]),"#e6edff42",.008),n.setLineDash([.009,.053]),s(o.map(([c,h])=>[c-.028,h-.027]),"#0a0d15a0",.011),n.setLineDash([])}for(let o of[-1,1]){n.save(),n.scale(o,1);for(let l=0;l<15;l++){let c=-7.18+l*.915+t()*.35,h=.4+t()*.24;a([[0,c],[h,c],[h+.105,c+.108],[1.62,c+.108],[1.97,c-.013]]),n.fillStyle=l%2?"#17273915":"#ffffff0c",n.fillRect(0,c,h,.62)}a([[.55,-7.5],[.55,-6.41],[.88,-5.85],[.88,-1.4],[.72,-1.02],[.72,1.68],[.51,1.95],[.51,5.28]]),a([[1.04,-4.32],[1.33,-2.45],[1.33,1.52],[1.24,1.65],[1.24,5.88]]),a([[1.73,-3],[1.76,2.43],[1.59,2.68],[1.55,4.28]]);for(let l=0;l<8;l++)for(let c of[.23,.98,1.51]){let h=l*.98-1.87+t()*.22;n.strokeStyle="#19222e80",n.lineWidth=.013,n.beginPath(),n.roundRect(c-.107,h,.23,.31,.025),n.stroke(),n.fillStyle="#e5ecff32",n.fill(),n.fillStyle="#171b2580",n.fillRect(c-.067,h+.083,.103,.016)}for(let l=0;l<8;l++)s([[1.38,-2.12+l*.076],[1.81,-1.97+l*.076]],"#0e1827c9",.046),s([[.12,3.33+l*.107],[.306,3.44+l*.107]],"#081629c9",.062);for(let[l,c]of[[.72,-5.36],[1.57,-2.65],[1.11,.81],[.26,2.93]])s([[l-.06,c],[l+.06,c],[l,c+.103],[l-.06,c]],"#ef9b3d",.026);a([[2.12,-2.16],[2.6,-.74],[6.87,2.54]]),a([[2.17,2.95],[4.23,3.133],[6.98,3.13]],.028),a([[2.1,.37],[6.91,2.93]]);for(let l of[2.43,3.48,4.41,5.32,6.28]){let c=(l-2.65)*.829-1.08;a([[l,c],[l,c+.42],[l-.098,c+.57],[l-.098,3.08],[l,3.31],[l,3.95]]),n.fillStyle="#060c151a",n.fillRect(l-.08,c+.62,.22,.11)}a([[1.92,4.31],[4.81,7.42]]),a([[1.93,7.34],[4.91,7.89]],.021),a([[3.77,6.26],[3.57,7.08],[3.55,8.57]]),s([[3.99,6.03],[3.78,8.47]],r?"#fc453a":"#f54a23",.197),s([[4.21,6.21],[4.01,8.47]],"#12294c",.102),s([[2.18,3.65],[3.96,3.56]],"#fffcd188",.058),n.fillStyle="#141f3499",n.font="bold .105px Arial",n.fillText("NO STEP",3.021,3.402),n.fillText("NO STEP",5.36,3.34),n.restore()}n.save(),n.textAlign="center",n.font="900 1.12px Bahnschrift, Arial",n.lineWidth=.042,n.strokeStyle="#f4faffee",n.fillStyle="#091f3ffb",n.strokeText(r?"31":"63",3.74,2.937,1.48),n.fillText(r?"31":"63",3.74,2.937,1.48),r?ld(n,-3.66,2.5,1.05,"#0c2550bf"):(n.font="italic 900 .826px Arial",n.strokeText("Astra",-3.83,2.883,2.17),n.fillText("Astra",-3.83,2.883,2.17),n.fillStyle="#fff8eb",n.font="italic bold .594px Arial",n.fillText("Astra",0,-.026,1.34),s([[-.56,.084],[.48,.084]],"#ff7a33",.054)),n.restore(),ld(n,0,2.18,.62,"#eff5ffbf");for(let o=0;o<9300;o++)n.fillStyle=t()<.46?"#ffffff18":"#14182015",n.fillRect(t()*15-7.5,t()*18-9,.011+t()*.026,.009+t()*.061)}),i=_m(1024,1024,n=>{n.fillStyle="#f3faff",n.font="900 405px Bahnschrift, Arial",n.fillText(r?"31":"63",88,373,533),n.font=r?"bold 115px Arial":"italic 900 196px Arial",n.fillText(r?"KESTREL":"Astra",99,578,613),ld(n,737,276,266,"#f3faff"),n.fillStyle=r?"#f8986a":"#ff782c",n.fillRect(92,397,793,20),r||(n.fillStyle="#ffffff",n.font="italic 900 298px Arial",n.fillText("Astra",22,948,660),n.fillRect(38,971,602,14),n.font="bold 316px Bahnschrift, Arial",n.fillText("63",710,966,293))});return{panel:e,fin:i}}var ym=`
attribute vec4 paint;
uniform float uAmmo;
varying vec3 vWorld, vLocal, vNormal;
varying vec4 vPaint;
varying float vSide;
void main() {
  vWorld=(modelMatrix*vec4(position,1.)).xyz;
  vSide=dot(cameraPosition-vWorld,modelMatrix[0].xyz);
  vNormal=mat3(modelMatrix)*normal;
  vLocal=position;
  vPaint=paint;
  gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
  if(paint.w>=10. && paint.w-10. > uAmmo)gl_Position=vec4(2.,2.,2.,1.);
}`,Mm=Gn+`
varying vec3 vLocal,vNormal;
varying vec4 vPaint;
varying float vSide;
uniform sampler2D uPanel,uFin,uSky;
uniform vec3 uUv,uSea;
uniform float uDetail;
void main() {
  vec3 toEye=cameraPosition-vWorld;
  float dist=length(toEye);
  vec3 v=toEye/dist;
  vec3 n=normalize(vNormal);
  if(dot(n,v)<0.) n=-n;
  vec3 base=vPaint.rgb;
  float tag=vPaint.w;
  float alpha=1.;
  float incidence=clamp(dot(n,v),0.,1.);
  float edge=pow(1.-incidence,3.);
  float beam=max(0.,dot(n,uSun));
  vec3 bounce=reflect(-v,n);
  float spec=clamp(dot(bounce,uSun),0.,1.);
  float upwards=clamp(n.y*.5+.5,0.,1.);
  vec3 diffuse=mix(vec3(.26,.29,.339),uAmbient*.75,upwards)+uKey*beam*.71*uStrength;
  vec3 color;
  #ifdef CABIN
    float az=atan(bounce.x,-bounce.z)*.318309886;
    vec2 uv=vec2(az+uUv.z,uUv.x-asin(clamp(bounce.y,-1.,1.))*uUv.y);
    vec3 env=mix(uSea,texture2D(uSky,uv).rgb,smoothstep(-.12,.08,bounce.y));
    color=mix(base*.39,env*vec3(1.15,.909,.747),.36+edge*.51);
    color+=base*(beam*.31+edge*.61)+uKey*(pow(spec,86.)*.76+pow(spec,660.)*2.);
    alpha=clamp(.58+edge*.58+pow(spec,28.)*.47,.56,.98);
  #else
    if (tag>2.5&&tag<4.5) {
      float strobe=step(.81,sin(9.*uTime));
      color=tag<3.5 ? base*(.94+.59*strobe) : base*1.32;
    } else {
      float steel=1.-step(.49,abs(tag-1.));
      if (uDetail>.5) {
        if (tag<.5) {
          vec2 uv=(vLocal.xz+vec2(8.,11.))*vec2(.0625,.046875);
          vec4 paint=texture2D(uPanel,uv);
          base=mix(base,paint.rgb,paint.a);
          // Per-side projections stay attached to the curved skin in a
          // roll or during a camera orbit. No new mesh or extra draw call.
          bool nose=vLocal.z < -6.01 && vLocal.z > -7.27 && abs(vLocal.x)>.46;
          bool intake=vLocal.z > -3.06 && vLocal.z < -.76 && abs(vLocal.x)>1.96;
          if(nose||intake) {
            vec2 stamp=nose ? vec2((vLocal.z+7.27)/1.26,(.318-vLocal.y)/.73)
                            : vec2((vLocal.z+3.06)/2.30,(-.092-vLocal.y)/.79);
            if(vLocal.x>0.)stamp.x=1.-stamp.x;
            if(stamp.y>0. && stamp.y<1.) {
              stamp.x=nose?.685+.315*stamp.x:.672*stamp.x;
              stamp.y=.664+.335*stamp.y;
              float decal=texture2D(uFin,stamp).a;
              vec3 ink=vPaint.g>.59?vec3(.018,.073,.148):vec3(.975,.994,1.);
              base=mix(base,ink,decal);
            }
          }
        } else if (tag>5.5&&tag<6.5) {
          vec2 uv=vec2((vLocal.z-4.76)/2.78,(2.54-vLocal.y)/1.89);
          if (vSide>0.) uv.x=1.-uv.x;
          if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) {
            vec4 label=texture2D(uFin,uv*vec2(1.,.625));
            base=mix(base,label.rgb,label.a);
          }
        }
      }
      float ao=mix(1.,.66,(1.-smoothstep(.7,2.2,abs(vLocal.x)))*(1.-smoothstep(3.,6.,vLocal.z))*
             (1.-smoothstep(-.15,.9,vLocal.y)));
      float roots=exp(-2.9*abs(abs(vLocal.x)-1.81))*smoothstep(2.,4.,vLocal.z)*(1.-smoothstep(.3,.93,vLocal.y));
      ao*=1.-roots*.27;
      // The top of the nacelles picks up the sky and a thin sun reflection.
      vec3 rim=mix(uSea,uHorizon,smoothstep(-.55,.62,bounce.y));
      color=base*diffuse*ao;
      color=mix(color,rim,(.048+.17*steel)*(.55+.73*upwards)+edge*(.16+.31*steel));
      color+=uKey*(pow(spec,15.)*.135+pow(spec,mix(93.,47.,steel))*(.55+steel*.42))*uStrength;
    }
  #endif
  color+=uFlash*vec3(.35,.49,.71);
  gl_FragColor=vec4(air(color,-v,dist),alpha);
}`;function gv(){let r=new Kt,t=[],e=[],i=[],n=12;for(let s of[-1.065,1.065])for(let a=0;a<=6;a++){let o=a/6;for(let l=0;l<=n;l++){let c=se*l/n,h=.65*(1-Math.pow(o,1.48))*(1+.11*Math.sin(o*15)),u=t.length/3;t.push(s+h*Math.cos(c),-.08+h*Math.sin(c),7.83+o),e.push(l/n,o),a<6&&l<n&&i.push(u,u+1,u+n+1,u+1,u+n+2,u+n+1)}}return r.setAttribute("position",new _t(t,3)),r.setAttribute("uv",new _t(e,2)),r.setIndex(i),r}function vv(r,t){let e=new Wt({uniforms:{uTime:r.u.uTime,uThrust:kt(.2)},side:ce,forceSinglePass:!0,transparent:!0,blending:da,depthWrite:!1,vertexShader:`
      uniform float uTime,uThrust;
      varying vec2 vUv;
      void main() {
        vUv=uv;
        float pulse=sin(48.*uTime+position.x*5.)*.07;
        vec3 p=position;
        p.z=7.82+uv.y*(1.48+6.15*uThrust)*(1.+pulse);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,fragmentShader:`
      varying vec2 vUv;
      uniform float uThrust,uTime;
      void main(){
        float s=vUv.y;
        float diamond=.78+.14*cos(s*22.-uTime*9.)+.058*sin(s*67.-uTime*33.+vUv.x*23.);
        vec3 c=mix(vec3(1.,.29,.067),vec3(.33,.39,1.),smoothstep(.33,.93,s));
        c=mix(c,vec3(1.,.89,.49),pow(1.-s,3.));
        gl_FragColor=vec4(c,(1.-s)*diamond*(.47+.46*uThrust));
      }`}),i=new Ht(t,e);return i.renderOrder=4,i}var ec=class{constructor(t){this.light=t,this.geometries=new Map,this.layers=[cd(),cd(!0)],this.hulls=[],this.bubbles=[],this.flameGeo=gv();for(let{panel:e,fin:i}of this.layers){let n={...t.u,uPanel:kt(e),uFin:kt(i),uAmmo:kt(8)};this.hulls.push([1,0].map(s=>new Wt({uniforms:{...n,uDetail:kt(s)},side:ce,vertexShader:ym,fragmentShader:Mm}))),this.bubbles.push(new Wt({uniforms:n,defines:{CABIN:1},transparent:!0,side:zn,depthWrite:!1,vertexShader:ym,fragmentShader:Mm}))}}geometry(t,e){let i=t*10+e;if(!this.geometries.has(i)){let n=t<3?mm[t]:t===4?vm:gm;this.geometries.set(i,xm(n,e,t>=3))}return this.geometries.get(i)}};function xv(r){return r>135?0:r>39?1:r>10?2:3}var wa=class{constructor(t,e,i=0){this.library=e,this.root=new pn,this.hull=new Ht(new Kt,e.hulls[0][0]),this.glass=new Ht(new Kt,e.bubbles[0]),this.flames=vv(e.light,e.flameGeo),this.hull.renderOrder=-1,this.glass.renderOrder=3,this.root.add(this.hull,this.glass,this.flames),this.root.visible=!1,t.add(this.root),this.type=i,this.level=-1,this.loaded=-1}setDetail(t){if(this.loaded===this.type&&t===this.level)return;let e=+(this.type>=3),i=this.library.geometry(this.type,t);this.level=t,this.loaded=this.type,this.hull.geometry=i.hull,this.hull.material=this.library.hulls[e][t<2?0:1],i.glass&&(this.glass.geometry=i.glass,this.glass.material=this.library.bubbles[e]),this.glass.visible=!!i.glass,this.flames.visible=t<2}show({pos:t,q:e,speed:i=180,throttle:n=0,ammo:s=8},a,o,l=this.type,c=1){this.type=l;let h=a.position.distanceTo(t),u=o*a.projectionMatrix.elements[5]*8*c/Math.max(1,h);this.setDetail(xv(u)),l<3&&(this.hull.material.uniforms.uAmmo.value=s),this.root.visible=h<2e4,this.root.scale.setScalar(c),this.root.position.copy(t),this.root.quaternion.copy(e),this.flames.material.uniforms.uThrust.value=ft(.14+$t(100,360,i)*.51+n*.53,0,1)}hide(){this.root.visible=!1}};var _v={transparent:!0,depthWrite:!1,side:ce,forceSinglePass:!0,blending:ol,blendSrc:ll,blendDst:cl},ic=class{constructor(t,e,i,n,s,a,o,l){this.limit=e,this.data=new Float32Array(e*i),this.buf=new ca(this.data,i,1).setUsage(_n);let c=new ei(1,1),h=new Di;h.setIndex(c.index),h.setAttribute("position",c.attributes.position),h.setAttribute("uv",c.attributes.uv);let u=0;for(let[m,f]of n)h.setAttribute(m,new Hs(this.buf,f,u)),u+=f;let p=new Wt({..._v,uniforms:s,vertexShader:a,fragmentShader:o}),d=this.mesh=new Ht(h,p);d.frustumCulled=!1,d.visible=!1,d.renderOrder=l,this.count=0,t.add(d)}begin(){this.count=0}submit(){this.mesh.visible=this.count!==0,this.count&&(this.mesh.geometry.instanceCount=this.count,this.buf.clearUpdateRanges(),this.buf.addUpdateRange(0,this.count*this.buf.stride),this.buf.needsUpdate=!0)}},_r=0,Aa=1,Sm=2,bm=3,sc=4,nc=class extends ic{constructor(t,e,i=720){super(t,i,11,[["origin",4],["params",3],["tint",4]],{uNoise:kt(e.grain)},`
      attribute vec4 origin,tint;
      attribute vec3 params;
      varying vec2 vUv;
      varying vec4 vTint;
      varying vec2 vParam;
      void main() {
        vec4 p=viewMatrix*vec4(origin.xyz,1.);
        vUv=uv*2.-1.;
        vTint=tint;
        vParam=params.xy;
        p.xy+=position.xy*vec2(origin.w,params.z);
        gl_Position=projectionMatrix*p;
      }`,`
      uniform sampler2D uNoise;
      varying vec2 vUv;
      varying vec4 vTint;
      varying vec2 vParam;
      void main() {
        float r=dot(vUv,vUv);
        float a=max(0.,1.-r);
        float kind=vParam.x;
        float occlude=0.;
        vec3 tint=vTint.rgb;
        if (kind<.5) {
          a*=a*.28+max(0.,1.-r*6.)*.46;
          a+=max(0.,1.-r*24.)*.44;
        } else if (kind<2.5) {
          vec3 noise=texture2D(uNoise,vUv*.29+vec2(vParam.y,.61+vParam.y*.53)).rgb;
          float density=smoothstep(.0,.55,a+(noise.r-.58)*1.28+(noise.g-.59)*.81);
          a=density*smoothstep(.0,.41,a);
          if(kind<1.5) {
            tint*=.6+noise.g*.6+noise.b*.28+vUv.y*.22;
            occlude=1.;
          } else {
            tint*=.73+noise.g*.83;
            tint.g*=.26+noise.r*1.08;
            tint.b*=.26+noise.r*1.25;
            occlude=.56;
          }
        } else if (kind<3.5) {
          a=smoothstep(.63,.883,r)*(1.-smoothstep(.886,.966,r));
        } else {
          a*=pow(a,3.)+.19;
        }
        a*=vTint.a;
        gl_FragColor=vec4(tint*a,min(1.,a*occlude));
      }`,6)}put(t,e,i,n,s=_r,a=0,o=e){if(this.count>=this.limit||n<.002)return;let l=this.count++*11,c=this.data;c[l++]=t.x,c[l++]=t.y,c[l++]=t.z,c[l++]=e,c[l++]=s,c[l++]=a,c[l++]=o,c[l++]=(i>>16)/255,c[l++]=(i>>8&255)/255,c[l++]=(i&255)/255,c[l]=n}},rc=class extends ic{constructor(t,e=1550){super(t,e,13,[["aFrom",4],["aTo",4],["tint",4],["opaque",1]],{uPixel:kt(.001)},`
      attribute vec4 aFrom,aTo,tint;
      attribute float opaque;
      uniform float uPixel;
      varying vec2 vUv;
      varying vec4 vTint;
      varying float vAlpha;
      void main() {
        vec3 start=(viewMatrix*vec4(aFrom.xyz,1.)).xyz;
        vec3 end=(viewMatrix*vec4(aTo.xyz,1.)).xyz;
        vec2 dir=end.xy*start.z-start.xy*end.z;
        vec2 ortho=normalize(vec2(-dir.y,dir.x)+.00000001);
        vec3 mid=mix(start,end,uv.x);
        float width=mix(aFrom.w,aTo.w,uv.x);
        float scale=max(width,-mid.z*uPixel);
        mid.xy+=ortho*scale*position.y;
        vTint=tint;
        vAlpha=opaque;
        vUv=uv;
        gl_Position=projectionMatrix*vec4(mid,1.);
      }`,`
      varying vec2 vUv;
      varying vec4 vTint;
      varying float vAlpha;
      void main() {
        float s=abs(vUv.y*2.-1.);
        float fade=1.-smoothstep(.15,1.,s);
        float a=fade*vTint.w;
        vec3 color=vTint.rgb;
        if(vAlpha<.5) {
          color+=vec3(.96,.72,.51)*pow(1.-s,3.)*.82;
          a*=.52+.48*vUv.x;
        }
        gl_FragColor=vec4(color*a,a*vAlpha);
      }`,5)}put(t,e,i,n,s=1,a=0,o=i){if(this.count>=this.limit||s<.003)return;let l=this.count++*13,c=this.data;c[l++]=t.x,c[l++]=t.y,c[l++]=t.z,c[l++]=i,c[l++]=e.x,c[l++]=e.y,c[l++]=e.z,c[l++]=o,c[l++]=(n>>16)/255,c[l++]=(n>>8&255)/255,c[l++]=(n&255)/255,c[l++]=s,c[l]=a}};function yv(r){let t=new ei(1,1,60,9),e=t.attributes.position,i=t.attributes.uv;for(let a=0;a<e.count;a++){let o=i.getX(a)*se,l=i.getY(a),c=1.11+12.25*l;e.setXYZ(a,Math.sin(o)*c,Math.cos(o)*c*.88,-4.27+l*(9.61+1.07*l))}let n=new Wt({transparent:!0,side:ce,forceSinglePass:!0,depthWrite:!1,uniforms:{...r.u,uPhase:kt(0)},vertexShader:`
      varying vec2 vUv;
      varying vec3 vShell;
      uniform float uPhase;
      void main() {
        vUv=uv;
        vec3 p=position;
        p.xy*=.92+.21*uPhase;
        p.z+=uPhase*3.3;
        vShell=p;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,fragmentShader:`
      varying vec2 vUv;
      varying vec3 vShell;
      uniform float uPhase;
      uniform vec3 uKey,uHorizon;
      uniform sampler2D uGrain;
      void main() {
        vec2 uv=vec2(vUv.x*2.,vUv.y*.413-uPhase*.26);
        vec3 turb=texture2D(uGrain,uv).rgb;
        float w=turb.r*.55+turb.g*.39+turb.b*.13;
        float d=vUv.y+(w-.54)*.215;
        float body=smoothstep(.006,.35,d)*(1.-smoothstep(.49,.994,d));
        float edge=smoothstep(.15,.69,d)*(1.-smoothstep(.68,.811,d));
        float phase=smoothstep(0.,.115,uPhase)*(1.-smoothstep(.26,1.,uPhase));
        vec3 hue=mix(uHorizon,vec3(1.),.73)+.08*(uKey-1.)+.017*vShell.y;
        float alpha=phase*(.68*body+.24*edge)*smoothstep(.08,.66,w);
        gl_FragColor=vec4(hue,alpha);
      }`}),s=new Ht(t,n);return s.frustumCulled=!1,s.renderOrder=4,s.visible=!1,s}function Mv(r){let t=new ei(1,1),e=new Di;e.setIndex(t.index),e.setAttribute("position",t.attributes.position),e.setAttribute("uv",t.attributes.uv);let i=Fe(854601),n=Float32Array.from({length:360*4},()=>i());e.setAttribute("seed",new Mi(n,4));let s=new Wt({transparent:!0,depthWrite:!1,side:ce,forceSinglePass:!0,uniforms:{...r.u,uWind:kt(new b),uAmount:kt(1),uScale:kt(1)},vertexShader:`
      attribute vec4 seed;
      varying float vAlpha;
      varying vec2 vUv;
      uniform vec3 uWind;
      uniform float uTime,uAmount,uScale;
      void main() {
        float time=seed.z+uTime*(1.4+seed.w*1.87);
        float t=fract(time),cycle=floor(time);
        vec2 origin=fract(seed.xy+cycle*vec2(.681,.302))*2.-1.;
        vec2 aspect=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
        float z=15.+seed.w*35.;
        vec3 wind=mat3(viewMatrix)*uWind;
        vec2 velocity=(wind.xy*aspect+wind.z*origin)/z;
        float len=length(velocity);
        vec2 dir=velocity/(len+.0001);
        vec2 center=origin+velocity*(t-.4)*.044;
        vec2 at=center+velocity*position.x*.008+vec2(dir.y,-dir.x)*position.y*aspect*uScale;
        vec4 clip=projectionMatrix*vec4(at*z/aspect,-z,1.);
        gl_Position=clip;
        vAlpha=(1.-abs(t*2.-1.))*uAmount*min(.55,.19+.023*len)*(.54+.46*seed.x);
        vUv=uv;
      }`,fragmentShader:`
      varying float vAlpha;
      varying vec2 vUv;
      uniform float uFlash;
      void main() {
        float taper=(1.-abs(vUv.y*2.-1.))*smoothstep(0.,.89,vUv.x);
        gl_FragColor=vec4(vec3(.792,.874,.993)+uFlash*.35,taper*vAlpha);
      }`}),a=new Ht(e,s);return a.frustumCulled=!1,a.renderOrder=7,a.visible=!1,a}var ac=class{constructor(t){this.view=t,this.cone=yv(t.light),this.rain=Mv(t.light),t.scene.add(this.cone,this.rain)}update(t,e,i){let{rain:n,cone:s,view:a}=this,o=t.player,l=i-t.sonicAt,c=e.position.distanceToSquared(o.pos);s.visible=o.alive&&l>=0&&l<.89&&c>10.5*10.5&&c<1300*1300,s.visible&&(s.material.uniforms.uPhase.value=l/.89,s.position.copy(o.pos),s.quaternion.copy(o.q));let h=kl(t.mission.sky,e.position.y);if(n.visible=h>0,n.visible){let u=n.material.uniforms;n.geometry.instanceCount=[172,270,360][a.quality],u.uWind.value.set(52,-51,-13).addScaledVector(o.velocity,-1),u.uAmount.value=(c<100?.67:1)*h,u.uScale.value=4.36/(a.canvas.height*e.projectionMatrix.elements[5])}}};var Sv=new b(0,0,-1),Tm=new pe,wm=new Lt,bv=new b(1,1,1);function Tv(){let r=new ii,t=(e,i,n,s,a,o=0)=>r.pipe([0,0,e],[0,0,i],n,s,a,o,12,!1);t(-1.87,-1.72,.016,.067,3424595),t(-1.72,-1.47,.067,.113,2503751),t(-1.47,-1.23,.113,.123,10070197),t(-1.23,-1.12,.123,.123,16757811),t(-1.12,.39,.123,.123,13754341),t(.39,.46,.123,.123,3688284),t(.46,1.32,.123,.123,14673383),t(1.32,1.41,.123,.123,16756020),t(1.41,1.65,.123,.121,12898779),t(1.65,1.73,.121,.096,3554636),t(1.73,1.83,.096,.112,6572353),r.pipe([0,0,1.829],[0,0,1.965],.101,.076,16773566,1,12,!0),t(1.965,2.63,.076,.034,16759348,1),t(2.63,3.09,.034,0,16741673,1);for(let e=0;e<4;e++){let i=(e+.5)*se/4,n=Math.cos(i),s=Math.sin(i),a=(o,l)=>[o*n,o*s,l];r.face([a(.119,.79),a(.45,1.42),a(.45,1.74),a(.119,1.62)],8884121),r.face([a(.45,1.42),a(.49,1.5),a(.49,1.75),a(.45,1.74)],14303784),r.face([a(.11,-.95),a(.246,-.66),a(.246,-.56),a(.11,-.55)],10990778),r.face([a(.116,-.27),a(.161,.18),a(.161,.82),a(.116,.77)],14215149)}return r.build()}var oc=class{constructor(t){let e=new Wt({uniforms:t.light.u,side:ce,vertexShader:`
        attribute vec4 paint;
        varying vec4 vColor;
        varying vec3 vN;
        void main() {
          vN=mat3(instanceMatrix)*normal;
          vColor=paint;
          gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
        }`,fragmentShader:`
        varying vec4 vColor;
        varying vec3 vN;
        uniform vec3 uSun,uAmbient,uKey;
        uniform float uStrength;
        void main() {
          float key=dot(normalize(vN),uSun);
          vec3 shade=uAmbient*.71+uKey*uStrength*max(.05,key)*.71;
          gl_FragColor=vec4(vColor.rgb*mix(shade,vec3(1.42),vColor.a),1.);
        }`}),i=this.mesh=new Xs(Tv(),e,12);i.frustumCulled=!1,i.visible=!1,i.instanceMatrix.setUsage(_n),t.scene.add(i)}begin(){this.mesh.count=0}put(t){let e=this.mesh;e.count>=12||(Tm.setFromUnitVectors(Sv,t.dir),wm.compose(t.pos,Tm,bv),e.setMatrixAt(e.count++,wm))}submit(){this.mesh.visible=this.mesh.count!==0,this.mesh.visible&&(this.mesh.instanceMatrix.needsUpdate=!0)}};var ie=new b,Ea=new b,ni=new b,wv=16775149,hd=16741154,Am=16759352,sn=(r,t)=>t*(2*r()-1),Av=620,Ev=1/40,ud=class{constructor(t,e,i){this.life=t,this.width=e,this.tint=i,this.samples=[],this.last=-1,this.used=!1}point(t,e,i){this.used=!0,!(e-this.last<Ev)&&(this.last=e,this.samples.push({p:t.clone(),t:e,opacity:i}))}draw(t,e){for(;this.samples.length&&e-this.samples[0].t>this.life;)this.samples.shift();for(let i=1;i<this.samples.length;i++){let n=this.samples[i-1],s=this.samples[i],a=gr((e-n.t)/this.life);if(s.t-n.t>.17)continue;let o=n.opacity*(1-a)*(1-a),l=this.width*(.74+a*2.8);t.put(n.p,s.p,l,this.tint,o,1,l*.96)}}},lc=class{constructor(t){this.view=t,this.flares=new nc(t.scene,t.assets),this.streaks=new rc(t.scene),this.weather=new ac(t),this.rounds=new oc(t),this.pool=[],this.live=[],this.trails=new Map,this.reset()}reset(){this.time=0,this.lastSmoke=-1,this.random=Fe(514717),this.pool.push(...this.live),this.live.length=0,this.trails.clear(),this.flares.begin(),this.flares.submit(),this.streaks.begin(),this.streaks.submit()}spawn(t,e,i,n,s,a,o,l=1,c=0,h=0){if(this.live.length>=Av)return;let u=this.pool.pop()||{p:new b,v:new b,origin:new b};u.p.copy(t),u.origin.copy(t),u.v.copy(e),u.style=i,u.color=n,u.size=s,u.growth=a,u.amount=l,u.life=o,u.birth=this.time,u.gravity=c,u.drag=h,u.seed=this.random()*4,this.live.push(u)}burst(t,e=1,i=null){let n=this.random;ie.set(0,1,0),this.spawn(t,ie,_r,16768650,178*e,88*e,.49,2.85),this.spawn(t,ie,sc,16762982,175*e,307*e,.36,1.18),this.spawn(t,ie,bm,16768663,13*e,147*e,.54,.78);for(let s=0;s<18;s++)ni.set(sn(n,1),sn(n,1),sn(n,1)).normalize().multiplyScalar(e*(9+n()*61)),Ea.copy(t).addScaledVector(ni,.25),i&&ni.addScaledVector(i,.259),this.spawn(Ea,ni,Aa,s%3===0?2632499:4801096,e*(15+n()*32),e*79,2.4+n()*1.74,.94,-9,.43),ni.y+=16,this.spawn(Ea,ni,Sm,s%3===0?16767585:16734733,e*(29+n()*14),e*33,.45+n()*.94,1.16,-8,1.1);for(let s=0;s<38;s++)ni.set(sn(n,1),sn(n,1),sn(n,1)).normalize().multiplyScalar(e*(77+220*n())),i&&ni.addScaledVector(i,.37),this.spawn(t,ni,"debris",s%2===0?Am:hd,.94*e,0,.51+n()*2.4,1.25,42,1.16)}event(t,e){this.time=e.time;let i=e.player,n=this.random;if(t.type==="kill"||t.type==="destroyed")this.burst(t.target.pos,t.type==="destroyed"?1.33:1.22,t.target.velocity);else if(t.type==="burst")this.burst(t.pos,.38);else if(t.type==="gun")for(let s of[-1,1])Ea.copy(i.pos).addScaledVector(i.forward,7.48).addScaledVector(i.right,s*1.43),this.spawn(Ea,i.velocity,_r,16758070,4.45,2,.052,1.85);else if(t.type==="launch"||t.type==="incoming")ie.copy(t.missile.dir).multiplyScalar(71),this.spawn(t.missile.pos,ie,_r,16763770,11,15,.32,2.3);else if(t.type==="hit"&&t.target.alive){let s=t.target;ie.copy(s.velocity).multiplyScalar(.68),this.spawn(s.pos,ie,_r,16763483,43,4,.19,2);for(let a=0;a<7;a++)ni.set(sn(n,141),sn(n,141),sn(n,141)).addScaledVector(s.velocity,.7),this.spawn(s.pos,ni,"debris",Am,.7,0,.16+n()*.34,1.2,24,2.6)}else if(t.type==="flare"||t.type==="counter"){let s=t.target||e.player;for(let a of[-1,1])for(let o=0;o<7;o++)ie.copy(s.pos).addScaledVector(s.right,a*1.82).addScaledVector(s.forward,-3),ni.copy(s.velocity).multiplyScalar(.47+n()*.29).addScaledVector(s.right,a*(12+o*9.1)).addScaledVector(s.up,sn(n,42)-14),this.spawn(ie,ni,"decoy",16761952,t.target?8.8:4.4,6,2.91+n()*.69,1.68,20,1.12)}}trail(t,e,i,n){let s=this.trails.get(t);return s||(s=new ud(e,i,n),this.trails.set(t,s)),s}wake(t,e,i,n){if(!t.alive)return;let s=i.position.distanceTo(t.pos);if(!e&&s>6500||e&&s<8.5)return;let a=ft(.2+t.throttle*.64+$t(153,365,t.speed)*.32,.01,1),o=ie.subVectors(i.position,t.pos).normalize().dot(t.forward),l=Math.abs(t.g-1),c=$t(1.4,7.8,l);for(let h of[-1,1])if(ie.copy(t.pos).addScaledVector(t.right,h*6.98).addScaledVector(t.forward,-3.13).addScaledVector(t.up,-.11),this.trail("wing:"+(t.trailId||t.id)+":"+h,e?.85:1.93,e?.41:2.2,14807034).point(ie,n,e?.18+c*.64:.42),e&&(c>.014&&(ie.addScaledVector(t.right,-h*2.38).addScaledVector(t.forward,1.66).addScaledVector(t.up,.23),this.flares.put(ie,5.76,15070206,c*.23,Aa,h*.64+n*.26,1.67)),o<-.2)){ie.copy(t.pos).addScaledVector(t.right,h*1.065).addScaledVector(t.forward,-8.19).addScaledVector(t.up,-.08);let p=$t(.22,.95,-o);this.flares.put(ie,4.36+a*2.26,16734235,(.82+a*.27)*p,_r),this.flares.put(ie,5.32+a*7.33,16741165,(.53+a*.47)*p,sc,0,.69)}!e&&o<-.22&&this.flares.put(t.pos,Math.max(10,s*.012),hd,.87),t.hp<t.maxHp*.52&&n-this.lastSmoke>.057&&(ie.copy(t.pos).addScaledVector(t.forward,-7.8),ni.copy(t.velocity).multiplyScalar(.041),this.spawn(ie,ni,Aa,3157811,4,24,1.29,.81,-15))}update(t,e,i){this.time=e;let{streaks:n,flares:s,live:a,pool:o,trails:l}=this;this.weather.update(t,i,e),n.begin(),s.begin();let c=2/(i.projectionMatrix.elements[5]*this.view.canvas.height);n.mesh.material.uniforms.uPixel.value=c*2.6;for(let u of l.values())u.used=!1;if(!t.result){this.wake(t.player,!0,i,e);for(let u of t.enemies)this.wake(u,!1,i,e);e-this.lastSmoke>.057&&(this.lastSmoke=e)}for(let u of t.bullets){if(t.result)break;ie.copy(u.pos).addScaledVector(u.v,-Math.min(u.age,.042));let p=ie.distanceTo(i.position),d=.19+c*p*1.97;n.put(ie,u.pos,d,u.friendly?16760871:16726299,.92,0,d*.72),s.put(u.pos,d*2.92,u.friendly?16764983:16738095,.97)}this.rounds.begin();for(let u of t.missiles){if(t.result)break;let p=u.pos.distanceTo(i.position),d=Math.max(.48,c*p*2.21);p<178&&this.rounds.put(u);let m=$t(12,122,p);ie.copy(u.pos).addScaledVector(u.dir,-2.06-4.94*m),m>0&&n.put(ie,u.pos,d,u.friendly?16775132:16743763,m,1,.26*d),s.put(ie,.689+m*d*6.75,u.friendly?16748840:16728102,1.36+m*1.34),this.trail("m"+u.id,3.59,5,wv).point(ie,e,.83)}this.rounds.submit();let h=0;for(let u of a){let p=Math.max(0,e-u.birth),d=p/u.life;if(d>=1){o.push(u);continue}a[h++]=u;let m=u.drag>0?(1-Math.exp(-u.drag*p))/u.drag:p;u.p.copy(u.origin).addScaledVector(u.v,m),u.p.y-=u.gravity*p*p*.5,u.style==="decoy"&&this.trail(u,1.45,2.19,16773853).point(u.p,e,.61*(1-d))}a.length=h;for(let[u,p]of l)p.draw(n,e),!p.used&&!p.samples.length&&l.delete(u);for(let u=0;u<2;u++)for(let p of a){if(p.style===Aa!=(u===0))continue;let d=Math.max(0,e-p.birth),m=d/p.life,f=p.size+p.growth*(1-(1-m)*(1-m)),x=(1-m)*p.amount;if(p.style==="debris")ie.copy(p.p).addScaledVector(p.v,-.082*Math.exp(-p.drag*d)),n.put(ie,p.p,p.size,p.color,x),s.put(p.p,5*p.size,p.color,x);else if(p.style==="decoy")s.put(p.p,f,p.color,x*1.51),s.put(p.p,f*3.4,hd,.44*x);else{let g=$t(0,f*.26,p.p.distanceTo(i.position));s.put(p.p,f,p.color,x*g,p.style,p.seed+m*.19,p.style===sc?f*.061:f)}}n.submit(),s.submit()}};var fd=new b(1,0,0),Xn=new b(0,1,0),Em=new b(0,0,1),yr=new pe,hc=new pe,dT=new pe,Cv=new Ki(0,0,0,"YXZ"),Hn=new b,Cm=new b,Wn=new b,ds=new b,Ca={min:58,stall:85,cruise:196,max:382},dd=12800,pd=8350;function dc(r,t,e,i,n,s){let a={id:r,pos:new b(t,e,i),last:new b(t,e,i),q:new pe().setFromAxisAngle(Xn,-n),forward:new b,right:new b,up:new b,velocity:new b,path:new b,speed:s,throttle:0,heading:n,bank:0,pitch:0,climb:0,g:1,agl:e,clear:e,pitchRate:0,rollRate:0,yawRate:0,afk:0,low:!1,stall:!1,autoPull:!1,outside:!1,turning:!1,hp:100,maxHp:100,alive:!0,recovery:0};return md(a),a.path.copy(a.forward),a.velocity.copy(a.forward).multiplyScalar(s),a}function md(r){r.forward.set(0,0,-1).applyQuaternion(r.q),r.right.copy(fd).applyQuaternion(r.q),r.up.copy(Xn).applyQuaternion(r.q),r.bank=-Math.atan2(r.right.y,r.up.y),r.pitch=Math.asin(ft(r.forward.y,-1,1)),r.heading=Math.atan2(r.forward.x,-r.forward.z)}var Ra=r=>Ul(r.heading*mr,360);function gd(r,t,e,i=Xn){return Math.acos(ft(r.dot(t),-1,1))<=e?r.copy(t):(ds.crossVectors(r,t),ds.lengthSq()<1e-9&&(ds.copy(i).addScaledVector(r,-i.dot(r)),ds.lengthSq()<1e-9&&ds.crossVectors(fd,r)),r.applyAxisAngle(ds.normalize(),e).normalize())}function uc(r,t,e,i,n=1.22){Wn.copy(r.forward),gd(Wn,t,e*i,Xn),Cm.crossVectors(Wn,Xn).normalize();let s=Math.atan2(Cm.dot(t),Wn.dot(t)),a=ft(s*2.75,-n,n),o=Math.asin(ft(Wn.y,-1,1)),l=Math.atan2(-Wn.x,-Wn.z);hc.setFromEuler(Cv.set(o,l,-a,"YXZ")),yr.setFromUnitVectors(r.forward,Wn),r.q.premultiply(yr).slerp(hc,1-Math.exp(-4.8*i)).normalize(),md(r)}function cc(r,t,e){let i=r.pos.x+r.velocity.x*e,n=r.pos.z+r.velocity.z*e,s=r.pos.y+r.velocity.y*e;return s-Math.max(t.at(i,n),Yl(i,n,s))}function vd(r,t,e,i=11){r.last.copy(r.pos);let n=r.path.dot(r.up);r.path.lerp(r.forward,1-Math.exp(-i*e)).normalize(),r.velocity.copy(r.path).multiplyScalar(r.speed),r.pos.addScaledVector(r.velocity,e),r.climb=r.velocity.y;let s=r.up.y+(r.path.dot(r.up)-n)*r.speed/(e*9.81);r.g=en(r.g,ft(s,-5,12),8,e),r.agl=r.pos.y-t.at(r.pos.x,r.pos.z),r.clear=cc(r,t,0)}function Rv(r,t,e,i){let{roll:n,pitch:s,yaw:a}=t,o=ft((r.speed-35)/125,.285,1)*(1-.19*$t(245,380,r.speed));if(r.rollRate=en(r.rollRate,n*2.49*o,10.7,i),r.pitchRate=en(r.pitchRate,s*1.065*o,9.9,i),r.yawRate=en(r.yawRate,a*.616*o,11,i),Math.abs(n)+Math.abs(s)+Math.abs(a)>.02?r.afk=0:r.afk+=i,r.q.multiply(yr.setFromAxisAngle(fd,r.pitchRate*i)),r.q.multiply(yr.setFromAxisAngle(Xn,-r.yawRate*i)),r.q.multiply(yr.setFromAxisAngle(Em,-r.rollRate*i)),e===0){let l=n*1.28,c=Math.atan2(Math.sin(l-r.bank),Math.cos(l-r.bank)),h=ft(c*4.65,-2.59,2.59);r.q.multiply(yr.setFromAxisAngle(Em,(r.rollRate-h)*i));let u=.745*Math.sin(r.bank)*o;r.q.premultiply(yr.setFromAxisAngle(Xn,-u*i))}if(e<2){let l=e===0?$t(.75,1.65,r.afk):$t(3,4.2,r.afk);l>0&&(hc.setFromAxisAngle(Xn,-r.heading),r.q.rotateTowards(hc,Math.min(1.24,Math.abs(r.bank)*1.88+Math.abs(r.pitch)*1.24)*l*i))}r.q.normalize(),md(r)}function Rm(r,t,e,i,n,s,a){r.throttle=en(r.throttle,t.throttle,6,e);let o=(r.speed-Ca.cruise)*.054;r.speed=ft(r.speed+e*(r.throttle*(r.throttle>0?79:112)-r.forward.y*24-o),Ca.min,Ca.max),r.stall=r.speed<Ca.stall;let l=Math.hypot(r.pos.x-s.x,r.pos.z-s.z);r.outside=l>dd-1500||r.pos.y>pd-520,(l>dd||r.pos.y>pd)&&(r.turning=!0),l<dd-420&&r.pos.y<pd-160&&(r.turning=!1);let c=Math.min(cc(r,i,.57),cc(r,i,1.14),cc(r,i,1.88));if(r.low=r.clear<135||c<76,n===0&&(c<55||r.clear<42)?r.autoPull=!0:(n!==0||c>198&&r.clear>118)&&(r.autoPull=!1),r.turning||r.autoPull||t.level||a){r.pitchRate=r.yawRate=r.rollRate=r.afk=0;let u=1.14;if(r.turning)Hn.set(s.x-r.pos.x,2100-r.pos.y,s.z-r.pos.z).normalize(),u=1.05;else if(t.level)Hn.set(Math.sin(r.heading),0,-Math.cos(r.heading));else if(a){let p=a.pos.distanceTo(r.pos);Hn.copy(a.pos).sub(r.pos).addScaledVector(a.velocity,ft(p/1290,.03,1.19)).normalize(),u=.766*ft(r.speed/145,.55,1)}r.autoPull&&(r.turning||Hn.copy(r.forward),Hn.y=.89,Hn.normalize(),u=1.52,r.speed=Math.max(121,r.speed)),uc(r,Hn,u,e,t.level?0:1.24)}else Rv(r,t,n,e);if(r.stall){let u=Hn.set(0,-1,0);uc(r,u,.57*gr((Ca.stall-r.speed)/20),e,.63)}return vd(r,i,e,11.2),r.clear<6&&n===0&&(r.pos.y+=7-r.clear,r.path.y=Math.max(.16,r.path.y),r.path.normalize(),r.speed=Math.max(124,r.speed*.94),r.clear=7,r.autoPull=!0),r.clear<5}var Lm=1080,Dm=2140,Pv=4400,pc=5.5,ps=8,xd=new b,_T=new b,yT=new b,Mr=new b,Pa=new b,Ia=new b,Pm=new b,MT=new b;function Um(r,t,e){xd.subVectors(t.pos,r);let i=e*e-t.velocity.lengthSq(),n=xd.dot(t.velocity),s=xd.lengthSq();return i<=.01?Math.sqrt(s)/e:(n+Math.sqrt(n*n+i*s))/i}function yd(r,t,e,i){let n=Um(r,t,e);return i.copy(t.pos).addScaledVector(t.velocity,n)}function _d(r,t,e,i){Pa.subVectors(r,e.last),Ia.subVectors(t,e.pos).sub(Pa);let n=gr(-Pa.dot(Ia)/Math.max(1e-5,Ia.lengthSq()));return Pa.addScaledVector(Ia,n).lengthSq()<=i*i}function Md(r,t,e){let i=Math.min(64,Math.ceil(t.distanceTo(e)/84));for(let n=1;n<i;n++){let s=n/i,a=he(t.x,e.x,s),o=he(t.y,e.y,s),l=he(t.z,e.z,s);if(r.at(a,l)>=o-4)return!1}return!0}function La(r,t,e){let i=r.player,n=r.target,s=null,a=-1/0,o=null;for(let c of r.enemies){if(!c.alive)continue;Mr.subVectors(c.pos,i.pos),c.range=Mr.length(),c.facing=Mr.dot(i.forward)/Math.max(.1,c.range),o||(o=c);let h=c.facing-32e-6*c.range;c===n&&(h+=c.facing>.935?.093:.021,r.manualLock>0&&(h+=8)),c.tracked>0&&(h-=2.38),h>a&&(a=h,s=c)}r.manualLock-=e,t&&n&&(s=r.enemies.find(c=>c.id>n.id&&c.alive)||o,r.manualLock=6),n!==s&&(r.lockTime=0,r.locked=!1,r.target=s);let l=r.target;if(r.blocked=!1,r.inRange=!1,r.gunReady=!1,l&&(r.inRange=l.facing>=Math.cos(r.difficulty.cone)&&l.range<=Pv&&l.range>=72,r.inRange&&(r.blocked=!Md(r.terrain,i.pos,l.pos),r.blocked||(yd(i.pos,l,Lm,r.pip),r.gunReady=l.range<=Dm&&Mr.subVectors(r.pip,i.pos).normalize().dot(i.forward)>Math.cos(r.difficulty.gun)))),!r.inRange||r.blocked){r.lockTime=0,r.locked=!1;return}r.lockTime=Math.min(1,r.lockTime+e/r.difficulty.lock),!r.locked&&r.lockTime>=1&&(r.locked=!0,r.emit("lock"))}function Sd(r,t,e,i,n,s){let a=t===r.player,o=t.pos.clone().addScaledVector(t.forward,8);o.addScaledVector(t.right,(t.side||1)*1.42).addScaledVector(t.up,-.31),t.side=-(t.side||1);let l=e.clone();l.addScaledVector(t.right,(r.random()-.5)*s*2),l.addScaledVector(t.up,(r.random()-.5)*s*2).normalize().multiplyScalar(i),r.bullets.push({id:++r.serial,friendly:a,pos:o,last:o.clone(),v:l,power:n,age:0,life:Dm/i}),a?(r.stats.rounds++,r.emit("gun")):r.emit("hostileGun",{plane:t})}function bd(r,t,e){let i=t===r.player,n=t.ammo%2===0?1:-1,s=t.pos.clone().addScaledVector(t.right,n*3.8).addScaledVector(t.up,-.93).addScaledVector(t.forward,2.5),a=t.forward.clone(),o={id:++r.serial,pos:s,last:s.clone(),dir:a,age:0,side:n,launchRange:t.pos.distanceTo(e.pos),speed:t.speed+145,friendly:i,target:e,life:i?9.5:7.5,lured:!1,distance:s.distanceTo(e.pos)};r.missiles.push(o),t.ammo--,i?(r.stats.fired++,e.tracked++,r.locked=!1,r.manualLock=0,r.lockTime=0,t.launchWait=.76,r.emit("launch",{missile:o})):(r.emit("incoming",{missile:o}),r.caution=2.5,r.hostileWait=r.difficulty.skill>1?7:11)}function Nm(r,t,e,i){let n=r.player;if(La(r,e.cycle,i),n.fireWait-=i,n.launchWait=Math.max(0,n.launchWait-i),n.flareWait=Math.max(0,n.flareWait-i),e.flare&&n.flareWait===0&&(n.flareWait=pc,r.stats.flares++,r.emit("flare",{pos:n.pos.clone()})),n.flareWait>pc-1.52)for(let s of r.missiles)!s.friendly&&!s.lured&&s.distance<1490&&(s.target=null,s.lured=!0,s.life=Math.min(s.life,s.age+.93),s.dir.addScaledVector(n.right,.38).addScaledVector(n.up,-.36).normalize(),r.stats.evades++,r.emit("evade",{missile:s}));t.gun&&!n.jam?n.fireWait<=0&&(Mr.copy(n.forward),r.gunReady&&Mr.subVectors(r.pip,n.pos).normalize(),Sd(r,n,Mr,Lm,13,.0035),n.fireWait=.073,n.heat=Math.min(1,n.heat+.0274),n.heat>=1&&(n.jam=!0,r.emit("overheat"))):(n.heat=Math.max(0,n.heat-i*(n.jam?.324:.456)),n.jam&&n.heat<=.018&&(n.jam=!1,r.emit("cooled"))),e.missile&&(n.trigger=1,n.ammo===0?r.emit("empty"):r.locked||r.emit("acquire")),t.missile||(n.trigger=0),n.trigger>0&&r.locked&&n.launchWait===0&&n.ammo>0&&r.target.tracked===0&&(bd(r,n,r.target),n.trigger=0)}var Td=1e3;function wd(r){return!!r?.counter&&r.hp>r.maxHp*.5}function Iv(r,t,e){return!t.friendly||!wd(e)||t.launchRange<=Td||t.distance>498||t.age<.42?!1:(e.counter--,e.decoyTime=2.25,e.tracked=Math.max(0,e.tracked-1),e.cool=0,t.lured=!0,t.target=null,t.life=t.age+.69,t.dir.addScaledVector(e.right,e.side*.32).addScaledVector(e.up,-.22).normalize(),r.stats.decoys++,r.emit("counter",{target:e}),!0)}function Im(r,t){let{x:e,y:i,z:n}=t.pos;return i<0||i<r.terrain.at(e,n)||i<315&&i<Yl(e,n,i)}function Fm(r,t){let e=r.player,i=r.bullets,n=0;for(let a of i){if(a.age+=t,a.age>a.life)continue;a.last.copy(a.pos),a.pos.addScaledVector(a.v,t);let o=Im(r,a);if(o&&a.pos.distanceToSquared(e.pos)<760*760&&r.emit("surface",{pos:a.pos,water:a.pos.y<=0&&r.terrain.at(a.pos.x,a.pos.z)<=0}),!o)if(a.friendly){for(let l of r.enemies)if(l.alive&&_d(a.last,a.pos,l,23)){r.stats.hits++,r.damage(l,a.power,"gun"),o=!0;break}}else e.alive&&_d(a.last,a.pos,e,12)?(r.damage(e,a.power,"gun",a),o=!0):e.alive&&!a.passed&&a.pos.distanceToSquared(e.pos)<14161&&Pa.subVectors(a.pos,e.pos).dot(Ia.subVectors(a.v,e.velocity))>0&&(a.passed=!0,r.emit("whiz",{pos:a.pos,dir:a.v}));o||(i[n++]=a)}i.length=n,n=0;let s=r.missiles;r.incoming=null;for(let a of s){a.age+=t,a.last.copy(a.pos),a.speed=Math.min(a.friendly?863:525,a.speed+t*(a.friendly?293:124));let o=a.target;if(o?.alive&&Iv(r,a,o)&&(o=null),o?.alive&&a.age>.087){let h=Um(a.pos,o,a.speed);Pm.subVectors(o.pos,a.pos).addScaledVector(o.velocity,h*.91).normalize(),gd(a.dir,Pm,(a.friendly?2.91:.51*r.difficulty.skill)*t)}a.pos.addScaledVector(a.dir,a.speed*t);let l=a.age>=a.life||Im(r,a),c=!1;o?.alive&&!l&&(a.distance=a.pos.distanceTo(o.pos),_d(a.last,a.pos,o,a.friendly?53:28)?(a.friendly&&r.stats.missileHits++,r.damage(o,a.friendly?100:23,"missile",a),c=l=!0):!a.friendly&&(!r.incoming||a.distance<r.incoming.distance)&&(r.incoming=a)),l||o&&!o.alive?(a.friendly&&o&&(o.tracked=Math.max(0,o.tracked-1)),c||r.emit("burst",{pos:a.pos.clone(),friendly:a.friendly})):s[n++]=a}s.length=n}var Ad=30,Lv=25,Om=205,Dv=[[0,1750,0],[-2280,690,-140],[2300,-350,100],[0,-2450,-20]],fc=new b;function Bm(r,t){return Dv.map(([e,i,n],s)=>{let a=t.pos.clone().addScaledVector(t.right,e).addScaledVector(t.forward,i),o=a.clone().sub(t.pos).normalize(),l=0;for(let c=-400;c<=400;c+=80)for(let h=-400;h<=400;h+=80)l=Math.max(l,r.at(a.x+c,a.z+h));return a.y=Math.max(a.y+n,l+Om+260),{id:s,pos:a,dir:o,r:Om,readyAt:0}})}function zm(r){let t=r.player;if(!(r.result||!t.alive))for(let e of r.supplyGates){if(r.time<e.readyAt)continue;let i=fc.subVectors(t.last,e.pos).dot(e.dir),n=fc.subVectors(t.pos,e.pos).dot(e.dir);if(!(i<0&&n>=0||i>0&&n<=0)||(fc.copy(t.last).lerp(t.pos,i/(i-n)),fc.distanceToSquared(e.pos)>=e.r*e.r))continue;let s=Math.max(0,Math.min(Lv,t.maxHp-t.hp)),a=Math.max(0,ps-t.ammo),o=t.jam||t.heat>0;if(r.lastSupply={time:r.time,id:e.id,recovery:s,ammo:a,cooled:o,hp:t.hp+s,stock:t.ammo+a},!s&&!a&&!o)return;t.hp+=s,t.ammo+=a,t.heat=0,t.jam=!1,e.readyAt=r.time+Ad,r.emit("supply",r.lastSupply);return}}var Uv=new b(0,0,1),mc=class{constructor(t,e){this.scene=t,this.time=e.u.uTime,this.ring=new $r(.77,1.28,128),this.list=[]}create(){let t=new Wt({side:ce,transparent:!0,forceSinglePass:!0,depthWrite:!1,uniforms:{uTime:this.time,uCharge:kt(1),uFade:kt(1)},vertexShader:`
        varying vec2 vPos;
        void main(){
          vPos=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,fragmentShader:`
        varying vec2 vPos;
        uniform float uTime,uCharge,uFade;
        void main(){
          float r=length(vPos),a=atan(vPos.x,vPos.y);
          float aa=clamp(.63*fwidth(r),.001,.06);
          float t=a/6.2831853;
          float tooth=abs(fract(16.*t-uTime*.17+.5)-.5);
          float edge=1.086+.068*(1.-smoothstep(.155,.244,tooth));
          float band=smoothstep(1.-aa,1.+aa,r)*(1.-smoothstep(edge-aa,edge+aa,r));
          float rim=1.-smoothstep(.006,.011+aa,abs(r-1.016));
          float pulse=.5+.5*cos(4.*a-uTime*1.8);
          float glow=exp(-17.*abs(r-1.042));
          float x=abs(fract(8.*t)-.5)*.7854;
          float tip=.925+.013*sin(3.*uTime);
          float pointer=smoothstep(tip-.065+x-aa,tip-.065+x+aa,r)*(1.-smoothstep(tip-aa,tip+aa,r));
          vec3 color=mix(vec3(.015,.97,.39),vec3(.79,1.,.88),.85*rim+.16*pulse);
          float alpha=band*(.41+.09*pulse)+.14*glow+.21*rim+.58*pointer;
          if(uCharge<1.){
            float fill=1.-smoothstep(uCharge-.01,uCharge+.01,abs(t)*2.);
            color=mix(vec3(.36,.52,.64),vec3(.61,.91,1.),fill);
            alpha=band*.38+rim*.23;
          }
          gl_FragColor=vec4(color,min(.74,alpha)*uFade);
        }`}),e=new Ht(this.ring,t);return e.renderOrder=2,this.scene.add(e),this.list.push(e),e}update(t,e){let i=e||t.result?[]:t.supplyGates;for(let n=0;n<Math.max(this.list.length,i.length);n++){let s=i[n],a=this.list[n]||this.create(),o=s?t.player.pos.distanceTo(s.pos):1/0;if(a.visible=o<9e3,!a.visible)continue;a.position.copy(s.pos),a.scale.setScalar(s.r),a.quaternion.setFromUnitVectors(Uv,s.dir);let l=a.material.uniforms;l.uCharge.value=1-Math.max(0,s.readyAt-t.time)/Ad,l.uFade.value=1-$t(3200,9e3,o)}}};var fs=3424851,Nv=1778737,Sr=725272,ms=593428,br=7701401,bn=2437184,gc=1,Fv=2,gs=Math.tan(30*Fi),Je=(r,t,e=1)=>[r*e*gs,t*e*gs,-e],Gm=[0,0,1];function Ov(){let r=new ii;function t(h,u,p,d=0){r.face(h.map(([m,f])=>Je(m,f,u)),p,d,Gm)}function e(h,u,p,d,m,f,x,g=6){r.pipe(Je(h,u,m),Je(p,d,m),f*m*gs,f*m*gs,x,0,g)}function i(h,u,p,d,m,f,x=0){t([[h-p/2,u-d/2],[h+p/2,u-d/2],[h+p/2,u+d/2],[h-p/2,u+d/2]],m,f,x)}function n(h,u,p,d,m,f,x){i(h,u,p,d,f,x),i(h,u,p-m,d-m,f-.006,Sr),e(h-p/2,u+d/2,h+p/2,u+d/2,f,.009,br);for(let g of[-1,1])e(h+g*p/2,u-d/2,h+g*p/2,u+d/2,f,.007,bn),s(h+g*(p/2-.025),u+d/2-.025,f-.016,.009)}function s(h,u,p,d=.015){r.pipe(Je(h,u,p+.014),Je(h,u,p),d*p*gs,d*p*gs,br,0,7),e(h-d*.54,u-d*.3,h+d*.54,u+d*.3,p-.001,d*.13,Sr,4)}let a=(h,u=1,p=0)=>Je(Math.sin(h)*1.686*u,Math.cos(h)*1.099*u-.079,1.14-.12*Math.abs(h)+p),o=[[.967,.016,Sr],[.975,-.004,br],[.979,-.006,bn],[.987,-.016,fs],[.992,-.029,Sr],[1.004,-.032,4805472],[1.057,-.026,2701123],[1.068,-.021,5070704],[1.074,-.012,659736],[1.091,.017,ms]];for(let h=-32;h<32;h++){let u=h*.068,p=(h+1)*.068;for(let d=1;d<o.length;d++){let[m,f,x]=o[d-1],[g,v]=o[d];r.face([a(u,m,f),a(p,m,f),a(p,g,v),a(u,g,v)],x)}if(h%2===0){let d=a(u,1.03,-.036);r.ellipsoid(d,[.008,.008,.0045],br,0,7,4),r.ellipsoid(Bi(d,[0,0,.003]),[.0035,.0035,.0027],ms,0,6,3)}h%5===0&&r.face([a(u,1.011,-.04),a(u+.028,1.011,-.04),a(u+.028,1.048,-.04),a(u,1.048,-.04)],bn)}let l=[[-2.8,-.86],[-1.83,-.72],[-1.33,-.59],[-.91,-.47],[-.65,-.42],[-.51,-.405],[-.427,-.372],[.427,-.372],[.51,-.405],[.65,-.42],[.91,-.47],[1.33,-.59],[1.83,-.72],[2.8,-.86]];for(let h=0;h<l.length-1;h++){let[u,p]=l[h],[d,m]=l[h+1];t([[u,p],[d,m],[d,-1.47],[u,-1.47]],.97,Nv),r.face([Je(u,p,.964),Je(d,m,.964),Je(d,m-.141,.75),Je(u,p-.141,.75)],bn),e(u,p,d,m,.968,.018,Sr),e(u,p-.014,d,m-.014,.941,.008,fs),e(u,p-.143,d,m-.143,.753,.024,ms),h%2===0&&s(u,p-.084,.814)}t([[-1.86,-1.31],[-1.86,-.82],[-.89,-.579],[.89,-.579],[1.86,-.82],[1.86,-1.31]],.642,ms);for(let h of[-1,1]){let u=(m,f,x)=>Je(h*m,f,x),p=(m,f,x,g,v,_,M)=>e(h*m,f,h*x,g,v,_,M);p(1.594,-.52,1.96,.34,.731,.027,bn),p(1.52,-.57,1.726,-.164,.68,.024,14263093);for(let m=0;m<6;m++){let f=1.52+m*.034,x=-.57+m*.067;p(f,x,f+.016,x+.032,.68,.025,ms)}r.face([u(.428,-.39,.958),u(.571,-.415,.958),u(.516,-.617,.692),u(.359,-.61,.692)],fs),p(.384,-.601,.434,-.39,.676,.027,bn),p(.429,-.41,.443,-.28,.946,.017,Sr),s(.471*h,-.48,.719,.019),i(h*.614,-.53,.15,.066,.731,Sr);for(let m=0;m<3;m++)i(h*(.57+m*.045),-.53,.031,.033,.722,m===1?14849593:7402423,Fv);n(h*1.179,-.869,.677,.561,.05,.578,bn),i(h*1.179,-.896,.548,.455,.554,533548);for(let m=-2;m<=2;m++){let f=h*1.179+m*.091;i(f,-.639,.058,.028,.545,br),i(f,-.644,.055,.024,.54,fs),i(f,-.643,.023,.003,.534,10088429,gc)}for(let m=0;m<6;m++)for(let f of[.881,1.475])i(h*f,-.714-.059*m,.027,.036,.537,fs),i(h*f,-.71-.059*m,.015,.003,.534,br);n(h*.666,-.844,.293,.479,.021,.561,bn);let d=h*.666;for(let m=0;m<2;m++){let f=-.738-m*.204;r.pipe(Je(d,f,.553),Je(d,f,.535),.035,.035,br,0,28),r.pipe(Je(d,f,.534),Je(d,f,.522),.031,.031,792094,0,28);for(let x=0;x<24;x++){let g=x*se/27-.8,v=Math.cos(g),_=Math.sin(g),M=x%3===0?.074:.083;e(d+.093*v,f+.093*_,d+M*v,f+M*_,.517,.0024,x>19?16735290:13687498,4)}for(let x=0;x<4;x++)i(d-.053+x*.036,f-.04,.022,.012,.514,6536871,gc);s(d,f,.501,.009)}}n(0,-.817,.912,.481,.042,.572,fs),i(0,-.863,.83,.437,.548,598058);let c=[6023113,15448132,15622945];for(let h=-6;h<=6;h++)i(h*.063,-.618,.05,.025,.544,bn),(h<-3||h>4)&&i(h*.063,-.617,.029,.006,.54,c[(h+6)%3],gc);t([[-.4,-.529],[-.296,-.428],[.296,-.428],[.4,-.529]],.702,ms),i(0,-.486,.46,.061,.696,927016);for(let h=0;h<13;h++)i((h-6)*.029,-.485,.021,.019,.693,h<9?6815728:2245713,gc);return r.build()}function Bv(){let r=new ii,e=[[-.46,-.425],[-.498,.325],[-.343,.489],[.343,.489],[.498,.325],[.46,-.425]].map(([i,n])=>Je(i,n,1.07+n*.087));r.face(e,5110741,0,Gm);for(let i=1;i<e.length;i++)r.pipe(e[i-1],e[i],.0024,.0024,11921894,1,5);return r.build()}var zv=`
  attribute vec4 paint;
  varying vec4 vPaint;
  varying vec3 vN,vP;
  void main(){
    vP=position;
    vN=normal;
    vPaint=paint;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,kv=`
  varying vec4 vPaint;
  varying vec3 vN,vP;
  uniform vec3 uLocalSun,uKey;
  uniform sampler2D uGrain;
  uniform float uTime,uDanger,uOpacity;
  void main(){
    vec3 n=normalize(vN);
    vec3 v=normalize(-vP);
    if(dot(n,v)<0.)n=-n;
    float lit=max(0.,dot(n,uLocalSun));
    float spec=pow(max(0.,dot(n,normalize(v+uLocalSun))),31.);
    vec3 base=vPaint.rgb;
    float grain=texture2D(uGrain,(vP.xy+vP.z*.61)*11.).b;
    vec3 color=base*(.658+lit*.86*uKey+grain*.32)+.35*spec*uKey;
    if(vPaint.a>.5)color=base*.9;
    if(vPaint.a>1.5)color=mix(base*.46,vec3(1.,.25,.09),uDanger*step(0.,cos(uTime*21.)));
    gl_FragColor=vec4(color,uOpacity);
  }`,Gv=`
  varying vec4 vPaint;
  varying vec3 vP;
  uniform float uOpacity;
  void main(){
    float t=smoothstep(.17,.34,abs(vP.x));
    vec3 color=mix(vec3(.055,.35,.34),vec3(.42,.91,.86),t);
    gl_FragColor=vec4(color,(vPaint.a>.5?.49:.071+.081*t)*uOpacity);
  }`,km=new pe,vc=class{constructor(t){this.view=t,this.scene=new ir,this.camera=new Ue(60,16/9,.025,3),this.u={...t.light.u,uLocalSun:kt(new b),uDanger:kt(0),uOpacity:kt(0)};let e=(i,n,s)=>{let a=new Wt({uniforms:this.u,transparent:!0,side:ce,forceSinglePass:!0,depthWrite:s===0,vertexShader:zv,fragmentShader:n}),o=new Ht(i,a);o.renderOrder=s,this.scene.add(o)};e(Ov(),kv,0),e(Bv(),Gv,1)}draw(t,e){let{renderer:i,camera:n,light:s}=this.view,a=t.player;km.copy(a.q).invert(),this.u.uLocalSun.value.copy(s.u.uSun.value).applyQuaternion(km),this.u.uDanger.value=Number(a.low||a.stall||!!t.incoming),this.u.uOpacity.value=e;let o=this.camera;o.aspect=n.aspect,o.position.x=.0058*Math.sin(a.bank),o.position.y=.015*(1-e)+.0011*ft(a.g-1,-6,7),o.position.z=.17*(1-e),o.updateProjectionMatrix(),i.autoClear=!1,i.clearDepth(),i.render(this.scene,o),i.autoClear=!0}};var qT=new b,Vm=new b,Ed=new b,YT=new b,Hm=new b(1,0,0),Vv=new b(0,1,0),Hv=new b(0,0,1),Cd=new pe,xc=class{constructor(t){this.view=t,this.library=new ec(t.light),this.effects=new lc(t),this.supplies=new mc(t.scene,t.light),this.interior=new vc(t),this.hero=new wa(t.scene,this.library),this.bandits=Array.from({length:6},()=>new wa(t.scene,this.library,3)),this.eye=0,this.mode=0,this.cameraQ=new pe,this.fresh=!0,this.fov=56,this.look=0,this.blur=0}reset(t=0,e=!1){e||this.effects.reset(),this.mode=t,this.eye=t===1?1:0,this.look=0,this.fresh=!0}camera(t,e,i){let n=t.player,s=this.view.camera,a=i.time??t.time,o=this.mode,l=o===0||o===1,c=i.rear&&l,h=o===1&&!c?1:0,u=Math.max(.001,e)*2.14;this.eye+=ft(h-this.eye,-u,u);let p=$t(0,1,this.eye),d=i.zoom&&!c,m=(d?33:c?64:he(55.8,63,p))+n.throttle*4.1;if(this.fresh&&(this.cameraQ.copy(n.q),this.fov=m),this.cameraQ.slerp(n.q,1-Math.exp(-e*(10+23*p))),l&&!c){s.quaternion.copy(this.cameraQ).slerp(n.q,p*.97);let x=ft(.835/s.aspect,1,2.65);if(s.position.set(0,he(5.14*x,1.493,p),he(24.5*x,-4.53,p)),d&&(s.position.y+=1.15*(1-p)),s.position.applyQuaternion(s.quaternion).add(n.pos),s.quaternion.multiply(Cd.setFromAxisAngle(Hm,-.047*(1-p))),i.shake!==!1){let g=t.shake*.008+Math.max(0,Math.abs(n.g)-5)*19e-5;s.quaternion.multiply(Cd.setFromAxisAngle(Hm,g*Math.sin(118*a))),s.quaternion.multiply(Cd.setFromAxisAngle(Hv,g*Math.sin(171*a)))}}else{let x=(i.radius??20)*ft(1/s.aspect,1,2.75),g=i.yaw??.46+a*.25,v=i.pitch??.26,_=i.focus||n;c?Ed.set(0,4.27,-23):(Ed.set(x*Math.sin(g)*Math.cos(v),x*Math.sin(v),x*Math.cos(g)*Math.cos(v)),m=i.fov??49),s.position.copy(Ed).applyQuaternion(_.q).add(_.pos),s.up.copy(_.up).lerp(Vv,i.level??.48).normalize(),Vm.copy(_.pos),s.lookAt(Vm)}let f=t.terrain.at(s.position.x,s.position.z);if(s.position.y=Math.max(s.position.y,f+3),this.fov=this.fresh?m:en(this.fov,m,11,e),s.fov=this.fov,i.finish){let x=s.aspect>1.12;s.setViewOffset(innerWidth,innerHeight,x?-.18*innerWidth:0,x?0:.21*innerHeight,innerWidth,innerHeight)}else s.view?.enabled?s.clearViewOffset():s.updateProjectionMatrix();this.fresh=!1,this.cockpit=l&&!c?$t(.51,.94,p):0}show(t,e,i={}){let n=this.view,s=n.camera;this.camera(t,e,i);let a=t.player;!a.alive||this.cockpit>.02||s.position.distanceTo(a.pos)<10.7?this.hero.hide():this.hero.show(a,s,n.canvas.height,t.config.paint);for(let o=0;o<this.bandits.length;o++){let l=this.bandits[o],c=t.enemies[o];if(!c?.alive)l.hide();else{let h=1+$t(60,830,c.range)*.69;l.show(c,s,n.canvas.height,c.leader?4:3,h)}}this.supplies.update(t,i.preview),this.effects.update(t,i.time??t.time,s),n.light.set(t.mission.sky),sm(n.light.u,a),n.frame(i.time??t.time,t.mission.sky),this.cockpit>.005&&a.alive&&this.interior.draw(t,this.cockpit)}};var Rd=[{height:432,detail:0},{height:540,detail:0},{height:612,detail:0},{height:720,detail:1},{height:810,detail:1},{height:900,detail:1},{height:1080,detail:2},{height:1260,detail:2},{height:1440,detail:2}],_c=class{constructor(t){this.view=t,this.index=3,this.mode=0,this.cadence=60,this.hold=0,this.clear()}clear(){this.t=0,this.frames=0,this.slow=0,this.quick=0,this.overloaded=0}probe(){this.cadence=60,this.hold=1.18,this.clear()}set(t,e=!1){this.mode=t,t!==0?this.index=[3,1,4,7][t]:this.index=Math.min(this.index,this.maximum()),this.preview=e,this.hold=1.15,this.clear(),this.apply()}maximum(){let t=0;for(;t<Rd.length-1&&Rd[t].height<innerHeight*devicePixelRatio*.98;)t++;return t}apply(){let t=Rd[this.preview?Math.min(5,this.index):this.index];this.view.resize(innerWidth,innerHeight,t.height),this.view.quality=t.detail}sample(t,e=60,i=!1){if(this.mode!==0&&!i||t<=0||t>.3)return;if(this.hold>0){this.hold-=t;return}if(this.frames++,this.t+=t,this.t<1.42)return;let n=this.frames/this.t;this.t=this.frames=0;let s=e*.81;this.slow=n<s?this.slow+1:0,this.quick=n>e*.968?this.quick+1:0;let a=i&&e===60&&(this.mode!==0||this.index<=3);if(this.overloaded=a&&n<s?this.overloaded+1:0,this.overloaded>=2){this.cadence=30,this.clear(),this.hold=1.12;return}if(this.mode!==0||this.overloaded)return;let o=Math.min(this.maximum(),e<50?4:6),l=this.index;(n<s*.79||this.slow>=2)&&(l=Math.max(0,l-1)),this.quick>=6&&l<o&&l++,l!==this.index&&(this.index=l,this.hold=1.33,this.clear(),this.apply())}};var Xt="#8affed",Vt="#f5fcff";var Le="#ffcd51",zi="#ff6545",Wm="#a4bdd0",Xm="#071627",Me="rgba(3,16,32,.78)",Pd="rgba(193,243,255,.45)",yc='"Bahnschrift","Yu Gothic UI","Meiryo",sans-serif',Sc='"Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif',He="#041729db",Mc=class{constructor(t){this.c=t}line(t,e,i,n,s,a=1.5){let o=this.c;o.strokeStyle=s,o.lineWidth=a,o.beginPath(),o.moveTo(t,e),o.lineTo(i,n),o.stroke()}rect(t,e,i,n,s){let a=this.c;a.fillStyle=s,a.fillRect(t,e,i,n)}border(t,e,i,n,s,a=1){let o=this.c;o.strokeStyle=s,o.lineWidth=a,o.strokeRect(t,e,i,n)}linePath(t,e,i=1.5){let n=this.c;n.beginPath(),n.moveTo(t[0],t[1]);for(let s=2;s<t.length;s+=2)n.lineTo(t[s],t[s+1]);n.lineWidth=i,n.strokeStyle=e,n.stroke()}poly(t,e,i=null,n=1){let s=this.c;s.beginPath(),s.moveTo(t[0],t[1]);for(let a=2;a<t.length;a+=2)s.lineTo(t[a],t[a+1]);s.closePath(),e&&(s.fillStyle=e,s.fill()),i&&(s.lineWidth=n,s.strokeStyle=i,s.stroke())}arc(t,e,i,n,s=1.5,a=0,o=se){let l=this.c;l.lineWidth=s,l.strokeStyle=n,l.beginPath(),l.arc(t,e,i,a,o),l.stroke()}dot(t,e,i,n){let s=this.c;s.fillStyle=n,s.beginPath(),s.arc(t,e,i,0,se),s.fill()}text(t,e,i,n=16,s=Vt,a="left",o=0,l=600,c=yc,h=2048){let u=this.c;u.font=l+" "+n+"px "+c,u.textAlign=a,u.textBaseline="middle",o&&(u.lineJoin="round",u.strokeStyle=He,u.lineWidth=o,u.strokeText(t,e,i,h)),u.fillStyle=s,u.fillText(t,e,i,h)}pill(t,e,i,n=14,s=Vt,a=Me,o=0){let l=this.c;l.font="600 "+n+"px "+yc;let c=Math.max(o,l.measureText(t).width+n*.98);return this.rect(e-c/2,i-n*.735,c,n*1.47,a),this.text(t,e,i+1,n,s,"center"),c}panel(t,e,i,n,s=Me,a=0){this.poly([t+a,e,t+i,e,t+i,e+n-a,t+i-a,e+n,t,e+n,t,e+a],s)}fighter(t,e,i,n,s=0){let a=this.c;a.save(),a.translate(t,e),a.rotate(s),a.scale(i,i),this.poly([0,-10,2,-4,2,-1,8,3,8,5,2,3,2,6,4,8,-4,8,-2,6,-2,3,-8,5,-8,3,-2,-1,-2,-4],n),a.restore()}};var Id="#6dffaf",Wv="#bbd2df";function Ld(r,t,e,i,n=Id){r.arc(t,e,i,He,4),r.arc(t,e,i,n,2.1)}function jm(r,t,e,i,n,s){let a=r.c,o=n*1.84,l=s?Id:Wv;a.font="600 "+n+"px "+yc;let c=Math.ceil(a.measureText(t).width+n*1.6),h=e-c/2,u=i-o/2;r.panel(h,u,c,o,s?"#062b26e9":He,5),r.text(t,e,i+1,n,l,"center")}function qm(r,t,e,i,n,s,a,o){if(!t.supplyGates.length||t.result)return;let l=t.player,c=l.hp<=50||l.ammo<=2,h,u;for(let g of t.supplyGates){let v=l.pos.distanceTo(g.pos),_=o(g.pos,e,i,n);c&&g.readyAt<=t.time&&(!h||v<h.d)&&(h={spot:_,d:v}),!(!_.on||a&&_.y>n*.69||v>7500)&&(!u||v<u.d)&&(u={gate:g,d:v,spot:_})}if(u){let{spot:g,gate:v,d:_}=u,M=v.r*e.projectionMatrix.elements[5]*n/(2*g.depth),T=s?21:15,y=g.y-M*1.15-T*1.56,E=s?n*.16+76:154,D=Math.ceil(v.readyAt-t.time);if(y>E&&_>v.r){let L=D>0?"\u518D\u88DC\u7D66  "+D+" \u79D2":"\u88DC\u7D66  "+Math.round(_)+" m";r.c.save(),r.c.globalAlpha=$t(E,E+25,y)*(1-$t(5900,7500,_)),jm(r,L,ft(g.x,5*T,i-5*T),y,T,D<=0),r.c.restore()}if(D<=0)return}if(!h||h.spot.on||h.d<300)return;let p=h.spot.angle,d=s?1.38:1,m=i*(.5+Math.sin(p)*.39),f=n*(.435-Math.cos(p)*(a?.19:.23)),x=r.c;x.save(),x.translate(m,f),x.rotate(p),x.scale(d,d),r.poly([0,-18,7,-10,-7,-10],Id,He,1.8),Ld(r,0,0,6.4),x.restore()}function Ym(r,t,e,i,n){let s=t.lastSupply;if(!s)return;let a=t.time-s.time,o=s.recovery||s.ammo||s.cooled,l=o?2.45:1.45;if(a<0||a>=l)return;let c=[];s.recovery&&c.push("\u8010\u4E45 "+(s.hp-s.recovery)+"\u2192"+s.hp),s.ammo&&c.push("MSL "+(s.stock-s.ammo)+"\u2192"+s.stock),s.cooled&&c.push("\u6A5F\u9283\u51B7\u5374");let h=o?"\u88DC\u7D66\u5B8C\u4E86\u3000"+c.join("\u3000"):"\u8010\u4E45\u30FB\u5F3E\u85AC\u306F\u6E80\u30BF\u30F3";r.c.save(),r.c.globalAlpha=1-$t(l-.42,l,a),jm(r,h,e,i-8*(1-$t(0,.15,a)),n?22:18,!0),r.c.restore()}var Xv=["N","NE","E","SE","S","SW","W","NW"],f2=se*.25;function Zm(r,t,e,i,n,s){let a=t.player,o=r.c,l=e*.5,c=i*.5,h=Math.min(i/768,e/1e3),u=i*.916,p=Math.min(c*1.18,l-117*h),d=ft(58+a.speed*.09+a.throttle*13,30,100),m=[a.speed/380,a.agl%1e3/1e3,d/100,(a.g+5)/17];for(let x=0;x<4;x++){let g=l+(x<2?-1:1)*c*.666,v=i*.5+c*(.738+x%2*.204),_=m[x]*Math.PI*1.74+Math.PI*.65;r.line(g,v,g+Math.cos(_)*c*.071,v+Math.sin(_)*c*.071,Vt,1.72),r.dot(g,v,c*.008,zi)}if(p-c*.666<110*h)for(let x of[-1,1]){let g=l+x*p;r.panel(g-110*h,u-66*h,220*h,132*h,"#111c28",9),r.panel(g-105*h,u-61*h,210*h,122*h,"#04101c",5)}Ud(r,t,n,l-p,u-2,52*h,s),o.save(),o.translate(l+p,u),o.scale(h,h),Nd(r,a,102,53,!0),o.restore(),o.save(),o.translate(l,u),o.scale(h,h),r.rect(-155,-59,310,124,"#041416"),o.save(),o.beginPath(),o.arc(0,-1,50,0,se),o.clip(),o.rotate(-a.bank);let f=ft(a.pitch*59,-46,46);r.rect(-72,-75,144,75+f,"#145884"),r.rect(-72,f,144,93,"#734626"),r.line(-65,f,65,f,"#dbf7ff",1.8);for(let x=-6;x<=6;x++)if(x!==0){let g=x%2?11:19;r.line(-g,f+x*11,g,f+x*11,Vt,1.02)}o.restore(),r.arc(0,-1,51,"#769697",2),r.linePath([-37,0,-15,0,-10,7,0,0,10,7,15,0,37,0],Le,2.8),r.text("HDG",-131,-35,12,Xt),r.text(Ie(Math.round(Ra(a))%360,3),-131,-12,23,Xt),r.text("FLR  "+(a.flareWait?a.flareWait.toFixed(1):"RDY"),-131,27,14,a.flareWait?Le:Xt),r.text("ENG",130,-35,12,Xt,"right"),r.text(Math.round(d)+"%",130,-12,23,Xt,"right");for(let x=0;x<10;x++)for(let g=0;g<2;g++)r.rect(73+x*6,14+12*g,4,7,x<d/10?x>7?Le:Xt:"#263f42");o.restore()}function Km(r,t,e,i){let n=r.c,s=Ra(t),a=n.createLinearGradient(e-206,i,e+206,i);a.addColorStop(0,"#08192900"),a.addColorStop(.34,"#06162999"),a.addColorStop(.66,"#06162999"),a.addColorStop(1,"#08192900"),r.rect(e-206,i-16,412,41,a);for(let o=Math.ceil((s-42)/5)*5;o<s+42;o+=5){let l=e+(o-s)*4.82,c=Ul(o,360),h=c%15===0;r.line(l,i+11,l,i+(h?21:16),h?Vt:Pd,1.5),h&&Math.abs(o-s)>8.7&&r.text(c%45===0?Xv[c/45]:Ie(c,3),l,i+1,14,Vt,"center",2.6)}r.poly([e-26,i-13,e+26,i-13,e+26,i+12,e+5,i+12,e,i+18,e-5,i+12,e-26,i+12],Me,Xt,1.4),r.text(Ie(Math.round(s)%360,3),e,i+1,19,Xt,"center")}function Dd(r,t,e,i,n,s){let a=n<0,o=a?t.speed*3.6:t.pos.y,l=a?t.stall:t.low,c=l?Le:Xt,h=a?25:50,u=e-53;if(!s){let p=e-n*60,d=r.c.createLinearGradient(p,i-102,p,i+102);d.addColorStop(0,"#0b182600"),d.addColorStop(.45,"#0319287a"),d.addColorStop(.55,"#0319287a"),d.addColorStop(1,"#0b182600"),r.rect(p-10,i-102,20,204,d),r.line(p,i-99,p,i+99,"#00253786",3.4),r.line(p,i-99,p,i+99,"#b1ffefe0",1.28);for(let m=Math.max(0,Math.ceil(o/h-6));m<o/h+6;m++){let f=i-(m-o/h)*16.25;if(Math.abs(i-f)<18)continue;let x=m%4===0?13:6;r.line(p,f,p-n*x,f,"#00253792",3.4),r.line(p,f,p-n*x,f,Xt,1.3),m%4===0&&Math.abs(i-f)<83&&r.text(Math.round(m*h),p-17*n,f,12,Vt,a?"left":"right",2)}}r.poly([u,i-17,u+106,i-17,u+106+(a?9:0),i,u+106,i+17,u,i+17,u-(a?0:9),i],Me,c,1.35),r.text(Ie(o,a?3:1),e+8,i+2,25,c,"right"),r.text(a?"km/h":"m",e+14,i+5,13,Vt),!s&&(r.text(a?"S P D":"A L T",e,i-31,14,Vt,"center",3),r.text(a?"M "+(t.speed/340).toFixed(2):"AGL "+Ie(t.agl,1),e,i+35,15,l?Le:Vt,"center",3),r.text(a?t.g.toFixed(1)+" G":(t.climb>=0?"+":"")+Math.round(t.climb)+" m/s",e,i+55,13,Vt,"center",2.7))}function Jm(r,t,e,i,n,s,a){let o=r.c,l=.5*s*e.projectionMatrix.elements[5];o.save(),o.translate(i,n),a&&(o.beginPath(),o.rect(-s*.235,-s*.209,s*.47,s*.386),o.clip()),o.rotate(-t.bank);let c=t.pitch*mr,h=Math.round(c/5)*5,u=a?152:125,p=a?178:104;o.beginPath(),o.rect(-u-32,-p,u*2+64,p*2),o.clip();for(let f=h-20;f<=h+20;f+=5){if(Math.abs(f)>90)continue;let x=l*Math.tan((c-f)*Fi);if(Math.abs(x)>p-10)continue;let g=f===0?u:f%10===0?u*.76:u*.57,v=a?42:60;if(!(g<=v)){o.globalAlpha=(a?.87:.57)*ft((p-Math.abs(x))/50,.2,1),f<0&&o.setLineDash([5,4]);for(let _ of[-1,1]){let M=v*_,T=g*_,y=x+(f>=0?6:-6);r.linePath([M,x,T,x,T,y],He,3),r.linePath([M,x,T,x,T,y],Xt,1.4),a&&f%10===0&&(o.setLineDash([]),r.text(f,T+_*9,x,13,Xt,_>0?"left":"right",2.3),f<0&&o.setLineDash([5,4]))}}}if(o.restore(),!a)return;let d=205;for(let f=-60;f<=60;f+=15){let x=Math.sin(f*Fi),g=Math.cos(f*Fi),v=d+(f%30===0?10:5);r.line(i+d*x,n-d*g,i+v*x,n-v*g,He,3.1),r.line(i+d*x,n-d*g,i+v*x,n-v*g,Xt,1.5)}let m=ft(-t.bank,-1.05,1.05);o.save(),o.translate(i,n),o.rotate(m),r.poly([-6,-d+14,0,-d+2,6,-d+14],Xt,He),o.restore()}function Ud(r,t,e,i,n,s,a=5200){let o=r.c,l=t.player,c=s/a;if(o.save(),o.translate(i,n),r.dot(0,0,s+4,"#061525d9"),r.arc(0,0,s+3,"#a8d3e483",1),o.beginPath(),o.arc(0,0,s,0,se),o.clip(),o.save(),o.rotate(-l.heading),e?.naturalWidth){let d=$u*c;o.globalAlpha=.42,o.drawImage(e,-d/2-l.pos.x*c,-d/2-l.pos.z*c,d,d),o.globalAlpha=1}r.text("N",0,-s+13,14,Vt,"center",2);for(let d=0;d<36;d++){let m=d*se/36,f=Math.sin(m),x=Math.cos(m),g=s-(d%9===0?9:4);r.line(f*g,x*g,f*s,x*s,Pd,1.35)}o.restore(),r.poly([0,0,-s*.51,-s,s*.51,-s],"#76fff10f");for(let d of[-1,1])r.line(0,0,d*s*.51,-s,"#9fdcd76b",1);r.arc(0,0,s*.5,"#a5ece15c",1),r.arc(0,0,s*.2,"#a5ece14d",1),r.line(-s,0,s,0,"#b3edd85e",1),r.line(0,-s,0,s,"#b3edd85e",1);let h=Math.sin(l.heading),u=Math.cos(l.heading);function p(d,m,f,x,g=!1,v=!1){let _=(d.x-l.pos.x)*c,M=(d.z-l.pos.z)*c,T=Math.hypot(_,M),y=Math.min(1,(s-7)/Math.max(1,T)),E=y*(_*u+M*h),D=y*(-_*h+M*u);if(v){Ld(r,E,D,f,m);return}g&&r.arc(E,D,9.3,m,1.75),x!=null?r.fighter(E,D,f,m,x-l.heading):r.dot(E,D,f,m)}for(let d of t.supplyGates)p(d.pos,d.readyAt>t.time?"#8495ab":void 0,4.7,null,!1,!0);for(let d of t.missiles)p(d.pos,d.friendly?Xt:zi,3.25);for(let d of t.enemies)d.alive&&p(d.pos,t.target===d?Le:"#ff6643",.71,d.heading,t.target===d);r.fighter(0,0,.92,Xt),o.restore(),r.pill((a/1e3).toFixed(1)+" km",i,n+s,12,Vt,Me,60)}function Nd(r,t,e,i,n=!1){let s=n?205:231,a=n?107:133,o=e-s;r.panel(o,i-a,s,a,Me,11);let l=t.hp<=28?zi:t.hp<=53?Le:Xt,c=t.jam?zi:t.heat>.72?Le:Xt;r.rect(o+13,i-a+14,3,19,l),r.text("ARMOR",o+24,i-a+24,15,Vt),r.text(t.hp+"%",e-16,i-a+24,19,l,"right");let h=s-31;for(let d=0;d<20;d++){let m=o+16+d*(h/20);r.rect(m,i-a+40,h/20-1.7,6,d<t.hp*.2?l:"#355367")}let u=i-a+66;r.text("MSL",o+16,u,15,Vt);let p=ft(t.ammo,0,8);for(let d=0;d<8;d++){let m=o+67+d*(h-96)/8;r.poly([m,u+6,m+3,u-5,m+6,u-8,m+8,u-5,m+5,u+6],d<p?Xt:"#3a566d")}r.text(Ie(p),e-16,u+1,20,t.ammo?Xt:zi,"right"),r.text("GUN",o+16,u+24,15,Vt),r.rect(o+68,u+20,h-102,6,"#3a566d"),r.rect(o+68,u+20,(h-102)*t.heat,6,c),r.text(t.jam?"HOT":Math.round(t.heat*100)+"%",e-16,u+24,14,c,"right"),n||(r.text("FLR",o+16,u+48,15,Vt),r.rect(o+68,u+44,h-102,5,"#3a566d"),r.rect(o+68,u+44,(h-102)*(1-t.flareWait/pc),5,t.flareWait?Le:Xt),r.text(t.flareWait?t.flareWait.toFixed(1)+"s":"RDY",e-16,u+48,14,t.flareWait?Le:Xt,"right"))}var Fd=new b,jn=new b,jv=new b,qv="#ff6044",bc="#ffe25c";var $m=Math.PI*.5;function vs(r,t,e,i){jn.copy(r).applyMatrix4(t.matrixWorldInverse),Fd.copy(r).project(t);let n=(.5+.5*Fd.x)*e,s=(.5-.5*Fd.y)*i,a=Math.abs(jn.x)+Math.abs(jn.y)<.01&&jn.z>0?Math.PI:Math.atan2(jn.x,jn.y);return{x:n,y:s,angle:a,depth:-jn.z,on:jn.z<-.2&&n>34&&n<e-34&&s>63&&s<i-72}}function Qm(r,t,e,i,n,s=2){for(let a of[-1,1])for(let o of[-1,1]){let l=t+a*i,c=e+o*i,h=[t+i*.47*a,c,l,c,l,e+i*.47*o];r.linePath(h,He,s+2.5),r.linePath(h,n,s)}}function eg(r,t,e,i,n,s){let a=r.c;a.save(),a.translate(t,e),a.rotate(i);let o=s?1:.65;a.scale(o,o),r.poly([0,-15,10,7,0,2,-10,7],n,He,2.25),s&&r.linePath([-8,11,0,7,8,11],n,2.33),a.restore()}function tg(r,t,e,i,n,s,a,o){let{x:l,y:c,on:h,angle:u}=vs(t.pos,i,n,s),p=t===e.target,d=p&&e.locked,m=d?bc:p?Vt:t.leader?Le:qv,f=t.range<1e4?Math.round(t.range)+" m":(t.range/1e3).toFixed(1)+" km",x=o&&c>s*.685;if(!h||x||c<141&&Math.abs(l-n/2)<155){let _=n/2+Math.sin(u)*(p?n*.32:n*.338),M=Math.max(160,o?s*(.425-.228*Math.cos(u)):s*.467-Math.cos(u)*(p?s*.333:s*.367));eg(r,_,M,u,m,p),p&&r.pill(f,_,M+(Math.cos(u)<-.3?-31:31),a?18:14,Vt);return}let g=t.range>1?i.projectionMatrix.elements[5]*s*5/t.range:30,v=ft(g,p?20:12,48);if(p){d?(r.arc(l,c,v+5.7,He,4.5),r.arc(l,c,v+5.7,bc,2.15)):e.lockTime>0&&(r.arc(l,c,v+5.7,He,4),r.arc(l,c,v+5.7,Le,2.8,-$m,e.lockTime*se-$m)),Qm(r,l,c,v,m,2.46);let _=t.tracked?"\u8FFD\u5C3E\u4E2D":e.blocked?"\u906E\u853D":d?t.leader?"ACE  LOCK":"LOCK":t.leader?"ACE":"TGT "+Ie(t.id),y=Math.abs(c-s*.47)<129&&Math.abs(l-n*.5)>148&&l>n*.5||l>n-160?-1:1,E=l+y*(v+(a?63:53)),D=ft(E,60,n-60),L=ft(c,Math.abs(D-n*.5)<193?166:134,o?s*.671-41:s-143),I=a?18:14,B=a?90:69;r.pill(_,D,L-I*.82,I,d?Xm:m,d?bc:Me,B),r.pill(f,D,L+I*.85,I,Vt,Me,B),(t.hp<t.maxHp||t.leader)&&(r.rect(D-B*.5,L+I*1.72,B,4,He),r.rect(D-B*.5,L+I*1.72,B*Math.max(0,t.hp/t.maxHp),4,m)),wd(t)&&(t.range>Td?r.pill("FLR \u88C5\u5099",D,L+I*3,I-1,Vt,"#983f25ea",B):r.pill("\u63A5\u8FD1\u6210\u529F",D,L+I*3,I-1,Xt,Me,B))}else Qm(r,l,c,v,m,1.94),a||r.text(t.leader?"ACE":Ie(t.id),l,c-v-11,13,m,"center",3)}function Yv(r,t,e,i){let n=i.gunReady?bc:Xt;for(let[s,a]of[[He,3.25],[n,1.65]]){for(let o of[-1,1])r.line(t+o*9,e,t+o*29,e,s,a),r.line(t+o*9,e,t+o*9,e+3.6,s,a);r.line(t,e-8,t,e-17,s,a),r.dot(t,e,a+.34,s)}if(i.hitMark>0)for(let s of[-1,1])for(let a of[-1,1])r.line(t+s*10,e+a*10,t+s*22,e+a*22,Vt,3)}function ig(r,t,e,i,n,s,a,o=!1){qm(r,t,e,i,n,s,o,vs);let l=t.player,c=vs(jv.copy(l.pos).addScaledVector(l.forward,1450),e,i,n),h=t.target;if(t.inRange&&!t.blocked&&h?.alive&&h.range<2110&&a<2){let u=vs(t.pip,e,i,n),p=vs(h.pos,e,i,n);u.on&&p.on&&Math.hypot(u.x-p.x,u.y-p.y)>24&&(r.c.setLineDash([4,5]),r.line(p.x,p.y,u.x,u.y,"#e2fff7b3",1.44),r.c.setLineDash([]),r.arc(u.x,u.y,8,He,3.9),r.arc(u.x,u.y,8,t.gunReady?Le:Xt,1.93),r.dot(u.x,u.y,2,Xt))}c.on&&a<2&&Yv(r,c.x,c.y,t);for(let u of t.enemies)u.alive&&u!==h&&tg(r,u,t,e,i,n,s,o);h?.alive&&tg(r,h,t,e,i,n,s,o);for(let u of t.missiles){if(u.friendly||u.lured)continue;let p=vs(u.pos,e,i,n);p.on&&p.y>132&&(!o||p.y<n*.68)?r.poly([p.x,p.y-13,p.x+13,p.y,p.x,p.y+13,p.x-13,p.y],null,zi,2.5):eg(r,i/2+Math.sin(p.angle)*i*.19,n*.44-Math.cos(p.angle)*n*.206,p.angle,zi,!0)}return c}function Da({player:r,incoming:t}){return t&&!t.lured?"incoming":r.turning?"turn":r.autoPull||r.low?"low":r.stall?"stall":""}var Tc=class{constructor(t){this.canvas=t,this.g=new Mc(t.getContext("2d")),this.chart=new Image,this.chart.src="./assets/chart.png",this.reset()}resize(t,e){let i=Math.min(devicePixelRatio,1.7,2200/t),n=t/e<1.08?Math.min(t/664,e/690):Math.min(t/1366,e/768);this.w=t/n,this.h=e/n;let s=this.canvas;s.width=Math.ceil(t*i),s.height=Math.ceil(e*i);let a=this.g.c;a.setTransform(s.width/this.w,0,0,s.height/this.h,0,0),a.lineJoin="round";let o=a.createRadialGradient(this.w/2,this.h/2,this.h*.32,this.w/2,this.h/2,Math.hypot(this.w,this.h)*.5);o.addColorStop(0,"#06142500"),o.addColorStop(.72,"#06142516"),o.addColorStop(1,"#020c1e63"),this.vignette=o;let l=a.createRadialGradient(this.w/2,this.h/2,this.h*.26,this.w/2,this.h/2,Math.hypot(this.w,this.h)*.5);l.addColorStop(0,"#ff522800"),l.addColorStop(.7,"#ff331c40"),l.addColorStop(1,"#f83212c2"),this.flash=l}reset(){this.announcement=null,this.radio=null,this.demoLines=-1}clear(){this.g.c.clearRect(0,0,this.w+1,this.h+1)}announce(t,e,i=Xt,n=1.8){this.announcement={title:e,color:i,end:t+n}}say(t,e,i=3.5,n=1,s="\u7BA1\u5236"){if(e&&!(this.radio?.end>t&&this.radio.priority>n))return this.radio={text:e,speaker:s,priority:n,end:t+i},!0}event(t,e){let i=t.time;switch(t.type){case"launch":this.say(i,"\u30DF\u30B5\u30A4\u30EB\u767A\u5C04\u3002\u547D\u4E2D\u3092\u78BA\u8A8D\u3059\u308B\u307E\u3067\u6B21\u306E\u76EE\u6A19\u3092\u63A2\u3059\u3002",2.7,1,"Astra 63");break;case"kill":{let n=t.value?"   +"+t.value:"",s=t.target.leader?"\u968A\u9577\u6A5F\u3092\u6483\u589C":t.combo>1?t.combo+" \u9023\u7D9A\u6483\u589C":"\u6575\u6A5F\u6483\u589C";this.announce(i,s+n,Le,1.73),e.remaining>0&&this.say(i,"\u6483\u589C\u3092\u78BA\u8A8D\u3002\u6B8B\u308A "+e.remaining+" \u6A5F\u3002",2.45,2);break}case"overheat":this.say(i,"\u6A5F\u9283\u304C\u904E\u71B1\u3002\u51B7\u5374\u4E2D\u306F\u30DF\u30B5\u30A4\u30EB\u3092\u4F7F\u304A\u3046\u3002",3.1,2)&&(this.radio.overheat=!0);break;case"empty":this.announce(i,"\u30DF\u30B5\u30A4\u30EB\u6B8B\u5F3E\u306A\u3057",Le),this.announcement.empty=!0;break;case"supply":t.ammo&&this.announcement?.empty&&(this.announcement=null),t.cooled&&this.radio?.overheat&&(this.radio=null);break;case"evade":this.announce(i,"\u8A98\u5C0E\u5F3E\u3092\u56DE\u907F",Xt),this.say(i,"\u56DE\u907F\u6210\u529F\u3002\u6B21\u306E\u76EE\u6A19\u3092\u8FFD\u3048\u3002",1.86,4);break;case"counter":this.announce(i,"\u6575\u6A5F\u304C\u30D5\u30EC\u30A2\u3092\u653E\u51FA",Le,1.7),this.say(i,"\u8A98\u5C0E\u5F3E\u3092\u304B\u308F\u3055\u308C\u305F\u3002\u6A5F\u9283\u3067\u8FFD\u6483\u3059\u308B\u304B\u3001\u518D\u30ED\u30C3\u30AF\u3092\u72D9\u3048\u3002",3.16,3);break;case"incoming":this.say(i,e.player.flareWait?"\u6575\u304C\u8A98\u5C0E\u5F3E\u3092\u767A\u5C04\uFF01\u3000\u65CB\u56DE\u3067\u304B\u308F\u305B\u3002":"\u6575\u304C\u8A98\u5C0E\u5F3E\u3092\u767A\u5C04\uFF01\u3000\u30D5\u30EC\u30A2\u3067\u304B\u308F\u305B\u3002",2.54,4),this.radio.incoming=!0;break;case"damage":t.weapon==="missile"&&this.radio?.incoming&&(this.radio=null),e.player.hp<32&&this.say(i,"\u6A5F\u4F53\u640D\u50B7\u3002\u65CB\u56DE\u3057\u3066\u6575\u306E\u5C04\u7DDA\u3092\u5916\u305B\u3002",3,3);break;case"turn":this.say(i,"\u4F5C\u6226\u7A7A\u57DF\u3078\u5FA9\u5E30\u3059\u308B\u3002\u64CD\u7E26\u3092\u4E00\u6642\u7684\u306B\u5F15\u304D\u53D7\u3051\u308B\u3002",3.3,3);break;case"acquire":this.announce(i,"\u7167\u6E96\u3092\u6575\u306B\u5408\u308F\u305B\u3066\u30ED\u30C3\u30AF",Vt,1.1);break}}score(t,e,i){let n=this.g,s=t.mission,a="M "+s.id;n.panel(e,i,244,71,Me,8),n.rect(e+1,i+10,3,50,Xt),n.text(a,e+15,i+20,16,Xt);let o=s.title;n.text(o,e+73,i+19,16,Vt,"left",0,700,Sc,160),n.text("SCORE",e+15,i+49,13,Wm),n.text(Ie(t.score,6),e+72,i+50,23,Vt),n.fighter(e+174,i+48,.97,zi,.95),n.text("\xD7 "+t.remaining,e+189,i+50,20,Vt)}caption(t,e,i,n,s){let a=this.g;this.radio?.incoming&&(!t.incoming||t.incoming.lured)&&(this.radio=null);let o=this.radio?.end>s?this.radio:null;if(e.demo){let l=Math.floor(s/4.8);if(l!==this.demoLines){this.demoLines=l;let c=t.target,h;l?t.threat?h="\u6575\u306B\u72D9\u308F\u308C\u3066\u3044\u307E\u3059\u3002\u65CB\u56DE\u3057\u3066\u5C04\u7DDA\u3092\u5916\u3057\u307E\u3059\u3002":Math.abs(t.player.bank)>.74?h="\u6A5F\u4F53\u3092\u50BE\u3051\u3066\u65CB\u56DE\u3002\u77E2\u5370\u306E\u5148\u306B\u6B21\u306E\u76EE\u6A19\u304C\u3044\u307E\u3059\u3002":c?.range<970?h="\u8FD1\u8DDD\u96E2\u3067\u306F\u6A5F\u9283\u304C\u6709\u52B9\u3067\u3059\u3002\u5C0F\u3055\u306A\u4E38\u304C\u898B\u8D8A\u3057\u7167\u6E96\u3067\u3059\u3002":t.locked?h="\u30ED\u30C3\u30AF\u5B8C\u4E86\u3002F \u3067\u8FFD\u5C3E\u30DF\u30B5\u30A4\u30EB\u3092\u767A\u5C04\u3067\u304D\u307E\u3059\u3002":h=["R \u3092\u62BC\u3057\u3066\u3044\u308B\u9593\u3001\u9078\u3093\u3060\u76EE\u6A19\u3092\u8FFD\u3044\u304B\u3051\u307E\u3059\u3002","\u5DE6\u4E0B\u306E\u30EC\u30FC\u30C0\u30FC\u3067\u3001\u80CC\u5F8C\u306E\u6575\u3082\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002","V \u3067\u30B3\u30C3\u30AF\u30D4\u30C3\u30C8\u3068\u5F8C\u65B9\u8996\u70B9\u3092\u5207\u308A\u66FF\u3048\u307E\u3059\u3002","\u6575\u306F\u9AD8\u5EA6\u3092\u5909\u3048\u3066\u63A5\u8FD1\u3057\u307E\u3059\u3002\u6A5F\u9996\u3092\u5411\u3051\u7D9A\u3051\u307E\u3057\u3087\u3046\u3002"][l%4]:h=t.mission.radio,this.say(s,h,4.36,0,l?"\u89E3\u8AAC":"\u7BA1\u5236"),o=this.radio}}if(!e.demo&&!o&&s<5.4&&(o={text:t.mission.radio,speaker:"\u7BA1\u5236"}),o){let l=ft(o.text.length*16.45+107,365,704),c=i-l/2;a.panel(c,n-21,l,43,Me,7),a.text(o.speaker,c+15,n,14,Xt,"left",0,700,Sc,71),a.rect(c+86,n-9,1.5,18,"#a3ebff66"),a.text(o.text,c+101,n,16,Vt,"left",0,600,Sc,l-116)}else if(!e.demo&&e.hints&&t.mission.count){let l=e.pad?"\u8FFD\u5C3E\u3092\u9577\u62BC\u3057\u3067\u6575\u3092\u8FFD\u3044\u3001\u7167\u6E96\u304C\u9EC4\u8272\u306B\u5909\u308F\u3063\u305F\u3089\u30DF\u30B5\u30A4\u30EB\u3092\u767A\u5C04":"R \u8FFD\u5C3E     Space \u6A5F\u9283     F \u30DF\u30B5\u30A4\u30EB     C \u30D5\u30EC\u30A2";a.pill(l,i,n+6,14,Vt,"#0014239e")}}warning(t,e,i,n,s){let a=this.g,o=t.player,l=Math.sin(s*16)>0,c="",h=Da(t);if(h==="incoming"){let u=o.flareWait?"\u65CB\u56DE\u56DE\u907F":e.pad?"\u30D5\u30EC\u30A2":"C  \u30D5\u30EC\u30A2";c="\u30DF\u30B5\u30A4\u30EB\u63A5\u8FD1   "+Math.round(t.incoming.distance)+" m    "+u}else h==="turn"?c="\u4F5C\u6226\u7A7A\u57DF\u3078\u81EA\u52D5\u5FA9\u5E30\u4E2D":h==="low"?c=o.autoPull?"\u5730\u8868\u63A5\u8FD1   \u81EA\u52D5\u5F15\u304D\u8D77\u3053\u3057":"PULL UP   \u5F15\u304D\u8D77\u3053\u305B":h==="stall"?c="STALL   \u52A0\u901F\u305B\u3088":o.outside?c="\u4F5C\u6226\u7A7A\u57DF\u306E\u5883\u754C\u306B\u63A5\u8FD1":o.jam&&(c="\u6A5F\u9283\u51B7\u5374\u4E2D");if(c)a.pill(c,i,n,e.compact?21:17,Vt,l?"#cb321af2":"#a12718e5",220);else if(this.announcement?.end>s){let u=this.announcement;a.pill(u.title,i,n,19,u.color,Me,180)}else e.showFollow&&t.frameInput.follow&&t.target?.alive&&a.pill("\u8FFD\u5C3E\u30A2\u30B7\u30B9\u30C8",i,n,14,Xt,Me,124);t.threat&&!t.incoming&&a.pill("\u6575\u6A5F\u304C\u7167\u6E96\u4E2D",i,n+33,e.compact?19:13,"#ffdb9b","#572516dc",123)}draw(t,e,i={}){let{w:n,h:s,g:a}=this,o=i.time??t.time,l=t.player,c=e.view.camera,h=n*.5,u=s*.46;if(this.clear(),a.rect(0,0,n,s,this.vignette),t.hitFlash&&(a.c.globalAlpha=t.hitFlash,a.rect(0,0,n,s,this.flash),a.c.globalAlpha=1),i.hide)return;let p=e.cockpit>.5,d=i.compact,m=Math.min(49,n*.032);if(d)a.pill((i.demo?"DEMO   ":"M"+t.mission.id+"   ")+Ie(t.score,6)+"    \u6B8B\u308A "+t.remaining+" \u6A5F",m+154,54,21,Vt,Me,300),a.pill("HP "+l.hp+"     MSL "+l.ammo+"     FLR "+(l.flareWait?l.flareWait.toFixed(1):"RDY"),h,s-42,21,Vt,Me,344);else{this.score(t,m,31);let x=n-m-116*(n/innerWidth);i.narrow||(i.demo?(a.pill("DEMO   \u81EA\u52D5\u64CD\u7E26",x-81,52,16,Xt,Me,160),a.pill("\u64CD\u7E26\u64CD\u4F5C\u3067\u53C2\u52A0",x-81,91,14,Vt,Me,160)):(a.panel(x-148,31,148,40,Me,6),a.text("TIME",x-134,52,14,Xt),a.text(Nl(o),x-16,53,22,Vt,"right"))),Km(a,l,h,46),e.mode<2&&!i.rear&&Jm(a,l,c,h,p?s*.5:u,s,p)}if(!i.rear&&e.mode<2){let x=d?n*.32:p?298:Math.min(n*.255,399),g=d?s*.343:p?s*.5:u;Dd(a,l,h-x,g,-1,d),Dd(a,l,h+x,g,1,d)}i.rear?a.pill("\u5F8C\u65B9\u78BA\u8A8D",h,121,16,Vt):ig(a,t,c,n,s,d,e.mode,p),d||(p?Zm(a,t,n,s,this.chart,i.radar||5e3):(Ud(a,t,this.chart,m+89,s-135,86,i.radar||5e3),Nd(a,l,n-m,s-48))),d||this.caption(t,i,h,p?s*.759:s-56,o);let f=i.rear?166:d?s*.16:99;Ym(a,t,h,f+(d?82:73),d),this.warning(t,i,h,f,o),i.fps&&a.pill(Math.round(i.fps)+" FPS",n-m-36,116,13,Vt)}};var wc=[{id:"01",title:"\u7FA4\u9752\u306E\u6D77\u5CE1",call:"BLUE STRAIT",zone:"\u51EA\u5CF6\u6D77\u5CE1",sky:0,count:3,start:[0,1520,4820,0],approach:0,pace:.75,tip:"\u6B63\u9762\u306E\u6575\u3092\u7D041\u79D2\u9593\u3068\u3089\u3048\u3001\u7167\u6E96\u304C\u6A59\u8272\u306B\u5909\u308F\u3063\u305F\u3089 F \u3067\u767A\u5C04\u3002",radio:"\u3053\u3061\u3089\u7BA1\u5236\u3002\u6D77\u5CE1\u306E\u5317\u306B\u6575\u7DE8\u968A\u3092\u78BA\u8A8D\u3002\u30A2\u30B9\u30C8\u30E963\u3001\u8FCE\u6483\u3092\u8A31\u53EF\u3059\u308B\u3002"},{id:"02",title:"\u5915\u6620\u3048\u306E\u8FFD\u6483",call:"LAST LIGHT",zone:"\u897F\u5CAC\u6C96",sky:1,count:4,start:[-9580,1840,7390,350],approach:1,pace:.91,tip:"\u6575\u306E\u30DF\u30B5\u30A4\u30EB\u306B\u6CE8\u610F\u3002\u63A5\u8FD1\u8B66\u5831\u304C\u51FA\u305F\u3089 C \u3067\u30D5\u30EC\u30A2\u3092\u653E\u3061\u3001\u65CB\u56DE\u3057\u3088\u3046\u3002",radio:"\u897F\u306E\u6D77\u4E0A\u306B4\u6A5F\u3002\u6575\u306F\u8A98\u5C0E\u5F3E\u3092\u88C5\u5099\u3057\u3066\u3044\u308B\u3002\u30D5\u30EC\u30A2\u3092\u6E96\u5099\u305B\u3088\u3002"},{id:"03",title:"\u5D50\u306E\u56DE\u5ECA",call:"SQUALL LINE",zone:"\u6771\u96F2\u8AF8\u5CF6",sky:2,count:5,start:[5900,1970,1910,25],approach:2,pace:1.055,tip:"T \u3067\u76EE\u6A19\u3092\u5207\u308A\u66FF\u3048\u3001R \u3092\u62BC\u3057\u7D9A\u3051\u3066\u8FFD\u5C3E\u3002\u5C71\u8D8A\u3057\u306E\u6575\u306B\u306F\u30ED\u30C3\u30AF\u3067\u304D\u306A\u3044\u3002",radio:"FLR \u88C5\u5099\u6A5F\u3092\u78BA\u8A8D\u30021 km \u4EE5\u5185\u306B\u8FD1\u3065\u304D\u3001\u30D5\u30EC\u30A2\u3092\u5C01\u3058\u308D\u3002"},{id:"04",title:"\u6681\u306E\u6C7A\u6226",call:"FIRST LIGHT",zone:"\u767D\u5DBA\u706B\u5C71",sky:3,count:6,start:[-1240,2730,-10650,222],approach:3,pace:1.16,tip:"\u968A\u9577\u6A5F\u306F\u8010\u4E45\u304C\u9AD8\u3044\u3002FLR \u88C5\u5099\u306E\u6575\u306B\u306F 1 km \u4EE5\u5185\u304B\u3089\u767A\u5C04\u3057\u3088\u3046\u3002",radio:"\u3053\u308C\u304C\u6700\u5F8C\u306E\u7DE8\u968A\u3060\u3002\u968A\u9577\u6A5F\u306E\u65CB\u56DE\u306F\u92ED\u3044\u3002\u30A2\u30B9\u30C8\u30E963\u3001\u7A7A\u3092\u53D6\u308A\u623B\u305B\u3002"}],ng=[{name:"\u30A4\u30FC\u30B8\u30FC",en:"EASY",skill:.76,damage:.56,spread:1.4,lock:.79,cone:.39,gun:.089,score:.8},{name:"\u30CE\u30FC\u30DE\u30EB",en:"NORMAL",skill:1,damage:1,spread:1,lock:1.04,cone:.31,gun:.058,score:1},{name:"\u30CF\u30FC\u30C9",en:"HARD",skill:1.25,damage:1.35,spread:.73,lock:1.18,cone:.28,gun:.032,score:1.32}],Zv=[[[0,0,2480,171],[3010,162,3140,110],[-4110,-155,1605,259],[1440,287,3300,210],[-2040,320,2920,112],[2030,-210,1810,238],[-2160,-160,920,106],[2680,504,-230,278]],[[-180,30,1520,39],[483,130,1960,-65],[-4140,-150,-2980,48],[5240,510,-2120,312]],[[144,30,2680,155],[-1764,-211,4280,80],[3610,245,3290,290],[-4680,512,-2410,57],[5040,-340,-3280,313],[-1970,-263,-2920,31],[4080,288,-2020,302],[0,510,5370,168]],[[-142,85,2030,136],[-2473,560,3850,33],[1909,180,4560,215],[4580,-312,-1210,252],[-4170,-395,-1790,25],[1020,774,-6740,349]]];function rg(r,t){let[e,i,n,s]=r.start,a=s*Fi,o=Math.cos(a),l=Math.sin(a);return Zv[r.approach].slice(0,r.count).map(([c,h,u,p],d)=>{let m=e+o*c+l*u,f=n+l*c-o*u;return{id:d+1,x:m,z:f,y:Math.max(i+h,t.at(m,f)+522),heading:(p+s)*Fi,leader:r.approach===3&&d===r.count-1}})}var Kv=new b,Jv=new b,Od=new b,$v=new b(0,1,0);function sg(r,t){let{id:e,x:i,y:n,z:s,heading:a,leader:o}=t,l=dc(e,i,n,s,a,158+r.random()*47),c=r.config.difficulty,h=r.mission.approach,u=r.mission.pace*r.difficulty.skill*(o?1.24:1),p=o||c===2&&(e%2===1||h>1&&e===2)||c===1&&(h===1&&e===2||h===2&&e%3===2||h===3&&e%2===1),d=r.mission.approach===1&&e<=2?3.8+e:1.7+e*.46;return Object.assign(l,{leader:o,skill:u,style:e%3,ammo:o?3:1,range:0,facing:0,tracked:0,counter:p?1:0,decoyTime:0,hp:o?172:100,maxHp:o?172:100,fireWait:2.82+r.random()*1.65,launchWait:4.31+r.random()*2.12,salvo:0,side:e%2?-1:1,phase:"merge",clock:d,evade:new b,initial:l.forward.clone(),cool:0,radar:!1,pattern:r.random()*se,age:0}),l}function Qv(r,t){let e=r.random()>.5?1:-1;t.phase="break",t.clock=2.45+r.random()*1.84,t.cool=t.clock+1.84,t.evade.crossVectors(t.forward,$v).multiplyScalar(e),t.evade.addScaledVector(t.forward,.38),t.evade.y=.25+r.random()*.28,t.evade.normalize()}function tx(r,t,e,i){let n=r.player;if(t.clock<=0&&t.phase!=="hunt"&&(t.phase="hunt",t.clock=7.5+r.random()*6),t.cool<=0&&(t.range<422||t.tracked&&t.range<1310&&t.leader||t.decoyTime>1.83)&&Qv(r,t),t.phase==="merge")e.copy(t.initial),e.y=Math.sin(r.time*.91+t.pattern)*.076;else if(t.phase==="break")e.copy(t.evade);else{let c=Math.sin(t.age*1.17+t.pattern);if(e.subVectors(n.pos,t.pos),e.addScaledVector(n.velocity,ft(t.range/680,0,1.94)*(.65+.16*c)),t.range>1450&&t.style!==0){let h=t.style===1?1:-1;e.addScaledVector(n.right,h*Math.min(1430,t.range*.33)),e.y+=t.style===1?-347:721,t.range>2900&&t.style===1&&e.addScaledVector(n.forward,-860)}(t.clock<1.8||t.tracked>0)&&(e.addScaledVector(t.right,c*ft(t.range*.4,99,710)),e.y+=Math.cos(t.age*1.3)*185),t.clock<=0&&(t.clock=6.4+r.random()*3.6),e.lengthSq()>.1?e.normalize():e.copy(t.forward)}t.pos.y>5550&&(e.y-=.75);let s=r.terrain,a=0;for(let c=1;c<=4;c++){let h=c*t.speed*.79,u=s.at(t.pos.x+t.forward.x*h,t.pos.z+t.forward.z*h);a=Math.max(a,u)}(a>t.pos.y-385||t.agl<395)&&(e.y=Math.max(e.y,ft((a+560-t.pos.y)/445,.12,1.86))),e.normalize();let o=(.393+.144*t.skill)*(t.phase==="break"?1.33:1)*ft(t.skill,.69,1.39);uc(t,e,o,i,1.25);let l=(t.phase==="break"?226:t.range>1900?202:t.range<620?158:176)+(t.leader?16:0)+Math.sin(t.age*.49+t.pattern)*12;t.throttle=ft((l-t.speed)/40,0,1),t.speed=en(t.speed,l,1.28,i)}function ex(r,t,e){let i=r.player;if(t.fireWait-=e,t.launchWait-=e,t.radar=!1,t.phase==="break"||t.range>3430||t.range<220||!i.alive)return;let n=Jv.subVectors(i.pos,t.pos).normalize().dot(t.forward);if(n<.798||!Md(r.terrain,t.pos,i.pos))return;let s=n>.927&&t.range<2690;if(s&&(r.threat=!0,t.radar=!0),t.ammo>0&&r.rockets&&r.hostileWait<=0&&t.launchWait<=0&&s&&t.range>817){bd(r,t,i),t.launchWait=18;return}t.range>1530||t.fireWait>0||(t.salvo===0&&(t.salvo=3+Math.floor(r.random()*3)),yd(t.pos,i,814,Od).sub(t.pos).normalize(),!(Od.dot(t.forward)<.82)&&(Sd(r,t,Od,814,t.leader?7:5.5,.031/t.skill*r.difficulty.spread),t.salvo--,t.fireWait=t.salvo===0?(1.91+r.random()*.65)/t.skill:.166))}function ag(r,t,e){t.age+=e,t.clock-=e,t.cool-=e,t.decoyTime=Math.max(0,t.decoyTime-e),tx(r,t,Kv,e),vd(t,r.terrain,e,7.6),t.agl<138&&(t.pos.y+=138-t.agl,t.path.y=Math.max(.21,t.path.y),t.path.normalize()),ex(r,t,e)}function og(r){let t=r.player,e=r.target,i=e&&e.range>497&&e.range<3820&&e.tracked===0,n=r.gunReady&&e?.range<858&&t.heat<.84&&e.tracked===0&&r.time>2.36,s=r.time>2.41&&r.time-r.demoShot>7.7&&i&&r.locked;return s&&(r.demoShot=r.time),{pitch:0,roll:0,yaw:0,follow:r.time>1.27,gun:!!n,missile:!!s,throttle:e?e.range>2350&&t.speed<271?1:e.range<782&&t.speed>157?-.81:t.speed<181?.62:0:0,flare:!!r.incoming&&r.incoming.distance<887&&!t.flareWait}}var cg=90,Oe=1/cg,lg=Object.freeze({pitch:0,roll:0,yaw:0,throttle:0,follow:!1,gun:!1,missile:!1,flare:!1,cycle:!1,level:!1}),ix=["missile","flare","cycle"];function xs(r={}){let t={};for(let e of["pitch","roll","yaw","throttle"])t[e]=Math.round(ft(Number(r[e])||0,-1,1)*127)/127;for(let e of["follow","gun","missile","flare","cycle","level"])t[e]=!!r[e];return t}var Tr=class{constructor(t,e={},i=()=>{}){let n=this.config={stage:0,difficulty:1,assist:0,paint:0,seed:90071,hp:100,baseScore:0,baseKills:0,...e};this.terrain=t,this.random=Fe(n.seed),this.onEvent=i,this.mission=wc[n.stage],this.difficulty=ng[n.difficulty],this.assist=n.assist,this.time=this.ticks=this.serial=0,this.frameInput=lg,this.pressed={},this.bullets=[],this.missiles=[],this.pip=new b,this.target=null,this.lockTime=this.manualLock=0,this.locked=this.blocked=this.inRange=this.gunReady=!1,this.combo=this.bestCombo=this.comboTime=0,this.result=null,this.threat=!1,this.hostileWait=5.6,this.incoming=null,this.caution=0,this.shake=0,this.hitFlash=0,this.hitMark=0,this.demoShot=-10,this.sonicAt=-10,this.rockets=n.stage>0,this.stats={kills:0,hits:0,rounds:0,fired:0,missileHits:0,flares:0,damage:0,gunKills:0,decoys:0,evades:0},this.score=n.baseScore;let[s,a,o,l]=this.mission.start,c=this.player=dc(0,s,a,o,l*Fi,196);this.centre=new b(s*.83,a,o*.74),Object.assign(c,{hp:n.hp,heat:0,jam:!1,fireWait:0,ammo:ps,trigger:0,launchWait:0,flareWait:0,side:1,agl:a-t.at(s,o)}),this.supplyGates=Bm(t,c),this.lastSupply=null,this.enemies=rg(this.mission,t).map(h=>sg(this,h)),this.remaining=this.enemies.length,La(this,!1,0)}emit(t,e={}){this.onEvent({type:t,time:this.time,...e},this)}damage(t,e,i,n){if(!t.alive||this.result)return;let s=t===this.player;s&&i!=="ground"&&(e=Math.round(e*this.difficulty.damage));let a=Math.min(t.hp,e);if(t.hp-=a,s?(this.stats.damage+=a,this.hitFlash=1,this.shake=i==="missile"?1:.52,this.emit("damage",{weapon:i,loss:a,pos:n?.pos,dir:n?.v||n?.dir})):(this.hitMark=.19,this.emit("hit",{target:t,weapon:i,loss:a})),!(t.hp>0))if(t.alive=!1,s)this.emit("destroyed",{target:t,weapon:i}),this.finish(i==="ground"?"ground":"down");else{this.remaining--,this.stats.kills++,i==="gun"&&this.stats.gunKills++,this.combo=this.comboTime>0?this.combo+1:1,this.bestCombo=Math.max(this.bestCombo,this.combo),this.comboTime=7;let o=(i==="gun"?1450:1e3)+(t.leader?1e3:0)+Math.min(4,this.combo-1)*150,l=Math.round(o*this.difficulty.score);this.score+=l,this.emit("kill",{target:t,weapon:i,value:l,combo:this.combo}),this.remaining||this.finish("clear")}}finish(t){if(this.result)return;let e=0,i=t==="clear";i&&(e=Math.round((this.player.hp*6+Math.max(0,1350-this.time*8))*this.difficulty.score),this.score+=e);let n=Math.min(18,this.stats.gunKills*6)+Math.min(15,Math.max(0,this.bestCombo-1)*5)+this.stats.evades*3,s=Math.max(0,this.stats.fired-this.stats.missileHits),a=89-this.stats.damage*.58-Math.max(0,this.time-6*this.mission.count)*.29+n-s*2.5,o=i?a>=100?"S":a>=78?"A":a>=55?"B":"C":"";this.result={reason:t,won:i,grade:o,time:this.time,score:this.score,kills:this.config.baseKills+this.stats.kills,subtotal:this.score-this.config.baseScore,bonus:e,hp:this.player.hp,combo:this.bestCombo,stats:{...this.stats}},this.emit("finish",{result:this.result})}step(t=lg){if(this.result)return;let e=this.player;this.ticks++,this.time=this.ticks/cg;for(let c of ix)this.pressed[c]=t[c]&&!this.frameInput[c];this.frameInput=t,this.hostileWait-=Oe,this.shake=Math.max(0,this.shake-Oe*2.94),this.hitFlash=Math.max(0,this.hitFlash-Oe*2.15),this.hitMark=Math.max(0,this.hitMark-Oe),this.caution=Math.max(0,this.caution-Oe),this.comboTime=Math.max(0,this.comboTime-Oe);let i=null;t.follow&&this.target?.alive&&(i=this.target);let n=e.low,s=e.stall,a=e.turning,o=e.speed;if(Rm(e,t,Oe,this.terrain,this.assist,this.centre,i)){this.damage(e,1e3,"ground");return}!n&&e.low&&this.emit("low"),!s&&e.stall&&this.emit("stall"),!a&&e.turning&&this.emit("turn"),o<340&&e.speed>=340&&this.time-this.sonicAt>5&&(this.sonicAt=this.time,this.emit("sonic")),this.threat=!1;for(let c of this.enemies)c.alive&&ag(this,c,Oe);Nm(this,t,this.pressed,Oe),Fm(this,Oe),this.supplyGates.length&&zm(this)}};var Bd={pitchUp:"KeyS",pitchDown:"KeyW",rollLeft:"KeyA",rollRight:"KeyD",yawLeft:"KeyQ",yawRight:"KeyE",throttleUp:"ShiftLeft",throttleDown:"ControlLeft",follow:"KeyR",gun:"Space",missile:"KeyF",flare:"KeyC",cycle:"KeyT",level:"KeyL"},hg=new Set([...Object.values(Bd),"ShiftRight","ControlRight","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyZ","KeyB","Tab"]),ug=new Set(["KeyM","KeyV","KeyH","KeyP","Enter","Escape"]),nx=[["W S","\u6A5F\u9996"],["A D","\u65CB\u56DE"],["R","\u8FFD\u5C3E"],["Space","\u6A5F\u9283"],["F","\u30DF\u30B5\u30A4\u30EB"],["C","\u30D5\u30EC\u30A2"],["V","\u8996\u70B9\u5207\u66FF"],["P","\u4E00\u6642\u505C\u6B62"],["Shift Ctrl","\u52A0\u6E1B\u901F"],["Q E","\u30E8\u30FC"],["T","\u76EE\u6A19\u5909\u66F4"],["L","\u6C34\u5E73\u5FA9\u5E30"],["Z","\u30BA\u30FC\u30E0"],["B","\u5F8C\u65B9\u78BA\u8A8D"],["H","\u8A08\u5668\u5207\u66FF"],["M","\u30B5\u30A6\u30F3\u30C9"]],rx=[["\u64CD\u7E26\u687F","\u5DE6\u53F3\u3067\u65CB\u56DE\u3001\u4E0A\u4E0B\u3067\u6A5F\u9996\u64CD\u4F5C"],["\u8FFD\u5C3E","\u9577\u62BC\u3057\u3067\u6575\u306B\u6A5F\u9996\u3092\u5411\u3051\u308B"],["GUN","\u9577\u62BC\u3057\u3067\u6A5F\u9283\u3092\u9023\u5C04"],["MSL","\u30ED\u30C3\u30AF\u5F8C\u306B\u30DF\u30B5\u30A4\u30EB\u767A\u5C04"],["\u30D5\u30EC\u30A2","\u6575\u306E\u8A98\u5C0E\u5F3E\u3092\u304B\u308F\u3059"],["\u76EE\u6A19","\u8FFD\u3044\u304B\u3051\u308B\u6575\u3092\u5909\u66F4"],["\u52A0\u901F \u6E1B\u901F","\u98DB\u884C\u901F\u5EA6\u306E\u8ABF\u7BC0"],["\u8996\u70B9","\u6A5F\u5185\u3068\u5F8C\u65B9\u8996\u70B9\u3092\u5207\u66FF"]],Ac=class{constructor(t){this.action=t,this.held=new Set,this.taps=new Set,this.stick=document.getElementById("stick"),this.touch=matchMedia("(pointer: coarse)").matches,this.reset();let e=nx.map(([i,n])=>"<span>"+i.split(" ").map(s=>"<kbd>"+s+"</kbd>").join("")+n+"</span>");document.getElementById("brief").innerHTML=e.slice(0,9).join(""),document.getElementById("guide").innerHTML=this.touch?rx.map(([i,n])=>"<span><kbd>"+i+"</kbd>"+n+"</span>").join(""):e.join(""),window.addEventListener("keydown",i=>{if(i.altKey||i.metaKey||i.isComposing)return;let n=i.code;!ug.has(n)&&!hg.has(n)||i.target instanceof HTMLButtonElement&&(n==="Space"||n==="Enter")||n==="Tab"&&(i.target instanceof HTMLButtonElement||document.body.dataset.screen!=="play")||(i.preventDefault(),i.repeat||this.press(n))}),window.addEventListener("keyup",i=>this.release(i.code));for(let i of document.querySelectorAll("[data-key]")){let n=i.dataset.key;i.onpointerdown=s=>{s.preventDefault(),i.setPointerCapture(s.pointerId),i.classList.add("down"),this.press(n)},i.onlostpointercapture=()=>{i.classList.remove("down"),this.release(n)}}this.stick.onpointerdown=i=>{i.preventDefault(),this.pointer==null&&(this.pointer=i.pointerId,this.stick.setPointerCapture(i.pointerId),this.action("flight"),this.stick.onpointermove(i))},this.stick.onpointermove=i=>{if(this.pointer!==i.pointerId)return;let n=this.stick.getBoundingClientRect(),s=n.width*.33,a=i.clientX-n.left-n.width/2,o=i.clientY-n.top-n.height/2,l=Math.max(s,Math.hypot(a,o));this.x=a/l,this.y=o/l,this.stick.firstElementChild.style.transform="translate("+this.x*s+"px,"+this.y*s+"px)"},this.stick.onlostpointercapture=()=>this.center()}center(){this.x=this.y=0,this.pointer=null,this.stick.firstElementChild.style.transform=""}reset(){this.held.clear(),this.taps.clear(),this.center(),document.querySelectorAll("#touch-pad .down").forEach(t=>t.classList.remove("down"))}press(t){if(ug.has(t))return this.action(t);!hg.has(t)||!this.action("flight")||(this.held.has(t)||this.taps.add(t),this.held.add(t))}release(t){this.held.delete(t)}down(t,e){return this.held.has(t)||this.taps.has(t)||this.held.has(e)||this.taps.has(e)}sample(){let t=xs({pitch:ft(this.y+Number(this.down("KeyS","ArrowDown"))-this.down("KeyW","ArrowUp"),-1,1),roll:ft(this.x+Number(this.down("KeyD","ArrowRight"))-this.down("KeyA","ArrowLeft"),-1,1),yaw:this.down("KeyE")-this.down("KeyQ"),throttle:this.down("ShiftLeft","ShiftRight")-this.down("ControlLeft","ControlRight"),gun:this.down("Space"),missile:this.down("KeyF"),flare:this.down("KeyC"),follow:this.down("KeyR"),cycle:this.down("KeyT","Tab"),level:this.down("KeyL")});return this.taps.clear(),t}};var zd=Object.freeze({report:4,snap:3,wake:3,hull:5,impact:4}),dg=Object.freeze(["gun0","gun1","gun2","clack","rocket","boom0","boom1","pass","flare","sonic","thunder",...Object.entries(zd).flatMap(([r,t])=>Array.from({length:t},(e,i)=>r+i)),"ignition","missilePass","warhead","earth","water"]);function ae(r,t,e=1){let i=r.createGain();return i.gain.value=e,i.connect(t),i}function ri(r,t,e,i,n=.707){let s=r.createBiquadFilter();return s.type=e,s.frequency.value=i,s.Q.value=n,s.connect(t),s}var de=(r,t,e,i=.065)=>r.setTargetAtTime(t,e,i);function _s(r,t,e,i){let n=r.value;if(r.cancelScheduledValues(e),!i){r.setValueAtTime(t,e);return}r.setValueAtTime(n,e),r.linearRampToValueAtTime(t,e+i)}var sx=1e-5,Ec=r=>Math.pow(r*.1,1.18);function ax(r,t){let e=new DataView(t).getUint32(0,!0),i=JSON.parse(new TextDecoder().decode(new Uint8Array(t,4,e)));if(i.version!==1||i.rate!==32e3)throw Error("Unsupported sound bank");let n=new Int16Array(t.slice(4+e)),s=Object.create(null);for(let a of dg){let o=i.index?.[a];if(!Array.isArray(o)||o.length!==2||!o.every(Number.isSafeInteger))throw Error("Invalid sample: "+a);let[l,c]=o;if(c<=0||l<0||2*(c+l)>n.length)throw Error("Invalid sample range: "+a);let h=r.createBuffer(2,c,i.rate);for(let u=0;u<2;u++){let p=h.getChannelData(u);for(let d=0;d<c;d++)p[d]=n[(l+d)*2+u]/32768}s[a]=h}return s}var Cc=class{constructor(t,e){if(this.c=t,this.active=new Map,this.dips=[],this.nextUpdate=-1,this.cabin=0,this.flying=!1,e)try{this.samples=ax(t,e)}catch(s){console.warn("\u52B9\u679C\u97F3\u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093",s.message)}let i=this.limiter=t.createDynamicsCompressor();i.threshold.value=-9,i.ratio.value=5.3,i.knee.value=8,i.attack.value=.0024,i.release.value=.212;let n=this.output=t.createWaveShaper();n.curve=Float32Array.from({length:4097},(s,a)=>.885*Math.tanh((a/2048-1)*2.55)),n.oversample="2x",this.trim=ae(t,n,.346),i.connect(this.trim),n.connect(t.destination),this.bass=ri(t,i,"lowshelf",141),this.bass.gain.value=2.6,this.master=ae(t,this.bass,Ec(6)*1.27),this.ui=ae(t,this.master),this.cabinTone=ri(t,this.master,"lowpass",16700),this.warning=ae(t,this.master,Ec(8)*1.47),this.caution=ae(t,this.warning),this.weapon=ae(t,this.cabinTone,Ec(8)*1.37),this.cannon=ae(t,this.weapon),this.ambience=ae(t,this.cabinTone,Ec(7)*1.27),this.music=ae(t,this.bass),this.engineDuck=ae(t,this.ambience),this.createEngine()}duck(t,e,i="weapon"){let n=this.c.currentTime,s=n+t;this.dips=this.dips.filter(a=>a.channel!==i||a.depth<e||a.until>s),this.dips.push({channel:i,depth:e,until:s}),this.updateDucking(n)}release(t){let e=this.dips.length;this.dips=this.dips.filter(i=>i.channel!==t),e!==this.dips.length&&this.updateDucking(this.c.currentTime)}updateDucking(t){this.dips=this.dips.filter(a=>a.until>t),this.dips.sort((a,o)=>a.depth-o.depth);let e=this.music.gain,i=this.cannon.gain,n=this.engineDuck.gain;for(let a of[e,i,n])a.cancelScheduledValues(t);let s=t;for(let{until:a,depth:o}of this.dips)a<=s||(de(e,o,s,s===t?.045:.14),de(i,o<.48?.58:.76,s,.026),de(n,o<.48?.58:.74,s,.046),s=a);de(e,1,s,.32),de(i,1,s,.18),de(n,1,s,.15)}track(t,e,i,n,s=null){this.active.set(t,{gain:e.gain,bus:i,at:n}),t.onended=()=>{this.active.delete(t),t.disconnect(),e.disconnect(),s?.disconnect()}}stopVoices(t,e){let i=this.c.currentTime;for(let[n,s]of this.active)(e?s.bus!==e:!t&&s.bus===this.ui)||(t||s.at>=i?n.stop(i):(_s(s.gain,0,i,.018),n.stop(i+.02)),this.active.delete(n))}clearWarning(){this.stopVoices(!1,this.caution),this.release("alarm")}stopFlight(t=!1){let e=this.c.currentTime;this.stopVoices(t),this.dips.length=0,this.updateDucking(e),this.flying=!1,this.nextUpdate=-1,_s(this.motor.gain,0,e,t?0:.065),de(this.cabinTone.frequency,16700,e,.04)}play(t,e,{pan:i=0,rate:n=1,delay:s=0,endPan:a=null,bus:o=this.weapon,start:l=0,pass:c=null,cutoff:h=0,priority:u=!1}={}){let p=this.samples?.[t];if(!p||e<=0||this.active.size>=(u?48:44))return;let d=p.duration-l;if(d<=0)return;let m=this.c,f=m.currentTime+s,x=m.createBufferSource(),g=m.createStereoPanner(),v=ae(m,g,e);return x.buffer=p,x.playbackRate.value=n,l>0&&(v.gain.setValueAtTime(sx,f),v.gain.linearRampToValueAtTime(e,f+.027)),g.pan.setValueAtTime(ft(i,-1,1),f),c&&g.pan.linearRampToValueAtTime(c.pan,f+c.time),a!=null&&g.pan.linearRampToValueAtTime(ft(a,-1,1),f+d*.84/n),g.connect(o),x.connect(h?ri(m,v,"lowpass",h,0):v),this.track(x,v,o,f,g),x.start(f,l,d),x}createEngine(){let t=this.c,e=Fe(135467);this.motor=ae(t,this.engineDuck,0),this.rumble=ae(t,this.motor,.24),this.windPan=t.createStereoPanner(),this.windPan.connect(this.motor),this.wind=ae(t,this.windPan,.02),this.pressure=ae(t,this.motor,.03),this.after=ae(t,this.motor,0),this.rain=ae(t,this.motor,0),this.rpm=ae(t,this.motor,.04),this.spool=ae(t,this.motor,.02),this.buffet=ae(t,this.motor,0);let i=ae(t,this.buffet),n=t.createOscillator();n.frequency.value=16.4,n.connect(ae(t,i.gain,.57)),n.start(),this.vibration=ri(t,i,"bandpass",187,1.8);let s=ri(t,this.rumble,"highpass",31,.79);this.bassTone=ri(t,s,"lowpass",260,.73),this.windTone=ri(t,ri(t,this.wind,"highpass",340),"lowpass",4430,.62);let a=ri(t,ri(t,this.after,"highpass",92),"lowpass",1290,.86),o=ri(t,ri(t,this.rain,"highpass",1420),"lowpass",10300);this.jet=ri(t,this.pressure,"bandpass",717,.78);let l=t.createBuffer(2,Math.round(t.sampleRate*4.08),t.sampleRate),c=t.createBuffer(2,l.length,t.sampleRate),h=t.createBuffer(2,l.length,t.sampleRate),u=Fe(79531),p=Math.exp(-1/(.0024*t.sampleRate));for(let d=0;d<2;d++){let m=l.getChannelData(d),f=c.getChannelData(d),x=h.getChannelData(d),g=0,v=0;for(let _=0;_<m.length;_++){let M=e()*2-1;m[_]=M,g=g*.982+M*.091,f[_]=g,v=u()<209/t.sampleRate?u()**3:v*p,x[_]=M*(.57+2.55*v)}for(let _ of[m,f,x])for(let M=0;M<90;M++){let T=_.length-1-M;_[T]=_[T]*(M/90)+_[0]*(1-M/90)}}this.noises=[l,c],this.loops=[];for(let[d,m,f]of[[c,this.bassTone,.99],[l,this.windTone,.873],[l,this.jet,.781],[c,a,1.073],[h,o,.84],[c,this.vibration,.92]]){let x=t.createBufferSource();x.buffer=d,x.loop=!0,x.playbackRate.value=f,x.connect(m),x.start(t.currentTime,e()*3),this.loops.push({src:x,speed:f})}this.partials=[];for(let[d,m,f,x]of[[this.rpm,.984,.71,-.43],[this.rpm,1.014,.7,.43],[this.rpm,2.01,.55,.02],[this.rpm,3.047,.35,-.11],[this.spool,1,.47,-.55],[this.spool,1.021,.43,.45],[this.spool,1.967,.21,-.11],[this.spool,2.71,.087,.25]]){let g=t.createOscillator(),v=t.createStereoPanner();v.pan.value=x,v.connect(d),g.frequency.value=m*(d===this.rpm?62:358),g.connect(ae(t,v,f)),g.start(),this.partials.push({low:d===this.rpm,src:g,f:m})}for(let[d,m]of[[6.73,.027],[14.71,.019],[1.54,.033]]){let f=t.createOscillator();f.frequency.value=d,f.connect(ae(t,this.rumble.gain,m)),f.start()}}fly(t,e=0,i){let n=this.c,s=n.currentTime;if(!t){this.flying&&(_s(this.motor.gain,0,s,.18),de(this.cabinTone.frequency,16700,s,.23)),this.flying=!1;return}if(this.flying&&s<this.nextUpdate)return;if(!this.flying){let m=this.motor.gain.value;this.motor.gain.cancelScheduledValues(s),this.motor.gain.setValueAtTime(m,s)}this.nextUpdate=s+.022,this.flying=!0,this.cabin=e;let a=t.player,o=Math.max(0,a.throttle),l=ft((a.speed-60)/325,0,1),c=ft(.21+l*.54+a.throttle*.37,.09,1.16),h=ft(1-a.agl/300,0,1),u=ft((Math.abs(a.g)-1)/8,0,1),p=kl(t.mission.sky,i??a.pos.y),d=(a.rollRate||0)*.093+Math.sin(a.bank||0)*.12+(a.yawRate||0)*.16;de(this.windPan.pan,ft(-d,-.28,.28),s,.135),de(this.motor.gain,.83-.16*e,s,.099),de(this.cabinTone.frequency,16500-13600*e,s,.103),de(this.rumble.gain,.155+.184*c+.043*o,s,.134),de(this.bassTone.frequency,138+c*387,s,.195),de(this.wind.gain,(.013+l*l*.099+h*.057+u*.059)*(1-.25*e),s,.132),de(this.windTone.frequency,1350+l*4910,s,.11),de(this.pressure.gain,.022+.053*c,s,.188),de(this.jet.frequency,315+c*737,s,.176),de(this.rpm.gain,.032+.044*c+.015*o,s,.16),de(this.spool.gain,(.023+.024*c)*(1+.22*e),s,.21),de(this.after.gain,.064+o*.59,s,o>.61?.174:.34),de(this.rain.gain,p*(.08-.032*e),s,.31),de(this.buffet.gain,(u*.225+(a.stall?.16:0))*(1+.33*e),s,.097),de(this.vibration.frequency,135+l*114+u*39,s,.12);for(let{src:m,speed:f}of this.loops)de(m.playbackRate,f*(.85+.26*c),s,.17);for(let{low:m,src:f,f:x}of this.partials){let g=m?46+l*39+c*13:282+c*482+l*86;de(f.frequency,g*x,s,m?.188:.352)}}};var pg=1e-5,Rc=class{constructor(){this.enabled=!1,this.ctx=null,this.suspended=!1,this.cool=new Map,this.axis=[1,0,0],this.resetFlight()}enable(t){if(this.enabled)return;let e=this.ctx=new AudioContext({latencyHint:"interactive"});this.mix=new Cc(e,t),this.master=this.mix.master;let i=this.music=new Audio(Bl("skyline.ogg"));i.loop=!0,this.track=e.createMediaElementSource(i),this.fader=ae(e,this.mix.music,0),this.track.connect(this.fader),this.enabled=!0,this.pause(this.suspended),this.suspended||this.ui("confirm")}disable(){this.enabled=!1,this.ctx&&(this.resetFlight(!0),this.mix?.output.disconnect(),this.music?.pause(),this.track?.disconnect(),this.ctx.close().catch(()=>{}),this.ctx=this.mix=this.track=this.music=this.fader=this.master=null)}pause(t){this.suspended=t,this.enabled&&(t?(this.resetFlight(!0),this.music.pause(),_s(this.fader.gain,0,this.ctx.currentTime,0),this.ctx.suspend().catch(()=>{})):(this.ctx.resume().catch(()=>{}),this.music.paused&&this.music.play().then(()=>{this.enabled&&!this.suspended&&_s(this.fader.gain,.16,this.ctx.currentTime,.15)}).catch(()=>{})))}resetFlight(t=!1){this.shots=this.blasts=0,this.takes={},this.salvos=new WeakMap,this.lastShot=this.shotTime=-1,this.alert="",this.cool.clear(),this.axis[0]=1,this.axis[1]=this.axis[2]=0,this.mix?.stopFlight(t||this.suspended)}allow(t,e){let i=this.ctx.currentTime;return this.cool.get(t)>i?!1:(this.cool.set(t,i+e),!0)}tone(t,e,i,n,s="sine",a=0,o=this.master,l=0){if(!this.enabled||this.suspended)return;let c=this.ctx,h=c.currentTime+a,u=l?c.createStereoPanner():null;u&&(u.pan.value=ft(l,-1,1),u.connect(o));let p=ae(c,u||o,0),d=c.createOscillator();d.type=s,d.frequency.setValueAtTime(t,h),d.frequency.exponentialRampToValueAtTime(e,h+n),p.gain.setValueAtTime(0,h),p.gain.linearRampToValueAtTime(i,h+Math.min(.008,n*.12)),p.gain.exponentialRampToValueAtTime(pg,h+n),d.connect(p),this.mix.track(d,p,o,h,u),d.start(h),d.stop(h+n+.02)}burst(t,e,i,n,s=0,a=0,o=!1,l=this.master){if(!this.enabled||this.suspended)return;let c=this.ctx,h=c.currentTime+a,u=c.createStereoPanner();u.pan.value=ft(s,-1,1),u.connect(l);let p=ae(c,u,0),d=ri(c,p,"lowpass",t,1.12);d.frequency.setValueAtTime(t,h),d.frequency.exponentialRampToValueAtTime(e,h+n);let m=c.createBufferSource();m.buffer=this.mix.noises[o?1:0],m.loop=!0,m.connect(d),p.gain.setValueAtTime(0,h),p.gain.linearRampToValueAtTime(i,h+.009),p.gain.exponentialRampToValueAtTime(pg,h+n),this.mix.track(m,p,l,h,u),m.start(h,Math.random()*2),m.stop(h+n+.03)}ui(t,e=this.mix?.ui){(t==="confirm"||t==="go")&&(this.tone(587,588,.16,.18,"sine",0,e),this.tone(880,883,.11,.21,"triangle",.056,e),this.burst(3100,750,.058,.22,0,0,!1,e)),t==="go"&&(this.tone(1174,1175,.186,.46,"triangle",.12,e),this.burst(231,1300,.21,.91,0,.074,!0,e),this.tone(145,68,.25,.39,"sine",0,e))}side(t,e,i){let n=this.axis,s=(e.x-t.pos.x)*n[0]+(e.y-t.pos.y)*n[1]+(e.z-t.pos.z)*n[2];return ft(s/Math.max(1,i),-.95,.95)}lateral(t,e){if(!t)return 0;let i=this.axis,n=t.x-(e?.x||0),s=t.y-(e?.y||0),a=t.z-(e?.z||0);return(n*i[0]+s*i[1]+a*i[2])/(Math.hypot(n,s,a)||1)}take(t){let e=this.takes[t]||0;return this.takes[t]=(e+1)%zd[t],t+e}event(t,e){if(!this.enabled||this.suspended)return;let i=e.player,n=this.mix,s=this.ctx.currentTime,a=t.pos||t.target?.pos||t.plane?.pos||t.missile?.pos,o=a?i.pos.distanceTo(a):0,l=a?this.side(i,a,o):0,c=ft(1-o/2900,0,1);switch(t.type){case"acquire":!Da(e)&&this.allow("acquire",.5)&&this.tone(542,467,.084,.16,"triangle",0,n.warning);break;case"supply":this.tone(515,523,.078,.18,"triangle",0,n.warning),this.tone(655,659,.09,.22,"sine",.075,n.warning),this.tone(780,784,.09,.34,"sine",.15,n.warning);break;case"lock":this.tone(1260,1260,.127,.27,"sine",0,n.warning),this.tone(1600,1600,.105,.28,"triangle",.087,n.warning);break;case"gun":{let h=this.shots++%3,u=t.time-this.shotTime,p=this.lastShot<0||u<=0||u>.15,d=p?.67:.406+.043*Math.sin(this.shots*4.1),m=p?s:ft(this.lastShot+u,s,s+.12),f=-i.side*.22;n.samples?n.play("gun"+h,d,{pan:f,rate:.968+h*.024,delay:m-s,bus:n.cannon}):this.burst(3710,132,.51,.168,f,m-s,!1,n.cannon),this.shotTime=t.time,this.lastShot=m;break}case"hostileGun":{let h=this.salvos.get(t.plane),u=h?t.time-h.time:0,p=u<=0||u>=.35,d=Math.min(.14,o/11e3),m=p?s+d:ft(h.at+u,s,s+d+.12);t.plane&&this.salvos.set(t.plane,{time:t.time,at:m});let f=(.15+.33*ft(1-o/1800,0,1))*(p?1.12:1),x=(t.plane?.leader?.9:1)+.039*Math.sin(t.time*31),g=11e3/(1+(o/700)**2);n.samples?n.play(this.take("report"),f,{pan:l,rate:x,cutoff:g,delay:m-s,bus:n.cannon}):this.burst(2670,133,f,.23,l,m-s,!1,n.cannon);break}case"whiz":{if(!this.allow(l<0?"whizL":"whizR",.075))break;let h=o<40,u=.085+(h?.55:.46)*ft(1-o/119,0,1),p=this.lateral(t.dir,i.velocity);n.samples?n.play(this.take(h?"snap":"wake"),u,{pan:l*.68-p*.48,pass:{time:h?.021:.044,pan:l},rate:1+.085*Math.sin(t.time*19),endPan:l*.81+p*.81}):this.burst(8700,740,u,.18,l,0,!1,n.weapon);break}case"surface":{if(!this.allow("surface",.085))break;let h=.045+.23*ft(1-o/760,0,1);n.play(t.water?"water":"earth",h,{pan:l,rate:1+.1*Math.sin(t.time*13),delay:o/7200});break}case"launch":n.duck(.36,.61),n.play("rocket",1.04,{pan:t.missile.side*.32,endPan:l*.4}),n.samples||this.burst(1930,201,.74,1.61,t.missile.side*.5,0,!1,n.weapon);break;case"damage":{let h=.54*l-.39*this.lateral(t.dir),u=t.weapon==="missile";if(!u&&!this.allow(h<0?"hullL":"hullR",.042))break;let p=u?1.02:.72,d=u&&i.hp!==0?"warhead":this.take("hull");n.samples?(n.play(d,p,{pan:h,rate:1+.047*Math.sin(t.time*23),priority:!0}),d==="warhead"&&n.play("boom0",.6,{pan:h*.23,delay:.068,priority:!0})):this.burst(3800,95,p,u?1.18:.42,h,0,!1,n.weapon),n.duck(u?.61:.34,u?.48:.6);break}case"hit":{let h=t.weapon==="missile";if(!h&&!this.allow("hit",.032))break;let u=(h?.62:.23)+c*.18;n.samples?n.play(this.take("impact"),u,{pan:l,rate:(h?.76:1)+.062*Math.sin(t.time*29),priority:!0}):this.burst(5160,320,u,.18,l,0,!1,n.weapon),h&&t.target?.hp>0&&(n.play("boom1",.39+c*.4,{pan:l,rate:1.13,delay:.049,priority:!0}),n.duck(.42,.59));break}case"destroyed":case"kill":case"burst":{let h=t.type==="destroyed",u=t.type==="burst",p=u?.11+c*.15:h?1.18:.52+.67*c;n.play("boom"+this.blasts++%2,p,{pan:l*.84,rate:(u?1.33:.886)+.06*Math.sin(t.time),delay:Math.min(.143,o/21400),priority:!u}),n.samples||this.burst(3900,103,p*.93,1.76,l,0,!1,n.weapon),u||n.duck(.62,.53),t.type==="kill"&&(this.tone(718,761,.142,.31,"triangle",.25,n.warning),this.tone(978,1028,.111,.4,"sine",.32,n.warning));break}case"flare":n.play("flare",.78),n.samples||this.burst(6150,420,.47,.75,0,0,!1,n.weapon);break;case"counter":n.play("flare",.29,{pan:l,rate:.943}),this.tone(612,302,.14,.41,"triangle",0,n.warning);break;case"overheat":case"empty":this.tone(264,139,.139,.37,"square",0,n.warning);break;case"evade":{let h=t.missile?this.lateral(t.missile.dir):i.bank>0?1:-1;n.play("missilePass",.28+c*.21,{pan:l*.71-h*.4,delay:.058,endPan:l+h}),this.ui("confirm",n.warning);break}case"cooled":this.ui("confirm",n.warning);break;case"sonic":n.play("sonic",1.04,{delay:.015,bus:n.ambience}),n.duck(.44,.48,"engine");break;case"incoming":{let h=.19+.27*c,u=Math.min(.16,o/12500);n.samples?n.play("ignition",h,{pan:l,delay:u,cutoff:8800/(1+(o/1400)**2)}):this.burst(2410,130,h,.96,l,u,!1,n.weapon);break}case"finish":t.result.won?[440,554,659,880].forEach((h,u)=>this.tone(h,h,.207,.86,"triangle",.31+u*.107)):this.tone(278,55,.31,1.69,"triangle",.41);break}}warnings(t){let e=this.mix,i=e.caution,n=this.ctx.currentTime,s=Da(t),a=s!==this.alert;if(a&&this.alert&&e.clearWarning(),this.alert=s,!!s)if(s==="incoming"){let o=t.incoming,l=ft(o.distance/3030,.15,.51);if(!a&&n-this.lastAlert<l||!this.allow("missile",.13))return;let c=this.side(t.player,o.pos,o.distance)*.44;a?(this.tone(988,659,.15,.34,"triangle",0,i,c),this.tone(1040,864,.093,.26,"square",.072,i,c)):(this.tone(779,1065,.138,.211,"triangle",0,i,c),this.tone(1040,1040,.063,.118,"square",.013,i,c)),this.lastAlert=n,e.duck(a?.65:.43,a?.31:.37,"alarm")}else s==="low"&&this.allow("low",t.player.clear<60?.86:1.45)?(this.tone(385,385,.079,.31,"square",0,i),this.tone(385,385,.079,.27,"square",.17,i),e.duck(.43,.45,"alarm")):s==="stall"&&this.allow("stall",1.32)?(this.tone(622,493,.157,.29,"triangle",0,i),this.tone(493,330,.157,.39,"triangle",.19,i),e.duck(.54,.46,"alarm")):s==="turn"&&a&&this.allow("turn",3)&&(this.tone(466,466,.128,.27,"sine",0,i),this.tone(349,349,.118,.44,"sine",.16,i))}passes(t){let e=t.player,i=this.mix;if(!this.allow("traffic",.033))return;let n=null;for(let s of t.enemies){if(!s.alive||s.range>654)continue;let a=s.velocity.x-e.velocity.x,o=s.velocity.y-e.velocity.y,l=s.velocity.z-e.velocity.z,c=s.pos.x-e.pos.x,h=s.pos.y-e.pos.y,u=s.pos.z-e.pos.z,p=a*a+o*o+l*l;if(p<35344)continue;let d=-(c*a+h*o+u*l)/p,m=ft(.86+Math.sqrt(p)*4e-4,.72,1.32),f=.81-d*m;if(d<.045||f<0)continue;let x=Math.hypot(c+d*a,h+d*o,u+d*l);if(x>289||n&&x>=n.miss)continue;let g=this.axis,v=c*g[0]+h*g[1]+u*g[2],_=a*g[0]+o*g[1]+l*g[2],M=T=>ft((v+_*T)/Math.max(34,Math.hypot(c+a*T,h+o*T,u+l*T)),-.95,.95);n={miss:x,pan:M(0),pass:{time:d,pan:M(d)},endPan:M(d+.86/m),rate:m,start:f}}if(n&&this.allow("pass",1.51)){let{miss:s,...a}=n;i.play("pass",.23+.64*(1-s/289),{...a,bus:i.ambience})}}fly(t,e=0,i=null){if(!this.enabled||this.suspended)return;let n=this.ctx.currentTime;if(this.mix.fly(t,e,i?.position?.y),!t){this.alert&&this.mix.clearWarning(),this.alert="";return}if(i){let s=i.matrixWorld.elements;this.axis[0]=s[0],this.axis[1]=s[1],this.axis[2]=s[2]}this.lastShot>=0&&n-this.lastShot>.104&&(!t.frameInput?.gun||t.player.jam||t.time-this.shotTime>.12)&&(n-this.lastShot<.45&&this.mix.play("clack",.26,{pan:.1,rate:.93}),this.lastShot=-1),this.passes(t),this.warnings(t),t.mission.sky===2&&Gl(t.time)<.4&&this.allow("thunder",7)&&this.mix.play("thunder",.43,{pan:.32,rate:.96,delay:.83,endPan:-.26,bus:this.mix.ambience})}};var si=Math.round,Tn=r=>Number(r.toFixed(2));function fg({game:r,controls:t,sound:e,start:i,action:n,advance:s,draw:a,director:o}){let l=()=>{let h=r.sim,u=h?.player,p=o();return{\u5B9F\u884C\u4E2D:r.ready&&!document.hidden,\u9032\u884C\u4E2D:r.page==="play",\u4E00\u6642\u505C\u6B62:r.paused,\u30C7\u30E2\u4E2D:r.demo,\u521D\u671F\u5316\u5931\u6557:r.failed,\u9762\u756A\u53F7:h?.config.stage||0,\u9762\u540D:"MISSION "+((h?.config.stage||0)+1),\u5F97\u70B9:h?.score||0,\u6700\u9AD8\u5F97\u70B9:r.best,\u7D4C\u904E:Tn(r.elapsed),\u8996\u70B9:r.cockpit?"cockpit":"chase",HUD\u8868\u793A:r.showHud,\u30B5\u30A6\u30F3\u30C9:e.enabled,\u97F3\u58F0\u72B6\u614B:e.ctx?.state||"off",\u97F3\u6E90\u6570:Object.keys(e.mix?.samples||{}).length,\u81EA\u6A5F:u?{pos:u.pos.toArray().map(si),\u901F\u5EA6:si(u.speed),\u901F\u5EA6kmh:si(u.speed*3.6),\u30DE\u30C3\u30CF:Tn(u.speed/340),\u9AD8\u5EA6:si(u.pos.y),\u5BFE\u5730\u9AD8\u5EA6:si(u.agl),\u5782\u76F4\u901F\u5EA6:si(u.velocity.y),\u30D4\u30C3\u30C1:si(u.pitch*mr),\u30ED\u30FC\u30EB:si(u.bank*mr),\u65B9\u4F4D:si(Ra(u)),G:Tn(u.g),\u7121\u64CD\u4F5C\u59FF\u52E2\u6642\u9593:Tn(u.afk),\u8010\u4E45:si(u.hp),\u6A5F\u9283\u71B1:si(100*u.heat),\u30DF\u30B5\u30A4\u30EB\u6B8B:u.ammo,\u751F\u5B58:u.alive,\u30D5\u30EC\u30A2\u5F85\u3061:Tn(u.flareWait)}:{\u8010\u4E45:100,\u30DF\u30B5\u30A4\u30EB\u6B8B:ps,\u751F\u5B58:!0},\u88DC\u7D66\u30B2\u30FC\u30C8:h?h.supplyGates.map(d=>({\u756A\u53F7:d.id,pos:d.pos.toArray().map(si),\u534A\u5F84:d.r,\u8DDD\u96E2:si(u.pos.distanceTo(d.pos)),\u518D\u4F7F\u7528\u307E\u3067:Tn(Math.max(0,d.readyAt-h.time))})):[],\u76F4\u8FD1\u306E\u88DC\u7D66:h?.lastSupply?{...h.lastSupply}:null,\u6575:h?h.enemies.filter(d=>d.alive).map(d=>({\u8DDD\u96E2:si(d.range),\u4F53\u529B:si(d.hp)})):[],\u6575\u6B8B\u6570:h?.remaining||0,\u5F3E\u6570:h?.bullets.length||0,\u30DF\u30B5\u30A4\u30EB\u6570:h?.missiles.length||0,\u30ED\u30C3\u30AF:{\u5BFE\u8C61\u3042\u308A:!!h?.target?.alive,\u9032\u6357:Tn(h?.lockTime||0),\u5B8C\u4E86:!!h?.locked},\u88AB\u30ED\u30C3\u30AF:!!h?.threat,\u63CF\u753B:p?.view.stats(),\u753B\u9762:r.page,\u30D5\u30EC\u30FC\u30E0:r.frames}};function c(h){if(!r.sim)return null;let u=new Tr(r.sim.terrain),p=u.enemies[0],d=u.player;return p.pos.copy(d.pos).addScaledVector(d.forward,h),p.last.copy(p.pos),p.velocity.copy(d.velocity),u.enemies=[p],u.remaining=1,u}window.XDogfight={getState:l,start:()=>i(!1),demo:()=>i(!0),\u8996\u70B9\u5207\u66FF:()=>(n("KeyV"),l().\u8996\u70B9),\u8996\u70B9\u9077\u79FB\u53D6\u5F97:()=>Tn(r.cockpit?o()?.eye??1:1-(o()?.eye??0)),\u8A2D\u5B9A\u5165\u529B:(h,u)=>{let p=Bd[h];p&&(u?t.press(p):t.release(p))},step:(h=1)=>{if(r.page!=="play"||r.paused)return l();let u=Math.max(0,Math.min(300,Number(h)||0)),p=Math.round(u/Oe);for(let d=0;d<p&&r.page==="play";d++)s(Oe);return r.sim&&a(Math.min(u,1)),l()},probeLock:()=>{let h=c(900);if(!h)return{ok:!1,\u7406\u7531:"\u6575\u304C\u3044\u306A\u3044"};for(let u=0;u<180;u++)La(h,!1,Oe);return{ok:h.locked,\u9032\u6357:Tn(h.lockTime),\u5B8C\u4E86:h.locked}},probeGun:()=>{let h=c(550);if(!h)return{ok:!1,\u7406\u7531:"\u6575\u304C\u3044\u306A\u3044"};let u=h.enemies[0],p=u.hp,d=xs({gun:!0});for(let m=0;m<70&&!h.result;m++)h.step(d);return{\u524D\u4F53\u529B:p,\u5F8C\u4F53\u529B:u.hp,\u547D\u4E2D:u.hp<p}}}}var Ae=r=>document.getElementById(r),vg="X\u30C9\u30C3\u30B0\u30D5\u30A1\u30A4\u30C8.\u6700\u9AD8\u5F97\u70B9",xg=new URLSearchParams(location.search),ki=new Tc(Ae("hud-canvas")),Be=new Rc,tt={page:"title",ready:!1,failed:!1,paused:!1,demo:!1,showHud:!0,cockpit:!0,sim:null,best:0,frames:0,elapsed:0,age:0,after:0,acc:0,manualView:!1},Ti=new Ac(Sg),li,ys,Ua,_g,wr=0,Ar=0,mg,gg=60;try{tt.best=Math.max(0,parseInt(localStorage.getItem(vg),10)||0)}catch{}Ae("best").textContent=Ie(tt.best,6);function kd(r){let t=Ae("announcer");t.textContent=r,t.classList.add("on"),clearTimeout(mg),mg=setTimeout(()=>t.classList.remove("on"),1400)}function yg(){if(!tt.ready)return;try{Be.enabled?Be.disable():Be.enable(_g),kd(Be.enabled?Be.mix.samples?"\u30B5\u30A6\u30F3\u30C9 \u30AA\u30F3":"\u97F3\u6E90\u3092\u8AAD\u307F\u8FBC\u3081\u306A\u3044\u305F\u3081\u7C21\u6613\u97F3\u3067\u518D\u751F\u3057\u307E\u3059":"\u30B5\u30A6\u30F3\u30C9 \u30AA\u30D5")}catch(e){Be.disable(),console.warn(e),kd("\u97F3\u58F0\u3092\u518D\u751F\u3067\u304D\u307E\u305B\u3093")}let r=Ae("speaker");r.setAttribute("aria-pressed",String(Be.enabled));let t=Be.enabled?"\u97F3\u3092\u30AA\u30D5":"\u97F3\u3092\u30AA\u30F3";r.setAttribute("aria-label",t),r.title=t+" (M)"}function Pc(r){tt.page=r,tt.age=0,document.body.dataset.screen=tt.paused?"paused":r,Ae("overlay").classList.toggle("show",r!=="play"),Ae("pause-btn").hidden=r!=="play"||tt.paused,Ae("pause-panel").hidden=!tt.paused,Ae("result").hidden=r!=="result",document.activeElement?.blur(),Ti.reset(),Be.pause(tt.paused||document.hidden),wr=Ar=0}function Gd(){tt.demo=tt.paused=!1,tt.sim=null,tt.elapsed=tt.after=0,Be.resetFlight(),ki.clear(),Ae("overlay-text").textContent="\u6575\u306E\u51684\u7DE8\u968A\u3001\u8A0818\u6A5F\u3092\u6483\u589C\u305B\u3088\u3002",Ae("launch-label").textContent="\u51FA\u6483\u3059\u308B",Pc("title")}function ox(r,t){if(li.effects.event(r,t),ki.event(r,t),Be.event(r,t),(r.type==="kill"||r.type==="finish")&&tt.ranked&&t.score>tt.best){tt.best=t.score,Ae("best").textContent=Ie(tt.best,6);try{localStorage.setItem(vg,String(tt.best))}catch{}}}function Mg(r=0,t=null){Be.resetFlight();let e={stage:r,seed:90071+r*107,hp:t?Math.min(100,t.hp+25):100,baseScore:t?.score||0,baseKills:t?.kills||0};tt.acc=tt.after=0,tt.sim=new Tr(ys.assets.field,e,ox),ki.reset(),li.reset(tt.cockpit?1:0),t&&ki.announce(0,"\u7B2C "+(r+1)+" \u7DE8\u968A\u3000\u30DF\u30B5\u30A4\u30EB\u88DC\u7D66\u5B8C\u4E86")}function Er(r=!1){if(!tt.ready){tt.queued=r;return}tt.elapsed=0,tt.demo=r,tt.ranked=!r,tt.paused=tt.manualView=!1,tt.showHud=!0,tt.cockpit=!r&&!Ti.touch,Pc("play"),Mg(),Be.ui("go"),Ic(0)}function Ms(r=!tt.paused){tt.page!=="play"||tt.paused===r||(tt.paused=r,Ae("paused-at").textContent=tt.sim.mission.title+"\u3000/\u3000\u6B8B\u308A "+tt.sim.remaining+" \u6A5F",Pc("play"))}function lx(r){Ae("outcome").textContent=r.won?"\u5168\u7DE8\u968A\u6483\u589C":r.reason==="ground"?"\u5730\u8868\u306B\u885D\u7A81":"\u88AB\u6483\u589C",Ae("summary").textContent="SCORE\u3000"+Ie(r.score,6),Ae("overlay-text").textContent="\u6483\u589C "+r.kills+" / 18 \u6A5F\u3000\u3000\u98DB\u884C\u6642\u9593 "+Nl(tt.elapsed),Ae("launch-label").textContent="\u518D\u51FA\u6483",Pc("result")}function Sg(r){if(!tt.ready)return!1;if(r==="KeyM")return yg();if(r==="Enter")return tt.paused?Ms(!1):tt.page!=="play"||tt.demo?Er():void 0;if(r==="Escape"&&(tt.demo||tt.page==="result"))return Gd();if(tt.page!=="play")return!1;if(r==="KeyP"||r==="Escape")return Ms();if(tt.paused||tt.sim.result)return!1;if(r==="KeyV"){tt.manualView=!0,tt.cockpit=!tt.cockpit,li.mode=tt.cockpit?1:0,kd(tt.cockpit?"\u30B3\u30C3\u30AF\u30D4\u30C3\u30C8":"\u5F8C\u65B9\u8996\u70B9");return}if(r==="KeyH"){tt.showHud=!tt.showHud;return}return r==="flight"&&tt.demo&&(tt.demo=!1,ki.reset(),ki.announce(tt.sim.time,"\u64CD\u7E26\u3092\u5F15\u304D\u7D99\u304E\u307E\u3057\u305F")),!0}function bg(r){if(tt.paused||!tt.sim||tt.page!=="play")return;let t=tt.sim;for(tt.acc+=r;tt.acc>=Oe-1e-9&&!t.result;)t.step(tt.demo?xs(og(t)):Ti.sample()),tt.elapsed+=Oe,tt.acc-=Oe;if(!t.result||(tt.after+=tt.acc,tt.acc=0,tt.after<2.24))return;let e=t.config.stage+1;t.result.won&&e<wc.length?Mg(e,t.result):tt.demo?Er(!0):lx(t.result)}function Ic(r){let t=tt.sim;if(!t)return;let e=t.time+tt.after;tt.demo&&!tt.manualView&&!t.result&&(tt.cockpit=e%20>7&&e%20<13,li.mode=Number(tt.cockpit));let i=Ti.down("KeyB")&&!t.result,n={time:e,rear:i,zoom:Ti.down("KeyZ")};if(t.result&&tt.after>.25&&(li.mode=2,n.pitch=.31,n.radius=t.player.alive?24:80,n.yaw=e*.24+.61,n.level=.86,tt.page==="result"&&(n.finish=!0,n.yaw=1.96,n.radius=t.player.alive?25:66,t.player.alive||(n.focus=t.enemies.find(s=>s.alive)))),li.show(t,r,n),ki.draw(t,li,{time:e,demo:tt.demo,pad:Ti.touch,hide:!tt.showHud||!!t.result,rear:i,showFollow:!tt.demo,hints:!Ti.touch,compact:Ti.touch||innerWidth<640||innerWidth<innerHeight*1.08,narrow:innerWidth<760}),t.result&&tt.after>.34&&tt.page==="play"){let s=t.result.won?"\u7DE8\u968A\u6483\u7834   +"+t.result.bonus:t.result.reason==="ground"?"CRASH":"SHOT DOWN";ki.g.pill(s,ki.w*.5,ki.h*.34,28)}Be.fly(t.result?null:t,li.cockpit,ys.camera),tt.frames++}function Tg(r){if(requestAnimationFrame(Tg),document.hidden||tt.paused)return;let t=wr?Math.min(.115,(r-wr)*.001):0,e=tt.page==="play"?Ua.cadence:15,i=1e3/e;if((!wr||gg!==e||r-Ar>i*1.6)&&(Ar=r),!(wr&&r<Ar-1.4)){if(gg=e,Ar=Math.max(Ar+i,r+i*.42),wr=r,tt.age+=t,tt.page!=="play"){tt.page==="title"&&tt.age>12&&xg.get("demo")!=="0"&&!document.activeElement?.matches("button")&&Er(!0);return}Ua.sample(t,e,!0),bg(t),Ic(t)}}function wg(){ys&&(Ua.probe(),Ua.set(0),ki.resize(Math.max(1,innerWidth),Math.max(1,innerHeight)),tt.sim&&Ic(0))}function Ss(r,t){Ae(r).addEventListener("click",e=>{e.currentTarget.blur(),tt.age=0,t()})}Ss("start-btn",()=>Er());Ss("demo-btn",()=>Er(!0));Ss("speaker",yg);Ss("pause-btn",()=>Ms(!0));Ss("resume-btn",()=>Ms(!1));Ss("home-btn",Gd);window.addEventListener("blur",()=>Ti.reset());window.addEventListener("resize",wg);document.addEventListener("visibilitychange",()=>{Ti.reset(),wr=Ar=0,document.hidden&&!tt.demo&&Ms(!0),Be.pause(document.hidden||tt.paused)});window.addEventListener("pagehide",()=>Be.pause(!0));window.addEventListener("pageshow",()=>Be.pause(tt.paused||document.hidden));fg({game:tt,controls:Ti,sound:Be,start:Er,pause:Ms,action:Sg,advance:bg,draw:Ic,director:()=>li});async function cx(){let r=Ae("loader"),[t,e]=await Promise.all([nm(n=>{let s=Math.round(n*92);r.firstElementChild.style.width=s+"%",r.setAttribute("aria-valuenow",String(s))}),im().catch(n=>(console.warn(n),null))]);_g=e,ys=new Ql(Ae("game"),t,{msaa:!Ti.touch}),li=new xc(ys),Ua=new _c(ys),wg();let i=new Tr(t.field);li.reset(0),li.show(i,0),li.reset(1),li.show(i,0),r.hidden=!0,tt.ready=!0;for(let n of["speaker","start-btn","demo-btn"])Ae(n).disabled=!1;Gd(),(tt.queued!=null||xg.get("demo")==="1")&&Er(tt.queued??!0),requestAnimationFrame(Tg)}cx().catch(r=>{tt.failed=!0,console.error(r),window.flightError("WebGL 2 \u3068\u540C\u68B1\u306E\u7D20\u6750\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002 "+r.message)});})();
