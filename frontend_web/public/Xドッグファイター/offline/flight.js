(()=>{var pg=Object.defineProperty;var fg=(r,e,t)=>e in r?pg(r,e,{enumerable:!0,configurable:!0,writable:!0,value:t}):r[e]=t;var ys=(r,e,t)=>fg(r,typeof e!="symbol"?e+"":e,t);/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */var wp=0,xh=1,Ap=2;var aa=1,Ep=2,es=3,Bn=0,ni=1,dt=2,Ji=0,oa=1,la=2,_h=3,yh=4,rl=5;var ts=100,Cp=101,Rp=102,Pp=103,Ip=104,Lp=200,sl=201,Dp=202,Up=203,Np=204,al=205,Fp=206,Op=207,Bp=208,zp=209,kp=210,Gp=211,Vp=212,Hp=213,Wp=214,Mh=0,Sh=1,bh=2,ol=3,Th=4,wh=5,Ah=6,Eh=7,Xp=0,jp=1,qp=2,Ui=0,Ch=1,Rh=2,Ph=3,Ih=4,Lh=5,Dh=6,Uh=7;var Nh=300,is=301,lr=302,ll=303,cl=304,ca=306,Xr=1e3,Un=1001,Nn=1002,_i=1003,Yp=1004;var ha=1005;var Nt=1006,hl=1007;var cr=1008;var di=1009,Fh=1010,Oh=1011,ns=1012,ul=1013,xn=1014,Si=1015,$i=1016,dl=1017,pl=1018,rs=1020,Bh=35902,zh=35899,Zp=1021,Kp=1022,Ni=1023,zn=1026,hr=1027,fl=1028,ml=1029,ur=1030,kh=1031;var Gh=1033,gl=33776,vl=33777,xl=33778,_l=33779,Vh=35840,Hh=35841,Wh=35842,Xh=35843,jh=36196,qh=37492,Yh=37496,Zh=37488,Kh=37489,yl=37490,Jh=37491,$h=37808,Qh=37809,eu=37810,tu=37811,iu=37812,nu=37813,ru=37814,su=37815,au=37816,ou=37817,lu=37818,cu=37819,hu=37820,uu=37821,du=36492,pu=36494,fu=36495,mu=36283,gu=36284,Ml=36285,vu=36286;var Ps=2300,co=2301,oo=2302,oh=2303,lh=2400,ch=2401,hh=2402;var xu=0,Jp=1,dr="",li="srgb",Is="srgb-linear",Ls="linear",Qe="srgb";var Qn=7680;var $p=512,Qp=513,ef=514,Sl=515,tf=516,nf=517,bl=518,rf=519,ho=35044,_n=35048;var _u="300 es",gn=2e3,jr=2001;function mg(r){return ArrayBuffer.isView(r)&&!(r instanceof DataView)}function Ds(r){return document.createElementNS("http://www.w3.org/1999/xhtml",r)}function sf(){let r=Ds("canvas");return r.style.display="block",r}var Yd={},qr=null;function Us(...r){let e="THREE."+r.shift();qr?qr("log",e,...r):console.log(e,...r)}function af(r){let e=r[0];if(typeof e=="string"&&e.startsWith("TSL:")){let t=r[1];t&&t.isStackTrace?r[0]+=" "+t.getLocation():r[1]='Stack trace not available. Enable "THREE.Node.captureStackTrace" to capture stack traces.'}return r}function Ae(...r){let e="THREE."+(r=af(r)).shift();if(qr)qr("warn",e,...r);else{let t=r[0];t&&t.isStackTrace?console.warn(t.getError(e)):console.warn(e,...r)}}function Ee(...r){let e="THREE."+(r=af(r)).shift();if(qr)qr("error",e,...r);else{let t=r[0];t&&t.isStackTrace?console.error(t.getError(e)):console.error(e,...r)}}function er(...r){let e=r.join(" ");e in Yd||(Yd[e]=!0,Ae(...r))}function of(r,e,t){return new Promise(function(i,n){setTimeout(function s(){switch(r.clientWaitSync(e,r.SYNC_FLUSH_COMMANDS_BIT,0)){case r.WAIT_FAILED:n();break;case r.TIMEOUT_EXPIRED:setTimeout(s,t);break;default:i()}},t)})}var lf={[Mh]:1,[bh]:6,[Th]:7,[ol]:5,[Sh]:0,[Ah]:2,[Eh]:4,[wh]:3},Zi=class{addEventListener(e,t){this._listeners===void 0&&(this._listeners={});let i=this._listeners;i[e]===void 0&&(i[e]=[]),i[e].indexOf(t)===-1&&i[e].push(t)}hasEventListener(e,t){let i=this._listeners;return i!==void 0&&i[e]!==void 0&&i[e].indexOf(t)!==-1}removeEventListener(e,t){let i=this._listeners;if(i===void 0)return;let n=i[e];if(n!==void 0){let s=n.indexOf(t);s!==-1&&n.splice(s,1)}}dispatchEvent(e){let t=this._listeners;if(t===void 0)return;let i=t[e.type];if(i!==void 0){e.target=this;let n=i.slice(0);for(let s=0,a=n.length;s<a;s++)n[s].call(this,e);e.target=null}}},Gt=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"];var lo=Math.PI/180,uo=180/Math.PI;function fn(){let r=4294967295*Math.random()|0,e=4294967295*Math.random()|0,t=4294967295*Math.random()|0,i=4294967295*Math.random()|0;return(Gt[255&r]+Gt[r>>8&255]+Gt[r>>16&255]+Gt[r>>24&255]+"-"+Gt[255&e]+Gt[e>>8&255]+"-"+Gt[e>>16&15|64]+Gt[e>>24&255]+"-"+Gt[63&t|128]+Gt[t>>8&255]+"-"+Gt[t>>16&255]+Gt[t>>24&255]+Gt[255&i]+Gt[i>>8&255]+Gt[i>>16&255]+Gt[i>>24&255]).toLowerCase()}function ke(r,e,t){return Math.max(e,Math.min(t,r))}function gg(r,e){return(r%e+e)%e}function Dc(r,e,t){return(1-t)*r+t*e}function qi(r,e){switch(e.constructor){case Float32Array:return r;case Uint32Array:return r/4294967295;case Uint16Array:return r/65535;case Uint8Array:return r/255;case Int32Array:return Math.max(r/2147483647,-1);case Int16Array:return Math.max(r/32767,-1);case Int8Array:return Math.max(r/127,-1);default:throw new Error("THREE.MathUtils: Invalid component type.")}}function it(r,e){switch(e.constructor){case Float32Array:return r;case Uint32Array:return Math.round(4294967295*r);case Uint16Array:return Math.round(65535*r);case Uint8Array:return Math.round(255*r);case Int32Array:return Math.round(2147483647*r);case Int16Array:return Math.round(32767*r);case Int8Array:return Math.round(127*r);default:throw new Error("THREE.MathUtils: Invalid component type.")}}var Tu=class Tu{constructor(e=0,t=0){this.x=e,this.y=t}get width(){return this.x}set width(e){this.x=e}get height(){return this.y}set height(e){this.y=e}set(e,t){return this.x=e,this.y=t,this}setScalar(e){return this.x=e,this.y=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;default:throw new Error("THREE.Vector2: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;default:throw new Error("THREE.Vector2: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y)}copy(e){return this.x=e.x,this.y=e.y,this}add(e){return this.x+=e.x,this.y+=e.y,this}addScalar(e){return this.x+=e,this.y+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this}subScalar(e){return this.x-=e,this.y-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this}multiply(e){return this.x*=e.x,this.y*=e.y,this}multiplyScalar(e){return this.x*=e,this.y*=e,this}divide(e){return this.x/=e.x,this.y/=e.y,this}divideScalar(e){return this.multiplyScalar(1/e)}applyMatrix3(e){let t=this.x,i=this.y,n=e.elements;return this.x=n[0]*t+n[3]*i+n[6],this.y=n[1]*t+n[4]*i+n[7],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this}clamp(e,t){return this.x=ke(this.x,e.x,t.x),this.y=ke(this.y,e.y,t.y),this}clampScalar(e,t){return this.x=ke(this.x,e,t),this.y=ke(this.y,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(ke(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(e){return this.x*e.x+this.y*e.y}cross(e){return this.x*e.y-this.y*e.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(ke(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y;return t*t+i*i}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this}equals(e){return e.x===this.x&&e.y===this.y}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this}rotateAround(e,t){let i=Math.cos(t),n=Math.sin(t),s=this.x-e.x,a=this.y-e.y;return this.x=s*i-a*n+e.x,this.y=s*n+a*i+e.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}};Tu.prototype.isVector2=!0;var ne=Tu,ut=class{constructor(e=0,t=0,i=0,n=1){this.isQuaternion=!0,this._x=e,this._y=t,this._z=i,this._w=n}static slerpFlat(e,t,i,n,s,a,o){let l=i[n+0],c=i[n+1],h=i[n+2],u=i[n+3],p=s[a+0],d=s[a+1],m=s[a+2],f=s[a+3];if(u!==f||l!==p||c!==d||h!==m){let x=l*p+c*d+h*m+u*f;x<0&&(p=-p,d=-d,m=-m,f=-f,x=-x);let g=1-o;if(x<.9995){let v=Math.acos(x),_=Math.sin(v);g=Math.sin(g*v)/_,l=l*g+p*(o=Math.sin(o*v)/_),c=c*g+d*o,h=h*g+m*o,u=u*g+f*o}else{l=l*g+p*o,c=c*g+d*o,h=h*g+m*o,u=u*g+f*o;let v=1/Math.sqrt(l*l+c*c+h*h+u*u);l*=v,c*=v,h*=v,u*=v}}e[t]=l,e[t+1]=c,e[t+2]=h,e[t+3]=u}static multiplyQuaternionsFlat(e,t,i,n,s,a){let o=i[n],l=i[n+1],c=i[n+2],h=i[n+3],u=s[a],p=s[a+1],d=s[a+2],m=s[a+3];return e[t]=o*m+h*u+l*d-c*p,e[t+1]=l*m+h*p+c*u-o*d,e[t+2]=c*m+h*d+o*p-l*u,e[t+3]=h*m-o*u-l*p-c*d,e}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get w(){return this._w}set w(e){this._w=e,this._onChangeCallback()}set(e,t,i,n){return this._x=e,this._y=t,this._z=i,this._w=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(e){return this._x=e.x,this._y=e.y,this._z=e.z,this._w=e.w,this._onChangeCallback(),this}setFromEuler(e,t=!0){let i=e._x,n=e._y,s=e._z,a=e._order,o=Math.cos,l=Math.sin,c=o(i/2),h=o(n/2),u=o(s/2),p=l(i/2),d=l(n/2),m=l(s/2);switch(a){case"XYZ":this._x=p*h*u+c*d*m,this._y=c*d*u-p*h*m,this._z=c*h*m+p*d*u,this._w=c*h*u-p*d*m;break;case"YXZ":this._x=p*h*u+c*d*m,this._y=c*d*u-p*h*m,this._z=c*h*m-p*d*u,this._w=c*h*u+p*d*m;break;case"ZXY":this._x=p*h*u-c*d*m,this._y=c*d*u+p*h*m,this._z=c*h*m+p*d*u,this._w=c*h*u-p*d*m;break;case"ZYX":this._x=p*h*u-c*d*m,this._y=c*d*u+p*h*m,this._z=c*h*m-p*d*u,this._w=c*h*u+p*d*m;break;case"YZX":this._x=p*h*u+c*d*m,this._y=c*d*u+p*h*m,this._z=c*h*m-p*d*u,this._w=c*h*u-p*d*m;break;case"XZY":this._x=p*h*u-c*d*m,this._y=c*d*u-p*h*m,this._z=c*h*m+p*d*u,this._w=c*h*u+p*d*m;break;default:Ae("Quaternion: .setFromEuler() encountered an unknown order: "+a)}return t===!0&&this._onChangeCallback(),this}setFromAxisAngle(e,t){let i=t/2,n=Math.sin(i);return this._x=e.x*n,this._y=e.y*n,this._z=e.z*n,this._w=Math.cos(i),this._onChangeCallback(),this}setFromRotationMatrix(e){let t=e.elements,i=t[0],n=t[4],s=t[8],a=t[1],o=t[5],l=t[9],c=t[2],h=t[6],u=t[10],p=i+o+u;if(p>0){let d=.5/Math.sqrt(p+1);this._w=.25/d,this._x=(h-l)*d,this._y=(s-c)*d,this._z=(a-n)*d}else if(i>o&&i>u){let d=2*Math.sqrt(1+i-o-u);this._w=(h-l)/d,this._x=.25*d,this._y=(n+a)/d,this._z=(s+c)/d}else if(o>u){let d=2*Math.sqrt(1+o-i-u);this._w=(s-c)/d,this._x=(n+a)/d,this._y=.25*d,this._z=(l+h)/d}else{let d=2*Math.sqrt(1+u-i-o);this._w=(a-n)/d,this._x=(s+c)/d,this._y=(l+h)/d,this._z=.25*d}return this._onChangeCallback(),this}setFromUnitVectors(e,t){let i=e.dot(t)+1;return i<1e-8?(i=0,Math.abs(e.x)>Math.abs(e.z)?(this._x=-e.y,this._y=e.x,this._z=0,this._w=i):(this._x=0,this._y=-e.z,this._z=e.y,this._w=i)):(this._x=e.y*t.z-e.z*t.y,this._y=e.z*t.x-e.x*t.z,this._z=e.x*t.y-e.y*t.x,this._w=i),this.normalize()}angleTo(e){return 2*Math.acos(Math.abs(ke(this.dot(e),-1,1)))}rotateTowards(e,t){let i=this.angleTo(e);if(i===0)return this;let n=Math.min(1,t/i);return this.slerp(e,n),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(e){return this._x*e._x+this._y*e._y+this._z*e._z+this._w*e._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let e=this.length();return e===0?(this._x=0,this._y=0,this._z=0,this._w=1):(e=1/e,this._x=this._x*e,this._y=this._y*e,this._z=this._z*e,this._w=this._w*e),this._onChangeCallback(),this}multiply(e){return this.multiplyQuaternions(this,e)}premultiply(e){return this.multiplyQuaternions(e,this)}multiplyQuaternions(e,t){let i=e._x,n=e._y,s=e._z,a=e._w,o=t._x,l=t._y,c=t._z,h=t._w;return this._x=i*h+a*o+n*c-s*l,this._y=n*h+a*l+s*o-i*c,this._z=s*h+a*c+i*l-n*o,this._w=a*h-i*o-n*l-s*c,this._onChangeCallback(),this}slerp(e,t){let i=e._x,n=e._y,s=e._z,a=e._w,o=this.dot(e);o<0&&(i=-i,n=-n,s=-s,a=-a,o=-o);let l=1-t;if(o<.9995){let c=Math.acos(o),h=Math.sin(c);l=Math.sin(l*c)/h,t=Math.sin(t*c)/h,this._x=this._x*l+i*t,this._y=this._y*l+n*t,this._z=this._z*l+s*t,this._w=this._w*l+a*t,this._onChangeCallback()}else this._x=this._x*l+i*t,this._y=this._y*l+n*t,this._z=this._z*l+s*t,this._w=this._w*l+a*t,this.normalize();return this}slerpQuaternions(e,t,i){return this.copy(e).slerp(t,i)}random(){let e=2*Math.PI*Math.random(),t=2*Math.PI*Math.random(),i=Math.random(),n=Math.sqrt(1-i),s=Math.sqrt(i);return this.set(n*Math.sin(e),n*Math.cos(e),s*Math.sin(t),s*Math.cos(t))}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._w===this._w}fromArray(e,t=0){return this._x=e[t],this._y=e[t+1],this._z=e[t+2],this._w=e[t+3],this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._w,e}fromBufferAttribute(e,t){return this._x=e.getX(t),this._y=e.getY(t),this._z=e.getZ(t),this._w=e.getW(t),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}},wu=class wu{constructor(e=0,t=0,i=0){this.x=e,this.y=t,this.z=i}set(e,t,i){return i===void 0&&(i=this.z),this.x=e,this.y=t,this.z=i,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;default:throw new Error("THREE.Vector3: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("THREE.Vector3: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this}multiplyVectors(e,t){return this.x=e.x*t.x,this.y=e.y*t.y,this.z=e.z*t.z,this}applyEuler(e){return this.applyQuaternion(Zd.setFromEuler(e))}applyAxisAngle(e,t){return this.applyQuaternion(Zd.setFromAxisAngle(e,t))}applyMatrix3(e){let t=this.x,i=this.y,n=this.z,s=e.elements;return this.x=s[0]*t+s[3]*i+s[6]*n,this.y=s[1]*t+s[4]*i+s[7]*n,this.z=s[2]*t+s[5]*i+s[8]*n,this}applyNormalMatrix(e){return this.applyMatrix3(e).normalize()}applyMatrix4(e){let t=this.x,i=this.y,n=this.z,s=e.elements,a=1/(s[3]*t+s[7]*i+s[11]*n+s[15]);return this.x=(s[0]*t+s[4]*i+s[8]*n+s[12])*a,this.y=(s[1]*t+s[5]*i+s[9]*n+s[13])*a,this.z=(s[2]*t+s[6]*i+s[10]*n+s[14])*a,this}applyQuaternion(e){let t=this.x,i=this.y,n=this.z,s=e.x,a=e.y,o=e.z,l=e.w,c=2*(a*n-o*i),h=2*(o*t-s*n),u=2*(s*i-a*t);return this.x=t+l*c+a*u-o*h,this.y=i+l*h+o*c-s*u,this.z=n+l*u+s*h-a*c,this}project(e){return this.applyMatrix4(e.matrixWorldInverse).applyMatrix4(e.projectionMatrix)}unproject(e){return this.applyMatrix4(e.projectionMatrixInverse).applyMatrix4(e.matrixWorld)}transformDirection(e){let t=this.x,i=this.y,n=this.z,s=e.elements;return this.x=s[0]*t+s[4]*i+s[8]*n,this.y=s[1]*t+s[5]*i+s[9]*n,this.z=s[2]*t+s[6]*i+s[10]*n,this.normalize()}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this}divideScalar(e){return this.multiplyScalar(1/e)}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this}clamp(e,t){return this.x=ke(this.x,e.x,t.x),this.y=ke(this.y,e.y,t.y),this.z=ke(this.z,e.z,t.z),this}clampScalar(e,t){return this.x=ke(this.x,e,t),this.y=ke(this.y,e,t),this.z=ke(this.z,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(ke(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this}cross(e){return this.crossVectors(this,e)}crossVectors(e,t){let i=e.x,n=e.y,s=e.z,a=t.x,o=t.y,l=t.z;return this.x=n*l-s*o,this.y=s*a-i*l,this.z=i*o-n*a,this}projectOnVector(e){let t=e.lengthSq();if(t===0)return this.set(0,0,0);let i=e.dot(this)/t;return this.copy(e).multiplyScalar(i)}projectOnPlane(e){return Uc.copy(this).projectOnVector(e),this.sub(Uc)}reflect(e){return this.sub(Uc.copy(e).multiplyScalar(2*this.dot(e)))}angleTo(e){let t=Math.sqrt(this.lengthSq()*e.lengthSq());if(t===0)return Math.PI/2;let i=this.dot(e)/t;return Math.acos(ke(i,-1,1))}distanceTo(e){return Math.sqrt(this.distanceToSquared(e))}distanceToSquared(e){let t=this.x-e.x,i=this.y-e.y,n=this.z-e.z;return t*t+i*i+n*n}manhattanDistanceTo(e){return Math.abs(this.x-e.x)+Math.abs(this.y-e.y)+Math.abs(this.z-e.z)}setFromSpherical(e){return this.setFromSphericalCoords(e.radius,e.phi,e.theta)}setFromSphericalCoords(e,t,i){let n=Math.sin(t)*e;return this.x=n*Math.sin(i),this.y=Math.cos(t)*e,this.z=n*Math.cos(i),this}setFromCylindrical(e){return this.setFromCylindricalCoords(e.radius,e.theta,e.y)}setFromCylindricalCoords(e,t,i){return this.x=e*Math.sin(t),this.y=i,this.z=e*Math.cos(t),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this}setFromMatrixScale(e){let t=this.setFromMatrixColumn(e,0).length(),i=this.setFromMatrixColumn(e,1).length(),n=this.setFromMatrixColumn(e,2).length();return this.x=t,this.y=i,this.z=n,this}setFromMatrixColumn(e,t){return this.fromArray(e.elements,4*t)}setFromMatrix3Column(e,t){return this.fromArray(e.elements,3*t)}setFromEuler(e){return this.x=e._x,this.y=e._y,this.z=e._z,this}setFromColor(e){return this.x=e.r,this.y=e.g,this.z=e.b,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){let e=Math.random()*Math.PI*2,t=2*Math.random()-1,i=Math.sqrt(1-t*t);return this.x=i*Math.cos(e),this.y=t,this.z=i*Math.sin(e),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}};wu.prototype.isVector3=!0;var b=wu,Uc=new b,Zd=new ut,Au=class Au{constructor(e,t,i,n,s,a,o,l,c){this.elements=[1,0,0,0,1,0,0,0,1],e!==void 0&&this.set(e,t,i,n,s,a,o,l,c)}set(e,t,i,n,s,a,o,l,c){let h=this.elements;return h[0]=e,h[1]=n,h[2]=o,h[3]=t,h[4]=s,h[5]=l,h[6]=i,h[7]=a,h[8]=c,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],this}extractBasis(e,t,i){return e.setFromMatrix3Column(this,0),t.setFromMatrix3Column(this,1),i.setFromMatrix3Column(this,2),this}setFromMatrix4(e){let t=e.elements;return this.set(t[0],t[4],t[8],t[1],t[5],t[9],t[2],t[6],t[10]),this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,n=t.elements,s=this.elements,a=i[0],o=i[3],l=i[6],c=i[1],h=i[4],u=i[7],p=i[2],d=i[5],m=i[8],f=n[0],x=n[3],g=n[6],v=n[1],_=n[4],S=n[7],T=n[2],y=n[5],E=n[8];return s[0]=a*f+o*v+l*T,s[3]=a*x+o*_+l*y,s[6]=a*g+o*S+l*E,s[1]=c*f+h*v+u*T,s[4]=c*x+h*_+u*y,s[7]=c*g+h*S+u*E,s[2]=p*f+d*v+m*T,s[5]=p*x+d*_+m*y,s[8]=p*g+d*S+m*E,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[3]*=e,t[6]*=e,t[1]*=e,t[4]*=e,t[7]*=e,t[2]*=e,t[5]*=e,t[8]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[1],n=e[2],s=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8];return t*a*h-t*o*c-i*s*h+i*o*l+n*s*c-n*a*l}invert(){let e=this.elements,t=e[0],i=e[1],n=e[2],s=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],u=h*a-o*c,p=o*l-h*s,d=c*s-a*l,m=t*u+i*p+n*d;if(m===0)return this.set(0,0,0,0,0,0,0,0,0);let f=1/m;return e[0]=u*f,e[1]=(n*c-h*i)*f,e[2]=(o*i-n*a)*f,e[3]=p*f,e[4]=(h*t-n*l)*f,e[5]=(n*s-o*t)*f,e[6]=d*f,e[7]=(i*l-c*t)*f,e[8]=(a*t-i*s)*f,this}transpose(){let e,t=this.elements;return e=t[1],t[1]=t[3],t[3]=e,e=t[2],t[2]=t[6],t[6]=e,e=t[5],t[5]=t[7],t[7]=e,this}getNormalMatrix(e){return this.setFromMatrix4(e).invert().transpose()}transposeIntoArray(e){let t=this.elements;return e[0]=t[0],e[1]=t[3],e[2]=t[6],e[3]=t[1],e[4]=t[4],e[5]=t[7],e[6]=t[2],e[7]=t[5],e[8]=t[8],this}setUvTransform(e,t,i,n,s,a,o){let l=Math.cos(s),c=Math.sin(s);return this.set(i*l,i*c,-i*(l*a+c*o)+a+e,-n*c,n*l,-n*(-c*a+l*o)+o+t,0,0,1),this}scale(e,t){return er("Matrix3: .scale() is deprecated. Use .makeScale() instead."),this.premultiply(Nc.makeScale(e,t)),this}rotate(e){return er("Matrix3: .rotate() is deprecated. Use .makeRotation() instead."),this.premultiply(Nc.makeRotation(-e)),this}translate(e,t){return er("Matrix3: .translate() is deprecated. Use .makeTranslation() instead."),this.premultiply(Nc.makeTranslation(e,t)),this}makeTranslation(e,t){return e.isVector2?this.set(1,0,e.x,0,1,e.y,0,0,1):this.set(1,0,e,0,1,t,0,0,1),this}makeRotation(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,i,t,0,0,0,1),this}makeScale(e,t){return this.set(e,0,0,0,t,0,0,0,1),this}equals(e){let t=this.elements,i=e.elements;for(let n=0;n<9;n++)if(t[n]!==i[n])return!1;return!0}fromArray(e,t=0){for(let i=0;i<9;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e}clone(){return new this.constructor().fromArray(this.elements)}};Au.prototype.isMatrix3=!0;var Ue=Au,Nc=new Ue,Kd=new Ue().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Jd=new Ue().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function vg(){let r={enabled:!0,workingColorSpace:Is,spaces:{},convert:function(n,s,a){return this.enabled!==!1&&s!==a&&s&&a&&(this.spaces[s].transfer===Qe&&(n.r=mn(n.r),n.g=mn(n.g),n.b=mn(n.b)),this.spaces[s].primaries!==this.spaces[a].primaries&&(n.applyMatrix3(this.spaces[s].toXYZ),n.applyMatrix3(this.spaces[a].fromXYZ)),this.spaces[a].transfer===Qe&&(n.r=Wr(n.r),n.g=Wr(n.g),n.b=Wr(n.b))),n},workingToColorSpace:function(n,s){return this.convert(n,this.workingColorSpace,s)},colorSpaceToWorking:function(n,s){return this.convert(n,s,this.workingColorSpace)},getPrimaries:function(n){return this.spaces[n].primaries},getTransfer:function(n){return n===""?Ls:this.spaces[n].transfer},getToneMappingMode:function(n){return this.spaces[n].outputColorSpaceConfig.toneMappingMode||"standard"},getLuminanceCoefficients:function(n,s=this.workingColorSpace){return n.fromArray(this.spaces[s].luminanceCoefficients)},define:function(n){Object.assign(this.spaces,n)},_getMatrix:function(n,s,a){return n.copy(this.spaces[s].toXYZ).multiply(this.spaces[a].fromXYZ)},_getDrawingBufferColorSpace:function(n){return this.spaces[n].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(n=this.workingColorSpace){return this.spaces[n].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(n,s){return er("ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),r.workingToColorSpace(n,s)},toWorkingColorSpace:function(n,s){return er("ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),r.colorSpaceToWorking(n,s)}},e=[.64,.33,.3,.6,.15,.06],t=[.2126,.7152,.0722],i=[.3127,.329];return r.define({[Is]:{primaries:e,whitePoint:i,transfer:Ls,toXYZ:Kd,fromXYZ:Jd,luminanceCoefficients:t,workingColorSpaceConfig:{unpackColorSpace:li},outputColorSpaceConfig:{drawingBufferColorSpace:li}},[li]:{primaries:e,whitePoint:i,transfer:Qe,toXYZ:Kd,fromXYZ:Jd,luminanceCoefficients:t,outputColorSpaceConfig:{drawingBufferColorSpace:li}}}),r}var We=vg();function mn(r){return r<.04045?.0773993808*r:Math.pow(.9478672986*r+.0521327014,2.4)}function Wr(r){return r<.0031308?12.92*r:1.055*Math.pow(r,.41666)-.055}var Lr,po=class{static getDataURL(e,t="image/png"){if(/^data:/i.test(e.src)||typeof HTMLCanvasElement>"u")return e.src;let i;if(e instanceof HTMLCanvasElement)i=e;else{Lr===void 0&&(Lr=Ds("canvas")),Lr.width=e.width,Lr.height=e.height;let n=Lr.getContext("2d");e instanceof ImageData?n.putImageData(e,0,0):n.drawImage(e,0,0,e.width,e.height),i=Lr}return i.toDataURL(t)}static sRGBToLinear(e){if(typeof HTMLImageElement<"u"&&e instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&e instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&e instanceof ImageBitmap){let t=Ds("canvas");t.width=e.width,t.height=e.height;let i=t.getContext("2d");i.drawImage(e,0,0,e.width,e.height);let n=i.getImageData(0,0,e.width,e.height),s=n.data;for(let a=0;a<s.length;a++)s[a]=255*mn(s[a]/255);return i.putImageData(n,0,0),t}if(e.data){let t=e.data.slice(0);for(let i=0;i<t.length;i++)t instanceof Uint8Array||t instanceof Uint8ClampedArray?t[i]=Math.floor(255*mn(t[i]/255)):t[i]=mn(t[i]);return{data:t,width:e.width,height:e.height}}return Ae("ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),e}},xg=0,Yr=class{constructor(e=null){this.isSource=!0,Object.defineProperty(this,"id",{value:xg++}),this.uuid=fn(),this.data=e,this.dataReady=!0,this.version=0}getSize(e){let t=this.data;return typeof HTMLVideoElement<"u"&&t instanceof HTMLVideoElement?e.set(t.videoWidth,t.videoHeight,0):typeof VideoFrame<"u"&&t instanceof VideoFrame?e.set(t.displayWidth,t.displayHeight,0):t!==null?e.set(t.width,t.height,t.depth||0):e.set(0,0,0),e}set needsUpdate(e){e===!0&&this.version++}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.images[this.uuid]!==void 0)return e.images[this.uuid];let i={uuid:this.uuid,url:""},n=this.data;if(n!==null){let s;if(Array.isArray(n)){s=[];for(let a=0,o=n.length;a<o;a++)n[a].isDataTexture?s.push(Fc(n[a].image)):s.push(Fc(n[a]))}else s=Fc(n);i.url=s}return t||(e.images[this.uuid]=i),i}};function Fc(r){return typeof HTMLImageElement<"u"&&r instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&r instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&r instanceof ImageBitmap?po.getDataURL(r):r.data?{data:Array.from(r.data),width:r.width,height:r.height,type:r.data.constructor.name}:(Ae("Texture: Unable to serialize Texture."),{})}var _g=0,Oc=new b,zt=class r extends Zi{constructor(e=r.DEFAULT_IMAGE,t=r.DEFAULT_MAPPING,i=1001,n=1001,s=1006,a=1008,o=1023,l=1009,c=r.DEFAULT_ANISOTROPY,h=""){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:_g++}),this.uuid=fn(),this.name="",this.source=new Yr(e),this.mipmaps=[],this.mapping=t,this.channel=0,this.wrapS=i,this.wrapT=n,this.magFilter=s,this.minFilter=a,this.anisotropy=c,this.format=o,this.internalFormat=null,this.type=l,this.offset=new ne(0,0),this.repeat=new ne(1,1),this.center=new ne(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new Ue,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=h,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(e&&e.depth&&e.depth>1),this.pmremVersion=0,this.normalized=!1}get width(){return this.source.getSize(Oc).x}get height(){return this.source.getSize(Oc).y}get depth(){return this.source.getSize(Oc).z}get image(){return this.source.data}set image(e){this.source.data=e}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(e){return this.name=e.name,this.source=e.source,this.mipmaps=e.mipmaps.slice(0),this.mapping=e.mapping,this.channel=e.channel,this.wrapS=e.wrapS,this.wrapT=e.wrapT,this.magFilter=e.magFilter,this.minFilter=e.minFilter,this.anisotropy=e.anisotropy,this.format=e.format,this.internalFormat=e.internalFormat,this.type=e.type,this.normalized=e.normalized,this.offset.copy(e.offset),this.repeat.copy(e.repeat),this.center.copy(e.center),this.rotation=e.rotation,this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrix.copy(e.matrix),this.generateMipmaps=e.generateMipmaps,this.premultiplyAlpha=e.premultiplyAlpha,this.flipY=e.flipY,this.unpackAlignment=e.unpackAlignment,this.colorSpace=e.colorSpace,this.renderTarget=e.renderTarget,this.isRenderTargetTexture=e.isRenderTargetTexture,this.isArrayTexture=e.isArrayTexture,this.userData=JSON.parse(JSON.stringify(e.userData)),this.needsUpdate=!0,this}setValues(e){for(let t in e){let i=e[t];if(i===void 0){Ae(`Texture.setValues(): parameter '${t}' has value of undefined.`);continue}let n=this[t];n!==void 0?n&&i&&n.isVector2&&i.isVector2||n&&i&&n.isVector3&&i.isVector3||n&&i&&n.isMatrix3&&i.isMatrix3?n.copy(i):this[t]=i:Ae(`Texture.setValues(): property '${t}' does not exist.`)}}toJSON(e){let t=e===void 0||typeof e=="string";if(!t&&e.textures[this.uuid]!==void 0)return e.textures[this.uuid];let i={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(e).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,normalized:this.normalized,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(i.userData=this.userData),t||(e.textures[this.uuid]=i),i}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(e){if(this.mapping!==Nh)return e;if(e.applyMatrix3(this.matrix),e.x<0||e.x>1)switch(this.wrapS){case Xr:e.x=e.x-Math.floor(e.x);break;case Un:e.x=e.x<0?0:1;break;case Nn:Math.abs(Math.floor(e.x)%2)===1?e.x=Math.ceil(e.x)-e.x:e.x=e.x-Math.floor(e.x)}if(e.y<0||e.y>1)switch(this.wrapT){case Xr:e.y=e.y-Math.floor(e.y);break;case Un:e.y=e.y<0?0:1;break;case Nn:Math.abs(Math.floor(e.y)%2)===1?e.y=Math.ceil(e.y)-e.y:e.y=e.y-Math.floor(e.y)}return this.flipY&&(e.y=1-e.y),e}set needsUpdate(e){e===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(e){e===!0&&this.pmremVersion++}};zt.DEFAULT_IMAGE=null,zt.DEFAULT_MAPPING=Nh,zt.DEFAULT_ANISOTROPY=1;var Eu=class Eu{constructor(e=0,t=0,i=0,n=1){this.x=e,this.y=t,this.z=i,this.w=n}get width(){return this.z}set width(e){this.z=e}get height(){return this.w}set height(e){this.w=e}set(e,t,i,n){return this.x=e,this.y=t,this.z=i,this.w=n,this}setScalar(e){return this.x=e,this.y=e,this.z=e,this.w=e,this}setX(e){return this.x=e,this}setY(e){return this.y=e,this}setZ(e){return this.z=e,this}setW(e){return this.w=e,this}setComponent(e,t){switch(e){case 0:this.x=t;break;case 1:this.y=t;break;case 2:this.z=t;break;case 3:this.w=t;break;default:throw new Error("THREE.Vector4: index is out of range: "+e)}return this}getComponent(e){switch(e){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("THREE.Vector4: index is out of range: "+e)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(e){return this.x=e.x,this.y=e.y,this.z=e.z,this.w=e.w!==void 0?e.w:1,this}add(e){return this.x+=e.x,this.y+=e.y,this.z+=e.z,this.w+=e.w,this}addScalar(e){return this.x+=e,this.y+=e,this.z+=e,this.w+=e,this}addVectors(e,t){return this.x=e.x+t.x,this.y=e.y+t.y,this.z=e.z+t.z,this.w=e.w+t.w,this}addScaledVector(e,t){return this.x+=e.x*t,this.y+=e.y*t,this.z+=e.z*t,this.w+=e.w*t,this}sub(e){return this.x-=e.x,this.y-=e.y,this.z-=e.z,this.w-=e.w,this}subScalar(e){return this.x-=e,this.y-=e,this.z-=e,this.w-=e,this}subVectors(e,t){return this.x=e.x-t.x,this.y=e.y-t.y,this.z=e.z-t.z,this.w=e.w-t.w,this}multiply(e){return this.x*=e.x,this.y*=e.y,this.z*=e.z,this.w*=e.w,this}multiplyScalar(e){return this.x*=e,this.y*=e,this.z*=e,this.w*=e,this}applyMatrix4(e){let t=this.x,i=this.y,n=this.z,s=this.w,a=e.elements;return this.x=a[0]*t+a[4]*i+a[8]*n+a[12]*s,this.y=a[1]*t+a[5]*i+a[9]*n+a[13]*s,this.z=a[2]*t+a[6]*i+a[10]*n+a[14]*s,this.w=a[3]*t+a[7]*i+a[11]*n+a[15]*s,this}divide(e){return this.x/=e.x,this.y/=e.y,this.z/=e.z,this.w/=e.w,this}divideScalar(e){return this.multiplyScalar(1/e)}setAxisAngleFromQuaternion(e){this.w=2*Math.acos(e.w);let t=Math.sqrt(1-e.w*e.w);return t<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=e.x/t,this.y=e.y/t,this.z=e.z/t),this}setAxisAngleFromRotationMatrix(e){let t,i,n,s,l=e.elements,c=l[0],h=l[4],u=l[8],p=l[1],d=l[5],m=l[9],f=l[2],x=l[6],g=l[10];if(Math.abs(h-p)<.01&&Math.abs(u-f)<.01&&Math.abs(m-x)<.01){if(Math.abs(h+p)<.1&&Math.abs(u+f)<.1&&Math.abs(m+x)<.1&&Math.abs(c+d+g-3)<.1)return this.set(1,0,0,0),this;t=Math.PI;let _=(c+1)/2,S=(d+1)/2,T=(g+1)/2,y=(h+p)/4,E=(u+f)/4,D=(m+x)/4;return _>S&&_>T?_<.01?(i=0,n=.707106781,s=.707106781):(i=Math.sqrt(_),n=y/i,s=E/i):S>T?S<.01?(i=.707106781,n=0,s=.707106781):(n=Math.sqrt(S),i=y/n,s=D/n):T<.01?(i=.707106781,n=.707106781,s=0):(s=Math.sqrt(T),i=E/s,n=D/s),this.set(i,n,s,t),this}let v=Math.sqrt((x-m)*(x-m)+(u-f)*(u-f)+(p-h)*(p-h));return Math.abs(v)<.001&&(v=1),this.x=(x-m)/v,this.y=(u-f)/v,this.z=(p-h)/v,this.w=Math.acos((c+d+g-1)/2),this}setFromMatrixPosition(e){let t=e.elements;return this.x=t[12],this.y=t[13],this.z=t[14],this.w=t[15],this}min(e){return this.x=Math.min(this.x,e.x),this.y=Math.min(this.y,e.y),this.z=Math.min(this.z,e.z),this.w=Math.min(this.w,e.w),this}max(e){return this.x=Math.max(this.x,e.x),this.y=Math.max(this.y,e.y),this.z=Math.max(this.z,e.z),this.w=Math.max(this.w,e.w),this}clamp(e,t){return this.x=ke(this.x,e.x,t.x),this.y=ke(this.y,e.y,t.y),this.z=ke(this.z,e.z,t.z),this.w=ke(this.w,e.w,t.w),this}clampScalar(e,t){return this.x=ke(this.x,e,t),this.y=ke(this.y,e,t),this.z=ke(this.z,e,t),this.w=ke(this.w,e,t),this}clampLength(e,t){let i=this.length();return this.divideScalar(i||1).multiplyScalar(ke(i,e,t))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(e){return this.x*e.x+this.y*e.y+this.z*e.z+this.w*e.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(e){return this.normalize().multiplyScalar(e)}lerp(e,t){return this.x+=(e.x-this.x)*t,this.y+=(e.y-this.y)*t,this.z+=(e.z-this.z)*t,this.w+=(e.w-this.w)*t,this}lerpVectors(e,t,i){return this.x=e.x+(t.x-e.x)*i,this.y=e.y+(t.y-e.y)*i,this.z=e.z+(t.z-e.z)*i,this.w=e.w+(t.w-e.w)*i,this}equals(e){return e.x===this.x&&e.y===this.y&&e.z===this.z&&e.w===this.w}fromArray(e,t=0){return this.x=e[t],this.y=e[t+1],this.z=e[t+2],this.w=e[t+3],this}toArray(e=[],t=0){return e[t]=this.x,e[t+1]=this.y,e[t+2]=this.z,e[t+3]=this.w,e}fromBufferAttribute(e,t){return this.x=e.getX(t),this.y=e.getY(t),this.z=e.getZ(t),this.w=e.getW(t),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}};Eu.prototype.isVector4=!0;var nt=Eu,fo=class extends Zi{constructor(e=1,t=1,i={}){super(),i=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:Nt,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1,useArrayDepthTexture:!1},i),this.isRenderTarget=!0,this.width=e,this.height=t,this.depth=i.depth,this.scissor=new nt(0,0,e,t),this.scissorTest=!1,this.viewport=new nt(0,0,e,t),this.textures=[];let n={width:e,height:t,depth:i.depth},s=new zt(n),a=i.count;for(let o=0;o<a;o++)this.textures[o]=s.clone(),this.textures[o].isRenderTargetTexture=!0,this.textures[o].renderTarget=this;this._setTextureOptions(i),this.depthBuffer=i.depthBuffer,this.stencilBuffer=i.stencilBuffer,this.resolveDepthBuffer=i.resolveDepthBuffer,this.resolveStencilBuffer=i.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=i.depthTexture,this.samples=i.samples,this.multiview=i.multiview,this.useArrayDepthTexture=i.useArrayDepthTexture}_setTextureOptions(e={}){let t={minFilter:Nt,generateMipmaps:!1,flipY:!1,internalFormat:null};e.mapping!==void 0&&(t.mapping=e.mapping),e.wrapS!==void 0&&(t.wrapS=e.wrapS),e.wrapT!==void 0&&(t.wrapT=e.wrapT),e.wrapR!==void 0&&(t.wrapR=e.wrapR),e.magFilter!==void 0&&(t.magFilter=e.magFilter),e.minFilter!==void 0&&(t.minFilter=e.minFilter),e.format!==void 0&&(t.format=e.format),e.type!==void 0&&(t.type=e.type),e.anisotropy!==void 0&&(t.anisotropy=e.anisotropy),e.colorSpace!==void 0&&(t.colorSpace=e.colorSpace),e.flipY!==void 0&&(t.flipY=e.flipY),e.generateMipmaps!==void 0&&(t.generateMipmaps=e.generateMipmaps),e.internalFormat!==void 0&&(t.internalFormat=e.internalFormat);for(let i=0;i<this.textures.length;i++)this.textures[i].setValues(t)}get texture(){return this.textures[0]}set texture(e){this.textures[0]=e}set depthTexture(e){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),e!==null&&(e.renderTarget=this),this._depthTexture=e}get depthTexture(){return this._depthTexture}setSize(e,t,i=1){if(this.width!==e||this.height!==t||this.depth!==i){this.width=e,this.height=t,this.depth=i;for(let n=0,s=this.textures.length;n<s;n++)this.textures[n].image.width=e,this.textures[n].image.height=t,this.textures[n].image.depth=i,this.textures[n].isData3DTexture!==!0&&(this.textures[n].isArrayTexture=this.textures[n].image.depth>1);this.dispose()}this.viewport.set(0,0,e,t),this.scissor.set(0,0,e,t)}clone(){return new this.constructor().copy(this)}copy(e){this.width=e.width,this.height=e.height,this.depth=e.depth,this.scissor.copy(e.scissor),this.scissorTest=e.scissorTest,this.viewport.copy(e.viewport),this.textures.length=0;for(let t=0,i=e.textures.length;t<i;t++){this.textures[t]=e.textures[t].clone(),this.textures[t].isRenderTargetTexture=!0,this.textures[t].renderTarget=this;let n=Object.assign({},e.textures[t].image);this.textures[t].source=new Yr(n)}return this.depthBuffer=e.depthBuffer,this.stencilBuffer=e.stencilBuffer,this.resolveDepthBuffer=e.resolveDepthBuffer,this.resolveStencilBuffer=e.resolveStencilBuffer,e.depthTexture!==null&&(this.depthTexture=e.depthTexture.clone()),this.samples=e.samples,this.multiview=e.multiview,this.useArrayDepthTexture=e.useArrayDepthTexture,this}dispose(){this.dispatchEvent({type:"dispose"})}},hi=class extends fo{constructor(e=1,t=1,i={}){super(e,t,i),this.isWebGLRenderTarget=!0}},Ns=class extends zt{constructor(e=null,t=1,i=1,n=1){super(null),this.isDataArrayTexture=!0,this.image={data:e,width:t,height:i,depth:n},this.magFilter=_i,this.minFilter=_i,this.wrapR=Un,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(e){this.layerUpdates.add(e)}clearLayerUpdates(){this.layerUpdates.clear()}};var mo=class extends zt{constructor(e=null,t=1,i=1,n=1){super(null),this.isData3DTexture=!0,this.image={data:e,width:t,height:i,depth:n},this.magFilter=_i,this.minFilter=_i,this.wrapR=Un,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}};var nl=class nl{constructor(e,t,i,n,s,a,o,l,c,h,u,p,d,m,f,x){this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],e!==void 0&&this.set(e,t,i,n,s,a,o,l,c,h,u,p,d,m,f,x)}set(e,t,i,n,s,a,o,l,c,h,u,p,d,m,f,x){let g=this.elements;return g[0]=e,g[4]=t,g[8]=i,g[12]=n,g[1]=s,g[5]=a,g[9]=o,g[13]=l,g[2]=c,g[6]=h,g[10]=u,g[14]=p,g[3]=d,g[7]=m,g[11]=f,g[15]=x,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new nl().fromArray(this.elements)}copy(e){let t=this.elements,i=e.elements;return t[0]=i[0],t[1]=i[1],t[2]=i[2],t[3]=i[3],t[4]=i[4],t[5]=i[5],t[6]=i[6],t[7]=i[7],t[8]=i[8],t[9]=i[9],t[10]=i[10],t[11]=i[11],t[12]=i[12],t[13]=i[13],t[14]=i[14],t[15]=i[15],this}copyPosition(e){let t=this.elements,i=e.elements;return t[12]=i[12],t[13]=i[13],t[14]=i[14],this}setFromMatrix3(e){let t=e.elements;return this.set(t[0],t[3],t[6],0,t[1],t[4],t[7],0,t[2],t[5],t[8],0,0,0,0,1),this}extractBasis(e,t,i){return this.determinantAffine()===0?(e.set(1,0,0),t.set(0,1,0),i.set(0,0,1),this):(e.setFromMatrixColumn(this,0),t.setFromMatrixColumn(this,1),i.setFromMatrixColumn(this,2),this)}makeBasis(e,t,i){return this.set(e.x,t.x,i.x,0,e.y,t.y,i.y,0,e.z,t.z,i.z,0,0,0,0,1),this}extractRotation(e){if(e.determinantAffine()===0)return this.identity();let t=this.elements,i=e.elements,n=1/Dr.setFromMatrixColumn(e,0).length(),s=1/Dr.setFromMatrixColumn(e,1).length(),a=1/Dr.setFromMatrixColumn(e,2).length();return t[0]=i[0]*n,t[1]=i[1]*n,t[2]=i[2]*n,t[3]=0,t[4]=i[4]*s,t[5]=i[5]*s,t[6]=i[6]*s,t[7]=0,t[8]=i[8]*a,t[9]=i[9]*a,t[10]=i[10]*a,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromEuler(e){let t=this.elements,i=e.x,n=e.y,s=e.z,a=Math.cos(i),o=Math.sin(i),l=Math.cos(n),c=Math.sin(n),h=Math.cos(s),u=Math.sin(s);if(e.order==="XYZ"){let p=a*h,d=a*u,m=o*h,f=o*u;t[0]=l*h,t[4]=-l*u,t[8]=c,t[1]=d+m*c,t[5]=p-f*c,t[9]=-o*l,t[2]=f-p*c,t[6]=m+d*c,t[10]=a*l}else if(e.order==="YXZ"){let p=l*h,d=l*u,m=c*h,f=c*u;t[0]=p+f*o,t[4]=m*o-d,t[8]=a*c,t[1]=a*u,t[5]=a*h,t[9]=-o,t[2]=d*o-m,t[6]=f+p*o,t[10]=a*l}else if(e.order==="ZXY"){let p=l*h,d=l*u,m=c*h,f=c*u;t[0]=p-f*o,t[4]=-a*u,t[8]=m+d*o,t[1]=d+m*o,t[5]=a*h,t[9]=f-p*o,t[2]=-a*c,t[6]=o,t[10]=a*l}else if(e.order==="ZYX"){let p=a*h,d=a*u,m=o*h,f=o*u;t[0]=l*h,t[4]=m*c-d,t[8]=p*c+f,t[1]=l*u,t[5]=f*c+p,t[9]=d*c-m,t[2]=-c,t[6]=o*l,t[10]=a*l}else if(e.order==="YZX"){let p=a*l,d=a*c,m=o*l,f=o*c;t[0]=l*h,t[4]=f-p*u,t[8]=m*u+d,t[1]=u,t[5]=a*h,t[9]=-o*h,t[2]=-c*h,t[6]=d*u+m,t[10]=p-f*u}else if(e.order==="XZY"){let p=a*l,d=a*c,m=o*l,f=o*c;t[0]=l*h,t[4]=-u,t[8]=c*h,t[1]=p*u+f,t[5]=a*h,t[9]=d*u-m,t[2]=m*u-d,t[6]=o*h,t[10]=f*u+p}return t[3]=0,t[7]=0,t[11]=0,t[12]=0,t[13]=0,t[14]=0,t[15]=1,this}makeRotationFromQuaternion(e){return this.compose(yg,e,Mg)}lookAt(e,t,i){let n=this.elements;return ai.subVectors(e,t),ai.lengthSq()===0&&(ai.z=1),ai.normalize(),An.crossVectors(i,ai),An.lengthSq()===0&&(Math.abs(i.z)===1?ai.x+=1e-4:ai.z+=1e-4,ai.normalize(),An.crossVectors(i,ai)),An.normalize(),Na.crossVectors(ai,An),n[0]=An.x,n[4]=Na.x,n[8]=ai.x,n[1]=An.y,n[5]=Na.y,n[9]=ai.y,n[2]=An.z,n[6]=Na.z,n[10]=ai.z,this}multiply(e){return this.multiplyMatrices(this,e)}premultiply(e){return this.multiplyMatrices(e,this)}multiplyMatrices(e,t){let i=e.elements,n=t.elements,s=this.elements,a=i[0],o=i[4],l=i[8],c=i[12],h=i[1],u=i[5],p=i[9],d=i[13],m=i[2],f=i[6],x=i[10],g=i[14],v=i[3],_=i[7],S=i[11],T=i[15],y=n[0],E=n[4],D=n[8],L=n[12],I=n[1],B=n[5],O=n[9],j=n[13],H=n[2],z=n[6],W=n[10],X=n[14],$=n[3],he=n[7],we=n[11],ge=n[15];return s[0]=a*y+o*I+l*H+c*$,s[4]=a*E+o*B+l*z+c*he,s[8]=a*D+o*O+l*W+c*we,s[12]=a*L+o*j+l*X+c*ge,s[1]=h*y+u*I+p*H+d*$,s[5]=h*E+u*B+p*z+d*he,s[9]=h*D+u*O+p*W+d*we,s[13]=h*L+u*j+p*X+d*ge,s[2]=m*y+f*I+x*H+g*$,s[6]=m*E+f*B+x*z+g*he,s[10]=m*D+f*O+x*W+g*we,s[14]=m*L+f*j+x*X+g*ge,s[3]=v*y+_*I+S*H+T*$,s[7]=v*E+_*B+S*z+T*he,s[11]=v*D+_*O+S*W+T*we,s[15]=v*L+_*j+S*X+T*ge,this}multiplyScalar(e){let t=this.elements;return t[0]*=e,t[4]*=e,t[8]*=e,t[12]*=e,t[1]*=e,t[5]*=e,t[9]*=e,t[13]*=e,t[2]*=e,t[6]*=e,t[10]*=e,t[14]*=e,t[3]*=e,t[7]*=e,t[11]*=e,t[15]*=e,this}determinant(){let e=this.elements,t=e[0],i=e[4],n=e[8],s=e[12],a=e[1],o=e[5],l=e[9],c=e[13],h=e[2],u=e[6],p=e[10],d=e[14],m=e[3],f=e[7],x=e[11],g=e[15],v=l*d-c*p,_=o*d-c*u,S=o*p-l*u,T=a*d-c*h,y=a*p-l*h,E=a*u-o*h;return t*(f*v-x*_+g*S)-i*(m*v-x*T+g*y)+n*(m*_-f*T+g*E)-s*(m*S-f*y+x*E)}determinantAffine(){let e=this.elements,t=e[0],i=e[4],n=e[8],s=e[1],a=e[5],o=e[9],l=e[2],c=e[6],h=e[10];return t*(a*h-o*c)-i*(s*h-o*l)+n*(s*c-a*l)}transpose(){let e=this.elements,t;return t=e[1],e[1]=e[4],e[4]=t,t=e[2],e[2]=e[8],e[8]=t,t=e[6],e[6]=e[9],e[9]=t,t=e[3],e[3]=e[12],e[12]=t,t=e[7],e[7]=e[13],e[13]=t,t=e[11],e[11]=e[14],e[14]=t,this}setPosition(e,t,i){let n=this.elements;return e.isVector3?(n[12]=e.x,n[13]=e.y,n[14]=e.z):(n[12]=e,n[13]=t,n[14]=i),this}invert(){let e=this.elements,t=e[0],i=e[1],n=e[2],s=e[3],a=e[4],o=e[5],l=e[6],c=e[7],h=e[8],u=e[9],p=e[10],d=e[11],m=e[12],f=e[13],x=e[14],g=e[15],v=t*o-i*a,_=t*l-n*a,S=t*c-s*a,T=i*l-n*o,y=i*c-s*o,E=n*c-s*l,D=h*f-u*m,L=h*x-p*m,I=h*g-d*m,B=u*x-p*f,O=u*g-d*f,j=p*g-d*x,H=v*j-_*O+S*B+T*I-y*L+E*D;if(H===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);let z=1/H;return e[0]=(o*j-l*O+c*B)*z,e[1]=(n*O-i*j-s*B)*z,e[2]=(f*E-x*y+g*T)*z,e[3]=(p*y-u*E-d*T)*z,e[4]=(l*I-a*j-c*L)*z,e[5]=(t*j-n*I+s*L)*z,e[6]=(x*S-m*E-g*_)*z,e[7]=(h*E-p*S+d*_)*z,e[8]=(a*O-o*I+c*D)*z,e[9]=(i*I-t*O-s*D)*z,e[10]=(m*y-f*S+g*v)*z,e[11]=(u*S-h*y-d*v)*z,e[12]=(o*L-a*B-l*D)*z,e[13]=(t*B-i*L+n*D)*z,e[14]=(f*_-m*T-x*v)*z,e[15]=(h*T-u*_+p*v)*z,this}scale(e){let t=this.elements,i=e.x,n=e.y,s=e.z;return t[0]*=i,t[4]*=n,t[8]*=s,t[1]*=i,t[5]*=n,t[9]*=s,t[2]*=i,t[6]*=n,t[10]*=s,t[3]*=i,t[7]*=n,t[11]*=s,this}getMaxScaleOnAxis(){let e=this.elements,t=e[0]*e[0]+e[1]*e[1]+e[2]*e[2],i=e[4]*e[4]+e[5]*e[5]+e[6]*e[6],n=e[8]*e[8]+e[9]*e[9]+e[10]*e[10];return Math.sqrt(Math.max(t,i,n))}makeTranslation(e,t,i){return e.isVector3?this.set(1,0,0,e.x,0,1,0,e.y,0,0,1,e.z,0,0,0,1):this.set(1,0,0,e,0,1,0,t,0,0,1,i,0,0,0,1),this}makeRotationX(e){let t=Math.cos(e),i=Math.sin(e);return this.set(1,0,0,0,0,t,-i,0,0,i,t,0,0,0,0,1),this}makeRotationY(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,0,i,0,0,1,0,0,-i,0,t,0,0,0,0,1),this}makeRotationZ(e){let t=Math.cos(e),i=Math.sin(e);return this.set(t,-i,0,0,i,t,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(e,t){let i=Math.cos(t),n=Math.sin(t),s=1-i,a=e.x,o=e.y,l=e.z,c=s*a,h=s*o;return this.set(c*a+i,c*o-n*l,c*l+n*o,0,c*o+n*l,h*o+i,h*l-n*a,0,c*l-n*o,h*l+n*a,s*l*l+i,0,0,0,0,1),this}makeScale(e,t,i){return this.set(e,0,0,0,0,t,0,0,0,0,i,0,0,0,0,1),this}makeShear(e,t,i,n,s,a){return this.set(1,i,s,0,e,1,a,0,t,n,1,0,0,0,0,1),this}compose(e,t,i){let n=this.elements,s=t._x,a=t._y,o=t._z,l=t._w,c=s+s,h=a+a,u=o+o,p=s*c,d=s*h,m=s*u,f=a*h,x=a*u,g=o*u,v=l*c,_=l*h,S=l*u,T=i.x,y=i.y,E=i.z;return n[0]=(1-(f+g))*T,n[1]=(d+S)*T,n[2]=(m-_)*T,n[3]=0,n[4]=(d-S)*y,n[5]=(1-(p+g))*y,n[6]=(x+v)*y,n[7]=0,n[8]=(m+_)*E,n[9]=(x-v)*E,n[10]=(1-(p+f))*E,n[11]=0,n[12]=e.x,n[13]=e.y,n[14]=e.z,n[15]=1,this}decompose(e,t,i){let n=this.elements;e.x=n[12],e.y=n[13],e.z=n[14];let s=this.determinantAffine();if(s===0)return i.set(1,1,1),t.identity(),this;let a=Dr.set(n[0],n[1],n[2]).length(),o=Dr.set(n[4],n[5],n[6]).length(),l=Dr.set(n[8],n[9],n[10]).length();s<0&&(a=-a),Ri.copy(this);let c=1/a,h=1/o,u=1/l;return Ri.elements[0]*=c,Ri.elements[1]*=c,Ri.elements[2]*=c,Ri.elements[4]*=h,Ri.elements[5]*=h,Ri.elements[6]*=h,Ri.elements[8]*=u,Ri.elements[9]*=u,Ri.elements[10]*=u,t.setFromRotationMatrix(Ri),i.x=a,i.y=o,i.z=l,this}makePerspective(e,t,i,n,s,a,o=2e3,l=!1){let c=this.elements,h=2*s/(t-e),u=2*s/(i-n),p=(t+e)/(t-e),d=(i+n)/(i-n),m,f;if(l)m=s/(a-s),f=a*s/(a-s);else if(o===gn)m=-(a+s)/(a-s),f=-2*a*s/(a-s);else{if(o!==jr)throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+o);m=-a/(a-s),f=-a*s/(a-s)}return c[0]=h,c[4]=0,c[8]=p,c[12]=0,c[1]=0,c[5]=u,c[9]=d,c[13]=0,c[2]=0,c[6]=0,c[10]=m,c[14]=f,c[3]=0,c[7]=0,c[11]=-1,c[15]=0,this}makeOrthographic(e,t,i,n,s,a,o=2e3,l=!1){let c=this.elements,h=2/(t-e),u=2/(i-n),p=-(t+e)/(t-e),d=-(i+n)/(i-n),m,f;if(l)m=1/(a-s),f=a/(a-s);else if(o===gn)m=-2/(a-s),f=-(a+s)/(a-s);else{if(o!==jr)throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+o);m=-1/(a-s),f=-s/(a-s)}return c[0]=h,c[4]=0,c[8]=0,c[12]=p,c[1]=0,c[5]=u,c[9]=0,c[13]=d,c[2]=0,c[6]=0,c[10]=m,c[14]=f,c[3]=0,c[7]=0,c[11]=0,c[15]=1,this}equals(e){let t=this.elements,i=e.elements;for(let n=0;n<16;n++)if(t[n]!==i[n])return!1;return!0}fromArray(e,t=0){for(let i=0;i<16;i++)this.elements[i]=e[i+t];return this}toArray(e=[],t=0){let i=this.elements;return e[t]=i[0],e[t+1]=i[1],e[t+2]=i[2],e[t+3]=i[3],e[t+4]=i[4],e[t+5]=i[5],e[t+6]=i[6],e[t+7]=i[7],e[t+8]=i[8],e[t+9]=i[9],e[t+10]=i[10],e[t+11]=i[11],e[t+12]=i[12],e[t+13]=i[13],e[t+14]=i[14],e[t+15]=i[15],e}};nl.prototype.isMatrix4=!0;var Le=nl,Dr=new b,Ri=new Le,yg=new b(0,0,0),Mg=new b(1,1,1),An=new b,Na=new b,ai=new b,$d=new Le,Qd=new ut,Ki=class r{constructor(e=0,t=0,i=0,n=r.DEFAULT_ORDER){this.isEuler=!0,this._x=e,this._y=t,this._z=i,this._order=n}get x(){return this._x}set x(e){this._x=e,this._onChangeCallback()}get y(){return this._y}set y(e){this._y=e,this._onChangeCallback()}get z(){return this._z}set z(e){this._z=e,this._onChangeCallback()}get order(){return this._order}set order(e){this._order=e,this._onChangeCallback()}set(e,t,i,n=this._order){return this._x=e,this._y=t,this._z=i,this._order=n,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(e){return this._x=e._x,this._y=e._y,this._z=e._z,this._order=e._order,this._onChangeCallback(),this}setFromRotationMatrix(e,t=this._order,i=!0){let n=e.elements,s=n[0],a=n[4],o=n[8],l=n[1],c=n[5],h=n[9],u=n[2],p=n[6],d=n[10];switch(t){case"XYZ":this._y=Math.asin(ke(o,-1,1)),Math.abs(o)<.9999999?(this._x=Math.atan2(-h,d),this._z=Math.atan2(-a,s)):(this._x=Math.atan2(p,c),this._z=0);break;case"YXZ":this._x=Math.asin(-ke(h,-1,1)),Math.abs(h)<.9999999?(this._y=Math.atan2(o,d),this._z=Math.atan2(l,c)):(this._y=Math.atan2(-u,s),this._z=0);break;case"ZXY":this._x=Math.asin(ke(p,-1,1)),Math.abs(p)<.9999999?(this._y=Math.atan2(-u,d),this._z=Math.atan2(-a,c)):(this._y=0,this._z=Math.atan2(l,s));break;case"ZYX":this._y=Math.asin(-ke(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(p,d),this._z=Math.atan2(l,s)):(this._x=0,this._z=Math.atan2(-a,c));break;case"YZX":this._z=Math.asin(ke(l,-1,1)),Math.abs(l)<.9999999?(this._x=Math.atan2(-h,c),this._y=Math.atan2(-u,s)):(this._x=0,this._y=Math.atan2(o,d));break;case"XZY":this._z=Math.asin(-ke(a,-1,1)),Math.abs(a)<.9999999?(this._x=Math.atan2(p,c),this._y=Math.atan2(o,s)):(this._x=Math.atan2(-h,d),this._y=0);break;default:Ae("Euler: .setFromRotationMatrix() encountered an unknown order: "+t)}return this._order=t,i===!0&&this._onChangeCallback(),this}setFromQuaternion(e,t,i){return $d.makeRotationFromQuaternion(e),this.setFromRotationMatrix($d,t,i)}setFromVector3(e,t=this._order){return this.set(e.x,e.y,e.z,t)}reorder(e){return Qd.setFromEuler(this),this.setFromQuaternion(Qd,e)}equals(e){return e._x===this._x&&e._y===this._y&&e._z===this._z&&e._order===this._order}fromArray(e){return this._x=e[0],this._y=e[1],this._z=e[2],e[3]!==void 0&&(this._order=e[3]),this._onChangeCallback(),this}toArray(e=[],t=0){return e[t]=this._x,e[t+1]=this._y,e[t+2]=this._z,e[t+3]=this._order,e}_onChange(e){return this._onChangeCallback=e,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}};Ki.DEFAULT_ORDER="XYZ";var Fs=class{constructor(){this.mask=1}set(e){this.mask=1<<e>>>0}enable(e){this.mask|=1<<e}enableAll(){this.mask=-1}toggle(e){this.mask^=1<<e}disable(e){this.mask&=~(1<<e)}disableAll(){this.mask=0}test(e){return(this.mask&e.mask)!==0}isEnabled(e){return!!(this.mask&1<<e)}},Sg=0,ep=new b,Ur=new ut,on=new Le,Fa=new b,Ms=new b,bg=new b,Tg=new ut,tp=new b(1,0,0),ip=new b(0,1,0),np=new b(0,0,1),rp={type:"added"},wg={type:"removed"},Nr={type:"childadded",child:null},Bc={type:"childremoved",child:null},Ht=class r extends Zi{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:Sg++}),this.uuid=fn(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=r.DEFAULT_UP.clone();let e=new b,t=new Ki,i=new ut,n=new b(1,1,1);t._onChange(function(){i.setFromEuler(t,!1)}),i._onChange(function(){t.setFromQuaternion(i,void 0,!1)}),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:e},rotation:{configurable:!0,enumerable:!0,value:t},quaternion:{configurable:!0,enumerable:!0,value:i},scale:{configurable:!0,enumerable:!0,value:n},modelViewMatrix:{value:new Le},normalMatrix:{value:new Ue}}),this.matrix=new Le,this.matrixWorld=new Le,this.matrixAutoUpdate=r.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=r.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new Fs,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.static=!1,this.userData={},this.pivot=null}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(e){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(e),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(e){return this.quaternion.premultiply(e),this}setRotationFromAxisAngle(e,t){this.quaternion.setFromAxisAngle(e,t)}setRotationFromEuler(e){this.quaternion.setFromEuler(e,!0)}setRotationFromMatrix(e){this.quaternion.setFromRotationMatrix(e)}setRotationFromQuaternion(e){this.quaternion.copy(e)}rotateOnAxis(e,t){return Ur.setFromAxisAngle(e,t),this.quaternion.multiply(Ur),this}rotateOnWorldAxis(e,t){return Ur.setFromAxisAngle(e,t),this.quaternion.premultiply(Ur),this}rotateX(e){return this.rotateOnAxis(tp,e)}rotateY(e){return this.rotateOnAxis(ip,e)}rotateZ(e){return this.rotateOnAxis(np,e)}translateOnAxis(e,t){return ep.copy(e).applyQuaternion(this.quaternion),this.position.add(ep.multiplyScalar(t)),this}translateX(e){return this.translateOnAxis(tp,e)}translateY(e){return this.translateOnAxis(ip,e)}translateZ(e){return this.translateOnAxis(np,e)}localToWorld(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(this.matrixWorld)}worldToLocal(e){return this.updateWorldMatrix(!0,!1),e.applyMatrix4(on.copy(this.matrixWorld).invert())}lookAt(e,t,i){e.isVector3?Fa.copy(e):Fa.set(e,t,i);let n=this.parent;this.updateWorldMatrix(!0,!1),Ms.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?on.lookAt(Ms,Fa,this.up):on.lookAt(Fa,Ms,this.up),this.quaternion.setFromRotationMatrix(on),n&&(on.extractRotation(n.matrixWorld),Ur.setFromRotationMatrix(on),this.quaternion.premultiply(Ur.invert()))}add(e){if(arguments.length>1){for(let t=0;t<arguments.length;t++)this.add(arguments[t]);return this}return e===this?(Ee("Object3D.add: object can't be added as a child of itself.",e),this):(e&&e.isObject3D?(e.removeFromParent(),e.parent=this,this.children.push(e),e.dispatchEvent(rp),Nr.child=e,this.dispatchEvent(Nr),Nr.child=null):Ee("Object3D.add: object not an instance of THREE.Object3D.",e),this)}remove(e){if(arguments.length>1){for(let i=0;i<arguments.length;i++)this.remove(arguments[i]);return this}let t=this.children.indexOf(e);return t!==-1&&(e.parent=null,this.children.splice(t,1),e.dispatchEvent(wg),Bc.child=e,this.dispatchEvent(Bc),Bc.child=null),this}removeFromParent(){let e=this.parent;return e!==null&&e.remove(this),this}clear(){return this.remove(...this.children)}attach(e){return this.updateWorldMatrix(!0,!1),on.copy(this.matrixWorld).invert(),e.parent!==null&&(e.parent.updateWorldMatrix(!0,!1),on.multiply(e.parent.matrixWorld)),e.applyMatrix4(on),e.removeFromParent(),e.parent=this,this.children.push(e),e.updateWorldMatrix(!1,!0),e.dispatchEvent(rp),Nr.child=e,this.dispatchEvent(Nr),Nr.child=null,this}getObjectById(e){return this.getObjectByProperty("id",e)}getObjectByName(e){return this.getObjectByProperty("name",e)}getObjectByProperty(e,t){if(this[e]===t)return this;for(let i=0,n=this.children.length;i<n;i++){let s=this.children[i].getObjectByProperty(e,t);if(s!==void 0)return s}}getObjectsByProperty(e,t,i=[]){this[e]===t&&i.push(this);let n=this.children;for(let s=0,a=n.length;s<a;s++)n[s].getObjectsByProperty(e,t,i);return i}getWorldPosition(e){return this.updateWorldMatrix(!0,!1),e.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ms,e,bg),e}getWorldScale(e){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Ms,Tg,e),e}getWorldDirection(e){this.updateWorldMatrix(!0,!1);let t=this.matrixWorld.elements;return e.set(t[8],t[9],t[10]).normalize()}raycast(){}traverse(e){e(this);let t=this.children;for(let i=0,n=t.length;i<n;i++)t[i].traverse(e)}traverseVisible(e){if(this.visible===!1)return;e(this);let t=this.children;for(let i=0,n=t.length;i<n;i++)t[i].traverseVisible(e)}traverseAncestors(e){let t=this.parent;t!==null&&(e(t),t.traverseAncestors(e))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale);let e=this.pivot;if(e!==null){let t=e.x,i=e.y,n=e.z,s=this.matrix.elements;s[12]+=t-s[0]*t-s[4]*i-s[8]*n,s[13]+=i-s[1]*t-s[5]*i-s[9]*n,s[14]+=n-s[2]*t-s[6]*i-s[10]*n}this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(e){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||e)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,e=!0);let t=this.children;for(let i=0,n=t.length;i<n;i++)t[i].updateMatrixWorld(e)}updateWorldMatrix(e,t,i=!1){let n=this.parent;if(e===!0&&n!==null&&n.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||i)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,i=!0),t===!0){let s=this.children;for(let a=0,o=s.length;a<o;a++)s[a].updateWorldMatrix(!1,!0,i)}}toJSON(e){let t=e===void 0||typeof e=="string",i={};t&&(e={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},i.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});let n={};function s(o,l){return o[l.uuid]===void 0&&(o[l.uuid]=l.toJSON(e)),l.uuid}if(n.uuid=this.uuid,n.type=this.type,this.name!==""&&(n.name=this.name),this.castShadow===!0&&(n.castShadow=!0),this.receiveShadow===!0&&(n.receiveShadow=!0),this.visible===!1&&(n.visible=!1),this.frustumCulled===!1&&(n.frustumCulled=!1),this.renderOrder!==0&&(n.renderOrder=this.renderOrder),this.static!==!1&&(n.static=this.static),Object.keys(this.userData).length>0&&(n.userData=this.userData),n.layers=this.layers.mask,n.matrix=this.matrix.toArray(),n.up=this.up.toArray(),this.pivot!==null&&(n.pivot=this.pivot.toArray()),this.matrixAutoUpdate===!1&&(n.matrixAutoUpdate=!1),this.morphTargetDictionary!==void 0&&(n.morphTargetDictionary=Object.assign({},this.morphTargetDictionary)),this.morphTargetInfluences!==void 0&&(n.morphTargetInfluences=this.morphTargetInfluences.slice()),this.isInstancedMesh&&(n.type="InstancedMesh",n.count=this.count,n.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(n.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(n.type="BatchedMesh",n.perObjectFrustumCulled=this.perObjectFrustumCulled,n.sortObjects=this.sortObjects,n.drawRanges=this._drawRanges,n.reservedRanges=this._reservedRanges,n.geometryInfo=this._geometryInfo.map(o=>({...o,boundingBox:o.boundingBox?o.boundingBox.toJSON():void 0,boundingSphere:o.boundingSphere?o.boundingSphere.toJSON():void 0})),n.instanceInfo=this._instanceInfo.map(o=>({...o})),n.availableInstanceIds=this._availableInstanceIds.slice(),n.availableGeometryIds=this._availableGeometryIds.slice(),n.nextIndexStart=this._nextIndexStart,n.nextVertexStart=this._nextVertexStart,n.geometryCount=this._geometryCount,n.maxInstanceCount=this._maxInstanceCount,n.maxVertexCount=this._maxVertexCount,n.maxIndexCount=this._maxIndexCount,n.geometryInitialized=this._geometryInitialized,n.matricesTexture=this._matricesTexture.toJSON(e),n.indirectTexture=this._indirectTexture.toJSON(e),this._colorsTexture!==null&&(n.colorsTexture=this._colorsTexture.toJSON(e)),this.boundingSphere!==null&&(n.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(n.boundingBox=this.boundingBox.toJSON())),this.isScene)this.background&&(this.background.isColor?n.background=this.background.toJSON():this.background.isTexture&&(n.background=this.background.toJSON(e).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(n.environment=this.environment.toJSON(e).uuid);else if(this.isMesh||this.isLine||this.isPoints){n.geometry=s(e.geometries,this.geometry);let o=this.geometry.parameters;if(o!==void 0&&o.shapes!==void 0){let l=o.shapes;if(Array.isArray(l))for(let c=0,h=l.length;c<h;c++){let u=l[c];s(e.shapes,u)}else s(e.shapes,l)}}if(this.isSkinnedMesh&&(n.bindMode=this.bindMode,n.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(s(e.skeletons,this.skeleton),n.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){let o=[];for(let l=0,c=this.material.length;l<c;l++)o.push(s(e.materials,this.material[l]));n.material=o}else n.material=s(e.materials,this.material);if(this.children.length>0){n.children=[];for(let o=0;o<this.children.length;o++)n.children.push(this.children[o].toJSON(e).object)}if(this.animations.length>0){n.animations=[];for(let o=0;o<this.animations.length;o++){let l=this.animations[o];n.animations.push(s(e.animations,l))}}if(t){let o=a(e.geometries),l=a(e.materials),c=a(e.textures),h=a(e.images),u=a(e.shapes),p=a(e.skeletons),d=a(e.animations),m=a(e.nodes);o.length>0&&(i.geometries=o),l.length>0&&(i.materials=l),c.length>0&&(i.textures=c),h.length>0&&(i.images=h),u.length>0&&(i.shapes=u),p.length>0&&(i.skeletons=p),d.length>0&&(i.animations=d),m.length>0&&(i.nodes=m)}return i.object=n,i;function a(o){let l=[];for(let c in o){let h=o[c];delete h.metadata,l.push(h)}return l}}clone(e){return new this.constructor().copy(this,e)}copy(e,t=!0){if(this.name=e.name,this.up.copy(e.up),this.position.copy(e.position),this.rotation.order=e.rotation.order,this.quaternion.copy(e.quaternion),this.scale.copy(e.scale),this.pivot=e.pivot!==null?e.pivot.clone():null,this.matrix.copy(e.matrix),this.matrixWorld.copy(e.matrixWorld),this.matrixAutoUpdate=e.matrixAutoUpdate,this.matrixWorldAutoUpdate=e.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=e.matrixWorldNeedsUpdate,this.layers.mask=e.layers.mask,this.visible=e.visible,this.castShadow=e.castShadow,this.receiveShadow=e.receiveShadow,this.frustumCulled=e.frustumCulled,this.renderOrder=e.renderOrder,this.static=e.static,this.animations=e.animations.slice(),this.userData=JSON.parse(JSON.stringify(e.userData)),t===!0)for(let i=0;i<e.children.length;i++){let n=e.children[i];this.add(n.clone())}return this}};Ht.DEFAULT_UP=new b(0,1,0),Ht.DEFAULT_MATRIX_AUTO_UPDATE=!0,Ht.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;var pn=class extends Ht{constructor(){super(),this.isGroup=!0,this.type="Group"}},Ag={type:"move"},Zr=class{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new pn,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new pn,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new b,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new b),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new pn,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new b,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new b,this._grip.eventsEnabled=!1),this._grip}dispatchEvent(e){return this._targetRay!==null&&this._targetRay.dispatchEvent(e),this._grip!==null&&this._grip.dispatchEvent(e),this._hand!==null&&this._hand.dispatchEvent(e),this}connect(e){if(e&&e.hand){let t=this._hand;if(t)for(let i of e.hand.values())this._getHandJoint(t,i)}return this.dispatchEvent({type:"connected",data:e}),this}disconnect(e){return this.dispatchEvent({type:"disconnected",data:e}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(e,t,i){let n=null,s=null,a=null,o=this._targetRay,l=this._grip,c=this._hand;if(e&&t.session.visibilityState!=="visible-blurred"){if(c&&e.hand){a=!0;for(let f of e.hand.values()){let x=t.getJointPose(f,i),g=this._getHandJoint(c,f);x!==null&&(g.matrix.fromArray(x.transform.matrix),g.matrix.decompose(g.position,g.rotation,g.scale),g.matrixWorldNeedsUpdate=!0,g.jointRadius=x.radius),g.visible=x!==null}let h=c.joints["index-finger-tip"],u=c.joints["thumb-tip"],p=h.position.distanceTo(u.position),d=.02,m=.005;c.inputState.pinching&&p>d+m?(c.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:e.handedness,target:this})):!c.inputState.pinching&&p<=d-m&&(c.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:e.handedness,target:this}))}else l!==null&&e.gripSpace&&(s=t.getPose(e.gripSpace,i),s!==null&&(l.matrix.fromArray(s.transform.matrix),l.matrix.decompose(l.position,l.rotation,l.scale),l.matrixWorldNeedsUpdate=!0,s.linearVelocity?(l.hasLinearVelocity=!0,l.linearVelocity.copy(s.linearVelocity)):l.hasLinearVelocity=!1,s.angularVelocity?(l.hasAngularVelocity=!0,l.angularVelocity.copy(s.angularVelocity)):l.hasAngularVelocity=!1,l.eventsEnabled&&l.dispatchEvent({type:"gripUpdated",data:e,target:this})));o!==null&&(n=t.getPose(e.targetRaySpace,i),n===null&&s!==null&&(n=s),n!==null&&(o.matrix.fromArray(n.transform.matrix),o.matrix.decompose(o.position,o.rotation,o.scale),o.matrixWorldNeedsUpdate=!0,n.linearVelocity?(o.hasLinearVelocity=!0,o.linearVelocity.copy(n.linearVelocity)):o.hasLinearVelocity=!1,n.angularVelocity?(o.hasAngularVelocity=!0,o.angularVelocity.copy(n.angularVelocity)):o.hasAngularVelocity=!1,this.dispatchEvent(Ag)))}return o!==null&&(o.visible=n!==null),l!==null&&(l.visible=s!==null),c!==null&&(c.visible=a!==null),this}_getHandJoint(e,t){if(e.joints[t.jointName]===void 0){let i=new pn;i.matrixAutoUpdate=!1,i.visible=!1,e.joints[t.jointName]=i,e.add(i)}return e.joints[t.jointName]}},cf={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},En={h:0,s:0,l:0},Oa={h:0,s:0,l:0};function zc(r,e,t){return t<0&&(t+=1),t>1&&(t-=1),t<1/6?r+6*(e-r)*t:t<.5?e:t<2/3?r+6*(e-r)*(2/3-t):r}var Oe=class{constructor(e,t,i){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(e,t,i)}set(e,t,i){if(t===void 0&&i===void 0){let n=e;n&&n.isColor?this.copy(n):typeof n=="number"?this.setHex(n):typeof n=="string"&&this.setStyle(n)}else this.setRGB(e,t,i);return this}setScalar(e){return this.r=e,this.g=e,this.b=e,this}setHex(e,t=li){return e=Math.floor(e),this.r=(e>>16&255)/255,this.g=(e>>8&255)/255,this.b=(255&e)/255,We.colorSpaceToWorking(this,t),this}setRGB(e,t,i,n=We.workingColorSpace){return this.r=e,this.g=t,this.b=i,We.colorSpaceToWorking(this,n),this}setHSL(e,t,i,n=We.workingColorSpace){if(e=gg(e,1),t=ke(t,0,1),i=ke(i,0,1),t===0)this.r=this.g=this.b=i;else{let s=i<=.5?i*(1+t):i+t-i*t,a=2*i-s;this.r=zc(a,s,e+1/3),this.g=zc(a,s,e),this.b=zc(a,s,e-1/3)}return We.colorSpaceToWorking(this,n),this}setStyle(e,t=li){function i(s){s!==void 0&&parseFloat(s)<1&&Ae("Color: Alpha component of "+e+" will be ignored.")}let n;if(n=/^(\w+)\(([^\)]*)\)/.exec(e)){let s,a=n[1],o=n[2];switch(a){case"rgb":case"rgba":if(s=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return i(s[4]),this.setRGB(Math.min(255,parseInt(s[1],10))/255,Math.min(255,parseInt(s[2],10))/255,Math.min(255,parseInt(s[3],10))/255,t);if(s=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return i(s[4]),this.setRGB(Math.min(100,parseInt(s[1],10))/100,Math.min(100,parseInt(s[2],10))/100,Math.min(100,parseInt(s[3],10))/100,t);break;case"hsl":case"hsla":if(s=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(o))return i(s[4]),this.setHSL(parseFloat(s[1])/360,parseFloat(s[2])/100,parseFloat(s[3])/100,t);break;default:Ae("Color: Unknown color model "+e)}}else if(n=/^\#([A-Fa-f\d]+)$/.exec(e)){let s=n[1],a=s.length;if(a===3)return this.setRGB(parseInt(s.charAt(0),16)/15,parseInt(s.charAt(1),16)/15,parseInt(s.charAt(2),16)/15,t);if(a===6)return this.setHex(parseInt(s,16),t);Ae("Color: Invalid hex color "+e)}else if(e&&e.length>0)return this.setColorName(e,t);return this}setColorName(e,t=li){let i=cf[e.toLowerCase()];return i!==void 0?this.setHex(i,t):Ae("Color: Unknown color "+e),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(e){return this.r=e.r,this.g=e.g,this.b=e.b,this}copySRGBToLinear(e){return this.r=mn(e.r),this.g=mn(e.g),this.b=mn(e.b),this}copyLinearToSRGB(e){return this.r=Wr(e.r),this.g=Wr(e.g),this.b=Wr(e.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(e=li){return We.workingToColorSpace(Vt.copy(this),e),65536*Math.round(ke(255*Vt.r,0,255))+256*Math.round(ke(255*Vt.g,0,255))+Math.round(ke(255*Vt.b,0,255))}getHexString(e=li){return("000000"+this.getHex(e).toString(16)).slice(-6)}getHSL(e,t=We.workingColorSpace){We.workingToColorSpace(Vt.copy(this),t);let i=Vt.r,n=Vt.g,s=Vt.b,a=Math.max(i,n,s),o=Math.min(i,n,s),l,c,h=(o+a)/2;if(o===a)l=0,c=0;else{let u=a-o;switch(c=h<=.5?u/(a+o):u/(2-a-o),a){case i:l=(n-s)/u+(n<s?6:0);break;case n:l=(s-i)/u+2;break;case s:l=(i-n)/u+4}l/=6}return e.h=l,e.s=c,e.l=h,e}getRGB(e,t=We.workingColorSpace){return We.workingToColorSpace(Vt.copy(this),t),e.r=Vt.r,e.g=Vt.g,e.b=Vt.b,e}getStyle(e=li){We.workingToColorSpace(Vt.copy(this),e);let t=Vt.r,i=Vt.g,n=Vt.b;return e!==li?`color(${e} ${t.toFixed(3)} ${i.toFixed(3)} ${n.toFixed(3)})`:`rgb(${Math.round(255*t)},${Math.round(255*i)},${Math.round(255*n)})`}offsetHSL(e,t,i){return this.getHSL(En),this.setHSL(En.h+e,En.s+t,En.l+i)}add(e){return this.r+=e.r,this.g+=e.g,this.b+=e.b,this}addColors(e,t){return this.r=e.r+t.r,this.g=e.g+t.g,this.b=e.b+t.b,this}addScalar(e){return this.r+=e,this.g+=e,this.b+=e,this}sub(e){return this.r=Math.max(0,this.r-e.r),this.g=Math.max(0,this.g-e.g),this.b=Math.max(0,this.b-e.b),this}multiply(e){return this.r*=e.r,this.g*=e.g,this.b*=e.b,this}multiplyScalar(e){return this.r*=e,this.g*=e,this.b*=e,this}lerp(e,t){return this.r+=(e.r-this.r)*t,this.g+=(e.g-this.g)*t,this.b+=(e.b-this.b)*t,this}lerpColors(e,t,i){return this.r=e.r+(t.r-e.r)*i,this.g=e.g+(t.g-e.g)*i,this.b=e.b+(t.b-e.b)*i,this}lerpHSL(e,t){this.getHSL(En),e.getHSL(Oa);let i=Dc(En.h,Oa.h,t),n=Dc(En.s,Oa.s,t),s=Dc(En.l,Oa.l,t);return this.setHSL(i,n,s),this}setFromVector3(e){return this.r=e.x,this.g=e.y,this.b=e.z,this}applyMatrix3(e){let t=this.r,i=this.g,n=this.b,s=e.elements;return this.r=s[0]*t+s[3]*i+s[6]*n,this.g=s[1]*t+s[4]*i+s[7]*n,this.b=s[2]*t+s[5]*i+s[8]*n,this}equals(e){return e.r===this.r&&e.g===this.g&&e.b===this.b}fromArray(e,t=0){return this.r=e[t],this.g=e[t+1],this.b=e[t+2],this}toArray(e=[],t=0){return e[t]=this.r,e[t+1]=this.g,e[t+2]=this.b,e}fromBufferAttribute(e,t){return this.r=e.getX(t),this.g=e.getY(t),this.b=e.getZ(t),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}},Vt=new Oe;Oe.NAMES=cf;var tr=class extends Ht{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Ki,this.environmentIntensity=1,this.environmentRotation=new Ki,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(e,t){return super.copy(e,t),e.background!==null&&(this.background=e.background.clone()),e.environment!==null&&(this.environment=e.environment.clone()),e.fog!==null&&(this.fog=e.fog.clone()),this.backgroundBlurriness=e.backgroundBlurriness,this.backgroundIntensity=e.backgroundIntensity,this.backgroundRotation.copy(e.backgroundRotation),this.environmentIntensity=e.environmentIntensity,this.environmentRotation.copy(e.environmentRotation),e.overrideMaterial!==null&&(this.overrideMaterial=e.overrideMaterial.clone()),this.matrixAutoUpdate=e.matrixAutoUpdate,this}toJSON(e){let t=super.toJSON(e);return this.fog!==null&&(t.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(t.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(t.object.backgroundIntensity=this.backgroundIntensity),t.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(t.object.environmentIntensity=this.environmentIntensity),t.object.environmentRotation=this.environmentRotation.toArray(),t}},Pi=new b,ln=new b,kc=new b,cn=new b,Fr=new b,Or=new b,sp=new b,Gc=new b,Vc=new b,Hc=new b,Wc=new nt,Xc=new nt,jc=new nt,dn=class r{constructor(e=new b,t=new b,i=new b){this.a=e,this.b=t,this.c=i}static getNormal(e,t,i,n){n.subVectors(i,t),Pi.subVectors(e,t),n.cross(Pi);let s=n.lengthSq();return s>0?n.multiplyScalar(1/Math.sqrt(s)):n.set(0,0,0)}static getBarycoord(e,t,i,n,s){Pi.subVectors(n,t),ln.subVectors(i,t),kc.subVectors(e,t);let a=Pi.dot(Pi),o=Pi.dot(ln),l=Pi.dot(kc),c=ln.dot(ln),h=ln.dot(kc),u=a*c-o*o;if(u===0)return s.set(0,0,0),null;let p=1/u,d=(c*l-o*h)*p,m=(a*h-o*l)*p;return s.set(1-d-m,m,d)}static containsPoint(e,t,i,n){return this.getBarycoord(e,t,i,n,cn)!==null&&cn.x>=0&&cn.y>=0&&cn.x+cn.y<=1}static getInterpolation(e,t,i,n,s,a,o,l){return this.getBarycoord(e,t,i,n,cn)===null?(l.x=0,l.y=0,"z"in l&&(l.z=0),"w"in l&&(l.w=0),null):(l.setScalar(0),l.addScaledVector(s,cn.x),l.addScaledVector(a,cn.y),l.addScaledVector(o,cn.z),l)}static getInterpolatedAttribute(e,t,i,n,s,a){return Wc.setScalar(0),Xc.setScalar(0),jc.setScalar(0),Wc.fromBufferAttribute(e,t),Xc.fromBufferAttribute(e,i),jc.fromBufferAttribute(e,n),a.setScalar(0),a.addScaledVector(Wc,s.x),a.addScaledVector(Xc,s.y),a.addScaledVector(jc,s.z),a}static isFrontFacing(e,t,i,n){return Pi.subVectors(i,t),ln.subVectors(e,t),Pi.cross(ln).dot(n)<0}set(e,t,i){return this.a.copy(e),this.b.copy(t),this.c.copy(i),this}setFromPointsAndIndices(e,t,i,n){return this.a.copy(e[t]),this.b.copy(e[i]),this.c.copy(e[n]),this}setFromAttributeAndIndices(e,t,i,n){return this.a.fromBufferAttribute(e,t),this.b.fromBufferAttribute(e,i),this.c.fromBufferAttribute(e,n),this}clone(){return new this.constructor().copy(this)}copy(e){return this.a.copy(e.a),this.b.copy(e.b),this.c.copy(e.c),this}getArea(){return Pi.subVectors(this.c,this.b),ln.subVectors(this.a,this.b),.5*Pi.cross(ln).length()}getMidpoint(e){return e.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(e){return r.getNormal(this.a,this.b,this.c,e)}getPlane(e){return e.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(e,t){return r.getBarycoord(e,this.a,this.b,this.c,t)}getInterpolation(e,t,i,n,s){return r.getInterpolation(e,this.a,this.b,this.c,t,i,n,s)}containsPoint(e){return r.containsPoint(e,this.a,this.b,this.c)}isFrontFacing(e){return r.isFrontFacing(this.a,this.b,this.c,e)}intersectsBox(e){return e.intersectsTriangle(this)}closestPointToPoint(e,t){let i=this.a,n=this.b,s=this.c,a,o;Fr.subVectors(n,i),Or.subVectors(s,i),Gc.subVectors(e,i);let l=Fr.dot(Gc),c=Or.dot(Gc);if(l<=0&&c<=0)return t.copy(i);Vc.subVectors(e,n);let h=Fr.dot(Vc),u=Or.dot(Vc);if(h>=0&&u<=h)return t.copy(n);let p=l*u-h*c;if(p<=0&&l>=0&&h<=0)return a=l/(l-h),t.copy(i).addScaledVector(Fr,a);Hc.subVectors(e,s);let d=Fr.dot(Hc),m=Or.dot(Hc);if(m>=0&&d<=m)return t.copy(s);let f=d*c-l*m;if(f<=0&&c>=0&&m<=0)return o=c/(c-m),t.copy(i).addScaledVector(Or,o);let x=h*m-d*u;if(x<=0&&u-h>=0&&d-m>=0)return sp.subVectors(s,n),o=(u-h)/(u-h+(d-m)),t.copy(n).addScaledVector(sp,o);let g=1/(x+f+p);return a=f*g,o=p*g,t.copy(i).addScaledVector(Fr,a).addScaledVector(Or,o)}equals(e){return e.a.equals(this.a)&&e.b.equals(this.b)&&e.c.equals(this.c)}},yi=class{constructor(e=new b(1/0,1/0,1/0),t=new b(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=e,this.max=t}set(e,t){return this.min.copy(e),this.max.copy(t),this}setFromArray(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t+=3)this.expandByPoint(Ii.fromArray(e,t));return this}setFromBufferAttribute(e){this.makeEmpty();for(let t=0,i=e.count;t<i;t++)this.expandByPoint(Ii.fromBufferAttribute(e,t));return this}setFromPoints(e){this.makeEmpty();for(let t=0,i=e.length;t<i;t++)this.expandByPoint(e[t]);return this}setFromCenterAndSize(e,t){let i=Ii.copy(t).multiplyScalar(.5);return this.min.copy(e).sub(i),this.max.copy(e).add(i),this}setFromObject(e,t=!1){return this.makeEmpty(),this.expandByObject(e,t)}clone(){return new this.constructor().copy(this)}copy(e){return this.min.copy(e.min),this.max.copy(e.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(e){return this.isEmpty()?e.set(0,0,0):e.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(e){return this.isEmpty()?e.set(0,0,0):e.subVectors(this.max,this.min)}expandByPoint(e){return this.min.min(e),this.max.max(e),this}expandByVector(e){return this.min.sub(e),this.max.add(e),this}expandByScalar(e){return this.min.addScalar(-e),this.max.addScalar(e),this}expandByObject(e,t=!1){e.updateWorldMatrix(!1,!1);let i=e.geometry;if(i!==void 0){let s=i.getAttribute("position");if(t===!0&&s!==void 0&&e.isInstancedMesh!==!0)for(let a=0,o=s.count;a<o;a++)e.isMesh===!0?e.getVertexPosition(a,Ii):Ii.fromBufferAttribute(s,a),Ii.applyMatrix4(e.matrixWorld),this.expandByPoint(Ii);else e.boundingBox!==void 0?(e.boundingBox===null&&e.computeBoundingBox(),Ba.copy(e.boundingBox)):(i.boundingBox===null&&i.computeBoundingBox(),Ba.copy(i.boundingBox)),Ba.applyMatrix4(e.matrixWorld),this.union(Ba)}let n=e.children;for(let s=0,a=n.length;s<a;s++)this.expandByObject(n[s],t);return this}containsPoint(e){return e.x>=this.min.x&&e.x<=this.max.x&&e.y>=this.min.y&&e.y<=this.max.y&&e.z>=this.min.z&&e.z<=this.max.z}containsBox(e){return this.min.x<=e.min.x&&e.max.x<=this.max.x&&this.min.y<=e.min.y&&e.max.y<=this.max.y&&this.min.z<=e.min.z&&e.max.z<=this.max.z}getParameter(e,t){return t.set((e.x-this.min.x)/(this.max.x-this.min.x),(e.y-this.min.y)/(this.max.y-this.min.y),(e.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(e){return e.max.x>=this.min.x&&e.min.x<=this.max.x&&e.max.y>=this.min.y&&e.min.y<=this.max.y&&e.max.z>=this.min.z&&e.min.z<=this.max.z}intersectsSphere(e){return this.clampPoint(e.center,Ii),Ii.distanceToSquared(e.center)<=e.radius*e.radius}intersectsPlane(e){let t,i;return e.normal.x>0?(t=e.normal.x*this.min.x,i=e.normal.x*this.max.x):(t=e.normal.x*this.max.x,i=e.normal.x*this.min.x),e.normal.y>0?(t+=e.normal.y*this.min.y,i+=e.normal.y*this.max.y):(t+=e.normal.y*this.max.y,i+=e.normal.y*this.min.y),e.normal.z>0?(t+=e.normal.z*this.min.z,i+=e.normal.z*this.max.z):(t+=e.normal.z*this.max.z,i+=e.normal.z*this.min.z),t<=-e.constant&&i>=-e.constant}intersectsTriangle(e){if(this.isEmpty())return!1;this.getCenter(Ss),za.subVectors(this.max,Ss),Br.subVectors(e.a,Ss),zr.subVectors(e.b,Ss),kr.subVectors(e.c,Ss),Cn.subVectors(zr,Br),Rn.subVectors(kr,zr),Zn.subVectors(Br,kr);let t=[0,-Cn.z,Cn.y,0,-Rn.z,Rn.y,0,-Zn.z,Zn.y,Cn.z,0,-Cn.x,Rn.z,0,-Rn.x,Zn.z,0,-Zn.x,-Cn.y,Cn.x,0,-Rn.y,Rn.x,0,-Zn.y,Zn.x,0];return!!qc(t,Br,zr,kr,za)&&(t=[1,0,0,0,1,0,0,0,1],!!qc(t,Br,zr,kr,za)&&(ka.crossVectors(Cn,Rn),t=[ka.x,ka.y,ka.z],qc(t,Br,zr,kr,za)))}clampPoint(e,t){return t.copy(e).clamp(this.min,this.max)}distanceToPoint(e){return this.clampPoint(e,Ii).distanceTo(e)}getBoundingSphere(e){return this.isEmpty()?e.makeEmpty():(this.getCenter(e.center),e.radius=.5*this.getSize(Ii).length()),e}intersect(e){return this.min.max(e.min),this.max.min(e.max),this.isEmpty()&&this.makeEmpty(),this}union(e){return this.min.min(e.min),this.max.max(e.max),this}applyMatrix4(e){return this.isEmpty()||(hn[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(e),hn[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(e),hn[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(e),hn[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(e),hn[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(e),hn[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(e),hn[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(e),hn[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(e),this.setFromPoints(hn)),this}translate(e){return this.min.add(e),this.max.add(e),this}equals(e){return e.min.equals(this.min)&&e.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(e){return this.min.fromArray(e.min),this.max.fromArray(e.max),this}},hn=[new b,new b,new b,new b,new b,new b,new b,new b],Ii=new b,Ba=new yi,Br=new b,zr=new b,kr=new b,Cn=new b,Rn=new b,Zn=new b,Ss=new b,za=new b,ka=new b,Kn=new b;function qc(r,e,t,i,n){for(let s=0,a=r.length-3;s<=a;s+=3){Kn.fromArray(r,s);let o=n.x*Math.abs(Kn.x)+n.y*Math.abs(Kn.y)+n.z*Math.abs(Kn.z),l=e.dot(Kn),c=t.dot(Kn),h=i.dot(Kn);if(Math.max(-Math.max(l,c,h),Math.min(l,c,h))>o)return!1}return!0}var jv=Eg();function Eg(){let r=new ArrayBuffer(4),e=new Float32Array(r),t=new Uint32Array(r),i=new Uint32Array(512),n=new Uint32Array(512);for(let l=0;l<256;++l){let c=l-127;c<-27?(i[l]=0,i[256|l]=32768,n[l]=24,n[256|l]=24):c<-14?(i[l]=1024>>-c-14,i[256|l]=1024>>-c-14|32768,n[l]=-c-1,n[256|l]=-c-1):c<=15?(i[l]=c+15<<10,i[256|l]=c+15<<10|32768,n[l]=13,n[256|l]=13):c<128?(i[l]=31744,i[256|l]=64512,n[l]=24,n[256|l]=24):(i[l]=31744,i[256|l]=64512,n[l]=13,n[256|l]=13)}let s=new Uint32Array(2048),a=new Uint32Array(64),o=new Uint32Array(64);for(let l=1;l<1024;++l){let c=l<<13,h=0;for(;!(8388608&c);)c<<=1,h-=8388608;c&=-8388609,h+=947912704,s[l]=c|h}for(let l=1024;l<2048;++l)s[l]=939524096+(l-1024<<13);for(let l=1;l<31;++l)a[l]=l<<23;a[31]=1199570944,a[32]=2147483648;for(let l=33;l<63;++l)a[l]=2147483648+(l-32<<23);a[63]=3347054592;for(let l=1;l<64;++l)l!==32&&(o[l]=1024);return{floatView:e,uint32View:t,baseTable:i,shiftTable:n,mantissaTable:s,exponentTable:a,offsetTable:o}}var wt=new b,Ga=new ne,Cg=0,Qt=class extends Zi{constructor(e,t,i=!1){if(super(),Array.isArray(e))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:Cg++}),this.name="",this.array=e,this.itemSize=t,this.count=e!==void 0?e.length/t:0,this.normalized=i,this.usage=ho,this.updateRanges=[],this.gpuType=Si,this.version=0}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.name=e.name,this.array=new e.array.constructor(e.array),this.itemSize=e.itemSize,this.count=e.count,this.normalized=e.normalized,this.usage=e.usage,this.gpuType=e.gpuType,this}copyAt(e,t,i){e*=this.itemSize,i*=t.itemSize;for(let n=0,s=this.itemSize;n<s;n++)this.array[e+n]=t.array[i+n];return this}copyArray(e){return this.array.set(e),this}applyMatrix3(e){if(this.itemSize===2)for(let t=0,i=this.count;t<i;t++)Ga.fromBufferAttribute(this,t),Ga.applyMatrix3(e),this.setXY(t,Ga.x,Ga.y);else if(this.itemSize===3)for(let t=0,i=this.count;t<i;t++)wt.fromBufferAttribute(this,t),wt.applyMatrix3(e),this.setXYZ(t,wt.x,wt.y,wt.z);return this}applyMatrix4(e){for(let t=0,i=this.count;t<i;t++)wt.fromBufferAttribute(this,t),wt.applyMatrix4(e),this.setXYZ(t,wt.x,wt.y,wt.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)wt.fromBufferAttribute(this,t),wt.applyNormalMatrix(e),this.setXYZ(t,wt.x,wt.y,wt.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)wt.fromBufferAttribute(this,t),wt.transformDirection(e),this.setXYZ(t,wt.x,wt.y,wt.z);return this}set(e,t=0){return this.array.set(e,t),this}getComponent(e,t){let i=this.array[e*this.itemSize+t];return this.normalized&&(i=qi(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=it(i,this.array)),this.array[e*this.itemSize+t]=i,this}getX(e){let t=this.array[e*this.itemSize];return this.normalized&&(t=qi(t,this.array)),t}setX(e,t){return this.normalized&&(t=it(t,this.array)),this.array[e*this.itemSize]=t,this}getY(e){let t=this.array[e*this.itemSize+1];return this.normalized&&(t=qi(t,this.array)),t}setY(e,t){return this.normalized&&(t=it(t,this.array)),this.array[e*this.itemSize+1]=t,this}getZ(e){let t=this.array[e*this.itemSize+2];return this.normalized&&(t=qi(t,this.array)),t}setZ(e,t){return this.normalized&&(t=it(t,this.array)),this.array[e*this.itemSize+2]=t,this}getW(e){let t=this.array[e*this.itemSize+3];return this.normalized&&(t=qi(t,this.array)),t}setW(e,t){return this.normalized&&(t=it(t,this.array)),this.array[e*this.itemSize+3]=t,this}setXY(e,t,i){return e*=this.itemSize,this.normalized&&(t=it(t,this.array),i=it(i,this.array)),this.array[e+0]=t,this.array[e+1]=i,this}setXYZ(e,t,i,n){return e*=this.itemSize,this.normalized&&(t=it(t,this.array),i=it(i,this.array),n=it(n,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=n,this}setXYZW(e,t,i,n,s){return e*=this.itemSize,this.normalized&&(t=it(t,this.array),i=it(i,this.array),n=it(n,this.array),s=it(s,this.array)),this.array[e+0]=t,this.array[e+1]=i,this.array[e+2]=n,this.array[e+3]=s,this}onUpload(e){return this.onUploadCallback=e,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){let e={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(e.name=this.name),this.usage!==ho&&(e.usage=this.usage),e}dispose(){this.dispatchEvent({type:"dispose"})}};var Os=class extends Qt{constructor(e,t,i){super(new Uint16Array(e),t,i)}};var Bs=class extends Qt{constructor(e,t,i){super(new Uint32Array(e),t,i)}};var _e=class extends Qt{constructor(e,t,i){super(new Float32Array(e),t,i)}},Rg=new yi,bs=new b,Yc=new b,Wt=class{constructor(e=new b,t=-1){this.isSphere=!0,this.center=e,this.radius=t}set(e,t){return this.center.copy(e),this.radius=t,this}setFromPoints(e,t){let i=this.center;t!==void 0?i.copy(t):Rg.setFromPoints(e).getCenter(i);let n=0;for(let s=0,a=e.length;s<a;s++)n=Math.max(n,i.distanceToSquared(e[s]));return this.radius=Math.sqrt(n),this}copy(e){return this.center.copy(e.center),this.radius=e.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(e){return e.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(e){return e.distanceTo(this.center)-this.radius}intersectsSphere(e){let t=this.radius+e.radius;return e.center.distanceToSquared(this.center)<=t*t}intersectsBox(e){return e.intersectsSphere(this)}intersectsPlane(e){return Math.abs(e.distanceToPoint(this.center))<=this.radius}clampPoint(e,t){let i=this.center.distanceToSquared(e);return t.copy(e),i>this.radius*this.radius&&(t.sub(this.center).normalize(),t.multiplyScalar(this.radius).add(this.center)),t}getBoundingBox(e){return this.isEmpty()?(e.makeEmpty(),e):(e.set(this.center,this.center),e.expandByScalar(this.radius),e)}applyMatrix4(e){return this.center.applyMatrix4(e),this.radius=this.radius*e.getMaxScaleOnAxis(),this}translate(e){return this.center.add(e),this}expandByPoint(e){if(this.isEmpty())return this.center.copy(e),this.radius=0,this;bs.subVectors(e,this.center);let t=bs.lengthSq();if(t>this.radius*this.radius){let i=Math.sqrt(t),n=.5*(i-this.radius);this.center.addScaledVector(bs,n/i),this.radius+=n}return this}union(e){return e.isEmpty()?this:this.isEmpty()?(this.copy(e),this):(this.center.equals(e.center)===!0?this.radius=Math.max(this.radius,e.radius):(Yc.subVectors(e.center,this.center).setLength(e.radius),this.expandByPoint(bs.copy(e.center).add(Yc)),this.expandByPoint(bs.copy(e.center).sub(Yc))),this)}equals(e){return e.center.equals(this.center)&&e.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(e){return this.radius=e.radius,this.center.fromArray(e.center),this}},Pg=0,xi=new Le,Zc=new Ht,Gr=new b,oi=new yi,Ts=new yi,Dt=new b,Ke=class r extends Zi{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:Pg++}),this.uuid=fn(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.indirectOffset=0,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={},this._transformed=!1}getIndex(){return this.index}setIndex(e){return Array.isArray(e)?this.index=new((function(t){for(let i=t.length-1;i>=0;--i)if(t[i]>=65535)return!0;return!1})(e)?Bs:Os)(e,1):this.index=e,this}setIndirect(e,t=0){return this.indirect=e,this.indirectOffset=t,this}getIndirect(){return this.indirect}getAttribute(e){return this.attributes[e]}setAttribute(e,t){return this.attributes[e]=t,this}deleteAttribute(e){return delete this.attributes[e],this}hasAttribute(e){return this.attributes[e]!==void 0}addGroup(e,t,i=0){this.groups.push({start:e,count:t,materialIndex:i})}clearGroups(){this.groups=[]}setDrawRange(e,t){this.drawRange.start=e,this.drawRange.count=t}applyMatrix4(e){let t=this.attributes.position;t!==void 0&&(t.applyMatrix4(e),t.needsUpdate=!0);let i=this.attributes.normal;if(i!==void 0){let s=new Ue().getNormalMatrix(e);i.applyNormalMatrix(s),i.needsUpdate=!0}let n=this.attributes.tangent;return n!==void 0&&(n.transformDirection(e),n.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this._transformed=!0,this}applyQuaternion(e){return xi.makeRotationFromQuaternion(e),this.applyMatrix4(xi),this}rotateX(e){return xi.makeRotationX(e),this.applyMatrix4(xi),this}rotateY(e){return xi.makeRotationY(e),this.applyMatrix4(xi),this}rotateZ(e){return xi.makeRotationZ(e),this.applyMatrix4(xi),this}translate(e,t,i){return xi.makeTranslation(e,t,i),this.applyMatrix4(xi),this}scale(e,t,i){return xi.makeScale(e,t,i),this.applyMatrix4(xi),this}lookAt(e){return Zc.lookAt(e),Zc.updateMatrix(),this.applyMatrix4(Zc.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Gr).negate(),this.translate(Gr.x,Gr.y,Gr.z),this}setFromPoints(e){let t=this.getAttribute("position");if(t===void 0){let i=[];for(let n=0,s=e.length;n<s;n++){let a=e[n];i.push(a.x,a.y,a.z||0)}this.setAttribute("position",new _e(i,3))}else{let i=Math.min(e.length,t.count);for(let n=0;n<i;n++){let s=e[n];t.setXYZ(n,s.x,s.y,s.z||0)}e.length>t.count&&Ae("BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),t.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new yi);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)return Ee("BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),void this.boundingBox.set(new b(-1/0,-1/0,-1/0),new b(1/0,1/0,1/0));if(e!==void 0){if(this.boundingBox.setFromBufferAttribute(e),t)for(let i=0,n=t.length;i<n;i++){let s=t[i];oi.setFromBufferAttribute(s),this.morphTargetsRelative?(Dt.addVectors(this.boundingBox.min,oi.min),this.boundingBox.expandByPoint(Dt),Dt.addVectors(this.boundingBox.max,oi.max),this.boundingBox.expandByPoint(Dt)):(this.boundingBox.expandByPoint(oi.min),this.boundingBox.expandByPoint(oi.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&Ee('BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new Wt);let e=this.attributes.position,t=this.morphAttributes.position;if(e&&e.isGLBufferAttribute)return Ee("BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),void this.boundingSphere.set(new b,1/0);if(e){let i=this.boundingSphere.center;if(oi.setFromBufferAttribute(e),t)for(let s=0,a=t.length;s<a;s++){let o=t[s];Ts.setFromBufferAttribute(o),this.morphTargetsRelative?(Dt.addVectors(oi.min,Ts.min),oi.expandByPoint(Dt),Dt.addVectors(oi.max,Ts.max),oi.expandByPoint(Dt)):(oi.expandByPoint(Ts.min),oi.expandByPoint(Ts.max))}oi.getCenter(i);let n=0;for(let s=0,a=e.count;s<a;s++)Dt.fromBufferAttribute(e,s),n=Math.max(n,i.distanceToSquared(Dt));if(t)for(let s=0,a=t.length;s<a;s++){let o=t[s],l=this.morphTargetsRelative;for(let c=0,h=o.count;c<h;c++)Dt.fromBufferAttribute(o,c),l&&(Gr.fromBufferAttribute(e,c),Dt.add(Gr)),n=Math.max(n,i.distanceToSquared(Dt))}this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&Ee('BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){let e=this.index,t=this.attributes;if(e===null||t.position===void 0||t.normal===void 0||t.uv===void 0)return void Ee("BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");let i=t.position,n=t.normal,s=t.uv,a=this.getAttribute("tangent");a!==void 0&&a.count===i.count||(a=new Qt(new Float32Array(4*i.count),4),this.setAttribute("tangent",a));let o=[],l=[];for(let D=0;D<i.count;D++)o[D]=new b,l[D]=new b;let c=new b,h=new b,u=new b,p=new ne,d=new ne,m=new ne,f=new b,x=new b;function g(D,L,I){c.fromBufferAttribute(i,D),h.fromBufferAttribute(i,L),u.fromBufferAttribute(i,I),p.fromBufferAttribute(s,D),d.fromBufferAttribute(s,L),m.fromBufferAttribute(s,I),h.sub(c),u.sub(c),d.sub(p),m.sub(p);let B=1/(d.x*m.y-m.x*d.y);isFinite(B)&&(f.copy(h).multiplyScalar(m.y).addScaledVector(u,-d.y).multiplyScalar(B),x.copy(u).multiplyScalar(d.x).addScaledVector(h,-m.x).multiplyScalar(B),o[D].add(f),o[L].add(f),o[I].add(f),l[D].add(x),l[L].add(x),l[I].add(x))}let v=this.groups;v.length===0&&(v=[{start:0,count:e.count}]);for(let D=0,L=v.length;D<L;++D){let I=v[D],B=I.start;for(let O=B,j=B+I.count;O<j;O+=3)g(e.getX(O+0),e.getX(O+1),e.getX(O+2))}let _=new b,S=new b,T=new b,y=new b;function E(D){T.fromBufferAttribute(n,D),y.copy(T);let L=o[D];_.copy(L),_.sub(T.multiplyScalar(T.dot(L))).normalize(),S.crossVectors(y,L);let I=S.dot(l[D])<0?-1:1;a.setXYZW(D,_.x,_.y,_.z,I)}for(let D=0,L=v.length;D<L;++D){let I=v[D],B=I.start;for(let O=B,j=B+I.count;O<j;O+=3)E(e.getX(O+0)),E(e.getX(O+1)),E(e.getX(O+2))}this._transformed=!0}computeVertexNormals(){let e=this.index,t=this.getAttribute("position");if(t!==void 0){let i=this.getAttribute("normal");if(i===void 0||i.count!==t.count)i=new Qt(new Float32Array(3*t.count),3),this.setAttribute("normal",i);else for(let p=0,d=i.count;p<d;p++)i.setXYZ(p,0,0,0);let n=new b,s=new b,a=new b,o=new b,l=new b,c=new b,h=new b,u=new b;if(e)for(let p=0,d=e.count;p<d;p+=3){let m=e.getX(p+0),f=e.getX(p+1),x=e.getX(p+2);n.fromBufferAttribute(t,m),s.fromBufferAttribute(t,f),a.fromBufferAttribute(t,x),h.subVectors(a,s),u.subVectors(n,s),h.cross(u),o.fromBufferAttribute(i,m),l.fromBufferAttribute(i,f),c.fromBufferAttribute(i,x),o.add(h),l.add(h),c.add(h),i.setXYZ(m,o.x,o.y,o.z),i.setXYZ(f,l.x,l.y,l.z),i.setXYZ(x,c.x,c.y,c.z)}else for(let p=0,d=t.count;p<d;p+=3)n.fromBufferAttribute(t,p+0),s.fromBufferAttribute(t,p+1),a.fromBufferAttribute(t,p+2),h.subVectors(a,s),u.subVectors(n,s),h.cross(u),i.setXYZ(p+0,h.x,h.y,h.z),i.setXYZ(p+1,h.x,h.y,h.z),i.setXYZ(p+2,h.x,h.y,h.z);this.normalizeNormals(),i.needsUpdate=!0}}normalizeNormals(){let e=this.attributes.normal;for(let t=0,i=e.count;t<i;t++)Dt.fromBufferAttribute(e,t),Dt.normalize(),e.setXYZ(t,Dt.x,Dt.y,Dt.z)}toNonIndexed(){function e(o,l){let c=o.array,h=o.itemSize,u=o.normalized,p=new c.constructor(l.length*h),d=0,m=0;for(let f=0,x=l.length;f<x;f++){d=o.isInterleavedBufferAttribute?l[f]*o.data.stride+o.offset:l[f]*h;for(let g=0;g<h;g++)p[m++]=c[d++]}return new Qt(p,h,u)}if(this.index===null)return Ae("BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;let t=new r,i=this.index.array,n=this.attributes;for(let o in n){let l=e(n[o],i);t.setAttribute(o,l)}let s=this.morphAttributes;for(let o in s){let l=[],c=s[o];for(let h=0,u=c.length;h<u;h++){let p=e(c[h],i);l.push(p)}t.morphAttributes[o]=l}t.morphTargetsRelative=this.morphTargetsRelative;let a=this.groups;for(let o=0,l=a.length;o<l;o++){let c=a[o];t.addGroup(c.start,c.count,c.materialIndex)}return t}toJSON(){let e={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(e.uuid=this.uuid,e.type=this.parameters!==void 0&&this._transformed===!0?"BufferGeometry":this.type,this.name!==""&&(e.name=this.name),Object.keys(this.userData).length>0&&(e.userData=this.userData),this.parameters!==void 0&&this._transformed!==!0){let l=this.parameters;for(let c in l)l[c]!==void 0&&(e[c]=l[c]);return e}e.data={attributes:{}};let t=this.index;t!==null&&(e.data.index={type:t.array.constructor.name,array:Array.prototype.slice.call(t.array)});let i=this.attributes;for(let l in i){let c=i[l];e.data.attributes[l]=c.toJSON(e.data)}let n={},s=!1;for(let l in this.morphAttributes){let c=this.morphAttributes[l],h=[];for(let u=0,p=c.length;u<p;u++){let d=c[u];h.push(d.toJSON(e.data))}h.length>0&&(n[l]=h,s=!0)}s&&(e.data.morphAttributes=n,e.data.morphTargetsRelative=this.morphTargetsRelative);let a=this.groups;a.length>0&&(e.data.groups=JSON.parse(JSON.stringify(a)));let o=this.boundingSphere;return o!==null&&(e.data.boundingSphere=o.toJSON()),e}clone(){return new this.constructor().copy(this)}copy(e){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;let t={};this.name=e.name;let i=e.index;i!==null&&this.setIndex(i.clone());let n=e.attributes;for(let c in n){let h=n[c];this.setAttribute(c,h.clone(t))}let s=e.morphAttributes;for(let c in s){let h=[],u=s[c];for(let p=0,d=u.length;p<d;p++)h.push(u[p].clone(t));this.morphAttributes[c]=h}this.morphTargetsRelative=e.morphTargetsRelative;let a=e.groups;for(let c=0,h=a.length;c<h;c++){let u=a[c];this.addGroup(u.start,u.count,u.materialIndex)}let o=e.boundingBox;o!==null&&(this.boundingBox=o.clone());let l=e.boundingSphere;return l!==null&&(this.boundingSphere=l.clone()),this.drawRange.start=e.drawRange.start,this.drawRange.count=e.drawRange.count,this.userData=e.userData,this._transformed=e._transformed,this}dispose(){this.dispatchEvent({type:"dispose"})}},go=class{constructor(e,t){this.isInterleavedBuffer=!0,this.array=e,this.stride=t,this.count=e!==void 0?e.length/t:0,this.usage=ho,this.updateRanges=[],this.version=0,this.uuid=fn()}onUploadCallback(){}set needsUpdate(e){e===!0&&this.version++}setUsage(e){return this.usage=e,this}addUpdateRange(e,t){this.updateRanges.push({start:e,count:t})}clearUpdateRanges(){this.updateRanges.length=0}copy(e){return this.array=new e.array.constructor(e.array),this.count=e.count,this.stride=e.stride,this.usage=e.usage,this}copyAt(e,t,i){e*=this.stride,i*=t.stride;for(let n=0,s=this.stride;n<s;n++)this.array[e+n]=t.array[i+n];return this}set(e,t=0){return this.array.set(e,t),this}clone(e){e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=fn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=this.array.slice(0).buffer);let t=new this.array.constructor(e.arrayBuffers[this.array.buffer._uuid]),i=new this.constructor(t,this.stride);return i.setUsage(this.usage),i}onUpload(e){return this.onUploadCallback=e,this}toJSON(e){return e.arrayBuffers===void 0&&(e.arrayBuffers={}),this.array.buffer._uuid===void 0&&(this.array.buffer._uuid=fn()),e.arrayBuffers[this.array.buffer._uuid]===void 0&&(e.arrayBuffers[this.array.buffer._uuid]=Array.from(new Uint32Array(this.array.buffer))),{uuid:this.uuid,buffer:this.array.buffer._uuid,type:this.array.constructor.name,stride:this.stride}}},$t=new b,zs=class r{constructor(e,t,i,n=!1){this.isInterleavedBufferAttribute=!0,this.name="",this.data=e,this.itemSize=t,this.offset=i,this.normalized=n}get count(){return this.data.count}get array(){return this.data.array}set needsUpdate(e){this.data.needsUpdate=e}applyMatrix4(e){for(let t=0,i=this.data.count;t<i;t++)$t.fromBufferAttribute(this,t),$t.applyMatrix4(e),this.setXYZ(t,$t.x,$t.y,$t.z);return this}applyNormalMatrix(e){for(let t=0,i=this.count;t<i;t++)$t.fromBufferAttribute(this,t),$t.applyNormalMatrix(e),this.setXYZ(t,$t.x,$t.y,$t.z);return this}transformDirection(e){for(let t=0,i=this.count;t<i;t++)$t.fromBufferAttribute(this,t),$t.transformDirection(e),this.setXYZ(t,$t.x,$t.y,$t.z);return this}getComponent(e,t){let i=this.array[e*this.data.stride+this.offset+t];return this.normalized&&(i=qi(i,this.array)),i}setComponent(e,t,i){return this.normalized&&(i=it(i,this.array)),this.data.array[e*this.data.stride+this.offset+t]=i,this}setX(e,t){return this.normalized&&(t=it(t,this.array)),this.data.array[e*this.data.stride+this.offset]=t,this}setY(e,t){return this.normalized&&(t=it(t,this.array)),this.data.array[e*this.data.stride+this.offset+1]=t,this}setZ(e,t){return this.normalized&&(t=it(t,this.array)),this.data.array[e*this.data.stride+this.offset+2]=t,this}setW(e,t){return this.normalized&&(t=it(t,this.array)),this.data.array[e*this.data.stride+this.offset+3]=t,this}getX(e){let t=this.data.array[e*this.data.stride+this.offset];return this.normalized&&(t=qi(t,this.array)),t}getY(e){let t=this.data.array[e*this.data.stride+this.offset+1];return this.normalized&&(t=qi(t,this.array)),t}getZ(e){let t=this.data.array[e*this.data.stride+this.offset+2];return this.normalized&&(t=qi(t,this.array)),t}getW(e){let t=this.data.array[e*this.data.stride+this.offset+3];return this.normalized&&(t=qi(t,this.array)),t}setXY(e,t,i){return e=e*this.data.stride+this.offset,this.normalized&&(t=it(t,this.array),i=it(i,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this}setXYZ(e,t,i,n){return e=e*this.data.stride+this.offset,this.normalized&&(t=it(t,this.array),i=it(i,this.array),n=it(n,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this.data.array[e+2]=n,this}setXYZW(e,t,i,n,s){return e=e*this.data.stride+this.offset,this.normalized&&(t=it(t,this.array),i=it(i,this.array),n=it(n,this.array),s=it(s,this.array)),this.data.array[e+0]=t,this.data.array[e+1]=i,this.data.array[e+2]=n,this.data.array[e+3]=s,this}clone(e){if(e===void 0){Us("InterleavedBufferAttribute.clone(): Cloning an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)t.push(this.data.array[n+s])}return new Qt(new this.array.constructor(t),this.itemSize,this.normalized)}return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.clone(e)),new r(e.interleavedBuffers[this.data.uuid],this.itemSize,this.offset,this.normalized)}toJSON(e){if(e===void 0){Us("InterleavedBufferAttribute.toJSON(): Serializing an interleaved buffer attribute will de-interleave buffer data.");let t=[];for(let i=0;i<this.count;i++){let n=i*this.data.stride+this.offset;for(let s=0;s<this.itemSize;s++)t.push(this.data.array[n+s])}return{itemSize:this.itemSize,type:this.array.constructor.name,array:t,normalized:this.normalized}}return e.interleavedBuffers===void 0&&(e.interleavedBuffers={}),e.interleavedBuffers[this.data.uuid]===void 0&&(e.interleavedBuffers[this.data.uuid]=this.data.toJSON(e)),{isInterleavedBufferAttribute:!0,itemSize:this.itemSize,data:this.data.uuid,offset:this.offset,normalized:this.normalized}}};var Ig=0,ir=class extends Zi{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:Ig++}),this.uuid=fn(),this.name="",this.type="Material",this.blending=1,this.side=0,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=204,this.blendDst=205,this.blendEquation=100,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Oe(0,0,0),this.blendAlpha=0,this.depthFunc=3,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=519,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=Qn,this.stencilZFail=Qn,this.stencilZPass=Qn,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(e){this._alphaTest>0!=e>0&&this.version++,this._alphaTest=e}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(e){if(e!==void 0)for(let t in e){let i=e[t];if(i===void 0){Ae(`Material: parameter '${t}' has value of undefined.`);continue}let n=this[t];n!==void 0?n&&n.isColor?n.set(i):n&&n.isVector2&&i&&i.isVector2||n&&n.isEuler&&i&&i.isEuler||n&&n.isVector3&&i&&i.isVector3?n.copy(i):this[t]=i:Ae(`Material: '${t}' is not a property of THREE.${this.type}.`)}}toJSON(e){let t=e===void 0||typeof e=="string";t&&(e={textures:{},images:{}});let i={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};function n(s){let a=[];for(let o in s){let l=s[o];delete l.metadata,a.push(l)}return a}if(i.uuid=this.uuid,i.type=this.type,this.name!==""&&(i.name=this.name),this.color&&this.color.isColor&&(i.color=this.color.getHex()),this.roughness!==void 0&&(i.roughness=this.roughness),this.metalness!==void 0&&(i.metalness=this.metalness),this.sheen!==void 0&&(i.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(i.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(i.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(i.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(i.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(i.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(i.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(i.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(i.shininess=this.shininess),this.clearcoat!==void 0&&(i.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(i.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(i.clearcoatMap=this.clearcoatMap.toJSON(e).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(i.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(e).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(i.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(e).uuid,i.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.sheenColorMap&&this.sheenColorMap.isTexture&&(i.sheenColorMap=this.sheenColorMap.toJSON(e).uuid),this.sheenRoughnessMap&&this.sheenRoughnessMap.isTexture&&(i.sheenRoughnessMap=this.sheenRoughnessMap.toJSON(e).uuid),this.dispersion!==void 0&&(i.dispersion=this.dispersion),this.iridescence!==void 0&&(i.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(i.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(i.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(i.iridescenceMap=this.iridescenceMap.toJSON(e).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(i.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(e).uuid),this.anisotropy!==void 0&&(i.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(i.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(i.anisotropyMap=this.anisotropyMap.toJSON(e).uuid),this.map&&this.map.isTexture&&(i.map=this.map.toJSON(e).uuid),this.matcap&&this.matcap.isTexture&&(i.matcap=this.matcap.toJSON(e).uuid),this.alphaMap&&this.alphaMap.isTexture&&(i.alphaMap=this.alphaMap.toJSON(e).uuid),this.lightMap&&this.lightMap.isTexture&&(i.lightMap=this.lightMap.toJSON(e).uuid,i.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(i.aoMap=this.aoMap.toJSON(e).uuid,i.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(i.bumpMap=this.bumpMap.toJSON(e).uuid,i.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(i.normalMap=this.normalMap.toJSON(e).uuid,i.normalMapType=this.normalMapType,i.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(i.displacementMap=this.displacementMap.toJSON(e).uuid,i.displacementScale=this.displacementScale,i.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(i.roughnessMap=this.roughnessMap.toJSON(e).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(i.metalnessMap=this.metalnessMap.toJSON(e).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(i.emissiveMap=this.emissiveMap.toJSON(e).uuid),this.specularMap&&this.specularMap.isTexture&&(i.specularMap=this.specularMap.toJSON(e).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(i.specularIntensityMap=this.specularIntensityMap.toJSON(e).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(i.specularColorMap=this.specularColorMap.toJSON(e).uuid),this.envMap&&this.envMap.isTexture&&(i.envMap=this.envMap.toJSON(e).uuid,this.combine!==void 0&&(i.combine=this.combine)),this.envMapRotation!==void 0&&(i.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(i.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(i.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(i.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(i.gradientMap=this.gradientMap.toJSON(e).uuid),this.transmission!==void 0&&(i.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(i.transmissionMap=this.transmissionMap.toJSON(e).uuid),this.thickness!==void 0&&(i.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(i.thicknessMap=this.thicknessMap.toJSON(e).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(i.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(i.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(i.size=this.size),this.shadowSide!==null&&(i.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(i.sizeAttenuation=this.sizeAttenuation),this.blending!==1&&(i.blending=this.blending),this.side!==0&&(i.side=this.side),this.vertexColors===!0&&(i.vertexColors=!0),this.opacity<1&&(i.opacity=this.opacity),this.transparent===!0&&(i.transparent=!0),this.blendSrc!==204&&(i.blendSrc=this.blendSrc),this.blendDst!==205&&(i.blendDst=this.blendDst),this.blendEquation!==100&&(i.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(i.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(i.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(i.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(i.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(i.blendAlpha=this.blendAlpha),this.depthFunc!==3&&(i.depthFunc=this.depthFunc),this.depthTest===!1&&(i.depthTest=this.depthTest),this.depthWrite===!1&&(i.depthWrite=this.depthWrite),this.colorWrite===!1&&(i.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(i.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==519&&(i.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(i.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(i.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==Qn&&(i.stencilFail=this.stencilFail),this.stencilZFail!==Qn&&(i.stencilZFail=this.stencilZFail),this.stencilZPass!==Qn&&(i.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(i.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(i.rotation=this.rotation),this.polygonOffset===!0&&(i.polygonOffset=!0),this.polygonOffsetFactor!==0&&(i.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(i.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(i.linewidth=this.linewidth),this.dashSize!==void 0&&(i.dashSize=this.dashSize),this.gapSize!==void 0&&(i.gapSize=this.gapSize),this.scale!==void 0&&(i.scale=this.scale),this.dithering===!0&&(i.dithering=!0),this.alphaTest>0&&(i.alphaTest=this.alphaTest),this.alphaHash===!0&&(i.alphaHash=!0),this.alphaToCoverage===!0&&(i.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(i.premultipliedAlpha=!0),this.forceSinglePass===!0&&(i.forceSinglePass=!0),this.allowOverride===!1&&(i.allowOverride=!1),this.wireframe===!0&&(i.wireframe=!0),this.wireframeLinewidth>1&&(i.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(i.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(i.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(i.flatShading=!0),this.visible===!1&&(i.visible=!1),this.toneMapped===!1&&(i.toneMapped=!1),this.fog===!1&&(i.fog=!1),Object.keys(this.userData).length>0&&(i.userData=this.userData),t){let s=n(e.textures),a=n(e.images);s.length>0&&(i.textures=s),a.length>0&&(i.images=a)}return i}fromJSON(e,t){if(e.uuid!==void 0&&(this.uuid=e.uuid),e.name!==void 0&&(this.name=e.name),e.color!==void 0&&this.color!==void 0&&this.color.setHex(e.color),e.roughness!==void 0&&(this.roughness=e.roughness),e.metalness!==void 0&&(this.metalness=e.metalness),e.sheen!==void 0&&(this.sheen=e.sheen),e.sheenColor!==void 0&&(this.sheenColor=new Oe().setHex(e.sheenColor)),e.sheenRoughness!==void 0&&(this.sheenRoughness=e.sheenRoughness),e.emissive!==void 0&&this.emissive!==void 0&&this.emissive.setHex(e.emissive),e.specular!==void 0&&this.specular!==void 0&&this.specular.setHex(e.specular),e.specularIntensity!==void 0&&(this.specularIntensity=e.specularIntensity),e.specularColor!==void 0&&this.specularColor!==void 0&&this.specularColor.setHex(e.specularColor),e.shininess!==void 0&&(this.shininess=e.shininess),e.clearcoat!==void 0&&(this.clearcoat=e.clearcoat),e.clearcoatRoughness!==void 0&&(this.clearcoatRoughness=e.clearcoatRoughness),e.dispersion!==void 0&&(this.dispersion=e.dispersion),e.iridescence!==void 0&&(this.iridescence=e.iridescence),e.iridescenceIOR!==void 0&&(this.iridescenceIOR=e.iridescenceIOR),e.iridescenceThicknessRange!==void 0&&(this.iridescenceThicknessRange=e.iridescenceThicknessRange),e.transmission!==void 0&&(this.transmission=e.transmission),e.thickness!==void 0&&(this.thickness=e.thickness),e.attenuationDistance!==void 0&&(this.attenuationDistance=e.attenuationDistance),e.attenuationColor!==void 0&&this.attenuationColor!==void 0&&this.attenuationColor.setHex(e.attenuationColor),e.anisotropy!==void 0&&(this.anisotropy=e.anisotropy),e.anisotropyRotation!==void 0&&(this.anisotropyRotation=e.anisotropyRotation),e.fog!==void 0&&(this.fog=e.fog),e.flatShading!==void 0&&(this.flatShading=e.flatShading),e.blending!==void 0&&(this.blending=e.blending),e.combine!==void 0&&(this.combine=e.combine),e.side!==void 0&&(this.side=e.side),e.shadowSide!==void 0&&(this.shadowSide=e.shadowSide),e.opacity!==void 0&&(this.opacity=e.opacity),e.transparent!==void 0&&(this.transparent=e.transparent),e.alphaTest!==void 0&&(this.alphaTest=e.alphaTest),e.alphaHash!==void 0&&(this.alphaHash=e.alphaHash),e.depthFunc!==void 0&&(this.depthFunc=e.depthFunc),e.depthTest!==void 0&&(this.depthTest=e.depthTest),e.depthWrite!==void 0&&(this.depthWrite=e.depthWrite),e.colorWrite!==void 0&&(this.colorWrite=e.colorWrite),e.blendSrc!==void 0&&(this.blendSrc=e.blendSrc),e.blendDst!==void 0&&(this.blendDst=e.blendDst),e.blendEquation!==void 0&&(this.blendEquation=e.blendEquation),e.blendSrcAlpha!==void 0&&(this.blendSrcAlpha=e.blendSrcAlpha),e.blendDstAlpha!==void 0&&(this.blendDstAlpha=e.blendDstAlpha),e.blendEquationAlpha!==void 0&&(this.blendEquationAlpha=e.blendEquationAlpha),e.blendColor!==void 0&&this.blendColor!==void 0&&this.blendColor.setHex(e.blendColor),e.blendAlpha!==void 0&&(this.blendAlpha=e.blendAlpha),e.stencilWriteMask!==void 0&&(this.stencilWriteMask=e.stencilWriteMask),e.stencilFunc!==void 0&&(this.stencilFunc=e.stencilFunc),e.stencilRef!==void 0&&(this.stencilRef=e.stencilRef),e.stencilFuncMask!==void 0&&(this.stencilFuncMask=e.stencilFuncMask),e.stencilFail!==void 0&&(this.stencilFail=e.stencilFail),e.stencilZFail!==void 0&&(this.stencilZFail=e.stencilZFail),e.stencilZPass!==void 0&&(this.stencilZPass=e.stencilZPass),e.stencilWrite!==void 0&&(this.stencilWrite=e.stencilWrite),e.wireframe!==void 0&&(this.wireframe=e.wireframe),e.wireframeLinewidth!==void 0&&(this.wireframeLinewidth=e.wireframeLinewidth),e.wireframeLinecap!==void 0&&(this.wireframeLinecap=e.wireframeLinecap),e.wireframeLinejoin!==void 0&&(this.wireframeLinejoin=e.wireframeLinejoin),e.rotation!==void 0&&(this.rotation=e.rotation),e.linewidth!==void 0&&(this.linewidth=e.linewidth),e.dashSize!==void 0&&(this.dashSize=e.dashSize),e.gapSize!==void 0&&(this.gapSize=e.gapSize),e.scale!==void 0&&(this.scale=e.scale),e.polygonOffset!==void 0&&(this.polygonOffset=e.polygonOffset),e.polygonOffsetFactor!==void 0&&(this.polygonOffsetFactor=e.polygonOffsetFactor),e.polygonOffsetUnits!==void 0&&(this.polygonOffsetUnits=e.polygonOffsetUnits),e.dithering!==void 0&&(this.dithering=e.dithering),e.alphaToCoverage!==void 0&&(this.alphaToCoverage=e.alphaToCoverage),e.premultipliedAlpha!==void 0&&(this.premultipliedAlpha=e.premultipliedAlpha),e.forceSinglePass!==void 0&&(this.forceSinglePass=e.forceSinglePass),e.allowOverride!==void 0&&(this.allowOverride=e.allowOverride),e.visible!==void 0&&(this.visible=e.visible),e.toneMapped!==void 0&&(this.toneMapped=e.toneMapped),e.userData!==void 0&&(this.userData=e.userData),e.vertexColors!==void 0&&(typeof e.vertexColors=="number"?this.vertexColors=e.vertexColors>0:this.vertexColors=e.vertexColors),e.size!==void 0&&(this.size=e.size),e.sizeAttenuation!==void 0&&(this.sizeAttenuation=e.sizeAttenuation),e.map!==void 0&&(this.map=t[e.map]||null),e.matcap!==void 0&&(this.matcap=t[e.matcap]||null),e.alphaMap!==void 0&&(this.alphaMap=t[e.alphaMap]||null),e.bumpMap!==void 0&&(this.bumpMap=t[e.bumpMap]||null),e.bumpScale!==void 0&&(this.bumpScale=e.bumpScale),e.normalMap!==void 0&&(this.normalMap=t[e.normalMap]||null),e.normalMapType!==void 0&&(this.normalMapType=e.normalMapType),e.normalScale!==void 0){let i=e.normalScale;Array.isArray(i)===!1&&(i=[i,i]),this.normalScale=new ne().fromArray(i)}return e.displacementMap!==void 0&&(this.displacementMap=t[e.displacementMap]||null),e.displacementScale!==void 0&&(this.displacementScale=e.displacementScale),e.displacementBias!==void 0&&(this.displacementBias=e.displacementBias),e.roughnessMap!==void 0&&(this.roughnessMap=t[e.roughnessMap]||null),e.metalnessMap!==void 0&&(this.metalnessMap=t[e.metalnessMap]||null),e.emissiveMap!==void 0&&(this.emissiveMap=t[e.emissiveMap]||null),e.emissiveIntensity!==void 0&&(this.emissiveIntensity=e.emissiveIntensity),e.specularMap!==void 0&&(this.specularMap=t[e.specularMap]||null),e.specularIntensityMap!==void 0&&(this.specularIntensityMap=t[e.specularIntensityMap]||null),e.specularColorMap!==void 0&&(this.specularColorMap=t[e.specularColorMap]||null),e.envMap!==void 0&&(this.envMap=t[e.envMap]||null),e.envMapRotation!==void 0&&this.envMapRotation.fromArray(e.envMapRotation),e.envMapIntensity!==void 0&&(this.envMapIntensity=e.envMapIntensity),e.reflectivity!==void 0&&(this.reflectivity=e.reflectivity),e.refractionRatio!==void 0&&(this.refractionRatio=e.refractionRatio),e.lightMap!==void 0&&(this.lightMap=t[e.lightMap]||null),e.lightMapIntensity!==void 0&&(this.lightMapIntensity=e.lightMapIntensity),e.aoMap!==void 0&&(this.aoMap=t[e.aoMap]||null),e.aoMapIntensity!==void 0&&(this.aoMapIntensity=e.aoMapIntensity),e.gradientMap!==void 0&&(this.gradientMap=t[e.gradientMap]||null),e.clearcoatMap!==void 0&&(this.clearcoatMap=t[e.clearcoatMap]||null),e.clearcoatRoughnessMap!==void 0&&(this.clearcoatRoughnessMap=t[e.clearcoatRoughnessMap]||null),e.clearcoatNormalMap!==void 0&&(this.clearcoatNormalMap=t[e.clearcoatNormalMap]||null),e.clearcoatNormalScale!==void 0&&(this.clearcoatNormalScale=new ne().fromArray(e.clearcoatNormalScale)),e.iridescenceMap!==void 0&&(this.iridescenceMap=t[e.iridescenceMap]||null),e.iridescenceThicknessMap!==void 0&&(this.iridescenceThicknessMap=t[e.iridescenceThicknessMap]||null),e.transmissionMap!==void 0&&(this.transmissionMap=t[e.transmissionMap]||null),e.thicknessMap!==void 0&&(this.thicknessMap=t[e.thicknessMap]||null),e.anisotropyMap!==void 0&&(this.anisotropyMap=t[e.anisotropyMap]||null),e.sheenColorMap!==void 0&&(this.sheenColorMap=t[e.sheenColorMap]||null),e.sheenRoughnessMap!==void 0&&(this.sheenRoughnessMap=t[e.sheenRoughnessMap]||null),this}clone(){return new this.constructor().copy(this)}copy(e){this.name=e.name,this.blending=e.blending,this.side=e.side,this.vertexColors=e.vertexColors,this.opacity=e.opacity,this.transparent=e.transparent,this.blendSrc=e.blendSrc,this.blendDst=e.blendDst,this.blendEquation=e.blendEquation,this.blendSrcAlpha=e.blendSrcAlpha,this.blendDstAlpha=e.blendDstAlpha,this.blendEquationAlpha=e.blendEquationAlpha,this.blendColor.copy(e.blendColor),this.blendAlpha=e.blendAlpha,this.depthFunc=e.depthFunc,this.depthTest=e.depthTest,this.depthWrite=e.depthWrite,this.stencilWriteMask=e.stencilWriteMask,this.stencilFunc=e.stencilFunc,this.stencilRef=e.stencilRef,this.stencilFuncMask=e.stencilFuncMask,this.stencilFail=e.stencilFail,this.stencilZFail=e.stencilZFail,this.stencilZPass=e.stencilZPass,this.stencilWrite=e.stencilWrite;let t=e.clippingPlanes,i=null;if(t!==null){let n=t.length;i=new Array(n);for(let s=0;s!==n;++s)i[s]=t[s].clone()}return this.clippingPlanes=i,this.clipIntersection=e.clipIntersection,this.clipShadows=e.clipShadows,this.shadowSide=e.shadowSide,this.colorWrite=e.colorWrite,this.precision=e.precision,this.polygonOffset=e.polygonOffset,this.polygonOffsetFactor=e.polygonOffsetFactor,this.polygonOffsetUnits=e.polygonOffsetUnits,this.dithering=e.dithering,this.alphaTest=e.alphaTest,this.alphaHash=e.alphaHash,this.alphaToCoverage=e.alphaToCoverage,this.premultipliedAlpha=e.premultipliedAlpha,this.forceSinglePass=e.forceSinglePass,this.allowOverride=e.allowOverride,this.visible=e.visible,this.toneMapped=e.toneMapped,this.userData=JSON.parse(JSON.stringify(e.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(e){e===!0&&this.version++}};var qv=new b,Yv=new b,Zv=new b,Kv=new ne,Jv=new ne,$v=new Le,Qv=new b,ex=new b,tx=new b,ix=new ne,nx=new ne,rx=new ne;var sx=new b,ax=new b;var un=new b,Kc=new b,Va=new b,Pn=new b,Jc=new b,Ha=new b,$c=new b,nr=class{constructor(e=new b,t=new b(0,0,-1)){this.origin=e,this.direction=t}set(e,t){return this.origin.copy(e),this.direction.copy(t),this}copy(e){return this.origin.copy(e.origin),this.direction.copy(e.direction),this}at(e,t){return t.copy(this.origin).addScaledVector(this.direction,e)}lookAt(e){return this.direction.copy(e).sub(this.origin).normalize(),this}recast(e){return this.origin.copy(this.at(e,un)),this}closestPointToPoint(e,t){t.subVectors(e,this.origin);let i=t.dot(this.direction);return i<0?t.copy(this.origin):t.copy(this.origin).addScaledVector(this.direction,i)}distanceToPoint(e){return Math.sqrt(this.distanceSqToPoint(e))}distanceSqToPoint(e){let t=un.subVectors(e,this.origin).dot(this.direction);return t<0?this.origin.distanceToSquared(e):(un.copy(this.origin).addScaledVector(this.direction,t),un.distanceToSquared(e))}distanceSqToSegment(e,t,i,n){Kc.copy(e).add(t).multiplyScalar(.5),Va.copy(t).sub(e).normalize(),Pn.copy(this.origin).sub(Kc);let s=.5*e.distanceTo(t),a=-this.direction.dot(Va),o=Pn.dot(this.direction),l=-Pn.dot(Va),c=Pn.lengthSq(),h=Math.abs(1-a*a),u,p,d,m;if(h>0)if(u=a*l-o,p=a*o-l,m=s*h,u>=0)if(p>=-m)if(p<=m){let f=1/h;u*=f,p*=f,d=u*(u+a*p+2*o)+p*(a*u+p+2*l)+c}else p=s,u=Math.max(0,-(a*p+o)),d=-u*u+p*(p+2*l)+c;else p=-s,u=Math.max(0,-(a*p+o)),d=-u*u+p*(p+2*l)+c;else p<=-m?(u=Math.max(0,-(-a*s+o)),p=u>0?-s:Math.min(Math.max(-s,-l),s),d=-u*u+p*(p+2*l)+c):p<=m?(u=0,p=Math.min(Math.max(-s,-l),s),d=p*(p+2*l)+c):(u=Math.max(0,-(a*s+o)),p=u>0?s:Math.min(Math.max(-s,-l),s),d=-u*u+p*(p+2*l)+c);else p=a>0?-s:s,u=Math.max(0,-(a*p+o)),d=-u*u+p*(p+2*l)+c;return i&&i.copy(this.origin).addScaledVector(this.direction,u),n&&n.copy(Kc).addScaledVector(Va,p),d}intersectSphere(e,t){un.subVectors(e.center,this.origin);let i=un.dot(this.direction),n=un.dot(un)-i*i,s=e.radius*e.radius;if(n>s)return null;let a=Math.sqrt(s-n),o=i-a,l=i+a;return l<0?null:o<0?this.at(l,t):this.at(o,t)}intersectsSphere(e){return!(e.radius<0)&&this.distanceSqToPoint(e.center)<=e.radius*e.radius}distanceToPlane(e){let t=e.normal.dot(this.direction);if(t===0)return e.distanceToPoint(this.origin)===0?0:null;let i=-(this.origin.dot(e.normal)+e.constant)/t;return i>=0?i:null}intersectPlane(e,t){let i=this.distanceToPlane(e);return i===null?null:this.at(i,t)}intersectsPlane(e){let t=e.distanceToPoint(this.origin);return t===0?!0:e.normal.dot(this.direction)*t<0}intersectBox(e,t){let i,n,s,a,o,l,c=1/this.direction.x,h=1/this.direction.y,u=1/this.direction.z,p=this.origin;return c>=0?(i=(e.min.x-p.x)*c,n=(e.max.x-p.x)*c):(i=(e.max.x-p.x)*c,n=(e.min.x-p.x)*c),h>=0?(s=(e.min.y-p.y)*h,a=(e.max.y-p.y)*h):(s=(e.max.y-p.y)*h,a=(e.min.y-p.y)*h),i>a||s>n?null:((s>i||isNaN(i))&&(i=s),(a<n||isNaN(n))&&(n=a),u>=0?(o=(e.min.z-p.z)*u,l=(e.max.z-p.z)*u):(o=(e.max.z-p.z)*u,l=(e.min.z-p.z)*u),i>l||o>n?null:((o>i||i!=i)&&(i=o),(l<n||n!=n)&&(n=l),n<0?null:this.at(i>=0?i:n,t)))}intersectsBox(e){return this.intersectBox(e,un)!==null}intersectTriangle(e,t,i,n,s){Jc.subVectors(t,e),Ha.subVectors(i,e),$c.crossVectors(Jc,Ha);let a,o=this.direction.dot($c);if(o>0){if(n)return null;a=1}else{if(!(o<0))return null;a=-1,o=-o}Pn.subVectors(this.origin,e);let l=a*this.direction.dot(Ha.crossVectors(Pn,Ha));if(l<0)return null;let c=a*this.direction.dot(Jc.cross(Pn));if(c<0||l+c>o)return null;let h=-a*Pn.dot($c);return h<0?null:this.at(h/o,s)}applyMatrix4(e){return this.origin.applyMatrix4(e),this.direction.transformDirection(e),this}equals(e){return e.origin.equals(this.origin)&&e.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}},ks=class extends ir{constructor(e){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Oe(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Ki,this.combine=0,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(e)}copy(e){return super.copy(e),this.color.copy(e.color),this.map=e.map,this.lightMap=e.lightMap,this.lightMapIntensity=e.lightMapIntensity,this.aoMap=e.aoMap,this.aoMapIntensity=e.aoMapIntensity,this.specularMap=e.specularMap,this.alphaMap=e.alphaMap,this.envMap=e.envMap,this.envMapRotation.copy(e.envMapRotation),this.combine=e.combine,this.reflectivity=e.reflectivity,this.refractionRatio=e.refractionRatio,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.wireframeLinecap=e.wireframeLinecap,this.wireframeLinejoin=e.wireframeLinejoin,this.fog=e.fog,this}},ap=new Le,Jn=new nr,Wa=new Wt,op=new b,Xa=new b,ja=new b,qa=new b,Qc=new b,Ya=new b,lp=new b,Za=new b,qe=class extends Ht{constructor(e=new Ke,t=new ks){super(),this.isMesh=!0,this.type="Mesh",this.geometry=e,this.material=t,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(e,t){return super.copy(e,t),e.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=e.morphTargetInfluences.slice()),e.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},e.morphTargetDictionary)),this.material=Array.isArray(e.material)?e.material.slice():e.material,this.geometry=e.geometry,this}updateMorphTargets(){let e=this.geometry.morphAttributes,t=Object.keys(e);if(t.length>0){let i=e[t[0]];if(i!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let n=0,s=i.length;n<s;n++){let a=i[n].name||String(n);this.morphTargetInfluences.push(0),this.morphTargetDictionary[a]=n}}}}getVertexPosition(e,t){let i=this.geometry,n=i.attributes.position,s=i.morphAttributes.position,a=i.morphTargetsRelative;t.fromBufferAttribute(n,e);let o=this.morphTargetInfluences;if(s&&o){Ya.set(0,0,0);for(let l=0,c=s.length;l<c;l++){let h=o[l],u=s[l];h!==0&&(Qc.fromBufferAttribute(u,e),a?Ya.addScaledVector(Qc,h):Ya.addScaledVector(Qc.sub(t),h))}t.add(Ya)}return t}raycast(e,t){let i=this.geometry,n=this.material,s=this.matrixWorld;if(n!==void 0){if(i.boundingSphere===null&&i.computeBoundingSphere(),Wa.copy(i.boundingSphere),Wa.applyMatrix4(s),Jn.copy(e.ray).recast(e.near),Wa.containsPoint(Jn.origin)===!1&&(Jn.intersectSphere(Wa,op)===null||Jn.origin.distanceToSquared(op)>(e.far-e.near)**2))return;ap.copy(s).invert(),Jn.copy(e.ray).applyMatrix4(ap),i.boundingBox!==null&&Jn.intersectsBox(i.boundingBox)===!1||this._computeIntersections(e,t,Jn)}}_computeIntersections(e,t,i){let n,s=this.geometry,a=this.material,o=s.index,l=s.attributes.position,c=s.attributes.uv,h=s.attributes.uv1,u=s.attributes.normal,p=s.groups,d=s.drawRange;if(o!==null)if(Array.isArray(a))for(let m=0,f=p.length;m<f;m++){let x=p[m],g=a[x.materialIndex];for(let v=Math.max(x.start,d.start),_=Math.min(o.count,Math.min(x.start+x.count,d.start+d.count));v<_;v+=3)n=Ka(this,g,e,i,c,h,u,o.getX(v),o.getX(v+1),o.getX(v+2)),n&&(n.faceIndex=Math.floor(v/3),n.face.materialIndex=x.materialIndex,t.push(n))}else for(let m=Math.max(0,d.start),f=Math.min(o.count,d.start+d.count);m<f;m+=3)n=Ka(this,a,e,i,c,h,u,o.getX(m),o.getX(m+1),o.getX(m+2)),n&&(n.faceIndex=Math.floor(m/3),t.push(n));else if(l!==void 0)if(Array.isArray(a))for(let m=0,f=p.length;m<f;m++){let x=p[m],g=a[x.materialIndex];for(let v=Math.max(x.start,d.start),_=Math.min(l.count,Math.min(x.start+x.count,d.start+d.count));v<_;v+=3)n=Ka(this,g,e,i,c,h,u,v,v+1,v+2),n&&(n.faceIndex=Math.floor(v/3),n.face.materialIndex=x.materialIndex,t.push(n))}else for(let m=Math.max(0,d.start),f=Math.min(l.count,d.start+d.count);m<f;m+=3)n=Ka(this,a,e,i,c,h,u,m,m+1,m+2),n&&(n.faceIndex=Math.floor(m/3),t.push(n))}};function Ka(r,e,t,i,n,s,a,o,l,c){r.getVertexPosition(o,Xa),r.getVertexPosition(l,ja),r.getVertexPosition(c,qa);let h=(function(u,p,d,m,f,x,g,v){let _;if(_=p.side===1?m.intersectTriangle(g,x,f,!0,v):m.intersectTriangle(f,x,g,p.side===0,v),_===null)return null;Za.copy(v),Za.applyMatrix4(u.matrixWorld);let S=d.ray.origin.distanceTo(Za);return S<d.near||S>d.far?null:{distance:S,point:Za.clone(),object:u}})(r,e,t,i,Xa,ja,qa,lp);if(h){let u=new b;dn.getBarycoord(lp,Xa,ja,qa,u),n&&(h.uv=dn.getInterpolatedAttribute(n,o,l,c,u,new ne)),s&&(h.uv1=dn.getInterpolatedAttribute(s,o,l,c,u,new ne)),a&&(h.normal=dn.getInterpolatedAttribute(a,o,l,c,u,new b),h.normal.dot(i.direction)>0&&h.normal.multiplyScalar(-1));let p={a:o,b:l,c,normal:new b,materialIndex:0};dn.getNormal(Xa,ja,qa,p.normal),h.face=p,h.barycoord=u}return h}var ox=new nt,lx=new nt,cx=new nt,hx=new nt,ux=new Le,dx=new b,px=new Wt,fx=new Le,mx=new nr;var rr=class extends zt{constructor(e=null,t=1,i=1,n,s,a,o,l,c=1003,h=1003,u,p){super(null,a,o,l,c,h,n,s,u,p),this.isDataTexture=!0,this.image={data:e,width:t,height:i},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}},gx=new Le,vx=new Le;var Mi=class extends Qt{constructor(e,t,i,n=1){super(e,t,i),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=n}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}toJSON(){let e=super.toJSON();return e.meshPerAttribute=this.meshPerAttribute,e.isInstancedBufferAttribute=!0,e}},Vr=new Le,cp=new Le,Ja=[],hp=new yi,Lg=new Le,ws=new qe,As=new Wt,Gs=class extends qe{constructor(e,t,i){super(e,t),this.isInstancedMesh=!0,this.instanceMatrix=new Mi(new Float32Array(16*i),16),this.instanceColor=null,this.morphTexture=null,this.count=i,this.boundingBox=null,this.boundingSphere=null;for(let n=0;n<i;n++)this.setMatrixAt(n,Lg)}computeBoundingBox(){let e=this.geometry,t=this.count;this.boundingBox===null&&(this.boundingBox=new yi),e.boundingBox===null&&e.computeBoundingBox(),this.boundingBox.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Vr),hp.copy(e.boundingBox).applyMatrix4(Vr),this.boundingBox.union(hp)}computeBoundingSphere(){let e=this.geometry,t=this.count;this.boundingSphere===null&&(this.boundingSphere=new Wt),e.boundingSphere===null&&e.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let i=0;i<t;i++)this.getMatrixAt(i,Vr),As.copy(e.boundingSphere).applyMatrix4(Vr),this.boundingSphere.union(As)}copy(e,t){return super.copy(e,t),this.instanceMatrix.copy(e.instanceMatrix),e.morphTexture!==null&&(this.morphTexture=e.morphTexture.clone()),e.instanceColor!==null&&(this.instanceColor=e.instanceColor.clone()),this.count=e.count,e.boundingBox!==null&&(this.boundingBox=e.boundingBox.clone()),e.boundingSphere!==null&&(this.boundingSphere=e.boundingSphere.clone()),this}getColorAt(e,t){return this.instanceColor===null?t.setRGB(1,1,1):t.fromArray(this.instanceColor.array,3*e)}getMatrixAt(e,t){return t.fromArray(this.instanceMatrix.array,16*e)}getMorphAt(e,t){let i=t.morphTargetInfluences,n=this.morphTexture.source.data.data,s=e*(i.length+1)+1;for(let a=0;a<i.length;a++)i[a]=n[s+a]}raycast(e,t){let i=this.matrixWorld,n=this.count;if(ws.geometry=this.geometry,ws.material=this.material,ws.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),As.copy(this.boundingSphere),As.applyMatrix4(i),e.ray.intersectsSphere(As)!==!1))for(let s=0;s<n;s++){this.getMatrixAt(s,Vr),cp.multiplyMatrices(i,Vr),ws.matrixWorld=cp,ws.raycast(e,Ja);for(let a=0,o=Ja.length;a<o;a++){let l=Ja[a];l.instanceId=s,l.object=this,t.push(l)}Ja.length=0}}setColorAt(e,t){return this.instanceColor===null&&(this.instanceColor=new Mi(new Float32Array(3*this.instanceMatrix.count).fill(1),3)),t.toArray(this.instanceColor.array,3*e),this}setMatrixAt(e,t){return t.toArray(this.instanceMatrix.array,16*e),this}setMorphAt(e,t){let i=t.morphTargetInfluences,n=i.length+1;this.morphTexture===null&&(this.morphTexture=new rr(new Float32Array(n*this.count),n,this.count,fl,Si));let s=this.morphTexture.source.data.data,a=0;for(let c=0;c<i.length;c++)a+=i[c];let o=this.geometry.morphTargetsRelative?1:1-a,l=n*e;return s[l]=o,s.set(i,l+1),this}updateMorphTargets(){}dispose(){this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}},eh=new b,Dg=new b,Ug=new Ue,ji=class{constructor(e=new b(1,0,0),t=0){this.isPlane=!0,this.normal=e,this.constant=t}set(e,t){return this.normal.copy(e),this.constant=t,this}setComponents(e,t,i,n){return this.normal.set(e,t,i),this.constant=n,this}setFromNormalAndCoplanarPoint(e,t){return this.normal.copy(e),this.constant=-t.dot(this.normal),this}setFromCoplanarPoints(e,t,i){let n=eh.subVectors(i,t).cross(Dg.subVectors(e,t)).normalize();return this.setFromNormalAndCoplanarPoint(n,e),this}copy(e){return this.normal.copy(e.normal),this.constant=e.constant,this}normalize(){let e=1/this.normal.length();return this.normal.multiplyScalar(e),this.constant*=e,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(e){return this.normal.dot(e)+this.constant}distanceToSphere(e){return this.distanceToPoint(e.center)-e.radius}projectPoint(e,t){return t.copy(e).addScaledVector(this.normal,-this.distanceToPoint(e))}intersectLine(e,t,i=!0){let n=e.delta(eh),s=this.normal.dot(n);if(s===0)return this.distanceToPoint(e.start)===0?t.copy(e.start):null;let a=-(e.start.dot(this.normal)+this.constant)/s;return i===!0&&(a<0||a>1)?null:t.copy(e.start).addScaledVector(n,a)}intersectsLine(e){let t=this.distanceToPoint(e.start),i=this.distanceToPoint(e.end);return t<0&&i>0||i<0&&t>0}intersectsBox(e){return e.intersectsPlane(this)}intersectsSphere(e){return e.intersectsPlane(this)}coplanarPoint(e){return e.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(e,t){let i=t||Ug.getNormalMatrix(e),n=this.coplanarPoint(eh).applyMatrix4(e),s=this.normal.applyMatrix3(i).normalize();return this.constant=-n.dot(s),this}translate(e){return this.constant-=e.dot(this.normal),this}equals(e){return e.normal.equals(this.normal)&&e.constant===this.constant}clone(){return new this.constructor().copy(this)}},$n=new Wt,Ng=new ne(.5,.5),$a=new b,Li=class{constructor(e=new ji,t=new ji,i=new ji,n=new ji,s=new ji,a=new ji){this.planes=[e,t,i,n,s,a]}set(e,t,i,n,s,a){let o=this.planes;return o[0].copy(e),o[1].copy(t),o[2].copy(i),o[3].copy(n),o[4].copy(s),o[5].copy(a),this}copy(e){let t=this.planes;for(let i=0;i<6;i++)t[i].copy(e.planes[i]);return this}setFromProjectionMatrix(e,t=2e3,i=!1){let n=this.planes,s=e.elements,a=s[0],o=s[1],l=s[2],c=s[3],h=s[4],u=s[5],p=s[6],d=s[7],m=s[8],f=s[9],x=s[10],g=s[11],v=s[12],_=s[13],S=s[14],T=s[15];if(n[0].setComponents(c-a,d-h,g-m,T-v).normalize(),n[1].setComponents(c+a,d+h,g+m,T+v).normalize(),n[2].setComponents(c+o,d+u,g+f,T+_).normalize(),n[3].setComponents(c-o,d-u,g-f,T-_).normalize(),i)n[4].setComponents(l,p,x,S).normalize(),n[5].setComponents(c-l,d-p,g-x,T-S).normalize();else if(n[4].setComponents(c-l,d-p,g-x,T-S).normalize(),t===gn)n[5].setComponents(c+l,d+p,g+x,T+S).normalize();else{if(t!==jr)throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+t);n[5].setComponents(l,p,x,S).normalize()}return this}intersectsObject(e){if(e.boundingSphere!==void 0)e.boundingSphere===null&&e.computeBoundingSphere(),$n.copy(e.boundingSphere).applyMatrix4(e.matrixWorld);else{let t=e.geometry;t.boundingSphere===null&&t.computeBoundingSphere(),$n.copy(t.boundingSphere).applyMatrix4(e.matrixWorld)}return this.intersectsSphere($n)}intersectsSprite(e){$n.center.set(0,0,0);let t=Ng.distanceTo(e.center);return $n.radius=.7071067811865476+t,$n.applyMatrix4(e.matrixWorld),this.intersectsSphere($n)}intersectsSphere(e){let t=this.planes,i=e.center,n=-e.radius;for(let s=0;s<6;s++)if(t[s].distanceToPoint(i)<n)return!1;return!0}intersectsBox(e){let t=this.planes;for(let i=0;i<6;i++){let n=t[i];if($a.x=n.normal.x>0?e.max.x:e.min.x,$a.y=n.normal.y>0?e.max.y:e.min.y,$a.z=n.normal.z>0?e.max.z:e.min.z,n.distanceToPoint($a)<0)return!1}return!0}containsPoint(e){let t=this.planes;for(let i=0;i<6;i++)if(t[i].distanceToPoint(e)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}},up=new Le,vo=class r{constructor(){this.coordinateSystem=gn,this._frustums=[],this._count=0}setFromArrayCamera(e){let t=e.cameras,i=this._frustums;for(let n=0;n<t.length;n++){let s=t[n];up.multiplyMatrices(s.projectionMatrix,s.matrixWorldInverse),i[n]===void 0&&(i[n]=new Li),i[n].setFromProjectionMatrix(up,s.coordinateSystem,s.reversedDepth)}return this._count=t.length,this}intersectsObject(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsObject(e))return!0;return!1}intersectsSprite(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSprite(e))return!0;return!1}intersectsSphere(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsSphere(e))return!0;return!1}intersectsBox(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].intersectsBox(e))return!0;return!1}containsPoint(e){let t=this._frustums;for(let i=0;i<this._count;i++)if(t[i].containsPoint(e))return!0;return!1}copy(e){this.coordinateSystem=e.coordinateSystem;let t=this._frustums,i=e._frustums;for(let n=0;n<e._count;n++)t[n]===void 0&&(t[n]=new Li),t[n].copy(i[n]);return this._count=e._count,this}clone(){return new r().copy(this)}};var uh=class{constructor(){this.index=0,this.pool=[],this.list=[]}push(e,t,i,n){let s=this.pool,a=this.list;this.index>=s.length&&s.push({start:-1,count:-1,z:-1,index:-1});let o=s[this.index];a.push(o),this.index++,o.start=e,o.count=t,o.z=i,o.index=n}reset(){this.list.length=0,this.index=0}},xx=new Le,_x=new Oe(1,1,1),yx=new Li,Mx=new vo,Sx=new yi,bx=new Wt,Tx=new b,wx=new b,Ax=new b,Ex=new uh,Cx=new qe;var Rx=new b,Px=new b,Ix=new Le,Lx=new nr,Dx=new Wt,Ux=new b,Nx=new b;var Fx=new b,Ox=new b;var Bx=new Le,zx=new nr,kx=new Wt,Gx=new b;var Vs=class extends zt{constructor(e=[],t=301,i,n,s,a,o,l,c,h){super(e,t,i,n,s,a,o,l,c,h),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(e){this.image=e}},sr=class extends zt{constructor(e,t,i,n,s,a,o,l,c){super(e,t,i,n,s,a,o,l,c),this.isCanvasTexture=!0,this.needsUpdate=!0}};var vn=class extends zt{constructor(e,t,i=1014,n,s,a,o=1003,l=1003,c,h=1026,u=1){if(h!==zn&&h!==1027)throw new Error("THREE.DepthTexture: format must be either THREE.DepthFormat or THREE.DepthStencilFormat");super({width:e,height:t,depth:u},n,s,a,o,l,h,i,c),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(e){return super.copy(e),this.source=new Yr(Object.assign({},e.image)),this.compareFunction=e.compareFunction,this}toJSON(e){let t=super.toJSON(e);return this.compareFunction!==null&&(t.compareFunction=this.compareFunction),t}},xo=class extends vn{constructor(e,t=1014,i=301,n,s,a=1003,o=1003,l,c=1026){let h={width:e,height:e,depth:1},u=[h,h,h,h,h,h];super(e,e,t,i,n,s,a,o,l,c),this.image=u,this.isCubeDepthTexture=!0,this.isCubeTexture=!0}get images(){return this.image}set images(e){this.image=e}},Hs=class extends zt{constructor(e=null){super(),this.sourceTexture=e,this.isExternalTexture=!0}copy(e){return super.copy(e),this.sourceTexture=e.sourceTexture,this}},ar=class r extends Ke{constructor(e=1,t=1,i=1,n=1,s=1,a=1){super(),this.type="BoxGeometry",this.parameters={width:e,height:t,depth:i,widthSegments:n,heightSegments:s,depthSegments:a};let o=this;n=Math.floor(n),s=Math.floor(s),a=Math.floor(a);let l=[],c=[],h=[],u=[],p=0,d=0;function m(f,x,g,v,_,S,T,y,E,D,L){let I=S/E,B=T/D,O=S/2,j=T/2,H=y/2,z=E+1,W=D+1,X=0,$=0,he=new b;for(let we=0;we<W;we++){let ge=we*B-j;for(let ye=0;ye<z;ye++){let ie=ye*I-O;he[f]=ie*v,he[x]=ge*_,he[g]=H,c.push(he.x,he.y,he.z),he[f]=0,he[x]=0,he[g]=y>0?1:-1,h.push(he.x,he.y,he.z),u.push(ye/E),u.push(1-we/D),X+=1}}for(let we=0;we<D;we++)for(let ge=0;ge<E;ge++){let ye=p+ge+z*we,ie=p+ge+z*(we+1),ue=p+(ge+1)+z*(we+1),le=p+(ge+1)+z*we;l.push(ye,ie,le),l.push(ie,ue,le),$+=6}o.addGroup(d,$,L),d+=$,p+=X}m("z","y","x",-1,-1,i,t,e,a,s,0),m("z","y","x",1,-1,i,t,-e,a,s,1),m("x","z","y",1,1,e,i,t,n,a,2),m("x","z","y",1,-1,e,i,-t,n,a,3),m("x","y","z",1,-1,e,t,i,n,s,4),m("x","y","z",-1,-1,e,t,-i,n,s,5),this.setIndex(l),this.setAttribute("position",new _e(c,3)),this.setAttribute("normal",new _e(h,3)),this.setAttribute("uv",new _e(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.width,e.height,e.depth,e.widthSegments,e.heightSegments,e.depthSegments)}},_o=class r extends Ke{constructor(e=1,t=1,i=4,n=8,s=1){super(),this.type="CapsuleGeometry",this.parameters={radius:e,height:t,capSegments:i,radialSegments:n,heightSegments:s},t=Math.max(0,t),i=Math.max(1,Math.floor(i)),n=Math.max(3,Math.floor(n)),s=Math.max(1,Math.floor(s));let a=[],o=[],l=[],c=[],h=t/2,u=Math.PI/2*e,p=t,d=2*u+p,m=2*i+s,f=n+1,x=new b,g=new b;for(let v=0;v<=m;v++){let _=0,S=0,T=0,y=0;if(v<=i){let L=v/i,I=L*Math.PI/2;S=-h-e*Math.cos(I),T=e*Math.sin(I),y=-e*Math.cos(I),_=L*u}else if(v<=i+s){let L=(v-i)/s;S=L*t-h,T=e,y=0,_=u+L*p}else{let L=(v-i-s)/i,I=L*Math.PI/2;S=h+e*Math.sin(I),T=e*Math.cos(I),y=e*Math.sin(I),_=u+p+L*u}let E=Math.max(0,Math.min(1,_/d)),D=0;v===0?D=.5/n:v===m&&(D=-.5/n);for(let L=0;L<=n;L++){let I=L/n,B=I*Math.PI*2,O=Math.sin(B),j=Math.cos(B);g.x=-T*j,g.y=S,g.z=T*O,o.push(g.x,g.y,g.z),x.set(-T*j,y,T*O),x.normalize(),l.push(x.x,x.y,x.z),c.push(I+D,E)}if(v>0){let L=(v-1)*f;for(let I=0;I<n;I++){let B=L+I,O=L+I+1,j=v*f+I,H=v*f+I+1;a.push(B,O,j),a.push(O,H,j)}}}this.setIndex(a),this.setAttribute("position",new _e(o,3)),this.setAttribute("normal",new _e(l,3)),this.setAttribute("uv",new _e(c,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.radius,e.height,e.capSegments,e.radialSegments,e.heightSegments)}},yo=class r extends Ke{constructor(e=1,t=32,i=0,n=2*Math.PI){super(),this.type="CircleGeometry",this.parameters={radius:e,segments:t,thetaStart:i,thetaLength:n},t=Math.max(3,t);let s=[],a=[],o=[],l=[],c=new b,h=new ne;a.push(0,0,0),o.push(0,0,1),l.push(.5,.5);for(let u=0,p=3;u<=t;u++,p+=3){let d=i+u/t*n;c.x=e*Math.cos(d),c.y=e*Math.sin(d),a.push(c.x,c.y,c.z),o.push(0,0,1),h.x=(a[p]/e+1)/2,h.y=(a[p+1]/e+1)/2,l.push(h.x,h.y)}for(let u=1;u<=t;u++)s.push(u,u+1,0);this.setIndex(s),this.setAttribute("position",new _e(a,3)),this.setAttribute("normal",new _e(o,3)),this.setAttribute("uv",new _e(l,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.radius,e.segments,e.thetaStart,e.thetaLength)}},Ws=class r extends Ke{constructor(e=1,t=1,i=1,n=32,s=1,a=!1,o=0,l=2*Math.PI){super(),this.type="CylinderGeometry",this.parameters={radiusTop:e,radiusBottom:t,height:i,radialSegments:n,heightSegments:s,openEnded:a,thetaStart:o,thetaLength:l};let c=this;n=Math.floor(n),s=Math.floor(s);let h=[],u=[],p=[],d=[],m=0,f=[],x=i/2,g=0;function v(_){let S=m,T=new ne,y=new b,E=0,D=_===!0?e:t,L=_===!0?1:-1;for(let B=1;B<=n;B++)u.push(0,x*L,0),p.push(0,L,0),d.push(.5,.5),m++;let I=m;for(let B=0;B<=n;B++){let O=B/n*l+o,j=Math.cos(O),H=Math.sin(O);y.x=D*H,y.y=x*L,y.z=D*j,u.push(y.x,y.y,y.z),p.push(0,L,0),T.x=.5*j+.5,T.y=.5*H*L+.5,d.push(T.x,T.y),m++}for(let B=0;B<n;B++){let O=S+B,j=I+B;_===!0?h.push(j,j+1,O):h.push(j+1,j,O),E+=3}c.addGroup(g,E,_===!0?1:2),g+=E}(function(){let _=new b,S=new b,T=0,y=(t-e)/i;for(let E=0;E<=s;E++){let D=[],L=E/s,I=L*(t-e)+e;for(let B=0;B<=n;B++){let O=B/n,j=O*l+o,H=Math.sin(j),z=Math.cos(j);S.x=I*H,S.y=-L*i+x,S.z=I*z,u.push(S.x,S.y,S.z),_.set(H,y,z).normalize(),p.push(_.x,_.y,_.z),d.push(O,1-L),D.push(m++)}f.push(D)}for(let E=0;E<n;E++)for(let D=0;D<s;D++){let L=f[D][E],I=f[D+1][E],B=f[D+1][E+1],O=f[D][E+1];(e>0||D!==0)&&(h.push(L,I,O),T+=3),(t>0||D!==s-1)&&(h.push(I,B,O),T+=3)}c.addGroup(g,T,0),g+=T})(),a===!1&&(e>0&&v(!0),t>0&&v(!1)),this.setIndex(h),this.setAttribute("position",new _e(u,3)),this.setAttribute("normal",new _e(p,3)),this.setAttribute("uv",new _e(d,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.radiusTop,e.radiusBottom,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Mo=class r extends Ws{constructor(e=1,t=1,i=32,n=1,s=!1,a=0,o=2*Math.PI){super(0,e,t,i,n,s,a,o),this.type="ConeGeometry",this.parameters={radius:e,height:t,radialSegments:i,heightSegments:n,openEnded:s,thetaStart:a,thetaLength:o}}static fromJSON(e){return new r(e.radius,e.height,e.radialSegments,e.heightSegments,e.openEnded,e.thetaStart,e.thetaLength)}},Fn=class r extends Ke{constructor(e=[],t=[],i=1,n=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:e,indices:t,radius:i,detail:n};let s=[],a=[];function o(d,m,f,x){let g=x+1,v=[];for(let _=0;_<=g;_++){v[_]=[];let S=d.clone().lerp(f,_/g),T=m.clone().lerp(f,_/g),y=g-_;for(let E=0;E<=y;E++)v[_][E]=E===0&&_===g?S:S.clone().lerp(T,E/y)}for(let _=0;_<g;_++)for(let S=0;S<2*(g-_)-1;S++){let T=Math.floor(S/2);S%2==0?(l(v[_][T+1]),l(v[_+1][T]),l(v[_][T])):(l(v[_][T+1]),l(v[_+1][T+1]),l(v[_+1][T]))}}function l(d){s.push(d.x,d.y,d.z)}function c(d,m){let f=3*d;m.x=e[f+0],m.y=e[f+1],m.z=e[f+2]}function h(d,m,f,x){x<0&&d.x===1&&(a[m]=d.x-1),f.x===0&&f.z===0&&(a[m]=x/2/Math.PI+.5)}function u(d){return Math.atan2(d.z,-d.x)}function p(d){return Math.atan2(-d.y,Math.sqrt(d.x*d.x+d.z*d.z))}(function(d){let m=new b,f=new b,x=new b;for(let g=0;g<t.length;g+=3)c(t[g+0],m),c(t[g+1],f),c(t[g+2],x),o(m,f,x,d)})(n),(function(d){let m=new b;for(let f=0;f<s.length;f+=3)m.x=s[f+0],m.y=s[f+1],m.z=s[f+2],m.normalize().multiplyScalar(d),s[f+0]=m.x,s[f+1]=m.y,s[f+2]=m.z})(i),(function(){let d=new b;for(let m=0;m<s.length;m+=3){d.x=s[m+0],d.y=s[m+1],d.z=s[m+2];let f=u(d)/2/Math.PI+.5,x=p(d)/Math.PI+.5;a.push(f,1-x)}(function(){let m=new b,f=new b,x=new b,g=new b,v=new ne,_=new ne,S=new ne;for(let T=0,y=0;T<s.length;T+=9,y+=6){m.set(s[T+0],s[T+1],s[T+2]),f.set(s[T+3],s[T+4],s[T+5]),x.set(s[T+6],s[T+7],s[T+8]),v.set(a[y+0],a[y+1]),_.set(a[y+2],a[y+3]),S.set(a[y+4],a[y+5]),g.copy(m).add(f).add(x).divideScalar(3);let E=u(g);h(v,y+0,m,E),h(_,y+2,f,E),h(S,y+4,x,E)}})(),(function(){for(let m=0;m<a.length;m+=6){let f=a[m+0],x=a[m+2],g=a[m+4],v=Math.max(f,x,g),_=Math.min(f,x,g);v>.9&&_<.1&&(f<.2&&(a[m+0]+=1),x<.2&&(a[m+2]+=1),g<.2&&(a[m+4]+=1))}})()})(),this.setAttribute("position",new _e(s,3)),this.setAttribute("normal",new _e(s.slice(),3)),this.setAttribute("uv",new _e(a,2)),n===0?this.computeVertexNormals():this.normalizeNormals()}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.vertices,e.indices,e.radius,e.detail)}},So=class r extends Fn{constructor(e=1,t=0){let i=(1+Math.sqrt(5))/2,n=1/i;super([-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-n,-i,0,-n,i,0,n,-i,0,n,i,-n,-i,0,-n,i,0,n,-i,0,n,i,0,-i,0,-n,i,0,-n,-i,0,n,i,0,n],[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9],e,t),this.type="DodecahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new r(e.radius,e.detail)}},Qa=new b,eo=new b,th=new b,to=new dn,bo=class extends Ke{constructor(e=null,t=1){if(super(),this.type="EdgesGeometry",this.parameters={geometry:e,thresholdAngle:t},e!==null){let n=Math.pow(10,4),s=Math.cos(lo*t),a=e.getIndex(),o=e.getAttribute("position"),l=a?a.count:o.count,c=[0,0,0],h=["a","b","c"],u=new Array(3),p={},d=[];for(let m=0;m<l;m+=3){a?(c[0]=a.getX(m),c[1]=a.getX(m+1),c[2]=a.getX(m+2)):(c[0]=m,c[1]=m+1,c[2]=m+2);let{a:f,b:x,c:g}=to;if(f.fromBufferAttribute(o,c[0]),x.fromBufferAttribute(o,c[1]),g.fromBufferAttribute(o,c[2]),to.getNormal(th),u[0]=`${Math.round(f.x*n)},${Math.round(f.y*n)},${Math.round(f.z*n)}`,u[1]=`${Math.round(x.x*n)},${Math.round(x.y*n)},${Math.round(x.z*n)}`,u[2]=`${Math.round(g.x*n)},${Math.round(g.y*n)},${Math.round(g.z*n)}`,u[0]!==u[1]&&u[1]!==u[2]&&u[2]!==u[0])for(let v=0;v<3;v++){let _=(v+1)%3,S=u[v],T=u[_],y=to[h[v]],E=to[h[_]],D=`${S}_${T}`,L=`${T}_${S}`;L in p&&p[L]?(th.dot(p[L].normal)<=s&&(d.push(y.x,y.y,y.z),d.push(E.x,E.y,E.z)),p[L]=null):D in p||(p[D]={index0:c[v],index1:c[_],normal:th.clone()})}}for(let m in p)if(p[m]){let{index0:f,index1:x}=p[m];Qa.fromBufferAttribute(o,f),eo.fromBufferAttribute(o,x),d.push(Qa.x,Qa.y,Qa.z),d.push(eo.x,eo.y,eo.z)}this.setAttribute("position",new _e(d,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}},ui=class{constructor(){this.type="Curve",this.arcLengthDivisions=200,this.needsUpdate=!1,this.cacheArcLengths=null}getPoint(){Ae("Curve: .getPoint() not implemented.")}getPointAt(e,t){let i=this.getUtoTmapping(e);return this.getPoint(i,t)}getPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return t}getSpacedPoints(e=5){let t=[];for(let i=0;i<=e;i++)t.push(this.getPointAt(i/e));return t}getLength(){let e=this.getLengths();return e[e.length-1]}getLengths(e=this.arcLengthDivisions){if(this.cacheArcLengths&&this.cacheArcLengths.length===e+1&&!this.needsUpdate)return this.cacheArcLengths;this.needsUpdate=!1;let t=[],i,n=this.getPoint(0),s=0;t.push(0);for(let a=1;a<=e;a++)i=this.getPoint(a/e),s+=i.distanceTo(n),t.push(s),n=i;return this.cacheArcLengths=t,t}updateArcLengths(){this.needsUpdate=!0,this.getLengths()}getUtoTmapping(e,t=null){let i=this.getLengths(),n=0,s=i.length,a;a=t||e*i[s-1];let o,l=0,c=s-1;for(;l<=c;)if(n=Math.floor(l+(c-l)/2),o=i[n]-a,o<0)l=n+1;else{if(!(o>0)){c=n;break}c=n-1}if(n=c,i[n]===a)return n/(s-1);let h=i[n];return(n+(a-h)/(i[n+1]-h))/(s-1)}getTangent(e,t){let n=e-1e-4,s=e+1e-4;n<0&&(n=0),s>1&&(s=1);let a=this.getPoint(n),o=this.getPoint(s),l=t||(a.isVector2?new ne:new b);return l.copy(o).sub(a).normalize(),l}getTangentAt(e,t){let i=this.getUtoTmapping(e);return this.getTangent(i,t)}computeFrenetFrames(e,t=!1){let i=new b,n=[],s=[],a=[],o=new b,l=new Le;for(let d=0;d<=e;d++){let m=d/e;n[d]=this.getTangentAt(m,new b)}s[0]=new b,a[0]=new b;let c=Number.MAX_VALUE,h=Math.abs(n[0].x),u=Math.abs(n[0].y),p=Math.abs(n[0].z);h<=c&&(c=h,i.set(1,0,0)),u<=c&&(c=u,i.set(0,1,0)),p<=c&&i.set(0,0,1),o.crossVectors(n[0],i).normalize(),s[0].crossVectors(n[0],o),a[0].crossVectors(n[0],s[0]);for(let d=1;d<=e;d++){if(s[d]=s[d-1].clone(),a[d]=a[d-1].clone(),o.crossVectors(n[d-1],n[d]),o.length()>Number.EPSILON){o.normalize();let m=Math.acos(ke(n[d-1].dot(n[d]),-1,1));s[d].applyMatrix4(l.makeRotationAxis(o,m))}a[d].crossVectors(n[d],s[d])}if(t===!0){let d=Math.acos(ke(s[0].dot(s[e]),-1,1));d/=e,n[0].dot(o.crossVectors(s[0],s[e]))>0&&(d=-d);for(let m=1;m<=e;m++)s[m].applyMatrix4(l.makeRotationAxis(n[m],d*m)),a[m].crossVectors(n[m],s[m])}return{tangents:n,normals:s,binormals:a}}clone(){return new this.constructor().copy(this)}copy(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}toJSON(){let e={metadata:{version:4.7,type:"Curve",generator:"Curve.toJSON"}};return e.arcLengthDivisions=this.arcLengthDivisions,e.type=this.type,e}fromJSON(e){return this.arcLengthDivisions=e.arcLengthDivisions,this}},Kr=class extends ui{constructor(e=0,t=0,i=1,n=1,s=0,a=2*Math.PI,o=!1,l=0){super(),this.isEllipseCurve=!0,this.type="EllipseCurve",this.aX=e,this.aY=t,this.xRadius=i,this.yRadius=n,this.aStartAngle=s,this.aEndAngle=a,this.aClockwise=o,this.aRotation=l}getPoint(e,t=new ne){let i=t,n=2*Math.PI,s=this.aEndAngle-this.aStartAngle,a=Math.abs(s)<Number.EPSILON;for(;s<0;)s+=n;for(;s>n;)s-=n;s<Number.EPSILON&&(s=a?0:n),this.aClockwise!==!0||a||(s===n?s=-n:s-=n);let o=this.aStartAngle+e*s,l=this.aX+this.xRadius*Math.cos(o),c=this.aY+this.yRadius*Math.sin(o);if(this.aRotation!==0){let h=Math.cos(this.aRotation),u=Math.sin(this.aRotation),p=l-this.aX,d=c-this.aY;l=p*h-d*u+this.aX,c=p*u+d*h+this.aY}return i.set(l,c)}copy(e){return super.copy(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}toJSON(){let e=super.toJSON();return e.aX=this.aX,e.aY=this.aY,e.xRadius=this.xRadius,e.yRadius=this.yRadius,e.aStartAngle=this.aStartAngle,e.aEndAngle=this.aEndAngle,e.aClockwise=this.aClockwise,e.aRotation=this.aRotation,e}fromJSON(e){return super.fromJSON(e),this.aX=e.aX,this.aY=e.aY,this.xRadius=e.xRadius,this.yRadius=e.yRadius,this.aStartAngle=e.aStartAngle,this.aEndAngle=e.aEndAngle,this.aClockwise=e.aClockwise,this.aRotation=e.aRotation,this}},To=class extends Kr{constructor(e,t,i,n,s,a){super(e,t,i,i,n,s,a),this.isArcCurve=!0,this.type="ArcCurve"}};function yu(){let r=0,e=0,t=0,i=0;function n(s,a,o,l){r=s,e=o,t=-3*s+3*a-2*o-l,i=2*s-2*a+o+l}return{initCatmullRom:function(s,a,o,l,c){n(a,o,c*(o-s),c*(l-a))},initNonuniformCatmullRom:function(s,a,o,l,c,h,u){let p=(a-s)/c-(o-s)/(c+h)+(o-a)/h,d=(o-a)/h-(l-a)/(h+u)+(l-o)/u;p*=h,d*=h,n(a,o,p,d)},calc:function(s){let a=s*s;return r+e*s+t*a+i*(a*s)}}}var dp=new b,pp=new b,ih=new yu,nh=new yu,rh=new yu,wo=class extends ui{constructor(e=[],t=!1,i="centripetal",n=.5){super(),this.isCatmullRomCurve3=!0,this.type="CatmullRomCurve3",this.points=e,this.closed=t,this.curveType=i,this.tension=n}getPoint(e,t=new b){let i=t,n=this.points,s=n.length,a=(s-(this.closed?0:1))*e,o,l,c=Math.floor(a),h=a-c;this.closed?c+=c>0?0:(Math.floor(Math.abs(c)/s)+1)*s:h===0&&c===s-1&&(c=s-2,h=1),this.closed||c>0?o=n[(c-1)%s]:(pp.subVectors(n[0],n[1]).add(n[0]),o=pp);let u=n[c%s],p=n[(c+1)%s];if(this.closed||c+2<s?l=n[(c+2)%s]:(dp.subVectors(n[s-1],n[s-2]).add(n[s-1]),l=dp),this.curveType==="centripetal"||this.curveType==="chordal"){let d=this.curveType==="chordal"?.5:.25,m=Math.pow(o.distanceToSquared(u),d),f=Math.pow(u.distanceToSquared(p),d),x=Math.pow(p.distanceToSquared(l),d);f<1e-4&&(f=1),m<1e-4&&(m=f),x<1e-4&&(x=f),ih.initNonuniformCatmullRom(o.x,u.x,p.x,l.x,m,f,x),nh.initNonuniformCatmullRom(o.y,u.y,p.y,l.y,m,f,x),rh.initNonuniformCatmullRom(o.z,u.z,p.z,l.z,m,f,x)}else this.curveType==="catmullrom"&&(ih.initCatmullRom(o.x,u.x,p.x,l.x,this.tension),nh.initCatmullRom(o.y,u.y,p.y,l.y,this.tension),rh.initCatmullRom(o.z,u.z,p.z,l.z,this.tension));return i.set(ih.calc(h),nh.calc(h),rh.calc(h)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let n=e.points[t];this.points.push(n.clone())}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let n=this.points[t];e.points.push(n.toArray())}return e.closed=this.closed,e.curveType=this.curveType,e.tension=this.tension,e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let n=e.points[t];this.points.push(new b().fromArray(n))}return this.closed=e.closed,this.curveType=e.curveType,this.tension=e.tension,this}};function fp(r,e,t,i,n){let s=.5*(i-e),a=.5*(n-t),o=r*r;return(2*t-2*i+s+a)*(r*o)+(-3*t+3*i-2*s-a)*o+s*r+t}function Cs(r,e,t,i){return(function(n,s){let a=1-n;return a*a*s})(r,e)+(function(n,s){return 2*(1-n)*n*s})(r,t)+(function(n,s){return n*n*s})(r,i)}function Rs(r,e,t,i,n){return(function(s,a){let o=1-s;return o*o*o*a})(r,e)+(function(s,a){let o=1-s;return 3*o*o*s*a})(r,t)+(function(s,a){return 3*(1-s)*s*s*a})(r,i)+(function(s,a){return s*s*s*a})(r,n)}var Xs=class extends ui{constructor(e=new ne,t=new ne,i=new ne,n=new ne){super(),this.isCubicBezierCurve=!0,this.type="CubicBezierCurve",this.v0=e,this.v1=t,this.v2=i,this.v3=n}getPoint(e,t=new ne){let i=t,n=this.v0,s=this.v1,a=this.v2,o=this.v3;return i.set(Rs(e,n.x,s.x,a.x,o.x),Rs(e,n.y,s.y,a.y,o.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},Ao=class extends ui{constructor(e=new b,t=new b,i=new b,n=new b){super(),this.isCubicBezierCurve3=!0,this.type="CubicBezierCurve3",this.v0=e,this.v1=t,this.v2=i,this.v3=n}getPoint(e,t=new b){let i=t,n=this.v0,s=this.v1,a=this.v2,o=this.v3;return i.set(Rs(e,n.x,s.x,a.x,o.x),Rs(e,n.y,s.y,a.y,o.y),Rs(e,n.z,s.z,a.z,o.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this.v3.copy(e.v3),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e.v3=this.v3.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this.v3.fromArray(e.v3),this}},js=class extends ui{constructor(e=new ne,t=new ne){super(),this.isLineCurve=!0,this.type="LineCurve",this.v1=e,this.v2=t}getPoint(e,t=new ne){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new ne){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Eo=class extends ui{constructor(e=new b,t=new b){super(),this.isLineCurve3=!0,this.type="LineCurve3",this.v1=e,this.v2=t}getPoint(e,t=new b){let i=t;return e===1?i.copy(this.v2):(i.copy(this.v2).sub(this.v1),i.multiplyScalar(e).add(this.v1)),i}getPointAt(e,t){return this.getPoint(e,t)}getTangent(e,t=new b){return t.subVectors(this.v2,this.v1).normalize()}getTangentAt(e,t){return this.getTangent(e,t)}copy(e){return super.copy(e),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},qs=class extends ui{constructor(e=new ne,t=new ne,i=new ne){super(),this.isQuadraticBezierCurve=!0,this.type="QuadraticBezierCurve",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new ne){let i=t,n=this.v0,s=this.v1,a=this.v2;return i.set(Cs(e,n.x,s.x,a.x),Cs(e,n.y,s.y,a.y)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Ys=class extends ui{constructor(e=new b,t=new b,i=new b){super(),this.isQuadraticBezierCurve3=!0,this.type="QuadraticBezierCurve3",this.v0=e,this.v1=t,this.v2=i}getPoint(e,t=new b){let i=t,n=this.v0,s=this.v1,a=this.v2;return i.set(Cs(e,n.x,s.x,a.x),Cs(e,n.y,s.y,a.y),Cs(e,n.z,s.z,a.z)),i}copy(e){return super.copy(e),this.v0.copy(e.v0),this.v1.copy(e.v1),this.v2.copy(e.v2),this}toJSON(){let e=super.toJSON();return e.v0=this.v0.toArray(),e.v1=this.v1.toArray(),e.v2=this.v2.toArray(),e}fromJSON(e){return super.fromJSON(e),this.v0.fromArray(e.v0),this.v1.fromArray(e.v1),this.v2.fromArray(e.v2),this}},Zs=class extends ui{constructor(e=[]){super(),this.isSplineCurve=!0,this.type="SplineCurve",this.points=e}getPoint(e,t=new ne){let i=t,n=this.points,s=(n.length-1)*e,a=Math.floor(s),o=s-a,l=n[a===0?a:a-1],c=n[a],h=n[a>n.length-2?n.length-1:a+1],u=n[a>n.length-3?n.length-1:a+2];return i.set(fp(o,l.x,c.x,h.x,u.x),fp(o,l.y,c.y,h.y,u.y)),i}copy(e){super.copy(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let n=e.points[t];this.points.push(n.clone())}return this}toJSON(){let e=super.toJSON();e.points=[];for(let t=0,i=this.points.length;t<i;t++){let n=this.points[t];e.points.push(n.toArray())}return e}fromJSON(e){super.fromJSON(e),this.points=[];for(let t=0,i=e.points.length;t<i;t++){let n=e.points[t];this.points.push(new ne().fromArray(n))}return this}},Co=Object.freeze({__proto__:null,ArcCurve:To,CatmullRomCurve3:wo,CubicBezierCurve:Xs,CubicBezierCurve3:Ao,EllipseCurve:Kr,LineCurve:js,LineCurve3:Eo,QuadraticBezierCurve:qs,QuadraticBezierCurve3:Ys,SplineCurve:Zs}),Ro=class extends ui{constructor(){super(),this.type="CurvePath",this.curves=[],this.autoClose=!1}add(e){this.curves.push(e)}closePath(){let e=this.curves[0].getPoint(0),t=this.curves[this.curves.length-1].getPoint(1);if(!e.equals(t)){let i=e.isVector2===!0?"LineCurve":"LineCurve3";this.curves.push(new Co[i](t,e))}return this}getPoint(e,t){let i=e*this.getLength(),n=this.getCurveLengths(),s=0;for(;s<n.length;){if(n[s]>=i){let a=n[s]-i,o=this.curves[s],l=o.getLength(),c=l===0?0:1-a/l;return o.getPointAt(c,t)}s++}return null}getLength(){let e=this.getCurveLengths();return e[e.length-1]}updateArcLengths(){this.needsUpdate=!0,this.cacheLengths=null,this.getCurveLengths()}getCurveLengths(){if(this.cacheLengths&&this.cacheLengths.length===this.curves.length)return this.cacheLengths;let e=[],t=0;for(let i=0,n=this.curves.length;i<n;i++)t+=this.curves[i].getLength(),e.push(t);return this.cacheLengths=e,e}getSpacedPoints(e=40){let t=[];for(let i=0;i<=e;i++)t.push(this.getPoint(i/e));return this.autoClose&&t.push(t[0]),t}getPoints(e=12){let t=[],i;for(let n=0,s=this.curves;n<s.length;n++){let a=s[n],o=a.isEllipseCurve?2*e:a.isLineCurve||a.isLineCurve3?1:a.isSplineCurve?e*a.points.length:e,l=a.getPoints(o);for(let c=0;c<l.length;c++){let h=l[c];i&&i.equals(h)||(t.push(h),i=h)}}return this.autoClose&&t.length>1&&!t[t.length-1].equals(t[0])&&t.push(t[0]),t}copy(e){super.copy(e),this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let n=e.curves[t];this.curves.push(n.clone())}return this.autoClose=e.autoClose,this}toJSON(){let e=super.toJSON();e.autoClose=this.autoClose,e.curves=[];for(let t=0,i=this.curves.length;t<i;t++){let n=this.curves[t];e.curves.push(n.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.autoClose=e.autoClose,this.curves=[];for(let t=0,i=e.curves.length;t<i;t++){let n=e.curves[t];this.curves.push(new Co[n.type]().fromJSON(n))}return this}},Ks=class extends Ro{constructor(e){super(),this.type="Path",this.currentPoint=new ne,e&&this.setFromPoints(e)}setFromPoints(e){this.moveTo(e[0].x,e[0].y);for(let t=1,i=e.length;t<i;t++)this.lineTo(e[t].x,e[t].y);return this}moveTo(e,t){return this.currentPoint.set(e,t),this}lineTo(e,t){let i=new js(this.currentPoint.clone(),new ne(e,t));return this.curves.push(i),this.currentPoint.set(e,t),this}quadraticCurveTo(e,t,i,n){let s=new qs(this.currentPoint.clone(),new ne(e,t),new ne(i,n));return this.curves.push(s),this.currentPoint.set(i,n),this}bezierCurveTo(e,t,i,n,s,a){let o=new Xs(this.currentPoint.clone(),new ne(e,t),new ne(i,n),new ne(s,a));return this.curves.push(o),this.currentPoint.set(s,a),this}splineThru(e){let t=[this.currentPoint.clone()].concat(e),i=new Zs(t);return this.curves.push(i),this.currentPoint.copy(e[e.length-1]),this}arc(e,t,i,n,s,a){let o=this.currentPoint.x,l=this.currentPoint.y;return this.absarc(e+o,t+l,i,n,s,a),this}absarc(e,t,i,n,s,a){return this.absellipse(e,t,i,i,n,s,a),this}ellipse(e,t,i,n,s,a,o,l){let c=this.currentPoint.x,h=this.currentPoint.y;return this.absellipse(e+c,t+h,i,n,s,a,o,l),this}absellipse(e,t,i,n,s,a,o,l){let c=new Kr(e,t,i,n,s,a,o,l);if(this.curves.length>0){let u=c.getPoint(0);u.equals(this.currentPoint)||this.lineTo(u.x,u.y)}this.curves.push(c);let h=c.getPoint(1);return this.currentPoint.copy(h),this}copy(e){return super.copy(e),this.currentPoint.copy(e.currentPoint),this}toJSON(){let e=super.toJSON();return e.currentPoint=this.currentPoint.toArray(),e}fromJSON(e){return super.fromJSON(e),this.currentPoint.fromArray(e.currentPoint),this}},Js=class extends Ks{constructor(e){super(e),this.uuid=fn(),this.type="Shape",this.holes=[]}getPointsHoles(e){let t=[];for(let i=0,n=this.holes.length;i<n;i++)t[i]=this.holes[i].getPoints(e);return t}extractPoints(e){return{shape:this.getPoints(e),holes:this.getPointsHoles(e)}}copy(e){super.copy(e),this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let n=e.holes[t];this.holes.push(n.clone())}return this}toJSON(){let e=super.toJSON();e.uuid=this.uuid,e.holes=[];for(let t=0,i=this.holes.length;t<i;t++){let n=this.holes[t];e.holes.push(n.toJSON())}return e}fromJSON(e){super.fromJSON(e),this.uuid=e.uuid,this.holes=[];for(let t=0,i=e.holes.length;t<i;t++){let n=e.holes[t];this.holes.push(new Ks().fromJSON(n))}return this}};function Fg(r,e,t=2){let i=e&&e.length,n=i?e[0]*t:r.length,s=mp(r,0,n,t,!0),a=[];if(!s||s.next===s.prev)return a;let o,l,c;if(i&&(s=(function(h,u,p,d){let m=[];for(let f=0,x=u.length;f<x;f++){let g=mp(h,u[f]*d,f<x-1?u[f+1]*d:h.length,d,!1);g===g.next&&(g.steiner=!0),m.push(Wg(g))}m.sort(Gg);for(let f=0;f<m.length;f++)p=Vg(m[f],p);return p})(r,e,s,t)),r.length>80*t){o=r[0],l=r[1];let h=o,u=l;for(let p=t;p<n;p+=t){let d=r[p],m=r[p+1];d<o&&(o=d),m<l&&(l=m),d>h&&(h=d),m>u&&(u=m)}c=Math.max(h-o,u-l),c=c!==0?32767/c:0}return $s(s,a,t,o,l,c,0),a}function mp(r,e,t,i,n){let s;if(n===(function(a,o,l,c){let h=0;for(let u=o,p=l-c;u<l;u+=c)h+=(a[p]-a[u])*(a[u+1]+a[p+1]),p=u;return h})(r,e,t,i)>0)for(let a=e;a<t;a+=i)s=gp(a/i|0,r[a],r[a+1],s);else for(let a=t-i;a>=e;a-=i)s=gp(a/i|0,r[a],r[a+1],s);return s&&Jr(s,s.next)&&(ea(s),s=s.next),s}function or(r,e){if(!r)return r;e||(e=r);let t,i=r;do if(t=!1,i.steiner||!Jr(i,i.next)&&gt(i.prev,i,i.next)!==0)i=i.next;else{if(ea(i),i=e=i.prev,i===i.next)break;t=!0}while(t||i!==e);return e}function $s(r,e,t,i,n,s,a){if(!r)return;!a&&s&&(function(l,c,h,u){let p=l;do p.z===0&&(p.z=dh(p.x,p.y,c,h,u)),p.prevZ=p.prev,p.nextZ=p.next,p=p.next;while(p!==l);p.prevZ.nextZ=null,p.prevZ=null,(function(d){let m,f=1;do{let x,g=d;d=null;let v=null;for(m=0;g;){m++;let _=g,S=0;for(let y=0;y<f&&(S++,_=_.nextZ,_);y++);let T=f;for(;S>0||T>0&&_;)S!==0&&(T===0||!_||g.z<=_.z)?(x=g,g=g.nextZ,S--):(x=_,_=_.nextZ,T--),v?v.nextZ=x:d=x,x.prevZ=v,v=x;g=_}v.nextZ=null,f*=2}while(m>1)})(p)})(r,i,n,s);let o=r;for(;r.prev!==r.next;){let l=r.prev,c=r.next;if(s?Bg(r,i,n,s):Og(r))e.push(l.i,r.i,c.i),ea(r),r=c.next,o=c.next;else if((r=c)===o){a?a===1?$s(r=zg(or(r),e),e,t,i,n,s,2):a===2&&kg(r,e,t,i,n,s):$s(or(r),e,t,i,n,s,1);break}}}function Og(r){let e=r.prev,t=r,i=r.next;if(gt(e,t,i)>=0)return!1;let n=e.x,s=t.x,a=i.x,o=e.y,l=t.y,c=i.y,h=Math.min(n,s,a),u=Math.min(o,l,c),p=Math.max(n,s,a),d=Math.max(o,l,c),m=i.next;for(;m!==e;){if(m.x>=h&&m.x<=p&&m.y>=u&&m.y<=d&&Es(n,o,s,l,a,c,m.x,m.y)&&gt(m.prev,m,m.next)>=0)return!1;m=m.next}return!0}function Bg(r,e,t,i){let n=r.prev,s=r,a=r.next;if(gt(n,s,a)>=0)return!1;let o=n.x,l=s.x,c=a.x,h=n.y,u=s.y,p=a.y,d=Math.min(o,l,c),m=Math.min(h,u,p),f=Math.max(o,l,c),x=Math.max(h,u,p),g=dh(d,m,e,t,i),v=dh(f,x,e,t,i),_=r.prevZ,S=r.nextZ;for(;_&&_.z>=g&&S&&S.z<=v;){if(_.x>=d&&_.x<=f&&_.y>=m&&_.y<=x&&_!==n&&_!==a&&Es(o,h,l,u,c,p,_.x,_.y)&&gt(_.prev,_,_.next)>=0||(_=_.prevZ,S.x>=d&&S.x<=f&&S.y>=m&&S.y<=x&&S!==n&&S!==a&&Es(o,h,l,u,c,p,S.x,S.y)&&gt(S.prev,S,S.next)>=0))return!1;S=S.nextZ}for(;_&&_.z>=g;){if(_.x>=d&&_.x<=f&&_.y>=m&&_.y<=x&&_!==n&&_!==a&&Es(o,h,l,u,c,p,_.x,_.y)&&gt(_.prev,_,_.next)>=0)return!1;_=_.prevZ}for(;S&&S.z<=v;){if(S.x>=d&&S.x<=f&&S.y>=m&&S.y<=x&&S!==n&&S!==a&&Es(o,h,l,u,c,p,S.x,S.y)&&gt(S.prev,S,S.next)>=0)return!1;S=S.nextZ}return!0}function zg(r,e){let t=r;do{let i=t.prev,n=t.next.next;!Jr(i,n)&&uf(i,t,t.next,n)&&Qs(i,n)&&Qs(n,i)&&(e.push(i.i,t.i,n.i),ea(t),ea(t.next),t=r=n),t=t.next}while(t!==r);return or(t)}function kg(r,e,t,i,n,s){let a=r;do{let o=a.next.next;for(;o!==a.prev;){if(a.i!==o.i&&Xg(a,o)){let l=df(a,o);return a=or(a,a.next),l=or(l,l.next),$s(a,e,t,i,n,s,0),void $s(l,e,t,i,n,s,0)}o=o.next}a=a.next}while(a!==r)}function Gg(r,e){let t=r.x-e.x;return t===0&&(t=r.y-e.y,t===0)&&(t=(r.next.y-r.y)/(r.next.x-r.x)-(e.next.y-e.y)/(e.next.x-e.x)),t}function Vg(r,e){let t=(function(n,s){let a=s,o=n.x,l=n.y,c,h=-1/0;if(Jr(n,a))return a;do{if(Jr(n,a.next))return a.next;if(l<=a.y&&l>=a.next.y&&a.next.y!==a.y){let f=a.x+(l-a.y)*(a.next.x-a.x)/(a.next.y-a.y);if(f<=o&&f>h&&(h=f,c=a.x<a.next.x?a:a.next,f===o))return c}a=a.next}while(a!==s);if(!c)return null;let u=c,p=c.x,d=c.y,m=1/0;a=c;do{if(o>=a.x&&a.x>=p&&o!==a.x&&hf(l<d?o:h,l,p,d,l<d?h:o,l,a.x,a.y)){let f=Math.abs(l-a.y)/(o-a.x);Qs(a,n)&&(f<m||f===m&&(a.x>c.x||a.x===c.x&&Hg(c,a)))&&(c=a,m=f)}a=a.next}while(a!==u);return c})(r,e);if(!t)return e;let i=df(t,r);return or(i,i.next),or(t,t.next)}function Hg(r,e){return gt(r.prev,r,e.prev)<0&&gt(e.next,r,r.next)<0}function dh(r,e,t,i,n){return(r=1431655765&((r=858993459&((r=252645135&((r=16711935&((r=(r-t)*n|0)|r<<8))|r<<4))|r<<2))|r<<1))|(e=1431655765&((e=858993459&((e=252645135&((e=16711935&((e=(e-i)*n|0)|e<<8))|e<<4))|e<<2))|e<<1))<<1}function Wg(r){let e=r,t=r;do(e.x<t.x||e.x===t.x&&e.y<t.y)&&(t=e),e=e.next;while(e!==r);return t}function hf(r,e,t,i,n,s,a,o){return(n-a)*(e-o)>=(r-a)*(s-o)&&(r-a)*(i-o)>=(t-a)*(e-o)&&(t-a)*(s-o)>=(n-a)*(i-o)}function Es(r,e,t,i,n,s,a,o){return!(r===a&&e===o)&&hf(r,e,t,i,n,s,a,o)}function Xg(r,e){return r.next.i!==e.i&&r.prev.i!==e.i&&!(function(t,i){let n=t;do{if(n.i!==t.i&&n.next.i!==t.i&&n.i!==i.i&&n.next.i!==i.i&&uf(n,n.next,t,i))return!0;n=n.next}while(n!==t);return!1})(r,e)&&(Qs(r,e)&&Qs(e,r)&&(function(t,i){let n=t,s=!1,a=(t.x+i.x)/2,o=(t.y+i.y)/2;do n.y>o!=n.next.y>o&&n.next.y!==n.y&&a<(n.next.x-n.x)*(o-n.y)/(n.next.y-n.y)+n.x&&(s=!s),n=n.next;while(n!==t);return s})(r,e)&&(gt(r.prev,r,e.prev)||gt(r,e.prev,e))||Jr(r,e)&&gt(r.prev,r,r.next)>0&&gt(e.prev,e,e.next)>0)}function gt(r,e,t){return(e.y-r.y)*(t.x-e.x)-(e.x-r.x)*(t.y-e.y)}function Jr(r,e){return r.x===e.x&&r.y===e.y}function uf(r,e,t,i){let n=no(gt(r,e,t)),s=no(gt(r,e,i)),a=no(gt(t,i,r)),o=no(gt(t,i,e));return n!==s&&a!==o||!(n!==0||!io(r,t,e))||!(s!==0||!io(r,i,e))||!(a!==0||!io(t,r,i))||!(o!==0||!io(t,e,i))}function io(r,e,t){return e.x<=Math.max(r.x,t.x)&&e.x>=Math.min(r.x,t.x)&&e.y<=Math.max(r.y,t.y)&&e.y>=Math.min(r.y,t.y)}function no(r){return r>0?1:r<0?-1:0}function Qs(r,e){return gt(r.prev,r,r.next)<0?gt(r,e,r.next)>=0&&gt(r,r.prev,e)>=0:gt(r,e,r.prev)<0||gt(r,r.next,e)<0}function df(r,e){let t=ph(r.i,r.x,r.y),i=ph(e.i,e.x,e.y),n=r.next,s=e.prev;return r.next=e,e.prev=r,t.next=n,n.prev=t,i.next=t,t.prev=i,s.next=i,i.prev=s,i}function gp(r,e,t,i){let n=ph(r,e,t);return i?(n.next=i.next,n.prev=i,i.next.prev=n,i.next=n):(n.prev=n,n.next=n),n}function ea(r){r.next.prev=r.prev,r.prev.next=r.next,r.prevZ&&(r.prevZ.nextZ=r.nextZ),r.nextZ&&(r.nextZ.prevZ=r.prevZ)}function ph(r,e,t){return{i:r,x:e,y:t,prev:null,next:null,z:0,prevZ:null,nextZ:null,steiner:!1}}var fh=class{static triangulate(e,t,i=2){return Fg(e,t,i)}},Yi=class r{static area(e){let t=e.length,i=0;for(let n=t-1,s=0;s<t;n=s++)i+=e[n].x*e[s].y-e[s].x*e[n].y;return .5*i}static isClockWise(e){return r.area(e)<0}static triangulateShape(e,t){let i=[],n=[],s=[];vp(e),xp(i,e);let a=e.length;t.forEach(vp);for(let l=0;l<t.length;l++)n.push(a),a+=t[l].length,xp(i,t[l]);let o=fh.triangulate(i,n);for(let l=0;l<o.length;l+=3)s.push(o.slice(l,l+3));return s}};function vp(r){let e=r.length;e>2&&r[e-1].equals(r[0])&&r.pop()}function xp(r,e){for(let t=0;t<e.length;t++)r.push(e[t].x),r.push(e[t].y)}var Po=class r extends Ke{constructor(e=new Js([new ne(.5,.5),new ne(-.5,.5),new ne(-.5,-.5),new ne(.5,-.5)]),t={}){super(),this.type="ExtrudeGeometry",this.parameters={shapes:e,options:t},e=Array.isArray(e)?e:[e];let i=this,n=[],s=[];for(let o=0,l=e.length;o<l;o++)a(e[o]);function a(o){let l=[],c=t.curveSegments!==void 0?t.curveSegments:12,h=t.steps!==void 0?t.steps:1,u=t.depth!==void 0?t.depth:1,p=t.bevelEnabled===void 0||t.bevelEnabled,d=t.bevelThickness!==void 0?t.bevelThickness:.2,m=t.bevelSize!==void 0?t.bevelSize:d-.1,f=t.bevelOffset!==void 0?t.bevelOffset:0,x=t.bevelSegments!==void 0?t.bevelSegments:3,g=t.extrudePath,v=t.UVGenerator!==void 0?t.UVGenerator:jg,_,S,T,y,E,D=!1;if(g){_=g.getSpacedPoints(h),D=!0,p=!1;let R=!!g.isCatmullRomCurve3&&g.closed;S=g.computeFrenetFrames(h,R),T=new b,y=new b,E=new b}p||(x=0,d=0,m=0,f=0);let L=o.extractPoints(c),I=L.shape,B=L.holes;if(!Yi.isClockWise(I)){I=I.reverse();for(let R=0,F=B.length;R<F;R++){let M=B[R];Yi.isClockWise(M)&&(B[R]=M.reverse())}}function O(R){let F=10000000000000001e-36,M=R[0];for(let N=1;N<=R.length;N++){let U=N%R.length,C=R[U],V=C.x-M.x,q=C.y-M.y,Z=V*V+q*q,se=Math.max(Math.abs(C.x),Math.abs(C.y),Math.abs(M.x),Math.abs(M.y));Z<=F*se*se?(R.splice(U,1),N--):M=C}}O(I),B.forEach(O);let j=B.length,H=I;for(let R=0;R<j;R++){let F=B[R];I=I.concat(F)}function z(R,F,M){return F||Ee("ExtrudeGeometry: vec does not exist"),R.clone().addScaledVector(F,M)}let W=I.length;function X(R,F,M){let N,U,C,V=R.x-F.x,q=R.y-F.y,Z=M.x-R.x,se=M.y-R.y,Me=V*V+q*q,Se=V*se-q*Z;if(Math.abs(Se)>Number.EPSILON){let de=Math.sqrt(Me),Re=Math.sqrt(Z*Z+se*se),te=F.x-q/de,ae=F.y+V/de,re=((M.x-se/Re-te)*se-(M.y+Z/Re-ae)*Z)/(V*se-q*Z);N=te+V*re-R.x,U=ae+q*re-R.y;let fe=N*N+U*U;if(fe<=2)return new ne(N,U);C=Math.sqrt(fe/2)}else{let de=!1;V>Number.EPSILON?Z>Number.EPSILON&&(de=!0):V<-Number.EPSILON?Z<-Number.EPSILON&&(de=!0):Math.sign(q)===Math.sign(se)&&(de=!0),de?(N=-q,U=V,C=Math.sqrt(Me)):(N=V,U=q,C=Math.sqrt(Me/2))}return new ne(N/C,U/C)}let $=[];for(let R=0,F=H.length,M=F-1,N=R+1;R<F;R++,M++,N++)M===F&&(M=0),N===F&&(N=0),$[R]=X(H[R],H[M],H[N]);let he=[],we,ge,ye=$.concat();for(let R=0,F=j;R<F;R++){let M=B[R];we=[];for(let N=0,U=M.length,C=U-1,V=N+1;N<U;N++,C++,V++)C===U&&(C=0),V===U&&(V=0),we[N]=X(M[N],M[C],M[V]);he.push(we),ye=ye.concat(we)}if(x===0)ge=Yi.triangulateShape(H,B);else{let R=[],F=[];for(let M=0;M<x;M++){let N=M/x,U=d*Math.cos(N*Math.PI/2),C=m*Math.sin(N*Math.PI/2)+f;for(let V=0,q=H.length;V<q;V++){let Z=z(H[V],$[V],C);me(Z.x,Z.y,-U),N===0&&R.push(Z)}for(let V=0,q=j;V<q;V++){let Z=B[V];we=he[V];let se=[];for(let Me=0,Se=Z.length;Me<Se;Me++){let de=z(Z[Me],we[Me],C);me(de.x,de.y,-U),N===0&&se.push(de)}N===0&&F.push(se)}}ge=Yi.triangulateShape(R,F)}let ie=ge.length,ue=m+f;for(let R=0;R<W;R++){let F=p?z(I[R],ye[R],ue):I[R];D?(y.copy(S.normals[0]).multiplyScalar(F.x),T.copy(S.binormals[0]).multiplyScalar(F.y),E.copy(_[0]).add(y).add(T),me(E.x,E.y,E.z)):me(F.x,F.y,0)}for(let R=1;R<=h;R++)for(let F=0;F<W;F++){let M=p?z(I[F],ye[F],ue):I[F];D?(y.copy(S.normals[R]).multiplyScalar(M.x),T.copy(S.binormals[R]).multiplyScalar(M.y),E.copy(_[R]).add(y).add(T),me(E.x,E.y,E.z)):me(M.x,M.y,u/h*R)}for(let R=x-1;R>=0;R--){let F=R/x,M=d*Math.cos(F*Math.PI/2),N=m*Math.sin(F*Math.PI/2)+f;for(let U=0,C=H.length;U<C;U++){let V=z(H[U],$[U],N);me(V.x,V.y,u+M)}for(let U=0,C=B.length;U<C;U++){let V=B[U];we=he[U];for(let q=0,Z=V.length;q<Z;q++){let se=z(V[q],we[q],N);D?me(se.x,se.y+_[h-1].y,_[h-1].x+M):me(se.x,se.y,u+M)}}}function le(R,F){let M=R.length;for(;--M>=0;){let N=M,U=M-1;U<0&&(U=R.length-1);for(let C=0,V=h+2*x;C<V;C++){let q=W*C,Z=W*(C+1);Q(F+N+q,F+U+q,F+U+Z,F+N+Z)}}}function me(R,F,M){l.push(R),l.push(F),l.push(M)}function Fe(R,F,M){P(R),P(F),P(M);let N=n.length/3,U=v.generateTopUV(i,n,N-3,N-2,N-1);w(U[0]),w(U[1]),w(U[2])}function Q(R,F,M,N){P(R),P(F),P(N),P(F),P(M),P(N);let U=n.length/3,C=v.generateSideWallUV(i,n,U-6,U-3,U-2,U-1);w(C[0]),w(C[1]),w(C[3]),w(C[1]),w(C[2]),w(C[3])}function P(R){n.push(l[3*R+0]),n.push(l[3*R+1]),n.push(l[3*R+2])}function w(R){s.push(R.x),s.push(R.y)}(function(){let R=n.length/3;if(p){let F=0,M=W*F;for(let N=0;N<ie;N++){let U=ge[N];Fe(U[2]+M,U[1]+M,U[0]+M)}F=h+2*x,M=W*F;for(let N=0;N<ie;N++){let U=ge[N];Fe(U[0]+M,U[1]+M,U[2]+M)}}else{for(let F=0;F<ie;F++){let M=ge[F];Fe(M[2],M[1],M[0])}for(let F=0;F<ie;F++){let M=ge[F];Fe(M[0]+W*h,M[1]+W*h,M[2]+W*h)}}i.addGroup(R,n.length/3-R,0)})(),(function(){let R=n.length/3,F=0;le(H,F),F+=H.length;for(let M=0,N=B.length;M<N;M++){let U=B[M];le(U,F),F+=U.length}i.addGroup(R,n.length/3-R,1)})()}this.setAttribute("position",new _e(n,3)),this.setAttribute("uv",new _e(s,2)),this.computeVertexNormals()}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return(function(t,i,n){if(n.shapes=[],Array.isArray(t))for(let s=0,a=t.length;s<a;s++){let o=t[s];n.shapes.push(o.uuid)}else n.shapes.push(t.uuid);return n.options=Object.assign({},i),i.extrudePath!==void 0&&(n.options.extrudePath=i.extrudePath.toJSON()),n})(this.parameters.shapes,this.parameters.options,e)}static fromJSON(e,t){let i=[];for(let s=0,a=e.shapes.length;s<a;s++){let o=t[e.shapes[s]];i.push(o)}let n=e.options.extrudePath;return n!==void 0&&(e.options.extrudePath=new Co[n.type]().fromJSON(n)),new r(i,e.options)}},jg={generateTopUV:function(r,e,t,i,n){let s=e[3*t],a=e[3*t+1],o=e[3*i],l=e[3*i+1],c=e[3*n],h=e[3*n+1];return[new ne(s,a),new ne(o,l),new ne(c,h)]},generateSideWallUV:function(r,e,t,i,n,s){let a=e[3*t],o=e[3*t+1],l=e[3*t+2],c=e[3*i],h=e[3*i+1],u=e[3*i+2],p=e[3*n],d=e[3*n+1],m=e[3*n+2],f=e[3*s],x=e[3*s+1],g=e[3*s+2];return Math.abs(o-h)<Math.abs(a-c)?[new ne(a,1-l),new ne(c,1-u),new ne(p,1-m),new ne(f,1-g)]:[new ne(o,1-l),new ne(h,1-u),new ne(d,1-m),new ne(x,1-g)]}},Io=class r extends Fn{constructor(e=1,t=0){let i=(1+Math.sqrt(5))/2;super([-1,i,0,1,i,0,-1,-i,0,1,-i,0,0,-1,i,0,1,i,0,-1,-i,0,1,-i,i,0,-1,i,0,1,-i,0,-1,-i,0,1],[0,11,5,0,5,1,0,1,7,0,7,10,0,10,11,1,5,9,5,11,4,11,10,2,10,7,6,7,1,8,3,9,4,3,4,2,3,2,6,3,6,8,3,8,9,4,9,5,2,4,11,6,2,10,8,6,7,9,8,1],e,t),this.type="IcosahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new r(e.radius,e.detail)}},Lo=class r extends Ke{constructor(e=[new ne(0,-.5),new ne(.5,0),new ne(0,.5)],t=12,i=0,n=2*Math.PI){super(),this.type="LatheGeometry",this.parameters={points:e,segments:t,phiStart:i,phiLength:n},t=Math.floor(t),n=ke(n,0,2*Math.PI);let s=[],a=[],o=[],l=[],c=[],h=1/t,u=new b,p=new ne,d=new b,m=new b,f=new b,x=0,g=0;for(let v=0;v<=e.length-1;v++)switch(v){case 0:x=e[v+1].x-e[v].x,g=e[v+1].y-e[v].y,d.x=1*g,d.y=-x,d.z=0*g,f.copy(d),d.normalize(),l.push(d.x,d.y,d.z);break;case e.length-1:l.push(f.x,f.y,f.z);break;default:x=e[v+1].x-e[v].x,g=e[v+1].y-e[v].y,d.x=1*g,d.y=-x,d.z=0*g,m.copy(d),d.x+=f.x,d.y+=f.y,d.z+=f.z,d.normalize(),l.push(d.x,d.y,d.z),f.copy(m)}for(let v=0;v<=t;v++){let _=i+v*h*n,S=Math.sin(_),T=Math.cos(_);for(let y=0;y<=e.length-1;y++){u.x=e[y].x*S,u.y=e[y].y,u.z=e[y].x*T,a.push(u.x,u.y,u.z),p.x=v/t,p.y=y/(e.length-1),o.push(p.x,p.y);let E=l[3*y+0]*S,D=l[3*y+1],L=l[3*y+0]*T;c.push(E,D,L)}}for(let v=0;v<t;v++)for(let _=0;_<e.length-1;_++){let S=_+v*e.length,T=S,y=S+e.length,E=S+e.length+1,D=S+1;s.push(T,y,D),s.push(E,D,y)}this.setIndex(s),this.setAttribute("position",new _e(a,3)),this.setAttribute("uv",new _e(o,2)),this.setAttribute("normal",new _e(c,3))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.points,e.segments,e.phiStart,e.phiLength)}},Do=class r extends Fn{constructor(e=1,t=0){super([1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2],e,t),this.type="OctahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new r(e.radius,e.detail)}},ei=class r extends Ke{constructor(e=1,t=1,i=1,n=1){super(),this.type="PlaneGeometry",this.parameters={width:e,height:t,widthSegments:i,heightSegments:n};let s=e/2,a=t/2,o=Math.floor(i),l=Math.floor(n),c=o+1,h=l+1,u=e/o,p=t/l,d=[],m=[],f=[],x=[];for(let g=0;g<h;g++){let v=g*p-a;for(let _=0;_<c;_++){let S=_*u-s;m.push(S,-v,0),f.push(0,0,1),x.push(_/o),x.push(1-g/l)}}for(let g=0;g<l;g++)for(let v=0;v<o;v++){let _=v+c*g,S=v+c*(g+1),T=v+1+c*(g+1),y=v+1+c*g;d.push(_,S,y),d.push(S,T,y)}this.setIndex(d),this.setAttribute("position",new _e(m,3)),this.setAttribute("normal",new _e(f,3)),this.setAttribute("uv",new _e(x,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.width,e.height,e.widthSegments,e.heightSegments)}},Uo=class r extends Ke{constructor(e=.5,t=1,i=32,n=1,s=0,a=2*Math.PI){super(),this.type="RingGeometry",this.parameters={innerRadius:e,outerRadius:t,thetaSegments:i,phiSegments:n,thetaStart:s,thetaLength:a},i=Math.max(3,i);let o=[],l=[],c=[],h=[],u=e,p=(t-e)/(n=Math.max(1,n)),d=new b,m=new ne;for(let f=0;f<=n;f++){for(let x=0;x<=i;x++){let g=s+x/i*a;d.x=u*Math.cos(g),d.y=u*Math.sin(g),l.push(d.x,d.y,d.z),c.push(0,0,1),m.x=(d.x/t+1)/2,m.y=(d.y/t+1)/2,h.push(m.x,m.y)}u+=p}for(let f=0;f<n;f++){let x=f*(i+1);for(let g=0;g<i;g++){let v=g+x,_=v,S=v+i+1,T=v+i+2,y=v+1;o.push(_,S,y),o.push(S,T,y)}}this.setIndex(o),this.setAttribute("position",new _e(l,3)),this.setAttribute("normal",new _e(c,3)),this.setAttribute("uv",new _e(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.innerRadius,e.outerRadius,e.thetaSegments,e.phiSegments,e.thetaStart,e.thetaLength)}},No=class r extends Ke{constructor(e=new Js([new ne(0,.5),new ne(-.5,-.5),new ne(.5,-.5)]),t=12){super(),this.type="ShapeGeometry",this.parameters={shapes:e,curveSegments:t};let i=[],n=[],s=[],a=[],o=0,l=0;if(Array.isArray(e)===!1)c(e);else for(let h=0;h<e.length;h++)c(e[h]),this.addGroup(o,l,h),o+=l,l=0;function c(h){let u=n.length/3,p=h.extractPoints(t),d=p.shape,m=p.holes;Yi.isClockWise(d)===!1&&(d=d.reverse());for(let x=0,g=m.length;x<g;x++){let v=m[x];Yi.isClockWise(v)===!0&&(m[x]=v.reverse())}let f=Yi.triangulateShape(d,m);for(let x=0,g=m.length;x<g;x++){let v=m[x];d=d.concat(v)}for(let x=0,g=d.length;x<g;x++){let v=d[x];n.push(v.x,v.y,0),s.push(0,0,1),a.push(v.x,v.y)}for(let x=0,g=f.length;x<g;x++){let v=f[x],_=v[0]+u,S=v[1]+u,T=v[2]+u;i.push(_,S,T),l+=3}}this.setIndex(i),this.setAttribute("position",new _e(n,3)),this.setAttribute("normal",new _e(s,3)),this.setAttribute("uv",new _e(a,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return(function(t,i){if(i.shapes=[],Array.isArray(t))for(let n=0,s=t.length;n<s;n++){let a=t[n];i.shapes.push(a.uuid)}else i.shapes.push(t.uuid);return i})(this.parameters.shapes,e)}static fromJSON(e,t){let i=[];for(let n=0,s=e.shapes.length;n<s;n++){let a=t[e.shapes[n]];i.push(a)}return new r(i,e.curveSegments)}},Fo=class r extends Ke{constructor(e=1,t=32,i=16,n=0,s=2*Math.PI,a=0,o=Math.PI){super(),this.type="SphereGeometry",this.parameters={radius:e,widthSegments:t,heightSegments:i,phiStart:n,phiLength:s,thetaStart:a,thetaLength:o},t=Math.max(3,Math.floor(t)),i=Math.max(2,Math.floor(i));let l=Math.min(a+o,Math.PI),c=0,h=[],u=new b,p=new b,d=[],m=[],f=[],x=[];for(let g=0;g<=i;g++){let v=[],_=g/i,S=a+_*o,T=e*Math.cos(S),y=Math.sqrt(e*e-T*T),E=0;g===0&&a===0?E=.5/t:g===i&&l===Math.PI&&(E=-.5/t);for(let D=0;D<=t;D++){let L=D/t,I=n+L*s;u.x=-y*Math.cos(I),u.y=T,u.z=y*Math.sin(I),m.push(u.x,u.y,u.z),p.copy(u).normalize(),f.push(p.x,p.y,p.z),x.push(L+E,1-_),v.push(c++)}h.push(v)}for(let g=0;g<i;g++)for(let v=0;v<t;v++){let _=h[g][v+1],S=h[g][v],T=h[g+1][v],y=h[g+1][v+1];(g!==0||a>0)&&d.push(_,S,y),(g!==i-1||l<Math.PI)&&d.push(S,T,y)}this.setIndex(d),this.setAttribute("position",new _e(m,3)),this.setAttribute("normal",new _e(f,3)),this.setAttribute("uv",new _e(x,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.radius,e.widthSegments,e.heightSegments,e.phiStart,e.phiLength,e.thetaStart,e.thetaLength)}},Oo=class r extends Fn{constructor(e=1,t=0){super([1,1,1,-1,-1,1,-1,1,-1,1,-1,-1],[2,1,0,0,3,2,1,3,0,2,3,1],e,t),this.type="TetrahedronGeometry",this.parameters={radius:e,detail:t}}static fromJSON(e){return new r(e.radius,e.detail)}},Bo=class r extends Ke{constructor(e=1,t=.4,i=12,n=48,s=2*Math.PI,a=0,o=2*Math.PI){super(),this.type="TorusGeometry",this.parameters={radius:e,tube:t,radialSegments:i,tubularSegments:n,arc:s,thetaStart:a,thetaLength:o},i=Math.floor(i),n=Math.floor(n);let l=[],c=[],h=[],u=[],p=new b,d=new b,m=new b;for(let f=0;f<=i;f++){let x=a+f/i*o;for(let g=0;g<=n;g++){let v=g/n*s;d.x=(e+t*Math.cos(x))*Math.cos(v),d.y=(e+t*Math.cos(x))*Math.sin(v),d.z=t*Math.sin(x),c.push(d.x,d.y,d.z),p.x=e*Math.cos(v),p.y=e*Math.sin(v),m.subVectors(d,p).normalize(),h.push(m.x,m.y,m.z),u.push(g/n),u.push(f/i)}}for(let f=1;f<=i;f++)for(let x=1;x<=n;x++){let g=(n+1)*f+x-1,v=(n+1)*(f-1)+x-1,_=(n+1)*(f-1)+x,S=(n+1)*f+x;l.push(g,v,S),l.push(v,_,S)}this.setIndex(l),this.setAttribute("position",new _e(c,3)),this.setAttribute("normal",new _e(h,3)),this.setAttribute("uv",new _e(u,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.radius,e.tube,e.radialSegments,e.tubularSegments,e.arc)}},zo=class r extends Ke{constructor(e=1,t=.4,i=64,n=8,s=2,a=3){super(),this.type="TorusKnotGeometry",this.parameters={radius:e,tube:t,tubularSegments:i,radialSegments:n,p:s,q:a},i=Math.floor(i),n=Math.floor(n);let o=[],l=[],c=[],h=[],u=new b,p=new b,d=new b,m=new b,f=new b,x=new b,g=new b;for(let _=0;_<=i;++_){let S=_/i*s*Math.PI*2;v(S,s,a,e,d),v(S+.01,s,a,e,m),x.subVectors(m,d),g.addVectors(m,d),f.crossVectors(x,g),g.crossVectors(f,x),f.normalize(),g.normalize();for(let T=0;T<=n;++T){let y=T/n*Math.PI*2,E=-t*Math.cos(y),D=t*Math.sin(y);u.x=d.x+(E*g.x+D*f.x),u.y=d.y+(E*g.y+D*f.y),u.z=d.z+(E*g.z+D*f.z),l.push(u.x,u.y,u.z),p.subVectors(u,d).normalize(),c.push(p.x,p.y,p.z),h.push(_/i),h.push(T/n)}}for(let _=1;_<=i;_++)for(let S=1;S<=n;S++){let T=(n+1)*(_-1)+(S-1),y=(n+1)*_+(S-1),E=(n+1)*_+S,D=(n+1)*(_-1)+S;o.push(T,y,D),o.push(y,E,D)}function v(_,S,T,y,E){let D=Math.cos(_),L=Math.sin(_),I=T/S*_,B=Math.cos(I);E.x=y*(2+B)*.5*D,E.y=y*(2+B)*L*.5,E.z=y*Math.sin(I)*.5}this.setIndex(o),this.setAttribute("position",new _e(l,3)),this.setAttribute("normal",new _e(c,3)),this.setAttribute("uv",new _e(h,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}static fromJSON(e){return new r(e.radius,e.tube,e.tubularSegments,e.radialSegments,e.p,e.q)}},ko=class r extends Ke{constructor(e=new Ys(new b(-1,-1,0),new b(-1,1,0),new b(1,1,0)),t=64,i=1,n=8,s=!1){super(),this.type="TubeGeometry",this.parameters={path:e,tubularSegments:t,radius:i,radialSegments:n,closed:s};let a=e.computeFrenetFrames(t,s);this.tangents=a.tangents,this.normals=a.normals,this.binormals=a.binormals;let o=new b,l=new b,c=new ne,h=new b,u=[],p=[],d=[],m=[];function f(x){h=e.getPointAt(x/t,h);let g=a.normals[x],v=a.binormals[x];for(let _=0;_<=n;_++){let S=_/n*Math.PI*2,T=Math.sin(S),y=-Math.cos(S);l.x=y*g.x+T*v.x,l.y=y*g.y+T*v.y,l.z=y*g.z+T*v.z,l.normalize(),p.push(l.x,l.y,l.z),o.x=h.x+i*l.x,o.y=h.y+i*l.y,o.z=h.z+i*l.z,u.push(o.x,o.y,o.z)}}(function(){for(let x=0;x<t;x++)f(x);f(s===!1?t:0),(function(){for(let x=0;x<=t;x++)for(let g=0;g<=n;g++)c.x=x/t,c.y=g/n,d.push(c.x,c.y)})(),(function(){for(let x=1;x<=t;x++)for(let g=1;g<=n;g++){let v=(n+1)*(x-1)+(g-1),_=(n+1)*x+(g-1),S=(n+1)*x+g,T=(n+1)*(x-1)+g;m.push(v,_,T),m.push(_,S,T)}})()})(),this.setIndex(m),this.setAttribute("position",new _e(u,3)),this.setAttribute("normal",new _e(p,3)),this.setAttribute("uv",new _e(d,2))}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}toJSON(){let e=super.toJSON();return e.path=this.parameters.path.toJSON(),e}static fromJSON(e){return new r(new Co[e.path.type]().fromJSON(e.path),e.tubularSegments,e.radius,e.radialSegments,e.closed)}},Go=class extends Ke{constructor(e=null){if(super(),this.type="WireframeGeometry",this.parameters={geometry:e},e!==null){let t=[],i=new Set,n=new b,s=new b;if(e.index!==null){let a=e.attributes.position,o=e.index,l=e.groups;l.length===0&&(l=[{start:0,count:o.count,materialIndex:0}]);for(let c=0,h=l.length;c<h;++c){let u=l[c],p=u.start;for(let d=p,m=p+u.count;d<m;d+=3)for(let f=0;f<3;f++){let x=o.getX(d+f),g=o.getX(d+(f+1)%3);n.fromBufferAttribute(a,x),s.fromBufferAttribute(a,g),_p(n,s,i)===!0&&(t.push(n.x,n.y,n.z),t.push(s.x,s.y,s.z))}}}else{let a=e.attributes.position;for(let o=0,l=a.count/3;o<l;o++)for(let c=0;c<3;c++){let h=3*o+c,u=3*o+(c+1)%3;n.fromBufferAttribute(a,h),s.fromBufferAttribute(a,u),_p(n,s,i)===!0&&(t.push(n.x,n.y,n.z),t.push(s.x,s.y,s.z))}}this.setAttribute("position",new _e(t,3))}}copy(e){return super.copy(e),this.parameters=Object.assign({},e.parameters),this}};function _p(r,e,t){let i=`${r.x},${r.y},${r.z}-${e.x},${e.y},${e.z}`,n=`${e.x},${e.y},${e.z}-${r.x},${r.y},${r.z}`;return t.has(i)!==!0&&t.has(n)!==!0&&(t.add(i),t.add(n),!0)}var Vx=Object.freeze({__proto__:null,BoxGeometry:ar,CapsuleGeometry:_o,CircleGeometry:yo,ConeGeometry:Mo,CylinderGeometry:Ws,DodecahedronGeometry:So,EdgesGeometry:bo,ExtrudeGeometry:Po,IcosahedronGeometry:Io,LatheGeometry:Lo,OctahedronGeometry:Do,PlaneGeometry:ei,PolyhedronGeometry:Fn,RingGeometry:Uo,ShapeGeometry:No,SphereGeometry:Fo,TetrahedronGeometry:Oo,TorusGeometry:Bo,TorusKnotGeometry:zo,TubeGeometry:ko,WireframeGeometry:Go});function pr(r){let e={};for(let t in r){e[t]={};for(let i in r[t]){let n=r[t][i];if(yp(n))n.isRenderTargetTexture?(Ae("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),e[t][i]=null):e[t][i]=n.clone();else if(Array.isArray(n))if(yp(n[0])){let s=[];for(let a=0,o=n.length;a<o;a++)s[a]=n[a].clone();e[t][i]=s}else e[t][i]=n.slice();else e[t][i]=n}}return e}function Xt(r){let e={};for(let t=0;t<r.length;t++){let i=pr(r[t]);for(let n in i)e[n]=i[n]}return e}function yp(r){return r&&(r.isColor||r.isMatrix3||r.isMatrix4||r.isVector2||r.isVector3||r.isVector4||r.isTexture||r.isQuaternion)}function Mu(r){let e=r.getRenderTarget();return e===null?r.outputColorSpace:e.isXRRenderTarget===!0?e.texture.colorSpace:We.workingColorSpace}var pf={clone:pr,merge:Xt},Ye=class extends ir{constructor(e){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,this.fragmentShader=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,e!==void 0&&this.setValues(e)}copy(e){return super.copy(e),this.fragmentShader=e.fragmentShader,this.vertexShader=e.vertexShader,this.uniforms=pr(e.uniforms),this.uniformsGroups=(function(t){let i=[];for(let n=0;n<t.length;n++)i.push(t[n].clone());return i})(e.uniformsGroups),this.defines=Object.assign({},e.defines),this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this.fog=e.fog,this.lights=e.lights,this.clipping=e.clipping,this.extensions=Object.assign({},e.extensions),this.glslVersion=e.glslVersion,this.defaultAttributeValues=Object.assign({},e.defaultAttributeValues),this.index0AttributeName=e.index0AttributeName,this.uniformsNeedUpdate=e.uniformsNeedUpdate,this}toJSON(e){let t=super.toJSON(e);t.glslVersion=this.glslVersion,t.uniforms={};for(let n in this.uniforms){let s=this.uniforms[n].value;s&&s.isTexture?t.uniforms[n]={type:"t",value:s.toJSON(e).uuid}:s&&s.isColor?t.uniforms[n]={type:"c",value:s.getHex()}:s&&s.isVector2?t.uniforms[n]={type:"v2",value:s.toArray()}:s&&s.isVector3?t.uniforms[n]={type:"v3",value:s.toArray()}:s&&s.isVector4?t.uniforms[n]={type:"v4",value:s.toArray()}:s&&s.isMatrix3?t.uniforms[n]={type:"m3",value:s.toArray()}:s&&s.isMatrix4?t.uniforms[n]={type:"m4",value:s.toArray()}:t.uniforms[n]={value:s}}Object.keys(this.defines).length>0&&(t.defines=this.defines),t.vertexShader=this.vertexShader,t.fragmentShader=this.fragmentShader,t.lights=this.lights,t.clipping=this.clipping;let i={};for(let n in this.extensions)this.extensions[n]===!0&&(i[n]=!0);return Object.keys(i).length>0&&(t.extensions=i),t}fromJSON(e,t){if(super.fromJSON(e,t),e.uniforms!==void 0)for(let i in e.uniforms){let n=e.uniforms[i];switch(this.uniforms[i]={},n.type){case"t":this.uniforms[i].value=t[n.value]||null;break;case"c":this.uniforms[i].value=new Oe().setHex(n.value);break;case"v2":this.uniforms[i].value=new ne().fromArray(n.value);break;case"v3":this.uniforms[i].value=new b().fromArray(n.value);break;case"v4":this.uniforms[i].value=new nt().fromArray(n.value);break;case"m3":this.uniforms[i].value=new Ue().fromArray(n.value);break;case"m4":this.uniforms[i].value=new Le().fromArray(n.value);break;default:this.uniforms[i].value=n.value}}if(e.defines!==void 0&&(this.defines=e.defines),e.vertexShader!==void 0&&(this.vertexShader=e.vertexShader),e.fragmentShader!==void 0&&(this.fragmentShader=e.fragmentShader),e.glslVersion!==void 0&&(this.glslVersion=e.glslVersion),e.extensions!==void 0)for(let i in e.extensions)this.extensions[i]=e.extensions[i];return e.lights!==void 0&&(this.lights=e.lights),e.clipping!==void 0&&(this.clipping=e.clipping),this}},Vo=class extends Ye{constructor(e){super(e),this.isRawShaderMaterial=!0,this.type="RawShaderMaterial"}};var Ho=class extends ir{constructor(e){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=3200,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(e)}copy(e){return super.copy(e),this.depthPacking=e.depthPacking,this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this.wireframe=e.wireframe,this.wireframeLinewidth=e.wireframeLinewidth,this}},Wo=class extends ir{constructor(e){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(e)}copy(e){return super.copy(e),this.map=e.map,this.alphaMap=e.alphaMap,this.displacementMap=e.displacementMap,this.displacementScale=e.displacementScale,this.displacementBias=e.displacementBias,this}};function ro(r,e){return r&&r.constructor!==e?typeof e.BYTES_PER_ELEMENT=="number"?new e(r):Array.prototype.slice.call(r):r}var On=class{constructor(e,t,i,n){this.parameterPositions=e,this._cachedIndex=0,this.resultBuffer=n!==void 0?n:new t.constructor(i),this.sampleValues=t,this.valueSize=i,this.settings=null,this.DefaultSettings_={}}evaluate(e){let t=this.parameterPositions,i=this._cachedIndex,n=t[i],s=t[i-1];i:{e:{let a;t:{n:if(!(e<n)){for(let o=i+2;;){if(n===void 0){if(e<s)break n;return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}if(i===o)break;if(s=n,n=t[++i],e<n)break e}a=t.length;break t}if(!(e>=s)){let o=t[1];e<o&&(i=2,s=o);for(let l=i-2;;){if(s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(i===l)break;if(n=s,s=t[--i-1],e>=s)break e}a=i,i=0;break t}break i}for(;i<a;){let o=i+a>>>1;e<t[o]?a=o:i=o+1}if(n=t[i],s=t[i-1],s===void 0)return this._cachedIndex=0,this.copySampleValue_(0);if(n===void 0)return i=t.length,this._cachedIndex=i,this.copySampleValue_(i-1)}this._cachedIndex=i,this.intervalChanged_(i,s,n)}return this.interpolate_(i,s,e,n)}getSettings_(){return this.settings||this.DefaultSettings_}copySampleValue_(e){let t=this.resultBuffer,i=this.sampleValues,n=this.valueSize,s=e*n;for(let a=0;a!==n;++a)t[a]=i[s+a];return t}interpolate_(){throw new Error("THREE.Interpolant: Call to abstract method.")}intervalChanged_(){}},Xo=class extends On{constructor(e,t,i,n){super(e,t,i,n),this._weightPrev=-0,this._offsetPrev=-0,this._weightNext=-0,this._offsetNext=-0,this.DefaultSettings_={endingStart:lh,endingEnd:lh}}intervalChanged_(e,t,i){let n=this.parameterPositions,s=e-2,a=e+1,o=n[s],l=n[a];if(o===void 0)switch(this.getSettings_().endingStart){case ch:s=e,o=2*t-i;break;case hh:s=n.length-2,o=t+n[s]-n[s+1];break;default:s=e,o=i}if(l===void 0)switch(this.getSettings_().endingEnd){case ch:a=e,l=2*i-t;break;case hh:a=1,l=i+n[1]-n[0];break;default:a=e-1,l=t}let c=.5*(i-t),h=this.valueSize;this._weightPrev=c/(t-o),this._weightNext=c/(l-i),this._offsetPrev=s*h,this._offsetNext=a*h}interpolate_(e,t,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this._offsetPrev,u=this._offsetNext,p=this._weightPrev,d=this._weightNext,m=(i-t)/(n-t),f=m*m,x=f*m,g=-p*x+2*p*f-p*m,v=(1+p)*x+(-1.5-2*p)*f+(-.5+p)*m+1,_=(-1-d)*x+(1.5+d)*f+.5*m,S=d*x-d*f;for(let T=0;T!==o;++T)s[T]=g*a[h+T]+v*a[c+T]+_*a[l+T]+S*a[u+T];return s}},jo=class extends On{constructor(e,t,i,n){super(e,t,i,n)}interpolate_(e,t,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=(i-t)/(n-t),u=1-h;for(let p=0;p!==o;++p)s[p]=a[c+p]*u+a[l+p]*h;return s}},qo=class extends On{constructor(e,t,i,n){super(e,t,i,n)}interpolate_(e){return this.copySampleValue_(e-1)}},Yo=class extends On{interpolate_(e,t,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=e*o,c=l-o,h=this.inTangents,u=this.outTangents;if(!h||!u){let m=(i-t)/(n-t),f=1-m;for(let x=0;x!==o;++x)s[x]=a[c+x]*f+a[l+x]*m;return s}let p=2*o,d=e-1;for(let m=0;m!==o;++m){let f=a[c+m],x=a[l+m],g=d*p+2*m,v=u[g],_=u[g+1],S=e*p+2*m,T=h[S],y=h[S+1],E,D,L,I,B,O=(i-t)/(n-t);for(let j=0;j<8;j++){E=O*O,D=E*O,L=1-O,I=L*L,B=I*L;let H=B*t+3*I*O*v+3*L*E*T+D*n-i;if(Math.abs(H)<1e-10)break;let z=3*I*(v-t)+6*L*O*(T-v)+3*E*(n-T);if(Math.abs(z)<1e-10)break;O-=H/z,O=Math.max(0,Math.min(1,O))}s[m]=B*f+3*I*O*_+3*L*E*y+D*x}return s}},ci=class{constructor(e,t,i,n){if(e===void 0)throw new Error("THREE.KeyframeTrack: track name is undefined");if(t===void 0||t.length===0)throw new Error("THREE.KeyframeTrack: no keyframes in track named "+e);this.name=e,this.times=ro(t,this.TimeBufferType),this.values=ro(i,this.ValueBufferType),this.setInterpolation(n||this.DefaultInterpolation)}static toJSON(e){let t=e.constructor,i;if(t.toJSON!==this.toJSON)i=t.toJSON(e);else{i={name:e.name,times:ro(e.times,Array),values:ro(e.values,Array)};let n=e.getInterpolation();n!==e.DefaultInterpolation&&(i.interpolation=n)}return i.type=e.ValueTypeName,i}InterpolantFactoryMethodDiscrete(e){return new qo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodLinear(e){return new jo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodSmooth(e){return new Xo(this.times,this.values,this.getValueSize(),e)}InterpolantFactoryMethodBezier(e){let t=new Yo(this.times,this.values,this.getValueSize(),e);return this.settings&&(t.inTangents=this.settings.inTangents,t.outTangents=this.settings.outTangents),t}setInterpolation(e){let t;switch(e){case Ps:t=this.InterpolantFactoryMethodDiscrete;break;case co:t=this.InterpolantFactoryMethodLinear;break;case oo:t=this.InterpolantFactoryMethodSmooth;break;case oh:t=this.InterpolantFactoryMethodBezier}if(t===void 0){let i="unsupported interpolation for "+this.ValueTypeName+" keyframe track named "+this.name;if(this.createInterpolant===void 0){if(e===this.DefaultInterpolation)throw new Error(i);this.setInterpolation(this.DefaultInterpolation)}return Ae("KeyframeTrack:",i),this}return this.createInterpolant=t,this}getInterpolation(){switch(this.createInterpolant){case this.InterpolantFactoryMethodDiscrete:return Ps;case this.InterpolantFactoryMethodLinear:return co;case this.InterpolantFactoryMethodSmooth:return oo;case this.InterpolantFactoryMethodBezier:return oh}}getValueSize(){return this.values.length/this.times.length}shift(e){if(e!==0){let t=this.times;for(let i=0,n=t.length;i!==n;++i)t[i]+=e}return this}scale(e){if(e!==1){let t=this.times;for(let i=0,n=t.length;i!==n;++i)t[i]*=e}return this}trim(e,t){let i=this.times,n=i.length,s=0,a=n-1;for(;s!==n&&i[s]<e;)++s;for(;a!==-1&&i[a]>t;)--a;if(++a,s!==0||a!==n){s>=a&&(a=Math.max(a,1),s=a-1);let o=this.getValueSize();this.times=i.slice(s,a),this.values=this.values.slice(s*o,a*o)}return this}validate(){let e=!0,t=this.getValueSize();t-Math.floor(t)!==0&&(Ee("KeyframeTrack: Invalid value size in track.",this),e=!1);let i=this.times,n=this.values,s=i.length;s===0&&(Ee("KeyframeTrack: Track is empty.",this),e=!1);let a=null;for(let o=0;o!==s;o++){let l=i[o];if(typeof l=="number"&&isNaN(l)){Ee("KeyframeTrack: Time is not a valid number.",this,o,l),e=!1;break}if(a!==null&&a>l){Ee("KeyframeTrack: Out of order keys.",this,o,l,a),e=!1;break}a=l}if(n!==void 0&&mg(n))for(let o=0,l=n.length;o!==l;++o){let c=n[o];if(isNaN(c)){Ee("KeyframeTrack: Value is not a valid number.",this,o,c),e=!1;break}}return e}optimize(){let e=this.times.slice(),t=this.values.slice(),i=this.getValueSize(),n=this.getInterpolation()===oo,s=e.length-1,a=1;for(let o=1;o<s;++o){let l=!1,c=e[o];if(c!==e[o+1]&&(o!==1||c!==e[0]))if(n)l=!0;else{let h=o*i,u=h-i,p=h+i;for(let d=0;d!==i;++d){let m=t[h+d];if(m!==t[u+d]||m!==t[p+d]){l=!0;break}}}if(l){if(o!==a){e[a]=e[o];let h=o*i,u=a*i;for(let p=0;p!==i;++p)t[u+p]=t[h+p]}++a}}if(s>0){e[a]=e[s];for(let o=s*i,l=a*i,c=0;c!==i;++c)t[l+c]=t[o+c];++a}return a!==e.length?(this.times=e.slice(0,a),this.values=t.slice(0,a*i)):(this.times=e,this.values=t),this}clone(){let e=this.times.slice(),t=this.values.slice(),i=new this.constructor(this.name,e,t);return i.createInterpolant=this.createInterpolant,i}};ci.prototype.ValueTypeName="",ci.prototype.TimeBufferType=Float32Array,ci.prototype.ValueBufferType=Float32Array,ci.prototype.DefaultInterpolation=co;var Ln=class extends ci{constructor(e,t,i){super(e,t,i)}};Ln.prototype.ValueTypeName="bool",Ln.prototype.ValueBufferType=Array,Ln.prototype.DefaultInterpolation=Ps,Ln.prototype.InterpolantFactoryMethodLinear=void 0,Ln.prototype.InterpolantFactoryMethodSmooth=void 0;var Zo=class extends ci{constructor(e,t,i,n){super(e,t,i,n)}};Zo.prototype.ValueTypeName="color";var Ko=class extends ci{constructor(e,t,i,n){super(e,t,i,n)}};Ko.prototype.ValueTypeName="number";var Jo=class extends On{constructor(e,t,i,n){super(e,t,i,n)}interpolate_(e,t,i,n){let s=this.resultBuffer,a=this.sampleValues,o=this.valueSize,l=(i-t)/(n-t),c=e*o;for(let h=c+o;c!==h;c+=4)ut.slerpFlat(s,0,a,c-o,a,c,l);return s}},ta=class extends ci{constructor(e,t,i,n){super(e,t,i,n)}InterpolantFactoryMethodLinear(e){return new Jo(this.times,this.values,this.getValueSize(),e)}};ta.prototype.ValueTypeName="quaternion",ta.prototype.InterpolantFactoryMethodSmooth=void 0;var Dn=class extends ci{constructor(e,t,i){super(e,t,i)}};Dn.prototype.ValueTypeName="string",Dn.prototype.ValueBufferType=Array,Dn.prototype.DefaultInterpolation=Ps,Dn.prototype.InterpolantFactoryMethodLinear=void 0,Dn.prototype.InterpolantFactoryMethodSmooth=void 0;var $o=class extends ci{constructor(e,t,i,n){super(e,t,i,n)}};$o.prototype.ValueTypeName="vector";var Qo=class{constructor(e,t,i){let n=this,s,a=!1,o=0,l=0,c=[];this.onStart=void 0,this.onLoad=e,this.onProgress=t,this.onError=i,this._abortController=null,this.itemStart=function(h){l++,a===!1&&n.onStart!==void 0&&n.onStart(h,o,l),a=!0},this.itemEnd=function(h){o++,n.onProgress!==void 0&&n.onProgress(h,o,l),o===l&&(a=!1,n.onLoad!==void 0&&n.onLoad())},this.itemError=function(h){n.onError!==void 0&&n.onError(h)},this.resolveURL=function(h){return h=h.normalize("NFC"),s?s(h):h},this.setURLModifier=function(h){return s=h,this},this.addHandler=function(h,u){return c.push(h,u),this},this.removeHandler=function(h){let u=c.indexOf(h);return u!==-1&&c.splice(u,2),this},this.getHandler=function(h){for(let u=0,p=c.length;u<p;u+=2){let d=c[u],m=c[u+1];if(d.global&&(d.lastIndex=0),d.test(h))return m}return null},this.abort=function(){return this.abortController.abort(),this._abortController=null,this}}get abortController(){return this._abortController||(this._abortController=new AbortController),this._abortController}},ff=new Qo,el=class{constructor(e){this.manager=e!==void 0?e:ff,this.crossOrigin="anonymous",this.withCredentials=!1,this.path="",this.resourcePath="",this.requestHeader={},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}load(){}loadAsync(e,t){let i=this;return new Promise(function(n,s){i.load(e,n,t,s)})}parse(){}setCrossOrigin(e){return this.crossOrigin=e,this}setWithCredentials(e){return this.withCredentials=e,this}setPath(e){return this.path=e,this}setResourcePath(e){return this.resourcePath=e,this}setRequestHeader(e){return this.requestHeader=e,this}abort(){return this}};el.DEFAULT_MATERIAL_NAME="__DEFAULT";var ia=class extends Ht{constructor(e,t=1){super(),this.isLight=!0,this.type="Light",this.color=new Oe(e),this.intensity=t}dispose(){this.dispatchEvent({type:"dispose"})}copy(e,t){return super.copy(e,t),this.color.copy(e.color),this.intensity=e.intensity,this}toJSON(e){let t=super.toJSON(e);return t.object.color=this.color.getHex(),t.object.intensity=this.intensity,t}},na=class extends ia{constructor(e,t,i){super(e,i),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Ht.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Oe(t)}copy(e,t){return super.copy(e,t),this.groundColor.copy(e.groundColor),this}toJSON(e){let t=super.toJSON(e);return t.object.groundColor=this.groundColor.getHex(),t}},sh=new Le,Mp=new b,Sp=new b,mh=class{constructor(e){this.camera=e,this.intensity=1,this.bias=0,this.biasNode=null,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new ne(512,512),this.mapType=di,this.map=null,this.mapPass=null,this.matrix=new Le,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new Li,this._frameExtents=new ne(1,1),this._viewportCount=1,this._viewports=[new nt(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(e){let t=this.camera,i=this.matrix;Mp.setFromMatrixPosition(e.matrixWorld),t.position.copy(Mp),Sp.setFromMatrixPosition(e.target.matrixWorld),t.lookAt(Sp),t.updateMatrixWorld(),sh.multiplyMatrices(t.projectionMatrix,t.matrixWorldInverse),this._frustum.setFromProjectionMatrix(sh,t.coordinateSystem,t.reversedDepth),t.coordinateSystem===jr||t.reversedDepth?i.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):i.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),i.multiply(sh)}getViewport(e){return this._viewports[e]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(e){return this.camera=e.camera.clone(),this.intensity=e.intensity,this.bias=e.bias,this.radius=e.radius,this.autoUpdate=e.autoUpdate,this.needsUpdate=e.needsUpdate,this.normalBias=e.normalBias,this.blurSamples=e.blurSamples,this.mapSize.copy(e.mapSize),this.biasNode=e.biasNode,this}clone(){return new this.constructor().copy(this)}toJSON(){let e={};return this.intensity!==1&&(e.intensity=this.intensity),this.bias!==0&&(e.bias=this.bias),this.normalBias!==0&&(e.normalBias=this.normalBias),this.radius!==1&&(e.radius=this.radius),this.mapSize.x===512&&this.mapSize.y===512||(e.mapSize=this.mapSize.toArray()),e.camera=this.camera.toJSON(!1).object,delete e.camera.matrix,e}},so=new b,ao=new ut,Xi=new b,$r=class extends Ht{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new Le,this.projectionMatrix=new Le,this.projectionMatrixInverse=new Le,this.coordinateSystem=gn,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(e,t){return super.copy(e,t),this.matrixWorldInverse.copy(e.matrixWorldInverse),this.projectionMatrix.copy(e.projectionMatrix),this.projectionMatrixInverse.copy(e.projectionMatrixInverse),this.coordinateSystem=e.coordinateSystem,this}getWorldDirection(e){return super.getWorldDirection(e).negate()}updateMatrixWorld(e){super.updateMatrixWorld(e),this.matrixWorld.decompose(so,ao,Xi),Xi.x===1&&Xi.y===1&&Xi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(so,ao,Xi.set(1,1,1)).invert()}updateWorldMatrix(e,t,i=!1){super.updateWorldMatrix(e,t,i),this.matrixWorld.decompose(so,ao,Xi),Xi.x===1&&Xi.y===1&&Xi.z===1?this.matrixWorldInverse.copy(this.matrixWorld).invert():this.matrixWorldInverse.compose(so,ao,Xi.set(1,1,1)).invert()}clone(){return new this.constructor().copy(this)}},In=new b,bp=new ne,Tp=new ne,Ut=class extends $r{constructor(e=50,t=1,i=.1,n=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=e,this.zoom=1,this.near=i,this.far=n,this.focus=10,this.aspect=t,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.fov=e.fov,this.zoom=e.zoom,this.near=e.near,this.far=e.far,this.focus=e.focus,this.aspect=e.aspect,this.view=e.view===null?null:Object.assign({},e.view),this.filmGauge=e.filmGauge,this.filmOffset=e.filmOffset,this}setFocalLength(e){let t=.5*this.getFilmHeight()/e;this.fov=2*uo*Math.atan(t),this.updateProjectionMatrix()}getFocalLength(){let e=Math.tan(.5*lo*this.fov);return .5*this.getFilmHeight()/e}getEffectiveFOV(){return 2*uo*Math.atan(Math.tan(.5*lo*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(e,t,i){In.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),t.set(In.x,In.y).multiplyScalar(-e/In.z),In.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),i.set(In.x,In.y).multiplyScalar(-e/In.z)}getViewSize(e,t){return this.getViewBounds(e,bp,Tp),t.subVectors(Tp,bp)}setViewOffset(e,t,i,n,s,a){this.aspect=e/t,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=n,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=this.near,t=e*Math.tan(.5*lo*this.fov)/this.zoom,i=2*t,n=this.aspect*i,s=-.5*n,a=this.view;if(this.view!==null&&this.view.enabled){let l=a.fullWidth,c=a.fullHeight;s+=a.offsetX*n/l,t-=a.offsetY*i/c,n*=a.width/l,i*=a.height/c}let o=this.filmOffset;o!==0&&(s+=e*o/this.getFilmWidth()),this.projectionMatrix.makePerspective(s,s+n,t,t-i,e,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.fov=this.fov,t.object.zoom=this.zoom,t.object.near=this.near,t.object.far=this.far,t.object.focus=this.focus,t.object.aspect=this.aspect,this.view!==null&&(t.object.view=Object.assign({},this.view)),t.object.filmGauge=this.filmGauge,t.object.filmOffset=this.filmOffset,t}};var Qr=class extends $r{constructor(e=-1,t=1,i=1,n=-1,s=.1,a=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=e,this.right=t,this.top=i,this.bottom=n,this.near=s,this.far=a,this.updateProjectionMatrix()}copy(e,t){return super.copy(e,t),this.left=e.left,this.right=e.right,this.top=e.top,this.bottom=e.bottom,this.near=e.near,this.far=e.far,this.zoom=e.zoom,this.view=e.view===null?null:Object.assign({},e.view),this}setViewOffset(e,t,i,n,s,a){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=e,this.view.fullHeight=t,this.view.offsetX=i,this.view.offsetY=n,this.view.width=s,this.view.height=a,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){let e=(this.right-this.left)/(2*this.zoom),t=(this.top-this.bottom)/(2*this.zoom),i=(this.right+this.left)/2,n=(this.top+this.bottom)/2,s=i-e,a=i+e,o=n+t,l=n-t;if(this.view!==null&&this.view.enabled){let c=(this.right-this.left)/this.view.fullWidth/this.zoom,h=(this.top-this.bottom)/this.view.fullHeight/this.zoom;s+=c*this.view.offsetX,a=s+c*this.view.width,o-=h*this.view.offsetY,l=o-h*this.view.height}this.projectionMatrix.makeOrthographic(s,a,o,l,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(e){let t=super.toJSON(e);return t.object.zoom=this.zoom,t.object.left=this.left,t.object.right=this.right,t.object.top=this.top,t.object.bottom=this.bottom,t.object.near=this.near,t.object.far=this.far,this.view!==null&&(t.object.view=Object.assign({},this.view)),t}},gh=class extends mh{constructor(){super(new Qr(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}},ra=class extends ia{constructor(e,t){super(e,t),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Ht.DEFAULT_UP),this.updateMatrix(),this.target=new Ht,this.shadow=new gh}dispose(){super.dispose(),this.shadow.dispose()}copy(e){return super.copy(e),this.target=e.target.clone(),this.shadow=e.shadow.clone(),this}toJSON(e){let t=super.toJSON(e);return t.object.shadow=this.shadow.toJSON(),t.object.target=this.target.uuid,t}};var Di=class extends Ke{constructor(){super(),this.isInstancedBufferGeometry=!0,this.type="InstancedBufferGeometry",this.instanceCount=1/0}copy(e){return super.copy(e),this.instanceCount=e.instanceCount,this}toJSON(){let e=super.toJSON();return e.instanceCount=this.instanceCount,e.isInstancedBufferGeometry=!0,e}};var Hx=new Le,Wx=new Le,Xx=new Le;var Hr=-90,tl=class extends Ht{constructor(e,t,i){super(),this.type="CubeCamera",this.renderTarget=i,this.coordinateSystem=null,this.activeMipmapLevel=0;let n=new Ut(Hr,1,e,t);n.layers=this.layers,this.add(n);let s=new Ut(Hr,1,e,t);s.layers=this.layers,this.add(s);let a=new Ut(Hr,1,e,t);a.layers=this.layers,this.add(a);let o=new Ut(Hr,1,e,t);o.layers=this.layers,this.add(o);let l=new Ut(Hr,1,e,t);l.layers=this.layers,this.add(l);let c=new Ut(Hr,1,e,t);c.layers=this.layers,this.add(c)}updateCoordinateSystem(){let e=this.coordinateSystem,t=this.children.concat(),[i,n,s,a,o,l]=t;for(let c of t)this.remove(c);if(e===gn)i.up.set(0,1,0),i.lookAt(1,0,0),n.up.set(0,1,0),n.lookAt(-1,0,0),s.up.set(0,0,-1),s.lookAt(0,1,0),a.up.set(0,0,1),a.lookAt(0,-1,0),o.up.set(0,1,0),o.lookAt(0,0,1),l.up.set(0,1,0),l.lookAt(0,0,-1);else{if(e!==jr)throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+e);i.up.set(0,-1,0),i.lookAt(-1,0,0),n.up.set(0,-1,0),n.lookAt(1,0,0),s.up.set(0,0,1),s.lookAt(0,1,0),a.up.set(0,0,-1),a.lookAt(0,-1,0),o.up.set(0,-1,0),o.lookAt(0,0,1),l.up.set(0,-1,0),l.lookAt(0,0,-1)}for(let c of t)this.add(c),c.updateMatrixWorld()}update(e,t){this.parent===null&&this.updateMatrixWorld();let{renderTarget:i,activeMipmapLevel:n}=this;this.coordinateSystem!==e.coordinateSystem&&(this.coordinateSystem=e.coordinateSystem,this.updateCoordinateSystem());let[s,a,o,l,c,h]=this.children,u=e.getRenderTarget(),p=e.getActiveCubeFace(),d=e.getActiveMipmapLevel(),m=e.xr.enabled;e.xr.enabled=!1;let f=i.texture.generateMipmaps;i.texture.generateMipmaps=!1;let x=!1;x=e.isWebGLRenderer===!0?e.state.buffers.depth.getReversed():e.reversedDepthBuffer,e.setRenderTarget(i,0,n),x&&e.autoClear===!1&&e.clearDepth(),e.render(t,s),e.setRenderTarget(i,1,n),x&&e.autoClear===!1&&e.clearDepth(),e.render(t,a),e.setRenderTarget(i,2,n),x&&e.autoClear===!1&&e.clearDepth(),e.render(t,o),e.setRenderTarget(i,3,n),x&&e.autoClear===!1&&e.clearDepth(),e.render(t,l),e.setRenderTarget(i,4,n),x&&e.autoClear===!1&&e.clearDepth(),e.render(t,c),i.texture.generateMipmaps=f,e.setRenderTarget(i,5,n),x&&e.autoClear===!1&&e.clearDepth(),e.render(t,h),e.setRenderTarget(u,p,d),e.xr.enabled=m,i.texture.needsPMREMUpdate=!0}},il=class extends Ut{constructor(e=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=e}};var jx=new b,qx=new ut,Yx=new b,Zx=new b,Kx=new b;var Jx=new b,$x=new ut,Qx=new b,e_=new b;var Su="\\[\\]\\.:\\/",qg=new RegExp("["+Su+"]","g"),ah="[^"+Su+"]",Yg="[^"+Su.replace("\\.","")+"]",Zg=new RegExp("^"+/((?:WC+[\/:])*)/.source.replace("WC",ah)+/(WCOD+)?/.source.replace("WCOD",Yg)+/(?:\.(WC+)(?:\[(.+)\])?)?/.source.replace("WC",ah)+/\.(WC+)(?:\[(.+)\])?/.source.replace("WC",ah)+"$"),Kg=["material","materials","bones","map"],ct=class r{constructor(e,t,i){this.path=t,this.parsedPath=i||r.parseTrackName(t),this.node=r.findNode(e,this.parsedPath.nodeName),this.rootNode=e,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}static create(e,t,i){return e&&e.isAnimationObjectGroup?new r.Composite(e,t,i):new r(e,t,i)}static sanitizeNodeName(e){return e.replace(/\s/g,"_").replace(qg,"")}static parseTrackName(e){let t=Zg.exec(e);if(t===null)throw new Error("THREE.PropertyBinding: Cannot parse trackName: "+e);let i={nodeName:t[2],objectName:t[3],objectIndex:t[4],propertyName:t[5],propertyIndex:t[6]},n=i.nodeName&&i.nodeName.lastIndexOf(".");if(n!==void 0&&n!==-1){let s=i.nodeName.substring(n+1);Kg.indexOf(s)!==-1&&(i.nodeName=i.nodeName.substring(0,n),i.objectName=s)}if(i.propertyName===null||i.propertyName.length===0)throw new Error("THREE.PropertyBinding: can not parse propertyName from trackName: "+e);return i}static findNode(e,t){if(t===void 0||t===""||t==="."||t===-1||t===e.name||t===e.uuid)return e;if(e.skeleton){let i=e.skeleton.getBoneByName(t);if(i!==void 0)return i}if(e.children){let i=function(s){for(let a=0;a<s.length;a++){let o=s[a];if(o.name===t||o.uuid===t)return o;let l=i(o.children);if(l)return l}return null},n=i(e.children);if(n)return n}return null}_getValue_unavailable(){}_setValue_unavailable(){}_getValue_direct(e,t){e[t]=this.targetObject[this.propertyName]}_getValue_array(e,t){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)e[t++]=i[n]}_getValue_arrayElement(e,t){e[t]=this.resolvedProperty[this.propertyIndex]}_getValue_toArray(e,t){this.resolvedProperty.toArray(e,t)}_setValue_direct(e,t){this.targetObject[this.propertyName]=e[t]}_setValue_direct_setNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.needsUpdate=!0}_setValue_direct_setMatrixWorldNeedsUpdate(e,t){this.targetObject[this.propertyName]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_array(e,t){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=e[t++]}_setValue_array_setNeedsUpdate(e,t){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=e[t++];this.targetObject.needsUpdate=!0}_setValue_array_setMatrixWorldNeedsUpdate(e,t){let i=this.resolvedProperty;for(let n=0,s=i.length;n!==s;++n)i[n]=e[t++];this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_arrayElement(e,t){this.resolvedProperty[this.propertyIndex]=e[t]}_setValue_arrayElement_setNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.needsUpdate=!0}_setValue_arrayElement_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty[this.propertyIndex]=e[t],this.targetObject.matrixWorldNeedsUpdate=!0}_setValue_fromArray(e,t){this.resolvedProperty.fromArray(e,t)}_setValue_fromArray_setNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.needsUpdate=!0}_setValue_fromArray_setMatrixWorldNeedsUpdate(e,t){this.resolvedProperty.fromArray(e,t),this.targetObject.matrixWorldNeedsUpdate=!0}_getValue_unbound(e,t){this.bind(),this.getValue(e,t)}_setValue_unbound(e,t){this.bind(),this.setValue(e,t)}bind(){let e=this.node,t=this.parsedPath,i=t.objectName,n=t.propertyName,s=t.propertyIndex;if(e||(e=r.findNode(this.rootNode,t.nodeName),this.node=e),this.getValue=this._getValue_unavailable,this.setValue=this._setValue_unavailable,!e)return void Ae("PropertyBinding: No target node found for track: "+this.path+".");if(i){let c=t.objectIndex;switch(i){case"materials":if(!e.material)return void Ee("PropertyBinding: Can not bind to material as node does not have a material.",this);if(!e.material.materials)return void Ee("PropertyBinding: Can not bind to material.materials as node.material does not have a materials array.",this);e=e.material.materials;break;case"bones":if(!e.skeleton)return void Ee("PropertyBinding: Can not bind to bones as node does not have a skeleton.",this);e=e.skeleton.bones;for(let h=0;h<e.length;h++)if(e[h].name===c){c=h;break}break;case"map":if("map"in e){e=e.map;break}if(!e.material)return void Ee("PropertyBinding: Can not bind to material as node does not have a material.",this);if(!e.material.map)return void Ee("PropertyBinding: Can not bind to material.map as node.material does not have a map.",this);e=e.material.map;break;default:if(e[i]===void 0)return void Ee("PropertyBinding: Can not bind to objectName of node undefined.",this);e=e[i]}if(c!==void 0){if(e[c]===void 0)return void Ee("PropertyBinding: Trying to bind to objectIndex of objectName, but is undefined.",this,e);e=e[c]}}let a=e[n];if(a===void 0)return void Ee("PropertyBinding: Trying to update property for track: "+t.nodeName+"."+n+" but it wasn't found.",e);let o=this.Versioning.None;this.targetObject=e,e.isMaterial===!0?o=this.Versioning.NeedsUpdate:e.isObject3D===!0&&(o=this.Versioning.MatrixWorldNeedsUpdate);let l=this.BindingType.Direct;if(s!==void 0){if(n==="morphTargetInfluences"){if(!e.geometry)return void Ee("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.",this);if(!e.geometry.morphAttributes)return void Ee("PropertyBinding: Can not bind to morphTargetInfluences because node does not have a geometry.morphAttributes.",this);e.morphTargetDictionary[s]!==void 0&&(s=e.morphTargetDictionary[s])}l=this.BindingType.ArrayElement,this.resolvedProperty=a,this.propertyIndex=s}else a.fromArray!==void 0&&a.toArray!==void 0?(l=this.BindingType.HasFromToArray,this.resolvedProperty=a):Array.isArray(a)?(l=this.BindingType.EntireArray,this.resolvedProperty=a):this.propertyName=n;this.getValue=this.GetterByBindingType[l],this.setValue=this.SetterByBindingTypeAndVersioning[l][o]}unbind(){this.node=null,this.getValue=this._getValue_unbound,this.setValue=this._setValue_unbound}};ct.Composite=class{constructor(r,e,t){let i=t||ct.parseTrackName(e);this._targetGroup=r,this._bindings=r.subscribe_(e,i)}getValue(r,e){this.bind();let t=this._targetGroup.nCachedObjects_,i=this._bindings[t];i!==void 0&&i.getValue(r,e)}setValue(r,e){let t=this._bindings;for(let i=this._targetGroup.nCachedObjects_,n=t.length;i!==n;++i)t[i].setValue(r,e)}bind(){let r=this._bindings;for(let e=this._targetGroup.nCachedObjects_,t=r.length;e!==t;++e)r[e].bind()}unbind(){let r=this._bindings;for(let e=this._targetGroup.nCachedObjects_,t=r.length;e!==t;++e)r[e].unbind()}},ct.prototype.BindingType={Direct:0,EntireArray:1,ArrayElement:2,HasFromToArray:3},ct.prototype.Versioning={None:0,NeedsUpdate:1,MatrixWorldNeedsUpdate:2},ct.prototype.GetterByBindingType=[ct.prototype._getValue_direct,ct.prototype._getValue_array,ct.prototype._getValue_arrayElement,ct.prototype._getValue_toArray],ct.prototype.SetterByBindingTypeAndVersioning=[[ct.prototype._setValue_direct,ct.prototype._setValue_direct_setNeedsUpdate,ct.prototype._setValue_direct_setMatrixWorldNeedsUpdate],[ct.prototype._setValue_array,ct.prototype._setValue_array_setNeedsUpdate,ct.prototype._setValue_array_setMatrixWorldNeedsUpdate],[ct.prototype._setValue_arrayElement,ct.prototype._setValue_arrayElement_setNeedsUpdate,ct.prototype._setValue_arrayElement_setMatrixWorldNeedsUpdate],[ct.prototype._setValue_fromArray,ct.prototype._setValue_fromArray_setNeedsUpdate,ct.prototype._setValue_fromArray_setMatrixWorldNeedsUpdate]];var t_=new Float32Array(1);var sa=class extends go{constructor(e,t,i=1){super(e,t),this.isInstancedInterleavedBuffer=!0,this.meshPerAttribute=i}copy(e){return super.copy(e),this.meshPerAttribute=e.meshPerAttribute,this}clone(e){let t=super.clone(e);return t.meshPerAttribute=this.meshPerAttribute,t}toJSON(e){let t=super.toJSON(e);return t.isInstancedInterleavedBuffer=!0,t.meshPerAttribute=this.meshPerAttribute,t}};var i_=new Le;var Cu=class Cu{constructor(e,t,i,n){this.elements=[1,0,0,1],e!==void 0&&this.set(e,t,i,n)}identity(){return this.set(1,0,0,1),this}fromArray(e,t=0){for(let i=0;i<4;i++)this.elements[i]=e[i+t];return this}set(e,t,i,n){let s=this.elements;return s[0]=e,s[2]=t,s[1]=i,s[3]=n,this}};Cu.prototype.isMatrix2=!0;var vh=Cu,n_=new ne;var r_=new b,s_=new b,a_=new b,o_=new b,l_=new b,c_=new b,h_=new b;var u_=new b;var d_=new b,p_=new Le,f_=new Le;var m_=new b,g_=new Oe,v_=new Oe;var x_=new b,__=new b,y_=new b;var M_=new b,S_=new $r;var b_=new yi;var T_=new b;function bu(r,e,t,i){let n=(function(s){switch(s){case di:case Fh:return{byteLength:1,components:1};case ns:case Oh:case $i:return{byteLength:2,components:1};case dl:case pl:return{byteLength:2,components:4};case xn:case ul:case Si:return{byteLength:4,components:1};case Bh:case zh:return{byteLength:4,components:3}}throw new Error(`THREE.TextureUtils: Unknown texture type ${s}.`)})(i);switch(t){case 1021:return r*e;case fl:case ml:return r*e/n.components*n.byteLength;case 1030:case 1031:return r*e*2/n.components*n.byteLength;case 1022:return r*e*3/n.components*n.byteLength;case Ni:case 1033:return r*e*4/n.components*n.byteLength;case 33776:case 33777:return Math.floor((r+3)/4)*Math.floor((e+3)/4)*8;case 33778:case 33779:return Math.floor((r+3)/4)*Math.floor((e+3)/4)*16;case 35841:case 35843:return Math.max(r,16)*Math.max(e,8)/4;case 35840:case 35842:return Math.max(r,8)*Math.max(e,8)/2;case 36196:case 37492:case 37488:case 37489:return Math.floor((r+3)/4)*Math.floor((e+3)/4)*8;case 37496:case 37490:case 37491:case 37808:return Math.floor((r+3)/4)*Math.floor((e+3)/4)*16;case 37809:return Math.floor((r+4)/5)*Math.floor((e+3)/4)*16;case 37810:return Math.floor((r+4)/5)*Math.floor((e+4)/5)*16;case 37811:return Math.floor((r+5)/6)*Math.floor((e+4)/5)*16;case 37812:return Math.floor((r+5)/6)*Math.floor((e+5)/6)*16;case 37813:return Math.floor((r+7)/8)*Math.floor((e+4)/5)*16;case 37814:return Math.floor((r+7)/8)*Math.floor((e+5)/6)*16;case 37815:return Math.floor((r+7)/8)*Math.floor((e+7)/8)*16;case 37816:return Math.floor((r+9)/10)*Math.floor((e+4)/5)*16;case 37817:return Math.floor((r+9)/10)*Math.floor((e+5)/6)*16;case 37818:return Math.floor((r+9)/10)*Math.floor((e+7)/8)*16;case 37819:return Math.floor((r+9)/10)*Math.floor((e+9)/10)*16;case 37820:return Math.floor((r+11)/12)*Math.floor((e+9)/10)*16;case 37821:return Math.floor((r+11)/12)*Math.floor((e+11)/12)*16;case 36492:case 36494:case 36495:return Math.ceil(r/4)*Math.ceil(e/4)*16;case 36283:case 36284:return Math.ceil(r/4)*Math.ceil(e/4)*8;case 36285:case 36286:return Math.ceil(r/4)*Math.ceil(e/4)*16}throw new Error(`Unable to determine texture byte length for ${t} format.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:"185"}})),typeof window<"u"&&(window.__THREE__?Ae("WARNING: Multiple instances of Three.js being imported."):window.__THREE__="185");/**
 * @license
 * Copyright 2010-2026 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function Of(){let r=null,e=!1,t=null,i=null;function n(s,a){t(s,a),i=r.requestAnimationFrame(n)}return{start:function(){e!==!0&&t!==null&&r!==null&&(i=r.requestAnimationFrame(n),e=!0)},stop:function(){r!==null&&r.cancelAnimationFrame(i),e=!1},setAnimationLoop:function(s){t=s},setContext:function(s){r=s}}}function $g(r){let e=new WeakMap;return{get:function(t){return t.isInterleavedBufferAttribute&&(t=t.data),e.get(t)},remove:function(t){t.isInterleavedBufferAttribute&&(t=t.data);let i=e.get(t);i&&(r.deleteBuffer(i.buffer),e.delete(t))},update:function(t,i){if(t.isInterleavedBufferAttribute&&(t=t.data),t.isGLBufferAttribute){let s=e.get(t);return void((!s||s.version<t.version)&&e.set(t,{buffer:t.buffer,type:t.type,bytesPerElement:t.elementSize,version:t.version}))}let n=e.get(t);if(n===void 0)e.set(t,(function(s,a){let o=s.array,l=s.usage,c=o.byteLength,h=r.createBuffer(),u;if(r.bindBuffer(a,h),r.bufferData(a,o,l),s.onUploadCallback(),o instanceof Float32Array)u=r.FLOAT;else if(typeof Float16Array<"u"&&o instanceof Float16Array)u=r.HALF_FLOAT;else if(o instanceof Uint16Array)u=s.isFloat16BufferAttribute?r.HALF_FLOAT:r.UNSIGNED_SHORT;else if(o instanceof Int16Array)u=r.SHORT;else if(o instanceof Uint32Array)u=r.UNSIGNED_INT;else if(o instanceof Int32Array)u=r.INT;else if(o instanceof Int8Array)u=r.BYTE;else if(o instanceof Uint8Array)u=r.UNSIGNED_BYTE;else{if(!(o instanceof Uint8ClampedArray))throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+o);u=r.UNSIGNED_BYTE}return{buffer:h,type:u,bytesPerElement:o.BYTES_PER_ELEMENT,version:s.version,size:c}})(t,i));else if(n.version<t.version){if(n.size!==t.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");(function(s,a,o){let l=a.array,c=a.updateRanges;if(r.bindBuffer(o,s),c.length===0)r.bufferSubData(o,0,l);else{c.sort((u,p)=>u.start-p.start);let h=0;for(let u=1;u<c.length;u++){let p=c[h],d=c[u];d.start<=p.start+p.count+1?p.count=Math.max(p.count,d.start+d.count-p.start):(++h,c[h]=d)}c.length=h+1;for(let u=0,p=c.length;u<p;u++){let d=c[u];r.bufferSubData(o,d.start*l.BYTES_PER_ELEMENT,l,d.start,d.count)}a.clearUpdateRanges()}a.onUploadCallback()})(n.buffer,t,i),n.version=t.version}}}}var Be={alphahash_fragment:`#ifdef USE_ALPHAHASH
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
}`},ce={common:{diffuse:{value:new Oe(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new Ue},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new Ue}},envmap:{envMap:{value:null},envMapRotation:{value:new Ue},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98},dfgLUT:{value:null}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new Ue}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new Ue}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new Ue},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new Ue},normalScale:{value:new ne(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new Ue},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new Ue}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new Ue}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new Ue}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Oe(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null},probesSH:{value:null},probesMin:{value:new b},probesMax:{value:new b},probesResolution:{value:new b}},points:{diffuse:{value:new Oe(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0},uvTransform:{value:new Ue}},sprite:{diffuse:{value:new Oe(16777215)},opacity:{value:1},center:{value:new ne(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new Ue},alphaMap:{value:null},alphaMapTransform:{value:new Ue},alphaTest:{value:0}}},en={basic:{uniforms:Xt([ce.common,ce.specularmap,ce.envmap,ce.aomap,ce.lightmap,ce.fog]),vertexShader:Be.meshbasic_vert,fragmentShader:Be.meshbasic_frag},lambert:{uniforms:Xt([ce.common,ce.specularmap,ce.envmap,ce.aomap,ce.lightmap,ce.emissivemap,ce.bumpmap,ce.normalmap,ce.displacementmap,ce.fog,ce.lights,{emissive:{value:new Oe(0)},envMapIntensity:{value:1}}]),vertexShader:Be.meshlambert_vert,fragmentShader:Be.meshlambert_frag},phong:{uniforms:Xt([ce.common,ce.specularmap,ce.envmap,ce.aomap,ce.lightmap,ce.emissivemap,ce.bumpmap,ce.normalmap,ce.displacementmap,ce.fog,ce.lights,{emissive:{value:new Oe(0)},specular:{value:new Oe(1118481)},shininess:{value:30},envMapIntensity:{value:1}}]),vertexShader:Be.meshphong_vert,fragmentShader:Be.meshphong_frag},standard:{uniforms:Xt([ce.common,ce.envmap,ce.aomap,ce.lightmap,ce.emissivemap,ce.bumpmap,ce.normalmap,ce.displacementmap,ce.roughnessmap,ce.metalnessmap,ce.fog,ce.lights,{emissive:{value:new Oe(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:Be.meshphysical_vert,fragmentShader:Be.meshphysical_frag},toon:{uniforms:Xt([ce.common,ce.aomap,ce.lightmap,ce.emissivemap,ce.bumpmap,ce.normalmap,ce.displacementmap,ce.gradientmap,ce.fog,ce.lights,{emissive:{value:new Oe(0)}}]),vertexShader:Be.meshtoon_vert,fragmentShader:Be.meshtoon_frag},matcap:{uniforms:Xt([ce.common,ce.bumpmap,ce.normalmap,ce.displacementmap,ce.fog,{matcap:{value:null}}]),vertexShader:Be.meshmatcap_vert,fragmentShader:Be.meshmatcap_frag},points:{uniforms:Xt([ce.points,ce.fog]),vertexShader:Be.points_vert,fragmentShader:Be.points_frag},dashed:{uniforms:Xt([ce.common,ce.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:Be.linedashed_vert,fragmentShader:Be.linedashed_frag},depth:{uniforms:Xt([ce.common,ce.displacementmap]),vertexShader:Be.depth_vert,fragmentShader:Be.depth_frag},normal:{uniforms:Xt([ce.common,ce.bumpmap,ce.normalmap,ce.displacementmap,{opacity:{value:1}}]),vertexShader:Be.meshnormal_vert,fragmentShader:Be.meshnormal_frag},sprite:{uniforms:Xt([ce.sprite,ce.fog]),vertexShader:Be.sprite_vert,fragmentShader:Be.sprite_frag},background:{uniforms:{uvTransform:{value:new Ue},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:Be.background_vert,fragmentShader:Be.background_frag},backgroundCube:{uniforms:{envMap:{value:null},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new Ue}},vertexShader:Be.backgroundCube_vert,fragmentShader:Be.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:Be.cube_vert,fragmentShader:Be.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:Be.equirect_vert,fragmentShader:Be.equirect_frag},distance:{uniforms:Xt([ce.common,ce.displacementmap,{referencePosition:{value:new b},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:Be.distance_vert,fragmentShader:Be.distance_frag},shadow:{uniforms:Xt([ce.lights,ce.fog,{color:{value:new Oe(0)},opacity:{value:1}}]),vertexShader:Be.shadow_vert,fragmentShader:Be.shadow_frag}};en.physical={uniforms:Xt([en.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new Ue},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new Ue},clearcoatNormalScale:{value:new ne(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new Ue},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new Ue},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new Ue},sheen:{value:0},sheenColor:{value:new Oe(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new Ue},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new Ue},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new Ue},transmissionSamplerSize:{value:new ne},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new Ue},attenuationDistance:{value:0},attenuationColor:{value:new Oe(0)},specularColor:{value:new Oe(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new Ue},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new Ue},anisotropyVector:{value:new ne},anisotropyMap:{value:null},anisotropyMapTransform:{value:new Ue}}]),vertexShader:Be.meshphysical_vert,fragmentShader:Be.meshphysical_frag};var Tl={r:0,b:0,g:0},Qg=new Le,Bf=new Ue;function e0(r,e,t,i,n,s){let a=new Oe(0),o,l,c=n===!0?0:1,h=null,u=0,p=null;function d(f){let x=f.isScene===!0?f.background:null;if(x&&x.isTexture){let g=f.backgroundBlurriness>0;x=e.get(x,g)}return x}function m(f,x){f.getRGB(Tl,Mu(r)),t.buffers.color.setClear(Tl.r,Tl.g,Tl.b,x,s)}return{getClearColor:function(){return a},setClearColor:function(f,x=1){a.set(f),c=x,m(a,c)},getClearAlpha:function(){return c},setClearAlpha:function(f){c=f,m(a,c)},render:function(f){let x=!1,g=d(f);g===null?m(a,c):g&&g.isColor&&(m(g,1),x=!0);let v=r.xr.getEnvironmentBlendMode();v==="additive"?t.buffers.color.setClear(0,0,0,1,s):v==="alpha-blend"&&t.buffers.color.setClear(0,0,0,0,s),(r.autoClear||x)&&(t.buffers.depth.setTest(!0),t.buffers.depth.setMask(!0),t.buffers.color.setMask(!0),r.clear(r.autoClearColor,r.autoClearDepth,r.autoClearStencil))},addToRenderList:function(f,x){let g=d(x);g&&(g.isCubeTexture||g.mapping===ca)?(l===void 0&&(l=new qe(new ar(1,1,1),new Ye({name:"BackgroundCubeMaterial",uniforms:pr(en.backgroundCube.uniforms),vertexShader:en.backgroundCube.vertexShader,fragmentShader:en.backgroundCube.fragmentShader,side:ni,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),l.geometry.deleteAttribute("normal"),l.geometry.deleteAttribute("uv"),l.onBeforeRender=function(v,_,S){this.matrixWorld.copyPosition(S.matrixWorld)},Object.defineProperty(l.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),i.update(l)),l.material.uniforms.envMap.value=g,l.material.uniforms.backgroundBlurriness.value=x.backgroundBlurriness,l.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,l.material.uniforms.backgroundRotation.value.setFromMatrix4(Qg.makeRotationFromEuler(x.backgroundRotation)).transpose(),g.isCubeTexture&&g.isRenderTargetTexture===!1&&l.material.uniforms.backgroundRotation.value.premultiply(Bf),l.material.toneMapped=We.getTransfer(g.colorSpace)!==Qe,h===g&&u===g.version&&p===r.toneMapping||(l.material.needsUpdate=!0,h=g,u=g.version,p=r.toneMapping),l.layers.enableAll(),f.unshift(l,l.geometry,l.material,0,0,null)):g&&g.isTexture&&(o===void 0&&(o=new qe(new ei(2,2),new Ye({name:"BackgroundMaterial",uniforms:pr(en.background.uniforms),vertexShader:en.background.vertexShader,fragmentShader:en.background.fragmentShader,side:Bn,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),o.geometry.deleteAttribute("normal"),Object.defineProperty(o.material,"map",{get:function(){return this.uniforms.t2D.value}}),i.update(o)),o.material.uniforms.t2D.value=g,o.material.uniforms.backgroundIntensity.value=x.backgroundIntensity,o.material.toneMapped=We.getTransfer(g.colorSpace)!==Qe,g.matrixAutoUpdate===!0&&g.updateMatrix(),o.material.uniforms.uvTransform.value.copy(g.matrix),h===g&&u===g.version&&p===r.toneMapping||(o.material.needsUpdate=!0,h=g,u=g.version,p=r.toneMapping),o.layers.enableAll(),f.unshift(o,o.geometry,o.material,0,0,null))},dispose:function(){l!==void 0&&(l.geometry.dispose(),l.material.dispose(),l=void 0),o!==void 0&&(o.geometry.dispose(),o.material.dispose(),o=void 0)}}}function t0(r,e){let t=r.getParameter(r.MAX_VERTEX_ATTRIBS),i={},n=c(null),s=n,a=!1;function o(g){return r.bindVertexArray(g)}function l(g){return r.deleteVertexArray(g)}function c(g){let v=[],_=[],S=[];for(let T=0;T<t;T++)v[T]=0,_[T]=0,S[T]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:v,enabledAttributes:_,attributeDivisors:S,object:g,attributes:{},index:null}}function h(){let g=s.newAttributes;for(let v=0,_=g.length;v<_;v++)g[v]=0}function u(g){p(g,0)}function p(g,v){let _=s.newAttributes,S=s.enabledAttributes,T=s.attributeDivisors;_[g]=1,S[g]===0&&(r.enableVertexAttribArray(g),S[g]=1),T[g]!==v&&(r.vertexAttribDivisor(g,v),T[g]=v)}function d(){let g=s.newAttributes,v=s.enabledAttributes;for(let _=0,S=v.length;_<S;_++)v[_]!==g[_]&&(r.disableVertexAttribArray(_),v[_]=0)}function m(g,v,_,S,T,y,E){E===!0?r.vertexAttribIPointer(g,v,_,T,y):r.vertexAttribPointer(g,v,_,S,T,y)}function f(){x(),a=!0,s!==n&&(s=n,o(s.object))}function x(){n.geometry=null,n.program=null,n.wireframe=!1}return{setup:function(g,v,_,S,T){let y=!1,E=(function(D,L,I,B){let O=B.wireframe===!0,j=i[L.id];j===void 0&&(j={},i[L.id]=j);let H=D.isInstancedMesh===!0?D.id:0,z=j[H];z===void 0&&(z={},j[H]=z);let W=z[I.id];W===void 0&&(W={},z[I.id]=W);let X=W[O];return X===void 0&&(X=c(r.createVertexArray()),W[O]=X),X})(g,S,_,v);s!==E&&(s=E,o(s.object)),y=(function(D,L,I,B){let O=s.attributes,j=L.attributes,H=0,z=I.getAttributes();for(let W in z)if(z[W].location>=0){let X=O[W],$=j[W];if($===void 0&&(W==="instanceMatrix"&&D.instanceMatrix&&($=D.instanceMatrix),W==="instanceColor"&&D.instanceColor&&($=D.instanceColor)),X===void 0||X.attribute!==$||$&&X.data!==$.data)return!0;H++}return s.attributesNum!==H||s.index!==B})(g,S,_,T),y&&(function(D,L,I,B){let O={},j=L.attributes,H=0,z=I.getAttributes();for(let W in z)if(z[W].location>=0){let X=j[W];X===void 0&&(W==="instanceMatrix"&&D.instanceMatrix&&(X=D.instanceMatrix),W==="instanceColor"&&D.instanceColor&&(X=D.instanceColor));let $={};$.attribute=X,X&&X.data&&($.data=X.data),O[W]=$,H++}s.attributes=O,s.attributesNum=H,s.index=B})(g,S,_,T),T!==null&&e.update(T,r.ELEMENT_ARRAY_BUFFER),(y||a)&&(a=!1,(function(D,L,I,B){h();let O=B.attributes,j=I.getAttributes(),H=L.defaultAttributeValues;for(let z in j){let W=j[z];if(W.location>=0){let X=O[z];if(X===void 0&&(z==="instanceMatrix"&&D.instanceMatrix&&(X=D.instanceMatrix),z==="instanceColor"&&D.instanceColor&&(X=D.instanceColor)),X!==void 0){let $=X.normalized,he=X.itemSize,we=e.get(X);if(we===void 0)continue;let ge=we.buffer,ye=we.type,ie=we.bytesPerElement,ue=ye===r.INT||ye===r.UNSIGNED_INT||X.gpuType===ul;if(X.isInterleavedBufferAttribute){let le=X.data,me=le.stride,Fe=X.offset;if(le.isInstancedInterleavedBuffer){for(let Q=0;Q<W.locationSize;Q++)p(W.location+Q,le.meshPerAttribute);D.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=le.meshPerAttribute*le.count)}else for(let Q=0;Q<W.locationSize;Q++)u(W.location+Q);r.bindBuffer(r.ARRAY_BUFFER,ge);for(let Q=0;Q<W.locationSize;Q++)m(W.location+Q,he/W.locationSize,ye,$,me*ie,(Fe+he/W.locationSize*Q)*ie,ue)}else{if(X.isInstancedBufferAttribute){for(let le=0;le<W.locationSize;le++)p(W.location+le,X.meshPerAttribute);D.isInstancedMesh!==!0&&B._maxInstanceCount===void 0&&(B._maxInstanceCount=X.meshPerAttribute*X.count)}else for(let le=0;le<W.locationSize;le++)u(W.location+le);r.bindBuffer(r.ARRAY_BUFFER,ge);for(let le=0;le<W.locationSize;le++)m(W.location+le,he/W.locationSize,ye,$,he*ie,he/W.locationSize*le*ie,ue)}}else if(H!==void 0){let $=H[z];if($!==void 0)switch($.length){case 2:r.vertexAttrib2fv(W.location,$);break;case 3:r.vertexAttrib3fv(W.location,$);break;case 4:r.vertexAttrib4fv(W.location,$);break;default:r.vertexAttrib1fv(W.location,$)}}}}d()})(g,v,_,S),T!==null&&r.bindBuffer(r.ELEMENT_ARRAY_BUFFER,e.get(T).buffer))},reset:f,resetDefaultState:x,dispose:function(){f();for(let g in i){let v=i[g];for(let _ in v){let S=v[_];for(let T in S){let y=S[T];for(let E in y)l(y[E].object),delete y[E];delete S[T]}}delete i[g]}},releaseStatesOfGeometry:function(g){if(i[g.id]===void 0)return;let v=i[g.id];for(let _ in v){let S=v[_];for(let T in S){let y=S[T];for(let E in y)l(y[E].object),delete y[E];delete S[T]}}delete i[g.id]},releaseStatesOfObject:function(g){for(let v in i){let _=i[v],S=g.isInstancedMesh===!0?g.id:0,T=_[S];if(T!==void 0){for(let y in T){let E=T[y];for(let D in E)l(E[D].object),delete E[D];delete T[y]}delete _[S],Object.keys(_).length===0&&delete i[v]}}},releaseStatesOfProgram:function(g){for(let v in i){let _=i[v];for(let S in _){let T=_[S];if(T[g.id]===void 0)continue;let y=T[g.id];for(let E in y)l(y[E].object),delete y[E];delete T[g.id]}}},initAttributes:h,enableAttribute:u,disableUnusedAttributes:d}}function i0(r,e,t){let i;this.setMode=function(n){i=n},this.render=function(n,s){r.drawArrays(i,n,s),t.update(s,i,1)},this.renderInstances=function(n,s,a){a!==0&&(r.drawArraysInstanced(i,n,s,a),t.update(s,i,a))},this.renderMultiDraw=function(n,s,a){if(a===0)return;e.get("WEBGL_multi_draw").multiDrawArraysWEBGL(i,n,0,s,0,a);let o=0;for(let l=0;l<a;l++)o+=s[l];t.update(o,i,1)}}function n0(r,e,t,i){let n;function s(h){if(h==="highp"){if(r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.HIGH_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.HIGH_FLOAT).precision>0)return"highp";h="mediump"}return h==="mediump"&&r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.MEDIUM_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let a=t.precision!==void 0?t.precision:"highp",o=s(a);o!==a&&(Ae("WebGLRenderer:",a,"not supported, using",o,"instead."),a=o);let l=t.logarithmicDepthBuffer===!0,c=t.reversedDepthBuffer===!0&&e.has("EXT_clip_control");return t.reversedDepthBuffer===!0&&c===!1&&Ae("WebGLRenderer: Unable to use reversed depth buffer due to missing EXT_clip_control extension. Fallback to default depth buffer."),{isWebGL2:!0,getMaxAnisotropy:function(){if(n!==void 0)return n;if(e.has("EXT_texture_filter_anisotropic")===!0){let h=e.get("EXT_texture_filter_anisotropic");n=r.getParameter(h.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else n=0;return n},getMaxPrecision:s,textureFormatReadable:function(h){return h===Ni||i.convert(h)===r.getParameter(r.IMPLEMENTATION_COLOR_READ_FORMAT)},textureTypeReadable:function(h){let u=h===$i&&(e.has("EXT_color_buffer_half_float")||e.has("EXT_color_buffer_float"));return!(h!==di&&i.convert(h)!==r.getParameter(r.IMPLEMENTATION_COLOR_READ_TYPE)&&h!==Si&&!u)},precision:a,logarithmicDepthBuffer:l,reversedDepthBuffer:c,maxTextures:r.getParameter(r.MAX_TEXTURE_IMAGE_UNITS),maxVertexTextures:r.getParameter(r.MAX_VERTEX_TEXTURE_IMAGE_UNITS),maxTextureSize:r.getParameter(r.MAX_TEXTURE_SIZE),maxCubemapSize:r.getParameter(r.MAX_CUBE_MAP_TEXTURE_SIZE),maxAttributes:r.getParameter(r.MAX_VERTEX_ATTRIBS),maxVertexUniforms:r.getParameter(r.MAX_VERTEX_UNIFORM_VECTORS),maxVaryings:r.getParameter(r.MAX_VARYING_VECTORS),maxFragmentUniforms:r.getParameter(r.MAX_FRAGMENT_UNIFORM_VECTORS),maxSamples:r.getParameter(r.MAX_SAMPLES),samples:r.getParameter(r.SAMPLES)}}function r0(r){let e=this,t=null,i=0,n=!1,s=!1,a=new ji,o=new Ue,l={value:null,needsUpdate:!1};function c(h,u,p,d){let m=h!==null?h.length:0,f=null;if(m!==0){if(f=l.value,d!==!0||f===null){let x=p+4*m,g=u.matrixWorldInverse;o.getNormalMatrix(g),(f===null||f.length<x)&&(f=new Float32Array(x));for(let v=0,_=p;v!==m;++v,_+=4)a.copy(h[v]).applyMatrix4(g,o),a.normal.toArray(f,_),f[_+3]=a.constant}l.value=f,l.needsUpdate=!0}return e.numPlanes=m,e.numIntersection=0,f}this.uniform=l,this.numPlanes=0,this.numIntersection=0,this.init=function(h,u){let p=h.length!==0||u||i!==0||n;return n=u,i=h.length,p},this.beginShadows=function(){s=!0,c(null)},this.endShadows=function(){s=!1},this.setGlobalState=function(h,u){t=c(h,u,0)},this.setState=function(h,u,p){let d=h.clippingPlanes,m=h.clipIntersection,f=h.clipShadows,x=r.get(h);if(!n||d===null||d.length===0||s&&!f)s?c(null):(function(){l.value!==t&&(l.value=t,l.needsUpdate=i>0),e.numPlanes=i,e.numIntersection=0})();else{let g=s?0:i,v=4*g,_=x.clippingState||null;l.value=_,_=c(d,u,v,p);for(let S=0;S!==v;++S)_[S]=t[S];x.clippingState=_,this.numIntersection=m?this.numPlanes:0,this.numPlanes+=g}}}Bf.set(-1,0,0,0,1,0,0,0,1);var mf=[.125,.215,.35,.446,.526,.582],ua=20,da=new Qr,gf=new Oe,Ru=null,Pu=0,Iu=0,Lu=!1,s0=new b,Al=class{constructor(e){this._renderer=e,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._sizeLods=[],this._sigmas=[],this._lodMeshes=[],this._backgroundBox=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._blurMaterial=null,this._ggxMaterial=null}fromScene(e,t=0,i=.1,n=100,s={}){let{size:a=256,position:o=s0}=s;Ru=this._renderer.getRenderTarget(),Pu=this._renderer.getActiveCubeFace(),Iu=this._renderer.getActiveMipmapLevel(),Lu=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(a);let l=this._allocateTargets();return l.depthBuffer=!0,this._sceneToCubeUV(e,i,n,l,o),t>0&&this._blur(l,0,0,t),this._applyPMREM(l),this._cleanup(l),l}fromEquirectangular(e,t=null){return this._fromTexture(e,t)}fromCubemap(e,t=null){return this._fromTexture(e,t)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=_f(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=xf(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose(),this._backgroundBox!==null&&(this._backgroundBox.geometry.dispose(),this._backgroundBox.material.dispose())}_setSize(e){this._lodMax=Math.floor(Math.log2(e)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._ggxMaterial!==null&&this._ggxMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let e=0;e<this._lodMeshes.length;e++)this._lodMeshes[e].geometry.dispose()}_cleanup(e){this._renderer.setRenderTarget(Ru,Pu,Iu),this._renderer.xr.enabled=Lu,e.scissorTest=!1,ss(e,0,0,e.width,e.height)}_fromTexture(e,t){e.mapping===is||e.mapping===lr?this._setSize(e.image.length===0?16:e.image[0].width||e.image[0].image.width):this._setSize(e.image.width/4),Ru=this._renderer.getRenderTarget(),Pu=this._renderer.getActiveCubeFace(),Iu=this._renderer.getActiveMipmapLevel(),Lu=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;let i=t||this._allocateTargets();return this._textureToCubeUV(e,i),this._applyPMREM(i),this._cleanup(i),i}_allocateTargets(){let e=3*Math.max(this._cubeSize,112),t=4*this._cubeSize,i={magFilter:Nt,minFilter:Nt,generateMipmaps:!1,type:$i,format:Ni,colorSpace:Is,depthBuffer:!1},n=vf(e,t,i);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==e||this._pingPongRenderTarget.height!==t){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=vf(e,t,i);let{_lodMax:s}=this;({lodMeshes:this._lodMeshes,sizeLods:this._sizeLods,sigmas:this._sigmas}=(function(a){let o=[],l=[],c=[],h=a,u=a-4+1+mf.length;for(let p=0;p<u;p++){let d=Math.pow(2,h);o.push(d);let m=1/d;p>a-4?m=mf[p-a+4-1]:p===0&&(m=0),l.push(m);let f=1/(d-2),x=-f,g=1+f,v=[x,x,g,x,g,g,x,x,g,g,x,g],_=6,S=6,T=3,y=2,E=1,D=new Float32Array(T*S*_),L=new Float32Array(y*S*_),I=new Float32Array(E*S*_);for(let O=0;O<_;O++){let j=O%3*2/3-1,H=O>2?0:-1,z=[j,H,0,j+2/3,H,0,j+2/3,H+1,0,j,H,0,j+2/3,H+1,0,j,H+1,0];D.set(z,T*S*O),L.set(v,y*S*O);let W=[O,O,O,O,O,O];I.set(W,E*S*O)}let B=new Ke;B.setAttribute("position",new Qt(D,T)),B.setAttribute("uv",new Qt(L,y)),B.setAttribute("faceIndex",new Qt(I,E)),c.push(new qe(B,null)),h>4&&h--}return{lodMeshes:c,sizeLods:o,sigmas:l}})(s)),this._blurMaterial=(function(a,o,l){let c=new Float32Array(ua),h=new b(0,1,0);return new Ye({name:"SphericalGaussianBlur",defines:{n:ua,CUBEUV_TEXEL_WIDTH:1/o,CUBEUV_TEXEL_HEIGHT:1/l,CUBEUV_MAX_MIP:`${a}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:c},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:h}},vertexShader:El(),fragmentShader:`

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
		`,blending:Ji,depthTest:!1,depthWrite:!1})})(s,e,t),this._ggxMaterial=(function(a,o,l){return new Ye({name:"PMREMGGXConvolution",defines:{GGX_SAMPLES:256,CUBEUV_TEXEL_WIDTH:1/o,CUBEUV_TEXEL_HEIGHT:1/l,CUBEUV_MAX_MIP:`${a}.0`},uniforms:{envMap:{value:null},roughness:{value:0},mipInt:{value:0}},vertexShader:El(),fragmentShader:`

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
		`,blending:Ji,depthTest:!1,depthWrite:!1})})(s,e,t)}return n}_compileMaterial(e){let t=new qe(new Ke,e);this._renderer.compile(t,da)}_sceneToCubeUV(e,t,i,n,s){let a=new Ut(90,1,t,i),o=[1,-1,1,1,1,1],l=[1,1,1,-1,-1,-1],c=this._renderer,h=c.autoClear,u=c.toneMapping;c.getClearColor(gf),c.toneMapping=Ui,c.autoClear=!1,c.state.buffers.depth.getReversed()&&(c.setRenderTarget(n),c.clearDepth(),c.setRenderTarget(null)),this._backgroundBox===null&&(this._backgroundBox=new qe(new ar,new ks({name:"PMREM.Background",side:ni,depthWrite:!1,depthTest:!1})));let p=this._backgroundBox,d=p.material,m=!1,f=e.background;f?f.isColor&&(d.color.copy(f),e.background=null,m=!0):(d.color.copy(gf),m=!0);for(let x=0;x<6;x++){let g=x%3;g===0?(a.up.set(0,o[x],0),a.position.set(s.x,s.y,s.z),a.lookAt(s.x+l[x],s.y,s.z)):g===1?(a.up.set(0,0,o[x]),a.position.set(s.x,s.y,s.z),a.lookAt(s.x,s.y+l[x],s.z)):(a.up.set(0,o[x],0),a.position.set(s.x,s.y,s.z),a.lookAt(s.x,s.y,s.z+l[x]));let v=this._cubeSize;ss(n,g*v,x>2?v:0,v,v),c.setRenderTarget(n),m&&c.render(p,a),c.render(e,a)}c.toneMapping=u,c.autoClear=h,e.background=f}_textureToCubeUV(e,t){let i=this._renderer,n=e.mapping===is||e.mapping===lr;n?(this._cubemapMaterial===null&&(this._cubemapMaterial=_f()),this._cubemapMaterial.uniforms.flipEnvMap.value=e.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=xf());let s=n?this._cubemapMaterial:this._equirectMaterial,a=this._lodMeshes[0];a.material=s,s.uniforms.envMap.value=e;let o=this._cubeSize;ss(t,0,0,3*o,2*o),i.setRenderTarget(t),i.render(a,da)}_applyPMREM(e){let t=this._renderer,i=t.autoClear;t.autoClear=!1;let n=this._lodMeshes.length;for(let s=1;s<n;s++)this._applyGGXFilter(e,s-1,s);t.autoClear=i}_applyGGXFilter(e,t,i){let n=this._renderer,s=this._pingPongRenderTarget,a=this._ggxMaterial,o=this._lodMeshes[i];o.material=a;let l=a.uniforms,c=i/(this._lodMeshes.length-1),h=t/(this._lodMeshes.length-1),u=Math.sqrt(c*c-h*h)*(0+1.25*c),{_lodMax:p}=this,d=this._sizeLods[i],m=3*d*(i>p-4?i-p+4:0),f=4*(this._cubeSize-d);l.envMap.value=e.texture,l.roughness.value=u,l.mipInt.value=p-t,ss(s,m,f,3*d,2*d),n.setRenderTarget(s),n.render(o,da),l.envMap.value=s.texture,l.roughness.value=0,l.mipInt.value=p-i,ss(e,m,f,3*d,2*d),n.setRenderTarget(e),n.render(o,da)}_blur(e,t,i,n,s){let a=this._pingPongRenderTarget;this._halfBlur(e,a,t,i,n,"latitudinal",s),this._halfBlur(a,e,i,i,n,"longitudinal",s)}_halfBlur(e,t,i,n,s,a,o){let l=this._renderer,c=this._blurMaterial;a!=="latitudinal"&&a!=="longitudinal"&&Ee("blur direction must be either latitudinal or longitudinal!");let h=this._lodMeshes[n];h.material=c;let u=c.uniforms,p=this._sizeLods[i]-1,d=isFinite(s)?Math.PI/(2*p):2*Math.PI/39,m=s/d,f=isFinite(s)?1+Math.floor(3*m):ua;f>ua&&Ae(`sigmaRadians, ${s}, is too large and will clip, as it requested ${f} samples when the maximum is set to 20`);let x=[],g=0;for(let S=0;S<ua;++S){let T=S/m,y=Math.exp(-T*T/2);x.push(y),S===0?g+=y:S<f&&(g+=2*y)}for(let S=0;S<x.length;S++)x[S]=x[S]/g;u.envMap.value=e.texture,u.samples.value=f,u.weights.value=x,u.latitudinal.value=a==="latitudinal",o&&(u.poleAxis.value=o);let{_lodMax:v}=this;u.dTheta.value=d,u.mipInt.value=v-i;let _=this._sizeLods[n];ss(t,3*_*(n>v-4?n-v+4:0),4*(this._cubeSize-_),3*_,2*_),l.setRenderTarget(t),l.render(h,da)}};function vf(r,e,t){let i=new hi(r,e,t);return i.texture.mapping=ca,i.texture.name="PMREM.cubeUv",i.scissorTest=!0,i}function ss(r,e,t,i,n){r.viewport.set(e,t,i,n),r.scissor.set(e,t,i,n)}function xf(){return new Ye({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:El(),fragmentShader:`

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
		`,blending:Ji,depthTest:!1,depthWrite:!1})}function _f(){return new Ye({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:El(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Ji,depthTest:!1,depthWrite:!1})}function El(){return`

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
	`}var Cl=class extends hi{constructor(e=1,t={}){super(e,e,t),this.isWebGLCubeRenderTarget=!0;let i={width:e,height:e,depth:1},n=[i,i,i,i,i,i];this.texture=new Vs(n),this._setTextureOptions(t),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(e,t){this.texture.type=t.type,this.texture.colorSpace=t.colorSpace,this.texture.generateMipmaps=t.generateMipmaps,this.texture.minFilter=t.minFilter,this.texture.magFilter=t.magFilter;let i={uniforms:{tEquirect:{value:null}},vertexShader:`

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
			`},n=new ar(5,5,5),s=new Ye({name:"CubemapFromEquirect",uniforms:pr(i.uniforms),vertexShader:i.vertexShader,fragmentShader:i.fragmentShader,side:ni,blending:Ji});s.uniforms.tEquirect.value=t;let a=new qe(n,s),o=t.minFilter;return t.minFilter===cr&&(t.minFilter=Nt),new tl(1,10,this).update(e,a),t.minFilter=o,a.geometry.dispose(),a.material.dispose(),this}clear(e,t=!0,i=!0,n=!0){let s=e.getRenderTarget();for(let a=0;a<6;a++)e.setRenderTarget(this,a),e.clear(t,i,n);e.setRenderTarget(s)}};function a0(r){let e=new WeakMap,t=new WeakMap,i=null;function n(o,l){return l===ll?o.mapping=is:l===cl&&(o.mapping=lr),o}function s(o){let l=o.target;l.removeEventListener("dispose",s);let c=e.get(l);c!==void 0&&(e.delete(l),c.dispose())}function a(o){let l=o.target;l.removeEventListener("dispose",a);let c=t.get(l);c!==void 0&&(t.delete(l),c.dispose())}return{get:function(o,l=!1){return o==null?null:l?(function(c){if(c&&c.isTexture){let h=c.mapping,u=h===ll||h===cl,p=h===is||h===lr;if(u||p){let d=t.get(c),m=d!==void 0?d.texture.pmremVersion:0;if(c.isRenderTargetTexture&&c.pmremVersion!==m)return i===null&&(i=new Al(r)),d=u?i.fromEquirectangular(c,d):i.fromCubemap(c,d),d.texture.pmremVersion=c.pmremVersion,t.set(c,d),d.texture;if(d!==void 0)return d.texture;{let f=c.image;return u&&f&&f.height>0||p&&f&&(function(x){let g=0,v=6;for(let _=0;_<v;_++)x[_]!==void 0&&g++;return g===v})(f)?(i===null&&(i=new Al(r)),d=u?i.fromEquirectangular(c):i.fromCubemap(c),d.texture.pmremVersion=c.pmremVersion,t.set(c,d),c.addEventListener("dispose",a),d.texture):null}}}return c})(o):(function(c){if(c&&c.isTexture){let h=c.mapping;if(h===ll||h===cl){if(e.has(c))return n(e.get(c).texture,c.mapping);{let u=c.image;if(u&&u.height>0){let p=new Cl(u.height);return p.fromEquirectangularTexture(r,c),e.set(c,p),c.addEventListener("dispose",s),n(p.texture,c.mapping)}return null}}}return c})(o)},dispose:function(){e=new WeakMap,t=new WeakMap,i!==null&&(i.dispose(),i=null)}}}function o0(r){let e={};function t(i){if(e[i]!==void 0)return e[i];let n=r.getExtension(i);return e[i]=n,n}return{has:function(i){return t(i)!==null},init:function(){t("EXT_color_buffer_float"),t("WEBGL_clip_cull_distance"),t("OES_texture_float_linear"),t("EXT_color_buffer_half_float"),t("WEBGL_multisampled_render_to_texture"),t("WEBGL_render_shared_exponent")},get:function(i){let n=t(i);return n===null&&er("WebGLRenderer: "+i+" extension not supported."),n}}}function l0(r,e,t,i){let n={},s=new WeakMap;function a(l){let c=l.target;c.index!==null&&e.remove(c.index);for(let u in c.attributes)e.remove(c.attributes[u]);c.removeEventListener("dispose",a),delete n[c.id];let h=s.get(c);h&&(e.remove(h),s.delete(c)),i.releaseStatesOfGeometry(c),c.isInstancedBufferGeometry===!0&&delete c._maxInstanceCount,t.memory.geometries--}function o(l){let c=[],h=l.index,u=l.attributes.position,p=0;if(u===void 0)return;if(h!==null){let f=h.array;p=h.version;for(let x=0,g=f.length;x<g;x+=3){let v=f[x+0],_=f[x+1],S=f[x+2];c.push(v,_,_,S,S,v)}}else{let f=u.array;p=u.version;for(let x=0,g=f.length/3-1;x<g;x+=3){let v=x+0,_=x+1,S=x+2;c.push(v,_,_,S,S,v)}}let d=new(u.count>=65535?Bs:Os)(c,1);d.version=p;let m=s.get(l);m&&e.remove(m),s.set(l,d)}return{get:function(l,c){return n[c.id]===!0||(c.addEventListener("dispose",a),n[c.id]=!0,t.memory.geometries++),c},update:function(l){let c=l.attributes;for(let h in c)e.update(c[h],r.ARRAY_BUFFER)},getWireframeAttribute:function(l){let c=s.get(l);if(c){let h=l.index;h!==null&&c.version<h.version&&o(l)}else o(l);return s.get(l)}}}function c0(r,e,t){let i,n,s;this.setMode=function(a){i=a},this.setIndex=function(a){n=a.type,s=a.bytesPerElement},this.render=function(a,o){r.drawElements(i,o,n,a*s),t.update(o,i,1)},this.renderInstances=function(a,o,l){l!==0&&(r.drawElementsInstanced(i,o,n,a*s,l),t.update(o,i,l))},this.renderMultiDraw=function(a,o,l){if(l===0)return;e.get("WEBGL_multi_draw").multiDrawElementsWEBGL(i,o,0,n,a,0,l);let c=0;for(let h=0;h<l;h++)c+=o[h];t.update(c,i,1)}}function h0(r){let e={frame:0,calls:0,triangles:0,points:0,lines:0};return{memory:{geometries:0,textures:0},render:e,programs:null,autoReset:!0,reset:function(){e.calls=0,e.triangles=0,e.points=0,e.lines=0},update:function(t,i,n){switch(e.calls++,i){case r.TRIANGLES:e.triangles+=n*(t/3);break;case r.LINES:e.lines+=n*(t/2);break;case r.LINE_STRIP:e.lines+=n*(t-1);break;case r.LINE_LOOP:e.lines+=n*t;break;case r.POINTS:e.points+=n*t;break;default:Ee("WebGLInfo: Unknown draw mode:",i)}}}}function u0(r,e,t){let i=new WeakMap,n=new nt;return{update:function(s,a,o){let l=s.morphTargetInfluences,c=a.morphAttributes.position||a.morphAttributes.normal||a.morphAttributes.color,h=c!==void 0?c.length:0,u=i.get(a);if(u===void 0||u.count!==h){let D=function(){y.dispose(),i.delete(a),a.removeEventListener("dispose",D)};u!==void 0&&u.texture.dispose();let p=a.morphAttributes.position!==void 0,d=a.morphAttributes.normal!==void 0,m=a.morphAttributes.color!==void 0,f=a.morphAttributes.position||[],x=a.morphAttributes.normal||[],g=a.morphAttributes.color||[],v=0;p===!0&&(v=1),d===!0&&(v=2),m===!0&&(v=3);let _=a.attributes.position.count*v,S=1;_>e.maxTextureSize&&(S=Math.ceil(_/e.maxTextureSize),_=e.maxTextureSize);let T=new Float32Array(_*S*4*h),y=new Ns(T,_,S,h);y.type=Si,y.needsUpdate=!0;let E=4*v;for(let L=0;L<h;L++){let I=f[L],B=x[L],O=g[L],j=_*S*4*L;for(let H=0;H<I.count;H++){let z=H*E;p===!0&&(n.fromBufferAttribute(I,H),T[j+z+0]=n.x,T[j+z+1]=n.y,T[j+z+2]=n.z,T[j+z+3]=0),d===!0&&(n.fromBufferAttribute(B,H),T[j+z+4]=n.x,T[j+z+5]=n.y,T[j+z+6]=n.z,T[j+z+7]=0),m===!0&&(n.fromBufferAttribute(O,H),T[j+z+8]=n.x,T[j+z+9]=n.y,T[j+z+10]=n.z,T[j+z+11]=O.itemSize===4?n.w:1)}}u={count:h,texture:y,size:new ne(_,S)},i.set(a,u),a.addEventListener("dispose",D)}if(s.isInstancedMesh===!0&&s.morphTexture!==null)o.getUniforms().setValue(r,"morphTexture",s.morphTexture,t);else{let p=0;for(let m=0;m<l.length;m++)p+=l[m];let d=a.morphTargetsRelative?1:1-p;o.getUniforms().setValue(r,"morphTargetBaseInfluence",d),o.getUniforms().setValue(r,"morphTargetInfluences",l)}o.getUniforms().setValue(r,"morphTargetsTexture",u.texture,t),o.getUniforms().setValue(r,"morphTargetsTextureSize",u.size)}}}function d0(r,e,t,i,n){let s=new WeakMap;function a(o){let l=o.target;l.removeEventListener("dispose",a),i.releaseStatesOfObject(l),t.remove(l.instanceMatrix),l.instanceColor!==null&&t.remove(l.instanceColor)}return{update:function(o){let l=n.render.frame,c=o.geometry,h=e.get(o,c);if(s.get(h)!==l&&(e.update(h),s.set(h,l)),o.isInstancedMesh&&(o.hasEventListener("dispose",a)===!1&&o.addEventListener("dispose",a),s.get(o)!==l&&(t.update(o.instanceMatrix,r.ARRAY_BUFFER),o.instanceColor!==null&&t.update(o.instanceColor,r.ARRAY_BUFFER),s.set(o,l))),o.isSkinnedMesh){let u=o.skeleton;s.get(u)!==l&&(u.update(),s.set(u,l))}return h},dispose:function(){s=new WeakMap}}}var p0={[Ch]:"LINEAR_TONE_MAPPING",[Rh]:"REINHARD_TONE_MAPPING",[Ph]:"CINEON_TONE_MAPPING",[Ih]:"ACES_FILMIC_TONE_MAPPING",[Dh]:"AGX_TONE_MAPPING",[Uh]:"NEUTRAL_TONE_MAPPING",[Lh]:"CUSTOM_TONE_MAPPING"};function f0(r,e,t,i,n,s){let a=new hi(e,t,{type:r,depthBuffer:n,stencilBuffer:s,samples:i?4:0,depthTexture:n?new vn(e,t):void 0}),o=new hi(e,t,{type:$i,depthBuffer:!1,stencilBuffer:!1}),l=new Ke;l.setAttribute("position",new _e([-1,3,0,-1,-1,0,3,-1,0],3)),l.setAttribute("uv",new _e([0,2,0,0,2,0],2));let c=new Vo({uniforms:{tDiffuse:{value:null}},vertexShader:`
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
			}`,depthTest:!1,depthWrite:!1}),h=new qe(l,c),u=new Qr(-1,1,1,-1,0,1),p,d=null,m=null,f=!1,x=null,g=[],v=!1;this.setSize=function(_,S){a.setSize(_,S),o.setSize(_,S);for(let T=0;T<g.length;T++){let y=g[T];y.setSize&&y.setSize(_,S)}},this.setEffects=function(_){g=_,v=g.length>0&&g[0].isRenderPass===!0;let S=a.width,T=a.height;for(let y=0;y<g.length;y++){let E=g[y];E.setSize&&E.setSize(S,T)}},this.begin=function(_,S){if(f||_.toneMapping===Ui&&g.length===0)return!1;if(x=S,S!==null){let T=S.width,y=S.height;a.width===T&&a.height===y||this.setSize(T,y)}return v===!1&&_.setRenderTarget(a),p=_.toneMapping,_.toneMapping=Ui,!0},this.hasRenderPass=function(){return v},this.end=function(_,S){_.toneMapping=p,f=!0;let T=a,y=o;for(let E=0;E<g.length;E++){let D=g[E];if(D.enabled!==!1&&(D.render(_,y,T,S),D.needsSwap!==!1)){let L=T;T=y,y=L}}if(d!==_.outputColorSpace||m!==_.toneMapping){d=_.outputColorSpace,m=_.toneMapping,c.defines={},We.getTransfer(d)===Qe&&(c.defines.SRGB_TRANSFER="");let E=p0[m];E&&(c.defines[E]=""),c.needsUpdate=!0}c.uniforms.tDiffuse.value=T.texture,_.setRenderTarget(x),_.render(h,u),x=null,f=!1},this.isCompositing=function(){return f},this.dispose=function(){a.depthTexture&&a.depthTexture.dispose(),a.dispose(),o.dispose(),l.dispose(),c.dispose()}}var zf=new zt,Nu=new vn(1,1),kf=new Ns,Gf=new mo,Vf=new Vs,yf=[],Mf=[],Sf=new Float32Array(16),bf=new Float32Array(9),Tf=new Float32Array(4);function os(r,e,t){let i=r[0];if(i<=0||i>0)return r;let n=e*t,s=yf[n];if(s===void 0&&(s=new Float32Array(n),yf[n]=s),e!==0){i.toArray(s,0);for(let a=1,o=0;a!==e;++a)o+=t,r[a].toArray(s,o)}return s}function Rt(r,e){if(r.length!==e.length)return!1;for(let t=0,i=r.length;t<i;t++)if(r[t]!==e[t])return!1;return!0}function Pt(r,e){for(let t=0,i=e.length;t<i;t++)r[t]=e[t]}function Pl(r,e){let t=Mf[e];t===void 0&&(t=new Int32Array(e),Mf[e]=t);for(let i=0;i!==e;++i)t[i]=r.allocateTextureUnit();return t}function m0(r,e){let t=this.cache;t[0]!==e&&(r.uniform1f(this.addr,e),t[0]=e)}function g0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(r.uniform2f(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Rt(t,e))return;r.uniform2fv(this.addr,e),Pt(t,e)}}function v0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(r.uniform3f(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else if(e.r!==void 0)t[0]===e.r&&t[1]===e.g&&t[2]===e.b||(r.uniform3f(this.addr,e.r,e.g,e.b),t[0]=e.r,t[1]=e.g,t[2]=e.b);else{if(Rt(t,e))return;r.uniform3fv(this.addr,e),Pt(t,e)}}function x0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(r.uniform4f(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Rt(t,e))return;r.uniform4fv(this.addr,e),Pt(t,e)}}function _0(r,e){let t=this.cache,i=e.elements;if(i===void 0){if(Rt(t,e))return;r.uniformMatrix2fv(this.addr,!1,e),Pt(t,e)}else{if(Rt(t,i))return;Tf.set(i),r.uniformMatrix2fv(this.addr,!1,Tf),Pt(t,i)}}function y0(r,e){let t=this.cache,i=e.elements;if(i===void 0){if(Rt(t,e))return;r.uniformMatrix3fv(this.addr,!1,e),Pt(t,e)}else{if(Rt(t,i))return;bf.set(i),r.uniformMatrix3fv(this.addr,!1,bf),Pt(t,i)}}function M0(r,e){let t=this.cache,i=e.elements;if(i===void 0){if(Rt(t,e))return;r.uniformMatrix4fv(this.addr,!1,e),Pt(t,e)}else{if(Rt(t,i))return;Sf.set(i),r.uniformMatrix4fv(this.addr,!1,Sf),Pt(t,i)}}function S0(r,e){let t=this.cache;t[0]!==e&&(r.uniform1i(this.addr,e),t[0]=e)}function b0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(r.uniform2i(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Rt(t,e))return;r.uniform2iv(this.addr,e),Pt(t,e)}}function T0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(r.uniform3i(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Rt(t,e))return;r.uniform3iv(this.addr,e),Pt(t,e)}}function w0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(r.uniform4i(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Rt(t,e))return;r.uniform4iv(this.addr,e),Pt(t,e)}}function A0(r,e){let t=this.cache;t[0]!==e&&(r.uniform1ui(this.addr,e),t[0]=e)}function E0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y||(r.uniform2ui(this.addr,e.x,e.y),t[0]=e.x,t[1]=e.y);else{if(Rt(t,e))return;r.uniform2uiv(this.addr,e),Pt(t,e)}}function C0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z||(r.uniform3ui(this.addr,e.x,e.y,e.z),t[0]=e.x,t[1]=e.y,t[2]=e.z);else{if(Rt(t,e))return;r.uniform3uiv(this.addr,e),Pt(t,e)}}function R0(r,e){let t=this.cache;if(e.x!==void 0)t[0]===e.x&&t[1]===e.y&&t[2]===e.z&&t[3]===e.w||(r.uniform4ui(this.addr,e.x,e.y,e.z,e.w),t[0]=e.x,t[1]=e.y,t[2]=e.z,t[3]=e.w);else{if(Rt(t,e))return;r.uniform4uiv(this.addr,e),Pt(t,e)}}function P0(r,e,t){let i=this.cache,n=t.allocateTextureUnit(),s;i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),this.type===r.SAMPLER_2D_SHADOW?(Nu.compareFunction=t.isReversedDepthBuffer()?bl:Sl,s=Nu):s=zf,t.setTexture2D(e||s,n)}function I0(r,e,t){let i=this.cache,n=t.allocateTextureUnit();i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),t.setTexture3D(e||Gf,n)}function L0(r,e,t){let i=this.cache,n=t.allocateTextureUnit();i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),t.setTextureCube(e||Vf,n)}function D0(r,e,t){let i=this.cache,n=t.allocateTextureUnit();i[0]!==n&&(r.uniform1i(this.addr,n),i[0]=n),t.setTexture2DArray(e||kf,n)}function U0(r,e){r.uniform1fv(this.addr,e)}function N0(r,e){let t=os(e,this.size,2);r.uniform2fv(this.addr,t)}function F0(r,e){let t=os(e,this.size,3);r.uniform3fv(this.addr,t)}function O0(r,e){let t=os(e,this.size,4);r.uniform4fv(this.addr,t)}function B0(r,e){let t=os(e,this.size,4);r.uniformMatrix2fv(this.addr,!1,t)}function z0(r,e){let t=os(e,this.size,9);r.uniformMatrix3fv(this.addr,!1,t)}function k0(r,e){let t=os(e,this.size,16);r.uniformMatrix4fv(this.addr,!1,t)}function G0(r,e){r.uniform1iv(this.addr,e)}function V0(r,e){r.uniform2iv(this.addr,e)}function H0(r,e){r.uniform3iv(this.addr,e)}function W0(r,e){r.uniform4iv(this.addr,e)}function X0(r,e){r.uniform1uiv(this.addr,e)}function j0(r,e){r.uniform2uiv(this.addr,e)}function q0(r,e){r.uniform3uiv(this.addr,e)}function Y0(r,e){r.uniform4uiv(this.addr,e)}function Z0(r,e,t){let i=this.cache,n=e.length,s=Pl(t,n),a;Rt(i,s)||(r.uniform1iv(this.addr,s),Pt(i,s)),a=this.type===r.SAMPLER_2D_SHADOW?Nu:zf;for(let o=0;o!==n;++o)t.setTexture2D(e[o]||a,s[o])}function K0(r,e,t){let i=this.cache,n=e.length,s=Pl(t,n);Rt(i,s)||(r.uniform1iv(this.addr,s),Pt(i,s));for(let a=0;a!==n;++a)t.setTexture3D(e[a]||Gf,s[a])}function J0(r,e,t){let i=this.cache,n=e.length,s=Pl(t,n);Rt(i,s)||(r.uniform1iv(this.addr,s),Pt(i,s));for(let a=0;a!==n;++a)t.setTextureCube(e[a]||Vf,s[a])}function $0(r,e,t){let i=this.cache,n=e.length,s=Pl(t,n);Rt(i,s)||(r.uniform1iv(this.addr,s),Pt(i,s));for(let a=0;a!==n;++a)t.setTexture2DArray(e[a]||kf,s[a])}var Fu=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.setValue=(function(n){switch(n){case 5126:return m0;case 35664:return g0;case 35665:return v0;case 35666:return x0;case 35674:return _0;case 35675:return y0;case 35676:return M0;case 5124:case 35670:return S0;case 35667:case 35671:return b0;case 35668:case 35672:return T0;case 35669:case 35673:return w0;case 5125:return A0;case 36294:return E0;case 36295:return C0;case 36296:return R0;case 35678:case 36198:case 36298:case 36306:case 35682:return P0;case 35679:case 36299:case 36307:return I0;case 35680:case 36300:case 36308:case 36293:return L0;case 36289:case 36303:case 36311:case 36292:return D0}})(t.type)}},Ou=class{constructor(e,t,i){this.id=e,this.addr=i,this.cache=[],this.type=t.type,this.size=t.size,this.setValue=(function(n){switch(n){case 5126:return U0;case 35664:return N0;case 35665:return F0;case 35666:return O0;case 35674:return B0;case 35675:return z0;case 35676:return k0;case 5124:case 35670:return G0;case 35667:case 35671:return V0;case 35668:case 35672:return H0;case 35669:case 35673:return W0;case 5125:return X0;case 36294:return j0;case 36295:return q0;case 36296:return Y0;case 35678:case 36198:case 36298:case 36306:case 35682:return Z0;case 35679:case 36299:case 36307:return K0;case 35680:case 36300:case 36308:case 36293:return J0;case 36289:case 36303:case 36311:case 36292:return $0}})(t.type)}},Bu=class{constructor(e){this.id=e,this.seq=[],this.map={}}setValue(e,t,i){let n=this.seq;for(let s=0,a=n.length;s!==a;++s){let o=n[s];o.setValue(e,t[o.id],i)}}},Du=/(\w+)(\])?(\[|\.)?/g;function wf(r,e){r.seq.push(e),r.map[e.id]=e}function Q0(r,e,t){let i=r.name,n=i.length;for(Du.lastIndex=0;;){let s=Du.exec(i),a=Du.lastIndex,o=s[1],l=s[2]==="]",c=s[3];if(l&&(o|=0),c===void 0||c==="["&&a+2===n){wf(t,c===void 0?new Fu(o,r,e):new Ou(o,r,e));break}{let h=t.map[o];h===void 0&&(h=new Bu(o),wf(t,h)),t=h}}}var as=class{constructor(e,t){this.seq=[],this.map={};let i=e.getProgramParameter(t,e.ACTIVE_UNIFORMS);for(let a=0;a<i;++a){let o=e.getActiveUniform(t,a);Q0(o,e.getUniformLocation(t,o.name),this)}let n=[],s=[];for(let a of this.seq)a.type===e.SAMPLER_2D_SHADOW||a.type===e.SAMPLER_CUBE_SHADOW||a.type===e.SAMPLER_2D_ARRAY_SHADOW?n.push(a):s.push(a);n.length>0&&(this.seq=n.concat(s))}setValue(e,t,i,n){let s=this.map[t];s!==void 0&&s.setValue(e,i,n)}setOptional(e,t,i){let n=t[i];n!==void 0&&this.setValue(e,i,n)}static upload(e,t,i,n){for(let s=0,a=t.length;s!==a;++s){let o=t[s],l=i[o.id];l.needsUpdate!==!1&&o.setValue(e,l.value,n)}}static seqWithValue(e,t){let i=[];for(let n=0,s=e.length;n!==s;++n){let a=e[n];a.id in t&&i.push(a)}return i}};function Af(r,e,t){let i=r.createShader(e);return r.shaderSource(i,t),r.compileShader(i),i}var e1=0,Ef=new Ue;function Cf(r,e,t){let i=r.getShaderParameter(e,r.COMPILE_STATUS),n=(r.getShaderInfoLog(e)||"").trim();if(i&&n==="")return"";let s=/ERROR: 0:(\d+)/.exec(n);if(s){let a=parseInt(s[1]);return t.toUpperCase()+`

`+n+`

`+(function(o,l){let c=o.split(`
`),h=[],u=Math.max(l-6,0),p=Math.min(l+6,c.length);for(let d=u;d<p;d++){let m=d+1;h.push(`${m===l?">":" "} ${m}: ${c[d]}`)}return h.join(`
`)})(r.getShaderSource(e),a)}return n}function t1(r,e){let t=(function(i){We._getMatrix(Ef,We.workingColorSpace,i);let n=`mat3( ${Ef.elements.map(s=>s.toFixed(4))} )`;switch(We.getTransfer(i)){case Ls:return[n,"LinearTransferOETF"];case Qe:return[n,"sRGBTransferOETF"];default:return Ae("WebGLProgram: Unsupported color space: ",i),[n,"LinearTransferOETF"]}})(e);return[`vec4 ${r}( vec4 value ) {`,`	return ${t[1]}( vec4( value.rgb * ${t[0]}, value.a ) );`,"}"].join(`
`)}var i1={[Ch]:"Linear",[Rh]:"Reinhard",[Ph]:"Cineon",[Ih]:"ACESFilmic",[Dh]:"AgX",[Uh]:"Neutral",[Lh]:"Custom"};function n1(r,e){let t=i1[e];return t===void 0?(Ae("WebGLProgram: Unsupported toneMapping:",e),"vec3 "+r+"( vec3 color ) { return LinearToneMapping( color ); }"):"vec3 "+r+"( vec3 color ) { return "+t+"ToneMapping( color ); }"}var wl=new b;function r1(){return We.getLuminanceCoefficients(wl),["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${wl.x.toFixed(4)}, ${wl.y.toFixed(4)}, ${wl.z.toFixed(4)} );`,"	return dot( weights, rgb );","}"].join(`
`)}function pa(r){return r!==""}function Rf(r,e){let t=e.numSpotLightShadows+e.numSpotLightMaps-e.numSpotLightShadowsWithMaps;return r.replace(/NUM_DIR_LIGHTS/g,e.numDirLights).replace(/NUM_SPOT_LIGHTS/g,e.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,e.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,t).replace(/NUM_RECT_AREA_LIGHTS/g,e.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,e.numPointLights).replace(/NUM_HEMI_LIGHTS/g,e.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,e.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,e.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,e.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,e.numPointLightShadows)}function Pf(r,e){return r.replace(/NUM_CLIPPING_PLANES/g,e.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,e.numClippingPlanes-e.numClipIntersection)}var s1=/^[ \t]*#include +<([\w\d./]+)>/gm;function zu(r){return r.replace(s1,o1)}var a1=new Map;function o1(r,e){let t=Be[e];if(t===void 0){let i=a1.get(e);if(i===void 0)throw new Error("THREE.WebGLProgram: Can not resolve #include <"+e+">");t=Be[i],Ae('WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',e,i)}return zu(t)}var l1=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function If(r){return r.replace(l1,c1)}function c1(r,e,t,i){let n="";for(let s=parseInt(e);s<parseInt(t);s++)n+=i.replace(/\[\s*i\s*\]/g,"[ "+s+" ]").replace(/UNROLLED_LOOP_INDEX/g,s);return n}function Lf(r){let e=`precision ${r.precision} float;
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
	`;return r.precision==="highp"?e+=`
#define HIGH_PRECISION`:r.precision==="mediump"?e+=`
#define MEDIUM_PRECISION`:r.precision==="lowp"&&(e+=`
#define LOW_PRECISION`),e}var h1={[aa]:"SHADOWMAP_TYPE_PCF",[es]:"SHADOWMAP_TYPE_VSM"},u1={[is]:"ENVMAP_TYPE_CUBE",[lr]:"ENVMAP_TYPE_CUBE",[ca]:"ENVMAP_TYPE_CUBE_UV"},d1={[lr]:"ENVMAP_MODE_REFRACTION"},p1={[Xp]:"ENVMAP_BLENDING_MULTIPLY",[jp]:"ENVMAP_BLENDING_MIX",[qp]:"ENVMAP_BLENDING_ADD"};function f1(r,e,t,i){let n=r.getContext(),s=t.defines,a=t.vertexShader,o=t.fragmentShader,l=(function(B){return h1[B.shadowMapType]||"SHADOWMAP_TYPE_BASIC"})(t),c=(function(B){return B.envMap===!1?"ENVMAP_TYPE_CUBE":u1[B.envMapMode]||"ENVMAP_TYPE_CUBE"})(t),h=(function(B){return B.envMap===!1?"ENVMAP_MODE_REFLECTION":d1[B.envMapMode]||"ENVMAP_MODE_REFLECTION"})(t),u=(function(B){return B.envMap===!1?"ENVMAP_BLENDING_NONE":p1[B.combine]||"ENVMAP_BLENDING_NONE"})(t),p=(function(B){let O=B.envMapCubeUVHeight;if(O===null)return null;let j=Math.log2(O)-2,H=1/O;return{texelWidth:1/(3*Math.max(Math.pow(2,j),112)),texelHeight:H,maxMip:j}})(t),d=(function(B){return[B.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",B.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(pa).join(`
`)})(t),m=(function(B){let O=[];for(let j in B){let H=B[j];H!==!1&&O.push("#define "+j+" "+H)}return O.join(`
`)})(s),f=n.createProgram(),x,g,v=t.glslVersion?"#version "+t.glslVersion+`
`:"";t.isRawShaderMaterial?(x=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(pa).join(`
`),x.length>0&&(x+=`
`),g=["#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m].filter(pa).join(`
`),g.length>0&&(g+=`
`)):(x=[Lf(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",t.batching?"#define USE_BATCHING":"",t.batchingColor?"#define USE_BATCHING_COLOR":"",t.instancing?"#define USE_INSTANCING":"",t.instancingColor?"#define USE_INSTANCING_COLOR":"",t.instancingMorph?"#define USE_INSTANCING_MORPH":"",t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.map?"#define USE_MAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+h:"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.displacementMap?"#define USE_DISPLACEMENTMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.mapUv?"#define MAP_UV "+t.mapUv:"",t.alphaMapUv?"#define ALPHAMAP_UV "+t.alphaMapUv:"",t.lightMapUv?"#define LIGHTMAP_UV "+t.lightMapUv:"",t.aoMapUv?"#define AOMAP_UV "+t.aoMapUv:"",t.emissiveMapUv?"#define EMISSIVEMAP_UV "+t.emissiveMapUv:"",t.bumpMapUv?"#define BUMPMAP_UV "+t.bumpMapUv:"",t.normalMapUv?"#define NORMALMAP_UV "+t.normalMapUv:"",t.displacementMapUv?"#define DISPLACEMENTMAP_UV "+t.displacementMapUv:"",t.metalnessMapUv?"#define METALNESSMAP_UV "+t.metalnessMapUv:"",t.roughnessMapUv?"#define ROUGHNESSMAP_UV "+t.roughnessMapUv:"",t.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+t.anisotropyMapUv:"",t.clearcoatMapUv?"#define CLEARCOATMAP_UV "+t.clearcoatMapUv:"",t.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+t.clearcoatNormalMapUv:"",t.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+t.clearcoatRoughnessMapUv:"",t.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+t.iridescenceMapUv:"",t.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+t.iridescenceThicknessMapUv:"",t.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+t.sheenColorMapUv:"",t.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+t.sheenRoughnessMapUv:"",t.specularMapUv?"#define SPECULARMAP_UV "+t.specularMapUv:"",t.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+t.specularColorMapUv:"",t.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+t.specularIntensityMapUv:"",t.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+t.transmissionMapUv:"",t.thicknessMapUv?"#define THICKNESSMAP_UV "+t.thicknessMapUv:"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexNormals?"#define HAS_NORMAL":"",t.vertexColors?"#define USE_COLOR":"",t.vertexAlphas?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.flatShading?"#define FLAT_SHADED":"",t.skinning?"#define USE_SKINNING":"",t.morphTargets?"#define USE_MORPHTARGETS":"",t.morphNormals&&t.flatShading===!1?"#define USE_MORPHNORMALS":"",t.morphColors?"#define USE_MORPHCOLORS":"",t.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+t.morphTextureStride:"",t.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+t.morphTargetsCount:"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.sizeAttenuation?"#define USE_SIZEATTENUATION":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(pa).join(`
`),g=[Lf(t),"#define SHADER_TYPE "+t.shaderType,"#define SHADER_NAME "+t.shaderName,m,t.useFog&&t.fog?"#define USE_FOG":"",t.useFog&&t.fogExp2?"#define FOG_EXP2":"",t.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",t.map?"#define USE_MAP":"",t.matcap?"#define USE_MATCAP":"",t.envMap?"#define USE_ENVMAP":"",t.envMap?"#define "+c:"",t.envMap?"#define "+h:"",t.envMap?"#define "+u:"",p?"#define CUBEUV_TEXEL_WIDTH "+p.texelWidth:"",p?"#define CUBEUV_TEXEL_HEIGHT "+p.texelHeight:"",p?"#define CUBEUV_MAX_MIP "+p.maxMip+".0":"",t.lightMap?"#define USE_LIGHTMAP":"",t.aoMap?"#define USE_AOMAP":"",t.bumpMap?"#define USE_BUMPMAP":"",t.normalMap?"#define USE_NORMALMAP":"",t.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",t.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",t.packedNormalMap?"#define USE_PACKED_NORMALMAP":"",t.emissiveMap?"#define USE_EMISSIVEMAP":"",t.anisotropy?"#define USE_ANISOTROPY":"",t.anisotropyMap?"#define USE_ANISOTROPYMAP":"",t.clearcoat?"#define USE_CLEARCOAT":"",t.clearcoatMap?"#define USE_CLEARCOATMAP":"",t.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",t.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",t.dispersion?"#define USE_DISPERSION":"",t.iridescence?"#define USE_IRIDESCENCE":"",t.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",t.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",t.specularMap?"#define USE_SPECULARMAP":"",t.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",t.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",t.roughnessMap?"#define USE_ROUGHNESSMAP":"",t.metalnessMap?"#define USE_METALNESSMAP":"",t.alphaMap?"#define USE_ALPHAMAP":"",t.alphaTest?"#define USE_ALPHATEST":"",t.alphaHash?"#define USE_ALPHAHASH":"",t.sheen?"#define USE_SHEEN":"",t.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",t.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",t.transmission?"#define USE_TRANSMISSION":"",t.transmissionMap?"#define USE_TRANSMISSIONMAP":"",t.thicknessMap?"#define USE_THICKNESSMAP":"",t.vertexTangents&&t.flatShading===!1?"#define USE_TANGENT":"",t.vertexColors||t.instancingColor?"#define USE_COLOR":"",t.vertexAlphas||t.batchingColor?"#define USE_COLOR_ALPHA":"",t.vertexUv1s?"#define USE_UV1":"",t.vertexUv2s?"#define USE_UV2":"",t.vertexUv3s?"#define USE_UV3":"",t.pointsUvs?"#define USE_POINTS_UV":"",t.gradientMap?"#define USE_GRADIENTMAP":"",t.flatShading?"#define FLAT_SHADED":"",t.doubleSided?"#define DOUBLE_SIDED":"",t.flipSided?"#define FLIP_SIDED":"",t.shadowMapEnabled?"#define USE_SHADOWMAP":"",t.shadowMapEnabled?"#define "+l:"",t.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",t.numLightProbes>0?"#define USE_LIGHT_PROBES":"",t.numLightProbeGrids>0?"#define USE_LIGHT_PROBES_GRID":"",t.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",t.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",t.logarithmicDepthBuffer?"#define USE_LOGARITHMIC_DEPTH_BUFFER":"",t.reversedDepthBuffer?"#define USE_REVERSED_DEPTH_BUFFER":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",t.toneMapping!==Ui?"#define TONE_MAPPING":"",t.toneMapping!==Ui?Be.tonemapping_pars_fragment:"",t.toneMapping!==Ui?n1("toneMapping",t.toneMapping):"",t.dithering?"#define DITHERING":"",t.opaque?"#define OPAQUE":"",Be.colorspace_pars_fragment,t1("linearToOutputTexel",t.outputColorSpace),r1(),t.useDepthPacking?"#define DEPTH_PACKING "+t.depthPacking:"",`
`].filter(pa).join(`
`)),a=zu(a),a=Rf(a,t),a=Pf(a,t),o=zu(o),o=Rf(o,t),o=Pf(o,t),a=If(a),o=If(o),t.isRawShaderMaterial!==!0&&(v=`#version 300 es
`,x=[d,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+x,g=["#define varying in",t.glslVersion===_u?"":"layout(location = 0) out highp vec4 pc_fragColor;",t.glslVersion===_u?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+g);let _=v+x+a,S=v+g+o,T=Af(n,n.VERTEX_SHADER,_),y=Af(n,n.FRAGMENT_SHADER,S);function E(B){if(r.debug.checkShaderErrors){let O=n.getProgramInfoLog(f)||"",j=n.getShaderInfoLog(T)||"",H=n.getShaderInfoLog(y)||"",z=O.trim(),W=j.trim(),X=H.trim(),$=!0,he=!0;if(n.getProgramParameter(f,n.LINK_STATUS)===!1)if($=!1,typeof r.debug.onShaderError=="function")r.debug.onShaderError(n,f,T,y);else{let we=Cf(n,T,"vertex"),ge=Cf(n,y,"fragment");Ee("WebGLProgram: Shader Error "+n.getError()+" - VALIDATE_STATUS "+n.getProgramParameter(f,n.VALIDATE_STATUS)+`

Material Name: `+B.name+`
Material Type: `+B.type+`

Program Info Log: `+z+`
`+we+`
`+ge)}else z!==""?Ae("WebGLProgram: Program Info Log:",z):W!==""&&X!==""||(he=!1);he&&(B.diagnostics={runnable:$,programLog:z,vertexShader:{log:W,prefix:x},fragmentShader:{log:X,prefix:g}})}n.deleteShader(T),n.deleteShader(y),D=new as(n,f),L=(function(O,j){let H={},z=O.getProgramParameter(j,O.ACTIVE_ATTRIBUTES);for(let W=0;W<z;W++){let X=O.getActiveAttrib(j,W),$=X.name,he=1;X.type===O.FLOAT_MAT2&&(he=2),X.type===O.FLOAT_MAT3&&(he=3),X.type===O.FLOAT_MAT4&&(he=4),H[$]={type:X.type,location:O.getAttribLocation(j,$),locationSize:he}}return H})(n,f)}let D,L;n.attachShader(f,T),n.attachShader(f,y),t.index0AttributeName!==void 0?n.bindAttribLocation(f,0,t.index0AttributeName):t.hasPositionAttribute===!0&&n.bindAttribLocation(f,0,"position"),n.linkProgram(f),this.getUniforms=function(){return D===void 0&&E(this),D},this.getAttributes=function(){return L===void 0&&E(this),L};let I=t.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return I===!1&&(I=n.getProgramParameter(f,37297)),I},this.destroy=function(){i.releaseStatesOfProgram(this),n.deleteProgram(f),this.program=void 0},this.type=t.shaderType,this.name=t.shaderName,this.id=e1++,this.cacheKey=e,this.usedTimes=1,this.program=f,this.vertexShader=T,this.fragmentShader=y,this}var m1=0,ku=class{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(e,t,i){let n=this._getShaderCacheForMaterial(e);return n.has(t)===!1&&(n.add(t),t.usedTimes++),n.has(i)===!1&&(n.add(i),i.usedTimes++),this}remove(e){let t=this.materialCache.get(e);for(let i of t)i.usedTimes--,i.usedTimes===0&&this.shaderCache.delete(i.code);return this.materialCache.delete(e),this}getVertexShaderStage(e){return this._getShaderStage(e.vertexShader)}getFragmentShaderStage(e){return this._getShaderStage(e.fragmentShader)}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(e){let t=this.materialCache,i=t.get(e);return i===void 0&&(i=new Set,t.set(e,i)),i}_getShaderStage(e){let t=this.shaderCache,i=t.get(e);return i===void 0&&(i=new Gu(e),t.set(e,i)),i}},Gu=class{constructor(e){this.id=m1++,this.code=e,this.usedTimes=0}};function g1(r,e,t,i,n,s){let a=new Fs,o=new ku,l=new Set,c=[],h=new Map,u=i.logarithmicDepthBuffer,p=i.precision,d={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distance",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function m(f){return l.add(f),f===0?"uv":`uv${f}`}return{getParameters:function(f,x,g,v,_,S){let T=v.fog,y=_.geometry,E=f.isMeshStandardMaterial||f.isMeshLambertMaterial||f.isMeshPhongMaterial?v.environment:null,D=f.isMeshStandardMaterial||f.isMeshLambertMaterial&&!f.envMap||f.isMeshPhongMaterial&&!f.envMap,L=e.get(f.envMap||E,D),I=L&&L.mapping===ca?L.image.height:null,B=d[f.type];f.precision!==null&&(p=i.getMaxPrecision(f.precision),p!==f.precision&&Ae("WebGLProgram.getParameters:",f.precision,"not supported, using",p,"instead."));let O=y.morphAttributes.position||y.morphAttributes.normal||y.morphAttributes.color,j=O!==void 0?O.length:0,H,z,W,X,$=0;if(y.morphAttributes.position!==void 0&&($=1),y.morphAttributes.normal!==void 0&&($=2),y.morphAttributes.color!==void 0&&($=3),B){let wi=en[B];H=wi.vertexShader,z=wi.fragmentShader}else{H=f.vertexShader,z=f.fragmentShader;let wi=o.getVertexShaderStage(f),jn=o.getFragmentShaderStage(f);o.update(f,wi,jn),W=wi.id,X=jn.id}let he=r.getRenderTarget(),we=r.state.buffers.depth.getReversed(),ge=_.isInstancedMesh===!0,ye=_.isBatchedMesh===!0,ie=!!f.map,ue=!!f.matcap,le=!!L,me=!!f.aoMap,Fe=!!f.lightMap,Q=!!f.bumpMap&&f.wireframe===!1,P=!!f.normalMap,w=!!f.displacementMap,R=!!f.emissiveMap,F=!!f.metalnessMap,M=!!f.roughnessMap,N=f.anisotropy>0,U=f.clearcoat>0,C=f.dispersion>0,V=f.iridescence>0,q=f.sheen>0,Z=f.transmission>0,se=N&&!!f.anisotropyMap,Me=U&&!!f.clearcoatMap,Se=U&&!!f.clearcoatNormalMap,de=U&&!!f.clearcoatRoughnessMap,Re=V&&!!f.iridescenceMap,te=V&&!!f.iridescenceThicknessMap,ae=q&&!!f.sheenColorMap,re=q&&!!f.sheenRoughnessMap,fe=!!f.specularMap,at=!!f.specularColorMap,$e=!!f.specularIntensityMap,xt=Z&&!!f.transmissionMap,Jt=Z&&!!f.thicknessMap,Te=!!f.gradientMap,et=!!f.alphaMap,ze=f.alphaTest>0,Ot=!!f.alphaHash,ot=!!f.extensions,Et=Ui;f.toneMapped&&(he!==null&&he.isXRRenderTarget!==!0||(Et=r.toneMapping));let vt={shaderID:B,shaderType:f.type,shaderName:f.name,vertexShader:H,fragmentShader:z,defines:f.defines,customVertexShaderID:W,customFragmentShaderID:X,isRawShaderMaterial:f.isRawShaderMaterial===!0,glslVersion:f.glslVersion,precision:p,batching:ye,batchingColor:ye&&_._colorsTexture!==null,instancing:ge,instancingColor:ge&&_.instanceColor!==null,instancingMorph:ge&&_.morphTexture!==null,outputColorSpace:he===null?r.outputColorSpace:he.isXRRenderTarget===!0?he.texture.colorSpace:We.workingColorSpace,alphaToCoverage:!!f.alphaToCoverage,map:ie,matcap:ue,envMap:le,envMapMode:le&&L.mapping,envMapCubeUVHeight:I,aoMap:me,lightMap:Fe,bumpMap:Q,normalMap:P,displacementMap:w,emissiveMap:R,normalMapObjectSpace:P&&f.normalMapType===Jp,normalMapTangentSpace:P&&f.normalMapType===xu,packedNormalMap:P&&f.normalMapType===xu&&(gi=f.normalMap.format,gi===ur||gi===yl||gi===Ml),metalnessMap:F,roughnessMap:M,anisotropy:N,anisotropyMap:se,clearcoat:U,clearcoatMap:Me,clearcoatNormalMap:Se,clearcoatRoughnessMap:de,dispersion:C,iridescence:V,iridescenceMap:Re,iridescenceThicknessMap:te,sheen:q,sheenColorMap:ae,sheenRoughnessMap:re,specularMap:fe,specularColorMap:at,specularIntensityMap:$e,transmission:Z,transmissionMap:xt,thicknessMap:Jt,gradientMap:Te,opaque:f.transparent===!1&&f.blending===oa&&f.alphaToCoverage===!1,alphaMap:et,alphaTest:ze,alphaHash:Ot,combine:f.combine,mapUv:ie&&m(f.map.channel),aoMapUv:me&&m(f.aoMap.channel),lightMapUv:Fe&&m(f.lightMap.channel),bumpMapUv:Q&&m(f.bumpMap.channel),normalMapUv:P&&m(f.normalMap.channel),displacementMapUv:w&&m(f.displacementMap.channel),emissiveMapUv:R&&m(f.emissiveMap.channel),metalnessMapUv:F&&m(f.metalnessMap.channel),roughnessMapUv:M&&m(f.roughnessMap.channel),anisotropyMapUv:se&&m(f.anisotropyMap.channel),clearcoatMapUv:Me&&m(f.clearcoatMap.channel),clearcoatNormalMapUv:Se&&m(f.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:de&&m(f.clearcoatRoughnessMap.channel),iridescenceMapUv:Re&&m(f.iridescenceMap.channel),iridescenceThicknessMapUv:te&&m(f.iridescenceThicknessMap.channel),sheenColorMapUv:ae&&m(f.sheenColorMap.channel),sheenRoughnessMapUv:re&&m(f.sheenRoughnessMap.channel),specularMapUv:fe&&m(f.specularMap.channel),specularColorMapUv:at&&m(f.specularColorMap.channel),specularIntensityMapUv:$e&&m(f.specularIntensityMap.channel),transmissionMapUv:xt&&m(f.transmissionMap.channel),thicknessMapUv:Jt&&m(f.thicknessMap.channel),alphaMapUv:et&&m(f.alphaMap.channel),vertexTangents:!!y.attributes.tangent&&(P||N),vertexNormals:!!y.attributes.normal,vertexColors:f.vertexColors,vertexAlphas:f.vertexColors===!0&&!!y.attributes.color&&y.attributes.color.itemSize===4,pointsUvs:_.isPoints===!0&&!!y.attributes.uv&&(ie||et),fog:!!T,useFog:f.fog===!0,fogExp2:!!T&&T.isFogExp2,flatShading:f.wireframe===!1&&(f.flatShading===!0||y.attributes.normal===void 0&&P===!1&&(f.isMeshLambertMaterial||f.isMeshPhongMaterial||f.isMeshStandardMaterial||f.isMeshPhysicalMaterial)),sizeAttenuation:f.sizeAttenuation===!0,logarithmicDepthBuffer:u,reversedDepthBuffer:we,skinning:_.isSkinnedMesh===!0,hasPositionAttribute:y.attributes.position!==void 0,morphTargets:y.morphAttributes.position!==void 0,morphNormals:y.morphAttributes.normal!==void 0,morphColors:y.morphAttributes.color!==void 0,morphTargetsCount:j,morphTextureStride:$,numDirLights:x.directional.length,numPointLights:x.point.length,numSpotLights:x.spot.length,numSpotLightMaps:x.spotLightMap.length,numRectAreaLights:x.rectArea.length,numHemiLights:x.hemi.length,numDirLightShadows:x.directionalShadowMap.length,numPointLightShadows:x.pointShadowMap.length,numSpotLightShadows:x.spotShadowMap.length,numSpotLightShadowsWithMaps:x.numSpotLightShadowsWithMaps,numLightProbes:x.numLightProbes,numLightProbeGrids:S.length,numClippingPlanes:s.numPlanes,numClipIntersection:s.numIntersection,dithering:f.dithering,shadowMapEnabled:r.shadowMap.enabled&&g.length>0,shadowMapType:r.shadowMap.type,toneMapping:Et,decodeVideoTexture:ie&&f.map.isVideoTexture===!0&&We.getTransfer(f.map.colorSpace)===Qe,decodeVideoTextureEmissive:R&&f.emissiveMap.isVideoTexture===!0&&We.getTransfer(f.emissiveMap.colorSpace)===Qe,premultipliedAlpha:f.premultipliedAlpha,doubleSided:f.side===dt,flipSided:f.side===ni,useDepthPacking:f.depthPacking>=0,depthPacking:f.depthPacking||0,index0AttributeName:f.index0AttributeName,extensionClipCullDistance:ot&&f.extensions.clipCullDistance===!0&&t.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(ot&&f.extensions.multiDraw===!0||ye)&&t.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:t.has("KHR_parallel_shader_compile"),customProgramCacheKey:f.customProgramCacheKey()};var gi;return vt.vertexUv1s=l.has(1),vt.vertexUv2s=l.has(2),vt.vertexUv3s=l.has(3),l.clear(),vt},getProgramCacheKey:function(f){let x=[];if(f.shaderID?x.push(f.shaderID):(x.push(f.customVertexShaderID),x.push(f.customFragmentShaderID)),f.defines!==void 0)for(let g in f.defines)x.push(g),x.push(f.defines[g]);return f.isRawShaderMaterial===!1&&((function(g,v){g.push(v.precision),g.push(v.outputColorSpace),g.push(v.envMapMode),g.push(v.envMapCubeUVHeight),g.push(v.mapUv),g.push(v.alphaMapUv),g.push(v.lightMapUv),g.push(v.aoMapUv),g.push(v.bumpMapUv),g.push(v.normalMapUv),g.push(v.displacementMapUv),g.push(v.emissiveMapUv),g.push(v.metalnessMapUv),g.push(v.roughnessMapUv),g.push(v.anisotropyMapUv),g.push(v.clearcoatMapUv),g.push(v.clearcoatNormalMapUv),g.push(v.clearcoatRoughnessMapUv),g.push(v.iridescenceMapUv),g.push(v.iridescenceThicknessMapUv),g.push(v.sheenColorMapUv),g.push(v.sheenRoughnessMapUv),g.push(v.specularMapUv),g.push(v.specularColorMapUv),g.push(v.specularIntensityMapUv),g.push(v.transmissionMapUv),g.push(v.thicknessMapUv),g.push(v.combine),g.push(v.fogExp2),g.push(v.sizeAttenuation),g.push(v.morphTargetsCount),g.push(v.morphAttributeCount),g.push(v.numDirLights),g.push(v.numPointLights),g.push(v.numSpotLights),g.push(v.numSpotLightMaps),g.push(v.numHemiLights),g.push(v.numRectAreaLights),g.push(v.numDirLightShadows),g.push(v.numPointLightShadows),g.push(v.numSpotLightShadows),g.push(v.numSpotLightShadowsWithMaps),g.push(v.numLightProbes),g.push(v.shadowMapType),g.push(v.toneMapping),g.push(v.numClippingPlanes),g.push(v.numClipIntersection),g.push(v.depthPacking)})(x,f),(function(g,v){a.disableAll(),v.instancing&&a.enable(0),v.instancingColor&&a.enable(1),v.instancingMorph&&a.enable(2),v.matcap&&a.enable(3),v.envMap&&a.enable(4),v.normalMapObjectSpace&&a.enable(5),v.normalMapTangentSpace&&a.enable(6),v.clearcoat&&a.enable(7),v.iridescence&&a.enable(8),v.alphaTest&&a.enable(9),v.vertexColors&&a.enable(10),v.vertexAlphas&&a.enable(11),v.vertexUv1s&&a.enable(12),v.vertexUv2s&&a.enable(13),v.vertexUv3s&&a.enable(14),v.vertexTangents&&a.enable(15),v.anisotropy&&a.enable(16),v.alphaHash&&a.enable(17),v.batching&&a.enable(18),v.dispersion&&a.enable(19),v.batchingColor&&a.enable(20),v.gradientMap&&a.enable(21),v.packedNormalMap&&a.enable(22),v.vertexNormals&&a.enable(23),g.push(a.mask),a.disableAll(),v.fog&&a.enable(0),v.useFog&&a.enable(1),v.flatShading&&a.enable(2),v.logarithmicDepthBuffer&&a.enable(3),v.reversedDepthBuffer&&a.enable(4),v.skinning&&a.enable(5),v.morphTargets&&a.enable(6),v.morphNormals&&a.enable(7),v.morphColors&&a.enable(8),v.premultipliedAlpha&&a.enable(9),v.shadowMapEnabled&&a.enable(10),v.doubleSided&&a.enable(11),v.flipSided&&a.enable(12),v.useDepthPacking&&a.enable(13),v.dithering&&a.enable(14),v.transmission&&a.enable(15),v.sheen&&a.enable(16),v.opaque&&a.enable(17),v.pointsUvs&&a.enable(18),v.decodeVideoTexture&&a.enable(19),v.decodeVideoTextureEmissive&&a.enable(20),v.alphaToCoverage&&a.enable(21),v.numLightProbeGrids>0&&a.enable(22),v.hasPositionAttribute&&a.enable(23),g.push(a.mask)})(x,f),x.push(r.outputColorSpace)),x.push(f.customProgramCacheKey),x.join()},getUniforms:function(f){let x=d[f.type],g;if(x){let v=en[x];g=pf.clone(v.uniforms)}else g=f.uniforms;return g},acquireProgram:function(f,x){let g=h.get(x);return g!==void 0?++g.usedTimes:(g=new f1(r,x,f,n),c.push(g),h.set(x,g)),g},releaseProgram:function(f){if(--f.usedTimes===0){let x=c.indexOf(f);c[x]=c[c.length-1],c.pop(),h.delete(f.cacheKey),f.destroy()}},releaseShaderCache:function(f){o.remove(f)},programs:c,dispose:function(){o.dispose()}}}function v1(){let r=new WeakMap;return{has:function(e){return r.has(e)},get:function(e){let t=r.get(e);return t===void 0&&(t={},r.set(e,t)),t},remove:function(e){r.delete(e)},update:function(e,t,i){r.get(e)[t]=i},dispose:function(){r=new WeakMap}}}function x1(r,e){return r.groupOrder!==e.groupOrder?r.groupOrder-e.groupOrder:r.renderOrder!==e.renderOrder?r.renderOrder-e.renderOrder:r.material.id!==e.material.id?r.material.id-e.material.id:r.materialVariant!==e.materialVariant?r.materialVariant-e.materialVariant:r.z!==e.z?r.z-e.z:r.id-e.id}function Df(r,e){return r.groupOrder!==e.groupOrder?r.groupOrder-e.groupOrder:r.renderOrder!==e.renderOrder?r.renderOrder-e.renderOrder:r.z!==e.z?e.z-r.z:r.id-e.id}function Uf(){let r=[],e=0,t=[],i=[],n=[];function s(o){let l=0;return o.isInstancedMesh&&(l+=2),o.isSkinnedMesh&&(l+=1),l}function a(o,l,c,h,u,p){let d=r[e];return d===void 0?(d={id:o.id,object:o,geometry:l,material:c,materialVariant:s(o),groupOrder:h,renderOrder:o.renderOrder,z:u,group:p},r[e]=d):(d.id=o.id,d.object=o,d.geometry=l,d.material=c,d.materialVariant=s(o),d.groupOrder=h,d.renderOrder=o.renderOrder,d.z=u,d.group=p),e++,d}return{opaque:t,transmissive:i,transparent:n,init:function(){e=0,t.length=0,i.length=0,n.length=0},push:function(o,l,c,h,u,p){let d=a(o,l,c,h,u,p);c.transmission>0?i.push(d):c.transparent===!0?n.push(d):t.push(d)},unshift:function(o,l,c,h,u,p){let d=a(o,l,c,h,u,p);c.transmission>0?i.unshift(d):c.transparent===!0?n.unshift(d):t.unshift(d)},finish:function(){for(let o=e,l=r.length;o<l;o++){let c=r[o];if(c.id===null)break;c.id=null,c.object=null,c.geometry=null,c.material=null,c.group=null}},sort:function(o,l,c){t.length>1&&t.sort(o||x1),i.length>1&&i.sort(l||Df),n.length>1&&n.sort(l||Df),c&&(t.reverse(),i.reverse(),n.reverse())}}}function _1(){let r=new WeakMap;return{get:function(e,t){let i=r.get(e),n;return i===void 0?(n=new Uf,r.set(e,[n])):t>=i.length?(n=new Uf,i.push(n)):n=i[t],n},dispose:function(){r=new WeakMap}}}function y1(){let r={};return{get:function(e){if(r[e.id]!==void 0)return r[e.id];let t;switch(e.type){case"DirectionalLight":t={direction:new b,color:new Oe};break;case"SpotLight":t={position:new b,direction:new b,color:new Oe,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":t={position:new b,color:new Oe,distance:0,decay:0};break;case"HemisphereLight":t={direction:new b,skyColor:new Oe,groundColor:new Oe};break;case"RectAreaLight":t={color:new Oe,position:new b,halfWidth:new b,halfHeight:new b}}return r[e.id]=t,t}}}var M1=0;function S1(r,e){return(e.castShadow?2:0)-(r.castShadow?2:0)+(e.map?1:0)-(r.map?1:0)}function b1(r){let e=new y1,t=(function(){let o={};return{get:function(l){if(o[l.id]!==void 0)return o[l.id];let c;switch(l.type){case"DirectionalLight":case"SpotLight":c={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ne};break;case"PointLight":c={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new ne,shadowCameraNear:1,shadowCameraFar:1e3}}return o[l.id]=c,c}}})(),i={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let o=0;o<9;o++)i.probe.push(new b);let n=new b,s=new Le,a=new Le;return{setup:function(o){let l=0,c=0,h=0;for(let E=0;E<9;E++)i.probe[E].set(0,0,0);let u=0,p=0,d=0,m=0,f=0,x=0,g=0,v=0,_=0,S=0,T=0;o.sort(S1);for(let E=0,D=o.length;E<D;E++){let L=o[E],I=L.color,B=L.intensity,O=L.distance,j=null;if(L.shadow&&L.shadow.map&&(j=L.shadow.map.texture.format===ur?L.shadow.map.texture:L.shadow.map.depthTexture||L.shadow.map.texture),L.isAmbientLight)l+=I.r*B,c+=I.g*B,h+=I.b*B;else if(L.isLightProbe){for(let H=0;H<9;H++)i.probe[H].addScaledVector(L.sh.coefficients[H],B);T++}else if(L.isDirectionalLight){let H=e.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),L.castShadow){let z=L.shadow,W=t.get(L);W.shadowIntensity=z.intensity,W.shadowBias=z.bias,W.shadowNormalBias=z.normalBias,W.shadowRadius=z.radius,W.shadowMapSize=z.mapSize,i.directionalShadow[u]=W,i.directionalShadowMap[u]=j,i.directionalShadowMatrix[u]=L.shadow.matrix,x++}i.directional[u]=H,u++}else if(L.isSpotLight){let H=e.get(L);H.position.setFromMatrixPosition(L.matrixWorld),H.color.copy(I).multiplyScalar(B),H.distance=O,H.coneCos=Math.cos(L.angle),H.penumbraCos=Math.cos(L.angle*(1-L.penumbra)),H.decay=L.decay,i.spot[d]=H;let z=L.shadow;if(L.map&&(i.spotLightMap[_]=L.map,_++,z.updateMatrices(L),L.castShadow&&S++),i.spotLightMatrix[d]=z.matrix,L.castShadow){let W=t.get(L);W.shadowIntensity=z.intensity,W.shadowBias=z.bias,W.shadowNormalBias=z.normalBias,W.shadowRadius=z.radius,W.shadowMapSize=z.mapSize,i.spotShadow[d]=W,i.spotShadowMap[d]=j,v++}d++}else if(L.isRectAreaLight){let H=e.get(L);H.color.copy(I).multiplyScalar(B),H.halfWidth.set(.5*L.width,0,0),H.halfHeight.set(0,.5*L.height,0),i.rectArea[m]=H,m++}else if(L.isPointLight){let H=e.get(L);if(H.color.copy(L.color).multiplyScalar(L.intensity),H.distance=L.distance,H.decay=L.decay,L.castShadow){let z=L.shadow,W=t.get(L);W.shadowIntensity=z.intensity,W.shadowBias=z.bias,W.shadowNormalBias=z.normalBias,W.shadowRadius=z.radius,W.shadowMapSize=z.mapSize,W.shadowCameraNear=z.camera.near,W.shadowCameraFar=z.camera.far,i.pointShadow[p]=W,i.pointShadowMap[p]=j,i.pointShadowMatrix[p]=L.shadow.matrix,g++}i.point[p]=H,p++}else if(L.isHemisphereLight){let H=e.get(L);H.skyColor.copy(L.color).multiplyScalar(B),H.groundColor.copy(L.groundColor).multiplyScalar(B),i.hemi[f]=H,f++}}m>0&&(r.has("OES_texture_float_linear")===!0?(i.rectAreaLTC1=ce.LTC_FLOAT_1,i.rectAreaLTC2=ce.LTC_FLOAT_2):(i.rectAreaLTC1=ce.LTC_HALF_1,i.rectAreaLTC2=ce.LTC_HALF_2)),i.ambient[0]=l,i.ambient[1]=c,i.ambient[2]=h;let y=i.hash;y.directionalLength===u&&y.pointLength===p&&y.spotLength===d&&y.rectAreaLength===m&&y.hemiLength===f&&y.numDirectionalShadows===x&&y.numPointShadows===g&&y.numSpotShadows===v&&y.numSpotMaps===_&&y.numLightProbes===T||(i.directional.length=u,i.spot.length=d,i.rectArea.length=m,i.point.length=p,i.hemi.length=f,i.directionalShadow.length=x,i.directionalShadowMap.length=x,i.pointShadow.length=g,i.pointShadowMap.length=g,i.spotShadow.length=v,i.spotShadowMap.length=v,i.directionalShadowMatrix.length=x,i.pointShadowMatrix.length=g,i.spotLightMatrix.length=v+_-S,i.spotLightMap.length=_,i.numSpotLightShadowsWithMaps=S,i.numLightProbes=T,y.directionalLength=u,y.pointLength=p,y.spotLength=d,y.rectAreaLength=m,y.hemiLength=f,y.numDirectionalShadows=x,y.numPointShadows=g,y.numSpotShadows=v,y.numSpotMaps=_,y.numLightProbes=T,i.version=M1++)},setupView:function(o,l){let c=0,h=0,u=0,p=0,d=0,m=l.matrixWorldInverse;for(let f=0,x=o.length;f<x;f++){let g=o[f];if(g.isDirectionalLight){let v=i.directional[c];v.direction.setFromMatrixPosition(g.matrixWorld),n.setFromMatrixPosition(g.target.matrixWorld),v.direction.sub(n),v.direction.transformDirection(m),c++}else if(g.isSpotLight){let v=i.spot[u];v.position.setFromMatrixPosition(g.matrixWorld),v.position.applyMatrix4(m),v.direction.setFromMatrixPosition(g.matrixWorld),n.setFromMatrixPosition(g.target.matrixWorld),v.direction.sub(n),v.direction.transformDirection(m),u++}else if(g.isRectAreaLight){let v=i.rectArea[p];v.position.setFromMatrixPosition(g.matrixWorld),v.position.applyMatrix4(m),a.identity(),s.copy(g.matrixWorld),s.premultiply(m),a.extractRotation(s),v.halfWidth.set(.5*g.width,0,0),v.halfHeight.set(0,.5*g.height,0),v.halfWidth.applyMatrix4(a),v.halfHeight.applyMatrix4(a),p++}else if(g.isPointLight){let v=i.point[h];v.position.setFromMatrixPosition(g.matrixWorld),v.position.applyMatrix4(m),h++}else if(g.isHemisphereLight){let v=i.hemi[d];v.direction.setFromMatrixPosition(g.matrixWorld),v.direction.transformDirection(m),d++}}},state:i}}function Nf(r){let e=new b1(r),t=[],i=[],n=[],s={lightsArray:t,shadowsArray:i,lightProbeGridArray:n,camera:null,lights:e,transmissionRenderTarget:{},textureUnits:0};return{init:function(a){s.camera=a,t.length=0,i.length=0,n.length=0},state:s,setupLights:function(){e.setup(t)},setupLightsView:function(a){e.setupView(t,a)},pushLight:function(a){t.push(a)},pushShadow:function(a){i.push(a)},pushLightProbeGrid:function(a){n.push(a)}}}function T1(r){let e=new WeakMap;return{get:function(t,i=0){let n=e.get(t),s;return n===void 0?(s=new Nf(r),e.set(t,[s])):i>=n.length?(s=new Nf(r),n.push(s)):s=n[i],s},dispose:function(){e=new WeakMap}}}var w1=[new b(1,0,0),new b(-1,0,0),new b(0,1,0),new b(0,-1,0),new b(0,0,1),new b(0,0,-1)],A1=[new b(0,-1,0),new b(0,-1,0),new b(0,0,1),new b(0,0,-1),new b(0,-1,0),new b(0,-1,0)],Ff=new Le,fa=new b,Uu=new b;function E1(r,e,t){let i=new Li,n=new ne,s=new ne,a=new nt,o=new Ho,l=new Wo,c={},h=t.maxTextureSize,u={[Bn]:ni,[ni]:Bn,[dt]:dt},p=new Ye({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new ne},radius:{value:4}},vertexShader:`void main() {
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
}`}),d=p.clone();d.defines.HORIZONTAL_PASS=1;let m=new Ke;m.setAttribute("position",new Qt(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));let f=new qe(m,p),x=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=aa;let g=this.type;function v(y,E){let D=e.update(f);p.defines.VSM_SAMPLES!==y.blurSamples&&(p.defines.VSM_SAMPLES=y.blurSamples,d.defines.VSM_SAMPLES=y.blurSamples,p.needsUpdate=!0,d.needsUpdate=!0),y.mapPass===null&&(y.mapPass=new hi(n.x,n.y,{format:ur,type:$i})),p.uniforms.shadow_pass.value=y.map.depthTexture,p.uniforms.resolution.value=y.mapSize,p.uniforms.radius.value=y.radius,r.setRenderTarget(y.mapPass),r.clear(),r.renderBufferDirect(E,null,D,p,f,null),d.uniforms.shadow_pass.value=y.mapPass.texture,d.uniforms.resolution.value=y.mapSize,d.uniforms.radius.value=y.radius,r.setRenderTarget(y.map),r.clear(),r.renderBufferDirect(E,null,D,d,f,null)}function _(y,E,D,L){let I=null,B=D.isPointLight===!0?y.customDistanceMaterial:y.customDepthMaterial;if(B!==void 0)I=B;else if(I=D.isPointLight===!0?l:o,r.localClippingEnabled&&E.clipShadows===!0&&Array.isArray(E.clippingPlanes)&&E.clippingPlanes.length!==0||E.displacementMap&&E.displacementScale!==0||E.alphaMap&&E.alphaTest>0||E.map&&E.alphaTest>0||E.alphaToCoverage===!0){let O=I.uuid,j=E.uuid,H=c[O];H===void 0&&(H={},c[O]=H);let z=H[j];z===void 0&&(z=I.clone(),H[j]=z,E.addEventListener("dispose",T)),I=z}return I.visible=E.visible,I.wireframe=E.wireframe,I.side=L===es?E.shadowSide!==null?E.shadowSide:E.side:E.shadowSide!==null?E.shadowSide:u[E.side],I.alphaMap=E.alphaMap,I.alphaTest=E.alphaToCoverage===!0?.5:E.alphaTest,I.map=E.map,I.clipShadows=E.clipShadows,I.clippingPlanes=E.clippingPlanes,I.clipIntersection=E.clipIntersection,I.displacementMap=E.displacementMap,I.displacementScale=E.displacementScale,I.displacementBias=E.displacementBias,I.wireframeLinewidth=E.wireframeLinewidth,I.linewidth=E.linewidth,D.isPointLight===!0&&I.isMeshDistanceMaterial===!0&&(r.properties.get(I).light=D),I}function S(y,E,D,L,I){if(y.visible===!1)return;if(y.layers.test(E.layers)&&(y.isMesh||y.isLine||y.isPoints)&&(y.castShadow||y.receiveShadow&&I===es)&&(!y.frustumCulled||i.intersectsObject(y))){y.modelViewMatrix.multiplyMatrices(D.matrixWorldInverse,y.matrixWorld);let O=e.update(y),j=y.material;if(Array.isArray(j)){let H=O.groups;for(let z=0,W=H.length;z<W;z++){let X=H[z],$=j[X.materialIndex];if($&&$.visible){let he=_(y,$,L,I);y.onBeforeShadow(r,y,E,D,O,he,X),r.renderBufferDirect(D,null,O,he,y,X),y.onAfterShadow(r,y,E,D,O,he,X)}}}else if(j.visible){let H=_(y,j,L,I);y.onBeforeShadow(r,y,E,D,O,H,null),r.renderBufferDirect(D,null,O,H,y,null),y.onAfterShadow(r,y,E,D,O,H,null)}}let B=y.children;for(let O=0,j=B.length;O<j;O++)S(B[O],E,D,L,I)}function T(y){y.target.removeEventListener("dispose",T);for(let E in c){let D=c[E],L=y.target.uuid;L in D&&(D[L].dispose(),delete D[L])}}this.render=function(y,E,D){if(x.enabled===!1||x.autoUpdate===!1&&x.needsUpdate===!1||y.length===0)return;this.type===Ep&&(Ae("WebGLShadowMap: PCFSoftShadowMap has been deprecated. Using PCFShadowMap instead."),this.type=aa);let L=r.getRenderTarget(),I=r.getActiveCubeFace(),B=r.getActiveMipmapLevel(),O=r.state;O.setBlending(Ji),O.buffers.depth.getReversed()===!0?O.buffers.color.setClear(0,0,0,0):O.buffers.color.setClear(1,1,1,1),O.buffers.depth.setTest(!0),O.setScissorTest(!1);let j=g!==this.type;j&&E.traverse(function(H){H.material&&(Array.isArray(H.material)?H.material.forEach(z=>z.needsUpdate=!0):H.material.needsUpdate=!0)});for(let H=0,z=y.length;H<z;H++){let W=y[H],X=W.shadow;if(X===void 0){Ae("WebGLShadowMap:",W,"has no shadow.");continue}if(X.autoUpdate===!1&&X.needsUpdate===!1)continue;n.copy(X.mapSize);let $=X.getFrameExtents();n.multiply($),s.copy(X.mapSize),(n.x>h||n.y>h)&&(n.x>h&&(s.x=Math.floor(h/$.x),n.x=s.x*$.x,X.mapSize.x=s.x),n.y>h&&(s.y=Math.floor(h/$.y),n.y=s.y*$.y,X.mapSize.y=s.y));let he=r.state.buffers.depth.getReversed();if(X.camera._reversedDepth=he,X.map===null||j===!0){if(X.map!==null&&(X.map.depthTexture!==null&&(X.map.depthTexture.dispose(),X.map.depthTexture=null),X.map.dispose()),this.type===es){if(W.isPointLight){Ae("WebGLShadowMap: VSM shadow maps are not supported for PointLights. Use PCF or BasicShadowMap instead.");continue}X.map=new hi(n.x,n.y,{format:ur,type:$i,minFilter:Nt,magFilter:Nt,generateMipmaps:!1}),X.map.texture.name=W.name+".shadowMap",X.map.depthTexture=new vn(n.x,n.y,Si),X.map.depthTexture.name=W.name+".shadowMapDepth",X.map.depthTexture.format=zn,X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=_i,X.map.depthTexture.magFilter=_i}else W.isPointLight?(X.map=new Cl(n.x),X.map.depthTexture=new xo(n.x,xn)):(X.map=new hi(n.x,n.y),X.map.depthTexture=new vn(n.x,n.y,xn)),X.map.depthTexture.name=W.name+".shadowMap",X.map.depthTexture.format=zn,this.type===aa?(X.map.depthTexture.compareFunction=he?bl:Sl,X.map.depthTexture.minFilter=Nt,X.map.depthTexture.magFilter=Nt):(X.map.depthTexture.compareFunction=null,X.map.depthTexture.minFilter=_i,X.map.depthTexture.magFilter=_i);X.camera.updateProjectionMatrix()}let we=X.map.isWebGLCubeRenderTarget?6:1;for(let ge=0;ge<we;ge++){if(X.map.isWebGLCubeRenderTarget)r.setRenderTarget(X.map,ge),r.clear();else{ge===0&&(r.setRenderTarget(X.map),r.clear());let ye=X.getViewport(ge);a.set(s.x*ye.x,s.y*ye.y,s.x*ye.z,s.y*ye.w),O.viewport(a)}if(W.isPointLight){let ye=X.camera,ie=X.matrix,ue=W.distance||ye.far;ue!==ye.far&&(ye.far=ue,ye.updateProjectionMatrix()),fa.setFromMatrixPosition(W.matrixWorld),ye.position.copy(fa),Uu.copy(ye.position),Uu.add(w1[ge]),ye.up.copy(A1[ge]),ye.lookAt(Uu),ye.updateMatrixWorld(),ie.makeTranslation(-fa.x,-fa.y,-fa.z),Ff.multiplyMatrices(ye.projectionMatrix,ye.matrixWorldInverse),X._frustum.setFromProjectionMatrix(Ff,ye.coordinateSystem,ye.reversedDepth)}else X.updateMatrices(W);i=X.getFrustum(),S(E,D,X.camera,W,this.type)}X.isPointLightShadow!==!0&&this.type===es&&v(X,D),X.needsUpdate=!1}g=this.type,x.needsUpdate=!1,r.setRenderTarget(L,I,B)}}function C1(r,e){let t=new function(){let M=!1,N=new nt,U=null,C=new nt(0,0,0,0);return{setMask:function(V){U===V||M||(r.colorMask(V,V,V,V),U=V)},setLocked:function(V){M=V},setClear:function(V,q,Z,se,Me){Me===!0&&(V*=se,q*=se,Z*=se),N.set(V,q,Z,se),C.equals(N)===!1&&(r.clearColor(V,q,Z,se),C.copy(N))},reset:function(){M=!1,U=null,C.set(-1,0,0,0)}}},i=new function(){let M=!1,N=!1,U=null,C=null,V=null;return{setReversed:function(q){if(N!==q){let Z=e.get("EXT_clip_control");q?Z.clipControlEXT(Z.LOWER_LEFT_EXT,Z.ZERO_TO_ONE_EXT):Z.clipControlEXT(Z.LOWER_LEFT_EXT,Z.NEGATIVE_ONE_TO_ONE_EXT),N=q;let se=V;V=null,this.setClear(se)}},getReversed:function(){return N},setTest:function(q){q?le(r.DEPTH_TEST):me(r.DEPTH_TEST)},setMask:function(q){U===q||M||(r.depthMask(q),U=q)},setFunc:function(q){if(N&&(q=lf[q]),C!==q){switch(q){case Mh:r.depthFunc(r.NEVER);break;case Sh:r.depthFunc(r.ALWAYS);break;case bh:r.depthFunc(r.LESS);break;case ol:r.depthFunc(r.LEQUAL);break;case Th:r.depthFunc(r.EQUAL);break;case wh:r.depthFunc(r.GEQUAL);break;case Ah:r.depthFunc(r.GREATER);break;case Eh:r.depthFunc(r.NOTEQUAL);break;default:r.depthFunc(r.LEQUAL)}C=q}},setLocked:function(q){M=q},setClear:function(q){V!==q&&(V=q,N&&(q=1-q),r.clearDepth(q))},reset:function(){M=!1,U=null,C=null,V=null,N=!1}}},n=new function(){let M=!1,N=null,U=null,C=null,V=null,q=null,Z=null,se=null,Me=null;return{setTest:function(Se){M||(Se?le(r.STENCIL_TEST):me(r.STENCIL_TEST))},setMask:function(Se){N===Se||M||(r.stencilMask(Se),N=Se)},setFunc:function(Se,de,Re){U===Se&&C===de&&V===Re||(r.stencilFunc(Se,de,Re),U=Se,C=de,V=Re)},setOp:function(Se,de,Re){q===Se&&Z===de&&se===Re||(r.stencilOp(Se,de,Re),q=Se,Z=de,se=Re)},setLocked:function(Se){M=Se},setClear:function(Se){Me!==Se&&(r.clearStencil(Se),Me=Se)},reset:function(){M=!1,N=null,U=null,C=null,V=null,q=null,Z=null,se=null,Me=null}}},s=new WeakMap,a=new WeakMap,o={},l={},c={},h=new WeakMap,u=[],p=null,d=!1,m=null,f=null,x=null,g=null,v=null,_=null,S=null,T=new Oe(0,0,0),y=0,E=!1,D=null,L=null,I=null,B=null,O=null,j=r.getParameter(r.MAX_COMBINED_TEXTURE_IMAGE_UNITS),H=!1,z=0,W=r.getParameter(r.VERSION);W.indexOf("WebGL")!==-1?(z=parseFloat(/^WebGL (\d)/.exec(W)[1]),H=z>=1):W.indexOf("OpenGL ES")!==-1&&(z=parseFloat(/^OpenGL ES (\d)/.exec(W)[1]),H=z>=2);let X=null,$={},he=r.getParameter(r.SCISSOR_BOX),we=r.getParameter(r.VIEWPORT),ge=new nt().fromArray(he),ye=new nt().fromArray(we);function ie(M,N,U,C){let V=new Uint8Array(4),q=r.createTexture();r.bindTexture(M,q),r.texParameteri(M,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(M,r.TEXTURE_MAG_FILTER,r.NEAREST);for(let Z=0;Z<U;Z++)M===r.TEXTURE_3D||M===r.TEXTURE_2D_ARRAY?r.texImage3D(N,0,r.RGBA,1,1,C,0,r.RGBA,r.UNSIGNED_BYTE,V):r.texImage2D(N+Z,0,r.RGBA,1,1,0,r.RGBA,r.UNSIGNED_BYTE,V);return q}let ue={};function le(M){o[M]!==!0&&(r.enable(M),o[M]=!0)}function me(M){o[M]!==!1&&(r.disable(M),o[M]=!1)}ue[r.TEXTURE_2D]=ie(r.TEXTURE_2D,r.TEXTURE_2D,1),ue[r.TEXTURE_CUBE_MAP]=ie(r.TEXTURE_CUBE_MAP,r.TEXTURE_CUBE_MAP_POSITIVE_X,6),ue[r.TEXTURE_2D_ARRAY]=ie(r.TEXTURE_2D_ARRAY,r.TEXTURE_2D_ARRAY,1,1),ue[r.TEXTURE_3D]=ie(r.TEXTURE_3D,r.TEXTURE_3D,1,1),t.setClear(0,0,0,1),i.setClear(1),n.setClear(0),le(r.DEPTH_TEST),i.setFunc(ol),w(!1),R(xh),le(r.CULL_FACE),P(Ji);let Fe={[ts]:r.FUNC_ADD,[Cp]:r.FUNC_SUBTRACT,[Rp]:r.FUNC_REVERSE_SUBTRACT};Fe[Pp]=r.MIN,Fe[Ip]=r.MAX;let Q={[Lp]:r.ZERO,[sl]:r.ONE,[Dp]:r.SRC_COLOR,[Np]:r.SRC_ALPHA,[kp]:r.SRC_ALPHA_SATURATE,[Bp]:r.DST_COLOR,[Fp]:r.DST_ALPHA,[Up]:r.ONE_MINUS_SRC_COLOR,[al]:r.ONE_MINUS_SRC_ALPHA,[zp]:r.ONE_MINUS_DST_COLOR,[Op]:r.ONE_MINUS_DST_ALPHA,[Gp]:r.CONSTANT_COLOR,[Vp]:r.ONE_MINUS_CONSTANT_COLOR,[Hp]:r.CONSTANT_ALPHA,[Wp]:r.ONE_MINUS_CONSTANT_ALPHA};function P(M,N,U,C,V,q,Z,se,Me,Se){if(M!==Ji){if(d===!1&&(le(r.BLEND),d=!0),M===rl)V=V||N,q=q||U,Z=Z||C,N===f&&V===v||(r.blendEquationSeparate(Fe[N],Fe[V]),f=N,v=V),U===x&&C===g&&q===_&&Z===S||(r.blendFuncSeparate(Q[U],Q[C],Q[q],Q[Z]),x=U,g=C,_=q,S=Z),se.equals(T)!==!1&&Me===y||(r.blendColor(se.r,se.g,se.b,Me),T.copy(se),y=Me),m=M,E=!1;else if(M!==m||Se!==E){if(f===ts&&v===ts||(r.blendEquation(r.FUNC_ADD),f=ts,v=ts),Se)switch(M){case oa:r.blendFuncSeparate(r.ONE,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case la:r.blendFunc(r.ONE,r.ONE);break;case _h:r.blendFuncSeparate(r.ZERO,r.ONE_MINUS_SRC_COLOR,r.ZERO,r.ONE);break;case yh:r.blendFuncSeparate(r.DST_COLOR,r.ONE_MINUS_SRC_ALPHA,r.ZERO,r.ONE);break;default:Ee("WebGLState: Invalid blending: ",M)}else switch(M){case oa:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case la:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE,r.ONE,r.ONE);break;case _h:Ee("WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case yh:Ee("WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:Ee("WebGLState: Invalid blending: ",M)}x=null,g=null,_=null,S=null,T.set(0,0,0),y=0,m=M,E=Se}}else d===!0&&(me(r.BLEND),d=!1)}function w(M){D!==M&&(M?r.frontFace(r.CW):r.frontFace(r.CCW),D=M)}function R(M){M!==wp?(le(r.CULL_FACE),M!==L&&(M===xh?r.cullFace(r.BACK):M===Ap?r.cullFace(r.FRONT):r.cullFace(r.FRONT_AND_BACK))):me(r.CULL_FACE),L=M}function F(M,N,U){M?(le(r.POLYGON_OFFSET_FILL),B===N&&O===U||(B=N,O=U,i.getReversed()&&(N=-N),r.polygonOffset(N,U))):me(r.POLYGON_OFFSET_FILL)}return{buffers:{color:t,depth:i,stencil:n},enable:le,disable:me,bindFramebuffer:function(M,N){return c[M]!==N&&(r.bindFramebuffer(M,N),c[M]=N,M===r.DRAW_FRAMEBUFFER&&(c[r.FRAMEBUFFER]=N),M===r.FRAMEBUFFER&&(c[r.DRAW_FRAMEBUFFER]=N),!0)},drawBuffers:function(M,N){let U=u,C=!1;if(M){U=h.get(N),U===void 0&&(U=[],h.set(N,U));let V=M.textures;if(U.length!==V.length||U[0]!==r.COLOR_ATTACHMENT0){for(let q=0,Z=V.length;q<Z;q++)U[q]=r.COLOR_ATTACHMENT0+q;U.length=V.length,C=!0}}else U[0]!==r.BACK&&(U[0]=r.BACK,C=!0);C&&r.drawBuffers(U)},useProgram:function(M){return p!==M&&(r.useProgram(M),p=M,!0)},setBlending:P,setMaterial:function(M,N){M.side===dt?me(r.CULL_FACE):le(r.CULL_FACE);let U=M.side===ni;N&&(U=!U),w(U),M.blending===oa&&M.transparent===!1?P(Ji):P(M.blending,M.blendEquation,M.blendSrc,M.blendDst,M.blendEquationAlpha,M.blendSrcAlpha,M.blendDstAlpha,M.blendColor,M.blendAlpha,M.premultipliedAlpha),i.setFunc(M.depthFunc),i.setTest(M.depthTest),i.setMask(M.depthWrite),t.setMask(M.colorWrite);let C=M.stencilWrite;n.setTest(C),C&&(n.setMask(M.stencilWriteMask),n.setFunc(M.stencilFunc,M.stencilRef,M.stencilFuncMask),n.setOp(M.stencilFail,M.stencilZFail,M.stencilZPass)),F(M.polygonOffset,M.polygonOffsetFactor,M.polygonOffsetUnits),M.alphaToCoverage===!0?le(r.SAMPLE_ALPHA_TO_COVERAGE):me(r.SAMPLE_ALPHA_TO_COVERAGE)},setFlipSided:w,setCullFace:R,setLineWidth:function(M){M!==I&&(H&&r.lineWidth(M),I=M)},setPolygonOffset:F,setScissorTest:function(M){M?le(r.SCISSOR_TEST):me(r.SCISSOR_TEST)},activeTexture:function(M){M===void 0&&(M=r.TEXTURE0+j-1),X!==M&&(r.activeTexture(M),X=M)},bindTexture:function(M,N,U){U===void 0&&(U=X===null?r.TEXTURE0+j-1:X);let C=$[U];C===void 0&&(C={type:void 0,texture:void 0},$[U]=C),C.type===M&&C.texture===N||(X!==U&&(r.activeTexture(U),X=U),r.bindTexture(M,N||ue[M]),C.type=M,C.texture=N)},unbindTexture:function(){let M=$[X];M!==void 0&&M.type!==void 0&&(r.bindTexture(M.type,null),M.type=void 0,M.texture=void 0)},compressedTexImage2D:function(){try{r.compressedTexImage2D(...arguments)}catch(M){Ee("WebGLState:",M)}},compressedTexImage3D:function(){try{r.compressedTexImage3D(...arguments)}catch(M){Ee("WebGLState:",M)}},texImage2D:function(){try{r.texImage2D(...arguments)}catch(M){Ee("WebGLState:",M)}},texImage3D:function(){try{r.texImage3D(...arguments)}catch(M){Ee("WebGLState:",M)}},pixelStorei:function(M,N){l[M]!==N&&(r.pixelStorei(M,N),l[M]=N)},getParameter:function(M){return l[M]!==void 0?l[M]:r.getParameter(M)},updateUBOMapping:function(M,N){let U=a.get(N);U===void 0&&(U=new WeakMap,a.set(N,U));let C=U.get(M);C===void 0&&(C=r.getUniformBlockIndex(N,M.name),U.set(M,C))},uniformBlockBinding:function(M,N){let U=a.get(N).get(M);s.get(N)!==U&&(r.uniformBlockBinding(N,U,M.__bindingPointIndex),s.set(N,U))},texStorage2D:function(){try{r.texStorage2D(...arguments)}catch(M){Ee("WebGLState:",M)}},texStorage3D:function(){try{r.texStorage3D(...arguments)}catch(M){Ee("WebGLState:",M)}},texSubImage2D:function(){try{r.texSubImage2D(...arguments)}catch(M){Ee("WebGLState:",M)}},texSubImage3D:function(){try{r.texSubImage3D(...arguments)}catch(M){Ee("WebGLState:",M)}},compressedTexSubImage2D:function(){try{r.compressedTexSubImage2D(...arguments)}catch(M){Ee("WebGLState:",M)}},compressedTexSubImage3D:function(){try{r.compressedTexSubImage3D(...arguments)}catch(M){Ee("WebGLState:",M)}},scissor:function(M){ge.equals(M)===!1&&(r.scissor(M.x,M.y,M.z,M.w),ge.copy(M))},viewport:function(M){ye.equals(M)===!1&&(r.viewport(M.x,M.y,M.z,M.w),ye.copy(M))},reset:function(){r.disable(r.BLEND),r.disable(r.CULL_FACE),r.disable(r.DEPTH_TEST),r.disable(r.POLYGON_OFFSET_FILL),r.disable(r.SCISSOR_TEST),r.disable(r.STENCIL_TEST),r.disable(r.SAMPLE_ALPHA_TO_COVERAGE),r.blendEquation(r.FUNC_ADD),r.blendFunc(r.ONE,r.ZERO),r.blendFuncSeparate(r.ONE,r.ZERO,r.ONE,r.ZERO),r.blendColor(0,0,0,0),r.colorMask(!0,!0,!0,!0),r.clearColor(0,0,0,0),r.depthMask(!0),r.depthFunc(r.LESS),i.setReversed(!1),r.clearDepth(1),r.stencilMask(4294967295),r.stencilFunc(r.ALWAYS,0,4294967295),r.stencilOp(r.KEEP,r.KEEP,r.KEEP),r.clearStencil(0),r.cullFace(r.BACK),r.frontFace(r.CCW),r.polygonOffset(0,0),r.activeTexture(r.TEXTURE0),r.bindFramebuffer(r.FRAMEBUFFER,null),r.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),r.bindFramebuffer(r.READ_FRAMEBUFFER,null),r.useProgram(null),r.lineWidth(1),r.scissor(0,0,r.canvas.width,r.canvas.height),r.viewport(0,0,r.canvas.width,r.canvas.height),r.pixelStorei(r.PACK_ALIGNMENT,4),r.pixelStorei(r.UNPACK_ALIGNMENT,4),r.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,!1),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),r.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,r.BROWSER_DEFAULT_WEBGL),r.pixelStorei(r.PACK_ROW_LENGTH,0),r.pixelStorei(r.PACK_SKIP_PIXELS,0),r.pixelStorei(r.PACK_SKIP_ROWS,0),r.pixelStorei(r.UNPACK_ROW_LENGTH,0),r.pixelStorei(r.UNPACK_IMAGE_HEIGHT,0),r.pixelStorei(r.UNPACK_SKIP_PIXELS,0),r.pixelStorei(r.UNPACK_SKIP_ROWS,0),r.pixelStorei(r.UNPACK_SKIP_IMAGES,0),o={},l={},X=null,$={},c={},h=new WeakMap,u=[],p=null,d=!1,m=null,f=null,x=null,g=null,v=null,_=null,S=null,T=new Oe(0,0,0),y=0,E=!1,D=null,L=null,I=null,B=null,O=null,ge.set(0,0,r.canvas.width,r.canvas.height),ye.set(0,0,r.canvas.width,r.canvas.height),t.reset(),i.reset(),n.reset()}}}function R1(r,e,t,i,n,s,a){let o=e.has("WEBGL_multisampled_render_to_texture")?e.get("WEBGL_multisampled_render_to_texture"):null,l=typeof navigator<"u"&&/OculusBrowser/g.test(navigator.userAgent),c=new ne,h=new WeakMap,u=new Set,p,d=new WeakMap,m=!1;try{m=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function f(P,w){return m?new OffscreenCanvas(P,w):Ds("canvas")}function x(P,w,R){let F=1,M=Q(P);if((M.width>R||M.height>R)&&(F=R/Math.max(M.width,M.height)),F<1){if(typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&P instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&P instanceof ImageBitmap||typeof VideoFrame<"u"&&P instanceof VideoFrame){let N=Math.floor(F*M.width),U=Math.floor(F*M.height);p===void 0&&(p=f(N,U));let C=w?f(N,U):p;return C.width=N,C.height=U,C.getContext("2d").drawImage(P,0,0,N,U),Ae("WebGLRenderer: Texture has been resized from ("+M.width+"x"+M.height+") to ("+N+"x"+U+")."),C}return"data"in P&&Ae("WebGLRenderer: Image in DataTexture is too big ("+M.width+"x"+M.height+")."),P}return P}function g(P){return P.generateMipmaps}function v(P){r.generateMipmap(P)}function _(P){return P.isWebGLCubeRenderTarget?r.TEXTURE_CUBE_MAP:P.isWebGL3DRenderTarget?r.TEXTURE_3D:P.isWebGLArrayRenderTarget||P.isCompressedArrayTexture?r.TEXTURE_2D_ARRAY:r.TEXTURE_2D}function S(P,w,R,F,M,N=!1){if(P!==null){if(r[P]!==void 0)return r[P];Ae("WebGLRenderer: Attempt to use non-existing WebGL internal format '"+P+"'")}let U;F&&(U=e.get("EXT_texture_norm16"),U||Ae("WebGLRenderer: Unable to use normalized textures without EXT_texture_norm16 extension"));let C=w;if(w===r.RED&&(R===r.FLOAT&&(C=r.R32F),R===r.HALF_FLOAT&&(C=r.R16F),R===r.UNSIGNED_BYTE&&(C=r.R8),R===r.UNSIGNED_SHORT&&U&&(C=U.R16_EXT),R===r.SHORT&&U&&(C=U.R16_SNORM_EXT)),w===r.RED_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.R8UI),R===r.UNSIGNED_SHORT&&(C=r.R16UI),R===r.UNSIGNED_INT&&(C=r.R32UI),R===r.BYTE&&(C=r.R8I),R===r.SHORT&&(C=r.R16I),R===r.INT&&(C=r.R32I)),w===r.RG&&(R===r.FLOAT&&(C=r.RG32F),R===r.HALF_FLOAT&&(C=r.RG16F),R===r.UNSIGNED_BYTE&&(C=r.RG8),R===r.UNSIGNED_SHORT&&U&&(C=U.RG16_EXT),R===r.SHORT&&U&&(C=U.RG16_SNORM_EXT)),w===r.RG_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.RG8UI),R===r.UNSIGNED_SHORT&&(C=r.RG16UI),R===r.UNSIGNED_INT&&(C=r.RG32UI),R===r.BYTE&&(C=r.RG8I),R===r.SHORT&&(C=r.RG16I),R===r.INT&&(C=r.RG32I)),w===r.RGB_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.RGB8UI),R===r.UNSIGNED_SHORT&&(C=r.RGB16UI),R===r.UNSIGNED_INT&&(C=r.RGB32UI),R===r.BYTE&&(C=r.RGB8I),R===r.SHORT&&(C=r.RGB16I),R===r.INT&&(C=r.RGB32I)),w===r.RGBA_INTEGER&&(R===r.UNSIGNED_BYTE&&(C=r.RGBA8UI),R===r.UNSIGNED_SHORT&&(C=r.RGBA16UI),R===r.UNSIGNED_INT&&(C=r.RGBA32UI),R===r.BYTE&&(C=r.RGBA8I),R===r.SHORT&&(C=r.RGBA16I),R===r.INT&&(C=r.RGBA32I)),w===r.RGB&&(R===r.UNSIGNED_SHORT&&U&&(C=U.RGB16_EXT),R===r.SHORT&&U&&(C=U.RGB16_SNORM_EXT),R===r.UNSIGNED_INT_5_9_9_9_REV&&(C=r.RGB9_E5),R===r.UNSIGNED_INT_10F_11F_11F_REV&&(C=r.R11F_G11F_B10F)),w===r.RGBA){let V=N?Ls:We.getTransfer(M);R===r.FLOAT&&(C=r.RGBA32F),R===r.HALF_FLOAT&&(C=r.RGBA16F),R===r.UNSIGNED_BYTE&&(C=V===Qe?r.SRGB8_ALPHA8:r.RGBA8),R===r.UNSIGNED_SHORT&&U&&(C=U.RGBA16_EXT),R===r.SHORT&&U&&(C=U.RGBA16_SNORM_EXT),R===r.UNSIGNED_SHORT_4_4_4_4&&(C=r.RGBA4),R===r.UNSIGNED_SHORT_5_5_5_1&&(C=r.RGB5_A1)}return C!==r.R16F&&C!==r.R32F&&C!==r.RG16F&&C!==r.RG32F&&C!==r.RGBA16F&&C!==r.RGBA32F||e.get("EXT_color_buffer_float"),C}function T(P,w){let R;return P?w===null||w===xn||w===rs?R=r.DEPTH24_STENCIL8:w===Si?R=r.DEPTH32F_STENCIL8:w===ns&&(R=r.DEPTH24_STENCIL8,Ae("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):w===null||w===xn||w===rs?R=r.DEPTH_COMPONENT24:w===Si?R=r.DEPTH_COMPONENT32F:w===ns&&(R=r.DEPTH_COMPONENT16),R}function y(P,w){return g(P)===!0||P.isFramebufferTexture&&P.minFilter!==_i&&P.minFilter!==Nt?Math.log2(Math.max(w.width,w.height))+1:P.mipmaps!==void 0&&P.mipmaps.length>0?P.mipmaps.length:P.isCompressedTexture&&Array.isArray(P.image)?w.mipmaps.length:1}function E(P){let w=P.target;w.removeEventListener("dispose",E),(function(R){let F=i.get(R);if(F.__webglInit===void 0)return;let M=R.source,N=d.get(M);if(N){let U=N[F.__cacheKey];U.usedTimes--,U.usedTimes===0&&L(R),Object.keys(N).length===0&&d.delete(M)}i.remove(R)})(w),w.isVideoTexture&&h.delete(w),w.isHTMLTexture&&u.delete(w)}function D(P){let w=P.target;w.removeEventListener("dispose",D),(function(R){let F=i.get(R);if(R.depthTexture&&(R.depthTexture.dispose(),i.remove(R.depthTexture)),R.isWebGLCubeRenderTarget)for(let N=0;N<6;N++){if(Array.isArray(F.__webglFramebuffer[N]))for(let U=0;U<F.__webglFramebuffer[N].length;U++)r.deleteFramebuffer(F.__webglFramebuffer[N][U]);else r.deleteFramebuffer(F.__webglFramebuffer[N]);F.__webglDepthbuffer&&r.deleteRenderbuffer(F.__webglDepthbuffer[N])}else{if(Array.isArray(F.__webglFramebuffer))for(let N=0;N<F.__webglFramebuffer.length;N++)r.deleteFramebuffer(F.__webglFramebuffer[N]);else r.deleteFramebuffer(F.__webglFramebuffer);if(F.__webglDepthbuffer&&r.deleteRenderbuffer(F.__webglDepthbuffer),F.__webglMultisampledFramebuffer&&r.deleteFramebuffer(F.__webglMultisampledFramebuffer),F.__webglColorRenderbuffer)for(let N=0;N<F.__webglColorRenderbuffer.length;N++)F.__webglColorRenderbuffer[N]&&r.deleteRenderbuffer(F.__webglColorRenderbuffer[N]);F.__webglDepthRenderbuffer&&r.deleteRenderbuffer(F.__webglDepthRenderbuffer)}let M=R.textures;for(let N=0,U=M.length;N<U;N++){let C=i.get(M[N]);C.__webglTexture&&(r.deleteTexture(C.__webglTexture),a.memory.textures--),i.remove(M[N])}i.remove(R)})(w)}function L(P){let w=i.get(P);r.deleteTexture(w.__webglTexture);let R=P.source;delete d.get(R)[w.__cacheKey],a.memory.textures--}let I=0;function B(P,w){let R=i.get(P);if(P.isVideoTexture&&(function(F){let M=a.render.frame;h.get(F)!==M&&(h.set(F,M),F.update())})(P),P.isRenderTargetTexture===!1&&P.isExternalTexture!==!0&&P.version>0&&R.__version!==P.version){let F=P.image;if(F===null)Ae("WebGLRenderer: Texture marked for update but no image data found.");else{if(F.complete!==!1)return void $(R,P,w);Ae("WebGLRenderer: Texture marked for update but image is incomplete")}}else P.isExternalTexture&&(R.__webglTexture=P.sourceTexture?P.sourceTexture:null);t.bindTexture(r.TEXTURE_2D,R.__webglTexture,r.TEXTURE0+w)}let O={[Xr]:r.REPEAT,[Un]:r.CLAMP_TO_EDGE,[Nn]:r.MIRRORED_REPEAT},j={[_i]:r.NEAREST,[Yp]:r.NEAREST_MIPMAP_NEAREST,[ha]:r.NEAREST_MIPMAP_LINEAR,[Nt]:r.LINEAR,[hl]:r.LINEAR_MIPMAP_NEAREST,[cr]:r.LINEAR_MIPMAP_LINEAR},H={[$p]:r.NEVER,[rf]:r.ALWAYS,[Qp]:r.LESS,[Sl]:r.LEQUAL,[ef]:r.EQUAL,[bl]:r.GEQUAL,[tf]:r.GREATER,[nf]:r.NOTEQUAL};function z(P,w){if(w.type!==Si||e.has("OES_texture_float_linear")!==!1||w.magFilter!==Nt&&w.magFilter!==hl&&w.magFilter!==ha&&w.magFilter!==cr&&w.minFilter!==Nt&&w.minFilter!==hl&&w.minFilter!==ha&&w.minFilter!==cr||Ae("WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),r.texParameteri(P,r.TEXTURE_WRAP_S,O[w.wrapS]),r.texParameteri(P,r.TEXTURE_WRAP_T,O[w.wrapT]),P!==r.TEXTURE_3D&&P!==r.TEXTURE_2D_ARRAY||r.texParameteri(P,r.TEXTURE_WRAP_R,O[w.wrapR]),r.texParameteri(P,r.TEXTURE_MAG_FILTER,j[w.magFilter]),r.texParameteri(P,r.TEXTURE_MIN_FILTER,j[w.minFilter]),w.compareFunction&&(r.texParameteri(P,r.TEXTURE_COMPARE_MODE,r.COMPARE_REF_TO_TEXTURE),r.texParameteri(P,r.TEXTURE_COMPARE_FUNC,H[w.compareFunction])),e.has("EXT_texture_filter_anisotropic")===!0){if(w.magFilter===_i||w.minFilter!==ha&&w.minFilter!==cr||w.type===Si&&e.has("OES_texture_float_linear")===!1)return;if(w.anisotropy>1||i.get(w).__currentAnisotropy){let R=e.get("EXT_texture_filter_anisotropic");r.texParameterf(P,R.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(w.anisotropy,n.getMaxAnisotropy())),i.get(w).__currentAnisotropy=w.anisotropy}}}function W(P,w){let R=!1;P.__webglInit===void 0&&(P.__webglInit=!0,w.addEventListener("dispose",E));let F=w.source,M=d.get(F);M===void 0&&(M={},d.set(F,M));let N=(function(U){let C=[];return C.push(U.wrapS),C.push(U.wrapT),C.push(U.wrapR||0),C.push(U.magFilter),C.push(U.minFilter),C.push(U.anisotropy),C.push(U.internalFormat),C.push(U.format),C.push(U.type),C.push(U.generateMipmaps),C.push(U.premultiplyAlpha),C.push(U.flipY),C.push(U.unpackAlignment),C.push(U.colorSpace),C.join()})(w);if(N!==P.__cacheKey){M[N]===void 0&&(M[N]={texture:r.createTexture(),usedTimes:0},a.memory.textures++,R=!0),M[N].usedTimes++;let U=M[P.__cacheKey];U!==void 0&&(M[P.__cacheKey].usedTimes--,U.usedTimes===0&&L(w)),P.__cacheKey=N,P.__webglTexture=M[N].texture}return R}function X(P,w,R){return Math.floor(Math.floor(P/R)/w)}function $(P,w,R){let F=r.TEXTURE_2D;(w.isDataArrayTexture||w.isCompressedArrayTexture)&&(F=r.TEXTURE_2D_ARRAY),w.isData3DTexture&&(F=r.TEXTURE_3D);let M=W(P,w),N=w.source;t.bindTexture(F,P.__webglTexture,r.TEXTURE0+R);let U=i.get(N);if(N.version!==U.__version||M===!0){if(t.activeTexture(r.TEXTURE0+R),!(typeof ImageBitmap<"u"&&w.image instanceof ImageBitmap)){let ae=We.getPrimaries(We.workingColorSpace),re=w.colorSpace===dr?null:We.getPrimaries(w.colorSpace),fe=w.colorSpace===dr||ae===re?r.NONE:r.BROWSER_DEFAULT_WEBGL;t.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,w.flipY),t.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,w.premultiplyAlpha),t.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,fe)}t.pixelStorei(r.UNPACK_ALIGNMENT,w.unpackAlignment);let C=x(w.image,!1,n.maxTextureSize);C=Fe(w,C);let V=s.convert(w.format,w.colorSpace),q=s.convert(w.type),Z,se=S(w.internalFormat,V,q,w.normalized,w.colorSpace,w.isVideoTexture);z(F,w);let Me=w.mipmaps,Se=w.isVideoTexture!==!0,de=U.__version===void 0||M===!0,Re=N.dataReady,te=y(w,C);if(w.isDepthTexture)se=T(w.format===hr,w.type),de&&(Se?t.texStorage2D(r.TEXTURE_2D,1,se,C.width,C.height):t.texImage2D(r.TEXTURE_2D,0,se,C.width,C.height,0,V,q,null));else if(w.isDataTexture)if(Me.length>0){Se&&de&&t.texStorage2D(r.TEXTURE_2D,te,se,Me[0].width,Me[0].height);for(let ae=0,re=Me.length;ae<re;ae++)Z=Me[ae],Se?Re&&t.texSubImage2D(r.TEXTURE_2D,ae,0,0,Z.width,Z.height,V,q,Z.data):t.texImage2D(r.TEXTURE_2D,ae,se,Z.width,Z.height,0,V,q,Z.data);w.generateMipmaps=!1}else Se?(de&&t.texStorage2D(r.TEXTURE_2D,te,se,C.width,C.height),Re&&(function(ae,re,fe,at){let $e=ae.updateRanges;if($e.length===0)t.texSubImage2D(r.TEXTURE_2D,0,0,0,re.width,re.height,fe,at,re.data);else{$e.sort((ze,Ot)=>ze.start-Ot.start);let xt=0;for(let ze=1;ze<$e.length;ze++){let Ot=$e[xt],ot=$e[ze],Et=Ot.start+Ot.count,vt=X(ot.start,re.width,4),gi=X(Ot.start,re.width,4);ot.start<=Et+1&&vt===gi&&X(ot.start+ot.count-1,re.width,4)===vt?Ot.count=Math.max(Ot.count,ot.start+ot.count-Ot.start):(++xt,$e[xt]=ot)}$e.length=xt+1;let Jt=t.getParameter(r.UNPACK_ROW_LENGTH),Te=t.getParameter(r.UNPACK_SKIP_PIXELS),et=t.getParameter(r.UNPACK_SKIP_ROWS);t.pixelStorei(r.UNPACK_ROW_LENGTH,re.width);for(let ze=0,Ot=$e.length;ze<Ot;ze++){let ot=$e[ze],Et=Math.floor(ot.start/4),vt=Math.ceil(ot.count/4),gi=Et%re.width,wi=Math.floor(Et/re.width),jn=vt;t.pixelStorei(r.UNPACK_SKIP_PIXELS,gi),t.pixelStorei(r.UNPACK_SKIP_ROWS,wi),t.texSubImage2D(r.TEXTURE_2D,0,gi,wi,jn,1,fe,at,re.data)}ae.clearUpdateRanges(),t.pixelStorei(r.UNPACK_ROW_LENGTH,Jt),t.pixelStorei(r.UNPACK_SKIP_PIXELS,Te),t.pixelStorei(r.UNPACK_SKIP_ROWS,et)}})(w,C,V,q)):t.texImage2D(r.TEXTURE_2D,0,se,C.width,C.height,0,V,q,C.data);else if(w.isCompressedTexture)if(w.isCompressedArrayTexture){Se&&de&&t.texStorage3D(r.TEXTURE_2D_ARRAY,te,se,Me[0].width,Me[0].height,C.depth);for(let ae=0,re=Me.length;ae<re;ae++)if(Z=Me[ae],w.format!==Ni)if(V!==null)if(Se){if(Re)if(w.layerUpdates.size>0){let fe=bu(Z.width,Z.height,w.format,w.type);for(let at of w.layerUpdates){let $e=Z.data.subarray(at*fe/Z.data.BYTES_PER_ELEMENT,(at+1)*fe/Z.data.BYTES_PER_ELEMENT);t.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,ae,0,0,at,Z.width,Z.height,1,V,$e)}w.clearLayerUpdates()}else t.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,ae,0,0,0,Z.width,Z.height,C.depth,V,Z.data)}else t.compressedTexImage3D(r.TEXTURE_2D_ARRAY,ae,se,Z.width,Z.height,C.depth,0,Z.data,0,0);else Ae("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else Se?Re&&t.texSubImage3D(r.TEXTURE_2D_ARRAY,ae,0,0,0,Z.width,Z.height,C.depth,V,q,Z.data):t.texImage3D(r.TEXTURE_2D_ARRAY,ae,se,Z.width,Z.height,C.depth,0,V,q,Z.data)}else{Se&&de&&t.texStorage2D(r.TEXTURE_2D,te,se,Me[0].width,Me[0].height);for(let ae=0,re=Me.length;ae<re;ae++)Z=Me[ae],w.format!==Ni?V!==null?Se?Re&&t.compressedTexSubImage2D(r.TEXTURE_2D,ae,0,0,Z.width,Z.height,V,Z.data):t.compressedTexImage2D(r.TEXTURE_2D,ae,se,Z.width,Z.height,0,Z.data):Ae("WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):Se?Re&&t.texSubImage2D(r.TEXTURE_2D,ae,0,0,Z.width,Z.height,V,q,Z.data):t.texImage2D(r.TEXTURE_2D,ae,se,Z.width,Z.height,0,V,q,Z.data)}else if(w.isDataArrayTexture)if(Se){if(de&&t.texStorage3D(r.TEXTURE_2D_ARRAY,te,se,C.width,C.height,C.depth),Re)if(w.layerUpdates.size>0){let ae=bu(C.width,C.height,w.format,w.type);for(let re of w.layerUpdates){let fe=C.data.subarray(re*ae/C.data.BYTES_PER_ELEMENT,(re+1)*ae/C.data.BYTES_PER_ELEMENT);t.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,re,C.width,C.height,1,V,q,fe)}w.clearLayerUpdates()}else t.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,0,C.width,C.height,C.depth,V,q,C.data)}else t.texImage3D(r.TEXTURE_2D_ARRAY,0,se,C.width,C.height,C.depth,0,V,q,C.data);else if(w.isData3DTexture)Se?(de&&t.texStorage3D(r.TEXTURE_3D,te,se,C.width,C.height,C.depth),Re&&t.texSubImage3D(r.TEXTURE_3D,0,0,0,0,C.width,C.height,C.depth,V,q,C.data)):t.texImage3D(r.TEXTURE_3D,0,se,C.width,C.height,C.depth,0,V,q,C.data);else if(w.isFramebufferTexture){if(de)if(Se)t.texStorage2D(r.TEXTURE_2D,te,se,C.width,C.height);else{let ae=C.width,re=C.height;for(let fe=0;fe<te;fe++)t.texImage2D(r.TEXTURE_2D,fe,se,ae,re,0,V,q,null),ae>>=1,re>>=1}}else if(w.isHTMLTexture){if("texElementImage2D"in r){let ae=r.canvas;if(ae.hasAttribute("layoutsubtree")||ae.setAttribute("layoutsubtree","true"),C.parentNode!==ae)return ae.appendChild(C),u.add(w),ae.onpaint=re=>{let fe=re.changedElements;for(let at of u)fe.includes(at.image)&&(at.needsUpdate=!0)},void ae.requestPaint();if(r.texElementImage2D.length===3)r.texElementImage2D(r.TEXTURE_2D,r.RGBA8,C);else{let fe=r.RGBA,at=r.RGBA,$e=r.UNSIGNED_BYTE;r.texElementImage2D(r.TEXTURE_2D,0,fe,at,$e,C)}r.texParameteri(r.TEXTURE_2D,r.TEXTURE_MIN_FILTER,r.LINEAR),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_S,r.CLAMP_TO_EDGE),r.texParameteri(r.TEXTURE_2D,r.TEXTURE_WRAP_T,r.CLAMP_TO_EDGE)}}else if(Me.length>0){if(Se&&de){let ae=Q(Me[0]);t.texStorage2D(r.TEXTURE_2D,te,se,ae.width,ae.height)}for(let ae=0,re=Me.length;ae<re;ae++)Z=Me[ae],Se?Re&&t.texSubImage2D(r.TEXTURE_2D,ae,0,0,V,q,Z):t.texImage2D(r.TEXTURE_2D,ae,se,V,q,Z);w.generateMipmaps=!1}else if(Se){if(de){let ae=Q(C);t.texStorage2D(r.TEXTURE_2D,te,se,ae.width,ae.height)}Re&&t.texSubImage2D(r.TEXTURE_2D,0,0,0,V,q,C)}else t.texImage2D(r.TEXTURE_2D,0,se,V,q,C);g(w)&&v(F),U.__version=N.version,w.onUpdate&&w.onUpdate(w)}P.__version=w.version}function he(P,w,R,F,M,N){let U=s.convert(R.format,R.colorSpace),C=s.convert(R.type),V=S(R.internalFormat,U,C,R.normalized,R.colorSpace),q=i.get(w),Z=i.get(R);if(Z.__renderTarget=w,!q.__hasExternalTextures){let se=Math.max(1,w.width>>N),Me=Math.max(1,w.height>>N);M===r.TEXTURE_3D||M===r.TEXTURE_2D_ARRAY?t.texImage3D(M,N,V,se,Me,w.depth,0,U,C,null):t.texImage2D(M,N,V,se,Me,0,U,C,null)}t.bindFramebuffer(r.FRAMEBUFFER,P),me(w)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,F,M,Z.__webglTexture,0,le(w)):(M===r.TEXTURE_2D||M>=r.TEXTURE_CUBE_MAP_POSITIVE_X&&M<=r.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&r.framebufferTexture2D(r.FRAMEBUFFER,F,M,Z.__webglTexture,N),t.bindFramebuffer(r.FRAMEBUFFER,null)}function we(P,w,R){if(r.bindRenderbuffer(r.RENDERBUFFER,P),w.depthBuffer){let F=w.depthTexture,M=F&&F.isDepthTexture?F.type:null,N=T(w.stencilBuffer,M),U=w.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;me(w)?o.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,le(w),N,w.width,w.height):R?r.renderbufferStorageMultisample(r.RENDERBUFFER,le(w),N,w.width,w.height):r.renderbufferStorage(r.RENDERBUFFER,N,w.width,w.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,U,r.RENDERBUFFER,P)}else{let F=w.textures;for(let M=0;M<F.length;M++){let N=F[M],U=s.convert(N.format,N.colorSpace),C=s.convert(N.type),V=S(N.internalFormat,U,C,N.normalized,N.colorSpace);me(w)?o.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,le(w),V,w.width,w.height):R?r.renderbufferStorageMultisample(r.RENDERBUFFER,le(w),V,w.width,w.height):r.renderbufferStorage(r.RENDERBUFFER,V,w.width,w.height)}}r.bindRenderbuffer(r.RENDERBUFFER,null)}function ge(P,w,R){let F=w.isWebGLCubeRenderTarget===!0;if(t.bindFramebuffer(r.FRAMEBUFFER,P),!w.depthTexture||!w.depthTexture.isDepthTexture)throw new Error("THREE.WebGLTextures: renderTarget.depthTexture must be an instance of THREE.DepthTexture.");let M=i.get(w.depthTexture);if(M.__renderTarget=w,M.__webglTexture&&w.depthTexture.image.width===w.width&&w.depthTexture.image.height===w.height||(w.depthTexture.image.width=w.width,w.depthTexture.image.height=w.height,w.depthTexture.needsUpdate=!0),F){if(M.__webglInit===void 0&&(M.__webglInit=!0,w.depthTexture.addEventListener("dispose",E)),M.__webglTexture===void 0){M.__webglTexture=r.createTexture(),t.bindTexture(r.TEXTURE_CUBE_MAP,M.__webglTexture),z(r.TEXTURE_CUBE_MAP,w.depthTexture);let q=s.convert(w.depthTexture.format),Z=s.convert(w.depthTexture.type),se;w.depthTexture.format===zn?se=r.DEPTH_COMPONENT24:w.depthTexture.format===hr&&(se=r.DEPTH24_STENCIL8);for(let Me=0;Me<6;Me++)r.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Me,0,se,w.width,w.height,0,q,Z,null)}}else B(w.depthTexture,0);let N=M.__webglTexture,U=le(w),C=F?r.TEXTURE_CUBE_MAP_POSITIVE_X+R:r.TEXTURE_2D,V=w.depthTexture.format===hr?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;if(w.depthTexture.format===zn)me(w)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,V,C,N,0,U):r.framebufferTexture2D(r.FRAMEBUFFER,V,C,N,0);else{if(w.depthTexture.format!==hr)throw new Error("THREE.WebGLTextures: Unknown depthTexture format.");me(w)?o.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,V,C,N,0,U):r.framebufferTexture2D(r.FRAMEBUFFER,V,C,N,0)}}function ye(P){let w=i.get(P),R=P.isWebGLCubeRenderTarget===!0;if(w.__boundDepthTexture!==P.depthTexture){let F=P.depthTexture;if(w.__depthDisposeCallback&&w.__depthDisposeCallback(),F){let M=()=>{delete w.__boundDepthTexture,delete w.__depthDisposeCallback,F.removeEventListener("dispose",M)};F.addEventListener("dispose",M),w.__depthDisposeCallback=M}w.__boundDepthTexture=F}if(P.depthTexture&&!w.__autoAllocateDepthBuffer)if(R)for(let F=0;F<6;F++)ge(w.__webglFramebuffer[F],P,F);else{let F=P.texture.mipmaps;F&&F.length>0?ge(w.__webglFramebuffer[0],P,0):ge(w.__webglFramebuffer,P,0)}else if(R){w.__webglDepthbuffer=[];for(let F=0;F<6;F++)if(t.bindFramebuffer(r.FRAMEBUFFER,w.__webglFramebuffer[F]),w.__webglDepthbuffer[F]===void 0)w.__webglDepthbuffer[F]=r.createRenderbuffer(),we(w.__webglDepthbuffer[F],P,!1);else{let M=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,N=w.__webglDepthbuffer[F];r.bindRenderbuffer(r.RENDERBUFFER,N),r.framebufferRenderbuffer(r.FRAMEBUFFER,M,r.RENDERBUFFER,N)}}else{let F=P.texture.mipmaps;if(F&&F.length>0?t.bindFramebuffer(r.FRAMEBUFFER,w.__webglFramebuffer[0]):t.bindFramebuffer(r.FRAMEBUFFER,w.__webglFramebuffer),w.__webglDepthbuffer===void 0)w.__webglDepthbuffer=r.createRenderbuffer(),we(w.__webglDepthbuffer,P,!1);else{let M=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,N=w.__webglDepthbuffer;r.bindRenderbuffer(r.RENDERBUFFER,N),r.framebufferRenderbuffer(r.FRAMEBUFFER,M,r.RENDERBUFFER,N)}}t.bindFramebuffer(r.FRAMEBUFFER,null)}let ie=[],ue=[];function le(P){return Math.min(n.maxSamples,P.samples)}function me(P){let w=i.get(P);return P.samples>0&&e.has("WEBGL_multisampled_render_to_texture")===!0&&w.__useRenderToTexture!==!1}function Fe(P,w){let R=P.colorSpace,F=P.format,M=P.type;return P.isCompressedTexture===!0||P.isVideoTexture===!0||R!==Is&&R!==dr&&(We.getTransfer(R)===Qe?F===Ni&&M===di||Ae("WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):Ee("WebGLTextures: Unsupported texture color space:",R)),w}function Q(P){return typeof HTMLImageElement<"u"&&P instanceof HTMLImageElement?(c.width=P.naturalWidth||P.width,c.height=P.naturalHeight||P.height):typeof VideoFrame<"u"&&P instanceof VideoFrame?(c.width=P.displayWidth,c.height=P.displayHeight):(c.width=P.width,c.height=P.height),c}this.allocateTextureUnit=function(){let P=I;return P>=n.maxTextures&&Ae("WebGLTextures: Trying to use "+P+" texture units while this GPU supports only "+n.maxTextures),I+=1,P},this.resetTextureUnits=function(){I=0},this.getTextureUnits=function(){return I},this.setTextureUnits=function(P){I=P},this.setTexture2D=B,this.setTexture2DArray=function(P,w){let R=i.get(P);P.isRenderTargetTexture===!1&&P.version>0&&R.__version!==P.version?$(R,P,w):(P.isExternalTexture&&(R.__webglTexture=P.sourceTexture?P.sourceTexture:null),t.bindTexture(r.TEXTURE_2D_ARRAY,R.__webglTexture,r.TEXTURE0+w))},this.setTexture3D=function(P,w){let R=i.get(P);P.isRenderTargetTexture===!1&&P.version>0&&R.__version!==P.version?$(R,P,w):t.bindTexture(r.TEXTURE_3D,R.__webglTexture,r.TEXTURE0+w)},this.setTextureCube=function(P,w){let R=i.get(P);P.isCubeDepthTexture!==!0&&P.version>0&&R.__version!==P.version?(function(F,M,N){if(M.image.length!==6)return;let U=W(F,M),C=M.source;t.bindTexture(r.TEXTURE_CUBE_MAP,F.__webglTexture,r.TEXTURE0+N);let V=i.get(C);if(C.version!==V.__version||U===!0){t.activeTexture(r.TEXTURE0+N);let q=We.getPrimaries(We.workingColorSpace),Z=M.colorSpace===dr?null:We.getPrimaries(M.colorSpace),se=M.colorSpace===dr||q===Z?r.NONE:r.BROWSER_DEFAULT_WEBGL;t.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,M.flipY),t.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,M.premultiplyAlpha),t.pixelStorei(r.UNPACK_ALIGNMENT,M.unpackAlignment),t.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,se);let Me=M.isCompressedTexture||M.image[0].isCompressedTexture,Se=M.image[0]&&M.image[0].isDataTexture,de=[];for(let Te=0;Te<6;Te++)de[Te]=Me||Se?Se?M.image[Te].image:M.image[Te]:x(M.image[Te],!0,n.maxCubemapSize),de[Te]=Fe(M,de[Te]);let Re=de[0],te=s.convert(M.format,M.colorSpace),ae=s.convert(M.type),re=S(M.internalFormat,te,ae,M.normalized,M.colorSpace),fe=M.isVideoTexture!==!0,at=V.__version===void 0||U===!0,$e=C.dataReady,xt,Jt=y(M,Re);if(z(r.TEXTURE_CUBE_MAP,M),Me){fe&&at&&t.texStorage2D(r.TEXTURE_CUBE_MAP,Jt,re,Re.width,Re.height);for(let Te=0;Te<6;Te++){xt=de[Te].mipmaps;for(let et=0;et<xt.length;et++){let ze=xt[et];M.format!==Ni?te!==null?fe?$e&&t.compressedTexSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et,0,0,ze.width,ze.height,te,ze.data):t.compressedTexImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et,re,ze.width,ze.height,0,ze.data):Ae("WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):fe?$e&&t.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et,0,0,ze.width,ze.height,te,ae,ze.data):t.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et,re,ze.width,ze.height,0,te,ae,ze.data)}}}else{if(xt=M.mipmaps,fe&&at){xt.length>0&&Jt++;let Te=Q(de[0]);t.texStorage2D(r.TEXTURE_CUBE_MAP,Jt,re,Te.width,Te.height)}for(let Te=0;Te<6;Te++)if(Se){fe?$e&&t.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,0,0,0,de[Te].width,de[Te].height,te,ae,de[Te].data):t.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,0,re,de[Te].width,de[Te].height,0,te,ae,de[Te].data);for(let et=0;et<xt.length;et++){let ze=xt[et].image[Te].image;fe?$e&&t.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et+1,0,0,ze.width,ze.height,te,ae,ze.data):t.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et+1,re,ze.width,ze.height,0,te,ae,ze.data)}}else{fe?$e&&t.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,0,0,0,te,ae,de[Te]):t.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,0,re,te,ae,de[Te]);for(let et=0;et<xt.length;et++){let ze=xt[et];fe?$e&&t.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et+1,0,0,te,ae,ze.image[Te]):t.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+Te,et+1,re,te,ae,ze.image[Te])}}}g(M)&&v(r.TEXTURE_CUBE_MAP),V.__version=C.version,M.onUpdate&&M.onUpdate(M)}F.__version=M.version})(R,P,w):t.bindTexture(r.TEXTURE_CUBE_MAP,R.__webglTexture,r.TEXTURE0+w)},this.rebindTextures=function(P,w,R){let F=i.get(P);w!==void 0&&he(F.__webglFramebuffer,P,P.texture,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,0),R!==void 0&&ye(P)},this.setupRenderTarget=function(P){let w=P.texture,R=i.get(P),F=i.get(w);P.addEventListener("dispose",D);let M=P.textures,N=P.isWebGLCubeRenderTarget===!0,U=M.length>1;if(U||(F.__webglTexture===void 0&&(F.__webglTexture=r.createTexture()),F.__version=w.version,a.memory.textures++),N){R.__webglFramebuffer=[];for(let C=0;C<6;C++)if(w.mipmaps&&w.mipmaps.length>0){R.__webglFramebuffer[C]=[];for(let V=0;V<w.mipmaps.length;V++)R.__webglFramebuffer[C][V]=r.createFramebuffer()}else R.__webglFramebuffer[C]=r.createFramebuffer()}else{if(w.mipmaps&&w.mipmaps.length>0){R.__webglFramebuffer=[];for(let C=0;C<w.mipmaps.length;C++)R.__webglFramebuffer[C]=r.createFramebuffer()}else R.__webglFramebuffer=r.createFramebuffer();if(U)for(let C=0,V=M.length;C<V;C++){let q=i.get(M[C]);q.__webglTexture===void 0&&(q.__webglTexture=r.createTexture(),a.memory.textures++)}if(P.samples>0&&me(P)===!1){R.__webglMultisampledFramebuffer=r.createFramebuffer(),R.__webglColorRenderbuffer=[],t.bindFramebuffer(r.FRAMEBUFFER,R.__webglMultisampledFramebuffer);for(let C=0;C<M.length;C++){let V=M[C];R.__webglColorRenderbuffer[C]=r.createRenderbuffer(),r.bindRenderbuffer(r.RENDERBUFFER,R.__webglColorRenderbuffer[C]);let q=s.convert(V.format,V.colorSpace),Z=s.convert(V.type),se=S(V.internalFormat,q,Z,V.normalized,V.colorSpace,P.isXRRenderTarget===!0),Me=le(P);r.renderbufferStorageMultisample(r.RENDERBUFFER,Me,se,P.width,P.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+C,r.RENDERBUFFER,R.__webglColorRenderbuffer[C])}r.bindRenderbuffer(r.RENDERBUFFER,null),P.depthBuffer&&(R.__webglDepthRenderbuffer=r.createRenderbuffer(),we(R.__webglDepthRenderbuffer,P,!0)),t.bindFramebuffer(r.FRAMEBUFFER,null)}}if(N){t.bindTexture(r.TEXTURE_CUBE_MAP,F.__webglTexture),z(r.TEXTURE_CUBE_MAP,w);for(let C=0;C<6;C++)if(w.mipmaps&&w.mipmaps.length>0)for(let V=0;V<w.mipmaps.length;V++)he(R.__webglFramebuffer[C][V],P,w,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+C,V);else he(R.__webglFramebuffer[C],P,w,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+C,0);g(w)&&v(r.TEXTURE_CUBE_MAP),t.unbindTexture()}else if(U){for(let C=0,V=M.length;C<V;C++){let q=M[C],Z=i.get(q),se=r.TEXTURE_2D;(P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(se=P.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),t.bindTexture(se,Z.__webglTexture),z(se,q),he(R.__webglFramebuffer,P,q,r.COLOR_ATTACHMENT0+C,se,0),g(q)&&v(se)}t.unbindTexture()}else{let C=r.TEXTURE_2D;if((P.isWebGL3DRenderTarget||P.isWebGLArrayRenderTarget)&&(C=P.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),t.bindTexture(C,F.__webglTexture),z(C,w),w.mipmaps&&w.mipmaps.length>0)for(let V=0;V<w.mipmaps.length;V++)he(R.__webglFramebuffer[V],P,w,r.COLOR_ATTACHMENT0,C,V);else he(R.__webglFramebuffer,P,w,r.COLOR_ATTACHMENT0,C,0);g(w)&&v(C),t.unbindTexture()}P.depthBuffer&&ye(P)},this.updateRenderTargetMipmap=function(P){let w=P.textures;for(let R=0,F=w.length;R<F;R++){let M=w[R];if(g(M)){let N=_(P),U=i.get(M).__webglTexture;t.bindTexture(N,U),v(N),t.unbindTexture()}}},this.updateMultisampleRenderTarget=function(P){if(P.samples>0){if(me(P)===!1){let w=P.textures,R=P.width,F=P.height,M=r.COLOR_BUFFER_BIT,N=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,U=i.get(P),C=w.length>1;if(C)for(let q=0;q<w.length;q++)t.bindFramebuffer(r.FRAMEBUFFER,U.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.RENDERBUFFER,null),t.bindFramebuffer(r.FRAMEBUFFER,U.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.TEXTURE_2D,null,0);t.bindFramebuffer(r.READ_FRAMEBUFFER,U.__webglMultisampledFramebuffer);let V=P.texture.mipmaps;V&&V.length>0?t.bindFramebuffer(r.DRAW_FRAMEBUFFER,U.__webglFramebuffer[0]):t.bindFramebuffer(r.DRAW_FRAMEBUFFER,U.__webglFramebuffer);for(let q=0;q<w.length;q++){if(P.resolveDepthBuffer&&(P.depthBuffer&&(M|=r.DEPTH_BUFFER_BIT),P.stencilBuffer&&P.resolveStencilBuffer&&(M|=r.STENCIL_BUFFER_BIT)),C){r.framebufferRenderbuffer(r.READ_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.RENDERBUFFER,U.__webglColorRenderbuffer[q]);let Z=i.get(w[q]).__webglTexture;r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,Z,0)}r.blitFramebuffer(0,0,R,F,0,0,R,F,M,r.NEAREST),l===!0&&(ie.length=0,ue.length=0,ie.push(r.COLOR_ATTACHMENT0+q),P.depthBuffer&&P.resolveDepthBuffer===!1&&(ie.push(N),ue.push(N),r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,ue)),r.invalidateFramebuffer(r.READ_FRAMEBUFFER,ie))}if(t.bindFramebuffer(r.READ_FRAMEBUFFER,null),t.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),C)for(let q=0;q<w.length;q++){t.bindFramebuffer(r.FRAMEBUFFER,U.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.RENDERBUFFER,U.__webglColorRenderbuffer[q]);let Z=i.get(w[q]).__webglTexture;t.bindFramebuffer(r.FRAMEBUFFER,U.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+q,r.TEXTURE_2D,Z,0)}t.bindFramebuffer(r.DRAW_FRAMEBUFFER,U.__webglMultisampledFramebuffer)}else if(P.depthBuffer&&P.resolveDepthBuffer===!1&&l){let w=P.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,[w])}}},this.setupDepthRenderbuffer=ye,this.setupFrameBufferTexture=he,this.useMultisampledRTT=me,this.isReversedDepthBuffer=function(){return t.buffers.depth.getReversed()}}function P1(r,e){return{convert:function(t,i=dr){let n,s=We.getTransfer(i);if(t===di)return r.UNSIGNED_BYTE;if(t===dl)return r.UNSIGNED_SHORT_4_4_4_4;if(t===pl)return r.UNSIGNED_SHORT_5_5_5_1;if(t===Bh)return r.UNSIGNED_INT_5_9_9_9_REV;if(t===zh)return r.UNSIGNED_INT_10F_11F_11F_REV;if(t===Fh)return r.BYTE;if(t===Oh)return r.SHORT;if(t===ns)return r.UNSIGNED_SHORT;if(t===ul)return r.INT;if(t===xn)return r.UNSIGNED_INT;if(t===Si)return r.FLOAT;if(t===$i)return r.HALF_FLOAT;if(t===Zp)return r.ALPHA;if(t===Kp)return r.RGB;if(t===Ni)return r.RGBA;if(t===zn)return r.DEPTH_COMPONENT;if(t===hr)return r.DEPTH_STENCIL;if(t===fl)return r.RED;if(t===ml)return r.RED_INTEGER;if(t===ur)return r.RG;if(t===kh)return r.RG_INTEGER;if(t===Gh)return r.RGBA_INTEGER;if(t===gl||t===vl||t===xl||t===_l)if(s===Qe){if(n=e.get("WEBGL_compressed_texture_s3tc_srgb"),n===null)return null;if(t===gl)return n.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(t===vl)return n.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(t===xl)return n.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(t===_l)return n.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else{if(n=e.get("WEBGL_compressed_texture_s3tc"),n===null)return null;if(t===gl)return n.COMPRESSED_RGB_S3TC_DXT1_EXT;if(t===vl)return n.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(t===xl)return n.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(t===_l)return n.COMPRESSED_RGBA_S3TC_DXT5_EXT}if(t===Vh||t===Hh||t===Wh||t===Xh){if(n=e.get("WEBGL_compressed_texture_pvrtc"),n===null)return null;if(t===Vh)return n.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(t===Hh)return n.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(t===Wh)return n.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(t===Xh)return n.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}if(t===jh||t===qh||t===Yh||t===Zh||t===Kh||t===yl||t===Jh){if(n=e.get("WEBGL_compressed_texture_etc"),n===null)return null;if(t===jh||t===qh)return s===Qe?n.COMPRESSED_SRGB8_ETC2:n.COMPRESSED_RGB8_ETC2;if(t===Yh)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:n.COMPRESSED_RGBA8_ETC2_EAC;if(t===Zh)return n.COMPRESSED_R11_EAC;if(t===Kh)return n.COMPRESSED_SIGNED_R11_EAC;if(t===yl)return n.COMPRESSED_RG11_EAC;if(t===Jh)return n.COMPRESSED_SIGNED_RG11_EAC}if(t===$h||t===Qh||t===eu||t===tu||t===iu||t===nu||t===ru||t===su||t===au||t===ou||t===lu||t===cu||t===hu||t===uu){if(n=e.get("WEBGL_compressed_texture_astc"),n===null)return null;if(t===$h)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:n.COMPRESSED_RGBA_ASTC_4x4_KHR;if(t===Qh)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:n.COMPRESSED_RGBA_ASTC_5x4_KHR;if(t===eu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:n.COMPRESSED_RGBA_ASTC_5x5_KHR;if(t===tu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:n.COMPRESSED_RGBA_ASTC_6x5_KHR;if(t===iu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:n.COMPRESSED_RGBA_ASTC_6x6_KHR;if(t===nu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:n.COMPRESSED_RGBA_ASTC_8x5_KHR;if(t===ru)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:n.COMPRESSED_RGBA_ASTC_8x6_KHR;if(t===su)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:n.COMPRESSED_RGBA_ASTC_8x8_KHR;if(t===au)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:n.COMPRESSED_RGBA_ASTC_10x5_KHR;if(t===ou)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:n.COMPRESSED_RGBA_ASTC_10x6_KHR;if(t===lu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:n.COMPRESSED_RGBA_ASTC_10x8_KHR;if(t===cu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:n.COMPRESSED_RGBA_ASTC_10x10_KHR;if(t===hu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:n.COMPRESSED_RGBA_ASTC_12x10_KHR;if(t===uu)return s===Qe?n.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:n.COMPRESSED_RGBA_ASTC_12x12_KHR}if(t===du||t===pu||t===fu){if(n=e.get("EXT_texture_compression_bptc"),n===null)return null;if(t===du)return s===Qe?n.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:n.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(t===pu)return n.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(t===fu)return n.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}if(t===mu||t===gu||t===Ml||t===vu){if(n=e.get("EXT_texture_compression_rgtc"),n===null)return null;if(t===mu)return n.COMPRESSED_RED_RGTC1_EXT;if(t===gu)return n.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(t===Ml)return n.COMPRESSED_RED_GREEN_RGTC2_EXT;if(t===vu)return n.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}return t===rs?r.UNSIGNED_INT_24_8:r[t]!==void 0?r[t]:null}}}var Vu=class{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(e,t){if(this.texture===null){let i=new Hs(e.texture);e.depthNear===t.depthNear&&e.depthFar===t.depthFar||(this.depthNear=e.depthNear,this.depthFar=e.depthFar),this.texture=i}}getMesh(e){if(this.texture!==null&&this.mesh===null){let t=e.cameras[0].viewport,i=new Ye({vertexShader:`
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

}`,uniforms:{depthColor:{value:this.texture},depthWidth:{value:t.z},depthHeight:{value:t.w}}});this.mesh=new qe(new ei(20,20),i)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}},Hu=class extends Zi{constructor(e,t){super();let i=this,n=null,s=1,a=null,o="local-floor",l=1,c=null,h=null,u=null,p=null,d=null,m=null,f=typeof XRWebGLBinding<"u",x=new Vu,g={},v=t.getContextAttributes(),_=null,S=null,T=[],y=[],E=new ne,D=null,L=new Ut;L.viewport=new nt;let I=new Ut;I.viewport=new nt;let B=[L,I],O=new il,j=null,H=null;function z(ie){let ue=y.indexOf(ie.inputSource);if(ue===-1)return;let le=T[ue];le!==void 0&&(le.update(ie.inputSource,ie.frame,c||a),le.dispatchEvent({type:ie.type,data:ie.inputSource}))}function W(){n.removeEventListener("select",z),n.removeEventListener("selectstart",z),n.removeEventListener("selectend",z),n.removeEventListener("squeeze",z),n.removeEventListener("squeezestart",z),n.removeEventListener("squeezeend",z),n.removeEventListener("end",W),n.removeEventListener("inputsourceschange",X);for(let ie=0;ie<T.length;ie++){let ue=y[ie];ue!==null&&(y[ie]=null,T[ie].disconnect(ue))}j=null,H=null,x.reset();for(let ie in g)delete g[ie];e.setRenderTarget(_),d=null,p=null,u=null,n=null,S=null,ye.stop(),i.isPresenting=!1,e.setPixelRatio(D),e.setSize(E.width,E.height,!1),i.dispatchEvent({type:"sessionend"})}function X(ie){for(let ue=0;ue<ie.removed.length;ue++){let le=ie.removed[ue],me=y.indexOf(le);me>=0&&(y[me]=null,T[me].disconnect(le))}for(let ue=0;ue<ie.added.length;ue++){let le=ie.added[ue],me=y.indexOf(le);if(me===-1){for(let Q=0;Q<T.length;Q++){if(Q>=y.length){y.push(le),me=Q;break}if(y[Q]===null){y[Q]=le,me=Q;break}}if(me===-1)break}let Fe=T[me];Fe&&Fe.connect(le)}}this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(ie){let ue=T[ie];return ue===void 0&&(ue=new Zr,T[ie]=ue),ue.getTargetRaySpace()},this.getControllerGrip=function(ie){let ue=T[ie];return ue===void 0&&(ue=new Zr,T[ie]=ue),ue.getGripSpace()},this.getHand=function(ie){let ue=T[ie];return ue===void 0&&(ue=new Zr,T[ie]=ue),ue.getHandSpace()},this.setFramebufferScaleFactor=function(ie){s=ie,i.isPresenting===!0&&Ae("WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(ie){o=ie,i.isPresenting===!0&&Ae("WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return c||a},this.setReferenceSpace=function(ie){c=ie},this.getBaseLayer=function(){return p!==null?p:d},this.getBinding=function(){return u===null&&f&&(u=new XRWebGLBinding(n,t)),u},this.getFrame=function(){return m},this.getSession=function(){return n},this.setSession=async function(ie){if(n=ie,n!==null){if(_=e.getRenderTarget(),n.addEventListener("select",z),n.addEventListener("selectstart",z),n.addEventListener("selectend",z),n.addEventListener("squeeze",z),n.addEventListener("squeezestart",z),n.addEventListener("squeezeend",z),n.addEventListener("end",W),n.addEventListener("inputsourceschange",X),v.xrCompatible!==!0&&await t.makeXRCompatible(),D=e.getPixelRatio(),e.getSize(E),f&&"createProjectionLayer"in XRWebGLBinding.prototype){let ue=null,le=null,me=null;v.depth&&(me=v.stencil?t.DEPTH24_STENCIL8:t.DEPTH_COMPONENT24,ue=v.stencil?hr:zn,le=v.stencil?rs:xn);let Fe={colorFormat:t.RGBA8,depthFormat:me,scaleFactor:s};u=this.getBinding(),p=u.createProjectionLayer(Fe),n.updateRenderState({layers:[p]}),e.setPixelRatio(1),e.setSize(p.textureWidth,p.textureHeight,!1),S=new hi(p.textureWidth,p.textureHeight,{format:Ni,type:di,depthTexture:new vn(p.textureWidth,p.textureHeight,le,void 0,void 0,void 0,void 0,void 0,void 0,ue),stencilBuffer:v.stencil,colorSpace:e.outputColorSpace,samples:v.antialias?4:0,resolveDepthBuffer:p.ignoreDepthValues===!1,resolveStencilBuffer:p.ignoreDepthValues===!1})}else{let ue={antialias:v.antialias,alpha:!0,depth:v.depth,stencil:v.stencil,framebufferScaleFactor:s};d=new XRWebGLLayer(n,t,ue),n.updateRenderState({baseLayer:d}),e.setPixelRatio(1),e.setSize(d.framebufferWidth,d.framebufferHeight,!1),S=new hi(d.framebufferWidth,d.framebufferHeight,{format:Ni,type:di,colorSpace:e.outputColorSpace,stencilBuffer:v.stencil,resolveDepthBuffer:d.ignoreDepthValues===!1,resolveStencilBuffer:d.ignoreDepthValues===!1})}S.isXRRenderTarget=!0,this.setFoveation(l),c=null,a=await n.requestReferenceSpace(o),ye.setContext(n),ye.start(),i.isPresenting=!0,i.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(n!==null)return n.environmentBlendMode},this.getDepthTexture=function(){return x.getDepthTexture()};let $=new b,he=new b;function we(ie,ue){ue===null?ie.matrixWorld.copy(ie.matrix):ie.matrixWorld.multiplyMatrices(ue.matrixWorld,ie.matrix),ie.matrixWorldInverse.copy(ie.matrixWorld).invert()}this.updateCamera=function(ie){if(n===null)return;let ue=ie.near,le=ie.far;x.texture!==null&&(x.depthNear>0&&(ue=x.depthNear),x.depthFar>0&&(le=x.depthFar)),O.near=I.near=L.near=ue,O.far=I.far=L.far=le,j===O.near&&H===O.far||(n.updateRenderState({depthNear:O.near,depthFar:O.far}),j=O.near,H=O.far),O.layers.mask=6|ie.layers.mask,L.layers.mask=-5&O.layers.mask,I.layers.mask=-3&O.layers.mask;let me=ie.parent,Fe=O.cameras;we(O,me);for(let Q=0;Q<Fe.length;Q++)we(Fe[Q],me);Fe.length===2?(function(Q,P,w){$.setFromMatrixPosition(P.matrixWorld),he.setFromMatrixPosition(w.matrixWorld);let R=$.distanceTo(he),F=P.projectionMatrix.elements,M=w.projectionMatrix.elements,N=F[14]/(F[10]-1),U=F[14]/(F[10]+1),C=(F[9]+1)/F[5],V=(F[9]-1)/F[5],q=(F[8]-1)/F[0],Z=(M[8]+1)/M[0],se=N*q,Me=N*Z,Se=R/(-q+Z),de=Se*-q;if(P.matrixWorld.decompose(Q.position,Q.quaternion,Q.scale),Q.translateX(de),Q.translateZ(Se),Q.matrixWorld.compose(Q.position,Q.quaternion,Q.scale),Q.matrixWorldInverse.copy(Q.matrixWorld).invert(),F[10]===-1)Q.projectionMatrix.copy(P.projectionMatrix),Q.projectionMatrixInverse.copy(P.projectionMatrixInverse);else{let Re=N+Se,te=U+Se,ae=se-de,re=Me+(R-de),fe=C*U/te*Re,at=V*U/te*Re;Q.projectionMatrix.makePerspective(ae,re,fe,at,Re,te),Q.projectionMatrixInverse.copy(Q.projectionMatrix).invert()}})(O,L,I):O.projectionMatrix.copy(L.projectionMatrix),(function(Q,P,w){w===null?Q.matrix.copy(P.matrixWorld):(Q.matrix.copy(w.matrixWorld),Q.matrix.invert(),Q.matrix.multiply(P.matrixWorld)),Q.matrix.decompose(Q.position,Q.quaternion,Q.scale),Q.updateMatrixWorld(!0),Q.projectionMatrix.copy(P.projectionMatrix),Q.projectionMatrixInverse.copy(P.projectionMatrixInverse),Q.isPerspectiveCamera&&(Q.fov=2*uo*Math.atan(1/Q.projectionMatrix.elements[5]),Q.zoom=1)})(ie,O,me)},this.getCamera=function(){return O},this.getFoveation=function(){if(p!==null||d!==null)return l},this.setFoveation=function(ie){l=ie,p!==null&&(p.fixedFoveation=ie),d!==null&&d.fixedFoveation!==void 0&&(d.fixedFoveation=ie)},this.hasDepthSensing=function(){return x.texture!==null},this.getDepthSensingMesh=function(){return x.getMesh(O)},this.getCameraTexture=function(ie){return g[ie]};let ge=null,ye=new Of;ye.setAnimationLoop(function(ie,ue){if(h=ue.getViewerPose(c||a),m=ue,h!==null){let le=h.views;d!==null&&(e.setRenderTargetFramebuffer(S,d.framebuffer),e.setRenderTarget(S));let me=!1;le.length!==O.cameras.length&&(O.cameras.length=0,me=!0);for(let Q=0;Q<le.length;Q++){let P=le[Q],w=null;if(d!==null)w=d.getViewport(P);else{let F=u.getViewSubImage(p,P);w=F.viewport,Q===0&&(e.setRenderTargetTextures(S,F.colorTexture,F.depthStencilTexture),e.setRenderTarget(S))}let R=B[Q];R===void 0&&(R=new Ut,R.layers.enable(Q),R.viewport=new nt,B[Q]=R),R.matrix.fromArray(P.transform.matrix),R.matrix.decompose(R.position,R.quaternion,R.scale),R.projectionMatrix.fromArray(P.projectionMatrix),R.projectionMatrixInverse.copy(R.projectionMatrix).invert(),R.viewport.set(w.x,w.y,w.width,w.height),Q===0&&(O.matrix.copy(R.matrix),O.matrix.decompose(O.position,O.quaternion,O.scale)),me===!0&&O.cameras.push(R)}let Fe=n.enabledFeatures;if(Fe&&Fe.includes("depth-sensing")&&n.depthUsage=="gpu-optimized"&&f){u=i.getBinding();let Q=u.getDepthInformation(le[0]);Q&&Q.isValid&&Q.texture&&x.init(Q,n.renderState)}if(Fe&&Fe.includes("camera-access")&&f){e.state.unbindTexture(),u=i.getBinding();for(let Q=0;Q<le.length;Q++){let P=le[Q].camera;if(P){let w=g[P];w||(w=new Hs,g[P]=w);let R=u.getCameraImage(P);w.sourceTexture=R}}}}for(let le=0;le<T.length;le++){let me=y[le],Fe=T[le];me!==null&&Fe!==void 0&&Fe.update(me,ue,c||a)}ge&&ge(ie,ue),ue.detectedPlanes&&i.dispatchEvent({type:"planesdetected",data:ue}),m=null}),this.setAnimationLoop=function(ie){ge=ie},this.dispose=function(){}}},I1=new Le,Hf=new Ue;function L1(r,e){function t(n,s){n.matrixAutoUpdate===!0&&n.updateMatrix(),s.value.copy(n.matrix)}function i(n,s){n.opacity.value=s.opacity,s.color&&n.diffuse.value.copy(s.color),s.emissive&&n.emissive.value.copy(s.emissive).multiplyScalar(s.emissiveIntensity),s.map&&(n.map.value=s.map,t(s.map,n.mapTransform)),s.alphaMap&&(n.alphaMap.value=s.alphaMap,t(s.alphaMap,n.alphaMapTransform)),s.bumpMap&&(n.bumpMap.value=s.bumpMap,t(s.bumpMap,n.bumpMapTransform),n.bumpScale.value=s.bumpScale,s.side===ni&&(n.bumpScale.value*=-1)),s.normalMap&&(n.normalMap.value=s.normalMap,t(s.normalMap,n.normalMapTransform),n.normalScale.value.copy(s.normalScale),s.side===ni&&n.normalScale.value.negate()),s.displacementMap&&(n.displacementMap.value=s.displacementMap,t(s.displacementMap,n.displacementMapTransform),n.displacementScale.value=s.displacementScale,n.displacementBias.value=s.displacementBias),s.emissiveMap&&(n.emissiveMap.value=s.emissiveMap,t(s.emissiveMap,n.emissiveMapTransform)),s.specularMap&&(n.specularMap.value=s.specularMap,t(s.specularMap,n.specularMapTransform)),s.alphaTest>0&&(n.alphaTest.value=s.alphaTest);let a=e.get(s),o=a.envMap,l=a.envMapRotation;o&&(n.envMap.value=o,n.envMapRotation.value.setFromMatrix4(I1.makeRotationFromEuler(l)).transpose(),o.isCubeTexture&&o.isRenderTargetTexture===!1&&n.envMapRotation.value.premultiply(Hf),n.reflectivity.value=s.reflectivity,n.ior.value=s.ior,n.refractionRatio.value=s.refractionRatio),s.lightMap&&(n.lightMap.value=s.lightMap,n.lightMapIntensity.value=s.lightMapIntensity,t(s.lightMap,n.lightMapTransform)),s.aoMap&&(n.aoMap.value=s.aoMap,n.aoMapIntensity.value=s.aoMapIntensity,t(s.aoMap,n.aoMapTransform))}return{refreshFogUniforms:function(n,s){s.color.getRGB(n.fogColor.value,Mu(r)),s.isFog?(n.fogNear.value=s.near,n.fogFar.value=s.far):s.isFogExp2&&(n.fogDensity.value=s.density)},refreshMaterialUniforms:function(n,s,a,o,l){s.isNodeMaterial?s.uniformsNeedUpdate=!1:s.isMeshBasicMaterial?i(n,s):s.isMeshLambertMaterial?(i(n,s),s.envMap&&(n.envMapIntensity.value=s.envMapIntensity)):s.isMeshToonMaterial?(i(n,s),(function(c,h){h.gradientMap&&(c.gradientMap.value=h.gradientMap)})(n,s)):s.isMeshPhongMaterial?(i(n,s),(function(c,h){c.specular.value.copy(h.specular),c.shininess.value=Math.max(h.shininess,1e-4)})(n,s),s.envMap&&(n.envMapIntensity.value=s.envMapIntensity)):s.isMeshStandardMaterial?(i(n,s),(function(c,h){c.metalness.value=h.metalness,h.metalnessMap&&(c.metalnessMap.value=h.metalnessMap,t(h.metalnessMap,c.metalnessMapTransform)),c.roughness.value=h.roughness,h.roughnessMap&&(c.roughnessMap.value=h.roughnessMap,t(h.roughnessMap,c.roughnessMapTransform)),h.envMap&&(c.envMapIntensity.value=h.envMapIntensity)})(n,s),s.isMeshPhysicalMaterial&&(function(c,h,u){c.ior.value=h.ior,h.sheen>0&&(c.sheenColor.value.copy(h.sheenColor).multiplyScalar(h.sheen),c.sheenRoughness.value=h.sheenRoughness,h.sheenColorMap&&(c.sheenColorMap.value=h.sheenColorMap,t(h.sheenColorMap,c.sheenColorMapTransform)),h.sheenRoughnessMap&&(c.sheenRoughnessMap.value=h.sheenRoughnessMap,t(h.sheenRoughnessMap,c.sheenRoughnessMapTransform))),h.clearcoat>0&&(c.clearcoat.value=h.clearcoat,c.clearcoatRoughness.value=h.clearcoatRoughness,h.clearcoatMap&&(c.clearcoatMap.value=h.clearcoatMap,t(h.clearcoatMap,c.clearcoatMapTransform)),h.clearcoatRoughnessMap&&(c.clearcoatRoughnessMap.value=h.clearcoatRoughnessMap,t(h.clearcoatRoughnessMap,c.clearcoatRoughnessMapTransform)),h.clearcoatNormalMap&&(c.clearcoatNormalMap.value=h.clearcoatNormalMap,t(h.clearcoatNormalMap,c.clearcoatNormalMapTransform),c.clearcoatNormalScale.value.copy(h.clearcoatNormalScale),h.side===ni&&c.clearcoatNormalScale.value.negate())),h.dispersion>0&&(c.dispersion.value=h.dispersion),h.iridescence>0&&(c.iridescence.value=h.iridescence,c.iridescenceIOR.value=h.iridescenceIOR,c.iridescenceThicknessMinimum.value=h.iridescenceThicknessRange[0],c.iridescenceThicknessMaximum.value=h.iridescenceThicknessRange[1],h.iridescenceMap&&(c.iridescenceMap.value=h.iridescenceMap,t(h.iridescenceMap,c.iridescenceMapTransform)),h.iridescenceThicknessMap&&(c.iridescenceThicknessMap.value=h.iridescenceThicknessMap,t(h.iridescenceThicknessMap,c.iridescenceThicknessMapTransform))),h.transmission>0&&(c.transmission.value=h.transmission,c.transmissionSamplerMap.value=u.texture,c.transmissionSamplerSize.value.set(u.width,u.height),h.transmissionMap&&(c.transmissionMap.value=h.transmissionMap,t(h.transmissionMap,c.transmissionMapTransform)),c.thickness.value=h.thickness,h.thicknessMap&&(c.thicknessMap.value=h.thicknessMap,t(h.thicknessMap,c.thicknessMapTransform)),c.attenuationDistance.value=h.attenuationDistance,c.attenuationColor.value.copy(h.attenuationColor)),h.anisotropy>0&&(c.anisotropyVector.value.set(h.anisotropy*Math.cos(h.anisotropyRotation),h.anisotropy*Math.sin(h.anisotropyRotation)),h.anisotropyMap&&(c.anisotropyMap.value=h.anisotropyMap,t(h.anisotropyMap,c.anisotropyMapTransform))),c.specularIntensity.value=h.specularIntensity,c.specularColor.value.copy(h.specularColor),h.specularColorMap&&(c.specularColorMap.value=h.specularColorMap,t(h.specularColorMap,c.specularColorMapTransform)),h.specularIntensityMap&&(c.specularIntensityMap.value=h.specularIntensityMap,t(h.specularIntensityMap,c.specularIntensityMapTransform))})(n,s,l)):s.isMeshMatcapMaterial?(i(n,s),(function(c,h){h.matcap&&(c.matcap.value=h.matcap)})(n,s)):s.isMeshDepthMaterial?i(n,s):s.isMeshDistanceMaterial?(i(n,s),(function(c,h){let u=e.get(h).light;c.referencePosition.value.setFromMatrixPosition(u.matrixWorld),c.nearDistance.value=u.shadow.camera.near,c.farDistance.value=u.shadow.camera.far})(n,s)):s.isMeshNormalMaterial?i(n,s):s.isLineBasicMaterial?((function(c,h){c.diffuse.value.copy(h.color),c.opacity.value=h.opacity,h.map&&(c.map.value=h.map,t(h.map,c.mapTransform))})(n,s),s.isLineDashedMaterial&&(function(c,h){c.dashSize.value=h.dashSize,c.totalSize.value=h.dashSize+h.gapSize,c.scale.value=h.scale})(n,s)):s.isPointsMaterial?(function(c,h,u,p){c.diffuse.value.copy(h.color),c.opacity.value=h.opacity,c.size.value=h.size*u,c.scale.value=.5*p,h.map&&(c.map.value=h.map,t(h.map,c.uvTransform)),h.alphaMap&&(c.alphaMap.value=h.alphaMap,t(h.alphaMap,c.alphaMapTransform)),h.alphaTest>0&&(c.alphaTest.value=h.alphaTest)})(n,s,a,o):s.isSpriteMaterial?(function(c,h){c.diffuse.value.copy(h.color),c.opacity.value=h.opacity,c.rotation.value=h.rotation,h.map&&(c.map.value=h.map,t(h.map,c.mapTransform)),h.alphaMap&&(c.alphaMap.value=h.alphaMap,t(h.alphaMap,c.alphaMapTransform)),h.alphaTest>0&&(c.alphaTest.value=h.alphaTest)})(n,s):s.isShadowMaterial?(n.color.value.copy(s.color),n.opacity.value=s.opacity):s.isShaderMaterial&&(s.uniformsNeedUpdate=!1)}}}function D1(r,e,t,i){let n={},s={},a=[],o=r.getParameter(r.MAX_UNIFORM_BUFFER_BINDINGS);function l(p,d,m,f){if((function(x,g,v,_){let S=x.value,T=g+"_"+v;if(_[T]===void 0)return typeof S=="number"||typeof S=="boolean"?_[T]=S:ArrayBuffer.isView(S)?_[T]=S.slice():_[T]=S.clone(),!0;{let y=_[T];if(typeof S=="number"||typeof S=="boolean"){if(y!==S)return _[T]=S,!0}else{if(ArrayBuffer.isView(S))return!0;if(y.equals(S)===!1)return y.copy(S),!0}}return!1})(p,d,m,f)===!0){let x=p.__offset,g=p.value;if(Array.isArray(g)){let v=0;for(let _=0;_<g.length;_++){let S=g[_],T=h(S);c(S,p.__data,v),typeof S=="number"||typeof S=="boolean"||S.isMatrix3||ArrayBuffer.isView(S)||(v+=T.storage/Float32Array.BYTES_PER_ELEMENT)}}else c(g,p.__data,0);r.bufferSubData(r.UNIFORM_BUFFER,x,p.__data)}}function c(p,d,m){typeof p=="number"||typeof p=="boolean"?d[0]=p:p.isMatrix3?(d[0]=p.elements[0],d[1]=p.elements[1],d[2]=p.elements[2],d[3]=0,d[4]=p.elements[3],d[5]=p.elements[4],d[6]=p.elements[5],d[7]=0,d[8]=p.elements[6],d[9]=p.elements[7],d[10]=p.elements[8],d[11]=0):ArrayBuffer.isView(p)?d.set(new p.constructor(p.buffer,p.byteOffset,d.length)):p.toArray(d,m)}function h(p){let d={boundary:0,storage:0};return typeof p=="number"||typeof p=="boolean"?(d.boundary=4,d.storage=4):p.isVector2?(d.boundary=8,d.storage=8):p.isVector3||p.isColor?(d.boundary=16,d.storage=12):p.isVector4?(d.boundary=16,d.storage=16):p.isMatrix3?(d.boundary=48,d.storage=48):p.isMatrix4?(d.boundary=64,d.storage=64):p.isTexture?Ae("WebGLRenderer: Texture samplers can not be part of an uniforms group."):ArrayBuffer.isView(p)?(d.boundary=16,d.storage=p.byteLength):Ae("WebGLRenderer: Unsupported uniform value type.",p),d}function u(p){let d=p.target;d.removeEventListener("dispose",u);let m=a.indexOf(d.__bindingPointIndex);a.splice(m,1),r.deleteBuffer(n[d.id]),delete n[d.id],delete s[d.id]}return{bind:function(p,d){let m=d.program;i.uniformBlockBinding(p,m)},update:function(p,d){let m=n[p.id];m===void 0&&((function(g){let v=g.uniforms,_=0,S=16;for(let y=0,E=v.length;y<E;y++){let D=Array.isArray(v[y])?v[y]:[v[y]];for(let L=0,I=D.length;L<I;L++){let B=D[L],O=Array.isArray(B.value)?B.value:[B.value];for(let j=0,H=O.length;j<H;j++){let z=h(O[j]),W=_%S,X=W%z.boundary,$=W+X;_+=X,$!==0&&S-$<z.storage&&(_+=S-$),B.__data=new Float32Array(z.storage/Float32Array.BYTES_PER_ELEMENT),B.__offset=_,_+=z.storage}}}let T=_%S;T>0&&(_+=S-T),g.__size=_,g.__cache={}})(p),m=(function(g){let v=(function(){for(let y=0;y<o;y++)if(a.indexOf(y)===-1)return a.push(y),y;return Ee("WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0})();g.__bindingPointIndex=v;let _=r.createBuffer(),S=g.__size,T=g.usage;return r.bindBuffer(r.UNIFORM_BUFFER,_),r.bufferData(r.UNIFORM_BUFFER,S,T),r.bindBuffer(r.UNIFORM_BUFFER,null),r.bindBufferBase(r.UNIFORM_BUFFER,v,_),_})(p),n[p.id]=m,p.addEventListener("dispose",u));let f=d.program;i.updateUBOMapping(p,f);let x=e.render.frame;s[p.id]!==x&&((function(g){let v=n[g.id],_=g.uniforms,S=g.__cache;r.bindBuffer(r.UNIFORM_BUFFER,v);for(let T=0,y=_.length;T<y;T++){let E=_[T];if(Array.isArray(E))for(let D=0,L=E.length;D<L;D++)l(E[D],T,D,S);else l(E,T,0,S)}r.bindBuffer(r.UNIFORM_BUFFER,null)})(p),s[p.id]=x)},dispose:function(){for(let p in n)r.deleteBuffer(n[p]);a=[],n={},s={}}}}Hf.set(-1,0,0,0,1,0,0,0,1);var U1=new Uint16Array([12469,15057,12620,14925,13266,14620,13807,14376,14323,13990,14545,13625,14713,13328,14840,12882,14931,12528,14996,12233,15039,11829,15066,11525,15080,11295,15085,10976,15082,10705,15073,10495,13880,14564,13898,14542,13977,14430,14158,14124,14393,13732,14556,13410,14702,12996,14814,12596,14891,12291,14937,11834,14957,11489,14958,11194,14943,10803,14921,10506,14893,10278,14858,9960,14484,14039,14487,14025,14499,13941,14524,13740,14574,13468,14654,13106,14743,12678,14818,12344,14867,11893,14889,11509,14893,11180,14881,10751,14852,10428,14812,10128,14765,9754,14712,9466,14764,13480,14764,13475,14766,13440,14766,13347,14769,13070,14786,12713,14816,12387,14844,11957,14860,11549,14868,11215,14855,10751,14825,10403,14782,10044,14729,9651,14666,9352,14599,9029,14967,12835,14966,12831,14963,12804,14954,12723,14936,12564,14917,12347,14900,11958,14886,11569,14878,11247,14859,10765,14828,10401,14784,10011,14727,9600,14660,9289,14586,8893,14508,8533,15111,12234,15110,12234,15104,12216,15092,12156,15067,12010,15028,11776,14981,11500,14942,11205,14902,10752,14861,10393,14812,9991,14752,9570,14682,9252,14603,8808,14519,8445,14431,8145,15209,11449,15208,11451,15202,11451,15190,11438,15163,11384,15117,11274,15055,10979,14994,10648,14932,10343,14871,9936,14803,9532,14729,9218,14645,8742,14556,8381,14461,8020,14365,7603,15273,10603,15272,10607,15267,10619,15256,10631,15231,10614,15182,10535,15118,10389,15042,10167,14963,9787,14883,9447,14800,9115,14710,8665,14615,8318,14514,7911,14411,7507,14279,7198,15314,9675,15313,9683,15309,9712,15298,9759,15277,9797,15229,9773,15166,9668,15084,9487,14995,9274,14898,8910,14800,8539,14697,8234,14590,7790,14479,7409,14367,7067,14178,6621,15337,8619,15337,8631,15333,8677,15325,8769,15305,8871,15264,8940,15202,8909,15119,8775,15022,8565,14916,8328,14804,8009,14688,7614,14569,7287,14448,6888,14321,6483,14088,6171,15350,7402,15350,7419,15347,7480,15340,7613,15322,7804,15287,7973,15229,8057,15148,8012,15046,7846,14933,7611,14810,7357,14682,7069,14552,6656,14421,6316,14251,5948,14007,5528,15356,5942,15356,5977,15353,6119,15348,6294,15332,6551,15302,6824,15249,7044,15171,7122,15070,7050,14949,6861,14818,6611,14679,6349,14538,6067,14398,5651,14189,5311,13935,4958,15359,4123,15359,4153,15356,4296,15353,4646,15338,5160,15311,5508,15263,5829,15188,6042,15088,6094,14966,6001,14826,5796,14678,5543,14527,5287,14377,4985,14133,4586,13869,4257,15360,1563,15360,1642,15358,2076,15354,2636,15341,3350,15317,4019,15273,4429,15203,4732,15105,4911,14981,4932,14836,4818,14679,4621,14517,4386,14359,4156,14083,3795,13808,3437,15360,122,15360,137,15358,285,15355,636,15344,1274,15322,2177,15281,2765,15215,3223,15120,3451,14995,3569,14846,3567,14681,3466,14511,3305,14344,3121,14037,2800,13753,2467,15360,0,15360,1,15359,21,15355,89,15346,253,15325,479,15287,796,15225,1148,15133,1492,15008,1749,14856,1882,14685,1886,14506,1783,14324,1608,13996,1398,13702,1183]),Qi=null,Rl=class{constructor(e={}){let{canvas:t=sf(),context:i=null,depth:n=!0,stencil:s=!1,alpha:a=!1,antialias:o=!1,premultipliedAlpha:l=!0,preserveDrawingBuffer:c=!1,powerPreference:h="default",failIfMajorPerformanceCaveat:u=!1,reversedDepthBuffer:p=!1,outputBufferType:d=di}=e,m;if(this.isWebGLRenderer=!0,i!==null){if(typeof WebGLRenderingContext<"u"&&i instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");m=i.getContextAttributes().alpha}else m=a;let f=d,x=new Set([Gh,kh,ml]),g=new Set([di,xn,ns,rs,dl,pl]),v=new Uint32Array(4),_=new Int32Array(4),S=new b,T=null,y=null,E=[],D=[],L=null;this.domElement=t,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=Ui,this.toneMappingExposure=1,this.transmissionResolutionScale=1;let I=this,B=!1,O=null,j=null,H=null,z=null;this._outputColorSpace=li;let W=0,X=0,$=null,he=-1,we=null,ge=new nt,ye=new nt,ie=null,ue=new Oe(0),le=0,me=t.width,Fe=t.height,Q=1,P=null,w=null,R=new nt(0,0,me,Fe),F=new nt(0,0,me,Fe),M=!1,N=new Li,U=!1,C=!1,V=new Le,q=new b,Z=new nt,se={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0},Me=!1;function Se(){return $===null?Q:1}let de,Re,te,ae,re,fe,at,$e,xt,Jt,Te,et,ze,Ot,ot,Et,vt,gi,wi,jn,Gi,Tn,Ia,k=i;function Id(A,G){return t.getContext(A,G)}try{let A={alpha:!0,depth:n,stencil:s,antialias:o,premultipliedAlpha:l,preserveDrawingBuffer:c,powerPreference:h,failIfMajorPerformanceCaveat:u};if("setAttribute"in t&&t.setAttribute("data-engine",`three.js r${"185"}`),t.addEventListener("webglcontextlost",Dd,!1),t.addEventListener("webglcontextrestored",Ud,!1),t.addEventListener("webglcontextcreationerror",Nd,!1),k===null){let G="webgl2";if(k=Id(G,A),k===null)throw Id(G)?new Error("THREE.WebGLRenderer: Error creating WebGL context with your selected attributes."):new Error("THREE.WebGLRenderer: Error creating WebGL context.")}}catch(A){throw Ee("WebGLRenderer: "+A.message),A}function Ld(){de=new o0(k),de.init(),Gi=new P1(k,de),Re=new n0(k,de,e,Gi),te=new C1(k,de),Re.reversedDepthBuffer&&p&&te.buffers.depth.setReversed(!0),j=k.createFramebuffer(),H=k.createFramebuffer(),z=k.createFramebuffer(),ae=new h0(k),re=new v1,fe=new R1(k,de,te,re,Re,Gi,ae),at=new a0(I),$e=new $g(k),Tn=new t0(k,$e),xt=new l0(k,$e,ae,Tn),Jt=new d0(k,xt,$e,Tn,ae),gi=new u0(k,Re,fe),ot=new r0(re),Te=new g1(I,at,de,Re,Tn,ot),et=new L1(I,re),ze=new _1,Ot=new T1(de),vt=new e0(I,at,te,Jt,m,l),Et=new E1(I,Jt,Re),Ia=new D1(k,ae,Re,te),wi=new i0(k,de,ae),jn=new c0(k,de,ae),ae.programs=Te.programs,I.capabilities=Re,I.extensions=de,I.properties=re,I.renderLists=ze,I.shadowMap=Et,I.state=te,I.info=ae}Ld(),f!==di&&(L=new f0(f,t.width,t.height,o,n,s));let St=new Hu(I,k);function Dd(A){A.preventDefault(),Us("WebGLRenderer: Context Lost."),B=!0}function Ud(){Us("WebGLRenderer: Context Restored."),B=!1;let A=ae.autoReset,G=Et.enabled,Y=Et.autoUpdate,J=Et.needsUpdate,K=Et.type;Ld(),ae.autoReset=A,Et.enabled=G,Et.autoUpdate=Y,Et.needsUpdate=J,Et.type=K}function Nd(A){Ee("WebGLRenderer: A WebGL context could not be created. Reason: ",A.statusMessage)}function Fd(A){let G=A.target;G.removeEventListener("dispose",Fd),(function(Y){(function(J){let K=re.get(J).programs;K!==void 0&&(K.forEach(function(oe){Te.releaseProgram(oe)}),J.isShaderMaterial&&Te.releaseShaderCache(J))})(Y),re.remove(Y)})(G)}function Od(A,G,Y){A.transparent===!0&&A.side===dt&&A.forceSinglePass===!1?(A.side=ni,A.needsUpdate=!0,Da(A,G,Y),A.side=Bn,A.needsUpdate=!0,Da(A,G,Y),A.side=dt):Da(A,G,Y)}this.xr=St,this.getContext=function(){return k},this.getContextAttributes=function(){return k.getContextAttributes()},this.forceContextLoss=function(){let A=de.get("WEBGL_lose_context");A&&A.loseContext()},this.forceContextRestore=function(){let A=de.get("WEBGL_lose_context");A&&A.restoreContext()},this.getPixelRatio=function(){return Q},this.setPixelRatio=function(A){A!==void 0&&(Q=A,this.setSize(me,Fe,!1))},this.getSize=function(A){return A.set(me,Fe)},this.setSize=function(A,G,Y=!0){St.isPresenting?Ae("WebGLRenderer: Can't change size while VR device is presenting."):(me=A,Fe=G,t.width=Math.floor(A*Q),t.height=Math.floor(G*Q),Y===!0&&(t.style.width=A+"px",t.style.height=G+"px"),L!==null&&L.setSize(t.width,t.height),this.setViewport(0,0,A,G))},this.getDrawingBufferSize=function(A){return A.set(me*Q,Fe*Q).floor()},this.setDrawingBufferSize=function(A,G,Y){me=A,Fe=G,Q=Y,t.width=Math.floor(A*Y),t.height=Math.floor(G*Y),this.setViewport(0,0,A,G)},this.setEffects=function(A){if(f!==di){if(A){for(let G=0;G<A.length;G++)if(A[G].isOutputPass===!0){Ae("WebGLRenderer: OutputPass is not needed in setEffects(). Tone mapping and color space conversion are applied automatically.");break}}L.setEffects(A||[])}else Ee("WebGLRenderer: setEffects() requires outputBufferType set to HalfFloatType or FloatType.")},this.getCurrentViewport=function(A){return A.copy(ge)},this.getViewport=function(A){return A.copy(R)},this.setViewport=function(A,G,Y,J){A.isVector4?R.set(A.x,A.y,A.z,A.w):R.set(A,G,Y,J),te.viewport(ge.copy(R).multiplyScalar(Q).round())},this.getScissor=function(A){return A.copy(F)},this.setScissor=function(A,G,Y,J){A.isVector4?F.set(A.x,A.y,A.z,A.w):F.set(A,G,Y,J),te.scissor(ye.copy(F).multiplyScalar(Q).round())},this.getScissorTest=function(){return M},this.setScissorTest=function(A){te.setScissorTest(M=A)},this.setOpaqueSort=function(A){P=A},this.setTransparentSort=function(A){w=A},this.getClearColor=function(A){return A.copy(vt.getClearColor())},this.setClearColor=function(){vt.setClearColor(...arguments)},this.getClearAlpha=function(){return vt.getClearAlpha()},this.setClearAlpha=function(){vt.setClearAlpha(...arguments)},this.clear=function(A=!0,G=!0,Y=!0){let J=0;if(A){let K=!1;if($!==null){let oe=$.texture.format;K=x.has(oe)}if(K){let oe=$.texture.type,pe=g.has(oe),ve=vt.getClearColor(),be=vt.getClearAlpha(),Pe=ve.r,je=ve.g,Ze=ve.b;pe?(v[0]=Pe,v[1]=je,v[2]=Ze,v[3]=be,k.clearBufferuiv(k.COLOR,0,v)):(_[0]=Pe,_[1]=je,_[2]=Ze,_[3]=be,k.clearBufferiv(k.COLOR,0,_))}else J|=k.COLOR_BUFFER_BIT}G&&(J|=k.DEPTH_BUFFER_BIT,this.state.buffers.depth.setMask(!0)),Y&&(J|=k.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),J!==0&&k.clear(J)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.setNodesHandler=function(A){A.setRenderer(this),O=A},this.dispose=function(){t.removeEventListener("webglcontextlost",Dd,!1),t.removeEventListener("webglcontextrestored",Ud,!1),t.removeEventListener("webglcontextcreationerror",Nd,!1),vt.dispose(),ze.dispose(),Ot.dispose(),re.dispose(),at.dispose(),Jt.dispose(),Tn.dispose(),Ia.dispose(),Te.dispose(),St.dispose(),St.removeEventListener("sessionstart",Bd),St.removeEventListener("sessionend",zd),qn.stop()},this.renderBufferDirect=function(A,G,Y,J,K,oe){G===null&&(G=se);let pe=K.isMesh&&K.matrixWorld.determinantAffine()<0,ve=(function(He,ft,Bt,Ie,Ne){ft.isScene!==!0&&(ft=se),fe.resetTextureUnits();let Ai=ft.fog,Ec=Ie.isMeshStandardMaterial||Ie.isMeshLambertMaterial||Ie.isMeshPhongMaterial?ft.environment:null,Ua=$===null?I.outputColorSpace:$.isXRRenderTarget===!0?$.texture.colorSpace:We.workingColorSpace,_s=Ie.isMeshStandardMaterial||Ie.isMeshLambertMaterial&&!Ie.envMap||Ie.isMeshPhongMaterial&&!Ie.envMap,Vi=at.get(Ie.envMap||Ec,_s),Cr=Ie.vertexColors===!0&&!!Bt.attributes.color&&Bt.attributes.color.itemSize===4,an=!!Bt.attributes.tangent&&(!!Ie.normalMap||Ie.anisotropy>0),Cc=!!Bt.morphAttributes.position,Rr=!!Bt.morphAttributes.normal,hg=!!Bt.morphAttributes.color,Xd=Ui;Ie.toneMapped&&($!==null&&$.isXRRenderTarget!==!0||(Xd=I.toneMapping));let jd=Bt.morphAttributes.position||Bt.morphAttributes.normal||Bt.morphAttributes.color,ug=jd!==void 0?jd.length:0,De=re.get(Ie),Yn=y.state.lights;if(U===!0&&(C===!0||He!==we)){let Tt=He===we&&Ie.id===he;ot.setState(Ie,He,Tt)}let Ei=!1;Ie.version===De.__version?De.needsLights&&De.lightsStateVersion!==Yn.state.version||De.outputColorSpace!==Ua||Ne.isBatchedMesh&&De.batching===!1?Ei=!0:Ne.isBatchedMesh||De.batching!==!0?Ne.isBatchedMesh&&De.batchingColor===!0&&Ne.colorTexture===null||Ne.isBatchedMesh&&De.batchingColor===!1&&Ne.colorTexture!==null||Ne.isInstancedMesh&&De.instancing===!1?Ei=!0:Ne.isInstancedMesh||De.instancing!==!0?Ne.isSkinnedMesh&&De.skinning===!1?Ei=!0:Ne.isSkinnedMesh||De.skinning!==!0?Ne.isInstancedMesh&&De.instancingColor===!0&&Ne.instanceColor===null||Ne.isInstancedMesh&&De.instancingColor===!1&&Ne.instanceColor!==null||Ne.isInstancedMesh&&De.instancingMorph===!0&&Ne.morphTexture===null||Ne.isInstancedMesh&&De.instancingMorph===!1&&Ne.morphTexture!==null||De.envMap!==Vi||Ie.fog===!0&&De.fog!==Ai?Ei=!0:De.numClippingPlanes===void 0||De.numClippingPlanes===ot.numPlanes&&De.numIntersection===ot.numIntersection?(De.vertexAlphas!==Cr||De.vertexTangents!==an||De.morphTargets!==Cc||De.morphNormals!==Rr||De.morphColors!==hg||De.toneMapping!==Xd||De.morphTargetsCount!==ug||!!De.lightProbeGrid!=y.state.lightProbeGridArray.length>0)&&(Ei=!0):Ei=!0:Ei=!0:Ei=!0:Ei=!0:(Ei=!0,De.__version=Ie.version);let wn=De.currentProgram;Ei===!0&&(wn=Da(Ie,ft,Ne),O&&Ie.isNodeMaterial&&O.onUpdateProgram(Ie,wn,De));let qd=!1,Pr=!1,Rc=!1,mt=wn.getUniforms(),vi=De.uniforms;if(te.useProgram(wn.program)&&(qd=!0,Pr=!0,Rc=!0),Ie.id!==he&&(he=Ie.id,Pr=!0),De.needsLights){let Tt=(function(Wi,Ic){if(Wi.length===0)return null;if(Wi.length===1)return Wi[0].texture!==null?Wi[0]:null;S.setFromMatrixPosition(Ic.matrixWorld);for(let Ir=0,dg=Wi.length;Ir<dg;Ir++){let Lc=Wi[Ir];if(Lc.texture!==null&&Lc.boundingBox.containsPoint(S))return Lc}return null})(y.state.lightProbeGridArray,Ne);De.lightProbeGrid!==Tt&&(De.lightProbeGrid=Tt,Pr=!0)}if(qd||we!==He){te.buffers.depth.getReversed()&&He.reversedDepth!==!0&&(He._reversedDepth=!0,He.updateProjectionMatrix()),mt.setValue(k,"projectionMatrix",He.projectionMatrix),mt.setValue(k,"viewMatrix",He.matrixWorldInverse);let Tt=mt.map.cameraPosition;Tt!==void 0&&Tt.setValue(k,q.setFromMatrixPosition(He.matrixWorld)),Re.logarithmicDepthBuffer&&mt.setValue(k,"logDepthBufFC",2/(Math.log(He.far+1)/Math.LN2)),(Ie.isMeshPhongMaterial||Ie.isMeshToonMaterial||Ie.isMeshLambertMaterial||Ie.isMeshBasicMaterial||Ie.isMeshStandardMaterial||Ie.isShaderMaterial)&&mt.setValue(k,"isOrthographic",He.isOrthographicCamera===!0),we!==He&&(we=He,Pr=!0,Rc=!0)}if(De.needsLights&&(Yn.state.directionalShadowMap.length>0&&mt.setValue(k,"directionalShadowMap",Yn.state.directionalShadowMap,fe),Yn.state.spotShadowMap.length>0&&mt.setValue(k,"spotShadowMap",Yn.state.spotShadowMap,fe),Yn.state.pointShadowMap.length>0&&mt.setValue(k,"pointShadowMap",Yn.state.pointShadowMap,fe)),Ne.isSkinnedMesh){mt.setOptional(k,Ne,"bindMatrix"),mt.setOptional(k,Ne,"bindMatrixInverse");let Tt=Ne.skeleton;Tt&&(Tt.boneTexture===null&&Tt.computeBoneTexture(),mt.setValue(k,"boneTexture",Tt.boneTexture,fe))}Ne.isBatchedMesh&&(mt.setOptional(k,Ne,"batchingTexture"),mt.setValue(k,"batchingTexture",Ne._matricesTexture,fe),mt.setOptional(k,Ne,"batchingIdTexture"),mt.setValue(k,"batchingIdTexture",Ne._indirectTexture,fe),mt.setOptional(k,Ne,"batchingColorTexture"),Ne._colorsTexture!==null&&mt.setValue(k,"batchingColorTexture",Ne._colorsTexture,fe));let Pc=Bt.morphAttributes;if(Pc.position===void 0&&Pc.normal===void 0&&Pc.color===void 0||gi.update(Ne,Bt,wn),(Pr||De.receiveShadow!==Ne.receiveShadow)&&(De.receiveShadow=Ne.receiveShadow,mt.setValue(k,"receiveShadow",Ne.receiveShadow)),(Ie.isMeshStandardMaterial||Ie.isMeshLambertMaterial||Ie.isMeshPhongMaterial)&&Ie.envMap===null&&ft.environment!==null&&(vi.envMapIntensity.value=ft.environmentIntensity),vi.dfgLUT!==void 0&&(vi.dfgLUT.value=(Qi===null&&(Qi=new rr(U1,16,16,ur,$i),Qi.name="DFG_LUT",Qi.minFilter=Nt,Qi.magFilter=Nt,Qi.wrapS=Un,Qi.wrapT=Un,Qi.generateMipmaps=!1,Qi.needsUpdate=!0),Qi)),Pr){if(mt.setValue(k,"toneMappingExposure",I.toneMappingExposure),De.needsLights&&(Ci=Rc,(Hi=vi).ambientLightColor.needsUpdate=Ci,Hi.lightProbe.needsUpdate=Ci,Hi.directionalLights.needsUpdate=Ci,Hi.directionalLightShadows.needsUpdate=Ci,Hi.pointLights.needsUpdate=Ci,Hi.pointLightShadows.needsUpdate=Ci,Hi.spotLights.needsUpdate=Ci,Hi.spotLightShadows.needsUpdate=Ci,Hi.rectAreaLights.needsUpdate=Ci,Hi.hemisphereLights.needsUpdate=Ci),Ai&&Ie.fog===!0&&et.refreshFogUniforms(vi,Ai),et.refreshMaterialUniforms(vi,Ie,Q,Fe,y.state.transmissionRenderTarget[He.id]),De.needsLights&&De.lightProbeGrid){let Tt=De.lightProbeGrid;vi.probesSH.value=Tt.texture,vi.probesMin.value.copy(Tt.boundingBox.min),vi.probesMax.value.copy(Tt.boundingBox.max),vi.probesResolution.value.copy(Tt.resolution)}as.upload(k,Hd(De),vi,fe)}var Hi,Ci;if(Ie.isShaderMaterial&&Ie.uniformsNeedUpdate===!0&&(as.upload(k,Hd(De),vi,fe),Ie.uniformsNeedUpdate=!1),Ie.isSpriteMaterial&&mt.setValue(k,"center",Ne.center),mt.setValue(k,"modelViewMatrix",Ne.modelViewMatrix),mt.setValue(k,"normalMatrix",Ne.normalMatrix),mt.setValue(k,"modelMatrix",Ne.matrixWorld),Ie.uniformsGroups!==void 0){let Tt=Ie.uniformsGroups;for(let Wi=0,Ic=Tt.length;Wi<Ic;Wi++){let Ir=Tt[Wi];Ia.update(Ir,wn),Ia.bind(Ir,wn)}}return wn})(A,G,Y,J,K);te.setMaterial(J,pe);let be=Y.index,Pe=1;if(J.wireframe===!0){if(be=xt.getWireframeAttribute(Y),be===void 0)return;Pe=2}let je=Y.drawRange,Ze=Y.attributes.position,Ce=je.start*Pe,Je=(je.start+je.count)*Pe;oe!==null&&(Ce=Math.max(Ce,oe.start*Pe),Je=Math.min(Je,(oe.start+oe.count)*Pe)),be!==null?(Ce=Math.max(Ce,0),Je=Math.min(Je,be.count)):Ze!=null&&(Ce=Math.max(Ce,0),Je=Math.min(Je,Ze.count));let Ct=Je-Ce;if(Ct<0||Ct===1/0)return;let bt;Tn.setup(K,J,ve,Y,be);let pt=wi;if(be!==null&&(bt=$e.get(be),pt=jn,pt.setIndex(bt)),K.isMesh)J.wireframe===!0?(te.setLineWidth(J.wireframeLinewidth*Se()),pt.setMode(k.LINES)):pt.setMode(k.TRIANGLES);else if(K.isLine){let He=J.linewidth;He===void 0&&(He=1),te.setLineWidth(He*Se()),K.isLineSegments?pt.setMode(k.LINES):K.isLineLoop?pt.setMode(k.LINE_LOOP):pt.setMode(k.LINE_STRIP)}else K.isPoints?pt.setMode(k.POINTS):K.isSprite&&pt.setMode(k.TRIANGLES);if(K.isBatchedMesh)if(de.get("WEBGL_multi_draw"))pt.renderMultiDraw(K._multiDrawStarts,K._multiDrawCounts,K._multiDrawCount);else{let He=K._multiDrawStarts,ft=K._multiDrawCounts,Bt=K._multiDrawCount,Ie=be?$e.get(be).bytesPerElement:1,Ne=re.get(J).currentProgram.getUniforms();for(let Ai=0;Ai<Bt;Ai++)Ne.setValue(k,"_gl_DrawID",Ai),pt.render(He[Ai]/Ie,ft[Ai])}else if(K.isInstancedMesh)pt.renderInstances(Ce,Ct,K.count);else if(Y.isInstancedBufferGeometry){let He=Y._maxInstanceCount!==void 0?Y._maxInstanceCount:1/0,ft=Math.min(Y.instanceCount,He);pt.renderInstances(Ce,Ct,ft)}else pt.render(Ce,Ct)},this.compile=function(A,G,Y=null){Y===null&&(Y=A),y=Ot.get(Y),y.init(G),D.push(y),Y.traverseVisible(function(K){K.isLight&&K.layers.test(G.layers)&&(y.pushLight(K),K.castShadow&&y.pushShadow(K))}),A!==Y&&A.traverseVisible(function(K){K.isLight&&K.layers.test(G.layers)&&(y.pushLight(K),K.castShadow&&y.pushShadow(K))}),y.setupLights();let J=new Set;return A.traverse(function(K){if(!(K.isMesh||K.isPoints||K.isLine||K.isSprite))return;let oe=K.material;if(oe)if(Array.isArray(oe))for(let pe=0;pe<oe.length;pe++){let ve=oe[pe];Od(ve,Y,K),J.add(ve)}else Od(oe,Y,K),J.add(oe)}),y=D.pop(),J},this.compileAsync=function(A,G,Y=null){let J=this.compile(A,G,Y);return new Promise(K=>{function oe(){J.forEach(function(pe){re.get(pe).currentProgram.isReady()&&J.delete(pe)}),J.size!==0?setTimeout(oe,10):K(A)}de.get("KHR_parallel_shader_compile")!==null?oe():setTimeout(oe,10)})};let wc=null;function Bd(){qn.stop()}function zd(){qn.start()}let qn=new Of;function Ac(A,G,Y,J){if(A.visible===!1)return;if(A.layers.test(G.layers)){if(A.isGroup)Y=A.renderOrder;else if(A.isLOD)A.autoUpdate===!0&&A.update(G);else if(A.isLightProbeGrid)y.pushLightProbeGrid(A);else if(A.isLight)y.pushLight(A),A.castShadow&&y.pushShadow(A);else if(A.isSprite){if(!A.frustumCulled||N.intersectsSprite(A)){J&&Z.setFromMatrixPosition(A.matrixWorld).applyMatrix4(V);let oe=Jt.update(A),pe=A.material;pe.visible&&T.push(A,oe,pe,Y,Z.z,null)}}else if((A.isMesh||A.isLine||A.isPoints)&&(!A.frustumCulled||N.intersectsObject(A))){let oe=Jt.update(A),pe=A.material;if(J&&(A.boundingSphere!==void 0?(A.boundingSphere===null&&A.computeBoundingSphere(),Z.copy(A.boundingSphere.center)):(oe.boundingSphere===null&&oe.computeBoundingSphere(),Z.copy(oe.boundingSphere.center)),Z.applyMatrix4(A.matrixWorld).applyMatrix4(V)),Array.isArray(pe)){let ve=oe.groups;for(let be=0,Pe=ve.length;be<Pe;be++){let je=ve[be],Ze=pe[je.materialIndex];Ze&&Ze.visible&&T.push(A,oe,Ze,Y,Z.z,je)}}else pe.visible&&T.push(A,oe,pe,Y,Z.z,null)}}let K=A.children;for(let oe=0,pe=K.length;oe<pe;oe++)Ac(K[oe],G,Y,J)}function kd(A,G,Y,J){let{opaque:K,transmissive:oe,transparent:pe}=A;y.setupLightsView(Y),U===!0&&ot.setGlobalState(I.clippingPlanes,Y),J&&te.viewport(ge.copy(J)),K.length>0&&La(K,G,Y),oe.length>0&&La(oe,G,Y),pe.length>0&&La(pe,G,Y),te.buffers.depth.setTest(!0),te.buffers.depth.setMask(!0),te.buffers.color.setMask(!0),te.setPolygonOffset(!1)}function Gd(A,G,Y,J){if((Y.isScene===!0?Y.overrideMaterial:null)!==null)return;if(y.state.transmissionRenderTarget[J.id]===void 0){let Ze=de.has("EXT_color_buffer_half_float")||de.has("EXT_color_buffer_float");y.state.transmissionRenderTarget[J.id]=new hi(1,1,{generateMipmaps:!0,type:Ze?$i:di,minFilter:cr,samples:Math.max(4,Re.samples),stencilBuffer:s,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:We.workingColorSpace})}let K=y.state.transmissionRenderTarget[J.id],oe=J.viewport||ge;K.setSize(oe.z*I.transmissionResolutionScale,oe.w*I.transmissionResolutionScale);let pe=I.getRenderTarget(),ve=I.getActiveCubeFace(),be=I.getActiveMipmapLevel();I.setRenderTarget(K),I.getClearColor(ue),le=I.getClearAlpha(),le<1&&I.setClearColor(16777215,.5),I.clear(),Me&&vt.render(Y);let Pe=I.toneMapping;I.toneMapping=Ui;let je=J.viewport;if(J.viewport!==void 0&&(J.viewport=void 0),y.setupLightsView(J),U===!0&&ot.setGlobalState(I.clippingPlanes,J),La(A,Y,J),fe.updateMultisampleRenderTarget(K),fe.updateRenderTargetMipmap(K),de.has("WEBGL_multisampled_render_to_texture")===!1){let Ze=!1;for(let Ce=0,Je=G.length;Ce<Je;Ce++){let Ct=G[Ce],{object:bt,geometry:pt,material:He,group:ft}=Ct;if(He.side===dt&&bt.layers.test(J.layers)){let Bt=He.side;He.side=ni,He.needsUpdate=!0,Vd(bt,Y,J,pt,He,ft),He.side=Bt,He.needsUpdate=!0,Ze=!0}}Ze===!0&&(fe.updateMultisampleRenderTarget(K),fe.updateRenderTargetMipmap(K))}I.setRenderTarget(pe,ve,be),I.setClearColor(ue,le),je!==void 0&&(J.viewport=je),I.toneMapping=Pe}function La(A,G,Y){let J=G.isScene===!0?G.overrideMaterial:null;for(let K=0,oe=A.length;K<oe;K++){let pe=A[K],{object:ve,geometry:be,group:Pe}=pe,je=pe.material;je.allowOverride===!0&&J!==null&&(je=J),ve.layers.test(Y.layers)&&Vd(ve,G,Y,be,je,Pe)}}function Vd(A,G,Y,J,K,oe){A.onBeforeRender(I,G,Y,J,K,oe),A.modelViewMatrix.multiplyMatrices(Y.matrixWorldInverse,A.matrixWorld),A.normalMatrix.getNormalMatrix(A.modelViewMatrix),K.onBeforeRender(I,G,Y,J,A,oe),K.transparent===!0&&K.side===dt&&K.forceSinglePass===!1?(K.side=ni,K.needsUpdate=!0,I.renderBufferDirect(Y,G,J,K,A,oe),K.side=Bn,K.needsUpdate=!0,I.renderBufferDirect(Y,G,J,K,A,oe),K.side=dt):I.renderBufferDirect(Y,G,J,K,A,oe),A.onAfterRender(I,G,Y,J,K,oe)}function Da(A,G,Y){G.isScene!==!0&&(G=se);let J=re.get(A),K=y.state.lights,oe=y.state.shadowsArray,pe=K.state.version,ve=Te.getParameters(A,K.state,oe,G,Y,y.state.lightProbeGridArray),be=Te.getProgramCacheKey(ve),Pe=J.programs;J.environment=A.isMeshStandardMaterial||A.isMeshLambertMaterial||A.isMeshPhongMaterial?G.environment:null,J.fog=G.fog;let je=A.isMeshStandardMaterial||A.isMeshLambertMaterial&&!A.envMap||A.isMeshPhongMaterial&&!A.envMap;J.envMap=at.get(A.envMap||J.environment,je),J.envMapRotation=J.environment!==null&&A.envMap===null?G.environmentRotation:A.envMapRotation,Pe===void 0&&(A.addEventListener("dispose",Fd),Pe=new Map,J.programs=Pe);let Ze=Pe.get(be);if(Ze!==void 0){if(J.currentProgram===Ze&&J.lightsStateVersion===pe)return Wd(A,ve),Ze}else ve.uniforms=Te.getUniforms(A),O!==null&&A.isNodeMaterial&&O.build(A,Y,ve),A.onBeforeCompile(ve,I),Ze=Te.acquireProgram(ve,be),Pe.set(be,Ze),J.uniforms=ve.uniforms;let Ce=J.uniforms;return(A.isShaderMaterial||A.isRawShaderMaterial)&&A.clipping!==!0||(Ce.clippingPlanes=ot.uniform),Wd(A,ve),J.needsLights=(function(Je){return Je.isMeshLambertMaterial||Je.isMeshToonMaterial||Je.isMeshPhongMaterial||Je.isMeshStandardMaterial||Je.isShadowMaterial||Je.isShaderMaterial&&Je.lights===!0})(A),J.lightsStateVersion=pe,J.needsLights&&(Ce.ambientLightColor.value=K.state.ambient,Ce.lightProbe.value=K.state.probe,Ce.directionalLights.value=K.state.directional,Ce.directionalLightShadows.value=K.state.directionalShadow,Ce.spotLights.value=K.state.spot,Ce.spotLightShadows.value=K.state.spotShadow,Ce.rectAreaLights.value=K.state.rectArea,Ce.ltc_1.value=K.state.rectAreaLTC1,Ce.ltc_2.value=K.state.rectAreaLTC2,Ce.pointLights.value=K.state.point,Ce.pointLightShadows.value=K.state.pointShadow,Ce.hemisphereLights.value=K.state.hemi,Ce.directionalShadowMatrix.value=K.state.directionalShadowMatrix,Ce.spotLightMatrix.value=K.state.spotLightMatrix,Ce.spotLightMap.value=K.state.spotLightMap,Ce.pointShadowMatrix.value=K.state.pointShadowMatrix),J.lightProbeGrid=y.state.lightProbeGridArray.length>0,J.currentProgram=Ze,J.uniformsList=null,Ze}function Hd(A){if(A.uniformsList===null){let G=A.currentProgram.getUniforms();A.uniformsList=as.seqWithValue(G.seq,A.uniforms)}return A.uniformsList}function Wd(A,G){let Y=re.get(A);Y.outputColorSpace=G.outputColorSpace,Y.batching=G.batching,Y.batchingColor=G.batchingColor,Y.instancing=G.instancing,Y.instancingColor=G.instancingColor,Y.instancingMorph=G.instancingMorph,Y.skinning=G.skinning,Y.morphTargets=G.morphTargets,Y.morphNormals=G.morphNormals,Y.morphColors=G.morphColors,Y.morphTargetsCount=G.morphTargetsCount,Y.numClippingPlanes=G.numClippingPlanes,Y.numIntersection=G.numClipIntersection,Y.vertexAlphas=G.vertexAlphas,Y.vertexTangents=G.vertexTangents,Y.toneMapping=G.toneMapping}qn.setAnimationLoop(function(A){wc&&wc(A)}),typeof self<"u"&&qn.setContext(self),this.setAnimationLoop=function(A){wc=A,St.setAnimationLoop(A),A===null?qn.stop():qn.start()},St.addEventListener("sessionstart",Bd),St.addEventListener("sessionend",zd),this.render=function(A,G){if(G!==void 0&&G.isCamera!==!0)return void Ee("WebGLRenderer.render: camera is not an instance of THREE.Camera.");if(B===!0)return;O!==null&&O.renderStart(A,G);let Y=St.enabled===!0&&St.isPresenting===!0,J=L!==null&&($===null||Y)&&L.begin(I,$);if(A.matrixWorldAutoUpdate===!0&&A.updateMatrixWorld(),G.parent===null&&G.matrixWorldAutoUpdate===!0&&G.updateMatrixWorld(),St.enabled!==!0||St.isPresenting!==!0||L!==null&&L.isCompositing()!==!1||(St.cameraAutoUpdate===!0&&St.updateCamera(G),G=St.getCamera()),A.isScene===!0&&A.onBeforeRender(I,A,G,$),y=Ot.get(A,D.length),y.init(G),y.state.textureUnits=fe.getTextureUnits(),D.push(y),V.multiplyMatrices(G.projectionMatrix,G.matrixWorldInverse),N.setFromProjectionMatrix(V,gn,G.reversedDepth),C=this.localClippingEnabled,U=ot.init(this.clippingPlanes,C),T=ze.get(A,E.length),T.init(),E.push(T),St.enabled===!0&&St.isPresenting===!0){let oe=I.xr.getDepthSensingMesh();oe!==null&&Ac(oe,G,-1/0,I.sortObjects)}Ac(A,G,0,I.sortObjects),T.finish(),I.sortObjects===!0&&T.sort(P,w,G.reversedDepth),Me=St.enabled===!1||St.isPresenting===!1||St.hasDepthSensing()===!1,Me&&vt.addToRenderList(T,A),this.info.render.frame++,this.info.autoReset===!0&&this.info.reset(),U===!0&&ot.beginShadows();let K=y.state.shadowsArray;if(Et.render(K,A,G),U===!0&&ot.endShadows(),(J&&L.hasRenderPass())===!1){let oe=T.opaque,pe=T.transmissive;if(y.setupLights(),G.isArrayCamera){let ve=G.cameras;if(pe.length>0)for(let be=0,Pe=ve.length;be<Pe;be++)Gd(oe,pe,A,ve[be]);Me&&vt.render(A);for(let be=0,Pe=ve.length;be<Pe;be++){let je=ve[be];kd(T,A,je,je.viewport)}}else pe.length>0&&Gd(oe,pe,A,G),Me&&vt.render(A),kd(T,A,G)}$!==null&&X===0&&(fe.updateMultisampleRenderTarget($),fe.updateRenderTargetMipmap($)),J&&L.end(I),A.isScene===!0&&A.onAfterRender(I,A,G),Tn.resetDefaultState(),he=-1,we=null,D.pop(),D.length>0?(y=D[D.length-1],fe.setTextureUnits(y.state.textureUnits),U===!0&&ot.setGlobalState(I.clippingPlanes,y.state.camera)):y=null,E.pop(),T=E.length>0?E[E.length-1]:null,O!==null&&O.renderEnd()},this.getActiveCubeFace=function(){return W},this.getActiveMipmapLevel=function(){return X},this.getRenderTarget=function(){return $},this.setRenderTargetTextures=function(A,G,Y){let J=re.get(A);J.__autoAllocateDepthBuffer=A.resolveDepthBuffer===!1,J.__autoAllocateDepthBuffer===!1&&(J.__useRenderToTexture=!1),re.get(A.texture).__webglTexture=G,re.get(A.depthTexture).__webglTexture=J.__autoAllocateDepthBuffer?void 0:Y,J.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(A,G){let Y=re.get(A);Y.__webglFramebuffer=G,Y.__useDefaultFramebuffer=G===void 0},this.setRenderTarget=function(A,G=0,Y=0){$=A,W=G,X=Y;let J=null,K=!1,oe=!1;if(A){let pe=re.get(A);if(pe.__useDefaultFramebuffer!==void 0)return te.bindFramebuffer(k.FRAMEBUFFER,pe.__webglFramebuffer),ge.copy(A.viewport),ye.copy(A.scissor),ie=A.scissorTest,te.viewport(ge),te.scissor(ye),te.setScissorTest(ie),void(he=-1);if(pe.__webglFramebuffer===void 0)fe.setupRenderTarget(A);else if(pe.__hasExternalTextures)fe.rebindTextures(A,re.get(A.texture).__webglTexture,re.get(A.depthTexture).__webglTexture);else if(A.depthBuffer){let Pe=A.depthTexture;if(pe.__boundDepthTexture!==Pe){if(Pe!==null&&re.has(Pe)&&(A.width!==Pe.image.width||A.height!==Pe.image.height))throw new Error("THREE.WebGLRenderer: Attached DepthTexture is initialized to the incorrect size.");fe.setupDepthRenderbuffer(A)}}let ve=A.texture;(ve.isData3DTexture||ve.isDataArrayTexture||ve.isCompressedArrayTexture)&&(oe=!0);let be=re.get(A).__webglFramebuffer;A.isWebGLCubeRenderTarget?(J=Array.isArray(be[G])?be[G][Y]:be[G],K=!0):J=A.samples>0&&fe.useMultisampledRTT(A)===!1?re.get(A).__webglMultisampledFramebuffer:Array.isArray(be)?be[Y]:be,ge.copy(A.viewport),ye.copy(A.scissor),ie=A.scissorTest}else ge.copy(R).multiplyScalar(Q).floor(),ye.copy(F).multiplyScalar(Q).floor(),ie=M;if(Y!==0&&(J=j),te.bindFramebuffer(k.FRAMEBUFFER,J)&&te.drawBuffers(A,J),te.viewport(ge),te.scissor(ye),te.setScissorTest(ie),K){let pe=re.get(A.texture);k.framebufferTexture2D(k.FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_CUBE_MAP_POSITIVE_X+G,pe.__webglTexture,Y)}else if(oe){let pe=G;for(let ve=0;ve<A.textures.length;ve++){let be=re.get(A.textures[ve]);k.framebufferTextureLayer(k.FRAMEBUFFER,k.COLOR_ATTACHMENT0+ve,be.__webglTexture,Y,pe)}}else if(A!==null&&Y!==0){let pe=re.get(A.texture);k.framebufferTexture2D(k.FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_2D,pe.__webglTexture,Y)}he=-1},this.readRenderTargetPixels=function(A,G,Y,J,K,oe,pe,ve=0){if(!A||!A.isWebGLRenderTarget)return void Ee("WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let be=re.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&pe!==void 0&&(be=be[pe]),be){te.bindFramebuffer(k.FRAMEBUFFER,be);try{let Pe=A.textures[ve],je=Pe.format,Ze=Pe.type;if(A.textures.length>1&&k.readBuffer(k.COLOR_ATTACHMENT0+ve),!Re.textureFormatReadable(je))return void Ee("WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");if(!Re.textureTypeReadable(Ze))return void Ee("WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");G>=0&&G<=A.width-J&&Y>=0&&Y<=A.height-K&&k.readPixels(G,Y,J,K,Gi.convert(je),Gi.convert(Ze),oe)}finally{let Pe=$!==null?re.get($).__webglFramebuffer:null;te.bindFramebuffer(k.FRAMEBUFFER,Pe)}}},this.readRenderTargetPixelsAsync=async function(A,G,Y,J,K,oe,pe,ve=0){if(!A||!A.isWebGLRenderTarget)throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let be=re.get(A).__webglFramebuffer;if(A.isWebGLCubeRenderTarget&&pe!==void 0&&(be=be[pe]),be){if(G>=0&&G<=A.width-J&&Y>=0&&Y<=A.height-K){te.bindFramebuffer(k.FRAMEBUFFER,be);let Pe=A.textures[ve],je=Pe.format,Ze=Pe.type;if(A.textures.length>1&&k.readBuffer(k.COLOR_ATTACHMENT0+ve),!Re.textureFormatReadable(je))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Re.textureTypeReadable(Ze))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");let Ce=k.createBuffer();k.bindBuffer(k.PIXEL_PACK_BUFFER,Ce),k.bufferData(k.PIXEL_PACK_BUFFER,oe.byteLength,k.STREAM_READ),k.readPixels(G,Y,J,K,Gi.convert(je),Gi.convert(Ze),0);let Je=$!==null?re.get($).__webglFramebuffer:null;te.bindFramebuffer(k.FRAMEBUFFER,Je);let Ct=k.fenceSync(k.SYNC_GPU_COMMANDS_COMPLETE,0);return k.flush(),await of(k,Ct,4),k.bindBuffer(k.PIXEL_PACK_BUFFER,Ce),k.getBufferSubData(k.PIXEL_PACK_BUFFER,0,oe),k.deleteBuffer(Ce),k.deleteSync(Ct),oe}throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")}},this.copyFramebufferToTexture=function(A,G=null,Y=0){let J=Math.pow(2,-Y),K=Math.floor(A.image.width*J),oe=Math.floor(A.image.height*J),pe=G!==null?G.x:0,ve=G!==null?G.y:0;fe.setTexture2D(A,0),k.copyTexSubImage2D(k.TEXTURE_2D,Y,0,0,pe,ve,K,oe),te.unbindTexture()},this.copyTextureToTexture=function(A,G,Y=null,J=null,K=0,oe=0){let pe,ve,be,Pe,je,Ze,Ce,Je,Ct,bt=A.isCompressedTexture?A.mipmaps[oe]:A.image;if(Y!==null)pe=Y.max.x-Y.min.x,ve=Y.max.y-Y.min.y,be=Y.isBox3?Y.max.z-Y.min.z:1,Pe=Y.min.x,je=Y.min.y,Ze=Y.isBox3?Y.min.z:0;else{let Vi=Math.pow(2,-K);pe=Math.floor(bt.width*Vi),ve=Math.floor(bt.height*Vi),be=A.isDataArrayTexture?bt.depth:A.isData3DTexture?Math.floor(bt.depth*Vi):1,Pe=0,je=0,Ze=0}J!==null?(Ce=J.x,Je=J.y,Ct=J.z):(Ce=0,Je=0,Ct=0);let pt=Gi.convert(G.format),He=Gi.convert(G.type),ft;G.isData3DTexture?(fe.setTexture3D(G,0),ft=k.TEXTURE_3D):G.isDataArrayTexture||G.isCompressedArrayTexture?(fe.setTexture2DArray(G,0),ft=k.TEXTURE_2D_ARRAY):(fe.setTexture2D(G,0),ft=k.TEXTURE_2D),te.activeTexture(k.TEXTURE0),te.pixelStorei(k.UNPACK_FLIP_Y_WEBGL,G.flipY),te.pixelStorei(k.UNPACK_PREMULTIPLY_ALPHA_WEBGL,G.premultiplyAlpha),te.pixelStorei(k.UNPACK_ALIGNMENT,G.unpackAlignment);let Bt=te.getParameter(k.UNPACK_ROW_LENGTH),Ie=te.getParameter(k.UNPACK_IMAGE_HEIGHT),Ne=te.getParameter(k.UNPACK_SKIP_PIXELS),Ai=te.getParameter(k.UNPACK_SKIP_ROWS),Ec=te.getParameter(k.UNPACK_SKIP_IMAGES);te.pixelStorei(k.UNPACK_ROW_LENGTH,bt.width),te.pixelStorei(k.UNPACK_IMAGE_HEIGHT,bt.height),te.pixelStorei(k.UNPACK_SKIP_PIXELS,Pe),te.pixelStorei(k.UNPACK_SKIP_ROWS,je),te.pixelStorei(k.UNPACK_SKIP_IMAGES,Ze);let Ua=A.isDataArrayTexture||A.isData3DTexture,_s=G.isDataArrayTexture||G.isData3DTexture;if(A.isDepthTexture){let Vi=re.get(A),Cr=re.get(G),an=re.get(Vi.__renderTarget),Cc=re.get(Cr.__renderTarget);te.bindFramebuffer(k.READ_FRAMEBUFFER,an.__webglFramebuffer),te.bindFramebuffer(k.DRAW_FRAMEBUFFER,Cc.__webglFramebuffer);for(let Rr=0;Rr<be;Rr++)Ua&&(k.framebufferTextureLayer(k.READ_FRAMEBUFFER,k.COLOR_ATTACHMENT0,re.get(A).__webglTexture,K,Ze+Rr),k.framebufferTextureLayer(k.DRAW_FRAMEBUFFER,k.COLOR_ATTACHMENT0,re.get(G).__webglTexture,oe,Ct+Rr)),k.blitFramebuffer(Pe,je,pe,ve,Ce,Je,pe,ve,k.DEPTH_BUFFER_BIT,k.NEAREST);te.bindFramebuffer(k.READ_FRAMEBUFFER,null),te.bindFramebuffer(k.DRAW_FRAMEBUFFER,null)}else if(K!==0||A.isRenderTargetTexture||re.has(A)){let Vi=re.get(A),Cr=re.get(G);te.bindFramebuffer(k.READ_FRAMEBUFFER,H),te.bindFramebuffer(k.DRAW_FRAMEBUFFER,z);for(let an=0;an<be;an++)Ua?k.framebufferTextureLayer(k.READ_FRAMEBUFFER,k.COLOR_ATTACHMENT0,Vi.__webglTexture,K,Ze+an):k.framebufferTexture2D(k.READ_FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_2D,Vi.__webglTexture,K),_s?k.framebufferTextureLayer(k.DRAW_FRAMEBUFFER,k.COLOR_ATTACHMENT0,Cr.__webglTexture,oe,Ct+an):k.framebufferTexture2D(k.DRAW_FRAMEBUFFER,k.COLOR_ATTACHMENT0,k.TEXTURE_2D,Cr.__webglTexture,oe),K!==0?k.blitFramebuffer(Pe,je,pe,ve,Ce,Je,pe,ve,k.COLOR_BUFFER_BIT,k.NEAREST):_s?k.copyTexSubImage3D(ft,oe,Ce,Je,Ct+an,Pe,je,pe,ve):k.copyTexSubImage2D(ft,oe,Ce,Je,Pe,je,pe,ve);te.bindFramebuffer(k.READ_FRAMEBUFFER,null),te.bindFramebuffer(k.DRAW_FRAMEBUFFER,null)}else _s?A.isDataTexture||A.isData3DTexture?k.texSubImage3D(ft,oe,Ce,Je,Ct,pe,ve,be,pt,He,bt.data):G.isCompressedArrayTexture?k.compressedTexSubImage3D(ft,oe,Ce,Je,Ct,pe,ve,be,pt,bt.data):k.texSubImage3D(ft,oe,Ce,Je,Ct,pe,ve,be,pt,He,bt):A.isDataTexture?k.texSubImage2D(k.TEXTURE_2D,oe,Ce,Je,pe,ve,pt,He,bt.data):A.isCompressedTexture?k.compressedTexSubImage2D(k.TEXTURE_2D,oe,Ce,Je,bt.width,bt.height,pt,bt.data):k.texSubImage2D(k.TEXTURE_2D,oe,Ce,Je,pe,ve,pt,He,bt);te.pixelStorei(k.UNPACK_ROW_LENGTH,Bt),te.pixelStorei(k.UNPACK_IMAGE_HEIGHT,Ie),te.pixelStorei(k.UNPACK_SKIP_PIXELS,Ne),te.pixelStorei(k.UNPACK_SKIP_ROWS,Ai),te.pixelStorei(k.UNPACK_SKIP_IMAGES,Ec),oe===0&&G.generateMipmaps&&k.generateMipmap(ft),te.unbindTexture()},this.initRenderTarget=function(A){re.get(A).__webglFramebuffer===void 0&&fe.setupRenderTarget(A)},this.initTexture=function(A){A.isCubeTexture?fe.setTextureCube(A,0):A.isData3DTexture?fe.setTexture3D(A,0):A.isDataArrayTexture||A.isCompressedArrayTexture?fe.setTexture2DArray(A,0):fe.setTexture2D(A,0),te.unbindTexture()},this.resetState=function(){W=0,X=0,$=null,te.reset(),Tn.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return gn}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(e){this._outputColorSpace=e;let t=this.getContext();t.drawingBufferColorSpace=We._getDrawingBufferColorSpace(e),t.unpackColorSpace=We._getUnpackColorSpace()}};var Wu=Math.PI,rt=Wu*2,Fi=Wu/180,fr=180/Wu,xe=(r,e,t)=>r<e?e:r>t?t:r,mr=r=>xe(r,0,1),lt=(r,e,t)=>r+(e-r)*t,tn=(r,e,t,i)=>lt(r,e,1-Math.exp(-t*i));var ht=(r,e,t)=>{let i=mr((t-r)/(e-r));return i*i*(3-2*i)},Il=(r,e)=>(r%e+e)%e,It=(r,e=2)=>String(Math.round(r)).padStart(e,"0"),Ll=r=>It(Math.floor(r/60))+":"+It(Math.floor(r)%60);function kt(r){return()=>{r=r+1831565813|0;let e=Math.imul(r^r>>>15,1|r);return e^=e+Math.imul(e^e>>>7,61|e),((e^e>>>14)>>>0)/4294967296}}var ga=2048,qt=ga+1,yn=24,Xu=ga*yn,gr=Xu/2;var ma=-400,Dl=16,Oi={x:-2380,z:3350,alt:22,length:2400},Mn={x1:-1620,x2:1930,z:6350,alt:62},Wf=[{x:-3370,z:4720,w:1160,h:860,alt:26},{x:2560,z:6390,w:1370,h:1220,alt:36},{x:8070,z:-5040,w:1580,h:980,alt:24},{x:-11550,z:-3940,w:880,h:1240,alt:39}],Ul=class{constructor(e,t=4){if(e.length!==qt*qt*t)throw Error("Invalid height field");let i=this.data=new Uint16Array(qt*qt);for(let n=0,s=0;n<i.length;n++,s+=t)i[n]=e[s]*256+e[s+1]}surface(e,t){if(Math.abs(e)>=gr||Math.abs(t)>=gr)return ma;let i=(e+gr)/yn,n=(t+gr)/yn,s=i|0,a=n|0,o=a*qt+s,l=i-s,c=n-a,h=this.data;return lt(lt(h[o],h[o+1],l),lt(h[o+qt],h[o+qt+1],l),c)/Dl+ma}at(e,t){return Math.max(0,this.surface(e,t))}range(e,t,i){let n=65535,s=0;for(let a=t;a<=t+i;a++){let o=a*qt+e+i;for(let l=o-i;l<=o;l++){let c=this.data[l];c<n&&(n=c),c>s&&(s=c)}}return[n/Dl+ma,s/Dl+ma]}encode(e){return xe(Math.round((e-ma)*Dl),0,65535)}};function Nl(r){return globalThis.XFiles?.[r]??new URL("./assets/"+r,document.baseURI).href}var N1=r=>Nl(r+".png");async function Xf(){let r=Nl("foley.bin"),e=await fetch(r);if(!e.ok)throw Error("foley.bin \u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093\u3002");return e.arrayBuffer()}function F1(r,e){let t=new zt(r);return t.flipY=!1,e&&(t.wrapS=t.wrapT=Xr),t.needsUpdate=!0,t}async function jf(r=()=>{}){let e=["elevation","terrain","normal","grain","wave","grove","crag","cumulus","blue","amber","squall","dawn"],t=0,i={};return await Promise.all(e.map(async n=>{let s=new Image;s.src=N1(n);try{await s.decode()}catch{throw Error(n+".png \u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093\u3002")}if(n==="elevation"){let a=document.createElement("canvas");a.width=a.height=qt;let o=a.getContext("2d");o.drawImage(s,0,0);let l=o.getImageData(0,0,qt,qt).data;i.field=new Ul(l);let c=i[n]=new rr(new Uint8Array(l.buffer),qt,qt);c.minFilter=c.magFilter=Nt,c.needsUpdate=!0,a.width=a.height=1}else{let a=i[n]=F1(s,["grain","wave","grove","crag"].includes(n));(n==="crag"||n==="grove")&&(a.wrapS=a.wrapT=Nn,a.anisotropy=2)}r(++t/e.length)})),i}function O1(){let r=document.createElement("canvas");r.width=r.height=256;let e=r.getContext("2d");e.translate(128,128),e.scale(10,10),e.fillStyle="#fff";for(let i of[-1,1]){e.save(),e.scale(i,1),e.beginPath(),e.moveTo(-.05,-10.6),e.quadraticCurveTo(.83,-8,.92,-5.06);for(let[n,s]of[[2.12,-3.51],[2.32,-1.36],[7,2.28],[7.09,3.43],[2.17,3.87],[4.82,7.07],[4.71,8.29],[1.91,7.61],[1.86,7.99],[.34,7.99],[-.02,8.66]])e.lineTo(n,s);e.closePath(),e.fill(),e.restore()}let t=new sr(r);return t.flipY=!1,t}var ju=()=>({value:new b});function qf(){return{uShadeX:ju(),uShadeZ:ju(),uJet:ju(),uJetSoft:{value:0},uJetAlpha:{value:0},uJetMark:{value:O1()}}}function Yf(r,e){if(r.uJetAlpha.value=0,!e.alive||e.agl>=325)return;let t=r.uSun.value,i=t.dot(e.up),n=Math.abs(i);n<.051||(r.uJet.value.copy(e.pos),r.uShadeX.value.copy(e.right).addScaledVector(e.up,-t.dot(e.right)/i).multiplyScalar(1/25.6),r.uShadeZ.value.copy(e.forward).addScaledVector(e.up,-t.dot(e.forward)/i).multiplyScalar(-1/25.6),r.uJetAlpha.value=.64*ht(.051,.18,n)*(1-ht(46,325,e.agl))*(1-.54*r.uStorm.value),r.uJetSoft.value=Math.min(5,Math.log2(2+Math.max(0,e.agl)*.142)))}var Fl=`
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
`;var B1=r=>new b((r>>16)/255,(r>>8&255)/255,(r&255)/255),z1=[{id:"blue",name:"\u9752\u7A7A",horizon:11524599,top:535908,sea:408165,shelf:2210748,sun:[.63,.51,-.58],key:16775396,glow:16771514,ambient:9286369,haze:13429502,uv:[.92,.82,.47],fog:1,sunlight:1,clouds:1,dusk:0,cloudTop:16776954,cloudBottom:5271962},{id:"amber",name:"\u5915\u713C\u3051",horizon:16163198,top:1579844,sea:1582666,shelf:5601433,sun:[-.47,.116,-.88],key:16756840,glow:16758867,ambient:9539251,haze:16761232,uv:[.96,.87,.56],fog:1.12,sunlight:1.12,clouds:.8,dusk:1,cloudTop:16759153,cloudBottom:4798801},{id:"squall",name:"\u901A\u308A\u96E8",horizon:13683650,top:1055015,sea:731458,shelf:4759196,sun:[.72,.36,-.56],key:16771525,glow:16771256,ambient:7703980,haze:16774354,uv:[.944,.81,.51],fog:1.46,sunlight:.63,clouds:1.2,dusk:.5,cloudTop:14607333,cloudBottom:1912648},{id:"dawn",name:"\u671D\u713C\u3051",horizon:16303800,top:1453686,sea:1128294,shelf:4961990,sun:[.81,.19,.55],key:16767680,glow:16762250,ambient:9673947,haze:16767680,uv:[.943,.9,.11],fog:1.02,sunlight:1.15,clouds:.87,dusk:.68,cloudTop:16769229,cloudBottom:6512265}],Xe=r=>({value:r}),kn=`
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
`,Ol=class{constructor(e,t){this.assets=t;let i=this.u=qf();for(let n of["uTime","uFog","uFlash","uStrength","uDusk","uStorm","uQuality"])i[n]=Xe(0);for(let n of["uHorizon","uHaze","uSun","uKey","uGlow","uAmbient","uTop","uSea","uShelf","uUv","uCloudTop","uCloudBottom"])i[n]=Xe(new b);i.uSky=Xe(null),i.uGrain=Xe(t.grain),this.hemi=new na(16777215,6645866,1.7),this.sun=new ra(16777215,2.6),e.add(this.hemi,this.sun),this.set(0)}set(e){if(this.id===e)return;this.id=e;let t=this.theme=z1[e],i=this.u;for(let n of["horizon","haze","key","glow","ambient","sea","shelf","top","cloudTop","cloudBottom"])i["u"+n[0].toUpperCase()+n.slice(1)].value.copy(B1(t[n]));i.uSun.value.fromArray(t.sun).normalize(),i.uUv.value.fromArray(t.uv),i.uSky.value=this.assets[t.id],i.uSky.value.wrapS=Nn,i.uFog.value=t.fog,i.uStrength.value=t.sunlight,i.uDusk.value=t.dusk,i.uStorm.value=e===2?1:0,this.sun.position.copy(i.uSun.value).multiplyScalar(1e4),this.sun.color.setHex(t.key),this.hemi.color.setHex(t.ambient),this.hemi.groundColor.setHex(t.sea).lerp(new Oe(10986654),.45)}update(e,t){let i=this.u;i.uTime.value=e,i.uQuality.value=t;let n=0;if(this.id===2){let s=(e+7)%18.5;n=.38*(Math.exp(-s*11)+.6*Math.exp(-Math.abs(s-.23)*25))}i.uFlash.value=n,this.sun.intensity=2.42*this.theme.sunlight,this.hemi.intensity=1.8+n}};function Zf(r,e,t){let i=new Ke;i.setAttribute("position",new _e([-1,-1,0,3,-1,0,-1,3,0],3));let n=new Ye({uniforms:{...e.u,uInverse:Xe(t.projectionMatrixInverse),uCamera:Xe(t.matrixWorld)},depthWrite:!1,vertexShader:`
      uniform mat4 uInverse,uCamera;
      varying vec3 vDir;
      void main() {
        vDir=mat3(uCamera)*(uInverse*vec4(position.xy,1.,1.)).xyz;
        gl_Position=vec4(position.xy,1.,1.);
      }`,fragmentShader:kn+`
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
      }`}),s=new qe(i,n);return s.frustumCulled=!1,s.renderOrder=100,r.add(s),s}var va=32,ls=va*yn,k1=[[1e3,2800,5200,9300,20500],[1600,3700,6900,12400,23900],[2200,4800,9600,16400,26800]],qu=`
uniform sampler2D uElevation,uNormal,uGround,uGrain;
uniform float uQuality,uStorm;
vec2 mapUv(vec2 point) {return point/${(qt*yn).toFixed(1)}+.5;}
float elevationAt(vec2 uv) {
  return dot(texture2D(uElevation,uv).rg,vec2(4080.,15.9375))-400.;
}
`,Kf=Fl+`
float cloudShade(vec2 p) {
  vec2 uv=(p+uTime*vec2(-9.,4.))*vec2(.000048,.000062);
  float t=texture2D(uGrain,uv).x;
  return mix(.62-uStorm*.27,1.,smoothstep(.29,.57,t));
}
`;function G1(r,e){let t=new Di,i=[],n=[];for(let a=0;a<=r;a++)for(let o=0;o<=r;o++)if(i.push(o,0,a),a<r&&o<r){let l=a*(r+1)+o;n.push(l,l+r+1,l+1,l+1,l+r+1,l+r+2)}t.setAttribute("position",new _e(i,3)),t.setIndex(n);let s=new Mi(new Float32Array(e*2),2);return s.setUsage(_n),t.setAttribute("offset",s),t.instanceCount=0,t}function V1(r,e,t){let i={...e.u,uElevation:Xe(r.elevation),uNormal:Xe(r.normal),uGround:Xe(r.terrain),uGrove:Xe(r.grove),uCrag:Xe(r.crag),uGrid:Xe(t),uMorph:Xe(new ne)};return new Ye({uniforms:i,vertexShader:qu+`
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
      }`,fragmentShader:kn+qu+Kf+`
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
      }`})}var Bl=class{constructor(e,t,i){this.tiles=[];for(let n=0;n<ga;n+=va)for(let s=0;s<ga;s+=va){let[a,o]=t.field.range(s,n,va);if(o<0)continue;let l=s*yn-gr,c=n*yn-gr,h=new b(l+ls/2,(Math.max(0,a)+o)/2,c+ls/2),u=new Wt(h,Math.hypot(ls/2,ls/2,o-h.y)+10);this.tiles.push({x:l,z:c,center:h,sphere:u,low:Math.max(0,a),high:o})}this.levels=[];for(let n=0;n<5;n++){let s=G1(va>>n,this.tiles.length),a=V1(t,i,yn<<n),o=new qe(s,a);o.frustumCulled=!1,o.renderOrder=10+n,e.add(o),this.levels.push({mesh:o,geo:s,morph:a.uniforms.uMorph.value,offset:s.getAttribute("offset")})}this.counts=[0,0,0,0,0]}update(e,t,i){let n=k1[i],s=e.position,a=this.counts;a.fill(0);let o=0;for(let l of this.tiles){if(!t.intersectsSphere(l.sphere))continue;let c=Math.max(0,Math.abs(l.center.x-s.x)-ls*.5),h=Math.max(0,Math.abs(l.center.z-s.z)-ls*.5),u=Math.max(0,s.y-l.high,l.low-s.y),p=Math.sqrt(c*c+h*h+u*u),d=0;for(;d<5&&p>=n[d];)d++;d!==5&&this.levels[d].offset.setXY(a[d]++,l.x,l.z)}for(let l=0;l<5;l++){let{mesh:c,geo:h,morph:u,offset:p}=this.levels[l],d=a[l];h.instanceCount=d,c.visible=d>0,d&&(u.set(n[l]*.79,n[l]),p.clearUpdateRanges(),p.addUpdateRange(0,d*2),p.needsUpdate=!0,o+=d*(h.index.count/3))}this.triangles=o}};function Jf(r,e,t){let i=new Ye({uniforms:{...t.u,uElevation:Xe(e.elevation),uWave:Xe(e.wave)},vertexShader:`
      varying vec3 vWorld;
      void main() {
        vWorld=vec3(position.x,0.,-position.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
      }`,fragmentShader:kn+qu+Kf+`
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
      }`}),n=new qe(new ei(17e4,17e4),i);return n.renderOrder=20,n.frustumCulled=!1,r.add(n),n}var zl=class{constructor(e,t,i){this.light=i,this.list=[],this.active=[],this.sphere=new Wt;let n=kt(197856),s=(h,u,p,d,m,f)=>{this.list.push({x:h,y:u,z:p,w:d,h:d*(.41+n()*.13),atlas:m,alpha:f,seed:n(),dist:0,opacity:0})};for(let h=0;h<245;h++){let u=(n()-.5)*51e3,p=(n()-.5)*51e3,d=h<113,m=d?2350+n()*4280:800+n()*1520,f=d?2300+n()*1680:720+n()*710;Math.abs(u)<1650&&p>-4400&&p<8400||(s(u,f,p,m,d?h%3:1+h%3,d?.96:.79),d&&h%2===0&&s(u+m*.2,f-m*.12,p-m*.07,m*.68,3,.84))}let a=new ei(1,1),o=this.geo=new Di;o.setAttribute("position",a.attributes.position),o.setAttribute("uv",a.attributes.uv),o.setIndex(a.index),this.origin=new Mi(new Float32Array(this.list.length*4),4),this.params=new Mi(new Float32Array(this.list.length*4),4);for(let[h,u]of[["origin",this.origin],["params",this.params]])o.setAttribute(h,u.setUsage(_n));let l=new Ye({uniforms:{...i.u,uAtlas:Xe(t.cumulus)},depthWrite:!1,transparent:!0,vertexShader:`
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
        }`}),c=this.mesh=new qe(o,l);c.frustumCulled=!1,c.renderOrder=1,e.add(c)}update(e,t,i,n){let{active:s,list:a,sphere:o}=this,l=[12800,16300,18800][i],c=e.position,h=1250*Math.sin(n*.006);s.length=0;let u=this.light.theme.clouds,p=0;for(let d of a){let m=d.x+h;o.center.set(m,d.y,d.z),o.radius=d.w*.58;let f=o.center.distanceTo(c);if(f>l||(p=Math.max(p,ht(d.w*.29,0,f)),!t.intersectsSphere(o)))continue;let x=1-ht(l*.67,l,f),g=ht(.32,.89,f/d.w),v=d.alpha*x*g*u;v<.015||(d.dist=f,d.opacity=Math.min(1,v),s.push(d))}s.sort((d,m)=>m.dist-d.dist);for(let d=0;d<s.length;d++){let m=s[d];this.origin.setXYZW(d,m.x+h,m.y,m.z,m.w),this.params.setXYZW(d,m.h,m.atlas,m.opacity,Math.min(.67,m.dist*4e-5))}if(this.mesh.visible=s.length>0,this.geo.instanceCount=s.length,s.length)for(let d of[this.origin,this.params])d.clearUpdateRanges(),d.addUpdateRange(0,s.length*4),d.needsUpdate=!0;this.inside=p}};var Bi=(r,e)=>[r[0]+e[0],r[1]+e[1],r[2]+e[2]],cs=(r,e)=>[r[0]-e[0],r[1]-e[1],r[2]-e[2]],hs=(r,e)=>[r[0]*e,r[1]*e,r[2]*e],Yu=(r,e,t)=>Bi(r,hs(cs(e,r),t)),kl=(r,e)=>[r[1]*e[2]-r[2]*e[1],r[2]*e[0]-r[0]*e[2],r[0]*e[1]-r[1]*e[0]],Gl=r=>hs(r,1/(Math.hypot(...r)||1)),Zu=[0,1,0],ti=class{constructor(){ys(this,"position",[]);ys(this,"normal",[]);ys(this,"paint",[]);ys(this,"index",[])}vertex(e,t,i,n=0,s=1){let a=this.position.length/3;return this.position.push(...e),this.normal.push(...t),this.paint.push((i>>16&255)/255*s,(i>>8&255)/255*s,(i&255)/255*s,n),a}face(e,t,i=0,n=null){let[s,a,o]=e;n=n||Gl(kl(cs(a,s),cs(o,s)));let l=this.position.length/3;for(let c of e)this.vertex(c,n,t,i);for(let c=2;c<e.length;c++)this.index.push(l,l+c-1,l+c)}box(e,t,i,n,s,a,o,l=0,c=o){let h=n/2,u=s/2,p=a/2,d=[e-h,t-u,i-p],m=[e+h,t-u,i-p],f=[e+h,t-u,i+p],x=[e-h,t-u,i+p],g=[e-h,t+u,i-p],v=[e+h,t+u,i-p],_=[e+h,t+u,i+p],S=[e-h,t+u,i+p];this.face([d,g,v,m],o,l),this.face([m,v,_,f],o,l),this.face([f,_,S,x],o,l),this.face([x,S,g,d],o,l),this.face([d,m,f,x],o,l),this.face([g,S,_,v],c,l)}pipe(e,t,i,n,s,a=0,o=8,l=!0){let c=Gl(cs(t,e)),h=Gl(kl(c,Math.abs(c[1])>.95?[0,0,1]:Zu)),u=kl(c,h),p=[],d=[];for(let m=0;m<o;m++){let f=m*rt/o,x=Bi(hs(h,Math.cos(f)),hs(u,Math.sin(f)));p.push(Bi(e,hs(x,i))),d.push(Bi(t,hs(x,n)))}this.skin([p,d],s,a),l&&(i>0&&this.face(p.reverse(),s,a),n>0&&this.face(d,s,a))}skin(e,t,i=0,n=!0){let s=e[0].length,a=this.position.length/3;for(let o=0;o<e.length;o++){let l=e[o],c=e[o-1]||l,h=e[o+1]||l;for(let u=0;u<s;u++){let p=l[u-1]||(n?l[s-1]:l[0]),d=l[u+1]||(n?l[0]:l[s-1]),m=Gl(kl(cs(d,p),cs(h[u],c[u])));if(this.vertex(l[u],m,typeof t=="function"?t(o,u):t,i),o===0||!n&&u===s-1)continue;let f=a+(o-1)*s,x=f+u,g=f+(u+1)%s;this.index.push(x,g,x+s,g,g+s,x+s)}}}ellipsoid(e,t,i,n=0,s=12,a=6){let o=[];for(let l=0;l<=a;l++){let c=(l/a-.5)*(Math.PI-1e-4),h=[];for(let u=0;u<s;u++){let p=rt*u/s;h.push(Bi(e,[t[0]*Math.cos(p)*Math.cos(c),t[1]*Math.sin(p)*Math.cos(c),t[2]*Math.sin(c)]))}o.push(h)}this.skin(o,i,n)}build(){let e=new Ke;return e.setAttribute("position",new _e(this.position,3)),e.setAttribute("normal",new _e(this.normal,3)),e.setAttribute("paint",new _e(this.paint,4)),e.setIndex(this.index),e.computeBoundingSphere(),e}};var bi=kt(5160137),xa=[-781,1024],Ju=Wf.map(r=>{let e=[],t=[],i=Math.floor(r.w/116),n=Math.floor(r.h/122),s=kt(8751+Math.abs(r.x));for(let a=0;a<n;a++)for(let o=0;o<i;o++){let l=(o+.5)/i-.5,c=(a+.5)/n-.5,h=r.x+l*r.w,u=r.z+c*r.h,p=bi()+Math.max(0,.59-Math.hypot(l,c)),d=Math.hypot(l,c),m=d<.389||d<.453+s()*.135,f=m&&s()<.074+Math.max(0,d-.28)*.31;t.push({x:h,z:u,active:m,greenspace:f,dense:d<.341});let x=p>1.04?1:2;for(let g=0;g<x;g++){if(x===2&&bi()<.17)continue;let v=x===1?34+bi()*39:26+bi()*15,_=30+bi()*47,S=x===1?67+bi()*bi()*149:12+bi()*31,T=h+(x===1?0:(g-.5)*49)+bi()*6-3,y=u+bi()*13-6,E={x:T,z:y,w:v,d:_,h:S,style:Math.floor(bi()*6),aerial:bi()>.75};m&&!f&&e.push(E)}}return{...r,nx:i,nz:n,towers:e,lots:t}}),$u=Array.from({length:7},(r,e)=>({x:Oi.x-209,z:Oi.z-930+e*202,w:104,h:20,d:131})),Vl={x:Oi.x-179,z:Oi.z+521,w:39,h:79,d:39};function Ku(r,e,t){return Math.abs(r-t.x)<t.w/2+4&&Math.abs(e-t.z)<t.d/2+4}function Hl(r,e,t){if(Math.abs(e-Mn.z)<30&&r>=Mn.x1&&r<=Mn.x2){if(xa.some(i=>Math.abs(i-r)<18)&&Math.abs(e-Mn.z)>12)return 313;if(t>=Mn.alt-13)return Mn.alt+2}if(Math.abs(r-Oi.x)<300&&Math.abs(e-Oi.z)<1210){if(Ku(r,e,Vl))return Oi.alt+Vl.h;if($u.some(i=>Ku(r,e,i)))return Oi.alt+21}for(let i of Ju)if(!(Math.abs(r-i.x)>i.w/2+10||Math.abs(e-i.z)>i.h/2+10)){for(let n of i.towers)if(Ku(r,e,n))return i.alt+n.h}return 0}var ri=15131601,Wl=8820125,_a=10986648,nn=5264994,Gn=14106915;var Xl=4277839;var H1=1,W1=2,jl=3,X1=[7113631,13946048,11708579,8891581,13680810,5400441],j1=[8490639,12956842,10460548,10857903,12420715,6780024];function Sn(r,e,t,i,n,s,a,o=0){r.face([[e-n/2,t,i-s/2],[e-n/2,t,i+s/2],[e+n/2,t,i+s/2],[e+n/2,t,i-s/2]],a,o,Zu)}function $f(r,e){let t=new ti,i=r.alt,n=kt(3451+Math.abs(r.x));if(e){let s=r.w/r.nx,a=r.h/r.nz;for(let o=0;o<r.lots.length;o++){let{x:l,z:c,active:h,greenspace:u,dense:p}=r.lots[o];if(h){!u&&p&&Sn(t,l,i+.36,c,s-12,a-12,n()<.6?9473923:8750711);for(let d of[-1,1]){if(d===1||!o||o%r.nx===0||!r.lots[o-1].active){let m=l+s*.5*d;Sn(t,m,i+.74,c,13,a+12,Xl),Sn(t,m,i+.91,c,.93,a-27,12368519)}if(d===1||!r.lots[o-r.nx]?.active){let m=c+a*.5*d;Sn(t,l,i+1.07,m,s-12,13,Xl),Sn(t,l,i+1.24,m,s-24,.82,12828553)}}}if(u||!h){let d=4+Math.floor(n()*6);for(let m=0;m<d;m++){let f=l+(n()-.5)*s*.78,x=c+(n()-.5)*a*.78,g=5+n()*8,v=n()<.6?5143609:3171650,_=[f,i+g*1.92,x],S=[[f-g,i,x],[f,i,x+g],[f+g,i,x],[f,i,x-g]];for(let T=0;T<4;T++)t.face([S[T],S[(T+1)%4],_],v)}}}}for(let{x:s,z:a,w:o,h:l,d:c,style:h,aerial:u}of r.towers){if(!e&&l<51)continue;let p=X1[h];e&&(Sn(t,s,i+.51,a,o+13,c+12,8750982),Sn(t,s-4,i+.66,a+4,o+9,c+9,4540737)),t.box(s,i+l/2-4,a,o,l+8,c,p,e?H1:0,j1[h]),e&&(l>76&&t.box(s,i+l-3,a,o+.66,6,c+.66,ri),(l>42||h%2===0)&&t.box(s+2,i+l+2,a-4,o*.41,5,c*.44,h%2?Wl:ri),l>56&&(t.box(s,i+7,a,o+4,12,c+4,4936544,0,_a),h%3===1&&t.box(s+o*.29,i+l+2,a+c*.31,8,7,8,nn)),u&&l>84&&(t.pipe([s,i+l,a],[s,i+l+28,a],1.68,.62,nn,0,5),t.box(s,i+l+28,a,1.95,1.95,1.95,Gn,jl)))}return t.build()}function Qf(r){let e=new ti,{x:t,z:i,alt:n,length:s}=Oi,a=(l,c,h,u,p,d=.73,m=0)=>Sn(e,t+l,n+d,i+c,h,u,p,m);a(0,0,78,s,Xl),a(-129,0,27,s-180,nn),a(-186,-282,171,1530,_a);for(let l of[-1,1])if(a(l*35,0,1.64,s-26,ri,1.33),a(-65,l*1070,121,26,nn,.66),r){a(-65,l*403,122,31,nn,.67);for(let c=0;c<12;c++)a((c-5.5)*5,l*1134,3.54,48,ri,1.32);for(let c of[-1,1]){a(c*17,l*884,8,47,ri,1.33);for(let h=0;h<4;h++)a(c*17,l*(599-h*43),6,22,ri,1.33)}for(let c=0;c<35;c++)a(l*40,(c-17)*67,2.43,3.11,16773046,1.58,W1)}for(let l=0;l<=30;l++)a(0,(l-15)*65,2.7,29,ri,1.29);for(let l of $u)if(e.box(l.x,n+9,l.z,l.w,24,l.d,9870490,0,ri),r){for(let c of[-1,1])e.box(l.x+52,n+9.1,l.z+c*29,1,16,52,nn);e.box(l.x,n+22,l.z,15,3.5,l.d,Wl)}let o=Vl;if(e.box(o.x,n+26,o.z,21,62,21,ri),e.box(o.x,n+56,o.z,35,6,35,nn),e.box(o.x,n+66,o.z,32,14,32,2179931),e.box(o.x,n+75,o.z,39,4,39,ri),e.pipe([o.x,n+74,o.z],[o.x,n+101,o.z],1.6,.93,nn,0,5),e.box(o.x,n+101,o.z,3,4,3,Gn,jl),r){e.ellipsoid([t-206,n+31,i+795],[16,16,16],15067114,0,12,8),e.box(t-206,n+11,i+795,19,25,19,Wl);for(let l=0;l<7;l++)e.box(t-188,n+8,i+902+l*35,72,16,25,l%3===0?Wl:_a),e.box(t-187,n+17,i+902+l*35,72,3,26,nn);for(let l=0;l<4;l++)e.pipe([t-271,n+29*l,i+1054],[t-271,n+29*(l+1),i+1054],5-l*.81,4.19-l*.81,l%2===0?Gn:ri,0,6);e.box(t-271,n+117,i+1054,4,5,4,Gn,jl)}return e.build()}function em(r){let e=new ti,{x1:t,x2:i,z:n,alt:s}=Mn,a=i-t,o=(t+i)/2;e.box(o,s-4,n,a,8,48,Gn,0,Xl),Sn(e,o,s+1,n,a,2.9,ri);for(let l of xa){for(let c of[-1,1])e.box(l,148,n+21*c,26,330,15,Gn),e.box(l,9,n+21*c,49,23,37,_a),e.box(l,314,n+21*c,5,4,5,16737857,jl);for(let c of[45,188,281])e.box(l,c,n,23,17,49,Gn)}for(let l of[-21,21]){e.box(o,s+1,n+l,a,3,3,15326931);for(let c=0;c<3;c++){let h=[t,...xa][c],u=[...xa,i][c],p=r?36:11,d=null;for(let m=0;m<=p;m++){let f=m/p,x=c===0?f*f:c===2?(1-f)*(1-f):Math.pow(2*f-1,2),g=c===1?111+192*x:62+241*x,v=[lt(h,u,f),g,n+l];d&&e.pipe(d,v,r?2.56:4.2,r?2.56:4.2,15102284,0,4,!1),r&&g>63&&e.box(v[0],(g+s)/2,v[2],1.57,g-s,1.57,9134926),d=v}}}for(let l of[t+286,i-267])e.box(l,25,n,31,65,32,_a);return e.build()}function q1(r,e,t=1){let i=new ti,n=(o,l,c)=>[r+o*t,l*t,e+c*t],s=[n(-13,12,98),n(13,12,98),n(16,12,-58),n(0,12,-106),n(-16,12,-58)],a=[n(-10,-2,96),n(10,-2,96),n(12,-2,-55),n(0,-2,-93),n(-12,-2,-55)];for(let o=0;o<5;o++)i.face([s[o],s[(o+1)%5],a[(o+1)%5],a[o]],3157556);i.face(s,7034950);for(let o=0;o<6;o++)for(let l=0;l<4;l++)i.box(...n((l-1.5)*6.5,18,-55+o*20),6*t,12*t,18*t,[9979698,12162407,5864327,14077103][(o*3+l)%4]);i.box(...n(0,21,70),21*t,18*t,21*t,ri),i.box(...n(0,31,70),29*t,4*t,16*t,nn),i.box(...n(0,34,70),31*t,1.5*t,17*t,ri),i.box(...n(0,34,87),9*t,12*t,8*t,Gn);for(let o of[-1,1])i.face([n(0,.68,-101),n(19*o,.75,-56),n(30*o,.71,126),n(14*o,.82,55)],13032419);return i.build()}var Y1=`
attribute vec4 paint;
varying vec3 vWorld,vN;
varying vec4 vPaint;
void main() {
  vPaint=paint;
  vN=normal;
  vWorld=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
}`,Z1=kn+Fl+`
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
}`,ql=class{constructor(e,t){let i=new Ye({uniforms:t.u,vertexShader:Y1,fragmentShader:Z1,side:dt});this.sets=[];let n=(s,a,o,l)=>{let c=new qe(s,i);c.renderOrder=2,e.add(c),this.sets.push({base:s,fine:a,range:o,far:l,mesh:c})};for(let s of Ju)n($f(s,!1),$f(s,!0),5550,14600);n(Qf(!1),Qf(!0),5100,13200),n(em(!1),em(!0),5300,17e3);for(let[s,a,o]of[[-685,1990,.96],[445,3850,1.09],[95,753,.69],[-9484,3203,.78]])n(q1(s,a,o),null,0,8600)}update(e,t){let i=[.66,1,1.31][t];for(let n of this.sets){let{mesh:s,base:a,fine:o,range:l,far:c}=n,h=a.boundingSphere.center.distanceTo(e.position);s.visible=h<c,s.geometry=o&&h<l*i?o:a}}};var Yl=class{constructor(e,t,{msaa:i=!0}={}){this.canvas=e,this.assets=t;let n=this.renderer=new Rl({canvas:e,antialias:i,alpha:!1,powerPreference:"high-performance",stencil:!1});n.setClearColor(8895963),n.info.autoReset=!1;let s=this.scene=new tr,a=this.camera=new Ut(58,16/9,1.25,108e3);this.frustum=new Li,this.vp=new Le,this.light=new Ol(s,t),Zf(s,this.light,a),this.land=new Bl(s,t,this.light),Jf(s,t,this.light),this.clouds=new zl(s,t,this.light),this.ports=new ql(s,this.light),this.resize(innerWidth,innerHeight,900),this.quality=1}resize(e,t,i){let n=Math.min(devicePixelRatio,i/Math.max(1,t),i*2.12/Math.max(1,e)),s=Math.max(4,Math.round(e*n/2)*2),a=Math.max(4,Math.round(t*n/2)*2);(s!==this.canvas.width||a!==this.canvas.height)&&this.renderer.setSize(s,a,!1),this.camera.aspect=e/Math.max(1,t),this.camera.updateProjectionMatrix()}frame(e,t=0){let{camera:i,scene:n,light:s,quality:a,frustum:o,renderer:l}=this;s.set(t),s.update(e,a),i.updateMatrixWorld(!0),this.vp.multiplyMatrices(i.projectionMatrix,i.matrixWorldInverse),o.setFromProjectionMatrix(this.vp),this.land.update(i,o,a),this.clouds.update(i,o,a,e),this.ports.update(i,a),l.info.reset(),l.render(n,i)}stats(){let{render:e,memory:t}=this.renderer.info;return{resolution:[this.canvas.width,this.canvas.height],calls:e.calls,triangles:e.triangles,land:this.land.triangles,tiles:[...this.land.counts],clouds:this.clouds.active.length,geometry:t.geometries,textures:t.textures}}};var nm=13752799,K1=1125970,J1=16730147,rm=[{name:"\u84BC\u7FFC",code:"AZURE",body:nm,stripe:J1,spine:K1,trim:6522275,glass:11891769},{name:"\u591C\u9DF9",code:"NIGHT",body:3753299,stripe:5039615,spine:1055017,trim:6451587,glass:5870765},{name:"\u98DB\u71D5",code:"BLAZE",body:13447204,stripe:16766328,spine:5379882,trim:16153152,glass:10902061}],sm={body:6318706,stripe:16729408,spine:4204083,trim:2434612,glass:11887169},am={body:2237227,stripe:16761691,spine:9903647,trim:12030049,glass:11691048},tm=1450033,Zl=528155,Qu=7502212,rn=3752788,Yt=1,$1=2,ed=3,ya=4,_t=5,Q1=6,im=(r,e)=>Math.sign(r)*Math.pow(Math.abs(r),e),vr=(r,e,t,i,n,s,a=1)=>Array.from({length:r},(o,l)=>{let c=rt*l/r;return[e+n*im(Math.cos(c),a),i+s*im(Math.sin(c),a),t]});function om(r,e=0,t=!1){let i=e===0,n=e<=1,s=e<=2,a=new ti,o=new ti,{body:l,stripe:c,spine:h,trim:u}=r,p=[28,14,8,4][e],d=(v,_,S,T=0,y=p)=>{let E=_.map(([D,L,I,B,O])=>vr(y,v,D,L,I,B,O));return a.skin(E,S,T),E},m=(v,_,S,T,y=_t)=>a.pipe(v,_,S,S,T,y,5,!1);if(!s){let v=[0,.15,-10],_=[0,.1,8],S=[0,1.2,-3],T=[0,-1,1];for(let y of[-1,1]){let E=[2*y,.2,-1],D=[1.94*y,0,7];a.face([v,E,S],l,_t),a.face([v,E,T],l,_t),a.face([E,S,_,D],h,_t),a.face([E,T,_,D],l,_t),a.face([E,[7.05*y,0,2.1],[7.05*y,0,3.33],[y*1.8,0,3.9]],l,_t),a.face([[1.7*y,0,4.2],[2.9*y,3.3,6.73],[3*y,3.3,8],[2*y,0,7.8]],h,_t),a.face([[y*1.53,0,4.1],[4.83*y,-.1,7.32],[4.55*y,0,8.47],[y,0,7.58]],l,_t),a.face([[y*.46,-.6,8],[y*1.7,-.5,8],[y*1.1,.5,8]],16750168,ya)}return{hull:a.build()}}let f=[[-10.3,.03,.023,.023],[-9.64,.06,.251,.23],[-8.55,.04,.53,.48],[-7.35,0,.705,.675],[-6.05,-.01,.81,.79],[-4.7,-.01,1.04,.87,.78],[-3.45,-.03,.95,.93,.8],[-2,.01,1.61,.94,.67],[-.15,.06,1.98,.89,.66],[2.4,.051,1.97,.777,.66],[4.1,.08,1.83,.66,.68],[5.35,.04,1.53,.56,.7],[6.48,.07,1.04,.412,.8],[7.5,.05,.38,.25],[8.35,0,.16,.128],[8.7,0,.01,.01]],x=n?f:f.filter((v,_)=>[0,3,5,8,10,12,15].includes(_));d(0,x,(v,_)=>{let S=x[v][0],T=Math.sin(rt*_/p);return S<-7.36?9873074:S<-7.3?10990528:T>(S>0?.63:.36)&&S<7.6?h:l}),n&&(d(0,[[-7.45,0,.704,.671],[-7.408,0,.709,.675]],rn,_t),d(0,[[-10.86,.03,.009,.009],[-10.2,.03,.041,.041]],Qu,Yt,8),d(0,[[-4,.59,.72,.4],[-2.14,.63,.879,.58],[.63,.6,.885,.53],[2.95,.55,.715,.37],[5.65,.41,.37,.26],[7.23,.247,.16,.1]],h));let g=[[-7.11,.64,.064,.085],[-6.61,.668,.414,.344],[-5.91,.715,.61,.649],[-5.18,.743,.715,.893],[-4.44,.761,.762,.982],[-3.63,.763,.772,.968],[-2.92,.759,.735,.79],[-2.12,.719,.635,.485],[-1.72,.67,.54,.29]];if(n){d(0,[[-7.41,.57,.07,.095],[-6.73,.59,.495,.257],[-5.61,.646,.78,.359],[-4.32,.65,.855,.39],[-2.58,.72,.862,.427],[-1.19,.7,.84,.418]],h);let v=g.map(([_,S,T,y])=>vr(p,0,_,S,T,y));o.skin(v,r.glass,$1);for(let[_,S,T,y]of[g[2],g[6]])d(0,[[_-.057,S,T+.018,y+.014],[_+.052,S,T+.027,y+.036]],tm,Yt);if(i){a.box(0,1.02,-3.87,.68,.78,.43,Zl,_t),a.box(0,1.339,-3.91,.48,.34,.38,rn,_t),a.ellipsoid([0,1.095,-4.44],[.366,.311,.29],5592640,_t),a.ellipsoid([0,1.403,-4.54],[.24,.251,.23],14144188,_t),a.ellipsoid([0,1.412,-4.66],[.231,.151,.179],1187893,Yt),a.ellipsoid([0,1.276,-4.72],[.123,.108,.12],4538684,_t),a.ellipsoid([0,1.02,-5.64],[.49,.17,.39],Zl,_t);for(let _ of[-1,1])m([.29*_,1.07,-4.53],[.178*_,1.02,-4.96],.087,5328696),m([.18*_,1.217,-4.31],[.15*_,1.01,-4.75],.035,9930079)}}else d(0,[g[0],g[3],g[5],g[8]],r.glass,Yt);for(let v of[-1,1]){let _=v*1.065;if(n){let E=[vr(p,1.64*v,-3.38,-.489,.689,.636,.38),vr(p,1.485*v,-2.76,-.433,.818,.743,.39),...[[-.89,-.25,1.07,.81,.54],[1.87,-.17,1.071,.9,.74],[4.4,-.103,1.029,.936,.89],[5.51,-.088,.96,.928],[6.12,-.078,.877,.839]].map(([z,W,X,$,he])=>vr(p,_,z,W,X,$,he))];for(let z of E[0])z[2]-=.38*(z[1]+.489),z[0]+=.28*v*(z[1]+.489);a.skin(E,l);let D=E[0],L=D.map(z=>Yu([1.64*v,-.489,-3.82],z,.876));a.skin([D,L],u,Yt);let I=L.map(z=>Bi(Yu([1.64*v,-.47,-3.5],z,.88),[0,0,.54]));a.skin([L,I],3424337,_t),a.face(I,Zl,_t);let O=d(_,[[5.82,-.08,.927,.89],[5.923,-.08,.943,.92],[6.17,-.08,.884,.866],[6.69,-.08,.888,.867],[6.82,-.08,.855,.859],[7.05,-.08,.845,.839],[7.92,-.08,.759,.748],[8.009,-.08,.741,.739]],(z,W)=>z===0||z===1||z===4||z===7?rn:W%2?10195333:7695719,Yt),j=vr(p,_,8.007,-.08,.683,.683),H=vr(p,_,7.55,-.08,.563,.563);if(a.skin([O.at(-1),j,H],5325114,Yt),a.face(H,16747571,ya),i){for(let z=0;z<p;z+=2){let W=rt*z/p,X=rt*(z+1.78)/p,$=(he,we,ge)=>[_+Math.cos(he)*ge,-.08+Math.sin(he)*ge,we];a.face([$(W,6.86,.869),$(X,6.86,.869),$(X,7.98,.766),$(W,7.98,.766)],z%4?9338993:10523784,Yt),m($(W,6.81,.873),$(W+.03,7.944,.777),.016,rn,Yt),m($(W,7.57,.565),$(W,7.63,.201),.025,16764784,ya)}d(_,[[7.57,-.08,.23,.23],[7.87,-.08,.03,.03]],16775642,ya,12)}}else{let E=d(_,[[-3.31,-.3,.885,.66,.4],[2.41,-.13,1,.96],[6.21,-.08,.86,.85],[7.98,-.08,.76,.76]],l);a.face(E[0],Zl,_t),a.face(E.at(-1),16755265,ya)}let S=(E,D,L=0)=>{let I=E.map(([B,O,j,H,z])=>{let W=(X,$)=>[B*v,O+$*z,lt(j,H,X)];return n?[W(0,0),W(.09,.61),W(.37,1),W(.77,.58),W(1,0),W(.8,-.42),W(.33,-.61),W(.05,-.32)]:[W(0,0),W(.38,1),W(1,0),W(.44,-.8)]});a.skin(I,D,L),a.face(I.at(-1),D,L)};if(S([[.74,.09,-6.04,3.7,.44],[1.48,.125,-4.35,3.96,.433],[2.014,.117,-2.8,3.91,.26],[2.65,.09,-1.14,3.86,.178],[6.97,-.112,t?1.96:2.42,3.36,.077]],l),S([[1.42,-.09,3.36,7.83,.186],[2.1,-.05,4.02,8.26,.127],[4.816,-.219,7.08,8.425,.047]],l),n){for(let[E,D,L]of[[2.44,6.96,c]]){let I=(B,O,j=0)=>{let H=(B-2.65)/4.32,z=lt(-1.14,t?1.96:2.42,H),W=lt(3.86,3.36,H),X=lt(.09,-.112,H)+lt(.178,.077,H)*(1-Math.abs(.37-O)*1.05);return[v*B,X+.021+j,lt(z,W,O)]};a.face([I(E,.29),I(E,.37),I(D,.37),I(D,.29)],L,_t,[0,1,0]),a.face([I(E,.37),I(E,.46),I(D,.46),I(D,.37)],L,_t,[0,1,0]);for(let B of[.094,.77])m(I(2.64,B,-.013),I(6.97,B,-.013),.013,rn);m(I(4.87,.78),I(4.87,.995,-.043),.012,rn),m(I(2.82,.08),I(2.82,.93),.009,rn)}if(a.pipe([v*6.99,-.097,2.02],[v*6.99,-.097,3.7],.113,.081,u,Yt,9),a.pipe([v*6.99,-.097,1.734],[v*6.99,-.097,2.02],.014,.112,Qu,Yt,9),a.ellipsoid([v*7.047,-.075,2.22],[.063,.058,.167],v>0?4063186:16722210,ed,8,4),a.face([[1.43*v,-.62,4.21],[1.78*v,-1.57,5.78],[1.73*v,-1.51,6.16],[1.41*v,-.53,6.08]],u),d(1.75*v,[[2.59,.35,.052,.065],[3.5,.387,.263,.285],[5.11,.36,.282,.339],[6.64,.25,.232,.315],[7.92,.12,.055,.075]],u,Yt,10),i){for(let E=0;E<6;E++){let D=-2.8+E*.109;m([1.538*v,.381,D],[1.83*v,.287,D+.135],.025,tm)}for(let E of[2.96,4.83,6.14])a.pipe([v*E,-.025,3.16],[v*E,-.042,3.95-(E-2.96)*.114],.075,.035,u,Yt,7);for(let E of[3.16,4.57,5.86]){let D=(E-3)*.36+.46;a.box(E*v,-.195,D+1,.143,.367,1.3,u,Yt);let L=E>5?2.63:3.69,I=E>5?-.354:-.402,B=j=>[E*v,I,D+j],O=t?_t:10+(E>5?8:E>4?6:4)-(v<0?1:0);a.pipe(B(-1.12),B(-.58),.017,.119,rn,O,8),a.pipe(B(-.58),B(L-1.12),.118,.118,nm,O,8),a.pipe(B(-.33),B(-.232),.122,.122,16759861,O,8);for(let j of[-1,1])a.face([B(L-1.85),Bi(B(L-1.37),[.266*j,-.216,0]),Bi(B(L-1.05),[.266*j,-.216,0]),B(L-1.18)],Qu,O)}}}let T=n?[0,.14,.6,.72,.85,.965,1]:[0,.72,.92,1],y=(E,D,L=0)=>{let I=lt(2.51,6.444,E),B=lt(7.55,7.91,E);return[(1.7+E*(t?1.52:1.08)+L*lt(.133,.054,E))*v,.324+E*(t?2.95:3.35),lt(I,B,D)]};for(let E=1;E<T.length;E++){let D=T[E-1],L=T[E],I=L>=.85&&L<1?c:h;for(let B of[-1,1]){let O=(j,H)=>y(j,H,B);a.face([O(D,0),O(D,1),O(L,1),O(L,0)],I,Q1)}for(let B of[0,1])a.face([y(D,B,-1),y(D,B,1),y(L,B,1),y(L,B,-1)],u,Yt)}a.face([y(1,0,-1),y(1,0,1),y(1,1,1),y(1,1,-1)],u,Yt),n&&(m(y(.08,.74,1.03),y(.93,.74,1.03),.018,rn),m(y(.09,.74,1.04),y(.09,1,1.04),.015,rn),m(y(1,-.035),y(1,1.082),.052,h),a.ellipsoid(y(1,1.061),[.056,.058,.101],14807039,ed,8,4))}return i&&(a.face([[0,1.03,.44],[0,1.523,1.25],[0,1.493,1.53],[0,1,1.68]],h),a.ellipsoid([0,1.043,1.797],[.1,.073,.12],16732729,ed,8,4)),{hull:a.build(),glass:n?o.build():null}}function lm(r,e,t){let i=document.createElement("canvas");i.width=r,i.height=e,t(i.getContext("2d"));let n=new sr(i);return n.flipY=!1,n.anisotropy=4,n}var td=(r,e,t,i,n)=>{r.save(),r.translate(e,t),r.scale(i/120,i/120),r.fillStyle=n;for(let s of[-1,1])r.save(),r.scale(s,1),r.beginPath(),r.moveTo(0,-46),r.lineTo(59,20),r.lineTo(20,4),r.lineTo(0,40),r.lineTo(0,12),r.lineTo(14,-7),r.lineTo(0,-26),r.closePath(),r.fill(),r.restore();r.restore()};function id(r=!1){let e=kt(201613),t=lm(1536,2048,n=>{n.scale(96,96),n.translate(8,11),n.lineCap="round";let s=(o,l,c)=>{n.beginPath();for(let[h,u]of o)n.lineTo(h,u);n.lineWidth=c,n.strokeStyle=l,n.stroke()};function a(o,l=.016){s(o,"#0a152b88",l),s(o.map(([c,h])=>[c+.012,h+.016]),"#e6edff42",.008),n.setLineDash([.009,.053]),s(o.map(([c,h])=>[c-.028,h-.027]),"#0a0d15a0",.011),n.setLineDash([])}for(let o of[-1,1]){n.save(),n.scale(o,1);for(let l=0;l<15;l++){let c=-7.18+l*.915+e()*.35,h=.4+e()*.24;a([[0,c],[h,c],[h+.105,c+.108],[1.62,c+.108],[1.97,c-.013]]),n.fillStyle=l%2?"#17273915":"#ffffff0c",n.fillRect(0,c,h,.62)}a([[.55,-7.5],[.55,-6.41],[.88,-5.85],[.88,-1.4],[.72,-1.02],[.72,1.68],[.51,1.95],[.51,5.28]]),a([[1.04,-4.32],[1.33,-2.45],[1.33,1.52],[1.24,1.65],[1.24,5.88]]),a([[1.73,-3],[1.76,2.43],[1.59,2.68],[1.55,4.28]]);for(let l=0;l<8;l++)for(let c of[.23,.98,1.51]){let h=l*.98-1.87+e()*.22;n.strokeStyle="#19222e80",n.lineWidth=.013,n.beginPath(),n.roundRect(c-.107,h,.23,.31,.025),n.stroke(),n.fillStyle="#e5ecff32",n.fill(),n.fillStyle="#171b2580",n.fillRect(c-.067,h+.083,.103,.016)}for(let l=0;l<8;l++)s([[1.38,-2.12+l*.076],[1.81,-1.97+l*.076]],"#0e1827c9",.046),s([[.12,3.33+l*.107],[.306,3.44+l*.107]],"#081629c9",.062);for(let[l,c]of[[.72,-5.36],[1.57,-2.65],[1.11,.81],[.26,2.93]])s([[l-.06,c],[l+.06,c],[l,c+.103],[l-.06,c]],"#ef9b3d",.026);a([[2.12,-2.16],[2.6,-.74],[6.87,2.54]]),a([[2.17,2.95],[4.23,3.133],[6.98,3.13]],.028),a([[2.1,.37],[6.91,2.93]]);for(let l of[2.43,3.48,4.41,5.32,6.28]){let c=(l-2.65)*.829-1.08;a([[l,c],[l,c+.42],[l-.098,c+.57],[l-.098,3.08],[l,3.31],[l,3.95]]),n.fillStyle="#060c151a",n.fillRect(l-.08,c+.62,.22,.11)}a([[1.92,4.31],[4.81,7.42]]),a([[1.93,7.34],[4.91,7.89]],.021),a([[3.77,6.26],[3.57,7.08],[3.55,8.57]]),s([[3.99,6.03],[3.78,8.47]],r?"#fc453a":"#f54a23",.197),s([[4.21,6.21],[4.01,8.47]],"#12294c",.102),s([[2.18,3.65],[3.96,3.56]],"#fffcd188",.058),n.fillStyle="#141f3499",n.font="bold .105px Arial",n.fillText("NO STEP",3.021,3.402),n.fillText("NO STEP",5.36,3.34),n.restore()}n.save(),n.textAlign="center",n.font="900 1.12px Bahnschrift, Arial",n.lineWidth=.042,n.strokeStyle="#f4faffee",n.fillStyle="#091f3ffb",n.strokeText(r?"31":"63",3.74,2.937,1.48),n.fillText(r?"31":"63",3.74,2.937,1.48),r?td(n,-3.66,2.5,1.05,"#0c2550bf"):(n.font="italic 900 .826px Arial",n.strokeText("Astra",-3.83,2.883,2.17),n.fillText("Astra",-3.83,2.883,2.17),n.fillStyle="#fff8eb",n.font="italic bold .594px Arial",n.fillText("Astra",0,-.026,1.34),s([[-.56,.084],[.48,.084]],"#ff7a33",.054)),n.restore(),td(n,0,2.18,.62,"#eff5ffbf");for(let o=0;o<9300;o++)n.fillStyle=e()<.46?"#ffffff18":"#14182015",n.fillRect(e()*15-7.5,e()*18-9,.011+e()*.026,.009+e()*.061)}),i=lm(1024,1024,n=>{n.fillStyle="#f3faff",n.font="900 405px Bahnschrift, Arial",n.fillText(r?"31":"63",88,373,533),n.font=r?"bold 115px Arial":"italic 900 196px Arial",n.fillText(r?"KESTREL":"Astra",99,578,613),td(n,737,276,266,"#f3faff"),n.fillStyle=r?"#f8986a":"#ff782c",n.fillRect(92,397,793,20),r||(n.fillStyle="#ffffff",n.font="italic 900 298px Arial",n.fillText("Astra",22,948,660),n.fillRect(38,971,602,14),n.font="bold 316px Bahnschrift, Arial",n.fillText("63",710,966,293))});return{panel:t,fin:i}}var cm=`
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
}`,hm=kn+`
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
}`;function ev(){let r=new Ke,e=[],t=[],i=[],n=12;for(let s of[-1.065,1.065])for(let a=0;a<=6;a++){let o=a/6;for(let l=0;l<=n;l++){let c=rt*l/n,h=.65*(1-Math.pow(o,1.48))*(1+.11*Math.sin(o*15)),u=e.length/3;e.push(s+h*Math.cos(c),-.08+h*Math.sin(c),7.83+o),t.push(l/n,o),a<6&&l<n&&i.push(u,u+1,u+n+1,u+1,u+n+2,u+n+1)}}return r.setAttribute("position",new _e(e,3)),r.setAttribute("uv",new _e(t,2)),r.setIndex(i),r}function tv(r,e){let t=new Ye({uniforms:{uTime:r.u.uTime,uThrust:Xe(.2)},side:dt,forceSinglePass:!0,transparent:!0,blending:la,depthWrite:!1,vertexShader:`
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
      }`}),i=new qe(e,t);return i.renderOrder=4,i}var Kl=class{constructor(e){this.light=e,this.geometries=new Map,this.layers=[id(),id(!0)],this.hulls=[],this.bubbles=[],this.flameGeo=ev();for(let{panel:t,fin:i}of this.layers){let n={...e.u,uPanel:Xe(t),uFin:Xe(i),uAmmo:Xe(8)};this.hulls.push([1,0].map(s=>new Ye({uniforms:{...n,uDetail:Xe(s)},side:dt,vertexShader:cm,fragmentShader:hm}))),this.bubbles.push(new Ye({uniforms:n,defines:{CABIN:1},transparent:!0,side:Bn,depthWrite:!1,vertexShader:cm,fragmentShader:hm}))}}geometry(e,t){let i=e*10+t;if(!this.geometries.has(i)){let n=e<3?rm[e]:e===4?am:sm;this.geometries.set(i,om(n,t,e>=3))}return this.geometries.get(i)}};function iv(r){return r>135?0:r>39?1:r>10?2:3}var Ma=class{constructor(e,t,i=0){this.library=t,this.root=new pn,this.hull=new qe(new Ke,t.hulls[0][0]),this.glass=new qe(new Ke,t.bubbles[0]),this.flames=tv(t.light,t.flameGeo),this.hull.renderOrder=-1,this.glass.renderOrder=3,this.root.add(this.hull,this.glass,this.flames),this.root.visible=!1,e.add(this.root),this.type=i,this.level=-1,this.loaded=-1}setDetail(e){if(this.loaded===this.type&&e===this.level)return;let t=+(this.type>=3),i=this.library.geometry(this.type,e);this.level=e,this.loaded=this.type,this.hull.geometry=i.hull,this.hull.material=this.library.hulls[t][e<2?0:1],i.glass&&(this.glass.geometry=i.glass,this.glass.material=this.library.bubbles[t]),this.glass.visible=!!i.glass,this.flames.visible=e<2}show({pos:e,q:t,speed:i=180,throttle:n=0,ammo:s=8},a,o,l=this.type,c=1){this.type=l;let h=a.position.distanceTo(e),u=o*a.projectionMatrix.elements[5]*8*c/Math.max(1,h);this.setDetail(iv(u)),l<3&&(this.hull.material.uniforms.uAmmo.value=s),this.root.visible=h<2e4,this.root.scale.setScalar(c),this.root.position.copy(e),this.root.quaternion.copy(t),this.flames.material.uniforms.uThrust.value=xe(.14+ht(100,360,i)*.51+n*.53,0,1)}hide(){this.root.visible=!1}};var nv={transparent:!0,depthWrite:!1,side:dt,forceSinglePass:!0,blending:rl,blendSrc:sl,blendDst:al},Jl=class{constructor(e,t,i,n,s,a,o,l){this.limit=t,this.data=new Float32Array(t*i),this.buf=new sa(this.data,i,1).setUsage(_n);let c=new ei(1,1),h=new Di;h.setIndex(c.index),h.setAttribute("position",c.attributes.position),h.setAttribute("uv",c.attributes.uv);let u=0;for(let[m,f]of n)h.setAttribute(m,new zs(this.buf,f,u)),u+=f;let p=new Ye({...nv,uniforms:s,vertexShader:a,fragmentShader:o}),d=this.mesh=new qe(h,p);d.frustumCulled=!1,d.visible=!1,d.renderOrder=l,this.count=0,e.add(d)}begin(){this.count=0}submit(){this.mesh.visible=this.count!==0,this.count&&(this.mesh.geometry.instanceCount=this.count,this.buf.clearUpdateRanges(),this.buf.addUpdateRange(0,this.count*this.buf.stride),this.buf.needsUpdate=!0)}},xr=0,Sa=1,um=2,dm=3,ec=4,$l=class extends Jl{constructor(e,t,i=720){super(e,i,11,[["origin",4],["params",3],["tint",4]],{uNoise:Xe(t.grain)},`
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
      }`,6)}put(e,t,i,n,s=xr,a=0,o=t){if(this.count>=this.limit||n<.002)return;let l=this.count++*11,c=this.data;c[l++]=e.x,c[l++]=e.y,c[l++]=e.z,c[l++]=t,c[l++]=s,c[l++]=a,c[l++]=o,c[l++]=(i>>16)/255,c[l++]=(i>>8&255)/255,c[l++]=(i&255)/255,c[l]=n}},Ql=class extends Jl{constructor(e,t=1550){super(e,t,13,[["aFrom",4],["aTo",4],["tint",4],["opaque",1]],{uPixel:Xe(.001)},`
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
      }`,5)}put(e,t,i,n,s=1,a=0,o=i){if(this.count>=this.limit||s<.003)return;let l=this.count++*13,c=this.data;c[l++]=e.x,c[l++]=e.y,c[l++]=e.z,c[l++]=i,c[l++]=t.x,c[l++]=t.y,c[l++]=t.z,c[l++]=o,c[l++]=(n>>16)/255,c[l++]=(n>>8&255)/255,c[l++]=(n&255)/255,c[l++]=s,c[l]=a}};function rv(r){let e=new ei(1,1,60,9),t=e.attributes.position,i=e.attributes.uv;for(let a=0;a<t.count;a++){let o=i.getX(a)*rt,l=i.getY(a),c=1.11+12.25*l;t.setXYZ(a,Math.sin(o)*c,Math.cos(o)*c*.88,-4.27+l*(9.61+1.07*l))}let n=new Ye({transparent:!0,side:dt,forceSinglePass:!0,depthWrite:!1,uniforms:{...r.u,uPhase:Xe(0)},vertexShader:`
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
      }`}),s=new qe(e,n);return s.frustumCulled=!1,s.renderOrder=4,s.visible=!1,s}function sv(r){let e=new ei(1,1),t=new Di;t.setIndex(e.index),t.setAttribute("position",e.attributes.position),t.setAttribute("uv",e.attributes.uv);let i=kt(854601),n=Float32Array.from({length:360*4},()=>i());t.setAttribute("seed",new Mi(n,4));let s=new Ye({transparent:!0,depthWrite:!1,side:dt,forceSinglePass:!0,uniforms:{...r.u,uWind:Xe(new b),uAmount:Xe(1),uScale:Xe(1)},vertexShader:`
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
      }`}),a=new qe(t,s);return a.frustumCulled=!1,a.renderOrder=7,a.visible=!1,a}var tc=class{constructor(e){this.view=e,this.cone=rv(e.light),this.rain=sv(e.light),e.scene.add(this.cone,this.rain)}update(e,t,i){let{rain:n,cone:s,view:a}=this,o=e.player,l=i-e.sonicAt,c=t.position.distanceToSquared(o.pos);if(s.visible=o.alive&&l>=0&&l<.89&&c>10.5*10.5&&c<1300*1300,s.visible&&(s.material.uniforms.uPhase.value=l/.89,s.position.copy(o.pos),s.quaternion.copy(o.q)),n.visible=e.mission.sky===2&&t.position.y<3430,n.visible){let h=n.material.uniforms;n.geometry.instanceCount=[172,270,360][a.quality],h.uWind.value.set(52,-51,-13).addScaledVector(o.velocity,-1),h.uAmount.value=(c<100?.67:1)*(1-ht(2030,3430,t.position.y)),h.uScale.value=4.36/(a.canvas.height*t.projectionMatrix.elements[5])}}};var av=new b(0,0,-1),pm=new ut,fm=new Le,ov=new b(1,1,1);function lv(){let r=new ti,e=(t,i,n,s,a,o=0)=>r.pipe([0,0,t],[0,0,i],n,s,a,o,12,!1);e(-1.87,-1.72,.016,.067,3424595),e(-1.72,-1.47,.067,.113,2503751),e(-1.47,-1.23,.113,.123,10070197),e(-1.23,-1.12,.123,.123,16757811),e(-1.12,.39,.123,.123,13754341),e(.39,.46,.123,.123,3688284),e(.46,1.32,.123,.123,14673383),e(1.32,1.41,.123,.123,16756020),e(1.41,1.65,.123,.121,12898779),e(1.65,1.73,.121,.096,3554636),e(1.73,1.83,.096,.112,6572353),r.pipe([0,0,1.829],[0,0,1.965],.101,.076,16773566,1,12,!0),e(1.965,2.63,.076,.034,16759348,1),e(2.63,3.09,.034,0,16741673,1);for(let t=0;t<4;t++){let i=(t+.5)*rt/4,n=Math.cos(i),s=Math.sin(i),a=(o,l)=>[o*n,o*s,l];r.face([a(.119,.79),a(.45,1.42),a(.45,1.74),a(.119,1.62)],8884121),r.face([a(.45,1.42),a(.49,1.5),a(.49,1.75),a(.45,1.74)],14303784),r.face([a(.11,-.95),a(.246,-.66),a(.246,-.56),a(.11,-.55)],10990778),r.face([a(.116,-.27),a(.161,.18),a(.161,.82),a(.116,.77)],14215149)}return r.build()}var ic=class{constructor(e){let t=new Ye({uniforms:e.light.u,side:dt,vertexShader:`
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
        }`}),i=this.mesh=new Gs(lv(),t,12);i.frustumCulled=!1,i.visible=!1,i.instanceMatrix.setUsage(_n),e.scene.add(i)}begin(){this.mesh.count=0}put(e){let t=this.mesh;t.count>=12||(pm.setFromUnitVectors(av,e.dir),fm.compose(e.pos,pm,ov),t.setMatrixAt(t.count++,fm))}submit(){this.mesh.visible=this.mesh.count!==0,this.mesh.visible&&(this.mesh.instanceMatrix.needsUpdate=!0)}};var tt=new b,ba=new b,ii=new b,cv=16775149,nd=16741154,mm=16759352,sn=(r,e)=>e*(2*r()-1),hv=620,uv=1/40,rd=class{constructor(e,t,i){this.life=e,this.width=t,this.tint=i,this.samples=[],this.last=-1,this.used=!1}point(e,t,i){this.used=!0,!(t-this.last<uv)&&(this.last=t,this.samples.push({p:e.clone(),t,opacity:i}))}draw(e,t){for(;this.samples.length&&t-this.samples[0].t>this.life;)this.samples.shift();for(let i=1;i<this.samples.length;i++){let n=this.samples[i-1],s=this.samples[i],a=mr((t-n.t)/this.life);if(s.t-n.t>.17)continue;let o=n.opacity*(1-a)*(1-a),l=this.width*(.74+a*2.8);e.put(n.p,s.p,l,this.tint,o,1,l*.96)}}},nc=class{constructor(e){this.view=e,this.flares=new $l(e.scene,e.assets),this.streaks=new Ql(e.scene),this.weather=new tc(e),this.rounds=new ic(e),this.pool=[],this.live=[],this.trails=new Map,this.reset()}reset(){this.time=0,this.lastSmoke=-1,this.random=kt(514717),this.pool.push(...this.live),this.live.length=0,this.trails.clear(),this.flares.begin(),this.flares.submit(),this.streaks.begin(),this.streaks.submit()}spawn(e,t,i,n,s,a,o,l=1,c=0,h=0){if(this.live.length>=hv)return;let u=this.pool.pop()||{p:new b,v:new b,origin:new b};u.p.copy(e),u.origin.copy(e),u.v.copy(t),u.style=i,u.color=n,u.size=s,u.growth=a,u.amount=l,u.life=o,u.birth=this.time,u.gravity=c,u.drag=h,u.seed=this.random()*4,this.live.push(u)}burst(e,t=1,i=null){let n=this.random;tt.set(0,1,0),this.spawn(e,tt,xr,16768650,178*t,88*t,.49,2.85),this.spawn(e,tt,ec,16762982,175*t,307*t,.36,1.18),this.spawn(e,tt,dm,16768663,13*t,147*t,.54,.78);for(let s=0;s<18;s++)ii.set(sn(n,1),sn(n,1),sn(n,1)).normalize().multiplyScalar(t*(9+n()*61)),ba.copy(e).addScaledVector(ii,.25),i&&ii.addScaledVector(i,.259),this.spawn(ba,ii,Sa,s%3===0?2632499:4801096,t*(15+n()*32),t*79,2.4+n()*1.74,.94,-9,.43),ii.y+=16,this.spawn(ba,ii,um,s%3===0?16767585:16734733,t*(29+n()*14),t*33,.45+n()*.94,1.16,-8,1.1);for(let s=0;s<38;s++)ii.set(sn(n,1),sn(n,1),sn(n,1)).normalize().multiplyScalar(t*(77+220*n())),i&&ii.addScaledVector(i,.37),this.spawn(e,ii,"debris",s%2===0?mm:nd,.94*t,0,.51+n()*2.4,1.25,42,1.16)}event(e,t){this.time=t.time;let i=t.player,n=this.random;if(e.type==="kill"||e.type==="destroyed")this.burst(e.target.pos,e.type==="destroyed"?1.33:1.22,e.target.velocity);else if(e.type==="burst")this.burst(e.pos,.38);else if(e.type==="gun")for(let s of[-1,1])ba.copy(i.pos).addScaledVector(i.forward,7.48).addScaledVector(i.right,s*1.43),this.spawn(ba,i.velocity,xr,16758070,4.45,2,.052,1.85);else if(e.type==="launch"||e.type==="incoming")tt.copy(e.missile.dir).multiplyScalar(71),this.spawn(e.missile.pos,tt,xr,16763770,11,15,.32,2.3);else if(e.type==="hit"&&e.target.alive){let s=e.target;tt.copy(s.velocity).multiplyScalar(.68),this.spawn(s.pos,tt,xr,16763483,43,4,.19,2);for(let a=0;a<7;a++)ii.set(sn(n,141),sn(n,141),sn(n,141)).addScaledVector(s.velocity,.7),this.spawn(s.pos,ii,"debris",mm,.7,0,.16+n()*.34,1.2,24,2.6)}else if(e.type==="flare"||e.type==="counter"){let s=e.target||t.player;for(let a of[-1,1])for(let o=0;o<7;o++)tt.copy(s.pos).addScaledVector(s.right,a*1.82).addScaledVector(s.forward,-3),ii.copy(s.velocity).multiplyScalar(.47+n()*.29).addScaledVector(s.right,a*(12+o*9.1)).addScaledVector(s.up,sn(n,42)-14),this.spawn(tt,ii,"decoy",16761952,e.target?8.8:4.4,6,2.91+n()*.69,1.68,20,1.12)}}trail(e,t,i,n){let s=this.trails.get(e);return s||(s=new rd(t,i,n),this.trails.set(e,s)),s}wake(e,t,i,n){if(!e.alive)return;let s=i.position.distanceTo(e.pos);if(!t&&s>6500||t&&s<8.5)return;let a=xe(.2+e.throttle*.64+ht(153,365,e.speed)*.32,.01,1),o=tt.subVectors(i.position,e.pos).normalize().dot(e.forward),l=Math.abs(e.g-1),c=ht(1.4,7.8,l);for(let h of[-1,1])if(tt.copy(e.pos).addScaledVector(e.right,h*6.98).addScaledVector(e.forward,-3.13).addScaledVector(e.up,-.11),this.trail("wing:"+(e.trailId||e.id)+":"+h,t?.85:1.93,t?.41:2.2,14807034).point(tt,n,t?.18+c*.64:.42),t&&(c>.014&&(tt.addScaledVector(e.right,-h*2.38).addScaledVector(e.forward,1.66).addScaledVector(e.up,.23),this.flares.put(tt,5.76,15070206,c*.23,Sa,h*.64+n*.26,1.67)),o<-.2)){tt.copy(e.pos).addScaledVector(e.right,h*1.065).addScaledVector(e.forward,-8.19).addScaledVector(e.up,-.08);let p=ht(.22,.95,-o);this.flares.put(tt,4.36+a*2.26,16734235,(.82+a*.27)*p,xr),this.flares.put(tt,5.32+a*7.33,16741165,(.53+a*.47)*p,ec,0,.69)}!t&&o<-.22&&this.flares.put(e.pos,Math.max(10,s*.012),nd,.87),e.hp<e.maxHp*.52&&n-this.lastSmoke>.057&&(tt.copy(e.pos).addScaledVector(e.forward,-7.8),ii.copy(e.velocity).multiplyScalar(.041),this.spawn(tt,ii,Sa,3157811,4,24,1.29,.81,-15))}update(e,t,i){this.time=t;let{streaks:n,flares:s,live:a,pool:o,trails:l}=this;this.weather.update(e,i,t),n.begin(),s.begin();let c=2/(i.projectionMatrix.elements[5]*this.view.canvas.height);n.mesh.material.uniforms.uPixel.value=c*2.6;for(let u of l.values())u.used=!1;if(!e.result){this.wake(e.player,!0,i,t);for(let u of e.enemies)this.wake(u,!1,i,t);t-this.lastSmoke>.057&&(this.lastSmoke=t)}for(let u of e.bullets){if(e.result)break;tt.copy(u.pos).addScaledVector(u.v,-Math.min(u.age,.042));let p=tt.distanceTo(i.position),d=.19+c*p*1.97;n.put(tt,u.pos,d,u.friendly?16760871:16726299,.92,0,d*.72),s.put(u.pos,d*2.92,u.friendly?16764983:16738095,.97)}this.rounds.begin();for(let u of e.missiles){if(e.result)break;let p=u.pos.distanceTo(i.position),d=Math.max(.48,c*p*2.21);p<178&&this.rounds.put(u);let m=ht(12,122,p);tt.copy(u.pos).addScaledVector(u.dir,-2.06-4.94*m),m>0&&n.put(tt,u.pos,d,u.friendly?16775132:16743763,m,1,.26*d),s.put(tt,.689+m*d*6.75,u.friendly?16748840:16728102,1.36+m*1.34),this.trail("m"+u.id,3.59,5,cv).point(tt,t,.83)}this.rounds.submit();let h=0;for(let u of a){let p=Math.max(0,t-u.birth),d=p/u.life;if(d>=1){o.push(u);continue}a[h++]=u;let m=u.drag>0?(1-Math.exp(-u.drag*p))/u.drag:p;u.p.copy(u.origin).addScaledVector(u.v,m),u.p.y-=u.gravity*p*p*.5,u.style==="decoy"&&this.trail(u,1.45,2.19,16773853).point(u.p,t,.61*(1-d))}a.length=h;for(let[u,p]of l)p.draw(n,t),!p.used&&!p.samples.length&&l.delete(u);for(let u=0;u<2;u++)for(let p of a){if(p.style===Sa!=(u===0))continue;let d=Math.max(0,t-p.birth),m=d/p.life,f=p.size+p.growth*(1-(1-m)*(1-m)),x=(1-m)*p.amount;if(p.style==="debris")tt.copy(p.p).addScaledVector(p.v,-.082*Math.exp(-p.drag*d)),n.put(tt,p.p,p.size,p.color,x),s.put(p.p,5*p.size,p.color,x);else if(p.style==="decoy")s.put(p.p,f,p.color,x*1.51),s.put(p.p,f*3.4,nd,.44*x);else{let g=ht(0,f*.26,p.p.distanceTo(i.position));s.put(p.p,f,p.color,x*g,p.style,p.seed+m*.19,p.style===ec?f*.061:f)}}n.submit(),s.submit()}};var us=3424851,dv=1778737,_r=725272,ds=593428,yr=7701401,bn=2437184,rc=1,pv=2,ps=Math.tan(30*Fi),Zt=(r,e,t=1)=>[r*t*ps,e*t*ps,-t],vm=[0,0,1];function fv(){let r=new ti;function e(h,u,p,d=0){r.face(h.map(([m,f])=>Zt(m,f,u)),p,d,vm)}function t(h,u,p,d,m,f,x,g=6){r.pipe(Zt(h,u,m),Zt(p,d,m),f*m*ps,f*m*ps,x,0,g)}function i(h,u,p,d,m,f,x=0){e([[h-p/2,u-d/2],[h+p/2,u-d/2],[h+p/2,u+d/2],[h-p/2,u+d/2]],m,f,x)}function n(h,u,p,d,m,f,x){i(h,u,p,d,f,x),i(h,u,p-m,d-m,f-.006,_r),t(h-p/2,u+d/2,h+p/2,u+d/2,f,.009,yr);for(let g of[-1,1])t(h+g*p/2,u-d/2,h+g*p/2,u+d/2,f,.007,bn),s(h+g*(p/2-.025),u+d/2-.025,f-.016,.009)}function s(h,u,p,d=.015){r.pipe(Zt(h,u,p+.014),Zt(h,u,p),d*p*ps,d*p*ps,yr,0,7),t(h-d*.54,u-d*.3,h+d*.54,u+d*.3,p-.001,d*.13,_r,4)}let a=(h,u=1,p=0)=>Zt(Math.sin(h)*1.686*u,Math.cos(h)*1.099*u-.079,1.14-.12*Math.abs(h)+p),o=[[.967,.016,_r],[.975,-.004,yr],[.979,-.006,bn],[.987,-.016,us],[.992,-.029,_r],[1.004,-.032,4805472],[1.057,-.026,2701123],[1.068,-.021,5070704],[1.074,-.012,659736],[1.091,.017,ds]];for(let h=-32;h<32;h++){let u=h*.068,p=(h+1)*.068;for(let d=1;d<o.length;d++){let[m,f,x]=o[d-1],[g,v]=o[d];r.face([a(u,m,f),a(p,m,f),a(p,g,v),a(u,g,v)],x)}if(h%2===0){let d=a(u,1.03,-.036);r.ellipsoid(d,[.008,.008,.0045],yr,0,7,4),r.ellipsoid(Bi(d,[0,0,.003]),[.0035,.0035,.0027],ds,0,6,3)}h%5===0&&r.face([a(u,1.011,-.04),a(u+.028,1.011,-.04),a(u+.028,1.048,-.04),a(u,1.048,-.04)],bn)}let l=[[-2.8,-.86],[-1.83,-.72],[-1.33,-.59],[-.91,-.47],[-.65,-.42],[-.51,-.405],[-.427,-.372],[.427,-.372],[.51,-.405],[.65,-.42],[.91,-.47],[1.33,-.59],[1.83,-.72],[2.8,-.86]];for(let h=0;h<l.length-1;h++){let[u,p]=l[h],[d,m]=l[h+1];e([[u,p],[d,m],[d,-1.47],[u,-1.47]],.97,dv),r.face([Zt(u,p,.964),Zt(d,m,.964),Zt(d,m-.141,.75),Zt(u,p-.141,.75)],bn),t(u,p,d,m,.968,.018,_r),t(u,p-.014,d,m-.014,.941,.008,us),t(u,p-.143,d,m-.143,.753,.024,ds),h%2===0&&s(u,p-.084,.814)}e([[-1.86,-1.31],[-1.86,-.82],[-.89,-.579],[.89,-.579],[1.86,-.82],[1.86,-1.31]],.642,ds);for(let h of[-1,1]){let u=(m,f,x)=>Zt(h*m,f,x),p=(m,f,x,g,v,_,S)=>t(h*m,f,h*x,g,v,_,S);p(1.594,-.52,1.96,.34,.731,.027,bn),p(1.52,-.57,1.726,-.164,.68,.024,14263093);for(let m=0;m<6;m++){let f=1.52+m*.034,x=-.57+m*.067;p(f,x,f+.016,x+.032,.68,.025,ds)}r.face([u(.428,-.39,.958),u(.571,-.415,.958),u(.516,-.617,.692),u(.359,-.61,.692)],us),p(.384,-.601,.434,-.39,.676,.027,bn),p(.429,-.41,.443,-.28,.946,.017,_r),s(.471*h,-.48,.719,.019),i(h*.614,-.53,.15,.066,.731,_r);for(let m=0;m<3;m++)i(h*(.57+m*.045),-.53,.031,.033,.722,m===1?14849593:7402423,pv);n(h*1.179,-.869,.677,.561,.05,.578,bn),i(h*1.179,-.896,.548,.455,.554,533548);for(let m=-2;m<=2;m++){let f=h*1.179+m*.091;i(f,-.639,.058,.028,.545,yr),i(f,-.644,.055,.024,.54,us),i(f,-.643,.023,.003,.534,10088429,rc)}for(let m=0;m<6;m++)for(let f of[.881,1.475])i(h*f,-.714-.059*m,.027,.036,.537,us),i(h*f,-.71-.059*m,.015,.003,.534,yr);n(h*.666,-.844,.293,.479,.021,.561,bn);let d=h*.666;for(let m=0;m<2;m++){let f=-.738-m*.204;r.pipe(Zt(d,f,.553),Zt(d,f,.535),.035,.035,yr,0,28),r.pipe(Zt(d,f,.534),Zt(d,f,.522),.031,.031,792094,0,28);for(let x=0;x<24;x++){let g=x*rt/27-.8,v=Math.cos(g),_=Math.sin(g),S=x%3===0?.074:.083;t(d+.093*v,f+.093*_,d+S*v,f+S*_,.517,.0024,x>19?16735290:13687498,4)}for(let x=0;x<4;x++)i(d-.053+x*.036,f-.04,.022,.012,.514,6536871,rc);s(d,f,.501,.009)}}n(0,-.817,.912,.481,.042,.572,us),i(0,-.863,.83,.437,.548,598058);let c=[6023113,15448132,15622945];for(let h=-6;h<=6;h++)i(h*.063,-.618,.05,.025,.544,bn),(h<-3||h>4)&&i(h*.063,-.617,.029,.006,.54,c[(h+6)%3],rc);e([[-.4,-.529],[-.296,-.428],[.296,-.428],[.4,-.529]],.702,ds),i(0,-.486,.46,.061,.696,927016);for(let h=0;h<13;h++)i((h-6)*.029,-.485,.021,.019,.693,h<9?6815728:2245713,rc);return r.build()}function mv(){let r=new ti,t=[[-.46,-.425],[-.498,.325],[-.343,.489],[.343,.489],[.498,.325],[.46,-.425]].map(([i,n])=>Zt(i,n,1.07+n*.087));r.face(t,5110741,0,vm);for(let i=1;i<t.length;i++)r.pipe(t[i-1],t[i],.0024,.0024,11921894,1,5);return r.build()}var gv=`
  attribute vec4 paint;
  varying vec4 vPaint;
  varying vec3 vN,vP;
  void main(){
    vP=position;
    vN=normal;
    vPaint=paint;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,vv=`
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
  }`,xv=`
  varying vec4 vPaint;
  varying vec3 vP;
  uniform float uOpacity;
  void main(){
    float t=smoothstep(.17,.34,abs(vP.x));
    vec3 color=mix(vec3(.055,.35,.34),vec3(.42,.91,.86),t);
    gl_FragColor=vec4(color,(vPaint.a>.5?.49:.071+.081*t)*uOpacity);
  }`,gm=new ut,sc=class{constructor(e){this.view=e,this.scene=new tr,this.camera=new Ut(60,16/9,.025,3),this.u={...e.light.u,uLocalSun:Xe(new b),uDanger:Xe(0),uOpacity:Xe(0)};let t=(i,n,s)=>{let a=new Ye({uniforms:this.u,transparent:!0,side:dt,forceSinglePass:!0,depthWrite:s===0,vertexShader:gv,fragmentShader:n}),o=new qe(i,a);o.renderOrder=s,this.scene.add(o)};t(fv(),vv,0),t(mv(),xv,1)}draw(e,t){let{renderer:i,camera:n,light:s}=this.view,a=e.player;gm.copy(a.q).invert(),this.u.uLocalSun.value.copy(s.u.uSun.value).applyQuaternion(gm),this.u.uDanger.value=Number(a.low||a.stall||!!e.incoming),this.u.uOpacity.value=t;let o=this.camera;o.aspect=n.aspect,o.position.x=.0058*Math.sin(a.bank),o.position.y=.015*(1-t)+.0011*xe(a.g-1,-6,7),o.position.z=.17*(1-t),o.updateProjectionMatrix(),i.autoClear=!1,i.clearDepth(),i.render(this.scene,o),i.autoClear=!0}};var Qb=new b,xm=new b,sd=new b,eT=new b,_m=new b(1,0,0),_v=new b(0,1,0),yv=new b(0,0,1),ad=new ut,ac=class{constructor(e){this.view=e,this.library=new Kl(e.light),this.effects=new nc(e),this.interior=new sc(e),this.hero=new Ma(e.scene,this.library),this.bandits=Array.from({length:6},()=>new Ma(e.scene,this.library,3)),this.eye=0,this.mode=0,this.cameraQ=new ut,this.fresh=!0,this.fov=56,this.look=0,this.blur=0}reset(e=0,t=!1){t||this.effects.reset(),this.mode=e,this.eye=e===1?1:0,this.look=0,this.fresh=!0}camera(e,t,i){let n=e.player,s=this.view.camera,a=i.time??e.time,o=this.mode,l=o===0||o===1,c=i.rear&&l,h=o===1&&!c?1:0,u=Math.max(.001,t)*2.14;this.eye+=xe(h-this.eye,-u,u);let p=ht(0,1,this.eye),d=i.zoom&&!c,m=(d?33:c?64:lt(55.8,63,p))+n.throttle*4.1;if(this.fresh&&(this.cameraQ.copy(n.q),this.fov=m),this.cameraQ.slerp(n.q,1-Math.exp(-t*(10+23*p))),l&&!c){s.quaternion.copy(this.cameraQ).slerp(n.q,p*.97);let x=xe(.835/s.aspect,1,2.65);if(s.position.set(0,lt(5.14*x,1.493,p),lt(24.5*x,-4.53,p)),d&&(s.position.y+=1.15*(1-p)),s.position.applyQuaternion(s.quaternion).add(n.pos),s.quaternion.multiply(ad.setFromAxisAngle(_m,-.047*(1-p))),i.shake!==!1){let g=e.shake*.008+Math.max(0,Math.abs(n.g)-5)*19e-5;s.quaternion.multiply(ad.setFromAxisAngle(_m,g*Math.sin(118*a))),s.quaternion.multiply(ad.setFromAxisAngle(yv,g*Math.sin(171*a)))}}else{let x=(i.radius??20)*xe(1/s.aspect,1,2.75),g=i.yaw??.46+a*.25,v=i.pitch??.26,_=i.focus||n;c?sd.set(0,4.27,-23):(sd.set(x*Math.sin(g)*Math.cos(v),x*Math.sin(v),x*Math.cos(g)*Math.cos(v)),m=i.fov??49),s.position.copy(sd).applyQuaternion(_.q).add(_.pos),s.up.copy(_.up).lerp(_v,i.level??.48).normalize(),xm.copy(_.pos),s.lookAt(xm)}let f=e.terrain.at(s.position.x,s.position.z);if(s.position.y=Math.max(s.position.y,f+3),this.fov=this.fresh?m:tn(this.fov,m,11,t),s.fov=this.fov,i.finish){let x=s.aspect>1.12;s.setViewOffset(innerWidth,innerHeight,x?-.18*innerWidth:0,x?0:.21*innerHeight,innerWidth,innerHeight)}else s.view?.enabled?s.clearViewOffset():s.updateProjectionMatrix();this.fresh=!1,this.cockpit=l&&!c?ht(.51,.94,p):0}show(e,t,i={}){let n=this.view,s=n.camera;this.camera(e,t,i);let a=e.player;!a.alive||this.cockpit>.02||s.position.distanceTo(a.pos)<10.7?this.hero.hide():this.hero.show(a,s,n.canvas.height,e.config.paint);for(let o=0;o<this.bandits.length;o++){let l=this.bandits[o],c=e.enemies[o];if(!c?.alive)l.hide();else{let h=1+ht(60,830,c.range)*.69;l.show(c,s,n.canvas.height,c.leader?4:3,h)}}this.effects.update(e,i.time??e.time,s),n.light.set(e.mission.sky),Yf(n.light.u,a),n.frame(i.time??e.time,e.mission.sky),this.cockpit>.005&&a.alive&&this.interior.draw(e,this.cockpit)}};var od=[{height:432,detail:0},{height:540,detail:0},{height:612,detail:0},{height:720,detail:1},{height:810,detail:1},{height:900,detail:1},{height:1080,detail:2},{height:1260,detail:2},{height:1440,detail:2}],oc=class{constructor(e){this.view=e,this.index=3,this.mode=0,this.cadence=60,this.hold=0,this.clear()}clear(){this.t=0,this.frames=0,this.slow=0,this.quick=0,this.overloaded=0}probe(){this.cadence=60,this.hold=1.18,this.clear()}set(e,t=!1){this.mode=e,e!==0?this.index=[3,1,4,7][e]:this.index=Math.min(this.index,this.maximum()),this.preview=t,this.hold=1.15,this.clear(),this.apply()}maximum(){let e=0;for(;e<od.length-1&&od[e].height<innerHeight*devicePixelRatio*.98;)e++;return e}apply(){let e=od[this.preview?Math.min(5,this.index):this.index];this.view.resize(innerWidth,innerHeight,e.height),this.view.quality=e.detail}sample(e,t=60,i=!1){if(this.mode!==0&&!i||e<=0||e>.3)return;if(this.hold>0){this.hold-=e;return}if(this.frames++,this.t+=e,this.t<1.42)return;let n=this.frames/this.t;this.t=this.frames=0;let s=t*.81;this.slow=n<s?this.slow+1:0,this.quick=n>t*.968?this.quick+1:0;let a=i&&t===60&&(this.mode!==0||this.index<=3);if(this.overloaded=a&&n<s?this.overloaded+1:0,this.overloaded>=2){this.cadence=30,this.clear(),this.hold=1.12;return}if(this.mode!==0||this.overloaded)return;let o=Math.min(this.maximum(),t<50?4:6),l=this.index;(n<s*.79||this.slow>=2)&&(l=Math.max(0,l-1)),this.quick>=6&&l<o&&l++,l!==this.index&&(this.index=l,this.hold=1.33,this.clear(),this.apply())}};var Ve="#8affed",Ge="#f5fcff";var Lt="#ffcd51",zi="#ff6545",Mm="#a4bdd0",Sm="#071627",yt="rgba(3,16,32,.78)",ld="rgba(193,243,255,.45)",ym='"Bahnschrift","Yu Gothic UI","Meiryo",sans-serif',cc='"Noto Sans JP","Yu Gothic UI","Meiryo",sans-serif',pi="#041729db",lc=class{constructor(e){this.c=e}line(e,t,i,n,s,a=1.5){let o=this.c;o.strokeStyle=s,o.lineWidth=a,o.beginPath(),o.moveTo(e,t),o.lineTo(i,n),o.stroke()}rect(e,t,i,n,s){let a=this.c;a.fillStyle=s,a.fillRect(e,t,i,n)}border(e,t,i,n,s,a=1){let o=this.c;o.strokeStyle=s,o.lineWidth=a,o.strokeRect(e,t,i,n)}linePath(e,t,i=1.5){let n=this.c;n.beginPath(),n.moveTo(e[0],e[1]);for(let s=2;s<e.length;s+=2)n.lineTo(e[s],e[s+1]);n.lineWidth=i,n.strokeStyle=t,n.stroke()}poly(e,t,i=null,n=1){let s=this.c;s.beginPath(),s.moveTo(e[0],e[1]);for(let a=2;a<e.length;a+=2)s.lineTo(e[a],e[a+1]);s.closePath(),t&&(s.fillStyle=t,s.fill()),i&&(s.lineWidth=n,s.strokeStyle=i,s.stroke())}arc(e,t,i,n,s=1.5,a=0,o=rt){let l=this.c;l.lineWidth=s,l.strokeStyle=n,l.beginPath(),l.arc(e,t,i,a,o),l.stroke()}dot(e,t,i,n){let s=this.c;s.fillStyle=n,s.beginPath(),s.arc(e,t,i,0,rt),s.fill()}text(e,t,i,n=16,s=Ge,a="left",o=0,l=600,c=ym,h=2048){let u=this.c;u.font=l+" "+n+"px "+c,u.textAlign=a,u.textBaseline="middle",o&&(u.lineJoin="round",u.strokeStyle=pi,u.lineWidth=o,u.strokeText(e,t,i,h)),u.fillStyle=s,u.fillText(e,t,i,h)}pill(e,t,i,n=14,s=Ge,a=yt,o=0){let l=this.c;l.font="600 "+n+"px "+ym;let c=Math.max(o,l.measureText(e).width+n*.98);return this.rect(t-c/2,i-n*.735,c,n*1.47,a),this.text(e,t,i+1,n,s,"center"),c}panel(e,t,i,n,s=yt,a=0){this.poly([e+a,t,e+i,t,e+i,t+n-a,e+i-a,t+n,e,t+n,e,t+a],s)}fighter(e,t,i,n,s=0){let a=this.c;a.save(),a.translate(e,t),a.rotate(s),a.scale(i,i),this.poly([0,-10,2,-4,2,-1,8,3,8,5,2,3,2,6,4,8,-4,8,-2,6,-2,3,-8,5,-8,3,-2,-1,-2,-4],n),a.restore()}};var ud=new b(1,0,0),Wn=new b(0,1,0),bm=new b(0,0,1),Mr=new ut,uc=new ut,uT=new ut,Mv=new Ki(0,0,0,"YXZ"),Vn=new b,Tm=new b,Hn=new b,fs=new b,Ta={min:58,stall:85,cruise:196,max:382},cd=12800,hd=8350;function pc(r,e,t,i,n,s){let a={id:r,pos:new b(e,t,i),last:new b(e,t,i),q:new ut().setFromAxisAngle(Wn,-n),forward:new b,right:new b,up:new b,velocity:new b,path:new b,speed:s,throttle:0,heading:n,bank:0,pitch:0,climb:0,g:1,agl:t,clear:t,pitchRate:0,rollRate:0,yawRate:0,afk:0,low:!1,stall:!1,autoPull:!1,outside:!1,turning:!1,hp:100,maxHp:100,alive:!0,recovery:0};return dd(a),a.path.copy(a.forward),a.velocity.copy(a.forward).multiplyScalar(s),a}function dd(r){r.forward.set(0,0,-1).applyQuaternion(r.q),r.right.copy(ud).applyQuaternion(r.q),r.up.copy(Wn).applyQuaternion(r.q),r.bank=-Math.atan2(r.right.y,r.up.y),r.pitch=Math.asin(xe(r.forward.y,-1,1)),r.heading=Math.atan2(r.forward.x,-r.forward.z)}var wa=r=>Il(r.heading*fr,360);function pd(r,e,t,i=Wn){return Math.acos(xe(r.dot(e),-1,1))<=t?r.copy(e):(fs.crossVectors(r,e),fs.lengthSq()<1e-9&&(fs.copy(i).addScaledVector(r,-i.dot(r)),fs.lengthSq()<1e-9&&fs.crossVectors(ud,r)),r.applyAxisAngle(fs.normalize(),t).normalize())}function dc(r,e,t,i,n=1.22){Hn.copy(r.forward),pd(Hn,e,t*i,Wn),Tm.crossVectors(Hn,Wn).normalize();let s=Math.atan2(Tm.dot(e),Hn.dot(e)),a=xe(s*2.75,-n,n),o=Math.asin(xe(Hn.y,-1,1)),l=Math.atan2(-Hn.x,-Hn.z);uc.setFromEuler(Mv.set(o,l,-a,"YXZ")),Mr.setFromUnitVectors(r.forward,Hn),r.q.premultiply(Mr).slerp(uc,1-Math.exp(-4.8*i)).normalize(),dd(r)}function hc(r,e,t){let i=r.pos.x+r.velocity.x*t,n=r.pos.z+r.velocity.z*t,s=r.pos.y+r.velocity.y*t;return s-Math.max(e.at(i,n),Hl(i,n,s))}function fd(r,e,t,i=11){r.last.copy(r.pos);let n=r.path.dot(r.up);r.path.lerp(r.forward,1-Math.exp(-i*t)).normalize(),r.velocity.copy(r.path).multiplyScalar(r.speed),r.pos.addScaledVector(r.velocity,t),r.climb=r.velocity.y;let s=r.up.y+(r.path.dot(r.up)-n)*r.speed/(t*9.81);r.g=tn(r.g,xe(s,-5,12),8,t),r.agl=r.pos.y-e.at(r.pos.x,r.pos.z),r.clear=hc(r,e,0)}function Sv(r,e,t,i){let{roll:n,pitch:s,yaw:a}=e,o=xe((r.speed-35)/125,.285,1)*(1-.19*ht(245,380,r.speed));if(r.rollRate=tn(r.rollRate,n*2.49*o,10.7,i),r.pitchRate=tn(r.pitchRate,s*1.065*o,9.9,i),r.yawRate=tn(r.yawRate,a*.616*o,11,i),Math.abs(n)+Math.abs(s)+Math.abs(a)>.02?r.afk=0:r.afk+=i,r.q.multiply(Mr.setFromAxisAngle(ud,r.pitchRate*i)),r.q.multiply(Mr.setFromAxisAngle(Wn,-r.yawRate*i)),r.q.multiply(Mr.setFromAxisAngle(bm,-r.rollRate*i)),t===0){let l=n*1.28,c=Math.atan2(Math.sin(l-r.bank),Math.cos(l-r.bank)),h=xe(c*4.65,-2.59,2.59);r.q.multiply(Mr.setFromAxisAngle(bm,(r.rollRate-h)*i));let u=.745*Math.sin(r.bank)*o;r.q.premultiply(Mr.setFromAxisAngle(Wn,-u*i))}if(t<2){let l=t===0?ht(.75,1.65,r.afk):ht(3,4.2,r.afk);l>0&&(uc.setFromAxisAngle(Wn,-r.heading),r.q.rotateTowards(uc,Math.min(1.24,Math.abs(r.bank)*1.88+Math.abs(r.pitch)*1.24)*l*i))}r.q.normalize(),dd(r)}function wm(r,e,t,i,n,s,a){r.throttle=tn(r.throttle,e.throttle,6,t);let o=(r.speed-Ta.cruise)*.054;r.speed=xe(r.speed+t*(r.throttle*(r.throttle>0?79:112)-r.forward.y*24-o),Ta.min,Ta.max),r.stall=r.speed<Ta.stall;let l=Math.hypot(r.pos.x-s.x,r.pos.z-s.z);r.outside=l>cd-1500||r.pos.y>hd-520,(l>cd||r.pos.y>hd)&&(r.turning=!0),l<cd-420&&r.pos.y<hd-160&&(r.turning=!1);let c=Math.min(hc(r,i,.57),hc(r,i,1.14),hc(r,i,1.88));if(r.low=r.clear<135||c<76,n===0&&(c<55||r.clear<42)?r.autoPull=!0:(n!==0||c>198&&r.clear>118)&&(r.autoPull=!1),r.turning||r.autoPull||e.level||a){r.pitchRate=r.yawRate=r.rollRate=r.afk=0;let u=1.14;if(r.turning)Vn.set(s.x-r.pos.x,2100-r.pos.y,s.z-r.pos.z).normalize(),u=1.05;else if(e.level)Vn.set(Math.sin(r.heading),0,-Math.cos(r.heading));else if(a){let p=a.pos.distanceTo(r.pos);Vn.copy(a.pos).sub(r.pos).addScaledVector(a.velocity,xe(p/1290,.03,1.19)).normalize(),u=.766*xe(r.speed/145,.55,1)}r.autoPull&&(r.turning||Vn.copy(r.forward),Vn.y=.89,Vn.normalize(),u=1.52,r.speed=Math.max(121,r.speed)),dc(r,Vn,u,t,e.level?0:1.24)}else Sv(r,e,n,t);if(r.stall){let u=Vn.set(0,-1,0);dc(r,u,.57*mr((Ta.stall-r.speed)/20),t,.63)}return fd(r,i,t,11.2),r.clear<6&&n===0&&(r.pos.y+=7-r.clear,r.path.y=Math.max(.16,r.path.y),r.path.normalize(),r.speed=Math.max(124,r.speed*.94),r.clear=7,r.autoPull=!0),r.clear<5}var Cm=1080,Rm=2140,bv=4400,fc=5.5,mc=8,md=new b,xT=new b,_T=new b,Sr=new b,Aa=new b,Ea=new b,Am=new b,yT=new b;function Pm(r,e,t){md.subVectors(e.pos,r);let i=t*t-e.velocity.lengthSq(),n=md.dot(e.velocity),s=md.lengthSq();return i<=.01?Math.sqrt(s)/t:(n+Math.sqrt(n*n+i*s))/i}function vd(r,e,t,i){let n=Pm(r,e,t);return i.copy(e.pos).addScaledVector(e.velocity,n)}function gd(r,e,t,i){Aa.subVectors(r,t.last),Ea.subVectors(e,t.pos).sub(Aa);let n=mr(-Aa.dot(Ea)/Math.max(1e-5,Ea.lengthSq()));return Aa.addScaledVector(Ea,n).lengthSq()<=i*i}function xd(r,e,t){let i=Math.min(64,Math.ceil(e.distanceTo(t)/84));for(let n=1;n<i;n++){let s=n/i,a=lt(e.x,t.x,s),o=lt(e.y,t.y,s),l=lt(e.z,t.z,s);if(r.at(a,l)>=o-4)return!1}return!0}function Ca(r,e,t){let i=r.player,n=r.target,s=null,a=-1/0,o=null;for(let c of r.enemies){if(!c.alive)continue;Sr.subVectors(c.pos,i.pos),c.range=Sr.length(),c.facing=Sr.dot(i.forward)/Math.max(.1,c.range),o||(o=c);let h=c.facing-32e-6*c.range;c===n&&(h+=c.facing>.935?.093:.021,r.manualLock>0&&(h+=8)),c.tracked>0&&(h-=2.38),h>a&&(a=h,s=c)}r.manualLock-=t,e&&n&&(s=r.enemies.find(c=>c.id>n.id&&c.alive)||o,r.manualLock=6),n!==s&&(r.lockTime=0,r.locked=!1,r.target=s);let l=r.target;if(r.blocked=!1,r.inRange=!1,r.gunReady=!1,l&&(r.inRange=l.facing>=Math.cos(r.difficulty.cone)&&l.range<=bv&&l.range>=72,r.inRange&&(r.blocked=!xd(r.terrain,i.pos,l.pos),r.blocked||(vd(i.pos,l,Cm,r.pip),r.gunReady=l.range<=Rm&&Sr.subVectors(r.pip,i.pos).normalize().dot(i.forward)>Math.cos(r.difficulty.gun)))),!r.inRange||r.blocked){r.lockTime=0,r.locked=!1;return}r.lockTime=Math.min(1,r.lockTime+t/r.difficulty.lock),!r.locked&&r.lockTime>=1&&(r.locked=!0,r.emit("lock"))}function _d(r,e,t,i,n,s){let a=e===r.player,o=e.pos.clone().addScaledVector(e.forward,8);o.addScaledVector(e.right,(e.side||1)*1.42).addScaledVector(e.up,-.31),e.side=-(e.side||1);let l=t.clone();l.addScaledVector(e.right,(r.random()-.5)*s*2),l.addScaledVector(e.up,(r.random()-.5)*s*2).normalize().multiplyScalar(i),r.bullets.push({id:++r.serial,friendly:a,pos:o,last:o.clone(),v:l,power:n,age:0,life:Rm/i}),a?(r.stats.rounds++,r.emit("gun")):e.range<730&&r.emit("hostileGun",{plane:e})}function yd(r,e,t){let i=e===r.player,n=e.ammo%2===0?1:-1,s=e.pos.clone().addScaledVector(e.right,n*3.8).addScaledVector(e.up,-.93).addScaledVector(e.forward,2.5),a=e.forward.clone(),o={id:++r.serial,pos:s,last:s.clone(),dir:a,age:0,side:n,launchRange:e.pos.distanceTo(t.pos),speed:e.speed+145,friendly:i,target:t,life:i?9.5:7.5,lured:!1,distance:s.distanceTo(t.pos)};r.missiles.push(o),e.ammo--,i?(r.stats.fired++,t.tracked++,r.locked=!1,r.manualLock=0,r.lockTime=0,e.launchWait=.76,r.emit("launch",{missile:o})):(r.emit("incoming",{missile:o}),r.caution=2.5,r.hostileWait=r.difficulty.skill>1?7:11)}function Im(r,e,t,i){let n=r.player;if(Ca(r,t.cycle,i),n.fireWait-=i,n.launchWait=Math.max(0,n.launchWait-i),n.flareWait=Math.max(0,n.flareWait-i),t.flare&&n.flareWait===0&&(n.flareWait=fc,r.stats.flares++,r.emit("flare",{pos:n.pos.clone()})),n.flareWait>fc-1.52)for(let s of r.missiles)!s.friendly&&!s.lured&&s.distance<1490&&(s.target=null,s.lured=!0,s.life=Math.min(s.life,s.age+.93),s.dir.addScaledVector(n.right,.38).addScaledVector(n.up,-.36).normalize(),r.stats.evades++,r.emit("evade"));e.gun&&!n.jam?n.fireWait<=0&&(Sr.copy(n.forward),r.gunReady&&Sr.subVectors(r.pip,n.pos).normalize(),_d(r,n,Sr,Cm,13,.0035),n.fireWait=.073,n.heat=Math.min(1,n.heat+.0274),n.heat>=1&&(n.jam=!0,r.emit("overheat"))):(n.heat=Math.max(0,n.heat-i*(n.jam?.324:.456)),n.jam&&n.heat<=.018&&(n.jam=!1,r.emit("cooled"))),t.missile&&(n.trigger=1,n.ammo===0?r.emit("empty"):r.locked||r.emit("acquire")),e.missile||(n.trigger=0),n.trigger>0&&r.locked&&n.launchWait===0&&n.ammo>0&&r.target.tracked===0&&(yd(r,n,r.target),n.trigger=0)}var Md=1e3;function Sd(r){return!!r?.counter&&r.hp>r.maxHp*.5}function Tv(r,e,t){return!e.friendly||!Sd(t)||e.launchRange<=Md||e.distance>498||e.age<.42?!1:(t.counter--,t.decoyTime=2.25,t.tracked=Math.max(0,t.tracked-1),t.cool=0,e.lured=!0,e.target=null,e.life=e.age+.69,e.dir.addScaledVector(t.right,t.side*.32).addScaledVector(t.up,-.22).normalize(),r.stats.decoys++,r.emit("counter",{target:t}),!0)}function Em(r,e){let{x:t,y:i,z:n}=e.pos;return i<0||i<r.terrain.at(t,n)||i<315&&i<Hl(t,n,i)}function Lm(r,e){let t=r.player,i=r.bullets,n=0;for(let a of i){if(a.age+=e,a.age>a.life)continue;a.last.copy(a.pos),a.pos.addScaledVector(a.v,e);let o=Em(r,a);if(!o)if(a.friendly){for(let l of r.enemies)if(l.alive&&gd(a.last,a.pos,l,23)){r.stats.hits++,r.damage(l,a.power,"gun"),o=!0;break}}else t.alive&&gd(a.last,a.pos,t,12)?(r.damage(t,a.power,"gun"),o=!0):t.alive&&!a.passed&&a.pos.distanceToSquared(t.pos)<14161&&Aa.subVectors(a.pos,t.pos).dot(Ea.subVectors(a.v,t.velocity))>0&&(a.passed=!0,r.emit("whiz",{pos:a.pos,dir:a.v}));o||(i[n++]=a)}i.length=n,n=0;let s=r.missiles;r.incoming=null;for(let a of s){a.age+=e,a.last.copy(a.pos),a.speed=Math.min(a.friendly?863:525,a.speed+e*(a.friendly?293:124));let o=a.target;if(o?.alive&&Tv(r,a,o)&&(o=null),o?.alive&&a.age>.087){let h=Pm(a.pos,o,a.speed);Am.subVectors(o.pos,a.pos).addScaledVector(o.velocity,h*.91).normalize(),pd(a.dir,Am,(a.friendly?2.91:.51*r.difficulty.skill)*e)}a.pos.addScaledVector(a.dir,a.speed*e);let l=a.age>=a.life||Em(r,a),c=!1;o?.alive&&!l&&(a.distance=a.pos.distanceTo(o.pos),gd(a.last,a.pos,o,a.friendly?53:28)?(a.friendly&&r.stats.missileHits++,r.damage(o,a.friendly?100:23,"missile"),c=l=!0):!a.friendly&&(!r.incoming||a.distance<r.incoming.distance)&&(r.incoming=a)),l||o&&!o.alive?(a.friendly&&o&&(o.tracked=Math.max(0,o.tracked-1)),c||r.emit("burst",{pos:a.pos.clone(),friendly:a.friendly})):s[n++]=a}s.length=n}var wv=["N","NE","E","SE","S","SW","W","NW"],DT=rt*.25;function Dm(r,e,t,i,n,s){let a=e.player,o=r.c,l=t*.5,c=i*.5,h=Math.min(i/768,t/1e3),u=i*.916,p=Math.min(c*1.18,l-117*h),d=xe(58+a.speed*.09+a.throttle*13,30,100),m=[a.speed/380,a.agl%1e3/1e3,d/100,(a.g+5)/17];for(let x=0;x<4;x++){let g=l+(x<2?-1:1)*c*.666,v=i*.5+c*(.738+x%2*.204),_=m[x]*Math.PI*1.74+Math.PI*.65;r.line(g,v,g+Math.cos(_)*c*.071,v+Math.sin(_)*c*.071,Ge,1.72),r.dot(g,v,c*.008,zi)}if(p-c*.666<110*h)for(let x of[-1,1]){let g=l+x*p;r.panel(g-110*h,u-66*h,220*h,132*h,"#111c28",9),r.panel(g-105*h,u-61*h,210*h,122*h,"#04101c",5)}Td(r,e,n,l-p,u-2,52*h,s),o.save(),o.translate(l+p,u),o.scale(h,h),wd(r,a,102,53,!0),o.restore(),o.save(),o.translate(l,u),o.scale(h,h),r.rect(-155,-59,310,124,"#041416"),o.save(),o.beginPath(),o.arc(0,-1,50,0,rt),o.clip(),o.rotate(-a.bank);let f=xe(a.pitch*59,-46,46);r.rect(-72,-75,144,75+f,"#145884"),r.rect(-72,f,144,93,"#734626"),r.line(-65,f,65,f,"#dbf7ff",1.8);for(let x=-6;x<=6;x++)if(x!==0){let g=x%2?11:19;r.line(-g,f+x*11,g,f+x*11,Ge,1.02)}o.restore(),r.arc(0,-1,51,"#769697",2),r.linePath([-37,0,-15,0,-10,7,0,0,10,7,15,0,37,0],Lt,2.8),r.text("HDG",-131,-35,12,Ve),r.text(It(Math.round(wa(a))%360,3),-131,-12,23,Ve),r.text("FLR  "+(a.flareWait?a.flareWait.toFixed(1):"RDY"),-131,27,14,a.flareWait?Lt:Ve),r.text("ENG",130,-35,12,Ve,"right"),r.text(Math.round(d)+"%",130,-12,23,Ve,"right");for(let x=0;x<10;x++)for(let g=0;g<2;g++)r.rect(73+x*6,14+12*g,4,7,x<d/10?x>7?Lt:Ve:"#263f42");o.restore()}function Um(r,e,t,i){let n=r.c,s=wa(e),a=n.createLinearGradient(t-206,i,t+206,i);a.addColorStop(0,"#08192900"),a.addColorStop(.34,"#06162999"),a.addColorStop(.66,"#06162999"),a.addColorStop(1,"#08192900"),r.rect(t-206,i-16,412,41,a);for(let o=Math.ceil((s-42)/5)*5;o<s+42;o+=5){let l=t+(o-s)*4.82,c=Il(o,360),h=c%15===0;r.line(l,i+11,l,i+(h?21:16),h?Ge:ld,1.5),h&&Math.abs(o-s)>8.7&&r.text(c%45===0?wv[c/45]:It(c,3),l,i+1,14,Ge,"center",2.6)}r.poly([t-26,i-13,t+26,i-13,t+26,i+12,t+5,i+12,t,i+18,t-5,i+12,t-26,i+12],yt,Ve,1.4),r.text(It(Math.round(s)%360,3),t,i+1,19,Ve,"center")}function bd(r,e,t,i,n,s){let a=n<0,o=a?e.speed*3.6:e.pos.y,l=a?e.stall:e.low,c=l?Lt:Ve,h=a?25:50,u=t-53;if(!s){let p=t-n*60,d=r.c.createLinearGradient(p,i-102,p,i+102);d.addColorStop(0,"#0b182600"),d.addColorStop(.45,"#0319287a"),d.addColorStop(.55,"#0319287a"),d.addColorStop(1,"#0b182600"),r.rect(p-10,i-102,20,204,d),r.line(p,i-99,p,i+99,"#00253786",3.4),r.line(p,i-99,p,i+99,"#b1ffefe0",1.28);for(let m=Math.max(0,Math.ceil(o/h-6));m<o/h+6;m++){let f=i-(m-o/h)*16.25;if(Math.abs(i-f)<18)continue;let x=m%4===0?13:6;r.line(p,f,p-n*x,f,"#00253792",3.4),r.line(p,f,p-n*x,f,Ve,1.3),m%4===0&&Math.abs(i-f)<83&&r.text(Math.round(m*h),p-17*n,f,12,Ge,a?"left":"right",2)}}r.poly([u,i-17,u+106,i-17,u+106+(a?9:0),i,u+106,i+17,u,i+17,u-(a?0:9),i],yt,c,1.35),r.text(It(o,a?3:1),t+8,i+2,25,c,"right"),r.text(a?"km/h":"m",t+14,i+5,13,Ge),!s&&(r.text(a?"S P D":"A L T",t,i-31,14,Ge,"center",3),r.text(a?"M "+(e.speed/340).toFixed(2):"AGL "+It(e.agl,1),t,i+35,15,l?Lt:Ge,"center",3),r.text(a?e.g.toFixed(1)+" G":(e.climb>=0?"+":"")+Math.round(e.climb)+" m/s",t,i+55,13,Ge,"center",2.7))}function Nm(r,e,t,i,n,s,a){let o=r.c,l=.5*s*t.projectionMatrix.elements[5];o.save(),o.translate(i,n),a&&(o.beginPath(),o.rect(-s*.235,-s*.209,s*.47,s*.386),o.clip()),o.rotate(-e.bank);let c=e.pitch*fr,h=Math.round(c/5)*5,u=a?152:125,p=a?178:104;o.beginPath(),o.rect(-u-32,-p,u*2+64,p*2),o.clip();for(let f=h-20;f<=h+20;f+=5){if(Math.abs(f)>90)continue;let x=l*Math.tan((c-f)*Fi);if(Math.abs(x)>p-10)continue;let g=f===0?u:f%10===0?u*.76:u*.57,v=a?42:60;if(!(g<=v)){o.globalAlpha=(a?.87:.57)*xe((p-Math.abs(x))/50,.2,1),f<0&&o.setLineDash([5,4]);for(let _ of[-1,1]){let S=v*_,T=g*_,y=x+(f>=0?6:-6);r.linePath([S,x,T,x,T,y],pi,3),r.linePath([S,x,T,x,T,y],Ve,1.4),a&&f%10===0&&(o.setLineDash([]),r.text(f,T+_*9,x,13,Ve,_>0?"left":"right",2.3),f<0&&o.setLineDash([5,4]))}}}if(o.restore(),!a)return;let d=205;for(let f=-60;f<=60;f+=15){let x=Math.sin(f*Fi),g=Math.cos(f*Fi),v=d+(f%30===0?10:5);r.line(i+d*x,n-d*g,i+v*x,n-v*g,pi,3.1),r.line(i+d*x,n-d*g,i+v*x,n-v*g,Ve,1.5)}let m=xe(-e.bank,-1.05,1.05);o.save(),o.translate(i,n),o.rotate(m),r.poly([-6,-d+14,0,-d+2,6,-d+14],Ve,pi),o.restore()}function Td(r,e,t,i,n,s,a=5200){let o=r.c,l=e.player,c=s/a;if(o.save(),o.translate(i,n),r.dot(0,0,s+4,"#061525d9"),r.arc(0,0,s+3,"#a8d3e483",1),o.beginPath(),o.arc(0,0,s,0,rt),o.clip(),o.save(),o.rotate(-l.heading),t?.naturalWidth){let d=Xu*c;o.globalAlpha=.42,o.drawImage(t,-d/2-l.pos.x*c,-d/2-l.pos.z*c,d,d),o.globalAlpha=1}r.text("N",0,-s+13,14,Ge,"center",2);for(let d=0;d<36;d++){let m=d*rt/36,f=Math.sin(m),x=Math.cos(m),g=s-(d%9===0?9:4);r.line(f*g,x*g,f*s,x*s,ld,1.35)}o.restore(),r.poly([0,0,-s*.51,-s,s*.51,-s],"#76fff10f");for(let d of[-1,1])r.line(0,0,d*s*.51,-s,"#9fdcd76b",1);r.arc(0,0,s*.5,"#a5ece15c",1),r.arc(0,0,s*.2,"#a5ece14d",1),r.line(-s,0,s,0,"#b3edd85e",1),r.line(0,-s,0,s,"#b3edd85e",1);let h=Math.sin(l.heading),u=Math.cos(l.heading);function p(d,m,f,x,g=!1){let v=(d.x-l.pos.x)*c,_=(d.z-l.pos.z)*c,S=Math.hypot(v,_),T=Math.min(1,(s-7)/Math.max(1,S)),y=T*(v*u+_*h),E=T*(-v*h+_*u);g&&r.arc(y,E,9.3,m,1.75),x!=null?r.fighter(y,E,f,m,x-l.heading):r.dot(y,E,f,m)}for(let d of e.missiles)p(d.pos,d.friendly?Ve:zi,3.25);for(let d of e.enemies)d.alive&&p(d.pos,e.target===d?Lt:"#ff6643",.71,d.heading,e.target===d);r.fighter(0,0,.92,Ve),o.restore(),r.pill((a/1e3).toFixed(1)+" km",i,n+s,12,Ge,yt,60)}function wd(r,e,t,i,n=!1){let s=n?205:231,a=n?107:133,o=t-s;r.panel(o,i-a,s,a,yt,11);let l=e.hp<=28?zi:e.hp<=53?Lt:Ve,c=e.jam?zi:e.heat>.72?Lt:Ve;r.rect(o+13,i-a+14,3,19,l),r.text("ARMOR",o+24,i-a+24,15,Ge),r.text(e.hp+"%",t-16,i-a+24,19,l,"right");let h=s-31;for(let d=0;d<20;d++){let m=o+16+d*(h/20);r.rect(m,i-a+40,h/20-1.7,6,d<e.hp*.2?l:"#355367")}let u=i-a+66;r.text("MSL",o+16,u,15,Ge);let p=xe(e.ammo,0,8);for(let d=0;d<8;d++){let m=o+67+d*(h-96)/8;r.poly([m,u+6,m+3,u-5,m+6,u-8,m+8,u-5,m+5,u+6],d<p?Ve:"#3a566d")}r.text(It(p),t-16,u+1,20,e.ammo?Ve:zi,"right"),r.text("GUN",o+16,u+24,15,Ge),r.rect(o+68,u+20,h-102,6,"#3a566d"),r.rect(o+68,u+20,(h-102)*e.heat,6,c),r.text(e.jam?"HOT":Math.round(e.heat*100)+"%",t-16,u+24,14,c,"right"),n||(r.text("FLR",o+16,u+48,15,Ge),r.rect(o+68,u+44,h-102,5,"#3a566d"),r.rect(o+68,u+44,(h-102)*(1-e.flareWait/fc),5,e.flareWait?Lt:Ve),r.text(e.flareWait?e.flareWait.toFixed(1)+"s":"RDY",t-16,u+48,14,e.flareWait?Lt:Ve,"right"))}var Ad=new b,br=new b,Av=new b,Ev="#ff6044",gc="#ffe25c";var Fm=Math.PI*.5;function Ra(r,e,t,i){br.copy(r).applyMatrix4(e.matrixWorldInverse),Ad.copy(r).project(e);let n=(.5+.5*Ad.x)*t,s=(.5-.5*Ad.y)*i,a=Math.abs(br.x)+Math.abs(br.y)<.01&&br.z>0?Math.PI:Math.atan2(br.x,br.y);return{x:n,y:s,angle:a,on:br.z<-.2&&n>34&&n<t-34&&s>63&&s<i-72}}function Om(r,e,t,i,n,s=2){for(let a of[-1,1])for(let o of[-1,1]){let l=e+a*i,c=t+o*i,h=[e+i*.47*a,c,l,c,l,t+i*.47*o];r.linePath(h,pi,s+2.5),r.linePath(h,n,s)}}function zm(r,e,t,i,n,s){let a=r.c;a.save(),a.translate(e,t),a.rotate(i);let o=s?1:.65;a.scale(o,o),r.poly([0,-15,10,7,0,2,-10,7],n,pi,2.25),s&&r.linePath([-8,11,0,7,8,11],n,2.33),a.restore()}function Bm(r,e,t,i,n,s,a,o){let{x:l,y:c,on:h,angle:u}=Ra(e.pos,i,n,s),p=e===t.target,d=p&&t.locked,m=d?gc:p?Ge:e.leader?Lt:Ev,f=e.range<1e4?Math.round(e.range)+" m":(e.range/1e3).toFixed(1)+" km",x=o&&c>s*.685;if(!h||x||c<141&&Math.abs(l-n/2)<155){let _=n/2+Math.sin(u)*(p?n*.32:n*.338),S=Math.max(160,o?s*(.425-.228*Math.cos(u)):s*.467-Math.cos(u)*(p?s*.333:s*.367));zm(r,_,S,u,m,p),p&&r.pill(f,_,S+(Math.cos(u)<-.3?-31:31),a?18:14,Ge);return}let g=e.range>1?i.projectionMatrix.elements[5]*s*5/e.range:30,v=xe(g,p?20:12,48);if(p){d?(r.arc(l,c,v+5.7,pi,4.5),r.arc(l,c,v+5.7,gc,2.15)):t.lockTime>0&&(r.arc(l,c,v+5.7,pi,4),r.arc(l,c,v+5.7,Lt,2.8,-Fm,t.lockTime*rt-Fm)),Om(r,l,c,v,m,2.46);let _=e.tracked?"\u8FFD\u5C3E\u4E2D":t.blocked?"\u906E\u853D":d?e.leader?"ACE  LOCK":"LOCK":e.leader?"ACE":"TGT "+It(e.id),y=Math.abs(c-s*.47)<129&&Math.abs(l-n*.5)>148&&l>n*.5||l>n-160?-1:1,E=l+y*(v+(a?63:53)),D=xe(E,60,n-60),L=xe(c,Math.abs(D-n*.5)<193?166:134,o?s*.671-41:s-143),I=a?18:14,B=a?90:69;r.pill(_,D,L-I*.82,I,d?Sm:m,d?gc:yt,B),r.pill(f,D,L+I*.85,I,Ge,yt,B),(e.hp<e.maxHp||e.leader)&&(r.rect(D-B*.5,L+I*1.72,B,4,pi),r.rect(D-B*.5,L+I*1.72,B*Math.max(0,e.hp/e.maxHp),4,m)),Sd(e)&&(e.range>Md?r.pill("FLR \u88C5\u5099",D,L+I*3,I-1,Ge,"#983f25ea",B):r.pill("\u63A5\u8FD1\u6210\u529F",D,L+I*3,I-1,Ve,yt,B))}else Om(r,l,c,v,m,1.94),a||r.text(e.leader?"ACE":It(e.id),l,c-v-11,13,m,"center",3)}function Cv(r,e,t,i){let n=i.gunReady?gc:Ve;for(let[s,a]of[[pi,3.25],[n,1.65]]){for(let o of[-1,1])r.line(e+o*9,t,e+o*29,t,s,a),r.line(e+o*9,t,e+o*9,t+3.6,s,a);r.line(e,t-8,e,t-17,s,a),r.dot(e,t,a+.34,s)}if(i.hitMark>0)for(let s of[-1,1])for(let a of[-1,1])r.line(e+s*10,t+a*10,e+s*22,t+a*22,Ge,3)}function km(r,e,t,i,n,s,a,o=!1){let l=e.player,c=Ra(Av.copy(l.pos).addScaledVector(l.forward,1450),t,i,n),h=e.target;if(e.inRange&&!e.blocked&&h?.alive&&h.range<2110&&a<2){let u=Ra(e.pip,t,i,n),p=Ra(h.pos,t,i,n);u.on&&p.on&&Math.hypot(u.x-p.x,u.y-p.y)>24&&(r.c.setLineDash([4,5]),r.line(p.x,p.y,u.x,u.y,"#e2fff7b3",1.44),r.c.setLineDash([]),r.arc(u.x,u.y,8,pi,3.9),r.arc(u.x,u.y,8,e.gunReady?Lt:Ve,1.93),r.dot(u.x,u.y,2,Ve))}c.on&&a<2&&Cv(r,c.x,c.y,e);for(let u of e.enemies)u.alive&&u!==h&&Bm(r,u,e,t,i,n,s,o);h?.alive&&Bm(r,h,e,t,i,n,s,o);for(let u of e.missiles){if(u.friendly||u.lured)continue;let p=Ra(u.pos,t,i,n);p.on&&p.y>132&&(!o||p.y<n*.68)?r.poly([p.x,p.y-13,p.x+13,p.y,p.x,p.y+13,p.x-13,p.y],null,zi,2.5):zm(r,i/2+Math.sin(p.angle)*i*.19,n*.44-Math.cos(p.angle)*n*.206,p.angle,zi,!0)}return c}var vc=class{constructor(e){this.canvas=e,this.g=new lc(e.getContext("2d")),this.chart=new Image,this.chart.src="./assets/chart.png",this.reset()}resize(e,t){let i=Math.min(devicePixelRatio,1.7,2200/e),n=e/t<1.08?Math.min(e/664,t/690):Math.min(e/1366,t/768);this.w=e/n,this.h=t/n;let s=this.canvas;s.width=Math.ceil(e*i),s.height=Math.ceil(t*i);let a=this.g.c;a.setTransform(s.width/this.w,0,0,s.height/this.h,0,0),a.lineJoin="round";let o=a.createRadialGradient(this.w/2,this.h/2,this.h*.32,this.w/2,this.h/2,Math.hypot(this.w,this.h)*.5);o.addColorStop(0,"#06142500"),o.addColorStop(.72,"#06142516"),o.addColorStop(1,"#020c1e63"),this.vignette=o;let l=a.createRadialGradient(this.w/2,this.h/2,this.h*.26,this.w/2,this.h/2,Math.hypot(this.w,this.h)*.5);l.addColorStop(0,"#ff522800"),l.addColorStop(.7,"#ff331c40"),l.addColorStop(1,"#f83212c2"),this.flash=l}reset(){this.announcement=null,this.radio=null,this.demoLines=-1}clear(){this.g.c.clearRect(0,0,this.w+1,this.h+1)}announce(e,t,i=Ve,n=1.8){this.announcement={title:t,color:i,end:e+n}}say(e,t,i=3.5,n=1,s="\u7BA1\u5236"){t&&(this.radio?.end>e&&this.radio.priority>n||(this.radio={text:t,speaker:s,priority:n,end:e+i}))}event(e,t){let i=e.time;switch(e.type){case"launch":this.say(i,"\u30DF\u30B5\u30A4\u30EB\u767A\u5C04\u3002\u547D\u4E2D\u3092\u78BA\u8A8D\u3059\u308B\u307E\u3067\u6B21\u306E\u76EE\u6A19\u3092\u63A2\u3059\u3002",2.7,1,"Astra 63");break;case"kill":{let n=e.value?"   +"+e.value:"",s=e.target.leader?"\u968A\u9577\u6A5F\u3092\u6483\u589C":e.combo>1?e.combo+" \u9023\u7D9A\u6483\u589C":"\u6575\u6A5F\u6483\u589C";this.announce(i,s+n,Lt,1.73),t.remaining>0&&this.say(i,"\u6483\u589C\u3092\u78BA\u8A8D\u3002\u6B8B\u308A "+t.remaining+" \u6A5F\u3002",2.45,2);break}case"overheat":this.say(i,"\u6A5F\u9283\u304C\u904E\u71B1\u3002\u51B7\u5374\u4E2D\u306F\u30DF\u30B5\u30A4\u30EB\u3092\u4F7F\u304A\u3046\u3002",3.1,2);break;case"empty":this.announce(i,"\u30DF\u30B5\u30A4\u30EB\u6B8B\u5F3E\u306A\u3057",Lt);break;case"evade":this.announce(i,"\u8A98\u5C0E\u5F3E\u3092\u56DE\u907F",Ve),this.say(i,"\u56DE\u907F\u6210\u529F\u3002\u6B21\u306E\u76EE\u6A19\u3092\u8FFD\u3048\u3002",1.86,4);break;case"counter":this.announce(i,"\u6575\u6A5F\u304C\u30D5\u30EC\u30A2\u3092\u653E\u51FA",Lt,1.7),this.say(i,"\u8A98\u5C0E\u5F3E\u3092\u304B\u308F\u3055\u308C\u305F\u3002\u6A5F\u9283\u3067\u8FFD\u6483\u3059\u308B\u304B\u3001\u518D\u30ED\u30C3\u30AF\u3092\u72D9\u3048\u3002",3.16,3);break;case"incoming":this.say(i,"\u6575\u304C\u8A98\u5C0E\u5F3E\u3092\u767A\u5C04\uFF01\u3000\u30D5\u30EC\u30A2\u3067\u304B\u308F\u305B\u3002",2.54,4);break;case"damage":t.player.hp<32&&this.say(i,"\u6A5F\u4F53\u640D\u50B7\u3002\u65CB\u56DE\u3057\u3066\u6575\u306E\u5C04\u7DDA\u3092\u5916\u305B\u3002",3,3);break;case"turn":this.say(i,"\u4F5C\u6226\u7A7A\u57DF\u3078\u5FA9\u5E30\u3059\u308B\u3002\u64CD\u7E26\u3092\u4E00\u6642\u7684\u306B\u5F15\u304D\u53D7\u3051\u308B\u3002",3.3,3);break;case"acquire":this.announce(i,"\u7167\u6E96\u3092\u6575\u306B\u5408\u308F\u305B\u3066\u30ED\u30C3\u30AF",Ge,1.1);break}}score(e,t,i){let n=this.g,s=e.mission,a="M "+s.id;n.panel(t,i,244,71,yt,8),n.rect(t+1,i+10,3,50,Ve),n.text(a,t+15,i+20,16,Ve);let o=s.title;n.text(o,t+73,i+19,16,Ge,"left",0,700,cc,160),n.text("SCORE",t+15,i+49,13,Mm),n.text(It(e.score,6),t+72,i+50,23,Ge),n.fighter(t+174,i+48,.97,zi,.95),n.text("\xD7 "+e.remaining,t+189,i+50,20,Ge)}caption(e,t,i,n,s){let a=this.g,o=this.radio?.end>s?this.radio:null;if(t.demo){let l=Math.floor(s/4.8);if(l!==this.demoLines){this.demoLines=l;let c=e.target,h;l?e.threat?h="\u6575\u306B\u72D9\u308F\u308C\u3066\u3044\u307E\u3059\u3002\u65CB\u56DE\u3057\u3066\u5C04\u7DDA\u3092\u5916\u3057\u307E\u3059\u3002":Math.abs(e.player.bank)>.74?h="\u6A5F\u4F53\u3092\u50BE\u3051\u3066\u65CB\u56DE\u3002\u77E2\u5370\u306E\u5148\u306B\u6B21\u306E\u76EE\u6A19\u304C\u3044\u307E\u3059\u3002":c?.range<970?h="\u8FD1\u8DDD\u96E2\u3067\u306F\u6A5F\u9283\u304C\u6709\u52B9\u3067\u3059\u3002\u5C0F\u3055\u306A\u4E38\u304C\u898B\u8D8A\u3057\u7167\u6E96\u3067\u3059\u3002":e.locked?h="\u30ED\u30C3\u30AF\u5B8C\u4E86\u3002F \u3067\u8FFD\u5C3E\u30DF\u30B5\u30A4\u30EB\u3092\u767A\u5C04\u3067\u304D\u307E\u3059\u3002":h=["R \u3092\u62BC\u3057\u3066\u3044\u308B\u9593\u3001\u9078\u3093\u3060\u76EE\u6A19\u3092\u8FFD\u3044\u304B\u3051\u307E\u3059\u3002","\u5DE6\u4E0B\u306E\u30EC\u30FC\u30C0\u30FC\u3067\u3001\u80CC\u5F8C\u306E\u6575\u3082\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002","V \u3067\u30B3\u30C3\u30AF\u30D4\u30C3\u30C8\u3068\u5F8C\u65B9\u8996\u70B9\u3092\u5207\u308A\u66FF\u3048\u307E\u3059\u3002","\u6575\u306F\u9AD8\u5EA6\u3092\u5909\u3048\u3066\u63A5\u8FD1\u3057\u307E\u3059\u3002\u6A5F\u9996\u3092\u5411\u3051\u7D9A\u3051\u307E\u3057\u3087\u3046\u3002"][l%4]:h=e.mission.radio,this.say(s,h,4.36,0,l?"\u89E3\u8AAC":"\u7BA1\u5236"),o=this.radio}}if(!t.demo&&!o&&s<5.4&&(o={text:e.mission.radio,speaker:"\u7BA1\u5236"}),o){let l=xe(o.text.length*16.45+107,365,704),c=i-l/2;a.panel(c,n-21,l,43,yt,7),a.text(o.speaker,c+15,n,14,Ve,"left",0,700,cc,71),a.rect(c+86,n-9,1.5,18,"#a3ebff66"),a.text(o.text,c+101,n,16,Ge,"left",0,600,cc,l-116)}else if(!t.demo&&t.hints&&e.mission.count){let l=t.pad?"\u8FFD\u5C3E\u3092\u9577\u62BC\u3057\u3067\u6575\u3092\u8FFD\u3044\u3001\u7167\u6E96\u304C\u9EC4\u8272\u306B\u5909\u308F\u3063\u305F\u3089\u30DF\u30B5\u30A4\u30EB\u3092\u767A\u5C04":"R \u8FFD\u5C3E     Space \u6A5F\u9283     F \u30DF\u30B5\u30A4\u30EB     C \u30D5\u30EC\u30A2";a.pill(l,i,n+6,14,Ge,"#0014239e")}}warning(e,t,i,n,s){let a=this.g,o=e.player,l=Math.sin(s*16)>0,c="";if(o.turning)c="\u4F5C\u6226\u7A7A\u57DF\u3078\u81EA\u52D5\u5FA9\u5E30\u4E2D";else if(e.incoming&&!e.incoming.lured){let h=o.flareWait?"\u65CB\u56DE\u56DE\u907F":t.pad?"\u30D5\u30EC\u30A2":"C  \u30D5\u30EC\u30A2";c="\u30DF\u30B5\u30A4\u30EB\u63A5\u8FD1   "+Math.round(e.incoming.distance)+" m    "+h}else o.autoPull?c="\u5730\u8868\u63A5\u8FD1   \u81EA\u52D5\u5F15\u304D\u8D77\u3053\u3057":o.low?c="PULL UP   \u5F15\u304D\u8D77\u3053\u305B":o.stall?c="STALL   \u52A0\u901F\u305B\u3088":o.outside?c="\u4F5C\u6226\u7A7A\u57DF\u306E\u5883\u754C\u306B\u63A5\u8FD1":o.jam&&(c="\u6A5F\u9283\u51B7\u5374\u4E2D");if(c)a.pill(c,i,n,t.compact?21:17,Ge,l?"#cb321af2":"#a12718e5",220);else if(this.announcement?.end>s){let h=this.announcement;a.pill(h.title,i,n,19,h.color,yt,180)}else t.showFollow&&e.frameInput.follow&&e.target?.alive&&a.pill("\u8FFD\u5C3E\u30A2\u30B7\u30B9\u30C8",i,n,14,Ve,yt,124);e.threat&&!e.incoming&&a.pill("\u6575\u6A5F\u304C\u7167\u6E96\u4E2D",i,n+33,t.compact?19:13,"#ffdb9b","#572516dc",123)}draw(e,t,i={}){let{w:n,h:s,g:a}=this,o=i.time??e.time,l=e.player,c=t.view.camera,h=n*.5,u=s*.46;if(this.clear(),a.rect(0,0,n,s,this.vignette),e.hitFlash&&(a.c.globalAlpha=e.hitFlash,a.rect(0,0,n,s,this.flash),a.c.globalAlpha=1),i.hide)return;let p=t.cockpit>.5,d=i.compact,m=Math.min(49,n*.032);if(d)a.pill((i.demo?"DEMO   ":"M"+e.mission.id+"   ")+It(e.score,6)+"    \u6B8B\u308A "+e.remaining+" \u6A5F",m+154,54,21,Ge,yt,300),a.pill("HP "+l.hp+"     MSL "+l.ammo+"     FLR "+(l.flareWait?l.flareWait.toFixed(1):"RDY"),h,s-42,21,Ge,yt,344);else{this.score(e,m,31);let f=n-m-116*(n/innerWidth);i.narrow||(i.demo?(a.pill("DEMO   \u81EA\u52D5\u64CD\u7E26",f-81,52,16,Ve,yt,160),a.pill("\u64CD\u7E26\u64CD\u4F5C\u3067\u53C2\u52A0",f-81,91,14,Ge,yt,160)):(a.panel(f-148,31,148,40,yt,6),a.text("TIME",f-134,52,14,Ve),a.text(Ll(o),f-16,53,22,Ge,"right"))),Um(a,l,h,46),t.mode<2&&!i.rear&&Nm(a,l,c,h,p?s*.5:u,s,p)}if(!i.rear&&t.mode<2){let f=d?n*.32:p?298:Math.min(n*.255,399),x=d?s*.343:p?s*.5:u;bd(a,l,h-f,x,-1,d),bd(a,l,h+f,x,1,d)}i.rear?a.pill("\u5F8C\u65B9\u78BA\u8A8D",h,121,16,Ge):km(a,e,c,n,s,d,t.mode,p),d||(p?Dm(a,e,n,s,this.chart,i.radar||5e3):(Td(a,e,this.chart,m+89,s-135,86,i.radar||5e3),wd(a,l,n-m,s-48))),d||this.caption(e,i,h,p?s*.759:s-56,o),this.warning(e,i,h,i.rear?166:d?s*.16:99,o),i.fps&&a.pill(Math.round(i.fps)+" FPS",n-m-36,116,13,Ge)}};var xc=[{id:"01",title:"\u7FA4\u9752\u306E\u6D77\u5CE1",call:"BLUE STRAIT",zone:"\u51EA\u5CF6\u6D77\u5CE1",sky:0,count:3,start:[0,1520,4820,0],approach:0,pace:.75,tip:"\u6B63\u9762\u306E\u6575\u3092\u7D041\u79D2\u9593\u3068\u3089\u3048\u3001\u7167\u6E96\u304C\u6A59\u8272\u306B\u5909\u308F\u3063\u305F\u3089 F \u3067\u767A\u5C04\u3002",radio:"\u3053\u3061\u3089\u7BA1\u5236\u3002\u6D77\u5CE1\u306E\u5317\u306B\u6575\u7DE8\u968A\u3092\u78BA\u8A8D\u3002\u30A2\u30B9\u30C8\u30E963\u3001\u8FCE\u6483\u3092\u8A31\u53EF\u3059\u308B\u3002"},{id:"02",title:"\u5915\u6620\u3048\u306E\u8FFD\u6483",call:"LAST LIGHT",zone:"\u897F\u5CAC\u6C96",sky:1,count:4,start:[-9580,1840,7390,350],approach:1,pace:.91,tip:"\u6575\u306E\u30DF\u30B5\u30A4\u30EB\u306B\u6CE8\u610F\u3002\u63A5\u8FD1\u8B66\u5831\u304C\u51FA\u305F\u3089 C \u3067\u30D5\u30EC\u30A2\u3092\u653E\u3061\u3001\u65CB\u56DE\u3057\u3088\u3046\u3002",radio:"\u897F\u306E\u6D77\u4E0A\u306B4\u6A5F\u3002\u6575\u306F\u8A98\u5C0E\u5F3E\u3092\u88C5\u5099\u3057\u3066\u3044\u308B\u3002\u30D5\u30EC\u30A2\u3092\u6E96\u5099\u305B\u3088\u3002"},{id:"03",title:"\u5D50\u306E\u56DE\u5ECA",call:"SQUALL LINE",zone:"\u6771\u96F2\u8AF8\u5CF6",sky:2,count:5,start:[5900,1970,1910,25],approach:2,pace:1.055,tip:"T \u3067\u76EE\u6A19\u3092\u5207\u308A\u66FF\u3048\u3001R \u3092\u62BC\u3057\u7D9A\u3051\u3066\u8FFD\u5C3E\u3002\u5C71\u8D8A\u3057\u306E\u6575\u306B\u306F\u30ED\u30C3\u30AF\u3067\u304D\u306A\u3044\u3002",radio:"FLR \u88C5\u5099\u6A5F\u3092\u78BA\u8A8D\u30021 km \u4EE5\u5185\u306B\u8FD1\u3065\u304D\u3001\u30D5\u30EC\u30A2\u3092\u5C01\u3058\u308D\u3002"},{id:"04",title:"\u6681\u306E\u6C7A\u6226",call:"FIRST LIGHT",zone:"\u767D\u5DBA\u706B\u5C71",sky:3,count:6,start:[-1240,2730,-10650,222],approach:3,pace:1.16,tip:"\u968A\u9577\u6A5F\u306F\u8010\u4E45\u304C\u9AD8\u3044\u3002FLR \u88C5\u5099\u306E\u6575\u306B\u306F 1 km \u4EE5\u5185\u304B\u3089\u767A\u5C04\u3057\u3088\u3046\u3002",radio:"\u3053\u308C\u304C\u6700\u5F8C\u306E\u7DE8\u968A\u3060\u3002\u968A\u9577\u6A5F\u306E\u65CB\u56DE\u306F\u92ED\u3044\u3002\u30A2\u30B9\u30C8\u30E963\u3001\u7A7A\u3092\u53D6\u308A\u623B\u305B\u3002"}],Gm=[{name:"\u30A4\u30FC\u30B8\u30FC",en:"EASY",skill:.76,damage:.56,spread:1.4,lock:.79,cone:.39,gun:.089,score:.8},{name:"\u30CE\u30FC\u30DE\u30EB",en:"NORMAL",skill:1,damage:1,spread:1,lock:1.04,cone:.31,gun:.058,score:1},{name:"\u30CF\u30FC\u30C9",en:"HARD",skill:1.25,damage:1.35,spread:.73,lock:1.18,cone:.28,gun:.032,score:1.32}],Rv=[[[0,0,2480,171],[3010,162,3140,110],[-4110,-155,1605,259],[1440,287,3300,210],[-2040,320,2920,112],[2030,-210,1810,238],[-2160,-160,920,106],[2680,504,-230,278]],[[-180,30,1520,39],[483,130,1960,-65],[-4140,-150,-2980,48],[5240,510,-2120,312]],[[144,30,2680,155],[-1764,-211,4280,80],[3610,245,3290,290],[-4680,512,-2410,57],[5040,-340,-3280,313],[-1970,-263,-2920,31],[4080,288,-2020,302],[0,510,5370,168]],[[-142,85,2030,136],[-2473,560,3850,33],[1909,180,4560,215],[4580,-312,-1210,252],[-4170,-395,-1790,25],[1020,774,-6740,349]]];function Vm(r,e){let[t,i,n,s]=r.start,a=s*Fi,o=Math.cos(a),l=Math.sin(a);return Rv[r.approach].slice(0,r.count).map(([c,h,u,p],d)=>{let m=t+o*c+l*u,f=n+l*c-o*u;return{id:d+1,x:m,z:f,y:Math.max(i+h,e.at(m,f)+522),heading:(p+s)*Fi,leader:r.approach===3&&d===r.count-1}})}var Pv=new b,Iv=new b,Ed=new b,Lv=new b(0,1,0);function Hm(r,e){let{id:t,x:i,y:n,z:s,heading:a,leader:o}=e,l=pc(t,i,n,s,a,158+r.random()*47),c=r.config.difficulty,h=r.mission.approach,u=r.mission.pace*r.difficulty.skill*(o?1.24:1),p=o||c===2&&(t%2===1||h>1&&t===2)||c===1&&(h===1&&t===2||h===2&&t%3===2||h===3&&t%2===1),d=r.mission.approach===1&&t<=2?3.8+t:1.7+t*.46;return Object.assign(l,{leader:o,skill:u,style:t%3,ammo:o?3:1,range:0,facing:0,tracked:0,counter:p?1:0,decoyTime:0,hp:o?172:100,maxHp:o?172:100,fireWait:2.82+r.random()*1.65,launchWait:4.31+r.random()*2.12,salvo:0,side:t%2?-1:1,phase:"merge",clock:d,evade:new b,initial:l.forward.clone(),cool:0,radar:!1,pattern:r.random()*rt,age:0}),l}function Dv(r,e){let t=r.random()>.5?1:-1;e.phase="break",e.clock=2.45+r.random()*1.84,e.cool=e.clock+1.84,e.evade.crossVectors(e.forward,Lv).multiplyScalar(t),e.evade.addScaledVector(e.forward,.38),e.evade.y=.25+r.random()*.28,e.evade.normalize()}function Uv(r,e,t,i){let n=r.player;if(e.clock<=0&&e.phase!=="hunt"&&(e.phase="hunt",e.clock=7.5+r.random()*6),e.cool<=0&&(e.range<422||e.tracked&&e.range<1310&&e.leader||e.decoyTime>1.83)&&Dv(r,e),e.phase==="merge")t.copy(e.initial),t.y=Math.sin(r.time*.91+e.pattern)*.076;else if(e.phase==="break")t.copy(e.evade);else{let c=Math.sin(e.age*1.17+e.pattern);if(t.subVectors(n.pos,e.pos),t.addScaledVector(n.velocity,xe(e.range/680,0,1.94)*(.65+.16*c)),e.range>1450&&e.style!==0){let h=e.style===1?1:-1;t.addScaledVector(n.right,h*Math.min(1430,e.range*.33)),t.y+=e.style===1?-347:721,e.range>2900&&e.style===1&&t.addScaledVector(n.forward,-860)}(e.clock<1.8||e.tracked>0)&&(t.addScaledVector(e.right,c*xe(e.range*.4,99,710)),t.y+=Math.cos(e.age*1.3)*185),e.clock<=0&&(e.clock=6.4+r.random()*3.6),t.lengthSq()>.1?t.normalize():t.copy(e.forward)}e.pos.y>5550&&(t.y-=.75);let s=r.terrain,a=0;for(let c=1;c<=4;c++){let h=c*e.speed*.79,u=s.at(e.pos.x+e.forward.x*h,e.pos.z+e.forward.z*h);a=Math.max(a,u)}(a>e.pos.y-385||e.agl<395)&&(t.y=Math.max(t.y,xe((a+560-e.pos.y)/445,.12,1.86))),t.normalize();let o=(.393+.144*e.skill)*(e.phase==="break"?1.33:1)*xe(e.skill,.69,1.39);dc(e,t,o,i,1.25);let l=(e.phase==="break"?226:e.range>1900?202:e.range<620?158:176)+(e.leader?16:0)+Math.sin(e.age*.49+e.pattern)*12;e.throttle=xe((l-e.speed)/40,0,1),e.speed=tn(e.speed,l,1.28,i)}function Nv(r,e,t){let i=r.player;if(e.fireWait-=t,e.launchWait-=t,e.radar=!1,e.phase==="break"||e.range>3430||e.range<220||!i.alive)return;let n=Iv.subVectors(i.pos,e.pos).normalize().dot(e.forward);if(n<.798||!xd(r.terrain,e.pos,i.pos))return;let s=n>.927&&e.range<2690;if(s&&(r.threat=!0,e.radar=!0),e.ammo>0&&r.rockets&&r.hostileWait<=0&&e.launchWait<=0&&s&&e.range>817){yd(r,e,i),e.launchWait=18;return}e.range>1530||e.fireWait>0||(e.salvo===0&&(e.salvo=3+Math.floor(r.random()*3)),vd(e.pos,i,814,Ed).sub(e.pos).normalize(),!(Ed.dot(e.forward)<.82)&&(_d(r,e,Ed,814,e.leader?7:5.5,.031/e.skill*r.difficulty.spread),e.salvo--,e.fireWait=e.salvo===0?(1.91+r.random()*.65)/e.skill:.166))}function Wm(r,e,t){e.age+=t,e.clock-=t,e.cool-=t,e.decoyTime=Math.max(0,e.decoyTime-t),Uv(r,e,Pv,t),fd(e,r.terrain,t,7.6),e.agl<138&&(e.pos.y+=138-e.agl,e.path.y=Math.max(.21,e.path.y),e.path.normalize()),Nv(r,e,t)}function Xm(r){let e=r.player,t=r.target,i=t&&t.range>497&&t.range<3820&&t.tracked===0,n=r.gunReady&&t?.range<858&&e.heat<.84&&t.tracked===0&&r.time>2.36,s=r.time>2.41&&r.time-r.demoShot>7.7&&i&&r.locked;return s&&(r.demoShot=r.time),{pitch:0,roll:0,yaw:0,follow:r.time>1.27,gun:!!n,missile:!!s,throttle:t?t.range>2350&&e.speed<271?1:t.range<782&&e.speed>157?-.81:e.speed<181?.62:0:0,flare:!!r.incoming&&r.incoming.distance<887&&!e.flareWait}}var qm=90,Ft=1/qm,jm=Object.freeze({pitch:0,roll:0,yaw:0,throttle:0,follow:!1,gun:!1,missile:!1,flare:!1,cycle:!1,level:!1}),Fv=["missile","flare","cycle"];function ms(r={}){let e={};for(let t of["pitch","roll","yaw","throttle"])e[t]=Math.round(xe(Number(r[t])||0,-1,1)*127)/127;for(let t of["follow","gun","missile","flare","cycle","level"])e[t]=!!r[t];return e}var Tr=class{constructor(e,t={},i=()=>{}){let n=this.config={stage:0,difficulty:1,assist:0,paint:0,seed:90071,hp:100,baseScore:0,baseKills:0,...t};this.terrain=e,this.random=kt(n.seed),this.onEvent=i,this.mission=xc[n.stage],this.difficulty=Gm[n.difficulty],this.assist=n.assist,this.time=this.ticks=this.serial=0,this.frameInput=jm,this.pressed={},this.bullets=[],this.missiles=[],this.pip=new b,this.target=null,this.lockTime=this.manualLock=0,this.locked=this.blocked=this.inRange=this.gunReady=!1,this.combo=this.bestCombo=this.comboTime=0,this.result=null,this.threat=!1,this.hostileWait=5.6,this.incoming=null,this.caution=0,this.shake=0,this.hitFlash=0,this.hitMark=0,this.demoShot=-10,this.sonicAt=-10,this.rockets=n.stage>0,this.stats={kills:0,hits:0,rounds:0,fired:0,missileHits:0,flares:0,damage:0,gunKills:0,decoys:0,evades:0},this.score=n.baseScore;let[s,a,o,l]=this.mission.start,c=this.player=pc(0,s,a,o,l*Fi,196);this.centre=new b(s*.83,a,o*.74),Object.assign(c,{hp:n.hp,heat:0,jam:!1,fireWait:0,ammo:mc,trigger:0,launchWait:0,flareWait:0,side:1,agl:a-e.at(s,o)}),this.enemies=Vm(this.mission,e).map(h=>Hm(this,h)),this.remaining=this.enemies.length,Ca(this,!1,0)}emit(e,t={}){this.onEvent({type:e,time:this.time,...t},this)}damage(e,t,i){if(!e.alive||this.result)return;let n=e===this.player;n&&i!=="ground"&&(t=Math.round(t*this.difficulty.damage));let s=Math.min(e.hp,t);if(e.hp-=s,n?(this.stats.damage+=s,this.hitFlash=1,this.shake=i==="missile"?1:.52,this.emit("damage",{weapon:i,loss:s})):(this.hitMark=.19,this.emit("hit",{target:e,weapon:i,loss:s})),!(e.hp>0))if(e.alive=!1,n)this.emit("destroyed",{target:e,weapon:i}),this.finish(i==="ground"?"ground":"down");else{this.remaining--,this.stats.kills++,i==="gun"&&this.stats.gunKills++,this.combo=this.comboTime>0?this.combo+1:1,this.bestCombo=Math.max(this.bestCombo,this.combo),this.comboTime=7;let a=(i==="gun"?1450:1e3)+(e.leader?1e3:0)+Math.min(4,this.combo-1)*150,o=Math.round(a*this.difficulty.score);this.score+=o,this.emit("kill",{target:e,weapon:i,value:o,combo:this.combo}),this.remaining||this.finish("clear")}}finish(e){if(this.result)return;let t=0,i=e==="clear";i&&(t=Math.round((this.player.hp*6+Math.max(0,1350-this.time*8))*this.difficulty.score),this.score+=t);let n=Math.min(18,this.stats.gunKills*6)+Math.min(15,Math.max(0,this.bestCombo-1)*5)+this.stats.evades*3,s=Math.max(0,this.stats.fired-this.stats.missileHits),a=89-this.stats.damage*.58-Math.max(0,this.time-6*this.mission.count)*.29+n-s*2.5,o=i?a>=100?"S":a>=78?"A":a>=55?"B":"C":"";this.result={reason:e,won:i,grade:o,time:this.time,score:this.score,kills:this.config.baseKills+this.stats.kills,subtotal:this.score-this.config.baseScore,bonus:t,hp:this.player.hp,combo:this.bestCombo,stats:{...this.stats}},this.emit("finish",{result:this.result})}step(e=jm){if(this.result)return;let t=this.player;this.ticks++,this.time=this.ticks/qm;for(let c of Fv)this.pressed[c]=e[c]&&!this.frameInput[c];this.frameInput=e,this.hostileWait-=Ft,this.shake=Math.max(0,this.shake-Ft*2.94),this.hitFlash=Math.max(0,this.hitFlash-Ft*2.15),this.hitMark=Math.max(0,this.hitMark-Ft),this.caution=Math.max(0,this.caution-Ft),this.comboTime=Math.max(0,this.comboTime-Ft);let i=null;e.follow&&this.target?.alive&&(i=this.target);let n=t.low,s=t.stall,a=t.turning,o=t.speed;if(wm(t,e,Ft,this.terrain,this.assist,this.centre,i)){this.damage(t,1e3,"ground");return}!n&&t.low&&this.emit("low"),!s&&t.stall&&this.emit("stall"),!a&&t.turning&&this.emit("turn"),o<340&&t.speed>=340&&this.time-this.sonicAt>5&&(this.sonicAt=this.time,this.emit("sonic")),this.threat=!1;for(let c of this.enemies)c.alive&&Wm(this,c,Ft);Im(this,e,this.pressed,Ft),Lm(this,Ft)}};var Cd={pitchUp:"KeyS",pitchDown:"KeyW",rollLeft:"KeyA",rollRight:"KeyD",yawLeft:"KeyQ",yawRight:"KeyE",throttleUp:"ShiftLeft",throttleDown:"ControlLeft",follow:"KeyR",gun:"Space",missile:"KeyF",flare:"KeyC",cycle:"KeyT",level:"KeyL"},Ym=new Set([...Object.values(Cd),"ShiftRight","ControlRight","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyZ","KeyB","Tab"]),Zm=new Set(["KeyM","KeyV","KeyH","KeyP","Enter","Escape"]),Ov=[["W S","\u6A5F\u9996"],["A D","\u65CB\u56DE"],["R","\u8FFD\u5C3E"],["Space","\u6A5F\u9283"],["F","\u30DF\u30B5\u30A4\u30EB"],["C","\u30D5\u30EC\u30A2"],["V","\u8996\u70B9\u5207\u66FF"],["P","\u4E00\u6642\u505C\u6B62"],["Shift Ctrl","\u52A0\u6E1B\u901F"],["Q E","\u30E8\u30FC"],["T","\u76EE\u6A19\u5909\u66F4"],["L","\u6C34\u5E73\u5FA9\u5E30"],["Z","\u30BA\u30FC\u30E0"],["B","\u5F8C\u65B9\u78BA\u8A8D"],["H","\u8A08\u5668\u5207\u66FF"],["M","\u30B5\u30A6\u30F3\u30C9"]],Bv=[["\u64CD\u7E26\u687F","\u5DE6\u53F3\u3067\u65CB\u56DE\u3001\u4E0A\u4E0B\u3067\u6A5F\u9996\u64CD\u4F5C"],["\u8FFD\u5C3E","\u9577\u62BC\u3057\u3067\u6575\u306B\u6A5F\u9996\u3092\u5411\u3051\u308B"],["GUN","\u9577\u62BC\u3057\u3067\u6A5F\u9283\u3092\u9023\u5C04"],["MSL","\u30ED\u30C3\u30AF\u5F8C\u306B\u30DF\u30B5\u30A4\u30EB\u767A\u5C04"],["\u30D5\u30EC\u30A2","\u6575\u306E\u8A98\u5C0E\u5F3E\u3092\u304B\u308F\u3059"],["\u76EE\u6A19","\u8FFD\u3044\u304B\u3051\u308B\u6575\u3092\u5909\u66F4"],["\u52A0\u901F \u6E1B\u901F","\u98DB\u884C\u901F\u5EA6\u306E\u8ABF\u7BC0"],["\u8996\u70B9","\u6A5F\u5185\u3068\u5F8C\u65B9\u8996\u70B9\u3092\u5207\u66FF"]],_c=class{constructor(e){this.action=e,this.held=new Set,this.taps=new Set,this.stick=document.getElementById("stick"),this.touch=matchMedia("(pointer: coarse)").matches,this.reset();let t=Ov.map(([i,n])=>"<span>"+i.split(" ").map(s=>"<kbd>"+s+"</kbd>").join("")+n+"</span>");document.getElementById("brief").innerHTML=t.slice(0,9).join(""),document.getElementById("guide").innerHTML=this.touch?Bv.map(([i,n])=>"<span><kbd>"+i+"</kbd>"+n+"</span>").join(""):t.join(""),window.addEventListener("keydown",i=>{if(i.altKey||i.metaKey||i.isComposing)return;let n=i.code;!Zm.has(n)&&!Ym.has(n)||i.target instanceof HTMLButtonElement&&(n==="Space"||n==="Enter")||n==="Tab"&&(i.target instanceof HTMLButtonElement||document.body.dataset.screen!=="play")||(i.preventDefault(),i.repeat||this.press(n))}),window.addEventListener("keyup",i=>this.release(i.code));for(let i of document.querySelectorAll("[data-key]")){let n=i.dataset.key;i.onpointerdown=s=>{s.preventDefault(),i.setPointerCapture(s.pointerId),i.classList.add("down"),this.press(n)},i.onlostpointercapture=()=>{i.classList.remove("down"),this.release(n)}}this.stick.onpointerdown=i=>{i.preventDefault(),this.pointer==null&&(this.pointer=i.pointerId,this.stick.setPointerCapture(i.pointerId),this.action("flight"),this.stick.onpointermove(i))},this.stick.onpointermove=i=>{if(this.pointer!==i.pointerId)return;let n=this.stick.getBoundingClientRect(),s=n.width*.33,a=i.clientX-n.left-n.width/2,o=i.clientY-n.top-n.height/2,l=Math.max(s,Math.hypot(a,o));this.x=a/l,this.y=o/l,this.stick.firstElementChild.style.transform="translate("+this.x*s+"px,"+this.y*s+"px)"},this.stick.onlostpointercapture=()=>this.center()}center(){this.x=this.y=0,this.pointer=null,this.stick.firstElementChild.style.transform=""}reset(){this.held.clear(),this.taps.clear(),this.center(),document.querySelectorAll("#touch-pad .down").forEach(e=>e.classList.remove("down"))}press(e){if(Zm.has(e))return this.action(e);!Ym.has(e)||!this.action("flight")||(this.held.has(e)||this.taps.add(e),this.held.add(e))}release(e){this.held.delete(e)}down(e,t){return this.held.has(e)||this.taps.has(e)||this.held.has(t)||this.taps.has(t)}sample(){let e=ms({pitch:xe(this.y+Number(this.down("KeyS","ArrowDown"))-this.down("KeyW","ArrowUp"),-1,1),roll:xe(this.x+Number(this.down("KeyD","ArrowRight"))-this.down("KeyA","ArrowLeft"),-1,1),yaw:this.down("KeyE")-this.down("KeyQ"),throttle:this.down("ShiftLeft","ShiftRight")-this.down("ControlLeft","ControlRight"),gun:this.down("Space"),missile:this.down("KeyF"),flare:this.down("KeyC"),follow:this.down("KeyR"),cycle:this.down("KeyT","Tab"),level:this.down("KeyL")});return this.taps.clear(),e}};function Mt(r,e,t=1){let i=r.createGain();return i.gain.value=t,i.connect(e),i}function fi(r,e,t,i,n=.707){let s=r.createBiquadFilter();return s.type=t,s.frequency.value=i,s.Q.value=n,s.connect(e),s}var st=(r,e,t,i=.065)=>r.setTargetAtTime(e,t,i),Km=1e-5,yc=r=>Math.pow(r*.1,1.18),zv=r=>yc(r)*1.27;function kv(r,e){let t=new DataView(e).getUint32(0,!0),i=JSON.parse(new TextDecoder().decode(new Uint8Array(e,4,t))),n=new Int16Array(e.slice(4+t));if(i.version!==1||i.rate!==32e3)throw Error("Unsupported sound bank");let s=Object.create(null);for(let[a,[o,l]]of Object.entries(i.index)){if(l<=0||o<0||2*(l+o)>n.length)throw Error("Invalid sample range");let c=r.createBuffer(2,l,i.rate);for(let h=0;h<2;h++){let u=c.getChannelData(h);for(let p=0;p<l;p++)u[p]=n[(o+p)*2+h]/32768}s[a]=c}return s}var Mc=class{constructor(e,t,i){if(this.c=e,this.settings=t,this.active=new Set,this.duckTo=-1,this.nextUpdate=-1,this.cabin=0,this.flying=!1,i)try{this.samples=kv(e,i)}catch(a){console.warn("\u52B9\u679C\u97F3\u3092\u8AAD\u307F\u8FBC\u3081\u307E\u305B\u3093",a.message)}let n=this.limiter=e.createDynamicsCompressor();n.threshold.value=-9,n.ratio.value=5.3,n.knee.value=8,n.attack.value=.0024,n.release.value=.212;let s=this.output=e.createWaveShaper();s.curve=Float32Array.from({length:4097},(a,o)=>.885*Math.tanh((o/2048-1)*2.55)),s.oversample="2x",this.trim=Mt(e,s,.346),n.connect(this.trim),s.connect(e.destination),this.bass=fi(e,n,"lowshelf",141),this.master=Mt(e,this.bass,.5),this.cabinTone=fi(e,this.master,"lowpass",16700),this.warning=Mt(e,this.master),this.weapon=Mt(e,this.cabinTone),this.cannon=Mt(e,this.weapon),this.ambience=Mt(e,this.cabinTone),this.music=Mt(e,this.bass),this.config(),this.createEngine()}config(){let e=this.c,t=e.currentTime,i=this.settings;st(this.master.gain,zv(i.volume),t,.041),st(this.warning.gain,yc(i.alarm)*1.47,t),st(this.weapon.gain,yc(i.weapon)*1.37,t),st(this.ambience.gain,yc(i.engine)*1.27,t),st(this.bass.gain,[2.6,0,-7.5][i.range],t,.092),st(this.limiter.threshold,[-9,-13,-21][i.range],t,.08),st(this.limiter.ratio,[5.3,4.1,8.6][i.range],t,.08),st(this.trim.gain,[.346,.329,.208][i.range],t,.06),this.nextUpdate=-1}duck(e=.54,t=.41){let i=this.c.currentTime;this.duckTo=Math.max(i+e,this.duckTo),(this.duckDepth==null||t<this.duckDepth)&&(this.duckDepth=t);let n=this.music.gain;n.cancelScheduledValues(i),st(n,this.duckDepth,i,.045),st(n,1,this.duckTo,.38);let s=this.cannon.gain;s.cancelScheduledValues(i),st(s,this.duckDepth<.48?.58:.76,i,.026),st(s,1,this.duckTo,.18)}play(e,t,i=0,n=1,s=0,a=null,o=this.weapon,l=0,c=0){let h=this.samples?.[e];if(!h||!this.settings.volume||t<=0||this.active.size>=48)return;let u=this.c,p=u.currentTime+s,d=u.createBufferSource(),m=u.createStereoPanner(),f=Mt(u,m,t);d.buffer=h,d.playbackRate.value=n;let x=Math.min(c||h.duration,h.duration-l);return l>0&&(f.gain.setValueAtTime(Km,p),f.gain.linearRampToValueAtTime(t,p+.027)),m.pan.setValueAtTime(xe(i,-1,1),p),a!=null&&m.pan.linearRampToValueAtTime(xe(a,-1,1),p+x*.84/n),m.connect(o),d.connect(f),d.onended=()=>{this.active.delete(d),d.disconnect(),f.disconnect(),m.disconnect()},this.active.add(d),d.start(p,l,x),d}createEngine(){let e=this.c,t=kt(135467);this.motor=Mt(e,this.ambience,0),this.rumble=Mt(e,this.motor,.24),this.wind=Mt(e,this.motor,.02),this.pressure=Mt(e,this.motor,.03),this.after=Mt(e,this.motor,0),this.rain=Mt(e,this.motor,0),this.rpm=Mt(e,this.motor,.04),this.spool=Mt(e,this.motor,.02);let i=fi(e,this.rumble,"highpass",31,.79);this.bassTone=fi(e,i,"lowpass",260,.73),this.windTone=fi(e,fi(e,this.wind,"highpass",340),"lowpass",4430,.62);let n=fi(e,fi(e,this.after,"highpass",92),"lowpass",1290,.86),s=fi(e,fi(e,this.rain,"highpass",2280),"lowpass",10300);this.jet=fi(e,this.pressure,"bandpass",717,.78);let a=e.createBuffer(2,Math.round(e.sampleRate*4.08),e.sampleRate),o=e.createBuffer(2,a.length,e.sampleRate);for(let l=0;l<2;l++){let c=a.getChannelData(l),h=o.getChannelData(l),u=0;for(let p=0;p<c.length;p++){let d=t()*2-1;c[p]=d,u=u*.982+d*.091,h[p]=u}for(let p of[c,h])for(let d=0;d<90;d++){let m=p.length-1-d;p[m]=p[m]*(d/90)+p[0]*(1-d/90)}}this.noises=[a,o],this.loops=[];for(let[l,c,h]of[[o,this.bassTone,.99],[a,this.windTone,.873],[a,this.jet,.781],[o,n,1.073],[a,s,.756]]){let u=e.createBufferSource();u.buffer=l,u.loop=!0,u.playbackRate.value=h,u.connect(c),u.start(e.currentTime,t()*3),this.loops.push({src:u,speed:h})}this.partials=[];for(let[l,c,h,u]of[[this.rpm,.984,.71,-.43],[this.rpm,1.014,.7,.43],[this.rpm,2.01,.55,.02],[this.rpm,3.047,.35,-.11],[this.spool,1,.47,-.55],[this.spool,1.021,.43,.45],[this.spool,1.967,.21,-.11],[this.spool,2.71,.087,.25]]){let p=e.createOscillator(),d=e.createStereoPanner();d.pan.value=u,d.connect(l),p.frequency.value=c*(l===this.rpm?62:358),p.connect(Mt(e,d,h)),p.start(),this.partials.push({low:l===this.rpm,src:p,f:c})}for(let[l,c]of[[6.73,.027],[14.71,.019],[1.54,.033]]){let h=e.createOscillator();h.frequency.value=l,h.connect(Mt(e,this.rumble.gain,c)),h.start()}}fly(e,t=0){let i=this.c,n=i.currentTime;if(!e){this.flying&&(st(this.motor.gain,Km,n,.13),st(this.cabinTone.frequency,16700,n,.23)),this.flying=!1;return}if(this.flying&&n<this.nextUpdate)return;this.nextUpdate=n+.022,this.flying=!0,this.cabin=t,this.duckTo<=n&&(this.duckDepth=null);let s=e.player,a=Math.max(0,s.throttle),o=xe((s.speed-60)/325,0,1),l=xe(.21+o*.54+s.throttle*.37,.09,1.16),c=xe(1-s.agl/300,0,1),h=xe((Math.abs(s.g)-1)/8,0,1),u=n<this.duckTo?.61:1;st(this.motor.gain,u*(.83-.13*t),n,.099),st(this.cabinTone.frequency,16500-13310*t,n,.103),st(this.rumble.gain,.159+.199*l+.053*a,n,.134),st(this.bassTone.frequency,138+l*387,n,.195),st(this.wind.gain,.013+o*o*.107+c*.051+h*.055,n,.132),st(this.windTone.frequency,1350+o*4910,n,.11),st(this.pressure.gain,.022+.053*l,n,.188),st(this.jet.frequency,315+l*737,n,.176),st(this.rpm.gain,.032+.044*l+.015*a,n,.16),st(this.spool.gain,.019+.016*l,n,.21),st(this.after.gain,.075+a*.68,n,a>.61?.174:.34),st(this.rain.gain,e.mission.sky===2?.071*(1-.63*t):0,n,.43);for(let{src:p,speed:d}of this.loops)st(p.playbackRate,d*(.85+.26*l),n,.17);for(let{low:p,src:d,f:m}of this.partials){let f=p?46+o*39+l*13:282+l*482+o*86;st(d.frequency,f*m,n,p?.188:.352)}}};var Jm=1e-5,Gv={volume:6,engine:7,alarm:8,weapon:8,range:0},Sc=class{constructor(){this.enabled=!1,this.ctx=null,this.axis=[1,0,0],this.suspended=!1}enable(e){if(this.enabled)return;let t=this.ctx=new AudioContext({latencyHint:"interactive"});this.cool=new Map,this.shots=this.blasts=0,this.warnAt=this.nextGun=this.lastShot=-1,this.mix=new Mc(t,Gv,e),this.master=this.mix.master,this.music=new Audio(Nl("skyline.ogg")),this.music.loop=!0,this.music.volume=.16,this.track=t.createMediaElementSource(this.music),this.track.connect(this.mix.music),this.enabled=!0,this.pause(this.suspended),this.suspended||this.ui("confirm")}disable(){this.enabled=!1,this.ctx&&(this.mix?.output.disconnect(),this.music?.pause(),this.track?.disconnect(),this.ctx.close().catch(()=>{}),this.ctx=this.mix=this.track=this.music=this.master=null)}pause(e){this.suspended=e,this.enabled&&(e?(this.music.pause(),this.ctx.suspend().catch(()=>{})):(this.ctx.resume().catch(()=>{}),this.music.play().catch(()=>{})))}allow(e,t){let i=this.ctx.currentTime;return this.cool.get(e)>i?!1:(this.cool.set(e,i+t),!0)}tone(e,t,i,n,s="sine",a=0,o=this.master){if(!this.enabled||this.suspended)return;let l=this.ctx,c=l.currentTime+a,h=Mt(l,o,0),u=l.createOscillator();u.type=s,u.frequency.setValueAtTime(e,c),u.frequency.exponentialRampToValueAtTime(t,c+n),h.gain.setValueAtTime(0,c),h.gain.linearRampToValueAtTime(i,c+Math.min(.008,n*.12)),h.gain.exponentialRampToValueAtTime(Jm,c+n),u.connect(h),u.start(c),u.stop(c+n+.02)}burst(e,t,i,n,s=0,a=0,o=!1,l=this.master){if(!this.enabled||this.suspended)return;let c=this.ctx,h=c.currentTime+a,u=c.createStereoPanner();u.pan.value=xe(s,-1,1),u.connect(l);let p=Mt(c,u,0),d=fi(c,p,"lowpass",e,1.12);d.frequency.setValueAtTime(e,h),d.frequency.exponentialRampToValueAtTime(t,h+n);let m=c.createBufferSource();m.buffer=this.mix.noises[o?1:0],m.loop=!0,m.connect(d),p.gain.setValueAtTime(0,h),p.gain.linearRampToValueAtTime(i,h+.009),p.gain.exponentialRampToValueAtTime(Jm,h+n),m.start(h,Math.random()*2),m.stop(h+n+.03)}ui(e){(e==="confirm"||e==="go")&&(this.tone(587,588,.16,.18),this.tone(880,883,.11,.21,"triangle",.056),this.burst(3100,750,.058,.22)),e==="go"&&(this.tone(1174,1175,.186,.46,"triangle",.12),this.burst(231,1300,.21,.91,0,.074,!0),this.tone(145,68,.25,.39,"sine"))}side(e,t,i){let n=this.axis,s=(t.x-e.pos.x)*n[0]+(t.y-e.pos.y)*n[1]+(t.z-e.pos.z)*n[2];return xe(s/Math.max(1,i),-.95,.95)}event(e,t){if(!this.enabled||this.suspended)return;let i=t.player,n=this.mix,s=this.ctx.currentTime,a=e.pos||e.target?.pos||e.plane?.pos||e.missile?.pos,o=a?i.pos.distanceTo(a):0,l=a?this.side(i,a,o):0,c=xe(1-o/2900,0,1);switch(e.type){case"lock":this.tone(1260,1260,.127,.27,"sine",0,n.warning),this.tone(1600,1600,.105,.28,"triangle",.087,n.warning);break;case"gun":{let h=this.shots++%3,u=s-this.lastShot>.19,p=u?.67:.406+.043*Math.sin(this.shots*4.1),d=u?s:Math.max(s,Math.min(s+.084,this.nextGun||s));this.nextGun=d+7/90,n.samples?n.play("gun"+h,p,i.side*.22,.968+h*.024,d-s,null,n.cannon):this.burst(3710,132,.51,.168,i.side*.26),this.lastShot=d;break}case"hostileGun":this.allow("enemy",.065)&&n.play("gun1",.065+c*.17,l,.829,o/6500,null,n.cannon);break;case"whiz":this.allow("whiz",.13)&&n.play("zip",.16+.47*xe(1-o/108,0,1),l,.8+.2*c,0,l>.06?1:-1);break;case"launch":n.duck(.36,.61),n.play("rocket",1.04,e.missile.side*.32,1,0,l*.4),n.samples||this.burst(1930,201,.74,1.61,i.ammo%2?.5:-.5);break;case"damage":this.allow("damage",.058)&&n.play("strike",e.weapon==="missile"?.89:.61,Math.sin(e.time*172)*.74,.97+.06*Math.sin(s)),e.weapon==="missile"&&n.play("boom0",.93,.18,.924,.068),n.duck(.48,.55);break;case"hit":this.allow("hit",.048)&&this.tone(683,381,.091,.097,"triangle");break;case"destroyed":case"kill":case"burst":{let h=e.type==="destroyed",u=e.type==="burst",p=u?.11+c*.15:h?1.18:.52+.67*c;n.play("boom"+this.blasts++%2,p,l*.84,(u?1.33:.886)+.06*Math.sin(e.time),Math.min(.143,o/21400)),n.samples||this.burst(3900,103,p*.93,1.76,l),u||n.duck(.62,.53),e.type==="kill"&&(this.tone(718,761,.142,.31,"triangle",.25,n.warning),this.tone(978,1028,.111,.4,"sine",.32,n.warning));break}case"flare":n.play("flare",.78,0,1);break;case"counter":n.play("flare",.29,l,.943),this.tone(612,302,.14,.41,"triangle",0,n.warning);break;case"overheat":case"empty":this.tone(264,139,.139,.37,"square",0,n.warning);break;case"evade":{let h=i.bank>0?1:-1;n.play("zip",.39,-h*.4,.61,.16,h),this.ui("confirm");break}case"cooled":this.ui("confirm");break;case"sonic":n.play("sonic",1.04,0,1,.015,null,n.ambience),n.duck(.44,.48);break;case"incoming":n.duck(1.09,.31),this.tone(988,659,.116,.36,"square",0,n.warning);break;case"low":!t.incoming&&this.allow("low",.8)&&(this.tone(385,385,.079,.381,"square",0,n.warning),this.tone(385,385,.079,.27,"square",.17,n.warning));break;case"finish":e.result.won?[440,554,659,880].forEach((h,u)=>this.tone(h,h,.207,.86,"triangle",.31+u*.107)):this.tone(278,55,.31,1.69,"triangle",.41);break}}passes(e){let t=e.player,i=this.mix;if(this.allow("traffic",.033))for(let n of e.enemies){if(!n.alive||n.range>654)continue;let s=n.velocity.x-t.velocity.x,a=n.velocity.y-t.velocity.y,o=n.velocity.z-t.velocity.z,l=n.pos.x-t.pos.x,c=n.pos.y-t.pos.y,h=n.pos.z-t.pos.z,u=s*s+a*a+o*o;if(u<35344)continue;let p=-(l*s+c*a+h*o)/u;if(p<.09||p>.81)continue;let d=Math.hypot(l+p*s,c+p*a,h+p*o);if(d>289||!this.allow("pass",1.51))continue;let m=this.side(t,n.pos,n.range),f=xe(m+(s*this.axis[0]+a*this.axis[1]+o*this.axis[2])/205,-.98,.98),x=.23+.64*(1-d/289);i.play("pass",x,m,.98,0,f,i.ambience,.81-p)}}fly(e,t=0,i=null){if(!this.enabled||this.suspended)return;let n=this.ctx.currentTime;if(this.mix.fly(e,t),!!e){if(i){let s=i.matrixWorld.elements;this.axis[0]=s[0],this.axis[1]=s[1],this.axis[2]=s[2]}this.lastShot>=0&&n-this.lastShot>.104&&(n-this.lastShot<.32&&this.mix.play("clack",.26,.1,.93),this.lastShot=-1),this.passes(e),e.incoming&&!e.incoming.lured&&(this.warnAt==null||n>this.warnAt)&&(this.tone(779,1065,.138,.211,"triangle",0,this.mix.warning),this.tone(1040,1040,.063,.118,"square",.013,this.mix.warning),this.mix.duck(.43,.37),this.warnAt=n+xe(e.incoming.distance/3030,.131,.512)),e.mission.sky===2&&(e.time+7)%18.5<.4&&this.allow("thunder",7)&&this.mix.play("thunder",.43,.32,.96,.83,-.26,this.mix.ambience)}}};var mi=Math.round,Xn=r=>Number(r.toFixed(2));function $m({game:r,controls:e,sound:t,start:i,action:n,advance:s,draw:a,director:o}){let l=()=>{let h=r.sim,u=h?.player,p=o();return{\u5B9F\u884C\u4E2D:r.ready&&!document.hidden,\u9032\u884C\u4E2D:r.page==="play",\u4E00\u6642\u505C\u6B62:r.paused,\u30C7\u30E2\u4E2D:r.demo,\u521D\u671F\u5316\u5931\u6557:r.failed,\u9762\u756A\u53F7:h?.config.stage||0,\u9762\u540D:"MISSION "+((h?.config.stage||0)+1),\u5F97\u70B9:h?.score||0,\u6700\u9AD8\u5F97\u70B9:r.best,\u7D4C\u904E:Xn(r.elapsed),\u8996\u70B9:r.cockpit?"cockpit":"chase",HUD\u8868\u793A:r.showHud,\u30B5\u30A6\u30F3\u30C9:t.enabled,\u97F3\u58F0\u72B6\u614B:t.ctx?.state||"off",\u97F3\u6E90\u6570:Object.keys(t.mix?.samples||{}).length,\u81EA\u6A5F:u?{pos:u.pos.toArray().map(mi),\u901F\u5EA6:mi(u.speed),\u901F\u5EA6kmh:mi(u.speed*3.6),\u30DE\u30C3\u30CF:Xn(u.speed/340),\u9AD8\u5EA6:mi(u.pos.y),\u5BFE\u5730\u9AD8\u5EA6:mi(u.agl),\u5782\u76F4\u901F\u5EA6:mi(u.velocity.y),\u30D4\u30C3\u30C1:mi(u.pitch*fr),\u30ED\u30FC\u30EB:mi(u.bank*fr),\u65B9\u4F4D:mi(wa(u)),G:Xn(u.g),\u7121\u64CD\u4F5C\u59FF\u52E2\u6642\u9593:Xn(u.afk),\u8010\u4E45:mi(u.hp),\u6A5F\u9283\u71B1:mi(100*u.heat),\u30DF\u30B5\u30A4\u30EB\u6B8B:u.ammo,\u751F\u5B58:u.alive,\u30D5\u30EC\u30A2\u5F85\u3061:Xn(u.flareWait)}:{\u8010\u4E45:100,\u30DF\u30B5\u30A4\u30EB\u6B8B:mc,\u751F\u5B58:!0},\u6575:h?h.enemies.filter(d=>d.alive).map(d=>({\u8DDD\u96E2:mi(d.range),\u4F53\u529B:mi(d.hp)})):[],\u6575\u6B8B\u6570:h?.remaining||0,\u5F3E\u6570:h?.bullets.length||0,\u30DF\u30B5\u30A4\u30EB\u6570:h?.missiles.length||0,\u30ED\u30C3\u30AF:{\u5BFE\u8C61\u3042\u308A:!!h?.target?.alive,\u9032\u6357:Xn(h?.lockTime||0),\u5B8C\u4E86:!!h?.locked},\u88AB\u30ED\u30C3\u30AF:!!h?.threat,\u63CF\u753B:p?.view.stats(),\u753B\u9762:r.page,\u30D5\u30EC\u30FC\u30E0:r.frames}};function c(h){if(!r.sim)return null;let u=new Tr(r.sim.terrain),p=u.enemies[0],d=u.player;return p.pos.copy(d.pos).addScaledVector(d.forward,h),p.last.copy(p.pos),p.velocity.copy(d.velocity),u.enemies=[p],u.remaining=1,u}window.XDogfight={getState:l,start:()=>i(!1),demo:()=>i(!0),\u8996\u70B9\u5207\u66FF:()=>(n("KeyV"),l().\u8996\u70B9),\u8996\u70B9\u9077\u79FB\u53D6\u5F97:()=>Xn(r.cockpit?o()?.eye??1:1-(o()?.eye??0)),\u8A2D\u5B9A\u5165\u529B:(h,u)=>{let p=Cd[h];p&&(u?e.press(p):e.release(p))},step:(h=1)=>{if(r.page!=="play"||r.paused)return l();let u=Math.max(0,Math.min(300,Number(h)||0)),p=Math.round(u/Ft);for(let d=0;d<p&&r.page==="play";d++)s(Ft);return r.sim&&a(Math.min(u,1)),l()},probeLock:()=>{let h=c(900);if(!h)return{ok:!1,\u7406\u7531:"\u6575\u304C\u3044\u306A\u3044"};for(let u=0;u<180;u++)Ca(h,!1,Ft);return{ok:h.locked,\u9032\u6357:Xn(h.lockTime),\u5B8C\u4E86:h.locked}},probeGun:()=>{let h=c(550);if(!h)return{ok:!1,\u7406\u7531:"\u6575\u304C\u3044\u306A\u3044"};let u=h.enemies[0],p=u.hp,d=ms({gun:!0});for(let m=0;m<70&&!h.result;m++)h.step(d);return{\u524D\u4F53\u529B:p,\u5F8C\u4F53\u529B:u.hp,\u547D\u4E2D:u.hp<p}}}}var At=r=>document.getElementById(r),tg="X\u30C9\u30C3\u30B0\u30D5\u30A1\u30A4\u30C8.\u6700\u9AD8\u5F97\u70B9",ig=new URLSearchParams(location.search),ki=new vc(At("hud-canvas")),Kt=new Sc,ee={page:"title",ready:!1,failed:!1,paused:!1,demo:!1,showHud:!0,cockpit:!0,sim:null,best:0,frames:0,elapsed:0,age:0,after:0,acc:0,manualView:!1},Ti=new _c(ag),si,gs,Pa,ng,wr=0,Ar=0,Qm,eg=60;try{ee.best=Math.max(0,parseInt(localStorage.getItem(tg),10)||0)}catch{}At("best").textContent=It(ee.best,6);function Rd(r){let e=At("announcer");e.textContent=r,e.classList.add("on"),clearTimeout(Qm),Qm=setTimeout(()=>e.classList.remove("on"),1400)}function rg(){if(!ee.ready)return;try{Kt.enabled?Kt.disable():Kt.enable(ng),Rd(Kt.enabled?"\u30B5\u30A6\u30F3\u30C9 \u30AA\u30F3":"\u30B5\u30A6\u30F3\u30C9 \u30AA\u30D5")}catch(t){Kt.disable(),console.warn(t),Rd("\u97F3\u58F0\u3092\u518D\u751F\u3067\u304D\u307E\u305B\u3093")}let r=At("speaker");r.setAttribute("aria-pressed",String(Kt.enabled));let e=Kt.enabled?"\u97F3\u3092\u30AA\u30D5":"\u97F3\u3092\u30AA\u30F3";r.setAttribute("aria-label",e),r.title=e+" (M)"}function bc(r){ee.page=r,ee.age=0,document.body.dataset.screen=ee.paused?"paused":r,At("overlay").classList.toggle("show",r!=="play"),At("pause-btn").hidden=r!=="play"||ee.paused,At("pause-panel").hidden=!ee.paused,At("result").hidden=r!=="result",document.activeElement?.blur(),Ti.reset(),Kt.pause(ee.paused||document.hidden),wr=Ar=0}function Pd(){ee.demo=ee.paused=!1,ee.sim=null,ee.elapsed=ee.after=0,Kt.fly(null),ki.clear(),At("overlay-text").textContent="\u6575\u306E\u51684\u7DE8\u968A\u3001\u8A0818\u6A5F\u3092\u6483\u589C\u305B\u3088\u3002",At("launch-label").textContent="\u51FA\u6483\u3059\u308B",bc("title")}function Vv(r,e){if(si.effects.event(r,e),ki.event(r,e),Kt.event(r,e),(r.type==="kill"||r.type==="finish")&&ee.ranked&&e.score>ee.best){ee.best=e.score,At("best").textContent=It(ee.best,6);try{localStorage.setItem(tg,String(ee.best))}catch{}}}function sg(r=0,e=null){let t={stage:r,seed:90071+r*107,hp:e?Math.min(100,e.hp+25):100,baseScore:e?.score||0,baseKills:e?.kills||0};ee.acc=ee.after=0,ee.sim=new Tr(gs.assets.field,t,Vv),ki.reset(),si.reset(ee.cockpit?1:0),e&&ki.announce(0,"\u7B2C "+(r+1)+" \u7DE8\u968A\u3000\u30DF\u30B5\u30A4\u30EB\u88DC\u7D66\u5B8C\u4E86")}function Er(r=!1){if(!ee.ready){ee.queued=r;return}ee.elapsed=0,ee.demo=r,ee.ranked=!r,ee.paused=ee.manualView=!1,ee.showHud=!0,ee.cockpit=!r&&!Ti.touch,bc("play"),sg(),Kt.ui("go"),Tc(0)}function vs(r=!ee.paused){ee.page!=="play"||ee.paused===r||(ee.paused=r,At("paused-at").textContent=ee.sim.mission.title+"\u3000/\u3000\u6B8B\u308A "+ee.sim.remaining+" \u6A5F",bc("play"))}function Hv(r){At("outcome").textContent=r.won?"\u5168\u7DE8\u968A\u6483\u589C":r.reason==="ground"?"\u5730\u8868\u306B\u885D\u7A81":"\u88AB\u6483\u589C",At("summary").textContent="SCORE\u3000"+It(r.score,6),At("overlay-text").textContent="\u6483\u589C "+r.kills+" / 18 \u6A5F\u3000\u3000\u98DB\u884C\u6642\u9593 "+Ll(ee.elapsed),At("launch-label").textContent="\u518D\u51FA\u6483",bc("result")}function ag(r){if(!ee.ready)return!1;if(r==="KeyM")return rg();if(r==="Enter")return ee.paused?vs(!1):ee.page!=="play"||ee.demo?Er():void 0;if(r==="Escape"&&(ee.demo||ee.page==="result"))return Pd();if(ee.page!=="play")return!1;if(r==="KeyP"||r==="Escape")return vs();if(ee.paused||ee.sim.result)return!1;if(r==="KeyV"){ee.manualView=!0,ee.cockpit=!ee.cockpit,si.mode=ee.cockpit?1:0,Rd(ee.cockpit?"\u30B3\u30C3\u30AF\u30D4\u30C3\u30C8":"\u5F8C\u65B9\u8996\u70B9");return}if(r==="KeyH"){ee.showHud=!ee.showHud;return}return r==="flight"&&ee.demo&&(ee.demo=!1,ki.reset(),ki.announce(ee.sim.time,"\u64CD\u7E26\u3092\u5F15\u304D\u7D99\u304E\u307E\u3057\u305F")),!0}function og(r){if(ee.paused||!ee.sim||ee.page!=="play")return;let e=ee.sim;for(ee.acc+=r;ee.acc>=Ft-1e-9&&!e.result;)e.step(ee.demo?ms(Xm(e)):Ti.sample()),ee.elapsed+=Ft,ee.acc-=Ft;if(!e.result||(ee.after+=ee.acc,ee.acc=0,ee.after<2.24))return;let t=e.config.stage+1;e.result.won&&t<xc.length?sg(t,e.result):ee.demo?Er(!0):Hv(e.result)}function Tc(r){let e=ee.sim;if(!e)return;let t=e.time+ee.after;ee.demo&&!ee.manualView&&!e.result&&(ee.cockpit=t%20>7&&t%20<13,si.mode=Number(ee.cockpit));let i=Ti.down("KeyB")&&!e.result,n={time:t,rear:i,zoom:Ti.down("KeyZ")};if(e.result&&ee.after>.25&&(si.mode=2,n.pitch=.31,n.radius=e.player.alive?24:80,n.yaw=t*.24+.61,n.level=.86,ee.page==="result"&&(n.finish=!0,n.yaw=1.96,n.radius=e.player.alive?25:66,e.player.alive||(n.focus=e.enemies.find(s=>s.alive)))),si.show(e,r,n),ki.draw(e,si,{time:t,demo:ee.demo,pad:Ti.touch,hide:!ee.showHud||!!e.result,rear:i,showFollow:!ee.demo,hints:!Ti.touch,compact:Ti.touch||innerWidth<640||innerWidth<innerHeight*1.08,narrow:innerWidth<760}),e.result&&ee.after>.34&&ee.page==="play"){let s=e.result.won?"\u7DE8\u968A\u6483\u7834   +"+e.result.bonus:e.result.reason==="ground"?"CRASH":"SHOT DOWN";ki.g.pill(s,ki.w*.5,ki.h*.34,28)}Kt.fly(e.result?null:e,si.cockpit,gs.camera),ee.frames++}function lg(r){if(requestAnimationFrame(lg),document.hidden||ee.paused)return;let e=wr?Math.min(.115,(r-wr)*.001):0,t=ee.page==="play"?Pa.cadence:15,i=1e3/t;if((!wr||eg!==t||r-Ar>i*1.6)&&(Ar=r),!(wr&&r<Ar-1.4)){if(eg=t,Ar=Math.max(Ar+i,r+i*.42),wr=r,ee.age+=e,ee.page!=="play"){ee.page==="title"&&ee.age>12&&ig.get("demo")!=="0"&&!document.activeElement?.matches("button")&&Er(!0);return}Pa.sample(e,t,!0),og(e),Tc(e)}}function cg(){gs&&(Pa.probe(),Pa.set(0),ki.resize(Math.max(1,innerWidth),Math.max(1,innerHeight)),ee.sim&&Tc(0))}function xs(r,e){At(r).addEventListener("click",t=>{t.currentTarget.blur(),ee.age=0,e()})}xs("start-btn",()=>Er());xs("demo-btn",()=>Er(!0));xs("speaker",rg);xs("pause-btn",()=>vs(!0));xs("resume-btn",()=>vs(!1));xs("home-btn",Pd);window.addEventListener("blur",()=>Ti.reset());window.addEventListener("resize",cg);document.addEventListener("visibilitychange",()=>{Ti.reset(),wr=Ar=0,document.hidden&&!ee.demo&&vs(!0),Kt.pause(document.hidden||ee.paused)});window.addEventListener("pagehide",()=>Kt.pause(!0));window.addEventListener("pageshow",()=>Kt.pause(ee.paused||document.hidden));$m({game:ee,controls:Ti,sound:Kt,start:Er,pause:vs,action:ag,advance:og,draw:Tc,director:()=>si});async function Wv(){let r=At("loader"),[e,t]=await Promise.all([jf(n=>{let s=Math.round(n*92);r.firstElementChild.style.width=s+"%",r.setAttribute("aria-valuenow",String(s))}),Xf().catch(n=>(console.warn(n),null))]);ng=t,gs=new Yl(At("game"),e,{msaa:!Ti.touch}),si=new ac(gs),Pa=new oc(gs),cg();let i=new Tr(e.field);si.reset(0),si.show(i,0),si.reset(1),si.show(i,0),r.hidden=!0,ee.ready=!0;for(let n of["speaker","start-btn","demo-btn"])At(n).disabled=!1;Pd(),(ee.queued!=null||ig.get("demo")==="1")&&Er(ee.queued??!0),requestAnimationFrame(lg)}Wv().catch(r=>{ee.failed=!0,console.error(r),window.flightError("WebGL 2 \u3068\u540C\u68B1\u306E\u7D20\u6750\u3092\u78BA\u8A8D\u3057\u3066\u304F\u3060\u3055\u3044\u3002 "+r.message)});})();
