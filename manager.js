/* The publishable key is public. Database RLS is the authorization boundary. */
(function(){
  'use strict';
  const OWNER='f6b50ef8-ae81-4d9d-a9a3-516dedb4256f';
  const $=id=>document.getElementById(id);
  let rows=[],editing=null,ready=false,user=null,loadVersion=0;
  const form=$('flight-form'),login=$('login-form');
  const message=text=>{$('manage-message').textContent=text;};
  function tab(manage){
    $('dashboard-panel').hidden=manage;$('manage-panel').hidden=!manage;
    $('account-button').setAttribute('aria-expanded',String(manage));
    if(manage) (user ? $('manage-message') : $('login-email')).focus();
    else $('dashboard-home').focus();
    if(!manage) requestAnimationFrame(()=>{map.invalidateSize();Object.values(charts).forEach(c=>c.resize());});
  }
  $('dashboard-home').onclick=()=>tab(false);$('account-button').onclick=()=>tab(true);
  // Fail closed if the authentication library is unavailable.
  login.onsubmit=e=>{e.preventDefault();message('Connection unavailable. Refresh the page to try again.');};
  form.onsubmit=e=>e.preventDefault();
  if(!window.supabase){$('sync-status').textContent='Connection unavailable. No flight data has been loaded.';return;}
  // Retire the previously persisted session. New sessions and private data stay in memory.
  try { localStorage.removeItem('sb-bcilhozpzuyrvuahdilr-auth-token'); } catch (_) {}
  const db=window.supabase.createClient('https://bcilhozpzuyrvuahdilr.supabase.co','sb_publishable_ftwY710kkhCPvMPBhZ0tpQ_eNGBKdxs',{
    auth:{persistSession:false},global:{fetch:(url,options)=>fetch(url,{...options,cache:'no-store'})}
  });
  function access(){
    const signedIn=user?.id===OWNER;
    $('spend-section').hidden=!signedIn;
    $('flight-log-section').hidden=!signedIn;
    $('s-spent').closest('.stat').hidden=!signedIn;
    if(signedIn) requestAnimationFrame(()=>Object.values(charts).forEach(c=>c.resize()));
    for(const id of ['reload-flights','export-flights']) $(id).hidden=!(user?.id===OWNER&&ready);
    $('account-button').setAttribute('aria-label',user?'My account — edit flights':'Sign in to my account');
    $('retry-connection').hidden=ready;
    login.hidden=!!user;$('logout').hidden=!user;$('owner-controls').hidden=!(user?.id===OWNER&&ready);
    if(user&&user.id!==OWNER) message('This account does not have permission to edit.');
  }
  function clearPrivateData(){
    ++loadVersion;rows=[];editing=null;ready=false;RAW=[];PUBLIC_SUMMARY=null;FLIGHTS=[];
    form.reset();renderChoices();access();updateStats();buildFilters();refresh();
  }
  function newFlight(){editing=null;form.reset();$('edit-flight').value='';$('flight-title').textContent='New flight';}
  function mode(value){
    newFlight();form.hidden=value!=='new';$('edit-picker').hidden=value!=='edit';
    $('mode-new').setAttribute('aria-pressed',String(value==='new'));
    $('mode-edit').setAttribute('aria-pressed',String(value==='edit'));
    $('edit-year').value='';renderFlightChoices();
  }
  function renderFlightChoices(){
    const year=$('edit-year').value,select=$('edit-flight');
    select.replaceChildren(new Option('Choose a flight',''));
    rows.filter(r=>String(r.data.year)===year).forEach(r=>select.add(new Option(`${r.data.date} · ${r.data.route}`,r.id)));
    $('flight-picker').hidden=!year;
  }
  function renderChoices(){
    const year=$('edit-year').value;
    $('edit-year').replaceChildren(new Option('Choose a year',''));
    [...new Set(rows.map(r=>String(r.data.year)))].sort().reverse().forEach(y=>$('edit-year').add(new Option(y,y)));
    $('edit-year').value=year;renderFlightChoices();
    if(editing) $('edit-flight').value=editing.id;
    $('airports').replaceChildren();
    [...new Set(rows.flatMap(r=>r.data.route.split(' -> ')))].sort().forEach(value=>$('airports').appendChild(new Option(value,value)));
  }
  async function load(){
    const version=++loadVersion,owner=user?.id===OWNER;
    try{
      const all=[];
      let summary=null;
      if(owner){
        for(let offset=0;;offset+=1000){
          const {data,error}=await db.from('airtrail_flights').select('id,data,updated_at').order('id').range(offset,offset+999);
          if(error) throw error;all.push(...data);if(data.length<1000)break;
        }
      }else{
        const {data,error}=await db.from('airtrail_summary').select('data').eq('id',1).single();
        if(error)throw error;summary=data.data;
      }
      // Discard requests begun under a different session or superseded by a refresh.
      if(version!==loadVersion)return false;
      rows=all.sort((a,b)=>b.data.date.localeCompare(a.data.date));ready=true;
      PUBLIC_SUMMARY=summary;RAW=owner?rows.map(r=>r.data):summary.groups;FLIGHTS=processFlights();
      activeYears=new Set([...activeYears].filter(y=>FLIGHTS.some(f=>f.year===y)));
      updateStats();buildFilters();refresh();renderChoices();access();
      $('sync-status').textContent='Data updated';return true;
    }catch(error){
      if(version!==loadVersion)return false;
      clearPrivateData();$('sync-status').textContent='Unable to load data.';
      $('map-caption').textContent='Unable to load data. Please check your connection and retry.';
      message('Unable to load flights. Check your connection and try again.');return false;
    }
  }
  login.onsubmit=async e=>{
    e.preventDefault();const button=login.querySelector('button[type=submit]');button.disabled=true;
    try{
      const {data,error}=await db.auth.signInWithPassword({email:login.elements.email.value.trim(),password:login.elements.password.value});
      if(error) throw error;login.elements.password.value='';user=data.user;access();message(user.id===OWNER?'':'This account does not have permission to edit.');await load();
    }catch(error){message('Unable to sign in. Check your email, password and connection.');$('manage-message').focus();}
    finally{button.disabled=false;}
  };
  $('logout').onclick=async()=>{
    const {error}=await db.auth.signOut();if(error){message('Unable to sign out. Please try again.');return;}
    user=null;clearPrivateData();mode(null);message('Signed out.');await load();
  };
  db.auth.onAuthStateChange((_event,session)=>{
    const next=session?.user??null,changed=next?.id!==user?.id;user=next;
    if(changed)clearPrivateData();access();if(!user)mode(null);
    // Supabase auth callbacks must not await another Supabase request.
    setTimeout(()=>load(),0);
  });
  $('reload-flights').onclick=()=>load();$('new-flight').onclick=()=>mode('new');
  $('mode-new').onclick=()=>mode('new');$('mode-edit').onclick=()=>mode('edit');
  $('edit-year').onchange=()=>{newFlight();form.hidden=true;renderFlightChoices();};
  $('retry-connection').onclick=async()=>{if(await load())message('Connected. You can now add or edit flights.');};
  $('edit-flight').onchange=()=>{
    const row=rows.find(r=>r.id===$('edit-flight').value);newFlight();form.hidden=!row;if(!row)return;
    editing=structuredClone(row);$('edit-flight').value=row.id;$('flight-title').textContent='Edit flight';
    const f=row.data,[origin,destination]=f.route.split(' -> '),orig=(f.priceOrig||'').match(/^([\d.]+) ([A-Z]{3})$/);
    const values={...f,origin,destination,price:orig?orig[1]:f.priceEur??'',currency:orig?orig[2]:'EUR'};
    for(const control of form.elements) if(control.name)control.value=values[control.name]??'';
  };
  form.onsubmit=async e=>{
    e.preventDefault();if(!ready||user?.id!==OWNER){message('Sign in with the authorized account and refresh the data before saving.');return;}
    let flight;try{flight=FlightModel.buildFlight(Object.fromEntries(new FormData(form)),editing?.data);}catch(error){message(error.message);$('manage-message').focus();return;}
    if(rows.some(r=>r.id!==editing?.id&&r.data.date===flight.date&&r.data.route===flight.route)){message('A flight with this date and route already exists. Select it to edit.');$('manage-message').focus();return;}
    const button=$('save-flight');button.disabled=true;
    for(const id of ['edit-flight','edit-year','new-flight','mode-new','mode-edit','reload-flights'])$(id).disabled=true;
    try{
      let query=editing?db.from('airtrail_flights').update({data:flight}).eq('id',editing.id).eq('updated_at',editing.updated_at):db.from('airtrail_flights').insert({data:flight});
      const {data,error}=await query.select('id');if(error)throw error;
      if(data.length!==1)throw new Error('This flight was changed on another device. Refresh the list and select it again before editing.');
      mode(null);const refreshed=await load();message(refreshed?'Flight saved. The public dashboard now uses the updated data.':'Flight saved, but the list could not be refreshed. Refresh the page before editing again.');
    }catch(error){message(error.message||'Unable to save. Your entries have been kept so you can try again.');$('manage-message').focus();}
    finally{button.disabled=false;for(const id of ['edit-flight','edit-year','new-flight','mode-new','mode-edit','reload-flights'])$(id).disabled=false;}
  };
  $('export-flights').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(rows.map(r=>r.data),null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='flights_data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  window.addEventListener('focus',()=>{if(!$('dashboard-panel').hidden)load();});
  load();
})();

// Password visibility never submits the authentication form.
document.getElementById('password-toggle').addEventListener('click',function(){
 const input=document.getElementById('login-password');
 const visible=input.type==='password';
 input.type=visible?'text':'password';
 this.setAttribute('aria-pressed',String(visible));
 this.textContent=visible?'Hide':'Show';
});
