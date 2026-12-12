import "./duel.css";
import "./print.css";
import { demolitionChallenge, parseDemolitionProgress } from "../../../shared/game/demolitionChallenges";
type LaneState={targets:number;goal:number;time:number;completed:boolean;garage:boolean};
export class DemolitionDuel {
 private frames:HTMLIFrameElement[]=[];private states:(LaneState|null)[]=[null,null];private running=false;
 private root!:HTMLElement;private challenge=0;
 private round=0;

 private paused=false;private finished=false;
 start(){
  document.body.classList.add("duel-page");this.root=document.querySelector<HTMLElement>("#hud-root")!;this.root.className="demo-duel";document.querySelector("#game-root")!.replaceChildren();
  let unlocked=0;try{unlocked=parseDemolitionProgress(localStorage.getItem("lobbers-demolition-progress")).unlocked;}catch{/* Optional persistence. */}
  this.root.innerHTML=`<header class="duel-header"><div><h1>DOUBLE TROUBLE.</h1><p>Same puzzle. Two inventions. First to topple every target wins.</p></div><div><a href="${import.meta.env.BASE_URL}">← Solo ladder</a><select id="duelChallenge" aria-label="Duel challenge">${Array.from({length:Math.min(unlocked+1,10000)},(_,i)=>`<option value="${i}">${i+1}. ${demolitionChallenge(i).name}</option>`).join("")}</select><button id="duelStart" disabled>Loading machines…</button></div></header><div class="duel-readout"><span id="duelBlue">TEAL · build your machine</span><strong id="duelStatus" role="status">Build your machines.</strong><span id="duelRed">CORAL · build your machine</span></div><main class="duel-lanes"><section><h2>TEAL <small>A/D · Space hop · J hammer · Shift boost · W water</small></h2><div id="duelLane1"></div></section><section><h2>CORAL <small>←/→ · ↑ hop · Enter hammer · ↓ boost · / water</small></h2><div id="duelLane2"></div></section></main><p class="duel-rules">Same device · two players · 100-point mechanical budget each. Large hulls hit harder but cost more and need more clearance. Both players can use touch controls.</p>`;
  window.addEventListener("message",event=>{if(event.origin!==location.origin)return;const index=this.frames.findIndex(f=>f.contentWindow===event.source);if(index<0)return;if(event.data?.type==="demo-key"){this.routeKey(String(event.data.key),Boolean(event.data.down));return;}if(event.data?.type!=="demo-state"||event.data.course!==this.challenge||event.data.round!==this.round)return;const previous=this.states[index];
    this.states[index]=this.finished && previous ? {...previous,garage:event.data.garage} : event.data;
    this.update();});
  this.root.querySelector("#duelStart")!.addEventListener("click",()=>{if(!this.states.every(s=>s&&!s.garage))return;this.finished=false;this.paused=false;this.round++;this.states=this.states.map(s=>s?{...s,targets:0,completed:false,time:demolitionChallenge(this.challenge).time}:null);this.running=true;delete this.root.dataset.winner;this.text("duelStatus","GO! Race to the last star.");this.frames.forEach(f=>f.contentWindow?.postMessage({type:"demo-start",round:this.round},location.origin));this.update();});
  this.root.querySelector("#duelChallenge")!.addEventListener("change",e=>{this.challenge=Number((e.target as HTMLSelectElement).value);this.load();});
  const pause=document.createElement("button");pause.id="duelPause";pause.textContent="Pause race";pause.addEventListener("click",()=>this.pause(!this.paused));this.root.querySelector(".duel-header>div:last-child")!.append(pause);
  const key=(event:KeyboardEvent,down:boolean)=>{if(!this.running||/INPUT|SELECT/.test((event.target as HTMLElement).tagName))return;if(event.repeat){event.preventDefault();return;}if(this.routeKey(event.code==="Slash"?"/":event.key,down))event.preventDefault();};
  window.addEventListener("keydown",e=>key(e,true));window.addEventListener("keyup",e=>key(e,false));window.addEventListener("blur",()=>this.frames.forEach(f=>f.contentWindow?.postMessage({type:"demo-cancel"},location.origin)));document.addEventListener("visibilitychange",()=>{if(document.hidden)this.pause(true);});this.load();
 }
 private routeKey(key:string,down:boolean){if(!this.running||this.paused)return false;const map:Record<string,[number,string]>={a:[0,"left"],d:[0,"right"]," ":[0,"hop"],j:[0,"hammer"],Shift:[0,"boost"],w:[0,"water"],ArrowLeft:[1,"left"],ArrowRight:[1,"right"],ArrowUp:[1,"hop"],Enter:[1,"hammer"],ArrowDown:[1,"boost"],"/":[1,"water"]};const action=map[key==="?"?"/":key]??map[key.toLowerCase()];if(!action)return false;this.frames[action[0]]?.contentWindow?.postMessage({type:"demo-input",key:action[1],down,round:this.round},location.origin);return true;}
 private pause(value:boolean){if(!this.running)return;this.paused=value;this.frames.forEach(f=>f.contentWindow?.postMessage({type:"demo-pause",paused:value},location.origin));this.text("duelStatus",value?"Race paused for both players.":"GO! Race to the last star.");this.update();}
 private load(){this.finished=false;this.paused=false;delete this.root.dataset.winner;this.round=0;this.running=false;this.states=[null,null];this.frames=[];this.text("duelStatus","Build your machines.");for(let i=0;i<2;i++){const frame=document.createElement("iframe");frame.title=i===0?"Teal demolition playground":"Coral demolition playground";frame.src=`${import.meta.env.BASE_URL}?lane=${i+1}&challenge=${this.challenge}`;this.root.querySelector(`#duelLane${i+1}`)!.replaceChildren(frame);this.frames.push(frame);}this.update();}
 private text(id:string,value:string){const el=this.root.querySelector(`#${id}`)!;if(el.textContent!==value)el.textContent=value;}
 private update(){
  const [a,b]=this.states;
  // Let the other lane finish the same physics tick before declaring a winner.
  if(this.running && a && b){
   const teal=a.targets>=a.goal, coral=b.targets>=b.goal;
   const settled = (teal && b.time <= a.time) || (coral && a.time <= b.time);
   if(settled || (a.time<=0 && b.time<=0)){
    this.finished=true;
    this.running=false;
    const diff=teal && coral ? a.time-b.time : a.targets-b.targets;
    const winner=diff===0 ? -1 : diff>0 ? 0 : 1;
    this.root.dataset.winner=String(winner);
    const result=winner===-1 ? "Draw!" : winner===0 ? "TEAL wins!" : "CORAL wins!";
    this.text("duelStatus", result);
    // Reuse one lane's existing audio bank after adjudicating both scores.
    this.frames.forEach((f,i)=>f.contentWindow?.postMessage({
      type:"demo-stop", round:this.round, sound:i===winner
    },location.origin));
   }
  }
  const phase=this.running?(this.paused?"paused":"racing"):(this.finished?"finished":"building");
  if(this.root.dataset.phase!==phase)this.root.dataset.phase=phase;
  const ready=Boolean(a&&b&&!a.garage&&!b.garage);
  const editing=a?.garage?"1":b?.garage?"2":"";
  if(this.root.dataset.editing!==editing)this.root.dataset.editing=editing;
  const start=this.root.querySelector<HTMLButtonElement>("#duelStart")!;
  start.disabled=this.running||!ready;
  this.text("duelStart",this.running?"Racing":this.finished?"Rebuild / rematch →":ready?"Start race →":a&&b?"Drawing…":"Loading…");
  this.root.querySelector<HTMLSelectElement>("#duelChallenge")!.disabled=this.running;
  this.root.querySelector<HTMLButtonElement>("#duelPause")!.disabled=!this.running;
  this.text("duelPause",this.paused?"Resume race":"Pause race");
  this.states.forEach((s,i)=>this.text(i===0?"duelBlue":"duelRed",`${i===0?"TEAL":"CORAL"}  ${s?.garage?"Drawing":s?s.targets+" / "+s.goal:"…"}`));
 }
}
