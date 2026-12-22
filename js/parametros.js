/* ═══════════════════════════════════════
   parametros.js — Pestaña 1: Supuestos
═══════════════════════════════════════ */

/* ── Moneda: al cambiarla se convierten todos los montos ── */
const PESOS_POR_UNIDAD = { PESO: () => 1, CLP: () => 1e6, UF: () => Estado.valorUF };

/* Acepta 39643.59, 39.643,59 y 39.643. Devuelve NaN si no parece un valor de UF. */
function leerUF(txt) {
  let t = String(txt).replace(/[$\s]/g, '');
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}\.\d{3}$/.test(t)) t = t.replace('.', '');
  return +t >= 10000 && +t <= 200000 ? +t : NaN;
}

function setMoneda(m) {
  if (m === Estado.moneda) return;
  if (m === 'UF') {
    const txt = prompt('¿Cuántos pesos vale 1 UF hoy? Se usa para convertir los montos.',
                       Estado.valorUF ? num(Estado.valorUF) : '');
    if (txt === null) return;
    const uf = leerUF(txt);
    if (isNaN(uf)) { alert('No reconozco ese valor de UF. Escríbelo como 39.643,59.'); return; }
    Estado.valorUF = uf;
  }

  const factor  = PESOS_POR_UNIDAD[Estado.moneda]() / PESOS_POR_UNIDAD[m]();
  // Menos cifras al volver de UF que al ir: así 500 → UF → 500 y no 499,99998
  const cifras  = m === 'UF' ? 8 : Estado.moneda === 'UF' ? 7 : 12;
  const conv    = v => +(v * factor).toPrecision(cifras);
  document.querySelectorAll('.activo-val, .activo-resid, #f-monto, #p-kt')
    .forEach(i => i.value = conv(+i.value || 0));
  [...Estado.ventaRows, ...Estado.costoRows].forEach(r => {
    r.base = conv(r.base || 0);
    r.vals = r.vals.map(conv);
  });

  Estado.moneda = m;
  marcar('moneda-toggle', m);
  calcFinanc();
  recalcActivos();
  pintarTab(tabActiva());
}

/* ── Slider de años ── */
function onAnosChange() {
  Estado.anos = numVal('p-anos');
  el('p-anos-label').textContent = Estado.anos + ' año' + (Estado.anos > 1 ? 's' : '');
  recalcActivos();
}

/* ── Financiamiento ── */
function setFinanc(m) {
  Estado.financM = m;
  marcar('financ-toggle', m);
  el('financ-mixto-box').classList.toggle('hidden', m === 'propio');
  el('financ-propio-msg').classList.toggle('hidden', m === 'mixto');
  calcFinanc();
  calcWACC();
}

function leerPrestamo() {
  return { P: Math.max(0, numVal('f-monto')), r: Math.max(0, numVal('f-tasa')) / 100, n: Math.max(1, numVal('f-plazo')) };
}
function calcFinanc() {
  const { P, r, n } = leerPrestamo();
  el('f-cuota-label').textContent = fmt(cuotaFrancesa(P, r, n));
}

/* ── Tasa / WACC ── */
function setTasaM(m) {
  Estado.tasaMet = m;
  marcar('tasa-toggle', m);
  el('tasa-manual-box').classList.toggle('hidden', m === 'wacc');
  el('tasa-wacc-box').classList.toggle('hidden', m === 'manual');
}

function calcWACC() {
  const d  = Math.min(100, Math.max(0, numVal('w-dpct'))) / 100;
  const ke = numVal('w-pcost');
  const w  = (d * numVal('w-dcost') * (1 - numVal('w-tax') / 100) + (1 - d) * ke) / 100;
  el('w-ppct').value = +((1 - d) * 100).toFixed(2);
  el('wacc-val').textContent = fmtP(w * 100);
  el('wacc-nota').textContent = Estado.financM === 'mixto'
    ? `Con préstamo, el flujo ya descuenta la deuda. Por eso se usa el costo del patrimonio (${fmtP(ke)}) y no el WACC: usar ambos contaría dos veces el beneficio de la deuda.`
    : '';
  return w;
}

/* Flujo con deuda → costo del patrimonio; flujo sin deuda → WACC */
function getTasa() {
  if (Estado.tasaMet === 'manual') return numVal('p-tasa') / 100;
  return Estado.financM === 'mixto' ? numVal('w-pcost') / 100 : calcWACC();
}

/* ── Capital de trabajo ── */
function setKTModo(m) {
  Estado.ktModo = m;
  marcar('kt-modo-toggle', m);
  el('kt-monto-box').classList.toggle('hidden', m === 'meses');
  el('kt-meses-box').classList.toggle('hidden', m === 'monto');
}
function setKTR(v) {
  Estado.ktRecup = v;
  marcar('kt-toggle', v);
}

/* ══════════════════════════════════════════
   ACTIVOS
     val   : valor de compra (= inversión)
     vida  : vida útil en años (0 = no se deprecia)
     resid : valor residual al final de la vida útil
══════════════════════════════════════════ */

let activoCnt = 0;

const TIPO_ACTIVO_DEFAULT = 'Otro (definir)';
const TIPOS_ACTIVO = {
  'Maquinaria y equipos':        { vida: 10, residPct: 10 },
  'Vehículos':                   { vida: 5,  residPct: 15 },
  'Edificios e infraestructura': { vida: 25, residPct: 20 },
  'Terreno (no se deprecia)':    { vida: 0,  residPct: 100 },
  'Tecnología y software':       { vida: 4,  residPct: 0  },
  'Mobiliario y habilitación':   { vida: 8,  residPct: 5  },
  [TIPO_ACTIVO_DEFAULT]:         { vida: 10, residPct: 0  },
};

function addActivo({ nm = 'Nuevo activo', tipo = TIPO_ACTIVO_DEFAULT, val = 0, vida, resid } = {}) {
  const id = ++activoCnt;
  const t = TIPOS_ACTIVO[tipo] || TIPOS_ACTIVO[TIPO_ACTIVO_DEFAULT];

  const div = document.createElement('div');
  div.className = 'activo-item';
  div.id = 'activo-' + id;

  const opts = Object.keys(TIPOS_ACTIVO).map(k =>
    `<option ${k === tipo ? 'selected' : ''}>${k}</option>`
  ).join('');

  div.innerHTML = `
    <div class="activo-head">
      <input type="text" id="activo-nm-${id}" value="${esc(nm)}" aria-label="Nombre del activo"/>
      <button class="btn-sm btn-danger" onclick="removeActivo(${id})" title="Quitar activo" aria-label="Quitar activo">✕</button>
    </div>

    <div class="field">
      <label for="activo-tipo-${id}">Categoría</label>${tipHtml('Al elegir una categoría se sugieren automáticamente vida útil y valor residual. Puedes modificarlos después.')}
      <select id="activo-tipo-${id}" onchange="onTipoChange(${id})">${opts}</select>
    </div>

    <div class="field">
      <label for="activo-val-${id}">Valor de compra <span class="munit"></span></label>${tipHtml('Costo total de adquisición del activo. Se suma a la inversión inicial del proyecto (Año 0).')}
      <input type="number" id="activo-val-${id}" class="activo-val" value="${val}" min="0" step="any"
        oninput="onValChange(${id})"/>
    </div>

    <div class="field">
      <label for="activo-vida-${id}">Vida útil (años)</label>${tipHtml('Años durante los cuales se deprecia el activo. Escribe 0 si no se deprecia, como un terreno.')}
      <input type="number" id="activo-vida-${id}" value="${vida ?? t.vida}" min="0" max="50"
        oninput="recalcActivos()"/>
    </div>

    <div class="field">
      <label for="activo-resid-${id}">Valor residual <span class="munit"></span></label>${tipHtml('Valor estimado del activo al terminar su vida útil. Depreciación anual = (Valor de compra − Valor residual) ÷ Vida útil.')}
      <input type="number" id="activo-resid-${id}" class="activo-resid" value="${resid ?? +(val * t.residPct / 100).toFixed(2)}"
        min="0" step="any" oninput="recalcActivos()"/>
      <p class="hint" id="activo-resid-pct-${id}"></p>
    </div>

    <div class="field">
      <label for="activo-dep-${id}">Dep. anual</label>
      <output class="readout" id="activo-dep-${id}">—</output>
      <p class="hint" id="activo-dep-anos-${id}"></p>
    </div>`;

  el('activos-list').appendChild(div);
  recalcActivos();
}

/* ── Residual sugerido según la categoría ── */
function onValChange(id) {
  const t = TIPOS_ACTIVO[el('activo-tipo-' + id).value];
  el('activo-resid-' + id).value = +(numVal('activo-val-' + id) * t.residPct / 100).toFixed(2);
  recalcActivos();
}
function onTipoChange(id) {
  el('activo-vida-' + id).value = TIPOS_ACTIVO[el('activo-tipo-' + id).value].vida;
  onValChange(id);
}

function removeActivo(id) {
  el('activo-' + id).remove();
  recalcActivos();
}

/* ── Leer los activos de la pantalla ── */
function leerActivos() {
  return [...document.querySelectorAll('.activo-item')].map(item => {
    const id  = item.id.replace('activo-', '');
    const val = Math.max(0, numVal('activo-val-' + id));
    return { id, val,
      nm:    el('activo-nm-' + id).value,
      tipo:  el('activo-tipo-' + id).value,
      vida:  Math.max(0, numVal('activo-vida-' + id)),
      resid: Math.min(val, Math.max(0, numVal('activo-resid-' + id))) };
  });
}

/* ── Cuánto valen los activos al terminar el proyecto ── */
function setValorFinal(m) {
  Estado.valorFinalM = m;
  marcar('final-toggle', m);
  recalcActivos();
}
function valorFinalActivos(activos) {
  return activos.reduce((t, a) => t + (Estado.valorFinalM === 'libro' ? valorLibro(a, Estado.anos) : a.resid), 0);
}

/* ── Recalcular resumen de activos ── */
function recalcActivos() {
  const activos = leerActivos();
  activos.forEach(a => {
    el('activo-dep-' + a.id).textContent = fmt(depAnual(a));
    el('activo-dep-anos-' + a.id).textContent = a.vida ? `Durante ${num(a.vida, 0)} año${a.vida === 1 ? '' : 's'}` : 'No se deprecia';
    el('activo-resid-pct-' + a.id).textContent = a.val ? fmtP(a.resid / a.val * 100, 0) + ' del valor de compra' : '';
  });

  el('activos-inv-total').textContent   = fmt(activos.reduce((t, a) => t + a.val, 0));
  el('activos-final-total').textContent = fmt(valorFinalActivos(activos));
  el('activos-final-label').textContent = `Valor de los activos al año ${Estado.anos}`;
  el('activos-dep-total').textContent   = fmt(activos.reduce((t, a) => t + depEnAno(a, 0), 0));
  refreshUnits();
}
