// Ejecutar con: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/motor.js');
const PREGUNTAS = require('../js/preguntas.js');

function azarFijo(semilla) {
  return () => {
    semilla = (semilla + 0x6D2B79F5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pieza = (id, tipo, jugador, x, y, vidas = M.TROPAS[tipo].vidas) => ({ id, tipo, jugador, x, y, vidas });
const mesa = (piezas, lado = 5) => ({ lado, piezas, turno: 0, ganador: null });
const va = (b, p, x, y) => M.alcance(b, p).movimientos.some(m => m.x === x && m.y === y);

test('el banco de preguntas está bien formado', () => {
  const enunciados = new Set();
  for (const [tema, { preguntas }] of Object.entries(PREGUNTAS)) {
    assert.ok(preguntas.length >= 200, tema);
    for (const p of preguntas) {
      assert.equal(p.length, 6, p[0]);
      assert.ok([1, 2, 3].includes(p[5]));
      assert.ok(p.slice(0, 5).every(t => t.trim() && t === t.trim()), p[0]);
      const normal = p.slice(0, 5).map(t => t.normalize('NFC').toLowerCase().replace(/\s+/g, ' '));
      assert.match(normal[0], /^¿.+\?$/);
      assert.ok(!enunciados.has(normal[0]), p[0]);
      enunciados.add(normal[0]);
      assert.equal(new Set(normal.slice(1)).size, 4, p[0]);
    }
  }
  for (const t of Object.values(M.TROPAS)) assert.ok(t === M.TROPAS.bufon || PREGUNTAS[t.tema]);
});

test('cada ronda empareja niveles sin repetir preguntas durante el primer ciclo', () => {
  const sacar = M.crearMazo(PREGUNTAS, azarFijo(9));
  for (const [tema, banco] of Object.entries(PREGUNTAS)) {
    const vistas = [];
    for (let i = 0; i < banco.preguntas.length; i++) {
      const [a, d] = sacar(tema, true);
      assert.equal(a.nivel, d.nivel);
      for (const p of [a, d]) {
        assert.ok(!vistas.slice(-180).includes(p.texto));
        assert.equal(p.opciones.length, 4);
        assert.ok(p.opciones.every(o => typeof o === 'string'));
        vistas.push(p.texto);
      }
    }
    assert.equal(new Set(vistas.slice(0, 200)).size, 200);
  }
});

test('una pregunta aislada por un historial antiguo recupera la pareja más antigua de su nivel', () => {
  const lista = PREGUNTAS.arte.preguntas;
  const ultima = lista.at(-1);
  const sacar = M.crearMazo(PREGUNTAS, azarFijo(7), { arte: lista.slice(0, -1).map(p => p[0]) });
  const [a, d] = sacar('arte', true);
  assert.equal(a.texto, ultima[0]);
  assert.equal(d.texto, lista.find(p => p[5] === ultima[5])[0]);
});

test('el bufón sortea tres temas distintos; el dragón mantiene cine y tiene dos vidas', () => {
  const temas = M.temasDuelo('bufon', PREGUNTAS, azarFijo(8));
  assert.equal(new Set(temas).size, 3);
  assert.ok(temas.every(t => PREGUNTAS[t]));
  assert.deepEqual(M.temasDuelo('dragon', PREGUNTAS), ['cine', 'cine', 'cine']);
  assert.equal(M.TROPAS.dragon.vidas, 2);
});

test('solo se cierra antes de la tercera ronda si la ventaja es insalvable', () => {
  assert.equal(M.resultado(1, 0, 0).terminado, false);
  assert.equal(M.resultado(2, 2, 1).terminado, false);
  assert.equal(M.resultado(2, 2, 0).gana, 'atacante');
  assert.equal(M.resultado(2, 0, 2).gana, 'defensor');
  assert.equal(M.resultado(3, 1, 2).gana, 'defensor');
  assert.deepEqual(M.resultado(3, 3, 3), { terminado: true, gana: null, a: 3, d: 3 });
});

test('tras un empate decide la última pregunta del atacante', () => {
  assert.equal(M.desempate(true), 'atacante');
  assert.equal(M.desempate(false), 'defensor');
});

test('las estadísticas cuentan aciertos por tema y destacan a quien más daño hace', () => {
  const e = M.crearEstadisticas();
  assert.equal(M.piezaDestacada(e), null);
  M.anotarRespuesta(e, 0, 'cine', true);
  M.anotarRespuesta(e, 0, 'cine', false);
  M.anotarRespuesta(e, 1, 'arte', true);
  assert.deepEqual(e.respuestas, [{ cine: [1, 2] }, { arte: [1, 1] }]);
  const elfo = pieza(3, 'elfo', 1, 0, 0), dragon = pieza(4, 'dragon', 0, 1, 1);
  M.anotarDuelo(e, elfo, 1);
  M.anotarDuelo(e, dragon, 2);
  assert.equal(M.piezaDestacada(e).tipo, 'dragon');
  M.anotarDuelo(e, elfo, 1);
  assert.deepEqual(M.piezaDestacada(e), { tipo: 'elfo', jugador: 1, duelos: 2, dano: 2 });
  assert.ok(M.estadisticasValidas(JSON.parse(JSON.stringify(e))));
  for (const mala of [null, {}, { respuestas: [{}], piezas: {} }, { respuestas: [{ cine: 3 }, {}], piezas: {} }, { respuestas: [{}, {}], piezas: { 1: { tipo: 'orco' } } }]) {
    assert.equal(M.estadisticasValidas(mala), false);
  }
});

test('una partida guardada se recupera igual y una estropeada se descarta', () => {
  const copia = x => JSON.parse(JSON.stringify(x));
  const r = M.crearReclutamiento(10, 0);
  assert.ok(M.reclutamientoValido(copia(r)));
  const b = M.crearBatalla([['rey', 'dragon'], ['rey', 'mago']], 1);
  assert.deepEqual(copia(b), b);
  assert.ok(M.batallaValida(copia(b)));
  const estropeos = [
    x => { x.lado = 7; }, x => { x.turno = 2; }, x => { x.ganador = 0; }, x => { x.piezas = null; },
    x => { x.piezas[0].tipo = 'toString'; }, x => { x.piezas[0].x = 9; }, x => { x.piezas[0].vidas = 0; },
    x => { x.piezas[0].vidas = 99; }, x => { x.piezas[1].id = 0; }, x => { x.piezas.shift(); },
    x => { Object.assign(x.piezas[1], { x: x.piezas[0].x, y: x.piezas[0].y }); }
  ];
  estropeos.forEach((f, i) => { const x = copia(b); f(x); assert.equal(M.batallaValida(x), false, `caso ${i}`); });
  assert.equal(M.batallaValida(null), false);
  for (const f of [x => { x.turno = 5; }, x => { x.ejercitos[0] = []; }, x => { x.puntos = [7]; }, x => { x.plantado = [true, true]; }]) {
    const x = copia(r); f(x); assert.equal(M.reclutamientoValido(x), false);
  }
});

test('el mazo no repite hasta agotar el tema', () => {
  const sacar = M.crearMazo(PREGUNTAS, azarFijo(1));
  const n = PREGUNTAS.historia.preguntas.length;
  assert.equal(new Set(Array.from({ length: n }, () => sacar('historia').texto)).size, n);
  assert.ok(sacar('historia').texto);
});

test('el mazo recuerda las usadas al volver a abrir el juego', () => {
  const n = PREGUNTAS.cine.preguntas.length, azar = azarFijo(3), salidas = [];
  let guardado = '{}';
  for (let i = 0; i < n * 2; i++) {
    const sacar = M.crearMazo(PREGUNTAS, azar, JSON.parse(guardado), v => { guardado = JSON.stringify(v); });
    salidas.push(sacar('cine').texto);
  }
  assert.equal(new Set(salidas.slice(0, n)).size, n);
  salidas.forEach((t, i) => assert.ok(!salidas.slice(Math.max(0, i - Math.floor(n * 0.9)), i).includes(t), t));
});

test('cada tema reparte todas sus preguntas y las ayudas respetan la solución', () => {
  const azar = azarFijo(10), sacar = M.crearMazo(PREGUNTAS, azar);
  for (const [tema, banco] of Object.entries(PREGUNTAS)) {
    const pendientes = new Map(banco.preguntas.map(([q, a]) => [q, a]));
    for (let i = 0; i < banco.preguntas.length; i++) {
      const p = sacar(tema);
      assert.equal(p.correcta, pendientes.get(p.texto));
      assert.ok(p.opciones.includes(p.correcta));
      assert.ok(!M.respuestasQuitadas(p, 2, azar).includes(p.correcta));
      pendientes.delete(p.texto);
    }
    assert.equal(pendientes.size, 0);
  }
});

test('el mazo aguanta una memoria estropeada', () => {
  const vistas = { cine: 'x', arte: ['pregunta que ya no existe'] };
  const sacar = M.crearMazo(PREGUNTAS, azarFijo(4), vistas);
  assert.ok(sacar('cine').texto && sacar('arte').texto);
  assert.equal(vistas.arte.length, 1);
});

test('reclutar alterna, descuenta puntos y respeta el presupuesto', () => {
  const r = M.crearReclutamiento(10, 1);
  assert.deepEqual(r.puntos, [7, 7]);
  assert.ok(M.reclutar(r, 'dragon'));
  assert.equal(r.turno, 0);
  M.plantarse(r);
  assert.equal(r.turno, 1);
  assert.equal(M.reclutar(r, 'mago'), false);
  assert.ok(M.reclutar(r, 'elfo'));
  assert.ok(M.reclutamientoTerminado(r));
});

test('moverse: gira, no va en diagonal ni atraviesa, salvo el elfo', () => {
  const e = pieza(0, 'enano', 0, 2, 2);
  let b = mesa([e]);
  assert.ok(va(b, e, 3, 3) && va(b, e, 4, 2) && !va(b, e, 4, 3));
  b = mesa([e, pieza(1, 'golem', 0, 3, 2), pieza(2, 'golem', 0, 2, 3)]);
  assert.ok(!va(b, e, 3, 3) && !va(b, e, 4, 2) && !va(b, e, 3, 2));
  e.tipo = 'elfo';
  assert.ok(va(b, e, 3, 3) && va(b, e, 4, 2) && !va(b, e, 3, 2));
});

test('atacar gasta un paso', () => {
  const e = pieza(0, 'enano', 0, 0, 0);
  assert.equal(M.alcance(mesa([e, pieza(1, 'rey', 1, 2, 0)]), e).ataques[0].desde[0].x, 1);
  assert.equal(M.alcance(mesa([e, pieza(1, 'rey', 1, 3, 0)]), e).ataques.length, 0);
});

test('duelo: retroceso, daño, muerte, ocupación y victoria', () => {
  const g = pieza(0, 'golem', 0, 1, 2), r = pieza(1, 'rey', 1, 2, 2), d = pieza(2, 'dragon', 0, 2, 3);
  const b = mesa([g, r, d]);
  assert.ok(M.resolverDuelo(b, g, r, 'atacante').retrocede);
  assert.deepEqual([r.x, r.y, r.vidas], [3, 2, 2]);
  M.mover(d, 3, 3);
  const fin = M.resolverDuelo(b, d, r, 'atacante');
  assert.ok(fin.muere && fin.dano === 2);
  assert.deepEqual([d.x, d.y, b.ganador], [3, 2, 0]);
});

test('duelo: el atacante herido retrocede, contra el borde no, y sin vencedor no pasa nada', () => {
  const a = pieza(0, 'golem', 0, 1, 0), d = pieza(1, 'dragon', 1, 2, 0);
  const b = mesa([a, d]);
  assert.equal(M.resolverDuelo(b, a, d, 'defensor').dano, 1);
  assert.equal(a.x, 0);
  M.mover(d, 1, 0);
  assert.equal(M.resolverDuelo(b, a, d, 'defensor').retrocede, false);
  assert.equal(a.x, 0);
  M.resolverDuelo(b, a, d, null);
  assert.equal(a.vidas, 1);
});

test('habilidades de duelo', () => {
  const e1 = pieza(0, 'enano', 0, 0, 0), e2 = pieza(1, 'enano', 0, 1, 0), rey = pieza(2, 'rey', 0, 1, 1);
  const g = pieza(3, 'golem', 0, 2, 1), m = pieza(4, 'mago', 0, 1, 2);
  const b = mesa([e1, e2, rey, g, m]);
  assert.equal(M.ayudas(b, e1, false).quitar, 1);
  assert.equal(M.ayudas(b, m, true).quitar, 2);
  assert.deepEqual([M.ayudas(b, g, true).quitar, M.ayudas(b, g, true).segundoIntento], [1, true]);
  assert.deepEqual([M.ayudas(b, g, false).quitar, M.ayudas(b, g, false).segundoIntento], [0, false]);
  assert.equal(M.ayudas(b, rey, true).quitar, 0);
});

test('si el rival está bloqueado, repite el mismo jugador', () => {
  // Dos piezas propias encierran a un rey en la esquina: aún puede atacarlas.
  const b = mesa([pieza(0, 'enano', 0, 1, 0), pieza(1, 'enano', 0, 0, 1), pieza(2, 'rey', 1, 0, 0)]);
  assert.equal(M.pasarTurno(b), false);
  const sin = mesa([pieza(0, 'enano', 0, 1, 0)]);
  assert.equal(M.pasarTurno(sin), true);
  assert.equal(sin.turno, 0);
});

test('3000 partidas simuladas mantienen el tablero coherente', () => {
  const azar = azarFijo(7), elige = l => l[Math.floor(azar() * l.length)];
  let acabadas = 0;
  for (let n = 0; n < 3000; n++) {
    const r = M.crearReclutamiento(elige([10, 15, 20]), n % 2);
    while (!M.reclutamientoTerminado(r)) {
      M.reclutar(r, elige(M.RECLUTABLES.filter(t => M.puedeReclutar(r, r.turno, t))));
    }
    const b = M.crearBatalla(r.ejercitos, 1 - r.primero);
    for (let t = 0; t < 600 && b.ganador === null; t++) {
      assert.equal(new Set(b.piezas.map(p => p.x + ',' + p.y)).size, b.piezas.length);
      assert.ok(b.piezas.every(p => p.x >= 0 && p.y >= 0 && p.x < b.lado && p.y < b.lado && p.vidas > 0));
      assert.equal(b.piezas.filter(p => p.tipo === 'rey').length, 2);
      const jugadas = b.piezas.filter(p => p.jugador === b.turno).map(p => ({ p, a: M.alcance(b, p) }));
      const ataques = jugadas.flatMap(({ p, a }) => a.ataques.map(q => ({ p, q })));
      if (ataques.length) {
        const { p, q } = elige(ataques), d = elige(q.desde);
        M.mover(p, d.x, d.y);
        M.resolverDuelo(b, p, b.piezas.find(z => z.id === q.id), elige(['atacante', 'defensor', null]));
      } else {
        const { p, a } = elige(jugadas.filter(j => j.a.movimientos.length));
        const m = elige(a.movimientos);
        M.mover(p, m.x, m.y);
      }
      M.pasarTurno(b);
    }
    if (b.ganador !== null) acabadas++;
  }
  assert.ok(acabadas > 2900, `solo acabaron ${acabadas}`);
});
