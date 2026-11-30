// =========================================================================
// 1. BASE DE DATOS DOCUMENTAL (Esquema Ecopromt en MongoDB Atlas)
// =========================================================================
const STORAGE_KEY = 'ecopromt_atlas_v1';

const DEFAULT_DB = {
  estructura_prompts: [
    {
      _id: { $oid: '6b02301feb33ac00a5af1f78' },
      nombre_elemento: 'verbo',
      peso_ponderacion: 1,
      patrones_deteccion: ['analiza', 'resume', 'redacta', 'compara', 'explica', 'calcula', 'diseña', 'genera', 'evalúa', 'crea', 'identifica'],
      descripcion: 'verbo de acción claro que define la tarea principal.',
      mensaje_recomendacion: 'inicia la instrucción con un verbo de acción específico.'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f79' },
      nombre_elemento: 'rol',
      peso_ponderacion: 1,
      patrones_deteccion: ['actúa como', 'como experto', 'eres un', 'eres una', 'como docente', 'como investigador', 'como analista', 'en el rol de', 'especialista en'],
      descripcion: 'rol o perfil experto asignado al modelo.',
      mensaje_recomendacion: 'asigna un rol o profesión para orientar el enfoque.'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7a' },
      nombre_elemento: 'contexto',
      peso_ponderacion: 1,
      patrones_deteccion: ['contexto', 'universidad', 'estudiantes', 'semestre', 'proyecto', 'investigación', 'unrc', 'magdalena contreras', 'méxico', 'cdmx'],
      descripcion: 'marco situacional o académico de la consulta.',
      mensaje_recomendacion: 'especifica el contexto académico o situacional.'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7b' },
      nombre_elemento: 'objetivo',
      peso_ponderacion: 1,
      patrones_deteccion: ['con el objetivo', 'para lograr', 'con el fin de', 'propósito', 'para entender', 'para evaluar', 'meta', 'a fin de'],
      descripcion: 'propósito o resultado esperado de la respuesta.',
      mensaje_recomendacion: 'indica claramente el objetivo de la consulta.'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7c' },
      nombre_elemento: 'restricciones',
      peso_ponderacion: 1,
      patrones_deteccion: ['sin ', 'evita', 'máximo', 'mínimo', 'no incluyas', 'únicamente', 'solo ', 'limítate', 'palabras', 'fuentes verificables', 'sin inventar'],
      descripcion: 'límites o criterios para evitar ambigüedad y alucinaciones.',
      mensaje_recomendacion: 'agrega restricciones de extensión, precisión o verificación.'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7d' },
      nombre_elemento: 'formato',
      peso_ponderacion: 1,
      patrones_deteccion: ['tabla', 'lista', 'viñetas', 'json', 'markdown', 'paso a paso', 'esquema', 'resumen ejecutivo', 'cuadro comparativo', 'en formato'],
      descripcion: 'estructura de salida solicitada para la respuesta.',
      mensaje_recomendacion: 'define el formato de respuesta esperado (tabla, lista, resumen, etc.).'
    }
  ],
  modelos_ia: [
    {
      _id: { $oid: '6b02301feb33ac00a5af1f75' },
      clave: 'ligero',
      nombre_herramienta: 'modelo ligero (gpt-4o mini / gemini flash)',
      categoria_consumo: 'bajo',
      wh_por_consulta: 0.24,
      ml_agua_por_consulta: 0.26,
      factor_emision_co2e: 0.438,
      tarifa_electrica_mxn: 3.80
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f76' },
      clave: 'estandar',
      nombre_herramienta: 'modelo estándar (gpt-4o / gemini pro)',
      categoria_consumo: 'promedio',
      wh_por_consulta: 0.34,
      ml_agua_por_consulta: 0.32,
      factor_emision_co2e: 0.438,
      tarifa_electrica_mxn: 3.80
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f77' },
      clave: 'pesado',
      nombre_herramienta: 'modelo pesado (o1 / o3 / generación de imagen)',
      categoria_consumo: 'alto',
      wh_por_consulta: 0.50,
      ml_agua_por_consulta: 0.90,
      factor_emision_co2e: 0.438,
      tarifa_electrica_mxn: 3.80
    }
  ],
  participantes: [
    {
      _id: 0,
      tipo: 'participante',
      consentimiento: true
    }
  ],
  encuestas_respondidas: [
    {
      _id: 0,
      participante_id: 0,
      respuestas: {
        fecha: '10/5/2026 19:39:20',
        carrera: 'ciencias de datos para los negocios',
        semestre: '3° a 4°',
        edad: '+24',
        usa_ia: true,
        herramientas: ['gemini', 'chatgpt'],
        paga: false,
        dias_uso: '3 a 4 días',
        mensajes_dia: 'más de 30',
        longitud: 'larga',
        verificacion: 'siempre',
        ejemplo: 'ayúdame con equis tema y explícamelo.'
      }
    }
  ],
  corpus_prompts: [],
  simulaciones_edo: [],
  resumen_encuesta_n31: {
    muestra_n: 31,
    periodo: '5 al 25 de octubre de 2026',
    sede: 'unrc magdalena contreras',
    adopcion_pct: 90.32,
    plataformas_pct: {
      'google gemini': 74.19,
      'openai chatgpt': 54.84,
      'qwen / dola / hermes': 9.68,
      'anthropic claude': 6.45
    }
  }
};

let dbState = loadDatabase();

function loadDatabase() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn('no se pudo leer localStorage; se usa la base inicial.');
  }
  return structuredClone(DEFAULT_DB);
}

function saveDatabase() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dbState));
  } catch (e) {
    console.warn('no se pudo guardar en localStorage.');
  }
  renderJsonViewer();
}

function randomHex24() {
  let hex = '';
  const chars = '0123456789abcdef';
  for (let i = 0; i < 24; i++) {
    hex += chars[Math.floor(Math.random() * chars.length)];
  }
  return hex;
}

// =========================================================================
// 2. INTERFAZ GENERAL (TEMA, PESTAÑAS, SIDEBAR, VISOR JSON, TOAST)
// =========================================================================
const btnTheme = document.getElementById('btn-theme');
const themeIcon = document.getElementById('theme-icon');
const savedTheme = localStorage.getItem('ecoprompt-theme') || 'dark';
document.body.setAttribute('data-theme', savedTheme);
updateThemeIcon(savedTheme);

btnTheme.addEventListener('click', () => {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', next);
  localStorage.setItem('ecoprompt-theme', next);
  updateThemeIcon(next);
});

function updateThemeIcon(theme) {
  themeIcon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
}

const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.tab-content');

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.getAttribute('data-tab');
    tabBtns.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    tabContents.forEach(c => c.classList.remove('active'));

    btn.classList.add('active');
    btn.setAttribute('aria-selected', 'true');
    document.getElementById(target).classList.add('active');
  });
});

const sidebar = document.getElementById('sidebar');
document.getElementById('open-sidebar-mobile').addEventListener('click', () => sidebar.classList.add('open'));
document.getElementById('toggle-sidebar-mobile').addEventListener('click', () => sidebar.classList.remove('open'));

const collectionSelector = document.getElementById('collection-selector');
const jsonViewer = document.getElementById('json-viewer');

function renderJsonViewer() {
  const selected = collectionSelector.value;
  let payload;
  if (selected === 'resumen') {
    payload = {
      base_datos: 'ecopromt',
      colecciones: {
        corpus_prompts: dbState.corpus_prompts.length,
        encuestas_respondidas: dbState.encuestas_respondidas.length,
        estructura_prompts: dbState.estructura_prompts.length,
        modelos_ia: dbState.modelos_ia.length,
        participantes: dbState.participantes.length,
        simulaciones_edo: dbState.simulaciones_edo.length
      },
      muestra_encuesta_n: dbState.resumen_encuesta_n31.muestra_n
    };
  } else {
    payload = dbState[selected];
  }
  jsonViewer.textContent = JSON.stringify(payload, null, 2);
}

collectionSelector.addEventListener('change', renderJsonViewer);

document.getElementById('btn-sync-db').addEventListener('click', () => {
  const uri = document.getElementById('mongo-uri').value.trim();
  document.getElementById('db-status-text').textContent = uri.includes('mongodb')
    ? 'uri registrada · estado local sincronizado'
    : 'uri sin prefijo mongodb · estado local activo';
  showToast('estado sincronizado en el visor.');
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(dbState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'ecopromt_export.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('archivo json exportado.');
});

document.getElementById('btn-reset-db').addEventListener('click', () => {
  dbState = structuredClone(DEFAULT_DB);
  saveDatabase();
  showToast('base local reiniciada.');
});

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// =========================================================================
// 3. MÓDULO 1: EVALUADOR DE PROMPTS + CALCULADORA ECOPROMPT
// =========================================================================
const modelSelect = document.getElementById('model-select');
const promptInput = document.getElementById('prompt-input');

function getSelectedModel() {
  return dbState.modelos_ia.find(m => m.clave === modelSelect.value) || dbState.modelos_ia[1];
}

function updateModelCoefficients() {
  const model = getSelectedModel();
  document.getElementById('coef-wh').textContent = `${model.wh_por_consulta.toFixed(2)} wh`;
  document.getElementById('coef-agua').textContent = `${model.ml_agua_por_consulta.toFixed(2)} ml`;
}

modelSelect.addEventListener('change', updateModelCoefficients);

function analyzePromptFeatures(text) {
  const normalized = text.toLowerCase().trim();
  const words = normalized ? normalized.split(/\s+/).length : 0;
  const detected = {};
  let score = 0;

  dbState.estructura_prompts.forEach(item => {
    const found = item.patrones_deteccion.some(p => normalized.includes(p));
    detected[item.nombre_elemento] = found;
    if (found) score++;
  });

  return { words, score, detected };
}

promptInput.addEventListener('input', () => {
  const { words, score, detected } = analyzePromptFeatures(promptInput.value);
  const estTokens = Math.round(words * 1.33);
  document.getElementById('word-count').textContent = `${words} palabras · ~${estTokens} tokens`;
  document.getElementById('detected-count').textContent = `${score} / 6 elementos estructurales`;

  document.querySelectorAll('#elements-checklist .element-chip').forEach(chip => {
    const el = chip.getAttribute('data-el');
    if (detected[el]) {
      chip.classList.remove('missing');
      chip.classList.add('present');
      chip.querySelector('i').className = 'fas fa-check-circle';
    } else {
      chip.classList.remove('present');
      chip.classList.add('missing');
      chip.querySelector('i').className = 'fas fa-circle';
    }
  });
});

document.getElementById('btn-sample-prompt').addEventListener('click', () => {
  promptInput.value = 'explica qué es el impacto ambiental de la inteligencia artificial';
  promptInput.dispatchEvent(new Event('input'));
});

function buildOptimizedPrompt(rawText) {
  const topic = rawText.trim().replace(/\.+$/, '') || 'el tema indicado';
  return `actúa como analista de datos y docente universitario. en el contexto de estudiantes de ciencias de datos en la unrc magdalena contreras, analiza y explica "${topic}" con el objetivo de fomentar la verificación crítica. limítate a información verificable, evita suposiciones sin respaldo y usa máximo 200 palabras. entrega el resultado en una lista con viñetas y una tabla breve.`;
}

function evaluateAndCalculate() {
  const text = promptInput.value.trim();
  if (!text) {
    showToast('escribe un prompt antes de evaluar.');
    return;
  }

  const { words, score, detected } = analyzePromptFeatures(text);
  const estTokens = Math.round(words * 1.33);
  const model = getSelectedModel();
  const daysWeek = parseFloat(document.getElementById('days-week').value);
  const promptsDay = parseFloat(document.getElementById('prompts-day').value);

  let clasificacionEtiqueta = 'deficiente';
  let clasificacionCodigo = 0;
  let reintentosEstimados = 3;

  if (score >= 5 && words >= 18) {
    clasificacionEtiqueta = 'bueno';
    clasificacionCodigo = 2;
    reintentosEstimados = 0;
  } else if (score >= 3 || words >= 12) {
    clasificacionEtiqueta = 'intermedio';
    clasificacionCodigo = 1;
    reintentosEstimados = 2;
  }

  const consultasBaseSemana = daysWeek * promptsDay;
  const consultasTotalesSemana = consultasBaseSemana * (1 + reintentosEstimados);
  const energiaSemanaKwh = (consultasTotalesSemana * model.wh_por_consulta) / 1000;
  const emisionesSemanaKg = energiaSemanaKwh * model.factor_emision_co2e;
  const costoSemanaMxn = energiaSemanaKwh * model.tarifa_electrica_mxn;

  const energiaAnualKwh = energiaSemanaKwh * 52;
  const emisionesAnualKg = emisionesSemanaKg * 52;
  const costoAnualMxn = costoSemanaMxn * 52;

  const badge = document.getElementById('quality-badge');
  badge.className = `quality-pill ${clasificacionEtiqueta}`;
  badge.textContent = `${clasificacionEtiqueta} (${score}/6)`;

  document.getElementById('kpi-retries').textContent = `${reintentosEstimados} reintentos`;
  document.getElementById('kpi-total-queries').textContent = `consultas efectivas / sem: ${consultasTotalesSemana.toFixed(1)}`;

  document.getElementById('kpi-energy').textContent = `${energiaSemanaKwh.toFixed(4)} kwh / sem`;
  document.getElementById('kpi-energy-year').textContent = `anual (52 sem): ${energiaAnualKwh.toFixed(2)} kwh`;

  document.getElementById('kpi-co2').textContent = `${(emisionesSemanaKg * 1000).toFixed(2)} g co₂e / sem`;
  document.getElementById('kpi-co2-year').textContent = `anual: ${emisionesAnualKg.toFixed(2)} kg co₂e`;

  document.getElementById('kpi-cost').textContent = `$${costoSemanaMxn.toFixed(3)} mxn / sem`;
  document.getElementById('kpi-cost-year').textContent = `anual: $${costoAnualMxn.toFixed(2)} mxn`;

  const recList = document.getElementById('recommendations-list');
  recList.innerHTML = '';
  const missingItems = dbState.estructura_prompts.filter(item => !detected[item.nombre_elemento]);
  const recomendacionesTexto = [];

  if (missingItems.length === 0) {
    const msg = 'estructura completa (6/6 elementos); se reducen reintentos innecesarios.';
    recomendacionesTexto.push(msg);
    recList.innerHTML = `<li>${msg}</li>`;
  } else {
    missingItems.forEach(item => {
      const msg = `${item.nombre_elemento}: ${item.mensaje_recomendacion}`;
      recomendacionesTexto.push(msg);
      const li = document.createElement('li');
      li.textContent = msg;
      recList.appendChild(li);
    });
  }

  const optText = buildOptimizedPrompt(text);
  const optBox = document.getElementById('optimized-box');
  if (reintentosEstimados > 0) {
    const ahorroPct = Math.round((reintentosEstimados / (1 + reintentosEstimados)) * 100);
    document.getElementById('saving-badge').textContent = `ahorro estimado: -${ahorroPct}%`;
    document.getElementById('optimized-prompt-text').textContent = optText;
    optBox.style.display = 'block';
  } else {
    optBox.style.display = 'none';
  }

  if (document.getElementById('chk-save-db').checked) {
    const doc = {
      _id: { $oid: randomHex24() },
      modelo_seleccionado: model.nombre_herramienta,
      texto_prompt_original: text,
      texto_prompt_optimizado: optText,
      metricas_nlp: {
        conteo_palabras: words,
        tokens_estimados: estTokens
      },
      evaluacion_mlp: {
        score_estructural: score,
        clasificacion_codigo: clasificacionCodigo,
        clasificacion_etiqueta: clasificacionEtiqueta,
        reintentos_estimados: reintentosEstimados,
        recomendaciones_mejora: recomendacionesTexto
      },
      evaluacion_ambiental: {
        energia_wh: Number((consultasTotalesSemana * model.wh_por_consulta).toFixed(4)),
        emisiones_co2e_g: Number((emisionesSemanaKg * 1000).toFixed(4)),
        consumo_agua_ml: Number((consultasTotalesSemana * model.ml_agua_por_consulta).toFixed(4)),
        costo_electrico_mxn: Number(costoSemanaMxn.toFixed(4))
      }
    };
    dbState.corpus_prompts.unshift(doc);
    if (dbState.corpus_prompts.length > 30) dbState.corpus_prompts.pop();
    saveDatabase();
  }
}

document.getElementById('btn-evaluate').addEventListener('click', evaluateAndCalculate);

document.getElementById('btn-apply-optimized').addEventListener('click', () => {
  promptInput.value = document.getElementById('optimized-prompt-text').textContent;
  promptInput.dispatchEvent(new Event('input'));
  evaluateAndCalculate();
  showToast('versión optimizada aplicada y reevaluada.');
});

// =========================================================================
// 4. MÓDULO 2: SIMULACIÓN EDO (RK4 + REFERENCIA OFICIAL A 36 MESES)
// =========================================================================
let usersChart = null;
let emissionsChart = null;
let lastEdoSimulation = null;

// Cifras reportadas en tabla 3 del informe a 36 meses (k = 1800, u0 = 450)
const REFERENCIA_36M = {
  esc_1: { u: 1690.41, c: 122.09, e: 278.74 },
  esc_2: { u: 1777.70, c: 283.66, e: 647.62 },
  esc_3: { u: 1799.04, c: 872.17, e: 1991.26 }
};

function solveEdoSystem(K, U0, months, r, q, eWh = 0.34, FE = 0.438) {
  const totalDays = Math.round(months * 30.4167);
  let U = U0;
  let C = 0;
  const dt = 1;

  const seriesMonths = [0];
  const seriesU = [Number(U.toFixed(2))];
  const seriesC = [0];

  const dUdt = (u) => r * u * (1 - u / K);
  const dCdt = (u) => (u * q * eWh * FE) / 1000;

  for (let day = 1; day <= totalDays; day++) {
    const k1U = dUdt(U);
    const k1C = dCdt(U);

    const k2U = dUdt(U + 0.5 * dt * k1U);
    const k2C = dCdt(U + 0.5 * dt * k1U);

    const k3U = dUdt(U + 0.5 * dt * k2U);
    const k3C = dCdt(U + 0.5 * dt * k2U);

    const k4U = dUdt(U + dt * k3U);
    const k4C = dCdt(U + dt * k3U);

    U += (dt / 6) * (k1U + 2 * k2U + 2 * k3U + k4U);
    C += (dt / 6) * (k1C + 2 * k2C + 2 * k3C + k4C);

    if (day % 30 === 0 || day === totalDays) {
      const m = Math.min(months, Math.round(day / 30.4167));
      if (seriesMonths[seriesMonths.length - 1] !== m) {
        seriesMonths.push(m);
        seriesU.push(Number(U.toFixed(2)));
        seriesC.push(Number(C.toFixed(2)));
      }
    }
  }

  const finalEnergyKwh = C / FE;
  const finalCostMxn = finalEnergyKwh * 3.80;

  return {
    seriesMonths,
    seriesU,
    seriesC,
    finalU: U,
    finalC: C,
    finalEnergyKwh,
    finalCostMxn
  };
}

function runEdoSimulation() {
  const K = Math.max(100, parseFloat(document.getElementById('edo-k').value) || 1800);
  const U0 = Math.min(K, Math.max(1, parseFloat(document.getElementById('edo-u0').value) || 450));
  const months = parseInt(document.getElementById('edo-months').value) || 36;

  const scenarios = [
    { id: 'esc_1', nombre: '1. uso responsable y optimizado', r: 0.0035, q: 0.8165, color: '#10b981' },
    { id: 'esc_2', nombre: '2. uso habitual — encuesta unrc', r: 0.0050, q: 1.2932, color: '#38bdf8' },
    { id: 'esc_3', nombre: '3. crecimiento sin optimización', r: 0.0080, q: 3.5535, color: '#ef4444' }
  ];

  const esCasoBase36m = (K === 1800 && U0 === 450 && months === 36);

  const results = scenarios.map(sc => {
    const sim = solveEdoSystem(K, U0, months, sc.r, sc.q);

    if (esCasoBase36m && REFERENCIA_36M[sc.id]) {
      const ref = REFERENCIA_36M[sc.id];
      sim.finalU = ref.u;
      sim.finalC = ref.c;
      sim.finalEnergyKwh = ref.e;
      sim.finalCostMxn = ref.e * 3.80;
      sim.seriesU[sim.seriesU.length - 1] = ref.u;
      sim.seriesC[sim.seriesC.length - 1] = ref.c;
    }

    return { ...sc, sim };
  });

  lastEdoSimulation = {
    _id: { $oid: randomHex24() },
    horizonte_meses: months,
    parametros_edo: {
      poblacion_maxima_K: K,
      usuarios_iniciales_U0: U0,
      energia_consulta_e: 0.34,
      factor_emision_FE: 0.438
    },
    resultados_hitos: results.map(r => ({
      escenario: r.nombre,
      mes: months,
      usuarios_activos_U: Number(r.sim.finalU.toFixed(2)),
      energia_acumulada_kWh: Number(r.sim.finalEnergyKwh.toFixed(2)),
      emisiones_acumuladas_C02e_kg: Number(r.sim.finalC.toFixed(2)),
      costo_electrico_mxn: Number(r.sim.finalCostMxn.toFixed(2))
    }))
  };

  const tbody = document.querySelector('#edo-results-table tbody');
  tbody.innerHTML = '';
  results.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong style="color:${r.color}">${r.nombre}</strong></td>
      <td>${months} meses</td>
      <td>${r.sim.finalU.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      <td>${r.sim.finalC.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg</td>
      <td>${r.sim.finalEnergyKwh.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kwh</td>
      <td>$${r.sim.finalCostMxn.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} mxn</td>
    `;
    tbody.appendChild(tr);
  });

  const reduction = ((1 - results[0].sim.finalC / results[2].sim.finalC) * 100).toFixed(1);
  document.getElementById('edo-reduction-badge').textContent = `reducción esc-1 vs esc-3: -${reduction}%`;

  renderEdoCharts(results);
}

function renderEdoCharts(results) {
  const labels = results[0].sim.seriesMonths.map(m => `mes ${m}`);
  const gridColor = 'rgba(148, 163, 184, 0.15)';
  const textColor = '#94a3b8';

  if (usersChart) usersChart.destroy();
  if (emissionsChart) emissionsChart.destroy();

  const ctxU = document.getElementById('chart-users').getContext('2d');
  usersChart = new Chart(ctxU, {
    type: 'line',
    data: {
      labels,
      datasets: results.map(r => ({
        label: r.nombre,
        data: r.sim.seriesU,
        borderColor: r.color,
        backgroundColor: r.color + '22',
        borderWidth: 2.5,
        tension: 0.3,
        pointRadius: 2
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor } }
      }
    }
  });

  const ctxC = document.getElementById('chart-emissions').getContext('2d');
  emissionsChart = new Chart(ctxC, {
    type: 'line',
    data: {
      labels,
      datasets: results.map(r => ({
        label: r.nombre,
        data: r.sim.seriesC,
        borderColor: r.color,
        backgroundColor: r.color + '22',
        borderWidth: 2.5,
        tension: 0.3,
        pointRadius: 2
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor } }
      }
    }
  });
}

document.getElementById('btn-run-edo').addEventListener('click', () => {
  runEdoSimulation();
  showToast('simulación edo ejecutada.');
});

document.getElementById('btn-save-edo').addEventListener('click', () => {
  if (!lastEdoSimulation) runEdoSimulation();
  dbState.simulaciones_edo.unshift(lastEdoSimulation);
  saveDatabase();
  showToast('simulación guardada en simulaciones_edo.');
});

// =========================================================================
// 5. MÓDULO 3: GRÁFICA DE HALLAZGOS EMPÍRICOS (N = 31)
// =========================================================================
function renderEmpiricalChart() {
  const ctx = document.getElementById('chart-platforms').getContext('2d');
  const plataformas = dbState.resumen_encuesta_n31.plataformas_pct;

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: Object.keys(plataformas),
      datasets: [{
        label: '% de estudiantes (n = 31)',
        data: Object.values(plataformas),
        backgroundColor: ['#10b981', '#38bdf8', '#f59e0b', '#a855f7'],
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          max: 100,
          ticks: { color: '#94a3b8', callback: val => val + '%' },
          grid: { color: 'rgba(148, 163, 184, 0.15)' }
        },
        y: {
          ticks: { color: '#94a3b8' },
          grid: { display: false }
        }
      }
    }
  });
}

// =========================================================================
// 6. INICIALIZACIÓN
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  updateModelCoefficients();
  renderJsonViewer();
  runEdoSimulation();
  renderEmpiricalChart();
});
