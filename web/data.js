'use strict';
const DataKit=(()=>{
const header=['date','product','category','region','channel','customer','units','revenue','cost'];
function demo(seed=17,count=2400){
 let s=seed;
 const rand=n=>{s=(1664525*s+1013904223)>>>0;return Math.floor(s/4294967296*n)};
 const products=[['Studio headphones','Audio',3499],['Pocket speaker','Audio',2199],['Desk lamp','Home',1699],['Travel mug','Home',799],['Day backpack','Travel',1899],['Power bank','Travel',1299],['Wireless mouse','Office',1199],['Mechanical keyboard','Office',2699]];
 return Array.from({length:count},(_,i)=>{
   const [name,cat,price]=products[rand(8)],m=i%12,units=1+rand(3);
   const day=new Date(Date.UTC(2025,m,1+rand(28))).toISOString().slice(0,10);
   return [day,name,cat,['North','South','West','East'][rand(4)],['Web','App','Store'][rand(3)],'C'+(1000+rand(480)),units,units*(price-rand(150)),units*Math.round(price*(.48+rand(35)/100))];
 });
}
function parse(text){
 if(text.length>2000000||text.includes('\0'))throw Error('Use a UTF-8 CSV smaller than 2 MB.');
 text=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
 let rows=[],row=[],field='',quoted=false,end=false;
 for(let i=0;i<=text.length;i++){
  const c=text[i]??'\n';
  if(quoted){if(c==='"'){if(text[i+1]==='"'){field+='"';i++}else{quoted=false;end=true}}else field+=c;continue}
  if(c===','||c==='\n'){
    row.push(field.trim());field='';end=false;
    if(row.length>9)throw Error('Too many columns. Download the template.');
    if(c==='\n'){if(row.length>1||row[0])rows.push(row);row=[]}
    if(rows.length>10001)throw Error('10,000 orders maximum.');
  }else if(c==='"'&&!field&&!end)quoted=true;
  else if(end||c==='"')throw Error('Check CSV quoting.');
  else field+=c;
 }
 if(quoted||rows.length<2)throw Error('Expected a header and one or more complete rows.');
 const names=rows.shift().map(v=>v.toLowerCase());
 if(names.length!==9||header.some(n=>!names.includes(n)))throw Error('Use these columns: '+header.join(', '));
 const map=header.map(n=>names.indexOf(n));
 return rows.map((r,i)=>{
  const a=map.map(j=>r[j]),date=new Date(a[0]+'T00:00:00Z');
  if(r.length!==9||a.some(v=>!v||v.length>75||/[\x00-\x1f]/.test(v))||!/^\d{4}-\d{2}-\d{2}$/.test(a[0])||isNaN(date)||date.toISOString().slice(0,10)!==a[0]||
   !/^[1-9]\d{0,5}$/.test(a[6])||a.slice(7).some(v=>!/^\d{1,8}(\.\d{1,2})?$/.test(v)))throw Error('Invalid order at row '+(i+2)+'. Check dates, positive units and nonnegative amounts.');
  return [...a.slice(0,6),...a.slice(6).map(Number)]
 });
}
function database(SQL,rows){
 const db=new SQL.Database(), ids=new Map(),values={product:new Set(),category:new Set(),region:new Set(),channel:new Set()};
 db.run('CREATE TABLE products(id INTEGER PRIMARY KEY, product TEXT UNIQUE, category TEXT); CREATE TABLE orders(id INTEGER PRIMARY KEY, date TEXT, product_id INTEGER, region TEXT, channel TEXT, customer TEXT, units INTEGER, revenue_paise INTEGER, cost_paise INTEGER); BEGIN');
 const prod=db.prepare('INSERT INTO products VALUES(?,?,?)'),order=db.prepare('INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?)');
 let first=rows[0][0],last=first;
 try{
  for(const [i,[date,product,category,region,channel,customer,u,r,c]] of rows.entries()){
   if(!ids.has(product)){ids.set(product,[ids.size+1,category]);prod.run([ids.size,product,category])}
   const [id,cat]=ids.get(product);
   if(category!==cat)throw Error('One product cannot belong to multiple categories.');
   order.run([i+1,date,id,region,channel,customer,u,Math.round(r*100),Math.round(c*100)]);
   for(const [k,v] of Object.entries({product,category,region,channel}))values[k].add(v);
   if(date<first)first=date;if(date>last)last=date;
  }
  prod.free();order.free();db.run('COMMIT; PRAGMA query_only=ON;');
  return {db,first,last,count:rows.length,values:Object.fromEntries(Object.entries(values).map(([k,v])=>[k,[...v].sort()]))}
 }catch(e){db.close();throw e}
}
function csv(rows){
 return rows.map(row=>row.map(v=>{
  let s=String(v??'');if(typeof v==='string'&&/^\s*[=+@\-\t\r\n＝＋－＠]/u.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"'
 }).join(',')).join('\r\n')
}
return {header,parse,demo,database,csv}
})();
if(typeof module!=='undefined')module.exports=DataKit;
