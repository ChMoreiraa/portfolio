// Contato como uma chamada: o J.A.R.V.I.S. comenta o que a pessoa preenche.
// É só a camada visual; validar e enviar continuam em ligarForm (main.js), que nunca espera a animação.
import { gsap } from 'gsap';

const BARRAS = 26;
const reEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function criarChamada({ form, reduzido, t, aoTrocarIdioma, som, email, getGlobo }) {
  const $ = (s) => form.querySelector(s);
  const fala = $('.chamada__fala span'), estado = $('.chamada__estado'), relogio = $('.chamada__tempo');
  const cv = $('.chamada__onda'), ctx = cv.getContext('2d'), botao = $('.form__enviar');
  const valor = (n) => form.elements[n].value.trim();
  const nome = () => valor('nome').split(/\s+/)[0].slice(0, 18);

  /* ---------------- fala ---------------- */
  let ultima = null, letra = 0, falando = false, pronto = false;
  function montar(chave) {
    // Sem nome ainda, usa a versão da frase que não o cita
    const n = nome(), k = !n && t(`${chave}.sem`) !== `${chave}.sem` ? `${chave}.sem` : chave;
    return t(k).replace('{nome}', n).replace('{email}', email);
  }
  function dizer(chave, tom = '') {
    ultima = chave;
    form.dataset.tom = tom;
    const texto = montar(chave);
    clearTimeout(letra);
    if (reduzido) { fala.textContent = texto; return; }
    falando = true;
    situar('falando');
    let i = 0;
    const passo = () => {
      i += 1;
      fala.textContent = texto.slice(0, i);
      if (i % 4 === 1) som.clique(tom === 'erro' ? 300 : 1150 + (i % 3) * 90, 0.03, 0.008);
      if (i < texto.length) letra = setTimeout(passo, 20);
      else { falando = false; situar('ouvindo'); }
    };
    passo();
  }
  let situacao = 'ouvindo';
  function situar(s) { situacao = s; estado.textContent = t(`cham.${s}`); }

  /* ---------------- onda de voz e relógio ---------------- */
  let quadroId = 0, visivel = false, inicio = 0, forca = 0, digitou = 0;
  function desenhar(agora) {
    const px = Math.min(devicePixelRatio, 2), w = Math.round(cv.clientWidth * px), h = Math.round(cv.clientHeight * px);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = getComputedStyle(cv).color;
    const l = w / BARRAS, s = agora / 1000;
    for (let i = 0; i < BARRAS; i++) {
      const meio = 1 - Math.abs(i / (BARRAS - 1) - 0.5) * 1.5;
      const v = Math.abs(Math.sin(s * 7.3 + i * 0.9) * 0.6 + Math.sin(s * 11.7 + i * 1.7) * 0.4);
      const a = Math.max(0.07, v * meio * forca);
      ctx.globalAlpha = 0.35 + 0.65 * Math.min(1, a * 1.6);
      ctx.fillRect(i * l + l * 0.28, h / 2 - (a * h) / 2, l * 0.44, a * h);
    }
  }
  function quadro(agora) {
    const alvo = falando ? 1 : agora - digitou < 350 ? 0.5 : 0.14;
    forca += (alvo - forca) * 0.12;
    desenhar(agora);
    const s = Math.floor((agora - inicio) / 1000), txt = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    if (relogio.textContent !== txt) relogio.textContent = txt;
    quadroId = visivel ? requestAnimationFrame(quadro) : 0;
  }
  new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (!visivel) return;
    if (!inicio) {
      inicio = performance.now();
      form.classList.add('chamada--aberta');
      setTimeout(() => { if (!ultima) dizer('cham.ola'); }, reduzido ? 0 : 500);
    }
    if (reduzido) { forca = 0.6; desenhar(1000); relogio.hidden = true; } else if (!quadroId) quadroId = requestAnimationFrame(quadro);
  }, { threshold: 0.15 }).observe(form);

  /* ---------------- reações aos campos ---------------- */
  const completo = () => nome() && reEmail.test(valor('email')) && valor('mensagem').length > 11;
  form.addEventListener('input', () => {
    digitou = performance.now();
    if (completo() && !pronto) { pronto = true; dizer('cham.pronto'); } else if (!completo()) pronto = false;
    form.classList.toggle('chamada--pronta', pronto);
  });
  form.addEventListener('change', (e) => {
    const c = e.target, v = c.value.trim();
    if (c.name === 'assunto') return dizer(`cham.a.${v}`);
    if (!v || pronto) return;
    if (c.name === 'nome') dizer('cham.nome');
    if (c.name === 'email') dizer(reEmail.test(v) ? 'cham.email' : 'cham.emailRuim', reEmail.test(v) ? '' : 'erro');
    if (c.name === 'telefone') dizer('cham.tel');
  });

  /* ---------------- envio ---------------- */
  // Um ponto de luz sai do botão e entra no holograma, que leva o sinal até São José dos Campos
  function sinal() {
    const alvo = document.querySelector('#globo');
    if (reduzido || !alvo) return;
    const a = botao.getBoundingClientRect(), b = alvo.getBoundingClientRect(), lado = b.left > a.right;
    const luz = document.createElement('i');
    luz.className = 'chamada__sinal';
    document.body.append(luz);
    const x0 = a.left + 30, y0 = a.top + a.height / 2;
    const x1 = lado ? b.left + b.width * 0.03 : b.left + b.width * 0.5, y1 = Math.min(innerHeight + 40, lado ? b.top + b.height * 0.52 : b.top + 20);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    som.tiro();
    gsap.timeline({ onComplete: () => luz.remove() })
      .set(luz, { x: x0, y: y0, rotation: (ang * 180) / Math.PI, scaleX: 0.2, opacity: 0 })
      .to(luz, { opacity: 1, scaleX: 1, duration: 0.12 })
      .to(luz, { x: x1, y: y1, duration: 0.42, ease: 'power2.in' }, 0.04)
      .add(() => getGlobo()?.enviarSinal?.(() => som.chegou()))
      .to(luz, { opacity: 0, duration: 0.12 });
  }

  aoTrocarIdioma(() => {
    situar(situacao);
    if (!ultima) return;
    clearTimeout(letra); falando = false; situar('ouvindo');
    fala.textContent = montar(ultima);
  });
  situar('ouvindo');

  return {
    faltou: () => dizer('cham.faltou', 'erro'),
    enviando() { form.classList.add('chamada--envia'); som.carga(0.5); dizer('cham.enviando'); },
    // tipo: 'ok' (chegou de verdade), 'okMail' (só abriu o e-mail da pessoa) ou 'erro'
    fim(tipo) {
      const falha = tipo === 'erro';
      if (!falha) sinal();
      dizer(`cham.${tipo}`, falha ? 'erro' : 'ok');
      setTimeout(() => form.classList.remove('chamada--envia'), falha ? 0 : 900);
      if (tipo === 'ok') { pronto = false; form.classList.remove('chamada--pronta'); }
    },
  };
}
