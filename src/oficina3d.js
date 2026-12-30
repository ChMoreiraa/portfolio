// Oficina do "Como eu trabalho": a armadura Mark 85 vai de holograma a pronta conforme `p` (0 a 6, um inteiro por passo).
// Tudo é função pura de `p`: rolar para trás desmonta. Malha em public/oficina/mark85.bin (gerada fora do repositório).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const suave = (a, b, v) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const pulso = (a, b, c, d, v) => suave(a, b, v) * (1 - suave(c, d, v));
const mistura = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180;

const REATOR = new THREE.Vector3(0, 0.51, 0.235), AFASTADO = new THREE.Vector3(0, 0.12, 0.52);
// Juntas do lado esquerdo dele (x > 0); o direito é espelhado. Medidas na altura normalizada (-1 a 1).
const OMBRO = [0.25, 0.587, 0.0], COTOVELO = [0.33, 0.345, 0.0], PUNHO = [0.392, 0.063, 0.07], QUADRIL = [0.12, 0.0, 0.0], JOELHO = [0.14, -0.4, 0.03];
const PALMA = [0.366, -0.019, 0.088]; // centro do propulsor da mão, que em repouso olha para o corpo

// Câmera no meio de cada passo: distância, altura do alvo, giro e inclinação (graus)
const CAMERA = [
  { d: 2.1, y: 0.44, g: 10, i: 2 },
  { d: 4.9, y: 0, g: -24, i: 4 },
  { d: 6.1, y: 0.02, g: -40, i: 9 },
  { d: 5.7, y: 0.03, g: 26, i: 4 },
  { d: 3.5, y: 0.34, g: -20, i: 2 },
  { d: 5.5, y: 0.13, g: 0, i: 1 },
];

const VERT = `
  attribute float peca; invariant gl_Position;
  uniform highp sampler2D uPecas; uniform mat4 uOsso[12];
  uniform float uExp, uMonta, uSolta, uTempo;
  varying vec3 vBase; varying float vK, vMat, vOsso;
  mat3 giroPeca; vec3 centroPeca, desvioPeca; mat4 ossoPeca;
  mat3 girar(vec3 e, float a){ float s=sin(a), c=cos(a), o=1.-c;
    return mat3(o*e.x*e.x+c, o*e.x*e.y+e.z*s, o*e.z*e.x-e.y*s, o*e.x*e.y-e.z*s, o*e.y*e.y+c, o*e.y*e.z+e.x*s, o*e.z*e.x+e.y*s, o*e.y*e.z-e.x*s, o*e.z*e.z+c); }
  void preparar(){
    ivec2 i = ivec2(int(peca+.5), 0);
    vec4 a = texelFetch(uPecas, i, 0), b = texelFetch(uPecas, i+ivec2(0,1), 0), c = texelFetch(uPecas, i+ivec2(0,2), 0);
    centroPeca = a.xyz; vMat = a.w; vOsso = b.w; ossoPeca = uOsso[int(b.w+.5)];
    // cada peça tem a sua vez: a montagem sai do reator para fora e a máscara fecha por último
    float k = clamp((uMonta*1.22 - c.x)/.22, 0., 1.); vK = k;
    float volta = 1.-pow(1.-k, 3.);
    float fora = uExp*(1.-volta);
    float arco = sin(k*3.14159)*.10;
    desvioPeca = b.xyz*(fora + arco*uExp);
    desvioPeca.y += sin(uTempo*.9 + c.y*6.28)*.012*fora;
    // a manopla que falha no teste: as peças da mão e do antebraço se soltam
    float mao = step(5.5, b.w)*step(b.w, 7.5);
    desvioPeca += (b.xyz*.13 + (c.yzx-.5)*.035)*uSolta*mao;
    giroPeca = girar(normalize(c.yzx-.5+.001), (c.y-.5)*(fora*.12 + arco*6.*uExp) + uSolta*mao*(c.z-.5)*.45);
  }
  vec3 moverPeca(vec3 p){ return (ossoPeca*vec4(centroPeca + giroPeca*(p-centroPeca) + desvioPeca, 1.)).xyz; }`;

const COMUM = `
  uniform float uVarre, uExp, uMonta, uCor, uErro, uTempo, uReator, uOlhos; uniform vec2 uPalmas;
  varying vec3 vBase; varying float vK, vMat, vOsso;
  const vec3 AZUL = vec3(.13,.52,1.), CLARO = vec3(.45,.86,1.), VERMELHO = vec3(1.,.07,.025);
  float visivel(){ return vMat < .5 ? uReator : smoothstep(.02,-.02, vBase.y-uVarre); }
  float mao(){ return step(5.5,vOsso)*step(vOsso,7.5); }
  // a cor sai do reator como uma onda
  float onda(){ return length((vBase-vec3(0.,.51,.2))*vec3(1.,.86,.6)) + sin(vBase.x*31.+vBase.y*23.)*.012; }`;

// O hangar dos Projetos usa a mesma malha: um download só, com uma segunda tentativa se a rede falhar
const malhas85 = new Map();
export function carregar(url) {
  if (!malhas85.has(url)) {
    const p = ler(url).catch(() => ler(url));
    p.catch(() => malhas85.delete(url));
    malhas85.set(url, p);
  }
  return malhas85.get(url);
}

async function ler(url) {
  const [r] = await Promise.all([fetch(url), MeshoptDecoder.ready]);
  if (!r.ok) throw new Error(`mark85: ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  const n = new DataView(buf.buffer).getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + n)));
  let em = 4 + n;
  const [bp, bn, bt, bl] = h.b.map((t) => { const s = buf.subarray(em, em + t); em += t; return s; });
  const pos = new Uint8Array(h.v * 8), nor = new Uint8Array(h.v * 4), tri = new Uint8Array(h.t * 4), lin = new Uint8Array(h.l * 4);
  MeshoptDecoder.decodeVertexBuffer(pos, h.v, 8, bp);
  MeshoptDecoder.decodeVertexBuffer(nor, h.v, 4, bn);
  MeshoptDecoder.decodeIndexBuffer(tri, h.t, 4, bt);
  MeshoptDecoder.decodeIndexSequence(lin, h.l, 4, bl);
  const q = new Int16Array(pos.buffer), u = new Uint16Array(pos.buffer), nn = new Int8Array(nor.buffer);
  const P = new Float32Array(h.v * 3), N = new Float32Array(h.v * 3), I = new Float32Array(h.v);
  for (let i = 0; i < h.v; i++) {
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = (q[i * 4 + k] / 32767) * 1.1; N[i * 3 + k] = nn[i * 4 + k] / 127; }
    I[i] = u[i * 4 + 3];
  }
  const atributos = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 3), peca: new THREE.BufferAttribute(I, 1) };
  const geo = (indice) => {
    const g = new THREE.BufferGeometry();
    Object.entries(atributos).forEach(([k, a]) => g.setAttribute(k, a));
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(indice.buffer), 1));
    return g;
  };
  return { cheia: geo(tri), linhas: geo(lin), pecas: h.pecas };
}

// Por peça: centro + material · desvio na vista explodida + osso · vez na montagem + sorteios
function texturaPecas(pecas) {
  const n = pecas.length, d = new Float32Array(n * 3 * 4);
  let semente = 7;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const longe = pecas.map(([x, y, z, , osso]) => Math.hypot(x, y - 0.51, z * 0.5) + (osso === 1 ? 1.1 : 0));
  const max = Math.max(...longe);
  pecas.forEach(([x, y, z, mat, osso], i) => {
    d.set([x, y, z, mat], i * 4);
    const eixo = osso >= 8 ? Math.sign(x) * 0.13 : osso >= 2 ? Math.sign(x) * 0.34 : 0;
    const fora = [(x - eixo) * 1.1 + x * 0.75, y * 0.24, z * 1.9 + (z >= 0 ? 0.1 : -0.1)];
    d.set([...fora, osso], (n + i) * 4);
    d.set([lim((longe[i] / max) * 0.94 + sorte() * 0.06), sorte(), sorte(), sorte()], (2 * n + i) * 4);
  });
  const t = new THREE.DataTexture(d, n, 3, THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

function brilho() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  [[0, 1], [0.12, 0.75], [0.35, 0.22], [1, 0]].forEach(([p, a]) => g.addColorStop(p, `rgba(255,255,255,${a})`));
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export async function criarOficina3d(canvas, url) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  const { cheia, linhas, pecas } = await carregar(url);

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
  const pmrem = new THREE.PMREMGenerator(renderer);
  cena.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();
  const chave = new THREE.DirectionalLight('#fff1e0', 1.9); chave.position.set(2.5, 3, 4);
  const recorte = new THREE.DirectionalLight('#4aa8ff', 4); recorte.position.set(-3, 1.5, -3);
  const recorte2 = new THREE.DirectionalLight('#7f8dff', 1.4); recorte2.position.set(3, 0.5, -3);
  cena.add(chave, recorte, recorte2);

  const ossos = Array.from({ length: 12 }, () => new THREE.Matrix4());
  const u = { uPecas: { value: texturaPecas(pecas) }, uOsso: { value: ossos } };
  u.uPalmas = { value: new THREE.Vector2() }; // propulsor da mão direita e da esquerda
  ['uExp', 'uMonta', 'uSolta', 'uTempo', 'uVarre', 'uCor', 'uErro', 'uReator', 'uOlhos'].forEach((k) => { u[k] = { value: 0 }; });

  const base = { side: THREE.DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const armadura = new THREE.MeshStandardMaterial({ ...base, metalness: 1, roughness: 0.3, envMapIntensity: 0.85, depthWrite: false, depthFunc: THREE.LessEqualDepth });
  armadura.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT}`)
      .replace('#include <beginnormal_vertex>', 'preparar(); vBase = position; vec3 objectNormal = mat3(ossoPeca)*(giroPeca*normal);')
      .replace('#include <begin_vertex>', 'vec3 transformed = moverPeca(position);');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMUM}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float vis = visivel(); if (vis < .01) discard;
        diffuseColor.rgb = vMat < .5 ? vec3(.42,.45,.50) : vMat < 1.5 ? vec3(.36,.012,.016) : vMat < 2.5 ? vec3(.62,.34,.09) : vMat < 3.5 ? vec3(.16,.17,.19) : vec3(.02,.05,.07);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat < 1.5 ? .27 : vMat < 2.5 ? .30 : .42;')
      .replace('#include <opaque_fragment>', `
        float borda = pow(1.-abs(dot(normal, normalize(vViewPosition))), 2.2);
        float lum = dot(outgoingLight, vec3(.3,.5,.2));
        float linhas = .82+.18*sin(gl_FragCoord.y*1.6 - uTempo*5.);
        float erro = uErro*mao();
        float quente = smoothstep(0.,.3,erro); // a cor vira vermelho por inteiro; o que pisca é só a força
        vec3 tom = mix(AZUL, VERMELHO, quente)*(1.-quente*.55+erro*.6), tomClaro = mix(CLARO, vec3(1.,.20,.07), quente);
        float k = vK;
        // holograma: vidro azul que engrossa quando a peça encaixa
        vec3 holo = (tom*(.10+borda*1.15+lum*.55*max(k,uExp*.5)+erro*.10) + tomClaro*borda*borda*.9)*linhas;
        float ah = (mix(.05+borda*.30+uExp*.20, .62+borda*.38, k) + erro*.12);
        float chega = smoothstep(.80,.98,k)*(1.-smoothstep(.98,1.,k)); holo += tomClaro*chega*1.6; ah = max(ah, chega*.9);
        float varrendo = exp(-pow((vBase.y-uVarre)/.035,2.)); holo += CLARO*varrendo*1.5; ah = max(ah, varrendo*.8);
        // luzes: reator, olhos e frestas
        float acesa = vMat > 3.5 ? (vOsso > .5 && vOsso < 1.5 ? uOlhos : uReator*step(length(vBase.xy-vec2(0.,.51)),.09) + uCor*.3) : 0.;
        if (vMat > 3.5 && vOsso > 6.5 && vOsso < 7.5) acesa = uPalmas.x; else if (vMat > 3.5 && vOsso > 3.5 && vOsso < 4.5) acesa = uPalmas.y;
        float d = onda(), raio = uCor*2.05-.05;
        float pintado = 1.-smoothstep(raio-.02, raio, d);
        vec3 final = mix(holo, outgoingLight, pintado);
        float af = mix(ah, 1., pintado);
        if (vMat < .5) { final = mix(outgoingLight*.8 + AZUL*(.12+borda*.8)*uReator, final, step(.001,uCor)*pintado); af = 1.; }
        float frente = exp(-pow((d-raio)/.045,2.))*step(.01,uCor)*step(uCor,.995);
        final += vec3(1.,.72,.34)*frente*2.2; af = max(af, frente);
        final += tomClaro*lim01(acesa)*2.6; af = max(af, lim01(acesa));
        gl_FragColor = vec4(final, af*vis);`)
      .replace('void main() {', 'float lim01(float x){ return clamp(x,0.,1.); }\nvoid main() {');
  };

  const sombraVert = `${VERT} void main(){ preparar(); vBase = position; vec4 mv = modelViewMatrix*vec4(moverPeca(position),1.); gl_Position = projectionMatrix*mv; }`;
  // Só profundidade: esconde o que está atrás, para a transparência não virar bagunça
  const fundo = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.DoubleSide, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 6,
    vertexShader: sombraVert, fragmentShader: `${COMUM} void main(){ if (visivel() < .5) discard; gl_FragColor = vec4(0.); }`,
  });
  const planta = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: sombraVert,
    fragmentShader: `${COMUM} void main(){
      float vis = visivel(), erro = uErro*mao(); if (vis < .01 || vMat < .5) discard;
      float pintado = 1.-smoothstep(uCor*2.05-.07, uCor*2.05-.05, onda());
      float a = vis*mix(.34, .55, uExp*(1.-vK))*mix(1., .5, vK)*(1.-pintado);
      gl_FragColor = vec4(mix(mix(AZUL, CLARO, .55), VERMELHO*1.2, smoothstep(0.,.3,erro)), a);
      #include <colorspace_fragment>
    }`,
  });

  const boneco = new THREE.Group();
  const malhas = [new THREE.Mesh(cheia, fundo), new THREE.Mesh(cheia, armadura), new THREE.LineSegments(linhas, planta)];
  malhas.forEach((m, i) => { m.renderOrder = i; m.frustumCulled = false; boneco.add(m); });
  cena.add(boneco);

  // Base do projetor: anéis e marcas no chão
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uTempo: u.uTempo, uForca: { value: 0 }, uJato: { value: 0 }, uTom: { value: new THREE.Color(0.2, 0.62, 1) } },
    vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float uTempo, uForca, uJato; uniform vec3 uTom;
      float anel(float r, float c, float l){ return smoothstep(l, 0., abs(r-c)); }
      void main(){ float r = length(v), a = atan(v.y, v.x);
        float s = anel(r,.62,.006) + anel(r,1.05,.005)*.7 + anel(r,1.5,.004)*.4;
        s += anel(r,.84,.05)*step(.5, fract((a+uTempo*.12)*9.549))*.28;
        s += anel(r,1.28,.03)*step(.82, fract((a-uTempo*.07)*15.915))*.5;
        s += exp(-r*r*5.)*.22;
        // os jatos das botas batem no chão: dois clarões e ondas que se abrem
        float q = min(length((v-vec2(-.16,0.))*vec2(1.,1.3)), length((v-vec2(.16,0.))*vec2(1.,1.3)));
        float onda = fract(uTempo*.9), onda2 = fract(uTempo*.9+.5);
        float j = exp(-q*q*26.)*1.3 + exp(-r*r*3.)*.35 + anel(r,.2+onda*1.1,.05)*(1.-onda)*.5 + anel(r,.2+onda2*1.1,.05)*(1.-onda2)*.5;
        gl_FragColor = vec4(mix(uTom, vec3(.6,.9,1.), clamp(j*uJato,0.,1.)), (s*uForca + j*uJato)*smoothstep(1.7,1.1,r)); }`,
  }));
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -1.03;
  cena.add(chao);
  const varredura = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.635, 96), new THREE.MeshBasicMaterial({ color: '#8fe0ff', transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  varredura.rotation.x = -Math.PI / 2;
  cena.add(varredura);

  const tex = brilho();
  const luz = (cor, pai = boneco) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: cor, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.renderOrder = 5; pai.add(s); return s;
  };
  const gPeito = luz('#7fd8ff'), gPalmaD = luz('#9fe4ff'), gPalmaE = luz('#9fe4ff'), gPeD = luz('#9fe4ff'), gPeE = luz('#9fe4ff');
  gPeito.position.copy(REATOR);
  gPeD.material.depthTest = gPeE.material.depthTest = true; // o clarão fica atrás da bota
  const gOlhos = [luz('#bfefff'), luz('#bfefff')];

  // Disparo da palma: feixe que se abre para a frente e anéis de choque, presos ao osso da mão
  const uTiro = { uForca: { value: 0 }, uAnda: { value: 0 }, uTempo: u.uTempo };
  const tiro = new THREE.Group();
  const aditivo = { uniforms: uTiro, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending };
  const feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.03, 1.5, 40, 1, true).translate(0, 0.75, 0), new THREE.ShaderMaterial({
    ...aditivo,
    vertexShader: 'varying vec2 v; varying float b; void main(){ v = uv; vec4 m = modelViewMatrix*vec4(position,1.); b = abs(dot(normalize(normalMatrix*normal), normalize(-m.xyz))); gl_Position = projectionMatrix*m; }',
    fragmentShader: `varying vec2 v; varying float b; uniform float uForca, uTempo;
      void main(){ float a = pow(1.-v.y, 1.8)*pow(b, 1.3)*(.75+.25*sin(v.y*46.-uTempo*38.));
        gl_FragColor = vec4(mix(vec3(.25,.7,1.), vec3(1.), (1.-v.y)*.6), a*uForca*.8); }`,
  }));
  const aneis = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    ...aditivo,
    vertexShader: 'varying vec2 v; void main(){ v = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 v; uniform float uForca, uAnda;
      float anel(float r, float c, float l){ return exp(-pow((r-c)/l, 2.)); }
      void main(){ float r = length(v), s = anel(r, .12+uAnda*.8, .025)*(1.-uAnda) + anel(r, .08+uAnda*.5, .02)*(1.-uAnda)*.7;
        gl_FragColor = vec4(vec3(.55,.88,1.), s*uForca*smoothstep(1.,.85,r)); }`,
  }));
  aneis.position.y = 0.03;
  tiro.add(feixe, aneis);
  tiro.children.forEach((m) => { m.renderOrder = 4; m.frustumCulled = false; });
  tiro.matrixAutoUpdate = false;
  boneco.add(tiro);
  // Em repouso a palma direita olha para +x: o eixo do disparo (y) deita nessa direção, no centro do propulsor
  const MIRA = new THREE.Matrix4().makeRotationZ(-Math.PI / 2).setPosition(-PALMA[0], PALMA[1], PALMA[2]);

  // Faíscas do curto na palma: riscos que saltam, caem e somem. Tudo no shader, a partir do tempo e de um sorteio
  const nF = 64, semF = new Float32Array(nF * 2 * 4);
  for (let i = 0; i < nF; i++) {
    const s = [Math.random(), Math.random(), Math.random()];
    semF.set([...s, 0, ...s, 1], i * 8);
  }
  const gFaisca = new THREE.BufferGeometry();
  gFaisca.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nF * 2 * 3), 3));
  gFaisca.setAttribute('sem', new THREE.BufferAttribute(semF, 4));
  const uFaisca = { uForca: { value: 0 }, uTempo: u.uTempo, uPalma: { value: new THREE.Vector3() }, uSentido: { value: new THREE.Vector3(0, 0, 1) } };
  const faiscas = new THREE.LineSegments(gFaisca, new THREE.ShaderMaterial({
    uniforms: uFaisca, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 sem; uniform float uTempo; uniform vec3 uPalma, uSentido; varying float a;
      void main(){ float vida = fract(uTempo*(1.3+sem.x*1.2)+sem.y), t = max(0., vida - sem.w*.07);
        vec3 d = normalize(uSentido*.9 + vec3(sem.y-.5, sem.z-.35, sem.x-.5)*2.2)*(.35+sem.z*.5);
        vec3 q = uPalma + d*t*(1.-t*.35) + vec3(0.,-.55*t*t,0.);
        a = (1.-vida)*(1.-sem.w*.5); gl_Position = projectionMatrix*modelViewMatrix*vec4(q,1.); }`,
    fragmentShader: 'varying float a; uniform float uForca; void main(){ gl_FragColor = vec4(mix(vec3(1.,.38,.10), vec3(1.,.95,.75), a), min(1., sqrt(a)*1.5)*uForca); }',
  }));
  faiscas.frustumCulled = false; faiscas.renderOrder = 6;
  boneco.add(faiscas);

  // Jatos do voo (palmas e botas): chama azul com miolo branco, que treme e se afina até sumir
  const perfil = Array.from({ length: 25 }, (_, i) => { const k = i / 24; return new THREE.Vector2((0.62 + 0.75 * Math.sin(Math.min(1, k * 2.6) * Math.PI * 0.5)) * (1 - k) ** 0.75 + 0.004, k); });
  const formaJato = new THREE.LatheGeometry(perfil, 28);
  const VERT_JATO = `varying float t, b, alto; uniform float uTempo, uFase;
    void main(){ t = position.y; vec3 q = position;
      q.xz *= 1. + .10*sin(t*17.-uTempo*34.+uFase) + .05*sin(t*41.-uTempo*57.);
      q.xz += t*t*.35*vec2(sin(uTempo*9.+uFase), cos(uTempo*7.3+uFase));
      q.y *= 1. + .07*sin(uTempo*23.+uFase);
      alto = (modelMatrix*vec4(q,1.)).y;
      vec4 m = modelViewMatrix*vec4(q,1.); b = abs(dot(normalize(normalMatrix*normal), normalize(-m.xyz))); gl_Position = projectionMatrix*m; }`;
  const FRAG_JATO = `varying float t, b, alto; uniform float uForca, uTempo, uFase, uMiolo;
    void main(){
      float nos = pow(.5+.5*cos(t*34.-uTempo*2.), 4.)*(1.-t);
      vec3 cor = mix(mix(vec3(.55,.9,1.), vec3(.06,.32,1.), smoothstep(0.,.75,t)), vec3(1.), uMiolo*(1.-t*.7));
      float a = pow(b, mix(1.7,.8,uMiolo))*pow(1.-t, mix(1.3,.9,uMiolo))*(.72+nos*.6);
      gl_FragColor = vec4(cor, a*uForca*smoothstep(-1.03,-.97,alto)); }`; // o chão corta a chama
  function criarJato(raio, comprimento, fase) {
    const grupo = new THREE.Group(), forca = { value: 0 };
    [[1, 1, 0], [0.42, 0.62, 1]].forEach(([r, c, miolo]) => {
      const m = new THREE.Mesh(formaJato, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTempo: u.uTempo, uForca: forca, uFase: { value: fase }, uMiolo: { value: miolo } }, vertexShader: VERT_JATO, fragmentShader: FRAG_JATO,
      }));
      m.scale.set(raio * r, comprimento * c, raio * r);
      m.renderOrder = 4; m.frustumCulled = false;
      grupo.add(m);
    });
    grupo.matrixAutoUpdate = false;
    boneco.add(grupo);
    return { grupo, forca };
  }
  // [jato, osso, onde encaixa em repouso (o eixo y do jato é o sentido da chama)]
  const saida = (x, y, z, rx, rz) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z);
  const JATOS = [
    [criarJato(0.042, 0.56, 0), 7, saida(-PALMA[0], PALMA[1], PALMA[2], 0, -Math.PI / 2)],
    [criarJato(0.042, 0.56, 2), 4, saida(PALMA[0], PALMA[1], PALMA[2], 0, Math.PI / 2)],
    [criarJato(0.066, 0.85, 4), 11, saida(-0.143, -0.985, 0.02, Math.PI, 0)],
    [criarJato(0.066, 0.85, 5), 9, saida(0.143, -0.985, 0.02, Math.PI, 0)],
  ];
  // A luz dos jatos bate na própria armadura
  const luzJatos = [[0, -1.12, 0.45], [-0.5, -0.25, 0.3], [0.5, -0.25, 0.3]].map((pos) => {
    const l = new THREE.PointLight('#58bcff', 0, 1.6, 1.6); l.position.set(...pos); boneco.add(l); return l;
  });

  /* ---------- Pose ---------- */
  const E = new THREE.Euler(), G = new THREE.Matrix4(), T1 = new THREE.Matrix4(), T2 = new THREE.Matrix4();
  function dobrar(i, pai, junta, lado, rx, ry, rz) {
    const [x, y, z] = [junta[0] * lado, junta[1], junta[2]];
    G.makeRotationFromEuler(E.set(rx * RAD, ry * RAD * lado, rz * RAD * lado, 'XYZ'));
    ossos[i].multiplyMatrices(T1.makeTranslation(x, y, z), G).multiply(T2.makeTranslation(-x, -y, -z));
    if (pai != null) ossos[i].premultiply(ossos[pai]);
  }
  // Mão erguida no teste: cada osso vai do repouso a uma direção no espaço (para onde aponta e para onde vira a "palma")
  const vet = (a) => new THREE.Vector3(...a).normalize();
  const base3 = (dir, ref) => {
    const d = vet(dir), r = vet(ref).addScaledVector(d, -vet(ref).dot(d)).normalize();
    return new THREE.Matrix4().makeBasis(d, r, d.clone().cross(r));
  };
  const giroEntre = (d0, r0, d1, r1) => new THREE.Quaternion().setFromRotationMatrix(base3(d1, r1).multiply(base3(d0, r0).transpose()));
  const espelho = ([x, y, z]) => new THREE.Vector3(-x, y, z);
  const ERGUIDO = [
    [5, null, espelho(OMBRO), giroEntre([-0.08, -0.24, 0], [1, 0, 0], [-0.62, -0.38, 0.68], [0.75, -0.1, 0.6])],
    [6, 5, espelho(COTOVELO), giroEntre([-0.062, -0.282, 0.07], [1, 0, 0], [-0.2, 0.34, 0.92], [0.7, -0.7, 0])],
    [7, 6, espelho(PUNHO), giroEntre([-0.035, -0.22, 0.07], [1, 0, 0], [-0.1, 0.98, -0.12], [-0.42, 0.05, 0.9])],
  ];
  // Voo: braços abertos para baixo, palmas para o chão e pontas dos dedos para fora
  const VOANDO = [
    [5, null, espelho(OMBRO), giroEntre([-0.08, -0.24, 0], [1, 0, 0], [-0.5, -0.84, -0.12], [0.86, -0.5, 0.1])],
    [6, 5, espelho(COTOVELO), giroEntre([-0.062, -0.282, 0.07], [1, 0, 0], [-0.42, -0.84, 0.34], [0.72, -0.5, -0.3])],
    [7, 6, espelho(PUNHO), giroEntre([-0.035, -0.22, 0.07], [1, 0, 0], [-0.72, 0.1, 0.68], [0.12, -0.99, 0.12])],
  ];
  const outroLado = (pose) => pose.map(([i, pai, j, q]) => [i - 3, pai == null ? null : pai - 3, new THREE.Vector3(-j.x, j.y, j.z), new THREE.Quaternion(q.x, -q.y, -q.z, q.w)]);
  const VOANDO_E = outroLado(VOANDO);
  const Q = new THREE.Quaternion(), J = new THREE.Vector3();
  function erguer(pose, b) {
    pose.forEach(([i, pai, junta, giro]) => {
      J.copy(junta);
      if (pai != null) J.applyMatrix4(ossos[pai]);
      ossos[i].makeRotationFromQuaternion(Q.identity().slerp(giro, b)).setPosition(J).multiply(T2.makeTranslation(-junta.x, -junta.y, -junta.z));
    });
  }
  function posar(braco, voo, abre, tranco) {
    dobrar(1, null, [0, 0.8, 0], 1, voo * 5, braco * -10, 0);
    erguer(VOANDO_E, abre);
    if (braco > 0) erguer(ERGUIDO, braco - tranco); else erguer(VOANDO, abre);
    [[8, 1], [10, -1]].forEach(([o, lado]) => {
      const f = lado > 0 ? 1 : 0.45;
      dobrar(o, null, QUADRIL, lado, voo * -9 * f, 0, voo * 3);
      dobrar(o + 1, o, JOELHO, lado, voo * 11 * f, 0, 0);
    });
  }
  const V = new THREE.Vector3();
  const noOsso = (alvo, ponto, osso, lado = 1) => alvo.set(ponto[0] * lado, ponto[1], ponto[2]).applyMatrix4(ossos[osso]);

  /* ---------- Quadro ---------- */
  let larg = 1, alt = 1, desvioX = 0, desvioY = 0, afasta = 1;
  function medir({ deitado }) {
    larg = canvas.clientWidth || 1; alt = canvas.clientHeight || 1;
    renderer.setSize(larg, alt, false);
    camera.aspect = larg / alt;
    // deitado, a armadura fica à direita do texto; em pé, na parte de cima
    desvioX = deitado ? -larg * 0.17 : 0;
    desvioY = deitado ? -34 : alt * 0.165; // desce um pouco por causa do menu fixo
    afasta = deitado ? Math.max(1.1, 1.35 / camera.aspect) : Math.max(1.6, 1 / camera.aspect);
    camera.setViewOffset(larg, alt, desvioX, desvioY, larg, alt);
  }
  const alvo = new THREE.Vector3();
  function quadro(p, tempo, giroMao = 0) {
    const i = lim(p - 0.5, 0, 5), a = Math.floor(i), b = Math.min(5, a + 1), f = suave(0.12, 0.88, i - a);
    const c = Object.fromEntries(Object.keys(CAMERA[0]).map((k) => [k, mistura(CAMERA[a][k], CAMERA[b][k], f)]));

    const giroTiro = 30 * pulso(4.6, 4.76, 4.95, 5.25, p); // no disparo a câmera dá a volta para o feixe aparecer
    const varre = suave(0.95, 1.72, p), cor = suave(5.03, 5.5, p), voo = suave(5.52, 5.88, p);
    const braco = pulso(4.0, 4.28, 4.96, 5.3, p), falha = pulso(4.33, 4.38, 4.6, 4.68, p), solta = pulso(4.38, 4.46, 4.54, 4.66, p);
    u.uTempo.value = tempo;
    u.uReator.value = suave(0.02, 0.3, p) * (p < 0.42 && p > 0.05 ? 0.75 + 0.25 * Math.sin(p * 190) : 1);
    u.uVarre.value = mistura(-1.12, 1.2, varre);
    u.uExp.value = suave(1.92, 2.45, p);
    u.uMonta.value = lim((p - 2.98) / 0.9);
    u.uSolta.value = solta;
    u.uErro.value = falha * (0.72 + 0.28 * Math.sin(tempo * 22));
    u.uCor.value = cor;
    u.uOlhos.value = suave(5.42, 5.5, p);
    // o braço dá um tranco quando falha e fica tremendo até o ajuste
    const tranco = pulso(4.33, 4.36, 4.38, 4.46, p) * 0.09 + falha * 0.008 * Math.sin(tempo * 47);
    posar(braco, voo, suave(5.3, 5.5, p), tranco); // os braços abrem antes de os jatos acenderem

    boneco.position.y = voo * (0.31 + Math.sin(tempo * 1.3) * 0.022);
    boneco.rotation.set(falha * Math.sin(tempo * 41) * 0.004, giroMao, voo * Math.sin(tempo * 0.8) * 0.012);
    chao.material.uniforms.uForca.value = suave(0.7, 1.1, p) * 0.95;
    chao.material.uniforms.uTom.value.setRGB(mistura(0.2, 1, falha), mistura(0.62, 0.14, falha), mistura(1, 0.08, falha));
    const passando = pulso(0.95, 1.02, 1.66, 1.74, p);
    varredura.visible = passando > 0;
    varredura.position.y = u.uVarre.value;
    varredura.material.opacity = passando;

    // os jatos acendem um pouco antes de ele sair do chão e dão um arranque mais forte na subida
    const jato = suave(5.46, 5.56, p), arranque = pulso(5.5, 5.58, 5.66, 5.84, p);
    const pulsa = 0.94 + 0.06 * Math.sin(tempo * 3);
    // o brilho acompanha o reator, que se afasta na planta e é o primeiro a voltar
    gPeito.position.copy(REATOR).addScaledVector(AFASTADO, u.uExp.value * (1 - lim((u.uMonta.value * 1.22 - 0.05) / 0.22)) ** 3);
    gPeito.scale.setScalar((0.42 - 0.12 * suave(0.6, 1.2, p) + voo * 0.14) * pulsa);
    gPeito.material.opacity = u.uReator.value * mistura(0.85, 0.6, suave(0.6, 1.2, p));
    // de costas, o brilho do peito e dos olhos não atravessa o corpo
    const frente = suave(0, 0.5, Math.cos(giroMao - c.g * RAD));
    gPeito.material.opacity *= frente;
    gOlhos.forEach((s, k) => {
      noOsso(s.position, [0.039, 0.871, 0.19], 1, k ? 1 : -1);
      s.scale.set(0.13, 0.05, 1);
      s.material.opacity = u.uOlhos.value * frente * 0.5;
    });
    // teste: na 1ª vez o propulsor engasga em vermelho; ajustado, dispara azul
    const carga = pulso(4.2, 4.31, 4.33, 4.36, p), engasgo = pulso(4.32, 4.35, 4.5, 4.62, p) * (0.55 + 0.45 * Math.sin(tempo * 31) * Math.sin(tempo * 13));
    const recarga = pulso(4.64, 4.72, 4.92, 5.02, p), dispara = pulso(4.72, 4.77, 4.88, 4.98, p);
    const forca = Math.max(carga, engasgo, recarga);
    u.uPalmas.value.set(Math.max(forca, suave(5.4, 5.5, p)), suave(5.4, 5.5, p));
    noOsso(gPalmaD.position, PALMA, 7, -1);
    gPalmaD.material.color.set(engasgo > Math.max(carga, recarga) ? '#ff3a24' : '#9fe4ff');
    gPalmaD.scale.setScalar(0.16 + forca * 0.12 + dispara * (0.34 + 0.05 * Math.sin(tempo * 40)) + voo * 0.1);
    gPalmaD.material.opacity = Math.max(forca * 0.9, voo * 0.6);
    faiscas.visible = falha > 0.001;
    if (faiscas.visible) {
      uFaisca.uForca.value = falha;
      uFaisca.uPalma.value.copy(gPalmaD.position);
      uFaisca.uSentido.value.set(1, 0, 0).transformDirection(ossos[7]);
    }
    tiro.visible = dispara > 0.001;
    if (tiro.visible) {
      uTiro.uForca.value = dispara;
      uTiro.uAnda.value = (tempo * 1.6) % 1;
      tiro.matrix.multiplyMatrices(ossos[7], MIRA);
    }
    noOsso(gPalmaE.position, PALMA, 4);
    gPalmaE.scale.setScalar(0.26);
    gPalmaE.material.opacity = voo * 0.6;
    [[gPeE, 9, 1], [gPeD, 11, -1]].forEach(([s, o, lado]) => {
      noOsso(s.position, [0.143, -1.03, 0.02], o, lado);
      s.scale.setScalar(0.42 * pulsa);
      s.material.opacity = jato * 0.8;
    });
    JATOS.forEach(([j, osso, encaixe]) => {
      j.grupo.visible = jato > 0.001;
      j.forca.value = jato * (1 + arranque * 0.5);
      j.grupo.matrix.multiplyMatrices(ossos[osso], encaixe).scale(V.set(1 + arranque * 0.25, 0.25 + 0.75 * jato + arranque * 0.35, 1 + arranque * 0.25));
    });
    const treme = 0.9 + 0.1 * Math.sin(tempo * 37) * Math.sin(tempo * 23);
    luzJatos.forEach((l, k) => { l.intensity = jato * treme * (k ? 0.5 : 1.1); });
    chao.material.uniforms.uJato.value = jato * treme * 0.8;

    const g = (c.g + giroTiro) * RAD, inc = c.i * RAD, d = c.d * afasta;
    alvo.set(0, c.y, 0);
    camera.position.set(Math.sin(g) * Math.cos(inc) * d, c.y + Math.sin(inc) * d, Math.cos(g) * Math.cos(inc) * d);
    camera.lookAt(alvo);
    renderer.render(cena, camera);
  }

  // Onde um ponto da armadura cai na tela (px do canvas), para as etiquetas acompanharem
  function projetar([x, y, z], osso = 0) {
    V.set(x, y, z).applyMatrix4(ossos[osso]).applyMatrix4(boneco.matrixWorld).project(camera);
    return { x: ((V.x + 1) / 2) * larg, y: ((1 - V.y) / 2) * alt };
  }
  // Aparelho lento: menos pixels, mesma cena
  function aliviar() { renderer.setPixelRatio(1); renderer.setSize(larg, alt, false); }
  return { medir, quadro, projetar, aliviar };
}
