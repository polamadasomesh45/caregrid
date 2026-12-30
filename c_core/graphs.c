#include "graphs.h"
#include "text.h"

int node_id(const Graph *g, const char *name) {
    for (int i = 0; i < g->node_count; i++)
        if (!compare(g->names[i], name)) return i;
    return -1;
}

int add_node(Graph *g, const char *name) {
    int id = node_id(g, name);
    if (id >= 0) return id;
    if (g->node_count == MAX_NODES) return -1;
    id = g->node_count++;
    g->names[id] = name;
    g->head[id] = -1;
    return id;
}

int other_end(const Edge *e, int from) {
    return e->a == from ? e->b : e->a;
}

static int find_edge(const Graph *g, int a, int b) {
    if (a < 0 || a >= g->node_count) return -1;
    for (int i = g->head[a]; i >= 0; i = g->links[i].next) {
        int id = g->links[i].edge;
        if (other_end(&g->edges[id], a) == b) return id;
    }
    return -1;
}

// Append in seed order so BFS and DFS visit neighbours in the same order as Python.
static void attach(Graph *g, int node, int index, int id) {
    int *cursor = &g->head[node];
    while (*cursor != -1) {
        if (*cursor == index) *cursor = g->links[index].next;
        else cursor = &g->links[*cursor].next;
    }
    g->links[index] = (Link){id, -1};
    *cursor = index;
}

int add_edge(Graph *g, const char *from, const char *to, double distance, bool blocked) {
    if (!(distance >= 0)) return -1;
    int a = add_node(g, from), b = add_node(g, to);
    if (a < 0 || b < 0) return -1;
    int id = find_edge(g, a, b);
    if (id < 0) {
        if (g->edge_count == MAX_EDGES) return -1;
        id = g->edge_count++;
    }
    // Both adjacency entries share one corridor, including its blocked flag.
    if (g->edges[id].b == a && g->edges[id].a == b) { int tmp = a; a = b; b = tmp; }
    g->edges[id] = (Edge){a, b, distance, blocked};
    attach(g, a, 2*id, id);
    attach(g, b, 2*id+1, id);
    return id;
}

bool set_blocked(Graph *g, int a, int b, bool blocked) {
    int id = find_edge(g, a, b);
    if (id < 0) return false;
    g->edges[id].blocked = blocked;
    return true;
}
