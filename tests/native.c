#include <assert.h>
#include <stdio.h>
#include <string.h>
#include "main.h"
#include "binary_heap.h"

static void heaps(void) {
    Item space[4], x;
    Heap h = {space,0,4,MIN_DISTANCE};
    assert(!heap_pop(&h,&x));
    assert(heap_push(&h,(Item){0,4,"D",0,0}));
    assert(heap_push(&h,(Item){1,1,"A",0,0}));
    assert(heap_push(&h,(Item){2,3,"C",0,0}));
    assert(heap_push(&h,(Item){3,2,"B",0,0}));
    assert(!heap_push(&h,(Item){0}));
    for (int i=1; i<=4; i++) assert(heap_pop(&h,&x) && x.key==i);
    h.mode=MAX_PRIORITY;
    heap_push(&h,(Item){0,1,0,100,1});
    heap_push(&h,(Item){1,4,0,1,2});
    heap_push(&h,(Item){2,4,0,5,4});
    heap_push(&h,(Item){3,4,0,5,3});
    for (int i=3; i>=0; i--) assert(heap_pop(&h,&x) && x.id==i);
}

static void small_graph(void) {
    Graph g={0};
    Route r;
    Order order;
    add_edge(&g,"A","B",4,false);
    add_edge(&g,"B","C",3,false);
    add_edge(&g,"A","C",10,false);
    assert(add_edge(&g,"A","Z",-1,false)==-1 && g.node_count==3);
    assert(dijkstra(&g,0,2,&r) && r.distance==7 && r.path.ids[1]==1);
    assert(set_blocked(&g,2,1,true));
    assert(dijkstra(&g,0,2,&r) && r.distance==10);
    add_edge(&g,"C","B",1.5,false);
    assert(g.edge_count==3 && dijkstra(&g,0,2,&r) && r.distance==5.5);
    assert(bfs(&g,0,&order) && order.count==3);
    assert(dfs(&g,0,&order) && order.count==3);
    assert(!dfs(&g,-1,&order) && !bfs(&g,4,&order));
    assert(!dijkstra(&g,0,3,&r));
    add_node(&g,"Z");
    assert(dijkstra(&g,0,3,&r) && !r.found);
}

static void topology(void) {
    static App app;
    start(&app,1000);
    Graph *g=&app.graph;
    assert(g->node_count==12 && g->edge_count==15);
    assert(!set_blocked(g,node_id(g,"Pharmacy"),node_id(g,"Pediatrics"),true));
    for (int k=-1;k<CORRIDORS;k++) {
        if (k>=0) g->edges[k].blocked=true;
        for (int a=0;a<ROOMS;a++) for (int b=0;b<ROOMS;b++) {
            Route r;
            assert(dijkstra(g,a,b,&r));
            if (k<0) assert(r.found);
            if (!r.found) continue;
            assert(r.path.ids[0]==a && r.path.ids[r.path.count-1]==b);
            int lift=0;
            double distance=0;
            for (int i=0;i<r.path.count;i++) {
                int u=r.path.ids[i];
                if (!strcmp(g->names[u],"Elevator")) lift=1;
                if (i==0) continue;
                int linked=0;
                for (int j=g->head[u];j>=0;j=g->links[j].next) {
                    Edge *e=&g->edges[g->links[j].edge];
                    if (!e->blocked && other_end(e,u)==r.path.ids[i-1]) {
                        linked=1;
                        distance+=e->distance;
                    }
                }
                assert(linked);
            }
            assert(distance==r.distance);
            if (strcmp(departments[a].floor,departments[b].floor)) assert(lift);
        }
        if (k>=0) g->edges[k].blocked=false;
    }
}

int main(void) {
    heaps();
    small_graph();
    topology();
    puts("Native C passed heap, graph and 2304 topology checks.");
    return 0;
}
