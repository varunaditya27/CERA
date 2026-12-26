'use client';
import {useEffect,useState} from 'react';import {Play,Pause,SkipBack,SkipForward,ArrowCounterClockwise as RotateCcw} from '@phosphor-icons/react';import type {Run as ProteinRun} from '../../lib/api';
type Run=Omit<ProteinRun,'config'>&{config:{strategy:string}};
const colors=['#0c6755','#b3321f','#4b3bb8','#a85a08','#1767a0','#923b70'];
const fmt=(x:number|undefined)=>x==null?'—':x.toLocaleString('en',{maximumFractionDigits:4});
type Metric='best_so_far'|'simple_regret';
const value=(run:Run,r:number,m:Metric)=>r===0?(m==='best_so_far'?run.initial_best:run.initial_regret):run.rounds[r-1]?.[m];
function Plot({runs,round,metric}:{runs:Run[];round:number;metric:Metric}){
 const [hover,setHover]=useState<number|null>(null);
 const end=Math.max(1,...runs.map(x=>x.rounds.length));
 const scores=runs.flatMap(run=>Array.from({length:round+1},(_,i)=>value(run,i,metric)).filter((x):x is number=>x!=null));
 const lo=Math.min(...scores),hi=Math.max(...scores),pad=hi===lo?1:Math.max(1e-10,(hi-lo)*.12);
 const bottom=scores.length?lo-pad:0,top=scores.length?hi+pad:1;
 const x=(i:number)=>70+610*i/end,y=(v:number)=>205-176*(v-bottom)/(top-bottom);
 const cursor=hover===null?null:Math.min(hover,round);
 return <div className="plot"><svg viewBox="0 0 710 242" role="img" aria-label={metric+' by round'} onMouseLeave={()=>setHover(null)} onMouseMove={e=>{const svg=e.currentTarget,p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;const matrix=svg.getScreenCTM();if(matrix)setHover(Math.min(round,Math.max(0,Math.round((p.matrixTransform(matrix.inverse()).x-70)*end/610))))}}>
 {[0,1,2,3,4].map(i=><g key={i}><line x1="70" x2="680" y1={29+44*i} y2={29+44*i} stroke="#bdcdc3" strokeDasharray="3 5"/><text x="60" y={33+44*i} textAnchor="end">{scores.length?fmt(top-i*(top-bottom)/4):'—'}</text></g>)}
 {Array.from({length:end+1},(_,i)=><text key={i} x={x(i)} y="229" textAnchor="middle">{i}</text>)}
 {runs.map((run,k)=>{const points=Array.from({length:round+1},(_,i)=>({i,v:value(run,i,metric)})).filter((p):p is {i:number;v:number}=>p.v!=null);return <g key={run.run_id} stroke={colors[k%6]}>{points.map((p,j)=><g key={p.i}>{j>0&&<line className="segment" pathLength="1" x1={x(points[j-1].i)} y1={y(points[j-1].v)} x2={x(p.i)} y2={y(p.v)} strokeWidth="2.6"/>}<circle cx={x(p.i)} cy={y(p.v)} r="3.4" fill="#fff"/></g>)}</g>})}
 {cursor!==null&&<line x1={x(cursor)} x2={x(cursor)} y1="22" y2="205" stroke="#aec4cd" strokeDasharray="2 4"/>}</svg>
 {cursor!==null&&<div className="tooltip">Round {cursor}{runs.map(run=><div key={run.run_id}>{run.config.strategy} · {fmt(value(run,cursor,metric))}</div>)}</div>}</div>
}
export default function Playback({runs,onRound,renderPicks,paused}:{runs:Run[];onRound?:(n:number)=>void;renderPicks?:(n:number)=>React.ReactNode;paused?:boolean}){const [round,set]=useState(0),[playing,play]=useState(false),[speed,rate]=useState(1),[metric,metricSet]=useState<Metric>('best_so_far');const end=Math.max(0,...runs.map(r=>r.rounds.length));
 useEffect(()=>{if(!playing||paused)return;if(round>=end){play(false);return}const timer=setTimeout(()=>set(round+1),1200/speed);return()=>clearTimeout(timer)},[playing,round,end,speed,paused]);
 useEffect(()=>{onRound?.(round)},[round,onRound]);
 const seek=(n:number)=>{play(false);set(n)};
 return <div className="stack"><section className="panel"><div className="bar"><h2>Race trajectory</h2><select aria-label="Chart metric" value={metric} onChange={e=>metricSet(e.target.value as Metric)}><option value="best_so_far">Best-so-far</option><option value="simple_regret">Simple regret</option></select></div>
 {runs.length?<><div className="legend">{runs.map((r,i)=><span key={r.run_id} style={{color:colors[i%6]}}>● {r.config.strategy}</span>)}</div><Plot runs={runs} round={round} metric={metric}/></>:<div className="empty">Run a race or load a saved replay to view its trajectory.</div>}
 <div className="transport"><button disabled={!end} aria-label="Reset" onClick={()=>seek(0)}><RotateCcw/></button><button aria-label="Step back" disabled={!round} onClick={()=>seek(round-1)}><SkipBack/></button><button aria-label={playing?'Pause':'Play'} disabled={!end} onClick={()=>{if(round===end)set(0);play(!playing)}}>{playing?<Pause/>:<Play/>}</button><button aria-label="Step forward" disabled={round>=end} onClick={()=>seek(round+1)}><SkipForward/></button><button onClick={()=>rate(speed===1?2:1)}>{speed}×</button><input aria-label="Playback round" type="range" min="0" max={end} value={round} onChange={e=>seek(+e.target.value)}/><small>Round {round} / {end}</small></div></section>
 <section className="panel"><h2>Live leaderboard</h2><div className="scroll"><table><thead><tr>{['Strategy','Best','Gain over start','Top 10% hits','Regret','Within 1σ¹'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{[...runs].sort((a,b)=>(value(b,round,'best_so_far')??-Infinity)-(value(a,round,'best_so_far')??-Infinity)).map(run=>{const r=run.rounds[round-1],best=value(run,round,'best_so_far');return <tr key={run.run_id}><td>{run.config.strategy}</td><td>{fmt(best)}</td><td>{fmt(best!=null&&run.initial_best!=null?best-run.initial_best:undefined)}</td><td>{r?.cumulative_top10pct_hits??0}</td><td>{fmt(value(run,round,'simple_regret'))}</td><td>{r?fmt(100*r.within_1std_rate)+'%':'—'}</td></tr>})}</tbody></table></div><small>¹ Observed fraction of batch scores within one predicted standard deviation. Coverage can vary.</small></section>
 <section className="panel"><h2>Round {round} picks</h2>{round===0?<p>The initial pool precedes the first batch selection.</p>:renderPicks?renderPicks(round):<div className="pickgrid">{runs.map(run=><div key={run.run_id}><h3>{run.config.strategy}</h3><table><thead><tr><th>Variant</th><th>Predicted μ ± σ</th><th>Revealed</th></tr></thead><tbody>{run.rounds[round-1]?.picks.map(p=><tr key={p.variant_id}><td title={p.variant_id}>{p.variant_id.slice(0,10)}</td><td>{fmt(p.predicted_mean)} ± {fmt(p.predicted_std)}</td><td>{fmt(p.revealed_score)} {p.top10pct_hit&&<em>Top 10%</em>}</td></tr>)}</tbody></table></div>)}</div>}</section></div>
}
