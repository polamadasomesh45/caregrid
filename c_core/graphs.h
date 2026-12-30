#pragma once
#include <stdbool.h>

enum { MAX_NODES = 24, MAX_EDGES = 64 };
typedef struct { int a, b; double distance; bool blocked; } Edge;
typedef struct { int edge, next; } Link;
typedef struct {
    int node_count, edge_count;
    const char *names[MAX_NODES];
    int head[MAX_NODES];
    Edge edges[MAX_EDGES];
    Link links[2 * MAX_EDGES];
} Graph;

typedef struct { int ids[MAX_NODES], count; } Order;
typedef struct {
    bool found;
    double distance;
    Order path, visited;
} Route;

int node_id(const Graph *g, const char *name);
int add_node(Graph *g, const char *name);
int add_edge(Graph *g, const char *a, const char *b, double distance, bool blocked);
bool set_blocked(Graph *g, int a, int b, bool blocked);
int other_end(const Edge *edge, int from);
bool dijkstra(const Graph *g, int start, int end, Route *route);
bool bfs(const Graph *g, int start, Order *order);
bool dfs(const Graph *g, int start, Order *order);
