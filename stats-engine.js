/**
 * Motor Paramétrico de Ejercicios de Intervalos de Confianza (Estadística Inferencial)
 * Cubre todos los temas del curso:
 *  - Media con muestra grande (distribución Z, población infinita y finita con FPC)
 *  - Media con muestra pequeña (distribución t de Student, datos resumidos y datos crudos, con y sin FPC)
 *  - Proporción poblacional y estimación del total poblacional (con y sin FPC)
 *  - Toma de decisiones / verificación de afirmaciones y denuncias con IC
 *  - Comparación de niveles de confianza e interpretación conceptual
 *
 * Compatible con navegador (window.StatsEngine), Node.js y Google Apps Script / Supabase.
 */
(function (root) {
  'use strict';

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
})(typeof window !== 'undefined' ? window : globalThis);
