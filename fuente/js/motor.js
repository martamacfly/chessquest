// Reglas del juego, sin nada de pantalla. Se usa en el navegador y en las pruebas.
(function (raiz) {
  'use strict';

  // Para equilibrar el juego basta con tocar estos números.
  const TROPAS = {
    enano: { nombre: 'Enano', puntos: 1, vidas: 1, pasos: 2, tema: 'deportes', habilidad: 'Camaradería', efecto: 'Con otro enano aliado al lado, se le quita una respuesta incorrecta.' },
    elfo: { nombre: 'Elfo', puntos: 2, vidas: 1, pasos: 4, tema: 'geografia', habilidad: 'Paso ligero', efecto: 'Puede atravesar otras piezas al moverse.' },
    mago: { nombre: 'Mago', puntos: 3, vidas: 1, pasos: 3, tema: 'ciencia', habilidad: 'Clarividencia', efecto: 'Se le quitan dos respuestas incorrectas.' },
    golem: { nombre: 'Gólem', puntos: 4, vidas: 3, pasos: 2, tema: 'historia', habilidad: 'Muralla', efecto: 'Al defender, tiene un segundo intento si falla.' },
    dragon: { nombre: 'Dragón', puntos: 5, vidas: 3, pasos: 4, tema: 'cine', habilidad: 'Aliento de fuego', efecto: 'Al ganar atacando, quita dos vidas.' },
    rey: { nombre: 'Rey', puntos: 3, vidas: 3, pasos: 2, tema: 'arte', habilidad: 'Autoridad', efecto: 'Los aliados a su lado tienen una respuesta incorrecta menos al defender.' }
  };
  const RECLUTABLES = ['enano', 'elfo', 'mago', 'golem', 'dragon'];
  const MAX_PIEZAS = 16;
  const MAX_DESEMPATES = 3;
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
    const orden = ['golem', 'enano', 'dragon', 'elfo', 'mago'];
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
  // Las ayudas no se suman: se aplica la mejor.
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

  // ---------- Preguntas ----------
  function barajar(lista, azar) {
    const l = lista.slice();
    for (let i = l.length - 1; i > 0; i--) {
      const j = Math.floor(azar() * (i + 1));
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  }

  // Reparte preguntas sin repetir hasta agotar las de cada tema. Después vuelven a salir, empezando por la mitad más antigua.
  // vistas: textos ya usados por tema, del más antiguo al más reciente. guardar(vistas) se llama tras cada pregunta.
  function crearMazo(banco, azar = Math.random, vistas = {}, guardar = () => {}) {
    return function sacar(tema) {
      const todas = banco[tema].preguntas;
      const existe = new Set(todas.map(p => p[0]));
      let usadas = (Array.isArray(vistas[tema]) ? vistas[tema] : []).filter(t => existe.has(t));
      let libres = todas.filter(p => !usadas.includes(p[0]));
      if (!libres.length) {
        usadas = usadas.slice(Math.ceil(usadas.length / 2));
        libres = todas.filter(p => !usadas.includes(p[0]));
      }
      const [texto, correcta, ...malas] = libres[Math.floor(azar() * libres.length)];
      vistas[tema] = [...usadas, texto];
      guardar(vistas);
      return { texto, correcta, opciones: barajar([correcta, ...malas], azar) };
    };
  }

  function respuestasQuitadas(pregunta, cuantas, azar = Math.random) {
    return barajar(pregunta.opciones.filter(o => o !== pregunta.correcta), azar).slice(0, cuantas);
  }

  const Motor = {
    TROPAS, RECLUTABLES, MAX_PIEZAS, MAX_DESEMPATES,
    crearReclutamiento, puedeReclutar, reclutar, plantarse, reclutamientoTerminado,
    tamanoTablero, crearBatalla, piezaEn, alcance, puedeMover, mover, pasarTurno,
    ayudas, resolverDuelo, crearMazo, respuestasQuitadas
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Motor;
  else raiz.Motor = Motor;
})(typeof window !== 'undefined' ? window : globalThis);
