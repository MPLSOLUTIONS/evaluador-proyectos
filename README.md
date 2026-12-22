# 📊 Evaluador de Proyectos de Inversión
### MPL Solutions · Herramienta financiera profesional

[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live-brightgreen)](https://mplsolutions.github.io/evaluador-proyectos)
[![Licencia](https://img.shields.io/badge/Licencia-MIT-blue)](LICENSE)
[![Sin backend](https://img.shields.io/badge/Backend-Ninguno-lightgrey)](.)
[![Gratis](https://img.shields.io/badge/Costo-Gratuito-gold)](.)

Herramienta de evaluación financiera de proyectos de inversión, independiente del rubro: incluye plantillas de partida (manufactura, comercio, servicios, tecnología, inmobiliario, agroindustria) o puedes comenzar en blanco. Funciona 100% en el navegador, sin servidores ni bases de datos.

---

## 🚀 Demo en vivo

**[mplsolutions.github.io/evaluador-proyectos](https://mplsolutions.github.io/evaluador-proyectos)**

---

## ✨ Funcionalidades

### 📋 Pestaña 1 — Supuestos
- Plantillas por rubro, en blanco, o cuatro **casos con solución publicada** (se carga uno al abrir)
- **Horizonte de evaluación**: 1 a 10 años
- **Activos**: valor, vida útil y valor residual de cada uno. Los terrenos no se deprecian
- **Compras en años intermedios**
- **Valor de los activos al término**: valor contable (por defecto), valor residual o precio de venta, con impuesto por la ganancia o pérdida
- **Financiamiento**: capital propio o con préstamo (sistema francés, cuota fija)
- **Capital de trabajo**: monto fijo, meses de venta o meses de los costos que elijas, con recuperación total, parcial o nula al término
- **Tasa de descuento**: manual o WACC
- Montos en pesos, millones de pesos o UF, con conversión

### 📈 Pestaña 2 — Ventas y costos
- Múltiples líneas de ingresos y costos
- **Año 1**: valor base
- **Años 2 en adelante**: porcentaje sobre el año anterior (%) o valor fijo (#), por celda

### 💹 Pestaña 3 — Flujo de caja
- Estado de resultados completo: EBITDA → EBIT → EBT → Utilidad neta
- Flujo operacional, neto, libre y acumulado, desde el Año 0

### 🎯 Pestaña 4 — Resultados
- **VAN**, **TIR**, **payback simple** y **descontado**, y punto de equilibrio
- **Veredicto**: Viable / Revisar / No viable
- **Sensibilidad** de ±10% a ±50%, con gráfico de las variables que más mueven el VAN
- **Escenarios** pesimista, base y optimista
- Informe para imprimir o guardar en PDF

El VAN, la TIR y el veredicto se ven siempre arriba mientras editas. El proyecto se guarda solo en el navegador: no se envía a ningún servidor.

---

## ✅ Comprobación de fórmulas

[`validacion.html`](https://mplsolutions.github.io/evaluador-proyectos/validacion.html) usa el mismo código de cálculo y lo compara con resultados publicados:

- [Ejercicio de flujos de fondos, VAN y TIR](https://entrepreneurskin.wordpress.com/wp-content/uploads/2011/04/ejercicio-flujo-de-fondos-van-tir.pdf): terreno, depreciación, capital de trabajo, impuesto, préstamo y WACC
- [Ross, Westerfield y Jordan, capítulo 11](https://www.slideshare.net/slideshow/project-analysis-and-evaluation-chapter-11/274951433): caso base, sensibilidad y escenario optimista
- [Universidad de Chile, ejemplos de flujo de caja, ejercicio 1](https://users.dcc.uchile.cl/~anpereir/evaluacion/12EjemplosFlujoDeCaja.pdf): compra en el año 6, capital de trabajo sobre costos y venta de activos
- [Universidad de Concepción, ejercicio 20](https://www2.udec.cl/~jfuente/Ejercicios%20Evaluacion%20Proyectos_20041.pdf): recuperación parcial del capital de trabajo

Ábrela después de cambiar algo en `js/calculo.js`: arriba dice si todo coincide.

---

## 🗂️ Estructura del proyecto

```
evaluador-proyectos/
│
├── index.html              ← Estructura HTML
├── validacion.html         ← Comprobación de fórmulas contra casos publicados
│
├── css/
│   └── styles.css          ← Diseño y estilos, incluida la impresión
│
├── js/
│   ├── calculo.js          ← Modelo financiero (sin tocar la pantalla)
│   ├── estado.js           ← Estado global, formato, pestañas y ayudas
│   ├── parametros.js       ← Pestaña 1
│   ├── ventas.js           ← Pestaña 2
│   ├── flujo.js            ← Pestaña 3
│   ├── resultados.js       ← Pestaña 4
│   └── plantillas.js       ← Plantillas y guardado automático
│
├── LICENSE
└── README.md
```

---

## 🛠️ Tecnologías

| Tecnología | Uso |
|---|---|
| HTML5 / CSS3 | Estructura y diseño |
| JavaScript (vanilla) | Lógica financiera y UI |
| [Chart.js 4.4](https://www.chartjs.org/) | Gráficos interactivos |
| Google Fonts | Tipografía (Inter) |
| GitHub Pages | Hosting gratuito |

Sin frameworks, sin npm, sin build process. Abre `index.html` y funciona.

---

## 📐 Modelo financiero

El evaluador implementa el siguiente modelo:

```
EBITDA  = Ingresos − Costos operacionales
EBIT    = EBITDA − Depreciaciones
EBT     = EBIT − Intereses del préstamo
          + (último año) Valor de los activos − Valor contable
Impuesto = tasa × (EBT − pérdidas acumuladas), nunca menor que 0
Utilidad neta = EBT − Impuesto

FCO     = Utilidad neta + Depreciaciones − Ganancia por venta de activos (no es caja)
FCN     = FCO − Amortización del préstamo
FCL     = FCN − Compras de activos del año
          − Aumento del capital de trabajo
          + (último año) Valor de los activos + Recuperación del capital de trabajo
                         − Saldo pendiente del préstamo

Año 0   = Préstamo recibido − Inversión − Capital de trabajo

VAN     = Σ FCL_t / (1+r)^t   [desde Año 0]
TIR     = r tal que VAN = 0   [bisección numérica]
Payback = Período en que el FCL acumulado ≥ 0
WACC    = (D% × Kd × (1−T)) + (P% × Ke),  con P% = 100% − D%
```

Criterios que conviene conocer:

- **Todos los montos van sin IVA**: lo que se cobra al vender y se paga al comprar no es ingreso ni costo del proyecto. Si el negocio no puede recuperar el IVA de sus compras, inclúyelo en esos montos.
- **Con préstamo, el flujo es el del inversionista** y se descuenta al costo del patrimonio (Ke). El WACC se usa solo con capital propio: usarlo sobre un flujo que ya descuenta la deuda contaría su beneficio dos veces.
- **Las pérdidas se guardan** para rebajar el impuesto de años siguientes del mismo proyecto.
- **La venta de los activos al término paga impuesto** sobre la diferencia con su valor contable, o lo rebaja si se venden a pérdida. Con «Valor contable» no hay diferencia. Se puede desactivar, porque algunos ejercicios no lo consideran.
- **Un activo comprado en un año intermedio** se paga ese año y se deprecia desde el siguiente. Si la compra es en el último año o después, no se considera.

---

## 🚀 Cómo usar

### Opción 1 — Directo en el navegador
Visita **[mplsolutions.github.io/evaluador-proyectos](https://mplsolutions.github.io/evaluador-proyectos)**

### Opción 2 — Local
```bash
git clone https://github.com/mplsolutions/evaluador-proyectos.git
cd evaluador-proyectos
# Abrir index.html en cualquier navegador moderno
open index.html
```

No requiere instalación ni servidor local.

---

## 🔧 Cómo modificar

Cada archivo tiene una responsabilidad única:

| Quiero cambiar... | Editar archivo |
|---|---|
| Diseño visual, colores, fuentes | `css/styles.css` |
| Fórmulas financieras | `js/calculo.js` |
| Supuestos, activos, WACC, moneda | `js/parametros.js` |
| Plantillas y guardado | `js/plantillas.js` |
| Tablas de ventas y costos | `js/ventas.js` |
| Tabla y gráfico del flujo de caja | `js/flujo.js` |
| Indicadores, sensibilidad, escenarios, informe | `js/resultados.js` |
| Estructura HTML de pestañas | `index.html` |

---

## 📁 Otros proyectos del portal

| Herramienta | Repositorio |
|---|---|
| Optimizador de Corte 1D | [mplsolutions.github.io/optimizador-corte](https://mplsolutions.github.io/optimizador-corte/) |
| Portal principal | _próximamente_ |

---

## 📄 Licencia

[MIT](LICENSE) — libre para usar, modificar y distribuir.

---

*Desarrollado con asistencia de [Claude AI](https://claude.ai) · MPL Solutions · 2025*
