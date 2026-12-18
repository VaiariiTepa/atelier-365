'use strict';
const $=id=>document.getElementById(id);
const form=$('form'),summary=$('summary'), explain=$('explain'), extra=$('extra'), group=$('rollgroup'), announce=$('announce');
const fields=['w','d','rw','rl','q'];
const names=['la largeur du fond','la profondeur du fond','la largeur du rouleau','la longueur du rouleau','le nombre de fonds'];
const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
let model=null,page=0,config=null;
const nmm=n=>fmt.format(n/10);
const noun=(n,one,many)=>n===1?one:many;
function state(mode,title,desc,note=''){
  $('result').dataset.state=mode;summary.textContent=title;explain.textContent=desc;extra.textContent=note;
  group.hidden=mode!=='ready';announce.textContent=title+' '+desc;
}
function svg(name,attrs={},label){
  const node=document.createElementNS('http://www.w3.org/2000/svg',name);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
  if(label)node.textContent=label;
  return node;
}
function show(){
 const r=model.rolls[page], total=model.rolls.length, diagram=$('diagram'), {rw,rl}=config;
 $('rollname').textContent='Rouleau '+(page+1)+' sur '+total;
 $('prev').disabled=page===0;$('next').disabled=page===total-1;
 const factor=Math.min(328/rl,135/rw),W=factor*rl,H=factor*rw,ox=(400-W)/2,oy=(200-H)/2;
 const style={fill:'#433129','font-size':16,'font-family':'system-ui','font-weight':720,'text-anchor':'middle'};
 diagram.replaceChildren(svg('title',{id:'svgt'},'Schéma à l’échelle du rouleau '+(page+1)),svg('rect',{x:ox,y:oy,width:W,height:H,fill:'#fff6d9',stroke:'#8d7251','stroke-width':2}));
 for(const row of r.rows){
  for(let ix=0;ix<row.count;ix++){
   diagram.append(svg('rect',{x:ox+row.y*factor,y:oy+ix*row.w*factor,width:row.h*factor,height:row.w*factor,fill:row.key==='T'?'#e5a77e':'#aac385',stroke:'#5b523c','stroke-width':1.15}));
  }
 }
 diagram.append(svg('text',{x:200,y:oy-8,...style},nmm(rl)+' cm de long'),svg('text',{x:200,y:oy+H+19,...style},nmm(rw)+' cm de large'));
 diagram.classList.remove('paper-morph'); void diagram.getBoundingClientRect(); diagram.classList.add('paper-morph');
 const dirs=new Map();
 for(const row of r.rows)dirs.set(row.key,(dirs.get(row.key)||0)+row.count);
 $('cutlist').textContent=[...[...dirs].map(([k,count])=>count+' '+noun(count,'fond','fonds')+' '+(k==='T'?'tourné'+(count===1?'':'s'):'dans le sens saisi')),nmm(r.len)+' cm utilisés sur '+nmm(rl)+' cm'].join(' · ');
}
function compute(){
 for(const id of fields)$(id).removeAttribute('aria-invalid');
 const raw=fields.map(id=>$(id).value.trim());
 const vals=raw.map((v,i)=>i===4?(/^[1-9]\d?$/.test(v)&&+v<=40?+v:null):Coupe.millimetres(v));
 const i=vals.indexOf(null);
 if(i!==-1){
  const desc=i===4?'Entre un nombre entier de 1 à 40.':'Indique '+names[i]+' : un nombre positif, avec un chiffre après la virgule au maximum.';
  $(fields[i]).setAttribute('aria-invalid','true');$(fields[i]).focus();model=null;
  state('invalid','Une mesure à vérifier',desc);
  return;
 }
 const [w,d,rw,rl,q]=vals, fixed=$('grain').checked;
 config={w,d,rw,rl,q};model=Coupe.plan(w,d,rw,rl,q,fixed);page=0;
 if(!model){
  state('invalid','Le fond ne tient pas','Ce rouleau ne permet pas de découper un fond de '+nmm(w)+' × '+nmm(d)+' cm '+(fixed?'sans tourner le motif.':'même en tournant la pièce.'),'Vérifie les dimensions et choisis un rouleau adapté. Aucun raccord n’est prévu.');
 }else{
  const turned=model.rolls.flatMap(r=>r.rows).filter(r=>r.key==='T').reduce((sum,r)=>sum+r.count,0);
  state('ready',model.count+' '+noun(model.count,'rouleau','rouleaux')+' pour '+q+' '+noun(q,'fond','fonds'),nmm(model.len)+' cm de longueur utilisée au total. '+(turned?turned+' '+noun(turned,'fond tourne','fonds tournent')+' d’un quart de tour.':'Les fonds gardent le sens saisi.'),'Plan en rangées, sans marge de coupe.');
  show();
 }
 summary.focus({preventScroll:true});summary.scrollIntoView({block:'nearest',behavior:'instant'});
}
form.addEventListener('submit',e=>{e.preventDefault();compute()});
$('example').addEventListener('click',()=>{
  ['24','35','50','150','5'].forEach((v,i)=>$(fields[i]).value=v);$('grain').checked=false;compute();
});
for(const id of ['prev','next'])$(id).addEventListener('click',()=>{
 if(!model)return;const step=id==='prev'?-1:1;if(page+step<0||page+step>=model.rolls.length)return;page+=step;show();announce.textContent=$('rollname').textContent;
 if($(id).disabled){const other=$(id==='prev'?'next':'prev');if(!other.disabled)other.focus();}
});
form.addEventListener('input',e=>{
 e.target.removeAttribute('aria-invalid');
 if($('result').dataset.state!=='idle')state('idle','Mesures modifiées','Appuie sur « Voir mon plan » pour actualiser le résultat.');
});
