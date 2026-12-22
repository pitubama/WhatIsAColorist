import { Motor, NEUTRO, descargar, mezclar } from './motor.js';
import { Parade } from './scopes.js';
import { Bola, empujon } from './bolas.js';
import { PLANOS, ajustes } from './planos.js';

const $ = (id) => document.getElementById(id);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Subtítulos con la medida habitual del oficio: dos líneas de 42 caracteres como mucho.
const TODO = { conversion: 1, equilibrio: 1, zonas: 1, ambiente: 1 };
const PASOS = [
  { texto: 'Una película no sale así de la cámara.', ver: TODO },
  { nodo: 'camara', texto: 'Sale así: gris, plana y sin contraste.\nEs a propósito: ahí cabe toda la luz.', ver: {} },
  { nodo: 'pantalla', texto: 'Primero se adapta a tu pantalla.\nYa parece normal, pero aún no dice nada.', ver: { conversion: 1 } },
  { nodo: 'equilibrio', texto: 'Después se equilibra la luz: qué es negro,\nqué es blanco y qué queda en medio.', ver: { conversion: 1, equilibrio: 1 } },
  { nodo: 'zonas', texto: 'Luego, por zonas: el fondo se oscurece\ny tus ojos se van al soldador.', ver: { conversion: 1, equilibrio: 1, zonas: 1 } },
  { nodo: 'ambiente', texto: 'Y por fin, el ambiente: sombras frías,\nchispas cálidas. Ahora hay una historia.', ver: TODO },
  { juego: true, texto: 'Te toca. Arrastra las bolas\ny lleva la imagen adonde quieras.' },
];
const NODOS = [
  ['camara', 'Cámara', 'S-Log3'],
  ['equilibrio', 'Equilibrio', 'Primaria'],
  ['zonas', 'Zonas', 'Secundarias'],
  ['ambiente', 'Ambiente', 'Look'],
  ['pantalla', 'Pantalla', 'Rec.709'],
];
const BOLAS = [['lift', 'Sombras', 'Lift'], ['gamma', 'Medios', 'Gamma'], ['gain', 'Luces', 'Gain']];

let motor;
try {
  motor = new Motor($('imagen'));
} catch (error) {
  $('pelicula').src = 'img/planos/soldador-pelicula.jpg';
  $('pelicula').hidden = false;
  $('pelicula').classList.add('visible');
  $('subtitulo').textContent = 'Para tocar el color hace falta WebGL 2.\nActívalo o abre la página en otro navegador.';
  document.querySelector('.mesa').hidden = true;
  throw error;
}
const parade = new Parade($('onda'));
let paso = 0, plano = 'soldador', textura, actual, viaje = null, pendiente = false;

const ruta = (p) => `img/planos/${p}-log.jpg`;

function pintar() {
  pendiente = false;
  if (viaje) {
    const t = Math.min(1, (performance.now() - viaje.inicio) / viaje.dura);
    actual = mezclar(viaje.de, viaje.a, t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
    if (t === 1) viaje = null;
  }
  const lienzo = $('imagen');
  const ancho = Math.min(1920, Math.round(lienzo.clientWidth * Math.min(devicePixelRatio || 1, 2))) || 960;
  motor.pintar(textura, actual, ancho, Math.round(ancho / textura.aspecto));
  if (!PASOS[paso].juego) copiar(document.querySelector('[data-nodo=pantalla] canvas'));
  if ($('pelicula').hidden) parade.pintar(lienzo);
  if (viaje) pedir();
}
function pedir() {
  if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); }
}
function copiar(destino) {
  destino.getContext('2d').drawImage(motor.lienzo, 0, 0, destino.width, destino.height);
}
function miniatura(destino, tex, a) {
  motor.pintar(tex, a, destino.width, destino.height);
  copiar(destino);
}
function irA(objetivo, dura = 1300) {
  if (quieto || !dura) { viaje = null; actual = objetivo; } else viaje = { de: actual, a: objetivo, inicio: performance.now(), dura };
  pedir();
}

// Cadena de nodos
$('cadena').innerHTML = NODOS.map(([id, nombre, tecnico]) => `
  <li><button type="button" class="nodo" data-nodo="${id}"><canvas width="336" height="177" aria-hidden="true"></canvas><b>${nombre}</b><small>${tecnico}</small></button></li>`).join('');
$('cadena').addEventListener('click', (e) => {
  const n = e.target.closest('.nodo');
  if (n) mostrar(PASOS.findIndex((p) => p.nodo === n.dataset.nodo));
});

// Bolas
$('bolas').innerHTML = BOLAS.map(([id, nombre, tecnico]) => `
  <div class="bola"><canvas id="bola-${id}" tabindex="0" role="slider" aria-label="${nombre}: color" aria-valuemin="0" aria-valuemax="100"></canvas>
  <input id="rueda-${id}" type="range" min="-100" max="100" value="0" aria-label="${nombre}: luminosidad">
  <b>${nombre}</b><small>${tecnico}</small></div>`).join('');
const bolas = BOLAS.map(([id]) => ({ id, bola: new Bola($(`bola-${id}`), jugar), rueda: $(`rueda-${id}`) }));
for (const b of bolas) {
  b.rueda.addEventListener('input', jugar);
  b.rueda.addEventListener('dblclick', () => { b.rueda.value = 0; jugar(); });
}
const ALCANCE = { lift: [0.09, 0.16, 0], gamma: [0.3, 0.45, 1], gain: [0.26, 0.4, 1] };
function mano() {
  const a = { ...NEUTRO, conversion: 1 };
  for (const { id, bola, rueda } of bolas) {
    const [color, luz, base] = ALCANCE[id];
    a[id] = empujon(bola.x, bola.y).map((v) => base + v * color + (rueda.value / 100) * luz);
  }
  return a;
}
function jugar() {
  if (!PASOS[paso].juego) return;
  verPelicula(false);
  irA(mano(), 0);
}
function aCero() {
  for (const { bola, rueda } of bolas) {
    rueda.value = 0;
    bola.x = bola.y = 0;
    bola.pintar();
  }
}

// Planos para jugar
$('planos').innerHTML = Object.entries(PLANOS).map(([id, p]) => `
  <button type="button" data-plano="${id}" aria-pressed="${id === plano}" aria-label="${p.nombre}"><canvas width="236" height="124"></canvas></button>`).join('');
$('planos').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  await elegir(b.dataset.plano);
  aCero();
  verPelicula(false);
  irA(mano(), 0);
});
async function elegir(id) {
  plano = id;
  textura = await motor.plano(ruta(id));
  for (const b of $('planos').children) b.setAttribute('aria-pressed', b.dataset.plano === id);
}

const peliculas = new Map();
async function verPelicula(si) {
  const img = $('pelicula');
  $('comparar').setAttribute('aria-pressed', si);
  if (si) {
    if (!peliculas.has(plano)) peliculas.set(plano, URL.createObjectURL(await descargar(`img/planos/${plano}-pelicula.jpg`)));
    img.src = peliculas.get(plano);
    await img.decode();
    if ($('comparar').getAttribute('aria-pressed') !== 'true') return;
    img.hidden = false;
    img.classList.add('visible');
    parade.pintar(img);
    rotular('Así quedó en la película.\nColorista: Matthew Donato.');
  } else if (!img.hidden) {
    img.hidden = true;
    img.classList.remove('visible');
    pedir();
    rotular(PASOS[paso].texto);
  }
}
const rotular = (t) => { $('subtitulo').textContent = t; };

async function mostrar(n) {
  clearTimeout(arranque);
  const antes = PASOS[paso];
  paso = Math.max(0, Math.min(PASOS.length - 1, n));
  const p = PASOS[paso];
  verPelicula(false);
  rotular(p.texto);
  $('juego').hidden = $('cero').hidden = $('comparar').hidden = !p.juego;
  $('cadena').hidden = Boolean(p.juego);
  if (p.juego) $('anterior').focus({ preventScroll: true, focusVisible: false });
  $('siguiente').hidden = Boolean(p.juego);
  $('siguiente').textContent = PASOS[paso + 1]?.juego ? 'Probar yo' : 'Siguiente';
  $('anterior').textContent = p.juego ? 'Volver al recorrido' : 'Anterior';
  $('anterior').disabled = paso === 0;
  $('ventana').classList.toggle('visible', p.nodo === 'zonas');
  for (const b of document.querySelectorAll('.nodo')) {
    const id = b.dataset.nodo;
    const activo = id === 'camara' || (id === 'pantalla' ? p.ver?.conversion : p.ver?.[id]);
    b.classList.toggle('apagado', !activo);
    if (id === p.nodo) b.setAttribute('aria-current', 'step');
    else b.removeAttribute('aria-current');
  }
  if (p.juego) {
    aCero();
    irA(mano());
  } else {
    if (antes.juego && plano !== 'soldador') await elegir('soldador');
    irA(ajustes(plano, p.ver));
  }
}

$('siguiente').onclick = () => mostrar(paso + 1);
$('anterior').onclick = () => mostrar(paso - 1);
$('cero').onclick = () => { aCero(); verPelicula(false); irA(mano(), 500); };
$('comparar').onclick = () => verPelicula($('comparar').getAttribute('aria-pressed') !== 'true');
addEventListener('keydown', (e) => {
  if (e.target.matches('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'ArrowRight') mostrar(paso + 1);
  if (e.key === 'ArrowLeft') mostrar(paso - 1);
});
new ResizeObserver(() => textura && pedir()).observe($('monitor'));

// Arranque: se ve la imagen acabada y, a los pocos segundos, la de la cámara.
let arranque;
textura = await motor.plano(ruta(plano));
const e = $('ventana').firstElementChild, [vx, vy, vw, vh] = PLANOS.soldador.zonas.ventana;
for (const [k, v] of [['cx', vx * 1920], ['cy', vy * 1012], ['rx', vw * 1012], ['ry', vh * 1012]]) e.setAttribute(k, v);
const etapas = { camara: {}, equilibrio: PASOS[3].ver, zonas: PASOS[4].ver, ambiente: TODO };
for (const id in etapas) miniatura(document.querySelector(`[data-nodo=${id}] canvas`), textura, ajustes('soldador', etapas[id]));
actual = ajustes(plano, TODO);
mostrar(0);
if (!quieto) arranque = setTimeout(() => mostrar(1), 3600);
for (const b of $('planos').children) {
  const t = await motor.plano(ruta(b.dataset.plano));
  miniatura(b.firstElementChild, t, { ...NEUTRO, conversion: 1 });
}
pintar();
