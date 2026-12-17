import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareClientUsage} from '../server/client-usage.js';

process.env.DEMO_MODE='true';
const {query,transaction}=await import('../server/db.js');

test('salvar o cadastro preserva o ajuste do mês e a renovação usa a franquia do plano',async()=>{
 await query(`create or replace function app.current_period() returns date language sql stable as $$ select date '2025-12-01' $$`);
 const [{id}]=await query(`insert into app.clients(name,email,waba_id,phone_id,token_enc,secret_enc,verify_token,throughput,plan_name,monthly_limit,monthly_fee,overage_mode,overage_rate,portal_hash)
  values('Teste','teste@example.com','1','2','x','x','x',80,'Plano',1000,100,'block',0.08,'teste') returning id`);
 const edit=(limit:number)=>transaction(async db=>{
  await prepareClientUsage(db,id,limit);
  await db.query('update app.clients set monthly_limit=$2,throughput=90 where id=$1',[id,limit]);
 });
 const cycles=()=>query(`select period::text,monthly_limit,accepted,reserved from app.usage where client_id=$1 order by period`,[id]);

 await query('select app.ensure_usage($1)',[id]);
 await query('update app.usage set monthly_limit=900,accepted=350,reserved=2 where client_id=$1',[id]);
 const december={period:'2025-12-01',monthly_limit:900,accepted:350,reserved:2};
 await edit(1000);
 await edit(1000);
 assert.deepEqual(await cycles(),[december]);

 await query(`create or replace function app.current_period() returns date language sql stable as $$ select date '2026-01-01' $$`);
 await query('select app.ensure_usage($1)',[id]);
 const january={period:'2026-01-01',monthly_limit:1000,accepted:0,reserved:0};
 assert.deepEqual(await cycles(),[december,january]);
 await edit(1200);
 assert.deepEqual(await cycles(),[december,{...january,monthly_limit:1200}]);
});
