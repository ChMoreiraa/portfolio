// "Como eu trabalho" na oficina: a rolagem monta a armadura, um passo por vez, e o reator de seis segmentos mostra
// (e escolhe) o passo. A cena 3D fica em oficina3d.js e só é baixada quando a seção está chegando.
import { clique, servo, encaixe, reator, carga, tiro } from './som.js';

// O que o painel mostra em cada passo: o princípio, como eu ajo nele e as soft skills que uso ali.
const INFO = {
  pedido: {
    t: { pt: 'Ouvir o problema, não a solução', en: 'Hear the problem, not the solution' },
    d: {
      pt: 'Começo pela dor de quem pede: o que toma tempo, o que custa caro e o que acontece se nada mudar.',
      en: 'I start from the pain behind the request: what takes time, what costs money and what happens if nothing changes.',
    },
    soft: [{ pt: 'Escuta ativa', en: 'Active listening' }, { pt: 'Empatia com quem usa', en: 'User empathy' }, { pt: 'Comunicação clara', en: 'Clear communication' }],
  },
  entender: {
    t: { pt: 'Medir antes de apostar', en: 'Measure before betting' },
    d: {
      pt: 'Antes de propor IA, levanto dados, regras e custo por uso. Se a conta não fecha, não vira projeto.',
      en: 'Before proposing AI, I check the data, the rules and the cost per use. If the numbers do not add up, it does not become a project.',
    },
    soft: [{ pt: 'Pensamento crítico', en: 'Critical thinking' }, { pt: 'Visão de negócio', en: 'Business sense' }, { pt: 'Curiosidade', en: 'Curiosity' }],
  },
  planejar: {
    t: { pt: 'Etapas pequenas, a mais útil primeiro', en: 'Small steps, most useful first' },
    d: {
      pt: 'Divido o trabalho em entregas que já resolvem parte do problema, cada uma com um critério claro de pronto.',
      en: 'I split the work into deliveries that already solve part of the problem, each with a clear definition of done.',
    },
    soft: [{ pt: 'Organização', en: 'Organization' }, { pt: 'Priorização', en: 'Prioritization' }, { pt: 'Autonomia', en: 'Autonomy' }],
  },
  construir: {
    t: { pt: 'Código simples, feito para durar', en: 'Simple code, built to last' },
    d: {
      pt: 'Do back-end à interface, escrevo código legível e uso agentes de IA para acelerar o repetitivo. A decisão continua minha.',
      en: 'From back-end to interface, I write readable code and use AI agents to speed up the repetitive parts. The decisions stay mine.',
    },
    soft: [{ pt: 'Foco', en: 'Focus' }, { pt: 'Aprender rápido', en: 'Fast learning' }, { pt: 'Trabalho em equipe', en: 'Teamwork' }],
  },
  testes: {
    t: { pt: 'Errar no teste, não em produção', en: 'Fail in tests, not in production' },
    d: {
      pt: 'Nada vai para produção sem teste e revisão. Quando algo falha, volto, corrijo a causa e testo de novo.',
      en: 'Nothing goes to production without tests and review. When something fails, I go back, fix the cause and test again.',
    },
    soft: [{ pt: 'Rigor técnico', en: 'Technical rigor' }, { pt: 'Honestidade com o resultado', en: 'Honest about results' }, { pt: 'Persistência', en: 'Persistence' }],
  },
  entregar: {
    t: { pt: 'Entregar é só o começo', en: 'Delivering is just the start' },
    d: {
      pt: 'Publico, acompanho o uso e o custo e ajusto junto com quem usa no dia a dia.',
      en: 'I ship, follow usage and cost, and adjust it together with the people who use it every day.',
    },
    soft: [{ pt: 'Responsabilidade', en: 'Ownership' }, { pt: 'Ouvir feedback', en: 'Taking feedback' }, { pt: 'Melhoria contínua', en: 'Continuous improvement' }],
  },
};

const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// `alvo`: onde a rolagem para ao escolher o passo. `ancora`: ponto da armadura (e osso) que o painel aponta.
const PASSOS = [
  { id: 'pedido', t: { pt: 'Pedido', en: 'Request' }, alvo: 0.55, ancora: [[0, 0.51, 0.23], 0] },
  { id: 'entender', t: { pt: 'Entender', en: 'Understand' }, alvo: 1.8, ancora: [[-0.1, 0.8, 0.12], 1] },
  { id: 'planejar', t: { pt: 'Planejar', en: 'Plan' }, alvo: 2.72, ancora: [[0, 0.63, 0.75], 0] },
  { id: 'construir', t: { pt: 'Construir', en: 'Build' }, alvo: 3.6, ancora: [[-0.3, 0.55, 0.05], 5] },
  { id: 'testes', t: { pt: 'Testes passam?', en: 'Tests pass?' }, alvo: 4.82, ancora: [[-0.4, -0.02, 0.09], 7] },
  { id: 'entregar', t: { pt: 'Entregar', en: 'Deliver' }, alvo: 5.97, ancora: [[0, 0.51, 0.23], 0] },
];

// Falas do assistente: valem a partir de `de`
const FALAS = [
  { de: 0, pt: 'Novo pedido recebido. Ligando o reator.', en: 'New request received. Powering up the reactor.' },
  { de: 1, pt: 'Escaneando o problema antes de propor qualquer coisa.', en: 'Scanning the problem before proposing anything.' },
  { de: 2, pt: 'Planta aberta. Uma etapa de cada vez.', en: 'Blueprint open. One step at a time.' },
  { de: 3, pt: 'Montagem em andamento. Cada peça no seu lugar.', en: 'Assembly in progress. Every piece in its place.' },
  { de: 4, pt: 'Testando o propulsor direito.', en: 'Testing the right repulsor.' },
  { de: 4.33, erro: true, pt: 'Falha no propulsor. Voltando para ajustar.', en: 'Repulsor failure. Going back to fix it.' },
  { de: 4.68, pt: 'Ajustado. Todos os testes passam.', en: 'Fixed. All tests pass.' },
  { de: 5, pt: 'Tudo pronto. Entrega liberada.', en: 'All set. Cleared for delivery.' },
  { de: 5.55, pt: 'Entregue. Sigo acompanhando o uso.', en: 'Delivered. Still following the usage.' },
];

// Etiquetas presas à armadura, de `de` até `ate`
const ETIQUETAS = [
  { de: 1.62, ate: 2.02, p: [0.1, 0.86, 0.05], pt: 'quem usa', en: 'who uses it' },
  { de: 1.46, ate: 2.02, p: [0.2, 0.42, 0.12], pt: 'dados', en: 'data' },
  { de: 1.34, ate: 2.02, p: [0.42, -0.02, 0.08], pt: 'regras', en: 'rules' },
  { de: 1.18, ate: 2.02, p: [0.17, -0.55, 0.08], pt: 'custo por uso', en: 'cost per use' },
  { de: 2.35, ate: 3.05, p: [0.35, 0.5, 0.6], pt: 'etapa 1 · a mais útil', en: 'step 1 · most useful' },
  { de: 2.45, ate: 3.05, p: [0.6, 0.12, 0.45], pt: 'etapa 2', en: 'step 2' },
  { de: 2.55, ate: 3.05, p: [0.35, -0.55, 0.6], pt: 'etapa 3', en: 'step 3' },
];

// Sons ao passar por um ponto, só rolando para a frente
const SONS = [
  [0.06, reator], [1.0, () => carga(0.7)], [2.0, () => servo(0.9)], [3.02, () => servo(1.8)],
  ...[3.2, 3.35, 3.5, 3.62, 3.74, 3.86].map((v) => [v, encaixe]),
  [4.2, () => carga(0.4)], [4.35, () => clique(170, 0.35, 0.09)], [4.6, encaixe], [4.72, () => tiro('repulsor')],
  [5.05, reator], [5.55, () => tiro('esfera')],
];

const arco = (i) => {
  const f = Math.PI / 3, folga = 0.075, a = -Math.PI / 2 + i * f + folga, b = a + f - folga * 2;
  return `M${(50 + 38 * Math.cos(a)).toFixed(2)} ${(50 + 38 * Math.sin(a)).toFixed(2)}A38 38 0 0 1 ${(50 + 38 * Math.cos(b)).toFixed(2)} ${(50 + 38 * Math.sin(b)).toFixed(2)}`;
};

export function montarOficina(raiz, { idioma, reduzido, rolar, aoMudarAltura }) {
  let lingua = idioma;
  const tx = (o) => o[lingua] ?? o.pt;
  raiz.innerHTML = `
    <div class="ofi">
      <div class="ofi__palco">
        <canvas class="ofi__canvas" aria-hidden="true"></canvas>
        <svg class="ofi__elo" aria-hidden="true"><path/><circle r="3.5"/><circle class="ofi__elo-anel" r="9"/></svg>
        <div class="ofi__etqs" aria-hidden="true">${ETIQUETAS.map(() => '<span class="ofi__etq mono"></span>').join('')}</div>
        <p class="ofi__jarvis mono"><i></i><b>J.A.R.V.I.S.</b><span></span></p>
        <div class="ofi__lado">
          <div class="ofi__painel" aria-live="polite"></div>
          <div class="ofi__controle">
            <svg class="ofi__reator" viewBox="0 0 100 100" aria-hidden="true">
              <circle class="r-aro" cx="50" cy="50" r="48"/><circle class="r-aro" cx="50" cy="50" r="28"/>
              ${PASSOS.map((_, i) => `<g data-passo="${i}"><path class="r-toque" d="${arco(i)}"/><path class="r-base" d="${arco(i)}"/><path class="r-luz" d="${arco(i)}" pathLength="1"/></g>`).join('')}
              <circle class="r-nucleo" cx="50" cy="50" r="22"/><text x="50" y="55.5" text-anchor="middle"></text>
            </svg>
            <ol class="ofi__passos mono">${PASSOS.map((_, i) => `<li><button type="button" data-passo="${i}"></button></li>`).join('')}</ol>
          </div>
        </div>
        <p class="ofi__dica mono"></p>
      </div>
    </div>`;
  const $ = (s) => raiz.querySelector(s), $$ = (s) => [...raiz.querySelectorAll(s)];
  const trilho = $('.ofi'), palco = $('.ofi__palco'), canvas = $('.ofi__canvas'), painel = $('.ofi__painel');
  const fala = $('.ofi__jarvis span'), jarvis = $('.ofi__jarvis'), dica = $('.ofi__dica'), elo = $('.ofi__elo');
  const etqs = $$('.ofi__etq'), luzes = $$('.r-luz'), segs = $$('.ofi__reator g'), botoes = $$('.ofi__passos button'), numero = $('.ofi__reator text');
  const [eloFio, eloPonto, eloAnel] = elo.children;

  let parado = reduzido; // sem fixar na tela: movimento reduzido ou sem WebGL
  let p = 0, quer = 0, passo = -1, falaAtual = -1, escrita, cena = null, pedindo = false, visivel = false, raf = 0, antes = 0, vivo = true;
  let giro = 0, impulso = 0, arrasto = null, lentos = 0, deitado = true;
  trilho.classList.toggle('ofi--parado', parado);

  /* ---------- Textos ---------- */
  function escrever(f) {
    clearInterval(escrita);
    const txt = tx(f);
    jarvis.classList.toggle('erro', !!f.erro);
    if (parado) { fala.textContent = txt; return; }
    let n = 0;
    fala.textContent = '';
    escrita = setInterval(() => { n += 1; fala.textContent = txt.slice(0, n); if (n >= txt.length) clearInterval(escrita); }, 24);
  }
  function mostrarPasso(i) {
    const d = INFO[PASSOS[i].id];
    painel.innerHTML = `<div class="ofi__cartao">
      <p class="ofi__n mono">${lingua === 'pt' ? 'Passo' : 'Step'} ${i + 1}/6 · ${tx(PASSOS[i].t)}</p>
      <h3>${tx(d.t)}</h3><p class="ofi__d">${tx(d.d)}</p>
      <ul>${d.soft.map((s) => `<li>${tx(s)}</li>`).join('')}</ul></div>`;
    numero.textContent = i + 1;
    [segs, botoes].forEach((l) => l.forEach((el, k) => el.classList.toggle('on', k === i)));
    botoes.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current')));
  }
  // No celular a etiqueta fica só com a primeira parte, para caber
  const rotular = () => etqs.forEach((e, i) => { const s = tx(ETIQUETAS[i]); e.textContent = deitado ? s : s.split(' · ')[0]; });
  function textos() {
    botoes.forEach((b, i) => { b.textContent = tx(PASSOS[i].t); });
    rotular();
    dica.dataset.modo = '';
    if (passo >= 0) { mostrarPasso(passo); escrever(FALAS[falaAtual]); }
  }

  /* ---------- Estado conforme p ---------- */
  function aplicar(de) {
    const i = Math.min(5, Math.floor(p + 1e-4));
    if (i !== passo) { passo = i; mostrarPasso(i); }
    const f = FALAS.findLastIndex((x) => p + 1e-4 >= x.de);
    if (f !== falaAtual) { falaAtual = f; escrever(FALAS[f]); }
    luzes.forEach((l, k) => { l.style.strokeDashoffset = 1 - lim((p - k) * 1.12); });
    segs[4].classList.toggle('erro', !!FALAS[f].erro);
    if (p > de && p - de < 0.8) SONS.forEach(([v, tocar]) => { if (de < v && p >= v) tocar(); });
    const modo = parado ? '' : p < 0.35 ? 'rolar' : p > 5.6 && cena ? 'girar' : 'nada';
    if (modo !== dica.dataset.modo) {
      dica.dataset.modo = modo;
      if (modo === 'rolar') dica.textContent = lingua === 'pt' ? 'role para montar' : 'scroll to assemble';
      if (modo === 'girar') dica.textContent = lingua === 'pt' ? 'arraste para girar' : 'drag to rotate';
      canvas.classList.toggle('girar', modo === 'girar');
    }
  }
  function etiquetar() {
    if (!cena) return;
    ETIQUETAS.forEach((e, i) => {
      const on = p >= e.de && p < e.ate;
      etqs[i].classList.toggle('on', on);
      if (!on) return;
      const q = cena.projetar(e.p);
      etqs[i].style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`;
    });
    if (!deitado) return;
    const [ponto, osso] = PASSOS[passo].ancora, a = cena.projetar(ponto, osso);
    const c = painel.getBoundingClientRect(), b = palco.getBoundingClientRect();
    const x = c.right - b.left, y = c.top - b.top + 34, dobra = Math.max(x + 24, a.x - Math.abs(a.y - y) * 0.7);
    eloFio.setAttribute('d', `M${x} ${y}H${dobra.toFixed(1)}L${a.x.toFixed(1)} ${a.y.toFixed(1)}`);
    [eloPonto, eloAnel].forEach((k) => { k.setAttribute('cx', a.x); k.setAttribute('cy', a.y); });
  }

  /* ---------- Quadro ---------- */
  function lerRolagem() {
    if (parado) return;
    const r = trilho.getBoundingClientRect(), curso = r.height - palco.offsetHeight;
    quer = curso > 0 ? lim(-r.top / curso) * 6 : 0;
  }
  function quadro(agora) {
    raf = 0;
    if (!vivo || !visivel) return;
    const dt = lim((agora - antes) / 1000, 0, 0.1);
    antes = agora;
    lerRolagem();
    const de = p;
    p = parado || Math.abs(quer - p) < 0.0005 ? quer : p + (quer - p) * (1 - Math.exp(-dt * 9));
    aplicar(de);
    if (p < 5.4) { giro *= Math.exp(-dt * 6); impulso = 0; }
    else if (!arrasto) { giro += impulso * dt; impulso *= Math.exp(-dt * 2.5); }
    if (cena) {
      cena.quadro(p, parado ? 0 : agora / 1000, giro);
      etiquetar();
      // Aparelho lento: baixa a resolução uma vez
      if (dt > 0.03 && dt < 0.1) { lentos += 1; if (lentos === 45) cena.aliviar(); } else if (lentos < 45) lentos = Math.max(0, lentos - 1);
    }
    if (!parado) pedir();
  }
  const pedir = () => { if (!raf && visivel && vivo) raf = requestAnimationFrame(quadro); };

  function medir() {
    deitado = palco.clientWidth > 860;
    rotular();
    cena?.medir({ deitado });
    pedir();
  }
  async function carregar() {
    if (pedindo) return;
    pedindo = true;
    try {
      const { criarOficina3d } = await import('./oficina3d.js');
      const c = await criarOficina3d(canvas, '/oficina/mark85.bin');
      if (!vivo) return;
      cena = c;
      medir();
      palco.classList.add('ofi--pronta');
    } catch (e) {
      // Sem WebGL ou sem a malha: ficam os textos e o reator, sem prender a rolagem
      console.warn('oficina 3D indisponível', e);
      parado = true;
      trilho.classList.add('ofi--parado', 'ofi--sem3d');
      aoMudarAltura?.();
      pedir();
    }
  }

  function escolher(i) {
    clique(900 + i * 80, 0.06, 0.04);
    if (parado) { quer = PASSOS[i].alvo; pedir(); return; }
    const r = trilho.getBoundingClientRect();
    rolar(scrollY + r.top + (PASSOS[i].alvo / 6) * (r.height - palco.offsetHeight));
  }
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-passo]');
    if (b) escolher(+b.dataset.passo);
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (p < 5.5) return;
    arrasto = { x: e.clientX, t: e.timeStamp };
    impulso = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!arrasto) return;
    const d = (e.clientX - arrasto.x) * 0.008, t = Math.max(1, e.timeStamp - arrasto.t);
    giro += d;
    impulso = impulso * 0.6 + (d / t) * 1000 * 0.4;
    arrasto = { x: e.clientX, t: e.timeStamp };
    pedir();
  });
  ['pointerup', 'pointercancel'].forEach((ev) => canvas.addEventListener(ev, () => { arrasto = null; }));

  const perto = new IntersectionObserver(([e]) => { if (e.isIntersecting) { perto.disconnect(); carregar(); } }, { rootMargin: '150% 0px' });
  perto.observe(trilho);
  const naTela = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; antes = performance.now(); pedir(); });
  naTela.observe(trilho);
  const ro = new ResizeObserver(medir);
  ro.observe(palco);

  textos();
  aplicar(0);
  return { traduzir(l) { lingua = l; textos(); aplicar(p); pedir(); } };
}
