'use strict';
const el = id => document.getElementById(id);
const edge=['top','right','bottom','left'];
const sizes=['w','h'];
let objectUrl=null;
let state;
function number(id){
 const field=el(id);
 return field.value.trim()===''?NaN:Number(field.value);
}
function setFormat(){
 const custom=el('format').value==='custom';
 el('custom').hidden=!custom;
 if(!custom){
   const [w,h]=el('format').value.split(',').map(Number);
   el('w').value=w; el('h').value=h;
 }
 refresh();
}
function refresh(){
 const w=number('w'),h=number('h');
 const dims=sizes.filter(k=>!Number.isInteger(number(k))||number(k)<64||number(k)>4096);
 const m=Object.fromEntries(edge.map(k=>[k,number(k)]));
 const margins=edge.filter(k=>!Number.isInteger(m[k])||m[k]<0);
 const invalid=new Set([...dims,...margins]);
 const x=w-m.left-m.right, y=h-m.top-m.bottom;
 let msg='';
 if(dims.length)msg='Indique une largeur et une hauteur entières entre 64 et 4096 px.';
 else if(margins.length)msg='Chaque marge doit être un nombre entier positif ou zéro.';
 else if(x<1||y<1){
   if(x<1){invalid.add('left');invalid.add('right')}
   if(y<1){invalid.add('top');invalid.add('bottom')}
   msg='Les marges couvrent tout le cadre. Réduis les marges indiquées.';
 }
 for(const id of [...sizes,...edge]){
  if(invalid.has(id)){el(id).setAttribute('aria-invalid','true');el(id).setAttribute('aria-describedby','error')}
  else{el(id).removeAttribute('aria-invalid');el(id).removeAttribute('aria-describedby')}
 }
 el('error').hidden=!msg; el('error').textContent=msg;
 el('viewport').dataset.mode=msg?'invalid':'normal';
 el('export').disabled=Boolean(msg);
 if(!dims.length){
  el('dim').textContent=w+' × '+h;
  el('viewport').style.setProperty('--ratio',w+'/'+h);
  el('viewport').style.setProperty('--viewwidth',Math.max(42,Math.min(340,Math.round(224*w/h)))+'px');
 }
 if(msg){el('area').textContent='Zone utile non calculée';state=null;return;}
 state={w,h,m,x,y};
 for(const [i,prop] of ['--t','--r','--b','--l'].entries()){
  el('viewport').style.setProperty(prop,(100*m[edge[i]]/(i%2===0?h:w))+'%');
 }
 el('area').textContent='Zone utile : '+x+' × '+y+' px';
}
function download(){
 if(!state)return;
 const {w,h,m,x,y}=state;
 const canvas=document.createElement('canvas');
 canvas.width=w;canvas.height=h;
 const g=canvas.getContext('2d');
 g.fillStyle='rgba(37,27,89,0.78)';
 g.fillRect(0,0,w,m.top);
 g.fillRect(0,h-m.bottom,w,m.bottom);
 g.fillRect(0,m.top,m.left,y);
 g.fillRect(w-m.right,m.top,m.right,y);
 canvas.toBlob(blob=>{
   if(!blob){el('status').textContent='Impossible de créer le PNG.';return;}
   const u=URL.createObjectURL(blob),a=document.createElement('a');
   a.href=u;a.download='cadre-tranquille-'+w+'x'+h+'.png';
   document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(u),2000);
   el('status').textContent='Guide PNG téléchargé.';
 },'image/png');
}
function showImageError(text){
 el('image-error').textContent=text;
 el('image-error').hidden=!text;
}
function closePhoto(){
 if(objectUrl)URL.revokeObjectURL(objectUrl);
 objectUrl=null;
 showImageError('');
 el('photo').removeAttribute('src');
 el('photo').hidden=true;
 el('image').value='';
 el('clear').hidden=true;
}
el('image').addEventListener('change',()=>{
 const f=el('image').files[0];
 if(!f)return;
 showImageError('');
 if(!['image/jpeg','image/png','image/webp','image/avif'].includes(f.type)||f.size>12*1024*1024){
  showImageError('Image refusée : utilise JPEG, PNG, WebP ou AVIF (12 Mo max).');
  el('image').value='';return;
 }
 if(objectUrl)URL.revokeObjectURL(objectUrl);
 objectUrl=URL.createObjectURL(f);
 el('photo').onload=()=>{el('photo').hidden=false;el('clear').hidden=false;el('status').textContent='Image chargée dans l’aperçu.';};
 el('photo').onerror=()=>{closePhoto();showImageError('Impossible de lire cette image.');};
 el('photo').src=objectUrl;
});
el('clear').addEventListener('click',()=>{closePhoto();el('image').focus();});
el('format').addEventListener('change',setFormat);
for(const k of [...edge,...sizes])el(k).addEventListener('input',refresh);
el('export').addEventListener('click',download);
setFormat();
