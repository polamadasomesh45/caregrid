#include "graphs.h"
#include "binary_heap.h"

bool dijkstra(const Graph *g, int start, int end, Route *r) {
    *r = (Route){0};
    if (start < 0 || end < 0 || start >= g->node_count || end >= g->node_count) return false;

    double distance[MAX_NODES];
    int previous[MAX_NODES];
    for (int i = 0; i < g->node_count; i++) {
        distance[i] = __builtin_inf();
        previous[i] = -1;
    }
    // Each undirected edge can improve a distance at most once.
    Item storage[MAX_EDGES + 1], current;
    Heap heap = {storage, 0, MAX_EDGES + 1, MIN_DISTANCE};
    distance[start] = 0;
    heap_push(&heap, (Item){.id=start, .key=0, .name=g->names[start]});
    while (heap_pop(&heap, &current)) {
        int u = current.id;
        if (current.key != distance[u]) continue; // A shorter way was found later.
        r->visited.ids[r->visited.count++] = u;
        if (u == end) break;
        for (int i = g->head[u]; i >= 0; i = g->links[i].next) {
            const Edge *edge = &g->edges[g->links[i].edge];
            if (edge->blocked) continue;
            int v = other_end(edge, u);
            double candidate = distance[u] + edge->distance;
            if (candidate < distance[v]) {
                distance[v] = candidate;
                previous[v] = u;
                heap_push(&heap, (Item){.id=v, .key=candidate, .name=g->names[v]});
            }
        }
    }
    if (distance[end] == __builtin_inf()) return true; // Valid endpoints, no open path.
    r->found = true;
    r->distance = distance[end];
    // Follow predecessors back to the start, then reverse the list.
    for (int u = end; u != -1; u = previous[u]) r->path.ids[r->path.count++] = u;
    for (int i = 0, j = r->path.count-1; i < j; i++, j--) {
        int temp = r->path.ids[i];
        r->path.ids[i] = r->path.ids[j];
        r->path.ids[j] = temp;
    }
    return true;
}
