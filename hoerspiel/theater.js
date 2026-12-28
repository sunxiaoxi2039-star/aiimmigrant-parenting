(()=>{
const $=id=>document.getElementById(id)
const players=Array.from(document.querySelectorAll('audio'))
players.forEach(a=>a.addEventListener('play',()=>{
 if(a.id!=='sound'&&!$('buehne').hidden)$('switch').click()
 const card=a.closest('.playcard')
 if(card&&'mediaSession' in navigator){try{
  navigator.mediaSession.metadata=new MediaMetadata({title:card.querySelector('h2').textContent,artist:'Grimms Märchenbühne',artwork:[{src:card.querySelector('img').src,type:'image/webp'}]})
  for(const name of ['play','pause','previoustrack','nexttrack','seekbackward','seekforward','seekto','stop'])navigator.mediaSession.setActionHandler(name,null)
 }catch{}}
 for(const b of players)if(a!==b&&!b.paused)b.pause()
}))
for(const id of ['device','family'])$(id).addEventListener('click',()=>players.forEach(a=>{if(a.id!=='sound')a.pause()}),true)
document.querySelectorAll('.playcard').forEach((el,j)=>{
 const p=el.querySelector('audio'),txt=el.querySelector('.scene-name'),buttons=Array.from(el.querySelectorAll('button')),key='grimms-position-v1-'+j
 let resume=0,stamp=0
 try{resume=Number(localStorage.getItem(key))}catch{}
 if(resume>5&&resume<1796){const seek=()=>{if(p.currentTime<1)p.currentTime=resume};if(p.readyState)seek();else p.addEventListener('loadedmetadata',seek,{once:true})}
 function mark(){const which=buttons.filter(b=>Number(b.dataset.seek)<=p.currentTime).length;txt.textContent='Szene '+Math.max(1,which)+' / 10';buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===which-1)))}
 function save(){try{localStorage.setItem(key,String(p.ended?0:p.currentTime))}catch{}}
 p.addEventListener('timeupdate',()=>{mark();if(!p.paused&&Math.abs(p.currentTime-stamp)>3){stamp=p.currentTime;save()}})
 p.addEventListener('pause',save);p.addEventListener('ended',save)
 buttons.forEach(b=>b.onclick=()=>{const t=Number(b.dataset.seek);resume=0;function seek(){p.currentTime=t;mark()}if(p.readyState)seek();else p.addEventListener('loadedmetadata',seek,{once:true});p.play().catch(()=>{txt.textContent='Bitte auf Play tippen.'})})
 mark()
})
})()
