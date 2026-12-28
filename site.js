const views = [...document.querySelectorAll('[data-view]')]
const dialog = document.querySelector('dialog')
const form = dialog.querySelector('form')
const response = form.querySelector('.response')
const fallback = form.querySelector('textarea')
const message = document.querySelector('output')
let hideTimer
function announce(text){
  clearTimeout(hideTimer)
  message.textContent=text
  hideTimer=setTimeout(()=>message.textContent='',4000)
}
function show(event){
  const hash=location.hash.slice(1)
  const name=['pricing','lessons'].includes(hash)?'conversation':hash
  const view=views.find(v=>v.dataset.view===name)||views[0]
  views.forEach(v=>v.hidden=v!==view)
  if(view.dataset.view==='schedule')scheduleView.render()
  document.querySelector('footer nav').hidden=view===views[0]
  document.querySelectorAll('nav a').forEach(a=>{
    const current=a.hash==='#'+view.dataset.view
    if(current)a.setAttribute('aria-current','page')
    else a.removeAttribute('aria-current')
    if(a.closest('footer'))a.hidden=current
  })
  const heading=view.querySelector('h1')
  document.title=view===views[0]?'Korean with Dojun':heading.textContent+' | Korean with Dojun'
  message.textContent=''
  if(event){
    dialog.close()
    heading.tabIndex=-1
    heading.focus({preventScroll:true})
  }
  window.scrollTo(0,0)
}
window.addEventListener('hashchange',show)
show()
const clip=document.getElementById('lesson-video')
const player=clip.closest('.class-film')
const start=player.querySelector('.film-start')
const bar=player.querySelector('.film-bar')
const toggle=bar.querySelector('.film-toggle')
const sound=bar.querySelector('.film-sound')
const full=bar.querySelector('.film-full')
const seek=bar.querySelector('input')
const clockLabel=bar.querySelector('.film-time')
const offer=player.querySelector('.film-book')
const problem=player.querySelector('.film-error')
// Mirror the burned-in lines at a legible size on small screens.
const lines=player.querySelector('.mobile-lines')
const subtitles=[
  [0,'우리가 오늘 색에 대해서 얘기해 봐요','Today, let’s talk about colors.'],
  [103,'하얀 신발은','White shoes'],
  [169,'그냥 빼요, ‘색’','We just drop “saek.”'],
  [234,'피자랑 파스타 중에','Between pizza and pasta,'],
  [319,'뭐 더 좋아해요?','which one do you like more?'],
  [375,'틀려도 괜찮아요','It’s okay to be wrong.'],
  [431,'맞아요, 바람. 정답!','Right, wind. Correct!'],
  [497,'알겠어요. 그러면은 이때 봐요.','Got it. So, see you then!'],
  [591,'','']
]
let lastCaption
function caption(t){
  const cue=subtitles.findLast(line=>line[0]<=Math.round(t*30))
  if(!cue||lastCaption===cue)return
  lastCaption=cue
  lines.hidden=!cue[1]
  lines.firstElementChild.textContent=cue[1]
  lines.lastElementChild.textContent=cue[2]
}
const stamp=t=>'0:'+String(Math.floor(t)).padStart(2,'0')
function reflectPlayback(){
  const pos=clip.currentTime
  caption(pos)
  const end=clip.duration||22.2
  const playing=!clip.paused&&!clip.ended
  player.classList.toggle('playing',playing)
  toggle.setAttribute('aria-label',playing?'Pause preview':clip.ended?'Replay preview':'Play preview')
  sound.setAttribute('aria-label',clip.muted?'Unmute':'Mute')
  player.classList.toggle('quiet',clip.muted)
  seek.max=end
  seek.value=pos
  seek.setAttribute('aria-valuetext',stamp(pos)+' of '+stamp(end))
  clockLabel.textContent=stamp(pos)+' / '+stamp(end)
  if(clip.ended)offer.hidden=false
  if(playing||pos>0)start.hidden=true
}
async function playOrPause(){
  if(!clip.paused){ clip.pause(); return }
  if(clip.ended)clip.currentTime=0
  problem.hidden=true
  try{await clip.play()}catch(error){if(error.name!=='AbortError')problem.hidden=false}
}
clip.controls=false
bar.hidden=false
start.hidden=false
start.onclick=()=>{toggle.focus({preventScroll:true});playOrPause()}
toggle.onclick=playOrPause
clip.onclick=()=>{if(!clip.controls)playOrPause()}
seek.oninput=()=>{
  if(!clip.readyState)clip.preload='auto'
  clip.currentTime=Number(seek.value)
}
sound.onclick=()=>{clip.muted=!clip.muted}
full.hidden=!((document.fullscreenEnabled&&clip.requestFullscreen)||clip.webkitEnterFullscreen)
full.onclick=async()=>{
  try{
    clip.controls=true
    if(document.fullscreenEnabled&&clip.requestFullscreen)await clip.requestFullscreen()
    else clip.webkitEnterFullscreen()
  }catch{clip.controls=false;window.open(clip.currentSrc||clip.src,'_blank','noopener')}
}
document.addEventListener('fullscreenchange',()=>{clip.controls=document.fullscreenElement===clip})
clip.addEventListener('webkitendfullscreen',()=>{clip.controls=false})
clip.addEventListener('error',()=>{problem.hidden=false})
for(const event of ['timeupdate','loadedmetadata','play','pause','ended','volumechange'])clip.addEventListener(event,reflectPlayback)
document.addEventListener('visibilitychange',()=>{if(document.hidden)clip.pause()})
window.addEventListener('hashchange',()=>clip.pause())
dialog.addEventListener('focusin',()=>clip.pause())
reflectPlayback()

const email="dntjr500004@gmail.com"
const emailButton=form.querySelector('.btn')
const tiktok=document.getElementById('tiktok')
const copyEmail=document.getElementById('copy-address')
const preference=form.querySelector('.preference')
const openings=[
  'I’d love to try a free 20-minute Korean chat.',
  'I’d like to book one 50-minute Korean lesson ($30).',
  'I’d like to book four Korean lessons ($110).',
  'I’d love an in-person lesson in Seoul on a weekend.'
]
function updateDraft(){
  const choice=form.elements.lesson.selectedIndex
  const inSeoul=choice===3
  preference.hidden=inSeoul
  const value=!inSeoul&&preference.open?form.elements.when.value:''
  const when=value?scheduleView.requestTime(value,choice===0?20:50):{}
  const greeting='Hi Dojun! '+openings[choice]
  const question=inSeoul?'When and where could we meet?':
    when.text?'Would this time work for you?\n'+when.text:'Could we find a time together?'
  fallback.value=greeting+'\n\n'+question
  fallback.rows=when.text||inSeoul?6:4
  emailButton.disabled=!!when.error
  tiktok.setAttribute('aria-disabled',String(!!when.error))
  response.textContent=when.error||'On TikTok, tap Message and paste the text above.'
  form.elements.when.setAttribute('aria-invalid',String(!!when.error))
  return !when.error
}
document.querySelectorAll('[data-request]').forEach(b=>{
  b.onclick=()=>{
    form.reset()
    preference.open=false
    delete tiktok.dataset.manual
    tiktok.firstChild.textContent='Copy & open TikTok '
    document.getElementById('request-zone').textContent='· '+scheduleView.zoneLabel()
    form.elements.lesson.selectedIndex=Number(b.dataset.request)
    updateDraft()
    dialog.showModal()
    dialog.scrollTop=0
  }
})
dialog.querySelector('.close').onclick=()=>dialog.close()
dialog.querySelector('a[href="#schedule"]').onclick=()=>{
  dialog.close()
  if(location.hash==='#schedule')window.scrollTo(0,0)
}
form.oninput=updateDraft
form.onchange=updateDraft
preference.ontoggle=()=>{
  if(!preference.open)form.elements.when.value=''
  updateDraft()
}
tiktok.onclick=async e=>{
  if(!updateDraft()){e.preventDefault();return}
  if(tiktok.dataset.manual)return
  e.preventDefault()
  try{
    await navigator.clipboard.writeText(fallback.value)
    response.textContent='Copied! Tap Message on my profile, paste your request and send it.'
    location.assign(tiktok.href)
  }catch{
    fallback.select()
    tiktok.dataset.manual='true'
    tiktok.firstChild.textContent='Open TikTok '
    response.textContent='Copy the selected text first, then open TikTok and paste it into a message.'
  }
}
function emailDraft(){
  const subject=form.elements.lesson.value+' with Dojun'
  return 'mailto:'+email+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(fallback.value)
}
form.onsubmit=e=>{
  e.preventDefault()
  if(!updateDraft())return
  location.href=emailDraft()
  response.textContent='If your email app didn’t open, copy my address and the message above.'
}
copyEmail.onclick=async()=>{
  try{
    await navigator.clipboard.writeText(email)
    response.textContent='Email address copied.'
  }catch{
    const range=document.createRange()
    range.selectNodeContents(copyEmail.previousSibling)
    const selection=window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    response.textContent='Copy the selected address to email me.'
  }
}


document.querySelector('#share').onclick=async()=>{
  const url='https://dojunkorean.github.io/'+location.hash
  try{
    if(navigator.share) return await navigator.share({title:document.title,url})
    await navigator.clipboard.writeText(url)
    announce('Link copied')
  } catch(e) {
    if(e.name!=='AbortError') announce(url)
  }
}
document.querySelectorAll('details[name=method]').forEach(el=>{
  el.addEventListener('toggle',()=>{
    if(!el.open) return
    document.querySelectorAll('details[name=method][open]').forEach(other=>{
      if(other!==el)other.open=false
    })
    if(el.getBoundingClientRect().top<0) el.scrollIntoView({block:'start'})
  })
})
document.querySelectorAll('.cp').forEach(button=>{
  button.setAttribute('aria-live','polite')
  button.onclick=async()=>{
    try{
      await navigator.clipboard.writeText(button.dataset.copy)
      button.textContent='Copied!'
    }catch{
      const code=button.parentElement.querySelector('code')
      const range=document.createRange()
      range.selectNodeContents(code)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      button.textContent='Selected'
    }
    setTimeout(()=>button.textContent='Copy',2200)
  }
})
