// Ciencia de color compartida por la portada y la sala, en GLSL.
// Entra S-Log3 / S-Gamut3.Cine; se etalona en log y se sale a Rec.709.
export const COLOR = `
const vec3 LUMA = vec3(.2126,.7152,.0722);
const float PASO = .0769;                       // un paso de diafragma en S-Log3
vec3 aLineal(vec3 c){
  vec3 alto = pow(vec3(10.), (c*1023.-420.)/261.5)*.19 - .01;
  vec3 bajo = (c*1023.-95.)*.01125/(171.2102946929-95.);
  return mix(bajo, alto, step(171.2102946929/1023., c));
}
const mat3 SONY_A_709 = mat3(1.626947,-.178516,-.044436, -.540139,1.417941,-.195920, -.086809,-.239425,1.240356);
vec3 comprimirGama(vec3 c){                     // recoge los colores que 709 no alcanza
  float a = max(c.r,max(c.g,c.b));
  if(a<=0.) return vec3(0.);
  vec3 d = (a-c)/a, x = max(d-.94,0.);
  return a - mix(d, .94+x/(1.+x/.06), step(.94,d))*a;
}
vec3 aPantalla(vec3 c){                         // curva propia: gris medio al 11 % y hombro suave
  vec3 l = max(comprimirGama(SONY_A_709*aLineal(c)), 0.);
  vec3 g = pow(l, vec3(1.18));
  return pow(clamp(1.04*g/(g+.98),0.,1.), vec3(1./2.2));
}
vec3 satura(vec3 c, float s){ float y=dot(c,LUMA); return y+(c-y)*s; }
// Contraste con pivote. Una parte va solo a la luminosidad: si no, al subirlo
// los naranjas del fuego se irían a rojo.
vec3 contrasta(vec3 c, float k, float p){ float y=dot(c,LUMA); return mix((c-p)*k+p, c+(y-p)*(k-1.), .6); }
`;

// De una dirección del vectorscopio (Cb, Cr) a un empujón que no cambia la luz.
export const empujon = (x, y) => [1.5748 * y, -0.1873 * x - 0.4681 * y, 1.8556 * x];

export const TONOS = [['rojo', 103], ['magenta', 61], ['azul', 347], ['cian', 283], ['verde', 241], ['amarillo', 167]];
