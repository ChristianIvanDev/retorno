import { useRef, useState } from 'react';
import { AYUDA, COLUMNAS, exportar, leerEntradas, leerMateriales, leerProductos, leerSalidas, type Tabla } from '../core/csv';
import type { Datos } from '../core/retorno';
import { descargar, entero } from '../formato';

const TABLAS: { id: Tabla; nombre: string; que: string }[] = [
  { id: 'materiales', nombre: 'Materiales', que: 'Catálogo de lo que importas: clave, descripción, fracción, unidad y tipo.' },
  { id: 'productos', nombre: 'Productos y lista de materiales', que: 'Lo que exportas y cuánto lleva de cada material por pieza.' },
  { id: 'entradas', nombre: 'Importaciones temporales', que: 'Un renglón por material de cada pedimento IN o V1.' },
  { id: 'salidas', nombre: 'Salidas', que: 'Retornos, transferencias, cambios de régimen y destrucciones.' },
];

const LIMITE = 8 * 1024 * 1024;

export function Tablas({ datos, cambiar }: { datos: Datos; cambiar: (d: Partial<Datos>) => void }) {
  const [mensajes, setMensajes] = useState<Partial<Record<Tabla, { ok: string; errores: string[] }>>>({});
  const entrada = useRef<HTMLInputElement>(null);
  const [destino, setDestino] = useState<Tabla>('materiales');

  const cuantos = (t: Tabla) =>
    t === 'productos' ? `${entero(datos.productos.length)} productos, ${entero(datos.productos.reduce((a, p) => a + p.componentes.length, 0))} componentes` : `${entero(datos[t].length)} renglones`;

  const cargar = async (t: Tabla, f: File) => {
    if (f.size > LIMITE) return setMensajes((m) => ({ ...m, [t]: { ok: '', errores: ['El archivo pasa de 8 MB.'] } }));
    const texto = await f.text();
    const r = t === 'materiales' ? leerMateriales(texto) : t === 'productos' ? leerProductos(texto) : t === 'entradas' ? leerEntradas(texto) : leerSalidas(texto);
    if (r.filas.length) cambiar({ [t]: r.filas } as Partial<Datos>);
    setMensajes((m) => ({ ...m, [t]: { ok: r.filas.length ? `Se cargaron ${entero(r.filas.length)} ${t === 'productos' ? 'productos' : 'renglones'} de ${f.name}.` : '', errores: r.errores } }));
  };

  return (
    <section className="bloque" aria-labelledby="tablas-titulo">
      <h2 id="tablas-titulo">Tus datos</h2>
      <p className="bloque__nota">
        Carga cada tabla como CSV, como lo exporta tu sistema o Excel (con coma o punto y coma). Descarga la tabla actual para ver el formato: la primera línea son los nombres
        de las columnas. Los archivos se leen en tu navegador y no se suben a ningún lado.
      </p>
      <input
        ref={entrada}
        type="file"
        accept=".csv,text/csv"
        className="oculto"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) cargar(destino, f);
          e.target.value = '';
        }}
      />
      <div className="tablas">
        {TABLAS.map((t) => {
          const m = mensajes[t.id];
          return (
            <div key={t.id} className="tabla-carga">
              <div className="tabla-carga__texto">
                <h3>{t.nombre}</h3>
                <p>{t.que}</p>
                <p className="tabla-carga__cuantos">{cuantos(t.id)}</p>
                <p className="mono tabla-carga__columnas">{COLUMNAS[t.id].join(',')}</p>
                <p className="tenue tabla-carga__ayuda">{AYUDA[t.id]}</p>
              </div>
              <div className="tabla-carga__acciones">
                <button type="button" className="boton" onClick={() => { setDestino(t.id); entrada.current?.click(); }}>
                  Cargar CSV
                </button>
                <button type="button" className="boton boton--quieto" onClick={() => descargar(`retorno-${t.id}.csv`, exportar(t.id, datos), 'text/csv')}>
                  Descargar
                </button>
              </div>
              {m && (m.ok || m.errores.length > 0) && (
                <div className="tabla-carga__mensaje" role="status">
                  {m.ok && <p className="texto-bien">{m.ok}</p>}
                  {m.errores.length > 0 && (
                    <ul className="errores">
                      {m.errores.map((e, i) => (
                        <li key={i}>{e}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
