// Carrossel dos Projetos: uma fileira em arco, sem fim, que anda sozinha.
// Pausa com o mouse em cima, com foco do teclado, ao arrastar, fora da tela ou no botão de pausa.
import { gsap } from 'gsap';

const ESPERA = 4200, ESPERA_TOQUE = 8000;
const ICONES = {
  ant: '<path d="M15 5l-7 7 7 7"/>', prox: '<path d="M9 5l7 7-7 7"/>',
  pausa: '<path d="M9 6v12M15 6v12"/>', toca: '<path d="M8 5.5l10 6.5-10 6.5z"/>',
};
const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[k]}</svg>`;

export function criarCarrossel({ raiz, grade, reduzido, t, aoCentro }) {
  const e = { p: 0 };
  let itens = [], passo = 400, centro = -1, relogio = 0, tween = null;
  let naTela = false, sobre = false, foco = false, pausado = reduzido, arrasto = null, arrastou = false;
  const n = () => itens.length;
  const mod = (v, m) => ((v % m) + m) % m;
  const distancia = (i) => mod(i - e.p + n() / 2, n()) - n() / 2; // menor caminho até o centro

  const barra = document.createElement('div');
  barra.className = 'carrossel__barra';
  const seta = (dir) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `carrossel__seta carrossel__seta--${dir < 0 ? 'ant' : 'prox'}`;
    b.innerHTML = svg(dir < 0 ? 'ant' : 'prox');
    b.addEventListener('click', () => mover(dir));
    return b;
  };
  const ant = seta(-1), prox = seta(1), pontos = document.createElement('div'), pausa = document.createElement('button');
  pontos.className = 'carrossel__pontos';
  pausa.type = 'button';
  pausa.className = 'carrossel__pausa';
  pausa.addEventListener('click', () => { pausado = !pausado; rotular(); agendar(); });
  barra.append(pausa, pontos);
  raiz.append(ant, prox, barra);

  function rotular() {
    ant.setAttribute('aria-label', t('carr.ant'));
    prox.setAttribute('aria-label', t('carr.prox'));
    pausa.setAttribute('aria-label', t(pausado ? 'carr.tocar' : 'carr.pausar'));
    pausa.innerHTML = svg(pausado ? 'toca' : 'pausa');
  }

  function por() {
    itens.forEach((el, i) => {
      const d = distancia(i), a = Math.abs(d);
      el.style.transform = `translate3d(${(d * passo).toFixed(2)}px,0,${(-a * 70).toFixed(1)}px) rotateY(${(-d * 11).toFixed(2)}deg)`;
      const alfa = Math.max(0, Math.min(1, (2.75 - a) / 0.5));
      el.style.opacity = alfa.toFixed(3);
      el.style.visibility = alfa ? 'visible' : 'hidden';
    });
    const c = mod(Math.round(e.p), n());
    if (c !== centro) {
      centro = c;
      itens.forEach((el, i) => el.classList.toggle('carrossel__item--centro', i === c));
      [...pontos.children].forEach((b, i) => b.setAttribute('aria-current', String(i === c)));
      aoCentro?.(itens[c].firstElementChild);
    }
  }

  function irPara(alvo, dur = 1.15) {
    tween?.kill();
    if (reduzido) { e.p = alvo; por(); return; }
    tween = gsap.to(e, { p: alvo, duration: dur, ease: 'power3.inOut', onUpdate: por, onComplete: agendar });
  }
  const mover = (dir, dur = 0.8) => { irPara(Math.round(tween?.isActive() ? tween.vars.p : e.p) + dir, dur); agendar(); };
  const irAte = (i) => { const d = distancia(i); irPara(Math.round(e.p + d), 0.8 + Math.abs(d) * 0.12); };

  function agendar(espera = ESPERA) {
    clearTimeout(relogio);
    if (pausado || sobre || foco || arrasto || !naTela || document.hidden) return;
    relogio = setTimeout(() => irPara(Math.round(e.p) + 1), typeof espera === 'number' ? espera : ESPERA);
  }

  const medir = () => {
    if (!itens[0]?.offsetWidth) return;
    passo = itens[0].offsetWidth + Math.min(34, innerWidth * 0.04);
    por();
  };

  /* Arrastar com o dedo ou com o mouse */
  grade.addEventListener('pointerdown', (ev) => {
    if (ev.button) return;
    arrastou = false;
    arrasto = { x: ev.clientX, p: e.p, ux: ev.clientX, ut: ev.timeStamp, v: 0, id: ev.pointerId, preso: false };
    clearTimeout(relogio);
  });
  addEventListener('pointermove', (ev) => {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const dx = ev.clientX - arrasto.x;
    if (!arrasto.preso) {
      if (Math.abs(dx) < 8) return;
      arrasto.preso = arrastou = true;
      tween?.kill();
      arrasto.p = e.p; arrasto.x += Math.sign(dx) * 8;
      raiz.classList.add('carrossel--arrasta');
    }
    const dt = Math.max(1, ev.timeStamp - arrasto.ut);
    arrasto.v = arrasto.v * 0.6 + ((ev.clientX - arrasto.ux) / dt) * 0.4;
    arrasto.ux = ev.clientX; arrasto.ut = ev.timeStamp;
    e.p = arrasto.p - (ev.clientX - arrasto.x) / passo;
    por();
  });
  const soltar = (ev) => {
    if (!arrasto || ev.pointerId !== arrasto.id) return;
    const a = arrasto;
    arrasto = null;
    raiz.classList.remove('carrossel--arrasta');
    if (a.preso) {
      setTimeout(() => { arrastou = false; }, 0); // só o clique deste arrasto é ignorado
      const impulso = Math.max(-0.6, Math.min(0.6, (-a.v * 180) / passo));
      tween = gsap.to(e, { p: Math.round(e.p + impulso), duration: 0.6, ease: 'power3.out', onUpdate: por });
    }
    agendar(ev.pointerType === 'mouse' ? ESPERA : ESPERA_TOQUE);
  };
  addEventListener('pointerup', soltar);
  addEventListener('pointercancel', soltar);
  grade.addEventListener('dragstart', (ev) => ev.preventDefault());
  // Depois de arrastar não abre o projeto; card da ponta vem primeiro para o centro
  grade.addEventListener('click', (ev) => {
    const el = ev.target.closest('.carrossel__item');
    if (!el) return;
    const i = itens.indexOf(el), longe = Math.abs(distancia(i)) > 1.5;
    if (!arrastou && !longe) return;
    ev.preventDefault(); ev.stopPropagation();
    if (!arrastou) irAte(i);
    arrastou = false;
  }, true);

  raiz.addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'mouse') { sobre = true; agendar(); } });
  raiz.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') { sobre = false; agendar(); } });
  raiz.addEventListener('focusin', (ev) => {
    if (!ev.target.matches(':focus-visible')) return;
    foco = true; agendar();
    const i = itens.findIndex((x) => x.contains(ev.target));
    if (i >= 0) irAte(i);
  });
  raiz.addEventListener('focusout', () => { foco = false; agendar(); });
  raiz.addEventListener('keydown', (ev) => {
    const dir = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
    if (dir) { ev.preventDefault(); mover(dir); }
  });
  document.addEventListener('visibilitychange', () => agendar());
  new IntersectionObserver(([x]) => { naTela = x.isIntersecting; agendar(); }, { threshold: 0.3 }).observe(grade);
  new ResizeObserver(medir).observe(grade);

  return {
    // Chamado sempre que os cards são refeitos (início e troca de idioma)
    ligar() {
      itens = [...grade.children];
      centro = -1;
      pontos.innerHTML = '';
      itens.forEach((el, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', el.querySelector('.pcard__nome').textContent);
        b.addEventListener('click', () => irAte(i));
        pontos.append(b);
      });
      rotular(); medir(); por(); agendar();
    },
    central: () => itens[centro]?.firstElementChild,
  };
}
