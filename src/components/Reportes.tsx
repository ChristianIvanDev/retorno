import { useState } from 'react';
import { SALIDAS, TIPOS, type Datos, type Resultado } from '../core/retorno';
import { aCsv } from '../core/csv';
import { fechaLarga } from '../core/fechas';
import { cantidad, descargar, dolares } from '../formato';
import { Deslizable } from './Deslizable';

type Vista = 'saldos' | 'fracciones' | 'descargos' | 'desperdicio';

const VISTAS: { id: Vista; nombre: string }[] = [
  { id: 'saldos', nombre: 'Saldos por pedimento' },
  { id: 'fracciones', nombre: 'Saldos por fracción' },
  { id: 'descargos', nombre: 'Descargos' },
  { id: 'desperdicio', nombre: 'Desperdicio pendiente' },
];

const ESTADO = { vencido: 'Vencido', proximo: 'Por vencer', vigente: 'Vigente', agotado: 'Sin saldo' };

export function Reportes({ datos, r }: { datos: Datos; r: Resultado }) {
  const [vista, setVista] = useState<Vista>('saldos');
  const [todos, setTodos] = useState(false);
  const mats = new Map(datos.materiales.map((m) => [m.clave, m]));

  const lotes = todos ? r.lotes : r.lotes.filter((l) => l.saldo > 0);
  const desperdicio = Object.entries(r.desperdicioPendiente).filter(([, v]) => v > 0);

  const bajar = () => {
    const f = `retorno-${vista}-${datos.corte}.csv`;
    if (vista === 'saldos')
      descargar(f, aCsv([['pedimento', 'clave', 'fecha', 'material', 'fraccion', 'importado', 'saldo', 'unidad', 'valor_saldo_usd', 'vence', 'dias', 'estado'], ...lotes.map((l) => [l.entrada.pedimento, l.entrada.clave, l.entrada.fecha, l.entrada.material, mats.get(l.entrada.material)?.fraccion ?? '', l.entrada.cantidad, l.saldo, mats.get(l.entrada.material)?.unidad ?? '', l.valorSaldo.toFixed(2), l.vence, l.dias, l.estado])]), 'text/csv');
    if (vista === 'fracciones') descargar(f, aCsv([['fraccion', 'materiales', 'saldo', 'unidad', 'valor_usd'], ...r.porFraccion.map((x) => [x.fraccion, x.materiales.join(' '), x.saldo, x.unidad, x.valor.toFixed(2)])]), 'text/csv');
    if (vista === 'descargos')
      descargar(f, aCsv([['salida', 'clave_salida', 'fecha_salida', 'material', 'cantidad', 'pedimento_entrada', 'fecha_entrada', 'desperdicio', 'fuera_de_plazo'], ...r.descargos.map((x) => { const s = datos.salidas[x.salida]; const e = datos.entradas[x.entrada]; return [s.pedimento, s.clave, s.fecha, x.material, x.cantidad, e.pedimento, e.fecha, x.desperdicio ? 'si' : 'no', x.fueraDePlazo ? 'si' : 'no']; }), ...r.faltantes.map((x) => { const s = datos.salidas[x.salida]; return [s.pedimento, s.clave, s.fecha, x.material, x.cantidad, 'SIN SALDO', '', 'no', 'no']; })]), 'text/csv');
    if (vista === 'desperdicio') descargar(f, aCsv([['material', 'desperdicio_pendiente', 'unidad'], ...desperdicio.map(([m, v]) => [m, v, mats.get(m)?.unidad ?? ''])]), 'text/csv');
  };

  return (
    <section className="bloque" aria-labelledby="reportes-titulo">
      <div className="bloque__cabeza">
        <h2 id="reportes-titulo">Reportes</h2>
        <button type="button" className="boton" onClick={bajar}>
          Descargar CSV
        </button>
      </div>
      <div className="segmentos pestanas" role="group" aria-label="Reporte">
        {VISTAS.map((v) => (
          <button key={v.id} type="button" className="segmento" aria-pressed={vista === v.id} onClick={() => setVista(v.id)}>
            {v.nombre}
          </button>
        ))}
      </div>

      {vista === 'saldos' && (
        <>
          <label className="casilla casilla--chica">
            <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} />
            <span>Mostrar también los renglones sin saldo</span>
          </label>
          <Deslizable nombre="Saldo de cada renglón">
            <table className="tabla tabla--datos">
              <caption className="oculto">Saldo de cada renglón de importación temporal</caption>
              <thead>
                <tr>
                  <th scope="col">Pedimento</th>
                  <th scope="col">Entró</th>
                  <th scope="col">Material</th>
                  <th scope="col" className="num">Importado</th>
                  <th scope="col" className="num">Saldo</th>
                  <th scope="col" className="num">Valor</th>
                  <th scope="col">Vence</th>
                  <th scope="col">Estado</th>
                </tr>
              </thead>
              <tbody>
                {lotes.map((l) => {
                  const m = mats.get(l.entrada.material);
                  return (
                    <tr key={l.indice}>
                      <td className="mono">
                        {l.entrada.pedimento} <span className="tenue">{l.entrada.clave}</span>
                      </td>
                      <td className="fecha">{fechaLarga(l.entrada.fecha)}</td>
                      <td>
                        {l.entrada.material}
                        <span className="sub">{m?.descripcion}{m ? ` · ${TIPOS[m.tipo].fundamento}` : ''}</span>
                      </td>
                      <td className="num">{cantidad(l.entrada.cantidad)}</td>
                      <td className="num"><strong>{cantidad(l.saldo)}</strong> <span className="tenue">{m?.unidad}</span></td>
                      <td className="num">{dolares(l.valorSaldo)}</td>
                      <td className="fecha">{fechaLarga(l.vence)}{l.saldo > 0 && <span className="sub">{l.dias < 0 ? `hace ${-l.dias} días` : `en ${l.dias} días`}</span>}</td>
                      <td><span className={`estado estado--${l.estado}`}>{ESTADO[l.estado]}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Deslizable>
        </>
      )}

      {vista === 'fracciones' && (
        <Deslizable nombre="Saldos por fracción">
          <table className="tabla tabla--datos">
            <caption className="oculto">Saldos por fracción arancelaria (Anexo 24, apartado A, fracción III, inciso c)</caption>
            <thead>
              <tr>
                <th scope="col">Fracción</th>
                <th scope="col">Materiales</th>
                <th scope="col" className="num">Saldo</th>
                <th scope="col" className="num">Valor</th>
              </tr>
            </thead>
            <tbody>
              {r.porFraccion.map((f) => (
                <tr key={f.fraccion}>
                  <td className="mono">{f.fraccion}</td>
                  <td>{f.materiales.join(', ')}</td>
                  <td className="num">{cantidad(f.saldo)} <span className="tenue">{f.unidad}</span></td>
                  <td className="num">{dolares(f.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Deslizable>
      )}

      {vista === 'descargos' && (
        <Deslizable nombre="Descargos">
          <table className="tabla tabla--datos">
            <caption className="oculto">Cada descargo con la salida y el pedimento de entrada del que salió</caption>
            <thead>
              <tr>
                <th scope="col">Salida</th>
                <th scope="col">Material</th>
                <th scope="col" className="num">Cantidad</th>
                <th scope="col">Descargado de</th>
              </tr>
            </thead>
            <tbody>
              {[...r.descargos.map((x, i) => ({ ...x, i, falta: false })), ...r.faltantes.map((x, i) => ({ ...x, i: 10_000 + i, entrada: -1, falta: true, desperdicio: false, fueraDePlazo: false }))]
                .sort((a, b) => a.salida - b.salida || a.i - b.i)
                .map((x) => {
                  const s = datos.salidas[x.salida];
                  const e = x.entrada >= 0 ? datos.entradas[x.entrada] : null;
                  return (
                    <tr key={x.i} className={x.falta ? 'fila-mal' : undefined}>
                      <td className="mono">
                        {s.pedimento} <span className="tenue">{s.clave}</span>
                        <span className="sub">{fechaLarga(s.fecha)} · {SALIDAS[s.clave].nombre}</span>
                      </td>
                      <td>{x.material}{x.desperdicio && <span className="sub">Desperdicio</span>}</td>
                      <td className="num">{cantidad(x.cantidad)}</td>
                      <td className="mono">
                        {e ? <>{e.pedimento} <span className="sub">entró el {fechaLarga(e.fecha)}{x.fueraDePlazo ? ' · ya estaba vencido' : ''}</span></> : <strong className="texto-mal">Sin saldo</strong>}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </Deslizable>
      )}

      {vista === 'desperdicio' && (
        desperdicio.length ? (
          <Deslizable nombre="Desperdicio pendiente">
            <table className="tabla tabla--datos">
              <caption className="oculto">Desperdicio que dejó la producción y falta destruir, donar o retornar</caption>
              <thead>
                <tr>
                  <th scope="col">Material</th>
                  <th scope="col" className="num">Pendiente</th>
                </tr>
              </thead>
              <tbody>
                {desperdicio.map(([m, v]) => (
                  <tr key={m}>
                    <td>{m}<span className="sub">{mats.get(m)?.descripcion}</span></td>
                    <td className="num">{cantidad(v)} <span className="tenue">{mats.get(m)?.unidad}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="bloque__nota">Sigue en los saldos de sus pedimentos hasta que se destruya, done o retorne; entonces se descarga por PEPS con la clave DST, H1 o V1.</p>
          </Deslizable>
        ) : (
          <p className="bloque__nota">No hay desperdicio pendiente.</p>
        )
      )}
    </section>
  );
}
