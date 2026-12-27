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
document.querySelectorAll('[data-request]').forEach(b=>{
  b.onclick=()=>{
    form.reset()
    document.getElementById('request-zone').textContent='('+scheduleView.zoneLabel()+')'
    form.elements.lesson.selectedIndex=Number(b.dataset.request)
    fallback.hidden=true
    response.textContent='Send your request to Dojun to confirm the time.'
    dialog.showModal()
  }
})
dialog.querySelector('.close').onclick=()=>dialog.close()
dialog.querySelector('a[href="#schedule"]').onclick=()=>{
  dialog.close()
  if(location.hash==='#schedule')window.scrollTo(0,0)
}
form.oninput=()=>{
  response.textContent='Send your request to Dojun to confirm the time.'
  fallback.hidden=true
}
form.elements.shareRequest.hidden=!navigator.share
form.onsubmit=async e=>{
  e.preventDefault()
  const when=scheduleView.requestTime(form.elements.when.value)
  if(when.error){response.textContent=when.error;form.elements.when.focus();return}
  const request='Hi Dojun, I’d like to request a lesson.\n'+form.elements.lesson.value+'\nPreferred time: '+when.text+'\nIs this time available?'
  fallback.value=request
  if(e.submitter===form.elements.shareRequest){
    try{
      await navigator.share({text:request})
      response.textContent='Please wait for Dojun to confirm the time.'
      return
    }catch(error){
      if(error.name==='AbortError')return
      response.textContent='Sharing is unavailable. Copy the message below.'
      fallback.hidden=false
      return
    }
  }
  try{
    await navigator.clipboard.writeText(request)
    response.textContent='Copied. Send this to Dojun to check availability. Your time is not reserved yet.'
  }catch{
    fallback.hidden=false
    fallback.select()
    response.textContent='Copy the message below and send it to Dojun.'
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
