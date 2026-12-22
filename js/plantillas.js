/* ═══════════════════════════════════════
   plantillas.js — Plantillas de partida, guardado y carga del proyecto
   Todo es editable después de cargar.
   activos : [nombre, tipo, valor, residual% (opcional), vida (opcional), { venta, ano, iva } (opcional)]
   ventas / costos : [nombre, base año 1, % de crecimiento anual, valores fijos {año: monto} (opcional),
                      si entra en el capital de trabajo (opcional, solo costos)]
   estado / campos : solo lo que difiere de ESTADO_BASE y CAMPOS_BASE
═══════════════════════════════════════ */

const PLANTILLAS = {
  // Casos con solución publicada: fuentes y comparación en validacion.html
  ejemplo: {
    label: 'Caso resuelto: confección de ropa',
    desc: 'Ejercicio con solución publicada. Con préstamo: VAN 12.865 y TIR 22,93%. Con capital propio: VAN 16.359 y TIR 21,32%. Puede variar en unos pesos por redondeo.',
    nombre: 'Confección de prendas de vestir', tipo: 'Nuevo negocio', anos: 5, kt: 0, tasa: 20,
    activos: [
      ['Terreno', 'Terreno (no se deprecia)', 12500, 0],
      ['Obras físicas', 'Edificios e infraestructura', 27000, 0, 50],
      ['Instalaciones', 'Maquinaria y equipos', 9000, 0, 10],
    ],
    // Año 5 fijo: el original redondea las unidades a 21.962
    ventas: [['Venta de prendas', 450000, 10, { 5: 658860 }]],
    costos: [['Costos directos (55%)', 247500, 10, { 5: 362373 }], ['Comisiones (8%)', 36000, 10, { 5: 52708.8 }],
             ['Administración (25%)', 112500, 10, { 5: 164715 }]],
    estado: { moneda: 'PESO', financM: 'mixto', tasaMet: 'wacc', ktModo: 'meses', valorFinalM: 'residual', ventaImp: 'no' },
    campos: { 'p-kt-meses': 3, 'p-impuesto': 30, 'f-monto': 32000, 'f-tasa': 16, 'f-plazo': 5,
              'w-dpct': 19.88, 'w-dcost': 16, 'w-pcost': 20, 'w-tax': 30 },
  },
  uchile: {
    label: 'Caso resuelto: U. de Chile, planta de bebidas',
    desc: 'Ejercicio con pauta publicada: VAN 194.472.888 y TIR 52,05%. Incluye IVA, una ampliación el año 6, capital de trabajo sobre costos e impuesto por la venta de los activos.',
    nombre: 'Planta de bebidas', tipo: 'Nuevo negocio', anos: 8, kt: 0, tasa: 12,
    activos: [
      ['Terreno', 'Terreno (no se deprecia)', 5e6, 100, 0, { venta: 5e6 }],
      ['Galpón', 'Edificios e infraestructura', 35e6, 0, 20, { venta: 12.25e6, iva: 18 }],
      ['Dos líneas de producción', 'Maquinaria y equipos', 16e6, 0, 10, { venta: 5.6e6, iva: 18 }],
      // La pauta no aplica IVA a esta compra
      ['Tercera línea', 'Maquinaria y equipos', 8e6, 0, 10, { venta: 2.8e6, ano: 6 }],
    ],
    // Litros: 350.000; 280.000 (años 2 a 4); 364.000 (5 y 6); 447.720 (7 y 8). Precio: 450 y, desde el año 2, 540
    ventas: [['Venta de bebidas', 157500000, 0, { 2: 151200000, 5: 196560000, 7: 241768800 }]],
    costos: [['Costos variables, $225,9 por litro', 79065000, 0, { 2: 63252000, 5: 82227600, 7: 101139948 }],
             ['Costos fijos', 33960000, 0, {}, false],
             ['Royalty (5% y, desde el año 4, 3%)', 7875000, 0, { 2: 7560000, 4: 4536000, 5: 5896800, 7: 7253064 }, false]],
    estado: { moneda: 'PESO', ktModo: 'costos', valorFinalM: 'venta' },
    // IVA de 18% sobre el 48,8% del costo variable que son insumos
    campos: { 'p-impuesto': 15, 'p-kt-meses': 3, 'p-kt-iva': 8.784 },
  },
  udec: {
    label: 'Caso resuelto: U. de Concepción, maquinaria',
    desc: 'Ejercicio 20 de la guía de la Universidad de Concepción: VAN 7.436 con impuesto de 30%. Con impuesto 0, el VAN es 30.651.',
    nombre: 'Compra de maquinaria', tipo: 'Compra de equipamiento', anos: 3, kt: 20000, tasa: 11,
    activos: [['Maquinaria', 'Maquinaria y equipos', 178000, null, 3, { resid: 30000 }]],
    ventas: [['Ventas', 300000, 0]],
    costos: [['Costos de operación', 219000, 0]],
    estado: { moneda: 'PESO', valorFinalM: 'residual' },
    campos: { 'p-impuesto': 30, 'p-kt-recup': 60 },
  },
  ross: {
    label: 'Caso resuelto: Ross, nuevo producto',
    desc: 'Ejemplo del texto de Ross, Westerfield y Jordan: VAN 15.567 y TIR 15,1%. Escenario optimista: VAN 159.504 y TIR 40,9%.',
    nombre: 'Lanzamiento de un producto', tipo: 'Nuevo negocio', anos: 5, kt: 0, tasa: 12,
    activos: [['Equipamiento', 'Maquinaria y equipos', 200000, 0, 5]],
    ventas: [['6.000 unidades a $80', 480000, 0]],
    costos: [['Costo variable, $60 por unidad', 360000, 0], ['Costos fijos', 50000, 0]],
    estado: { moneda: 'PESO' },
    campos: { 'p-impuesto': 34, 'esc-pes-ingresos': -14.0625, 'esc-pes-costos': -3.4146, 'esc-pes-inversion': 0,
              'esc-opt-ingresos': 15.1042, 'esc-opt-costos': 2.9268, 'esc-opt-inversion': 0 },
  },
  blanco: {
    label: 'En blanco',
    desc: 'Sin datos precargados.',
    nombre: '', tipo: 'Otro', anos: 5, kt: 0, tasa: 12,
    activos: [['Activo 1', 'Otro (definir)', 0]],
    ventas: [['Ingreso 1', 0, 5]],
    costos: [['Costo 1', 0, 5]],
  },
  manufactura: {
    label: 'Manufactura / producción',
    desc: 'Nueva línea o planta de producción.',
    nombre: 'Nueva línea de producción', tipo: 'Expansión de capacidad', anos: 6, kt: 45, tasa: 12,
    activos: [
      ['Maquinaria de producción', 'Maquinaria y equipos', 350],
      ['Obras civiles y galpón', 'Edificios e infraestructura', 180],
      ['Equipos de transporte interno', 'Vehículos', 40],
    ],
    ventas: [['Venta de producto terminado', 520, 5]],
    costos: [['Materias primas', 220, 5], ['Mano de obra directa', 50, 4], ['Gastos generales de planta', 20, 3]],
  },
  comercio: {
    label: 'Comercio minorista',
    desc: 'Apertura o ampliación de un local de venta.',
    nombre: 'Nuevo local de venta', tipo: 'Nuevo negocio', anos: 5, kt: 60, tasa: 14,
    activos: [
      ['Habilitación del local', 'Edificios e infraestructura', 110],
      ['Mobiliario y exhibición', 'Mobiliario y habilitación', 45],
      ['Equipos de venta y TI', 'Tecnología y software', 15],
    ],
    ventas: [['Ventas de productos', 480, 6]],
    costos: [['Costo de mercadería', 290, 6], ['Arriendo y gastos del local', 45, 3], ['Remuneraciones', 45, 4]],
  },
  servicios: {
    label: 'Servicios profesionales',
    desc: 'Consultoría, estudio o empresa de servicios.',
    nombre: 'Nueva unidad de servicios', tipo: 'Nuevo negocio', anos: 5, kt: 15, tasa: 15,
    activos: [
      ['Equipos computacionales', 'Tecnología y software', 25],
      ['Oficina y mobiliario', 'Mobiliario y habilitación', 20],
    ],
    ventas: [['Servicios por proyecto', 70, 8], ['Contratos recurrentes', 25, 10]],
    costos: [['Remuneraciones', 55, 5], ['Gastos generales', 12, 3]],
  },
  tecnologia: {
    label: 'Tecnología / software',
    desc: 'Desarrollo de un producto digital o plataforma.',
    nombre: 'Desarrollo de plataforma digital', tipo: 'Desarrollo tecnológico', anos: 5, kt: 30, tasa: 16,
    activos: [
      ['Desarrollo de la plataforma', 'Tecnología y software', 120, 0, 5],
      ['Equipos del equipo técnico', 'Tecnología y software', 25],
    ],
    ventas: [['Suscripciones', 110, 40]],
    costos: [['Equipo de desarrollo y soporte', 90, 10], ['Infraestructura y marketing', 25, 25]],
  },
  inmobiliario: {
    label: 'Inmobiliario / arriendo',
    desc: 'Compra de un inmueble para renta.',
    nombre: 'Inmueble para renta', tipo: 'Inmueble o infraestructura', anos: 8, kt: 0, tasa: 6,
    activos: [['Inmueble', 'Edificios e infraestructura', 800, 80, 40]],
    ventas: [['Ingresos por arriendo', 85, 3]],
    costos: [['Mantención y contribuciones', 12, 3], ['Administración', 5, 3]],
  },
  agro: {
    label: 'Agroindustria',
    desc: 'Plantación, riego o maquinaria agrícola.',
    nombre: 'Nueva plantación', tipo: 'Expansión de capacidad', anos: 8, kt: 50, tasa: 10,
    activos: [
      ['Maquinaria agrícola', 'Maquinaria y equipos', 150],
      ['Sistema de riego e infraestructura', 'Edificios e infraestructura', 120],
    ],
    ventas: [['Venta de cosecha', 330, 4]],
    costos: [['Insumos y labores', 130, 4], ['Mano de obra', 70, 4], ['Gastos generales', 20, 3]],
  },
};

const ESTADO_BASE = { moneda: 'CLP', financM: 'propio', tasaMet: 'manual', ktModo: 'monto', ktRecup: 'si', valorFinalM: 'libro', ventaImp: 'si' };
const CAMPOS_BASE = {
  'p-kt-meses': 0, 'p-kt-iva': 0, 'p-kt-recup': 100, 'p-impuesto': 27, 'f-monto': 0, 'f-tasa': 6.5, 'f-plazo': 5,
  'w-dpct': 40, 'w-dcost': 6.5, 'w-pcost': 15, 'w-tax': 27,
  'esc-pes-ingresos': -10, 'esc-pes-costos': 5, 'esc-pes-inversion': 10,
  'esc-opt-ingresos': 10, 'esc-opt-costos': -5, 'esc-opt-inversion': 0,
};
const CAMPOS = ['p-nombre', 'p-tipo', 'p-anos', 'p-kt', 'p-tasa', ...Object.keys(CAMPOS_BASE)];

function proyectoDePlantilla(id) {
  const t = PLANTILLAS[id];
  return {
    campos: { ...CAMPOS_BASE, 'p-nombre': t.nombre, 'p-tipo': t.tipo, 'p-anos': t.anos, 'p-kt': t.kt, 'p-tasa': t.tasa, ...t.campos },
    estado: { ...ESTADO_BASE, ...t.estado, plantilla: id },
    activos: t.activos.map(([nm, tipo, val, residPct, vida, extra]) =>
      ({ nm, tipo, val, vida, resid: residPct == null ? undefined : +(val * residPct / 100).toFixed(2), ...extra })),
    ventas: t.ventas.map(f => newRow(...f)),
    costos: t.costos.map(f => newRow(...f)),
  };
}

/* ── Proyecto de la pantalla, en el mismo formato que recibe cargar() ── */
function capturar() {
  const estado = { valorUF: Estado.valorUF, plantilla: Estado.plantilla };
  Object.keys(ESTADO_BASE).forEach(k => estado[k] = Estado[k]);
  return {
    campos: Object.fromEntries(CAMPOS.map(id => [id, el(id).value])),
    estado,
    activos: leerActivos().map(({ id, ...a }) => a),
    ventas: Estado.ventaRows,
    costos: Estado.costoRows,
  };
}

function cargar(p) {
  // Un proyecto guardado con una versión anterior no trae los campos nuevos: se toman de su plantilla
  const base = proyectoDePlantilla(p.estado.plantilla);
  Object.entries({ ...base.campos, ...p.campos }).forEach(([id, v]) => el(id).value = v);
  Object.assign(Estado, base.estado, p.estado, { ventaRows: p.ventas, costoRows: p.costos });
  el('p-plantilla').value = Estado.plantilla;
  el('p-plantilla-desc').textContent = PLANTILLAS[Estado.plantilla].desc;

  el('activos-list').replaceChildren();
  p.activos.forEach(a => addActivo(a));
  marcar('moneda-toggle', Estado.moneda);
  setTasaM(Estado.tasaMet);
  setFinanc(Estado.financM);
  setKTModo(Estado.ktModo);
  setKTR(Estado.ktRecup);
  renderKTLineas();
  setVentaImp(Estado.ventaImp);
  setValorFinal(Estado.valorFinalM);
  onAnosChange();

  pintarTab(tabActiva());
  actualizar();
}

/* ── Guardado automático en este navegador ── */
const CLAVE = 'evaluador-proyectos-v1';

function actualizar() {
  calcular();
  renderLive();
  try { localStorage.setItem(CLAVE, JSON.stringify(capturar())); }
  catch { /* almacenamiento bloqueado o lleno: la app sigue, solo no recuerda */ }
}

function leerGuardado() {
  try { return JSON.parse(localStorage.getItem(CLAVE)); }
  catch { return null; }
}

let sinTocar = null; // la plantilla recién cargada, para no preguntar si no hubo cambios

function aplicarPlantilla(id) {
  if (JSON.stringify(capturar()) !== sinTocar
      && !confirm('La plantilla reemplaza todos los datos actuales, y no se pueden recuperar. ¿Continuar?')) {
    el('p-plantilla').value = Estado.plantilla;
    return;
  }
  cargarPlantilla(id);
}
function cargarPlantilla(id) {
  cargar(proyectoDePlantilla(id));
  sinTocar = JSON.stringify(capturar());
}

function initPlantillas() {
  el('p-plantilla').innerHTML = Object.entries(PLANTILLAS)
    .map(([id, t]) => `<option value="${id}">${t.label}</option>`).join('');
  const guardado = leerGuardado();
  try { guardado ? cargar(guardado) : cargarPlantilla('ejemplo'); }
  catch (e) { console.error('No se pudo abrir el proyecto guardado', e); cargarPlantilla('ejemplo'); }
}
