import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchRepoContext, getCachedAnalysis, parseGitHubUrl, setCachedAnalysis } from '../src/utils/github.ts';

const origin = 'https://api.github.com/repos/example/fixture';
const target = 'https://github.com/example/fixture';
const metadata = {stargazers_count: 12, forks_count: 3, open_issues_count: 2, language: 'TypeScript', description: 'Fixture for offline checks'};
const file = (text) => ({content: Buffer.from(text, 'utf8').toString('base64')});
const json = (body, status=200) => new Response(JSON.stringify(body), {status, headers:{'content-type':'application/json'}});
const endpoints = (overrides={}) => ({'':metadata,'/commits?per_page=1':[{sha:'fixture-sha-a'}],'/readme':file('A sample README'),'/contents/package.json':file('{"name":"fixture"}'),...overrides});

function mockGitHub(t, responses) {
  const calls=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    const href=String(url);
    assert.ok(href.startsWith(origin),'Fixture never makes real network requests');
    const path=href.slice(origin.length);
    calls.push({path, headers:new Headers(options?.headers)});
    assert.ok(Object.hasOwn(responses,path),`Unexpected fixture request: ${path}`);
    const body=responses[path];
    if(body instanceof Error) throw body;
    if(typeof body==='number') return json({},body);
    return json(body);
  });
  return calls;
}

test('identifies owner and repository for canonical GitHub URLs',()=>{
  assert.deepEqual(parseGitHubUrl('  https://github.com/example/fixture.git  '),{owner:'example',repo:'fixture'});
  assert.deepEqual(parseGitHubUrl(target+'/'),{owner:'example',repo:'fixture'});
  assert.deepEqual(parseGitHubUrl(target+'/tree/main'),{owner:'example',repo:'fixture'});
});

test('ordinary non-repository input returns null without fetching',async t=>{
  const fetch=t.mock.method(globalThis,'fetch',async()=>{throw new Error('Unexpected fetch');});
  assert.equal(parseGitHubUrl(''),null);
  assert.equal(await fetchRepoContext('not a repository'),null);
  assert.equal(fetch.mock.callCount(),0);
});

test('public repository context combines four requests and no Authorization', async t=>{
  const calls=mockGitHub(t,endpoints());
  assert.deepEqual(await fetchRepoContext(target), {
    sha:'fixture-sha-a',stars:12,forks:3,language:'TypeScript',description:metadata.description,
    openIssues:2,readme:'A sample README',packageJson:'{"name":"fixture"}',repoName:'example/fixture'
  });
  assert.deepEqual(calls.map(x=>x.path),['','/commits?per_page=1','/readme','/contents/package.json']);
  assert.ok(calls.every(x=>!x.headers.has('authorization')));
});

test('authenticated context uses only the synthetic test token with GitHub API',async t=>{
  const calls=mockGitHub(t,endpoints());
  assert.equal((await fetchRepoContext(target,'  synthetic-test-token  ')).repoName,'example/fixture');
  assert.ok(calls.every(x=>x.headers.get('authorization')==='token synthetic-test-token'));
});

for(const status of [401,403,404,429]) {
  test(`metadata HTTP ${status} returns null and skips secondary requests (current contract)`,async t=>{
    const calls=mockGitHub(t,{'':status});
    assert.equal(await fetchRepoContext(target),null);
    assert.equal(calls.length,1);
  });
}

test('optional context failures do not erase valid repository metadata',async t=>{
  mockGitHub(t,endpoints({'/commits?per_page=1':503,'/readme':new Error('fixture offline'),'/contents/package.json':404}));
  const result=await fetchRepoContext(target);
  assert.equal(result.sha,'unknown');
  assert.equal(result.readme,null);
  assert.equal(result.packageJson,null);
  assert.equal(result.stars,12);
});

test('README sampling has the documented length limit',async t=>{
  mockGitHub(t,endpoints({'/readme':file('a'.repeat(3001))}));
  const result=await fetchRepoContext(target);
  assert.equal(result.readme,'a'.repeat(3000)+'\n... [README TRUNCADO]');
});

test('cache requires a matching repository and SHA and replaces an older result',()=>{
  setCachedAnalysis('fixture/cache','SHA-1','first');
  assert.equal(getCachedAnalysis('fixture/cache','SHA-1'),'first');
  assert.equal(getCachedAnalysis('fixture/another','SHA-1'),null);
  assert.equal(getCachedAnalysis('fixture/cache','SHA-2'),null);
  setCachedAnalysis('fixture/cache','SHA-2','second');
  assert.equal(getCachedAnalysis('fixture/cache','SHA-1'),null);
  assert.equal(getCachedAnalysis('fixture/cache','SHA-2'),'second');
});
