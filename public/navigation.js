import {options} from './options.js';

// Both floors share the lift. Locations are arranged schematically for clarity.
const plans = {
  Ground: {'Main Entrance':[92,216],Reception:[300,216],Emergency:[512,64],
    Radiology:[734,64],Laboratory:[512,216],Pharmacy:[734,290],
    Orthopedics:[924,150],Elevator:[300,372]},
  First: {Elevator:[115,215],Cardiology:[350,215],ICU:[600,83],
    Surgery:[879,83],Pediatrics:[879,333]}
};
function map(floor, edges, path, start, end) {
  const pts = plans[floor];
  const link = (a,b) => path.some((item,i) => item===a && path[i+1]===b);
  const lines = edges.filter(e => pts[e.source] && pts[e.target]).map(e => {
    const [x,y] = pts[e.source], [u,v] = pts[e.target];
    const active = link(e.source,e.target) || link(e.target,e.source);
    return `<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" class="${e.blocked?'closed':active?'selected':''}"/>`;
  });
  const nodes = Object.entries(pts).map(([name,[x,y]]) => {
    const cls = path.includes(name)?'active':name===start || name===end?'chosen':'';
    return `<g transform="translate(${x} ${y})" class="${cls}">
      <rect x="-79" y="-29" width="158" height="58" rx="12"/>
      <text y="6" text-anchor="middle">${name==='Elevator'?'↕ Elevator':name}</text></g>`;
  });
  return `<svg viewBox="0 0 1020 430" aria-label="${floor} floor hospital map" role="img">
    ${lines.join('')}${nodes.join('')}</svg>`;
}

export function navigation({$,api,busy,notice,view}) {
  let floor='Ground', edges=[], route=null, rooms, checking=false;
  function draw() {
    const path = route?.path || [];
    const cross = path.includes('Cardiology') && path.includes('Elevator');
    $('#summary').innerHTML = !route ? '' : route.found ?
      `<div class="summary"><span>Distance <b>${route.distance} m</b></span>
      <span>Estimated time <b>${route.estimated_minutes} min</b></span>
      <span>Locations visited <b>${route.visited.length}</b></span></div>
      <ol>${path.map(name=>'<li>'+name+'</li>').join('')}</ol>` :
      '<p class="error">No open route connects these locations.</p>';
    $('#map').innerHTML = map(floor, edges, path, $('#start').value, $('#end').value);
    document.querySelectorAll('[data-floor]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.floor===floor));
    $('#lift').hidden = !cross;
    $('#other').textContent = floor === 'Ground' ? 'View first floor' : 'View ground floor';
  }
  async function find() {
    const start=$('#start').value, destination=$('#end').value;
    const result = await api('route',{start,destination});
    if ($('#start').value!==start || $('#end').value!==destination) return;
    route = result;
    draw();
  }
  async function refresh() {
    if (checking) return;
    checking = true;
    try {
      rooms ||= await api('departments');
      const updated = await api('edges');
      const changed = JSON.stringify(updated)!==JSON.stringify(edges);
      edges = updated;
      if (!$('#trip')) {
        const names = rooms.map(r=>r.name);
        view.innerHTML = `<section>
          <form id="trip" class="row">
            <label>Starting location<select id="start">${options(names,'Main Entrance')}</select></label>
            <label>Destination<select id="end">${options(names,'Cardiology')}</select></label>
            <button class="primary">Find shortest route</button>
          </form><div id="summary" aria-live="polite"></div></section>
          <section><div class="heading"><h2>Hospital map</h2><div class="group">
          <button data-floor="Ground">Ground floor</button><button data-floor="First">First floor</button></div></div>
          <div id="map"></div>
          <div class="legend"><span>Department</span><span>Selected route</span><span>Blocked corridor</span><span>↕ Lift</span></div>
          <div id="lift" hidden>Take the elevator between floors. <button id="other"></button></div>
          <small>Illustrative floor plan and distances. For demonstration only.</small></section>`;
        $('#trip').onchange=()=>{ route=null; notice(); draw(); };
        $('#trip').onsubmit=e=>{
          e.preventDefault();
          busy($('#trip button'), async()=>{
            floor=rooms.find(r=>r.name===$('#start').value).floor;
            edges=await api('edges');
            await find();
          });
        };
        document.querySelectorAll('[data-floor]').forEach(btn=>btn.onclick=()=>{ floor=btn.dataset.floor; draw(); });
        $('#other').onclick=()=>{ floor=floor==='Ground'?'First':'Ground'; draw(); };
      }
      if (route && changed) {
        route=null;
        draw();
        await find();
        notice('Corridor availability changed. Route recalculated.');
      } else draw();
    } finally { checking=false; }
  }
  // A manager can update a corridor in another browser.
  setInterval(()=> {
    if (!document.hidden && route && !$('#trip button').disabled)
      refresh().catch(()=>notice('Unable to refresh corridor status. Try Refresh.',true));
  },15000);
  return refresh;
}
