# CLAUDE.md

## Qué es
Supplier Scout: buscador de proveedores que responde por capas (proveedores nacionales, los tuyos, los cercanos y búsquedas en internet), con una lista para pedir y comparar cotizaciones. Hay una página web, una herramienta de línea de comandos y un agente de Claude opcional.

- `src/core/`: la lógica (entender lo que se escribe, orden de las capas, teléfonos y NIT por país, mensajes, lista). La usan igual las pruebas, la página, la línea de comandos y el agente.
- `demo/`: la página. Solo `demo/live.js` usa la red.
- `src/data/`: datos de ejemplo ficticios.
- `cli/` y `agent/`: la línea de comandos y el agente.
- `docs/`: cómo funciona, en español y en inglés.

## Cómo se corre
- La página: sirve la raíz del repo (por ejemplo `npx http-server .`) y abre `/demo/`. No hay que compilar nada.
- La línea de comandos: `npm run scout`. Pide Node 22 o superior.

## Cómo se prueba
- `npm test` corre todo, sin red.
- `live-check.yml` (en GitHub Actions, a mano) prueba contra los servicios reales.
- Un texto nuevo de la página va en los cuatro idiomas de `demo/i18n.js`: una prueba lo exige.

## Qué no tocar
- La cédula de una persona natural nunca se muestra, se guarda ni se exporta.
- La capa nacional solo existe para Colombia (SECOP II).
- Los mensajes solo se preparan: la app nunca envía nada sola.
- El CSV que se descarga lleva punto y coma o coma según el idioma y el país (`delimiterFor` en `src/core/csv.js`), y neutraliza las fórmulas.
- La política de seguridad (CSP) de `demo/index.html`: sin scripts en línea ni sitios nuevos.
- Datos de ejemplo siempre ficticios. Nada de claves, teléfonos ni direcciones.
