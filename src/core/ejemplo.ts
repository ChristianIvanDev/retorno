import type { Datos } from './retorno';

/**
 * Una planta ficticia de arneses eléctricos en Ciudad Juárez (aduana 07). Los pedimentos usan la
 * patente de pruebas 9999; las fracciones son ilustrativas.
 */
export function ejemplo(corte = '2026-12-19'): Datos {
  const ped = (anio: number, n: number) => `${String(anio).slice(2)}  07  9999  ${String(5_000_000 + n).padStart(7, '0')}`;
  return {
    corte,
    materiales: [
      { clave: 'CAB-18', descripcion: 'Cable de cobre calibre 18, aislado', fraccion: '8544.49.99', unidad: 'm', tipo: 'insumo' },
      { clave: 'TER-02', descripcion: 'Terminal de latón estañado', fraccion: '8536.90.99', unidad: 'pza', tipo: 'insumo' },
      { clave: 'CON-12', descripcion: 'Conector de 12 vías', fraccion: '8536.69.99', unidad: 'pza', tipo: 'insumo' },
      { clave: 'CON-08', descripcion: 'Conector de 8 vías (modelo descontinuado)', fraccion: '8536.69.99', unidad: 'pza', tipo: 'insumo' },
      { clave: 'CIN-01', descripcion: 'Cinta aislante de PVC', fraccion: '3919.10.99', unidad: 'm', tipo: 'consumible' },
      { clave: 'CAJ-40', descripcion: 'Caja de cartón corrugado', fraccion: '4819.10.01', unidad: 'pza', tipo: 'envase' },
      { clave: 'ETQ-01', descripcion: 'Etiqueta de identificación', fraccion: '4821.10.01', unidad: 'pza', tipo: 'etiqueta' },
    ],
    productos: [
      {
        clave: 'ARN-120',
        descripcion: 'Arnés para tablero, 120 cm',
        fraccion: '8544.30.99',
        unidad: 'pza',
        componentes: [
          { material: 'CAB-18', cantidad: 6, desperdicio: 3 },
          { material: 'TER-02', cantidad: 24, desperdicio: 1 },
          { material: 'CON-12', cantidad: 2, desperdicio: 0 },
          { material: 'CIN-01', cantidad: 1.5, desperdicio: 0 },
          { material: 'ETQ-01', cantidad: 1, desperdicio: 0 },
          { material: 'CAJ-40', cantidad: 0.05, desperdicio: 0 },
        ],
      },
      {
        clave: 'ARN-240',
        descripcion: 'Arnés para cofre, 240 cm',
        fraccion: '8544.30.99',
        unidad: 'pza',
        componentes: [
          { material: 'CAB-18', cantidad: 14, desperdicio: 3 },
          { material: 'TER-02', cantidad: 40, desperdicio: 1 },
          { material: 'CON-12', cantidad: 4, desperdicio: 0 },
          { material: 'CIN-01', cantidad: 3, desperdicio: 0 },
          { material: 'ETQ-01', cantidad: 1, desperdicio: 0 },
          { material: 'CAJ-40', cantidad: 0.1, desperdicio: 0 },
        ],
      },
    ],
    entradas: [
      // Pedimento viejo: le queda saldo del conector descontinuado y se le venció el plazo.
      { pedimento: ped(2025, 1012), clave: 'IN', fecha: '2025-04-08', material: 'CAB-18', cantidad: 60_000, valor: 21_000 },
      { pedimento: ped(2025, 1012), clave: 'IN', fecha: '2025-04-08', material: 'TER-02', cantidad: 300_000, valor: 9_000 },
      { pedimento: ped(2025, 1012), clave: 'IN', fecha: '2025-04-08', material: 'CON-12', cantidad: 20_000, valor: 7_000 },
      { pedimento: ped(2025, 1012), clave: 'IN', fecha: '2025-04-08', material: 'CON-08', cantidad: 4_000, valor: 1_200 },
      { pedimento: ped(2025, 1012), clave: 'IN', fecha: '2025-04-08', material: 'CIN-01', cantidad: 10_000, valor: 700 },
      { pedimento: ped(2025, 1012), clave: 'IN', fecha: '2025-04-08', material: 'CAJ-40', cantidad: 300, valor: 360 },
      { pedimento: ped(2025, 1012), clave: 'IN', fecha: '2025-04-08', material: 'ETQ-01', cantidad: 5_000, valor: 100 },
      { pedimento: ped(2025, 1388), clave: 'IN', fecha: '2025-08-22', material: 'CAB-18', cantidad: 100_000, valor: 36_000 },
      { pedimento: ped(2025, 1388), clave: 'IN', fecha: '2025-08-22', material: 'CIN-01', cantidad: 25_000, valor: 1_750 },
      { pedimento: ped(2025, 1388), clave: 'IN', fecha: '2025-08-22', material: 'CAJ-40', cantidad: 800, valor: 960 },
      { pedimento: ped(2025, 1388), clave: 'IN', fecha: '2025-08-22', material: 'ETQ-01', cantidad: 15_000, valor: 300 },
      { pedimento: ped(2026, 210), clave: 'IN', fecha: '2026-02-10', material: 'TER-02', cantidad: 250_000, valor: 7_750 },
      { pedimento: ped(2026, 210), clave: 'IN', fecha: '2026-02-10', material: 'CON-12', cantidad: 30_000, valor: 10_800 },
      { pedimento: ped(2026, 755), clave: 'V1', fecha: '2026-06-15', material: 'CAB-18', cantidad: 50_000, valor: 18_500 },
      { pedimento: ped(2026, 755), clave: 'V1', fecha: '2026-06-15', material: 'ETQ-01', cantidad: 10_000, valor: 200 },
      { pedimento: ped(2026, 1120), clave: 'IN', fecha: '2026-10-03', material: 'CIN-01', cantidad: 20_000, valor: 1_400 },
      { pedimento: ped(2026, 1120), clave: 'IN', fecha: '2026-10-03', material: 'CAJ-40', cantidad: 600, valor: 720 },
    ],
    salidas: [
      { pedimento: ped(2025, 2101), clave: 'RT', fecha: '2025-06-30', articulo: 'ARN-120', cantidad: 3_000 },
      { pedimento: ped(2025, 2477), clave: 'RT', fecha: '2025-10-31', articulo: 'ARN-240', cantidad: 2_500 },
      { pedimento: ped(2026, 330), clave: 'RT', fecha: '2026-02-27', articulo: 'ARN-120', cantidad: 4_000 },
      { pedimento: 'AV-2026-014', clave: 'DST', fecha: '2026-03-15', articulo: 'CAB-18', cantidad: 1_500 },
      { pedimento: ped(2026, 902), clave: 'RT', fecha: '2026-07-31', articulo: 'ARN-240', cantidad: 3_000 },
      { pedimento: ped(2026, 990), clave: 'H1', fecha: '2026-08-20', articulo: 'CON-08', cantidad: 1_000 },
      { pedimento: ped(2026, 1410), clave: 'RT', fecha: '2026-11-30', articulo: 'ARN-120', cantidad: 3_500 },
    ],
  };
}
