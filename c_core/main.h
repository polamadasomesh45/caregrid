#pragma once
#include "hospital.h"

typedef struct {
    Hospital hospital;
    Graph graph;
    Route route;
    Order breadth, depth;
    Totals totals;
    int tenths;
} App;

void start(App *app, double now);
const char *find_route(App *app, const char *from, const char *to, double now);
const char *change_corridor(App *app, const char *from, const char *to, bool blocked, double now);
void traverse(App *app);
