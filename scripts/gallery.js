// The Pages exporter appends this module to the sheet's script.
// Both views share records. Only public profile headers are passed in.
function mountGallery(heroes) {
  const root = document.querySelector('main > footer');
  if (!root || document.querySelector('#characters') || !heroes.length) return;
  const section = document.createElement('section');
  section.className = 'section';
  section.id = 'characters';
  section.tabIndex = -1;
  section.innerHTML = `
    <p class="section-index">05</p>
    <div class="cast-top"><h2>角色們</h2>
      <label><svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6"/></svg>
      <input type="search" aria-label="搜尋角色或劇本" placeholder="搜尋角色或劇本"></label></div>
    <div class="cast-bar"><div role="group" aria-label="依遊戲系統篩選"></div><output aria-live="polite"></output></div>
    <div class="cast-grid"></div>
    <button type="button" class="cast-more">顯示更多 ↓</button>`;
  root.before(section);
  const input = section.querySelector('input');
  const filters = section.querySelector('[role="group"]');
  const grid = section.querySelector('.cast-grid');
  const more = section.querySelector('.cast-more');
  const el = (tag,text,cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const cards = heroes.map(([id,header,portrait]) => {
    const hero = new DOMParser().parseFromString(header,'text/html');
    const parts = records.filter(r=>r.id===id);
    const system = parts[0]?.system || hero.querySelector('.tag').textContent;
    const label = hero.querySelector('.tag').textContent;
    const name = hero.querySelector('h1').textContent;
    const intro = hero.querySelector('h1 + p')?.textContent || '';
    const colors = Array.from(hero.querySelectorAll('i'),i=>i.style.backgroundColor).filter(Boolean);
    return {id,system,label,name,intro,colors,image:portrait || parts[0]?.image,
      titles:[...new Set(parts.map(p=>p.title))]};
  });
  function card(c){
    const a = el('a','','cast-card');
    a.href='./characters/'+c.id+'.html?from=gallery';
    a.style.setProperty('--tone',c.colors[0] || '#29796a');
    const art=el('div',Array.from(c.name)[0],'cast-art');
    art.setAttribute('aria-hidden','true');
    if(c.image) {
      const img=new Image();
      img.alt=''; img.loading='lazy';
      img.onerror=()=>art.replaceChildren(Array.from(c.name)[0]);
      img.src=c.image; art.replaceChildren(img);
    }
    const info=el('div','','cast-info');
    const pal=el('span','','cast-colors');
    for(const color of c.colors) {
      const dot=el('i','');dot.style.backgroundColor=color;pal.append(dot);
    }
    info.append(el('small',c.label),el('h3',c.name),pal,el('p',c.intro),
      el('span','登場 '+c.titles.length+' 個劇本','cast-count'));
    a.append(art,info,el('span','↗','cast-arrow'));
    return a;
  }
  let active='',limit=24;
  const norm=s=>s.normalize('NFKC').toLowerCase().trim();
  function render(){
    const query=norm(input.value);
    const found=cards.filter(c=>(!active||active===c.system) &&
      norm([c.name,c.system,c.label,...c.titles].join(' ')).includes(query));
    for(const b of filters.children)b.setAttribute('aria-pressed',String(active===b.value));
    section.querySelector('output').textContent=found.length+' 位角色';
    grid.replaceChildren(...found.slice(0,limit).map(card));
    more.hidden=found.length<=limit;
    if(!found.length)grid.append(el('p','找不到符合的角色，試試其他名稱或系統。'));
  }
  for(const [key,label] of new Map([['','全部'],...cards.map(c=>[c.system,c.label])])){
    const btn=el('button',label);btn.type='button';btn.value=key;
    btn.onclick=()=>{active=key;limit=24;render()};filters.append(btn);
  }
  input.oninput=()=>{limit=24;render()};
  more.onclick=()=>{limit+=24;render()};
  render();
  function visit(){
    section.focus({preventScroll:true});
    section.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  for(const nav of document.querySelectorAll('.site-header nav,.mobile-nav div')){
    if(nav.querySelector('a[href="#characters"]'))continue;
    const a=el('a','角色們');a.href='#characters';
    a.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||e.button!==0)return;
      e.preventDefault();
      const menu=a.closest('details');if(menu)menu.open=false;
      history.replaceState(history.state,'','#characters');visit();
    };
    nav.append(a);
  }
  if(location.hash==='#characters')visit();
}

function startGallery(heroes) {
  if(!heroes.length)return;
  const init = () => {
    mountGallery(heroes);
    // The static shell may be replaced by the client router.
    new MutationObserver(() => {
      if (!document.getElementById('characters') && document.querySelector('main > footer')) {
        mountGallery(heroes);
      }
    }).observe(document.body,{childList:true,subtree:true});
  };
  if(document.readyState==='complete')init();
  else window.addEventListener('load',init,{once:true});
}
