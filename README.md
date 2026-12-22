# ¿Qué es un colorista?

Web en español que enseña el oficio de colorista de cine y deja practicarlo sobre planos reales.

- **Portada**: un plano en movimiento se deshace en puntos. Los mismos puntos forman el monitor de onda, el vectorscopio y, al final, la imagen etalonada.
- **Sala de color** (`#sala`): vídeo log, cadena de nodos, ruedas, ajustes, curva, formas, selección por color, tres medidores y comparación con la cámara o con el acabado original.

## Verla en local

No hay que instalar ni compilar nada, pero necesita un servidor porque usa módulos:

    python3 -m http.server

Y abre `http://localhost:8000`. Hace falta un navegador con WebGL 2.

## Cómo está hecha

| Archivo | Qué hace |
| --- | --- |
| `js/web.js` | Cambia entre portada y sala. |
| `js/portada.js` | Los puntos de la portada y su recorrido al bajar. |
| `js/sala.js` | Controles de la sala. |
| `js/motor.js` | Etalonaje, medidores y nubes de las ruedas en WebGL 2. |
| `js/estado.js` | Nodos, historial, límites de cada control y sus textos de ayuda. |
| `js/color.js` | S-Log3, paso a Rec.709 y geometría del vectorscopio. |
| `js/gl.js` | Utilidades de WebGL y carga de vídeo. |
| `herramientas/preparar_planos.py` | Convierte los EXR originales en los vídeos de la web. |

## Decisiones de color

- Cada nodo trabaja sobre la señal S-Log3 / S-Gamut3.Cine y recibe el resultado del anterior. El paso a Rec.709 va siempre al final.
- El paso a pantalla es una curva propia, no la de ACES ni la de otro programa.
- La forma y la selección por color se calculan sobre la entrada del nodo, así que no cambian al mover sus controles.
- Los medidores leen la imagen de pantalla, de 0 a 100 %.
- Los vídeos son de 8 bits. Con ajustes extremos pueden aparecer bandas que en un máster no saldrían.

Las imágenes tienen licencia y atribución obligatoria: ver [CREDITOS.md](CREDITOS.md).
