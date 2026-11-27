// Som ambiente gerado no navegador (Web Audio): um pad grave e cliques curtos de interface.
// Com um traje vestido, o pad dá lugar à trilha do personagem (ver "Trilhas dos trajes", no fim).
let ctx, mestre, padG, eco, ligado = false;

function montar() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  mestre = ctx.createGain();
  mestre.gain.value = 0;
  mestre.connect(ctx.destination);
  padG = ctx.createGain();
  padG.gain.value = trilhaQuer ? 0 : 1;
  padG.connect(mestre);
  // Eco (sala grande) para as trilhas: resposta ao impulso feita de ruído que se apaga em ~2,5 s
  eco = ctx.createConvolver();
  const dur = 2.5, imp = ctx.createBuffer(2, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = imp.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  }
  eco.buffer = imp;
  eco.connect(mestre);

  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 520;
  filtro.Q.value = 0.7;
  filtro.connect(padG);

  // Acorde de Lá menor com 9ª, em oscilações suaves e levemente desafinadas.
  [55, 110, 130.81, 164.81, 246.94].forEach((f, i) => {
    [-4, 4].forEach((cents) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = cents;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.11 : 0.035;
      o.connect(g).connect(filtro);
      o.start();
    });
  });

  // LFO lento abrindo o filtro, para o pad respirar.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoG = ctx.createGain();
  lfoG.gain.value = 260;
  lfo.connect(lfoG).connect(filtro.frequency);
  lfo.start();
}

export function alternarSom() {
  if (!ctx) montar();
  ligado = !ligado;
  if (ctx.state === 'suspended') ctx.resume();
  const agora = ctx.currentTime;
  mestre.gain.cancelScheduledValues(agora);
  mestre.gain.setTargetAtTime(ligado ? 0.55 : 0, agora, ligado ? 0.8 : 0.25);
  aplicarTrilha();
  return ligado;
}

export function clique(freq = 880, dur = 0.06, vol = 0.05) {
  if (!ligado || !ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(freq, ctx.currentTime);
  o.frequency.exponentialRampToValueAtTime(freq * 0.6, ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start();
  o.stop(ctx.currentTime + dur + 0.02);
}

export function impacto() {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(90, t);
  o.frequency.exponentialRampToValueAtTime(32, t + 1.6);
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 400;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.25, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
  o.connect(f).connect(g).connect(ctx.destination);
  o.start();
  o.stop(t + 2);
}

// ---------- Armadura do robô ----------
let ruido;
function bufferRuido() {
  if (ruido) return ruido;
  ruido = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.3), ctx.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
  return ruido;
}

// Zumbido de servo enquanto as peças voam
export function servo(dur = 2) {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(260, t + dur);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 22;
  const lfoG = ctx.createGain();
  lfoG.gain.value = 18;
  lfo.connect(lfoG).connect(o.frequency);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 900;
  f.Q.value = 2.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.05, t + 0.15);
  g.gain.setValueAtTime(0.05, t + dur - 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(ctx.destination);
  o.start(t);
  lfo.start(t);
  o.stop(t + dur + 0.05);
  lfo.stop(t + dur + 0.05);
}

// Peça de metal encaixando: estalo, "ting" curto e um baque grave
export function encaixe() {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  const n = ctx.createBufferSource();
  n.buffer = bufferRuido();
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 2400 + Math.random() * 800;
  f.Q.value = 1.2;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  n.connect(f).connect(g).connect(ctx.destination);
  n.start(t);
  n.stop(t + 0.15);
  [['triangle', 1500 + Math.random() * 400, 1500, 0.035, 0.25], ['sine', 150, 60, 0.12, 0.15]].forEach(([tipo, de, ate, vol, dur]) => {
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(ate, t + dur * 0.8);
    const gg = ctx.createGain();
    gg.gain.setValueAtTime(vol, t);
    gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(gg).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  });
}

// Reator ligando: varredura subindo, com um harmônico por cima
export function reator() {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  [['sine', 220, 1320, 0.06], ['triangle', 440, 2640, 0.02]].forEach(([tipo, de, ate, vol]) => {
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(ate, t + 0.6);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.08);
    g.gain.setValueAtTime(vol, t + 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 1.15);
  });
}

// ---------- Disparos da armadura ----------
// Carga: um assobio que sobe até o disparo
export function carga(dur = 0.4) {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(380, t);
  o.frequency.exponentialRampToValueAtTime(1900, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.035, t + dur * 0.9);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.08);
}

let ruidoPlano;
function rajadaRuido(t, dur, tipo, de, ate, vol) {
  if (!ruidoPlano) {
    ruidoPlano = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruidoPlano.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = ctx.createBufferSource();
  n.buffer = ruidoPlano;
  const f = ctx.createBiquadFilter();
  f.type = tipo;
  f.frequency.setValueAtTime(de, t);
  f.frequency.exponentialRampToValueAtTime(ate, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(ctx.destination);
  n.start(t);
  n.stop(t + dur + 0.02);
}
function tom(t, tipo, de, ate, dur, vol) {
  const o = ctx.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(de, t);
  o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

// O disparo em si: repulsor (estalo agudo que cai), unibeam (feixe longo e grave), míssil (sopro curto)
export function tiro(tipo = 'repulsor') {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  if (tipo === 'relampago') {
    // Estalos elétricos em sequência, com um zumbido grave por baixo
    for (let i = 0; i < 5; i++) rajadaRuido(t + i * 0.07 + Math.random() * 0.03, 0.09, 'highpass', 5000, 1500, 0.13);
    tom(t, 'sawtooth', 90, 60, 0.6, 0.04);
  } else if (tipo === 'esfera') {
    rajadaRuido(t, 0.6, 'bandpass', 500, 2200, 0.15);
    tom(t, 'sine', 330, 90, 0.6, 0.08);
  } else if (tipo === 'unibeam') {
    rajadaRuido(t, 0.8, 'lowpass', 3000, 300, 0.22);
    tom(t, 'sawtooth', 220, 70, 0.8, 0.06);
    tom(t, 'sine', 1200, 300, 0.6, 0.05);
  } else if (tipo === 'missil') {
    rajadaRuido(t, 0.35, 'bandpass', 900, 2600, 0.12);
  } else {
    rajadaRuido(t, 0.25, 'highpass', 4000, 800, 0.16);
    tom(t, 'sine', 1500, 180, 0.3, 0.07);
  }
}

// Míssil acertando: estouro filtrado com um baque grave
export function explosao() {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  rajadaRuido(t, 0.55, 'lowpass', 1800, 120, 0.2);
  tom(t, 'sine', 110, 38, 0.5, 0.16);
}

// ---------- Doutor Destino ----------
// Feitiço: acorde grave que cresce e abre o filtro, com um brilho agudo por cima
export function feitico(dur = 3.4) {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  [[110, 0.05, 'sawtooth'], [164.8, 0.035, 'triangle'], [220, 0.03, 'triangle'], [1318.5, 0.012, 'sine']].forEach(([f, vol, tipo]) => {
    const o = ctx.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(f, t);
    o.detune.value = (Math.random() - 0.5) * 14;
    const fl = ctx.createBiquadFilter();
    fl.type = 'lowpass';
    fl.frequency.setValueAtTime(350, t);
    fl.frequency.exponentialRampToValueAtTime(3000, t + dur * 0.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl).connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.05);
  });
}
// Peça surgindo no feitiço: um "plim" curto e brilhante
export function surge() {
  if (!ligado || !ctx) return;
  tom(ctx.currentTime, 'sine', 1800 + Math.random() * 500, 900, 0.22, 0.025);
}
// O feitiço estoura no fim: sopro grave e uma varredura descendo
export function estouroFeitico() {
  if (!ligado || !ctx) return;
  const t = ctx.currentTime;
  rajadaRuido(t, 0.9, 'lowpass', 2600, 150, 0.2);
  tom(t, 'sine', 880, 110, 0.9, 0.06);
  tom(t, 'sine', 70, 40, 0.8, 0.14);
}

// ---------- Trilhas dos trajes (compostas aqui, originais) ----------
// Com o som ligado, vestir um traje troca o pad ambiente pela trilha do personagem, num fade cruzado:
// Homem de Ferro = hard rock (riff de guitarra distorcida, baixo e bateria); Doutor Destino = órgão, coro grave,
// sino e tambores de marcha, com eco. Com o som desligado nada toca; ao ligar, já entra a trilha do traje vestido.
// Um sequenciador agenda as notas um pouco à frente do relógio do áudio (o setInterval sozinho atrasaria).
let trilhaQuer = null; // trilha pedida (vale mesmo antes de o áudio existir)
let tocando = null; // { nome, saida, timer, passo, proximo }
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
let ruidoTrilha;
function ruidoT() {
  if (!ruidoTrilha) {
    ruidoTrilha = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = ruidoTrilha.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return ruidoTrilha;
}
// Envelope simples: sobe em `ataque`, segura e solta até `fim`
function envelope(g, t, vol, ataque, fim, solta = 0.08) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + ataque);
  g.gain.setValueAtTime(vol, Math.max(t + ataque, fim - solta));
  g.gain.exponentialRampToValueAtTime(0.0001, fim);
}
function osc(tipo, freq, t, fim, destino, ganho = 1, detune = 0) {
  const o = ctx.createOscillator();
  o.type = tipo;
  o.frequency.setValueAtTime(freq, t);
  o.detune.value = detune;
  const g = ctx.createGain();
  g.gain.value = ganho;
  o.connect(g).connect(destino);
  o.start(t);
  o.stop(fim + 0.05);
  return o;
}
function rajada(saida, t, dur, tipo, freq, vol, q = 1) {
  const n = ctx.createBufferSource();
  n.buffer = ruidoT();
  const f = ctx.createBiquadFilter();
  f.type = tipo;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(f).connect(g).connect(saida);
  n.start(t, Math.random() * 0.5);
  n.stop(t + dur + 0.02);
}

// --- Instrumentos do Ferro ---
let curvaDist;
function guitarra(saida, t, semi, dur, vol) {
  curvaDist ??= (() => {
    const n = 1024, c = new Float32Array(n), k = 60;
    for (let i = 0; i < n; i++) { const x = (i * 2) / n - 1; c[i] = ((1 + k) * x) / (1 + k * Math.abs(x)); }
    return c;
  })();
  const fim = t + dur;
  const pre = ctx.createGain();
  // Power chord: fundamental, quinta e oitava, com duas cordas levemente desafinadas cada
  const f = hz(40 + semi);
  [[1, 0.32], [1.4983, 0.25], [2, 0.22]].forEach(([m, v]) => [-8, 8].forEach((d) => osc('sawtooth', f * m, t, fim, pre, v, d)));
  const dist = ctx.createWaveShaper();
  dist.curve = curvaDist;
  dist.oversample = '2x';
  const corpo = ctx.createBiquadFilter();
  corpo.type = 'lowpass';
  corpo.frequency.value = 2600;
  const env = ctx.createGain();
  envelope(env, t, vol, 0.004, fim, 0.05);
  pre.connect(dist).connect(corpo).connect(env).connect(saida);
}
function baixo(saida, t, semi, dur, vol) {
  const fim = t + dur;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = 420;
  const env = ctx.createGain();
  envelope(env, t, vol, 0.006, fim, 0.04);
  osc('sawtooth', hz(28 + semi), t, fim, f);
  f.connect(env).connect(saida);
}
function bumbo(saida, t, vol) {
  const g = ctx.createGain();
  envelope(g, t, vol, 0.003, t + 0.38, 0.3);
  const o = osc('sine', 140, t, t + 0.4, g);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.connect(saida);
}
function caixa(saida, t, vol) {
  rajada(saida, t, 0.18, 'highpass', 1400, vol);
  const g = ctx.createGain();
  envelope(g, t, vol * 0.6, 0.002, t + 0.12, 0.1);
  osc('triangle', 190, t, t + 0.12, g);
  g.connect(saida);
}
const chimbal = (saida, t, vol) => rajada(saida, t, 0.045, 'highpass', 7500, vol);
const prato = (saida, t) => rajada(saida, t, 1.2, 'highpass', 5000, 0.12);

// Riff original em Mi menor, em colcheias (null = a nota anterior continua soando)
const A = [0, 0, null, 0, 3, null, 5, null], B = [0, 0, null, 0, 7, null, 5, 3], C = [10, null, 8, null, 7, null, 5, null];
const RIFF = [...A, ...B, ...A, ...C];
function tocarFerro(s, i, t, passo) {
  const n = RIFF[i];
  if (n !== null) {
    let dur = passo;
    for (let k = i + 1; k < RIFF.length && RIFF[k] === null; k++) dur += passo;
    guitarra(s, t, n, dur * 0.92, 0.16);
    baixo(s, t, n, dur * 0.9, 0.18);
  }
  const b = i % 8;
  if (b === 0 || b === 3 || b === 4) bumbo(s, t, 0.5);
  if (b === 2 || b === 6) caixa(s, t, 0.28);
  chimbal(s, t, b % 2 ? 0.04 : 0.08);
  if (i === 0) prato(s, t);
}

// --- Instrumentos do Destino ---
function orgao(saida, t, notas, dur, vol) {
  const fim = t + dur;
  const env = ctx.createGain();
  envelope(env, t, vol, 0.9, fim, 1.2);
  // Registros do órgão: fundamental, oitava, quinta da oitava e duas oitavas
  notas.forEach((m) => [[1, 0.5], [2, 0.3], [3, 0.12], [4, 0.1]].forEach(([k, v]) => osc('sine', hz(m) * k, t, fim, env, v)));
  env.connect(saida);
}
function coro(saida, t, midi, dur, vol) {
  const fim = t + dur;
  const voz = ctx.createGain();
  const vib = ctx.createOscillator();
  vib.frequency.value = 5;
  const vibG = ctx.createGain();
  vibG.gain.value = 7;
  vib.connect(vibG);
  vib.start(t);
  vib.stop(fim + 0.05);
  // Três vozes desafinadas, filtradas nos formantes de um "aa" grave
  [-12, 0, 11].forEach((d) => {
    const o = osc('sawtooth', hz(midi), t, fim, voz, 0.33, d);
    vibG.connect(o.detune);
  });
  const env = ctx.createGain();
  envelope(env, t, vol, 0.7, fim, 0.9);
  [[650, 6, 1], [1080, 8, 0.6], [2500, 10, 0.25]].forEach(([f, q, g]) => {
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f;
    bp.Q.value = q;
    const gg = ctx.createGain();
    gg.gain.value = g;
    voz.connect(bp).connect(gg).connect(env);
  });
  env.connect(saida);
}
function tambor(saida, t, vol) {
  const g = ctx.createGain();
  envelope(g, t, vol, 0.004, t + 1.1, 1);
  const o = osc('sine', 78, t, t + 1.1, g);
  o.frequency.exponentialRampToValueAtTime(52, t + 0.5);
  g.connect(saida);
  rajada(saida, t, 0.25, 'lowpass', 300, vol * 0.5);
}
function sino(saida, t, midi, vol) {
  const g = ctx.createGain();
  envelope(g, t, vol, 0.005, t + 4, 3.9);
  // Parciais desarmônicos de sino de bronze
  [[1, 0.5], [2.0, 0.3], [2.76, 0.25], [5.4, 0.12], [8.9, 0.05]].forEach(([k, v]) => osc('sine', hz(midi) * k, t, t + 4, g, v));
  g.connect(saida);
}
// Ré menor: i - VI - iv - V (Dm, Sib, Sol menor, Lá), dois compassos cada; o coro canta uma nota por compasso
const ACORDES = [[50, 53, 57, 62], [46, 50, 53, 58], [43, 46, 50, 55], [45, 49, 52, 57]];
const CORO = [69, 65, 65, 62, 67, 70, 69, 73];
function tocarDestino(s, i, t, passo) {
  if (i % 8 === 0) {
    const ac = ACORDES[i / 8];
    orgao(s, t, ac, passo * 8 + 0.4, 0.05);
    sino(s, t, ac[0] - 12, 0.08);
  }
  if (i % 4 === 0) coro(s, t, CORO[i / 4], passo * 4 + 0.3, 0.5);
  const b = i % 4;
  if (b === 0 || b === 2) tambor(s, t, b === 0 ? 0.4 : 0.26);
  if (i % 8 === 7) { tambor(s, t + passo * 0.5, 0.22); tambor(s, t + passo * 0.75, 0.28); } // repique antes do acorde
}

// `passo`: duração de um passo do sequenciador; `total`: passos até repetir; `eco`: quanto vai para a sala
const TRILHAS = {
  ferro: { passo: 60 / 132 / 2, total: RIFF.length, tocar: tocarFerro, volume: 0.9, eco: 0.12 },
  destino: { passo: 60 / 66, total: 32, tocar: tocarDestino, volume: 1, eco: 0.55 },
};
function iniciarTrilha(nome) {
  const def = TRILHAS[nome];
  const agora = ctx.currentTime;
  const saida = ctx.createGain();
  saida.gain.setValueAtTime(0.0001, agora);
  saida.gain.exponentialRampToValueAtTime(def.volume, agora + 1.5);
  saida.connect(mestre);
  const envio = ctx.createGain();
  envio.gain.value = def.eco;
  saida.connect(envio).connect(eco);
  const tr = { nome, saida, passo: 0, proximo: agora + 0.1 };
  tr.timer = setInterval(() => {
    // Aba em segundo plano atrasa o timer: em vez de tocar tudo o que ficou para trás, retoma de agora
    if (tr.proximo < ctx.currentTime) tr.proximo = ctx.currentTime + 0.05;
    while (tr.proximo < ctx.currentTime + 0.2) {
      def.tocar(saida, tr.passo, tr.proximo, def.passo);
      tr.proximo += def.passo;
      tr.passo = (tr.passo + 1) % def.total;
    }
  }, 40);
  return tr;
}
function pararTrilha(tr) {
  const agora = ctx.currentTime;
  tr.saida.gain.cancelScheduledValues(agora);
  tr.saida.gain.setValueAtTime(tr.saida.gain.value, agora);
  tr.saida.gain.setTargetAtTime(0.0001, agora, 0.35);
  clearInterval(tr.timer);
  setTimeout(() => tr.saida.disconnect(), 4000); // deixa o eco e as notas já agendadas morrerem no fade
}
function aplicarTrilha() {
  if (!ctx) return;
  const quer = ligado ? trilhaQuer : null;
  padG.gain.setTargetAtTime(trilhaQuer ? 0 : 1, ctx.currentTime, 0.5);
  if ((tocando?.nome ?? null) === quer) return;
  if (tocando) pararTrilha(tocando);
  tocando = quer ? iniciarTrilha(quer) : null;
}
// null (volta o pad ambiente), 'ferro' ou 'destino'
export function setTrilha(nome) {
  trilhaQuer = nome;
  aplicarTrilha();
}

export const somLigado = () => ligado;
