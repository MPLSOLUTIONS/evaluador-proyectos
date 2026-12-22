/* ═══════════════════════════════════════
   ventas.js — Pestaña 2: Ventas y Costos
   Año 1 = valor base absoluto
   Año 2+ = % de aumento o valor absoluto (toggle)
═══════════════════════════════════════ */

/* v = ventas, c = costos: misma tabla, distintos datos */
const TABLAS = {
  v: { rows: 'ventaRows', nuevo: 'Nuevo ingreso', label: 'Ingresos', canvas: 'chart-ventas', color: 'rgba(26,115,184,0.85)', chart: null },
  c: { rows: 'costoRows', nuevo: 'Nuevo costo',   label: 'Costos',   canvas: 'chart-costos', color: 'rgba(106,114,128,0.7)',  chart: null },
};
const filas = prefix => Estado[TABLAS[prefix].rows];
const etiquetasAnos = () => Array.from({ length: Estado.anos }, (_, i) => 'Año ' + (i + 1));

/* fijos: { 5: 658860 } deja el año 5 como valor fijo en vez de %. kt: si el costo entra en el capital de trabajo */
function newRow(nm, base, pct, fijos = {}, kt = true) {
  const r = { nm, base, kt, pcts: [null, ...Array(9).fill(pct)], vals: Array(10).fill(base), modo: ['val', ...Array(9).fill('pct')] };
  Object.entries(fijos).forEach(([ano, v]) => { r.modo[ano - 1] = 'val'; r.vals[ano - 1] = v; });
  return r;
}

/* ── Fila editable ── */
function makeRow(prefix, ri) {
  const r = filas(prefix)[ri];
  const computed = calcValsFromPcts(r);

  let yearsTd = '';
  for (let i = 1; i < Estado.anos; i++) {
    const esPct = r.modo[i] === 'pct';
    yearsTd += `<td>
      <div class="cell-edit">
        <input type="number" class="${esPct ? 'is-pct' : ''}" aria-label="Año ${i + 1}, ${esPct ? '% de variación' : 'valor'}"
          value="${esPct ? +(r.pcts[i] ?? 0).toFixed(2) : +computed[i].toFixed(2)}"
          step="any" min="${esPct ? -100 : 0}"
          oninput="updateYearVal('${prefix}',${ri},${i},+this.value)"/>
        <button class="mode-btn ${esPct ? 'is-pct' : ''}" onclick="toggleModo('${prefix}',${ri},${i})"
          title="Cambiar entre % y valor" aria-label="Año ${i + 1}: cambiar entre % y valor">${esPct ? '%' : '#'}</button>
      </div>
      <div class="cell-calc" id="${prefix}-calc-${ri}-${i}"></div>
    </td>`;
  }

  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="row-name" value="${esc(r.nm)}" aria-label="Concepto"
      oninput="filas('${prefix}')[${ri}].nm=this.value"/></td>
    <td class="col-base"><input type="number" value="${+(r.base || 0).toFixed(2)}" min="0" step="any" aria-label="Año 1, valor base"
      oninput="updateBase('${prefix}',${ri},+this.value)"/></td>
    ${yearsTd}
    <td class="row-total" id="${prefix}-rt-${ri}"></td>
    <td><button class="btn-sm btn-danger" onclick="removeRow('${prefix}',${ri})" aria-label="Quitar línea">✕</button></td>`;
  return tr;
}

/* ── Editar celdas ── */
function updateBase(prefix, ri, value) {
  filas(prefix)[ri].base = value;
  recalcTotals(prefix);
}
function updateYearVal(prefix, ri, col, value) {
  const r = filas(prefix)[ri];
  (r.modo[col] === 'pct' ? r.pcts : r.vals)[col] = value;
  recalcTotals(prefix);
}
function toggleModo(prefix, ri, col) {
  const r = filas(prefix)[ri];
  const computed = calcValsFromPcts(r);
  if (r.modo[col] === 'pct') {
    r.modo[col] = 'val';
    r.vals[col] = computed[col];
  } else {
    r.modo[col] = 'pct';
    r.pcts[col] = computed[col - 1] ? +((computed[col] / computed[col - 1] - 1) * 100).toFixed(2) : 0;
  }
  renderTabla(prefix);
}

/* ── Agregar / eliminar ── */
function addRow(prefix) { filas(prefix).push(newRow(TABLAS[prefix].nuevo, 0, 5)); renderTabla(prefix); }
function removeRow(prefix, ri) { filas(prefix).splice(ri, 1); renderTabla(prefix); }

/* ── Dibujar tabla completa ── */
function renderTabla(prefix) {
  el(prefix + '-thead').innerHTML = `<tr><th>Concepto</th><th class="col-base">Año 1<small>Valor base</small></th>
    ${etiquetasAnos().slice(1).map(a => `<th>${a}<small>% o valor</small></th>`).join('')}<th>Total</th><th></th></tr>`;
  el(prefix + '-tbody').replaceChildren(...filas(prefix).map((_, ri) => makeRow(prefix, ri)));
  el(prefix + '-tfoot').innerHTML = `<tr class="total-row"><td>Total</td>${'<td></td>'.repeat(Estado.anos + 2)}</tr>`;
  recalcTotals(prefix);
}

/* ── Recalcular valores, totales y gráfico sin redibujar los campos ── */
function recalcTotals(prefix) {
  const suma = arr => arr.reduce((a, b) => a + b, 0);
  filas(prefix).forEach((r, ri) => {
    const computed = calcValsFromPcts(r).slice(0, Estado.anos);
    computed.forEach((v, i) => { if (i) el(`${prefix}-calc-${ri}-${i}`).textContent = '= ' + fmt(v); });
    el(`${prefix}-rt-${ri}`).textContent = fmt(suma(computed));
  });
  const tot = getColTotals(filas(prefix), Estado.anos);
  const tds = el(prefix + '-tfoot').querySelectorAll('td');
  [...tot, suma(tot)].forEach((v, i) => tds[i + 1].textContent = fmt(v));
  updateChart(prefix, tot);
}

/* ── Gráfico de barras ── */
function updateChart(prefix, data) {
  const t = TABLAS[prefix];
  if (t.chart) {
    t.chart.data.labels = etiquetasAnos();
    t.chart.data.datasets[0].data = data;
    t.chart.update();
    return;
  }
  t.chart = new Chart(el(t.canvas), { type: 'bar',
    data: { labels: etiquetasAnos(), datasets: [{ label: t.label, data, backgroundColor: t.color, borderRadius: 3, maxBarThickness: 44 }] },
    options: { ...OPCIONES_GRAFICO, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => fmt(c.raw) } } } } });
}

const LEYENDA = { position: 'top', labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8, padding: 14 } };
const OPCIONES_GRAFICO = {
  responsive: true, maintainAspectRatio: false,
  scales: { y: { ticks: { callback: fmtEje, color: '#525c6b' }, grid: { color: '#dbe8f2' }, border: { display: false } },
            x: { ticks: { color: '#525c6b' }, grid: { display: false } } },
};
