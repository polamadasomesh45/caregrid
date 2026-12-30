#include "binary_heap.h"
#include "text.h"

static bool comes_first(HeapMode mode, Item a, Item b) {
    if (mode == MIN_DISTANCE) {
        if (a.key != b.key) return a.key < b.key;
        return compare(a.name, b.name) < 0;
    }
    if (a.key != b.key) return a.key > b.key;
    if (a.minutes != b.minutes) return a.minutes > b.minutes;
    return a.order < b.order;
}

bool heap_push(Heap *h, Item value) {
    if (h->count == h->capacity) return false;
    // Leave a hole at the end. Move parents down until the value fits.
    int i = h->count++;
    while (i > 0) {
        int parent = (i - 1) / 2;
        if (!comes_first(h->mode, value, h->items[parent])) break;
        h->items[i] = h->items[parent];
        i = parent;
    }
    h->items[i] = value;
    return true;
}

bool heap_pop(Heap *h, Item *result) {
    if (!h->count) return false;
    *result = h->items[0];
    Item last = h->items[--h->count];
    // Fill the root by promoting the better child at each level.
    int i = 0;
    while (2*i + 1 < h->count) {
        int child = 2*i + 1;
        if (child + 1 < h->count &&
            comes_first(h->mode, h->items[child+1], h->items[child])) child++;
        if (!comes_first(h->mode, h->items[child], last)) break;
        h->items[i] = h->items[child];
        i = child;
    }
    if (h->count) h->items[i] = last;
    return true;
}
