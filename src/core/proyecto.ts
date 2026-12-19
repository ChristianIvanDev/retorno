import { exportar, leerEntradas, leerMateriales, leerProductos, leerSalidas } from './csv';
import { esFecha } from './fechas';
import type { Datos } from './retorno';

/**
 * Archivo de proyecto: las cuatro tablas como CSV dentro de un JSON. Al abrirlo pasan por los mismos
 * lectores que un CSV importado, así que un archivo alterado no puede meter nada que no valide.
 */
export function aProyecto(d: Datos): string {
  return JSON.stringify(
    {
      formato: 'retorno',
      v: 1,
      corte: d.corte,
      materiales: exportar('materiales', d),
      productos: exportar('productos', d),
      entradas: exportar('entradas', d),
      salidas: exportar('salidas', d),
    },
    null,
    1,
  );
}

export const LIMITE_PROYECTO = 8 * 1024 * 1024;

export function deProyecto(texto: string): { datos: Datos; errores: string[] } | null {
  if (texto.length > LIMITE_PROYECTO) return null;
  try {
    const o = JSON.parse(texto);
    if (!o || o.formato !== 'retorno' || o.v !== 1) return null;
    const s = (x: unknown) => (typeof x === 'string' ? x : '');
    const m = leerMateriales(s(o.materiales));
    const p = leerProductos(s(o.productos));
    const e = leerEntradas(s(o.entradas));
    const sa = leerSalidas(s(o.salidas));
    return {
      datos: { corte: esFecha(o.corte) ? o.corte : new Date().toLocaleDateString('sv'), materiales: m.filas, productos: p.filas, entradas: e.filas, salidas: sa.filas },
      errores: [...m.errores, ...p.errores, ...e.errores, ...sa.errores].filter((x) => x !== 'El archivo está vacío.'),
    };
  } catch {
    return null;
  }
}
