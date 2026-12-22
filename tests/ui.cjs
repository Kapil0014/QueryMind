// DOM integration test with the packaged SQLite library. No browser driver needed.
const {JSDOM,VirtualConsole}=require('jsdom'),assert=require('node:assert/strict'),path=require('node:path');
const errors=[],vc=new VirtualConsole();
vc.on('jsdomError',e=>errors.push(String(e)));vc.on('error',e=>errors.push(String(e)));
(async()=>{
 const dom=await JSDOM.fromFile(path.resolve('web/index.html'),{runScripts:'dangerously',resources:'usable',virtualConsole:vc,beforeParse(w){
  w.TextEncoder=TextEncoder;w.TextDecoder=TextDecoder;w.HTMLDialogElement.prototype.showModal=function(){this.open=true};
  w.HTMLDialogElement.prototype.close=function(){this.open=false}
 }});
 const w=dom.window,doc=w.document,$=s=>doc.getElementById(s);
 await new Promise(resolve=>w.addEventListener('load',resolve));
 if(errors.length)throw Error(errors.join(' '));
 assert.match($('panel').textContent,/Mechanical keyboard/);
 $('table').click();assert.equal(doc.querySelectorAll('td').length,15);
 $('sql').click();assert.match($('panel').textContent,/JOIN products/);
 function submit(s){$('q').value=s;$('ask').dispatchEvent(new w.Event('submit',{cancelable:true}))}
 submit('Now by category');assert.match($('title').textContent,/category/);
 submit('top products');assert(!$('message').hidden);assert($('output').hidden);
 $('build').click();assert($('dialog').open);$('body').querySelector('form').dispatchEvent(new w.Event('submit',{cancelable:true}));assert(!$('output').hidden);
 $('import').click();assert($('body').querySelector('input[type=file]'));$('close').click();
 $('reset').click();assert.match($('panel').textContent,/keyboard/);
 $('clear').click();assert(!$('history').children.length);
 assert.deepEqual(errors,[]);dom.window.close();console.log('DOM integration passed')
})().catch(e=>{console.error(e,errors);process.exitCode=1})
