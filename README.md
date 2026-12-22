# ¿Qué es un colorista?

Web en español que explica el oficio de colorista de cine sobre planos reales y deja probarlo.

Esta rama contiene la pantalla de muestra: el recorrido por un plano, de la cámara al acabado, y tres bolas de control para etalonar.

## Verla en local

No hay que instalar ni compilar nada, pero necesita un servidor porque usa módulos:

    python3 -m http.server

Y abre `http://localhost:8000`.

## Cómo está hecha

| Archivo | Qué hace |
| --- | --- |
| `js/motor.js` | Motor de color en WebGL 2. Etalona sobre S-Log3 / S-Gamut3.Cine y convierte a pantalla al final. |
| `js/planos.js` | Planos disponibles y ajustes de cada paso. |
| `js/scopes.js` | Monitor de onda en modo parade RGB. |
| `js/bolas.js` | Bolas de control, orientadas como un vectorscopio. |
| `js/app.js` | Pasos, subtítulos y controles. |
| `herramientas/preparar_planos.py` | Convierte los EXR originales en los planos de la web. |

La conversión a pantalla es una curva propia, no la de ACES ni la de otro programa. Los planos se sirven en 8 bits con ruido añadido para evitar bandas.

Las imágenes tienen licencia y atribución obligatoria: ver [CREDITOS.md](CREDITOS.md).
