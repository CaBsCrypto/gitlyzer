import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReportMetrics } from '../src/components/RepoMetricsVisualization';

test('missing report has no metrics',()=>{
  assert.equal(parseReportMetrics(null),null);
  assert.equal(parseReportMetrics(''),null);
});

test('explicit report scores and severity counts reach the charts',()=>{
  const result=parseReportMetrics('Score general: 8/10\nCALIDAD DE CÓDIGO: 7/10\nLegibilidad: 9\nModularidad: 8\nConsistencia: 6\nCobertura tests: 80%\nDocumentación: 5\nCríticas: 1\nAltas: 2\nMedias: 3\nBajas: 4');
  assert.deepEqual(result,{generalScore:8,qualityScore:7,legibilidad:9,modularidad:8,consistencia:6,coberturaTests:8,documentacion:5,criticas:1,altas:2,medias:3,bajas:4});
});
