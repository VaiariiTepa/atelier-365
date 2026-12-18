(function(root, factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.Coupe=factory()})(globalThis,function(){
'use strict';
// Dimensions en millimètres entiers ; q = nombre de pièces identiques.
function millimetres(s){
  s=String(s).trim();
  if(!/^(?:\d{1,4})(?:[.,]\d)?$/.test(s))return null;
  const [units,tenths='0']=s.split(/[.,]/);
  const n=+units*10 + +tenths;
  return n>0&&n<=99990?n:null;
}
function plan(w,d,rw,rl,q,fixed=false){
  if(![w,d,rw,rl,q].every(Number.isSafeInteger)||[w,d,rw,rl,q].some(n=>n<1)||q>40)return null;
  const modes=[{key:'D',x:w,y:d,cap:Math.min(q,Math.floor(rw/w))}];
  if(!fixed&&w!==d)modes.push({key:'T',x:d,y:w,cap:Math.min(q,Math.floor(rw/d))});
  const [direct,turned={cap:0,y:0}]=modes;
  const fits=Array(q+1).fill(null);
  for(let a=0;a<=(direct.cap?q:0);a++){
    for(let b=0;b<=(turned.cap?q-a:0);b++){
      const len=a*direct.y+b*turned.y;
      if(!len||len>rl)continue;
      const min=a+b, max=Math.min(q,a*direct.cap+b*turned.cap);
      for(let n=min;n<=max;n++){
        const old=fits[n];
        if(!old||old.len>len||(old.len===len&&old.b>b))fits[n]={a,b,len,n};
      }
    }
  }
  const best=[{count:0,len:0,parts:[]}];
  for(let n=1;n<=q;n++){
    let answer=null;
    for(let s=n;s>=1;s--){
      const f=fits[s], rest=best[n-s];
      if(!f||!rest)continue;
      const count=rest.count+1,len=rest.len+f.len;
      if(!answer||count<answer.count||count===answer.count&&len<answer.len)answer={count,len,parts:[f,...rest.parts]};
    }
    best[n]=answer;
  }
  const answer=best[q];
  if(!answer)return null;
  const rolls=answer.parts.map(f=>{
    let remain=f.n, y=0;
    const order=[...Array(f.a).fill(direct),...Array(f.b).fill(turned)];
    return {len:f.len,rows:order.map((m,i)=>{
      const count=Math.min(m.cap,remain-(order.length-i-1)); remain-=count;
      const row={key:m.key,count,w:m.x,h:m.y,y};y+=m.y;return row;
    })};
  });
  return {count:answer.count,len:answer.len,rolls};
}
return {millimetres,plan};
});
