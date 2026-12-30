import {execute, fail} from './core.js';

// Commit only if the state we read is still current. Otherwise recompute
// against the new state, so simultaneous requests cannot spend stock twice.
export async function operate(store, action, input) {
  for (let attempt=0; attempt<8; attempt++) {
    const prior = await store.read();
    const {result, next, events} = execute(action, input, prior);
    if (!events.length || await store.commit(prior, next, events)) return result;
  }
  fail(409, 'Hospital data changed. Please try again.');
}

const commitScript = `
  if (redis.call('GET', KEYS[1]) or '') ~= ARGV[1] then return 0 end
  for i = 3, #ARGV do redis.call('RPUSH', KEYS[2], ARGV[i]) end
  redis.call('SET', KEYS[1], ARGV[2])
  return 1
`;

export function redisStore(env) {
  const url = env.UPSTASH_REDIS_REST_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN;
  const key = '{caregrid}:state:v1';
  async function command(args) {
    if (!url?.startsWith('https://') || !token) fail(503, 'Shared storage is not configured.');
    const res = await fetch(url, {method:'POST', signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer ' + token, 'Content-Type':'application/json'},
      body:JSON.stringify(args)});
    if (!res.ok) throw Error('Storage unavailable');
    const data = await res.json();
    if (data.error || !('result' in data)) throw Error('Storage command failed');
    return data.result;
  }
  return {
    read: () => command(['GET', key]),
    commit: async (prior, next, events) => (await command([
      'EVAL', commitScript, 2, key, '{caregrid}:events:v1', prior || '', next,
      ...events.map(e => JSON.stringify(e))
    ])) === 1
  };
}
