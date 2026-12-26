'use client';
import {Suspense,useEffect,useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {Cube,GridFour} from '@phosphor-icons/react';
import {api,base} from '../../lib/api';
import type {Heatmap,Protein,Structure} from '../../components/proteins/types';
import ProteinViewer3D from '../../components/proteins/ProteinViewer3D';
import MutationalHeatmap from '../../components/proteins/MutationalHeatmap';

async function read<T>(url:string,signal?:AbortSignal,init?:RequestInit):Promise<T>{
 const res=await fetch(base+'/api/proteins'+url,{...init,signal,cache:'no-store'});
 if(!res.ok){const err=await res.json().catch(()=>({}));throw Error(typeof err.detail==='string'?err.detail:'Request failed ('+res.status+')')}
 return res.json();
}
function useProteinData<T>(url:string,version=0):{data?:T;error?:string}{
 const [result,set]=useState<{key:string;data?:T;error?:string}>();
 const key=url+'#'+version;
 useEffect(()=>{const ctrl=new AbortController();read<T>(url,ctrl.signal).then(data=>{if(!ctrl.signal.aborted)set({key,data})}).catch(e=>{if(!ctrl.signal.aborted)set({key,error:e.message})});return ()=>ctrl.abort()},[url,key]);
 return result?.key===key?result:{};
}
function Workbench({protein}:{protein:Protein}){
 const query=useSearchParams(), prefix='/'+encodeURIComponent(protein.id);
 const [version,refresh]=useState(0),[uploadError,setError]=useState(''),[busy,setBusy]=useState(false);
 const [runs,setRuns]=useState<string[]>([]),[run,setRun]=useState(''),[round,setRound]=useState(''),[runError,setRunError]=useState('');
 useEffect(()=>{if(protein.kind==='benchmark')api.runs().then(setRuns).catch(e=>setRunError(e.message))},[protein.kind]);
 const structure=useProteinData<Structure>(prefix+'/structure',version);
 const heat=useProteinData<Heatmap>(prefix+'/heatmap'+(run?'?run_id='+encodeURIComponent(run)+(round?'&round_number='+round:''):''));
 const p=Math.min(heat.data?.reference.length??Infinity,Math.max(1,Math.trunc(Number(query.get('position')))||1));
 const selectedAA=query.get('aa')??'A',aa=/^[ACDEFGHIKLMNPQRSTVWY]$/.test(selectedAA)?selectedAA:'A';
 function select(pos:number,a:string){const url=new URL(location.href);url.searchParams.set('position',String(pos));url.searchParams.set('aa',a);history.replaceState(null,'',url)}
 async function upload(file:File){setError('');if(file.size>8*1024*1024){setError('File exceeds 8 MiB');return}setBusy(true);try{await read(prefix+'/structure/upload?filename='+encodeURIComponent(file.name),undefined,{method:'POST',body:file});refresh(v=>v+1)}catch(e){setError(String(e))}finally{setBusy(false)}}
 const view=query.get("view")??"linked";
 return <div className="stack"><nav aria-label="Protein view" className="transport">{["linked","structure","heatmap"].map(v=><button key={v} aria-pressed={view===v} onClick={()=>{const u=new URL(location.href);u.searchParams.set("view",v);history.pushState(null,"",u)}}>{v==="linked"?"Linked view":v==="structure"?"Structure":"Heatmap"}</button>)}</nav><section hidden={view==="heatmap"} className="panel"><h2><Cube size={22}/>Folded structure</h2>
 {structure.data?<ProteinViewer3D key={structure.data.metadata.sha256} data={structure.data} heat={heat.data} position={query.has("position")?p:0} select={pos=>select(pos,aa)}/>:<p role="status">{structure.error??'Loading coordinates…'}</p>}
 <label>Upload PDB or mmCIF <input disabled={busy} type="file" accept=".pdb,.cif" onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);e.target.value=''}}/></label>{uploadError&&<p role="alert">{uploadError}</p>}</section>
 <section hidden={view==="structure"} className="panel"><h2><GridFour size={22}/>Mutational heatmap</h2>{protein.kind==='benchmark'&&<div className="transport"><label>Saved Arena replay <select value={run} onChange={e=>{setRun(e.target.value);setRound('')}}><option value="">Pool only</option>{runs.map(id=><option key={id}>{id}</option>)}</select></label>{run&&<label>Through round <input type="number" min="0" placeholder="Final" value={round} onChange={e=>setRound(e.target.value)}/></label>}{runError&&<span role="alert">{runError}</span>}</div>}
 {heat.data?<MutationalHeatmap data={heat.data} pos={p} aa={aa} select={select}/>:<p role="status">{heat.error??'Loading substitution pool…'}</p>}</section></div>
}
function Browser(){
 const list=useProteinData<Protein[]>(''),query=useSearchParams();
 const selected=query.get('protein')??'hydro_P0A9X9',protein=list.data?.find(p=>p.id===selected)??list.data?.[0];
 return <><h1>Protein explorer</h1><p className="intro">Inspect a folded structure alongside its mutation pool. Select a residue in either view to follow it across both.</p>{list.error&&<p role="alert">{list.error}</p>}{protein?<><label>Protein <select value={protein.id} onChange={e=>{const url=new URL(location.href);url.searchParams.set('protein',e.target.value);url.searchParams.delete('position');url.searchParams.delete('aa');history.pushState(null,'',url)}}>{list.data?.map(p=><option key={p.id} value={p.id}>{p.name} · {p.kind}</option>)}</select></label><Workbench key={protein.id} protein={protein}/></>:<p>{list.data?'No proteins available.':!list.error&&'Loading proteins…'}</p>}</>
}
export default function Proteins(){return <Suspense fallback={<p>Loading proteins…</p>}><Browser/></Suspense>}
