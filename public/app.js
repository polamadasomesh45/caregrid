import {navigation} from './navigation.js';
import {management} from './management.js';

const $ = selector => document.querySelector(selector);
const role = document.body.dataset.role;
const form = $('#signin');
let refresh;
async function api(action, data) {
  const response = await fetch('/api/'+action, data === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
  });
  const body = await response.json();
  if (!response.ok) {
    if ([401,403].includes(response.status) && !$('#portal').hidden) location.reload();
    throw Error(body.detail || 'Please try again.');
  }
  return body;
}
function notice(message='', error=false) {
  $('#notice').textContent = message;
  $('#notice').className = error ? 'error' : '';
}
async function busy(button, task) {
  if (button.disabled) return;
  button.disabled = true;
  notice();
  try { await task(); }
  catch (err) { notice(err.message, true); }
  finally { button.disabled = false; }
}
async function show() {
  form.reset();
  $('#entry').hidden = true;
  $('#portal').hidden = $('#tools').hidden = false;
  const mount = role === 'management' ? management : navigation;
  refresh = mount({$, api, busy, notice, view:$('#view')});
  await busy($('#refresh'),refresh);
}
form.onsubmit = async e => {
  e.preventDefault();
  const button = form.querySelector('button');
  button.disabled = true;
  $('#feedback').textContent = '';
  try {
    await api('login', {role,...Object.fromEntries(new FormData(form))});
    await show();
  } catch (err) { $('#feedback').textContent = err.message; }
  finally { button.disabled = false; }
};
$('#logout').onclick = e => busy(e.currentTarget,async () => {
  await api('logout',{});
  location.reload();
});
$('#refresh').onclick = e => busy(e.currentTarget,refresh);
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
try {
  if ((await api('session')).role === role) await show();
} catch { $('#feedback').textContent = 'Could not reach Caregrid. Check the connection and try again.'; }

// A different tab may have signed out or switched accounts.
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || $('#portal').hidden) return;
  try {
    if ((await api('session')).role !== role) location.reload();
  } catch { notice('Could not check the session. Refresh to try again.',true); }
});
