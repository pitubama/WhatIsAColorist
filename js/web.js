// Cambia entre la portada y la sala, y arranca cada una la primera vez que se abre.
import { portada } from './portada.js';
import { sala } from './sala.js';

const vistas = { portada, sala }, abiertas = new Set();
const $ = (id) => document.getElementById(id);
let altura = 0;

function avisar(error) {
  $('aviso').hidden = false;
  $('aviso').textContent = error.message === 'sin-webgl'
    ? 'Esta web dibuja la imagen con WebGL 2 y tu navegador no lo tiene activo. Actívalo o ábrela en otro navegador.'
    : 'No se ha podido cargar el vídeo. Revisa la conexión y vuelve a abrir la página.';
  throw error;
}
function abrir() {
  const cual = location.hash === '#sala' ? 'sala' : 'portada';
  if (document.body.dataset.vista === 'portada') altura = scrollY;
  document.body.dataset.vista = cual;
  scrollTo(0, cual === 'portada' ? altura : 0);
  if (!abiertas.has(cual)) {
    abiertas.add(cual);
    vistas[cual](() => document.body.dataset.vista === cual && !document.hidden).catch(avisar);
  }
}
addEventListener('hashchange', abrir);
abrir();
