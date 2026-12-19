import {TAHITI,cities,local,slots,frDate} from "./engine.mjs";
const $ = (s) => document.querySelector(s);
const el = (tag,txt,cls) => {
  const x=document.createElement(tag);
  if(txt) x.textContent=txt;
  if(cls) x.className=cls;
  return x;
};
const form=$("#planner"), places=$("#places"), state=$("#state"), output=$("#results");
const zones=Object.keys(cities).filter(z=>z!==TAHITI);
let seq=0, current=[],visible=0;
$("#date").value=local(Date.now(),TAHITI).date;
function controls() {
  $("#add").disabled=places.children.length>=4;
  const used=[...places.querySelectorAll("select")].map(x=>x.value);
  for(const select of places.querySelectorAll("select")) for(const o of select.options) 
    o.disabled=o.value!==select.value && used.includes(o.value);
}
function stale() {
  if (!output.hidden) state.textContent="Horaires modifiés. Relance la recherche.";
  output.hidden=true;
  state.className="";
}
function place(zone,start,end,focus=false) {
  const id=++seq, p=el("div",null,"place"), bar=el("div",null,"place-top");
  const city=el("label", zone===TAHITI ? null : "Lieu");
  p.dataset.id=id;
  if(zone===TAHITI) {
    bar.append(el("b","Tahiti · lieu de référence"));
    p.dataset.fixed=zone;
  } else {
    const s=el("select");
    s.setAttribute("aria-label",`Lieu ${id}`);
    for(const z of zones) {
      const o=el("option",cities[z]); o.value=z; s.append(o);
    }
    s.value=zone; city.append(s);
    bar.append(city);
    if (id>2) {
      const b=el("button","Retirer");
      b.type="button"; b.setAttribute("aria-label",`Retirer le lieu ${id}`);
      b.addEventListener("click",()=>{
        p.remove();controls();stale();$("#add").focus();
      });
      bar.append(b);
    }
  }
  const h=el("div",null,"hours");
  for(const [name,value,label] of [["start",start,"Disponible dès"],["end",end,"Disponible jusqu’à"]]) {
    const l=el("label",name==="start"?"Début local":"Fin locale"), i=el("input");
    i.type="time";i.required=true;i.value=value;i.dataset.kind=name;
    i.setAttribute("aria-label",`${label} · ${cities[zone]}`);
    l.append(i);h.append(l);
  }
  p.append(bar,h); places.append(p); controls();
  if(focus) p.querySelector("select").focus();
}
place(TAHITI,"07:00","21:00");
place("Europe/Paris","08:00","21:00");
$("#add").addEventListener("click",()=>{
  if (places.children.length>=4) return;
  const used=[...places.querySelectorAll("select")].map(x=>x.value);
  place(zones.find(z=>!used.includes(z)),"08:00","21:00",true);stale();
});
form.addEventListener("input",()=>{stale();for(const x of form.querySelectorAll("[aria-invalid]")) x.removeAttribute("aria-invalid");});
places.addEventListener("change",e=>{
  if(e.target.tagName!=="SELECT") return;
  controls();
  e.target.closest(".place").querySelectorAll("input").forEach((x,i)=>
    x.setAttribute("aria-label",`${i===0?"Disponible dès":"Disponible jusqu’à"} · ${cities[e.target.value]}`));
});
function human(t) {return t.replace(":", " h ");}
function utc(n) {const abs=Math.abs(n);return `UTC${n<0?"−":"+"}${Math.floor(abs/60)}${abs%60?":"+String(abs%60).padStart(2,"0"):""}`;}
function result(item,index) {
  const li=el("li"), title=el("h3",`Créneau ${index+1}`);
  title.style.cssText="margin:0 0 4px;font-size:1rem";
  li.append(title);
  const lines=item.rows.map(r=>{
    const row=el("div",null,"resultrow"), name=el("b",cities[r.zone]),
      clock=el("span",`${human(r.start)} à ${human(r.end)}`),
      day=el("small",`${frDate(r.date)} · ${utc(r.offset)}`,r.date!==item.rows[0].date?"accent":null);
    row.append(name,clock,day);li.append(row);
    return `${name.textContent} : ${day.textContent}, ${clock.textContent}`;
  });
  const copy=el("button","Copier les heures","subtle copy"), feedback=el("div",null,"copy-feedback");
  copy.type="button";
  feedback.setAttribute("role","status");
  copy.addEventListener("click",async()=>{
    const value=lines.join("\n");
    try {
      await navigator.clipboard.writeText(value);
      feedback.replaceChildren(document.createTextNode("Horaires copiés."));
    } catch {
      const area=el("textarea");
      area.value=value;area.readOnly=true;area.rows=4;
      area.style.width="100%";
      area.setAttribute("aria-label","Horaires à copier");
      feedback.replaceChildren(document.createTextNode("Sélectionne le texte pour le copier."),area);
      area.focus();area.select();
    }
  });
  li.append(copy,feedback);return li;
}
function showNext() {
  const target=$("#matches"), from=visible;
  for (const item of current.slice(visible,visible+3)) target.append(result(item,visible++));
  $("#more").hidden=visible>=current.length;
  if(from>0 && target.children[from]){
    const h=target.children[from].querySelector("h3"); h.tabIndex=-1; h.focus();
  }
}
$("#more").addEventListener("click",showNext);
form.addEventListener("submit",e=>{
  e.preventDefault(); state.textContent=""; state.className="";
  for(const x of form.querySelectorAll("[aria-invalid]")) x.removeAttribute("aria-invalid");
  const participants=[...places.children].map(w=>({
    zone:w.dataset.fixed??w.querySelector("select").value,
    start:w.querySelector('[data-kind="start"]').value,
    end:w.querySelector('[data-kind="end"]').value
  }));
  let errored;
  try{
    if (!$("#date").validity.valid) errored=$("#date");
    if(!errored) {
      const i=participants.findIndex(x=>!x.start||!x.end||x.start>=x.end);
      if(i>=0) errored=places.children[i].querySelector('[data-kind="end"]');
    }
    current=slots($("#date").value,participants,Number($("#duration").value));
  } catch(error) {
    output.hidden=true; state.textContent=error.message; state.className="error";
    if(errored) {errored.setAttribute("aria-invalid","true");errored.focus();}
    return;
  }
  if(!current.length) {
    output.hidden=true;state.textContent="Aucun créneau commun à cette date. Élargis une plage ou essaie une autre date.";
    return;
  }
  output.hidden=false;
  $("#summary").textContent=`${current.length} créneau${current.length===1?"":"x"} possible${current.length===1?"":"s"} · ${frDate($("#date").value)} à Tahiti`;
  $("#matches").replaceChildren();visible=0;showNext();
  $("#r-title").focus();
});
