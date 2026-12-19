import { useMemo, useRef, useState } from 'react';
import { calcular, type Datos } from './core/retorno';
import { ejemplo } from './core/ejemplo';
import { esFecha, hoy } from './core/fechas';
import { aProyecto, deProyecto, LIMITE_PROYECTO } from './core/proyecto';
import { descargar } from './formato';
import { Resumen } from './components/Resumen';
import { Reportes } from './components/Reportes';
import { Tablas } from './components/Tablas';
import { Aviso, abrirDescargo } from './components/Aviso';

const vacio = (): Datos => ({ corte: hoy(), materiales: [], productos: [], entradas: [], salidas: [] });

export function App() {
  const [datos, setDatos] = useState<Datos>(() => ejemplo());
  const [esEjemplo, setEsEjemplo] = useState(true);
  const [aviso, setAviso] = useState('');
  const abrir = useRef<HTMLInputElement>(null);
  const r = useMemo(() => calcular(datos), [datos]);
  const cambiar = (p: Partial<Datos>) => {
    setDatos((d) => ({ ...d, ...p }));
    setEsEjemplo(false);
  };

  const abrirArchivo = async (f: File) => {
    if (f.size > LIMITE_PROYECTO) return setAviso('El archivo pasa de 8 MB.');
    const p = deProyecto(await f.text());
    if (!p) return setAviso('Ese archivo no es un proyecto de Retorno.');
    setDatos(p.datos);
    setEsEjemplo(false);
    setAviso(p.errores.length ? `Se abrió con ${p.errores.length} renglones que no pasaron la validación y se omitieron.` : `Se abrió ${f.name}.`);
  };

  return (
    <div className="app">
      <header className="cabecera">
        <a className="marca" href="./">
          <span className="marca__icono" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 12a8 8 0 1 0 3-6.2" />
              <path d="M4 4v4h4" />
              <path d="M12 8v4l3 2" />
            </svg>
          </span>
          Retorno
        </a>
        <div className="cabecera__acciones">
          <button type="button" className="boton boton--quieto" onClick={() => abrir.current?.click()}>
            Abrir
          </button>
          <button type="button" className="boton" onClick={() => descargar(`retorno-${datos.corte}.json`, aProyecto(datos), 'application/json')}>
            Guardar proyecto
          </button>
          <input
            ref={abrir}
            type="file"
            accept=".json,application/json"
            className="oculto"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) abrirArchivo(f);
              e.target.value = '';
            }}
          />
        </div>
      </header>

      <main className="contenido">
        <div className="intro">
          <h1>Que ninguna importación temporal se te venza en el país.</h1>
          <p>
            Control de inventarios IMMEX al estilo del Anexo 24: descarga por PEPS lo que exportas contra tus pedimentos de importación temporal, y te dice cuánto queda en
            cada uno, por fracción y cuándo vence según el artículo 108 de la Ley Aduanera. Tus archivos se leen en tu navegador.
          </p>
        </div>

        {aviso && (
          <p className="mensaje" role="status">
            {aviso}
          </p>
        )}

        {esEjemplo && (
          <div className="ejemplo" role="status">
            <p>
              <strong>Estás viendo un ejemplo:</strong> una planta de arneses en Ciudad Juárez con cinco pedimentos de importación temporal, dos productos y siete salidas.
              Los pedimentos y las fracciones son ficticios.
            </p>
            <button type="button" className="boton boton--principal" onClick={() => { setDatos(vacio()); setEsEjemplo(false); }}>
              Empezar con mis datos
            </button>
          </div>
        )}

        <div className="corte">
          <label className="campo">
            <span className="campo__titulo">Fecha de corte</span>
            <input type="date" className="texto" value={datos.corte} onChange={(e) => esFecha(e.target.value) && setDatos((d) => ({ ...d, corte: e.target.value }))} />
          </label>
          <p className="campo__ayuda">Los saldos y los días para vencer se calculan a esta fecha.</p>
        </div>

        {datos.entradas.length > 0 ? (
          <>
            <Resumen datos={datos} r={r} />
            <Reportes datos={datos} r={r} />
          </>
        ) : (
          <section className="bloque vacio">
            <h2>Carga tus importaciones temporales</h2>
            <p className="bloque__nota">Empieza por los materiales y las importaciones; con eso ya ves saldos y vencimientos. Los productos y las salidas hacen los descargos.</p>
          </section>
        )}

        <Tablas datos={datos} cambiar={cambiar} />

        <section className="notas" aria-labelledby="como-titulo">
          <h2 id="como-titulo">Cómo se calcula</h2>
          <ul>
            <li>
              <strong>Descargos por PEPS (Anexo 24 de las RGCE para 2026, apartado A, fracción II, inciso c):</strong> cada salida se descarga del pedimento de importación
              temporal más antiguo que tenga el material; si su saldo no alcanza, la diferencia sale del siguiente en orden cronológico. Nunca de un pedimento con fecha
              posterior a la salida.
            </li>
            <li>
              <strong>Consumo:</strong> un retorno de producto elaborado descarga la cantidad de cada material de su lista por pieza. El desperdicio del proceso se acumula
              aparte y se descarga cuando se destruye (clave DST), se retorna o se transfiere, por el mismo método.
            </li>
            <li>
              <strong>Plazos (Ley Aduanera, art. 108):</strong> 18 meses para materias primas, partes, componentes, envases, etiquetas y lo que se consume en el proceso; dos
              años para contenedores y cajas de tráiler. Lo que no retorne ni cambie de régimen a tiempo se considera ilegalmente en el país. Se marca «por vencer» lo que
              vence en 90 días o menos.
            </li>
            <li>
              <strong>Valor:</strong> el saldo de cada renglón vale la parte proporcional del valor en dólares de su pedimento.
            </li>
            <li>
              <strong>No incluye:</strong> activo fijo, el descargo por valor de las empresas certificadas, el IGI del artículo 63-A ni el cambio de régimen con el IGI
              actualizado. Retorno no sustituye al sistema de control de inventarios que exige la regla 4.3.1.
            </li>
          </ul>
        </section>
      </main>

      <footer className="pie">
        <p>
          Retorno no guarda ni envía tus datos: todo se calcula en este navegador y solo se guarda en el archivo que tú descargues. Es una herramienta de revisión, no tu
          sistema del Anexo 24:{' '}
          <button type="button" className="enlace-descargo" onClick={abrirDescargo}>
            descargo de responsabilidad
          </button>
          .{' '}
          <a href="https://github.com/ChristianIvanDev/retorno" rel="noopener" target="_blank">
            Código en GitHub
          </a>
        </p>
      </footer>
      <Aviso
        clave="retorno:descargo:v1"
        nombre="Retorno"
        fuenteOficial="tu sistema de control de inventarios del Anexo 24, tus pedimentos y tu agente aduanal o asesor de comercio exterior"
        especificos={[
          <>
            <strong>No sustituye tu sistema del Anexo 24.</strong> Es una revisión con los datos que cargues; el control oficial es el que tu empresa debe llevar conforme a la regla 4.3.1.
          </>,
          <>
            <strong>Los saldos dependen de tu lista de materiales.</strong> Si el consumo real difiere de la lista, los descargos y los vencimientos también.
          </>,
        ]}
      />
    </div>
  );
}
