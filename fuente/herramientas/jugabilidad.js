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
    // Al recargar, el tablero vuelve a 3D; las pruebas pulsan las casillas en 2D.
    async function continuar() {
      await pulsar('#continuar');
      if (await pagina.locator('#mesa.en-3d').count()) await pulsar('#cambiar-vista');
    }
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
        // Primer duelo con desempate; los siguientes se deciden en dos rondas.
        for (let i = 0; i < (duelo ? 4 : 7); i++) {
          const texto = await pagina.locator('.pregunta h2').innerText();
          assert.ok(soluciones.has(texto) && !vistas.has(texto), texto);
          vistas.add(texto);
          const opciones = await pagina.locator('.respuestas button span').allTextContents();
          const correcta = opciones.indexOf(soluciones.get(texto));
          assert.ok(correcta >= 0);
          const acierta = duelo ? i % 2 !== duelo % 2 : i < 6;
          await pagina.keyboard.press(String(1 + (correcta + (acierta ? 0 : 1)) % 4));
          await pulsar('#siguiente button');
        }
        await pulsar('.desenlace [data-valor="ok"]');
      }
      const resumen = await pagina.locator('.resumen').innerText();
      assert.match(resumen, /Arte/);
      assert.match(resumen, /Total\s+\d de [78]\s+\d de [78]/);
      if (process.env.CAPTURA) await pagina.locator('.ventana').screenshot({ path: `${process.env.CAPTURA}-final-${width}.png` });
      assert.equal(await pagina.evaluate(() => localStorage.getItem('chessquest-partida')), null);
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
    // Recargar en la ventana del resultado no deshace el duelo.
    await pagina.reload();
    if (process.env.CAPTURA) await pagina.screenshot({ path: `${process.env.CAPTURA}-inicio.png` });
    await continuar();
    assert.equal(await pagina.locator('.casilla[aria-label*="Gólem"][aria-label*="2 vidas"]').count(), 1);
    console.log('Muralla y Autoridad, segundo intento y daño al atacante');
    // Un empate se decide con la pregunta de desempate; fallarla cuesta una vida al atacante.
    async function responder(acierta) {
      const texto = await pagina.locator('.pregunta h2').innerText();
      const opciones = await pagina.locator('.respuestas button').evaluateAll(l => l.map(b => ({ texto: b.innerText.replace(/^\d\s*/, ''), libre: !b.disabled })));
      const i = opciones.findIndex(o => o.libre && (o.texto === soluciones.get(texto)) === acierta);
      assert.ok(i >= 0, texto);
      await pagina.locator('.respuestas button').nth(i).click();
      await pulsar('#siguiente button');
    }
    async function atacarAlgo() {
      for (let intento = 0; intento < 30; intento++) {
        const propias = pagina.locator('.casilla.propia');
        for (let i = 0; i < await propias.count(); i++) {
          await propias.nth(i).click();
          const blanco = pagina.locator('.atacable').first();
          if (await blanco.count()) {
            await blanco.click();
            if (!await pagina.locator('#capa [data-valor="ok"]').count()) await pagina.locator('.atacable').click();
            await pulsar('#capa [data-valor="ok"]');
            return;
          }
        }
        // Nadie a tiro: la última pieza elegida se acerca al centro.
        const destinos = await pagina.locator('.destino').evaluateAll(l => l.map(c => Math.abs(c.dataset.x - 2) + Math.abs(c.dataset.y - 2)));
        await pagina.locator('.destino').nth(destinos.indexOf(Math.min(...destinos))).click();
      }
      assert.fail('no se llegó a atacar');
    }
    const guardada = () => pagina.evaluate(() => JSON.parse(localStorage.getItem('chessquest-partida')));
    await atacarAlgo();
    const antes = await guardada();
    await responder(true);
    await pagina.reload();
    assert.deepEqual(await guardada(), antes);
    await continuar();
    await atacarAlgo();
    for (let i = 0; i < 6; i++) await responder(true);
    assert.match(await pagina.locator('.pregunta-cabeza').innerText(), /Desempate/);
    if (process.env.CAPTURA) await pagina.screenshot({ path: `${process.env.CAPTURA}-desempate.png` });
    await responder(false);
    assert.match(await pagina.locator('.desenlace h2').innerText(), /en el desempate/);
    const vidas = p => p.batalla.piezas.reduce((n, q) => n + q.vidas, 0);
    assert.equal(vidas(await guardada()), vidas(antes) - 1);
    console.log('Partida recuperada tras recargar y desempate fallado');
    // Una partida guardada dañada no se ofrece.
    await pagina.evaluate(() => localStorage.setItem('chessquest-partida', '{"version":1,"batalla":{}}'));
    await pagina.reload();
    assert.equal(await pagina.locator('#continuar').count(), 0);
    const historial = await pagina.evaluate(() => JSON.parse(localStorage.getItem('chessquest-preguntas-vistas')));
    for (const texto of vistas) assert.ok(historial.arte.includes(texto), texto);
    assert.deepEqual(errores, []);
    console.log(`${vistas.size} preguntas distintas conservadas tras recargar`);
  } finally { await navegador.close(); }
}
jugar().catch(e => { console.error(e); process.exitCode = 1; });
