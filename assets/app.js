(() => {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('overlay');
  const toggle = document.getElementById('menuToggle');
  const sectionLabel = document.getElementById('currentSection');
  const links = document.querySelectorAll('[data-page]');
  const pages = document.querySelectorAll('.page');
  const labels = {overview:'Overview',explore:'Explore Projects',trust:'Trust Intelligence',risk:'Risk Intelligence',tokenomics:'Tokenomics',security:'Security & Audit',evidence:'Evidence Center',research:'Research & Insights'};
  function closeMenu(){sidebar.classList.remove('open');overlay.classList.remove('show');}
  function navigate(id){
    if(!labels[id]) return;
    pages.forEach(page=>page.classList.toggle('active-page',page.id===id));
    links.forEach(link=>link.classList.toggle('active',link.dataset.page===id));
    sectionLabel.textContent=labels[id];
    history.replaceState(null,'','#'+id);
    closeMenu();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  links.forEach(link=>link.addEventListener('click',event=>{event.preventDefault();navigate(link.dataset.page);}));
  toggle.addEventListener('click',()=>{sidebar.classList.toggle('open');overlay.classList.toggle('show');});
  overlay.addEventListener('click',closeMenu);
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu();});
  const initial=location.hash.slice(1);
  if(labels[initial]) navigate(initial);
  const search=document.getElementById('globalSearch');
  search.addEventListener('keydown',event=>{if(event.key==='Enter'){const term=search.value.trim().toLowerCase();if(!term)return;const match=Object.entries(labels).find(([id,label])=>label.toLowerCase().includes(term)||id.includes(term));if(match)navigate(match[0]);else{navigate('explore');}}});
})();