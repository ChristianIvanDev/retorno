import { esFecha } from './fechas';
import { SALIDAS, TIPOS, type ClaveSalida, type Entrada, type Material, type Producto, type Salida, type TipoMaterial } from './retorno';

/** Lee CSV con comillas, comas o punto y coma (lo que exporta Excel en español) y saltos CRLF. */
export function leerCsv(texto: string): string[][] {
  const limpio = texto.replace(/^\uFEFF/, '');
  const primera = limpio.split(/\r?\n/, 1)[0] ?? '';
  const sep = (primera.match(/;/g)?.length ?? 0) > (primera.match(/,/g)?.length ?? 0) ? ';' : ',';
  const filas: string[][] = [];
  let fila: string[] = [];
  let campo = '';
  let comillas = false;
  for (let i = 0; i < limpio.length; i++) {
    const c = limpio[i];
    if (comillas) {
      if (c === '"' && limpio[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) {
      fila.push(campo);
      campo = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && limpio[i + 1] === '\n') i++;
      fila.push(campo);
      filas.push(fila);
      fila = [];
      campo = '';
    } else campo += c;
  }
  if (campo !== '' || fila.length) {
    fila.push(campo);
    filas.push(fila);
  }
  return filas.filter((f) => f.some((x) => x.trim() !== ''));
}

export function aCsv(filas: (string | number)[][]): string {
  const esc = (x: string | number) => {
    const s = String(x);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + filas.map((f) => f.map(esc).join(',')).join('\r\n') + '\r\n';
}

export type Tabla = 'materiales' | 'productos' | 'entradas' | 'salidas';

export const COLUMNAS: Record<Tabla, string[]> = {
  materiales: ['clave', 'descripcion', 'fraccion', 'unidad', 'tipo'],
  productos: ['producto', 'descripcion', 'fraccion', 'unidad', 'material', 'cantidad', 'desperdicio'],
  entradas: ['pedimento', 'clave', 'fecha', 'material', 'cantidad', 'valor_usd'],
  salidas: ['pedimento', 'clave', 'fecha', 'articulo', 'cantidad'],
};

export const AYUDA: Record<Tabla, string> = {
  materiales: `tipo: ${Object.keys(TIPOS).join(', ')}`,
  productos: 'Un renglón por componente; cantidad por unidad de producto y desperdicio en %.',
  entradas: 'clave: IN o V1; fecha AAAA-MM-DD; valor en dólares del renglón.',
  salidas: `clave: ${Object.keys(SALIDAS).join(', ')}; artículo es la clave de un producto o de un material.`,
};

export interface Lectura<T> {
  filas: T[];
  errores: string[];
}

const MAX_FILAS = 20_000;
const txt = (s: string | undefined, n = 120) => (s ?? '').trim().slice(0, n);
const num = (s: string | undefined) => {
  const limpio = (s ?? '').trim().replace(/\s/g, '').replace(/,(?=\d{3}(\D|$))/g, '');
  return limpio === '' ? NaN : Number(limpio.replace(',', '.'));
};

/** Encuentra cada columna por su nombre en el encabezado, sin importar el orden ni las mayúsculas. */
function indices(encabezado: string[], tabla: Tabla): { idx: number[]; error?: string } {
  const norm = (s: string) => s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '_');
  const h = encabezado.map(norm);
  const idx = COLUMNAS[tabla].map((c) => h.indexOf(c));
  const faltan = COLUMNAS[tabla].filter((_, i) => idx[i] < 0);
  return faltan.length ? { idx, error: `Faltan columnas: ${faltan.join(', ')}. El encabezado debe ser: ${COLUMNAS[tabla].join(',')}` } : { idx };
}

function leer<T>(texto: string, tabla: Tabla, fila: (v: string[], linea: number, errores: string[]) => T | null): Lectura<T> {
  const filas = leerCsv(texto);
  if (filas.length === 0) return { filas: [], errores: ['El archivo está vacío.'] };
  const { idx, error } = indices(filas[0], tabla);
  if (error) return { filas: [], errores: [error] };
  const errores: string[] = [];
  const res: T[] = [];
  if (filas.length - 1 > MAX_FILAS) errores.push(`Solo se leen los primeros ${MAX_FILAS.toLocaleString('es-MX')} renglones.`);
  for (let n = 1; n < Math.min(filas.length, MAX_FILAS + 1); n++) {
    const v = idx.map((i) => filas[n][i] ?? '');
    const r = fila(v, n + 1, errores);
    if (r) res.push(r);
    if (errores.length > 50) {
      errores.push('Hay más errores; corrige estos primero.');
      break;
    }
  }
  return { filas: res, errores };
}

export function leerMateriales(texto: string): Lectura<Material> {
  return leer(texto, 'materiales', ([clave, descripcion, fraccion, unidad, tipo], l, e) => {
    if (!txt(clave)) return void e.push(`Línea ${l}: falta la clave del material.`), null;
    const t = txt(tipo).toLowerCase() as TipoMaterial;
    if (!(t in TIPOS)) return void e.push(`Línea ${l}: tipo «${txt(tipo)}» no válido (${Object.keys(TIPOS).join(', ')}).`), null;
    return { clave: txt(clave, 40), descripcion: txt(descripcion), fraccion: txt(fraccion, 12), unidad: txt(unidad, 20), tipo: t };
  });
}

export function leerProductos(texto: string): Lectura<Producto> {
  const mapa = new Map<string, Producto>();
  const r = leer(texto, 'productos', ([producto, descripcion, fraccion, unidad, material, cantidad, desperdicio], l, e) => {
    const clave = txt(producto, 40);
    if (!clave || !txt(material)) return void e.push(`Línea ${l}: faltan el producto o el material.`), null;
    const c = num(cantidad);
    const d = txt(desperdicio) === '' ? 0 : num(desperdicio);
    if (!(c > 0)) return void e.push(`Línea ${l}: la cantidad por unidad debe ser mayor que cero.`), null;
    if (!(d >= 0 && d <= 100)) return void e.push(`Línea ${l}: el desperdicio debe estar entre 0 y 100 %.`), null;
    const p = mapa.get(clave) ?? { clave, descripcion: txt(descripcion), fraccion: txt(fraccion, 12), unidad: txt(unidad, 20), componentes: [] };
    p.componentes.push({ material: txt(material, 40), cantidad: c, desperdicio: d });
    mapa.set(clave, p);
    return p;
  });
  return { filas: [...mapa.values()], errores: r.errores };
}

export function leerEntradas(texto: string): Lectura<Entrada> {
  return leer(texto, 'entradas', ([pedimento, clave, fecha, material, cantidad, valor], l, e) => {
    const k = txt(clave).toUpperCase();
    if (!txt(pedimento)) return void e.push(`Línea ${l}: falta el número de pedimento.`), null;
    if (k !== 'IN' && k !== 'V1') return void e.push(`Línea ${l}: la clave de una importación temporal IMMEX es IN o V1, no «${txt(clave)}».`), null;
    if (!esFecha(txt(fecha))) return void e.push(`Línea ${l}: fecha «${txt(fecha)}» no válida (AAAA-MM-DD).`), null;
    const c = num(cantidad);
    const v = txt(valor) === '' ? 0 : num(valor);
    if (!(c > 0)) return void e.push(`Línea ${l}: la cantidad debe ser mayor que cero.`), null;
    if (!(v >= 0)) return void e.push(`Línea ${l}: el valor no es un número.`), null;
    return { pedimento: txt(pedimento, 30), clave: k, fecha: txt(fecha), material: txt(material, 40), cantidad: c, valor: v };
  });
}

export function leerSalidas(texto: string): Lectura<Salida> {
  return leer(texto, 'salidas', ([pedimento, clave, fecha, articulo, cantidad], l, e) => {
    const k = txt(clave).toUpperCase() as ClaveSalida;
    if (!txt(pedimento)) return void e.push(`Línea ${l}: falta el número de pedimento o del aviso.`), null;
    if (!(k in SALIDAS)) return void e.push(`Línea ${l}: clave «${txt(clave)}» no válida (${Object.keys(SALIDAS).join(', ')}).`), null;
    if (!esFecha(txt(fecha))) return void e.push(`Línea ${l}: fecha «${txt(fecha)}» no válida (AAAA-MM-DD).`), null;
    const c = num(cantidad);
    if (!(c > 0)) return void e.push(`Línea ${l}: la cantidad debe ser mayor que cero.`), null;
    return { pedimento: txt(pedimento, 30), clave: k, fecha: txt(fecha), articulo: txt(articulo, 40), cantidad: c };
  });
}

/** Las cuatro tablas de vuelta a CSV, con el mismo formato que se importa. */
export function exportar(tabla: Tabla, d: { materiales: Material[]; productos: Producto[]; entradas: Entrada[]; salidas: Salida[] }): string {
  const enc = COLUMNAS[tabla];
  switch (tabla) {
    case 'materiales':
      return aCsv([enc, ...d.materiales.map((m) => [m.clave, m.descripcion, m.fraccion, m.unidad, m.tipo])]);
    case 'productos':
      return aCsv([enc, ...d.productos.flatMap((p) => p.componentes.map((c) => [p.clave, p.descripcion, p.fraccion, p.unidad, c.material, c.cantidad, c.desperdicio]))]);
    case 'entradas':
      return aCsv([enc, ...d.entradas.map((x) => [x.pedimento, x.clave, x.fecha, x.material, x.cantidad, x.valor])]);
    case 'salidas':
      return aCsv([enc, ...d.salidas.map((x) => [x.pedimento, x.clave, x.fecha, x.articulo, x.cantidad])]);
  }
}
