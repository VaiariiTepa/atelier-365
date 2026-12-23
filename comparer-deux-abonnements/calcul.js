/* A025 : calcul local en francs CFP entiers. Compatible navigateur et tests Node. */
'use strict';
(function(scope,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else scope.A025=api})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const keys=['months','promo','regular','fee'];
 const example={A:{months:'3',promo:'1000',regular:'3000',fee:'1000'},B:{months:'0',promo:'',regular:'2500',fee:'0'}};
 const blank=()=>({months:'',promo:'',regular:'',fee:''});
 function integer(raw,max,label){
  if(typeof raw!=='string'&&typeof raw!=='number')return{error:'Renseigne '+label+'.'};
  const s=String(raw).trim();
  if(s==='')return{error:'Renseigne '+label+'.'};
  if(!/^(?:[0-9]+|[0-9]{1,3}(?:[ \u00a0\u202f][0-9]{3})+)$/.test(s))return{error:'Écris un nombre entier positif ou zéro.'};
  const n=Number(s.replace(/[ \u00a0\u202f]/g,''));
  if(!Number.isSafeInteger(n)||n>max)return{error:'Maximum : '+new Intl.NumberFormat('fr-FR').format(max)+'.'};
  return{value:n};
 }
 function offer(input){
  const x={...blank(),...input},errors={},vals={};const a=integer(x.months,12,'le nombre de mois en promo');if(a.error)errors.months=a.error;else vals.months=a.value;
  const needsPromo=a.value>0,needsRegular=a.value<12;
  const need={promo:needsPromo,regular:needsRegular,fee:true};
  const labels={promo:'le prix promotionnel',regular:'le prix normal',fee:'les frais de départ (0 si aucun)'};
  for(const k of ['promo','regular','fee']){
   if(need[k]){const v=integer(x[k],9999999,labels[k]);if(v.error)errors[k]=v.error;else vals[k]=v.value}
   else vals[k]=0;
  }
  if(Object.keys(errors).length)return{valid:false,errors};
  const {months:m,promo:p,regular:r,fee:f}=vals;
  const monthlies=Array.from({length:12},(_,i)=>(i<m?p:r)+(i===0?f:0));
  const promoTotal=m*p,normalTotal=(12-m)*r,total=promoTotal+normalTotal+f;
  return{valid:true,months:m,promo:p,regular:r,fee:f,promoTotal,normalTotal,total,monthlies};
 }
 function compare(a,b){const A=offer(a),B=offer(b);if(!A.valid||!B.valid)return{valid:false,A,B};const delta=A.total-B.total;return{valid:true,A,B,difference:Math.abs(delta),cheapest:delta===0?'=':delta<0?'A':'B'};}
 return{integer,offer,compare,keys,blank,example}
});
