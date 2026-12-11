/**
 * ============================================================================
 * BACKEND SEGURO — SIMULADOR DE INTERVALOS DE CONFIANZA (GOOGLE APPS SCRIPT)
 * ============================================================================
 * Qué hace este servidor gratuito:
 * 1. Genera 10 ejercicios de Intervalos de Confianza 100% aleatorios EN EL SERVIDOR.
 * 2. Nunca envía las respuestas correctas ni las explicaciones al navegador (anti-F12).
 * 3. Al terminar el examen, califica en el servidor, guarda el registro en Google Sheets
 *    ("Resultados - Simulador de Intervalos de Confianza"), compila un informe oficial en
 *    PDF con LaTeX real (pdflatex) y lo envía adjunto a mvillena@ecotec.edu.ec.
 */

const CONFIG = {
  DOCENTE_EMAIL: 'mvillena@ecotec.edu.ec',
  EXAM_QUESTION_COUNT: 10,
  EXAM_DURATION_MINUTES: 30,
  PASSING_SCORE_PERCENT: 60,
  SPREADSHEET_NAME: 'Resultados - Simulador de Intervalos de Confianza',
  SPREADSHEET_ID: ''
};

// ---------------- Motor Paramétrico de Intervalos de Confianza ----------------
const __engineScope = {};
(function (root) {


  function secureRandom() {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return arr[0] / (0xFFFFFFFF + 1);
    }
    return Math.random();
  }

  function randInt(min, max) {
    return min + Math.floor(secureRandom() * (max - min + 1));
  }

  function randChoice(arr) {
    return arr[Math.floor(secureRandom() * arr.length)];
  }

  function secureShuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(secureRandom() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function round(val, dec) {
    const p = Math.pow(10, dec);
    return Math.round((val + Number.EPSILON) * p) / p;
  }

  function fmt(val, dec) {
    return round(val, dec).toFixed(dec);
  }

  // Valores críticos Z (dos colas) estándar de tablas universitarias
  const Z_TABLE = {
    90: 1.645,
    95: 1.96,
    98: 2.326,
    99: 2.576,
    99.7: 2.968
  };

  // Valores críticos t de Student (dos colas) exactos por grados de libertad gl = n - 1
  const T_TABLE = {
    7:  { 90: 1.895, 95: 2.365, 99: 3.499 },
    8:  { 90: 1.860, 95: 2.306, 99: 3.355 },
    9:  { 90: 1.833, 95: 2.262, 99: 3.250 },
    10: { 90: 1.812, 95: 2.228, 99: 3.169 },
    11: { 90: 1.796, 95: 2.201, 99: 3.106 },
    12: { 90: 1.782, 95: 2.179, 99: 3.055 },
    14: { 90: 1.761, 95: 2.145, 99: 2.977 },
    15: { 90: 1.753, 95: 2.131, 99: 2.947 },
    17: { 90: 1.740, 95: 2.110, 99: 2.898 },
    19: { 90: 1.729, 95: 2.093, 99: 2.861 },
    23: { 90: 1.714, 95: 2.069, 99: 2.807 },
    24: { 90: 1.711, 95: 2.064, 99: 2.797 },
    27: { 90: 1.703, 95: 2.052, 99: 2.771 },
    28: { 90: 1.701, 95: 2.048, 99: 2.763 }
  };

  function fmtInterval(lo, hi, dec, unit) {
    const suffix = unit ? ` ${unit}` : '';
    return `$[${fmt(lo, dec)};\\; ${fmt(hi, dec)}]${suffix}$`;
  }

  function ensureDistinctOptions(correctStr, candidates) {
    const out = [correctStr];
    for (let i = 0; i < candidates.length && out.length < 4; i++) {
      if (candidates[i] && out.indexOf(candidates[i]) === -1) {
        out.push(candidates[i]);
      }
    }
    return out;
  }

  // ============ 16 PLANTILLAS PARAMÉTRICAS DE INTERVALOS DE CONFIANZA ============
  const TEMPLATES = [
    // 1. Media con población finita y varianza (como Problema 1a/1b de imagen 1)
    {
      id: 'media_finita_varianza',
      cat: 'Media (Población Finita)',
      tag: 'tag-finita',
      generate() {
        const N = randChoice([300, 350, 400, 450, 500, 600]);
        const n = randChoice([80, 100, 120, 140, 150, 180].filter((v) => v / N >= 0.2 && v / N <= 0.45));
        const xbar = randInt(110, 240);
        const s = randChoice([8, 9, 10, 12, 14, 15]);
        const s2 = s * s;
        const conf = randChoice([90, 95, 99]);
        const z = Z_TABLE[conf];
        const altConf = conf === 95 ? 90 : 95;
        const zAlt = Z_TABLE[altConf];

        const fpc = Math.sqrt((N - n) / (N - 1));
        const se = (s / Math.sqrt(n)) * fpc;
        const E = z * se;
        const lo = xbar - E;
        const hi = xbar + E;

        // Distractor 1: olvidó el factor de corrección FPC
        const E_noFpc = z * (s / Math.sqrt(n));
        // Distractor 2: usó varianza s^2 en lugar de desviación estándar s
        const E_var = z * (s2 / Math.sqrt(n)) * fpc;
        // Distractor 3: usó otro valor crítico Z
        const E_altZ = zAlt * se;

        const opts = ensureDistinctOptions(
          fmtInterval(lo, hi, 2, ''),
          [
            fmtInterval(xbar - E_noFpc, xbar + E_noFpc, 2, ''),
            fmtInterval(xbar - E_var, xbar + E_var, 2, ''),
            fmtInterval(xbar - E_altZ, xbar + E_altZ, 2, ''),
            fmtInterval(xbar - E * 1.4, xbar + E * 1.4, 2, '')
          ]
        );

        const fracPct = fmt((n / N) * 100, 1);

        return {
          q: `Una muestra aleatoria de tamaño $n = ${n}$, extraída de una población normal de tamaño $N = ${N}$, presenta una media muestral de $\\bar{x} = ${xbar}$ y una <strong>varianza</strong> de $s^2 = ${s2}$. Calcula el intervalo de confianza del $${conf}\\%$ para la media poblacional $\\mu$.`,
          opts,
          exp: `Identificamos $s = \\sqrt{${s2}} = ${s}$, $z_{\\alpha/2} = ${z}$ y $\\dfrac{n}{N} = \\dfrac{${n}}{${N}} = ${fracPct}\\% > 5\\%$, por lo que aplicamos el factor de corrección para población finita (FPC):<br>` +
               `$E = ${z} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} \\cdot \\sqrt{\\dfrac{${N}-${n}}{${N}-1}} = ${z} \\cdot ${fmt(s / Math.sqrt(n), 4)} \\cdot ${fmt(fpc, 4)} = ${fmt(E, 2)}$<br>` +
               `$IC_{${conf}\\%} = ${xbar} \\pm ${fmt(E, 2)} = \\boxed{[${fmt(lo, 2)};\\; ${fmt(hi, 2)}]}$.`
        };
      }
    },

    // 2. Media con población finita y desviación estándar en contexto aplicado
    {
      id: 'media_finita_contexto',
      cat: 'Media (Población Finita)',
      tag: 'tag-finita',
      generate() {
        const ctx = randChoice([
          { item: 'empleados de una empresa', metric: 'el salario mensual promedio', unit: '\\$', xMin: 680, xMax: 1250, sVals: [60, 75, 85, 95] },
          { item: 'pedidos semanales de una bodega', metric: 'el peso promedio por pedido', unit: '\\text{ kg}', xMin: 42, xMax: 95, sVals: [6, 8, 9, 11] },
          { item: 'estudiantes de una facultad', metric: 'el gasto mensual promedio en transporte', unit: '\\$', xMin: 45, xMax: 85, sVals: [7, 9, 10, 12] }
        ]);
        const N = randChoice([250, 320, 400, 500]);
        const n = randChoice([64, 80, 100, 120].filter((v) => v / N >= 0.18 && v / N <= 0.45));
        const xbar = randInt(ctx.xMin, ctx.xMax);
        const s = randChoice(ctx.sVals);
        const conf = randChoice([90, 95, 99]);
        const z = Z_TABLE[conf];
        const zAlt = Z_TABLE[conf === 95 ? 99 : 95];

        const fpc = Math.sqrt((N - n) / (N - 1));
        const E = z * (s / Math.sqrt(n)) * fpc;
        const E_noFpc = z * (s / Math.sqrt(n));
        const E_altZ = zAlt * (s / Math.sqrt(n)) * fpc;
        const E_divN = z * (s / n) * fpc;

        const opts = ensureDistinctOptions(
          fmtInterval(xbar - E, xbar + E, 2, ''),
          [
            fmtInterval(xbar - E_noFpc, xbar + E_noFpc, 2, ''),
            fmtInterval(xbar - E_altZ, xbar + E_altZ, 2, ''),
            fmtInterval(xbar - E_divN, xbar + E_divN, 2, ''),
            fmtInterval(xbar - E * 1.5, xbar + E * 1.5, 2, '')
          ]
        );

        return {
          q: `De una población de $N = ${N}$ ${ctx.item}, se selecciona una muestra aleatoria de $n = ${n}$, obteniendo una media de $\\bar{x} = ${xbar}$ y una desviación estándar de $s = ${s}$. Determina el intervalo de confianza del $${conf}\\%$ para ${ctx.metric}.`,
          opts,
          exp: `Como $\\dfrac{n}{N} = \\dfrac{${n}}{${N}} = ${fmt((n / N) * 100, 1)}\\% > 5\\%$ y $n \\ge 30$, usamos $z_{\\alpha/2} = ${z}$ con FPC:<br>` +
               `$E = ${z} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} \\cdot \\sqrt{\\dfrac{${N}-${n}}{${N}-1}} = ${fmt(E, 2)}$<br>` +
               `$IC_{${conf}\\%} = ${xbar} \\pm ${fmt(E, 2)} = \\boxed{[${fmt(xbar - E, 2)};\\; ${fmt(xbar + E, 2)}]}$.`
        };
      }
    },

    // 3. Proporción con población finita (como Problema 2 de imagen 1: familias con 3+ hijos)
    {
      id: 'prop_finita',
      cat: 'Proporción',
      tag: 'tag-proporcion',
      generate() {
        const ctx = randChoice([
          { pop: 'familias en una comunidad', evento: 'tienen tres o más hijos' },
          { pop: 'hogares de un cantón', evento: 'cuentan con acceso a fibra óptica' },
          { pop: 'clientes registrados en una tienda', evento: 'realizan compras en línea' },
          { pop: 'estudiantes de una carrera', evento: 'trabajan a medio tiempo' }
        ]);
        const N = randChoice([400, 500, 600, 800]);
        const n = randChoice([100, 120, 150, 160, 200].filter((v) => v / N >= 0.2 && v / N <= 0.4));
        const x = randInt(Math.round(n * 0.14), Math.round(n * 0.38));
        const pHat = x / n;
        const qHat = 1 - pHat;
        const conf = randChoice([90, 95, 99]);
        const z = Z_TABLE[conf];
        const zAlt = Z_TABLE[conf === 90 ? 95 : 90];

        const fpc = Math.sqrt((N - n) / (N - 1));
        const se = Math.sqrt((pHat * qHat) / n) * fpc;
        const E = z * se;
        const E_noFpc = z * Math.sqrt((pHat * qHat) / n);
        const E_altZ = zAlt * se;
        const E_noSqrt = z * ((pHat * qHat) / n) * fpc;

        const lo = Math.max(0, pHat - E);
        const hi = Math.min(1, pHat + E);

        const opts = ensureDistinctOptions(
          fmtInterval(lo, hi, 4, ''),
          [
            fmtInterval(Math.max(0, pHat - E_noFpc), Math.min(1, pHat + E_noFpc), 4, ''),
            fmtInterval(Math.max(0, pHat - E_altZ), Math.min(1, pHat + E_altZ), 4, ''),
            fmtInterval(Math.max(0, pHat - E_noSqrt), Math.min(1, pHat + E_noSqrt), 4, ''),
            fmtInterval(Math.max(0, pHat - E * 1.45), Math.min(1, pHat + E * 1.45), 4, '')
          ]
        );

        return {
          q: `En una población de $N = ${N}$ ${ctx.pop}, se encuesta a una muestra aleatoria de $n = ${n}$ y se encuentra que $${x}$ de ellos ${ctx.evento}. Halla el intervalo de confianza del $${conf}\\%$ para la proporción real $p$.`,
          opts,
          exp: `Calculamos $\\hat{p} = \\dfrac{${x}}{${n}} = ${fmt(pHat, 4)}$ y $\\hat{q} = 1 - \\hat{p} = ${fmt(qHat, 4)}$. Como $\\dfrac{n}{N} = ${fmt((n / N) * 100, 1)}\\% > 5\\%$, incluimos el FPC:<br>` +
               `$E = ${z}\\sqrt{\\dfrac{${fmt(pHat, 4)}(${fmt(qHat, 4)})}{${n}}} \\cdot \\sqrt{\\dfrac{${N}-${n}}{${N}-1}} = ${fmt(E, 4)}$<br>` +
               `$IC_{${conf}\\%} = ${fmt(pHat, 4)} \\pm ${fmt(E, 4)} = \\boxed{[${fmt(lo, 4)};\\; ${fmt(hi, 4)}]}$.`
        };
      }
    },

    // 4. Proporción con población infinita / desconocida
    {
      id: 'prop_infinita',
      cat: 'Proporción',
      tag: 'tag-proporcion',
      generate() {
        const ctx = randChoice([
          { desc: 'votantes de una ciudad', evento: 'apoyan una nueva ordenanza municipal' },
          { desc: 'usuarios de una aplicación bancaria', evento: 'prefieren pagos con código QR' },
          { desc: 'consumidores de café', evento: 'compran grano molido artesanal' }
        ]);
        const n = randChoice([120, 160, 200, 250, 300, 400]);
        const x = randInt(Math.round(n * 0.25), Math.round(n * 0.72));
        const pHat = x / n;
        const qHat = 1 - pHat;
        const conf = randChoice([90, 95, 99]);
        const z = Z_TABLE[conf];
        const zAlt = Z_TABLE[conf === 95 ? 90 : 95];

        const E = z * Math.sqrt((pHat * qHat) / n);
        const E_alt = zAlt * Math.sqrt((pHat * qHat) / n);
        const E_half = E * 0.5;
        const E_wrongQ = z * Math.sqrt((pHat * pHat) / n);

        const opts = ensureDistinctOptions(
          fmtInterval(pHat - E, pHat + E, 4, ''),
          [
            fmtInterval(pHat - E_alt, pHat + E_alt, 4, ''),
            fmtInterval(pHat - E_half, pHat + E_half, 4, ''),
            fmtInterval(Math.max(0, pHat - E_wrongQ), Math.min(1, pHat + E_wrongQ), 4, ''),
            fmtInterval(pHat - E * 1.4, pHat + E * 1.4, 4, '')
          ]
        );

        return {
          q: `En una encuesta realizada a $n = ${n}$ ${ctx.desc}, se halló que $${x}$ ${ctx.evento}. Construye el intervalo de confianza del $${conf}\\%$ para la proporción poblacional $p$.`,
          opts,
          exp: `Proporción muestral: $\\hat{p} = \\dfrac{${x}}{${n}} = ${fmt(pHat, 4)}$, $\\hat{q} = ${fmt(qHat, 4)}$ y $z_{\\alpha/2} = ${z}$:<br>` +
               `$E = ${z}\\sqrt{\\dfrac{${fmt(pHat, 4)}(${fmt(qHat, 4)})}{${n}}} = ${fmt(E, 4)}$<br>` +
               `$IC_{${conf}\\%} = ${fmt(pHat, 4)} \\pm ${fmt(E, 4)} = \\boxed{[${fmt(pHat - E, 4)};\\; ${fmt(pHat + E, 4)}]}$.`
        };
      }
    },

    // 5. Auditoría: IC del TOTAL poblacional de defectuosos en N unidades (como Problema 6 de imagen 2)
    {
      id: 'prop_total_auditoria',
      cat: 'Proporción',
      tag: 'tag-proporcion',
      generate() {
        const ctx = randChoice([
          { noun: 'facturas de venta', defect: 'contienen errores', unit: 'facturas' },
          { noun: 'cajas de medicamentos', defect: 'tienen sello defectuoso', unit: 'cajas' },
          { noun: 'registros contables', defect: 'presentan inconsistencias', unit: 'registros' }
        ]);
        const N = randChoice([400, 500, 600, 800]);
        const n = randChoice([30, 35, 40, 50, 60].filter((v) => v / N >= 0.06));
        const x = randInt(Math.max(4, Math.round(n * 0.14)), Math.round(n * 0.32));
        const pHat = x / n;
        const qHat = 1 - pHat;
        const conf = randChoice([90, 95]);
        const z = Z_TABLE[conf];
        const zAlt = Z_TABLE[conf === 95 ? 90 : 95];

        const fpc = Math.sqrt((N - n) / (N - 1));
        const E = z * Math.sqrt((pHat * qHat) / n) * fpc;
        const loP = Math.max(0, pHat - E);
        const hiP = Math.min(1, pHat + E);
        const loTot = loP * N;
        const hiTot = hiP * N;

        // Distractor 1: sin FPC
        const E_noFpc = z * Math.sqrt((pHat * qHat) / n);
        // Distractor 2: otro nivel Z
        const E_altZ = zAlt * Math.sqrt((pHat * qHat) / n) * fpc;
        // Distractor 3: multiplicado por n en vez de N
        const loWrongN = loP * n;
        const hiWrongN = hiP * n;

        const opts = ensureDistinctOptions(
          `$[${fmt(loTot, 1)};\\; ${fmt(hiTot, 1)}]$ ${ctx.unit} (proporción $[${fmt(loP, 4)};\\; ${fmt(hiP, 4)}]$)`,
          [
            `$[${fmt(Math.max(0, pHat - E_noFpc) * N, 1)};\\; ${fmt(Math.min(1, pHat + E_noFpc) * N, 1)}]$ ${ctx.unit} (sin FPC)`,
            `$[${fmt(Math.max(0, pHat - E_altZ) * N, 1)};\\; ${fmt(Math.min(1, pHat + E_altZ) * N, 1)}]$ ${ctx.unit}`,
            `$[${fmt(loWrongN, 1)};\\; ${fmt(hiWrongN, 1)}]$ ${ctx.unit}`,
            `$[${fmt(loTot * 0.8, 1)};\\; ${fmt(hiTot * 1.2, 1)}]$ ${ctx.unit}`
          ]
        );

        return {
          q: `En una auditoría sobre $N = ${N}$ ${ctx.noun}, se escoge una muestra aleatoria de $n = ${n}$, de las cuales $${x}$ ${ctx.defect}. Construye la estimación por intervalo de confianza del $${conf}\\%$ para el <strong>número total</strong> de ${ctx.noun} con fallas en las $${N}$ unidades.`,
          opts,
          exp: `Primero hallamos el IC de la proporción con $\\hat{p} = \\dfrac{${x}}{${n}} = ${fmt(pHat, 4)}$ y FPC ($\\dfrac{n}{N} = ${fmt((n / N) * 100, 1)}\\% > 5\\%$):<br>` +
               `$E_p = ${z}\\sqrt{\\dfrac{${fmt(pHat, 4)}(${fmt(qHat, 4)})}{${n}}}\\sqrt{\\dfrac{${N}-${n}}{${N}-1}} = ${fmt(E, 4)} \\Rightarrow IC_p = [${fmt(loP, 4)};\\; ${fmt(hiP, 4)}]$.<br>` +
               `Multiplicando por $N = ${N}$: $\\boxed{[${fmt(loTot, 1)};\\; ${fmt(hiTot, 1)}]}$ ${ctx.unit}.`
        };
      }
    },

    // 6. Media con datos crudos pequeños (distribución t de Student — como Problema 3 de imagen 1!)
    {
      id: 'media_t_datos_crudos',
      cat: 'Media (t de Student)',
      tag: 'tag-t-student',
      generate() {
        const ctx = randChoice([
          { label: 'las ventas mensuales (en miles de dólares) de', subj: 'vendedores' },
          { label: 'los tiempos de atención (en minutos) de', subj: 'clientes' },
          { label: 'los puntajes obtenidos por', subj: 'estudiantes en un taller' }
        ]);
        const n = randChoice([8, 9, 10, 12]);
        const gl = n - 1;
        const base = randInt(24, 48);
        const data = [];
        for (let i = 0; i < n; i++) {
          data.push(base + randInt(-8, 9));
        }
        const sum = data.reduce((acc, v) => acc + v, 0);
        const xbar = sum / n;
        const sqDiff = data.reduce((acc, v) => acc + Math.pow(v - xbar, 2), 0);
        const s = Math.sqrt(sqDiff / (n - 1));
        const sPop = Math.sqrt(sqDiff / n);

        const conf = randChoice([90, 95, 99]);
        const tCrit = T_TABLE[gl][conf];
        const zCrit = Z_TABLE[conf];
        const E = tCrit * (s / Math.sqrt(n));
        const E_z = zCrit * (s / Math.sqrt(n));
        const E_sPop = tCrit * (sPop / Math.sqrt(n));
        const E_noSqrt = tCrit * (s / n);

        const opts = ensureDistinctOptions(
          fmtInterval(xbar - E, xbar + E, 2, ''),
          [
            fmtInterval(xbar - E_z, xbar + E_z, 2, ''),
            fmtInterval(xbar - E_sPop, xbar + E_sPop, 2, ''),
            fmtInterval(xbar - E_noSqrt, xbar + E_noSqrt, 2, ''),
            fmtInterval(xbar - E * 1.35, xbar + E * 1.35, 2, '')
          ]
        );

        return {
          q: `Para estimar el promedio poblacional se registraron ${ctx.label} $n = ${n}$ ${ctx.subj}:<br><strong>${data.join(', ')}</strong>.<br>Calcula el intervalo de confianza del $${conf}\\%$ para la media poblacional $\\mu$ (usa desviación estándar muestral con $n-1$ y distribución $t$).`,
          opts,
          exp: `A partir de los $${n}$ datos: $\\bar{x} = ${fmt(xbar, 3)}$ y $s = \\sqrt{\\dfrac{\\sum(x_i-\\bar{x})^2}{${gl}}} = ${fmt(s, 3)}$.<br>` +
               `Con $gl = ${gl}$ y $${conf}\\%$ de confianza, $t_{\\alpha/2,\\,${gl}} = ${tCrit}$:<br>` +
               `$E = ${tCrit} \\cdot \\dfrac{${fmt(s, 3)}}{\\sqrt{${n}}} = ${fmt(E, 2)} \\Rightarrow IC_{${conf}\\%} = \\boxed{[${fmt(xbar - E, 2)};\\; ${fmt(xbar + E, 2)}]}$.`
        };
      }
    },

    // 7. Media con muestra pequeña (n < 30) Y población finita (t + FPC — como Problema 5 de imagen 2!)
    {
      id: 'media_t_finita',
      cat: 'Media (Población Finita)',
      tag: 'tag-finita',
      generate() {
        const ctx = randChoice([
          { prod: 'hojas de papel para computadora', unit: 'pulgadas', base: 11.0, dec: 4, sVals: [0.02, 0.025, 0.03, 0.04], offsetStep: 0.002 },
          { prod: 'varillas metálicas de precisión', unit: 'cm', base: 25.0, dec: 3, sVals: [0.12, 0.15, 0.18, 0.22], offsetStep: 0.02 },
          { prod: 'cápsulas farmacéuticas de un lote', unit: 'mg', base: 500.0, dec: 2, sVals: [3.2, 4.0, 4.8, 5.5], offsetStep: 0.5 }
        ]);
        const N = randChoice([200, 300, 400, 500]);
        const n = randChoice([18, 20, 25, 28, 29].filter((v) => v / N >= 0.055));
        const gl = n - 1;
        const delta = randChoice([-3, -2, -1, 1, 2, 3]) * ctx.offsetStep;
        const xbar = round(ctx.base + delta, ctx.dec);
        const s = randChoice(ctx.sVals);
        const conf = randChoice([95, 99]);
        const tCrit = T_TABLE[gl][conf];
        const zCrit = Z_TABLE[conf];

        const fpc = Math.sqrt((N - n) / (N - 1));
        const E = tCrit * (s / Math.sqrt(n)) * fpc;
        const E_noFpc = tCrit * (s / Math.sqrt(n));
        const E_z = zCrit * (s / Math.sqrt(n)) * fpc;
        const E_zNoFpc = zCrit * (s / Math.sqrt(n));

        const opts = ensureDistinctOptions(
          fmtInterval(xbar - E, xbar + E, ctx.dec, ''),
          [
            fmtInterval(xbar - E_noFpc, xbar + E_noFpc, ctx.dec, ''),
            fmtInterval(xbar - E_z, xbar + E_z, ctx.dec, ''),
            fmtInterval(xbar - E_zNoFpc, xbar + E_zNoFpc, ctx.dec, ''),
            fmtInterval(xbar - E * 1.4, xbar + E * 1.4, ctx.dec, '')
          ]
        );

        return {
          q: `De un lote de $N = ${N}$ ${ctx.prod}, se selecciona una muestra de $n = ${n}$ unidades con una media muestral de $\\bar{x} = ${fmt(xbar, ctx.dec)}$ ${ctx.unit} y desviación estándar $s = ${s}$ ${ctx.unit}. Calcula el intervalo de confianza del $${conf}\\%$ para la media poblacional.`,
          opts,
          exp: `Como $n = ${n} < 30$ usamos distribución $t$ con $gl = ${gl}$ ($t_{\\alpha/2,\\,${gl}} = ${tCrit}$), y como $\\dfrac{n}{N} = ${fmt((n / N) * 100, 1)}\\% > 5\\%$ aplicamos el FPC:<br>` +
               `$E = ${tCrit} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} \\cdot \\sqrt{\\dfrac{${N}-${n}}{${N}-1}} = ${fmt(E, ctx.dec)}$<br>` +
               `$IC_{${conf}\\%} = ${fmt(xbar, ctx.dec)} \\pm ${fmt(E, ctx.dec)} = \\boxed{[${fmt(xbar - E, ctx.dec)};\\; ${fmt(xbar + E, ctx.dec)}]}$.`
        };
      }
    },

    // 8. Media con muestra pequeña (t de Student, población infinita)
    {
      id: 'media_t_resumida',
      cat: 'Media (t de Student)',
      tag: 'tag-t-student',
      generate() {
        const ctx = randChoice([
          { desc: 'baterías recargables', metric: 'la duración promedio (en horas)', xMin: 18, xMax: 42, sMin: 2, sMax: 5 },
          { desc: 'envíos exprés', metric: 'el tiempo promedio de entrega (en horas)', xMin: 14, xMax: 36, sMin: 2, sMax: 6 },
          { desc: 'pacientes atendidos en consulta', metric: 'el tiempo promedio de espera (en minutos)', xMin: 15, xMax: 35, sMin: 3, sMax: 7 }
        ]);
        const n = randChoice([10, 12, 15, 16, 18, 20, 24, 25]);
        const gl = n - 1;
        const xbar = round(randInt(ctx.xMin * 10, ctx.xMax * 10) / 10, 1);
        const s = round(randInt(ctx.sMin * 10, ctx.sMax * 10) / 10, 1);
        const conf = randChoice([90, 95, 99]);
        const tCrit = T_TABLE[gl][conf];
        const zCrit = Z_TABLE[conf];
        const altConf = conf === 95 ? 99 : 95;
        const tAlt = T_TABLE[gl][altConf];

        const E = tCrit * (s / Math.sqrt(n));
        const E_z = zCrit * (s / Math.sqrt(n));
        const E_alt = tAlt * (s / Math.sqrt(n));
        const E_divN = tCrit * (s / n);

        const opts = ensureDistinctOptions(
          fmtInterval(xbar - E, xbar + E, 2, ''),
          [
            fmtInterval(xbar - E_z, xbar + E_z, 2, ''),
            fmtInterval(xbar - E_alt, xbar + E_alt, 2, ''),
            fmtInterval(xbar - E_divN, xbar + E_divN, 2, ''),
            fmtInterval(xbar - E * 1.4, xbar + E * 1.4, 2, '')
          ]
        );

        return {
          q: `En una muestra aleatoria de $n = ${n}$ ${ctx.desc} extraída de una población normal, se obtiene una media de $\\bar{x} = ${fmt(xbar, 1)}$ y una desviación estándar de $s = ${fmt(s, 1)}$. Estima ${ctx.metric} con un nivel de confianza del $${conf}\\%$.`,
          opts,
          exp: `Al tener $n = ${n} < 30$ y $\\sigma$ desconocida, usamos $t_{\\alpha/2,\\,${gl}} = ${tCrit}$:<br>` +
               `$E = ${tCrit} \\cdot \\dfrac{${fmt(s, 1)}}{\\sqrt{${n}}} = ${fmt(E, 2)}$<br>` +
               `$IC_{${conf}\\%} = ${fmt(xbar, 1)} \\pm ${fmt(E, 2)} = \\boxed{[${fmt(xbar - E, 2)};\\; ${fmt(xbar + E, 2)}]}$.`
        };
      }
    },

    // 9. Verificación de denuncia / control de calidad (como Imagen 3: fundas de leche al 99.7%!)
    {
      id: 'decision_denuncia_z',
      cat: 'Decisión con IC',
      tag: 'tag-decision',
      generate() {
        const ctx = randChoice([
          { empresa: 'pasteurizadoras de leche', producto: 'fundas de leche', mu0: 1000, unitTex: '\\text{ cm}^3', sRange: [36, 54], dec: 2 },
          { empresa: 'envasadoras de jugo', producto: 'botellas de jugo', mu0: 500, unitTex: '\\text{ ml}', sRange: [18, 30], dec: 2 },
          { empresa: 'empacadoras de arroz', producto: 'fundas de arroz', mu0: 2000, unitTex: '\\text{ g}', sRange: [55, 85], dec: 2 }
        ]);
        const n = randChoice([36, 40, 45, 50, 64]);
        const s = randInt(ctx.sRange[0], ctx.sRange[1]);
        const conf = randChoice([95, 99, 99.7]);
        const z = Z_TABLE[conf];
        const E = z * (s / Math.sqrt(n));

        // Sortear aleatoriamente si la denuncia SÍ tiene fundamento o NO tiene fundamento (sin ambigüedad)
        const tieneFundamento = randChoice([true, false]);
        const shift = tieneFundamento
          ? Math.round(E * (1.28 + secureRandom() * 0.35))
          : Math.round(E * (0.35 + secureRandom() * 0.35));
        const xbar = ctx.mu0 - shift;
        const lo = xbar - E;
        const hi = xbar + E;

        const icStr = `[${fmt(lo, ctx.dec)};\\; ${fmt(hi, ctx.dec)}]`;
        const correctOpt = tieneFundamento
          ? `$IC = ${icStr}$; <strong>SÍ</strong> tiene fundamento porque $${ctx.mu0}$ queda fuera del intervalo.`
          : `$IC = ${icStr}$; <strong>NO</strong> tiene fundamento porque $${ctx.mu0}$ está incluido en el intervalo.`;

        const wrongDecisionSameIC = tieneFundamento
          ? `$IC = ${icStr}$; <strong>NO</strong> tiene fundamento porque $${ctx.mu0}$ está incluido en el intervalo.`
          : `$IC = ${icStr}$; <strong>SÍ</strong> tiene fundamento porque $${ctx.mu0}$ queda fuera del intervalo.`;

        const E_wrong = z * (s / n);
        const wrongIC1 = `[${fmt(xbar - E_wrong, ctx.dec)};\\; ${fmt(xbar + E_wrong, ctx.dec)}]`;
        const wrongIC2 = `[${fmt(xbar - E * 1.45, ctx.dec)};\\; ${fmt(xbar + E * 1.45, ctx.dec)}]`;

        const opts = ensureDistinctOptions(correctOpt, [
          wrongDecisionSameIC,
          `$IC = ${wrongIC1}$; <strong>SÍ</strong> tiene fundamento porque el margen de error es menor.`,
          `$IC = ${wrongIC2}$; <strong>NO</strong> tiene fundamento porque el intervalo contiene a $${ctx.mu0}$.`
        ]);

        return {
          q: `Según los consumidores, unas empresas ${ctx.empresa} no entregan la cantidad exacta anunciada de $${ctx.mu0}${ctx.unitTex}$. Para verificar esta denuncia se tomó una muestra de $n = ${n}$ ${ctx.producto}, obteniendo un promedio de $\\bar{x} = ${xbar}${ctx.unitTex}$ y desviación estándar $s = ${s}${ctx.unitTex}$. Con un intervalo de confianza del $${conf}\\%$ ($z = ${z}$), ¿tiene fundamento la denuncia?`,
          opts,
          exp: `Calculamos el IC al $${conf}\\%$ con $n = ${n} \\ge 30$ y $z = ${z}$:<br>` +
               `$E = ${z} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} = ${fmt(E, ctx.dec)} \\Rightarrow IC_{${conf}\\%} = \\boxed{${icStr}}$.<br>` +
               (tieneFundamento
                 ? `Como el contenido teórico $${ctx.mu0}$ es mayor que el límite superior ($${fmt(hi, ctx.dec)}$) y queda <strong>fuera</strong> del intervalo, la denuncia <strong>SÍ tiene fundamento</strong>.`
                 : `Como el contenido teórico $${ctx.mu0}$ se encuentra <strong>dentro</strong> de $${icStr}$, con el $${conf}\\%$ de confianza <strong>NO hay evidencia suficiente</strong> para afirmar que entregan menos.`)
        };
      }
    },

    // 10. Decisión sobre valor hipotético mu_0 (como Imagen 4: escuelas de ingeniería!)
    {
      id: 'decision_mu0_z',
      cat: 'Decisión con IC',
      tag: 'tag-decision',
      generate() {
        const ctx = randChoice([
          { actor: 'Un supervisor académico', sujeto: 'las escuelas de ingeniería', variable: 'el promedio de calificaciones', mu0: 10, sVals: [1.2, 1.4, 1.6], dec: 3 },
          { actor: 'Un gerente de operaciones', sujeto: 'las sucursales del banco', variable: 'el tiempo promedio de trámite (min)', mu0: 12, sVals: [1.8, 2.1, 2.4], dec: 2 },
          { actor: 'Un director de calidad', sujeto: 'los centros de soporte', variable: 'el puntaje promedio de satisfacción', mu0: 85, sVals: [4.5, 5.2, 6.0], dec: 2 }
        ]);
        const n = randChoice([40, 50, 60, 64]);
        const s = randChoice(ctx.sVals);
        const conf = randChoice([95, 99]);
        const z = Z_TABLE[conf];
        const E = z * (s / Math.sqrt(n));

        const compatible = randChoice([true, false]);
        const sign = randChoice([-1, 1]);
        const offset = compatible
          ? E * (0.2 + secureRandom() * 0.45)
          : E * (1.25 + secureRandom() * 0.4);
        const xbar = round(ctx.mu0 + sign * offset, ctx.dec);
        const lo = xbar - E;
        const hi = xbar + E;
        const icStr = `[${fmt(lo, ctx.dec)};\\; ${fmt(hi, ctx.dec)}]`;

        const correctOpt = compatible
          ? `$IC = ${icStr}$; es compatible con $\\mu = ${ctx.mu0}$ (está dentro del intervalo).`
          : `$IC = ${icStr}$; hay evidencia de que $\\mu \\neq ${ctx.mu0}$ (queda fuera del intervalo).`;

        const wrongDecision = compatible
          ? `$IC = ${icStr}$; hay evidencia de que $\\mu \\neq ${ctx.mu0}$ (queda fuera del intervalo).`
          : `$IC = ${icStr}$; es compatible con $\\mu = ${ctx.mu0}$ (está dentro del intervalo).`;

        const E_alt = Z_TABLE[conf === 95 ? 90 : 95] * (s / Math.sqrt(n));
        const opts = ensureDistinctOptions(correctOpt, [
          wrongDecision,
          `$IC = [${fmt(xbar - E_alt, ctx.dec)};\\; ${fmt(xbar + E_alt, ctx.dec)}]$; siempre se rechaza $\\mu = ${ctx.mu0}$ porque $\\bar{x} \\neq ${ctx.mu0}$.`,
          `$IC = [${fmt(xbar - s, ctx.dec)};\\; ${fmt(xbar + s, ctx.dec)}]$; es compatible con $\\mu = ${ctx.mu0}$.`
        ]);

        return {
          q: `${ctx.actor} desea verificar si ${ctx.variable} en ${ctx.sujeto} es $\\mu_0 = ${ctx.mu0}$. En una muestra aleatoria de $n = ${n}$ se obtiene $\\bar{x} = ${fmt(xbar, ctx.dec)}$ y $s = ${s}$. Empleando un intervalo de confianza del $${conf}\\%$, ¿qué se concluye?`,
          opts,
          exp: `Con $n = ${n} \\ge 30$ y $z_{\\alpha/2} = ${z}$:<br>` +
               `$E = ${z} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} = ${fmt(E, ctx.dec)} \\Rightarrow IC_{${conf}\\%} = \\boxed{${icStr}}$.<br>` +
               (compatible
                 ? `Como $\\mu_0 = ${ctx.mu0}$ pertenece al intervalo, los datos son <strong>compatibles</strong> con que la media sea $${ctx.mu0}$.`
                 : `Como $\\mu_0 = ${ctx.mu0}$ queda <strong>fuera</strong> del intervalo, existe evidencia al $${conf}\\%$ de confianza de que la media real difiere de $${ctx.mu0}$.`)
        };
      }
    },

    // 11. Media con muestra grande (Z, población infinita)
    {
      id: 'media_z_infinita',
      cat: 'Media (Distribución Z)',
      tag: 'tag-media-z',
      generate() {
        const ctx = randChoice([
          { item: 'conductores urbanos', metric: 'el recorrido diario promedio (en km)', xMin: 28, xMax: 65, sVals: [5.4, 6.8, 8.2, 9.5] },
          { item: 'hogares de una metrópoli', metric: 'el consumo eléctrico mensual promedio (en kWh)', xMin: 180, xMax: 320, sVals: [24, 30, 36, 42] },
          { item: 'trabajadores del sector tecnológico', metric: 'las horas semanales promedio de trabajo', xMin: 38, xMax: 48, sVals: [3.6, 4.4, 5.2, 6.0] }
        ]);
        const n = randChoice([36, 49, 64, 81, 100, 144]);
        const xbar = round(randInt(ctx.xMin * 10, ctx.xMax * 10) / 10, 1);
        const s = randChoice(ctx.sVals);
        const conf = randChoice([90, 95, 98, 99]);
        const z = Z_TABLE[conf];
        const zAlt = Z_TABLE[conf === 95 ? 99 : 95];

        const E = z * (s / Math.sqrt(n));
        const E_alt = zAlt * (s / Math.sqrt(n));
        const E_divN = z * (s / n);
        const E_noDiv = z * s;

        const opts = ensureDistinctOptions(
          fmtInterval(xbar - E, xbar + E, 2, ''),
          [
            fmtInterval(xbar - E_alt, xbar + E_alt, 2, ''),
            fmtInterval(xbar - E_divN, xbar + E_divN, 2, ''),
            fmtInterval(xbar - E_noDiv, xbar + E_noDiv, 2, '')
          ]
        );

        return {
          q: `En una muestra aleatoria de $n = ${n}$ ${ctx.item}, se obtuvo una media muestral de $\\bar{x} = ${fmt(xbar, 1)}$ y una desviación estándar de $s = ${s}$. Calcula el intervalo de confianza del $${conf}\\%$ para ${ctx.metric}.`,
          opts,
          exp: `Como $n = ${n} \\ge 30$ y la población es grande/infinita, usamos $z_{\\alpha/2} = ${z}$:<br>` +
               `$E = ${z} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} = ${z} \\cdot ${fmt(s / Math.sqrt(n), 3)} = ${fmt(E, 2)}$<br>` +
               `$IC_{${conf}\\%} = ${fmt(xbar, 1)} \\pm ${fmt(E, 2)} = \\boxed{[${fmt(xbar - E, 2)};\\; ${fmt(xbar + E, 2)}]}$.`
        };
      }
    },

    // 12. Decisión con muestra pequeña (t de Student)
    {
      id: 'decision_t_muestra_pequena',
      cat: 'Decisión con IC',
      tag: 'tag-decision',
      generate() {
        const mu0 = randChoice([50, 75, 100, 120]);
        const n = randChoice([12, 15, 16, 20]);
        const gl = n - 1;
        const s = randChoice([4.2, 5.5, 6.4, 7.2]);
        const conf = randChoice([95, 99]);
        const tCrit = T_TABLE[gl][conf];
        const E = tCrit * (s / Math.sqrt(n));

        const dentro = randChoice([true, false]);
        const sign = randChoice([-1, 1]);
        const delta = dentro ? E * 0.42 : E * 1.45;
        const xbar = round(mu0 + sign * delta, 2);
        const icStr = `[${fmt(xbar - E, 2)};\\; ${fmt(xbar + E, 2)}]`;

        const correctOpt = dentro
          ? `$IC = ${icStr}$; NO se descarta $\\mu = ${mu0}$ porque está dentro del intervalo.`
          : `$IC = ${icStr}$; SÍ se descarta $\\mu = ${mu0}$ porque queda fuera del intervalo.`;

        const wrongDec = dentro
          ? `$IC = ${icStr}$; SÍ se descarta $\\mu = ${mu0}$ porque queda fuera del intervalo.`
          : `$IC = ${icStr}$; NO se descarta $\\mu = ${mu0}$ porque está dentro del intervalo.`;

        const E_z = Z_TABLE[conf] * (s / Math.sqrt(n));
        const opts = ensureDistinctOptions(correctOpt, [
          wrongDec,
          `$IC = [${fmt(xbar - E_z, 2)};\\; ${fmt(xbar + E_z, 2)}]$ (calculado incorrectamente con $Z$ en lugar de $t$).`,
          `$IC = [${fmt(xbar - s, 2)};\\; ${fmt(xbar + s, 2)}]$; NO se descarta $\\mu = ${mu0}$.`
        ]);

        return {
          q: `Un proceso industrial especifica una media objetivo de $\\mu_0 = ${mu0}$. Al evaluar $n = ${n}$ piezas de una población normal, se obtiene $\\bar{x} = ${fmt(xbar, 2)}$ y $s = ${s}$. Con un intervalo de confianza del $${conf}\\%$ (distribución $t$), ¿se descarta la especificación $\\mu = ${mu0}$?`,
          opts,
          exp: `Con $n = ${n} < 30$ ($gl = ${gl}$) y $${conf}\\%$, usamos $t_{\\alpha/2,\\,${gl}} = ${tCrit}$:<br>` +
               `$E = ${tCrit} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} = ${fmt(E, 2)} \\Rightarrow IC = \\boxed{${icStr}}$.<br>` +
               (dentro
                 ? `El valor $\\mu_0 = ${mu0}$ cae dentro del intervalo, por lo tanto <strong>NO se descarta</strong> la especificación.`
                 : `El valor $\\mu_0 = ${mu0}$ cae fuera del intervalo, por lo tanto <strong>SÍ hay evidencia para descartar</strong> $\\mu = ${mu0}$.`)
        };
      }
    },

    // 13. Comparación de niveles de confianza (como Problema 1c de imagen 1!)
    {
      id: 'concepto_comparacion_confianza',
      cat: 'Concepto e Interpretación',
      tag: 'tag-concepto',
      generate() {
        const pair = randChoice([
          { hi: 95, lo: 90, zHi: 1.96, zLo: 1.645 },
          { hi: 99, lo: 95, zHi: 2.576, zLo: 1.96 },
          { hi: 99, lo: 90, zHi: 2.576, zLo: 1.645 }
        ]);
        const xbar = randInt(80, 180);
        const se = round(randInt(12, 35) / 10, 1);
        const Ehi = round(pair.zHi * se, 2);
        const Elo = round(pair.zLo * se, 2);

        return {
          q: `Con los mismos datos muestrales ($\\bar{x} = ${xbar}$) se obtienen dos intervalos de confianza: al $${pair.hi}\\%$ resulta $[${fmt(xbar - Ehi, 2)};\\; ${fmt(xbar + Ehi, 2)}]$ y al $${pair.lo}\\%$ resulta $[${fmt(xbar - Elo, 2)};\\; ${fmt(xbar + Elo, 2)}]$. ¿Qué comparación es correcta respecto a la información que generan?`,
          opts: [
            `El intervalo al $${pair.hi}\\%$ es más <strong>ancho</strong> (mayor confiabilidad, menor precisión), mientras que el del $${pair.lo}\\%$ es más <strong>estrecho</strong> (mayor precisión, mayor riesgo de error $\\alpha$).`,
            `El intervalo al $${pair.hi}\\%$ es más <strong>estrecho</strong> y más preciso porque tiene mayor nivel de confianza.`,
            `Ambos intervalos tienen exactamente la misma precisión porque provienen de la misma media muestral $\\bar{x} = ${xbar}$.`,
            `El intervalo al $${pair.lo}\\%$ garantiza con mayor seguridad que $\\mu$ esté contenido en él por ser más corto.`
          ],
          exp: `Al aumentar el nivel de confianza de $${pair.lo}\\%$ a $${pair.hi}\\%$, el valor crítico crece ($${pair.zLo} \\to ${pair.zHi}$), lo que aumenta el margen de error ($E$: $${fmt(Elo, 2)} \\to ${fmt(Ehi, 2)}$).<br>` +
               `Por tanto, existe un compromiso directo: <strong>mayor confianza implica un intervalo más ancho (menos preciso)</strong> y menor confianza genera un intervalo más estrecho (más preciso, pero con mayor riesgo $\\alpha$).`
        };
      }
    },

    // 14. Interpretación correcta de un Intervalo de Confianza (como Problema 3 de imagen 1!)
    {
      id: 'concepto_interpretacion',
      cat: 'Concepto e Interpretación',
      tag: 'tag-concepto',
      generate() {
        const ctx = randChoice([
          { metric: 'el promedio de ventas mensuales por vendedor', unit: 'mil dólares', lo: randInt(26, 32), hiOffset: randInt(4, 7) },
          { metric: 'el tiempo promedio de respuesta técnica', unit: 'minutos', lo: randInt(14, 22), hiOffset: randInt(3, 6) },
          { metric: 'el ingreso semanal promedio por familia', unit: 'dólares', lo: randInt(190, 250), hiOffset: randInt(25, 45) }
        ]);
        const lo = ctx.lo;
        const hi = ctx.lo + ctx.hiOffset;
        const conf = randChoice([90, 95, 99]);

        return {
          q: `Al estimar ${ctx.metric} se obtuvo el intervalo de confianza del $${conf}\\%$: $[${lo};\\; ${hi}]$ ${ctx.unit}. ¿Cuál es la <strong>interpretación correcta</strong>?`,
          opts: [
            `Con un $${conf}\\%$ de confianza, ${ctx.metric} de toda la población se encuentra entre $${lo}$ y $${hi}$ ${ctx.unit}.`,
            `El $${conf}\\%$ de los individuos de la población tiene un valor individual entre $${lo}$ y $${hi}$ ${ctx.unit}.`,
            `Existe un $${conf}\\%$ de probabilidad de que la media muestral $\\bar{x}$ caiga entre $${lo}$ y $${hi}$ ${ctx.unit}.`,
            `Exactamente el $${100 - conf}\\%$ de los datos de la muestra quedó fuera del intervalo $[${lo};\\; ${hi}]$.`
          ],
          exp: `Un intervalo de confianza estima un <strong>parámetro poblacional</strong> (en este caso la media $\\mu$), NO el rango de los datos individuales ni de $\\bar{x}$ (que siempre es el punto medio del intervalo).<br>` +
               `Interpretación correcta: con un $${conf}\\%$ de confianza, el verdadero promedio poblacional está entre $${lo}$ y $${hi}$ ${ctx.unit}.`
        };
      }
    },

    // 15. Elección correcta de distribución (Z vs t) y Factor de Corrección (FPC)
    {
      id: 'concepto_seleccion_formula',
      cat: 'Concepto e Interpretación',
      tag: 'tag-concepto',
      generate() {
        const scenario = randChoice([
          {
            desc: 'Estimar $\\mu$ con $n = 22$, población normal de tamaño $N = 200$ y $\\sigma$ desconocida (solo se conoce $s$).',
            correct: 'Distribución $t$ de Student ($gl = 21$) <strong>con</strong> factor de corrección FPC porque $n/N = 11\\% > 5\\%$.',
            wrongs: [
              'Distribución $Z$ normal estándar <strong>sin</strong> FPC porque la población es normal.',
              'Distribución $t$ de Student ($gl = 22$) <strong>sin</strong> FPC porque $n < 30$.',
              'Distribución $Z$ normal estándar <strong>con</strong> FPC porque $N = 200$ es conocida.'
            ],
            exp: 'Como $n = 22 < 30$ y $\\sigma$ es desconocida, corresponde $t$ de Student con $gl = n - 1 = 21$. Además, $\\dfrac{n}{N} = \\dfrac{22}{200} = 11\\% > 5\\%$, por lo que se debe incluir $\\sqrt{\\dfrac{N-n}{N-1}}$.'
          },
          {
            desc: 'Estimar $\\mu$ con $n = 80$, población de tamaño $N = 4000$ y desviación estándar muestral $s = 12$.',
            correct: 'Distribución $Z$ <strong>sin</strong> factor de corrección FPC porque $n \\ge 30$ y $n/N = 2\\% \\le 5\\%$.',
            wrongs: [
              'Distribución $Z$ <strong>con</strong> factor de corrección FPC obligatoriamente siempre que se conozca $N$.',
              'Distribución $t$ de Student ($gl = 79$) <strong>con</strong> FPC porque $\\sigma$ es desconocida.',
              'Fórmula de proporciones con $\\hat{p} = 80/4000$ porque conocemos $n$ y $N$.'
            ],
            exp: 'Con $n = 80 \\ge 30$ aplica la distribución $Z$. Verificamos la fracción de muestreo: $\\dfrac{80}{4000} = 2\\% \\le 5\\%$, por lo que el factor FPC es despreciable ($\\approx 0.99$) y no es necesario aplicarlo.'
          },
          {
            desc: 'Estimar la proporción $p$ de clientes satisfechos en $N = 500$ clientes usando una muestra de $n = 125$.',
            correct: 'Intervalo de proporción con $Z$ y <strong>con</strong> factor de corrección FPC porque $n/N = 25\\% > 5\\%$.',
            wrongs: [
              'Intervalo de proporción con $Z$ <strong>sin</strong> FPC porque las proporciones nunca usan FPC.',
              'Distribución $t$ de Student con $gl = 124$ porque $\\sigma$ es desconocida.',
              'Intervalo de media con $\\bar{x} = 125/500$ y $s = 1$.'
            ],
            exp: 'Para proporciones se utiliza la distribución $Z$, y como $\\dfrac{n}{N} = \\dfrac{125}{500} = 25\\% > 5\\%$, es indispensable multiplicar el error estándar por $\\sqrt{\\dfrac{N-n}{N-1}}$.'
          }
        ]);

        return {
          q: `¿Qué modelo estadístico debes aplicar en la siguiente situación?<br><em>${scenario.desc}</em>`,
          opts: [scenario.correct, ...scenario.wrongs],
          exp: scenario.exp
        };
      }
    },

    // 16. Margen de error y efecto del tamaño de muestra n
    {
      id: 'media_z_margen_error',
      cat: 'Media (Distribución Z)',
      tag: 'tag-media-z',
      generate() {
        const n = randChoice([36, 49, 64, 100, 144]);
        const s = randChoice([6, 8, 10, 12, 14, 16]);
        const s2 = s * s;
        const conf = randChoice([90, 95, 99]);
        const z = Z_TABLE[conf];
        const E = z * (s / Math.sqrt(n));
        const E_var = z * (s2 / Math.sqrt(n));
        const E_divN = z * (s / n);
        const E_altZ = Z_TABLE[conf === 95 ? 90 : 95] * (s / Math.sqrt(n));

        const opts = ensureDistinctOptions(
          `$E = ${fmt(E, 3)}$`,
          [
            `$E = ${fmt(E_var, 3)}$`,
            `$E = ${fmt(E_divN, 3)}$`,
            `$E = ${fmt(E_altZ, 3)}$`,
            `$E = ${fmt(E * 2, 3)}$`
          ]
        );

        return {
          q: `Una muestra aleatoria de tamaño $n = ${n}$ (población infinita) tiene una <strong>varianza muestral</strong> de $s^2 = ${s2}$. ¿Cuál es el <strong>margen de error</strong> $E$ para un intervalo de confianza del $${conf}\\%$ para la media $\\mu$?`,
          opts,
          exp: `Primero obtenemos la desviación estándar: $s = \\sqrt{${s2}} = ${s}$. Con $z_{\\alpha/2} = ${z}$:<br>` +
               `$E = z_{\\alpha/2} \\cdot \\dfrac{s}{\\sqrt{n}} = ${z} \\cdot \\dfrac{${s}}{\\sqrt{${n}}} = ${z} \\cdot ${fmt(s / Math.sqrt(n), 4)} = \\boxed{${fmt(E, 3)}}$.`
        };
      }
    }
  ];

  /**
   * Genera un conjunto balanceado y 100% aleatorio de `cantidad` ejercicios.
   */
  function generarConjunto(cantidad) {
    const count = Math.min(cantidad || 10, TEMPLATES.length);

    const byCat = {};
    TEMPLATES.forEach((tpl) => {
      if (!byCat[tpl.cat]) byCat[tpl.cat] = [];
      byCat[tpl.cat].push(tpl);
    });

    const chosen = [];
    const usedIds = new Set();
    const cats = secureShuffle(Object.keys(byCat));

    // Garantizar presencia de todas las categorías principales en cada examen
    for (let i = 0; i < cats.length && chosen.length < count; i++) {
      const pick = randChoice(byCat[cats[i]]);
      chosen.push(pick);
      usedIds.add(pick.id);
    }

    const remaining = secureShuffle(TEMPLATES.filter((t) => !usedIds.has(t.id)));
    while (chosen.length < count && remaining.length > 0) {
      chosen.push(remaining.shift());
    }

    const ordered = secureShuffle(chosen);

    return ordered.map((tpl) => {
      const raw = tpl.generate();
      const tagged = raw.opts.map((text, idx) => ({ text, correct: idx === 0 }));
      const shuffled = secureShuffle(tagged);
      const ans = shuffled.findIndex((o) => o.correct);

      return {
        templateId: tpl.id,
        cat: tpl.cat,
        tag: tpl.tag,
        q: raw.q,
        opts: shuffled.map((o) => o.text),
        ans,
        exp: raw.exp
      };
    });
  }

  function generarSessionId() {
    const num = randInt(0, 999999);
    return '#' + String(num).padStart(6, '0');
  }

  const api = {
    Z_TABLE,
    T_TABLE,
    TEMPLATES,
    generarConjunto,
    generarSessionId,
    secureRandom,
    secureShuffle
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else if (root) {
    root.StatsEngine = api;
  }

})(__engineScope);

const ServerStatsEngine = __engineScope.StatsEngine;

// ---------------- Endpoints Web App ----------------
function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonResponse({
    status: 'ok',
    service: 'Simulador de Intervalos de Confianza - Servidor Seguro',
    docenteEmail: CONFIG.DOCENTE_EMAIL
  });
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    if (body.action === 'start_exam') return jsonResponse(handleStartExam(body));
    if (body.action === 'submit_exam') return jsonResponse(handleSubmitExam(body));
    return jsonResponse({ error: 'Acción no reconocida.' });
  } catch (err) {
    return jsonResponse({ error: err && err.message ? err.message : String(err) });
  }
}

function handleStartExam(body) {
  const nombre = String(body.nombre || '').trim().slice(0, 60);
  const apellido = String(body.apellido || '').trim().slice(0, 60);
  const email = String(body.email || '').trim().slice(0, 100);
  const paralelo = String(body.paralelo || '').trim().slice(0, 40);

  if (nombre.length < 2 || apellido.length < 2) {
    throw new Error('Nombre y apellido son obligatorios.');
  }

  const generated = ServerStatsEngine.generarConjunto(CONFIG.EXAM_QUESTION_COUNT);
  const sesion = ServerStatsEngine.generarSessionId();
  const examToken = Utilities.getUuid().replace(/-/g, '') + '-' + Date.now();
  const durationSeconds = CONFIG.EXAM_DURATION_MINUTES * 60;
  const startedAt = Date.now();
  const expiresAt = startedAt + durationSeconds * 1000;

  const sessionRecord = {
    examToken: examToken,
    sesion: sesion,
    nombre: nombre,
    apellido: apellido,
    email: email,
    paralelo: paralelo,
    startedAt: startedAt,
    expiresAt: expiresAt,
    items: generated
  };

  CacheService.getScriptCache().put('ic_exam_' + examToken, JSON.stringify(sessionRecord), 7200);

  // Enviamos al navegador SOLO preguntas y opciones (CERO respuestas ni explicaciones)
  const publicQuestions = generated.map(function (item) {
    return { cat: item.cat, tag: item.tag, q: item.q, opts: item.opts };
  });

  return {
    examToken: examToken,
    sesion: sesion,
    durationSeconds: durationSeconds,
    expiresAt: expiresAt,
    questions: publicQuestions
  };
}

function handleSubmitExam(body) {
  const examToken = String(body.examToken || '').trim();
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const tabSwitches = Math.max(0, Number(body.tabSwitches) || 0);
  const porTiempoAgotado = Boolean(body.porTiempoAgotado);

  if (!examToken) throw new Error('Token de examen inválido.');

  const cache = CacheService.getScriptCache();
  const rawSession = cache.get('ic_exam_' + examToken);
  if (!rawSession) {
    throw new Error('La sesión del examen expiró o ya fue enviada anteriormente.');
  }
  cache.remove('ic_exam_' + examToken);

  const session = JSON.parse(rawSession);
  const letters = ['A', 'B', 'C', 'D'];
  let correctas = 0;

  const review = session.items.map(function (ex, idx) {
    const sel = typeof answers[idx] === 'number' ? answers[idx] : -1;
    const ok = sel === ex.ans;
    if (ok) correctas++;
    return {
      numero: idx + 1,
      categoria: ex.cat,
      q: ex.q,
      opts: ex.opts,
      sel: sel,
      ans: ex.ans,
      exp: ex.exp,
      pregunta: latexATextoPlano(ex.q),
      respuestaEstudiante: (sel >= 0 && sel < ex.opts.length)
        ? (letters[sel] + ') ' + latexATextoPlano(ex.opts[sel]))
        : 'Sin responder',
      respuestaCorrecta: letters[ex.ans] + ') ' + latexATextoPlano(ex.opts[ex.ans]),
      correcta: ok
    };
  });

  const total = session.items.length;
  const nota = Math.round((correctas / total) * 100);
  const aprobado = nota >= CONFIG.PASSING_SCORE_PERCENT;
  const estado = aprobado ? 'APROBADO' : 'REPROBADO';

  const maxSec = CONFIG.EXAM_DURATION_MINUTES * 60;
  const elapsedSec = Math.min(maxSec, Math.max(1, Math.round((Date.now() - session.startedAt) / 1000)));
  const tiempoEmpleado = Math.floor(elapsedSec / 60) + ' min ' + String(elapsedSec % 60).padStart(2, '0') + ' s';
  const fecha = Utilities.formatDate(new Date(), 'America/Guayaquil', 'dd/MM/yyyy HH:mm');
  const nombreCompleto = session.nombre + ' ' + session.apellido;

  const detalleTexto = review.map(function (d) {
    return d.numero + '. [' + (d.correcta ? 'OK' : 'X') + '] (' + d.categoria + ') ' + d.pregunta +
      '\n   Respondido: ' + d.respuestaEstudiante +
      '\n   Correcta:   ' + d.respuestaCorrecta;
  }).join('\n');

  const asunto = 'Informe Intervalos de Confianza - ' + nombreCompleto + ' (' + nota + '%)';
  const cuerpoPlano = [
    'INFORME DE EXAMEN FINAL - INTERVALOS DE CONFIANZA',
    '====================================================',
    'Estudiante:           ' + nombreCompleto,
    session.paralelo ? ('Paralelo / Curso:     ' + session.paralelo) : null,
    session.email ? ('Correo estudiante:    ' + session.email) : null,
    'Calificación:         ' + nota + '% (' + correctas + ' de ' + total + ' correctas)',
    'Estado:               ' + estado,
    'Tiempo empleado:      ' + tiempoEmpleado + (porTiempoAgotado ? ' (tiempo agotado)' : ''),
    'Cambios de pestaña:   ' + tabSwitches,
    'ID de sesión:         ' + session.sesion,
    'Fecha y hora:         ' + fecha,
    '',
    'Se adjunta el informe oficial en PDF compilado con LaTeX.'
  ].filter(Boolean).join('\n');

  // 1. Guardar en Google Sheets
  try {
    saveResultToSheet({
      fecha: fecha,
      sesion: session.sesion,
      nombre: session.nombre,
      apellido: session.apellido,
      paralelo: session.paralelo,
      email: session.email,
      nota: nota,
      correctas: correctas + '/' + total,
      estado: estado,
      tiempoEmpleado: tiempoEmpleado,
      tabSwitches: tabSwitches,
      detalleTexto: detalleTexto
    });
  } catch (sheetErr) {
    Logger.log('Error guardando en Sheets: ' + sheetErr);
  }

  // 2. Generar PDF en LaTeX real (con respaldo automático) y enviar correo
  let emailSent = false;
  let emailError = '';
  let pdfMethod = 'none';
  try {
    const safeName = (session.nombre + '_' + session.apellido)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Estudiante';
    const safeSes = String(session.sesion || '').replace(/[^a-zA-Z0-9]/g, '');
    const pdfFilename = 'Informe_IC_' + safeName + '_' + safeSes + '.pdf';

    const reportModel = {
      nombreCompleto: nombreCompleto,
      paralelo: session.paralelo,
      emailEstudiante: session.email,
      nota: nota,
      correctas: correctas,
      total: total,
      estado: estado,
      aprobado: aprobado,
      tiempoEmpleado: tiempoEmpleado,
      porTiempoAgotado: porTiempoAgotado,
      tabSwitches: tabSwitches,
      sesion: session.sesion,
      fecha: fecha,
      review: review
    };

    const pdfResult = generateExamPdfAttachment(reportModel, pdfFilename);
    pdfMethod = pdfResult.method;
    const htmlBody = buildHtmlEmail(reportModel, Boolean(pdfResult.blob));

    const mailOptions = {
      to: CONFIG.DOCENTE_EMAIL,
      subject: asunto,
      body: cuerpoPlano,
      htmlBody: htmlBody,
      name: 'Simulador de Intervalos de Confianza'
    };
    if (session.email) mailOptions.replyTo = session.email;
    if (pdfResult.blob) mailOptions.attachments = [pdfResult.blob];

    MailApp.sendEmail(mailOptions);
    emailSent = true;
  } catch (mailErr) {
    emailError = mailErr && mailErr.message ? mailErr.message : String(mailErr);
  }

  return {
    nombre: session.nombre,
    apellido: session.apellido,
    nombreCompleto: nombreCompleto,
    paralelo: session.paralelo,
    emailEstudiante: session.email,
    correctas: correctas,
    total: total,
    nota: nota,
    aprobado: aprobado,
    estado: estado,
    tiempoEmpleado: tiempoEmpleado,
    tabSwitches: tabSwitches,
    sesion: session.sesion,
    fecha: fecha,
    asunto: asunto,
    cuerpoPlano: cuerpoPlano,
    emailSent: emailSent,
    emailError: emailError,
    pdfMethod: pdfMethod,
    review: review
  };
}

function getOrCreateSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  let ssId = CONFIG.SPREADSHEET_ID || props.getProperty('AUTO_IC_SPREADSHEET_ID');
  let ss = null;
  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (_) { ss = null; }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(CONFIG.SPREADSHEET_NAME);
    props.setProperty('AUTO_IC_SPREADSHEET_ID', ss.getId());
  }
  let sheet = ss.getSheetByName('Resultados_Examenes');
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName('Resultados_Examenes');
    sheet.appendRow([
      'Fecha y Hora', 'Sesión', 'Nombre', 'Apellido', 'Paralelo',
      'Correo Estudiante', 'Nota (%)', 'Correctas', 'Estado',
      'Tiempo Empleado', 'Cambios de Pestaña', 'Detalle de Respuestas'
    ]);
    sheet.getRange(1, 1, 1, 12).setFontWeight('bold').setBackground('#0b2a2f').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function saveResultToSheet(row) {
  const sheet = getOrCreateSpreadsheet();
  sheet.appendRow([
    row.fecha, row.sesion, row.nombre, row.apellido, row.paralelo,
    row.email, row.nota, row.correctas, row.estado,
    row.tiempoEmpleado, row.tabSwitches, row.detalleTexto
  ]);
}

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ---------------- Generador de PDF en LaTeX Real (pdflatex + respaldo PDF HTML) ----------------
function escapeLatexText(str) {
  return String(str || '')
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([#$%&_{}])/g, '\\$1')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/~/g, '\\textasciitilde{}');
}

function formatTextSegmentToLatex(seg) {
  // Convierte <strong>, <em> y <br> en comandos LaTeX seguros, escapando el texto interior
  let s = String(seg || '');
  const tokens = [];
  s = s.replace(/<br\s*\/?>/gi, function () {
    tokens.push(' \\newline ');
    return '@@TOK' + (tokens.length - 1) + '@@';
  });
  s = s.replace(/<strong>([\s\S]*?)<\/strong>/gi, function (_, inner) {
    tokens.push('\\textbf{' + escapeLatexText(inner) + '}');
    return '@@TOK' + (tokens.length - 1) + '@@';
  });
  s = s.replace(/<em>([\s\S]*?)<\/em>/gi, function (_, inner) {
    tokens.push('\\textit{' + escapeLatexText(inner) + '}');
    return '@@TOK' + (tokens.length - 1) + '@@';
  });
  s = s.replace(/<[^>]+>/g, '');
  s = escapeLatexText(s);
  return s.replace(/@@TOK(\d+)@@/g, function (_, idx) {
    return tokens[Number(idx)] || '';
  });
}

function formatMixedToLatex(str) {
  const raw = String(str || '');
  const parts = raw.split('$');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      out += formatTextSegmentToLatex(parts[i]);
    } else {
      out += '$' + parts[i] + '$';
    }
  }
  return out;
}

function buildLatexDocument(d) {
  const letters = ['A', 'B', 'C', 'D'];
  const statusColor = d.aprobado ? 'okgreen' : 'errred';

  const questionsTex = d.review.map(function (r) {
    const badge = r.correcta
      ? '\\textcolor{okgreen}{\\textbf{$\\checkmark$ Correcta}}'
      : '\\textcolor{errred}{\\textbf{$\\times$ Incorrecta}}';
    const borderCol = r.correcta ? 'okgreen' : 'errred';
    const bgCol = r.correcta ? 'okbg' : 'errbg';

    const stuLatex = (r.sel >= 0 && r.opts && r.opts[r.sel])
      ? ('\\textbf{' + letters[r.sel] + ')} ' + formatMixedToLatex(r.opts[r.sel]))
      : '\\textit{Sin responder}';
    const corrLatex = (r.opts && r.opts[r.ans])
      ? ('\\textbf{' + letters[r.ans] + ')} ' + formatMixedToLatex(r.opts[r.ans]))
      : escapeLatexText(r.respuestaCorrecta);

    return [
      '\\needspace{7\\baselineskip}',
      '\\noindent\\colorbox{' + bgCol + '}{\\parbox{\\dimexpr\\textwidth-2\\fboxsep\\relax}{%',
      '  \\textbf{Pregunta ' + r.numero + '} \\hfill \\textcolor{muted}{\\small ' + escapeLatexText(r.categoria) + '} \\quad ' + badge,
      '}}\\par\\vspace{4pt}',
      '\\noindent\\begin{tabular}{!{\\color{' + borderCol + '}\\vrule width 2.5pt}p{\\dimexpr\\textwidth-14pt\\relax}}',
      '\\textbf{Ejercicio:} ' + formatMixedToLatex(r.q) + ' \\\\[8pt]',
      '\\textbf{Respuesta del estudiante:} ' + stuLatex + ' \\\\[8pt]',
      (!r.correcta ? ('\\textbf{Respuesta correcta:} ' + corrLatex + ' \\\\[8pt]') : ''),
      '{\\small\\color{slate}\\textbf{Procedimiento:} ' + formatMixedToLatex(r.exp) + '}',
      '\\end{tabular}\\par\\vspace{10pt}'
    ].filter(Boolean).join('\n');
  }).join('\n\n');

  const summaryRows = [
    '\\rowcolor{cardbg}\\textbf{Estudiante:} & ' + escapeLatexText(d.nombreCompleto) + ' \\\\',
    d.paralelo ? ('\\textbf{Paralelo / Curso:} & ' + escapeLatexText(d.paralelo) + ' \\\\') : null,
    d.emailEstudiante ? ('\\textbf{Correo estudiante:} & ' + escapeLatexText(d.emailEstudiante) + ' \\\\') : null,
    '\\rowcolor{cardbg}\\textbf{Calificación:} & \\textcolor{' + statusColor + '}{\\large\\textbf{' + d.nota + '\\%}} (' + d.correctas + ' de ' + d.total + ' correctas) --- \\textcolor{' + statusColor + '}{\\textbf{' + escapeLatexText(d.estado) + '}} \\\\',
    '\\textbf{Tiempo empleado:} & ' + escapeLatexText(d.tiempoEmpleado + (d.porTiempoAgotado ? ' (tiempo agotado)' : '')) + ' \\\\',
    '\\rowcolor{cardbg}\\textbf{Cambios de pestaña:} & ' + d.tabSwitches + ' \\\\'
  ].filter(Boolean).join('\n');

  return [
    '\\documentclass[11pt,a4paper]{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[T1]{fontenc}',
    '\\usepackage{lmodern}',
    '\\usepackage[margin=1.8cm, top=2.1cm, bottom=2.1cm]{geometry}',
    '\\usepackage{amsmath, amssymb}',
    '\\usepackage[table]{xcolor}',
    '\\usepackage{booktabs, fancyhdr, needspace}',
    '',
    '\\definecolor{tealdark}{HTML}{0B2A2F}',
    '\\definecolor{slate}{HTML}{334155}',
    '\\definecolor{muted}{HTML}{64748B}',
    '\\definecolor{okgreen}{HTML}{047857}',
    '\\definecolor{okbg}{HTML}{ECFDF5}',
    '\\definecolor{errred}{HTML}{B91C1C}',
    '\\definecolor{errbg}{HTML}{FEF2F2}',
    '\\definecolor{cardbg}{HTML}{F8FAFB}',
    '\\definecolor{linegray}{HTML}{CBD5E1}',
    '',
    '\\pagestyle{fancy}',
    '\\fancyhf{}',
    '\\lhead{\\small\\color{muted}Simulador de Intervalos de Confianza --- Estadística Inferencial}',
    '\\rhead{\\small\\color{muted}Sesión ' + escapeLatexText(d.sesion) + '}',
    '\\cfoot{\\small\\color{muted}Página \\thepage}',
    '\\renewcommand{\\headrulewidth}{0.4pt}',
    '\\setlength{\\parindent}{0pt}',
    '',
    '\\begin{document}',
    '',
    '\\noindent\\colorbox{tealdark}{\\parbox{\\dimexpr\\textwidth-2\\fboxsep\\relax}{%',
    '  \\vspace{6pt}',
    '  {\\color{white}\\Large\\textbf{Informe de Examen Final --- Intervalos de Confianza}}\\\\[3pt]',
    '  {\\color{linegray}\\small Estadística Inferencial $\\cdot$ Sesión ' + escapeLatexText(d.sesion) + ' $\\cdot$ ' + escapeLatexText(d.fecha) + '}',
    '  \\vspace{6pt}',
    '}}\\par\\vspace{12pt}',
    '',
    '\\noindent\\renewcommand{\\arraystretch}{1.35}',
    '\\begin{tabular}{p{4.3cm}p{12.1cm}}',
    '\\toprule',
    summaryRows,
    '\\bottomrule',
    '\\end{tabular}\\par\\vspace{14pt}',
    '',
    '{\\large\\bfseries\\color{tealdark}Detalle de Ejercicios y Procedimientos}',
    '\\vspace{6pt}',
    '\\hrule',
    '\\vspace{10pt}',
    '',
    questionsTex,
    '',
    '\\end{document}'
  ].join('\n');
}

function generateExamPdfAttachment(d, pdfFilename) {
  try {
    const texSource = buildLatexDocument(d);
    const resp = UrlFetchApp.fetch('https://latex.ytotech.com/builds/sync', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        compiler: 'pdflatex',
        resources: [{ main: true, content: texSource }]
      }),
      muteHttpExceptions: true
    });
    const code = resp.getResponseCode();
    if (code >= 200 && code < 300) {
      const bytes = resp.getContent();
      if (bytes && bytes.length > 100 && bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70) {
        return {
          blob: resp.getBlob().setName(pdfFilename).setContentType('application/pdf'),
          method: 'pdflatex'
        };
      }
    }
  } catch (texErr) {
    Logger.log('Aviso pdflatex remoto, usando respaldo PDF HTML: ' + texErr);
  }

  try {
    const pdfHtml = buildVisualPdfHtml(d);
    const pdfBlob = Utilities.newBlob(pdfHtml, 'text/html', pdfFilename.replace(/\.pdf$/i, '.html'))
      .getAs('application/pdf')
      .setName(pdfFilename);
    return { blob: pdfBlob, method: 'html_pdf_fallback' };
  } catch (pdfErr) {
    Logger.log('Error generando PDF respaldo: ' + pdfErr);
    return { blob: null, method: 'none' };
  }
}

// ---------------- Renderizador Visual HTML para Correo y PDF Respaldo ----------------
function parseLatexToVisualHtml(tex) {
  let i = 0;
  function readGroup() {
    while (i < tex.length && tex[i] === ' ') i++;
    if (tex[i] === '{') {
      i++;
      let depth = 1;
      const start = i;
      while (i < tex.length && depth > 0) {
        if (tex[i] === '{') depth++;
        else if (tex[i] === '}') depth--;
        i++;
      }
      return tex.slice(start, i - 1);
    }
    if (tex[i] === '\\') {
      const start = i++;
      while (i < tex.length && /[a-zA-Z]/.test(tex[i])) i++;
      return tex.slice(start, i);
    }
    return tex[i++] || '';
  }

  let out = '';
  while (i < tex.length) {
    const ch = tex[i];
    if (ch === '\\') {
      i++;
      if (tex[i] === '%' || tex[i] === '$' || tex[i] === ';' || tex[i] === ',') {
        out += (tex[i] === ';' || tex[i] === ',') ? '&nbsp;' : esc(tex[i]);
        i++;
        continue;
      }
      let cmd = '';
      while (i < tex.length && /[a-zA-Z]/.test(tex[i])) cmd += tex[i++];
      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const num = readGroup();
        const den = readGroup();
        out += '<table cellpadding="0" cellspacing="0" style="display:inline-table;vertical-align:middle;margin:0 3px;border-collapse:collapse;line-height:1.15;">' +
          '<tr><td style="text-align:center;border-bottom:1.2px solid #0f172a;padding:0 4px 2px;font-size:0.9em;">' + parseLatexToVisualHtml(num) + '</td></tr>' +
          '<tr><td style="text-align:center;padding:2px 4px 0;font-size:0.9em;">' + parseLatexToVisualHtml(den) + '</td></tr>' +
          '</table>';
      } else if (cmd === 'sqrt') {
        const body = readGroup();
        out += '<span style="white-space:nowrap;">&radic;<span style="border-top:1.2px solid #0f172a;padding:1px 3px 0 2px;display:inline-block;">' + parseLatexToVisualHtml(body) + '</span></span>';
      } else if (cmd === 'boxed') {
        out += '<span style="border:1.3px solid #0f172a;padding:2px 6px;border-radius:4px;display:inline-block;background:#ffffff;">' + parseLatexToVisualHtml(readGroup()) + '</span>';
      } else if (cmd === 'bar') {
        out += '<span style="border-top:1.2px solid currentColor;padding-top:1px;">' + parseLatexToVisualHtml(readGroup()) + '</span>';
      } else if (cmd === 'hat') {
        const v = readGroup();
        out += esc(v) + '&#770;';
      } else if (cmd === 'text') {
        out += '<span style="font-style:normal;">' + esc(readGroup()) + '</span>';
      } else if (cmd === 'cdot') { out += ' &middot; ';
      } else if (cmd === 'pm') { out += ' &plusmn; ';
      } else if (cmd === 'mu') { out += '&mu;';
      } else if (cmd === 'sigma') { out += '&sigma;';
      } else if (cmd === 'alpha') { out += '&alpha;';
      } else if (cmd === 'ge') { out += ' &ge; ';
      } else if (cmd === 'le') { out += ' &le; ';
      } else if (cmd === 'neq') { out += ' &ne; ';
      } else if (cmd === 'Rightarrow') { out += ' &rArr; ';
      } else if (cmd === 'to') { out += ' &rarr; ';
      } else if (cmd === 'sum') { out += '&sum;';
      } else if (cmd === 'approx') { out += ' &approx; ';
      } else if (cmd === 'left' || cmd === 'right') {
        // Siguiente delimitador
      } else if (cmd) {
        out += esc(cmd);
      }
    } else if (ch === '^') {
      i++;
      out += '<sup style="font-size:0.74em;">' + parseLatexToVisualHtml(readGroup()) + '</sup>';
    } else if (ch === '_') {
      i++;
      out += '<sub style="font-size:0.74em;">' + parseLatexToVisualHtml(readGroup()) + '</sub>';
    } else if (ch === '{' || ch === '}') {
      i++;
    } else {
      out += esc(ch);
      i++;
    }
  }
  return out;
}

function renderMixedMathHtml(text) {
  const raw = String(text || '');
  const parts = raw.split('$');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      let seg = parts[i];
      const tokens = [];
      seg = seg.replace(/<br\s*\/?>/gi, function () { tokens.push('<br>'); return '@@T' + (tokens.length - 1) + '@@'; });
      seg = seg.replace(/<strong>([\s\S]*?)<\/strong>/gi, function (_, inner) { tokens.push('<strong>' + esc(inner) + '</strong>'); return '@@T' + (tokens.length - 1) + '@@'; });
      seg = seg.replace(/<em>([\s\S]*?)<\/em>/gi, function (_, inner) { tokens.push('<em>' + esc(inner) + '</em>'); return '@@T' + (tokens.length - 1) + '@@'; });
      seg = esc(seg).replace(/@@T(\d+)@@/g, function (_, idx) { return tokens[Number(idx)] || ''; });
      out += seg;
    } else {
      out += '<span style="font-family:Cambria Math,Georgia,Times New Roman,serif;font-size:1.05em;color:#0f172a;">' +
        parseLatexToVisualHtml(parts[i]) + '</span>';
    }
  }
  return out;
}

function buildQuestionCardsHtml(d) {
  const letters = ['A', 'B', 'C', 'D'];
  return d.review.map(function (r) {
    const borderCol = r.correcta ? '#059669' : '#dc2626';
    const headBg = r.correcta ? '#ecfdf5' : '#fef2f2';
    const badgeText = r.correcta ? '&#10003; Correcta' : '&#10005; Incorrecta';

    const stuHtml = (r.sel >= 0 && r.opts && r.opts[r.sel])
      ? ('<strong>' + letters[r.sel] + ')</strong> ' + renderMixedMathHtml(r.opts[r.sel]))
      : '<em style="color:#64748b;">Sin responder</em>';
    const corrHtml = (r.opts && r.opts[r.ans])
      ? ('<strong>' + letters[r.ans] + ')</strong> ' + renderMixedMathHtml(r.opts[r.ans]))
      : esc(r.respuestaCorrecta);

    return '<div style="border:1px solid #e2e8f0;border-left:4px solid ' + borderCol + ';border-radius:8px;margin-bottom:14px;overflow:hidden;page-break-inside:avoid;">' +
      '<div style="background:' + headBg + ';padding:8px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;">' +
      '<strong style="color:#0f172a;">Pregunta ' + r.numero + '</strong>' +
      '<span style="color:#64748b;margin-left:8px;">&middot; ' + esc(r.categoria) + '</span>' +
      '<span style="float:right;font-weight:700;color:' + borderCol + ';">' + badgeText + '</span>' +
      '</div>' +
      '<div style="padding:12px 14px;background:#ffffff;font-size:13.5px;line-height:1.7;">' +
      '<div style="margin-bottom:8px;"><strong style="color:#334155;">Ejercicio:</strong> ' + renderMixedMathHtml(r.q) + '</div>' +
      '<div style="margin-bottom:6px;"><strong style="color:#334155;">Respondido:</strong> ' + stuHtml + '</div>' +
      (!r.correcta ? ('<div style="margin-bottom:6px;"><strong style="color:#047857;">Respuesta correcta:</strong> ' + corrHtml + '</div>') : '') +
      '<div style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:12.5px;color:#475569;">' +
      '<strong>Procedimiento:</strong> ' + renderMixedMathHtml(r.exp) +
      '</div>' +
      '</div></div>';
  }).join('');
}

function buildVisualPdfHtml(d) {
  const badgeColor = d.aprobado ? '#047857' : '#b91c1c';
  return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><style>body{font-family:Helvetica,Arial,sans-serif;color:#0f172a;margin:0;padding:18px 22px;font-size:13px;}</style></head><body>' +
    '<div style="background:#0b2a2f;color:#ffffff;padding:18px 22px;border-radius:8px;margin-bottom:16px;">' +
    '<div style="font-size:19px;font-weight:700;">Informe de Examen Final &middot; Intervalos de Confianza</div>' +
    '<div style="font-size:12px;opacity:0.85;margin-top:4px;">Estad&iacute;stica Inferencial &middot; Sesi&oacute;n ' + esc(d.sesion) + ' &middot; ' + esc(d.fecha) + '</div>' +
    '</div>' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;border:1px solid #e2e8f0;">' +
    '<tr style="background:#f8fafb;"><td style="padding:8px 12px;color:#475569;width:180px;"><strong>Estudiante:</strong></td><td style="padding:8px 12px;">' + esc(d.nombreCompleto) + '</td></tr>' +
    (d.paralelo ? '<tr><td style="padding:8px 12px;color:#475569;"><strong>Paralelo / Curso:</strong></td><td style="padding:8px 12px;">' + esc(d.paralelo) + '</td></tr>' : '') +
    (d.emailEstudiante ? '<tr style="background:#f8fafb;"><td style="padding:8px 12px;color:#475569;"><strong>Correo estudiante:</strong></td><td style="padding:8px 12px;">' + esc(d.emailEstudiante) + '</td></tr>' : '') +
    '<tr><td style="padding:8px 12px;color:#475569;"><strong>Calificaci&oacute;n:</strong></td><td style="padding:8px 12px;"><strong style="font-size:16px;color:' + badgeColor + ';">' + d.nota + '%</strong> (' + d.correctas + ' de ' + d.total + ' correctas) &mdash; <strong style="color:' + badgeColor + ';">' + esc(d.estado) + '</strong></td></tr>' +
    '<tr style="background:#f8fafb;"><td style="padding:8px 12px;color:#475569;"><strong>Tiempo empleado:</strong></td><td style="padding:8px 12px;">' + esc(d.tiempoEmpleado) + (d.porTiempoAgotado ? ' (tiempo agotado)' : '') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;color:#475569;"><strong>Cambios de pesta&ntilde;a:</strong></td><td style="padding:8px 12px;">' + d.tabSwitches + '</td></tr>' +
    '</table>' +
    '<h3 style="margin:0 0 12px;font-size:15px;color:#0b2a2f;">Detalle de ejercicios y procedimientos</h3>' +
    buildQuestionCardsHtml(d) +
    '</body></html>';
}

function buildHtmlEmail(d, hasPdfAttachment) {
  const badgeColor = d.aprobado ? '#047857' : '#b91c1c';
  const badgeBg = d.aprobado ? '#ecfdf5' : '#fef2f2';

  return '<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;max-width:720px;margin:0 auto;color:#0f172a;background:#f3f6f7;padding:16px;">' +
    '<div style="background:#0b2a2f;color:#ffffff;padding:22px 26px;border-radius:12px 12px 0 0;">' +
    '<h2 style="margin:0;font-size:20px;font-weight:700;">Informe de Examen Final &middot; Intervalos de Confianza</h2>' +
    '<p style="margin:5px 0 0;opacity:0.85;font-size:13px;">Estad&iacute;stica Inferencial &middot; Sesi&oacute;n ' + esc(d.sesion) + ' &middot; ' + esc(d.fecha) + '</p>' +
    '</div>' +
    '<div style="border:1px solid #e2e8f0;border-top:none;padding:22px 26px;border-radius:0 0 12px 12px;background:#ffffff;">' +
    '<div style="background:' + badgeBg + ';border:1px solid ' + badgeColor + ';border-radius:10px;padding:14px 18px;margin-bottom:18px;">' +
    '<div style="font-size:13px;color:#475569;margin-bottom:2px;">Resultado obtenido por <strong>' + esc(d.nombreCompleto) + '</strong></div>' +
    '<div style="font-size:24px;font-weight:800;color:' + badgeColor + ';">' + d.nota + '% <span style="font-size:15px;font-weight:600;">(' + d.correctas + ' de ' + d.total + ' correctas &mdash; ' + esc(d.estado) + ')</span></div>' +
    '</div>' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13.5px;">' +
    '<tr><td style="padding:6px 0;color:#475569;width:170px;"><strong>Estudiante:</strong></td><td>' + esc(d.nombreCompleto) + '</td></tr>' +
    (d.paralelo ? '<tr><td style="padding:6px 0;color:#475569;"><strong>Paralelo / Curso:</strong></td><td>' + esc(d.paralelo) + '</td></tr>' : '') +
    (d.emailEstudiante ? '<tr><td style="padding:6px 0;color:#475569;"><strong>Correo estudiante:</strong></td><td>' + esc(d.emailEstudiante) + '</td></tr>' : '') +
    '<tr><td style="padding:6px 0;color:#475569;"><strong>Tiempo empleado:</strong></td><td>' + esc(d.tiempoEmpleado) + (d.porTiempoAgotado ? ' (tiempo agotado)' : '') + '</td></tr>' +
    '<tr><td style="padding:6px 0;color:#475569;"><strong>Cambios de pesta&ntilde;a:</strong></td><td>' + d.tabSwitches + '</td></tr>' +
    '</table>' +
    (hasPdfAttachment
      ? '<div style="background:#f0fdfa;border:1px solid #99f6e4;color:#115e59;border-radius:8px;padding:10px 14px;font-size:13px;margin-bottom:20px;">' +
        '<strong>&#128206; PDF en LaTeX adjunto:</strong> Abre el archivo PDF adjunto en este correo para ver o imprimir el informe oficial con tipograf&iacute;a matem&aacute;tica profesional.' +
        '</div>'
      : '') +
    '<h3 style="margin:0 0 12px;font-size:15px;color:#0b2a2f;border-bottom:2px solid #e2e8f0;padding-bottom:6px;">Detalle de preguntas y procedimientos</h3>' +
    buildQuestionCardsHtml(d) +
    '</div></div>';
}

function latexATextoPlano(texto) {
  let s = String(texto).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');
  s = s.replace(/\$\$/g, '').replace(/\\\$/g, '$').replace(/\$/g, '');
  s = s.replace(/\\left/g, '').replace(/\\right/g, '');
  s = s.replace(/\\cdot/g, ' * ').replace(/\\pm/g, ' +- ').replace(/\\;/g, ' ');
  s = s.replace(/\\bar\{x\}/g, 'x_barra').replace(/\\hat\{p\}/g, 'p_hat').replace(/\\hat\{q\}/g, 'q_hat');
  s = s.replace(/\\mu/g, 'mu').replace(/\\sigma/g, 'sigma').replace(/\\alpha/g, 'alpha');
  s = s.replace(/\\ge/g, '>=').replace(/\\le/g, '<=').replace(/\\neq/g, '!=').replace(/\\Rightarrow/g, '=>');
  s = s.replace(/\\%/g, '%');
  function extractBrace(str, idx) {
    if (str[idx] !== '{') return null;
    let depth = 0, start = idx + 1;
    for (let i = idx; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return { content: str.slice(start, i), end: i + 1 };
      }
    }
    return null;
  }
  for (let guard = 0; guard < 40; guard++) {
    let changed = false;
    const fracMatch = s.match(/\\[dt]?frac\{/);
    if (fracMatch) {
      const idx = fracMatch.index;
      const g1 = extractBrace(s, idx + fracMatch[0].length - 1);
      const g2 = g1 ? extractBrace(s, g1.end) : null;
      if (g1 && g2) {
        s = s.slice(0, idx) + '(' + g1.content + ')/(' + g2.content + ')' + s.slice(g2.end);
        changed = true;
      }
    }
    const sqrtMatch = s.match(/\\sqrt\{/);
    if (sqrtMatch) {
      const idx = sqrtMatch.index;
      const g1 = extractBrace(s, idx + sqrtMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'sqrt(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const boxMatch = s.match(/\\boxed\{/);
    if (boxMatch) {
      const idx = boxMatch.index;
      const g1 = extractBrace(s, idx + boxMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + g1.content + s.slice(g1.end);
        changed = true;
      }
    }
    const textMatch = s.match(/\\text\{/);
    if (textMatch) {
      const idx = textMatch.index;
      const g1 = extractBrace(s, idx + textMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + g1.content + s.slice(g1.end);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return s.replace(/\{/g, '(').replace(/\}/g, ')').replace(/\s+/g, ' ').trim();
}
