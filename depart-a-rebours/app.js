import {calculate,maxSteps,stamp,hhmm,displayDate} from './calc.mjs';
const $=id=>document.getElementById(id);
const defaultSteps=()=>[{name:'Préparation',minutes:''},{name:'Trajet',minutes:''}];
const today=()=>{const d=new Date();return [d.getFullYear(),('0'+(d.getMonth()+1)).slice(-2),('0'+d.getDate()).slice(-2)].join('-')};
const defaults=()=>({date:today(),time:'',margin:'5',steps:defaultSteps()});
const key='depart-a-rebours/v1'; let state=defaults(), planText='';
try{const s=JSON.parse(localStorage.getItem(key));if(s&&Array.isArray(s.steps)&&s.steps.length>=1&&s.steps.length<=maxSteps&&s.steps.every(x=>x&&typeof x.name==='string'&&typeof x.minutes==='string')&&['date','time','margin'].every(k=>typeof s[k]==='string'))state=s;}catch{}
const save=()=>{try{localStorage.setItem(key,JSON.stringify(state));}catch{}};
function renderInputs(){
 $('date').value=state.date;$('time').value=state.time;$('margin').value=state.margin;
 const stack=$('steps');stack.replaceChildren();
 for(const [i,s] of state.steps.entries()){
  const row=document.createElement('div');row.className='step';
  for(const [kind,title] of [['name','Étape '+(i+1)],['min','Minutes']]){
    const label=document.createElement('label');label.textContent=title;
    const x=document.createElement('input');x.id=kind+'-'+i;x.required=true;
    if(kind==='name'){x.maxLength=55;x.value=s.name;x.placeholder='Ex. : Marche';}
    else{x.type='number';x.inputMode='numeric';x.min='1';x.max='1440';x.step='1';x.value=s.minutes;x.setAttribute('aria-label','Durée de l’étape '+(i+1)+' en minutes');}
    x.addEventListener('input',()=>{s[kind==='name'?'name':'minutes']=x.value;changed()});
    label.append(x);row.append(label);
  }
  const remove=document.createElement('button');remove.type='button';remove.className='delete';remove.textContent='×';remove.setAttribute('aria-label','Retirer l’étape '+(i+1));remove.disabled=state.steps.length===1;
  remove.addEventListener('click',()=>{state.steps.splice(i,1);renderInputs();changed();$('name-'+Math.min(i,state.steps.length-1)).focus();});
  row.append(remove);stack.append(row);
 }
 $('add').disabled=state.steps.length>=maxSteps;
}
function setSummary(title,details){
 $('result-title').textContent=title;
 $('result-detail').textContent=details;
 $('timeline').hidden=true;$('copy').hidden=true;$('copy-status').textContent='';planText='';
}
function changed(){
 save();$('error').hidden=true;for(const x of document.querySelectorAll('[aria-invalid]'))x.removeAttribute('aria-invalid');
 if(planText)setSummary('Planning à recalculer','Tes données ont changé. Calcule à nouveau ton départ.');
}
$('add').addEventListener('click',()=>{if(state.steps.length===maxSteps)return;state.steps.push({name:'',minutes:''});renderInputs();changed();$('name-'+(state.steps.length-1)).focus();});
for(const id of ['date','time','margin'])$(id).addEventListener('input',()=>{state[id]=$(id).value;changed()});
$('example').addEventListener('click',()=>{state={date:today(),time:'09:00',margin:'5',steps:[{name:'Préparation',minutes:'20'},{name:'Trajet',minutes:'35'}]};renderInputs();changed();run();});
$('reset').addEventListener('click',()=>{try{localStorage.removeItem(key);}catch{}state=defaults();renderInputs();$('error').hidden=true;setSummary('Quand commencer ?','Brouillon effacé.');$('date').focus();});
function run(){
 const result=calculate(state);
 if(!result.ok){
  $('error').textContent=result.message;$('error').hidden=false;
  const x=$(result.field);if(x){x.setAttribute('aria-invalid','true');x.focus();}
  return;
 }
 $('error').hidden=true;
 $('result-title').textContent=hhmm(result.start);
 $('result-detail').textContent='Commence '+displayDate(result.start)+' · '+result.total+' min au total'+(Number(state.margin)>0?', marge incluse.':'.');
 $('copy-status').textContent='';
 const ol=$('timeline');ol.replaceChildren();let last='';
 for(const e of result.entries){
   const li=document.createElement('li'), t=document.createElement('time'), label=document.createElement('span');
   t.dateTime=stamp(e.at);t.textContent=hhmm(e.at);label.textContent=e.name;li.append(t,label);
   const day=displayDate(e.at);
   if(day!==last||e.minutes!==null){
     const detail=document.createElement('small'); detail.textContent=[day===last?'':day,e.minutes===null?'':e.minutes+' min'].filter(Boolean).join(' · ');li.append(detail);
   }
   last=day;ol.append(li);
 }
 planText='Départ à rebours\n'+result.entries.map(e=>stamp(e.at).slice(0,10)+' · '+hhmm(e.at)+' · '+e.name).join('\n');
 ol.hidden=false;$('copy').hidden=false;$('result-title').focus();
 const c=$('result-card');c.classList.remove('reveal');requestAnimationFrame(()=>c.classList.add('reveal'));
}
$('planner').addEventListener('submit',e=>{e.preventDefault();run()});
$('copy').addEventListener('click',async()=>{
 try{await navigator.clipboard.writeText(planText);$('copy-status').textContent='Planning copié.'}
 catch{$('copy-status').textContent='Copie automatique indisponible. Tu peux sélectionner le planning.';}
});
renderInputs();
