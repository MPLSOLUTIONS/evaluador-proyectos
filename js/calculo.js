/* ═══════════════════════════════════════
   calculo.js — Modelo financiero, sin tocar la pantalla
   Todo lo que se valida en validacion.html vive aquí.
═══════════════════════════════════════ */

/* ── Valores por año de una línea: base + (% sobre el año anterior | valor fijo) ── */
function calcValsFromPcts(r) {
  const computed = Array(10).fill(0);
  computed[0] = r.base || 0;
  for (let i = 1; i < 10; i++) {
    computed[i] = r.modo[i] === 'pct'
      ? computed[i - 1] * (1 + (r.pcts[i] || 0) / 100)
      : r.vals[i] || 0;
  }
  return computed;
}

/* ── Totales por año de un grupo de líneas ── */
function getColTotals(rows, anos) {
  const t = Array(anos).fill(0);
  rows.forEach(r => {
    const v = calcValsFromPcts(r);
    for (let i = 0; i < anos; i++) t[i] += v[i];
  });
  return t;
}

/* ── Activos: { val, vida, resid }. vida 0 = no se deprecia (terrenos) ── */
function depAnual(a) { return a.vida > 0 ? (a.val - a.resid) / a.vida : 0; }
function depEnAno(a, i) { return depAnual(a) * Math.min(1, Math.max(0, a.vida - i)); } // i: 0 = Año 1
function valorLibro(a, anos) { return a.val - depAnual(a) * Math.min(anos, a.vida); }

/* ── Préstamo en cuotas anuales iguales (sistema francés) ── */
function cuotaFrancesa(P, r, n) {
  return r === 0 ? P / n : P * r / (1 - Math.pow(1 + r, -n));
}

function tablaDeuda(P, r, n, anos) {
  const cuota = cuotaFrancesa(P, r, n);
  const tabla = [];
  let saldo = P;
  for (let k = 0; k < anos; k++) {
    const i = saldo * r;
    const a = k < n ? Math.min(cuota - i, saldo) : 0;
    tabla.push({ i, a });
    saldo -= a;
    if (saldo < P * 1e-9) saldo = 0; // resto de redondeo
  }
  return { tabla, saldo }; // saldo: lo que falta pagar al término del horizonte
}

/* ── TIR por bisección (flujos desde año 0). NaN si no existe ──
   shortcut: si el flujo cambia de signo más de una vez hay varias TIR y devuelve una, avisar si pasa a usarse para decidir (hoy decide el VAN) */
function calcTIR(flujos) {
  const f = r => flujos.reduce((a, v, i) => a + v / Math.pow(1 + r, i), 0);
  let lo = -0.9999, hi = 20;
  const signo = Math.sign(f(lo));
  if (signo * f(hi) >= 0) return NaN;
  while (hi - lo > 1e-9) {
    const m = (lo + hi) / 2;
    Math.sign(f(m)) === signo ? lo = m : hi = m;
  }
  return (lo + hi) / 2;
}

/* ── Años hasta que el acumulado llega a cero; null si no se recupera ── */
function payback(flujos) {
  let acum = flujos[0];
  if (acum >= 0) return 0;
  for (let t = 1; t < flujos.length; t++) {
    acum += flujos[t];
    if (acum >= 0) return t - acum / flujos[t];
  }
  return null;
}

/* ── Evaluación completa ──
   d: { ing[], cost[], dep[], inv, valorFinal, kt, ktMeses, ktRecup, tasa, tax, prestamo, deuda }
   ktMeses: si no es null, el capital de trabajo de cada año son esos meses de venta. */
function calcularProyecto(d) {
  const n = d.ing.length;
  const nivelKT = d.ing.map(v => d.ktMeses == null ? d.kt : v * d.ktMeses / 12);
  let perdida = 0; // pérdidas tributarias por aprovechar

  const rows = d.ing.map((ing, i) => {
    const ultimo = i === n - 1;
    const cost = d.cost[i], depA = d.dep[i];
    const { i: interes, a: amort } = d.deuda.tabla[i];

    const ebitda   = ing - cost;
    const ebit     = ebitda - depA;
    const ebt      = ebit - interes;
    const impuesto = Math.max(0, ebt - perdida) * d.tax;
    perdida        = Math.max(0, perdida - ebt);
    const utilNeta = ebt - impuesto;
    const fcOp     = utilNeta + depA;
    const fcn      = fcOp - amort;

    // El capital de trabajo del año siguiente se invierte al cierre de este
    const invKT      = ultimo ? 0 : nivelKT[i + 1] - nivelKT[i];
    const recKT      = ultimo && d.ktRecup ? nivelKT[i] : 0;
    const valorFinal = ultimo ? d.valorFinal : 0;
    const saldoDeuda = ultimo ? d.deuda.saldo : 0;
    const fcl        = fcn - invKT + recKT + valorFinal - saldoDeuda;

    return { ing, cost, ebitda, depA, ebit, interes, ebt, impuesto, utilNeta, fcOp, amort, fcn,
             invKT, recKT, valorFinal, saldoDeuda, fcl };
  });

  const ktIni  = nivelKT[0];
  const yr0    = d.prestamo - d.inv - ktIni;
  const flujos = [yr0, ...rows.map(r => r.fcl)];
  const desc   = flujos.map((f, t) => f / Math.pow(1 + d.tasa, t));
  const van    = desc.reduce((a, b) => a + b, 0);

  const veredicto = flujos.every(f => f === 0) ? 'sindatos'
    : van > 0 ? 'viable'
    : van > -(d.inv + ktIni) * 0.15 ? 'revisar' : 'noviable';

  return { rows, ktIni, yr0, flujos, van, veredicto,
           tir: calcTIR(flujos), pb: payback(flujos), pbd: payback(desc) };
}

/* ── Mismos datos con variaciones en %: { ingresos, costos, inversion, tasa } ── */
function variar(d, v) {
  const k = x => 1 + (v[x] || 0) / 100;
  return { ...d,
    ing:  d.ing.map(x => x * k('ingresos')),
    cost: d.cost.map(x => x * k('costos')),
    inv:  d.inv * k('inversion'),
    dep:  d.dep.map(x => x * k('inversion')),
    valorFinal: d.valorFinal * k('inversion'),
    tasa: d.tasa * k('tasa') };
}

/* ── Variación de ventas (%) que deja el VAN en cero, con los costos fijos. NaN si no existe ── */
function variacionEquilibrio(d) {
  const van = pct => calcularProyecto(variar(d, { ingresos: pct })).van;
  let lo = -100, hi = 1000;
  if (van(lo) >= 0 || van(hi) <= 0) return NaN;
  for (let k = 0; k < 50; k++) {
    const m = (lo + hi) / 2;
    van(m) < 0 ? lo = m : hi = m;
  }
  return hi;
}
