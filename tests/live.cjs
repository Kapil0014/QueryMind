// Optional live evaluation. Run the FastAPI server with an installed Ollama model first.
const D=require('../web/data'),E=require('../web/engine'),init=require('../web/sql-asm');
const {gold}=require('./evaluate.cjs'),questions=require('./fresh.json');
const fs=require('node:fs');
(async()=>{
 const rows=D.demo(),ctx=D.database(await init(),rows),results=[];
 for(const item of questions){
  const response=await fetch('http://127.0.0.1:8000/api/plan',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:item[0],latest:ctx.last})});
  if(!response.ok)throw Error('Local gateway HTTP '+response.status+' — check uvicorn and Ollama.');
  const decision=await response.json();
  let outcome='clarification';
  if(decision.plan){
   try{
    const got=E.run(decision.plan,ctx).rows,target=gold(rows,item);
    outcome=got.length===target.length&&got.every((r,i)=>r.label===target[i].label&&r.records===target[i].records&&Math.abs(r.value-target[i].value)<.001)?'match':'mismatch'
   }catch{outcome='invalid'}
  }
  results.push({question:item[0],outcome,...decision});console.log(item[0],outcome);
 }
 fs.writeFileSync('docs/live.json',JSON.stringify(results,null,2));
 console.log(results.filter(x=>x.outcome==='match').length,'matches out of',results.length)
})().catch(e=>{console.error(e.message);process.exitCode=1})
