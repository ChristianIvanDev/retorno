import { diasEntre, sumarMeses } from './fechas';

/**
 * Control de inventarios de importaciones temporales IMMEX, con los descargos que pide el Anexo 24
 * de las RGCE para 2026 (apartado A, fracción II, inciso c): cada mercancía que sale se descarga por
 * PEPS del pedimento de importación temporal más antiguo que la contenga; si su saldo no alcanza,
 * la diferencia sale del siguiente en orden cronológico.
 *
 * Los plazos de permanencia son los del artículo 108 de la Ley Aduanera: 18 meses para insumos,
 * envases, etiquetas y lo que se consume en el proceso (fr. I) y dos años para contenedores y cajas
 * de tráiler (fr. II).
 */

export type TipoMaterial = 'insumo' | 'envase' | 'etiqueta' | 'consumible' | 'contenedor';

export const TIPOS: Record<TipoMaterial, { nombre: string; meses: number; fundamento: string }> = {
  insumo: { nombre: 'Materia prima, parte o componente', meses: 18, fundamento: 'art. 108, fr. I, inciso b' },
  envase: { nombre: 'Envase o empaque', meses: 18, fundamento: 'art. 108, fr. I, inciso c' },
  etiqueta: { nombre: 'Etiqueta o folleto', meses: 18, fundamento: 'art. 108, fr. I, inciso d' },
  consumible: { nombre: 'Lubricante o material que se consume en el proceso', meses: 18, fundamento: 'art. 108, fr. I, inciso a' },
  contenedor: { nombre: 'Contenedor o caja de tráiler', meses: 24, fundamento: 'art. 108, fr. II' },
};

export interface Material {
  clave: string;
  descripcion: string;
  fraccion: string;
  unidad: string;
  tipo: TipoMaterial;
}

export interface Componente {
  material: string;
  /** Cantidad del material por cada unidad de producto. */
  cantidad: number;
  /** Desperdicio del proceso, en porcentaje de lo que se incorpora. */
  desperdicio: number;
}

export interface Producto {
  clave: string;
  descripcion: string;
  fraccion: string;
  unidad: string;
  componentes: Componente[];
}

/** Un renglón de un pedimento de importación temporal. */
export interface Entrada {
  pedimento: string;
  clave: 'IN' | 'V1';
  fecha: string;
  material: string;
  cantidad: number;
  /** Valor en dólares del renglón. */
  valor: number;
}

export type ClaveSalida = 'RT' | 'V1' | 'F4' | 'H1' | 'DST';

export const SALIDAS: Record<ClaveSalida, { nombre: string; de: 'producto' | 'material' | 'ambos' }> = {
  RT: { nombre: 'Retorno de producto elaborado', de: 'producto' },
  V1: { nombre: 'Transferencia (retorno virtual)', de: 'ambos' },
  F4: { nombre: 'Cambio de régimen a importación definitiva', de: 'ambos' },
  H1: { nombre: 'Retorno en el mismo estado', de: 'material' },
  DST: { nombre: 'Destrucción de desperdicio (con aviso, sin pedimento)', de: 'material' },
};

export interface Salida {
  /** Número de pedimento, o folio del aviso en una destrucción. */
  pedimento: string;
  clave: ClaveSalida;
  fecha: string;
  /** Clave de un producto o de un material. */
  articulo: string;
  cantidad: number;
}

export interface Datos {
  materiales: Material[];
  productos: Producto[];
  entradas: Entrada[];
  salidas: Salida[];
  /** Fecha a la que se calculan saldos y vencimientos. */
  corte: string;
}

export interface Descargo {
  salida: number;
  entrada: number;
  material: string;
  cantidad: number;
  /** El descargo cayó en un pedimento ya vencido a la fecha de la salida. */
  fueraDePlazo: boolean;
  desperdicio: boolean;
}

export interface Faltante {
  salida: number;
  material: string;
  cantidad: number;
}

export type Estado = 'vencido' | 'proximo' | 'vigente' | 'agotado';

export interface Lote {
  entrada: Entrada;
  indice: number;
  vence: string;
  saldo: number;
  /** Valor en dólares de lo que queda, proporcional a la cantidad. */
  valorSaldo: number;
  dias: number;
  estado: Estado;
}

export interface SaldoFraccion {
  fraccion: string;
  materiales: string[];
  unidad: string;
  saldo: number;
  valor: number;
}

export interface Aviso {
  tipo: 'error' | 'alerta';
  texto: string;
}

export interface Resultado {
  lotes: Lote[];
  descargos: Descargo[];
  faltantes: Faltante[];
  porFraccion: SaldoFraccion[];
  /** Desperdicio que generó la producción y todavía no se destruye ni retorna. */
  desperdicioPendiente: Record<string, number>;
  avisos: Aviso[];
  totales: { valorSaldo: number; valorVencido: number; valorProximo: number; lotesVencidos: number; lotesProximos: number };
}

/** Días antes del vencimiento en que un pedimento se marca como próximo a vencer. */
export const AVISO_DIAS = 90;

const redondear = (x: number) => Math.round(x * 1e6) / 1e6;

export function venceEl(e: Entrada, materiales: Map<string, Material>): string {
  const t = materiales.get(e.material)?.tipo ?? 'insumo';
  return sumarMeses(e.fecha, TIPOS[t].meses);
}

/** Lo que una salida descarga, material por material: lo incorporado y, aparte, el desperdicio. */
export function consumoDe(s: Salida, productos: Map<string, Producto>): { material: string; incorporado: number; desperdicio: number }[] {
  const p = productos.get(s.articulo);
  if (p) {
    return p.componentes.map((c) => {
      const incorporado = redondear(s.cantidad * c.cantidad);
      return { material: c.material, incorporado, desperdicio: redondear((incorporado * c.desperdicio) / 100) };
    });
  }
  return [{ material: s.articulo, incorporado: s.cantidad, desperdicio: 0 }];
}

export function calcular(d: Datos): Resultado {
  const materiales = new Map(d.materiales.map((m) => [m.clave, m]));
  const productos = new Map(d.productos.map((p) => [p.clave, p]));
  const avisos: Aviso[] = [];

  // Las entradas en orden cronológico; a misma fecha, por número de pedimento y renglón.
  const orden = d.entradas.map((e, i) => ({ e, i })).sort((a, b) => a.e.fecha.localeCompare(b.e.fecha) || a.e.pedimento.localeCompare(b.e.pedimento) || a.i - b.i);
  const saldo = new Map<number, number>(d.entradas.map((e, i) => [i, e.cantidad]));
  const vence = new Map<number, string>(d.entradas.map((e, i) => [i, venceEl(e, materiales)]));

  const descargos: Descargo[] = [];
  const faltantes: Faltante[] = [];
  const desperdicioPendiente: Record<string, number> = {};

  const descargar = (salida: number, fecha: string, material: string, cantidad: number, desperdicio: boolean) => {
    let falta = cantidad;
    for (const { e, i } of orden) {
      if (falta <= 1e-9) break;
      if (e.material !== material || e.fecha > fecha) continue;
      const disponible = saldo.get(i)!;
      if (disponible <= 1e-9) continue;
      const toma = Math.min(disponible, falta);
      saldo.set(i, redondear(disponible - toma));
      falta = redondear(falta - toma);
      descargos.push({ salida, entrada: i, material, cantidad: redondear(toma), fueraDePlazo: fecha > vence.get(i)!, desperdicio });
    }
    if (falta > 1e-9) faltantes.push({ salida, material, cantidad: falta });
  };

  const salidas = d.salidas.map((s, i) => ({ s, i })).sort((a, b) => a.s.fecha.localeCompare(b.s.fecha) || a.i - b.i);
  for (const { s, i } of salidas) {
    const esProducto = productos.has(s.articulo);
    if (!esProducto && !materiales.has(s.articulo)) {
      avisos.push({ tipo: 'error', texto: `La salida ${s.pedimento} lleva «${s.articulo}», que no está en materiales ni en productos.` });
      continue;
    }
    if (SALIDAS[s.clave].de === 'producto' && !esProducto) avisos.push({ tipo: 'alerta', texto: `La salida ${s.pedimento} es ${s.clave} pero «${s.articulo}» es un material, no un producto elaborado.` });
    if (SALIDAS[s.clave].de === 'material' && esProducto) avisos.push({ tipo: 'alerta', texto: `La salida ${s.pedimento} es ${s.clave} pero «${s.articulo}» es un producto elaborado.` });

    if (s.clave === 'DST') {
      // La destrucción descarga desperdicio que ya generó la producción.
      const pendiente = desperdicioPendiente[s.articulo] ?? 0;
      if (s.cantidad > pendiente + 1e-9)
        avisos.push({ tipo: 'alerta', texto: `La destrucción ${s.pedimento} declara ${s.cantidad} de ${s.articulo}, pero la producción solo había generado ${redondear(pendiente)} de desperdicio a esa fecha.` });
      desperdicioPendiente[s.articulo] = Math.max(0, redondear(pendiente - s.cantidad));
      descargar(i, s.fecha, s.articulo, s.cantidad, true);
      continue;
    }
    for (const c of consumoDe(s, productos)) {
      if (!materiales.has(c.material)) {
        avisos.push({ tipo: 'error', texto: `La lista de materiales de «${s.articulo}» usa «${c.material}», que no está en el catálogo de materiales.` });
        continue;
      }
      descargar(i, s.fecha, c.material, c.incorporado, false);
      if (c.desperdicio > 0) desperdicioPendiente[c.material] = redondear((desperdicioPendiente[c.material] ?? 0) + c.desperdicio);
    }
  }

  const lotes: Lote[] = orden.map(({ e, i }) => {
    const s = saldo.get(i)!;
    const v = vence.get(i)!;
    const dias = diasEntre(d.corte, v);
    const estado: Estado = s <= 1e-9 ? 'agotado' : dias < 0 ? 'vencido' : dias <= AVISO_DIAS ? 'proximo' : 'vigente';
    return { entrada: e, indice: i, vence: v, saldo: s, valorSaldo: e.cantidad > 0 ? (e.valor * s) / e.cantidad : 0, dias, estado };
  });

  const fracciones = new Map<string, SaldoFraccion>();
  for (const l of lotes) {
    if (l.saldo <= 1e-9) continue;
    const m = materiales.get(l.entrada.material);
    const f = m?.fraccion || 'Sin fracción';
    const x = fracciones.get(f) ?? { fraccion: f, materiales: [], unidad: m?.unidad ?? '', saldo: 0, valor: 0 };
    if (!x.materiales.includes(l.entrada.material)) x.materiales.push(l.entrada.material);
    x.saldo = redondear(x.saldo + l.saldo);
    x.valor += l.valorSaldo;
    fracciones.set(f, x);
  }

  const vencidos = lotes.filter((l) => l.estado === 'vencido');
  const proximos = lotes.filter((l) => l.estado === 'proximo');
  const pedVencidos = new Set(vencidos.map((l) => l.entrada.pedimento)).size;
  if (vencidos.length)
    avisos.unshift({ tipo: 'error', texto: `${pedVencidos} ${pedVencidos === 1 ? 'pedimento tiene' : 'pedimentos tienen'} saldo con el plazo vencido: esa mercancía se considera ilegalmente en el país (art. 108 de la Ley Aduanera) hasta que se retorne o cambie de régimen.` });
  if (faltantes.length) avisos.unshift({ tipo: 'error', texto: `${faltantes.length} ${faltantes.length === 1 ? 'descargo no encontró' : 'descargos no encontraron'} saldo suficiente: salió más de lo que se importó temporalmente. Revisa la lista de materiales o los pedimentos.` });
  const tarde = descargos.filter((x) => x.fueraDePlazo).length;
  if (tarde) avisos.push({ tipo: 'alerta', texto: `${tarde} ${tarde === 1 ? 'descargo cayó' : 'descargos cayeron'} en pedimentos que ya habían vencido a la fecha de la salida.` });

  const suma = (xs: Lote[]) => xs.reduce((a, l) => a + l.valorSaldo, 0);
  return {
    lotes,
    descargos,
    faltantes,
    porFraccion: [...fracciones.values()].sort((a, b) => b.valor - a.valor),
    desperdicioPendiente,
    avisos,
    totales: { valorSaldo: suma(lotes), valorVencido: suma(vencidos), valorProximo: suma(proximos), lotesVencidos: vencidos.length, lotesProximos: proximos.length },
  };
}
