#include "hospital.h"

const Department departments[ROOMS] = {
    {"Main Entrance","Ground",80,280}, {"Reception","Ground",220,280},
    {"Emergency","Ground",390,100},    {"Radiology","Ground",570,100},
    {"Pharmacy","Ground",570,280},     {"Cardiology","First",390,450},
    {"ICU","First",570,450},           {"Laboratory","Ground",390,280},
    {"Surgery","First",760,450},       {"Pediatrics","First",760,280},
    {"Orthopedics","Ground",760,100},  {"Elevator","Ground",220,450}
};

const Equipment equipment[TYPES] = {
    {"Patient Monitor",12}, {"Infusion Pump",15}, {"Wheelchair",20},
    {"ECG Machine",6}, {"Portable Oxygen",10}
};

void build_graph(Graph *g, const Hospital *h) {
    // Only the lift connects floors. Never seed the obsolete Pharmacy shortcut.
    static const struct { const char *a, *b; int metres; } map[CORRIDORS] = {
        {"Main Entrance","Reception",25}, {"Reception","Emergency",35},
        {"Emergency","Radiology",20}, {"Reception","Laboratory",30},
        {"Laboratory","Pharmacy",30}, {"Pharmacy","Orthopedics",25},
        {"Emergency","Laboratory",25}, {"Laboratory","Orthopedics",40},
        {"Reception","Elevator",30}, {"Elevator","Cardiology",20},
        {"Cardiology","ICU",25}, {"ICU","Surgery",30},
        {"Cardiology","Pediatrics",35}, {"Pediatrics","Surgery",25},
        {"Radiology","Orthopedics",35}
    };
    *g = (Graph){0};
    for (int i = 0; i < ROOMS; i++) add_node(g, departments[i].name);
    for (int i = 0; i < CORRIDORS; i++)
        add_edge(g, map[i].a, map[i].b, map[i].metres, h->blocked[i]);
}

void record_event(Hospital *h, double now, const char *a, const char *b,
                  const char *c, const char *d, const char *e) {
    // Keep the latest six in the dashboard. The storage bridge appends the full log.
    int last = h->event_count < RECENT ? h->event_count : RECENT-1;
    for (int i = last; i > 0; i--) h->recent[i] = h->recent[i-1];
    Event *event = &h->recent[0];
    event->time_ms = now;
    const char *parts[] = {a,b,c,d,e};
    int used = 0;
    for (int i = 0; i < 5; i++)
        for (const char *p = parts[i]; *p && used < 127; p++) event->message[used++] = *p;
    event->message[used] = 0;
    h->event_count++;
}

void seed(Hospital *h, double now) {
    h->version = VERSION;
    for (int i = 0; i < TYPES; i++) h->available[i] = equipment[i].total;
    record_event(h, now, "CAREGRID demonstration data initialized","","","","");
}

Totals dashboard(const Hospital *h) {
    Totals t = {0};
    for (int i = 0; i < TYPES; i++) t.available += h->available[i];
    for (int i = 0; i < CORRIDORS; i++) t.blocked += h->blocked[i];
    for (int i = 0; i < h->request_count; i++) {
        if (h->requests[i].status == COMPLETED) t.completed++;
        else t.pending++;
    }
    return t;
}
