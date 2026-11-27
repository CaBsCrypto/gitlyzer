# Validación de Gitlyzer

## 1. Pruebas reproducibles

Node 22 reciente o Node 24. No copiar `.env.example` ni usar cuentas, tokens reales, repositorios privados o Gemini para ejecutar estas comprobaciones.

```sh
npm ci
npm test
npm run test:report
npm run lint
npm run build
npm run audit:status
```

- **npm test**: contrato actual de los helpers GitHub y preflight. GitHub se sustituye por respuestas sintéticas. Cubre URL canónica, metadata, errores 401/403/404/429, fallos parciales, tope de README y caché por SHA.
- **test:report**: un reporte ausente no produce datos y un reporte sintético con métricas explícitas se lee con los valores esperados. No certifica que Gemini devuelva ese formato.
- **lint / build**: comprobación de tipos y compilación de producción sin claves.
- **audit:status**: diagnóstico de patrones conocidos, sin red y sin leer variables secretas. Se puede pedir JSON con `node scripts/audit-release.mjs --json`.
- **audit:release**: retorna 1 si encuentra patrones bloqueantes. Un verde no sustituye revisión y pruebas de integración; los patrones están vinculados a la estructura actual del código.

## 2. Matriz de aceptación para las correcciones

En una copia local con dobles de GitHub y Gemini, ningún servicio real ni URL de producción. Si el entorno no permite interceptar servicios, conservar la prueba como pendiente.

| ID | Caso | Resultado esperado antes de publicar |
| --- | --- | --- |
| F01 URL | Un repositorio público de prueba con revisión conocida y README en español. Repetir con árbol truncado, archivos faltantes, ref no encontrada y cuota simulada. | SHA y origen de cada archivo visibles, texto UTF-8 correcto, informe parcial etiquetado. Permisos, cuota y errores temporales se distinguen. |
| F02 Caché | Mismo repositorio/SHA con General, Seguridad y Resumen; cambiar de modelo y luego de SHA. | Solo se reutiliza si coincide la identidad completa del análisis. Informe y manifiesto no se separan. Una sesión no recibe datos de otra. |
| F03 Cola | Tres repos de prueba: éxito, error de red y éxito. Cancelar un cuarto y reintentar el fallido. | Los exitosos permanecen accesibles, el fallo no para los demás ítems, el botón no dispara otra cola y el resultado se exporta con el nombre correcto. |
| F04 Texto | Fragmento mínimo y fixture demasiado grande. | Se muestran límites y no se solicita GitHub. No se persiste código pegado sin autorización. |
| F05 Datos | Usar un proyecto sintético marcado como privado en el mock. Simular rechazo de consentimiento y almacenamiento lleno. | Con rechazo no sale código al proveedor. Historial por defecto sin archivos. El fallo local no se presenta como fallo de generación. |
| F06 Informes | Reporte sin scores, con cero explícito, con campos mal formados y con hipótesis no sustentadas. | “No evaluado” es distinto de cero. El grafo no inventa dependencias ni CVEs; las prioridades incluyen evidencia. Sin datos, mostrar estado vacío. |
| F07 Credenciales | Compilar en entorno aislado con valores no funcionales y probar el nuevo backend con proveedor simulado. | Ningún secreto en frontend, exportes o logs. Sin sesión/cuota el backend rechaza; con entrada válida retorna datos tipados. |
| F08 Estado y exportación | Guardar, recargar, seleccionar ítem de cola, exportar en escritorio y limpiar. | El .md corresponde al informe seleccionado. Limpiar borra los datos autorizados; no conserva archivos o tokens en logs ni en el export. |

## 3. Orden sugerido de ejecución

1. Ejecutar las pruebas de contrato y dejar en el PR el SHA y resultado.
2. Corregir P0 de [la auditoría](AUDITORIA.md). Demostrar F05, F06 y F07 antes de habilitar entradas privadas.
3. Añadir pruebas de integración F01–F04 y F08. En navegador, comprobar individual, cola, historial y exportación sin APIs reales.
4. En el entorno de ensayo autorizado, repetir con un repositorio público pequeño, una credencial efímera solo del servidor y cuota baja. Documentar la cuenta de prueba usada sin divulgar credenciales. No interpretar este paso como autorización para escanear repositorios ajenos, publicar ni probar producción.

**Estado de esta rama:** tests locales con fixtures, tipos y build. No valida proveedor en vivo, UI de navegador, cuota de APIs, seguridad del despliegue actual ni integraciones de pagos. Esta rama no se combina automáticamente con `main`.

En la base auditada pasaron **15 pruebas** (13 helpers/preflight y 2 de métricas),
la verificación de tipos y el build. El bundle inicial de JS es de unos
954 kB minificado (285 kB gzip). La barrera estricta devuelve 1 por los tres
bloqueos abiertos de credenciales, privacidad del historial y evidencia del informe.
