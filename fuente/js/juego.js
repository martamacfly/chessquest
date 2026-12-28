// Pantallas e interacción. Las reglas están en motor.js.
(function () {
  'use strict';

  const M = window.Motor, TEMAS = window.PREGUNTAS;
  const nivel = ['', 'Fácil', 'Medio', 'Difícil'];
  const temaTropa = t => t.tema ? TEMAS[t.tema].nombre : 'Tema aleatorio';
  const app = document.getElementById('app');
  const capa = document.getElementById('capa');
  const aviso = document.getElementById('aviso');

  const ajustes = { nombres: ['Jugador 1', 'Jugador 2'], puntos: 10, segundos: 20 };
  // Las preguntas usadas se recuerdan en este navegador, para que no se repitan de una partida a otra.
  const CLAVE_VISTAS = 'chessquest-preguntas-vistas';
  let vistas = {};
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE_VISTAS));
    if (datos && typeof datos === 'object' && !Array.isArray(datos)) vistas = datos;
  } catch { /* sin memoria: solo se recuerdan mientras la página sigue abierta */ }
  const sacarPregunta = M.crearMazo(TEMAS, Math.random, vistas, v => {
    try { localStorage.setItem(CLAVE_VISTAS, JSON.stringify(v)); } catch { /* almacenamiento lleno o bloqueado */ }
  });
  let reclutamiento, batalla, estadisticas;
  let victorias = [0, 0]; // partidas ganadas en esta serie de revanchas
  let seleccion = null;   // { pieza, alcance, objetivo }
  let ocupado = false;    // mientras hay animación o duelo no se puede jugar
  let cronica = [];
  let escena;             // tablero 3D; null si el dispositivo no puede con él
  let vista3D = true;

  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const nombre = j => esc(ajustes.nombres[j]);
  const anunciar = t => { aviso.textContent = t; };
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const espera = ms => new Promise(r => setTimeout(r, ms));
  const sinAnimacion = matchMedia('(prefers-reduced-motion: reduce)');
  const ficha = (tipo, jugador) => `<span class="ficha bando-${jugador}">${dibujo(tipo)}</span>`;
  const corazones = (vidas, total) => `<span class="vidas" aria-hidden="true">${'<i></i>'.repeat(vidas)}${'<i class="perdida"></i>'.repeat(total - vidas)}</span>`;

  // ---------- Memoria ----------
  const CLAVE_AJUSTES = 'chessquest-ajustes', CLAVE_PARTIDA = 'chessquest-partida';
  const OPCIONES = {
    puntos: [[10, '10'], [15, '15'], [20, '20']],
    segundos: [[15, '15 s'], [20, '20 s'], [30, '30 s'], [0, 'Sin límite']]
  };
  function leer(clave) {
    try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; }
  }
  function escribir(clave, datos) {
    try { localStorage.setItem(clave, JSON.stringify(datos)); } catch { /* sin memoria se juega igual, pero no se guarda */ }
  }
  const ajustesValidos = a => !!a && Array.isArray(a.nombres) && a.nombres.length === 2 && a.nombres.every(n => typeof n === 'string' && n.trim()) &&
    Object.keys(OPCIONES).every(campo => OPCIONES[campo].some(([v]) => v === a[campo]));
  function ponerAjustes({ nombres, puntos, segundos }) { Object.assign(ajustes, { nombres: [...nombres], puntos, segundos }); }

  // Se guarda al acabar cada turno: si se recarga a mitad de un duelo, se vuelve al momento anterior al ataque.
  function guardarPartida(datos) { escribir(CLAVE_PARTIDA, { version: 1, ajustes, victorias, ...datos }); }
  const guardarBatalla = b => guardarPartida({ batalla: b, estadisticas, cronica });
  function borrarPartida() { try { localStorage.removeItem(CLAVE_PARTIDA); } catch { /* sin memoria no hay nada que borrar */ } }
  function partidaGuardada() {
    const p = leer(CLAVE_PARTIDA);
    if (!p || p.version !== 1 || !ajustesValidos(p.ajustes)) return null;
    if (!Array.isArray(p.victorias) || p.victorias.length !== 2 || !p.victorias.every(Number.isInteger)) return null;
    if (p.batalla) return M.batallaValida(p.batalla) && M.estadisticasValidas(p.estadisticas) && Array.isArray(p.cronica) ? p : null;
    return M.reclutamientoValido(p.reclutamiento) ? p : null;
  }
  function continuarPartida(p) {
    ponerAjustes(p.ajustes);
    victorias = p.victorias;
    if (p.batalla) {
      ({ batalla, estadisticas } = p);
      cronica = p.cronica.map(String);
      mostrarBatalla();
      anunciar(`Turno de ${ajustes.nombres[batalla.turno]}`);
    } else {
      reclutamiento = p.reclutamiento;
      pantallaReclutar();
      anunciar(`Elige ${ajustes.nombres[reclutamiento.turno]}`);
    }
    scrollTo(0, 0);
  }

  // ---------- Instalar como app ----------
  // El botón está siempre a la vista. Si el navegador permite instalar, abre su ventana; si no, explica cómo hacerlo.
  let oferta = null;
  const yaEsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !location.protocol.startsWith('http');
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); oferta = e; });
  addEventListener('appinstalled', () => { oferta = null; });

  async function instalar() {
    if (oferta) { const o = oferta; oferta = null; return o.prompt(); }
    const n = navigator.userAgent;
    const apple = /iPhone|iPad|iPod/.test(n) || (/Macintosh/.test(n) && navigator.maxTouchPoints > 1);
    const pasos = apple ? ['Abre esta página en Safari.', 'Pulsa el botón Compartir, el cuadrado con una flecha hacia arriba.', 'Elige «Añadir a pantalla de inicio».']
      : /Android/.test(n) ? ['Abre esta página en Chrome.', 'Pulsa el menú ⋮, arriba a la derecha.', 'Elige «Instalar aplicación» o «Añadir a pantalla de inicio».']
      : ['Abre esta página en Chrome o Edge.', 'Pulsa el icono de instalar, a la derecha de la barra de direcciones.', 'Si no aparece, busca la opción de instalar en el menú del navegador.'];
    await preguntarCapa(`<h2 id="titulo-ventana">Instalar Saber o Caer</h2>
      <ol class="pasos">${pasos.map(t => `<li>${t}</li>`).join('')}</ol>
      <p>Si ya lo tienes instalado, búscalo entre tus aplicaciones.</p>
      <div class="acciones"><button class="principal" data-valor="ok">Entendido</button></div>`);
    cerrarCapa();
    const b = document.getElementById('instalar');
    if (b) b.focus();
  }

  // ---------- Ventanas ----------
  function abrirCapa(html, clase = '') {
    capa.innerHTML = `<div class="ventana ${clase}" role="dialog" aria-modal="true" aria-labelledby="titulo-ventana">${html}</div>`;
    capa.hidden = false;
    app.inert = true;
    const foco = capa.querySelector('[data-foco]') || capa.querySelector('button');
    if (foco) foco.focus();
  }
  function cerrarCapa() {
    capa.hidden = true;
    capa.innerHTML = '';
    app.inert = false;
  }
  // Muestra una ventana y espera a que se pulse uno de sus botones con data-valor.
  function preguntarCapa(html, clase) {
    abrirCapa(html, clase);
    return new Promise(resolver => {
      capa.querySelectorAll('[data-valor]').forEach(b => b.addEventListener('click', () => resolver(b.dataset.valor), { once: true }));
    });
  }

  // ---------- Inicio ----------
  function pantallaInicio() {
    if (escena) escena.desmontar();
    const guardada = partidaGuardada();
    const radios = (campo, valores) => valores.map(([v, texto]) => `
      <label class="opcion"><input type="radio" name="${campo}" value="${v}" ${ajustes[campo] === v ? 'checked' : ''}><span>${texto}</span></label>`).join('');
    app.className = 'inicio';
    app.innerHTML = `
      <header class="portada">
        <div class="desfile" aria-hidden="true">${['enano', 'mago', 'rey'].map(t => ficha(t, 0)).join('')}${['dragon', 'elfo', 'golem'].map(t => ficha(t, 1)).join('')}</div>
        <h1>Saber o Caer</h1>
        <p>Recluta un ejército, avanza por el tablero y gana cada duelo respondiendo preguntas. Vence quien derrote al rey rival.</p>
      </header>
      ${guardada ? `<section class="panel guardada" aria-labelledby="titulo-guardada">
        <div><h2 id="titulo-guardada">Partida a medias</h2><p>${esc(guardada.ajustes.nombres[0])} contra ${esc(guardada.ajustes.nombres[1])}, ${guardada.batalla ? 'en plena batalla' : 'reclutando'}.</p></div>
        <button class="principal" id="continuar">Continuar partida</button></section>` : ''}
      <form id="ajustes" class="panel">
        <div class="nombres">
          ${[0, 1].map(j => `<label class="campo bando-${j}">Bando ${j === 0 ? 'rojo' : 'azul'}
            <input name="nombre${j}" maxlength="16" autocomplete="off" value="${nombre(j)}"></label>`).join('')}
        </div>
        <fieldset><legend>Puntos para cada ejército</legend><div class="opciones">${radios('puntos', OPCIONES.puntos)}</div></fieldset>
        <fieldset><legend>Tiempo por pregunta</legend><div class="opciones">${radios('segundos', OPCIONES.segundos)}</div></fieldset>
        <button class="principal">Reclutar ejércitos</button>
      </form>
      <button class="secundario" id="instalar" ${yaEsApp ? 'hidden' : ''}>Instalar como app</button>
      <details class="panel reglas"><summary>Cómo se juega</summary>${textoReglas()}</details>`;
    document.getElementById('instalar').addEventListener('click', instalar);
    if (guardada) document.getElementById('continuar').addEventListener('click', () => continuarPartida(guardada));
    document.getElementById('ajustes').addEventListener('submit', async e => {
      e.preventDefault();
      const d = new FormData(e.target);
      if (guardada) {
        const v = await preguntarCapa(`<h2 id="titulo-ventana">¿Empezar otra partida?</h2><p>Se perderá la partida a medias.</p>
          <div class="acciones"><button class="secundario" data-valor="no" data-foco>Volver</button><button class="principal" data-valor="si">Empezar otra</button></div>`);
        cerrarCapa();
        if (v !== 'si') return;
      }
      const antes = ajustes.nombres.join('\n');
      ajustes.nombres = [0, 1].map(j => d.get('nombre' + j).trim() || 'Jugador ' + (j + 1));
      if (ajustes.nombres[0].toLowerCase() === ajustes.nombres[1].toLowerCase()) ajustes.nombres[1] += ' (azul)';
      ajustes.puntos = Number(d.get('puntos'));
      ajustes.segundos = Number(d.get('segundos'));
      if (ajustes.nombres.join('\n') !== antes) victorias = [0, 0];
      escribir(CLAVE_AJUSTES, ajustes);
      empezarReclutamiento();
    });
    scrollTo(0, 0);
  }

  function textoReglas() {
    return `<ul>
      <li><b>Reclutar:</b> el rey cuesta ${M.TROPAS.rey.puntos} puntos y es obligatorio. El resto se gasta en tropas, una cada uno por turnos.</li>
      <li><b>Mover:</b> una pieza por turno, girando cuando quieras. En diagonal no se avanza.</li>
      <li><b>Atacar:</b> pulsa un rival señalado. El ataque cuesta un paso y se hace desde una casilla contigua, sin diagonales. Si eliminas al defensor, ocupas su casilla.</li>
      <li><b>Duelo al mejor de tres:</b> en cada ronda, primero ataca y después defiende. Cada jugador responde una pregunta distinta del mismo tema y nivel. El atacante marca el tema. Cada acierto suma un punto.</li>
      <li><b>Resultado:</b> gana quien más aciertos acumule en tres rondas. Con 2–0 tras dos rondas se termina antes.</li>
      <li><b>Desempate:</b> si hay empate tras tres rondas, el atacante responde una última pregunta. Si acierta, gana el duelo; si falla, lo gana el defensor.</li>
      <li><b>Ayudas:</b> se aplica el mayor descarte de respuestas. El segundo intento del gólem se suma sin reiniciar el reloj.</li>
      <li><b>Daño:</b> quien pierde el duelo pierde una vida (dos si le ataca un dragón) y retrocede una casilla, si tiene hueco. Sin vidas, desaparece.</li>
      <li><b>Cámara:</b> arrastra para girar e inclinar el tablero. Acércate con la rueda del ratón o pellizcando con dos dedos.</li>
      <li><b>Ganar:</b> derrota al rey rival. Si cae el tuyo, pierdes la partida.</li></ul>
      <h3>Las piezas</h3>
      <ul>${['rey', ...M.RECLUTABLES].map(k => M.TROPAS[k]).map(t => `<li><b>${t.nombre}</b> (${plural(t.puntos, 'punto', 'puntos')}, ${plural(t.vidas, 'vida', 'vidas')}, de 1 a ${t.pasos} casillas). ${temaTropa(t)}. <b>${t.habilidad}:</b> ${t.efecto}</li>`).join('')}</ul>`;
  }

  // ---------- Reclutamiento ----------
  function empezarReclutamiento() {
    if (escena) escena.desmontar();
    reclutamiento = M.crearReclutamiento(ajustes.puntos, Math.random() < 0.5 ? 0 : 1);
    pantallaReclutar();
    scrollTo(0, 0);
    anunciar(`Empieza reclutando ${ajustes.nombres[reclutamiento.turno]}`);
  }

  function datosTropa(t) {
    return `<dl>
      <div><dt>Vidas</dt><dd>${t.vidas}</dd></div>
      <div><dt>Casillas</dt><dd>1 a ${t.pasos}</dd></div>
      <div><dt>Preguntas</dt><dd>${temaTropa(t)}</dd></div></dl>
      <p><b>${t.habilidad}.</b> ${t.efecto}</p>`;
  }

  function pantallaReclutar() {
    const r = reclutamiento, j = r.turno;
    guardarPartida({ reclutamiento: r });
    const columna = k => `
      <section class="ejercito bando-${k} ${k === j ? 'activo' : ''}">
        <h2>${nombre(k)}</h2>
        <p class="puntos"><strong>${r.puntos[k]}</strong> ${r.puntos[k] === 1 ? 'punto' : 'puntos'}${r.plantado[k] ? ', ejército cerrado' : ''}</p>
        <ul>${r.ejercitos[k].map(t => `<li title="${M.TROPAS[t].nombre}">${ficha(t, k)}<span class="solo-lector">${M.TROPAS[t].nombre}</span></li>`).join('')}</ul>
      </section>`;
    app.className = 'reclutar';
    app.innerHTML = `
      <header class="cabecera bando-${j}"><h1>Elige <span class="nombre">${nombre(j)}</span></h1>
        <button class="secundario" id="plantarse">Cerrar mi ejército</button></header>
      <div class="ejercitos">${columna(0)}${columna(1)}</div>
      <div class="catalogo bando-${j}">
        <article class="carta carta-rey">
          <div class="carta-cabeza">${ficha('rey', j)}<h3>${M.TROPAS.rey.nombre}</h3></div>
          ${datosTropa(M.TROPAS.rey)}
          <p><b>Si cae, pierdes la partida.</b></p>
          <p class="incluido">Ya incluido por ${M.TROPAS.rey.puntos} puntos</p>
        </article>${M.RECLUTABLES.map(tipo => {
        const t = M.TROPAS[tipo];
        return `<article class="carta">
          <div class="carta-cabeza">${ficha(tipo, j)}<h3>${t.nombre}</h3></div>
          ${datosTropa(t)}
          <button data-tipo="${tipo}" ${M.puedeReclutar(r, j, tipo) ? '' : 'disabled'} aria-label="Reclutar ${t.nombre} por ${plural(t.puntos, 'punto', 'puntos')}">Reclutar por ${t.puntos}</button>
        </article>`;
      }).join('')}</div>`;

    const seguir = tipo => {
      if (M.reclutamientoTerminado(r)) return empezarBatalla();
      pantallaReclutar();
      const mismo = tipo && app.querySelector(`[data-tipo="${tipo}"]:not(:disabled)`);
      (mismo || app.querySelector('[data-tipo]:not(:disabled)')).focus({ preventScroll: true });
      anunciar(`Elige ${ajustes.nombres[r.turno]}, ${plural(r.puntos[r.turno], 'punto', 'puntos')}`);
    };
    app.querySelectorAll('[data-tipo]').forEach(b => b.addEventListener('click', () => { M.reclutar(r, b.dataset.tipo); seguir(b.dataset.tipo); }));
    document.getElementById('plantarse').addEventListener('click', async () => {
      const v = await preguntarCapa(`<h2 id="titulo-ventana">¿Cerrar el ejército de ${nombre(r.turno)}?</h2>
        <p>Perderás ${plural(r.puntos[r.turno], 'punto', 'puntos')} sin gastar.</p>
        <div class="acciones"><button class="secundario" data-valor="no" data-foco>Seguir reclutando</button><button class="principal" data-valor="si">Cerrar ejército</button></div>`);
      cerrarCapa();
      if (v === 'si') { M.plantarse(r); seguir(); }
    });
  }

  // ---------- Batalla ----------
  function empezarBatalla() {
    batalla = M.crearBatalla(reclutamiento.ejercitos, 1 - reclutamiento.primero);
    estadisticas = M.crearEstadisticas();
    cronica = [];
    mostrarBatalla();
    apuntar(`Empieza ${ajustes.nombres[batalla.turno]}.`);
    pintar();
    guardarBatalla(batalla);
  }

  function mostrarBatalla() {
    seleccion = null;
    ocupado = false;
    app.className = 'batalla';
    app.innerHTML = `
      <section class="lateral bando-1" id="lado-1"></section>
      <div class="centro">
        <p id="turno"></p>
        <div class="mesa" id="mesa"><div id="tablero" role="group" aria-label="Tablero" style="--lado:${batalla.lado}"></div></div>
        <div class="camara" role="group" aria-label="Cámara">
          ${[['izquierda', '↺', 'Girar a la izquierda'], ['menos', '−', 'Alejar'], ['centrar', 'Centrar', 'Centrar la vista'], ['mas', '+', 'Acercar'], ['derecha', '↻', 'Girar a la derecha']]
            .map(([o, t, n]) => `<button class="secundario" data-camara="${o}" aria-label="${n}" title="${n}">${t}</button>`).join('')}
        </div>
        <p id="pista"></p>
        <div id="detalle-movil"></div>
      </div>
      <section class="lateral bando-0" id="lado-0"></section>
      <footer class="pie">
        <section><h2>Crónica</h2><ol id="cronica"></ol></section>
        <div class="acciones"><button class="secundario" id="cambiar-vista"></button><button class="secundario" id="ver-reglas">Reglas</button><button class="secundario" id="abandonar">Abandonar</button></div>
      </footer>`;
    const tablero = document.getElementById('tablero');
    for (let y = 0; y < batalla.lado; y++) {
      for (let x = 0; x < batalla.lado; x++) {
        const b = document.createElement('button');
        b.className = 'casilla' + ((x + y) % 2 ? ' oscura' : '');
        b.dataset.x = x; b.dataset.y = y;
        b.addEventListener('click', () => pulsar(x, y));
        tablero.append(b);
      }
    }
    tablero.addEventListener('keydown', moverFoco);
    tablero.addEventListener('focusin', marcarFoco);
    tablero.addEventListener('focusout', marcarFoco);
    app.querySelectorAll('[data-camara]').forEach(b => b.addEventListener('click', () => { if (escena) escena.camara(b.dataset.camara); }));
    document.getElementById('cambiar-vista').addEventListener('click', () => { vista3D = !vista3D; prepararVista(); });
    document.getElementById('ver-reglas').addEventListener('click', async () => {
      if (ocupado) return;
      await preguntarCapa(`<h2 id="titulo-ventana">Cómo se juega</h2><div class="reglas">${textoReglas()}</div><div class="acciones"><button class="principal" data-valor="ok">Volver al tablero</button></div>`);
      cerrarCapa();
    });
    document.getElementById('abandonar').addEventListener('click', async () => {
      if (ocupado) return;
      const v = await preguntarCapa(`<h2 id="titulo-ventana">¿Abandonar la partida?</h2><p>Se perderá la batalla en curso.</p>
        <div class="acciones"><button class="secundario" data-valor="no" data-foco>Seguir jugando</button><button class="principal" data-valor="si">Abandonar</button></div>`);
      cerrarCapa();
      if (v === 'si') { borrarPartida(); pantallaInicio(); }
    });
    prepararVista();
    scrollTo(0, 0);
  }

  // Pone el tablero en 3D o en 2D. Sin WebGL se queda en 2D y se oculta el botón.
  function prepararVista() {
    if (vista3D && escena === undefined) escena = window.crearEscena(pulsar, () => { escena.desmontar(); escena = null; prepararVista(); });
    const en3D = vista3D && !!escena;
    const mesa = document.getElementById('mesa'), boton = document.getElementById('cambiar-vista');
    if (!mesa) return;
    mesa.classList.toggle('en-3d', en3D);
    boton.hidden = escena === null;
    boton.textContent = en3D ? 'Ver en 2D' : 'Ver en 3D';
    if (escena) escena.desmontar();
    if (en3D) { escena.nueva(batalla); escena.montar(mesa); }
    pintar();
  }
  const focoTeclado = () => {
    const c = document.activeElement && document.activeElement.closest('.casilla');
    return c && c.matches(':focus-visible') ? { x: Number(c.dataset.x), y: Number(c.dataset.y) } : null;
  };
  function marcarFoco() { if (escena) requestAnimationFrame(() => escena && escena.enfocar(focoTeclado())); }

  function moverFoco(e) {
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    const c = e.target.closest('.casilla');
    if (!d || !c) return;
    e.preventDefault();
    const s = casilla(Number(c.dataset.x) + d[0], Number(c.dataset.y) + d[1]);
    if (s) s.focus();
  }

  const casilla = (x, y) => document.querySelector(`.casilla[data-x="${x}"][data-y="${y}"]`);
  function apuntar(t) { cronica.unshift(t); if (cronica.length > 6) cronica.pop(); anunciar(t); }

  function pintar() {
    const s = seleccion;
    const antes = new Map([...document.querySelectorAll('#tablero [data-pieza]')].map(e => [e.dataset.pieza, e.getBoundingClientRect()]));
    document.querySelectorAll('.casilla').forEach(c => {
      const x = Number(c.dataset.x), y = Number(c.dataset.y), p = M.piezaEn(batalla, x, y);
      const en = l => l.some(m => m.x === x && m.y === y);
      const objetivo = s && s.objetivo;
      const destino = s && (objetivo ? en(objetivo.desde) : en(s.alcance.movimientos));
      const atacable = s && p && (objetivo ? objetivo.id === p.id : s.alcance.ataques.some(a => a.id === p.id));
      c.classList.toggle('destino', !!destino);
      c.classList.toggle('atacable', !!atacable);
      c.classList.toggle('elegida', !!s && p === s.pieza);
      c.classList.toggle('propia', !!p && p.jugador === batalla.turno && !ocupado);
      const t = p && M.TROPAS[p.tipo];
      c.innerHTML = p ? `<span class="pieza" data-pieza="${p.id}">${ficha(p.tipo, p.jugador)}${corazones(p.vidas, t.vidas)}</span>` : '';
      c.setAttribute('aria-label', `Columna ${x + 1}, fila ${y + 1}: ` +
        (p ? `${t.nombre} de ${ajustes.nombres[p.jugador]}, ${plural(p.vidas, 'vida', 'vidas')}` : 'vacía') +
        (atacable ? ', puedes atacar' : destino ? ', puedes ir' : ''));
    });

    const en3D = document.getElementById('mesa').classList.contains('en-3d');
    if (en3D) {
      const claves = l => new Set(l.map(c => c.x + ',' + c.y));
      const objetivo = s && s.objetivo;
      const blancos = !s ? [] : (objetivo ? [objetivo] : s.alcance.ataques).map(a => batalla.piezas.find(p => p.id === a.id));
      escena.actualizar({
        piezas: batalla.piezas, vidasDe: p => M.TROPAS[p.tipo].vidas,
        elegida: s ? s.pieza.id : null,
        destinos: claves(!s ? [] : objetivo ? objetivo.desde : s.alcance.movimientos),
        atacables: claves(blancos),
        propias: new Set(ocupado ? [] : batalla.piezas.filter(p => p.jugador === batalla.turno).map(p => p.id)),
        foco: focoTeclado()
      });
    }
    if (!en3D && !sinAnimacion.matches) {
      document.querySelectorAll('#tablero [data-pieza]').forEach(e => {
        const a = antes.get(e.dataset.pieza), b = e.getBoundingClientRect();
        if (a && (Math.abs(a.x - b.x) > 1 || Math.abs(a.y - b.y) > 1)) {
          e.animate([{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px)` }, { transform: 'none' }], { duration: 280, easing: 'ease-out' });
        }
      });
    }

    const turno = document.getElementById('turno');
    turno.className = 'bando-' + batalla.turno;
    turno.innerHTML = `Turno de <span class="nombre">${nombre(batalla.turno)}</span>`;
    document.getElementById('pista').textContent =
      !s ? 'Elige una de tus piezas.' :
      s.objetivo ? 'Elige desde qué casilla atacas, o pulsa otra vez al rival para ir por el camino más corto.' :
      s.alcance.ataques.length ? 'Muévete a una casilla marcada o ataca a un rival señalado.' :
      s.alcance.movimientos.length ? 'Muévete a una casilla marcada.' : 'Esta pieza no puede moverse. Elige otra.';

    [0, 1].forEach(j => {
      const suyas = batalla.piezas.filter(p => p.jugador === j);
      const rey = suyas.find(p => p.tipo === 'rey');
      const elegida = s && s.pieza.jugador === j ? s.pieza : null;
      const t = elegida && M.TROPAS[elegida.tipo];
      const lado = document.getElementById('lado-' + j);
      lado.classList.toggle('activo', batalla.turno === j);
      lado.innerHTML = `<h2>${nombre(j)}</h2>
        <p>Rey ${corazones(rey ? rey.vidas : 0, M.TROPAS.rey.vidas)}<span class="solo-lector">${plural(rey ? rey.vidas : 0, 'vida', 'vidas')}</span></p>
        <p>${plural(suyas.length, 'pieza', 'piezas')}</p>
        ${t ? `<div class="detalle"><h3>${t.nombre}</h3>${datosTropa(t)}</div>` : ''}`;
    });
    // En pantallas estrechas la ficha va bajo el tablero para que este no se desplace al elegir.
    document.getElementById('detalle-movil').innerHTML = s ? `<h3>${M.TROPAS[s.pieza.tipo].nombre}</h3>${datosTropa(M.TROPAS[s.pieza.tipo])}` : '';
    document.getElementById('cronica').innerHTML = cronica.map(t => `<li>${esc(t)}</li>`).join('');
  }

  function pulsar(x, y) {
    if (ocupado) return;
    const p = M.piezaEn(batalla, x, y), s = seleccion;
    if (p && p.jugador === batalla.turno && !(s && s.objetivo && p === s.pieza && s.objetivo.desde.some(c => c.x === x && c.y === y))) {
      seleccion = s && s.pieza === p ? null : { pieza: p, alcance: M.alcance(batalla, p), objetivo: null };
      return pintar();
    }
    if (!s) return;
    if (s.objetivo) {
      if (p && p.id === s.objetivo.id) return atacar(s.pieza, p, s.objetivo.desde[0]);
      const desde = s.objetivo.desde.find(c => c.x === x && c.y === y);
      if (desde) return atacar(s.pieza, batalla.piezas.find(q => q.id === s.objetivo.id), desde);
    }
    if (p) {
      const ataque = s.alcance.ataques.find(a => a.id === p.id);
      if (ataque && ataque.desde.length === 1) return atacar(s.pieza, p, ataque.desde[0]);
      s.objetivo = ataque || null;
      return pintar();
    }
    if (!s.objetivo && s.alcance.movimientos.some(m => m.x === x && m.y === y)) {
      M.mover(s.pieza, x, y);
      return terminarTurno();
    }
    seleccion = null;
    pintar();
  }

  function terminarTurno() {
    seleccion = null;
    ocupado = false;
    if (batalla.ganador !== null) { pintar(); return pantallaFinal(); }
    const bloqueado = M.pasarTurno(batalla);
    if (bloqueado) apuntar(`${ajustes.nombres[1 - batalla.turno]} no puede mover y pierde el turno.`);
    else anunciar(`Turno de ${ajustes.nombres[batalla.turno]}`);
    pintar();
    guardarBatalla(batalla);
  }

  async function atacar(atacante, defensor, desde) {
    ocupado = true;
    seleccion = null;
    M.mover(atacante, desde.x, desde.y);
    pintar();
    if (desde.pasos && !sinAnimacion.matches) await espera(vista3D && escena ? 680 : 320);

    const { gana, a, d, desempate } = await duelo(atacante, defensor);
    cerrarCapa();
    if (escena && vista3D) await escena.pelea(atacante.id, defensor.id, gana);
    const nA = M.TROPAS[atacante.tipo].nombre, nD = M.TROPAS[defensor.tipo].nombre;
    const r = M.resolverDuelo(batalla, atacante, defensor, gana);
    const [vencedor, nV, nP] = gana === 'atacante' ? [atacante, nA, nD] : [defensor, nD, nA];
    const nH = `${nP} de ${ajustes.nombres[1 - vencedor.jugador]}`;
    const frase = r.muere
      ? `${nV} de ${ajustes.nombres[vencedor.jugador]} elimina a ${nH}.`
      : `${nV} de ${ajustes.nombres[vencedor.jugador]} vence: ${nH} pierde ${plural(r.dano, 'vida', 'vidas')}${r.retrocede ? ' y retrocede' : ''}.`;
    M.anotarDuelo(estadisticas, vencedor, r.dano);
    apuntar(`${a}–${d}${desempate ? ' y desempate' : ''} · ${frase}`);
    pintar();
    // Se guarda ya, con el turno pasado: recargar en la ventana del resultado no deshace el duelo.
    if (batalla.ganador !== null) { victorias[batalla.ganador]++; borrarPartida(); }
    else {
      const despues = structuredClone(batalla);
      M.pasarTurno(despues);
      guardarBatalla(despues);
    }
    await espera(sinAnimacion.matches ? 0 : 750);
    await preguntarCapa(`<div class="desenlace bando-${vencedor.jugador}">
        <div class="contendientes">
          ${[atacante, defensor].map(p => `<div class="${r.muere && r.herida === p ? 'caida' : ''}">${ficha(p.tipo, p.jugador)}${corazones(p.vidas, M.TROPAS[p.tipo].vidas)}</div>`).join('<span aria-hidden="true">contra</span>')}
        </div>
        <h2 id="titulo-ventana">Gana ${nombre(vencedor.jugador)}${desempate ? ' en el desempate' : ''}</h2>
        ${marcador(atacante, a, d)}
        <p>${esc(frase)}</p>
        <div class="acciones"><button class="principal" data-valor="ok">${batalla.ganador === null ? 'Volver al tablero' : 'Ver victoria'}</button></div></div>`);
    cerrarCapa();
    terminarTurno();
    const foco = casilla(defensor.x, defensor.y);
    if (batalla.ganador === null && foco) foco.focus({ preventScroll: true });
  }

  // ---------- Duelo ----------
  function marcador(atacante, a, d) {
    return `<p class="marcador"><span>${nombre(atacante.jugador)}</span><b>${a} – ${d}</b><span>${nombre(1 - atacante.jugador)}</span></p>`;
  }

  async function duelo(atacante, defensor) {
    const temas = M.temasDuelo(atacante.tipo, TEMAS);
    const presentacion = [atacante, defensor].map((p, i) => {
      const a = M.ayudas(batalla, p, i === 1);
      const ventajas = [];
      if (a.quitar) ventajas.push(`${a.motivo}: ${a.quitar === 1 ? 'una respuesta incorrecta menos' : 'dos respuestas incorrectas menos'}`);
      if (a.segundoIntento) ventajas.push('Muralla: segundo intento');
      return `<div class="bando-${p.jugador}">${ficha(p.tipo, p.jugador)}<h3>${M.TROPAS[p.tipo].nombre}</h3>
        <p class="nombre">${nombre(p.jugador)}</p><p>${i === 0 ? 'Ataca' : 'Defiende'}</p>${ventajas.map(v => `<p class="ventaja">${v}</p>`).join('')}</div>`;
    });
    await preguntarCapa(`<h2 id="titulo-ventana">Duelo al mejor de tres</h2>
      <p>${atacante.tipo === 'bufon' ? 'Ruleta del bufón: ' + temas.map(t => TEMAS[t].nombre).join(' → ') : TEMAS[temas[0]].nombre}. Una pregunta por jugador y ronda. Gana quien más acierte. Si hay empate, decide una última pregunta para ${nombre(atacante.jugador)}.</p>
      <div class="contendientes grandes">${presentacion.join('<span aria-hidden="true">contra</span>')}</div>
      <div class="acciones"><button class="principal" data-valor="ok">Pregunta para ${nombre(atacante.jugador)}</button></div>`);

    let a = 0, d = 0;
    const puntos = () => marcador(atacante, a, d);
    for (let ronda = 1; ronda <= M.RONDAS; ronda++) {
      const tema = temas[ronda - 1];
      const [pa, pd] = sacarPregunta(tema, true);
      await preguntar(atacante, false, tema, ronda, pa, puntos, acierta => {
        a += Number(acierta);
        M.anotarRespuesta(estadisticas, atacante.jugador, tema, acierta);
        return `Pregunta para ${nombre(defensor.jugador)}`;
      });
      await preguntar(defensor, true, tema, ronda, pd, puntos, acierta => {
        d += Number(acierta);
        M.anotarRespuesta(estadisticas, defensor.jugador, tema, acierta);
        const r = M.resultado(ronda, a, d);
        return r.gana ? 'Ver el resultado' : r.terminado ? `Desempate: ${nombre(atacante.jugador)}` : `Ronda ${ronda + 1}: ${nombre(atacante.jugador)}`;
      });
      const resultado = M.resultado(ronda, a, d);
      if (resultado.gana) return { ...resultado, desempate: false };
    }
    const tema = temas[M.RONDAS - 1];
    const acierta = await preguntar(atacante, false, tema, 0, sacarPregunta(tema), puntos, bien => {
      M.anotarRespuesta(estadisticas, atacante.jugador, tema, bien);
      return 'Ver el resultado';
    });
    return { gana: M.desempate(acierta), a, d, desempate: true };
  }

  // ronda: 0 es la pregunta de desempate.
  function preguntar(pieza, defiende, tema, ronda, pregunta, puntos, registrar) {
    const ayuda = M.ayudas(batalla, pieza, defiende);
    const quitadas = M.respuestasQuitadas(pregunta, ayuda.quitar);
    let intentos = ayuda.segundoIntento ? 2 : 1;
    const limite = ajustes.segundos;

    return new Promise(resolver => {
      abrirCapa(`<div class="bando-${pieza.jugador}">
        <div class="pregunta-cabeza">${ficha(pieza.tipo, pieza.jugador)}
          <div><p class="nombre">${nombre(pieza.jugador)}</p><p>${ronda ? `Ronda ${ronda}/${M.RONDAS}` : 'Desempate'} · ${TEMAS[tema].nombre} · ${nivel[pregunta.nivel]}</p></div>
          ${limite ? `<p class="reloj"><span class="solo-lector">Segundos: </span><span id="reloj">${limite}</span></p>` : ''}
        </div>
        ${puntos()}
        ${ronda ? '' : '<p class="decisiva">Si aciertas, ganas el duelo. Si fallas, lo pierdes.</p>'}
        ${limite ? '<div class="barra" aria-hidden="true"><i id="barra"></i></div>' : ''}
        <h2 id="titulo-ventana" tabindex="-1" data-foco>${esc(pregunta.texto)}</h2>
        <div class="respuestas">${pregunta.opciones.map((o, i) => `<button data-i="${i}" ${quitadas.includes(o) ? 'disabled class="quitada"' : ''}><kbd>${i + 1}</kbd><span>${esc(o)}</span></button>`).join('')}</div>
        <p id="veredicto" role="status">${ayuda.quitar ? `${ayuda.motivo}: ${ayuda.quitar === 1 ? 'una respuesta descartada' : 'dos respuestas descartadas'}.` : ''}</p>
        <div class="acciones" id="siguiente"></div></div>`, 'pregunta');

      const botones = [...capa.querySelectorAll('.respuestas button')];
      const veredicto = document.getElementById('veredicto');
      const fin = performance.now() + limite * 1000;
      let cerrada = false;
      const tic = limite ? setInterval(() => {
        const queda = Math.max(0, fin - performance.now());
        document.getElementById('reloj').textContent = Math.ceil(queda / 1000);
        document.getElementById('barra').style.transform = `scaleX(${queda / (limite * 1000)})`;
        capa.firstElementChild.classList.toggle('apurado', queda < 5000);
        if (queda === 0) cerrar(false, 'Se acabó el tiempo.');
      }, 100) : null;

      function cerrar(acierta, texto) {
        if (cerrada) return;
        cerrada = true;
        clearInterval(tic);
        document.removeEventListener('keydown', teclas);
        botones.forEach((b, i) => {
          b.disabled = true;
          if (pregunta.opciones[i] === pregunta.correcta) b.classList.add('correcta');
        });
        veredicto.className = acierta ? 'bien' : 'mal';
        veredicto.textContent = acierta ? texto : `${texto} La respuesta era: ${pregunta.correcta}.`;
        const s = document.getElementById('siguiente');
        s.innerHTML = `<button class="principal">${registrar(acierta)}</button>`;
        capa.querySelector('.marcador').outerHTML = puntos();
        s.firstChild.addEventListener('click', () => resolver(acierta), { once: true });
        s.firstChild.focus();
      }

      function responder(i) {
        const b = botones[i];
        if (cerrada || !b || b.disabled) return;
        if (limite && performance.now() >= fin) return cerrar(false, 'Se acabó el tiempo.');
        if (pregunta.opciones[i] === pregunta.correcta) return cerrar(true, '¡Correcto!');
        b.disabled = true;
        b.classList.add('fallada');
        if (--intentos > 0) {
          veredicto.textContent = 'No es esa. La Muralla te da un segundo intento.';
          document.getElementById('titulo-ventana').focus();
        } else cerrar(false, 'Has fallado.');
      }
      function teclas(e) {
        if (!e.repeat && /^[1-4]$/.test(e.key)) responder(Number(e.key) - 1);
      }
      botones.forEach((b, i) => b.addEventListener('click', () => responder(i)));
      document.addEventListener('keydown', teclas);
    });
  }

  // ---------- Final ----------
  function resumen() {
    const { respuestas } = estadisticas, m = M.piezaDestacada(estadisticas);
    const temas = Object.keys(TEMAS).filter(t => respuestas.some(r => r[t]));
    const total = r => Object.values(r).reduce(([a, n], [b, k]) => [a + b, n + k], [0, 0]);
    const celdas = cuentas => cuentas.map(c => `<td>${c ? `${c[0]} de ${c[1]}` : '–'}</td>`).join('');
    return `${m ? `<div class="destacada bando-${m.jugador}">${ficha(m.tipo, m.jugador)}
        <p><b>Pieza más valiosa:</b> ${M.TROPAS[m.tipo].nombre} de ${nombre(m.jugador)}. Ganó ${plural(m.duelos, 'duelo', 'duelos')} y quitó ${plural(m.dano, 'vida', 'vidas')}.</p></div>` : ''}
      <table class="resumen"><caption>Aciertos</caption>
        <thead><tr><th scope="col">Tema</th>${[0, 1].map(j => `<th scope="col" class="bando-${j}"><span>${nombre(j)}</span></th>`).join('')}</tr></thead>
        <tbody>${temas.map(t => `<tr><th scope="row">${TEMAS[t].nombre}</th>${celdas(respuestas.map(r => r[t]))}</tr>`).join('')}</tbody>
        <tfoot><tr><th scope="row">Total</th>${celdas(respuestas.map(total))}</tr></tfoot></table>
      <p>Partidas ganadas</p>
      <p class="marcador"><span>${nombre(0)}</span><b>${victorias[0]} – ${victorias[1]}</b><span>${nombre(1)}</span></p>`;
  }

  async function pantallaFinal() {
    const g = batalla.ganador;
    const v = await preguntarCapa(`<div class="desenlace bando-${g}">
      <div class="corona">${ficha('rey', g)}</div>
      <h2 id="titulo-ventana">Victoria de ${nombre(g)}</h2>
      <p>El rey de ${nombre(1 - g)} ha caído.</p>
      ${resumen()}
      <div class="acciones"><button class="secundario" data-valor="inicio">Cambiar ajustes</button><button class="principal" data-valor="revancha" data-foco>Jugar la revancha</button></div></div>`);
    cerrarCapa();
    if (v === 'revancha') empezarReclutamiento(); else pantallaInicio();
  }

  const guardados = leer(CLAVE_AJUSTES);
  if (ajustesValidos(guardados)) ponerAjustes(guardados);
  pantallaInicio();
})();
