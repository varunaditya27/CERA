export type Protein = {id:string; name:string; kind:string};
export type Site = {chain:string; resi:number};
export type Structure = {coordinates:string;metadata:{format:'pdb'|'cif';sha256:string;source_url:string|null;plddt_available:boolean;residue_map:Site[]}};
export type Cell = {position:number; aa:string; pool:boolean; zero_shot?:number; revealed?:number; predicted?:number; uncertainty?:number; active?:boolean};
export type Heatmap = {reference:string;amino_acids:string;coverage:'pool_only'|'full_dms';cells:Cell[];chemistry:Record<string,Record<string,{charge:number;hydropathy:number;mass:number;blosum62:number}>>};
export function ramp(value:number,min:number,max:number){
 const t=max===min?.5:Math.max(0,Math.min(1,(value-min)/(max-min)));
 const rgb=[206,231,211].map((a,i)=>Math.round(a+([12,103,85][i]-a)*t));
 return 'rgb('+rgb.join(',')+')';
}
