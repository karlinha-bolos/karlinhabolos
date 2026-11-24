import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "@/db";
import { auditLogs, cakeStockMovements, flavors, productionBatches } from "@/db/schema";
import { getAuthenticatedUser } from "@/lib/auth";
export const runtime = "nodejs";
async function manager(){const user=await getAuthenticatedUser();return user&&user.role!=="driver"?user:null;}
function money(value:unknown):number|null{const raw=typeof value==="number"?String(value):typeof value==="string"?value.trim().replace(",","."):"";if(!/^\\d+(?:\\.\\d{1,2})?$/.test(raw))return null;const n=Number(raw);return Number.isFinite(n)&&n>=0?n:null;}
export async function GET(){
 try{
  if(!await manager())return NextResponse.json({error:"Acesso não autorizado."},{status:401});
  const db=getDb();
  const flavorRows=await db.select({id:flavors.id,name:flavors.name}).from(flavors).where(eq(flavors.active,true)).orderBy(asc(flavors.name));
  const batches=await db.select({id:productionBatches.id,batchCode:productionBatches.batchCode,flavorId:productionBatches.flavorId,flavorName:flavors.name,size:productionBatches.size,quantityProduced:productionBatches.quantityProduced,manufacturedAt:productionBatches.manufacturedAt,expiresAt:productionBatches.expiresAt,totalCost:productionBatches.totalCost,status:productionBatches.status})
   .from(productionBatches).innerJoin(flavors,eq(productionBatches.flavorId,flavors.id)).orderBy(desc(productionBatches.manufacturedAt)).limit(100);
  const movements=await db.select({size:cakeStockMovements.size,movementType:cakeStockMovements.movementType,quantity:cakeStockMovements.quantity}).from(cakeStockMovements);
  const stock={small:0,large:0};
  for(const m of movements){const sign=["production","return","adjustment"].includes(m.movementType)?1:-1;stock[m.size]+=sign*Number(m.quantity);}
  return NextResponse.json({flavors:flavorRows,batches,stock},{headers:{"Cache-Control":"no-store"}});
 }catch{return NextResponse.json({error:"Não foi possível carregar a produção."},{status:500});}
}
export async function POST(request:NextRequest){
 try{
  const user=await manager();if(!user)return NextResponse.json({error:"Acesso não autorizado."},{status:401});
  const body=await request.json();
  const flavorId=typeof body.flavorId==="string"?body.flavorId:"";
  const size=body.size;
  const quantity=Number(body.quantity);
  const manufacturedAt=typeof body.manufacturedAt==="string"?body.manufacturedAt:"";
  const expiresAt=typeof body.expiresAt==="string"?body.expiresAt:"";
  const totalCost=money(body.totalCost??"0");
  if(!flavorId||!["small","large"].includes(size)||!Number.isInteger(quantity)||quantity<1||quantity>10000||!/^\\d{4}-\\d{2}-\\d{2}$/.test(manufacturedAt)||!/^\\d{4}-\\d{2}-\\d{2}$/.test(expiresAt)||expiresAt<manufacturedAt||totalCost===null){
   return NextResponse.json({error:"Confira sabor, tamanho, quantidade, datas e custo."},{status:400});
  }
  const db=getDb();
  const [flavor]=await db.select({id:flavors.id,name:flavors.name}).from(flavors).where(and(eq(flavors.id,flavorId),eq(flavors.active,true))).limit(1);
  if(!flavor)return NextResponse.json({error:"Sabor não encontrado ou inativo."},{status:404});
  const id=randomUUID(),batchCode=`BK-${manufacturedAt.replaceAll("-","")}-${id.slice(0,8).toUpperCase()}`;
  await db.transaction(async tx=>{
   await tx.insert(productionBatches).values({id,batchCode,flavorId,size,quantityProduced:quantity,manufacturedAt,expiresAt,totalCost:totalCost.toFixed(2),createdBy:user.id,status:"available"});
   await tx.insert(cakeStockMovements).values({id:randomUUID(),size,movementType:"production",quantity,batchId:id,referenceId:id,notes:`Produção lote ${batchCode}`,createdBy:user.id});
   await tx.insert(auditLogs).values({id:randomUUID(),userId:user.id,action:"create",entity:"production_batch",entityId:id,before:null,after:{batchCode,flavorId,flavorName:flavor.name,size,quantity,manufacturedAt,expiresAt,totalCost},reason:"Registro de produção e entrada no estoque"});
  });
  return NextResponse.json({success:true,batch:{id,batchCode,flavorName:flavor.name,size,quantityProduced:quantity,manufacturedAt,expiresAt,totalCost}},{status:201});
 }catch{return NextResponse.json({error:"Não foi possível registrar a produção."},{status:500});}
}
