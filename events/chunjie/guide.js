(() => {
  const $ = sel => document.querySelector(sel);
  const items = Array.from(document.querySelectorAll('.card'));
  const markers = Array.from(document.querySelectorAll('.marker'));
  const areas = Array.from(document.querySelectorAll('.area'));
  const filters = Array.from(document.querySelectorAll('.chip'));
  $('.zoom').addEventListener('click',()=>{
    const sc=$('.mapscroll');
    const wide=sc.classList.toggle('wide');
    $('.zoom').setAttribute('aria-pressed',String(wide));
    $('.zoom').textContent=wide?'− 1×':'＋ 2×';
    sc.scrollLeft=(sc.scrollWidth-sc.clientWidth)/2;
    sc.scrollTop=(sc.scrollHeight-sc.clientHeight)/2;
  });
  const q = $('#search'), state = $('#region'), date = $('#date');
  const params = new URLSearchParams(location.search);
  const lang = document.documentElement.lang.split('-')[0];
  const l = (z,d,e) => lang==='zh'?z:lang==='de'?d:e;
  const norm = s => s.toLowerCase().replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
  const names = new Map(items.map(a => [a,norm([a.dataset.zh,a.dataset.name,a.dataset.city,a.textContent].join(' '))]));
  const on = key => filters.find(b => b.dataset.filter===key).getAttribute('aria-pressed')==='true';
  const set = (key,v) => filters.find(b => b.dataset.filter===key).setAttribute('aria-pressed',String(!!v));
  let city = '';
  function reset(){
    city=''; q.value=''; state.value=''; date.value='';
    filters.forEach(b => set(b.dataset.filter,false));
  }
  function apply(write=true){
    const lead=on('lead');
    const words=norm(q.value).split(/\s+/);
    const matches=items.filter(a => {
      const d=a.dataset;
      const keep=(d.kind==='lead')===lead && (!city || d.city===city) &&
        (!state.value || d.state===state.value) &&
        (lead || ((!date.value || date.value===d.day || date.value===d.day.slice(5,7)) &&
        ['family','free','weekend'].every(f => !on(f) || d[f]==='1'))) &&
        words.every(w=> names.get(a).includes(w) || names.get(a).includes(w.replace(/([aou])e/g,'$1')));
      a.hidden=!keep;
      return keep;
    });
    const towns=new Set(matches.map(a=>a.dataset.city));
    const n=matches.length;
    const c=towns.size;
    $('#count').textContent=lead?l(n+' 条线索 · 暂无当季日期',n+' Hinweise ohne Termin 2027',n+' leads without 2027 dates'):
      l(c+' 城 · '+n+' 场',c+(c===1?' Stadt · ':' Städte · ')+n+(n===1?' Termin':' Termine'),c+(c===1?' city · ':' cities · ')+n+(n===1?' date':' dates'));
    $('#city').textContent=city; $('#none').hidden=!!n;
    const active=!!(lead||city||state.value||date.value||q.value||on('family')||on('weekend')||on('free'));
    markers.forEach(a => {
      a.classList.toggle('dim',active&&!towns.has(a.dataset.city));
      a.classList.toggle('selected',a.dataset.city===city);
    });
    areas.forEach(a=>a.classList.toggle('selected',a.dataset.region===state.value));
    if(write){
      const p=new URLSearchParams();
      if(city)p.set('city',city);
      if(state.value)p.set('state',state.value);
      if(date.value)p.set('day',date.value);
      if(q.value)p.set('q',q.value);
      filters.forEach(b=>{if(on(b.dataset.filter))p.set(b.dataset.filter,'1')});
      history.replaceState(null,'',location.pathname+(p.size?'?'+p:'')+'#dates');
    }
    for(const a of document.querySelectorAll('.lang a')){
      a.href=a.pathname+location.search+location.hash;
    }
  }
  function showRegion(code,town=''){
    reset();
    if(town)city=town; else state.value=code;
    set('lead',!items.some(a=>a.dataset.kind!=='lead'&&(town?a.dataset.city===town:a.dataset.state===code)));
    apply(); $('#dates').scrollIntoView(); $('#dates').focus({preventScroll:true});
  }
  markers.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();showRegion('',a.dataset.city)}));
  areas.forEach(a=>a.addEventListener('click',()=>showRegion(a.dataset.region)));
  q.addEventListener('input',()=>{city='';apply()});
  state.addEventListener('change',()=>{
    city='';q.value='';
    const archive=state.value&&!items.some(a=>a.dataset.kind!=='lead'&&a.dataset.state===state.value);
    if(archive){date.value='';['family','free','weekend'].forEach(f=>set(f,false))}
    set('lead',archive);apply();
  });
  date.addEventListener('change',()=>{set('lead',false);apply()});
  filters.forEach(b=>b.addEventListener('click',()=>{
    const k=b.dataset.filter;
    if(k==='lead'){
      const enable=!on(k);
      reset();set(k,enable);
    }else{
      set('lead',false);set(k,!on(k))
    }
    apply();
  }));
  $('#clear').addEventListener('click',()=>{reset();apply()});
  function route(){
    const a=items.find(a=>a.id===location.hash.slice(1));
    if(a){
      reset();set('lead',a.dataset.kind==='lead');apply(false);
      a.scrollIntoView({block:'start'}); a.focus({preventScroll:true});
    }else {
      if(!location.search)reset();
      apply(false);
    }
  }
  if(items.some(a=>a.dataset.city===params.get('city')))city=params.get('city');
  state.value=params.get('state')||''; if(!state.value)state.value='';
  date.value=params.get('day')||''; if(!date.value)date.value='';
  q.value=params.get('q')||'';
  filters.forEach(b=>set(b.dataset.filter,params.get(b.dataset.filter)==='1'));
  window.addEventListener('hashchange',route);
  document.querySelector('.primary').addEventListener('click',e=>{
    e.preventDefault();reset();history.pushState(null,'',location.pathname+'#heilbronn');route()
  });
  route();
})();
