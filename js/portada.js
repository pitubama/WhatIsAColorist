// Portada: un plano que se deshace en puntos y forma la onda y el vectorscopio.
import { COLOR, TONOS } from './color.js';
import { Programa, TODO_EL_LIENZO, contexto, quieto, reproducir, subir, textura, video } from './gl.js';

const LOOKS = `
vec3 natural(vec3 c){ return aPantalla(satura(contrasta(c+.1*PASO,1.24,.36),1.1)); }
vec3 noche(vec3 c){
  float calido = smoothstep(.01,.09,c.r-c.b);
  c = contrasta(c-.45*PASO,1.36,.36);
  float t = smoothstep(.4,.62,dot(c,LUMA))*calido;
  return aPantalla(satura(c+mix(vec3(-.024,-.006,.022),vec3(.024,.01,-.03),t),1.12));
}
vec3 color_(vec3 c, float g){ return mix(natural(c), noche(c), g); }`;

const PUNTOS = `uniform sampler2D plano; uniform vec2 rejilla,vista,raton; uniform float a,b,c,g,t,d,brillo;
out vec4 tinta; out float opaco;
${COLOR}${LOOKS}
float azar(float n){ return fract(sin(n*12.9898)*43758.5453); }
float turno(float x,float r){ float k=r*.42; return smoothstep(k,k+.58,x); }
void main(){
  float n=float(gl_VertexID), r=azar(n+1.);
  vec2 uv=(vec2(mod(n,rejilla.x),floor(n/rejilla.x))+.5)/rejilla;
  vec3 k=color_(textureLod(plano,uv,0.).rgb,g);
  float y=dot(k,LUMA), va=vista.x/vista.y, asp=1280./676., alto=max(1.,va/asp);
  vec3 imagen=vec3((uv.x-.5)*2.*alto*asp,(.5-uv.y)*2.*alto,0.);
  vec3 onda=vec3((uv.x-.5)*2.*min(va*.86,1.75),(y-.5)*1.02+.34,(uv.y-.5)*.5);
  float m=min(1.,va*.78);
  vec3 vector=vec3((k.b-y)/1.8556*2.2*m,(k.r-y)/1.5748*2.2*m,(y-.5)*.8);
  if(va>1.) vector.x+=.34*va; else vector.y+=.28;
  float A=turno(a,r), B=turno(b,r), C=turno(c,r);
  vec3 p=mix(mix(mix(imagen,onda,A),vector,B),imagen,C);
  float vuelo=4.*max(max(A*(1.-A),B*(1.-B)),C*(1.-C));
  p+=vuelo*.32*vec3(sin(p.y*3.1+t*.7+r*6.),cos(p.x*2.7-t*.6+r*5.),sin(p.x*2.+p.y*2.+r*6.));
  float suelto=clamp(A-C,0.,1.);
  p.xy+=raton*p.z*.5*suelto;
  float w=1.+p.z*.28*suelto;
  p.xy*=w;
  gl_Position=vec4(p.x/va,p.y,0.,1.);
  gl_PointSize=mix(alto/rejilla.y*vista.y*1.12, max(1.6,2.3*d)*w*(.7+.8*r), suelto);
  opaco=1.-smoothstep(0.,.25,suelto);
  tinta=vec4(mix(k,max(satura(k,1.9),0.),suelto), mix(1.,mix(.85,.5,B)*brillo,suelto));
}`;
const PUNTO = `in vec4 tinta; in float opaco; out vec4 o;
void main(){
  float r=mix(smoothstep(.5,.25,length(gl_PointCoord-.5)),1.,opaco);
  o=vec4(tinta.rgb*tinta.a*r,opaco);
}`;
const IMAGEN = `in vec2 uv; out vec4 o; uniform sampler2D plano; uniform vec2 vista; uniform float g,fuerza;
${COLOR}${LOOKS}
void main(){
  float r=(vista.x/vista.y)/(1280./676.);
  vec2 q=r>1.?vec2(uv.x,(uv.y-.5)/r+.5):vec2((uv.x-.5)*r+.5,uv.y);
  o=vec4(color_(texture(plano,vec2(q.x,1.-q.y)).rgb,g)*fuerza,fuerza);
}`;

const entre = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));

export async function portada(activa) {
  const lienzo = document.getElementById('nube');
  const gl = contexto(lienzo);
  const puntos = new Programa(gl, PUNTOS, PUNTO), imagen = new Programa(gl, TODO_EL_LIENZO, IMAGEN);
  const tex = textura(gl);
  gl.bindVertexArray(gl.createVertexArray());
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const v = await video('soldador');
  const secciones = [...document.querySelectorAll('#portada section')];
  const onda = document.getElementById('guia-onda'), vector = document.getElementById('guia-vector');
  const raton = [0, 0], meta = [0, 0];
  let f = 0;
  addEventListener('pointermove', (e) => {
    meta[0] = (e.clientX / innerWidth) * 2 - 1;
    meta[1] = 1 - (e.clientY / innerHeight) * 2;
  });

  function guias() {
    const w = lienzo.clientWidth, h = lienzo.clientHeight, va = w / h;
    if (!h) return;
    const X = (x) => ((x / va + 1) * w) / 2, Y = (y) => ((1 - y) * h) / 2;
    const an = Math.min(va * 0.86, 1.75);
    onda.innerHTML = [0, 25, 50, 75, 100].map((n) => {
      const y = Y((n / 100 - 0.5) * 1.02 + 0.34);
      return `<line x1="${X(-an)}" x2="${X(an)}" y1="${y}" y2="${y}"/><text x="${X(an)}" y="${y - 6}" text-anchor="end">${n}</text>`;
    }).join('');
    const m = Math.min(1, va * 0.78), cx = va > 1 ? 0.34 * va : 0, cy = va > 1 ? 0 : 0.28, R = 0.792 * m;
    vector.innerHTML = `<circle cx="${X(cx)}" cy="${Y(cy)}" r="${(R * h) / 2}"/>
      <line x1="${X(cx - R)}" x2="${X(cx + R)}" y1="${Y(cy)}" y2="${Y(cy)}"/><line x1="${X(cx)}" x2="${X(cx)}" y1="${Y(cy - R)}" y2="${Y(cy + R)}"/>` +
      TONOS.map(([nombre, g]) => {
        const q = (g * Math.PI) / 180, k = Math.cos(q);
        return `<text x="${X(cx + k * R * 1.12)}" y="${Y(cy + Math.sin(q) * R * 1.1) + 5}" text-anchor="${k < -0.3 ? 'end' : k > 0.3 ? 'start' : 'middle'}">${nombre}</text>`;
      }).join('');
  }
  new ResizeObserver(guias).observe(lienzo);

  function pintar(ms) {
    requestAnimationFrame(pintar);
    if (!activa()) { if (!v.paused) v.pause(); return; }
    if (v.paused && !quieto) reproducir(v);
    const d = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.round(lienzo.clientWidth * d), h = Math.round(lienzo.clientHeight * d);
    if (!w || !h) return;
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }

    let s = 0;
    secciones.forEach((x, i) => {
      const r = x.getBoundingClientRect();
      if (r.top <= innerHeight / 2) s = i + Math.min(1, (innerHeight / 2 - r.top) / r.height);
    });
    f += (s - f) * (quieto ? 1 : 0.09);
    raton.forEach((x, i) => { raton[i] += (meta[i] - x) * 0.06; });
    const a = entre(f, 0.55, 1.25), b = entre(f, 1.6, 2.25), g = entre(f, 2.95, 3.5), c = entre(f, 3.75, 4.35);

    subir(gl, tex, v);
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const vertical = w < h, columnas = vertical ? 620 : 720, filas = Math.round((columnas * 676) / 1280);
    if (a > 0 && c < 1) {
      puntos.usar({ plano: tex, rejilla: [columnas, filas], vista: [w, h], raton, a, b, c, g, t: quieto ? 0 : ms / 1000, d, brillo: vertical ? 0.36 : 0.72 });
      gl.drawArrays(gl.POINTS, 0, columnas * filas);
    }
    // En reposo se ve el vídeo entero, sin rejilla de puntos.
    const fuerza = Math.max(1 - entre(a, 0, 0.06), entre(c, 0.94, 1));
    if (fuerza) imagen.usar({ plano: tex, vista: [w, h], g, fuerza }).cubrir();

    const actual = Math.min(secciones.length - 1, Math.floor(s));
    secciones.forEach((x, i) => x.classList.toggle('si', i === actual));
    onda.classList.toggle('si', a > 0.9 && b < 0.1);
    vector.classList.toggle('si', b > 0.9 && c < 0.1);
  }
  requestAnimationFrame(pintar);
}
