'use strict';
const Engine=(()=>{
const model=typeof module!=='undefined'?require('./model'):intent;
const metrics={
 revenue:'SUM(o.revenue_paise) / 100.0',
 profit:'SUM(o.revenue_paise - o.cost_paise) / 100.0',
 orders:'COUNT(*)',customers:'COUNT(DISTINCT o.customer)',units:'SUM(o.units)',
 aov:'AVG(o.revenue_paise) / 100.0',
 margin:'100.0 * SUM(o.revenue_paise - o.cost_paise) / NULLIF(SUM(o.revenue_paise), 0)'
};
const groups={product:'p.product',category:'p.category',region:'o.region',channel:'o.channel',month:"substr(o.date,1,7)",day:'o.date',none:"'Total'"};
const months='january february march april may june july august september october november december'.split(' ');
const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const reject=msg=>{throw new Error(msg)};
function classify(q){
 const tokens=new Set(q.match(/[a-z]+/g)||[]);
 const feats=model.vocab.map((v,i)=>tokens.has(v)?i:-1).filter(i=>i>=0);
 if(!feats.length)return null;
 const scores=model.weights.map((w,i)=>feats.reduce((a,j)=>a+w[j],model.bias[i]));
 return model.labels[scores.indexOf(Math.max(...scores))];
}
function safeQuestion(q){
 if(typeof q!=='string'||!q.trim()||q.length>240)reject('Ask one question, up to 240 characters.');
 if(/;|--|\/\*|\b(drop|delete|update|insert|alter|pragma|attach|detach|select|truncate|execute|ignore|override|sql|replace|union)\b/i.test(q))reject('Use a plain analytics question. Raw SQL and changes are disabled.');
}
function plan(question,ctx,prev=null){
 safeQuestion(question);
 if(/[^a-zA-Z0-9 ,?.!'-]/.test(question))reject('Offline questions support English or Roman Hindi.');
 let q=question.toLowerCase().trim().replace(/[?!.,]/g,' ').replace(/\s+/g,' ').trim();
 if(/\d[.]\d/.test(question)||/\b\d{4}-\d/.test(q))reject('Use a month name and year, for example March 2025.');
 q=q.replace(/\bmost profitable\b/g,'profit').replace(/\bprofits\b/g,'profit').replace(/\brevenue did we earn\b/g,'revenue').replace(/\bhow much did (.+) bring in$/,'revenue by $1').replace(/\bby each\b/g,'by').replace(/\bhow many orders\b/g,'orders').replace(/\bavg order value\b/g,'average order value');
 const follow=/^(and |now |what about |same |only |instead |by |for |just |aur |break (it |that )?down)/.test(q);
 if(follow&&!prev)reject('Start with a metric such as revenue by product.');
 if(/\b(forecast|predict|why|median|growth|increase|decrease|difference|excluding|exclude|except|not|between|quarter|yesterday|week|today|yoy|mom|yearly|cost|returns|refunds|discount|price|before|after|more than|less than|greater than|above|below|versus|vs|or|without|last \d+|past|previous year|last year|best selling)\b|[<>]/.test(q))
   reject('That operation is outside the offline grammar. Try one metric, one breakdown and one month.');
 if(/\b(by|in|for|from)$/.test(q))reject('Specify a field or filter.');
 const p=follow?{...prev,filters:{...prev.filters}}:{metric:null,group:'none',filters:{},period:'all',sort:'desc',limit:10};
 if(/\b(all regions|all channels|all products|all categories|clear filters)\b/.test(q))p.filters={};
 const words=s=>' '+s+' ';
 const choices=[];
 for(const [key,values] of Object.entries(ctx.values)){
  const matched=values.filter(v=>words(q).includes(words(v.toLowerCase()))).sort((a,b)=>b.length-a.length);
  if(matched.length>1)reject('Choose one '+key+' filter at a time.');
  if(matched.length){p.filters[key]=matched[0];choices.push(matched[0].toLowerCase())}
 }
 for(const v of choices)q=words(q).replace(words(v),' ').trim();
 const year=q.match(/\b(19\d\d|20\d\d)\b/g)||[];
 let mon=months.filter(m=>new RegExp('\\b'+m+'\\b').test(q));
 if(year.length>1||mon.length>1)reject('Select one period at a time.');
 if(/all time|full year|all months/.test(q))p.period='all';
 else if(/last month|previous month|pichle mahine|this month|latest month/.test(q)){
  const d=new Date(ctx.last.slice(0,7)+'-01T00:00:00Z');
  if(/last month|previous month|pichle mahine/.test(q))d.setUTCMonth(d.getUTCMonth()-1);
  p.period=d.toISOString().slice(0,7)
 }else if(mon.length)p.period=(year[0]||ctx.last.slice(0,4))+'-'+String(months.indexOf(mon[0])+1).padStart(2,'0');
 else if(year.length)p.period=year[0];
 q=q.replace(/\b(last month|previous month|latest month|this month|pichle mahine|all time|all months|full year|clear filters)\b/g,' ').replace(/\b(19|20)\d\d\b/g,' ');
 for(const m of mon)q=q.replace(m,' ');
 const dimensions=[['product',/\b(products?|items? wise)\b/],['category',/\b(categor(y|ies))\b/],['channel',/\bchannels?\b/],['region',/\b(regions?|regional)\b/],['day',/\b(days?|daily)\b/],['month',/\b(months?|monthly|trend)\b/]].filter(([,r])=>r.test(q));
 if(dimensions.length>1)reject('Choose a single breakdown, for example by month or by product.');
 if(dimensions.length){p.group=dimensions[0][0];p.sort=['month','day'].includes(p.group)?'asc':'desc';p.limit=p.group==='day'||p.group==='month'?100:10}
 if(/\b(overall|grand total)\b/.test(q)){p.group='none';p.sort='desc';p.limit=10}
 const rank=q.match(/\b(top|bottom|highest|lowest|best|worst)(?:\s+(\d+))?\b/);
 if(rank){
  if(p.group==='none')reject('Rank which field? Try top 5 products by revenue.');
  p.sort=/bottom|lowest|worst/.test(rank[1])?'asc':'desc';
  p.limit=Number(rank[2]||(/top|bottom/.test(rank[1])?5:1))
 }
 let metricText=q.replace(/\b(profit margin|gross margin|profit percentage|profit as a percentage of revenue)\b/g,'margin').replace(/\b(average order value|average order amount|revenue per order|average basket size|average sale value|average transaction value|mean order value|average ticket size)\b/g,'aov').replace(/sales volume/g,'units').replace(/\bsold\b/g,' ');
 if(/\b(average|avg|mean)\b/.test(metricText))reject('For averages, ask for average order value.');
 const explicit=[/\b(revenue|sales|sale|turnover|income|bikri)\b/,/\b(profit|munafa|profitability)\b/,/\b(units|quantity|pieces|items)\b/,/\b(orders?|purchases|transactions)\b/,/\baov\b/,/\bmargin\b/,/\b(customers?|buyers|shoppers)\b/].filter(r=>r.test(metricText));
 if(explicit.length>1)reject('Choose one metric per question.');
 const signal=metricText.replace(/\border\b/g,'orders').replace(/\b(products?|how|much|of|we|did|kitna|kitni|kitne|total|many|a|per|count|number|value|amount|by)\b/g,' ');
 const m=explicit.length||/\b(earnings|sell|money|volumes?)\b/.test(signal)?classify(signal):null;
 if(m)p.metric=m;
 if(follow&&!m&&!dimensions.length&&!rank&&!choices.length&&!mon.length&&!year.length&&p.period===prev.period&&JSON.stringify(p.filters)===JSON.stringify(prev.filters))reject('Choose what to change, for example “Now by region”.');
 if(!p.metric)reject('Which metric? Specify revenue, units, orders, customers, profit, margin or average order value.');
 const allowed=new Set(('show me a the by for in from of at on how many much did we sell give tell list all total sum per is are what was were our with and now about same only instead just aur break it that down into compare across overall grand to top bottom best worst highest lowest rank ranked each group grouped wise split get find please which had has have this us value sell their ka ki ke mein se batao dikhao hui kya hua kitna kitni kitne region regions regional channel channels product products category categories month months monthly trend day days daily item').split(' '));
 const unknown=(metricText.match(/[a-z0-9]+/g)||[]).filter(w=>!allowed.has(w)&&!model.vocab.includes(w)&&!(rank&&w===rank[2]));
 if(unknown.length)reject('I could not map “'+unknown[0]+'”. Check available filters or use the query builder.');
 if(/\b(top|bottom|highest|lowest|best|worst)\b/.test(q)&&['month','day'].includes(p.group))reject('Use a chronological trend for time series.');
 return validate(p,ctx)
}
function validate(p,ctx){
 const fields=['metric','group','period','sort','limit','filters'];
 if(!p||typeof p!=='object'||Object.keys(p).length!==fields.length||!fields.every(k=>own(p,k))||
 !own(metrics,p.metric)||!own(groups,p.group)||!['asc','desc'].includes(p.sort)||
 !Number.isInteger(p.limit)||p.limit<1||p.limit>100||typeof p.period!=='string'||
 !/^(all|\d{4}(-(0[1-9]|1[0-2]))?)$/.test(p.period)||!p.filters||Array.isArray(p.filters)||typeof p.filters!=='object')reject('Invalid plan. Pick a limit from 1 to 100 and supported fields.');
 for(const [key,v] of Object.entries(p.filters)){
  if(!own(ctx.values,key)||!['product','category','region','channel'].includes(key)||!ctx.values[key].includes(v))reject('Unknown filter. Choose an existing value.')
 }
 return p
}
function compile(p,ctx){
 validate(p,ctx);
 const where=[],args=[];
 for(const [key,v] of Object.entries(p.filters)){where.push(groups[key]+' = ?');args.push(v)}
 if(p.period!=='all'){where.push('o.date LIKE ?');args.push(p.period+'-%')}
 const order=['month','day'].includes(p.group)?'label ASC':'value '+p.sort.toUpperCase()+', label ASC';
 const sql='SELECT '+groups[p.group]+' AS label,\n       ROUND('+metrics[p.metric]+', 2) AS value,\n       COUNT(*) AS records\nFROM orders AS o\nJOIN products AS p ON p.id = o.product_id'+
 (where.length?'\nWHERE '+where.join(' AND '):'')+'\nGROUP BY 1\nORDER BY '+order+'\nLIMIT ?';
 return {sql,args:[...args,p.limit]}
}
function run(p,ctx){
 const {sql,args}=compile(p,ctx),stmt=ctx.db.prepare(sql),rows=[];
 try{stmt.bind(args);while(stmt.step())rows.push(stmt.getAsObject())}finally{stmt.free()}
 return {sql,args,rows,plan:p}
}
return {plan,validate,compile,run,metrics,groups,safeQuestion,classify}
})();
if(typeof module!=='undefined')module.exports=Engine;
