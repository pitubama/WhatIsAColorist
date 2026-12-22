// Motor de la sala. Cada nodo es una pasada sobre la señal log; al final se
// convierte a pantalla y esa imagen alimenta el monitor, los medidores y las ruedas.
import { COLOR, empujon } from './color.js';
import { AJUSTES, RUEDAS, trazar } from './estado.js';
import { Programa, TODO_EL_LIENZO, contexto, destino, subir, textura } from './gl.js';

const ANCHO = 1280, ALTO = 676;

const NODO = `in vec2 uv; out vec4 o;
uniform sampler2D antes, curva;
uniform vec3 lift,gamma,gain,offset;
uniform float contraste,pivote,saturacion,temperatura,tinte,elegido,conCurva;
uniform vec4 ventana; uniform vec3 forma;       // forma: activa, suave, invertir
uniform vec3 tono; uniform vec3 llave;          // llave: activa, ancho, suave
${COLOR}
vec3 hsl(vec3 v){
  float M=max(v.r,max(v.g,v.b)), m=min(v.r,min(v.g,v.b)), d=M-m, l=(M+m)*.5, h=0.;
  if(d>1e-4) h = M==v.r ? mod((v.g-v.b)/d,6.) : M==v.g ? 2.+(v.b-v.r)/d : 4.+(v.r-v.g)/d;
  return vec3(h/6., d<1e-4?0.:d/(1.-abs(2.*l-1.)+1e-4), l);
}
float mascara(vec3 c){
  float k=1.;
  if(forma.x>.5){
    float r=length((uv-ventana.xy)/ventana.zw), s=mix(.02,.9,forma.y);
    k=1.-smoothstep(1.-s*.6,1.+s,r);
    if(forma.z>.5) k=1.-k;
  }
  if(llave.x>.5){
    vec3 q=hsl(aPantalla(c));
    float dh=abs(fract(q.x-tono.x+.5)-.5), s=mix(.01,.16,llave.z), an=mix(.012,.2,llave.y);
    float kh=1.-smoothstep(an,an+s,dh);
    float ks=smoothstep(max(tono.y*.45-.06,.02),max(tono.y*.45+.06,.1),q.y);
    float kl=1.-smoothstep(.3+llave.y*.4,.45+llave.y*.4+llave.z*.2,abs(q.z-tono.z));
    k*=kh*ks*kl;
  }
  return k;
}
void main(){
  vec4 t=texture(antes,uv); vec3 c=t.rgb;
  vec3 e=c+offset+temperatura*vec3(.05,0.,-.06)+tinte*vec3(.02,-.035,.02);
  e=(e+lift*(1.-e))*gain;
  e=pow(max(e,0.),1./max(gamma,.05));
  e=satura(contrasta(e,contraste,pivote),saturacion);
  if(conCurva>.5){ vec3 q=clamp(e,0.,1.)*(255./256.)+.5/256.;
    e=vec3(texture(curva,vec2(q.r,.5)).r,texture(curva,vec2(q.g,.5)).r,texture(curva,vec2(q.b,.5)).r); }
  float k=mascara(c);
  o=vec4(mix(c,e,k), elegido>.5?k:t.a);
}`;

const COPIA = 'in vec2 uv; out vec4 o; uniform sampler2D antes; void main(){ o=vec4(texture(antes,uv).rgb,1.); }';

const SALIDA = `in vec2 uv; out vec4 o; uniform sampler2D antes; uniform float seleccion;
${COLOR}
void main(){
  vec4 t=texture(antes,uv); vec3 c=aPantalla(t.rgb);
  if(seleccion>.5) c=mix(vec3(dot(c,LUMA)*.35+.12),c,t.a);
  o=vec4(c,1.);
}`;

const MONITOR = `in vec2 uv; out vec4 o; uniform sampler2D salida,plano,pelicula; uniform float corte,referencia,linea;
${COLOR}
void main(){
  vec2 q=vec2(uv.x,1.-uv.y);
  vec3 c=texture(salida,q).rgb;
  if(referencia>.5 && uv.x>corte)
    c = referencia<1.5 ? aPantalla(texture(plano,q).rgb) : referencia<2.5 ? texture(plano,q).rgb : texture(pelicula,q).rgb;
  if(referencia>.5 && abs(uv.x-corte)<linea) c=vec3(1.);
  float ruido=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;
  o=vec4(c+ruido/255.,1.);
}`;

// Un punto por muestra de la imagen. En parade, cada punto se dibuja tres veces.
const MEDIDOR = `uniform sampler2D salida; uniform vec2 rejilla,caja,dedo; uniform float parade,vector,tam,brillo,hayDedo,t;
out vec4 tinta;
${COLOR}
float azar(float n){ return fract(sin(n*12.9898)*43758.5453); }
void main(){
  float n=float(gl_VertexID), r=azar(n+1.); int canal=gl_InstanceID;
  vec2 uv=(vec2(mod(n,rejilla.x),floor(n/rejilla.x))+.5)/rejilla;
  vec3 c=textureLod(salida,uv,0.).rgb; float y=dot(c,LUMA);
  vec2 onda=vec2((uv.x-.5)*1.76,(y-.5)*1.72);
  float v=canal==0?c.r:canal==1?c.g:c.b;
  vec2 par=vec2(((float(canal)+uv.x*.94+.03)/3.-.5)*1.76,(v-.5)*1.72);
  vec2 vec_=vec2(c.b-y,c.r-y)/vec2(1.8556,1.5748)/.36*.82*min(caja.x,caja.y)/caja;
  float k=r*.4, P=smoothstep(k,k+.6,parade), V=smoothstep(k,k+.6,vector);
  vec2 p=mix(mix(onda,par,P),vec_,V);
  p+=4.*max(P*(1.-P),V*(1.-V))*.12*vec2(sin(p.y*5.+r*6.+t),cos(p.x*5.+r*5.-t));
  vec3 vivo=max(satura(c,1.8),0.)+.04;
  vec3 primario=canal==0?vec3(1.,.25,.2):canal==1?vec3(.25,1.,.35):vec3(.3,.5,1.);
  tinta=vec4(mix(mix(vivo,primario,P),vivo,V),brillo*mix(mix(1.,.62,P),.55,V));
  gl_PointSize=tam*(.75+.7*r);
  if(hayDedo>.5){
    float d=length((uv-dedo)*vec2(1.893,1.));
    if(d<.03){ tinta=vec4(1.,1.,1.,.9); gl_PointSize=tam*2.6; } else tinta.a*=.32;
  }
  gl_Position=vec4(p,0.,1.);
}`;

const RUEDA = `uniform sampler2D salida; uniform vec2 rejilla; uniform float zona,tam;
out vec4 tinta;
${COLOR}
void main(){
  float n=float(gl_VertexID); vec2 uv=(vec2(mod(n,rejilla.x),floor(n/rejilla.x))+.5)/rejilla;
  vec3 c=textureLod(salida,uv,0.).rgb; float y=dot(c,LUMA);
  float w=zona<.5?1.-smoothstep(.2,.4,y):zona<1.5?smoothstep(.15,.35,y)*(1.-smoothstep(.6,.8,y)):zona<2.5?smoothstep(.55,.75,y):.6;
  vec2 p=vec2(c.b-y,c.r-y)/vec2(1.8556,1.5748)/.24; float l=length(p);
  if(l>.95) p*=.95/l;
  gl_Position=w<.03?vec4(9.):vec4(p*.86,0.,1.);
  gl_PointSize=tam;
  float suelo=zona<.5?.28:.06;
  tinta=vec4(max(satura(c+suelo,2.2),0.),w*.32);
}`;
const PUNTO = `in vec4 tinta; out vec4 o;
void main(){ o=vec4(tinta.rgb*tinta.a*smoothstep(.5,.2,length(gl_PointCoord-.5)),1.); }`;

export class Motor {
  constructor(lienzo) {
    const gl = this.gl = contexto(lienzo);
    this.lienzo = lienzo;
    gl.bindVertexArray(gl.createVertexArray());
    this.nodo = new Programa(gl, TODO_EL_LIENZO, NODO);
    this.copia = new Programa(gl, TODO_EL_LIENZO, COPIA);
    this.salida = new Programa(gl, TODO_EL_LIENZO, SALIDA);
    this.monitor = new Programa(gl, TODO_EL_LIENZO, MONITOR);
    this.medidor = new Programa(gl, MEDIDOR, PUNTO);
    this.rueda = new Programa(gl, RUEDA, PUNTO);
    this.plano = textura(gl, 1, 1);
    this.pelicula = textura(gl, 1, 1);
    this.par = [destino(gl, ANCHO, ALTO, true), destino(gl, ANCHO, ALTO, true)];
    this.final = destino(gl, ANCHO, ALTO, false);
    this.curvas = [];
  }

  curva(i, puntos) {
    const { gl } = this, firma = JSON.stringify(puntos), c = this.curvas[i] ??= { ...textura(gl), firma: '' };
    if (c.firma !== firma) {
      const y = trazar(puntos), d = new Float32Array(1024);
      y.forEach((v, k) => { d[k * 4] = v; });
      gl.bindTexture(gl.TEXTURE_2D, c.t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, 256, 1, 0, gl.RGBA, gl.FLOAT, d);
      c.firma = firma;
    }
    return c;
  }

  etalonar(nodos, elegido, seleccion) {
    const { gl, par } = this;
    gl.disable(gl.BLEND);
    gl.disable(gl.SCISSOR_TEST);
    gl.viewport(0, 0, ANCHO, ALTO);
    let k = 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, par[0].f);
    this.copia.usar({ antes: this.plano }).cubrir();
    nodos.forEach((n, i) => {
      if (!n.activo) return;
      const v = { antes: par[k], curva: this.curva(i, n.curva) };
      for (const r of RUEDAS) {
        const { x, y, luz } = n[r.id], base = r.id === 'gamma' || r.id === 'gain' ? 1 : 0;
        v[r.id] = empujon(x, y).map((e) => base + e * r.color + luz * r.luz);
      }
      for (const a of AJUSTES) v[a.id] = n[a.id];
      const w = n.ventana, t = n.tono;
      v.conCurva = n.curva.length > 2 || n.curva[0].join() !== '0,0' || n.curva[1].join() !== '1,1' ? 1 : 0;
      v.elegido = i === elegido ? 1 : 0;
      v.ventana = [w.x, w.y, w.rx, w.ry];
      v.forma = [w.activa ? 1 : 0, w.suave, w.invertir ? 1 : 0];
      v.tono = [t.h, t.s, t.l];
      v.llave = [t.activo ? 1 : 0, t.ancho, t.suave];
      gl.bindFramebuffer(gl.FRAMEBUFFER, par[1 - k].f);
      this.nodo.usar(v).cubrir();
      k = 1 - k;
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.final.f);
    this.salida.usar({ antes: par[k], seleccion: seleccion ? 1 : 0 }).cubrir();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  // Lee el tono y la luz de la señal que entra en el nodo elegido.
  leer(nodos, elegido, x, y) {
    const { gl } = this, px = new Uint8Array(4 * 25);
    this.etalonar(nodos.slice(0, elegido), -1, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.final.f);
    gl.readPixels(Math.max(0, Math.min(ANCHO - 5, Math.round(x * ANCHO) - 2)), Math.max(0, Math.min(ALTO - 5, Math.round(y * ALTO) - 2)), 5, 5, gl.RGBA, gl.UNSIGNED_BYTE, px);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const c = [0, 1, 2].map((i) => { let s = 0; for (let k = i; k < 100; k += 4) s += px[k]; return s / 25 / 255; });
    const M = Math.max(...c), m = Math.min(...c), d = M - m, l = (M + m) / 2;
    let h = 0;
    if (d > 1e-4) h = M === c[0] ? (((c[1] - c[2]) / d) % 6 + 6) % 6 : M === c[1] ? 2 + (c[2] - c[0]) / d : 4 + (c[0] - c[1]) / d;
    return { h: h / 6, s: d < 1e-4 ? 0 : d / (1 - Math.abs(2 * l - 1) + 1e-4), l };
  }

  empezar(d) {
    const { gl, lienzo } = this;
    const w = Math.round(lienzo.clientWidth * d), h = Math.round(lienzo.clientHeight * d);
    if (lienzo.width !== w || lienzo.height !== h) { lienzo.width = w; lienzo.height = h; }
    this.d = d;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  // Dibuja sobre el hueco que ocupa un elemento, sin salirse del panel que lo contiene.
  hueco(el, panel) {
    const { gl, d, lienzo } = this, r = el.getBoundingClientRect(), t = panel?.getClientRects()[0];
    const arriba = Math.max(r.top, t ? t.top : 0), abajo = Math.min(r.bottom, t ? t.bottom : lienzo.clientHeight);
    if (abajo <= arriba || !r.width) return null;
    const px = (y0, y1) => [r.left * d, lienzo.height - y1 * d, r.width * d, (y1 - y0) * d].map(Math.round);
    const v = px(r.top, r.bottom);
    gl.enable(gl.SCISSOR_TEST);
    gl.viewport(...v);
    gl.scissor(...px(arriba, abajo));
    return v;
  }
  verMonitor(el, { corte, referencia }) {
    const v = this.hueco(el);
    if (!v) return;
    this.gl.disable(this.gl.BLEND);
    this.monitor.usar({ salida: this.final, plano: this.plano, pelicula: this.pelicula, corte, referencia, linea: 0.75 * this.d / v[2] }).cubrir();
  }
  verMedidor(el, panel, { parade, vector, dedo, t }) {
    const v = this.hueco(el, panel), { gl } = this;
    if (!v) return;
    const area = (v[2] * v[3]) / (this.d * this.d), col = area < 90000 ? 340 : 480, fil = Math.round((col * ALTO) / ANCHO);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.medidor.usar({
      salida: this.final, rejilla: [col, fil], caja: [v[2], v[3]], dedo: dedo || [0, 0], hayDedo: dedo ? 1 : 0,
      parade, vector, t, tam: Math.max(1.5, 1.7 * this.d), brillo: 0.3,
    });
    gl.drawArraysInstanced(gl.POINTS, 0, col * fil, parade > 0.001 && vector < 0.999 ? 3 : 1);
  }
  verRueda(el, panel, zona) {
    const v = this.hueco(el, panel), { gl } = this;
    if (!v) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.rueda.usar({ salida: this.final, rejilla: [200, 106], zona, tam: Math.max(1.5, 1.8 * this.d) });
    gl.drawArrays(gl.POINTS, 0, 200 * 106);
  }
  subir(cual, fuente) { subir(this.gl, this[cual], fuente); }
}
