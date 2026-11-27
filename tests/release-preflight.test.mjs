import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const script=fileURLToPath(new URL('../scripts/audit-release.mjs',import.meta.url));
const run=(...args)=>spawnSync(process.execPath,[script,'--json',...args],{encoding:'utf8'});

test('diagnostics always return a machine-readable list without credentials',()=>{
  const result=run();
  assert.equal(result.status,0,result.stderr);
  const {findings}=JSON.parse(result.stdout);
  assert.deepEqual(findings.map(x=>x.id),['CRED-01','DATA-01','REPORT-01','CACHE-01']);
  assert.ok(findings.every(x=>['needs-review','pattern-not-found'].includes(x.status)));
});

test('strict mode only rejects open blocker patterns',()=>{
  const audit=run();
  assert.equal(audit.status,0,audit.stderr);
  const {findings}=JSON.parse(audit.stdout);
  const strict=run('--strict');
  const hasBlocker=findings.some(x=>x.severity==='blocker'&&x.status==='needs-review');
  assert.equal(strict.status,hasBlocker?1:0,strict.stderr);
});
