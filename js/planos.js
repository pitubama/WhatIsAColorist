// Planos disponibles y ajustes de cada paso, en valores de señal S-Log3.
import { NEUTRO } from './motor.js';

export const PLANOS = {
  soldador: {
    nombre: 'Soldador',
    equilibrio: { exposicion: 0.15, contraste: 1.27, pivote: 0.36, saturacion: 1.1, balance: [0.006, 0, -0.006] },
    zonas: { ventana: [0.425, 0.52, 0.27, 0.41], fueraExp: -1.3, fueraSat: 0.78, dentroExp: 0.2, verdeSat: 0.6, verdeExp: -0.3 },
    ambiente: { ambExp: -0.5, ambCon: 1.12, ambSat: 1.06, ambSombras: [-0.024, -0.006, 0.022], ambLuces: [0.024, 0.01, -0.03] },
  },
  chispas: { nombre: 'Chispas' },
  retrato: { nombre: 'Retrato' },
  obra: { nombre: 'Obra' },
};

// Encadena los pasos: cada uno se añade antes de la salida a pantalla.
export function ajustes(plano, { conversion = 0, equilibrio = 0, zonas = 0, ambiente = 0 }) {
  const p = PLANOS[plano];
  return {
    ...NEUTRO,
    ...p.zonas,
    ...p.ambiente,
    ...(equilibrio ? p.equilibrio : { pivote: p.equilibrio?.pivote ?? NEUTRO.pivote }),
    conversion, zonas, ambiente,
  };
}
