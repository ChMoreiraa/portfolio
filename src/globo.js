// Planeta em holograma (pontos, contornos e anéis) com conexões partindo de São José dos Campos. Arrasta para girar.
import * as THREE from 'three';
import { feature } from 'topojson-client';
import terra from 'world-atlas/land-110m.json';

const R = 1.6;
const BASE = { nome: 'São José dos Campos', lat: -23.18, lon: -45.88 };
const CIDADES = [
  { lat: 38.72, lon: -9.14 },   // Lisboa
  { lat: 51.51, lon: -0.13 },   // Londres
  { lat: 52.52, lon: 13.4 },    // Berlim
  { lat: 40.71, lon: -74.0 },   // Nova York
  { lat: 43.65, lon: -79.38 },  // Toronto
  { lat: 37.77, lon: -122.42 }, // São Francisco
  { lat: 19.43, lon: -99.13 },  // Cidade do México
  { lat: -34.6, lon: -58.38 },  // Buenos Aires
  { lat: 35.68, lon: 139.69 },  // Tóquio
  { lat: -33.92, lon: 18.42 },  // Cidade do Cabo
  { lat: 25.2, lon: 55.27 },    // Dubai
];

function vetor(lat, lon, raio = R) {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lon + 180);
  return new THREE.Vector3(-raio * Math.sin(phi) * Math.cos(theta), raio * Math.cos(phi), raio * Math.sin(phi) * Math.sin(theta));
}

// Rasteriza os continentes num canvas equirretangular para testar "é terra?"
function mascaraTerra() {
  const W = 720, H = 360;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff';
  const geo = feature(terra, terra.objects.land);
  const poligonos = geo.features
    ? geo.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates))
    : geo.geometry.type === 'Polygon' ? [geo.geometry.coordinates] : geo.geometry.coordinates;
  poligonos.forEach((poly) => {
    g.beginPath();
    poly.forEach((anel) => {
      anel.forEach(([lon, lat], i) => {
        const x = ((lon + 180) / 360) * W;
        const y = ((90 - lat) / 180) * H;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      });
      g.closePath();
    });
    g.fill('evenodd');
  });
  const dados = g.getImageData(0, 0, W, H).data;
  return (lat, lon) => {
    const x = Math.min(W - 1, Math.floor(((lon + 180) / 360) * W));
    const y = Math.min(H - 1, Math.floor(((90 - lat) / 180) * H));
    return dados[(y * W + x) * 4] > 128;
  };
}

export function criarGlobo({ canvas, reduzido, tema }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 0);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, 7.4);

  const mundo = new THREE.Group();
  cena.add(mundo);
  const globo = new THREE.Group();
  mundo.add(globo);
  mundo.rotation.x = -0.18;

  const cores = {
    dark: { ponto: '#9FDFFF', oceano: '#050D18', atm: '#2F9BFF', arco: '#6FCBFF', base: '#FFD27A' },
    light: { ponto: '#0A6FA8', oceano: '#E6F3FA', atm: '#2C9FDB', arco: '#0A78B5', base: '#C2620F' },
  };
  // Trajes do robô: Homem de Ferro (vermelho e dourado) e Doutor Destino (verde). O Domínio, laranja, vence.
  const coresTraje = {
    ferro: {
      dark: { ponto: '#FFC2C2', atm: '#E11D48', arco: '#F5C95A' },
      light: { ponto: '#B91C1C', atm: '#DC2626', arco: '#D97706' },
    },
    destino: {
      dark: { ponto: '#B8FFD0', atm: '#22C55E', arco: '#6EE7A0' },
      light: { ponto: '#15803D', atm: '#16A34A', arco: '#22C55E' },
    },
  };
  let trajeG = null, dominioG = false;

  // Vidro do holograma: escurece o miolo e esconde arcos e anéis que passam por trás
  const oceanoMat = new THREE.MeshBasicMaterial({ color: '#050D18', transparent: true, opacity: 0.6 });
  const oceano = new THREE.Mesh(new THREE.SphereGeometry(R * 0.985, 64, 64), oceanoMat);
  oceano.renderOrder = -2;
  globo.add(oceano);

  // Tudo que é luz na superfície: o lado de trás aparece fraco, uma varredura passa e a onda do sinal se espalha
  const base = vetor(BASE.lat, BASE.lon, R * 1.002);
  const holo = { uT: { value: 0 }, uCor: { value: new THREE.Color() }, uOnda: { value: -1 }, uBase: { value: base.clone().normalize() }, uPx: { value: renderer.getPixelRatio() } };
  const luzHolo = (frente, tras, ponto) => new THREE.ShaderMaterial({
    uniforms: holo, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uPx, uT, uOnda; uniform vec3 uBase; varying float vA; varying float vBrilho;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vec3 p = normalize(position), n = normalize(normalMatrix * p);
        float d = dot(n, normalize(-mv.xyz));
        vA = d > 0. ? ${frente.toFixed(2)} * (.35 + d * .65) : ${tras.toFixed(2)};
        float faixa = exp(-pow((p.y - (1.5 - fract(uT * .11) * 3.)) * 9., 2.));
        float ang = acos(clamp(dot(p, uBase), -1., 1.));
        float onda = uOnda < 0. ? 0. : exp(-pow((ang - uOnda) * 7., 2.)) * (1. - uOnda / 3.2);
        vBrilho = faixa * .55 + onda * 2.2;
        gl_PointSize = (2.4 + onda * 2.6) * uPx;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCor; varying float vA; varying float vBrilho;
      void main(){
        float a = vA * (1. + vBrilho);
        ${ponto ? 'float d = length(gl_PointCoord - .5); if (d > .5) discard; a *= smoothstep(.5, .15, d);' : ''}
        gl_FragColor = vec4(mix(uCor, vec3(1.), min(vBrilho * .35, .6)), min(a, 1.));
      }`,
  });
  const linhas = (pares, mat) => globo.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pares), mat));

  // Contorno dos continentes
  const contorno = [];
  const geoTerra = feature(terra, terra.objects.land);
  (geoTerra.features ?? [geoTerra]).forEach(({ geometry: g }) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).forEach((poly) => poly.forEach((anel) => {
    for (let i = 1; i < anel.length; i++) {
      if (Math.abs(anel[i][0] - anel[i - 1][0]) > 90 || anel[i][1] < -84) continue; // emenda do mapa
      contorno.push(vetor(anel[i - 1][1], anel[i - 1][0], R * 1.001), vetor(anel[i][1], anel[i][0], R * 1.001));
    }
  })));
  linhas(contorno, luzHolo(0.9, 0.16));

  // Meridianos e paralelos
  const malha = [];
  for (let lon = -180; lon < 180; lon += 20) for (let lat = -80; lat < 80; lat += 4) malha.push(vetor(lat, lon), vetor(lat + 4, lon));
  for (let lat = -60; lat <= 60; lat += 20) for (let lon = -180; lon < 180; lon += 4) malha.push(vetor(lat, lon), vetor(lat, lon + 4));
  linhas(malha, luzHolo(0.17, 0.05));

  // Anéis em volta
  const anelMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false });
  const riscoMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false });
  const aneis = [[1.3, 0.3], [1.22, -0.42]].map(([x, z]) => { const g = new THREE.Group(), eixo = new THREE.Group(); eixo.rotation.set(x, z, 0); eixo.add(g); mundo.add(eixo); return g; });
  aneis[0].add(new THREE.Mesh(new THREE.TorusGeometry(1.79, 0.004, 6, 160), anelMat));
  const riscos = [];
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * Math.PI * 2, r2 = i % 12 ? 1.86 : 1.9;
    riscos.push(new THREE.Vector3(Math.cos(a) * 1.825, Math.sin(a) * 1.825, 0), new THREE.Vector3(Math.cos(a) * r2, Math.sin(a) * r2, 0));
  }
  aneis[0].add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(riscos), riscoMat));
  [0, 2.1, 4.2].forEach((a, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.87, 0.009, 6, 60, 0.9 + i * 0.3), anelMat); m.rotation.z = a; aneis[1].add(m); });
  const satelite = new THREE.Mesh(new THREE.SphereGeometry(0.028, 16, 16), anelMat);
  satelite.position.x = 1.79;
  aneis[0].add(satelite);

  // Sinal da mensagem: entra pela esquerda, dá a volta e pousa em São José dos Campos
  const RASTRO = 90;
  const sinalGeo = new THREE.BufferGeometry();
  sinalGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RASTRO * 3), 3));
  sinalGeo.setAttribute('aI', new THREE.BufferAttribute(Float32Array.from({ length: RASTRO }, (_, i) => i / RASTRO), 1));
  const sinalPts = new THREE.Points(sinalGeo, new THREE.ShaderMaterial({
    uniforms: { uPx: holo.uPx, uCor: holo.uCor }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aI; uniform float uPx; varying float vI; void main(){ vI = aI; gl_PointSize = mix(13., 2., sqrt(aI)) * uPx; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uCor; varying float vI; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d) * pow(1. - vI, 1.5); gl_FragColor = vec4(mix(uCor, vec3(1.), (1. - vI) * smoothstep(.35, 0., d)), a); }',
  }));
  sinalPts.frustumCulled = false; sinalPts.visible = false; sinalPts.renderOrder = 5;
  cena.add(sinalPts);
  let sinal = null, onda = -1;
  const partida = new THREE.Vector3(-1, -0.08, 0.25).normalize(), destino = new THREE.Vector3(), eixoS = new THREE.Vector3(), pS = new THREE.Vector3();
  function moverSinal(dt) {
    if (onda >= 0) { onda += dt * 1.9; if (onda > 3.2) onda = -1; }
    holo.uOnda.value = onda;
    if (!sinal) return;
    sinal.t += dt / 1.9;
    // O planeta vira o Brasil para a frente enquanto o sinal viaja
    const falta = rotBase - globo.rotation.y, volta = falta - Math.round(falta / (Math.PI * 2)) * Math.PI * 2;
    globo.rotation.y += volta * Math.min(1, dt * 5); velY = 0; ocioso = 0;
    marcadores[0].g.getWorldPosition(destino).normalize();
    eixoS.crossVectors(partida, destino).normalize();
    const total = partida.angleTo(destino) + Math.PI * 2, pos = sinalGeo.attributes.position;
    for (let i = 0; i < RASTRO; i++) {
      const k = THREE.MathUtils.clamp(sinal.t - i * 0.0035, 0, 1), e = k * k * (3 - 2 * k);
      const raio = THREE.MathUtils.lerp(2.5, 1.76, Math.min(1, k * 5)) - (1.76 - R) * THREE.MathUtils.smoothstep(k, 0.8, 1);
      pS.copy(partida).applyAxisAngle(eixoS, total * e).multiplyScalar(raio);
      pos.setXYZ(i, pS.x, pS.y, pS.z);
    }
    pos.needsUpdate = true;
    if (sinal.t >= 1 && !sinal.chegou) { sinal.chegou = true; onda = 0; sinal.aoChegar?.(); }
    if (sinal.t >= 1 + RASTRO * 0.0035) { sinal = null; sinalPts.visible = false; }
  }

  // Pontos dos continentes (distribuição de Fibonacci)
  const eTerra = mascaraTerra();
  const N = matchMedia('(max-width: 760px)').matches ? 16000 : 30000;
  const pts = [];
  const ouro = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = ouro * i;
    const lat = THREE.MathUtils.radToDeg(Math.asin(y));
    let lon = THREE.MathUtils.radToDeg(Math.atan2(Math.sin(th) * r, Math.cos(th) * r));
    if (eTerra(lat, lon)) pts.push(vetor(lat, lon));
  }
  const pGeo = new THREE.BufferGeometry().setFromPoints(pts);
  globo.add(new THREE.Points(pGeo, luzHolo(1, 0.13, true)));

  // Atmosfera (brilho na borda)
  const atmUni = { uCor: { value: new THREE.Color() }, uForca: { value: 1 } };
  const atm = new THREE.Mesh(
    new THREE.SphereGeometry(R * 1.13, 64, 64),
    new THREE.ShaderMaterial({
      uniforms: atmUni,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 vN;
        void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uCor; uniform float uForca; varying vec3 vN;
        void main(){
          float i = pow(clamp(.62 - dot(vN, vec3(0., 0., 1.)), 0., 1.), 3.) ;
          gl_FragColor = vec4(uCor, i * .55 * uForca);
        }`,
    }),
  );
  mundo.add(atm);

  // Marcadores e arcos
  const anelGeo = new THREE.RingGeometry(0.035, 0.05, 40);
  function marcador(pos, escala, cor) {
    const g = new THREE.Group();
    g.position.copy(pos);
    g.lookAt(pos.clone().multiplyScalar(2));
    const nucleo = new THREE.Mesh(new THREE.CircleGeometry(0.026 * escala, 24), new THREE.MeshBasicMaterial({ color: cor, transparent: true }));
    const pulso = new THREE.Mesh(anelGeo, new THREE.MeshBasicMaterial({ color: cor, transparent: true, side: THREE.DoubleSide }));
    pulso.scale.setScalar(escala);
    g.add(nucleo, pulso);
    globo.add(g);
    return { g, nucleo, pulso, fase: Math.random() * 3 };
  }
  const marcadores = [marcador(base, 1.25, '#F5C95A')];

  const arcoUni = { uT: { value: 0 }, uCor: { value: new THREE.Color() } };
  const arcoMat = new THREE.ShaderMaterial({
    uniforms: arcoUni,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      attribute float aFase; varying float vU; varying float vFase;
      void main(){ vU = uv.x; vFase = aFase; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      uniform float uT; uniform vec3 uCor; varying float vU; varying float vFase;
      void main(){
        float p = fract(uT * .22 + vFase);
        float cauda = smoothstep(p - .22, p, vU) * step(vU, p);
        float a = .16 + cauda * .95;
        gl_FragColor = vec4(uCor, a);
      }`,
  });
  CIDADES.forEach((c, i) => {
    const fim = vetor(c.lat, c.lon, R * 1.002);
    marcadores.push(marcador(fim, 1, '#C4B5FD'));
    const dist = base.distanceTo(fim);
    const meio = base.clone().add(fim).multiplyScalar(0.5).normalize().multiplyScalar(R + dist * 0.32);
    const curva = new THREE.QuadraticBezierCurve3(base, meio, fim);
    const geo = new THREE.TubeGeometry(curva, 64, 0.006, 6, false);
    const fase = new Float32Array(geo.attributes.position.count).fill(i / CIDADES.length);
    geo.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    globo.add(new THREE.Mesh(geo, arcoMat));
  });

  // Gira para mostrar o Brasil de frente
  const rotBase = Math.atan2(-base.x, base.z);
  globo.rotation.y = rotBase;

  let temaG = tema;
  function aplicarTema(novo) {
    temaG = novo;
    const c = trajeG ? { ...cores[novo], ...coresTraje[trajeG][novo] } : cores[novo];
    holo.uCor.value.set(c.ponto);
    anelMat.color.set(c.arco); riscoMat.color.set(c.arco);
    oceanoMat.opacity = novo === 'dark' ? 0.6 : 0.5;
    oceanoMat.color.set(c.oceano);
    atmUni.uCor.value.set(c.atm);
    atmUni.uForca.value = novo === 'dark' ? 1 : 0.55;
    arcoUni.uCor.value.set(c.arco);
    marcadores.slice(1).forEach((m) => { m.nucleo.material.color.set(c.arco); m.pulso.material.color.set(c.arco); });
    marcadores[0].nucleo.material.color.set(c.base);
    marcadores[0].pulso.material.color.set(c.base);
    if (dominioG) pintarDominio();
  }
  function pintarDominio() {
    holo.uCor.value.set('#FFC08A');
    anelMat.color.set('#FFB347'); riscoMat.color.set('#FFB347');
    atmUni.uCor.value.set('#FF7A18');
    arcoUni.uCor.value.set('#FFB347');
  }
  aplicarTema(tema);

  function redimensionar() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    holo.uPx.value = renderer.getPixelRatio();
  }
  const ro = new ResizeObserver(redimensionar);
  ro.observe(canvas);
  redimensionar();

  // Arrastar com inércia
  let arrastando = false, ultX = 0, ultY = 0, velY = 0, velX = 0, ocioso = 0;
  canvas.style.touchAction = 'pan-y';
  canvas.addEventListener('pointerdown', (e) => {
    arrastando = true; ultX = e.clientX; ultY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('arrastando');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!arrastando) return;
    velY = (e.clientX - ultX) * 0.006;
    velX = (e.clientY - ultY) * 0.004;
    globo.rotation.y += velY;
    mundo.rotation.x = THREE.MathUtils.clamp(mundo.rotation.x + velX, -0.6, 0.9);
    ultX = e.clientX; ultY = e.clientY;
    ocioso = 0;
  });
  const soltar = () => { arrastando = false; canvas.classList.remove('arrastando'); };
  canvas.addEventListener('pointerup', soltar);
  canvas.addEventListener('pointercancel', soltar);

  const relogio = new THREE.Clock();
  let visivel = true, rodando = true;
  const proj = new THREE.Vector3();
  const normal = new THREE.Vector3();

  function quadro() {
    if (!rodando) return;
    requestAnimationFrame(quadro);
    if (!visivel) return;
    const dt = Math.min(relogio.getDelta(), 0.05);
    const t = relogio.elapsedTime;
    arcoUni.uT.value = t;
    if (!reduzido) { holo.uT.value = t; aneis[0].rotation.z = t * 0.12; aneis[1].rotation.z = -t * 0.2; }

    if (!arrastando) {
      globo.rotation.y += velY;
      velY *= 0.94;
      velX *= 0.9;
      ocioso += dt;
      if (ocioso > 2 && !reduzido) globo.rotation.y += dt * 0.06;
    }

    moverSinal(dt);

    marcadores.forEach((m) => {
      const s = ((t * 0.7 + m.fase) % 1.6) / 1.6;
      m.pulso.scale.setScalar((m === marcadores[0] ? 1.25 : 0.8) * (1 + s * 1.8));
      m.pulso.material.opacity = 1 - s;
    });

    renderer.render(cena, camera);

    // Posição do rótulo da base
    marcadores[0].g.getWorldPosition(proj);
    normal.copy(proj).normalize();
    const frente = normal.dot(camera.position.clone().sub(proj).normalize()) > 0.15;
    proj.project(camera);
    api.base = { x: (proj.x * 0.5 + 0.5) * canvas.clientWidth, y: (-proj.y * 0.5 + 0.5) * canvas.clientHeight, visivel: frente };
    api.aoQuadro?.(api.base);
  }
  requestAnimationFrame(quadro);

  const io = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; relogio.getDelta(); });
  io.observe(canvas);

  const api = {
    base: null,
    aoQuadro: null,
    setTema: aplicarTema,
    enviarSinal(aoChegar) {
      if (reduzido || !visivel) return;
      sinal = { t: 0, aoChegar };
      sinalPts.visible = true;
    },
    setDominio(on) { dominioG = on; aplicarTema(temaG); },
    setTraje(qual) { trajeG = qual; aplicarTema(temaG); },
    destruir() { rodando = false; ro.disconnect(); io.disconnect(); renderer.dispose(); },
  };
  return api;
}
