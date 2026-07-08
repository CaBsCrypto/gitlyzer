import { FileText, Shield, Lock, AlertCircle, Server, Code2, BarChart3, Zap } from 'lucide-react';

export const MODES = [
  { id: '--full', label: 'Reporte Completo', icon: FileText, desc: 'Análisis exhaustivo de todas las áreas' },
  { id: '--security', label: 'Solo Seguridad', icon: Shield, desc: 'Foco en vulnerabilidades y OWASP' },
  { id: '--threat-model', label: 'Modelado de Amenazas', icon: Lock, desc: 'Límites de confianza (Trust Boundaries) y vectores STRIDE' },
  { id: '--whitehat-advisory', label: 'Aviso Hacker Ético', icon: AlertCircle, desc: 'Responsible Disclosure listo para reportar a la empresa' },
  { id: '--devops-infra', label: 'DevOps e Infraestructura', icon: Server, desc: 'Docker, CI/CD, dependencias y variables de entorno' },
  { id: '--code-quality', label: 'Calidad de Código', icon: Code2, desc: 'Deuda técnica, arquitectura y legibilidad' },
  { id: '--market', label: 'Mercado y Producto', icon: BarChart3, desc: 'Casos de uso, competidores y monetización' },
  { id: '--quick', label: 'Resumen Ejecutivo', icon: Zap, desc: 'Síntesis rápida en 5 puntos clave' },
];
