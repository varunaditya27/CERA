'use client';
import {Suspense,useEffect,useMemo,useRef,useState} from 'react';
import Link from 'next/link';
import {useParams,useSearchParams} from 'next/navigation';
import {Flag,SlidersHorizontal,ChartScatter,Table,ArrowLeft} from '@phosphor-icons/react';
import {useGSAP} from '@gsap/react';
import gsap from 'gsap';
import {datasets,molecules,type Compound,type Id,type Race} from '../../../lib/molecules';
import Playback from '../../../components/arena/Playback';
import {Details} from '../../../components/molecules/Compound';
import Explorer from '../../../components/molecules/Explorer';
import Compounds from '../../../components/molecules/Compounds';
import './workspace.css';

const views=[['arena','Molecule Arena',Flag],['explorer','Chemical Space Explorer',ChartScatter],['compounds','Compounds',Table]] as const;
const defaults={seed:0,initial_size:8,rounds:3,batch_size:4,beta:1,uncertainty_penalty:.5,distance_penalty:.3,diversity_bonus:.1};
const fields:[keyof typeof defaults,string,number,number][]=[['seed','Seed',0,4294967295],['initial_size','Initial pool',2,128],['rounds','Rounds',1,20],['batch_size','Batch size',1,16]];

function Workspace({id}:{id:Id}){
 const query=useSearchParams();
 const view=views.find(v=>v[0]===query.get('view'))?.[0]??'arena';
 const [title,property,unit]=datasets[id];
 const [rows,setRows]=useState<Compound[]>([]),[error,fail]=useState(''),[progress,wait]=useState('');
 const [settings,configure]=useState(defaults),[chosen,select]=useState(['random','greedy']);
 const [runs,show]=useState<Race[]>([]),[round,setRound]=useState(0);
 const container=useRef<HTMLDivElement>(null);
 useGSAP(()=>{if(!matchMedia('(prefers-reduced-motion: reduce)').matches)gsap.from(container.current,{opacity:0,y:6,duration:.25,clearProps:'all'})},[view]);
 useEffect(()=>{
  let live=true;
  molecules.explorer(id).then(d=>{if(live)setRows(d.compounds)}).catch(e=>{if(live)fail(e.message)});
  return ()=>{live=false};
 },[id]);
 const index=useMemo(()=>new Map(rows.map(c=>[c.compound_id,c])),[rows]);
 const picks=useMemo(()=>new Set(runs.flatMap(r=>r.rounds.slice(0,round).flatMap(x=>x.picks.map(p=>p.variant_id)))),[runs,round]);
 async function race(){
  fail('');
  const results:Race[]=[];
  try{
   for(const strategy of chosen){
    wait('Replaying '+strategy+'…');
    results.push(await molecules.run({dataset:id,strategy,...settings}));
   }
  }catch(e){fail(String(e))}
  finally{show(results);setRound(0);wait('')}
 }
 return <div className="chem-work">
 <Link className="legend" href="/molecules"><ArrowLeft/> Molecules</Link>
 <h1>{title}</h1><p className="intro">{property} · {unit} · {rows.length?rows.length.toLocaleString('en')+' compounds':'Local benchmark'}</p>
 <nav className="chem-tabs" aria-label="Workspace views">{views.map(([key,label,Icon])=><Link key={key} href={'?view='+key} scroll={false} aria-current={view===key?'page':undefined}><Icon/>{label}</Link>)}</nav>
 {error&&<p role="alert" className="panel">{error}</p>}
 {progress&&<p role="status">{progress}</p>}
 {!rows.length&&!error&&<p role="status">Loading molecular fingerprints and descriptors…</p>}
 {!!rows.length&&<div ref={container}>
 <div hidden={view!=='arena'}><div className="arena">
 <section className="panel controls"><h2><SlidersHorizontal/> Race controls</h2>
 <form onSubmit={e=>{e.preventDefault();void race()}}><fieldset disabled={!!progress}>
 <h3>Strategies</h3><div className="checks">{['random','greedy','ucb','conservative','rf_ucb'].map(s=><label key={s}><input type="checkbox" checked={chosen.includes(s)} onChange={e=>select(e.target.checked?[...chosen,s]:chosen.filter(v=>v!==s))}/>{s}</label>)}</div>
 <div className="numbers">{fields.map(([k,label,min,max])=><label key={k}>{label}<input type="number" required min={min} max={max} value={Number.isNaN(settings[k])?'':settings[k]} onChange={e=>configure({...settings,[k]:e.target.valueAsNumber})}/></label>)}</div>
 <button className="cta" disabled={!chosen.length}><Flag/>Run Race</button></fieldset></form>
 <p className="caption">Each strategy starts with the same measured pool. This replay maximizes {unit}. Higher values alone do not establish drug suitability.</p></section>
 <div><Playback runs={runs} key={runs.map(r=>r.run_id).join()} onRound={setRound} paused={view!=='arena'} renderPicks={n=><div className="pickgrid">{runs.map(r=><div key={r.run_id}><h3>{r.config.strategy}</h3>{r.rounds[n-1].picks.map(p=>{
 const c=index.get(p.variant_id);
 return <article className="panel" key={p.variant_id}><p>Predicted {p.predicted_mean.toFixed(2)} ± {p.predicted_std.toFixed(2)} {unit} (1 SD)</p><strong>Revealed {p.revealed_score.toFixed(2)} {unit}</strong>{c&&<Details id={id} c={c}/>}</article>
 })}</div>)}</div>}/></div></div></div>
 {view==='explorer'&&<Explorer id={id} rows={rows} picks={picks}/>}
 {view==='compounds'&&<Compounds id={id} rows={rows}/>}
 </div>}</div>
}
export default function Page(){
 const {id}=useParams<{id:string}>();
 if(!Object.hasOwn(datasets,id))return <Link href="/molecules">Unknown dataset. Return to Molecules.</Link>;
 return <Suspense fallback={<p>Loading workspace…</p>}><Workspace key={id} id={id as Id}/></Suspense>
}