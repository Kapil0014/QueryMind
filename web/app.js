'use strict';
const $=id=>document.getElementById(id);
const names={revenue:'Revenue',profit:'Profit',units:'Units',orders:'Orders',aov:'Average order value',margin:'Profit margin',customers:'Unique customers'};
const cap=s=>s[0].toUpperCase()+s.slice(1);
const labels={product:'product',category:'category',region:'region',channel:'channel',month:'month',day:'day',none:'overall'};
let SQL,ctx,result,historyList=[],tab='graph',busy=false,previous=null,version=0;
function node(parent,tag,text,cls){
 const child=document.createElement(tag);if(text!==undefined)child.textContent=text;
 if(cls)child.className=cls;parent.append(child);return child
}
function button(parent,label,action){const b=node(parent,'button',label);b.type='button';b.onclick=action;return b}
function msg(text){$('message').textContent=text;$('message').hidden=!text}
function fmt(v,m){
 if(v==null)return 'Undefined';
 return (['aov','profit','revenue'].includes(m)?'₹':'')+v.toLocaleString('en-IN',{maximumFractionDigits:2})+(m==='margin'?'%':'')
}
function save(csv,file){
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 link.download=file;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
function showHistory(){
 const box=$('history');box.replaceChildren();
 for(const {q,p} of historyList)button(box,q,()=>{if(!busy){$('q').value=q;ask(q,p,'Saved plan')}})
}
function load(rows,file){
 const next=DataKit.database(SQL,rows);ctx?.db.close();ctx=next;version++;previous=null;result=null;historyList=[];showHistory();
 $('output').hidden=true;$('trace').hidden=true;msg('');
 $('dataset').textContent=file||'Demo store';
 $('range').textContent=rows.length.toLocaleString('en-IN')+' orders\n'+ctx.first+' to '+ctx.last;
 $('sample').textContent=file?'Imported CSV · INR':'Synthetic data · INR';
 $('schema').replaceChildren();
 for(const [k,v] of Object.entries(ctx.values))node($('schema'),'p',cap(k)+' · '+v.slice(0,12).join(', ')+(v.length>12?' …':''));
 $('context').textContent='“Last month” means the month before '+ctx.last.slice(0,7)+'.';
 $('q').value=file?'Revenue by region':'Top 5 products by revenue last month';
 $('mode').value='offline';ask($('q').value)
}
function render(){
 const {plan:p,rows,sql,args}=result,box=$('panel');box.replaceChildren();
 for(const item of ['graph','table','sql'])$(item).setAttribute('aria-pressed',String(item===tab));
 if(tab==='sql'){
  node(box,'pre',sql+'\n\n-- Bound parameters\n'+JSON.stringify(args));
  return
 }
 if(!rows.length){node(box,'p','No matching orders. Try a different period or remove a filter.');return}
 const m=p.metric;
 if(tab==='table'){
  const table=node(box,'table'),head=node(table,'tr');
  for(const title of [cap(labels[p.group]),names[m],'Orders'])node(head,'th',title);
  for(const r of rows){let tr=node(table,'tr');for(const v of [r.label,fmt(r.value,m),r.records])node(tr,'td',v)}
 }else if(p.group==='none')node(box,'div',fmt(rows[0].value,m),'single');
 else{
  const bars=node(box,'div',undefined,'bars'),values=rows.map(r=>r.value??0),lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
  for(const row of rows){
   node(bars,'span',row.label);
   const bar=node(node(bars,'div',undefined,'track'),'i');
   bar.style.left=100*(Math.min(0,row.value)-lo)/span+'%';
   bar.style.width=100*Math.abs(row.value)/span+'%';if(row.value<0)bar.style.background='#c86045';
   node(bars,'b',fmt(row.value,m))
  }
 }
}
function display(q,r,source,ms){
 result=r;previous=r.plan;tab='graph';const {plan:p,rows}=r;
 $('output').hidden=false;$('trace').hidden=false;
 $('overline').textContent=[p.period==='all'?'All dates':p.period,...Object.entries(p.filters).map(([k,v])=>k+' '+v)].join(' · ');
 $('title').textContent=names[p.metric]+(p.group==='none'?'':' by '+p.group);
 const high=rows.filter(x=>x.value!=null).sort((a,b)=>b.value-a.value)[0];
 $('insight').textContent=!rows.length?'No rows returned.':!high?'Margin is undefined at zero revenue.':p.group==='none'?'Based on '+high.records+' orders.':high.label+' has the highest '+names[p.metric].toLowerCase()+' among the displayed groups at '+fmt(high.value,p.metric)+'.';
 $('timing').textContent=source+' · '+rows.length+' rows · '+ms+' ms';
 $('export').disabled=!rows.length;
 $('steps').replaceChildren();
 node($('steps'),'p','1. '+source+' selected '+p.metric+' grouped by '+p.group+'. Filters: '+JSON.stringify(p.filters)+'. Period: '+p.period+'.');
 node($('steps'),'p','2. Approved formula: '+Engine.metrics[p.metric]+'. Monetary values are stored in paise. Profit subtracts recorded cost only.');
 node($('steps'),'p','3. The compiler joined orders to products, bound filter values and ran a read-only SQLite query. Limit: '+p.limit+'. Time groups use chronological order.');
 node($('steps'),'p','4. The chart and summary use the same result rows. Inspect the SQL tab to verify the interpretation.');
 $('context').textContent='Dates anchored to '+ctx.last+'. Follow up with “Now by channel” or “Only North”.';
 historyList=[{q,p},...historyList.filter(h=>h.q!==q)].slice(0,8);showHistory();render();
}
async function ask(q,manual=null,source='Query builder'){
 if(!ctx||busy)return;
 const start=performance.now(),id=version;
 busy=true;for(const k of ['submit','import','reset','build','mode','clear','q'])$(k).disabled=true;
 $('output').hidden=true;$('trace').hidden=true;msg('');
 try{
  let p=manual;
  if(!p){
   Engine.safeQuestion(q);
   if($('mode').value==='ollama'){
    msg('Waiting for the local model…');
    const response=await fetch('/api/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q,latest:ctx.last,previous}),signal:AbortSignal.timeout(130000)});
    const data=await response.json();
    if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:'The local gateway rejected this request.');
    if(!data.plan)throw Error(data.clarification||'Please clarify your request.');
    p=data.plan;source=data.model+' · '+data.attempts+' attempt(s)'+(data.tools?.length?' · '+data.tools.join(', '):'');
   }else{p=Engine.plan(q,ctx,previous);source='Offline ML'}
  }
  if(id!==version)return;
  const res=Engine.run(p,ctx);msg('');display(q,res,source,Math.round(performance.now()-start))
 }catch(err){msg(err.message);$('context').textContent='Try another question or open Query builder. The last successful plan is kept.'}
 finally{busy=false;for(const k of ['submit','import','reset','build','mode','clear','q'])$(k).disabled=false}
}
function modal(title){
 $('heading').textContent=title;$('body').replaceChildren();$('dialog').showModal();return $('body')
}
function select(form,title,values,selected){
 const l=node(form,'label',title),s=node(l,'select');
 for(const [k,v] of Object.entries(values))s.add(new Option(v,k));
 s.value=selected;return s
}
$('build').onclick=()=>{
 const box=modal('Query builder'),p=previous||{metric:'revenue',group:'region',period:'all',filters:{},limit:10,sort:'desc'};
 const f=node(box,'form'),m=select(f,'Metric',names,p.metric),g=select(f,'Group by',labels,p.group);
 const period=node(node(f,'label','Period · all, YYYY or YYYY-MM'),'input');period.value=p.period;
 const sort=select(f,'Rank order · time groups always chronological',{asc:'Lowest first',desc:'Highest first'},p.sort);
 const limit=node(node(f,'label','Maximum rows (1–100)'),'input');limit.type='number';limit.min=1;limit.max=100;limit.required=true;limit.value=p.limit;
 const filters={};
 for(const [k,v] of Object.entries(ctx.values))filters[k]=select(f,cap(k)+' filter',Object.fromEntries([['','All'],...v.map(x=>[x,x])]),p.filters[k]||'');
 node(f,'button','Run query','dark').type='submit';
 f.onsubmit=e=>{
  e.preventDefault();const plan={metric:m.value,group:g.value,period:period.value.trim(),sort:sort.value,limit:+limit.value,filters:Object.fromEntries(Object.entries(filters).filter(([,s])=>s.value).map(([k,s])=>[k,s.value]))};
  $('dialog').close();$('q').value=names[plan.metric]+(g.value==='none'?'':' by '+g.value);ask($('q').value,plan)
 }
}
$('import').onclick=()=>{
 const box=modal('Import orders');
 node(box,'p','One row per single-product order. Use INR order totals, positive integer units, ISO dates and anonymous customer IDs. Maximum 10,000 rows or 2 MB. The import replaces this session.');
 node(box,'p',DataKit.header.join(', '));
 button(box,'Download example CSV',()=>save(DataKit.csv([DataKit.header,...DataKit.demo(17,48)]),'orders.csv'));
 const label=node(box,'label','Choose a UTF-8 CSV'),input=node(label,'input');input.type='file';input.accept='.csv';
 const status=node(box,'p','');
 input.onchange=async()=>{
  const file=input.files[0];if(!file)return;
  try{if(file.size>2000000)throw Error('File exceeds 2 MB.');const rows=DataKit.parse(await file.text());if(!$('dialog').open||!input.isConnected)return;load(rows,file.name);$('dialog').close()}
  catch(e){status.textContent=e.message;input.value=''}
 }
};
$('help').onclick=()=>{
 const box=modal('How QueryMind works');
 for(const [h,p] of [
 ['Ask one question','Choose revenue, profit, units, orders, customers, margin or average order value. Group by product, category, region, channel, day or month. Try “Top 3 products by profit in North”.'],
 ['Check the interpretation','A small trained classifier and rules map familiar phrases to a plan. Unknown phrases may fail or be misread. Inspect the period, filters and SQL, or set fields directly in Query builder.'],
 ['Continue an analysis','“Now by region” keeps the previous metric and period. “Only North” narrows it. Start a full question to reset filters. Last month uses the latest order date, never the system clock.'],
 ['Understand the data','Demo data is simulated. Every order contains one product. Revenue and cost are line totals in INR. Margin is aggregate profit divided by aggregate revenue. Customers are distinct per group.'],
 ['Privacy and optional GenAI','Offline mode runs SQLite in your browser. Imported rows are held in memory. With the local FastAPI app you can opt into Ollama, which receives your question, latest date and prior plan including filter values. Use non-sensitive data.']
 ]){node(box,'h3',h);node(box,'p',p)}
};
$('close').onclick=()=>$('dialog').close();
$('reset').onclick=()=>load(DataKit.demo());
$('clear').onclick=()=>{historyList=[];previous=null;showHistory();$('context').textContent='Context cleared. Ask a new question.'};
$('ask').onsubmit=e=>{e.preventDefault();ask($('q').value)};
for(const b of document.querySelectorAll('.chips button:not(#build)'))b.onclick=()=>{if(!busy){$('q').value=b.textContent;ask(b.textContent)}};
for(const id of ['graph','table','sql'])$(id).onclick=()=>{tab=id;render()};
$('export').onclick=()=>save(DataKit.csv([[result.plan.group,result.plan.metric,'records'],...result.rows.map(r=>[r.label,r.value,r.records])]),'querymind.csv');
async function start(){
 SQL=await initSqlJs();load(DataKit.demo());
 if(['127.0.0.1','localhost'].includes(location.hostname)&&location.protocol.startsWith('http')){
  try{const h=await(await fetch('/api/health')).json();if(h.provider==='ollama')$('mode').add(new Option('Ollama · local','ollama'))}catch{}
 }
}
start().catch(e=>msg('Could not load SQLite. '+e.message));
