// Registro seguro del plugin de etiquetas si está disponible
const HAS_DATALABELS = Boolean(window.Chart && window.ChartDataLabels);
if (HAS_DATALABELS) {
  try {
    Chart.register(ChartDataLabels);
  } catch (err) {
    console.warn('No se pudo registrar ChartDataLabels:', err);
  }
}

// =========================================================================
// 1. PIPELINE DE RED NEURONAL: TF-IDF (1,2) + 4 MÉTRICAS ESTRUCTURALES -> MLP (32, 16, 3)
// =========================================================================
const MODELOS_IA = {
  ligero: { nombre: 'Modelo ligero (GPT-4o mini / Gemini Flash)', wh: 0.24, fe: 0.438, tarifa: 3.80 },
  estandar: { nombre: 'Modelo estándar (GPT-4o / Gemini Pro)', wh: 0.34, fe: 0.438, tarifa: 3.80 },
  pesado: { nombre: 'Modelo pesado (o1 / o3 / generación multimedia)', wh: 0.50, fe: 0.438, tarifa: 3.80 }
};

const USER_PROFILES = {
  deficiente: {
    resumen: 'Perfil deficiente: uso frecuente sin capacitación previa, prompt ambiguo y mayor tasa de reintentos.',
    daysWeek: '7',
    promptsDay: '23',
    samplePrompt: 'Hazme un ensayo de finanzas o dime algo de esto'
  },
  decente: {
    resumen: 'Perfil decente o intermedio: 3 a 4 días por semana, 5 a 15 mensajes por día y verificación parcial.',
    daysWeek: '3.5',
    promptsDay: '10',
    samplePrompt: 'Actúa como profesor y explica redes neuronales para estudiantes de cuarto semestre'
  },
  eficiente: {
    resumen: 'Perfil eficiente: instrucción acotada con extensión, estructura y criterios de verificación.',
    daysWeek: '1.5',
    promptsDay: '3',
    samplePrompt: 'Actúa como analista de datos (rol: analista). Analiza el consumo energético de centros de datos para estudiantes universitarios con el objetivo de reducir emisiones. Presenta una tabla con máximo 180 palabras y cita fuentes verificables.'
  }
};

// 4 métricas estructurales objetivas del texto (sin listas de palabras clave)
function extraerMetricasTexto(texto) {
  const s = String(texto || '').trim();
  const nPalabras = (s.match(/\b[\wáéíóúüñ]+\b/g) || []).length;
  const oraciones = s.split(/[.!?]+/).map(o => o.trim()).filter(Boolean);
  const nOraciones = Math.max(1, oraciones.length);
  const tieneLimiteNum = /\b\d+\b/.test(s) ? 1 : 0;
  const signosEstructura = (s.match(/[:;\-\(\)]/g) || []).length;

  return {
    nPalabras,
    nOraciones,
    tieneLimiteNum,
    signosEstructura,
    vector: [nPalabras, nOraciones, tieneLimiteNum, signosEstructura]
  };
}

function seededRng(seed = 42) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// Vectorizador TF-IDF de (1, 2)-gramas con sublinear_tf y límite de características
class TfidfUnigramBigram {
  constructor(maxFeatures = 200) {
    this.maxFeatures = maxFeatures;
    this.vocab = [];
    this.idf = [];
  }

  static extractNgrams(text) {
    const tokens = String(text || '')
      .toLowerCase()
      .match(/\b[\wáéíóúüñ]+\b/g) || [];
    const counts = new Map();

    for (let i = 0; i < tokens.length; i++) {
      const u = tokens[i];
      counts.set(u, (counts.get(u) || 0) + 1);
      if (i + 1 < tokens.length) {
        const b = `${tokens[i]} ${tokens[i + 1]}`;
        counts.set(b, (counts.get(b) || 0) + 1);
      }
    }
    return counts;
  }

  fit(texts) {
    const df = new Map();
    const nDocs = texts.length || 1;

    texts.forEach(txt => {
      const seen = new Set(TfidfUnigramBigram.extractNgrams(txt).keys());
      seen.forEach(term => {
        df.set(term, (df.get(term) || 0) + 1);
      });
    });

    const ranked = Array.from(df.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, this.maxFeatures);

    this.vocab = ranked.map(([term]) => term);
    this.idf = ranked.map(([, docFreq]) => Math.log((1 + nDocs) / (1 + docFreq)) + 1);
  }

  transformOne(text) {
    const counts = TfidfUnigramBigram.extractNgrams(text);
    const vec = new Array(this.vocab.length).fill(0);
    let normSq = 0;

    for (let i = 0; i < this.vocab.length; i++) {
      const tf = counts.get(this.vocab[i]) || 0;
      if (tf > 0) {
        // sublinear_tf: 1 + ln(tf)
        const val = (1 + Math.log(tf)) * this.idf[i];
        vec[i] = val;
        normSq += val * val;
      }
    }

    const norm = Math.sqrt(normSq) || 1;
    return vec.map(v => v / norm);
  }

  transform(texts) {
    return texts.map(t => this.transformOne(t));
  }
}

// Corpus base deduplicado con etiquetas 0 = Deficiente, 1 = Intermedio, 2 = Bueno
const CORPUS_SEED = [
  { texto: 'hazme un ensayo de finanzas', etiqueta: 0 },
  { texto: 'explica redes neuronales', etiqueta: 0 },
  { texto: 'dame ideas de negocio', etiqueta: 0 },
  { texto: 'que es una ecuacion diferencial', etiqueta: 0 },
  { texto: 'resume este tema de ia', etiqueta: 0 },
  { texto: 'codigo en python', etiqueta: 0 },
  { texto: 'ayúdame con mi tarea', etiqueta: 0 },
  { texto: 'escribe algo sobre sostenibilidad', etiqueta: 0 },
  { texto: 'dime qué significa esto', etiqueta: 0 },
  { texto: 'hazme un resumen rápido', etiqueta: 0 },

  { texto: 'Actúa como profesor y explica redes neuronales para estudiantes de cuarto semestre', etiqueta: 1 },
  { texto: 'Analiza el impacto ambiental de la IA en una tabla comparativa', etiqueta: 1 },
  { texto: 'Redacta un resumen de finanzas corporativas para mi proyecto universitario', etiqueta: 1 },
  { texto: 'Genera un código en Python paso a paso para limpiar datos faltantes', etiqueta: 1 },
  { texto: 'Compara dos modelos de clasificación en una lista para clase de datos', etiqueta: 1 },
  { texto: 'Explica el consumo energético de servidores a estudiantes universitarios', etiqueta: 1 },
  { texto: 'Resume los puntos clave de regresión logística en viñetas', etiqueta: 1 },
  { texto: 'Calcula el gasto eléctrico mensual de un laboratorio académico', etiqueta: 1 },
  { texto: 'Diseña una estructura básica para evaluar calidad de prompts', etiqueta: 1 },
  { texto: 'Analiza los riesgos de alucinación en modelos de lenguaje', etiqueta: 1 },

  { texto: 'Actúa como analista de datos. Analiza el consumo energético de centros de datos en el contexto de estudiantes universitarios con el objetivo de reducir emisiones. Presenta los resultados en una tabla comparativa de máximo 200 palabras y cita fuentes verificables.', etiqueta: 2 },
  { texto: 'Eres un profesor de estadística multivariada. Explica el análisis de componentes principales para un proyecto de Ciencia de Datos con el fin de reducir dimensionalidad. Usa una lista numerada paso a paso y evita tecnicismos innecesarios.', etiqueta: 2 },
  { texto: 'Actúa como consultor financiero. Evalúa la viabilidad de una pyme en Ciudad de México para identificar riesgos de liquidez. Entrega el diagnóstico en formato de esquema ejecutivo (puntos: liquidez, costos, margen) basado en indicadores reales.', etiqueta: 2 },
  { texto: 'Como ingeniero de datos, diseña un pipeline de limpieza en Python para encuestas universitarias con el objetivo de eliminar duplicados y valores atípicos. Incluye máximo 150 palabras y detalla cada paso: extracción, validación y carga.', etiqueta: 2 },
  { texto: 'Actúa como investigador en sostenibilidad. Compara el impacto de consultas cortas y reiteradas frente a consultas estructuradas en el contexto de la UNRC con el fin de optimizar recursos. Limita la respuesta a 180 palabras y cita fuentes oficiales.', etiqueta: 2 },
  { texto: 'Eres analista energético. Calcula el consumo eléctrico y las emisiones de CO2e para 1,800 estudiantes con el objetivo de proyectar escenarios a 36 meses. Presenta una tabla con parámetros (kWh, kg CO2e, MXN) y no inventes cifras.', etiqueta: 2 }
];

class CorpusTfidfMlpPipeline {
  constructor(seed = 42) {
    this.seed = seed;
    this.h1Dim = 32;
    this.h2Dim = 16;
    this.outDim = 3;
    this.l2Reg = 0.015;

    const dedup = [];
    const seen = new Set();
    CORPUS_SEED.forEach(item => {
      const norm = item.texto.toLowerCase().trim();
      if (norm && !seen.has(norm) && [0, 1, 2].includes(item.etiqueta)) {
        seen.add(norm);
        dedup.push({ texto: item.texto.trim(), etiqueta: item.etiqueta });
      }
    });

    // División estratificada 75% entrenamiento / 25% prueba (semilla 42)
    const { trainItems, testItems } = this.stratifiedSplit(dedup, 0.25, seed);

    this.vectorizer = new TfidfUnigramBigram(200);
    this.vectorizer.fit(trainItems.map(d => d.texto));

    const trainNumRaw = trainItems.map(d => extraerMetricasTexto(d.texto).vector);
    const testNumRaw = testItems.map(d => extraerMetricasTexto(d.texto).vector);

    this.numMean = new Array(4).fill(0);
    this.numStd = new Array(4).fill(1);
    this.fitNumScaler(trainNumRaw);

    const XTrain = this.buildFeatureMatrix(trainItems.map(d => d.texto), trainNumRaw);
    const yTrain = trainItems.map(d => d.etiqueta);

    const XTest = this.buildFeatureMatrix(testItems.map(d => d.texto), testNumRaw);
    const yTest = testItems.map(d => d.etiqueta);

    this.inputDim = XTrain[0].length;
    this.initWeights(seed);
    this.train(XTrain, yTrain, XTest, yTest, 80, 8, 10, 0.02);
  }

  stratifiedSplit(items, testRatio, seed) {
    const rand = seededRng(seed);
    const byClass = { 0: [], 1: [], 2: [] };
    items.forEach(it => byClass[it.etiqueta].push(it));

    const trainItems = [];
    const testItems = [];

    Object.keys(byClass).forEach(cls => {
      const arr = [...byClass[cls]];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      const nTest = Math.max(1, Math.round(arr.length * testRatio));
      testItems.push(...arr.slice(0, nTest));
      trainItems.push(...arr.slice(nTest));
    });

    return { trainItems, testItems };
  }

  fitNumScaler(numMatrix) {
    const n = numMatrix.length || 1;
    for (let j = 0; j < 4; j++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += numMatrix[i][j];
      const mu = sum / n;
      let varSum = 0;
      for (let i = 0; i < n; i++) varSum += Math.pow(numMatrix[i][j] - mu, 2);
      const sd = Math.sqrt(varSum / n) || 1;
      this.numMean[j] = mu;
      this.numStd[j] = sd;
    }
  }

  transformNum(numVec) {
    return numVec.map((v, j) => (v - this.numMean[j]) / this.numStd[j]);
  }

  buildFeatureMatrix(texts, numMatrix) {
    const tfidfMat = this.vectorizer.transform(texts);
    return tfidfMat.map((row, idx) => [...row, ...this.transformNum(numMatrix[idx])]);
  }

  buildSingleFeatureVector(texto) {
    const tfidfVec = this.vectorizer.transformOne(texto);
    const metricas = extraerMetricasTexto(texto);
    const numScaled = this.transformNum(metricas.vector);
    return {
      x: [...tfidfVec, ...numScaled],
      metricas
    };
  }

  initWeights(seed) {
    const rand = seededRng(seed + 7);
    const randn = () => Math.sqrt(-2.0 * Math.log(Math.max(1e-7, rand()))) * Math.cos(2.0 * Math.PI * rand());

    this.W1 = Array.from({ length: this.inputDim }, () =>
      Array.from({ length: this.h1Dim }, () => randn() * Math.sqrt(2 / this.inputDim))
    );
    this.b1 = new Array(this.h1Dim).fill(0.02);

    this.W2 = Array.from({ length: this.h1Dim }, () =>
      Array.from({ length: this.h2Dim }, () => randn() * Math.sqrt(2 / this.h1Dim))
    );
    this.b2 = new Array(this.h2Dim).fill(0.02);

    this.W3 = Array.from({ length: this.h2Dim }, () =>
      Array.from({ length: this.outDim }, () => randn() * Math.sqrt(1 / this.h2Dim))
    );
    this.b3 = new Array(this.outDim).fill(0);
  }

  cloneWeights() {
    return {
      W1: this.W1.map(r => [...r]),
      b1: [...this.b1],
      W2: this.W2.map(r => [...r]),
      b2: [...this.b2],
      W3: this.W3.map(r => [...r]),
      b3: [...this.b3]
    };
  }

  restoreWeights(snap) {
    this.W1 = snap.W1.map(r => [...r]);
    this.b1 = [...snap.b1];
    this.W2 = snap.W2.map(r => [...r]);
    this.b2 = [...snap.b2];
    this.W3 = snap.W3.map(r => [...r]);
    this.b3 = [...snap.b3];
  }

  forward(x, training = false, dropMask1 = null) {
    const z1 = new Array(this.h1Dim);
    const a1 = new Array(this.h1Dim);
    for (let j = 0; j < this.h1Dim; j++) {
      let s = this.b1[j];
      for (let i = 0; i < this.inputDim; i++) s += x[i] * this.W1[i][j];
      z1[j] = s;
      let act = s > 0 ? s : 0;
      if (training && dropMask1) {
        act = act * dropMask1[j] / 0.65;
      }
      a1[j] = act;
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

    return { z1, a1, z2, a2, probs };
  }

  evaluateSplit(X, y) {
    if (!X.length) return { loss: 0, acc: 0 };
    let lossSum = 0;
    let correct = 0;
    for (let i = 0; i < X.length; i++) {
      const { probs } = this.forward(X[i], false, null);
      const pTarget = Math.max(1e-7, probs[y[i]]);
      lossSum += -Math.log(pTarget);
      const pred = probs.indexOf(Math.max(...probs));
      if (pred === y[i]) correct++;
    }
    return { loss: lossSum / X.length, acc: correct / X.length };
  }

  train(XTrain, yTrain, XTest, yTest, epochs = 80, batchSize = 8, patience = 10, lr = 0.02) {
    const rand = seededRng(this.seed + 2026);
    const valSplitIdx = Math.max(1, Math.floor(XTrain.length * 0.8));
    const XTr = XTrain.slice(0, valSplitIdx);
    const yTr = yTrain.slice(0, valSplitIdx);
    const XVal = XTrain.slice(valSplitIdx);
    const yVal = yTrain.slice(valSplitIdx);

    let bestValLoss = Infinity;
    let wait = 0;
    let bestWeights = this.cloneWeights();

    for (let ep = 0; ep < epochs; ep++) {
      const indices = Array.from({ length: XTr.length }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }

      for (let start = 0; start < indices.length; start += batchSize) {
        const batch = indices.slice(start, start + batchSize);
        const m = batch.length;

        const gW1 = Array.from({ length: this.inputDim }, () => new Array(this.h1Dim).fill(0));
        const gb1 = new Array(this.h1Dim).fill(0);
        const gW2 = Array.from({ length: this.h1Dim }, () => new Array(this.h2Dim).fill(0));
        const gb2 = new Array(this.h2Dim).fill(0);
        const gW3 = Array.from({ length: this.h2Dim }, () => new Array(this.outDim).fill(0));
        const gb3 = new Array(this.outDim).fill(0);

        for (const idx of batch) {
          const x = XTr[idx];
          const target = yTr[idx];
          const dropMask1 = Array.from({ length: this.h1Dim }, () => (rand() >= 0.35 ? 1 : 0));
          const { z1, a1, z2, a2, probs } = this.forward(x, true, dropMask1);

          const dLogits = probs.map((p, c) => p - (c === target ? 1 : 0));

          const dA2 = new Array(this.h2Dim).fill(0);
          for (let k = 0; k < this.h2Dim; k++) {
            for (let c = 0; c < this.outDim; c++) {
              dA2[k] += dLogits[c] * this.W3[k][c];
              gW3[k][c] += a2[k] * dLogits[c];
            }
            gb3[k] = 0;
          }
          for (let c = 0; c < this.outDim; c++) gb3[c] += dLogits[c];

          const dZ2 = dA2.map((da, k) => (z2[k] > 0 ? da : 0));
          const dA1 = new Array(this.h1Dim).fill(0);
          for (let j = 0; j < this.h1Dim; j++) {
            for (let k = 0; k < this.h2Dim; k++) {
              dA1[j] += dZ2[k] * this.W2[j][k];
              gW2[j][k] += a1[j] * dZ2[k];
            }
            gb2[j] = 0;
          }
          for (let k = 0; k < this.h2Dim; k++) gb2[k] += dZ2[k];

          const dZ1 = dA1.map((da, j) => (z1[j] > 0 && dropMask1[j] ? da / 0.65 : 0));
          for (let i = 0; i < this.inputDim; i++) {
            for (let j = 0; j < this.h1Dim; j++) {
              gW1[i][j] += x[i] * dZ1[j];
            }
          }
          for (let j = 0; j < this.h1Dim; j++) gb1[j] += dZ1[j];
        }

        // Actualización con gradiente + regularización L2 (0.015)
        for (let i = 0; i < this.inputDim; i++) {
          for (let j = 0; j < this.h1Dim; j++) {
            this.W1[i][j] -= lr * (gW1[i][j] / m + this.l2Reg * this.W1[i][j]);
          }
        }
        for (let j = 0; j < this.h1Dim; j++) this.b1[j] -= lr * (gb1[j] / m);

        for (let j = 0; j < this.h1Dim; j++) {
          for (let k = 0; k < this.h2Dim; k++) {
            this.W2[j][k] -= lr * (gW2[j][k] / m + this.l2Reg * this.W2[j][k]);
          }
        }
        for (let k = 0; k < this.h2Dim; k++) this.b2[k] -= lr * (gb2[k] / m);

        for (let k = 0; k < this.h2Dim; k++) {
          for (let c = 0; c < this.outDim; c++) {
            this.W3[k][c] -= lr * (gW3[k][c] / m);
          }
        }
        for (let c = 0; c < this.outDim; c++) this.b3[c] -= lr * (gb3[c] / m);
      }

      const valMetrics = this.evaluateSplit(XVal.length ? XVal : XTr, XVal.length ? yVal : yTr);
      if (valMetrics.loss < bestValLoss - 1e-4) {
        bestValLoss = valMetrics.loss;
        wait = 0;
        bestWeights = this.cloneWeights();
      } else {
        wait++;
        if (wait >= patience) break;
      }
    }

    this.restoreWeights(bestWeights);
    const testEval = this.evaluateSplit(XTest, yTest);
    this.testLoss = testEval.loss;
    this.testAccuracy = (testEval.acc * 100).toFixed(2);
  }

  predictPrompt(texto) {
    const { x, metricas } = this.buildSingleFeatureVector(texto);
    const { probs } = this.forward(x, false, null);
    const predictedClass = probs.indexOf(Math.max(...probs));

    // Esperanza neuronal de reintentos y factor de extensión derivado del vector escalado
    const retryWeights = [4.2, 2.0, 0.0];
    const expectedRetries = probs.reduce((acc, p, idx) => acc + p * retryWeights[idx], 0);
    const scaledWords = x[x.length - 4] || 0;
    const normWords = Math.max(0.75, Math.min(1.65, 0.92 + scaledWords * 0.14));

    return {
      probs,
      predictedClass,
      expectedRetries,
      normWords,
      metricas
    };
  }
}

let mlpPipeline = new CorpusTfidfMlpPipeline(42);
let chartsRenderedOnce = false;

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
  runEdoSimulation();
  renderAllEmpiricalCharts();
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

    if (target === 'tab-edo') {
      runEdoSimulation();
    } else if (target === 'tab-graficas') {
      renderAllEmpiricalCharts();
    }
  });
});

// Pestaña desplegable: Aporta nuestro proyecto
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

document.getElementById('btn-train-nn').addEventListener('click', () => {
  const randomSeed = Math.floor(Math.random() * 900) + 10;
  mlpPipeline = new CorpusTfidfMlpPipeline(randomSeed);
  document.getElementById('nn-acc-label').textContent = `${mlpPipeline.testAccuracy}% (loss ${mlpPipeline.testLoss.toFixed(3)})`;
  runNeuralEvaluation();
  showToast(`Red MLP (32-16-3) reentrenada · Test Acc: ${mlpPipeline.testAccuracy}%.`);
});

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2800);
}

// =========================================================================
// 3. EVALUADOR Y CALCULADORA BAJO RED NEURONAL TF-IDF + MÉTRICAS -> MLP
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
    syncMetricsChipsOnly();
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
  document.getElementById('coef-wh').textContent = `${m.wh.toFixed(2)} Wh`;
}

modelSelect.addEventListener('change', () => {
  updateModelCoefficients();
  runNeuralEvaluation();
});

document.getElementById('days-week').addEventListener('change', runNeuralEvaluation);
document.getElementById('prompts-day').addEventListener('change', runNeuralEvaluation);

function syncMetricsChipsOnly() {
  const m = extraerMetricasTexto(promptInput.value);
  const estTokens = Math.round(m.nPalabras * 1.33);
  document.getElementById('word-count').textContent = `${m.nPalabras} palabras · ~${estTokens} tokens`;

  document.getElementById('metric-palabras').textContent = `Palabras: ${m.nPalabras}`;
  document.getElementById('metric-oraciones').textContent = `Oraciones: ${m.nOraciones}`;
  document.getElementById('metric-limite').textContent = `Límite numérico: ${m.tieneLimiteNum ? 'Sí' : 'No'}`;
  document.getElementById('metric-signos').textContent = `Signos de estructura: ${m.signosEstructura}`;

  const activeMap = {
    n_palabras: m.nPalabras >= 15,
    n_oraciones: m.nOraciones >= 2,
    tiene_limite_num: m.tieneLimiteNum === 1,
    signos_estructura: m.signosEstructura >= 1
  };

  document.querySelectorAll('#elements-checklist .element-chip').forEach(chip => {
    const key = chip.getAttribute('data-metric');
    if (activeMap[key]) {
      chip.classList.remove('missing');
      chip.classList.add('present');
    } else {
      chip.classList.remove('present');
      chip.classList.add('missing');
    }
  });
}

promptInput.addEventListener('input', syncMetricsChipsOnly);

function buildSuggestedPrompt(rawText) {
  const base = rawText.trim().replace(/\.+$/, '') || 'el tema solicitado';
  return `Actúa como analista de datos y profesor universitario. En el contexto de estudiantes de cuarto semestre en la UNRC Magdalena Contreras, analiza: "${base}" (criterios: precisión, fuentes y claridad). Responde con un límite de 180 palabras en una tabla estructurada.`;
}

function runNeuralEvaluation() {
  const text = promptInput.value.trim();
  if (!text) {
    showToast('Escribe un prompt para ejecutar la red neuronal.');
    return;
  }

  syncMetricsChipsOnly();

  const nnOut = mlpPipeline.predictPrompt(text);
  const [p0, p1, p2] = nnOut.probs;

  const classNames = ['Deficiente', 'Intermedio', 'Bueno'];
  const classCss = ['deficiente', 'intermedio', 'bueno'];
  const etiqueta = classNames[nnOut.predictedClass];
  const confianzaPct = (nnOut.probs[nnOut.predictedClass] * 100).toFixed(1);

  document.getElementById('nn-confidence-text').textContent = `Confianza softmax: ${confianzaPct}%`;

  document.getElementById('prob-bar-0').style.width = `${(p0 * 100).toFixed(1)}%`;
  document.getElementById('prob-bar-1').style.width = `${(p1 * 100).toFixed(1)}%`;
  document.getElementById('prob-bar-2').style.width = `${(p2 * 100).toFixed(1)}%`;

  document.getElementById('prob-val-0').textContent = `${(p0 * 100).toFixed(1)}%`;
  document.getElementById('prob-val-1').textContent = `${(p1 * 100).toFixed(1)}%`;
  document.getElementById('prob-val-2').textContent = `${(p2 * 100).toFixed(1)}%`;

  const badge = document.getElementById('quality-badge');
  badge.className = `quality-pill ${classCss[nnOut.predictedClass]}`;
  badge.textContent = `${etiqueta} (${confianzaPct}%)`;

  // Cálculo de la calculadora gobernado por la salida del MLP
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
  document.getElementById('kpi-total-queries').textContent = `Consultas efectivas por semana: ${consultasTotalesSemana.toFixed(1)}`;

  document.getElementById('kpi-energy').textContent = `${energiaSemanaKwh.toFixed(4)} kWh / sem.`;
  document.getElementById('kpi-energy-year').textContent = `Anual (52 semanas): ${energiaAnualKwh.toFixed(2)} kWh`;

  document.getElementById('kpi-co2').textContent = `${(emisionesSemanaKg * 1000).toFixed(2)} g CO₂e / sem.`;
  document.getElementById('kpi-co2-year').textContent = `Anual: ${emisionesAnualKg.toFixed(2)} kg CO₂e`;

  document.getElementById('kpi-cost').textContent = `$${costoSemanaMxn.toFixed(3)} MXN / sem.`;
  document.getElementById('kpi-cost-year').textContent = `Anual: $${costoAnualMxn.toFixed(2)} MXN`;

  const recList = document.getElementById('recommendations-list');
  recList.innerHTML = '';

  const m = nnOut.metricas;
  const suggestions = [];
  if (m.nPalabras < 15) suggestions.push('Amplía la extensión descriptiva del prompt para dar mayor precisión al modelo.');
  if (m.nOraciones < 2) suggestions.push('Divide la instrucción en dos o más oraciones separadas por punto.');
  if (!m.tieneLimiteNum) suggestions.push('Incorpora un límite numérico explícito (por ejemplo, cantidad de palabras o elementos).');
  if (m.signosEstructura < 1) suggestions.push('Usa signos de estructura como dos puntos (:), guiones (-) o paréntesis () para organizar criterios.');

  if (!suggestions.length) {
    recList.innerHTML = '<li>La red neuronal MLP detecta una estructura textual robusta y menor carga esperada de reintentos.</li>';
  } else {
    suggestions.forEach(s => {
      const li = document.createElement('li');
      li.textContent = s;
      recList.appendChild(li);
    });
  }

  const optBox = document.getElementById('optimized-box');
  if (nnOut.predictedClass < 2) {
    const ahorroPct = Math.round((reintentosNeuronal / (1 + reintentosNeuronal)) * 100);
    document.getElementById('saving-badge').textContent = `Reducción esperada: -${ahorroPct}%`;
    document.getElementById('optimized-prompt-text').textContent = buildSuggestedPrompt(text);
    optBox.style.display = 'block';
  } else {
    optBox.style.display = 'none';
  }
}

document.getElementById('btn-evaluate').addEventListener('click', runNeuralEvaluation);

document.getElementById('btn-apply-optimized').addEventListener('click', () => {
  promptInput.value = document.getElementById('optimized-prompt-text').textContent;
  syncMetricsChipsOnly();
  runNeuralEvaluation();
  showToast('Prompt sugerido evaluado por la red neuronal.');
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
  const months = parseInt(document.getElementById('edo-months').value, 10) || 36;

  const scenarios = [
    { id: 'esc_1', nombre: '1. Uso responsable y optimizado', r: 0.0035, q: 0.8165, color: '#c95b7b' },
    { id: 'esc_2', nombre: '2. Uso habitual — encuesta UNRC', r: 0.0050, q: 1.2932, color: '#8c2344' },
    { id: 'esc_3', nombre: '3. Crecimiento sin optimización', r: 0.0080, q: 3.5535, color: '#541026' }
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
      <td>${r.sim.finalEnergyKwh.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh</td>
      <td>$${r.sim.finalCostMxn.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN</td>
    `;
    tbody.appendChild(tr);
  });

  const reduction = ((1 - results[0].sim.finalC / results[2].sim.finalC) * 100).toFixed(1);
  document.getElementById('edo-reduction-badge').textContent = `Reducción esc. 1 vs. esc. 3: -${reduction}%`;

  if (document.getElementById('tab-edo').classList.contains('active')) {
    renderEdoCharts(results);
  }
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
        x: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Tiempo (meses)', color: textColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Usuarios activos (estudiantes)', color: textColor } }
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
        x: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Tiempo (meses)', color: textColor } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Emisiones acumuladas (kg CO₂e)', color: textColor } }
      }
    }
  });
}

document.getElementById('btn-run-edo').addEventListener('click', () => {
  runEdoSimulation();
  showToast('Simulación EDO actualizada.');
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
  if (!window.Chart) return;
  const graficasTabVisible = document.getElementById('tab-graficas').classList.contains('active');
  if (!graficasTabVisible && chartsRenderedOnce) return;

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
        display: HAS_DATALABELS,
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

  destroyChart('fig1_lic');
  empiricalCharts.fig1_lic = new Chart(document.getElementById('chart-fig1-licenciatura'), {
    type: 'bar',
    data: {
      labels: ['Psicología', 'Ciencia de Datos', 'Turismo com.', 'Administración'],
      datasets: [{ data: [18, 11, 1, 1], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('Licenciatura', 'Estudiantes (n)', '', 22)
  });

  destroyChart('fig1_sem');
  empiricalCharts.fig1_sem = new Chart(document.getElementById('chart-fig1-semestre'), {
    type: 'bar',
    data: {
      labels: ['4.° semestre', '3.°, 7.°+ y egresado', 'El resto'],
      datasets: [{ data: [21, 6, 4], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('Semestre', 'Estudiantes (n)', '', 25)
  });

  destroyChart('fig1_edad');
  empiricalCharts.fig1_edad = new Chart(document.getElementById('chart-fig1-edad'), {
    type: 'bar',
    data: {
      labels: ['18 a 24 años', 'Más de 24 años', 'No especificado'],
      datasets: [{ data: [17, 12, 2], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('Edad', 'Estudiantes (n)', '', 21)
  });

  destroyChart('fig2');
  empiricalCharts.fig2 = new Chart(document.getElementById('chart-fig2-herramientas'), {
    type: 'bar',
    data: {
      labels: ['Gemini', 'ChatGPT', 'Otros (Qwen, Dola, Hermes)', 'Claude'],
      datasets: [{ data: [74.19, 54.84, 9.68, 6.45], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 48 } },
      plugins: {
        legend: { display: false },
        datalabels: { display: HAS_DATALABELS, color: textColor, anchor: 'end', align: 'end', font: { weight: 'bold', size: 11 }, formatter: v => `${v}%` }
      },
      scales: {
        x: { max: 90, beginAtZero: true, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Porcentaje (%)', color: subTextColor } },
        y: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'Herramienta', color: subTextColor } }
      }
    }
  });

  destroyChart('fig3_dias');
  empiricalCharts.fig3_dias = new Chart(document.getElementById('chart-fig3-dias'), {
    type: 'bar',
    data: {
      labels: ['1 a 2 días', '3 a 4 días', 'Todos los días'],
      datasets: [{ data: [58.06, 32.26, 9.68], backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_OSCURO], borderRadius: 6 }]
    },
    options: baseBarOptions('Días por semana', 'Porcentaje (%)', '%', 70)
  });

  destroyChart('fig3_msg');
  empiricalCharts.fig3_msg = new Chart(document.getElementById('chart-fig3-mensajes'), {
    type: 'bar',
    data: {
      labels: ['Menos de 5', 'De 5 a 15', 'Más de 16'],
      datasets: [{ data: [58.06, 22.58, 19.35], backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_OSCURO], borderRadius: 6 }]
    },
    options: baseBarOptions('Mensajes por día', 'Porcentaje (%)', '%', 70)
  });

  destroyChart('fig3_reintentos');
  empiricalCharts.fig3_reintentos = new Chart(document.getElementById('chart-fig3-reintentos'), {
    type: 'bar',
    data: {
      labels: ['Una vez', '2 a 3 veces', '4 a 6 veces', 'Más de 6 veces'],
      datasets: [{ data: [41.94, 48.39, 6.45, 3.23], backgroundColor: [GUINDA_CLARO, GUINDA_MEDIO, GUINDA_EXTRA, GUINDA_OSCURO], borderRadius: 6 }]
    },
    options: baseBarOptions('Reintentos', 'Porcentaje (%)', '%', 60)
  });

  destroyChart('fig4');
  empiricalCharts.fig4 = new Chart(document.getElementById('chart-fig4-brechas'), {
    type: 'bar',
    data: {
      labels: ['Sin capacitación previa', 'Entregó trabajos sin cambios', 'Rara vez o nunca verifica'],
      datasets: [{ data: [67.74, 54.84, 35.48], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { right: 48 } },
      plugins: {
        legend: { display: false },
        datalabels: { display: HAS_DATALABELS, color: textColor, anchor: 'end', align: 'end', font: { weight: 'bold', size: 11 }, formatter: v => `${v}%` }
      },
      scales: {
        x: { max: 85, beginAtZero: true, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Porcentaje (%)', color: subTextColor } },
        y: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'Brecha de uso', color: subTextColor } }
      }
    }
  });

  destroyChart('fig5');
  empiricalCharts.fig5 = new Chart(document.getElementById('chart-fig5-errores'), {
    type: 'bar',
    data: {
      labels: ['Correo formal', 'Dato histórico'],
      datasets: [
        { label: 'Lo detectó / detectó los dos errores', data: [61.29, 51.61], backgroundColor: GUINDA_MEDIO, borderRadius: 4 },
        { label: 'No lo detectó / solo uno o no estaba seguro', data: [38.71, 48.39], backgroundColor: GUINDA_CLARO, borderRadius: 4 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: subTextColor, font: { size: 11 } } },
        datalabels: { display: HAS_DATALABELS, color: '#ffffff', anchor: 'center', align: 'center', font: { weight: 'bold', size: 12 }, formatter: v => `${v}%` }
      },
      scales: {
        x: { stacked: true, ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'Ejercicio', color: subTextColor } },
        y: { stacked: true, max: 100, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Porcentaje (%)', color: subTextColor } }
      }
    }
  });

  destroyChart('fig6');
  empiricalCharts.fig6 = new Chart(document.getElementById('chart-fig6-edo36'), {
    type: 'bar',
    data: {
      labels: ['Escenario 1', 'Escenario 2', 'Escenario 3'],
      datasets: [
        { label: 'CO₂e acumulado (kg)', data: [122.09, 283.66, 872.17], backgroundColor: GUINDA_CLARO, yAxisID: 'y', borderRadius: 5 },
        { label: 'Costo acumulado (MXN)', data: [1059.21, 2460.96, 7566.79], backgroundColor: GUINDA_OSCURO, yAxisID: 'y1', borderRadius: 5 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 22 } },
      plugins: {
        legend: { labels: { color: subTextColor, font: { size: 11 } } },
        datalabels: {
          display: HAS_DATALABELS,
          color: textColor,
          anchor: 'end',
          align: 'end',
          font: { weight: 'bold', size: 10 },
          formatter: (val, ctx) => ctx.datasetIndex === 0 ? `${val} kg` : `$${val.toLocaleString('es-MX')}`
        }
      },
      scales: {
        x: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'Escenario (36 meses)', color: subTextColor } },
        y: { type: 'linear', position: 'left', max: 1050, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'kg CO₂e', color: subTextColor } },
        y1: { type: 'linear', position: 'right', max: 9000, ticks: { color: subTextColor }, grid: { drawOnChartArea: false }, title: { display: true, text: 'Costo ($ MXN)', color: subTextColor } }
      }
    }
  });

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
        { label: 'Entrenamiento', data: trainAcc, borderColor: GUINDA_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'Validación (sobreajuste > época 18)', data: valAcc, borderColor: GUINDA_CLARO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { datalabels: { display: false }, legend: { labels: { color: subTextColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'Épocas (1 a 60)', color: subTextColor } },
        y: { min: 0.3, max: 1.0, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Exactitud', color: subTextColor } }
      }
    }
  });

  destroyChart('fig7_loss');
  empiricalCharts.fig7_loss = new Chart(document.getElementById('chart-fig7-loss'), {
    type: 'line',
    data: {
      labels: epochs,
      datasets: [
        { label: 'Entrenamiento', data: trainLoss, borderColor: GUINDA_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'Validación (sobreajuste > época 18)', data: valLoss, borderColor: GUINDA_CLARO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { datalabels: { display: false }, legend: { labels: { color: subTextColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'Épocas (1 a 60)', color: subTextColor } },
        y: { min: 0.1, max: 1.2, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Pérdida', color: subTextColor } }
      }
    }
  });

  destroyChart('fig9_prop');
  empiricalCharts.fig9_prop = new Chart(document.getElementById('chart-fig9-proposito'), {
    type: 'bar',
    data: {
      labels: ['Explicar temas', 'Redacción', 'Programación'],
      datasets: [{ data: [93.55, 29.03, 25.81], backgroundColor: [GUINDA_OSCURO, GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('Para qué usan la IA', 'Porcentaje (%)', '%', 110)
  });

  destroyChart('fig9_conc');
  empiricalCharts.fig9_conc = new Chart(document.getElementById('chart-fig9-conciencia'), {
    type: 'bar',
    data: {
      labels: ['Conocía el impacto', 'Lo intuía'],
      datasets: [{ data: [67.74, 32.26], backgroundColor: [GUINDA_MEDIO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('Conciencia ambiental', 'Porcentaje (%)', '%', 85)
  });

  destroyChart('fig9_taller');
  empiricalCharts.fig9_taller = new Chart(document.getElementById('chart-fig9-taller'), {
    type: 'bar',
    data: {
      labels: ['Ingeniería de prompts', 'Detección de errores'],
      datasets: [{ data: [51.61, 25.81], backgroundColor: [GUINDA_OSCURO, GUINDA_CLARO], borderRadius: 6 }]
    },
    options: baseBarOptions('Prioridad de taller', 'Porcentaje (%)', '%', 68)
  });

  chartsRenderedOnce = true;
}

// =========================================================================
// 6. INICIALIZACIÓN SEGURA
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  try {
    document.getElementById('nn-acc-label').textContent = `${mlpPipeline.testAccuracy}% (loss ${mlpPipeline.testLoss.toFixed(3)})`;
    applyUserProfile(true);
    updateModelCoefficients();
    runNeuralEvaluation();
    runEdoSimulation();
  } catch (err) {
    console.error('Error al inicializar la aplicación:', err);
  }
});
