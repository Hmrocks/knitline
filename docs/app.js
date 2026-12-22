const $ = s => document.querySelector(s);
const fmt = (n,d=0) => n.toLocaleString('en-US',{maximumFractionDigits:d});
const pct = (n,d) => d ? (100*n/d).toFixed(1)+'%' : '—';
const sum = (rows,key) => rows.reduce((v,r)=>v+r[key],0);
const unique = (rows,key) => [...new Set(rows.map(r=>r[key]))].sort();
const short = d => new Date(d+'T12:00:00').toLocaleDateString('en-US',{month:'short',day:'numeric'});
const groups = (rows,key) => unique(rows,key).map(k=>[k,rows.filter(r=>r[key]===k)]);
const facts = DATA.rows.map(([id,day,brand,fabric,a,b,c,rejected])=>
  ({id,day,brand,fabric,a,b,c,total:a+b+c,rejected}));
const brands = unique(facts,'brand');
const colors = ['#365fe3','#18a295','#f4ac51'];
const menu = (label,options,value,action) => `<select aria-label="${label}" onchange="${action}">${options.map(o=>`<option ${o===value?'selected':''}>${o}</option>`).join('')}</select>`;
const title = (text,sub,filters='') => `<div class="row title"><div><h1>${text}</h1><p>${sub}</p></div><div class="filters">${filters}</div></div>`;
const card = (label,val,sub,color='') => `<article><div class="label">${color?`<i style="background:${color}"></i>`:''}${label}</div><div class="value">${val}</div><small>${sub}</small></article>`;
const table = (headers,rows) => `<div class="scroll"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const legend = labels => `<div class="legend">${labels.map((l,i)=>`<span><i style="background:${colors[i]}"></i>${l}</span>`).join('')}</div>`;
const months = ['All months','June','July','August'];
let month=months[0], brand='All brands', modelBrand='All brands', page='production', selected=[], buckets=[], tips=[];
function render(next=page){
  page=next;
  document.querySelectorAll('nav button').forEach(b=>{
    b.classList.toggle('active',b.dataset.page===page);
    b.setAttribute('aria-pressed',b.dataset.page===page);
  });
  $('#app').innerHTML=({production,quality,forecast})[page]();
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>render(b.dataset.page));
function showTip(i,el){
  const tip=$('.tip');
  tip.textContent=tips[i];
  tip.hidden=false;
  tip.style.left=Math.max(0, Math.min(el.getBoundingClientRect().left-$('.chart').getBoundingClientRect().left+$('.chart').scrollLeft-tip.offsetWidth/2,$('.chart').scrollWidth-tip.offsetWidth))+'px';
}
function chart(items,keys,compare=false){
  const peak=Math.max(1,...items.map(r=>compare?Math.max(...keys.map(k=>r[k])):keys.reduce((v,k)=>v+r[k],0)));
  const scale=10**Math.floor(Math.log10(peak/4));
  const max=Math.ceil(peak/4/scale)*4*scale;
  const step=626/items.length, width=step*.69;
  let svg='';
  tips=[];
  for(let i=0;i<=4;i++){
    const y=235-52*i, n=max*i/4;
    svg+=`<path d="M54 ${y}H680" stroke="#dfe6ed" stroke-dasharray="4 4"/><text x="46" y="${y+4}" text-anchor="end">${n>=1000?fmt(n/1000,1)+'k':fmt(n,1)}</text>`;
  }
  items.forEach((r,i)=>{
    const x=54+step*(i+.5);
    let y=235;
    keys.forEach((k,j)=>{
      const h=r[k]*208/max;
      if(!compare)y-=h;
      svg+=`<rect x="${x-width/2+(compare?j*width/2:0)}" y="${compare?235-h:y}" width="${compare?width*.48:width}" height="${h}" fill="${colors[j]}" rx="1.5"/>`;
    });
    if(i%Math.ceil(items.length/7)===0)svg+=`<text x="${x}" y="259" text-anchor="middle">${r.label}</text>`;
    const text=compare?`${r.label} · Actual ${fmt(r.actual,2)} · Model ${fmt(r.prediction,2)}`:`${r.label} · ${fmt(r.a+r.b+r.c,2)} · ${r.days} reported days`;
    tips.push(text);
    svg+=`<rect class="hit" tabindex="0" role="button" aria-label="${text}" x="${x-step/2}" y="20" height="216" width="${step}" onmouseover="showTip(${i},this)" onfocus="showTip(${i},this)" onblur="$('.tip').hidden=true" onmouseout="$('.tip').hidden=true" onclick="${compare?'forecastDetail':'periodDetail'}(${i})" onkeydown="if(event.key==='Enter')this.onclick()"/>`;
  });
  return `<div class="chart"><svg viewBox="0 0 696 275">${svg}</svg><div class="tip" hidden></div></div>`;
}
function production(){
  const m=months.indexOf(month);
  selected=facts.filter(r=>(brand==='All brands'||r.brand===brand)&&(!m||+r.day.slice(5,7)===m+5));
  const total=sum(selected,'total'),days=unique(selected,'day');
  const dated=selected.map(r=>{
    const date=new Date(r.day+'T12:00:00Z');
    if(!m)date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
    return {...r,period:date.toISOString().slice(0,10)};
  });
  buckets=groups(dated,'period').map(([key,g])=>({label:short(key),g,days:unique(g,'day').length,a:sum(g,'a')/100,b:sum(g,'b')/100,c:sum(g,'c')/100}));
  const rank=groups(selected,brand==='All brands'?'brand':'fabric').map(([name,g])=>[name,sum(g,'total')]).sort((a,b)=>b[1]-a[1]);
  const labels=['Shift A','Shift B','Shift C'];
  return title('Production overview',`${short(days[0])} – ${short(days.at(-1))}, 2022 · ${days.length} reporting days · ${fmt(selected.length)} records`,
    menu('Brand',['All brands',...brands],brand,'brand=this.value;render()')+menu('Month',months,month,'month=this.value;render()'))+
  `<div class="metrics">${card('Total output',fmt(total/100),'Reported quantity · A + B + C')}
  ${['a','b','c'].map((k,i)=>card(labels[i],fmt(sum(selected,k)/100),pct(sum(selected,k),total)+' of total output',colors[i])).join('')}</div>
  <div class="grid"><section><div class="row"><h2>${m?'Daily':'Weekly'} output</h2>${legend(labels)}</div>
  <p>${m?'Select a day':'Weeks start Monday · Select a week'} to inspect records</p>
  ${chart(buckets,['a','b','c'])}<p>Only reported dates are included. Quantities use the source’s units.</p></section>
  <section><h2>Output by ${brand==='All brands'?'machine brand':'fabric'}</h2><p>${brand==='All brands'?'Select a brand to filter the report':'Select a fabric to inspect records'}</p>
  ${rank.map(([name,n])=>`<button class="rank" onclick="chooseRank('${name}')"><span class="row"><span>${name}</span><span>${fmt(n/100)} <small>· ${pct(n,total)}</small></span></span><div class="track"><div style="width:${100*n/rank[0][1]}%;background:${name==='Unassigned'?'#92a1ba':colors[0]}"></div></div></button>`).join('')}</section></div>
  <section><div class="row"><div><h2>Fabric breakdown</h2><p>Reject coverage measures how often a numeric quantity was recorded.</p></div><button class="btn" onclick="download()">Export CSV</button></div>
  ${table(['Construction','Rows','Shift A','Shift B','Shift C','Output','Reject coverage'],groups(selected,'fabric').sort((a,b)=>sum(b[1],'total')-sum(a[1],'total')).map(([f,g])=>[`<button class="link" onclick="inspectFabric('${f}')">${f}</button>`,fmt(g.length),...['a','b','c','total'].map(k=>fmt(sum(g,k)/100,2)),pct(g.filter(r=>r.rejected!==null).length,g.length)]))}
  <p class="note">The workbook has no brand for 950 records. Their output stays unassigned. <button class="link" onclick="render('quality')">Review the source checks</button></p></section>`;
}
function chooseRank(name){
  if(brand==='All brands'){brand=name;render();}
  else inspectFabric(name);
}
function inspectFabric(f){details(f,selected.filter(r=>r.fabric===f));}
function periodDetail(i){const g=buckets[i].g;details(short(g[0].day)+' · '+buckets[i].days+' reporting days',g);}
function show(label,content){
  $('#detail').innerHTML=`<h2 id="dialog-title">${label}</h2>`+content;
  const modal=$('dialog');
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
let detailRows=[];
function details(label,g){
  detailRows=g;
  show(label,`<p>${fmt(g.length)} lines · ${fmt(sum(g,'total')/100,2)} output · First 100 rows shown</p>
  <button class="btn" style="margin-top:15px" onclick="download(detailRows)">Export all ${fmt(g.length)} rows</button>`+
  table(['Row','Date','Brand','Fabric','Total','Reject'],g.slice(0,100).map(r=>[r.id,short(r.day),r.brand,r.fabric,fmt(r.total/100,2),r.rejected===null?'Unknown':r.rejected/100])));
}
function download(rows=selected){
  const csv=['source_row,date,brand,fabric,shift_a,shift_b,shift_c,total,reject_qty',...rows.map(r=>[r.id,r.day,r.brand,r.fabric,r.a/100,r.b/100,r.c/100,r.total/100,r.rejected===null?'':r.rejected/100].join(','))].join('\r\n');
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download='knitline-production.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
const test=DATA.forecast.test;
const mae=(rows,k)=>rows.reduce((s,r)=>s+Math.abs(r.actual-r[k]),0)/rows.length;
function forecast(){
  const rows=test.filter(r=>modelBrand==='All brands'||modelBrand===r.brand);
  const model=mae(rows,'prediction'),base=mae(rows,'b');
  buckets=groups(rows,'day').map(([day,g])=>({label:short(day),actual:sum(g,'actual'),prediction:sum(g,'prediction'),g}));
  return title('Shift C forecast','August 2022 · Historical test after shifts A and B',
    menu('Forecast brand',['All brands',...unique(test,'brand')],modelBrand,'modelBrand=this.value;render()'))+
  `<div class="metrics">${card('Model error',fmt(model,1),'Mean absolute error')+card('Baseline error',fmt(base,1),'Repeat Shift B')+card('Error change',pct(Math.abs(model-base),base),model<base?'Lower with the model':'Higher with the model')+card('Test observations',rows.length,'Brand and date pairs')}</div>
  <div class="grid"><section><div class="row"><h2>Actual vs. predicted output</h2>${legend(['Actual','Model'])}</div><p>Daily sums across eligible records · Select a date for predictions</p>
  ${chart(buckets,['actual','prediction'],true)}</section>
  <section class="copy"><h2>Which estimate wins?</h2>
  <p>${model<base?'Ridge regression has the lower average error':'Repeating Shift B has the lower average error'} for ${modelBrand==='All brands'?'the full holdout':modelBrand}.</p>
  <h3>Inputs available after Shift B</h3><p>Output from shifts A and B, plus the same brand’s average Shift C output over its previous five reporting dates, or fewer if unavailable.</p>
  <h3>What the error measures</h3><p>Average absolute difference in reported units per brand per day. Errors are measured before combining brands.</p></section></div>
  <section><h2>Model comparison by brand</h2><p>Lower mean absolute error is better. Select a brand to replay its August results.</p>
  ${table(['Brand','Test rows','Ridge regression','Repeat B','Recent C average','Best estimate'],groups(test,'brand').map(([b,g])=>{
    const values=['prediction','b','prior'].map(k=>mae(g,k));
    return [`<button class="link" onclick="modelBrand='${b}';render();window.scrollTo(0,0)">${b}</button>`,g.length,...values.map(x=>fmt(x,2)),['Ridge','Repeat B','Recent C'][values.indexOf(Math.min(...values))]];
  }))}
  <p class="note">Trained on ${DATA.forecast.train} June–July observations. August outcomes enter history only on later dates. We assume A and B finish before C. Days with no A/B activity, no prior history or no brand are excluded. These figures describe a single report series, not machine efficiency.</p></section>`;
}
function forecastDetail(i){
  const {label,g}=buckets[i];
  show(label+' · Shift C',table(['Brand','A','B','Prior C','Model','Actual'],g.map(r=>[r.brand,...['a','b','prior','prediction','actual'].map(k=>fmt(r[k],2))])));
}
const reasons={
 'Missing brand':'Keep as Unassigned. The prepared CSV assigns these lines to Fukuhara.',
 'Brand spelling':'Combine JiunnLong and Jiunn Long under one spelling.',
 'Missing reject quantity':'Leave blank. A missing measurement is different from zero.',
 'Text in reject quantity':'Keep the production line and mark rejection as unknown.',
 'Gauge above 100':'Flag the reported gauge of 2468 for manual review. Exclude gauge from modeling.',
 'Reject above output':'Flag for review. The source may record rejects at a different level.'
};
function flagged(reason){
  const ids=new Set(DATA.issues.filter(r=>r[1]===reason).map(r=>r[0]));
  return facts.filter(r=>ids.has(r.id));
}
function quality(){
  const known=facts.filter(r=>r.rejected!==null).length;
  return title('Data quality','Full release · Workbook reconciled with the published CSV',
  '<a class="btn" href="https://data.mendeley.com/datasets/vs2vjzkw5h/1">Original files</a>')+
  `<div class="metrics">${card('Matched rows',fmt(facts.length),'Date and shift quantities')+card('Shift totals verified','100%','A + B + C equals reported total')+card('Reject coverage',pct(known,facts.length),fmt(known)+' numeric measurements')+card('Unassigned output',pct(sum(flagged('Missing brand'),'total'),sum(facts,'total')),'Raw brand absent')}</div>
  <section><h2>Source checks</h2><p>Rows can trigger several checks. Select a check to see the source row numbers.</p>
  ${table(['Check','Rows','Treatment'],Object.entries(reasons).map(([name,action])=>[`<button class="link" onclick="details('${name}',flagged('${name}'))">${name}</button>`,fmt(flagged(name).length),action]))}</section>
  <section class="copy"><h2>How to read the report</h2><h3>Dates and quantities</h3><p>The catalog says 2023. Both files contain 2022 dates, so the dashboard follows the files. Output is the sum of the three shift fields. The column headings do not establish a unit. Machine Total is a separate field and is never added to shift output.</p>
  <h3>What each row represents</h3><p>One workbook line matched to the CSV by position, date and quantities. The files have no stable machine identifier. Brand totals reflect different production volumes and machine mixes.</p>
  <h3>Why there is no rejection rate</h3><p>Some rows have no reject value, and others record more rejects than output. A reliable rate needs confirmation that both fields cover the same production.</p>
  <p><a href="https://github.com/Hmrocks/knitline/blob/main/sql/model.sql">Read the SQL model</a></p></section>`;
}
render();
