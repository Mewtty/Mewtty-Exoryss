// Genera los datos de los chunks en un hilo aparte, así el juego no se traba mientras exploras.
var V = (self.location && self.location.search) || '';
importScripts('worldgen.js' + V, 'mesh.js' + V);
var amap = null;
var worlds = {};
self.onmessage = function (e) {
  var m = e.data, w = worlds[m.seed] || (worlds[m.seed] = new ExorWorld.World(m.seed));
  try {
    if (m.t === 'c') {
      var d = w.chunk(m.cx, m.cy);
      self.postMessage({ t: 'c', cx: m.cx, cy: m.cy, d: d }, [d.d1.buffer, d.d2.buffer, d.d3.buffer, d.aux.buffer, d.biome.buffer, d.water.buffer, d.height.buffer]);
    } else if (m.t === 'm') {
      // mallas de árboles/rocas y pasto (el hilo principal solo las sube a la tarjeta gráfica)
      if (m.amap) amap = m.amap;
      var sp = ExorMesh.sprites(m.objs, m.cx, m.cy, amap), gr = ExorMesh.grass(m.biome, m.water, m.cx, m.cy, m.low, amap);
      var tr = []; if (sp) tr.push(sp.buffer); if (gr) tr.push(gr.buffer);
      self.postMessage({ t: 'm', cx: m.cx, cy: m.cy, mv: m.mv, sp: sp, gr: gr }, tr);
    } else if (m.t === 'f') {
      self.postMessage({ t: 'f', id: m.id, r: w.findBiome(m.b, m.x, m.y, 30000) });
    } else if (m.t === 't') {
      var r = w.thumbFields(m.cx, m.cy);
      self.postMessage({ t: 't', cx: m.cx, cy: m.cy, d: r }, [r.biome.buffer, r.water.buffer, r.height.buffer]);
    }
  } catch (err) {
    self.postMessage({ t: 'e', k: m.t, cx: m.cx, cy: m.cy, err: String(err && err.message || err) });
  }
};
