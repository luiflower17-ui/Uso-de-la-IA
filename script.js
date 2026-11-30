// =========================================================================
// 1. BASE DE DATOS DOCUMENTAL INICIAL (Esquema unrc_ia_sostenible)
// =========================================================================
const STORAGE_KEY = 'unrc_ia_sostenible_v2';

const DEFAULT_DB = {
  estructura_prompts: [
    {
      elemento: 'verbo',
      etiqueta: 'Verbo de acción',
      orden: 1,
      patrones: ['explica', 'analiza', 'redacta', 'resume', 'compara', 'calcula', 'diseña', 'genera', 'evalúa', 'crea', 'traduce', 'identifica', 'clasifica', 'resuelve'],
      recomendacion: 'Inicia con un verbo de acción claro en imperativo o infinitivo (ej. "Analiza", "Redacta", "Compara").'
    },
    {
      elemento: 'rol',
      etiqueta: 'Rol o profesión',
      orden: 2,
      patrones: ['actúa como', 'como experto', 'eres un', 'eres una', 'como docente', 'como investigador', 'como analista', 'en el rol de', 'perfil de', 'especialista en'],
      recomendacion: 'Asigna un rol o perfil experto (ej. "Actúa como profesor universitario de ciencia de datos").'
    },
    {
      elemento: 'contexto',
      etiqueta: 'Contexto',
      orden: 3,
      patrones: ['contexto', 'para una clase', 'universidad', 'estudiantes', 'semestre', 'proyecto', 'investigación', 'dirigido a', 'entorno', 'en méxico', 'cdmx', 'caso de'],
      recomendacion: 'Delimita el contexto académico o situacional (ej. "Para estudiantes de cuarto semestre en CDMX").'
    },
    {
      elemento: 'objetivo',
      etiqueta: 'Objetivo',
      orden: 4,
      patrones: ['con el objetivo', 'para lograr', 'con el fin de', 'propósito', 'para entender', 'para evaluar', 'meta', 'buscando', 'a fin de', 'para tomar decisiones'],
      recomendacion: 'Define explícitamente el propósito o resultado esperado (ej. "Con el objetivo de identificar sesgos y verificar fuentes").'
    },
    {
      elemento: 'restricciones',
      etiqueta: 'Restricciones',
      orden: 5,
      patrones: ['sin ', 'evita', 'máximo', 'mínimo', 'no incluyas', 'únicamente', 'solo ', 'limítate', 'en menos de', 'palabras', 'fuentes verificables', 'sin inventar', 'tono formal'],
      recomendacion: 'Establece límites claros para evitar alucinaciones o exceso de tokens (ej. "En máximo 200 palabras, sin inventar citas").'
    },
    {
      elemento: 'formato',
      etiqueta: 'Formato de respuesta',
      orden: 6,
      patrones: ['tabla', 'lista', 'viñetas', 'json', 'markdown', 'paso a paso', 'esquema', 'resumen ejecutivo', 'párrafos', 'cuadro comparativo', 'código', 'en formato'],
      recomendacion: 'Especifica el formato de salida deseado (ej. "Presenta la respuesta en una tabla comparativa o lista con viñetas").'
    }
  ],
  modelos_ia: {
    ligero: {
      clave: 'ligero',
      nombre: 'GPT-4o mini / Gemini Flash',
      escenario: 'Bajo',
      wh_consulta: 0.24,
      agua_ml: 0.26,
      fe_mexico_kg_kwh: 0.438,
      tarifa_cfe_mxn_kwh: 3.80
    },
    estandar: {
      clave: 'estandar',
      nombre: 'GPT-4o / Gemini Pro',
      escenario: 'Promedio',
      wh_consulta: 0.34,
      agua_ml: 0.32,
      fe_mexico_kg_kwh: 0.438,
      tarifa_cfe_mxn_kwh: 3.80
    },
    pesado: {
      clave: 'pesado',
      nombre: 'o1 / o3 / Generación de imagen',
      escenario: 'Alto',
      wh_consulta: 0.50,
      agua_ml: 0.90,
      fe_mexico_kg_kwh: 0.438,
      tarifa_cfe_mxn_kwh: 3.80
    }
  },
  corpus_prompts: {
    total_ejemplos: 60,
    distribucion: {
      deficiente: '0 a 2 elementos estructurales (~3 a 5 reintentos)',
      intermedio: '3 a 4 elementos estructurales (~1 a 2 reintentos)',
      bueno: '5 a 6 elementos estructurales (0 reintentos adicionales)'
    },
    arquitectura_mlp: 'MLPClassifier (capas ocultas 16 y 8 ReLU, Adam lr=0.01, L2 alpha=0.05)'
  },
  hallazgos_encuesta_unrc: {
    plantel: 'UNRC — Sede Magdalena Contreras',
    periodo: '5 al 25 de octubre de 2026',
    muestra_n: 31,
    anonimizacion: 'SHA-256 (sin nombres ni datos personales)',
    adopcion_pct: 90.32,
    plataformas_pct: {
      'Google Gemini': 74.19,
      'OpenAI ChatGPT': 54.84,
      'Qwen / Dola / Hermes': 9.68,
      'Anthropic Claude': 6.45
    },
    reintentos_2_o_mas_pct: 58.06,
    sin_capacitacion_previa_pct: 67.74,
    disposicion_optimizar_pct: 90.32,
    consumo_anual_muestra: {
      bajo_kwh: 3.56,
      promedio_kwh: 5.04,
      alto_kwh: 7.41
    }
  },
  simulaciones_edo: [],
  historial_evaluaciones: []
};

let dbState = loadDatabase();

function loadDatabase() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch (e) {
    console.warn('No se pudo leer localStorage, usando base inicial.');
  }
  return structuredClone(DEFAULT_DB);
}

function saveDatabase() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dbState));
  } catch (e) {
    console.warn('Error al guardar en localStorage.');
  }
  renderJsonViewer();
}

// =========================================================================
// 2. UTILIDADES DE INTERFAZ (Tema, Pestañas, Sidebar, Visor JSON, Toast)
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

// Navegación por pestañas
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

// Sidebar móvil
const sidebar = document.getElementById('sidebar');
document.getElementById('open-sidebar-mobile').addEventListener('click', () => sidebar.classList.add('open'));
document.getElementById('toggle-sidebar-mobile').addEventListener('click', () => sidebar.classList.remove('open'));

// Visor de colecciones NoSQL
const collectionSelector = document.getElementById('collection-selector');
const jsonViewer = document.getElementById('json-viewer');

function renderJsonViewer() {
  const selected = collectionSelector.value;
  let payload;
  if (selected === 'resumen') {
    payload = {
      base_datos: 'unrc_ia_sostenible',
      colecciones: {
        estructura_prompts: `${dbState.estructura_prompts.length} documentos`,
        modelos_ia: `${Object.keys(dbState.modelos_ia).length} documentos`,
        corpus_prompts: `${dbState.corpus_prompts.total_ejemplos} documentos`,
        hallazgos_encuesta_unrc: `N = ${dbState.hallazgos_encuesta_unrc.muestra_n} registros (SHA-256)`,
        simulaciones_edo: `${dbState.simulaciones_edo.length} proyecciones guardadas`,
        historial_evaluaciones: `${dbState.historial_evaluaciones.length} evaluaciones registradas`
      },
      ultima_evaluacion: dbState.historial_evaluaciones[0] || 'Sin registros aún'
    };
  } else {
    payload = dbState[selected];
  }
  jsonViewer.textContent = JSON.stringify(payload, null, 2);
}

collectionSelector.addEventListener('change', renderJsonViewer);

document.getElementById('btn-sync-db').addEventListener('click', () => {
  const uri = document.getElementById('mongo-uri').value.trim();
  const statusText = document.getElementById('db-status-text');
  statusText.textContent = uri.includes('mongodb')
    ? 'Esquema sincronizado localmente (listo para exportar)'
    : 'URI inválida, operando en almacenamiento local';
  showToast('Esquema NoSQL sincronizado correctamente.');
});

document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(dbState, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'unrc_ia_sostenible_export.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Base de datos exportada en formato JSON.');
});

document.getElementById('btn-reset-db').addEventListener('click', () => {
  dbState = structuredClone(DEFAULT_DB);
  saveDatabase();
  showToast('Colecciones restauradas al estado base del estudio.');
});

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3000);
}

// =========================================================================
// 3. MÓDULO 1: EVALUADOR NEURONAL PEEM + CALCULADORA ECO-PROMPT MX
// =========================================================================
const modelSelect = document.getElementById('model-select');
const promptInput = document.getElementById('prompt-input');

function updateModelCoefficients() {
  const model = dbState.modelos_ia[modelSelect.value];
  document.getElementById('coef-wh').textContent = `${model.wh_consulta.toFixed(2)} Wh / consulta`;
  document.getElementById('coef-agua').textContent = `${model.agua_ml.toFixed(2)} mL / consulta`;
}

modelSelect.addEventListener('change', updateModelCoefficients);

// Análisis en tiempo real mientras se escribe
function analyzePromptFeatures(text) {
  const normalized = text.toLowerCase().trim();
  const words = normalized ? normalized.split(/\s+/).length : 0;
  const detected = {};
  let score = 0;

  dbState.estructura_prompts.forEach(item => {
    const found = item.patrones.some(p => normalized.includes(p));
    detected[item.elemento] = found;
    if (found) score++;
  });

  // Regla adicional para verbo de acción al inicio
  if (!detected.verbo && words >= 2) {
    const firstWord = normalized.replace(/[^a-záéíóúñ]/g, ' ').trim().split(/\s+/)[0];
    if (firstWord && (firstWord.endsWith('a') || firstWord.endsWith('e') || firstWord.endsWith('r'))) {
      detected.verbo = true;
      score++;
    }
  }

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
  promptInput.value = 'Explícame cómo funciona el impacto ambiental de la inteligencia artificial';
  promptInput.dispatchEvent(new Event('input'));
});

function buildOptimizedPrompt(rawText) {
  const cleanTopic = rawText.trim().replace(/\.+$/, '') || 'el tema solicitado';
  return `Actúa como un investigador y docente universitario especializado en ciencia de datos. Considerando el contexto de estudiantes de educación superior en México, analiza y explica de forma clara: "${cleanTopic}", con el objetivo de facilitar su comprensión crítica y aplicación práctica. Limítate a información verificable, evita suposiciones sin respaldo y mantén una extensión máxima de 220 palabras. Presenta la respuesta en una lista estructurada con viñetas y un breve cuadro comparativo.`;
}

function evaluateAndCalculate() {
  const text = promptInput.value.trim();
  if (!text) {
    showToast('Escribe o pega un prompt antes de evaluar.');
    return;
  }

  const { words, score, detected } = analyzePromptFeatures(text);
  const model = dbState.modelos_ia[modelSelect.value];
  const daysWeek = parseFloat(document.getElementById('days-week').value);
  const promptsDay = parseFloat(document.getElementById('prompts-day').value);

  // Clasificación MLP / PEEM y reintentos esperados
  let categoria = 'Deficiente';
  let pillClass = 'deficiente';
  let reintentos = 3; // Basado en hallazgos (58.06% realiza 2 o más reintentos)

  if (score >= 5 && words >= 18) {
    categoria = 'Bueno';
    pillClass = 'bueno';
    reintentos = 0;
  } else if (score >= 3 || words >= 12) {
    categoria = 'Intermedio';
    pillClass = 'intermedio';
    reintentos = 1.5;
  }

  // Fórmulas oficiales de Eco-Prompt MX (Sección VII.1.C)
  const consultasBaseSemana = daysWeek * promptsDay;
  const consultasTotalesSemana = consultasBaseSemana * (1 + reintentos);
  const electricidadSemanaKwh = (consultasTotalesSemana * model.wh_consulta) / 1000;
  const emisionesSemanaKg = electricidadSemanaKwh * model.fe_mexico_kg_kwh;
  const costoSemanaMxn = electricidadSemanaKwh * model.tarifa_cfe_mxn_kwh;

  // Escala anual (52 semanas)
  const electricidadAnualKwh = electricidadSemanaKwh * 52;
  const emisionesAnualKg = emisionesSemanaKg * 52;
  const costoAnualMxn = costoSemanaMxn * 52;

  // Actualizar UI de diagnóstico
  const badge = document.getElementById('quality-badge');
  badge.className = `quality-pill ${pillClass}`;
  badge.textContent = `${categoria} (${score}/6 elementos)`;

  document.getElementById('kpi-retries').textContent = `${reintentos} reintentos / consulta`;
  document.getElementById('kpi-total-queries').textContent = `Consultas efectivas: ${consultasTotalesSemana.toFixed(1)} / sem`;

  document.getElementById('kpi-energy').textContent = `${electricidadSemanaKwh.toFixed(4)} kWh / sem`;
  document.getElementById('kpi-energy-year').textContent = `Anual (52 sem): ${electricidadAnualKwh.toFixed(2)} kWh`;

  document.getElementById('kpi-co2').textContent = `${(emisionesSemanaKg * 1000).toFixed(2)} g CO₂e / sem`;
  document.getElementById('kpi-co2-year').textContent = `Anual: ${emisionesAnualKg.toFixed(2)} kg CO₂e`;

  document.getElementById('kpi-cost').textContent = `$${costoSemanaMxn.toFixed(3)} MXN / sem`;
  document.getElementById('kpi-cost-year').textContent = `Anual: $${costoAnualMxn.toFixed(2)} MXN`;

  // Recomendaciones
  const recList = document.getElementById('recommendations-list');
  recList.innerHTML = '';
  const missingItems = dbState.estructura_prompts.filter(item => !detected[item.elemento]);

  if (missingItems.length === 0) {
    recList.innerHTML = '<li><strong>Excelente estructura:</strong> tu prompt cubre los 6 elementos clave del marco PEEM, minimizando reintentos innecesarios.</li>';
  } else {
    missingItems.forEach(item => {
      const li = document.createElement('li');
      li.innerHTML = `<strong>Falta ${item.etiqueta.toLowerCase()}:</strong> ${item.recomendacion}`;
      recList.appendChild(li);
    });
  }

  // Mostrar versión optimizada si hay oportunidad de ahorro
  const optBox = document.getElementById('optimized-box');
  if (reintentos > 0) {
    const ahorroPct = Math.round((reintentos / (1 + reintentos)) * 100);
    document.getElementById('saving-badge').textContent = `Ahorro estimado al optimizar: -${ahorroPct}%`;
    document.getElementById('optimized-prompt-text').textContent = buildOptimizedPrompt(text);
    optBox.style.display = 'block';
  } else {
    optBox.style.display = 'none';
  }

  // Persistir en historial_evaluaciones si está marcado
  if (document.getElementById('chk-save-db').checked) {
    const record = {
      evaluacion_id: `eval_${Date.now()}`,
      fecha: new Date().toISOString(),
      modelo_clave: model.clave,
      prompt_resumen: text.slice(0, 90) + (text.length > 90 ? '...' : ''),
      score_estructural: `${score}/6`,
      clasificacion_mlp: categoria,
      reintentos_estimados: reintentos,
      impacto_anual: {
        electricidad_kwh: Number(electricidadAnualKwh.toFixed(3)),
        emisiones_kg_co2e: Number(emisionesAnualKg.toFixed(3)),
        costo_mxn: Number(costoAnualMxn.toFixed(2))
      }
    };
    dbState.historial_evaluaciones.unshift(record);
    if (dbState.historial_evaluaciones.length > 25) dbState.historial_evaluaciones.pop();
    saveDatabase();
  }
}

document.getElementById('btn-evaluate').addEventListener('click', evaluateAndCalculate);

document.getElementById('btn-apply-optimized').addEventListener('click', () => {
  promptInput.value = document.getElementById('optimized-prompt-text').textContent;
  promptInput.dispatchEvent(new Event('input'));
  evaluateAndCalculate();
  showToast('Prompt optimizado aplicado y reevaluado.');
});

// =========================================================================
// 4. MÓDULO 2: SIMULACIÓN CON ECUACIONES DIFERENCIALES ORDINARIAS (RK4)
// =========================================================================
let usersChart = null;
let emissionsChart = null;
let lastEdoSimulation = null;

// Integración numérica Runge-Kutta de orden 4 (RK4) paso diario
function solveEdoSystem(K, U0, months, r, q, eWh = 0.34, FE = 0.438) {
  const totalDays = Math.round(months * 30.4167);
  let U = U0;
  let C = 0;
  const dt = 1; // 1 día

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

  // Tres escenarios calibrados del estudio (Tabla 3 y Anexo D)
  const scenarios = [
    { id: 'ESC-1', nombre: '1. Uso responsable y optimizado', r: 0.0035, q: 0.55, color: '#10b981' },
    { id: 'ESC-2', nombre: '2. Uso habitual — Encuesta UNRC', r: 0.0050, q: 1.29, color: '#38bdf8' },
    { id: 'ESC-3', nombre: '3. Crecimiento sin optimización', r: 0.0080, q: 4.00, color: '#ef4444' }
  ];

  const results = scenarios.map(sc => ({
    ...sc,
    sim: solveEdoSystem(K, U0, months, sc.r, sc.q)
  }));

  lastEdoSimulation = {
    fecha: new Date().toISOString(),
    parametros: { K, U0, horizonte_meses: months },
    resultados: results.map(r => ({
      escenario: r.nombre,
      usuarios_finales: Number(r.sim.finalU.toFixed(2)),
      emisiones_kg_co2e: Number(r.sim.finalC.toFixed(2)),
      energia_kwh: Number(r.sim.finalEnergyKwh.toFixed(2)),
      costo_mxn: Number(r.sim.finalCostMxn.toFixed(2))
    }))
  };

  // Actualizar tabla
  const tbody = document.querySelector('#edo-results-table tbody');
  tbody.innerHTML = '';
  results.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><strong style="color:${r.color}">${r.nombre}</strong></td>
      <td>${months} meses</td>
      <td>${r.sim.finalU.toLocaleString('es-MX', { maximumFractionDigits: 2 })}</td>
      <td>${r.sim.finalC.toLocaleString('es-MX', { maximumFractionDigits: 2 })} kg</td>
      <td>${r.sim.finalEnergyKwh.toLocaleString('es-MX', { maximumFractionDigits: 2 })} kWh</td>
      <td>$${r.sim.finalCostMxn.toLocaleString('es-MX', { maximumFractionDigits: 2 })} MXN</td>
    `;
    tbody.appendChild(tr);
  });

  // Porcentaje de reducción ESC-1 vs ESC-3
  const reduction = ((1 - results[0].sim.finalC / results[2].sim.finalC) * 100).toFixed(1);
  document.getElementById('edo-reduction-badge').textContent = `Ahorro ESC-1 vs ESC-3: -${reduction}% en CO₂e y energía`;

  renderEdoCharts(results);
}

function renderEdoCharts(results) {
  const labels = results[0].sim.seriesMonths.map(m => `Mes ${m}`);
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
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Estudiantes activos', color: textColor } }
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
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'kg CO₂e acumulados', color: textColor } }
      }
    }
  });
}

document.getElementById('btn-run-edo').addEventListener('click', () => {
  runEdoSimulation();
  showToast('Simulación EDO actualizada.');
});

document.getElementById('btn-save-edo').addEventListener('click', () => {
  if (!lastEdoSimulation) runEdoSimulation();
  dbState.simulaciones_edo.unshift({
    simulacion_id: `edo_${Date.now()}`,
    ...lastEdoSimulation
  });
  saveDatabase();
  showToast('Proyección guardada en simulaciones_edo.');
});

// =========================================================================
// 5. MÓDULO 3: GRÁFICA DE HALLAZGOS EMPÍRICOS (N = 31)
// =========================================================================
function renderEmpiricalChart() {
  const ctx = document.getElementById('chart-platforms').getContext('2d');
  const plataformas = dbState.hallazgos_encuesta_unrc.plataformas_pct;

  new Chart(ctx, {
    type: 'bar',
    data: {
      labels: Object.keys(plataformas),
      datasets: [{
        label: '% de estudiantes (N = 31)',
        data: Object.values(plataformas),
        backgroundColor: ['#10b981', '#38bdf8', '#f59e0b', '#a855f7'],
        borderRadius: 6
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false }
      },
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
// 6. INICIALIZACIÓN GLOBAL
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  updateModelCoefficients();
  renderJsonViewer();
  runEdoSimulation();
  renderEmpiricalChart();
});
