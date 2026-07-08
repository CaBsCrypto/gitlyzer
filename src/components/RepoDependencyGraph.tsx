import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Network, AlertTriangle, ShieldAlert, Settings2, ZoomIn, ZoomOut, RefreshCw, Layers, CheckCircle2, Info, ChevronRight, Minimize2, Maximize2 } from 'lucide-react';

interface FileData {
  path: string;
  content: string;
}

interface RepoDependencyGraphProps {
  files: FileData[];
  repoName: string;
}

interface GraphNode extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  type: 'project' | 'source' | 'internal-library' | 'external-package' | 'unknown';
  size: number;
  riskScore: number; // 0 to 100
  riskReasons: string[];
  isCircular: boolean;
  folder?: string;
  details?: string;
}

interface GraphLink extends d3.SimulationLinkDatum<GraphNode> {
  source: string | GraphNode;
  target: string | GraphNode;
  type: 'import' | 'dependency' | 'dev-dependency';
  isCircular: boolean;
}

export default function RepoDependencyGraph({ files, repoName }: RepoDependencyGraphProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [links, setLinks] = useState<GraphLink[]>([]);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [circularPaths, setCircularPaths] = useState<string[][]>([]);
  const [highRiskNodes, setHighRiskNodes] = useState<GraphNode[]>([]);
  
  // Controls state
  const [filterType, setFilterType] = useState<'all' | 'source' | 'external'>('all');
  const [chargeStrength, setChargeStrength] = useState<number>(-120);
  const [linkDistance, setLinkDistance] = useState<number>(60);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [dimensions, setDimensions] = useState({ width: 600, height: 400 });

  // Update dimensions with ResizeObserver
  useEffect(() => {
    if (!containerRef.current) return;
    
    const resizeObserver = new ResizeObserver((entries) => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({
          width: Math.max(width, 300),
          height: Math.max(height || (isFullscreen ? 550 : 380), 300)
        });
      }
    });
    
    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, [isFullscreen]);

  // Extract nodes and links from files
  useEffect(() => {
    if (!files || files.length === 0) {
      // Fallback/educational model if no files are analyzed yet
      generateDemoGraph();
      return;
    }

    const nodeMap = new Map<string, GraphNode>();
    const linkList: GraphLink[] = [];

    // Root Project node
    const rootId = repoName || 'mi-proyecto';
    nodeMap.set(rootId, {
      id: rootId,
      label: rootId,
      type: 'project',
      size: 20,
      riskScore: 10,
      riskReasons: [],
      isCircular: false,
      folder: '/',
      details: 'Nodo central del repositorio analizado.'
    });

    // Heuristics for resolving relative internal paths
    const resolveInternalPath = (importerPath: string, importString: string): string | null => {
      if (!importString.startsWith('.') && !importString.startsWith('@/')) return null;
      
      const importerParts = importerPath.split('/');
      importerParts.pop(); // remove file name
      
      let resolvedParts = [...importerParts];
      const importParts = importString.split('/');
      
      for (const part of importParts) {
        if (part === '.') {
          continue;
        } else if (part === '..') {
          resolvedParts.pop();
        } else if (part === '@') {
          resolvedParts = []; // assume root relative
        } else {
          resolvedParts.push(part);
        }
      }
      
      const targetBase = resolvedParts.join('/');
      
      // Try to find the closest match in existing files
      for (const f of files) {
        const fNoExt = f.path.replace(/\.[^/.]+$/, "");
        if (fNoExt === targetBase || f.path === targetBase) {
          return f.path;
        }
      }
      
      // Fallback to absolute looking path
      return targetBase;
    };

    // First Pass: Create nodes for all analyzed files
    files.forEach(f => {
      const parts = f.path.split('/');
      const fileName = parts[parts.length - 1];
      const folder = parts.length > 1 ? parts.slice(0, -1).join('/') : '/';
      
      let type: 'source' | 'internal-library' = 'source';
      if (f.path.includes('config') || f.path.includes('setup') || f.path.includes('drizzle') || f.path.includes('tailwind')) {
        type = 'internal-library';
      }

      // Check risk factors in source code
      const riskReasons: string[] = [];
      let riskScore = 15;
      
      if (f.content.includes('process.env') || f.content.includes('import.meta.env')) {
        riskScore += 15;
        riskReasons.push('Utiliza variables de entorno (Límite de confianza)');
      }
      if (f.content.includes('API_KEY') || f.content.includes('apiKey') || f.content.includes('SECRET') || f.content.includes('PASSWORD') || f.content.includes('token')) {
        riskScore += 25;
        riskReasons.push('Manejo de credenciales / Secretos sensibles');
      }
      if (f.content.includes('fetch(') || f.content.includes('axios') || f.content.includes('http')) {
        riskScore += 10;
        riskReasons.push('Realiza consultas de red externas (Egress Network)');
      }
      if (f.content.includes('eval(') || f.content.includes('exec(') || f.content.includes('child_process') || f.content.includes('dangerouslySetInnerHTML')) {
        riskScore += 35;
        riskReasons.push('Riesgo de ejecución remota de código (RCE) / XSS');
      }

      nodeMap.set(f.path, {
        id: f.path,
        label: fileName,
        type: type,
        size: 14 + (riskScore / 10),
        riskScore: Math.min(riskScore, 100),
        riskReasons,
        isCircular: false,
        folder,
        details: `Archivo de código fuente de tamaño ${f.content.length} caracteres.`
      });

      // Link root to each file by default (weak gravitational dependency)
      linkList.push({
        source: rootId,
        target: f.path,
        type: 'dependency',
        isCircular: false
      });
    });

    // Second Pass: Parse package.json dependencies & file imports
    files.forEach(f => {
      // 1. NPM package.json Parsing
      if (f.path.endsWith('package.json')) {
        try {
          const pkg = JSON.parse(f.content);
          const allDeps = {
            ...(pkg.dependencies || {}),
            ...(pkg.devDependencies || {})
          };
          
          Object.keys(allDeps).forEach(depName => {
            const isDev = pkg.devDependencies && depName in pkg.devDependencies;
            
            // Highlight packages with historic vulnerabilities or sensitive capabilities
            const riskReasons: string[] = [];
            let riskScore = 10;
            
            const vulnerableLibs = ['axios', 'lodash', 'express', 'node-fetch', 'tar', 'minimist'];
            const cryptAndSecure = ['crypto', 'bcrypt', 'jsonwebtoken', 'dotenv', 'helmet', 'cors'];
            
            if (vulnerableLibs.includes(depName)) {
              riskScore += 25;
              riskReasons.push(`Librería común con vulnerabilidades históricas recurrentes`);
            }
            if (cryptAndSecure.includes(depName)) {
              riskScore += 20;
              riskReasons.push('Librería de Criptografía / Seguridad Crítica');
            }
            if (depName.includes('scrap') || depName.includes('puppeteer') || depName.includes('cheerio')) {
              riskScore += 15;
              riskReasons.push('Herramienta de scraping/automatización (Alto tráfico/IP blocking)');
            }

            if (!nodeMap.has(depName)) {
              nodeMap.set(depName, {
                id: depName,
                label: depName,
                type: 'external-package',
                size: 12,
                riskScore,
                riskReasons,
                isCircular: false,
                folder: 'node_modules',
                details: `Paquete externo de npm instalado en versión: ${allDeps[depName]}`
              });
            }

            linkList.push({
              source: f.path,
              target: depName,
              type: isDev ? 'dev-dependency' : 'dependency',
              isCircular: false
            });
          });
        } catch (e) {
          console.warn('Falla parsing package.json', e);
        }
      }

      // 2. Python requirements.txt Parsing
      if (f.path.includes('requirements.txt')) {
        const lines = f.content.split('\n');
        lines.forEach(line => {
          const clean = line.trim().split('==')[0].split('>=')[0].trim();
          if (clean && !clean.startsWith('#')) {
            if (!nodeMap.has(clean)) {
              nodeMap.set(clean, {
                id: clean,
                label: clean,
                type: 'external-package',
                size: 12,
                riskScore: 10,
                riskReasons: [],
                isCircular: false,
                folder: 'Python Environment',
                details: 'Paquete de Python listado en requirements.txt.'
              });
            }
            linkList.push({
              source: f.path,
              target: clean,
              type: 'dependency',
              isCircular: false
            });
          }
        });
      }

      // 3. Source file import extractor (JS/TS ESM & CommonJS, plus Python imports)
      const jsImportRegex = /import\s+[\s\S]*?from\s+['"]([^'"]+)['"]/g;
      const jsRequireRegex = /(?:const|let|var)\s+\w+\s*=\s*require\s*\(\s*['"]([^'"]+)['"]\s*\)/g;
      const pyImportRegex = /^\s*(?:import|from)\s+([a-zA-Z0-9_.-]+)/gm;

      let match;
      
      // ES Modules imports
      if (f.path.match(/\.(ts|tsx|js|jsx)$/)) {
        while ((match = jsImportRegex.exec(f.content)) !== null) {
          const importStr = match[1];
          handleJsImport(f.path, importStr);
        }
        // CommonJS require
        while ((match = jsRequireRegex.exec(f.content)) !== null) {
          const importStr = match[1];
          handleJsImport(f.path, importStr);
        }
      } else if (f.path.match(/\.py$/)) {
        while ((match = pyImportRegex.exec(f.content)) !== null) {
          const importStr = match[1].split('.')[0]; // Main package name
          if (importStr !== 'import' && importStr !== 'from') {
            handlePythonImport(f.path, importStr);
          }
        }
      }
    });

    function handleJsImport(importer: string, targetImport: string) {
      if (targetImport.startsWith('.') || targetImport.startsWith('@/')) {
        // Internal import
        const resolved = resolveInternalPath(importer, targetImport);
        if (resolved && nodeMap.has(resolved)) {
          linkList.push({
            source: importer,
            target: resolved,
            type: 'import',
            isCircular: false
          });
        }
      } else {
        // External import (standard library or npm package)
        const baseNpmPackage = targetImport.split('/')[0];
        // Only link if it's already a declared node (or add it)
        if (!nodeMap.has(baseNpmPackage)) {
          // Add default node
          nodeMap.set(baseNpmPackage, {
            id: baseNpmPackage,
            label: baseNpmPackage,
            type: 'external-package',
            size: 11,
            riskScore: 10,
            riskReasons: [],
            isCircular: false,
            folder: 'node_modules',
            details: `Dependencia de módulo de JavaScript: ${baseNpmPackage}`
          });
        }
        linkList.push({
          source: importer,
          target: baseNpmPackage,
          type: 'import',
          isCircular: false
        });
      }
    }

    function handlePythonImport(importer: string, targetImport: string) {
      const standardPyLibs = ['sys', 'os', 'json', 'time', 'datetime', 'math', 're', 'random', 'hashlib', 'urllib', 'subprocess'];
      const isStd = standardPyLibs.includes(targetImport);
      
      if (!nodeMap.has(targetImport)) {
        nodeMap.set(targetImport, {
          id: targetImport,
          label: targetImport,
          type: isStd ? 'internal-library' : 'external-package',
          size: 11,
          riskScore: isStd ? 5 : 12,
          riskReasons: isStd ? ['Librería estándar de Python (Acceso a sistema)'] : [],
          isCircular: false,
          folder: isStd ? 'Python Standard Library' : 'site-packages',
          details: `Librería cargada por scripts de Python.`
        });
      }
      linkList.push({
        source: importer,
        target: targetImport,
        type: 'import',
        isCircular: false
      });
    }

    // Resolve node lists and link structures
    const finalNodes = Array.from(nodeMap.values());
    
    // Cycle detection algorithm (DFS for cycle finding)
    const adjList = new Map<string, string[]>();
    finalNodes.forEach(n => adjList.set(n.id, []));
    linkList.forEach(l => {
      const srcId = typeof l.source === 'string' ? l.source : (l.source as any).id;
      const tgtId = typeof l.target === 'string' ? l.target : (l.target as any).id;
      if (adjList.has(srcId) && adjList.has(tgtId)) {
        adjList.get(srcId)!.push(tgtId);
      }
    });

    const cycles: string[][] = [];
    const visited = new Set<string>();
    const recStack = new Set<string>();
    const path: string[] = [];

    function findCyclesDFS(u: string) {
      visited.add(u);
      recStack.add(u);
      path.push(u);

      const neighbors = adjList.get(u) || [];
      for (const v of neighbors) {
        if (!recStack.has(v)) {
          if (!visited.has(v)) {
            findCyclesDFS(v);
          }
        } else {
          // Cycle found! Extract the cyclic sequence
          const cycleStartIdx = path.indexOf(v);
          if (cycleStartIdx !== -1) {
            const cycle = path.slice(cycleStartIdx);
            cycle.push(v); // close cycle path
            
            // Only add if it's a direct or indirect cycle (length > 1) and not already mapped
            if (cycle.length > 2) {
              const cycleKey = [...cycle].sort().join('-');
              if (!cycles.some(c => [...c].sort().join('-') === cycleKey)) {
                cycles.push(cycle);
              }
            }
          }
        }
      }

      recStack.delete(u);
      path.pop();
    }

    finalNodes.forEach(n => {
      if (!visited.has(n.id)) {
        findCyclesDFS(n.id);
      }
    });

    // Mark cyclic nodes and links
    cycles.forEach(cPath => {
      for (let i = 0; i < cPath.length - 1; i++) {
        const u = cPath[i];
        const v = cPath[i + 1];
        
        const node = finalNodes.find(n => n.id === u);
        if (node) {
          node.isCircular = true;
          if (!node.riskReasons.includes('Participa en una cadena de importación circular')) {
            node.riskReasons.push('Participa en una cadena de importación circular (Riesgo de falla de compilación)');
            node.riskScore = Math.min(node.riskScore + 20, 100);
          }
        }

        const link = linkList.find(l => {
          const s = typeof l.source === 'string' ? l.source : (l.source as any).id;
          const t = typeof l.target === 'string' ? l.target : (l.target as any).id;
          return s === u && t === v;
        });
        if (link) {
          link.isCircular = true;
        }
      }
    });

    // Populate state lists
    setCircularPaths(cycles);
    setNodes(finalNodes);
    setLinks(linkList);
    setHighRiskNodes(finalNodes.filter(n => n.riskScore >= 40).sort((a, b) => b.riskScore - a.riskScore));
    if (finalNodes.length > 0) {
      setSelectedNode(finalNodes.find(n => n.type === 'source') || finalNodes[0]);
    }

  }, [files, repoName]);

  // Demo Fallback / educational model
  const generateDemoGraph = () => {
    const rootId = 'demo-supermercados-api';
    const demoNodes: GraphNode[] = [
      { id: rootId, label: 'supermercados-api', type: 'project', size: 22, riskScore: 10, riskReasons: [], isCircular: false, folder: '/', details: 'Proyecto base para integraciones de catálogos chilenos.' },
      { id: 'server.ts', label: 'server.ts', type: 'source', size: 18, riskScore: 50, riskReasons: ['Utiliza variables de entorno (Límite de confianza)', 'Manejo de credenciales / Secretos sensibles', 'Riesgo de ejecución remota de código (RCE) / XSS'], isCircular: true, folder: '/', details: 'Punto de entrada de Express que inicializa las APIs y las proxies.' },
      { id: 'src/parsers/lider.ts', label: 'lider.ts', type: 'source', size: 16, riskScore: 35, riskReasons: ['Realiza consultas de red externas (Egress Network)'], isCircular: false, folder: 'src/parsers', details: 'Parser de web-scraping para catálogo de Líder.' },
      { id: 'src/parsers/jumbo.ts', label: 'jumbo.ts', type: 'source', size: 16, riskScore: 35, riskReasons: ['Realiza consultas de red externas (Egress Network)'], isCircular: false, folder: 'src/parsers', details: 'Parser de web-scraping para catálogo de Jumbo.' },
      { id: 'src/db/client.ts', label: 'client.ts', type: 'source', size: 15, riskScore: 40, riskReasons: ['Manejo de credenciales / Secretos sensibles'], isCircular: true, folder: 'src/db', details: 'Cliente e inicializador de base de datos Drizzle / Cloud SQL.' },
      { id: 'src/services/api.ts', label: 'api.ts', type: 'source', size: 14, riskScore: 15, riskReasons: [], isCircular: true, folder: 'src/services', details: 'Servicio de orquestación interno.' },
      { id: 'express', label: 'express', type: 'external-package', size: 12, riskScore: 35, riskReasons: ['Librería común con vulnerabilidades históricas recurrentes'], isCircular: false, folder: 'node_modules', details: 'Framework web para Node.js.' },
      { id: 'dotenv', label: 'dotenv', type: 'external-package', size: 12, riskScore: 30, riskReasons: ['Librería de Criptografía / Seguridad Crítica'], isCircular: false, folder: 'node_modules', details: 'Cargador de variables de entorno.' },
      { id: '@google/genai', label: '@google/genai', type: 'external-package', size: 12, riskScore: 15, riskReasons: [], isCircular: false, folder: 'node_modules', details: 'Google Gemini SDK para Inteligencia Artificial.' },
    ];

    const demoLinks: GraphLink[] = [
      { source: rootId, target: 'server.ts', type: 'dependency', isCircular: false },
      { source: 'server.ts', target: 'express', type: 'import', isCircular: false },
      { source: 'server.ts', target: 'dotenv', type: 'import', isCircular: false },
      { source: 'server.ts', target: 'src/services/api.ts', type: 'import', isCircular: true },
      { source: 'src/services/api.ts', target: 'src/db/client.ts', type: 'import', isCircular: true },
      { source: 'src/db/client.ts', target: 'server.ts', type: 'import', isCircular: true }, // circular link
      { source: 'src/services/api.ts', target: 'src/parsers/lider.ts', type: 'import', isCircular: false },
      { source: 'src/services/api.ts', target: 'src/parsers/jumbo.ts', type: 'import', isCircular: false },
      { source: 'src/parsers/lider.ts', target: '@google/genai', type: 'import', isCircular: false },
    ];

    // Mark nodes participating in the cycle (server.ts -> api.ts -> client.ts -> server.ts)
    const cyclicNodeIds = ['server.ts', 'src/services/api.ts', 'src/db/client.ts'];
    demoNodes.forEach(n => {
      if (cyclicNodeIds.includes(n.id)) {
        n.isCircular = true;
        n.riskReasons.push('Participa en una cadena de importación circular (Riesgo de falla de compilación)');
        n.riskScore = Math.min(n.riskScore + 20, 100);
      }
    });

    demoLinks.forEach(l => {
      const s = typeof l.source === 'string' ? l.source : (l.source as any).id;
      const t = typeof l.target === 'string' ? l.target : (l.target as any).id;
      if (cyclicNodeIds.includes(s) && cyclicNodeIds.includes(t)) {
        l.isCircular = true;
      }
    });

    setCircularPaths([['server.ts', 'src/services/api.ts', 'src/db/client.ts', 'server.ts']]);
    setNodes(demoNodes);
    setLinks(demoLinks);
    setHighRiskNodes(demoNodes.filter(n => n.riskScore >= 40).sort((a, b) => b.riskScore - a.riskScore));
    setSelectedNode(demoNodes[1]);
  };

  // Render force-directed D3 simulation
  useEffect(() => {
    if (nodes.length === 0 || !svgRef.current) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const { width, height } = dimensions;

    // Filter nodes based on state selection
    let filteredNodes = [...nodes];
    if (filterType === 'source') {
      filteredNodes = nodes.filter(n => n.type === 'source' || n.type === 'project' || n.type === 'internal-library');
    } else if (filterType === 'external') {
      filteredNodes = nodes.filter(n => n.type === 'external-package' || n.type === 'project');
    }

    const filteredNodeIds = new Set(filteredNodes.map(n => n.id));
    const filteredLinks = links.filter(l => {
      const sourceId = typeof l.source === 'string' ? l.source : (l.source as any).id;
      const targetId = typeof l.target === 'string' ? l.target : (l.target as any).id;
      return filteredNodeIds.has(sourceId) && filteredNodeIds.has(targetId);
    });

    // Deep copy for simulation stability
    const simNodes = filteredNodes.map(n => ({ ...n }));
    const simLinks = filteredLinks.map(l => {
      const sourceId = typeof l.source === 'string' ? l.source : (l.source as any).id;
      const targetId = typeof l.target === 'string' ? l.target : (l.target as any).id;
      return {
        ...l,
        source: sourceId,
        target: targetId
      };
    });

    // Zoom container
    const g = svg.append('g').attr('class', 'zoom-container');

    const zoomBehavior = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 3])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoomBehavior);

    // Arrow markers for links direction
    const setupArrowMarker = (id: string, color: string) => {
      svg.append('defs').append('marker')
        .attr('id', id)
        .attr('viewBox', '0 -5 10 10')
        .attr('refX', 20)
        .attr('refY', 0)
        .attr('markerWidth', 5)
        .attr('markerHeight', 5)
        .attr('orient', 'auto')
        .append('path')
        .attr('d', 'M0,-5L10,0L0,5')
        .attr('fill', color);
    };

    setupArrowMarker('arrow-default', '#52525b');
    setupArrowMarker('arrow-circular', '#f43f5e');
    setupArrowMarker('arrow-dev', '#3b82f6');

    // Force Simulation configuration
    const simulation = d3.forceSimulation(simNodes as any)
      .force('link', d3.forceLink(simLinks).id((d: any) => d.id).distance(linkDistance))
      .force('charge', d3.forceManyBody().strength(chargeStrength))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius((d: any) => d.size + 10));

    // Links group
    const link = g.append('g')
      .attr('class', 'links')
      .selectAll('line')
      .data(simLinks)
      .enter()
      .append('line')
      .attr('stroke', (d: any) => d.isCircular ? '#f43f5e' : d.type === 'dev-dependency' ? '#3b82f6' : '#27272a')
      .attr('stroke-opacity', 0.6)
      .attr('stroke-width', (d: any) => d.isCircular ? 2 : d.type === 'dependency' ? 1.5 : 1)
      .attr('stroke-dasharray', (d: any) => d.type === 'dev-dependency' ? '4,4' : 'none')
      .attr('marker-end', (d: any) => d.isCircular ? 'url(#arrow-circular)' : d.type === 'dev-dependency' ? 'url(#arrow-dev)' : 'url(#arrow-default)');

    // Nodes group
    const node = g.append('g')
      .attr('class', 'nodes')
      .selectAll('g')
      .data(simNodes)
      .enter()
      .append('g')
      .call(d3.drag<any, any>()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended)
      )
      .on('click', (event, d: any) => {
        const originalNode = nodes.find(n => n.id === d.id);
        if (originalNode) {
          setSelectedNode(originalNode);
        }
      })
      .on('mouseover', function(event, d: any) {
        // Highlight neighbors
        const neighborIds = new Set<string>();
        neighborIds.add(d.id);
        simLinks.forEach((l: any) => {
          if (l.source.id === d.id) neighborIds.add(l.target.id);
          if (l.target.id === d.id) neighborIds.add(l.source.id);
        });

        node.style('opacity', (n: any) => neighborIds.has(n.id) ? 1 : 0.15);
        link.style('opacity', (l: any) => (l.source.id === d.id || l.target.id === d.id) ? 1 : 0.05);
      })
      .on('mouseout', function() {
        node.style('opacity', 1);
        link.style('opacity', 0.6);
      });

    // Draw node shapes
    node.append('circle')
      .attr('r', (d: any) => d.size)
      .attr('fill', (d: any) => {
        if (d.type === 'project') return '#10b981'; // emerald
        if (d.isCircular) return '#f43f5e'; // crimson warning
        if (d.type === 'source') return '#e11d48'; // rose
        if (d.type === 'internal-library') return '#f59e0b'; // amber
        if (d.type === 'external-package') return '#3b82f6'; // blue
        return '#71717a'; // zinc
      })
      .attr('stroke', (d: any) => {
        if (d.riskScore >= 50) return '#ea580c'; // dangerous neon
        return '#18181b';
      })
      .attr('stroke-width', (d: any) => d.riskScore >= 50 ? 2 : 1)
      .attr('cursor', 'pointer');

    // Circular warning ring for cycles
    node.filter((d: any) => d.isCircular)
      .append('circle')
      .attr('r', (d: any) => d.size + 4)
      .attr('fill', 'none')
      .attr('stroke', '#f43f5e')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '3,3');

    // Text labels
    node.append('text')
      .attr('dx', (d: any) => d.size + 5)
      .attr('dy', '.31em')
      .text((d: any) => d.label)
      .attr('fill', '#e4e4e7')
      .attr('font-size', '10px')
      .attr('font-family', 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace')
      .attr('pointer-events', 'none');

    // Run simulation tick
    simulation.on('tick', () => {
      link
        .attr('x1', (d: any) => d.source.x)
        .attr('y1', (d: any) => d.source.y)
        .attr('x2', (d: any) => d.target.x)
        .attr('y2', (d: any) => d.target.y);

      node
        .attr('transform', (d: any) => `translate(${d.x},${d.y})`);
    });

    // Drag helper functions
    function dragstarted(event: any, d: any) {
      if (!event.active) simulation.alphaTarget(0.3).restart();
      d.fx = d.x;
      d.fy = d.y;
    }

    function dragged(event: any, d: any) {
      d.fx = event.x;
      d.fy = event.y;
    }

    function dragended(event: any, d: any) {
      if (!event.active) simulation.alphaTarget(0);
      d.fx = null;
      d.fy = null;
    }

    // Reset zoom helper
    const handleReset = () => {
      svg.transition().duration(750).call(
        zoomBehavior.transform,
        d3.zoomIdentity
      );
    };

    // Store helper
    (svgRef.current as any).resetZoom = handleReset;

    return () => {
      simulation.stop();
    };
  }, [nodes, links, filterType, chargeStrength, linkDistance, dimensions]);

  const triggerResetZoom = () => {
    if (svgRef.current && (svgRef.current as any).resetZoom) {
      (svgRef.current as any).resetZoom();
    }
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden mt-6 shadow-xl">
      
      {/* Dynamic Graph Header */}
      <div className="p-5 border-b border-zinc-800 bg-zinc-950/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Network className="w-5 h-5 text-emerald-400 animate-pulse" />
            <h2 className="text-base font-bold text-zinc-100 font-mono tracking-tight uppercase">
              Grafo de Dependencias Interactivo D3
            </h2>
          </div>
          <p className="text-xs text-zinc-500 font-mono mt-0.5">
            MODELADO DE CADENAS DE RIESGO, IMPORTACIONES CIRCULARES Y CONEXIONES DE INFRAESTRUCTURA
          </p>
        </div>

        {/* Action Controls toolbar */}
        <div className="flex flex-wrap items-center gap-2 bg-zinc-950 p-1.5 rounded-lg border border-zinc-800 self-stretch md:self-auto">
          {/* Zoom Actions */}
          <button
            onClick={triggerResetZoom}
            className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-emerald-400 transition-colors cursor-pointer"
            title="Centrar Grafo"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <span className="text-zinc-800 font-mono">|</span>

          {/* Type Filter Select */}
          <div className="flex gap-1">
            {(['all', 'source', 'external'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setFilterType(t)}
                className={`px-2.5 py-1 text-[10px] font-mono font-medium rounded transition-all cursor-pointer ${
                  filterType === t ? 'bg-zinc-800 text-emerald-400 font-bold' : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {t === 'all' ? 'Todo' : t === 'source' ? 'Código' : 'NPM/Libs'}
              </button>
            ))}
          </div>

          <span className="text-zinc-800 font-mono">|</span>

          {/* Fullscreen Toggle */}
          <button
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1.5 hover:bg-zinc-800 rounded text-zinc-400 hover:text-emerald-400 transition-colors cursor-pointer"
            title="Alternar Pantalla Completa"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Main Graph Panel Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 border-b border-zinc-800">
        
        {/* Interactive D3 SVG Stage */}
        <div 
          ref={containerRef}
          className={`lg:col-span-8 bg-zinc-950 relative overflow-hidden transition-all duration-300 ${
            isFullscreen ? 'h-[550px]' : 'h-[380px]'
          }`}
        >
          {/* Background Technical Grid Mesh */}
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#1f293708_1px,transparent_1px),linear-gradient(to_bottom,#1f293708_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none" />
          
          <svg 
            ref={svgRef}
            width={dimensions.width}
            height={dimensions.height}
            className="w-full h-full block"
          />

          {/* Quick Stats Overlays */}
          <div className="absolute bottom-4 left-4 p-3 bg-zinc-900/90 border border-zinc-800/80 rounded-lg font-mono text-[10px] text-zinc-400 space-y-1 backdrop-blur-sm pointer-events-none">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
              <span>Proyecto Raíz: {repoName || 'Manual/Pega'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
              <span>Código Fuente ({nodes.filter(n => n.type === 'source').length})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
              <span>Servicios / Config ({nodes.filter(n => n.type === 'internal-library').length})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
              <span>NPM / Paquetes Externos ({nodes.filter(n => n.type === 'external-package').length})</span>
            </div>
          </div>

          <div className="absolute top-4 left-4 flex gap-1.5">
            {circularPaths.length > 0 && (
              <span className="px-2 py-1 bg-red-950/80 border border-red-500/30 rounded-md font-mono text-[10px] text-red-400 font-bold flex items-center gap-1 backdrop-blur-sm">
                <AlertTriangle className="w-3.5 h-3.5" />
                {circularPaths.length} Ciclo(s) Crítico(s) Detectado(s)
              </span>
            )}
            {highRiskNodes.length > 0 && (
              <span className="px-2 py-1 bg-amber-950/80 border border-amber-500/30 rounded-md font-mono text-[10px] text-amber-400 font-bold flex items-center gap-1 backdrop-blur-sm">
                <ShieldAlert className="w-3.5 h-3.5" />
                {highRiskNodes.length} Nodos de Alto Riesgo
              </span>
            )}
          </div>
        </div>

        {/* Inspector Sidebar Panel */}
        <div className="lg:col-span-4 bg-zinc-900 p-5 flex flex-col justify-between max-h-[380px] lg:max-h-[550px] overflow-auto border-t lg:border-t-0 lg:border-l border-zinc-800">
          {selectedNode ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-zinc-800 pb-3">
                <div className="space-y-0.5">
                  <span className={`text-[9px] font-bold font-mono px-1.5 py-0.5 rounded uppercase ${
                    selectedNode.type === 'project' 
                      ? 'bg-emerald-500/15 text-emerald-400' 
                      : selectedNode.type === 'source'
                      ? 'bg-rose-500/15 text-rose-400'
                      : selectedNode.type === 'internal-library'
                      ? 'bg-amber-500/15 text-amber-400'
                      : 'bg-blue-500/15 text-blue-400'
                  }`}>
                    {selectedNode.type === 'project' ? 'Proyecto' : selectedNode.type === 'source' ? 'Código Fuente' : selectedNode.type === 'internal-library' ? 'Config / DB' : 'Librería NPM'}
                  </span>
                  <h3 className="text-sm font-bold text-zinc-100 font-mono truncate max-w-[200px]" title={selectedNode.id}>
                    {selectedNode.label}
                  </h3>
                </div>

                {/* Cyber Risk Badge */}
                <div className="text-right">
                  <div className={`text-xs font-bold font-mono px-2 py-1 rounded border ${
                    selectedNode.riskScore >= 60
                      ? 'bg-red-500/10 border-red-500/30 text-red-400'
                      : selectedNode.riskScore >= 35
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      : 'bg-zinc-850 border-zinc-800 text-zinc-400'
                  }`}>
                    Score: {selectedNode.riskScore}
                  </div>
                  <span className="text-[8px] text-zinc-500 font-mono">Nivel de Exposición</span>
                </div>
              </div>

              {/* Node Metadata & Capabilities */}
              <div className="space-y-3 font-mono text-xs">
                <div>
                  <span className="text-[10px] text-zinc-500 uppercase block font-bold">Ubicación / Carpeta:</span>
                  <span className="text-zinc-300 break-all">{selectedNode.folder || '/'}</span>
                </div>

                <div>
                  <span className="text-[10px] text-zinc-500 uppercase block font-bold">Detalle / Documentación:</span>
                  <p className="text-zinc-400 leading-normal mt-0.5">{selectedNode.details}</p>
                </div>

                {/* Audit Risks checklist */}
                {selectedNode.riskReasons.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] text-rose-400 uppercase font-bold flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Hallazgos de Auditoría:
                    </span>
                    <ul className="space-y-1 text-zinc-400 pl-1">
                      {selectedNode.riskReasons.map((reason, idx) => (
                        <li key={idx} className="flex items-start gap-1.5 leading-snug text-[11px]">
                          <span className="text-rose-500 shrink-0">•</span>
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Connected inputs/outputs heuristics */}
                <div className="pt-2 border-t border-zinc-800/80">
                  <span className="text-[10px] text-zinc-500 uppercase block font-bold">Conexiones Directas:</span>
                  <p className="text-[11px] text-zinc-400 leading-normal mt-0.5">
                    Este nodo interactúa con <strong>{links.filter(l => {
                      const s = typeof l.source === 'string' ? l.source : (l.source as any).id;
                      const t = typeof l.target === 'string' ? l.target : (l.target as any).id;
                      return s === selectedNode.id || t === selectedNode.id;
                    }).length}</strong> módulos adyacentes en el grafo de topología.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-500 space-y-2">
              <Info className="w-8 h-8 text-zinc-700" />
              <p className="text-xs font-mono leading-relaxed">
                Selecciona cualquier nodo del mapa D3 para auditar sus vectores de riesgo, circularidades, dependencias y justificación de arquitectura.
              </p>
            </div>
          )}

          {/* Quick Adjustments controls sliders */}
          <div className="pt-4 border-t border-zinc-800 mt-4 space-y-3 font-mono">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-500 uppercase font-bold">Controles de Física:</span>
              <Settings2 className="w-3.5 h-3.5 text-zinc-500" />
            </div>

            <div className="grid grid-cols-2 gap-3 text-[10px]">
              <div className="space-y-1">
                <span className="text-zinc-500">Repulsión: {chargeStrength}</span>
                <input
                  type="range"
                  min="-250"
                  max="-50"
                  value={chargeStrength}
                  onChange={(e) => setChargeStrength(Number(e.target.value))}
                  className="w-full accent-emerald-500 h-1 bg-zinc-950 rounded-lg cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <span className="text-zinc-500">Separación: {linkDistance}px</span>
                <input
                  type="range"
                  min="40"
                  max="130"
                  value={linkDistance}
                  onChange={(e) => setLinkDistance(Number(e.target.value))}
                  className="w-full accent-emerald-500 h-1 bg-zinc-950 rounded-lg cursor-pointer"
                />
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Cyber Cycles Diagnostic Section */}
      {circularPaths.length > 0 && (
        <div className="p-4 bg-red-950/20 border-t border-zinc-800 space-y-2">
          <div className="flex items-center gap-1.5 text-red-400 font-mono text-xs font-bold uppercase">
            <AlertTriangle className="w-4 h-4" />
            Diagnóstico de Circularidad (Riesgo de Bloqueo de Módulos):
          </div>
          <div className="space-y-2">
            {circularPaths.map((path, idx) => (
              <div key={idx} className="bg-zinc-950/80 border border-red-900/30 rounded-lg p-2.5 font-mono text-[11px] leading-relaxed text-zinc-300 flex items-start gap-2">
                <span className="text-red-500 font-bold mt-0.5">⚠️</span>
                <div>
                  <span className="text-red-400 font-bold">Ciclo #{idx + 1}:</span>{' '}
                  {path.map((p, pIdx) => (
                    <span key={pIdx}>
                      <span className={circularNodeClass(p)}>{p.split('/').pop()}</span>
                      {pIdx < path.length - 1 && <ChevronRight className="w-3 h-3 inline mx-1 text-zinc-600" />}
                    </span>
                  ))}
                  <p className="text-[10px] text-zinc-500 mt-1">
                    <strong>Impacto técnico:</strong> La importación cíclica causa problemas de inicialización parcial en Node.js, donde uno de los módulos puede recibir un objeto vacío (<code>undefined</code> o vacío parcial) durante el arranque de la app.
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );

  function circularNodeClass(name: string) {
    if (name.endsWith('.ts') || name.endsWith('.tsx') || name.endsWith('.js')) {
      return 'text-rose-400 font-bold underline decoration-dotted decoration-red-500';
    }
    return 'text-zinc-300';
  }
}
