import {createServer} from 'node:http';
import {readFileSync, writeFileSync, renameSync, existsSync} from 'node:fs';
import {join, extname} from 'node:path';
import {handler} from '../server/http.js';

export function fileStore(path) {
  const data = () => existsSync(path) ? JSON.parse(readFileSync(path,'utf8')) : {state:null, log:[]};
  return {
    read: () => data().state,
    commit(prior, next, events) {
      const {state, log} = data();
      if (state !== prior) return false;
      writeFileSync(path+'.tmp', JSON.stringify({state:next, log:log.concat(events)}),{mode:0o600});
      renameSync(path+'.tmp',path);
      return true;
    }
  };
}
export function localServer(store,env) {
  const api = handler(store, env, true);
  const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml'};
  return createServer((req,res) => {
    const path = new URL(req.url,'http://localhost').pathname;
    if (path.startsWith('/api/')) return api(req,res);
    const file = path === '/' ? 'index.html' : path.slice(1);
    if (/^[a-z.-]+$/.test(file) && types[extname(file)] && existsSync(join('public',file))) {
      res.setHeader('Content-Type',types[extname(file)]+'; charset=utf-8');
      return res.end(readFileSync(join('public',file)));
    }
    res.writeHead(404).end();
  });
}
