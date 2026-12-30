#include "graphs.h"

bool bfs(const Graph *g, int start, Order *order) {
    if (start < 0 || start >= g->node_count) return false;
    bool seen[MAX_NODES] = {false};
    // The output doubles as a FIFO queue. Mark locations as soon as they join.
    order->count = 1;
    order->ids[0] = start;
    seen[start] = true;
    for (int front = 0; front < order->count; front++) {
        int u = order->ids[front];
        for (int i = g->head[u]; i >= 0; i = g->links[i].next) {
            const Edge *e = &g->edges[g->links[i].edge];
            int v = other_end(e, u);
            if (!e->blocked && !seen[v]) {
                seen[v] = true;
                order->ids[order->count++] = v;
            }
        }
    }
    return true;
}

// The call stack remembers where to resume after exploring a branch.
static void visit(const Graph *g, int u, bool seen[], Order *order) {
    seen[u] = true;
    order->ids[order->count++] = u;
    for (int i = g->head[u]; i >= 0; i = g->links[i].next) {
        const Edge *e = &g->edges[g->links[i].edge];
        int v = other_end(e, u);
        if (!e->blocked && !seen[v]) visit(g, v, seen, order);
    }
}

bool dfs(const Graph *g, int start, Order *order) {
    if (start < 0 || start >= g->node_count) return false;
    bool seen[MAX_NODES] = {false};
    order->count = 0;
    visit(g, start, seen, order);
    return true;
}
