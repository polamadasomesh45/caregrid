#pragma once
#include "graphs.h"

enum { ROOMS = 12, CORRIDORS = 15, TYPES = 5, MAX_REQUESTS = 4096,
       MAX_ALLOCATIONS = 63, RECENT = 6, VERSION = 1 };
typedef struct { const char *name, *floor; int x, y; } Department;
typedef struct { const char *name; int total; } Equipment;
typedef enum { PENDING, PARTIAL, COMPLETED } Status;
typedef struct {
    int department, equipment, quantity, urgency;
    Status status;
    double created_ms;
} Request;
typedef struct { int request_id, amount; double time_ms; } Allocation;
typedef struct { char message[128]; double time_ms; } Event;

// Only values, never pointers, go into the saved snapshot.
// Requests are last so only occupied slots need to be stored.
typedef struct {
    int version, request_count, allocation_count, navigation_count, event_count;
    int available[TYPES];
    bool blocked[CORRIDORS];
    Event recent[RECENT];
    Allocation allocations[MAX_ALLOCATIONS];
    Request requests[MAX_REQUESTS];
} Hospital;

typedef struct { int available, pending, completed, blocked; } Totals;
extern const Department departments[ROOMS];
extern const Equipment equipment[TYPES];
extern const char *const priorities[], *const statuses[];
void build_graph(Graph *g, const Hospital *h);
void seed(Hospital *h, double now);
void record_event(Hospital *h, double now, const char *a, const char *b,
                  const char *c, const char *d, const char *e);
Totals dashboard(const Hospital *h);
const char *create_request(Hospital *h, int department, int equipment_id,
                           int quantity, const char *priority, double now);
const char *allocate_next(Hospital *h, double now);
