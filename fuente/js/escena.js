// Tablero en 3D. Solo dibuja: recibe el estado de la partida y avisa de la casilla pulsada.
// Los botones del tablero 2D siguen debajo, invisibles, para el teclado y los lectores de pantalla.
(function () {
  'use strict';
  const T = window.THREE;

  const BANDOS = [
    { claro: '#c93248', oscuro: '#7d1828' },
    { claro: '#357bd3', oscuro: '#194a8a' }
  ];
  const PIEL = '#e9b98f', ORO = '#e0b04a', ACERO = '#9aa7b2', MADERA = '#6b4a2b';
  const CASILLA = { clara: '#a3b893', oscura: '#6f8a66', elegida: '#f3d676', destino: '#e0bd52', atacable: '#e2523f' };
  const sinAnimacion = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- Piezas ----------
  const materiales = new Map();
  function mat(color, brillo = 0) {
    const k = color + brillo;
    if (!materiales.has(k)) {
      materiales.set(k, new T.MeshStandardMaterial({
        color, flatShading: true, roughness: color === ORO || color === ACERO ? 0.4 : 0.85, metalness: color === ORO || color === ACERO ? 0.35 : 0,
        emissive: brillo ? color : '#000000', emissiveIntensity: brillo, side: T.DoubleSide
      }));
    }
    return materiales.get(k);
  }
  function malla(geo, color, x, y, z, rx = 0, ry = 0, rz = 0, brillo = 0) {
    const m = new T.Mesh(geo, mat(color, brillo));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    return m;
  }
  const caja = (w, h, d) => new T.BoxGeometry(w, h, d);
  const cono = (r, h, n = 8) => new T.ConeGeometry(r, h, n);
  const cil = (a, b, h, n = 10) => new T.CylinderGeometry(a, b, h, n);
  const bola = r => new T.IcosahedronGeometry(r, 2);
  const cupula = r => new T.SphereGeometry(r, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const ojos = (y, z, dx = 0.055) => [-1, 1].map(s => malla(bola(0.02), '#231a14', s * dx, y, z));

  // Todas miran hacia +z y se apoyan en y = 0.
  const FIGURAS = {
    bufon: b => [
      malla(cil(0.15, 0.26, 0.42), b.claro, 0, 0.21, 0),
      malla(cil(0.19, 0.27, 0.09), ORO, 0, 0.4, 0),
      malla(bola(0.175), '#fff3d4', 0, 0.59, 0),
      malla(caja(0.31, 0.075, 0.07), '#52336c', 0, 0.61, 0.13),
      ...[-1, 1].flatMap(s => [
        malla(bola(0.022), '#fff3d4', s * 0.067, 0.62, 0.17),
        malla(cono(0.126, 0.36), '#703b88', s * 0.19, 0.82, 0, 0, 0, -s * 1.05),
        malla(bola(0.055), ORO, s * 0.35, 0.9, 0),
        malla(bola(0.071), '#fff3d4', s * 0.27, 0.33, 0.08)
      ]),
      malla(cono(0.15, 0.32), b.claro, 0, 0.87, 0),
      malla(bola(0.06), ORO, 0, 1.04, 0),
      malla(cil(0.205, 0.2, 0.05), ORO, 0, 0.71, 0),
      malla(new T.OctahedronGeometry(0.082), '#ffcf52', 0, 0.23, 0.21)
    ],
    enano: b => [
      ...[-1, 1].map(s => {
        const pie = malla(caja(0.17, 0.13, 0.26), '#482e25', s * 0.115, 0.065, 0.04);
        pie.userData.pie = s;
        return pie;
      }),
      malla(cil(0.2, 0.27, 0.25), b.claro, 0, 0.22, 0),
      malla(cil(0.25, 0.25, 0.06), MADERA, 0, 0.14, 0),
      malla(bola(0.17), PIEL, 0, 0.44, 0),
      malla(cono(0.17, 0.36, 7), '#c4622a', 0, 0.27, 0.13, Math.PI - 0.25),
      malla(bola(0.035), '#d99a72', 0, 0.45, 0.17),
      ...ojos(0.485, 0.155),
      malla(cupula(0.195), ACERO, 0, 0.5, 0),
      malla(cil(0.2, 0.2, 0.045, 12), ORO, 0, 0.5, 0),
      malla(cono(0.05, 0.24, 6), '#efe3c4', -0.23, 0.64, 0, 0, 0, 0.45),
      malla(cono(0.05, 0.24, 6), '#efe3c4', 0.23, 0.64, 0, 0, 0, -0.45),
      malla(cil(0.022, 0.022, 0.66, 6), MADERA, 0.32, 0.34, 0.08),
      malla(caja(0.2, 0.17, 0.04), ACERO, 0.36, 0.58, 0.08)
    ],
    elfo: b => [
      malla(cono(0.25, 0.66, 8), b.claro, 0, 0.33, 0),
      malla(bola(0.15), '#e6c665', 0, 0.72, -0.045),
      malla(cono(0.13, 0.36, 7), '#e6c665', 0, 0.55, -0.1),
      malla(bola(0.128), '#f3d2b3', 0, 0.7, 0.03),
      ...ojos(0.71, 0.145, 0.045),
      malla(cono(0.04, 0.2, 5), '#f3d2b3', -0.19, 0.75, 0, 0, 0, 1.05),
      malla(cono(0.04, 0.2, 5), '#f3d2b3', 0.19, 0.75, 0, 0, 0, -1.05),
      malla(new T.TorusGeometry(0.142, 0.014, 5, 18), '#4fae78', 0, 0.78, 0, Math.PI / 2),
      malla(new T.TorusGeometry(0.29, 0.02, 6, 16, Math.PI), MADERA, 0.24, 0.42, 0.12, 0, 0, -Math.PI / 2),
      malla(cil(0.006, 0.006, 0.58, 4), '#f5f1e6', 0.24, 0.42, 0.12)
    ],
    mago: b => [
      malla(cono(0.3, 0.76, 9), b.claro, 0, 0.38, 0),
      malla(bola(0.14), PIEL, 0, 0.7, 0),
      malla(cono(0.13, 0.42, 7), '#eef0f2', 0, 0.5, 0.12, Math.PI - 0.2),
      ...ojos(0.73, 0.13, 0.05),
      malla(cil(0.27, 0.27, 0.03, 14), b.oscuro, 0, 0.79, 0),
      malla(cil(0.155, 0.165, 0.05, 12), ORO, 0, 0.825, 0),
      malla(cono(0.155, 0.46, 9), b.claro, 0.03, 1.05, -0.03, -0.14, 0, -0.12),
      malla(cil(0.02, 0.026, 0.92, 6), MADERA, 0.33, 0.46, 0.08),
      malla(new T.OctahedronGeometry(0.085), '#ffd257', 0.33, 1, 0.08, 0, 0, 0, 0.7)
    ],
    golem: b => [
      malla(caja(0.19, 0.22, 0.24), '#77837d', -0.14, 0.11, 0),
      malla(caja(0.19, 0.22, 0.24), '#77837d', 0.14, 0.11, 0),
      malla(caja(0.56, 0.42, 0.36), '#98a59f', 0, 0.43, 0),
      malla(caja(0.18, 0.5, 0.22), '#808c86', -0.38, 0.38, 0.03, 0, 0, -0.1),
      malla(caja(0.18, 0.5, 0.22), '#808c86', 0.38, 0.38, 0.03, 0, 0, 0.1),
      malla(caja(0.3, 0.26, 0.28), '#aab6b0', 0, 0.77, 0.02),
      malla(caja(0.07, 0.045, 0.02), '#ffd257', -0.075, 0.79, 0.165, 0, 0, 0, 1),
      malla(caja(0.07, 0.045, 0.02), '#ffd257', 0.075, 0.79, 0.165, 0, 0, 0, 1),
      malla(new T.OctahedronGeometry(0.1), b.claro, 0, 0.45, 0.19, 0, 0, 0, 0.25),
      malla(new T.OctahedronGeometry(0.1), b.claro, 0, 0.45, -0.19, 0, 0, 0, 0.25),
      malla(new T.DodecahedronGeometry(0.12), '#5f9450', -0.24, 0.65, 0),
      malla(new T.DodecahedronGeometry(0.08), '#5f9450', 0.1, 0.91, -0.05)
    ],
    dragon: b => {
      const ala = s => {
        const g = new T.BufferGeometry();
        const p = [[0, 0, 0], [0.36, 0.5, -0.08], [0.52, 0.16, -0.12], [0.34, 0.08, -0.1], [0.24, -0.06, -0.06]];
        g.setAttribute('position', new T.Float32BufferAttribute([0, 1, 2, 0, 2, 3, 0, 3, 4].flatMap(i => [p[i][0] * s, p[i][1], p[i][2]]), 3));
        g.computeVertexNormals();
        const ala = malla(g, b.oscuro, s * 0.12, 0.48, -0.08);
        ala.userData.ala = s;
        return ala;
      };
      const cuerpo = malla(bola(0.25), b.claro, 0, 0.3, -0.03);
      cuerpo.scale.set(1, 1, 1.25);
      const panza = malla(bola(0.19), '#ecd39a', 0, 0.28, 0.12);
      return [
        cuerpo, panza, ala(1), ala(-1),
        malla(cil(0.1, 0.17, 0.42, 8), b.claro, 0, 0.6, 0.13, 0.25),
        malla(caja(0.25, 0.2, 0.24), b.claro, 0, 0.84, 0.2),
        malla(caja(0.18, 0.12, 0.2), b.oscuro, 0, 0.8, 0.38),
        malla(bola(0.032), '#ffd257', -0.128, 0.88, 0.27, 0, 0, 0, 0.8),
        malla(bola(0.032), '#ffd257', 0.128, 0.88, 0.27, 0, 0, 0, 0.8),
        malla(cono(0.045, 0.26, 6), '#ecd39a', -0.1, 1.02, 0.1, -0.5, 0, 0.2),
        malla(cono(0.045, 0.26, 6), '#ecd39a', 0.1, 1.02, 0.1, -0.5, 0, -0.2),
        malla(cono(0.12, 0.44, 7), b.claro, 0.06, 0.16, -0.38, -1.9, 0, 0),
        ...[-1, 1].map(s => malla(caja(0.12, 0.14, 0.2), b.oscuro, s * 0.17, 0.07, 0.12)),
        ...[0.62, 0.46].map((y, i) => malla(cono(0.05, 0.13, 4), '#ecd39a', 0, y, -0.02 - i * 0.2, -0.5))
      ];
    },
    rey: b => [
      malla(cono(0.33, 0.8, 10), b.claro, 0, 0.4, 0),
      malla(cil(0.325, 0.33, 0.08, 10), '#f5f1e6', 0, 0.04, 0),
      malla(cil(0.14, 0.2, 0.1, 10), '#f5f1e6', 0, 0.6, 0),
      malla(bola(0.155), PIEL, 0, 0.79, 0),
      malla(cono(0.14, 0.28, 7), '#7a4a28', 0, 0.66, 0.1, Math.PI - 0.25),
      malla(bola(0.158), '#7a4a28', 0, 0.79, -0.03),
      ...ojos(0.82, 0.145),
      malla(new T.CylinderGeometry(0.175, 0.15, 0.1, 12, 1, true), ORO, 0, 0.94, 0),
      ...[0, 1, 2, 3, 4, 5].map(i => {
        const a = i * Math.PI / 3;
        return malla(cono(0.045, 0.15, 4), ORO, Math.sin(a) * 0.165, 1.05, Math.cos(a) * 0.165);
      }),
      malla(bola(0.05), b.claro, 0, 0.99, 0, 0, 0, 0, 0.3),
      malla(cil(0.022, 0.022, 0.8, 6), ORO, 0.35, 0.42, 0.1),
      malla(bola(0.07), b.claro, 0.35, 0.86, 0.1, 0, 0, 0, 0.3)
    ]
  };
  const ALTO = { enano: 0.8, elfo: 0.95, mago: 1.3, bufon: 1.1, golem: 1, dragon: 1.2, rey: 1.18 };

  const texturasVidas = new Map();
  function materialVidas(vidas, total) {
    const k = vidas + '/' + total;
    if (!texturasVidas.has(k)) {
      const c = document.createElement('canvas');
      c.width = 192; c.height = 64;
      const x = c.getContext('2d'), ancho = total * 52 + 16;
      x.fillStyle = '#14211fe6';
      x.beginPath(); x.roundRect((192 - ancho) / 2, 2, ancho, 60, 20); x.fill();
      for (let i = 0; i < total; i++) {
        const cx = 96 + (i - (total - 1) / 2) * 52;
        x.fillStyle = i < vidas ? '#ff5468' : '#61726b';
        x.beginPath();
        x.moveTo(cx, 53);
        x.bezierCurveTo(cx - 34, 30, cx - 20, 6, cx, 21);
        x.bezierCurveTo(cx + 20, 6, cx + 34, 30, cx, 53);
        x.fill();
      }
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      texturasVidas.set(k, new T.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
    }
    return texturasVidas.get(k);
  }

  function crearPieza(p, total) {
    const g = new T.Group(), b = BANDOS[p.jugador];
    // La peana distingue el bando también por la forma: redonda o cuadrada.
    const redonda = p.jugador === 0;
    const peana = redonda ? cil(0.37, 0.41, 0.12, 28) : cil(0.47, 0.52, 0.12, 4);
    const borde = redonda ? cil(0.375, 0.375, 0.03, 28) : cil(0.48, 0.48, 0.03, 4);
    const giro = redonda ? 0 : Math.PI / 4;
    g.add(malla(peana, b.claro, 0, 0.06, 0, 0, giro), malla(borde, p.tipo === 'rey' ? ORO : b.oscuro, 0, 0.125, 0, 0, giro));
    const cuerpo = new T.Group();
    cuerpo.add(...FIGURAS[p.tipo](b));
    cuerpo.position.y = 0.14;
    cuerpo.rotation.y = redonda ? Math.PI * 0.28 : -0.22;
    cuerpo.scale.setScalar(0.9);
    g.add(cuerpo);
    const vidas = new T.Sprite(materialVidas(p.vidas, total));
    vidas.scale.set(0.6, 0.2, 1);
    vidas.position.y = ALTO[p.tipo] * cuerpo.scale.y + 0.32;
    vidas.renderOrder = 5;
    g.add(vidas);
    g.userData = { cuerpo, vidas, valor: p.vidas, total, tipo: p.tipo, frente: cuerpo.rotation.y,
      pies: cuerpo.children.filter(m => m.userData.pie), alas: cuerpo.children.filter(m => m.userData.ala) };
    return g;
  }

  // ---------- Escena ----------
  window.crearEscena = function (alPulsar, alFallar) {
    if (!T) return null;
    let render;
    try { render = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch (_) { return null; }
    render.setPixelRatio(Math.min(devicePixelRatio, 2));
    render.shadowMap.enabled = true;
    render.shadowMap.type = T.PCFSoftShadowMap;
    const lienzo = render.domElement;
    lienzo.className = 'lienzo';
    lienzo.setAttribute('aria-hidden', 'true');

    const camara = new T.PerspectiveCamera(32, 1, 0.1, 200);
    const rayo = new T.Raycaster();
    let escena = new T.Scene(), lado = 5, casillas = [], piezas = new Map(), marcas = [], foco, elegida = null;
    const VISTA = { azimut: 0, elevacion: 1.06, zoom: 1, x: 0, z: 0 }; // x, z: punto del tablero al que se mira
    const vista = { ...VISTA };
    let viaje = null; // movimiento de cámara en curso, pedido con los botones
    let activo = false, pedido = 0;
    const animaciones = new Set();

    const centro = i => i - (lado - 1) / 2;

    function decorado() {
      const r = lado / 2;
      const base = new T.Mesh(caja(lado + 0.7, 0.4, lado + 0.7), mat('#54442c'));
      base.position.y = -0.33; base.receiveShadow = true;
      const isla = new T.Mesh(cil(r * 1.9, r * 1.5, 0.7, 14), mat('#35564b'));
      isla.position.y = -0.85; isla.receiveShadow = true;
      escena.add(base, isla);
      // Torres con el estandarte de cada bando, en su lado del tablero.
      [[1, r + 0.35, 0], [-1, r + 0.35, 0], [1, -r - 0.35, 1], [-1, -r - 0.35, 1]].forEach(([s, z, j]) => {
        const torre = new T.Group();
        torre.add(malla(cil(0.27, 0.32, 1, 8), '#9a9c93', 0, 0, 0), malla(cil(0.34, 0.3, 0.16, 8), '#b4b6ab', 0, 0.56, 0));
        for (let i = 0; i < 6; i++) torre.add(malla(caja(0.11, 0.12, 0.11), '#b4b6ab', Math.sin(i * Math.PI / 3) * 0.27, 0.7, Math.cos(i * Math.PI / 3) * 0.27));
        torre.add(malla(cil(0.015, 0.015, 0.6, 5), MADERA, 0, 0.9, 0), malla(caja(0.32, 0.2, 0.015), BANDOS[j].claro, 0.17 * -s, 1.09, 0));
        torre.position.set(s * (r + 0.35), 0, z);
        torre.traverse(o => { o.receiveShadow = true; });
        escena.add(torre);
      });
      // Bosque alrededor, siempre igual para un mismo tamaño.
      let semilla = lado * 97;
      const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 26; i++) {
        const a = azar() * Math.PI * 2, d = r * (1.5 + azar() * 0.3), x = Math.cos(a) * d, z = Math.sin(a) * d;
        if (Math.max(Math.abs(x), Math.abs(z)) < r + 0.75 || z > r) continue;
        const e = 0.7 + azar() * 0.5, arbol = new T.Group();
        if (i % 5 === 0) arbol.add(malla(new T.DodecahedronGeometry(0.24), '#7f8a84', 0, 0.1, 0));
        else arbol.add(malla(cil(0.05, 0.07, 0.25, 6), MADERA, 0, 0.12, 0), malla(cono(0.3, 0.5, 7), '#2f6b4a', 0, 0.45, 0), malla(cono(0.22, 0.42, 7), '#3b8058', 0, 0.72, 0));
        arbol.position.set(x, -0.5, z);
        arbol.scale.setScalar(e);
        arbol.rotation.y = azar() * 6;
        escena.add(arbol);
      }
      escena.add(new T.HemisphereLight('#eaf6ff', '#3d4a3a', 1.7));
      const sol = new T.DirectionalLight('#fff0cf', 2.4);
      sol.position.set(-lado * 0.7, lado * 1.3, lado * 0.6);
      sol.castShadow = true;
      sol.shadow.mapSize.set(2048, 2048);
      sol.shadow.bias = -0.0006;
      sol.shadow.normalBias = 0.02;
      const s = r + 1.5;
      Object.assign(sol.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 0.1, far: lado * 4 });
      escena.add(sol);
    }

    function nueva(batalla) {
      escena.traverse(o => {
        if (o.geometry && !o.isSprite) o.geometry.dispose();
        if (o.userData.propio) o.material.dispose();
        if (o.shadow && o.shadow.map) o.shadow.dispose();
      });
      escena = new T.Scene();
      lado = batalla.lado;
      casillas = []; piezas = new Map(); marcas = []; elegida = null; Object.assign(vista, VISTA); viaje = null;
      animaciones.clear();
      decorado();
      for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
        const m = new T.Mesh(caja(0.97, 0.16, 0.97), new T.MeshStandardMaterial({ roughness: 0.95 }));
        m.position.set(centro(x), -0.08, centro(y));
        m.receiveShadow = true;
        m.userData = { x, y, propio: true };
        const punto = new T.Mesh(cil(0.13, 0.13, 0.03, 20), mat('#4a3a12'));
        punto.position.set(centro(x), 0.012, centro(y));
        punto.visible = false;
        casillas.push(m); marcas.push(punto);
        escena.add(m, punto);
      }
      foco = new T.Mesh(new T.TorusGeometry(0.66, 0.035, 4, 4), mat('#ffffff', 1));
      foco.rotation.set(Math.PI / 2, 0, Math.PI / 4);
      foco.visible = false;
      escena.add(foco);
      encuadrar();
    }

    function colocar(d) {
      const c = Math.cos(vista.elevacion) * d;
      camara.position.set(vista.x + Math.sin(vista.azimut) * c, Math.sin(vista.elevacion) * d, vista.z + Math.cos(vista.azimut) * c);
      camara.lookAt(vista.x, 0.1, vista.z);
      camara.updateMatrixWorld();
    }
    // Con zoom 1, la cámara está lo más cerca posible sin que se salga ninguna esquina.
    function encuadrar() {
      vista.zoom = Math.max(1, Math.min(4, vista.zoom));
      vista.elevacion = Math.max(0.4, Math.min(1.5, vista.elevacion));
      const libre = (lado / 2) * (1 - 1 / vista.zoom);
      vista.x = Math.max(-libre, Math.min(libre, vista.x));
      vista.z = Math.max(-libre, Math.min(libre, vista.z));

      const r = lado / 2 + 0.5, v = new T.Vector3(), { x, z } = vista;
      const puntos = [[-r, -r], [r, -r], [-r, r], [r, r]].flatMap(([a, b]) => [[a, -0.3, b], [a, 1.35, b]]);
      vista.x = vista.z = 0;
      let cerca = lado, lejos = lado * 8;
      for (let i = 0; i < 16; i++) {
        const d = (cerca + lejos) / 2;
        colocar(d);
        if (puntos.every(p => { v.set(...p).project(camara); return Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98; })) lejos = d; else cerca = d;
      }
      vista.x = x; vista.z = z;
      colocar(lejos / vista.zoom);
      pintar();
    }

    const suelo = new T.Plane(new T.Vector3(0, 1, 0), 0);
    function enSuelo(px, py) {
      const c = lienzo.getBoundingClientRect();
      rayo.setFromCamera(new T.Vector2((px - c.left) / c.width * 2 - 1, 1 - (py - c.top) / c.height * 2), camara);
      return rayo.ray.intersectPlane(suelo, new T.Vector3());
    }
    // Cambia el zoom dejando bajo el cursor (o entre los dedos) el mismo punto del tablero.
    function acercar(factor, desde, hasta = desde) {
      viaje = null;
      const antes = desde && enSuelo(...desde);
      vista.zoom *= factor;
      encuadrar();
      const despues = antes && enSuelo(...hasta);
      if (despues) { vista.x += antes.x - despues.x; vista.z += antes.z - despues.z; encuadrar(); }
    }

    // Solo se dibuja cuando algo cambia, para no gastar batería.
    function pintar() {
      if (!pedido && activo) pedido = requestAnimationFrame(cuadro);
    }
    function cuadro(ahora) {
      pedido = 0;
      for (const a of [...animaciones]) {
        const t = Math.min(1, Math.max(0, (ahora - a.inicio) / a.dura));
        a.paso(t);
        if (t === 1) { animaciones.delete(a); if (a.fin) a.fin(); }
      }
      const g = elegida !== null && piezas.get(elegida);
      const flota = g && !sinAnimacion.matches;
      if (flota) g.userData.cuerpo.position.y = 0.2 + Math.sin(ahora / 260) * 0.045;
      render.render(escena, camara);
      if (animaciones.size || flota) pintar();
    }
    function animar(dura, paso, fin) {
      if (sinAnimacion.matches || !activo) { paso(1); if (fin) fin(); return pintar(); }
      animaciones.add({ inicio: performance.now(), dura, paso, fin });
      pintar();
    }
    const suave = t => t * t * (3 - 2 * t);
    const giroCorto = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

    function desplazar(g, x, z) {
      const { cuerpo, frente, tipo, alas, pies, vidas } = g.userData;
      const x0 = g.position.x, z0 = g.position.z;
      const rumbo = giroCorto(frente, Math.atan2(x - x0, z - z0));
      const ciclos = Math.ceil(Math.hypot(x - x0, z - z0)) + 1;
      animar(620, t => {
        const avance = suave(t), arco = Math.sin(t * Math.PI);
        const paso = Math.sin(t * ciclos * Math.PI * 2);
        const vuelo = tipo === 'dragon' ? arco * (0.72 + 0.055 * paso) : 0;
        g.position.set(x0 + (x - x0) * avance, 0, z0 + (z - z0) * avance);
        cuerpo.rotation.y = frente + rumbo * suave(Math.min(1, t * 5, (1 - t) * 5));
        cuerpo.position.y = 0.14 + (alas.length ? vuelo : pies.length ? Math.abs(paso) * 0.04 : arco * 0.2);
        vidas.position.y = ALTO[tipo] * cuerpo.scale.y + 0.32 + vuelo;
        for (const pie of pies) {
          const fase = pie.userData.pie * paso;
          pie.position.z = 0.04 + fase * 0.15;
          pie.position.y = 0.065 + Math.max(0, fase) * 0.09;
          cuerpo.rotation.z = paso * 0.095;
        }
        for (const ala of alas) ala.rotation.z = ala.userData.ala * arco * (0.75 * paso - 0.28);
        if (tipo === 'bufon') cuerpo.rotation.y += avance * Math.PI * 2;
      }, () => { cuerpo.rotation.y = frente; });
    }

    // estado: { piezas, vidasDe, elegida, destinos: Set, atacables: Set, foco } con casillas como "x,y"
    function actualizar(estado) {
      casillas.forEach((m, i) => {
        const { x, y } = m.userData, k = x + ',' + y;
        const p = estado.piezas.find(q => q.x === x && q.y === y);
        const destino = estado.destinos.has(k), atacable = estado.atacables.has(k);
        m.material.color.set(atacable ? CASILLA.atacable : p && p.id === estado.elegida ? CASILLA.elegida : destino ? CASILLA.destino : (x + y) % 2 ? CASILLA.oscura : CASILLA.clara);
        marcas[i].visible = destino && !p;
        m.userData.util = destino || atacable || !!(p && estado.propias.has(p.id));
      });
      if (elegida !== null && elegida !== estado.elegida && piezas.has(elegida)) piezas.get(elegida).userData.cuerpo.position.y = 0.14;
      elegida = estado.elegida;

      const vivas = new Set(estado.piezas.map(p => p.id));
      for (const [id, g] of [...piezas]) {
        if (vivas.has(id)) continue;
        piezas.delete(id);
        const giro = g.userData.cuerpo.rotation.y;
        g.userData.vidas.visible = false;
        animar(520, t => {
          g.rotation.z = suave(t) * 1.4;
          g.position.y = -t * t * 0.5;
          g.scale.setScalar(1 - t * 0.7);
          g.userData.cuerpo.rotation.y = giro + t;
        }, () => { escena.remove(g); g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); });
      }
      for (const p of estado.piezas) {
        const x = centro(p.x), z = centro(p.y);
        let g = piezas.get(p.id);
        if (!g) {
          g = crearPieza(p, estado.vidasDe(p));
          g.position.set(x, 0, z);
          piezas.set(p.id, g);
          escena.add(g);
        } else if (g.userData.x !== p.x || g.userData.y !== p.y) {
          desplazar(g, x, z);
        }
        g.userData.x = p.x; g.userData.y = p.y;
        if (g.userData.valor !== p.vidas) {
          g.userData.valor = p.vidas;
          g.userData.vidas.material = materialVidas(p.vidas, g.userData.total);
          animar(420, t => { g.rotation.z = Math.sin(t * Math.PI * 5) * 0.2 * (1 - t); });
        }
      }
      enfocar(estado.foco);
      pintar();
    }

    function enfocar(c) {
      if (!foco) return;
      foco.visible = !!c;
      if (c) foco.position.set(centro(c.x), 0.03, centro(c.y));
      pintar();
    }

    // Los combatientes se encaran, chocan y se separan antes de resolver el daño.
    function pelea(idA, idD, gana) {
      const a = piezas.get(idA), b = piezas.get(idD);
      if (!a || !b || !activo || sinAnimacion.matches) return Promise.resolve();
      const eje = b.position.clone().sub(a.position).normalize();
      const centro = a.position.clone().lerp(b.position, 0.5);
      const fuego = gana === 'atacante' && a.userData.tipo === 'dragon';
      const chispas = new T.Group();
      for (let i = 0; i < 10; i++) {
        const chispa = malla(new T.OctahedronGeometry(0.055), i % 2 ? '#fff1aa' : fuego ? '#ff531b' : ORO, 0, 0, 0, 0, 0, i, 1);
        chispa.scale.y = 2;
        chispas.add(chispa);
      }
      escena.add(chispas);
      const duracion = 1050;
      const pulso = (t, inicio, fin) => Math.sin(Math.PI * Math.max(0, Math.min(1, (t - inicio) / (fin - inicio))));
      animar(duracion, t => {
        const choque = pulso(t, 0.24, 0.7);
        const rebote = pulso(t, 0.47, 0.92);
        for (const g of [a, b]) {
          const { cuerpo, frente, alas } = g.userData;
          const signo = g === a ? 1 : -1;
          const pierde = !gana || gana === (g === a ? 'defensor' : 'atacante');
          const angulo = Math.atan2(signo * eje.x, signo * eje.z);
          cuerpo.rotation.y = frente + giroCorto(frente, angulo) * suave(Math.min(1, t * 5, (1 - t) * 5));
          cuerpo.rotation.x = 0.23 * choque - (pierde ? 0.44 * rebote : 0);
          cuerpo.position.copy(eje).multiplyScalar(signo * (0.22 * choque - 0.1 * pulso(t, 0, 0.25) - (pierde ? 0.23 * rebote : 0)));
          cuerpo.position.y = 0.14 + choque * (alas.length ? 0.28 : 0.08);
          for (const ala of alas) ala.rotation.z = ala.userData.ala * choque * Math.sin(t * 22);
        }
        const f = Math.max(0, Math.min(1, (t - 0.41) / 0.42));
        chispas.visible = f > 0 && f < 1;
        chispas.position.copy(centro).addScaledVector(eje, fuego ? f * 0.48 : 0);
        chispas.position.y = 0.75;
        chispas.children.forEach((m, i) => {
          const r = f * (fuego ? 0.4 : 0.78);
          m.position.set(r * Math.cos(i * 2.4), r * Math.sin(i * 2.4) + f * 0.25, r * Math.cos(i * 1.7));
          m.scale.setScalar((fuego ? 2.5 : 1.4) * Math.sin(f * Math.PI));
        });
      }, () => {
        escena.remove(chispas);
        chispas.children.forEach(m => m.geometry.dispose());
      });
      return new Promise(r => setTimeout(r, duracion + 40));
    }

    // ---------- Ratón y dedo ----------
    function apuntada(e) {
      const c = lienzo.getBoundingClientRect();
      rayo.setFromCamera(new T.Vector2((e.clientX - c.left) / c.width * 2 - 1, 1 - (e.clientY - c.top) / c.height * 2), camara);
      const vistas = rayo.intersectObjects([...casillas, ...piezas.values()], true).filter(h => !h.object.isSprite).map(h => {
        let o = h.object;
        while (o.parent && o.userData.x === undefined) o = o.parent;
        return casillas[o.userData.y * lado + o.userData.x].userData;
      });
      // Si lo de delante no se puede usar, vale lo que tapa.
      return vistas.find(c => c.util) || vistas[0] || null;
    }
    // Un dedo o el ratón giran e inclinan; dos dedos o la rueda acercan.
    const dedos = new Map();
    let gesto = null;
    const pellizco = () => {
      const [a, b] = [...dedos.values()];
      return { centro: [(a.x + b.x) / 2, (a.y + b.y) / 2], ancho: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
    };
    lienzo.addEventListener('pointerdown', e => {
      if (e.button) return;
      dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { lienzo.setPointerCapture(e.pointerId); } catch (_) { /* el puntero ya se ha soltado */ }
      if (dedos.size === 1) gesto = { x: e.clientX, y: e.clientY, movido: false };
      else if (dedos.size === 2) gesto = { movido: true, ...pellizco() };
    });
    lienzo.addEventListener('pointermove', e => {
      const d = dedos.get(e.pointerId);
      if (!d) {
        if (e.pointerType === 'mouse') { const c = apuntada(e); lienzo.style.cursor = c && c.util ? 'pointer' : 'grab'; }
        return;
      }
      const dx = e.clientX - d.x, dy = e.clientY - d.y;
      if (dedos.size === 1) {
        if (!gesto.movido && Math.hypot(e.clientX - gesto.x, e.clientY - gesto.y) <= 8) return;
        gesto.movido = true;
        viaje = null;
        vista.azimut -= dx * 0.008;
        vista.elevacion += dy * 0.006;
        d.x = e.clientX; d.y = e.clientY;
        encuadrar();
      } else {
        d.x = e.clientX; d.y = e.clientY;
        if (dedos.size !== 2) return;
        const p = pellizco();
        acercar(p.ancho / gesto.ancho, gesto.centro, p.centro);
        Object.assign(gesto, p);
      }
    });
    const soltar = e => {
      if (!dedos.delete(e.pointerId)) return;
      if (dedos.size === 2) Object.assign(gesto, pellizco());
      if (dedos.size) return;
      if (e.type === 'pointerup' && !gesto.movido) {
        const c = apuntada(e);
        if (c) alPulsar(c.x, c.y);
      }
    };
    lienzo.addEventListener('pointerup', soltar);
    lienzo.addEventListener('pointercancel', soltar);
    lienzo.addEventListener('wheel', e => {
      e.preventDefault();
      const paso = e.deltaMode ? e.deltaY * 33 : e.deltaY;
      acercar(Math.exp(-Math.max(-200, Math.min(200, paso)) * 0.0015), [e.clientX, e.clientY]);
    }, { passive: false });
    lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); activo = false; alFallar(); });

    let contenedor = null;
    const medidor = new ResizeObserver(() => {
      if (!contenedor || !contenedor.clientWidth || !contenedor.clientHeight) return;
      render.setSize(contenedor.clientWidth, contenedor.clientHeight, false);
      camara.aspect = contenedor.clientWidth / contenedor.clientHeight;
      camara.updateProjectionMatrix();
      encuadrar();
    });

    return {
      montar(c) { medidor.disconnect(); contenedor = c; c.prepend(lienzo); activo = true; medidor.observe(c); pintar(); },
      desmontar() { medidor.disconnect(); lienzo.remove(); contenedor = null; activo = false; animaciones.clear(); dedos.clear(); },
      nueva, actualizar, enfocar, pelea,
      // Movimientos de cámara para los botones.
      camara(orden) {
        // Si aún se está moviendo, la orden se suma a la posición a la que iba.
        const de = { ...vista }, a = { ...(viaje ? viaje.meta : vista) };
        if (orden === 'izquierda') a.azimut -= Math.PI / 4;
        if (orden === 'derecha') a.azimut += Math.PI / 4;
        if (orden === 'mas') a.zoom = Math.min(4, a.zoom * 1.35);
        if (orden === 'menos') a.zoom = Math.max(1, a.zoom / 1.35);
        if (orden === 'centrar') {
          Object.assign(a, VISTA);
          a.azimut = Math.round(a.azimut / (2 * Math.PI)) * 2 * Math.PI; // Por el camino corto.
        }
        const este = viaje = { meta: a };
        animar(260, t => {
          if (viaje !== este) return;
          for (const k in a) vista[k] = de[k] + (a[k] - de[k]) * suave(t);
          encuadrar();
        }, () => { if (viaje === este) viaje = null; });
      },
      vista: () => ({ ...vista }),
      // Punto de la pantalla donde está una casilla (para las pruebas).
      punto(x, y) {
        const v = new T.Vector3(centro(x), 0, centro(y)).project(camara), c = lienzo.getBoundingClientRect();
        return [c.left + (v.x + 1) / 2 * c.width, c.top + (1 - v.y) / 2 * c.height];
      }
    };
  };
})();
