'use strict';
const key='atlas-a011-pantry-v1';
const $=id=>document.getElementById(id);
const places={fridge:'Frigo',freezer:'Congélateur',pantry:'Placard'};
const datePattern=/^(20\d\d)-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])$/;
const validDate=d=>typeof d==='string'&&(d===''||(datePattern.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d));
const placeOk=p=>Object.hasOwn(places,p);
let items=[],editId=null,undo=null;
try{const raw=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(raw))throw Error();items=raw.filter(x=>x&&Number.isSafeInteger(x.id)&&typeof x.food==='string'&&x.food.trim()&&x.food.length<=60&&placeOk(x.place)&&validDate(x.day));if(items.length!==raw.length||new Set(items.map(x=>x.id)).size!==items.length)throw Error()}catch{items=[];show('storage','La liste enregistrée est illisible ou inaccessible. Les ajouts sans enregistrement seront signalés.')}
function show(id,value){$(id).textContent=value;$(id).hidden=!value}
function save(){try{localStorage.setItem(key,JSON.stringify(items));show('storage','')}catch{show('storage','Enregistrement indisponible : la liste reste ouverte, mais sera perdue si vous fermez cet onglet.')}}
const label=new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
function node(type,value,cls){const el=document.createElement(type);el.textContent=value;if(cls)el.className=cls;return el}
function button(text,cls,desc,fn){const b=node('button',text,cls);b.type='button';b.setAttribute('aria-label',desc);b.onclick=fn;return b}
function render(){const filter=$('filter').value;const all=items.filter(x=>filter==='all'||x.place===filter).sort((a,b)=>(a.day||'9999').localeCompare(b.day||'9999')||a.id-b.id);const list=$('items');list.replaceChildren();all.forEach((x,i)=>{const li=node('li','',i===0&&x.day?'first':'');const copy=node('div','');if(i===0&&x.day)copy.append(node('span','Premier jour prévu','firstmark'));copy.append(node('h3',x.food),node('p',places[x.place]+(x.day?' · Prévu le '+label.format(new Date(x.day)):' · Sans jour prévu')));const actions=node('div','','buttons');actions.append(button('Modifier','quiet','Modifier : '+x.food,()=>startEdit(x)),button('✓ Utilisé','done','Marquer comme utilisé : '+x.food,()=>finish(x)),button('Retirer','quiet','Retirer : '+x.food,()=>finish(x,true)));li.append(copy,actions);list.append(li)});show('empty',all.length?'':items.length?'Aucun aliment dans cet emplacement.':'Votre étagère est vide. Ajoutez un aliment pour commencer.')}
function alerts(msg=''){show('error',msg);if(!msg)for(const id of ['food','day'])$(id).removeAttribute('aria-invalid')}
function reset(){editId=null;$('add').reset();$('form-title').textContent='Ajouter un aliment';$('save').textContent='+ Ajouter à la liste';$('cancel').hidden=true;alerts()}
function startEdit(x){editId=x.id;$('food').value=x.food;$('place').value=x.place;$('day').value=x.day;$('form-title').textContent='Modifier un aliment';$('save').textContent='Enregistrer';$('cancel').hidden=false;alerts();$('food').focus()}
function finish(x,remove=false){if(editId===x.id)reset();items=items.filter(a=>a.id!==x.id);undo=x;const action=remove?'Retiré : ':'Marqué comme utilisé : ';show('undo-text',action+x.food);$('undo-bar').hidden=false;save();render();$('undo').focus();$('live').textContent=action+x.food+'.'}
$('undo').onclick=()=>{if(!undo)return;const x=undo;items.push(x);undo=null;$('undo-bar').hidden=true;$('filter').value='all';save();render();$('shelf').focus();$('live').textContent='Restauré : '+x.food+'.'};
$('filter').onchange=()=>{render();$('live').textContent=$('items').children.length+' aliment(s) affiché(s).'};
$('cancel').onclick=()=>{reset();$('food').focus()};
$('add').onsubmit=e=>{e.preventDefault();alerts();const food=$('food').value.trim().replace(/\s+/g,' '),place=$('place').value,day=$('day').value;if(!food||food.length>60){alerts('Saisissez un nom d’aliment de 1 à 60 caractères.');$('food').setAttribute('aria-invalid','true');$('food').focus();return}if(!validDate(day)||!$('day').validity.valid){alerts('Choisissez un jour prévu entre 2000 et 2099 ou laissez ce champ vide.');$('day').setAttribute('aria-invalid','true');$('day').focus();return}if(!placeOk(place))return;const modified=editId!==null;const id=editId??Math.max(Date.now(),1+Math.max(0,...items.map(x=>x.id),undo?.id??0));const x={id,food,place,day};items=modified?items.map(a=>a.id===id?x:a):[...items,x];if($('filter').value!=='all'&&$('filter').value!==place)$('filter').value='all';save();reset();render();$('live').textContent=(modified?'Mis à jour : ':'Ajouté : ')+food+'.';$('food').focus()};
if('serviceWorker'in navigator&&['https:','http:'].includes(location.protocol))navigator.serviceWorker.register('./sw.js').catch(()=>{});
render();
