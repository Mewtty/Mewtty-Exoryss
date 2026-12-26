// Industria de Exoryss: taladros sobre depósitos, cintas (como en Mindustry), hornos, refinería, horno de silicio,
// bomba de líquidos, energía (central hidroeléctrica sobre un río y nodos) y ascensores. Todo vive en st.ind y lo
// dibuja base.js con sus mismas capas. La simulación corre a 20 pasos por segundo y solo dibuja lo que se ve.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var ITEMC = { madera: [0.55, 0.36, 0.2], hojas: [0.42, 0.66, 0.31], paja: [0.85, 0.75, 0.42], agua: [0.24, 0.56, 0.84], tierra: [0.42, 0.29, 0.18],
    piedra: [0.5, 0.5, 0.52], oscura: [0.22, 0.22, 0.25], hierro: [0.63, 0.32, 0.18], litio: [0.79, 0.84, 1], piezas: [0.62, 0.65, 0.7], mortero: [0.76, 0.7, 0.6],
    carbon: [0.12, 0.12, 0.13], carbonN: [0.2, 0.15, 0.12], aluminio: [0.82, 0.85, 0.9], polvora: [0.25, 0.25, 0.27], a99: [0.36, 0.4, 0.26], a99L: [0.6, 0.66, 0.72], a99P: [0.3, 0.3, 0.34], arena: [0.86, 0.76, 0.5], metal: [0.78, 0.8, 0.84], silicio: [0.36, 0.38, 0.5], fertilizante: [0.55, 0.7, 0.3], s_roble: [0.54, 0.35, 0.16], s_pino: [0.42, 0.29, 0.16], s_acacia: [0.63, 0.45, 0.23], s_palmera: [0.48, 0.32, 0.19], s_ceiba: [0.69, 0.54, 0.35], s_arbolPantano: [0.35, 0.42, 0.23], s_arbusto: [0.42, 0.54, 0.23], cobre: [0.78, 0.45, 0.25], azufre: [0.9, 0.82, 0.25], cobalto: [0.25, 0.35, 0.75], plata: [0.82, 0.84, 0.88], oro: [0.95, 0.75, 0.25], bauxita: [0.7, 0.38, 0.28], wolframio: [0.4, 0.42, 0.45], estano: [0.68, 0.7, 0.72], niquel: [0.6, 0.62, 0.55], titanio: [0.79, 0.84, 0.92], wolfR: [0.42, 0.44, 0.48], menaTi: [0.49, 0.52, 0.58], cromo: [0.75, 0.78, 0.82], uranio: [0.45, 0.8, 0.3], platino: [0.86, 0.86, 0.82], molibdeno: [0.5, 0.52, 0.6], iridio: [0.7, 0.72, 0.8], osmio: [0.45, 0.55, 0.7], pizarra: [0.25, 0.27, 0.32], granito: [0.7, 0.62, 0.6], basalto: [0.2, 0.2, 0.22], obsidiana: [0.1, 0.08, 0.14] , vidrio: [0.72, 0.9, 0.95], cable: [0.78, 0.45, 0.22], circuito: [0.2, 0.55, 0.32], procesador: [0.3, 0.32, 0.36], caucho: [0.16, 0.15, 0.14] };
  // tipos: s tamaño, cost precio, dir con dirección, filt con filtro, pw energía que gasta, rec receta
  var T = {
    cinta: { n: 'Cinta', s: 1, cost: { hierro: 1 }, dir: true, d: 'Mueve recursos en una dirección.' },
    router: { n: 'Distribuidor', s: 1, cost: { hierro: 3 }, d: 'Reparte lo que recibe entre sus otras salidas.' },
    cruce: { n: 'Cruce', s: 1, cost: { hierro: 3 }, d: 'Dos cintas se cruzan sin mezclar lo que llevan.' },
    puenteC: { n: 'Cinta elevada', s: 1, cost: { hierro: 3, cobre: 1 }, dir: true, d: 'Pon una de entrada y otra de salida mirando para el mismo lado, con hasta 4 casillas entre medio: los recursos pasan por arriba de muros, cintas, tubos y otras cosas.' },
    clasif: { n: 'Clasificador', s: 1, cost: { hierro: 4 }, filt: true, dir: true, d: 'Gíralo como una cinta: el recurso elegido sale por el frente (la flecha); los demás salen por los costados. Recibe por atrás y por los costados.' },
    clasifI: { n: 'Clasificador inverso', s: 1, cost: { hierro: 4 }, filt: true, dir: true, d: 'Gíralo como una cinta: el recurso elegido sale por los costados; los demás salen por el frente (la flecha).' },
    descarga: { n: 'Descargador', s: 1, cost: { hierro: 6, cobre: 3 }, filt: true, d: 'Pegado al núcleo o a un alijo: saca el recurso elegido hacia las cintas de al lado.' },
    ascensor: { n: 'Ascensor', s: 1, cost: { hierro: 4, mortero: 2 }, dir: true, d: 'Como una cinta pero hacia arriba o abajo: sube o baja recursos de una capa a otra sin ocupar más lugar.' },
    taladro: { n: 'Taladro', s: 2, cost: { hierro: 12, piezas: 4 }, d: 'Sobre un depósito al fondo de una cantera (hierro o carbón) o sobre arena. Saca más rápido cuantas más casillas de depósito tenga debajo.' },
    horno: { n: 'Horno', s: 2, cost: { piedra: 20, mortero: 10, hierro: 6 }, pw: 1, rec: { i: { hierro: 2 }, o: 'metal', t: 2.5 }, recs: [{ i: { hierro: 2 }, o: 'metal', t: 2.5 }, { i: { arena: 2 }, o: 'vidrio', t: 2.5 }], d: '2 hierro → 1 metal, o 2 arena → 1 vidrio. Usa energía.' },
    refineria: { n: 'Refinería', s: 2, cost: { hierro: 40, cobre: 20, metal: 10 }, pw: 1.5, rec: { i: { metal: 2 }, o: 'piezas', t: 3, n: 6 }, d: '2 metal → 6 piezas mecánicas. Usa energía.' },
    hornoSi: { n: 'Horno de silicio', s: 2, cost: { hierro: 20, piezas: 8, mortero: 10 }, pw: 2, rec: { i: { carbon: 1, arena: 2 }, o: 'silicio', t: 3 }, d: '1 carbón + 2 arena → 1 silicio. Usa energía.' },
    bomba: { n: 'Bomba de líquidos', s: 2, cost: { hierro: 16, piezas: 6 }, pw: 1, d: 'Sobre un lugar donde la sonda encontró litio: lo bombea a la superficie. Usa energía.' },
    abono: { n: 'Abonador', water: true, rot: true, s: 2, cost: { cobre: 12, mortero: 8, piedra: 10 }, pw: 1, rec: { i: { azufre: 2, agua: 1 }, o: 'fertilizante', t: 4 }, d: '2 azufre + 1 agua → 1 fertilizante. Las granjas crecen un 50% más rápido con él. Usa energía. El agua puede llegar por cinta o por un tubo con agua conectado a cualquier lado.' },
    ensambla: { n: 'Ensambladora', s: 2, cost: { hierro: 20, cobre: 10, piezas: 8 }, pw: 1.5, chain: true, rec: { i: { cobre: 1, caucho: 1 }, o: 'cable', n: 2, t: 2 },
      recs: [{ i: { circuito: 2, oro: 1 }, o: 'procesador', t: 6 }, { i: { silicio: 1, cable: 2, estano: 1 }, o: 'circuito', t: 4 }, { i: { cobre: 1, caucho: 1 }, o: 'cable', n: 2, t: 2 }],
      d: 'Cable: 1 cobre + 1 caucho → 2. Componentes eléctricos: 1 silicio + 2 cables + 1 estaño. Procesador: 2 componentes eléctricos + 1 oro. Elige qué fabrica: lo que necesita en el camino (cables, componentes eléctricos) lo hace adentro. Usa energía.' },
    nodo: { n: 'Nodo de energía', s: 1, cost: { cobre: 3 }, d: 'Lleva la energía hasta ' + 7 + ' casillas: se conecta solo con lo que tenga cerca.' },
    faro: { n: 'Faro de zona', s: 2, cost: { cobre: 15, mortero: 20 }, d: 'Agranda tu zona de construcción: ' + 28 + ' casillas alrededor del faro. Se pone hasta 20 casillas afuera del borde de tu zona (así la vas agrandando en cadena). Se mejora dos veces.' },
    grua: { n: 'Grúa media', s: 0, pw: 1.5, d: '' },
    arenero: { n: 'Recolector de arena', s: 2, cost: { hierro: 12, cobre: 6, mortero: 10 }, pw: 1, d: 'Va sobre arena (alcanza con que una parte quede sobre arena; el resto puede ser tierra). Saca arena sin fin: más rápido cuantas más de sus 4 casillas tengan arena. Usa energía. Si le conectas un tubo con agua por cualquier lado, va más rápido.' },
    eolica: { n: 'Generador eólico', s: 2, cost: { mortero: 20, cobre: 15 }, d: 'Da energía con el viento, sin gastar nada. El viento cambia: a veces da un poco menos. Se mejora a hierro y después a titanio: más grande y más energía.' },
    empacadora: { n: 'Empacadora', s: 1, cost: { madera: 8, piedra: 6 }, rec: { i: { hojas: 3 }, o: 'paja', t: 1.5 }, d: '3 hojas → 1 paja. Barata y sin energía: las hojas le llegan por cinta y la paja sale a la cinta de al lado.' },
    mezcladora: { n: 'Mezcladora de cemento', water: true, s: 2, cost: { piedra: 16, madera: 10, hierro: 4 }, rec: { i: { piedra: 2, paja: 1, agua: 1 }, o: 'mortero', n: 2, t: 3 }, recs: [{ i: { piedra: 2, paja: 1, agua: 1 }, o: 'mortero', n: 2, t: 3 }, { i: { arena: 2, paja: 1, agua: 1 }, o: 'mortero', n: 2, t: 3 }, { i: { granito: 2, paja: 1, agua: 1 }, o: 'mortero', n: 2, t: 3 }, { i: { basalto: 2, paja: 1, agua: 1 }, o: 'mortero', n: 2, t: 3 }, { i: { pizarra: 2, paja: 1, agua: 1 }, o: 'mortero', n: 2, t: 3 }, { i: { oscura: 2, paja: 1, agua: 1 }, o: 'mortero', n: 2, t: 3 }], d: '2 de piedra (cualquiera) o arena + 1 paja + 1 agua → 2 cemento, la misma receta del núcleo. Barata y sin energía. El agua llega por tubo (por cualquier lado) o por cinta.' },
    refC: { n: 'Refinería de carbón', s: 2, cost: { cobre: 12, piedra: 20, mortero: 8 }, pw: 0.5, rec: { i: { madera: 3 }, o: 'carbonN', t: 4 }, d: 'Quema madera despacio y la vuelve carbón natural: sirve igual que el carbón para todo. Usa un poco de energía. Se mejora a hierro y después a planchas de metal: va más rápido y gasta menos madera.' },
    alijo: { n: 'Alijo', s: 2, cost: { hierro: 20, mortero: 15, madera: 10 }, store: true, d: 'Guarda hasta 200 cosas de cualquier tipo, mezcladas. Le entran por cintas. Saca lo que tiene al azar a las cintas de al lado; con un descargador pegado, sale solo lo que elijas en el descargador.' },
    alijoD: { n: 'Alijo con dron', s: 2, cost: { hierro: 30, cobre: 15, piezas: 6, mortero: 15 }, store: true, dron: true, d: 'El mismo alijo, con un dron de carga grande (sin armas). En el modo COMANDO le eliges otro alijo: el dron le LLEVA cosas o le TRAE cosas, hasta 20 por viaje y hasta 60 casillas de distancia. Ocupa mucho menos lugar que una fila de cintas.' },
    refAl: { n: 'Refinería de aluminio', s: 2, cost: { hierro: 25, cobre: 15, mortero: 15 }, pw: 2, rec: { i: { bauxita: 3 }, o: 'aluminio', t: 5 }, d: 'Separa el aluminio de la bauxita con mucha corriente: sale en lingotes livianos. Usa bastante energía. Se mejora a hierro y después a planchas de metal: va más rápido y gasta menos bauxita.' },
    ensMun: { n: 'Ensambladora de munición', s: 3, cost: { hierro: 40, cobre: 20, piezas: 10, mortero: 25 }, pw: 2, chain: true, def: 'a99', chainMap: { a99: ['a99', 'polvora'], a99L: ['a99L', 'polvora'], a99P: ['a99P', 'polvora'], polvora: ['polvora'] },
      rec: { i: { hierro: 2, cobre: 1, polvora: 2 }, o: 'a99', t: 6 }, recs: [{ i: { hierro: 2, cobre: 1, polvora: 2 }, o: 'a99', t: 6 }, { i: { aluminio: 2, cobre: 1, polvora: 2 }, o: 'a99L', t: 6 }, { i: { wolfR: 1, hierro: 2, polvora: 3 }, o: 'a99P', t: 8 }, { i: { azufre: 1, carbon: 1 }, o: 'polvora', n: 2, t: 3 }],
      d: 'Hace la Munición tipo A-99 TITÁN (antimaterial de 20 mm con punta de cobre) en cajas de 5 proyectiles. Casquillo de hierro: la normal. Casquillo de aluminio: la ligera, igual de potente pero el dron lleva el doble por viaje. Punta de wolframio refinado: la perforante, mucho más densa y pesada: hace mucho más daño pero cae antes (alcanza menos) y el dron lleva la mitad por viaje. La pólvora (1 azufre + 1 carbón → 2) la hace adentro. Usa energía.' },
    torreta: { n: 'Torreta A-99', s: 2, cost: { hierro: 45, metal: 20, piezas: 12, mortero: 20 }, ammo: true, d: 'Torreta de 20 mm para tierra y mar: gira lento y dispara lento, pero cada bala pega fuerte. Recibe cajas de Munición A-99 por cinta o desde un alijo pegado (hasta 10 cajas). Doble toque sobre ella en el modo VISTA o COMANDO para manejarla a mano. Se fabrica en la fábrica de armamento y la lleva tu dron (ENGANCHAR en el modo VISTA).' },
    fabArm: { n: 'Fábrica de armamento', s: 8, pw: 2, cost: { metal: 100, hierro: 60, mortero: 80, circuito: 10, procesador: 2 }, d: 'Imprime torretas con energía: en una cama la base y en la otra, al lado, la parte que gira; después su grúa levanta la parte que gira y la monta sobre la base. Cuando una queda lista, tu dron la engancha (botón ENGANCHAR en el modo VISTA) y la suelta donde la quieras dentro de tu zona.' },
    bateria: { n: 'Batería de cobalto', s: 2, cost: { cobalto: 20, cobre: 15, metal: 10, circuito: 2 }, bat: true, d: 'Guarda la energía que sobra en su red (hasta 600) y la devuelve cuando falta: de noche o sin viento, o cuando muchas máquinas trabajan a la vez. Carga y entrega hasta 4 por segundo. Ponla cerca de un nodo.' },
    refW: { n: 'Refinería de wolframio', s: 2, cost: { metal: 40, hierro: 30, mortero: 30, circuito: 4 }, pw: 3, rec: { i: { wolframio: 2, carbon: 1 }, o: 'wolfR', t: 4 }, d: 'Funde la mena de wolframio con carbón en un crisol muy caliente y saca barras de wolframio refinado: muy denso y duro, el que usa la munición perforante. Usa energía.' },
    refTi: { n: 'Refinería de titanio', s: 2, cost: { metal: 45, hierro: 25, mortero: 30, circuito: 4 }, pw: 2, rec: { i: { menaTi: 2, carbon: 1 }, o: 'titanio', t: 4 }, d: 'Calienta la mena de titanio con carbón y separa el metal: sale titanio refinado, el que piden las construcciones. Usa energía.' },
    estDron: { n: 'Estación de drones', s: 4, pw: 1, cost: { metal: 40, hierro: 30, mortero: 40, circuito: 4, procesador: 2 }, d: 'Fabrica hasta 4 drones ayudantes chicos (sin armas) y los recarga con energía. Se une sola al núcleo más cercano (el central o uno portátil) y sus drones trabajan solo en la zona de construcción de ese núcleo: cortan árboles, recogen piedras sueltas o llevan al núcleo lo que junta tu dron, 30 por viaje.' },
    hidro: { n: 'Central hidroeléctrica', line: true, costTile: { hierro: 2, mortero: 2, piedra: 2 }, d: 'De una orilla a la otra de un río. Primero pones el plano; el dron la va armando con lo que tengas. Cada casilla de agua da energía.' }
  };
  // taladro y bomba salieron del juego (sacaban sin fin); el ascensor también salió (V0.7.17), pero su código queda guardado por si vuelve.
  // Siguen en ORDER para leer partidas viejas: al cargar se quitan y se devuelve lo que costaron.
  var GONE = { taladro: 1, bomba: 1, ascensor: 1 };
  var ORDER = ['cinta', 'router', 'cruce', 'puenteC', 'clasif', 'clasifI', 'descarga', 'ascensor', 'taladro', 'horno', 'refineria', 'hornoSi', 'bomba', 'nodo', 'hidro', 'faro', 'abono', 'ensambla', 'arenero', 'eolica', 'empacadora', 'mezcladora', 'refTi', 'estDron', 'refC', 'alijo', 'alijoD', 'refAl', 'ensMun', 'torreta', 'fabArm', 'refW', 'bateria'];
  var LOGI = { cinta: 1, router: 1, cruce: 1, puenteC: 1, clasif: 1, clasifI: 1, descarga: 1, ascensor: 1 };
  // dibuja una cosa de las cintas con su propia forma (o un cuadradito de su color si falta el dibujo)
  function itemQ(lo, AM, k, x, y, sz, rot, al) { var sp = AM['it_' + k], A = al === undefined ? 1 : al; if (sp) { quad(lo, x, y, sz, sz, rot || 0, sp, 1, 1, 1, A, 0); return; } var ic = ITEMC[k] || [1, 1, 1]; quad(lo, x, y, 0.24, 0.24, 0, null, ic[0], ic[1], ic[2], A, 7); }
  var quad = null;
  var FARO_UP = { 1: { hierro: 25, mortero: 45 }, 2: { metal: 25, mortero: 60 } };
  var NODE_R = 7, HIDRO_MAX = 16, BRIDGE_R = 5, BELT_SP = 2.4, GAP = 0.34;
  // generador eólico: nivel 1 cobre y cemento, 2 hierro, 3 titanio. Energía por nivel, tamaño del dibujo y largo de las aspas
  var EOL_UP = { 1: { hierro: 25, cobre: 10, mortero: 20 }, 2: { titanio: 20, mortero: 30 } }, EOL_PW = [0, 2, 4, 7], EOL_SZ = [0, 1, 1.12, 1.26], EOL_R = [0, 1.7, 2.3, 3.0];
  // refinería de carbón: nivel 1 cobre, 2 hierro, 3 planchas de metal. Segundos por carbón, madera que gasta, energía y lo que cuesta subir
  var CARB = { 1: { t: 4, i: 3, pw: 0.5 }, 2: { t: 2.5, i: 3, pw: 0.75, up: { hierro: 20, mortero: 10 } }, 3: { t: 1, i: 1, n: 2, pw: 3, up: { metal: 15, mortero: 15 } } }, CARB_MAT = ['', 'cobre', 'hierro', 'planchas de metal'];
  // refinería de aluminio: igual, con bauxita y más energía
  var ALU = { 1: { t: 5, i: 3, pw: 2 }, 2: { t: 3.5, i: 3, pw: 2.5, up: { hierro: 30, mortero: 15 } }, 3: { t: 3, i: 2, pw: 3, up: { metal: 20, mortero: 20 } } };
  // máquinas con 3 niveles de material: qué gastan, qué sacan, su dibujo por nivel y el color del brillo mientras trabajan
  var TIL = { 1: { t: 4, ii: { menaTi: 2, carbon: 1 }, pw: 2 }, 2: { t: 3, ii: { menaTi: 2, carbon: 1 }, pw: 3, up: { titanio: 20, metal: 20, piezas: 30 } }, 3: { t: 2, ii: { menaTi: 2, carbon: 1 }, n: 2, pw: 4, up: { titanio: 40, piezas: 60 } } };
  var PZL = { 1: { t: 3, ii: { metal: 2 }, n: 6, pw: 1.5 }, 2: { t: 2.5, ii: { metal: 2 }, n: 8, pw: 2, up: { metal: 30, piezas: 30 } }, 3: { t: 2, ii: { metal: 2 }, n: 12, pw: 3, up: { metal: 60, piezas: 60 } } };
  var SIL = { 1: { t: 3, ii: { carbon: 1, arena: 2 }, pw: 2 }, 2: { t: 2.5, ii: { carbon: 1, arena: 2 }, pw: 3, up: { silicio: 20, metal: 20, piezas: 30 } }, 3: { t: 2.5, ii: { carbon: 2, arena: 4 }, n: 3, pw: 5, up: { silicio: 40, titanio: 20, piezas: 60 } } };
  // horno mejorado (una vez) con placas de metal y vidrio: 1 hierro → 2 metal cada 0,5 s (4 por segundo); el vidrio también sale el doble de rápido
  var HORNO2 = { recs: [{ i: { hierro: 1 }, o: 'metal', n: 2, t: 0.5 }, { i: { arena: 2 }, o: 'vidrio', t: 1.25 }], pw: 3, up: { metal: 40, vidrio: 30, piezas: 10 } };
  var LVM = { hornoSi: { L: SIL, out: 'silicio', sp: 'iHornoSi', glow: [0.55, 0.6, 1], mats: ['', 'metal', 'planchas de metal', 'titanio'], msg: 'ahora saca más silicio' }, refTi: { L: TIL, out: 'titanio', sp: 'iRefTi', glow: [0.6, 0.85, 1], mats: ['', 'metal', 'planchas de metal', 'titanio'], msg: 'ahora saca más titanio y más rápido' }, refineria: { L: PZL, out: 'piezas', sp: 'iRefineria', glow: [1, 0.85, 0.45], mats: ['', 'metal', 'planchas de metal', 'planchas reforzadas'], msg: 'ahora saca más piezas y más rápido' }, refC: { L: CARB, inK: 'madera', out: 'carbonN', sp: 'iRefC', glow: [1, 0.5, 0.15], msg: 'ahora va más rápido' }, refAl: { L: ALU, inK: 'bauxita', out: 'aluminio', sp: 'iRefAl', glow: [0.7, 0.85, 1], msg: 'ahora va más rápido' } };
  Object.keys(LVM).forEach(function (t) { var M = LVM[t]; M.R = {}; [1, 2, 3].forEach(function (lv) { var r = { i: {}, o: M.out, t: M.L[lv].t, n: M.L[lv].n || 1 }; if (M.L[lv].ii) { for (var k in M.L[lv].ii) r.i[k] = M.L[lv].ii[k]; } else r.i[M.inK] = M.L[lv].i; M.R[lv] = r; }); });
  var TUR_SIDE = 0.3, TUR_MZ = 1.05, TUR_EJ = null; // TUR_EJ: de dónde salen los casquillos (a la derecha, adelante) en casillas // el cañón va corrido hacia la derecha de la cabeza; distancia del centro a la boca (con el diseño de Mewtty se cambian al dibujar)
  var FAB_T = 90;
  var TUP = { c: { n: 'Cañón de cromo', cost: { cromo: 20, metal: 15, piezas: 10 }, t: 30, d: 'se calienta mucho más lento' }, d: { n: 'Recarga rápida', cost: { piezas: 40, metal: 20, hierro: 15 }, t: 30, d: 'dispara el doble de rápido' }, a: { n: 'Giro rápido y cámara térmica', cost: { procesador: 4, circuito: 8, metal: 20 }, t: 40, d: 'gira más rápido y puede quedar en alerta, disparando sola a lo que detecte' } }, TUP_K = ['c', 'd', 'a']; // mejoras de la torreta (se ponen en la fábrica de armamento)
  var AMMO_K = { a99: { dmg: 100, n: 'normales' }, a99L: { dmg: 100, n: 'ligeras' }, a99P: { dmg: 260, n: 'perforantes' } }, BUL_RAY_P = 45; // daño por bala (para cuando haya enemigos) y alcance de la perforante de wolframio (casillas)
  var BUL_RAY = 70, BUL_V = 900, BUL_SPREAD = 0.012; // la bala no se ve: se busca dónde pega hasta 70 casillas (lo cargado); más lejos cae fuera de la vista // segundos que tarda la fábrica de armamento en imprimir una torreta (con toda la energía)
  var TUR_BOX = 10, TUR_SHOTS = 5, TUR_TURN = 0.9, TUR_CD = 1.7, BUL_SP = 24, BUL_R = 24; // torreta: cajas que guarda, balas por caja, giro (rad/s), segundos entre disparos, velocidad y alcance de la bala
  var ALIJO_CAP = 200, DR_CAP = 20, DR_SP = 5, DR_R = 60; // alijo: lo que guarda; su dron: lo que lleva por viaje, casillas por segundo y alcance
  var AREN_T = 2.0; // segundos por arena con las 4 casillas sobre arena, con toda la energía y sin agua
  // el viento: igual para todos (con el reloj), entre 0,6 y 1; y de dónde sopla (las góndolas miran hacia allá)
  function wind() { if (root.ExorWind) return root.ExorWind.k(); var T = Date.now() / 1000; return 0.8 + 0.12 * Math.sin(T / 173) + 0.08 * Math.sin(T / 61 + 1.3); }
  function windDir() { if (root.ExorWind) return Math.PI + root.ExorWind.toward(); var T = Date.now() / 1000; return Math.PI + 0.5 * Math.sin(T / 421) + 0.2 * Math.sin(T / 97); }
  // texto del viento para la tarjeta: flecha hacia donde sopla y de dónde viene
  function windTxt() {
    var to = windDir() - Math.PI, i = ((Math.round(to / (Math.PI / 4)) % 8) + 8) % 8, j = (i + 4) % 8;
    var AR = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'], FROM = ['el este', 'el sureste', 'el sur', 'el suroeste', 'el oeste', 'el noroeste', 'el norte', 'el noreste'];
    return 'Viento ' + AR[i] + ' viene desde ' + FROM[j] + ', fuerza ' + Math.round(wind() * 100) + ' %.';
  }

  function create(h) {
    var st = function () { return h.st(); }, seg = h.seg; quad = h.quad;
    var grid = new Map(), dirty = true, acc = 0, spos = -1, time = 0, nets = [], rot = 1, lastPlace = null, selB = null, hA = null, hP = null, filtPick = null;
    function key(x, y) { return x + ',' + y; }
    function list() { var s = st(); if (!s.ind) s.ind = []; return s.ind; }
    function hTiles(b) { var c = h.bandCenter(b, b.wd || 2), dx = c.x1 - c.x0, dy = c.y1 - c.y0, L2 = dx * dx + dy * dy || 1; return h.bandTiles(b.x0, b.y0, b.x1, b.y1, b.wd || 2).sort(function (p, q) { return ((p[0] + 0.5 - c.x0) * dx + (p[1] + 0.5 - c.y0) * dy) / L2 - ((q[0] + 0.5 - c.x0) * dx + (q[1] + 0.5 - c.y0) * dy) / L2; }); }
    function szOf(b) { return b.t === 'hornoSi' && (b.lv || 1) >= 3 ? 3 : (T[b.t] || {}).s || 1; } // el horno de silicio crece a 3 x 3 en su nivel máximo
    function tilesOf(b) { if (b.t === 'hidro') return hTiles(b); var n = szOf(b), o = []; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) o.push([b.x + i, b.y + j]); return o; }
    function rebuild() {
      grid = new Map(); list().forEach(function (b) { var tl = tilesOf(b); if (b.t === 'hidro') { b.wd = b.wd || 2; b.tot = tl.length; b.w = tl.filter(function (t) { return h.wet(t[0], t[1]); }).length; } tl.forEach(function (t) { grid.set(key(t[0], t[1]), b); }); });
      // energía: nodos unidos con lo que tienen a su alcance (y la central por sus orillas)
      var L = list(), pw = L.filter(function (b) { return b.t === 'nodo' || b.t === 'hidro' || b.t === 'eolica' || b.t === 'bateria' || (T[b.t] && T[b.t].pw); }).concat(h.extraPw ? h.extraPw() : []);
      pw.forEach(function (b) { b.net = null; b.links = []; });
      var nodes = pw.filter(function (b) { return b.t === 'nodo'; });
      nodes.forEach(function (n) { pw.forEach(function (o) { if (o === n || o.p < 1) return; var c = centerOf(o), dd = o.t === 'hidro' ? Math.min(Math.hypot(o.x0 + 0.5 - n.x - 0.5, o.y0 + 0.5 - n.y - 0.5), Math.hypot(o.x1 + 0.5 - n.x - 0.5, o.y1 + 0.5 - n.y - 0.5)) : Math.hypot(c.x - n.x - 0.5, c.y - n.y - 0.5); if (dd <= NODE_R) n.links.push(o); }); });
      nets = []; pw.forEach(function (b) { if (b.net) return; var net = { prod: 0, dem: 0, sat: 0, m: [] }, stack = [b]; b.net = net;
        while (stack.length) { var c = stack.pop(); net.m.push(c); var nb = c.links.slice(); nodes.forEach(function (n) { if (n.links.indexOf(c) >= 0) nb.push(n); }); nb.forEach(function (o) { if (!o.net) { o.net = net; stack.push(o); } }); }
        nets.push(net); });
      dirty = false;
    }
    function at(x, y) { if (dirty) rebuild(); return grid.get(key(x, y)) || null; }
    function centerOf(b) { if (b.t === 'grua') return { x: b.pcx, y: b.pcy }; if (b.t === 'hidro') return { x: (b.x0 + b.x1) / 2 + 0.5, y: (b.y0 + b.y1) / 2 + 0.5 }; var n = szOf(b); return { x: b.x + n / 2, y: b.y + n / 2 }; }
    function depthOf(x, y) { return h.depthAt(x, y); }

    // ---- depósitos al fondo de cada capa y arena en la superficie ----
    // menas: casillas de mineral dentro de cada capa (cada una da de 40 a 80). Van en grupos de un solo tipo.
    // N1 (hierro, cobre, carbón, azufre): pocas en la tierra, muchas en la piedra, menos en la piedra profunda y algo en la roca.
    // N2 (litio, cobalto, plata, oro, bauxita, wolframio, estaño, níquel): roca, roca profunda y pizarra; menos en el granito.
    // N3 (titanio, cromo, uranio, platino, molibdeno, iridio, osmio): un poco en el granito, más en el basalto y más abajo.
    var ORE_N = {
      1: [['hierro', 0.42], ['cobre', 0.26], ['carbon', 0.2], ['azufre', 0.12]], // el hierro es la mena más común (V0.7.21)
      // V0.7.26: el titanio también sale desde la roca (antes solo desde el granito) y es más común que el wolframio
      2: [['bauxita', 0.14], ['niquel', 0.13], ['estano', 0.13], ['cobalto', 0.12], ['litio', 0.1], ['menaTi', 0.15], ['wolframio', 0.08], ['plata', 0.09], ['oro', 0.06]],
      3: [['menaTi', 0.4], ['cromo', 0.18], ['molibdeno', 0.13], ['uranio', 0.1], ['platino', 0.09], ['iridio', 0.05], ['osmio', 0.05]]
    };
    // umbral de ruido por capa y grupo (más alto = menos menas)
    var ORE_T = { 1: [0, 0.42, 0.09, 0.15, 0.35], 2: [0, 0, 0, 0, 0.19, 0.15, 0.17, 0.35], 3: [0, 0, 0, 0, 0, 0, 0, 0.33, 0.19, 0.15, 0.15, 0.15, 0.15] }; // V0.7.26.1: más menas en todas las capas
    // vetas grandes de titanio (V0.7.26.1): manchas anchas desde la piedra profunda, más seguidas mientras más abajo
    var TI_T = [0, 0, 0, 0.4, 0.36, 0.34, 0.33, 0.32, 0.31, 0.31, 0.31, 0.31, 0.31];
    function oreHash(x, y, s) { var h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
    function orePick(g, tx, ty, layer, S) {
      var cx = Math.floor((tx + 1000003) / 7), cy = Math.floor((ty + 1000003) / 7), u = oreHash(cx, cy, S + layer * 31 + g * 7), L = ORE_N[g], acc = 0;
      for (var i = 0; i < L.length; i++) { acc += L[i][1]; if (u < acc) return L[i][0]; }
      return L[L.length - 1][0];
    }
    function oreAt(tx, ty, layer) {
      var W = root.ExorWorld, S = h.world.seed | 0; if (!W || layer < 1) return null;
      var tt = TI_T[layer]; if (tt && W.noise(tx / 11, ty / 11, S + 611 + layer * 7) + 0.3 * W.noise(tx / 3, ty / 3, S + 613 + layer) > tt) return 'menaTi';
      for (var g = 3; g >= 1; g--) {
        var t = ORE_T[g][layer]; if (!t) continue;
        if (W.noise(tx / 4.5, ty / 4.5, S + 400 + layer * 17 + g * 101) + 0.25 * W.noise(tx / 1.7, ty / 1.7, S + 433 + layer * 3 + g) > t) return orePick(g, tx, ty, layer, S);
      }
      // V0.7.26: donde no puede salir ningún mineral valioso (y solo ahí) sale más hierro o cobre
      for (var g2 = 2; g2 <= 3; g2++) { var t2 = ORE_T[g2][layer]; if (t2 && W.noise(tx / 4.5, ty / 4.5, S + 400 + layer * 17 + g2 * 101) > t2 - 0.12) return null; }
      if (W.noise(tx / 5, ty / 5, S + 470 + layer * 13) + 0.25 * W.noise(tx / 1.8, ty / 1.8, S + 481 + layer) > 0.18) { var cx2 = Math.floor((tx + 1000003) / 6), cy2 = Math.floor((ty + 1000003) / 6); return oreHash(cx2, cy2, S + 491 + layer) < 0.6 ? 'hierro' : 'cobre'; }
      return null;
    }
    // cuánto tiene una mena (40 a 80)
    function oreAmt(tx, ty, layer) { return 40 + Math.floor(oreHash(tx, ty, (h.world.seed | 0) + 900 + layer) * 41); } // 40 a 80 (antes 15 a 35)
    function sandAt(tx, ty) {
      var W = root.ExorWorld; if (!W) return false; var ti = h.world.tileInfo(tx + 0.5, ty + 0.5); if (ti.water) return false;
      if (ti.biome === W.B.askaran || ti.biome === W.B.ocreth) return true;
      for (var k = 0; k < 4; k++) if (h.world.tileInfo(tx + 0.5 + DIRV[k][0] * 1.2, ty + 0.5 + DIRV[k][1] * 1.2).water) return ti.biome !== W.B.nivaria && ti.biome !== W.B.cryhalis;
      return false;
    }
    // lo que hay bajo una casilla para un taladro: el depósito de la capa en que está (si es su fondo) o arena arriba
    function sandN(b) { var n = 0; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) if (depthOf(b.x + i, b.y + j) === 0 && !h.qAt(b.x + i, b.y + j) && sandAt(b.x + i, b.y + j)) n++; return n; }
    function eolPw(b) { return EOL_PW[b.lv || 1] * wind(); }
    function drillRes(tx, ty) { var d = depthOf(tx, ty); if (d > 0) return oreAt(tx, ty, d); return !h.qAt(tx, ty) && sandAt(tx, ty) ? 'arena' : null; }

    // ---- poner ----
    function free(tx, ty, allowWater, noZone) {
      if (at(tx, ty)) return 'Ahí ya hay algo.';
      if (planAt(tx, ty)) return 'Ahí ya hay algo en el plano.';
      if (!noZone && !h.inZone(tx + 0.5, ty + 0.5)) return 'Fuera de tu zona.';
      if (!allowWater && h.wet(tx, ty)) return 'Hay agua.';
      if (h.slopeAt(tx, ty)) return 'Ahí hay una bajada.';
      var w = h.blockedTile(tx, ty); if (w) return w;
      return '';
    }
    function canPlace(t, tx, ty, noPay) {
      var d = T[t], n = d.s || 1, d0 = depthOf(tx, ty);
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var why = free(tx + i, ty + j, false, t === 'faro'); if (why) return why; if (depthOf(tx + i, ty + j) !== d0) return 'Tiene que quedar todo al mismo nivel.'; }
      if (t === 'taladro') { var c = 0, r = null; for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) { var rr = drillRes(tx + i, ty + j); if (rr) { c++; r = r || rr; } } if (!c) return 'Va sobre un depósito al fondo de una cantera (hierro o carbón) o sobre arena.'; }
      if (t === 'estDron' && list().filter(function (b) { return b.t === 'estDron'; }).length >= 3) return 'Ya tienes 3 estaciones de drones.';
      if (t === 'arenero' && !sandN({ x: tx, y: ty })) return 'Va sobre arena: al menos una de sus 4 casillas tiene que ser de arena (orillas, playas o desierto).';
      if (t === 'bomba') { var u = h.world.underground(tx + 1, ty + 1); if (u.litio < 0.15) return 'Aquí no hay litio bajo tierra: búscalo con la sonda.'; }
      if (t === 'descarga' && !nearCore(tx, ty) && !nearStore(tx, ty)) return 'Va pegado al núcleo o a un alijo.';
      if (t === 'faro' && h.faroWhy) { var fw = h.faroWhy(tx + 1, ty + 1); if (fw) return fw; }
      if (!noPay && !h.payable(d.cost)) return 'Cuesta ' + h.costTxt(d.cost) + '.';
      return '';
    }
    // tomas de agua del recolector: una por lado (el tubo se puede conectar por cualquiera)
    function arId(b, sd) { return (b.t === 'abono' ? 'ab' : b.t === 'mezcladora' ? 'mz' : 'ar') + b.x + ',' + b.y + ',' + sd; }
    function wantsWater(b) { return b.t === 'abono' || b.t === 'mezcladora' ? (b.inb && b.inb.agua || 0) < 10 : !!(b.net && b.net.sat > 0 && b.sn); }
    function intakes() { var o = []; list().forEach(function (b) { if ((b.t !== 'arenero' && b.t !== 'abono' && b.t !== 'mezcladora') || b.p < 1) return; var S2 = [[b.x, b.y + 1, b.x - 1, b.y + 1, 2], [b.x + 1, b.y, b.x + 2, b.y, 0], [b.x, b.y, b.x, b.y - 1, 3], [b.x + 1, b.y + 1, b.x + 1, b.y + 2, 1]];
      S2.forEach(function (q, sd) { o.push({ x: q[0], y: q[1], px: q[2], py: q[3], d: q[4], id: arId(b, sd), active: wantsWater(b), opt: true }); }); }); return o; }
    function nearStore(tx, ty) { for (var k = 0; k < 4; k++) { var o = at(tx + DIRV[k][0], ty + DIRV[k][1]); if (o && T[o.t] && T[o.t].store && o.p >= 1 && !o.hung) return o; } return null; }
    function storeDesc(b) { var n = szOf(b); for (var j = -1; j <= n; j++) for (var i = -1; i <= n; i++) { if ((i < 0 || i >= n) === (j < 0 || j >= n) && (i < 0 || i >= n)) continue; if (i >= 0 && i < n && j >= 0 && j < n) continue; var o = at(b.x + i, b.y + j); if (o && o.t === 'descarga' && o.p >= 1) return true; } return false; }
    function nearCore(tx, ty) { var c = h.st().core; if (!c) return false; for (var k = 0; k < 4; k++) if (h.coreTile(tx + DIRV[k][0], ty + DIRV[k][1])) return true; return false; }
    var pendF = null;
    function place(t, tx, ty) {
      if (t === 'hidro') return placeHidro(tx, ty);
      if (t === 'faro') { pendF = { x: tx, y: ty }; pendF.why = canPlace('faro', tx, ty); return; }
      // todo queda primero en el plano (fantasma azul): se construye solo al tocar ✓; tocar una pieza del plano la quita
      // cinta elevada: se tocan las dos puntas (nuevas o ya puestas) y quedan unidas mirando de una a la otra
      if (t === 'puenteC') { var ex0 = planAt(tx, ty) || at(tx, ty); if (ex0 && ex0.t === 'puenteC') { if (bA && bA !== ex0) linkBridge(bA, ex0); else { bA = ex0; h.toast('Ahora toca la otra punta de la cinta elevada (hasta 4 casillas entre medio).'); } return; } }
      var pi = planIdx(tx, ty); if (pi >= 0) { plan.splice(pi, 1); return; }
      if (t === 'torreta') { h.toast('Las torretas se imprimen en la fábrica de armamento (LOGÍSTICA) y las trae tu dron.'); return; }
      var why = canPlace(t, tx, ty, true); if (why) { h.toast(why); return; }
      var d = T[t], b = { t: t, x: tx, y: ty };
      if (d.dir) {
        b.r = rot;
        // tocar al lado de la pieza anterior: la anterior apunta hacia la nueva y la nueva sigue igual (como arrastrar)
        if (lastPlace && time - lastPlace.t < 6 && plan.indexOf(lastPlace.b) >= 0 && T[lastPlace.b.t].dir) { var pb = lastPlace.b, dx = tx - pb.x, dy = ty - pb.y; for (var k = 0; k < 4; k++) if (DIRV[k][0] === dx && DIRV[k][1] === dy) { pb.r = k; b.r = k; rot = k; } }
      }
      if (d.rot) b.r = rot;
      if (d.filt) b.f = 'hierro';
      plan.push(b); lastPlace = { b: b, t: time };
      if (t === 'puenteC') { if (bA && (plan.indexOf(bA) >= 0 || at(bA.x, bA.y) === bA) && (bA.x === tx || bA.y === ty)) linkBridge(bA, b); else { bA = b; h.toast('Cinta elevada: toca donde va la otra punta, en la misma fila o columna.'); } }
    }
    var bA = null;
    function planAt(x, y) { var i = planIdx(x, y); return i >= 0 ? plan[i] : null; }
    function linkBridge(a, b) {
      var dx = b.x - a.x, dy = b.y - a.y, n = Math.abs(dx) + Math.abs(dy);
      if (dx && dy) { h.toast('Las dos puntas van en la misma fila o columna.'); return false; }
      if (n < 2 || n > BRIDGE_R) { h.toast('Entre las dos puntas caben de 1 a ' + (BRIDGE_R - 1) + ' casillas.'); bA = b; return false; }
      var r = dx > 0 ? 0 : dx < 0 ? 2 : dy > 0 ? 1 : 3; a.r = r; b.r = r; rot = r; bA = null; dirty = true; h.save();
      h.toast('Cinta elevada unida: entra por la primera punta y sale por la otra.'); return true;
    }
    // cintas como en Mindustry: mantener apretado y arrastrar pinta una línea en el plano; cada cinta mira hacia donde va el dedo
    var pnt = null;
    function paintOk(t) { return t === 'cinta'; }
    function paintAdd(x, y) {
      var P = pnt; if (P.last && P.last[0] === x && P.last[1] === y) return;
      var pi = planIdx(x, y), nb = null;
      if (pi >= 0 && plan[pi].t === P.t) nb = plan[pi];
      else if (pi < 0) { var why = canPlace(P.t, x, y, true); if (why) { P.why = why; P.prev = null; P.last = [x, y]; return; } nb = { t: P.t, x: x, y: y, r: rot }; plan.push(nb); P.n++; }
      if (P.prev && nb) { var dx = x - P.prev.x, dy = y - P.prev.y; for (var k = 0; k < 4; k++) if (DIRV[k][0] === dx && DIRV[k][1] === dy) { P.prev.r = k; nb.r = k; rot = k; } }
      P.prev = nb; P.last = [x, y]; if (nb) lastPlace = { b: nb, t: time };
    }
    function paint(t, tx, ty, phase) {
      if (phase === 'start') { if (!paintOk(t)) return false; pnt = { t: t, last: null, prev: null, n: 0, why: '' }; paintAdd(tx, ty); return true; }
      if (!pnt) return false;
      // camina casilla por casilla hasta el dedo (sin diagonales), por el eje más largo primero
      var g = 0; while (pnt.last && (pnt.last[0] !== tx || pnt.last[1] !== ty) && g++ < 80) { var lx = pnt.last[0], ly = pnt.last[1], dx = tx - lx, dy = ty - ly; if (Math.abs(dx) >= Math.abs(dy)) lx += dx > 0 ? 1 : -1; else ly += dy > 0 ? 1 : -1; paintAdd(lx, ly); }
      if (phase === 'end') { var P = pnt; pnt = null; if (P.n) h.toast(P.n + (P.n === 1 ? ' cinta' : ' cintas') + ' en el plano. Toca ✓ para construir.' + (P.why ? ' Algunas casillas no se pudieron: ' + P.why : '')); else if (P.why) h.toast(P.why); }
      return true;
    }
    var plan = [];
    function planIdx(tx, ty) { for (var i = 0; i < plan.length; i++) { var p = plan[i], n = (T[p.t] || {}).s || 1; if (tx >= p.x && ty >= p.y && tx < p.x + n && ty < p.y + n) return i; } return -1; }
    function planAt(tx, ty) { return planIdx(tx, ty) >= 0; }
    function planCost() { var c = {}; plan.forEach(function (p) { var pc = T[p.t].cost; for (var k in pc) c[k] = (c[k] || 0) + pc[k]; }); return c; }
    function confirmPlan() {
      var all = plan, c = planCost(); if (!all.length) return;
      if (!h.payable(c)) { h.toast('El plano cuesta ' + h.costTxt(c) + '.'); return; }
      plan = []; var ok = 0, bad = 0;
      all.forEach(function (p) { var why = canPlace(p.t, p.x, p.y, true); if (why || !h.payable(T[p.t].cost)) { bad++; return; } h.pay(T[p.t].cost); var b = { t: p.t, x: p.x, y: p.y, p: 0 }; if (p.r !== undefined) b.r = p.r; if (p.f) b.f = p.f; list().push(b); if (h.clearTile) tilesOf(b).forEach(function (t) { h.clearTile(t[0], t[1]); }); ok++; });
      dirty = true; h.save(); lastPlace = null;
      h.toast(ok ? 'Plano confirmado: el dron arma ' + (ok === 1 ? 'la parte' : 'las ' + ok + ' partes') + ' con su proyector.' + (bad ? ' ' + bad + ' no se pudieron poner.' : '') : 'No se pudo poner nada del plano.');
    }
    function turn() { rot = (rot + 1) % 4; var lp = plan[plan.length - 1]; if (lp && (T[lp.t].dir || T[lp.t].rot)) lp.r = rot; }
    var hWd = 2;
    function hidroCheck(a, b) {
      var L = h.lineN(a[0], a[1], b[0], b[1]); if (L < 3) return 'Muy corta: toca la otra orilla del río.';
      if (L > HIDRO_MAX + 2) return 'Muy larga: hasta ' + HIDRO_MAX + ' casillas de largo.';
      var tmp = { x0: a[0], y0: a[1], x1: b[0], y1: b[1], wd: hWd }, c = h.bandCenter(tmp, hWd), dx = b[0] - a[0], dy = b[1] - a[1], LL = Math.hypot(dx, dy) || 1, off = hWd === 3 ? [-1, 0, 1] : [0, 1];
      for (var i = 0; i < off.length; i++) { var o = off[i]; if (h.world.tileInfo(a[0] + 0.5 - dy / LL * o, a[1] + 0.5 + dx / LL * o).water || h.world.tileInfo(b[0] + 0.5 - dy / LL * o, b[1] + 0.5 + dx / LL * o).water) return 'Las dos puntas van en tierra firme, en todo su grosor: toca un poco más afuera de la orilla.'; }
      var tl = h.bandTiles(a[0], a[1], b[0], b[1], hWd), water = 0;
      for (i = 0; i < tl.length; i++) { var x = tl[i][0], y = tl[i][1]; if (at(x, y)) return 'Choca con otra construcción.'; var bt = h.blockedTile(x, y); if (bt && !/puente/.test(bt)) return bt; if (h.wet(x, y)) water++; }
      if (!water) return 'Tiene que cruzar agua.';
      // tiene que cruzar el río de orilla a orilla: entre las puntas casi todo es agua, en un solo tramo (no puede ir por la orilla)
      var inner = 0, iw = 0, runs = 0, prevW = false, steps = Math.max(2, Math.ceil(LL * 2));
      for (i = 0; i < tl.length; i++) { var tt = ((tl[i][0] + 0.5 - a[0] - 0.5) * dx + (tl[i][1] + 0.5 - a[1] - 0.5) * dy) / (LL * LL); if (tt * LL < 1.5 || (1 - tt) * LL < 1.5) continue; inner++; if (h.wet(tl[i][0], tl[i][1])) iw++; }
      for (i = 0; i <= steps; i++) { var sx = a[0] + 0.5 + dx * i / steps, sy = a[1] + 0.5 + dy * i / steps, ww = !!h.world.tileInfo(sx, sy).water; if (ww && !prevW) runs++; prevW = ww; }
      if (runs > 1) return 'Tiene que cruzar el agua de una sola vez, de orilla a orilla (sin pasar por tierra en el medio).';
      if (inner && iw / inner < 0.6) return 'Tiene que cruzar el río de una orilla a la otra, no ir por la orilla: casi todo el muro tiene que quedar sobre el agua.';
      if (!h.inZone(a[0] + 0.5, a[1] + 0.5) && !h.inZone(b[0] + 0.5, b[1] + 0.5)) return 'Una de las orillas tiene que estar en tu zona.';
      return '';
    }
    function hInfo() { var tl = h.bandTiles(hA[0], hA[1], hP[0], hP[1], hWd), w = tl.filter(function (t) { return h.wet(t[0], t[1]); }).length; return { n: tl.length, w: w }; }
    function placeHidro(tx, ty) {
      if (!hA || hP) { hA = [tx, ty]; hP = null; return; }
      hP = [tx, ty]; hP.why = hidroCheck(hA, hP);
    }
    function confirmHidro() {
      if (!hA || !hP) return; hP.why = hidroCheck(hA, hP); if (hP.why) { h.toast(hP.why); return; }
      var b = { t: 'hidro', x0: hA[0], y0: hA[1], x1: hP[0], y1: hP[1], p: 0, n: 0, wd: hWd }; list().push(b); dirty = true; if (h.clearTile) hTiles(b).forEach(function (t) { h.clearTile(t[0], t[1]); }); hA = hP = null; h.save();
      h.toast('Plano de la central puesto. El dron la arma de orilla a orilla con lo que tengas (' + h.costTxt(T.hidro.costTile) + ' por casilla).');
    }

    // ---- simulación ----
    function canPass(fromB, toB, fx, fy, tx, ty) { if (fromB && fromB.t === 'ascensor') return true; if (toB && toB.t === 'ascensor') return true; return depthOf(fx, fy) === depthOf(tx, ty); }
    // ¿recibe el edificio de (tx,ty) el recurso k que llega moviéndose en la dirección md desde src?
    function accept(tx, ty, k, md, src, depthGuard) {
      var c = h.coreTile(tx, ty); if (c) { if (src && src.t === 'descarga') return false; if (h.coreRoomAt ? h.coreRoomAt(tx, ty, k) < 1 : h.coreRoom && h.coreRoom(k) < 1) return false; var iv = h.invAt ? h.invAt(tx, ty) : st().inv; iv[k] = (iv[k] || 0) + 1; h.coreGot(k); return true; } // V0.7.27: al inventario del núcleo central de esa zona
      var hb0 = at(tx, ty); if (hb0 && hb0.hung) return false;
      if (h.farmAccept && h.farmAccept(tx, ty, k)) return true;
      if (h.flAccept && h.flAccept(tx, ty, k)) return true; /* litio a la refinería de grasa */
      if (h.logiAccept && h.logiAccept(tx, ty, k)) return true;
      if (h.airAccept && h.airAccept(tx, ty, k)) return true;
      if (h.padAccept && h.padAccept(tx, ty, k)) return true;
      var b = at(tx, ty); if (!b || b.p < 1) return false;
      var sx = tx - DIRV[md][0], sy = ty - DIRV[md][1]; if (!canPass(src, b, sx, sy, tx, ty)) return false;
      var t = b.t;
      if (t === 'cinta' || t === 'ascensor') { if ((b.r + 2) % 4 === md) return false; b.it = b.it || [];
        // por el costado: entra al medio de la cinta (si hay hueco ahí)
        if (t === 'cinta' && md !== b.r) { if (b.it.length >= 3) return false; var ins = 0; while (ins < b.it.length && b.it[ins].p > 0.5) ins++; if ((ins > 0 && b.it[ins - 1].p - 0.5 < GAP) || (ins < b.it.length && 0.5 - b.it[ins].p < GAP)) return false; b.it.splice(ins, 0, { k: k, p: 0.5 }); return true; }
        if (b.it.length >= 3 || (b.it.length && b.it[b.it.length - 1].p < GAP)) return false; b.it.push({ k: k, p: 0 }); return true; }
      if (t === 'router') { if (b.buf) return false; b.buf = { k: k, from: md, t: 0 }; return true; }
      if (t === 'cruce') { b.q = b.q || {}; var ax = md % 2; if (b.q[ax]) return false; b.q[ax] = { k: k, d: md, t: 0 }; return true; }
      if (t === 'puenteC') { b.buf = b.buf || []; if (b.buf.length >= 3) return false; b.buf.push({ k: k, t: 0 }); return true; }
      if (t === 'clasif' || t === 'clasifI') {
        if ((depthGuard || 0) > 6) return false; var fw = b.r !== undefined && b.r !== null ? b.r : md; if (fw !== md && (fw + 2) % 4 === md) return false;
        var match = (k === b.f || (!!b.f2 && k === b.f2)) === (t === 'clasif'), outs = match ? [fw] : [(fw + 1) % 4, (fw + 3) % 4];
        if (!match) { b.alt = !b.alt; if (b.alt) outs.reverse(); }
        for (var o = 0; o < outs.length; o++) { var nx = tx + DIRV[outs[o]][0], ny = ty + DIRV[outs[o]][1]; if (accept(nx, ny, k, outs[o], b, (depthGuard || 0) + 1)) return true; }
        return false;
      }
      if (T[t] && T[t].ammo) { if (!AMMO_K[k]) return false; b.inb = b.inb || {}; if (ammoBoxes(b) >= TUR_BOX) return false; b.inb[k] = (b.inb[k] || 0) + 1; return true; }
      if (T[t] && T[t].store) { b.inb = b.inb || {}; if (inbN(b) >= ALIJO_CAP) return false; b.inb[k] = (b.inb[k] || 0) + 1; return true; }
      if (k === 'carbonN' && T[t] && T[t].rec && !(T[t].rec.i.carbonN) && (T[t].recs ? T[t].recs.some(function (r) { return r.i.carbon; }) : T[t].rec.i.carbon)) k = 'carbon'; /* el carbón natural sirve igual que el carbón */
      var rec = T[t] && T[t].rec, rin = T[t] && T[t].recs ? T[t].recs.some(function (r) { return r.i[k]; }) : rec && rec.i[k]; if (rin) { b.inb = b.inb || {}; if ((b.inb[k] || 0) >= 10) return false; b.inb[k] = (b.inb[k] || 0) + 1; return true; }
      return false;
    }
    // un edificio de varias casillas empuja lo que fabrica a cualquier vecino que lo reciba (por turnos)
    function pushOut(b, k, noCore) {
      var n = szOf(b), per = [];
      for (var i = 0; i < n; i++) { per.push([b.x + i, b.y - 1, 3]); per.push([b.x + i, b.y + n, 1]); per.push([b.x - 1, b.y + i, 2]); per.push([b.x + n, b.y + i, 0]); }
      b.rr = ((b.rr || 0) + 1) % per.length;
      for (var j = 0; j < per.length; j++) { var p = per[(b.rr + j) % per.length]; if (noCore && h.coreTile(p[0], p[1])) continue; var nb = at(p[0], p[1]); if (nb === b) continue; if (accept(p[0], p[1], k, p[2], b)) { b.rr = (b.rr + j) % per.length; return true; } }
      return false;
    }
    // V0.7.29.6: el paso de 0,05 s se reparte entre los cuadros (antes calculaba todas las cintas y fábricas en un solo cuadro y en bases grandes daba tirones)
    function step(dt) { stepBegin(dt); stepRun(dt, 0, list().length); }
    // baterías de cobalto (V0.7.29.6): con energía de sobra se cargan; cuando falta, la entregan (hasta BAT_RATE cada una)
    var BAT_CAP = 600, BAT_RATE = 4;
    function batStep(net, dt) {
      var B = null; for (var i = 0; i < net.m.length; i++) { var b = net.m[i]; if (b.t === 'bateria' && b.p >= 1) (B || (B = [])).push(b); } net.bat = 0; if (!B) return;
      var diff = net.prod - net.dem;
      if (diff > 0.001) { var per = Math.min(BAT_RATE, diff / B.length); B.forEach(function (b) { var room = BAT_CAP - (b.ch || 0); b.ch = Math.min(BAT_CAP, (b.ch || 0) + per * dt); b.bm = room > 0.01 ? 'c' : 'f'; }); net.bat = -per * B.length; }
      else if (diff < -0.001) { var need = -diff, give = 0; B.forEach(function (b) { var g = Math.max(0, Math.min(BAT_RATE, need / B.length, (b.ch || 0) / Math.max(dt, 0.001))); b.ch = Math.max(0, (b.ch || 0) - g * dt); give += g; b.bm = g > 0.001 ? 'd' : 'e'; }); net.prod += give; net.bat = give; }
      else B.forEach(function (b) { b.bm = (b.ch || 0) >= BAT_CAP - 0.01 ? 'f' : ''; });
    }
    function stepBegin(dt) {
      var L = list();
      nets.forEach(function (net) { net.prod = 0; net.dem = 0; net.m.forEach(function (b) { if (b.p < 1) return; if (b.t === 'hidro') net.prod += (b.w || 0); else if (b.t === 'eolica') net.prod += eolPw(b); else if (T[b.t].pw) net.dem += LVM[b.t] ? LVM[b.t].L[b.lv || 1].pw : b.t === 'horno' && b.lv >= 2 ? HORNO2.pw : (b.pwd || T[b.t].pw); }); batStep(net, dt); net.sat = net.dem ? Math.min(1, net.prod / net.dem) : 1; });
      L.forEach(function (fb) { if (fb.t !== 'fabArm' || fb.p < 1) return; fb.pwd = fb.fk || fb.fg ? 2 : 0.1; fb.on = false; if (fb.fg && fb.fl) { var sg2 = fb.net ? fb.net.sat : 0; if (sg2 > 0) { fb.on = true; fb.ft2 -= dt * sg2; if (fb.ft2 <= 0) { fb.fu = (fb.fu || '') + fb.fg; h.toast('Mejora lista en la torreta: ' + TUP[fb.fg].n.toLowerCase() + '.'); fb.fg = null; fb.ft2 = 0; h.save(); } } return; } if (!fb.fk) return; var sf = fb.net ? fb.net.sat : 0; if (sf <= 0) return; fb.on = true; fb.ft -= dt * sf; if (fb.ft <= 0) { fb.ft = 0; fb.fk = null; fb.fl = 1; h.save(); h.toast('Torreta A-99 lista en la fábrica de armamento: engánchala con el dron (modo VISTA).'); } });
    }
    function stepRun(dt, i0, i1) {
      var L = list(), s = st(); i1 = Math.min(i1, L.length);
      for (var i = i0; i < i1; i++) {
        var b = L[i]; if (b.p < 1 || b.hung) continue; var t = b.t, d = T[t];
        if (t === 'cinta' || t === 'ascensor') {
          var it = b.it; if (!it || !it.length) continue; var sp = BELT_SP * dt * (t === 'ascensor' ? 0.8 : 1);
          for (var m = 0; m < it.length; m++) { var lim = m === 0 ? 1 : it[m - 1].p - GAP; it[m].p = Math.min(lim, it[m].p + sp); }
          if (it[0].p >= 1) { var nx = b.x + DIRV[b.r][0], ny = b.y + DIRV[b.r][1]; if (accept(nx, ny, it[0].k, b.r, b)) it.shift(); }
        } else if (t === 'router') {
          if (b.buf && (b.buf.t += dt) > 0.12) { b.ro = ((b.ro || 0) + 1) % 4; for (var e = 0; e < 4; e++) { var dd = (b.ro + e) % 4; if (dd === (b.buf.from + 2) % 4) continue; if (accept(b.x + DIRV[dd][0], b.y + DIRV[dd][1], b.buf.k, dd, b)) { b.buf = null; break; } } }
        } else if (t === 'cruce') {
          if (b.q) for (var ax = 0; ax < 2; ax++) { var qq = b.q[ax]; if (qq && (qq.t += dt) > 0.1 && accept(b.x + DIRV[qq.d][0], b.y + DIRV[qq.d][1], qq.k, qq.d, b)) b.q[ax] = null; }
        } else if (t === 'puenteC') {
          if (!b.buf || !b.buf.length) continue; var out = bridgeOut(b);
          if (out) { if ((b.buf[0].t += dt) > 0.35) { out.buf = out.buf || []; if (out !== b && out.buf.length < 3) { out.buf.push({ k: b.buf.shift().k, t: 0.35 }); } } }
          else if (accept(b.x + DIRV[b.r][0], b.y + DIRV[b.r][1], b.buf[0].k, b.r, b)) b.buf.shift();
        } else if (t === 'descarga') {
          // con 2 materiales elegidos saca uno y otro por turnos (si de uno no hay, saca del otro)
          var srcA = nearCore(b.x, b.y) ? null : nearStore(b.x, b.y); if (srcA) srcA.inb = srcA.inb || {}; /* pegado a un alijo: saca de lo que guarda el alijo */
          var di = srcA ? srcA.inb : h.invAt ? h.invAt(b.x, b.y) : s.inv; // V0.7.27: saca del núcleo central de su zona
          var dk = b.f; if (b.f2) { var k1 = b.ft ? b.f2 : b.f, k2 = b.ft ? b.f : b.f2; dk = (di[k1] || 0) >= 1 ? k1 : k2; }
          if ((b.tm = (b.tm || 0) + dt) > 0.25 && (di[dk] || 0) >= 1) { b.tm = 0; for (var e2 = 0; e2 < 4; e2++) { var px = b.x + DIRV[e2][0], py = b.y + DIRV[e2][1]; if (h.coreTile(px, py)) continue; if (srcA && at(px, py) === srcA) continue; if (accept(px, py, dk, e2, b)) { di[dk] -= 1; if (srcA && di[dk] <= 0) delete di[dk]; if (b.f2) b.ft = dk === b.f; break; } } }
        } else if (t === 'taladro') {
          if (b.out) { if (pushOut(b, b.out)) b.out = null; continue; }
          var n = 0, r = null; for (var jj = 0; jj < 2; jj++) for (var ii = 0; ii < 2; ii++) { var rr2 = drillRes(b.x + ii, b.y + jj); if (rr2) { n++; r = r || rr2; } }
          b.res = r; b.on = !!n; if (!n) continue; b.tm = (b.tm || 0) + dt * n / 4; if (b.tm >= 2.2) { b.tm = 0; b.out = r; }
        } else if (t === 'arenero') {
          if (b.out) { if (pushOut(b, 'arena')) { b.out = null; } b.on = false; continue; }
          var nS = sandN(b), satA = b.net ? b.net.sat : 0; b.sn = nS; b.on = false; if (!nS || satA <= 0) continue;
          var wbA = 1; if (h.waterBoostId) for (var sd2 = 0; sd2 < 4; sd2++) wbA = Math.max(wbA, h.waterBoostId(arId(b, sd2))); b.wet = wbA > 1;
          b.on = true; b.tm = (b.tm || 0) + dt * satA * wbA * nS / 4; if (b.tm >= AREN_T) { b.tm = 0; b.out = 'arena'; }
        } else if (d.ammo) { turTick(b, dt);
        } else if (d.store) { storeTick(b, dt);
        } else if (d.rec || t === 'bomba') {
          if (d.water && h.waterBoostId) { var wb2 = 1; for (var sd3 = 0; sd3 < 4; sd3++) wb2 = Math.max(wb2, h.waterBoostId(arId(b, sd3))); b.wet = wb2 > 1; if (b.wet) { b.inb = b.inb || {}; b.wacc = (b.wacc || 0) + dt * (wb2 - 1) * 2; while (b.wacc >= 1 && (b.inb.agua || 0) < 10) { b.wacc -= 1; b.inb.agua = (b.inb.agua || 0) + 1; } if (b.wacc > 1) b.wacc = 1; } }
          if (b.out) { if (pushOut(b, b.out, true)) { b.outN = (b.outN || 1) - 1; if (b.outN <= 0) { b.out = null; b.outN = 0; } } b.on = false; continue; }
          var sat = d.pw ? (b.net ? b.net.sat : 0) : 1; b.on = false; if (sat <= 0) continue; // sin energía: la empacadora y la mezcladora
          if (t === 'bomba') { b.tm = (b.tm || 0) + dt * sat; b.on = true; if (b.tm >= 4) { b.tm = 0; b.out = 'litio'; } continue; }
          var rec = null, RL = chainRecs(b, d); for (var ri = 0; ri < RL.length && !rec; ri++) { var ok2 = true; for (var k in RL[ri].i) if ((b.inb && b.inb[k] || 0) < RL[ri].i[k]) ok2 = false; if (ok2) rec = RL[ri]; }
          if (!rec) continue; b.on = true; b.tm = (b.tm || 0) + dt * sat;
          if (b.tm >= rec.t) { b.tm = 0; for (k in rec.i) b.inb[k] -= rec.i[k]; var nOut = rec.n || 1;
            // la ensambladora se guarda adentro lo que fabrica de camino (cables para circuitos, circuitos para procesadores)
            if (d.chain && rec.o !== (b.rk || d.def || 'circuito')) { b.inb = b.inb || {}; var room = Math.max(0, 10 - (b.inb[rec.o] || 0)), keep = Math.min(room, nOut); b.inb[rec.o] = (b.inb[rec.o] || 0) + keep; nOut -= keep; }
            if (nOut > 0) { b.out = rec.o; b.outN = nOut; } }
        }
      }
    }
    // qué recetas prueba (en orden): la ensambladora, según lo que elegiste fabricar, primero eso y después lo que necesita en el camino
    var CHAIN = { cable: ['cable'], circuito: ['circuito', 'cable'], procesador: ['procesador', 'circuito', 'cable'] };
    function chainRecs(b, d) { if (LVM[b.t]) return [LVM[b.t].R[b.lv || 1]]; if (b.t === 'horno' && b.lv >= 2) return HORNO2.recs; var RL = d.recs || [d.rec]; if (!d.chain) return RL; var CM = d.chainMap || CHAIN, want = CM[b.rk || d.def || 'circuito'] || CM[d.def || 'circuito']; return want.map(function (o) { return RL.filter(function (r) { return r.o === o; })[0]; }).filter(Boolean); }
    // ---- torreta A-99: gira lento hacia donde la apuntas, dispara lento, bala de 20 mm que vuela hasta su alcance ----
    var shots = [], fx = [];
    function ammoBoxes(b) { var ib = b.inb || {}; return (ib.a99 || 0) + (ib.a99L || 0) + (ib.a99P || 0); }
    function turShots(b) { return ammoBoxes(b) * TUR_SHOTS + (b.rnd || 0); }
    function hasUp(b, k) { return !!(b && b.up && b.up.indexOf(k) >= 0); }
    function turTick(b, dt) {
      if (b.ang === undefined) b.ang = -Math.PI / 2; if (b.aim === undefined) b.aim = b.ang;
      if (dt > 0 && hasUp(b, 'a') && b.al && turM !== b) { var tg0 = h.enemies ? h.enemies(centerOf(b), BUL_RAY) : null; if (tg0) { var c0 = centerOf(b); b.aim = Math.atan2(tg0.y - c0.y, tg0.x - c0.x); if (Math.abs(Math.atan2(Math.sin(b.aim - b.ang), Math.cos(b.aim - b.ang))) < 0.04 && !(b.cd > 0) && !b.oh) turFire(b); } else { if (b.home === undefined) b.home = b.ang; b.swT = (b.swT || 0) + dt; b.aim = b.home + Math.sin(b.swT * 0.35) * 1.05; } } /* en alerta: busca con la cámara térmica (barre de lado a lado) y dispara sola a lo que detecte */
      var da = Math.atan2(Math.sin(b.aim - b.ang), Math.cos(b.aim - b.ang)), stp = TUR_TURN * (hasUp(b, 'a') ? 2.4 : 1) * dt; b.ang += Math.abs(da) <= stp ? da : (da > 0 ? stp : -stp); b.on = Math.abs(da) > 0.01;
      b.cd = Math.max(0, (b.cd || 0) - dt); b.rec = Math.max(0, (b.rec || 0) - dt * 3);
      if (b.heat > 0) { if (time - (b.lastF || -99) > TUR_CD + 0.9) b.heat = Math.max(0, b.heat - dt * 0.2); if (b.oh && b.heat < 0.45) b.oh = false; /* se enfría solo cuando dejas de disparar seguido */
        if (b.heat > 0.35 && Math.random() < dt * b.heat * 5) { var cH = centerOf(b), uxH = Math.cos(b.ang), uyH = Math.sin(b.ang), dH = 1.2 + Math.random() * (TUR_MZ - 1.6); fx.push({ k: 'humo', x: cH.x + uxH * dH - uyH * TUR_SIDE, y: cH.y + uyH * dH + uxH * TUR_SIDE, t: 0, L: 1.1, vx: (Math.random() - 0.5) * 0.3, vy: -0.35, s0: 0.15, s1: 0.7, g: 0.86, r: 0 }); } } /* el cañón caliente echa un humito */
      if (!b.rnd) { var ib = b.inb || {}, bk = b.amP && ib.a99P ? 'a99P' : ib.a99 ? 'a99' : ib.a99L ? 'a99L' : ib.a99P ? 'a99P' : ''; /* con PERFORANTE elegida usa esas cajas primero */ if (bk) { ib[bk]--; if (ib[bk] <= 0) delete ib[bk]; b.rnd = TUR_SHOTS; b.rk2 = bk; } }
    }
    function turFire(b) {
      if (!b || b.p < 1) return 'La torreta todavía está en obra.'; turTick(b, 0);
      if ((b.cd || 0) > 0) return ''; if (b.oh) return 'El cañón está recalentado: espera a que se enfríe.'; if (!b.rnd) return 'Sin munición: llévale cajas de Munición A-99 por cinta o desde un alijo pegado.';
      var c = centerOf(b), ux = Math.cos(b.ang), uy = Math.sin(b.ang), sx0 = -uy, sy0 = ux, mx = c.x + ux * TUR_MZ + sx0 * TUR_SIDE, my = c.y + uy * TUR_MZ + sy0 * TUR_SIDE; /* el cañón va a un costado */
      b.hs = time - (b.lastF || -99) < TUR_CD + 0.9 ? (b.hs || 0) + 1 : 1; b.lastF = time; if (b.hs > 3) { b.heat = Math.min(1, (b.heat || 0) + (hasUp(b, 'c') ? 0.06 : 0.15)); if (b.heat >= 1) b.oh = true; } /* más de 3 disparos seguidos calientan el cañón; lleno, se traba hasta enfriarse */
      b.rnd--; b.cd = TUR_CD * (hasUp(b, 'd') ? 0.5 : 1); b.rec = 1;
      var g1 = Math.random(), g2 = Math.random(), sa = b.ang + Math.sqrt(-2 * Math.log(g1 + 1e-9)) * Math.cos(6.2832 * g2) * BUL_SPREAD, vx0 = Math.cos(sa), vy0 = Math.sin(sa), own = b;
      var ray = b.rk2 === 'a99P' ? BUL_RAY_P : BUL_RAY; b.lastDmg = AMMO_K[b.rk2] ? AMMO_K[b.rk2].dmg : AMMO_K.a99.dmg; /* la perforante es más pesada: cae antes, pero pega mucho más fuerte */
      for (var dd2 = 0.5; dd2 <= ray; dd2 += 0.5) { var px2 = mx + vx0 * dd2, py2 = my + vy0 * dd2, tx2 = Math.floor(px2), ty2 = Math.floor(py2), hb = at(tx2, ty2); /* no se dibuja la bala: va demasiado rápido; se ve solo dónde pega */
        if ((hb && hb !== own && !hb.hung) || (h.blockedTile && h.blockedTile(tx2, ty2))) { var dl0 = -dd2 / BUL_V; fx.push({ k: 'pum', x: px2, y: py2, t: dl0, L: 0.7 }); fx.push({ k: 'humo', x: px2, y: py2, t: dl0, L: 1.6, vx: 0.2, vy: -0.3 }); fx.push({ k: 'chispa', x: px2, y: py2, a: sa, t: dl0, L: 0.25 }); break; } }
      fx.push({ k: 'flash', x: mx, y: my, a: b.ang, t: 0, L: 0.2 });
      var bx2 = c.x + ux * (TUR_MZ - 0.35) + sx0 * TUR_SIDE, by2 = c.y + uy * (TUR_MZ - 0.35) + sy0 * TUR_SIDE, R = Math.random; /* el freno de boca: la mitad del gas sale por los costados */
      [-1, 1].forEach(function (sd) { fx.push({ k: 'jet', x: bx2, y: by2, a: b.ang + sd * Math.PI / 2, t: 0, L: 0.12 });
        for (var q = 0; q < 6; q++) { var sp = 1.6 + R() * 3.2, fw = 0.1 + R() * 1.1; fx.push({ k: 'humo', x: bx2 + sx0 * sd * 0.25, y: by2 + sy0 * sd * 0.25, t: 0, L: 1.6 + R() * 0.9, vx: sx0 * sd * sp + ux * fw, vy: sy0 * sd * sp + uy * fw, s0: 0.4 + R() * 0.25, s1: 1.6 + R() * 0.9, g: 0.78 + R() * 0.14, r: R() * 6 }); } });
      for (var q2 = 0; q2 < 9; q2++) { var spf = 1.5 + R() * 6, lat = (R() - 0.5) * 1.6; fx.push({ k: 'humo', x: mx + ux * 0.25, y: my + uy * 0.25, t: 0, L: 1.8 + R() * 1, vx: ux * spf + sx0 * lat, vy: uy * spf + sy0 * lat, s0: 0.5 + R() * 0.3, s1: 2 + R() * 1.2, g: 0.8 + R() * 0.12, r: R() * 6 }); }
      fx.push({ k: 'onda', x: mx, y: my, t: 0, L: 0.35 });
      var sx = -uy, sy = ux, ej = TUR_EJ || [TUR_SIDE + 0.25, 0]; fx.push({ k: 'casq', x: c.x + sx * ej[0] + ux * ej[1], y: c.y + sy * ej[0] + uy * ej[1], vx: sx * (1.6 + Math.random()) - ux * 0.5, vy: sy * (1.6 + Math.random()) - uy * 0.5, r: Math.random() * 6, vr: 8 + Math.random() * 6, t: 0, L: 6 });
      if (h.sfx) h.sfx('torreta'); dirty = dirty || false; return '';
    }
    function fxTick(dt) {
      for (var i = shots.length - 1; i >= 0; i--) { var s = shots[i], st2 = BUL_SP * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.d += st2;
        var wet = h.world && h.world.tileInfo && h.world.tileInfo(s.x, s.y).water;
        if (s.d >= BUL_R) { shots.splice(i, 1); fx.push({ k: wet ? 'agua' : 'pum', x: s.x, y: s.y, t: 0, L: wet ? 0.9 : 0.7 }); if (!wet) fx.push({ k: 'humo', x: s.x, y: s.y, t: 0, L: 1.6, vx: 0.2, vy: -0.3 }); } }
      for (var j = fx.length - 1; j >= 0; j--) { var f = fx[j]; f.t += dt; if (f.t < 0) { continue; } if (f.vx !== undefined) { var dmp = f.k === 'casq' ? Math.pow(0.02, dt) : f.s0 !== undefined ? Math.pow(0.12, dt) : Math.pow(0.4, dt); f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= dmp; f.vy *= dmp; if (f.vr) { f.r += f.vr * dt; f.vr *= dmp; } } if (f.t >= f.L) fx.splice(j, 1); }
    }
    function fxDraw(AM, ctx) {
      var lo = h.low, hi = h.high;
      fx.forEach(function (f) { if (f.t < 0 || !inView(f.x, f.y, ctx)) return; var u = f.t / f.L;
        if (f.k === 'casq') { var a = u > 0.75 ? 1 - (u - 0.75) / 0.25 : 1, Lq = f.t < 0.6 ? hi : lo; /* en el aire va por encima de la torreta; al caer queda en el suelo */ quad(Lq, f.x, f.y, 0.15, 0.29, f.r, null, 0.12, 0.12, 0.13, a, 3); quad(Lq, f.x, f.y, 0.1, 0.24, f.r, null, 0.8, 0.82, 0.86, a, 3); }
        else if (f.k === 'flash') { quad(hi, f.x, f.y, 1.1 * (1 - u * 0.5), 1.1 * (1 - u * 0.5), 0, AM.brillo, 1, 0.75, 0.3, 0.9 * (1 - u), 1); quad(hi, f.x + Math.cos(f.a) * 0.55, f.y + Math.sin(f.a) * 0.55, 0.34 * (1 - u * 0.5), 1.3 * (1 - u * 0.3), f.a + Math.PI / 2, null, 1, 0.88, 0.5, 1 - u, 3); quad(hi, f.x + Math.cos(f.a) * 0.6, f.y + Math.sin(f.a) * 0.6, 1.8 * (1 - u * 0.4), 1.8 * (1 - u * 0.4), 0, AM.brillo, 1, 0.6, 0.2, 0.55 * (1 - u), 1); }
        else if (f.k === 'humo') { var e0 = 1 - Math.pow(1 - u, 2), sz = f.s0 !== undefined ? f.s0 + (f.s1 - f.s0) * e0 : 0.5 + u * 1.3, gc = f.g || 0.55, ha = f.s0 !== undefined ? 0.75 * (1 - u) * (1 - u * 0.3) : 0.55 * (1 - u); if (f.s0 !== undefined) quad(hi, f.x, f.y, sz, sz, 0, null, gc, gc, gc * 0.98, ha, 7); else quad(hi, f.x, f.y, sz, sz, (f.r || 0) + u * 2, AM.sombra, gc, gc, gc + 0.01, ha, 0); }
        else if (f.k === 'jet') { var jl = 0.9 * (1 - u * 0.4), ca = Math.cos(f.a), sa = Math.sin(f.a); quad(hi, f.x + ca * jl * 0.55, f.y + sa * jl * 0.55, 0.32 * (1 - u), jl, f.a + Math.PI / 2, null, 1, 0.82, 0.4, 1 - u, 3); quad(hi, f.x + ca * 0.5, f.y + sa * 0.5, 0.9, 0.9, 0, AM.brillo, 1, 0.7, 0.3, 0.8 * (1 - u), 1); }
        else if (f.k === 'onda') { var ro = 0.6 + u * 3.2; quad(lo, f.x, f.y, ro, ro, 0, AM.sombra, 0.72, 0.66, 0.55, 0.35 * (1 - u), 0); }
        else if (f.k === 'pum') { var s2 = 0.4 + u * 1.6; quad(hi, f.x, f.y, s2, s2, 0, AM.brillo, 1, 0.6, 0.2, 0.85 * (1 - u), 1); quad(lo, f.x + 0.05, f.y + 0.08, 0.7 + u * 0.4, 0.7 + u * 0.4, 0, AM.sombra, 0.1, 0.08, 0.06, 0.5 * (1 - u * 0.6), 0); }
        else if (f.k === 'chispa') { for (var sp2 = 0; sp2 < 5; sp2++) { var aa = f.a + Math.PI + (sp2 - 2) * 0.45, rr = 0.2 + u * (0.6 + sp2 % 2 * 0.3); quad(hi, f.x + Math.cos(aa) * rr, f.y + Math.sin(aa) * rr, 0.05, 0.22, aa + Math.PI / 2, null, 1, 0.85, 0.45, 1 - u, 3); } }
        else if (f.k === 'agua') { var s3 = 0.3 + u * 1.4; quad(hi, f.x, f.y, s3, s3, 0, AM.brillo, 0.85, 0.95, 1, 0.7 * (1 - u), 1); } });
      /* la bala no se dibuja (V0.7.29.5): solo se ve el impacto */
    }
    function drawTurret(b, c, AM, lo, hi, dsh, remote) {
      var a = b.ang === undefined ? -Math.PI / 2 : b.ang, rc = (b.rec || 0) * 0.18, ux = Math.cos(a), uy = Math.sin(a);
      if (AM.torC0) { TUR_SIDE = 0.125; TUR_MZ = 3.8; TUR_EJ = [0.19, 0.19]; /* el tubito a la derecha del cilindro grande es la ventana de expulsión */ // diseño de Mewtty: 4 celdas a lo largo del cañón, de la punta hacia atrás
        var rcB = (b.rec || 0) * 0.3; // el cañón (adelante y atrás) retrocede; el cilindro grande del medio y la cabeza quedan quietos
        for (var sh = 0; sh < 2; sh++) ['torR', 'torC'].forEach(function (key) { var r0 = key === 'torR' ? rcB : 0; if (!AM[key + '0']) return; for (var k2 = 0; k2 < 4; k2++) { var off = -3 + 2 * k2, px = c.x - ux * (r0 + off), py = c.y - uy * (r0 + off); quad(hi, px + (sh ? 0 : 0.14), py + (sh ? 0 : 0.2), 2.012, 2.012, a + Math.PI / 2, AM[key + k2], sh ? dsh : 0, sh ? dsh : 0, sh ? dsh : 0, sh ? 1 : 0.3, 0); } }); }
      else { quad(hi, c.x - ux * rc + 0.12, c.y - uy * rc + 0.18, 1.9, 1.9, a + Math.PI / 2, AM.torCab, 0, 0, 0, 0.35, 0);
      quad(hi, c.x - ux * rc, c.y - uy * rc, 1.9, 1.9, a + Math.PI / 2, AM.torCab, dsh, dsh, dsh, 1, 0); }
      if (AM.torLuz) { var lsd = (27 - 16) / 16, lfw = -(9 - 16) / 16, lx = c.x - uy * lsd + ux * lfw, ly = c.y + ux * lsd + uy * lfw, lc = b.t !== 'torreta' ? [0.45, 0.47, 0.5] : !turShots(b) ? [1, 0.18, 0.12] : (b.oh || b.cd > 0) ? [1, 0.78, 0.12] : [0.25, 1, 0.3]; /* luz de estado: roja sin munición, amarilla recalentada o entre disparos, verde lista */
        quad(hi, lx, ly, 0.3, 0.3, 0, AM.torLuz, lc[0], lc[1], lc[2], 1, 0); if (b.t === 'torreta') quad(hi, lx, ly, 0.75, 0.75, 0, AM.brillo, lc[0], lc[1], lc[2], 0.5, 1); }
      if (b.up) { var ox3 = -uy, oy3 = ux, rcU = (b.rec || 0) * 0.3, P = function (dx, dy, rc) { var f = -(dy - 16) / 16 - (rc || 0), s = (dx - 16) / 16; return [c.x + ox3 * s + ux * f, c.y + oy3 * s + uy * f]; }, R2 = function (dx, dy, w, hh, r, g, bl, al, rc) { var q = P(dx, dy, rc); quad(hi, q[0], q[1], w / 16, hh / 16, a + Math.PI / 2, null, r, g, bl, al, 3); };
        if (hasUp(b, 'c')) { var D2 = function (dx, dy, len, al, rc) { var q = P(dx, dy, rc); quad(hi, q[0], q[1], 0.035, len / 16, a + Math.PI / 2 + 0.75, null, 0.97, 0.98, 1, al, 3); }; for (var yy = -25; yy <= -11; yy += 4.5) D2(18, yy, 2.4, 0.6, rcU); for (var yb = -42; yb <= -37; yb += 2.5) D2(18, yb, 4.4, 0.45, rcU); } /* cañón de cromo: el mismo cañón, con rayas diagonales claras de brillo */
        if (hasUp(b, 'd')) { R2(2.5, 18, 5.6, 14.6, 0.08, 0.09, 0.1, 1); R2(2.5, 18, 4.4, 13.4, 0.42, 0.45, 0.5, 1); R2(2.5, 13, 4.4, 2.2, 0.89, 0.71, 0.18, 1); R2(2.5, 23, 4.4, 2.2, 0.89, 0.71, 0.18, 1); R2(2.5, 18, 2.6, 2.6, 0.2, 0.22, 0.25, 1); R2(9.5, 17, 9, 1.6, 0.25, 0.27, 0.3, 1); } /* mecanismo de recarga rápida al costado, con su alimentador */
        if (hasUp(b, 'a')) { R2(28, 24, 6.6, 8.6, 0.08, 0.09, 0.1, 1); R2(28, 24, 5.4, 7.4, 0.3, 0.33, 0.37, 1); var ql = P(28, 21.5); quad(hi, ql[0], ql[1], 0.15, 0.15, 0, null, 0.95, 0.4, 0.15, 1, 3); if (b.al || remote) quad(hi, ql[0], ql[1], 0.6, 0.6, 0, AM.brillo, 1, 0.45, 0.15, 0.55 + 0.35 * Math.sin(time * 6), 1); R2(16, 30.5, 13, 3, 0.08, 0.09, 0.1, 1); R2(16, 30.5, 12, 2, 0.89, 0.71, 0.18, 1); } } /* cámara térmica con su lente (brilla en alerta) y motor de giro atrás */
      if (b.heat > 0.02) { var hv = b.heat, rcH = (b.rec || 0) * 0.3, ox2 = -uy * TUR_SIDE, oy2 = ux * TUR_SIDE, x0h = 1.3, x1h = TUR_MZ - 0.45; /* cañón al rojo: del cilindro grande hacia la punta, más rojo cerca de la recámara */
        for (var sg = 0; sg < 3; sg++) { var s0h = x0h + (x1h - x0h) * sg / 3, s1h = x0h + (x1h - x0h) * (sg + 1) / 3 + 0.02, md = (s0h + s1h) / 2 - rcH, fr = 1 - sg * 0.28, hx = c.x + ox2 + ux * md, hy = c.y + oy2 + uy * md; quad(hi, hx, hy, 0.12, s1h - s0h, a + Math.PI / 2, null, 1, 0.28 + 0.45 * hv * (1 - fr * 0.4), 0.06, Math.min(1, hv * fr * 1.1), 3); quad(hi, hx, hy, 0.5, s1h - s0h + 0.3, a + Math.PI / 2, AM.brillo, 1, 0.35, 0.1, 0.3 * hv * fr, 1); } }
      if (!remote && turM === b) { var L = TUR_MZ + 0.3, ox = -uy * TUR_SIDE, oy = ux * TUR_SIDE; for (var k = 1; k <= 6; k++) quad(hi, c.x + ox + ux * (L + k * 1.6), c.y + oy + uy * (L + k * 1.6), 0.16, 0.16, Math.PI / 4, null, 1, 0.3, 0.25, 0.85 - k * 0.1, 3); }
    }
    // ---- fábrica de armamento (8 x 8): la base se imprime en la cama izquierda y la parte que gira en la derecha, al mismo tiempo; después la grúa puente levanta la parte que gira, la lleva sobre la base y la baja ----
    var FAB_A = -Math.PI / 2;
    function fabGeo(b) { return { LX: b.x + 2.25, RX: b.x + 5.75, PY: b.y + 5, PK: b.x + 7.35 }; }
    var HEAD_Y0 = 2.12, HEAD_Y1 = -3.8; // de dónde a dónde llega la parte que gira (casillas desde el centro de giro): atrás el cuadrado del fondo, adelante el freno de boca
    function headCell(AM, hi, key, k2, cx, cy, g, r, gg, bl, al) { var uv = AM[key + k2]; if (!uv || g <= 0) return; var cy0 = cy + (-3 + 2 * k2), hgt = 2.012 * g, my = cy0 + (1 - g) * 1.006; quad(hi, cx, my, 2.012, hgt, 0, g >= 1 ? uv : [uv[0], uv[3] - (uv[3] - uv[1]) * g, uv[2], uv[3]], r, gg, bl, al, 0); }
    function headAll(AM, hi, cx, cy, lift, dsh) { var sx = 0.14 + 0.55 * lift, sy = 0.2 + 0.7 * lift; ['torR', 'torC'].forEach(function (key) { for (var k2 = 0; k2 < 4; k2++) headCell(AM, hi, key, k2, cx + sx, cy + sy, 1, 0, 0, 0, 0.3 - 0.08 * lift); }); ['torR', 'torC'].forEach(function (key) { for (var k2 = 0; k2 < 4; k2++) headCell(AM, hi, key, k2, cx, cy, 1, dsh, dsh, dsh, 1); }); }
    function fabPhase(f, G) { // dónde va la parte que gira y la grúa, según el avance
      var o = { hx: G.RX, lift: 0, cx: G.PK, hook: false, on: false };
      if (f < 0.7) return o; var u = (f - 0.7) / 0.3, sm = function (v) { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      if (u < 0.15) { o.cx = G.PK + (G.RX - G.PK) * sm(u / 0.15); return o; }
      o.hook = true;
      if (u < 0.3) { o.cx = G.RX; o.lift = sm((u - 0.15) / 0.15); return o; }
      if (u < 0.7) { o.lift = 1; o.cx = o.hx = G.RX + (G.LX - G.RX) * sm((u - 0.3) / 0.4); return o; }
      o.hx = o.cx = G.LX;
      if (u < 0.85) { o.lift = 1 - sm((u - 0.7) / 0.15); return o; }
      o.hook = false; o.lift = 0; o.cx = G.LX + (G.PK - G.LX) * sm((u - 0.85) / 0.15); return o;
    }
    function drawCrane(b, AM, hi, cx, PY, hook, lift) { // grúa puente de dos vigas (se ve lo que lleva por el medio), que corre por los rieles; el carro con las pinzas va al medio
      var y0 = b.y + 0.22, y1 = b.y + 7.78, L = y1 - y0, my = (y0 + y1) / 2, G = 0.5;
      [-1, 1].forEach(function (sd) { var gx = cx + sd * G; quad(hi, gx + 0.1, my + 0.14, 0.18, L, 0, null, 0, 0, 0, 0.22, 3); quad(hi, gx, my, 0.18, L, 0, null, 0.1, 0.11, 0.12, 1, 3); quad(hi, gx, my, 0.11, L - 0.06, 0, null, 0.89, 0.71, 0.18, 1, 3); for (var yy = y0 + 0.3; yy < y1 - 0.2; yy += 0.5) quad(hi, gx, yy, 0.11, 0.06, 0, null, 0.12, 0.12, 0.1, 0.7, 3); });
      [y0, y1].forEach(function (y) { quad(hi, cx, y, 1.3, 0.34, 0, null, 0.1, 0.11, 0.12, 1, 3); quad(hi, cx, y, 1.22, 0.26, 0, null, 0.45, 0.48, 0.52, 1, 3); quad(hi, cx, y, 0.9, 0.06, 0, null, 0.89, 0.71, 0.18, 1, 3); });
      // carro: dos travesaños entre las vigas, con las pinzas que agarran el cilindro grande
      [-0.32, 0.32].forEach(function (dy) { quad(hi, cx, PY + dy, 1.18, 0.16, 0, null, 0.1, 0.11, 0.12, 1, 3); quad(hi, cx, PY + dy, 1.12, 0.1, 0, null, 0.55, 0.58, 0.62, 1, 3); });
      var cl = hook ? 0.26 : 0.4; [-1, 1].forEach(function (sd) { quad(hi, cx + 0.125 + sd * cl, PY, 0.12, 0.5, 0, null, 0.12, 0.12, 0.14, 1, 3); quad(hi, cx + 0.125 + sd * cl, PY, 0.06, 0.42, 0, null, 0.89, 0.71, 0.18, 1, 3); });
      quad(hi, cx + 0.45, PY - 0.32, 0.12, 0.12, 0, null, hook ? 1 : 0.35, hook ? 0.45 : 0.9, hook ? 0.25 : 0.4, 1, 3);
    }
    function printBar(b, AM, hi, x0, x1, py, px, on) { var mx = (x0 + x1) / 2, w = x1 - x0, sw = on ? Math.sin(time * 9) * 0.25 : 0;
      quad(hi, mx, py, w, 0.2, 0, null, 0.1, 0.11, 0.12, 0.95, 3); quad(hi, mx, py, w - 0.06, 0.11, 0, null, 0.62, 0.66, 0.7, 1, 3);
      quad(hi, px + sw, py, 0.3, 0.3, 0, null, 0.2, 0.22, 0.25, 1, 3); if (on) { quad(hi, px + sw, py, 0.1, 0.1, 0, null, 1, 0.8, 0.35, 1, 3); quad(hi, px + sw, py, 0.9, 0.9, 0, AM.brillo, 1, 0.75, 0.3, 0.55, 1); } }
    function drawFab(b, c, AM, lo, hi, dsh, remote) {
      var G = fabGeo(b), FC = h.FC || [0.55, 1, 0.62], uvB = AM.iTorreta, on = !!(b.on || remote);
      if (b.fl && !b.fh) { // lista: la torreta armada en la cama de la base, con las esquinas parpadeando
        if (uvB) quad(hi, G.LX, G.PY, 2, 2, 0, uvB, dsh, dsh, dsh, 1, 0);
        headAll(AM, hi, G.LX, G.PY, 0, dsh); if (b.fu) drawTurret({ ang: FAB_A, rec: 0, up: b.fu }, { x: G.LX, y: G.PY }, AM, lo, hi, dsh, true); drawCrane(b, AM, hi, G.PK, G.PY, false, 0);
        if (b.fg) { var fp2 = 1 - Math.max(0, Math.min(1, (b.ft2 || 0) / TUP[b.fg].t)), yb = G.PY + 2.1 - 5.9 * ((fp2 * 3) % 1); printBar(b, AM, hi, b.x + 0.4, b.x + 3.85, yb, G.LX + 0.125, !!(b.on || remote)); }
        var bl = 0.5 + 0.5 * Math.sin(time * 5); [[0.5, 0.5], [3.85, 0.5], [0.5, 7.5], [3.85, 7.5]].forEach(function (p) { quad(hi, b.x + p[0], b.y + p[1], 0.8, 0.8, 0, AM.brillo, FC[0], FC[1], FC[2], 0.5 * bl, 1); });
        return; }
      if (!b.fk) { drawCrane(b, AM, hi, G.PK, G.PY, false, 0); return; }
      var f = 1 - Math.max(0, Math.min(1, (b.ft || 0) / FAB_T)), P = fabPhase(f, G);
      // base: de abajo hacia arriba, en la cama izquierda
      var fb = Math.min(1, f / 0.35);
      if (uvB && fb > 0) { var hb = 2 * fb; quad(hi, G.LX, G.PY + 1 - hb / 2, 2, hb, 0, fb >= 1 ? uvB : [uvB[0], uvB[3] - (uvB[3] - uvB[1]) * fb, uvB[2], uvB[3]], dsh, dsh, dsh, 1, 0); }
      if (fb < 1) printBar(b, AM, hi, b.x + 0.4, b.x + 3.85, G.PY + 1 - 2 * fb, G.LX, on);
      // parte que gira: de atrás hacia la punta, en la cama derecha (o colgando de la grúa)
      if (f < 0.7) { var py = G.PY + HEAD_Y0 + (HEAD_Y1 - HEAD_Y0) * (f / 0.7); /* el cabezal va de la pieza de atrás a la punta, siempre dentro de la cama */ for (var k2 = 3; k2 >= 0; k2--) { var cy0 = G.PY + (-3 + 2 * k2), g = Math.max(0, Math.min(1, (cy0 + 1 - py) / 2)); if (g <= 0) break; headCell(AM, hi, 'torR', k2, G.RX, G.PY, g, dsh, dsh, dsh, 1); headCell(AM, hi, 'torC', k2, G.RX, G.PY, g, dsh, dsh, dsh, 1); }
        printBar(b, AM, hi, b.x + 4.15, b.x + 7.6, py, G.RX + 0.125, on); }
      else headAll(AM, hi, P.hx, G.PY, P.lift, dsh);
      drawCrane(b, AM, hi, P.cx, G.PY, P.hook, P.lift);
      // raya de carga al frente
      var bw = 7, by2 = b.y + 7.93; quad(hi, c.x, by2, bw + 0.1, 0.14, 0, null, 0.06, 0.07, 0.08, 0.95, 3); quad(hi, c.x - bw / 2 + bw * f / 2, by2, bw * f, 0.09, 0, null, FC[0], FC[1], FC[2], 1, 3);
    }
    function fabCard(b, l, btns) {
      if (b.p < 1) return; var C = T.torreta.cost;
      if (b.fl) l.push(b.fh ? 'Tu dron lleva la torreta: suéltala con SOLTAR.' : 'Torreta A-99 lista. En el modo VISTA acerca el dron y toca ENGANCHAR para llevarla.');
      else if (b.fk) l.push((b.ft / FAB_T < 0.3 ? 'Armando la torreta A-99: la grúa monta la parte que gira sobre la base · ' : 'Imprimiendo una torreta A-99 (la base y la parte que gira, cada una en su cama): ') + Math.round((1 - b.ft / FAB_T) * 100) + '% · faltan ' + Math.ceil(b.ft) + ' s' + (b.on ? '.' : ' (sin energía: está parada).'));
      else l.push('Una torreta A-99 cuesta ' + h.costTxt(C) + ' y tarda ' + FAB_T + ' s en imprimirse, con energía.');
      if (b.fl && !b.fh) { var fu = b.fu || ''; if (b.fg) l.push('Poniendo la mejora ' + TUP[b.fg].n.toLowerCase() + ': faltan ' + Math.ceil(b.ft2 || 0) + ' s' + (b.on ? '.' : ' (sin energía: está parada).')); l.push(fu ? 'Tiene: ' + fu.split('').map(function (k) { return TUP[k].n.toLowerCase(); }).join(', ') + '.' : 'Sin mejoras todavía.');
        var left = TUP_K.filter(function (k) { return fu.indexOf(k) < 0; }); if (left.length) l.push('Mejoras que puedes ponerle:'); left.forEach(function (k) { l.push('· ' + TUP[k].n + ': ' + h.costTxt(TUP[k].cost) + '. ' + TUP[k].d.charAt(0).toUpperCase() + TUP[k].d.slice(1) + '.'); });
        TUP_K.forEach(function (k) { if (fu.indexOf(k) >= 0) return; var U = TUP[k]; btns.push([U.n.toUpperCase(), function () { if (b.fg || (b.fu || '').indexOf(k) >= 0) return; if (!h.payable(U.cost)) { h.toast(U.n + ' cuesta ' + h.costTxt(U.cost) + '.'); return; } h.pay(U.cost); b.fg = k; b.ft2 = U.t; h.save(); h.toast('Poniendo ' + U.n.toLowerCase() + ': ' + U.d + '. Tarda ' + U.t + ' s con energía.'); }, !!b.fg || !h.payable(U.cost)]); });
        l.push('Para mejorar una torreta ya puesta, engánchala con el dron y suéltala sobre la fábrica vacía.'); }
      var can = !b.fk && !b.fl, pay = h.payable(C);
      btns.push([b.fk ? 'IMPRIMIENDO TORRETA…' : b.fl ? 'TORRETA LISTA' : 'FABRICAR TORRETA A-99 · ' + h.costTxt(C), function () { if (!can) return; if (!h.payable(C)) { h.toast('Una torreta A-99 cuesta ' + h.costTxt(C) + '.'); return; } h.pay(C); b.fk = 'torreta'; b.ft = FAB_T; h.save(); h.toast('Imprimiendo la torreta A-99: con toda la energía tarda ' + FAB_T + ' s.'); }, !can || !pay, 'prim']);
    }
    // ---- el dron engancha torretas (puestas o listas en la fábrica) y las suelta donde quieras ----
    function rD(x, y, x0, y0, w, hh) { var dx = Math.max(x0 - x, 0, x - (x0 + w)), dy = Math.max(y0 - y, 0, y - (y0 + hh)); return Math.hypot(dx, dy); }
    function hookNear(x, y) { var best = null; list().forEach(function (b) { if (b.p < 1 || b.hung) return; var isF = b.t === 'fabArm' && b.fl && !b.fh; if (!(b.t === 'torreta' || b.t === 'estDron' || isF)) return; var n = T[b.t].s, d = rD(x, y, b.x, b.y, n, n), c = centerOf(b); if (d <= 2 && (!best || d < best.d)) best = { b: b, fab: !!isF, d: d, cd: Math.hypot(c.x - x, c.y - y) }; }); return best; }
    function hookLift(it) { var b = it.b; if (list().indexOf(b) < 0) return 'Ya no está.'; if (it.fab) { if (!b.fl) return 'La torreta ya no está lista.'; b.fh = true; } else { if (turM === b) turM = null; b.hung = true; } dirty = true; selB = null; return ''; }
    function hookPut(it, x0, y0) {
      var b = it.b, L = list(), i = L.indexOf(b); if (i < 0) return 'Ya no está.';
      if (!it.fab && b.t === 'torreta') { var fA = null; L.forEach(function (o) { if (o.t === 'fabArm' && o.p >= 1 && x0 + 1 >= o.x && x0 + 1 <= o.x + 8 && y0 + 1 >= o.y && y0 + 1 <= o.y + 8) fA = o; }); /* soltarla sobre la fábrica: entra a la cama para mejorarla */
        if (fA) { if (fA.fk || fA.fl) return 'La fábrica está ocupada: espera a que quede vacía.'; L.splice(i, 1); fA.fl = 1; fA.fh = false; fA.fu = b.up || ''; var rf = {}; var ib3 = b.inb || {}; ['a99', 'a99L', 'a99P'].forEach(function (k) { if (ib3[k]) rf[k] = ib3[k]; }); if (Object.keys(rf).length) h.refund(rf); dirty = true; h.save(); return ''; } }
      if (!it.fab) { L.splice(i, 1); dirty = true; }
      var why = canPlace(it.fab ? 'torreta' : b.t, x0, y0, true);
      if (!it.fab) { L.splice(i, 0, b); dirty = true; }
      if (why) return why;
      if (it.fab) { var fu2 = b.fu || ''; b.fl = 0; b.fh = false; b.fu = ''; b = { t: 'torreta', x: x0, y: y0, p: 1, ang: -Math.PI / 2 }; if (fu2) b.up = fu2; L.push(b); }
      else { b.x = x0; b.y = y0; b.hung = false; }
      dirty = true; if (h.clearTile) tilesOf(b).forEach(function (t) { h.clearTile(t[0], t[1]); }); h.save(); return '';
    }
    function hookCancel(it) { if (it.fab) it.b.fh = false; else it.b.hung = false; dirty = true; }
    function drawHung(AM, x, y, it) { var lo = h.low, hi = h.high; if (it && !it.fab && it.b.t === 'estDron') { var spE = it.b.lv >= 2 && AM.iEstDron2 ? AM.iEstDron2 : AM.iEstDron; quad(hi, x + 1.4, y + 1.8, 4.2, 4.2, 0, AM.sombra, 0, 0, 0, 0.3, 0); if (spE) quad(hi, x, y, 4, 4, 0, spE, 1, 1, 1, 1, 0); return; } if (!AM.iTorreta) return; quad(hi, x + 1.1, y + 1.4, 2.1, 2.1, 0, AM.sombra, 0, 0, 0, 0.3, 0); quad(hi, x, y, 2, 2, 0, AM.iTorreta, 1, 1, 1, 1, 0); drawTurret({ ang: -Math.PI / 2, rec: 0, up: it ? (it.fab ? it.b.fu : it.b.up) || '' : '' }, { x: x, y: y }, AM, lo, hi, 1, true); }
    var turM = null; // la torreta que estás manejando a mano
    // lo que guarda se ve en sus 4 cajones (los 4 materiales que más tiene) y el dron grande vuela encima
    function drawAlijo(b, c, AM, lo, hi, dsh, remote) {
      var ib = b.inb || {}, ks = Object.keys(ib).filter(function (k) { return ib[k] > 0; }).sort(function (a, e) { return ib[e] - ib[a]; }).slice(0, 4), O = [[-0.47, -0.47], [0.47, -0.47], [-0.47, 0.47], [0.47, 0.47]];
      ks.forEach(function (k, i) { itemQ(lo, AM, k, c.x + O[i][0], c.y + O[i][1], 0.5, i * 0.6); var f = Math.min(1, ib[k] / 50); if (f > 0.35) itemQ(lo, AM, k, c.x + O[i][0] + 0.12, c.y + O[i][1] + 0.08, 0.42, i + 1.7); });
      if (!T[b.t].dron || !AM.drone4) return;
      var D = !remote && b.dr ? b.dr : { x: c.x, y: c.y - 0.1, ang: 0, ph: 'casa', n: 0 }; if (D.ph === 'casa') drawDrone(b, D, AM, lo, hi);
      if (!remote && selB === b) { var tg = alijoTarget(b); if (tg) { var tc = centerOf(tg); seg(hi, c.x, c.y, tc.x, tc.y, 0.07, null, 1, 0.85, 0.3, 0.75, 2); } }
    }
    function drawDrone(b, D, AM, lo, hi) { if (!AM.drone4) return; var fly = D.ph !== 'casa', bob = fly ? Math.sin(time * 6 + b.x) * 0.04 : 0, sh = fly ? 0.55 : 0.18;
      quad(lo, D.x + sh, D.y + sh + 0.1, 1.5, 1.5, D.ang || 0, AM.sombra, 0, 0, 0, fly ? 0.28 : 0.4, 0);
      if (D.n > 0 && D.k) { quad(hi, D.x, D.y + bob, 0.56, 0.56, D.ang || 0, null, 0.2, 0.18, 0.16, 1, 3); itemQ(hi, AM, D.k, D.x, D.y + bob, 0.46, D.ang || 0); }
      quad(hi, D.x, D.y + bob, 1.7, 1.7, D.ang || 0, AM.drone4, 1, 1, 1, 1, 0); }
    // ---- alijo y alijo con dron ----
    function inbN(b) { var n = 0, ib = b.inb || {}; for (var k in ib) n += ib[k] || 0; return n; }
    function takeK(b, want) { var ib = b.inb || {}; if (want) return (ib[want] || 0) > 0 ? want : ''; var best = '', bn = 0; for (var k in ib) if ((ib[k] || 0) > bn) { bn = ib[k]; best = k; } return best; }
    function takeN(b, k, n) { b.inb[k] -= n; if (b.inb[k] <= 0) delete b.inb[k]; }
    function alijoTarget(b) { if (!b.dt) return null; var tg = at(b.dt[0], b.dt[1]); return tg && tg !== b && T[tg.t] && T[tg.t].store && tg.p >= 1 ? tg : null; }
    function storeTick(b, dt) {
      if (b.inb && (b.tm = (b.tm || 0) + dt) > 0.25) { b.tm = 0; if (!storeDesc(b)) { var ks = Object.keys(b.inb).filter(function (k) { return b.inb[k] > 0; }); for (var r0 = ks.length - 1; r0 > 0; r0--) { var rj = Math.floor(Math.random() * (r0 + 1)), tq = ks[r0]; ks[r0] = ks[rj]; ks[rj] = tq; } for (var q = 0; q < ks.length; q++) if (pushOut(b, ks[q], true)) { takeN(b, ks[q], 1); break; } } } /* sin descargador pegado saca lo que tiene al azar; con descargador, sale solo por él */
      if (!T[b.t].dron) return;
      var hm = centerOf(b), D = b.dr || (b.dr = { x: hm.x, y: hm.y - 0.1, ph: 'casa', n: 0, k: '', ang: 0 }), tg = alijoTarget(b);
      if (D.ph === 'ida' && !tg) D.ph = 'vuelta';
      if (D.ph !== 'casa') { var goal = D.ph === 'ida' ? centerOf(tg) : { x: hm.x, y: hm.y - 0.1 }, dx = goal.x - D.x, dy = goal.y - D.y, L = Math.hypot(dx, dy), sp = DR_SP * dt; b.on = true;
        if (L > 0.05) D.ang = Math.atan2(dy, dx) + Math.PI / 2;
        if (L <= sp) { D.x = goal.x; D.y = goal.y; droneArrive(b, D, tg); } else { D.x += dx / L * sp; D.y += dy / L * sp; } return; }
      b.on = false;
      // en casa: primero descarga lo que trae
      if (D.n > 0) { var put = Math.min(ALIJO_CAP - inbN(b), D.n); if (put > 0) { b.inb = b.inb || {}; b.inb[D.k] = (b.inb[D.k] || 0) + put; D.n -= put; } if (D.n > 0) { b.why = 'Su alijo está lleno: el dron no puede descargar.'; return; } D.k = ''; }
      if (!tg) { b.why = b.dt ? 'El otro alijo ya no está.' : 'Sin destino: elige otro alijo en el modo COMANDO.'; return; }
      var tc = centerOf(tg); if (Math.hypot(tc.x - hm.x, tc.y - hm.y) > DR_R) { b.why = 'El otro alijo está muy lejos: el dron llega hasta ' + DR_R + ' casillas.'; return; }
      if ((D.w = (D.w || 0) + dt) < 0.8) return; D.w = 0; var nm = b.dk ? h.NAMES[b.dk].toLowerCase() : 'nada';
      if (b.dm === 'T') { if (!takeK(tg, b.dk)) { b.why = 'El otro alijo no tiene ' + nm + '.'; return; } if (inbN(b) >= ALIJO_CAP) { b.why = 'Su alijo está lleno.'; return; } b.why = ''; D.ph = 'ida'; return; }
      var kl = takeK(b, b.dk); if (!kl) { b.why = 'Su alijo no tiene ' + nm + ' para llevar.'; return; } var room = ALIJO_CAP - inbN(tg); if (room <= 0) { b.why = 'El otro alijo está lleno.'; return; }
      var n = Math.min(Math.round(DR_CAP * (kl === 'a99L' ? 2 : kl === 'a99P' ? 0.5 : 1)), b.inb[kl], room); takeN(b, kl, n); D.k = kl; D.n = n; b.why = ''; D.ph = 'ida';
    }
    function droneArrive(b, D, tg) {
      if (D.ph === 'vuelta') { D.ph = 'casa'; return; }
      if (tg) { tg.inb = tg.inb || {};
        if (b.dm === 'T') { var kt = takeK(tg, b.dk); if (kt) { var n = Math.min(Math.round(DR_CAP * (kt === 'a99L' ? 2 : kt === 'a99P' ? 0.5 : 1)), tg.inb[kt], ALIJO_CAP - inbN(b)); if (n > 0) { takeN(tg, kt, n); D.k = kt; D.n = n; } } }
        else if (D.n > 0) { var put = Math.min(D.n, ALIJO_CAP - inbN(tg)); tg.inb[D.k] = (tg.inb[D.k] || 0) + put; D.n -= put; if (!D.n) D.k = ''; } }
      D.ph = 'vuelta';
    }
    function alijoCard(b, l, btns) {
      var ib = b.inb || {}, ks = Object.keys(ib).filter(function (k) { return ib[k] > 0; }).sort(function (a, c) { return ib[c] - ib[a]; });
      l.push('Tiene ' + inbN(b) + ' de ' + ALIJO_CAP + (ks.length ? ': ' + ks.slice(0, 6).map(function (k) { return h.NAMES[k] + ' ' + ib[k]; }).join(' · ') + (ks.length > 6 ? ' y más.' : '.') : '. Está vacío.'));
      l.push(storeDesc(b) ? 'Salida: por su descargador (el filtro va en el descargador).' : 'Salida: saca lo que tiene al azar a las cintas de al lado. Para elegir qué sale, pégale un descargador.');
      var cmd = h.mode && h.mode() === 'comando';
      if (!T[b.t].dron) return;
      var tg = alijoTarget(b), D = b.dr;
      l.push(tg ? 'Dron: ' + (b.dm === 'T' ? 'trae' : 'lleva') + ' ' + (b.dk ? h.NAMES[b.dk].toLowerCase() : 'de todo') + ' ' + (b.dm === 'T' ? 'desde' : 'a') + ' el ' + T[tg.t].n.toLowerCase() + ' a ' + Math.round(Math.hypot(centerOf(tg).x - centerOf(b).x, centerOf(tg).y - centerOf(b).y)) + ' casillas, hasta ' + DR_CAP + ' por viaje.' : 'Dron: sin destino.');
      if (D && D.n > 0) l.push('Lleva ' + D.n + ' de ' + h.NAMES[D.k].toLowerCase() + '.'); if (b.why) l.push(b.why);
      if (!cmd) { l.push('El destino, si lleva o trae y qué material se cambian en el modo COMANDO.'); return; }
      if (pickA === b) { btns.push(['CANCELAR', function () { pickA = null; }]); return; }
      btns.push(['ELEGIR DESTINO', function () { pickA = b; h.toast('Toca otro alijo: hasta ' + DR_R + ' casillas.'); }, false, tg ? '' : 'prim']);
      btns.push([b.dm === 'T' ? 'MODO: TRAE' : 'MODO: LLEVA', function () { b.dm = b.dm === 'T' ? '' : 'T'; h.save(); }]);
      btns.push(['🔍 MATERIAL: ' + (b.dk ? h.NAMES[b.dk].toUpperCase() : 'TODO'), function () { var bb = b; if (h.pick) h.pick('MATERIAL DEL DRON', bb.dk || 'hierro', function (k) { bb.dk = k; h.save(); }); }]);
      if (b.dk) btns.push(['DE TODO', function () { b.dk = ''; h.save(); }]);
      if (b.dt) btns.push(['QUITAR DESTINO', function () { b.dt = null; h.save(); }]);
    }
    var pickA = null;
    // modo COMANDO: elegir el alijo de destino, o tocar un alijo con dron para verlo
    function cmdTap(x, y) {
      var b = at(Math.floor(x), Math.floor(y));
      if (pickA) { if (list().indexOf(pickA) < 0) { pickA = null; return false; }
        if (!b || !T[b.t].store || b.p < 1) { h.toast('Toca otro alijo.'); return true; } if (b === pickA) { h.toast('Ese es el mismo alijo: toca otro.'); return true; }
        var c1 = centerOf(pickA), c2 = centerOf(b); if (Math.hypot(c1.x - c2.x, c1.y - c2.y) > DR_R) { h.toast('Muy lejos: el dron llega hasta ' + DR_R + ' casillas.'); return true; }
        pickA.dt = [b.x, b.y]; selB = pickA; pickA = null; h.save(); h.toast('Listo: el dron ya tiene destino.'); return true; }
      if (b && T[b.t].dron && b.p >= 1) { selB = b; return true; } return false;
    }
    function bridgeOut(b) { for (var r = 1; r <= BRIDGE_R; r++) { var o = at(b.x + DIRV[b.r][0] * r, b.y + DIRV[b.r][1] * r); if (o && o.t === 'puenteC' && o.r === b.r && o.p >= 1) return o; } return null; }

    // ---- construir con el dron ----
    function buildTick(dt, pos, AM) {
      var L = list(), FC = h.FC;
      for (var i = 0; i < L.length; i++) {
        var b = L[i]; if (b.p >= 1) continue;
        if (b.t === 'hidro') {
          var tl = hTiles(b), nx = tl[Math.min(tl.length - 1, b.n || 0)]; if (!nx) continue;
          if (Math.hypot(nx[0] + 0.5 - pos.x, nx[1] + 0.5 - pos.y) > h.BUILD_RANGE) continue;
          b.tp = (b.tp || 0) + dt; seg(h.high, pos.x, pos.y, nx[0] + 0.5, nx[1] + 0.5, 0.12, null, FC[0], FC[1], FC[2], 0.85, 2);
          if (b.tp >= 0.9) { b.tp = 0; if (!h.payable(T.hidro.costTile)) { if (!b.warnT || time - b.warnT > 8) { b.warnT = time; h.toast('Faltan materiales para la central: ' + h.costTxt(T.hidro.costTile) + ' por casilla.'); } continue; } h.pay(T.hidro.costTile); b.n = (b.n || 0) + 1; if (b.n >= tl.length) { b.p = 1; dirty = true; h.toast('Central hidroeléctrica lista: ' + (b.w || 0) + ' de energía. Conéctala con nodos.'); } h.save(); }
          continue;
        }
        var c = centerOf(b); if (Math.hypot(c.x - pos.x, c.y - pos.y) > h.BUILD_RANGE) continue;
        b.p = Math.min(1, b.p + dt * (globalThis.__exBM || 1) / (T[b.t].s === 2 ? 4 : 1.2));
        seg(h.high, pos.x, pos.y, c.x, c.y, 0.1, null, FC[0], FC[1], FC[2], 0.8, 2);
        if (b.p >= 1) { dirty = true; h.save(); if (b.t === 'faro' && h.zoneChanged) { h.zoneChanged(); h.toast('Faro de zona listo: tu zona de construcción creció.'); } }
        break; // de a uno
      }
    }

    // ---- dibujar ----
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    // ensambladora por dentro: piso con las máquinas, lo que corre por las cintas, la bobina, la prensa, el pórtico y los dos brazos; encima las paredes de metal y el techo de vidrio
    var ENS_PATH = [[34, 79], [214, 79], [214, 135], [71, 135], [71, 193], [232, 193]], ENS_LEN = 0;
    for (var ep = 1; ep < ENS_PATH.length; ep++) ENS_LEN += Math.abs(ENS_PATH[ep][0] - ENS_PATH[ep - 1][0]) + Math.abs(ENS_PATH[ep][1] - ENS_PATH[ep - 1][1]);
    function ensAt(s) { for (var q = 1; q < ENS_PATH.length; q++) { var a = ENS_PATH[q - 1], e = ENS_PATH[q], L = Math.abs(e[0] - a[0]) + Math.abs(e[1] - a[1]); if (s <= L) { var f = s / L; return [a[0] + (e[0] - a[0]) * f, a[1] + (e[1] - a[1]) * f, q]; } s -= L; } return null; }
    function drawEns(b, c, AM, lo, dsh, remote) {
      var dtE = b._et === undefined ? 0 : Math.min(0.1, Math.max(0, time - b._et)); b._et = time; if (b.on) b._ea = (b._ea || 0) + dtE; var A = b._ea || 0;
      function P(px, py) { return [c.x + (px - 128) / 128, c.y + (py - 128) / 128]; }
      for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) quad(lo, c.x + (i - 0.5), c.y + (j - 0.5), 1.006, 1.006, 0, AM['ensP' + i + j], dsh, dsh, dsh, 1, 0);
      // piezas por las cintas: cobre hasta la bobina, cable hasta la prensa, circuito hasta el pórtico y después procesador
      if (b.on || b._ea) for (var s0 = (A * 26) % 30; s0 < ENS_LEN; s0 += 30) { var e = ensAt(s0); if (!e) continue; var k = e[2] === 1 ? 'cobre' : e[2] === 2 ? 'cable' : e[2] === 3 ? (e[0] > 132 ? 'cable' : 'circuito') : e[2] === 4 ? 'circuito' : (e[0] < 163 ? 'circuito' : 'procesador'), pp = P(e[0], e[1]); itemQ(lo, AM, k, pp[0], pp[1], 0.17, 0); }
      var sp = P(214, 79); quad(lo, sp[0], sp[1], 0.4, 0.4, A * 5, AM.ensBob, dsh, dsh, dsh, 1, 0);
      // prensa: baja y sube; chispa cuando aprieta
      var pr = Math.max(0, Math.sin(A * 3)), pc = P(132, 135); quad(lo, pc[0], pc[1], 0.2 + 0.02 * pr, 0.2 + 0.02 * pr, 0, null, 0.35 - 0.12 * pr, 0.38 - 0.12 * pr, 0.42 - 0.12 * pr, 1, 3); if (b.on && pr > 0.9) quad(lo, pc[0], pc[1], 0.35, 0.35, 0, AM.brillo, 1, 0.85, 0.4, 0.6, 1);
      // pórtico: el cabezal va y viene sobre la línea 3
      var gx = 163 + Math.sin(A * 2.2) * 18, gp = P(gx, 193); quad(lo, gp[0], gp[1], 0.3, 0.33, 0, AM.ensCab, dsh, dsh, dsh, 1, 0);
      // brazos: uno pasa de la línea 1 a la 2, el otro de la 2 a la 3
      [[150, 107, 0], [112, 167, 1.7]].forEach(function (a) { var ap = P(a[0], a[1]), ang = Math.PI / 2 * Math.sin(A * 1.6 + a[2]) + (a[2] ? Math.PI : 0); quad(lo, ap[0], ap[1], 0.62, 0.62, ang, AM.ensBrazo, dsh, dsh, dsh, 1, 0); });
      if (b.on) { var lp = P(128, 128), gl = 0.6 + 0.4 * Math.sin(time * 4); quad(lo, lp[0], lp[1], 1.6, 1.6, 0, AM.brillo, 0.6, 0.9, 1, 0.08 * gl, 1); }
      for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) quad(lo, c.x + (i - 0.5), c.y + (j - 0.5), 1.006, 1.006, 0, AM['ensT' + i + j], dsh, dsh, dsh, 1, 0);
    }
    // un dibujo partido en 2 x 2 (para que se vea nítido), que puede girar
    function split2(lay, AM, key, x, y, S, ang, r, g, bl, a, k) { var ca = Math.cos(ang), sa = Math.sin(ang), hS = S / 4; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var ox = (i - 0.5) * S / 2, oy = (j - 0.5) * S / 2; quad(lay, x + ox * ca - oy * sa, y + ox * sa + oy * ca, S / 2 * 1.006, S / 2 * 1.006, ang, AM[key + i + j], r, g, bl, a, k); } }
    // recolector de arena (la criba gira, cae arena por la canaleta y se junta en la tolva) y generador eólico (base, góndola mirando al viento y aspas vistas desde arriba)
    function drawWindSand(b, c, AM, lo, hi, dsh, ghost, gc, ga, k, i, remote) {
      var dtA = b._wt === undefined ? 0 : Math.min(0.1, Math.max(0, time - b._wt)); b._wt = time;
      if (b.t === 'arenero') {
        split2(lo, AM, 'arenS', c.x, c.y, 2, 0, gc[0] * dsh, gc[1] * dsh, gc[2] * dsh, ga, k); if (ghost) return;
        var on = remote ? true : !!b.on; if (on) b._wa = (b._wa || 0) + dtA * (b.wet ? 1.5 : 1); var A = b._wa || 0;
        quad(lo, c.x - 0.39, c.y, 0.88, 0.88, A * 2.4, AM.arenCriba, dsh, dsh, dsh, 1, 0);
        var fill = remote ? 0.6 : Math.min(1, 0.25 + 0.75 * ((b.tm || 0) / AREN_T) + (b.out ? 0.2 : 0));
        quad(lo, c.x + 0.52, c.y + 0.5 - 0.5 * fill, 0.4, 0.94 * fill, 0, AM.arenPila, dsh, dsh, dsh, 0.95, 0);
        if (on) for (var q = 0; q < 4; q++) { var f = (A * 1.3 + q / 4) % 1; quad(lo, c.x - 0.12 + f * 0.48, c.y - 0.14 + (q % 2) * 0.22 + Math.sin(f * 9 + q) * 0.03, 0.07, 0.07, 0, null, 0.86, 0.77, 0.54, 0.9, 3); }
        if (!remote && !b.sn && !ghost && Math.sin(time * 5) > 0) quad(hi, c.x, c.y - 0.6, 0.2, 0.2, 0, null, 1, 0.35, 0.3, 0.9, 7);
        return;
      }
      var lv = b.lv || 1, sz = EOL_SZ[lv], up = b.upT !== undefined && time - b.upT < 1.2 ? 1 - (time - b.upT) / 1.2 : 0;
      split2(lo, AM, 'eolB' + lv + '_', c.x, c.y, 2 * sz, 0, gc[0] * dsh, gc[1] * dsh, gc[2] * dsh, ga, k); if (ghost) return;
      var yaw = windDir(), w = wind(), ca = Math.cos(yaw), sa = Math.sin(yaw), hub = { x: c.x + ca * 0.42 * sz, y: c.y + sa * 0.42 * sz };
      b._wa = (b._wa || 0) + dtA * (1.2 + 2.4 * w) / (0.7 + 0.3 * lv); var A = b._wa;
      // sombra de las aspas en el piso (corrida como la luz), la góndola y las aspas: el rotor está de pie, así que desde arriba cada aspa se ve como una barra que se alarga y se acorta
      var Rb = EOL_R[lv], ux = -sa, uy = ca;
      for (var bl = 0; bl < 3; bl++) { var th = A + bl * Math.PI * 2 / 3, Lk = Rb * Math.sin(th), sh = 0.25 + 0.2 * Math.abs(Math.cos(th));
        quad(lo, hub.x + ux * Lk / 2 + 0.5, hub.y + uy * Lk / 2 + 0.7, Math.abs(Lk), 0.26 * sz, Math.atan2(uy * Lk, ux * Lk), null, 0, 0, 0, 0.16, 3); }
      quad(hi, c.x + 0.12, c.y + 0.16, 1.05 * sz, 1.05 * sz, yaw, null, 0, 0, 0, 0.25, 3);
      quad(hi, c.x + ca * 0.1, c.y + sa * 0.1, 1.0 * sz, 1.0 * sz, yaw, AM['eolN' + lv], dsh, dsh, dsh, 1, 0);
      quad(hi, hub.x, hub.y, Rb * 2, 0.36 * sz, Math.atan2(uy, ux), null, 0.95, 0.97, 1, 0.13, 3); // el rotor girando deja una franja clara a lo largo del plano de las aspas
      for (bl = 0; bl < 3; bl++) { var th2 = A + bl * Math.PI * 2 / 3, L2 = Rb * Math.sin(th2), sh2 = 0.75 + 0.25 * Math.abs(Math.cos(th2)); if (Math.abs(L2) < 0.05) continue;
        quad(hi, hub.x + ux * L2 / 2, hub.y + uy * L2 / 2, Math.abs(L2), 0.34 * sz, Math.atan2(uy * L2, ux * L2), AM['eolAs' + lv], sh2 * dsh, sh2 * dsh, sh2 * dsh, 1, 0); }
      quad(hi, hub.x, hub.y, 0.22 * sz, 0.22 * sz, 0, null, 0.92, 0.92, 0.9, 1, 7);
      if (h.sun && h.sun() < 0.35 && Math.sin(time * 3 + i) > 0.3) quad(hi, c.x - ca * 0.25 * sz, c.y - sa * 0.25 * sz, 0.4, 0.4, 0, AM.brillo, 1, 0.2, 0.15, 0.7, 1);
      if (up) quad(hi, c.x, c.y, 3 + 4 * (1 - up), 3 + 4 * (1 - up), 0, null, h.FC[0], h.FC[1], h.FC[2], up, 5);
    }
    function drawList(L, AM, ctx, remote) {
      var lo = h.low, hi = h.high, fr = ((time * BELT_SP * 4) | 0) % 4, RM = null, sideJ = [], beltItems = [];
      // de qué costado le llega la cinta a una curva (-1 si no es curva)
      function cornerIn(bb) { var bk = nbAt(bb.x - DIRV[bb.r][0], bb.y - DIRV[bb.r][1]); if (bk && (bk.t === 'cinta' ? bk.r === bb.r : true)) return -1; var ci = -1; for (var sd = 1; sd <= 3; sd += 2) { var sdir = (bb.r + sd) % 4, nb3 = nbAt(bb.x + DIRV[sdir][0], bb.y + DIRV[sdir][1]); if (nb3 && nb3.t === 'cinta' && nb3.r === (sdir + 2) % 4) ci = ci < 0 ? sdir : -2; } return ci === -2 ? -1 : ci; }
      function nbAt(x, y) { if (!remote) return at(x, y); if (!RM) { RM = new Map(); L.forEach(function (o) { if (o.x !== undefined) RM.set(o.x + ',' + o.y, o); }); } return RM.get(x + ',' + y) || null; }
      for (var i = 0; i < L.length; i++) {
        var b = L[i], t = b.t, d = T[t]; if (!d || b.hung) continue;
        var ghost = b.p < 1, gc = ghost ? [0.35, 0.75, 1] : [1, 1, 1], ga = ghost ? 0.45 + 0.4 * b.p : 1, k = ghost ? 4 : 0;
        if (t === 'hidro') { drawDam(b, AM, ctx, null);           continue;
        }
        if (d.dron && !ghost && !remote && b.dr && b.dr.ph !== 'casa' && inView(b.dr.x, b.dr.y, ctx)) drawDrone(b, b.dr, AM, lo, hi); /* el dron se ve aunque su alijo quede fuera de la pantalla */
        var n2 = szOf(b), c = centerOf(b); if (!inView(c.x, c.y, ctx)) continue;
        var dsh = ghost ? 1 : 1 - 0.1 * depthOf(b.x, b.y), sp = AM['i' + t.charAt(0).toUpperCase() + t.slice(1)] || AM.muro;
        if (LVM[t] && (b.lv || 1) > 1 && AM[LVM[t].sp + b.lv]) sp = AM[LVM[t].sp + b.lv];
        if (t === 'alijoD' && AM.iAlijo) sp = AM.iAlijo;
        if (t === 'estDron' && b.lv >= 2 && AM.iEstDron2) sp = AM.iEstDron2;
        if (t === 'horno' && b.lv >= 2 && AM.iHorno2) sp = AM.iHorno2;
        var ang2 = (d.dir || d.rot) && b.r !== undefined ? b.r * Math.PI / 2 : 0;
        // cinta de esquina: le llega otra cinta por un costado (y nada por detrás): se dibuja la curva
        var cin = -1;
        if (t === 'cinta') { var bk = nbAt(b.x - DIRV[b.r][0], b.y - DIRV[b.r][1]), fromBack = bk && (bk.t === 'cinta' ? bk.r === b.r : true);
          if (!fromBack) for (var sd = 1; sd <= 3; sd += 2) { var sdir = (b.r + sd) % 4, nb3 = nbAt(b.x + DIRV[sdir][0], b.y + DIRV[sdir][1]); if (nb3 && nb3.t === 'cinta' && nb3.r === (sdir + 2) % 4) cin = cin < 0 ? sdir : -2; }
          if (cin === -2) cin = -1;
          var fk = b.p >= 1 && !remote ? fr : 0; sp = AM[(cin < 0 ? 'iCinta' : cin === (b.r + 1) % 4 ? 'iCintaK' : 'iCintaJ') + fk] || AM['iCinta' + fk]; }
        if (n2 === 2 && !ghost && t !== 'eolica') quad(lo, c.x + 0.2, c.y + 0.28, 2.1, 2.1, 0, AM.sombra, 0, 0, 0, 0.35, 0);
        if (n2 === 4 && !ghost) quad(lo, c.x + 0.25, c.y + 0.35, 4.2, 4.2, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        if (n2 === 3 && t === 'hornoSi' && !ghost) quad(lo, c.x + 0.22, c.y + 0.3, 3.15, 3.15, 0, AM.sombra, 0, 0, 0, 0.33, 0);
        if (n2 === 8 && !ghost) quad(lo, c.x + 0.3, c.y + 0.4, 8.3, 8.3, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        var ensOk = t === 'ensambla' && !ghost && b.p >= 1 && AM.ensP00;
        if (ensOk) drawEns(b, c, AM, lo, dsh, remote);
        else if ((t === 'arenero' && AM.arenS00) || (t === 'eolica' && AM.eolB1_00)) drawWindSand(b, c, AM, lo, hi, dsh, ghost, gc, ga, k, i, remote);
        else if (t === 'fabArm' && AM.iFabArm00) split2(lo, AM, 'iFabArm', c.x, c.y, 8, 0, gc[0] * dsh, gc[1] * dsh, gc[2] * dsh, ga, k);
        else if (!(t === 'faro' && !ghost && b.p >= 1 && AM.faroS1_00)) quad(lo, c.x, c.y, n2 * 1.0 + (n2 === 1 ? 0.02 : 0), n2 * 1.0 + (n2 === 1 ? 0.02 : 0), ang2, sp, gc[0] * dsh, gc[1] * dsh, gc[2] * dsh, ga, k);
        if (t === 'bateria' && !ghost && b.p >= 1) { var chv = Math.max(0, Math.min(1, (b.ch || 0) / BAT_CAP)), cb = chv < 0.2 ? [1, 0.35, 0.25] : chv < 0.6 ? [1, 0.8, 0.25] : [0.35, 1, 0.45]; quad(lo, c.x, c.y + 0.7, 1.36, 0.18, 0, null, 0.06, 0.07, 0.08, 0.95, 3); if (chv > 0) quad(lo, c.x - 0.66 + 0.66 * chv, c.y + 0.7, 1.32 * chv, 0.12, 0, null, cb[0], cb[1], cb[2], 1, 3); if (b.bm === 'c' || b.bm === 'd') quad(lo, c.x + 0.58, c.y - 0.62, 0.5, 0.5, 0, AM.brillo, b.bm === 'c' ? 0.35 : 1, b.bm === 'c' ? 1 : 0.7, b.bm === 'c' ? 0.5 : 0.25, 0.4 + 0.3 * Math.sin(time * 6), 1); } /* barra de carga y luz: verde cargando, ámbar entregando */
        if (t === 'refTi' && !ghost && (b.on || remote)) { var tg = 0.6 + 0.4 * Math.sin(time * 5); quad(lo, c.x, c.y, 1.3, 1.3, 0, AM.brillo, 0.6, 0.85, 1, 0.22 * tg, 1); } // la retorta brilla azul mientras refina
        if (d.store && !ghost && b.p >= 1) drawAlijo(b, c, AM, lo, hi, dsh, remote);
        if (d.ammo && !ghost && b.p >= 1 && AM.torCab) drawTurret(b, c, AM, lo, hi, dsh, remote);
        if (t === 'fabArm' && !ghost && b.p >= 1) drawFab(b, c, AM, lo, hi, dsh, remote);
        if (LVM[t] && t !== 'refTi' && !ghost && (b.on || remote)) { var cg = 0.65 + 0.35 * Math.sin(time * 4 + i), GL = LVM[t].glow; quad(lo, c.x, c.y, 1.1, 1.1, 0, AM.brillo, GL[0], GL[1], GL[2], 0.3 * cg, 1); } /* las brasas brillan mientras quema */
        if (t === 'mezcladora' && !ghost && AM.mezTambor) { b._dr = (b._dr || 0) + (b.on || remote ? 0.05 : 0); quad(lo, c.x, c.y - 0.05, 0.95, 0.95, b._dr, AM.mezTambor, dsh, dsh, dsh, 1, 0); } // el tambor gira mientras mezcla
        if (t === 'empacadora' && !ghost && AM.empPrensa) { var pz = b.on || remote ? 0.5 + 0.5 * Math.sin(time * 5) : 0; quad(lo, c.x, c.y - 0.08 + pz * 0.1, 0.5, 0.26, 0, AM.empPrensa, dsh, dsh, dsh, 1, 0); } // la prensa sube y baja
        // cinta que entra por el costado de otra: se alarga hasta tocarla y la otra muestra la boca
        if (t === 'cinta' && !ghost) { var fn = nbAt(b.x + DIRV[b.r][0], b.y + DIRV[b.r][1]); if (fn && fn.t === 'cinta' && fn.p >= 1 && fn.r !== b.r && (fn.r + 2) % 4 !== b.r && cornerIn(fn) !== (b.r + 2) % 4) sideJ.push([c.x + DIRV[b.r][0] * 0.62, c.y + DIRV[b.r][1] * 0.62, ang2, sp, dsh]); }
        if (ghost) continue;
        // cinta elevada: el tramo va por arriba, con su sombra en el piso y patas en cada punta
        if (t === 'puenteC' && !remote) { var ob = bridgeOut(b); if (ob && ob !== b) { var oc = centerOf(ob), nS = Math.round(Math.hypot(oc.x - c.x, oc.y - c.y)), dx3 = DIRV[b.r][0], dy3 = DIRV[b.r][1], fk3 = fr;
          quad(lo, (c.x + oc.x) / 2 + 0.22, (c.y + oc.y) / 2 + 0.34, Math.abs(dx3) * nS + 0.7 * Math.abs(dy3) + (dx3 ? 0.4 : 0), Math.abs(dy3) * nS + 0.7 * Math.abs(dx3) + (dy3 ? 0.4 : 0), 0, null, 0, 0, 0, 0.3, 7);
          for (var sI = 0; sI <= nS; sI++) { var sx3 = c.x + dx3 * sI, sy3 = c.y + dy3 * sI - 0.18; quad(hi, sx3, sy3, 1.02, 0.66, ang2, AM['iCinta' + fk3] || AM.iCinta0, 1, 1, 1, 1, 0);
            quad(hi, sx3 - dy3 * 0.36, sy3 + dx3 * 0.36, dx3 ? 1.02 : 0.08, dy3 ? 1.02 : 0.08, 0, null, 0.42, 0.45, 0.5, 1, 3); quad(hi, sx3 + dy3 * 0.36, sy3 - dx3 * 0.36, dx3 ? 1.02 : 0.08, dy3 ? 1.02 : 0.08, 0, null, 0.42, 0.45, 0.5, 1, 3); }
          [c, oc].forEach(function (pp) { quad(hi, pp.x, pp.y - 0.18, 0.5, 0.5, 0, AM.iPuenteP || null, 0.55, 0.58, 0.62, 1, AM.iPuenteP ? 0 : 3); });
          if (b.buf && b.buf.length) b.buf.forEach(function (it, ii) { var f3 = Math.min(1, it.t / 0.35); itemQ(hi, AM, it.k, c.x + dx3 * nS * f3 * 0.5, c.y + dy3 * nS * f3 * 0.5 - 0.18, 0.42, ii); });
          if (ob.buf && ob.buf.length) ob.buf.forEach(function (it, ii) { itemQ(hi, AM, it.k, oc.x - dx3 * 0.2 * ii, oc.y - dy3 * 0.2 * ii - 0.18, 0.42, ii); }); } }
        // luz de trabajo, filtro y lo que llevan las cintas
        if (b.on && !ensOk && (d.rec || t === 'bomba' || t === 'taladro')) { var gl = 0.6 + 0.4 * Math.sin(time * 6 + i); quad(hi, c.x, c.y - 0.1, 1.2, 1.2, 0, AM.brillo, t === 'taladro' ? 0.8 : 1, t === 'taladro' ? 0.8 : 0.55, t === 'taladro' ? 0.7 : 0.2, 0.35 * gl, 1); if (t === 'taladro') quad(lo, c.x, c.y, 0.9, 0.9, time * 8, AM.taladro0, 1, 1, 1, 1, 0); }
        if (t === 'faro') { var flv = b.lv || 1, fsz = [0, 1.0, 1.15, 1.32][flv], up = b.upT !== undefined && time - b.upT < 1.2 ? 1 - (time - b.upT) / 1.2 : 0, built = !ghost && b.p >= 1;
          // base partida en 2 x 2 para que se vea nítida, lámpara de cobre fija y un haz de luz ámbar que gira (todo visto desde arriba)
          if (built && AM.faroS1_00) { var Sz = 2 * fsz, key = 'faroS' + flv + '_'; for (var fj = 0; fj < 2; fj++) for (var fi = 0; fi < 2; fi++) quad(lo, c.x + (fi - 0.5) * Sz / 2, c.y + (fj - 0.5) * Sz / 2, Sz / 2 * 1.006, Sz / 2 * 1.006, 0, AM[key + fi + fj], dsh, dsh, dsh, 1, 0); }
          else if (flv > 1) quad(lo, c.x, c.y, 2 * fsz, 2 * fsz, 0, AM['iFaro' + flv] || AM.iFaro, dsh, dsh, dsh, 1, 0);
          quad(lo, c.x, c.y, 1.0 * fsz, 1.0 * fsz, 0, AM['iFaroA' + (flv > 1 ? flv : '')] || AM.iFaroA, dsh, dsh, dsh, 1, 0);
          if (built) { var nt = h.sun ? 1 - Math.min(1, Math.max(0, (h.sun() - 0.2) / 0.4)) : 0, fa = time * 0.9 + i; if (AM.faroHaz) quad(hi, c.x, c.y, 3.4 * fsz, 3.4 * fsz, fa, AM.faroHaz, 1, 1, 1, 0.12 + 0.35 * nt, 1); var fp2 = 0.55 + 0.45 * Math.sin(time * 3 + i); quad(hi, c.x, c.y, 1.8 * fsz, 1.8 * fsz, 0, AM.brillo, 1, 0.72, 0.3, 0.15 + 0.15 * fp2 + 0.2 * nt, 1); }
          if (up) quad(hi, c.x, c.y, 3 + 4 * (1 - up), 3 + 4 * (1 - up), 0, null, h.FC[0], h.FC[1], h.FC[2], up, 5); if (selB === b && h.FARO_RS) quad(hi, c.x, c.y, h.FARO_RS[flv] * 2, h.FARO_RS[flv] * 2, 0, null, h.FC[0], h.FC[1], h.FC[2], 0.7, 5); }
        if (d.filt && b.f) { var fc = ITEMC[b.f] || [1, 1, 1]; if (b.f2) { var fc2 = ITEMC[b.f2] || [1, 1, 1]; quad(lo, c.x - 0.13, c.y, 0.24, 0.24, 0, null, fc[0], fc[1], fc[2], 1, 7); quad(lo, c.x + 0.13, c.y, 0.24, 0.24, 0, null, fc2[0], fc2[1], fc2[2], 1, 7); } else quad(lo, c.x, c.y, 0.3, 0.3, 0, null, fc[0], fc[1], fc[2], 1, 7); }
        if (b.it) for (var m = 0; m < b.it.length; m++) { var u = b.it[m].p - 0.5, ix = c.x + DIRV[b.r][0] * u, iy = c.y + DIRV[b.r][1] * u;
          // en la esquina lo que lleva sigue el cuarto de círculo de la curva
          if (cin >= 0) { var px0 = c.x + (DIRV[cin][0] + DIRV[b.r][0]) * 0.5, py0 = c.y + (DIRV[cin][1] + DIRV[b.r][1]) * 0.5, a0 = Math.atan2(-DIRV[b.r][1], -DIRV[b.r][0]), a1 = Math.atan2(-DIRV[cin][1], -DIRV[cin][0]), da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), aa = a0 + da * b.it[m].p; ix = px0 + Math.cos(aa) * 0.5; iy = py0 + Math.sin(aa) * 0.5; } beltItems.push([b.it[m].k, ix, iy, (i * 1.7 + m * 2.3) % 6.28]); }
        if (b.buf && b.buf.k) itemQ(lo, AM, b.buf.k, c.x, c.y, 0.52, i * 1.3);
        if (b.out && !LVM[t] && (d.rec || t === 'taladro' || t === 'bomba')) itemQ(lo, AM, b.out, c.x + 0.55, c.y + 0.55, 0.46, 0.4);
        // las piezas de transporte se unen entre sí y con el núcleo (placa en la junta, boca hacia el núcleo)
        if (LOGI[t] && !remote) for (var e3 = 0; e3 < 4; e3++) { var ex = b.x + DIRV[e3][0], ey = b.y + DIRV[e3][1], jx = c.x + DIRV[e3][0] * 0.5, jy = c.y + DIRV[e3][1] * 0.5, ja = e3 % 2 ? 0 : Math.PI / 2;
          if (h.coreTile(ex, ey)) quad(lo, jx + DIRV[e3][0] * 0.04, jy + DIRV[e3][1] * 0.04, 0.66, 0.4, Math.atan2(DIRV[e3][1], DIRV[e3][0]) - Math.PI / 2, AM.iPort, dsh, dsh, dsh, 1, 0);
          else if (e3 < 2 && t !== 'cinta') { var nb2 = at(ex, ey); if (nb2 && nb2.p >= 1 && LOGI[nb2.t] && nb2.t !== 'cinta') quad(lo, jx, jy, 0.62, 0.26, ja, AM.iJoin, dsh, dsh, dsh, 1, 0); } }
        if (t === 'nodo' && b.links && !remote && !globalThis.__exHideLinks) b.links.forEach(function (o) { var oc2 = centerOf(o); if (o.t === 'hidro') { var e0 = [o.x0 + 0.5, o.y0 + 0.5], e1 = [o.x1 + 0.5, o.y1 + 0.5]; oc2 = Math.hypot(e0[0] - c.x, e0[1] - c.y) < Math.hypot(e1[0] - c.x, e1[1] - c.y) ? { x: e0[0], y: e0[1] } : { x: e1[0], y: e1[1] }; } seg(hi, c.x, c.y, oc2.x, oc2.y, 0.07, null, 1, 0.85, 0.3, 0.55 + 0.25 * Math.sin(time * 5), 2); });
        if (selB === b) h.outline({ x0: b.x - 0.1, y0: b.y - 0.1, w: n2 + 0.2, h: n2 + 0.2 });
      }
      sideJ.forEach(function (j) { quad(lo, j[0], j[1], 0.3, 1.0, j[2], j[3], j[4], j[4], j[4], 1, 0); });
      // lo que llevan las cintas va encima de todas las cintas: así no se corta al pasar de una casilla a otra
      beltItems.forEach(function (q) { itemQ(lo, AM, q[0], q[1], q[2], 0.58, q[3]); });
      if (!remote && pendF && h.tool() === 'faro') { var fc0 = pendF.why ? [1, 0.35, 0.3] : [0.35, 0.75, 1]; quad(hi, pendF.x + 1, pendF.y + 1, 2, 2, 0, AM.iFaro, fc0[0], fc0[1], fc0[2], 0.6, 4); var FR = h.FARO_RS ? h.FARO_RS[1] : 14; quad(hi, pendF.x + 1, pendF.y + 1, FR * 2, FR * 2, 0, null, fc0[0], fc0[1], fc0[2], 0.9, 5); quad(lo, pendF.x + 1, pendF.y + 1, FR * 2, FR * 2, 0, AM.sombra, fc0[0], fc0[1], fc0[2], 0.12, 1); }
      // el plano: fantasmas azules, con una flecha en las piezas que tienen dirección
      if (!remote) plan.forEach(function (p) {
        var d2 = T[p.t], n3 = d2.s || 1, cx3 = p.x + n3 / 2, cy3 = p.y + n3 / 2, sp3 = p.t === 'cinta' ? AM.iCinta0 : AM['i' + p.t.charAt(0).toUpperCase() + p.t.slice(1)];
        if (p.t === 'cinta') { var lk = function (x, y) { var i4 = planIdx(x, y); return i4 >= 0 ? plan[i4] : at(x, y); }, bk4 = lk(p.x - DIRV[p.r][0], p.y - DIRV[p.r][1]), cin4 = -1;
          if (!(bk4 && (bk4.t === 'cinta' ? bk4.r === p.r : true))) for (var sd4 = 1; sd4 <= 3; sd4 += 2) { var sdr = (p.r + sd4) % 4, nb4 = lk(p.x + DIRV[sdr][0], p.y + DIRV[sdr][1]); if (nb4 && nb4.t === 'cinta' && nb4.r === (sdr + 2) % 4) cin4 = cin4 < 0 ? sdr : -2; }
          if (cin4 >= 0) sp3 = AM[(cin4 === (p.r + 1) % 4 ? 'iCintaK' : 'iCintaJ') + '0'] || sp3; }
        /* el eólico y el recolector de arena se dibujan en 4 partes: sin ícono propio el plano mostraba manchas (todo el atlas) */
        if (p.t === 'eolica' && AM.eolB1_00) split2(hi, AM, 'eolB1_', cx3, cy3, 2 * EOL_SZ[1], 0, 0.35, 0.75, 1, 0.75, 4);
        else if (p.t === 'arenero' && AM.arenS00) split2(hi, AM, 'arenS', cx3, cy3, 2, 0, 0.35, 0.75, 1, 0.75, 4);
        else quad(hi, cx3, cy3, n3, n3, (d2.dir || d2.rot) && p.r !== undefined ? p.r * Math.PI / 2 : 0, sp3 || AM.muro, 0.35, 0.75, 1, 0.75, 4);
        if (d2.dir) { var dv = DIRV[p.r], ax = cx3 - dv[0] * 0.28, ay = cy3 - dv[1] * 0.28, bx = cx3 + dv[0] * 0.3, by = cy3 + dv[1] * 0.3, nx = -dv[1], ny = dv[0];
          seg(hi, ax, ay, bx, by, 0.12, null, 1, 1, 1, 0.95, 3); seg(hi, bx + dv[0] * 0.04, by + dv[1] * 0.04, bx - dv[0] * 0.2 + nx * 0.18, by - dv[1] * 0.2 + ny * 0.18, 0.12, null, 1, 1, 1, 0.95, 3); seg(hi, bx + dv[0] * 0.04, by + dv[1] * 0.04, bx - dv[0] * 0.2 - nx * 0.18, by - dv[1] * 0.2 - ny * 0.18, 0.12, null, 1, 1, 1, 0.95, 3); }
      });
      // vista previa de la central: el plano sigue al dron hasta que tocas la otra orilla
      if (!remote && hA) { var p2 = hP || [Math.floor(h.pos().x), Math.floor(h.pos().y)], why2 = hidroCheck(hA, p2), gc2 = why2 ? [1, 0.35, 0.3] : [0.35, 0.75, 1]; h.bandTiles(hA[0], hA[1], p2[0], p2[1], hWd).forEach(function (tt) { quad(hi, tt[0] + 0.5, tt[1] + 0.5, 1, 1, 0, null, gc2[0], gc2[1], gc2[2], 0.3, 5); }); if (Math.hypot(p2[0] - hA[0], p2[1] - hA[1]) > 0.5) drawDam({ x0: hA[0], y0: hA[1], x1: p2[0], y1: p2[1], wd: hWd, p: 0, n: 0 }, AM, ctx, gc2); }
    }
    // la central: presa de hormigón con compuertas, turbinas a la vista, espuma aguas abajo y agua quieta aguas arriba, luces simétricas
    function drawDam(b, AM, ctx, ghost) {
      var lo = h.low, hi = h.high, wd = b.wd || 2, c = h.bandCenter(b, wd), dx = c.x1 - c.x0, dy = c.y1 - c.y0, L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), ca = L ? dx / L : 1, sa = L ? dy / L : 0, nx = -sa, ny = ca;
      var Lt = L + 1, n = Math.max(1, Math.round(Lt)), sl = Lt / n, tot = b.tot || 1, built = ghost ? 0 : b.p >= 1 ? n : Math.floor(n * (b.n || 0) / tot), night = h.sun() < 0.35, gc = ghost || [0.35, 0.75, 1];
      function P(u, v) { return { x: c.x0 + ca * u + nx * v, y: c.y0 + sa * u + ny * v }; }
      var mid = P(Lt / 2 - 0.5, 0); if (!inView(mid.x, mid.y, ctx, Lt / 2 + 3)) return;
      if (built > 0) { var s0 = P(-0.5 + built * sl / 2, 0); quad(lo, s0.x + 0.35, s0.y + 0.5, built * sl, wd + 0.3, ang, AM.sombra, 0, 0, 0, 0.45, 0); }
      // presa de gravedad vista desde arriba: la cresta es solo hormigón con juntas por casilla y el borde del embalse mojado; aguas abajo, la cara en escalones.
      // En las casillas con agua se alternan vertederos (agua blanca bajando por los escalones) y tomas (rejilla en el embalse y casa de turbinas al pie, con el agua saliendo por debajo)
      var CR = AM.presaC2, FA = AM.presaE, crH = wd * 0.48, vCr = -wd / 2 + crH / 2, faH = wd - crH, vFa = -wd / 2 + crH + faH / 2, run = b.p >= 1;
      if (built >= n && CR) { var rv = P(Lt / 2 - 0.5, -(wd / 2 + 0.8)); quad(lo, rv.x, rv.y, Math.max(0.5, Lt - 1.6), 1.7, ang, null, 0.02, 0.06, 0.12, 0.42, 3); } // el embalse: agua más oscura y quieta
      for (var k = 0; k < n; k++) {
        var uc = -0.5 + (k + 0.5) * sl, q = P(uc, 0), wet = h.world.tileInfo(q.x, q.y).water || h.world.tileInfo(P(uc, wd / 2 + 0.6).x, P(uc, wd / 2 + 0.6).y).water;
        if (k >= built) { quad(lo, q.x, q.y, sl + 0.02, wd, ang, AM.presa, gc[0], gc[1], gc[2], ghost ? 0.5 : 0.45, 4); continue; }
        if (!CR || !FA) { quad(lo, q.x, q.y, sl + 0.02, wd, ang, AM.presa, 1, 1, 1, 1, 0); continue; }
        if (wet) for (var r = 0; r < 2; r++) { var ph = (time * 0.12 + r * 0.5 + k * 0.23) % 1, ur = P(uc, -(wd / 2 + 1.3 - ph * 1.1)); quad(lo, ur.x, ur.y, sl * 0.8, 0.05, ang, null, 0.75, 0.88, 1, 0.14 * Math.sin(ph * Math.PI), 7); }
        var qc = P(uc, vCr), qf = P(uc, vFa); quad(lo, qf.x, qf.y, sl + 0.02, faH, ang, FA, 1, 1, 1, 1, 0); quad(lo, qc.x, qc.y, sl + 0.02, crH, ang, CR, 1, 1, 1, 1, 0);
        if (!wet) continue;
        var spill = k % 2 === 1 || n === 1;
        if (spill) { if (run) { // vertedero: agua blanca que cae por los escalones
          quad(lo, qf.x, qf.y, faH + 0.06, sl * 0.9, ang + Math.PI / 2, null, 0.78, 0.88, 0.96, 0.55, 3);
          for (var st2 = 0; st2 < 6; st2++) { var us = uc + (st2 / 5 - 0.5) * sl * 0.76 + Math.sin(time * 2 + st2 * 1.7 + k) * 0.03, ps = P(us, vFa); quad(lo, ps.x, ps.y, faH, 0.1, ang + Math.PI / 2, null, 1, 1, 1, 0.6, 2); }
          for (var sp2 = 0; sp2 < 3; sp2++) { var sv = P(uc + (sp2 - 1) * sl * 0.28, -wd / 2 + crH + (sp2 + 0.5) / 3 * faH); quad(lo, sv.x, sv.y, sl * 0.3, 0.16, ang, AM.espumaB || null, 1, 1, 1, 0.5 + 0.2 * Math.sin(time * 6 + sp2 + k), AM.espumaB ? 0 : 7); }
          var lip = P(uc, -wd / 2 + crH + 0.03); quad(lo, lip.x, lip.y, sl * 0.9, 0.08, ang, null, 0.9, 0.96, 1, 0.75, 3); }
        } else { // toma: rejilla en el lado del embalse y casa de turbinas al pie
          var gr = P(uc, -wd / 2 + 0.16); quad(lo, gr.x, gr.y, sl * 0.62, 0.36, ang, AM.presaR || null, 1, 1, 1, 1, 0);
          var ph3 = P(uc, wd / 2 + 0.42); quad(lo, ph3.x + 0.1, ph3.y + 0.14, sl * 0.9, 0.86, ang, AM.sombra, 0, 0, 0, 0.45, 0); quad(lo, ph3.x, ph3.y, sl * 0.86, 0.84, ang, AM.casaMaq || AM.presa, 1, 1, 1, 1, 0);
          if (run && night) quad(hi, ph3.x, ph3.y, 0.9, 0.9, 0, AM.brillo, 1, 0.85, 0.55, 0.3, 1);
        }
        if (run) { // espuma al pie que se va río abajo y se deshace
          var v0 = wd / 2 + (spill ? 0.15 : 0.9), fc = AM.espumaB || AM.espuma;
          for (var f = 0; f < (spill ? 4 : 3); f++) { var pf = (time * (spill ? 0.55 : 0.4) + f / (spill ? 4 : 3) + k * 0.31) % 1, pq = P(uc + Math.sin(f * 2.3 + k) * 0.25 * sl, v0 + pf * 1.6), sz = (spill ? 0.6 : 0.45) + pf * 0.6; quad(lo, pq.x, pq.y, sz * 1.3, sz, ang + f, fc, 1, 1, 1, (spill ? 0.75 : 0.55) * (1 - pf), 0); }
        }
      }
      // estribos en las dos orillas
      [-0.5, Lt - 0.5].forEach(function (u, ei) { var q3 = P(u + (ei ? -0.25 : 0.25), 0); if (ghost || (ei ? b.p < 1 : !built)) { if (ghost) quad(lo, q3.x, q3.y, 0.7, wd + 0.5, ang, (AM.estribo2 || AM.estribo), gc[0], gc[1], gc[2], 0.5, 4); return; } quad(lo, q3.x + 0.12, q3.y + 0.18, 0.8, wd + 0.6, ang, AM.sombra, 0, 0, 0, 0.4, 0); quad(lo, q3.x, q3.y, 0.7, wd + 0.5, ang + (ei ? Math.PI : 0), (AM.estribo2 || AM.estribo), 1, 1, 1, 1, 0); });
      // luces: en los dos bordes, a la misma distancia del centro
      if (!ghost && b.p >= 1) { var nl = Math.max(1, Math.round(L / 2.5)); for (var j = 0; j <= nl; j++) { var u2 = -0.5 + 0.4 + (Lt - 0.8) * j / nl; [-1, 1].forEach(function (sd) { var l2 = P(u2, -wd / 2 + (sd < 0 ? 0.07 : wd * 0.48 - 0.07)); quad(lo, l2.x, l2.y, 0.16, 0.16, 0, null, night ? 1 : 0.9, night ? 0.85 : 0.9, night ? 0.5 : 0.85, 1, 7); if (night) quad(hi, l2.x, l2.y, 1.0, 1.0, 0, AM.brillo, 1, 0.85, 0.55, 0.4, 1); }); } }
    }
    function drawOres(q, AM, ctx) {
      // vetas de los depósitos al fondo de cada capa (solo en lo que se ve)
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
        var k = j * q.w + i, d = q.dd[k]; if (!d || q.rs[k]) continue; var tx = q.x0 + i, ty = q.y0 + j; if (!inView(tx + 0.5, ty + 0.5, ctx, 1)) continue;
        if (d >= 12) continue; var r = oreAt(tx, ty, d + 1); if (!r) continue; var d0 = d; d = d + 1; var c2 = ITEMC[r], sh = Math.pow(0.95, d - 2), hs = (tx * 73856093 ^ ty * 19349663) >>> 0;
        // el mineral va dentro del piso: piedritas angulosas del color del mineral, lejos de los bordes (donde hay una pared más alta o el borde del hoyo no se dibuja)
        var pad = function (ii, jj) { if (ii < 0 || jj < 0 || ii >= q.w || jj >= q.h) return 0.34; var dn = q.dd[jj * q.w + ii]; return dn < d0 ? 0.34 : 0.1; };
        var pl = pad(i - 1, j), pr2 = pad(i + 1, j), pu = pad(i, j - 1), pd = pad(i, j + 1), ww = 1 - pl - pr2, hh = 1 - pu - pd; if (ww < 0.25 || hh < 0.25) continue;
        var cx = tx + pl + ww / 2, cy = ty + pu + hh / 2, sz = Math.min(ww, hh) * 1.05;
        var tn = r === 'hierro' ? [0.72, 0.42, 0.3] : r === 'carbon' ? [0.16, 0.16, 0.18] : [c2[0] * 0.95, c2[1] * 0.95, c2[2] * 0.95], vs = AM['vetaP' + (hs % 4)] || AM['vetaF' + (hs % 4)] || AM.iVeta;
        quad(h.low, cx, cy, sz, sz, ((hs >> 3) % 4) * Math.PI / 2, vs, tn[0] * sh, tn[1] * sh, tn[2] * sh, 1, 0);
        if (r === 'hierro' && hs % 3 === 0) { var gl = Math.max(0, Math.sin(time * 0.8 + hs % 29)); if (gl > 0.6) quad(h.high, cx + ((hs >> 5) % 7 - 3) * 0.08, cy + ((hs >> 8) % 7 - 3) * 0.08, 0.16, 0.16, 0, AM.brillo, 1, 0.85, 0.65, 0.18 * (gl - 0.6) / 0.4 * sh, 1); }
      }
    }
    function oreCount(q) {
      var c = {}; for (var L0 = 1; L0 <= 12; L0++) c[L0] = {}; var ML = h.quarryMaxLayer ? h.quarryMaxLayer(q) : 3; for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { if (q.lc && h.laneNd(q, i, j)) continue; for (var L = 1; L <= ML; L++) { var r = oreAt(q.x0 + i, q.y0 + j, L); if (r) c[L][r] = (c[L][r] || 0) + 1; } }
      return c;
    }

    // ---- tarjeta y selección ----
    function card() {
      if (plan.length && h.tool() !== 'hidro' && h.tool() !== 'faro' && (!selB || h.tool())) {
        var pc = planCost(), hasDir = plan.some(function (p) { return T[p.t].dir; }) || (T[h.tool()] && T[h.tool()].dir);
        var bb = [['CONFIRMAR', confirmPlan, !h.payable(pc), 'prim'], ['CANCELAR', function () { plan = []; lastPlace = null; }]]; if (hasDir) bb.push(['GIRAR', turn]);
        return { t: 'PLANO · ' + plan.length + (plan.length === 1 ? ' PIEZA' : ' PIEZAS'), l: ['Cuesta ' + h.costTxt(pc) + (h.payable(pc) ? '.' : ' (te falta).'), 'Toca más casillas para sumar partes, o una parte del plano para quitarla. El dron empieza al tocar ✓.'], b: bb, h: hasDir ? 'GIRAR cambia la dirección de la última pieza y de las que pongas después.' : '' };
      }
      if (h.tool() === 'faro') {
        if (pendF) { pendF.why = canPlace('faro', pendF.x, pendF.y); return { t: 'FARO DE ZONA', l: [T.faro.d, pendF.why || 'Lugar válido. Cuesta ' + h.costTxt(T.faro.cost) + '. El círculo muestra lo que suma a tu zona.'], b: [['CONFIRMAR', function () { var f = pendF; pendF = null; var why = canPlace('faro', f.x, f.y); if (why) { h.toast(why); return; } var b = { t: 'faro', x: f.x, y: f.y, p: 0 }; h.pay(T.faro.cost); list().push(b); dirty = true; if (h.clearTile) tilesOf(b).forEach(function (t) { h.clearTile(t[0], t[1]); }); h.save(); h.toast('Plano del faro puesto: el dron lo arma con su proyector.'); }, !!pendF.why, 'prim'], ['CANCELAR', function () { pendF = null; }]], h: pendF.why || '' }; }
        return { t: 'FARO DE ZONA', l: [T.faro.d, 'Cuesta ' + h.costTxt(T.faro.cost) + '.'], b: [], h: 'Toca dentro de tu zona, cerca del borde, donde quieras agrandarla.' };
      }
      if (h.tool() === 'hidro') {
        var gb = ['GROSOR ' + (hWd === 2 ? 3 : 2), function () { hWd = hWd === 2 ? 3 : 2; if (hP) hP.why = hidroCheck(hA, hP); }];
        if (!hA) return { t: 'CENTRAL HIDROELÉCTRICA · GROSOR ' + hWd, l: [T.hidro.d, 'Cada casilla: ' + h.costTxt(T.hidro.costTile) + '. Cada casilla sobre el agua da 1 de energía.'], b: [gb], h: 'Toca una orilla del río.' };
        if (hP) hP.why = hidroCheck(hA, hP);
        var inf = hP && !hP.why ? hInfo() : null;
        return { t: 'CENTRAL HIDROELÉCTRICA · GROSOR ' + hWd, l: [hP ? (hP.why || 'Plano válido: ' + inf.w + ' casillas sobre el agua (' + inf.w + ' de energía). Cuesta ' + h.costTxt(T.hidro.costTile, inf.n) + ' en total.') : 'Ahora toca la otra orilla, o vuela el dron hasta allá y toca HASTA EL DRON.'],
          b: hP ? [['CONFIRMAR', confirmHidro, !!hP.why, 'prim'], gb, ['CANCELAR', function () { hA = hP = null; }]] : [['HASTA EL DRON', function () { hP = [Math.floor(h.pos().x), Math.floor(h.pos().y)]; hP.why = hidroCheck(hA, hP); }, false, 'prim'], gb, ['CANCELAR', function () { hA = hP = null; }]], h: hP && hP.why ? hP.why : '' };
      }
      var b = selB; if (!b || list().indexOf(b) < 0) { selB = null; return null; }
      var d = T[b.t], l = [d.d], btns = [];
      if (b.p < 1) l.unshift(b.t === 'hidro' ? 'Armándose: ' + (b.n || 0) + ' de ' + (b.tot || hTiles(b).length) + ' casillas.' : 'Armándose: ' + Math.round(b.p * 100) + '%. Acerca el dron.');
      if (b.net && (d.pw || b.t === 'hidro' || b.t === 'nodo' || b.t === 'eolica')) l.push('Energía de su red: ' + Math.round(b.net.prod * 10) / 10 + ' / ' + Math.round(b.net.dem * 10) / 10 + ' (' + Math.round(b.net.sat * 100) + '%)');
      else if (d.pw) l.push('Sin energía: conéctala con un nodo a una central.');
      if (d.rec && !LVM[b.t]) recLines(b.t === 'horno' && b.lv >= 2 ? { rec: HORNO2.recs[0], recs: HORNO2.recs } : d).forEach(function (ln) { l.push(ln); }); /* las de niveles dicen su receta en la línea del nivel */
      if (d.rec) { var inb = [], RI = {}; (d.recs || [d.rec]).forEach(function (r) { for (var k2 in r.i) RI[k2] = 1; }); for (var k in RI) inb.push(h.NAMES[k] + ' ' + (b.inb && b.inb[k] || 0) + '/10'); l.push('Adentro: ' + inb.join(' · ')); }
      if (b.t === 'taladro') l.push(b.res ? 'Saca ' + h.NAMES[b.res].toLowerCase() : 'Sin depósito debajo');
      if (b.t === 'arenero') { var nA = sandN(b); l.push(nA ? nA + ' de sus 4 casillas sobre arena: ' + (nA === 4 ? 'a toda velocidad.' : 'saca a ' + Math.round(nA * 25) + '% de velocidad.') : 'No tiene arena debajo.'); l.push(b.wet ? 'Con agua: va más rápido.' : 'Sin agua. Conéctale un tubo con agua por cualquier lado para que vaya más rápido.'); }
      if (b.t === 'eolica') { l.push(windTxt()); var el = b.lv || 1, mt = ['', 'cobre y cemento', 'hierro', 'titanio'][el]; l.push('Nivel ' + el + ' de 3 (' + mt + '): da ' + Math.round(eolPw(b) * 10) / 10 + ' de energía ahora (hasta ' + EOL_PW[el] + ' con buen viento).');
        if (el < 3) { var ue = EOL_UP[el]; l.push('Mejora a ' + (el === 1 ? 'hierro' : 'titanio') + ': ' + h.costTxt(ue) + ' → más grande y hasta ' + EOL_PW[el + 1] + ' de energía.'); btns.push(['MEJORAR · ' + h.costTxt(ue), function () { if (!h.payable(ue)) { h.toast('La mejora cuesta ' + h.costTxt(ue) + '.'); return; } h.pay(ue); b.lv = el + 1; b.upT = time; dirty = true; h.save(); h.toast('Generador eólico mejorado: más grande y con más energía.'); }, !h.payable(ue), 'prim']); } }
      if (d.store) alijoCard(b, l, btns);
      if (d.ammo) { var ups = TUP_K.filter(function (k) { return hasUp(b, k); }); l.push(ups.length ? 'Mejoras: ' + ups.map(function (k) { return TUP[k].n.toLowerCase(); }).join(', ') + '.' : 'Sin mejoras: llévala con el dron a la fábrica de armamento para mejorarla.'); if (hasUp(b, 'a')) { l.push(b.al ? 'En alerta: la cámara térmica barre de lado a lado y dispara sola a lo que detecte (todavía no hay enemigos).' : 'Alerta apagada.'); btns.push([b.al ? 'ALERTA: SÍ' : 'ALERTA: NO', function () { b.al = !b.al; b.home = b.ang; b.swT = 0; h.save(); }, false, b.al ? 'prim' : '']); } var ib2 = b.inb || {}; l.push('Munición: ' + turShots(b) + ' disparos (' + (ib2.a99 || 0) + ' cajas normales, ' + (ib2.a99L || 0) + ' ligeras y ' + (ib2.a99P || 0) + ' perforantes, hasta ' + TUR_BOX + ').'); l.push(b.amP ? 'Usa primero la perforante: 2,6 veces más daño, pero alcanza ' + BUL_RAY_P + ' casillas en vez de ' + BUL_RAY + '.' : 'Usa primero la normal o la ligera (alcanzan ' + BUL_RAY + ' casillas).'); btns.push([b.amP ? 'MUNICIÓN: PERFORANTE' : 'MUNICIÓN: NORMAL', function () { b.amP = !b.amP; h.save(); }, false, b.amP ? 'prim' : '']); }
      if (b.t === 'bateria' && b.p >= 1) { var nb0 = b.net; l.push('Carga: ' + Math.round(b.ch || 0) + ' de ' + BAT_CAP + ' (' + Math.round((b.ch || 0) / BAT_CAP * 100) + '%). ' + (b.bm === 'c' ? 'Cargándose con la energía que sobra.' : b.bm === 'd' ? 'Entregando energía: a la red le falta.' : b.bm === 'f' ? 'Llena.' : b.bm === 'e' ? 'Vacía: a la red le falta energía.' : 'Esperando.')); if (!nb0) l.push('Sin red: ponla cerca de un nodo de energía.'); }
      if (b.t === 'horno' && b.p >= 1) { if (b.lv >= 2) l.push('Mejorado con placas de metal y vidrio: 1 hierro → 2 metal cada 0,5 s (4 por segundo) y 2 arena → 1 vidrio cada 1,25 s. Usa ' + HORNO2.pw + ' de energía.'); else { l.push('Mejora (una sola, con placas de metal y vidrio): ' + h.costTxt(HORNO2.up) + ' → 1 hierro da 2 metal, 4 por segundo; el vidrio sale el doble de rápido. Usa ' + HORNO2.pw + ' de energía en vez de ' + T.horno.pw + '.'); btns.push(['MEJORAR', function () { if (b.lv >= 2) return; if (!h.payable(HORNO2.up)) { h.toast('La mejora cuesta ' + h.costTxt(HORNO2.up) + '.'); return; } h.pay(HORNO2.up); b.lv = 2; dirty = true; h.save(); h.toast('Horno mejorado: 1 hierro → 2 metal, 4 por segundo.'); }, !h.payable(HORNO2.up), 'prim']); } }
      if (LVM[b.t]) { var LM = LVM[b.t], cl = b.lv || 1, MT = LM.mats || CARB_MAT, f1 = function (v) { return String(v).replace('.', ','); }, rtx = function (lv) { var r = LM.R[lv], a = []; for (var k in r.i) a.push(r.i[k] + ' ' + h.NAMES[k].toLowerCase()); return a.join(' + ') + ' → ' + r.n + ' ' + h.NAMES[r.o].toLowerCase() + ' cada ' + f1(r.t) + ' s, con ' + f1(LM.L[lv].pw) + ' de energía'; };
        l.push('Nivel ' + cl + ' de 3 (' + MT[cl] + '): ' + rtx(cl) + '.');
        if (cl < 3) { var uq = LM.L[cl + 1].up; l.push('Mejora a ' + MT[cl + 1] + ' (' + h.costTxt(uq) + '): ' + rtx(cl + 1) + '.'); if (b.t === 'hornoSi' && cl === 2) l.push('Con esta mejora crece a 3 x 3, hacia la derecha y hacia abajo.'); btns.push(['MEJORAR · ' + h.costTxt(uq), function () { if (!h.payable(uq)) { h.toast('La mejora cuesta ' + h.costTxt(uq) + '.'); return; } if (b.t === 'hornoSi' && cl + 1 === 3) { var nt = [[2, 0], [2, 1], [2, 2], [0, 2], [1, 2]], d0 = depthOf(b.x, b.y); for (var q = 0; q < nt.length; q++) { var wq = free(b.x + nt[q][0], b.y + nt[q][1]); if (!wq && depthOf(b.x + nt[q][0], b.y + nt[q][1]) !== d0) wq = 'Tiene que quedar todo al mismo nivel.'; if (wq) { h.toast('El horno crece a 3 x 3 hacia la derecha y hacia abajo: deja libre esa fila y esa columna. (' + wq + ')'); return; } } nt.forEach(function (p) { if (h.clearTile) h.clearTile(b.x + p[0], b.y + p[1]); }); } h.pay(uq); b.lv = cl + 1; b.upT = time; b.tm = 0; dirty = true; h.save(); h.toast(T[b.t].n + ' mejorada a ' + MT[cl + 1] + ': ' + LM.msg + '.'); }, !h.payable(uq), 'prim']); } }
      if (b.t === 'estDron' && h.helperCard) h.helperCard(b, l, btns);
      if (b.t === 'fabArm') fabCard(b, l, btns);
      if (d.dir || d.rot) btns.push(['GIRAR', function () { b.r = ((b.r === undefined ? -1 : b.r) + 1) % 4; rot = b.r; dirty = true; h.save(); }]);
      if (b.t === 'faro') { var fl = b.lv || 1, FR = h.FARO_RS || [0, 28, 40, 70]; l.push('Nivel ' + fl + ' de 3: agranda tu zona ' + FR[fl] + ' casillas alrededor.');
        if (fl < 3) { var uc = FARO_UP[fl]; l.push('Mejora: ' + h.costTxt(uc) + ' → ' + FR[fl + 1] + ' casillas alrededor (' + (fl === 1 ? 'el doble de espacio' : 'el triple de espacio') + ').'); btns.push(['MEJORAR · ' + h.costTxt(uc), function () { if (!h.payable(uc)) { h.toast('La mejora cuesta ' + h.costTxt(uc) + '.'); return; } h.pay(uc); b.lv = fl + 1; b.upT = time; h.save(); if (h.zoneChanged) h.zoneChanged(); h.toast('Faro de zona mejorado: tu zona creció.'); }, !h.payable(uc), 'prim']); } }
      if (d.chain) btns.push(['FABRICA: ' + h.NAMES[b.rk || d.def || 'circuito'].toUpperCase(), function () { var L = Object.keys(d.chainMap || CHAIN), i = L.indexOf(b.rk || d.def || 'circuito'); b.rk = L[(i + 1) % L.length]; h.save(); }]);
      if (d.filt) btns.push(['🔍 FILTRO: ' + h.NAMES[b.f].toUpperCase(), function () { var bb = b; if (h.pick) h.pick('FILTRO · ' + d.n.toUpperCase(), bb.f, function (k) { bb.f = k; h.save(); }); else { var R = h.RES, ix = R.indexOf(bb.f); bb.f = R[(ix + 1) % R.length]; h.save(); } }]);
      if (d.filt) { l.push(b.f2 ? 'Filtro: ' + h.NAMES[b.f] + ' y ' + h.NAMES[b.f2] + '.' : 'Filtro: ' + h.NAMES[b.f] + '. Puedes sumar un segundo material.');
        btns.push(['🔍 2º: ' + (b.f2 ? h.NAMES[b.f2].toUpperCase() : 'NINGUNO'), function () { var bb = b; if (h.pick) h.pick('SEGUNDO MATERIAL · ' + d.n.toUpperCase(), bb.f2 || bb.f, function (k) { bb.f2 = k === bb.f ? '' : k; h.save(); }); }]);
        if (b.f2) btns.push(['QUITAR EL 2º', function () { b.f2 = ''; h.save(); }]); }
      btns.push(['CERRAR', function () { selB = null; }]);
      return { t: d.n.toUpperCase(), l: l, b: btns };
    }
    function selectAt(x, y) { var b = at(Math.floor(x), Math.floor(y)); selB = b; return !!b; }
    function delAt(x, y) { var b = at(Math.floor(x), Math.floor(y)); return b ? { k: 'ind', r: b } : null; }
    function delDone(b) {
      var L = list(), i = L.indexOf(b); if (i < 0) return '';
      if (b.t === 'hidro') { var n = b.n || 0; for (var k in T.hidro.costTile) st().inv[k] = (st().inv[k] || 0) + T.hidro.costTile[k] * n; }
      else h.refund(T[b.t].cost);
      if (b.t === 'fabArm' && (b.fk || b.fl)) h.refund(T.torreta.cost); // la torreta a medio imprimir o lista vuelve como materiales
      if (b.t === 'estDron' && h.helperRefund) { var hr = h.helperRefund(b); if (hr) h.refund(hr); } // también se devuelven sus drones
      if (b.it) b.it.forEach(function (it) { st().inv[it.k] = (st().inv[it.k] || 0) + 1; });
      L.splice(i, 1); dirty = true; if (selB === b) selB = null; if (b.t === 'faro' && h.zoneChanged) h.zoneChanged(); return T[b.t].n.toLowerCase();
    }
    // guardado compacto: una cadena por construcción ("tipo,x,y,giro,filtro,avance"); la central: "14,x0,y0,x1,y1,hechas,agua,avance"
    function parse(arr) {
      var out = [];
      (Array.isArray(arr) ? arr : []).slice(0, 900).forEach(function (e) {
        var b = null;
        if (typeof e === 'string') {
          var a = e.split(','), t = ORDER[a[0] | 0]; if (!t) return;
          if (t === 'hidro') b = { t: t, x0: a[1] | 0, y0: a[2] | 0, x1: a[3] | 0, y1: a[4] | 0, n: a[5] | 0, w: a[6] | 0, p: a[7] === undefined || a[7] === '' ? 1 : Math.min(1, Math.max(0, +a[7] || 0)), wd: a[8] === '3' ? 3 : 2 };
          else { b = { t: t, x: a[1] | 0, y: a[2] | 0, p: a[5] === undefined || a[5] === '' ? 1 : Math.min(1, Math.max(0, +a[5] || 0)) }; if ((T[t].dir || T[t].rot) && !(T[t].filt && a[3] === '')) b.r = (a[3] | 0) & 3; if (T[t].filt) { var fp = String(a[4] || '').split('|'); b.f = h.NAMES[fp[0]] ? fp[0] : 'hierro'; if (fp[1] && h.NAMES[fp[1]] && fp[1] !== b.f) b.f2 = fp[1]; } if (T[t].chain && (T[t].chainMap || CHAIN)[a[4]]) b.rk = a[4]; if (t === 'estDron' && root.ExorHelpers) root.ExorHelpers.load(b, a[4]); if (t === 'fabArm') { var fm = /^a(\d)(?:p(\d+))?(?:u([cda]+))?(?:g([cda])(\d+))?$/.exec(a[4] || ''); if (fm) { b.fl = +fm[1] ? 1 : 0; if (fm[2] && !b.fl) { b.fk = 'torreta'; b.ft = Math.min(FAB_T, Math.max(1, +fm[2])); } if (b.fl && fm[3]) b.fu = fm[3]; if (b.fl && fm[4]) { b.fg = fm[4]; b.ft2 = Math.min(TUP[fm[4]].t, Math.max(1, +fm[5])); } } } if (t === 'torreta') { var tm = /^t([cda]*)(!?)(p?)$/.exec(a[4] || ''); if (tm) { if (tm[1]) b.up = tm[1]; if (tm[2]) b.al = true; if (tm[3]) b.amP = true; } } if ((t === 'faro' || t === 'eolica' || LVM[t]) && (a[6] | 0) > 1) b.lv = Math.min(3, a[6] | 0); if (t === 'horno' && (a[6] | 0) > 1) b.lv = 2; if (t === 'bateria') { var bm0 = /^c(\d{1,3})$/.exec(a[4] || ''); if (bm0) b.ch = Math.min(BAT_CAP, +bm0[1]); } }
        } else if (e && T[e.t]) {
          b = { t: e.t, p: Math.min(1, Math.max(0, +e.p || 0)) };
          if (e.t === 'hidro') { b.x0 = e.x0 | 0; b.y0 = e.y0 | 0; b.x1 = e.x1 | 0; b.y1 = e.y1 | 0; b.n = e.n | 0; b.w = e.w | 0; } else { b.x = e.x | 0; b.y = e.y | 0; }
          if ((T[e.t].dir || T[e.t].rot) && !(T[e.t].filt && e.r === undefined)) b.r = (e.r | 0) & 3; if (T[e.t].filt) { b.f = h.NAMES[e.f] ? e.f : 'hierro'; if (e.f2 && h.NAMES[e.f2] && e.f2 !== b.f) b.f2 = e.f2; }
        }
        if (b && GONE[b.t]) { out.gone = out.gone || {}; out.gone[b.t] = (out.gone[b.t] || 0) + 1; return; }
        if (b) out.push(b);
      });
      return out;
    }
    // lo que va encima de las cintas y adentro de las máquinas también se guarda (antes se perdía al salir del juego)
    // recetas en una línea cada una, como las pidió el jugador: "N1 - [1 Carbón + 2 Arena] = 1 Silicio"
    function recLines(d) { if (!d || !d.rec) return []; var RL = d.recs || [d.rec], seen = {}, out = [];
      RL.forEach(function (r) { var key = JSON.stringify(r.i) + r.o; if (seen[key]) return; seen[key] = 1; var ins = Object.keys(r.i).map(function (k) { return r.i[k] + ' ' + (h.NAMES[k] || k); }).join(' + ');
        out.push('N' + (out.length + 1) + ' - [' + ins + '] = ' + (r.n || 1) + ' ' + (h.NAMES[r.o] || r.o)); });
      return out; }
    function itemsSer() {
      var o = {}, n = 0;
      list().forEach(function (b) { if (b.t === 'hidro' || b.p < 1) return; var e = {}, any = false;
        if (b.it && b.it.length) { e.i = b.it.map(function (q) { return [q.k, +(+q.p || 0).toFixed(2)]; }); any = true; }
        if (b.buf) { e.b = Array.isArray(b.buf) ? b.buf.map(function (q) { return [q.k, +(+q.t || 0).toFixed(2)]; }) : [b.buf.k, b.buf.from | 0]; any = true; }
        if (b.q && (b.q[0] || b.q[1])) { e.q = [0, 1].map(function (ax) { var qq = b.q[ax]; return qq ? [qq.k, qq.d | 0] : 0; }); any = true; }
        if (b.inb || (b.dr && b.dr.n > 0)) { var ib = {}, ok = false; for (var k in (b.inb || {})) if (b.inb[k] > 0) { ib[k] = b.inb[k] | 0; ok = true; } if (b.dr && b.dr.n > 0 && b.dr.k) { ib[b.dr.k] = (ib[b.dr.k] || 0) + (b.dr.n | 0); ok = true; } if (ok) { e.n = ib; any = true; } }
        if (b.out) { e.o = b.out; if (b.outN > 1) e.on = b.outN | 0; any = true; }
        if (any && n < 1500) { o[b.x + ',' + b.y + ',' + ORDER.indexOf(b.t)] = e; n++; } });
      return o;
    }
    function itemsLoad(L, o, names) {
      if (!o || typeof o !== 'object' || !Array.isArray(L)) return; var N = names || h.NAMES, ok = function (k) { return typeof k === 'string' && !!N[k]; };
      L.forEach(function (b) { if (b.t === 'hidro') return; var e = o[b.x + ',' + b.y + ',' + ORDER.indexOf(b.t)]; if (!e || typeof e !== 'object') return;
        if (Array.isArray(e.i)) b.it = e.i.slice(0, 3).filter(function (q) { return Array.isArray(q) && ok(q[0]); }).map(function (q) { return { k: q[0], p: Math.max(0, Math.min(1, +q[1] || 0)) }; });
        if (Array.isArray(e.b)) { if (b.t === 'puenteC') b.buf = e.b.slice(0, 3).filter(function (q) { return Array.isArray(q) && ok(q[0]); }).map(function (q) { return { k: q[0], t: Math.max(0, Math.min(1, +q[1] || 0)) }; }); else if (ok(e.b[0])) b.buf = { k: e.b[0], from: (e.b[1] | 0) & 3, t: 0 }; }
        if (Array.isArray(e.q)) { b.q = {}; [0, 1].forEach(function (ax) { var qq = e.q[ax]; if (Array.isArray(qq) && ok(qq[0])) b.q[ax] = { k: qq[0], d: (qq[1] | 0) & 3, t: 0 }; }); }
        if (e.n && typeof e.n === 'object') { b.inb = {}; var capN = T[b.t] && T[b.t].store ? ALIJO_CAP : 40, sumN = 0; for (var k in e.n) if (ok(k)) { var vn = Math.max(0, Math.min(capN - sumN, e.n[k] | 0)); if (vn > 0) { b.inb[k] = vn; sumN += vn; } } }
        if (ok(e.o)) { b.out = e.o; b.outN = Math.max(1, Math.min(12, e.on | 0 || 1)); } });
    }
    function serialize() {
      return list().map(function (b) {
        var c = ORDER.indexOf(b.t), p = b.p >= 1 ? '' : b.p.toFixed(2);
        if (b.t === 'hidro') return [c, b.x0, b.y0, b.x1, b.y1, b.n | 0, b.w | 0, p, b.wd === 3 ? 3 : ''].join(',').replace(/,+$/, '');
        return [c, b.x, b.y, b.r === undefined ? '' : b.r, (b.f ? b.f + (b.f2 ? '|' + b.f2 : '') : '') || (T[b.t].chain && b.rk ? b.rk : '') || (b.t === 'estDron' && b.p >= 1 && root.ExorHelpers ? root.ExorHelpers.ser(b) : '') || (b.t === 'fabArm' && b.p >= 1 && (b.fl || b.fk) ? 'a' + (b.fl ? 1 : 0) + (b.fk ? 'p' + Math.ceil(b.ft) : '') + (b.fl && b.fu ? 'u' + b.fu : '') + (b.fl && b.fg ? 'g' + b.fg + Math.ceil(b.ft2 || 1) : '') : '') || (b.t === 'torreta' && (b.up || b.al || b.amP) ? 't' + (b.up || '') + (b.al ? '!' : '') + (b.amP ? 'p' : '') : '') || (b.t === 'bateria' && b.ch >= 1 ? 'c' + Math.round(b.ch) : ''), p, (b.t === 'faro' || b.t === 'eolica' || b.t === 'horno' || LVM[b.t]) && b.lv > 1 ? b.lv : ''].join(',').replace(/,+$/, '');
      });
    }

    return {
      T: T, ORDER: ORDER, ITEMC: ITEMC,
      update: function (dt, AM, ctx, pos) { time += dt; if (dirty) rebuild(); acc += dt; var n = 0, NL = list().length; if (spos < 0) { stepBegin(0.05); spos = 0; } while (acc >= 0.05 && n++ < 4) { stepRun(0.05, spos, NL); acc -= 0.05; stepBegin(0.05); spos = 0; } if (acc > 0.2) acc = 0; var sTo = Math.min(NL, Math.floor(NL * acc / 0.05)); if (sTo > spos) { stepRun(0.05, spos, sTo); spos = sTo; } /* cada cuadro hace su parte del paso que viene */ buildTick(dt, pos, AM); drawList(list(), AM, ctx, false); fxTick(dt); fxDraw(AM, ctx); },
      itemsSer: itemsSer, itemsLoad: itemsLoad, recLines: recLines, covered: function () { var o = []; list().forEach(function (b) { tilesOf(b).forEach(function (t) { o.push(t); }); }); return o; },
      sim: function (dt) { time += dt; if (dirty) rebuild(); var n = Math.round(dt / 0.05); for (var i = 0; i < n; i++) step(0.05); },
      drawRemote: function (L, AM, ctx) { drawList(L || [], AM, ctx, true); },
      drawOres: drawOres, oreAt: oreAt, oreCount: oreCount, sandAt: sandAt,
      tap: place, oreAmt: oreAmt, paint: paint, paintOk: paintOk, canPlace: canPlace, card: card, selectAt: selectAt, clearSel: function () { selB = null; hA = hP = null; pendF = null; bA = null; }, planN: function () { return plan.length; }, turn: turn, accept: accept, itemQ: function (lay, AM, k, x, y, sz, rot) { itemQ(lay, AM, k, x, y, sz, rot); }, delAt: delAt, delDone: delDone,
      intakes: intakes, wind: wind,
      at: at, occupied: function (tx, ty) { var s = st(); return !!(s && s.ind && s.ind.length) && !!at(tx, ty); }, markDirty: function () { dirty = true; }, parse: parse, serialize: serialize,
      setRot: function (r) { rot = r & 3; }, rot: function () { return rot; },
      cmdTap: cmdTap, picking: function () { return !!pickA; }, selected: function () { return !!selB; },
      turretAt: function (x, y) { var b = at(Math.floor(x), Math.floor(y)); return b && T[b.t].ammo && b.p >= 1 ? b : null; },
      turStart: function (b) { turM = b; selB = null; if (b.ang === undefined) b.ang = -Math.PI / 2; b.aim = b.ang; }, turStop: function () { turM = null; }, turOn: function () { return turM && list().indexOf(turM) >= 0 ? turM : null; },
      turAim: function (mx, my) { if (!turM) return; if (Math.hypot(mx, my) > 0.3) turM.aim = Math.atan2(my, mx); }, turFire: function () { return turFire(turM); },
      list: function () { return list(); }, hookNear: hookNear, hookLift: hookLift, hookPut: hookPut, hookCancel: hookCancel, drawHung: drawHung,
      turInfo: function () { var b = turM; if (!b) return null; var c = centerOf(b); return { x: c.x, y: c.y, shots: turShots(b), cd: b.cd || 0, ang: b.ang, light: b.rk2 === 'a99L', ap: b.rk2 === 'a99P', heat: b.heat || 0, oh: !!b.oh }; }
    };
  }
  root.ExorIndustry = { create: create, T: T, ORDER: ORDER };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['industry.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
