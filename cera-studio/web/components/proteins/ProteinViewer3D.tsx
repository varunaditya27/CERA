'use client';
import {useEffect,useRef,useState} from 'react';
import type {GLViewer,AtomSpec} from '3dmol';
import type {Heatmap,Structure} from './types';
import {ramp} from './types';

export default function ProteinViewer3D({data,heat,position,select}:{data:Structure;heat?:Heatmap;position:number;select:(p:number)=>void}){
 const host=useRef<HTMLDivElement>(null), viewer=useRef<GLViewer|null>(null);
 const [ready,setReady]=useState(false),[error,setError]=useState(''),[surface,setSurface]=useState(false),[mode,setMode]=useState('predicted');
 const onSelect=useRef(select);
 useEffect(()=>{onSelect.current=select},[select]);
 useEffect(()=>{
  let disposed=false,observer:ResizeObserver|undefined;setReady(false);setError('');
  import('3dmol').then(module=>{
   if(disposed||!host.current)return;
   const v=module.createViewer(host.current,{backgroundColor:'#f7f9f4'});viewer.current=v;
   v.addModel(data.coordinates,data.metadata.format);
   const mapping=new Map(data.metadata.residue_map.map((s,i)=>[s.chain+'-'+s.resi,i+1]));
   v.setClickable({},true,(atom:AtomSpec)=>{const p=mapping.get(atom.chain+'-'+atom.resi);if(p)onSelect.current(p)});
   v.zoomTo();v.render();observer=new ResizeObserver(()=>v.resize().render());observer.observe(host.current);setReady(true);
  }).catch(e=>{if(!disposed)setError(String(e))});
  return ()=>{disposed=true;observer?.disconnect();viewer.current?.destroy();viewer.current=null};
 },[data]);
 useEffect(()=>{
  const v=viewer.current;if(!v||!ready)return;
  const sites=data.metadata.residue_map, values=new Map<number,number>();
  for(const c of heat?.cells??[]){
   const x=mode==='uncertainty'?c.uncertainty:mode==='active'?(c.active?1:undefined):c.predicted??c.zero_shot;
   if(x!==undefined)values.set(c.position,Math.max(x,values.get(c.position)??-Infinity));
  }
  const nums=Array.from(values.values()),lo=Math.min(...nums),hi=Math.max(...nums);
  v.removeAllLabels();v.removeAllSurfaces();v.setStyle({},{cartoon:{color:'#9baea5'}});
  for(const [p,x] of values){
   const site=sites[p-1];if(!site)continue;
   v.setStyle(site,{cartoon:{color:ramp(x,lo,hi)},...(mode==='active'?{stick:{color:'#0c6755'},sphere:{scale:.24,color:'#d4f36b'}}:{})});
   if(mode==='active')v.addResLabels(site,{fontSize:11,backgroundColor:'#092f29'});
  }
  if(sites[position-1])v.addStyle(sites[position-1],{stick:{color:'#ba652e',radius:.26}});
  if(surface)v.addSurface('VDW',{opacity:.35,color:'#81b4a0'});
  v.render();
 },[ready,data,heat,position,mode,surface]);
 useEffect(()=>{const site=data.metadata.residue_map[position-1];if(ready&&site)viewer.current?.zoomTo(site,window.matchMedia('(prefers-reduced-motion: reduce)').matches?0:240)},[ready,position,data]);
 return <><div className="transport"><label>Colour by <select value={mode} onChange={e=>setMode(e.target.value)}><option value="predicted">Best predicted score</option><option value="uncertainty">Uncertainty</option><option value="active">Active round picks</option></select></label><button aria-pressed={surface} onClick={()=>setSurface(!surface)}>Surface</button><button onClick={()=>viewer.current?.zoomTo().render()}>Reset camera</button></div><div ref={host} style={{height:350,position:'relative',overflow:'hidden'}}/>{error&&<p role="alert">{error}</p>}<p className="caption">{data.metadata.plddt_available?'AlphaFold prediction. pLDDT describes local model confidence.':'Uploaded coordinates. Experimental method and pLDDT are unverified.'} Grey residues have no value for this view. {data.metadata.residue_map.length===0&&'Reference alignment unavailable. Residue linking is disabled.'}</p></>;
}