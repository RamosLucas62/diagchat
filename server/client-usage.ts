import type {DB} from './db.js';

// Call before updating the plan, inside the same transaction as the client edit.
export async function prepareClientUsage(db:DB,clientId:string,monthlyLimit:number) {
 const [client]=(await db.query('select monthly_limit from app.clients where id=$1 for update',[clientId])).rows;
 if(!client)throw new Error('Cliente não encontrado.');
 await db.query('select app.ensure_usage($1)',[clientId]);

 // The open month may have its own limit. Only a change to the plan replaces it.
 if(client.monthly_limit!==monthlyLimit){
  await db.query('update app.usage set monthly_limit=$2 where client_id=$1 and period=app.current_period()',[clientId,monthlyLimit]);
 }
}
