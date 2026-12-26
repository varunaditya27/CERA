'use client';
import {useState} from 'react';
import {Copy} from '@phosphor-icons/react';
import {molecules,type Compound,type Id} from '../../lib/molecules';

export function Structure({id,c}:{id:Id;c:Compound}){
 const [failed,setFailed]=useState('');
 return failed===c.compound_id?<p role="alert">Structure unavailable</p>:<img width={320} height={240} loading="lazy" src={molecules.image(id,c)} alt={'2D structure of '+c.smiles} onError={()=>setFailed(c.compound_id)}/>
}
export function Details({id,c}:{id:Id;c:Compound}){
 const [message,setMessage]=useState('');
 const d=c.descriptors;
 return <div className="chem-detail">
  <Structure id={id} c={c}/>
  <div className="legend">{['MW '+d.mw.toFixed(1),'LogP '+d.logp.toFixed(2),'HBD '+d.hbd,'HBA '+d.hba,'TPSA '+d.tpsa.toFixed(1),'Ro5 violations '+d.ro5_violations].map(t=><span key={t}>{t}</span>)}</div>
  <code>{c.smiles}</code><button onClick={async()=>{try{await navigator.clipboard.writeText(c.smiles);setMessage('Copied')}catch{setMessage('Select the SMILES above to copy manually')}}}><Copy/> Copy SMILES</button> <small role="status">{message}</small>
 </div>
}