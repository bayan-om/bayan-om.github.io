// Only a browser-generated prompt can request installation.
(()=>{
 let promptEvent,installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
 const sync=()=>{document.querySelectorAll('[data-add-bayan]').forEach(el=>{el.hidden=installed;el.textContent=promptEvent?'تثبيت بَيان':'إضافة بَيان للشاشة الرئيسية'})}
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;sync()})
 window.addEventListener('appinstalled',()=>{installed=true;promptEvent=null;sync()})
 document.addEventListener('click',async e=>{
  if(!e.target.closest('[data-add-bayan]'))return
  if(promptEvent){
    const active=promptEvent;promptEvent=null
    try{await active.prompt();await active.userChoice;sync();return}catch{sync()}
  }
  const sheet=document.createElement('dialog')
  sheet.dir='rtl';sheet.className='addSheet';sheet.setAttribute('aria-labelledby','addTitle')
  sheet.innerHTML='<img src="mark.svg" width="64" height="64" alt=""><h2 id="addTitle">أضف بَيان إلى جهازك</h2><p>على آيفون أو آيباد، افتح الموقع في Safari، واختر المشاركة ثم «إضافة إلى الشاشة الرئيسية» و«فتح كتطبيق ويب» إن ظهر.</p><p>على أندرويد، اختر من قائمة المتصفح «إضافة إلى الشاشة الرئيسية» أو «تثبيت التطبيق».</p><p>على الحاسوب، ابحث عن رمز التثبيت في شريط العنوان أو خيار تثبيت الموقع في قائمة المتصفح. يختلف توفره حسب المتصفح ووضع التصفح.</p><form method="dialog"><button class="primary">إغلاق</button></form>'
  document.body.append(sheet);sheet.onclose=()=>sheet.remove();sheet.showModal()
 })
 const boot=()=>{
  sync(); new MutationObserver(sync).observe(document.querySelector('main'),{childList:true})
  if('serviceWorker' in navigator && location.protocol!=='file:'){
    navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(()=>{const live=document.getElementById('live');if(live)live.textContent='تعذّر تجهيز النسخة دون اتصال. يمكن متابعة الاستخدام المتصل.'})
  }
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot()
})()
