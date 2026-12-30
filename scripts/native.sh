#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
"${CC:-cc}" -std=c11 -Wall -Wextra -Werror -Ic_core tests/native.c \
    c_core/main.c c_core/hospital.c c_core/allocation.c c_core/binary_heap.c \
    c_core/graphs.c c_core/shortest_path.c c_core/traversal.c -o "$tmp/check"
"$tmp/check"
