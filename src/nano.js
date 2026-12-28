// Capacete de nanotecnologia: o metal cresce sobre o rosto, das bordas (pescoço, orelhas, nuca) até os olhos.
// Cada pixel tem uma hora de chegada. Na frente vão os filamentos, depois a malha prateada com a borda azul acesa
// e, por fim, a pintura vermelha e dourada escorre por cima.
const QUADRO = { x: 320, y: 20, w: 530, h: 740 }; // recorte da foto (1024×1536) que o canvas cobre

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

const FRAG = `#version 300 es
precision highp float;
in vec2 uv; out vec4 cor;
uniform sampler2D capa, cabelo; uniform float t;
const vec2 TAM = vec2(530.,740.), ORI = vec2(30.,40.);
float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15; }
float veia(vec2 p){ return 1.-abs(n(p)*2.-1.); }
const vec2 C = vec2(236.,335.);   // entre os olhos: o último ponto a fechar

// hora de chegada do metal em cada ponto (0 = começa, 1 = fecha)
float hora(vec2 q){
  vec2 d = q-C;
  float r = length(d/vec2(212., d.y<0. ? 298. : 322.));
  vec2 dir = d/max(length(d),1.);
  // dedos de metal apontando para o centro: ruído esticado na direção do raio (dir evita emenda no ângulo)
  float dedos = fbm(dir*5.5+vec2(r*1.3,4.)) - .5;
  float fino = fbm(q/17.) - .5;
  float T = .16 + .80*(1.-r) + dedos*.26*smoothstep(1.05,.6,r) + fino*.09;
  T += .07*smoothstep(-60.,-260.,d.y) - .09*smoothstep(60.,300.,d.y);
  float pesc = .02 + .20*(690.-q.y)/150. + fino*.08;
  return mix(T, pesc, smoothstep(585.,625.,q.y));
}
void main(){
  vec2 q = uv*TAM-ORI;
  float T = hora(q);
  float idade = t-T;                                   // há quanto tempo o metal chegou aqui
  vec4 base = texture(capa, uv);

  // filamentos correm à frente da borda
  float v = pow(veia(q/13.+fbm(q/40.)*2.), 7.)*.75 + pow(veia(q/6.5+9.), 9.)*.5;
  float fio = smoothstep(-.13,-.01, idade + v*.05)*smoothstep(.35,.8,v)*step(0.,.04-idade+.04);
  float malha = smoothstep(0.,.022, idade);
  float tinta = smoothstep(.055,.20, idade + (v-.4)*.05);

  // a pintura escorre das bordas para dentro até assentar no lugar
  vec2 dir = normalize(q-C+.001);
  float solto = 1.-smoothstep(.0,.34, idade);
  vec4 mov = texture(capa, uv + dir*solto*solto*34./TAM);
  vec3 pint = mix(base.rgb/max(base.a,.01), mov.rgb/max(mov.a,.01), step(.6,mov.a));

  // malha por baixo da tinta: prata fria com escamas finas
  float lum = dot(pint, vec3(.35,.5,.15));
  vec2 g = q/5.; g.x += .5*mod(floor(g.y),2.); vec2 e = abs(fract(g)-.5);
  float escama = smoothstep(.5,.34, max(e.x,e.y));
  vec3 prata = (vec3(.30,.35,.42)*(.35+lum*1.9) + .10*v)*(.62+.38*escama);

  // borda com espessura: a inclinação da hora de chegada vira um lábio que pega luz
  vec2 gr = vec2(dFdx(T), -dFdy(T)); float inc = dot(normalize(gr+1e-6), normalize(vec2(-.5,-.8)));
  float labio = exp(-pow((idade-.018)/.020,2.));
  float viva = smoothstep(1.16,1.0,t)*smoothstep(-.02,.06,t);
  vec3 c = mix(prata, pint, tinta);
  c += labio*(.10+.42*max(inc,0.))*vec3(.92,.96,1.)*viva;
  float luz = exp(-abs(idade)/.010)*.30 + exp(-max(idade,0.)/.05)*(1.-tinta)*v*.30;
  c += luz*vec3(.18,.55,1.)*viva;

  float a = max(malha, fio*.85)*base.a;
  c = mix(vec3(.50,.60,.72)*(.35+.55*v), c, malha);
  // sombra que a borda projeta na pele logo à frente
  float som = (1.-malha)*exp(-max(-idade,0.)/.045)*.55*smoothstep(-.02,.06,t)*base.a;
  vec4 s = vec4(clamp(c,0.,1.)*a, a);                  // cor já multiplicada pelo alfa (Safari)
  s = s + vec4(0.,0.,0.,som)*(1.-s.a);

  // o cabelo que sobra para fora se recolhe quando o metal passa por ele
  vec4 cab = texture(cabelo, uv)*(1.-smoothstep(-.03,.10, idade+(fbm(q/7.)-.5)*.10));
  cor = s + cab*(1.-s.a);
}`;

const carregar = (src) => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });

export async function criarNano(canvas, pasta) {
  const [casco, mascara, pescoco, cabelo] = await Promise.all(['casco', 'mascara', 'pescoco', 'cabelo'].map((x) => carregar(`${pasta}/${x}.webp`)));
  const recortar = (...imgs) => {
    const c = document.createElement('canvas');
    c.width = QUADRO.w; c.height = QUADRO.h;
    const x = c.getContext('2d');
    imgs.forEach((i) => x.drawImage(i, -QUADRO.x, -QUADRO.y, 1024, 1536));
    return c;
  };
  const fechado = recortar(pescoco, mascara, casco);
  const sobra = recortar(cabelo);

  function medir() {
    const k = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = Math.max(2, Math.round(canvas.clientWidth * k)), h = Math.max(2, Math.round(canvas.clientHeight * k));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  }

  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) {
    // Sem WebGL2: troca suave entre as duas imagens
    const x = canvas.getContext('2d');
    return (t) => {
      medir();
      x.clearRect(0, 0, canvas.width, canvas.height);
      const k = Math.max(0, Math.min(1, t));
      x.globalAlpha = 1 - k; x.drawImage(sobra, 0, 0, canvas.width, canvas.height);
      x.globalAlpha = k; x.drawImage(fechado, 0, 0, canvas.width, canvas.height);
    };
  }

  let uT, ultimo = 0;
  function montar() {
    const prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([tipo, fonte]) => {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, fonte); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    });
    gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    [['capa', fechado], ['cabelo', sobra]].forEach(([nome, img], i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.uniform1i(gl.getUniformLocation(prog, nome), i);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    });
    uT = gl.getUniformLocation(prog, 't');
  }
  function desenhar(t = ultimo) {
    ultimo = t;
    if (gl.isContextLost()) return;
    medir();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(uT, t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => { montar(); desenhar(); });
  montar();
  return desenhar;
}
