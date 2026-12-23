(() => {
const sidebar=document.getElementById('sidebar'),overlay=document.getElementById('overlay'),toggle=document.getElementById('menuToggle');
const labels={dashboard:'Dashboard',explore:'Explore Projects',trust:'Trust Intelligence',risk:'Risk Analysis',tokenomics:'Tokenomics',security:'Security & Audit',research:'Research',academy:'Alpha Academy',insights:'News & Insights',settings:'Settings',about:'About AhplaX'};
const pages=[...document.querySelectorAll('.page')],links=[...document.querySelectorAll('[data-page]')];
function closeMenu(){sidebar.classList.remove('open');overlay.classList.remove('show')}
function go(id){if(!labels[id])return;pages.forEach(p=>p.classList.toggle('active',p.id===id));links.forEach(a=>a.classList.toggle('active',a.dataset.page===id));history.replaceState(null,'','#'+id);closeMenu();window.scrollTo({top:0,behavior:'smooth'})}
links.forEach(a=>a.addEventListener('click',e=>{e.preventDefault();go(a.dataset.page)}));
toggle.addEventListener('click',()=>{sidebar.classList.toggle('open');overlay.classList.toggle('show')});
overlay.addEventListener('click',closeMenu);
document.getElementById('moreButton').addEventListener('click',()=>{sidebar.classList.add('open');overlay.classList.add('show')});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeMenu()});
const hash=location.hash.slice(1);if(labels[hash])go(hash);
function search(v){const q=v.trim().toLowerCase();if(!q)return;const match=Object.entries(labels).find(([id,label])=>id.includes(q)||label.toLowerCase().includes(q));go(match?match[0]:'explore')}
document.getElementById('searchInput').addEventListener('keydown',e=>{if(e.key==='Enter')search(e.target.value)});
document.getElementById('mobileSearch').addEventListener('keydown',e=>{if(e.key==='Enter')search(e.target.value)});
})();