// Reglas del juego, sin nada de pantalla. Se usa en el navegador y en las pruebas.
(function (raiz) {
  'use strict';

  // Para equilibrar el juego basta con tocar estos números.
  const TROPAS = {
    enano: { nombre: 'Enano', puntos: 1, vidas: 1, pasos: 2, tema: 'deportes', habilidad: 'Camaradería', efecto: 'Con otro enano aliado al lado, se le quita una respuesta incorrecta.' },
    elfo: { nombre: 'Elfo', puntos: 2, vidas: 1, pasos: 4, tema: 'geografia', habilidad: 'Paso ligero', efecto: 'Puede atravesar otras piezas al moverse.' },
    mago: { nombre: 'Mago', puntos: 3, vidas: 1, pasos: 3, tema: 'ciencia', habilidad: 'Clarividencia', efecto: 'Se le quitan dos respuestas incorrectas.' },
    golem: { nombre: 'Gólem', puntos: 4, vidas: 3, pasos: 2, tema: 'historia', habilidad: 'Muralla', efecto: 'Al defender, tiene un segundo intento si falla.' },
    bufon: { nombre: 'Bufón', puntos: 3, vidas: 2, pasos: 3, tema: null, habilidad: 'Ruleta', efecto: 'Al atacar, sortea un tema distinto en cada ronda para ambos jugadores.' },
    dragon: { nombre: 'Dragón', puntos: 5, vidas: 2, pasos: 4, tema: 'cine', habilidad: 'Aliento de fuego', efecto: 'Al ganar atacando, quita dos vidas.' },
    rey: { nombre: 'Rey', puntos: 3, vidas: 3, pasos: 2, tema: 'arte', habilidad: 'Autoridad', efecto: 'Los aliados a su lado tienen una respuesta incorrecta menos al defender.' }
  };
  const RECLUTABLES = ['enano', 'elfo', 'mago', 'bufon', 'golem', 'dragon'];
  const MAX_PIEZAS = 16;
  const RONDAS = 3;
  const DIRECCIONES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  // ---------- Reclutamiento ----------
  function crearReclutamiento(puntos, primero) {
    const restante = puntos - TROPAS.rey.puntos;
    return { puntos: [restante, restante], ejercitos: [['rey'], ['rey']], plantado: [false, false], turno: primero, primero };
  }

  function puedeReclutar(r, jugador, tipo) {
    return RECLUTABLES.includes(tipo) && !r.plantado[jugador] &&
      r.ejercitos[jugador].length < MAX_PIEZAS && TROPAS[tipo].puntos <= r.puntos[jugador];
  }

  const puedeAlgo = (r, j) => RECLUTABLES.some(t => puedeReclutar(r, j, t));
  const reclutamientoTerminado = r => !puedeAlgo(r, 0) && !puedeAlgo(r, 1);

  function pasarTurnoReclutar(r) {
    if (puedeAlgo(r, 1 - r.turno)) r.turno = 1 - r.turno;
  }

  function reclutar(r, tipo) {
    if (!puedeReclutar(r, r.turno, tipo)) return false;
    r.puntos[r.turno] -= TROPAS[tipo].puntos;
    r.ejercitos[r.turno].push(tipo);
    pasarTurnoReclutar(r);
    return true;
  }

  function plantarse(r) {
    r.plantado[r.turno] = true;
    pasarTurnoReclutar(r);
  }

  // ---------- Tablero ----------
  function tamanoTablero(ejercitos) {
    const n = Math.max(ejercitos[0].length, ejercitos[1].length);
    return n <= 5 ? 5 : n <= 8 ? 6 : 8;
  }

  // Devuelve [{tipo, columna, fila}] con fila 0 = retaguardia y 1 = vanguardia.
  function formacion(ejercito, lado) {
    const orden = ['golem', 'enano', 'dragon', 'bufon', 'elfo', 'mago'];
    const tropas = ejercito.filter(t => t !== 'rey').sort((a, b) => orden.indexOf(a) - orden.indexOf(b));
    const nDelante = Math.min(lado, Math.ceil(tropas.length * 0.6));
    const delante = tropas.slice(0, nDelante);
    const detras = tropas.slice(nDelante);
    const centro = Math.floor(lado / 2);
    const inicio = Math.floor((lado - nDelante + 1) / 2);
    const res = [{ tipo: 'rey', columna: centro, fila: 0 }];
    delante.forEach((tipo, i) => res.push({ tipo, columna: inicio + i, fila: 1 }));
    const libres = [...Array(lado).keys()].filter(c => c !== centro)
      .sort((a, b) => Math.abs(a - centro) - Math.abs(b - centro) || a - b);
    detras.forEach((tipo, i) => res.push({ tipo, columna: libres[i], fila: 0 }));
    return res;
  }

  function crearBatalla(ejercitos, empieza) {
    const lado = tamanoTablero(ejercitos);
    const piezas = [];
    ejercitos.forEach((ejercito, jugador) => {
      formacion(ejercito, lado).forEach(p => {
        // El jugador 0 va abajo; el 1, arriba y girado 180 grados.
        const x = jugador === 0 ? p.columna : lado - 1 - p.columna;
        const y = jugador === 0 ? lado - 1 - p.fila : p.fila;
        piezas.push({ id: piezas.length, tipo: p.tipo, jugador, x, y, vidas: TROPAS[p.tipo].vidas });
      });
    });
    return { lado, piezas, turno: empieza, ganador: null };
  }

  const dentro = (b, x, y) => x >= 0 && y >= 0 && x < b.lado && y < b.lado;
  const piezaEn = (b, x, y) => b.piezas.find(p => p.x === x && p.y === y);
  const contiguas = (a, c) => Math.abs(a.x - c.x) + Math.abs(a.y - c.y) === 1;

  // Casillas a las que puede ir y rivales a los que puede atacar.
  // Cada ataque lleva las casillas desde las que se puede lanzar, de más cerca a más lejos.
  function alcance(b, pieza) {
    const max = TROPAS[pieza.tipo].pasos;
    const atraviesa = pieza.tipo === 'elfo';
    const visto = new Map([[pieza.x + ',' + pieza.y, 0]]);
    const cola = [{ x: pieza.x, y: pieza.y, pasos: 0 }];
    const paradas = [];
    const movimientos = [];
    for (let i = 0; i < cola.length; i++) {
      const c = cola[i];
      const ocupante = piezaEn(b, c.x, c.y);
      if (!ocupante || ocupante === pieza) {
        paradas.push(c);
        if (c.pasos > 0) movimientos.push(c);
      }
      if (c.pasos === max) continue;
      for (const [dx, dy] of DIRECCIONES) {
        const x = c.x + dx, y = c.y + dy, clave = x + ',' + y;
        if (!dentro(b, x, y) || visto.has(clave)) continue;
        if (piezaEn(b, x, y) && !atraviesa) continue;
        visto.set(clave, c.pasos + 1);
        cola.push({ x, y, pasos: c.pasos + 1 });
      }
    }
    const ataques = [];
    for (const rival of b.piezas) {
      if (rival.jugador === pieza.jugador) continue;
      const desde = paradas.filter(c => c.pasos < max && contiguas(c, rival));
      if (desde.length) ataques.push({ id: rival.id, desde });
    }
    return { movimientos, ataques };
  }

  function puedeMover(b, jugador) {
    return b.piezas.some(p => {
      if (p.jugador !== jugador) return false;
      const a = alcance(b, p);
      return a.movimientos.length > 0 || a.ataques.length > 0;
    });
  }

  function mover(pieza, x, y) { pieza.x = x; pieza.y = y; }

  // Cambia el turno. Devuelve true si el rival estaba bloqueado y repite el mismo jugador.
  function pasarTurno(b) {
    if (b.ganador !== null) return false;
    b.turno = 1 - b.turno;
    if (puedeMover(b, b.turno)) return false;
    b.turno = 1 - b.turno;
    return true;
  }

  // ---------- Duelo ----------
  function temasDuelo(tipo, banco, azar = Math.random) {
    const tema = TROPAS[tipo].tema;
    return tema ? Array(RONDAS).fill(tema) : barajar(Object.keys(banco), azar).slice(0, RONDAS);
  }

  function resultado(ronda, a, d) {
    const terminado = ronda >= RONDAS || Math.abs(a - d) > RONDAS - ronda;
    const gana = !terminado || a === d ? null : a > d ? 'atacante' : 'defensor';
    return { terminado, gana, a, d };
  }

  // Tras un empate decide una última pregunta para el atacante.
  const desempate = acierta => acierta ? 'atacante' : 'defensor';

  // Solo se aplica el mejor descarte. Muralla es un intento extra y sí se acumula.
  function ayudas(b, pieza, defiende) {
    const aliadoAlLado = tipo => b.piezas.some(p => p !== pieza && p.jugador === pieza.jugador && p.tipo === tipo && contiguas(p, pieza));
    const segundoIntento = pieza.tipo === 'golem' && defiende;
    if (pieza.tipo === 'mago') return { quitar: 2, motivo: 'Clarividencia', segundoIntento };
    if (pieza.tipo === 'enano' && aliadoAlLado('enano')) return { quitar: 1, motivo: 'Camaradería', segundoIntento };
    if (defiende && aliadoAlLado('rey')) return { quitar: 1, motivo: 'Autoridad del rey', segundoIntento };
    return { quitar: 0, motivo: '', segundoIntento };
  }

  // gana: 'atacante', 'defensor' o null si nadie pierde vida.
  function resolverDuelo(b, atacante, defensor, gana) {
    if (!gana) return { herida: null, dano: 0, muere: false, retrocede: false };
    const vencedor = gana === 'atacante' ? atacante : defensor;
    const herida = gana === 'atacante' ? defensor : atacante;
    const golpe = gana === 'atacante' && atacante.tipo === 'dragon' ? 2 : 1;
    const dano = Math.min(golpe, herida.vidas);
    herida.vidas -= dano;
    if (herida.vidas === 0) {
      const { x, y } = herida;
      b.piezas = b.piezas.filter(p => p !== herida);
      if (gana === 'atacante') mover(atacante, x, y);
      if (herida.tipo === 'rey') b.ganador = vencedor.jugador;
      return { herida, dano, muere: true, retrocede: false };
    }
    const x = herida.x + (herida.x - vencedor.x), y = herida.y + (herida.y - vencedor.y);
    const retrocede = dentro(b, x, y) && !piezaEn(b, x, y);
    if (retrocede) mover(herida, x, y);
    return { herida, dano, muere: false, retrocede };
  }

  // ---------- Estadísticas ----------
  // respuestas: por jugador, { tema: [aciertos, total] }. piezas: por id, las que han ganado algún duelo.
  const crearEstadisticas = () => ({ respuestas: [{}, {}], piezas: {} });

  function anotarRespuesta(e, jugador, tema, acierta) {
    const r = e.respuestas[jugador][tema] ||= [0, 0];
    r[0] += Number(acierta);
    r[1]++;
  }

  function anotarDuelo(e, vencedor, dano) {
    const p = e.piezas[vencedor.id] ||= { tipo: vencedor.tipo, jugador: vencedor.jugador, duelos: 0, dano: 0 };
    p.duelos++;
    p.dano += dano;
  }

  // La que más vidas ha quitado; si empatan, la que más duelos ha ganado.
  const piezaDestacada = e => Object.values(e.piezas).sort((a, b) => b.dano - a.dano || b.duelos - a.duelos)[0] || null;

  // ---------- Partida guardada ----------
  const esJugador = j => j === 0 || j === 1;
  const esTropa = t => typeof t === 'string' && Object.hasOwn(TROPAS, t);
  const esCuenta = n => Number.isInteger(n) && n >= 0;

  function reclutamientoValido(r) {
    return !!r && esJugador(r.turno) && esJugador(r.primero) &&
      [r.puntos, r.ejercitos, r.plantado].every(l => Array.isArray(l) && l.length === 2) &&
      r.puntos.every(esCuenta) &&
      r.ejercitos.every(e => Array.isArray(e) && e.length <= MAX_PIEZAS && e.every(esTropa) && e.filter(t => t === 'rey').length === 1) &&
      !reclutamientoTerminado(r);
  }

  function batallaValida(b) {
    if (!b || ![5, 6, 8].includes(b.lado) || !esJugador(b.turno) || b.ganador !== null || !Array.isArray(b.piezas)) return false;
    return b.piezas.every(p => p && esTropa(p.tipo) && esJugador(p.jugador) && esCuenta(p.id) &&
        Number.isInteger(p.x) && Number.isInteger(p.y) && dentro(b, p.x, p.y) &&
        Number.isInteger(p.vidas) && p.vidas > 0 && p.vidas <= TROPAS[p.tipo].vidas) &&
      new Set(b.piezas.map(p => p.id)).size === b.piezas.length &&
      new Set(b.piezas.map(p => p.x + ',' + p.y)).size === b.piezas.length &&
      [0, 1].every(j => b.piezas.filter(p => p.jugador === j && p.tipo === 'rey').length === 1);
  }

  function estadisticasValidas(e) {
    return !!e && Array.isArray(e.respuestas) && e.respuestas.length === 2 &&
      e.respuestas.every(r => r && Object.values(r).every(c => Array.isArray(c) && c.length === 2 && c.every(esCuenta))) &&
      !!e.piezas && Object.values(e.piezas).every(p => p && esTropa(p.tipo) && esJugador(p.jugador) && esCuenta(p.duelos) && esCuenta(p.dano));
  }

  // ---------- Preguntas ----------
  function barajar(lista, azar) {
    const l = lista.slice();
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  }

  // Al agotar un tema vuelven a entrar en el sorteo solo las más antiguas (un 10 %).
  // vistas: textos ya usados por tema, del más antiguo al más reciente.
  function crearMazo(banco, azar = Math.random, vistas = {}, guardar = () => {}) {
    const elegir = lista => lista[Math.floor(azar() * lista.length)];
    function preparar([texto, correcta, b, c, d, nivel]) {
      return { texto, correcta, nivel, opciones: barajar([correcta, b, c, d], azar) };
    }
    return function sacar(tema, enPareja = false) {
      const todas = banco[tema].preguntas;
      const existe = new Set(todas.map(p => p[0]));
      const usadas = new Set((Array.isArray(vistas[tema]) ? vistas[tema] : []).filter(t => existe.has(t)));
      const disponibles = () => todas.filter(p => !usadas.has(p[0]));
      let libres = disponibles();
      if (!libres.length) {
        const antiguas = usadas.values();
        for (let i = 0; i < Math.ceil(todas.length / 10); i++) usadas.delete(antiguas.next().value);
        libres = disponibles();
      }
      const primera = elegir(libres);
      const elegidas = [primera];
      if (enPareja) {
        const mismoNivel = p => p !== primera && p[5] === primera[5];
        const otras = libres.filter(mismoNivel);
        // Un historial antiguo puede dejar una pregunta sin pareja.
        // En ese caso recuperamos la más antigua de su nivel.
        const segunda = otras.length ? elegir(otras) :
          todas.filter(mismoNivel).sort((a, b) => vistas[tema].indexOf(a[0]) - vistas[tema].indexOf(b[0]))[0];
        elegidas.push(segunda);
      }
      for (const [texto] of elegidas) {
        usadas.delete(texto);
        usadas.add(texto);
      }
      vistas[tema] = [...usadas];
      guardar(vistas);
      return enPareja ? elegidas.map(preparar) : preparar(primera);
    };
  }

  function respuestasQuitadas(pregunta, cuantas, azar = Math.random) {
    return barajar(pregunta.opciones.filter(o => o !== pregunta.correcta), azar).slice(0, cuantas);
  }

  const Motor = {
    TROPAS, RECLUTABLES, MAX_PIEZAS, RONDAS, temasDuelo, resultado, desempate,
    crearReclutamiento, puedeReclutar, reclutar, plantarse, reclutamientoTerminado,
    tamanoTablero, crearBatalla, piezaEn, alcance, puedeMover, mover, pasarTurno,
    crearEstadisticas, anotarRespuesta, anotarDuelo, piezaDestacada,
    reclutamientoValido, batallaValida, estadisticasValidas,
    ayudas, resolverDuelo, crearMazo, respuestasQuitadas
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;
  else raiz.Motor = Motor;
})(typeof window !== 'undefined' ? window : globalThis);
