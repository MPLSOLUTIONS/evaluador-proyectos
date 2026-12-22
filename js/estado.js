/* ═══════════════════════════════════════
   estado.js — Estado global, formato, pestañas y ayudas
═══════════════════════════════════════ */

const Estado = {
  moneda: 'CLP',          // 'PESO' (pesos) | 'CLP' (millones de pesos) | 'UF'
  valorUF: null,          // pesos por UF, lo ingresa el usuario al convertir
  financM: 'propio',      // 'propio' | 'mixto'
  tasaMet: 'manual',      // 'manual' | 'wacc'
  ktModo: 'monto',        // 'monto' | 'meses' (de venta) | 'costos' (meses de costo)
  ktRecup: 'si',          // 'si' | 'no'
  valorFinalM: 'libro',   // 'libro' | 'residual' | 'venta'
  ventaImp: 'si',         // 'si' | 'no': impuesto por la venta de los activos
  anos: 5,
  ventaRows: [],          // [{nm, base, pcts[10], vals[10], modo[10]}]
  costoRows: [],
  plantilla: 'ejemplo',
  lastFCF: null,          // datos + resultado del último cálculo
};

/* ── Atajos del DOM ── */
const el = id => document.getElementById(id);
const numVal = id => +el(id).value || 0;

/* ── Formato numérico ── */
function sym() { return Estado.moneda === 'UF' ? 'UF ' : '$'; }
function unit() { return { PESO: '$', CLP: 'MM$', UF: 'UF' }[Estado.moneda]; }

function num(n, d = 2, min = d) {
  return n.toLocaleString('es-CL', { minimumFractionDigits: min, maximumFractionDigits: d, useGrouping: 'always' });
}
function fmt(n, min) {
  if (n == null || isNaN(n)) return '—';
  const txt = num(Math.abs(n), Estado.moneda === 'PESO' ? 0 : 2, Estado.moneda === 'PESO' ? 0 : min);
  return (n < 0 && /[1-9]/.test(txt) ? '-' : '') + sym() + txt; // sin signo si se redondea a cero
}
// Ejes de gráficos: sin decimales de relleno, y en pesos abrevia los millones ($400 M)
const fmtEje = v => Estado.moneda === 'PESO' && Math.abs(v) >= 1e6
  ? (v < 0 ? '-' : '') + '$' + num(Math.abs(v) / 1e6, 2, 0) + ' M' : fmt(v, 0);
function fmtP(n, d = 2) { return n == null || isNaN(n) ? '—' : num(n, d) + '%'; }
function fmtAnos(n) { return n == null ? 'No recupera' : num(n, 1) + ' años'; }

/* ── Texto del usuario dentro de HTML ── */
function esc(t) {
  return String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/* ── Actualizar labels de unidad en toda la página ── */
function refreshUnits() {
  document.querySelectorAll('.munit').forEach(e => e.textContent = unit());
}

/* ── Botones de opción: marca el que tiene data-v = valor ── */
function marcar(toggleId, valor) {
  document.querySelectorAll('#' + toggleId + ' button').forEach(b => {
    b.classList.toggle('active', b.dataset.v === valor);
    b.setAttribute('aria-pressed', b.dataset.v === valor);
  });
}

/* ── Pestañas: siempre se dibujan con los datos actuales ── */
function pintarTab(n) {
  if (n === 0) renderKTLineas();
  if (n === 1) { renderTabla('v'); renderTabla('c'); }
  if (n === 2) buildFCF();
  if (n === 3) buildResults();
}
function tabActiva() {
  return [...document.querySelectorAll('.tab-panel')].findIndex(p => p.classList.contains('active'));
}
function goTab(n) {
  document.querySelectorAll('.tab-panel').forEach((p, i) => p.classList.toggle('active', i === n));
  document.querySelectorAll('.tab-btn').forEach((b, i) => b.classList.toggle('active', i === n));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  pintarTab(n);
}

/* ── Ayudas "?": un solo globo fijo, así ninguna tabla lo corta ── */
function tipHtml(text) {
  return ` <button type="button" class="tip" aria-label="Ayuda" data-tip="${esc(text)}">?</button>`;
}
let tipActivo = null;
function mostrarTip(t) {
  tipActivo = t;
  const box = el('tip-box');
  box.textContent = t.dataset.tip;
  box.classList.add('on');
  t.setAttribute('aria-describedby', 'tip-box');
  const r = t.getBoundingClientRect();
  const arriba = r.top - box.offsetHeight - 8;
  box.style.top  = (arriba > 8 ? arriba : r.bottom + 8) + 'px';
  box.style.left = Math.max(8, Math.min(r.left + r.width / 2 - box.offsetWidth / 2,
                                        document.documentElement.clientWidth - box.offsetWidth - 8)) + 'px';
}
function ocultarTip() { tipActivo = null; el('tip-box').classList.remove('on'); }

function initTips() {
  ['mouseover', 'focusin'].forEach(ev => document.addEventListener(ev, e => {
    const t = e.target.closest('.tip');
    t ? mostrarTip(t) : ocultarTip();
  }));
  document.addEventListener('focusout', ocultarTip);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') ocultarTip(); });
  // Al llegar con el teclado la página se desplaza: el globo sigue al ícono
  document.addEventListener('scroll', () => tipActivo && mostrarTip(tipActivo), true);
}
