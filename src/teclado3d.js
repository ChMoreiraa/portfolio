// Teclado 3D da seção Stacks, com cara de oficina do Tony Stark: teclas de metal com o logo aceso e um reator na base.
// Clicar no reator faz ele girar, carregar e soltar uma descarga que passa pelas teclas.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { gsap } from 'gsap';
import { cenaEstudio, corAcesa, criarHolograma, geometriaTecla, texturaBrilho, texturaEscovada, texturaTecla } from './teclado-stark.js';
import { criarReator } from './reator3d.js';
import {
  siOpenjdk, siSpring, siPostgresql, siPython, siFastapi, siFlyway, siHibernate, siPytest, siClaude, siModelcontextprotocol, siOpencv, siMediapipe, siScikitlearn, siJupyter, siReact, siTypescript, siJavascript, siVite, siThreedotjs, siGsap, siTailwindcss, siFlutter, siDocker, siGithubactions, siGit, siNodedotjs, siN8n, siSupabase, siFirebase,
} from 'simple-icons';

// Logo monocromático (simple-icons) de cada tecla. Sem logo, usa o texto.
const LOGO = {
  Java: siOpenjdk, Spring: siSpring, PostgreSQL: siPostgresql, Python: siPython, FastAPI: siFastapi,
  Flyway: siFlyway, Hibernate: siHibernate, Pytest: siPytest, Claude: siClaude, MCP: siModelcontextprotocol,
  OpenCV: siOpencv, MediaPipe: siMediapipe, 'scikit-learn': siScikitlearn, Jupyter: siJupyter, React: siReact,
  TypeScript: siTypescript, JavaScript: siJavascript, Vite: siVite, 'Three.js': siThreedotjs, GSAP: siGsap,
  Tailwind: siTailwindcss, Flutter: siFlutter, Docker: siDocker, Actions: siGithubactions, Git: siGit,
  'Node.js': siNodedotjs, n8n: siN8n, Supabase: siSupabase, Firebase: siFirebase,
};
const TEXTO = { PowerShell: '>_' };

// Cor da tecla (escolhida para ficar bonita, não só a cor oficial)
const COR = {
  Java: '#E76F00', Spring: '#5FA04E', PostgreSQL: '#336791', Python: '#3776AB', FastAPI: '#05998B', Flyway: '#CC0200',
  Hibernate: '#59666C', Pytest: '#0A9EDC', Claude: '#D97757', MCP: '#A78BFA', OpenCV: '#5C3EE8', MediaPipe: '#0097A7',
  'scikit-learn': '#F7931E', Jupyter: '#F37626', React: '#149ECA', TypeScript: '#3178C6', JavaScript: '#F0C419',
  Vite: '#8B5CF6', 'Three.js': '#E8E6EF', GSAP: '#0AE448', Tailwind: '#06B6D4', Flutter: '#02569B', Docker: '#2496ED',
  Actions: '#2088FF', Git: '#F05032', 'Node.js': '#5FA04E', n8n: '#EA4B71', PowerShell: '#2671BE', Supabase: '#3ECF8E', Firebase: '#FFA000',
};

export function criarTeclado3d({ canvas, teclas, reduzido, aoFocar, aoReator }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  // Celular e tablet: menos pixels e sombra mais simples (o teclado continua 3D, só pesa menos)
  const leve = matchMedia('(max-width: 860px), (pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(devicePixelRatio, leve ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = leve ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(cenaEstudio(), 0.015).texture;
  pmrem.dispose();
  cena.environmentIntensity = 0.9;

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 11, 10);
  camera.lookAt(0, -0.3, 0);

  const sol = new THREE.DirectionalLight('#fff4e6', 2.2);
  sol.position.set(-4, 10, 5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(leve ? 512 : 1024, leve ? 512 : 1024);
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
  sol.shadow.radius = 4;
  sol.shadow.bias = -0.0005;
  const recorte = new THREE.DirectionalLight('#7CC4FF', 1.4);
  recorte.position.set(6, 3, -6);
  cena.add(sol, recorte, new THREE.HemisphereLight('#ffffff', '#2a2340', 0.25));

  const mundo = new THREE.Group();
  cena.add(mundo);
  const placa = new THREE.Group();
  placa.rotation.y = -0.62;
  mundo.add(placa);

  // Disposição: 5 fileiras de 6, com deslocamento como num teclado de verdade
  const COLS = 6, PASSO = 1.12;
  const linhas = Math.ceil(teclas.length / COLS);
  const largura = COLS * PASSO + 0.7, profundidade = linhas * PASSO + 0.5;

  const uTempo = { value: 0 }, uClaro = { value: 0 };
  const FAIXA = 1.85; // espaço na frente das teclas para o reator
  const baseL = largura + 0.5, baseP = profundidade + FAIXA, fimTeclas = (linhas * PASSO) / 2 + 0.12;
  const brilhoTex = texturaBrilho(), escovado = texturaEscovada();
  const metal = (color, roughness, riscos = 0.5) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, roughnessMap: escovado, bumpMap: escovado, bumpScale: riscos });
  const chapa = (l, a, p, raio, mat, x, y, z) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(l, a, p, 5, raio), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    placa.add(m);
    return m;
  };
  // Corpo, friso dourado e duas chapas separadas por uma fresta: a das teclas e a do reator
  const traseira = -profundidade / 2, frente = traseira + baseP;
  chapa(baseL, 0.4, baseP, 0.12, metal('#1b1e25', 0.55), 0.25, -0.4, FAIXA / 2);
  chapa(baseL + 0.1, 0.09, baseP + 0.1, 0.04, metal('#b88a45', 0.42), 0.25, -0.42, FAIXA / 2);
  chapa(baseL - 0.22, 0.06, fimTeclas - traseira - 0.14, 0.025, metal('#14161b', 0.7), 0.25, -0.19, (fimTeclas + traseira + 0.08) / 2);
  chapa(baseL - 0.22, 0.06, frente - fimTeclas - 0.14, 0.025, metal('#565d69', 0.5, 0.8), 0.25, -0.19, (frente + fimTeclas - 0.08) / 2);
  const parafusos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.03, 24), metal('#9aa1ab', 0.35), 4);
  const fendas = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.038, 0.038, 0.004, 6), new THREE.MeshStandardMaterial({ color: '#07080a', roughness: 0.9 }), 4);
  [[-1, fimTeclas + 0.2], [1, fimTeclas + 0.2], [-1, frente - 0.3], [1, frente - 0.3]].forEach(([lado, z], i) => {
    const m = new THREE.Matrix4(), x = 0.25 + lado * (baseL / 2 - 0.32);
    parafusos.setMatrixAt(i, m.makeTranslation(x, -0.15, z));
    fendas.setMatrixAt(i, m.makeTranslation(x, -0.134, z));
  });
  placa.add(parafusos, fendas);
  const reator = criarReator({ brilhoTex, escovado });
  reator.grupo.position.set(0.25, -0.16, (frente + fimTeclas - 0.08) / 2);
  placa.add(reator.grupo);
  const holograma = criarHolograma(uTempo, uClaro);
  placa.add(holograma.grupo);
  placa.position.z = -FAIXA / 2;
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.35 }));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.6;
  chao.receiveShadow = true;
  cena.add(chao);

  const corpoGeo = geometriaTecla();
  const topoGeo = new THREE.PlaneGeometry(0.76, 0.76);
  const vazaoGeo = new THREE.PlaneGeometry(1.75, 1.75);
  const REATOR = -2; // índice do reator na busca do mouse
  const corpos = []; // caixas invisíveis e paradas, só para o mouse (a tecla que afunda não foge do cursor)
  const alvoGeo = new THREE.BoxGeometry(1.0, 0.7, 1.0);
  const alvoMat = new THREE.MeshBasicMaterial({ visible: false });
  const alvoReator = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.3, 20), alvoMat);
  alvoReator.position.copy(reator.grupo.position);
  alvoReator.userData.indice = REATOR;
  placa.add(alvoReator);
  corpos.push(alvoReator);
  const corpoMat = { color: '#6a717e', roughness: 0.5, metalness: 1, roughnessMap: escovado, bumpMap: escovado, bumpScale: 0.5 };
  const lista = teclas.map((k, i) => {
    const r = Math.floor(i / COLS), c = i % COLS;
    const cor = corAcesa(COR[k.nome] ?? k.cor ?? '#6fd0ff');
    const caminho = LOGO[k.nome]?.path;
    const g = new THREE.Group();
    g.position.set((c - (COLS - 1) / 2) * PASSO + r * 0.18, 0, (r - (linhas - 1) / 2) * PASSO);
    const mat = new THREE.MeshStandardMaterial({ ...corpoMat, emissive: new THREE.Color(cor), emissiveIntensity: 0 });
    const corpo = new THREE.Mesh(corpoGeo, mat);
    corpo.position.y = 0.26;
    corpo.castShadow = true;
    corpo.receiveShadow = true;
    const topo = new THREE.Mesh(topoGeo, new THREE.MeshBasicMaterial({ map: texturaTecla(caminho, TEXTO[k.nome] ?? k.nome.slice(0, 2), cor), transparent: true, depthWrite: false, toneMapped: false }));
    topo.rotation.x = -Math.PI / 2;
    topo.position.y = 0.525;
    topo.renderOrder = 3;
    // Luz que vaza por baixo da tecla
    const vazao = new THREE.Mesh(vazaoGeo, new THREE.MeshBasicMaterial({ map: brilhoTex, color: cor, transparent: true, depthWrite: false, toneMapped: false }));
    vazao.rotation.x = -Math.PI / 2;
    vazao.position.set(g.position.x, -0.155, g.position.z);
    placa.add(vazao);
    g.add(corpo, topo);
    placa.add(g);
    const alvo = new THREE.Mesh(alvoGeo, alvoMat);
    alvo.position.set(g.position.x, 0.3, g.position.z);
    alvo.userData.indice = i;
    placa.add(alvo);
    corpos.push(alvo);
    return { k, g, mat, topo, vazao, caminho, x: g.position.x, z: g.position.z, y: 0, v: 0, alvo: 0, queda: 0, ate: 0, brilho: 0 };
  });

  // Tamanho: cabe o teclado inteiro
  function redimensionar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    // O quadro desce `--folga` abaixo da seção: o enquadramento é o da altura base e a sobra embaixo
    // só dá espaço para o canto do teclado quando ele inclina (antes cortava reto na borda)
    const folga = parseFloat(getComputedStyle(canvas).getPropertyValue('--folga')) || 0;
    // O mesmo em cima (--topo, em px ou % da altura), para o holograma das teclas do fundo não ser cortado
    const valorTopo = getComputedStyle(canvas).getPropertyValue('--topo').trim();
    const topo = (parseFloat(valorTopo) || 0) * (valorTopo.endsWith('%') ? h / 100 : 1);
    const base = Math.max(1, h - folga - topo);
    camera.aspect = w / base;
    // Só desloca para a direita quando o texto fica ao lado (computador); no celular e tablet ele fica em cima
    const larga = folga > 0 && w / base >= 1.3;
    // Quadro quase quadrado (celular e tablet em pé): câmera mais perto para o teclado encher a largura
    const z = w / base < 0.9 ? 19.6 : larga ? 13 : 13.9;
    camera.position.set(0, z * 1.05, z);
    camera.lookAt(0, larga ? -0.6 : -1, 0);
    mundo.position.x = larga ? 1.9 : 0.3;
    if (folga || topo) camera.setViewOffset(w, base, 0, -topo, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(redimensionar);
  ro.observe(canvas);
  redimensionar();

  // Interação
  const ray = new THREE.Raycaster();
  const ponteiro = new THREE.Vector2(9, 9);
  let dentro = false, foco = -1;
  let arrastando = false, moveu = 0, ultX = 0, velRot = 0;
  const mouse = { x: 0, y: 0 }, mouseAlvo = { x: 0, y: 0 };
  canvas.style.touchAction = 'pan-y';

  function pos(e) {
    const r = canvas.getBoundingClientRect();
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    mouseAlvo.x = ponteiro.x;
    mouseAlvo.y = ponteiro.y;
  }
  canvas.addEventListener('pointerenter', () => (dentro = true));
  canvas.addEventListener('pointerleave', (e) => {
    dentro = false; mouseAlvo.x = mouseAlvo.y = 0;
    // No toque o "sair" vem logo depois de soltar o dedo: apagar o foco aí desfazia a tecla escolhida
    if (e.pointerType === 'mouse') focar(-1);
  });
  canvas.addEventListener('pointermove', (e) => {
    dentro = true;
    pos(e);
    if (arrastando) {
      const dx = e.clientX - ultX;
      moveu += Math.abs(dx);
      velRot = dx * 0.006;
      placa.rotation.y += velRot;
      ultX = e.clientX;
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    pos(e);
    arrastando = true; moveu = 0; ultX = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  });
  // Qual tecla está no ponto do ponteiro, na hora. No toque não existe "passar por cima": o dedo encosta e solta
  // antes de o quadro seguinte procurar a tecla, então o foco ainda estava vazio e o toque não fazia nada.
  function teclaNoPonteiro() {
    ray.setFromCamera(ponteiro, camera);
    const hit = ray.intersectObjects(corpos)[0];
    return hit ? hit.object.userData.indice : -1;
  }
  const soltar = (e) => {
    if (arrastando && moveu < 6) {
      // Procura na hora: o clique pode chegar antes de o quadro seguinte notar o ponteiro
      pos(e);
      const i = teclaNoPonteiro();
      focar(i);
      if (i >= 0) apertar(i, 260, true);
      else if (i === REATOR) ligarReator();
    }
    arrastando = false;
  };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', () => (arrastando = false));

  // Tecla (0 em diante), reator ou nada (-1)
  let sobreReator = false;
  function focar(i) {
    if (sobreReator && i !== REATOR) { sobreReator = false; aoReator?.('saiu'); canvas.style.cursor = 'grab'; }
    setFoco(Math.max(i, -1));
    if (i === REATOR && !sobreReator) { sobreReator = true; aoReator?.('sobre'); canvas.style.cursor = 'pointer'; }
  }
  function ligarReator() {
    if (reator.disparar()) aoReator?.('carga');
  }

  function setFoco(i) {
    if (i === foco) return;
    foco = i;
    if (i >= 0) soltarOnda(i, 1);
    canvas.style.cursor = i >= 0 ? 'pointer' : 'grab';
    aoFocar?.(i >= 0 ? lista[i].k : null, false);
  }

  // Onda de energia: sai da tecla, acende as vizinhas e termina no reator
  const ondas = [];
  let letra = -1, letraAte = 0; // tecla escolhida pelo teclado físico, para o holograma
  function soltarOnda(i, forca) {
    if (reduzido) return;
    const { x, z } = lista[i];
    ondas.push({ x, z, forca, t: 0, ate: Math.hypot(reator.grupo.position.x - x, reator.grupo.position.z - z) });
    if (ondas.length > 5) ondas.shift();
  }
  let recuo = 0; // o teclado afunda um pouco com a descarga
  const VEL_ONDA = 7.5;
  const naOnda = (o, dist) => o.forca * Math.exp(-(((dist - o.t * VEL_ONDA) / 0.55) ** 2)) * Math.max(0, 1 - o.t / 1.3);

  function apertar(i, ms = 200, clicado = false) {
    const t = lista[i];
    if (!t) return;
    t.ate = performance.now() + ms;
    soltarOnda(i, clicado ? 1 : 0.45);
    if (clicado) aoFocar?.(t.k, true);
  }

  // Entrada: as teclas caem uma a uma
  let entrou = false;
  function entrar() {
    if (entrou) return;
    entrou = true;
    if (reduzido) return;
    lista.forEach((t, i) => {
      const r = Math.floor(i / COLS), c = i % COLS;
      t.queda = 7;
      gsap.to(t, { queda: 0, duration: 0.9, ease: 'bounce.out', delay: 0.15 + (r + c) * 0.07 });
    });
    gsap.from(placa.rotation, { y: -1.6, duration: 1.8, ease: 'expo.out' });
  }

  const relogio = new THREE.Clock();
  let visivel = false, rodando = true, proximoToque = 2;

  function quadro() {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    if (!visivel) return;
    const dt = Math.min(relogio.getDelta(), 0.05);
    const t = relogio.elapsedTime;
    const agora = performance.now();

    mouse.x += (mouseAlvo.x - mouse.x) * Math.min(1, dt * 3);
    mouse.y += (mouseAlvo.y - mouse.y) * Math.min(1, dt * 3);
    mundo.rotation.x = -mouse.y * 0.08;
    mundo.rotation.z = mouse.x * 0.04;
    mundo.position.y = reduzido ? 0 : Math.sin(t * 1.1) * 0.08;
    if (!arrastando) {
      placa.rotation.y += velRot;
      velRot *= 0.93;
      // volta devagar para o ângulo bonito
      placa.rotation.y += (-0.62 - placa.rotation.y) * Math.min(1, dt * 0.6) * (Math.abs(velRot) < 0.002 ? 1 : 0);
    }

    if (dentro && !arrastando) {
      ray.setFromCamera(ponteiro, camera);
      const hit = ray.intersectObjects(corpos)[0];
      focar(hit ? hit.object.userData.indice : -1);
    }

    // De vez em quando "alguém digita"
    if (!reduzido && t > proximoToque && foco < 0) {
      apertar(Math.floor(Math.random() * lista.length), 170);
      proximoToque = t + 0.9 + Math.random() * 1.4;
    }

    uTempo.value = reduzido ? 0 : t;
    for (const o of ondas) o.t += dt;
    while (ondas.length && ondas[0].t > 1.3) ondas.shift();
    let chegando = 0;
    for (const o of ondas) if (!o.salto) chegando += naOnda(o, o.ate);
    if (reator.quadro(dt, t, chegando, sobreReator, reduzido)) {
      aoReator?.('descarga');
      if (!reduzido) ondas.push({ x: reator.grupo.position.x, z: reator.grupo.position.z, forca: 1.7, t: 0, ate: 0, salto: new Set() });
      recuo = 1;
    }
    recuo *= Math.exp(-dt * 5);
    if (!reduzido) mundo.position.y -= recuo * 0.16;
    lista.forEach((k, i) => {
      const apertada = i === foco || agora < k.ate;
      k.alvo = apertada ? -0.17 : 0;
      // mola
      const a = (k.alvo - k.y) * 320 - k.v * 22;
      k.v += a * dt;
      k.y += k.v * dt;
      k.brilho += ((apertada ? 1 : 0) - k.brilho) * Math.min(1, dt * 10);
      let onda = 0;
      for (const o of ondas) {
        const dist = Math.hypot(k.x - o.x, k.z - o.z);
        onda += naOnda(o, dist);
        // A descarga joga cada tecla para cima quando passa por ela
        if (o.salto && !o.salto.has(i) && o.t * VEL_ONDA > dist) { o.salto.add(i); k.v += 9; }
      }
      const luz = Math.min(1.3, k.brilho + onda * 0.8);
      k.mat.emissiveIntensity = luz * 0.22;
      k.topo.material.opacity = 0.86 + Math.min(1, luz) * 0.14;
      k.vazao.material.opacity = (0.3 + luz * 0.7) * Math.max(0, 1 - k.queda / 2);
      k.g.position.y = k.y + k.queda;
    });

    const h = lista[foco >= 0 ? foco : agora < letraAte ? letra : -1];
    holograma.quadro(h ? { nome: h.k.nome, caminho: h.caminho, x: h.x, z: h.z } : null, dt, t, placa.rotation.y, reduzido);

    renderer.render(cena, camera);
  }
  requestAnimationFrame(quadro);

  const io = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    relogio.getDelta();
    if (visivel && e.intersectionRatio > 0.25) entrar();
  }, { threshold: [0, 0.25] });
  io.observe(canvas);

  return {
    apertarLetra(tecla) {
      const alvos = lista.map((k, i) => (k.k.nome.toLowerCase().startsWith(tecla) ? i : -1)).filter((i) => i >= 0);
      alvos.forEach((i) => apertar(i, 260));
      if (alvos.length) {
        letra = alvos[0];
        letraAte = performance.now() + 2200;
        aoFocar?.(lista[letra].k, true);
      }
      return alvos.length > 0;
    },
    setTema(tema) {
      uClaro.value = tema === 'dark' ? 0 : 1;
      chao.material.opacity = tema === 'dark' ? 0.35 : 0.18;
    },
    // Trajes do robô: a luz de recorte fica vermelha (Homem de Ferro) ou verde (Doutor Destino)
    setTraje(qual) { recorte.color.set({ ferro: '#FF4D4D', destino: '#3DDC84' }[qual] ?? '#7CC4FF'); },
    destruir() { rodando = false; ro.disconnect(); io.disconnect(); holograma.destruir(); renderer.dispose(); },
  };
}
