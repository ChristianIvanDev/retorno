<img src="public/favicon.svg" width="72" height="72" alt="">

# Retorno

**Que ninguna importación temporal se te venza en el país.** Retorno es un control de inventarios IMMEX al estilo del Anexo 24. Descarga por PEPS lo que exportas contra tus pedimentos de importación temporal y te dice tres cosas: cuánto queda en cada pedimento, cuánto hay por fracción y cuándo vence cada saldo según el artículo 108 de la Ley Aduanera. Tus archivos se leen en tu navegador y no se suben a ningún lado.

**Pruébalo:** https://christianivandev.github.io/retorno/

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/resumen-oscuro.png">
  <img alt="Resumen al corte: valor con saldo pendiente de retorno, lo que vence en 90 días, lo ya vencido y los descargos sin saldo, con una línea de tiempo del plazo de cada pedimento" src="docs/resumen-claro.png">
</picture>

## Qué hace

- **Descargos por PEPS:** cada salida se descarga del pedimento de importación temporal más antiguo que tenga el material. Si su saldo no alcanza, la diferencia sale del siguiente, y nunca de un pedimento con fecha posterior a la salida.
- **Lista de materiales:** un retorno de producto elaborado (RT) descarga lo que lleva cada pieza. El desperdicio del proceso se acumula aparte hasta que se destruye, se retorna o se transfiere.
- **Plazos del artículo 108:**
  - 18 meses para insumos, envases, etiquetas y consumibles.
  - Dos años para contenedores.
  - Se marca lo vencido y lo que vence en 90 días o menos.
- **Reportes del Anexo 24:**
  - saldos por pedimento;
  - saldos por fracción arancelaria;
  - cada descargo con su pedimento de origen;
  - desperdicio pendiente.

  Todos se pueden descargar en CSV.
- **Avisos:**
  - salidas sin saldo suficiente (salió más de lo importado);
  - descargos que cayeron en pedimentos ya vencidos;
  - destrucciones de más desperdicio del que dejó la producción;
  - claves que no cuadran con el artículo.
- **Tus datos en CSV:** se cargan cuatro tablas (materiales, productos, importaciones y salidas) tal como las exporta tu sistema o Excel, con coma o punto y coma. Cada error se marca con su número de línea.
- **Proyecto en un archivo:** guardas y abres todo en un `.json` que nunca sale de tu computadora.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/saldos-oscuro.png">
  <img alt="Saldos por pedimento: cada renglón con su fecha de entrada, material, cantidad importada, saldo, valor, fecha de vencimiento y estado" src="docs/saldos-claro.png">
</picture>

## Cómo se calcula

1. **Descargo** (Anexo 24 de las RGCE para 2026, apartado A, fracción II, inciso c):
   - Las importaciones (IN o V1) se ordenan por fecha.
   - Cada salida toma del renglón más antiguo con saldo del mismo material y fecha igual o anterior.
   - Si la cantidad es mayor que ese saldo, lo agota y sigue con el siguiente.
2. **Consumo:**
   - En un RT, cada material se descarga como unidades exportadas por la cantidad por pieza.
   - El desperdicio es ese consumo por su porcentaje. No se descarga al producir, sino al destruirse (DST), por el mismo método.
   - En H1, F4 o V1 de un material, se descarga la cantidad tal cual.
3. **Vencimiento** (Ley Aduanera, art. 108):
   - Se calcula como la fecha del pedimento más 18 o 24 meses de calendario. Si el día no existe en ese mes, se toma el último.
   - Lo que no retorne ni cambie de régimen a tiempo se considera ilegalmente en el país.
4. **Valor:** el saldo vale la parte proporcional del valor en dólares de su renglón.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/descargos-oscuro.png">
  <img alt="Reporte de descargos: cada salida con el material, la cantidad y el pedimento de importación del que se descargó, incluida una salida que se reparte entre dos pedimentos" src="docs/descargos-claro.png">
</picture>

### Fuentes

Los artículos, las reglas y las claves están en [FUENTES.md](FUENTES.md).

## Qué no hace

- No es tu sistema del Anexo 24 ni sustituye el control que exige la regla 4.3.1. Sirve para revisarlo, cuadrarlo o anticipar vencimientos.
- No lleva activo fijo (art. 108, fr. III).
- No hace el descargo por valor que pueden usar las empresas certificadas.
- No calcula el IGI de lo que no se exporta (art. 63-A) ni el del cambio de régimen.
- No lee el pedimento en sí: los datos vienen de lo que tú cargues.

## Descargo de responsabilidad

Al abrir Retorno por primera vez tienes que aceptar un descargo:

- Es una revisión con los datos que cargues, no asesoría aduanera ni tu control oficial.
- Los saldos dependen de que tu lista de materiales refleje el consumo real.

La aceptación se guarda en tu navegador (`localStorage`) con la fecha. Puedes volver a leer el descargo desde el pie de la página.

## Privacidad

Retorno no tiene servidor, cuentas, cookies ni analítica. Los CSV y el proyecto se leen en la pestaña y viven en su memoria. En tu navegador solo se guarda que aceptaste el descargo.

## Desarrollo

```sh
npm install
npm run dev        # servidor local
npm test           # pruebas
npm run typecheck
npm run build
npm run capturas   # capturas del README, con el servidor local encendido
```

Hecho con React, TypeScript y Vite. Las pruebas cubren:

- el orden PEPS aunque los pedimentos se capturen desordenados;
- que no se descargue de pedimentos posteriores a la salida;
- el desperdicio y su destrucción;
- los plazos con fin de mes;
- los saldos del ejemplo resueltos a mano;
- la ida y vuelta de las cuatro tablas en CSV.

## Licencia

[MIT](LICENSE)
