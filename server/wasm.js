export function instance(module) {
  // A separate memory per invocation prevents concurrent users sharing a stack.
  const memory = new WebAssembly.Memory({initial: 32});
  const env = {
    __linear_memory: memory,
    __indirect_function_table: new WebAssembly.Table({element:'anyfunc', initial:0}),
    __stack_pointer: new WebAssembly.Global({value:'i32', mutable:true}, memory.buffer.byteLength)
  };
  const c = new WebAssembly.Instance(module, {env}).exports;
  const bytes = Buffer.from(memory.buffer);
  const text = ptr => bytes.toString('utf8', ptr, bytes.indexOf(0, ptr));
  return {c, bytes, text};
}
