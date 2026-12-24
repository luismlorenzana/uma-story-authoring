import {index,D,h} from './views.js'
import {prepareReader,homeView,campaignView,journeyView,charactersView,lifeView,shipView,combatView,loreView,readView,libraryView,searchView,reviewView,relationshipMapView} from './reader.js'

const app=document.getElementById('app')
let loadedAt=0
async function load(){
 const response=await fetch('./api/state',{cache:'no-store'}),data=await response.json()
 if(!response.ok||!data.pack)throw Error(data.error??('HTTP '+response.status))
 index(data);prepareReader();loadedAt=Date.now()
 const errors=data.findings.filter(f=>f.level==='error').length
 document.getElementById('pack').textContent=errors?(errors+' story errors'):'Story checks pass'
}
async function saveReview(input){const r=await fetch('./api/reviews',{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify(input)}),data=await r.json();if(!r.ok)throw Error(data.error??('HTTP '+r.status));D.data.reviews=data}
function route(){
 let [head='',a,b]=location.hash.replace(/^#\/?/,'').split('/').map(decodeURIComponent)
 const alias={story:'library',chapters:'library',profile:'characters',profiles:'characters',cast:'characters',ranker:'characters',ties:'relationships',checks:'review',worlds:'lore',w:'world',ch:'read',play:'read',foes:'characters',sprites:'characters',notes:'lore',format:'review'}
 const original=head;head=alias[head]??head
 const active=({journey:'campaign',read:'library',bibles:'lore',world:'lore',opening:'campaign',reveal:'lore'})[head]??head
 if(original==='checks')a='checks'
 if(original==='worlds')a='worlds'
 if(original==='foes'&&b)a=b
 for(const nav of document.querySelectorAll('[data-nav]')){const on=nav.dataset.nav===active;nav.classList.toggle('on',on);if(on)nav.setAttribute('aria-current','page');else nav.removeAttribute('aria-current')}
 document.body.classList.remove('navigation-open')
 document.getElementById('nav-toggle').setAttribute('aria-expanded','false')
 let view
 try{
  if(head==='campaign')view=campaignView(a)
  else if(head==='tier-one')view=a?journeyView(a,saveReview):campaignView('T1')
  else if(head==='journey')view=journeyView(a,saveReview)
  else if(head==='characters')view=charactersView(a,saveReview)
  else if(head==='life')view=lifeView(a,b,saveReview)
  else if(head==='relationships')view=relationshipMapView()
  else if(head==='ship')view=shipView(a)
  else if(head==='combat')view=combatView(a,b,saveReview)
  else if(head==='lore')view=loreView(a,b,saveReview)
  else if(head==='world')view=loreView('world',a,saveReview)
  else if(head==='factions'){const f=D.data.campaign?.outline?.factions?.[a];view=loreView(f?'world':'worlds',f?.previewPort,saveReview)}
  else if(head==='bibles')view=loreView(a?'bible':'bibles',a,saveReview)
  else if(head==='opening')view=readView('first-watch',null,saveReview)
  else if(head==='reveal')view=loreView('bible','palinode',saveReview)
  else if(head==='log'||head==='calls')view=loreView(a?(head==='log'?'files':'calls'):'records',a,saveReview)
  else if(head==='read')view=readView(a,b,saveReview)
  else if(head==='library')view=libraryView()
  else if(head==='search')view=searchView(a)
  else if(head==='review')view=reviewView(a,saveReview)
  else view=homeView()
 }catch(error){console.error(error);view=h('div',{class:'error-box'},h('h1',{text:'This view could not open'}),h('p',{text:error.message}),h('a',{href:'#/library',text:'Open the full script library'}))}
 app.replaceChildren(view);window.scrollTo({top:0});app.focus({preventScroll:true})
}
document.getElementById('global-search').addEventListener('submit',e=>{e.preventDefault();const input=document.getElementById('story-search');if(input.value.trim())location.hash='#/search/'+encodeURIComponent(input.value.trim())})
document.getElementById('nav-toggle').addEventListener('click',()=>{const open=document.body.classList.toggle('navigation-open');document.getElementById('nav-toggle').setAttribute('aria-expanded',String(open))})
document.addEventListener('keydown',e=>{if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName)){e.preventDefault();document.getElementById('story-search').focus()}if(e.key==='Escape'){document.body.classList.remove('navigation-open');document.getElementById('nav-toggle').setAttribute('aria-expanded','false')}})
window.addEventListener('hashchange',route)
document.addEventListener('visibilitychange',async()=>{if(document.visibilityState!=='visible'||Date.now()-loadedAt<2000||app.querySelector('.review:focus-within')||app.querySelector('input:focus,select:focus,textarea:focus'))return;try{await load();route()}catch{}})
load().then(route).catch(error=>app.replaceChildren(h('div',{class:'error-box'},h('h1',{text:'The story could not load'}),h('p',{text:error.message}))))
