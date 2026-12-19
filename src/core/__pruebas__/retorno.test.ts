import { describe, expect, test } from 'vitest';
import { calcular, type Datos } from '../retorno';
import { ejemplo } from '../ejemplo';
import { diasEntre, esFecha, sumarMeses } from '../fechas';
import { aCsv, exportar, leerCsv, leerEntradas, leerMateriales, leerProductos, leerSalidas } from '../csv';

const base = (): Datos => ({
  corte: '2026-12-01',
  materiales: [
    { clave: 'A', descripcion: 'Tornillo', fraccion: '7318.15.99', unidad: 'pza', tipo: 'insumo' },
    { clave: 'K', descripcion: 'Contenedor', fraccion: '8609.00.01', unidad: 'pza', tipo: 'contenedor' },
  ],
  productos: [{ clave: 'P', descripcion: 'Ensamble', fraccion: '8479.89.99', unidad: 'pza', componentes: [{ material: 'A', cantidad: 4, desperdicio: 10 }] }],
  entradas: [
    { pedimento: '2', clave: 'IN', fecha: '2026-03-01', material: 'A', cantidad: 100, valor: 200 },
    { pedimento: '1', clave: 'IN', fecha: '2026-01-15', material: 'A', cantidad: 50, valor: 50 },
  ],
  salidas: [],
});

describe('fechas', () => {
  test('18 meses de calendario, con fin de mes', () => {
    expect(sumarMeses('2025-04-08', 18)).toBe('2026-10-08');
    expect(sumarMeses('2026-08-31', 18)).toBe('2028-02-29');
    expect(sumarMeses('2025-08-31', 18)).toBe('2027-02-28');
  });
  test('días entre fechas y fechas inválidas', () => {
    expect(diasEntre('2026-12-19', '2027-02-22')).toBe(65);
    expect(esFecha('2026-02-30')).toBe(false);
    expect(esFecha('2026-2-3')).toBe(false);
  });
});

describe('descargos por PEPS (Anexo 24, apartado A, fr. II, inciso c)', () => {
  test('descarga primero del pedimento más antiguo aunque se haya capturado después', () => {
    const d = base();
    d.salidas = [{ pedimento: 'S1', clave: 'RT', fecha: '2026-04-01', articulo: 'P', cantidad: 20 }];
    const r = calcular(d);
    // 20 × 4 = 80: 50 del pedimento 1 (enero) y 30 del 2 (marzo)
    expect(r.descargos.map((x) => [d.entradas[x.entrada].pedimento, x.cantidad])).toEqual([['1', 50], ['2', 30]]);
    expect(r.lotes.map((l) => [l.entrada.pedimento, l.saldo])).toEqual([['1', 0], ['2', 70]]);
  });
  test('no descarga de un pedimento posterior a la salida', () => {
    const d = base();
    d.salidas = [{ pedimento: 'S1', clave: 'RT', fecha: '2026-02-01', articulo: 'P', cantidad: 20 }];
    const r = calcular(d);
    expect(r.descargos).toHaveLength(1);
    expect(r.faltantes).toEqual([{ salida: 0, material: 'A', cantidad: 30 }]);
    expect(r.avisos[0].texto).toMatch(/no encontró saldo/);
  });
  test('el desperdicio se acumula y se descarga al destruirse', () => {
    const d = base();
    d.salidas = [
      { pedimento: 'S1', clave: 'RT', fecha: '2026-04-01', articulo: 'P', cantidad: 10 },
      { pedimento: 'AV1', clave: 'DST', fecha: '2026-05-01', articulo: 'A', cantidad: 3 },
    ];
    const r = calcular(d);
    // 40 incorporados → 4 de desperdicio; se destruyen 3
    expect(r.desperdicioPendiente.A).toBe(1);
    expect(r.descargos.filter((x) => x.desperdicio).map((x) => x.cantidad)).toEqual([3]);
    expect(r.lotes.find((l) => l.entrada.pedimento === '1')!.saldo).toBe(7);
  });
  test('avisa si se destruye más desperdicio del que generó la producción', () => {
    const d = base();
    d.salidas = [{ pedimento: 'AV1', clave: 'DST', fecha: '2026-05-01', articulo: 'A', cantidad: 3 }];
    expect(calcular(d).avisos.some((a) => /solo había generado 0/.test(a.texto))).toBe(true);
  });
  test('marca descargos de pedimentos que ya habían vencido', () => {
    const d = base();
    d.salidas = [{ pedimento: 'S1', clave: 'H1', fecha: '2027-08-01', articulo: 'A', cantidad: 10 }];
    const r = calcular(d);
    expect(r.descargos[0].fueraDePlazo).toBe(true);
  });
  test('salida con un artículo que no existe', () => {
    const d = base();
    d.salidas = [{ pedimento: 'S1', clave: 'RT', fecha: '2026-04-01', articulo: 'X', cantidad: 1 }];
    expect(calcular(d).avisos[0].tipo).toBe('error');
  });
});

describe('vencimientos (Ley Aduanera, art. 108)', () => {
  test('18 meses para insumos y dos años para contenedores', () => {
    const d = base();
    d.entradas.push({ pedimento: '3', clave: 'IN', fecha: '2026-01-15', material: 'K', cantidad: 1, valor: 3000 });
    const r = calcular(d);
    expect(r.lotes.find((l) => l.entrada.material === 'A' && l.entrada.pedimento === '1')!.vence).toBe('2027-07-15');
    expect(r.lotes.find((l) => l.entrada.material === 'K')!.vence).toBe('2028-01-15');
  });
  test('estados al corte y valor del saldo', () => {
    const d = base();
    d.corte = '2027-06-01';
    const r = calcular(d);
    const [l1, l2] = r.lotes;
    expect(l1.estado).toBe('proximo'); // vence el 15 de julio de 2027
    expect(l2.estado).toBe('vigente');
    d.corte = '2027-08-01';
    expect(calcular(d).lotes[0].estado).toBe('vencido');
    expect(calcular(d).totales.valorVencido).toBe(50);
  });
});

describe('el ejemplo', () => {
  const r = calcular(ejemplo());
  test('cuadra sin faltantes, con un pedimento vencido y cuatro renglones por vencer', () => {
    expect(r.faltantes).toEqual([]);
    expect(r.totales.lotesVencidos).toBe(1);
    expect(r.totales.lotesProximos).toBe(4);
  });
  test('saldos resueltos a mano', () => {
    const s = (ped: string, m: string) => r.lotes.find((l) => l.entrada.pedimento.endsWith(ped) && l.entrada.material === m)!.saldo;
    // Cable: 60,000 + 100,000 importados antes; 140,000 incorporados y 1,500 destruidos
    expect(s('5001388', 'CAB-18')).toBe(18_500);
    expect(s('5000210', 'TER-02')).toBe(78_000);
    expect(s('5001012', 'CON-08')).toBe(3_000);
  });
  test('saldos por fracción', () => {
    const cable = r.porFraccion.find((f) => f.fraccion === '8544.49.99')!;
    expect(cable.saldo).toBe(68_500);
  });
});

describe('CSV', () => {
  test('lee comillas, punto y coma y BOM', () => {
    expect(leerCsv('\uFEFFa;b\r\n"x;1";"di ""hola"""\r\n')).toEqual([['a', 'b'], ['x;1', 'di "hola"']]);
  });
  test('ida y vuelta de las cuatro tablas', () => {
    const d = ejemplo();
    expect(leerMateriales(exportar('materiales', d)).filas).toEqual(d.materiales);
    expect(leerProductos(exportar('productos', d)).filas).toEqual(d.productos);
    expect(leerEntradas(exportar('entradas', d)).filas).toEqual(d.entradas);
    expect(leerSalidas(exportar('salidas', d)).filas).toEqual(d.salidas);
  });
  test('errores con su línea', () => {
    const r = leerEntradas(aCsv([['pedimento', 'clave', 'fecha', 'material', 'cantidad', 'valor_usd'], ['1', 'A1', '2026-01-01', 'A', '1', '1'], ['2', 'IN', '2026-13-01', 'A', '1', '1'], ['3', 'IN', '2026-01-01', 'A', '1,500', '2']]));
    expect(r.errores[0]).toMatch(/Línea 2: la clave/);
    expect(r.errores[1]).toMatch(/Línea 3: fecha/);
    expect(r.filas).toEqual([{ pedimento: '3', clave: 'IN', fecha: '2026-01-01', material: 'A', cantidad: 1500, valor: 2 }]);
  });
  test('encabezado sin una columna', () => {
    expect(leerSalidas('pedimento,clave,fecha\n1,RT,2026-01-01').errores[0]).toMatch(/Faltan columnas: articulo, cantidad/);
  });
});
