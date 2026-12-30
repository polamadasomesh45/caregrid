#include "hospital.h"
#include "binary_heap.h"
#include "text.h"

const char *const priorities[] = {"", "Low", "Medium", "High", "Critical"};
const char *const statuses[] = {"Pending", "Partially fulfilled", "Completed"};

const char *create_request(Hospital *h, int dept, int id, int qty,
                           const char *priority, double now) {
    int urgency = 4;
    while (urgency && compare(priority, priorities[urgency])) urgency--;
    if (!urgency) return "Invalid priority";
    if (dept < 0 || dept >= ROOMS) return "Unknown department";
    if (id < 1 || id > TYPES) return "Unknown equipment";
    if (qty < 1) return "Quantity must be a positive integer";
    if (h->request_count == MAX_REQUESTS) return "Request storage is full";

    // Requests are never deleted. Their position also gives us creation order.
    h->requests[h->request_count++] = (Request){dept, id-1, qty, urgency, PENDING, now};
    record_event(h, now, priority, " request created for ", departments[dept].name, "", "");
    return 0;
}

const char *allocate_next(Hospital *h, double now) {
    static Item storage[MAX_REQUESTS];
    Heap heap = {storage, 0, MAX_REQUESTS, MAX_PRIORITY};
    bool pending = false;
    for (int i = 0; i < h->request_count; i++) {
        Request *r = &h->requests[i];
        if (r->status == COMPLETED) continue;
        pending = true;
        // Unavailable equipment must not hold up another department.
        if (!h->available[r->equipment]) continue;
        int minutes = now > r->created_ms ? (int)((now - r->created_ms)/60000) : 0;
        heap_push(&heap, (Item){.id=i, .key=r->urgency, .minutes=minutes, .order=i});
    }

    if (!pending) return "There are no pending requests";
    Item best;
    if (!heap_pop(&heap, &best))
        return "No equipment requested by pending requests is currently available";

    Request *r = &h->requests[best.id];
    int *stock = &h->available[r->equipment];
    int amount = r->quantity < *stock ? r->quantity : *stock;
    *stock -= amount;
    r->quantity -= amount;
    r->status = r->quantity ? PARTIAL : COMPLETED;
    // Each allocation consumes at least one of the 63 original units.
    h->allocations[h->allocation_count++] = (Allocation){best.id+1, amount, now};
    char digits[] = {(char)('0'+amount/10), (char)('0'+amount%10), ' ', 0};
    record_event(h, now, "Allocated ", digits + (amount < 10), equipment[r->equipment].name,
                 " to ", departments[r->department].name);
    return 0;
}
