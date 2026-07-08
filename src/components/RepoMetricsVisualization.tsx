import React from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Bar,
  Cell
} from 'recharts';
import { Shield, Sparkles, AlertTriangle, CheckCircle, BarChart2 } from 'lucide-react';

interface AnalysisMetrics {
  generalScore: number;
  qualityScore: number;
  legibilidad: number;
  modularidad: number;
  consistencia: number;
  coberturaTests: number;
  documentacion: number;
  criticas: number;
  altas: number;
  medias: number;
  bajas: number;
}

interface RepoMetricsVisualizationProps {
  reportText: string;
}

export const parseReportMetrics = (text: string | null): AnalysisMetrics | null => {
  if (!text) return null;
  
  try {
    // Regex matches for exact lines in format or similar
    let generalScore = 0;
    const generalMatch = text.match(/Score general:\s*\[?(\d+)/i) || text.match(/Score general:\s*(\d+)/i);
    if (generalMatch) {
      generalScore = parseInt(generalMatch[1], 10);
    } else {
      const altMatch = text.match(/Score general:.*?(\d+)\/10/i);
      if (altMatch) generalScore = parseInt(altMatch[1], 10);
    }

    let qualityScore = 0;
    const qualMatch = text.match(/CALIDAD DE CÓDIGO.*?\[?(\d+)/i) || text.match(/CALIDAD DE CÓDIGO.*?(\d+)\/10/i);
    if (qualMatch) {
      qualityScore = parseInt(qualMatch[1], 10);
    }

    let legibilidad = 0;
    const legMatch = text.match(/Legibilidad:\s*\[?(\d+)/i) || text.match(/Legibilidad:.*?(\d+)\/10/i);
    if (legMatch) legibilidad = parseInt(legMatch[1], 10);

    let modularidad = 0;
    const modMatch = text.match(/Modularidad:\s*\[?(\d+)/i) || text.match(/Modularidad:.*?(\d+)\/10/i);
    if (modMatch) modularidad = parseInt(modMatch[1], 10);

    let consistencia = 0;
    const conMatch = text.match(/Consistencia:\s*\[?(\d+)/i) || text.match(/Consistencia:.*?(\d+)\/10/i);
    if (conMatch) consistencia = parseInt(conMatch[1], 10);

    let coberturaTests = 0;
    const cobMatch = text.match(/Cobertura tests:\s*\[?(\d+)/i) || text.match(/Cobertura.*?(\d+)/i);
    if (cobMatch) {
      coberturaTests = parseInt(cobMatch[1], 10);
    }

    let documentacion = 0;
    const docMatch = text.match(/Documentación:\s*\[?(\d+)/i) || text.match(/Documentación:.*?(\d+)\/10/i) || text.match(/Documentacion:.*?(\d+)/i);
    if (docMatch) documentacion = parseInt(docMatch[1], 10);

    let criticas = 0;
    const critMatch = text.match(/Críticas:\s*\[?(\d+)/i) || text.match(/🔴\s*Críticas:\s*(\d+)/i) || text.match(/🔴\s*Críticas\s*.*?(\d+)/i) || text.match(/Críticas:\s*(\d+)/i);
    if (critMatch) {
      criticas = parseInt(critMatch[1], 10);
    } else {
      // Look for lines like "🔴 Críticas: 1 vulnerabilidades" or similar
      const rawMatch = text.match(/🔴\s*.*?(\d+)\s*vulnerabilidad/i);
      if (rawMatch) criticas = parseInt(rawMatch[1], 10);
    }

    let altas = 0;
    const altSecMatch = text.match(/Altas:\s*\[?(\d+)/i) || text.match(/🟠\s*Altas:\s*(\d+)/i) || text.match(/🟠\s*Altas\s*.*?(\d+)/i) || text.match(/Altas:\s*(\d+)/i);
    if (altSecMatch) {
      altas = parseInt(altSecMatch[1], 10);
    } else {
      const rawMatch = text.match(/🟠\s*.*?(\d+)\s*vulnerabilidad/i);
      if (rawMatch) altas = parseInt(rawMatch[1], 10);
    }

    let medias = 0;
    const medSecMatch = text.match(/Medias:\s*\[?(\d+)/i) || text.match(/🟡\s*Medias:\s*(\d+)/i) || text.match(/🟡\s*Medias\s*.*?(\d+)/i) || text.match(/Medias:\s*(\d+)/i);
    if (medSecMatch) {
      medias = parseInt(medSecMatch[1], 10);
    } else {
      const rawMatch = text.match(/🟡\s*.*?(\d+)\s*vulnerabilidad/i);
      if (rawMatch) medias = parseInt(rawMatch[1], 10);
    }

    let bajas = 0;
    const bajSecMatch = text.match(/Bajas:\s*\[?(\d+)/i) || text.match(/🟢\s*Bajas:\s*(\d+)/i) || text.match(/🟢\s*Bajas\s*.*?(\d+)/i) || text.match(/Bajas:\s*(\d+)/i);
    if (bajSecMatch) {
      bajas = parseInt(bajSecMatch[1], 10);
    } else {
      const rawMatch = text.match(/🟢\s*.*?(\d+)\s*vulnerabilidad/i);
      if (rawMatch) bajas = parseInt(rawMatch[1], 10);
    }

    // Secondary parsing helper: Search anywhere if everything is 0
    if (!generalScore && !qualityScore && !legibilidad && !modularidad && !consistencia && !documentacion) {
      const keywords: Record<string, RegExp> = {
        generalScore: /Score general.*?(\d+)/i,
        qualityScore: /Calidad de código.*?(\d+)/i,
        legibilidad: /Legibilidad.*?(\d+)/i,
        modularidad: /Modularidad.*?(\d+)/i,
        consistencia: /Consistencia.*?(\d+)/i,
        documentacion: /Documentación.*?(\d+)/i,
        criticas: /(🔴|Críticas|Criticas).*?(\d+)/i,
        altas: /(🟠|Altas|Alta).*?(\d+)/i,
        medias: /(🟡|Medias|Media).*?(\d+)/i,
        bajas: /(🟢|Bajas|Baja).*?(\d+)/i,
      };
      
      const parsed: any = {};
      Object.entries(keywords).forEach(([key, reg]) => {
        const m = text.match(reg);
        if (m) {
          const val = m[2] ? parseInt(m[2], 10) : parseInt(m[1], 10);
          parsed[key] = isNaN(val) ? 0 : val;
        } else {
          parsed[key] = 0;
        }
      });
      
      const testMatch = text.match(/Cobertura tests:.*?(\d+)/i);
      parsed.coberturaTests = testMatch ? parseInt(testMatch[1], 10) : 0;
      
      // Sanity checks: limit score values to max 10
      const scoreKeys = ['generalScore', 'qualityScore', 'legibilidad', 'modularidad', 'consistencia', 'documentacion'];
      scoreKeys.forEach(k => {
        if (parsed[k] > 10) {
          parsed[k] = Math.round(parsed[k] / 10); // if it parsed something like 80% as 80, scale it down to 8
        }
        if (parsed[k] === 0 || isNaN(parsed[k])) {
          parsed[k] = 6; // default fallback middle value
        }
      });
      if (parsed.generalScore === 6 && parsed.qualityScore !== 6) parsed.generalScore = parsed.qualityScore;
      
      return parsed as AnalysisMetrics;
    }

    // Normalize test coverage from percentage (e.g. 75%) to 0-10 scale
    let normalizedTests = coberturaTests;
    if (coberturaTests > 10) {
      normalizedTests = Math.round(coberturaTests / 10);
    }

    return {
      generalScore: generalScore || qualityScore || 7,
      qualityScore: qualityScore || generalScore || 7,
      legibilidad: legibilidad || 7,
      modularidad: modularidad || 7,
      consistencia: consistencia || 7,
      coberturaTests: normalizedTests || 0,
      documentacion: documentacion || 6,
      criticas: criticas || 0,
      altas: altas || 0,
      medias: medias || 0,
      bajas: bajas || 0,
    };
  } catch (e) {
    console.error("Error parsing metrics:", e);
    return null;
  }
};

export default function RepoMetricsVisualization({ reportText }: RepoMetricsVisualizationProps) {
  const metrics = parseReportMetrics(reportText);

  if (!metrics) {
    return null;
  }

  // Radar chart data for Quality Dimensions
  const radarData = [
    { name: 'Legibilidad', score: metrics.legibilidad, fullMark: 10 },
    { name: 'Modularidad', score: metrics.modularidad, fullMark: 10 },
    { name: 'Consistencia', score: metrics.consistencia, fullMark: 10 },
    { name: 'Cobertura', score: metrics.coberturaTests, fullMark: 10 },
    { name: 'Documentación', score: metrics.documentacion, fullMark: 10 },
  ];

  // Bar chart data for Vulnerability Levels
  const barData = [
    { name: 'Crítica 🔴', count: metrics.criticas, color: '#ef4444' },
    { name: 'Alta 🟠', count: metrics.altas, color: '#f97316' },
    { name: 'Media 🟡', count: metrics.medias, color: '#eab308' },
    { name: 'Baja 🟢', count: metrics.bajas, color: '#22c55e' },
  ];

  const totalVulnerabilities = metrics.criticas + metrics.altas + metrics.medias + metrics.bajas;

  // Rating and color calculation
  const getScoreColor = (score: number) => {
    if (score >= 8) return 'text-emerald-400 border-emerald-500/20 bg-emerald-500/10';
    if (score >= 6) return 'text-amber-400 border-amber-500/20 bg-amber-500/10';
    return 'text-red-400 border-red-500/20 bg-red-500/10';
  };

  const getScoreLabel = (score: number) => {
    if (score >= 8) return 'Excelente / Maduro';
    if (score >= 6) return 'Aceptable / Con deuda técnica';
    return 'Alerta / Crítico';
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Overview Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Score General Card */}
        <div className="p-5 bg-zinc-950 border border-zinc-850 rounded-xl flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs text-zinc-500 font-mono tracking-wider uppercase">Score General</span>
            <div className="text-2xl font-bold text-zinc-100 font-mono">
              {metrics.generalScore} <span className="text-zinc-600 text-lg">/10</span>
            </div>
            <p className="text-[10px] text-zinc-400 font-mono">
              {getScoreLabel(metrics.generalScore)}
            </p>
          </div>
          <div className={`w-14 h-14 rounded-full border flex flex-col items-center justify-center font-mono font-bold text-lg ${getScoreColor(metrics.generalScore)}`}>
            {metrics.generalScore >= 8 ? 'A' : metrics.generalScore >= 6 ? 'B' : 'F'}
          </div>
        </div>

        {/* Calidad de Código Card */}
        <div className="p-5 bg-zinc-950 border border-zinc-850 rounded-xl flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs text-zinc-500 font-mono tracking-wider uppercase">Calidad de Código</span>
            <div className="text-2xl font-bold text-zinc-100 font-mono">
              {metrics.qualityScore} <span className="text-zinc-600 text-lg">/10</span>
            </div>
            <p className="text-[10px] text-zinc-400 font-mono">Arquitectura & Estilo</p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400">
            <Sparkles className="w-6 h-6" />
          </div>
        </div>

        {/* Vulnerabilidades Card */}
        <div className="p-5 bg-zinc-950 border border-zinc-850 rounded-xl flex items-center justify-between">
          <div className="space-y-1">
            <span className="text-xs text-zinc-500 font-mono tracking-wider uppercase">Vulnerabilidades Detectadas</span>
            <div className="text-2xl font-bold text-zinc-100 font-mono">
              {totalVulnerabilities} <span className="text-zinc-600 text-xs">VULNS</span>
            </div>
            <p className="font-mono text-[10px] text-zinc-400">
              {metrics.criticas > 0 ? '🔴 Requiere acción inmediata' : '🟢 Nivel de riesgo aceptable'}
            </p>
          </div>
          <div className={`w-12 h-12 rounded-xl border flex items-center justify-center ${totalVulnerabilities > 0 ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'}`}>
            {totalVulnerabilities > 0 ? (
              <AlertTriangle className="w-6 h-6" />
            ) : (
              <CheckCircle className="w-6 h-6" />
            )}
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Quality Dimension radar */}
        <div className="p-5 bg-zinc-950 border border-zinc-850 rounded-xl">
          <div className="flex items-center gap-2 mb-4">
            <BarChart2 className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-zinc-100 font-mono uppercase tracking-wider">Dimensiones de Calidad</h3>
          </div>
          <div className="h-64 flex items-center justify-center font-mono text-xs">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                <PolarGrid stroke="#27272a" />
                <PolarAngleAxis dataKey="name" stroke="#a1a1aa" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                <PolarRadiusAxis angle={30} domain={[0, 10]} stroke="#3f3f46" tick={{ fill: '#71717a' }} />
                <Radar
                  name="Calidad"
                  dataKey="score"
                  stroke="#10b981"
                  fill="#10b981"
                  fillOpacity={0.15}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', color: '#f4f4f5', borderRadius: '8px' }} 
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Vulnerabilities bar chart */}
        <div className="p-5 bg-zinc-950 border border-zinc-850 rounded-xl">
          <div className="flex items-center gap-2 mb-4">
            <Shield className="w-4 h-4 text-red-400" />
            <h3 className="text-sm font-semibold text-zinc-100 font-mono uppercase tracking-wider">Gravedad de Vulnerabilidades</h3>
          </div>
          <div className="h-64 flex items-center justify-center font-mono text-xs">
            {totalVulnerabilities === 0 ? (
              <div className="text-center text-zinc-500 space-y-2 py-10">
                <CheckCircle className="w-12 h-12 text-emerald-500/20 mx-auto" />
                <p className="text-xs">No se detectaron fallas de seguridad evidentes.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                  <XAxis dataKey="name" stroke="#a1a1aa" tick={{ fill: '#a1a1aa', fontSize: 10 }} />
                  <YAxis stroke="#a1a1aa" tick={{ fill: '#a1a1aa', fontSize: 10 }} allowDecimals={false} />
                  <Tooltip 
                    cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                    contentStyle={{ backgroundColor: '#09090b', borderColor: '#27272a', color: '#f4f4f5', borderRadius: '8px' }} 
                  />
                  <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]}>
                    {barData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
