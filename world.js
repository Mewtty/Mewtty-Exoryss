// Dibujo del mundo de Exoryss con WebGL: el suelo de cada chunk se pinta una vez en una textura
// (todo con código) y luego solo se dibuja. Encima van los árboles, rocas y el dron.
(function (root) {
  'use strict';
  var W = root.ExorWorld, CS = W.CS, DN = W.DN, BORDER = W.BORDER;
  var DT = 64; // textura de datos de tamaño potencia de 2 (los datos ocupan 36 x 36)

  // ---------- Shaders ----------
  var QUAD_VS = [
    'attribute vec2 aPos;',
    'varying vec2 vUV;',
    'void main(){ vUV = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }'
  ].join('\n');

  // Ruido periódico: el origen del chunk se envuelve cada 4096 casillas y la rejilla del ruido cada 256,
  // así no hay costuras entre chunks y la precisión no se pierde lejos del centro.
  var NOISE = [
    'float hash(vec2 p){ p = mod(p,256.); vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }',
    'vec2 hash2(vec2 p){ p = mod(p,256.); vec3 p3 = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); p3 += dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }',
    'float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);',
    '  return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x), mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),u.x), u.y); }',
    'float fb2(vec2 p){ return vn(p)*0.62 + vn(p*2.+vec2(17.,31.))*0.38; }',
    'float fb3(vec2 p){ return vn(p)*0.53 + vn(p*2.+vec2(17.,31.))*0.30 + vn(p*4.+vec2(5.,73.))*0.17; }',
    // devuelve (distancia al punto, distancia al borde de la celda)
    'vec2 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8.;',
    '  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec2 r=o+hash2(i+o)*0.85+0.075-f; float d=dot(r,r);',
    '    if(d<d1){ d2=d1; d1=d; } else if(d<d2){ d2=d; } }',
    '  d1=sqrt(d1); d2=sqrt(d2); return vec2(d1, d2-d1); }',
    'float ss(float a,float b,float x){ return smoothstep(a,b,x); }'
  ].join('\n');

  var GROUND_BAKE = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'uniform sampler2D uD1, uD2, uD3;',
    'uniform vec2 uOrig;',
    'uniform float uPx;',
    'varying vec2 vUV;',
    NOISE,
    'const float TAU = 6.2831853;',
    // interpolación hecha a mano (la del hardware pierde precisión con 8 bits)
    'vec4 bil(sampler2D t, vec2 l){ vec2 p = l + ' + BORDER.toFixed(1) + '; vec2 i = floor(p), f = fract(p);',
    '  vec4 a = texture2D(t,(i+vec2(0.5,0.5))/' + DT.toFixed(1) + '), b = texture2D(t,(i+vec2(1.5,0.5))/' + DT.toFixed(1) + ');',
    '  vec4 c = texture2D(t,(i+vec2(0.5,1.5))/' + DT.toFixed(1) + '), d = texture2D(t,(i+vec2(1.5,1.5))/' + DT.toFixed(1) + ');',
    '  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }',
    'vec4 F1(vec2 l){ return bil(uD1,l); }',
    'vec4 F2(vec2 l){ return bil(uD2,l); }',
    'float HP(vec2 l){ vec4 v = bil(uD3,l); return (v.r*65280. + v.g*255.)/65535.; }',
    // ---- texturas por bioma ----
    'vec3 grass(vec2 P, vec3 dark, vec3 base, vec3 lite){',
    '  float big = fb3(P*0.0625), mid = fb3(P*0.5);',
    '  vec3 c = mix(dark, base, ss(0.28,0.72,big));',
    '  c = mix(c, lite, ss(0.52,0.82,mid)*0.7);',
    '  float bl = vn(P*4.+vec2(3.,7.))*0.5 + vn(vec2(P.x+P.y,P.x-P.y)*3.+vec2(11.,2.))*0.5;',
    '  c *= 0.74 + 0.52*bl*bl*1.6;',
    '  float tuft = vor(P*1.5).x; c *= 0.92 + 0.12*ss(0.6,0.1,tuft);',
    '  return c; }',
    'vec3 snow(vec2 P){',
    '  float dr = fb3(P*0.125), d2 = fb2(P*1.);',
    '  vec3 c = mix(vec3(0.74,0.81,0.90), vec3(0.95,0.97,1.0), ss(0.30,0.72,dr));',
    '  c -= (d2-0.5)*0.07;',
    '  float sp = step(0.986, hash(floor(P*8.)+vec2(41.,9.)));',
    '  return c + sp*vec3(0.10,0.10,0.12); }',
    'vec3 bNivaria(vec2 P){',
    '  vec3 c = snow(P);',
    '  float bare = ss(0.70,0.78, fb3(P*0.25+vec2(9.,4.)));',
    '  vec3 moss = mix(vec3(0.46,0.53,0.58), vec3(0.62,0.68,0.74), vn(P*4.));',
    '  return mix(c, moss, bare*0.55); }',
    'vec3 bCryhalis(vec2 P){',
    '  float st = vn(vec2(P.x*0.25,P.y*2.)) *0.6 + vn(vec2(P.x*1.,P.y*6.))*0.4;',
    '  vec3 c = mix(vec3(0.70,0.80,0.90), vec3(0.88,0.94,1.0), ss(0.3,0.75,st));',
    '  float ice = ss(0.55,0.65, fb3(P*0.125+vec2(3.,8.)));',
    '  vec2 v = vor(P*0.75);',
    '  vec3 ic = mix(vec3(0.55,0.72,0.86), vec3(0.72,0.86,0.96), v.x);',
    '  ic = mix(vec3(0.38,0.55,0.72), ic, ss(0.0,0.06,v.y));',
    '  c = mix(c, ic, ice);',
    '  return c + step(0.99, hash(floor(P*8.)))*0.1; }',
    'vec3 bVelmora(vec2 P){',
    '  float big = fb3(P*0.125), mid = fb2(P*0.75);',
    '  vec3 c = mix(vec3(0.12,0.17,0.11), vec3(0.21,0.30,0.17), ss(0.3,0.7,big));',
    '  c = mix(c, vec3(0.33,0.26,0.15), ss(0.55,0.8,mid)*0.7);',
    '  float nd = vn(P*5.) * vn(P*2.5+vec2(9.,1.));',
    '  c *= 0.80 + 0.45*nd;',
    '  float ms = ss(0.62,0.75, fb3(P*0.5+vec2(31.,7.)));',
    '  return mix(c, vec3(0.30,0.42,0.18)*(0.8+0.4*vn(P*5.)), ms*0.8); }',
    'vec3 bVerdalis(vec2 P){',
    '  vec3 c = grass(P, vec3(0.24,0.42,0.15), vec3(0.36,0.58,0.22), vec3(0.55,0.72,0.30));',
    '  vec2 cell = floor(P*4.); vec2 fr = fract(P*4.)-0.5;',
    '  float h1 = hash(cell+vec2(7.,3.)), h2 = hash(cell+vec2(1.,19.));',
    '  float fz = ss(0.55,0.7, fb3(P*0.25+vec2(2.,40.)));',
    '  if(h1 > 0.985 - fz*0.03){',
    '    vec3 fc = h2<0.33 ? vec3(0.96,0.95,0.90) : h2<0.66 ? vec3(0.98,0.84,0.25) : vec3(0.66,0.45,0.90);',
    '    float d = length(fr - (hash2(cell)-0.5)*0.4);',
    '    c = mix(c, fc, ss(0.24,0.12,d));',
    '  }',
    '  return c; }',
    'vec3 bSylvaren(vec2 P){',
    '  vec3 c = grass(P, vec3(0.16,0.31,0.11), vec3(0.25,0.44,0.16), vec3(0.38,0.55,0.22));',
    '  float lit = ss(0.55,0.75, fb3(P*0.25+vec2(13.,5.)));',
    '  vec2 v = vor(P*2.5);',
    '  vec3 leaf = mix(vec3(0.38,0.27,0.14), vec3(0.55,0.40,0.18), hash(floor(P*2.5)+vec2(5.,5.)));',
    '  leaf *= 0.8 + 0.3*ss(0.0,0.1,v.y);',
    '  return mix(c, leaf, lit*0.85); }',
    'vec3 bMirelos(vec2 P, inout float wet){',
    '  float big = fb3(P*0.125);',
    '  vec3 c = mix(vec3(0.24,0.22,0.13), vec3(0.25,0.33,0.15), ss(0.35,0.65,big));',
    '  c *= 0.8 + 0.4*vn(P*5.)*vn(P*2.+vec2(3.,3.));',
    '  float pd = fb3(P*0.25+vec2(70.,11.));',
    '  float puddle = ss(0.60,0.63,pd);',
    '  vec3 pw = mix(vec3(0.11,0.15,0.10), vec3(0.17,0.22,0.15), ss(0.63,0.75,pd));',
    '  c = mix(c, vec3(0.17,0.16,0.09), ss(0.55,0.60,pd)*(1.-puddle));',
    '  wet = max(wet, puddle*0.7);',
    '  return mix(c, pw, puddle); }',
    'vec3 bOcreth(vec2 P){',
    '  vec3 c = grass(P, vec3(0.52,0.42,0.21), vec3(0.70,0.60,0.32), vec3(0.84,0.74,0.43));',
    '  float bare = ss(0.62,0.72, fb3(P*0.25+vec2(23.,61.)));',
    '  vec3 dirt = mix(vec3(0.50,0.38,0.25), vec3(0.62,0.49,0.33), vn(P*4.));',
    '  return mix(c, dirt, bare*0.8); }',
    'vec3 bAskaran(vec2 P){',
    '  float w = fb3(P*0.0625);',
    '  float ph = (P.x + P.y*0.5)*TAU/16. + w*7.;',
    '  float du = sin(ph); float duc = cos(ph);',
    '  vec3 c = vec3(0.87,0.73,0.48);',
    '  c *= 0.90 + 0.10*du - 0.06*duc;',
    '  float rp = sin((P.x*1. + P.y*0.5)*TAU/0.5 + fb2(P*0.5)*6. + du*2.);',
    '  c *= 0.97 + 0.035*rp;',
    '  c = mix(c, vec3(0.80,0.62,0.40), ss(0.6,0.8,fb2(P*0.25+vec2(9.,9.)))*0.4);',
    '  return c; }',
    'vec3 bFerrumbra(vec2 P){',
    '  float w = fb3(P*0.0625);',
    '  float band = sin((P.y + w*14.)*TAU/2. + vn(P*0.5)*2.);',
    '  vec3 c = mix(vec3(0.52,0.24,0.13), vec3(0.70,0.36,0.20), band*0.5+0.5);',
    '  c *= 0.85 + 0.3*fb2(P*2.);',
    '  vec2 v = vor(P*0.5);',
    '  c *= mix(0.62, 1., ss(0.0,0.05,v.y));',
    '  float dust = ss(0.58,0.72, fb3(P*0.25+vec2(44.,2.)));',
    '  return mix(c, vec3(0.78,0.50,0.30)*(0.9+0.2*vn(P*6.)), dust*0.7); }',
    'vec3 bThalumbra(vec2 P, inout float wet){',
    '  vec3 c = grass(P, vec3(0.07,0.21,0.07), vec3(0.15,0.36,0.12), vec3(0.24,0.50,0.15));',
    '  vec2 v = vor(P*2.);',
    '  float lf = hash(floor(P*2.)+vec2(91.,3.));',
    '  c *= 0.75 + 0.45*ss(0.55,0.0,v.x)*(0.6+0.4*lf);',
    '  float dk = ss(0.62,0.70, fb3(P*0.25+vec2(15.,15.)));',
    '  wet = max(wet, dk*0.35);',
    '  return mix(c, vec3(0.08,0.14,0.08), dk*0.7); }',
    'vec3 bKharnak(vec2 P, float hh){',
    '  vec2 v = vor(P*0.5);',
    '  float pl = hash(floor(P*0.5)+vec2(2.,2.));',
    '  vec3 c = mix(vec3(0.40,0.40,0.40), vec3(0.56,0.55,0.53), pl*0.6 + fb2(P*1.)*0.4);',
    '  c *= mix(0.55, 1., ss(0.0,0.05,v.y));',
    '  c *= 0.85 + 0.25*vn(P*6.);',
    '  float li = ss(0.66,0.74, fb3(P*0.5+vec2(8.,88.)));',
    '  c = mix(c, vec3(0.42,0.46,0.28), li*0.6);',
    '  float sn = ss(0.71,0.78, hh + (fb3(P*0.25)-0.5)*0.12);',
    '  return mix(c, snow(P)*mix(0.82,1.,ss(0.0,0.05,v.y)), sn); }',
    'vec3 bPyraxis(vec2 P, inout float glow){',
    '  float ash = ss(0.55,0.75, fb3(P*0.125+vec2(5.,50.)));',
    '  vec3 c = mix(vec3(0.11,0.10,0.10), vec3(0.18,0.16,0.15), vn(P*3.));',
    '  c = mix(c, vec3(0.34,0.32,0.31)*(0.85+0.3*vn(P*6.)), ash*0.8);',
    '  vec2 v = vor(P*0.4);',
    '  float act = ss(0.42,0.6, fb2(P*0.0625+vec2(3.,1.)));',
    '  float crack = ss(0.07,0.0,v.y)*act;',
    '  float halo = ss(0.28,0.0,v.y)*act;',
    '  c = mix(c, vec3(0.38,0.10,0.03), halo*0.6);',
    '  c = mix(c, mix(vec3(1.0,0.42,0.06), vec3(1.0,0.82,0.35), ss(0.04,0.0,v.y)), crack);',
    '  glow = max(glow, crack*0.95 + halo*0.25);',
    '  return c; }',
    'vec3 bLumivar(vec2 P, inout float glow){',
    '  vec2 v = vor(P*0.75);',
    '  vec3 c = mix(vec3(0.25,0.22,0.33), vec3(0.40,0.36,0.50), fb2(P*1.)*0.7 + hash(floor(P*0.75))*0.3);',
    '  c *= mix(0.7, 1., ss(0.0,0.06,v.y));',
    '  float vf = abs(fb3(P*0.25+vec2(60.,6.))-0.5);',
    '  float vein = ss(0.010,0.003,vf)*ss(0.45,0.6,vn(P*0.125+vec2(1.,1.)));',
    '  float aura = ss(0.05,0.0,vf)*ss(0.40,0.6,vn(P*0.125+vec2(1.,1.)));',
    '  vec3 vc = mix(vec3(0.55,0.95,1.0), vec3(0.85,0.60,1.0), vn(P*0.25));',
    '  c = mix(c, vc*0.40, aura*0.45);',
    '  c = mix(c, vc, vein);',
    '  glow = max(glow, vein*0.8 + aura*0.15);',
    '  return c; }',
    'void main(){',
    '  vec2 l = vUV*' + CS.toFixed(1) + ';',
    '  vec2 P = uOrig + l;',
    '  vec2 j = (vec2(fb3(P*0.25), fb3(P*0.25+vec2(37.,91.)))-0.5)*1.6;',
    '  vec2 lj = l + j;',
    '  vec4 a = F1(lj), b = F2(lj);',
    '  float h = HP(lj)*2.-1., t = a.g, m = a.b, river = a.a, volc = b.r, crys = b.g, lake = b.b, rock = b.a;',
    '  float jit = (fb3(P*0.125+vec2(9.,2.))-0.5)*1.6 + (vn(P*1.)-0.5)*0.35;',
    '  t += jit*0.03; m -= jit*0.03;',
    // pesos de cada bioma (mismas reglas que worldgen.js, con bordes suaves)
    '  float land = ss(-0.004,0.004,h);',
    '  float wV = land*ss(0.47,0.53,volc); float r = land - wV;',
    '  float wC = r*ss(0.47,0.53,crys); r -= wC;',
    '  float wK = r*ss(0.565,0.595,h + jit*0.02); r -= wK;',
    '  float cold = 1.-ss(0.205,0.235,t);',
    '  float wCold = r*cold; float r2 = r - wCold;',
    '  float wCry = wCold*(1.-ss(0.43,0.47,m)); float wNiv = wCold - wCry;',
    '  float taiga = 1.-ss(0.36,0.40,t);',
    '  float wVel = r2*taiga; float r3 = r2 - wVel;',
    '  float temp = 1.-ss(0.60,0.64,t);',
    '  float wTemp = r3*temp; float wHot = r3 - wTemp;',
    '  float wVer = wTemp*(1.-ss(0.33,0.39,m));',
    '  float wMir = wTemp*ss(0.67,0.73,m);',
    '  float wSyl = max(wTemp - wVer - wMir, 0.);',
    '  float wDry = wHot*(1.-ss(0.30,0.34,m));',
    '  float wFer = wDry*ss(0.54,0.58,rock); float wAsk = wDry - wFer;',
    '  float wJun = wHot*ss(0.53,0.59,m);',
    '  float wOcr = max(wHot - wDry - wJun, 0.);',
    '  float glow = 0., wet = 0.;',
    '  vec3 c = vec3(0.);',
    '  if(wNiv>0.001) c += wNiv*bNivaria(P);',
    '  if(wCry>0.001) c += wCry*bCryhalis(P);',
    '  if(wVel>0.001) c += wVel*bVelmora(P);',
    '  if(wVer>0.001) c += wVer*bVerdalis(P);',
    '  if(wSyl>0.001) c += wSyl*bSylvaren(P);',
    '  if(wMir>0.001){ float wt=0.; c += wMir*bMirelos(P,wt); wet += wt*wMir; }',
    '  if(wOcr>0.001) c += wOcr*bOcreth(P);',
    '  if(wAsk>0.001) c += wAsk*bAskaran(P);',
    '  if(wFer>0.001) c += wFer*bFerrumbra(P);',
    '  if(wJun>0.001){ float wt=0.; c += wJun*bThalumbra(P,wt); wet += wt*wJun; }',
    '  if(wK>0.001) c += wK*bKharnak(P, h);',
    '  if(wV>0.001){ float g=0.; c += wV*bPyraxis(P,g); glow += g*wV; }',
    '  if(wC>0.001){ float g=0.; c += wC*bLumivar(P,g); glow += g*wC; }',
    // relieve: sombra según la pendiente (luz arriba a la izquierda)
    '  float hl = HP(lj+vec2(-0.7,-0.7)), hr = HP(lj+vec2(0.7,0.7));',
    '  float slope = (hl - hr)*(55. + 120.*wK);',
    '  c *= clamp(1. + slope, 0.55, 1.4);',
    '  c *= 0.93 + 0.14*fb2(P*0.0625+vec2(90.,90.));',
    // playa junto al mar
    '  float warm = 1.-cold;',
    '  float beach = land*(1.-ss(0.006,0.028,h + jit*0.01))*warm*(1.-wK)*(1.-wV)*(1.-wMir*0.7);',
    '  vec3 sand = mix(vec3(0.80,0.71,0.50), vec3(0.90,0.82,0.62), fb2(P*1.))*(0.96+0.06*vn(P*6.));',
    '  sand = mix(vec3(0.58,0.51,0.37), sand, ss(0.0,0.012,h));',
    '  c = mix(c, sand, beach);',
    '  float snowBeach = land*(1.-ss(0.004,0.02,h))*cold;',
    '  c = mix(c, vec3(0.70,0.76,0.82)*(0.9+0.1*vn(P*4.)), snowBeach*0.5);',
    // ríos y lagos
    '  float iw = max(river, lake);',
    '  float wr = land*ss(0.46,0.54,iw + jit*0.03);',
    '  float bank = land*ss(0.22,0.46,iw)*(1.-wr);',
    '  vec3 mud = mix(vec3(0.27,0.23,0.15), vec3(0.36,0.31,0.21), vn(P*3.));',
    '  c = mix(c, mix(mud, sand, warm*0.35*(1.-wJun)), bank*0.55*(1.-cold*0.6));',
    '  float frozen = cold;',
    '  float deep = ss(0.55,1.0,iw);',
    '  vec3 rw = mix(vec3(0.15,0.42,0.47), vec3(0.07,0.24,0.36), deep);',
    '  rw = mix(rw, vec3(0.16,0.22,0.13), wMir*0.7);',
    '  rw = mix(rw, vec3(0.10,0.30,0.20), wJun*0.4);',
    '  vec2 vi = vor(P*0.5);',
    '  vec3 ice = mix(vec3(0.62,0.78,0.90), vec3(0.80,0.90,0.98), vi.x*0.7 + vn(P*2.)*0.3);',
    '  ice = mix(vec3(0.48,0.65,0.80), ice, ss(0.0,0.04,vi.y));',
    '  ice += step(0.985, hash(floor(P*8.)+vec2(3.,3.)))*0.08;',
    '  vec3 inl = mix(rw*(0.92+0.12*vn(P*2.)), ice, frozen);',
    '  c = mix(c, inl, wr);',
    // mar
    '  float d = clamp(-h/0.32, 0., 1.);',
    '  vec3 sea = mix(vec3(0.14,0.50,0.55), vec3(0.06,0.27,0.42), ss(0.0,0.25,d));',
    '  sea = mix(sea, vec3(0.025,0.11,0.24), ss(0.2,1.0,d));',
    '  sea *= 0.93 + 0.12*fb3(P*0.25);',
    '  float foam = (1.-ss(0.0,0.012,-h))*ss(0.45,0.7,fb2(P*1.5+vec2(4.,4.)))*0.6;',
    '  sea = mix(sea, vec3(0.80,0.90,0.92), foam*warm);',
    '  sea = mix(sea, mix(vec3(0.60,0.76,0.88), ice, 0.6), frozen*ss(0.0,0.06,-h)*0.0 + frozen*(1.-ss(0.03,0.08,d))*0.85);',
    '  c = mix(sea, c, land);',
    '  float water = max(1.-land, wr)*(1.-frozen*(1.-ss(0.03,0.08,d)*(1.-land)));',
    '  water = max(water, wet*(1.-frozen));',
    '  glow = clamp(glow, 0., 1.);',
    '  float al = clamp(0.5 - 0.5*water + 0.5*glow, 0., 1.);',
    '  gl_FragColor = vec4(clamp(c,0.,1.), al);',
    '}'
  ].join('\n');

  var GROUND_VS = [
    'attribute vec2 aPos;',
    'uniform vec4 uView;', // xy = (origen del chunk - cámara) en casillas, zw = escala a clip
    'uniform vec2 uDetOff;',
    'varying vec2 vUV, vDet;',
    'void main(){ vec2 l = aPos*' + CS.toFixed(1) + ';',
    '  vUV = aPos; vDet = uDetOff + l;',
    '  gl_Position = vec4((uView.xy + l)*uView.zw, 0., 1.); }'
  ].join('\n');

  var GROUND_FS = [
    'precision mediump float;',
    'uniform sampler2D uG, uDet;',
    'uniform float uTime;',
    'uniform vec3 uTint;',
    'varying vec2 vUV, vDet;',
    'void main(){',
    '  vec4 g = texture2D(uG, vUV);',
    '  float w = clamp((0.5-g.a)*2.,0.,1.), e = clamp((g.a-0.5)*2.,0.,1.);',
    '  float d1 = texture2D(uDet, vDet*0.25).r, d2 = texture2D(uDet, vDet).g;',
    '  vec3 c = g.rgb*(0.88 + 0.16*d1 + 0.20*(d2-0.5));',
    '  float wa = texture2D(uDet, vDet*0.125 + uTime*vec2(0.011,0.006)).b;',
    '  float wb = texture2D(uDet, vDet*0.1875 + uTime*vec2(-0.008,0.010)).b;',
    '  float wave = wa + wb;',
    '  float sp = ss(1.10,1.45,wave);',
    '  vec3 wc = g.rgb*(0.90 + 0.20*wave*0.5) + sp*vec3(0.035,0.045,0.05);',
    '  c = mix(c, wc, w);',
    '  c += g.rgb*e*(0.16 + 0.14*sin(uTime*1.7 + (vDet.x+vDet.y)*0.3926991));',
    '  gl_FragColor = vec4(c*uTint, 1.);',
    '}'
  ].join('\n');

  var SPRITE_VS = [
    'attribute vec2 aPos; attribute vec2 aUV; attribute float aSway;',
    'uniform vec4 uView;',
    'uniform float uTime;',
    'varying vec2 vUV;',
    'void main(){ vec2 p = aPos;',
    '  p.x += aSway*sin(uTime*1.3 + aPos.x*0.37 + aPos.y*0.23);',
    '  vUV = aUV; gl_Position = vec4((uView.xy + p)*uView.zw, 0., 1.); }'
  ].join('\n');
  var SPRITE_FS = [
    'precision mediump float;',
    'uniform sampler2D uTex;',
    'uniform vec3 uTint;',
    'varying vec2 vUV;',
    'void main(){ vec4 c = texture2D(uTex, vUV); gl_FragColor = vec4(c.rgb*uTint, c.a); }'
  ].join('\n');

  // ---------- utilidades GL ----------
  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      var log = gl.getShaderInfoLog(s); gl.deleteShader(s); throw new Error('Shader: ' + log);
    }
    return s;
  }
  function program(gl, vs, fs, attribs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    (attribs || ['aPos']).forEach(function (a, i) { gl.bindAttribLocation(p, i, a); });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Link: ' + gl.getProgramInfoLog(p));
    var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) { var info = gl.getActiveUniform(p, i); u[info.name.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, info.name); }
    return { p: p, u: u };
  }

  // Textura de detalle (256 x 256, se repite): r = grano grueso, g = grano fino, b = olas.
  function detailTexture(gl) {
    var N = 256, data = new Uint8Array(N * N * 4);
    function hsh(x, y, s) { return W.hash(x, y, s) / 4294967296; }
    function vnoise(x, y, period, s) {
      var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
      var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
      function g(a, b) { return hsh(((a % period) + period) % period, ((b % period) + period) % period, s); }
      var a = g(ix, iy), b = g(ix + 1, iy), c = g(ix, iy + 1), d = g(ix + 1, iy + 1);
      return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
    }
    function fbmP(x, y, base, oct, s) {
      var sum = 0, amp = 0.5, tot = 0, p = base;
      for (var i = 0; i < oct; i++) { sum += amp * vnoise(x * p / N, y * p / N, p, s + i * 31); tot += amp; amp *= 0.5; p *= 2; }
      return sum / tot;
    }
    for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) {
      var k = (y * N + x) * 4;
      data[k] = Math.round(fbmP(x, y, 8, 4, 11) * 255);
      data[k + 1] = Math.round(fbmP(x, y, 32, 3, 23) * 255);
      data[k + 2] = Math.round(fbmP(x, y, 16, 4, 37) * 255);
      data[k + 3] = 255;
    }
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    return t;
  }

  function hexRGB(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }

  // ---------- Renderer ----------
  function create(gl, opts) {
    opts = opts || {};
    var world = new W.World(opts.seed || 1);
    var RES = opts.res || 512;
    var MAXTEX = opts.cache || 32;
    var bakeBudget = opts.bakeBudget || RES * RES;
    var anisoExt = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');

    var progBake = program(gl, QUAD_VS, GROUND_BAKE);
    var progGround = program(gl, GROUND_VS, '#define ss smoothstep\n' + GROUND_FS);
    var progSprite = program(gl, SPRITE_VS, SPRITE_FS, ['aPos', 'aUV', 'aSway']);

    var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var unit = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, unit);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

    var MAXQ = CS * CS + 16, idx = new Uint16Array(MAXQ * 6);
    for (var i = 0; i < MAXQ; i++) { idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); }
    var ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

    function dataTex() {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, DT, DT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    var tD1 = dataTex(), tD2 = dataTex(), tD3 = dataTex();
    var tDet = detailTexture(gl);
    var fbo = gl.createFramebuffer();

    // atlas de sprites
    var atlas = root.ExorSprites.build(opts.faction);
    var tAtlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tAtlas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas.canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var AMAP = atlas.map;

    var SWAY = { pinoNieve: 1, pino: 1, roble: 1, arbolPantano: 1, acacia: 1, palmera: 1.4, ceiba: 1, arbusto: 0.6, arbustoNieve: 0.5, helecho: 0.8, juncos: 1, flores: 0.5 };
    var QUADK = 1.38;

    var chunks = new Map(), texPool = [], texCount = 0;
    var thumbs = new Map();
    var dataCache = 220;

    var BCOL = W.BIOMES.map(function (b) { return hexRGB(b.map); });
    function makeThumb(c) {
      var px = new Uint8ClampedArray(16 * 16 * 4);
      for (var j = 0; j < 16; j++) for (var i = 0; i < 16; i++) {
        var q = (j * 2) * CS + i * 2, k = (j * 16 + i) * 4, col;
        if (c.water[q] === 1) col = c.biome[q] === W.B.velun ? (c.height[q] < -0.25 ? [20, 52, 92] : [33, 88, 130]) : [52, 120, 160];
        else if (c.water[q] === 2) col = [196, 220, 236];
        else col = BCOL[c.biome[q]];
        var sh = c.water[q] ? 1 : 0.85 + Math.min(Math.max(c.height[q], 0), 1) * 0.4;
        px[k] = col[0] * sh; px[k + 1] = col[1] * sh; px[k + 2] = col[2] * sh; px[k + 3] = 255;
      }
      return px;
    }

    function buildSprites(ch) {
      var objs = ch.data.objects, n = objs.length;
      if (!n) { ch.count = 0; return; }
      var v = new Float32Array(n * 4 * 5), ox = ch.cx * CS, oy = ch.cy * CS;
      for (var i = 0; i < n; i++) {
        var o = objs[i], uv = AMAP[o.type + o.v], s = o.s * QUADK, hx = s * 0.5, x = o.x - ox, y = o.y - oy;
        var sw = (SWAY[o.type] || 0) * 0.035 * s;
        var u0 = o.flip ? uv[2] : uv[0], u1 = o.flip ? uv[0] : uv[2];
        var b = i * 20;
        v[b] = x - hx; v[b + 1] = y - hx; v[b + 2] = u0; v[b + 3] = uv[1]; v[b + 4] = sw;
        v[b + 5] = x + hx; v[b + 6] = y - hx; v[b + 7] = u1; v[b + 8] = uv[1]; v[b + 9] = sw;
        v[b + 10] = x - hx; v[b + 11] = y + hx; v[b + 12] = u0; v[b + 13] = uv[3]; v[b + 14] = sw * 0.25;
        v[b + 15] = x + hx; v[b + 16] = y + hx; v[b + 17] = u1; v[b + 18] = uv[3]; v[b + 19] = sw * 0.25;
      }
      ch.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ch.vbo); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      ch.count = n;
    }

    function getTex() {
      var t = texPool.pop();
      if (t) return t;
      t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, RES, RES, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisoExt) gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      texCount++;
      return t;
    }

    function genChunk(cx, cy) {
      var key = cx + ',' + cy, ch = chunks.get(key);
      if (!ch) { ch = { cx: cx, cy: cy, key: key, used: 0 }; chunks.set(key, ch); }
      ch.data = world.chunk(cx, cy);
      ch.bakeRow = 0; ch.ready = false;
      if (!thumbs.has(key)) thumbs.set(key, makeThumb(ch.data));
      buildSprites(ch);
      return ch;
    }

    // Pinta (una parte de) el suelo de un chunk. Devuelve los píxeles usados.
    function bakeStep(ch, budget) {
      if (!ch.tex) {
        ch.tex = getTex();
        gl.bindTexture(gl.TEXTURE_2D, tD1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d1);
        gl.bindTexture(gl.TEXTURE_2D, tD2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d2);
        gl.bindTexture(gl.TEXTURE_2D, tD3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d3);
        bakeStep.cur = ch;
      } else if (bakeStep.cur !== ch) {
        gl.bindTexture(gl.TEXTURE_2D, tD1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d1);
        gl.bindTexture(gl.TEXTURE_2D, tD2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d2);
        gl.bindTexture(gl.TEXTURE_2D, tD3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d3);
        bakeStep.cur = ch;
      }
      var rows = Math.max(16, Math.min(RES - ch.bakeRow, Math.floor(budget / RES)));
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, ch.tex, 0);
      gl.viewport(0, 0, RES, RES);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(0, ch.bakeRow, RES, rows);
      gl.disable(gl.BLEND);
      gl.useProgram(progBake.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tD1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tD2);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tD3);
      gl.uniform1i(progBake.u.uD1, 0); gl.uniform1i(progBake.u.uD2, 1); gl.uniform1i(progBake.u.uD3, 2);
      var ox = ((ch.cx * CS) % 4096 + 4096) % 4096, oy = ((ch.cy * CS) % 4096 + 4096) % 4096;
      gl.uniform2f(progBake.u.uOrig, ox, oy);
      if (progBake.u.uPx) gl.uniform1f(progBake.u.uPx, CS / RES);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      ch.bakeRow += rows;
      if (ch.bakeRow >= RES) {
        gl.bindTexture(gl.TEXTURE_2D, ch.tex); gl.generateMipmap(gl.TEXTURE_2D);
        ch.ready = true; bakeStep.cur = null;
      }
      gl.activeTexture(gl.TEXTURE0);
      return rows * RES;
    }

    function freeTex(ch) {
      if (ch.tex) { texPool.push(ch.tex); ch.tex = null; }
      ch.ready = false; ch.bakeRow = 0;
      if (bakeStep.cur === ch) bakeStep.cur = null;
    }
    function freeChunk(ch) {
      freeTex(ch);
      if (ch.vbo) { gl.deleteBuffer(ch.vbo); ch.vbo = null; }
      chunks.delete(ch.key);
    }

    var frameNo = 0, needList = [];
    // Prepara los chunks que se ven (y un margen). Llamar una vez por cuadro.
    function update(cam, hw, hh) {
      frameNo++;
      var x0 = Math.floor((cam.x - hw) / CS) - 1, x1 = Math.floor((cam.x + hw) / CS) + 1;
      var y0 = Math.floor((cam.y - hh) / CS) - 1, y1 = Math.floor((cam.y + hh) / CS) + 1;
      var vx0 = Math.floor((cam.x - hw) / CS), vx1 = Math.floor((cam.x + hw) / CS);
      var vy0 = Math.floor((cam.y - hh) / CS), vy1 = Math.floor((cam.y + hh) / CS);
      needList.length = 0;
      var total = 0, ready = 0;
      for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
        var key = cx + ',' + cy, ch = chunks.get(key);
        var vis = cx >= vx0 && cx <= vx1 && cy >= vy0 && cy <= vy1;
        if (vis) { total++; if (ch && ch.ready) ready++; }
        if (ch) ch.used = frameNo;
        if (!ch || !ch.ready) {
          var dx = (cx + 0.5) * CS - cam.x, dy = (cy + 0.5) * CS - cam.y;
          needList.push({ cx: cx, cy: cy, d: dx * dx + dy * dy - (vis ? 1e7 : 0), ch: ch });
        }
      }
      needList.sort(function (a, b) { return a.d - b.d; });
      // trabajo de este cuadro: generar un chunk y pintar suelo
      var budget = bakeBudget, gen = 0, t0 = now();
      for (var n = 0; n < needList.length && budget > 0; n++) {
        var it = needList[n], c = it.ch;
        if (!c || !c.data) {
          if (gen >= 1 && now() - t0 > 6) break;
          c = genChunk(it.cx, it.cy); gen++;
        }
        if (!c.ready) {
          if (!c.tex && texCount >= MAXTEX && !texPool.length) evictTex(cam);
          budget -= bakeStep(c, budget);
          if (!c.ready) break; // termina este chunk antes de empezar otro
        }
      }
      // liberar memoria de chunks viejos
      if (chunks.size > dataCache) {
        var arr = []; chunks.forEach(function (c) { if (c.used < frameNo) arr.push(c); });
        arr.sort(function (a, b) { return a.used - b.used; });
        for (var k = 0; k < arr.length && chunks.size > dataCache; k++) freeChunk(arr[k]);
      }
      return total ? ready / total : 1;
    }
    function evictTex(cam) {
      var best = null;
      chunks.forEach(function (c) {
        if (!c.tex || c.used === frameNo) return;
        if (!best || c.used < best.used) best = c;
      });
      if (!best) {
        // todos en uso: el más lejano a la cámara
        var bd = -1;
        chunks.forEach(function (c) {
          if (!c.tex || c === bakeStep.cur) return;
          var dx = (c.cx + 0.5) * CS - cam.x, dy = (c.cy + 0.5) * CS - cam.y, d = dx * dx + dy * dy;
          if (d > bd) { bd = d; best = c; }
        });
      }
      if (best) freeTex(best);
    }
    function now() { return (root.performance && performance.now) ? performance.now() : Date.now(); }

    var droneBuf = gl.createBuffer(), droneData = new Float32Array(8 * 20);
    function putQuad(arr, qi, cx, cy, size, ang, uv, sway) {
      var c = Math.cos(ang), s = Math.sin(ang), h = size * 0.5, b = qi * 20;
      var cs = [[-h, -h, uv[0], uv[1]], [h, -h, uv[2], uv[1]], [-h, h, uv[0], uv[3]], [h, h, uv[2], uv[3]]];
      for (var k = 0; k < 4; k++) {
        var x = cs[k][0], y = cs[k][1];
        arr[b + k * 5] = cx + x * c - y * s; arr[b + k * 5 + 1] = cy + x * s + y * c;
        arr[b + k * 5 + 2] = cs[k][2]; arr[b + k * 5 + 3] = cs[k][3]; arr[b + k * 5 + 4] = sway || 0;
      }
    }

    // Dibuja el mundo. zoom = píxeles del lienzo por casilla.
    function draw(cam, zoom, Wpx, Hpx, time, drone, tint) {
      tint = tint || [1, 1, 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, Wpx, Hpx);
      gl.clearColor(0.05, 0.07, 0.06, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      var sx = 2 * zoom / Wpx, sy = -2 * zoom / Hpx;
      var hw = Wpx / zoom / 2, hh = Hpx / zoom / 2;
      var x0 = Math.floor((cam.x - hw) / CS), x1 = Math.floor((cam.x + hw) / CS);
      var y0 = Math.floor((cam.y - hh) / CS), y1 = Math.floor((cam.y + hh) / CS);
      var list = [];
      for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
        var ch = chunks.get(cx + ',' + cy); if (ch && ch.ready) list.push(ch);
      }
      // suelo
      gl.disable(gl.BLEND);
      gl.useProgram(progGround.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, unit); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tDet);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(progGround.u.uG, 0); gl.uniform1i(progGround.u.uDet, 1);
      gl.uniform1f(progGround.u.uTime, time);
      gl.uniform3f(progGround.u.uTint, tint[0], tint[1], tint[2]);
      list.forEach(function (ch) {
        gl.bindTexture(gl.TEXTURE_2D, ch.tex);
        gl.uniform4f(progGround.u.uView, ch.cx * CS - cam.x, ch.cy * CS - cam.y, sx, sy);
        gl.uniform2f(progGround.u.uDetOff, ((ch.cx * CS) % 64 + 64) % 64, ((ch.cy * CS) % 64 + 64) % 64);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      // árboles y rocas
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(progSprite.p);
      gl.bindTexture(gl.TEXTURE_2D, tAtlas);
      gl.uniform1i(progSprite.u.uTex, 0);
      gl.uniform1f(progSprite.u.uTime, time);
      gl.uniform3f(progSprite.u.uTint, tint[0], tint[1], tint[2]);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2);
      var drawn = 0;
      list.forEach(function (ch) {
        if (!ch.count) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, ch.vbo);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
        gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
        gl.uniform4f(progSprite.u.uView, ch.cx * CS - cam.x, ch.cy * CS - cam.y, sx, sy);
        gl.drawElements(gl.TRIANGLES, ch.count * 6, gl.UNSIGNED_SHORT, 0);
        drawn += ch.count;
      });
      // dron
      if (drone) {
        var dx = drone.x - cam.x, dy = drone.y - cam.y, alt = drone.alt || 1, sz = drone.size || 1.6;
        var q = 0;
        putQuad(droneData, q++, 0.55 * alt, 0.75 * alt, sz * 0.95, 0, AMAP.sombra);
        putQuad(droneData, q++, 0, 0, sz, drone.ang, AMAP.drone);
        var arm = sz * 34 / 128 * 1.0, rs = sz * 0.34;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d, i) {
          var c = Math.cos(drone.ang), s = Math.sin(drone.ang), px = d[0] * arm, py = d[1] * arm;
          putQuad(droneData, q++, px * c - py * s, px * s + py * c, rs, drone.rot * (i % 2 ? -1 : 1) + i, AMAP.rotor);
        });
        gl.bindBuffer(gl.ARRAY_BUFFER, droneBuf);
        gl.bufferData(gl.ARRAY_BUFFER, droneData, gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 8);
        gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);
        gl.uniform4f(progSprite.u.uView, dx, dy, sx, sy);
        gl.uniform3f(progSprite.u.uTint, 1, 1, 1);
        gl.drawElements(gl.TRIANGLES, q * 6, gl.UNSIGNED_SHORT, 0);
      }
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2);
      gl.disable(gl.BLEND);
      return { chunks: list.length, objects: drawn };
    }

    function dispose() {
      chunks.forEach(function (c) { if (c.tex) gl.deleteTexture(c.tex); if (c.vbo) gl.deleteBuffer(c.vbo); });
      chunks.clear();
      texPool.forEach(function (t) { gl.deleteTexture(t); }); texPool.length = 0;
      [tD1, tD2, tD3, tDet, tAtlas].forEach(function (t) { gl.deleteTexture(t); });
      [quad, unit, ibo, droneBuf].forEach(function (b) { gl.deleteBuffer(b); });
      gl.deleteFramebuffer(fbo);
      [progBake, progGround, progSprite].forEach(function (p) { gl.deleteProgram(p.p); });
    }

    return {
      world: world, update: update, draw: draw, dispose: dispose, thumbs: thumbs,
      res: RES, stats: function () { return { chunks: chunks.size, tex: texCount, pool: texPool.length }; }
    };
  }

  root.ExorRender = { create: create, CS: CS };
})(typeof window !== 'undefined' ? window : globalThis);
