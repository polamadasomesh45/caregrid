import {createHmac, timingSafeEqual, randomBytes} from 'node:crypto';
import {fail} from './core.js';

const lifetime = 8*60*60;
const roles = ['management','visitor'];

export function authentication(env, local=false) {
  const secret = env.SESSION_SECRET;
  const passwords = {management:env.MANAGEMENT_PASSWORD, visitor:env.NAVIGATION_PASSWORD};
  function configured() {
    if (!secret || secret.length < 32 || roles.some(r => (passwords[r]?.length || 0) < 12)
      || passwords.visitor === passwords.management)
      fail(503, 'Sign-in needs distinct passwords and a session secret. Check the server configuration.');
  }
  const sign = text => createHmac('sha256',secret).update(text).digest('hex');
  const equal = (a,b) => timingSafeEqual(Buffer.from(sign(a)),Buffer.from(sign(b)));
  function cookie(res, value, age) {
    res.setHeader('Set-Cookie', 'caregrid=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age='
      + age + (local ? '' : '; Secure'));
  }
  function login(res, {role,username,password}) {
    configured();
    if (!roles.includes(role) || username !== role || typeof password !== 'string'
        || !equal(password, passwords[role])) fail(401, 'Check your username, password and sign-in page.');
    const ticket = [role, Date.now()+lifetime*1000, randomBytes(16).toString('hex')].join('.');
    cookie(res, ticket+'.'+sign(ticket), lifetime);
    return {role};
  }
  function session(req) {
    const value = req.headers.cookie?.match(/(?:^|;\s*)caregrid=([^;]+)/)?.[1];
    if (!value) return null;
    configured();
    const [role,expiry,nonce,mac,...extra] = value.split('.');
    if (!roles.includes(role) || !mac || extra.length || !(Number(expiry)>Date.now())) return null;
    return equal(sign([role,expiry,nonce].join('.')),mac) ? role : null;
  }
  return {login,session,logout: res => { cookie(res,'',0); return {success:true}; }};
}
