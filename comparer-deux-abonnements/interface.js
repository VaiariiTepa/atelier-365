'use strict';(()=>{const q=id=>document.getElementById(id),api=window.A025,fmt=n=>new Intl.NumberFormat('fr-FR').format(n),money=n=>fmt(n)+' F CFP';const ids=['A','B'];const get=(id,k)=>q(id+'-'+k);let state='example',dirty=false,attempted=new Set();const source=()=>Object.fromEntries(ids.map(id=>[id,Object.fromEntries(api.keys.map(k=>[k,get(id,k).value]))]));
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x}
function dependent(id){const m=api.integer(get(id,'months').value,12,'');for(const [k,inactive]of [['promo',m.value===0],['regular',m.value===12]]){get(id,k).disabled=inactive;q(id+'-'+k+'-help').textContent=inactive?'Non utilisé sur ces 12 mois.':''}}
function render(){
 const src=source();const result=api.compare(src.A,src.B);q('mode').textContent=state==='example'?'Exemple fictif':'Ta comparaison';const bands=q('bands');bands.replaceChildren();
 for(const id of ids){
   dependent(id);const r=result[id];q('total'+id).textContent=r.valid?money(r.total):'—';
   for(const k of api.keys){const input=get(id,k);const err=!r.valid&&r.errors[k]&&!input.disabled&&attempted.has(id+'-'+k)?r.errors[k]:'';
    q(id+'-'+k+'-error').textContent=err;input.setAttribute('aria-invalid',err?'true':'false');
   }
   if(!r.valid)continue;
   const box=el('div',undefined,'line'+(id==='A'?' first':''));const title=el('header');title.append(el('span','Offre '+id),el('span',money(r.total)));const bar=el('div',undefined,'monthband');bar.setAttribute('aria-hidden','true');for(let i=0;i<12;i++)bar.append(el('i',undefined,i<r.months?'promo':'normal'));
   const pieces=[];if(r.months)pieces.push(r.months+' mois × '+fmt(r.promo)+' F');if(r.months<12)pieces.push((12-r.months)+' mois × '+fmt(r.regular)+' F');pieces.push(fmt(r.fee)+' F de frais');box.append(title,bar,el('small',pieces.join(' + ')));bands.append(box)
 }
 const text=!result.valid?'Complète '+(!result.A.valid&&!result.B.valid?'les deux offres':!result.A.valid?'l’offre A':'l’offre B')+' pour comparer.':result.cheapest==='='?'Même total sur 12 mois.':'L’offre '+result.cheapest+' coûte '+money(result.difference)+' de moins.';
 if(q('outcome').textContent!==text)q('outcome').textContent=text;
 const sched=q('schedule');sched.replaceChildren();const info=q('details');if(!result.valid){if(!result.A.valid&&!result.B.valid)bands.append(el('p','Le détail apparaîtra après saisie des montants.'));sched.append(el('p','Complète les deux offres pour voir l’échéancier.'));return}
 const table=el('table');table.append(el('caption','Montants en F CFP. Le mois 1 inclut les frais de départ.'));const thead=el('thead');const headings=el('tr');for(const h of ['Mois','Offre A','Offre B']){const th=el('th',h);th.scope='col';headings.append(th)}thead.append(headings);table.append(thead);const tb=el('tbody');for(let j=0;j<12;j++){const tr=el('tr'),th=el('th',String(j+1));th.scope='row';tr.append(th,el('td',fmt(result.A.monthlies[j])),el('td',fmt(result.B.monthlies[j])));tb.append(tr)}table.append(tb);sched.append(table);
}
function fill(d,mode){for(const id of ids)for(const k of api.keys)get(id,k).value=d[id][k];state=mode;attempted=new Set();render()}
q('form').addEventListener('input',e=>{if(!e.target.matches('input'))return;state='own';if(e.target.value.trim())attempted.add(e.target.id);render()});
q('form').addEventListener('focusout',e=>{if(e.target.matches('input')){attempted.add(e.target.id);render()}});
q('form').addEventListener('submit',e=>{e.preventDefault();document.querySelector('.primary').click()});
q('edit').addEventListener('click',()=>{requestAnimationFrame(()=>get('A','months').focus({preventScroll:true}))});
document.querySelector('.primary').addEventListener('click',e=>{for(const id of ids)for(const k of api.keys)attempted.add(id+'-'+k);render();const invalid=q('form').querySelector('[aria-invalid="true"]');if(invalid){e.preventDefault();invalid.focus();return}requestAnimationFrame(()=>{const s=q('h-res');s.tabIndex=-1;s.focus({preventScroll:true})})});
q('example').addEventListener('click',()=>fill(api.example,'example'));
q('clear').addEventListener('click',()=>{fill({A:api.blank(),B:api.blank()},'own');get('A','months').focus()});
fill(api.example,'example');
})();