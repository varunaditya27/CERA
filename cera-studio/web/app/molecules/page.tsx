'use client';
import Link from 'next/link';
import {useState,useEffect} from 'react';
import {Flask,ArrowRight} from '@phosphor-icons/react';
import {datasets,molecules,type Id} from '../../lib/molecules';

export default function Molecules(){
 const [catalog,setCatalog]=useState<Awaited<ReturnType<typeof molecules.catalog>>>([]);
 const [status,setStatus]=useState<Awaited<ReturnType<typeof molecules.status>>>();
 const [error,setError]=useState('');
 useEffect(()=>{
  let live=true;
  Promise.all([molecules.status(),molecules.catalog()]).then(([s,c])=>{if(live){setStatus(s);setCatalog(c)}}).catch(e=>{if(live)setError(e.message)});
  return ()=>{live=false};
 },[]);
 return <><h1>Molecules</h1><p className="intro">Choose a measured property to replay a benchmark or inspect its chemical space.</p>
 {error?<p role="alert" className="panel">Molecule service unavailable · {error}</p>:<p role="status" className="caption">{status?'RDKit '+status.rdkit_version:'Checking local datasets…'}</p>}
 <div className="modules">{(Object.keys(datasets) as Id[]).map((id,i)=>{
  const row=catalog.find(d=>d.id===id), [title,target,unit]=datasets[id];
  const ready=row?.compounds&&status?.datasets[id]==='ready';
  return <article className="module panel" key={id}>
   <Flask size={36} style={{color:['#0f5e4f','#1d5fa8','#8f4a00'][i]}}/>
   <h2>{title}</h2><p>{target} · {unit}</p>
   <small>{ready?row.compounds?.toLocaleString('en')+' local compounds':row?.unavailable||status?.datasets[id]||(error?'Unavailable':'Checking…')}</small>
   {ready&&<Link className="cta" href={'/molecules/'+id}>Open Workspace <ArrowRight/></Link>}
  </article>
 })}</div><p className="note">These are retrospective benchmarks. Each race maximizes the recorded value. A higher value alone does not establish drug suitability.</p></>
}