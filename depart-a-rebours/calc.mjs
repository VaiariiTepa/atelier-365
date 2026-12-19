export const maxSteps=12;
export const integer=(raw,min,max)=>/^\d+$/.test(String(raw))&&Number(raw)>=min&&Number(raw)<=max;
const dateFmt=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'});
export const stamp=(n)=>new Date(n).toISOString().slice(0,16);
export const hhmm=(n)=>stamp(n).slice(11).replace(':',' h ');
export const displayDate=(n)=>dateFmt.format(new Date(n));
export function calculate({date,time,margin,steps}){
 const fail=(message,field)=>({ok:false,message,field});
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'1900-01-01'||date>'2199-12-31')return fail('Choisis une date entre 1900 et 2199.','date');
 if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))return fail('Indique une heure d’arrivée.','time');
 const end=Date.parse(date+'T'+time+':00Z');
 if(!Number.isFinite(end)||stamp(end)!==date+'T'+time)return fail('Cette date n’existe pas.','date');
 if(!integer(margin,0,1440))return fail('Indique une marge entre 0 et 1 440 minutes.','margin');
 if(!Array.isArray(steps)||steps.length<1||steps.length>maxSteps)return fail('Ajoute entre 1 et 12 étapes.','add');
 for(const [i,s] of steps.entries()){
  if(typeof s.name!=='string'||!s.name.trim()||s.name.length>55)return fail('Donne un nom à l’étape '+(i+1)+'.','name-'+i);
  if(!integer(s.minutes,1,1440))return fail('Indique une durée entre 1 et 1 440 minutes pour l’étape '+(i+1)+'.','min-'+i);
 }
 const total=steps.reduce((a,s)=>a+Number(s.minutes),Number(margin));
 let current=end-total*60000;
 const entries=steps.map(s=>{const o={name:s.name.trim(),minutes:Number(s.minutes),at:current};current+=o.minutes*60000;return o;});
 if(Number(margin)>0)entries.push({name:'Marge à l’arrivée',minutes:Number(margin),at:current});
 entries.push({name:'Heure d’arrivée visée',minutes:null,at:end});
 return {ok:true,start:entries[0].at,end,total,entries};
}
