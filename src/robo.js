// Robô 3D do topo: olha para o cursor, pisca, flutua, acena e fala quando clicado.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';

const COR_OLHO = new THREE.Color('#C9BBFF');
const COR_OURO = new THREE.Color('#F5C95A');
const COR_ARC = new THREE.Color('#8FE3FF'); // luz do reator arc (armadura)

function texturaRadial(interno = 'rgba(255,255,255,1)', externo = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, interno);
  grad.addColorStop(1, externo);
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// `seguirMouse: false` (robô da Carreira): quem decide para onde ele olha é quem o controla (`api.olhar`).
export function criarRobo({ canvas, reduzido, aoPassar, aoClicar, seguirMouse = true }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const cena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 0.25, 9);
  camera.lookAt(0, 0.15, 0);

  // Luzes: chave branca, recorte roxo por trás, um preenchimento suave.
  const chave = new THREE.DirectionalLight('#ffffff', 1.6);
  chave.position.set(3, 5, 5);
  const recorte = new THREE.DirectionalLight('#A78BFA', 3.2);
  recorte.position.set(-4, 2.5, -4);
  const recorte2 = new THREE.DirectionalLight('#7C5CFF', 1.6);
  recorte2.position.set(4, -1, -3);
  cena.add(chave, recorte, recorte2, new THREE.HemisphereLight('#d9d2ff', '#1a1626', 0.35));

  // Materiais
  const casca = new THREE.MeshPhysicalMaterial({ color: '#ECE9F4', roughness: 0.32, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 });
  const escuro = new THREE.MeshPhysicalMaterial({ color: '#1B1926', roughness: 0.32, metalness: 0.6, clearcoat: 0.6 });
  const vidro = new THREE.MeshPhysicalMaterial({ color: '#07060C', roughness: 0.05, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.02 });
  const luz = new THREE.MeshBasicMaterial({ color: COR_OLHO.clone(), toneMapped: false });
  const brilhoTex = texturaRadial();
  const brilhoMat = (op) => new THREE.SpriteMaterial({ map: brilhoTex, color: COR_OLHO.clone(), transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });

  const robo = new THREE.Group();
  cena.add(robo);
  const acro = new THREE.Group(); // cambalhota e pirueta
  robo.add(acro);
  const flutua = new THREE.Group();
  acro.add(flutua);

  // Corpo: perfil torneado (um "feijão" liso)
  const curvaPerfil = new THREE.SplineCurve([
    new THREE.Vector2(0, -1.08), new THREE.Vector2(0.32, -1.05), new THREE.Vector2(0.54, -0.94),
    new THREE.Vector2(0.67, -0.74), new THREE.Vector2(0.72, -0.48), new THREE.Vector2(0.7, -0.22),
    new THREE.Vector2(0.62, 0.0), new THREE.Vector2(0.48, 0.17), new THREE.Vector2(0.28, 0.27), new THREE.Vector2(0, 0.3),
  ]);
  const perfil = curvaPerfil.getPoints(64);
  const corpo = new THREE.Mesh(new THREE.LatheGeometry(perfil, 72), casca);
  flutua.add(corpo);
  // Faixa escura na cintura
  const cinto = new THREE.Mesh(new THREE.TorusGeometry(0.705, 0.035, 16, 96), escuro);
  cinto.rotation.x = Math.PI / 2;
  cinto.position.y = -0.36;
  corpo.add(cinto);
  // Luz do peito
  const peito = new THREE.Group();
  peito.position.set(0, -0.12, 0.66);
  peito.rotation.x = -0.18;
  corpo.add(peito);
  const peitoAro = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 12, 48), luz);
  const peitoMiolo = new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), new THREE.MeshBasicMaterial({ color: COR_OLHO.clone(), toneMapped: false, transparent: true, opacity: 0.55 }));
  const peitoBrilho = new THREE.Sprite(brilhoMat(0.5));
  peitoBrilho.scale.setScalar(0.6);
  peito.add(peitoAro, peitoMiolo, peitoBrilho);

  // Pescoço
  const pescoco = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.22, 40), escuro);
  pescoco.position.y = 0.36;
  flutua.add(pescoco);

  // Cabeça
  const cabeca = new THREE.Group();
  cabeca.position.y = 0.44;
  flutua.add(cabeca);
  const cranio = new THREE.Mesh(new RoundedBoxGeometry(1.64, 1.22, 1.3, 10, 0.46), casca);
  cranio.position.y = 0.62;
  cabeca.add(cranio);
  const visor = new THREE.Mesh(new RoundedBoxGeometry(1.32, 0.84, 0.24, 10, 0.11), vidro);
  visor.position.set(0, 0.63, 0.58);
  cabeca.add(visor);

  // Olhos
  const olhos = new THREE.Group();
  olhos.position.set(0, 0.67, 0.705);
  cabeca.add(olhos);
  const olhoGeo = new THREE.CapsuleGeometry(0.075, 0.16, 8, 24);
  const felizGeo = new THREE.TorusGeometry(0.105, 0.03, 12, 40, Math.PI);
  const olhosNormais = [], olhosFelizes = [];
  [-0.29, 0.29].forEach((x) => {
    const o = new THREE.Mesh(olhoGeo, luz);
    o.position.x = x;
    olhos.add(o);
    olhosNormais.push(o);
    const f = new THREE.Mesh(felizGeo, luz);
    f.position.set(x, -0.04, 0);
    f.visible = false;
    olhos.add(f);
    olhosFelizes.push(f);
  });
  const olhosBrilho = new THREE.Sprite(brilhoMat(0.28));
  olhosBrilho.scale.set(1.5, 0.75, 1);
  olhosBrilho.position.z = -0.02;
  olhos.add(olhosBrilho);

  // Boca: barras que mexem quando ele fala
  const boca = new THREE.Group();
  boca.position.set(0, 0.36, 0.705);
  cabeca.add(boca);
  const barras = [];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.05, 0.01), luz);
    b.position.x = (i - 2) * 0.06;
    b.scale.y = 0.3;
    boca.add(b);
    barras.push(b);
  }
  boca.visible = false;

  // Orelhas
  [-1, 1].forEach((lado) => {
    const orelha = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.14, 48), escuro);
    orelha.rotation.z = Math.PI / 2;
    orelha.position.set(lado * 0.83, 0.62, 0);
    cabeca.add(orelha);
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.022, 12, 48), luz);
    aro.rotation.y = Math.PI / 2;
    aro.position.set(lado * 0.905, 0.62, 0);
    cabeca.add(aro);
  });

  // Antena (num grupo com a base no topo da cabeça, para recolher quando ele veste a armadura)
  const antena = new THREE.Group();
  antena.position.y = 1.21;
  cabeca.add(antena);
  const haste = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.34, 16), escuro);
  haste.position.y = 0.17;
  antena.add(haste);
  const bulbo = new THREE.Mesh(new THREE.SphereGeometry(0.075, 32, 16), luz);
  bulbo.position.y = 0.37;
  antena.add(bulbo);
  const bulboBrilho = new THREE.Sprite(brilhoMat(0.7));
  bulboBrilho.scale.setScalar(0.55);
  bulboBrilho.position.y = 0.37;
  antena.add(bulboBrilho);

  // Braços flutuantes
  function braco(lado) {
    const g = new THREE.Group();
    g.position.set(lado * 0.8, -0.06, 0.02);
    const junta = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 16), escuro);
    const antebraco = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.42, 8, 24), casca);
    antebraco.position.set(lado * 0.1, -0.38, 0);
    antebraco.rotation.z = lado * 0.22;
    const mao = new THREE.Mesh(new THREE.SphereGeometry(0.135, 32, 16), casca);
    mao.position.set(lado * 0.2, -0.72, 0.02);
    g.add(junta, antebraco, mao);
    g.userData = { antebraco, mao };
    flutua.add(g);
    return g;
  }
  const bracoE = braco(-1);
  const bracoD = braco(1);

  // Base: anel de luz e sombra
  const anelBase = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.01, 8, 96), new THREE.MeshBasicMaterial({ color: COR_OLHO.clone(), toneMapped: false, transparent: true, opacity: 0.55 }));
  anelBase.rotation.x = Math.PI / 2;
  anelBase.position.y = -1.5;
  robo.add(anelBase);
  const sombra = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 2.4),
    new THREE.MeshBasicMaterial({ map: texturaRadial('rgba(10,6,24,0.55)', 'rgba(10,6,24,0)'), transparent: true, depthWrite: false }),
  );
  sombra.rotation.x = -Math.PI / 2;
  sombra.position.y = -1.52;
  robo.add(sombra);
  const halo = new THREE.Sprite(brilhoMat(0.18));
  halo.scale.set(4.2, 4.2, 1);
  halo.position.set(0, 0.3, -1.2);
  robo.add(halo);

  const corLuzes = [luz.color, peitoMiolo.material.color, anelBase.material.color, olhosBrilho.material.color, bulboBrilho.material.color, peitoBrilho.material.color, halo.material.color];

  // ---------- Armadura (Homem de Ferro) ----------
  // Placas um pouco maiores que cada parte. Na chamada elas voam de longe (do fundo ou cruzando a tela pelas
  // laterais), em curva, girando e com jato de propulsor, e encaixam uma a uma, como a Mark 42 no filme.
  const vermelho = new THREE.MeshPhysicalMaterial({ color: '#B0101C', roughness: 0.22, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.4, side: THREE.DoubleSide });
  const ouro = new THREE.MeshPhysicalMaterial({ color: '#F0B84E', roughness: 0.2, metalness: 1, clearcoat: 0.5, clearcoatRoughness: 0.08, envMapIntensity: 1.3, side: THREE.DoubleSide });
  const sulco = new THREE.MeshStandardMaterial({ color: '#16090B', roughness: 0.6, metalness: 0.3 });
  const luzArc = () => new THREE.MeshBasicMaterial({ color: COR_ARC.clone(), toneMapped: false });
  const brilhoArc = (op) => {
    const s = new THREE.Sprite(brilhoMat(op));
    s.material.color.copy(COR_ARC);
    corLuzes.push(s.material.color);
    return s;
  };
  const pecas = [];
  // `sai`: segundo em que decola; `dura`: tempo de voo; `origem`: 'lado' (cruza a tela) ou 'fundo' (vem de longe);
  // `lado`: -1/1 para as peças de um lado só; `chega`: direção (no mundo) por onde a peça se aproxima; `giro`: quanto chega girando
  function peca(obj, pai, { sai, dura, origem, lado = 0, chega, giro = [0, 0, 0] }) {
    obj.visible = false;
    pai.add(obj);
    const p = { obj, pai, sai, dura, origem, lado, chega: new THREE.Vector3(...chega), giro, casa: obj.position.clone(), casaRot: obj.rotation.clone(), voo: null, prog: { t: 0 } };
    pecas.push(p);
    return p;
  }
  // Faixa do perfil do corpo entre duas alturas, só na frente (`abertura` em radianos), para placas e sulcos
  const perfilFino = curvaPerfil.getPoints(400);
  function faixa(yMin, yMax, abertura, k, mat) {
    const pts = perfilFino.filter((p) => p.y >= yMin && p.y <= yMax).map((p) => new THREE.Vector2(p.x * k, p.y * 1.02 - 0.004));
    return new THREE.Mesh(new THREE.LatheGeometry(pts, 48, -abertura / 2, abertura), mat);
  }
  // Curva a peça plana em volta do rosto (z recua com x² e y²), ajustando as normais para o reflexo seguir a curva
  function curvar(geo, a, b) {
    const pos = geo.attributes.position, nor = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      pos.setZ(i, pos.getZ(i) - a * x * x - b * y * y);
      const nz = nor.getZ(i);
      const n = new THREE.Vector3(nor.getX(i) + 2 * a * x * nz, nor.getY(i) + 2 * b * y * nz, nz).normalize();
      nor.setXYZ(i, n.x, n.y, n.z);
    }
    return geo;
  }
  const CURVA_X = 0.22, CURVA_Y = 0.15;
  const naFace = (x, y) => -CURVA_X * x * x - CURVA_Y * y * y;

  // Braços: luva com repulsor, manga com braçadeiras douradas e ombreira em cúpula
  const repulsores = [];
  [[bracoE, -1], [bracoD, 1]].forEach(([g, lado]) => {
    const { antebraco, mao } = g.userData;
    const luva = new THREE.Mesh(new THREE.SphereGeometry(0.152, 32, 16), vermelho);
    luva.position.copy(mao.position);
    const repulsor = new THREE.Mesh(new THREE.CircleGeometry(0.06, 28), luzArc());
    repulsor.rotation.x = Math.PI / 2;
    repulsor.position.y = -0.15;
    corLuzes.push(repulsor.material.color);
    const repBrilho = brilhoArc(0.4);
    repBrilho.scale.setScalar(0.4);
    repBrilho.position.y = -0.17;
    luva.add(repulsor, repBrilho);
    repulsores.push(repBrilho);
    peca(luva, g, { sai: 0.45, dura: 1.3, origem: 'lado', lado, chega: [lado, -0.6, 0.8], giro: [5, lado * 3, 0] });

    const manga = new THREE.Mesh(new THREE.CapsuleGeometry(0.132, 0.42, 8, 24), vermelho);
    manga.position.copy(antebraco.position);
    manga.rotation.copy(antebraco.rotation);
    [-0.2, 0.17].forEach((y) => {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 10, 40), ouro);
      aro.rotation.x = Math.PI / 2;
      aro.position.y = y;
      manga.add(aro);
    });
    peca(manga, g, { sai: 0.75, dura: 1.3, origem: 'lado', lado, chega: [lado * 1.2, 0, 0.6], giro: [0, 4, lado * 5] });

    const ombreira = new THREE.Group();
    ombreira.position.y = 0.02;
    ombreira.rotation.z = -lado * 0.35;
    const borda = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.024, 10, 48), ouro);
    borda.rotation.x = Math.PI / 2;
    ombreira.add(new THREE.Mesh(new THREE.SphereGeometry(0.19, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), vermelho), borda);
    Object.assign(g.userData, { luva, ombreira, mira: { q: new THREE.Quaternion(), p: { v: 0 } } }); // usados nos disparos
    peca(ombreira, g, { sai: 0.9, dura: 1.4, origem: 'fundo', lado, chega: [lado * 0.6, 1, 0.3], giro: [3, 0, lado * 4] });
  });

  // Tronco: duas metades que fecham pelos lados (com sulcos marcando o peitoral), abdômen em placas douradas,
  // cinto, gola e o reator no peito
  const perfilCasca = perfil.map((p) => new THREE.Vector2(p.x * 1.045, p.y * 1.02 - 0.004));
  [[0, 1], [Math.PI, -1]].forEach(([inicio, lado]) => {
    const metade = new THREE.Mesh(new THREE.LatheGeometry(perfilCasca, 36, inicio, Math.PI), vermelho);
    // Sulcos acima e abaixo do peitoral (só na frente desta metade)
    [[0.115, 0.135], [-0.275, -0.255]].forEach(([a, b]) => {
      const s = faixa(a, b, Math.PI * 0.55, 1.052, sulco);
      s.rotation.y = lado * Math.PI * 0.275;
      metade.add(s);
    });
    peca(metade, corpo, { sai: 1.1, dura: 1.5, origem: 'lado', lado, chega: [lado * 1.4, 0, 0.4], giro: [0, -lado * 3, lado * 1.2] });
  });
  const abdomen = new THREE.Group();
  // Três placas que estreitam para baixo, com folga entre elas
  [[-0.555, -0.47, 1.25], [-0.68, -0.6, 1.1], [-0.8, -0.725, 0.95]].forEach(([a, b, ab]) => abdomen.add(faixa(a, b, ab, 1.065, ouro)));
  peca(abdomen, corpo, { sai: 1.5, dura: 1.4, origem: 'fundo', chega: [0, -0.6, 1.4], giro: [2, 3, 0] });
  const cintoArm = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.045, 16, 96), ouro);
  cintoArm.rotation.x = Math.PI / 2;
  cintoArm.position.y = -0.36;
  peca(cintoArm, corpo, { sai: 1.65, dura: 1.45, origem: 'fundo', chega: [0, -1.2, 0.6], giro: [2.5, 0, 1] });
  const gola = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 12, 48), ouro);
  gola.rotation.x = Math.PI / 2;
  gola.position.y = 0.27;
  peca(gola, corpo, { sai: 1.85, dura: 1.4, origem: 'fundo', chega: [0, 1.2, 0.6], giro: [3, 2, 0] });

  const reator = new THREE.Group();
  reator.position.set(0, -0.125, 0.7);
  reator.rotation.x = -0.32;
  reator.visible = false;
  const reatorMiolo = new THREE.Mesh(new THREE.CircleGeometry(0.11, 40), luzArc());
  reatorMiolo.position.z = 0.005;
  corLuzes.push(reatorMiolo.material.color);
  const reatorBrilho = brilhoArc(0.7);
  reatorBrilho.scale.setScalar(0.75);
  reatorBrilho.position.z = 0.03;
  reator.add(new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 12, 48), ouro), reatorMiolo, reatorBrilho);
  corpo.add(reator);
  // Clarão quando o reator liga
  const clarao = brilhoArc(0);
  clarao.position.set(0, -0.12, 0.85);
  clarao.scale.setScalar(0.001);
  clarao.visible = false;
  corpo.add(clarao);

  // Cabeça: orelhas, capacete com crista e a máscara dourada recortada (testa em bico, maçãs e queixo)
  [-1, 1].forEach((lado) => {
    const tampa = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 48), vermelho);
    tampa.rotation.z = Math.PI / 2;
    tampa.position.set(lado * 0.845, 0.62, 0);
    const disco = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.04, 40), ouro);
    disco.position.y = -lado * 0.11; // ponta de fora (o cilindro está deitado)
    tampa.add(disco);
    peca(tampa, cabeca, { sai: 2.0, dura: 1.5, origem: 'lado', lado, chega: [lado * 1.4, 0.3, 0], giro: [lado * 4, 0, 0] });
  });
  const capacete = new THREE.Mesh(new RoundedBoxGeometry(1.71, 1.29, 1.42, 10, 0.5), vermelho);
  capacete.position.y = 0.62;
  const crista = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.12, 1.1, 6, 0.05), vermelho);
  crista.position.set(0, 0.63, -0.02);
  capacete.add(crista);
  const pCapacete = peca(capacete, cabeca, { sai: 2.2, dura: 1.6, origem: 'fundo', chega: [0, 1.6, -0.6], giro: [-3, 2, 0] });

  const mascara = new THREE.Group();
  mascara.position.set(0, 0.62, 0.72); // fundo um pouco enterrado no capacete, para não parecer solta
  const contorno = [
    [0, 0.53], [0.16, 0.45], [0.44, 0.42], [0.58, 0.31], [0.6, 0.1], [0.53, -0.02], [0.52, -0.18], [0.36, -0.4], [0.15, -0.49], [0, -0.5],
  ];
  const lados = [...contorno, ...contorno.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y));
  const forma = new THREE.Shape();
  forma.moveTo(lados[0].x, lados[0].y);
  forma.splineThru(lados.slice(1).concat([lados[0]]));
  const placaGeo = new THREE.ExtrudeGeometry(forma, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 5, curveSegments: 40 });
  mascara.add(new THREE.Mesh(curvar(placaGeo, CURVA_X, CURVA_Y), ouro));
  const FRENTE = 0.08; // frente da placa (espessura + chanfro)
  // Olhos em fenda: ponta de dentro mais baixa, de fora mais alta
  const olhosArm = new THREE.Group();
  mascara.add(olhosArm);
  [-1, 1].forEach((lado) => {
    let pts = [[-0.15, -0.03], [0.15, 0.0], [0.16, 0.05], [-0.13, 0.015]].map(([x, y]) => [x * lado, y]);
    if (lado < 0) pts = pts.reverse();
    const f = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const o = new THREE.Mesh(new THREE.ExtrudeGeometry(f, { depth: 0.015, bevelEnabled: false }), luz);
    const x = lado * 0.29, y = 0.1;
    o.position.set(x, y, FRENTE + naFace(x, y) - 0.008);
    o.rotation.y = Math.atan(2 * CURVA_X * x); // acompanha a curva da máscara
    olhosArm.add(o);
  });
  const olhosArmBrilho = brilhoArc(0.35);
  olhosArmBrilho.scale.set(1.4, 0.45, 1);
  olhosArmBrilho.position.set(0, 0.11, FRENTE + 0.03);
  olhosArm.add(olhosArmBrilho);
  // Sulcos: boca e as linhas das maçãs até o queixo
  const traco = (x1, y1, x2, y2, larg = 0.018) => {
    const comp = Math.hypot(x2 - x1, y2 - y1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(comp, larg, 0.02), sulco);
    const x = (x1 + x2) / 2, y = (y1 + y2) / 2;
    m.position.set(x, y, FRENTE + naFace(x, y) - 0.004);
    m.rotation.z = Math.atan2(y2 - y1, x2 - x1);
    mascara.add(m);
  };
  traco(-0.17, -0.3, 0.17, -0.3, 0.022);
  [-1, 1].forEach((l) => {
    traco(l * 0.47, 0.0, l * 0.3, -0.37);
    traco(l * 0.17, -0.3, l * 0.22, -0.36);
  });
  const pMascara = peca(mascara, cabeca, { sai: 2.7, dura: 1.5, origem: 'fundo', chega: [0, 0.4, 1.6], giro: [-4, 3, 0] });

  // ---------- Doutor Destino ----------
  // Máscara de aço em placas, capuz de pano com bico, capelete e capa verde-musgo, túnica sobre a couraça e manoplas.
  // As peças não voam como as do Ferro: no feitiço cada uma aparece primeiro como um contorno de energia verde
  // (o "fantasma", em arame) e então vira matéria. Escondidas ficam também minúsculas: invisível ainda conta no raio
  // do hover, e a capa é larga.
  const COR_DESTINO = new THREE.Color('#5CFF8A');
  const BRILHO_FEITICO = '#2BFF6A'; // o traje brilha nesta cor enquanto é conjurado
  // Texturas desenhadas no canvas: `pinta` desenha uma altura em cinza; com `normal`, ela vira mapa de normais
  function texturaDe(tam, pinta, { normal = false, forca = 2, repete = [1, 1] } = {}) {
    const c = document.createElement('canvas');
    c.width = c.height = tam;
    const g = c.getContext('2d');
    pinta(g, tam);
    if (normal) {
      const alt = g.getImageData(0, 0, tam, tam).data;
      const h = (x, y) => alt[(((y + tam) % tam) * tam + ((x + tam) % tam)) * 4] / 255;
      const out = g.createImageData(tam, tam);
      for (let y = 0; y < tam; y++) {
        for (let x = 0; x < tam; x++) {
          const dx = (h(x + 1, y) - h(x - 1, y)) * forca, dy = (h(x, y + 1) - h(x, y - 1)) * forca;
          const l = Math.hypot(dx, dy, 1), i = (y * tam + x) * 4;
          out.data[i] = (-dx / l * 0.5 + 0.5) * 255;
          out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255;
          out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255;
          out.data[i + 3] = 255;
        }
      }
      g.putImageData(out, 0, 0);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...repete);
    return tex;
  }
  // Trama de tecido: fios que passam por cima e por baixo, em xadrez, com uma sujeira leve
  const pintaTrama = (g, t) => {
    const img = g.createImageData(t, t), F = 4;
    for (let y = 0; y < t; y++) {
      for (let x = 0; x < t; x++) {
        const cima = (Math.floor(x / F) + Math.floor(y / F)) % 2;
        const v = cima ? Math.sin((Math.PI * (y % F)) / F) : Math.sin((Math.PI * (x % F)) / F);
        const i = (y * t + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = (0.15 + v * 0.75 + Math.random() * 0.1) * 255;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  };
  const tramaPano = texturaDe(128, pintaTrama, { normal: true, forca: 1.6, repete: [18, 10] });
  // Aço escovado: riscos finos na horizontal e algumas marcas de uso; serve de relevo e de aspereza
  const pintaEscovado = (g, t) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, t, t);
    for (let i = 0; i < 900; i++) {
      const c = 100 + Math.random() * 60 | 0;
      g.strokeStyle = `rgba(${c},${c},${c},0.5)`;
      g.lineWidth = Math.random() < 0.8 ? 1 : 2;
      const y = Math.random() * t, x = Math.random() * t;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + Math.random() * 120, y + (Math.random() - 0.5) * 2); g.stroke();
    }
    for (let i = 0; i < 26; i++) {
      g.strokeStyle = `rgba(200,200,200,${0.4 + Math.random() * 0.4})`;
      g.lineWidth = 1;
      const x = Math.random() * t, y = Math.random() * t, a = Math.random() * Math.PI, l = 8 + Math.random() * 30;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  };
  const escovadoNormal = texturaDe(256, pintaEscovado, { normal: true, forca: 1, repete: [2, 2] });
  const escovadoAspero = texturaDe(256, pintaEscovado, { repete: [2, 2] });
  const aco = new THREE.MeshPhysicalMaterial({
    color: '#61676F', roughness: 1, roughnessMap: escovadoAspero, normalMap: escovadoNormal, normalScale: new THREE.Vector2(0.25, 0.25),
    metalness: 1, clearcoat: 0.15, clearcoatRoughness: 0.35, envMapIntensity: 1, emissive: BRILHO_FEITICO, emissiveIntensity: 0, side: THREE.DoubleSide,
  });
  const acoEscuro = aco.clone();
  acoEscuro.color.set('#4C5158');
  const pano = new THREE.MeshPhysicalMaterial({ color: '#112A16', roughness: 0.95, normalMap: tramaPano, normalScale: new THREE.Vector2(0.55, 0.55), metalness: 0, sheen: 0.3, sheenColor: '#4F9A5E', sheenRoughness: 0.6, emissive: BRILHO_FEITICO, emissiveIntensity: 0 });
  // Peitoral acolchoado do pôster: placas escuras, quase pretas, com reflexo esverdeado
  const acolchoado = new THREE.MeshPhysicalMaterial({ color: '#1C2822', roughness: 0.7, metalness: 0.35, normalMap: tramaPano, normalScale: new THREE.Vector2(0.4, 0.4), clearcoat: 0.15, clearcoatRoughness: 0.4, emissive: BRILHO_FEITICO, emissiveIntensity: 0 });
  const vivo = pano.clone(); // faixas verdes do peito, mais claras que a túnica
  vivo.color.set('#226330');
  const panoEscuro = pano.clone(); // painel da frente da saia
  panoEscuro.color.set('#0B170E');
  const panoDuplo = pano.clone();
  panoDuplo.side = THREE.DoubleSide;
  const forroCapuz = pano.clone(); // o fundo do capuz: quase preto, para a máscara sair da sombra
  forroCapuz.color.set('#060E07');
  forroCapuz.sheen = 0;
  forroCapuz.side = THREE.BackSide;
  const forroCapa = pano.clone();
  forroCapa.color.set('#16351A');
  forroCapa.side = THREE.BackSide;
  const couro = new THREE.MeshStandardMaterial({ color: '#3A2814', roughness: 0.6, metalness: 0.3, emissive: BRILHO_FEITICO, emissiveIntensity: 0 });
  const furo = new THREE.MeshBasicMaterial({ color: '#030504' }); // olhos fundos e fenda da boca
  const matsDestino = [aco, acoEscuro, pano, panoDuplo, forroCapuz, forroCapa, couro, acolchoado, vivo, panoEscuro];
  const brilhoDestino = (op) => {
    const s = new THREE.Sprite(brilhoMat(op));
    s.material.color.copy(COR_DESTINO);
    corLuzes.push(s.material.color);
    return s;
  };
  const MINI = new THREE.Vector3(0.001, 0.001, 0.001);
  const pecasD = [];
  // Contorno de energia da peça: a mesma forma em arame verde, que aparece antes dela no feitiço
  function fantasma(obj) {
    const f = obj.clone(true);
    const mat = new THREE.MeshBasicMaterial({ color: '#7DFFA6', wireframe: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    f.traverse((o) => {
      if (o.isSprite) o.visible = false;
      else if (o.isMesh) o.material = mat;
    });
    f.visible = false;
    f.scale.copy(MINI);
    return { obj: f, mat };
  }
  // `em`: segundo do feitiço em que a peça vira matéria
  function pecaD(obj, pai, em) {
    const escala = obj.scale.clone();
    const fant = fantasma(obj);
    obj.visible = false;
    obj.scale.copy(MINI);
    pai.add(obj, fant.obj);
    const p = { obj, em, escala, fant };
    pecasD.push(p);
    return p;
  }

  // Tronco: couraça de aço (aparece na gola), túnica verde do peito à cintura que abre numa saia, cinto de couro
  pecaD(new THREE.Mesh(new THREE.LatheGeometry(perfilCasca, 64), aco), corpo, 0.6);
  const gorjal = new THREE.Mesh(new THREE.TorusGeometry(0.29, 0.05, 14, 48), aco);
  gorjal.rotation.x = Math.PI / 2;
  gorjal.position.y = 0.29;
  pecaD(gorjal, corpo, 0.7);
  pecaD(faixa(-0.5, 0.17, Math.PI * 2, 1.075, pano), corpo, 0.85);
  // Pedaço do perfil do corpo entre duas alturas e dois ângulos (frente = 0). `estufa` incha o meio (acolchoado).
  function retalho(y0, y1, phi0, phi1, k, mat, estufa = 0) {
    const pts = perfilFino.filter((p) => p.y >= y0 && p.y <= y1).map((p) => new THREE.Vector2(p.x * k, p.y * 1.02 - 0.004));
    const geo = new THREE.LatheGeometry(pts, 8, phi0, phi1 - phi0);
    if (estufa) {
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const u = (Math.atan2(x, z) - phi0) / (phi1 - phi0), v = (y - (y0 * 1.02 - 0.004)) / ((y1 - y0) * 1.02);
        const s = 1 + estufa * Math.sin(Math.PI * THREE.MathUtils.clamp(u, 0, 1)) * Math.sin(Math.PI * THREE.MathUtils.clamp(v, 0, 1));
        pos.setXYZ(i, x * s, y, z * s);
      }
      geo.computeVertexNormals();
    }
    return new THREE.Mesh(geo, mat);
  }
  // Peitoral do pôster: placas escuras acolchoadas em grade na frente do tronco, sobre um fundo escuro, com uma
  // faixa verde de cada lado
  const peitoral = new THREE.Group();
  const LARG = 0.78; // meia largura do peitoral, em radianos
  peitoral.add(retalho(-0.42, 0.15, -LARG, LARG, 1.082, new THREE.MeshBasicMaterial({ color: '#0B120D' })));
  const LIN = 5, COL = 6, FOLGA = 0.012;
  for (let i = 0; i < LIN; i++) {
    for (let j = 0; j < COL; j++) {
      const y0 = -0.42 + (i * 0.57) / LIN, y1 = -0.42 + ((i + 1) * 0.57) / LIN;
      const p0 = -LARG + (j * 2 * LARG) / COL, p1 = -LARG + ((j + 1) * 2 * LARG) / COL;
      peitoral.add(retalho(y0 + FOLGA * 0.6, y1 - FOLGA * 0.6, p0 + FOLGA, p1 - FOLGA, 1.095, acolchoado, 0.022));
    }
  }
  [-1, 1].forEach((l) => peitoral.add(retalho(-0.46, 0.16, l * LARG - 0.05, l * LARG + 0.05, 1.1, vivo)));
  pecaD(peitoral, corpo, 0.95);
  // Saia com pregas: o raio ondula em volta, mais fundo para baixo (a costura do torno fica atrás)
  const saia = new THREE.Mesh(new THREE.LatheGeometry([[0.772, -0.46], [0.785, -0.58], [0.795, -0.7], [0.808, -0.82], [0.82, -0.95], [0.83, -1.06], [0.84, -1.16]].map(([x, y]) => new THREE.Vector2(x, y)), 128, Math.PI, Math.PI * 2), panoDuplo);
  {
    const pos = saia.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const fundo = THREE.MathUtils.clamp((-0.46 - y) / 0.7, 0, 1);
      const s = 1 + 0.03 * fundo * Math.sin(Math.atan2(x, z) * 22);
      pos.setXYZ(i, x * s, y, z * s);
    }
    saia.geometry.computeVertexNormals();
  }
  // Painel da frente da saia, como no pôster: pano escuro do cinto até a barra, com uma faixa verde de cada lado
  {
    const perfilSaia = [[0.84, -1.15], [0.82, -0.95], [0.795, -0.7], [0.772, -0.47]].map(([x, y]) => new THREE.Vector2(x * 1.045, y));
    const PAINEL = 0.42;
    const painel = new THREE.Mesh(new THREE.LatheGeometry(perfilSaia, 12, -PAINEL, PAINEL * 2), panoEscuro);
    saia.add(painel);
    [-1, 1].forEach((l) => {
      const borda = new THREE.Mesh(new THREE.LatheGeometry(perfilSaia.map((p) => new THREE.Vector2(p.x * 1.008, p.y)), 3, l * PAINEL - 0.045, 0.09), vivo);
      saia.add(borda);
    });
  }
  // Barra da saia e debrum da gola em couro, para a túnica não ficar um bloco liso
  const barra = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.028, 10, 96), couro);
  barra.rotation.x = Math.PI / 2;
  barra.position.y = -1.15;
  saia.add(barra);
  pecaD(saia, corpo, 1.0);
  const debrum = new THREE.Mesh(new THREE.TorusGeometry(0.505, 0.022, 10, 72), couro);
  debrum.rotation.x = Math.PI / 2;
  debrum.position.y = 0.16;
  pecaD(debrum, corpo, 0.9);
  const cintoD = new THREE.Group();
  cintoD.position.y = -0.44;
  const tira = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.045, 14, 96), couro);
  tira.rotation.x = Math.PI / 2;
  // Fivela grande como a do pôster: placa de aço com miolo escuro e barra no meio
  const fivela = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.2, 0.05, 4, 0.025), aco);
  fivela.position.z = 0.8;
  const fivelaMiolo = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.11, 0.03, 3, 0.015), acoEscuro);
  fivelaMiolo.position.z = 0.02;
  const fivelaBarra = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.15, 0.03), aco);
  fivelaBarra.position.z = 0.035;
  fivela.add(fivelaMiolo, fivelaBarra);
  cintoD.add(tira, fivela);
  pecaD(cintoD, corpo, 1.15);

  // Braços: manopla na mão (com brilho na palma para as magias), braçadeira de aço com punho aberto e frisos
  const palmasD = [];
  [[bracoE, -1, 1.35], [bracoD, 1, 1.5]].forEach(([g, lado, em]) => {
    const { antebraco, mao } = g.userData;
    const manopla = new THREE.Mesh(new THREE.SphereGeometry(0.152, 32, 16), aco);
    manopla.position.copy(mao.position);
    const palma = brilhoDestino(0);
    palma.scale.setScalar(0.3);
    palma.position.y = -0.17;
    manopla.add(palma);
    palmasD.push(palma);
    pecaD(manopla, g, em);
    const bracal = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.42, 8, 24), aco);
    bracal.position.copy(antebraco.position);
    bracal.rotation.copy(antebraco.rotation);
    const punho = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.14, 32, 1, true), aco);
    punho.position.y = -0.16;
    bracal.add(punho);
    [0.02, 0.16].forEach((y) => {
      const friso = new THREE.Mesh(new THREE.TorusGeometry(0.133, 0.014, 8, 40), acoEscuro);
      friso.rotation.x = Math.PI / 2;
      friso.position.y = y;
      bracal.add(friso);
    });
    pecaD(bracal, g, em + 0.12);
    // Ombreira do pôster: três lâminas de aço em cúpula, uma sobre a outra, caindo para fora do ombro
    const ombreiraD = new THREE.Group();
    ombreiraD.rotation.z = -lado * 0.5;
    [[0.235, 0.06], [0.215, -0.04], [0.19, -0.13]].forEach(([r, y], i) => {
      const lamina = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), i ? acoEscuro : aco);
      lamina.position.y = y;
      const borda = new THREE.Mesh(new THREE.TorusGeometry(r * Math.sin(Math.PI * 0.42), 0.012, 6, 40), aco);
      borda.rotation.x = Math.PI / 2;
      borda.position.y = r * Math.cos(Math.PI * 0.42);
      lamina.add(borda);
      ombreiraD.add(lamina);
    });
    pecaD(ombreiraD, g, em + 0.6);
  });

  // Capa: casca aberta atrás dos braços, que alarga bastante para baixo e ondula (verde por fora, forro por dentro)
  const capaGeo = new THREE.CylinderGeometry(0.84, 1.38, 1.6, 96, 14, true, Math.PI * 0.6, Math.PI * 0.8).translate(0, -0.8, 0);
  {
    // Pregas fundas que abrem para baixo (presas em cima, no capelete)
    const pos = capaGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const solto = Math.min(1, -y / 1.6);
      const s = 1 + 0.06 * solto * Math.sin(Math.atan2(x, z) * 9);
      pos.setXYZ(i, x * s, y, z * s);
    }
    capaGeo.computeVertexNormals();
  }
  const capaBase = capaGeo.attributes.position.array.slice();
  const capa = new THREE.Group();
  capa.position.y = -0.06;
  capa.add(new THREE.Mesh(capaGeo, pano), new THREE.Mesh(capaGeo, forroCapa));
  pecaD(capa, corpo, 1.85);
  // Capelete sobre os ombros, aberto na frente (mostra a túnica)
  const ABRE = 0.55; // meia abertura da frente, em radianos
  const capelete = new THREE.Mesh(new THREE.LatheGeometry([[0.3, 0.36], [0.46, 0.28], [0.66, 0.11], [0.8, -0.06], [0.87, -0.19]].map(([x, y]) => new THREE.Vector2(x, y)), 64, ABRE, Math.PI * 2 - ABRE * 2), panoDuplo);
  // Como no pôster: dois medalhões de aço com emblema (aro e cruz em relevo) nas pontas do capelete, de frente,
  // e a corrente de elos caída entre eles por cima da túnica
  const EIXO_Z = new THREE.Vector3(0, 0, 1);
  const discoGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.035, 36).rotateX(Math.PI / 2);
  const presos = [];
  [-1, 1].forEach((l) => {
    const phi = l * 0.62;
    const med = new THREE.Group();
    med.position.set(Math.sin(phi) * 0.66, 0.12, Math.cos(phi) * 0.66);
    med.quaternion.setFromUnitVectors(EIXO_Z, new THREE.Vector3(Math.sin(phi) * 0.85, 0.25, Math.cos(phi) * 0.85).normalize());
    const aro = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 36), acoEscuro);
    const cruzV = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.13, 0.02), acoEscuro);
    const cruzH = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.034, 0.02), acoEscuro);
    const centro = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 8), aco);
    aro.position.z = 0.02;
    cruzV.position.z = cruzH.position.z = 0.022;
    centro.position.z = 0.03;
    med.add(new THREE.Mesh(discoGeo, aco), aro, cruzV, cruzH, centro);
    capelete.add(med);
    presos.push(med.position.clone().add(new THREE.Vector3(0, -0.07, 0.01)));
  });
  {
    // Raio da túnica numa altura (perfil do corpo), para a corrente passar por fora dela
    const raioTunica = (y) => (perfilFino.find((q) => q.y >= y) || perfilFino.at(-1)).x * 1.075;
    const [pa, pb] = presos;
    const pts = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12;
      const x = THREE.MathUtils.lerp(pa.x, pb.x, s);
      const y = THREE.MathUtils.lerp(pa.y, pb.y, s) - Math.sin(Math.PI * s) * 0.16;
      const r = raioTunica(y) + 0.035;
      pts.push(new THREE.Vector3(x, y, Math.max(THREE.MathUtils.lerp(pa.z, pb.z, s), Math.sqrt(Math.max(0, r * r - x * x)))));
    }
    const curva = new THREE.CatmullRomCurve3(pts);
    const eloGeo = new THREE.TorusGeometry(0.026, 0.008, 6, 14);
    const EIXO_X = new THREE.Vector3(1, 0, 0);
    const ELOS = 18;
    for (let i = 0; i < ELOS; i++) {
      const s = (i + 0.5) / ELOS;
      const elo = new THREE.Mesh(eloGeo, aco);
      elo.position.copy(curva.getPointAt(s));
      elo.quaternion.setFromUnitVectors(EIXO_X, curva.getTangentAt(s));
      if (i % 2) elo.rotateX(Math.PI / 2); // elos alternados, um deitado e o outro em pé
      elo.scale.set(1.5, 1, 1);
      capelete.add(elo);
    }
  }
  pecaD(capelete, corpo, 2.1);

  // Capuz no formato da cabeça do robô: casca de superelipsoide (uma caixa bem arredondada, como o crânio), com a
  // abertura da frente em retângulo de cantos redondos em volta da máscara e uma borda dobrada de pano cobrindo o
  // recorte. Leve bico para trás; por dentro, o forro quase preto.
  const CAPUZ = { a: 0.98, b: 0.78, c: 0.82, n: 3 };
  const JANELA = { x: 0.66, cima: 0.56, baixo: -0.62, canto: 0.36 };
  // Ponto da casca na direção (dx, dy, dz)
  const naCasca = (dx, dy, dz) => {
    const { a, b, c, n } = CAPUZ;
    const k = (Math.abs(dx / a) ** n + Math.abs(dy / b) ** n + Math.abs(dz / c) ** n) ** (-1 / n);
    return new THREE.Vector3(dx * k, dy * k, dz * k);
  };
  const bico = (p) => { const t = Math.max(0, p.y / CAPUZ.b) ** 8; p.y += t * 0.14; p.z -= t * 0.12; return p; };
  // Distância com sinal até a borda da janela, vista de frente (negativa: dentro dela)
  const JY = (JANELA.cima + JANELA.baixo) / 2, JH = (JANELA.cima - JANELA.baixo) / 2;
  const naJanela = (x, y) => {
    const qx = Math.abs(x) - (JANELA.x - JANELA.canto), qy = Math.abs(y - JY) - (JH - JANELA.canto);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - JANELA.canto;
  };
  const capuzGeo = new THREE.SphereGeometry(1, 128, 96, 0, Math.PI * 2, 0, Math.PI * 0.86);
  {
    const pos = capuzGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const p = bico(naCasca(pos.getX(i), pos.getY(i), pos.getZ(i)));
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    // Recorta a janela: tira os triângulos da frente cujo centro cai dentro dela
    const idx = capuzGeo.index.array, fica = [];
    for (let t = 0; t < idx.length; t += 3) {
      let cx = 0, cy = 0, cz = 0;
      for (let k = 0; k < 3; k++) { cx += pos.getX(idx[t + k]); cy += pos.getY(idx[t + k]); cz += pos.getZ(idx[t + k]); }
      if (cz / 3 > 0.2 && naJanela(cx / 3, cy / 3) < 0) continue;
      fica.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    capuzGeo.setIndex(fica);
    capuzGeo.computeVertexNormals();
  }
  // Borda dobrada: tubo que corre pela beira da janela, colado na frente da casca
  const bordaCapuz = (() => {
    const pts = [];
    for (let i = 0; i < 120; i++) {
      const ang = (i / 120) * Math.PI * 2, dx = Math.cos(ang), dy = Math.sin(ang);
      let lo = 0, hi = 2; // busca a distância do centro até a borda nessa direção
      for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (naJanela(dx * m, JY + dy * m) < 0) lo = m; else hi = m; }
      const x = dx * lo, y = JY + dy * lo;
      const { a, b, c, n } = CAPUZ;
      const z = c * Math.max(0, 1 - Math.abs(x / a) ** n - Math.abs(y / b) ** n) ** (1 / n);
      pts.push(bico(new THREE.Vector3(x, y, z + 0.012)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 200, 0.058, 12, true);
  })();
  const capuz = new THREE.Group();
  capuz.position.set(0, 0.64, -0.02);
  capuz.add(new THREE.Mesh(capuzGeo, pano), new THREE.Mesh(capuzGeo, forroCapuz), new THREE.Mesh(bordaCapuz, pano));
  pecaD(capuz, cabeca, 2.45);

  // Máscara esculpida, como a do pôster: malha fina recortada no contorno, curva como a do Ferro, com o rosto em
  // relevo (sobrancelha franzida, olhos fundos, nariz, maçãs, lábios e queixo). Uma borda de aço cobre o recorte;
  // os furos dos olhos, as fendas acesas e a da boca são decalques colados na superfície.
  const mascaraD = new THREE.Group();
  mascaraD.position.set(0, 0.62, 0.72);
  const contornoD = [[0, 0.52], [0.32, 0.52], [0.52, 0.47], [0.6, 0.31], [0.6, 0.0], [0.55, -0.2], [0.42, -0.4], [0.22, -0.52], [0, -0.55]];
  const ladosD = [...contornoD, ...contornoD.slice(1, -1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y));
  const formaD = new THREE.Shape();
  formaD.moveTo(ladosD[0].x, ladosD[0].y);
  formaD.splineThru(ladosD.slice(1).concat([ladosD[0]]));
  const beiraD = formaD.getSpacedPoints(200).slice(0, -1);
  const dentroD = (x, y) => {
    let d = false;
    for (let i = 0, j = beiraD.length - 1; i < beiraD.length; j = i++) {
      const a = beiraD[i], b = beiraD[j];
      if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) d = !d;
    }
    return d;
  };
  // Relevo do rosto: soma de morros suaves
  const { smoothstep } = THREE.MathUtils;
  const morro = (x, y, cx, cy, rx, ry, h) => h * Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2));
  const aoSegmento = (x, y, x1, y1, x2, y2) => {
    const dx = x2 - x1, dy = y2 - y1;
    const t = THREE.MathUtils.clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
  };
  function relevoD(x, y) {
    const ax = Math.abs(x);
    let h = 0;
    h += 0.055 * Math.exp(-((aoSegmento(ax, y, 0.04, 0.205, 0.46, 0.29) / 0.045) ** 2)); // sobrancelha franzida
    h -= morro(ax, y - (ax - 0.26) * 0.2, 0.26, 0.15, 0.16, 0.055, 0.06); // olhos fundos, a ponta de dentro mais baixa
    const desce = 1 - smoothstep(y, -0.1, 0.24); // o nariz alarga e sobe para baixo
    const naso = smoothstep(y, -0.17, -0.09) * (1 - smoothstep(y, 0.2, 0.27));
    h += 0.07 * (0.35 + 0.65 * desce) * naso * Math.exp(-((x / (0.035 + 0.035 * desce)) ** 2));
    h += morro(ax, y, 0.37, -0.02, 0.13, 0.09, 0.035); // maçãs
    h -= morro(ax, y, 0.33, -0.24, 0.1, 0.1, 0.02); // o afundado embaixo delas
    h += morro(x, y, 0, -0.265, 0.15, 0.028, 0.022); // lábio de cima
    h += morro(x, y, 0, -0.335, 0.13, 0.03, 0.026); // lábio de baixo
    h -= morro(x, y, 0, -0.3, 0.16, 0.009, 0.018); // fenda entre eles
    h += morro(x, y, 0, -0.46, 0.12, 0.07, 0.02); // queixo
    h += morro(x, y, 0, 0.42, 0.35, 0.12, 0.015); // testa
    return h;
  }
  const Z_ROSTO = 0.06;
  const zRosto = (x, y) => Z_ROSTO + naFace(x, y) + relevoD(x, y);
  const rostoGeo = new THREE.PlaneGeometry(1.36, 1.2, 150, 132).translate(0, -0.015, 0);
  {
    const pos = rostoGeo.attributes.position;
    const idx = rostoGeo.index.array, fica = [];
    for (let t = 0; t < idx.length; t += 3) {
      let cx = 0, cy = 0;
      for (let k = 0; k < 3; k++) { cx += pos.getX(idx[t + k]); cy += pos.getY(idx[t + k]); }
      if (dentroD(cx / 3, cy / 3)) fica.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    rostoGeo.setIndex(fica);
    for (let i = 0; i < pos.count; i++) pos.setZ(i, zRosto(pos.getX(i), pos.getY(i)));
    rostoGeo.computeVertexNormals();
  }
  mascaraD.add(new THREE.Mesh(rostoGeo, aco));
  // Borda: tubo de aço pela beira, cobrindo o recorte e dando espessura vista de lado
  mascaraD.add(new THREE.Mesh(new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(beiraD.map((p) => new THREE.Vector3(p.x * 0.985, p.y * 0.985, zRosto(p.x * 0.985, p.y * 0.985) - 0.01)), true),
    240, 0.024, 10, true,
  ), aco));
  // Decalque colado no rosto: polígono no plano da máscara, cada vértice na altura do relevo (+ `sobe`)
  // O furo fica reto por cima da órbita côncava: não grava profundidade e desenha antes das fendas acesas, que
  // assim aparecem por cima dele (`ordem`)
  function decalque(pts, mat, sobe, pai = mascaraD, dy = 0, ordem = 0) {
    const geo = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))));
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, zRosto(pos.getX(i), pos.getY(i)) + sobe);
    geo.translate(0, -dy, 0); // `dy`: o pai já está nessa altura (olhos)
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = ordem;
    pai.add(m);
  }
  const furoD = new THREE.MeshBasicMaterial({ color: '#030504', depthWrite: false });
  const espelhoD = (pts) => pts.map(([x, y]) => [-x, y]).reverse();
  const nosDois = (pts, ...resto) => [pts, espelhoD(pts)].forEach((p) => decalque(p, ...resto));
  nosDois([[0.1, 0.1], [0.41, 0.15], [0.41, 0.205], [0.11, 0.155]], furoD, 0.003, mascaraD, 0, 1); // furo dos olhos
  decalque([[-0.15, -0.297], [0.15, -0.297], [0.13, -0.307], [-0.13, -0.307]], furoD, 0.004, mascaraD, 0, 1); // fenda da boca
  // Olhos acesos: fendas finas dentro dos furos (no grupo `olhosD`, centrado na linha dos olhos, para piscar)
  const LINHA_OLHOS = 0.155;
  const olhosD = new THREE.Group();
  olhosD.position.y = LINHA_OLHOS;
  mascaraD.add(olhosD);
  nosDois([[0.13, 0.12], [0.38, 0.16], [0.38, 0.185], [0.14, 0.145]], luz, 0.006, olhosD, LINHA_OLHOS, 2);
  const olhosDBrilho = brilhoDestino(0.6);
  olhosDBrilho.scale.set(1.5, 0.42, 1);
  olhosDBrilho.position.set(0, 0, Z_ROSTO + 0.06);
  olhosD.add(olhosDBrilho);
  // Rebites pela beira
  const rebiteGeo = new THREE.SphereGeometry(0.018, 12, 8);
  beiraD.forEach((p, i) => {
    if (i % 14) return;
    const x = p.x * 0.9, y = p.y * 0.9;
    const r = new THREE.Mesh(rebiteGeo, aco);
    r.position.set(x, y, zRosto(x, y));
    mascaraD.add(r);
  });
  const pMascaraD = pecaD(mascaraD, cabeca, 3.0);

  // Feitiço: círculo de runas no chão (dois anéis girando em sentidos opostos), coluna de energia, centelhas que
  // sobem em espiral e uma luz verde por baixo. `fe.v` (0..1) controla a força de tudo.
  const fe = { v: 0 };
  const runasAr = { v: 0 }; // força dos anéis de runas no ar (entram e saem um pouco depois do resto)
  const texRunas = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const g = c.getContext('2d');
    g.translate(256, 256);
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    const aro = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); };
    aro(246, 5); aro(226, 2); aro(168, 3); aro(150, 1.5);
    // Hexagrama no miolo
    g.lineWidth = 3;
    [0, Math.PI].forEach((giro) => {
      g.beginPath();
      for (let i = 0; i <= 3; i++) { const a = giro + (i * Math.PI * 2) / 3 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 150, Math.sin(a) * 150); }
      g.stroke();
    });
    // Runas entre os aros de fora: traços sorteados com semente fixa
    let semente = 7;
    const sorte = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
    g.lineWidth = 3.5;
    for (let i = 0; i < 24; i++) {
      g.save();
      g.rotate((i / 24) * Math.PI * 2);
      g.translate(0, -197);
      g.beginPath();
      g.moveTo(0, -13); g.lineTo(0, 13);
      for (let k = 0; k < 2; k++) {
        const y = (sorte() - 0.5) * 20, d = sorte() < 0.5 ? -1 : 1;
        g.moveTo(0, y); g.lineTo(d * 9, y + (sorte() - 0.5) * 16);
      }
      g.stroke();
      g.restore();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const matRunas = (op) => new THREE.MeshBasicMaterial({ map: texRunas, color: COR_DESTINO, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const circulo = new THREE.Group();
  circulo.position.y = -1.5;
  circulo.rotation.x = -Math.PI / 2;
  circulo.visible = false;
  const runasFora = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), matRunas(0.9));
  const runasDentro = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.9), matRunas(0.6));
  runasDentro.rotation.z = 0.4;
  circulo.add(runasFora, runasDentro);
  robo.add(circulo);
  // Dois anéis de runas flutuando no ar em volta dele, inclinados e girando em sentidos opostos
  const texFaixa = (() => {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 96;
    const g = c.getContext('2d');
    g.strokeStyle = '#fff';
    g.lineCap = 'round';
    g.lineWidth = 2;
    [10, 86].forEach((y) => { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); });
    let semente = 31;
    const sorte = () => ((semente = (semente * 16807) % 2147483647) / 2147483647);
    g.lineWidth = 4;
    for (let i = 0; i < 26; i++) {
      const x = 20 + i * 39.4;
      g.beginPath();
      g.moveTo(x, 28); g.lineTo(x, 68);
      for (let k = 0; k < 2 + (sorte() < 0.4 ? 1 : 0); k++) {
        const y = 30 + sorte() * 36, d = sorte() < 0.5 ? -1 : 1;
        g.moveTo(x, y); g.lineTo(x + d * 13, y + (sorte() - 0.5) * 26);
      }
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = 2;
    return tex;
  })();
  const faixasRunas = [[0.75, 0.18, 1.55], [-0.55, -0.14, 1.75]].map(([y, inclina, raio]) => {
    const eixo = new THREE.Group();
    eixo.position.y = y;
    eixo.rotation.set(inclina, 0, inclina * 0.6);
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(raio, raio, 0.3, 72, 1, true),
      new THREE.MeshBasicMaterial({ map: texFaixa, color: COR_DESTINO, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
    );
    eixo.add(m);
    eixo.visible = false;
    robo.add(eixo);
    return { eixo, m };
  });
  const texColuna = (() => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 128, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0.9)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    g.globalCompositeOperation = 'destination-out'; // faixas mais fracas, para a energia "correr"
    for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + Math.random() * 0.4})`; g.fillRect(Math.random() * 128, 0, 4 + Math.random() * 10, 128); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.x = 3;
    return tex;
  })();
  const coluna = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.25, 3.8, 48, 1, true).translate(0, 1.9, 0),
    new THREE.MeshBasicMaterial({ map: texColuna, color: COR_DESTINO, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
  );
  coluna.position.y = -1.5;
  coluna.scale.y = 0.001;
  coluna.visible = false;
  robo.add(coluna);
  const CENTELHAS = 90;
  const cPos = new Float32Array(CENTELHAS * 3);
  const rnd0 = (a, b) => a + Math.random() * (b - a);
  const centelhasDados = Array.from({ length: CENTELHAS }, () => ({ a: rnd0(0, Math.PI * 2), r: rnd0(0.5, 1.2), y: rnd0(-1.5, 2.2), v: rnd0(0.8, 2), w: rnd0(0.6, 1.6) }));
  const centelhasGeo = new THREE.BufferGeometry();
  centelhasGeo.setAttribute('position', new THREE.BufferAttribute(cPos, 3));
  const centelhas = new THREE.Points(centelhasGeo, new THREE.PointsMaterial({ size: 0.1, map: brilhoTex, color: '#B6FFCD', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  centelhas.frustumCulled = false;
  centelhas.visible = false;
  robo.add(centelhas);
  const luzFeitico = new THREE.PointLight('#4BFF7A', 0, 6, 1.5);
  luzFeitico.position.set(0, -1.1, 1.3);
  robo.add(luzFeitico);
  function atualizarFeitico(dt, t) {
    const v = fe.v;
    const ligado = v > 0.002;
    circulo.visible = coluna.visible = centelhas.visible = ligado;
    faixasRunas.forEach((f) => { f.eixo.visible = ligado && runasAr.v > 0.002; });
    luzFeitico.intensity = Math.max(v * 9, destino ? 1.3 : 0); // de Destino, um verde fraco por baixo (luz de cinema)
    if (!ligado) return;
    faixasRunas.forEach((f, i) => {
      f.m.rotation.y += dt * (i ? -0.9 : 0.7);
      f.m.material.opacity = runasAr.v * (0.7 + Math.sin(t * 7 + i * 2) * 0.15);
      f.eixo.scale.set(0.85 + runasAr.v * 0.15, 1, 0.85 + runasAr.v * 0.15);
    });
    runasFora.rotation.z += dt * 0.6;
    runasDentro.rotation.z -= dt * 1.1;
    runasFora.material.opacity = v * (0.75 + Math.sin(t * 9) * 0.15);
    runasDentro.material.opacity = v * 0.6;
    coluna.material.opacity = v * 0.38 * (0.85 + Math.random() * 0.3);
    texColuna.offset.x -= dt * 0.25;
    centelhas.material.opacity = v;
    centelhasDados.forEach((c, i) => {
      c.y += c.v * dt;
      c.a += c.w * dt;
      if (c.y > 2.2) { c.y = -1.5; c.r = rnd0(0.5, 1.2); }
      const r = c.r * (1 - (c.y + 1.5) / 9);
      cPos[i * 3] = Math.cos(c.a) * r; cPos[i * 3 + 1] = c.y; cPos[i * 3 + 2] = Math.sin(c.a) * r;
    });
    centelhasGeo.attributes.position.needsUpdate = true;
  }
  // A capa ondula: empurra cada vértice para fora conforme a altura (preso em cima, solto embaixo)
  function ondularCapa(t) {
    const pos = capaGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = capaBase[i * 3], y = capaBase[i * 3 + 1], z = capaBase[i * 3 + 2];
      const solto = Math.min(1, -y / 1.6);
      const k = 1 + solto * (0.04 * Math.sin(t * 2.2 + y * 3 + Math.atan2(x, z) * 3) + 0.03);
      pos.setXYZ(i, x * k, y, z * k);
    }
    pos.needsUpdate = true;
  }

  // ---------- Jatos de voo (robô da Carreira de armadura): saem das mãos e de baixo do corpo ----------
  // Cone aberto com um degradê (forte no bocal, some na ponta), um cone branco mais curto dentro e o brilho do bocal.
  // Só aparecem com a armadura e o propulsor ligado (`setVoo`); o robô do topo nunca voa, então nunca mostra.
  const texJato = (() => {
    const c = document.createElement('canvas');
    c.width = 4; c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 128, 0, 0); // embaixo da textura = bocal
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const jatos = [];
  function jato(pai, y, raio, comp) {
    const g = new THREE.Group();
    g.position.y = y;
    const cone = (r, h, cor, op) => {
      // Ponta para baixo, boca larga no bocal (y = 0)
      const geo = new THREE.ConeGeometry(r, h, 24, 1, true).rotateX(Math.PI).translate(0, -h / 2, 0);
      return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texJato, color: cor, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    };
    const fora = cone(raio, comp, '#6FD3FF', 0.85);
    const dentro = cone(raio * 0.45, comp * 0.55, '#FFFFFF', 1);
    const bocal = brilhoArc(0.8);
    bocal.scale.setScalar(raio * 6);
    const chama = new THREE.Group(); // só a chama estica; o brilho do bocal fica redondo
    chama.add(fora, dentro);
    g.add(chama, bocal);
    g.visible = false;
    pai.add(g);
    jatos.push({ g, chama, fora, bocal });
  }
  [bracoE, bracoD].forEach((g) => jato(g.userData.luva, -0.13, 0.075, 0.5));
  jato(corpo, -1.08, 0.2, 0.95);

  // ---------- Efeitos do voo: jato, rastro e faíscas (no espaço do mundo) ----------
  const RASTRO = 30;
  const corRastro = new Float32Array(RASTRO * 3);
  const quente = new THREE.Color('#FFB066'), frio = new THREE.Color('#BFF1FF'), tmpCor = new THREE.Color();
  for (let i = 0; i < RASTRO; i++) {
    const f = (1 - i / RASTRO) ** 1.6;
    tmpCor.copy(frio).lerp(quente, Math.min(1, i / (RASTRO * 0.45))).multiplyScalar(f);
    corRastro.set([tmpCor.r, tmpCor.g, tmpCor.b], i * 3);
  }
  const efeitos = new THREE.Group();
  cena.add(efeitos);
  pecas.forEach((p) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RASTRO * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(corRastro, 3));
    const rastro = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.22, map: brilhoTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    rastro.frustumCulled = false;
    rastro.visible = false;
    const chama = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: '#DFF8FF', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: '#FF8A3D', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    chama.visible = halo.visible = false;
    efeitos.add(rastro, chama, halo);
    p.fx = { rastro, chama, halo, cheio: false, fixo: null, antes: new THREE.Vector3(), ponto: new THREE.Vector3() };
  });

  // Faíscas: um conjunto só de partículas reaproveitadas
  const FAISCAS = 260;
  const fPos = new Float32Array(FAISCAS * 3), fCor = new Float32Array(FAISCAS * 3);
  const fVel = new Float32Array(FAISCAS * 3), fVida = new Float32Array(FAISCAS), fVidaMax = new Float32Array(FAISCAS);
  const fVerde = new Uint8Array(FAISCAS); // 1 = faísca de magia (verde), 0 = de metal (laranja)
  let proxFaisca = 0;
  const faiscasGeo = new THREE.BufferGeometry();
  faiscasGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  faiscasGeo.setAttribute('color', new THREE.BufferAttribute(fCor, 3));
  const faiscas = new THREE.Points(faiscasGeo, new THREE.PointsMaterial({ size: 0.09, map: brilhoTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  faiscas.frustumCulled = false;
  faiscas.visible = false;
  efeitos.add(faiscas);
  const centroRobo = new THREE.Vector3();
  function soltarFaiscas(ponto, n = 22, forca = 1, verde = false) {
    flutua.getWorldPosition(centroRobo);
    faiscas.visible = true;
    for (let k = 0; k < n; k++) {
      const i = proxFaisca;
      proxFaisca = (proxFaisca + 1) % FAISCAS;
      const d = new THREE.Vector3().subVectors(ponto, centroRobo).normalize().multiplyScalar(0.8)
        .add(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.3).multiplyScalar(1.6)).normalize()
        .multiplyScalar((1.5 + Math.random() * 2.5) * forca);
      fPos.set([ponto.x, ponto.y, ponto.z], i * 3);
      fVel.set([d.x, d.y, d.z], i * 3);
      fVidaMax[i] = fVida[i] = 0.3 + Math.random() * 0.45;
      fVerde[i] = verde ? 1 : 0;
    }
  }
  // Brilho rápido no ponto do encaixe
  const lampejos = Array.from({ length: 6 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: '#FFE2B0', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.visible = false;
    efeitos.add(s);
    return s;
  });
  let proxLampejo = 0;
  function lampejo(ponto, tamanho = 0.9, cor = '#FFE2B0') {
    const s = lampejos[proxLampejo];
    proxLampejo = (proxLampejo + 1) % lampejos.length;
    s.position.copy(ponto);
    s.material.color.set(cor);
    s.visible = true;
    gsap.fromTo(s.material, { opacity: 0.9 }, { opacity: 0, duration: 0.45, ease: 'power2.out', overwrite: true, onComplete: () => { s.visible = false; } });
    gsap.fromTo(s.scale, { x: tamanho * 0.17, y: tamanho * 0.17 }, { x: tamanho, y: tamanho, duration: 0.45, ease: 'expo.out', overwrite: true });
  }

  // Tamanho
  // O canvas tem uma folga acima (--folga no CSS) para o brilho da antena não ser cortado quando o robô flutua.
  // A câmera desenha o mesmo enquadramento de antes e só estende a imagem para cima: o robô não muda de tamanho nem de lugar.
  let folga = 0;
  const area = canvas.parentElement; // a caixa do robô na página (o quadro "base" da câmera)
  let expandido = false, chaveQuadro = '', rectArea = null;
  const tremor = { v: 0 }; // tranco da câmera nos disparos (só com o canvas na tela inteira)
  // Na chamada da armadura o canvas cobre a janela (classe `robo--tela`); a câmera estende a imagem para todos os
  // lados com setViewOffset, então o robô continua do mesmo tamanho e no mesmo lugar, mesmo se a página rolar.
  function enquadrar() {
    const r = area.getBoundingClientRect();
    rectArea = r;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    const jx = tremor.v ? (Math.random() - 0.5) * 18 * tremor.v : 0, jy = tremor.v ? (Math.random() - 0.5) * 12 * tremor.v : 0;
    const chave = `${r.left}|${r.top}|${r.width}|${r.height}|${jx}|${jy}|${W}|${H}`;
    if (chave === chaveQuadro || !W || !H || !r.width || !r.height) return;
    if (!chaveQuadro.endsWith(`|${W}|${H}`)) renderer.setSize(W, H, false);
    chaveQuadro = chave;
    camera.aspect = r.width / r.height;
    camera.position.z = r.width / r.height < 0.75 ? 11.5 : 9;
    camera.setViewOffset(r.width, r.height, -r.left + jx, -r.top + jy, W, H);
    camera.updateProjectionMatrix();
  }
  function expandir(on) {
    if (expandido === on) return;
    expandido = on;
    canvas.classList.toggle('robo--tela', on);
    chaveQuadro = '';
    // De volta à caixa, rastros que sobraram ficariam congelados no quadro: some com eles
    if (!on) pecas.forEach(({ fx }) => { fx.rastro.visible = fx.chama.visible = fx.halo.visible = false; });
    redimensionar();
  }
  function redimensionar() {
    if (expandido) return enquadrar();
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    folga = parseFloat(getComputedStyle(canvas).getPropertyValue('--folga')) || 0;
    const base = Math.max(1, h - folga);
    renderer.setSize(w, h, false);
    camera.aspect = w / base;
    camera.position.z = w / base < 0.75 ? 11.5 : 9;
    if (folga) camera.setViewOffset(w, base, 0, -folga, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(redimensionar);
  ro.observe(canvas);
  redimensionar();

  // Olhar
  const alvo = { x: 0, y: 0 };
  const atual = { x: 0, y: 0 };
  const mouse = { x: 0, y: 0, tem: false }; // último ponto do cursor na janela (mira dos disparos)
  function onMove(e) {
    if (e.pointerType === 'mouse') Object.assign(mouse, { x: e.clientX, y: e.clientY, tem: true });
    const r = canvas.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.35;
    if (seguirMouse) {
      alvo.x = THREE.MathUtils.clamp((e.clientX - cx) / (innerWidth * 0.5), -1, 1);
      alvo.y = THREE.MathUtils.clamp((e.clientY - cy) / (innerHeight * 0.5), -1, 1);
    }
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  }
  addEventListener('pointermove', onMove, { passive: true });

  const ray = new THREE.Raycaster();
  const ponteiro = new THREE.Vector2(9, 9);
  let dentro = false;
  let passando = false;
  canvas.addEventListener('click', () => {
    if (passando) clicar();
  });
  // Com o canvas na tela inteira (disparo em andamento) ele não recebe clique: confere o acerto no robô à mão,
  // para dar para clicar seguido enquanto ele atira
  function cliqueNaTela(e) {
    // e.target === canvas: o clique que começou o disparo (o canvas acabou de expandir) já foi contado
    if (!expandido || e.target === canvas || tlTroca?.isActive()) return;
    const r = canvas.getBoundingClientRect();
    ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ponteiro, camera);
    if (ray.intersectObject(flutua, true).length) clicar();
  }
  addEventListener('click', cliqueNaTela);

  // Estados
  const onda = { z: 0 };
  let feliz = false;
  let falando = false;
  let piscaAte = 0;
  let proximaPiscada = 1.5;

  function setFeliz(v) {
    feliz = v;
    olhosNormais.forEach((o) => (o.visible = !v));
    olhosFelizes.forEach((o) => (o.visible = v));
  }

  function acenar() {
    gsap.killTweensOf(onda);
    return gsap.timeline()
      .to(onda, { z: 2.5, duration: 0.45, ease: 'back.out(2)' })
      .to(onda, { z: 2.05, duration: 0.18, ease: 'sine.inOut', repeat: 3, yoyo: true })
      .to(onda, { z: 0, duration: 0.6, ease: 'power3.inOut' });
  }

  let timerFala;
  function falar(ms = 2200) {
    falando = true;
    boca.visible = true;
    clearTimeout(timerFala);
    timerFala = setTimeout(() => { falando = false; boca.visible = false; }, ms);
  }

  function clicar() {
    setFeliz(true);
    if (!armadura && !destino) acenar(); // de traje a mão direita pode estar mirando
    falar(1800);
    gsap.fromTo(cabeca.rotation, { z: 0 }, { z: 0.12, duration: 0.25, yoyo: true, repeat: 1, ease: 'sine.inOut' });
    setTimeout(() => setFeliz(false), 1900);
    aoClicar?.();
  }

  // Cor das luzes: o domínio (ouro) vence o traje (azul do reator ou verde do Destino), que vence o normal (lilás)
  const RECORTE = recorte.color.clone();
  const RECORTE_OURO = new THREE.Color(0.95, 0.6, 0.2);
  const RECORTE_ARMADURA = new THREE.Color('#FF7A45');
  const RECORTE_DESTINO = new THREE.Color('#2FD566');
  // Luz de cinema do Destino: a chave baixa, o recorte verde por trás fica forte e o contra-recorte vira verde-escuro
  const LUZ_NORMAL = { chave: chave.intensity, recorte: recorte.intensity, recorte2: recorte2.intensity, cor2: recorte2.color.clone() };
  const LUZ_DESTINO = { chave: 1.1, recorte: 5, recorte2: 2.4, cor2: new THREE.Color('#0F7A35') };
  let dominio = false, armadura = false, destino = false;
  function pintarLuzes(dur = 0.8) {
    const cor = dominio ? COR_OURO : armadura ? COR_ARC : destino ? COR_DESTINO : COR_OLHO;
    const rec = dominio ? RECORTE_OURO : armadura ? RECORTE_ARMADURA : destino ? RECORTE_DESTINO : RECORTE;
    corLuzes.forEach((c) => gsap.to(c, { r: cor.r, g: cor.g, b: cor.b, duration: dur, overwrite: true }));
    gsap.to(recorte.color, { r: rec.r, g: rec.g, b: rec.b, duration: dur, overwrite: true });
    const l = destino && !dominio ? LUZ_DESTINO : LUZ_NORMAL;
    gsap.to(chave, { intensity: l.chave, duration: dur, overwrite: true });
    gsap.to(recorte, { intensity: l.recorte, duration: dur, overwrite: true });
    gsap.to(recorte2, { intensity: l.recorte2, duration: dur, overwrite: true });
    gsap.to(recorte2.color, { r: l.cor2.r, g: l.cor2.g, b: l.cor2.b, duration: dur, overwrite: true });
  }

  function setDominio(on) {
    dominio = on;
    pintarLuzes();
    setFeliz(false);
  }

  // ---------- Chamada da armadura ----------
  // Durante a chamada o canvas cobre a janela inteira (`expandir`) para as peças cruzarem o site; a câmera continua
  // enquadrando o robô no mesmo lugar. Cada peça voa por uma curva de Bézier no espaço do mundo, cujo fim é
  // recalculado a cada quadro (o robô flutua e mexe os braços enquanto elas chegam).
  let tlTroca = null; // troca de traje em andamento (armadura do Ferro ou feitiço do Destino)
  const pose = { bracos: 0, cima: 0 }; // braços abertos e olhar para cima, chamando a armadura
  const tranco = () => gsap.fromTo(robo.position, { y: -0.05 }, { y: 0, duration: 0.35, ease: 'power2.out', overwrite: 'auto' });
  const voltarPraCasa = (p) => { p.obj.position.copy(p.casa); p.obj.rotation.copy(p.casaRot); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  // Bordas da janela no plano do robô, em unidades do mundo (o centro do quadro do robô é x = 0)
  function bordas() {
    const r = area.getBoundingClientRect();
    const porUnidade = r.height / (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const cx = r.left + r.width / 2;
    return { esq: -cx / porUnidade, dir: (document.documentElement.clientWidth - cx) / porUnidade };
  }
  function pontoLonge(p, b) {
    if (p.origem === 'lado') {
      const lado = p.lado || (Math.random() < 0.5 ? -1 : 1);
      return new THREE.Vector3(lado < 0 ? b.esq - rnd(1.5, 3) : b.dir + rnd(1.5, 3), rnd(-1.5, 2.5), rnd(-2, 0.5));
    }
    return new THREE.Vector3(rnd(-7, 7) + p.lado * 3, rnd(2.5, 6), rnd(-34, -24));
  }
  function decolar(p, modo, b) {
    p.voo = {
      modo,
      longe: pontoLonge(p, b),
      curva: p.origem === 'lado' ? new THREE.Vector3(0, rnd(1.5, 3), rnd(-0.5, 1)) : new THREE.Vector3(rnd(-3, 3), rnd(-1, 2), rnd(4, 8)),
      chegaW: p.chega.clone().normalize().multiplyScalar(1.5),
    };
    p.prog.t = 0;
    p.obj.visible = true;
    const fx = p.fx;
    fx.cheio = false;
    fx.fixo = null;
    fx.rastro.material.opacity = 1;
    fx.rastro.visible = fx.chama.visible = fx.halo.visible = true;
  }

  const casaW = new THREE.Vector3(), P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), P3 = new THREE.Vector3();
  const tmpV = new THREE.Vector3(), dirV = new THREE.Vector3();
  function bezier(t, out) {
    const u = 1 - t;
    return out.set(0, 0, 0).addScaledVector(P0, u * u * u).addScaledVector(P1, 3 * u * u * t).addScaledVector(P2, 3 * u * t * t).addScaledVector(P3, t * t * t);
  }
  // Põe a peça no ponto da curva e devolve esse ponto (no mundo) em `out`
  function posicionarVoo(p, out) {
    const v = p.voo, t = p.prog.t;
    p.pai.localToWorld(casaW.copy(p.casa));
    if (v.modo === 'chega') {
      P0.copy(v.longe);
      P1.copy(v.longe).lerp(casaW, 0.35).add(v.curva);
      P2.copy(casaW).add(v.chegaW);
      P3.copy(casaW);
    } else {
      P0.copy(casaW);
      P1.copy(casaW).addScaledVector(v.chegaW, 1.2);
      P2.copy(v.longe).lerp(casaW, 0.4).add(v.curva);
      P3.copy(v.longe);
    }
    bezier(t, out);
    p.obj.position.copy(p.pai.worldToLocal(tmpV.copy(out)));
    const resto = v.modo === 'chega' ? 1 - t : t;
    p.obj.rotation.set(p.casaRot.x + p.giro[0] * resto, p.casaRot.y + p.giro[1] * resto, p.casaRot.z + p.giro[2] * resto);
    return out;
  }

  // Rastro (anda uma posição por quadro), jato atrás do movimento; depois do pouso o rastro some aos poucos
  function atualizarFx(p, ponto, dt) {
    const fx = p.fx;
    if (!fx.rastro.visible) return;
    if (!p.voo) ponto = fx.fixo || p.obj.getWorldPosition(ponto);
    const arr = fx.rastro.geometry.attributes.position.array;
    if (!fx.cheio) {
      for (let i = 0; i < RASTRO; i++) arr.set([ponto.x, ponto.y, ponto.z], i * 3);
      fx.antes.copy(ponto);
      fx.cheio = true;
    }
    arr.copyWithin(3, 0, (RASTRO - 1) * 3);
    arr[0] = ponto.x; arr[1] = ponto.y; arr[2] = ponto.z;
    fx.rastro.geometry.attributes.position.needsUpdate = true;
    if (p.voo) {
      dirV.subVectors(ponto, fx.antes);
      if (dirV.lengthSq() > 1e-8) dirV.normalize();
      const pisca = 0.8 + Math.random() * 0.4;
      fx.chama.position.copy(ponto).addScaledVector(dirV, -0.14);
      fx.chama.scale.setScalar(0.3 * pisca);
      fx.halo.position.copy(ponto).addScaledVector(dirV, -0.2);
      fx.halo.scale.setScalar(0.6 * pisca);
    } else {
      fx.chama.visible = fx.halo.visible = false;
      fx.rastro.material.opacity -= dt * 2.5;
      if (fx.rastro.material.opacity <= 0) fx.rastro.visible = false;
    }
    fx.antes.copy(ponto);
  }

  function atualizarFaiscas(dt) {
    if (!faiscas.visible) return;
    let vivas = 0;
    for (let i = 0; i < FAISCAS; i++) {
      const j = i * 3;
      if (fVida[i] <= 0) { fCor[j] = fCor[j + 1] = fCor[j + 2] = 0; continue; }
      vivas++;
      fVida[i] -= dt;
      fVel[j + 1] -= 5 * dt;
      const atrito = 1 - 1.5 * dt;
      for (let e = 0; e < 3; e++) { fVel[j + e] *= atrito; fPos[j + e] += fVel[j + e] * dt; }
      const k = Math.max(0, fVida[i] / fVidaMax[i]);
      if (fVerde[i]) { fCor[j] = k * k * 0.35; fCor[j + 1] = k; fCor[j + 2] = k * (0.35 + 0.25 * k); }
      else { fCor[j] = k; fCor[j + 1] = k * (0.45 + 0.45 * k); fCor[j + 2] = k * k * 0.3; }
    }
    faiscasGeo.attributes.position.needsUpdate = true;
    faiscasGeo.attributes.color.needsUpdate = true;
    if (!vivas) faiscas.visible = false;
  }

  let ultimoEncaixe = 0;
  function pousar(p, aoEncaixar) {
    p.voo = null;
    voltarPraCasa(p);
    const ponto = p.obj.getWorldPosition(new THREE.Vector3());
    soltarFaiscas(ponto);
    lampejo(ponto);
    tranco();
    // Peças que chegam juntas (as dos dois lados) tocam um som só
    const agora = performance.now();
    if (agora - ultimoEncaixe > 60) aoEncaixar?.();
    ultimoEncaixe = agora;
  }
  function soltar(p) {
    p.fx.fixo = p.obj.getWorldPosition(new THREE.Vector3());
    p.voo = null;
    p.obj.visible = false;
    voltarPraCasa(p);
  }

  function setArmadura(on, { aoEncaixar, aoReator, instantaneo = reduzido } = {}) {
    if (on === armadura) return Promise.resolve();
    armadura = on;
    tlTroca?.kill();
    pararDisparos();
    if (instantaneo) {
      pecas.forEach((p) => {
        p.voo = null;
        voltarPraCasa(p);
        p.obj.visible = on;
        p.fx.rastro.visible = p.fx.chama.visible = p.fx.halo.visible = false;
      });
      reator.visible = on;
      reator.scale.setScalar(1);
      antena.scale.setScalar(on ? 0.001 : 1);
      olhos.visible = visor.visible = !on;
      olhosArm.scale.y = 1;
      pose.bracos = pose.cima = 0;
      expandir(false);
      pintarLuzes(0);
      return Promise.resolve();
    }
    expandir(true);
    const b = bordas();
    const tl = gsap.timeline();
    tlTroca = tl;
    let fim;
    if (on) {
      // O robô abre os braços, olha para cima e o peito pulsa: chamando a armadura
      tl.to(pose, { bracos: 1, cima: 1, duration: 0.7, ease: 'back.out(1.6)' }, 0)
        .to(antena.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.4, ease: 'back.in(2)' }, 0)
        .set(olhosArm.scale, { y: 0.001 }, 0)
        .fromTo(peitoBrilho.scale, { x: 0.6, y: 0.6 }, { x: 1.7, y: 1.7, duration: 0.3, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0.1);
      pecas.forEach((p) => {
        tl.add(() => decolar(p, 'chega', b), p.sai)
          .fromTo(p.prog, { t: 0 }, { t: 1, duration: p.dura, ease: 'power2.inOut', immediateRender: false }, p.sai)
          .add(() => {
            pousar(p, aoEncaixar);
            if (p === pCapacete) olhos.visible = visor.visible = false; // o rosto de baixo fica coberto (o vidro vazaria pela curva do capacete)
          }, p.sai + p.dura);
      });
      // Braços descem depois das peças do tronco; a cabeça abaixa quando a máscara fecha
      tl.to(pose, { bracos: 0, duration: 0.6, ease: 'power2.inOut' }, 3.4)
        .to(pose, { cima: 0, duration: 0.45, ease: 'power2.inOut' }, pMascara.sai + pMascara.dura - 0.35);
      // Máscara fechada: os olhos acendem (já no azul do reator) com uma falha
      const fecha = pMascara.sai + pMascara.dura;
      tl.add(() => pintarLuzes(0.3), fecha + 0.1)
        .to(olhosArm.scale, { y: 1, duration: 0.06 }, fecha + 0.15)
        .to(olhosArm.scale, { y: 0.1, duration: 0.05 }, fecha + 0.25)
        .to(olhosArm.scale, { y: 1, duration: 0.08 }, fecha + 0.33);
      // O reator liga por último, com um clarão
      const liga = fecha + 0.45;
      tl.set(reator, { visible: true }, liga)
        .fromTo(reator.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(3)', immediateRender: false }, liga)
        .add(() => aoReator?.(), liga)
        .set(clarao, { visible: true }, liga)
        .fromTo(clarao.material, { opacity: 0.95 }, { opacity: 0, duration: 0.9, ease: 'power2.out', immediateRender: false }, liga)
        .fromTo(clarao.scale, { x: 0.5, y: 0.5, z: 0.5 }, { x: 5, y: 5, z: 5, duration: 0.9, ease: 'expo.out', immediateRender: false }, liga)
        // Invisível ainda conta no raio do hover: volta pequeno para não "acertar" o robô longe dele
        .add(() => { clarao.visible = false; clarao.scale.setScalar(0.001); }, liga + 0.9);
      fim = liga + 0.95;
    } else {
      tl.add(() => pintarLuzes(0.5), 0)
        .to(reator.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.3, ease: 'back.in(2)' }, 0)
        .set(reator, { visible: false }, 0.3);
      // Saem na ordem contrária da chegada (as dos dois lados juntas), acelerando para longe
      const ordem = [...new Set(pecas.map((p) => p.sai))].sort((x, y) => y - x);
      let ultima = 0;
      pecas.forEach((p) => {
        const sai = 0.25 + ordem.indexOf(p.sai) * 0.16;
        ultima = Math.max(ultima, sai + 1.1);
        tl.add(() => {
          decolar(p, 'sai', b);
          soltarFaiscas(p.obj.getWorldPosition(new THREE.Vector3()), 10, 0.7);
          if (p === pCapacete) olhos.visible = visor.visible = true;
        }, sai)
          .fromTo(p.prog, { t: 0 }, { t: 1, duration: 1.1, ease: 'power2.in', immediateRender: false }, sai)
          .add(() => soltar(p), sai + 1.1);
      });
      tl.to(antena.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(2.5)' }, ultima - 0.6);
      fim = ultima + 0.4;
    }
    tl.add(() => expandir(false), fim);
    return new Promise((ok) => tl.eventCallback('onComplete', ok));
  }

  // ---------- Feitiço do Destino ----------
  // Vestir: o círculo de runas abre no chão, a energia sobe, anéis de runas giram no ar e o robô abre os braços.
  // De baixo para cima, cada peça aparece primeiro como contorno de energia (arame verde) e então vira matéria; o
  // traje inteiro brilha verde enquanto é conjurado. Por último a máscara vem da frente e fecha com um tranco
  // (`aoEncaixar`), os olhos acendem e o feitiço estoura num clarão (`aoAcender`). Tirar: o feitiço volta e cada
  // peça vira contorno de energia e se desfaz, de cima para baixo.
  function mostrarPecaD(p, on) {
    p.obj.visible = on;
    p.obj.scale.copy(on ? p.escala : MINI);
    p.fant.obj.visible = false;
    p.fant.obj.scale.copy(MINI);
    p.fant.mat.opacity = 0;
  }
  // Rosto do robô por baixo da máscara (o crânio branco apareceria na abertura do capuz)
  const mostrarRosto = (on) => { olhos.visible = visor.visible = cranio.visible = on; };
  function setDestino(on, { aoAcender, aoSurgir, aoEncaixar, instantaneo = reduzido } = {}) {
    if (on === destino) return Promise.resolve();
    destino = on;
    tlTroca?.kill();
    pararDisparos();
    gsap.killTweensOf([fe, runasAr]);
    if (instantaneo) {
      pecasD.forEach((p) => { gsap.killTweensOf([p.obj.scale, p.fant.obj.scale, p.fant.mat]); mostrarPecaD(p, on); });
      mascaraD.position.z = 0.72;
      antena.scale.setScalar(on ? 0.001 : 1);
      mostrarRosto(!on);
      olhosD.scale.y = 1;
      matsDestino.forEach((m) => { m.emissiveIntensity = 0; });
      fe.v = runasAr.v = 0;
      pose.bracos = pose.cima = 0;
      expandir(false);
      pintarLuzes(0);
      return Promise.resolve();
    }
    expandir(true);
    const tl = gsap.timeline();
    tlTroca = tl;
    const pontoDe = (p) => { cena.updateMatrixWorld(); return p.obj.getWorldPosition(new THREE.Vector3()); };
    const faiscar = (p, n, tam) => {
      const ponto = pontoDe(p);
      soltarFaiscas(ponto, n, 0.7, true);
      lampejo(ponto, tam, '#B8FFCB');
    };
    const escalaDe = (p, k) => ({ x: p.escala.x * k, y: p.escala.y * k, z: p.escala.z * k });
    let fim;
    if (on) {
      tl.add(() => matsDestino.forEach((m) => { m.emissiveIntensity = 1.6; }), 0)
        .fromTo(circulo.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.8, ease: 'expo.out' }, 0)
        .to(fe, { v: 1, duration: 0.6, ease: 'power2.out' }, 0)
        .to(runasAr, { v: 1, duration: 0.9, ease: 'power2.out' }, 0.3)
        .fromTo(coluna.scale, { y: 0.001 }, { y: 1, duration: 1.1, ease: 'power2.out' }, 0.25)
        .to(pose, { bracos: 1, cima: 0.7, duration: 0.8, ease: 'back.out(1.4)' }, 0.1)
        .to(antena.scale, { x: 0.001, y: 0.001, z: 0.001, duration: 0.4, ease: 'back.in(2)' }, 0.1)
        .set(olhosD.scale, { y: 0.001 }, 0);
      pecasD.forEach((p) => {
        const f = p.fant;
        const mascara = p === pMascaraD;
        const contorno = p.em - (mascara ? 0.65 : 0.5);
        const vira = mascara ? p.em - 0.22 : p.em; // a máscara vira matéria à frente do rosto e vem fechar
        // Contorno de energia: aparece maior e encolhe até o tamanho da peça
        tl.add(() => { f.obj.visible = true; }, contorno)
          .fromTo(f.obj.scale, escalaDe(p, 1.18), { ...escalaDe(p, 1), duration: 0.5, ease: 'power2.out', immediateRender: false }, contorno)
          .fromTo(f.mat, { opacity: 0 }, { opacity: 0.85, duration: 0.3, immediateRender: false }, contorno)
          // Vira matéria: a peça sólida aparece e o contorno some
          .add(() => { p.obj.visible = true; faiscar(p, 16, 1.1); aoSurgir?.(); }, vira)
          .fromTo(p.obj.scale, escalaDe(p, 0.9), { ...escalaDe(p, 1), duration: 0.35, ease: 'back.out(2.5)', immediateRender: false }, vira)
          .to(f.mat, { opacity: 0, duration: 0.4, ease: 'power2.out' }, vira)
          .add(() => { f.obj.visible = false; f.obj.scale.copy(MINI); }, vira + 0.4);
      });
      // A máscara vem da frente e fecha com um tranco: a tela treme e o rosto de baixo some
      const m = pMascaraD;
      tl.fromTo(mascaraD.position, { z: 1.45 }, { z: 0.72, duration: 0.22, ease: 'power3.in', immediateRender: false }, m.em - 0.22)
        .add(() => {
          mostrarRosto(false);
          const ponto = pontoDe(m);
          soltarFaiscas(ponto, 30, 1, true);
          lampejo(ponto, 1.8, '#C8FFD6');
          sacudir(0.6);
          tranco();
          aoEncaixar?.();
        }, m.em);
      const fecha = m.em + 0.3;
      tl.to(pose, { bracos: 0, duration: 0.6, ease: 'power2.inOut' }, 2.6)
        .to(pose, { cima: 0, duration: 0.3, ease: 'power2.out' }, m.em - 0.05)
        // Olhos acendem com uma falha
        .add(() => pintarLuzes(0.3), fecha)
        .to(olhosD.scale, { y: 1, duration: 0.06 }, fecha + 0.05)
        .to(olhosD.scale, { y: 0.1, duration: 0.05 }, fecha + 0.15)
        .to(olhosD.scale, { y: 1, duration: 0.08 }, fecha + 0.23);
      // O feitiço estoura: clarão e onda verde, o círculo abre e some, o traje esfria
      const estoura = fecha + 0.45;
      tl.add(() => {
        cena.updateMatrixWorld();
        const peito = corpo.localToWorld(new THREE.Vector3(0, -0.1, 0.8));
        ondaChoque(peito, 2.4, '#B8FFCB');
        lampejo(peito, 3.2, '#9DFFBA');
        soltarFaiscas(peito, 40, 1.2, true);
        tranco();
        aoAcender?.();
      }, estoura)
        .to(circulo.scale, { x: 1.35, y: 1.35, z: 1.35, duration: 0.7, ease: 'expo.out' }, estoura)
        .to(coluna.scale, { y: 1.6, duration: 0.7, ease: 'power2.out' }, estoura)
        .to(runasAr, { v: 0, duration: 0.5, ease: 'power2.in' }, estoura)
        .to(fe, { v: 0, duration: 0.8, ease: 'power2.in' }, estoura)
        .add(() => matsDestino.forEach((mat) => gsap.to(mat, { emissiveIntensity: 0, duration: 0.9, ease: 'power2.out' })), estoura);
      fim = estoura + 1;
    } else {
      tl.add(() => pintarLuzes(0.5), 0)
        .add(() => matsDestino.forEach((mat) => gsap.to(mat, { emissiveIntensity: 1.4, duration: 0.3 })), 0)
        .fromTo(circulo.scale, { x: 0.001, y: 0.001, z: 0.001 }, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'expo.out' }, 0)
        .fromTo(coluna.scale, { y: 0.001 }, { y: 1, duration: 0.6, ease: 'power2.out' }, 0)
        .to(fe, { v: 1, duration: 0.35 }, 0)
        .to(runasAr, { v: 1, duration: 0.5 }, 0);
      // Desfazem na ordem contrária da chegada (máscara primeiro): viram contorno de energia, crescem e somem
      const ordem = [...pecasD].sort((a, b) => b.em - a.em);
      ordem.forEach((p, i) => {
        const em = 0.3 + i * 0.1;
        const f = p.fant;
        tl.add(() => {
          faiscar(p, 10, 0.8);
          aoSurgir?.();
          mostrarPecaD(p, false);
          f.obj.visible = true;
          f.obj.scale.copy(p.escala);
          f.mat.opacity = 0.85;
          if (p === pMascaraD) mostrarRosto(true);
        }, em)
          .to(f.obj.scale, { ...escalaDe(p, 1.2), duration: 0.45, ease: 'power2.out' }, em)
          .to(f.mat, { opacity: 0, duration: 0.45, ease: 'power2.in' }, em)
          .add(() => { f.obj.visible = false; f.obj.scale.copy(MINI); }, em + 0.45);
      });
      const ultima = 0.3 + ordem.length * 0.1 + 0.35;
      tl.to(antena.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(2.5)' }, ultima - 0.3)
        .to([fe, runasAr], { v: 0, duration: 0.6, ease: 'power2.in' }, ultima)
        .to(coluna.scale, { y: 0.001, duration: 0.6, ease: 'power2.in' }, ultima)
        .add(() => matsDestino.forEach((mat) => { mat.emissiveIntensity = 0; }), ultima);
      fim = ultima + 0.65;
    }
    tl.add(() => expandir(false), fim);
    return new Promise((ok) => tl.eventCallback('onComplete', ok));
  }

  // ---------- Disparos (com a armadura): repulsor, unibeam e mini mísseis ----------
  // Enquanto há disparo o canvas fica na tela inteira, para o raio e os mísseis atravessarem o site.
  // Tudo segue o cursor; no toque (sem cursor) cada disparo sorteia um ponto da tela.
  let timerTela = 0;
  const raios = [], cargas = [];
  function sacudir(forca) {
    tremor.v = Math.max(tremor.v, forca);
    gsap.to(tremor, { v: 0, duration: 0.4, ease: 'power2.out', overwrite: true });
  }
  const planoMira = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5); // z = 0,5: um pouco à frente do robô
  function pontoNaTela(x, y) {
    ray.setFromCamera(new THREE.Vector2((x / canvas.clientWidth) * 2 - 1, -(y / canvas.clientHeight) * 2 + 1), camera);
    return ray.ray.intersectPlane(planoMira, new THREE.Vector3()) || ray.ray.at(9, new THREE.Vector3());
  }
  const semCursor = () => !mouse.tem || matchMedia('(pointer: coarse)').matches;
  function roboNaTela() {
    const c = flutua.getWorldPosition(new THREE.Vector3()).project(camera);
    return { x: (c.x * 0.5 + 0.5) * canvas.clientWidth, y: (-c.y * 0.5 + 0.5) * canvas.clientHeight, raio: area.getBoundingClientRect().height * 0.24 };
  }
  // Cada disparo tem um "alvo": no toque, um ponto sorteado fora do robô; com mouse, o cursor (guardando o último
  // ponto válido para quando o cursor passa por cima do próprio robô)
  function novoAlvo() {
    const s = { ultimo: null, fixo: null, lado: null };
    if (semCursor()) {
      const c = roboNaTela(), W = canvas.clientWidth, H = canvas.clientHeight;
      let x, y, n = 0;
      do { x = rnd(0.08, 0.92) * W; y = rnd(0.15, 0.85) * H; } while (Math.hypot(x - c.x, y - c.y) < c.raio * 1.5 && ++n < 15);
      s.fixo = pontoNaTela(x, y);
    }
    return s;
  }
  function alvoAtual(s) {
    if (s.fixo) return { ponto: s.fixo, real: true };
    const c = roboNaTela();
    if (Math.hypot(mouse.x - c.x, mouse.y - c.y) > c.raio) s.ultimo = pontoNaTela(mouse.x, mouse.y);
    if (s.ultimo) return { ponto: s.ultimo, real: true };
    // Cursor ainda em cima do robô (logo depois do clique): mira o lado aberto da tela, na altura dele
    s.lado ??= pontoNaTela(c.x > canvas.clientWidth / 2 ? canvas.clientWidth * 0.06 : canvas.clientWidth * 0.94, c.y + rnd(-0.4, 0.6) * c.raio);
    return { ponto: s.lado, real: false };
  }

  const aditivo = (cor, op, extra = {}) => new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false, ...extra });
  const spriteAditivo = (cor, op) => new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: cor, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
  const anelGeo = new THREE.TorusGeometry(1, 0.035, 8, 56);
  function descartar(obj) {
    efeitos.remove(obj);
    // A geometria do Sprite é compartilhada por todos os sprites do three: não pode ser descartada
    obj.traverse((o) => { if (o.material) o.material.dispose(); if (o.geometry && !o.isSprite && o.geometry !== anelGeo && o.geometry !== cilindro) o.geometry.dispose(); });
  }

  // Carga: partículas sugadas para o ponto, dois anéis de energia girando e fechando, núcleo que acende e pisca
  const CARGA_ARC = { aneis: ['#8FE3FF', '#FFFFFF'], nucleo: '#E8FDFF', parts: '#BFF4FF' };
  const CARGA_VERDE = { aneis: ['#5CFF8A', '#E9FFF0'], nucleo: '#E9FFF0', parts: '#A8FFC4' };
  function carga(origem, dura, tam, cores = CARGA_ARC) {
    const g = new THREE.Group();
    const aneis = cores.aneis.map((cor) => g.add(new THREE.Mesh(anelGeo, aditivo(cor, 0))).children.at(-1));
    const nucleo = spriteAditivo(cores.nucleo, 0);
    const N = 42;
    const pos = new Float32Array(N * 3);
    const renascer = (p) => Object.assign(p, { d: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-0.5, 0.5)).normalize(), r0: rnd(0.5, 1), vida: 0, max: rnd(0.16, 0.36) });
    const parts = Array.from({ length: N }, () => { const p = renascer({}); p.vida = rnd(0, p.max); return p; });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, map: brilhoTex, color: cores.parts, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
    pts.frustumCulled = false;
    g.add(nucleo, pts);
    g.renderOrder = 10;
    efeitos.add(g);
    const c = { g, t: 0, dura, tam, origem, aneis, nucleo, pts, parts, pos, renascer, fim: false };
    cargas.push(c);
    return c;
  }
  function atualizarCargas(dt) {
    for (let i = cargas.length - 1; i >= 0; i--) {
      const c = cargas[i];
      if (c.fim) { descartar(c.g); cargas.splice(i, 1); continue; }
      c.t += dt;
      const k = Math.min(1, c.t / c.dura);
      c.g.position.copy(c.origem());
      c.g.quaternion.copy(camera.quaternion); // de frente para quem olha
      c.g.scale.setScalar(c.tam);
      c.aneis.forEach((a, j) => {
        a.scale.setScalar(THREE.MathUtils.lerp(j ? 0.75 : 1, 0.2, k * k));
        a.rotation.set(j ? 1.05 : 0.35, j ? -0.55 : 0.6, (j ? -1 : 1) * c.t * (5 + k * 16));
        a.material.opacity = Math.min(1, c.t * 6) * (0.45 + 0.55 * k);
      });
      const pisca = 0.75 + Math.random() * 0.5;
      c.nucleo.scale.setScalar((0.12 + k * 0.6) * pisca);
      c.nucleo.material.opacity = 0.35 + 0.65 * k;
      c.parts.forEach((p, j) => {
        p.vida += dt * (1 + k * 1.5);
        if (p.vida >= p.max) c.renascer(p);
        const f = 1 - p.vida / p.max;
        const r = p.r0 * f * f;
        c.pos[j * 3] = p.d.x * r; c.pos[j * 3 + 1] = p.d.y * r; c.pos[j * 3 + 2] = p.d.z * r;
      });
      c.pts.geometry.attributes.position.needsUpdate = true;
    }
  }
  // Onda de choque no disparo
  function ondaChoque(ponto, tam, cor = '#DFF8FF') {
    const a = new THREE.Mesh(anelGeo, aditivo(cor, 1));
    a.position.copy(ponto);
    a.quaternion.copy(camera.quaternion);
    a.renderOrder = 11;
    efeitos.add(a);
    gsap.timeline({ onComplete: () => descartar(a) })
      .fromTo(a.scale, { x: 0.15 * tam, y: 0.15 * tam, z: 0.15 * tam }, { x: tam, y: tam, z: tam, duration: 0.35, ease: 'expo.out' }, 0)
      .to(a.material, { opacity: 0, duration: 0.35, ease: 'power2.in' }, 0);
  }

  // Raio contínuo: sai de `origem()` e segue o alvo enquanto dura; termina no cursor (com faíscas) ou atravessa a tela
  const cilindro = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true).translate(0, 0.5, 0);
  const EIXO_Y = new THREE.Vector3(0, 1, 0);
  function raio({ origem, alvo, grossura, dura }) {
    const g = new THREE.Group();
    const nucleo = new THREE.Mesh(cilindro, aditivo('#F2FDFF', 1));
    const brilho = new THREE.Mesh(cilindro, aditivo(COR_ARC, 0.35));
    nucleo.frustumCulled = brilho.frustumCulled = false;
    g.add(nucleo, brilho);
    const ponta = spriteAditivo('#CFF6FF', 0.9), boca = spriteAditivo('#E8FDFF', 0.9);
    g.renderOrder = ponta.renderOrder = boca.renderOrder = 9;
    efeitos.add(g, ponta, boca);
    const r = { g, nucleo, brilho, ponta, boca, origem, alvo, grossura, ext: { v: 0 }, k: { v: 1 }, faisca: 0, vivo: true };
    gsap.timeline({ onComplete: () => { r.vivo = false; descartar(g); descartar(ponta); descartar(boca); } })
      .to(r.ext, { v: 1, duration: 0.12, ease: 'power2.out' }, 0)
      .to(r.k, { v: 0, duration: 0.25, ease: 'power2.in' }, dura);
    raios.push(r);
    return r;
  }
  const dirRaio = new THREE.Vector3(), fimRaio = new THREE.Vector3();
  // Relâmpago (magia do Destino): mesmo papel do raio, mas em zigue-zague verde que se refaz várias vezes por segundo
  const SEG_REL = 12;
  function relampago({ origem, alvo, dura }) {
    const g = new THREE.Group();
    const nucleos = [], brilhos = [];
    for (let i = 0; i < SEG_REL; i++) {
      const n = new THREE.Mesh(cilindro, aditivo('#ECFFF1', 1));
      const b = new THREE.Mesh(cilindro, aditivo(COR_DESTINO, 0.4));
      n.frustumCulled = b.frustumCulled = false;
      g.add(n, b);
      nucleos.push(n);
      brilhos.push(b);
    }
    const ponta = spriteAditivo('#BFFFD0', 0.9), boca = spriteAditivo('#E2FFE9', 0.9);
    g.renderOrder = ponta.renderOrder = boca.renderOrder = 9;
    efeitos.add(g, ponta, boca);
    const r = {
      relampago: true, g, nucleos, brilhos, ponta, boca, origem, alvo, grossura: 0.032, ext: { v: 0 }, k: { v: 1 }, faisca: 0, vivo: true,
      desvio: new Float32Array(SEG_REL + 1), refaz: 0, pts: Array.from({ length: SEG_REL + 1 }, () => new THREE.Vector3()),
    };
    gsap.timeline({ onComplete: () => { r.vivo = false; descartar(g); descartar(ponta); descartar(boca); } })
      .to(r.ext, { v: 1, duration: 0.1, ease: 'power2.out' }, 0)
      .to(r.k, { v: 0, duration: 0.25, ease: 'power2.in' }, dura);
    raios.push(r);
    return r;
  }
  const perpRel = new THREE.Vector3(), segRel = new THREE.Vector3();
  function atualizarRelampago(r, dt, de, dir, comp, real) {
    r.refaz -= dt;
    if (r.refaz <= 0) {
      r.refaz = 0.045;
      for (let i = 1; i < SEG_REL; i++) r.desvio[i] = (Math.random() * 2 - 1) * Math.sin((i / SEG_REL) * Math.PI);
    }
    const amp = THREE.MathUtils.clamp(comp * 0.06, 0.05, 0.4);
    perpRel.set(-dir.y, dir.x, 0);
    r.pts.forEach((p, i) => p.copy(de).addScaledVector(dir, (comp * i) / SEG_REL).addScaledVector(perpRel, r.desvio[i] * amp));
    const gr = r.grossura * r.k.v * (0.8 + Math.random() * 0.4);
    for (let i = 0; i < SEG_REL; i++) {
      segRel.subVectors(r.pts[i + 1], r.pts[i]);
      const len = Math.max(0.001, segRel.length());
      segRel.divideScalar(len);
      // Cada trecho passa um pouco das pontas, para a dobra não abrir uma falha
      [[r.nucleos[i], gr], [r.brilhos[i], gr * 3.2]].forEach(([m, e]) => {
        m.position.copy(r.pts[i]).addScaledVector(segRel, -e * 0.5);
        m.quaternion.setFromUnitVectors(EIXO_Y, segRel);
        m.scale.set(e, len + e, e);
      });
    }
    r.boca.position.copy(de);
    r.boca.scale.setScalar(gr * 11);
    fimRaio.copy(r.pts[SEG_REL]);
    r.ponta.visible = real;
    r.ponta.position.copy(fimRaio);
    r.ponta.scale.setScalar(gr * (13 + Math.random() * 6));
    if (real && r.ext.v > 0.95 && r.k.v > 0.3) {
      r.faisca -= dt;
      if (r.faisca <= 0) { r.faisca = 0.05; soltarFaiscas(fimRaio, 5, 0.9, true); }
    }
  }

  function atualizarRaios(dt) {
    for (let i = raios.length - 1; i >= 0; i--) {
      const r = raios[i];
      if (!r.vivo) { raios.splice(i, 1); continue; }
      const de = r.origem();
      if (r.relampago) {
        const a = alvoAtual(r.alvo);
        dirRaio.subVectors(a.ponto, de).setZ(0);
        const comp = (a.real ? dirRaio.length() : 45) * r.ext.v;
        atualizarRelampago(r, dt, de, dirRaio.normalize(), comp, a.real);
        continue;
      }
      const a = alvoAtual(r.alvo);
      // Sem profundidade: um raio que viesse para a câmera engrossaria até cobrir a tela
      dirRaio.subVectors(a.ponto, de).setZ(0);
      const comp = (a.real ? dirRaio.length() : 45) * r.ext.v;
      dirRaio.normalize();
      r.g.position.copy(de);
      r.g.quaternion.setFromUnitVectors(EIXO_Y, dirRaio);
      const gr = r.grossura * r.k.v * (0.85 + Math.random() * 0.3);
      r.nucleo.scale.set(gr, Math.max(0.001, comp), gr);
      r.brilho.scale.set(gr * 2.8, Math.max(0.001, comp), gr * 2.8);
      r.boca.position.copy(de);
      r.boca.scale.setScalar(gr * 9);
      fimRaio.copy(de).addScaledVector(dirRaio, comp);
      r.ponta.visible = a.real;
      r.ponta.position.copy(fimRaio);
      r.ponta.scale.setScalar(gr * (11 + Math.random() * 5));
      if (a.real && r.ext.v > 0.95 && r.k.v > 0.3) {
        r.faisca -= dt;
        if (r.faisca <= 0) { r.faisca = 0.045; soltarFaiscas(fimRaio, 5, 0.9); }
      }
    }
  }

  // Repulsor: o braço do lado do alvo mira (sem nunca passar por trás do corpo), a palma carrega e o raio segue o cursor
  // A mão que atira é sempre a do lado do alvo: se o cursor passa para o outro lado do robô (na carga ou com o raio
  // ligado), ele troca de mão. Assim braço e raio nunca cruzam o corpo nem passam por trás dele.
  const cargaRep = { e: 0, d: 0 }; // brilho extra de cada palma (0..1), lido no loop
  let rep = null; // repulsor em andamento: { s, lado, peso: {v}, carga: {v} }
  function apontar(g, lado, ponto) {
    const d = flutua.worldToLocal(ponto.clone()).sub(g.position).normalize();
    // Não cruza para o outro lado do corpo e sempre aponta um pouco para a frente
    if (d.x * lado < 0.2) d.x = 0.2 * lado;
    if (d.z < 0.4) d.z = 0.4;
    g.userData.mira.q.setFromUnitVectors(g.userData.mao.position.clone().normalize(), d.normalize());
  }
  const ladoDo = (ponto) => (ponto.x < flutua.getWorldPosition(new THREE.Vector3()).x ? -1 : 1);
  const bracoDo = (lado) => (lado < 0 ? bracoE : bracoD);
  function palmaRep() {
    const g = bracoDo(rep?.lado ?? 1);
    const p = g.userData.luva.getWorldPosition(new THREE.Vector3());
    return p.addScaledVector(p.clone().sub(g.getWorldPosition(new THREE.Vector3())).normalize(), 0.16);
  }
  // Chamado a cada quadro: escolhe a mão, mira e passa peso/carga para ela (a outra mão volta ao normal)
  function atualizarMira(dt) {
    const k = Math.min(1, dt * 12);
    if (rep) {
      const ponto = alvoAtual(rep.s).ponto;
      rep.lado = ladoDo(ponto);
      apontar(bracoDo(rep.lado), rep.lado, ponto);
    }
    [[bracoE, -1, 'e'], [bracoD, 1, 'd']].forEach(([g, lado, chave]) => {
      const ativa = rep && rep.lado === lado;
      const m = g.userData.mira;
      m.p.v += ((ativa ? rep.peso.v : 0) - m.p.v) * k;
      cargaRep[chave] += ((ativa ? rep.carga.v : 0) - cargaRep[chave]) * k;
    });
  }
  // `magia`: o mesmo gesto do Destino, com carga verde e relâmpago no lugar do raio
  function repulsor(cb, magia = false) {
    const s = novoAlvo();
    rep = { s, lado: ladoDo(alvoAtual(s).ponto), peso: { v: 0 }, carga: { v: 0 } };
    const atual = rep;
    const CARGA = 0.5, RAIO = magia ? 0.9 : 0.8;
    const ch = carga(palmaRep, CARGA, 0.5, magia ? CARGA_VERDE : CARGA_ARC);
    cb.aoCarregar?.(CARGA);
    gsap.timeline()
      .to(atual.peso, { v: 1, duration: 0.28, ease: 'power3.out' }, 0)
      .to(atual.carga, { v: 1, duration: CARGA, ease: 'power2.in' }, 0)
      .add(() => {
        ch.fim = true;
        ondaChoque(palmaRep(), 0.55, magia ? '#B8FFCB' : undefined);
        if (magia) relampago({ origem: palmaRep, alvo: s, dura: RAIO });
        else raio({ origem: palmaRep, alvo: s, grossura: 0.05, dura: RAIO });
        sacudir(0.5);
        cb.aoDisparar?.(magia ? 'relampago' : 'repulsor', 0.5);
      }, CARGA)
      .to(atual.peso, { v: 0.85, duration: 0.07, yoyo: true, repeat: 1 }, CARGA + 0.01) // coice
      .to(atual.carga, { v: 0.4, duration: 0.2 }, CARGA + 0.15)
      .add(() => { if (rep === atual) rep = null; }, CARGA + RAIO + 0.25); // a mira solta e o braço desce sozinho
    return CARGA + RAIO + 0.8;
  }

  // Unibeam: o reator do peito carrega e solta um feixe grosso que varre atrás do cursor; o robô recua com o coice
  function unibeam(cb) {
    const s = novoAlvo();
    const peito = () => reator.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0, 0.06));
    const CARGA = 0.7, RAIO = 1.2;
    const ch = carga(peito, CARGA, 0.65);
    cb.aoCarregar?.(CARGA);
    gsap.timeline()
      .to(pose, { bracos: 0.45, duration: 0.4, ease: 'power2.out' }, 0)
      .to(reatorBrilho.scale, { x: 2.4, y: 2.4, duration: CARGA, ease: 'power2.in' }, 0)
      .add(() => {
        ch.fim = true;
        ondaChoque(peito(), 0.9);
        lampejo(peito(), 2.2, '#E8FCFF');
        raio({ origem: peito, alvo: s, grossura: 0.1, dura: RAIO });
        gsap.fromTo(robo.position, { z: -0.35 }, { z: 0, duration: 0.7, ease: 'power2.out', overwrite: 'auto' });
        sacudir(1);
        cb.aoDisparar?.('unibeam', 1);
      }, CARGA)
      .to(reatorBrilho.scale, { x: 0.75, y: 0.75, duration: 0.5, ease: 'power2.out' }, CARGA + RAIO)
      .to(pose, { bracos: 0, duration: 0.5, ease: 'power2.inOut' }, CARGA + RAIO + 0.1);
    return CARGA + RAIO + 0.6;
  }

  // Mini mísseis: saem dos ombros, sobem e perseguem o cursor; só estouram quando chegam nele
  const misseis = Array.from({ length: 4 }, () => {
    const g = new THREE.Group();
    const casco = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.14, 4, 10), new THREE.MeshStandardMaterial({ color: '#D9D6DE', metalness: 0.6, roughness: 0.35 }));
    casco.rotation.x = Math.PI / 2;
    const ponta = new THREE.Mesh(new THREE.ConeGeometry(0.037, 0.08, 12), vermelho);
    ponta.rotation.x = Math.PI / 2;
    ponta.position.z = 0.13;
    g.add(casco, ponta);
    g.visible = false;
    const cores = new Float32Array(RASTRO * 3);
    const fumaca = new THREE.Color('#5A5560'), fogo = new THREE.Color('#FFC27A');
    for (let i = 0; i < RASTRO; i++) {
      const f = (1 - i / RASTRO) ** 1.2;
      tmpCor.copy(fogo).lerp(fumaca, Math.min(1, i / 6)).multiplyScalar(f);
      cores.set([tmpCor.r, tmpCor.g, tmpCor.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RASTRO * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    const rastro = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.2, map: brilhoTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    rastro.frustumCulled = false;
    rastro.visible = false;
    const chama = new THREE.Sprite(new THREE.SpriteMaterial({ map: brilhoTex, color: '#FFB866', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    chama.visible = false;
    efeitos.add(g, rastro, chama);
    return { g, rastro, chama, ativo: false, cheio: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), desvio: new THREE.Vector3(), idade: 0, alvo: null, cb: null };
  });
  function disparoMisseis(cb) {
    cb.aoCarregar?.(0.25);
    const s = novoAlvo(); // os quatro perseguem o mesmo alvo
    misseis.forEach((m, i) => {
      const lado = i % 2 ? 1 : -1;
      gsap.delayedCall(0.25 + i * 0.12, () => {
        if (!armadura) return;
        cena.updateMatrixWorld();
        const o = [bracoE, bracoD][i % 2].userData.ombreira.getWorldPosition(new THREE.Vector3());
        m.pos.copy(o);
        m.vel.set(lado * rnd(1, 2), rnd(3, 4.5), rnd(0.5, 1.5));
        m.desvio.set(rnd(-0.12, 0.12), rnd(-0.12, 0.12), 0);
        Object.assign(m, { idade: 0, alvo: s, cb, ativo: true, cheio: false });
        m.g.visible = m.rastro.visible = m.chama.visible = true;
        m.rastro.material.opacity = 1;
        lampejo(o, 0.5, '#FFD6A0');
        cb.aoDisparar?.('missil', 0.2);
      });
    });
    return 1.2; // libera o próximo disparo; os mísseis seguem caçando o cursor
  }
  function explodir(m) {
    m.ativo = false;
    m.g.visible = m.chama.visible = false;
    soltarFaiscas(m.pos, 30, 1.3);
    lampejo(m.pos, 1.6, '#FFC27A');
    sacudir(0.45);
    m.cb?.aoExplodir?.();
  }
  const destinoM = new THREE.Vector3(), querM = new THREE.Vector3(), frenteM = new THREE.Vector3();
  function atualizarMisseis(dt) {
    misseis.forEach((m) => {
      if (!m.rastro.visible) return;
      if (m.ativo) {
        m.idade += dt;
        destinoM.copy(alvoAtual(m.alvo).ponto).add(m.desvio);
        querM.subVectors(destinoM, m.pos);
        const dist = querM.length();
        if (dist < 0.28 || m.idade > 6) explodir(m);
        else {
          // Sobe primeiro e depois persegue: acelera e vira cada vez mais forte perto do alvo
          const vel = Math.min(12, 3.5 + m.idade * 9);
          const vira = m.idade < 0.3 ? 1.5 : dist < 1.2 ? 20 : 7;
          m.vel.lerp(querM.multiplyScalar(vel / dist), Math.min(1, dt * vira));
          m.pos.addScaledVector(m.vel, dt);
          m.g.position.copy(m.pos);
          m.g.lookAt(frenteM.copy(m.pos).add(m.vel));
          dirV.copy(m.vel).normalize();
          m.chama.position.copy(m.pos).addScaledVector(dirV, -0.14);
          m.chama.scale.setScalar(0.22 * (0.8 + Math.random() * 0.4));
        }
      } else {
        m.rastro.material.opacity -= dt * 2;
        if (m.rastro.material.opacity <= 0) m.rastro.visible = false;
      }
      const arr = m.rastro.geometry.attributes.position.array;
      if (!m.cheio) { for (let i = 0; i < RASTRO; i++) arr.set([m.pos.x, m.pos.y, m.pos.z], i * 3); m.cheio = true; }
      arr.copyWithin(3, 0, (RASTRO - 1) * 3);
      arr[0] = m.pos.x; arr[1] = m.pos.y; arr[2] = m.pos.z;
      m.rastro.geometry.attributes.position.needsUpdate = true;
    });
  }

  // Esfera mística (Destino): carrega entre as mãos, à frente do peito, e sai perseguindo o cursor até estourar nele
  const orbe = (() => {
    const g = new THREE.Group();
    const nucleo = spriteAditivo('#F0FFF4', 1), aura = spriteAditivo(COR_DESTINO, 0.75);
    const aneis = [0.6, -0.9].map((inc) => {
      const a = new THREE.Mesh(anelGeo, aditivo('#7DFFA2', 0.8));
      a.rotation.x = inc;
      return a;
    });
    g.add(aura, nucleo, ...aneis);
    g.renderOrder = 10;
    g.visible = false;
    const cores = new Float32Array(RASTRO * 3);
    for (let i = 0; i < RASTRO; i++) {
      const f = (1 - i / RASTRO) ** 1.4;
      cores.set([0.35 * f, f, 0.55 * f], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RASTRO * 3), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cores, 3));
    const rastro = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.32, map: brilhoTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    rastro.frustumCulled = false;
    rastro.visible = false;
    efeitos.add(g, rastro);
    return { g, nucleo, aura, aneis, rastro, ativo: false, cheio: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), idade: 0, alvo: null, cb: null };
  })();
  function esfera(cb) {
    const s = novoAlvo();
    const frente = () => flutua.localToWorld(new THREE.Vector3(0, -0.15, 1.1));
    const CARGA = 0.85;
    const ch = carga(frente, CARGA, 0.85, CARGA_VERDE);
    cb.aoCarregar?.(CARGA);
    gsap.timeline()
      .to(pose, { bracos: 0.6, duration: 0.4, ease: 'power2.out' }, 0)
      .add(() => {
        if (!destino) return;
        ch.fim = true;
        cena.updateMatrixWorld();
        const o = orbe;
        o.pos.copy(frente());
        o.vel.subVectors(alvoAtual(s).ponto, o.pos).setZ(0).normalize().multiplyScalar(3).add(new THREE.Vector3(0, 1.2, 1));
        Object.assign(o, { idade: 0, alvo: s, cb, ativo: true, cheio: false });
        o.g.visible = o.rastro.visible = true;
        o.rastro.material.opacity = 1;
        ondaChoque(o.pos, 1, '#B8FFCB');
        gsap.fromTo(robo.position, { z: -0.25 }, { z: 0, duration: 0.6, ease: 'power2.out', overwrite: 'auto' });
        sacudir(0.6);
        cb.aoDisparar?.('esfera', 0.7);
      }, CARGA)
      .to(pose, { bracos: 0, duration: 0.5, ease: 'power2.inOut' }, CARGA + 0.25);
    return CARGA + 1.1;
  }
  function estourarOrbe() {
    const o = orbe;
    o.ativo = false;
    o.g.visible = false;
    soltarFaiscas(o.pos, 50, 1.4, true);
    lampejo(o.pos, 2.6, '#9DFFBA');
    ondaChoque(o.pos, 1.5, '#B8FFCB');
    sacudir(0.8);
    o.cb?.aoExplodir?.();
  }
  const destinoO = new THREE.Vector3(), querO = new THREE.Vector3();
  function atualizarOrbe(dt) {
    const o = orbe;
    if (!o.rastro.visible) return;
    if (o.ativo) {
      o.idade += dt;
      destinoO.copy(alvoAtual(o.alvo).ponto);
      querO.subVectors(destinoO, o.pos);
      const dist = querO.length();
      if (dist < 0.35 || o.idade > 6) estourarOrbe();
      else {
        const vel = Math.min(9, 3 + o.idade * 7);
        o.vel.lerp(querO.multiplyScalar(vel / dist), Math.min(1, dt * (dist < 1.2 ? 14 : 5)));
        o.pos.addScaledVector(o.vel, dt);
        o.g.position.copy(o.pos);
        o.g.quaternion.copy(camera.quaternion);
        const pisca = 0.85 + Math.random() * 0.3;
        o.nucleo.scale.setScalar(0.32 * pisca);
        o.aura.scale.setScalar(0.85 * pisca);
        o.aneis.forEach((a, i) => { a.scale.setScalar(0.2); a.rotation.z += dt * (i ? -9 : 7); });
      }
    } else {
      o.rastro.material.opacity -= dt * 2;
      if (o.rastro.material.opacity <= 0) o.rastro.visible = false;
    }
    const arr = o.rastro.geometry.attributes.position.array;
    if (!o.cheio) { for (let i = 0; i < RASTRO; i++) arr.set([o.pos.x, o.pos.y, o.pos.z], i * 3); o.cheio = true; }
    arr.copyWithin(3, 0, (RASTRO - 1) * 3);
    arr[0] = o.pos.x; arr[1] = o.pos.y; arr[2] = o.pos.z;
    o.rastro.geometry.attributes.position.needsUpdate = true;
  }

  // Ao tirar o traje no meio de um disparo: apaga cargas e raios e estoura mísseis e esfera no lugar
  function pararDisparos() {
    cargas.forEach((c) => { c.fim = true; });
    raios.forEach((r) => gsap.to(r.k, { v: 0, duration: 0.15, overwrite: true }));
    misseis.forEach((m) => m.ativo && explodir(m));
    if (orbe.ativo) estourarOrbe();
    rep = null; // os braços voltam sozinhos (atualizarMira)
    [bracoE, bracoD].forEach((g) => { g.userData.mira.p.v = 0; });
    cargaRep.e = cargaRep.d = 0;
  }
  const haDisparo = () => raios.length || cargas.length || faiscas.visible || misseis.some((m) => m.rastro.visible) || orbe.rastro.visible;

  // Dispara (só de traje e fora da troca). Devolve em quantos segundos o próximo disparo pode sair.
  // Ferro: 'repulsor', 'unibeam', 'misseis'. Destino: 'relampago', 'esfera'.
  const DISPAROS = {
    repulsor: (cb) => repulsor(cb), unibeam, misseis: disparoMisseis,
    relampago: (cb) => repulsor(cb, true), esfera,
  };
  function disparar(tipo, cb = {}) {
    const doDestino = tipo === 'relampago' || tipo === 'esfera';
    if (!(doDestino ? destino : armadura) || !DISPAROS[tipo] || tlTroca?.isActive()) return 0;
    expandir(true);
    cena.updateMatrixWorld();
    const dura = DISPAROS[tipo](cb);
    // Volta o canvas para a caixa só quando não sobrar nada voando
    clearTimeout(timerTela);
    const recolher = () => {
      if (tlTroca?.isActive()) return;
      if (haDisparo()) { timerTela = setTimeout(recolher, 250); return; }
      expandir(false);
    };
    timerTela = setTimeout(recolher, dura * 1000 + 300);
    return dura;
  }

  // ---------- Voo (robô da Carreira) ----------
  const voo = { alvo: 0, atual: 0 };
  // Mortal para a frente (gira no eixo X) e pirueta (gira no próprio eixo, Y): acrobacias diferentes
  function cambalhota(tipo = 'mortal') {
    if (reduzido) return gsap.timeline();
    gsap.killTweensOf(acro.rotation);
    gsap.killTweensOf(acro.position);
    acro.rotation.set(0, 0, 0);
    const tl = gsap.timeline();
    if (tipo === 'pirueta') {
      tl.to(acro.position, { y: 0.35, duration: 0.35, ease: 'power2.out' }, 0)
        .to(acro.rotation, { y: Math.PI * 2, duration: 0.85, ease: 'power3.inOut' }, 0.05)
        .to(acro.position, { y: 0, duration: 0.45, ease: 'bounce.out' }, 0.7)
        .set(acro.rotation, { y: 0 });
    } else {
      tl.to(acro.position, { y: 0.5, duration: 0.35, ease: 'power2.out' }, 0)
        .to(acro.rotation, { x: -Math.PI * 2, duration: 0.7, ease: 'power2.inOut' }, 0.1)
        .to(acro.position, { y: 0, duration: 0.5, ease: 'bounce.out' }, 0.6)
        .set(acro.rotation, { x: 0 });
    }
    return tl;
  }
  function inclinarCabeca() {
    gsap.killTweensOf(cabeca.rotation);
    return gsap.timeline()
      .to(cabeca.rotation, { z: 0.28, duration: 0.45, ease: 'back.out(2)' })
      .to(cabeca.rotation, { z: 0, duration: 0.6, ease: 'power2.inOut' }, '+=1.4');
  }

  // Montagem de entrada
  function intro() {
    const tl = gsap.timeline();
    if (reduzido) return tl;
    gsap.set(corpo.scale, { x: 0.001, y: 0.001, z: 0.001 });
    gsap.set(pescoco.scale, { x: 0.001, y: 0.001, z: 0.001 });
    gsap.set(cabeca.position, { y: 3.2 });
    gsap.set(cabeca.rotation, { z: 0.5, x: -0.4 });
    gsap.set([bracoE.scale, bracoD.scale], { x: 0.001, y: 0.001, z: 0.001 });
    gsap.set(bracoE.position, { x: -1.7 });
    gsap.set(bracoD.position, { x: 1.7 });
    gsap.set(anelBase.scale, { x: 0.001, y: 0.001, z: 0.001 });
    gsap.set(olhos.scale, { y: 0.001 });
    gsap.set(bulbo.scale, { x: 0.001, y: 0.001, z: 0.001 });
    tl.to(anelBase.scale, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'expo.out' }, 0)
      .to(corpo.scale, { x: 1, y: 1, z: 1, duration: 0.9, ease: 'back.out(1.6)' }, 0.1)
      .to(pescoco.scale, { x: 1, y: 1, z: 1, duration: 0.4, ease: 'back.out(2)' }, 0.45)
      .to(cabeca.position, { y: 0.44, duration: 1.1, ease: 'bounce.out' }, 0.45)
      .to(cabeca.rotation, { z: 0, x: 0, duration: 1.2, ease: 'elastic.out(1, 0.45)' }, 0.9)
      .to([bracoE.scale, bracoD.scale], { x: 1, y: 1, z: 1, duration: 0.7, ease: 'back.out(2)' }, 1.1)
      .to(bracoE.position, { x: -0.8, duration: 0.9, ease: 'expo.out' }, 1.1)
      .to(bracoD.position, { x: 0.8, duration: 0.9, ease: 'expo.out' }, 1.1)
      .to(bulbo.scale, { x: 1, y: 1, z: 1, duration: 0.5, ease: 'back.out(3)' }, 1.4)
      // Olhos ligam com uma falha, como lâmpada
      .to(olhos.scale, { y: 1, duration: 0.06 }, 1.75)
      .to(olhos.scale, { y: 0.1, duration: 0.05 }, 1.86)
      .to(olhos.scale, { y: 1, duration: 0.08 }, 1.95)
      .add(() => { setFeliz(true); acenar(); falar(1500); }, 2.3)
      .add(() => setFeliz(false), 3.9);
    return tl;
  }

  // Loop
  const relogio = new THREE.Clock();
  let visivel = true, rodando = true;
  const topo = new THREE.Vector3();

  function quadro() {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    if (!visivel) return;
    const dt = Math.min(relogio.getDelta(), 0.05);
    const t = relogio.elapsedTime;
    const k = Math.min(1, dt * 4);

    atual.x += (alvo.x - atual.x) * k;
    atual.y += (alvo.y - atual.y) * k;

    flutua.position.y = reduzido ? 0 : Math.sin(t * 1.3) * 0.07;
    flutua.rotation.z = reduzido ? 0 : Math.sin(t * 0.9) * 0.018;
    robo.rotation.y = atual.x * 0.28;
    cabeca.rotation.y = atual.x * 0.55;
    cabeca.rotation.x = atual.y * 0.28;
    olhos.position.x = atual.x * 0.05;
    olhos.position.y = 0.67 - atual.y * 0.035;

    const altura = flutua.position.y;
    sombra.scale.setScalar(1 - altura * 1.2);
    voo.atual += (voo.alvo - voo.atual) * Math.min(1, dt * 3);
    anelBase.material.opacity = 0.45 + Math.sin(t * 2) * 0.12 + voo.atual * 0.45;
    // Só mexe no tamanho com o propulsor ligado (no robô do topo o anel cresce na animação de entrada)
    if (voo.alvo > 0 || voo.atual > 0.001) anelBase.scale.setScalar(1 + voo.atual * (0.22 + Math.sin(t * 18) * 0.04));
    peitoMiolo.material.opacity = 0.4 + Math.sin(t * 2.6) * 0.25;
    bulboBrilho.material.opacity = 0.55 + Math.sin(t * 3.2) * 0.3;

    // `pose`: braços abertos para a frente e cabeça para cima quando ele chama a armadura
    bracoE.rotation.z = -0.1 - Math.sin(t * 1.3) * 0.05 - pose.bracos * 0.95;
    bracoD.rotation.z = 0.1 + Math.sin(t * 1.3) * 0.05 + onda.z + pose.bracos * 0.95;
    bracoE.rotation.x = Math.sin(t * 1.1) * 0.06 - pose.bracos * 0.3;
    bracoD.rotation.x = -pose.bracos * 0.3;
    cabeca.rotation.x -= pose.cima * 0.35;
    // Braço mirando um disparo: puxa a orientação calculada em `repulsor`
    if (armadura || destino) atualizarMira(dt);
    [bracoE, bracoD].forEach((g) => {
      const m = g.userData.mira;
      if (m.p.v > 0.001) g.quaternion.slerp(m.q, Math.min(1, m.p.v));
    });

    // Piscar
    if (!feliz && t > proximaPiscada && !reduzido) {
      piscaAte = t + 0.14;
      proximaPiscada = t + 2.2 + Math.random() * 3.5;
    }
    if (!gsap.isTweening(olhos.scale)) olhos.scale.y = t < piscaAte ? 0.12 : 1;

    // Armadura: reator pulsando, repulsores das mãos (mais fortes com o propulsor ligado) e olhos piscando junto
    if (armadura) {
      reatorBrilho.material.opacity = 0.55 + Math.sin(t * 2.6) * 0.2;
      const forca = 0.3 + Math.sin(t * 3) * 0.08 + voo.atual * 0.6;
      repulsores.forEach((s, i) => {
        const c = i ? cargaRep.d : cargaRep.e; // a palma que vai disparar cresce e acende
        s.material.opacity = Math.min(1, forca + c * 0.7);
        s.scale.setScalar(0.4 + voo.atual * 0.5 + c * 0.9);
      });
      if (!tlTroca?.isActive()) olhosArm.scale.y = olhos.scale.y;
    }
    // Destino: capa ondulando, palmas acendendo na carga da magia, olhos piscando junto; e o feitiço, se houver
    if (destino || tlTroca?.isActive()) {
      if (capa.visible && !reduzido) ondularCapa(t);
      palmasD.forEach((s, i) => {
        const c = i ? cargaRep.d : cargaRep.e;
        s.material.opacity = Math.min(1, 0.12 + Math.sin(t * 2.4 + i) * 0.06 + c * 0.9);
        s.scale.setScalar(0.3 + c * 0.9);
      });
      if (destino && !tlTroca?.isActive()) olhosD.scale.y = olhos.scale.y;
      // Brilho dos olhos pulsando devagar
      const pulso = Math.sin(t * 2.2);
      olhosDBrilho.material.opacity = 0.5 + pulso * 0.2;
      olhosDBrilho.scale.set(1.5 + pulso * 0.15, 0.42 + pulso * 0.06, 1);
    }
    atualizarFeitico(dt, t);
    // Jatos de voo (só o robô da Carreira, de armadura): baixinhos parado no ar, fortes voando, e tremulam
    const jatoLigado = armadura && !seguirMouse && !tlTroca?.isActive();
    const empuxo = Math.max(0.28, voo.atual);
    jatos.forEach((j) => {
      j.g.visible = jatoLigado;
      if (!jatoLigado) return;
      const p = 0.85 + Math.random() * 0.3;
      j.chama.scale.set(0.8 + empuxo * 0.3, empuxo * p, 0.8 + empuxo * 0.3);
      j.fora.material.opacity = 0.55 + empuxo * 0.35;
      j.bocal.material.opacity = 0.5 + empuxo * 0.5 * p;
    });

    // Boca
    if (falando) barras.forEach((b, i) => (b.scale.y = 0.4 + Math.abs(Math.sin(t * 17 + i * 1.3)) * 1.8));

    // Peças voando, rastros e faíscas (com as matrizes já atualizadas pela pose deste quadro)
    if (expandido) enquadrar();
    if (expandido || faiscas.visible) {
      cena.updateMatrixWorld();
      pecas.forEach((p) => {
        if (p.voo) posicionarVoo(p, p.fx.ponto);
        atualizarFx(p, p.fx.ponto, dt);
      });
      atualizarCargas(dt);
      atualizarRaios(dt);
      atualizarMisseis(dt);
      atualizarOrbe(dt);
      atualizarFaiscas(dt);
    }

    // Hover (desligado na chamada da armadura: o canvas cobre a tela e as peças voando não contam)
    if (dentro && !expandido) {
      ray.setFromCamera(ponteiro, camera);
      const hit = ray.intersectObject(flutua, true).length > 0;
      if (hit !== passando) {
        passando = hit;
        canvas.style.cursor = hit ? 'pointer' : '';
        aoPassar?.(hit);
      }
    } else if (passando) {
      passando = false;
      aoPassar?.(false);
    }

    renderer.render(cena, camera);

    topo.set(0, 2.05, 0);
    cabeca.localToWorld(topo.set(0, 1.75, 0));
    topo.project(camera);
    // Posição do balão relativa à caixa do robô (com o canvas na tela inteira, desconta onde a caixa está)
    const dx = expandido && rectArea ? rectArea.left : 0, dy = expandido && rectArea ? rectArea.top : folga;
    api.balao = { x: (topo.x * 0.5 + 0.5) * canvas.clientWidth - dx, y: (-topo.y * 0.5 + 0.5) * canvas.clientHeight - dy };
  }
  requestAnimationFrame(quadro);

  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; relogio.getDelta(); });
  io.observe(canvas);

  const api = {
    balao: { x: 0, y: 0 },
    intro,
    clicar,
    falar,
    setFeliz,
    setDominio,
    setArmadura,
    setDestino,
    disparar,
    acenar,
    cambalhota,
    inclinarCabeca,
    // Para onde olhar (-1..1) e intensidade do propulsor (0..1), usados pelo robô da Carreira
    olhar(x, y = 0) { alvo.x = x; alvo.y = y; },
    setVoo(v) { voo.alvo = v; },
    destruir() {
      rodando = false;
      ro.disconnect();
      io.disconnect();
      removeEventListener('pointermove', onMove);
      removeEventListener('click', cliqueNaTela);
      clearTimeout(timerTela);
      renderer.dispose();
    },
  };
  return api;
}
