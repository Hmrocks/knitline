const {machine_day: facts, stoppage: stops, quarantine: errors} = DATA;
const tabs = [...document.querySelectorAll('nav button')];
const modal = document.querySelector('dialog');
const sum = (rows, key) => rows.reduce((n,r)=>n+r[key],0);
const hours = n => (n/60).toFixed(1);
const fmt = n => n.toLocaleString('en-US');
const pct = (n,d) => d ? (100*n/d).toFixed(1)+'%' : '—';
const groups = (rows,k) => [...new Set(rows.map(r=>r[k]))].map(v=>[v,rows.filter(r=>r[k]===v)]);
const metric = (label,value,unit,hint) => `<article><div class="label">${label}</div><div class="value">${value} <small>${unit}</small></div><small>${hint}</small></article>`;
function table(headers, rows) {
  return `<div class="scroll"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map(v=>`<td>${v}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`;
}
function show(html) {
  document.querySelector('#detail').innerHTML=html;
  if(!modal.open) modal.showModal();
  modal.scrollTop=0;
}
let plant='All plants', days=30, rows, events;
function render(tab=0) {
  tabs.forEach((b,i)=>b.classList.toggle('active',i===tab));
  document.querySelector('#app').innerHTML=[overview,quality,mapping][tab]();
}
tabs.forEach((b,i)=>b.onclick=()=>render(i));
function overview(){
  rows=facts.filter(r=>(plant==='All plants'||r.plant===plant)&&Number(r.day.slice(-2))>30-days);
  const ids=new Set(rows.map(r=>r.machine+r.day));
  events=stops.filter(r=>ids.has(r.machine+r.day));
  const daily=groups(rows,'day').sort().map(([d,g])=>[d,sum(g,'lost_min')/60]);
  const ceiling=Math.ceil(Math.max(...daily.map(d=>d[1]))/4)*4;
  const machines=groups(rows,'machine').map(([m,g])=>[m,sum(g,'lost_min'),g[0].plant]).sort((a,b)=>b[1]-a[1]);
  const [lead,lost,site]=machines[0];
  const [cause,time]=groups(events.filter(e=>e.machine===lead),'reason').map(([k,g])=>[k,sum(g,'minutes')]).sort((a,b)=>b[1]-a[1])[0];
  const gross=sum(rows,'gross_kg'),good=sum(rows,'good_kg');
  return `<div class="row title"><div><h1>Production overview</h1><p>${machines.length} knitting machines across ${groups(rows,'plant').length===1?plant:'3 plants'} · November 2026</p></div>
  <div class="filters"><select aria-label="Plant" onchange="plant=this.value;render()">${['All plants','Shanghai','Suzhou','Ningbo'].map(p=>`<option ${p===plant?'selected':''}>${p}</option>`).join('')}</select>
  <select aria-label="Period" onchange="days=+this.value;render()">${[30,14,7].map(n=>`<option value="${n}" ${n===days?'selected':''}>Nov ${31-n}–30, 2026</option>`).join('')}</select></div></div>
  <div class="metrics">
  ${metric('Good output',fmt(good),'kg','After scrap deductions')}
  ${metric('Material yield',pct(good,gross),'',fmt(gross-good)+' kg rejected')}
  ${metric('Downtime',hours(sum(rows,'lost_min')),'h',events.length+' recorded stops')}
  ${metric('Machine-days',fmt(rows.length),'','<button class="link" onclick="render(1)">Review data quality</button>')}
  </div>
  <div class="grid"><section><div class="row"><h2>Daily downtime</h2><span class="legend">Peak day</span></div><p>Machine-hours lost · Select a day for details</p>
  <div class="chart">${[0,1,2,3,4].map(i=>`<div class="axis" style="bottom:${i*25}%"><small>${i*ceiling/4}</small></div>`).join('')}
  ${daily.map(([d,h],i)=>`<button class="bar" aria-label="Nov ${+d.slice(-2)}, ${h.toFixed(1)} hours" data-tip="Nov ${+d.slice(-2)} · ${h.toFixed(1)} h" onclick="inspect('day','${d}')"><i class="${h===Math.max(...daily.map(v=>v[1]))?'hot':''}" style="height:${100*h/ceiling}%"></i><b>${days===7||i%(days===30?4:2)===0?+d.slice(-2):''}</b></button>`).join('')}</div></section>
  <section><h2>Machines by downtime</h2><p>Top 5 · Select a machine to investigate</p>
  ${machines.slice(0,5).map(([m,n,s])=>`<button class="rank" onclick="inspect('machine','${m}')"><span class="row"><span>${m} &nbsp; <small>${s}</small></span>${hours(n)} h</span><div class="track"><div style="width:${100*n/lost}%"></div></div></button>`).join('')}</section></div>
  <section class="note"><div><h3>Highest downtime · ${lead} in ${site}</h3><p>“${cause}” accounts for ${hours(time)} of ${hours(lost)} hours lost on this machine (${pct(time,lost)}). Review its maintenance log first.</p></div><button class="btn" onclick="inspect('machine','${lead}')">Inspect records</button></section>
  <section><div class="row"><h2>Plant performance</h2><button class="btn" onclick="download()">Export CSV</button></div>${table(['Plant','Machines','Gross kg','Good kg','Yield','Downtime','Stops'],groups(rows,'plant').map(([p,g])=>[p,new Set(g.map(r=>r.machine)).size,fmt(sum(g,'gross_kg')),fmt(sum(g,'good_kg')),pct(sum(g,'good_kg'),sum(g,'gross_kg')),hours(sum(g,'lost_min'))+' h',events.filter(e=>g.some(r=>r.machine===e.machine)).length]))}</section>`;
}
function inspect(key,value){
  const g=rows.filter(r=>r[key]===value), e=events.filter(r=>r[key]===value).sort((a,b)=>b.minutes-a.minutes);
  show(`<h2>${value}</h2><p>${key==='day'?plant:g[0].plant+' · '+g[0].family} · ${hours(sum(e,'minutes'))} h lost · ${fmt(sum(g,'good_kg'))} kg good output</p>
  <h3>Maintenance API · ${e.length} stops</h3>${table(['ID','Nov','Machine','Cause','Min'],e.map(r=>[r.event_id,r.day.slice(-2),r.machine,r.reason,r.minutes]))}
  <h3>ERP · daily production</h3>${table(['Row','Nov','Machine','Gross kg','Scrap kg','Good kg'],g.map(r=>[r.source_id,r.day.slice(-2),r.machine,r.gross_kg,r.reject_kg,r.good_kg]))}`);
}
function download(){
  const a=document.createElement('a');
  const csv=[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.join(',')).join('\r\n');
  a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
  a.download='knitline-machine-days.csv'; a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
function quality(){
  const valid=facts.length+stops.length,total=valid+errors.length;
  return `<div class="title"><h1>Data quality</h1><p>Full November batch · All plants · Rejected rows are excluded from every metric.</p></div>
  <div class="metrics">${metric('Source rows',fmt(total),'','Production + maintenance')+metric('Accepted',fmt(valid),'',pct(valid,total)+' of source rows')+metric('Quarantined',errors.length,'','Select a row below')+metric('Production coverage',pct(facts.length,18*30),'','18 machines × 30 days')}</div>
  <section><h2>Quarantine log</h2>${table(['Source','Record','Validation failure','Evidence'],errors.map((r,i)=>[r.source,r.source_id,r.issue,`<button class="link" onclick="payload(${i})">View raw record</button>`]))}</section>`;
}
function payload(i){
  const r=errors[i];
  show(`<h2>${r.source} · ${r.source_id}</h2><p>${r.issue}</p><pre></pre>`);
  document.querySelector('pre').textContent=JSON.stringify(JSON.parse(r.payload),null,2);
}
function mapping(){
  return `<div class="title"><h1>Source map</h1><p>How two systems become one row per machine per day.</p></div>
  <section><h2>Field mappings</h2>${table(['Source','Source fields','Transformation','Destination'],[
  ['Machine registry','site, asset, family','Validate site membership','plant / machine'],
  ['ERP · SQLite','asset, work_date','Trim, uppercase ID and parse date','production.machine, day'],
  ['ERP · SQLite','weight, scrap, unit','Divide grams by 1,000','gross_kg, reject_kg'],
  ['API · GET /events','id, asset, date, cause','Check ID and match production','stoppage'],
  ['API · GET /events','seconds','Convert whole minutes','stoppage.minutes']])}</section>
  <section class="copy"><h2>Metric definitions</h2><h3>Good output and material yield</h3><p>Subtract scrap from gross output. Divide total good kg by total gross kg so larger batches carry proportionate weight.</p>
  <h3>Downtime</h3><p>Sum recorded stop minutes, including planned service, then divide by 60. Simultaneous stops on different machines count separately. Missing events contribute zero under the demo’s complete-feed assumption.</p>
  <h3>Evidence for an AI assistant</h3><p>The monthly SQL query ranks machines, then groups the leading machine’s stops by cause. The <a href="evidence.json" target="_blank" rel="noopener">November evidence file</a> includes all eight event IDs behind the top category. An assistant can cite them when answering a manager’s question.</p>
  <h3>Why aggregate before joining?</h3><p>One production record can have many maintenance events. Grouping events first keeps each machine’s daily output in the total exactly once.</p>
  <pre>WITH downtime AS (
  SELECT machine, day, SUM(minutes) AS lost_min
  FROM stoppage GROUP BY machine, day
)
SELECT p.machine, p.day, p.gross_kg - p.reject_kg AS good_kg,
       COALESCE(d.lost_min, 0) AS lost_min
FROM production p LEFT JOIN downtime d
  ON p.machine = d.machine AND p.day = d.day;</pre></section>`;
}
render();
