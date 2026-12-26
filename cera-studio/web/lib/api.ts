export const base = (process.env.NEXT_PUBLIC_STUDIO_API || 'http://127.0.0.1:8001').replace(/\/$/,'');
export type Dataset={id:string;variants:number;cache:string;zero_shot:boolean};
export type Config={dataset:string;strategy:string;seed:number;initial_size:number;rounds:number;batch_size:number;max_mutations:number;beta:number;uncertainty_penalty:number;distance_penalty:number;diversity_bonus:number};
export type PickRow={variant_id:string;predicted_mean:number;predicted_std:number;revealed_score:number;top10pct_hit?:boolean};
export type Round={round:number;picks:PickRow[];best_so_far:number;simple_regret:number;cumulative_top10pct_hits:number;within_1std_rate:number;batch_best:number;cumulative_new_measurements:number};
export type Run={run_id:string;config:Config;initial_pool:string[];fingerprints:Record<string,string>;initial_best?:number;initial_regret?:number;rounds:Round[];within_1std_rate_definition:string};
export async function request<T>(path:string,init?:RequestInit):Promise<T>{
 const r=await fetch(base+'/api/'+path,{cache:'no-store',...init});
 if(!r.ok){const e=await r.json().catch(()=>({}));throw Error('HTTP '+r.status+(typeof e.detail==='string'?' · '+e.detail:''))}
 return r.json();
}
export const api={health:()=>request<{cera_root_readable:boolean;cera_api_reachable:boolean}>('health'),datasets:()=>request<Dataset[]>('arena/datasets'),strategies:()=>request<string[]>('arena/strategies'),runs:()=>request<string[]>('arena/runs'),load:(id:string)=>request<Run>('arena/runs/'+encodeURIComponent(id)),race:(config:Config)=>request<Run>('arena/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(config)})};
