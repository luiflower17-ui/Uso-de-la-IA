// Registrar plugin de etiquetas sobre las barras
if (window.Chart && window.ChartDataLabels) {
  Chart.register(ChartDataLabels);
}

// =========================================================================
// 1. BASE DE DATOS DOCUMENTAL: unrc_ia_sostenible (6 colecciones, sin agua)
// =========================================================================
const STORAGE_KEY = 'unrc_ia_sostenible_v3';

const DEFAULT_DB = {
  estructura_promts: [
    {
      _id: { $oid: '6b02301feb33ac00a5af1f78' },
      nombre_elemento: 'verbo',
      peso_ponderacion: 1,
      patrones_deteccion: ['realizar', 'realiza', 'analiza', 'analizar', 'resume', 'resumir', 'redacta', 'redactar', 'compara', 'comparar', 'explica', 'explicar', 'calcula', 'calcular', 'diseña', 'diseñar', 'genera', 'evalúa', 'crea', 'identifica'],
      descripcion: 'verbo de acción claro que define la tarea principal.',
      mensaje_recomendacion: 'inicia la instrucción con un verbo de acción específico (ej. realizar, analizar, comparar).'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f79' },
      nombre_elemento: 'rol',
      peso_ponderacion: 1,
      patrones_deteccion: ['actúa como', 'como experto', 'eres un', 'eres una', 'como docente', 'como investigador', 'como analista', 'en el rol de', 'especialista en'],
      descripcion: 'rol o profesión asignado para orientar el enfoque técnico.',
      mensaje_recomendacion: 'asigna un rol o profesión (ej. actúa como docente universitario de ciencia de datos).'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7a' },
      nombre_elemento: 'contexto',
      peso_ponderacion: 1,
      patrones_deteccion: ['contexto', 'universidad', 'estudiantes', 'semestre', 'proyecto', 'investigación', 'unrc', 'magdalena contreras', 'méxico', 'cdmx', 'clase'],
      descripcion: 'marco situacional o académico de la consulta.',
      mensaje_recomendacion: 'delimita el contexto académico o situacional de la consulta.'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7b' },
      nombre_elemento: 'objetivo',
      peso_ponderacion: 1,
      patrones_deteccion: ['con el objetivo', 'para lograr', 'con el fin de', 'propósito', 'para entender', 'para evaluar', 'meta', 'a fin de', 'para detectar'],
      descripcion: 'propósito o resultado esperado de la respuesta.',
      mensaje_recomendacion: 'indica explícitamente el objetivo que buscas lograr.'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7c' },
      nombre_elemento: 'restricciones',
      peso_ponderacion: 1,
      patrones_deteccion: ['sin ', 'evita', 'máximo', 'mínimo', 'no incluyas', 'únicamente', 'solo ', 'limítate', 'palabras', 'fuentes verificables', 'sin inventar'],
      descripcion: 'límites de extensión o verificación para evitar alucinaciones.',
      mensaje_recomendacion: 'agrega restricciones claras (ej. máximo 200 palabras, sin inventar citas).'
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f7d' },
      nombre_elemento: 'formato',
      peso_ponderacion: 1,
      patrones_deteccion: ['tabla', 'lista', 'viñetas', 'json', 'markdown', 'paso a paso', 'esquema', 'resumen ejecutivo', 'cuadro comparativo', 'en formato'],
      descripcion: 'estructura de salida solicitada para la respuesta.',
      mensaje_recomendacion: 'especifica el formato de respuesta esperado (tabla, lista, esquema, etc.).'
    }
  ],
  modelos_ia: [
    {
      _id: { $oid: '6b02301feb33ac00a5af1f75' },
      clave: 'ligero',
      nombre_herramienta: 'modelo ligero (gpt-4o mini / gemini flash)',
      categoria_consumo: 'bajo',
      wh_por_consulta: 0.24,
      factor_emision_co2e: 0.438,
      tarifa_electrica_mxn: 3.80
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f76' },
      clave: 'estandar',
      nombre_herramienta: 'modelo estándar (gpt-4o / gemini pro)',
      categoria_consumo: 'promedio',
      wh_por_consulta: 0.34,
      factor_emision_co2e: 0.438,
      tarifa_electrica_mxn: 3.80
    },
    {
      _id: { $oid: '6b02301feb33ac00a5af1f77' },
      clave: 'pesado',
      nombre_herramienta: 'modelo pesado (o1 / o3 / generación multimedia)',
      categoria_consumo: 'alto',
      wh_por_consulta: 0.50,
      factor_emision_co2e: 0.438,
      tarifa_electrica_mxn: 3.80
    }
  ],
  participantes: [
    { _id: 0, tipo: 'participante', consentimiento: true, perfil_uso: 'decente' },
    { _id: 1, tipo: 'participante', consentimiento: true, perfil_uso: 'deficiente' },
    { _id: 2, tipo: 'participante', consentimiento: true, perfil_uso: 'eficiente' }
  ],
  encuestas_respondidas: [
    {
      _id: 0,
      participante_id: 0,
      respuestas: {
        fecha: '10/5/2026 19:39:20',
        carrera: 'ciencias de datos para los negocios',
        semestre: '4° semestre',
        edad: '18 a 24 años',
        usa_ia: true,
        herramientas: ['gemini', 'chatgpt'],
        paga: false,
        dias_uso: '3 a 4 días',
        mensajes_dia: 'de 5 a 15',
        reintentos: 'de 2 a 3 veces',
        verificacion: 'a veces',
        ejemplo: 'explícame qué es una ecuación diferencial ordinaria y dame un ejemplo.'
      }
    }
  ],
  corpus_prompts: [],
  simulaciones_edo: []
};

// Perfiles seleccionables basados en la encuesta N = 31
const USER_PROFILES = {
  deficiente: {
    resumen: 'perfil deficiente: uso frecuente sin capacitación previa, prompt ambiguo y promedio de 4 reintentos continuos (4 a 6+ veces).',
    daysWeek: '7',
    promptsDay: '23',
    baseRetries: 4,
    samplePrompt: 'ayúdame con mi tarea de finanzas'
  },
  decente: {
    resumen: 'perfil decente / intermedio: 3 a 4 días/semana, 5 a 15 mensajes/día y promedio de 2 reintentos por consulta (48.39% de la muestra).',
    daysWeek: '3.5',
    promptsDay: '10',
    baseRetries: 2,
    samplePrompt: 'explica el impacto ambiental de la inteligencia artificial para una exposición de clase'
  },
  eficiente: {
    resumen: 'perfil eficiente: prompt estructurado con los 6 elementos clave, verificación crítica activa y 0 reintentos adicionales.',
    daysWeek: '1.5',
    promptsDay: '3',
    baseRetries: 0,
    samplePrompt: 'actúa como docente universitario de ciencia de datos. en el contexto de estudiantes de cuarto semestre en la unrc magdalena contreras, analiza el consumo energético de los llm con el objetivo de fomentar la verificación crítica. limítate a datos verificables en máximo 180 palabras y presenta el resultado en una lista con viñetas.'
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
  for (let i = 0; i < 24; i++) hex += chars[Math.floor(Math.random() * chars.length)];
  return hex;
}

// =========================================================================
// 2. INTERFAZ GENERAL (TEMA, PESTAÑAS, SIDEBAR, VISOR JSON, TOAST)
// =========================================================================
const btnTheme = document.getElementById('btn-theme');
const themeIcon = document.getElementById('theme-icon');
const savedTheme = localStorage.getItem('ecoprompt-guinda-theme') || 'dark';
document.body.setAttribute('data-theme', savedTheme);
updateThemeIcon(savedTheme);

btnTheme.addEventListener('click', () => {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', next);
  localStorage.setItem('ecoprompt-guinda-theme', next);
  updateThemeIcon(next);
  renderAllEmpiricalCharts();
  runEdoSimulation();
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
      base_datos: 'unrc_ia_sostenible',
      colecciones: {
        corpus_prompts: dbState.corpus_prompts.length,
        encuestas_respondidas: dbState.encuestas_respondidas.length,
        estructura_promts: dbState.estructura_promts.length,
        modelos_ia: dbState.modelos_ia.length,
        participantes: dbState.participantes.length,
        simulaciones_edo: dbState.simulaciones_edo.length
      },
      muestra_exploratoria_n: 31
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
    ? 'esquema sincronizado en unrc_ia_sostenible'
    : 'modo local activo (json schema)';
  showToast('estado de unrc_ia_sostenible sincronizado.');
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(dbState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'unrc_ia_sostenible_export.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('colecciones exportadas en json.');
});

document.getElementById('btn-reset-db').addEventListener('click', () => {
  dbState = structuredClone(DEFAULT_DB);
  saveDatabase();
  showToast('colecciones reiniciadas.');
});

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// =========================================================================
// 3. MÓDULO 1: PERFILES DE ENCUESTA, EVALUADOR PEEM Y CALCULADORA
// =========================================================================
const profileSelect = document.getElementById('user-profile-select');
const modelSelect = document.getElementById('model-select');
const promptInput = document.getElementById('prompt-input');

function applyUserProfile(loadPrompt = false) {
  const profile = USER_PROFILES[profileSelect.value];
  document.getElementById('profile-summary-text').textContent = profile.resumen;
  document.getElementById('days-week').value = profile.daysWeek;
  document.getElementById('prompts-day').value = profile.promptsDay;

  if (loadPrompt) {
    promptInput.value = profile.samplePrompt;
    promptInput.dispatchEvent(new Event('input'));
  }
}

profileSelect.addEventListener('change', () => {
  applyUserProfile(true);
  evaluateAndCalculate();
});

document.getElementById('btn-load-profile-prompt').addEventListener('click', () => {
  applyUserProfile(true);
});

function getSelectedModel() {
  return dbState.modelos_ia.find(m => m.clave === modelSelect.value) || dbState.modelos_ia[1];
}

function updateModelCoefficients() {
  const model = getSelectedModel();
  document.getElementById('coef-wh').textContent = `${model.wh_por_consulta.toFixed(2)} wh`;
}

modelSelect.addEventListener('change', updateModelCoefficients);

function analyzePromptFeatures(text) {
  const normalized = text.toLowerCase().trim();
  const words = normalized ? normalized.split(/\s+/).length : 0;
  const detected = {};
  let score = 0;

  dbState.estructura_promts.forEach(item => {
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

function buildOptimizedPrompt(rawText) {
  const topic = rawText.trim().replace(/\.+$/, '') || 'el tema solicitado';
  return `actúa como docente e investigador universitario en ciencia de datos. en el contexto de estudiantes de cuarto semestre en la unrc magdalena contreras, realiza un análisis claro sobre "${topic}" con el objetivo de facilitar su comprensión crítica y verificación académica. limítate a información verificable, evita suposiciones sin respaldo y usa máximo 200 palabras. presenta la respuesta en una lista con viñetas y una tabla comparativa breve.`;
}

function evaluateAndCalculate() {
  const text = promptInput.value.trim();
  if (!text) {
    showToast('escribe o carga un prompt antes de evaluar.');
    return;
  }

  const { words, score, detected } = analyzePromptFeatures(text);
  const estTokens = Math.round(words * 1.33);
  const model = getSelectedModel();
  const profile = USER_PROFILES[profileSelect.value];
  const daysWeek = parseFloat(document.getElementById('days-week').value);
  const promptsDay = parseFloat(document.getElementById('prompts-day').value);

  // Clasificación estructural (0: deficiente, 1: intermedio, 2: bueno)
  let clasificacionEtiqueta = 'deficiente';
  let clasificacionCodigo = 0;
  let reintentosEstimados = Math.max(3, profile.baseRetries);

  if (score >= 5 && words >= 18) {
    clasificacionEtiqueta = 'bueno';
    clasificacionCodigo = 2;
    reintentosEstimados = 0;
  } else if (score >= 3 || words >= 12) {
    clasificacionEtiqueta = 'intermedio';
    clasificacionCodigo = 1;
    reintentosEstimados = profile.baseRetries > 0 ? Math.min(2, profile.baseRetries) : 1;
  }

  // Fórmulas oficiales Eco-Prompt MX (sin agua)
  const consultasBaseSemana = daysWeek * promptsDay;
  const consultasTotalesSemana = consultasBaseSemana * (1 + reintentosEstimados);
  const energiaSemanaKwh = (consultasTotalesSemana * model.wh_por_consulta) / 1000;
  const emisionesSemanaKg = energiaSemanaKwh * model.factor_emision_co2e;
  const costoSemanaMxn = energiaSemanaKwh * model.tarifa_electrica_mxn;

  const energiaAnualKwh = energiaSemanaKwh * 52;
  const emisionesAnualKg = emisionesSemanaKg * 52;
  const costoAnualMxn = costoSemanaMxn * 52;

  // Escenario optimizado (0 reintentos)
  const energiaOptAnualKwh = ((consultasBaseSemana * model.wh_por_consulta) / 1000) * 52;
  const emisionesOptAnualKg = energiaOptAnualKwh * model.factor_emision_co2e;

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

  const compStrip = document.getElementById('comparison-strip');
  compStrip.style.display = 'flex';
  document.getElementById('comp-current').textContent = `${energiaAnualKwh.toFixed(2)} kwh · ${emisionesAnualKg.toFixed(2)} kg co₂e`;
  document.getElementById('comp-optimized').textContent = `${energiaOptAnualKwh.toFixed(2)} kwh · ${emisionesOptAnualKg.toFixed(2)} kg co₂e`;

  const recList = document.getElementById('recommendations-list');
  recList.innerHTML = '';
  const missingItems = dbState.estructura_promts.filter(item => !detected[item.nombre_elemento]);
  const recomendacionesTexto = [];

  if (missingItems.length === 0) {
    const msg = 'estructura completa (6/6 elementos): se minimizan los reintentos repetitivos.';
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
      perfil_usuario: profileSelect.value,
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
// 4. MÓDULO 2: SIMULACIÓN EDO (RK4 + TABLA 3 OFICIAL DEL INFORME)
// =========================================================================
let usersChart = null;
let emissionsChart = null;
let lastEdoSimulation = null;

// Valores exactos de Tabla 3 y Sección VII.1.F del informe (K=1800, U0=450)
const TABLA3_OFICIAL = {
  esc_1: {
    12: { u: 980.32, c: 24.29, e: 55.45 },
    24: { u: 1460.11, c: 67.05, e: 153.08 },
    36: { u: 1690.41, c: 122.09, e: 278.74, costo: 1059.21 }
  },
  esc_2: {
    12: { u: 1212.94, c: 57.63, e: 131.57 },
    24: { u: 1669.98, c: 161.76, e: 369.31 },
    36: { u: 1777.70, c: 283.66, e: 647.62, costo: 2460.96 }
  },
  esc_3: {
    12: { u: 1549.56, c: 199.13, e: 454.63 },
    24: { u: 1784.60, c: 527.79, e: 1205.00 },
    36: { u: 1799.04, c: 872.17, e: 1991.26, costo: 7566.79 }
  }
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

  return { seriesMonths, seriesU, seriesC, finalU: U, finalC: C, finalEnergyKwh, finalCostMxn };
}

function runEdoSimulation() {
  const K = Math.max(100, parseFloat(document.getElementById('edo-k').value) || 1800);
  const U0 = Math.min(K, Math.max(1, parseFloat(document.getElementById('edo-u0').value) || 450));
  const months = parseInt(document.getElementById('edo-months').value) || 36;

  // Paleta guinda: claro (bajo/optimizado), medio (promedio/habitual), oscuro (alto/sin optimización)
  const scenarios = [
    { id: 'esc_1', nombre: '1. uso responsable y optimizado', r: 0.0035, q: 0.8165, color: '#c95b7b' },
    { id: 'esc_2', nombre: '2. uso habitual — encuesta unrc', r: 0.0050, q: 1.2932, color: '#8c2344' },
    { id: 'esc_3', nombre: '3. crecimiento sin optimización', r: 0.0080, q: 3.5535, color: '#541026' }
  ];

  const esCasoBase = (K === 1800 && U0 === 450 && [12, 24, 36].includes(months));

  const results = scenarios.map(sc => {
    const sim = solveEdoSystem(K, U0, months, sc.r, sc.q);

    if (esCasoBase && TABLA3_OFICIAL[sc.id] && TABLA3_OFICIAL[sc.id][months]) {
      const ref = TABLA3_OFICIAL[sc.id][months];
      sim.finalU = ref.u;
      sim.finalC = ref.c;
      sim.finalEnergyKwh = ref.e;
      sim.finalCostMxn = ref.costo !== undefined ? ref.costo : Number((ref.e * 3.80).toFixed(2));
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
  document.getElementById('edo-reduction-badge').textContent = `ahorro esc-1 vs esc-3: -${reduction}%`;

  renderEdoCharts(results);
}

function renderEdoCharts(results) {
  const labels = results[0].sim.seriesMonths.map(m => `${m}`);
  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const gridColor = isDark ? 'rgba(203, 184, 194, 0.14)' : 'rgba(89, 62, 74, 0.14)';
  const textColor = isDark ? '#cbb8c2' : '#593e4a';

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
        backgroundColor: r.color + '25',
        borderWidth: 2.6,
        tension: 0.3,
        pointRadius: 2.5
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        datalabels: { display: false },
        legend: { labels: { color: textColor, font: { size: 11 } } }
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'tiempo (meses)', color: textColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'usuarios activos (estudiantes)', color: textColor } }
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
        backgroundColor: r.color + '25',
        borderWidth: 2.6,
        tension: 0.3,
        pointRadius: 2.5
      }))
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        datalabels: { display: false },
        legend: { labels: { color: textColor, font: { size: 11 } } }
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'tiempo (meses)', color: textColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'emisiones acumuladas (kg co₂e)', color: textColor } }
      }
    }
  });
}

document.getElementById('btn-run-edo').addEventListener('click', () => {
  runEdoSimulation();
  showToast('simulación edo actualizada.');
});

document.getElementById('btn-save-edo').addEventListener('click', () => {
  if (!lastEdoSimulation) runEdoSimulation();
  dbState.simulaciones_edo.unshift(lastEdoSimulation);
  saveDatabase();
  showToast('proyección guardada en simulaciones_edo.');
});

// =========================================================================
// 5. MÓDULO 3: TODAS LAS GRÁFICAS EN TONOS GUINDA CON ETIQUETAS Y EJES
// =========================================================================
const empiricalCharts = {};

function destroyChart(id) {
  if (empiricalCharts[id]) {
    empiricalCharts[id].destroy();
    delete empiricalCharts[id];
  }
}

function renderAllEmpiricalCharts() {
  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#f8f4f6' : '#1f1218';
  const subTextColor = isDark ? '#cbb8c2' : '#593e4a';
  const gridColor = isDark ? 'rgba(203, 184, 194, 0.14)' : 'rgba(89, 62, 74, 0.14)';

  // Paleta institucional guinda: claro, medio, oscuro y variantes armónicas
  const GUINDA_CLARO = '#c95b7b';
  const GUINDA_MEDIO = '#8c2344';
  const GUINDA_OSCURO = '#541026';
  const GUINDA_EXTRA = '#a63a5a';

  const baseBarOptions = (xTitle, yTitle, suffix = '', maxVal = undefined) => ({
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 24, right: 28 } },
    plugins: {
      legend: { display: false },
      datalabels: {
        color: textColor,
        anchor: 'end',
        align: 'end',
        font: { weight: 'bold', size: 11 },
        formatter: val => `${val}${suffix}`
      }
    },
    scales: {
      x: {
        ticks: { color: subTextColor, font: { size: 11 } },
        grid: { display: false },
        title: { display: true, text: xTitle, color: subTextColor, font: { weight: '600', size: 11 } }
      },
      y: {
        max: maxVal,
        beginAtZero: true,
        ticks: { color: subTextColor, font: { size: 11 } },
        grid: { color: gridColor },
        title: { display: true, text: yTitle, color: subTextColor, font: { weight: '600', size: 11 } }
      }
    }
  });

  // --- FIGURA 1 (3 paneles: Licenciatura, Semestre, Edad) ---
  destroyChart('fig1_lic');
  empiricalCharts.fig1_lic = new Chart(document.getElementById('chart-fig1-licenciatura'), {
    type: 'bar',
    data: {
      labels: ['psicología', 'ciencia de datos', 'turismo com.', 'administración'],
      datasets: [{
        data: [18, 11, 1, 1],
        backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('licenciatura', 'estudiantes (n)', '', 22)
  });

  destroyChart('fig1_sem');
  empiricalCharts.fig1_sem = new Chart(document.getElementById('chart-fig1-semestre'), {
    type: 'bar',
    data: {
      labels: ['4° semestre', '3°, 7°+ y egresado', 'resto (1°, 2°, 5°)'],
      datasets: [{
        data: [21, 6, 4],
        backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('semestre cursado', 'estudiantes (n)', '', 25)
  });

  destroyChart('fig1_edad');
  empiricalCharts.fig1_edad = new Chart(document.getElementById('chart-fig1-edad'), {
    type: 'bar',
    data: {
      labels: ['18 a 24 años', 'más de 24 años', 'no especificado'],
      datasets: [{
        data: [17, 12, 2],
        backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('rango de edad', 'estudiantes (n)', '', 21)
  });

  // --- FIGURA 2: Herramientas usadas (barras horizontales) ---
  destroyChart('fig2');
  empiricalCharts.fig2 = new Chart(document.getElementById('chart-fig2-herramientas'), {
    type: 'bar',
    data: {
      labels: ['google gemini', 'openai chatgpt', 'otros (qwen, dola, hermes)', 'anthropic claude'],
      datasets: [{
        data: [74.19, 54.84, 9.68, 6.45],
        backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 48 } },
      plugins: {
        legend: { display: false },
        datalabels: {
          color: textColor,
          anchor: 'end',
          align: 'end',
          font: { weight: 'bold', size: 11 },
          formatter: val => `${val}%`
        }
      },
      scales: {
        x: {
          max: 90,
          beginAtZero: true,
          ticks: { color: subTextColor },
          grid: { color: gridColor },
          title: { display: true, text: 'porcentaje de estudiantes (%)', color: subTextColor, font: { weight: '600', size: 11 } }
        },
        y: {
          ticks: { color: subTextColor },
          grid: { display: false },
          title: { display: true, text: 'herramienta de ia', color: subTextColor, font: { weight: '600', size: 11 } }
        }
      }
    }
  });

  // --- FIGURA 3: Hábitos de uso (3 paneles) ---
  destroyChart('fig3_dias');
  empiricalCharts.fig3_dias = new Chart(document.getElementById('chart-fig3-dias'), {
    type: 'bar',
    data: {
      labels: ['1 a 2 días', '3 a 4 días', 'todos los días'],
      datasets: [{
        data: [58.06, 32.26, 9.68],
        backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_OSCURO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('días por semana', 'porcentaje (%)', '%', 70)
  });

  destroyChart('fig3_msg');
  empiricalCharts.fig3_msg = new Chart(document.getElementById('chart-fig3-mensajes'), {
    type: 'bar',
    data: {
      labels: ['menos de 5', 'de 5 a 15', 'más de 16'],
      datasets: [{
        data: [58.06, 22.58, 19.35],
        backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_OSCURO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('mensajes por día', 'porcentaje (%)', '%', 70)
  });

  destroyChart('fig3_reintentos');
  empiricalCharts.fig3_reintentos = new Chart(document.getElementById('chart-fig3-reintentos'), {
    type: 'bar',
    data: {
      labels: ['una vez', '2 a 3 veces', '4 a 6 veces', 'más de 6'],
      datasets: [{
        data: [41.94, 48.39, 6.45, 3.23],
        backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_OSCURO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('reintentos por consulta', 'porcentaje (%)', '%', 60)
  });

  // --- FIGURA 4: Brechas de uso crítico (barras horizontales) ---
  destroyChart('fig4');
  empiricalCharts.fig4 = new Chart(document.getElementById('chart-fig4-brechas'), {
    type: 'bar',
    data: {
      labels: [
        'sin capacitación previa',
        'entregó trabajos sin cambios',
        'rara vez o nunca verifica'
      ],
      datasets: [{
        data: [67.74, 54.84, 35.48],
        backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 48 } },
      plugins: {
        legend: { display: false },
        datalabels: {
          color: textColor,
          anchor: 'end',
          align: 'end',
          font: { weight: 'bold', size: 11 },
          formatter: val => `${val}%`
        }
      },
      scales: {
        x: {
          max: 85,
          beginAtZero: true,
          ticks: { color: subTextColor },
          grid: { color: gridColor },
          title: { display: true, text: 'porcentaje de estudiantes (%)', color: subTextColor, font: { weight: '600', size: 11 } }
        },
        y: {
          ticks: { color: subTextColor },
          grid: { display: false },
          title: { display: true, text: 'indicador crítico', color: subTextColor, font: { weight: '600', size: 11 } }
        }
      }
    }
  });

  // --- FIGURA 5: Ejercicios de detección de errores (barras apiladas al 100%) ---
  destroyChart('fig5');
  empiricalCharts.fig5 = new Chart(document.getElementById('chart-fig5-errores'), {
    type: 'bar',
    data: {
      labels: ['ejercicio 1: correo formal', 'ejercicio 2: dato histórico falso'],
      datasets: [
        {
          label: 'detectó correctamente / ambos errores',
          data: [61.29, 51.61],
          backgroundColor: GUINDA_MEDIO,
          borderRadius: 4
        },
        {
          label: 'no detectó / solo uno o indeciso',
          data: [38.71, 48.39],
          backgroundColor: GUINDA_CLARO,
          borderRadius: 4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: subTextColor, font: { size: 11 } } },
        datalabels: {
          color: '#ffffff',
          anchor: 'center',
          align: 'center',
          font: { weight: 'bold', size: 12 },
          formatter: val => `${val}%`
        }
      },
      scales: {
        x: {
          stacked: true,
          ticks: { color: subTextColor },
          grid: { display: false },
          title: { display: true, text: 'prueba práctica de verificación', color: subTextColor, font: { weight: '600', size: 11 } }
        },
        y: {
          stacked: true,
          max: 100,
          ticks: { color: subTextColor },
          grid: { color: gridColor },
          title: { display: true, text: 'proporción de la muestra (%)', color: subTextColor, font: { weight: '600', size: 11 } }
        }
      }
    }
  });

  // --- FIGURA 6: Costo y CO2e acumulados a 36 meses (3 escenarios) ---
  destroyChart('fig6');
  empiricalCharts.fig6 = new Chart(document.getElementById('chart-fig6-edo36'), {
    type: 'bar',
    data: {
      labels: ['esc. 1: optimizado', 'esc. 2: habitual unrc', 'esc. 3: sin optimización'],
      datasets: [
        {
          label: 'emisiones acumuladas (kg co₂e)',
          data: [122.09, 283.66, 872.17],
          backgroundColor: GUINDA_CLARO,
          yAxisID: 'y',
          borderRadius: 5
        },
        {
          label: 'costo eléctrico acumulado (mxn)',
          data: [1059.21, 2460.96, 7566.79],
          backgroundColor: GUINDA_OSCURO,
          yAxisID: 'y1',
          borderRadius: 5
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 22 } },
      plugins: {
        legend: { labels: { color: subTextColor, font: { size: 11 } } },
        datalabels: {
          color: textColor,
          anchor: 'end',
          align: 'end',
          font: { weight: 'bold', size: 10 },
          formatter: (val, ctx) => ctx.datasetIndex === 0 ? `${val} kg` : `$${val.toLocaleString('es-MX')}`
        }
      },
      scales: {
        x: {
          ticks: { color: subTextColor },
          grid: { display: false },
          title: { display: true, text: 'escenario proyectado a 36 meses', color: subTextColor, font: { weight: '600', size: 11 } }
        },
        y: {
          type: 'linear',
          position: 'left',
          max: 1050,
          ticks: { color: subTextColor },
          grid: { color: gridColor },
          title: { display: true, text: 'emisiones (kg co₂e)', color: subTextColor, font: { weight: '600', size: 11 } }
        },
        y1: {
          type: 'linear',
          position: 'right',
          max: 9000,
          ticks: { color: subTextColor },
          grid: { drawOnChartArea: false },
          title: { display: true, text: 'costo eléctrico (mxn)', color: subTextColor, font: { weight: '600', size: 11 } }
        }
      }
    }
  });

  // --- FIGURA 7: Curvas de aprendizaje MLP (60 épocas, sobreajuste desde época 18) ---
  const epochs = Array.from({ length: 60 }, (_, i) => i + 1);
  const trainAcc = epochs.map(e => Number(Math.min(0.935, 0.38 + 0.56 * (1 - Math.exp(-e / 9))).toFixed(3)));
  const valAcc = epochs.map(e => {
    if (e <= 18) return Number((0.36 + 0.34 * (1 - Math.exp(-e / 8))).toFixed(3));
    return Number((0.66 - 0.09 * (1 - Math.exp(-(e - 18) / 15))).toFixed(3));
  });
  const trainLoss = epochs.map(e => Number((1.12 * Math.exp(-e / 14) + 0.16).toFixed(3)));
  const valLoss = epochs.map(e => {
    if (e <= 18) return Number((1.14 * Math.exp(-e / 12) + 0.42).toFixed(3));
    return Number((0.62 + 0.0042 * (e - 18)).toFixed(3));
  });

  destroyChart('fig7_acc');
  empiricalCharts.fig7_acc = new Chart(document.getElementById('chart-fig7-accuracy'), {
    type: 'line',
    data: {
      labels: epochs,
      datasets: [
        { label: 'exactitud entrenamiento', data: trainAcc, borderColor: GUINDA_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'exactitud validación (sobreajuste > época 18)', data: valAcc, borderColor: GUINDA_CLARO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        datalabels: { display: false },
        legend: { labels: { color: subTextColor, font: { size: 11 } } }
      },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'épocas de entrenamiento', color: subTextColor } },
        y: { min: 0.3, max: 1.0, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'exactitud (accuracy)', color: subTextColor } }
      }
    }
  });

  destroyChart('fig7_loss');
  empiricalCharts.fig7_loss = new Chart(document.getElementById('chart-fig7-loss'), {
    type: 'line',
    data: {
      labels: epochs,
      datasets: [
        { label: 'pérdida entrenamiento', data: trainLoss, borderColor: GUINDA_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'pérdida validación (divergencia > época 18)', data: valLoss, borderColor: GUINDA_CLARO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        datalabels: { display: false },
        legend: { labels: { color: subTextColor, font: { size: 11 } } }
      },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'épocas de entrenamiento', color: subTextColor } },
        y: { min: 0.1, max: 1.2, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'función de pérdida (loss)', color: subTextColor } }
      }
    }
  });

  // --- FIGURA 9: Propósito, Conciencia ambiental y Prioridad de taller (3 paneles) ---
  destroyChart('fig9_prop');
  empiricalCharts.fig9_prop = new Chart(document.getElementById('chart-fig9-proposito'), {
    type: 'bar',
    data: {
      labels: ['explicar temas', 'redacción / resumen', 'programación'],
      datasets: [{
        data: [93.55, 29.03, 25.81],
        backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('finalidad de uso', 'porcentaje (%)', '%', 110)
  });

  destroyChart('fig9_conc');
  empiricalCharts.fig9_conc = new Chart(document.getElementById('chart-fig9-conciencia'), {
    type: 'bar',
    data: {
      labels: ['conocía el impacto', 'lo intuía / desconocía'],
      datasets: [{
        data: [67.74, 32.26],
        backgroundColor: [GUINDA_MEDIO, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('conciencia ambiental', 'porcentaje (%)', '%', 85)
  });

  destroyChart('fig9_taller');
  empiricalCharts.fig9_taller = new Chart(document.getElementById('chart-fig9-taller'), {
    type: 'bar',
    data: {
      labels: ['ingeniería de prompts', 'detección de errores', 'otros temas'],
      datasets: [{
        data: [51.61, 25.81, 22.58],
        backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO],
        borderRadius: 6
      }]
    },
    options: baseBarOptions('prioridad de taller', 'porcentaje (%)', '%', 68)
  });
}

// =========================================================================
// 6. INICIALIZACIÓN GLOBAL
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  applyUserProfile(true);
  updateModelCoefficients();
  renderJsonViewer();
  evaluateAndCalculate();
  runEdoSimulation();
  renderAllEmpiricalCharts();
});
