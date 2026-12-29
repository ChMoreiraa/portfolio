// Reator Arc do teclado: bobinas de cobre, anéis de aço, núcleo aceso e vidro por cima.
// Parado ele gira devagar; no clique acelera, carrega e solta uma descarga.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const AZUL = new THREE.Color('#5cc4ff'), BRANCO = new THREE.Color('#f4fbff');
const CARGA = 1.5, VOLTA = 2.4; // segundos até a descarga e até voltar ao ritmo normal

function textura(w, h, desenhar) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  desenhar(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Repete uma peça em volta do eixo. aoPor ajusta a posição de cada cópia
function emVolta(geo, mat, n, aoPor) {
  const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1);
    aoPor(o, i);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  return m;
}
const noRaio = (o, a, r, y) => { o.position.set(Math.cos(a) * r, y, Math.sin(a) * r); o.rotation.y = -a; };

export function criarReator({ brilhoTex, escovado }) {
  const grupo = new THREE.Group();
  const metal = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness, ...extra });
  const aco = metal('#a4abb5', 0.3), acoEscuro = metal('#3b414c', 0.42), cobre = metal('#c8733a', 0.32);
  const ouro = metal('#d39052', 0.34, { roughnessMap: escovado, bumpMap: escovado, bumpScale: 0.4 });
  const sombra = (m) => { m.castShadow = m.receiveShadow = true; return m; };
  const deitado = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };

  // Moldura torneada e parafusos
  const perfil = [[0.6, -0.02], [0.6, 0.1], [0.625, 0.125], [0.65, 0.125], [0.665, 0.105], [0.74, 0.1], [0.775, 0.075], [0.79, 0.03], [0.79, -0.02]].reverse().map(([x, y]) => new THREE.Vector2(x, y)); // de fora para dentro: é o que vira a face para cima
  grupo.add(sombra(new THREE.Mesh(new THREE.LatheGeometry(perfil, 72), ouro)));
  const giroDe = (n, desvio = 0) => (i) => (i / n) * Math.PI * 2 + desvio;
  const a12 = giroDe(12, 0.13), a10 = giroDe(10), a24 = giroDe(24), a3 = giroDe(3, -Math.PI / 2);
  grupo.add(emVolta(new THREE.CylinderGeometry(0.022, 0.024, 0.024, 6), aco, 12, (o, i) => { noRaio(o, a12(i), 0.705, 0.11); }));

  // Fundo: poço escuro com o anel de luz
  grupo.add(deitado(new THREE.CircleGeometry(0.61, 56), acoEscuro, 0));
  const luzAnel = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    map: textura(512, 512, (g) => {
      const d = g.createRadialGradient(256, 256, 0, 256, 256, 256);
      [[0, 0.9], [0.4, 0.55], [0.52, 0.8], [0.7, 1], [0.82, 1], [0.93, 0.45], [1, 0]].forEach(([p, a]) => d.addColorStop(p, `rgba(255,255,255,${a})`));
      g.fillStyle = d;
      g.fillRect(0, 0, 512, 512);
    }),
  });
  grupo.add(deitado(new THREE.PlaneGeometry(1.2, 1.2), luzAnel, 0.008));

  // Rotor: dez bobinas enroladas em fio de cobre, presas por grampos
  const rotor = new THREE.Group(), FIOS = 8;
  rotor.add(emVolta(new THREE.TorusGeometry(0.075, 0.0095, 6, 18), cobre, 10 * FIOS, (o, i) => {
    noRaio(o, a10(Math.floor(i / FIOS)) + ((i % FIOS) - (FIOS - 1) / 2) * 0.04, 0.47, 0.055);
    o.scale.set(1, 0.55, 1);
  }));
  rotor.add(emVolta(new RoundedBoxGeometry(0.19, 0.1, 0.028, 2, 0.01), aco, 20, (o, i) => {
    noRaio(o, a10(Math.floor(i / 2)) + (i % 2 ? 0.185 : -0.185), 0.47, 0.055);
  }));
  const trilho = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.016, 8, 72), acoEscuro);
  trilho.rotation.x = Math.PI / 2;
  trilho.position.y = 0.055;
  rotor.add(trilho);
  grupo.add(rotor);

  // Anel dentado de dentro: gira ao contrário
  const engrenagem = new THREE.Group();
  const anel = new THREE.Mesh(new THREE.LatheGeometry([[0.265, 0.02], [0.265, 0.1], [0.28, 0.115], [0.315, 0.115], [0.33, 0.095], [0.33, 0.02]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 64), aco);
  engrenagem.add(anel, emVolta(new THREE.BoxGeometry(0.03, 0.05, 0.03), acoEscuro, 24, (o, i) => noRaio(o, a24(i), 0.335, 0.075)));
  grupo.add(engrenagem);

  // Três garras paradas, da moldura até o anel
  grupo.add(sombra(emVolta(new RoundedBoxGeometry(0.33, 0.03, 0.06, 2, 0.012), aco, 3, (o, i) => noRaio(o, a3(i), 0.465, 0.125))));

  // Núcleo: lente com malha de colmeia, sobe quando carrega
  const nucleo = new THREE.Group();
  const luzNucleo = new THREE.MeshBasicMaterial({
    toneMapped: false,
    map: textura(256, 256, (g) => {
      const d = g.createRadialGradient(128, 128, 10, 128, 128, 128);
      d.addColorStop(0, '#ffffff'); d.addColorStop(0.6, '#dff4ff'); d.addColorStop(1, '#6fc4f5');
      g.fillStyle = d;
      g.fillRect(0, 0, 256, 256);
      g.strokeStyle = 'rgba(30,80,120,.5)';
      g.lineWidth = 3;
      const r = 17, lx = r * Math.sqrt(3);
      for (let y = 0, l = 0; y < 280; y += r * 1.5, l++) {
        for (let x = l % 2 ? lx / 2 : 0; x < 290; x += lx) {
          g.beginPath();
          for (let k = 0; k <= 6; k++) g.lineTo(x + r * Math.sin((k * Math.PI) / 3), y + r * Math.cos((k * Math.PI) / 3));
          g.stroke();
        }
      }
    }),
  });
  nucleo.add(deitado(new THREE.CircleGeometry(0.2, 48), luzNucleo, 0.09));
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.02, 10, 56), aco);
  aro.rotation.x = Math.PI / 2;
  aro.position.y = 0.09;
  nucleo.add(aro);
  grupo.add(nucleo);

  // Vidro: só o reflexo das luzes do estúdio
  const vidro = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: '#dff1ff', metalness: 1, roughness: 0.04, transparent: true, opacity: 0.13, depthWrite: false }),
  );
  vidro.scale.y = 0.24;
  vidro.position.y = 0.12;
  vidro.renderOrder = 4;
  grupo.add(vidro);

  const halo = deitado(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: brilhoTex, color: AZUL, transparent: true, depthWrite: false, toneMapped: false }), 0.29);
  halo.renderOrder = 5;
  // Coluna de luz da descarga
  const uFeixe = { value: 0 };
  const feixe = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.42, 3.2, 40, 1, true), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uF: uFeixe },
    vertexShader: 'varying float vT; void main(){ vT = uv.y; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying float vT; uniform float uF; void main(){ gl_FragColor = vec4(mix(vec3(.9,.98,1.), vec3(.3,.72,1.), vT), pow(1.-vT, 1.8)*.55*uF); }',
  }));
  feixe.position.y = 1.7;
  feixe.renderOrder = 6;
  const lampada = new THREE.PointLight(AZUL, 2, 6, 1.8);
  lampada.position.y = 0.75;
  grupo.add(halo, feixe, lampada);

  // Tubos de energia dos dois lados, com braçadeiras, e a gravação
  const luzTubo = new THREE.MeshBasicMaterial({ toneMapped: false });
  for (const lado of [-1, 1]) {
    const x = lado * 1.98;
    const canal = sombra(new THREE.Mesh(new RoundedBoxGeometry(2.05, 0.05, 0.17, 3, 0.02), acoEscuro));
    canal.position.set(x, 0.005, -0.12);
    const tubo = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 1.82, 6, 14), luzTubo);
    tubo.rotation.z = Math.PI / 2;
    tubo.position.set(x, 0.04, -0.12);
    const bracadeiras = emVolta(new RoundedBoxGeometry(0.08, 0.09, 0.2, 2, 0.015), ouro, 4, (o, i) => o.position.set(x + (i - 1.5) * 0.62, 0.035, -0.12));
    const texto = deitado(new THREE.PlaneGeometry(1.9, 0.24), new THREE.MeshStandardMaterial({
      color: '#d2a45a', metalness: 1, roughness: 0.4, transparent: true, depthWrite: false,
      map: textura(760, 96, (g) => {
        g.font = '600 46px "Geist Mono", monospace';
        g.fillStyle = '#fff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(lado < 0 ? 'CHM INDUSTRIES' : 'MARK 85', 380, 50);
      }),
    }), 0.006);
    texto.position.x = x;
    texto.position.z = 0.17;
    grupo.add(canal, tubo, sombra(bracadeiras), texto);
  }

  grupo.scale.setScalar(1.15);

  let fase = -1, soltou = false, vel = 0.35, ang = 0, foco = 0;
  return {
    grupo,
    disparar() {
      if (fase >= 0) return false;
      fase = 0; soltou = false;
      return true;
    },
    // onda: energia que chega das teclas; sobre: ponteiro em cima. Devolve true no instante da descarga
    quadro(dt, tempo, onda, sobre, parado) {
      let carga = 0, clarao = 0, descarga = false;
      if (fase >= 0) {
        fase += dt;
        carga = fase < CARGA ? (fase / CARGA) ** 2 : Math.max(0, 1 - (fase - CARGA) / VOLTA) ** 2;
        if (fase >= CARGA) {
          clarao = Math.exp(-(fase - CARGA) * 3.2);
          if (!soltou) soltou = descarga = true;
        }
        if (fase > CARGA + VOLTA) fase = -1;
      }
      foco += ((sobre ? 1 : 0) - foco) * Math.min(1, dt * 8);
      vel = parado ? 0 : 0.35 + foco * 0.9 + carga * 17;
      ang += vel * dt;
      rotor.rotation.y = ang;
      engrenagem.rotation.y = -ang * 1.6;
      const tremor = carga > 0.3 && !parado ? Math.sin(tempo * 90) * 0.004 * carga : 0;
      nucleo.position.set(tremor, carga * 0.05, -tremor);
      const f = 1 + (parado ? 0 : Math.sin(tempo * 2.2) * 0.05) + foco * 0.2 + onda * 0.5 + carga * 0.7 + clarao * 1.4;
      const branco = Math.min(1, carga * 0.55 + clarao);
      luzAnel.color.copy(AZUL).lerp(BRANCO, 0.12 + branco * 0.8).multiplyScalar(0.95 + f * 0.35);
      luzTubo.color.copy(luzAnel.color);
      luzNucleo.color.setScalar(0.72 + f * 0.25);
      halo.material.opacity = Math.min(0.95, 0.32 * f + clarao * 0.4);
      halo.scale.setScalar(1 + clarao * 0.9);
      lampada.intensity = 2 * f * f;
      uFeixe.value = clarao;
      feixe.visible = clarao > 0.01;
      return descarga;
    },
  };
}
