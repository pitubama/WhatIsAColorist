// Motor de color: recibe un plano en S-Log3 / S-Gamut3.Cine, lo etalona sobre
// la señal logarítmica y al final lo convierte a la pantalla (Rec.709).

const VERTICE = `#version 300 es
in vec2 p; out vec2 uv;
void main(){ uv = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

const FRAGMENTO = `#version 300 es
precision highp float;
in vec2 uv; out vec4 salida;
uniform sampler2D plano;
uniform float aspecto, conversion;
uniform float exposicion, contraste, pivote, saturacion; uniform vec3 balance;
uniform vec3 lift, gamma, gain;
uniform float zonas; uniform vec4 ventana; uniform float fueraExp, fueraSat, dentroExp, verdeSat, verdeExp;
uniform float ambiente, ambExp, ambCon, ambSat; uniform vec3 ambSombras, ambLuces;

const vec3 LUMA = vec3(.2126,.7152,.0722);
const float PASO = .0769;                       // un paso de diafragma en S-Log3

vec3 aLineal(vec3 c){                           // S-Log3 -> lineal
  vec3 alto = pow(vec3(10.), (c*1023.-420.)/261.5)*.19 - .01;
  vec3 bajo = (c*1023.-95.)*.01125/(171.2102946929-95.);
  return mix(bajo, alto, step(171.2102946929/1023., c));
}
const mat3 SONY_A_709 = mat3(                   // S-Gamut3.Cine -> Rec.709, por columnas
   1.626947,-.178516,-.044436,
   -.540139,1.417941,-.195920,
   -.086809,-.239425,1.240356);

vec3 comprimirGama(vec3 c){                     // recoge los colores que 709 no alcanza
  float a = max(c.r,max(c.g,c.b));
  if(a<=0.) return vec3(0.);
  vec3 d = (a-c)/a, x = max(d-.94,0.);
  vec3 r = mix(d, .94+x/(1.+x/.06), step(.94,d));
  return a-r*a;
}
vec3 aPantalla(vec3 c){
  vec3 l = max(comprimirGama(SONY_A_709*aLineal(c)), 0.);
  vec3 g = pow(l, vec3(1.18));
  vec3 y = 1.04*g/(g+.98);                      // gris medio al 11 %, brillos con hombro suave
  return pow(clamp(y,0.,1.), vec3(1./2.2));
}
float tonoVerde(vec3 v){                        // cualificador: hojas y hierba
  float M=max(v.r,max(v.g,v.b)), m=min(v.r,min(v.g,v.b)), d=M-m;
  if(d<.001) return 0.;
  float h = M==v.r ? (v.g-v.b)/d : M==v.g ? 2.+(v.b-v.r)/d : 4.+(v.r-v.g)/d;
  h = mod(h*60.,360.);
  return smoothstep(42.,62.,h)*(1.-smoothstep(150.,175.,h))*smoothstep(.05,.18,d/max(M,.001));
}
vec3 satura(vec3 c, float s){ float y=dot(c,LUMA); return y+(c-y)*s; }

// Contraste con pivote. Una parte va solo a la luminosidad: si no, al subirlo los
// naranjas de las chispas se irían a rojo.
vec3 contrasta(vec3 c, float k, float p){
  float y = dot(c,LUMA);
  return mix((c-p)*k+p, c+(y-p)*(k-1.), .6);
}

void main(){
  vec3 c = texture(plano, uv).rgb;

  // Equilibrio
  c = contrasta(c + exposicion*PASO + balance, contraste, pivote);
  c = satura(c, saturacion);

  // Bolas: lift, gamma y gain
  c = (c + lift*(1.-c))*gain;
  c = pow(max(c,0.), 1./gamma);

  // Zonas: una ventana y un cualificador
  if(zonas>0.){
    float verde = tonoVerde(aPantalla(c));
    vec2 q = (uv-ventana.xy)*vec2(aspecto,1.)/ventana.zw;
    float dentro = 1.-smoothstep(.3,2.1,length(q));
    vec3 z = satura(c, mix(1.,verdeSat,verde)) + verde*verdeExp*PASO;
    z = satura(z, mix(fueraSat,1.,dentro)) + mix(fueraExp,dentroExp,dentro)*PASO;
    c = mix(c, z, zonas);
  }

  // Ambiente: enfría la escena y calienta solo las luces que ya eran cálidas
  if(ambiente>0.){
    float y = dot(c,LUMA), t = smoothstep(.4,.62,y)*smoothstep(.01,.09,c.r-c.b);
    vec3 a = c + mix(ambSombras,ambLuces,t) + ambExp*PASO;
    a = satura(contrasta(a, ambCon, .36), ambSat);
    c = mix(c, a, ambiente);
  }

  c = mix(clamp(c,0.,1.), aPantalla(c), conversion);
  float ruido = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453)-.5;
  salida = vec4(c + ruido/255., 1.);
}`;

export const NEUTRO = {
  conversion: 0,
  exposicion: 0, contraste: 1, pivote: 0.36, saturacion: 1, balance: [0, 0, 0],
  lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1, 1, 1],
  zonas: 0, ventana: [0.5, 0.5, 0.3, 0.4], fueraExp: 0, fueraSat: 1, dentroExp: 0, verdeSat: 1, verdeExp: 0,
  ambiente: 0, ambExp: 0, ambCon: 1, ambSat: 1, ambSombras: [0, 0, 0], ambLuces: [0, 0, 0],
};

export function mezclar(a, b, t) {
  const r = {};
  for (const k in a) {
    r[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t;
  }
  return r;
}

// Se descarga como datos para que el lienzo pueda leer los píxeles también
// cuando la página está incrustada en otro sitio.
export async function descargar(ruta) {
  const r = await fetch(ruta);
  if (!r.ok) throw new Error(`No se ha podido cargar ${ruta}`);
  return r.blob();
}

export class Motor {
  constructor(lienzo) {
    const gl = lienzo.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('Este navegador no tiene WebGL 2');
    this.lienzo = lienzo;
    this.gl = gl;
    this.texturas = new Map();
    const prog = gl.createProgram();
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, codigo);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const k of ['plano', 'aspecto', ...Object.keys(NEUTRO)]) this.u[k] = gl.getUniformLocation(prog, k);
  }

  async plano(ruta) {
    if (!this.texturas.has(ruta)) {
      const img = await createImageBitmap(await descargar(ruta), { colorSpaceConversion: 'none' });
      const { gl } = this;
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.texturas.set(ruta, { t, aspecto: img.width / img.height });
    }
    return this.texturas.get(ruta);
  }

  // Dibuja en el lienzo. Lo que devuelva hay que copiarlo en el mismo turno.
  pintar(textura, ajustes, ancho, alto) {
    const { gl, u, lienzo } = this;
    if (lienzo.width !== ancho || lienzo.height !== alto) {
      lienzo.width = ancho;
      lienzo.height = alto;
    }
    gl.viewport(0, 0, ancho, alto);
    gl.bindTexture(gl.TEXTURE_2D, textura.t);
    gl.uniform1f(u.aspecto, textura.aspecto);
    for (const k in ajustes) {
      const v = ajustes[k];
      if (!Array.isArray(v)) gl.uniform1f(u[k], v);
      else if (v.length === 3) gl.uniform3fv(u[k], v);
      else gl.uniform4fv(u[k], v);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return lienzo;
  }
}
