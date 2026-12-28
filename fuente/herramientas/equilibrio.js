// Torneo reproducible a 15 puntos. Cada pareja alterna la iniciativa.
const M = require('../js/motor');
// Se modifica únicamente la copia en memoria de este proceso.
if (process.argv.includes('--dragon-3')) M.TROPAS.dragon.vidas = 3;
const equipos = {
  enanos: Array(12).fill('enano'),
  elfos: Array(6).fill('elfo'),
  magos: Array(4).fill('mago'),
  bufones: Array(4).fill('bufon'),
  golems: Array(3).fill('golem'),
  dragones: ['dragon', 'dragon', 'elfo'],
  mixto: ['dragon', 'golem', 'elfo', 'enano']
};
let semilla = 17;
const azar = () => (semilla = Math.imul(1664525, semilla) + 1013904223 >>> 0) / 2 ** 32;
const elegir = lista => lista[Math.floor(azar() * lista.length)];
const distancia = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

function partida(a, b, inicio, sabe) {
  const mesa = M.crearBatalla([a, b].map(t => ['rey', ...equipos[t]]), inicio);
  function acierta(p, defensa) {
    const h = M.ayudas(mesa, p, defensa);
    return azar() < sabe + (1 - sabe) * (h.segundoIntento ? 2 : 1) / (4 - h.quitar);
  }
  for (let turno = 1; turno <= 150; turno++) {
    const rey = mesa.piezas.find(p => p.jugador !== mesa.turno && p.tipo === 'rey');
    const jugadas = mesa.piezas.filter(p => p.jugador === mesa.turno).map(p => ({ p, ...M.alcance(mesa, p) }));
    const ataques = jugadas.flatMap(j => j.ataques.map(o => ({ p: j.p, o })));
    if (ataques.length) {
      const directos = ataques.filter(j => j.o.id === rey.id);
      const { p, o } = elegir(directos.length ? directos : ataques);
      const rival = mesa.piezas.find(q => q.id === o.id);
      M.mover(p, o.desde[0].x, o.desde[0].y);
      let x = 0, y = 0;
      for (let i = 1; i <= M.RONDAS; i++) {
        x += Number(acierta(p, false));
        y += Number(acierta(rival, true));
        const r = M.resultado(i, x, y);
        if (r.terminado) {
          M.resolverDuelo(mesa, p, rival, r.gana || M.desempate(acierta(p, false)));
          break;
        }
      }
    } else {
      const pasos = jugadas.flatMap(j => j.movimientos.map(c => ({ p: j.p, c, d: distancia(c, rey) })));
      const min = Math.min(...pasos.map(s => s.d));
      const { p, c } = elegir(pasos.filter(s => s.d === min));
      M.mover(p, c.x, c.y);
    }
    if (mesa.ganador !== null) return { gana: mesa.ganador, turno };
    M.pasarTurno(mesa);
  }
  return { gana: null, turno: 150 };
}

for (const sabe of [0.25, 0.75]) {
  const nombres = Object.keys(equipos);
  const victorias = Object.fromEntries(nombres.map(n => [n, 0]));
  let total = 0, primero = 0, largas = 0, turnos = 0;
  for (const [i, a] of nombres.entries()) {
    for (const b of nombres.slice(i + 1)) {
      for (let j = 0; j < 200; j++) {
        const { gana, turno } = partida(a, b, j % 2, sabe);
        total++;
        turnos += turno;
        if (gana === null) largas++;
        else victorias[[a, b][gana]]++;
        if (gana === j % 2) primero++;
      }
    }
  }
  console.log({ sabe, victorias, total, primero, largas, mediaTurnos: turnos / total });
}
