// Exercise view handlers without a browser, using real WebAssembly results.
import test from 'node:test';
import assert from 'node:assert/strict';
import {navigation} from '../public/navigation.js';
import {management} from '../public/management.js';
import {execute} from '../server/core.js';

function fixture() {
  let state, task;
  const elements={};
  function element(dataset={}) {
    return {dataset,setAttribute(k,v){this[k]=v;},querySelectorAll(){return [];},
      set innerHTML(html) {
        this.html=html;
        for(const m of html.matchAll(/id="([^"]+)"/g)) elements['#'+m[1]]=element();
        if(html.includes('id="trip"')) {
          elements['#start'].value='Main Entrance';
          elements['#end'].value='Cardiology';
          elements['#trip button']=element();
        }
      },get innerHTML(){return this.html;}};
  }
  elements.nav=element();
  elements.nav.children=Array.from({length:4},()=>element());
  const ctx={
    $:key=>elements[key],view:element(),notice(){},
    busy(button,fn){task=fn();},done:()=>task,
    async api(key,input) {
      const {result,next}=execute(key,input,state);
      state=next;
      return result;
    }
  };
  return ctx;
}

test('Navigation view draws floor changes and clears invalid routes after closure',async t=>{
  t.mock.method(globalThis,'setInterval',()=>0);
  globalThis.document={querySelectorAll:()=>[]};
  t.after(()=>{delete globalThis.document;});
  const ctx=fixture(), {$}=ctx;
  const refresh=navigation(ctx);
  await refresh();
  $('#trip').onsubmit({preventDefault(){}});
  await ctx.done();
  assert.match($('#summary').innerHTML,/75 m/);
  assert.match($('#map').innerHTML,/Ground floor/);
  assert.equal($('#lift').hidden,false);
  $('#other').onclick();
  assert.match($('#map').innerHTML,/First floor/);
  assert.match($('#map').innerHTML,/class="selected"/);
  await ctx.api('corridor',{source:'Elevator',target:'Cardiology',blocked:true});
  await refresh();
  assert.match($('#summary').innerHTML,/No open route/);
  assert.match($('#map').innerHTML,/class="closed"/);
  assert.equal($('#lift').hidden,true);
});
test('Management view loads data, submits an allocation and shows DSA traversal',async ()=>{
  const ctx=fixture(), {$,view}=ctx;
  await ctx.api('create',{department:'ICU',equipment_id:1,priority:'High',quantity:2});
  const refresh=management(ctx);
  await refresh();
  assert.match(view.innerHTML,/Available equipment/);
  const tab=async i=>{ $('nav').children[i].onclick(); await ctx.done(); };
  await tab(1);
  assert.match($('#queue').innerHTML,/Pending/);
  $('#allocate').onclick({currentTarget:$('#allocate')});
  await ctx.done();
  assert.match($('#queue').innerHTML,/Completed/);
  await tab(2);
  assert.equal([...view.innerHTML.matchAll(/data-edge=/g)].length,15);
  await tab(3);
  $('#bfs').onclick({currentTarget:$('#bfs')});
  await ctx.done();
  assert.match($('#order-list').textContent,/Main Entrance → Reception/);
});
