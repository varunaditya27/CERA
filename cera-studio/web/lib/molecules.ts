import {base,request,type Config,type Run} from './api';

export const datasets = {
 esol: ['ESOL','Water solubility','logS mol/L'],
 freesolv: ['FreeSolv','Hydration free energy','kcal/mol'],
 lipophilicity: ['Lipophilicity','Octanol–water distribution','logD'],
} as const;
export type Id = keyof typeof datasets;
export type Compound = {compound_id:string; smiles:string; xy:[number,number]; descriptors:Record<'mw'|'logp'|'hbd'|'hba'|'tpsa'|'rotatable'|'qed'|'ro5_violations',number>};
type Catalog = {id:Id; unit:string; compounds?:number; unavailable?:string};
type Settings = Omit<Config,'max_mutations'>;
export type Race = Omit<Run,'config'> & {config:Settings;unit:string};
export const molecules = {
 status:()=>request<{rdkit_version:string;datasets:Record<Id,string>}>('molecules/status'),
 catalog:()=>request<Catalog[]>('molecules/datasets'),
 explorer:(id:Id)=>request<{projection:string;compounds:Compound[]}>('molecules/datasets/'+id+'/explorer'),
 run:(config:Settings)=>request<Race>('molecules/arena/run',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(config)}),
 image:(id:Id,c:Compound)=>base+'/api/molecules/datasets/'+id+'/compound/'+c.compound_id+'/svg?background=%23ffffff&foreground=%23112e29',
};
