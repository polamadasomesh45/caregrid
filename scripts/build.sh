#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
# Compile one translation unit so Clang resolves all inter-module references.
# The host supplies linear memory, the stack pointer and the empty Wasm table.
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
for module in binary_heap graphs shortest_path traversal hospital allocation main bridge; do
    echo "#include \"$module.c\""
done > "$tmp/core.c"
"${CC:-clang}" --target=wasm32 -std=c11 -Ic_core -O2 -mbulk-memory -ffreestanding \
    -fno-builtin -Wall -Wextra -Werror -c "$tmp/core.c" -o "$tmp/core.wasm"
node scripts/verify.js "$tmp/core.wasm"
cp "$tmp/core.wasm" server/core.wasm
