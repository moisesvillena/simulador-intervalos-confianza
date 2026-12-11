/**
 * Lógica principal del Simulador de Intervalos de Confianza
 * - Práctica: usa StatsEngine con filtro por tema y tabla Z/t integrada.
 * - Examen Final:
 *     * Con backendUrl configurado -> MODO SEGURO EN SERVIDOR (respuestas 100% ocultas ante F12,
 *       calificación en servidor, registro en Google Sheets / Supabase y envío de informe PDF en LaTeX).
 *     * Sin backendUrl -> MODO VISTA PREVIA LOCAL para pruebas inmediatas.
 */
(function () {
  'use strict';

  const CFG = Object.assign(
    {
      docenteEmail: 'mvillena@ecotec.edu.ec',
      institucion: 'Estadística Inferencial · Estimación por Intervalos de Confianza',
      backendType: 'apps_script',
      backendUrl: '',
      supabaseAnonKey: '',
      formSubmitEndpoint: 'https://formsubmit.co/ajax/mvillena@ecotec.edu.ec',
      examQuestionCount: 10,
      examDurationMinutes: 30,
      passingScorePercent: 60
    },
    window.SIMULADOR_CONFIG || {}
  );

  const HAS_SECURE_BACKEND = Boolean(CFG.backendUrl && CFG.backendUrl.trim().length > 0);
  const LETTERS = ['A', 'B', 'C', 'D'];

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatearTiempo(segundos) {
    const s = Math.max(0, Math.round(segundos));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${m} min ${String(rem).padStart(2, '0')} s`;
  }

  function latexATextoPlano(texto) {
    let s = String(texto).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');
    s = s.replace(/\$\$/g, '').replace(/\\\$/g, '$').replace(/\$/g, '');
    s = s.replace(/\\left/g, '').replace(/\\right/g, '');
    s = s.replace(/\\cdot/g, ' * ').replace(/\\pm/g, ' ± ').replace(/\\;/g, ' ');
    s = s.replace(/\\bar\{x\}/g, 'x̄').replace(/\\hat\{p\}/g, 'p̂').replace(/\\hat\{q\}/g, 'q̂');
    s = s.replace(/\\mu/g, 'μ').replace(/\\sigma/g, 'σ').replace(/\\alpha/g, 'α');
    s = s.replace(/\\ge/g, '≥').replace(/\\le/g, '≤').replace(/\\neq/g, '≠').replace(/\\Rightarrow/g, '=>');
    s = s.replace(/\\%/g, '%');
    function extractBrace(str, idx) {
      if (str[idx] !== '{') return null;
      let depth = 0;
      const start = idx + 1;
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

  // ============ RENDERIZADO MATHJAX CON RESPALDO OFFLINE ============
  function renderMath(targetEl) {
    const el = targetEl || document.body;
    if (window.MathJax && typeof MathJax.typesetPromise === 'function') {
      MathJax.typesetPromise([el]).catch(() => {});
    } else if (!window.__mathJaxFailed) {
      setTimeout(() => {
        if (window.MathJax && typeof MathJax.typesetPromise === 'function') {
          MathJax.typesetPromise([el]).catch(() => {});
        }
      }, 1500);
    }
  }

  // ============ TABLAS DE VALORES CRÍTICOS Z y t ============
  function populateReferenceTables() {
    const zRows = Object.entries(window.StatsEngine.Z_TABLE)
      .map(([conf, z]) => `<tr><td>${conf}%</td><td>${z}</td></tr>`)
      .join('');
    const zHtml = `<thead><tr><th>Nivel de Confianza</th><th>z<sub>α/2</sub></th></tr></thead><tbody>${zRows}</tbody>`;

    const tRows = Object.entries(window.StatsEngine.T_TABLE)
      .map(([gl, vals]) => `<tr><td>${gl}</td><td>${vals[90].toFixed(3)}</td><td>${vals[95].toFixed(3)}</td><td>${vals[99].toFixed(3)}</td></tr>`)
      .join('');
    const tHtml = `<thead><tr><th>gl (n−1)</th><th>90%</th><th>95%</th><th>99%</th></tr></thead><tbody>${tRows}</tbody>`;

    ['theoryZTable', 'modalZTable'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = zHtml;
    });
    ['theoryTTable', 'modalTTable'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.innerHTML = tHtml;
    });
  }

  // ============ NAVEGACIÓN ============
  let activeTab = 'teoria';

  function cambiarTab(tab) {
    activeTab = tab;
    document.querySelectorAll('.section').forEach((s) => s.classList.remove('active'));
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    const sec = document.getElementById(tab);
    const btn = document.querySelector(`[data-tab="${tab}"]`);
    if (sec) sec.classList.add('active');
    if (btn) btn.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => renderMath(sec), 60);
  }

  // ============ MODALES ============
  let modalOnConfirm = null;

  function openConfirmModal(title, message, onConfirm) {
    document.getElementById('confirmModalTitle').textContent = title;
    document.getElementById('confirmModalMessage').textContent = message;
    modalOnConfirm = onConfirm;
    document.getElementById('confirmModal').classList.add('open');
  }

  function closeConfirmModal() {
    document.getElementById('confirmModal').classList.remove('open');
    modalOnConfirm = null;
  }

  // ============ MÓDULO DE PRÁCTICA ============
  let practiceFilter = 'TODAS';
  let currentProblemas = [];
  let currentPQ = 0;
  let pCorrect = 0;
  let pIncorrect = 0;
  let practiceAnswered = [];
  let practiceSelections = [];

  function generarPracticaFiltrada(cantidad, filtro) {
    if (filtro === 'TODAS') {
      return window.StatsEngine.generarConjunto(cantidad);
    }
    const matching = window.StatsEngine.TEMPLATES.filter((t) =>
      t.cat.toLowerCase().includes(filtro.toLowerCase())
    );
    const pool = matching.length > 0 ? matching : window.StatsEngine.TEMPLATES;
    const out = [];
    for (let i = 0; i < cantidad; i++) {
      const tpl = pool[i % pool.length];
      const raw = tpl.generate();
      const tagged = raw.opts.map((text, idx) => ({ text, correct: idx === 0 }));
      const shuffled = window.StatsEngine.secureShuffle(tagged);
      out.push({
        templateId: tpl.id,
        cat: tpl.cat,
        tag: tpl.tag,
        q: raw.q,
        opts: shuffled.map((o) => o.text),
        ans: shuffled.findIndex((o) => o.correct),
        exp: raw.exp
      });
    }
    return window.StatsEngine.secureShuffle(out);
  }

  function iniciarPractica() {
    const cont = document.getElementById('practiceContainer');
    cont.innerHTML = '<div class="loading-state"><div class="spinner"></div><p>Generando problemas aleatorios de intervalos de confianza...</p></div>';
    document.getElementById('btnPrevPractice').disabled = true;
    document.getElementById('btnNextPractice').disabled = true;

    setTimeout(() => {
      const count = 10;
      currentProblemas = generarPracticaFiltrada(count, practiceFilter);
      currentPQ = 0;
      pCorrect = 0;
      pIncorrect = 0;
      practiceAnswered = new Array(count).fill(false);
      practiceSelections = new Array(count).fill(-1);
      document.getElementById('btnPrevPractice').style.display = 'inline-flex';
      document.getElementById('btnNextPractice').style.display = 'inline-flex';
      document.getElementById('sessionId').textContent = 'Práctica ' + window.StatsEngine.generarSessionId();
      renderPractice();
    }, 200);
  }

  function renderPractice() {
    const ex = currentProblemas[currentPQ];
    const cont = document.getElementById('practiceContainer');

    const optionsHtml = ex.opts
      .map((o, j) => {
        let cls = 'option-btn';
        if (practiceAnswered[currentPQ]) {
          cls += ' disabled';
          if (j === ex.ans) cls += ' correct';
          else if (j === practiceSelections[currentPQ] && j !== ex.ans) cls += ' incorrect';
        } else if (practiceSelections[currentPQ] === j) {
          cls += ' selected';
        }
        return `<button type="button" class="${cls}" data-practice-opt="${j}"><span class="option-letter">${LETTERS[j]}</span><span>${o}</span></button>`;
      })
      .join('');

    let feedbackHtml = '';
    if (practiceAnswered[currentPQ]) {
      const ok = practiceSelections[currentPQ] === ex.ans;
      feedbackHtml = `
        <div class="feedback-panel ${ok ? 'ok' : 'bad'}">
          <div class="feedback-title">${ok ? '✓ Respuesta correcta' : '✕ Respuesta incorrecta'}</div>
          <div><strong>Procedimiento:</strong><br>${ex.exp}</div>
        </div>
      `;
    }

    cont.innerHTML = `
      <div class="question-meta">
        <span class="category-badge ${ex.tag}">${escapeHtml(ex.cat)}</span>
        <span class="question-counter">Pregunta ${currentPQ + 1} de ${currentProblemas.length}</span>
      </div>
      <div class="question-prompt"><strong>${currentPQ + 1}.</strong> ${ex.q}</div>
      <div class="options-list">${optionsHtml}</div>
      ${feedbackHtml}
    `;

    cont.querySelectorAll('[data-practice-opt]').forEach((btn) => {
      btn.addEventListener('click', () => selectPracticeOption(Number(btn.dataset.practiceOpt)));
    });

    const btnPrev = document.getElementById('btnPrevPractice');
    const btnNext = document.getElementById('btnNextPractice');
    btnPrev.disabled = currentPQ === 0;
    if (currentPQ === currentProblemas.length - 1 && practiceAnswered[currentPQ]) {
      btnNext.textContent = 'Ver resumen →';
      btnNext.dataset.mode = 'summary';
    } else {
      btnNext.textContent = 'Siguiente →';
      btnNext.dataset.mode = 'next';
    }
    btnNext.disabled = !practiceAnswered[currentPQ];

    updatePracticeStats();
    setTimeout(() => renderMath(cont), 40);
  }

  function selectPracticeOption(idx) {
    if (practiceAnswered[currentPQ]) return;
    practiceSelections[currentPQ] = idx;
    practiceAnswered[currentPQ] = true;
    if (idx === currentProblemas[currentPQ].ans) pCorrect++;
    else pIncorrect++;
    renderPractice();
  }

  function updatePracticeStats() {
    document.getElementById('pCorrect').textContent = String(pCorrect);
    document.getElementById('pIncorrect').textContent = String(pIncorrect);
    const done = practiceAnswered.filter(Boolean).length;
    document.getElementById('pRemaining').textContent = String(currentProblemas.length - done);
    document.getElementById('practiceProgress').style.width = `${(done / currentProblemas.length) * 100}%`;
  }

  function mostrarResumenPractica() {
    const cont = document.getElementById('practiceContainer');
    const pct = Math.round((pCorrect / currentProblemas.length) * 100);
    const msg =
      pct >= 80
        ? 'Excelente manejo de los intervalos de confianza, FPC, distribución t y decisiones.'
        : pct >= 60
          ? 'Buen progreso. Repasa cuándo aplicar FPC y la diferencia entre Z y t de Student.'
          : 'Revisa las fórmulas en la pestaña Teoría y practica otra serie antes del examen.';

    cont.innerHTML = `
      <div class="result-summary" style="padding: 16px 0;">
        <h3>Práctica completada</h3>
        <div class="score-display ${pct >= 80 ? 'high' : pct >= 60 ? 'mid' : 'low'}">${pct}%</div>
        <p style="margin-bottom: 10px;">Obtuviste <strong>${pCorrect}</strong> de <strong>${currentProblemas.length}</strong> respuestas correctas.</p>
        <p style="color: var(--ink-secondary); margin-bottom: 24px;">${msg}</p>
        <div class="section-cta" style="margin-top:0;">
          <button type="button" class="btn btn-primary" id="btnNewPracticeFromSummary">Generar nueva práctica</button>
          <button type="button" class="btn btn-success" id="btnGoExamFromSummary">Ir al Examen Final →</button>
        </div>
      </div>
    `;
    document.getElementById('btnPrevPractice').style.display = 'none';
    document.getElementById('btnNextPractice').style.display = 'none';
    document.getElementById('btnNewPracticeFromSummary').addEventListener('click', iniciarPractica);
    document.getElementById('btnGoExamFromSummary').addEventListener('click', () => cambiarTab('examen'));
  }

  // ============ EXAMEN FINAL SEGURO ============
  const EXAM_DURATION_SECONDS = CFG.examDurationMinutes * 60;

  let examActive = false;
  let examFinished = false;
  let examToken = null;
  let examSessionCode = '';
  let examExpiresAt = 0;
  let examStartedAt = 0;
  let examQuestions = [];
  let examLocalPrivate = null;
  let examAnswers = [];
  let currentEQ = 0;
  let examTimer = null;
  let tabSwitches = 0;
  let studentData = { nombre: '', apellido: '', email: '', paralelo: '' };
  let lastExamReport = null;

  async function callBackend(payload) {
    const url = CFG.backendUrl.trim();
    const isSupabase = CFG.backendType === 'supabase';
    const headers = isSupabase
      ? {
          'Content-Type': 'application/json',
          apikey: CFG.supabaseAnonKey || '',
          Authorization: `Bearer ${CFG.supabaseAnonKey || ''}`
        }
      : { 'Content-Type': 'text/plain;charset=utf-8' };

    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      throw new Error(data.error || `Error del servidor (HTTP ${res.status})`);
    }
    return data;
  }

  function validarFormularioEstudiante() {
    const fnEl = document.getElementById('studentFirstName');
    const lnEl = document.getElementById('studentLastName');
    const emEl = document.getElementById('studentEmail');
    const crEl = document.getElementById('studentCourse');
    const errEl = document.getElementById('studentFormError');

    const nombre = fnEl.value.trim();
    const apellido = lnEl.value.trim();
    const email = emEl.value.trim();
    const paralelo = crEl.value.trim();

    [fnEl, lnEl, emEl].forEach((el) => el.classList.remove('invalid'));
    errEl.classList.remove('show');

    if (nombre.length < 2 || apellido.length < 2) {
      if (nombre.length < 2) fnEl.classList.add('invalid');
      if (apellido.length < 2) lnEl.classList.add('invalid');
      errEl.textContent = 'Por favor ingresa tu nombre y tu apellido (mínimo 2 caracteres cada uno).';
      errEl.classList.add('show');
      return null;
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      emEl.classList.add('invalid');
      errEl.textContent = 'El correo ingresado no tiene un formato válido (puedes dejarlo vacío).';
      errEl.classList.add('show');
      return null;
    }

    return { nombre, apellido, email, paralelo };
  }

  async function iniciarExamen() {
    const data = validarFormularioEstudiante();
    if (!data) return;
    studentData = data;

    const btnStart = document.getElementById('btnStartExam');
    const errEl = document.getElementById('studentFormError');
    errEl.classList.remove('show');

    examFinished = false;
    tabSwitches = 0;
    currentEQ = 0;
    examLocalPrivate = null;
    examToken = null;

    if (HAS_SECURE_BACKEND) {
      btnStart.disabled = true;
      btnStart.textContent = 'Generando examen seguro...';
      try {
        const res = await callBackend({
          action: 'start_exam',
          nombre: studentData.nombre,
          apellido: studentData.apellido,
          email: studentData.email,
          paralelo: studentData.paralelo
        });
        examToken = res.examToken;
        examSessionCode = res.sesion || window.StatsEngine.generarSessionId();
        examQuestions = res.questions || [];
        const durationSec = Number(res.durationSeconds) || EXAM_DURATION_SECONDS;
        examStartedAt = Date.now();
        examExpiresAt = res.expiresAt ? Number(res.expiresAt) : examStartedAt + durationSec * 1000;
      } catch (err) {
        errEl.textContent = `No se pudo conectar con el servidor del examen: ${err.message}.`;
        errEl.classList.add('show');
        return;
      } finally {
        btnStart.disabled = false;
        btnStart.textContent = 'Iniciar Examen Final →';
      }
    } else {
      const generated = window.StatsEngine.generarConjunto(CFG.examQuestionCount);
      examSessionCode = window.StatsEngine.generarSessionId();
      examLocalPrivate = generated;
      examQuestions = generated.map((item) => ({
        cat: item.cat,
        tag: item.tag,
        q: item.q,
        opts: item.opts
      }));
      examStartedAt = Date.now();
      examExpiresAt = examStartedAt + EXAM_DURATION_SECONDS * 1000;
    }

    examAnswers = new Array(examQuestions.length).fill(-1);
    examActive = true;

    document.getElementById('examStart').style.display = 'none';
    document.getElementById('examResult').style.display = 'none';
    document.getElementById('examContent').style.display = 'block';
    document.getElementById('tabWarningBar').classList.remove('show');
    document.getElementById('sessionId').textContent = 'Examen ' + examSessionCode;
    document.getElementById('examStudentBadge').textContent =
      `${studentData.nombre} ${studentData.apellido}` + (studentData.paralelo ? ` · ${studentData.paralelo}` : '');

    renderExam();
    iniciarTimerExamen();
  }

  function renderExamDots() {
    const dotsCont = document.getElementById('examDots');
    dotsCont.innerHTML = examQuestions
      .map((_, idx) => {
        let cls = 'exam-dot';
        if (idx === currentEQ) cls += ' current';
        if (examAnswers[idx] !== -1) cls += ' answered';
        return `<button type="button" class="${cls}" data-eq="${idx}" aria-label="Ir a pregunta ${idx + 1}">${idx + 1}</button>`;
      })
      .join('');

    dotsCont.querySelectorAll('[data-eq]').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentEQ = Number(btn.dataset.eq);
        renderExam();
      });
    });
  }

  function renderExam() {
    const ex = examQuestions[currentEQ];
    const cont = document.getElementById('examContainer');

    const optionsHtml = ex.opts
      .map((o, j) => {
        const cls = examAnswers[currentEQ] === j ? 'option-btn selected' : 'option-btn';
        return `<button type="button" class="${cls}" data-exam-opt="${j}"><span class="option-letter">${LETTERS[j]}</span><span>${o}</span></button>`;
      })
      .join('');

    cont.innerHTML = `
      <div class="question-meta">
        <span class="category-badge tag-examen">Examen Final · ${escapeHtml(ex.cat)}</span>
        <span class="question-counter">Pregunta ${currentEQ + 1} de ${examQuestions.length}</span>
      </div>
      <div class="question-prompt"><strong>${currentEQ + 1}.</strong> ${ex.q}</div>
      <div class="options-list">${optionsHtml}</div>
    `;

    cont.querySelectorAll('[data-exam-opt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        examAnswers[currentEQ] = Number(btn.dataset.examOpt);
        renderExam();
      });
    });

    document.getElementById('examCounter').textContent = `Pregunta ${currentEQ + 1} de ${examQuestions.length}`;
    document.getElementById('btnPrevExam').disabled = currentEQ === 0;

    const btnNext = document.getElementById('btnNextExam');
    if (currentEQ === examQuestions.length - 1) {
      btnNext.textContent = 'Finalizar y enviar examen ✓';
      btnNext.className = 'btn btn-success';
    } else {
      btnNext.textContent = 'Siguiente →';
      btnNext.className = 'btn btn-primary';
    }
    btnNext.disabled = examAnswers[currentEQ] === -1;

    const respondidas = examAnswers.filter((a) => a !== -1).length;
    document.getElementById('examProgress').style.width = `${(respondidas / examQuestions.length) * 100}%`;

    renderExamDots();
    setTimeout(() => renderMath(cont), 40);
  }

  function iniciarTimerExamen() {
    clearInterval(examTimer);
    const updateTick = () => {
      const remaining = Math.max(0, Math.ceil((examExpiresAt - Date.now()) / 1000));
      const m = Math.floor(remaining / 60);
      const s = remaining % 60;
      const timerEl = document.getElementById('timer');
      timerEl.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      timerEl.classList.remove('warn', 'critical');
      if (remaining <= 120) timerEl.classList.add('critical');
      else if (remaining <= 300) timerEl.classList.add('warn');
      if (remaining <= 0) {
        clearInterval(examTimer);
        finalizarExamen(true);
      }
    };
    updateTick();
    examTimer = setInterval(updateTick, 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (examActive && !examFinished && document.hidden) {
      tabSwitches++;
      const bar = document.getElementById('tabWarningBar');
      bar.textContent = `Aviso: se registró salida de la pestaña del examen (${tabSwitches} ${tabSwitches === 1 ? 'vez' : 'veces'}). Este dato se incluye en el informe del docente.`;
      bar.classList.add('show');
    }
  });

  async function finalizarExamen(porTiempoAgotado) {
    if (examFinished) return;
    examFinished = true;
    examActive = false;
    clearInterval(examTimer);

    document.getElementById('examContent').style.display = 'none';
    const resultEl = document.getElementById('examResult');
    resultEl.style.display = 'block';
    resultEl.innerHTML = `
      <div class="loading-state">
        <div class="spinner"></div>
        <p>${HAS_SECURE_BACKEND ? 'Calificando en el servidor, compilando informe PDF en LaTeX y enviando al docente...' : 'Calculando resultados...'}</p>
      </div>
    `;

    if (HAS_SECURE_BACKEND) {
      try {
        const serverReport = await callBackend({
          action: 'submit_exam',
          examToken,
          answers: examAnswers,
          tabSwitches,
          porTiempoAgotado: Boolean(porTiempoAgotado)
        });
        lastExamReport = serverReport;
        renderExamResultScreen(serverReport, true);
      } catch (err) {
        resultEl.innerHTML = `
          <div class="delivery-card error">
            <div class="delivery-head">No se pudo registrar el examen en el servidor</div>
            <div class="delivery-detail">${escapeHtml(err.message)}. Puedes reintentar ahora sin perder tus respuestas.</div>
            <div class="delivery-actions">
              <button type="button" class="btn btn-primary btn-sm" id="btnRetryServerSubmit">Reintentar envío</button>
            </div>
          </div>
        `;
        document.getElementById('btnRetryServerSubmit').addEventListener('click', () => {
          examFinished = false;
          finalizarExamen(porTiempoAgotado);
        });
      }
      return;
    }

    const rep = construirReporteLocal(porTiempoAgotado);
    lastExamReport = rep;
    renderExamResultScreen(rep, false);
  }

  function construirReporteLocal(porTiempoAgotado) {
    let correctas = 0;
    const review = examLocalPrivate.map((ex, i) => {
      const sel = examAnswers[i];
      const ok = sel === ex.ans;
      if (ok) correctas++;
      return {
        numero: i + 1,
        categoria: ex.cat,
        q: ex.q,
        opts: ex.opts,
        sel,
        ans: ex.ans,
        exp: ex.exp,
        pregunta: latexATextoPlano(ex.q),
        respuestaEstudiante: sel !== -1 ? `${LETTERS[sel]}) ${latexATextoPlano(ex.opts[sel])}` : 'Sin responder',
        respuestaCorrecta: `${LETTERS[ex.ans]}) ${latexATextoPlano(ex.opts[ex.ans])}`,
        correcta: ok
      };
    });

    const total = examLocalPrivate.length;
    const nota = Math.round((correctas / total) * 100);
    const aprobado = nota >= CFG.passingScorePercent;
    const elapsedSec = Math.min(EXAM_DURATION_SECONDS, Math.max(1, Math.round((Date.now() - examStartedAt) / 1000)));
    const fecha = new Date().toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short' });
    const nombreCompleto = `${studentData.nombre} ${studentData.apellido}`;

    return {
      nombre: studentData.nombre,
      apellido: studentData.apellido,
      nombreCompleto,
      paralelo: studentData.paralelo,
      emailEstudiante: studentData.email,
      correctas,
      total,
      nota,
      aprobado,
      estado: aprobado ? 'APROBADO' : 'REPROBADO',
      tiempoEmpleado: formatearTiempo(elapsedSec),
      tabSwitches,
      sesion: examSessionCode,
      fecha,
      asunto: `Resultado Examen Intervalos de Confianza - ${nombreCompleto} (${nota}%)`,
      cuerpoPlano: `Estudiante: ${nombreCompleto}\nCalificación: ${nota}% (${correctas}/${total})\nSesión: ${examSessionCode}`,
      review
    };
  }

  function renderExamResultScreen(rep, fromServer) {
    const scoreClass = rep.nota >= 80 ? 'high' : rep.nota >= CFG.passingScorePercent ? 'mid' : 'low';
    const msg =
      rep.nota >= 80
        ? 'Excelente desempeño. Dominas la estimación por intervalos de confianza y su interpretación.'
        : rep.aprobado
          ? 'Examen aprobado. Revisa las preguntas falladas para reforzar tus procedimientos.'
          : 'No alcanzaste la nota mínima aprobatoria. Repasa la teoría, las tablas Z/t y practica nuevamente.';

    const reviewHtml = (rep.review || [])
      .map((item) => {
        const stuHtml =
          item.sel !== -1 && item.opts && item.opts[item.sel]
            ? `${LETTERS[item.sel]}) ${item.opts[item.sel]}`
            : '<em>Sin responder</em>';
        const corrHtml =
          item.opts && item.opts[item.ans] ? `${LETTERS[item.ans]}) ${item.opts[item.ans]}` : escapeHtml(item.respuestaCorrecta || '');
        return `
          <div class="review-item ${item.correcta ? 'ok' : 'bad'}">
            <div class="review-q">${item.correcta ? '✓' : '✕'} Pregunta ${item.numero} (${escapeHtml(item.categoria)}): ${item.q || escapeHtml(item.pregunta)}</div>
            <div class="review-ans"><strong>Tu respuesta:</strong> ${stuHtml}</div>
            ${!item.correcta ? `<div class="review-ans"><strong>Respuesta correcta:</strong> ${corrHtml}</div>` : ''}
            ${item.exp ? `<div class="review-exp"><strong>Procedimiento:</strong><br>${item.exp}</div>` : ''}
          </div>
        `;
      })
      .join('');

    let deliveryHtml = '';
    if (fromServer) {
      if (rep.emailSent) {
        deliveryHtml = `
          <div class="delivery-card sent">
            <div class="delivery-head">✓ Calificación guardada e informe PDF en LaTeX enviado a ${escapeHtml(CFG.docenteEmail)}</div>
            <div class="delivery-detail">El servidor registró tu nota en la base de datos y envió el informe oficial de <strong>${escapeHtml(rep.nombreCompleto)}</strong> (${rep.nota}% · ${rep.correctas}/${rep.total}).</div>
          </div>
        `;
      } else {
        deliveryHtml = `
          <div class="delivery-card warning">
            <div class="delivery-head">Resultado guardado en el servidor (correo pendiente)</div>
            <div class="delivery-detail">Detalle: ${escapeHtml(rep.emailError || 'error de correo')}.</div>
          </div>
        `;
      }
    } else {
      deliveryHtml = `
        <div class="delivery-card warning">
          <div class="delivery-head">Modo Vista Previa Local</div>
          <div class="delivery-detail">Conecta tu URL de Google Apps Script en <code>config.js</code> para activar el envío automático del PDF en LaTeX a <strong>${escapeHtml(CFG.docenteEmail)}</strong> y ocultar respuestas de F12.</div>
        </div>
      `;
    }

    const cont = document.getElementById('examResult');
    cont.innerHTML = `
      <h3>Resultado del Examen Final</h3>
      <div class="score-display ${scoreClass}">${rep.nota}%</div>
      <p style="font-size: 1.08rem;">
        <strong>${escapeHtml(rep.nombreCompleto)}</strong> respondió correctamente <strong>${rep.correctas}</strong> de <strong>${rep.total}</strong> preguntas.
      </p>
      <div class="result-pills">
        <span class="meta-pill">${rep.aprobado ? '✓ APROBADO' : '✕ REPROBADO'}</span>
        <span class="meta-pill">Tiempo: ${escapeHtml(rep.tiempoEmpleado)}</span>
        <span class="meta-pill">Sesión ${escapeHtml(rep.sesion)}</span>
        <span class="meta-pill">${escapeHtml(rep.fecha)}</span>
        ${rep.paralelo ? `<span class="meta-pill">${escapeHtml(rep.paralelo)}</span>` : ''}
      </div>
      <p style="color: var(--ink-secondary); margin-bottom: 16px;">${msg}</p>
      ${deliveryHtml}
      <div class="section-cta no-print">
        <button type="button" class="btn btn-outline" id="btnToggleReview">Ver revisión detallada</button>
        <button type="button" class="btn btn-primary" id="btnPrintPdf">Imprimir / Guardar PDF</button>
        <button type="button" class="btn btn-success" id="btnNewExam">Nuevo Examen</button>
      </div>
      <div id="examReviewSection" class="review-list" style="display:none;">
        ${reviewHtml}
      </div>
    `;

    document.getElementById('btnToggleReview').addEventListener('click', () => {
      const el = document.getElementById('examReviewSection');
      const isHidden = el.style.display === 'none';
      el.style.display = isHidden ? 'grid' : 'none';
      document.getElementById('btnToggleReview').textContent = isHidden ? 'Ocultar revisión' : 'Ver revisión detallada';
      if (isHidden) setTimeout(() => renderMath(el), 40);
    });
    document.getElementById('btnPrintPdf').addEventListener('click', () => window.print());
    document.getElementById('btnNewExam').addEventListener('click', () => {
      clearInterval(examTimer);
      examActive = false;
      examFinished = false;
      document.getElementById('examStart').style.display = 'block';
      document.getElementById('examContent').style.display = 'none';
      document.getElementById('examResult').style.display = 'none';
    });
  }

  // ============ INICIALIZACIÓN ============
  function init() {
    populateReferenceTables();

    document.getElementById('headerSubtitle').textContent = CFG.institucion;
    document.getElementById('targetEmailDisplay').textContent = CFG.docenteEmail;
    document.getElementById('ruleCount').textContent = `${CFG.examQuestionCount} preguntas`;
    document.getElementById('ruleDuration').textContent = `${CFG.examDurationMinutes} minutos`;
    document.getElementById('rulePass').textContent = `${CFG.passingScorePercent}% mínima`;

    const secBadge = document.getElementById('securityBadge');
    const setupNotice = document.getElementById('backendSetupNotice');
    if (HAS_SECURE_BACKEND) {
      secBadge.className = 'security-pill secure';
      secBadge.textContent = 'Modo seguro en servidor';
      setupNotice.style.display = 'none';
    } else {
      secBadge.className = 'security-pill preview';
      secBadge.textContent = 'Vista previa local';
      setupNotice.style.display = 'block';
    }

    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => cambiarTab(btn.dataset.tab));
    });
    document.getElementById('btnGoPractice').addEventListener('click', () => cambiarTab('practica'));
    document.getElementById('btnGoExam').addEventListener('click', () => cambiarTab('examen'));

    // Modal Tabla Z y t
    const refModal = document.getElementById('refTableModal');
    document.getElementById('btnOpenRefTable').addEventListener('click', () => {
      refModal.classList.add('open');
      setTimeout(() => renderMath(refModal), 40);
    });
    document.getElementById('btnCloseRefTable').addEventListener('click', () => refModal.classList.remove('open'));
    refModal.addEventListener('click', (e) => {
      if (e.target === refModal) refModal.classList.remove('open');
    });

    // Filtros práctica
    document.querySelectorAll('#practiceFilters .filter-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#practiceFilters .filter-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        practiceFilter = chip.dataset.cat;
        iniciarPractica();
      });
    });

    document.getElementById('btnPrevPractice').addEventListener('click', () => {
      if (currentPQ > 0) {
        currentPQ--;
        renderPractice();
      }
    });
    document.getElementById('btnNextPractice').addEventListener('click', () => {
      const btn = document.getElementById('btnNextPractice');
      if (btn.dataset.mode === 'summary') mostrarResumenPractica();
      else if (currentPQ < currentProblemas.length - 1) {
        currentPQ++;
        renderPractice();
      }
    });
    document.getElementById('btnResetPractice').addEventListener('click', iniciarPractica);

    // Examen
    document.getElementById('btnStartExam').addEventListener('click', iniciarExamen);
    ['studentFirstName', 'studentLastName', 'studentEmail', 'studentCourse'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('keydown', (e) => { if (e.key === 'Enter') iniciarExamen(); });
    });

    document.getElementById('btnPrevExam').addEventListener('click', () => {
      if (currentEQ > 0) { currentEQ--; renderExam(); }
    });
    document.getElementById('btnNextExam').addEventListener('click', () => {
      if (currentEQ < examQuestions.length - 1) {
        currentEQ++;
        renderExam();
      } else {
        const missing = examAnswers.filter((a) => a === -1).length;
        const msg =
          missing > 0
            ? `Aún tienes ${missing} pregunta(s) sin responder. ¿Deseas finalizar y enviar tu examen ahora?`
            : 'Has respondido todas las preguntas. Al confirmar, el examen se calificará y se enviará el informe PDF al docente.';
        openConfirmModal('Confirmar envío del examen', msg, () => finalizarExamen(false));
      }
    });

    document.getElementById('confirmModalCancel').addEventListener('click', closeConfirmModal);
    document.getElementById('confirmModalOk').addEventListener('click', () => {
      const cb = modalOnConfirm;
      closeConfirmModal();
      if (typeof cb === 'function') cb();
    });

    // Atajos de teclado
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        refModal.classList.remove('open');
        closeConfirmModal();
        return;
      }
      if (activeTab !== 'practica') return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
      const key = e.key.toLowerCase();
      const map = { '1': 0, a: 0, '2': 1, b: 1, '3': 2, c: 2, '4': 3, d: 3 };
      if (key in map && currentProblemas[currentPQ] && !practiceAnswered[currentPQ]) {
        selectPracticeOption(map[key]);
      } else if (e.key === 'ArrowRight' && practiceAnswered[currentPQ]) {
        const btn = document.getElementById('btnNextPractice');
        if (!btn.disabled) btn.click();
      } else if (e.key === 'ArrowLeft' && currentPQ > 0) {
        currentPQ--;
        renderPractice();
      }
    });

    document.getElementById('sessionId').textContent = 'Sesión ' + window.StatsEngine.generarSessionId();
    iniciarPractica();
    setTimeout(() => renderMath(document.getElementById('teoria')), 120);
  }

  window.addEventListener('DOMContentLoaded', init);
})();
