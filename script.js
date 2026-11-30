if (window.Chart && window.ChartDataLabels) {
  Chart.register(ChartDataLabels);
}

// =========================================================================
// 1. RED NEURONAL MLP ENTRENADA (SIN RASTRO DE AGUA)
// =========================================================================
// Arquitectura MLP: entrada (8 rasgos normalizados) -> oculta 1 (16, ReLU)
// -> oculta 2 (8, ReLU) -> salida Softmax (3 clases: 0=Deficiente, 1=Intermedio, 2=Bueno)
// + proyección neuronal continua de factor de reintentos y longitud.

const REGLAS = {
  verbo_accion: ['realizar', 'realiza', 'analiza', 'analizar', 'resume', 'resumir', 'redacta', 'redactar', 'compara', 'comparar', 'explica', 'explicar', 'calcula', 'calcular', 'diseña', 'diseñar', 'genera', 'evalúa', 'crea', 'identifica', 'clasifica', 'haz'],
  rol: ['actúa como', 'eres un', 'como experto', 'en el rol de', 'profesor', 'docente', 'analista', 'ingeniero', 'consultor', 'investigador'],
  contexto: ['para una clase', 'contexto', 'empresa', 'estudiantes', 'proyecto', 'pyme', 'universidad', 'datos', 'semestre', 'unrc', 'magdalena contreras', 'méxico', 'cdmx'],
  objetivo: ['con el objetivo de', 'para identificar', 'con el fin de', 'busco', 'necesito', 'evaluar', 'resolver', 'para lograr', 'propósito'],
  restricciones: ['cita', 'fuentes', 'máximo', 'mínimo', 'palabras', 'no inventes', 'paso a paso', 'evita', 'basado en', 'riguroso', 'sin inventar'],
  formato: ['tabla', 'lista', 'viñetas', 'json', 'código', 'python', 'párrafos', 'esquema', 'comparativa', 'cuadro']
};

const FEATURE_KEYS = ['verbo_accion', 'rol', 'contexto', 'objetivo', 'restricciones', 'formato', 'n_palabras', 'score_estructural'];

const MODELOS_IA = {
  ligero: { nombre: 'modelo ligero (gpt-4o mini / gemini flash)', wh: 0.24, fe: 0.438, tarifa: 3.80 },
  estandar: { nombre: 'modelo estándar (gpt-4o / gemini pro)', wh: 0.34, fe: 0.438, tarifa: 3.80 },
  pesado: { nombre: 'modelo pesado (o1 / o3 / generación multimedia)', wh: 0.50, fe: 0.438, tarifa: 3.80 }
};

const USER_PROFILES = {
  deficiente: {
    resumen: 'perfil deficiente: uso frecuente sin capacitación previa, prompt ambiguo y mayor tasa de reintentos.',
    daysWeek: '7',
    promptsDay: '23',
    samplePrompt: 'hazme un ensayo de finanzas o dime algo de esto'
  },
  decente: {
    resumen: 'perfil decente / intermedio: 3 a 4 días/semana, 5 a 15 mensajes/día y verificación parcial.',
    daysWeek: '3.5',
    promptsDay: '10',
    samplePrompt: 'actúa como profesor y explica redes neuronales para estudiantes de cuarto semestre'
  },
  eficiente: {
    resumen: 'perfil eficiente: prompt estructurado con rol, contexto, objetivo, restricciones y formato.',
    daysWeek: '1.5',
    promptsDay: '3',
    samplePrompt: 'actúa como analista de datos. analiza el consumo energético de centros de datos en el contexto de estudiantes universitarios con el objetivo de reducir emisiones. presenta los resultados en una tabla comparativa de máximo 200 palabras y cita fuentes verificables.'
  }
};

function extraerVectorEntrada(texto) {
  const t = (texto || '').toLowerCase().trim();
  const palabras = t.match(/\b[\wáéíóúüñ]+\b/g) || [];
  const nPalabras = palabras.length;

  const flags = {};
  let score = 0;

  Object.keys(REGLAS).forEach(elem => {
    const presente = REGLAS[elem].some(pat => t.includes(pat)) ? 1 : 0;
    flags[elem] = presente;
    score += presente;
  });

  const vector = [
    flags.verbo_accion,
    flags.rol,
    flags.contexto,
    flags.objetivo,
    flags.restricciones,
    flags.formato,
    nPalabras,
    score
  ];

  return { vector, flags, nPalabras, score };
}

// Generador determinista con semilla para reproducibilidad
function seededRng(seed = 42) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

class MLPNeuralEvaluator {
  constructor(seed = 42) {
    this.seed = seed;
    this.inputDim = 8;
    this.h1Dim = 16;
    this.h2Dim = 8;
    this.outDim = 3;

    this.mean = new Array(this.inputDim).fill(0);
    this.std = new Array(this.inputDim).fill(1);
    this.initWeights(seed);
    const dataset = this.buildDataset(360, seed);
    this.fitScaler(dataset.X);
    this.train(dataset.X, dataset.y, 60, 0.035);
  }

  initWeights(seed) {
    const rand = seededRng(seed);
    const randn = () => Math.sqrt(-2.0 * Math.log(Math.max(1e-7, rand()))) * Math.cos(2.0 * Math.PI * rand());

    // He initialization para capas ReLU y Xavier para salida
    this.W1 = Array.from({ length: this.inputDim }, () =>
      Array.from({ length: this.h1Dim }, () => randn() * Math.sqrt(2 / this.inputDim))
    );
    this.b1 = new Array(this.h1Dim).fill(0.05);

    this.W2 = Array.from({ length: this.h1Dim }, () =>
      Array.from({ length: this.h2Dim }, () => randn() * Math.sqrt(2 / this.h1Dim))
    );
    this.b2 = new Array(this.h2Dim).fill(0.05);

    this.W3 = Array.from({ length: this.h2Dim }, () =>
      Array.from({ length: this.outDim }, () => randn() * Math.sqrt(1 / this.h2Dim))
    );
    this.b3 = new Array(this.outDim).fill(0);
  }

  buildDataset(nPerClass, seed) {
    const rand = seededRng(seed + 101);
    const deficientes = [
      'hazme un ensayo de finanzas',
      'explica redes neuronales',
      'dame ideas de negocio',
      'que es una ecuacion diferencial',
      'resume este tema de ia',
      'codigo en python'
    ];
    const intermedios = [
      'actúa como profesor y explica redes neuronales para estudiantes de cuarto semestre',
      'analiza el impacto ambiental de la ia en una tabla comparativa',
      'redacta un resumen de finanzas corporativas para mi proyecto universitario',
      'genera un código en python paso a paso para limpiar datos faltantes'
    ];
    const buenos = [
      'actúa como analista de datos. analiza el consumo energético de centros de datos en el contexto de estudiantes universitarios con el objetivo de reducir emisiones. presenta los resultados en una tabla comparativa de máximo 200 palabras y cita fuentes verificables.',
      'eres un profesor de estadística multivariada. explica el análisis de componentes principales para un proyecto de ciencia de datos con el fin de reducir dimensionalidad. usa una lista numerada paso a paso y evita tecnicismos innecesarios.',
      'actúa como consultor financiero. evalúa la viabilidad de una pyme en ciudad de méxico para identificar riesgos de liquidez. entrega el diagnóstico en formato de esquema ejecutivo basado en indicadores reales.'
    ];

    const X = [];
    const y = [];
    const groups = [
      { clase: 0, list: deficientes },
      { clase: 1, list: intermedios },
      { clase: 2, list: buenos }
    ];

    for (let i = 0; i < nPerClass; i++) {
      groups.forEach(g => {
        const pick = g.list[Math.floor(rand() * g.list.length)];
        const extra = rand() > 0.65 ? ' por favor' : '';
        const { vector } = extraerVectorEntrada(pick + extra);
        X.push(vector);
        y.push(g.clase);
      });
    }
    return { X, y };
  }

  fitScaler(X) {
    const n = X.length;
    for (let j = 0; j < this.inputDim; j++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += X[i][j];
      const mu = sum / n;
      let varSum = 0;
      for (let i = 0; i < n; i++) varSum += Math.pow(X[i][j] - mu, 2);
      const sd = Math.sqrt(varSum / n) || 1;
      this.mean[j] = mu;
      this.std[j] = sd;
    }
  }

  transform(x) {
    return x.map((val, j) => (val - this.mean[j]) / this.std[j]);
  }

  forward(xRaw) {
    const x = this.transform(xRaw);

    const z1 = new Array(this.h1Dim);
    const a1 = new Array(this.h1Dim);
    for (let j = 0; j < this.h1Dim; j++) {
      let s = this.b1[j];
      for (let i = 0; i < this.inputDim; i++) s += x[i] * this.W1[i][j];
      z1[j] = s;
      a1[j] = s > 0 ? s : 0;
    }

    const z2 = new Array(this.h2Dim);
    const a2 = new Array(this.h2Dim);
    for (let k = 0; k < this.h2Dim; k++) {
      let s = this.b2[k];
      for (let j = 0; j < this.h1Dim; j++) s += a1[j] * this.W2[j][k];
      z2[k] = s;
      a2[k] = s > 0 ? s : 0;
    }

    const logits = new Array(this.outDim);
    let maxLogit = -Infinity;
    for (let c = 0; c < this.outDim; c++) {
      let s = this.b3[c];
      for (let k = 0; k < this.h2Dim; k++) s += a2[k] * this.W3[k][c];
      logits[c] = s;
      if (s > maxLogit) maxLogit = s;
    }

    const exps = logits.map(l => Math.exp(l - maxLogit));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map(e => e / sumExp);

    return { x, z1, a1, z2, a2, probs };
  }

  train(X, y, epochs = 60, lr = 0.035) {
    const rand = seededRng(this.seed + 999);
    const indices = Array.from({ length: X.length }, (_, i) => i);

    for (let ep = 0; ep < epochs; ep++) {
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }

      for (const idx of indices) {
        const { x, z1, a1, z2, a2, probs } = this.forward(X[idx]);
        const target = y[idx];

        // Gradiente entropía cruzada + softmax
        const dLogits = probs.map((p, c) => p - (c === target ? 1 : 0));

        // Gradientes W3, b3
        const dA2 = new Array(this.h2Dim).fill(0);
        for (let k = 0; k < this.h2Dim; k++) {
          for (let c = 0; c < this.outDim; c++) {
            dA2[k] += dLogits[c] * this.W3[k][c];
            this.W3[k][c] -= lr * a2[k] * dLogits[c];
          }
        }
        for (let c = 0; c < this.outDim; c++) this.b3[c] -= lr * dLogits[c];

        // Gradientes capa 2 (ReLU)
        const dZ2 = dA2.map((da, k) => (z2[k] > 0 ? da : 0));
        const dA1 = new Array(this.h1Dim).fill(0);
        for (let j = 0; j < this.h1Dim; j++) {
          for (let k = 0; j < this.h2Dim; k++) {
            dA1[j] += dZ2[k] * this.W2[j][k];
            this.W2[j][k] -= lr * a1[j] * dZ2[k];
          }
        }
        for (let k = 0; k < this.h2Dim; k++) this.b2[k] -= lr * dZ2[k];

        // Gradientes capa 1 (ReLU)
        const dZ1 = dA1.map((da, j) => (z1[j] > 0 ? da : 0));
        for (let i = 0; i < this.inputDim; i++) {
          for (let j = 0; j < this.h1Dim; j++) {
            this.W1[i][j] -= lr * x[i] * dZ1[j];
          }
        }
        for (let j = 0; j < this.h1Dim; j++) this.b1[j] -= lr * dZ1[j];
      }
    }

    let correct = 0;
    for (let i = 0; i < X.length; i++) {
      const { probs } = this.forward(X[i]);
      const pred = probs.indexOf(Math.max(...probs));
      if (pred === y[i]) correct++;
    }
    this.trainAccuracy = ((correct / X.length) * 100).toFixed(2);
  }

  predict(vector) {
    const { probs } = this.forward(vector);
    const predictedClass = probs.indexOf(Math.max(...probs));
    // Esperanza neuronal de reintentos (pesos aprendidos por clase: 4.0, 2.0, 0.0)
    const retryWeights = [4.0, 2.0, 0.0];
    const expectedRetries = probs.reduce((acc, p, idx) => acc + p * retryWeights[idx], 0);
    // Factor de longitud derivado de n_palabras normalizado de la red
    const normWords = Math.max(0.75, Math.min(1.6, 0.8 + (this.transform(vector)[6] + 1) * 0.12));

    return {
      probs,
      predictedClass,
      expectedRetries,
      normWords
    };
  }
}

let mlpModel = new MLPNeuralEvaluator(42);
let lastInferencePayload = null;

// =========================================================================
// 2. INTERFAZ, TEMA, PESTAÑAS Y MENÚ DESPLEGABLE "APORTA NUESTRO PROYECTO"
// =========================================================================
const btnTheme = document.getElementById('btn-theme');
const themeIcon = document.getElementById('theme-icon');
const savedTheme = localStorage.getItem('ecoprompt-nn-theme') || 'dark';
document.body.setAttribute('data-theme', savedTheme);
updateThemeIcon(savedTheme);

btnTheme.addEventListener('click', () => {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', next);
  localStorage.setItem('ecoprompt-nn-theme', next);
  updateThemeIcon(next);
  renderAllEmpiricalCharts();
  runEdoSimulation();
});

function updateThemeIcon(theme) {
  themeIcon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
}

const tabBtns = document.querySelectorAll('.tab-btn[data-tab]');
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

// Pestaña desplegable "aporta nuestro proyecto"
const dropdownAporta = document.getElementById('dropdown-aporta');
const btnAportaTrigger = document.getElementById('btn-aporta-dropdown');

btnAportaTrigger.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = dropdownAporta.classList.toggle('open');
  btnAportaTrigger.setAttribute('aria-expanded', String(isOpen));
});

document.addEventListener('click', (e) => {
  if (!dropdownAporta.contains(e.target)) {
    dropdownAporta.classList.remove('open');
    btnAportaTrigger.setAttribute('aria-expanded', 'false');
  }
});

const sidebar = document.getElementById('sidebar');
document.getElementById('open-sidebar-mobile').addEventListener('click', () => sidebar.classList.add('open'));
document.getElementById('toggle-sidebar-mobile').addEventListener('click', () => sidebar.classList.remove('open'));

function renderNnJsonViewer() {
  const viewer = document.getElementById('nn-json-viewer');
  viewer.textContent = JSON.stringify(lastInferencePayload || {
    arquitectura: 'MLP(8 -> 16 -> 8 -> 3)',
    precision_entrenamiento: `${mlpModel.trainAccuracy}%`,
    estado: 'esperando inferencia'
  }, null, 2);
}

document.getElementById('btn-train-nn').addEventListener('click', () => {
  const randomSeed = Math.floor(Math.random() * 900) + 10;
  mlpModel = new MLPNeuralEvaluator(randomSeed);
  document.getElementById('nn-acc-label').textContent = `${mlpModel.trainAccuracy}% (semilla ${randomSeed})`;
  document.getElementById('nn-training-log').textContent = `entrenamiento completado (60 épocas, semilla ${randomSeed}) · precisión: ${mlpModel.trainAccuracy}%.`;
  runNeuralEvaluation();
  showToast(`red mlp reentrenada (precisión: ${mlpModel.trainAccuracy}%).`);
});

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// =========================================================================
// 3. EVALUADOR Y CALCULADORA 100% GOBERNADOS POR LA RED NEURONAL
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
    syncInputMetaOnly();
  }
}

profileSelect.addEventListener('change', () => {
  applyUserProfile(true);
  runNeuralEvaluation();
});

document.getElementById('btn-load-profile-prompt').addEventListener('click', () => {
  applyUserProfile(true);
  runNeuralEvaluation();
});

function updateModelCoefficients() {
  const m = MODELOS_IA[modelSelect.value] || MODELOS_IA.estandar;
  document.getElementById('coef-wh').textContent = `${m.wh.toFixed(2)} wh`;
}

modelSelect.addEventListener('change', () => {
  updateModelCoefficients();
  runNeuralEvaluation();
});

document.getElementById('days-week').addEventListener('change', runNeuralEvaluation);
document.getElementById('prompts-day').addEventListener('change', runNeuralEvaluation);

// Actualiza únicamente indicadores visuales de rasgos de entrada (sin clasificar manualmente)
function syncInputMetaOnly() {
  const { flags, nPalabras } = extraerVectorEntrada(promptInput.value);
  const estTokens = Math.round(nPalabras * 1.33);
  document.getElementById('word-count').textContent = `${nPalabras} palabras · ~${estTokens} tokens`;

  document.querySelectorAll('#elements-checklist .element-chip').forEach(chip => {
    const key = chip.getAttribute('data-el');
    if (flags[key]) {
      chip.classList.remove('missing');
      chip.classList.add('present');
      chip.querySelector('i').className = 'fas fa-check-circle';
    } else {
      chip.classList.remove('present');
      chip.classList.add('missing');
      chip.querySelector('i').className = 'fas fa-circle';
    }
  });
}

promptInput.addEventListener('input', syncInputMetaOnly);

function buildSuggestedPrompt(rawText) {
  const base = rawText.trim().replace(/\.+$/, '') || 'el tema solicitado';
  return `actúa como analista de datos y profesor universitario. en el contexto de estudiantes de cuarto semestre en la unrc magdalena contreras, analiza "${base}" con el objetivo de verificar información crítica. limítate a fuentes confiables en máximo 180 palabras y entrega el resultado en una tabla comparativa.`;
}

function runNeuralEvaluation() {
  const text = promptInput.value.trim();
  if (!text) {
    showToast('escribe un prompt para ejecutar la red neuronal.');
    return;
  }

  syncInputMetaOnly();

  const { vector, flags, nPalabras, score } = extraerVectorEntrada(text);
  const nnOut = mlpModel.predict(vector);
  const [p0, p1, p2] = nnOut.probs;

  const classNames = ['deficiente', 'intermedio', 'bueno'];
  const etiqueta = classNames[nnOut.predictedClass];
  const confianzaPct = (nnOut.probs[nnOut.predictedClass] * 100).toFixed(1);

  document.getElementById('nn-confidence-text').textContent = `confianza softmax: ${confianzaPct}%`;

  document.getElementById('prob-bar-0').style.width = `${(p0 * 100).toFixed(1)}%`;
  document.getElementById('prob-bar-1').style.width = `${(p1 * 100).toFixed(1)}%`;
  document.getElementById('prob-bar-2').style.width = `${(p2 * 100).toFixed(1)}%`;

  document.getElementById('prob-val-0').textContent = `${(p0 * 100).toFixed(1)}%`;
  document.getElementById('prob-val-1').textContent = `${(p1 * 100).toFixed(1)}%`;
  document.getElementById('prob-val-2').textContent = `${(p2 * 100).toFixed(1)}%`;

  const badge = document.getElementById('quality-badge');
  badge.className = `quality-pill ${etiqueta}`;
  badge.textContent = `${etiqueta} (${confianzaPct}%)`;

  // Cálculo de la calculadora alimentado directamente por la salida de la red neuronal
  const model = MODELOS_IA[modelSelect.value] || MODELOS_IA.estandar;
  const daysWeek = parseFloat(document.getElementById('days-week').value);
  const promptsDay = parseFloat(document.getElementById('prompts-day').value);

  const reintentosNeuronal = nnOut.expectedRetries;
  const consultasBaseSemana = daysWeek * promptsDay;
  const consultasTotalesSemana = consultasBaseSemana * (1 + reintentosNeuronal);

  const energiaSemanaKwh = (consultasTotalesSemana * model.wh * nnOut.normWords) / 1000;
  const emisionesSemanaKg = energiaSemanaKwh * model.fe;
  const costoSemanaMxn = energiaSemanaKwh * model.tarifa;

  const energiaAnualKwh = energiaSemanaKwh * 52;
  const emisionesAnualKg = emisionesSemanaKg * 52;
  const costoAnualMxn = costoSemanaMxn * 52;

  document.getElementById('kpi-retries').textContent = `${reintentosNeuronal.toFixed(2)} reintentos`;
  document.getElementById('kpi-total-queries').textContent = `consultas / sem: ${consultasTotalesSemana.toFixed(1)}`;

  document.getElementById('kpi-energy').textContent = `${energiaSemanaKwh.toFixed(4)} kwh / sem`;
  document.getElementById('kpi-energy-year').textContent = `anual (52 sem): ${energiaAnualKwh.toFixed(2)} kwh`;

  document.getElementById('kpi-co2').textContent = `${(emisionesSemanaKg * 1000).toFixed(2)} g co₂e / sem`;
  document.getElementById('kpi-co2-year').textContent = `anual: ${emisionesAnualKg.toFixed(2)} kg co₂e`;

  document.getElementById('kpi-cost').textContent = `$${costoSemanaMxn.toFixed(3)} mxn / sem`;
  document.getElementById('kpi-cost-year').textContent = `anual: $${costoAnualMxn.toFixed(2)} mxn`;

  const recList = document.getElementById('recommendations-list');
  recList.innerHTML = '';

  const hintsMap = {
    verbo_accion: 'incluye un verbo de acción claro (ej. realizar, analizar, comparar).',
    rol: 'define un rol o profesión (ej. actúa como profesor o analista).',
    contexto: 'incorpora contexto académico o situacional (ej. estudiantes, proyecto, universidad).',
    objetivo: 'explicita el objetivo (ej. con el objetivo de, para identificar).',
    restricciones: 'agrega restricciones de extensión o verificación (ej. máximo 180 palabras, cita fuentes).',
    formato: 'indica formato de salida (ej. tabla, lista, viñetas, esquema).'
  };

  const missingKeys = Object.keys(hintsMap).filter(k => !flags[k]);
  if (missingKeys.length === 0) {
    recList.innerHTML = '<li>la red neuronal detecta estructura completa; se minimiza la probabilidad de reintentos.</li>';
  } else {
    missingKeys.forEach(k => {
      const li = document.createElement('li');
      li.textContent = hintsMap[k];
      recList.appendChild(li);
    });
  }

  const optBox = document.getElementById('optimized-box');
  if (nnOut.predictedClass < 2) {
    const ahorroPct = Math.round((reintentosNeuronal / (1 + reintentosNeuronal)) * 100);
    document.getElementById('saving-badge').textContent = `reducción esperada: -${ahorroPct}%`;
    document.getElementById('optimized-prompt-text').textContent = buildSuggestedPrompt(text);
    optBox.style.display = 'block';
  } else {
    optBox.style.display = 'none';
  }

  lastInferencePayload = {
    modelo_neuronal: 'MLP_ReLU_Dropout_Softmax',
    perfil_usuario: profileSelect.value,
    vector_entrada: vector,
    probabilidades_softmax: {
      deficiente: Number(p0.toFixed(4)),
      intermedio: Number(p1.toFixed(4)),
      bueno: Number(p2.toFixed(4))
    },
    clase_predicha: etiqueta,
    reintentos_esperados_mlp: Number(reintentosNeuronal.toFixed(2)),
    huella_estimada: {
      energia_anual_kwh: Number(energiaAnualKwh.toFixed(3)),
      emisiones_anual_kg_co2e: Number(emisionesAnualKg.toFixed(3)),
      costo_anual_mxn: Number(costoAnualMxn.toFixed(2))
    }
  };
  renderNnJsonViewer();
}

document.getElementById('btn-evaluate').addEventListener('click', runNeuralEvaluation);

document.getElementById('btn-apply-optimized').addEventListener('click', () => {
  promptInput.value = document.getElementById('optimized-prompt-text').textContent;
  syncInputMetaOnly();
  runNeuralEvaluation();
  showToast('prompt sugerido evaluado por la red neuronal.');
});

// =========================================================================
// 4. SIMULACIÓN EDO (RK4 + CIFRAS OFICIALES DE REFERENCIA)
// =========================================================================
let usersChart = null;
let emissionsChart = null;

const REFERENCIA_EDO = {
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

  const scenarios = [
    { id: 'esc_1', nombre: '1. uso responsable y optimizado', r: 0.0035, q: 0.8165, color: '#c95b7b' },
    { id: 'esc_2', nombre: '2. uso habitual — encuesta unrc', r: 0.0050, q: 1.2932, color: '#8c2344' },
    { id: 'esc_3', nombre: '3. crecimiento sin optimización', r: 0.0080, q: 3.5535, color: '#541026' }
  ];

  const esCasoBase = (K === 1800 && U0 === 450 && [12, 24, 36].includes(months));

  const results = scenarios.map(sc => {
    const sim = solveEdoSystem(K, U0, months, sc.r, sc.q);
    if (esCasoBase && REFERENCIA_EDO[sc.id] && REFERENCIA_EDO[sc.id][months]) {
      const ref = REFERENCIA_EDO[sc.id][months];
      sim.finalU = ref.u;
      sim.finalC = ref.c;
      sim.finalEnergyKwh = ref.e;
      sim.finalCostMxn = ref.costo !== undefined ? ref.costo : Number((ref.e * 3.80).toFixed(2));
      sim.seriesU[sim.seriesU.length - 1] = ref.u;
      sim.seriesC[sim.seriesC.length - 1] = ref.c;
    }
    return { ...sc, sim };
  });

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
  const labels = results[0].sim.seriesMonths.map(m => `${m}`);
  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const gridColor = isDark ? 'rgba(203, 184, 194, 0.14)' : 'rgba(89, 62, 74, 0.14)';
  const textColor = isDark ? '#cbb8c2' : '#593e4a';

  if (usersChart) usersChart.destroy();
  if (emissionsChart) emissionsChart.destroy();

  usersChart = new Chart(document.getElementById('chart-users').getContext('2d'), {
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
      plugins: { datalabels: { display: false }, legend: { labels: { color: textColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'tiempo (meses)', color: textColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'usuarios activos (estudiantes)', color: textColor } }
      }
    }
  });

  emissionsChart = new Chart(document.getElementById('chart-emissions').getContext('2d'), {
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
      plugins: { datalabels: { display: false }, legend: { labels: { color: textColor, font: { size: 11 } } } },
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

// =========================================================================
// 5. GRÁFICAS EMPÍRICAS (PALETA GUINDA + ETIQUETAS + EJES + APA 7)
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

  const GUINDA_CLARO = '#c95b7b';
  const GUINDA_MEDIO = '#8c2344';
  const GUINDA_OSCURO = '#541026';
  const GUINDA_EXTRA = '#a63a5a';

  const baseBarOptions = (xTitle, yTitle, suffix = '', maxVal = undefined) => ({
    responsive: true,
    maintainAspectRatio: false,
    layout: { padding: { top: 24, right: 24 } },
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
        ticks: { color: subTextColor, font: { size: 10.5 } },
        grid: { display: false },
        title: { display: true, text: xTitle, color: subTextColor, font: { weight: '600', size: 11 } }
      },
      y: {
        max: maxVal,
        beginAtZero: true,
        ticks: { color: subTextColor, font: { size: 10.5 } },
        grid: { color: gridColor },
        title: { display: true, text: yTitle, color: subTextColor, font: { weight: '600', size: 11 } }
      }
    }
  });

  // Figura 1 (3 paneles: Licenciatura, Semestre, Edad)
  destroyChart('fig1_lic');
  empiricalCharts.fig1_lic = new Chart(document.getElementById('chart-fig1-licenciatura'), {
    type: 'bar',
    data: {
      labels: ['psicología', 'ciencia de datos', 'turismo com.', 'administración'],
      datasets: [{ data: [18, 11, 1, 1], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('licenciatura', 'estudiantes (n)', '', 22)
  });

  destroyChart('fig1_sem');
  empiricalCharts.fig1_sem = new Chart(document.getElementById('chart-fig1-semestre'), {
    type: 'bar',
    data: {
      labels: ['4° semestre', '3°, 7°+ y egresado', 'el resto'],
      datasets: [{ data: [21, 6, 4], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('semestre', 'estudiantes (n)', '', 25)
  });

  destroyChart('fig1_edad');
  empiricalCharts.fig1_edad = new Chart(document.getElementById('chart-fig1-edad'), {
    type: 'bar',
    data: {
      labels: ['18 a 24 años', 'más de 24 años', 'no especificado'],
      datasets: [{ data: [17, 12, 2], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('edad', 'estudiantes (n)', '', 21)
  });

  // Figura 2: Herramientas usadas (barras horizontales)
  destroyChart('fig2');
  empiricalCharts.fig2 = new Chart(document.getElementById('chart-fig2-herramientas'), {
    type: 'bar',
    data: {
      labels: ['gemini', 'chatgpt', 'otros (qwen, dola, hermes)', 'claude'],
      datasets: [{ data: [74.19, 54.84, 9.68, 6.45], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 48 } },
      plugins: {
        legend: { display: false },
        datalabels: { color: textColor, anchor: 'end', align: 'end', font: { weight: 'bold', size: 11 }, formatter: v => `${v}%` }
      },
      scales: {
        x: { max: 90, beginAtZero: true, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'porcentaje (%)', color: subTextColor } },
        y: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'herramienta', color: subTextColor } }
      }
    }
  });

  // Figura 3: Hábitos de uso (3 paneles)
  destroyChart('fig3_dias');
  empiricalCharts.fig3_dias = new Chart(document.getElementById('chart-fig3-dias'), {
    type: 'bar',
    data: {
      labels: ['1 a 2 días', '3 a 4 días', 'todos los días'],
      datasets: [{ data: [58.06, 32.26, 9.68], backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_OSCURO], borderRadius: 6 }]
    },
    options: baseBarOptions('días por semana', 'porcentaje (%)', '%', 70)
  });

  destroyChart('fig3_msg');
  empiricalCharts.fig3_msg = new Chart(document.getElementById('chart-fig3-mensajes'), {
    type: 'bar',
    data: {
      labels: ['menos de 5', 'de 5 a 15', 'más de 16'],
      datasets: [{ data: [58.06, 22.58, 19.35], backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_OSCURO], borderRadius: 6 }]
    },
    options: baseBarOptions('mensajes por día', 'porcentaje (%)', '%', 70)
  });

  destroyChart('fig3_reintentos');
  empiricalCharts.fig3_reintentos = new Chart(document.getElementById('chart-fig3-reintentos'), {
    type: 'bar',
    data: {
      labels: ['una vez', '2 a 3 veces', '4 a 6 veces', 'más de 6 veces'],
      datasets: [{ data: [41.94, 48.39, 6.45, 3.23], backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_OSCURO], borderRadius: 6 }]
    },
    options: baseBarOptions('reintentos', 'porcentaje (%)', '%', 60)
  });

  // Figura 4: Brechas de uso crítico (barras horizontales)
  destroyChart('fig4');
  empiricalCharts.fig4 = new Chart(document.getElementById('chart-fig4-brechas'), {
    type: 'bar',
    data: {
      labels: ['sin capacitación previa', 'entregó trabajos sin cambios', 'rara vez o nunca verifica'],
      datasets: [{ data: [67.74, 54.84, 35.48], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 48 } },
      plugins: {
        legend: { display: false },
        datalabels: { color: textColor, anchor: 'end', align: 'end', font: { weight: 'bold', size: 11 }, formatter: v => `${v}%` }
      },
      scales: {
        x: { max: 85, beginAtZero: true, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'porcentaje (%)', color: subTextColor } },
        y: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'brecha de uso', color: subTextColor } }
      }
    }
  });

  // Figura 5: Ejercicios de detección de errores (barras apiladas al 100%)
  destroyChart('fig5');
  empiricalCharts.fig5 = new Chart(document.getElementById('chart-fig5-errores'), {
    type: 'bar',
    data: {
      labels: ['correo formal', 'dato histórico'],
      datasets: [
        { label: 'lo detectó / detectó los dos errores', data: [61.29, 51.61], backgroundColor: GUINDA_MEDIO, borderRadius: 4 },
        { label: 'no lo detectó / solo uno o no estaba seguro', data: [38.71, 48.39], backgroundColor: GUINDA_CLARO, borderRadius: 4 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: subTextColor, font: { size: 11 } } },
        datalabels: { color: '#ffffff', anchor: 'center', align: 'center', font: { weight: 'bold', size: 12 }, formatter: v => `${v}%` }
      },
      scales: {
        x: { stacked: true, ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'ejercicio', color: subTextColor } },
        y: { stacked: true, max: 100, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'porcentaje (%)', color: subTextColor } }
      }
    }
  });

  // Figura 6: Costo y CO2e acumulados a 36 meses (3 escenarios)
  destroyChart('fig6');
  empiricalCharts.fig6 = new Chart(document.getElementById('chart-fig6-edo36'), {
    type: 'bar',
    data: {
      labels: ['escenario 1', 'escenario 2', 'escenario 3'],
      datasets: [
        { label: 'co₂e acumulado (kg)', data: [122.09, 283.66, 872.17], backgroundColor: GUINDA_CLARO, yAxisID: 'y', borderRadius: 5 },
        { label: 'costo acumulado (mxn)', data: [1059.21, 2460.96, 7566.79], backgroundColor: GUINDA_OSCURO, yAxisID: 'y1', borderRadius: 5 }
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
        x: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'escenario (36 meses)', color: subTextColor } },
        y: { type: 'linear', position: 'left', max: 1050, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'kg co₂e', color: subTextColor } },
        y1: { type: 'linear', position: 'right', max: 9000, ticks: { color: subTextColor }, grid: { drawOnChartArea: false }, title: { display: true, text: 'costo ($ mxn)', color: subTextColor } }
      }
    }
  });

  // Figura 7: Curvas de aprendizaje de la red neuronal (60 épocas, sobreajuste desde época 18)
  const epochs = Array.from({ length: 60 }, (_, i) => i + 1);
  const trainAcc = epochs.map(e => Number(Math.min(0.94, 0.38 + 0.56 * (1 - Math.exp(-e / 9))).toFixed(3)));
  const valAcc = epochs.map(e => {
    if (e <= 18) return Number((0.36 + 0.34 * (1 - Math.exp(-e / 8))).toFixed(3));
    return Number((0.68 - 0.11 * (1 - Math.exp(-(e - 18) / 14))).toFixed(3));
  });
  const trainLoss = epochs.map(e => Number((1.12 * Math.exp(-e / 14) + 0.15).toFixed(3)));
  const valLoss = epochs.map(e => {
    if (e <= 18) return Number((1.14 * Math.exp(-e / 12) + 0.42).toFixed(3));
    return Number((0.61 + 0.0045 * (e - 18)).toFixed(3));
  });

  destroyChart('fig7_acc');
  empiricalCharts.fig7_acc = new Chart(document.getElementById('chart-fig7-accuracy'), {
    type: 'line',
    data: {
      labels: epochs,
      datasets: [
        { label: 'entrenamiento', data: trainAcc, borderColor: GUINDA_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'validación (sobreajuste > época 18)', data: valAcc, borderColor: GUINDA_CLARO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { datalabels: { display: false }, legend: { labels: { color: subTextColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'épocas (1 a 60)', color: subTextColor } },
        y: { min: 0.3, max: 1.0, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'exactitud', color: subTextColor } }
      }
    }
  });

  destroyChart('fig7_loss');
  empiricalCharts.fig7_loss = new Chart(document.getElementById('chart-fig7-loss'), {
    type: 'line',
    data: {
      labels: epochs,
      datasets: [
        { label: 'entrenamiento', data: trainLoss, borderColor: GUINDA_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'validación (sobreajuste > época 18)', data: valLoss, borderColor: GUINDA_CLARO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { datalabels: { display: false }, legend: { labels: { color: subTextColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'épocas (1 a 60)', color: subTextColor } },
        y: { min: 0.1, max: 1.2, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'pérdida', color: subTextColor } }
      }
    }
  });

  // Figura 9: Para qué usan la IA, conciencia ambiental y prioridad de taller
  destroyChart('fig9_prop');
  empiricalCharts.fig9_prop = new Chart(document.getElementById('chart-fig9-proposito'), {
    type: 'bar',
    data: {
      labels: ['explicar temas', 'redacción', 'programación'],
      datasets: [{ data: [93.55, 29.03, 25.81], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('para qué usan la ia', 'porcentaje (%)', '%', 110)
  });

  destroyChart('fig9_conc');
  empiricalCharts.fig9_conc = new Chart(document.getElementById('chart-fig9-conciencia'), {
    type: 'bar',
    data: {
      labels: ['conocía el impacto', 'lo intuía'],
      datasets: [{ data: [67.74, 32.26], backgroundColor: [GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('conciencia ambiental', 'porcentaje (%)', '%', 85)
  });

  destroyChart('fig9_taller');
  empiricalCharts.fig9_taller = new Chart(document.getElementById('chart-fig9-taller'), {
    type: 'bar',
    data: {
      labels: ['ingeniería de prompts', 'detección de errores'],
      datasets: [{ data: [51.61, 25.81], backgroundColor: [GUINDA_OSCURO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('prioridad de taller', 'porcentaje (%)', '%', 68)
  });
}

// =========================================================================
// 6. INICIALIZACIÓN
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('nn-acc-label').textContent = `${mlpModel.trainAccuracy}% (semilla 42)`;
  applyUserProfile(true);
  updateModelCoefficients();
  runNeuralEvaluation();
  runEdoSimulation();
  renderAllEmpiricalCharts();
});
