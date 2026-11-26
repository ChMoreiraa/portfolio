// Som ambiente gerado no navegador (Web Audio): um pad grave e cliques curtos de interface.
let ctx, mestre, ligado = false;

function montar() {
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  mestre = ctx.createGain();
  mestre.gain.value = 0;
  mestre.connect(ctx.destination);

  const filtro = ctx.createBiquadFilter();
  filtro.type = 'lowpass';
  filtro.frequency.value = 520;
  filtro.Q.value = 0.7;
  filtro.connect(mestre);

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

export const somLigado = () => ligado;
