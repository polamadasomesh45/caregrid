import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {instance} from './wasm.js';

const module = new WebAssembly.Module(readFileSync(join(process.cwd(), 'server/core.wasm')));
const list = (count, get) => Array.from({length:count}, (_, i) => get(i));
export function fail(status, message) {
  throw Object.assign(new Error(message), {status});
}

function integer(value) {
  if (!Number.isInteger(value) || value < 1 || value > 2147483647)
    fail(422, 'Equipment ID and quantity must be positive integers up to 2147483647.');
  return value;
}

// Transfer trusted saved bytes into a fresh instance. All decisions about
// paths, counts, priorities, stock, status and events are made in C.
export function execute(action, body, snapshot, now = Date.now()) {
  const {c, bytes, text} = instance(module);
  const saved = Buffer.from(snapshot || '', 'base64');
  if (saved.length > c.max_size()) throw Error('Invalid snapshot size');
  saved.copy(bytes, c.snapshot());
  if (!c.init(saved.length, now)) throw Error('Incompatible hospital snapshot');
  const previous = snapshot ? c.events() : 0;
  const room = i => text(c.room(i));
  const order = name => list(c[name + '_size'](), i => room(c[name](i)));
  const event = i => ({message:text(c.message(i)), created_at:new Date(c.timestamp(i)).toISOString()});
  const stock = i => ({name:text(c.item(i)), total:c.total(i), available:c.available(i)});
  const edge = i => ({distance:c.metres(i), blocked:Boolean(c.blocked(i))});
  function args(...values) {
    values.forEach((str, i) => {
      if (typeof str !== 'string' || str.includes('\0') || Buffer.byteLength(str) > 63)
        fail(422, 'Invalid text field.');
      bytes.write(str + '\0', c.argument(i));
    });
  }
  function check(ptr, code=400) {
    if (ptr) fail(code, text(ptr));
  }
  function response() {
    switch (action) {
      case 'departments':
        return list(c.rooms(), i => ({name:room(i), floor:text(c.floor_name(i)), x:c.coord_x(i), y:c.coord_y(i)}));
      case 'edges':
        return list(c.corridors(), i => ({source:room(c.source(i)), target:room(c.target(i)), ...edge(i)}));
      case 'route':
        args(body.start, body.destination);
        check(c.route());
        return {found:!!c.found(), path:order('path'), visited:order('visited'),
          distance:c.found() ? c.distance() : null,
          ...(c.found() ? {estimated_minutes:c.tenths()/10} : {})};
      case 'corridor':
        args(body.source, body.target);
        if (typeof body.blocked !== 'boolean') fail(422, 'Expected a blocked flag.');
        check(c.corridor(+body.blocked), 404);
        return {success:true, blocked:body.blocked};
      case 'dashboard':
        return {departments:c.rooms(), available_equipment:c.stock(), pending_requests:c.pending(),
          completed_allocations:c.completed(), blocked_corridors:c.closures(), navigation_requests:c.navigation(),
          equipment:list(c.types(), stock), events:list(c.recent(), event)};
      case 'equipment':
        return list(c.types(), i => ({id:i+1, ...stock(i), allocated:c.allocated(i)}));
      case 'requests':
        return list(c.requests(), offset => {
          const i = c.requests()-1-offset;
          return {id:i+1, department:room(c.department(i)), equipment:text(c.item(c.product(i))),
            equipment_id:c.product(i)+1, quantity:c.remaining(i), priority:text(c.priority(i)), status:text(c.status(i))};
        });
      case 'create':
        args(body.department, body.priority);
        check(c.request(integer(body.equipment_id), integer(body.quantity)));
        return {id:c.requests(), status:text(c.status(c.requests()-1))};
      case 'allocate-next': {
        const reason = c.allocate();
        if (reason) return {message:text(reason)};
        return {message:text(c.message(0)), request_id:c.last_request(), allocated:c.last_amount(),
          status:text(c.status(c.last_request()-1))};
      }
      case 'dsa': {
        c.dsa();
        const adjacency = {};
        for (let i=0; i<c.rooms(); i++) {
          const neighbours = adjacency[room(i)] = [];
          for (let link=c.head(i); link>=0; link=c.next_link(link)) {
            const id = c.edge_id(link);
            neighbours.push({to:room(c.neighbour(i,id)), ...edge(id)});
          }
        }
        return {bfs:order('breadth'), dfs:order('depth'), adjacency};
      }
      default: fail(404, 'Unknown operation.');
    }
  }
  const result = response();
  const events = list(c.events()-previous, event).reverse();
  const next = events.length ? bytes.subarray(c.snapshot(), c.snapshot()+c.used_size()).toString('base64') : snapshot;
  return {result, next, events};
}
