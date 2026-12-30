#pragma once
#include <stdbool.h>

// A min heap compares distance and name. A max heap compares urgency,
// whole minutes waited and finally the original request order.
typedef enum { MIN_DISTANCE, MAX_PRIORITY } HeapMode;
typedef struct {
    int id;
    double key;
    const char *name;
    int minutes, order;
} Item;

typedef struct {
    Item *items;
    int count, capacity;
    HeapMode mode;
} Heap;

bool heap_push(Heap *heap, Item value);
bool heap_pop(Heap *heap, Item *result);
