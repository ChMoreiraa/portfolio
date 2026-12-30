// Hangar dos Projetos: cada card é uma cápsula com uma armadura dentro.
// Um único WebGL desenha uma cápsula por vez e copia para o canvas do card; cápsula parada não gasta nada.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { gsap } from 'gsap';
import { cenaEstudio } from './teclado-stark.js';
import { carregar as carregarMark85 } from './oficina3d.js';

const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const suave = (t) => t * t * (3 - 2 * t);
const ENTRADA = 1.05; // segundos do clique até a tela coberta
const FRENTE = 1.32; // metade da abertura do vidro, em radianos

// Contorno de cada olho, medido de frente num quadro de 640 px que cobre 0,16 da altura do corpo (centro em cx, 0.925)
const QUADRO = 0.16, ALTO_ROSTO = 0.925;
const TRAJES = {
  ombuds: { url: '/hangar/hulkbuster.glb', alt: 1.13, giro: -0.22, metal: 0.55, rugoso: 0.42, cx: 0.042, olhos: [[145, 350, 170, 340, 240, 376, 290, 397, 288, 410, 245, 406], [372, 390, 405, 375, 465, 316, 470, 325, 410, 392, 378, 400]] },
  agentes: { url: '/oficina/mark85.bin', alt: 1.07, giro: 0.24, cx: 0, olhos: [[196, 266, 265, 278, 270, 292, 258, 298, 205, 290], [358, 278, 428, 265, 432, 276, 418, 290, 365, 296]] },
  libras: { url: '/hangar/mark1.glb', alt: 1.08, giro: -0.24, metal: 0.75, rugoso: 0.5, cx: 0, olhos: [[309, 288, 357, 298, 357, 308, 310, 300], [456, 298, 503, 288, 503, 299, 457, 309]] },
  verocar: { url: '/hangar/mark46.glb', alt: 1.07, giro: 0.26, metal: 0.4, rugoso: 0.34, cx: 0, olhos: [[210, 288, 290, 306, 288, 320, 240, 320], [384, 305, 465, 290, 442, 320, 384, 320]] },
  cepflow: { url: '/hangar/prata.glb', alt: 1.07, giro: -0.24, cx: 0, olhos: [[193, 278, 270, 290, 262, 298, 212, 295], [372, 290, 450, 278, 430, 295, 380, 298]] },
  barbu: { url: '/hangar/mark7.glb', alt: 1.07, giro: 0.24, cx: 0, olhos: [[208, 271, 278, 286, 276, 298, 240, 296], [363, 286, 433, 271, 402, 296, 363, 298]] },
};

function tela(w, h, pintar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  pintar(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const radial = (paradas) => tela(128, 128, (x) => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  paradas.forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`));
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
});

// Olhos: vermelho = formato exato, verde = luz que escorre em volta
function mapaOlhos(olhos) {
  const N = 1024, t = tela(N, N, (x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, N, N);
    x.globalCompositeOperation = 'lighter';
    const pintar = (cor, borrao) => {
      x.filter = borrao ? `blur(${borrao}px)` : 'none'; x.fillStyle = cor;
      olhos.forEach((o) => { x.beginPath(); for (let i = 0; i < o.length; i += 2) x.lineTo(o[i] * N / 640, o[i + 1] * N / 640); x.closePath(); x.fill(); });
    };
    pintar('#f00', 1.5); pintar('#0a0', 13); pintar('#0f0', 38);
  });
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

// Parede do fundo: painéis de metal, parafusos e frestas
const parede = () => tela(1024, 512, (x) => {
  x.fillStyle = '#4a505a'; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 8; i++) {
    const l = i * 128;
    [[0, 150], [156, 200], [362, 150]].forEach(([y, h], j) => {
      const g = x.createLinearGradient(l, y, l + 128, y + h);
      g.addColorStop(0, j === 1 ? '#6b727d' : '#5b626d'); g.addColorStop(1, '#3c424b');
      x.fillStyle = g; x.fillRect(l + 5, y + 3, 118, h - 4);
      x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = 1.5; x.strokeRect(l + 6, y + 4, 116, h - 6);
      x.fillStyle = '#23272d';
      [[14, 13], [114, 13], [14, h - 12], [114, h - 12]].forEach(([a, b]) => { x.beginPath(); x.arc(l + a, y + b, 3, 0, 7); x.fill(); });
    });
    x.fillStyle = '#1c2026';
    for (let k = 0; k < 6; k++) x.fillRect(l + 34, 216 + k * 14, 60, 6);
  }
});

function criarCapsula(brilho) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: '#8d949f', metalness: 1, roughness: 0.34 });
  const escuro = new THREE.MeshStandardMaterial({ color: '#2b3038', metalness: 0.9, roughness: 0.45 });
  const luz = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  const add = (geo, mat, y = 0, pai = g) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; pai.add(m); return m; };

  const fundo = new THREE.MeshStandardMaterial({ map: parede(), metalness: 0.55, roughness: 0.55, side: THREE.BackSide });
  add(new THREE.CylinderGeometry(0.64, 0.64, 1.2, 64, 1, true, FRENTE, Math.PI * 2 - FRENTE * 2), fundo, 0.6);
  // Colarinho de baixo e de cima
  add(new THREE.CylinderGeometry(0.68, 0.71, 0.09, 96), metal, -0.047);
  add(new THREE.CylinderGeometry(0.71, 0.68, 0.1, 96, 1), metal, 1.25);
  add(new THREE.CircleGeometry(0.6, 64).rotateX(-Math.PI / 2), escuro, 0.001);
  add(new THREE.CylinderGeometry(0.4, 0.42, 0.016, 80), metal, 0.008);
  const aneis = [
    add(new THREE.TorusGeometry(0.455, 0.0065, 8, 96).rotateX(Math.PI / 2), luz, 0.008),
    add(new THREE.TorusGeometry(0.695, 0.005, 8, 128).rotateX(Math.PI / 2), luz, -0.02),
    add(new THREE.TorusGeometry(0.44, 0.012, 8, 96).rotateX(Math.PI / 2), luz, 1.195),
  ];
  // Colunas de luz na parede
  [0.62, 0.86, 1.14, 1.38].forEach((k) => {
    const a = k * Math.PI, m = add(new THREE.BoxGeometry(0.009, 0.98, 0.006), luz, 0.6);
    m.position.x = Math.sin(a) * 0.63; m.position.z = Math.cos(a) * 0.63; m.rotation.y = a; aneis.push(m);
  });
  // Batentes
  [-1, 1].forEach((s) => {
    const m = add(new THREE.BoxGeometry(0.045, 1.2, 0.05), metal, 0.6), a = s * FRENTE;
    m.position.x = Math.sin(a) * 0.655; m.position.z = Math.cos(a) * 0.655; m.rotation.y = a;
  });
  // Vidro em duas folhas curvas, que correm para os lados
  const vidro = new THREE.MeshPhysicalMaterial({ color: '#a9d4ff', metalness: 0, roughness: 0.04, transparent: true, opacity: 0.1, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  const fio = new THREE.MeshBasicMaterial({ color: '#d8ecff', transparent: true, opacity: 0.32 });
  const folhas = [-1, 1].map((s) => {
    const f = new THREE.Group();
    const m = add(new THREE.CylinderGeometry(0.61, 0.61, 1.19, 40, 1, true, s > 0 ? 0 : -FRENTE, FRENTE), vidro, 0.6, f);
    m.renderOrder = 5;
    // Só um fio de luz na emenda: ela passa na frente do rosto
    const b = add(new THREE.BoxGeometry(0.0022, 1.19, 0.0022), fio, 0.6, f);
    b.position.x = s * 0.0016; b.position.z = 0.61;
    g.add(f);
    return f;
  });
  // Facho que desce do teto e sombra sob os pés
  const degrade = tela(4, 128, (x) => { const d = x.createLinearGradient(0, 0, 0, 128); d.addColorStop(0, 'rgba(255,255,255,.75)'); d.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = d; x.fillRect(0, 0, 4, 128); });
  const facho = add(new THREE.CylinderGeometry(0.36, 0.52, 1.18, 48, 1, true), new THREE.MeshBasicMaterial({ map: degrade, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide }), 0.6);
  const sombra = add(new THREE.PlaneGeometry(0.62, 0.46).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: brilho, color: '#000', transparent: true, opacity: 0.85, depthWrite: false }), 0.018);
  sombra.renderOrder = 1;
  // Vapor que escapa quando abre
  const nevoa = radial([[0, 0.5], [0.5, 0.18], [1, 0]]);
  const vapor = Array.from({ length: 12 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: nevoa, transparent: true, depthWrite: false, opacity: 0 }));
    s.renderOrder = 6; s.userData = { a: (i / 11 - 0.5) * 2.3, r: 0.6 + (i % 3) * 0.05, v: 0.6 + (i % 4) * 0.2 };
    g.add(s);
    return s;
  });
  return { g, fundo, luz, facho, folhas, vapor };
}

export async function criarHangar({ grade, reduzido, toque, aoAcordar }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  const escala = Math.min(devicePixelRatio, 1.75);
  renderer.setPixelRatio(1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 20);
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(cenaEstudio(), 0.03).texture;
  pmrem.dispose();

  const brilho = radial([[0, 1], [0.14, 0.7], [0.4, 0.18], [1, 0]]);
  const capsula = criarCapsula(brilho);
  cena.add(capsula.g);
  const chave = new THREE.DirectionalLight('#fff3e4', 1); chave.position.set(1.4, 2.2, 3);
  const topo = new THREE.SpotLight('#ffffff', 1, 0, 0.6, 0.7, 0); topo.position.set(0, 2.4, 0.5); topo.target.position.set(0, 0.4, 0);
  const lados = [-1, 1].map((s) => { const l = new THREE.PointLight('#fff', 1, 2.4, 1.2); l.position.set(s * 0.4, 0.8, -0.42); return l; });
  cena.add(chave, topo, topo.target, ...lados);

  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const raio = new THREE.Raycaster();
  const modelos = {};

  async function mark85(url) {
    const { cheia: malha, pecas } = await carregarMark85(url);
    const cheia = new THREE.BufferGeometry().setIndex(malha.index); // a malha é dividida com a oficina: a cor fica só aqui
    Object.entries(malha.attributes).forEach(([k, a]) => cheia.setAttribute(k, a));
    const I = cheia.attributes.peca, cor = new Float32Array(I.count * 3);
    const paleta = [[0.42, 0.45, 0.5], [0.36, 0.012, 0.016], [0.62, 0.34, 0.09], [0.16, 0.17, 0.19], [0.3, 0.55, 0.7]];
    for (let i = 0; i < I.count; i++) cor.set(paleta[pecas[Math.round(I.getX(i))][3]] ?? paleta[3], i * 3);
    cheia.setAttribute('color', new THREE.BufferAttribute(cor, 3));
    const m = new THREE.Mesh(cheia, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.3, side: THREE.DoubleSide }));
    m.scale.setScalar(0.5); m.position.y = 0.5;
    return m;
  }

  async function montar(id) {
    const d = TRAJES[id];
    const corpo = d.url.endsWith('.bin') ? await mark85(d.url) : (await loader.loadAsync(d.url)).scene;
    const grupo = new THREE.Group(), emissivos = [], feitos = new Set();
    const u = { uInv: { value: new THREE.Matrix4() }, uMapa: { value: mapaOlhos(d.olhos) }, uOlho: { value: 0 }, uCx: { value: d.cx } };
    // A luz é pintada na própria máscara: acompanha o rosto em qualquer giro
    const acender = (m) => {
      m.onBeforeCompile = (s) => {
        Object.assign(s.uniforms, u);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uInv; varying vec3 vCorpo;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvCorpo = (uInv * modelMatrix * vec4(transformed, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uMapa; uniform float uOlho, uCx; varying vec3 vCorpo;')
          .replace('#include <opaque_fragment>', `
            vec2 q = vec2(vCorpo.x - uCx, vCorpo.y - ${ALTO_ROSTO}) / ${QUADRO} + .5;
            if (vCorpo.z > 0. && all(greaterThan(q, vec2(0.))) && all(lessThan(q, vec2(1.)))) {
              vec2 olho = texture2D(uMapa, q).rg;
              outgoingLight = mix(outgoingLight, vec3(.02,.03,.04), olho.r * .85);
              outgoingLight += vec3(.72,.92,1.) * olho.r * uOlho * 3.2 + vec3(.12,.42,.75) * olho.g * uOlho * .55;
            }
            #include <opaque_fragment>`);
      };
    };
    grupo.add(corpo);
    corpo.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (!feitos.has(m)) { feitos.add(m); acender(m); }
      if (d.metal != null) { m.metalness = d.metal; m.roughness = d.rugoso; }
      if (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b > 0)) {
        if (!m.emissiveMap) m.emissive.set('#bfe6ff');
        if (!emissivos.includes(m)) emissivos.push(m);
      }
    });
    corpo.updateMatrixWorld(true);
    // Halo no ar, preso ao rosto
    raio.set(new THREE.Vector3(d.cx, ALTO_ROSTO, 2), new THREE.Vector3(0, 0, -1));
    const zRosto = raio.intersectObject(corpo, true)[0]?.point.z ?? 0.08;
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(QUADRO, QUADRO), new THREE.ShaderMaterial({
      uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform sampler2D uMapa; uniform float uOlho; varying vec2 vUv; void main(){ float g = texture2D(uMapa, vUv).g; gl_FragColor = vec4(vec3(.35,.72,1.) * g * g * uOlho * .5, 1.); }',
    }));
    halo.position.set(d.cx, ALTO_ROSTO, zRosto + 0.004);
    halo.renderOrder = 4;
    grupo.add(halo);
    grupo.scale.setScalar(d.alt);
    grupo.position.y = 0.017;
    grupo.visible = false;
    cena.add(grupo);
    modelos[id] = { grupo, emissivos, u, giro: d.giro, rosto: new THREE.Vector3(d.cx, ALTO_ROSTO - 0.004, zRosto).multiplyScalar(d.alt).add(new THREE.Vector3(0, 0.017, 0)) };
  }

  /* ---------------- cards ---------------- */
  let cards = [], quadroId = 0, antes = 0, claro = false;
  const novo = (el) => {
    const id = el.dataset.id, cv = document.createElement('canvas');
    cv.className = 'pcard__cena'; cv.setAttribute('aria-hidden', 'true');
    el.querySelector('.pcard__capa').prepend(cv);
    return { el, id, cv, ctx: cv.getContext('2d'), visto: reduzido, visivel: false, energia: reduzido ? 1 : 0, foco: 0, alvoFoco: 0, mouse: false, abre: 0, alvoAbre: 0, entra: 0, alvoEntra: 0, giro: 0, alvoGiro: 0, sujo: true, tempo: 0, hue: Number(el.style.getPropertyValue('--h')) || 210 };
  };

  const cor = new THREE.Color();
  function desenhar(c) {
    const m = modelos[c.id], cv = c.telao ?? c.cv, esc = c.telao ? Math.min(escala, 1.25) : escala;
    const w = Math.round((c.telao ? innerWidth : cv.clientWidth) * esc), h = Math.round((c.telao ? innerHeight : cv.clientHeight) * esc);
    if (!m || !w || !h) return;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const at = renderer.domElement;
    if (at.width !== w || at.height !== h) renderer.setSize(w, h, false);

    // Ao ligar, a luz falha duas vezes antes de firmar
    const e = c.energia, liga = e >= 1 ? 1 : e < 0.12 ? 0 : e < 0.2 ? 0.6 : e < 0.32 ? 0.08 : e < 0.4 ? 0.8 : e < 0.48 ? 0.25 : suave(lim((e - 0.48) / 0.52)) * 0.7 + 0.3;
    // Na entrada a cápsula escurece e sobram os olhos
    const k = c.entra, some = 1 - 0.93 * suave(lim((k - 0.12) / 0.6));
    const f = suave(c.foco), forte = liga * (0.62 + 0.38 * f) * some;
    Object.values(modelos).forEach((o) => { o.grupo.visible = o === m; });
    m.grupo.rotation.y = (m.giro * (1 - f) + c.giro + Math.sin(c.tempo * 0.7) * 0.2 * f * (1 - lim(Math.abs(c.giro) * 6))) * (1 - suave(lim(k * 1.8)));
    m.grupo.updateMatrixWorld(true);
    m.u.uInv.value.copy(m.grupo.matrixWorld).invert();

    cor.setHSL(c.hue / 360, 0.85, 0.62);
    capsula.luz.color.copy(cor).lerp(new THREE.Color('#ffffff'), 0.35).multiplyScalar(0.06 + forte * 1.25);
    capsula.facho.material.color.copy(cor).lerp(new THREE.Color('#ffffff'), 0.5);
    capsula.facho.material.opacity = forte * (0.1 + 0.16 * f);
    lados.forEach((l) => { l.color.copy(cor); l.intensity = forte * (0.7 + 0.9 * f); });
    chave.intensity = 0.15 * some + forte * 1.7;
    topo.intensity = forte * 2.6;
    cena.environmentIntensity = 0.1 * some + forte * 0.75;
    cena.background = new THREE.Color(claro ? '#c9ced8' : '#0b0d12').multiplyScalar(some);
    capsula.fundo.color.set(claro ? '#ffffff' : '#9aa2b0');

    // Só os olhos acendem. No clique eles apagam, piscam e firmam
    const pisca = k <= 0 ? 1 : k < 0.07 ? 0.05 : k < 0.12 ? 0.9 : k < 0.17 ? 0.15 : 1;
    m.u.uOlho.value = liga * (0.1 + 0.8 * f) * pisca * (1 + Math.sin(c.tempo * 2.4) * 0.05) + suave(lim((k - 0.17) / 0.5)) * 0.5;
    m.emissivos.forEach((x) => { x.emissiveIntensity = 0.06 * liga * some; });

    const abre = suave(c.abre);
    capsula.folhas[0].rotation.y = -abre * 1.28;
    capsula.folhas[1].rotation.y = abre * 1.28;
    capsula.vapor.forEach((s) => {
      const { a, r, v } = s.userData, k = Math.sin(Math.PI * lim(c.abre * 1.05));
      s.position.set(Math.sin(a) * (r + abre * 0.12), 0.03 + abre * 0.2 * v, Math.cos(a) * (r + abre * 0.12));
      s.scale.setScalar(0.16 + abre * 0.3); s.material.opacity = k * 0.4;
    });

    const prop = w / h, zoom = lim((k - 0.1) / 0.9) ** 2.4; // devagar no começo, mergulha no fim
    camera.aspect = prop;
    const dist = Math.max(3.75, 3.47 / Math.min(1, prop)) - f * 0.16;
    const perto = m.rosto.z + 0.46 / Math.min(1, prop * 0.75), r = m.rosto, mix = THREE.MathUtils.lerp;
    // A mira chega ao rosto antes da câmera, para os olhos ficarem no centro da tela
    const mira = suave(lim(k * 1.5));
    camera.near = 0.02;
    camera.position.set(mix(0, r.x, mira), mix(0.68, r.y, mira), mix(dist, perto, zoom));
    camera.lookAt(mix(0, r.x, mira), mix(0.575, r.y, mira), 0);
    camera.updateProjectionMatrix();
    renderer.toneMappingExposure = 1.08;
    renderer.render(cena, camera);
    (c.telao ? c.telao.getContext('2d') : c.ctx).drawImage(at, 0, 0);
  }

  // A moldura cresce no mesmo relógio da câmera; um engasgo atrasa as duas juntas
  function crescer(c) {
    const p = lim(c.entra / 0.72), k = p < 0.5 ? 8 * p ** 4 : 1 - 8 * (1 - p) ** 4, r = c.de, s = c.caixa.style;
    s.left = `${r.left * (1 - k)}px`; s.top = `${r.top * (1 - k)}px`;
    s.width = `${r.width + (innerWidth - r.width) * k}px`; s.height = `${r.height + (innerHeight - r.height) * k}px`;
    s.borderRadius = `${22 * (1 - k)}px`;
    if (c.entra >= 1) c.chegou();
  }

  function quadro(agora) {
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0.016);
    antes = agora;
    let vivo = false;
    const ir = (c, k, alvo, vel) => {
      const d = alvo - c[k];
      if (Math.abs(d) < 0.002) { if (d) { c[k] = alvo; c.sujo = true; } return; }
      c[k] += d * (1 - Math.exp(-vel * dt)); c.sujo = true;
    };
    cards.forEach((c) => {
      if (!modelos[c.id]) return;
      if (c.visto && c.energia < 1) { c.energia = Math.min(1, c.energia + dt / 1.1); c.sujo = true; }
      ir(c, 'foco', c.alvoFoco, 7);
      ir(c, 'giro', c.alvoGiro, 6);
      ir(c, 'abre', c.alvoAbre, c.telao ? 9 : 5);
      if (c.telao && c.entra < 1) { c.entra = Math.min(1, c.entra + dt / ENTRADA); c.sujo = true; crescer(c); }
      if (c.alvoFoco && !reduzido) { c.tempo += dt; c.sujo = true; }
      if (c.telao ? !c.sujo : cards.some((x) => x.telao)) return; // na entrada só ela desenha
      if (c.sujo && (c.visivel || c.telao)) { c.sujo = false; desenhar(c); vivo = true; }
    });
    quadroId = vivo ? requestAnimationFrame(quadro) : 0;
  }
  const acordar = () => { if (!quadroId) { antes = performance.now(); quadroId = requestAnimationFrame(quadro); } };

  let central = null;
  function focar(c, mouse) {
    c.mouse = mouse;
    const sim = mouse || c.id === central;
    if (!mouse) c.alvoGiro = 0;
    if (c.telao || !!c.alvoFoco === sim) return acordar();
    c.alvoFoco = sim ? 1 : 0;
    c.alvoAbre = sim && !reduzido ? 0.42 : 0;
    if (mouse) aoAcordar?.();
    acordar();
  }

  const olheiro = new IntersectionObserver((es) => {
    es.forEach((e) => {
      const c = cards.find((x) => x.el === e.target);
      if (!c) return;
      c.visivel = e.isIntersecting;
      if (e.intersectionRatio > 0.2 && !c.visto) setTimeout(() => { c.visto = true; acordar(); }, (cards.indexOf(c) % 3) * 160);
    });
    acordar();
  }, { threshold: [0, 0.25] });
  const medida = new ResizeObserver(() => { cards.forEach((c) => { c.sujo = true; }); acordar(); });

  function ligar() {
    olheiro.disconnect(); medida.disconnect();
    const velhos = cards;
    cards = [...grade.querySelectorAll('.pcard')].map((el) => {
      const c = novo(el), v = velhos.find((x) => x.id === c.id);
      if (v) { c.visto = v.visto; c.energia = v.energia; }
      if (c.id === central) c.alvoFoco = 1;
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) focar(c, true); });
      el.addEventListener('blur', () => focar(c, false));
      if (!toque) {
        el.addEventListener('pointerenter', () => focar(c, true));
        el.addEventListener('pointerleave', () => focar(c, false));
        el.addEventListener('pointermove', (e) => {
          if (reduzido) return;
          const r = el.getBoundingClientRect();
          c.alvoGiro = ((e.clientX - r.left) / r.width - 0.5) * 1.5;
          acordar();
        });
      }
      olheiro.observe(el);
      return c;
    });
    medida.observe(grade);
    acordar();
  }

  // Todas chegam juntas; se uma falhar, só aquele card fica com a capa antiga
  await Promise.all(Object.keys(TRAJES).map((id) => montar(id).catch((e) => console.warn('hangar', id, e))));
  Object.values(modelos).forEach((o) => { o.grupo.visible = true; });
  await renderer.compileAsync(cena, camera).catch(() => {});
  const marcar = () => cards.forEach((c) => c.el.classList.toggle('pcard--hangar', !!modelos[c.id]));
  ligar(); marcar();

  return {
    religar() { ligar(); marcar(); },
    setTema(nome) { claro = nome === 'light'; cards.forEach((c) => { c.sujo = true; }); acordar(); },
    // A cápsula do centro do carrossel fica acordada
    centro(el) { central = el?.dataset.id ?? null; cards.forEach((c) => focar(c, c.mouse)); },
    // Clique: os olhos acendem, a cápsula cresce até a tela inteira e a câmera vai até eles. Resolve com a tela coberta.
    entrar(el) {
      const c = cards.find((x) => x.el === el);
      if (!c || !modelos[c.id] || reduzido) return Promise.resolve(false);
      const r = c.cv.getBoundingClientRect(), caixa = document.createElement('div'), telao = document.createElement('canvas');
      caixa.className = 'mergulho';
      caixa.append(telao);
      Object.assign(c, { visto: true, energia: 1, alvoFoco: 1, alvoAbre: 1, alvoGiro: 0, entra: 0, telao, caixa, de: r });
      desenhar(c);
      crescer(c);
      document.body.append(caixa);
      acordar();
      return new Promise((ok) => { c.chegou = () => ok(true); });
    },
    // A página já trocou por baixo: os olhos se desfazem e ela aparece
    async sair() {
      const c = cards.find((x) => x.telao);
      if (!c) return;
      for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); // a página nova termina de montar atrás dos olhos
      return new Promise((ok) => {
        gsap.to(c.caixa, { opacity: 0, duration: 0.5, ease: 'power2.inOut', onComplete: () => {
          c.caixa.remove();
          Object.assign(c, { telao: null, caixa: null, entra: 0, abre: 0, giro: 0, foco: 0, mouse: false, alvoAbre: 0, alvoFoco: 0, sujo: true });
          focar(c, false); ok();
        } });
      });
    },
  };
}
