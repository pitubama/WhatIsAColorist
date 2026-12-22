// Monitor de onda en modo parade: rojo, verde y azul por separado, de 0 a 100 %.

const ANCHO = 192, ALTO = 180, NIVELES = 128, MARGEN = 6;
const CANALES = [[255, 92, 80], [92, 226, 112], [92, 146, 255]];

export class Parade {
  constructor(lienzo) {
    this.lienzo = lienzo;
    this.ctx = lienzo.getContext('2d');
    this.muestra = Object.assign(document.createElement('canvas'), { width: ANCHO, height: ALTO });
    this.mctx = this.muestra.getContext('2d', { willReadFrequently: true });
    lienzo.width = (ANCHO + MARGEN) * 3 - MARGEN;
    lienzo.height = NIVELES * 2;
    this.traza = this.ctx.createImageData(ANCHO, lienzo.height);
  }

  pintar(imagen) {
    const { ctx, mctx, lienzo, traza } = this;
    mctx.drawImage(imagen, 0, 0, ANCHO, ALTO);
    const px = mctx.getImageData(0, 0, ANCHO, ALTO).data;
    ctx.clearRect(0, 0, lienzo.width, lienzo.height);
    CANALES.forEach((color, c) => {
      const cuenta = new Uint16Array(ANCHO * NIVELES);
      for (let y = 0; y < ALTO; y++) {
        for (let x = 0; x < ANCHO; x++) cuenta[(px[(y * ANCHO + x) * 4 + c] >> 1) * ANCHO + x]++;
      }
      const d = traza.data;
      for (let n = 0; n < NIVELES; n++) {
        for (let x = 0; x < ANCHO; x++) {
          const v = cuenta[(NIVELES - 1 - n) * ANCHO + x];
          const a = v ? Math.min(255, 60 + v * 26) : 0;
          for (const fila of [n * 2, n * 2 + 1]) {
            const i = (fila * ANCHO + x) * 4;
            [d[i], d[i + 1], d[i + 2]] = color;
            d[i + 3] = a;
          }
        }
      }
      ctx.putImageData(traza, c * (ANCHO + MARGEN), 0);
    });
  }
}
