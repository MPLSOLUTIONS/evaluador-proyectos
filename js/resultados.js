/* ═══════════════════════════════════════
   resultados.js — Pestaña 4: Resultados
═══════════════════════════════════════ */

let chartTornado = null;

const VEREDICTOS = {
  viable:   { corto: 'Viable',      titulo: 'Proyecto viable',         pill: 'pill-pos' },
  revisar:  { corto: 'Revisar',     titulo: 'Revisar supuestos',       pill: 'pill-neu' },
  noviable: { corto: 'No viable',   titulo: 'Proyecto no recomendado', pill: 'pill-neg' },
  sindatos: { corto: 'Faltan datos', titulo: 'Faltan datos',           pill: 'pill-gris' },
};
const VARIABLES = { ingresos: 'Ingresos', costos: 'Costos operacionales', inversion: 'Inversión en activos', tasa: 'Tasa de descuento' };

const pillHtml = v => `<span class="pill ${VEREDICTOS[v].pill}">${VEREDICTOS[v].corto}</span>`;
const conSigno = (n, d = 1) => (n > 0 ? '+' : '') + fmtP(n, d);

/* ── Resumen siempre visible junto a las pestañas ── */
function renderLive() {
  const f = Estado.lastFCF;
  el('live').innerHTML = f.veredicto === 'sindatos' ? pillHtml('sindatos')
    : `<span>VAN <b>${fmt(f.van)}</b></span><span>TIR <b>${fmtP(f.tir * 100, 1)}</b></span>${pillHtml(f.veredicto)}`;
}

function buildResults() {
  buildFCF(); // deja lista también la tabla que se imprime en el informe
  const f = Estado.lastFCF;
  const { van, tir, tasa, pb, pbd, veredicto } = f;

  // ── Veredicto ──
  const v = VEREDICTOS[veredicto];
  const tirTxt = isNaN(tir) ? 'La TIR no se puede calcular con estos flujos.' : `La TIR es ${fmtP(tir * 100)}.`;
  el('viability-bar').className = 'viability is-' + veredicto;
  el('v-titulo').textContent = v.titulo;
  el('v-badge').textContent = v.corto;
  el('v-badge').className = 'v-badge pill ' + v.pill;
  el('v-desc').textContent = {
    viable:   `Con una tasa exigida de ${fmtP(tasa * 100)}, el VAN es ${fmt(van)}. ${tirTxt} El proyecto crea valor bajo los supuestos ingresados.`,
    revisar:  `El VAN es ${fmt(van)}: negativo, pero menor al 15% de la inversión. ${tirTxt} Un cambio pequeño en los supuestos puede darlo vuelta.`,
    noviable: `Con una tasa exigida de ${fmtP(tasa * 100)}, el VAN es ${fmt(van)}. ${tirTxt} No se recomienda invertir bajo los supuestos actuales.`,
    sindatos: 'Ingresa la inversión, las ventas y los costos para ver el resultado.',
  }[veredicto];

  // ── KPIs ──
  const r1 = f.rows[0];
  const fclTotal = f.rows.reduce((t, r) => t + r.fcl, 0);
  const margen = f.ing[0] ? r1.ebitda / f.ing[0] * 100 : NaN;
  const eq = variacionEquilibrio(f);
  const origenTasa = Estado.tasaMet === 'manual' ? 'Ingresada a mano'
    : Estado.financM === 'mixto' ? 'Costo del patrimonio' : 'WACC calculado';

  const kpi = (l, v, s, malo, t) => `
    <div class="metric ${malo ? 'neg' : ''}">
      <div class="metric-label">${l}${tipHtml(t)}</div>
      <div class="metric-value">${v}</div>
      <div class="metric-sub">${s}</div>
    </div>`;

  el('kpi-grid-main').innerHTML =
    kpi('VAN', fmt(van), 'Valor Actual Neto', van < 0,
      'Suma de los Flujos de Caja Libre descontados a la tasa exigida, incluida la inversión del Año 0. Positivo = el proyecto crea valor.') +
    kpi('TIR', fmtP(tir * 100), 'Tasa Interna de Retorno', tir < tasa,
      'Tasa de descuento que hace el VAN igual a cero. Si supera la tasa exigida, el proyecto rinde más que el costo de capital.') +
    kpi('Payback simple', fmtAnos(pb), 'Período de recuperación', pb == null,
      'Años necesarios para recuperar la inversión con los flujos de caja libres, sin considerar el valor del dinero en el tiempo.') +
    kpi('Payback descontado', fmtAnos(pbd), 'Con valor tiempo del dinero', pbd == null,
      'Igual al payback simple, pero descontando los flujos a la tasa exigida. Siempre es mayor o igual al payback simple.');

  el('kpi-grid-sec').innerHTML =
    kpi('Punto de equilibrio', conSigno(eq), isNaN(eq) ? 'No existe con estos datos' : eq < 0 ? 'Las ventas pueden bajar hasta ahí' : 'Las ventas deben subir eso', eq > 0,
      'Cuánto pueden variar las ventas de todos los años, con los mismos costos, antes de que el VAN llegue a cero.') +
    kpi('EBITDA año 1', fmt(r1.ebitda), 'Primer año del proyecto', r1.ebitda < 0,
      'Utilidad antes de intereses, impuestos, depreciación y amortización del primer año. Mide la rentabilidad operativa pura.') +
    kpi('Margen EBITDA año 1', fmtP(margen), 'Sobre ingresos año 1', margen < 0,
      'EBITDA del año 1 como porcentaje de los ingresos del año 1. Indica la eficiencia operativa del proyecto.') +
    kpi('FCL total', fmt(fclTotal), 'Sin descontar', fclTotal < 0,
      'Suma simple de todos los Flujos de Caja Libre proyectados (años 1 al horizonte), sin descontar ni incluir el Año 0.') +
    kpi('Tasa exigida', fmtP(tasa * 100), origenTasa, false,
      'Tasa de descuento definida en Supuestos, usada para actualizar los flujos y calcular el VAN.');

  renderInforme(f);
  renderSens();
  renderEscenarios();
}

/* ── Encabezado que solo aparece al imprimir ── */
function renderInforme(f) {
  const datos = [
    ['Tipo', el('p-tipo').value],
    ['Horizonte', Estado.anos + ' años'],
    ['Montos en', { PESO: 'pesos', CLP: 'millones de pesos', UF: 'UF' }[Estado.moneda]],
    ['Inversión en activos', fmt([f.inv, ...f.invPost].reduce((a, b) => a + b, 0))],
    ['Capital de trabajo inicial', fmt(f.ktIni)],
    ['Financiamiento', f.prestamo ? `Préstamo de ${fmt(f.prestamo)} al ${fmtP(numVal('f-tasa'))}, ${numVal('f-plazo')} años` : 'Capital propio'],
    ['Impuesto a la renta', fmtP(f.tax * 100)],
    ['Fecha', new Date().toLocaleDateString('es-CL')],
  ];
  el('informe').innerHTML = `<h2>${esc(el('p-nombre').value || 'Proyecto sin nombre')}</h2>
    <p>${datos.map(([k, v]) => `<b>${k}:</b> ${esc(v)}`).join(' · ')}</p>`;
}

/* ── Sensibilidad: una variable a la vez ── */
function renderSens() {
  const f = Estado.lastFCF;
  const variable = el('sens-var').value;
  const rango = numVal('sens-rango');
  const res = [-rango, -rango / 2, 0, rango / 2, rango]
    .map(pct => ({ pct, ...calcularProyecto(variar(f, { [variable]: pct })) }));

  el('sens-body').innerHTML = res.map(({ pct, van, tir, pb, veredicto }) => {
    const delta = f.van ? (van - f.van) / Math.abs(f.van) * 100 : 0;
    const signo = van >= 0 ? 'pos-v' : 'neg-v';
    return `<tr class="${pct === 0 ? 'base-row' : ''}">
      <td>${pct === 0 ? 'Base (sin variación)' : conSigno(pct, 0)}</td>
      <td class="${signo}">${fmt(van)}</td>
      <td class="${delta > 0 ? 'pos-v' : delta < 0 ? 'neg-v' : ''}">${pct === 0 ? '—' : conSigno(delta)}</td>
      <td>${fmtP(tir * 100)}</td>
      <td>${fmtAnos(pb)}</td>
      <td>${pillHtml(veredicto)}</td>
    </tr>`;
  }).join('');

  el('sens-note').textContent = variable === 'tasa'
    ? 'La TIR y el Payback dependen solo de los flujos de caja, no de la tasa de descuento: por eso no varían entre escenarios.'
    : '';

  renderTornado(f, rango);
}

/* ── Tornado: qué variable mueve más el VAN. El color dice si conviene, no si la variable sube ── */
const COLOR_VAN = { mejora: '#166f37', empeora: '#b42318' };
const FRASES = { ingresos: ['los ingresos', 'bajan', 'suben'], costos: ['los costos operacionales', 'bajan', 'suben'],
                 inversion: ['la inversión en activos', 'baja', 'sube'], tasa: ['la tasa de descuento', 'baja', 'sube'] };

function textoTornado(f, b, rango) {
  if (f.veredicto === 'sindatos' || b.baja === b.sube) return '';
  const [nm, baja, sube] = FRASES[b.k];
  const peor = Math.min(b.baja, b.sube);
  return `Lo que más mueve el VAN: ${nm}. Si ${b.baja < b.sube ? baja : sube} ${rango}%, el VAN ${peor < f.van ? 'cae' : 'llega'} a ${fmt(peor)}`
    + (f.van > 0 && peor <= 0 ? ' y el proyecto deja de crear valor.' : '.');
}

/* Línea del VAN actual y, en la punta de cada barra, cuánto se movió la variable */
const marcasTornado = { id: 'marcasTornado', afterDatasetsDraw(chart) {
  if (Estado.lastFCF.veredicto === 'sindatos') return;
  const { ctx, chartArea: a, scales: { x } } = chart;
  const van = Estado.lastFCF.van, px = x.getPixelForValue(van);
  ctx.save();
  ctx.strokeStyle = ctx.fillStyle = '#1b1f27';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
  ctx.font = `600 12px ${Chart.defaults.font.family}`;
  ctx.textBaseline = 'bottom';
  const txt = 'VAN actual: ' + fmt(van), medio = ctx.measureText(txt).width / 2;
  ctx.textAlign = 'center';
  ctx.fillText(txt, Math.max(medio, Math.min(px, chart.width - medio)), a.top - 4);
  ctx.font = `12px ${Chart.defaults.font.family}`;
  ctx.textBaseline = 'middle';
  chart.data.datasets.forEach((ds, i) => chart.getDatasetMeta(i).data.forEach((barra, j) => {
    if (ds.data[j][0] === ds.data[j][1]) return;
    const der = ds.data[j][1] > van;
    const punta = x.getPixelForValue(ds.data[j][1]), ancho = ctx.measureText(ds.cambio).width + 5;
    // Si no cabe afuera (celular), va dentro de la barra
    const afuera = der ? punta + ancho <= chart.width : punta - ancho >= a.left;
    if (!afuera && Math.abs(punta - px) < ancho + 5) return;
    ctx.fillStyle = afuera ? '#1b1f27' : '#fff';
    ctx.textAlign = der === afuera ? 'left' : 'right';
    ctx.fillText(ds.cambio, punta + (der === afuera ? 5 : -5), barra.y);
  }));
  ctx.restore();
} };

function renderTornado(f, rango) {
  const van = (k, pct) => calcularProyecto(variar(f, { [k]: pct })).van;
  const barras = Object.keys(VARIABLES)
    .map(k => ({ k, baja: van(k, -rango), sube: van(k, rango) }))
    .sort((a, b) => Math.abs(b.sube - b.baja) - Math.abs(a.sube - a.baja));
  el('tornado-lectura').textContent = textoTornado(f, barras[0], rango);

  const labels = barras.map(b => VARIABLES[b.k]);
  const datasets = [['baja', '-'], ['sube', '+']].map(([lado, signo]) => ({
    data: barras.map(b => [f.van, b[lado]]),
    backgroundColor: barras.map(b => b[lado] >= f.van ? COLOR_VAN.mejora : COLOR_VAN.empeora),
    cambio: `${signo}${rango}%`, grouped: false, maxBarThickness: 26 }));

  if (chartTornado) {
    chartTornado.data.labels = labels;
    chartTornado.data.datasets.forEach((ds, i) => Object.assign(ds, datasets[i]));
    chartTornado.update();
    return;
  }
  const { y, x } = OPCIONES_GRAFICO.scales;
  chartTornado = new Chart(el('chart-tornado'), { type: 'bar',
    data: { labels, datasets },
    // grace: lugar para el porcentaje en las puntas. El cero más marcado: a su izquierda el VAN es negativo
    options: { ...OPCIONES_GRAFICO, indexAxis: 'y',
      scales: { x: { ...y, grace: '12%', grid: { color: c => c.tick.value === 0 ? '#6a7280' : '#dbe8f2' } }, y: x },
      plugins: {
        legend: { ...LEYENDA, onClick: null, labels: { ...LEYENDA.labels, generateLabels: () =>
          [['El VAN mejora', COLOR_VAN.mejora], ['El VAN empeora', COLOR_VAN.empeora]]
            .map(([text, c]) => ({ text, fillStyle: c, lineWidth: 0, pointStyle: 'rectRounded', fontColor: '#525c6b' })) } },
        tooltip: { callbacks: { label: c => `${c.label} ${c.dataset.cambio}: VAN ${fmt(c.raw[1])}` } } } },
    plugins: [marcasTornado, { id: 'aireLeyenda', beforeInit(chart) { // separa la leyenda de la etiqueta del VAN
      const fit = chart.legend.fit;
      chart.legend.fit = function () { fit.call(this); this.height += 20; };
    } }],
  });
}

/* ── Escenarios: varias variables a la vez ── */
function renderEscenarios() {
  const f = Estado.lastFCF;
  const leer = e => ({ ingresos: numVal(`esc-${e}-ingresos`), costos: numVal(`esc-${e}-costos`), inversion: numVal(`esc-${e}-inversion`) });
  const res = [leer('pes'), {}, leer('opt')].map(v => calcularProyecto(variar(f, v)));
  const fila = (nm, celda) => `<tr><td>${nm}</td>${res.map(r => `<td>${celda(r)}</td>`).join('')}</tr>`;
  el('esc-res').innerHTML =
    fila('VAN', r => `<b class="${r.van >= 0 ? 'pos-v' : 'neg-v'}">${fmt(r.van)}</b>`) +
    fila('TIR', r => fmtP(r.tir * 100)) +
    fila('Payback', r => fmtAnos(r.pb)) +
    fila('Viabilidad', r => pillHtml(r.veredicto));
}
