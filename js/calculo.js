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

/* ── Activos: { val, vida, resid, ano, iva, venta }. vida 0 = no se deprecia (terrenos)
   ano: año de compra (0 = al inicio); se deprecia desde el año siguiente. iva: % sobre el valor de compra ── */
function depAnual(a) { return a.vida > 0 ? (a.val - a.resid) / a.vida : 0; }
function depEnAno(a, i) { // i: 0 = Año 1
  const uso = i - (a.ano || 0);
  return uso < 0 ? 0 : depAnual(a) * Math.min(1, Math.max(0, a.vida - uso));
}
function valorLibro(a, anos) { return a.val - depAnual(a) * Math.min(anos - (a.ano || 0), a.vida); }

/* ── Totales de los activos, listos para calcularProyecto. Lo comprado al término o después no cuenta ──
   modoFinal: 'libro' | 'residual' | 'venta'. impVenta: si la venta paga (o ahorra) impuesto */
function totalesActivos(activos, anos, modoFinal, impVenta) {
  const usados  = activos.filter(a => (a.ano || 0) < anos);
  const suma    = f => usados.reduce((t, a) => t + f(a), 0);
  const porAno  = f => Array.from({ length: anos }, (_, k) => suma(a => (a.ano || 0) === k ? f(a) : 0)); // k: 0 = Año 0
  const compras = porAno(a => a.val);
  const libro   = suma(a => valorLibro(a, anos));
  return {
    dep: Array.from({ length: anos }, (_, i) => suma(a => depEnAno(a, i))),
    inv: compras[0],
    invPost: compras.slice(1),
    iva: porAno(a => a.val * (a.iva || 0) / 100),
    valorFinal: modoFinal === 'libro' ? libro : suma(a => modoFinal === 'venta' ? a.venta : a.resid),
    libroFinal: impVenta ? libro : null,
  };
}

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

/* ── Años hasta que el acumulado llega a cero y ya no vuelve a ser negativo; null si no se recupera ── */
function payback(flujos) {
  let acum = flujos[0];
  let pb = acum >= 0 ? 0 : null;
  for (let t = 1; t < flujos.length; t++) {
    acum += flujos[t];
    if (acum < 0) pb = null;
    else if (pb === null) pb = t - acum / flujos[t];
  }
  return pb;
}

/* ── Evaluación completa ──
   d: { ing[], cost[], dep[], inv, valorFinal, kt, ktMeses, ktRecup, tasa, tax, prestamo, deuda }
   ktMeses: si no es null, el capital de trabajo de cada año son esos meses de venta,
            o de ktBase[] (costos) si viene.
   ktRecup: parte del capital de trabajo que se recupera, de 0 a 1.
   Opcionales: invPost[] (compras desde el Año 1), iva[] (IVA de las compras desde el Año 0, se recupera
   al año siguiente) y libroFinal (valor contable de lo vendido, para el impuesto por la venta). */
function calcularProyecto(d) {
  const n = d.ing.length;
  const nivelKT = d.ing.map((v, i) => d.ktMeses == null ? d.kt : (d.ktBase ? d.ktBase[i] : v) * d.ktMeses / 12);
  let perdida = 0; // pérdidas tributarias por aprovechar

  const rows = d.ing.map((ing, i) => {
    const ultimo = i === n - 1;
    const cost = d.cost[i], depA = d.dep[i];
    const { i: interes, a: amort } = d.deuda.tabla[i];

    const ebitda   = ing - cost;
    const ebit     = ebitda - depA;
    const valorFinal = ultimo ? d.valorFinal : 0;
    const ganVenta = ultimo && d.libroFinal != null ? valorFinal - d.libroFinal : 0;
    const ebt      = ebit - interes + ganVenta;
    const impuesto = Math.max(0, ebt - perdida) * d.tax;
    perdida        = Math.max(0, perdida - ebt);
    const utilNeta = ebt - impuesto;
    const fcOp     = utilNeta + depA - ganVenta; // la venta entra completa más abajo
    const fcn      = fcOp - amort;

    // El capital de trabajo del año siguiente se invierte al cierre de este
    const invKT      = ultimo ? 0 : nivelKT[i + 1] - nivelKT[i];
    const recKT      = ultimo ? nivelKT[i] * d.ktRecup : 0;
    const invPost    = d.invPost?.[i] || 0;
    const iva        = (d.iva?.[i] || 0) - (d.iva?.[i + 1] || 0); // recupera el del año anterior, paga el de este
    const saldoDeuda = ultimo ? d.deuda.saldo : 0;
    const fcl        = fcn - invPost + iva - invKT + recKT + valorFinal - saldoDeuda;

    return { ing, cost, ebitda, depA, ebit, interes, ganVenta, ebt, impuesto, utilNeta, fcOp, amort, fcn,
             invPost, iva, invKT, recKT, valorFinal, saldoDeuda, fcl };
  });

  const ktIni  = nivelKT[0];
  const yr0    = d.prestamo - d.inv - (d.iva?.[0] || 0) - ktIni;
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
    invPost: d.invPost?.map(x => x * k('inversion')),
    iva:     d.iva?.map(x => x * k('inversion')),
    ktBase:  d.ktBase?.map(x => x * k('costos')),
    valorFinal: d.valorFinal * k('inversion'),
    libroFinal: d.libroFinal == null ? null : d.libroFinal * k('inversion'),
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
