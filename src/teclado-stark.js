// Peças do teclado da seção Stacks no estilo Tony Stark: luz de estúdio, metal escovado, tecla e logo projetado.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

// Cor acesa: clareia os tons escuros, que sumiriam no metal
export function corAcesa(hex) {
  const c = new THREE.Color(hex), hsl = {};
  c.getHSL(hsl);
  return `#${c.setHSL(hsl.h, Math.min(1, hsl.s * 1.15), Math.max(0.6, hsl.l)).getHexString()}`;
}

function telaTextura(w, h, desenhar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  desenhar(c.getContext('2d'), tex);
  return tex;
}

// Logo do topo da tecla: aceso por dentro, com um halo curto na cor da tecnologia
export function texturaTecla(caminho, texto, cor) {
  return telaTextura(320, 320, (g) => {
    g.fillStyle = cor;
    g.shadowColor = cor;
    // Duas passadas: a primeira faz o halo, a segunda deixa o desenho nítido
    for (const borrao of [22, 5]) {
      g.shadowBlur = borrao;
      if (caminho) {
        g.save();
        g.translate(72, 72);
        g.scale(176 / 24, 176 / 24);
        g.fill(new Path2D(caminho));
        g.restore();
      } else {
        g.font = '700 128px "Geist Mono", monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(texto, 160, 164);
      }
    }
  });
}

export function texturaBrilho() {
  return telaTextura(128, 128, (g) => {
    const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    d.addColorStop(0, 'rgba(255,255,255,1)');
    d.addColorStop(0.35, 'rgba(255,255,255,.42)');
    d.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = d;
    g.fillRect(0, 0, 128, 128);
  });
}

// Luz de estúdio: caixas claras num ambiente escuro. São elas que desenham o reflexo no metal
export function cenaEstudio() {
  const c = new THREE.Scene();
  const caixa = (w, h, d, x, y, z, cor, forca) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    c.add(m);
  };
  caixa(30, 20, 30, 0, 0, 0, '#20242c', 1);
  caixa(9, 0.1, 2.2, -2, 9, -5, '#ffffff', 14);
  caixa(3, 0.1, 7, 6, 9, 2, '#fff1dd', 7);
  caixa(0.1, 6, 9, -13, 3, 0, '#ffffff', 4);
  caixa(0.1, 4, 7, 13, 3, -4, '#8fd0ff', 6);
  caixa(16, 2.4, 0.1, 0, 0.5, 13, '#dfe8f5', 2.6); // luz baixa de frente, para as laterais das teclas
  return c;
}

// Riscos finos do metal escovado: servem de relevo e de variação do brilho
export function texturaEscovada() {
  const t = telaTextura(512, 512, (g) => {
    g.fillStyle = '#b4b4b4';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const v = Math.random() < 0.5 ? 255 : 60;
      g.fillStyle = `rgba(${v},${v},${v},${0.03 + Math.random() * 0.09})`;
      g.fillRect(Math.random() * 640 - 128, Math.random() * 512, 60 + Math.random() * 380, 0.6 + Math.random());
    }
  });
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// Tecla de verdade: mais estreita em cima e com o topo levemente côncavo (só pela direção da luz)
export function geometriaTecla(lado = 0.98, alto = 0.52) {
  const geo = new RoundedBoxGeometry(lado, alto, lado, 6, 0.1);
  const pos = geo.attributes.position, nor = geo.attributes.normal, n = new THREE.Vector3();
  const plano = [];
  for (let i = 0; i < pos.count; i += 3) if ([0, 1, 2].every((k) => nor.getY(i + k) > 0.999)) plano.push(i, i + 1, i + 2);
  const inclina = (lado * 0.17) / 2 / alto;
  for (let i = 0; i < pos.count; i++) {
    const e = 1 - 0.17 * (pos.getY(i) / alto + 0.5);
    pos.setXYZ(i, pos.getX(i) * e, pos.getY(i), pos.getZ(i) * e);
    n.set(nor.getX(i), nor.getY(i), nor.getZ(i));
    n.y += inclina * Math.hypot(n.x, n.z);
    n.normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  for (const i of plano) {
    n.set(-pos.getX(i) * 0.5, 1, -pos.getZ(i) * 0.5).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return geo;
}
// Logo projetado: o desenho do ícone com volume, um cone de luz por baixo e o balanço devagar
export function criarHolograma(uTempo, uClaro) {
  const grupo = new THREE.Group(), frente = new THREE.Group(), giro = new THREE.Group();
  frente.rotation.x = -0.45;
  frente.add(giro);
  grupo.add(frente);
  grupo.visible = false;
  const uForca = { value: 0 };
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, side: THREE.DoubleSide, uniforms: { uTempo, uForca, uClaro },
    vertexShader: `varying vec3 vP, vN, vV;
      void main(){ vP = position; vN = normalMatrix*normal; vec4 m = modelViewMatrix*vec4(position,1.); vV = -m.xyz; gl_Position = projectionMatrix*m; }`,
    fragmentShader: `varying vec3 vP, vN, vV; uniform float uTempo, uForca, uClaro;
      void main(){
        float f = abs(dot(normalize(vN), normalize(vV)));
        float linhas = .78+.22*sin(gl_FragCoord.y*1.6 - uTempo*6.);
        float faixa = smoothstep(.12,0.,abs(fract(uTempo*.35)*1.8-.9-vP.y));
        vec3 cor = mix(vec3(.10,.50,1.), vec3(.55,.88,1.), f*.6+faixa*.5);
        cor = mix(cor, cor*vec3(.12,.42,.72), uClaro);
        gl_FragColor = vec4(cor, (.5+f*.45+faixa*.2)*linhas*uForca);
        #include <colorspace_fragment>
      }`,
  });
  const logo = new THREE.Mesh(new THREE.BufferGeometry(), mat);
  logo.renderOrder = 12;
  giro.add(logo);
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.22, 1.3, 40, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uForca, uClaro },
    vertexShader: 'varying float vT; void main(){ vT = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying float vT; uniform float uForca, uClaro;
      void main(){ gl_FragColor = vec4(mix(vec3(.4,.8,1.), vec3(.05,.35,.7), uClaro), pow(1.-vT,1.6)*.3*uForca);
        #include <colorspace_fragment>
      }`,
  }));
  cone.position.y = -0.85;
  cone.renderOrder = 11;
  grupo.add(cone);

  const prontas = new Map();
  function geometria(nome, caminho) {
    if (prontas.has(nome)) return prontas.get(nome);
    // Sem logo (PowerShell): o sinal de terminal, >_
    const d = caminho ?? 'M3 5L6 3L14 11L6 19L3 17L9 11ZM13 18H22V21H13Z';
    const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`);
    const geo = new THREE.ExtrudeGeometry(paths.flatMap((p) => SVGLoader.createShapes(p)), { depth: 2.6, bevelEnabled: false, curveSegments: 5 });
    geo.translate(-12, -12, -1.3);
    geo.scale(1 / 14, -1 / 14, 1 / 14);
    geo.computeVertexNormals();
    prontas.set(nome, geo);
    return geo;
  }

  let atual = null, forca = 0;
  return {
    grupo,
    // alvo: { nome, caminho, x, z } ou null; troca só depois de a projeção anterior apagar
    quadro(alvo, dt, tempo, giroPlaca, parado) {
      const mudou = alvo?.nome !== atual?.nome;
      forca += ((alvo && !mudou ? 1 : 0) - forca) * Math.min(1, dt * (mudou ? 22 : 9));
      if (mudou && forca < 0.08) {
        atual = alvo;
        if (alvo) logo.geometry = geometria(alvo.nome, alvo.caminho);
      }
      grupo.visible = !!atual && forca > 0.01;
      if (!grupo.visible) return;
      uForca.value = forca;
      grupo.position.set(atual.x, 1.95 + (parado ? 0 : Math.sin(tempo * 1.8) * 0.04), atual.z);
      grupo.rotation.y = -giroPlaca;
      giro.rotation.y = parado ? 0.3 : Math.sin(tempo * 0.9) * 0.75;
      giro.scale.setScalar(0.4 + forca * 0.6);
    },
    destruir() { prontas.forEach((g) => g.dispose()); },
  };
}
