# 🔍 Gitlyzer — GitHub Repo Analyst

> AI-powered analysis of any GitHub repository: code quality, security posture and market potential.

<p>
<img alt="React" src="https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black">
<img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white">
<img alt="Gemini" src="https://img.shields.io/badge/Gemini-8E75B2?style=flat-square&logo=googlegemini&logoColor=white">
<img alt="D3" src="https://img.shields.io/badge/D3.js-F9A03C?style=flat-square&logo=d3dotjs&logoColor=white">
<img alt="Vite" src="https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white">
</p>

**[→ Live](https://gitlyzer-opal.vercel.app)**

## What it does

Point it at a repository and it returns a structured read of three things most tools keep separate:

- **Code quality** — structure, conventions, maintainability signals
- **Security** — exposed patterns and risk surface
- **Market potential** — what the project is actually for, and whether anyone needs it

Results are rendered as interactive charts (D3 + Recharts) rather than a wall of text.

## Stack

React 19 · TypeScript · Vite · Tailwind · Google Gemini (`@google/genai`) · D3 · Recharts · Express

## Run it

```bash
npm install
cp .env.example .env      # add your Gemini API key
npm run dev
```

## Revisión técnica

- [Mapa de flujos, hallazgos y recomendaciones](docs/AUDITORIA.md)
- [Pruebas y protocolo de validación](docs/VALIDACION.md)

La revisión trabaja con datos de prueba y no requiere credenciales. No uses una
clave real ni un repositorio privado para ejecutar los casos de auditoría.
