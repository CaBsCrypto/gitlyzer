import React, { useState, useEffect } from 'react';
import { ShieldCheck, Clipboard, CheckCircle, AlertCircle, Sparkles, Send, Copy, ArrowUpRight, Kanban, BarChart2, SlidersHorizontal, ShieldAlert } from 'lucide-react';

interface RecommendationItem {
  id: string;
  title: string;
  category: 'Seguridad' | 'Arquitectura' | 'DevOps' | 'Código';
  priority: 'Crítica' | 'Alta' | 'Media' | 'Baja';
  impact: 'Alto' | 'Medio' | 'Bajo';
  effort: 'Alto' | 'Medio' | 'Bajo';
  description: string;
  remediation: string;
  status: 'pendiente' | 'en-progreso' | 'mitigado';
}

interface RepoRecommendationsProps {
  reportText: string;
}

// Robust fallback parsing helper to turn report context into structured interactive cards
const parseRecommendations = (text: string): RecommendationItem[] => {
  const items: RecommendationItem[] = [];
  
  // Basic parsing attempts looking for lists or sections
  const lines = text.split('\n');
  let currentCategory: 'Seguridad' | 'Arquitectura' | 'DevOps' | 'Código' = 'Seguridad';
  let counter = 1;

  // Let's search for roadmap sections
  let sectionFound = false;
  let parsedFromText = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.includes('ROADMAP') || line.includes('MEJORAS') || line.includes('SEGURIDAD')) {
      sectionFound = true;
    }
    
    // Simple regex to catch bullet points with critical/urgent/important keywords
    if (sectionFound && (line.startsWith('1.') || line.startsWith('2.') || line.startsWith('3.') || line.startsWith('•') || line.startsWith('-'))) {
      const cleanLine = line.replace(/^[\d.\s•-]+/, '').trim();
      if (cleanLine.length > 15 && items.length < 6) {
        let priority: 'Crítica' | 'Alta' | 'Media' | 'Baja' = 'Media';
        let impact: 'Alto' | 'Medio' | 'Bajo' = 'Alto';
        let effort: 'Alto' | 'Medio' | 'Bajo' = 'Bajo';
        
        if (cleanLine.toLowerCase().includes('seguridad') || cleanLine.toLowerCase().includes('crítica') || cleanLine.toLowerCase().includes('token') || cleanLine.toLowerCase().includes('password') || cleanLine.toLowerCase().includes('key')) {
          priority = 'Crítica';
          currentCategory = 'Seguridad';
          impact = 'Alto';
        } else if (cleanLine.toLowerCase().includes('test') || cleanLine.toLowerCase().includes('cobertura') || cleanLine.toLowerCase().includes('arquitectura')) {
          priority = 'Alta';
          currentCategory = 'Arquitectura';
          effort = 'Medio';
        } else if (cleanLine.toLowerCase().includes('docker') || cleanLine.toLowerCase().includes('ci/cd') || cleanLine.toLowerCase().includes('env')) {
          priority = 'Media';
          currentCategory = 'DevOps';
          effort = 'Bajo';
        }

        items.push({
          id: `task-${counter++}`,
          title: cleanLine.split('.')[0].substring(0, 60),
          category: currentCategory,
          priority: priority,
          impact: impact,
          effort: effort,
          description: cleanLine,
          remediation: `Establecer un plan estructurado para: ${cleanLine}. Asegurarse de que no se expongan datos sensibles y aplicar validación estricta de variables de entorno.`,
          status: 'pendiente'
        });
        parsedFromText = true;
      }
    }
  }

  // If we couldn't parse structured roadmap tasks, provide high-quality context-aware default remediation templates
  if (!parsedFromText || items.length < 3) {
    const defaultTemplates: Omit<RecommendationItem, 'id' | 'status'>[] = [
      {
        title: 'Mitigación y Hardening de Variables de Entorno (.env)',
        category: 'Seguridad',
        priority: 'Crítica',
        impact: 'Alto',
        effort: 'Bajo',
        description: 'Implementar validación en tiempo de ejecución de las variables de entorno requeridas para la infraestructura o integraciones con MCP y Supermercados.',
        remediation: `// Ejemplo seguro usando Zod para validar variables en el arranque de la app\nimport { z } from 'zod';\n\nconst envSchema = z.object({\n  DATABASE_URL: z.string().url(),\n  SUPERMERCADOS_API_KEY: z.string().min(10),\n  PORT: z.string().default('3000'),\n});\n\nexport const env = envSchema.parse(process.env);`
      },
      {
        title: 'Políticas de CORS y Rate Limiting en APIs',
        category: 'Seguridad',
        priority: 'Alta',
        impact: 'Alto',
        effort: 'Bajo',
        description: 'Configurar límites estrictos de peticiones para endpoints sensibles de consulta de catálogos y precios para mitigar Denial of Service (DoS) y scraping automatizado abusivo.',
        remediation: `// Implementación de express-rate-limit\nimport rateLimit from 'express-rate-limit';\n\nconst apiLimiter = rateLimit({\n  windowMs: 15 * 60 * 1000, // 15 minutos\n  max: 100, // Límite de 100 peticiones por IP\n  message: 'Demasiadas solicitudes desde esta IP, por favor intente más tarde.'\n});\n\napp.use('/api/', apiLimiter);`
      },
      {
        title: 'Auditoría Continua de Dependencias (SCA)',
        category: 'DevOps',
        priority: 'Media',
        impact: 'Alto',
        effort: 'Bajo',
        description: 'Establecer comprobaciones automatizadas de seguridad en el pipeline de CI/CD para detectar vulnerabilidades en dependencias NPM o Docker en cada Pull Request.',
        remediation: `# Agregar al pipeline de GitHub Actions (.github/workflows/security.yml)\n- name: Run NPM Audit\n  run: npm audit --audit-level=high\n\n- name: Run Snyk Open Source Analysis\n  uses: snyk/actions/node@master\n  env:\n    SNYK_TOKEN: \${{ secrets.SNYK_TOKEN }}`
      },
      {
        title: 'Refactorización a Patrón Repository / Clean Architecture',
        category: 'Arquitectura',
        priority: 'Media',
        impact: 'Medio',
        effort: 'Alto',
        description: 'Separar la lógica de negocio (scraping, parseo de supermercados) del controlador del servidor Express para facilitar las pruebas unitarias y mocks.',
        remediation: `// Ejemplo de estructura de desacoplamiento\nexport interface SupermercadoRepository {\n  getProductos(): Promise<Producto[]>;\n}\n\nexport class LiderRepository implements SupermercadoRepository {\n  async getProductos(): Promise<Producto[]> {\n    // Lógica específica de scrap o API de Líder\n  }\n}`
      },
      {
        title: 'Pruebas de Integración y Regresión',
        category: 'Código',
        priority: 'Media',
        impact: 'Alto',
        effort: 'Medio',
        description: 'Diseñar suite de pruebas unitarias robustas para validar los parsers de HTML/JSON de los supermercados Chilenos, evitando fallas silenciosas cuando cambien las estructuras de las páginas web.',
        remediation: `// Prueba unitaria de parser con Vitest / Jest\nimport { parseLiderHtml } from './parsers';\n\ndescribe('Parser Líder', () => {\n  it('debe extraer correctamente nombre y precio', () => {\n    const mockHtml = '<div class="product-card"><span class="price">$1.590</span></div>';\n    const result = parseLiderHtml(mockHtml);\n    expect(result.precio).toBe(1590);\n  });\n});`
      }
    ];

    defaultTemplates.forEach((tpl) => {
      items.push({
        ...tpl,
        id: `task-${counter++}`,
        status: 'pendiente'
      });
    });
  }

  return items;
};

export default function RepoRecommendations({ reportText }: RepoRecommendationsProps) {
  const [tasks, setTasks] = useState<RecommendationItem[]>([]);
  const [activeTab, setActiveTab] = useState<'matrix' | 'kanban' | 'advisory'>('matrix');
  const [selectedTask, setSelectedTask] = useState<RecommendationItem | null>(null);
  const [copied, setCopied] = useState(false);
  const [showOnlyHighSecurity, setShowOnlyHighSecurity] = useState(false);

  // Filter tasks dynamically
  const displayedTasks = showOnlyHighSecurity 
    ? tasks.filter(t => t.category === 'Seguridad' && (t.priority === 'Crítica' || t.priority === 'Alta'))
    : tasks;

  // Email state for Ethical Advisory Template
  const [advisoryEmail, setAdvisoryEmail] = useState('');
  const [advisorySubject, setAdvisorySubject] = useState('Responsible Disclosure: Auditoría de Seguridad & Robustez');

  useEffect(() => {
    if (reportText) {
      const parsed = parseRecommendations(reportText);
      setTasks(parsed);
      if (parsed.length > 0) {
        setSelectedTask(parsed[0]);
      }
    }
  }, [reportText]);

  // Sync selected task when filter changes
  useEffect(() => {
    if (selectedTask && !displayedTasks.some(t => t.id === selectedTask.id)) {
      if (displayedTasks.length > 0) {
        setSelectedTask(displayedTasks[0]);
      } else {
        setSelectedTask(null);
      }
    } else if (!selectedTask && displayedTasks.length > 0) {
      setSelectedTask(displayedTasks[0]);
    }
  }, [showOnlyHighSecurity, tasks, displayedTasks]);

  // Update status locally for the interactive Kanban board
  const updateTaskStatus = (id: string, newStatus: 'pendiente' | 'en-progreso' | 'mitigado') => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, status: newStatus } : t));
    if (selectedTask && selectedTask.id === id) {
      setSelectedTask(prev => prev ? { ...prev, status: newStatus } : null);
    }
  };

  // Generate Ethical White Hat Disclosure Email
  useEffect(() => {
    if (tasks.length > 0) {
      const vulnerabilities = displayedTasks.filter(t => t.category === 'Seguridad');
      const body = `Estimado Equipo de Desarrollo / Security Team,

Espero que se encuentren muy bien.

Mi nombre es un analista de seguridad y hacker ético (White Hat). Recientemente he realizado un análisis y auditoría técnica sobre la arquitectura de su repositorio de integración con supermercados chilenos. 

Esta revisión se ha llevado a cabo bajo el marco de divulgación responsable (Responsible Disclosure), con el único objetivo de apoyarles a fortalecer y robustecer la seguridad del ecosistema y los servicios del proyecto.

A continuación, les comparto los hallazgos identificados para su revisión y mitigación correspondiente:

=== 🚨 HALLAZGOS DE SEGURIDAD & MITIGACIÓN ===
${vulnerabilities.length > 0 ? vulnerabilities.map((v, i) => `${i + 1}. [Prioridad ${v.priority}] - ${v.title}
   - Detalle: ${v.description}
   - Recomendación de Remediación: ${v.remediation}
`).join('\n') : '(No se han filtrado o seleccionado hallazgos críticos de seguridad de la matriz actual)'}

=== 🛠️ MEJORAS DE ARQUITECTURA SUGERIDAS ===
- Desacoplar los parsers de datos en capas de repositorios independientes para mitigar quiebres de servicio cuando los sitios web actualicen sus estructuras HTML/JSON.
- Establecer suites de pruebas automatizadas continuas (CI/CD) para asegurar la integridad de las APIs.

Me pongo enteramente a su disposición para colaborar de forma transparente y guiarles de forma detallada en la implementación de las mitigaciones correspondientes para cada uno de estos vectores.

¡Muchas gracias por su gran trabajo en este proyecto!

Atentamente,
[Su Nombre / Equipo de Seguridad Ética]`;
      
      setAdvisoryEmail(body);
    }
  }, [tasks, displayedTasks]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (tasks.length === 0) return null;

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden mt-6 shadow-xl">
      
      {/* Visual Component Header */}
      <div className="p-5 border-b border-zinc-800 bg-zinc-950/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold text-zinc-100 font-mono tracking-tight uppercase">
              Asistente de Mitigación & Plan de Hardening
            </h2>
          </div>
          <p className="text-xs text-zinc-500 font-mono mt-0.5">
            MODELADO DE RECOMENDACIONES INTERACTIVAS Y REPORTES WHITE HAT
          </p>
        </div>

        {/* Tab Selector */}
        <div className="flex bg-zinc-950 p-1 rounded-lg border border-zinc-800 self-stretch sm:self-auto">
          <button
            onClick={() => setActiveTab('matrix')}
            className={`flex-1 sm:flex-none px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'matrix' ? 'bg-zinc-800 text-emerald-400 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5" />
            Matriz Prioridad
          </button>
          <button
            onClick={() => setActiveTab('kanban')}
            className={`flex-1 sm:flex-none px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'kanban' ? 'bg-zinc-800 text-emerald-400 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Kanban className="w-3.5 h-3.5" />
            Plan de Trabajo
          </button>
          <button
            onClick={() => setActiveTab('advisory')}
            className={`flex-1 sm:flex-none px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'advisory' ? 'bg-zinc-800 text-emerald-400 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            <Send className="w-3.5 h-3.5" />
            Divulgación Ética
          </button>
        </div>
      </div>

      <div className="p-6">
        
        {/* Filter Toolbar */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 p-3.5 bg-zinc-950/60 rounded-xl border border-zinc-850">
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-850 text-zinc-400">
              <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
            </span>
            <div>
              <p className="text-xs font-semibold text-zinc-300 font-mono">Filtros de Análisis</p>
              <p className="text-[10px] text-zinc-500 font-mono">Personaliza la visualización de hallazgos en tiempo real</p>
            </div>
          </div>
          
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowOnlyHighSecurity(!showOnlyHighSecurity)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-medium transition-all flex items-center gap-2 cursor-pointer ${
                showOnlyHighSecurity
                  ? 'bg-red-500/15 border-red-500/40 text-red-400 shadow-md shadow-red-500/5 hover:bg-red-500/25'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-300'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Solo Seguridad Crítica/Alta
            </button>
            
            {showOnlyHighSecurity && (
              <span className="text-[10px] font-mono font-bold px-2.5 py-1 rounded bg-red-500/10 text-red-400 border border-red-500/20 animate-pulse">
                {displayedTasks.length} {displayedTasks.length === 1 ? 'Hallazgo' : 'Hallazgos'}
              </span>
            )}
          </div>
        </div>

        {/* TAB 1: PRIORITIZATION MATRIX */}
        {activeTab === 'matrix' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            
            {/* Visual 2x2 Quadrant Matrix */}
            <div className="lg:col-span-7 space-y-4">
              <div className="text-xs font-semibold text-zinc-400 uppercase tracking-wider font-mono">
                Matriz de Decisiones Estratégicas (Impacto vs Esfuerzo):
              </div>
              
              <div className="grid grid-cols-2 gap-3 bg-zinc-950 p-4 rounded-xl border border-zinc-850 relative">
                
                {/* Quadrant 1: Quick Wins */}
                <div className="border border-emerald-500/10 bg-emerald-500/[0.01] rounded-lg p-3 min-h-[160px] relative flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-emerald-400 px-2 py-0.5 rounded bg-emerald-500/10">
                      QUICK WINS
                    </span>
                    <p className="text-[10px] text-zinc-500 font-mono mt-1">Alto Impacto / Bajo Esfuerzo</p>
                  </div>
                  <div className="space-y-1.5 mt-3">
                    {displayedTasks.filter(t => t.impact === 'Alto' && t.effort === 'Bajo').map(t => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className={`w-full text-left truncate text-xs font-mono px-2 py-1.5 rounded border transition-all ${
                          selectedTask?.id === t.id
                            ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                            : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        ⚡ {t.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quadrant 2: Proyectos Mayores */}
                <div className="border border-amber-500/10 bg-amber-500/[0.01] rounded-lg p-3 min-h-[160px] relative flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-amber-400 px-2 py-0.5 rounded bg-amber-500/10">
                      ESTRATÉGICOS
                    </span>
                    <p className="text-[10px] text-zinc-500 font-mono mt-1">Alto Impacto / Alto Esfuerzo</p>
                  </div>
                  <div className="space-y-1.5 mt-3">
                    {displayedTasks.filter(t => t.impact === 'Alto' && t.effort === 'Alto').map(t => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className={`w-full text-left truncate text-xs font-mono px-2 py-1.5 rounded border transition-all ${
                          selectedTask?.id === t.id
                            ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                            : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        🎯 {t.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quadrant 3: Tareas Simples */}
                <div className="border border-blue-500/10 bg-blue-500/[0.01] rounded-lg p-3 min-h-[160px] relative flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-blue-400 px-2 py-0.5 rounded bg-blue-500/10">
                      LOGROS DE APOYO
                    </span>
                    <p className="text-[10px] text-zinc-500 font-mono mt-1">Bajo Impacto / Bajo Esfuerzo</p>
                  </div>
                  <div className="space-y-1.5 mt-3">
                    {displayedTasks.filter(t => t.impact === 'Bajo' && t.effort === 'Bajo').map(t => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className={`w-full text-left truncate text-xs font-mono px-2 py-1.5 rounded border transition-all ${
                          selectedTask?.id === t.id
                            ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                            : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        ⚙ {t.title}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Quadrant 4: Deuda de Bajo Valor */}
                <div className="border border-zinc-700/35 bg-zinc-800/[0.01] rounded-lg p-3 min-h-[160px] relative flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-mono font-bold text-zinc-400 px-2 py-0.5 rounded bg-zinc-800/20">
                      MANTENIMIENTO
                    </span>
                    <p className="text-[10px] text-zinc-500 font-mono mt-1">Bajo Impacto / Alto Esfuerzo</p>
                  </div>
                  <div className="space-y-1.5 mt-3">
                    {displayedTasks.filter(t => t.impact === 'Bajo' && t.effort === 'Alto').map(t => (
                      <button
                        key={t.id}
                        onClick={() => setSelectedTask(t)}
                        className={`w-full text-left truncate text-xs font-mono px-2 py-1.5 rounded border transition-all ${
                          selectedTask?.id === t.id
                            ? 'bg-zinc-700/20 border-zinc-700/40 text-zinc-300'
                            : 'bg-zinc-900/50 border-zinc-800 text-zinc-400 hover:border-zinc-700'
                        }`}
                      >
                        ☕ {t.title}
                      </button>
                    ))}
                  </div>
                </div>

              </div>
            </div>

            {/* Selected Task Details with Secure Remediation Implementation Block */}
            <div className="lg:col-span-5">
              {selectedTask ? (
                <div className="bg-zinc-950 rounded-xl p-5 border border-zinc-850 h-full flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded uppercase ${
                        selectedTask.category === 'Seguridad' 
                          ? 'bg-red-500/10 text-red-400 border border-red-500/20' 
                          : selectedTask.category === 'Arquitectura'
                          ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          : 'bg-blue-500/10 text-blue-400 border border-blue-500/20'
                      }`}>
                        {selectedTask.category}
                      </span>
                      <span className="text-xs font-mono text-zinc-500">
                        Prioridad: <strong className="text-zinc-300">{selectedTask.priority}</strong>
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-zinc-100 font-mono leading-tight">
                      {selectedTask.title}
                    </h3>

                    <p className="text-xs text-zinc-400 leading-relaxed font-mono">
                      {selectedTask.description}
                    </p>

                    <div className="space-y-1">
                      <span className="text-[10px] text-zinc-500 font-mono uppercase font-bold block">
                        Solución y Código Sugerido:
                      </span>
                      <div className="relative bg-zinc-900 rounded-lg border border-zinc-800 p-3 max-h-[180px] overflow-auto font-mono text-[11px] leading-relaxed text-zinc-300">
                        <pre className="whitespace-pre-wrap">{selectedTask.remediation}</pre>
                        <button
                          onClick={() => copyToClipboard(selectedTask.remediation)}
                          className="absolute top-2 right-2 p-1.5 bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 rounded text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer"
                          title="Copiar código de mitigación"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Status Updater */}
                  <div className="pt-4 border-t border-zinc-800 flex items-center justify-between">
                    <span className="text-xs font-mono text-zinc-500">Estado de Hardening:</span>
                    <div className="flex gap-1 bg-zinc-900 p-0.5 rounded border border-zinc-800">
                      {(['pendiente', 'en-progreso', 'mitigado'] as const).map((status) => (
                        <button
                          key={status}
                          onClick={() => updateTaskStatus(selectedTask.id, status)}
                          className={`px-2 py-1 text-[10px] font-mono rounded capitalize transition-all cursor-pointer ${
                            selectedTask.status === status
                              ? status === 'mitigado'
                                ? 'bg-emerald-500/15 text-emerald-400 font-bold'
                                : status === 'en-progreso'
                                ? 'bg-amber-500/15 text-amber-400 font-bold'
                                : 'bg-zinc-800 text-zinc-300 font-bold'
                              : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {status === 'mitigado' ? 'Listo' : status === 'en-progreso' ? 'En Marcha' : 'Pendiente'}
                        </button>
                      ))}
                    </div>
                  </div>

                </div>
              ) : (
                <div className="h-full bg-zinc-950 rounded-xl p-5 border border-zinc-850 flex items-center justify-center text-zinc-600 text-xs font-mono">
                  Selecciona una recomendación de la matriz para ver su remediación.
                </div>
              )}
            </div>

          </div>
        )}

        {/* TAB 2: HARDENING PLAN / KANBAN */}
        {activeTab === 'kanban' && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            {/* Column: Pendientes */}
            <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-850 space-y-3">
              <div className="flex items-center justify-between font-mono pb-2 border-b border-zinc-850">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Tareas Pendientes</span>
                <span className="text-[10px] px-2 py-0.5 bg-zinc-900 text-zinc-500 rounded-full font-bold">
                  {displayedTasks.filter(t => t.status === 'pendiente').length}
                </span>
              </div>
              <div className="space-y-2 max-h-[400px] overflow-auto">
                {displayedTasks.filter(t => t.status === 'pendiente').map(t => (
                  <div key={t.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 hover:border-zinc-700 transition-all space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-[9px] font-mono text-zinc-500 truncate block">{t.category}</span>
                      <span className={`text-[8px] font-mono px-1.5 py-0.5 rounded ${
                        t.priority === 'Crítica' ? 'bg-red-500/10 text-red-400' : 'bg-amber-500/10 text-amber-400'
                      }`}>
                        {t.priority}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-200 font-mono leading-snug">{t.title}</p>
                    <div className="pt-2 flex justify-end">
                      <button
                        onClick={() => updateTaskStatus(t.id, 'en-progreso')}
                        className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                      >
                        Iniciar Tarea <ArrowUpRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Column: En Progreso */}
            <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-850 space-y-3">
              <div className="flex items-center justify-between font-mono pb-2 border-b border-zinc-850">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">En Ejecución</span>
                <span className="text-[10px] px-2 py-0.5 bg-zinc-900 text-zinc-500 rounded-full font-bold">
                  {displayedTasks.filter(t => t.status === 'en-progreso').length}
                </span>
              </div>
              <div className="space-y-2 max-h-[400px] overflow-auto">
                {displayedTasks.filter(t => t.status === 'en-progreso').map(t => (
                  <div key={t.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 hover:border-zinc-700 transition-all space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-[9px] font-mono text-zinc-500 block">{t.category}</span>
                      <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400">
                        {t.priority}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-200 font-mono leading-snug">{t.title}</p>
                    <div className="pt-2 flex justify-between items-center">
                      <button
                        onClick={() => updateTaskStatus(t.id, 'pendiente')}
                        className="text-[10px] font-mono text-zinc-500 hover:text-zinc-400 cursor-pointer"
                      >
                        « Volver
                      </button>
                      <button
                        onClick={() => updateTaskStatus(t.id, 'mitigado')}
                        className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer"
                      >
                        Mitigar <CheckCircle className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Column: Mitigados */}
            <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-850 space-y-3">
              <div className="flex items-center justify-between font-mono pb-2 border-b border-zinc-850">
                <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Mitigados (Hardened)</span>
                <span className="text-[10px] px-2 py-0.5 bg-zinc-900 text-zinc-500 rounded-full font-bold">
                  {displayedTasks.filter(t => t.status === 'mitigado').length}
                </span>
              </div>
              <div className="space-y-2 max-h-[400px] overflow-auto">
                {displayedTasks.filter(t => t.status === 'mitigado').map(t => (
                  <div key={t.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 hover:border-zinc-700 transition-all bg-emerald-500/[0.01] border-emerald-500/10 space-y-2">
                    <div className="flex justify-between items-start gap-2">
                      <span className="text-[9px] font-mono text-emerald-500 block">✓ Mitigado</span>
                    </div>
                    <p className="text-xs font-semibold text-zinc-400 font-mono line-through leading-snug">{t.title}</p>
                    <div className="pt-2 flex justify-start">
                      <button
                        onClick={() => updateTaskStatus(t.id, 'en-progreso')}
                        className="text-[10px] font-mono text-zinc-500 hover:text-zinc-400 cursor-pointer"
                      >
                        Reabrir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* TAB 3: RESPONSIBLE DISCLOSURE TEMPLATE GENERATOR */}
        {activeTab === 'advisory' && (
          <div className="space-y-4">
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm text-zinc-300 font-mono">
                <p className="font-semibold text-zinc-100">Protocolo de Divulgación Responsable (Responsible Disclosure):</p>
                <p className="text-xs text-zinc-400">
                  Como White Hat, es crucial reportar las debilidades de forma constructiva y confidencial a los mantenedores antes de publicar cualquier hallazgo. A continuación, se ha redactado automáticamente una plantilla formal basada en los problemas de calidad de código y fallas de seguridad analizados.
                </p>
              </div>
            </div>

            <div className="bg-zinc-950 p-5 rounded-xl border border-zinc-850 space-y-4 font-mono">
              <div className="space-y-2">
                <label className="text-[10px] text-zinc-500 uppercase font-bold block">Asunto del Correo:</label>
                <input
                  type="text"
                  value={advisorySubject}
                  onChange={(e) => setAdvisorySubject(e.target.value)}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-3 py-2 text-xs text-zinc-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-2 relative">
                <label className="text-[10px] text-zinc-500 uppercase font-bold block">Cuerpo del Mensaje (Editable):</label>
                <textarea
                  value={advisoryEmail}
                  onChange={(e) => setAdvisoryEmail(e.target.value)}
                  rows={14}
                  className="w-full bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-3 text-xs text-zinc-200 leading-relaxed focus:outline-none focus:ring-1 focus:ring-emerald-500 resize-none font-mono"
                />
                
                <button
                  onClick={() => copyToClipboard(advisoryEmail)}
                  className="absolute bottom-4 right-4 flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs rounded-lg transition-colors cursor-pointer shadow-lg"
                >
                  {copied ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Clipboard className="w-3.5 h-3.5" />
                      Copiar Reporte
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
