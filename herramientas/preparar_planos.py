"""Convierte fotogramas del máster sin etalonar de "Sparks" (ACES lineal, EXR)
en imágenes S-Log3 / S-Gamut3.Cine listas para el motor de color de la web.

Uso: python3 preparar_planos.py carpeta_con_exr sparks_sdr.mp4 carpeta_destino

La carpeta de EXR debe contener nam_<fotograma>.exr. Los originales y sus rutas
están en CREDITOS.md. Requiere numpy, Pillow, OpenEXR y ffmpeg.
"""
import subprocess
import sys

import numpy as np
import OpenEXR
from PIL import Image

PLANOS = {"soldador": 7073, "chispas": 5874, "retrato": 4675, "obra": 9470}
ANCHO, ALTO = 1920, 1012

# El codificado SDR publicado va un fotograma por detrás del máster.
DESFASE_SDR = -1
FPS = 60000 / 1001


def rgb_a_xyz(primarios, blanco):
    m = np.array([[x / y, 1, (1 - x - y) / y] for x, y in primarios]).T
    w = np.array([blanco[0] / blanco[1], 1, (1 - sum(blanco)) / blanco[1]])
    return m * np.linalg.solve(m, w), w


AP0, D60 = rgb_a_xyz([(0.7347, 0.2653), (0, 1), (0.0001, -0.077)], (0.32168, 0.33767))
SGAMUT3_CINE, D65 = rgb_a_xyz([(0.766, 0.275), (0.225, 0.8), (0.089, -0.087)], (0.3127, 0.329))
BRADFORD = np.array([[0.8951, 0.2664, -0.1614], [-0.7502, 1.7135, 0.0367], [0.0389, -0.0685, 1.0296]])
ADAPTACION = np.linalg.inv(BRADFORD) @ np.diag((BRADFORD @ D65) / (BRADFORD @ D60)) @ BRADFORD
ACES_A_SONY = np.linalg.inv(SGAMUT3_CINE) @ ADAPTACION @ AP0


def slog3(x):
    """Curva S-Log3 publicada por Sony. Entrada: reflectancia lineal. Salida: 0-1."""
    alto = (420 + np.log10((np.maximum(x, 0.01125) + 0.01) / 0.19) * 261.5) / 1023
    bajo = (x * (171.2102946929 - 95) / 0.01125 + 95) / 1023
    return np.where(x >= 0.01125, alto, bajo)


def leer_exr(ruta):
    canales = OpenEXR.File(ruta).channels()
    if "RGB" in canales:
        imagen = canales["RGB"].pixels
    else:
        imagen = np.stack([canales[c].pixels for c in "RGB"], -1)
    return np.nan_to_num(imagen.astype(np.float32))


def reducir(imagen):
    capas = [
        np.asarray(Image.fromarray(imagen[..., i]).resize((ANCHO, ALTO), Image.LANCZOS))
        for i in range(3)
    ]
    return np.stack(capas, -1)


def main(origen, sdr, destino):
    azar = np.random.default_rng(3)
    for nombre, fotograma in PLANOS.items():
        lineal = reducir(leer_exr(f"{origen}/nam_{fotograma}.exr")) @ ACES_A_SONY.T
        codigo = np.clip(slog3(lineal), 0, 1) * 255
        # Ruido triangular antes de bajar a 8 bits: evita bandas al subir el contraste.
        ruido = azar.random(codigo.shape) - azar.random(codigo.shape)
        plano = np.clip(np.round(codigo + ruido * 0.5), 0, 255).astype(np.uint8)
        Image.fromarray(plano).save(f"{destino}/{nombre}-log.jpg", quality=93, subsampling=0)

        segundo = (fotograma + DESFASE_SDR + 0.25) / FPS
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-ss", f"{segundo:.5f}", "-i", sdr, "-frames:v", "1",
             "-vf", f"scale={ANCHO}:{ALTO}:in_color_matrix=bt709:out_color_matrix=bt601:out_range=pc",
             "-q:v", "3", f"{destino}/{nombre}-pelicula.jpg"],
            check=True,
        )


if __name__ == "__main__":
    main(*sys.argv[1:4])
