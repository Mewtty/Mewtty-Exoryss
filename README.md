# Exoryss (nombre provisional)

Juego online tipo Mindustry de Mewtty. Del griego *exorysso*, "extraer".

- **Menú**: un planeta generado 100% con código gira detrás del título; frases que cambian cada 20 s;
  inicio de sesión con Google (mismo proyecto de Firebase que el juego de los Backrooms).
- **Facciones**: Zyrkat y dos con nombre pendiente. ATERRIZAR lleva al mundo.
- **Mundo**: casi infinito, sale de una semilla y se genera por chunks de 32 x 32 casillas mientras exploras.
  14 biomas enormes con nombres inventados, ríos, lagos, mar, árboles, arbustos, rocas y cristales.
- **Terreno (V0.3)**: suelo con tierra, barro, charcos, grava y arena en las orillas, piedras sueltas,
  colinas y acantilados con luz y sombra; pasto que se mueve con el viento y se aparta al pasar el dron;
  agua con olas, reflejos, corriente y espuma; clima por bioma (nieve, ventisca, tormenta de arena,
  lluvia, ceniza, destellos); sombras de nubes y ciclo de día y noche. Cada efecto se apaga en Ajustes o en Pausa.
- **V0.3.1**: el mundo se genera en un hilo aparte (`genworker.js`) para que el juego no vaya a tirones; ríos que
  corren en un solo sentido; agua cristalina en las orillas; partículas de clima estables al hacer zoom;
  el contador de FPS muestra también el cuadro más lento. Menú de desarrollador oculto con "Buscar optimización".
- **V0.3.2**: chat dentro del juego (arriba a la izquierda; Enter o T con teclado), perfiles al tocar la foto
  y color de chat propio; jugadores en línea; menú de desarrollador solo para la cuenta admin, con `/Mewtty`
  en el chat (los comandos nunca se envían): ir a un bioma o a un jugador, `/tp`, `/jugadores`, `/opt`.
  Giro lento del planeta y FPS activos por defecto. Necesita las reglas de Firebase v69 (nodo `exo`).
- **V0.3.3**: inicio de sesión igual que en los Backrooms (la ventana de Google se abre directo desde el toque);
  si en el celular la ventana falla, el segundo intento usa la redirección de Google. Los errores muestran su código.
- **V0.3.4**: chat más fiable en el celular: los botones responden al levantar el dedo, Enviar no cierra el teclado,
  el teclado ya no cambia el tamaño del juego y el toque que abre un perfil no lo cierra al instante.
- **V0.3.5**: el chat abierto ya recibe toques (una regla de estilo lo dejaba "transparente" a los dedos);
  tu perfil también se abre desde el menú principal (tu nombre o tu foto), con la lista de jugadores para ver sus perfiles.
- **V0.3.6**: se ven los drones de los demás jugadores con el color de su facción (el tuyo también), con nombre y foto encima;
  los aliados salen en el minimapa y con flechas en los bordes de la pantalla. Límite de 60 FPS por defecto (ritmo más parejo en pantallas de 120 Hz),
  shaders calentados bajo la pantalla de carga y menos trabajo por cuadro al recibir terreno nuevo.
- **V0.3.7**: los biomas son regiones enormes de un solo bioma (unas 1800 casillas, bordes ondulados), sin manchas ni franjas pequeñas;
  Kharnak es una región de montañas. Thalumbra con la mitad de árboles encimados. Suelo de lejos menos granulado, roca y hielo sin cuadrícula.
  Árboles y pasto no pintan sus partes vacías. Chat más bajo, 3 mensajes al estar cerrado, y ya no recibe toques (no estorba al mover).
- **V0.3.8**: el día y la noche salen del reloj del servidor (igual para todos; un día dura 12 minutos) y ya no se pueden apagar;
  bajo el minimapa: hora del mapa, clima y temperatura del bioma. En teléfono el suelo HD se pinta por franjas, una por cuadro, para evitar tirones.
- **V0.3.9**: sin franjas negras al alejar la cámara: el suelo lejano se prepara para todo lo que verías con el zoom al mínimo,
  y el suelo HD, árboles y pasto solo cerca de la pantalla. El contador de FPS cuenta los tirones de los últimos 20 s y qué estaba
  haciendo el juego en esos cuadros; `/opt` lo resume al final.
- **V0.3.10**: suelo con tonos más reales, estudiados de las fotos de referencia de Mewtty (no se usan las fotos: todo sigue dibujado con código):
  pasto en matas con tierra entre medio, grava con piedras de varios tamaños, barro grisáceo y arena menos amarilla; árboles y arbustos
  menos saturados. Límite de 120 FPS por defecto (60 y SIN LÍMITE siguen en Ajustes). En el teléfono el suelo HD se pinta en franjas
  más pequeñas para cortar los tirones. `/opt` repite una fase si la app quedó en pausa.
- **V0.3.11**: el informe de `/opt` dice a cuántos Hz le da cuadros el navegador, para saber si los 60 FPS los pone el teléfono o el juego.
- **V0.3.12**: pensado para teléfonos de gama baja. La primera vez el juego hace una prueba gráfica corta y elige ALTA, MEDIA o BAJA solo
  (se puede cambiar en Ajustes). BAJA pone la mitad de pasto, quita las sombras de árboles y rocas y pinta el suelo HD en franjas.
  Resolución automática: si el juego baja de ~40 FPS, baja la resolución por pasos (hasta 55%) y la sube cuando sobra (se apaga en Ajustes).
  Para probar como un teléfono débil: abrir el juego con `?simular=gama-baja`.
- **V0.3.13**: la prueba de rendimiento es para todos: botón PRUEBA DE RENDIMIENTO en Pausa (o `/rendimiento` en el chat), con COPIAR RESULTADOS
  (incluye versión, procesador gráfico y pantalla). Ir a biomas o jugadores sigue siendo solo para la cuenta admin.
- **V0.3.14**: menos tirones al empezar: la memoria gráfica se reserva y el suelo HD de lo que se ve se pinta bajo la pantalla de carga (máximo 4 s).
  La resolución automática ignora los primeros 8 s y vuelve a 100% en pantallas de 60 Hz. Límites de la prueba gráfica ajustados con un Mali-G615 MC2.

- **V0.3.15:** el suelo HD puede leer su ruido de una textura de 256×256 pintada una sola vez al cargar, en vez de calcular cientos de números al azar por píxel. Se ve igual (diferencia media 0,1 de 255). Como en algunas tarjetas gráficas leer textura es más lento que calcular, el juego mide las dos formas la primera vez bajo la pantalla de carga, se queda con la más rápida y lo recuerda. En BAJA el ruido fino usa 2 capas en vez de 3. La prueba de rendimiento muestra cuál usa y cuánto tarda cada una.
- **V0.3.16:** las mallas de árboles, rocas y pasto se arman en el hilo aparte (genworker.js con mesh.js) y el hilo principal solo las sube; menos basura de memoria por cuadro (32 → 18 limpiezas en 3000 cuadros). Arreglo de las franjas oscuras en teléfono: el suelo HD se pinta por franjas en una textura aparte y se copia, porque recortar el pintado perdía el canal del agua en algunas tarjetas Mali. Los biomas ya no aparecen como línea delgada en el borde entre otros dos (el clima cambia de golpe entre regiones y la mezcla se calcula por punto). El suelo HD se adelanta hacia donde vas y lo ya pintado se guarda hasta llenar el cupo.
- **V0.3.17 (etapa 1 del juego):** tres modos (VISTA, CONSTRUIR, COMANDO; teclas 1/2/3). El dron trae un núcleo colgando
  de un gancho que se balancea y lo suelta donde quieras (se puede levantar mientras no haya máquinas); el núcleo trae un panel
  solar que carga según el día y las nubes. Zona de construcción del color de tu facción (se ve al alejar al máximo) que se corta
  en los ríos. TALAR: el dron corta los árboles marcados con un láser, caen con animación y los absorbe (madera y hojas al núcleo).
  Piedras con óxido avisan que abajo hay hierro; SONDA muestra las capas (tierra, piedra, piedra oscura), el hierro y el litio.
  MÁQUINA MINERA: plano azul (rojo si no se puede), el dron la arma con su proyector; en COMANDO se mueve y va a cargar al panel.
  Se guarda en Firebase (reglas v70: `exo/base`, `exo/core`, `exo/cut`).
- **V0.3.18:** interfaz más simple: los consejos salen arriba (donde iba el nombre del bioma, que ahora está bajo el minimapa);
  modos, menú de construcción (íconos, como en Mindustry), tarjetas y botones juntos abajo a la derecha. Máquina minera nueva:
  8 ruedas que giran y levantan tierra, taladro al frente que gira y brazo mecánico atrás que llega a cualquier dirección (orden BRAZO).
  Núcleo nuevo más tecnológico, mismo tamaño colgando y en el suelo, con un panel solar pegado que se despliega al bajarlo.
- **V0.3.19:** ruedas de la máquina más anchas; los botones + y − del zoom pasan debajo del botón del chat y se esconden al abrirlo.
- **V0.3.20 (etapa 2):** CANTERA marcada a mano (dos esquinas, hasta 12 x 12) que se cava en escalones como en Egipto: el borde
  queda en la capa 1 y cada anillo hacia adentro baja una más (tierra endurecida, piedra, piedra oscura con hierro y litio).
  La máquina cava sola con MINAR: el borde desde afuera y, con una RAMPA de mortero, baja a las capas de abajo; lleva lo cavado
  al núcleo. AGUA: el dron la saca de ríos y lagos. En el núcleo: PAJA (3 hojas) y MORTERO (2 de piedra, arena o tierra + 1 paja + 1 agua).
  MUROS y PUENTES de mortero; el puente hace que la zona cruce el río. Doble toque en una máquina para manejarla
  (taladro y brazo; VOLVER AL DRON para salir). Núcleos: no se pueden soltar sobre otro ni en la zona de otro jugador
  desconectado; si está en línea le llega una solicitud y, si acepta, las zonas se juntan (cada uno guarda sus materiales).
  Reglas de Firebase v71 (`exo/req`, `exo/ans`, campo `j` en `exo/core`).
- **V0.3.21:** máquina minera nueva por dentro (comportamiento por datos en `MACHINES`, base para las próximas máquinas):
  primero pasa por encima y quita el pasto, abre su propia bajada (de mortero si hay 2, si no queda de tierra o piedra) y baja
  solo de a 1 capa; cava de a 2 casillas avanzando despacio y siempre hacia adelante desde dentro del hoyo. Carga 48 (x3),
  batería que dura ~4 veces más (se carga igual de rápido) y mejor llegada al núcleo para descargar. Cantera más natural:
  suelo pelado, paredes con sombra del material de cada capa (más oscuras al bajar), borde desmoronado e irregular, montones
  de tierra y piedra alrededor, charcos con lluvia, polvo, terrones, piedritas y chispas al cavar (y una leve vibración).
  La RAMPA ahora se pone sobre una casilla cavada junto a un escalón (antes decía "Ese borde ya está cavado").
- **V0.3.22:** la máquina mide 2 casillas: hace bajadas de 2 (de mortero usa 2 por casilla), pasa por el medio de ambas y
  siempre cava 2 bloques a la vez; los escalones de la cantera ahora tienen 2 casillas de ancho. Camino real (A*) que respeta
  escalones, bajadas, agua, muros, árboles y el núcleo, y prefiere lugares despejados. AGRANDAR una cantera ya hecha. Borde
  de la cantera como línea del color de la facción más oscuro en modo CONSTRUIR. Las marcas de la SONDA se apagan al cerrar
  su tarjeta. En celular acostado, la tarjeta de construcción va al lado del menú y ya no se sale de la pantalla.
- **V0.3.23:** escalera recta: todas las bajadas de una cantera van en una sola fila de 2 casillas, entrando por el mismo borde
  y mirando hacia el mismo lado (capa 1 en el borde, un descanso, capa 2, otro descanso, capa 3). Las canteras de antes se
  ordenan solas: la máquina arma la escalera y al final desarma las bajadas viejas que quedaron fuera (devuelve su mortero).
  Al AGRANDAR hacia la entrada, la bajada pasa al borde nuevo; si afuera hay un árbol o roca, busca otro lugar libre. Vista
  previa de la escalera al marcar, ver o agrandar una cantera. El pasto se quita en pasadas rectas de lado a lado.
- **V0.4.0:** JUGAR lleva a elegir destino: PLANETA, HQ o CC (los dos últimos en el espacio). La facción se elige una sola vez
  (CAMBIAR FACCIÓN en la pantalla de destinos). Menú y juego separados con pantalla de carga; el planeta del menú ya no se
  agranda detrás de las facciones (eso bajaba los FPS). HQ: estación propia dibujada con código, con almacén que no se pierde y
  mejoras (ampliar estación, almacén, exportación, recepción y Community Center, este último todavía sin usar). LANZADERA en la
  base: cohetes que suben materiales al HQ y bajan otros a tu base. Community Center: lugar de todos con el taller de proyectos
  bloqueado. Notificaciones con círculo rojo (novedades, avisos de admins con /aviso y avisos para ti). BORRAR: toca algo o
  mantén apretado y arrastra un cuadrado; el dron lo desarma con un rayo rojo y devuelve todo lo que costó. Reglas de
  Firebase solo de Exoryss v2 (`exo/hq`, `exo/news`, `exo/notif`).

Nada de modelos, texturas ni música de terceros: todo se dibuja y suena con código.

- `index.html`: menú, HUD, estilos y pantallas.
- `shaders.js` / `planet.js`: el planeta del menú.
- `worldgen.js`: generación del mundo (ruido propio, biomas, vegetación) por chunks.
- `genworker.js`: corre `worldgen.js` en un hilo aparte.
- `net.js`: chat, perfiles, jugadores en línea y comandos del chat.
- `sprites.js`: árboles, rocas, cristales y el dron dibujados con canvas.
- `world.js`: dibujo del mundo con WebGL. El suelo de cada chunk se pinta una vez, de una sola pasada,
  en piezas de alta resolución (cerca) y en una versión chica (lejos), así nunca queda negro.
- `game.js`: dron, cámara, controles, minimapa y biomas en pantalla.
- `auth.js`: cuenta con Google.
- `main.js`: menú, facciones, ajustes, sonido, teclado y mando.

Controles del mundo: WASD/flechas mover, Shift turbo, Q/E o rueda zoom, M mapa, Esc pausa.
Teléfono: joystick tocando la pantalla, botón TURBO, + y −, pellizcar para zoom.
Mando: stick izquierdo, RT o A turbo, LB/RB zoom, Y mapa, Start pausa.
- **V0.4.1:** Las bases de otros jugadores se ven (solo mirar): canteras, muros, puentes, lanzaderas y máquinas que se mueven;
  se cargan solo las 4 más cercanas. Camino de la cantera en L desde una esquina, con rampas de 2 x 2 alineadas; la capa 3 pide
  una cantera de 9 x 9 o más (la tarjeta muestra las capas posibles). Minado en filas rectas con menos vueltas, frente de excavación
  (la máquina se queda en lo cavado y solo el taladro toca la pared), grietas, terrones a la tolva, polvo con viento, chispas,
  barro con lluvia y la tolva que se llena. Pasto de a 2 sin huellas. Muros y rampas que se unen, contorno al seleccionar.
  BORRAR es un botón aparte. Mortero pasa a llamarse Cemento. HQ y CC usan el planeta del menú; HQ nuevo estilo Estación
  Espacial Internacional. WIPE en el menú /Mewtty con doble confirmación: planeta nuevo para todos, el HQ se salva.
  Reglas: reglas-firebase-exoryss-v3.
- **V0.4.2:** Bajada recta de 2 de ancho pegada a una pared (una rampa de 2 x 2 por capa, en la misma fila); el resto de la cantera
  se cava completo. La capa 3 pide 6 casillas de largo; canteras desde 6 x 6. El frente de excavación se rompe a mordidas (tierra en
  pedazos chicos, piedra en trozos grandes), los taludes de esa casilla retroceden mientras se cava y la punta del taladro queda
  metida en la tierra. La máquina sigue cavando sin frenar entre bloque y bloque. Las bajadas solo se usan de frente. El dron pica
  rocas (TALAR Y PICAR: dan piedra; las de hierro, hierro) y la máquina saca las rocas al preparar la cantera. Textos con taludes,
  bermas y escombrera.
- **V0.4.3:** Las rampas solo se usan de frente: se entra y se sale por sus puntas, nunca de costado (caminos, minar y manejo a mano),
  y parada sobre una rampa la máquina solo cava hacia adelante. Orugas realistas en vez de 8 ruedas (1.7 de ancho, gira en el lugar).
  Rampas con costados en cuña que siguen la pendiente, esquinas gastadas, sombra y huellas. Capas con textura continua (sin cuadros)
  y taludes continuos. Community Center nuevo: anillo con placas y ventanas, alas solares, naves que llegan y salas con su luz.
- **V0.5.0:** Industria (industry.js): cinta, distribuidor, cruce, puente de cinta (alcance 3 casillas), clasificador e inverso,
  descargador del núcleo, ascensor entre capas, taladro 2x2 sobre depósitos (hierro/carbón por capa) o arena, horno (2 hierro → 1 metal),
  refinería (2 metal → 1 pieza), horno de silicio (1 carbón + 2 arena → 1 silicio), bomba de litio (donde la sonda lo encuentra),
  central hidroeléctrica de orilla a orilla (plano primero, el dron la rellena; 2 de energía por casilla de agua) y nodos (alcance 7).
  Núcleo con 4 niveles pagados con silicio (20/60/150): la zona crece 4 casillas por nivel. Puentes en cualquier dirección y en tiempo
  real, muros nuevos, 4 muros en cuadrado = torre de vigilancia, puertas de 2x2, 3x2 y 4x2 que se abren solas. La máquina minera
  cuesta 40 de hierro, sin manejo a mano, ligada a su cantera, retrocede en vez de girar en pasillos y cava de corrido desde arriba.
  Canteras de 9x9 a 35x35, sobre rocas, con "hasta capa N". Reglas v4 (base hasta 60000 caracteres).
- **V0.5.1:** Menú de construcción con 6 pestañas (Obras, Minería, Cintas, Fábricas, Energía, Núcleo), fondo sólido, cabe en teléfono
  acostado sin tapar los botones de arriba. Muros dibujados como una sola pieza: tiras de centro a centro entre vecinos (recta,
  esquina, T, cruce, diagonal), postes en las uniones, parapeto con almenas, franja de la facción, musgo/polvo/escarcha según el bioma,
  luces de noche y grietas si reciben daño. Tocar un muro: REFORZAR (nivel 2: 3 metal + 1 pieza por casilla; nivel 3, energía:
  2 silicio + 1 metal por casilla) o arrastrar el punto de un extremo para alargarlo en tiempo real (tramo recto de hasta 16, también
  en diagonal, 2 cemento por casilla de largo). Los tramos se guardan en st.wr.
- **V0.5.2:** Puentes de ancho 2 o 3 y material madera (2 madera/casilla), cemento (2 cemento) o metal (1 metal + 1 hierro), cobrados
  por casilla de tablero (largo x ancho); pilares en el agua repartidos parejos con ondas, estribos, barandas por material, faroles
  simétricos de noche, sombra sobre el agua. Central hidroeléctrica en cualquier ángulo, grosor 2 o 3, 2 hierro + 2 cemento + 2 piedra
  por casilla, 1 de energía por casilla sobre el agua; presa con compuertas, turbinas, espuma aguas abajo, agua quieta arriba, luces;
  el motivo si no se puede sale en la tarjeta; plano en tiempo real hasta el dron. Muros: postes intermedios simétricos; 3 o más muros
  sueltos en línea se dibujan como un tramo. Tolerancia de 1 casilla en el borde de la zona para construir; el tramo que se arrastra
  fuera de la zona se corta en el borde.
- **V0.7.5:** crane.js KIND.a (grúa alta: th 2 con g.th/g.sides/g.cL/g.cR, 2x2 siempre, capa 12, pw 4 vía b.pwd, núcleo nivel 3, arte t* = titanize(g*) + elecBox en cranesprites). industry drawOres usa vetaP0-3 (oreChips) recortadas lejos de bordes. Núcleo 6x3: cuerpo en core.x y panel en core.x + PAN_DX (3), sprites nucleo/panelN/panelTapa, speedMul 0.5 con el núcleo colgando. Guía de arte en /mnt/project-files/exoryss/arte-minerales.md (fuera del repo).
- **V0.7.6:** núcleo que crece (cgeo(lv): S = 2 + lv, anclado en core.x-1.5/core.y-1.5, cuerpo y panel en celdas nuc{lv}_ij / pan{lv}_ij), obra st.cw con andamios y growWhy, tope CORE_CAP por nivel (coreRoom). check.js: registro de errores (botón rojo), versiones por archivo (window.__EXV vs window.__EXPECT, recarga una vez sin caché si se mezclan), base.bootStep revisa sistemas/dibujos/íconos antes de aterrizar, API de base envuelta (safe/recover). logistics.js integrado pero oculto (LOGI_ON = false). Al subir versión: cambiar /*EXV*/ en todos los .js, __EXPECT y ?v= en index.html.
- **V0.7.7:** fluids.js (ExorFluid: st.fl {p, pu, e}; bombas 2x2 en la orilla 0.5 L/s, tubos con linkTo/stepTo, tubo elevado con f.e, redes con sat y boost por grúa, charcos). crane.js intakes() (toma en T(fa,-1)) y waterBoost; grúa baja sola (allowNext automático). industry: horno con recs (vidrio), cinta elevada = puenteC (BRIDGE_R 5, unión con dos toques), entrada lateral de cintas, clasificadores con dir, faro con lv 1-3 (FARO_RS 14/20/35). base: pickup() letras chicas, arena con el dron (sandTile/tapSand/sandQ), FL integrado, zona en el minimapa (game.js zoneImg).
- **V0.7.8:** logistics.js visible (LOGI_ON true): zonas 't' pista, 'c' carga, 'e' estacionamiento (muelle = 'e' pegado a 'c'; caminos no cruzan 'e' salvo meta); nave = grupo de casillas c+e armadas, drawBays por piezas (piso cz*, franjas stripeRun en cuadritos, murete con bolardos y canaleta, muro whMuro, portones czRampa, techo czTecho con viga/rejilla/extractor por zoom); cargadores lg.pt {x,y,d,n 2-6,io in/out} (las cintas entran solo por la punta de los de entrada); camiones se orillan a un bolsillo y esperan (t.side/t.hold). Contador = núcleo + almacenes (have()). Faro: faroS{lv}_ij partido 256, material por nivel (FARO_MAT), iFaroA{lv}, haz faroHaz. Texturas en código: texCell en put() ('s' estuco por TEX_S, 'f' escobillado por TEX_F) solo a píxeles color cemento; brushConcrete/treadPlate.
- **V0.7.4:** drawBridge: un solo puente (BR_MAT = material de las vigas: cobre max 8, hierro 12, metal 16; 2 mortero + 1 del material por casilla; madera/cemento guardados pasan a cobre; celosiaCu con copperize, celosiaFe, celosia), losa pteC3, columnas pilarQ en esquinas y medio (round(L/6)), vigas 'celosia' por los lados y cruzando en cada par de columnas; BR_MAT sin madera (los guardados pasan a cemento). drawDam: embalse (k3), cresta presaC2 (solo hormigón), cara en escalones presaE, vertedero (lámina k3 + hilos k2) alternado con toma (presaR) y casaMaq, espumaB río abajo. Cuadros: base.rect da pendR {k:'mina'|'borrar'} con ✓/✕; 'mina' marca hasta 80 objetos y prende auto (base.autoSteer en game.js cuando no tocas el control; autoStop al moverlo).
- **V0.7.3:** granja con tierra real (f.soil/f.dirt, fase tierra), semillas por especie (SPEC, s_<especie>, f.sp/f.seed/f.ps, fase sembrar, replantar), dron y grúa dan semillas al talar (seedOf), mejoras de la sierra UPF c/h/k con sprites u* hechos con copperize(draw, true) de cranesprites (el mismo cobre de la grúa básica).
- **V0.7.2:** farm.js (ExorFarm, st.fm): granjas a/b de 5x5 a 9x9, plantas con crecimiento al azar (g/rt), sierra en puente, tolva al medio del lado de abajo que saca hacia abajo, fertilizante por cinta (IND.accept → h.farmAccept) o ABONAR, x1.5. Industria 'abono' (2 azufre + 1 agua → fertilizante). Modo vista: markObj/probeAt, botón #gProbe; sonda hasta capa 3; agua hasta llenar el dron; sin TALAR ni AGUA en el menú. worldgen quita árboles encima de rocas.
- **V0.7.1:** rocas de oro (goldRock) y azufre (sulfurCrust) rehechas.
- **V0.7.0:** 12 capas (LAYN, LTEX/LTINT, WALLC, fsh en base.js; capaW4-6 nuevas en sprites.js); menas por capa en industry.js (ORE_N grupos N1/N2/N3, ORE_T umbrales, oreAmt 15-35); craneDig saca la mena en viajes (q.om) y recién después baja la casilla; dd > 3 se guarda en q.dz. KIND básica capas 5, media 8, HARD por capa, ore por viaje 8/12. Cobre: costos de grúa media, mejoras, nodo; c* = sprites de la básica pasados a cobre (copperize) por mejora. Rocas rocaCobre, rocaAzufre, rocaOro (oro x10 en askaran y ocreth), rocaHierro rehecha (oreRock). Muros lv 1-4 (wv: 2; partidas viejas pasan a lv 4). Taladro y bomba fuera (GONE en industry.js, se devuelve el costo). ZB = 23.
- **V0.6.5:** Tolva sin viga de su lado; hopperOut reasigna lo que espera a cualquier boca conectada (portConn con h.canTake). Árbol de mejoras (b.up: básica {v,c,t} 2 niveles c/u, 10/20 hierro; media {p:'a'|'b',n}: a = 2x2 a 40 hierro + 10 piezas, b = rápida 30 hierro + 6 piezas y 60 hierro + 12 piezas); lv viejo se convierte. QUITAR LA GRÚA (removeCrane: reembolso + mejoras, el hoyo queda sin cr). Aviso de capa en el HUD (#gLayer, layerNotice) en vez del letrero. drawOres dibuja los depósitos como parte del piso; capa 2 umbral 0.2; ítems en cinta 0.58. BORRAR = botón con basurero (.gmrow). Pintar cintas: mantener 300 ms y arrastrar (game.js paintP → base.paint → IND.paint), curvas en el fantasma.
- **V0.6.4:** Plano antes de construir: industria (plan[] en industry.js, se mantiene al cambiar de pieza, ✓ paga y pone todo, tocar una pieza la quita, GIRAR cambia rot y la última pieza con dirección, flecha en el fantasma), muros (wPlan), puerta (doorPend) y lanzadera (padPend) en base.js. Los botones CONFIRMAR/CANCELAR de todas las tarjetas se ven como ✓ verde y ✕ rojo (clases ok/no). El alargue de muros arrastrando sigue construyendo al soltar.
- **V0.6.3:** Clasificador y clasificador inverso cuestan 4 hierro (antes 3 hierro + 1 pieza).
- **V0.6.2:** Marco cerrado de la grúa (solo dibujo: vigas a media casilla fuera de cada extremo, sin la parte de las bocas del frente de la tolva, esquinas gEsquina/wEsquina; las casillas del marco se revisan al poner una grúa nueva). Mejoras de la grúa básica (UPB en crane.js: 2 = 15 hierro, 3 = 30 hierro; +25% velocidad por nivel y lleva nivel casillas por viaje, se guarda lv; se devuelven al borrar). Sin la línea de color de la facción en los muros.
- **V0.6.1:** Cintas de esquina (iCintaK/iCintaJ, cuarto de anillo) cuando a una cinta le llega otra por un costado y nada por detrás; lo que llevan sigue el arco. Sin placas iJoin entre cintas (se mantiene la boca al núcleo y las placas con otras piezas). También en las bases de otros.
- **V0.6.0:** Grúa pórtico (crane.js, dibujos en cranesprites.js) en lugar de la máquina minera (su código sigue en base.js, fuera del menú; las máquinas guardadas se devuelven: 40 hierro + 4 litio + su carga; las canteras sin cavar se quitan). Se marca con dos esquinas (GRÚA BÁSICA / GRÚA MEDIA en MINERÍA), rieles por fuera de los lados largos, puente en alto (se dibuja corrido hacia arriba por su altura, con patas), carro y cabeza colgada; tolva 3x2 en el extremo más cerca del núcleo (se cambia tocando el otro extremo). El dron arma rieles desde la tolva, puente, cabeza y tolva. Trabajo fijo sin caminos: árboles/rocas/arbustos de adentro primero (lento), luego la capa más alta que falte, fila por fila desde la tolva en zigzag; cada capa espera permiso (letrero NO MINAR). Tolva con 7 bocas, una por material, que empujan a la casilla de al frente (cinta o núcleo); VACIAR CON EL DRON. ALARGAR por el extremo sin tolva. Básica: madera+piedra, sin energía, 5-9 x hasta 15, capa 2. Media: metal, energía 1.5 por nodo a 7 de la tolva, 5-15 x hasta 30, capa 3, núcleo nivel 2. Faro de zona (industria 'faro', 2x2, 10 metal + 20 cemento, máx. 4, dentro de la zona del núcleo) suma un círculo de 9 a la zona. Inventario inicial vacío. Cavar la capa 1 da arena donde hay arena (digYield).
- **V0.5.7:** Capa 1 con plan fijo (scriptSteps/pickScript: zanja x0-1 al fondo, x2-3 al fondo, pasadas a lo ancho desde x4 de la del fondo a la de adelante, fila del fondo, filas de adelante hacia la entrada); casillas solas con la máquina corrida 0.5 a su carril. Ampliaciones: cantera hija (par) con bajada a lo largo del borde compartido por afuera; se une (mergeExt) cuando su profundidad pareja alcanza la de la madre; la bajada que no queda en una esquina se desarma. Batería por viaje (batNeed) con AUTOCARGA por máquina (na). Gancho del dron: doble toque toma/suelta una máquina (colgando), dron a 0.3 de velocidad; no se suelta en agua, encima del núcleo ni donde no cabe. Vista previa del plan al marcar la cantera.
- **V0.5.6:** Borde del camino: matas del suelo de al lado en pedazos disparejos por casilla (caminoL teñido por bioma, pasto más oscuro, nieve blanca), sombra en la orilla (caminoS), piedritas afuera (caminoP), esquinas de afuera redondeadas (caminoC). CAMINO solo con toques en la pantalla (sin HASTA EL DRON).
- **V0.5.5:** Capa 1: bajada, 3 hacia adelante, sale en reversa, cava desde arriba el bolsillo de 2 de ancho al lado de la zanja (2 más largo que ella) y el resto lo cava desde adentro del hoyo (pickIn: alarga la zanja de 4, después ensancha columna por columna). La ruta guarda el rumbo de cada tramo (gira donde toca) y hace cambios de carril también en reversa; la máquina sigue la curva tal cual. CAMINO por rectángulo (2 esquinas, al menos 2 de ancho, hasta 120 casillas por vez) con borde teñido del suelo de al lado. Cosas en las cintas con dibujo propio (it_*), placas de unión entre piezas de transporte y boca hacia el núcleo. Núcleo 3 x 3 en la grilla (CORE_S 3). Joystick sin aro y sin arrastre.
- **V0.5.4:** Máquina minera rehecha: plan fijo por capa (capa 1: bajada, 3 hacia adelante desde abajo, sale en reversa y cava el resto desde arriba en pasadas de 2 que retroceden hacia la entrada; capas 2 y 3: desde arriba y la bajada nueva al final; lo que sobra, desde abajo; rescate solo para canteras viejas). Permiso por capa (`q.ok`): al terminar se detiene, letrero NO MINAR y aviso en la campana; la tarjeta de la cantera muestra qué hay en la capa siguiente y qué se pierde. Choque real: silueta de 8 puntos revisada en cada paso y giro, rutas A* por esquinas de 2x2 con rumbo (8 direcciones), giros solo donde cabe la silueta, cambio de carril en curva suave, reversa sin girar, pausa de 0,4 s al cambiar de marcha, se acomoda sola al carril. Camino de grava de 2 de ancho (OBRAS → CAMINO, 1 piedra por casilla, hasta 30 por tramo, máximo 600): la máquina solo lleva lo cavado al núcleo por un camino que una la cantera con el núcleo (y por el patio de 3 casillas alrededor de la cantera). La cantera pide 3 casillas libres hasta el núcleo y la entrada de la bajada 3 de fondo libres. Brazo plegado salvo al usarlo (rocas, descarga) y taladro recogido al andar. El dron corta arbustos (hojas). Dador de materiales para admins (menú /Mewtty): a uno mismo o a otro jugador por `exo/gift/<uid>` (reglas v5).
- **V0.5.3:** Carbón: piedras con carbón (rocaCarbon) en la superficie donde hay carbón en la capa 1 (dan 1-3 carbón + 1 piedra al
- **V0.7.9:** petróleo: worldgen oilCell/oilAt (OC 40, OIL_T 0.12, d3 alfa, water=3), bombaPe, refPe (3x3, entra atrás, gasolina adelante, caucho a los costados), estGas (gasolinera por largo, surtidores = largo/2), líquidos por red (agua/petróleo/gasolina, mezcla traba). Camión truck8 por bioma (TRUCK_COL), cuesta caucho, gasolina (FUEL_LOW 0.35 → fase 'gas'/'llenar'). Faro 28/40/70. VACIAR dron (base.dump, tecla V). coreCap(k) +50% piedra/madera/hojas/semillas. Lupa pickRes. Cemento MORT_BASE (piedras, arena, tierra al final). Borrar: LG.delAt/delDone. Almacén bays = todo menos entradas. Carga: cajas 2x2 mezcladas, llena la más llena. Techo del cargador czTecho. Cajas en el camión. Arreglos: cintas (beltItems después, sideJ en curvas), pistas laneRun + asfalto nítido, flores (clearTile en pisos/tubos/máquinas + covered() al cargar), techo sin transparencia por dron.
- **V0.7.10:** electrónica: cable/circuito/procesador (ITEMC), ensambla (s:2, chain, CHAIN/chainRecs, b.rk) con piso ensP/techo ensT (placeSplit 256) y animación drawEns (ENS_PATH, brazos, bobina, prensa, pórtico). Sembradora U.s en farm.js (rowOrd). Puerto: port.js (ExorPort) muelle/grúa pluma (dockOf, updCrane, hold)/astillero (fases obra→inundar→abrir)/barco (waterPath BFS, gasolina); containers ct en logistics.js (zonas k/v, CT_CAP 40). Borde de adorno st.po.bd (agua baja = tierra a 3 casillas o menos, orilla en tu zona; sea() lo saca del camino de los barcos). Faro FARO_GAP 20 (zona en cadena). Petróleo: PE_TANK 30, RF_CAU 40.
- **V0.7.11:** base marina en port.js: submarinos st.po.sb (3 colores SUB_COL, niveles SUB_TRIM, subPath BFS por agua real, pickJob pilares antes que piso, se aleja del piso antes de salir a flote); núcleo portátil st.po.pc (obra/suelo/agua/colgado, PC_CAP 2000, zona PC_R 12 / PC_RW 14 con agua vía floodZone wOK, zone.main para saber de dónde se paga: base apc() + payAt del toque); pilares 2 x 2 st.po.pi (ancla arriba-izquierda, tiCol + tiPilar) y piso st.po.dk (world.tileInfo parcheado: el piso cuenta como tierra; _tiRaw para la zona). Tubos: mvOf/presión, extensión bajo la bomba, tubo elevado sin -0.2, aviso de petróleo en la gasolinera.
- **V0.7.12:** mercados. market.js (ExorMarket): Exos en hq.ex, agente Mewtty (stock por turno de 30 min sembrado, límite por jugador en hq.mw, horario 6:00–7:30 → 21:00–22:30 America/Santiago sorteado por fecha), mercado entre jugadores exo/mkt + buzón exo/mail (comisión 5 %, 5 ofertas de 3 días, vencidas vuelven solas). net.js mkt*/mail*, space.js sala MERCADO, nave de Mewtty, paneles y cajas del HQ. Reglas Firebase v6.
- **V0.7.13:** hotfix: port.js S() sin st (antes de cargar la base) usa un estado vacío; speedMul no llama al puerto sin st; game.js ignora multiplicadores no finitos, vuelve a la última posición buena si queda NaN, no guarda NaN y si la posición guardada estaba rota te lleva a tu núcleo; net.js no manda NaN a exo/pres; audio del motor ignora valores no finitos. Cupo de cuadrados por capa QB 2048 → 16000 (base.js) e índices MAXQ 4096 → 16000 (world.js): con la cámara lejos lo último dibujado (grúas, granjas) se perdía.
- **V0.7.14:** descargador: costo { hierro: 6, cobre: 3 } (sin piezas).
- **V0.7.15:** generador eólico (3 niveles, viento compartido y visible), recolector de arena, abonador con agua por tubo y giro, bases ajenas con logística/tubos/puerto y grúas animadas, grúas que cavan sin conexión (hasta 3 h al volver), flechita para esconder la tarjeta, arreglo de charcos.
- **V0.7.16:** bombas sin derrames, arreglo de charcos (sprite faltante), tubos por cualquier casilla en refinería/grúa, flujo del líquido desde la bomba, camiones buscan gasolina, zonas ajenas visibles (con faros, exo/core/<uid>/z; reglas v7) y bloqueadas aunque el dueño esté desconectado.
- **V0.7.17:** helicópteros (torre, hangar con remolcador, helipuerto, estacionamiento con surtidor, puntos de carga/descarga con cajas, rutas con cálculo de gasolina), sin permiso para bajar capas, más material por casilla, sin ascensor, camiones cargan de zonas cercanas, descargador del almacén, refinería 6 piezas sin costo de piezas, arreglos de íconos duplicados, presa y plano eólico
- **V0.7.18:** se ve la marca del cargador al ponerlo en el almacén; piso de cemento debajo de muros; filtro de material en el descargador del almacén
- **V0.7.27:** varios núcleos centrales (1 de regalo, hasta 4) con zona, nivel e inventario propios; zonas que no se tocan; dron según el último núcleo central; el doble de camiones; piso de logística en rectángulo.
- **V0.7.27.1:** piso oscuro (el cemento del muelle) con selector de color en el piso, y muelle sobre el agua baja como el borde.
- **V0.7.28:** gasolinera de muelle, gasolina por distancia en barco y submarino, muelles con nombre y rutas de hasta 6 paradas, modo COMANDO para vehículos, botón NÚCLEO arma centrales y ENGANCHAR en VISTA.
- **V0.7.28.1:** botón ENGANCHAR en píldora y al lado de TURBO acostado, aparece sobre cualquier núcleo, sin teletransporte por toque doble en la tarjeta del núcleo.
- **V0.7.28.2:** botón GUARDAR, guardado en línea comprimido y copia más nueva al entrar, guardado al salir y al viajar, ponerse al día bajo la carga, ENGANCHAR solo de cerca, piso revisa lugar y costo.
- **V0.7.28.3:** Área de exportación y Área de recepción gratis y sin ampliar la estación, para sacar los primeros Exos.
- **V0.7.29:** refinería de carbón (madera → carbón natural, 3 niveles: cobre, hierro y planchas de metal), Alijo y Alijo con dron (lleva o trae entre alijos), refinería de aluminio (bauxita → aluminio, 3 niveles), torreta A-99 a mano y ensambladora de munición (cajas de 5), editor de piezas en el Taller de proyectos del Community Center.
- **V0.7.29.1:** editor de piezas sin límite cercano para poner piezas lejos, y el diseño abierto se guarda solo.
- **V0.7.29.2:** torreta A-99 con el diseño de Mewtty hecho en el editor de piezas, retroceso y casquillos; fábrica de armamento que imprime torretas y el dron las lleva.
- **V0.7.29.3:** fábrica de armamento 8x8; la parte que gira se imprime dentro de su cama; refinería de carbón nivel 3: 1 madera → 2 carbón natural por segundo con 3 de energía; mejoras de 3 niveles para la refinería de titanio, la refinería de piezas y el horno de silicio (3x3 en su nivel máximo).
- **V0.7.29.4:** descargador pegado a alijos (alijo sin filtro, saca al azar), disparo de 20 mm más fuerte, sonido nuevo, calor del cañón, disparo automático manteniendo apretado y cuadrícula fina en el editor (hasta 1/64).
- **V0.7.29.5:** mejoras de torreta en la fábrica (cañón de cromo, recarga rápida, giro rápido y cámara térmica con alerta), bala invisible con solo el impacto, sonido más fuerte y tamaño escrito en el editor (hasta 8x8).
- **V0.7.29.6:** líquidos que avanzan por los tubos según su densidad, grasa de alta temperatura y su refinería, 6 mejoras de la grúa alta de titanio, refinería de wolframio, horno mejorado, baterías de cobalto, selección múltiple en el editor, estación de drones enganchable y con mejora, munición perforante, botones de tarjeta ordenados y menos tirones
- **V0.7.26.3:** materiales del núcleo central y de los núcleos extra en una grilla ordenada; lista de bases en el mapa de la facción.
- **V0.7.26.2:** los drones ayudantes dejan lo que llevan en el núcleo más cercano de su base (central o extra).
- **V0.7.26.1:** drones ayudantes con límite de 90 casillas desde su estación y solo en la zona de su base; si se alejan mucho, reaparecen en su plataforma; más menas en todas las capas y vetas grandes de titanio desde la piedra profunda.
- **V0.7.26:** núcleos extra (2 gratis, comparten inventario, 4 niveles); núcleo portátil nivel 2; almacenes eligen qué guardan; mapa de la facción con zonas reales, territorio y carga sin bajones; drones ayudantes en toda la zona y botan si el núcleo está lleno; más titanio, hierro/cobre donde no hay valiosos, sin rocas de cobre en Pyraxis/Lumivar; torre sobre piso de logística; titanio refinado; arreglos de zona sin límites y Lago en el mar.
- **V0.7.25.2:** mapa de la facción con el detalle del minimapa; lo explorado se guarda (también en el mapa M); la X del mapa ya no queda tapada.
- **V0.7.25.1:** drones ayudantes llevan 30 por viaje (antes 10).
- **V0.7.25:** mapa de la facción (explorado + zonas + fotos) con viaje automático, flechita para ocultar botones de arriba, impresión de drones ayudantes. Reglas v8 (exo/exp).
- **V0.7.24.1:** filtros de hasta 2 materiales (descargadores y clasificadores).
- **V0.7.24:** refinería de caucho (2 L petróleo → 3 caucho cada 3 s, x2 con energía); la de petróleo no se traba con caucho lleno; borrar sobre el piso quita primero lo de encima; íconos del menú.
- **V0.7.23:** estación de drones 4x4 con hasta 4 drones ayudantes (cortar árboles, recoger piedras, llevar lo del dron al núcleo), unida al núcleo más cercano.
- **V0.7.22:** núcleo portátil más barato (con devolución), lista de núcleos y viaje con un toque, dron que sube de nivel con el núcleo (carga, alcance, velocidad, rapidez al construir) con modelos militares sin armas.
- **V0.7.21.1:** la base ya no desaparece al levantar el núcleo central (camión sin núcleo); un error de una parte no esconde el resto.
- **V0.7.21:** plataforma de lanzamiento 5x5 con torre, ascensor de cajas, entrada de cinta y de gasolina; cohetes pequeño/mediano/grande (60/150/300) reusables; muelle del HQ para bajar lo elegido y mandarlo de vuelta gratis; HQ con límite por material (2500, básicos 7500) y mejoras pagadas en Exos con tiempo de obra.
- **V0.7.20.1:** la grúa vuelca en la tolva lo que cabe (no se traba con cuatro taladros + balde); al ponerse al día al volver, la grúa se ve quieta.
- **V0.7.20:** empacadora (hojas → paja) y mezcladora de cemento sin energía; recetas "N1 - [entrada] = salida" en las fábricas; mena de titanio + refinería de titanio; circuitos → componentes eléctricos; grúa media con 40 hierro y árbol de mejoras nuevo (cuatro taladros, riel, malacate, taladro endurecido, balde, contrapeso) visible en el modelo; sin flores sobre el cemento; lagos y ríos con su nombre; camión que no se traba con el almacén lleno.
- **V0.7.19:** se guardan cargadores del almacén y lo que va en cintas/máquinas/brazos; trabajo mientras no estás (cintas, máquinas, cargadores); almacén con materiales mezclados
  picarlas); la sonda lista los depósitos para taladros en un radio de 4 por capa (hierro, carbón) y la arena de la superficie.
