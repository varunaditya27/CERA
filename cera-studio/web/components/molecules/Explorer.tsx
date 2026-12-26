'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Compound,Id} from '../../lib/molecules';
import {Details} from './Compound';

export default function Explorer({id,rows,picks}:{id:Id;rows:Compound[];picks:Set<string>}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const [chosen,set]=useState(0),[hover,preview]=useState<number|null>(null),[width,resize]=useState(600);
 const selected=hover??chosen;
 const points=useMemo(()=>{
  function axis(dim:number,span:number){
   const values=rows.map(c=>c.xy[dim]),lo=Math.min(...values),range=Math.max(...values)-lo||1;
   return values.map(n=>(n-lo)/range*span);
  }
  const x=axis(0,width-82),y=axis(1,355);
  return rows.map((c,i)=>({x:x[i]+54,y:380-y[i],active:picks.has(c.compound_id)}));
 },[width,rows,picks]);
 useEffect(()=>{
  const el=canvas.current!;
  const observer=new ResizeObserver(()=>resize(el.clientWidth));
  observer.observe(el);
  return ()=>observer.disconnect();
 },[]);
 useEffect(()=>{
  const el=canvas.current!,ctx=el.getContext('2d')!;
  const ratio=Math.min(window.devicePixelRatio,2);
  el.width=width*ratio;el.height=438*ratio;ctx.scale(ratio,ratio);
  ctx.strokeStyle='#d2ddd4';ctx.fillStyle='#49645d';ctx.font='12px monospace';
  ctx.fillText('PC1',width/2,427);
  ctx.fillText('PC2',4,204);
  for(let i=0;i<=5;i++){
   const x=40+(width-52)*i/5,y=12+i*77;
   ctx.beginPath();ctx.moveTo(x,12);ctx.lineTo(x,397);ctx.moveTo(40,y);ctx.lineTo(width-12,y);ctx.stroke();
  }
  function point(i:number,color:string,r:number){
   const p=points[i];ctx.fillStyle=color;ctx.beginPath();ctx.arc(p.x,p.y,r,0,2*Math.PI);ctx.fill();
  }
  points.forEach((_,i)=>point(i,'#0c67557f',2.5));
  points.forEach((p,i)=>{if(p.active)point(i,'#a85a08',5)});
  point(selected,'#112e29',7);point(selected,'#d4f36b',4);
 },[points,selected,width]);
 function nearest(e:React.PointerEvent<HTMLCanvasElement>){
  const rect=e.currentTarget.getBoundingClientRect();
  let best=144,index:number|null=null;
  points.forEach((p,i)=>{const d=(p.x-e.clientX+rect.left)**2+(p.y-e.clientY+rect.top)**2;if(d<best){best=d;index=i}});
  return index;
 }
 return <div className="chem-space"><section className="panel"><h2>Chemical space</h2>
 <p className="caption">PC1 and PC2 are unitless projections of Morgan fingerprints. Point locations do not represent 3D conformers.</p>
 <canvas aria-label="Chemical space. Use arrow keys to browse compounds." tabIndex={0} style={{width:'100%',height:438,cursor:'crosshair'}} ref={canvas} onPointerMove={e=>preview(nearest(e))} onPointerLeave={()=>preview(null)} onPointerDown={e=>{const i=nearest(e);if(i!==null)set(i)}} onKeyDown={e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();preview(null);set((chosen+(e.key==='ArrowLeft'?-1:1)+rows.length)%rows.length)}}}/>
 <div className="legend"><span style={{color:'#0c6755'}}>● Pool</span><span style={{color:'#8f4a00'}}>● Selected in replay ({picks.size})</span><span>◉ Preview</span></div></section>
 <aside className="panel"><h2>Compound {selected+1}</h2><small>{rows[selected].compound_id.slice(0,12)} {points[selected].active&&'· Selected in replay'}</small><Details key={selected} id={id} c={rows[selected]}/></aside></div>
}