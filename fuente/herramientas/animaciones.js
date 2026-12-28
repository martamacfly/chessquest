// Prueba de teclado y animación con WebGL real. Ejecutar desde la raíz.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');

async function probar() {
  const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const pagina = await navegador.newPage({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 900 } });
    pagina.setDefaultTimeout(10000);
    const errores = [];
    pagina.on('pageerror', e => errores.push(e.message));
    await pagina.goto(pathToFileURL('index.html').href);
    // Observar las transformaciones que llegan a WebGL, sin modificar la partida.
    await pagina.evaluate(() => {
      window.muestras = { paso: false, vuelo: false, choque: false };
      const Render = THREE.WebGLRenderer;
      THREE.WebGLRenderer = class extends Render {
        constructor(opciones) {
          super(opciones);
          const pintar = this.render.bind(this);
          this.render = (escena, camara) => {
            for (const pieza of escena.children) {
              const { pies, alas, cuerpo } = pieza.userData;
              if (!cuerpo) continue;
              if (pies.length && Math.abs(pies[0].position.z - pies[1].position.z) > 0.02) muestras.paso = true;
              if (alas.length && cuerpo.position.y > 0.3 && Math.abs(alas[0].rotation.z) > 0.02) muestras.vuelo = true;
              if (cuerpo.rotation.x > 0.05) muestras.choque = true;
            }
            pintar(escena, camara);
          };
        }
      };
    });
    const click = s => pagina.locator(s).click();
    const tecla = s => pagina.locator(s).first().press('Enter');
    await click('[name="puntos"][value="15"]');
    await click('#ajustes button');
    for (const tipo of ['enano', 'dragon', 'bufon', 'mago']) {
      for (let i = 0; i < 2; i++) await click(`[data-tipo="${tipo}"]`);
    }
    await pagina.waitForSelector('#mesa.en-3d canvas');
    if (process.env.CAPTURA) await pagina.locator('#mesa').screenshot({ path: process.env.CAPTURA });
    await tecla('.propia[aria-label*="Enano"]');
    await tecla('.destino[data-y="2"]:is([data-x="0"],[data-x="4"])');
    await pagina.waitForFunction(() => muestras.paso);
    for (const tipo of ['Dragón', 'Bufón']) {
      await tecla(`.propia[aria-label*="${tipo}"]`);
      const blanco = tipo === 'Dragón' ? '.atacable[aria-label*="Dragón"]' : '.atacable[aria-label*="Enano"]';
      await tecla(blanco);
      if (await pagina.locator(blanco).count()) await tecla(blanco);
      await click('#capa [data-valor="ok"]');
      const temas = new Set();
      const rondas = tipo === 'Dragón' ? 2 : 3;
      for (let ronda = 1; ronda <= rondas; ronda++) {
        let anterior;
        for (const defensa of [false, true]) {
          const dato = await pagina.evaluate(() => {
            const texto = document.querySelector('.pregunta h2').textContent;
            const tema = Object.values(PREGUNTAS).find(t => t.preguntas.some(p => p[0] === texto));
            const pregunta = tema.preguntas.find(p => p[0] === texto);
            const opciones = [...document.querySelectorAll('.respuestas button')];
            const indice = bien => opciones.findIndex(o => !o.disabled && (o.querySelector('span').textContent === pregunta[1]) === bien);
            return { tema: tema.nombre, nivel: pregunta[5], bien: indice(true), mal: indice(false) };
          });
          if (defensa) {
            assert.equal(dato.tema, anterior.tema);
            assert.equal(dato.nivel, anterior.nivel);
          }
          anterior = dato;
          temas.add(dato.tema);
          await click(`[data-i="${tipo === 'Dragón' && defensa ? dato.mal : dato.bien}"]`);
          await click('#siguiente button');
        }
      }
      if (tipo === 'Bufón') {
        assert.match(await pagina.locator('.pregunta-cabeza').innerText(), /Desempate/);
        const correcta = await pagina.evaluate(() => {
          const texto = document.querySelector('.pregunta h2').textContent;
          const p = Object.values(PREGUNTAS).flatMap(t => t.preguntas).find(q => q[0] === texto);
          return [...document.querySelectorAll('.respuestas button span')].findIndex(s => s.textContent === p[1]);
        });
        await click(`[data-i="${correcta}"]`);
        await click('#siguiente button');
        assert.match(await pagina.locator('.desenlace h2').innerText(), /en el desempate/);
      }
      assert.equal(temas.size, tipo === 'Bufón' ? 3 : 1);
      assert.equal(await pagina.locator('.desenlace .marcador b').innerText(), tipo === 'Dragón' ? '2 – 0' : '3 – 3');
      await click('.desenlace [data-valor="ok"]');
    }
    const muestras = await pagina.evaluate(() => window.muestras);
    assert.deepEqual(muestras, { paso: true, vuelo: true, choque: true });
    assert.deepEqual(errores, []);
    console.log(muestras, 'Victoria del dragón y desempate del bufón tras tres temas');
  } finally { await navegador.close(); }
}
probar().catch(e => { console.error(e); process.exitCode = 1; });
