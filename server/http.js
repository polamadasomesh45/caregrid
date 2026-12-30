import {authentication} from './auth.js';
import {operate} from './storage.js';
import {fail} from './core.js';

const access = new Map([
  ['GET departments','both'], ['GET edges','both'], ['POST route','visitor'],
  ['GET dashboard','management'], ['GET equipment','management'], ['GET requests','management'],
  ['POST requests','management'], ['POST allocate-next','management'],
  ['POST corridor','management'], ['GET dsa','management']
]);

async function input(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') fail(403,'Use this site to submit the form.');
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') fail(415,'JSON required.');
  if (Number(req.headers['content-length']) > 4096) fail(413,'Request too large.');
  let body = req.body;
  if (body === undefined) {
    let raw = '';
    for await (const part of req) {
      raw += part;
      if (raw.length > 4096) fail(413,'Request too large.');
    }
    body = raw;
  }
  if (typeof body === 'string' || Buffer.isBuffer(body)) {
    try { body = JSON.parse(body || '{}'); } catch { fail(400,'Invalid JSON.'); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) fail(400,'Expected an object.');
  return body;
}

export function handler(store, env, local=false) {
  const auth = authentication(env,local);
  async function dispatch(req,res) {
    const path = new URL(req.url, 'http://localhost').pathname.split('/').pop();
    const operation = req.method+' '+path;
    if (operation === 'GET health') return {status:'ok', application:'CAREGRID'};
    const data = req.method === 'POST' ? await input(req) : {};
    if (operation === 'POST login') return auth.login(res, data);
    if (operation === 'POST logout') return auth.logout(res);
    const role = auth.session(req);
    if (operation === 'GET session') return {role};
    if (!role) fail(401, 'Sign in to continue.');
    const allowed = access.get(operation);
    if (!allowed) fail(404, 'Unknown operation.');
    if (allowed !== 'both' && role !== allowed) fail(403,'This account cannot perform that action.');
    return operate(store, operation === 'POST requests' ? 'create' : path, data);
  }
  return async (req,res) => {
    res.setHeader('Content-Type','application/json; charset=utf-8');
    res.setHeader('Cache-Control','private, no-store');
    try { res.end(JSON.stringify(await dispatch(req,res))); }
    catch (err) {
      res.statusCode = err.status || 500;
      res.end(JSON.stringify({detail:err.status ? err.message : 'Could not access hospital data. Check the storage connection.'}));
    }
  };
}
