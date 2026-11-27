# Gitlyzer: mapa técnico y recomendaciones

**Base auditada:** `372758625a7407db4a54b20bff490dd86a26516d` de `main`, 27 de noviembre de 2026. Esta rama agrega evidencia y pruebas; no cambia el comportamiento de la aplicación. Gitlyzer sirve hoy como primera lectura de un repositorio, no como dictamen de seguridad ni métrica medida de cobertura.

## Mapa de lo que corre hoy

| Flujo | Camino real | Límites y evidencia |
| --- | --- | --- |
| URL individual | [RepoInput](../src/components/analysis/RepoInput.tsx) → [App](../src/App.tsx) → [cliente de contexto](../src/utils/github.ts) → árbol y archivos de GitHub → Gemini → pantalla | Lee metadatos, SHA, README y package.json; vuelve a consultar metadata; elige hasta 6 archivos de configuración y 12 de código. El árbol puede ser parcial y el contenido se recorta. Es un muestreo, no un clonado exhaustivo. |
| Token de GitHub | Campo opcional → navegador → API de GitHub | No hace falta para repos públicos. El proyecto permite usar contenidos privados; los archivos seleccionados forman parte de la solicitud a Gemini. Esto debe explicarse antes de transmitir nada. |
| Cola | [QueuePanel](../src/components/analysis/QueuePanel.tsx) → misma función de URL, ítem por ítem | Aísla errores por ítem. Cola y progreso son estado de cliente; no hay worker, ejecución al cerrar pestaña, concurrencia ni cancelación. La validación de carga es más permisiva que la ejecución. |
| Código pegado | Entrada de texto → App → Gemini | No se consulta GitHub. El contenido completo entra al prompt y se guarda en historial en el flujo actual. |
| Modo y modelo | [Ocho modos](../src/constants/modes.ts) y [dos modelos](../src/components/analysis/ModelSelector.tsx) | Los modos cambian instrucciones, no son motores independientes. Pro puede reintentar con Flash tras error de permisos. Disponibilidad y cuota reales no verificadas. |
| Historial y exportación | App → [ReportHistory](../src/components/ReportHistory.tsx) → localStorage → [AnalysisResult](../src/components/analysis/AnalysisResult.tsx) → archivo .md | Hasta 30 entradas; reinstancia entradas por repositorio/modo. Persistencia del mismo navegador, no cuenta o servidor. Exporta el texto generado. Revisar nombre exportado en modo cola. |
| Gráficos y recomendaciones | [Recharts](../src/components/RepoMetricsVisualization.tsx), [D3](../src/components/RepoDependencyGraph.tsx), [matriz/Kanban y borrador](../src/components/RepoRecommendations.tsx) | Puntuaciones y sugerencias desde texto/heurísticas; puede completar datos con ejemplos. El borrador se copia, no se envía. No hay escáner de CVE, análisis estático completo ni pruebas al repositorio objetivo. |

### Qué está bien

- Propuesta de valor clara: calidad, riesgos, producto y exportación en una sola vista.
- La UI separa controles, componentes y resultados; el flujo de URL se reutiliza en la cola y concentra el cambio futuro.
- La app confirma progreso y lista los archivos realmente obtenidos. El límite de lectura y el recorte de muestra ya existen y pueden convertirse en un manifiesto de evidencia.
- El historial y Markdown aportan utilidad sin infraestructura adicional. El lockfile permite repetir el build.

### Qué está declarado pero no se usa, o todavía no existe

- Express, dotenv, react-markdown y @types/express están declarados pero sin imports de runtime. Que un nombre aparezca en el texto de una recomendación o en el grafo demo no significa que la app lo use. APP_URL se documenta, pero no hay consumidor en el código.
- Vercel sirve una SPA estática. No hay API propia, OAuth instalado, base de datos ni procesamiento de fondo.
- No hay endpoint comercial de análisis, identidad on-chain, pagos, checkout ni integración Visa CLI. Para evaluarlos, primero probar valor y límites como servicio de repos públicos.
- El token de entorno de GitHub solo se contempla en el paso de metadatos, no se comparte de forma coherente con todos los pasos de lectura. Limpiar usos con cuidado, sin reemplazar unos secretos de cliente por otros.

## Priorizar correcciones

| Orden | Hallazgo | Acción y criterio de salida |
| --- | --- | --- |
| P0 | **Credenciales**. El análisis y la configuración del proveedor viven en el frontend. Una compilación con una credencial no es una frontera de secreto. No se inspeccionaron credenciales reales ni el despliegue. | Mover la llamada a un endpoint de servidor con autenticación, límite de cuota y tamaño de entrada; retirar configuración sensible del bundle. Revisar rotación si se confirma publicación previa. Validar en ambiente aislado con valores sintéticos. |
| P0 | **Datos**. El código de entrada y las muestras se transmiten al proveedor y se pueden persistir localmente. El usuario podría confundir PAT en navegador con análisis local del contenido. | Dominio inicial: repos públicos o fragmentos sintéticos. Consentimiento claro antes de analizar contenido privado, recorte y redacción, historial sin archivos por defecto, opt-in separado y limpieza de datos antiguos. Ante fallo de almacenamiento, no descartar el reporte obtenido. |
| P0 | **Confianza en el informe**. Métricas de texto con valores por defecto y gráficos/tareas demo pueden aparentar basarse en archivos no revisados. | Contrato JSON versionado con estado “no evaluado”, fuentes por hallazgo (ruta, commit y evidencia), distinguir dato de estimación. Informe parcial si la descarga es incompleta; no graficar demo como resultado. |
| P1 | **Caché**. Reutiliza texto por repositorio/SHA, no por modo ni modelo. Un hit descarta el conjunto de archivos usado y puede alimentar gráficos con una demo. | Clave identidad de repo + revisión + modo + modelo + versión de prompt y ámbito de acceso. Conservar manifiesto; acotar TTL y evitar mezclar sesiones privadas. |
| P1 | **Fiabilidad del flujo GitHub**. Metadatos duplicados, lectura por rama en vez de fijar la revisión, manejo genérico de 403/404/429 y faltantes silenciosos. | Validar URL canónica y fijar SHA para árbol/archivos. Usar un solo cliente con timeouts y límites de solicitudes/tamaño. Distinguir falta de permiso de cuota, indicar faltantes y evitar afirmar cobertura total. |
| P1 | **Rendimiento y UX**. El build carga las visualizaciones en el bundle inicial. La cola no se puede cancelar y los errores se pueden confundir con resultados vacíos. | Cargar D3/Recharts cuando haya reporte, mostrar presupuesto de archivos y progreso por ítem, permitir cancelar, reintentar por ítem y conservar resultados previos. Medir cambio de bundle y experiencia móvil. |
| P2 | **Evolución de producto**. No hay servicio de máquina a máquina ni pagos. | Prototipar análisis público reproducible con JSON y métricas de coste antes de un marketplace, Visa CLI u otra integración. Una API que entregue evidencia y exportable por revisión vale más que empezar por el cobro. |

**Siguiente entrega recomendada:** secretos fuera del navegador y reporte sin resultados simulados. En paralelo, aislar cliente GitHub, generador y almacenamiento por interfaces pequeñas con doble de prueba. Solo después habilitar privados o una API para terceros. Ver [protocolo de validación](VALIDACION.md).
