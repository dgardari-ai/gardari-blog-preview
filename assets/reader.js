function initReadingFooterAccordion() {
  const root = document.getElementById('reading-footer-accordion');
  if (!root) return;
  const folds = [...root.querySelectorAll('details.footer-fold')];
  const summaries = folds.map(fold => fold.querySelector('summary'));
  folds.forEach((fold, index) => {
    fold.addEventListener('toggle', () => {
      fold.classList.toggle('is-open', fold.open);
      fold.querySelector('.footer-fold-mark').textContent = fold.open ? '−' : '+';
      if (fold.open) folds.forEach(other => { if (other !== fold) other.open = false; });
    });
    summaries[index].addEventListener('keydown', event => {
      let target;
      if (event.key === 'ArrowDown') target = (index + 1) % summaries.length;
      else if (event.key === 'ArrowUp') target = (index + summaries.length - 1) % summaries.length;
      else if (event.key === 'Home') target = 0;
      else if (event.key === 'End') target = summaries.length - 1;
      else return;
      event.preventDefault();
      summaries[target].focus();
    });
  });
}

function initArticleShare() {
  const button = document.getElementById('share-article');
  const feedback = document.getElementById('share-feedback');
  if (!button || !feedback) return;
  button.addEventListener('click',async()=>{
    const link = new URL(button.dataset.articleUrl || location.href, location.href);
    link.hash = '';
    link.search = '';
    if (navigator.share) {
      try {
        await navigator.share({
          title: document.querySelector('.main-article h1')?.innerText.replace(/\s+/g,' ').trim() || document.title,
          url: link.href
        });
        return;
      } catch(error) {
        if (error?.name === 'AbortError') return;
      }
    }
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(link.href);
        copied = true;
      }
    } catch(error) { /* Show a selectable link if clipboard access is restricted. */ }
    feedback.replaceChildren();
    feedback.classList.toggle('needs-copy',!copied);
    if (copied) {
      feedback.textContent = 'ССЫЛКА СКОПИРОВАНА';
      return;
    }
    const label = document.createElement('span');
    label.textContent = 'СКОПИРУЙТЕ ССЫЛКУ';
    const field = document.createElement('input');
    field.type = 'text';
    field.readOnly = true;
    field.className = 'share-link-field';
    field.value = link.href;
    field.setAttribute('aria-label','Ссылка на эту статью для копирования');
    feedback.append(label,field);
    field.focus();
    field.select();
  });
}

initReadingFooterAccordion();initArticleShare();

function articleAnchorClearance(base,headerBottom,headingPosition,headingTop,headingHeight){
 const sticky=headingPosition==='sticky'||headingPosition==='fixed';
 return Math.max(base,headerBottom+8,sticky?headingTop+headingHeight+16:0);
}
function initArticleAnchorClearance(){
 const headings=[...document.querySelectorAll('.article-body h2[id]')];
 if(!headings.length)return;
 const sleeve=document.querySelector('.article-heading'),header=document.querySelector('.header-sticky');
 function update(){
  const headerStyle=header?getComputedStyle(header):null;
  const headerBottom=header?(parseFloat(headerStyle.top)||0)+header.getBoundingClientRect().height:0;
  const style=sleeve?getComputedStyle(sleeve):null;
  headings.forEach(heading=>{
   heading.style.removeProperty('scroll-margin-top');
   const base=parseFloat(getComputedStyle(heading).scrollMarginTop)||0;
   const offset=articleAnchorClearance(base,headerBottom,style?.position||'static',parseFloat(style?.top)||0,sleeve?.getBoundingClientRect().height||0);
   heading.style.scrollMarginTop=offset+'px';
  });
 }
 update();
 document.addEventListener('click',event=>{if(event.target.closest('.article-contents a[href^="#"]'))update();},true);
 addEventListener('resize',update);
 if(sleeve)new ResizeObserver(update).observe(sleeve);
 if(header)new ResizeObserver(update).observe(header);
 const initialHash=location.hash;
 document.fonts.ready.then(()=>{
  update();
  if(initialHash&&location.hash===initialHash){
   let target;try{target=document.getElementById(decodeURIComponent(initialHash.slice(1)));}catch(_error){}
   if(target?.matches('.article-body h2[id]'))requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}));
  }
 });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initArticleAnchorClearance,{once:true});
else initArticleAnchorClearance();

function initCalendar(aside,items){
  const calendar=aside.querySelector('.publication-calendar');
  const dates=new Map();
  for (const article of items) {
    if(!dates.has(article.date))dates.set(article.date,[]);
    dates.get(article.date).push(article);
  }
  const years=items.map(x=>+x.date.slice(0,4)), first=Math.min(...years), last=Math.max(...years);
  let [y,m]=items[0].date.split('-').map(Number);
  let selected='';
  const year=calendar.querySelector('[data-archive-year]'),month=calendar.querySelector('[data-archive-month]');
  const days=calendar.querySelector('.calendar-days'),result=calendar.querySelector('.archive-results');
  const steps=[...calendar.querySelectorAll('[data-archive-step]')];
  const format=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const dateLabel=key=>format.format(new Date(key+'T12:00:00Z'));
  const two=n=>String(n).padStart(2,'0');
  function showDay(day) {
    selected=day;
    for(const button of days.querySelectorAll('button'))button.setAttribute('aria-pressed',String(day===button.dataset.archiveDate));
    result.replaceChildren();
    if(!day)return;
    const label=document.createElement('h3');
    label.className='archive-results-title';label.textContent=dateLabel(day);
    result.append(label);
    if(!dates.has(day)){
      const p=document.createElement('p');p.className='archive-empty';
      p.textContent='В этот день публикаций нет.';result.append(p);
    }
    for (const card of dates.get(day)||[]) {
      const a=document.createElement('a');
      a.href='../'+card.path;a.className='archive-result';a.dataset.card=card.id;
      const title=document.createElement('span'),topic=document.createElement('small');
      title.textContent=card.title;topic.textContent=card.context;
      a.append(title,topic);result.append(a);
    }
  }
  function draw(){
    year.value=y;month.value=m;
    steps[0].disabled=y===first&&m===1;steps[1].disabled=y===last&&m===12;
    days.replaceChildren();
    const offset=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
    for(let i=0;i<offset;i++)days.append(document.createElement('span'));
    for(let i=1;i<=new Date(Date.UTC(y,m,0)).getUTCDate();i++){
      const button=document.createElement('button'),key=y+'-'+two(m)+'-'+two(i);
      button.type='button';button.textContent=i;button.dataset.archiveDate=key;
      button.className='calendar-day'+(dates.has(key)?' has-posts':'');
      button.setAttribute('aria-label',dateLabel(key)+', публикаций '+(dates.get(key)?.length||0));
      days.append(button);
    }
    showDay(selected);
  }
  function save(){history.replaceState({...history.state,blogDay:{y,m,selected}},'')}
  function restore(){
    const saved=history.state?.blogDay;
    if(saved){y=saved.y;m=saved.m;selected=saved.selected}
    draw();
  }
  days.addEventListener('click',e=>{
    if(e.target.dataset.archiveDate){showDay(e.target.dataset.archiveDate);save()}
  });
  for(const field of [year,month])field.addEventListener('change',()=>{y=+year.value;m=+month.value;selected='';draw();save()});
  for(const step of steps)step.addEventListener('click',()=>{
    const next=new Date(Date.UTC(y,m-1+Number(step.dataset.archiveStep),1));
    y=next.getUTCFullYear();m=next.getUTCMonth()+1;selected='';draw();save();
  });
  restore();window.addEventListener('popstate',restore);
}

/* One reader for home, article and catalogue. All destinations are real links. */
(() => {
  const form = document.getElementById('search-form');
  const input = document.getElementById('material-search');
  const list = document.getElementById('search-results');
  const status = document.getElementById('search-status');
  const root = new URL('../', document.currentScript.src);
  const items = window.blogCatalog;
  // Measure the actual labels, including changes to text size without a window resize.
  // The available width comes from the original row, not the expanded tabs.
  function arrangeTabs(nav,footer){
    if(!nav || !window.ResizeObserver)return;
    const labels=[...nav.querySelectorAll('.tab-name')];
    const frame=nav.parentElement;
    const phone=matchMedia('(max-width:680px)');
    nav.classList.add('tabs-measured');
    function fit(){
      const width=Math.max(...labels.map(el=>el.offsetWidth));
      if(footer){
        const row=(nav.clientWidth-30)/4;
        const normal=phone.matches?row:Math.min(61,row);
        nav.classList.toggle('tabs-roomy',width+4>normal);
        return;
      }
      const compact=phone.matches;
      const base=compact?frame.querySelector('.search-rail').offsetHeight:61;
      const side=Math.max(61,width+6);
      const roomy=width+4>base || labels.some(el=>el.offsetHeight+32>base);
      frame.style.setProperty('--tab-side',side+'px');
      nav.classList.toggle('tabs-roomy',roomy);
      nav.classList.toggle('tabs-paired',roomy && compact && frame.clientWidth-base-14 < 4*side+6);
      document.documentElement.style.setProperty('--extra-header',Math.max(0,frame.offsetHeight-base)+'px');
    }
    const observer=new ResizeObserver(fit);
    labels.forEach(label=>observer.observe(label));
    observer.observe(footer?nav:frame);
    phone.addEventListener('change',fit);
    fit();
  }
  arrangeTabs(document.getElementById('matrix-nav'),false);
  arrangeTabs(document.getElementById('footer-resource-nav'),true);
  const normalize = value => value.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g,' ').trim();
  const indexed = items.map(item => ({
    ...item, name:normalize(item.title), haystack:normalize([item.title,item.topic,item.detail].join(' '))
  }));
  function close() {
    list.hidden = true;
    status.textContent = '';
  }
  function show() {
    const query = normalize(input.value);
    if (!query) { close(); return; }
    const rank = a => a.name === query ? 3 : a.name.startsWith(query) ? 2 : a.name.includes(query) ? 1 : 0;
    const matches = indexed.filter(x => x.haystack.includes(query)).sort((a,b) => rank(b)-rank(a));
    const articles = matches.filter(x => x.date).length;
    const label = document.createElement('div');
    label.className = 'search-results-label';
    label.textContent = 'СТАТЕЙ — '+articles+' · РАЗДЕЛОВ — '+(matches.length-articles);
    status.textContent = label.textContent;
    const block = document.createDocumentFragment();
    block.append(label);
    for (const item of matches) {
      const a = document.createElement('a');
      a.className = 'search-result';
      a.href = new URL(item.path,root).href;
      const title = document.createElement('strong');
      title.textContent = item.title;
      const detail = document.createElement('small');
      detail.textContent = item.date ? item.date.split('-').reverse().join('.')+' · '+item.topic : item.topic;
      a.append(title,detail);
      if (item.same) {
        const description = document.createElement('span');
        description.textContent = item.detail;
        a.append(description);
      }
      block.append(a);
    }
    if (!matches.length) {
      const p = document.createElement('p'), a=document.createElement('a');
      p.className='search-empty';
      a.href = new URL('topics/',root).href; a.textContent='«Темы»';
      p.append('Ничего не найдено. Попробуйте другое слово или откройте ',a,'.');
      block.append(p);
    }
    list.replaceChildren(block);
    list.hidden = false;
    list.scrollTop = 0;
  }
  function remember() {
    history.replaceState({...history.state,blogSearch:{q:input.value,top:list.scrollTop}},'');
  }
  input.addEventListener('input',show);
  input.addEventListener('click',show);
  form.addEventListener('submit',e=>{e.preventDefault();show();list.querySelector('a')?.focus()});
  form.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      e.preventDefault();close();input.focus({preventScroll:true});return;
    }
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    if(list.hidden)show();
    const links=[...list.querySelectorAll('a')];
    const current=links.indexOf(document.activeElement);
    const next=current+(e.key==='ArrowDown'?1:-1);
    if(next<0)input.focus();else links[Math.min(next,links.length-1)]?.focus();
  });
  list.addEventListener('click',e=>{if(e.target.closest('a'))remember()},true);
  document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))close()});
  document.addEventListener('focusin',e=>{if(!form.contains(e.target))close()});
  addEventListener('pageshow',e=>{
    const saved=history.state?.blogSearch;
    if(saved && (e.persisted || performance.getEntriesByType('navigation')[0]?.type==='back_forward')){
      if(input.disabled)form.querySelector('.phone-search-toggle').click();
      input.value=saved.q;show();list.scrollTop=saved.top;
      history.replaceState({...history.state,blogSearch:null},'');
    }
  });
  document.documentElement.classList.add('reader-js');
  const track=document.getElementById('accordion-track');
  if (track) {
    const panels=[...track.querySelectorAll('.accordion-panel')];
    const desktop=matchMedia('(min-width:681px)');
    function choose(i){
      if(!desktop.matches)return;
      track.classList.add('changing-panel');
      panels.forEach((p,k)=>p.classList.toggle('is-open',i===k));
    }
    panels.forEach((panel,i)=>{
      panel.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')choose(i)});
      panel.addEventListener('focusin',()=>choose(i));
    });
    track.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      const i=panels.findIndex(p=>p.contains(document.activeElement));
      const dest=(i+panels.length+(e.key==='ArrowRight'?1:-1))%panels.length;
      panels[dest].querySelector('a').focus();e.preventDefault();
    });
    desktop.addEventListener('change',()=>track.classList.remove('changing-panel'));
    track.addEventListener('transitionend',e=>{
      if(e.propertyName==='flex-basis'&&!track.getAnimations({subtree:true}).some(a=>a.transitionProperty==='flex-basis'&&a.playState==='running'))track.classList.remove('changing-panel');
    });
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if (!motion.matches && !new URLSearchParams(location.search).has('editor_view')) {
    const animations=[];
    function stop(){animations.forEach(a=>a.cancel())}
    function enter(el,frames,duration,delay=0){
      if(!el?.animate)return;
      animations.push(el.animate(frames,{duration,delay,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'}));
    }
    const fold=[{opacity:0,transform:'perspective(650px) rotateX(-86deg)'},{opacity:1,transform:'none'}];
    if(!location.pathname.includes('/topics/')){
      if(matchMedia('(min-width:681px)').matches) {
        enter(form.querySelector('.brand-mark'),[{transform:'scale(.05)'},{transform:'scale(1.13)'},{transform:'scale(1)'}],540);
        enter(input,[{opacity:0},{opacity:1}],220,165);
      }
      document.querySelectorAll('.matrix-nav .section-tab').forEach((el,i)=>enter(el,fold,380,i*65));
      document.querySelectorAll('.accordion-panel').forEach((el,i)=>enter(el,fold,395,80+i*52));
      enter(document.querySelector('.date-ticker'),[{opacity:.8},{opacity:1}],230);
    }
    ['pointerdown','keydown','focusin','pagehide','resize'].forEach(name=>addEventListener(name,stop,{once:true,capture:true}));
    motion.addEventListener('change',stop,{once:true});
  }
  const headings=[...document.querySelectorAll('.article-body h2[id]')];
  if(headings.length){
    const contents=[...document.querySelectorAll('.article-contents a')];
    function sync(){
      const bottom=document.querySelector('.header-sticky').getBoundingClientRect().bottom;
      // Only the navigation header can cover a section in this layout.
      const edge=bottom+32;
      const target=headings.find(h=>'#'+h.id===location.hash);
      const visible=target?.getBoundingClientRect();
      let active=headings.filter(h=>h.getBoundingClientRect().top<=edge).pop();
      if(visible && visible.top>=bottom-1 && visible.top<innerHeight-4 &&
         (visible.top<=edge+12 || scrollY+innerHeight>=document.documentElement.scrollHeight-3))active=target;
      for(const a of contents) {
        if(active && a.hash==='#'+active.id)a.setAttribute('aria-current','location');
        else a.removeAttribute('aria-current');
      }
    }
    for (const name of ['scroll','hashchange','resize','pageshow']) addEventListener(name,sync,{passive:true});
    document.fonts.ready.then(()=>requestAnimationFrame(sync));sync();
  }
  if(document.querySelector('#topics-layout')){
    const params=new URLSearchParams(location.search);
    const cat=params.get('category'), cycle=params.get('cycle');
    const target=items.find(r=>!r.date && r.code===(cat||cycle) && r.type===(cat?'category':'cycle'));
    if(target&&!(cat&&cycle))location.replace(new URL(target.path+location.hash,root).href);
    const aside=document.querySelector('#topics-aside');
    const snapshots=()=>history.replaceState({...history.state,blogY:scrollY},'');
    document.addEventListener('click',e=>{if(e.target.closest('a'))snapshots()},true);
    addEventListener('pageshow',()=>{
      if(history.state?.blogY!==undefined&&!location.hash)scrollTo({top:history.state.blogY,behavior:'instant'});
    });
    if(document.querySelector('.publication-calendar')) initCalendar(aside,items.filter(x=>x.date));
  }
})();
