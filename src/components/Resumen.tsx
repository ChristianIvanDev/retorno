import { useMemo, useState } from 'react';
import { AVISO_DIAS, type Datos, type Lote, type Resultado } from '../core/retorno';
import { diasEntre, fechaLarga, sumarMeses } from '../core/fechas';
import { dolares, entero } from '../formato';

const ESTADO = { vencido: 'Vencido', proximo: `Vence en ${AVISO_DIAS} días o menos`, vigente: 'Vigente', agotado: 'Sin saldo' } as const;

interface Barra {
  pedimento: string;
  fecha: string;
  vence: string;
  estado: Lote['estado'];
  valor: number;
  renglones: number;
}

/** Un renglón por pedimento (y plazo), con lo que le queda. */
function agrupar(lotes: Lote[]): Barra[] {
  const m = new Map<string, Barra>();
  for (const l of lotes) {
    if (l.saldo <= 0) continue;
    const k = `${l.entrada.pedimento}|${l.vence}`;
    const b = m.get(k) ?? { pedimento: l.entrada.pedimento, fecha: l.entrada.fecha, vence: l.vence, estado: l.estado, valor: 0, renglones: 0 };
    b.valor += l.valorSaldo;
    b.renglones++;
    m.set(k, b);
  }
  return [...m.values()].sort((a, b) => a.vence.localeCompare(b.vence));
}

export function Resumen({ datos, r }: { datos: Datos; r: Resultado }) {
  const barras = useMemo(() => agrupar(r.lotes), [r.lotes]);
  const [tip, setTip] = useState<number | null>(null);
  const t = r.totales;
  const errores = r.avisos.filter((a) => a.tipo === 'error').length;

  // Eje de tiempo: de la entrada más vieja con saldo al vencimiento más lejano, con el corte dentro.
  const inicio = barras.reduce((a, b) => (b.fecha < a ? b.fecha : a), datos.corte);
  const fin = barras.reduce((a, b) => (b.vence > a ? b.vence : a), sumarMeses(datos.corte, 3));
  const total = Math.max(1, diasEntre(inicio, fin));
  const x = (f: string) => (diasEntre(inicio, f) / total) * 100;
  const anios: string[] = [];
  for (let a = +inicio.slice(0, 4) + 1; a <= +fin.slice(0, 4); a++) anios.push(`${a}-01-01`);

  return (
    <section className="bloque" aria-labelledby="resumen-titulo">
      <h2 id="resumen-titulo">Al {fechaLarga(datos.corte)}</h2>
      <div className="cifras">
        <div className="cifra">
          <span className="cifra__etiqueta">Valor con saldo pendiente de retorno</span>
          <span className="cifra__valor">{dolares(t.valorSaldo)}</span>
          <span className="cifra__nota">{entero(r.lotes.filter((l) => l.saldo > 0).length)} renglones de pedimento</span>
        </div>
        <div className={`cifra${t.valorProximo > 0 ? ' cifra--aviso' : ''}`}>
          <span className="cifra__etiqueta">Vence en {AVISO_DIAS} días o menos</span>
          <span className="cifra__valor">{dolares(t.valorProximo)}</span>
          <span className="cifra__nota">{t.lotesProximos} {t.lotesProximos === 1 ? 'renglón' : 'renglones'}</span>
        </div>
        <div className={`cifra${t.valorVencido > 0 ? ' cifra--mal' : ''}`}>
          <span className="cifra__etiqueta">Ya vencido</span>
          <span className="cifra__valor">{dolares(t.valorVencido)}</span>
          <span className="cifra__nota">{t.lotesVencidos} {t.lotesVencidos === 1 ? 'renglón' : 'renglones'}</span>
        </div>
        <div className={`cifra${r.faltantes.length > 0 ? ' cifra--mal' : ''}`}>
          <span className="cifra__etiqueta">Descargos sin saldo</span>
          <span className="cifra__valor">{entero(r.faltantes.length)}</span>
          <span className="cifra__nota">{r.faltantes.length ? 'Salió más de lo importado' : 'Todo lo que salió tenía saldo'}</span>
        </div>
      </div>

      {r.avisos.length > 0 && (
        <ul className="avisos" aria-label={`${errores} errores y ${r.avisos.length - errores} alertas`}>
          {r.avisos.map((a, i) => (
            <li key={i} className={`aviso-${a.tipo}`}>
              <span className="aviso-marca">{a.tipo === 'error' ? 'Error' : 'Alerta'}</span> {a.texto}
            </li>
          ))}
        </ul>
      )}

      {barras.length > 0 && (
        <>
          <h3 className="subtitulo">Plazo de cada pedimento con saldo</h3>
          <ul className="leyenda" aria-label="Estados">
            {(['vencido', 'proximo', 'vigente'] as const).map((e) => (
              <li key={e}>
                <span className={`muestra muestra--${e}`} aria-hidden="true" />
                {ESTADO[e]}
              </li>
            ))}
          </ul>
          <div className="linea-tiempo" onMouseLeave={() => setTip(null)}>
            <div className="linea-tiempo__eje" aria-hidden="true">
              {anios.map((a) => (
                <span key={a} style={{ left: `${x(a)}%` }}>{a.slice(0, 4)}</span>
              ))}
            </div>
            <div className="linea-tiempo__filas">
              <span className="linea-tiempo__corte" style={{ left: `${x(datos.corte)}%` }} aria-hidden="true" />
              {barras.map((b, i) => (
                <div key={`${b.pedimento}${b.vence}`} className="lt-fila" onMouseEnter={() => setTip(i)} onFocus={() => setTip(i)} tabIndex={0} aria-label={`Pedimento ${b.pedimento}: entró el ${fechaLarga(b.fecha)}, vence el ${fechaLarga(b.vence)}, ${ESTADO[b.estado].toLowerCase()}, ${dolares(b.valor)} con saldo`}>
                  <span className="lt-fila__nombre">{b.pedimento}</span>
                  <span className="lt-fila__pista">
                    <span className={`lt-barra lt-barra--${b.estado}`} style={{ left: `${x(b.fecha)}%`, width: `${Math.max(0.8, x(b.vence) - x(b.fecha))}%` }} />
                    {tip === i && (
                      <span className="tip" style={{ left: `${Math.min(80, Math.max(20, x(b.vence)))}%` }}>
                        Vence el {fechaLarga(b.vence)} · {dolares(b.valor)} con saldo en {b.renglones} {b.renglones === 1 ? 'renglón' : 'renglones'}
                      </span>
                    )}
                  </span>
                  <span className="lt-fila__valor">{dolares(b.valor)}</span>
                </div>
              ))}
            </div>
            <div className="linea-tiempo__eje linea-tiempo__eje--pie" aria-hidden="true">
              <span className="linea-tiempo__corte-texto" style={{ left: `${x(datos.corte)}%` }}>Corte · {fechaLarga(datos.corte)}</span>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
