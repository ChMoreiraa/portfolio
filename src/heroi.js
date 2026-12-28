// Foto de armadura do Sobre: as íris seguem o ponteiro, as seis skills saem do propulsor da palma como
// Joias do Infinito e orbitam a mão, e o clique faz o capacete crescer sobre o rosto (nano.js).
import { gsap } from 'gsap';
import { siClaude, siGithub, siNodedotjs, siPostgresql, siPython } from 'simple-icons';
import javaSvg from 'devicon/icons/java/java-plain.svg?raw';
import { t } from './i18n.js';
import { criarNano } from './nano.js';
import { clique, encaixe, reator, servo, carga, tiro } from './som.js';

const JOIAS = [
  { nome: 'Python', icone: siPython, cor: '#FFC928' }, // Mente
  { nome: 'Claude', icone: siClaude, cor: '#FF7A1A' }, // Alma
  { nome: 'Java', cor: '#FF2B45' }, // Realidade
  { nome: 'PostgreSQL', icone: siPostgresql, cor: '#2F86FF' }, // Espaço
  { nome: 'GitHub', icone: siGithub, cor: '#A24BFF' }, // Poder
  { nome: 'Node.js', icone: siNodedotjs, cor: '#22D672' }, // Tempo
];
// A xícara do Java não existe no simple-icons (saiu por marca registrada): vem do devicon, em 128×128
const icone = ({ icone: i }) => (i ? `<svg class="joia__icone" viewBox="0 0 24 24" aria-hidden="true"><path d="${i.path}"/></svg>` : javaSvg.replace('<svg', '<svg class="joia__icone" aria-hidden="true"'));
const PASTA = '/armadura';
const AZUL = '#7FD8FF';
// Em % do quadro da foto (1024×1536): centro da palma e raios da órbita
const PALMA = { x: 26.4, y: 64.1 };
const RAIO = { x: 27, y: 15.5 };
const VOLTA = 30; // segundos

const PEDRA = `<svg class="joia__pedra" viewBox="0 0 64 64" aria-hidden="true">
  <path fill="currentColor" d="M20 3h24l17 17v24L44 61H20L3 44V20z"/>
  <g fill="#fff"><path opacity=".5" d="M20 3h24l-5 11H25z"/><path opacity=".32" d="M20 3l5 11-11 11L3 20z"/><path opacity=".16" d="M44 3l17 17-11 5-11-11z"/></g>
  <g fill="#000"><path opacity=".1" d="M3 20l11 5v14L3 44z"/><path opacity=".22" d="M61 20v24l-11-5V25z"/><path opacity=".3" d="M3 44l11-5 11 11-5 11z"/><path opacity=".48" d="M61 44L44 61l-5-11 11-11z"/><path opacity=".42" d="M20 61l5-11h14l5 11z"/><path opacity=".3" d="M25 14h14l11 11v14L39 50H25L14 39V25z"/></g>
  <path fill="none" stroke="#fff" stroke-opacity=".45" d="M25 14h14l11 11v14L39 50H25L14 39V25z"/>
</svg>`;

export function ligarHeroi({ foto, reduzido, ponteiroFino }) {
  const quadro = document.querySelector('#flutua');
  const heroi = document.querySelector('#heroi');
  const caixa = document.querySelector('#joias');
  const corpo = document.querySelector('#foto');
  const $ = (s) => heroi.querySelector(s);

  corpo.addEventListener('load', () => quadro.classList.remove('sem-foto'));
  corpo.src = foto;
  // decode() antes da hora: sem isso as peças eram abertas no clique e o primeiro fechamento engasgava
  heroi.querySelectorAll('[data-camada]').forEach((el) => { el.src = `${PASTA}/${el.dataset.camada}.webp`; el.decode?.().catch(() => {}); });

  /* ---------- Joias ---------- */
  caixa.insertAdjacentHTML('beforeend', JOIAS.map((j) => `<button class="joia" type="button" style="--cor:${j.cor}" aria-label="${j.nome}"><span class="joia__in">${PEDRA}${icone(j)}</span><small>${j.nome}</small></button>`).join(''));
  const feixe = caixa.querySelector('.joias__feixe');
  const joias = [...caixa.querySelectorAll('.joia')].map((el, i) => ({ el, i, cor: JOIAS[i].cor, abre: reduzido ? 1 : 0 }));
  let acesa = null;
  let giro = -0.5;
  const ritmo = { v: 1 };

  function acender(j) {
    if (acesa === j) return;
    acesa?.el.classList.remove('acesa');
    acesa = j;
    j?.el.classList.add('acesa');
    quadro.classList.toggle('com-joia', !!j);
    quadro.style.setProperty('--luz', j ? j.cor : AZUL);
    // Uma joia acesa segura a órbita: o alvo não foge do cursor
    gsap.to(ritmo, { v: j ? 0 : 1, duration: j ? 0.25 : 1.2, overwrite: true });
    if (j) clique(620 + j.i * 110, 0.14, 0.05);
    if (reduzido) posicionar();
  }
  joias.forEach((j) => {
    j.el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') acender(j); });
    j.el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') acender(null); });
    j.el.addEventListener('focus', () => { if (j.el.matches(':focus-visible')) acender(j); });
    j.el.addEventListener('blur', () => acender(null));
    j.el.addEventListener('click', (e) => { if (e.pointerType && e.pointerType !== 'mouse') acender(acesa === j ? null : j); });
  });

  let larg = 0, alt = 0;
  function posicionar() {
    joias.forEach((j) => {
      const a = giro + (j.i / joias.length) * Math.PI * 2;
      const s = Math.sin(a);
      const x = ((PALMA.x + Math.cos(a) * RAIO.x * j.abre) / 100) * larg;
      const y = ((PALMA.y + (s * RAIO.y - Math.cos(a) * 2.5) * j.abre) / 100) * alt;
      const esc = (0.9 + s * 0.13) * Math.min(1, j.abre * 1.2);
      j.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${esc.toFixed(3)})`;
      j.el.style.opacity = Math.min(1, j.abre * 3);
      j.el.style.zIndex = j === acesa ? 9 : s > 0 ? 3 : 2;
      if (j === acesa) {
        const px = (PALMA.x / 100) * larg, py = (PALMA.y / 100) * alt;
        feixe.style.width = `${Math.hypot(x - px, y - py).toFixed(1)}px`;
        feixe.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) rotate(${Math.atan2(y - py, x - px).toFixed(3)}rad)`;
      }
    });
  }
  new ResizeObserver(() => { larg = caixa.clientWidth; alt = caixa.clientHeight; posicionar(); }).observe(caixa);

  // O propulsor carrega e solta uma joia de cada vez
  function soltarJoias() {
    const palma = $('.heroi__palma');
    const tl = gsap.timeline({ delay: 0.5 });
    tl.call(() => carga(0.7), null, 0).fromTo(palma, { scale: 0.6, opacity: 0.3 }, { scale: 1.5, opacity: 1, duration: 0.7, ease: 'power2.in' }, 0);
    joias.forEach((j, i) => {
      const em = 0.7 + i * 0.24;
      tl.call(() => { quadro.style.setProperty('--luz', j.cor); if (i % 2 === 0) tiro('repulsor'); }, null, em)
        .fromTo(palma, { scale: 1.7 }, { scale: 1.1, duration: 0.22, ease: 'power2.out' }, em)
        .to(j, { abre: 1, duration: 1.5, ease: 'back.out(1.5)' }, em);
    });
    tl.call(() => { if (!acesa) quadro.style.setProperty('--luz', AZUL); }).to(palma, { scale: 1, duration: 0.6, clearProps: 'transform,opacity' });
  }

  /* ---------- Olhos ---------- */
  // Cada eixo é uma mola sem repique: parte e chega macio e aceita alvo novo no meio do caminho, sem tranco
  const mola = () => ({ v: 0, vel: 0, k: 2 / 0.18 });
  const olho = [mola(), mola()];
  const seguir = (m, alvo, dt) => {
    const d = m.v - alvo, e = Math.exp(-m.k * dt), c = (m.vel + m.k * d) * dt;
    m.vel = (m.vel - m.k * c) * e;
    m.v = alvo + (d + c) * e;
  };
  const iris = heroi.querySelectorAll('.heroi__olho img');
  let ultimo = 0, ponteiro = null, alvo = [0, 0], antes = '';
  function mirar(dt) {
    if (ponteiro) {
      const r = heroi.getBoundingClientRect();
      // tanh no lugar de um limite seco: longe do rosto o olhar desacelera em vez de travar
      alvo = [Math.tanh((ponteiro.x - r.left - r.width * 0.57) / Math.min(420, innerWidth * 0.45)), Math.tanh((ponteiro.y - r.top - r.height * 0.25) / 360)];
    }
    alvo.forEach((a, i) => seguir(olho[i], a, dt));
    const x = olho[0].v * 7.4, y = olho[1].v * (olho[1].v > 0 ? 7 : 4.5);
    const agora = `translate(${x.toFixed(2)}%, ${y.toFixed(2)}%)`;
    if (agora === antes) return;
    antes = agora;
    iris.forEach((el) => { el.style.transform = agora; });
  }

  /* ---------- Laço: só roda com a foto na tela ---------- */
  let visivel = false, solto = reduzido;
  const notar = (e) => { ultimo = performance.now(); ponteiro = { x: e.clientX, y: e.clientY }; };
  addEventListener('pointermove', notar, { passive: true });
  addEventListener('pointerdown', notar, { passive: true });
  const quadroAQuadro = (_, dt) => {
    mirar(Math.min(dt, 60) / 1000);
    if (reduzido) return;
    giro += (Math.min(dt, 60) / 1000 / VOLTA) * Math.PI * 2 * ritmo.v;
    posicionar();
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting === visivel) return;
    visivel = e.isIntersecting;
    if (visivel) gsap.ticker.add(quadroAQuadro); else gsap.ticker.remove(quadroAQuadro);
  }).observe(quadro);
  // As joias só saem quando a mão já está à vista
  const vigia = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || solto) return;
    solto = true;
    vigia.disconnect();
    soltarJoias();
  }, { threshold: 0.6 });
  vigia.observe($('.heroi__mira'));
  // Sem mouse, ele olha em volta sozinho quando ninguém toca na tela
  if (!ponteiroFino && !reduzido) {
    setInterval(() => {
      if (!visivel || performance.now() - ultimo < 2600) return;
      ponteiro = null;
      alvo = Math.random() < 0.4 ? [0, 0] : [Math.random() * 1.6 - 0.8, Math.random() - 0.4];
    }, 1900);
  }

  /* ---------- Capacete ---------- */
  // Parado e aberto, só existem imagens; o canvas entra durante o crescimento e com o capacete fechado
  const tela = $('.heroi__nano'), cabelo = $('.heroi__cabelo');
  const INICIO = -0.12, FIM = 1.4;
  const nano = { t: INICIO };
  let desenhar = null;
  const pintar = () => {
    if (!desenhar) return;
    const usa = nano.t > INICIO + 0.001;
    if (usa) desenhar(nano.t);
    tela.style.visibility = usa ? 'visible' : 'hidden';
    cabelo.style.visibility = usa ? 'hidden' : 'visible';
  };
  const capa = gsap.timeline({ paused: true });
  // Um movimento só, do pescoço aos olhos, sem emenda
  capa.to(nano, { t: FIM, duration: 2, ease: 'sine.inOut', onUpdate: pintar }, 0)
    .call(encaixe, null, 1.5)
    .call(() => { if (!capa.reversed()) reator(); }, null, 1.6)
    .fromTo($('.heroi__luz'), { opacity: 0 }, { keyframes: { opacity: [0, 0.55, 0.35, 1], easeEach: 'sine.inOut' }, duration: 0.7, ease: 'none' }, 1.55);
  // Textura e shader ficam prontos antes do clique, no ócio
  const preparar = () => criarNano(tela, PASTA).then((d) => { desenhar = d; d(INICIO); pintar(); }).catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(preparar, { timeout: 3000 }); else setTimeout(preparar, 800);
  new ResizeObserver(pintar).observe(tela);

  let fechado = false;
  function alternar() {
    fechado = !fechado;
    heroi.setAttribute('aria-pressed', String(fechado));
    heroi.dataset.cursor = fechado ? 'cursor.abrirCapacete' : 'cursor.fecharCapacete';
    if (ponteiroFino) { const r = document.querySelector('.cursor__rotulo'); if (r?.textContent) r.textContent = t(heroi.dataset.cursor); }
    if (reduzido) { capa.progress(fechado ? 1 : 0, true); pintar(); return; }
    servo(fechado ? 1.9 : 1.4);
    if (fechado) capa.timeScale(1).play(); else capa.timeScale(1.25).reverse();
  }
  heroi.addEventListener('click', alternar);
}
