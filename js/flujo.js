/* ═══════════════════════════════════════
   flujo.js — Pestaña 3: Flujo de Caja
═══════════════════════════════════════ */

let chartFCF = null;

/* ── Reunir los datos de la pantalla para calculo.js ── */
function leerDatos() {
  const anos = Estado.anos;
  const { P, r, n } = leerPrestamo();
  const prestamo = Estado.financM === 'mixto' ? P : 0;
  return {
    ing:  getColTotals(Estado.ventaRows, anos),
    cost: getColTotals(Estado.costoRows, anos),
    ...totalesDeActivos(leerActivos()),
    kt: numVal('p-kt'),
    ktMeses: Estado.ktModo === 'monto' ? null : numVal('p-kt-meses'),
    ktBase: baseKT(),
    ktRecup: Estado.ktRecup === 'si' ? numVal('p-kt-recup') / 100 : 0,
    tasa: getTasa(),
    tax: numVal('p-impuesto') / 100,
    prestamo,
    deuda: tablaDeuda(prestamo, r, n, anos),
  };
}

function calcular() {
  const d = leerDatos();
  return Estado.lastFCF = { ...d, ...calcularProyecto(d) };
}

/* ── Calcular y dibujar la pestaña ── */
function buildFCF() {
  const f = calcular();
  let acum = f.yr0;
  const acumulado = f.rows.map(r => acum += r.fcl);
  renderFCFTable(f, acumulado);
  renderFCFChart(f, acumulado);
}

/* ── Tabla de flujo de caja ── */
function renderFCFTable(f, acumulado) {
  const mixto = Estado.financM === 'mixto';
  const hay = k => f.rows.some(r => r[k]);
  const col = (k, signo = 1) => f.rows.map(r => signo * r[k]);

  const seccion = (label, tip) =>
    `<tr class="sec-row"><td colspan="${Estado.anos + 2}">${label}${tipHtml(tip)}</td></tr>`;

  // cls: '' | 'ind' (detalle) | 'sub-row' (subtotal) | 'tot-row' (total). yr0 null = no aplica
  const fila = (cls, label, yr0, arr, tip) => {
    const fuerte = cls === 'sub-row' || cls === 'tot-row';
    const celda = (v, extra = '') =>
      `<td class="${extra}${v < 0 ? 'neg-v' : fuerte && v > 0 ? 'pos-v' : ''}">${v === null ? '—' : fmt(v)}</td>`;
    return `<tr class="${cls}"><td>${label}${tip ? tipHtml(tip) : ''}</td>${celda(yr0, 'yr0-cell ')}${arr.map(v => celda(v)).join('')}</tr>`;
  };

  el('fcf-table').innerHTML = `<thead><tr><th>Concepto</th><th class="yr0">Año 0</th>
    ${etiquetasAnos().map(a => `<th>${a}</th>`).join('')}</tr></thead><tbody>` + [

    seccion('Resultado de operación', 'Estado de resultados del proyecto: desde ingresos y costos hasta la utilidad neta, año a año.'),
    fila('', '(+) Ingresos por ventas', null, col('ing')),
    fila('', '(-) Costos operacionales', null, col('cost', -1)),
    fila('sub-row', 'EBITDA', null, col('ebitda'),
      'Ingresos − Costos operacionales. Mide la rentabilidad operativa antes de depreciación, intereses e impuestos.'),
    fila('ind', '(-) Depreciaciones', null, col('depA', -1),
      'Desgaste contable anual de los activos, calculado en la pestaña Supuestos. No representa una salida real de caja.'),
    fila('sub-row', 'EBIT — Resultado operacional', null, col('ebit'),
      'EBITDA − Depreciaciones. Utilidad operativa después de descontar el desgaste de los activos.'),
    mixto && fila('ind', '(-) Gastos financieros (intereses)', null, col('interes', -1),
      'Intereses del préstamo sobre el saldo insoluto ese año (sistema francés). Se deducen de impuesto.'),
    hay('ganVenta') && fila('ind', '(+) Ganancia o pérdida por venta de activos', null, col('ganVenta'),
      'Precio de venta − valor contable. Si se vende más caro que su valor contable paga impuesto; si se vende más barato, la pérdida lo rebaja.'),
    fila('sub-row', 'EBT — Resultado antes de impuesto', null, col('ebt'),
      'EBIT − Gastos financieros + ganancia por venta de activos. Base sobre la cual se calcula el impuesto a la renta.'),
    fila('ind', '(-) Impuesto a la renta', null, col('impuesto', -1),
      '(EBT − pérdidas acumuladas de años anteriores) × tasa de impuesto. Si hay pérdida no se paga, y esa pérdida rebaja la base de los años siguientes.'),
    fila('sub-row', 'Utilidad neta', null, col('utilNeta'),
      'EBT − Impuesto a la renta. Resultado contable final del ejercicio.'),

    seccion('Flujo de caja operacional', 'Convierte la utilidad contable en caja real: se reincorpora la depreciación (no es salida de caja) y se descuenta la amortización de deuda.'),
    fila('', '(+) Utilidad neta', null, col('utilNeta')),
    fila('ind', '(+) Depreciaciones (no caja)', null, col('depA'),
      'Se suma de vuelta porque fue descontada contablemente pero no implica una salida real de caja.'),
    hay('ganVenta') && fila('ind', '(-) Ganancia o pérdida por venta (no caja)', null, col('ganVenta', -1),
      'Se quita aquí porque la venta completa se suma más abajo, en el valor de los activos al término.'),
    fila('sub-row', 'Flujo de caja operacional (FCO)', null, col('fcOp'),
      'Utilidad neta + Depreciaciones. Caja generada por la operación del negocio, antes de pagos de deuda.'),
    mixto && fila('ind', '(-) Amortización préstamo', null, col('amort', -1),
      'Parte del pago anual del préstamo que reduce el capital adeudado (no es gasto contable, pero sí sale de la caja).'),
    fila('tot-row', 'Flujo de Caja Neto (FCN)', null, col('fcn'),
      'FCO − Amortización del préstamo. Caja neta que efectivamente queda disponible cada año.'),

    seccion('Inversión, financiamiento y recuperaciones', 'Movimientos de caja del Año 0 (inversión, capital de trabajo, préstamo) y las recuperaciones del último año.'),
    fila('', '(-) Inversión en activos', -f.inv, f.rows.map(r => r.invPost ? -r.invPost : null),
      'Valor de compra de los activos (pestaña Supuestos), en el año en que se compra cada uno.'),
    fila('ind', '(-) Capital de trabajo', -f.ktIni, col('invKT', -1),
      'Caja para operar. Si depende de las ventas o los costos, cada año se invierte lo que necesita el año siguiente.'),
    mixto && fila('ind', '(+) Préstamo recibido', f.prestamo, f.rows.map(() => null),
      'Monto del préstamo que ingresa como caja en el Año 0, financiando parte de la inversión.'),
    f.valorFinal > 0 && fila('ind', '(+) Valor de los activos al término', null, col('valorFinal'),
      'Lo que valen los activos en el último año, según el criterio elegido en Supuestos (valor contable, valor residual o precio de venta).'),
    f.ktRecup && fila('ind', '(+) Recuperación capital de trabajo', null, col('recKT'),
      'El capital de trabajo invertido se recupera como ingreso en el último año (configurado en Supuestos).'),
    f.deuda.saldo > 0 && fila('ind', '(-) Saldo pendiente del préstamo', null, col('saldoDeuda', -1),
      'El préstamo dura más que el proyecto: lo que falta por pagar se descuenta en el último año.'),
    fila('tot-row', 'Flujo de Caja Libre (FCL)', f.yr0, col('fcl'),
      'Flujo de Caja Neto + movimientos de inversión y recuperaciones. Es la base para calcular VAN, TIR y Payback. Con préstamo, corresponde al flujo del inversionista.'),
    fila('', 'Flujo acumulado', f.yr0, acumulado,
      'Suma progresiva del FCL desde el Año 0. El momento en que pasa de negativo a positivo marca el punto de recuperación (payback).'),
  ].filter(Boolean).join('') + '</tbody>';
}

/* ── Gráfico: caja de cada año desde el Año 0, acumulado y punto de recuperación ── */
const COLOR_CAJA = { sale: '#b42318', entra: '#166f37', acum: '#1b1f27' };

function textoRecuperacion(f, acumulado) {
  const final = acumulado[acumulado.length - 1];
  const que = f.prestamo ? 'el capital propio que aportas' : 'la inversión';
  if (f.veredicto === 'sindatos') return 'Ingresa la inversión, las ventas y los costos para ver el gráfico.';
  if (f.pb === null) return `Con estos supuestos no se recupera ${que}: al terminar faltan ${fmt(-final)}.`;
  if (f.pb === 0) return `El acumulado nunca es negativo. Al terminar, el proyecto acumula ${fmt(final)}.`;
  return `Se recupera ${que} en ${fmtAnos(f.pb)}. Al terminar, el proyecto acumula ${fmt(final)}.`;
}

/* Marca donde el acumulado cruza el cero. Con líneas rectas coincide con el payback */
const marcaPayback = { id: 'marcaPayback', afterDatasetsDraw(chart) {
  const { pb } = Estado.lastFCF;
  if (!pb) return;
  const { ctx, scales: { x, y } } = chart;
  const t = Math.floor(pb), x0 = x.getPixelForValue(t);
  const px = pb > t ? x0 + (x.getPixelForValue(t + 1) - x0) * (pb - t) : x0;
  const py = y.getPixelForValue(0);
  ctx.save();
  ctx.beginPath(); ctx.arc(px, py, 6, 0, 2 * Math.PI);
  ctx.fillStyle = '#fff'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = COLOR_CAJA.acum; ctx.stroke();
  ctx.font = `600 12px ${Chart.defaults.font.family}`;
  ctx.fillStyle = COLOR_CAJA.acum; ctx.textBaseline = 'top';
  const txt = 'Recuperación: ' + fmtAnos(pb);
  const cabe = px + ctx.measureText(txt).width < chart.chartArea.right;
  ctx.textAlign = cabe ? 'left' : 'right';
  ctx.fillText(txt, cabe ? px - 4 : px + 4, py + 11);
  ctx.restore();
} };

function renderFCFChart(f, acumDesde1) {
  const acumulado = [f.yr0, ...acumDesde1];
  const labels = ['Año 0', ...etiquetasAnos()];
  const colores = f.flujos.map(v => v < 0 ? COLOR_CAJA.sale : COLOR_CAJA.entra);
  el('fcf-lectura').textContent = textoRecuperacion(f, acumulado);

  if (chartFCF) {
    chartFCF.data.labels = labels;
    const [barras, linea] = chartFCF.data.datasets;
    Object.assign(barras, { data: f.flujos, backgroundColor: colores });
    linea.data = acumulado;
    chartFCF.update();
    return;
  }

  const { x, y } = OPCIONES_GRAFICO.scales;
  chartFCF = new Chart(el('chart-fcf'), {
    data: { labels, datasets: [
      { type: 'bar', label: 'Caja del año', data: f.flujos, backgroundColor: colores, borderRadius: 4, maxBarThickness: 44, order: 1 },
      { type: 'line', label: 'Acumulado', data: acumulado, borderColor: COLOR_CAJA.acum, backgroundColor: COLOR_CAJA.acum,
        borderWidth: 2, pointRadius: 4, pointBorderColor: '#fff', pointBorderWidth: 2, order: 0 },
    ] },
    options: { ...OPCIONES_GRAFICO,
      interaction: { mode: 'index', intersect: false },
      // Espacio bajo el cero para la etiqueta de recuperación, y el cero más marcado
      scales: { x, y: { ...y, grace: '10%', grid: { color: c => c.tick.value === 0 ? '#6a7280' : '#dbe8f2' } } },
      plugins: {
        legend: { ...LEYENDA, onClick: null, labels: { ...LEYENDA.labels, generateLabels: () =>
          [['Sale caja', COLOR_CAJA.sale], ['Entra caja', COLOR_CAJA.entra], ['Acumulado desde el inicio', COLOR_CAJA.acum, 'line']]
            .map(([text, c, pointStyle = 'rectRounded']) => ({ text, fillStyle: c, strokeStyle: c, lineWidth: pointStyle === 'line' ? 2 : 0, pointStyle, fontColor: '#525c6b' })) } },
        tooltip: { itemSort: (a, b) => a.datasetIndex - b.datasetIndex,
          callbacks: { label: c => `${c.dataset.label}: ${fmt(c.raw)}` } },
      } },
    plugins: [marcaPayback],
  });
}
