/* Approved cockpit layout; data and authentication remain in their original modules. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const labels={'Holiday':'Holiday','Visit Home':'Visit Home','Social':'Social','Business':'Business','Relocation':'Relocation','Other':'Other'};
Object.assign(TYPE_COLOR,{'Holiday':'#38bdf8','Visit Home':'#10b981','Social':'#1680df','Business':'#a855f7','Relocation':'#f43f5e'});
let mode='flights',destLimit=5,lastFilter='';
const panel=$('dashboard-panel'),main=panel.querySelector('.main'),stats=panel.querySelector('.stats-bar'),mapCard=panel.querySelector('.map-container'),filters=panel.querySelector('.filters');
panel.querySelector('.dashboard-intro').remove();
mapCard.querySelector('.section-title').remove();
const caption=document.createElement('p');caption.id='map-caption';mapCard.append(caption);
panel.prepend(mapCard);mapCard.after(filters);filters.after(stats);
$('dashboard-home').querySelector('.brand-name').innerHTML='Air<span>Trail</span>';
$('header-range').hidden=true;
const year=document.createElement('select');year.id='year-select';year.setAttribute('aria-label','Filter by year');$('header-range').after(year);
filters.replaceChildren($('type-filters'));
const distance=$('s-distance').closest('.stat');distance.classList.add('distance-card');stats.prepend(distance);
const order=['s-distance','s-total','s-airtime','s-spent','s-countries','s-trips','s-longest'];order.forEach(id=>stats.append($(id).closest('.stat')));
const statLabels={'s-distance':'Total distance','s-total':'Total flights','s-airtime':'Time in the air','s-spent':'Total spent','s-countries':'Cities','s-trips':'Trips','s-longest':'Longest flight'};
Object.entries(statLabels).forEach(([id,label])=>{const card=$(id).closest('.stat');card.querySelector('.lbl').textContent=label;card.prepend(card.querySelector('.lbl'));});
distance.insertAdjacentHTML('beforeend','<small id="earth-laps"></small><div class="distance-earth" aria-hidden="true"><img src="./assets/earth-reference.png" alt=""></div><div class="moon-progress"><span id="moon-label"></span><div><i id="moon-bar"></i></div></div>');
for(const [id,sub] of [['s-total','flights-average'],['s-airtime','air-days'],['s-spent','price-average']]) $(id).insertAdjacentHTML('afterend',`<small id="${sub}"></small>`);
const grid=main.querySelector('.charts-grid');
for(const id of ['yearChart','distChart','destChart','typeChart']){if(charts[id]){charts[id].destroy();delete charts[id];}$(id).closest('.chart-card').remove();}
grid.insertAdjacentHTML('afterbegin',`<section class="chart-card annual-card"><div class="chart-heading"><h2>Annual Activity</h2><div class="chart-switch"><button type="button" id="annual-flights" aria-pressed="true">Flights</button><button type="button" id="annual-distance" aria-pressed="false">Distance (km)</button><button type="button" id="annual-spend" aria-pressed="false" hidden>Spend (€)</button></div></div><div id="annual-bars" aria-label="Annual activity"></div><p id="annual-detail" role="status"></p></section><section class="chart-card"><h2>Top Destinations</h2><div id="destination-rows"></div><button type="button" id="more-destinations"></button></section><section class="chart-card"><h2>Trip Types</h2><div id="trip-segments"></div><div id="trip-legend"></div></section>`);
const num=n=>Number(n).toLocaleString(window.airtrailLocale||'en-GB',{maximumFractionDigits:1});
buildFilters=function(){
 const current=[...activeYears][0];year.replaceChildren(new Option('year',''));
 [...new Set(FLIGHTS.map(f=>f.year))].sort((a,b)=>b-a).forEach(y=>year.add(new Option(y,String(y))));year.value=current==null?'':String(current);
 const tf=$('type-filters');tf.replaceChildren();
 for(const t of ['',...Object.keys(labels)]){const b=document.createElement('button');b.type='button';b.className='chip'+((t?activeTypes.has(t):!activeTypes.size)?' active':'');b.textContent=t?labels[t]:'All';b.setAttribute('aria-pressed',String(t?activeTypes.has(t):!activeTypes.size));b.onclick=()=>{activeTypes.clear();if(t)activeTypes.add(t);buildFilters();refresh();};tf.append(b);}
};
year.onchange=()=>{activeYears.clear();if(year.value)activeYears.add(Number(year.value));refresh();};
updateStats=function(){
 const f=filtered(),dist=f.reduce((s,x)=>s+(x.distance||0),0),mins=f.reduce((s,x)=>s+(x.minutes??parseMins(x.duration)),0),priced=f.filter(x=>x.priceEur!=null),spent=priced.reduce((s,x)=>s+x.priceEur,0);
 const count=f.reduce((s,x)=>s+(x.count??1),0);
 const years=FLIGHTS.map(x=>Number(x.year)).filter(Number.isFinite),span=activeYears.size|| (years.length?Math.max(...years)-Math.min(...years)+1:1);
 $('s-total').textContent=count;$('s-distance').textContent=num(Math.round(dist))+' km';$('s-airtime').textContent=fmtMins(mins);$('s-longest').textContent=f.length?fmtMins(Math.max(...f.map(x=>x.longestMinutes??parseMins(x.duration)))):'—';
 $('s-countries').textContent=new Set(f.flatMap(x=>parseRoute(x.route)).filter(Boolean).map(normCity)).size;$('s-trips').textContent=PUBLIC_SUMMARY ? (PUBLIC_SUMMARY.trips.find(t=>t.year===([...activeYears][0]??null)&&t.type===([...activeTypes][0]??null))?.count??0) : new Set(f.map(x=>x.tripLabel).filter(Boolean)).size;
 $('s-spent').textContent='€'+num(Math.round(spent));$('s-spent-lbl').textContent='Total spent';$('s-spent').title=`${priced.length}/${f.length} flights with prices`;
 $('flights-average').textContent='~'+num(count/span)+' flights/year';$('air-days').textContent='~'+num(mins/1440)+' days in the sky';$('price-average').textContent=priced.length?'€'+num(Math.round(spent/priced.length))+' / flight':'No prices';
 $('earth-laps').textContent=num(dist/40075)+'× around the Earth';$('moon-label').textContent=num(dist/384400*100)+'% of the distance to the Moon';$('moon-bar').style.width=Math.min(100,dist/384400*100)+'%';
 caption.textContent=`${count} flights recorded${years.length?' · '+Math.min(...years)+'–'+Math.max(...years):''}`;
};
function renderDestinations(f){
 const counts=new Map();f.forEach(x=>x.route.split('->').forEach(raw=>{const city=extractCity(raw.trim()),key=normCity(city);if(!city)return;const item=counts.get(key)||{city,code:(raw.match(/\(([^)]+)\)/)||[])[1]||'—',count:0,codes:{}};const code=(raw.match(/\(([^)]+)\)/)||[])[1]||'—';item.codes[code]=(item.codes[code]||0)+(x.count??1);item.code=Object.entries(item.codes).sort((a,b)=>b[1]-a[1])[0][0];item.count+=(x.count??1);counts.set(key,item);}));
 const rows=[...counts.values()].sort((a,b)=>b.count-a.count||a.city.localeCompare(b.city)),max=rows[0]?.count||1;
 $('destination-rows').innerHTML=rows.slice(0,destLimit).map(x=>`<div class="destination"><span class="iata">${esc(x.code)}</span><div><div class="destination-label"><span>${esc(x.city)}</span><span>${x.count}</span></div><div class="destination-track"><i style="width:${x.count/max*100}%"></i></div></div></div>`).join('')||'<p>No flights match these filters.</p>';
 const more=$('more-destinations');more.hidden=destLimit>=rows.length;more.textContent=`Show more (${Math.max(0,rows.length-destLimit)})`;more.onclick=()=>{destLimit+=10;renderDestinations(filtered());};
}
function renderAnnual(f){
 const canSpend=!$('spend-section').hidden;
 if(mode==='spend'&&!canSpend)mode='flights';
 $('annual-spend').hidden=!canSpend;
 const isFlights=mode==='flights',isSpend=mode==='spend',card=document.querySelector('.annual-card');
 card.classList.toggle('distance-mode',mode==='distance');card.classList.toggle('spend-mode',isSpend);
 for(const name of ['flights','distance','spend'])$('annual-'+name).setAttribute('aria-pressed',String(mode===name));
 const years=[...new Set(FLIGHTS.map(x=>x.year))].sort((a,b)=>a-b);
 const groups=years.map(y=>f.filter(x=>x.year===y));
 const values=groups.map(rows=>rows.reduce((sum,x)=>sum+(isFlights?(x.count??1):isSpend?(x.priceEur??0):(x.distance||0)),0)),max=Math.max(1,...values);
 const money=v=>'€'+v.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
 const known=i=>groups[i].filter(x=>x.priceEur!=null).length;
 const detail=i=>isSpend?(known(i)?money(values[i]):'No prices')+` · ${known(i)}/${groups[i].length} flights with prices`:num(values[i])+' '+(isFlights?'flights':'km');
 $('annual-bars').innerHTML=years.map((y,i)=>{const v=values[i],text=isSpend?(known(i)?'€'+(v>=1000?num(v/1000)+'k':num(v)):'—'):isFlights?num(v):num(v/1000)+'k';return `<button type="button" class="annual-column" data-year="${y}" aria-label="${y}: ${detail(i)}"><span class="bar-space"><span class="annual-bar ${v===max?'record':''}" style="height:${Math.max(1,v/max*100)}%"><span class="bar-value">${text}</span></span></span><span class="bar-year">’${String(y).slice(2)}</span></button>`;}).join('');
 $('annual-bars').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{$('annual-detail').textContent=`${years[i]} · ${detail(i)}`;});$('annual-detail').textContent='';
}

buildCharts=function(f){
 renderAnnual(f);renderDestinations(f);
 const total=f.reduce((s,x)=>s+(x.count??1),0),entries=Object.keys(labels).map(t=>[t,f.filter(x=>x.tripType===t).reduce((s,x)=>s+(x.count??1),0)]).filter(x=>x[1]);
 $('trip-segments').innerHTML=entries.map(([t,n])=>`<button type="button" data-type="${esc(t)}" aria-label="${labels[t]}: ${n} flights" style="flex:${n};background:${TYPE_COLOR[t]}"></button>`).join('');
 $('trip-legend').innerHTML=entries.map(([t,n])=>`<button type="button" data-type="${esc(t)}"><i style="background:${TYPE_COLOR[t]}"></i>${labels[t]}<span>${n} · ${num(n/total*100)}%</span></button>`).join('');
 document.querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>{const t=b.dataset.type;const selected=activeTypes.has(t);activeTypes.clear();if(!selected)activeTypes.add(t);buildFilters();refresh();});

};
if(charts.spendChart){charts.spendChart.destroy();delete charts.spendChart;}
new MutationObserver(()=>renderAnnual(filtered())).observe($('spend-section'),{attributes:true,attributeFilter:['hidden']});
const originalRefresh=refresh;refresh=function(){const key=JSON.stringify([[...activeYears],[...activeTypes]]);if(key!==lastFilter){destLimit=5;lastFilter=key;}updateStats();originalRefresh();};
$('annual-flights').onclick=()=>{mode='flights';renderAnnual(filtered());};$('annual-distance').onclick=()=>{mode='distance';renderAnnual(filtered());};
$('annual-spend').onclick=()=>{if(!$('spend-section').hidden){mode='spend';renderAnnual(filtered());}};
// Reflect the existing authenticated view without changing its authorization logic.
const syncView=()=>document.body.classList.toggle('login-view',!$('manage-panel').hidden&&!$('login-form').hidden);
new MutationObserver(syncView).observe($('manage-panel'),{attributes:true,subtree:true,attributeFilter:['hidden']});
buildFilters();refresh();syncView();
})();
