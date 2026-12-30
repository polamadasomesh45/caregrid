import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {handler} from '../server/http.js';
import {fileStore,localServer} from '../scripts/local.js';
import {redisStore} from '../server/storage.js';

const env={SESSION_SECRET:'x'.repeat(40),MANAGEMENT_PASSWORD:'test-only-management',NAVIGATION_PASSWORD:'test-only-navigation'};
function client(handle) {
  return async (action,cookie='',body,method=body?'POST':'GET')=>{
    const req={url:'/api/'+action, method, headers:{cookie,'content-type':'application/json'},body};
    const result={status:200};
    const res={statusCode:200,setHeader(k,v){result[k]=v;},end(data){
      result.body=JSON.parse(data);
      result.status=this.statusCode;
    }};
    await handle(req,res);
    return result;
  };
}

test('Authentication, role restrictions, signed sessions and persistence', async t=>{
  const dir=mkdtempSync(join(tmpdir(),'caregrid-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'data.json');
  const api=client(handler(fileStore(path),env));
  const login=(role,password)=>api('login','',{role,username:role,password});
  assert.equal((await api('health')).body.status,'ok');
  assert.equal((await api('dashboard')).status,401);
  assert.equal((await login('visitor',env.MANAGEMENT_PASSWORD)).status,401);
  const staff=await login('management',env.MANAGEMENT_PASSWORD);
  assert.match(staff['Set-Cookie'],/HttpOnly; SameSite=Strict; Max-Age=28800; Secure/);
  const m=staff['Set-Cookie'].split(';')[0];
  const v=(await login('visitor',env.NAVIGATION_PASSWORD))['Set-Cookie'].split(';')[0];
  assert.equal((await api('session',m)).body.role,'management');
  assert.equal((await api('equipment',v.replace('visitor','management'))).status,401);
  for(const key of ['requests','equipment','dashboard','dsa']) assert.equal((await api(key,v)).status,403);
  for(const key of ['requests','allocate-next','corridor']) assert.equal((await api(key,v,{})).status,403);
  assert.equal((await api('route',m,{})).status,403);
  for(const role of [v,m]) for(const key of ['departments','edges']) assert.equal((await api(key,role)).status,200);
  assert.equal((await api('requests',m,{department:'ICU',equipment_id:3,quantity:2,priority:'High'})).status,200);
  assert.equal((await api('allocate-next',m,{})).body.allocated,2);
  const reopen=client(handler(fileStore(path),env));
  assert.equal((await reopen('dashboard',m)).body.available_equipment,61);
  assert.equal((await reopen('corridor',m,{source:'Reception',target:'Main Entrance',blocked:true})).status,200);
  assert.equal((await api('route',v,{start:'Main Entrance',destination:'ICU'})).body.found,false);
  assert.match((await api('logout',m,{}))['Set-Cookie'],/Max-Age=0/);
});
test('Missing deployment configuration fails closed',async()=>{
  const api=client(handler(redisStore({}),{}));
  assert.equal((await api('login','',{role:'visitor',username:'visitor',password:'test'})).status,503);
  await assert.rejects(redisStore({}).read(),{status:503});
});
test('Local server serves two sign-ins and keeps server files private',()=>{
  const server=localServer({},env);
  function get(url){
    const r={status:200,setHeader(){},writeHead(status){this.status=status;return this;},end(body){this.data=body?.toString();}};
    server.emit('request',{url,method:'GET'},r);
    return r;
  }
  assert.match(get('/').data,/data-role="visitor"/);
  assert.match(get('/equipment.html').data,/data-role="management"/);
  assert.equal(get('/app.js').status,200);
  assert.equal(get('/server/core.wasm').status,404);
  assert.equal(get('/.local-data.json').status,404);
});

test('Deployment bridge reads and conditionally writes shared state via REST', async t=>{
  let state=null;
  const log=[];
  const envWithStore={...env,UPSTASH_REDIS_REST_URL:'https://example.invalid',UPSTASH_REDIS_REST_TOKEN:'test'};
  t.mock.method(globalThis,'fetch',async (url,opts)=>{
    assert.equal(url,envWithStore.UPSTASH_REDIS_REST_URL);
    assert.equal(opts.headers.Authorization,'Bearer test');
    const cmd=JSON.parse(opts.body);
    if(cmd[0]==='GET') return Response.json({result:state});
    assert.equal(cmd[0],'EVAL');
    assert.equal(cmd[2],2);
    assert.equal(cmd[5],state||'');
    state=cmd[6];
    log.push(...cmd.slice(7).map(e=>JSON.parse(e)));
    return Response.json({result:1});
  });
  const api=client(handler(redisStore(envWithStore),envWithStore));
  const v=await api('login','',{role:'visitor',username:'visitor',password:env.NAVIGATION_PASSWORD});
  const cookie=v['Set-Cookie'].split(';')[0];
  const route=await api('route',cookie,{start:'Main Entrance',destination:'Cardiology'});
  assert.equal(route.body.distance,75);
  assert.equal(log.length,2);
  assert.match(log[1].message,/Route calculated/);
  assert.equal((await api('edges',cookie)).body.length,15);
  assert.equal(log.length,2);
});
