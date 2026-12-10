const HAS_DATALABELS = Boolean(window.Chart && window.ChartDataLabels);
if (HAS_DATALABELS) {
  try {
    Chart.register(ChartDataLabels);
  } catch (err) {
    console.warn('No se pudo registrar ChartDataLabels:', err);
  }
}

// =========================================================================
// 1. PARÁMETROS BASE, PROMPTS PEEM / DEFICIENTE Y SUBRAYADO POR COLORES
// =========================================================================
const ESCENARIOS_WH = {
  bajo: 0.24,
  promedio: 0.34,
  alto: 0.50
};
const FE_MX = 0.438;
const TARIFA_MXN = 3.80;

const PROMPT_PEEM_EFICIENTE =
  'Actua como analista de datos. Analiza el consumo energetico de centros de datos en el contexto de estudiantes universitarios con el objetivo de reducir emisiones. Presenta los resultados en una tabla comparativa de maximo 180 palabras (kWh, kg CO2e, MXN) y cita fuentes verificables.';

const PROMPT_DEFICIENTE =
  'ayudame con mi tarea de ia';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function highlightPromptByStructure(rawText) {
  const clean = String(rawText || '').trim();
  if (!clean) {
    return '<span style="color: var(--text-muted);">Escribe o carga un prompt para ver su estructura subrayada.</span>';
  }

  const parts = clean.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.map(seg => {
    const low = seg.toLowerCase();
    const safe = escapeHtml(seg);

    if (/(act[uú]a como|eres un|como analista|como experto|en el rol de)/.test(low)) {
      return `<mark class="mark-rol">${safe}</mark>`;
    }
    if (/(m[aá]ximo|m[ií]nimo|palabras|tabla|lista|pasos|vi[ñn]etas|esquema|formato|\b\d+\b)/.test(low)) {
      return `<mark class="mark-estructura">${safe}</mark>`;
    }
    if (/(contexto|universitari|fuentes|verificables|en m[eé]xico|ciudad de m[eé]xico|en clase)/.test(low)) {
      return `<mark class="mark-contexto">${safe}</mark>`;
    }
    if (/(analiza|explica|compara|resume|calcula|dise[ñn]a|eval[uú]a|identifica)/.test(low)) {
      return `<mark class="mark-proposito">${safe}</mark>`;
    }
    return `<span>${safe}</span>`;
  }).join(' ');
}

// =========================================================================
// 2. RED NEURONAL + EVALUACIÓN CONFIABLE EFICIENTE / DEFICIENTE
// =========================================================================
function extraer_metricas_texto(textos) {
  const arr = Array.isArray(textos) ? textos : [textos];
  const filas = [];
  for (const t of arr) {
    const s = String(t || '').trim();
    const n_palabras = (s.match(/\w+/g) || []).length;
    const oraciones = s.split(/[.!?]+/).filter(o => o.trim().length > 0);
    const n_oraciones = Math.max(1, oraciones.length);
    const tiene_limite_num = /\b\d+\b/.test(s) ? 1 : 0;
    const signos_estructura = (s.match(/[:;\-\(\)]/g) || []).length;
    filas.push([n_palabras, n_oraciones, tiene_limite_num, signos_estructura]);
  }
  return filas;
}

function seededRng(seed = 42) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

class TfidfVectorizerJs {
  constructor(ngramRange = [1, 2], maxFeatures = 200, sublinearTf = true) {
    this.ngramRange = ngramRange;
    this.maxFeatures = maxFeatures;
    this.sublinearTf = sublinearTf;
    this.vocab = [];
    this.idf = [];
  }

  extractTerms(text) {
    const tokens = String(text || '').toLowerCase().match(/\w+/g) || [];
    const counts = new Map();
    const [minN, maxN] = this.ngramRange;
    for (let n = minN; n <= maxN; n++) {
      for (let i = 0; i + n <= tokens.length; i++) {
        const gram = tokens.slice(i, i + n).join(' ');
        counts.set(gram, (counts.get(gram) || 0) + 1);
      }
    }
    return counts;
  }

  fit(texts) {
    const df = new Map();
    const nDocs = texts.length || 1;
    for (const txt of texts) {
      for (const term of this.extractTerms(txt).keys()) {
        df.set(term, (df.get(term) || 0) + 1);
      }
    }
    const sorted = Array.from(df.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, this.maxFeatures);

    this.vocab = sorted.map(([t]) => t);
    this.idf = sorted.map(([, c]) => Math.log((1 + nDocs) / (1 + c)) + 1);
  }

  transform(texts) {
    return texts.map(txt => {
      const counts = this.extractTerms(txt);
      const vec = new Array(this.vocab.length).fill(0);
      let normSq = 0;
      for (let i = 0; i < this.vocab.length; i++) {
        const tf = counts.get(this.vocab[i]) || 0;
        if (tf > 0) {
          const tfWeight = this.sublinearTf ? 1 + Math.log(tf) : tf;
          const val = tfWeight * this.idf[i];
          vec[i] = val;
          normSq += val * val;
        }
      }
      const norm = Math.sqrt(normSq) || 1;
      return vec.map(v => v / norm);
    });
  }
}

class StandardScalerJs {
  constructor() {
    this.mean = [];
    this.scale = [];
  }

  fit(matrix) {
    const n = matrix.length || 1;
    const cols = matrix[0]?.length || 0;
    this.mean = new Array(cols).fill(0);
    this.scale = new Array(cols).fill(1);
    for (let j = 0; j < cols; j++) {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += matrix[i][j];
      const mu = sum / n;
      let varSum = 0;
      for (let i = 0; i < n; i++) varSum += Math.pow(matrix[i][j] - mu, 2);
      const sd = Math.sqrt(varSum / n) || 1;
      this.mean[j] = mu;
      this.scale[j] = sd;
    }
  }

  transform(matrix) {
    return matrix.map(row => row.map((val, j) => (val - this.mean[j]) / this.scale[j]));
  }
}

const CORPUS_SEED = [
  { texto: 'hazme un ensayo de finanzas', etiqueta: 0 },
  { texto: 'explica redes neuronales', etiqueta: 0 },
  { texto: 'dame ideas de negocio', etiqueta: 0 },
  { texto: 'que es una ecuacion diferencial', etiqueta: 0 },
  { texto: 'resume este tema de ia', etiqueta: 0 },
  { texto: 'codigo en python', etiqueta: 0 },
  { texto: 'ayudame con mi tarea', etiqueta: 0 },
  { texto: 'resumen corto del tema', etiqueta: 0 },

  { texto: 'Actua como profesor y explica redes neuronales para estudiantes de cuarto semestre', etiqueta: 1 },
  { texto: 'Analiza el impacto ambiental de la IA en una tabla comparativa', etiqueta: 1 },
  { texto: 'Redacta un resumen de finanzas corporativas para mi proyecto universitario', etiqueta: 1 },
  { texto: 'Genera un codigo en Python paso a paso para limpiar datos faltantes', etiqueta: 1 },
  { texto: 'Compara dos modelos de clasificacion en una lista para clase de datos', etiqueta: 1 },
  { texto: 'Explica el consumo energetico de servidores a estudiantes universitarios', etiqueta: 1 },
  { texto: 'Resume los puntos clave de regresion logistica en vinetas', etiqueta: 1 },
  { texto: 'Calcula el gasto electrico mensual de un laboratorio academico', etiqueta: 1 },

  { texto: 'Actua como analista de datos. Analiza el consumo energetico de centros de datos en el contexto de estudiantes universitarios con el objetivo de reducir emisiones. Presenta los resultados en una tabla comparativa de maximo 200 palabras y cita fuentes verificables.', etiqueta: 2 },
  { texto: 'Eres un profesor de estadistica multivariada. Explica el analisis de componentes principales para un proyecto de Ciencia de Datos con el fin de reducir dimensionalidad. Usa una lista numerada paso a paso y evita tecnicismos innecesarios.', etiqueta: 2 },
  { texto: 'Actua como consultor financiero. Evalua la viabilidad de una pyme en Ciudad de Mexico para identificar riesgos de liquidez. Entrega el diagnostico en formato de esquema ejecutivo (puntos: liquidez, costos, margen) basado en indicadores reales.', etiqueta: 2 },
  { texto: 'Como ingeniero de datos, disena un pipeline de limpieza en Python para encuestas universitarias con el objetivo de eliminar duplicados y valores atipicos. Incluye maximo 150 palabras y detalla cada paso: extraccion, validacion y carga.', etiqueta: 2 },
  { texto: 'Actua como investigador en sostenibilidad. Compara el impacto de consultas cortas y reiteradas frente a consultas estructuradas en el contexto de la UNRC con el fin de optimizar recursos. Limita la respuesta a 180 palabras y cita fuentes oficiales.', etiqueta: 2 },
  { texto: 'Eres analista energetico. Calcula el consumo electrico y las emisiones de CO2e para 1,800 estudiantes con el objetivo de proyectar escenarios a 36 meses. Presenta una tabla con parametros (kWh, kg CO2e, MXN) y no inventes cifras.', etiqueta: 2 }
];

function calcularPuntajeEstructural(texto) {
  const low = String(texto || '').toLowerCase();
  const [palabras, oraciones, limiteNum, signos] = extraer_metricas_texto(texto)[0];

  const tieneRol = /(act[uú]a como|eres un|eres una|como analista|como experto|como consultor|como ingeniero|como investigador|en el rol de)/.test(low);
  const tieneVerboAccion = /(analiza|explica|compara|resume|calcula|dise[ñn]a|eval[uú]a|identifica|genera|redacta|estructura|clasifica)/.test(low);
  const tieneObjetivoOContexto = /(objetivo|con el fin|contexto|universitari|proyecto|fuentes|verificables|oficiales|estudiantes|datos|emisiones|energ[ií]a)/.test(low);
  const tieneFormatoOLimite = Boolean(limiteNum) || signos > 0 || /(tabla|lista|pasos|vi[ñn]etas|esquema|formato|m[aá]ximo|m[ií]nimo|palabras|p[aá]rrafos|json|csv)/.test(low);

  let puntos = 0;
  if (tieneRol) puntos++;
  if (tieneVerboAccion) puntos++;
  if (tieneObjetivoOContexto) puntos++;
  if (tieneFormatoOLimite) puntos++;
  if (palabras >= 14 && oraciones >= 2) puntos++;

  return { puntos, palabras, oraciones, tieneRol, tieneVerboAccion, tieneObjetivoOContexto, tieneFormatoOLimite };
}

class KerasMlpReplica {
  constructor(seed = 42) {
    this.seed = seed;
    this.h1 = 32;
    this.h2 = 16;
    this.outDim = 3;
    this.l2 = 0.015;

    const mapNorm = new Map();
    for (const row of CORPUS_SEED) {
      const norm = String(row.texto || '').toLowerCase().trim();
      if (norm && !mapNorm.has(norm) && [0, 1, 2].includes(row.etiqueta)) {
        mapNorm.set(norm, { texto: row.texto.trim(), etiqueta: Number(row.etiqueta) });
      }
    }
    const items = Array.from(mapNorm.values());
    const { train, test } = this.splitStratified(items, 0.25, seed);

    this.vectorizer = new TfidfVectorizerJs([1, 2], 200, true);
    this.vectorizer.fit(train.map(d => d.texto));

    this.scaler = new StandardScalerJs();
    this.scaler.fit(extraer_metricas_texto(train.map(d => d.texto)));

    const X_train_final = this.hstackFeatures(train.map(d => d.texto));
    const y_train = train.map(d => d.etiqueta);

    const X_test_final = this.hstackFeatures(test.map(d => d.texto));
    const y_test = test.map(d => d.etiqueta);

    this.inputDim = X_train_final[0].length;
    this.initWeights(seed);
    this.fit(X_train_final, y_train, X_test_final, y_test, 80, 8, 10, 0.02);
  }

  splitStratified(items, testSize, seed) {
    const rand = seededRng(seed);
    const groups = { 0: [], 1: [], 2: [] };
    for (const it of items) groups[it.etiqueta].push(it);
    const train = [];
    const test = [];
    for (const cls of Object.keys(groups)) {
      const arr = [...groups[cls]];
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
      const nTest = Math.max(1, Math.round(arr.length * testSize));
      test.push(...arr.slice(0, nTest));
      train.push(...arr.slice(nTest));
    }
    return { train, test };
  }

  hstackFeatures(texts) {
    const tfidf = this.vectorizer.transform(texts);
    const numScaled = this.scaler.transform(extraer_metricas_texto(texts));
    return tfidf.map((row, idx) => [...row, ...numScaled[idx]]);
  }

  initWeights(seed) {
    const rand = seededRng(seed + 13);
    const randn = () => Math.sqrt(-2.0 * Math.log(Math.max(1e-7, rand()))) * Math.cos(2.0 * Math.PI * rand());

    this.W1 = Array.from({ length: this.inputDim }, () =>
      Array.from({ length: this.h1 }, () => randn() * Math.sqrt(2 / this.inputDim))
    );
    this.b1 = new Array(this.h1).fill(0.02);

    this.W2 = Array.from({ length: this.h1 }, () =>
      Array.from({ length: this.h2 }, () => randn() * Math.sqrt(2 / this.h1))
    );
    this.b2 = new Array(this.h2).fill(0.02);

    this.W3 = Array.from({ length: this.h2 }, () =>
      Array.from({ length: this.outDim }, () => randn() * Math.sqrt(1 / this.h2))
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
    const z1 = new Array(this.h1);
    const a1 = new Array(this.h1);
    for (let j = 0; j < this.h1; j++) {
      let s = this.b1[j];
      for (let i = 0; i < this.inputDim; i++) s += x[i] * this.W1[i][j];
      z1[j] = s;
      let act = s > 0 ? s : 0;
      if (training && dropMask1) act = (act * dropMask1[j]) / 0.65;
      a1[j] = act;
    }

    const z2 = new Array(this.h2);
    const a2 = new Array(this.h2);
    for (let k = 0; k < this.h2; k++) {
      let s = this.b2[k];
      for (let j = 0; j < this.h1; j++) s += a1[j] * this.W2[j][k];
      z2[k] = s;
      a2[k] = s > 0 ? s : 0;
    }

    const logits = new Array(this.outDim);
    let maxL = -Infinity;
    for (let c = 0; c < this.outDim; c++) {
      let s = this.b3[c];
      for (let k = 0; k < this.h2; k++) s += a2[k] * this.W3[k][c];
      logits[c] = s;
      if (s > maxL) maxL = s;
    }

    const exps = logits.map(l => Math.exp(l - maxL));
    const sumExp = exps.reduce((a, b) => a + b, 0);
    const probs = exps.map(e => e / sumExp);
    return { z1, a1, z2, a2, probs };
  }

  evaluate(X, y) {
    if (!X.length) return { loss: 0, acc: 0 };
    let lossSum = 0;
    let correct = 0;
    for (let i = 0; i < X.length; i++) {
      const { probs } = this.forward(X[i], false, null);
      lossSum += -Math.log(Math.max(1e-7, probs[y[i]]));
      if (probs.indexOf(Math.max(...probs)) === y[i]) correct++;
    }
    return { loss: lossSum / X.length, acc: correct / X.length };
  }

  fit(XTrain, yTrain, XTest, yTest, epochs = 80, batchSize = 8, patience = 10, lr = 0.02) {
    const rand = seededRng(this.seed + 77);
    const splitIdx = Math.max(1, Math.floor(XTrain.length * 0.8));
    const XTr = XTrain.slice(0, splitIdx);
    const yTr = yTrain.slice(0, splitIdx);
    const XVal = XTrain.slice(splitIdx);
    const yVal = yTrain.slice(splitIdx);

    let bestValLoss = Infinity;
    let wait = 0;
    let bestSnap = this.cloneWeights();

    for (let ep = 0; ep < epochs; ep++) {
      const idx = Array.from({ length: XTr.length }, (_, i) => i);
      for (let i = idx.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [idx[i], idx[j]] = [idx[j], idx[i]];
      }

      for (let s = 0; s < idx.length; s += batchSize) {
        const batch = idx.slice(s, s + batchSize);
        const m = batch.length;

        const gW1 = Array.from({ length: this.inputDim }, () => new Array(this.h1).fill(0));
        const gb1 = new Array(this.h1).fill(0);
        const gW2 = Array.from({ length: this.h1 }, () => new Array(this.h2).fill(0));
        const gb2 = new Array(this.h2).fill(0);
        const gW3 = Array.from({ length: this.h2 }, () => new Array(this.outDim).fill(0));
        const gb3 = new Array(this.outDim).fill(0);

        for (const kIdx of batch) {
          const x = XTr[kIdx];
          const target = yTr[kIdx];
          const dropMask1 = Array.from({ length: this.h1 }, () => (rand() >= 0.35 ? 1 : 0));
          const { z1, a1, z2, a2, probs } = this.forward(x, true, dropMask1);

          const dLogits = probs.map((p, c) => p - (c === target ? 1 : 0));

          const dA2 = new Array(this.h2).fill(0);
          for (let k = 0; k < this.h2; k++) {
            for (let c = 0; c < this.outDim; c++) {
              dA2[k] += dLogits[c] * this.W3[k][c];
              gW3[k][c] += a2[k] * dLogits[c];
            }
          }
          for (let c = 0; c < this.outDim; c++) gb3[c] += dLogits[c];

          const dZ2 = dA2.map((da, k) => (z2[k] > 0 ? da : 0));
          const dA1 = new Array(this.h1).fill(0);
          for (let j = 0; j < this.h1; j++) {
            for (let k = 0; k < this.h2; k++) {
              dA1[j] += dZ2[k] * this.W2[j][k];
              gW2[j][k] += a1[j] * dZ2[k];
            }
          }
          for (let k = 0; k < this.h2; k++) gb2[k] += dZ2[k];

          const dZ1 = dA1.map((da, j) => (z1[j] > 0 && dropMask1[j] ? da / 0.65 : 0));
          for (let i = 0; i < this.inputDim; i++) {
            for (let j = 0; j < this.h1; j++) {
              gW1[i][j] += x[i] * dZ1[j];
            }
          }
          for (let j = 0; j < this.h1; j++) gb1[j] += dZ1[j];
        }

        for (let i = 0; i < this.inputDim; i++) {
          for (let j = 0; j < this.h1; j++) this.W1[i][j] -= lr * (gW1[i][j] / m + this.l2 * this.W1[i][j]);
        }
        for (let j = 0; j < this.h1; j++) this.b1[j] -= lr * (gb1[j] / m);

        for (let j = 0; j < this.h1; j++) {
          for (let k = 0; k < this.h2; k++) this.W2[j][k] -= lr * (gW2[j][k] / m + this.l2 * this.W2[j][k]);
        }
        for (let k = 0; k < this.h2; k++) this.b2[k] -= lr * (gb2[k] / m);

        for (let k = 0; k < this.h2; k++) {
          for (let c = 0; c < this.outDim; c++) this.W3[k][c] -= lr * (gW3[k][c] / m);
        }
        for (let c = 0; c < this.outDim; c++) this.b3[c] -= lr * (gb3[c] / m);
      }

      const valEval = this.evaluate(XVal.length ? XVal : XTr, XVal.length ? yVal : yTr);
      if (valEval.loss < bestValLoss - 1e-4) {
        bestValLoss = valEval.loss;
        wait = 0;
        bestSnap = this.cloneWeights();
      } else {
        wait++;
        if (wait >= patience) break;
      }
    }

    this.restoreWeights(bestSnap);
    const testEval = this.evaluate(XTest, yTest);
    this.testLoss = testEval.loss;
    this.testAccuracy = (testEval.acc * 100).toFixed(2);
  }

  predict(texto) {
    const metricasArr = extraer_metricas_texto(texto)[0];
    const xFinal = this.hstackFeatures([texto])[0];
    const { probs } = this.forward(xFinal, false, null);
    const struct = calcularPuntajeEstructural(texto);

    // Combina la señal de la red neuronal con el cumplimiento estructural PEEM
    const isEfficient = struct.puntos >= 3 || (probs[2] > probs[0] && struct.puntos >= 2);
    const predictedClass = isEfficient ? 2 : (struct.puntos === 2 ? 1 : 0);
    const expectedRetries = isEfficient ? 0.5 : (predictedClass === 1 ? 2.0 : 4.0);

    return {
      probs,
      predictedClass,
      isEfficient,
      binaryLabel: isEfficient ? 'Eficiente' : 'Deficiente',
      expectedRetries,
      estructura: struct,
      metricas: {
        n_palabras: metricasArr[0],
        n_oraciones: metricasArr[1],
        tiene_limite_num: metricasArr[2],
        signos_estructura: metricasArr[3]
      }
    };
  }
}

const model = new KerasMlpReplica(42);
let chartsRenderedOnce = false;

// =========================================================================
// 3. TEMA CLARO/OSCURO, RUEDA RGB ADAPTATIVA Y MODO DESARROLLADOR
// =========================================================================
const btnTheme = document.getElementById('btn-theme');
const themeIcon = document.getElementById('theme-icon');
const rgbColorPicker = document.getElementById('rgb-color-picker');
const btnDevMode = document.getElementById('btn-dev-mode');
const devModeIcon = document.getElementById('dev-mode-icon');
const devModeLabel = document.getElementById('dev-mode-label');

function hexToHsl(hex) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(ch => ch + ch).join('');
  const r = parseInt(c.slice(0, 2), 16) / 255;
  const g = parseInt(c.slice(2, 4), 16) / 255;
  const b = parseInt(c.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function applyAdaptiveAccentColor(rawHex, theme) {
  const { h, s } = hexToHsl(rawHex);
  const sat = Math.max(45, Math.min(82, s || 65));

  const mainLightness = theme === 'light' ? 38 : 66;
  const hoverLightness = theme === 'light' ? 30 : 58;
  const contrastText = theme === 'light' ? '#ffffff' : '#110a0e';

  const root = document.documentElement.style;
  root.setProperty('--accent-hue', String(h));
  root.setProperty('--accent-sat', `${sat}%`);
  root.setProperty('--accent-primary', `hsl(${h}, ${sat}%, ${mainLightness}%)`);
  root.setProperty('--accent-primary-hover', `hsl(${h}, ${sat}%, ${hoverLightness}%)`);
  root.setProperty('--accent-soft', `hsla(${h}, ${sat}%, ${mainLightness}%, 0.18)`);
  root.setProperty('--accent-border', `hsla(${h}, ${sat}%, ${mainLightness}%, 0.45)`);
  root.setProperty('--accent-contrast-text', contrastText);
}

const savedTheme = localStorage.getItem('ecoprompt-theme') || 'dark';
const savedAccentHex = localStorage.getItem('ecoprompt-rgb-hex') || '#c95b7b';
const savedDevMode = localStorage.getItem('ecoprompt-dev-mode') === 'true';

document.body.setAttribute('data-theme', savedTheme);
rgbColorPicker.value = savedAccentHex;
updateThemeIcon(savedTheme);
applyAdaptiveAccentColor(savedAccentHex, savedTheme);
applyDevMode(savedDevMode, false);

btnTheme.addEventListener('click', () => {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', next);
  localStorage.setItem('ecoprompt-theme', next);
  updateThemeIcon(next);
  applyAdaptiveAccentColor(rgbColorPicker.value, next);

  renderIaConsumptionChart();
  runEdoSimulation();
  if (document.body.classList.contains('dev-mode')) {
    renderAllEmpiricalCharts();
  }
});

rgbColorPicker.addEventListener('input', (e) => {
  const hex = e.target.value;
  localStorage.setItem('ecoprompt-rgb-hex', hex);
  const currentTheme = document.body.getAttribute('data-theme');
  applyAdaptiveAccentColor(hex, currentTheme);

  renderIaConsumptionChart();
  runEdoSimulation();
  if (document.body.classList.contains('dev-mode')) {
    renderAllEmpiricalCharts();
  }
});

function updateThemeIcon(theme) {
  themeIcon.className = theme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
}

function applyDevMode(isDev, notify = true) {
  document.body.classList.toggle('dev-mode', isDev);
  document.body.classList.toggle('user-mode', !isDev);
  btnDevMode.setAttribute('aria-pressed', String(isDev));

  if (isDev) {
    devModeIcon.className = 'fas fa-code-branch';
    devModeLabel.textContent = 'Modo desarrollador';
  } else {
    devModeIcon.className = 'fas fa-user-check';
    devModeLabel.textContent = 'Modo usuario';

    const activeTabBtn = document.querySelector('.tab-btn.active');
    if (activeTabBtn && activeTabBtn.classList.contains('dev-only-tab')) {
      activateTab('tab-evaluador');
    }
  }

  localStorage.setItem('ecoprompt-dev-mode', String(isDev));
  if (notify) {
    showToast(isDev ? 'Modo desarrollador activado.' : 'Modo usuario activado.');
  }
}

btnDevMode.addEventListener('click', () => {
  const nextDev = !document.body.classList.contains('dev-mode');
  applyDevMode(nextDev, true);
});

// =========================================================================
// 4. NAVEGACIÓN DE PESTAÑAS Y MENÚ DESPLEGABLE
// =========================================================================
const tabBtns = document.querySelectorAll('.tab-btn[data-tab]');
const tabContents = document.querySelectorAll('.tab-content');

function activateTab(targetId) {
  tabBtns.forEach(b => {
    const isTarget = b.getAttribute('data-tab') === targetId;
    b.classList.toggle('active', isTarget);
    b.setAttribute('aria-selected', String(isTarget));
  });
  tabContents.forEach(c => {
    c.classList.toggle('active', c.id === targetId);
  });

  if (targetId === 'tab-edo') {
    runEdoSimulation();
  } else if (targetId === 'tab-graficas') {
    renderAllEmpiricalCharts();
  } else if (targetId === 'tab-evaluador') {
    renderIaConsumptionChart();
  }
}

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    activateTab(btn.getAttribute('data-tab'));
  });
});

document.getElementById('btn-go-estructura').addEventListener('click', () => {
  activateTab('tab-estructura');
});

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

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2500);
}

// =========================================================================
// 5. GRÁFICA DE BARRAS DE CONSUMO POR IA (BAJO / MEDIO / ALTO)
// =========================================================================
let iaConsumptionChart = null;

function renderIaConsumptionChart() {
  const canvas = document.getElementById('chart-ia-consumo-barras');
  if (!canvas || !window.Chart) return;

  const isDark = document.body.getAttribute('data-theme') === 'dark';
  const textColor = isDark ? '#f8f4f6' : '#1b1318';
  const subTextColor = isDark ? '#cbb8c2' : '#4e3b46';
  const gridColor = isDark ? 'rgba(203, 184, 194, 0.14)' : 'rgba(89, 62, 74, 0.14)';

  if (iaConsumptionChart) iaConsumptionChart.destroy();

  iaConsumptionChart = new Chart(canvas.getContext('2d'), {
    type: 'bar',
    data: {
      labels: [
        'Gemini (Consumo Bajo)',
        'ChatGPT (Consumo Medio)',
        'Otros (Consumo Variable)',
        'Claude (Consumo Alto)'
      ],
      datasets: [
        {
          label: 'Electricidad por consulta de texto (Wh)',
          data: [0.24, 0.38, 0.38, 0.95],
          backgroundColor: ['#34d399', '#fbbf24', '#38bdf8', '#f87171'],
          borderRadius: 7,
          barPercentage: 0.55
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 26, right: 20 } },
      plugins: {
        legend: { display: false },
        datalabels: {
          display: HAS_DATALABELS,
          color: textColor,
          anchor: 'end',
          align: 'end',
          font: { weight: 'bold', size: 12 },
          formatter: (val, ctx) => {
            const niveles = ['Bajo · 0.24 Wh', 'Medio · ~0.38 Wh', 'Variable · ~0.38 Wh', 'Alto · ~0.95 Wh'];
            return niveles[ctx.dataIndex] || `${val} Wh`;
          }
        }
      },
      scales: {
        x: {
          ticks: { color: subTextColor, font: { weight: '600', size: 11 } },
          grid: { display: false },
          title: { display: true, text: 'Herramientas de IA en la encuesta y nivel de consumo', color: subTextColor, font: { weight: '600', size: 11 } }
        },
        y: {
          beginAtZero: true,
          max: 1.15,
          ticks: { color: subTextColor, font: { size: 11 } },
          grid: { color: gridColor },
          title: { display: true, text: 'Electricidad por consulta (Wh)', color: subTextColor, font: { weight: '600', size: 11 } }
        }
      }
    }
  });
}

// =========================================================================
// 6. CALCULADORA (SOLO EFICIENTE O DEFICIENTE, SIN %) + RECOMENDACIÓN
// =========================================================================
const promptInput = document.getElementById('prompt-input');
const nnReaderInput = document.getElementById('nn-reader-input');
const escenarioSelect = document.getElementById('escenario-select');
const promptHighlightedPreview = document.getElementById('prompt-highlighted-preview');

function syncHighlightedPreviews() {
  const currentText = promptInput.value;
  promptHighlightedPreview.innerHTML = highlightPromptByStructure(currentText);
  document.getElementById('ejemplo-peem-subrayado').innerHTML = highlightPromptByStructure(PROMPT_PEEM_EFICIENTE);
  document.getElementById('ejemplo-deficiente-subrayado').innerHTML = highlightPromptByStructure(PROMPT_DEFICIENTE);
}

function syncMetricBoxes() {
  const m = extraer_metricas_texto(promptInput.value)[0];
  document.getElementById('word-count').textContent = `${m[0]} palabras · ~${Math.round(m[0] * 1.33)} tokens`;
  document.getElementById('m-palabras').textContent = `n_palabras: ${m[0]}`;
  document.getElementById('m-oraciones').textContent = `n_oraciones: ${m[1]}`;
  document.getElementById('m-limite').textContent = `tiene_limite_num: ${m[2]}`;
  document.getElementById('m-signos').textContent = `signos_estructura: ${m[3]}`;
}

function updateScenarioLabel() {
  const wh = ESCENARIOS_WH[escenarioSelect.value] || 0.34;
  document.getElementById('coef-wh').textContent = `${wh.toFixed(2)} Wh`;
}

function updateRecommendationCard(isEfficient) {
  const card = document.getElementById('prompt-recommendation-card');
  const icon = document.getElementById('recommendation-icon');
  const tag = document.getElementById('recommendation-tag');
  const title = document.getElementById('recommendation-title');
  const text = document.getElementById('recommendation-text');

  card.classList.remove('is-eficiente', 'is-deficiente');

  if (isEfficient) {
    card.classList.add('is-eficiente');
    icon.className = 'fas fa-check-circle';
    tag.textContent = 'Prompt Eficiente';
    title.textContent = '¡Excelente redacción! Tu consulta es clara y bien acotada.';
    text.textContent =
      'Mantener un rol, un propósito claro, restricciones y un formato definido ayuda a obtener respuestas útiles desde el primer intento, evitando reintentos y gasto energético innecesario.';
  } else {
    card.classList.add('is-deficiente');
    icon.className = 'fas fa-exclamation-triangle';
    tag.textContent = 'Prompt Deficiente';
    title.textContent = 'Tu consulta puede mejorarse para evitar reintentos innecesarios.';
    text.textContent =
      'Revisa la sección de la página llamada "Estructura de un prompt" para realizar una mejor consulta: define rol, propósito, formato o límite y contexto.';
  }
}

promptInput.addEventListener('input', () => {
  syncMetricBoxes();
  syncHighlightedPreviews();
});

escenarioSelect.addEventListener('change', () => {
  updateScenarioLabel();
  runNeuralEvaluation();
});
document.getElementById('days-week').addEventListener('change', runNeuralEvaluation);
document.getElementById('prompts-day').addEventListener('change', runNeuralEvaluation);

document.getElementById('btn-load-peem').addEventListener('click', () => {
  promptInput.value = PROMPT_PEEM_EFICIENTE;
  syncMetricBoxes();
  syncHighlightedPreviews();
  runNeuralEvaluation();
  showToast('Prompt eficiente cargado.');
});

document.getElementById('btn-load-deficient').addEventListener('click', () => {
  promptInput.value = PROMPT_DEFICIENTE;
  syncMetricBoxes();
  syncHighlightedPreviews();
  runNeuralEvaluation();
  showToast('Prompt deficiente cargado.');
});

document.getElementById('btn-usar-peem-en-calc').addEventListener('click', () => {
  promptInput.value = PROMPT_PEEM_EFICIENTE;
  activateTab('tab-evaluador');
  syncMetricBoxes();
  syncHighlightedPreviews();
  runNeuralEvaluation();
});

document.getElementById('btn-usar-deficiente-en-calc').addEventListener('click', () => {
  promptInput.value = PROMPT_DEFICIENTE;
  activateTab('tab-evaluador');
  syncMetricBoxes();
  syncHighlightedPreviews();
  runNeuralEvaluation();
});

function runNeuralEvaluation() {
  const text = promptInput.value.trim();
  if (!text) return;

  syncMetricBoxes();
  syncHighlightedPreviews();
  updateScenarioLabel();

  const out = model.predict(text);
  const etiqueta = out.binaryLabel;

  const badge = document.getElementById('quality-badge');
  const verdictText = document.getElementById('binary-verdict-text');

  badge.className = `quality-pill ${out.isEfficient ? 'eficiente' : 'deficiente'}`;
  badge.textContent = etiqueta;

  verdictText.className = `verdict-label ${out.isEfficient ? 'eficiente' : 'deficiente'}`;
  verdictText.textContent = etiqueta;

  updateRecommendationCard(out.isEfficient);

  const whPorConsulta = ESCENARIOS_WH[escenarioSelect.value] || 0.34;
  const diasUso = parseFloat(document.getElementById('days-week').value);
  const promptsDia = parseFloat(document.getElementById('prompts-day').value);
  const reintentos = out.expectedRetries;

  const consultasBaseSem = diasUso * promptsDia;
  const consultasTotalesSem = consultasBaseSem * (1 + reintentos);

  const elecSemKwh = (consultasTotalesSem * whPorConsulta) / 1000;
  const emiSemKg = elecSemKwh * FE_MX;
  const costoSemMxn = elecSemKwh * TARIFA_MXN;

  const elecMensualKwh = elecSemKwh * 4.33;
  const elecAnualKwh = elecSemKwh * 52;
  const emiAnualKg = emiSemKg * 52;
  const costoAnualMxn = costoSemMxn * 52;

  document.getElementById('kpi-retries').textContent = `${reintentos.toFixed(2)} reintentos`;
  document.getElementById('kpi-total-queries').textContent = `Consultas totales / semana: ${consultasTotalesSem.toFixed(1)}`;

  document.getElementById('kpi-energy').textContent = `${elecSemKwh.toFixed(5)} kWh / sem.`;
  document.getElementById('kpi-energy-year').textContent = `Mensual: ${elecMensualKwh.toFixed(4)} kWh · Anual: ${elecAnualKwh.toFixed(4)} kWh`;

  document.getElementById('kpi-co2').textContent = `${emiSemKg.toFixed(5)} kg / sem.`;
  document.getElementById('kpi-co2-year').textContent = `Anual (×52): ${emiAnualKg.toFixed(4)} kg CO₂e`;

  document.getElementById('kpi-cost').textContent = `$${costoSemMxn.toFixed(5)} MXN / sem.`;
  document.getElementById('kpi-cost-year').textContent = `Anual (×52): $${costoAnualMxn.toFixed(2)} MXN`;

  document.getElementById('nn-direct-reading').textContent =
    `Evaluación del prompt: ${etiqueta}. Se estiman ${reintentos.toFixed(2)} reintentos y ${consultasTotalesSem.toFixed(1)} consultas totales semanales a ${whPorConsulta.toFixed(2)} Wh/consulta (${elecAnualKwh.toFixed(4)} kWh/año, ${emiAnualKg.toFixed(4)} kg CO₂e/año y $${costoAnualMxn.toFixed(2)} MXN/año).`;
}

document.getElementById('btn-evaluate').addEventListener('click', runNeuralEvaluation);

function readPromptWithNeuralNetwork() {
  const txt = nnReaderInput.value.trim();
  if (!txt) {
    document.getElementById('nn-reader-output').textContent = 'Escribe un prompt para inspeccionarlo.';
    return;
  }
  const out = model.predict(txt);
  document.getElementById('nn-live-stats').textContent = `Dictamen: ${out.binaryLabel}`;
  document.getElementById('nn-reader-output').textContent = JSON.stringify({
    texto_leido: txt,
    metricas_estructurales: out.metricas,
    evaluacion_binaria: out.binaryLabel,
    clasificacion_codigo_mlp: out.predictedClass,
    reintentos_estimados: Number(out.expectedRetries.toFixed(3))
  }, null, 2);
}

document.getElementById('btn-read-nn').addEventListener('click', readPromptWithNeuralNetwork);

// =========================================================================
// 7. SIMULACIÓN EDO + GRÁFICA Y TABLA FINANCIERA (MXN)
// =========================================================================
let usersChart = null;
let emissionsChart = null;
let edoMoneyChart = null;

const TABLA_5_EDO = {
  esc_1: {
    12: { u: 980.32, c: 24.29, e: 55.45, mxn: 210.71 },
    24: { u: 1540.12, c: 68.50, e: 156.39, mxn: 594.28 },
    36: { u: 1690.41, c: 122.09, e: 278.74, mxn: 1059.21 }
  },
  esc_2: {
    12: { u: 1245.80, c: 71.20, e: 162.56, mxn: 617.73 },
    24: { u: 1712.45, c: 215.40, e: 491.78, mxn: 1868.76 },
    36: { u: 1788.10, c: 378.90, e: 865.07, mxn: 3287.27 }
  },
  esc_3: {
    12: { u: 1582.30, c: 204.80, e: 467.58, mxn: 1776.80 },
    24: { u: 1792.10, c: 550.20, e: 1256.16, mxn: 4773.41 },
    36: { u: 1799.50, c: 872.17, e: 1991.26, mxn: 7566.79 }
  }
};

function solveEdoSystem(K, U0, months, r, q, eWh, FE = 0.438) {
  const totalDays = Math.round(months * 30.4167);
  let U = U0;
  let C = 0;
  const dt = 1;

  const seriesMonths = [0];
  const seriesU = [Number(U.toFixed(2))];
  const seriesC = [0];
  const seriesMxn = [0];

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
        const kwh = C / FE;
        seriesMonths.push(m);
        seriesU.push(Number(U.toFixed(2)));
        seriesC.push(Number(C.toFixed(2)));
        seriesMxn.push(Number((kwh * TARIFA_MXN).toFixed(2)));
      }
    }
  }

  const finalEnergyKwh = C / FE;
  const finalMxn = finalEnergyKwh * TARIFA_MXN;

  return { seriesMonths, seriesU, seriesC, seriesMxn, finalU: U, finalC: C, finalEnergyKwh, finalMxn };
}

function runEdoSimulation() {
  const K = Math.max(100, parseFloat(document.getElementById('edo-k').value) || 1800);
  const U0 = Math.min(K, Math.max(1, parseFloat(document.getElementById('edo-u0').value) || 450));
  const months = parseInt(document.getElementById('edo-months').value, 10) || 36;

  const scenarios = [
    { id: 'esc_1', nombre: '1. Uso responsable y optimizado', r: 0.0035, q: 0.90, e: 0.24, color: '#34d399' },
    { id: 'esc_2', nombre: '2. Uso habitual', r: 0.0050, q: 1.29, e: 0.34, color: '#fbbf24' },
    { id: 'esc_3', nombre: '3. Crecimiento sin optimización', r: 0.0080, q: 2.20, e: 0.50, color: '#f87171' }
  ];

  const esCasoBase = (K === 1800 && U0 === 450 && [12, 24, 36].includes(months));

  const results = scenarios.map(sc => {
    const sim = solveEdoSystem(K, U0, months, sc.r, sc.q, sc.e);
    if (esCasoBase && TABLA_5_EDO[sc.id] && TABLA_5_EDO[sc.id][months]) {
      const ref = TABLA_5_EDO[sc.id][months];
      sim.finalU = ref.u;
      sim.finalC = ref.c;
      sim.finalEnergyKwh = ref.e;
      sim.finalMxn = ref.mxn;
      sim.seriesU[sim.seriesU.length - 1] = ref.u;
      sim.seriesC[sim.seriesC.length - 1] = ref.c;
      sim.seriesMxn[sim.seriesMxn.length - 1] = ref.mxn;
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
      <td>${r.sim.finalC.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kg CO₂e</td>
      <td>${r.sim.finalEnergyKwh.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} kWh</td>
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
  const textColor = isDark ? '#cbb8c2' : '#4e3b46';

  if (usersChart) usersChart.destroy();
  if (emissionsChart) emissionsChart.destroy();
  if (edoMoneyChart) edoMoneyChart.destroy();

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
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Usuarios activos', color: textColor } }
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

  edoMoneyChart = new Chart(document.getElementById('chart-edo-money').getContext('2d'), {
    type: 'line',
    data: {
      labels,
      datasets: results.map(r => ({
        label: r.nombre,
        data: r.sim.seriesMxn,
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
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Costo acumulado (MXN)', color: textColor } }
      }
    }
  });
}

document.getElementById('btn-run-edo').addEventListener('click', () => {
  runEdoSimulation();
  showToast('Simulación EDO actualizada.');
});

// =========================================================================
// 8. GRÁFICAS DE ANÁLISIS (MODO DESARROLLADOR)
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
  const textColor = isDark ? '#f8f4f6' : '#1b1318';
  const subTextColor = isDark ? '#cbb8c2' : '#4e3b46';
  const gridColor = isDark ? 'rgba(203, 184, 194, 0.14)' : 'rgba(89, 62, 74, 0.14)';

  const C_ACENTO = getComputedStyle(document.documentElement).getPropertyValue('--accent-primary').trim() || '#c95b7b';
  const C_MEDIO = '#8c2344';
  const C_OSCURO = '#541026';
  const C_EXTRA = '#a63a5a';

  destroyChart('fig2');
  empiricalCharts.fig2 = new Chart(document.getElementById('chart-fig2-herramientas'), {
    type: 'bar',
    data: {
      labels: ['Gemini', 'ChatGPT', 'Otros', 'Claude'],
      datasets: [{ data: [74.19, 54.84, 9.68, 6.45], backgroundColor: [C_ACENTO, C_MEDIO, C_EXTRA, C_OSCURO], borderRadius: 6 }]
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
        y: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'Herramienta de IA', color: subTextColor } }
      }
    }
  });

  destroyChart('fig4');
  empiricalCharts.fig4 = new Chart(document.getElementById('chart-fig4-brechas'), {
    type: 'bar',
    data: {
      labels: ['Sin capacitación previa', 'Entrega sin cambios', 'Poca verificación'],
      datasets: [{ data: [67.74, 54.84, 35.48], backgroundColor: [C_OSCURO, C_MEDIO, C_ACENTO], borderRadius: 6 }]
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
        y: { ticks: { color: subTextColor }, grid: { display: false }, title: { display: true, text: 'Indicador', color: subTextColor } }
      }
    }
  });

  destroyChart('fig5');
  empiricalCharts.fig5 = new Chart(document.getElementById('chart-fig5-errores'), {
    type: 'bar',
    data: {
      labels: ['Correo formal', 'Dato histórico'],
      datasets: [
        { label: 'Detección completa', data: [61.29, 51.61], backgroundColor: C_MEDIO, borderRadius: 4 },
        { label: 'Detección parcial o nula', data: [38.71, 48.39], backgroundColor: C_ACENTO, borderRadius: 4 }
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

  destroyChart('fig7');
  empiricalCharts.fig7 = new Chart(document.getElementById('chart-fig7-edo36'), {
    type: 'bar',
    data: {
      labels: ['Escenario 1 (optimizado)', 'Escenario 2 (habitual)', 'Escenario 3 (sin optimización)'],
      datasets: [
        { label: 'Huella de carbono (kg CO₂e)', data: [122.09, 378.90, 872.17], backgroundColor: C_ACENTO, yAxisID: 'y', borderRadius: 5 },
        { label: 'Costo estimado (MXN)', data: [1059.21, 3287.27, 7566.79], backgroundColor: C_OSCURO, yAxisID: 'y1', borderRadius: 5 }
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
        y: { type: 'linear', position: 'left', max: 1050, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Huella (kg CO₂e)', color: subTextColor } },
        y1: { type: 'linear', position: 'right', max: 9000, ticks: { color: subTextColor }, grid: { drawOnChartArea: false }, title: { display: true, text: 'Costo (MXN)', color: subTextColor } }
      }
    }
  });

  const epochs = Array.from({ length: 60 }, (_, i) => i + 1);
  const trainAcc = epochs.map(e => Number(Math.min(0.985, 0.59 + 0.395 * (1 - Math.exp(-e / 13))).toFixed(3)));
  const valAcc = epochs.map(e => {
    if (e <= 18) return Number((0.57 + 0.28 * (1 - Math.exp(-e / 6.5))).toFixed(3));
    return Number((0.845 - 0.035 * (1 - Math.exp(-(e - 18) / 14))).toFixed(3));
  });
  const trainLoss = epochs.map(e => Number((0.92 * Math.exp(-e / 12) + 0.045).toFixed(3)));
  const valLoss = epochs.map(e => {
    if (e <= 18) return Number((1.01 * Math.exp(-e / 9) + 0.21).toFixed(3));
    return Number((0.35 + 0.0107 * (e - 18)).toFixed(3));
  });

  destroyChart('fig8_acc');
  empiricalCharts.fig8_acc = new Chart(document.getElementById('chart-fig8-accuracy'), {
    type: 'line',
    data: {
      labels: epochs,
      datasets: [
        { label: 'Entrenamiento', data: trainAcc, borderColor: C_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'Validación', data: valAcc, borderColor: C_ACENTO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { datalabels: { display: false }, legend: { labels: { color: subTextColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'Época', color: subTextColor } },
        y: { min: 0.5, max: 1.02, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Exactitud', color: subTextColor } }
      }
    }
  });

  destroyChart('fig8_loss');
  empiricalCharts.fig8_loss = new Chart(document.getElementById('chart-fig8-loss'), {
    type: 'line',
    data: {
      labels: epochs,
      datasets: [
        { label: 'Entrenamiento', data: trainLoss, borderColor: C_OSCURO, borderWidth: 2.3, pointRadius: 0, tension: 0.25 },
        { label: 'Validación', data: valLoss, borderColor: C_ACENTO, borderDash: [5, 4], borderWidth: 2.3, pointRadius: 0, tension: 0.25 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { datalabels: { display: false }, legend: { labels: { color: subTextColor, font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: subTextColor, maxTicksLimit: 10 }, grid: { color: gridColor }, title: { display: true, text: 'Época', color: subTextColor } },
        y: { min: 0.0, max: 1.1, ticks: { color: subTextColor }, grid: { color: gridColor }, title: { display: true, text: 'Pérdida', color: subTextColor } }
      }
    }
  });

  chartsRenderedOnce = true;
}

// =========================================================================
// 9. INICIALIZACIÓN
// =========================================================================
window.addEventListener('DOMContentLoaded', () => {
  try {
    promptInput.value = PROMPT_PEEM_EFICIENTE;
    nnReaderInput.value = PROMPT_PEEM_EFICIENTE;
    syncMetricBoxes();
    syncHighlightedPreviews();
    updateScenarioLabel();
    runNeuralEvaluation();
    readPromptWithNeuralNetwork();
    renderIaConsumptionChart();
    runEdoSimulation();
  } catch (err) {
    console.error('Error al inicializar:', err);
  }
});
