// Prueba opcional: requiere Playwright y Chromium. Ejecutar desde la raíz.
const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
const banco = require('../js/preguntas');
const soluciones = new Map(Object.values(banco).flatMap(t => t.preguntas.map(([q, a]) => [q, a])));

async function jugar() {
  const navegador = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    const pagina = await navegador.newPage({ reducedMotion: 'reduce' });
    pagina.setDefaultTimeout(5000);
    const errores = [], vistas = new Set();
    pagina.on('pageerror', e => errores.push(e.message));
    const pulsar = selector => pagina.locator(selector).click();
    async function cerrarEjercitos() {
      for (let j = 0; j < 2; j++) {
        await pulsar('#plantarse');
        await pulsar('[data-valor="si"]');
      }
    }
    await pagina.goto(pathToFileURL('index.html').href);
    await pulsar('#ajustes button');
    for (const width of [1280, 390]) {
      await pagina.setViewportSize({ width, height: 844 });
      await cerrarEjercitos();
      if (await pagina.locator('#mesa.en-3d').count()) {
        await pulsar('[data-camara="derecha"]');
        await pulsar('#cambiar-vista');
        console.log('Cámara y cambio a 2D');
      }
      assert.equal(await pagina.locator('.casilla').count(), 25);
      await pulsar('.casilla.propia');
      await pulsar('.destino[data-x="2"][data-y="2"]');
      // El rey que ocupa el centro gana siempre, tanto al defender como al atacar.
      for (let duelo = 0; duelo < 3; duelo++) {
        await pulsar('.casilla.propia');
        await pulsar('.atacable');
        await pulsar('#capa [data-valor="ok"]');
        // Primer duelo a tres rondas; los siguientes se deciden en dos.
        for (let i = 0; i < (duelo ? 4 : 6); i++) {
          const texto = await pagina.locator('.pregunta h2').innerText();
          assert.ok(soluciones.has(texto) && !vistas.has(texto), texto);
          vistas.add(texto);
          const opciones = await pagina.locator('.respuestas button span').allTextContents();
          const correcta = opciones.indexOf(soluciones.get(texto));
          assert.ok(correcta >= 0);
          const acierta = (!duelo && i < 2) || i % 2 !== duelo % 2;
          await pagina.keyboard.press(String(1 + (correcta + (acierta ? 0 : 1)) % 4));
          await pulsar('#siguiente button');
        }
        await pulsar('.desenlace [data-valor="ok"]');
      }
      await pulsar('[data-valor="revancha"]');
      console.log(`Victoria y revancha a ${width}px`);
    }
    // El gólem que defiende sigue junto al rey: descarte y segundo intento.
    await pulsar('[data-tipo="golem"]');
    await pulsar('[data-tipo="golem"]');
    await cerrarEjercitos();
    await pulsar('.propia[aria-label*="Gólem"]');
    await pulsar('.atacable');
    await pulsar('#capa [data-valor="ok"]');
    for (const defensa of [false, true, false, true]) {
      const pregunta = await pagina.locator('.pregunta h2').innerText();
      const opciones = pagina.locator('.respuestas button');
      const indice = (await opciones.locator('span').allTextContents()).indexOf(soluciones.get(pregunta));
      assert.ok(indice >= 0);
      assert.equal(await pagina.locator('.quitada').count(), defensa ? 1 : 0);
      for (let i = 0; i < 4; i++) {
        if (i !== indice && await opciones.nth(i).isEnabled()) {
          await opciones.nth(i).click();
          break;
        }
      }
      if (defensa) {
        assert.match(await pagina.locator('#veredicto').innerText(), /segundo intento/);
        await opciones.nth(indice).click();
      }
      await pulsar('#siguiente button');
    }
    await pulsar('.desenlace [data-valor="ok"]');
    assert.equal(await pagina.locator('.casilla[aria-label*="Gólem"][aria-label*="2 vidas"]').count(), 1);
    console.log('Muralla y Autoridad, segundo intento y daño al atacante');
    await pagina.reload();
    const historial = await pagina.evaluate(() => JSON.parse(localStorage.getItem('chessquest-preguntas-vistas')));
    assert.deepEqual(historial.arte, [...vistas]);
    assert.deepEqual(errores, []);
    console.log(`${vistas.size} preguntas distintas conservadas tras recargar`);
  } finally { await navegador.close(); }
}
jugar().catch(e => { console.error(e); process.exitCode = 1; });
