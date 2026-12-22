import { TONOS, empujon } from './color.js';
import { AJUSTES, Estado, PLANOS, RUEDAS, nodo, trazar } from './estado.js';
import { quieto, reproducir, video } from './gl.js';
import { Motor } from './motor.js';

const $ = (id) => document.getElementById(id);
const limitar = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const VISTAS = { nada: 'Nada', neutro: 'Sin etalonar', camara: 'Cámara', pelicula: 'Película' };
const MEDIDORES = {
  onda: ['Onda', 'Onda: cada punto de la imagen sube según su luz. Pasa por la imagen para encontrarlo.'],
  parade: ['Parade', 'Parade: rojo, verde y azul por separado. Si uno queda más alto, la imagen tira a ese color.'],
  vector: ['Vectorscopio', 'Vectorscopio: la dirección es el tono y la distancia al centro, la intensidad.'],
};
const PESTANAS = { ruedas: 'Ruedas', ajustes: 'Ajustes', curva: 'Curva', zona: 'Zona' };
const INICIO = 'Arrastra dentro de un círculo y verás moverse la nube. Empieza por enfriar las sombras.';

export async function sala(activa) {
  const motor = new Motor($('lienzo'));
  const estado = new Estado(refrescar);
  let v, peli = null, referencia = 'nada', corte = 0.5, medidor = 'onda', pestana = 'ruedas';
  let seleccion = false, cuentagotas = false, dedo = null, parado = quieto, sucio = true, firma = '';
  const mezcla = { parade: 0, vector: 0 };
  const ayuda = (t) => { $('ayuda').textContent = t; };
  const tocar = () => { sucio = true; };

  // ---------- Piezas fijas
  const opciones = (caja, lista, elegir) => {
    caja.innerHTML = Object.entries(lista).map(([id, n]) => `<button type="button" data-id="${id}">${Array.isArray(n) ? n[0] : n}</button>`).join('');
    caja.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) elegir(b.dataset.id); });
  };
  const marcar = (caja, id) => { for (const b of caja.children) b.setAttribute('aria-pressed', b.dataset.id === id); };
  opciones($('planos'), PLANOS, cambiarPlano);
  opciones($('comparar'), VISTAS, comparar);
  opciones($('medidores'), MEDIDORES, (id) => { medidor = id; ayuda(MEDIDORES[id][1]); refrescar(); });
  opciones($('pestanas'), PESTANAS, (id) => { pestana = id; cuentagotas = false; if (id !== 'zona') seleccion = false; refrescar(); });

  $('ruedas').innerHTML = RUEDAS.map((r) => `<div class="rueda" data-rueda="${r.id}">
    <div class="disco"><svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="86"/><path d="M-86 0H86M0-86V86"/>${TONOS.map(([, g]) => {
      const q = (g * Math.PI) / 180, c = empujon(Math.cos(q), Math.sin(q)).map((x) => Math.round(limitar(0.55 + x * 0.4) * 255));
      return `<circle class="tono" cx="${Math.cos(q) * 94}" cy="${-Math.sin(q) * 94}" r="2.6" style="fill:rgb(${c})"/>`;
    }).join('')}<line class="hilo"/><circle class="tirador" r="9" tabindex="0" role="slider" aria-label="${r.nombre}: color" aria-valuemin="0" aria-valuemax="100"/></svg></div>
    <label><span><b>${r.nombre}</b> ${r.tecnico}</span><output></output><input type="range" min="-1" max="1" step="0.01" aria-label="${r.nombre}: luz"></label></div>`).join('');

  for (const el of document.querySelectorAll('.rueda')) {
    const r = RUEDAS.find((x) => x.id === el.dataset.rueda), disco = el.querySelector('.disco'), tirador = el.querySelector('.tirador'), luz = el.querySelector('input');
    let previo = null;
    const mover = (dx, dy) => {
      const k = estado.n[r.id];
      let x = k.x + dx, y = k.y + dy;
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
      Object.assign(k, { x, y });
      pintarRuedas();
      tocar();
    };
    disco.addEventListener('pointerdown', (e) => { previo = [e.clientX, e.clientY]; disco.setPointerCapture(e.pointerId); ayuda(r.ayuda); });
    disco.addEventListener('pointermove', (e) => {
      if (!previo) return;
      const radio = disco.clientWidth * 0.43;
      mover((e.clientX - previo[0]) / radio, -(e.clientY - previo[1]) / radio);
      previo = [e.clientX, e.clientY];
    });
    for (const f of ['pointerup', 'pointercancel']) disco.addEventListener(f, () => { previo = null; estado.guardar(); });
    disco.addEventListener('dblclick', () => { Object.assign(estado.n[r.id], { x: 0, y: 0 }); estado.guardar(); });
    tirador.addEventListener('focus', () => ayuda(r.ayuda));
    tirador.addEventListener('keydown', (e) => {
      const p = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, 0.03], ArrowDown: [0, -0.03] }[e.key];
      if (p) { mover(...p); estado.guardar(); e.preventDefault(); }
      if (e.key === 'Home') { Object.assign(estado.n[r.id], { x: 0, y: 0 }); estado.guardar(); e.preventDefault(); }
    });
    luz.addEventListener('input', () => { estado.n[r.id].luz = +luz.value; pintarRuedas(); tocar(); ayuda(r.ayuda); });
    luz.addEventListener('change', () => estado.guardar());
    luz.addEventListener('dblclick', () => { estado.n[r.id].luz = 0; estado.guardar(); });
  }
  function pintarRuedas() {
    for (const el of document.querySelectorAll('.rueda')) {
      const { x, y, luz } = estado.n[el.dataset.rueda], t = el.querySelector('.tirador'), h = el.querySelector('.hilo');
      t.setAttribute('cx', x * 86);
      t.setAttribute('cy', -y * 86);
      h.setAttribute('x2', x * 86);
      h.setAttribute('y2', -y * 86);
      const fuerza = Math.round(Math.hypot(x, y) * 100);
      const g = (Math.atan2(y, x) * 180) / Math.PI, lejos = (a) => Math.abs(((a - g + 540) % 360) - 180);
      t.setAttribute('aria-valuenow', fuerza);
      t.setAttribute('aria-valuetext', fuerza ? `${fuerza} % hacia ${TONOS.reduce((a, b) => (lejos(b[1]) < lejos(a[1]) ? b : a))[0]}` : 'neutro');
      el.querySelector('input').value = luz;
      el.querySelector('output').textContent = luz ? `${luz > 0 ? '+' : '−'}${Math.abs(Math.round(luz * 100))}` : '0';
    }
  }

  $('ajustes').innerHTML = AJUSTES.map((a) => `<label data-ajuste="${a.id}"><span><b>${a.nombre}</b> ${a.tecnico}</span><output></output><input type="range" min="${a.min}" max="${a.max}" step="0.01"></label>`).join('');
  for (const el of $('ajustes').children) {
    const a = AJUSTES.find((x) => x.id === el.dataset.ajuste), i = el.querySelector('input');
    i.addEventListener('input', () => { estado.n[a.id] = +i.value; pintarAjustes(); tocar(); ayuda(a.ayuda); });
    i.addEventListener('focus', () => ayuda(a.ayuda));
    i.addEventListener('change', () => estado.guardar());
    i.addEventListener('dblclick', () => { estado.n[a.id] = a.base; estado.guardar(); });
  }
  function pintarAjustes() {
    for (const el of $('ajustes').children) {
      const x = estado.n[el.dataset.ajuste];
      el.querySelector('input').value = x;
      el.querySelector('output').textContent = x.toFixed(2).replace('.', ',').replace('-', '−');
    }
  }

  // ---------- Curva
  const lienzoCurva = $('trazo');
  let agarrado = -1;
  const enCurva = (e) => { const r = lienzoCurva.getBoundingClientRect(); return [limitar((e.clientX - r.left) / r.width), limitar(1 - (e.clientY - r.top) / r.height)]; };
  lienzoCurva.addEventListener('pointerdown', (e) => {
    const [x, y] = enCurva(e), c = estado.n.curva, r = lienzoCurva.getBoundingClientRect();
    agarrado = c.findIndex((p) => Math.hypot((p[0] - x) * r.width, (p[1] - y) * r.height) < 22);
    if (agarrado < 0 && c.length < 8) {
      c.push([x, y]);
      c.sort((a, b) => a[0] - b[0]);
      agarrado = c.findIndex((p) => p[0] === x && p[1] === y);
    }
    lienzoCurva.setPointerCapture(e.pointerId);
    pintarCurva();
    tocar();
  });
  lienzoCurva.addEventListener('pointermove', (e) => {
    if (agarrado < 0) return;
    const [x, y] = enCurva(e), c = estado.n.curva;
    c[agarrado] = [limitar(x, agarrado ? c[agarrado - 1][0] + 0.02 : 0, agarrado < c.length - 1 ? c[agarrado + 1][0] - 0.02 : 1), y];
    pintarCurva();
    tocar();
  });
  for (const f of ['pointerup', 'pointercancel']) lienzoCurva.addEventListener(f, () => { agarrado = -1; estado.guardar(); });
  lienzoCurva.addEventListener('dblclick', (e) => {
    const [x, y] = enCurva(e), c = estado.n.curva, i = c.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) < 0.09);
    if (i > 0 && i < c.length - 1) { c.splice(i, 1); estado.guardar(); }
  });
  $('curva-s').onclick = () => { estado.n.curva = [[0, 0], [0.27, 0.21], [0.6, 0.67], [1, 1]]; estado.guardar(); };
  $('curva-negros').onclick = () => { estado.n.curva = [[0, 0.16], [0.22, 0.25], [0.5, 0.5], [1, 1]]; estado.guardar(); };
  $('curva-recta').onclick = () => { estado.n.curva = [[0, 0], [1, 1]]; estado.guardar(); };
  function pintarCurva() {
    const y = trazar(estado.n.curva, 80);
    lienzoCurva.innerHTML = `<path class="reja" d="M25 0V100M50 0V100M75 0V100M0 25H100M0 50H100M0 75H100M0 100L100 0"/><path class="linea" d="M${[...y].map((v, i) => `${(i / 79) * 100} ${100 - limitar(v) * 100}`).join('L')}"/>`;
    $('puntos').innerHTML = estado.n.curva.map(([a, b]) => `<i style="left:${a * 100}%;top:${100 - b * 100}%"></i>`).join('');
  }

  // ---------- Zona
  const deZona = [['ventana', 'suave', 'forma-suave'], ['tono', 'ancho', 'tono-ancho'], ['tono', 'suave', 'tono-suave']];
  for (const [g, k, id] of deZona) {
    $(id).addEventListener('input', () => { estado.n[g][k] = +$(id).value; tocar(); });
    $(id).addEventListener('change', () => estado.guardar());
  }
  $('forma').onclick = () => { estado.n.ventana.activa = !estado.n.ventana.activa; ayuda('Arrastra el óvalo sobre lo que quieras tocar. Lo que cambies en este nodo solo afecta ahí.'); estado.guardar(); };
  $('invertir').onclick = () => { estado.n.ventana.invertir = !estado.n.ventana.invertir; estado.guardar(); };
  $('tono').onclick = () => {
    cuentagotas = !cuentagotas;
    if (cuentagotas) ayuda('Toca en la imagen el color que quieras cambiar.');
    refrescar();
  };
  $('tono-quitar').onclick = () => { estado.n.tono.activo = false; seleccion = false; estado.guardar(); };
  $('ver-seleccion').onclick = () => { seleccion = !seleccion; refrescar(); };

  // ---------- Imagen: señalar, ventana, cuentagotas y cortinilla
  const cuadro = $('cuadro');
  const enCuadro = (e) => { const r = cuadro.getBoundingClientRect(); return [limitar((e.clientX - r.left) / r.width), limitar((e.clientY - r.top) / r.height)]; };
  let gesto = null;
  cuadro.addEventListener('pointerdown', (e) => {
    const [x, y] = enCuadro(e), w = estado.n.ventana;
    if (cuentagotas) {
      motor.subir('plano', v);
      Object.assign(estado.n.tono, motor.leer(estado.nodos, estado.p.elegido, x, y), { activo: true });
      cuentagotas = false;
      seleccion = true;
      ayuda('En gris, lo que no se toca. Ajusta la amplitud y vuelve a Ruedas para cambiar ese color.');
      estado.guardar();
      return;
    }
    if (pestana === 'zona' && w.activa) {
      const borde = e.target.dataset?.borde, dentro = Math.hypot((x - w.x) / w.rx, (y - w.y) / w.ry) < 1.1;
      if (borde || dentro) gesto = { tipo: borde || 'mover', dx: x - w.x, dy: y - w.y };
    }
    if (!gesto && referencia !== 'nada') gesto = { tipo: 'corte' };
    if (gesto) { cuadro.setPointerCapture(e.pointerId); mover(e); }
    else if (e.pointerType !== 'mouse') { dedo = [x, y]; tocar(); }
  });
  function mover(e) {
    const [x, y] = enCuadro(e), w = estado.n.ventana;
    if (gesto.tipo === 'corte') { corte = x; $('corte').value = x; }
    if (gesto.tipo === 'mover') { w.x = limitar(x - gesto.dx); w.y = limitar(y - gesto.dy); }
    if (gesto.tipo === 'ancho') w.rx = limitar(Math.abs(x - w.x), 0.03, 0.9);
    if (gesto.tipo === 'alto') w.ry = limitar(Math.abs(y - w.y), 0.04, 0.9);
    pintarVentana();
    tocar();
  }
  cuadro.addEventListener('pointermove', (e) => {
    if (gesto) mover(e);
    else if (e.pointerType === 'mouse') { dedo = enCuadro(e); tocar(); }
  });
  for (const f of ['pointerup', 'pointercancel']) cuadro.addEventListener(f, () => { if (gesto && gesto.tipo !== 'corte') estado.guardar(); gesto = null; });
  cuadro.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { dedo = null; tocar(); } });
  addEventListener('pointerdown', (e) => { if (dedo && !cuadro.contains(e.target)) { dedo = null; tocar(); } });
  $('corte').addEventListener('input', () => { corte = +$('corte').value; tocar(); });
  function pintarVentana() {
    const w = estado.n.ventana, ver = pestana === 'zona' && w.activa && estado.n.activo;
    $('ovalo').toggleAttribute('hidden', !ver);
    if (!ver) return;
    const W = cuadro.clientWidth, H = cuadro.clientHeight;
    $('ovalo').innerHTML = `<ellipse cx="${w.x * W}" cy="${w.y * H}" rx="${w.rx * W}" ry="${w.ry * H}"/>
      <circle data-borde="ancho" cx="${(w.x + w.rx) * W}" cy="${w.y * H}" r="8"/><circle data-borde="alto" cx="${w.x * W}" cy="${(w.y + w.ry) * H}" r="8"/>`;
  }
  $('ovalo').addEventListener('keydown', (e) => {
    const p = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.02], ArrowDown: [0, 0.02] }[e.key], w = estado.n.ventana;
    if (!p) return;
    e.preventDefault();
    if (e.shiftKey) { w.rx = limitar(w.rx + p[0], 0.03, 0.9); w.ry = limitar(w.ry - p[1], 0.04, 0.9); }
    else { w.x = limitar(w.x + p[0]); w.y = limitar(w.y + p[1]); }
    estado.guardar();
  });
  new ResizeObserver(() => { pintarVentana(); guias(); tocar(); }).observe(cuadro);
  new ResizeObserver(guias).observe($('medidor'));

  function guias() {
    const W = $('medidor').clientWidth, H = $('medidor').clientHeight;
    if (!W) return;
    const an = 0.88, niveles = [0, 25, 50, 75, 100].map((n) => {
      const y = H / 2 - ((n / 100 - 0.5) * 1.72 * H) / 2;
      return `<line x1="${(W * (1 - an)) / 2}" x2="${(W * (1 + an)) / 2}" y1="${y}" y2="${y}"/><text x="${(W * (1 + an)) / 2 + 7}" y="${y + 5}">${n}</text>`;
    }).join('');
    const R = 0.41 * Math.min(W, H), X = W / 2, Y = H / 2;
    $('guias').innerHTML = medidor !== 'vector' ? niveles
      : `<circle cx="${X}" cy="${Y}" r="${R}"/><line x1="${X - R}" x2="${X + R}" y1="${Y}" y2="${Y}"/><line x1="${X}" x2="${X}" y1="${Y - R}" y2="${Y + R}"/>
        <line class="piel" x1="${X}" y1="${Y}" x2="${X + Math.cos(2.147) * R}" y2="${Y - Math.sin(2.147) * R}"/><text x="${X + Math.cos(2.147) * R * 1.05 - 4}" y="${Y - Math.sin(2.147) * R * 1.05}" text-anchor="end">piel</text>` +
        TONOS.map(([n, g]) => { const q = (g * Math.PI) / 180, k = Math.cos(q); return `<text x="${X + k * R * 1.08}" y="${Y - Math.sin(q) * R * 1.1 + 5}" text-anchor="${k < -0.3 ? 'end' : k > 0.3 ? 'start' : 'middle'}">${n}</text>`; }).join('');
  }

  // ---------- Nodos
  $('nodos').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'mas') { estado.anadir(); ayuda('Nodo nuevo. Cada nodo recibe la imagen del anterior y le añade su cambio.'); return; }
    estado.p.elegido = +b.dataset.n;
    estado.guardar();
  });
  $('nodo-activo').onclick = () => { estado.n.activo = !estado.n.activo; estado.guardar(); };
  $('nodo-quitar').onclick = () => estado.quitar();
  const hace = (n) => {
    const b = nodo(), dif = (k) => JSON.stringify(n[k]) !== JSON.stringify(b[k]);
    if (n.tono.activo) return 'Un color';
    if (n.ventana.activa) return 'Una zona';
    if (dif('curva')) return 'Curva';
    if (RUEDAS.some((r) => dif(r.id)) || AJUSTES.some((a) => dif(a.id))) return 'Color';
    return 'Vacío';
  };

  // ---------- Órdenes generales
  $('deshacer').onclick = () => estado.deshacer();
  $('rehacer').onclick = () => estado.rehacer();
  $('cero').onclick = () => { estado.limpiar(); seleccion = false; ayuda(`Plano limpio. ${INICIO}`); };
  $('pausa').onclick = () => { parado = !parado; refrescar(); };
  addEventListener('keydown', (e) => {
    if (!activa()) return;
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === 'z') { e.preventDefault(); if (e.shiftKey) estado.rehacer(); else estado.deshacer(); return; }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === ' ' && !e.target.closest('button, a')) { e.preventDefault(); $('pausa').click(); }
    if (k === 'd') $('nodo-activo').click();
  });

  async function cambiarPlano(id) {
    estado.plano = id;
    marcar($('planos'), id);
    const nuevo = await video(id);
    if (estado.plano !== id) return;
    if (v && v !== nuevo) v.pause();
    v = nuevo;
    seleccion = cuentagotas = false;
    if (peli) peli.pause();
    peli = null;
    if (referencia === 'pelicula') await comparar('pelicula');
    estado.escribir();
    refrescar();
  }
  async function comparar(id) {
    referencia = id;
    marcar($('comparar'), id);
    if (id === 'pelicula') {
      const de = estado.plano, p = await video(`${de}-pelicula`);
      if (estado.plano !== de) return;
      peli = p;
      ayuda('Así quedó en el corto original. Colorista: Matthew Donato.');
    } else if (peli) peli.pause();
    if (id === 'neutro') ayuda('A la derecha, la señal convertida a pantalla y nada más.');
    if (id === 'camara') ayuda('A la derecha, la señal S-Log3 tal como la graba la cámara.');
    refrescar();
  }

  function refrescar() {
    const { p, n } = estado;
    $('nodos').innerHTML = `<span>Cámara</span>${p.nodos.map((x, i) => `<button type="button" data-n="${i}" aria-pressed="${i === p.elegido}" class="${x.activo ? '' : 'apagado'}" aria-label="Nodo ${i + 1}, ${hace(x)}${x.activo ? '' : ', apagado'}"><b>${i + 1}</b><small>${hace(x)}</small></button>`).join('')}${p.nodos.length < 6 ? '<button type="button" id="mas" aria-label="Añadir un nodo"><b>+</b><small>Añadir</small></button>' : ''}<span>Pantalla</span>`;
    $('nodo-activo').textContent = n.activo ? 'Apagar nodo' : 'Encender nodo';
    $('nodo-quitar').textContent = p.nodos.length > 1 ? 'Quitar nodo' : 'Vaciar nodo';
    $('deshacer').disabled = !p.atras.length;
    $('rehacer').disabled = !p.delante.length;
    $('cero').disabled = !estado.tocado;
    marcar($('planos'), estado.plano);
    marcar($('comparar'), referencia);
    marcar($('medidores'), medidor);
    marcar($('pestanas'), pestana);
    for (const id in PESTANAS) $(`panel-${id}`).hidden = id !== pestana;
    $('panel').classList.toggle('apagado', !n.activo);
    $('corte').hidden = referencia === 'nada';
    $('rotulos').hidden = referencia === 'nada';
    $('rotulo-ref').textContent = VISTAS[referencia];
    $('pausa').setAttribute('aria-label', parado ? 'Reproducir' : 'Pausar');
    $('pausa').classList.toggle('parado', parado);
    $('forma').setAttribute('aria-pressed', n.ventana.activa);
    $('forma').textContent = n.ventana.activa ? 'Quitar la forma' : 'Dibujar una forma';
    $('invertir').setAttribute('aria-pressed', n.ventana.invertir);
    $('invertir').disabled = $('forma-suave').disabled = !n.ventana.activa;
    $('tono').setAttribute('aria-pressed', cuentagotas);
    $('tono').textContent = cuentagotas ? 'Toca un color en la imagen' : n.tono.activo ? 'Elegir otro color' : 'Elegir un color';
    $('muestra').hidden = $('tono-quitar').hidden = !n.tono.activo;
    $('muestra').style.background = `hsl(${n.tono.h * 360} ${Math.max(45, n.tono.s * 100)}% ${limitar(n.tono.l, 0.3, 0.7) * 100}%)`;
    $('tono-ancho').disabled = $('tono-suave').disabled = !n.tono.activo;
    $('ver-seleccion').setAttribute('aria-pressed', seleccion);
    $('ver-seleccion').disabled = !n.tono.activo && !n.ventana.activa;
    for (const [g, k, id] of deZona) $(id).value = n[g][k];
    cuadro.classList.toggle('gota', cuentagotas);
    cuadro.classList.toggle('activo', cuentagotas || referencia !== 'nada' || (pestana === 'zona' && n.ventana.activa));
    pintarRuedas();
    pintarAjustes();
    pintarCurva();
    pintarVentana();
    guias();
    tocar();
  }

  // ---------- Dibujo
  const discos = [...document.querySelectorAll('.disco')];
  let antes = 0;
  function dibujar(ms) {
    requestAnimationFrame(dibujar);
    const paso = quieto ? 1 : Math.min(0.06, (ms - antes) / 700);
    antes = ms;
    if (!activa()) { if (v && !v.paused) v.pause(); if (peli && !peli.paused) peli.pause(); return; }
    if (!v) return;
    if (parado !== v.paused) { if (parado) v.pause(); else reproducir(v); }
    if (peli && referencia === 'pelicula') {
      const salto = Math.abs(peli.currentTime - v.currentTime);
      if (parado !== peli.paused) { if (parado) peli.pause(); else reproducir(peli); }
      if (salto > 0.07 && salto < 4.8 && !peli.seeking) peli.currentTime = v.currentTime;
    }
    let vuela = false;
    for (const k in mezcla) {
      const meta = medidor === k ? 1 : 0;
      if (mezcla[k] !== meta) { mezcla[k] = meta > mezcla[k] ? Math.min(meta, mezcla[k] + paso) : Math.max(meta, mezcla[k] - paso); vuela = true; }
    }
    const ahora = `${v.currentTime}|${peli?.currentTime}|${scrollY}|${$('abajo').scrollTop}|${innerWidth}x${innerHeight}`;
    if (!sucio && !vuela && ahora === firma) return;
    firma = ahora;
    sucio = false;
    motor.subir('plano', v);
    if (peli && referencia === 'pelicula') motor.subir('pelicula', peli);
    motor.etalonar(estado.nodos, estado.p.elegido, seleccion);
    motor.empezar(Math.min(devicePixelRatio || 1, 2));
    motor.verMonitor(cuadro, { corte, referencia: Object.keys(VISTAS).indexOf(referencia) });
    motor.verMedidor($('medidor'), $('abajo'), { ...mezcla, dedo, t: ms / 1000 });
    if (pestana === 'ruedas') discos.forEach((d, i) => motor.verRueda(d, $('abajo'), i));
  }

  ayuda(INICIO);
  await cambiarPlano(estado.plano);
  requestAnimationFrame(dibujar);
}
