(function(root){
  'use strict';
  function buildFlight(values, previous={}) {
    const v=Object.fromEntries(Object.entries(values).map(([k,x])=>[k,String(x??'').trim()]));
    const fail=message=>{throw new Error(message)};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||!Number.isFinite(Date.parse(v.date))||new Date(v.date).toISOString().slice(0,10)!==v.date) fail('Indica uma data válida.');
    for(const key of ['origin','destination']) if(!/^.{1,100} \([A-Z]{3}\)$/.test(v[key])) fail('Usa Cidade (IATA) nos aeroportos, por exemplo Porto (OPO).');
    if(v.origin===v.destination) fail('Origem e destino devem ser diferentes.');
    const f={...previous,year:Number(v.date.slice(0,4)),date:v.date,route:`${v.origin} -> ${v.destination}`,trip:v.trip||''};
    if(f.trip.length>200) fail('O nome da viagem deve ter até 200 caracteres.');
    if(v.distance==='') delete f.distance;
    else {f.distance=Number(v.distance);if(!Number.isFinite(f.distance)||f.distance<0||f.distance>50000) fail('Distância inválida (0–50000 km).');}
    for(const key of ['departure','arrival','departureOffset','arrivalOffset']) delete f[key];
    if(v.departure||v.arrival){
      for(const key of ['departure','arrival']) {
        if(!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(v[key]||'')) fail('Preenche os dois horários completos.');
        const day=v[key].slice(0,10);
        if(!Number.isFinite(Date.parse(day))||new Date(day).toISOString().slice(0,10)!==day) fail('Data inválida nos horários.');
      }
      for(const key of ['departureOffset','arrivalOffset']) if(!/^[+-](?:0\d|1[0-4]):[0-5]\d$/.test(v[key]||'')) fail('Indica os fusos UTC, por exemplo +01:00.');
      if(v.departure.slice(0,10)!==v.date) fail('A data deve coincidir com a partida.');
      const mins=(Date.parse(v.arrival+v.arrivalOffset)-Date.parse(v.departure+v.departureOffset))/60000;
      if(!Number.isFinite(mins)||mins<=0||mins>2880) fail('A chegada deve ocorrer depois da partida, com duração até 48 horas.');
      for(const key of ['departure','arrival','departureOffset','arrivalOffset']) f[key]=v[key];
      f.duration=`${Math.floor(mins/60)}h ${String(mins%60).padStart(2,'0')}m`;
    } else {
      if(v.duration&&!/^\d{1,2}h [0-5]\dm$/.test(v.duration)) fail('Usa duração no formato 3h 45m.');
      f.duration=v.duration||'';
    }
    delete f.priceEur;delete f.priceOrig;
    if(v.price!==''){
      const price=Number(v.price),eur=v.currency==='EUR'?price:Number(v.priceEur);
      if(!/^[A-Z]{3}$/.test(v.currency)||!Number.isFinite(price)||price<0||price>1000000) fail('Indica um preço positivo ou zero e uma moeda válida.');
      if(v.currency!=='EUR'&&!v.priceEur) fail('Indica o equivalente em euros para esta moeda.');
      if(!Number.isFinite(eur)||eur<0||eur>1000000) fail('Equivalente em euros inválido.');
      f.priceEur=Math.round(eur*100)/100;f.priceOrig=`${price.toFixed(2)} ${v.currency}`;
    }
    return f;
  }
  if(typeof module!=='undefined') module.exports={buildFlight};
  else root.FlightModel={buildFlight};
})(typeof window==='undefined'?globalThis:window);
