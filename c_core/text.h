#pragma once

// All names are short, null-terminated UTF-8 strings.
static inline int compare(const char *a, const char *b) {
    while (*a && *a == *b) { ++a; ++b; }
    return (unsigned char)*a - (unsigned char)*b;
}
