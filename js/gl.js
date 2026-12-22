export const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

export const TODO_EL_LIENZO = `out vec2 uv;
void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); uv=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;

export function contexto(lienzo) {
  const gl = lienzo.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('sin-webgl');
  gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  return gl;
}

export class Programa {
  constructor(gl, vertice, fragmento) {
    this.gl = gl;
    this.p = gl.createProgram();
    this.loc = {};
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, vertice], [gl.FRAGMENT_SHADER, fragmento]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, `#version 300 es\nprecision highp float;\nprecision highp int;\n${codigo}`);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(this.p, s);
    }
    gl.linkProgram(this.p);
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(this.p));
  }

  // Valores: número, lista de 2 a 4 números o textura { t }.
  usar(valores) {
    const { gl } = this;
    let unidad = 0;
    gl.useProgram(this.p);
    for (const k in valores) {
      const v = valores[k];
      const l = this.loc[k] ??= gl.getUniformLocation(this.p, k);
      if (typeof v === 'number') gl.uniform1f(l, v);
      else if (Array.isArray(v)) gl[`uniform${v.length}fv`](l, v);
      else {
        gl.activeTexture(gl.TEXTURE0 + unidad);
        gl.bindTexture(gl.TEXTURE_2D, v.t);
        gl.uniform1i(l, unidad++);
      }
    }
    return this;
  }

  cubrir() { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); }
}

export function textura(gl, ancho = 0, alto = 0, coma = false) {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  for (const k of ['MIN_FILTER', 'MAG_FILTER']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl.LINEAR);
  for (const k of ['WRAP_S', 'WRAP_T']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}`], gl.CLAMP_TO_EDGE);
  if (ancho) {
    gl.texImage2D(gl.TEXTURE_2D, 0, coma ? gl.RGBA16F : gl.RGBA8, ancho, alto, 0, gl.RGBA, coma ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
  }
  return { t, ancho, alto };
}

export function destino(gl, ancho, alto, coma) {
  const tex = textura(gl, ancho, alto, coma);
  tex.f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, tex.f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.t, 0);
  if (coma && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return destino(gl, ancho, alto, false);
  return tex;
}

// El vídeo se sube con la fila de arriba primero: en las texturas, v = 0 es arriba.
export function subir(gl, tex, fuente) {
  gl.bindTexture(gl.TEXTURE_2D, tex.t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fuente);
}

// Se descarga entero como datos: así se puede leer también cuando la página
// está incrustada en otro sitio, y el bucle no se corta.
const videos = new Map();
export function video(nombre) {
  if (!videos.has(nombre)) {
    videos.set(nombre, (async () => {
      const r = await fetch(`video/${nombre}.mp4`);
      if (!r.ok) throw new Error(`No se ha podido cargar el vídeo ${nombre}`);
      const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, preload: 'auto' });
      v.src = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'video/mp4' }));
      await new Promise((bien, mal) => {
        v.onloadeddata = bien;
        v.onerror = () => mal(new Error(`No se ha podido abrir el vídeo ${nombre}`));
      });
      return v;
    })());
  }
  return videos.get(nombre);
}
export function reproducir(v) {
  v.play().catch(() => addEventListener('pointerdown', () => v.play().catch(() => {}), { once: true }));
}
