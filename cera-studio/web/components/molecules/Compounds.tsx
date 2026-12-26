'use client';
import {useRef,useState} from 'react';
import {Details} from './Compound';
import type {Compound,Id} from '../../lib/molecules';

export default function Compounds({id,rows}:{id:Id;rows:Compound[]}){
 const [query,search]=useState(''),[low,min]=useState(''),[high,max]=useState(''),[ro5,filter]=useState(false);
 const [page,go]=useState(0),[chosen,choose]=useState<Compound>();
 const modal=useRef<HTMLDialogElement>(null);
 const matches=rows.filter(c=>(c.smiles.includes(query.trim())||c.compound_id.includes(query.trim()))&&(!ro5||c.descriptors.ro5_violations===0)&&(!low||c.descriptors.mw>=+low)&&(!high||c.descriptors.mw<=+high));
 return <section className="panel"><div className="transport" onChange={()=>go(0)}>
 <label>SMILES or ID <input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
 <label>Min MW <input type="number" min="0" value={low} onChange={e=>min(e.target.value)}/></label>
 <label>Max MW <input type="number" min="0" value={high} onChange={e=>max(e.target.value)}/></label>
 <label><input type="checkbox" checked={ro5} onChange={e=>filter(e.target.checked)}/> Lipinski · zero violations</label></div>
 {low&&high&&+low>+high&&<p role="alert">Minimum MW exceeds maximum MW.</p>}
 <div className="scroll"><table><thead><tr>{['Compound ID','SMILES','MW','LogP','HBD / HBA','TPSA','Ro5 violations','Structure'].map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>
 {matches.slice(page*25,page*25+25).map(c=>{
 const d=c.descriptors;
 return <tr key={c.compound_id}><td title={c.compound_id}>{c.compound_id.slice(0,10)}</td><td style={{overflowWrap:'anywhere',maxWidth:360}}>{c.smiles}</td><td>{d.mw.toFixed(1)}</td><td>{d.logp.toFixed(2)}</td><td>{d.hbd} / {d.hba}</td><td>{d.tpsa.toFixed(1)}</td><td>{d.ro5_violations}</td><td><button onClick={()=>{choose(c);modal.current?.showModal()}}>Preview</button></td></tr>
 })}</tbody></table></div>
 <div className="bar"><p role="status">{matches.length} matches · Page {page+1}</p><button disabled={!page} onClick={()=>go(page-1)}>Previous</button><button disabled={(page+1)*25>=matches.length} onClick={()=>go(page+1)}>Next</button></div>
 <dialog ref={modal} aria-label="Structure preview" className="panel"><div className="bar"><h2>Structure preview</h2><button onClick={()=>modal.current?.close()}>Close</button></div>{chosen&&<Details key={chosen.compound_id} c={chosen} id={id}/>}</dialog></section>
}