/* The publishable key is public. Database RLS is the authorization boundary. */
(function(){
  'use strict';
  const OWNER='f6b50ef8-ae81-4d9d-a9a3-516dedb4256f';
  const $=id=>document.getElementById(id);
  let rows=[],editing=null,ready=false,user=null,loading=false;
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
  login.onsubmit=e=>{e.preventDefault();message('Ligação indisponível. Atualiza a página para tentar novamente.');};
  form.onsubmit=e=>e.preventDefault();
  if(!window.supabase){$('sync-status').textContent='Sem ligação: a mostrar a cópia publicada. Edição indisponível.';return;}
  const db=window.supabase.createClient('https://bcilhozpzuyrvuahdilr.supabase.co','sb_publishable_ftwY710kkhCPvMPBhZ0tpQ_eNGBKdxs');
  function access(){
    const signedIn=!!user;
    $('spend-section').hidden=!signedIn;
    $('flight-log-section').hidden=!signedIn;
    if(signedIn) requestAnimationFrame(()=>Object.values(charts).forEach(c=>c.resize()));
    for(const id of ['reload-flights','export-flights']) $(id).hidden=!(user?.id===OWNER&&ready);
    $('account-button').setAttribute('aria-label',user?'Minha conta — editar voos':'Entrar na minha conta');
    $('retry-connection').hidden=ready;
    login.hidden=!!user;$('logout').hidden=!user;$('owner-controls').hidden=!(user?.id===OWNER&&ready);
    if(user&&user.id!==OWNER) message('Esta conta não tem permissão para editar.');
  }
  function newFlight(){editing=null;form.reset();$('edit-flight').value='';$('flight-title').textContent='Novo voo';}
  function mode(value){
    newFlight();form.hidden=value!=='new';$('edit-picker').hidden=value!=='edit';
    $('mode-new').setAttribute('aria-pressed',String(value==='new'));
    $('mode-edit').setAttribute('aria-pressed',String(value==='edit'));
    $('edit-year').value='';renderFlightChoices();
  }
  function renderFlightChoices(){
    const year=$('edit-year').value,select=$('edit-flight');
    select.replaceChildren(new Option('Escolhe o voo',''));
    rows.filter(r=>String(r.data.year)===year).forEach(r=>select.add(new Option(`${r.data.date} · ${r.data.route}`,r.id)));
    $('flight-picker').hidden=!year;
  }
  function renderChoices(){
    const year=$('edit-year').value;
    $('edit-year').replaceChildren(new Option('Escolhe o ano',''));
    [...new Set(rows.map(r=>String(r.data.year)))].sort().reverse().forEach(y=>$('edit-year').add(new Option(y,y)));
    $('edit-year').value=year;renderFlightChoices();
    if(editing) $('edit-flight').value=editing.id;
    $('airports').replaceChildren();
    [...new Set(rows.flatMap(r=>r.data.route.split(' -> ')))].sort().forEach(value=>$('airports').appendChild(new Option(value,value)));
  }
  async function load(){
    if(loading) return false;loading=true;
    try{
      const all=[];
      for(let offset=0;;offset+=1000){
        const {data,error}=await db.from('airtrail_flights').select('id,data,updated_at').order('id').range(offset,offset+999);
        if(error) throw error;all.push(...data);if(data.length<1000)break;
      }
      rows=all.sort((a,b)=>b.data.date.localeCompare(a.data.date));ready=true;
      RAW=rows.map(r=>r.data);FLIGHTS=processFlights();
      activeYears=new Set([...activeYears].filter(y=>FLIGHTS.some(f=>f.year===y)));
      updateStats();buildFilters();refresh();renderChoices();access();
      $('sync-status').textContent=`Dados partilhados atualizados · ${rows.length} voos`;return true;
    }catch(error){
      ready=false;access();$('sync-status').textContent='Não foi possível atualizar os dados partilhados. A mostrar a última versão disponível; edição indisponível.';
      message(error.code==='PGRST205'
        ? 'A conta pode iniciar sessão, mas a tabela dos voos ainda não foi criada. Executa supabase/setup.sql no SQL Editor do Supabase e clica em Tentar ligação novamente. Depois aparecerá aqui o formulário para adicionar e editar voos.'
        : 'Não foi possível carregar os voos. Verifica a ligação e tenta novamente.');return false;
    }finally{loading=false;}
  }
  login.onsubmit=async e=>{
    e.preventDefault();const button=login.querySelector('button');button.disabled=true;
    try{
      const {data,error}=await db.auth.signInWithPassword({email:login.elements.email.value.trim(),password:login.elements.password.value});
      if(error) throw error;login.elements.password.value='';user=data.user;access();message(user.id===OWNER?'Sessão iniciada.':'Esta conta não tem permissão para editar.');await load();
    }catch(error){message('Não foi possível entrar. Verifica o email, a palavra-passe e a ligação.');$('manage-message').focus();}
    finally{button.disabled=false;}
  };
  $('logout').onclick=async()=>{
    const {error}=await db.auth.signOut();if(error){message('Não foi possível terminar a sessão. Tenta novamente.');return;}
    user=null;mode(null);access();message('Sessão terminada.');
  };
  db.auth.onAuthStateChange((_event,session)=>{user=session?.user??null;access();if(!user)mode(null);});
  $('reload-flights').onclick=()=>load();$('new-flight').onclick=()=>mode('new');
  $('mode-new').onclick=()=>mode('new');$('mode-edit').onclick=()=>mode('edit');
  $('edit-year').onchange=()=>{newFlight();form.hidden=true;renderFlightChoices();};
  $('retry-connection').onclick=async()=>{if(await load())message('Ligação estabelecida. Podes adicionar ou editar voos.');};
  $('edit-flight').onchange=()=>{
    const row=rows.find(r=>r.id===$('edit-flight').value);newFlight();form.hidden=!row;if(!row)return;
    editing=structuredClone(row);$('edit-flight').value=row.id;$('flight-title').textContent='Editar voo';
    const f=row.data,[origin,destination]=f.route.split(' -> '),orig=(f.priceOrig||'').match(/^([\d.]+) ([A-Z]{3})$/);
    const values={...f,origin,destination,price:orig?orig[1]:f.priceEur??'',currency:orig?orig[2]:'EUR'};
    for(const control of form.elements) if(control.name)control.value=values[control.name]??'';
  };
  form.onsubmit=async e=>{
    e.preventDefault();if(!ready||user?.id!==OWNER){message('Entra com a conta autorizada e atualiza os dados antes de guardar.');return;}
    let flight;try{flight=FlightModel.buildFlight(Object.fromEntries(new FormData(form)),editing?.data);}catch(error){message(error.message);$('manage-message').focus();return;}
    if(rows.some(r=>r.id!==editing?.id&&r.data.date===flight.date&&r.data.route===flight.route)){message('Já existe um voo com esta data e rota. Seleciona-o para editar.');$('manage-message').focus();return;}
    const button=$('save-flight');button.disabled=true;
    for(const id of ['edit-flight','edit-year','new-flight','mode-new','mode-edit','reload-flights'])$(id).disabled=true;
    try{
      let query=editing?db.from('airtrail_flights').update({data:flight}).eq('id',editing.id).eq('updated_at',editing.updated_at):db.from('airtrail_flights').insert({data:flight});
      const {data,error}=await query.select('id');if(error)throw error;
      if(data.length!==1)throw new Error('Este voo foi alterado noutro dispositivo. Atualiza a lista e volta a selecionar o voo antes de editar.');
      mode(null);const refreshed=await load();message(refreshed?'Voo guardado. O dashboard público já usa os novos dados.':'Voo guardado, mas não foi possível atualizar a lista. Atualiza a página antes de voltar a editar.');
    }catch(error){message(error.message||'Não foi possível guardar. Os campos foram preservados para tentares novamente.');$('manage-message').focus();}
    finally{button.disabled=false;for(const id of ['edit-flight','edit-year','new-flight','mode-new','mode-edit','reload-flights'])$(id).disabled=false;}
  };
  $('export-flights').onclick=()=>{
    const url=URL.createObjectURL(new Blob([JSON.stringify(rows.map(r=>r.data),null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='flights_data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  window.addEventListener('focus',()=>{if(!$('dashboard-panel').hidden)load();});
  load();
})();
