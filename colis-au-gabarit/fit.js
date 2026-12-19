export function parseCm(text) {
 const s=text.trim();
 if(!/^(?:\d{1,4}(?:[.,]\d{1,2})?|[.,]\d{1,2})$/.test(s)) return null;
 const n=Math.round(100*Number(s.replace(',','.')));
 return n>0&&n<=100000?n:null;
}
export function compare(carton, espace, rotate=true) {
 const c=rotate?[...carton].sort((a,b)=>b-a):[...carton];
 const e=rotate?[...espace].sort((a,b)=>b-a):[...espace];
 const delta=e.map((v,i)=>v-c[i]);
 return {c,e,delta,passes:delta.every(v=>v>=0),hasZero:delta.includes(0)};
}
