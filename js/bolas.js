// Bola de control: se arrastra como una de verdad y gira bajo el dedo.
// El anillo de luces indica hacia qué color se está empujando, con la misma
// orientación que un vectorscopio (rojo arriba a la izquierda, azul a la derecha).

const LUCES = 48;
const PUNTOS = Array.from({ length: 90 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 90, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r];
});

// De posición (Cb, Cr) a un empujón de color que no cambia la luminosidad.
export function empujon(x, y) {
  return [1.5748 * y, -0.1873 * x - 0.4681 * y, 1.8556 * x];
}

const TONOS = [[103, 'rojo'], [61, 'magenta'], [347, 'azul'], [283, 'cian'], [241, 'verde'], [167, 'amarillo'], [135, 'naranja']];
function nombrar(x, y) {
  const fuerza = Math.round(Math.hypot(x, y) * 100);
  if (!fuerza) return 'neutro';
  const g = (Math.atan2(y, x) * 180) / Math.PI;
  const lejos = (t) => Math.abs(((t - g + 540) % 360) - 180);
  const tono = TONOS.reduce((a, b) => (lejos(b[0]) < lejos(a[0]) ? b : a))[1];
  return `hacia ${tono}, ${fuerza} %`;
}

export class Bola {
  constructor(lienzo, alMover) {
    this.lienzo = lienzo;
    this.ctx = lienzo.getContext('2d');
    this.alMover = alMover;
    this.x = 0;
    this.y = 0;
    this.giro = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    lienzo.addEventListener('pointerdown', (e) => {
      lienzo.setPointerCapture(e.pointerId);
      this.ultimo = [e.clientX, e.clientY];
    });
    lienzo.addEventListener('pointermove', (e) => {
      if (!this.ultimo) return;
      const dx = e.clientX - this.ultimo[0], dy = e.clientY - this.ultimo[1];
      this.ultimo = [e.clientX, e.clientY];
      this.mover(dx, dy);
    });
    for (const fin of ['pointerup', 'pointercancel']) lienzo.addEventListener(fin, () => { this.ultimo = null; });
    lienzo.addEventListener('dblclick', () => this.centrar());
    lienzo.addEventListener('keydown', (e) => {
      const paso = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, -6], ArrowDown: [0, 6] }[e.key];
      if (paso) this.mover(...paso);
      else if (e.key === 'Home') this.centrar();
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    new ResizeObserver(() => this.pintar()).observe(lienzo);
  }

  mover(dx, dy) {
    const radio = this.lienzo.clientWidth * 0.36;
    let x = this.x + dx / (radio * 3), y = this.y - dy / (radio * 3);
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    this.x = x;
    this.y = y;
    const ang = Math.hypot(dx, dy) / radio;
    if (ang) {
      const largo = Math.hypot(dx, dy), ux = -dy / largo, uy = dx / largo;
      const c = Math.cos(ang), s = Math.sin(ang), k = 1 - c;
      const m3 = [[c + ux * ux * k, ux * uy * k, uy * s], [ux * uy * k, c + uy * uy * k, -ux * s], [-uy * s, ux * s, c]];
      this.giro = m3.map((f) => [0, 1, 2].map((j) => f[0] * this.giro[0][j] + f[1] * this.giro[1][j] + f[2] * this.giro[2][j]));
    }
    this.pintar();
    this.alMover();
  }

  centrar() {
    this.x = 0;
    this.y = 0;
    this.pintar();
    this.alMover();
  }

  pintar() {
    const { lienzo, ctx } = this;
    const px = Math.round(lienzo.clientWidth * Math.min(devicePixelRatio || 1, 3));
    if (!px) return;
    if (lienzo.width !== px) lienzo.width = lienzo.height = px;
    const c = px / 2, R = px * 0.36;
    ctx.clearRect(0, 0, px, px);

    // Anillo de luces
    const fuerza = Math.hypot(this.x, this.y), rumbo = Math.atan2(this.y, this.x);
    for (let i = 0; i < LUCES; i++) {
      const a = (i / LUCES) * Math.PI * 2;
      const cerca = Math.max(0, Math.cos(a - rumbo)) ** 6 * Math.min(1, fuerza * 2.4);
      const e = empujon(Math.cos(a), Math.sin(a)).map((v) => Math.round(255 * Math.min(1, Math.max(0, 0.52 + v * 0.36))));
      ctx.globalAlpha = 0.42 + 0.58 * cerca;
      ctx.fillStyle = `rgb(${e})`;
      ctx.beginPath();
      ctx.arc(c + Math.cos(a) * px * 0.455, c - Math.sin(a) * px * 0.455, px * (0.0095 + 0.012 * cerca), 0, 7);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Hueco y bola
    let g = ctx.createRadialGradient(c, c, R * 0.95, c, c, R * 1.14);
    g.addColorStop(0, '#000');
    g.addColorStop(0.7, '#101010');
    g.addColorStop(1, '#3a3a3a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, R * 1.12, 0, 7);
    ctx.fill();
    g = ctx.createRadialGradient(c - R * 0.35, c - R * 0.48, R * 0.05, c, c, R);
    g.addColorStop(0, '#f1f1f1');
    g.addColorStop(0.35, '#b9b9b9');
    g.addColorStop(0.8, '#707070');
    g.addColorStop(1, '#3c3c3c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, R, 0, 7);
    ctx.fill();

    // Motas de la superficie: hacen visible el giro
    for (const p of PUNTOS) {
      const [x, y, z] = this.giro.map((f) => f[0] * p[0] + f[1] * p[1] + f[2] * p[2]);
      if (z < 0.08) continue;
      ctx.fillStyle = `rgba(30,30,30,${0.55 * z})`;
      ctx.beginPath();
      ctx.ellipse(c + x * R, c + y * R, R * 0.034, R * 0.034 * Math.max(0.3, z), Math.atan2(y, x) + Math.PI / 2, 0, 7);
      ctx.fill();
    }
    lienzo.setAttribute('aria-valuetext', nombrar(this.x, this.y));
    lienzo.setAttribute('aria-valuenow', Math.round(fuerza * 100));
  }
}
