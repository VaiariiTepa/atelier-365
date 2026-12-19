import {parseCm,compare} from "./fit.js";
const $=s=>document.getElementById(s);
const fields=['b0','b1','b2','s0','s1','s2'].map($), names=['longueur','largeur','hauteur'];
const fmt=new Intl.NumberFormat('fr',{maximumFractionDigits:2});
const cm=n=>fmt.format(n/100)+' cm';
function clear(){ $('result').hidden=true;$('error').hidden=true; }
fields.forEach(f=>f.addEventListener('input',()=>{clear();f.removeAttribute('aria-invalid');f.setAttribute('aria-describedby','unit');}));
$('rot').addEventListener('change',clear);
$('sample').addEventListener('click',()=>{[50,34,29,55,38,27].forEach((v,i)=>fields[i].value=v);$('rot').checked=true;$('fitform').requestSubmit();});
$('fitform').addEventListener('submit',ev=>{
 ev.preventDefault();
 clear();
 const vals=fields.map(f=>parseCm(f.value));
 fields.forEach((f,i)=>{f.toggleAttribute('aria-invalid',false);f.setAttribute('aria-describedby','unit');if(vals[i]===null){f.setAttribute('aria-invalid','true');f.setAttribute('aria-describedby','unit error');}});
 const bad=vals.indexOf(null);
 if(bad>=0){
 const text=fields[bad].value.trim()?'saisis une mesure entre 0,01 et 1 000 cm, avec deux décimales au maximum.':'renseigne cette mesure.';
 $('error').textContent=(bad<3?'Carton':'Espace')+', '+names[bad%3]+' : '+text;
 $('error').hidden=false;fields[bad].focus();return;
 }
 const rotate=$('rot').checked;
 const r=compare(vals.slice(0,3),vals.slice(3),rotate);
 const titles=rotate?['Grand côté','Côté intermédiaire','Petit côté']:['Longueur','Largeur','Hauteur'];
 $('result').dataset.pass=r.passes;
 $('out-title').textContent=!r.passes?'Ça ne rentre pas':r.hasZero?'Ça rentre sur le papier, sans marge':'Ça rentre sur le papier';
 $('explain').textContent=!r.passes?(rotate?'Même en tournant le carton à angle droit.':'Sans tourner le carton.'):(r.hasZero?'Un côté est à la limite. Garde une marge en pratique.':(rotate?'Rotation à angle droit autorisée.':'Orientation conservée.'));
 $('axes').replaceChildren(...r.delta.map((d,i)=>{const li=document.createElement('li');const strong=document.createElement('strong');strong.textContent=d<0?cm(-d)+' de trop':d===0?'Aucune marge':cm(d)+' de marge';li.append(titles[i]+' : '+cm(r.c[i])+' sur '+cm(r.e[i])+' · ',strong);return li;}));
 $('result').hidden=false;$('result').focus();
});
