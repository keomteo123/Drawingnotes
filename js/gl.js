'use strict';
/* ───────── WebGL2 기반 그리기 엔진: 텍스처, 셰이더, 레이어 합성 ───────── */
const BLENDS = [['normal', '보통'], ['multiply', '곱하기'], ['darken', '어둡게'], ['cburn', '색상 번'], ['lburn', '선형 번'], ['dcolor', '더 어두운 색'], ['lighten', '밝게'], ['screen', '스크린'], ['cdodge', '색상 닷지'], ['add', '추가'], ['lcolor', '더 밝은 색'], ['overlay', '오버레이'], ['soft', '소프트 라이트'], ['hard', '하드 라이트'], ['vivid', '비비드 라이트'], ['linear', '리니어 라이트'], ['pin', '핀 라이트'], ['hmix', '하드 혼합'], ['diff', '차이'], ['excl', '제외'], ['sub', '빼기'], ['div', '나누기'], ['hue', '색조'], ['sat', '채도'], ['color', '색상'], ['lum', '광도']];
const blendIx = b => Math.max(0, BLENDS.findIndex(x => x[0] === b));
const GLSL_BLEND = `
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
vec3 clipC(vec3 c){float l=lum(c),n=min(c.r,min(c.g,c.b)),x=max(c.r,max(c.g,c.b));if(n<0.)c=l+(c-l)*l/(l-n+1e-6);if(x>1.)c=l+(c-l)*(1.-l)/(x-l+1e-6);return c;}
vec3 setL(vec3 c,float l){return clipC(c+(l-lum(c)));}
float satu(vec3 c){return max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));}
vec3 setS(vec3 c,float s){float n=min(c.r,min(c.g,c.b)),x=max(c.r,max(c.g,c.b));return x>n?(c-n)*s/(x-n):vec3(0);}
vec3 dodge(vec3 b,vec3 s){return mix(min(vec3(1),b/max(1.-s,1e-4)),vec3(0),vec3(lessThanEqual(b,vec3(0))));}
vec3 burn(vec3 b,vec3 s){return mix(1.-min(vec3(1),(1.-b)/max(s,1e-4)),vec3(1),vec3(greaterThanEqual(b,vec3(1))));}
vec3 hardL(vec3 b,vec3 s){return mix(2.*b*s,1.-2.*(1.-b)*(1.-s),step(.5,s));}
vec3 blendRGB(int m,vec3 b,vec3 s){
 if(m==0)return s; if(m==1)return b*s; if(m==2)return min(b,s); if(m==3)return burn(b,s); if(m==4)return max(b+s-1.,0.);
 if(m==5)return lum(b)<lum(s)?b:s; if(m==6)return max(b,s); if(m==7)return b+s-b*s; if(m==8)return dodge(b,s); if(m==9)return min(b+s,1.);
 if(m==10)return lum(b)>lum(s)?b:s; if(m==11)return hardL(s,b);
 if(m==12){vec3 d=mix(sqrt(b),((16.*b-12.)*b+4.)*b,step(b,vec3(.25)));return mix(b-(1.-2.*s)*b*(1.-b),b+(2.*s-1.)*(d-b),step(.5,s));}
 if(m==13)return hardL(b,s); if(m==14)return mix(burn(b,2.*s),dodge(b,2.*s-1.),step(.5,s)); if(m==15)return clamp(b+2.*s-1.,0.,1.);
 if(m==16)return mix(min(b,2.*s),max(b,2.*s-1.),step(.5,s)); if(m==17)return step(1.,b+s+1e-4); if(m==18)return abs(b-s); if(m==19)return b+s-2.*b*s;
 if(m==20)return max(b-s,0.); if(m==21)return min(b/max(s,1e-4),1.);
 if(m==22)return setL(setS(s,satu(b)),lum(b)); if(m==23)return setL(setS(b,satu(s)),lum(b)); if(m==24)return setL(s,lum(b)); return setL(b,lum(s));}
`;
const GLSL_NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;
const VS_FULL = `#version 300 es
layout(location=0) in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0,1);}`;
const FS_HEAD = `#version 300 es
precision highp float;precision highp int;in vec2 uv;out vec4 o;uniform sampler2D uT;
`;
const SH = {
  copy: 'void main(){o=texture(uT,uv);}',
  tex: 'uniform sampler2D uM;uniform bool uHasM;uniform float uOp,uTintA;uniform vec3 uTint;void main(){vec4 c=texture(uT,uv);c.rgb=mix(c.rgb,uTint*c.a,uTintA);if(uHasM)c*=texture(uM,uv).r;o=c*uOp;}',
  blend: GLSL_BLEND + 'uniform sampler2D uD,uM;uniform bool uHasM,uClip;uniform float uOp;uniform int uMode;void main(){vec4 s=texture(uT,uv),d=texture(uD,uv);if(uHasM)s*=texture(uM,uv).r;s*=uOp;vec3 cs=s.a>0.?s.rgb/s.a:vec3(0),cd=d.a>0.?clamp(d.rgb/d.a,0.,1.):vec3(0);vec3 B=clamp(blendRGB(uMode,cd,cs),0.,1.);if(uClip){o=vec4(mix(cd,B,s.a)*d.a,d.a);}else{o=vec4(s.rgb*(1.-d.a)+d.rgb*(1.-s.a)+s.a*d.a*B,s.a+d.a*(1.-s.a));}}',
  stroke: GLSL_BLEND + `uniform sampler2D uS,uS2,uSel,uG,uC;uniform float uOp,uWet,uBurn,uEdgeR,uTh;uniform int uMode,uKind;uniform bool uLock,uHasSel,uHasG,uHasD;uniform vec4 uGP;uniform vec2 uSize,uOff;uniform int uDMode;
float cov(vec2 p){return clamp(texture(uS,p).a,0.,1.);}
void main(){vec4 L=texture(uT,uv);vec4 s=texture(uS,uv);float c=clamp(s.a,0.,1.);vec3 col=s.a>0.?clamp(s.rgb/s.a,0.,1.):vec3(0);
 if(uTh>0.)c=smoothstep(.5-.5*(1.-uTh),.5+.5*(1.-uTh)+.01,c);
 if(uWet>0.||uBurn>0.){float av=0.;for(int i=0;i<12;i++){float a=float(i)*.5236,r=(i%2==0?1.:.55);av+=cov(uv+vec2(cos(a),sin(a))*uEdgeR*r/uSize);}av/=12.;float e=clamp((c-av)*2.6,0.,1.);col=mix(col,col*col*.55,e*uBurn);c=mix(c,clamp(c*.5+e*c*.7,0.,1.),uWet);}
 if(uHasD){float d=clamp(texture(uS2,uv).a,0.,1.);c=uDMode==0?c*d:uDMode==1?max(0.,c-d):uDMode==2?clamp(c*d*2.,0.,1.):min(c,d);}
 if(uHasG){float g=texture(uG,uv*uSize*uGP.x).r;g=clamp((g-.5)*uGP.z+.5+uGP.w,0.,1.);float q=clamp((c*1.22-(1.-g))*2.3,0.,1.);c=mix(c,c*q,uGP.y);}
 float a=c*uOp;if(uHasSel)a*=texture(uSel,uv).r;
 if(uKind==1){o=uLock?L:L*(1.-a);return;}
 if(uKind==2){vec4 k=texture(uC,uv+uOff);if(uv.x+uOff.x<0.||uv.y+uOff.y<0.||uv.x+uOff.x>1.||uv.y+uOff.y>1.)k=vec4(0);o=mix(L,k*a+L*(1.-k.a*a),1.);if(uLock)o=vec4(o.rgb/max(o.a,1e-4)*L.a,L.a);return;}
 if(uKind==3){o=mix(L,texture(uC,uv),a);return;}
 vec3 lc=L.a>0.?clamp(L.rgb/L.a,0.,1.):vec3(0);vec3 B=clamp(blendRGB(uMode,lc,col),0.,1.);
 if(uLock){o=vec4(mix(L.rgb,B*L.a,a),L.a);}else{o=vec4(col*a*(1.-L.a)+L.rgb*(1.-a)+a*L.a*B,a+L.a*(1.-a));}}`,
  view: `uniform sampler2D uSel;uniform mat3 uInv;uniform vec2 uSize,uRes;uniform bool uHasSel;uniform float uTime,uPx,uSelA;uniform vec3 uBg,uChk;uniform bool uNear;
vec4 S(vec2 p){return texture(uT,p/uSize);}
void main(){vec2 sp=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);vec2 p=(uInv*vec3(sp,1.)).xy;
 vec2 d2=max(-p,p-uSize);float d=max(d2.x,d2.y)/uPx;
 if(d>0.){float sh=exp(-max(length(max(d2,0.))/uPx-0.,0.)/14.)*.28;o=vec4(uBg*(1.-sh),1.);return;}
 vec4 c;if(uPx>1.2){int n=int(clamp(ceil(uPx),2.,5.));c=vec4(0);vec2 dx=(uInv*vec3(1,0,0)).xy,dy=(uInv*vec3(0,1,0)).xy;for(int j=0;j<n;j++)for(int i=0;i<n;i++){vec2 f=(vec2(i,j)+.5)/float(n)-.5;c+=S(p+dx*f.x+dy*f.y);}c/=float(n*n);}
 else if(uNear&&uPx<.34){vec2 t=floor(p)+.5+clamp((fract(p)-.5)/(uPx)*1.+0.,-.5,.5)*0.;c=texelFetch(uT,ivec2(clamp(p,vec2(0),uSize-1.)),0);}
 else c=S(p);
 if(c.a<1.){float k=mod(floor(sp.x/11.)+floor(sp.y/11.),2.);c.rgb+=(uChk+k*.055)*(1.-c.a);}
 if(uHasSel){float s=texture(uSel,p/uSize).r;float st=smoothstep(.42,.58,abs(fract((sp.x+sp.y)/16.-uTime*.35)-.5)*2.);c.rgb=mix(c.rgb,mix(vec3(.12),vec3(.95),st),(1.-s)*uSelA*.42);}
 o=vec4(c.rgb,1.);}`,
  fill: 'uniform sampler2D uM,uSel;uniform bool uHasSel,uLock;uniform vec4 uCol;void main(){vec4 L=texture(uT,uv);float m=texture(uM,uv).r;float s=uHasSel?texture(uSel,uv).r:1.;float a=uCol.a*s;vec4 r=L;vec4 c=vec4(uCol.rgb,1.)*a;if(m>.9)r=c+L*(1.-a);else if(m>.1){r=L.a<.99?L+c*(1.-L.a):c*.6+L*(1.-a*.6);}if(uLock)r=vec4(r.rgb/max(r.a,1e-4)*L.a,L.a);o=r;}',
  selop: 'uniform sampler2D uB;uniform int uOpn;void main(){float a=texture(uT,uv).r,b=texture(uB,uv).r;float r=a;if(uOpn==0)r=max(a,b);else if(uOpn==1)r=a*(1.-b);else if(uOpn==2)r=1.-a;else if(uOpn==3)r=a*b;else if(uOpn==4)r=texture(uT,uv).a;o=vec4(r,r,r,1);}',
  cut: 'uniform sampler2D uSel;uniform bool uKeep;void main(){float s=texture(uSel,uv).r;o=texture(uT,uv)*(uKeep?s:1.-s);}',
  mixsel: 'uniform sampler2D uB,uSel;uniform bool uHasSel,uLock;void main(){vec4 a=texture(uT,uv),b=texture(uB,uv);float s=uHasSel?texture(uSel,uv).r:1.;vec4 r=mix(a,b,s);if(uLock)r=vec4(r.rgb/max(r.a,1e-4)*a.a,a.a);o=r;}',
  solid: 'uniform vec4 uCol;void main(){o=uCol+texture(uT,uv)*0.;}',
  lumaA: 'uniform bool uInvt;void main(){vec4 c=texture(uT,uv);float l=dot(c.rgb,vec3(.3,.59,.11))+(1.-c.a);l=uInvt?1.-l:l;o=vec4(vec3(l),1);}',
  invert: 'void main(){vec4 c=texture(uT,uv);o=vec4(c.a-c.rgb,c.a);}',
  geo: 'uniform mat3 uX;void main(){vec2 p=(uX*vec3(uv,1.)).xy;o=(p.x<0.||p.y<0.||p.x>1.||p.y>1.)?vec4(0):texture(uT,p);}',
  /* 문지르기·젖은 물감용 */
  pickup: 'uniform sampler2D uW;uniform vec4 uBox;uniform float uK;uniform vec2 uSize;void main(){vec2 p=uBox.xy+(uv-.5)*uBox.zw;vec2 q=clamp(p/uSize,vec2(0),vec2(1));o=mix(texture(uT,uv),texture(uW,q),uK);}',
};
const VS_STAMP = `#version 300 es
layout(location=0) in vec2 a;layout(location=1) in vec4 A;layout(location=2) in vec4 B;layout(location=3) in vec4 C;uniform vec2 uRes;out vec2 vP;out vec4 vC;out vec2 vG;
void main(){float r=A.z*.5;vec2 e=vec2(r,max(r*C.x,.25));vec2 l=a*(e+1.);vP=l/e;vP.x*=C.w;float c=cos(A.w),s=sin(A.w);vec2 d=vec2(c*l.x-s*l.y,s*l.x+c*l.y);vC=B;vG=d+C.yz;vec2 p=(A.xy+d)/uRes*2.-1.;gl_Position=vec4(p,0,1);}`;
const FS_STAMP = `#version 300 es
precision highp float;in vec2 vP;in vec4 vC;in vec2 vG;out vec4 o;uniform sampler2D uShape,uG;uniform bool uHasS,uHasG;uniform float uHard;uniform vec4 uGP;
uniform sampler2D uPick;uniform bool uHasPick;uniform float uCharge;uniform sampler2D uSel;uniform bool uHasSel;uniform vec2 uRes;uniform int uPass;uniform float uPS;uniform bool uPxl;
void main(){float a;if(uPxl){a=abs(vP.x)<1.&&abs(vP.y)<1.?1.:0.;}else if(uHasS){if(abs(vP.x)>1.||abs(vP.y)>1.)discard;a=texture(uShape,vP*.5+.5).r;}else{float d=length(vP),w=fwidth(d);float h=min(uHard,max(0.,1.-w));a=1.-smoothstep(h,1.+w*.5,d);}
 if(uHasG){float g=texture(uG,vG*uGP.x).r;g=clamp((g-.5)*uGP.z+.5+uGP.w,0.,1.);a*=mix(1.,g,uGP.y);}
 a*=vC.a;if(a<=0.)discard;
 if(uHasPick){if(uHasSel)a*=texture(uSel,gl_FragCoord.xy/uRes).r;vec4 k=texture(uPick,vG*uPS+.5);k=mix(k,vec4(vC.rgb,1.),uCharge);o=uPass==0?vec4(0,0,0,a):k*a;return;}
 o=vec4(vC.rgb*a,a);}`;
const VS_MESH = `#version 300 es
layout(location=0) in vec2 a;layout(location=1) in vec2 b;uniform vec2 uRes;out vec2 uv;void main(){uv=b;gl_Position=vec4(a/uRes*2.-1.,0,1);}`;
const FS_MESH = FS_HEAD + `uniform int uInterp;uniform vec2 uSize;uniform vec4 uBox;
vec4 cub(vec2 p){vec2 t=p*uSize-.5,i=floor(t),f=t-i;vec4 s=vec4(0);float ws=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){vec2 d=abs(vec2(x,y)-f);vec2 w=mix(((-.5*d+2.5)*d-4.)*d+2.,(1.5*d-2.5)*d*d+1.,step(d,vec2(1)));float k=w.x*w.y;s+=k*texture(uT,(i+vec2(x,y)+.5)/uSize);ws+=k;}return clamp(s/ws,0.,1.);}
void main(){vec4 c;if(uInterp==0)c=texelFetch(uT,ivec2(uv*uSize),0);else if(uInterp==2&&max(length(dFdx(uv*uSize)),length(dFdy(uv*uSize)))<1.2)c=cub(uv);else c=texture(uT,uv);c.rgb=min(c.rgb,vec3(c.a));
 if(uInterp!=0){vec2 b0=uv-uBox.xy,b1=uBox.zw-uv;vec2 w=max(fwidth(uv),vec2(1e-6));vec2 e=clamp(min(b0,b1)/w+.5,0.,1.);c*=e.x*e.y;}o=c;}`;

const E = {
  gl: null, pr: {}, cvs: null, pool: [], dirtyView: true, comp: null, over: null, overs: null, cap: {}, time: 0,
  init(canvas) {
    this.cvs = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: true, premultipliedAlpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) return false;
    this.cap.hf = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('EXT_float_blend'); this.cap.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    this.cap.max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.DITHER); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.PACK_ALIGNMENT, 1);
    this.vq = gl.createVertexArray(); gl.bindVertexArray(this.vq);
    this.qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.vs = gl.createVertexArray(); gl.bindVertexArray(this.vs); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ib); gl.bufferData(gl.ARRAY_BUFFER, 4096 * 48, gl.DYNAMIC_DRAW); this.ibN = 4096;
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i + 1); gl.vertexAttribPointer(i + 1, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i + 1, 1); }
    this.vm = gl.createVertexArray(); this.mb = gl.createBuffer(); gl.bindVertexArray(this.vm); gl.bindBuffer(gl.ARRAY_BUFFER, this.mb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    this.white = this.mk(1, 1, 'rgba8', { data: new Uint8Array([255, 255, 255, 255]) });
    this.black = this.mk(1, 1, 'rgba8', { data: new Uint8Array(4) });
    return true;
  },
  prog(name) {
    let p = this.pr[name]; if (p) return p; const gl = this.gl;
    let vs = VS_FULL, fs;
    if (name === 'stamp') { vs = VS_STAMP; fs = FS_STAMP; } else if (name === 'mesh') { vs = VS_MESH; fs = FS_MESH; }
    else if (typeof FX3D !== 'undefined' && FX3D[name]) { vs = FX3D[name].vs; fs = FX3D[name].fs; }
    else { const b = SH[name] || (typeof FXS !== 'undefined' && FXS[name]); fs = FS_HEAD + b; }
    const mk = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(name + ' 셰이더: ' + gl.getShaderInfoLog(x)); return x; };
    const g = gl.createProgram(); gl.attachShader(g, mk(gl.VERTEX_SHADER, vs)); gl.attachShader(g, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(g);
    if (!gl.getProgramParameter(g, gl.LINK_STATUS) && !gl.isContextLost()) throw Error(name + ' 링크: ' + gl.getProgramInfoLog(g));
    p = { g, u: {} }; const n = gl.getProgramParameter(g, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(g, i), nm = a.name.replace('[0]', ''); p.u[nm] = { l: gl.getUniformLocation(g, a.name), t: a.type, n: a.size }; }
    return this.pr[name] = p;
  },
  mk(w, hh, fmt = 'rgba8', o = {}) {
    const gl = this.gl, F = { rgba8: [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], r8: [gl.R8, gl.RED, gl.UNSIGNED_BYTE], half: this.cap.hf ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE] }[fmt];
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, F[0], w, hh, 0, F[1], F[2], o.data || null);
    const wr = o.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wr); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wr);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.near ? gl.NEAREST : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : o.near ? gl.NEAREST : gl.LINEAR);
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    const T = { t, w, h: hh, fmt }; if (!o.data || o.rt) this.clear(T); return T;
  },
  fb(T) { const gl = this.gl; if (!T.f) { T.f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, T.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.t, 0); } return T.f; },
  free(T) { if (!T || !T.t) return; if (T.f) this.gl.deleteFramebuffer(T.f); this.gl.deleteTexture(T.t); T.t = T.f = null; },
  target(T, r) {
    const gl = this.gl;
    if (T) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb(T)); gl.viewport(0, 0, T.w, T.h); } else { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cvs.width, this.cvs.height); }
    if (r) { gl.enable(gl.SCISSOR_TEST); gl.scissor(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); } else gl.disable(gl.SCISSOR_TEST);
  },
  clear(T, r, c = [0, 0, 0, 0]) { this.target(T, r); this.gl.clearColor(...c); this.gl.clear(this.gl.COLOR_BUFFER_BIT); },
  use(name, U) {
    const gl = this.gl, p = this.prog(name); gl.useProgram(p.g); let unit = 0;
    for (const k in p.u) {
      const u = p.u[k]; let v = U ? U[k] : undefined;
      switch (u.t) {
        case gl.SAMPLER_2D: { const T = v && v.t ? v : this.black; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.uniform1i(u.l, unit++); break; }
        case gl.FLOAT: u.n > 1 ? gl.uniform1fv(u.l, v || new Float32Array(u.n)) : gl.uniform1f(u.l, v || 0); break;
        case gl.INT: case gl.BOOL: gl.uniform1i(u.l, v ? +v : 0); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.l, v || [0, 0]); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, v || [0, 0, 0]); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, v || [0, 0, 0, 0]); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.l, false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.l, false, v); break;
      }
    }
    return p;
  },
  /* 전체 화면 패스. blend: 없음 | 'over' | 'add' */
  pass(name, dst, U, r, blend) {
    const gl = this.gl; this.target(dst, r); this.use(name, U);
    if (blend) { gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); blend === 'add' ? gl.blendFunc(gl.ONE, gl.ONE) : gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND);
    gl.bindVertexArray(this.vq); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
  },
  copy(src, dst, r) { this.pass('copy', dst, { uT: src }, r); },
  read(T, r) { const gl = this.gl, w = r.x1 - r.x0, hh = r.y1 - r.y0, d = new Uint8Array(w * hh * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb(T)); gl.readPixels(r.x0, r.y0, w, hh, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; },
  write(T, r, d) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0, gl.RGBA, gl.UNSIGNED_BYTE, d); },
  upload(T, src, x = 0, y = 0) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); },
  /* 임시 텍스처 (문서 크기) */
  tmp() { return this.pool.pop() || this.mk(this.comp.w, this.comp.h); },
  rel(...t) { for (const x of t) if (x) { if (this.pool.length < 5 && this.comp && x.w === this.comp.w && x.h === this.comp.h) this.pool.push(x); else this.free(x); } },
  setup(w, hh) { // 새 문서 크기
    for (const t of this.pool) this.free(t); this.pool = [];
    for (const k of ['comp', 'work', 'stk', 'stk2']) { this.free(this[k]); this[k] = null; }
    this.comp = this.mk(w, hh); this.work = this.mk(w, hh); this.stk = this.mk(w, hh, 'half'); this.over = null; this.full = { x0: 0, y0: 0, x1: w, y1: hh }; this.region = { ...this.full };
  },

  /* ───── 합성 ───── */
  texOf(n) { if (this.overs && this.overs.has(n)) return this.overs.get(n); return this.over && this.over.node === n ? this.over.tex : n.tex; },
  maskOf(n) { return n.mask && n.mask.on !== false ? this.texOf(n.mask) : null; },
  put(acc, tex, r, o) {
    const m = o.mask, md = blendIx(o.blend);
    if (md === 0 && !o.clip) this.pass('tex', acc.cur, { uT: tex, uOp: o.op, uHasM: !!m, uM: m, uTint: o.tint, uTintA: o.tintA }, r, 'over');
    else { this.pass('blend', acc.alt, { uT: tex, uD: acc.cur, uM: m, uHasM: !!m, uClip: !!o.clip, uOp: o.op, uMode: md }, r); const t = acc.cur; acc.cur = acc.alt; acc.alt = t; }
  },
  acc(r, c) { const a = { cur: this.tmp(), alt: this.tmp() }; this.clear(a.cur, r, c); return a; },
  drop(a) { this.rel(a.cur, a.alt); },
  node(n, acc, r, o) { // 노드 하나를 누적 버퍼에
    if (n.type === 'group') {
      const mk = this.maskOf(n);
      if (n.opacity === 1 && n.blend === 'normal' && !mk && !o.iso && !o.clip) { this.list(n.children, acc, r, o.opt); return; }
      const g = this.acc(r); this.list(n.children, g, r, o.opt); this.put(acc, g.cur, r, { op: n.opacity * (o.op ?? 1), blend: o.plain ? 'normal' : n.blend, mask: mk, clip: o.clip }); this.drop(g); return;
    }
    if (!n.tex) return;
    this.put(acc, this.texOf(n), r, { op: o.plain ? 1 : n.opacity, blend: o.plain ? 'normal' : n.blend, mask: this.maskOf(n), clip: o.clip });
  },
  list(nodes, acc, r, opt = {}) {
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]; const clips = []; while (i + 1 < nodes.length && nodes[i + 1].clip) clips.push(nodes[++i]);
      if (!n.visible || (opt.noPriv && n.priv)) continue;
      const cl = clips.filter(c => c.visible && !(opt.noPriv && c.priv));
      if (!cl.length) { this.node(n, acc, r, { opt }); continue; }
      const iso = this.acc(r); this.node(n, iso, r, { plain: true, iso: true, opt }); for (const c of cl) this.node(c, iso, r, { clip: true, opt });
      this.put(acc, iso.cur, r, { op: n.opacity, blend: n.blend }); this.drop(iso);
    }
  },
  /* 문서 전체 합성 → dst */
  compose(doc, r, dst, opt = {}) {
    const bg = doc.bg.visible && !opt.noBg ? [...doc.bg.color, 1] : [0, 0, 0, 0];
    const acc = this.acc(r, bg);
    if (doc.anim.on && !opt.all) this.animList(doc, acc, r, opt); else this.list(doc.root, acc, r, opt);
    this.copy(acc.cur, dst, r); this.drop(acc);
  },
  animList(doc, acc, r, opt) {
    const F = doc.frames(), a = doc.anim; if (!F.length) return;
    const cur = opt.frame ?? a.cur;
    const one = (f, op, tint) => { const g = this.acc(r); this.list(f, g, r, opt); this.put(acc, g.cur, r, { op, blend: 'normal', tint: tint || [0, 0, 0], tintA: tint ? .75 : 0 }); this.drop(g); };
    const s = a.bg && F.length > 1 ? 1 : 0, e = F.length - (a.fg && F.length > 1 ? 1 : 0);
    if (s) this.list(F[0], acc, r, opt);
    if (!opt.clean) for (let k = a.onion; k > 0; k--) for (const d of [-1, 1]) { const j = cur + d * k; if (j >= s && j < e) one(F[j], a.onionOp * (1 - (k - 1) / (a.onion + .5)), a.onionTint ? (d < 0 ? a.colA : a.colB) : null); }
    if (F[cur]) this.list(F[cur], acc, r, opt);
    if (e < F.length && cur !== F.length - 1) this.list(F[F.length - 1], acc, r, opt);
  },
  touch(r) { this.region = rUnion(this.region, r || this.full); this.dirtyView = true; },
};
