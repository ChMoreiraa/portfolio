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
  let proxFaisca = 0;
  const faiscasGeo = new THREE.BufferGeometry();
  faiscasGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  faiscasGeo.setAttribute('color', new THREE.BufferAttribute(fCor, 3));
  const faiscas = new THREE.Points(faiscasGeo, new THREE.PointsMaterial({ size: 0.09, map: brilhoTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  faiscas.frustumCulled = false;
  faiscas.visible = false;
  efeitos.add(faiscas);
  const centroRobo = new THREE.Vector3();
  function soltarFaiscas(ponto, n = 22, forca = 1) {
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
    if (!expandido || e.target === canvas || tlArmadura?.isActive()) return;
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
    if (!armadura) acenar(); // de armadura a mão direita pode estar mirando
    falar(1800);
    gsap.fromTo(cabeca.rotation, { z: 0 }, { z: 0.12, duration: 0.25, yoyo: true, repeat: 1, ease: 'sine.inOut' });
    setTimeout(() => setFeliz(false), 1900);
    aoClicar?.();
  }

  // Cor das luzes: o domínio (ouro) vence a armadura (azul do reator), que vence o normal (lilás)
  const RECORTE = recorte.color.clone();
  const RECORTE_OURO = new THREE.Color(0.95, 0.6, 0.2);
  const RECORTE_ARMADURA = new THREE.Color('#FF7A45');
  let dominio = false, armadura = false;
  function pintarLuzes(dur = 0.8) {
    const cor = dominio ? COR_OURO : armadura ? COR_ARC : COR_OLHO;
    const rec = dominio ? RECORTE_OURO : armadura ? RECORTE_ARMADURA : RECORTE;
    corLuzes.forEach((c) => gsap.to(c, { r: cor.r, g: cor.g, b: cor.b, duration: dur, overwrite: true }));
    gsap.to(recorte.color, { r: rec.r, g: rec.g, b: rec.b, duration: dur, overwrite: true });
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
  let tlArmadura = null;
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
      fCor[j] = k; fCor[j + 1] = k * (0.45 + 0.45 * k); fCor[j + 2] = k * k * 0.3;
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
    tlArmadura?.kill();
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
    tlArmadura = tl;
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
  function carga(origem, dura, tam) {
    const g = new THREE.Group();
    const aneis = ['#8FE3FF', '#FFFFFF'].map((cor) => g.add(new THREE.Mesh(anelGeo, aditivo(cor, 0))).children.at(-1));
    const nucleo = spriteAditivo('#E8FDFF', 0);
    const N = 42;
    const pos = new Float32Array(N * 3);
    const renascer = (p) => Object.assign(p, { d: new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-0.5, 0.5)).normalize(), r0: rnd(0.5, 1), vida: 0, max: rnd(0.16, 0.36) });
    const parts = Array.from({ length: N }, () => { const p = renascer({}); p.vida = rnd(0, p.max); return p; });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, map: brilhoTex, color: '#BFF4FF', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false }));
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
  function ondaChoque(ponto, tam) {
    const a = new THREE.Mesh(anelGeo, aditivo('#DFF8FF', 1));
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
  function atualizarRaios(dt) {
    for (let i = raios.length - 1; i >= 0; i--) {
      const r = raios[i];
      if (!r.vivo) { raios.splice(i, 1); continue; }
      const de = r.origem();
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
  function repulsor(cb) {
    const s = novoAlvo();
    rep = { s, lado: ladoDo(alvoAtual(s).ponto), peso: { v: 0 }, carga: { v: 0 } };
    const atual = rep;
    const CARGA = 0.5, RAIO = 0.8;
    const ch = carga(palmaRep, CARGA, 0.5);
    cb.aoCarregar?.(CARGA);
    gsap.timeline()
      .to(atual.peso, { v: 1, duration: 0.28, ease: 'power3.out' }, 0)
      .to(atual.carga, { v: 1, duration: CARGA, ease: 'power2.in' }, 0)
      .add(() => {
        ch.fim = true;
        ondaChoque(palmaRep(), 0.55);
        raio({ origem: palmaRep, alvo: s, grossura: 0.05, dura: RAIO });
        sacudir(0.5);
        cb.aoDisparar?.('repulsor', 0.5);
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

  // Ao tirar a armadura no meio de um disparo: apaga cargas e raios e estoura os mísseis no lugar
  function pararDisparos() {
    cargas.forEach((c) => { c.fim = true; });
    raios.forEach((r) => gsap.to(r.k, { v: 0, duration: 0.15, overwrite: true }));
    misseis.forEach((m) => m.ativo && explodir(m));
    rep = null; // os braços voltam sozinhos (atualizarMira)
    [bracoE, bracoD].forEach((g) => { g.userData.mira.p.v = 0; });
    cargaRep.e = cargaRep.d = 0;
  }
  const haDisparo = () => raios.length || cargas.length || faiscas.visible || misseis.some((m) => m.rastro.visible);

  // Dispara (só de armadura e fora da troca). Devolve em quantos segundos o próximo disparo pode sair.
  function disparar(tipo, cb = {}) {
    if (!armadura || tlArmadura?.isActive()) return 0;
    expandir(true);
    cena.updateMatrixWorld();
    const dura = tipo === 'unibeam' ? unibeam(cb) : tipo === 'misseis' ? disparoMisseis(cb) : repulsor(cb);
    // Volta o canvas para a caixa só quando não sobrar nada voando
    clearTimeout(timerTela);
    const recolher = () => {
      if (tlArmadura?.isActive()) return;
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
    if (armadura) atualizarMira(dt);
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
      if (!tlArmadura?.isActive()) olhosArm.scale.y = olhos.scale.y;
    }
    // Jatos de voo (só o robô da Carreira, de armadura): baixinhos parado no ar, fortes voando, e tremulam
    const jatoLigado = armadura && !seguirMouse && !tlArmadura?.isActive();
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
