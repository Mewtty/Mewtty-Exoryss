// Dibujo del mundo de Exoryss con WebGL. Todo se dibuja con código:
// - El suelo de cada chunk se pinta una vez en texturas (cerca: alta resolución en varias piezas; lejos: una versión chica).
// - Encima van el pasto que se mueve con el viento, las sombras, los árboles, rocas y el dron.
// - Luego el clima (nieve, lluvia, arena, ceniza, destellos) y la niebla.
(function (root) {
  'use strict';
  var W = root.ExorWorld, CS = W.CS, DN = W.DN, BORDER = W.BORDER;
  var DT = 64; // textura de datos de tamaño potencia de 2 (los datos ocupan 36 x 36)
  var HIGHP = '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  var SUNV = 'const vec3 SUNV = vec3(-0.4867,-0.5752,0.6637);';

  // ---------- Shaders ----------
  var QUAD_VS = [
    'attribute vec2 aPos;',
    'varying vec2 vUV;',
    'void main(){ vUV = aPos*0.5+0.5; gl_Position = vec4(aPos,0.,1.); }'
  ].join('\n');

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
    // como vor, pero z = valor al azar de la celda más cercana (tono por piedra u hoja, sin cuadros)
    'vec3 vorh(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8., h=0.;',
    '  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec2 r=o+hash2(i+o)*0.85+0.075-f; float d=dot(r,r);',
    '    if(d<d1){ d2=d1; d1=d; h=hash(i+o+vec2(19.,5.)); } else if(d<d2){ d2=d; } }',
    '  d1=sqrt(d1); d2=sqrt(d2); return vec3(d1, d2-d1, h); }',
    'float ss(float a,float b,float x){ return smoothstep(a,b,x); }'
  ].join('\n');
  // V0.3.15: el mismo ruido, pero leído de una textura de 256×256 generada UNA vez al cargar
  // (antes cada píxel del suelo HD calculaba cientos de "hash" a mano).
  // R = hash(celda), GB = hash2(celda), A = hash(celda+(19,5)). Filtro lineal → vn() es UNA lectura.
  function noiseTex(low) {
    return [
      'uniform sampler2D uNz;',
      'vec4 NZ(vec2 c){ return texture2D(uNz, (mod(c,256.)+0.5)*0.00390625); }',
      'float hash(vec2 p){ return NZ(floor(p)).r; }',
      'vec2 hash2(vec2 p){ return NZ(floor(p)).gb; }',
      'float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return NZ(i+u).r; }',
      'float fb2(vec2 p){ return vn(p)*0.62 + vn(p*2.+vec2(17.,31.))*0.38; }',
      low ? 'float fb3(vec2 p){ return vn(p)*0.58 + vn(p*2.+vec2(17.,31.))*0.42; }'
          : 'float fb3(vec2 p){ return vn(p)*0.53 + vn(p*2.+vec2(17.,31.))*0.30 + vn(p*4.+vec2(5.,73.))*0.17; }',
      'vec2 vor(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8.;',
      '  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec2 r=o+NZ(i+o).gb*0.85+0.075-f; float d=dot(r,r);',
      '    if(d<d1){ d2=d1; d1=d; } else if(d<d2){ d2=d; } }',
      '  d1=sqrt(d1); d2=sqrt(d2); return vec2(d1, d2-d1); }',
      'vec3 vorh(vec2 p){ vec2 i=floor(p), f=fract(p); float d1=8., d2=8., h=0.;',
      '  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec4 n=NZ(i+o); vec2 r=o+n.gb*0.85+0.075-f; float d=dot(r,r);',
      '    if(d<d1){ d2=d1; d1=d; h=n.a; } else if(d<d2){ d2=d; } }',
      '  d1=sqrt(d1); d2=sqrt(d2); return vec3(d1, d2-d1, h); }',
      'float ss(float a,float b,float x){ return smoothstep(a,b,x); }'
    ].join('\n');
  }
  var NOISE_GEN = HIGHP + NOISE + '\nvoid main(){ vec2 c = floor(gl_FragCoord.xy); gl_FragColor = vec4(hash(c), hash2(c), hash(c+vec2(19.,5.))); }';
  var GROUND_BAKE = HIGHP + [
    'uniform sampler2D uD1, uD2, uD3, uD4;',
    'uniform vec2 uOrig;',
    'uniform vec4 uSub;', // xy = esquina de la pieza dentro del chunk (casillas), zw = tamaño
    'uniform float uLod;',
    'varying vec2 vUV;',
    NOISE, SUNV,
    'const float TAU = 6.2831853;',
    'vec4 bil(sampler2D t, vec2 l){ vec2 p = l + ' + BORDER.toFixed(1) + '; vec2 i = floor(p), f = fract(p);',
    '  vec4 a = texture2D(t,(i+vec2(0.5,0.5))/' + DT.toFixed(1) + '), b = texture2D(t,(i+vec2(1.5,0.5))/' + DT.toFixed(1) + ');',
    '  vec4 c = texture2D(t,(i+vec2(0.5,1.5))/' + DT.toFixed(1) + '), d = texture2D(t,(i+vec2(1.5,1.5))/' + DT.toFixed(1) + ');',
    '  return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }',
    'vec4 F1(vec2 l){ return bil(uD1,l); }',
    'vec4 F2(vec2 l){ return bil(uD2,l); }',
    'vec4 F4(vec2 l){ return bil(uD4,l); }',
    'float HP(vec2 l){ vec4 v = bil(uD3, clamp(l, vec2(' + (0.01 - BORDER).toFixed(2) + '), vec2(' + (CS + BORDER - 1.01).toFixed(2) + '))); return (v.r*65280. + v.g*255.)/65535.; }',
    // ---- texturas por bioma ----
    'vec3 grass(vec2 P, vec3 dark, vec3 base, vec3 lite, vec3 soil){',
    '  float big = fb3(P*0.0625), mid = fb3(P*0.5);',
    '  vec3 c = mix(dark, base, ss(0.28,0.72,big));',
    '  c = mix(c, lite, ss(0.52,0.82,mid)*0.6);',
    // cobertura: el pasto deja ver la tierra en claros (como en las fotos de suelo con hojas)
    '  float cov = ss(0.22,0.62, fb3(P*0.125+vec2(51.,17.))*0.75 + mid*0.25);',
    '  float thr = mix(0.14, 0.80, cov);',
    '  vec3 v1 = vorh(P*3.1), v2 = vorh(P*5.3+vec2(7.,3.));',
    '  float t1 = v1.z, t2 = v2.z;',
    '  float leaf1 = ss(thr+0.12, thr-0.06, v1.x*0.95 + (t1-0.5)*0.25);',
    '  float leaf2 = ss(thr+0.10, thr-0.08, v2.x + (t2-0.5)*0.3);',
    '  float lf = max(leaf1, leaf2*0.9);',
    '  vec3 lc = c*(0.80 + 0.36*mix(t1, t2, step(leaf1, leaf2)));',
    '  lc *= 0.90 + 0.14*ss(0.5,0.0,min(v1.x,v2.x));',
    '  vec3 sl = soil*(0.82 + 0.3*vn(P*6.))*mix(1., 0.72, cov);',
    '  vec3 hd = mix(sl, lc, lf);',
    '  vec3 avg = mix(sl, c*0.98, clamp(cov*1.08+0.12, 0., 1.));',
    '  return mix(hd, avg, uLod); }',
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
    '  vec2 v = vor((P + (vec2(fb2(P*0.3), fb2(P*0.3+vec2(5.,2.)))-0.5)*2.5)*0.4);',
    '  vec3 ic = mix(vec3(0.55,0.72,0.86), vec3(0.72,0.86,0.96), v.x);',
    '  ic = mix(ic*0.80, ic, ss(0.0,0.05,v.y));',
    '  c = mix(c, ic, ice);',
    '  return c + step(0.99, hash(floor(P*8.)))*0.1; }',
    'vec3 bVelmora(vec2 P){',
    '  float big = fb3(P*0.125), mid = fb2(P*0.75);',
    '  vec3 c = mix(vec3(0.13,0.16,0.11), vec3(0.22,0.27,0.17), ss(0.3,0.7,big));',
    '  c = mix(c, vec3(0.33,0.26,0.15), ss(0.55,0.8,mid)*0.7);',
    '  float nd = vn(P*5.) * vn(P*2.5+vec2(9.,1.));',
    '  c *= 0.80 + 0.45*nd;',
    '  float ms = ss(0.62,0.75, fb3(P*0.5+vec2(31.,7.)));',
    '  return mix(c, vec3(0.30,0.38,0.19)*(0.8+0.4*vn(P*5.)), ms*0.8); }',
    'vec3 bVerdalis(vec2 P){',
    '  vec3 c = grass(P, vec3(0.23,0.34,0.13), vec3(0.34,0.46,0.19), vec3(0.50,0.57,0.27), vec3(0.38,0.28,0.19));',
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
    '  vec3 c = grass(P, vec3(0.14,0.22,0.09), vec3(0.21,0.31,0.13), vec3(0.33,0.40,0.18), vec3(0.34,0.24,0.16));',
    '  float lit = ss(0.55,0.75, fb3(P*0.25+vec2(13.,5.)));',
    '  vec2 v = vor(P*2.5);',
    '  vec3 leaf = mix(vec3(0.33,0.24,0.15), vec3(0.47,0.35,0.21), hash(floor(P*2.5)+vec2(5.,5.)));',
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
    '  vec3 c = grass(P, vec3(0.46,0.39,0.23), vec3(0.62,0.54,0.34), vec3(0.76,0.68,0.47), vec3(0.45,0.33,0.23));',
    '  float bare = ss(0.62,0.72, fb3(P*0.25+vec2(23.,61.)));',
    '  vec3 dirt = mix(vec3(0.50,0.38,0.25), vec3(0.62,0.49,0.33), vn(P*4.));',
    '  return mix(c, dirt, bare*0.8); }',
    'vec3 bAskaran(vec2 P){',
    '  float w = fb3(P*0.0625);',
    '  float ph = (P.x + P.y*0.5)*TAU/16. + w*7.;',
    '  float du = sin(ph); float duc = cos(ph);',
    '  vec3 c = vec3(0.80,0.70,0.53);',
    '  c *= 0.90 + 0.10*du - 0.06*duc;',
    '  float rp = sin((P.x*1. + P.y*0.5)*TAU/0.5 + fb2(P*0.5)*6. + du*2.);',
    '  c *= 0.97 + 0.035*rp;',
    '  c = mix(c, vec3(0.72,0.59,0.44), ss(0.6,0.8,fb2(P*0.25+vec2(9.,9.)))*0.4);',
    '  c *= 1. + (vn(P*13.)-0.5)*0.05*(1.-uLod);',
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
    '  vec3 c = grass(P, vec3(0.07,0.16,0.06), vec3(0.13,0.27,0.10), vec3(0.22,0.38,0.13), vec3(0.24,0.17,0.11));',
    '  vec2 v = vor(P*2.);',
    '  float lf = hash(floor(P*2.)+vec2(91.,3.));',
    '  c *= 0.75 + 0.45*ss(0.55,0.0,v.x)*(0.6+0.4*lf);',
    '  float dk = ss(0.62,0.70, fb3(P*0.25+vec2(15.,15.)));',
    '  wet = max(wet, dk*0.35);',
    '  return mix(c, vec3(0.08,0.14,0.08), dk*0.7); }',
    'vec3 bKharnak(vec2 P, float hh){',
    '  vec2 q = P + (vec2(fb2(P*0.35), fb2(P*0.35+vec2(9.,4.)))-0.5)*3.;',
    '  vec2 v = vor(q*0.3);',
    '  float pl = fb3(P*0.18+vec2(2.,2.));',
    '  vec3 c = mix(vec3(0.40,0.40,0.40), vec3(0.56,0.55,0.53), pl*0.6 + fb2(P*1.)*0.4);',
    '  float crk = ss(0.40,0.66, fb3(P*0.06+vec2(4.,14.)));',
    '  c *= mix(1., mix(0.74, 1., ss(0.0,0.045,v.y)), crk);',
    '  c *= 0.88 + 0.18*vn(P*6.);',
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
    '  vec3 c = mix(vec3(0.25,0.22,0.33), vec3(0.40,0.36,0.50), fb2(P*1.)*0.7 + fb2(P*0.6+vec2(7.,3.))*0.3);',
    '  c *= mix(0.7, 1., ss(0.0,0.06,v.y));',
    '  float vf = abs(fb3(P*0.25+vec2(60.,6.))-0.5);',
    '  float vein = ss(0.010,0.003,vf)*ss(0.45,0.6,vn(P*0.125+vec2(1.,1.)));',
    '  float aura = ss(0.05,0.0,vf)*ss(0.40,0.6,vn(P*0.125+vec2(1.,1.)));',
    '  vec3 vc = mix(vec3(0.55,0.95,1.0), vec3(0.85,0.60,1.0), vn(P*0.25));',
    '  c = mix(c, vc*0.40, aura*0.45);',
    '  c = mix(c, vc, vein);',
    '  glow = max(glow, vein*0.8 + aura*0.15);',
    '  return c; }',
    // piedras sueltas: devuelve color (rgb) y cobertura (a)
    'vec4 stones(vec2 p, float dens){ vec2 i=floor(p), f=fract(p); vec4 r = vec4(0.);',
    '  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); vec2 cell=i+o;',
    '    if(hash(cell+vec2(13.,7.)) < dens){',
    '      vec2 ctr = o + 0.2 + hash2(cell+vec2(2.,9.))*0.6; float rr = 0.10 + hash(cell+vec2(8.,1.))*0.17;',
    '      vec2 d = (f-ctr)/rr; d.y *= 1.2; float q = dot(d,d);',
    '      float sh = ss(1.9,0.6, dot(d-vec2(0.45,0.55), d-vec2(0.45,0.55)));',
    '      r.rgb *= 1.; if(q<1.){ float nz = sqrt(1.-q); float lit = dot(vec3(d*0.85,nz), SUNV);',
    '        float tone = hash(cell+vec2(4.,4.));',
    '        r = vec4(vec3(0.40+tone*0.22)*(0.42+0.78*max(lit,0.)), max(r.a, ss(1.,0.7,q))); }',
    '      else if(r.a <= 0.) r.a = min(r.a, -sh*0.30);', // sombra de contacto (cobertura negativa = oscurecer)
    '    } }',
    '  return r; }',
    // pesos de cada bioma para UN punto de datos (mismas reglas que worldgen.biomeOf, con bordes suaves)
    'void bw(vec4 a, vec4 b, float khB, float jit, float land, float q, inout vec4 W0, inout vec4 W1, inout vec4 W2, inout float W3){',
    '  float t = a.g + jit*0.03, m = a.b - jit*0.03, volc = b.r, crys = b.g, rock = b.a;',
    '  float wV = land*ss(0.47,0.53,volc); float r = land - wV;',
    '  float wC = r*ss(0.47,0.53,crys); r -= wC;',
    '  float wK = r*ss(0.47,0.53,khB + jit*0.05); r -= wK;',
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
    '  W0 += q*vec4(wNiv, wCry, wVel, wVer); W1 += q*vec4(wSyl, wMir, wOcr, wAsk); W2 += q*vec4(wFer, wJun, wK, wV); W3 += q*wC; }',
    'float elev(vec2 ll, vec2 PP, float kh, float kn){',
    '  return (HP(ll)*2.-1.)*kh + ((fb3(PP*0.0625)-0.5)*2.6 + (vn(PP*0.25)-0.5)*0.7)*kn; }',
    'void main(){',
    '  vec2 l = uSub.xy + vUV*uSub.zw;',
    '  vec2 P = uOrig + l;',
    '  vec2 j = (vec2(fb3(P*0.25), fb3(P*0.25+vec2(37.,91.)))-0.5)*1.6;',
    '  vec2 lj = l + j;',
    // V0.3.16: los biomas se calculan en cada punto de datos y DESPUÉS se mezclan. Antes se mezclaba la
    // temperatura/humedad entre dos biomas y en la mitad aparecía un tercero como una línea (ej. Ocreth
    // entre Verdalis y Thalumbra).
    '  vec2 pp = lj + ' + BORDER.toFixed(1) + '; vec2 ii = floor(pp), ff = fract(pp);',
    '  vec2 t00 = (ii+vec2(0.5,0.5))/' + DT.toFixed(1) + ', t10 = (ii+vec2(1.5,0.5))/' + DT.toFixed(1) + ', t01 = (ii+vec2(0.5,1.5))/' + DT.toFixed(1) + ', t11 = (ii+vec2(1.5,1.5))/' + DT.toFixed(1) + ';',
    '  vec4 a00 = texture2D(uD1,t00), a10 = texture2D(uD1,t10), a01 = texture2D(uD1,t01), a11 = texture2D(uD1,t11);',
    '  vec4 b00 = texture2D(uD2,t00), b10 = texture2D(uD2,t10), b01 = texture2D(uD2,t01), b11 = texture2D(uD2,t11);',
    '  float k00 = texture2D(uD3,t00).b, k10 = texture2D(uD3,t10).b, k01 = texture2D(uD3,t01).b, k11 = texture2D(uD3,t11).b;',
    '  vec4 a = mix(mix(a00,a10,ff.x), mix(a01,a11,ff.x), ff.y), b = mix(mix(b00,b10,ff.x), mix(b01,b11,ff.x), ff.y), x4 = F4(l);',
    '  float h = HP(lj)*2.-1., t = a.g, m = a.b, river = a.a, volc = b.r, crys = b.g, lake = b.b, rock = b.a;',
    '  float jit = (fb3(P*0.125+vec2(9.,2.))-0.5)*1.6 + (vn(P*1.)-0.5)*0.35;',
    '  t += jit*0.03; m -= jit*0.03;',
    '  float land = ss(-0.004,0.004,h);',
    '  vec4 W0 = vec4(0.), W1 = vec4(0.), W2 = vec4(0.); float W3 = 0.;',
    '  float q00 = (1.-ff.x)*(1.-ff.y), q10 = ff.x*(1.-ff.y), q01 = (1.-ff.x)*ff.y, q11 = ff.x*ff.y;',
    '  bw(a00, b00, k00, jit, land, q00, W0, W1, W2, W3);',
    '  bw(a10, b10, k10, jit, land, q10, W0, W1, W2, W3);',
    '  bw(a01, b01, k01, jit, land, q01, W0, W1, W2, W3);',
    '  bw(a11, b11, k11, jit, land, q11, W0, W1, W2, W3);',
    '  float wNiv = W0.x, wCry = W0.y, wVel = W0.z, wVer = W0.w, wSyl = W1.x, wMir = W1.y, wOcr = W1.z, wAsk = W1.w;',
    '  float wFer = W2.x, wJun = W2.y, wK = W2.z, wV = W2.w, wC = W3;',
    '  float cold = 1.-ss(0.205,0.235,t);',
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
    '  float warm = 1.-cold;',
    // ---- capas del suelo: tierra, barro, charcos ----
    '  float gw = wVer + wSyl + wVel*0.8 + wOcr + wJun + wMir*0.7 + wNiv*0.25 + wK*0.3;',
    '  float dn = fb3(P*0.0625+vec2(17.,3.)) + (vn(P*0.5+vec2(4.,9.))-0.5)*0.16 + (vn(P*2.)-0.5)*0.04;',
    '  float dirt = ss(0.635,0.69,dn)*gw;',
    '  vec3 dirtC = mix(vec3(0.31,0.24,0.17), vec3(0.43,0.34,0.25), fb2(P*0.5))*(0.86+0.24*fb2(P*3.));',
    '  dirtC *= 1. + (vn(P*11.+vec2(5.,2.))-0.5)*0.08*(1.-uLod);',
    '  dirtC = mix(dirtC, vec3(0.60,0.50,0.34)*(0.85+0.3*vn(P*5.)), clamp(wOcr+wAsk,0.,1.)*0.7);',
    '  dirtC = mix(dirtC, vec3(0.52,0.56,0.60), wNiv*0.6);',
    '  float edgeD = ss(0.635,0.665,dn)*(1.-ss(0.665,0.695,dn));',
    '  c = mix(c, dirtC, dirt*0.92);',
    '  c *= 1. - edgeD*gw*0.10;',
    '  float wetZ = ss(0.42,0.70,m)*warm*clamp(1. - wOcr*0.85 - wAsk - wFer - wK*0.5, 0., 1.);',
    '  float mudM = ss(0.68,0.725,dn + (m-0.5)*0.12)*dirt*wetZ;',
    '  vec2 mv = vor(P*1.1+vec2(4.,8.));',
    '  vec3 mudC = mix(vec3(0.24,0.21,0.16), vec3(0.37,0.33,0.26), fb2(P*1.5)*0.7 + ss(0.0,0.25,mv.y)*0.3)*(0.9+0.16*fb2(P*6.));',
    '  c = mix(c, mudC, mudM);',
    '  wet = max(wet, mudM*0.6);',
    '  float pud = ss(0.715,0.73, dn + (m-0.5)*0.12 + (vn(P*1.5)-0.5)*0.05)*mudM;',
    '  c = mix(c, vec3(0.19,0.20,0.18), pud*0.85);',
    '  wet = max(wet, pud);',
    // ---- orillas: arena, grava y barro junto al agua ----
    '  float iw = max(river, lake);',
    '  float wr = land*ss(0.46,0.54,iw + jit*0.03);',
    '  float near = x4.a;',
    '  float shoreB = ss(0.30,0.80, near + (vn(P*0.75)-0.5)*0.35)*land*(1.-wr)*(1.-wV)*(1.-wC*0.6);',
    '  vec3 sand = mix(vec3(0.68,0.61,0.49), vec3(0.79,0.72,0.59), fb2(P*1.))*(0.96+0.06*vn(P*6.));',
    '  vec3 gv = vorh(P*2.5);',
    '  vec3 gv2 = vorh(P*5.5+vec2(2.,9.));',
    '  float gt = mix(gv.z, gv2.z, step(0.5, ss(0.0,0.10,gv.y)))*0.8 + vn(P*0.7)*0.2;',
    '  vec3 grav = mix(vec3(0.42,0.38,0.32), vec3(0.72,0.69,0.63), gt);',
    '  grav *= (0.62+0.38*ss(0.0,0.10,gv.y))*(0.70+0.30*ss(0.0,0.08,gv2.y))*(0.92+0.14*ss(0.7,0.1,gv.x));',
    '  grav = mix(grav, vec3(0.48,0.44,0.38), uLod*0.5);',
    '  float sandy = clamp(warm*0.7 + wAsk + wOcr*0.4 + wJun*0.3 - wK - wVel*0.5 - wNiv - wCry - wFer*0.5, 0., 1.);',
    '  vec3 shoreC = mix(grav, sand, sandy);',
    '  shoreC = mix(shoreC, mudC*1.2, wMir*0.8 + wJun*0.25);',
    '  shoreC = mix(shoreC, vec3(0.72,0.78,0.84)*(0.9+0.1*vn(P*4.)), cold*0.55);',
    '  c = mix(c, shoreC, shoreB*0.9);',
    '  float wetEdge = ss(0.80,1.0,near)*land*(1.-wr)*(1.-cold);',
    '  c *= 1. - wetEdge*0.22;',
    '  wet = max(wet, wetEdge*0.7);',
    // playa del mar (por altura)
    '  float beach = land*(1.-ss(0.006,0.028,h + jit*0.01))*warm*(1.-wK)*(1.-wV)*(1.-wMir*0.7);',
    '  vec3 sandB = mix(vec3(0.58,0.51,0.37), sand, ss(0.0,0.012,h));',
    '  c = mix(c, sandB, beach);',
    '  float snowBeach = land*(1.-ss(0.004,0.02,h))*cold;',
    '  c = mix(c, vec3(0.70,0.76,0.82)*(0.9+0.1*vn(P*4.)), snowBeach*0.5);',
    // ---- piedras sueltas ----
    '  if(uLod < 0.5){',
    '    float dens = 0.03 + dirt*0.10 + wK*0.16 + wFer*0.10 + wAsk*0.03 + wVel*0.04 + shoreB*0.30 + wCry*0.05;',
    '    vec4 st = stones(P*1.3+vec2(3.,7.), dens*land*(1.-wr));',
    '    vec3 tint = mix(vec3(1.), vec3(0.85,0.92,1.05), cold);',
    '    tint = mix(tint, vec3(1.15,0.85,0.70), wFer); tint = mix(tint, vec3(1.15,1.02,0.82), wAsk + wOcr*0.5);',
    '    tint = mix(tint, vec3(0.55,0.52,0.52), wV);',
    '    if(st.a > 0.) c = mix(c, st.rgb*tint, st.a); else c *= 1. + st.a;',
    '  }',
    // ---- relieve: colinas, pendientes y acantilados iluminados ----
    '  float kh = 22. + 110.*wK + 25.*wFer;',
    '  float kn = 1. + wK*2.2 + wFer*1.4 + wVel*0.5 + wNiv*0.4 - wAsk*0.4 - wMir*0.6 - wJun*0.2;',
    '  float ex1 = elev(lj+vec2(0.5,0.), P+vec2(0.5,0.), kh, kn), ex2 = elev(lj-vec2(0.5,0.), P-vec2(0.5,0.), kh, kn);',
    '  float ey1 = elev(lj+vec2(0.,0.5), P+vec2(0.,0.5), kh, kn), ey2 = elev(lj-vec2(0.,0.5), P-vec2(0.,0.5), kh, kn);',
    '  vec2 gr = vec2(ex1-ex2, ey1-ey2);',
    '  vec3 nrm = normalize(vec3(-gr*1.15, 1.));',
    '  float shade = dot(nrm, SUNV)/SUNV.z;',
    '  float steep = length(gr);',
    '  float cliff = ss(0.85,1.6,steep)*land*(1.-wr);',
    '  float e0 = (ex1+ex2+ey1+ey2)*0.25;',
    '  float avg = (elev(lj+vec2(2.0,0.), P+vec2(2.0,0.), kh, kn) + elev(lj-vec2(2.0,0.), P-vec2(2.0,0.), kh, kn) + elev(lj+vec2(0.,2.0), P+vec2(0.,2.0), kh, kn) + elev(lj-vec2(0.,2.0), P-vec2(0.,2.0), kh, kn))*0.25;',
    '  vec3 rockF = mix(vec3(0.36,0.35,0.33), c*0.75, 0.35);',
    '  rockF = mix(rockF, vec3(0.50,0.27,0.17), wFer*0.7);',
    '  rockF *= 0.80 + 0.22*sin(e0*2.3 + vn(P*0.5)*3.) + 0.12*vn(P*5.);',
    '  rockF = mix(rockF, vec3(0.86,0.90,0.95), cold*0.5);',
    '  c = mix(c, rockF, cliff*0.85);',
    '  float lightK = land*(1.-wr);',
    '  c *= mix(1., clamp(shade, 0.58, 1.32), lightK);',
    '  c *= mix(1., clamp(1. + (e0-avg)*0.09, 0.84, 1.08), lightK);',
    '  c *= 0.94 + 0.12*fb2(P*0.0625+vec2(90.,90.));',
    // ---- ríos y lagos ----
    '  float bank = land*ss(0.22,0.46,iw)*(1.-wr);',
    '  c = mix(c, mix(mudC*1.3, sand, warm*0.35*(1.-wJun)), bank*0.45*(1.-cold*0.6));',
    '  float frozen = cold;',
    '  float deep = ss(0.55,1.0,iw);',
    '  vec3 rw = mix(vec3(0.15,0.42,0.47), vec3(0.06,0.22,0.34), deep);',
    '  rw = mix(rw, vec3(0.16,0.22,0.13), wMir*0.7);',
    '  rw = mix(rw, vec3(0.10,0.30,0.20), wJun*0.4);',
    '  vec2 vi = vor(P*0.5);',
    '  vec3 ice = mix(vec3(0.62,0.78,0.90), vec3(0.80,0.90,0.98), vi.x*0.7 + vn(P*2.)*0.3);',
    '  vec2 vi2 = vor(P*1.7+vec2(5.,5.));',
    '  ice = mix(vec3(0.42,0.60,0.76), ice, ss(0.0,0.04,vi.y));',
    '  ice *= 0.9 + 0.1*ss(0.0,0.03,vi2.y);',
    '  ice += step(0.985, hash(floor(P*8.)+vec2(3.,3.)))*0.08*(1.-uLod);',
    // fondo visible bajo el agua poco profunda (orillas cristalinas)
    '  vec3 bed = c*vec3(0.70,0.86,0.84) + vec3(0.0,0.03,0.04);',
    '  float clr = 1. - ss(0.5, 0.98, iw); clr = sqrt(clr);',
    '  vec3 rwC = mix(rw*(0.95+0.08*vn(P*2.)), bed, clr*0.74*(1.-wMir*0.6));',
    '  rwC = mix(rwC, rwC*1.12 + vec3(0.02,0.05,0.05), clr*0.5);',
    '  vec3 inl = mix(rwC, ice, frozen);',
    '  c = mix(c, inl, wr);',
    // ---- mar ----
    '  float d = clamp(-h/0.32, 0., 1.);',
    '  vec3 sea = mix(vec3(0.14,0.50,0.55), vec3(0.06,0.27,0.42), ss(0.0,0.25,d));',
    '  sea = mix(sea, vec3(0.025,0.11,0.24), ss(0.2,1.0,d));',
    '  sea *= 0.95 + 0.08*fb3(P*0.25);',
    '  float sclr = 1. - ss(0.0, 0.16, d);',
    '  sea = mix(sea, c*vec3(0.70,0.86,0.84) + vec3(0.0,0.03,0.04), sclr*0.7);',
    '  sea = mix(sea, mix(vec3(0.60,0.76,0.88), ice, 0.6), frozen*(1.-ss(0.03,0.08,d))*0.85);',
    '  c = mix(sea, c, land);',
    // ---- pozas de petróleo: borde de tierra manchada y costra, y adentro petróleo negro brillante con tornasol ----
    '  float oilv = mix(mix(texture2D(uD3,t00).a, texture2D(uD3,t10).a, ff.x), mix(texture2D(uD3,t01).a, texture2D(uD3,t11).a, ff.x), ff.y);',
    '  float oe = oilv + (vn(P*0.9)-0.5)*0.07 + (vn(P*3.1)-0.5)*0.025;',
    '  float oM = ss(0.12,0.16,oe)*land*(1.-wr);',
    '  float oSt = ss(0.0,0.11,oe)*land*(1.-wr)*(1.-oM);',
    '  vec3 tar = mix(vec3(0.17,0.13,0.09), vec3(0.27,0.21,0.14), fb2(P*2.))*(0.85+0.3*vn(P*7.));',
    '  c = mix(c, mix(c*0.6, tar, 0.55), oSt*0.85);',
    '  float crust = ss(0.10,0.125,oe)*(1.-ss(0.125,0.15,oe));',
    '  c = mix(c, vec3(0.11,0.09,0.07), crust*land*(1.-wr)*0.9);',
    '  float od = ss(0.16,0.55,oe);',
    '  vec3 oilC = mix(vec3(0.075,0.062,0.05), vec3(0.016,0.014,0.013), od);',
    '  float shn = vn(P*0.3+vec2(3.,8.))*0.7 + vn(P*0.9)*0.3;',
    '  oilC += (0.5+0.5*cos(6.2831*(shn*1.8 + vec3(0.,0.33,0.67))))*0.04*(1.-od*0.4);',
    '  oilC += step(0.988, hash(floor(P*4.)+vec2(11.,4.)))*0.05*(1.-od)*(1.-uLod);',
    '  c = mix(c, oilC, oM);',
    '  float water = max(1.-land, wr)*(1.-frozen*(1.-ss(0.03,0.08,d)*(1.-land)));',
    '  water = max(water, oM*0.9);',
    '  glow = clamp(glow, 0., 1.); wet = clamp(wet, 0., 1.);',
    // alfa: agua (0 a 0.48), tierra con humedad (0.5 a 0.74), brillo (0.76 a 1)
    '  float al = water > 0.004 ? 0.48*(1.-water) : (glow > 0.02 ? 0.76 + 0.24*glow : 0.5 + 0.24*wet);',
    '  gl_FragColor = vec4(clamp(c,0.,1.), al);',
    '}'
  ].join('\n');

  // ----- Suelo en pantalla -----
  var GROUND_VS = [
    'attribute vec2 aPos;',
    'uniform vec4 uView;', // xy = (origen del chunk - cámara) en casillas, zw = escala a clip
    'uniform vec4 uRect;', // pieza dentro del chunk: xy esquina, zw tamaño (casillas)
    'uniform vec2 uDetOff;', // origen del chunk mod 64
    'uniform vec2 uCloudOff;', // origen del chunk mod 512
    'varying vec2 vUV, vL, vDet, vCloud, vRel;',
    'void main(){ vec2 l = uRect.xy + aPos*uRect.zw;',
    '  vUV = aPos; vL = l; vDet = uDetOff + l; vCloud = (uCloudOff + l)/512.; vRel = uView.xy + l;',
    '  gl_Position = vec4((uView.xy + l)*uView.zw, 0., 1.); }'
  ].join('\n');

  var LIGHT_FN = [
    'uniform vec3 uLight;', // color de la luz del día
    'uniform vec4 uEnv;', // x: noche (0-1), y: sombras de nubes on, z: hora para brillos, w: intensidad de nubes
    'uniform vec2 uCloudMove;',
    'uniform vec3 uDroneL;', // xy posición del dron relativa a la cámara, z intensidad de su luz
    'float cloudAt(sampler2D det, vec2 uv){ vec2 q = uv + uCloudMove; float a = texture2D(det, q).r*0.65 + texture2D(det, q*2.+vec2(0.31,0.17)).r*0.35; return ss(0.50, 0.68, a); }',
    'vec3 lightUp(vec3 base, vec3 col, vec2 rel, float cl){',
    '  vec3 c = col*uLight*(1. - cl*0.30*uEnv.y*(1.-uEnv.x)*uEnv.w);',
    '  float dd = length(rel - uDroneL.xy); float dl = uDroneL.z*pow(max(1. - dd/9., 0.), 2.);',
    '  return c + base*dl*vec3(1.0,0.93,0.78)*1.25; }'
  ].join('\n');

  var GROUND_FS = HIGHP + '#define ss smoothstep\n' + [
    'uniform sampler2D uG, uDet, uAux;',
    'uniform float uTime;',
    'uniform vec4 uFx;', // x: detalle fino, y: agua animada, z: cerca (más detalle), w: -
    'uniform vec3 uSky;',
    'uniform vec2 uSunXY;',
    'varying vec2 vUV, vL, vDet, vCloud, vRel;',
    LIGHT_FN, SUNV,
    'float hW(vec2 p){ return texture2D(uDet, p).b; }',
    'vec2 gW(vec2 p){ float e = 3./256.; return vec2(hW(p+vec2(e,0.))-hW(p-vec2(e,0.)), hW(p+vec2(0.,e))-hW(p-vec2(0.,e))); }',
    'void main(){',
    '  vec4 g = texture2D(uG, vUV);',
    '  float a = g.a;',
    '  float w = clamp(1. - a/0.48, 0., 1.);',
    '  float isG = step(0.755, a);',
    '  float wet = clamp((a-0.5)/0.24, 0., 1.)*(1.-isG)*step(0.49, a);',
    '  float glow = clamp((a-0.76)/0.24, 0., 1.);',
    '  vec3 c = g.rgb;',
    '  float d1 = texture2D(uDet, vDet*0.25).r, d2 = texture2D(uDet, vDet).g;',
    '  float d3 = texture2D(uDet, vDet*2.+vec2(0.37,0.11)).g;',
    '  c *= 0.89 + 0.14*d1 + (0.07 + 0.11*uFx.z)*(d2-0.5) + uFx.x*uFx.z*0.20*(d3-0.5);',
    '  float cl = cloudAt(uDet, vCloud);',
    '  vec3 skyR = mix(uSky, vec3(0.92,0.95,1.0)*max(uLight, vec3(0.25)), cl*uEnv.w);',
    '  float spec = 0.;',
    '  if(w > 0.002){',
    '    vec4 ax = texture2D(uAux, (vL + ' + (BORDER + 0.5).toFixed(1) + ')/' + DT.toFixed(1) + ');',
    '    vec2 fl = (ax.rg - 0.5)*2.1; float fs = length(fl); float depth = ax.b;',
    '    float shal = 1. - ss(0.16, 0.42, depth);',
    '    vec2 n2 = vec2(0.);',
    '    if(uFx.y > 0.5){',
    '      n2 = gW(vDet*0.125 + uTime*vec2(0.010,0.006)) + gW(vDet*0.1875 + uTime*vec2(-0.008,0.011))*0.8;',
    '      if(fs > 0.05){',
    '        float p0 = fract(uTime*0.30), p1 = fract(uTime*0.30 + 0.5), bw = abs(p0 - 0.5)*2.;',
    '        vec2 b = vDet*0.1875;',
    '        vec2 nf = mix(gW(b - fl*p0*0.35), gW(b + vec2(0.5,0.25) - fl*p1*0.35), bw);',
    '        n2 = mix(n2, nf*1.15, ss(0.05,0.4,fs));',
    '      }',
    '    }',
    '    n2 *= 1. - shal*0.6;',
    // petróleo (lo oscuro del agua): espeso, ondula lento, refleja el cielo como un espejo negro y deja tornasol que se mueve
    '    float oilK = 1. - ss(0.07, 0.12, dot(g.rgb, vec3(0.333)));',
    '    if(oilK > 0.01){ shal *= 1. - oilK; n2 *= 1. - oilK*0.55; }',
    '    vec3 n = normalize(vec3(-n2*1.55, 1.));',
    '    vec3 L = normalize(vec3(uSunXY, 0.75));',
    '    vec3 rv = reflect(vec3(0.,0.,-1.), n);',
    '    float sp = ss(0.86, 0.99, dot(rv, L))*(1.-uEnv.x*0.85);',
    '    float fres = 0.10 + 0.55*(1.-n.z)*4.;',
    '    float clR = cloudAt(uDet, vCloud + n.xy*0.01);',
    '    vec3 refl = mix(uSky, vec3(0.95,0.97,1.0)*max(uLight, vec3(0.3)), clR*uEnv.w);',
    '    vec3 wc = g.rgb*(0.95 + 0.07*(n2.x+n2.y));',
    '    wc = mix(wc, refl, clamp(fres, 0., 0.5)*(0.30 + 0.55*(1.-depth*0.5))*(1.-shal*0.65));',
    '    if(uFx.y > 0.5){ float cz = texture2D(uDet, vDet*0.3125 + uTime*vec2(0.006,0.004) - fl*uTime*0.02).b + texture2D(uDet, vDet*0.25 - uTime*vec2(0.005,0.007)).b;',
    '      wc += vec3(0.75,0.92,0.90)*ss(1.12, 1.42, cz)*shal*0.16*max(uLight.g, 0.2)*ss(0.06,0.16,dot(g.rgb,vec3(0.333))); }',
    '    float shore = (1. - ss(0.12, 0.30, depth))*step(0.001, depth);',
    '    float fz = texture2D(uDet, vDet*0.25 + uTime*vec2(0.004,0.0)).g;',
    '    float band = ss(0.70, 0.97, sin(depth*46. - uTime*1.6 + fz*7.)*0.5+0.5)*shore;',
    '    float rap = ss(0.9, 1.05, fs)*ss(0.62,0.85, texture2D(uDet, vDet*0.5 - fl*uTime*0.15).g);',
    '    float foam = clamp(band*0.55 + shore*0.08 + rap*0.25, 0., 1.)*uFx.y;',
    '    wc = mix(wc, vec3(0.86,0.92,0.95)*max(uLight, vec3(0.35)), foam*0.8);',
    '    if(oilK > 0.01){ float fo = 0.16 + 0.5*(1.-n.z)*5.;',
    '      vec3 oc = g.rgb + refl*clamp(fo, 0., 0.42)*0.55;',
    '      float th = texture2D(uDet, vDet*0.09 + uTime*vec2(0.0025,0.0016)).b*1.6 + texture2D(uDet, vDet*0.21 - uTime*vec2(0.0019,0.0026)).g + (n2.x - n2.y)*2.;',
    '      oc += (0.5 + 0.5*cos(6.2831*(th + vec3(0.,0.33,0.67))))*0.075*ss(0.35, 0.85, fract(th*0.5))*max(uLight.g, 0.25);',
    '      wc = mix(wc, oc, oilK); sp = mix(sp, ss(0.93, 0.995, dot(rv, L))*(1.-uEnv.x*0.85)*2.2, oilK); }',
    '    c = mix(c, wc, w);',
    '    spec = sp*w*0.12*(1.-shal*0.5);',
    '  }',
    '  if(wet > 0.01){',
    '    vec2 nw = (vec2(texture2D(uDet, vDet*2.).g, texture2D(uDet, vDet*2.+0.5).g) - 0.5)*0.6;',
    '    vec3 n = normalize(vec3(nw, 1.));',
    '    vec3 rv = reflect(vec3(0.,0.,-1.), n);',
    '    float sp = pow(max(dot(rv, normalize(vec3(uSunXY, 0.75))), 0.), 40.)*(1.-uEnv.x*0.85);',
    '    c = mix(c, c*0.82 + skyR*0.16, wet*0.8);',
    '    spec += sp*wet*0.9;',
    '  }',
    '  vec3 col = lightUp(g.rgb, c, vRel, cl);',
    '  col += spec*vec3(1.0,0.96,0.86)*max(uLight.r, 0.3);',
    '  float pulse = 0.55 + 0.45*sin(uTime*1.7 + (vDet.x+vDet.y)*0.3926991);',
    '  col += g.rgb*glow*(0.25 + 0.20*pulse)*(1. + uEnv.x*1.8);',
    '  gl_FragColor = vec4(col, 1.);',
    '}'
  ].join('\n');

  // ----- Árboles, rocas y sombras -----
  var SWAY_FN = [
    'uniform float uTime;',
    'uniform vec3 uWind;', // xy dirección e intensidad, z ráfaga
    'uniform vec3 uDroneP;', // xy posición del dron relativa a la cámara, z fuerza del viento de los rotores
    'vec2 swayAt(vec2 p, vec2 rel, float s, float k){',
    '  float wave = sin(uTime*1.3 + p.x*0.37 + p.y*0.23)*0.6 + sin(uTime*2.1 + dot(p, vec2(0.9,0.4)))*0.3;',
    '  vec2 off = (uWind.xy*(0.55 + 0.45*wave + uWind.z*0.5) + vec2(wave*0.25, -wave*0.15))*s;',
    '  vec2 d = rel - uDroneP.xy; float L = length(d);',
    '  off += d/max(L, 0.001)*pow(max(1. - L/3.8, 0.), 2.)*uDroneP.z*s*k;',
    '  return off; }'
  ].join('\n');

  var SPRITE_VS = [
    'attribute vec2 aPos; attribute vec2 aUV; attribute float aSway; attribute float aH;',
    'uniform vec4 uView;',
    'uniform vec3 uShadow;', // xy desplazamiento por casilla de altura, z 1 si es la pasada de sombras
    'uniform vec2 uCloudOff;',
    SWAY_FN,
    'varying vec2 vUV, vCloud, vRel;',
    'void main(){ vec2 p = aPos; vec2 rel = uView.xy + p;',
    '  p += swayAt(aPos, rel, aSway, 9.);',
    '  p += uShadow.xy*aH*uShadow.z;',
    '  vUV = aUV; vCloud = (uCloudOff + aPos)/512.; vRel = uView.xy + p;',
    '  gl_Position = vec4((uView.xy + p)*uView.zw, 0., 1.); }'
  ].join('\n');
  var SPRITE_FS = HIGHP + '#define ss smoothstep\n' + [
    'uniform sampler2D uTex, uDet;',
    'uniform vec3 uTint;',
    'uniform vec2 uShadowA;', // x: 1 en pasada de sombras, y: opacidad de sombra
    'varying vec2 vUV, vCloud, vRel;',
    LIGHT_FN,
    'void main(){ vec4 c = texture2D(uTex, vUV);',
    '  if(c.a < 0.012) discard;',  // las esquinas vacías de cada árbol no se pintan (ahorra mucho en bosques densos)
    '  if(uShadowA.x > 0.5){ gl_FragColor = vec4(0.,0.,0., c.a*uShadowA.y); return; }',
    '  float cl = cloudAt(uDet, vCloud);',
    '  vec3 col = lightUp(c.rgb, c.rgb*uTint, vRel, cl);',
    '  float fa = uShadowA.x < -0.5 ? uShadowA.y : 1.0; gl_FragColor = vec4(col * fa, c.a * fa); }'
  ].join('\n');

  // ----- Base del jugador (núcleo, máquinas, gancho, rayos, zona de construcción) -----
  // Un solo programa para todo: cada cuadrado dice qué tipo es (aK) y con qué color se tiñe (aCol).
  var OVL_VS = [
    'attribute vec2 aPos; attribute vec2 aUV; attribute vec4 aCol; attribute float aK;',
    'uniform vec4 uView;',
    'varying vec2 vUV, vW; varying vec4 vCol; varying float vK;',
    'void main(){ vUV = aUV; vCol = aCol; vK = aK; vW = aPos;',
    '  gl_Position = vec4((aPos + uView.xy)*uView.zw, 0., 1.); }'
  ].join('\n');
  var OVL_FS = HIGHP + '#define ss smoothstep\n' + [
    'uniform sampler2D uTex, uZone;',
    'uniform vec3 uLight; uniform float uTime;',
    'uniform vec3 uDroneW;',  // la luz del dron (posición en el mundo e intensidad): también alumbra pisos y máquinas
    'uniform vec4 uZoneR;',  // x0, y0, tamaño en casillas, 1/tamaño de textura
    'varying vec2 vUV, vW; varying vec4 vCol; varying float vK;',
    'void main(){',
    '  float k = vK; vec3 rgb; float a; float add = 0.;',
    '  if(k < 0.5){ vec4 c = texture2D(uTex, vUV); if(c.a < 0.01) discard; vec3 b0 = c.rgb*vCol.rgb; float dd = length(vW - uDroneW.xy); float dl = uDroneW.z*pow(max(1. - dd/9., 0.), 2.); gl_FragColor = vec4((b0*uLight + b0*dl*vec3(1.0,0.93,0.78)*1.1)*vCol.a, c.a*vCol.a); return; }',
    '  else if(k < 1.5){ vec4 c = texture2D(uTex, vUV); gl_FragColor = vec4(c.rgb*vCol.rgb*vCol.a, 0.); return; }',  // brillo que suma luz
    '  else if(k < 2.5){ float d = abs(vUV.y*2.-1.); a = vCol.a*pow(1.-d, 2.)*(0.75+0.25*sin(vUV.x*40. - uTime*18.)); rgb = vCol.rgb; add = 1.; }',  // rayo
    '  else if(k < 3.5){ float d = abs(vUV.y*2.-1.); a = vCol.a*ss(1., 0.6, d); rgb = vCol.rgb*(0.75+0.25*(1.-d)); }',  // cuerda
    '  else if(k < 4.5){ vec4 c = texture2D(uTex, vUV); if(c.a < 0.02) discard;',  // plano azul o rojo
    '    float scan = 0.6 + 0.4*step(0.5, fract(vW.y*3. - uTime*0.8)); float l = dot(c.rgb/max(c.a,0.001), vec3(0.3,0.5,0.2));',
    '    a = vCol.a*c.a*scan; rgb = vCol.rgb*(0.55 + 0.6*l); add = 0.35; }',
    '  else if(k < 5.5){ float d = length(vUV*2.-1.); a = vCol.a*ss(0.78, 0.9, d)*ss(1., 0.93, d); rgb = vCol.rgb; add = 0.6; }',  // anillo
    '  else if(k < 6.5){ vec2 t = (vW - uZoneR.xy)/uZoneR.z; float m = texture2D(uZone, t).a;',  // zona de construcción
    '    float edge = ss(0.18, 0.5, m)*ss(0.82, 0.5, m); float stripe = step(0.5, fract((vW.x + vW.y)*0.25 - uTime*0.15));',
    '    a = vCol.a*(edge*0.95 + step(0.5, m)*(0.10 + 0.06*stripe)); rgb = vCol.rgb; add = 0.3; }',
    '  else if(k < 7.5){ float d = length(vUV*2.-1.); a = vCol.a*pow(max(0., 1.-d), 1.5); rgb = vCol.rgb; }',  // mancha suave (polvo)
    '  else if(k < 8.5){ vec4 c = texture2D(uTex, vUV); if(c.a < 0.35) discard; a = vCol.a; rgb = vCol.rgb; }',  // silueta plana (borde al seleccionar)
    '  else { a = vCol.a*vUV.y; rgb = vCol.rgb; }',  // degradé plano (sombra de una pendiente)
    '  gl_FragColor = vec4(rgb*a, a*(1.-add)); }'
  ].join('\n');

  // ----- Pasto -----
  var GRASS_VS = [
    'attribute vec2 aPos; attribute vec2 aUV; attribute float aSway; attribute vec3 aCol;',
    'uniform vec4 uView;',
    'uniform vec2 uCloudOff;',
    SWAY_FN,
    'varying vec2 vUV, vCloud, vRel; varying vec3 vCol; varying float vBend;',
    'void main(){ vec2 p = aPos; vec2 rel = uView.xy + p;',
    '  float wv = sin(dot(aPos, uWind.xy)*0.55/max(length(uWind.xy),0.05) - uTime*(1.8 + uWind.z)) ;',
    '  vec2 off = swayAt(aPos, rel, aSway, 14.) + uWind.xy*aSway*(0.8*wv + 0.4);',
    '  p += off;',
    '  vBend = clamp(length(off)/max(aSway, 0.001)*0.35, 0., 1.)*step(0.0001, aSway);',
    '  vUV = aUV; vCol = aCol; vCloud = (uCloudOff + aPos)/512.; vRel = uView.xy + p;',
    '  gl_Position = vec4((uView.xy + p)*uView.zw, 0., 1.); }'
  ].join('\n');
  var GRASS_FS = HIGHP + '#define ss smoothstep\n' + [
    'uniform sampler2D uTex, uDet;',
    'uniform float uAlpha;',
    'varying vec2 vUV, vCloud, vRel; varying vec3 vCol; varying float vBend;',
    LIGHT_FN,
    'void main(){ vec4 c = texture2D(uTex, vUV);',
    '  if(c.a < 0.012) discard;',
    '  vec3 base = c.rgb*vCol*1.3*(1. + vBend*0.22);',
    '  float cl = cloudAt(uDet, vCloud);',
    '  vec3 col = lightUp(base, base, vRel, cl);',
    '  gl_FragColor = vec4(col, c.a)*uAlpha; }'
  ].join('\n');

  // ----- Clima: partículas -----
  var WEATHER_VS = [
    'attribute vec2 aCorner; attribute vec3 aSeed;',
    'uniform vec2 uCam, uBox, uScale, uVel, uOff;',
    'uniform float uTime, uSize, uStreak, uCount, uWiggle, uTwinkle, uRise;',
    'varying vec2 vC; varying float vA;',
    'void main(){',
    '  if(aSeed.z > uCount){ gl_Position = vec4(2.,2.,2.,1.); vA = 0.; vC = vec2(0.); return; }',
    // velocidad por partícula en octavos: así el desplazamiento acumulado (uOff, en ciclos de 8192) no salta
    '  float sp = (5. + floor(fract(aSeed.z*7.13)*6.))/8.;',
    '  vec2 v = uVel*sp;',
    '  vec2 wig = vec2(sin(uTime*1.7 + aSeed.x*40.), cos(uTime*1.3 + aSeed.y*40.))*uWiggle;',
    '  vec2 p = mod(aSeed.xy*uBox + uOff*sp + wig - uCam, uBox) - uBox*0.5;',
    '  float L = length(v); vec2 dir = L > 0.001 ? v/L : vec2(0.,1.); vec2 side = vec2(-dir.y, dir.x);',
    '  float sz = uSize*(0.6 + 0.8*fract(aSeed.x*13.7));',
    '  float life = fract(uTime*0.25*uRise + aSeed.y*3.1);',
    '  vec2 corner = dir*aCorner.y*(sz + L*uStreak) + side*aCorner.x*sz;',
    '  vC = aCorner;',
    '  float tw = mix(1., 0.5 + 0.5*sin(uTime*(3. + aSeed.z*5.) + aSeed.x*30.), uTwinkle);',
    '  vA = tw*mix(1., sin(life*3.14159), step(0.001, uRise));',
    '  gl_Position = vec4((p + corner)*uScale, 0., 1.); }'
  ].join('\n');
  var WEATHER_FS = HIGHP + [
    'uniform vec4 uCol;',
    'varying vec2 vC; varying float vA;',
    'void main(){ float d = length(vC); float a = (1. - smoothstep(0.25, 1., d))*vA*uCol.a;',
    '  gl_FragColor = vec4(uCol.rgb*a, a); }'
  ].join('\n');
  // Niebla / tormenta en pantalla completa
  var FOG_VS = [
    'attribute vec2 aPos;',
    'uniform vec2 uCamMod, uHalf;',
    'varying vec2 vW, vS;',
    'void main(){ vS = aPos; vW = uCamMod + aPos*uHalf*vec2(1.,-1.); gl_Position = vec4(aPos,0.,1.); }'
  ].join('\n');
  var FOG_FS = HIGHP + [
    'uniform sampler2D uDet;',
    'uniform vec4 uFogCol;',
    'uniform vec2 uFogMove;',
    'uniform float uVig;',
    'varying vec2 vW, vS;',
    'void main(){',
    '  vec2 q = vW/96. + uFogMove;',
    '  float f = texture2D(uDet, q).r*0.6 + texture2D(uDet, q*2.3 + uFogMove*0.7).r*0.4;',
    '  float a = uFogCol.a*(0.45 + 0.75*smoothstep(0.3, 0.8, f));',
    '  float vg = smoothstep(0.55, 1.45, length(vS))*uVig;',
    '  a = clamp(a + vg, 0., 0.92);',
    '  gl_FragColor = vec4(uFogCol.rgb*a, a); }'
  ].join('\n');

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
  function hexRGB(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function smooth(a, b, v) { var t = Math.min(Math.max((v - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }
  function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  // ---------- Tablas de objetos ----------
  // Balanceo con el viento (por casilla de tamaño) y altura para la sombra (por casilla de tamaño).
  // tablas de árboles y pasto: viven en mesh.js (las usa también el hilo aparte)
  var SWAY = root.ExorMesh.SWAY, HGT = root.ExorMesh.HGT, GRASS = root.ExorMesh.GRASS;

  // Clima por bioma: capas de partículas y niebla.
  var WEATHER = (function () {
    var B = W.B, t = {};
    var snow = { n: 0.75, vel: [1.2, 2.2], size: 0.09, streak: 0.0, col: [0.97, 0.98, 1.0, 0.85], wig: 0.5 };
    var blizzard = { n: 1.0, vel: [9.0, 3.0], size: 0.08, streak: 0.06, col: [0.95, 0.97, 1.0, 0.75], wig: 0.3 };
    var sand = { n: 0.8, vel: [13.0, 2.5], size: 0.05, streak: 0.06, col: [0.93, 0.78, 0.52, 0.5], wig: 0.3 };
    var dust = { n: 0.5, vel: [7.0, 1.4], size: 0.18, streak: 0.05, col: [0.86, 0.70, 0.46, 0.22], wig: 0.6 };
    var rain = { n: 0.85, vel: [2.2, 15.0], size: 0.02, streak: 0.04, col: [0.75, 0.82, 0.92, 0.30], wig: 0 };
    var ash = { n: 0.6, vel: [1.3, 0.9], size: 0.07, streak: 0.0, col: [0.55, 0.52, 0.50, 0.75], wig: 0.7 };
    var ember = { n: 0.18, vel: [0.8, -1.6], size: 0.06, streak: 0.12, col: [1.0, 0.55, 0.18, 1.0], wig: 0.9, rise: 1, add: 1 };
    var spark = { n: 0.5, vel: [0.3, -0.25], size: 0.07, streak: 0, col: [0.70, 0.95, 1.0, 0.95], wig: 0.4, tw: 1, add: 1 };
    var spark2 = { n: 0.3, vel: [-0.25, -0.35], size: 0.06, streak: 0, col: [0.88, 0.62, 1.0, 0.9], wig: 0.4, tw: 1, add: 1 };
    var pollen = { n: 0.18, vel: [0.9, 0.3], size: 0.05, streak: 0, col: [1.0, 0.97, 0.75, 0.55], wig: 0.8, tw: 0.6 };
    t[B.nivaria] = { layers: [snow], fog: [0.92, 0.95, 1.0, 0.10], wind: 0.6, dark: 0.04 };
    t[B.cryhalis] = { layers: [blizzard, snow], fog: [0.93, 0.96, 1.0, 0.26], wind: 1.6, dark: 0.06 };
    t[B.askaran] = { layers: [sand, dust], fog: [0.86, 0.68, 0.42, 0.24], wind: 1.7, dark: 0.04 };
    t[B.mirelos] = { layers: [rain], fog: [0.62, 0.68, 0.62, 0.22], wind: 0.7, dark: 0.16 };
    t[B.thalumbra] = { layers: [rain], fog: [0.60, 0.70, 0.64, 0.18], wind: 0.6, dark: 0.14 };
    t[B.pyraxis] = { layers: [ash, ember], fog: [0.30, 0.20, 0.17, 0.20], wind: 0.5, dark: 0.10 };
    t[B.lumivar] = { layers: [spark, spark2], fog: [0.45, 0.40, 0.65, 0.08], wind: 0.3, dark: 0.0 };
    t[B.verdalis] = { layers: [pollen], fog: [1, 1, 1, 0], wind: 0.5, dark: 0 };
    t[B.sylvaren] = { layers: [pollen], fog: [1, 1, 1, 0], wind: 0.4, dark: 0 };
    return t;
  })();
  var AIR = { off: [0, 0] };

  // ---------- Renderer ----------
  function create(gl, opts) {
    opts = opts || {};
    var world = new W.World(opts.seed || 1);
    var TILE = opts.tile || 512, SUB = opts.sub || 2; // alta resolución: SUB x SUB piezas de TILE píxeles
    var HICAP = opts.hiCap || 16, LODRES = 128, LODCAP = 160;
    var tilesPerFrame = opts.tilesPerFrame || 1;
    var useMips = opts.mips !== false;
    var anisoExt = gl.getExtension('EXT_texture_filter_anisotropic') || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
    var errors = 0, lastError = '';
    var touchDev = !!opts.touch, LOW = !!opts.low, STRIPS = opts.strips || (touchDev ? 8 : LOW ? 4 : 1);
    // Interruptores para el menú de desarrollador (medir qué causa los tirones)
    var dbg = { sprites: true, grass: true, gen: true, bake: true, thumbs: true, weather: true };

    // ----- Generación en un hilo aparte (Web Worker) -----
    var finds = {}, findId = 0;
    function findBiome(b, x, y, cb) {
      if (worker) { var id = ++findId; finds[id] = cb; worker.postMessage({ t: 'f', id: id, seed: world.seed, b: b, x: Math.round(x), y: Math.round(y) }); return; }
      setTimeout(function () { var r = null; try { r = world.findBiome(b, Math.round(x), Math.round(y), 30000); } catch (e) {} cb(r); }, 30);
    }
    var worker = null, pend = new Map(), pendT = new Map(), inbox = [], workerOk = false, meshIn = [], meshPend = new Map(), amapSent = false;
    if (opts.workerUrl && typeof Worker !== 'undefined') {
      try {
        worker = new Worker(opts.workerUrl);
        worker.onmessage = function (e) {
          var m = e.data; workerOk = true;
          if (m.t === 'c') inbox.push(m);
          else if (m.t === 'm') meshIn.push(m);
          else if (m.t === 'f') { var cb = finds[m.id]; delete finds[m.id]; if (cb) cb(m.r); }
          else if (m.t === 't') { work.thumb++; pendT.delete(m.cx + ',' + m.cy); putThumb(m.cx + ',' + m.cy, thumbFrom(m.d.biome, m.d.water, m.d.height, 1, 16)); }
          else if (m.t === 'e') { errors++; lastError = m.err; if (m.k === 'c') pend.delete(m.cx + ',' + m.cy); else if (m.k === 'm') meshPend.delete(m.cx + ',' + m.cy); else pendT.delete(m.cx + ',' + m.cy); }
        };
        worker.onerror = function () { killWorker(); };
      } catch (e) { worker = null; }
    }
    function killWorker() {
      if (worker) { try { worker.terminate(); } catch (e) {} }
      worker = null; pend.clear(); pendT.clear(); inbox.length = 0; meshIn.length = 0; meshPend.clear();
    }

    // dos versiones del horneado: ruido calculado (como antes) o leído de textura; cada teléfono usa la más rápida
    var useNz = !opts.noiseCalc;
    var progBakeT = useNz ? program(gl, QUAD_VS, GROUND_BAKE.replace(NOISE, noiseTex(LOW))) : null;
    var progBakeC = (!useNz || opts.noise !== 'tex') ? program(gl, QUAD_VS, GROUND_BAKE) : null;
    var progBake = (opts.noise === 'calc' && progBakeC) ? progBakeC : (progBakeT || progBakeC);
    var nzInfo = { mode: progBake === progBakeT ? 'tex' : 'calc', tex: -1, calc: -1, picked: !(progBakeT && progBakeC) || !!opts.noise };
    var progGround = program(gl, GROUND_VS, GROUND_FS);
    var progSprite = program(gl, SPRITE_VS, SPRITE_FS, ['aPos', 'aUV', 'aSway', 'aH']);
    var progGrass = program(gl, GRASS_VS, GRASS_FS, ['aPos', 'aUV', 'aSway', 'aCol']);
    var progWeather = program(gl, WEATHER_VS, WEATHER_FS, ['aCorner', 'aSeed']);
    var progFog = program(gl, FOG_VS, FOG_FS);
    var progOvl = program(gl, OVL_VS, OVL_FS, ['aPos', 'aUV', 'aCol', 'aK']);
    var ovlBuf = gl.createBuffer(), tZone = null, zoneR = [0, 0, 1, 1], zoneOn = false;

    var quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var unit = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, unit);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);

    var MAXQ = 16000, idx = new Uint16Array(MAXQ * 6);
    for (var i = 0; i < MAXQ; i++) { idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3], i * 6); }
    var ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

    function dataTex(linear) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, DT, DT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    }
    var tD1 = dataTex(), tD2 = dataTex(), tD3 = dataTex(), tD4 = dataTex();
    var tDet = detailTexture(gl);
    var fbo = gl.createFramebuffer();
    // textura de ruido: se pinta una sola vez en la GPU con el mismo cálculo de siempre
    var tNz = null;
    if (useNz) {
      tNz = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tNz);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      var progNz = program(gl, QUAD_VS, NOISE_GEN);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tNz, 0);
      gl.viewport(0, 0, 256, 256); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      gl.useProgram(progNz.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteProgram(progNz.p);
    }
    var maxAttr = Math.min(gl.getParameter(gl.MAX_VERTEX_ATTRIBS) || 8, 8);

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
    var QUADK = 1.38;

    // ----- partículas de clima -----
    var NP = 4096;
    var wData = new Float32Array(NP * 4 * 5);
    (function () {
      var cs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      // ordenadas por su número: así solo se dibujan las que se usan
      var seeds = [];
      for (var q = 0; q < NP; q++) seeds.push([W.hash(q, 1, 77) / 4294967296, W.hash(q, 2, 77) / 4294967296, W.hash(q, 3, 77) / 4294967296]);
      seeds.sort(function (x, y) { return x[2] - y[2]; });
      for (var p = 0; p < NP; p++) {
        var s1 = seeds[p][0], s2 = seeds[p][1], s3 = seeds[p][2];
        for (var k = 0; k < 4; k++) { var b = (p * 4 + k) * 5; wData[b] = cs[k][0]; wData[b + 1] = cs[k][1]; wData[b + 2] = s1; wData[b + 3] = s2; wData[b + 4] = s3; }
      }
    })();
    var wBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, wBuf); gl.bufferData(gl.ARRAY_BUFFER, wData, gl.STATIC_DRAW);
    var wIbo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wIbo);
    (function () { var a = new Uint16Array(NP * 6); for (var p = 0; p < NP; p++) a.set([p * 4, p * 4 + 1, p * 4 + 2, p * 4 + 2, p * 4 + 1, p * 4 + 3], p * 6); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); })();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);

    var chunks = new Map(), thumbs = new Map();
    var hiPool = [], lodPool = [], hiCount = 0, lodCount = 0, hiOwners = 0;
    var DATACAP = 180, THUMBCAP = 9000;

    var BCOL = W.BIOMES.map(function (b) { return hexRGB(b.map); });
    function thumbFrom(biome, water, height, stride, n) {
      var px = new Uint8ClampedArray(16 * 16 * 4);
      for (var j = 0; j < 16; j++) for (var i = 0; i < 16; i++) {
        var q = (j * stride) * n + i * stride, k = (j * 16 + i) * 4, col;
        if (water[q] === 1) col = biome[q] === W.B.velun ? (height[q] < -0.25 ? [20, 52, 92] : [33, 88, 130]) : [52, 120, 160];
        else if (water[q] === 2) col = [196, 220, 236];
        else if (water[q] === 3) col = [24, 20, 17];
        else col = BCOL[biome[q]];
        var sh = water[q] ? 1 : 0.85 + Math.min(Math.max(height[q], 0), 1) * 0.4;
        px[k] = col[0] * sh; px[k + 1] = col[1] * sh; px[k + 2] = col[2] * sh; px[k + 3] = 255;
      }
      return px;
    }
    function putThumb(key, px) {
      if (thumbs.has(key)) thumbs.delete(key);
      thumbs.set(key, px);
      if (thumbs.size > THUMBCAP) { var it = thumbs.keys(); for (var k = 0; k < 500; k++) thumbs.delete(it.next().value); }
    }

    // ----- mallas de objetos (sprites) y pasto de un chunk: se arman en mesh.js (normalmente en el hilo aparte) -----
    function upSprites(ch, v) {
      ch.count = 0; if (!v || !v.length) return;
      ch.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ch.vbo); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      ch.count = v.length / 24;
    }
    function upGrass(ch, v) {
      ch.gcount = 0; if (!v || !v.length) return;
      ch.gvbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ch.gvbo); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      ch.gcount = v.length / 32;
    }
    // objetos quitados por los jugadores (árboles talados): se guardan por chunk
    var remBy = new Map(), objQ = [];
    function objsOf(ch) {
      var rs = remBy.get(ch.cx + ',' + ch.cy), all = ch.data.objects;
      if (!rs || !rs.size) return all;
      var out = [];
      for (var i = 0; i < all.length; i++) { var o = all[i]; if (!rs.has(Math.floor(o.x) + ',' + Math.floor(o.y))) out.push(o); }
      return out;
    }
    function removeObj(tx, ty) {
      var cx = Math.floor(tx / CS), cy = Math.floor(ty / CS), k = cx + ',' + cy, rs = remBy.get(k);
      if (!rs) { rs = new Set(); remBy.set(k, rs); }
      var tk = tx + ',' + ty; if (rs.has(tk)) return false;
      rs.add(tk);
      var ch = chunks.get(k);
      if (ch && ch.data) { ch.mv = (ch.mv | 0) + 1; if (ch.built && !ch.objQ) { ch.objQ = 1; objQ.push(ch); } } // V0.7.28.2: se rearma una vez por cuadro y por chunk, no una vez por cada cosa quitada
      return true;
    }
    function objectsNear(x, y, r, out) {
      out = out || []; out.length = 0;
      for (var cy = Math.floor((y - r) / CS); cy <= Math.floor((y + r) / CS); cy++) for (var cx = Math.floor((x - r) / CS); cx <= Math.floor((x + r) / CS); cx++) {
        var ch = chunks.get(cx + ',' + cy); if (!ch || !ch.data) continue;
        var rs = remBy.get(cx + ',' + cy), all = ch.data.objects;
        for (var i = 0; i < all.length; i++) {
          var o = all[i], dx = o.x - x, dy = o.y - y; if (dx * dx + dy * dy > r * r) continue;
          if (rs && rs.has(Math.floor(o.x) + ',' + Math.floor(o.y))) continue;
          out.push(o);
        }
      }
      return out;
    }
    function buildSprites(ch) { upSprites(ch, root.ExorMesh.sprites(objsOf(ch), ch.cx, ch.cy, AMAP)); }
    function buildGrass(ch) { upGrass(ch, root.ExorMesh.grass(ch.data.biome, ch.data.water, ch.cx, ch.cy, LOW, AMAP)); }

    function texFor(size) {
      var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, useMips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (anisoExt && size > 200) gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    }

    function genChunk(cx, cy, data) {
      var key = cx + ',' + cy, ch = chunks.get(key);
      if (!ch) { ch = { cx: cx, cy: cy, key: key, used: 0, fail: 0 }; chunks.set(key, ch); }
      ch.data = data || world.chunk(cx, cy);
      putThumb(key, thumbFrom(ch.data.biome, ch.data.water, ch.data.height, 2, CS));
      ch.aux = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ch.aux);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, DT, DT, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.aux);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      ch.hi = null; ch.hiDone = 0; ch.lod = null; ch.lodReady = false; ch.built = false; ch.count = 0; ch.gcount = 0;
      return ch;
    }

    var bakeCur = null;
    function upload(ch) {
      if (bakeCur === ch) return;
      gl.bindTexture(gl.TEXTURE_2D, tD1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d1);
      gl.bindTexture(gl.TEXTURE_2D, tD2); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d2);
      gl.bindTexture(gl.TEXTURE_2D, tD3); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.d3);
      gl.bindTexture(gl.TEXTURE_2D, tD4); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, DN, DN, gl.RGBA, gl.UNSIGNED_BYTE, ch.data.aux);
      bakeCur = ch;
    }
    // Pinta UNA textura completa de una sola pasada (sin tijera: así funciona igual en todos los teléfonos).
    function bakeInto(ch, tex, size, sx, sy, sw, lod, r0, r1) {
      upload(ch);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.viewport(0, 0, size, size);
      gl.disable(gl.BLEND);
      if (r0 !== undefined) { gl.enable(gl.SCISSOR_TEST); gl.scissor(0, r0, size, r1 - r0); } else gl.disable(gl.SCISSOR_TEST);
      setBakeState(ch, sx, sy, sw, sw, lod);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.SCISSOR_TEST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if ((useMips || lod) && (r0 === undefined || r1 >= size)) gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE0);
    }
    function setBakeState(ch, sx, sy, sw, shh, lod) {
      gl.useProgram(progBake.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tD1);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tD2);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tD3);
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tD4);
      gl.uniform1i(progBake.u.uD1, 0); gl.uniform1i(progBake.u.uD2, 1); gl.uniform1i(progBake.u.uD3, 2); gl.uniform1i(progBake.u.uD4, 3);
      if (tNz) { gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, tNz); gl.uniform1i(progBake.u.uNz, 4); }
      var ox = ((ch.cx * CS) % 4096 + 4096) % 4096, oy = ((ch.cy * CS) % 4096 + 4096) % 4096;
      gl.uniform2f(progBake.u.uOrig, ox, oy);
      gl.uniform4f(progBake.u.uSub, sx, sy, sw, shh);
      gl.uniform1f(progBake.u.uLod, lod ? 1 : 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      for (var ai = 1; ai < maxAttr; ai++) gl.disableVertexAttribArray(ai);
    }
    // V0.3.16: una franja se pinta completa en una textura chica aparte y después se copia a su lugar.
    // Antes se pintaba directo en la pieza con "tijera" (scissor) y en algunos teléfonos (Mali) solo una
    // franja de cada pieza quedaba bien: el resto perdía el canal que dice dónde hay agua (franjas y ríos oscuros).
    var stripTex = null, stripH = 0, stripW = 0;
    function bakeStrip(ch, tex, size, sx, sy, sw, r0, r1) {
      var h = r1 - r0;
      if (!stripTex || stripW < size || stripH < h) {
        if (stripTex) gl.deleteTexture(stripTex);
        stripW = size; stripH = Math.max(h, Math.ceil(size / STRIPS) + 1);
        stripTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, stripTex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, stripW, stripH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      upload(ch);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, stripTex, 0);
      gl.viewport(0, 0, size, h);
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      setBakeState(ch, sx, sy + sw * r0 / size, sw, sw * h / size, false);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      // copiar la franja (con su canal de agua) a su lugar en la pieza
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.copyTexSubImage2D(gl.TEXTURE_2D, 0, 0, r0, 0, 0, size, h);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (useMips && r1 >= size) gl.generateMipmap(gl.TEXTURE_2D);
    }
    // Reserva memoria gráfica bajo la pantalla de carga, para no pedirla mientras se juega (eso daba tirones al empezar).
    var warmHi = -1, warmLod = 0, loading = false;
    function prewarm(budgetMs) {
      if (warmHi < 0) warmHi = Math.min(HICAP, LOW ? 8 : 12) * SUB * SUB;
      var t0 = now();
      while ((hiCount < warmHi || lodCount < 40) && now() - t0 < budgetMs) {
        var hiNext = hiCount < warmHi, t = texFor(hiNext ? TILE : LODRES);
        if (!hiNext && !useMips) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        if (gl.getError() === gl.OUT_OF_MEMORY) { gl.deleteTexture(t); warmHi = hiCount; break; }
        if (hiNext) { hiPool.push(t); hiCount++; } else { lodPool.push(t); lodCount++; }
      }
      bakeCur = null;
      return Math.min(1, (hiCount + lodCount) / (warmHi + 40));
    }
    function bakeLod(ch) {
      if (!ch.lod) {
        var t = lodPool.pop();
        if (!t) { t = texFor(LODRES); work.alloc++; if (!useMips) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); lodCount++; }
        ch.lod = t;
      }
      bakeInto(ch, ch.lod, LODRES, 0, 0, CS, true);
      ch.lodReady = true;
    }
    function bakeHiTile(ch) {
      if (!ch.hi) { ch.hi = []; ch.hiDone = 0; hiOwners++; }
      var k = ch.hiDone, t = ch.hi[k];
      if (!t) {
        t = hiPool.pop();
        if (!t) { t = texFor(TILE); hiCount++; work.alloc++; if (gl.getError() === gl.OUT_OF_MEMORY) { HICAP = Math.max(4, hiOwners - 1); } }
        ch.hi[k] = t; ch.hiStrip = 0;
      }
      var tx = k % SUB, ty = Math.floor(k / SUB), w = CS / SUB;
      if (STRIPS > 1 && !loading) {
        // en teléfono la pieza se pinta por franjas en cuadros distintos: así la tarjeta gráfica nunca se traba de golpe
        var r0 = Math.round(ch.hiStrip * TILE / STRIPS), r1 = Math.round((ch.hiStrip + 1) * TILE / STRIPS);
        bakeStrip(ch, t, TILE, tx * w, ty * w, w, r0, r1);
        ch.hiStrip++;
        if (ch.hiStrip < STRIPS) return;
        ch.hiStrip = 0;
      } else bakeInto(ch, t, TILE, tx * w, ty * w, w, false);
      ch.hiDone++;
    }
    function freeHi(ch) {
      if (!ch.hi) return;
      ch.hi.forEach(function (t) { if (t) hiPool.push(t); });
      ch.hi = null; ch.hiDone = 0; hiOwners--;
    }
    function freeChunk(ch) {
      freeHi(ch);
      if (ch.lod) { lodPool.push(ch.lod); ch.lod = null; ch.lodReady = false; }
      if (ch.vbo) { gl.deleteBuffer(ch.vbo); ch.vbo = null; }
      if (ch.gvbo) { gl.deleteBuffer(ch.gvbo); ch.gvbo = null; }
      if (ch.aux) { gl.deleteTexture(ch.aux); ch.aux = null; }
      if (bakeCur === ch) bakeCur = null;
      chunks.delete(ch.key);
    }
    function hiReady(ch) { return ch.hi && ch.hiDone >= SUB * SUB; }

    var lastHi = 0, thumbScanKey = '', listBuf = [], listPool = [], lastCamX = null, lastCamY = 0, camVx = 0, camVy = 0;
    function byD(a, b) { return a.d - b.d; }
    var frameNo = 0, stat = { vis: 0, want: 0, visHi: 0, visLod: 0 };
    function now() { return (root.performance && performance.now) ? performance.now() : Date.now(); }
    function fail(ch, e) { errors++; lastError = String(e && e.message || e); ch.fail = frameNo + 90; if (root.console) console.warn('Exoryss chunk', ch.key, e); }

    // Prepara los chunks: llamar una vez por cuadro. focus = posición del dron (para el mapa).
    // Trabajo hecho en el último cuadro (para saber qué causa cada tirón)
    var work = { apply: 0, lod: 0, hi: 0, build: 0, alloc: 0, thumb: 0, ms: 0 };
    // hwMax/hhMax: lo que se ve con la cámara lo más alejada posible. Ahí se preparan solo los datos y el suelo
    // barato (así al alejar no hay franjas negras); el suelo HD, los árboles y el pasto, solo cerca de la pantalla.
    function update(cam, hw, hh, focus, mapRadius, hwMax, hhMax) {
      if (gl.isContextLost()) return 0;
      frameNo++;
      var t0 = now();
      work.apply = work.lod = work.hi = work.build = work.alloc = 0;
      var vx0 = Math.floor((cam.x - hw) / CS), vx1 = Math.floor((cam.x + hw) / CS);
      var vy0 = Math.floor((cam.y - hh) / CS), vy1 = Math.floor((cam.y + hh) / CS);
      var ew = Math.max(hw, hwMax || 0), eh = Math.max(hh, hhMax || 0);
      var ex0 = Math.floor((cam.x - ew) / CS), ex1 = Math.floor((cam.x + ew) / CS);
      var ey0 = Math.floor((cam.y - eh) / CS), ey1 = Math.floor((cam.y + eh) / CS);
      // V0.3.16: se adelanta hacia donde vas. Con la velocidad de la cámara (suavizada) se calcula dónde
      // estarás en ~0,8 s, y lo que hay ahí se prepara primero (suelo HD, árboles y pasto antes de entrar a la pantalla).
      if (lastCamX !== null) {
        var mvx = cam.x - lastCamX, mvy = cam.y - lastCamY;
        if (Math.abs(mvx) > CS || Math.abs(mvy) > CS) { mvx = 0; mvy = 0; camVx = camVy = 0; }  // viaje: no cuenta
        camVx += (mvx - camVx) * 0.12; camVy += (mvy - camVy) * 0.12;
      }
      lastCamX = cam.x; lastCamY = cam.y;
      var LA = 50, lim = CS * 1.5;
      var ahx = cam.x + Math.max(-lim, Math.min(lim, camVx * LA)), ahy = cam.y + Math.max(-lim, Math.min(lim, camVy * LA));
      var ax0 = Math.floor((ahx - hw) / CS), ax1 = Math.floor((ahx + hw) / CS), ay0 = Math.floor((ahy - hh) / CS), ay1 = Math.floor((ahy + hh) / CS);
      var M = 1, list = listBuf, total = 0, ready = 0, li = 0;
      for (var cy = ey0 - M; cy <= ey1 + M; cy++) for (var cx = ex0 - M; cx <= ex1 + M; cx++) {
        var key = ckey(cx, cy), ch = chunks.get(key);
        var vis = cx >= vx0 && cx <= vx1 && cy >= vy0 && cy <= vy1;
        var near = (cx >= vx0 - 1 && cx <= vx1 + 1 && cy >= vy0 - 1 && cy <= vy1 + 1) || (cx >= ax0 && cx <= ax1 && cy >= ay0 && cy <= ay1);
        var dx = (cx + 0.5) * CS - ahx, dy = (cy + 0.5) * CS - ahy;
        if (ch) ch.used = frameNo;
        if (vis) { total++; if (ch && (ch.lodReady || hiReady(ch))) ready++; }
        var it0 = listPool[li] || (listPool[li] = {});
        it0.cx = cx; it0.cy = cy; it0.key = key; it0.d = dx * dx + dy * dy - (vis ? 1e8 : 0); it0.ch = ch; it0.vis = vis; it0.near = near;
        list[li++] = it0;
      }
      list.length = li;
      list.sort(byD);
      // 1) datos (CPU). Con el hilo aparte: se piden y llegan solos; sin él, uno por cuadro.
      var gen = 0, n;
      if (dbg.gen) {
        // recibir lo que ya generó el hilo (subirlo es barato)
        var got = 0;
        while (inbox.length && got < (touchDev ? 2 : 4) && (got === 0 || now() - t0 < 3)) {
          var m = inbox.shift(), mk = m.cx + ',' + m.cy; pend.delete(mk); got++;
          var ex = chunks.get(mk); if (ex && ex.data) continue;
          work.apply++;
          try { var nc = genChunk(m.cx, m.cy, m.d); nc.used = frameNo; } catch (e) { var tq = chunks.get(mk); if (tq) { tq.data = null; fail(tq, e); } }
        }
        for (n = 0; n < list.length; n++) {
          var it = list[n];
          it.ch = chunks.get(it.key);
          if (it.ch && it.ch.data) continue;
          if (it.ch && it.ch.fail > frameNo) continue;
          if (worker) {
            var pa = pend.get(it.key);
            if (pa === undefined) { if (pend.size < 8) { pend.set(it.key, frameNo); worker.postMessage({ t: 'c', seed: world.seed, cx: it.cx, cy: it.cy }); } continue; }
            // si el hilo no responde a tiempo, generarlo aquí (solo lo que se ve)
            if (!(it.vis && frameNo - pa > (workerOk ? 90 : 30))) continue;
            pend.delete(it.key);
          }
          if (gen >= 1 && now() - t0 > 5) break;
          try { it.ch = genChunk(it.cx, it.cy); it.ch.used = frameNo; } catch (e) { var tmp = chunks.get(it.key); if (!tmp) { tmp = { cx: it.cx, cy: it.cy, key: it.key, used: frameNo }; chunks.set(it.key, tmp); } tmp.data = null; fail(tmp, e); }
          gen++;
        }
        // olvidar pedidos viejos que ya no hacen falta
        if (pend.size) pend.forEach(function (f, k) { if (frameNo - f > 240) pend.delete(k); });
      }
      // 2) suelo lejano (barato): pocos por cuadro para no trabar la tarjeta gráfica
      var lodN = 0, lodMax = dbg.bake ? (touchDev ? 2 : 4) : 0;
      for (n = 0; n < list.length && lodN < lodMax; n++) {
        var c = list[n].ch;
        if (!c || !c.data || c.lodReady || c.fail > frameNo) continue;
        try { bakeLod(c); } catch (e) { fail(c, e); }
        lodN++; work.lod++;
      }
      // 3) suelo de alta resolución: solo los más cercanos que quepan
      var hiWant = 0, done = 0;
      // en teléfono: una franja de pieza HD por cuadro, solo en cuadros sin otro trabajo de pintado
      // bajo la pantalla de carga se pinta más por cuadro (nadie ve los tirones ahí)
      var hiBudget = !dbg.bake ? 0 : loading ? 2 : touchDev ? ((lodN === 0 && frameNo - lastHi >= 1) ? tilesPerFrame : 0) : tilesPerFrame;
      for (n = 0; n < list.length; n++) {
        var h = list[n].ch;
        if (!h || !h.data) continue;
        if (!list[n].near) continue;
        // V0.3.16: ya no se borra al salir de la pantalla; queda guardado (hasta HICAP) y solo se reemplaza
        // el que lleva más tiempo sin usarse, así al volver no se vuelve a pintar
        if (hiWant >= HICAP) continue;
        hiWant++;
        h.wantHi = frameNo;
        if (hiReady(h) || done >= hiBudget || h.fail > frameNo) continue;
        if (!h.hi && hiOwners >= HICAP) {
          // liberar el que esté más lejos o no se use
          var worst = null, wd = -1;
          chunks.forEach(function (q) {
            if (!q.hi || q === h) return;
            var qd = q.wantHi === frameNo ? ((q.cx + 0.5) * CS - cam.x) * ((q.cx + 0.5) * CS - cam.x) + ((q.cy + 0.5) * CS - cam.y) * ((q.cy + 0.5) * CS - cam.y) : 1e12 - q.used;
            if (qd > wd) { wd = qd; worst = q; }
          });
          var hd = ((h.cx + 0.5) * CS - cam.x) * ((h.cx + 0.5) * CS - cam.x) + ((h.cy + 0.5) * CS - cam.y) * ((h.cy + 0.5) * CS - cam.y);
          if (worst && wd > hd) freeHi(worst); else continue;
        }
        while (done < hiBudget && !hiReady(h)) { try { bakeHiTile(h); } catch (e) { fail(h, e); break; } done++; lastHi = frameNo; work.hi++; }
      }
      // 4) objetos y pasto solo cerca
      // con el hilo aparte, las mallas se arman allá y aquí solo se suben (barato)
      var built = 0, bMax = dbg.gen ? (touchDev ? 2 : 3) : 0, meshW = worker && workerOk;
      while (meshIn.length && built < bMax) {
        var mm = meshIn.shift(), mkey = mm.cx + ',' + mm.cy, mc = chunks.get(mkey); meshPend.delete(mkey);
        if (!mc || !mc.data || mc.built) continue;
        if ((mm.mv | 0) !== (mc.mv | 0)) continue;  // se taló algo mientras tanto: se vuelve a pedir
        mc.built = true; built++; work.build++;
        try { upSprites(mc, mm.sp); upGrass(mc, mm.gr); } catch (e) { fail(mc, e); mc.count = mc.gcount = 0; }
      }
      for (n = 0; n < list.length && built < bMax; n++) {
        var s = list[n].ch;
        if (!s || !s.data || s.built || !list[n].near) continue;
        if (meshW) {
          var mp = meshPend.get(s.key);
          if (mp === undefined) {
            if (meshPend.size < 6) {
              meshPend.set(s.key, frameNo);
              var msg = { t: 'm', cx: s.cx, cy: s.cy, mv: s.mv | 0, objs: objsOf(s), biome: s.data.biome, water: s.data.water, low: LOW };
              if (!amapSent) { msg.amap = AMAP; amapSent = true; }
              worker.postMessage(msg);
            }
            continue;
          }
          if (frameNo - mp < 120) continue;  // si el hilo tarda demasiado, se arma aquí
          meshPend.delete(s.key);
        }
        s.built = true; built++; work.build++;
        try { buildSprites(s); } catch (e) { fail(s, e); s.count = 0; }
        try { buildGrass(s); } catch (e) { fail(s, e); s.gcount = 0; }
      }
      // 5) miniaturas baratas para el minimapa (alrededor del dron)
      if (focus && dbg.thumbs) {
        var R = mapRadius || 7, fx = Math.floor(focus.x / CS), fy = Math.floor(focus.y / CS), budget = mapRadius > 7 ? 6 : 2.5;
        // solo se revisa el anillo cuando el dron cambia de chunk o falta algo (evita trabajo y basura en cada cuadro)
        var sk = fx + ',' + fy + ',' + R;
        if (sk !== thumbScanKey) {
          var complete = true, posted = 0;
          outer:
          for (var r = 0; r <= R; r++) {
            for (var yy = -r; yy <= r; yy++) for (var xx = -r; xx <= r; xx++) {
              if (Math.max(Math.abs(xx), Math.abs(yy)) !== r) continue;
              var tk = (fx + xx) + ',' + (fy + yy);
              if (thumbs.has(tk)) continue;
              complete = false;
              if (worker) {
                if (pendT.has(tk)) continue;
                if (pendT.size >= 12 || posted >= 6) break outer;
                pendT.set(tk, frameNo); posted++;
                worker.postMessage({ t: 't', seed: world.seed, cx: fx + xx, cy: fy + yy });
                continue;
              }
              if (now() - t0 > 4 + budget) break outer;
              try { var tf = world.thumbFields(fx + xx, fy + yy); putThumb(tk, thumbFrom(tf.biome, tf.water, tf.height, 1, 16)); } catch (e) { errors++; }
            }
          }
          if (complete) thumbScanKey = sk;
        }
        if (pendT.size) pendT.forEach(function (f, k) { if (frameNo - f > 300) pendT.delete(k); });
      }
      // 6) liberar memoria de chunks viejos
      if (chunks.size > DATACAP) {
        var arr = []; chunks.forEach(function (q) { if (q.used < frameNo) arr.push(q); });
        arr.sort(function (a, b) { return a.used - b.used; });
        for (var k = 0; k < arr.length && chunks.size > DATACAP; k++) freeChunk(arr[k]);
      }
      if (lodPool.length > 40) { while (lodPool.length > 40) { gl.deleteTexture(lodPool.pop()); lodCount--; } }
      work.ms = now() - t0;
      return total ? ready / total : 1;
    }

    var MAXD = 24, droneBuf = gl.createBuffer(), droneData = new Float32Array(MAXD * 6 * 24);
    var QX = [-1, 1, -1, 1], QY = [-1, -1, 1, 1];
    function putQuad(arr, qi, cx, cy, size, ang, uv) {
      var c = Math.cos(ang), s = Math.sin(ang), h = size * 0.5, b = qi * 24;
      for (var k = 0; k < 4; k++) {
        var x = QX[k] * h, y = QY[k] * h, o = b + k * 6;
        arr[o] = cx + x * c - y * s; arr[o + 1] = cy + x * s + y * c;
        arr[o + 2] = QX[k] < 0 ? uv[0] : uv[2]; arr[o + 3] = QY[k] < 0 ? uv[1] : uv[3]; arr[o + 4] = 0; arr[o + 5] = 0;
      }
    }

    // ----- luz del día -----
    var dlP = -1, dlV = null;
    function dayLight(p) {
      // la luz cambia muy lento: se recalcula solo si la hora avanzó (evita crear basura en cada cuadro)
      if (dlV && Math.abs(p - dlP) < 0.0001) return dlV;
      dlP = p; dlV = dayLight0(p); return dlV;
    }
    function dayLight0(p) {
      // p: 0 medianoche, 0.25 amanecer, 0.5 mediodía, 0.75 atardecer
      var el = Math.sin((p - 0.25) * Math.PI * 2) + 0.22; // el día dura más que la noche
      var day = [1, 1, 1], gold = [1.06, 0.84, 0.66], night = [0.40, 0.46, 0.68];
      var c = el > 0.25 ? day : el > 0 ? mix3(gold, day, el / 0.25) : el > -0.15 ? mix3(night, gold, (el + 0.15) / 0.15) : night;
      var nightK = smooth(0.04, -0.14, el);
      var sky = mix3([0.08, 0.10, 0.20], el > 0.15 ? [0.52, 0.68, 0.86] : [0.85, 0.62, 0.50], smooth(-0.12, 0.05, el));
      if (el > 0.15) sky = mix3([0.85, 0.62, 0.50], [0.52, 0.68, 0.86], smooth(0.15, 0.35, el));
      var ang = 0.85 + (p - 0.5) * 1.6, len = el > 0 ? 0.28 + 0.55 * (1 - Math.min(el / 0.9, 1)) : 0.35;
      return { light: c, night: nightK, sky: sky, sx: -Math.cos(ang), sy: -Math.sin(ang) * 0.9, shx: Math.cos(ang) * len, shy: Math.sin(ang) * len, shA: el > 0 ? 0.40 * smooth(0, 0.12, el) : 0.12 * nightK };
    }

    var weatherState = { weights: {}, wind: [0.6, 0.15], gust: 0 }, WKEYS = Object.keys(WEATHER), lastDarkW = 0, lastWetW = 0;
    var cloudOff = [0, 0], fogOff = [0, 0], wBox = null, wBoxT = null, wFade = 1;
    // arreglos que se reutilizan en cada cuadro (antes se creaban nuevos y había que limpiarlos)
    var dFog = [0, 0, 0, 0], dWind = [0, 0], dLight = [0, 0, 0], dDrone = [0, 0], dList = [], dWant = [0, 0];
    var dRet = { chunks: 0, hi: 0, lod: 0, objects: 0, grass: 0 };
    // nombres de chunk ("x,y") guardados: armar el texto en cada cuadro creaba basura
    var keyCache = new Map();
    function ckey(cx, cy) {
      var n = (cx + 32768) * 65536 + (cy + 32768), k = keyCache.get(n);
      if (k === undefined) { if (keyCache.size > 40000) keyCache.clear(); k = cx + ',' + cy; keyCache.set(n, k); }
      return k;
    }
    function pow2(v) { var p = 16; while (p < v && p < 256) p *= 2; return p; }
    // Dibuja el mundo. zoom = píxeles del lienzo por casilla. env = { fx, day (0-1), biome, dt }
    function draw(cam, zoom, Wpx, Hpx, time, drone, env) {
      if (gl.isContextLost()) return {};
      for (var oq = 0; oq < 2 && objQ.length; oq++) { var och = objQ.shift(); och.objQ = 0; if (och.built && och.data) { try { buildSprites(och); } catch (e) { fail(och, e); } } }
      env = env || {};
      var fx = env.fx || {};
      var tm = time % 2400;
      var L = dayLight(fx.dia === false ? 0.45 : (env.day === undefined ? 0.45 : env.day));
      // clima: mezcla suave entre biomas
      var wsel = fx.clima === false ? -1 : (env.biome === undefined ? -1 : env.biome);
      var dt = Math.min(env.dt || 0.016, 0.1), wts = weatherState.weights, darkW = 0, wetW = 0, windK = 0.45, fogC = dFog; fogC[0] = fogC[1] = fogC[2] = fogC[3] = 0;
      for (var wi = 0; wi < WKEYS.length; wi++) {
        var k = WKEYS[wi];
        if (!(k in wts)) wts[k] = 0;
        var target = (+k === wsel) ? 1 : 0;
        wts[k] += (target - wts[k]) * Math.min(1, dt * 0.8);
        if (wts[k] < 0.002 && target === 0) wts[k] = 0;
        var wd = WEATHER[k]; if (!wd || !wts[k]) continue;
        darkW += wd.dark * wts[k]; windK += (wd.wind - 0.45) * wts[k]; if (wd._wet === undefined) wd._wet = !!(wd.layers && wd.layers.some(function (l) { return l.streak && l.vel && l.vel[1] > 10; })); if (wd._wet) wetW += wts[k];
        fogC[0] += wd.fog[0] * wd.fog[3] * wts[k]; fogC[1] += wd.fog[1] * wd.fog[3] * wts[k]; fogC[2] += wd.fog[2] * wd.fog[3] * wts[k]; fogC[3] += wd.fog[3] * wts[k];
      }
      lastDarkW = darkW; lastWetW = wetW;
      weatherState.gust = 0.5 + 0.5 * Math.sin(tm * 0.37) * Math.sin(tm * 0.13 + 1.3);
      var wang = root.ExorWind.toward(), wkNow = root.ExorWind.k(); windK *= wkNow / 0.8;
      var wind = dWind; wind[0] = Math.cos(wang) * windK; wind[1] = Math.sin(wang) * windK * 0.6;
      var light = dLight; light[0] = L.light[0] * (1 - darkW); light[1] = L.light[1] * (1 - darkW); light[2] = L.light[2] * (1 - darkW * 0.6);
      var cloudsOn = fx.sombras !== false;
      var sx = 2 * zoom / Wpx, sy = -2 * zoom / Hpx;
      var hw = Wpx / zoom / 2, hh = Hpx / zoom / 2;
      var x0 = Math.floor((cam.x - hw) / CS), x1 = Math.floor((cam.x + hw) / CS);
      var y0 = Math.floor((cam.y - hh) / CS), y1 = Math.floor((cam.y + hh) / CS);
      var list = dList, nHi = 0, nLod = 0; list.length = 0;
      for (var cy = y0; cy <= y1; cy++) for (var cx = x0; cx <= x1; cx++) {
        var ch = chunks.get(ckey(cx, cy)); if (ch && ch.data) list.push(ch);
      }
      var droneRel = dDrone; droneRel[0] = drone ? drone.x - cam.x : 1e5; droneRel[1] = drone ? drone.y - cam.y : 1e5;
      var droneLight = drone ? L.night * 1.0 : 0;
      // movimiento acumulado cuadro a cuadro (antes era tiempo x viento: al cambiar el viento todo daba saltos)
      cloudOff[0] = (cloudOff[0] + dt * 0.0021 * Math.cos(wang)) % 1; cloudOff[1] = (cloudOff[1] + dt * (0.0013 * Math.sin(wang) + 0.0006)) % 1;
      var cloudMove = cloudOff;
      function setLight(p) {
        gl.uniform3f(p.u.uLight, light[0], light[1], light[2]);
        gl.uniform4f(p.u.uEnv, L.night, cloudsOn ? 1 : 0, tm, 1 - darkW * 2);
        gl.uniform2f(p.u.uCloudMove, cloudMove[0], cloudMove[1]);
        gl.uniform3f(p.u.uDroneL, droneRel[0], droneRel[1], droneLight);
        if (p.u.uDet !== undefined) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tDet); gl.uniform1i(p.u.uDet, 1); gl.activeTexture(gl.TEXTURE0); }
      }
      function setSway(p) {
        gl.uniform1f(p.u.uTime, tm);
        var on = fx.pasto !== false;
        gl.uniform3f(p.u.uWind, on ? wind[0] : 0, on ? wind[1] : 0, on ? weatherState.gust : 0);
        gl.uniform3f(p.u.uDroneP, droneRel[0], droneRel[1], on && drone ? 0.6 : 0);
      }
      function mod(a, m) { return ((a % m) + m) % m; }

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (var ai = 1; ai < maxAttr; ai++) gl.disableVertexAttribArray(ai);
      gl.viewport(0, 0, Wpx, Hpx);
      gl.clearColor(0.05 * light[0], 0.07 * light[1], 0.06 * light[2], 1); gl.clear(gl.COLOR_BUFFER_BIT);

      // ---- suelo ----
      gl.disable(gl.BLEND);
      gl.useProgram(progGround.p);
      gl.bindBuffer(gl.ARRAY_BUFFER, unit); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
      gl.uniform1i(progGround.u.uG, 0); gl.uniform1i(progGround.u.uAux, 2);
      setLight(progGround);
      gl.uniform1f(progGround.u.uTime, tm);
      var near = zoom > 60 ? 1 : zoom / 60;
      gl.uniform4f(progGround.u.uFx, fx.detalle === false ? 0 : 1, fx.agua === false ? 0 : 1, near, 0);
      gl.uniform3f(progGround.u.uSky, L.sky[0] * (1 - darkW), L.sky[1] * (1 - darkW), L.sky[2] * (1 - darkW * 0.5));
      gl.uniform2f(progGround.u.uSunXY, L.sx, L.sy);
      for (var li = 0; li < list.length; li++) {
        var ch = list[li];
        var useHi = hiReady(ch);
        if (!useHi && !ch.lodReady) continue;
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, ch.aux); gl.activeTexture(gl.TEXTURE0);
        var ox = ch.cx * CS, oy = ch.cy * CS;
        gl.uniform4f(progGround.u.uView, ox - cam.x, oy - cam.y, sx, sy);
        gl.uniform2f(progGround.u.uDetOff, mod(ox, 64), mod(oy, 64));
        gl.uniform2f(progGround.u.uCloudOff, mod(ox, 512), mod(oy, 512));
        if (useHi) {
          var w = CS / SUB;
          for (var k = 0; k < SUB * SUB; k++) {
            gl.bindTexture(gl.TEXTURE_2D, ch.hi[k]);
            gl.uniform4f(progGround.u.uRect, (k % SUB) * w, Math.floor(k / SUB) * w, w, w);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
          nHi++;
        } else {
          gl.bindTexture(gl.TEXTURE_2D, ch.lod);
          gl.uniform4f(progGround.u.uRect, 0, 0, CS, CS);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          nLod++;
        }
      }
      stat.vis = list.length; stat.visHi = nHi; stat.visLod = nLod; stat.want = (x1 - x0 + 1) * (y1 - y0 + 1);

      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tAtlas);

      // ---- pasto ----
      var grassA = (fx.pasto === false || !dbg.grass) ? 0 : smooth(26, 44, zoom);
      var grassN = 0;
      if (grassA > 0.01) {
        gl.useProgram(progGrass.p);
        gl.uniform1i(progGrass.u.uTex, 0);
        setLight(progGrass); setSway(progGrass);
        gl.uniform1f(progGrass.u.uAlpha, grassA);
        gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
        for (var gi = 0; gi < list.length; gi++) {
          var ch = list[gi];
          if (!ch.gcount) continue;
          gl.bindBuffer(gl.ARRAY_BUFFER, ch.gvbo);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 32, 0);
          gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 32, 8);
          gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 16);
          gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 32, 20);
          gl.uniform4f(progGrass.u.uView, ch.cx * CS - cam.x, ch.cy * CS - cam.y, sx, sy);
          gl.uniform2f(progGrass.u.uCloudOff, mod(ch.cx * CS, 512), mod(ch.cy * CS, 512));
          gl.drawElements(gl.TRIANGLES, ch.gcount * 6, gl.UNSIGNED_SHORT, 0);
          grassN += ch.gcount;
        }
        gl.disableVertexAttribArray(3);
      }

      // ---- base del jugador, parte baja: zona de construcción, planos y marcas en el suelo ----
      var ovl = env.ovl;
      function drawOvl(b, zone) {
        if (!b || !b.n) return;
        gl.useProgram(progOvl.p);
        gl.uniform1i(progOvl.u.uTex, 0);
        gl.uniform3f(progOvl.u.uLight, Math.max(light[0], 0.4), Math.max(light[1], 0.4), Math.max(light[2], 0.48)); // de noche los pisos se oscurecen un poco más, así la luz del dron se nota
        gl.uniform1f(progOvl.u.uTime, tm);
        if (progOvl.u.uDroneW !== undefined) gl.uniform3f(progOvl.u.uDroneW, droneRel[0] + cam.x, droneRel[1] + cam.y, droneLight);
        gl.uniform4f(progOvl.u.uView, -cam.x, -cam.y, sx, sy);
        if (progOvl.u.uZone !== undefined) {
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, zone && tZone ? tZone : tDet); gl.uniform1i(progOvl.u.uZone, 1); gl.activeTexture(gl.TEXTURE0);
          gl.uniform4f(progOvl.u.uZoneR, zoneR[0], zoneR[1], zoneR[2], zoneR[3]);
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, ovlBuf);
        gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.n * 36), gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 36, 0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 36, 8);
        gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 16);
        gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 36, 32);
        gl.drawElements(gl.TRIANGLES, Math.min(b.n, MAXQ) * 6, gl.UNSIGNED_SHORT, 0);
        gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
      }
      if (ovl) drawOvl(ovl.low, true);

      // ---- sombras y objetos ----
      gl.useProgram(progSprite.p);
      gl.uniform1i(progSprite.u.uTex, 0);
      setLight(progSprite); setSway(progSprite);
      gl.uniform3f(progSprite.u.uTint, 1, 1, 1);
      gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
      function spritePass(shadow) {
        gl.uniform3f(progSprite.u.uShadow, L.shx, L.shy, shadow ? 1 : 0);
        gl.uniform2f(progSprite.u.uShadowA, shadow ? 1 : 0, L.shA * (1 - darkW * 1.5));
        var drawn = 0;
        for (var si = 0; si < list.length; si++) {
          var ch = list[si];
          if (!ch.count) continue;
          gl.bindBuffer(gl.ARRAY_BUFFER, ch.vbo);
          gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
          gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 8);
          gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 16);
          gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 24, 20);
          gl.uniform4f(progSprite.u.uView, ch.cx * CS - cam.x, ch.cy * CS - cam.y, sx, sy);
          gl.uniform2f(progSprite.u.uCloudOff, mod(ch.cx * CS, 512), mod(ch.cy * CS, 512));
          gl.drawElements(gl.TRIANGLES, ch.count * 6, gl.UNSIGNED_SHORT, 0);
          drawn += ch.count;
        }
        return drawn;
      }
      if (dbg.sprites && cloudsOn && !LOW && L.shA > 0.01) spritePass(true);
      var drawnObj = dbg.sprites ? spritePass(false) : 0;
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);
      // ---- base del jugador, parte alta: núcleo, máquinas, árboles cayendo, gancho, rayos ----
      if (ovl) drawOvl(ovl.high, false);
      gl.useProgram(progSprite.p);
      gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);

      // ---- drones: el tuyo y los de los demás jugadores (cada uno con el color de su facción) ----
      var others = env.others, q = 0;
      function addDrone(d, key) {
        var dx = d.x - cam.x, dy = d.y - cam.y, alt = d.alt || 1, sz = d.size || 1.6;
        putQuad(droneData, q++, dx + (0.4 + L.shx * 1.6) * alt, dy + (0.5 + L.shy * 1.6) * alt, sz * 0.95, 0, AMAP.sombra);
        putQuad(droneData, q++, dx, dy, sz, d.ang || 0, AMAP[key] || AMAP.drone);
        var arm = sz * 34 / 128, rs = sz * 0.34, c = Math.cos(d.ang || 0), s = Math.sin(d.ang || 0);
        for (var i = 0; i < 4; i++) {
          var px = (i % 2 ? 1 : -1) * arm, py = (i < 2 ? -1 : 1) * arm;
          putQuad(droneData, q++, dx + px * c - py * s, dy + px * s + py * c, rs, (d.rot || 0) * (i % 2 ? -1 : 1) + i, AMAP.rotor);
        }
      }
      if (others) for (var oi = 0; oi < others.length && q < (MAXD - 1) * 6; oi++) {
        var od = others[oi];
        if (Math.abs(od.x - cam.x) > hw + 4 || Math.abs(od.y - cam.y) > hh + 4) continue;
        addDrone(od, 'drone_' + od.fi);
      }
      var qOwn = q; if (drone) addDrone(drone, drone.key || 'drone'); // el tuyo va al final: al acercar la cámara al máximo se ve casi transparente
      if (q) {
        gl.bindBuffer(gl.ARRAY_BUFFER, droneBuf);
        gl.bufferData(gl.ARRAY_BUFFER, droneData.subarray(0, q * 24), gl.DYNAMIC_DRAW);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 8);
        gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 16);
        gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 24, 20);
        gl.uniform3f(progSprite.u.uShadow, 0, 0, 0);
        gl.uniform2f(progSprite.u.uShadowA, 0, 0);
        gl.uniform4f(progSprite.u.uView, 0, 0, sx, sy);
        gl.uniform3f(progSprite.u.uLight, Math.max(light[0], 0.75), Math.max(light[1], 0.75), Math.max(light[2], 0.75));
        gl.uniform3f(progSprite.u.uDroneL, 0, 0, 0);
        gl.uniform4f(progSprite.u.uEnv, 0, 0, tm, 0);
        var dA = drone && drone.alpha !== undefined ? drone.alpha : 1;
        if (dA >= 0.999 || qOwn >= q) gl.drawElements(gl.TRIANGLES, q * 6, gl.UNSIGNED_SHORT, 0);
        else { if (qOwn) gl.drawElements(gl.TRIANGLES, qOwn * 6, gl.UNSIGNED_SHORT, 0); gl.uniform2f(progSprite.u.uShadowA, -1, dA); gl.drawElements(gl.TRIANGLES, (q - qOwn) * 6, gl.UNSIGNED_SHORT, qOwn * 12); gl.uniform2f(progSprite.u.uShadowA, 0, 0); }
      }
      gl.disableVertexAttribArray(1); gl.disableVertexAttribArray(2); gl.disableVertexAttribArray(3);

      // ---- clima ----
      if (fx.clima !== false && dbg.weather) {
        // Caja de partículas fija en el mundo (potencia de 2). Solo cambia de tamaño en saltos, con un fundido,
        // así al acercar o alejar la cámara las partículas no se reordenan en cada cuadro.
        var want = dWant; want[0] = pow2(Wpx / zoom + 6); want[1] = pow2(Hpx / zoom + 6);
        if (!wBox) wBox = want.slice();
        if (want[0] !== wBox[0] || want[1] !== wBox[1]) wBoxT = want.slice();
        if (wBoxT) { wFade -= dt * 6; if (wFade <= 0) { wFade = 0; wBox = wBoxT; wBoxT = null; } }
        else wFade = Math.min(1, wFade + dt * 4);
        var box = wBox;
        gl.useProgram(progWeather.p);
        gl.bindBuffer(gl.ARRAY_BUFFER, wBuf);
        gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, wIbo);
        gl.uniform2f(progWeather.u.uCam, mod(cam.x, 1024), mod(cam.y, 1024));
        gl.uniform2f(progWeather.u.uBox, box[0], box[1]);
        gl.uniform2f(progWeather.u.uScale, sx, sy);
        gl.uniform1f(progWeather.u.uTime, tm);
        var density = (Math.min(1, (box[0] * box[1] * 0.36) / 2600) * 0.6 + 0.4) * 1600 / (NP * 0.36);
        var minSize = 1.6 / zoom;
        for (var wk = 0; wk < WKEYS.length; wk++) {
          var wv = wts[WKEYS[wk]], wd = WEATHER[WKEYS[wk]]; if (!wv || !wd) continue;
          for (var lyi = 0; lyi < wd.layers.length; lyi++) {
            var ly = wd.layers[lyi];
            if (ly.add) gl.blendFunc(gl.ONE, gl.ONE); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            var gx = ly.vel[0] + wind[0] * 2 * (ly.vel[0] > 3 ? 0.4 : 1), gy = ly.vel[1] + wind[1];
            gl.uniform2f(progWeather.u.uVel, gx, gy);
            if (!ly.off) ly.off = [0, 0];
            ly.off[0] = (ly.off[0] + gx * dt) % 8192; ly.off[1] = (ly.off[1] + gy * dt) % 8192;
            gl.uniform2f(progWeather.u.uOff, ly.off[0], ly.off[1]);
            gl.uniform1f(progWeather.u.uSize, Math.max(ly.size, minSize));
            gl.uniform1f(progWeather.u.uStreak, ly.streak);
            gl.uniform1f(progWeather.u.uCount, Math.min(1, ly.n * wv * density));
            gl.uniform1f(progWeather.u.uWiggle, ly.wig || 0);
            gl.uniform1f(progWeather.u.uTwinkle, ly.tw || 0);
            gl.uniform1f(progWeather.u.uRise, ly.rise || 0);
            var nl = ly.add ? 1 : Math.max(light[0], 0.35);
            gl.uniform4f(progWeather.u.uCol, ly.col[0] * nl, ly.col[1] * nl, ly.col[2] * nl, ly.col[3] * Math.min(1, wv * 1.4) * wFade);
            var cnt = Math.min(NP, Math.ceil(Math.min(1, ly.n * wv * density) * NP) + 1);
            gl.drawElements(gl.TRIANGLES, cnt * 6, gl.UNSIGNED_SHORT, 0);
          }
        }
        // rayitas de aire: siempre, en la dirección del viento de todo el mapa; más y más claras con más viento
        if (fx.viento !== false) {
          var ws = Math.max(0, Math.min(1, (wkNow - 0.6) / 0.4)), wsp = 6 + 6 * ws, aly = AIR;
          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
          var agx = Math.cos(wang) * wsp, agy = Math.sin(wang) * wsp;
          gl.uniform2f(progWeather.u.uVel, agx, agy);
          aly.off[0] = (aly.off[0] + agx * dt) % 8192; aly.off[1] = (aly.off[1] + agy * dt) % 8192;
          gl.uniform2f(progWeather.u.uOff, aly.off[0], aly.off[1]);
          gl.uniform1f(progWeather.u.uSize, Math.max(0.06, minSize));
          gl.uniform1f(progWeather.u.uStreak, 0.3);
          var an = Math.min(1, (0.035 + 0.045 * ws) * density);
          gl.uniform1f(progWeather.u.uCount, an);
          gl.uniform1f(progWeather.u.uWiggle, 0); gl.uniform1f(progWeather.u.uTwinkle, 0); gl.uniform1f(progWeather.u.uRise, 1.6);
          var anl = Math.max(light[0], 0.4), aa = (0.17 + 0.15 * ws) * wFade;
          gl.uniform4f(progWeather.u.uCol, anl, anl, anl, aa);
          gl.drawElements(gl.TRIANGLES, Math.min(NP, Math.ceil(an * NP) + 1) * 6, gl.UNSIGNED_SHORT, 0);
        }
        gl.disableVertexAttribArray(1);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (fogC[3] > 0.005) {
          gl.useProgram(progFog.p);
          gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
          gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tDet); gl.uniform1i(progFog.u.uDet, 1); gl.activeTexture(gl.TEXTURE0);
          gl.uniform2f(progFog.u.uCamMod, mod(cam.x, 96 * 8), mod(cam.y, 96 * 8));
          gl.uniform2f(progFog.u.uHalf, hw, hh);
          var fa = fogC[3];
          gl.uniform4f(progFog.u.uFogCol, fogC[0] / fa * Math.max(light[0], 0.3), fogC[1] / fa * Math.max(light[1], 0.3), fogC[2] / fa * Math.max(light[2], 0.3), Math.min(fa, 0.4));
          fogOff[0] = (fogOff[0] + dt * 0.008 * windK * Math.cos(wang)) % 1; fogOff[1] = (fogOff[1] + dt * 0.004 * windK * Math.sin(wang)) % 1;
          gl.uniform2f(progFog.u.uFogMove, fogOff[0], fogOff[1]);
          gl.uniform1f(progFog.u.uVig, fa * 0.5);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
      }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.disable(gl.BLEND);
      dRet.chunks = list.length; dRet.hi = nHi; dRet.lod = nLod; dRet.objects = drawnObj; dRet.grass = grassN;
      return dRet;
    }

    function dispose() {
      killWorker();
      chunks.forEach(function (c) { freeChunk(c); });
      chunks.clear();
      hiPool.concat(lodPool).forEach(function (t) { gl.deleteTexture(t); }); hiPool.length = 0; lodPool.length = 0;
      [tD1, tD2, tD3, tD4, tDet, tAtlas].forEach(function (t) { gl.deleteTexture(t); });
      [quad, unit, ibo, droneBuf, wBuf, wIbo].forEach(function (b) { gl.deleteBuffer(b); });
      gl.deleteFramebuffer(fbo);
      [progBakeT, progBakeC].forEach(function (p) { if (p) gl.deleteProgram(p.p); });
      [progGround, progSprite, progGrass, progWeather, progFog, progOvl].forEach(function (p) { gl.deleteProgram(p.p); });
      gl.deleteBuffer(ovlBuf); if (tZone) gl.deleteTexture(tZone);
      if (tNz) gl.deleteTexture(tNz);
      if (stripTex) gl.deleteTexture(stripTex);
    }

    // mide cuánto tarda la GPU en pintar una pieza HD del suelo (ms por pieza), para la prueba de rendimiento
    var workBuf = [{}, {}, {}], workI = 0, statBuf = {};
    function bakeBench(n, which) {
      var keep = progBake; if (which) progBake = which;
      try { return bakeBench0(n); } finally { progBake = keep; }
    }
    // la primera vez (bajo la pantalla de carga) mide las dos versiones y se queda con la más rápida
    function pickNoise() {
      if (nzInfo.picked) return nzInfo;
      var t = bakeBench(3, progBakeT), c = bakeBench(3, progBakeC);
      if (t < 0 || c < 0) return null;
      nzInfo.tex = t; nzInfo.calc = c; nzInfo.picked = true;
      nzInfo.mode = t <= c * 1.05 ? 'tex' : 'calc';
      progBake = nzInfo.mode === 'tex' ? progBakeT : progBakeC;
      return nzInfo;
    }
    function bakeBench0(n) {
      var ch = null; chunks.forEach(function (c) { if (!ch && c.data) ch = c; });
      if (!ch) return -1;
      var t = texFor(TILE), px = new Uint8Array(4), w = CS / SUB;
      bakeInto(ch, t, TILE, 0, 0, w, false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      var t0 = now();
      for (var i = 0; i < n; i++) bakeInto(ch, t, TILE, (i % SUB) * w, 0, w, false);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, null, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      var ms = (now() - t0) / n;
      gl.deleteTexture(t);
      return ms;
    }

    return {
      bakeBench: bakeBench, pickNoise: pickNoise, noiseInfo: function () { return nzInfo; },
      // miniatura de un chunk cualquiera (para el mapa de la facción y lo explorado guardado): misma imagen que el minimapa
      makeThumb: function (cx, cy) { var k = cx + ',' + cy; if (thumbs.has(k)) return thumbs.get(k); var tf = world.thumbFields(cx, cy), px = thumbFrom(tf.biome, tf.water, tf.height, 1, 16); putThumb(k, px); return px; },
      world: world, update: update, draw: draw, dispose: dispose, thumbs: thumbs, tile: TILE, sub: SUB, dbg: dbg,
      usesWorker: function () { return !!worker; }, findBiome: findBiome,
      work: function () { var w = workBuf[workI = (workI + 1) % 3]; w.apply = work.apply; w.lod = work.lod; w.hi = work.hi; w.build = work.build; w.alloc = work.alloc; w.thumb = work.thumb; w.ms = work.ms; w.js = 0; work.thumb = 0; return w; },
      prewarm: prewarm, setLoading: function (v) { loading = !!v; },
      hasData: function (tx, ty) { var ch = chunks.get(Math.floor(tx / CS) + ',' + Math.floor(ty / CS)); return !!(ch && ch.data); }, removeObj: removeObj, objectsNear: objectsNear, amap: function () { return AMAP; },
      lastDark: function () { return lastDarkW; }, lastWet: function () { return lastWetW; },
      setZone: function (mask, x0, y0, n) {
        if (!tZone) { tZone = gl.createTexture(); }
        gl.bindTexture(gl.TEXTURE_2D, tZone);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.ALPHA, n, n, 0, gl.ALPHA, gl.UNSIGNED_BYTE, mask);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        zoneR[0] = x0; zoneR[1] = y0; zoneR[2] = n; zoneR[3] = 1 / n; zoneOn = true;
      },
      stats: function () { var o = statBuf; o.chunks = chunks.size; o.hi = hiOwners; o.hiTex = hiCount; o.lod = lodCount; o.vis = stat.vis; o.want = stat.want; o.visHi = stat.visHi; o.visLod = stat.visLod; o.err = errors; o.lastError = lastError; return o; },
      stats0: function () { return { chunks: chunks.size, hi: hiOwners, hiTex: hiCount, lod: lodCount, vis: stat.vis, want: stat.want, visHi: stat.visHi, visLod: stat.visLod, err: errors, lastError: lastError }; }
    };
  }

  // Viento de todo el mapa: el mismo para todos los jugadores (va por la hora real), cambia de a poco.
  // toward = hacia dónde sopla (0 = este, +y = sur en pantalla). k = fuerza 0,6 a 1.
  root.ExorWind = {
    toward: function () { var T = Date.now() / 1000; return 0.5 * Math.sin(T / 421) + 0.2 * Math.sin(T / 97); },
    k: function () { var T = Date.now() / 1000; return 0.8 + 0.12 * Math.sin(T / 173) + 0.08 * Math.sin(T / 61 + 1.3); }
  };
  root.ExorRender = { create: create, CS: CS };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['world.js'] = '0.7.29.4'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
