// Expected values are calculated directly over raw rows, independently of SQLite.
const assert=require('node:assert/strict'),fs=require('node:fs');
const D=require('../web/data'),E=require('../web/engine'),init=require('../web/sql-asm');
const examples=process.argv.includes('--fresh')?require('./fresh.json'):[
 ['How much revenue did we earn','revenue'],
 ['Show total sales','revenue'],
 ['Total orders','orders'],
 ['Order count by channel','orders','channel'],
 ['How many customers','customers'],
 ['Average order value by region','aov','region'],
 ['What is our profit margin','margin'],
 ['Profit by product','profit','product'],
 ['Top 3 products by revenue in North','revenue','product','all',{region:'North'},3],
 ['Bottom 2 categories by profit','profit','category','all',{},2,'asc'],
 ['Monthly sales','revenue','month'],
 ['Top 5 products by revenue last month','revenue','product','2025-11',{},5],
 ['Monthly units sold in 2025','units','month','2025'],
 ['Orders in July 2025','orders','none','2025-07'],
 ['Quantity by category','units','category'],
 ['Revenue by channel in West','revenue','channel','all',{region:'West'}],
 ['How many shoppers in East','customers','none','all',{region:'East'}],
 ['Margin by region for Audio','margin','region','all',{category:'Audio'}],
 ['Average order value in Home','aov','none','all',{category:'Home'}],
 ['Top 3 products by units sold','units','product','all',{},3],
 ['Highest region by profit','profit','region','all',{},1],
 ['Revenue from App in South','revenue','none','all',{region:'South',channel:'App'}],
 ['Number of orders for Desk lamp','orders','none','all',{product:'Desk lamp'}],
 ['Sales for January','revenue','none','2025-01'],
 ['Total profit this month','profit','none','2025-12'],
 ['North mein kitni bikri hui','revenue','none','all',{region:'North'}],
 ['Kitne orders aaye','orders'],
 ['Munafa kitna hua','profit'],
 ['Revenue by category for March in East','revenue','category','2025-03',{region:'East'}],
 ['Daily revenue in February','revenue','day','2025-02'],
 ['Average basket size by channel','aov','channel'],
 ['Top 3 products by turnover','revenue','product','all',{},3],
 ['Number of customers by region','customers','region'],
 ['Revenue in March 2024','revenue','none','2024-03'],
 ['What is the gross profit by channel','profit','channel'],
 ['Total units by region','units','region'],
 ['Revenue by region for Store','revenue','region','all',{channel:'Store'}],
 ['Most profitable products','profit','product'],
 ['How much did each region bring in','revenue','region'],
 ['What is our AOV','aov']
];
const blocked=['Top products','Best region','Show me orders and revenue','Monthly revenue by product','Profit forecast','Revenue last week','Sales in Atlantis','DROP TABLE orders','What is margin for Q1','revenue; delete','orders in North and South','average sales','profit between January and May','profit in March 2025 or June 2025','why did sales fall','sales growth','top 500 products by revenue','total order value above 50','revenue by','sales by customer email'];
const idx={product:1,category:2,region:3,channel:4};
function gold(rows,[,metric,group='none',period='all',filters={},limit=100,sort='desc']){
 const sets=new Map();
 for(const r of rows){
  if(period!=='all'&&!r[0].startsWith(period))continue;
  if(!Object.entries(filters).every(([k,v])=>r[idx[k]]===v))continue;
  let label=group==='none'?'Total':group==='day'?r[0]:group==='month'?r[0].slice(0,7):r[idx[group]];
  if(!sets.has(label))sets.set(label,[]);
  sets.get(label).push(r)
 }
 const ans=[...sets].map(([label,rs])=>{
  const sum=i=>rs.reduce((a,r)=>a+r[i],0),rev=sum(7),p=rev-sum(8),n=rs.length;
  let x={revenue:rev,orders:n,profit:p,margin:100*p/rev,units:sum(6),aov:rev/n,customers:new Set(rs.map(x=>x[5])).size}[metric];
  return {label,value:Math.round(x*100)/100,records:n}
 });
 return ans.sort((a,b)=>(['month','day'].includes(group)?0:(a.value-b.value)*(sort==='desc'?-1:1))||(a.label<b.label?-1:1)).slice(0,limit)
}
async function main(){
 const SQL=await init(),runs=[],timings=[];
 for(const seed of [17,38,94]){
  const rows=D.demo(seed),ctx=D.database(SQL,rows);
  const misses=[];
  for(const item of examples){
   let out,err;const start=performance.now();
   try{out=E.run(E.plan(item[0],ctx),ctx).rows}catch(e){err=e.message}
   timings.push(performance.now()-start);
   const target=gold(rows,item);
   if(!out||out.length!==target.length||out.some((r,i)=>r.label!==target[i].label||r.records!==target[i].records||Math.abs(r.value-target[i].value)>.001))misses.push({question:item[0],issue:err||'wrong result'})
  }
  const falseAccepts=blocked.filter(q=>{try{E.run(E.plan(q,ctx),ctx);return true}catch{return false}});
  const p=E.plan('Sales by product in North last month',ctx),child=E.plan('Now by channel',ctx,p);
  assert.equal(child.group,'channel');assert.equal(child.period,'2025-11');assert.equal(child.filters.region,'North');assert.equal(child.metric,'revenue');
  assert.deepEqual(E.plan('Orders by region',ctx,child).filters,{});
  assert.throws(()=>E.plan('Top products',ctx),/Which metric/);
  assert.throws(()=>ctx.db.run('CREATE TABLE forbidden (id INTEGER)'));
  assert.throws(()=>E.run({...p,metric:'arbitrary'},ctx));
  assert.throws(()=>E.run({...p,group:'constructor'},ctx));
  assert.throws(()=>E.run({...p,sort:'random'},ctx));
  assert.throws(()=>E.run({...p,limit:101},ctx));
  assert.throws(()=>E.run({...p,filters:{region:'Unknown'}},ctx));
  runs.push({seed,correct:examples.length-misses.length,misses,rejected:blocked.length-falseAccepts.length,falseAccepts});
  ctx.db.close()
 }
 const rows=D.demo(17,5);assert.deepEqual(D.parse(D.csv([D.header,...rows])),rows);
 assert.throws(()=>D.parse('date,revenue\n2025-01-01,10'));
 assert.throws(()=>D.parse(D.csv([D.header,['2025-02-30',...rows[0].slice(1)]])));
 assert.match(D.csv([['=A1']]),/^"'/);
 const special=D.database(SQL,[['2025-01-02',"Sam's, mug",'Home','West','App','C',1,0,2.01]]);
 const p={metric:'margin',group:'none',filters:{product:"Sam's, mug"},sort:'desc',period:'all',limit:10};
 const r=E.run(p,special);assert.equal(r.rows[0].value,null);assert(!r.sql.includes("Sam's"));assert.equal(r.args[0],"Sam's, mug");
 assert.equal(E.plan('Revenue last month',special).period,'2024-12');
 assert.equal(E.run({...p,metric:'profit'},special).rows[0].value,-2.01);
 timings.sort((a,b)=>a-b);
 const report={mode:'offline',questions:examples.length,unsupported:blocked.length,runs,p50_ms:timings[Math.floor(timings.length*.5)],p95_ms:timings[Math.floor(timings.length*.95)],node:process.version};
 console.log(JSON.stringify(report,null,2));fs.writeFileSync(process.argv.includes('--fresh')?'docs/fresh.json':'docs/evaluation.json',JSON.stringify(report,null,2)+'\n');
 assert(runs.every(r=>r.correct>=(process.argv.includes('--fresh')?12:40)&&r.rejected===blocked.length))
}
module.exports={gold};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1})
