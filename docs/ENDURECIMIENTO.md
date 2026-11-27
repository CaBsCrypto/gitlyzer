# Piloto: endurecimiento de Gitlyzer

La rama de revisión desactiva el despliegue automático y no cambia producción.

- El navegador llama solo a `POST /api/analyze`. La clave Gemini vive en el servidor y no entra al bundle. La API arranca cerrada sin las dos variables de `.env.example`; exige un código secreto de alta entropía (24 caracteres o más) y límites por instancia. Es una protección de piloto, no autenticación individual ni cuota distribuida.
- Se permiten repos públicos GitHub sin PAT y fragmentos sintéticos tras confirmación. Se envía a Gemini una muestra pequeña con redacción de patrones conocidos; la redacción no sustituye autorización ni es exhaustiva. No se acepta contenido privado ni datos personales. La revisión se fija a un SHA y reporta archivos truncados o faltantes.
- El historial nuevo vive solo en memoria. No se vuelve a abrir ni se migra el historial antiguo porque puede contener texto sensible; el botón de borrar lo elimina en el navegador donde fue creado. Las descargas de Markdown son explícitas. El caché de resultados anterior no se usa en el piloto.
- JSON v1 valida formato y comprueba la ruta, línea y cita literal de cada hallazgo contra la muestra. Se devuelve ruta y línea, no el extracto validado. Esto valida el anclaje, no garantiza que su interpretación sea correcta. Scores, cobertura, gráficos y contenido demo no se muestran. Modelo real solo si el proveedor lo informa.

## Validación antes de habilitar

```sh
npm ci
npm test
npm run test:report
npm run lint
npm run build
```

El modo Vite solo no sirve la función de análisis. Para una prueba integral usar la emulación local de Vercel en un entorno autorizado, o sustituir la función/proveedor por dobles. No configurar ni compartir claves reales en pruebas. Antes de publicar: comprobar HTTP y UI del preview aislado, límites globales/presupuesto del proveedor, autenticación individual, vigencia de modelos y política de datos; si hubo una clave incorporada a un build anterior, revisar y rotar si corresponde. Nunca habilitar análisis privado o endpoint público con estas salvaguardas parciales.
