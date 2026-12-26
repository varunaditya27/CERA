'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Heatmap} from './types';
import {ramp} from './types';

export default function MutationalHeatmap({data,pos,aa,select}:{data:Heatmap;pos:number;aa:string;select:(p:number,a:string)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null),scroll=useRef<HTMLDivElement>(null);
 const [hover,setHover]=useState('');const w=12,h=17,top=22;
 const index=useMemo(()=>new Map(data.cells.map(c=>[c.position+c.aa,c])),[data]);
 useEffect(()=>{
  const ctx=canvas.current?.getContext('2d');if(!ctx)return;
  const width=data.reference.length*w;ctx.clearRect(0,0,width,top+20*h);
  ctx.fillStyle='#edf1eb';ctx.fillRect(0,top,width,20*h);
  const scores=data.cells.flatMap(c=>c.zero_shot===undefined?[]:[c.zero_shot]);
  const lo=Math.min(...scores),hi=Math.max(...scores);
  for(const c of data.cells){
   const x=(c.position-1)*w,y=top+data.amino_acids.indexOf(c.aa)*h;
   ctx.fillStyle=c.zero_shot!==undefined?ramp(c.zero_shot,lo,hi):'#aecbbd';ctx.fillRect(x,y,w-1,h-1);
   if(c.revealed!==undefined){ctx.fillStyle='#153c34';ctx.fillRect(x,y,4,4)}
   if(c.active){ctx.fillStyle='#aa5422';ctx.fillRect(x+w-5,y,4,4)}
  }
  ctx.font='11px monospace';ctx.fillStyle='#49645d';
  for(let i=0;i<data.reference.length;i+=10)ctx.fillText(String(i+1),i*w,15);
  ctx.strokeStyle='#0c6755';ctx.lineWidth=2;ctx.strokeRect((pos-1)*w+1,top,w-2,h*20);
  ctx.strokeStyle='#a24c22';ctx.strokeRect((pos-1)*w+1,top+data.amino_acids.indexOf(aa)*h+1,w-2,h-2);
 },[data,pos,aa]);
 useEffect(()=>{const el=scroll.current,x=(pos-1)*w;if(el&&(x<el.scrollLeft||x>el.scrollLeft+el.clientWidth-w))el.scrollLeft=x-el.clientWidth/2},[pos]);
 const cell=index.get(pos+aa),wt=data.reference[pos-1],delta=data.chemistry[wt]?.[aa];
 function point(e:React.MouseEvent<HTMLCanvasElement>){const rect=e.currentTarget.getBoundingClientRect();return {p:1+Math.floor((e.clientX-rect.left)/w),a:data.amino_acids[Math.floor((e.clientY-rect.top-top)/h)]}}
 return <><p className="caption">{data.coverage==='full_dms'?'Full DMS · model deltas for all 20 substitutions per position.':'Pool only · green cells occur in the indexed pool. Blank cells have no observation.'} Dark corners mark revealed scores. Amber corners mark active picks.</p>
 <div style={{display:'flex'}}><div aria-hidden style={{paddingTop:top,width:20,font:'12px monospace'}}>{Array.from(data.amino_acids,a=><div key={a} style={{height:h}}>{a}</div>)}</div><div className="scroll" ref={scroll}><canvas aria-label="Mutational heatmap. Use the position and amino acid controls below for keyboard selection." ref={canvas} width={w*data.reference.length} height={top+20*h} style={{maxWidth:'none'}} onMouseLeave={()=>setHover('')} onMouseMove={e=>{const {p,a}=point(e);setHover(a?data.reference[p-1]+p+a:'')}} onClick={e=>{const {p,a}=point(e);if(a)select(p,a)}} title={hover}/></div></div>
 <div className="transport"><label>Position <input type="number" min={1} max={data.reference.length} value={pos} onChange={e=>{const p=Number(e.target.value);if(p>=1&&p<=data.reference.length)select(p,aa)}}/></label><label>Amino acid <select value={aa} onChange={e=>select(pos,e.target.value)}>{Array.from(data.amino_acids,a=><option key={a}>{a}</option>)}</select></label></div>
 <section className="panel"><h3>{wt}{pos}{aa}</h3><p>Zero-shot {cell?.zero_shot?.toFixed(3)??'—'} · Predicted {cell?.predicted?.toFixed(3)??'—'} · Revealed {cell?.revealed?.toFixed(3)??'—'}</p>{cell?.uncertainty!==undefined&&<p>Prediction SD ±{cell.uncertainty.toFixed(3)}</p>}{delta&&<p className="caption">Δ charge {delta.charge.toFixed(1)} · Δ hydropathy {delta.hydropathy.toFixed(1)} · Δ mass {delta.mass.toFixed(2)} Da · BLOSUM62 {delta.blosum62}</p>}</section></>;
}