// Modelo de la sala: una cadena de nodos por plano, con historial.
export const PLANOS = { soldador: 'Soldador', chispas: 'Chispas', retrato: 'Retrato', obra: 'Obra' };
export const RUEDAS = [
  { id: 'lift', nombre: 'Sombras', tecnico: 'Lift', color: 0.09, luz: 0.16, ayuda: 'Sombras: lo más oscuro. Bájalas para dar fuerza; empújalas al azul para enfriar.' },
  { id: 'gamma', nombre: 'Medios', tecnico: 'Gamma', color: 0.3, luz: 0.45, ayuda: 'Medios: caras, paredes, casi todo. Aquí se decide si la escena es cálida o fría.' },
  { id: 'gain', nombre: 'Luces', tecnico: 'Gain', color: 0.26, luz: 0.4, ayuda: 'Luces: cielo, fuego, reflejos. Súbelas hasta que brillen sin quemarse.' },
  { id: 'offset', nombre: 'Todo', tecnico: 'Offset', color: 0.1, luz: 0.3, ayuda: 'Todo: mueve la imagen entera, como si hubieras expuesto de otra forma.' },
];
export const AJUSTES = [
  { id: 'contraste', nombre: 'Contraste', tecnico: 'Contrast', min: 0.5, max: 2, base: 1, ayuda: 'Contraste: separa lo claro de lo oscuro.' },
  { id: 'pivote', nombre: 'Punto fijo', tecnico: 'Pivot', min: 0.2, max: 0.6, base: 0.4, ayuda: 'Punto fijo: el tono que no se mueve cuando cambias el contraste.' },
  { id: 'saturacion', nombre: 'Saturación', tecnico: 'Saturation', min: 0, max: 2, base: 1, ayuda: 'Saturación: cuánta intensidad tiene el color. A cero, blanco y negro.' },
  { id: 'temperatura', nombre: 'Temperatura', tecnico: 'Temp', min: -1, max: 1, base: 0, ayuda: 'Temperatura: de luz fría a luz cálida.' },
  { id: 'tinte', nombre: 'Tinte', tecnico: 'Tint', min: -1, max: 1, base: 0, ayuda: 'Tinte: corrige lo que tira a verde o a magenta.' },
];
const copia = (x) => JSON.parse(JSON.stringify(x));

export function nodo() {
  const n = {
    activo: true,
    curva: [[0, 0], [1, 1]],
    ventana: { activa: false, x: 0.5, y: 0.5, rx: 0.16, ry: 0.3, suave: 0.5, invertir: false },
    tono: { activo: false, h: 0, s: 0.5, l: 0.5, ancho: 0.25, suave: 0.4 },
  };
  for (const r of RUEDAS) n[r.id] = { x: 0, y: 0, luz: 0 };
  for (const a of AJUSTES) n[a.id] = a.base;
  return n;
}

const LLAVE = 'colorista.sala.1';

export class Estado {
  constructor(alCambiar) {
    this.alCambiar = alCambiar;
    this.planos = {};
    this.plano = 'soldador';
    try {
      const g = JSON.parse(localStorage.getItem(LLAVE));
      if (g?.planos) {
        for (const id in PLANOS) {
          const p = g.planos[id];
          if (p?.nodos?.length) this.planos[id] = { nodos: p.nodos.map((n) => ({ ...nodo(), ...n })), elegido: Math.min(p.elegido || 0, p.nodos.length - 1) };
        }
        if (PLANOS[g.plano]) this.plano = g.plano;
      }
    } catch { /* sin memoria del navegador se empieza de cero */ }
    for (const id in PLANOS) {
      this.planos[id] ??= { nodos: [nodo()], elegido: 0 };
      Object.assign(this.planos[id], { atras: [], delante: [], foto: this.fotografiar(this.planos[id]) });
    }
  }
  get p() { return this.planos[this.plano]; }
  get nodos() { return this.p.nodos; }
  get n() { return this.p.nodos[this.p.elegido]; }
  get tocado() { return JSON.stringify(this.nodos) !== JSON.stringify([nodo()]); }
  fotografiar(p) { return JSON.stringify({ nodos: p.nodos, elegido: p.elegido }); }

  // Cierra un gesto: lo que cambió desde la última foto pasa al historial.
  guardar() {
    const { p } = this, ahora = this.fotografiar(p);
    if (ahora === p.foto) return;
    if (JSON.stringify(JSON.parse(ahora).nodos) !== JSON.stringify(JSON.parse(p.foto).nodos)) {
      p.atras.push(p.foto);
      if (p.atras.length > 100) p.atras.shift();
      p.delante = [];
    }
    p.foto = ahora;
    this.escribir();
    this.alCambiar();
  }
  mover(de, a) {
    const { p } = this;
    if (!p[de].length) return;
    p[a].push(p.foto);
    p.foto = p[de].pop();
    Object.assign(p, JSON.parse(p.foto));
    this.escribir();
    this.alCambiar();
  }
  deshacer() { this.mover('atras', 'delante'); }
  rehacer() { this.mover('delante', 'atras'); }
  escribir() {
    const planos = {};
    for (const id in this.planos) planos[id] = { nodos: this.planos[id].nodos, elegido: this.planos[id].elegido };
    try { localStorage.setItem(LLAVE, JSON.stringify({ plano: this.plano, planos })); } catch { /* lleno o bloqueado */ }
  }
  anadir() {
    if (this.nodos.length >= 6) return;
    this.nodos.splice(this.p.elegido + 1, 0, nodo());
    this.p.elegido++;
    this.guardar();
  }
  quitar() {
    if (this.nodos.length === 1) this.nodos[0] = nodo();
    else this.nodos.splice(this.p.elegido, 1);
    this.p.elegido = Math.min(this.p.elegido, this.nodos.length - 1);
    this.guardar();
  }
  limpiar() {
    Object.assign(this.p, { nodos: [nodo()], elegido: 0 });
    this.guardar();
  }
}
export { copia };

// Curva monótona (Fritsch-Carlson): pasa por los puntos sin ondular entre ellos.
export function trazar(puntos, pasos = 256) {
  const p = [...puntos].sort((a, b) => a[0] - b[0]), n = p.length;
  const d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (p[i + 1][1] - p[i][1]) / Math.max(1e-6, p[i + 1][0] - p[i][0]);
  for (let i = 0; i < n; i++) m[i] = i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (!d[i]) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
  }
  const y = new Float32Array(pasos);
  for (let k = 0, i = 0; k < pasos; k++) {
    const x = k / (pasos - 1);
    if (x <= p[0][0]) { y[k] = p[0][1]; continue; }
    if (x >= p[n - 1][0]) { y[k] = p[n - 1][1]; continue; }
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0], t = (x - p[i][0]) / h, t2 = t * t, t3 = t2 * t;
    y[k] = (2 * t3 - 3 * t2 + 1) * p[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * p[i + 1][1] + (t3 - t2) * h * m[i + 1];
  }
  return y;
}
