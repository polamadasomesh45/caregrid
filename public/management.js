import {options} from './options.js';

function table(labels, rows) {
  return `<div class="scroll"><table><thead><tr>${labels.map(x=>'<th>'+x+'</th>').join('')}</tr></thead>
    <tbody>${rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
}
function dashboard(data) {
  const stats = [
    ['Departments', data.departments],['Available equipment',data.available_equipment],
    ['Pending requests',data.pending_requests],['Completed allocations',data.completed_allocations],
    ['Blocked corridors',data.blocked_corridors],['Navigation requests',data.navigation_requests]
  ];
  return `<section class="stats">${stats.map(([label,num])=>`<div>${label}<strong>${num}</strong></div>`).join('')}</section>
    <div class="columns"><section><h2>Equipment availability</h2>
    ${data.equipment.map(e=>`<div class="meter"><div class="heading">${e.name}<small>${e.available} of ${e.total}</small></div>
      <progress max="${e.total}" value="${e.available}" aria-label="${e.name}"></progress></div>`).join('')}</section>
    <section><h2>Recent activity</h2><ul>${data.events.map(e=>'<li>'+e.message+'</li>').join('')}</ul></section></div>`;
}

export function management({$,api,busy,notice,view}) {
  const pages = ['Dashboard','Equipment requests','Corridors','DSA demonstration'];
  const nav = $('nav');
  nav.hidden=false;
  nav.innerHTML=pages.map(name=>'<button>'+name+'</button>').join('');
  let page=0, version=0;
  function switchPage(index) {
    page=index;
    Array.from(nav.children).forEach((button,i)=>button.setAttribute('aria-pressed',i===page));
  }
  Array.from(nav.children).forEach((btn,i)=>btn.onclick=()=>{
    switchPage(i);
    view.innerHTML='';
    busy(btn,refresh);
  });
  switchPage(0);

  async function requests(current) {
    const [rooms,items,queue] = await Promise.all(['departments','equipment','requests'].map(key=>api(key)));
    if (current!==version) return;
    if (!$('#order')) {
      view.innerHTML = `<section><h2>Create equipment request</h2><form id="order" class="row">
        <label>Department<select name="department">${options(rooms.map(d=>d.name),'Emergency')}</select></label>
        <label>Equipment<select name="equipment_id">${items.map(e=>`<option value="${e.id}">${e.name}</option>`).join('')}</select></label>
        <label>Quantity<input name="quantity" type="number" min="1" max="2147483647" required value="1"></label>
        <label>Priority<select name="priority">${options(['Critical','High','Medium','Low'],'High')}</select></label>
        <button class="primary">Create request</button></form></section>
        <section><div class="heading"><h2>Equipment availability</h2>
        <button id="allocate" class="primary">Allocate next request</button></div><div id="inventory"></div></section>
        <section><h2>Requests</h2><div id="queue"></div></section>`;
      $('#order').onsubmit=e=>{
        e.preventDefault();
        const data=Object.fromEntries(new FormData(e.target));
        data.quantity=Number(data.quantity);
        data.equipment_id=Number(data.equipment_id);
        busy($('#order button'),async()=>{
          await api('requests',data);
          notice('Equipment request created.');
          await refresh();
        });
      };
      $('#allocate').onclick=e=>busy(e.currentTarget,async()=>{
        const result=await api('allocate-next',{});
        notice(result.message);
        await refresh();
      });
    }
    $('#inventory').innerHTML=table(['Equipment','Total','Available','Allocated'],items.map(e=>[e.name,e.total,e.available,e.allocated]));
    $('#queue').innerHTML=queue.length ? table(['Department','Equipment','Qty. remaining','Priority','Status'],
      queue.map(r=>[r.department,r.equipment,r.quantity,`<span class="tag ${r.priority}">${r.priority}</span>`,r.status])) :
      '<p>No requests yet. Create the first request above.</p>';
  }

  async function corridors(current) {
    const edges=await api('edges');
    if (current!==version) return;
    view.innerHTML=`<section><h2>Corridor controls</h2><p>Changes affect the routes available to visitors.</p>
      ${edges.map((e,i)=>`<div class="corridor"><span>${e.source} ↔ ${e.target}</span>
        <span class="${e.blocked?'error':'open'}">${e.blocked?'Blocked':'Open'}</span>
        <button data-edge="${i}" aria-label="${e.blocked?'Restore':'Block'} ${e.source} to ${e.target}">${e.blocked?'Restore':'Block'}</button></div>`).join('')}</section>`;
    view.querySelectorAll('[data-edge]').forEach(btn=>btn.onclick=()=>busy(btn,async()=>{
      const {source,target,blocked}=edges[btn.dataset.edge];
      await api('corridor',{source,target,blocked:!blocked});
      await refresh();
    }));
  }

  function demo() {
    view.innerHTML=`<section><h2>Live graph traversal</h2><p>Explore open corridors from Main Entrance.</p>
      <div class="group"><button id="bfs">Show BFS traversal</button><button id="dfs">Show DFS traversal</button></div>
      <div id="order-list" aria-live="polite"></div></section><div class="columns">
      <section><h2>Graph and adjacency list</h2><p>Each location stores links to its neighbours. Each corridor records a distance and whether it is open.</p><small>Space O(V + E)</small></section>
      <section><h2>Dijkstra and min heap</h2><p>Choose the nearest location and update its neighbours whenever an open corridor offers a shorter route.</p><small>Time O((V + E) log V)</small></section>
      <section><h2>Max heap</h2><p>Among requests with stock, urgency comes first. Ties go to the longest wait, then the earliest request.</p><small>Insert or remove O(log n)</small></section>
      <section><h2>BFS and DFS</h2><p>BFS uses a queue to visit locations level by level. DFS follows one branch at a time using the call stack.</p><small>Time O(V + E)</small></section></div>`;
    for (const key of ['bfs','dfs']) $('#'+key).onclick=e=>busy(e.currentTarget,async()=>{
      const current=version;
      const data=await api('dsa');
      if (current===version) $('#order-list').textContent=key.toUpperCase()+' · '+data[key].join(' → ');
    });
  }
  async function refresh() {
    const current=++version;
    if (page===1) return requests(current);
    if (page===2) return corridors(current);
    if (page===3) return demo();
    const data=await api('dashboard');
    if (current===version) view.innerHTML=dashboard(data);
  }
  return refresh;
}
