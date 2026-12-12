import {useEffect,useRef,useState} from 'react';
import type {PointerEvent as ReactPointerEvent} from 'react';
const tracks=['Deep Focus','Sensory Calm','Flow State','Midnight Hacker','Brown Noise'];
let audio:AudioContext|undefined;
function context(){return audio??=new AudioContext();}
export function cue(){if(localStorage.getItem('froned-effects')==='off')return;try{const c=context();if(c.state!=='running')return;const o=c.createOscillator(),g=c.createGain();o.frequency.value=660;g.gain.setValueAtTime(.035*Number(localStorage.getItem('froned-fx-volume')??.5),c.currentTime);g.gain.exponentialRampToValueAtTime(.0001,c.currentTime+.18);o.connect(g).connect(c.destination);o.start();o.stop(c.currentTime+.2);}catch{/* audio unavailable */}}
// Original mechanical switch synthesis; no external audio assets.
const keyBuffers = new Map<string, AudioBuffer>();
export function keyboardSound(key: string, repeat = false) {
  if (localStorage.getItem('froned-keyboard') !== 'on' || repeat) return;
  if (!(key.length === 1 || ['Enter','Backspace','Delete','Tab'].includes(key))) return;
  try {
    const c = context();
    const volume = Number(localStorage.getItem('froned-keyboard-volume') ?? '.35');
    if (!Number.isFinite(volume) || volume <= 0) return;
    const kind = key === ' ' ? 'space' : key === 'Enter' || key === 'Backspace' ? 'heavy' : 'normal';
    const style = localStorage.getItem('froned-keyboard-style') || 'tactile';
    const id = style + ':' + kind;
    let b = keyBuffers.get(id);
    if (!b) {
      b = c.createBuffer(1, Math.ceil(c.sampleRate * .085), c.sampleRate);
      const d = b.getChannelData(0);
      const base = kind === 'space' ? 165 : kind === 'heavy' ? 240 : 360;
      const click = style === 'clicky' ? .65 : style === 'linear' ? .13 : .35;
      let prev = 0;
      for (let i=0;i<d.length;i++) {
        const t=i/c.sampleRate, n=Math.random()*2-1, high=n-prev; prev=n;
        const release=Math.max(0,t-.032);
        d[i]=Math.tanh((Math.sin(2*Math.PI*base*t)*.55+Math.sin(2*Math.PI*base*2.3*t)*.16)*Math.exp(-t*145)+high*click*Math.exp(-t*280)+(t>.032?high*click*.3*Math.exp(-release*300):0))*.65;
      }
      keyBuffers.set(id,b);
    }
    const play = () => {
      if(localStorage.getItem('froned-keyboard') !== 'on') return;
      const source=c.createBufferSource(), g=c.createGain();
      source.buffer=b!; source.playbackRate.value=.94+Math.random()*.12;
      g.gain.value=Math.min(1,volume)*.38;
      source.connect(g).connect(c.destination);
      source.onended=()=>{source.disconnect();g.disconnect();}; source.start();
    };
    if(c.state==='running') play(); else void c.resume().then(play).catch(()=>{});
  } catch { /* Audio is optional. */ }
}
function KeyboardSettings(){
  const [enabled,setEnabled]=useState(localStorage.getItem('froned-keyboard')==='on');
  const [volume,setVolume]=useState(Number(localStorage.getItem('froned-keyboard-volume')??'.35'));
  const [style,setStyle]=useState(localStorage.getItem('froned-keyboard-style')||'tactile');
  return <><hr style={{border:0,borderTop:'1px solid #444',width:'100%'}}/><label><input type="checkbox" checked={enabled} onChange={e=>{setEnabled(e.target.checked);localStorage.setItem('froned-keyboard',e.target.checked?'on':'off');if(e.target.checked)keyboardSound('a');}}/> Sons de teclado mecânico</label><label>Switch <select disabled={!enabled} value={style} onChange={e=>{setStyle(e.target.value);localStorage.setItem('froned-keyboard-style',e.target.value);keyboardSound('a');}}><option value="tactile">Brown · tátil</option><option value="clicky">Blue · clique</option><option value="linear">Red · suave</option></select></label><label>Volume do teclado <input disabled={!enabled} type="range" min="0" max="1" step=".05" value={volume} onChange={e=>{setVolume(+e.target.value);localStorage.setItem('froned-keyboard-volume',e.target.value);}}/></label><button disabled={!enabled} onClick={()=>keyboardSound('Enter')}>Testar som</button></>;
}
export function Focus(){const [show,S]=useState(false),[mini,M]=useState(false),[music,U]=useState(false),[track,T]=useState(0),[playing,P]=useState(false),[volume,V]=useState(.25),[fx,F]=useState(localStorage.getItem('froned-effects')!=='off'),[fxvol,FV]=useState(Number(localStorage.getItem('froned-fx-volume')??.5)),[pos,XY]=useState({x:Math.max(8,window.innerWidth-310),y:80}),[mins,SM]=useState([25,5,15]),[phase,PH]=useState(0),[left,L]=useState(1500),[running,R]=useState(false),[count,C]=useState(0),[auto,A]=useState(false);const end=useRef(0),gain=useRef<GainNode>(),sources=useRef<AudioScheduledSourceNode[]>([]),drag=useRef<{x:number,y:number}|null>(null);const stop=()=>{sources.current.forEach(s=>{try{s.stop();s.disconnect();}catch{}});sources.current=[];gain.current?.disconnect();gain.current=undefined;P(false);};useEffect(()=>()=>{sources.current.forEach(s=>{try{s.stop();s.disconnect();}catch{}});gain.current?.disconnect();},[]);useEffect(()=>{if(gain.current)gain.current.gain.value=volume*.15;},[volume]);async function play(i=track){stop();try{const c=context();await c.resume();const g=c.createGain();gain.current=g;g.gain.value=volume*.15;g.connect(c.destination);if(i===4){const b=c.createBuffer(1,c.sampleRate*8,c.sampleRate),d=b.getChannelData(0);let v=0;for(let j=0;j<d.length;j++){v=(v+.02*(Math.random()*2-1))/1.02;d[j]=v*3.5;}const s=c.createBufferSource();s.buffer=b;s.loop=true;s.connect(g);s.start();sources.current.push(s);}else{const chords=[[110,164.81,220],[130.81,196,261.63],[146.83,220,293.66],[82.41,123.47,164.81]][i];chords.forEach((f,j)=>{const o=c.createOscillator(),a=c.createGain();o.type=i===3?'triangle':'sine';o.frequency.value=f;a.gain.value=.24/(j+1);o.connect(a).connect(g);o.start();sources.current.push(o);if(i!==1){const l=c.createOscillator(),m=c.createGain();l.frequency.value=(i===2?.65:i===3?.22:.08)*(j+1);m.gain.value=.06;l.connect(m).connect(a.gain);l.start();sources.current.push(l);}});}P(true);}catch{P(false);}}
function changePhase(p:number){R(false);PH(p);L(mins[p]*60);}useEffect(()=>{if(!running)return;const tick=()=>{const n=Math.max(0,Math.ceil((end.current-Date.now())/1000));L(n);if(!n){R(false);cue();const nextCount=count+(phase===0?1:0);C(nextCount);const next=phase===0?(nextCount%4===0?2:1):0;PH(next);L(mins[next]*60);if(auto){end.current=Date.now()+mins[next]*60000;R(true);}}};const id=window.setInterval(tick,250);return()=>clearInterval(id);},[running,phase,count,mins,auto]);function start(){void context().resume().catch(()=>{});if(running){L(Math.max(0,Math.ceil((end.current-Date.now())/1000)));R(false);}else{end.current=Date.now()+left*1000;R(true);}}function down(e:ReactPointerEvent<HTMLDivElement>){if((e.target as HTMLElement).closest('button'))return;drag.current={x:e.clientX-pos.x,y:e.clientY-pos.y};e.currentTarget.setPointerCapture(e.pointerId);}const clock=`${Math.floor(left/60).toString().padStart(2,'0')}:${(left%60).toString().padStart(2,'0')}`;return <><button onClick={()=>U(!music)}>Áudio {playing?'♪':''}</button><button onClick={()=>S(!show)}>Pomodoro {running?clock:''}</button>{music&&<section className="focus-audio"><div className="focus-head">Ambiente sonoro<button onClick={()=>U(false)}>×</button></div><select aria-label="Ambiente sonoro" value={track} onChange={e=>{const i=Number(e.target.value);T(i);if(playing)void play(i);}}>{tracks.map((t,i)=><option key={t} value={i}>{t}</option>)}</select><div className="focus-row"><button onClick={()=>playing?stop():void play()}>{playing?'Pausar':'Reproduzir'}</button><button onClick={stop}>Parar</button><button onClick={()=>{stop();U(false);}}>Remover</button></div><label>Volume <input type="range" min="0" max="1" step=".01" value={volume} onChange={e=>V(+e.target.value)}/></label><label><input type="checkbox" checked={fx} onChange={e=>{F(e.target.checked);localStorage.setItem('froned-effects',e.target.checked?'on':'off');void context().resume().catch(()=>{});}}/> Efeitos sonoros</label><label>Volume dos efeitos <input type="range" min="0" max="1" step=".05" value={fxvol} onChange={e=>{FV(+e.target.value);localStorage.setItem('froned-fx-volume',e.target.value);}}/></label><KeyboardSettings/></section>}{show&&<section className="focus-pomo" style={{left:Math.min(pos.x,Math.max(0,window.innerWidth-290)),top:Math.min(pos.y,Math.max(0,window.innerHeight-65))}}><div className="focus-head" onPointerDown={down} onPointerMove={e=>{if(drag.current)XY({x:Math.max(0,Math.min(window.innerWidth-290,e.clientX-drag.current.x)),y:Math.max(0,Math.min(window.innerHeight-65,e.clientY-drag.current.y))});}} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null}>Pomodoro {mini&&clock}<span/><button aria-label="Minimizar" onClick={()=>M(!mini)}>{mini?'□':'−'}</button><button aria-label="Ocultar" onClick={()=>S(false)}>×</button></div>{!mini&&<><div className="focus-row">{['Foco','Pausa','Longa'].map((t,i)=><button key={t} aria-pressed={phase===i} onClick={()=>changePhase(i)}>{t}</button>)}</div><div className="focus-clock">{clock}</div><progress max={mins[phase]*60} value={mins[phase]*60-left}/><div className="focus-row"><button onClick={start}>{running?'Pausar':'Iniciar'}</button><button onClick={()=>changePhase(phase)}>Reiniciar</button><button onClick={()=>changePhase(phase===0?1:0)}>Pular</button></div><small>{count} sessões de foco concluídas</small><details><summary>Configurações</summary>{['Foco','Pausa curta','Pausa longa'].map((t,i)=><label key={t}>{t}<input type="number" min="1" max="180" value={mins[i]} disabled={running} onChange={e=>{const n=Math.max(1,Math.min(180,+e.target.value||1));SM(m=>m.map((v,j)=>i===j?n:v));if(phase===i)L(n*60);}}/></label>)}<label><input type="checkbox" checked={auto} onChange={e=>A(e.target.checked)}/> Iniciar próxima etapa automaticamente</label></details></>}</section>}</>;}
