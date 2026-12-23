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
const colors = ['#6452e4','#27b5a4','#f2aa4a'];
const icons={
  brand:'M3 21V9l6 3V9l6 3V3h5l1 18H3Zm4-5v1m4-1v1m4-1v1',
  month:'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 3v4m10-4v4M3 10h18',
  export:'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  stack:'m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5',
  down:'m7 10 5 5 5-5',
  arrow:'m9 6 6 6-6 6',
  info:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9v.5',
  chart:'M4 4v16h16M8 15v-4m5 4V6m5 9V9',
  grid:'M3 5h18v14H3zM3 10h18M3 15h18M10 5v14'
};
const icon = key => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[key]}"/></svg>`;
const menu = (label,options,value,action) => `<label class="select">${icon(label==='Month'?'month':'brand')}<select aria-label="${label}" onchange="${action}">${options.map(o=>`<option ${o===value?'selected':''}>${o}</option>`).join('')}</select>${icon('down')}</label>`;
const threads = Array.from({length:48},(_,i)=>{
  const t=i/47;
  return `<path d="M0 ${163-65*t} C230 ${75+240*t},300 ${-68+205*t},505 ${59+83*t} S800 ${204-345*t},1120 ${16+177*t}" stroke="url(#silk)" stroke-width="1.1" fill="none"/>`;
}).join('');
const title = (text,sub,filters='') => `<div class="hero"><svg class="threads" aria-hidden="true" viewBox="0 0 1120 210" preserveAspectRatio="none"><defs><linearGradient id="silk"><stop stop-color="#9f92ff" stop-opacity="0"/><stop offset=".42" stop-color="#8166ff" stop-opacity=".6"/><stop offset=".83" stop-color="#92bfff" stop-opacity=".6"/><stop offset="1" stop-color="#ac89ff" stop-opacity=".7"/></linearGradient></defs>${threads}</svg>
<div class="wrap row title"><div><h1>${text}</h1><p>${sub}</p></div><div class="filters">${filters}</div></div></div><div class="wrap content">`;
function spark(values,color,key){
  const max=Math.max(1,...values);
  const points=values.map((v,i)=>[i*100/(values.length-1),34-30*v/max]);
  let line='M'+points[0].join(' ');
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i], [px,py]=points[i-1],mid=(x+px)/2;
    line+=` C${mid} ${py} ${mid} ${y} ${x} ${y}`;
  }
  return `<svg class="spark" viewBox="-2 0 104 40" aria-hidden="true"><defs><linearGradient id="fill-${key}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line} V40 H0Z" fill="url(#fill-${key})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
}
const card = (label,val,sub,color='',key='') => `<article>
<div class="label">${key==='total'?icon('stack'):color?`<i style="background:${color}"></i>`:''}${label}</div>
<div class="value">${val}</div><small>${sub}</small>
${key?spark(buckets.map(r=>key==='total'?r.a+r.b+r.c:r[key]),color,key):''}</article>`;

function sourceInfo(){
  show('About the dataset',`<div class="copy"><p>These 12,569 production records come from Toufique Ahmed’s public knitting dataset. The original workbook and prepared CSV cover 80 reporting days across six named machine brands.</p>
  <h3>June 1 – August 28, 2022</h3><p>The dates come from the files. Output uses the reported quantities because the column headers do not specify a unit. Missing dates are excluded.</p>
  <h3>Reading the charts</h3><p>Each small line shows output across the same periods as the main chart, scaled to its own peak. A machine brand can cover several machines. Output totals alone cannot establish efficiency.</p>
  <h3>Source and licensing</h3><p><a href="https://data.mendeley.com/datasets/vs2vjzkw5h/1" target="_blank" rel="noopener">Mendeley Data · Version 1</a> · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></p><p><a href="https://github.com/Hmrocks/knitline/blob/main/data/README.md">Read the field definitions and transformations</a></p></div>`);
}
let interval='Weekly';
function changeMonth(value){
  month=value;
  interval=month==='All months'?'Weekly':'Daily';
  render();
}
function setIntervalView(value){
  interval=value;
  render();
}
function exportButton(){
  return `<button class="btn primary" onclick="download()">${icon('export')}Export CSV</button>`;
}
const heading = (label,symbol) => `<h2>${icon(symbol)}${label}</h2>`;
const readable = s => ({'Fleece_terry':'Fleece terry','other':'Other'}[s]||s);

const table = (headers,rows) => `<div class="scroll"><table><thead><tr>${headers.map(h=>`<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const legend = labels => `<div class="legend">${labels.map((l,i)=>`<span><i style="background:${colors[i]}"></i>${l}</span>`).join('')}</div>`;
const months = ['All months','June','July','August'];
let month=months[0], brand='All brands', modelBrand='All brands', page='production', selected=[], buckets=[], tips=[];
function render(next=page){
  if(next!==page && typeof window!=='undefined')window.scrollTo(0,0);
  page=next;
  document.querySelectorAll('nav button').forEach(b=>{
    b.classList.toggle('active',b.dataset.page===page);
    b.setAttribute('aria-pressed',b.dataset.page===page);
  });
  $('#app').innerHTML=({production,quality,forecast})[page]()+'</div>';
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
  const step=626/items.length, width=step*.66;
  let svg='';
  tips=[];
  for(let i=0;i<=4;i++){
    const y=235-52*i, n=max*i/4;
    svg+=`<path d="M54 ${y}H680" stroke="#dfe4ee" stroke-dasharray="3 4"/><text x="46" y="${y+4}" text-anchor="end">${n>=1000?fmt(n/1000,1)+'k':fmt(n,1)}</text>`;
  }
  items.forEach((r,i)=>{
    const x=54+step*(i+.5);
    let y=235;
    keys.forEach((k,j)=>{
      const h=r[k]*208/max;
      if(!compare)y-=h;
      svg+=`<rect x="${x-width/2+(compare?j*width/2:0)}" y="${compare?235-h:y}" width="${compare?width*.48:width}" height="${h}" fill="${colors[j]}" rx="2"/>`;
    });
    if(i%Math.ceil(items.length/(typeof window!=='undefined' && window.innerWidth<600?4:7))===0)svg+=`<text x="${x}" y="259" text-anchor="middle">${r.label}</text>`;
    const text=compare?`${r.label} · Actual ${fmt(r.actual,2)} · Model ${fmt(r.prediction,2)}`:`${r.label} · ${fmt(r.a+r.b+r.c,2)} · ${r.days} reported ${r.days===1?"day":"days"}`;
    tips.push(text);
    svg+=`<rect class="hit" tabindex="0" role="button" aria-label="${text}" x="${x-step/2}" y="20" height="216" width="${step}" onmouseover="showTip(${i},this)" onfocus="showTip(${i},this)" onblur="$('.tip').hidden=true" onmouseout="$('.tip').hidden=true" onclick="${compare?'forecastDetail':'periodDetail'}(${i})" onkeydown="if(event.key==='Enter')this.onclick()"/>`;
  });
  return `<div class="chart"><svg viewBox="0 0 696 275">${svg}</svg><div class="tip" hidden></div></div>`;
}
function production(){
  const m=months.indexOf(month);
  selected=facts.filter(r=>(brand==='All brands'||r.brand===brand)&&(!m||+r.day.slice(5,7)===m+5));
  const total=sum(selected,'total'),days=unique(selected,'day');
  const weekly=interval==='Weekly';
  const dated=selected.map(r=>{
    const date=new Date(r.day+'T12:00:00Z');
    if(weekly)date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
    return {...r,period:date.toISOString().slice(0,10)};
  });
  buckets=groups(dated,'period').map(([key,g])=>({
    label:short(key<days[0]?days[0]:key),g,days:unique(g,'day').length,
    a:sum(g,'a')/100,b:sum(g,'b')/100,c:sum(g,'c')/100
  }));
  const all=brand==='All brands';
  const rank=groups(selected,all?'brand':'fabric').map(([name,g])=>[name,sum(g,'total')]).sort((a,b)=>b[1]-a[1]);
  const labels=['Shift A','Shift B','Shift C'];
  const filters=menu('Brand',['All brands',...brands],brand,'brand=this.value;render()')+
    menu('Month',months,month,'changeMonth(this.value)')+exportButton();
  const dates=`${short(days[0])} – ${short(days.at(-1))}, 2022`;
  return title('Production overview',`${dates} <b>·</b> ${days.length} reporting days <b>·</b> ${fmt(selected.length)} records`,filters)+
  `<div class="metrics">
  ${card('Total output',fmt(total/100),'Across all shifts','#30446b','total')}
  ${['a','b','c'].map((k,i)=>card(labels[i],fmt(sum(selected,k)/100),pct(sum(selected,k),total)+' of output',colors[i],k)).join('')}</div>
  <div class="grid"><section class="trend">
    <div class="row">${heading('Output by shift','chart')}
    <div class="toggle">${['Daily','Weekly'].map(v=>`<button aria-pressed="${interval===v}" onclick="setIntervalView('${v}')">${v}</button>`).join('')}</div></div>
    ${legend(labels)}${chart(buckets,['a','b','c'])}
    <p class="hint">${icon('info')}Select a bar to view source records. Only reported days are included.</p></section>
  <section class="ranking"><div class="row">${heading(all?'Machine brands':'Fabric mix','brand')}
    ${all?'':`<button class="link" onclick="brand='All brands';render()">Clear filter</button>`}</div>
    <div class="rank-label"><span>${all?'Brand':'Construction'}</span><span>Output &nbsp; / &nbsp; Share</span></div>
    ${rank.map(([name,n])=>`<button class="rank" onclick="chooseRank('${name}')">
    <span class="row"><span>${readable(name)}${icon('arrow')}</span><span>${fmt(n/100)} <small>${pct(n,total)}</small></span></span>
    <span class="track"><span style="width:${100*n/rank[0][1]}%;background:${name==='Unassigned'?'#a5aec1':colors[0]}"></span></span></button>`).join('')}</section></div>
  <section class="breakdown"><div class="row">${heading('Fabric breakdown','grid')}
  <button class="link" onclick="details('Production records',selected)">View all ${fmt(selected.length)} records ${icon('arrow')}</button></div>
  ${table(['Construction','Records','Shift A','Shift B','Shift C','Total output','Reject coverage'],groups(selected,'fabric').sort((a,b)=>sum(b[1],'total')-sum(a[1],'total')).map(([f,g])=>{
    const coverage=pct(g.filter(r=>r.rejected!==null).length,g.length);
    return [`<button class="link" onclick="inspectFabric('${f}')">${readable(f)}</button>`,fmt(g.length),...['a','b','c','total'].map(k=>fmt(sum(g,k)/100,2)),`<span class="coverage"><span class="rail"><i style="width:${coverage}"></i></span>${coverage}</span>`];
  }))}
  <p class="note">Reject coverage is the share of records with a numeric reject quantity. <button class="link" onclick="render('quality')">Review data quality</button></p></section>`;
}

function chooseRank(name){
  if(brand==='All brands'){brand=name;render();window.scrollTo(0,0);}
  else inspectFabric(name);
}
function inspectFabric(f){details(readable(f),selected.filter(r=>r.fabric===f));}
function periodDetail(i){
  const dates=unique(buckets[i].g,'day');
  details(short(dates[0])+(dates.length>1?' – '+short(dates.at(-1)):''),buckets[i].g);
}
function show(label,content){
  $('#detail').innerHTML=`<h2 id="dialog-title">${label}</h2>`+content;
  const modal=$('dialog');
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
let detailRows=[],detailTitle='';
function details(label,g){
  detailRows=g;
  detailTitle=label;
  detailPage(0);
}
function detailPage(index){
  const g=detailRows, start=index*25, end=Math.min(start+25,g.length);
  const pager=g.length>25?`<div class="pager">
    <button class="btn" ${start===0?'disabled':''} onclick="detailPage(${index-1})">Previous</button>
    <span>${fmt(start+1)}–${fmt(end)} of ${fmt(g.length)}</span>
    <button class="btn" ${end>=g.length?'disabled':''} onclick="detailPage(${index+1})">Next</button>
  </div>`:'';
  show(detailTitle,`<p>${fmt(g.length)} records · ${fmt(sum(g,'total')/100,2)} output</p>
    <button class="btn" style="margin-top:15px" onclick="download(detailRows)">${icon('export')}Export all ${fmt(g.length)} rows</button>`+pager+
    table(['Row','Date','Brand','Fabric','Total','Reject'],g.slice(start,end).map(r=>[
      r.id,short(r.day),r.brand,readable(r.fabric),fmt(r.total/100,2),r.rejected===null?'Unknown':r.rejected/100
    ]))+pager);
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
  `<div class="metrics">${card('Model error',fmt(model,1),'Mean absolute error')+card('Baseline error',fmt(base,1),'Repeat Shift B')+card('Error change',pct(Math.abs(model-base),base),model<base?'Lower with the model':'Higher with the model')+card('Test records',rows.length,'Brand and date pairs')}</div>
  <div class="grid"><section><div class="row"><h2>Actual vs. predicted output</h2>${legend(['Actual','Model'])}</div><p>Daily sums across eligible records · Select a date for predictions</p>
  ${chart(buckets,['actual','prediction'],true)}</section>
  <section class="copy"><h2>Forecast performance</h2>
  <p>${model<base?'Ridge regression has the lower average error':'Repeating Shift B has the lower average error'} for ${modelBrand==='All brands'?'the August evaluation':modelBrand}.</p>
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
  return title('Data quality','12,569 records · Excel workbook and CSV reconciliation',
  '<a class="btn primary" href="https://data.mendeley.com/datasets/vs2vjzkw5h/1">Original files</a>')+
  `<div class="metrics">${card('Matched rows',fmt(facts.length),'Date and shift quantities')+card('Shift totals verified','100%','A + B + C equals reported total')+card('Reject coverage',pct(known,facts.length),fmt(known)+' numeric measurements')+card('Unassigned output',pct(sum(flagged('Missing brand'),'total'),sum(facts,'total')),'Raw brand absent')}</div>
  <section class="checks"><h2>Source checks</h2><p>Rows can trigger several checks. Select a check to see the source row numbers.</p>
  ${table(['Check','Rows','Treatment'],Object.entries(reasons).map(([name,action])=>[`<button class="link" onclick="details('${name}',flagged('${name}'))">${name}</button>`,fmt(flagged(name).length),action]))}</section>
  <section class="copy"><h2>How to read the report</h2><h3>Dates and quantities</h3><p>The catalog says 2023. Both files contain 2022 dates, so the dashboard follows the files. Output is the sum of the three shift fields. The column headings do not establish a unit. Machine Total is a separate field and is never added to shift output.</p>
  <h3>What each row represents</h3><p>One workbook line matched to the CSV by position, date and quantities. The files have no stable machine identifier. Brand totals reflect different production volumes and machine mixes.</p>
  <h3>Why there is no rejection rate</h3><p>Some rows have no reject value, and others record more rejects than output. A reliable rate needs confirmation that both fields cover the same production.</p>
  <p><a href="https://github.com/Hmrocks/knitline/blob/main/sql/model.sql">Read the SQL model</a></p></section>`;
}
render();
