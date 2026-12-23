(function(){
  'use strict';
  const S=globalThis.AtlasSrt, q=(s)=>document.querySelector(s);
  const form=q('#form'), source=q('#source'), threshold=q('#threshold'), example=q('#example');
  const results=q('#results'), badge=q('#result-badge'), live=q('#announce');
  const GROUPS=[['all','Tout'],['timing','Timecodes'],['overlap','Chevauchements'],['speed','Vitesse'],['format','Structure']];
  const round=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:2});
  const seconds=new Intl.NumberFormat('fr-FR',{minimumFractionDigits:0,maximumFractionDigits:3});
  let model=null, dirty=false, filter='all', limit=24;
  function node(tag,className='',content){
    const el=document.createElement(tag);
    if(className) el.className=className;
    if(content!==undefined) el.textContent=content;
    return el;
  }
  function state(label,value){badge.textContent=label;badge.dataset.state=value;}
  function issueText(i){
    switch(i.code){
      case 'missing-time':return ['Ligne de timecodes manquante','Ajoute la ligne de début et de fin, séparées par -->.'];
      case 'malformed-time':return ['Timecode illisible','Attendu : HH:MM:SS,mmm --> HH:MM:SS,mmm. Minutes et secondes de 00 à 59.'];
      case 'nonpositive':return ['Durée nulle ou inversée','La fin doit être strictement après le début.'];
      case 'missing-counter':return ['Numéro de bloc absent ou invalide','Le SRT courant commence chaque bloc par un numéro entier positif.'];
      case 'missing-separator':return ['Ligne vide manquante','Sépare ce bloc du précédent par une ligne vide.'];
      case 'missing-text':return ['Texte du sous-titre manquant','Ce bloc a des timecodes mais aucun caractère visible à lire.'];
      case 'fast':return ['Lecture rapide',round.format(i.cps)===round.format(i.limit)?'Légèrement au-dessus du repère de '+round.format(i.limit)+' car./s avant arrondi.':round.format(i.cps)+' car./s pour un repère de '+round.format(i.limit)+' ; '+i.length+' caractères.'];
      case 'cross':return ['Chevauchement de '+seconds.format(i.ms/1000)+' s','En commun avec le bloc '+i.other+'.'];
      default:return ['À vérifier','Consulte cette ligne dans le SRT.'];
    }
  }
  function jump(i){
    source.focus();
    source.setSelectionRange(i.from,i.to);
    const h=parseFloat(getComputedStyle(source).lineHeight);
    source.scrollTop=Math.max(0,h*(i.line-1)-source.clientHeight/3);
  }
  function notice(text,help){
    const p=node('p','error-note');
    p.append(node('strong','',text),document.createTextNode(' '+help));
    results.replaceChildren(p);
    state('À VÉRIFIER','issues');
    live.textContent=text+' '+help;
  }
  function render(){
    if(!model)return;
    const m=model, clean=m.issues.length===0, headline=clean?'Aucun écart détecté':m.issues.length===1?'1 point à vérifier':m.issues.length+' points à vérifier';
    state(clean?'SANS SIGNAL':'À VÉRIFIER',clean?'clean':'issues');
    const verdict=node('div','verdict');verdict.dataset.clean=String(clean);
    verdict.append(node('strong','',headline),node('span','',m.blockCount+' '+(m.blockCount===1?'bloc lu':'blocs lus')+' · '+m.validCount+' '+(m.validCount===1?'plage valide':'plages valides')));
    const counts=node('div','counts');
    for(const [label,value] of [['Timecodes',m.totals.timing],['Chevauchements',m.totals.overlap],['Vitesse',m.totals.speed]]){
      const el=node('div','metric');el.append(node('span','',String(value)),document.createTextNode(label));counts.append(el);
    }
    const frag=document.createDocumentFragment();frag.append(verdict,counts);
    if(!clean){
      const filters=node('div','filters');
      filters.setAttribute('role','group');filters.setAttribute('aria-label','Filtrer les points à vérifier');
      for(const [key,label] of GROUPS){
        const n=key==='all'?m.issues.length:m.totals[key];
        if(key!=='all'&&!n)continue;
        const b=node('button','filter',label+' · '+n);b.type='button';b.dataset.filter=key;
        b.setAttribute('aria-pressed',String(filter===key));
        b.addEventListener('click',()=>{filter=key;limit=24;render();results.querySelector('[data-filter="'+key+'"]').focus();});
        filters.append(b);
      }
      frag.append(filters);
      const subset=filter==='all'?m.issues:m.issues.filter(i=>i.type===filter);
      const ul=node('ul','issue-list');
      for(const item of subset.slice(0,limit)){
        const li=node('li'), b=node('button','issue-button');
        const [title,help]=issueText(item);
        b.type='button';
        b.append(node('strong','',title),node('span','','Bloc '+item.block+' · ligne '+item.line+' · '+help+' Aller à la ligne.'));
        b.addEventListener('click',()=>jump(item));
        li.append(b);ul.append(li);
      }
      if(subset.length)frag.append(ul);
      else frag.append(node('p','no-filter','Aucun point dans cette catégorie.'));
      if(subset.length>limit){
        const row=node('div','more'), b=node('button','ghost','Afficher la suite ('+(subset.length-limit)+')');
        b.type='button';b.addEventListener('click',()=>{const old=limit;limit+=24;render();results.querySelectorAll('.issue-button')[old]?.focus();});
        row.append(b);frag.append(row);
      }
    } else if(m.peakCps!==null){
      frag.append(node('p','details-note','Pic de lecture : '+round.format(m.peakCps)+' caractères par seconde.'));
    }
    results.replaceChildren(frag);
    return headline+'. '+m.blockCount+' blocs lus. Aucun changement du texte.';
  }
  function sync(){
    example.disabled=Boolean(source.value.trim());
  }
  function edit(){
    source.removeAttribute('aria-invalid');threshold.removeAttribute('aria-invalid');sync();
    if(!dirty&&!model)return;
    model=null;
    results.replaceChildren(node('div','empty-state','Saisie modifiée. Relance l’analyse.'));
    state('À RELANCER','stale');
    live.textContent='Saisie modifiée. Relance l’analyse.';
  }
  source.addEventListener('input',edit);
  threshold.addEventListener('input',edit);
  example.addEventListener('click',()=>{
    if(source.value.trim())return;
    source.value=S.DEMO_BEFORE;
    edit();
    source.focus();
    live.textContent='Exemple SRT inséré. Lance l’analyse pour le vérifier.';
  });
  form.addEventListener('submit',(e)=>{
    e.preventDefault();
    source.removeAttribute('aria-invalid');threshold.removeAttribute('aria-invalid');
    model=null;dirty=true;
    const n=S.threshold(threshold.value);
    if(n===null){threshold.setAttribute('aria-invalid','true');notice('Repère invalide.','Saisis un nombre de 1 à 60, par exemple 17 ou 16,5.');threshold.focus();return;}
    const report=S.analyze(source.value,n);
    if(report.status==='empty'){source.setAttribute('aria-invalid','true');notice('Aucun SRT à analyser.','Colle le contenu d’un fichier SRT ou charge l’exemple.');source.focus();return;}
    if(report.status==='too-large'){source.setAttribute('aria-invalid','true');notice('Texte trop long.','Analyse un extrait de moins de 120 000 caractères à la fois.');source.focus();return;}
    model=report;filter='all';limit=24;live.textContent=render();
  });
  sync();
})();
