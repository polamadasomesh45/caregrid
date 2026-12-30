export function options(choices, selected) {
  return choices.map(name => '<option'+(name===selected?' selected':'')+'>'+name+'</option>').join('');
}
