#include "main.h"

// Each API call starts with a fresh App and the latest saved hospital.
void start(App *app, double now) {
    Hospital *h = &app->hospital;
    if (!h->version) seed(h, now);
    build_graph(&app->graph, h);
    app->totals = dashboard(h);
}

// Match Python's round(metres / 60, 1), including ties on a binary float.
// The seed uses whole metres. Only remainders of 3 can land near a tie.
static int walking_time(int metres) {
    int lower = metres / 6;
    if (metres % 6 != 3) return (metres + 3) / 6;
    double minutes = metres / 60.0;
    // 20*x = 16*x + 4*x. Subtract first so the tiny rounding error survives.
    double residual = (16*minutes - (2*lower + 1)) + 4*minutes;
    return lower + (residual > 0 || (residual == 0 && lower % 2));
}

const char *find_route(App *app, const char *from, const char *to, double now) {
    Graph *g = &app->graph;
    int a = node_id(g, from), b = node_id(g, to);
    if (!dijkstra(g, a, b, &app->route)) return "Unknown starting location or destination";
    // Unreachable routes are valid results, but do not count as successful trips.
    if (app->route.found) {
        app->tenths = walking_time((int)app->route.distance);
        app->hospital.navigation_count++;
        record_event(&app->hospital, now, "Route calculated: ", from, " to ", to, "");
    }
    return 0;
}

const char *change_corridor(App *app, const char *from, const char *to, bool blocked, double now) {
    Graph *g = &app->graph;
    if (!set_blocked(g, node_id(g, from), node_id(g, to), blocked)) return "Corridor not found";
    // Save corridor flags in the same order as the original edge list.
    for (int i = 0; i < CORRIDORS; i++) app->hospital.blocked[i] = g->edges[i].blocked;
    record_event(&app->hospital, now, "Corridor ", from, " – ", to, blocked ? " blocked" : " restored");
    return 0;
}

void traverse(App *app) {
    int entrance = node_id(&app->graph, "Main Entrance");
    bfs(&app->graph, entrance, &app->breadth);
    dfs(&app->graph, entrance, &app->depth);
}
