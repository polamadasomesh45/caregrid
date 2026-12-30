// Only this adapter knows about WebAssembly. Expose typed fields to the
// HTTP serializer without duplicating C struct offsets in JavaScript.
#include "main.h"
#include <stddef.h>
#define EXPORT(name) __attribute__((export_name(#name)))
#define GET(type, name, value) EXPORT(name) type name(void) { return (value); }
#define AT(type, name, value) EXPORT(name) type name(int i) { return (value); }

static App app;
static char args[2][64];
static double now_ms;
#define H app.hospital
#define G app.graph
#define R H.requests[i]
#define E G.edges[i]

GET(Hospital *, snapshot, &H)
GET(int, max_size, sizeof(Hospital))
GET(int, used_size, offsetof(Hospital, requests) + H.request_count * sizeof(Request))
AT(char *, argument, args[i])

EXPORT(init) int init(int bytes, double now) {
    if (bytes && (H.version != VERSION || H.request_count < 0 || H.request_count > MAX_REQUESTS ||
        H.allocation_count < 0 || H.allocation_count > MAX_ALLOCATIONS || used_size() != bytes)) return 0;
    now_ms = now;
    start(&app, now);
    return 1;
}

EXPORT(route) const char *route(void) { return find_route(&app, args[0], args[1], now_ms); }
EXPORT(corridor) const char *corridor(int blocked) {
    return change_corridor(&app, args[0], args[1], blocked, now_ms);
}
EXPORT(request) const char *request(int id, int quantity) {
    return create_request(&H, node_id(&G, args[0]), id, quantity, args[1], now_ms);
}
EXPORT(allocate) const char *allocate(void) { return allocate_next(&H, now_ms); }
EXPORT(dsa) void dsa(void) { traverse(&app); }

GET(int, rooms, ROOMS)
AT(const char *, room, departments[i].name)
AT(const char *, floor_name, departments[i].floor)
AT(int, coord_x, departments[i].x)
AT(int, coord_y, departments[i].y)
GET(int, corridors, CORRIDORS)
AT(int, source, E.a)
AT(int, target, E.b)
AT(double, metres, E.distance)
AT(int, blocked, E.blocked)
AT(int, head, G.head[i])
AT(int, next_link, G.links[i].next)
AT(int, edge_id, G.links[i].edge)
EXPORT(neighbour) int neighbour(int node, int edge) { return other_end(&G.edges[edge], node); }

GET(int, found, app.route.found)
GET(double, distance, app.route.distance)
GET(int, tenths, app.tenths)
#define ORDER(name, list) GET(int, name##_size, list.count) AT(int, name, list.ids[i])
ORDER(path, app.route.path)
ORDER(visited, app.route.visited)
ORDER(breadth, app.breadth)
ORDER(depth, app.depth)

GET(int, types, TYPES)
AT(const char *, item, equipment[i].name)
AT(int, total, equipment[i].total)
AT(int, available, H.available[i])
AT(int, allocated, equipment[i].total - H.available[i])
GET(int, requests, H.request_count)
AT(int, department, R.department)
AT(int, product, R.equipment)
AT(int, remaining, R.quantity)
AT(const char *, priority, priorities[R.urgency])
AT(const char *, status, statuses[R.status])
GET(int, last_request, H.allocations[H.allocation_count-1].request_id)
GET(int, last_amount, H.allocations[H.allocation_count-1].amount)

GET(int, stock, app.totals.available)
GET(int, pending, app.totals.pending)
GET(int, completed, app.totals.completed)
GET(int, closures, app.totals.blocked)
GET(int, navigation, H.navigation_count)
GET(int, events, H.event_count)
GET(int, recent, H.event_count < RECENT ? H.event_count : RECENT)
AT(const char *, message, H.recent[i].message)
AT(double, timestamp, H.recent[i].time_ms)
