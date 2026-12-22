"""Prepara los planos de la web a partir de los originales de "Sparks".

Descarga los fotogramas del máster sin etalonar (ACES lineal, EXR, unos 50 MB
cada uno) y los codifica en vídeo S-Log3 / S-Gamut3.Cine. Recorta además los
mismos fotogramas del acabado SDR publicado, para poder compararlos.

Uso: python3 preparar_planos.py sparks_sdr.mp4 carpeta_destino [plano] [fotogramas]

Rutas y licencia de los originales en CREDITOS.md. Requiere numpy, Pillow,
OpenEXR, curl y ffmpeg.
"""
import os
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import OpenEXR
from PIL import Image

# Primer fotograma del máster. Se toma uno de cada dos: de 59,94 a 24 por segundo,
# con un ligero ralentí.
PLANOS = {"soldador": 6990, "chispas": 5772, "retrato": 4562, "obra": 9360}
FOTOGRAMAS, PASO, FPS = 120, 2, 24
ANCHO, ALTO = 1280, 676

# El codificado SDR publicado va un fotograma por detrás del máster.
DESFASE_SDR, FPS_SDR = -1, 60000 / 1001

CARPETA = "sparks_nam_aces_linear_20160905_01_4096x2160"
MASTER = (
    "http://download.opencontent.netflix.com.s3.amazonaws.com/TechblogAssets/Sparks/"
    f"{CARPETA}/nam/aces_linear/20160905_01/4096x2160/{CARPETA}_%07d.exr"
)
REC709 = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"]
H264 = ["-c:v", "libx264", "-g", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an"]


def rgb_a_xyz(primarios, blanco):
    m = np.array([[x / y, 1, (1 - x - y) / y] for x, y in primarios]).T
    w = np.array([blanco[0] / blanco[1], 1, (1 - sum(blanco)) / blanco[1]])
    return m * np.linalg.solve(m, w), w


AP0, D60 = rgb_a_xyz([(0.7347, 0.2653), (0, 1), (0.0001, -0.077)], (0.32168, 0.33767))
SGAMUT3_CINE, D65 = rgb_a_xyz([(0.766, 0.275), (0.225, 0.8), (0.089, -0.087)], (0.3127, 0.329))
BRADFORD = np.array([[0.8951, 0.2664, -0.1614], [-0.7502, 1.7135, 0.0367], [0.0389, -0.0685, 1.0296]])
ADAPTACION = np.linalg.inv(BRADFORD) @ np.diag((BRADFORD @ D65) / (BRADFORD @ D60)) @ BRADFORD
ACES_A_SONY = (np.linalg.inv(SGAMUT3_CINE) @ ADAPTACION @ AP0).astype(np.float32)


def slog3(x):
    """Curva S-Log3 publicada por Sony. Entrada: reflectancia lineal. Salida: 0-1."""
    alto = (420 + np.log10((np.maximum(x, 0.01125) + 0.01) / 0.19) * 261.5) / 1023
    bajo = (x * (171.2102946929 - 95) / 0.01125 + 95) / 1023
    return np.where(x >= 0.01125, alto, bajo)


def descargar(numero, carpeta):
    ruta = os.path.join(carpeta, f"{numero}.exr")
    subprocess.run(["curl", "-sf", "--retry", "3", "-o", ruta, MASTER % numero], check=True)
    return ruta


def leer(ruta):
    """Lee un EXR y lo reduce en lineal, que es donde promediar luz es correcto."""
    canales = OpenEXR.File(ruta).channels()
    a = canales["RGB"].pixels if "RGB" in canales else np.stack([canales[c].pixels for c in "RGB"], -1)
    a = np.nan_to_num(a.astype(np.float32))
    a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
    capas = [Image.fromarray(a[..., i]).resize((ANCHO, ALTO), Image.BILINEAR) for i in range(3)]
    return np.stack([np.asarray(c) for c in capas], -1)


def plano_log(primero, cuantos, salida):
    ffmpeg = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb48le", "-s", f"{ANCHO}x{ALTO}",
         "-r", str(FPS), "-i", "-", "-sws_dither", "ed", "-vf", "scale=out_color_matrix=bt709:out_range=tv",
         *REC709, *H264, "-crf", "17", salida],
        stdin=subprocess.PIPE,
    )
    numeros = [primero + i * PASO for i in range(cuantos)]
    with tempfile.TemporaryDirectory() as carpeta, ThreadPoolExecutor(3) as hilos:
        # De cuatro en cuatro, para no llenar el disco de originales.
        for i in range(0, cuantos, 4):
            for ruta in hilos.map(lambda n: descargar(n, carpeta), numeros[i:i + 4]):
                codigo = np.clip(slog3(leer(ruta) @ ACES_A_SONY.T), 0, 1)
                os.unlink(ruta)
                ffmpeg.stdin.write((codigo * 65535).astype(np.uint16).tobytes())
    ffmpeg.stdin.close()
    if ffmpeg.wait():
        raise RuntimeError(f"ffmpeg no ha podido codificar {salida}")


def plano_pelicula(primero, cuantos, sdr, salida):
    segundo = (primero + DESFASE_SDR + 0.25) / FPS_SDR
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-ss", f"{segundo:.5f}", "-i", sdr, "-frames:v", str(cuantos),
         "-vf", f"select=not(mod(n\\,{PASO})),setpts=N/{FPS}/TB,scale={ANCHO}:{ALTO}", "-r", str(FPS),
         *REC709, *H264, "-crf", "25", salida],
        check=True,
    )


def main(sdr, destino, solo=None, cuantos=FOTOGRAMAS):
    for nombre, primero in PLANOS.items():
        if solo in (None, nombre):
            plano_log(primero, int(cuantos), f"{destino}/{nombre}.mp4")
            plano_pelicula(primero, int(cuantos), sdr, f"{destino}/{nombre}-pelicula.mp4")


if __name__ == "__main__":
    main(*sys.argv[1:])
