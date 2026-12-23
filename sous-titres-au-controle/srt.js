(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AtlasSrt = api;
})(globalThis, function () {
  'use strict';
  const MAX_INPUT = 120000;
  const T = /^(\d{2}):([0-5]\d):([0-5]\d),(\d{3})$/;
  const INDEX = /^\d{1,9}$/;
  const NUM = /^\d{1,2}(?:[,.]\d{1,2})?$/;
  const DEMO_BEFORE = '1\n00:00:01,000 --> 00:00:03,000\nLa capsule commence.\n\n2\n00:00:02,500 --> 00:00:05,000\nLe texte reste le même.';
  const DEMO_AFTER = DEMO_BEFORE.replace('00:00:02,500 -->','00:00:03,000 -->');
  function threshold(value) {
    const trimmed = String(value).trim();
    if (!NUM.test(trimmed)) return null;
    const n = Number(trimmed.replace(',', '.'));
    return Number.isFinite(n) && n >= 1 && n <= 60 ? n : null;
  }
  function time(input) {
    const m = T.exec(input);
    return m ? 1000 * (+m[1] * 3600 + +m[2] * 60 + +m[3]) + +m[4] : null;
  }
  function lines(raw) {
    const out=[]; const rx=/\r\n|\r|\n/g; let m, from=0;
    while ((m=rx.exec(raw))) {
      out.push({text:raw.slice(from,m.index), line:out.length+1, from, to:m.index});
      from=rx.lastIndex;
    }
    out.push({text:raw.slice(from), line:out.length+1, from, to:raw.length});
    out[0].text=out[0].text.replace(/^\uFEFF/,'');
    return out;
  }
  const tags=/<\/?(?:b|i|u|s)(?:[ \t]*)>|<font(?:[ \t]+[^<>]*?)?>|<\/font[ \t]*>/gi;
  const entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  const segmenter=typeof Intl.Segmenter==='function' ? new Intl.Segmenter(undefined,{granularity:'grapheme'}) : null;
  function visibleText(raw) {
    return raw.replace(tags,'').replace(/&(amp|lt|gt|quot|apos|nbsp);/g,(_,key)=>entities[key]).trim();
  }
  function graphemes(raw) {
    const s = visibleText(raw);
    if (/^[\x00-\x7f]*$/.test(s)) return s.length;
    if (!segmenter) return Array.from(s).length;
    let n=0;
    for(const ignored of segmenter.segment(s)) n++;
    return n;
  }
  function looksTiming(s) {
    return /^(?:[ \t]*\d{1,4}:\d{1,2}:\d{1,2})|-->/.test(s);
  }
  function numbered(s) {
    const key=s.trim();
    return INDEX.test(key) && Number(key)>0;
  }
  function analyze(raw, limit=17) {
    if (typeof raw!=='string') throw new TypeError('Le SRT doit être du texte.');
    if (typeof limit!=='number'||!Number.isFinite(limit)||limit<1||limit>60) throw new RangeError('Repère attendu entre 1 et 60.');
    const issues=[], cues=[], totals={timing:0,overlap:0,speed:0,format:0};
    const output={status:'done',blockCount:0,validCount:0,issues,totals,peakCps:null};
    if (raw.length>MAX_INPUT) { output.status='too-large'; return output; }
    if (!raw.trim()) { output.status='empty'; return output; }
    let cur=[]; const groups=[];
    for(const row of lines(raw)) {
      if (!row.text.trim()) {
        if(cur.length) groups.push(cur);
        cur=[];
      } else cur.push(row);
    }
    if(cur.length) groups.push(cur);
    const issue=(type,code,block,row,data={})=>{
      totals[type]++;
      issues.push({type,code,block,line:row.line,from:row.from,to:row.to,...data});
    };
    const groupsWithBreaks=[];
    for(const group of groups) {
      let start=0;
      for(let i=2;i<group.length-1;i++) {
        if(i>=start+2 && numbered(group[i].text) && looksTiming(group[i+1].text) &&
          (/-->/.test(group[i+1].text) || /^ *\d{2}:/.test(group[i+1].text))){
          groupsWithBreaks.push({row:group.slice(start,i),separatorMissing:start!==0});
          start=i;
        }
      }
      groupsWithBreaks.push({row:group.slice(start),separatorMissing:start!==0});
    }
    for(const {row,separatorMissing} of groupsWithBreaks) {
      const n=++output.blockCount;
      if(separatorMissing) issue('format','missing-separator',n,row[0]);
      let idx=0;
      if(numbered(row[0].text)) idx=1;
      else{
        issue('format','missing-counter',n,row[0]);
        if(!looksTiming(row[0].text) && row[1] && looksTiming(row[1].text)) idx=1;
      }
      const timing=row[idx];
      if(!timing){issue('timing','missing-time',n,row[0]);continue;}
      const pair=timing.text.trim().split(/[ \t]*-->[ \t]*/);
      if(pair.length!==2 || !pair[0] || !pair[1]){
        issue('timing','malformed-time',n,timing);continue;
      }
      const start=time(pair[0]), end=time(pair[1]);
      if(start===null || end===null) {issue('timing','malformed-time',n,timing);continue;}
      if(end<=start) {issue('timing','nonpositive',n,timing);continue;}
      const length=graphemes(row.slice(idx+1).map((line)=>line.text.trim()).join(' '));
      if(!length) issue('format','missing-text',n,timing);
      const cps=length ? 1000*length/(end-start) : null;
      if(cps!==null){
        output.peakCps=Math.max(output.peakCps??0,cps);
        if(1000*length > limit*(end-start)+1e-7) issue('speed','fast',n,timing,{cps,limit,length});
      }
      cues.push({n,start,end,timing});
    }
    output.validCount=cues.length;
    cues.sort((a,b)=>a.start-b.start||a.n-b.n);
    let farthest=null;
    for(const cue of cues){
      if (farthest && cue.start < farthest.end) {
        const ms=Math.min(cue.end,farthest.end)-cue.start;
        issue('overlap','cross',cue.n,cue.timing,{other:farthest.n,ms});
      }
      if (!farthest || cue.end>farthest.end) farthest=cue;
    }
    issues.sort((a,b)=>a.line-b.line || a.type.localeCompare(b.type));
    return output;
  }
  return Object.freeze({analyze,threshold,time,visibleText,graphemes,DEMO_BEFORE,DEMO_AFTER,MAX_INPUT});
});
