import{m as nt,t as Ut}from"./env.BKlmAvWq.js";const qt=`#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`,It=`#version 300 es
precision highp float;
out vec4 o;
uniform vec2 uRes; uniform float uDpr, uT, uCap, uTop, uDepth;
uniform sampler2D uMask, uSoft, uWave, uLine, uFishTex;
uniform vec4 uFish;   // x, y, angle, length
uniform vec4 uSwim;   // facing (-1..1), tail phase, effort, bend
uniform vec3 uBub[12];

float caustic(vec2 p, float t){
  // Overlapping bent waves; where they line up you get the bright net seen on a pool floor.
  vec2 i = p; float c = 1.; const float k = .0052;
  for (int n = 0; n < 4; n++){
    float s = t * (1. - 3.2 / float(n + 1));
    i = p + vec2(cos(s - i.x) + sin(s + i.y), sin(s - i.y) + cos(s + i.x));
    c += 1. / length(vec2(p.x / (sin(i.x + s) / k), p.y / (cos(i.y + s) / k)));
  }
  c = 1.17 - pow(c / 4., 1.4);
  return clamp(pow(abs(c), 8.), 0., 1.);
}
vec4 fish(vec2 q){
  vec2 d = q - uFish.xy; float c = cos(uFish.z), s = sin(uFish.z);
  d = vec2(c * d.x + s * d.y, -s * d.x + c * d.y) / uFish.w;
  float f = uSwim.x; d.x /= (f < 0. ? -1. : 1.) * max(.24, abs(f));
  float t = clamp(.5 - d.x, 0., 1.2);              // 0 at the nose, 1 at the tail tip
  float back = smoothstep(.42, 1., t);
  // The tail sweeps towards and away from us (it shortens) and a small wave runs down the body.
  d.x /= 1. ; float x = d.x - (-.02) ;
  x = mix(x, (x + .02) * (1. + .2 * uSwim.z * sin(uSwim.y)) - .02, back);
  float y = d.y + (.008 + .075 * t * t) * uSwim.z * sin(5.2 * t - uSwim.y) + uSwim.w * (t - .25) * (t - .25);
  vec2 uv = vec2(x + .5, y * 1.6 + .5);
  if (uv.x < 0. || uv.x > 1. || uv.y < 0. || uv.y > 1.) return vec4(0.);
  return texture(uFishTex, uv);
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr, uv = p / uRes;
  float m = texture(uMask, uv).a;
  if (m < .004) { o = vec4(0.); return; }
  float e = max(1., uCap * .012);
  vec2 sx = vec2(e, 0.) / uRes, sy = vec2(0., e) / uRes;
  vec2 soft = texture(uSoft, uv).rg;
  vec2 g1 = vec2(texture(uSoft, uv + sx).r - texture(uSoft, uv - sx).r, texture(uSoft, uv + sy).r - texture(uSoft, uv - sy).r); // points inward
  float gl1 = length(g1); vec2 gn = gl1 > .001 ? g1 / gl1 : vec2(0.);
  float rim = 1. - smoothstep(.5, .98, soft.r);     // the curved glass edge
  float thick = smoothstep(.45, .95, soft.g);

  float ws = uCap * .035;
  vec2 wx = vec2(ws, 0.) / uRes, wy = vec2(0., ws) / uRes;
  vec2 n = vec2(texture(uWave, uv + wx).r - texture(uWave, uv - wx).r, texture(uWave, uv + wy).r - texture(uWave, uv - wy).r);
  float surf = uTop + texture(uLine, vec2(uv.x, .5)).r;
  float d = p.y - surf;                             // depth below the surface

  // --- glass above the water
  vec3 L = normalize(vec3(-.45, -.8, .5));
  float lit = max(0., dot(-gn, L.xy)), under = max(0., dot(gn, L.xy));
  vec3 glass = vec3(.93, .97, .95);
  float ga = .13 + rim * (.2 + .55 * lit);

  // --- water
  vec2 q = p + n * uCap * .55 + gn * rim * uCap * .07;
  float dep = clamp((q.y - surf) / uDepth, 0., 1.);
  vec3 col = mix(vec3(.50, .88, .86), vec3(.07, .53, .60), smoothstep(0., .5, dep));
  col = mix(col, vec3(.01, .25, .37), smoothstep(.4, 1.05, dep));
  vec2 cp = q / uCap * 3.1 + vec2(uT * .05, 0.);
  float ca = caustic(mod(cp, 6.28318) - 250., uT * .55); ca = max(ca, .7 * caustic(mod(cp * 1.7 + 2., 6.28318) - 250., uT * .42 + 9.));
  col += vec3(.75, 1., .92) * ca * mix(.62, .34, dep);
  float shaft = sin((q.x + q.y * .55) / uCap * 2.3 + uT * .16) * sin((q.x + q.y * .55) / uCap * 5.1 - uT * .11);
  col += vec3(.5, .8, .72) * smoothstep(.1, 1., shaft) * .24 * (1. - dep);
  // the fish's shadow on the back wall, then the fish
  float sh = fish(q - vec2(.07, .11) * uCap).a;
  col *= 1. - .3 * sh;
  vec4 F = fish(q);
  vec3 fc = F.rgb * (1. + .4 * ca) + F.a * vec3(.0, .03, .035) * dep;
  col = col * (1. - F.a) + fc;
  for (int i = 0; i < 12; i++){
    vec3 b = uBub[i]; if (b.z <= 0.) continue;
    vec2 r = (p - b.xy) / b.z; float l = length(r); if (l > 1.) continue;
    float ring = smoothstep(.62, .95, l) * (1. - smoothstep(.95, 1., l));
    col += vec3(.85, 1., .97) * (ring * .6 + .08 + smoothstep(.34, .1, length(r - vec2(-.35, -.4))) * .8);
  }
  // light catching the ripples
  vec3 N = normalize(vec3(-n * 5., 1.));
  col += vec3(1., 1., .97) * pow(max(0., dot(reflect(vec3(0., 0., -1.), N), normalize(vec3(-.35, -.55, .75)))), 26.) * .75;
  col += (n.x + n.y) * -.55 * vec3(.8, 1., .95);
  // glass edge: dark on one side, bright on the other
  col *= mix(.74, 1., thick); col *= 1. - rim * under * .3;
  col += glass * rim * rim * lit * .6;
  // the surface: a bright skin and a glow just beneath it
  float px = 1. / uDpr;
  float wet = smoothstep(-px, px, d);
  col += vec3(.9, 1., .97) * (exp(-max(d, 0.) / (uCap * .012)) * .75 + exp(-max(d, 0.) / (uCap * .07)) * .22);
  vec4 above = vec4(glass * ga, ga);
  vec4 water = vec4(clamp(col, 0., 1.), 1.) * .97;
  o = mix(above, water, wet) * m;
}`;function Xt(){const I=document.createElement("canvas");I.width=1024,I.height=640;const o=I.getContext("2d"),it=s=>new Path2D(s),T=(s,m,w,L,E,W,n=1)=>{const Y=it(s);o.save(),o.globalAlpha=n;const h=o.createLinearGradient(m,w,L,E);h.addColorStop(0,"rgba(243,92,18,1)"),h.addColorStop(.45,"rgba(255,140,38,.92)"),h.addColorStop(1,"rgba(255,214,150,.62)"),o.fillStyle=h,o.fill(Y),o.clip(Y),o.lineWidth=2.6,o.strokeStyle="rgba(255,236,196,.55)",W.forEach(([Z,q,X,et,z,j])=>{o.beginPath(),o.moveTo(Z,q),o.quadraticCurveTo(X,et,z,j),o.stroke()}),o.restore()},t=(s,m)=>Array.from({length:s},(w,L)=>m(L/(s-1)));T("M352 318 C 270 268 190 150 40 96 C 70 176 92 230 150 290 C 176 312 176 326 150 350 C 86 408 60 470 30 560 C 190 508 276 380 352 334 Z",352,326,40,330,t(17,s=>[350,326,230,326+(s-.5)*230,10,326+(s-.5)*560])),T("M640 178 C 600 92 520 52 418 64 C 446 116 420 170 404 226 C 480 190 570 178 640 190 Z",540,200,450,60,t(12,s=>[410+s*220,226-s*36,400+s*200,140,400+s*130,40])),T("M612 452 C 590 520 540 566 470 584 C 494 536 500 492 540 440 Z",580,446,480,580,t(8,s=>[545+s*60,444,520+s*60,510,455+s*90,590]),.95),T("M452 420 C 420 480 370 512 308 516 C 340 474 356 432 400 396 Z",430,410,320,512,t(7,s=>[400+s*50,408,370+s*50,460,296+s*80,520]),.95);const ht=it("M930 322 C 914 262 830 178 690 168 C 540 160 420 236 338 306 C 326 318 326 330 338 342 C 420 404 540 474 690 462 C 830 450 914 384 930 334 C 932 330 932 326 930 322 Z"),A=o.createLinearGradient(0,165,0,465);A.addColorStop(0,"#d8380a"),A.addColorStop(.26,"#f7620f"),A.addColorStop(.55,"#ff9226"),A.addColorStop(.8,"#ffc56a"),A.addColorStop(1,"#ffe9c0"),o.fillStyle=A,o.fill(ht),o.save(),o.clip(ht);for(let s=0;s<15;s++)for(let m=0;m<24;m++){const w=330+m*21+s%2*10.5,L=178+s*20;if(w>752)continue;const E=Math.min(1,(762-w)/90)*(1-Math.max(0,(L-380)/130));o.beginPath(),o.arc(w+6,L,12.5,Math.PI*.55,Math.PI*1.45),o.strokeStyle=`rgba(176,40,0,${.36*E})`,o.lineWidth=2.4,o.stroke(),o.beginPath(),o.arc(w+9,L,12.5,Math.PI*.62,Math.PI*1.38),o.strokeStyle=`rgba(255,232,170,${.42*E})`,o.lineWidth=2,o.stroke()}const $=o.createRadialGradient(660,236,10,660,236,230);$.addColorStop(0,"rgba(255,246,214,.62)"),$.addColorStop(1,"rgba(255,246,214,0)"),o.save(),o.translate(0,130),o.scale(1,.44),o.fillStyle=$,o.fillRect(380,0,560,480),o.restore();const B=o.createRadialGradient(850,330,8,838,326,110);B.addColorStop(0,"rgba(255,196,110,.75)"),B.addColorStop(1,"rgba(255,150,50,0)"),o.fillStyle=B,o.fillRect(700,190,240,260),o.beginPath(),o.moveTo(776,214),o.quadraticCurveTo(726,318,784,424),o.strokeStyle="rgba(170,38,0,.55)",o.lineWidth=6,o.stroke(),o.beginPath(),o.moveTo(770,218),o.quadraticCurveTo(718,318,776,424),o.strokeStyle="rgba(255,226,160,.6)",o.lineWidth=3,o.stroke(),o.restore(),T("M742 356 C 700 352 640 382 590 446 C 660 452 726 430 762 384 Z",748,366,600,444,t(8,s=>[748,366,690,372+s*44,580+s*80,440+s*20]),.96),o.beginPath(),o.moveTo(931,340),o.quadraticCurveTo(912,352,894,350),o.strokeStyle="rgba(140,30,0,.75)",o.lineWidth=5,o.lineCap="round",o.stroke();const H=(s,m,w,L)=>{o.beginPath(),o.arc(s,m,w,0,6.2832),o.fillStyle=L,o.fill()};return H(856,284,29,"#ffd98a"),H(856,284,25.5,"#fff4d8"),H(859,284,18.5,"#130c0a"),H(866,276,6.4,"#fff"),H(853,292,3,"rgba(255,255,255,.7)"),I}function Bt(I){const o=I.querySelector('[data-layer="name"]'),it=o.querySelector("[data-name]"),T=o.querySelector("[data-name-canvas]"),t=T.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,powerPreference:"high-performance"});if(!t)return null;const ht=Array.from(it.querySelectorAll("[data-word]")),A=24,$=.72;let B=Math.min(window.devicePixelRatio||1,2);const H=(e,i)=>{const c=t.createShader(e);if(t.shaderSource(c,i),t.compileShader(c),!t.getShaderParameter(c,t.COMPILE_STATUS))throw new Error(t.getShaderInfoLog(c)||"shader");return c},s=t.createProgram();try{if(t.attachShader(s,H(t.VERTEX_SHADER,qt)),t.attachShader(s,H(t.FRAGMENT_SHADER,It)),t.linkProgram(s),!t.getProgramParameter(s,t.LINK_STATUS))throw new Error("link")}catch(e){return console.warn("[water]",e),null}t.useProgram(s),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),t.STATIC_DRAW),t.enableVertexAttribArray(t.getAttribLocation(s,"a")),t.vertexAttribPointer(t.getAttribLocation(s,"a"),2,t.FLOAT,!1,0,0);const m=e=>t.getUniformLocation(s,e),w={res:m("uRes"),dpr:m("uDpr"),t:m("uT"),cap:m("uCap"),top:m("uTop"),depth:m("uDepth"),fish:m("uFish"),swim:m("uSwim"),bub:m("uBub")},L=(e,i,c=!1)=>{const r=t.createTexture();return t.activeTexture(t.TEXTURE0+e),t.bindTexture(t.TEXTURE_2D,r),t.uniform1i(m(i),e),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_S,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_WRAP_T,t.CLAMP_TO_EDGE),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MIN_FILTER,c?t.LINEAR_MIPMAP_LINEAR:t.LINEAR),t.texParameteri(t.TEXTURE_2D,t.TEXTURE_MAG_FILTER,t.LINEAR),r};L(0,"uMask"),L(1,"uSoft"),L(2,"uWave"),L(3,"uLine"),L(4,"uFishTex",!0),t.pixelStorei(t.UNPACK_ALIGNMENT,1),t.pixelStorei(t.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),t.activeTexture(t.TEXTURE4),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,t.RGBA,t.UNSIGNED_BYTE,Xt()),t.generateMipmap(t.TEXTURE_2D);let E=0,W=0,n=100,Y=[],h=0,Z=0,q=6,X=new Float32Array(0),et=new Float32Array(0),z=new Float32Array(0),j=new Float32Array(0),ut=new Float32Array(0),C=0,G=0,dt=[],F=10,st=0,Et=[];function bt(){const e=o.getBoundingClientRect(),i=e.width/(o.offsetWidth||e.width)||1;E=o.offsetWidth+A*2,W=o.offsetHeight+A*2,Object.assign(T.style,{left:`${-A}px`,top:`${-A}px`,width:`${E}px`,height:`${W}px`}),T.width=Math.round(E*B),T.height=Math.round(W*B);const c=document.createElement("canvas");c.width=T.width,c.height=T.height;const r=c.getContext("2d",{willReadFrequently:!0});r.setTransform(B,0,0,B,0,0);const d=getComputedStyle(it);r.font=`${d.fontWeight} ${d.fontSize} ${d.fontFamily}`,r.fontStretch="condensed",r.letterSpacing=d.letterSpacing==="normal"?"0px":d.letterSpacing,n=r.measureText("DEEPANSH").actualBoundingBoxAscent||parseFloat(d.fontSize)*.72,r.fillStyle="#fff",Y=[];let p=!0;if(ht.forEach(f=>{const D=f.getBoundingClientRect(),S=(f.textContent||"").trim().toUpperCase(),y=(D.left-e.left)/i+A,g=(D.top-e.top)/i+A+(D.height/i+n)/2,N=r.measureText(S).width;Math.abs(N-D.width/i)/(D.width/i)>.04&&(p=!1),r.fillText(S,y,g),Y.push({top:g-n,base:g,l:y,r:y+N})}),!p)return!1;t.viewport(0,0,T.width,T.height),t.activeTexture(t.TEXTURE0),t.texImage2D(t.TEXTURE_2D,0,t.RGBA,t.RGBA,t.UNSIGNED_BYTE,c),C=Math.ceil(E/2),G=Math.ceil(W/2);const b=document.createElement("canvas");b.width=C,b.height=G;const k=b.getContext("2d",{willReadFrequently:!0});k.drawImage(c,0,0,C,G);const v=k.getImageData(0,0,C,G).data,R=new Float32Array(C*G);for(let f=0;f<R.length;f++)R[f]=v[f*4+3]/255;const rt=(f,D)=>{let S=f.slice(),y=new Float32Array(f.length);const g=Math.max(1,Math.round(D)),N=g*2+1;for(let U=0;U<2;U++){for(let x=0;x<G;x++){let P=0;const u=x*C;for(let M=-g;M<C;M++)M+g<C&&(P+=S[u+M+g]),M-g-1>=0&&(P-=S[u+M-g-1]),M>=0&&(y[u+M]=P/N)}for(let x=0;x<C;x++){let P=0;for(let u=-g;u<G;u++)u+g<G&&(P+=y[(u+g)*C+x]),u-g-1>=0&&(P-=y[(u-g-1)*C+x]),u>=0&&(S[u*C+x]=P/N)}}return S},wt=rt(R,n*.013),Mt=rt(R,n*.034);rt(R,n*.09);const J=new Uint8Array(C*G*2);for(let f=0;f<R.length;f++)J[f*2]=wt[f]*255,J[f*2+1]=Mt[f]*255;t.activeTexture(t.TEXTURE1),t.texImage2D(t.TEXTURE_2D,0,t.RG8,C,G,0,t.RG,t.UNSIGNED_BYTE,J),Et=[],dt=[],F=n*.09,st=Math.ceil(E/F);const Tt=(f,D)=>{const S=Math.round(f/2),y=Math.round(D/2);return S<0||y<0||S>=C||y>=G?0:R[y*C+S]};for(let f=0;f<W;f+=F)for(let D=0;D<st;D++){const S=D*F;let y=0,g=0;for(let N=-5;N<=5;N++){const U=N*.25,x=Math.cos(U),P=Math.sin(U);let u=0;for(let M=-4;M<=4;M++)for(let at=-1;at<=1;at++)u+=Tt(S+(M*x*.115-at*P*.09)*n*$,f+(M*P*.115+at*x*.09)*n*$);u=u/27-Math.abs(N)*.012,u>y&&(y=u,g=U)}dt.push({s:y,a:g}),y>.8&&f>Y[0].top+n*.3&&Et.push([S,f])}return q=n/24,h=Math.ceil(E/q),Z=Math.ceil(W/q),X=new Float32Array(h*Z),et=new Float32Array(h*Z),z=new Float32Array(h),j=new Float32Array(h),ut=new Float32Array(h),!0}const l={x:0,y:0,px:0,py:0,seen:-1e9,fresh:!0},a={x:0,y:0,vx:0,vy:0,a:0,face:1,dir:1,ph:0,eff:.4,bend:0,tx:0,ty:0,next:0},Rt=Array.from({length:12},()=>({x:0,y:0,r:0,s:0,p:0}));let ct=nt?0:1,O=0,pt=0;const _=(e,i,c)=>Math.max(i,Math.min(c,e)),lt=()=>Y[0].top,V=()=>Y[Y.length-1].base,St=()=>{const e=lt()+n*.13;return V()+n*.08-(V()+n*.08-e)*(1-Math.pow(1-ct,2.2))},At=(e,i,c,r)=>{const d=e/q,p=i/q,b=c/q;for(let k=Math.max(1,Math.floor(p-b));k<=Math.min(Z-2,p+b);k++)for(let v=Math.max(1,Math.floor(d-b));v<=Math.min(h-2,d+b);v++){const R=1-Math.hypot(v-d,k-p)/b;R>0&&(et[k*h+v]+=r*R*R)}},xt=(e,i,c=n*(.018+Math.random()*.03))=>{const r=Rt.find(d=>d.r<=0);r&&Object.assign(r,{x:e,y:i,r:c,s:.5+Math.random()*.5,p:Math.random()*6})};function Ct(){if(O+=1/60,ct<1){ct=Math.min(1,ct+1/130);for(let r=0;r<h;r++)j[r]+=(Math.random()-.5)*n*.012*(1-ct)}const e=l.x-l.px,i=l.y-l.py,c=Math.hypot(e,i);if(c>.4&&l.y>lt()-n*.5&&l.y<V()+n*.5){const r=Math.min(8,Math.ceil(c/(n*.12))),d=_(c/n,0,.5);for(let v=1;v<=r;v++)At(l.px+e*v/r,l.py+i*v/r,n*.24,-d*.5/Math.sqrt(r));const p=1-_((l.y-St())/n,0,.8),b=l.x/q,k=n*.55/q;for(let v=Math.max(0,Math.floor(b-k));v<Math.min(h,b+k);v++){const R=(v-b)/k;j[v]+=(i*.09-Math.abs(e)*.05+e*R*-.12)*(1-R*R)*p}c>n*.2&&Math.random()<.12&&xt(l.x+(Math.random()-.5)*n*.2,l.y)}l.px=l.x,l.py=l.y;for(let r=1;r<Z-1;r++)for(let d=1,p=r*h+1;d<h-1;d++,p++)et[p]=(et[p]+((X[p-1]+X[p+1]+X[p-h]+X[p+h])*.25-X[p])*.42)*.978;for(let r=0;r<X.length;r++)X[r]=(X[r]+et[r])*.996;for(let r=0;r<h;r++){const d=z[Math.max(0,r-1)],p=z[Math.min(h-1,r+1)];j[r]=(j[r]+(d+p-2*z[r])*.2-z[r]*.006)*.982}for(let r=0;r<h;r++){z[r]=_(z[r]+j[r],-n*.1,n*.2);const d=r*q/n;ut[r]=z[r]+n*(.014*Math.sin(d*2.6+O*1.5)+.009*Math.sin(d*5.3-O*2.1))}kt(),Rt.forEach(r=>{r.r<=0||(r.p+=.12,r.y-=n*.0075*(.6+r.s),r.x+=Math.sin(r.p)*n*.002,r.y<St()+ut[_(Math.round(r.x/q),0,h-1)]+r.r&&(j[_(Math.round(r.x/q),0,h-1)]-=r.r*.25,r.r=0))}),Math.random()<.004&&xt(a.x+a.dir*n*.35,a.y)}function kt(){const e=n*$,i=O-l.seen<3.2,c=lt()+n*.36,r=V()-n*.2,d=A+n*.3,p=E-A-n*.3;if(i){const U=_(l.x-a.dir*e*.3,d,p),x=_(l.y,c,r);if(a.tx=U,a.ty=x,Math.hypot(U-a.x,x-a.y)<n*.8){let P=-1;const u=5,M=Math.round(U/F),at=Math.round(x/F);for(let Q=at-u;Q<=at+u;Q++)for(let tt=M-u;tt<=M+u;tt++){const Dt=dt[Q*st+tt];if(!Dt||tt<0||tt>=st||Q*F<c||Q*F>r)continue;const Pt=Dt.s-.62*Math.hypot(tt*F-U,Q*F-x)/n-.12*Math.hypot(tt*F-a.x,Q*F-a.y)/n;Pt>P&&(P=Pt,a.tx=tt*F,a.ty=Q*F)}}}else if(O>a.next||Math.hypot(a.tx-a.x,a.ty-a.y)<n*.12){const U=Et.filter(([P,u])=>{const M=Math.abs(P-a.x);return M>n*.5&&M<n*2.6&&u>c&&u<r}),x=U[Math.random()*U.length|0];x&&(a.tx=_(x[0],d,p),a.ty=x[1]),a.next=O+2.4+Math.random()*2.6}const b=a.tx-a.x,k=a.ty-a.y,v=Math.hypot(b,k)||1,R=n*(i?.085:.017),rt=Math.min(R,v*(i?.075:.03)),wt=b/v*rt-a.vx,Mt=k/v*rt-a.vy,J=Math.hypot(wt,Mt)||1,Tt=n*(i?.0052:.0012);a.vx+=wt/J*Math.min(J,Tt),a.vy+=Mt/J*Math.min(J,Tt),a.x+=a.vx,a.y+=a.vy+Math.sin(O*1.7)*n*7e-4;const f=Math.hypot(a.vx,a.vy)/n;b*a.dir<-n*.14&&(a.dir=-a.dir),a.face+=_(a.dir-a.face,-.11,.11);const D=_(Math.atan2(a.vy,Math.abs(a.vx)+n*.012),-.8,.8)*Math.min(1,f*40),S=dt[Math.round(a.y/F)*st+Math.round(a.x/F)],y=1-_(f*45,0,1),g=D*(a.face<0?-1:1)*(1-y)+(S?S.a:0)*y,N=a.a;a.a+=(g-a.a)*(y>.5?.06:.12),a.bend+=(_((a.a-N)*5,-.25,.25)-a.bend)*.1,a.eff+=(_(.42+f*14,.42,1.25)-a.eff)*.08,a.ph+=.085+f*4.2,f>.012&&At(a.x-a.dir*e*.3,a.y,n*.16,Math.sin(a.ph)*f*.55)}const mt=new Float32Array(36);function ft(){const e=t;e.activeTexture(e.TEXTURE2),e.texImage2D(e.TEXTURE_2D,0,e.R16F,h,Z,0,e.RED,e.FLOAT,X),e.activeTexture(e.TEXTURE3),e.texImage2D(e.TEXTURE_2D,0,e.R16F,h,1,0,e.RED,e.FLOAT,ut),e.uniform2f(w.res,E,W),e.uniform1f(w.dpr,B),e.uniform1f(w.t,O+20),e.uniform1f(w.cap,n),e.uniform1f(w.top,St()),e.uniform1f(w.depth,V()-lt()),e.uniform4f(w.fish,a.x,a.y,a.a,n*$),e.uniform4f(w.swim,a.face,a.ph,a.eff,a.bend),Rt.forEach((i,c)=>{mt[c*3]=i.x,mt[c*3+1]=i.y,mt[c*3+2]=i.r}),e.uniform3fv(w.bub,mt),e.drawArrays(e.TRIANGLES,0,3)}let K=0,vt=0,yt=0;const Ft=()=>window.scrollY<window.innerHeight*.95&&!document.hidden,_t=e=>{K=0;const i=vt?Math.min(60,e-vt):16.7;vt=e,pt+=i;let c=0;for(;pt>=16.6&&c<4;)Ct(),pt-=16.6,c++;c===4&&(pt=0),c&&ft(),yt=_(yt+(i>26?1:-.5),0,60),yt>45&&B>1&&(B=1,yt=0,bt()),Ft()&&nt&&(K=requestAnimationFrame(_t))},ot=()=>{!K&&Ft()&&(vt=0,nt?K=requestAnimationFrame(_t):ft())};if(!bt())return null;if(I.classList.add("has-canvas"),a.x=a.tx=nt?A+n*.3:E*.3,a.y=a.ty=V()-n*.4,!nt)for(let e=0;e<4;e++)xt(E*(.15+e*.22),V()-n*.4);ft();const gt=(e,i)=>{const c=T.getBoundingClientRect();l.x=(e-c.left)*(E/c.width),l.y=(i-c.top)*(W/c.height),l.seen=O,l.fresh&&(l.px=l.x,l.py=l.y,l.fresh=!1),ot()};nt&&(I.addEventListener("pointermove",e=>gt(e.clientX,e.clientY),{passive:!0}),I.addEventListener("pointerdown",e=>{gt(e.clientX,e.clientY),At(l.x,l.y,n*.32,-.32);for(let i=0;i<3;i++)xt(l.x+(Math.random()-.5)*n*.3,l.y)},{passive:!0}),Ut&&I.addEventListener("touchmove",e=>{const i=e.touches[0];i&&gt(i.clientX,i.clientY)},{passive:!0}),I.addEventListener("pointerleave",()=>{l.fresh=!0})),window.addEventListener("scroll",ot,{passive:!0}),document.addEventListener("visibilitychange",ot);let Lt=0;return new ResizeObserver(()=>{clearTimeout(Lt),Lt=window.setTimeout(()=>{bt()&&(a.x=_(a.x,0,E),a.y=_(a.y,lt(),V()),ft(),ot())},150)}).observe(o),window.addEventListener("pageshow",e=>{e.persisted&&ot()}),T.addEventListener("webglcontextlost",()=>{I.classList.remove("has-canvas"),T.style.display="none"}),{play(){ot()},sweep(){},get points(){return 0},get active(){return!0},test:{run(e){cancelAnimationFrame(K),K=-1;for(let i=0;i<e;i++)Ct();ft()},move:gt,fish:a,stop(){cancelAnimationFrame(K),K=-1}}}}export{Bt as createWaterName};
