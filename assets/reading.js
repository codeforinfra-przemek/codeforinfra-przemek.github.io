/* Each article is an ordinary HTML page. JS adds filters and theme switching. */
(function(){
  const theme = document.querySelector('#theme');
  const root = document.documentElement;
  function paint(dark){
    root.dataset.theme = dark ? 'dark' : 'light';
    theme.setAttribute('aria-pressed',String(dark));
  }
  paint(root.dataset.theme === 'dark');
  theme.hidden = false;
  theme.onclick = function(){
    paint(root.dataset.theme !== 'dark');
    try{localStorage.setItem('cfi-theme',root.dataset.theme)}catch(e){}
  };
  const flow = document.querySelector('.flow-toggle');
  if (flow) {
    flow.hidden = false;
    flow.onclick = function(){
      const paused = flow.parentElement.classList.toggle('paused');
      const action = paused ? 'Resume' : 'Pause';
      flow.setAttribute('aria-label',action + ' network change animation');
      flow.title = action + ' animation';
    };
  }
  function archive(){
    const search = document.querySelector('#query');
    if(!search) return;
    const topic = document.querySelectorAll('[data-filter]');
    const rows = [...document.querySelectorAll('.entry')];
    const tags = [...topic].map(b=>b.dataset.filter);
    const params = new URLSearchParams(location.hash.slice(1));
    let tag = tags.includes(params.get('tag')) ? params.get('tag') : '';
    search.value = params.get('q') || '';
    document.querySelector('.filters').hidden = false;
    document.querySelector('.find').hidden = false;
    function filter(save){
      const q = search.value.trim().toLowerCase();
      let count = 0;
      topic.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===tag)));
      rows.forEach(row=>{
        const match = (!tag || row.dataset.topics.split('|').includes(tag)) &&
          q.split(/\s+/).every(word=>row.textContent.toLowerCase().includes(word));
        row.hidden = !match;
        if(match) count++;
      });
      document.querySelector('#total').textContent = count;
      document.querySelector('.none').hidden = count!==0;
      if(save){
        const p = new URLSearchParams();
        if(tag) p.set('tag',tag);
        if(q) p.set('q',search.value.trim());
        try{history.replaceState(null,'','#'+(p.toString()||'articles'))}catch(e){}
      }
    }
    topic.forEach(btn=>btn.onclick=()=>{tag=btn.dataset.filter;filter(true)});
    search.oninput=()=>filter(true);
    document.querySelector('#reset').onclick=()=>{search.value='';tag='';filter(true);search.focus()};
    filter(false);
  }
  const copy = document.getElementById('copy-link');
  if (copy && navigator.clipboard) {
    copy.hidden = false;
    copy.onclick = async () => {
      const status = document.getElementById('link-status');
      try {
        await navigator.clipboard.writeText(document.querySelector('link[rel="canonical"]').href);
        status.textContent = 'Copied';
      } catch {
        status.textContent = 'Copy the address from the browser.';
      }
    };
  }
  archive();
  window.addEventListener('hashchange',archive);
  window.addEventListener('pageshow',archive);
})();
