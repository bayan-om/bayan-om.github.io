;
// ---- listening.js ----
// The picker never uploads a file. Discard the FileList immediately, including
// the displayed name, and release each temporary URL when its panel closes.
const HumanReading = (() => {
  const tracks = new Map(), active = new Map()
  const isAudio = file => file.type.startsWith('audio/') ||
    (!file.type && /\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(file.name))
  const failure = 'تعذّر تشغيل الملف هنا. جرّب تسجيلًا بصيغة أخرى أو شغّله في مشغّل الجهاز وتابع النص.'
  function release(player) {
    if (!active.has(player)) return
    player.onended = player.onplay = player.onerror = null
    player.pause()
    player.removeAttribute('src')
    player.load()
    player.hidden = true
    if (active.get(player).startsWith('blob:')) URL.revokeObjectURL(active.get(player))
    active.delete(player)
  }
  function attach(player, file, status) {
    release(player)
    const url = typeof file === 'string' ? file : URL.createObjectURL(file)
    active.set(player, url)
    player.onplay = () => solo(player)
    player.onerror = () => {
      if (active.get(player) === url && player.error) status.textContent = url.startsWith('blob:') ? failure : 'تعذّر تشغيل التسجيل المرفق. تابع النص مع قارئ حيّ أو اختر تسجيلًا بشريًا من جهازك.'
    }
    player.hidden = false
    player.src = url
  }
  function clip(input, remove = false) {
    const section = input.closest('.humanClip')
    const player = section.querySelector('audio'), status = section.querySelector('[role="status"]')
    const file = remove ? null : input.files[0]
    if (!file && !remove) return
    section.querySelector('input').value = ''
    release(player)
    section.querySelector('.clearClip').hidden = true
    if (remove) {
      status.textContent = 'أُزيل التسجيل من المشغّل. يمكنك متابعة القراءة الحيّة.'
      section.querySelector('input').focus()
      return
    }
    if (!isAudio(file)) {
      status.textContent = 'اختر ملفًا صوتيًا لقراءة بشرية.'
      return
    }
    attach(player, file, status)
    section.querySelector('.clearClip').hidden = false
    status.textContent = 'اضغط تشغيل للاستماع إلى التسجيل الذي اخترته.'
  }
  function clear() {
    for (const player of active.keys()) release(player)
    tracks.clear()
  }
  function showVerse(n, play = false) {
    const player = $('#verseAudio'), status = $('#speechStatus')
    if (!player || !V[n - 1]) return
    i = n
    release(player)
    $('#verseNumber').textContent = N(n)
    $('#speechText').innerHTML = verse(n)
    $('#verseFileLabel').textContent = 'اختر تسجيلًا بشريًا للبيت ' + N(n)
    $('#verseCount').textContent = 'تسجيلاتك المحلية · ' + N(tracks.size) + ' من ' + N(V.length)
    $('#removeVerse').disabled = !tracks.has(n)
    $('#removeAll').disabled = !tracks.size
    for (const el of $$('#verseReader [data-verse]')) {
      const k = +el.dataset.verse
      el.classList.toggle('selected', k === n)
      el.setAttribute('aria-pressed', String(k === n))
      el.textContent = 'البيت ' + N(k) + (tracks.has(k) ? ' · من جهازي' : '')
    }
    const local = tracks.has(n)
    $('#verseSource').textContent = local ? 'تسجيل من جهازك' : 'قراءة مسجّلة · صوت آلي'
    status.textContent = 'تسجيل البيت ' + N(n) + (play ? '' : ' · اضغط تشغيل للاستماع.')
    player.setAttribute('aria-label', 'تسجيل البيت ' + N(n))
    attach(player, local ? tracks.get(n) : 'voice/' + n + '.mp3', status)
    speed()
    player.onended = () => {
      if ($('#verseLoop').checked) {
        player.currentTime = 0
        startPlayer(player, status)
      } else if ($('#verseNext').checked && n < V.length) {
        showVerse(n + 1, true)
      } else status.textContent = 'انتهت قراءة البيت ' + N(n) + '.'
    }
    if (play) startPlayer(player, status)
  }
  function speed() {
    const player = $('#verseAudio')
    player.defaultPlaybackRate = player.playbackRate = +$('#verseRate').value
  }
  function startPlayer(player, status) {
    const url = active.get(player)
    player.play().catch(err => {
      if (url !== active.get(player)) return
      status.textContent = err.name === 'NotAllowedError' ? 'اضغط تشغيل لمتابعة الاستماع.' : failure
    })
  }
  function add(input, many = false) {
    const files = Array.from(input.files)
    input.value = ''
    if (!files.length) return
    const chosen = new Map(), duplicate = new Set()
    for (const file of files) {
      if (!isAudio(file)) continue
      const name = file.name.replace(/[٠-٩]/g, c => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)))
      const match = name.match(/^(\d+)\.[^.]+$/)
      const k = many ? (match && +match[1]) : i
      if (!k || k > V.length) continue
      if (chosen.has(k)) duplicate.add(k)
      chosen.set(k, file)
    }
    for (const k of duplicate) chosen.delete(k)
    for (const [k, file] of chosen) tracks.set(k, file)
    if (chosen.size) showVerse(chosen.has(i) ? i : Math.min(...chosen.keys()))
    if (files.length > chosen.size) $('#speechStatus').textContent =
      'أُضيف ' + N(chosen.size) + ' من ' + N(files.length) +
      '. اختر تسجيلات صوتية، وللمجموعة سمِّ كلّ ملف برقم بيت مختلف من ١ إلى ١٩.'
  }
  function remove(all) {
    if (all) tracks.clear()
    else tracks.delete(i)
    showVerse(i)
  }
  function solo(player) {
    for (const other of document.querySelectorAll('audio')) if (other !== player) other.pause()
  }
  function readRate(select) {
    const player = $('#speechAudio')
    player.defaultPlaybackRate = player.playbackRate = +select.value
  }
  function missing() {
    const status = $('#speechStatus')
    if (status) status.textContent = 'تعذّر تشغيل التسجيل المرفق. تابع النص مع قارئ حيّ أو اختر تسجيلًا بشريًا من جهازك.'
  }
  return { clear, clip, showVerse, add, speed, remove, solo, readRate, missing }
})()
window.clearHumanReadings = HumanReading.clear
window.addEventListener('pagehide', HumanReading.clear)

function humanClip(label) {
  return '<section class="humanClip noprint box"><label>' + esc(label) +
    '<input type="file" accept="audio/*" style="display:block;width:100%;min-width:0" onchange="HumanReading.clip(this)"></label>' +
    '<p role="status">اختر تسجيلًا بشريًا من جهازك إن توفر. يبقى الملف على الجهاز ويُفصل عند مغادرة النشاط.</p>' +
    '<audio hidden controls preload="metadata" aria-label="' + esc(label) + '" style="width:100%"></audio>' +
    '<button type="button" hidden class="clearClip" onclick="HumanReading.clip(this,true)">إزالة من المشغّل</button></section>'
}
function speakPanel(s) {
  const note = course.id === 'f2-223' && s.includes('بعد خروجه') ?
    '<p><strong>تنبيه على الملخّص المسموع</strong> عبارة «بعد خروجه» استنتاج. في المفيد، الفصل الثاني، ص ٢٢٣، يرد النداء بالكنية بعد ردّ الأخطل على القسّ.</p>' : ''
  return '<h3>قراءة مسجّلة · صوت آلي</h3>' + box('<span id="speechText">' + esc(s) + '</span>') + note +
    '<div class="noprint"><audio id="speechAudio" aria-label="استمع إلى التسجيل المرفق" controls preload="metadata" style="width:100%" src="intro/' +
    esc(course.id) + '.mp3" onplay="HumanReading.solo(this)" onerror="HumanReading.missing()"></audio>' +
    '<p id="speechStatus" role="status">اضغط تشغيل للاستماع. راجع نطق الكلمات مع المعلّم.</p>' +
    '<div class="actions"><label>السرعة <select id="readingRate" onchange="HumanReading.readRate(this)">' +
    [0.75,1,1.25].map(x=>'<option value="'+x+'"'+(x===1?' selected':'')+'>'+N(x)+'×</option>').join('') +
    '</select></label><label><input type="checkbox" id="readingLoop" onchange="document.getElementById(\'speechAudio\').loop=this.checked"> كرّر القراءة</label></div></div>' +
    '<h3>قراءة حيّة</h3><p>ليقرأ أحدكما الفقرة ويحدّد الآخر الفكرة الأهمّ مما سمع. تبادلا الدورين وجرّبا وقفة مختلفة عند اكتمال المعنى.</p>' +
    D('استمع إلى قارئ من تسجيلاتك', humanClip('اختر تسجيلًا بشريًا للفقرة'))
}

;
// ---- review.js ----
// Historical examples are linked to their own paper, never attributed to this lesson.
function standardsPanel() {
  const skill = isPoem ? 'الأدب والنصوص' : course.cat
  const fields = {
    المطالعة:
      'في نموذج المطالعة ١٣ درجة. اختر نصًّا تقريريًا خارجيًا في حدود ٤٥٠ إلى ٥٠٠ كلمة وميّز بين استخراج الأفكار وتحليلها وإبداء الرأي.',
    النحو: 'النحو والصرف معًا ٢٥ درجة. افصل بين الاستخراج والإعراب والضبط والتطبيق على نصّ خارجي أو من صياغة المعلم.',
    الصرف: 'النحو والصرف معًا ٢٥ درجة. استخدم سياقًا خارجيًا أو من صياغة المعلم لاختبار التحويل والتصريف والتعليل.',
    البلاغة: 'للبلاغة ١٢ درجة. ترد التطبيقات على شواهد خارجية، ثلاث درجات موضوعية وتسع مقالية.',
    'الأدب والنصوص': 'للأدب والنصوص ٢٠ درجة على نصّين من خارج الكتاب يمثلان ظاهرتين مختلفتين. لكلّ نصّ درجة موضوعية وتسع درجات مقالية.',
  }
  return (
    shortPaper() + practiceTools() + '<div class="noprint">' +
    D(
      'مرجع التقويم وأمثلة سابقة',
      examSubjectNote() + '<p>تخصّ مواصفات ص ٤٤–٤٧ العام ٢٠٢٥/٢٠٢٦. تحقّق من التعميم الساري قبل بناء ورقة نهائية. ' +
        (fields[skill] || 'لا نفترض لهذا النشاط وزنًا امتحانيًا مستقلًّا من الجدول.') +
        '</p>' +
        '<p>النماذج المولّدة هنا تدريب على الدرس. تختلف شروط الشواهد بحسب الفرع. يجوز للمعلم صياغة نص النحو والصرف. راجعي شروط كل فرع.</p>' +
        '<a target="_blank" rel="noopener noreferrer" href="https://home.moe.gov.om/images/library/file/Book863887.pdf#page=45">مواصفة النهائي في وثيقة التقويم</a>' +
        '<p>في <a target="_blank" rel="noopener noreferrer" href="https://home.moe.gov.om/images/library/file/book-1796550508-9997.pdf#page=26">الوثيقة العامة للتقويم ص ٢٦</a> للغة العربية في الصف الثاني عشر ٣٠٪ للتقويم المستمر و٧٠٪ للنهائي. لا يحدّد هذا التقسيم توزيع الفروع في الورقة الحالية.</p>' +
        '<p>للاختبارات القصيرة راجع <a target="_blank" rel="noopener noreferrer" href="https://home.moe.gov.om/images/library/file/Book905666.pdf#page=4">ضوابط الملحق ص ٤</a>. صُغ أسئلة جديدة للطلبة، ولا تنقل بنود نماذج الملحق إلى الاختبار.</p>' +
        historicalExamples() + '<h3>دبلوم التعليم العام • الدور الأول ٢٠٢٣/٢٠٢٤</h3>' +
        [
          'ورد في البند ٦ طلب ترتيب أربع مراحل. قارن تنظيم الوقائع بالعلاقات السببية في الدرس.',
          'تطلّب البند ١٣ تحليل صورة من رثاء خولة. ميّز بين تسمية الصورة وشرحها. يختلف الشاهد عن قصيدة الجدّة.',
        ]
          .map(
            (v, i) =>
              '<p>' +
              v +
              '</p><a rel="noopener noreferrer" target="_blank" href="https://home.moe.gov.om/files/zawity/zw-g12-2324-s1-87500930.pdf#page=' +
              (7 + i) +
              '">الورقة الأصلية · السؤال ' +
              N(i ? 13 : 6) +
              '</a>' +
              D(
                'مرجع التصحيح',
                '<a rel="noopener noreferrer" target="_blank" href="https://home.moe.gov.om/files/zawity/zw-g12-2324-s1-aaf7a09a.pdf#page=' +
                  (3 + i) +
                  '">افتح مفتاح الوزارة</a>',
              ),
          )
          .join(''),
    ) +
    '</div>'
  )
}
function reviewPanel() {
  if (classroom) return ''
  const owner = isPoem ? state : work
  const record = owner.teacherReview || {}
  return (
    '<div class="noprint private">' + sourceGuidePanel() +
    D(
      'سجلّ مراجعة المعلمة',
      '<p>قائمة تدقيق خاصة بهذه الطبعة. لا تمنح أي علامة هنا اعتمادًا رسميًا.</p>' +
        [
          'قارنت الشواهد ومواضعها بالكتاب المقرّر.',
          'راجعت المصطلحات والضبط والتحليل.',
          'جرّبت الأسئلة وراجعت الإجابات البديلة وسُلّم التقدير.',
          'استمعت إلى القراءة وراجعت المخارج والوقف.',
        ]
          .map(
            (v, i) =>
              '<label><input type="checkbox" onchange="recordReview(' +
              i +
              ',this.checked)" ' +
              (record[i] === true ? 'checked' : '') +
              '> ' +
              v +
              '</label>',
          )
          .join('') +
        '<label>مسائل تحتاج مراجعة أخرى<textarea rows="3" oninput="recordReview(4,this.value)">' +
        esc(record[4]) +
        '</textarea></label><small id="reviewTime">' +
        esc(record.date || 'لم تُسجّل مراجعة محلية بعد.') +
        '</small>',
    ) +
    '</div>'
  )
}
function recordReview(i, v) {
  if (classroom) return
  const owner = isPoem ? state : work
  const record = (owner.teacherReview ??= {})
  record[i] = v
  record.date = 'آخر تعديل ' + new Date().toLocaleString('ar-OM')
  $('#reviewTime').textContent = record.date
  if (isPoem) save()
  else persist()
}

// The numbers are for paper-based short tests only (the 2026 subject document, p.20).
const paperBlueprints = [
 [['المطالعة',4,'نص خارجي من ١٥٠ إلى ٢٠٠ كلمة بخطّ حجمه ١٦. افصلي بين فهم المفردة وتحليل العلاقة وإبداء الرأي.'],
  ['الأدب والنصوص',2,'نص خارجي من ٥ إلى ٨ أبيات عمودية، أو ٨ إلى ١٢ سطرًا من الشعر الحرّ، أو ٥٠ إلى ٨٠ كلمة سردية.'],
  ['النحو والصرف',2,'نص خارجي أو من صياغة المعلمة من ٥٠ إلى ٧٠ كلمة. أدرجي إعرابًا أو استخراجًا وراجعي صلة السؤال بالدرس.'],
  ['العروض',2,'اختاري شاهدًا شعريًا خارجيًا واختبري قضية عروضية درستها المجموعة.']],
 [['الأدب والنصوص',3,'نص خارجي من ٥ إلى ٨ أبيات عمودية، أو ٨ إلى ١٢ سطرًا من الشعر الحرّ، أو ٥٠ إلى ٨٠ كلمة سردية.'],
  ['النحو والصرف',2,'اختاري فقرة خارجية أو من صياغتك من ٥٠ إلى ٧٠ كلمة تعالج ظواهر مدروسة، مع إعراب أو استخراج.'],
  ['البلاغة',3,'اختاري نصًّا خارجيًّا من ٣ إلى ٦ أبيات، أو نصًّا سرديًّا من ٣٠ إلى ٥٠ كلمة. اربطي التعيين بأثره.'],
  ['حفظ النصوص',2,'تحقّقي من النص المقرّر وحدود الحفظ وفق خطة المدرسة.']]
]
function shortPaper(){
 if(classroom)return ''
 return '<div class="private noprint">'+D('فحص توزيع الاختبار القصير',
   '<p>للصف الثاني عشر اختباران ورقيان في المدرسة، لكلّ منهما حصّة وعشر درجات. أدخلي مجموع درجات أسئلتك في كل فرع لمقارنة الورقة بالجدول.</p>'+
   '<label>الورقة <select id="shortTest" onchange="showWeights(this.selectedIndex)"><option>الاختبار الأوّل</option><option>الاختبار الثاني</option></select></label>'+
   '<div id="shortFields">'+weightInputs(0)+'</div><p id="shortStatus" role="status">أدخلي درجات الفروع الأربعة.</p>'+
   '<p><a target="_blank" rel="noreferrer" href="https://home.moe.gov.om/images/library/file/Book863887.pdf#page=21">وثيقة المادّة، الصفحات ٢٠–٢٢</a> · لا تُستعمَل أسئلة الملحق مع الطلبة. تقتصر المقارنة على مجاميع الفروع. راجعي يدويًا طول النصّ ومعايير كلّ مفردة، وخصّصي درجة كاملة للمفردة الموضوعية وللاستخراج وفق إرشادات الملحق ص٤. استبدلي شواهد الكتاب بنصوص خارجية حيث تطلب الوثيقة ذلك.</p>')+'</div>'
}
function weightInputs(k){
 return (k===1?'<p>يخصّص جدول ص٢٠ للبلاغة ثلاث درجات، بينما يظهر في عنوان البلاغة في <a target="_blank" rel="noreferrer" href="https://home.moe.gov.om/images/library/file/Book905666.pdf#page=85">الملحق ص٨٥</a> درجتان. كما يورد المفتاح «جاء» في ١٣ أ دون ورودها في بدائل <a target="_blank" rel="noreferrer" href="https://home.moe.gov.om/images/library/file/Book905666.pdf#page=83">ص ٨٣</a>. راجعي المشرف قبل اعتماد الورقة أو المفتاح.</p>':'')+
 paperBlueprints[k].map(([branch,max,note])=>'<div class="box"><label>'+branch+' · المستهدف '+N(max)+'<input type="number" min="0" max="10" step="0.5" inputmode="decimal" oninput="checkWeights()" aria-label="درجات '+branch+'"></label><small>'+note+'</small></div>').join('')
}
function showWeights(k){
 $('#shortFields').innerHTML=weightInputs(k)
 checkWeights()
}
function checkWeights(){
 const values=$$('#shortFields input'),plan=paperBlueprints[$('#shortTest').selectedIndex]
 let sum=0,details=[]
 for (const [j,x] of values.entries()){
  const [name,goal]=plan[j]
  if(x.value===''||!x.validity.valid){details.push('أدخلي درجة صحيحة لفرع '+name);continue}
  sum+=x.valueAsNumber
  const diff=goal-x.valueAsNumber
  if(diff)details.push(name+(diff>0?' يحتاج إلى زيادة ':' يحتاج إلى خفض ')+N(Math.abs(diff)))
 }
 $('#shortStatus').textContent=(values.some(x=>x.value===''||!x.validity.valid)?'المجموع الجزئي ':'المجموع ')+N(sum)+' من ١٠ · '+(details.length?details.join('، '):'تطابق توزيع الدرجات مع جدول ص٢٠. تبقى صياغة الأسئلة ومفاتيحها للمراجعة.')
}
function historicalExamples(){
 if(classroom)return ''
 const link='https://home.moe.gov.om/files/zawity/zw-g12-2526-s1-e3a8764e.pdf#page='
 return '<h3>دبلوم التعليم العام · الفصل الأول ٢٠٢٥/٢٠٢٦</h3>'+
 [['المطالعة','فرّقي بين تحديد العلاقة واستخراج لفظ من سياق جديد. وفي إبداء الرأي راعي حجّة الطالب.',4,19],
 ['الأدب والنصوص','اطلبي من الطالب شرح الصورة وبيان أثرها في سياقها. راجعي تصحيح البند ١١.',7,21],
 ['النحو والصرف','في البند ٢٢ يُمنح نصف الدرجة للموقع الصحيح، والنصف الآخر للعلامة بشرط صحة الموقع. وفي البند ٢٣ يُستخرج الأسلوب كاملًا.',12,23],
 ['البلاغة','اطلبي تعيين الموضع ثم تعليل أثر ترتيب الألفاظ. راجعي البندين ٣٣ و٣٤.',17,25]].map(([name,note,p,k])=>
 '<p><b>'+name+'</b> · '+note+'</p>'+(p?'<a target="_blank" rel="noreferrer" href="'+link+p+'">موضع التدريب في الورقة</a>':'')+
 D('مفتاح التصحيح · '+name,'<a target="_blank" rel="noreferrer" href="'+link+k+'">افتح موضع التصحيح في ملف الوزارة</a>')).join('')
}



// Consult the guide without mistaking a topic in common for a treatment of this text.
function sourceGuidePanel(){
 if(classroom)return ''
 const r=isPoem?catalog.find(x=>x.id==='m1-16'):course,g=r.guide
 if(!g || !g.type)return ''
 const toArabic=s=>String(s).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])
 const jump=(title,num)=>'<a href="https://ict.moe.gov.om/TeacherBook/PDF/12/cls12_TB_Arabic/cls12_TB_Arabic.pdf#page='+Number(num)+'" target="_blank" rel="noreferrer">'+esc(title)+'</a>'
 return D('دليل المعلّم · '+esc(g.type),
  '<div class="box" id="guideRecord"><strong>'+esc(r.t)+'</strong><p>'+esc(g.evidence)+'</p><p>'+esc(g.limit)+'</p>'+
  (g.mention?'<p>'+jump('قائمة الإثراء ص '+N(g.mention),g.mention+1)+' · '+esc(g.label)+'</p>':'')+
  '<p>'+jump('موضع الصلة ص '+toArabic(g.spans),g.file)+' · صفحة الملف '+N(g.file)+'</p>'+
  '<small>دليل تجريبي، ١٤٤٢هـ / ٢٠٢٠م. تفتح الروابط الملف الرسمي عبر الإنترنت. راجعي الكتاب وخطة العام قبل اعتماد النشاط.</small></div>')
}
const examSubjectWeights={
 'f1-14':5,'f1-33':5,'f1-23':4,'f1-41':4,'f1-48':2,'f1-53':2,'f1-57':3,
 'f1-70':4,'f1-77':2,'f1-86':2,'f1-93':4,
 'f2-124':4,'f2-134':3,'f2-146':3,'f2-155':4,'f2-165':3,'f2-176':3,'f2-181':2,'f2-188':3,
 'f2-200':[4,2],'f2-212':3,'f2-223':3
}
function examSubjectNote(){
 if(isPoem||classroom)return ''
 const v=examSubjectWeights[course.id]
 if(!v)return ''
 const value=Array.isArray(v)?'الأمر ٤ درجات والنهي درجتان':esc(course.t)+' · '+N(v)+' من '+(['f1-70','f1-77','f1-86','f1-93','f2-212','f2-223'].includes(course.id)?'١٢ في البلاغة':'٢٥ في النحو والصرف')
 return '<div id="subjectWeight" class="box"><strong>النهائي ٢٠٢٥/٢٠٢٦ · الفصل '+(course.book==='f1'?'الأول':'الثاني')+'</strong><p>'+value+'</p><a href="https://home.moe.gov.om/images/library/file/Book863887.pdf#page=48" target="_blank" rel="noreferrer">جدول الموضوعات ص ٤٧</a><p>هذا الوزن للموضوع في ذلك الجدول. يظلّ تقدير تدريبات الدرس منفصلًا.</p></div>'
}
const referenceLengths=[
 ['المطالعة · نثر',150,200,'كلمة','نص خارجي بخط ١٦.'],
 ['الأدب · عمودي',5,8,'بيت','اجمعي شطري كل بيت في سطر واحد.'],
 ['الأدب · شعر حر',8,12,'سطر','اجعلي كل سطر شعري في سطر مستقل.'],
 ['الأدب · سرد',50,80,'كلمة','نص سردي خارجي.'],
 ['النحو والصرف',50,70,'كلمة','نص خارجي أو من صياغة المعلمة يتناول ما دُرس، مع إعراب أو استخراج.'],
 ['البلاغة · شعر',3,6,'بيت','شاهِد خارجي، كل بيت في سطر واحد.'],
 ['البلاغة · سرد',30,50,'كلمة','نص سردي خارجي.']
]
function sampleLengthText(s,i){
 const [,a,b,unit,note]=referenceLengths[i]
 const n=unit==='كلمة'?(s.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu)||[]).length:s.split(/\r\n?|\n/).filter(t=>/\p{L}/u.test(t)).length
 const status=!n?'بانتظار الشاهد':n<a?'أقلّ من الحدّ بـ '+N(a-n):n>b?'يتجاوز الحدّ بـ '+N(n-b):'ضمن المدى العددي'
 return note+' المدى '+N(a)+'–'+N(b)+' · وحدة العدّ «'+unit+'» · '+N(n)+' · '+status
}
function recountSample(){
 $('#sampleCount').textContent=sampleLengthText($('#sampleBody').value,Number($('#sampleKind').value))
}
const formativeCriteria=[
 ['سلامة اللغة','تنظيم المحتوى وترابط عرضه','التواصل بالصوت والنظر والحركة','توظيف وسيلة مناسبة','الالتزام بمدّة ٣–٦ دقائق'],
 ['خصائص النمط المطلوب','سلامة اللغة والإملاء والترقيم','ترتيب الأفكار أو الأحداث','بناء الموضوع وفقراته','دعم الأفكار بأدلة وشواهد'],
 ['خصائص النمط المطلوب','سلامة اللغة والإملاء والترقيم','ترتيب الأفكار أو الأحداث','بناء الموضوع وفقراته','جودة الأسلوب الأدبي']
]
function practiceRubric(i){
 const fields=formativeCriteria[i].map((s,j)=>'<label>'+s+'<select aria-label="'+s+'" onchange="practiceSum()" data-criterion="'+j+'"><option value="">لم يُقدّر</option>'+[0,.5,1,1.5,2].map(v=>'<option value="'+v+'">'+N(v)+'</option>').join('')+'</select></label>').join('')
 return (i?'<p>يختار الطالب موضوعًا من موضوعين في حصة ورقية. تحقّقي أولًا من الالتزام بنوع التعبير المطلوب.</p><label>نوع التعبير <select id="genreCheck" onchange="practiceSum()"><option value="">لم يُراجع</option><option value="yes">يلتزم بالنوع المطلوب</option><option value="no">يخالف النوع المطلوب</option></select></label>':'')+
 '<div class="box" id="practiceRows">'+fields+'</div><p role="status" id="practiceStatus">أكملي التقدير لإظهار الدرجة.</p>'
}
function practiceSum(){
 const fields=$$('#practiceRows select'), genre=$('#genreCheck'), mismatch=genre?.value==='no'
 fields.forEach(f=>{f.disabled=mismatch})
 const valid=fields.every(f=>f.value!==''&&[0,.5,1,1.5,2].includes(Number(f.value)))
 const total=fields.reduce((s,f)=>s+Number(f.value),0)
 $('#practiceStatus').textContent=mismatch?'٠ من ٥ لمخالفة نوع التعبير المطلوب وفق ص ١٣.':!valid||(genre&&genre.value!=='yes')?'أكملي التقدير لإظهار الدرجة.':'قبل القسمة '+N(total)+' من ١٠ · بعد القسمة '+N(total/2)+' من ٥'
}
function practiceTools(){
 if(classroom)return ''
 return '<div class="private noprint">'+
 D('طول شاهد الاختبار القصير',
  '<p>الوثيقة ص ٢١–٢٢. افحصي طول نص السؤال وحده دون العنوان والتعليمات. لا يُحفظ النص.</p>'+
  '<label>نوع الشاهد <select id="sampleKind" onchange="recountSample()">'+referenceLengths.map(([s],i)=>'<option value="'+i+'">'+s+'</option>').join('')+'</select></label>'+
  '<label>نص الشاهد<textarea id="sampleBody" rows="4" autocomplete="off" spellcheck="false" oninput="recountSample()"></textarea></label>'+
  '<p id="sampleCount" role="status">'+sampleLengthText('',0)+'</p>'+
  '<small>العدّ تقريبي بالكلمات أو بالأسطر المكتوبة، ولا يفحص الوزن أو المصدر أو جودة الأسئلة. لا يُطبَّق على الحفظ أو العروض.</small>')+
 D('تقدير العرض الشفوي والتعبير',
  '<p>نموذج محلي للتدريب وفق وثيقة ٢٠٢٥/٢٠٢٦ ص ١٠–١٣ و٤٨. من أصل ٣٠ للتقويم المستمر، للشفوي ٥ وللتعبير ٥ ولكل ورقة قصيرة ١٠.</p>'+
  '<label>المهمّة <select id="practiceMode" onchange="changePracticeRubric()"><option>عرض شفوي</option><option>تعبير وظيفي</option><option>تعبير إبداعي</option></select></label>'+
  '<p>لا تُحفظ هذه الدرجات. تغيير المهمة يمسح مسودة التقدير.</p><div id="practiceSheet">'+practiceRubric(0)+'</div>'+
  '<a href="https://home.moe.gov.om/images/library/file/Book863887.pdf#page=11" target="_blank" rel="noreferrer">معايير العرض والتعبير في وثيقة المادة</a>')+'</div>'
}
function changePracticeRubric(){
 $('#practiceSheet').innerHTML=practiceRubric($('#practiceMode').selectedIndex)
}

;
// ---- brand.js ----
// Shared across the main lesson tools and the separate poetry page.
// The images and complete Office fonts load only if a file is requested.
const BayanBrand = Object.freeze({
  name:'بَيان',
  font:'Tajawal',
  ink:'122F39', sea:'0A3943', teal:'00645E', mint:'E5F4EF',
  gold:'FFCF86', ochre:'81521B', sand:'FFF4DF', quiet:'4D656B',
  line:'D6E2DF', paper:'FFFFFF', canvas:'F5F6F2',
  subject:'اللغة العربية', grade:'الصف الثاني عشر',
  async load(kind, template=false) {
    const scripts=['identity', kind]
    if(template && kind==='word') scripts.push('slides') // supplies JSZip for DOTX
    await Promise.all(scripts.map(requireExport))
    return BayanOffice
  }
})

;
// ---- exports.js ----
// Local-only, on-demand editable exports. Student files never include answer keys or logs.
const exporters = {}
function requireExport(kind) {
  if (!exporters[kind])
    exporters[kind] = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'vendor/' + kind + '.js'
      script.onload = resolve
      script.onerror = () => {
        delete exporters[kind]
        reject(Error(kind))
      }
      document.head.appendChild(script)
    })
  return exporters[kind]
}
function passageForVerseRange(ref){
  const [first,last=first]=norm(ref).split('–').map(Number)
  if(!(first>=1 && last<=V.length && first<=last))throw Error('مرجع بيت غير صالح')
  return V.slice(first-1,last).map(([a,b],j)=>N(first+j)+' · '+a+'  /  '+b).join('\n')
}
function lessonPacket(variant=0,level=-1) {
  const levels=[0,1,2].filter(k=>level===-1||level===k)
  const variants=[0,1,2].filter(k=>variant===-1||variant===k)
  if (isPoem) {
    return {
      id: 'm1-16',
      title: 'ما أبتغي جلّ أن يُسمّى',
      source: 'المؤنِس، الفصل الأول، ص ١٦–٢١',
      parts: axes.map(([title, start, end, prompt], index) => {
        const span = spanText(index)
        const samples = levels.flatMap(k => variants.map(n=>({entry:items[[2,14,26][index]+3*k+n], k})))
        return {
          title,
          ref: 'الأبيات ' + span,
          text: V[start - 1].slice(0, 2).join('     '),
          idea: V[start - 1][2],
          qs: samples.map(({entry:[ref, q, a], k}) => ({
            level:k,
            q: '(' + ref + ') ' + q,
            a,
            passage:passageForVerseRange(ref),
            criteria: poemCriteria(k + 1, q),
          })),
        }
      }),
    }
  }
  return {
    id: course.id,
    title: course.t,
    source: tag(course),
    parts: course.axes.map((a,index) => ({
      title: a[0],
      ref: a[1],
      studentRef: assessmentCue(course,index),
      text: a[1],
      idea: a[2],
      qs: levels.flatMap(k => {
        const bank=bankFor(course,index,k)
        return variants.map(n => ({...bank[n],level:k}))
      }),
    })),
  }
}
function poemCriteria(k,q) {
  if(q&&typeof poemRubricFor==='function'&&poemRubricFor(q))return poemRubricFor(q)
  return [
    'درجة لدقة الفكرة وأخرى للقرينة.',
    'درجة للتحديد الصحيح وأخرى لاستيفاء المطلوب.',
    'درجة للتفسير وأخرى للربط بالشاهد أو القاعدة.',
    'درجة للحجّة وأخرى لدقّة الاستدلال والتعليل.',
  ][k]
}
function paperFilters(){
  return '<div class="actions noprint"><label>التمارين <select id="variant" onchange="if(!isPoem)sheetMode(0)"><option value="0">المجموعة الأولى</option><option value="1">المجموعة الثانية</option><option value="2">المجموعة الثالثة</option><option value="-1">المجموعات الثلاث</option></select></label><label>المستوى <select id="printLevel" onchange="if(!isPoem)sheetMode(0)"><option value="-1">الجميع</option><option value="0">دعم</option><option value="1">متوسط</option><option value="2">متقدّم</option></select></label></div>'
}
function exportActions() {
  return (
    '<p class="noprint">'+(isPoem?'تسري اختيارات المجموعة والمستوى على ملفّي Word وعلى سؤال المناقشة في العرض.':'استخدمي الاختيارات نفسها للورقة ودليلها في الطباعة وWord. يأخذ العرض سؤال مناقشة من المجموعة المختارة.')+'</p>'+paperFilters()+
    '<div class="actions noprint">' +
    B('ورقة الطالب Word', 'officeExport("word",false,this)') +
    (classroom ? '' : B('دليل التصحيح Word', 'officeExport("word",true,this)')) +
    B('عرض PowerPoint', 'officeExport("slides",false,this)') +
    '</div>'+officeTemplates()
  )
}
async function officeExport(kind, teacher, el) {
  const original = el.textContent
  const valid=()=>el.isConnected && (!teacher || (!classroom && Learning.teacher()))
  if(!valid())return
  const packet = lessonPacket(Number($('#variant')?.value??0),Number($('#printLevel')?.value??-1))
  el.disabled = true
  el.textContent = 'جارٍ الإعداد…'
  try {
    await requireExport(kind)
    if(!valid())return
    if (kind === 'word') await writeDoc(packet, teacher, valid)
    else await writeDeck(packet,valid)
  } catch (e) {
    console.error(e)
    if(valid())modal('تعذّر إنشاء الملف. تأكّد من وجود مكتبات التصدير في مجلد التطبيق ثم حاول مجددًا.')
  } finally {
    el.disabled = false
    el.textContent = original
  }
}
async function prepFile(button){
  const valid=()=>!classroom && Learning.teacher() && button.isConnected
  if(!valid())return
  const packet=lessonPacket()
  packet.parts=[]
  packet.notes=isPoem?lessons.map(([name,text],j)=>name+'\n'+(state.notes[j]??text)).join('\n') : $('textarea[aria-label="تحضير الحصة"]').value
  button.disabled=true
  try{
    await requireExport('word')
    if(valid())await writeDoc(packet,true,valid)
  }catch{
    if(valid())modal('تعذّر تنزيل التحضير. تأكّد من وجود مكتبة التصدير.')
  }finally{button.disabled=false}
}
function deliverOffice({file,name}){
  const a=document.createElement('a')
  const url=URL.createObjectURL(file)
  a.href=url
  a.download=name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
async function writeDoc(packet, teacher, active=()=>true) {
  // The exam view replaces #pathPaper whenever the key, selected form or
  // role changes. A pending download belongs only to the view that asked.
  const paper=packet.practice?$('#pathPaper'):null
  const valid=()=>active() && (!(teacher||packet.practice) || (!classroom&&Learning.teacher())) &&
    (!packet.practice || (paper?.isConnected && paper===$('#pathPaper')))
  if(!valid())return
  const library=await BayanBrand.load('word')
  if(!valid())return
  const out=await library.word(packet,teacher)
  if(valid())deliverOffice(out)
}
async function writeDeck(packet,valid=()=>true) {
  const library=await BayanBrand.load('slides')
  if(!valid())return
  const out=await library.slides(packet)
  if(valid())deliverOffice(out)
}
function officeTemplates(){
  if(classroom || !Learning.teacher())return ''
  return '<details class="noprint bayanTemplates"><summary>قوالب بَيان القابلة للتعديل</summary>'+
    '<p>افتح القالب لبدء ملف جديد، ثم استبدل العناوين والنصوص بمحتوى حصّتك. يحتفظ القالب الأصلي بتنسيقه.</p>'+
    '<div class="actions">'+B('قالب عرض PowerPoint','bayanTemplate("presentation",this)')+
    B('قالب تحضير Word','bayanTemplate("plan",this)')+
    B('قالب ورقة عمل Word','bayanTemplate("worksheet",this)')+
    B('قالب دليل التصحيح Word','bayanTemplate("key",this)')+'</div></details>'
}
async function bayanTemplate(kind,el){
  const valid=()=>!classroom && Learning.teacher() && el.isConnected
  if(!valid() || !['presentation','plan','worksheet','key'].includes(kind))return
  const label=el.textContent
  el.disabled=true
  el.textContent='جارٍ إعداد القالب…'
  try{
    const deck=kind==='presentation', teacher=kind!=='worksheet'
    const library=await BayanBrand.load(deck?'slides':'word',true)
    if(!valid())return
    const packet={title:'عنوان الدرس',source:'اسم الكتاب، الفصل الدراسي، الصفحة',id:'template',parts:[]}
    if(kind==='plan')packet.notes=''
    else if(!deck)packet.parts=[{title:'عنوان المحور',ref:'موضع الشاهد في الكتاب',qs:Array.from({length:3},()=>({
      q:'اكتب نصّ السؤال هنا.',a:'اكتب إجابة مقبولة هنا.',criteria:'حدّد معيار التصحيح والدرجة المستحقّة.'
    }))}]
    const out=deck?await library.slides(packet,true):await library.word(packet,teacher,kind)
    if(valid())deliverOffice(out)
  }catch(error){
    console.error(error)
    if(valid())modal('تعذّر فتح القالب. تأكّد من فكّ ضغط جميع مجلّدات بَيان ثم أعد المحاولة.')
  }finally{el.disabled=false;el.textContent=label}
}
function worksheetPanel() {
  return (
    exportActions() +
    '<div class="actions noprint">' +
    B('ورقة الطالب', 'sheetMode(0)') +
    (classroom ? '' : B('دليل المعلمة', 'sheetMode(1)')) +
    B('مراجعة', 'sheetMode(2)') +
    B('بطاقات', 'sheetMode(3)') +
    B('طباعة / حفظ PDF', 'print()', 'primary') +
    '</div><div id="printable">' +
    makePage(0) +
    '</div>'
  )
}
function sheetMode(n) {
  $('#printable').innerHTML = makePage(n)
}
function makePage(n) {
  if(n===1&&classroom)n=0
  if (n <= 1)
    return bankPaper(
      course,
      n === 1,
      Number($('#printLevel')?.value ?? -1),
      Number($('#variant')?.value ?? 0),
    )
  return n === 2
    ? '<h2>ورقة مراجعة</h2>' + course.axes.map((a) => box('<h3>' + esc(a[0]) + '</h3>' + esc(a[2]))).join('')
    : '<h2>بطاقات استرجاع • تُقصّ وتُطوى</h2>' +
        course.axes
          .map(
            (a) =>
              '<div class="box"><b>' +
              esc(a[0]) +
              '</b><p>' +
              question(a, 0) +
              '</p>' +
              D('الوجه الثاني', ans(a, 0)) +
              '</div>',
          )
          .join('') +
        B(
          'إظهار أوجه الإجابة للطباعة',
          'document.querySelectorAll("#printable details").forEach(d=>d.open=true)',
        )
}

;
// ---- tutor.js ----
/* A local index over the reviewed lesson records. Neither student answers nor teacher
   notes are indexed. Only a manually requested, fixed task can contact loopback. */
const BayanTutor = (() => {
  const selected = () => (isPoem ? 'm1-16' : course.id)
  const stop = new Set(
    'ما ماذا هو هي من في علي الي عن هذا هذه هنا هل متي لماذا كيف اشرح اشرحلي شرح معني دلاله اعطني اعط وضح لي بين اذكر فسر لخص البيت رقم قصيده درس الدرس كلمه لفظ لفظه اريد اقترح اكتب صغ هات قدم لي مثال مثالا نشاط نشاطا سؤال سؤالا اسئله تدريب تدريبا تمارين مستوي متوسط متوسطا دعم متقدم متقدما اعراب اعرب'.split(' '),
  )
  const canonical = (s) => norm(s.normalize('NFKC'))
    .replace(/[\u0610-\u061a\u0653-\u065f\u0670\u06d6-\u06ed\u200b-\u200f]/g, '')
    .replace(/[۰-۹]/g, (c) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(c))
    .replace(/ٱ/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
    .replace(/[^ء-ي0-9]+/g, ' ').trim()
  const tokens = (s) => canonical(s).split(' ')
    .filter((w) => w.length > 1 && !stop.has(w))
    .map((w) => w.replace(/^[وفبك]?ال(?=.{3})/, '').replace(/^لل(?=.{3})/, ''))
  const ordinals = [
    'الاول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر',
    'الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر',
  ]
  const unitPattern = new RegExp(
    '(?:^| )(?:في |من |عن )?(?:ل|ال|لل)?(بيت|سطر|ايه)\\s*(?:رقم )?(\\d+|' +
    ordinals.slice().reverse().join('|') + ')(?= |$)',
  )
  const kinds = ['شرح وشاهد', 'نشاط دعم', 'نشاط متوسط', 'نشاط متقدّم']
  const heading = ['دعم', 'متوسط', 'متقدّم']
  function parse(raw) {
    let text = canonical(raw.trim().slice(0, 120))
    const mode = /(?:^| )(?:اسئله|انشطه|نشاطا?|سؤالا?|تمارين|تدريبا?)(?: |$)/.test(text)
      ? 'task' : /(?:^| )(?:اعراب|اعرب)(?: |$)/.test(text) ? 'syntax'
        : /(?:^| )(?:معني|مرادف|معجم|مفرده)(?: |$)/.test(text) ? 'vocab' : 'explain'
    const level = /(?:^| )(?:ل?لدعم|دعم)(?: |$)/.test(text) ? 0 : /متقدم/.test(text) ? 2 : 1
    const book = text.match(/(?:^| )(المفيد|المؤنس)(?= |$)/)?.[1]
    const term = text.match(/(?:^| )الفصل (الاول|الثاني|1|2)(?= |$)/)?.[1]
    const page = text.match(/(?:^| )(?:ص|صفحه|الصفحه) *(?:رقم )?(\d+)(?= |$)/)
    const unit = text.match(unitPattern)
    const number = unit ? Number(unit[2]) || ordinals.indexOf(unit[2]) + 1 : /^\d+$/.test(text) ? Number(text) : null
    for (const part of [book, term && 'الفصل ' + term, page?.[0], unit?.[0]]) {
      if (part) text = text.replace(part, ' ')
    }
    text = number !== null && !unit ? '' : canonical(text)
    return {
      text, mode, level, terms: [...new Set(tokens(text))],
      page: page ? Number(page[1]) : null,
      book: book && (book === 'المفيد' ? 'f' : 'm'),
      term: term && (/الاول|1/.test(term) ? '1' : '2'),
      unit: unit?.[1] || 'بيت', number,
    }
  }

  // Do not confuse page numbers, poetic line ranges and verse numbers.
  function reference(item) {
    const res = { pages: [], range: null }
    const text = norm(item.ref)
    const pages = text.match(/(?:^|\s)ص\s*(\d+(?:\s*[–\-،و]\s*\d+)*)/)
    for (const seq of (pages?.[1] || '').split(/[،و]/).filter(Boolean)) {
      const [a, b = a] = seq.split(/[–-]/).map(Number)
      for (let p = a; p <= b; p++) res.pages.push(p)
    }
    const range = text.match(/^(الابيات|البيتان|الايتان|الايات|الاسطر)\s*(\d+)[–-](\d+)/)
    if (item.verse) res.range = ['بيت', item.verse, item.verse]
    else if (range) {
      const unit = range[1] === 'الاسطر' ? 'سطر' : range[1].startsWith('الاي') ? 'ايه' : 'بيت'
      res.range = [unit, Number(range[2]), Number(range[3])]
    }
    return res
  }
  let index, results = [], active
  function build() {
    if (index) return index
    const docs = [], df = new Map()
    function add(item) {
      const words = tokens([
        item.title, item.title, item.row.t, item.row.cat, item.ref, item.cue,
        item.body, item.gloss, item.syntax, ...item.prompts,
      ].join(' '))
      const tf = new Map()
      for (const w of words) tf.set(w, (tf.get(w) || 0) + 1)
      for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1)
      docs.push({
        ...item, tf, ...reference(item),
        lessonName: canonical(item.row.t), axisName: canonical(item.title),
        headword: canonical(item.word || ''), line: canonical(item.cue || item.ref),
        syntaxWords: new Set(tokens(item.syntax || '')),
      })
    }
    for (const row of catalog) {
      if (row.id === 'm1-16') {
        V.forEach(([left, right, body, prompt], j) => {
          const [word, gloss] = vocab[j].split('|')
          add({
            row, title: axes[axFor(j + 1)][0], verse: j + 1, word,
            ref: 'ص ' + N(j < 11 ? 16 : 17) + ' • البيت ' + N(j + 1),
            cue: left + '   ' + right, body, syntax: syntax[j],
            gloss: word + ' • ' + gloss, prompts: [prompt],
          })
        })
      } else row.axes.forEach((a, axis) => add({
        row, axis, title: a[0], ref: a[1], cue: '', body: a[2],
        prompts: [a[3], a[5], a[7]],
      }))
    }
    const idf = (w) => 1 + Math.log((docs.length + 1) / ((df.get(w) || 0) + 1))
    for (const doc of docs) {
      doc.length = 0
      for (const [w, n] of doc.tf) {
        const weight = (1 + Math.log(n)) * idf(w)
        doc.tf.set(w, weight)
        doc.length += weight * weight
      }
      doc.length = Math.sqrt(doc.length) || 1
    }
    return (index = { docs, idf })
  }
  function retrieve(query, scope) {
    const { docs, idf } = build()
    const { text, mode, number, unit, terms, page, book, term } = query
    const locator = number !== null || page !== null
    const lessonTask = !!scope && mode === 'task' && !terms.length
    if (!text && !locator || /(?:^| )(?:الابيات|الاسطر|الايات) \d+ \d+/.test(text)) return []
    const found = []
    for (const d of docs) {
      if (scope && d.row.id !== scope) continue
      if (book && d.row.book[0] !== book || term && d.row.book[1] !== term) continue
      if (page !== null && !(d.pages.length ? d.pages.includes(page) : page === d.row.p)) continue
      if (number !== null && (!d.range || d.range[0] !== unit || number < d.range[1] || number > d.range[2])) continue
      const exact = d.lessonName === text ? 80 : d.axisName === text ? 60 : 0
      const matched = terms.filter((w) => d.tf.has(w))
      if (!exact && !matched.length && !lessonTask && (!locator || terms.length)) continue
      let rank = exact + matched.reduce((s, w) => s + idf(w) * d.tf.get(w), 0) / d.length
      if (terms.length) rank += matched.length / terms.length
      if (text.length > 2 && d.line.includes(text)) rank += 3
      if (d.verse && mode === 'vocab' && matched.some((w) => tokens(d.headword).includes(w))) rank += 8
      if (d.verse && mode === 'syntax' && matched.some((w) => d.syntaxWords.has(w))) rank += 6
      if (d.verse && number !== null && !terms.length) rank += 5
      found.push({ d, rank })
    }
    return found.sort((a, b) => b.rank - a.rank).slice(0, 5).map(({ d }) => d)
  }
  const search = (raw, scope) => retrieve(parse(raw), scope)
  function sourceLabel(d, page) {
    return (d.row.book[0] === 'm' ? 'المؤنس' : 'المفيد') +
      ' • الفصل ' + (d.row.book[1] === '1' ? 'الأوّل' : 'الثاني') +
      (d.pages.length ? ' • ص ' : ' • بداية الدرس ص ') + N(page)
  }
  function citation(d, requested) {
    const page = d.pages.includes(requested) ? requested : d.pages[0] || d.row.p
    const label = sourceLabel(d, page)
    return esc(label)
  }
  // Keep keys out of the results markup. Resolve a question against the same
  // assessment bank as the lesson, without changing the current axis or test.
  function activity(d, level) {
    const criteria = poemCriteria(level + 1)
    if (!d.verse) {
      const item = typeof practiceBank === 'function' ? bankFor(d.row, d.axis, level)[0] : null
      return {
        ref: d.ref, q: d.prompts[level], a: d.row.axes[d.axis][4 + 2 * level],
        criteria: item?.criteria || criteria, hint: item?.hint || guides[level + 1],
      }
    }
    const start = [2, 14, 26][axFor(d.verse)] + level * 3
    const choices = items.slice(start, start + 3).map(([span, q, a]) => {
      const [lo, hi = lo] = norm(span).split('–').map(Number)
      return {
        q, a, criteria:poemCriteria(level+1,q), hint: (typeof poemHintFor==='function'&&poemHintFor(q)) || guides[level + 1],
        ref: (lo === hi ? 'البيت ' : 'الأبيات ') + span,
        distance: Math.max(lo - d.verse, d.verse - hi, 0), lo, hi,
      }
    })
    const match = choices.find(t => t.distance === 0)
    if (match) return match
    // Some single lines have no exercise at this level. Keep the requested verse.
    const ref = 'البيت ' + N(d.verse)
    if (level === 0) return {
      ref, lo: d.verse, hi: d.verse, q: 'ما معنى «' + d.word + '» في هذا البيت؟ استدلّ من سياقه.',
      a: d.gloss, hint: guides[1], criteria: 'درجة للمعنى وأخرى للاستدلال من البيت.',
    }
    return {
      ref, lo: d.verse, hi: d.verse,
      q: 'قدّم قراءة لهذا البيت في ضوء محور «' + d.title + '». دافع عنها بقرينة من ألفاظه.',
      a: 'قراءة ممكنة. ' + d.body, hint: guides[level + 1], criteria,
    }
  }
  function key(j, btn) {
    const hit = results[j], out = $('#tutorKey' + j)
    if (!hit || !out || !btn.isConnected) return
    const opening = btn.getAttribute('aria-expanded') !== 'true'
    btn.setAttribute('aria-expanded', String(opening))
    btn.textContent = opening ? 'إخفاء التصحيح' : 'إظهار التصحيح'
    out.textContent = opening ? hit.task.a + ' — ' + hit.task.criteria : ''
    out.hidden = !opening
  }
  function add(j) {
    const hit = results[j]
    if (classroom || !hit || !$('#tutorAdded' + j)) return
    const { d, task, level } = hit
    const src = sourceLabel(d, hit.page)
    const text = '\n' + d.row.t + ' • ' + d.title + ' • ' + heading[level] +
      '\n' + src + ' • ' + task.ref + '\n' + task.q
    const old = isPoem ? state.notes[3] ?? lessons[3][1] : work.notes || teacherBase()
    if (!old.includes(text)) {
      if (isPoem) {
        state.notes[3] = old + text
        save()
      } else {
        work.notes = old + text
        persist()
      }
    }
    $('#tutorAdded' + j).textContent = 'النشاط مع مرجعه في مسوّدة «حضّر» للدرس المفتوح.'
  }
  function taskBlock(hit, j) {
    const { task, level, d } = hit
    const verses = d.verse
      ? V.slice(task.lo - 1, task.hi).map((v, i) =>
          '<p>' + N(task.lo + i) + ' ـ ' + esc(v[0] + '　' + v[1]) + '</p>').join('')
      : ''
    return '<p><b>' + heading[level] + '</b> · ' + esc(task.ref) + '</p>' +
      verses + box(esc(task.q)) +
      '<div class="noprint">' + D('تلميح', esc(task.hint)) +
      '<div class="actions"><button aria-expanded="false" aria-controls="tutorKey' + j +
      '" onclick="BayanTutor.key(' + j + ',this)">إظهار التصحيح</button>' +
      (classroom ? '' : B('أضف السؤال إلى تحضير الدرس المفتوح', 'BayanTutor.add(' + j + ')')) +
      '</div><p id="tutorKey' + j + '" hidden></p><small role="status" id="tutorAdded' + j + '"></small></div>'
  }
  function display(hit, j) {
    const { d, taskFirst, mode, page } = hit
    const go = d.row.id === selected() ? ''
      : '<a href="' + (d.verse ? 'poet.html' : 'index.html#' + d.row.id) + '">فتح الدرس</a>'
    const lines = (d.cue ? '<blockquote>' + esc(d.cue) + '</blockquote>' : '') +
      '<p>' + esc(d.body) + '</p>' +
      (d.verse && mode !== 'vocab' ? D('مفردة من البيت', esc(d.gloss)) : '') +
      (d.verse && mode !== 'syntax' ? D('موضع إعرابي من البيت', esc(d.syntax)) : '')
    const focus = d.verse && (mode === 'syntax' || mode === 'vocab')
      ? box(mode === 'syntax' ? 'من إعراب البيت · ' + esc(d.syntax) : 'من معجم البيت · ' + esc(d.gloss))
      : ''
    const task = taskBlock(hit, j)
    const optional = ''
    return '<section class="module"><h3>' + esc(d.row.t) + ' • ' + esc(d.title) + '</h3>' +
      '<div class="actions">' + citation(d, page) + go + '</div>' +
      (taskFirst
        ? task + '<div class="noprint">' + D('إظهار الشرح', lines) + '</div>'
        : '<small>' + esc(d.ref) + '</small>' + focus + lines +
          D('نشاط من المحور · ' + heading[hit.level], task) +
          D('أسئلة للنقاش', d.prompts.map(q => '<p>' + esc(q) + '</p>').join(''))) +
      optional + '</section>'
  }
  function clear() {
    active?.abort()
    active = null
    results = []
  }
  function run() {
    clear()
    const scope = $('#tutorAll').checked ? '' : selected()
    const query = parse($('#tutorTerms').value)
    const choice = Number($('#tutorIntent').value)
    const taskFirst = choice > 0 || (choice < 0 && query.mode === 'task')
    const level = choice > 0 ? choice - 1 : query.level
    results = retrieve(query, scope).map(d => ({
      d, taskFirst, level, mode: query.mode, task: activity(d, level),
      page: d.pages.includes(query.page) ? query.page : d.pages[0] || d.row.p,
    }))
    $('#tutorStatus').textContent = results.length
      ? (taskFirst ? 'أنشطة من بنك بَيان · ' + heading[level] : 'شواهد وشروح مقترحة') +
        ' · عدد النتائج المعروضة ' + N(results.length)
      : 'لم نجد موضعًا مطابقًا. جرّب كلمة من الشاهد أو رقم صفحة مطبوعة أو وسّع نطاق البحث.'
    $('#tutorHits').innerHTML = results.map(display).join('')
  }
  function example(i) {
    const sample = isPoem ? ['ما معنى النوى؟', 'أعرب خيفةً', 'نشاط متقدم للبيت السادس']
      : [course.axes[0][0], 'نشاط دعم عن ' + course.axes[0][0], 'نشاط متقدم عن ' + course.axes.at(-1)[0]]
    $('#tutorTerms').value = sample[i]
    $('#tutorIntent').value = '-1'
    $('#tutorAll').checked = false
    run()
  }
  function panel() {
    clear()
    return '<h2>بحث في شروح بَيان</h2><p>يبحث في محاور الدروس وشواهدها المحفوظة على الجهاز. جرّب اسم محور أو رقم صفحة مطبوعة. الشرح والأنشطة مقترحات للمراجعة.</p>' +
      '<form class="noprint" onsubmit="event.preventDefault();BayanTutor.run()"><div class="actions"><input id="tutorTerms" type="search" aria-label="كلمات البحث" maxlength="120" required placeholder="' +
      (isPoem ? 'النوى أو البيت ٦' : esc(course.axes[0][0])) +
      '"><select id="tutorIntent" aria-label="نوع نتيجة البحث"><option value="-1">بحسب العبارة</option>' +
      kinds.map((s, i) => '<option value="' + i + '">' + s + '</option>').join('') +
      '</select><button class="primary" type="submit">بحث</button></div>' +
      '<label><input type="checkbox" id="tutorAll"> جميع الدروس</label></form>' +
      '<div class="actions noprint">' +
      (isPoem ? ['معنى النوى', 'إعراب خيفةً', 'نشاط للبيت السادس'] : ['أوّل محور', 'دعم في أوّل محور', 'تحدٍّ في آخر محور'])
        .map((s, i) => B(s, 'BayanTutor.example(' + i + ')')).join('') +
      '</div><p id="tutorStatus" role="status"></p><div id="tutorHits"></div>'
  }
  // The small local model can choose a plan but cannot invent an answer, example,
  // quotation or reference. Render only exact options from this result.
  return { panel, search, run, build, citation, activity, example, key, add }
})()
function tutorPanel() {
  return BayanTutor.panel()
}

;
// ---- games.js ----
/* All activity state is private to this tab. No student identifiers or network. */
const BayanGames = (() => {
  const grammar = {
    'f1-14': [
      'ما أوسعَ البحرَ! ما موقع «البحرَ»؟',
      'مفعول به',
      'فاعل',
      'مبتدأ',
      'خبر',
      'الفعل الجامد أوسعَ فاعله ضمير مستتر، ويقع التعجّب على البحر.',
    ],
    'f1-23': [
      'أيّ تعبير يحذّر من الغفلة؟',
      'إيّاكَ والغفلةَ!',
      'اليقظةَ اليقظةَ!',
      'ما أشدَّ الغفلةَ!',
      'أغفلتَ؟',
      'إيّاكَ تنبّه المخاطب إلى ما ينبغي اجتنابه.',
    ],
    'f1-33': [
      'حدّد المخصوص بالمدح في «نِعْمَ الخُلُقُ الوفاءُ».',
      'الوفاءُ',
      'الخُلُقُ',
      'نِعْمَ',
      'ضمير مستتر',
      'الخُلُقُ فاعل نِعْمَ، والوفاء هو الذي وقع عليه المدح.',
    ],
    'f1-41': [
      'ما إعراب «العربَ» في «نحنُ، العربَ، نكرم الضيفَ»؟',
      'مفعول به لفعل محذوف',
      'بدل مرفوع',
      'نعت مرفوع',
      'مضاف إليه',
      'خصّ المتكلّم جماعته بفعل محذوف وجوبًا تقديره أخصّ.',
    ],
    'f2-124': [
      'حضر الضيوفُ إلّا ضيفًا. ما حكم ما بعد إلّا؟',
      'واجب النصب',
      'واجب الرفع',
      'واجب الجر',
      'يجوز رفعه ونصبه',
      'الاستثناء تام مثبت متّصل.',
    ],
    'f2-134': [
      'أيّ سؤال يتطلّب تعيين أحد خيارين؟',
      'أشعرًا قرأتَ أم نثرًا؟',
      'هل قرأتَ؟',
      'متى قرأتَ؟',
      'لِمَ قرأتَ؟',
      'تأتي همزة التصوّر قبل المطلوب تعيينه، وتقع أم بين البديلين.',
    ],
    'f2-146': [
      'ما الضبط المناسب لنداء زميل اسمه خالد؟',
      'يا خالدُ',
      'يا خالدَ',
      'يا خالدًا',
      'يا خالدٍ',
      'العلم المفرد مبني على الضم في محل نصب.',
    ],
    'f2-155': [
      'حدّد جواب القسم في «واللهِ لأحفظَنَّ العهدَ».',
      'لأحفظَنَّ العهدَ',
      'اللهِ',
      'واو القسم',
      'العهدَ وحده',
      'أُكّد الفعل المضارع المثبت الدال على الاستقبال باللام والنون.',
    ],
    'f2-165': [
      'أيّ جملة يلزم فيها اقتران جواب الشرط بالفاء؟',
      'إنْ تصبرْ فأنتَ مأجورٌ',
      'إنْ تصبرْ تنجحْ',
      'إنْ تزرعْ تحصدْ',
      'إنْ تسألْ تتعلّمْ',
      'الجواب «أنت مأجور» جملة اسمية.',
    ],
  }
  const namesByKind = {
    wheel: 'عجلة الأسئلة',
    choose: 'اختر الإجابة',
    gap: 'الكلمة الغائبة',
    odd: 'اكتشف الدخيل',
    pairs: 'صِلْ بين البطاقات',
    order: 'رتّب الأبيات',
    syntax: 'تحدّي النحو',
  }
  const shuffle = (items) => {
    const a = items.slice()
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
  const drawOne = (list) => list[Math.floor(Math.random() * list.length)]
  const words = (s) => [
    ...new Map(
      (s.match(/[ء-ي][ء-يً-ْ]*/gu) || []).filter((w) => norm(w).length > 2).map((w) => [norm(w), w]),
    ).values(),
  ]
  function cards() {
    if (isPoem) return items.map(([ref, q, a]) => ({ label: 'الأبيات ' + ref, q, a }))
    return course.axes.flatMap((a) =>
      [3, 5, 7].map((i) => ({
        label: a[0] + ' · ' + a[1],
        q: a[i],
        a: a[i + 1],
      })),
    )
  }
  // Keep the textual name of each ending paired with the word through shuffling.
  const endings = new Map([
    ['يا خالدُ','ضمّة'],['يا خالدَ','فتحة'],['يا خالدًا','تنوين فتح'],['يا خالدٍ','تنوين كسر']
  ])
  function vocativeRound() {
    const tasks=[
      ['أيّ لفظ هو المنادى في «يا مريمُ، انتبهي»؟','مريمُ','يا','انتبهي','«يا» أداة النداء، و«مريمُ» اسم المخاطبة.'],
      ['كيف تُعرب «طالبَ» في «يا طالبَ العلمِ»؟','منادى مضاف منصوب','نكرة مقصودة مبنيّة','علم مفرد مبنيّ','أُضيف «طالب» إلى «العلم» فنُصب بالفتحة.'],
      ['ما حكم «صديقُ» إذا ناديت صديقًا بعينه في «يا صديقُ»؟','مبنيّ على الضمّ في محلّ نصب','منصوب بالفتحة','مجرور بالكسرة','هو هنا نكرة مقصودة مفردة.'],
    ]
    const skill=tasks.map(([q,answer,b,c,note])=>({label:'تطبيق نحوي',q,answer,opts:shuffle([answer,b,c]),note}))
    const read=bankFor(course,0,0)[2]
    return shuffle([...skill,{label:'استدلال من الفقرة',q:read.passage+' — '+read.q,answer:read.a,opts:shuffle(read.options),note:read.rationale}])
  }
  function rounds(k) {
    if (k === 'syntax') {
      const [q, answer, b, c, d, note] = grammar[course.id]
      return [{ q, answer, opts: shuffle([answer, b, c, d]), note }]
    }
    if (k === 'choose') {
      if(!isPoem&&course.id==='f2-146')return vocativeRound()
      if (isPoem)
        return shuffle(Q)
          .slice(0, 4)
          .map(([q, choices, key, n, note]) => {
            const opts = choices.split('|')
            return {
              q: (n===19?[18,19]:[n]).map(i=>'البيت '+N(i)+' · '+V[i-1].slice(0,2).join(' / ')).join(' — ')+' · '+q,
              opts: shuffle(opts),
              answer: opts[key],
              note: 'البيت ' + N(n) + ' · ' + note,
            }
          })
      // Distractors, evidence and answer are from the same revised exercise.
      const deck=course.axes.flatMap((a,i)=>bankFor(course,i,0).filter(x=>x.options).map(x=>({
        label:a[0],q:(x.passage?x.passage+' — ':'')+x.q,opts:shuffle(x.options),answer:x.a,
        note:x.rationale||x.criteria,feedback:x.feedback,
      })))
      return shuffle(deck).slice(0,4)
    }
    if (k === 'wheel') return shuffle(cards()).slice(0, 6)
    if (k === 'pairs') {
      const matches = isPoem
        ? vocab.map((v) => {
            const [q, a] = v.split('|')
            return { q, a }
          })
        : cards()
      const deck = []
      for (const c of shuffle(matches))
        if (!deck.some((d) => norm(d.a) === norm(c.a) || norm(d.q) === norm(c.q)) && deck.length < 3)
          deck.push(c)
      return deck
    }
    if (k === 'order') {
      const start = drawOne([2, 3, 4, 5, 6, 7, 8, 9, 12, 13, 14, 15, 16])
      return V.slice(start, start + 3).map(([x, y], j) => ({
        q: x + ' · ' + y,
        a: N(start + j + 1),
      }))
    }
    const readings = isPoem
      ? V.map(([x, y], i) => ['البيت ' + N(i + 1), x + '   ' + y])
      : [...course.axes.map((a) => [a[0], a[2]]), ['فكرة الدرس', course.idea]]
    return shuffle(readings.filter(([, s]) => words(s).length >= 3))
      .slice(0, 4)
      .map(([label, s]) => {
        const found = shuffle(words(s))
        if (k === 'gap') {
          const answer = found[0]
          return {
            label,
            q: s.replace(new RegExp('(?<![ء-يً-ْ])' + answer + '(?![ء-يً-ْ])', 'u'), ' [ … ] '),
            answer,
            note: s,
            opts: shuffle(found.slice(0, 4)),
          }
        }
        const elsewhere = words(readings.map(([, text]) => text).join(' ')).filter(
          (w) => !norm(s).includes(norm(w)),
        )
        const answer =
          drawOne(elsewhere) || ['المكتبة', 'المنارة', 'المحيط'].find((w) => !norm(s).includes(norm(w)))
        return {
          label,
          q: s,
          answer,
          opts: shuffle([...found.slice(0, 3), answer]),
        }
      })
  }
  function menu() {
    const kinds = ['wheel', 'choose', 'gap', 'odd', 'pairs']
    if (isPoem) kinds.push('order')
    else if (grammar[course.id]) kinds.push('syntax')
    return (
      '<section class="miniGames"><h2>جولة سريعة</h2><div>' +
      kinds
        .map((k, i) =>
          B(
            '<b>' + N(i + 1) + '</b>' + (isPoem && k === 'pairs' ? 'المفردة ومعناها' : namesByKind[k]),
            "BayanGames.start('" + k + "')",
          ),
        )
        .join('') +
      '</div></section>'
    )
  }
  let kind, deck, currentIndex, hits, used, selection, layout, timer
  const pane = () => $('#popup .activity')
  const header = () =>
    '<div class="miniHead"><h2 tabindex="-1">' +
    namesByKind[kind] +
    '</h2><b>' +
    'النقاط · ' +
    N(hits) +
    '</b></div>'
  function paint(inner) {
    const panel = pane()
    if (!panel) return
    panel.innerHTML = header() + inner
    panel.querySelector('h2').focus({ preventScroll: true })
    $('dialog').scrollTop = 0
  }
  function start(k) {
    if (isPoem && $('#time')) return
    if (!isPoem && $('#counter')?.textContent) {
      clearInterval(countdown)
      $('#counter').textContent = 'توقّف المؤقّت'
    }
    clearTimeout(timer)
    kind = k
    deck = rounds(k)
    currentIndex = 0
    hits = 0
    selection = null
    used = []
    modal('<div class="activity"></div>')
    $('dialog').addEventListener('close', () => clearTimeout(timer), {
      once: true,
    })
    if (k === 'wheel') spin()
    else if (['pairs', 'order'].includes(k)) {
      layout = shuffle(deck.map((_, i) => i))
      if (layout.every((x, i) => x === i)) layout.push(layout.shift())
      board()
    } else questionCard()
  }
  function questionCard() {
    const card = deck[currentIndex]
    const task =
      kind === 'gap'
        ? 'أكمل العبارة كما وردت في ' + (isPoem ? 'القصيدة' : 'شرح بَيان') + '.'
        : kind === 'odd'
          ? 'أيّ كلمة لم ترد في المقطع المعروض؟'
          : 'اختر الجواب الأنسب.'
    const marked=kind==='syntax'&&card.opts.every(x=>endings.has(x))
    paint(
      '<small>' +
        N(currentIndex + 1) +
        ' من ' +
        N(deck.length) +
        ' ' +
        esc(card.label || '') +
        '</small><p>' +
        task +
        '</p>' +
        box(esc(card.q)) +
        '<div class="miniOpts'+(marked?' readEndings':'')+'">' +
        card.opts.map((x, i) => B(marked?'<span>'+esc(x)+'</span> <small>'+endings.get(x)+'</small>':esc(x),
          'BayanGames.pick(' + i + ')')).join('') +
        '</div>',
    )
  }
  function pick(i) {
    const card = deck[currentIndex],
      win = card.opts[i] === card.answer
    if (!$('.miniOpts')) return
    if (win) hits++
    paint(
      '<p role="status">' +
        (win ? 'أضفنا نقطة. ' : 'لم تكتمل الإجابة. ') + esc(card.feedback?.[card.opts[i]]||card.note||card.label||'') +
        '</p>' +
        box(esc(card.q)) +
        D('اعرض الإجابة والتفسير', '<p>' + esc(card.answer) + '</p>' + esc(card.note || card.label || '')) +
        B(currentIndex + 1 === deck.length ? 'النتيجة' : 'التالي', 'BayanGames.next()', 'primary'),
    )
  }
  function next() {
    if (++currentIndex === deck.length) return end()
    if (kind === 'wheel') spin()
    else questionCard()
  }
  function spin() {
    const count = deck.length - currentIndex,
      angle = 360 / count
    const wedges = Array.from(
      { length: count },
      (_, i) =>
        ['#0d5a53', '#844614', '#1f5477', '#604774', '#32583b', '#85484a'][i] +
        ' ' +
        i * angle +
        'deg ' +
        (i + 1) * angle +
        'deg',
    )
    const digits = Array.from(
      { length: count },
      (_, i) =>
        '<b style="transform:rotate(' + angle * (i + 0.5) + 'deg) translateY(-60px)">' + N(i + 1) + '</b>',
    ).join('')
    paint(
      '<div class="miniDial" aria-hidden="true"><div style="background:conic-gradient(' +
        wedges.join(',') +
        ')">' +
        digits +
        '</div></div><p>الأسئلة المتبقية في الجولة · ' +
        N(count) +
        '</p>' +
        B('أدِر العجلة', 'BayanGames.turn(this)', 'primary'),
    )
  }
  function turn(el) {
    el.disabled = true
    const count = deck.length - currentIndex
    const chosen = Math.floor(Math.random() * count)
    const index = currentIndex + chosen
    ;[deck[index], deck[currentIndex]] = [deck[currentIndex], deck[index]]
    const card = deck[currentIndex]
    const dial = $('.miniDial>div')
    dial.style.transform = 'rotate(' + (1080 - (360 * (chosen + 0.5)) / count) + 'deg)'
    timer = setTimeout(
      () => {
        if (!dial.isConnected || !$('dialog').open) return
        paint(
          '<small>السؤال المختار · ' +
            N(chosen + 1) +
            '　' +
            esc(card.label) +
            '</small>' +
            box(esc(card.q)) +
            D('اعرض الإجابة المقترحة', esc(card.a)) +
            '<p>تقدير المعلمة</p><div class="actions">' +
            B('إضافة نقطة', 'BayanGames.give(1)', 'primary') +
            B('تجاوز', 'BayanGames.give(0)') +
            '</div>',
        )
      },
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1450,
    )
  }
  function board(status = '') {
    const pair = kind === 'pairs'
    const front = pair
      ? deck
          .map((c, i) =>
            used.includes(i)
              ? ''
              : B(esc(c.q), 'BayanGames.select(' + i + ')', selection === i ? 'selected' : ''),
          )
          .join('')
      : used.map((i, j) => '<p>' + N(j + 1) + ' · ' + esc(deck[i].q) + '</p>').join('')
    const back = layout
      .map((i) => (used.includes(i) ? '' : B(esc(deck[i][pair ? 'a' : 'q']), 'BayanGames.match(' + i + ')')))
      .join('')
    paint(
      '<p>' +
        (pair
          ? isPoem
            ? 'اختر مفردة ثم صِلها بمعناها.'
            : 'اختر سؤالًا ثم ما يناسبه من الإجابات.'
          : 'اختر الأبيات من الأسبق إلى الأحدث في القصيدة.') +
        '</p>' +
        '<div role="status" class="miniStatus">' +
        esc(status) +
        '</div><div class="' +
        (pair ? 'miniBoard' : '') +
        '"><div>' +
        front +
        '</div><div class="miniOpts">' +
        back +
        '</div></div>',
    )
    $$('.miniBoard>div:first-child button').forEach((el) =>
      el.setAttribute('aria-pressed', el.classList.contains('selected')),
    )
  }
  function match(i) {
    const pair = kind === 'pairs'
    if (pair && selection === null) return board('ابدأ بالبطاقة من العمود الأيمن.')
    if (i !== (pair ? selection : used.length)) {
      selection = null
      return board('جرّب مرة أخرى.')
    }
    selection = null
    used.push(i)
    hits++
    if (used.length === deck.length) end()
    else board('أحسنت. أضفنا نقطة.')
  }
  function end() {
    const badge = hits === deck.length ? 'وسام الجولة الكاملة' : hits >= 3 ? 'وسام المثابرة' : 'انتهت الجولة'
    paint(
      '<div class="miniBadge">' +
        badge +
        '<strong>' +
        N(hits) +
        ' من ' +
        N(deck.length) +
        '</strong></div>' +
        D('راجع الإجابات', deck.map((c) => '<p>' + esc(c.q) + '</p>' + box(esc(c.answer ?? c.a))).join('')) +
        B('جولة جديدة', "BayanGames.start('" + kind + "')", 'primary'),
    )
  }
  return {
    menu,
    start,
    rounds,
    pick,
    next,
    turn,
    give: (k) => {
      hits += k
      next()
    },
    select: (i) => {
      selection = i
      board('حدّد البطاقة المقابلة.')
    },
    match,
  }
})()
function gamesPanel() {
  return BayanGames.menu() + Pulse.panel()
}

;
// ---- pulse.js ----
// One device, voluntary class totals. No network, identity or persistence.
const Pulse=(()=>{
 const panel=()=>D('تصويت الصف على هذا الجهاز',
 '<p>يعرض المُعلّم سؤالًا، ويرفع كل فريق يده عند خياره. سجّل عدد الأصوات لكل خيار ثم اكشف التفسير.</p><div id="voteRoot">'+B('ابدأ التصويت','Pulse.show(0)')+'</div>')
 function show(idx){
  const choices=course.axes.flatMap((_,i)=>bankFor(course,i,0).filter(it=>it.options?.length))
  if(!choices.length)return
  const x=choices[idx%choices.length]
  $('#voteRoot').innerHTML='<h3>'+esc(x.q)+'</h3>'+(x.passage?box(esc(x.passage)):'')+
    x.options.map((a,i)=>'<p><label>'+esc(a)+' <input class="voteCount" type="number" step="1" min="0" max="999" inputmode="numeric" value="0" style="width:6em"></label></p>').join('')+
    '<div class="actions">'+B('احسب الأصوات','Pulse.count()')+B('السؤال التالي','Pulse.show('+((idx+1)%choices.length)+')')+'</div><p role="status" id="voteTotal"></p>'+
    D('أظهر الإجابة والتعليل',esc(x.a)+' '+esc(x.rationale||''))
 }
 function count(){
  const nums=Array.from(document.querySelectorAll('.voteCount'),v=>v.valueAsNumber)
  $('#voteTotal').textContent=nums.every(n=>Number.isInteger(n)&&n>=0&&n<=999)?'مجموع الأصوات '+N(nums.reduce((a,b)=>a+b,0)):'أدخل عددًا صحيحًا بين ٠ و٩٩٩ لكل خيار.'
 }
 return {panel,show,count}
})()

;
// ---- transfer.js ----
const moreTransfer = {
  'f1-23': [
    [
      'لو صرّحت بفعل الوصيّة قبل «الصلاةَ الصلاةَ»، فهل يبقى الإغراء على صورته الاصطلاحية؟',
      'يظلّ الحثّ، لكنّ «الزما الصلاةَ» أمرٌ صريح. وفي الإغراء المكرّر يحذف العامل وجوبًا.',
    ],
    [
      'كيف تحذّر من التقاطع من غير أن تنصب اسم الضرر؟ بيّن موضعه.',
      'إيّاكم من التقاطعِ. جرَّ حرف الجرّ اسم الضرر وبقي «إيّاكم» في محل نصب.',
    ],
  ],
  'f1-33': [
    [
      'زعم قارئ أن «أطاع والده» في «نعم الولدُ ولدٌ أطاع والدَه» خبرٌ. ناقشه.',
      'الجملة تصف النكرة «ولدٌ»، وبها تخصّصت. خبر المخصوص على وجه الابتداء جملة المدح السابقة.',
    ],
    [
      'غيّر «لا حبّذا الكذبُ» إلى مدح صفتين معًا، وعلّل ما أبقيت.',
      'حبّذا الصدقُ والأمانةُ. حذفتُ «لا» للمدح وأبقيتُ «ذا» على صورته ملازمًا للفعل.',
    ],
  ],
  'f1-41': [
    [
      'اجعل «الهاشميّين» خبرًا بعد «نحن». هل يظلّ معنى الإصابة حاضرًا؟',
      'نحن الهاشميّون. صار إثبات النسب هو الحكم، وغاب خبر الإصابة الذي جاء بعد المختصّ.',
    ],
    [
      'اكتب إعلانًا باسم «شباب المستقبل» يخصّص ضمير المتكلّمين ويبيّن التزامًا.',
      'نحنُ، شبابَ المستقبلِ، نصونُ البيئةَ. «شبابَ» مختصّ مضاف، وجملة «نصون» خبر.',
    ],
  ],
  'f1-48': [
    [
      'قارن «فَرَّحَ الأبُ ابنَه» و«أَفْرَحَ الأبُ ابنَه» من حيث الوزن والأثر في التركيب.',
      'فعّل وأفعل. أدّت الزيادتان إلى التعدية، فصار الابن مفعولًا به في الجملتين.',
    ],
    [
      'حذف محرّر «مع زملائه» من «شارك الصبيّ مع زملائه في القطاف». هل بطل معنى المشاركة؟',
      'يبقى الطرف الآخر مفهومًا من «شارك» وإن لم يُسمَّ. أما «واصل القطاف» فيحتمل عمله وحده.',
    ],
    [
      'اختر بين «شرّق» و«قشّر» لإرشاد مسافر، ثم أعد بناء السياق ليصلح الآخر.',
      'شرّقْ حتى تبلغ النهر، فهو اتجاه. قشّرْ برتقالةً في استراحتك، فالمقصود إزالة الغلاف.',
    ],
  ],
  'f1-53': [
    [
      'أيصحّ ردّ «تَمَارَضَ» و«تَعَاوَنَ» إلى معنى واحد لاتّحاد وزنهما؟',
      'تمارَضَ الصحيحُ فأظهر ما ليس فيه، وتعاون الزميلان فاشتركا في عمل. السياق يمنع التسوية.',
    ],
    [
      'ماذا تكسب الصورة إذا عدل الواصف من «العشب أخضر» إلى «اخضرّ العشب بعد المطر»؟',
      'يخبر الوصف عن لون، ويجعل الفعل اشتداد اللون حدثًا له زمن وسبب محتمل.',
    ],
  ],
  'f1-57': [
    [
      'اكتب طلبًا يتبعه تقويم للرأي مستعملًا «استفعل» مرتين بمعنيين.',
      'استشرتُ المعلّمةَ فاستحسنتُ رأيَها. طلبتُ مشورتها ثم عددتُ رأيها حسنًا.',
    ],
    [
      'لماذا لا تُحسب التاء في «احمارّت» حرفًا رابعًا من أحرف الزيادة؟ اختبر بالحذف.',
      'نقول «احمارَّ الوجهُ». زالت علامة التأنيث وبقي بناء «افعالَّ» الدال على شدّة اللون.',
    ],
  ],
  'f1-66': [
    [
      'متى يُعَدّ قول المعلّم «أعِدْ» إيجازًا مخلًّا؟ حسّنه.',
      'إذا تعدّدت المهمات وجهل الطالب موضع الخطأ. يكفي «أعد قراءة العجز واضبط آخره».',
    ],
    [
      'اقترح إشارة تضبط الحوار من غير أن تقطع كلام أحد، ثم بيّن شرط نجاحها.',
      'ترفع رئيسة الجلسة بطاقة انتهاء الوقت. تنجح إذا اتُّفق مسبقًا على معناها ورآها المتحدث.',
    ],
  ],
  'f1-68': [
    [
      'كيف تدرس «إيّاك أقصد» مرةً من جهة النظم وأخرى من جهة تبويب علم المعاني؟',
      'أبحث أولًا أثر موقع المفعول في تخصيص المخاطَب بالقصد، ثم أدرج الظاهرة في مبحث التقديم والتأخير.',
    ],
  ],
  'f1-70': [
    [
      'اكتب حوارًا من فعلين يتبادل فيه الطفل والقرش موقع المسند إليه.',
      'سألَ الطفلُ القرشَ فأجابَه القرشُ. أُسند السؤال إلى الطفل والجواب إلى القرش.',
    ],
    [
      'انقض بالدليل قولًا يحصر المسند إليه في الاسم المرفوع.',
      'إنَّ الطفلَ غافلٌ. أُسندت الغفلة إلى الطفل على الرغم من نصب «الطفلَ» بإنّ.',
    ],
    [
      'أعد النقّاش إلى «نُقِشَ اسمُ بلادِك» واضبط اسمًا تبدّلت وظيفته.',
      'نَقَشَ النقّاشُ اسمَ بلادِك. صار «اسمَ» مفعولًا به منصوبًا بعدما كان نائب فاعل مرفوعًا.',
    ],
  ],
  'f1-77': [
    [
      'عدّل «في البيت طفلةٌ» ليصحّ البدء بالاسم مع الحفاظ على تنكيره.',
      'طفلةٌ صغيرةٌ في البيت. الوصف خصّص النكرة فسوّغ الابتداء بها.',
    ],
    [
      'اختلف اثنان في مَن يمرّض الأم لا في ماهيّة العمل. بأيّهما تبدأ ردّك، بالشخص أم بالعمل؟',
      'أقول «عليها تمريضُ الأمّ» وأشير للطفلة. أقدّم ما يعيّن صاحبة المهمّة لأنه موضع الخلاف.',
    ],
    [
      'صغ خبر فوز يشوّق السامع أولًا ثم صيغة تعجّل له البشارة.',
      '«واحدٌ من صفّنا نال الجائزة، هو أنت» يؤخّر الاسم. «فزتَ بالجائزة» يقدّم الخبر السار.',
    ],
  ],
  'f1-86': [
    [
      'لماذا لا نصف «أذقني حلاوة الرضا» بالكذب إذا لم ينل الداعي ما طلب؟',
      'تحقّق المطلوب أمر لاحق. العبارة تنشئ دعاءً ولا تدّعي حصول الرضا.',
    ],
    [
      'اختصر «بأيّة حال عدتَ يا عيدُ؟» بحذف النداء. ماذا يخسر الخطاب؟',
      'بأيّة حال عدتَ؟ يبقى الاستفهام، وتضيع التسمية الصريحة التي تجعل العيد مخاطَبًا.',
    ],
  ],
  'f1-93': [
    [
      'عدّل «إنّه عالمٌ بسياسة الملك» بما يلائم إنكارًا شديدًا ثم بيّن الإضافة.',
      'واللهِ إنّه لَعالمٌ بسياسة الملك. ضممتُ القسم واللام إلى إنّ لمواجهة شدّة الإنكار.',
    ],
    [
      'متى يكون «وصلتَ أوّلًا» فائدة خبر للمخاطَب نفسه؟',
      'إذا جهل ترتيبه في السباق وأخبره الحكم، فالمعلومة جديدة عليه وإن كان هو المتسابق.',
    ],
    [
      'ما الذي يفقده السامع لو اختُزل الشطر إلى «فحزنتُ لموتها»؟',
      'يبقى أصل الحزن ويغيب التقابل بين موتها الحقيقي وموته المعنوي وما يكشفه من شدّة الفقد.',
    ],
  ],
  'f1-106': [
    [
      'كتب طالب «هاذا أَسَدٌ» عروضِيًّا في الوصل. ما الذي أصاب فيه وما الذي أغفله؟',
      'أثبت ألف المدّ، وأغفل نون التنوين الساكنة، والصواب «هَاذَا أَسَدُنْ».',
    ],
    [
      'قارن عدد الحركات في «لَكَ» و«نَعَمْ». هل يكفي العدد لتحديد المقطع؟',
      'في كلٍّ حركتان، لكن الميم الساكنة جعلت «نَعَمْ» وتدًا مجموعًا و«لَكَ» سببًا ثقيلًا.',
    ],
    [
      'في بيت من ستّ تفعيلات متساوية العدد بين الشطرين، حدّد الحشو بالأرقام.',
      'الأولى والثانية والرابعة والخامسة حشو، لأن الثالثة عَروض والسادسة ضرب.',
    ],
  ],
  'f1-110': [
    [
      'أكمل مخطّط شطر وافر تام يبدأ بـ«مفاعلتن» مرتين، ثم حوّله إلى مجزوء.',
      'أضيف «فعولن» للتام، وأحذفها في المجزوء، وأجري ذلك في شطرَي البيت.',
    ],
    [
      'لماذا لا يكفي عدّ حروف «مُفَاعَلَتُنْ» للتعرّف إلى العَصْب؟',
      'الحروف باقية في «مُفَاعَلْتُنْ». الفارق سكون اللام بعد أن كانت متحرّكة.',
    ],
  ],
  'f1-115': [
    [
      'قيّم قولًا يعدّ «فاعلاتن» الأولى وحدها دليلًا كافيًا على تمام الرمل.',
      'تبدأ بها الصورتان. يجب عدّ التفعيلات في كل شطر، فالتام ثلاث والمجزوء اثنتان.',
    ],
    [
      'ردَّ «فَعِلَاتُنْ» إلى أصلها في الرمل وفسّر موضع الساكن المستعاد.',
      'أُعيد الألف بعد الفاء فتصير «فَاعِلَاتُنْ». المحذوف ثاني التفعيلة لا آخرها.',
    ],
  ],
  'f2-134': [
    [
      'لو أجاب الحارث بنعم عن «أعربيٌّ أنت أم أعجميٌّ؟»، فهل يكفي جوابه؟ علّل.',
      'لا يعيّن «نعم» أحد البديلين، والمطلوب في التصوّر تعيين أحدهما، كقوله «عربيٌّ».',
    ],
    [
      'صُغ سؤالين جوابهما «عالجتُ المريضَ»، أحدهما عن الفاعل والآخر عن المفعول به.',
      'مَن عالجَ المريضَ؟ ومَن عالجتَ؟ في الأوّل يُطلب تعيين المعالِج وفي الثاني تعيين مَن وقع عليه العلاج.',
    ],
  ],
  'f2-146': [
    [
      'في مشهد يبتعد فيه إبراهيم عن أمّه، اقترح أداتين للنداء وأيهما أقلّ حسمًا في تقدير المسافة.',
      'تقول «أيا إبراهيمُ» أو «يا إبراهيمُ». الثانية لا تحسم البُعد لأنها تستعمل للقريب أيضًا.',
    ],
    [
      'حوّل «يا إبراهيمُ» إلى نداء بالكنية «أبو خالد» مع تعليل الضبط.',
      'يا أبا خالدٍ. المنادى مضاف منصوب بالألف لأنه من الأسماء الخمسة، وخالد مضاف إليه.',
    ],
  ],
  'f2-155': [
    [
      'استبعد لفظ القسم من «أقسم بالله إنّي ما رأيتُه». ما الذي بقي من وسائل تقوية النفي؟',
      'إنّي ما رأيتُه. بقي التوكيد بإنّ، أمّا «ما» فللنفي.',
    ],
    [
      'حوّل «تاللهِ لقد تفحّصتُ ملامحك» إلى قسم على نفي الفعل. أيّ الأدوات أسقطت؟',
      'تاللهِ ما تفحّصتُ ملامحك. حذفتُ اللام وقد اللتين أكّدتا الماضي المثبت وأدخلتُ «ما».',
    ],
  ],
  'f2-165': [
    [
      'ضع «إنْ» مكان «متى» في وصيّة البحر. ما الذي يتغيّر في المعنى؟',
      'إنْ تُهْمِلْهُ يُهْمِلْكَ. يبقى الجزم والربط، وتغيب دلالة «متى» الصريحة على الزمن.',
    ],
    [
      'صحّح «إنْ تزرعْ خيرًا ستحصدُ خيرًا» بطريقتين تبيّنان أثر السين.',
      'إن تزرعْ خيرًا فستحصدُ خيرًا، أو إن تزرعْ خيرًا تحصدْ خيرًا. تلزم الفاء مع السين، ويُجزم المضارع المجرّد هنا.',
    ],
  ],
  'f2-181': [
    [
      'كيف تفسّر بقاء الواو في «يَقُولُ» مع أنّها عُرضة للقلب في «قَالَ»؟',
      'كانت القاف ساكنة في «يَقْوُلُ» فنُقلت إليها ضمّة الواو. وفي «قَوَلَ» سبقت الواوَ المتحرّكةَ فتحةٌ فقلبت ألفًا.',
    ],
    [
      'يدّعي زميل أنّ المحذوف في «يَعِدُ» و«بِعْ» هو أوّل الجذر. اختبر بالردّ إلى الأصل.',
      'وَعَدَ يكشف حذف فاء الفعل، ويَبِيعُ يكشف حذف العين اليائية من «بِعْ»، فالموضعان مختلفان.',
    ],
  ],
  'f2-188': [
    [
      'هل تفكّ الإدغام في «ضَلَّ» إذا أسندته إلى الغائبة المفردة؟ استدلّ بالمقارنة مع المتكلّم.',
      'ضَلَّتْ بتاء التأنيث الساكنة، وضَلَلْتُ بتاء الفاعل المتحرّكة. الثانية وحدها تُوجب الفكّ هنا.',
    ],
    [
      'أعد كتابة «اُرْدُدِ الأمانةَ» بالإدغام. ما مصير همزة الوصل في الفعل؟',
      'رُدَّ الأمانةَ. تحرّكت الراء بنقل الضمة إليها فاستُغني عن همزة الوصل.',
    ],
  ],
  'f2-198': [
    [
      'غيّر «لا تظلموا الموتى» ليصبح ثناءً خبريًّا على المخاطَبين من غير تبديل الفعل.',
      'أنتم لا تظلمون الموتى. ثبتت النون مع لا النافية، فأصبح الكلام خبرًا يمكن اختباره.',
    ],
    [
      'حوّل «نِعمَ الخُلُقُ الوفاءُ» إلى تعجّب. هل تغيّر قسم الإنشاء؟',
      'ما أجملَ الوفاءَ! تغيّر المدح إلى التعجّب، وبقي الإنشاء غير طلبيّ.',
    ],
  ],
  'f2-200': [
    [
      'خاطب غائبًا بوصيّة «عليك بالمعروف» مستعملًا المضارع، ثم علّل ضبطه.',
      'لِيَلْزَمْ خالدٌ المعروفَ. جُزم المضارع بالسكون لدخول لام الأمر.',
    ],
    [
      'قرأتَ «لا تُكْثِرِ الكلامَ» بالكسر، فأنكر زميلك الجزم. بيّن عامل الجزم وفسّر الفرق بين الوقف والوصل.',
      'لا الناهية تجزم المضارع، فنقف «لا تُكْثِرْ». وفي الوصل كُسرت الراء للتخلّص من التقاء الساكنين.',
    ],
  ],
  'f2-223': [
    [
      'احذف «يا أبا مالك» من كلام إسحاق في نهاية ص٢٢٣. كيف يتأثّر فهم تحوّل الأدوار؟',
      'يبقى «فقلت له» دليلًا على عودة إسحاق إلى الكلام، وتغيب كنية الأخطل التي توضح أنه صار المخاطَب بعد أن كان المنادِي.',
    ],
    [
      'هل يستحيل أن يكون «أيا قبرَ مَعْنٍ» نداءً لمجرّد لفت الانتباه؟ علّل من طبيعة المنادى.',
      'القبر جماد لا يسمع، فلا يُنتظَر التفات حقيقي. توجيه الخطاب إليه يستحضر الغائب ويظهر اللوعة.',
    ],
  ],
  'f2-232': [
    [
      'حوّل «رحم اللهُ فلانًا» إلى صيغة صريحة في الدعاء ثم قارن الصورتين.',
      'اللهمّ ارحمْ فلانًا. ظهر الطلب في صيغة الأمر الموجّه إلى الله، وقد أدّاه الماضي في العبارة الأولى.',
    ],
  ],
  'f2-236': [
    [
      'اقترح كيف يختبر طالب الموسيقى شهادة السيرافي عن صلة الإيقاع بالعروض.',
      'يلقي بيتين من بحر واحد مع طرق منتظم ويقارن عودة النمط رغم اختلاف الكلمات. التجربة تشرح الصلة ولا تثبت الرواية التاريخية.',
    ],
    [
      'لو حُذف تعليق الراوي على مصير الرجلين، فأيّ دليل يبقى على مفاضلتهما بين العلم والعقل؟',
      'يبقى اختلاف الوصفين في تقديم إحدى الخصلتين على الأخرى. أمّا ربط ذلك بالمصير فمن تفسير الراوي.',
    ],
  ],
  'f2-239': [
    [
      'رفض متعلّم الوقوف في التقطيع عند «وَشْـ» لأنها بعض كلمة. كيف تقنعه؟',
      'أفكّ شين «والشّمس» المشدّدة عند الوصل. تُغلق الأولى المقطع الطويل الأخير من مستفعلن، وتبدأ الثانية ما بعده.',
    ],
    [
      'اختار منشد بيتًا منهوكًا وآخر مشطورًا. كم تفعيلة يحتاج لإعادة كلّ منهما إلى عدد التام؟',
      'يحتاج المنهوك إلى أربع تفعيلات إضافية والمشطور إلى ثلاث، لأن الرجز التام ست تفعيلات في البيت.',
    ],
  ],
  'f2-246': [
    [
      'ما أثر إغفال نون التنوين في وزن «أيا واهًا» عند الوصل؟',
      'تضيع النون الساكنة التي تغلق «هَنْ» وتحقّق طول المقطع الرابع في «مفاعيلن».',
    ],
    [
      'أخطأ ناسخ فجعل «مفاعيلُ» مكافئةً لـ«فعولن». بيّن الحرف الذي يمنع التكافؤ.',
      'بقيت اللام المتحرّكة في مفاعيلُ. وحين يُحذف السبب الأخير كلّه لا النون وحدها تبقى مفاعي المكافئة لفعولن.',
    ],
  ],
  'f2-251': [
    [
      'لو اكتفى إسماعيل بتكرار المبلغ بعد الاستكثار، فأيّ حجة يفقدها؟',
      'يفقد بيان أوجه الحاجة. فصلُ الدَّين وتزويج الأبناء وتملّك الأرض يبرّر المبلغ بأسباب محدّدة.',
    ],
    [
      'أعد نداء الخليفة من غير اللقب مستعملًا «الخليفة» مع أل. ماذا يتبدّل نحويًّا؟',
      'يا أيّها الخليفةُ. توسّطت «أيّ» منادًى مبنيًّا على الضم، وتبعها الاسم المرفوع بدل المنادى المضاف المنصوب.',
    ],
    [
      'حوّل «أَفَأُوجِزُ أم أُطْنِبُ؟» إلى سؤال تصديق بـ«هل» عن الإيجاز وحده مع إبقاء المضارع.',
      'هل أُوجِزُ؟ بقيت همزة المضارعة وحدها وحلّت «هل» محلّ همزة الاستفهام لطلب التصديق.',
    ],
    [
      'اخطّ «مِنْ قِصَّةٍ» كما تُنطق موصولة بما بعدها، ثم حدّد الفرقين عن الرسم الإملائي.',
      'مِنْ قِصْصَتِنْ. فُكّت الصاد المشدّدة، وظهرت التاء المنطوقة مع نون التنوين الساكنة.',
    ],
  ],
}

;
// ---- literary.js ----
// Supplement to transferTasks. A null slot has an existing prompt at the same index.
const literaryTransfer = {
  'm1-12': [
    [
      'لو بدأ كاتب السيرة من مجلس سيف الدولة وأغفل السماوة، فأيّ جانب من نجاح الشاعر سيبقى بلا تفسير؟',
      'يظهر تقدير الأمير لشعره، وتغيب خبرة السماع من الأعراب التي صقلت ملكته اللغوية في صباه.',
    ],
    [
      'احذف الاستثناء من «يا أعدل الناس إلّا في معاملتي». كيف سيتلقّى الأمير الكلام؟',
      'يبقى «يا أعدل الناس»، فيسمع الأمير ثناءً مطلقًا في النداء. ويعيد الاستثناء إلى الثناء عتابًا يطالبه بإنصاف الشاعر.',
    ],
  ],
  'm1-22': [
    [
      'ما الذي يتيح لقارئ لم يفقد جدّته أن يستشهد بمطلع المرثية في مصاب آخر؟',
      'يتأمّل المطلع تقلّب الأحداث ومصير الإنسان قبل تسمية الفقيدة، فيتّسع لتجارب فقد شتّى.',
    ],
    [
      'أيثبت انتظام القافية أنّ بناء المرثية كلّه تقليدي؟ اختبر الحكم من الخاتمة.',
      'القافية سمة موسيقية. أمّا اختيار الفخر في موضع يُنتظر فيه العزاء فيكشف حرية الشاعر في ترتيب المعاني.',
    ],
  ],
  'm1-24': [
    [
      'أعجب قارئ بعزم المتنبّي، وردّد آخر حكمته عند الشدّة. انسب كل استجابة إلى التفسير الأقرب.',
      'الأولى أقرب إلى أحمد أمين لأنّ القارئ يتطلّع إلى قوّة الشاعر، والثانية إلى شكيب أرسلان إذ يجد القارئ عبارة لتجربته.',
    ],
    [
      'هل يتساوى وقع خاتمة المرثية على من قرأ عنوانها وحده ومن أُخبر مسبقًا بالفخر؟',
      'قد يفاجأ الأول بانصراف الشاعر عن العزاء، أمّا الآخر فقد يبحث منذ المطلع عن بوادر الفخر. تغيّر الخبر السابق أفق الانتظار.',
    ],
  ],
  'm1-28': [
    [
      'صحّح خريطة أدبية تُبقي قرطبة وحدها مركزًا للشعر في عصر الطوائف.',
      'أضيف إشبيلية وغرناطة. فتعدّد البلاطات أتاح للشعراء مجالس جديدة خارج العاصمة القديمة.',
    ],
    [
      'كيف تختبر أثر الغناء في موشّح معروض عليك دون تسجيل صوتي؟',
      'أتتبّع تكرار المقاطع وتوزّع القوافي وأقرأها موزونة. يكشف انتظام العودة قابليّة التلحين، ولا يحدّد اللحن التاريخي.',
    ],
    [
      'اكتب خبر وصول رسول مرّة بسجع وأخرى بعبارة مرسلة، ثم اختر الأنسب لسجلّ الديوان.',
      '«حلّ الرسول، فزال الذهول». وفي السجلّ «وصل الرسول صباح اليوم». الثانية تضبط الزمن وتستغني عن وصف مشاعر الكاتب.',
    ],
  ],
  'm1-38': [
    [
      'اجعل الندى نفسه قرينة فرح ثم قرينة حزن. كيف تغيّر المعنى؟',
      'في الفرح هو حَلْيٌ يزيّن الزهر، وفي الحزن دمع يتساقط من عيونه. تبدّلت الصورة بتبدّل حال الناظر.',
    ],
  ],
  'm1-42': [
    [
      'ماذا يحدث لتوقّع القارئ لو سُمّي أبو الفتح عند دخوله كل مجلس؟',
      'يضعف ترقّب كشف شخصيته، وينتقل الفضول إلى الحيلة التي سيستعملها هذه المرّة.',
    ],
    [
      'صمّم اختبارًا يبيّن إن كان السجع يسهم في نجاح الكُدية.',
      'أروي خطاب الاستعطاف بصيغتين تتّفقان في المضمون، إحداهما مسجوعة. أقارن ما تذكّره السامعون وما حملهم على التعاطف في كل رواية.',
    ],
  ],
  'm1-47': [
    [
      'قارن أثر «كأنّه يفهم» بعبارة «كان يفهم». ما الذي يتغيّر في صورة الراوي؟',
      'التشبيه يفضح تردّد الراوي في تقدير الشاب، والجزم يوحي بأنّه عرف قدرته منذ البدء.',
    ],
    [
      'اعترض على من استنتج تفوّق جرير المطلق من وصف شعره بالرِّقّة.',
      'الرقة معيار يناسب النسيب، وتؤخذ الجزالة في الحسبان عند الفخر، فيمكن أن تتبدّل المفاضلة باختلاف الغرض.',
    ],
    [
      'اقترح موضعًا لقطع الحكاية يجعل القارئ أميل إلى تصديق خبر العجوز. وعلّل.',
      'أقف عند عطاء القوم، قبل أن يستدعي عيسى معرفته القديمة بالشاب، فتبقى رواية الشاب بلا معارض.',
    ],
  ],
  'm1-55': [
    [
      'اكتب بلغة التصوير ثلاث لقطات تُظهر انتقال بؤرة السرد في مطلع الصحارية.',
      'لقطة واسعة للركب يدخل صحار، وأقرب لحلقة الناس في الطريق، ثم لقطة للشيخ وهو يتكلّم، فيتحدّد مصدر الفضول.',
    ],
    [
      'ما الذي قد يكسبه الشيخ حين يسمع الناس وصاياه لابنه قبل أن يسمعوا شكواه؟',
      'يتعرّفون إليه أولًا أبًا حريصًا على ابنه، فيتهيّؤون للتعاطف مع محنته حين يصف زوال الغنى.',
    ],
    [
      'اقترح عنوانين للنهاية، أحدهما بلسان هلال قبل القيلولة والآخر بعدها.',
      '«لقاء الصديق» لفرحه بالتعرّف إلى أبي الهيثم، ثم «رفيق أفلت خفيةً» لتحوّل الألفة إلى حيرة.',
    ],
  ],
  'm1-63': [
    [
      'اكتب مفتتحًا يضع حكاية صحار على لسان راوٍ ثانٍ. من يملك خبر المشاهدة؟',
      '«أخبرني هلال بن إياس أنّه دخل صحارًا مع ركب». ينقل المتكلّم عن هلال، ويظل هلال صاحب المشاهدة داخل الحكاية.',
    ],
    [
      'هل يكفي اختلاف اسم المدينة لنقض رأي مرتاض في تكرار بناء المقامات؟',
      'تغيّر المكان قد يترك نظام اللقاء والخطبة والعطاء والكشف على حاله. يحتاج الاعتراض إلى بيان أثر المكان في تغيير سير الفعل.',
    ],
  ],
  'm1-65': [
    [
      'أيّ حلقة دلالية تصل المكان بالكلام في تاريخ لفظ «المقامة»؟ وضّحها بمشهد.',
      'الجماعة الجالسة فيه. يمكن أن نسمّي مجلسهم، ثم أهله، ثم الموعظة التي يسمعونها باللفظ نفسه.',
    ],
    [
      'كيف ترسم خريطة لحركة الراوي من غير أن تخلطها بخريطة المدن العُمانية؟',
      'أجعل صحار الإطار، وأرسم داخلها خطًّا من طريق الدخول إلى تجمّع السامعين فموضع القيلولة. تمثّل الأسهم تتابع الحكاية لا مسافات حقيقية.',
    ],
  ],
  'm1-72': [
    [
      'لو صُوّرت الترجمة بوعاء مغلق بدل النهر، فأيّ دور للعلماء سيخفى؟',
      'يوحي الوعاء بالحفظ. أمّا النهر المتجدّد فيُعين على تصوّر إضافة الشرح والتأليف إلى ما نُقل.',
    ],
    [
      'رتّب بحسب قوة الدلالة على مسار النقل دليلين، وجود تجارة ووجود كتاب مترجَم موثّق.',
      'الكتاب شاهد مباشر على انتقال مادته بالترجمة. التجارة تهيّئ الاتصال، ولا تعيّن وحدها المادة التي انتقلت.',
    ],
  ],
  'm1-76': [
    [
      'كيف تردّ على من عيّن فاعل «يخشى» اعتمادًا على قرب الاسم من الفعل؟',
      'العلامة الإعرابية تحسم العلاقة. لفظ الجلالة منصوب على المفعولية و«العلماءُ» فاعل مؤخر مرفوع.',
    ],
    [
      'حدّد ما يقابل العمل والربح في صورة التجارة الواردة في الآيتين ٢٩ و٣٠.',
      'تقابل التلاوة والصلاة والإنفاق ما يقدّمه التاجر، ويقابل توفية الأجور والزيادة من الفضل ما يرجوه من ربح.',
    ],
    [
      'أيّ فرق زمني تكشفه المقارنة بين حمد أهل الجنّة وطلب الرجوع؟',
      'يحمد أهل الجنة على زوال حزن مضى، ويتمنى الآخرون عودة زمن العمل الذي انقضى. يظهر أثر اغتنام الفرصة أو تفويتها.',
    ],
  ],
  'm1-81': [
    [
      'راجع عنوانًا صحفيًّا يقول «الجاحظ يثبت ولادة الأفعى من الأُرْوِيّة».',
      'أقترح «الجاحظ يمحّص روايات متعارضة عن الأُرْوِيّة». لفظ الإثبات يتجاوز موقفه المتحفّظ من الخبر.',
    ],
    [
      'اكتب ردًّا يصلح خاتمة للمتفاخرَين باليقين والشكّ.',
      'هاتِ حجّتك يا صاحب اليقين، وعيّن موضع الريبة يا صاحب الشكّ. فلكلّ موقف قدره بما يسنده.',
    ],
  ],
  'm1-86': [
    [
      'لماذا يقوّي ذكر النظّام إلى جانب أرسطو حجة استقلال الجاحظ؟',
      'لم يقتصر الجاحظ على نقد واحد ممّن أفاد منهم، بل راجع رأي أرسطو ورأي النظّام، فتكرّر الدليل على استقلال حكمه.',
    ],
    [
      'رأيت قارئًا يراجع مصدر الخبر ثلاث مرات. هل يسوغ وصفه بالشكّ في كلّ شيء؟',
      'تتعلّق المشاهدة بخبر واحد. أحتاج إلى مواقف متنوّعة ومعرفة سبب المراجعة قبل تعميم السلوك.',
    ],
  ],
  'm1-89': [
    [
      'لو سلّم محاور بوجوب الاعتبار وأنكر الحاجة إلى معرفة القياس، فما الحلقة التي تناقشه فيها؟',
      'أناقش معنى الاعتبار عند ابن رشد. متى كان انتقالًا من معلوم إلى مجهول وجب فحص الطريق الذي يصحّ به هذا الانتقال.',
    ],
    [
      'اقترح ردًّا على رفض أداة للنظر بسبب هوية صانعها.',
      'أفحص صلاح الأداة للغرض وصحّة استعمالها، كما أفحص آلة الصنعة. اختلاف صاحبها عنّي لا يحسم قيمة عملها.',
    ],
  ],
  'm1-91': [
    [
      'وجد باحث آية واحدة في بابين فحسبها شاهدين مستقلّين. صمّم سجلًّا يصحّح العدّ.',
      'أخصّص صفًّا واحدًا لاسم السورة ورقم الآية، ثم أثبت فيه البابين ووجه الصلة بكلّ منهما. يتعدّد التصنيف ويبقى الشاهد واحدًا.',
    ],
  ],
  'm1-100': [
    null,
    null,
    null,
    null,
    [
      'اختبر الرأي القائل إنّ تأمّل فناء النعيم وُلد مع الترف العبّاسي.',
      'يذكر التمهيد تأمّل الفناء قبل الإسلام. أسهم الترف العبّاسي في اتّساع الوعظ فكان من دوافع انتشاره في عصره.',
    ],
  ],
  'm1-104': [
    [
      'لماذا لا يكفي الاستشهاد بلفظ «ذنوبي» وحده لإثبات اليأس في مناجاة أبي نواس؟',
      'الاعتراف بالذنب مقدّمة للرجاء في سعة العفو، واقتطاعه يحجب اتّجاه الدعاء إلى المغفرة.',
    ],
    [
      'استبدل أمر «تصبّر» بجملة «الصبر محمود». ماذا تخسر الموعظة؟',
      'يظلّ الثناء على الصبر، ويخفّ إحساس السامع بأنّه مدعوّ شخصيًّا إلى مجاهدة رغبته.',
    ],
  ],
  'm1-107': [
    [
      'اكتب عبارة توظّف لفظَي المعرفة والنكرة لوصف تحوّل صداقة، وفسّر الطرافة.',
      '«كان وجهي عند صديقي معرفةً، فصرتُ عنده نكرةً». تُنقل المفارقة بين التعريف والتنكير من النحو إلى فقدان المنزلة عند صديق.',
    ],
  ],
  'm1-115': [
    null,
    null,
    null,
    null,
    [
      'كيف تنقل التأبين من رثاء شخص إلى رثاء مدينة؟ اكتب مثالًا من إنشائك.',
      'أستدعي فضائل المدينة في صورة أفعال أهلها، مثل «كانت تفتح للغريب أبوابها، وتُجلس طالب العلم في صدر مجالسها».',
    ],
  ],
  'm1-120': [
    [
      'صغ اعتراضًا على نصيحة الغريب بأن يلوذ بالصمت ليحظى برضا الناس.',
      'يصف التوحيدي الغريب إذا سكت بالحيرة، فلا يرفع الصمت عزلته ولا يضمن له رضا الناس.',
    ],
    [
      'أيّ أثر يضيع إذا اختُصرت عبارة «إن حضر كان غائبًا» إلى «أهملوه»؟',
      'تصرّح العبارة البديلة بفعل الآخرين، وتفقد الدهشة التي تدفع القارئ إلى التمييز بين وجود الغريب في المكان وضآلة أثره.',
    ],
  ],
  'm1-124': [
    [
      'استخرج من صورة العماد نتيجة يدعمها التشبيه، وأخرى تحتاج إلى دليل مستقلّ.',
      'يقرب التشبيه أثر دعم المرأة في استقرار الأسرة. أمّا تحديد مهنة بعينها تلائمها فيحتاج إلى نظر في استعدادها وظروفها.',
    ],
    [
      'أعلنت مؤسّسة فتح باب المشاركة من دون إتاحة التدريب. ما الذي ينبغي أن يسأله المحقّق قبل الحكم بنجاح المبادرة؟',
      'يسأل عمّن حصل على فرصة التأهّل، وعن العقبات التي واجهت الراغبات، ليميّز إتاحة التسجيل من القدرة الفعلية على المشاركة.',
    ],
  ],
  'm1-126': [
    [
      'لو افتتح الراوي المشهد بتفسير ما حدث لفاطمة بدل سؤال إسماعيل، كيف يتغيّر موقع القارئ؟',
      'يسبق القارئ إسماعيل إلى المعرفة، بينما يجعله السؤال يكتشف معه حال فاطمة ويشاركه اضطرابه.',
    ],
    [
      'وازن بين تحطيم القنديل وانقطاع كلام إسماعيل من حيث أثرهما في الصراع.',
      'صعّد إسماعيل المواجهة حين ضرب القنديل بعصاه، ثم عجز عن إتمام كلامه مع هجوم الجموع، فضاعت فرصة شرح موقفه.',
    ],
  ],
  'm1-129': [
    [
      'ضع عنوانًا يجمع بين صورتَي السكة وقبعة الأمل، ثم فسّره.',
      '«بين التمنّي والتوجيه». نُخفي المستقبل عن أنفسنا بقبعة الأمل حين نكتفي بالتمنّي، وتوحي السكة بإمكان توجيه مسارنا بالعمل.',
    ],
    [
      'طُلب منك إكمال تشبيه صناعة المستقبل بالنسيج. ما المقابل المقترح للخيوط والنسّاج والثوب؟',
      'الخيوط موارد العمل، والنسّاج مواطن يُحسن استخدامها، والثوب ثمرة جهده. يبيّن الترابط حاجة المورد إلى المهارة.',
    ],
  ],
  'm1-132': [
    [
      'في متحف آلة قديمة بجوار تسجيل حديث. أيّ استنتاج تاريخي يجب تجنّبه؟',
      'لا يثبت قِدم الآلة أنّ اللحن المسجّل عُزف عليها زمن صنعها. يحتاج الربط بين اللحن والآلة إلى شاهد مؤرّخ.',
    ],
    [
      'لماذا قد يخطئ من يصنّف فنون البحر اعتمادًا على مكان الأداء وحده؟',
      'قد يجري العمل واستقبال العائدين في بيئة بحرية واحدة. يُبحث في مناسبة الإيقاع والحركة لتحديد وظيفة الفنّ.',
    ],
  ],
  'm1-138': [
    [
      'لديك موضوعان «اسرد تجربة المناظرة» و«ناقش جدواها». اقترح لكلّ منهما جملة افتتاحية تكشف نوعه.',
      'للسرد «حين نادى المحكّم اسمي أمسكتُ بورقتي المرتجفة». وللمناقشة «إلى أيّ حدّ تعلّمنا المناظرة الإصغاء إلى الرأي المخالف؟».',
    ],
    [
      'كيف تعيد تنظيم فقرة تبدأ بحلّ لمشكلة ثم تقفز إلى مشكلة أخرى دون تفسير؟',
      'أقدّم المشكلة الأولى وأحدّد سببها، ثم أصل الحلّ بالسبب. أنقل المشكلة الأخرى إلى فقرة جديدة وأبيّن صلتها بالأولى أو أحذفها إن خرجت عن الموضوع.',
    ],
  ],
  'm1-143': [
    [
      'اختصر كاتب نصًّا من ٢٤٠ كلمة إلى ٦٠ وحذف النتيجة. قيّم عمله واقترح إصلاحًا.',
      'بلغ ربع الحجم وأخلّ بالمقصد. يختصر تفصيلًا فرعيًّا ويعيد النتيجة موصولة بمقدّماتها.',
    ],
    [
      'انقد خلاصة «أجاد المتنبّي محاكاة القدامى». أضف ما ينقصها بأقلّ الألفاظ.',
      'تحصر قدرته في المحاكاة وتغفل الإضافة. أقترح «استوعب المتنبّي تراث القدامى وجدّد فيه».',
    ],
  ],
  'm1-146': [
    [
      'أيّهما أولى بالحذف عند ضيق المساحة، صورة العماد أم صلة الأسرة بالمجتمع؟ برّر.',
      'تُختصر الصورة مع إبقاء دلالتها، لأنّ الأسرة هي الحلقة التي يصل بها الكاتب إنصاف المرأة بإصلاح المجتمع.',
    ],
    [
      'راجع هذه الخلاصة «يرى الكاتب ضرورة إعداد المرأة، وأرى أن التدريب يكفي».',
      'أحذف تعليق الملخِّص وأردّ إلى الكاتب شرطًا آخر، فيصبح النصّ «يدعو الكاتب إلى إعداد المرأة وإتاحة فرص المشاركة لها».',
    ],
  ],
  'm1-150': [
    [
      'حوّل سؤال «لِمَ تهدر وقتك بعد الدوام؟» إلى سؤال تحقيق محايد، وبيّن أثر التعديل.',
      '«كيف وزّعت وقتك بعد الدوام أمس؟» يحدّد فترة يمكن تذكّرها ويترك للمجيب وصف نشاطه من غير افتراض الإهدار.',
    ],
    [
      'قال طالب إن المساء يتّسع لهواياته، وقال آخر إن الواجبات تستغرق مساءه. صغ مدخلًا لتحقيق يراعي حدود هاتين الشهادتين.',
      'يرى أحد الطالبين أنّ المساء يتّسع لهواياته، ويجد الآخر أنّ الواجبات تستأثر به. فكيف يختلف توزيع الوقت بينهما؟',
    ],
  ],
  'm1-153': [
    [
      'اقترح وقفة في «فماتت سرورًا بي فمتّ بها غمًّا» وبيّن أثرها في السامع.',
      'أقف وقفة قصيرة بعد «بي» لتمييز موت الجدّة من موت الحفيد المجازي، ثم أخفض النبرة عند «غمًّا» لإبراز انقلاب الفرح.',
    ],
    [
      'صف نبرة سؤال ليلى عن الدموع إذا صدر عن استغراب ثم عن عتاب. أيهما ترجّح في ضوء ردّ قيس؟',
      'أُظهر الدهشة عند سؤالها «أمن فرح» في الاستغراب، وأشدّد على الدمع بنبرة لوم في العتاب. أرجّح الاستغراب، فقيس يفسّر تأثّره بما أصاب ليلى من سقم وذبول.',
    ],
  ],
  'm1-159': [
    [
      'قال متدرّب «أنا قنوع، فلا حاجة إلى تعلّم صنعة». ناقشه في ضوء المعنيين.',
      'قد تمنع القناعة الطمع في كسب الآخرين، أمّا ترك اكتساب المهارة مع القدرة عليه فيجعلها ستارًا للكسل.',
    ],
  ],
  'm1-161': [
    [
      'نمِّ العبارة «في النص طباق» مستعينًا بالبيت العاشر من مرثية الجدّة.',
      'يقابل المتنبّي بين «الصغرى» و«العظمى»، فيقيس فراق السفر بفراق الموت ويكشف تبدّل نظرته إلى شدّة المصاب.',
    ],
    [
      'اقترح حدًّا فاصلًا بين الوصف والاسترجاع في تحليل «غرناطة»، واذكر دليلك.',
      'أجعل استدعاء دمشق حدًّا تحليليًّا. فحين يستثير الحاضر ذكرى مكان غائب ينتقل الشاعر من متابعة الدليلة إلى قراءة ماضيه في ملامحها.',
    ],
  ],
}

;
// ---- prose.js ----
// Extension tasks use the same order as src/m2.json. Illustrative answers admit other supported readings.
const proseTransfer = {
  'm2-12': [
    [
      'أطال شاعرٌ سطرًا من تفعيلة رمل واحدة إلى أربع. ما الذي يبقى للأذن، وما الذي قد يتغيّر في الإلقاء؟',
      'تبقى وحدة «فاعلاتن» مسموعة، وقد يتأخر الوقف فيطول النَّفَس. لا نحدّد الانفعال من العدد وحده.',
    ],
    [
      'لو قيل «غمرت مياه دجلة البيوت» فما الذي يضيع من صورة الفيضان عند نازك؟',
      'يبقى الخبر وتغيب صورة العاشق الذي يلفّ يديه حول المدينة. يضيع التوتر بين حنان العناق وخطر الفيضان.',
    ],
    [
      'عدّ قارئ «قُبَلًا طينية» تعميةً. اختبر رأيه بقرينة من حادثة الفيضان.',
      'يوفّر طين الفيضان قرينة تربط القُبَل بالماء الذي يغمر المدينة. ويمكن فهم الصورة في سياق تشخيص النهر عاشقًا.',
    ],
  ],
  'm2-30': [
    [
      'اقترح عنوانًا يجمع طرْق الجدار وهطول المطر، وبرّر اختيارك.',
      '«موعد يطرق الجدار». صار صوت الصديق دعوة إلى قراءة القصيدة كلما عاد المطر.',
    ],
    [
      'ما وجه المفارقة في وضع رسالة السيّاب إلى جانب مشهد تشييعه؟',
      'يتواضع السيّاب في عرض قصيدته، فيما يصوّر الكاتب الشتاء نفسه باكيًا يوم تشييعه. توحي المقابلة بعظمة أثر الشاعر في نظر الكاتب.',
    ],
  ],
  'm2-34': [
    [
      'هل يكفي تعداد المدن التي زارها الرحبي لإثبات حركة قصيدته؟ اقترح دليلًا نصيًّا.',
      'الرحلات قرينة من سيرته. يُختبر أثرها بتتبّع انتقال النظر في «مطرح» من مشهد الساحل إلى وجوه الناس.',
    ],
    [
      'دافع عن إمكان تقليد المجدّدين أنفسهم.',
      'إذا اتخذ الشاعر توزيع التفعيلات وصفةً ملزمةً أعاد سلطة النموذج القديم في ثوب جديد. العبرة بما تفعله لغته وصوره.',
    ],
  ],
  'm2-38': [
    [
      'صغ مناجاة لمن يمدّ يده إلى الباب ثم يسحبها، تكشف دافعين متعارضين.',
      '«وراء الباب أخي ينتظر اعتذاري. كيف ألقاه وقد أنكرتُ حقّه أمام الناس؟» تتنازع الشخصية رغبة الصلح والخجل.',
    ],
    [
      'لِمَ لا يصحّ وصف تجربة النقّاش وتجربة جورج أبيض بلفظ «الاقتباس» وحده؟',
      'ينصبّ الاقتباس عند النقّاش على عمل لموليير، أما تجربة أبيض فتبرز تعلّم أصول الأداء المسرحي.',
    ],
    [
      'هل يخرج «مسافر ليل» من دائرة المأساة لمجرّد أن موقفًا يُضحك المتفرّج؟',
      'قد تؤدّي المفارقة المضحكة إلى زيادة الإحساس بقسوة المصير. يُحكم بالنظر إلى مسار الصراع وخاتمته.',
    ],
  ],
  'm2-43': [
    [
      'أيّهما أصلح لإقناع المتردّد بطول النوم، حكاية الراعي أم تغيّر هيئة الفتية؟',
      'اللحية والأظافر شاهدان حاضران. تقرّب الحكاية إمكان فقدان الإحساس بالزمن، ولا تضبط مدّة نوم الفتية.',
    ],
    [
      'ماذا يخسر المشهد لو رأى القادمون الفتية قبل أن تُسمَع الضجّة؟',
      'تضعف مهلة الخوف التي يتخيّل فيها الفتية حصارهم، فيبهت انقلاب الموقف حين يفرّ مَن ظُنَّ أنهم مصدر الخطر.',
    ],
  ],
  'm2-49': [
    [
      'لماذا يؤلم مرنوش أن يكون ابنه قد مات شيخًا؟ اختبر أثر حذف «شيخًا» من عبارة الشرح.',
      'تبقي العبارة المختصرة فجيعة الموت، لكن الشيخوخة تختصر عمرًا كاملًا عاشه الابن وغاب عن الأب.',
    ],
  ],
  'm2-52': [
    [
      'حوّل «كنتُ أبتسم» إلى عبارة تميّز بين إحساس الصبي وتأويل الراوي البالغ.',
      '«كنتُ أبتسم وأنا أشعر بالخجل، وأدرك اليوم أنني كنت أريد أن أُخفي ارتباكي عنهم».',
    ],
    [
      'كيف تستعمل خبرًا قديمًا يروي فيه أديب طفولته في مناقشة نشأة السيرة؟',
      'أستشهد به على قِدَم استعادة الذات، وأفحص امتداد السرد ومركزيّة حياة صاحبه قبل عدّه سيرة مستقلة.',
    ],
  ],
  'm2-55': [
    [
      'اكتب ردًّا متخيّلًا للبنت يغيّر اتجاه أسئلة الأب.',
      '«أريد أن أكون مثلك، فهل أحتاج أن أتألّم مثلك؟» تدفعه إلى الفصل بين ما بلغ وما قاسى.',
    ],
    [
      'أيّ تفصيل تختار لخاتمة مشهد الصبي في الأزهر، الثوب أم الإصغاء؟ علّل.',
      'أختم بالإصغاء ليغلب شغف الصبي بالصوت على انطباع الفقر الذي تركه الثوب.',
    ],
    [
      'هل رواية الرغد شهادة صالحة على معيشة الصبي؟ علّل من تعدّد الأصوات.',
      'هي ما أراد الصبي أن يصدّقه والداه. يكشف الراوي البالغ سبب إخفاء العناء، فتدلّ الرواية على الرفق بهما.',
    ],
  ],
  'm2-60': [
    [
      'ما الخطر الذي قد يتفاداه احتفاظ الراوي ببعض المؤونة؟ وما الذي يؤجّل توزيعه بهذا القرار؟',
      'يحتاط لاحتمال تأخّر التزوّد في الطريق، ويؤجّل توزيع ما زاد على حصة الأيام الستة.',
    ],
    [
      'هل تضيف شهادة عمر شيئًا إلى تحذير الحمّالين المتفرّقين؟',
      'تسند تخوّفهم بخبرة سابقة، فتضعف حجة من يردّ التحذير كلّه إلى رغبتهم في ترك الرحلة.',
    ],
    [
      'اقترح عنوانين للواقعة، أحدهما من منظور الراوي والآخر لمؤرّخ متحفّظ.',
      '«فوجئنا بالهجوم بعد الحفاوة» ينقل الدهشة، و«رواية تيبوتيب عن بداية القتال» يبيّن مصدر الخبر وحدوده.',
    ],
  ],
  'm2-66': [
    [
      'ماذا يغيب عن قراءة «الأيام» إذا اقتصرنا على رحلة النجاح من القرية إلى الجامعة؟',
      'يغيب سياق الجدل حول «في الشعر الجاهلي» الذي يستعين به عصفور لتفسير توقيت استعادة الماضي.',
    ],
  ],
  'm2-68': [
    [
      'افترض أن المستكشفين لم يحتاجوا إلى أدلّاء. ما الذي يبقى من تفسير شهرة تيبوتيب؟',
      'تبقى شواهد نزعة القيادة، لكن يضعف تفسير انتشار اسمه عبر شهادات الرحّالة مثل ستانلي.',
    ],
  ],
  'm2-72': [
    [
      'ابدأ قصّةً من جوّ الصمت، واجعله يسبّب فعلًا يحرّك الحبكة.',
      '«سكتت آلات المطبعة فجأة، فسمع الحارس طرقًا من داخل المخزن وركض يبحث عن المفتاح». كشف الصمت ما حجبه الضجيج.',
    ],
    [
      'متى يصبح وصف ارتعاش يد الخيّاط جزءًا من الصراع؟',
      'حين يتردّد في قبول ثوب يحتاج تطريزًا دقيقًا وهو بأمسّ الحاجة إلى الأجر. يلتقي العجز الجسدي بالضغط المعيشي.',
    ],
  ],
  'm2-88': [
    [
      'انتهت حكاية بوضع رجل هديّة عند الباب وانصرافه. غيّر الخاتمة لتكشف دافعًا خفيًّا للواهب.',
      '«وضع الهدية وانصرف، ثم عاد يتأكّد أن اسمه على البطاقة». يكشف الرجوع رغبة في الاعتراف بفضله.',
    ],
    [
      'اقترح وظيفتين لمفتاح عُثر عليه مصادفةً في مطلع قصّة.',
      'تدلّ البطاقة المعلّقة به على عنوان يقود البطل إلى بيت مهجور، وعجزه عن فتح الباب يثير سؤالًا عن تبدّل ساكنيه.',
    ],
  ],
  'm2-91': [
    [
      'كيف تتبدّل المفارقة لو اكتفى الحَكَم بتهديدهما بإهراق العسل؟',
      'يظلّ تهديده طائشًا، لكن تضيع المقارنة الحاسمة بين خسارته المادّية وخصامهما على أشياء متخيّلة.',
    ],
    [
      'ما أثر أن يصرّح الراوي بعد إهراق العسل بأن الشيخ أشدّهم حمقًا؟',
      'يختصر على القارئ استنتاج الحكم من فعل الشيخ، فتخفّ لذة اكتشاف المفارقة التي صنعت الومضة.',
    ],
  ],
  'm2-96': [
    [
      'قارن نقل «ضاق صدره» بذكر ضيق جسديّ ونقلها بعبارة «اشتدّ ضيقه» في سياق انتظار طويل.',
      'تلتقط الثانية أثر الانتظار في النفس. يوشك النقل الحرفي أن يوهم القارئ بعارض جسدي إذا غاب هذا المجاز عن لغته.',
    ],
    [
      'لماذا قد يختار مترجم رواية من لغة يقلّ النقل عنها رغم صعوبة الوصول إليها؟',
      'قد تعالج قضية تمسّ مجتمعه، فيرجّح هذا القرب الفكريّ اختيارها، ويبحث عن مترجم يتقن لغة الأصل.',
    ],
  ],
  'm2-100': [
    [
      'أعِدْ وصف تمايل الإبل بلسان مَن يخشى فوات موعد. كيف تتغيّر صورة الزمن؟',
      '«كلّما مالت بي الناقة سقطت منّي دقيقة». يتجزّأ الوقت في وعي القَلِق بدل انسيابه لحنًا ممتدًّا.',
    ],
    [
      'ما أثر تسمية العاصفة منذ أول ظهور اللون الزهريّ في الأفق؟',
      'يعرف القارئ الخطر قبل انكشافه للراوي، فيراقب خطأه بدل أن يشاركه الانتقال من وهم البحر إلى الخوف.',
    ],
    [
      'كيف يتّسع مفهوم الرفق في الانتقال من ضيافة القافلة إلى العناية بالإبل؟',
      'يبدأ ببذل ما يحتاجه المسافر الغريب، ويمتدّ إلى مراعاة الحيوان الذي حمل المشقّة مع صاحبه.',
    ],
  ],
  'm2-108': [
    [
      'أيّهما أوضح في تصوير كرم أهل الصحراء، تعداد أسفار الكاتب أم وصف القهوة والتمر؟',
      'القهوة والتمر يجسّدان فعل الاستقبال. تبيّن الأسفار تعدّد خبراته من غير أن تصف وحدها تلك المعاملة.',
    ],
    [
      'صحّح قولًا ينسب حكم السيرة الختاميّ كلّه إلى صاحب الرحلة.',
      'وصف الرحّالة ألفته بالميناء، واستخلص كاتب السيرة من تجربته إيمانًا بالإنسان. الأوّل انطباع والثاني تأويل.',
    ],
  ],
  'm2-114': [
    [
      'يترجم فريق واحد في بثّ مشترك كلامه وحده. أيّ شرط للحوار اختلّ؟ وكيف يُستعاد؟',
      'اختلّ تكافؤ الفرص في الفهم والردّ. تُتاح الترجمة للطرفين ويُخصَّص لكلّ منهما وقت للتعقيب.',
    ],
    [
      'لماذا لا تكفي سرعة نقل أخبار التلوّث لمواجهة أثره العابر للحدود؟',
      'تُشعر الأخبار بالخطر المشترك، لكنّ الحدّ من أثره يتطلّب تنسيق الرصد ومعالجة مصادره بين البلدان المعنيّة.',
    ],
  ],
  'm2-117': [
    [
      'لماذا تختار ميناء غزّة مشهدًا محوريًّا في فيلم عن طريق اللُّبان؟',
      'عنده يلتقي طريق القافلة بالبحر، فيظهر تسليم السلعة بين الحمّالين والبحّارة معنى التواصل من خلال العمل.',
    ],
    [
      'ضع عنوانًا لمعرض يجمع أداة تجريح الشجرة وزجاجة عطر، وفسّر الصلة.',
      '«من شقّ اللحاء إلى قارورة العطر». يسهم التجريح المتدرّج في استخراج مادّة تدخل صناعة العطور.',
    ],
  ],
  'm2-121': [
    [
      'تقرّر الأسرة وجهة الرحلة وتترك للشاب اختيار المقعد. قوّم مقدار المشاركة.',
      'يظلّ اختياره محدود الأثر. تزداد مسؤوليته إذا قارن وجهتين واقترح برنامجًا يراعي رغبات الأسرة.',
    ],
    [
      'هل يثبت ارتفاع حضور نادي التصوير اكتشاف الأعضاء ميولهم؟ اقترح قرينة أدقّ.',
      'الحضور يقيس الإقبال. أطلب من كل عضو اختيار نوع تصوير بعد التجربة وشرح سبب رغبته في متابعته.',
    ],
  ],
  'm2-124': [
    [
      'حرّر عنوان «السينما تقتل الفكر» ليوافق حدود الحجّة الاقتصادية في المقال.',
      '«هل يدفع ضغط السوق بعض المنتجين إلى تغليب الإثارة؟» يقيّد الحكم بدافعه ويترك مجالًا لاختلاف الأفلام.',
    ],
    [
      'ناقش قولًا يستدلّ باتفاق المشاهدين على النهاية على تطابق آرائهم.',
      'قد يتفقون على ما حدث ويختلفون في عدالة النهاية أو دوافع البطل. ينبغي مقارنة تعليلاتهم.',
    ],
  ],
  'm2-130': [
    [
      'أين تضع مقالة عن مسرح شوقي وشاهدًا من إحدى مسرحيّاته عند تحليل الحوار؟',
      'أبدأ بالحوار بوصفه مادة التحليل، ثم أقابل استنتاجي بقراءة صاحب المقالة وأوثّق موضع كلّ منهما.',
    ],
    [
      'تَعِد المقدّمة بموازنة شاعرين ويدرس المتن شاعرًا واحدًا. اقترح حلّين.',
      'أضيف دراسة الآخر والموازنة وفق معيار مشترك، أو أضيّق العنوان والمقدّمة وأحصر النتائج في الشاعر المدروس.',
    ],
  ],
  'm2-132': [
    [
      'حوّل «هل نجحت ترجمتك؟» إلى سؤال يستثمر قراءة الصحفي لعمل ضيفه.',
      '«أبقيتَ المثل في العنوان وشرحتَه في المتن، فما الذي اختلف بين الموضعين؟» يطلب تعليل اختيار محدّد.',
    ],
    [
      'قال الضيف «قد أحذف التكرار إذا غاب أثره». ما خلل عنوان «المترجم يحذف التكرار»؟',
      'أُسقط الاحتمال والشرط فتحوّل قرار سياقي إلى قاعدة. أقترح «متى يحذف المترجم التكرار؟».',
    ],
  ],
  'm2-136': [
    [
      'نسب كاتبٌ نجاح يوسف إلى مصادفة في السطر الأخير. كيف تصلح البناء لتستحقّ فاطمة عنوان القصّة؟',
      'أجعل الأمّ تدّخر من عملها بعد وفاة الأب، ثم تستعمل ما ادّخرته عند تعثّر دراسة ابنها. يمهّد فعلها للنتيجة.',
    ],
  ],
  'm2-138': [
    [
      'لماذا لا يكفي سرد أسماء العلماء بعد الاستشهاد بالدعوة إلى التفكّر؟',
      'الأسماء وحدها لا تكشف ممارسة التفكير. أشرح كيف اختبر ابن الهيثم فرضًا في البصريات بالملاحظة والتجربة.',
    ],
  ],
  'm2-140': [
    [
      'حوّل مقاطعة «أنت تعمّم!» إلى مداخلة تحترم المتحدّث في نقاش الاستنساخ.',
      'أنتظر انتهاءه ثم أقول «فهمتُ أنّ حكمك يشمل كلّ الصور. فهل توضّح كيف يمتدّ دليلك من المثال إلى سائرها؟».',
    ],
  ],
  'm2-142': [
    [
      'أين تضع تشبيه الوقت بالمادّة الخام في الخطة؟ صِلْه بفقرة القراءة.',
      'أجعله في المدخل لإبراز أثر طريقة الاستعمال، وأعود إليه عند عرض القراءة مثالًا لتحويل الفراغ إلى معرفة.',
    ],
  ],
  'm2-144': [
    [
      'فرّق في محضر بين اقتراح معرض واتفاق على دراسة تكلفته.',
      '«اقترح الأعضاء إقامة معرض. تقرّر تكليف أمين الصندوق بتقدير التكلفة قبل الاجتماع المقبل». يبقى التنفيذ معلّقًا.',
    ],
    [
      'صحّح عبارة «تغيب خالد متهاونًا» إذا كان قد أرسل اعتذاره قبل الاجتماع.',
      'أثبت اسمه في خانة المعتذرين، وأحذف الحكم على نيّته لأنه خارج ما يوثّقه المحضر.',
    ],
  ],
  'm2-146': [
    [
      'استكمل حجّة تبدأ بوفرة الموارد البحريّة في عُمان وتنتهي بمسؤوليّة الأجيال.',
      'تتيح الموارد البحريّة للكثيرين كسب العيش. وحماية مواسم التكاثر تساعد على استمرار هذا المورد، فيصبح صونه عملًا للمستقبل.',
    ],
  ],
}

;
// ---- assessment.js ----
// Supplemental transfer prompts, keyed by original ID and thematic section.
// Each pair is a separate exercise. Student mode never inserts answer text as HTML.
const transferTasks = {
  'm1-32': [
    ['لو حُذفت «مشتاقًا»، أيّ وصف للنسيم يبقي الحنين في الصورة؟', 'إشفاق النسيم يوحي بألم يحتاج إلى مواساة.'],
    [
      'أعد رسم الندى من وجهة نظر سعيد، وبيّن ما يفقده الأصل بهذا التغيير.',
      'يمكن أن يصير لؤلؤًا يزيّن الزهر، فتختفي مشاركة الزهر للمحبّ في البكاء.',
    ],
    [
      'هل يصلح قول الشاعر دليلًا قاطعًا على زوال حبّ الطرف الآخر؟',
      '«سلوتم» حكم يصدره المتكلّم، ولا نسمع ردّ المخاطَبين، فيثبت عتابه دون الجزم بعاطفتهم.',
    ],
  ],
  'm1-100': [
    [
      'صف كيف تنطق سؤال المطلع بنبرة عتاب ثم بنبرة استعلام عن الوقت. أيّهما ترجّح؟ ولماذا؟',
      'أشدّد على «حتى متى» في العتاب، وألقي السؤال بهدوء كمن ينتظر تحديد موعد في الاستعلام. أرجّح العتاب لأن الشاعر يقابل الطمع بالكفاف.',
    ],
    [
      'لماذا يستدعي الواعظ مصير الأثرياء بعد تجربته الشخصيّة؟',
      'يخرج من مرارة فردية إلى مثال يشترك الناس في معرفته، فيقوى الاحتجاج بفناء المال.',
    ],
    [
      'أيبقى معنى المسؤولية إذا قيل إنّ الحصاد لا يتعلّق بالبذر؟',
      'تفقد الصورة منطقها، فالزراعة تصل اختيار الزارع بالنتيجة مثلما يتصل العمل بالجزاء.',
    ],
    [
      'اقترح عنوانًا للبيتين الأخيرين يبرز انتقال الشاعر من الحديث عن نفسه إلى الحديث عن الجماعة، وعلّله.',
      '«من طمع الفرد إلى انقسام الجماعة» لأن الشاعر يبدأ بعتاب نفسه على الطمع ويختم بوصف ما أحدثته الأهواء من تفرّق الناس.',
    ],
  ],
  'm1-115': [
    [
      'انقد قول قارئ إنّ الشاعر يناقض نفسه في إثبات الموت ونفيه.',
      'الموت الأوّل مجازي لفقد لذّة العيش، والمنفي موت الجسد، فاختلف المستويان.',
    ],
    ['ماذا تخسر القراءة إذا أُلقيت «عسى» و«هيهات» بنبرة واحدة؟', 'تطمس الصراع بين احتمال اللقاء واستبعاده.'],
    [
      'افترض أنّ الشاعر سأل الملّاحين بدل السفن. قارن الأثرين.',
      'يصير السؤال واقعيًّا ويضعف الإيحاء بأنّ شدّة الترقّب تدفعه إلى محاورة الجماد.',
    ],
    [
      'هل يجعل تشبيه المطر بالدمع الخاتمة يائسة؟',
      'تظلّ اللوعة في الدمع، لكنّ الدعاء بالمطر يحمل رجاء الخصب والحياة للمدينة.',
    ],
  ],
  'm1-122': [
    [
      'أيّهما أوثق لتعيين مكان مولد الدليلة، تصريحها أم وصف عينيها؟ علّل.',
      'تصريحها شهادة على المولد، وقراءة الملامح تكشف ذاكرة الشاعر أكثر ممّا تكشف النسب.',
    ],
    [
      'ميّز بين دليل حسّي وذكرى تاريخية في استعادة دمشق.',
      'تستدعي صورة الياسمينة ذكرى البيت، بينما تحمل راية الأمويين الخيال إلى التاريخ العام.',
    ],
    [
      'لو أفصح الشاعر عن اعتراضه للدليلة فماذا يتغير في المشهد؟',
      'يتحوّل الصراع المكتوم حول معنى الأجداد إلى حوار صريح ويفقد الصمت بعض دلالته.',
    ],
  ],
  'm2-16': [
    [
      'اقترح لونين للوحة العينين وفسّر التباين.',
      'أخضر للنخيل والكروم وأزرق قاتم للبكاء، فتجتمع الحياة والحزن.',
    ],
    [
      'هل يُحدث الجهر بمصير الأم منذ البداية الأثر نفسه؟',
      'يختصر الانتظار ويزيل التوتّر بين الوعد المسموع والهمس الذي يوحي بالفقد.',
    ],
    [
      'كيف تنقل «أكاد أسمع» في إلقاء جماعي؟ سوّغ اختيارك.',
      'يلقي قارئ واحد «أكاد أسمع» في المرتين، ثم تتناوب أصوات على ذكر القرى والمهاجرين وتجتمع عند لازمة «مطر». بذلك نسمع انتقال الإصغاء من الفرد إلى الجماعة.',
    ],
    [
      'اختر صورة واحدة تصل الألم بالنماء ثم دافع عن اختيارك.',
      'تجاور القطرة والدمعة يجعل ماء الحياة شبيهًا بأثر الجوع، وتتّجه الصورة نحو أجنّة الزهر.',
    ],
    [
      'ما حدّ الاستدلال باخضرار الكروم على القراءة الأسطورية؟',
      'يدعم معنى الخصب ولا يكفي منفردًا لإثبات إحالة محددة إلى أسطورة بعينها.',
    ],
  ],
  'm2-24': [
    [
      'استبدل بصورة القلب وصفًا هندسيًّا للشاطئ. ما الذي يغيب؟',
      '«يمتدّ الشاطئ بين منارتين» يصف الموضع ويفقده النبض الذي يحوّل المدينة إلى كائن حيّ.',
    ],
    [
      'كيف تردّ على من يقرأ «كم» المتكررة طلبًا للإحصاء؟',
      'توالي صور العابرين من غير انتظار جواب يدلّ على التكثير واستحضار طبقات الذاكرة.',
    ],
    [
      'كيف تصوّر الخاتمة بلقطتين تعبّران عن نظرة الطفل؟',
      'لقطة واسعة للبحر ثم اقتراب من ارتجافة عصفور، فتنتقل الهيبة إلى هشاشة صغيرة.',
    ],
  ],
  'm2-76': [
    [
      'لو استجاب أحمد للنداء الأوّل، ما التمهيد الذي كان سيضيع؟',
      'يضيع الدليل الأوّل على يقينه بأنّ الاسم المنادى يخصّ شخصًا آخر.',
    ],
    [
      'ما الفرق بين حسم الموقف وإثبات صحّة الادّعاء حين أمسك الرجل أحمد من كتفه؟',
      'يفرض الرجل الحركة بالقوة ولا يقدّم برهانًا يدحض تفاصيل حياة أحمد.',
    ],
    [
      'اقترح خاتمة يقرأ فيها الراوي الجريدة. كيف تؤثّر في دلالة الفقد؟',
      'لو قرأ اسمه القديم فيها لبقيت صلة بعمله الأوّل، ولضعفت صدمة ضياع القدرة على القراءة.',
    ],
  ],
  'm2-82': [
    [
      'كيف تفسّر تبدّل قيمة بقايا السوق من مكان إلى آخر؟',
      'يهملها أصحاب المتاجر لكنّها غذاء بيت بلا عمل، فتحدّد الحاجة قيمتها.',
    ],
    [
      'صِفْ اللقطة من مستوى الأرض وعلّل اختيار زاوية النظر.',
      'تتقابل القدمان الحافيتان والحذاء فوق المال، فيظهر فقر الصبي وثقل السلطة في عينيه.',
    ],
    [
      'هل الحزن على النقود أدلّ على الجشع أم الحرمان؟ استدلّ.',
      'يرجّح الحرمان، فندرة المال وطول احتفاظه به يفسّران تقديم فقده على ألم الإصابة.',
    ],
  ],
  'f1-14': [
    [
      'وازن بين «ما أجملَ الأرضَ!» و«ما أجملُ ما رأيتَ؟» من جهة «ما» الأولى.',
      'الأولى تعجبيّة، والثانية استفهاميّة تطلب تحديد أجمل شيء.',
    ],
    [
      'صُغ تعجّبًا من احمرار الورد وعلّل اختيارك.',
      'ما أشدَّ احمرارَ الوردِ! استعنت بفعل مستوفٍ للشروط ومصدر الفعل غير الثلاثيّ.',
    ],
    [
      'هل تكفي علامة التعجّب للحكم بأنّ الصيغة قياسية؟',
      'لا، «لله درّه!» تفيد الإعجاب سماعًا ولا تأتي على إحدى الصيغتين القياسيتين.',
    ],
  ],
  'f2-124': [
    ['انقد ضبط «عادَ الزملاءُ المريضَ إلّا خالدٌ».', 'الصواب خالدًا لأنّ الكلام تام مثبت والاستثناء متصل.'],
    [
      'قارن «ما حضر إلا خالدٌ» و«ما قابلتُ إلا خالدًا».',
      'الاستثناء مفرغ فيهما، وخالد فاعل في الأولى ومفعول به في الثانية.',
    ],
    [
      'بدّل «إلّا» بغير في «لم يصلْ إلّا رسولٌ» واضبط آخر الاسمين.',
      'لم يصلْ غيرُ رسولٍ، فغير فاعل مرفوع ورسول مضاف إليه مجرور.',
    ],
  ],
  'f2-176': [
    [
      'ردّ على قول إنّ كلتا التاءين أصليّة في اتّصل.',
      'الجذر وصل، فإحداهما مبدلة من الواو والثانية تاء الافتعال.',
    ],
    ['لمَ لا يصحّ ردّ اصطبر إلى جذر يبدأ بطاء؟', 'الجذر صبر، والطاء بدل من تاء الافتعال لمجاورة الصاد.'],
  ],
  'f2-212': [
    [
      'صُغ سؤالين عن عدد كتبك، أحدهما يجاب بنعم والآخر بعدد.',
      'أعندك خمسةُ كتبٍ؟ كم كتابًا عندك؟ الأوّل للتصديق والثاني لتعيين العدد.',
    ],
    [
      'اجعل «ألم تُتمّ العمل؟» للتقرير ثم للعتاب بتغيير السياق.',
      'يقرّر المعلّم إنجازًا يشهد به، ويعاتب مديرٌ موظّفًا رأى عمله متأخرًا.',
    ],
  ],
}

const taskKinds = {
  النحو: [
    'التركيب',
    'انظر إلى العامل أو الأداة وموقع الكلمة قبل ضبط آخرها.',
    'استنتاج وظيفة الكلمة من التركيب',
  ],
  الصرف: [
    'الصيغة',
    'وازن بين الأصل والصيغة في سياقها، وحدّد الحرف المتغيّر.',
    'ربط البنية بالدلالة أو التحوّل الصوتي',
  ],
  البلاغة: ['الأسلوب', 'لاحظ مقام الخطاب وما يعرفه السامع.', 'وصل الأسلوب بمقتضى الحال'],
  العروض: ['الوزن', 'اقرأ بحسب النطق وميّز بين صورة التفعيلة وأصلها.', 'تحليل البنية الإيقاعية'],
  التعبير: ['مهارة التعبير', 'حدّد الغرض والجمهور وتدرّج الأفكار.', 'تنظيم المعنى وفق الغرض'],
  المطالعة: ['الفكرة', 'عيّن موقف الكاتب ثم ابحث عن تفصيل يؤيّده.', 'التمييز بين الفكرة وتفصيلها'],
  إثراء: ['الرأي', 'ميّز النصّ الأصلي عن رأي الناقد فيه.', 'فهم وجهة النظر وحجّتها'],
}
// Each audited axis has its own cloze target, two alternatives, evidence judgement,
// interpretation prompt, missing evidence (if any), and a second link in its explanation.
// + supported, - contradicted, ? undecidable from this paragraph alone.
const practiceCases = {
  'm1-12': [
    ["السماوة","الحجاز","نجد","?تعلّم الشاعر اللغة في البادية خلال سنة واحدة","قارن ما وجده الشاعر عند الأميرين.","مدّة التعلّم","اللغة"],
    ["الأمير","الخادم","الشاعر","-كان الحَكَم خارج الخصومة","لماذا يبدأ العتاب بمدح العدل؟","","الخصومة"],
  ],
  'm1-22': [
    ["لتجربته","لسلطة النقّاد","لأذواق النُّسّاخ","+تجتمع الحكمة الفردية والهمّ المشترك","تتبّع مسار المعنى من التراث إلى القارئ.","","المعاني الموروثة"],
    ["الوزن","المطلع","المعجم","?جرّب الشاعر الوزن نفسه في جميع قصائده","بيّن ما يبقى وما يتغيّر في مثال الناقد.","أوزان سائر القصائد","طريقة الدخول"],
  ],
  'm1-24': [
    ["طموح","نسب","ثروة","-حصر الناقدان سرّ الذيوع في صفات الشاعر","ميّز ما يجذب القارئ في الشخصية وما يجذبه في القول.","","الجاذبية"],
    ["المفاجأة","المطابقة","الرتابة","?اتفق الجيل الأول من القراء على تأويل واحد","بيّن دور مخالفة المألوف في تجدد التأويل.","عدد التأويلات لدى الجيل الأول","الأجيال"],
  ],
  'm1-28': [
    ["الداخل","الثالث","الثاني","+برزت غرناطة بين مراكز عصر الطوائف","رتّب التحولات السياسية وأثرها في مجالس الأدب.","","عاصمة"],
    ["كالغزل","كالموشّح","كالزجل","-يستوجب تغيير القافية تغيير الغرض","افصل أثر البيئة عن التجديد في هيئة الشعر.","","الموشّح"],
    ["الإيجاز","الاستطراد","الغموض","?كانت الرسائل المسجوعة أكثر عددًا من المرسلة","هل لزم الكتّاب السجع في كلّ رسالة؟ فسّر.","أعداد الرسائل","المعنى"],
  ],
  'm1-32': [
    ["حال","صفة","خبر","-يصف «مشتاقًا» حالة الأفق","عيّن صاحب الحال وصل شوقه بحركة النسيم.","","مشتاقًا"],
    ["دموعًا","نارًا","حروفًا","?انقضى عام كامل على آخر لقاء","ما الخيط بين قطرات الندى وذكرى الوصل؟","مدّة الفراق","الندى"],
    ["قلبٍ","نسيمٍ","غصنٍ","-بقي التنافس في الوفاء متكافئًا","قارن العهد القديم بموقف الطرفين اليوم.","","الذكرى"],
  ],
  'm1-38': [
    ["الرياض","الموانئ","الأسواق","-انفصل وصف المكان عن تجربة العاشق","اجمع سببًا اجتماعيًّا وشاهدًا فنيًّا لوصف الطبيعة.","","مجالس الأنس"],
  ],
  'm1-42': [
    ["بفصاحته","بثروته","بقرابته","?كان عيسى شاهدًا على كل مغامرات البطل بلا استثناء","اربط تبدّل المظهر بوسيلة كسب الرزق.","حضور الراوي في كل واقعة","الرزق"],
    ["الشخصيات","المحسنات","القوافي","+تكشف الحيلة ملمحًا اجتماعيًّا","وازن بين مأخذ فني وفائدة اجتماعية.","","العناية بالسجع"],
  ],
  'm1-47': [
    ["جرجان","صحار","بغداد","-أبدى الشاب رأيه منذ بداية المجلس","قارن انطباع الراوي ببراعة الشاب اللاحقة.","","نزولَه"],
    ["النسيب","الفخر","الهجاء","-ثبّت الشاب ترتيبًا واحدًا للشاعرين","مثّل لارتباط المفاضلة بالغرض.","","جرير"],
    ["رجز","خطبة","رسالة","?كان العطاء مبلغًا من عشرة دنانير","رتّب استمالة القوم والعطاء وكشف الحيلة.","مقدار العطاء","عطاءهم"],
  ],
  'm1-55': [
    ["هلال بن إياس","أبو الهيثم","عيسى بن هشام","?كان هلال قد زار صحار من قبل","تتبّع بصر الراوي ثم سمعه عند الوصول.","عدد الزيارات","الركب"],
    ["ابنه","جاره","رفيق سفره","-بدأ الشيخ بالشعر وختم بالنثر","بيّن كيف تغيّر المخاطَب وشكل القول.","","وصايا"],
    ["النوم","المرض","السفر","+سبق عطاء الراوي عطاء الجماعة","فسّر تبدّل شعور هلال من الفرح إلى الحيرة.","","خفيةً"],
  ],
  'm1-63': [
    ["الحديث","الشعر","الأمثال","-يثبت الإسناد وقوع المغامرة فعلًا","قارن مقصد التحديث في الخبر والمقامة.","","التحديث"],
    ["الشخصيات","الأوزان","الأقاليم","+يتساءل الناقد في الختام عن تصنيف المقامات في ضوء عنايتها باللغة وإغفال قضايا المجتمع","بم علّل مرتاض محدودية التجديد؟","","تجدّد"],
  ],
  'm1-65': [
    ["الجماعة الحاضرة","المدينة","الرحلة","-دلّت المقامة على الكلام الملقى قبل أن تدلّ على موضع الاجتماع","رتّب ثلاث دلالات لكلمة المقامة.","","موضع الاجتماع"],
    ["أبو الهيثم","عيسى بن هشام","هلال بن إياس","?وقعت كل الحكايات في عام واحد","ميّز حركة الراوي من تغيّر البطل.","زمن كل حكاية","حيلته"],
  ],
  'm1-72': [
    ["يونانية","هندية","فارسية","+تجاوز العلماء النقل إلى التأليف","رتّب مراحل التعامل مع الكتاب المترجم.","","بالترجمة"],
    ["بالتجارة","بالغزو","بالشعر","?سبقت التجارة ترجمة الكتب الهندية","قابل مثالًا فارسيًّا بطريقة اتصال بالهند.","ترتيب زماني للطريقين","الهندي"],
  ],
  'm1-76': [
    ["فاعل","مبتدأ","خبر","-تقدّم لفظ الجلالة هنا لأنه فاعل","اربط ضبط الاسمين بمعنى الخشية.","","العلماء"],
    ["بتجارة","بزراعة","برحلة","+تقترن التلاوة بعمل بدني وآخر مالي","تتبّع الصلة بين العبادة ورجاء الأجر.","","الأجر"],
    ["الحزن","الأمل","النعيم","-طلب الفريقان العودة إلى الدنيا","ميّز باعث الحمد من باعث الاستغاثة.","","حمد"],
  ],
  'm1-81': [
    ["النمر","الأسد","الذئب","?عاين الجاحظ بنفسه ولادة الدسّاس","رتّب الروايات وبيّن موقف الجاحظ منها.","المشاهدة المباشرة","مخالفًا"],
    ["بالشكّ","بالنسيان","بالسرعة","+يتبع اليقين قيام الدليل","متى يكون التريث أجدى من الحسم؟","","اليقين"],
  ],
  'm1-86': [
    ["أدلتهما","عمريهما","منصبيهما","+يجتمع التأثر بالكاتب ومناقشة قوله","فسّر دور الجدل في إشراك القارئ.","","رأيين"],
    ["جزئية","نهائية","كلية","?كرّر الباحث كل ملاحظة ثلاث مرات","صِل بين امتحان الخبر وبناء الحكم.","عدد مرات الملاحظة","حكمًا عامًا"],
  ],
  'm1-89': [
    ["الموجودات","المرويات","الأشعار","+يمهّد النظر في الموجودات لدراسة الاستدلال","اشرح معنى الاعتبار وصلته بالقياس.","","النظر"],
    ["بآلات العمل","بثمرات الحقل","بأصوات الطبيعة","-يكفي قِدم الأداة لقبولها","ما شرط الانتفاع بالأداة وما نظيره في الفكر؟","","أدوات النظر"],
  ],
  'm1-91': [
    ["بالمعنى","برقم الصفحة","باسم المؤلف","?يتساوى عدد الشواهد تحت جميع العناوين","صف مسار البحث عن شاهد في العقل والسمع.","عدد الشواهد لكل عنوان","العنوان الفرعي"],
  ],
  'm1-100': [
    ["بالكفاف","بالغنى","بالإسراف","-استثنى الشاعر الغني من مصير الأحياء","تتبّع الانتقال من السؤال إلى التعجب ثم التحذير.","","الطمع"],
    ["نباتين","حيوانين","مدينتين","?عاش الشاعر في بيت أحد هؤلاء الأثرياء","بيّن كيف تتساند المرارة المحسوسة ومصائر الأثرياء.","مكان إقامة الشاعر","مرارة"],
    ["غدًا","اليوم","أمس","-يتحدد الحصاد من غير صلة بالبذر","اربط زمن الحساب بمنطق الصورة الزراعية.","","الحساب"],
    ["البدع","السفر","المرض","+يتحوّل الخطاب من الفرد إلى الجماعة","بيّن ما يجمع الناس وما يفرّقهم.","","اجتماع الناس"],
    ["العباسي","الأموي","الجاهلي","-بدأ تأمّل فناء النعيم في العصر العباسي وحده","رتّب ثلاثة سياقات لتطوّر المعنى الزهدي.","","الترف"],
  ],
  'm1-104': [
    ["اللذّة","الورع","العمل","+تجاوز ندم أبي نواس اللحظة إلى المناجاة","اربط الإقرار بالذنب برجاء العفو.","","ردّ فعل"],
    ["الصبر","السفر","الادّخار","?استجاب كل من سمع الأمر بالصبر","اشرح كيف يحوّل الأمر الموعظة إلى فعل.","استجابة كل مستمع","الأمر"],
  ],
  'm1-107': [
    ["الأرض","السماء","البحر","+يستعير الشاعر ألفاظًا من النحو","فسّر دلالة المعرفة والنكرة في وصف العلاقات.","","اختلاف العقول"],
  ],
  'm1-115': [
    ["الأحبة","الأموال","الجيوش","-يصف المطلع فناء الجسد","قارن مدلولي الحياة عند المغترب.","","بهجة العيش"],
    ["الرجاء","اليقين","التعجب","+تتيح رؤيا النوم لقاءً متخيّلًا","اشرح التوتر بين «عسى» و«هيهات».","","عسى"],
    ["رسالة حبّ","خريطة طريق","رحلة بحرية","?وصلت الرسالة بعد يوم من التمنّي","تتبّع انتقال الشاعر من مخاطبة العابر إلى رجاء الرسالة.","وقوع الوصول وموعده","خبر"],
    ["بالمسك","بالجواهر","بالمطر","-شبّه الشاعر الحصى بدمع المشتاق","اجمع قيمة الأرض الحسية وقيمتها الوجدانية.","","تربتها"],
    ["للبصرة","للقيروان","لغرناطة","+يتجاوز الرثاء الفرد إلى المدينة","فرّق بين اللوعة وتعداد المناقب والتأمل.","","المدينة المنكوبة"],
  ],
  'm1-120': [
    ["الشرط","الأمر","القسم","?أقام الغريب في مدينة ساحلية","اشرح علاقة غياب الألفة بالغربة وسط الناس.","موقع الإقامة","الكلام والصمت"],
    ["الجسد","الأثر","القبول","+تتحول الخاتمة إلى مشاركة وجدانية","تتبّع الانتقال من مفارقة الحضور والغياب إلى التعاطف مع الغريب.","","الأثر"],
  ],
  'm1-122': [
    ["غرناطة","دمشق","قرطبة","-أكدت الدليلة أن مولدها في دمشق","فرّق بين ما صرّحت به الدليلة وما تخيّله الشاعر.","","مولدها"],
    ["الأمويين","العباسيين","العثمانيين","?زار الشاعر البيت مرتين في شبابه","صِل رمزًا حسيًّا بصورة البيت ورمزًا تاريخيًّا بالمدينة.","عدد الزيارات","راية"],
    ["طارقًا","قيسًا","المتنبّي","-صرّح الشاعر للدليلة باعتراضه","فسّر اجتماع الدهشة والألم عند الوداع.","","العناق"],
  ],
  'm1-124': [
    ["ببناء","بنهر","بقافلة","+يشكّل الموروث بعض تصورات المجتمع","صِل بين العماد وقضية الإنصاف.","","الأسرة"],
    ["إعداد","عزلة","إقصاء","-يتحقق التمكين بمجرد الاعتراف بالحق","بيّن التغيير المطلوب من المجتمع إلى جانب الإعداد.","","ممارسته"],
  ],
  'm1-126': [
    ["الأم","فاطمة","الجارة","?كانت قنينة الأم مصنوعة من زجاج أزرق","تتبّع تغيّر العاطفة عند اقتراب اليد.","لون الزجاج","الزجاجة"],
    ["باتهام","باستفهام","برجاء","-أقنع إسماعيل الناس بعد اكتمال حجّته","بيّن علاقة سرعة الأحداث بتعثّر الكلام.","","الإقناع"],
  ],
  'm1-129': [
    ["الوعيَ","الفراغَ","المصادفةَ","+يربط الكاتب الغد بما نفعله الآن","كيف يتخفّى المستقبل في صورة الشبح، ومَن يضع القبعة؟","","التوجيه الأريب"],
    ["الدولة","الأسرة","المدرسة","-يُعفى المواطن من الجهد إذا توفّرت الأسباب","بيّن كيف يجتمع التيسير والعمل في مثال النسيج.","","المواطن"],
  ],
  'm1-132': [
    ["عُمان","الأندلس","العراق","-يعني قِدم البلد بالضرورة قِدم كل فنّ فيه","حدّد طرفي المفارقة ونوع الدليل الناقص.","","تاريخ"],
    ["البحري","الزراعي","المكتبي","?تفوق فنون البحر فنون الاحتفال عددًا","قابل بين فنّ يرافق العمل وآخر يصاحب الاحتفال.","عدد الفنون","مناسبة"],
  ],
  'm1-138': [
    ["الحجج","الأزمنة","الألوان","-يسير السرد وفق ترتيب الحجج والمناقشة وفق تعاقب الأحداث","كيف تنتقل من فعل التكليف إلى خطة الموضوع؟","","المناقشة"],
    ["والترقيم","والتجليد","والتوزيع","+يجدر تمهيد الفقرة لما يليها","رتّب خطوات التحرير قبل مراجعة اللغة.","","راجع"],
  ],
  'm1-143': [
    ["ربع","نصف","ثلث","?تتساوى فقرات الأصل في عدد الكلمات","اشرح وظيفة عناوين الفقرات والكلمات المحورية.","أطوال الفقرات","المعنى"],
    ["تراث","أوزان","أمثال","+يمكن اختزال تعداد المواهب بلفظ جامع","ميّز ما يُختصَر وما لا يُستغنى عنه في الثناء على الشاعر.","","إضافته"],
  ],
  'm1-146': [
    ["السببية","الزمنية","المكانية","-يُحذف الربط بين الإنصاف والإصلاح طلبًا للإيجاز","ضع مخططًا يربط المرأة بالأسرة والمجتمع.","","إنصاف المرأة"],
    ["التكرار","الحلّ","الموقف","+تُبقي الخلاصة موقف الكاتب ولا تُقحم رأي الملخِّص","ماذا تراجع بعد حذف تفصيل من الحجة؟","","الحذف"],
  ],
  'm1-150': [
    ["بإذن","بتجاهل","بانتحال","?شمل التحقيق طلاب ثلاث مدارس","رتّب الانتقال من القضية إلى تصنيف الشهادات.","حجم العيّنة","شهادات"],
    ["الأدلة","التوقعات","الشائعات","+يمكن أن يستند التحقيق إلى قصة حقيقية","اربط مدخل التحقيق وخاتمته بما جُمع من بيانات.","","العنوان"],
  ],
  'm1-153': [
    ["اكتمالها","بدايتها","منتصفها","-تكفي الإشارة وحدها للاستعداد للإلقاء","بيّن أثر تقسيم المعنى في الوقف والتنغيم.","","الوقف"],
    ["الاستغراب","التهديد","الافتخار","?يمتدّ الصمت بين الصوتين ثلاث ثوانٍ","وزّع النبرة والوقفة بين صوتي الحوار.","مدّة الوقفة","السؤال"],
  ],
  'm1-159': [
    ["للكسل","للصبر","للإتقان","-كل ما يسمّى قناعة ممدوح","قابل بين قناعة تضبط الرغبة وأخرى تعطل العمل.","","قناعة"],
  ],
  'm1-161': [
    ["ومصدره","وثمنه","وطول صفحاته","+تسبق قراءة النص الإجابة عن الأسئلة","تتبّع موقع الشاهد من القراءة إلى فقرة العرض.","","المدخل"],
    ["الأندلس","المشرق","القاهرة","-تقتصر قراءة القصيدة على وصف الدليلة","افصل المكان الحاضر عن الماضي المستعاد.","","الذاكرة"],
  ],
  'm2-12': [
    ["أربع","ثلاث","ستّ","?تتساوى كل أسطر النموذج في عدد الكلمات","اشرح العلاقة بين الانفعال ونهاية السطر.","عدد الكلمات في كل سطر","التفعيلات"],
    ["النهر","المدينة","الغابة","+يسبق فهم التراث تجديده","كيف حوّل التشخيص الفيضان إلى تجربة إنسانية؟","","يديه"],
    ["قرائن","قوافٍ موحّدة","شروح جاهزة","-كل غموض تعمية","حدّد ما يفعله القارئ أمام علاقة لغوية غير مألوفة.","","الغموض"],
  ],
  'm2-16': [
    ["نخيل","زيتون","صنوبر","+تجتمع في النظرة دلالتا الموت والميلاد","تتبّع أثر الابتسام من العينين إلى الطبيعة.","","العينين"],
    ["المساءَ","الطفلَ","الغيومَ","?كان الطفل قد انتظر سبع ليالٍ","بمَ وصفت الطبيعة حزن الطفل وإعياء الانتظار؟","عدد الليالي","التثاؤب"],
    ["بنشيج","بضحك","بهمس","+يتّسع الإصغاء من صوت الفرد إلى أصوات جماعة تكافح","اشرح كيف تغيّر نطاق الصوت بتكرار «أكاد أسمع».","","الماء"],
    ["الدم","العطر","الندى","-اقتصر تكرار «كلّ» على صور الفرح","كيف تفتح أجنة الزهر بابًا للأمل بعد صور الألم؟","","الغد"],
    ["الخصب","الجفاف","الثبات","+تُطرح القراءة الرمزية للنقاش","حدّد قرينتين نباتيّتين تسوّغان التأويل.","","الكروم"],
  ],
  'm2-24': [
    ["منارات","جداول","حدائق","?وقع اللقاء الأوّل في الشتاء","قارن دور الماضي والمضارع في استحضار الطفولة.","فصل السنة","نبضات"],
    ["الخبرية","الاستفهامية","الشرطية","+تظهر أعمال الحياة اليومية بعد صور العابرين","رتّب مشاهد العاصفة والعابرين وأهل المكان.","","كم"],
    ["عصفور","صيّاد","قرصان","-محا السفر صورة الصيادين","بيّن أثر الانتقال من اتساع البحر إلى حركة صغيرة.","","البحر"],
  ],
  'm2-30': [
    ["للجدار","للمرآة","للسفينة","?كان خروج الصديقين عند الفجر","رتّب ما حوّل الهطول العابر إلى موعد شعري.","ساعة الخروج","المطر"],
    ["المخيلة","القافية","المطبعة","-انتهى أثر الأنشودة برحيل الشاعر","قارن نبرة الرسالة بمصير القصيدة.","","الواقع"],
  ],
  'm2-34': [
    ["الوجع والكوابيس","الفرح والراحة","السكون والطمأنينة","+يصِل الناقد أسفار الشاعر بحركة قصيدته","اشرح المفارقة بين اسم القرية وعالم الكوابيس.","","سرور"],
    ["التفعيلة","المقامة","الرسائل","?يرجع نقد الاتباع إلى مقابلة شفوية مع الشاعر","ما محورا الموازنة بين المجموعات وما صلتهما بالحكم على التجديد؟","مصدر الحكم النقدي","التجديد"],
  ],
  'm2-38': [
    ["المناجاة","الديكورات","الأزياء","-يستدعي كلّ صراع حضور شخصين","حوّل التردد إلى حركة وبيّن ما تكشفه.","","التردّد"],
    ["موليير","الحكيم","شوقي","?استغرقت دراسة جورج أبيض ثلاث سنوات","ميّز الاقتباس من دراسة أصول الفن ثم معالجة فكرة.","مدّة الدراسة","اقتباس"],
    ["بالفكاهة","بالمراثي","بالنهايات المفجعة","-يمتنع اجتماع النبرتين في عمل حديث","قارن موضوع الملهاة ونبرتها بنهاية المأساة.","","الملهاة"],
  ],
  'm2-43': [
    ["لحيته","أظافره","ثوبه","?تجاوز طول اللحية عرض الكفّ","انسب علامتين جسديتين إلى صاحبيهما.","طول اللحية بالأرقام","مشلينيا"],
    ["أصواتُهم","صورُهم","رسائلُهم","-لم يخف القادمون حين رأوا الفتية","رتّب ظهور الصوت والصورة وانقلاب الخوف.","","هيئات الفتية"],
  ],
  'm2-49': [
    ["ابنه","أبيه","أخيه","+يربط الورقي بين هيمنة الفكرة ومحدودية حرية الشخصيات","كيف صار الزمن تجربة مؤلمة لمرنوش؟","","الزمن"],
  ],
  'm2-52': [
    ["الحاضر","المستقبل","الطفولة","-يستحيل أن يتحدث صاحب السيرة عن نفسه بضمير الغائب","حدّد من عاش ومن يروي وما أثر المسافة الزمنية.","","الحياة الماضية"],
    ["المعيار","الطباعة","الترجمة","+يمكن أن تسبق الكتابات الفردية استقرار الجنس الأدبي","فسّر كيف يُنسَب القِدم والحداثة إلى السيرة باعتبارين.","","النقّاد"],
  ],
  'm2-55': [
    ["التاسعة","السابعة","الخامسة","-يتمنّى الأب أن تعيد ابنته تجربته بكل آلامها","كيف تهيّئ الأسئلة للمفارقة بين الرغبتين؟","","الطفلة"],
    ["للشيخ","للبائع","للأب","?جلس الصبي في الصفّ الأول","تتبّع انتقال الوصف من الثياب إلى المشي والإصغاء.","موضع جلوسه","الإصغاء"],
    ["الرغد","الجوع","الخوف","-وصف الصبي لأبويه ما عاناه بالتفصيل","اربط تصرف الصبي مع والديه بعناية الأب بمشاعر ابنته.","","والداه"],
  ],
  'm2-60': [
    ["ستة","ثلاثة","عشرة","?كان الباقي يكفي ثلاثة أيام أخرى","ميّز ما استجاب به الراوي للحاضر وما ادّخره للطريق.","كمية الزاد المتبقي","نصيب"],
    ["تجربة سابقة","نبوءة مجهولة","شائعة متداولة","-أخذ الراوي بالتحذيرات من أوّل الأمر","بيّن الفرق بين استعادة الحمّالين والإصغاء إلى خبرتهم.","","التحذير"],
    ["السلاح","الماء","الرياح","+يعرض الراوي النزاع من زاويته","قارن أول اللقاء بما انتهى إليه.","","لقبه"],
  ],
  'm2-66': [
    ["الجامعة","السوق","الميناء","?كانت الطبعة الأولى من السيرة واسعة المبيعات","اربط ظروف استعادة الماضي بفكرة القدوة.","حجم المبيعات","القرية"],
  ],
  'm2-68': [
    ["أدلّاء","خطباء","مترجمين أدبيين","+يتناول وصف ستانلي هيئة تيبوتيب وثيابه","ميّز بين دافع تاريخي وصفة شخصية في تفسير الشهرة.","","المستكشفين"],
  ],
  'm2-72': [
    ["الصراع","الطباعة","العنوان وحده","?يبدأ معظم القصاصين من الجوّ الخاص","اشرح صلة ترتيب الوقائع بحدود معرفة الراوي.","شيوع طريقة بعينها","الوقائع"],
    ["ودوافعها","وقوافيها","وهوامشها","+يساعد المكان والزمان على فهم التصرّف","اربط المظهر الخارجي بأحد أبعاد الشخصية الأخرى.","","تصرّفها"],
  ],
  'm2-76': [
    ["محمدًا","أحمدَ","عصامًا","-نهض أحمد من مجلسه فور سماع النداء باسم محمد","ما الذي نقل المشهد من الهدوء إلى الاتهام بإنكار القرابة؟","","ينادي"],
    ["الغرفة","المزرعة","السيارة","+قابل الغريب التفصيل الشخصي بالسخرية","بيّن كيف تراجع أثر الحجج أمام القوة.","","استئجاره"],
    ["المدرسة","المستشفى","السوق","-لم يتغير من حياة الراوي سوى الاسم","ما الفرق بين التحوّل الذي اختصره السرد والخسارة التي كشفها بالتفصيل؟","","يشتاق"],
  ],
  'm2-82': [
    ["ثمانية عشر","عشرة","خمسة","?كانت المسافة إلى السوق ميلين","صِل غياب العمل بما يبحث عنه الطفلان في السوق.","المسافة إلى السوق","بيتًا"],
    ["الحافيتين","المرتجفتين","المقيّدتين","-حمل الطفل السلة معه حين اندفع إلى المال","ميّز منظرًا رآه الطفل مما ضخّمه خياله.","","حذاء"],
    ["أسابيع","أيامًا","ساعات","-اشتد حزنه على الإصابة أكثر من ضياع المال","ما صلة طول الاحتفاظ بالنقود بما شعر به بعد الحادث؟","","للنقود"],
  ],
  'm2-88': [
    ["الكتابة","النشر","البيع","?تُخصّص الكاتبة ساعة يومية للقراءة","فرّق بين ما يبدأ به الكاتب وما يكتشفه في الطريق.","مدة القراءة اليومية","يكتشف"],
    ["متماسك","عشوائي","مفكّك","-إذا بدأت القصة بمصادفة انتفت الحاجة إلى ترابط الأحداث","حدّد دور الاختيار والربط في إقناع القارئ.","","تفاصيل"],
  ],
  'm2-91': [
    ["عسلًا","لبنًا","ماءً","+كان موضوع الخلاف متخيّلًا","قابل بين خسارة الحَكَم وما تخاصم عليه الرجلان.","","يهدر"],
    ["والدهشة","والاستطراد","والتكرار","-ينفرد الراوي ببناء الدلالة دون القارئ","صِل الاقتصاد في الكلمات بعمل القارئ في كشف المفارقة.","","الكلمات القليلة"],
  ],
  'm2-96': [
    ["القاموسي","الشفوي","المسرحي","+تنشأ من اجتماع الألفاظ دلالة قد تغيب إذا فُصلت","اربط ملاحظة بكار بتحذير دودو.","","الإيحاء"],
    ["المترجمين","الرحّالة","المؤرّخين","?يزيد عدد المترجمين عن الفرنسية على عددهم عن الإنجليزية","ميّز سبب شيوع لغة المصدر من سبب تفضيل نصّ بعينه.","العدد لكل لغة","النقل"],
  ],
  'm2-100': [
    ["الثلاثة","الخمسة","السبعة","+يتّسع أثر التمايل من الجسد إلى الروح","قارن قياس الساعة بإحساس المسافر بالزمن.","","رعاته"],
    ["بحرًا","غابةً","مدينةً","-دام الاضطراب بعد العودة إلى النار","تتبّع تغيّر الظن والشعور بين الأفق والمبيت.","","عاصفة"],
    ["طرفة","المتنبي","جرير","?تمّ اللقاء بالقافلة عند الظهر","كيف تتصل الصلاة ولقاء القافلة بشعور التقارب؟","وقت اللقاء","الناقة"],
  ],
  'm2-108': [
    ["والتمر","والملح","والعسل","?قدّم المضيف التمر قبل القهوة","ماذا يكشف تفصيل الضيافة عن رؤية الرحّالة لأهل الصحراء؟","ترتيب الضيافة","القهوة"],
    ["الشرقي","الغربي","الشمالي","+تصدر الخاتمة حكمًا على النزعة الإنسانية","انسب الانطباع عن الميناء والحكم الختامي إلى صوتيهما.","","الميناء"],
  ],
  'm2-114': [
    ["المساواة","التبعية","العزلة","?جرى الحوار بين وفدين محدّدين","اذكر شرطين يحفظان الحوار مع بقاء الاختلاف.","هوية المتحاورين","الحوار"],
    ["التعاون","الانعزال","التنافس","+قد تتخطّى المخاطر حدود بلد واحد","اشرح كيف ينشأ واجب عملي من الإحساس بوحدة المصير.","","حدود"],
  ],
  'm2-117': [
    ["السفينة","القطار","الطائرة","-اقتصرت رحلة اللُّبان على الطريق البري","رتّب وسائل النقل وبيّن من تصل بينهم.","","أسواق"],
    ["العطور","المعادن","الورق","?تستغرق كل مرحلة من التجريح سبعة أيام","اربط طريقة الجني بتعدّد وجوه الانتفاع.","المدة بين المراحل","الطلب"],
  ],
  'm2-121': [
    ["اختيار رحلة","إلغاء الأنشطة","فرض الهوايات","-لا تستطيع الأسرة إشراك الشاب في اختيار الرحلة","قارن مشاركة الأسرة بتنوّع الفرص المدرسية.","","الفراغ"],
    ["حاجة","جائزة","تكلفة","?ثبت نجاح النشاط لدى جميع المشاركين","رتّب ما يسبق اقتراح النشاط وما يتبعه.","نتائج التنفيذ الفعلية","نشاطًا"],
  ],
  'm2-124': [
    ["الإنتاج","القراءة","النقد","-يفترض التخوّف أن دافع الربح يعمّق التفكير حتمًا","اربط التخوّف من الكلفة بأثره المحتمل في المتلقي.","","الربح"],
    ["الآراء","المواعيد","الأسعار","?اتفق مشاهدو فيلم بعينه في آرائهم","فرّق بين أثر التلقي في الجهد وأثره في استقلال الرأي.","نتيجة مشاهدة محدّدة","توحّد"],
  ],
  'm2-130': [
    ["مسرحياته","دراسات النقاد","فهارس المكتبات","?يشمل البحث خمس مسرحيات لشوقي","قارن عمل الباحث في النص الأصلي بعمله في دراسة سابقة.","عدد المسرحيات المختارة","أولية"],
    ["النهاية","البداية","المنتصف","-تُخصَّص الخاتمة لذكر دوافع الاختيار وحدها","وزّع الدافع والشاهد والنتيجة على أقسام البحث.","","المقدمة"],
  ],
  'm2-132': [
    ["أعمال","مقتنيات","مواعيد","+تُستمدّ بعض الأسئلة من إجابات الضيف","قارن ما يمكن إعداده مسبقًا بما يستدعيه الإصغاء.","","اللقاء"],
    ["معنى الكلام","كل تردّد صوتي","عدد الكلمات","?استُبعد نصف التسجيل عند التحرير","حدّد ضابط الانتقاء ووظيفة العنوان.","حجم المادة المستبعدة","عنوانًا"],
  ],
  'm2-136': [
    ["الأب","الأخ","الجار","+يعرض الختام ثمرة كفاح الأم","بيّن وظيفة العقبة وموقف الأم في وصل طرفي القصة.","","مشكلة"],
  ],
  'm2-138': [
    ["والتاريخ الإسلامي","والقصص المتخيّل","والأمثال الشعبية","-يكفي سرد الأسماء دون بيان دلالة الإنجاز","صِل بين دعوة إلى التفكر وشاهد تاريخي ثم حدّد وظيفة الخاتمة.","","إنجازات"],
  ],
  'm2-140': [
    ["بتحديد","برفض","بإهمال","+يسبق الإصغاء طلب الإيضاح","فرّق بين سؤال يستوضح المقصود وتعليق يستند إلى دليل.","","المقصود"],
  ],
  'm2-142': [
    ["القراءة","السياحة","التجارة","-تقتضي الخطة استبعاد الراحة تمامًا","رتّب الفكرة الافتتاحية ومشكلة الهدر وثمرة الانتفاع.","","الفرد والمجتمع"],
  ],
  'm2-144': [
    ["أمين السر","حارس المبنى","الضيف","?استغرق الاجتماع ساعة واحدة","رتّب بيانات الافتتاح ثم المتن والختام.","مدّة الاجتماع","القرارات"],
    ["محايدة","انفعالية","تهكمية","-يتطابق الغياب والاعتذار في المحضر","قابل بندًا من جدول الأعمال بما ينبغي إثباته بعد المداولة.","","المداولة"],
  ],
  'm2-146': [
    ["بدعوى","بفهرس","باعتذار","+يتطلب الاستدلال شرح دلالة المثال","ما الذي ينقل ذكر صناعة السفن من التعداد إلى البرهنة؟","","بشاهد"],
  ],
  'f1-14': [
    ["مبتدأ","خبر","فاعل","-فاعل «أجملَ» اسم ظاهر بعد الفعل","مِمَّ تركّب خبر «ما» وما موقع «الأرضَ» منه؟","","ما"],
    ["المصدر","الفاعل","المبتدأ","+يشترط التفاوت في التعجب المباشر","لماذا نحتاج إلى فعل مساعد مع الخضرة؟","","فعل مساعد"],
    ["الكرم","البخل","القحط","?وقع الخطاب في صباح يوم ربيعيّ","اربط ألفاظ الخطاب بموقف المتكلّم من الأرض.","زمان الخطاب","الإعجاب"],
  ],
  'f1-23': [
    ["الزما","احذرا","اتركا","-تكرار المغرى به يجيز إظهار العامل","فرّق في الإعراب بين الأولى والثانية في «الصلاةَ الصلاةَ».","","الصلاة"],
    ["منفصل","متصل","مستتر","+يمكن أن يسبق «التقاطع» حرف جرّ في التحذير","قارن ضبط اسم الضرر بعد الواو وبعد «مِن».","","إيّاكم"],
  ],
  'f1-33': [
    ["فاعل","خبر","مضاف إليه","+قد يأتي المخصوص بالمدح معرفة","ميّز وظيفة «الولدُ» من وظيفة «ولدٌ» وأثر جملة الطاعة.","","الولدُ"],
    ["مذكّرًا","مؤنثًا","جمعًا","-يتغيّر اسم الإشارة هنا بتثنية المخصوص","ما الذي يتبدّل عند دخول «لا» وما الذي يثبت؟","","ذا"],
  ],
  'f1-41': [
    ["بالياء","بالكسرة","بالألف","-يُغني المختص عن خبر «نحن»","افصل بين ما يعيّن الجماعة وما يصف حالها.","","الهاشميّين"],
    ["بإضافته","بتنوينه","بتكراره","+يؤدّي المختص وظيفة التوضيح في المثالين","قارن وسيلة التعريف في «شباب المستقبل» و«الجنود».","","المستقبل"],
  ],
  'f1-48': [
    ["الراء","الفاء","الحاء","-تفيد الهمزة التعدية في «أصبح» في سياق الصباح","مثّل للتعدية بالهمزة وبيّن وجه الشبه بالتضعيف.","","اللزوم"],
    ["ألف","واو","تاء","?قطف الصبي البرتقال في ساعة واحدة","فرّق بين دلالتي «شارك» و«واصل» بقرينتين.","مدّة القطف","المشاركة"],
    ["الصبي","الشمس","الطيور","-يدل «غرّب» في حركة الصبي على إزالة شيء","فسّر أثر المفعول والسياق في تحديد معنى التضعيف.","","الأشجار"],
  ],
  'f1-53': [
    ["التظاهر والتدرّج","النقل بالقلب","اشتداد اللون حصرًا","?أسّس المصنع ثلاثة شركاء","وازن بين «افترش» و«اشترك» في الوزن والمعنى.","عدد الشركاء","تفاعل"],
    ["لام","عين","فاء","-يدل وزن «افعلّ» على الألوان وحدها","فسّر دلالة الزيادة في «اخضرّ» و«احولّ».","","الخضرة"],
  ],
  'f1-57': [
    ["استشار","شاور","أشار","?عمل الأرنب بما أشار به الأسد","ميّز بين طلب الرأي وعدّ الشيء حسنًا في صيغتي «استفعل».","استجابة الأرنب للمشورة","أستشير"],
    ["واو","ياء","ألف","-تاء التأنيث جزء من وزن «احمارّ»","بيّن طريق الوصول إلى وزني «اخضوضر» و«احمارّت».","","اخضوضر"],
  ],
  'f1-66': [
    ["العجلة","التفصيل","التراخي","-يرى الأعرابيّ أنّ كل إطناب خطل","قارن حاجة السامع في التنبيه السريع وشرح طريق النجاة.","","انتبه"],
    ["السامع","الكاتب","الشاعر","?استُعملت الإشارة باليد اليمنى","متى يكون السكوت تصرفًا بليغًا؟","هيئة الإشارة","السكوت"],
  ],
  'f1-68': [
    ["الجرجاني","السكاكي","ابن المقفّع","-يثبت توكيد الخبر مهما تغيّرت حال السامع","ميّز عناية الجرجاني بالنظم من عمل السكاكي في التبويب.","","نظم الكلام"],
  ],
  'f1-70': [
    ["مفعول به","خبر","مبتدأ","?وجد الصبي القرش في بيته","حدّد مَن أُسند إليه الفعل في الرفع والجواب.","موضع العثور","القرش"],
    ["منصوبًا","مرفوعًا","مجرورًا","-يتحوّل الخبر إلى مسند إليه بعد دخول كان","قارن ضبط الركنين بعد «كان» وبعد «إنّ».","","كان"],
    ["المسند","المسند إليه","المضاف","+يجوز أن يُسند الفعل إلى من لم يُحدثه","ما الذي ناب عن الفاعل بعد بناء «نقش» للمجهول؟","","نُقِشَ"],
  ],
  'f1-77': [
    ["الموصوف","الخبر","المبتدأ","-يجوز تقديم أي كلمة في أي تركيب","قارن رتبة النعت برتبة الخبر في «في البيت طفلةٌ».","","النعت"],
    ["خبر","مبتدأ","فاعل","?كانت الطفلة أكبر إخوتها","ما أثر تقديم الجار والمجرور في توزيع مسؤولية الرعاية؟","ترتيب الطفلة بين إخوتها","عليها"],
    ["العجز","المطلع","العنوان","-تقديم لفظ العفو يؤخّر إدراك البشرى","قابل أثر تأخير المعدود بأثر تقديم العفو.","","المعدود"],
  ],
  'f1-86': [
    ["طلبًا","وصفًا","تقريرًا","+قد يتأخر تنفيذ المطلوب عن لحظة التلفّظ","بيّن بم يُختبر قول «لجأتُ إليك» ولماذا يختلف «سامحني».","","سامِحْني"],
    ["طلبي","غير طلبي","خبري","-طلب وقوع شيء هو غرض «حبّذا»","قارن سؤال العيد بالتعجّب من جماله.","","استفهام"],
  ],
  'f1-93': [
    ["المتردّد","المنكر","خالي الذهن","+قد يجتمع القسم واللام و«قد» عند مخاطبة المنكر","رتّب صيغ خبر الوصول بحسب حاجة السامع إلى التوكيد.","","إنّ"],
    ["المتكلّم","الجمهور","الحَكَم","?فاز الزميل بمسابقة شعرية","قارن معرفة الغائب بمعرفة الفائز قبل سماع الخبر.","نوع المسابقة","الفائز"],
    ["بالحسرة","بالحماسة","بالافتخار","+يتسبّب ما أسعد الجدّة في حزن الحفيد","كيف وجّه تضاد اللفظين فهم غرض الخبر؟","","غمًّا"],
  ],
  'f1-106': [
    ["ساكنة","مفتوحة","مضمومة","-تُحذف ألف المد المنطوقة من رسم «هذا» العروضي","قارن إثبات التنوين بفكّ المشدّد في الوصل.","","التنوين"],
    ["ثقيل","خفيف","محذوف","+يزيد «نَعَمْ» على «لَكَ» بساكن في ترتيب الحركات","فرّق بين «كَمْ» و«لَكَ» و«نَعَمْ» بالمتحرك والساكن.","","لَكَ"],
    ["الضرب","العَروض","الحشو","-كل تفعيلة في الصدر حشو","سمِّ طرفي الشطرين وحدّد ما يبقى من التفعيلات.","","العجز"],
  ],
  'f1-110': [
    ["فَعُولُنْ","فَاعِلُنْ","مُسْتَفْعِلُنْ","+تُحذف من البيت تفعيلتان عند الجزء","فسّر اختلاف عدد التفعيلات في التام والمجزوء.","","التام"],
    ["اللام","العين","التاء","-العصب حذف تفعيلة بكاملها","بيّن ما تغيّر في بناء التفعيلة وحدّد موضعيه في الشاهد.","","العَصْب"],
  ],
  'f1-115': [
    ["تفعيلتان","ثلاث تفعيلات","تفعيلة واحدة","+تغيّرت الأخيرة في أول شاهد مع بقاء العدد","كيف تتعرف إلى مجزوء الرمل بالمقارنة مع أصله النظري؟","","مجزوء"],
    ["الثاني","الرابع","السابع","-يلزم من تغيّر صورة آخر التفعيلة سقوطها","قابل «فَاعِلَاتُنْ» و«فَعِلَاتُنْ» ثم بيّن ما تعدّه للتحقق من الجزء.","","فَاعِلَاتُنْ"],
  ],
  'f2-124': [
    ["فنُصب","فرُفع","فجُرّ","?زار الأسدَ عشرة حيوانات","علّل ضبط المستثنى قبل النفي وما يجوز بعده.","عدد الزائرين","بلا نفي"],
    ["الفاعل","المفعول به","المبتدأ","-الأسد فاعل العيادة في «ما عادَ الأسدَ إلّا ثعلبٌ»","بيّن أثر تقدير الجملة بلا نفي ولا أداة حصر.","","ثعلبٌ"],
    ["الألف","الواو","الياء","+علامة إعراب «سوى» مقدّرة","ميّز موقع الأداة الاسمية من موقع ما يليها.","","مقدّرة"],
  ],
  'f2-134': [
    ["بالتصديق","بالتصوّر","بالنداء","?جرى الحوار أمام جمهور من الوزراء","بيّن أثر إضافة «أم أعجميٌّ؟» في نوع الجواب.","الحاضرين","هل"],
    ["خبر","فاعل","مفعول به","+يمكن اختبار موقع اسم الاستفهام بإحلال الجواب مكانه","عيّن محلّ «ما» في الجملتين بالاستعانة بجوابيهما.","","الطبُّ"],
  ],
  'f2-146': [
    ["المنادى","الفاعل","المبتدأ","?وقع النداء الأول عند الغروب","كيف يوضح اختلاف حال الأم سعة استعمال الأداة؟","توقيت النداء","إبراهيم"],
    ["الضمّ","الفتح","الكسر","+تُجرّ «العينِ» بسبب الإضافة","قارن حكم «إبراهيم» بحكم «قرّة» عند النداء.","","النكرة المقصودة"],
  ],
  'f2-155': [
    ["الباء","التاء","الواو","?وفى المقسِم في المثال بعهده","قابل بين الصريح والمقدّر في القسمين.","نتيجة الوفاء الفعلية","جرّت"],
    ["اللام وقد","السين وسوف","الواو والتاء","+يؤثّر النفي في صياغة جواب القسم","ميّز توكيد الماضي المثبت من توكيد المضارع المستقبل في المثالين.","","ماضيًا"],
  ],
  'f2-165': [
    ["الزمن","المكان","الحال","?أبحر ناصر سبع مرات","عيّن موضع علامة الجزم قبل الضمير وقارن الأداتين.","عدد الرحلات","متى"],
    ["الألف","الواو","الياء","+يقترن الجواب بالفاء عند تصدّره بسوف","علّل اختلاف علامتي الحذف والربط في الشرط وجوابه.","","يسعَ"],
  ],
  'f2-176': [
    ["الواو","الياء","الألف","-سبقَ الإدغامُ إبدالَ الواو في «اتّقى»","ردّ «اتّصل» إلى ما قبل الإبدال ثم رتّب التحوّلين.","","فاءَ الميزان"],
    ["طاءً","دالًا","ذالًا","+تاء الافتعال حرف زائد","فسّر اختلاف مصير التاء بعد الصاد وبعد الزاي.","","الصاد"],
  ],
  'f2-181': [
    ["ألفًا","ياءً","همزةً","-انتقلت الضمة من القاف إلى الواو في أصل «يقول»","قارن ما أصاب الواو في الماضي والمضارع.","","قال"],
    ["عين","فاء","لام","+يُستعان بالماضي لمعرفة المحذوف من «يَعِدُ»","بيّن موقع المحذوف في «يَعِدُ» و«بِعْ» وكيف تستردّه.","","يبيع"],
  ],
  'f2-188': [
    ["لامين","ثلاث لامات","لام واحدة","-يجوز بقاء الإدغام في الماضي مع تاء الفاعل","علّل ظهور اللامين قبل التاء في «ضَلَلْتُ».","","ضَلَّ"],
    ["همزة الوصل","عين الفعل","لام الفعل","+يجوز الفك والإدغام في أمر المفرد هنا","قارن «رُدَّ» و«اُرْدُدْ» في النطق والرسم.","","الإدغام"],
  ],
  'f2-198': [
    ["الظلم","القراءة","السفر","-ينقل النهي عن الظلم خبر وقوعه","قابل «أكملتَ» و«أكمِلْ» باختبار التصديق.","","المعرّي"],
    ["والتمنّي","والمدح","والقسم","+ينشئ المتكلم التعجب عند تلفظه","صنّف النداء والذمّ بحسب الحاجة إلى مطلوب.","","الطلب"],
  ],
  'f2-200': [
    ["اسم فعل أمر","فعل أمر","مصدر نائب","+يتحد مقصد النصح رغم اختلاف صيغ طلب الفعل","صنّف «صِلْ» و«لِتبدأْ» و«صبرًا» بحسب الصيغة.","","عليكَ"],
    ["الساكنين","المتحرّكين","المثلين","?استجاب جميع الأبناء للوصية","بيّن أثر «لا» في الفعل وعلّة الكسر العارض.","موقف الأبناء بعد الوصية","كُسرت"],
  ],
  'f2-212': [
    ["السنين","المباني","الرجال","?كان المبنى في وسط المدينة","قارن جواب السؤال عن اليُتم بجواب السؤال عن العدد.","مكان المبنى","عدد"],
    ["الإقرار","الاستعلام","التعجّب","-تعيّن الهمزة وحدها غرض السؤال","علّل البدء بما يعلمه السائل عند تفسير الاستفهام.","","المعلّم"],
  ],
  'f2-223': [
    ["الأخطل","إسحاق","القسّ","?استغرق الحوار ساعتين","من الذي تغيّر دوره من مستغيث إلى منادًى بكنيته؟ بيّن غرض النداء الثاني.","مدة الحوار","الشفاعة"],
    ["التحبّب","الزجر","الوعيد","-ينتظر الشاعر من القبر جوابًا منطوقًا","قارن أثر طبيعة المنادَى في موضع الرثاء وموضع المودّة.","","كبدي"],
  ],
  'f2-232': [
    ["الدعاء","التوبيخ","الاستفهام","+قد يفيد السؤال نفي المساواة","ميّز الصورة من القصد في «رحم اللهُ فلانًا» عند الترحّم و«هل يستوي المجتهد والمهمل؟» عند إنكار المساواة.","","الماضي"],
  ],
  'f2-236': [
    ["سيبويه","السيرافي","حمزة الأصفهاني","?بدأ الخليل بالتأليف المعجمي قبل تدريس سيبويه","اربط الإيقاع بالوزن ومخارج الأصوات بترتيب المعجم.","الترتيب الزمني للعملين","تعليم"],
    ["الراوي","القاضي","المترجم","+انعكس ترتيب الصفتين بين المتحاورين","ميّز ما جرى بين الرجلين من توجيه الراوي.","","المصير"],
  ],
  'f2-239': [
    ["مُسْتَفْعِلُنْ","مَفَاعِيلُنْ","فَاعِلَاتُنْ","-يجب أن يطابق حدّ التفعيلة نهاية كلمة","بيّن موقع الشين الأولى عند الوصل ثم رتّب أطوال المقاطع.","","المقاطع"],
    ["بثلاث","باثنتين","بأربع","+يختلف عدد التفعيلات بين التام والمجزوء","رتّب صور الرجز تنازليًّا بعدد التفعيلات.","","المشطور"],
  ],
  'f2-246': [
    ["قصير","طويل","ساكن","-تتكرر التفعيلة ثلاث مرّات في كلّ شطر مستعمل","وضّح أثر الوصل في المقطع الأخير وما يبقى في الشطر المستعمل.","","أَ، يا"],
    ["فعولن","فاعلن","مستفعلن","+قد تسقط النون وحدها من آخر التفعيلة","ميّز حذف السبب من حذف ساكنه بالصورتين الناتجتين.","","مفاعي"],
  ],
  'f2-251': [
    ["للخليفة","لابنه","للدائن","?دُفع المال في المجلس نفسه","كيف انتقل إسماعيل من إجمال الحاجة إلى تسويغها؟","زمان الدفع","الكلام"],
    ["بالياء","بالواو","بالفتحة","-يؤدي سقوط أداة النداء هنا إلى رفع «أمير»","قارن النداء في «يا أميرَ المؤمنين» بنداء «تولّاك اللهُ أميرَ المؤمنين بالحُسنى» ص٢٥١. بيّن ما تغيّر وما ثبت.","","المؤمنين"],
    ["أَوْجَزَ","وَجَزَ","أُوجِزُ","+انتقل المتكلّم من طلب الاختيار إلى تأكيد الحاجة","ما الفرق بين همزة «أَوْجَزَ» في الماضي وهمزة «أُوجِزُ» في المضارع؟","","المضارع"],
    ["التنوين","همزة الوصل","ألف التفريق","-تُقرأ «قِصَّةٍ» في الوصل بحرف صاد واحد مخفّف","صف خطوتين في كتابة أول الشاهد بحسب النطق.","","موصولةً"],
  ],
}

// Further transfer and independent practice for language and single-axis lessons.
const appliedCases = {
  'm1-38': [
    ["حوِّل «الورد مبلّل» إلى صورة غزلية وفسّر إضافتك.","يبكي الورد شوقًا إليك. نقلتُ البلل من صفة حسية إلى أثرٍ للحبّ."],
  ],
  'm1-91': [
    ["اقترح وسيلةً لاكتشاف تكرار شاهد تحت عنوانين ولو اختلف طول الاقتباس.","أوحّد مفتاح التسجيل باسم السورة ورقم الآية، ثم أقارن السياق لمعرفة وجه كل إدراج."],
  ],
  'm1-107': [
    ["اكتب لألفة انقلبت جفاءً صورة من معجم الدراسة وفسّرها.","كنّا سطرًا واحدًا فصرنا صفحتين متباعدتين. تحوّلت المسافة في الورق إلى بُعد عاطفي."],
  ],
  'm1-159': [
    ["قيل إن قَبول النتيجة يعفي من التدريب. كيف تستبقي الرضا وترفض العذر؟","أرضى بما حصل بعد بذل جهدي وأتدرّب على مواضع الخطأ. القبول يضبط السخط ولا يلغي السعي."],
  ],
  'm2-49': [
    ["اقترح شيئًا على الخشبة يدلّ على الفقد من غير أن ينطق مرنوش. علّل.","يبحث عن ابنه بين لعب قديمة ثم يقرأ تاريخًا على شاهد قبره. صار مرور الزمن مشهدًا للفقد."],
  ],
  'm2-66': [
    ["ما الذي تخسره قراءة السيرة إذا اكتفت بتعداد المناصب؟","تختفي المسافة بين بدايات القرية والجامعة وتجربة الجدل التي تمنح النجاح قيمته الإنسانية."],
  ],
  'm2-68': [
    ["بيّن ما تفيده شهادة مستكشف واحد وما لا تثبته عن القائد.","تصف شهادة ستانلي هيئة تيبوتيب وثيابه. ولا تكفي وحدها للحكم على قيادته أو ردّ شهرته إلى شخصيته وحدها."],
  ],
  'm2-136': [
    ["اكتب جملة تصل بين فقد الأب وصمود الأمّ بفعل محسوس.","لما خلت الدار من صوت الأب، أخرجت الأمّ آلة الخياطة ووضعت أول أجر في ظرف كتب يوسف عليه «مدرستي»."],
  ],
  'm2-138': [
    ["كيف تتفادى القفزة من ذكر عالِم إلى حكم يشمل تاريخًا كاملًا؟","أصف بحثًا بعينه كاستنباط الخليل أوزان الشعر، وأبيّن ما فيه من نظر، وأقصر النتيجة على ما يدلّ عليه المثال."],
  ],
  'm2-140': [
    ["حوّل «أنت لا تفهم» إلى مداخلة تفحص الحجة وتحفظ حقّ زميلك.","هل أفهم من كلامك أن الحكم يشمل كلّ الصور؟ أودّ أن أعرف دليلك على التعميم قبل أن أعرض اعتراضي."],
  ],
  'm2-142': [
    ["انقد خطة تبدأ بفوائد القراءة وتنتهي بتعريف الزمن إذا كان المقصود استعادة النص.","تقلب اتجاه الاستدلال، إذ يبدأ النص بقيمة الزمن ويمرّ بالهدر والتوازن قبل عرض القراءة مثالًا منتجًا."],
  ],
  'm2-146': [
    ["اصنع من مشهد تعلّم فتى عُماني صناعة السفن حجةً على قيمة نقل الخبرة.","حين يتعلّم فتى عُماني بناء هيكل سفينة على يد صانع متمرّس، يكتسب مهارة يمكنه تعليمها لمن بعده، فيحفظ انتقال الخبرة الحرفة من الاندثار."],
  ],
  'f1-14': [
    ["حوّل «ما أصفى الماءَ!» إلى الصيغة القياسية الأخرى واضبط ما بعد الباء.","أَصْفِ بالماءِ! جُرَّ الاسم لفظًا بالباء."],
    ["لمَ لا يُتعجّب من «مات» بقولنا «ما أَمْوَتَه!» على معنى حدوث الموت؟","حدوث الموت نفسه غير قابل للتفاوت، فلا يتحقّق شرط الصياغة المباشرة."],
    ["ضع «يا لَجمالِ البحرِ!» بجانب «ما أجملَ البحرَ!» وبيّن ما تحفظه المقارنة.","كلاهما للدهشة، والأولى سماعيّة والثانية على «ما أَفْعَلَ»."],
  ],
  'f1-23': [
    ["حوّل وصيةً لطالبين بالمثابرة إلى إغراء بالتكرار، وعلّل حذف العامل.","المثابرةَ المثابرةَ. يتعيّن الحذف مع التكرار، والتقدير الزما المثابرةَ."],
    ["حرّر تحذيرًا للجماعة من التهاون بصورتين تتغيّر فيهما حركة الاسم.","إيّاكم والتهاونَ. إيّاكم من التهاونِ. نُصب في الأولى وجرّته «مِن» في الثانية."],
  ],
  'f1-33': [
    ["أعرب «الصدقُ» في «نعم الخُلُقُ الصدقُ» على توجيه الكتاب وادفع توهّم الفاعلية.","مخصوص بالمدح مبتدأ مؤخّر مرفوع. استوفى الفعل فاعله «الخُلُقُ»."],
    ["حوّل «حبّذا الإخلاصُ» إلى ذمّ للخيانة واضبط المخصوص.","لا حبَّذا الخيانةُ. بقي اسم الإشارة مفردًا مذكّرًا رغم تأنيث المخصوص."],
  ],
  'f1-41': [
    ["اكتب جملةً تختصّ فيها جماعة القرّاء ثم احذف المختص. ما الباقي؟","نحن القرّاءَ نصون الكتاب. تبقى «نحن نصون الكتاب» تامّة وتفقد تحديد الجماعة."],
    ["بدّل تعريف «الطّلّاب» بأل إلى إضافة في جملة اختصاص واضبط الاسمين.","نحن طلّابَ العلمِ ننشد الفهم. انتصب المختص وجُرّ المضاف إليه."],
  ],
  'f1-48': [
    ["اجعل الشمس سببًا في نضج الثمر بعد «نضج الثمرُ»، وبيّن أثر الزيادة.","أنضجت الشمسُ الثمرَ. زِيدت الهمزة فانتقل الفاعل السابق إلى موقع المفعول به."],
    ["وازن بين «سابقَ أخاه» و«واصلَ سيرَه». هل يكفي شكل الفعل لتفسير الزيادة؟","كلاهما على فاعل. الأول مشاركة بين متسابقين والثاني متابعة، والسياق يعيّن المراد."],
    ["قارن «قشّر البرتقال» و«قطّع الخبز قطعًا كثيرة» في أثر التضعيف.","الأول إزالة القشر والثاني تكثير القطع، فدلالة الزيادة تتحدد بالعمل الموصوف."],
  ],
  'f1-53': [
    ["حلّل «تناوم الحارس ولم ينم». ما الذي يستبعد دلالة المشاركة؟","«تناوم» على تفاعل، يدل هنا على التظاهر بالنوم لقرينة «لم ينم». لا يذكر السياق طرفًا آخر يبادل الحارس فعلًا، فلا قرينة على المشاركة."],
    ["قارن «احمرَّ» و«احولَّ» في المبنى والدلالة.","كلاهما على افعلّ. الأول لشدة لون والثاني لعيب خلقيّ."],
  ],
  'f1-57': [
    ["وظّف «استفعل» في طلبٍ وفي حكمٍ على شيء مع التعليل.","استغفرتُ ربّي أي طلبت المغفرة، واستحسنتُ الرأي أي عددته حسنًا."],
    ["قارن عدد حروف الزيادة في «احمرَّ» و«احمارَّ» وحدّد الفارق.","في الأول همزة الوصل وتكرار اللام. وفي الثاني زيدت ألف أيضًا فصارت الزيادة ثلاثة أحرف."],
  ],
  'f1-66': [
    ["فسّر إخفاق عبارة «هناك» في وصف الطريق ونجاحها عند الإشارة إلى مقعد.","يحتاج السائر إلى معالم يفقدها اللفظ وحده، بينما تعيّن الإشارة المقعد فيحصل المقصود."],
    ["كيف تنقلب الإشارة من وسيلة بلاغة إلى سبب غموض؟ قدّم موقفًا.","تنفع الإشارة إلى باب ظاهر، وتُربك الزائر إذا كان أمامه بابان متجاوران وتعذّر تعيين المقصود."],
  ],
  'f1-68': [
    ["رتّب خطوتين لدراسة أثر تقديم «لك» في «لك الشكر» مستفيدًا من الجرجاني والسكاكي.","أوازن «لك الشكر» و«الشكر لك» لرصد أثر النظم، ثم أصنّف المسألة في باب التقديم وأربطها بمقام الامتنان."],
  ],
  'f1-70': [
    ["غيّر «الطفلُ مبتسمٌ» إلى جملة فعلية تبدأ بالفعل. ما الثابت في الإسناد؟","ابتسم الطفلُ. صار الطفل فاعلًا وبقي مسندًا إليه، وحلّ الفعل محل الخبر في أداء الحكم."],
    ["أدخل «كان» ثم «إنّ» على «الطفلُ منتبهٌ» وفسّر تغيّر الضبط.","كان الطفلُ منتبهًا. إنّ الطفلَ منتبهٌ. نصبت كان الخبر ونصبت إنّ الاسم."],
    ["ابنِ «كتب الصبيُّ اسمَه» للمجهول وعيّن طرفي الإسناد الجديد.","كُتِبَ اسمُه. المسند «كُتِبَ»، والمسند إليه «اسمُه» وهو نائب فاعل."],
  ],
  'f1-77': [
    ["انقد تعليلًا يوجب التقديم بسبب شبه الجملة وحده في «في البيتِ الطفلةُ».","المبتدأ معرفة فيجوز «الطفلةُ في البيتِ». زال شرط النكرة المحضة في مثال الدرس."],
    ["أعد «عليها تمريضُ الأمِّ» بالبدء بالمهمّة. ما الذي خفّ بروزه؟","تمريضُ الأمِّ عليها. خفّ إبراز الشخص المكلّف بتأخّر «عليها»."],
    ["صمّم افتتاحيتين لخبر النجاح، إحداهما تعجّل بالفرح والأخرى تستبقي الترقّب.","«نجحتَ في المسابقة» يعجّل بالنتيجة. «بعد انتظار طويل صدر القرار، وقد نجحتَ» يؤخّر البشرى."],
  ],
  'f1-86': [
    ["هل يصحّ تكذيب «سامِحْني» لأنّ السامع رفض؟ حوّلها إلى خبر يمكن تكذيبه.","الرفض لا يكذّب الطلب. أما «سامَحَني صديقي أمسِ» فخبر يُمتحن بمطابقته للواقع."],
    ["صُغ عن العيد إنشاءً طلبيًّا وآخر غير طلبي وعلّل.","متى يعود العيد؟ طلب تعيين زمن. ما أجملَ العيدَ! تعجّب لا يستدعي تحقيق مطلوب."],
  ],
  'f1-93': [
    ["اعرض خبر عودة القافلة لخالي الذهن ثم لمن يُنكر وبيّن فرق التوكيد.","عادت القافلةُ. واللهِ لقد عادت القافلةُ. تعدّد التوكيد في مواجهة الإنكار."],
    ["قيل للاعب يعرف نتيجته «فزتَ اليوم». اقترح قرينة تنقل الغرض إلى التهنئة.","مصافحة اللاعب وتقديم باقة له مع الابتسام تكشف الفرح بفوزه إلى جانب العلم به."],
    ["لماذا قد تكون جملة خبرية أشدّ تأثيرًا من قول «أنا حزين» في هذا الرثاء؟","تجاور فرح الجدّة وموتها وغمّ الحفيد يجعل القارئ يرى سبب الحسرة وتناقض التجربتين."],
  ],
  'f1-106': [
    ["اكتب «مَرَّ أَسَدٌ» في وصل الكلام عروضياً وفسّر موضعي الاختلاف.","مَرْرَ أَسَدُنْ. فُكّ المشدّد إلى ساكن ومتحرّك وأُثبت التنوين نونًا ساكنة."],
    ["صنّف «قَدْ» و«بِكَ» و«أَجَلْ» من غير الاعتماد على شكل الكلمة المكتوب.","قَدْ سبب خفيف، بِكَ سبب ثقيل، أَجَلْ وتد مجموع. الفيصل توالي الحركة والسكون."],
    ["في بيت ثلاثيّ التفعيلات في كل شطر، رقّم موضعي العَروض والضرب من أوله وعلّل.","الثالثة عَروض لأنها خاتمة الصدر، والسادسة ضرب لأنها خاتمة العجز."],
  ],
  'f1-110': [
    ["أيصحّ وصف بيت من الوافر فيه ثلاث تفعيلات في كلّ شطر بأنه مجزوء لعصب الأولى؟","لا. العصب تعديل داخل التفعيلة، وما زال العدد ستًّا في البيت التام."],
    ["أعد «مُفَاعَلْتُنْ» إلى الأصل وحدّد موضع التغيير كتابةً.","مُفَاعَلَتُنْ. عادت فتحة اللام، وهي الحرف الخامس، ولم نضف مقطعًا مكتوبًا من خارج الأصل."],
  ],
  'f1-115': [
    ["افترض بيتًا من الرمل ترد فيه «فاعلاتن» أربع مرات موزعة بالتساوي. كيف تصنّفه؟","هو مجزوء الرمل، ففي كل شطر تفعيلتان بدل ثلاث."],
    ["سمِّ الحرف الساقط عند الانتقال من «فَاعِلَاتُنْ» إلى «فَعِلَاتُنْ»، وادفع توهّم سقوط اللام.","سقطت الألف التالية للفاء، وهي الحرف الثاني الساكن. بقيت اللام في الصورتين."],
  ],
  'f2-124': [
    ["توسعة خارج أمثلة ص١٢٤–١٢٨. حوّل «حضر الزملاءُ إلّا سعيدًا» إلى نفي تامّ، وأظهر الوجهين مع التعليل.","ما حضر الزملاءُ إلّا سعيدٌ أو سعيدًا. الرفع على البدلية والنصب على الاستثناء في التام المنفي المتصل."],
    ["اضبط «ما مررتُ إلّا بسعيد» وبيّن لماذا لا تنصبه على الاستثناء.","ما مررتُ إلّا بسعيدٍ. الاستثناء مفرّغ والباء تجرّ الاسم."],
    ["وازن بين «ما جاء غيرُ زيدٍ» و«ما رأيتُ غيرَ زيدٍ» في ضبط الاسمين.","رُفعت غير فاعلًا ثم نُصبت مفعولًا به، وبقي زيد مجرورًا بالإضافة."],
  ],
  'f2-134': [
    ["عدّل «هل جاء سالم أم راشد؟» إن كان المطلوب تعيين أحدهما، وعلّل.","أجاء سالمٌ أم راشدٌ؟ يُطلب التصوّر بالهمزة وأم المعادلة."],
    ["قارن موقع «مَن» في «مَن أنت؟» و«مَن عالجتَ؟» بإحلال اسم ظاهر.","أنت طبيبٌ، فالأولى خبر مقدّم. عالجتُ مريضًا، فالثانية مفعول به مقدّم."],
  ],
  'f2-146': [
    ["خاطب صاحبًا قريبًا بأداة خاصة بالقرب ثم بأداة مشتركة. سمِّ الأداتين.","أَسالمُ، انتبه. يا سالمُ، انتبه. الأولى همزة للقريب، و«يا» للقريب والبعيد."],
    ["قابل ضبط المنادى في خطاب طالب بعينه وخطاب طالب علم مضاف.","يا طالبُ، أقبل. يا طالبَ العلمِ، أقبل. بُنيت النكرة المقصودة على الضم ونُصب المضاف."],
  ],
  'f2-155': [
    ["حوّل «أقسمُ باللهِ لأصدقَنَّ» إلى قسم بالواو واذكر ما حُذف.","واللهِ لأصدقَنَّ. استُعملت الواو وعُلّق الجار والمجرور بفعل قسم محذوف."],
    ["صغ قسمًا ينفي الإهمال في الماضي وآخر يثبت الاجتهاد مستقبلًا.","واللهِ ما أهملتُ. واللهِ لأجتهدَنَّ. ظهر النفي في الأول واللام ونون التوكيد في الثاني."],
  ],
  'f2-165': [
    ["أدخل «إنْ» على «تجتهدُ، تنجحُ» ثم بدّلها بأداة تجزم وتفيد الزمن.","إنْ تجتهدْ تنجحْ. متى تجتهدْ تنجحْ. جزمت الأداتان الفعلين وخصّت «متى» المعنى بالزمن."],
    ["حرّر «إن تزرْني سأكرمك» وبيّن ما استدعى التعديل.","إن تزرْني فسأكرمُك. وجب الربط بالفاء لتصدّر الجواب بالسين."],
  ],
  'f2-176': [
    ["فسّر التاء المشددة في «اتّزن» مستعينًا بالفعل المجرد.","من وَزَنَ. أبدلت فاء افتعل تاء ثم أُدغمت في تاء الافتعال."],
    ["فسّر الفرق بين «ازدجر» و«اصطبر» من دون تغيير جذريهما.","أُبدلت تاء الافتعال دالًا بعد الزاي في زجر وطاءً بعد الصاد في صبر."],
  ],
  'f2-181': [
    ["انقد قولًا يساوي بين تغيّر الواو في «قال» و«يقول».","قُلبت الواو ألفًا في «قال»، وبقيت في «يقول» بعد نقل ضمتها إلى القاف."],
    ["قارن «لم يقُلْ» و«لم يدعُ». أين وقع الحذف وما علامة الجزم؟","سكنت لام «يقلْ» للجزم وحُذفت الواو الوسطى لالتقاء الساكنين. وفي «يدعُ» علامة الجزم حذف الواو الأخيرة."],
  ],
  'f2-188': [
    ["أَسْنِد «مدَّ» إلى المتكلم ثم الغائب المفرد وبيّن سبب الاختلاف.","مَدَدْتُ، مَدَّ. وجب الفكّ مع تاء الفاعل، وعاد الإدغام عند غيابها."],
    ["اكتب وجهين لأمر المفرد من «شدَّ» وقارن بداية الصيغتين.","شُدَّ واُشْدُدْ. ظهرت همزة الوصل في المفكوك واستغنى عنها المدغم."],
  ],
  'f2-198': [
    ["حوّل النهي عن الظلم إلى خبر عن سلوكك وبيّن أثر التحويل.","لا تَظْلِمْ. أنا لا أَظْلِمُ. انتقلنا من طلب الكفّ إلى قول يحتمل الصدق والكذب."],
    ["هل يكفي غياب علامة الاستفهام للحكم بأن الإنشاء غير طلبي؟ استدلّ.","لا. «أغلقِ البابَ» أمر يطلب فعلًا مع غياب علامة الاستفهام."],
  ],
  'f2-200': [
    ["حوّل «ابدأْ عملك» إلى طلب موجّه لغائب وعيّن علامة الجزم.","لِيَبْدَأْ عملَه. دخلت لام الأمر على المضارع فجزمته بالسكون."],
    ["انتقل من «لا تُهْمِلْ» إلى مخاطبة جماعة الذكور وعلّل تغيّر العلامة.","لا تُهْمِلوا. حُذفت النون لجزم فعل من الأفعال الخمسة بدل السكون في المفرد."],
  ],
  'f2-212': [
    ["حوّل «أين المكتبة؟» إلى سؤال تصديق، واذكر ما افترضته.","أفي آخر الممرّ المكتبةُ؟ افترضتُ مكانًا وصرت أطلب إثباته أو نفيه."],
    ["ضع «أتؤذي جارك؟» في سياق إنكار وعيّن ما يمنع تفسيره بطلب العلم.","يقولها مَن شاهد الأذى واستهجنه. مشاهدته للفعل تدلّ على أنه لا يحتاج إلى معرفة وقوعه."],
  ],
  'f2-223': [
    ["ماذا تفقد قراءة المجلس إذا نُسب النداءان إلى الأخطل؟","تضيع استجابة إسحاق وانتقال الخطاب من التماس الشفاعة إلى سؤال الأخطل عن خضوعه للقسّ."],
    ["غيّر «يا فلذة كبدي» إلى نداء بالاسم وحده. أي قرينة تضعف؟","«يا سالمُ» يعيّن المخاطَب وتضعف دلالة التحبّب التي حملتها صورة الجزء من الجسد."],
  ],
  'f2-232': [
    ["قارن «رحمك الله» في دعاءٍ و«رحم القاضي الضعيف أمس» من جهة الغرض.","الأول خبر لفظًا يراد به الدعاء، والثاني حكاية واقعة يمكن تصديقها أو تكذيبها."],
  ],
  'f2-236': [
    ["اختر مدخلًا لتعريف الخليل يجمع الصوت باللغة واشرح جامع المثالين.","بدأ ترتيب الألفاظ بالمخارج واستفاد ميزان الشعر من الإيقاع. يجمعهما الإصغاء إلى بنية اللغة المنطوقة."],
    ["هل تكفي المفاضلة المتبادلة لنسبة حكم الراوي إلى الرجلين؟","لا. يقارن كل منهما صفات صاحبه، ويضيف الراوي من عنده الصلة بين الترجيح والمصير."],
  ],
  'f2-239': [
    ["أين ينتهي حدّ التفعيلة في «جِئْنا هُ وَشْ» بحسب الوصل؟ علّل.","عند الشين الساكنة الأولى من الكلمة التالية. اكتملت مقاطع مستفعلن قبل انتهاء تلك الكلمة."],
    ["ادّعى زميل أن كل رجز نقص عن ستّ تفعيلات مشطور. فنّد بمثالين عدديين.","ذو الأربع مجزوء وذو الاثنتين منهوك، أما المشطور فثلاث تفعيلات."],
  ],
  'f2-246': [
    ["إذا أحصيت أربع تفعيلات في بيت الهزج المستعمل فهل سقط منه شطر؟","لا. في كل شطر تفعيلتان، إذ نقص من الأصل النظري تفعيلة واحدة من كل شطر."],
    ["قارن موضع التغيّر في المثال (ب) بموضعيه في المثال (ج) ص٢٤٦–٢٤٧. هل يقتصر التغيّر على آخر الشطر؟","في (ب) تغيّرت الرابعة في نهاية العجز، وفي (ج) تغيّرت الأولى والثالثة في أوّل الشطرين، فيجوز وقوع التغيّر في بداية الشطر أيضًا."],
  ],
  'f2-251': [
    ["قدّم طلبًا مدرسيًّا على طريقة التفصيل بعد الإجمال، وبيّن أثره.","نحتاج إلى عشرين كتابًا، عشرة للمطالعة وعشرة للإعارة المنزلية. يوضح التقسيم وجه الحاجة إلى العدد."],
    ["أثبت حرف النداء ثم احذفه في خطاب الخليفة، وعلّل بقاء الحركة.","يا أميرَ المؤمنين، أميرَ المؤمنين. بقي المنادى مضافًا منصوبًا، وحذف الأداة لم يغيّر عملها."],
    ["هل تكفي الهمزة في صدر «أكتبُ» لإلحاقه بـ«أَوْجَزَ» من حيث الزيادة؟","لا. الماضي «كَتَبَ» ثلاثي مجرد، وتلك همزة المضارعة. أما همزة «أوجز» فتثبت في الماضي."],
    ["هل يتغيّر وزن البداية لو استبدلنا «زَهْرَةٍ» بـ«قِصَّةٍ» في «وَكَمْ مِنْ قِصَّةٍ»؟ قطّع بداية البديل.","لا. «وَكَمْ مِنْ زَهْـ» على مَفَاعِيلُنْ مثل الأصل. انتهى المقطع الرابع بالهاء الساكنة بدل الصاد المفكوكة."],
  ],
}

const evidenceMarks = {
  '+': 'يؤيّدها الشرح',
  '-': 'يناقضها الشرح',
  '?': 'لا يكفي الشرح للحكم عليها',
}

function fieldFor(row, index) {
  if (row.id === 'f2-236') return 'المطالعة'
  if (row.id === 'f2-251') return ['المطالعة', 'النحو', 'الصرف', 'العروض'][index]
  if (['نص إثرائي', 'ملحق'].includes(row.cat)) return 'إثراء'
  return row.cat
}

// Audited primary intermediate questions. A slash separates two independently
// creditable parts. A single target earns the full two marks by itself.
const intermediateMarks = {
  'm1-12': ["اكتساب لغة الفصحاء بمخالطتهم","تخصيص الشاعر بالمعاملة التي شكا منها"],
  'm1-22': ["صلاحية الحكمة لتجارب مختلفة","تعيين موضع واحد للتجديد كالمطلع أو الصور"],
  'm1-24': ["تخيّل القارئ لنفسه على الصورة التي يتمناها","وصل الخلاف بتجدد التفسير"],
  'm1-28': ["تعدّد مجالس الشعر أو رعاته","مثال صحيح لمحاكاة الألقاب المشرقية","تعيين وجه صحيح لاتباع نثر المشرق"],
  'm1-32': ["إسناد الابتسام إلى الروض","نقل حزن الشاعر إلى الزهر","سلوّ المخاطَبين/ثبات حبّ المتكلّم"],
  'm1-38': ["تفسير صلة الزهر بحال المحبّ/الاستدلال بصورة ملائمة من النص"],
  'm1-42': ["وظيفة الراوي في نقل الخبر/دور البطل في صنع الحدث","بيان كيف يستميل جرس السجع السامعين"],
  'm1-47': ["تعيين ما حفّز الشاب إلى الكلام عن الشعر","حكمه في النسيب/حكمه في الفخر","بيان كيف روى حاله بشعره"],
  'm1-55': ["الاستدلال على ما يستوقف المارّة في المتحدّث","تعيين غرض الاستعطاف","تفسير إيهام الراوي بالنوم لتيسير الرحيل"],
  'm1-63': ["تعيين مصدر صيغ الإسناد","معنى الشيوع/معنى التطوّر"],
  'm1-65': ["تفسير انتقال اسم الموضع إلى الكلام الملقى فيه","تعيين صحار فضاءً عامًّا/مثال للمكان الفرعي"],
  'm1-72': ["بيان التقاء روافد مختلفة","شاهد صحيح على نقل المعارف الهندية"],
  'm1-76': ["تعيين اختلاف الألوان","بيان الثقة بجزاء العمل الصالح","وصف صوت أهل الجنة/وصف صوت المستغيثين"],
  'm1-81': ["نفي النسبة الأولى/تعيين البديل في الخبر الثالث","تفسير التسرّع بالحكم قبل قيام البيّنة"],
  'm1-86': ["استنتاج استقلال الرأي","بيان أثر فحص الملاحظات في سلامة التعميم"],
  'm1-89': ["بيان صون الاستنتاج من الخطأ","بيان نفع ما يوافق الغرض من علوم السابقين"],
  'm1-91': ["بيان حصر الشواهد في دلالة محددة"],
  'm1-100': ["تعيين إنكار الطمع المتمادي","بيان قيمة شهادة المجرّب في الوعظ","تفسير الزرع بأعمال الإنسان","تعيين اتّباع الأهواء أو ما في معناه","معنى مشترك صحيح يجمع الشاهدين"],
  'm1-104': ["بيان رجاء المغفرة","بيان صبرهم على ترك الشهوات أو احتمال المكاره"],
  'm1-107': ["ردّ تفاوت الأرض إلى اختلاف العقول"],
  'm1-115': ["تفسير فقد لذّة العيش في الغربة","تعيين البحر عائقًا","بيان رجاء التخفيف من الشوق","تعيين دمع المشتاق مشبّهًا به","بيان ما يفقده المرء في خراب مدينته من أنس أو أحبة"],
  'm1-120': ["حال الغريب عند النطق/حاله عند السكوت","الحضور الجسدي/غياب أثره بين الناس"],
  'm1-122': ["تعيين ما استدعته الملامح من صور دمشق أو التراث","تفسير استحضار دمشق بملمح من الدليلة أو بصورة حسّية مناسبة","بيان اختلاف فهم الأجداد عند الشاعر والدليلة"],
  'm1-124': ["بيان ارتباط استقرار الأسرة بأحوال المرأة","تمييز القدرة على ممارسة الحق من الإقرار به وحده"],
  'm1-126': ["تحديد مشهد التقطير في عيني فاطمة","الدلالة على اضطراب المتكلم أو عجزه عن إتمام حجّته"],
  'm1-129': ["تفسير السكة بمسار تشكّله اختيارات الحاضر أو قراءة تؤيّدها قرينة","أثر إعطاء المنتج/أثر تعليم الصنعة"],
  'm1-132': ["تحديد بداية الفنّ الممارس اليوم","تعيين مناسبة المديمة/تعيين مناسبة الشبّانية"],
  'm1-138': ["بيان مقتضى المناقشة/بيان مقتضى السرد","طريقة صالحة لاختبار صلة الفقرة بالخطة"],
  'm1-143': ["تحديد عدد الكلمات الصحيح، وهو ٥٠، بالأرقام أو كتابةً","تعبير جامع يختزل المواهب دون تعدادها"],
  'm1-146': ["تعيين تفصيل أو تكرار يمكن اختزاله","اختيار أثر الموروث"],
  'm1-150': ["صياغة سؤال عن وقت الفراغ/الحياد وتجنّب افتراض الإجابة","تحقيق صيغة الاستفهام/دلالة العنوان على قضية الدرس"],
  'm1-153': ["تحديد الوقفة بعد السؤال","بيان إبراز الانتظار أو الفصل بين الصوتين"],
  'm1-159': ["بيان اتخاذ القناعة ذريعة لترك العمل"],
  'm1-161': ["ذكر الشاهد/تفسير أثره","بيان ما يستدعي دمشق من ملامح أو روائح"],
  'm2-12': ["تعيين تفاوت عدد التفعيلات","تحديد مظهر من مظاهر إحياء النهر","بيان إمكان فهم الغرابة بقرائن السياق"],
  'm2-16': ["تعيين اجتماع الأضداد في النظرة","ردّ التكرار إلى التعلّق بالوعد","تفسير جهد المهاجرين في مواجهة العاصفة","بيان الحياة الكامنة أو المرتقبة","ردّ صورة الماء إلى رجاء الحياة"],
  'm2-24': ["تحديد المشبّه به/بيان وجه الشبه","بيان الكثرة التي تفيدها «كم»","وجه صحيح يصل الخاتمة بالمطلع"],
  'm2-30': ["بيان أثر القصيدة في سلوك القارئ","تواضع صاحب الرسالة/قيمة القصيدة اللاحقة"],
  'm2-34': ["تحديد معنى الانتقال في المكان أو التجربة الشعرية","تعيين الأفق الفني الذي يفتحه النص"],
  'm2-38': ["تحديد وظيفة الإرشاد في الأداء","بيان تجسيد الصراع مع الزمن","ردّ صعوبة التصنيف إلى امتزاج المأساة والملهاة"],
  'm2-43': ["موقف مرنوش/موقف يمليخا","تحديد لحظة رؤية الفتية أو فرار القادمين"],
  'm2-49': ["بيان خسارة مرنوش أسرته بمرور الزمن"],
  'm2-52': ["تحديد مركز السيرة/تحديد مركز المذكّرات","تعيين شاهد على كتابة القدماء عن ذواتهم"],
  'm2-55': ["سبب صحيح لتردّد الأب","تفسير شدة التوق إلى العلم","تحديد قصد الرفق بالوالدين"],
  'm2-60': ["تعيين حصة الأيام الستة/بيان حفظ الباقي","تعيين تجربة عمر السابقة التي تسند التحذير","تعيين توقع الربح بعد الضيافة"],
  'm2-66': ["استحضار تجاوز عقبات الصغر/بيان أثره في مواجهة الحاضر"],
  'm2-68': ["شاهد واحد صحيح على الاستقلال"],
  'm2-72': ["ربط هدف الشخصية بعائق","تحديد البعد النفسي"],
  'm2-76': ["بيان تعارض الإصرار على القرابة مع إنكارها","تعيين رواية الرجل/تعيين رواية أحمد","تحديد فقد مهارة القراءة"],
  'm2-82': ["وجه السهولة/وجه الصعوبة","بيان ضعف الطفل أمام السلطة","تعيين رغبة الجد في شراء الجريدة"],
  'm2-88': ["بيان اكتشاف علاقات جديدة عند الصياغة","تعيين وظيفة الحدث في العالم القصصي"],
  'm2-91': ["بيان حقيقة الهدر/تحديد الطبيعة المتخيّلة للنزاع","بيان سبق خصائص الأقصوصة لتسميتها"],
  'm2-96': ["بيان أثر السياق في تحديد الدلالة","تعيين ما قد يُفقد من معنى أو جمال عند النقل"],
  'm2-100': ["بيان الإحساس باتصال اللحظات","شاهد صحيح على شدة العاصفة","مظهر صحيح من مظاهر رعاية الجمال"],
  'm2-108': ["تمييز صوت كاتب السيرة/تحديد من يروي تجربة العبور","بيان انتقال السرد إلى صوت الرحالة"],
  'm2-114': ["تحديد موضع الالتقاء/بيان بقاء الخصوصية","تعليل التعاون بانتقال ضرر تلوّث المياه بين البلدان"],
  'm2-117': ["بيان صلة التجارة بتواصل الشعوب","تفسير الانتظار بما يقتضيه جمع اللُّبان"],
  'm2-121': ["إتاحة اختيار للشاب/إبقاء المشاركة الأسرية","بيان كيف يفتح العمل المشترك فرصة للتعارف"],
  'm2-124': ["بيان أثر طلب الجمهور الواسع في اختيار المضمون","ربط تشابه الرأي بتلقّي مادة موحّدة دون تمحيص"],
  'm2-130': ["تعيين صلة المسرحية المباشرة بموضوع البحث","فائدة صحيحة لفهرس الموضوعات"],
  'm2-132': ["بيان إتاحة سرد الخبرة","فائدة للملاحظات في المتابعة أو التنظيم"],
  'm2-136': ["تحديد مشكلة تربية يوسف بعد فقد أبيه"],
  'm2-138': ["بيان ما يقتضيه النظر من عمل عقلي"],
  'm2-140': ["تحديد توحيد موضوع الحُجج"],
  'm2-142': ["بيان دور الصانع في تشكيل المادة/ربطه بدور الإنسان في استثمار الوقت"],
  'm2-144': ["بيان حالة المقترح/بيان حالة القرار","إثبات التأجيل دون تحويله إلى قرار نهائي"],
  'm2-146': ["بيان أثر المثال في تجسيد الفكرة في البيئة المحلية"],
  'f1-14': ["صياغة فعل التعجّب الثاني/إلحاق الباء بالأرض مع الجرّ","اختيار فعل مساعد مستوف للشروط/إتمام التعجّب بمصدر اخضرار الحقل","تحديد الموافقة لصيغة «ما أفعله»"],
  'f1-23': ["تقدير عامل ملائم للإغراء مثل «الزم»","استعمال «إيّاكِ» للمخاطبة/إتمام التحذير من الإهمال بتركيب صحيح"],
  'f1-33': ["تعيين فاعل «بئس»/تعيين المخصوص بالذم","المدح بحبّذا/وضع المعلّمات في موقع المخصوص"],
  'f1-41': ["تعيين موقع «العرب» وعامله المحذوف/بيان النصب وعلامته","ضبط آخر «معشرَ» بالفتحة"],
  'f1-48': ["وزن «أفرح» بأفعل/وزن «فرّح» بفعّل","اشتقاق «سابقَ» للدلالة على المشاركة","إعادة المعنى باستعمال «أزال» مع ما يدل على القشور"],
  'f1-53': ["تحديد معنى التظاهر بالجهل","صياغة «احمرّ» من الحروف المطلوبة"],
  'f1-57': ["بيان معنى التحوّل أو الصيرورة","وزن «احمارّ» على «افعالّ»"],
  'f1-66': ["تعيين حذف ما يحتاج إليه المخاطَب","تحديد شرط وضوح الإشارة للزائر"],
  'f1-68': ["تسمية كتاب «دلائل الإعجاز»"],
  'f1-70': ["تعيين الفعل «رفع» مسندًا","تعيين الخبر «عتيق» مسندًا","البناء للمعلوم/جعل النقّاش فاعلًا مع بقاء المعنى"],
  'f1-77': ["تعيين «في البيت» خبرًا مقدّمًا","تقديم «تمريض الأم» والمحافظة على الخبر","بيان أثر إرجاء تعيين المعدود"],
  'f1-86': ["تحويل الطلب إلى خبر/بقاء معنى المسامحة","استعمال صيغة الاستفهام/السؤال عن زمان العيد"],
  'f1-93': ["تسمية الخبر الطلبي/تعيين «إنّ»","تسمية لازم الفائدة","تحديد الحزن أو التحسّر"],
  'f1-106': ["كتابة الحروف المنطوقة من «قلم»/تمثيل التنوين بنون ساكنة وصلاً","التصنيف سببًا ثقيلًا","تعيين التفعيلة السادسة أو الأخيرة من العجز"],
  'f1-110': ["كتابة «مفاعلتن» الأولى/كتابة «مفاعلتن» الثانية في الشطر نفسه","تعيين المرتبة الخامسة للّام"],
  'f1-115': ["تعيين أربع تفعيلات في البيت","تحديد الألف الأولى أو الثاني الساكن"],
  'f2-124': ["إعراب المستثنى بالنصب/الاستدلال بتمام الكلام وإثباته","إعرابه فاعلًا مرفوعًا/تعليل تفرّغ الفعل للعمل فيه","إحلال «غير» مكان «سوى»/ضبطها بالفتح"],
  'f2-134': ["الإجابة المثبتة المناسبة لسؤال «هل»","تعيين الوظيفة النحوية/تعيين محلّ النصب"],
  'f2-146': ["استعمال همزة النداء/تركيب النداء باسم خالد","تحديد نوع المنادى المضاف/بيان النصب وعلامته"],
  'f2-155': ["تعيين جملة «لَأصونَنَّ العهدَ» جوابًا للقسم","تعيين اللام/تعيين «قد»"],
  'f2-165': ["تحديد السكون/تعيين اللام موضعًا له","تحديد كون الجواب جملة اسمية"],
  'f2-176': ["بيان إدغام التاء المبدلة في تاء الافتعال","وزن «اصطبر» على «افتعل»"],
  'f2-181': ["بيان تحرّك الواو/بيان انفتاح ما قبلها","تحديد الواو عينًا للكلمة"],
  'f2-188': ["إسناد الفعل إلى تاء المتكلم/فكّ الإدغام في «مددتُ»","إظهار الدالين/صحّة صورة الفعل المجزوم مع «لم»"],
  'f2-198': ["بيان أنّ الأمر طلب لا رواية حدث","التصنيف إنشاءً غير طلبي/تعليل التصنيف بالمدح"],
  'f2-200': ["استعمال فعل أمر يؤدي معنى لزوم المعروف","تحديد الجزم بلا الناهية/تحديد أن الفعل من الأفعال الخمسة"],
  'f2-212': ["بيان أنّ المطلوب تحديد عدد السنين","تعيين غرض التقرير"],
  'f2-223': ["بيان تقديم الثناء على إسحاق","تعيين غرض التحسّر"],
  'f2-232': ["صياغة خبر/أداء معنى نفي المساواة"],
  'f2-236': ["تحديد موضوع العروض بأوزان الشعر","تعيين رجحان العقل على العلم في وصف الخليل"],
  'f2-239': ["البدء بسببين خفيفين/إتمام الترتيب بوتد مجموع","تعيين حذف تفعيلتين من التام"],
  'f2-246': ["تحديد أربع تفعيلات","تعيين النون الأخيرة الساكنة"],
  'f2-251': ["بيان كيف يكشف التتابع تعدّد الحاجات","بيان أن «أمير» منادى مضاف","تعيين الوزن/تعيين الجذر","فكّ الصاد المشدّدة/إثبات التاء ونون التنوين في الوصل"],
}
const supportCriteria = {
  "m1-143/1": "درجة لعنوان يتصل بموضوع الفقرة وأخرى لتمييز فكرتها الأساسية دون إخلال أو إطالة.",
  "m1-159/0": "درجة لذكر الشهوات الفاسدة وأخرى لذكر الأطماع، أو ما يؤدي معناهما.",
  "m2-100/2": "درجة لذكر عنصر أو عنصرين ممّا ادّخروه، ودرجتان لاكتمال السكر والقهوة والتمر.",
  "f1-53/1": "درجة لتعيين الجذر وأخرى لدلالة الزيادة.",
  "f1-68/0": "درجة لذكر فرع صحيح أو فرعين وأخرى لإكمال الفروع الثلاثة دون تكرار.",
  "f1-93/2": "درجة لتعيين «سرورًا» وأخرى لتعيين «غمًّا»، بأيّ ترتيب.",
  "m1-47/1": "درجة لذكر جرير وأخرى لذكر الفرزدق، بأيّ ترتيب.",
  "m1-76/1": "درجة للإنفاق في السرّ وأخرى للإنفاق في العلانية.",
  "m1-89/1": "درجة لطريقة صحيحة وأخرى لطريقة ثانية مختلفة من البرهان والجدل والخطابة.",
  "m1-100/0": "درجة لتعيين الصبر وأخرى لتعيين القناعة.",
  "m1-100/4": "درجة لذكر عامل صحيح من التمهيد وأخرى لعامل مختلف منه.",
  "m1-138/0": "درجة للتعبير الشفوي وأخرى للتعبير الكتابي.",
  "m1-153/1": "درجة لتسمية ليلى وأخرى لتسمية قيس، بأيّ ترتيب.",
  "m2-24/1": "درجة لذكر فئة من المارّين بالميناء وأخرى لفئة ثانية من النص.",
  "m2-30/0": "درجة لتعيين من طلب القراءة وأخرى لتعيين من قرأ.",
  "m2-34/1": "درجة لتعيين الصورة وأخرى لتعيين اللغة. لا يُطلب شرح وظيفتيهما.",
  "m2-72/0": "درجة لتسمية مدخل صحيح وأخرى لمدخل مختلف من الشخصية والحبكة والجوّ.",
  "m2-88/1": "درجة لذكر مصدر من مصادر مادّة القصّة وأخرى لمصدر ثانٍ مختلف من النص.",
  "m2-96/0": "درجة لتعيين أحد طرفَي الترجمة وأخرى للطرف المقابل. تكفي «لغتان» للدرجتين.",
  "m2-138/0": "درجة للشواهد القرآنية وأخرى لشواهد التاريخ الإسلامي."
}
const splitTargets = {
  "m1-24/0/2/1": "نسبة الإعجاب بعزم المتنبّي إلى تفسير أحمد أمين/نسبة ترديد الحكمة إلى تفسير شكيب أرسلان",
  "m1-63/0/2/1": "بناء افتتاح ينقل الخبر عن راوٍ آخر/تعيين صاحب المشاهدة",
  "m1-65/0/2/1": "بيان دور الجماعة بين المكان والكلام/توضيح الانتقال بمشهد",
  "f2-251/1/2/0": "تحليل المنادى المضاف عند تقدير الأداة/بيان دلالة التوقير",
  "f2-251/1/2/1": "صياغة النداء مع أل/تفسير ما تبدّل في بناء المنادى وإعرابه",
  "f2-251/3/2/2/v2": "الحكم على تغيّر الوزن/تقطيع بداية البديل",
  "f1-66/0/2/1": "تحديد موضع الإخلال في الأمر/صياغة أمر يزيل الالتباس",
  "f1-66/0/2/2/v2": "تفسير إخفاق اللفظ في وصف الطريق/تفسير نجاحه عند تعيين المقعد",
  "f1-66/1/2/2/v2": "تفسير سبب غموض الإشارة/تصوير موقف يبيّن الغموض",
  "f1-68/0/2/1": "بيان أثر النظم في تخصيص المخاطَب/التبويب في التقديم والتأخير",
  "f1-68/0/2/2/v2": "دراسة أثر موقع اللفظ/تبويب المسألة وربطها بالمقام",
  "m2-34/0/2/1": "الحكم على كفاية تعداد المدن/اقتراح دليل نصّي على حركة القصيدة",
  "m1-22/1/2/1": "تمييز انتظام القافية من بناء المرثية/اختبار الحكم بقرينة من الخاتمة",
  "m1-120/1/1/1/v2/r4": "بيان مفارقة الحضور والغياب/تتبّع التعاطف في الخاتمة",
  "m2-30/0/2/0": "بيان أثر القصيدة في قارئ بعينه/بيان حدود التعميم",
  "m2-30/1/2/0": "تفسير بكاء الطبيعة في مشهد التشييع/ربطه بدور المخيّلة في تأويل الواقع",
  "m2-30/1/2/1": "بيان تواضع الشاعر في رسالته/مقابلته بصورة الشتاء الباكي أو ما يسند امتداد أثره",
  "m2-49/0/2/1/r4": "تفسير غياب الأب عن عمر ابنه/تحديد ما يبقى من الفجيعة بعد الحذف",
  "m2-88/1/2/1": "اقتراح وظيفة سردية للمفتاح/اقتراح وظيفة ثانية مختلفة تفسّر حضوره",
  "f2-232/0/1/1/v2/r4": "صورة الماضي وقصد الدعاء/صورة الاستفهام وقصد نفي المساواة",
  "f2-236/1/1/1/v2": "تعيين الحكمين المتقابلين/تمييز تعقيب الراوي من كلام الرجلين",
  "f2-251/2/1/1/v2/r4": "تحديد همزة الزيادة في الماضي/تمييز حرف المضارعة في أُوجِزُ",
  "f2-251/2/2/0/r4": "تمييز الاستفهام من المضارعة/بيان وظيفة إنّ في تأكيد الخبر",
  "m1-22/1/1/1/v2": "تعيين الثابت/تعيين المتغيّر",
  "m1-24/0/1/1/v2": "عنصر الجذب في الشخصية/عنصر الجذب في القول",
  "m1-28/2/1/1/v2": "الحكم على لزوم السجع/تفسير الحكم",
  "m1-28/2/2/1": "صياغة الخبر بالأسلوبين/اختيار الأنسب للديوان",
  "m1-32/1/2/1": "تغيير وجهة النظر/تفسير ما تفتقده الصورة",
  "m1-38/0/2/1": "توظيف الندى في الحالتين/تفسير اختلاف الدلالة",
  "m1-55/0/1/1/v2": "تفصيل بصري/تفصيل سمعي",
  "m1-81/0/1/1/v2": "ترتيب الروايات/بيان موقف الجاحظ",
  "m1-89/1/1/1/v2": "تحديد الشرط/بيان نظيره الفكري",
  "m1-100/0/1/1/v2": "تتبع السؤال والتعجّب/بيان الانتقال إلى التحذير",
  "m1-100/0/2/1": "الأداء بالنبرتين/ترجيح إحداهما",
  "m1-100/3/1/1/v2": "وجه الاشتراك/وجه الاختلاف",
  "m1-129/0/2/1/r3": "عنوان يجمع صورة السكة وقبعة الأمل/تفسير الصلة بينهما",
  "m1-143/1/1/1/v2": "تعيين ما يجوز اختصاره/تعيين ما يلزم إبقاؤه",
  "m1-150/0/2/1": "تحييد صيغة السؤال/تفسير أثر التعديل",
  "m1-153/0/2/1": "اختيار موضع وقفة/بيان أثرها السمعي",
  "m1-161/1/2/1": "تعيين موضع الانتقال/ذكر دليله",
  "f1-14/0/1/1/v2": "تحديد مكوّنات الجملة الواقعة خبرًا/تحديد موقع الأرض الإعرابي",
  "f1-33/1/1/1/v2": "تحديد المتغيّر/تحديد الثابت",
  "f1-41/0/1/1/v2": "تعيين الجماعة/بيان الحال",
  "f1-41/0/2/2/v2": "صياغة جملة الاختصاص/بيان ما يبقى بعد الحذف",
  "f1-48/0/1/1/v2": "مثال صحيح للتعدية/بيان وجه الشبه",
  "f1-48/0/2/2/v2": "صياغة الفعل المزيد في السياق/بيان أثر الزيادة",
  "f1-48/2/2/1": "اختيار الفعل الملائم/بناء السياق الآخر",
  "f1-66/1/2/1": "اقتراح إشارة مناسبة/توضيح شرط نجاحها",
  "f1-77/2/2/1": "صيغة التشويق/صيغة التعجيل بالبشارة",
  "f1-86/1/2/1": "حذف النداء/بيان أثر الحذف",
  "f1-93/0/2/1": "صياغة الخبر وفق المقام/بيان الإضافة",
  "f1-93/0/2/2/v2": "إيراد الصيغتين الملائمتين/تفسير اختلاف التوكيد",
  "f1-106/0/2/1": "بيان موضع الصواب/تعيين ما أغفله",
  "f1-106/2/1/1/v2": "تسمية طرفي الشطرين/تحديد التفعيلات الباقية",
  "f1-110/0/2/1": "إتمام مخطط التام/تحويله إلى مجزوء",
  "f1-110/1/1/1/v2": "تسمية التغيير/تحديد موضعيه",
  "f1-110/1/2/2/v2": "استعادة الأصل/تعيين موضع التغيير",
  "f1-115/1/1/1/v2": "المقابلة بين الصورتين/تحديد وحدة العدّ للتحقق",
  "m2-12/0/2/1": "تحديد الثابت الإيقاعي/بيان أثر محتمل في الإلقاء",
  "m2-38/0/1/1/v2": "تحويل التردّد إلى حركة/بيان دلالتها",
  "m2-38/0/2/1": "إبراز الدافع الأول في المناجاة/إبراز الدافع المعارض",
  "m2-38/1/1/1/v2": "تمييز الاقتباس من دراسة الأصول/بيان ما تنفرد به معالجة الفكرة",
  "m2-52/0/1/1/v2": "تحديد صاحب التجربة وراويها/بيان أثر الزمن",
  "m2-60/0/1/1/v2": "تفصيل يخصّ الحاضر/تفصيل يخصّ الطريق",
  "m2-60/0/2/1": "تعيين الخطر/تحديد الكلفة المباشرة",
  "m2-68/0/2/2/v2": "بيان مدى دلالة الشهادة/تحديد ما تعجز عن إثباته",
  "m2-114/0/2/1": "تعيين الشرط المختلّ/اقتراح طريقة لاستعادته",
  "m2-117/0/1/1/v2": "ترتيب الوسائل/تحديد من تصل بينهم",
  "m2-121/1/1/1/v2": "تعيين ما يسبق الاقتراح/تعيين ما يتبعه",
  "m2-138/0/1/1/v2": "الربط بالشاهد التاريخي/تحديد وظيفة الخاتمة",
  "m2-144/0/1/1/v2": "ترتيب بيانات الافتتاح/ترتيب المتن والختام",
  "f2-124/0/1/1/v2": "تعليل الضبط قبل النفي/بيان الجائز بعده",
  "f2-124/1/2/2/v2": "الضبط/تعليل الإعراب",
  "f2-134/0/2/0": "تحويل صيغة الاستفهام/بيان طريقة الجواب",
  "f2-146/0/2/1": "اقتراح أداتين مناسبتين/تعيين الأقلّ حسمًا في تقدير المسافة",
  "f2-146/0/2/2/v2": "نداء القريب بأداته وتسميتها/النداء بالأداة المشتركة وتسميتها",
  "f2-155/0/2/2/v2": "صياغة القسم بالواو/تعيين المحذوف",
  "f2-165/0/2/2/v2": "تركيب الشرط بإنْ/استبدال أداة الزمن الجازمة",
  "f2-165/1/2/0": "صياغة الجواب الطلبي/صياغة جواب مضارع مجزوم",
  "f2-165/1/2/2/v2": "تصويب العبارة/تعليل التعديل",
  "f2-176/0/1/1/v2": "ردّ الكلمة إلى ما قبل الإبدال/ترتيب التحوّلين",
  "f2-181/1/1/1/v2": "تعيين المحذوف واسترداده في المثال الأول/معالجة المثال الثاني",
  "f2-188/0/2/2/v2": "الإسناد إلى الضميرين/تعليل الاختلاف",
  "f2-198/0/2/0": "تحويل الكلام إلى استفهام/بيان التغيير",
  "f2-198/0/2/2/v2": "التحويل إلى خبر/بيان أثر التحويل",
  "f2-198/1/2/0": "صياغة التوجيه والخبر/توضيح الفرق",
  "f2-200/1/2/0": "صياغة الأمر/تمييز دلالة التعبيرين",
  "f2-212/0/2/2/v2": "التحويل إلى سؤال تصديق/تحديد الافتراض",
  "f2-212/1/2/0": "السياق الإنكاري/سياق الاستفهام الحقيقي",
  "f2-212/1/2/1": "سياق التقرير/سياق العتاب",
  "f2-236/0/2/2/v2": "اقتراح مدخل ملائم/شرح الرابط بين المثالين",
  "f2-239/0/1/1/v2": "تحديد موقع الشين/ترتيب المقاطع",
  "f2-246/0/1/1/v2": "شرح أثر الوصل/تحديد الباقي في الشطر",
  "f2-251/0/2/2/v2": "صياغة الطلب بالتفصيل بعد الإجمال/بيان الأثر",
  "f2-251/3/2/1": "الكتابة العروضية/تحديد الفرقين"
}
function targetRubric(target) {
  const [first,second] = target.split('/')
  return second ? 'درجة على ' + first + '، وأخرى على ' + second + '.' : 'درجتان على ' + first + '.'
}

function promptRubric(q, level, field) {
  // Subject and difficulty alone do not imply that the student owes a justification.
  if (!level) return 'درجتان للتحديد الصحيح وصفر لغيره. تُقبل العبارة المكافئة.'
  const ask = q.replace(/[\u064b-\u0652\u0670]/g, '')
  if (ask.startsWith('أين تضع مقالة')) return 'درجة لتعيين موضع المقالة وأخرى لتعيين موضع الشاهد المسرحي.'
  if (ask.startsWith('أين تضع تشبيه')) return 'درجة لموضع التشبيه في الخطة وأخرى لبيان صلته بفقرة القراءة.'
  if (/استشهد|استدل|مستدلا|بشاهد|بقرينة|وادعم|دافع عن|فنّد|فند/.test(ask))
    return 'درجة على الجواب، وأخرى على الدليل الذي يسنده وفق المطلوب.'
  if (/[؟.]\s*علل|ثم علل|مع تعليل|وعلل|علل اختيار|وسوغ|وسوّغ|وبرر|وفسر|واذكر السبب|مع التعليل|معللة|معللا/.test(ask))
    return 'درجة على المطلوب الأول، وأخرى على تعليله أو تفسيره.'
  if (/قارن|وازن|فرق بين|الفرق بين|ميز بين|وجهين|صورتين|ما طرفا|قابل بين/.test(ask))
    return 'درجة لكلّ طرف وفق وجه المقارنة المطلوب.'
  if (/فكك .*مقطعين/.test(ask)) return 'درجة لتحديد كل مقطع تحديدًا صحيحًا.'
  if (/^كم |^ما ترتيب|^ما وزن|^ما محل|^ما المسند|^ما الخبر|^ما الغرض|^أين |^من هو/.test(ask))
    return 'درجتان للتحديد الصحيح وحده.'
  if (/^زن |^اضبط|^أسند|^صنف|^صغ|^اكتب|^اقترح|^أنشئ|^حرر|^لخص|^حول|^اختزل|^ضع |^صمم|^وظف|^وسع/.test(ask))
    return 'درجتان لصحة الناتج وفق قيود السؤال. تُقبل صياغة مكافئة.'
  if (/^لماذا|^لم |^فسر|^علل|ما سبب/.test(ask))
    return 'درجتان لسبب يفسّر الظاهرة المطلوبة. تُقبل صياغة أخرى تؤدّي المعنى.'
  if (/ما أثر|ما دلالة|ماذا يوحي|ماذا توحي|ما وظيفة/.test(ask))
    return 'درجتان لتفسير الأثر أو الدلالة المطلوبة في السياق. تُقبل قراءة بديلة مناسبة.'
  if (/^أعرب|ما إعراب/.test(ask))
    return 'درجة لتعيين الوظيفة النحوية، وأخرى لاستيفاء الإعراب في التركيب.'
  if (/^انقد|^ناقش|كيف تردّ|كيف ترد |حجة|تقوّم/.test(ask))
    return 'درجة لمعالجة موضع الخلاف، ودرجة لسلامة الاستدلال في المناقشة.'
  return 'درجتان للإجابة المستوفية للمطلوب. تُقبل عبارة مكافئة.'
}

// Keep choices stable through redraws, teacher editions and restores.
function orderOptions(values, seed) {
  const n = seed % 3
  return values.slice(n).concat(values.slice(0, n))
}
const rewordedPrompts=new Set([
  'm1-38/0/1/0','m1-63/1/0/1/v2','m1-63/1/0/2/v2','m1-89/1/1/0',
  'm1-120/1/1/1/v2','m1-122/1/0/0','m2-49/0/2/1','m2-68/0/0/2/v2','m2-34/1/2/2/v2',
  'f1-66/1/0/0','f2-232/0/1/1/v2','f2-251/2/2/0','f2-251/2/2/1',
  'f2-251/2/1/1/v2','f2-236/1/0/1/v2','f2-251/2/0/1/v2'
])
// BEGIN RC4
const reviewedGuided = {
  "m1-12/0": [
    "قارن ما وجده المتنبّي عند سيف الدولة بما وجده عند كافور.",
    "عاش عند سيف الدولة في حلب تسع سنوات عدّها الكاتب أطيب أيامه، أمّا كافور فأخلف وعده بالولاية، فهجاه المتنبّي.",
    "وصف طيب العيش في صحبة سيف الدولة/تفسير خيبته عند كافور بإخلاف وعد الولاية",
    "تُقبل مقابلة فرح الظفر عند سيف الدولة بإخفاق آمال الشاعر في مصر.",
    "المؤنس · الفصل الأوّل · ص ١٢–١٣"
  ],
  "m1-12/1": [
    "لماذا يستهلّ الشاعر عتابه في بيت «يا أعدل الناس إلّا في معاملتي» بمدح عدل الأمير؟",
    "يحتجّ على سيف الدولة بعدله الذي عُرف به، فتبدو معاملة الشاعر وحده استثناءً يناقض ذلك العدل ويستدعي إنصافه.",
    "تفسير الاحتجاج بصفة العدل/كشف التناقض بين الصفة ومعاملة الشاعر",
    "يُقبل أن المدح يهيّئ الأمير لسماع العتب إذا بُيّن كيف يحرجه الاستثناء ويدعوه إلى الإنصاف.",
    "المؤنس · الفصل الأوّل · ص ١٤"
  ],
  "m1-28/0": [
    "كيف تغيّر الحكم في الأندلس من عهد الأمويين إلى عهد الطوائف؟ استنتج أثر ذلك المحتمل في مجالس الأدب.",
    "اتخذ الأمويون قرطبة عاصمة فغدت مركز معرفة، ثم انقسمت الدولة إلى طوائف في مدن منها إشبيلية وغرناطة. ويُرجَّح أن تعدّد مقارّ الحكم أتاح للأدباء مجالس في مدن شتّى.",
    "بيان الانتقال من حكم موحّد إلى دويلات/تفسير إمكان تعدّد مجالس الأدب بتعدّد المراكز",
    "يُقبل الاستدلال ببلنسية أو سرقسطة مع بيان الانتقال من مركز الحكم الواحد إلى مراكز متعددة مع ربط ذلك باحتمال تعدّد المجالس.",
    "المؤنس · الفصل الأوّل · ص ٢٨–٢٩"
  ],
  "m1-28/1": [
    "افصل أثر البيئة عن التجديد في هيئة الشعر.",
    "أمدّت طبيعة الأندلس وعمرانها الشعراء بموضوعات للوصف وصور من بيئتهم، وجدّد الموشّح في الموسيقى والقافية مع بقاء الأغراض المألوفة.",
    "أثر البيئة في الوصف أو الصورة/تعيين التجديد في موسيقى الموشّح أو قافيته",
    "يُقبل ذكر مجالس الغناء ضمن بيئة نشأة الشعر مع تمييزها من التغيير في البناء الإيقاعي.",
    "المؤنس · الفصل الأوّل · ص ٢٩–٣١"
  ],
  "m1-28/2": [
    "هل لزم الكتّاب السجع في كلّ رسالة؟ فسّر.",
    "لا، فالكاتب يقيّد استعمال السجع بكلمة «أحيانًا»، وهذا يعني أن الكتّاب استخدموه في بعض المواضع وتركوه في غيرها.",
    "نفي لزوم السجع/تفسير دلالة قيد «أحيانًا» أو ما يكافئه",
    "يُقبل القول إن السجع خيار أسلوبي لأن الكتاب قصره على بعض المواضع، من غير اشتراط تسمية النثر المرسل.",
    "المؤنس · الفصل الأوّل · ص ٣١"
  ],
  "m1-32/0": [
    "عيّن صاحب الحال في «إنّي ذكرتُكِ بالزهراء مشتاقًا»، وصِل شوقه بحركة النسيم.",
    "صاحب الحال «مشتاقًا» هو تاء الفاعل في «ذكرتُكِ»، وهي تعود إلى الشاعر. رَقَّ النسيم في هبوبه فكأنه أحسّ بشوقه وأشفق عليه.",
    "تعيين تاء الفاعل العائدة إلى الشاعر/ربط رقّة النسيم بالإشفاق على المشتاق",
    "يُقبل تعيين الشاعر المتذكّر مع تفسير لين النسيم بأنه يواسيه في حنينه.",
    "المؤنس · الفصل الأوّل · ص ٣٢،٣٦"
  ],
  "m1-32/1": [
    "ما الخيط بين قطرات الندى وذكرى الوصل؟",
    "كان الزهر يحيط بالحبيبين حين اختلسا ساعات الوصل. وحين أرق الشاعر بعد الفراق رأى في ندى الزهر دموعًا تشاركه الحنين إلى تلك الساعات.",
    "ربط الزهر بذكريات لقاء الحبيبين/تفسير الندى دموعًا تشارك الشاعر أرق الفراق",
    "تُقبل قراءة تجمع المكان المشترك بين الماضي والحاضر بصورة الزهر الباكي لما أصاب الشاعر.",
    "المؤنس · الفصل الأوّل · ص ٣٢"
  ],
  "m1-32/2": [
    "قارن العهد القديم بموقف الطرفين اليوم.",
    "في الماضي كان الحبيبان يتسابقان في خالص الود، أمّا اليوم فقد سلا المخاطَب وبقي الشاعر على عشقه.",
    "بيان المشاركة في الود قديمًا/بيان سلوّ طرف وثبات الآخر اليوم",
    "يُقبل التعبير بضميري الجمع كما في القصيدة، فقد اشترك الطرفان في الوفاء ثم انفرد المتكلمون بالثبات.",
    "المؤنس · الفصل الأوّل · ص ٣٣"
  ],
  "m1-42/0": [
    "اربط تبدّل المظهر بوسيلة كسب الرزق.",
    "يتقمّص أبو الفتح دور خطيب يأسر الجمهور ببيانه أو مشعوذ يضحكه بحيله، ويستغل إعجاب الناس به في كل مرة لتحصيل المال.",
    "وصف تبدّل دور أبي الفتح/ربط تأثيره في السامعين بتحصيل المال",
    "يُقبل توضيح أنه يبدّل أسلوبه بين الإقناع والإضحاك ليستدرّ العطاء ولو لم يسمّ الدورين.",
    "المؤنس · الفصل الأوّل · ص ٤٢،٤٤"
  ],
  "m1-42/1": [
    "وازن بين مأخذ فني وفائدة اجتماعية.",
    "يأخذ الكاتب على المقامات ضعف العناية بتحليل الشخصيات، ويقدّر فيها تصوير جانب من حياة عصرها، مثل شيوع الكُدية.",
    "تحديد مأخذ فنّي في بناء القصة/تحديد ظاهرة اجتماعية صوّرتها المقامات",
    "يُقبل ذكر ضعف العقدة أو غلبة الصنعة مع تصوير التلصص أو انقلاب بعض قيم المجتمع.",
    "المؤنس · الفصل الأوّل · ص ٤٢–٤٣"
  ],
  "m1-47/0": [
    "قارن انطباع الراوي ببراعة الشاب اللاحقة.",
    "رآه عيسى شابًّا يصغي وكأنه يفهم، فلم يجزم بعلمه. ثم صار الشاب مرجع المجلس، يجيب عن الشعراء ويفاضل بينهم بدقّة.",
    "تفسير تردّد الراوي في تقدير فهم الشاب/إظهار براعته اللاحقة في نقد الشعر",
    "يُقبل وصف انتقاله من مستمع لا يلفت النظر إلى ناقد يميّز بين جرير والفرزدق بحسب الغرض.",
    "المؤنس · الفصل الأوّل · ص ٤٧"
  ],
  "m1-47/1": [
    "مثّل لارتباط المفاضلة بالغرض.",
    "يفضّل الشاب جريرًا في النسيب لأنه أشجى، والفرزدق في الفخر لأنه أجرأ، فيتغيّر الترجيح بتغيّر الغرض.",
    "تعيين غرض وشاعره/بيان وجه تفوّق الشاعر فيه",
    "يكفي مثال واحد مكتمل، مثل تفوّق جرير في الهجاء لشدة إيلامه أو الفرزدق في الوصف لاستيفائه.",
    "المؤنس · الفصل الأوّل · ص ٤٧"
  ],
  "m1-47/2": [
    "رتّب كشف الحيلة واستمالة القوم والعطاء بحسب القصة، واذكر كيف استمال الشاب القوم وكيف انكشفت حيلته.",
    "استعطفهم برجز يصوّر فقره ويذكر عجوزًا وصغارًا، فأعطوه ما تيسّر. ثم عرفه عيسى وتبعه وشكّك في قصّة العجوز لمعرفته بنشأة أبي الفتح، فضحك أبو الفتح.",
    "تقديم الاستعطاف بالشعر على العطاء/وضع تعرّف عيسى ومساءلته بعد العطاء",
    "يُقبل اختصار النهاية إلى اكتشاف الراوي هوية الشاب وتشكيكه في خبره بعد أن نال العطاء.",
    "المؤنس · الفصل الأوّل · ص ٤٨"
  ],
  "m1-55/0": [
    "تتبّع بصر الراوي ثم سمعه عند الوصول.",
    "رأى هلال جمعًا يتوسّطه شيخ كثّ اللحية وأمامه فتى، ثم سمع الشيخ يعظ الفتى ويدعوه إلى الإصغاء.",
    "تفصيل مرئي من المجلس عند الوصول/ما سمعه هلال من الشيخ بعد ذلك",
    "تُقبل رؤية هيئة الشيخ الرثّة ثم سماع ندائه «يا بنيّ» أو وصيّته بالتواضع.",
    "المؤنس · الفصل الأوّل · ص ٥٥"
  ],
  "m1-55/1": [
    "بيّن كيف تغيّر المخاطَب وشكل القول.",
    "بدأ الشيخ ينصح الفتى نثرًا مسجوعًا، ثم التفت إلى الحاضرين يستعطفهم، وختم كلامه أمامهم بأبيات يشكو فيها إلى الله انتقاله من اليسر إلى العسر.",
    "الانتقال من نصح الفتى إلى استعطاف الجماعة/تمييز النثر المسجوع من شعر الشكوى",
    "يُقبل التمييز بين الابن المزعوم وجمهور المجلس مع توضيح أن الشكوى في الشعر موجّهة إلى الله على مسمع من القوم.",
    "المؤنس · الفصل الأوّل · ص ٥٥–٥٦"
  ],
  "m1-55/2": [
    "فسّر تبدّل شعور هلال من الفرح إلى الحيرة.",
    "فرح هلال حين دلّته بسمة الشيخ على أنه صاحبه أبو الهيثم، ثم حار حين أفاق من القيلولة فلم يجده، فقد تظاهر الشيخ بالنوم وانسلّ.",
    "تعليل الفرح بالتعرّف إلى الصاحب/تعليل الحيرة بانصرافه خفية وقت القيلولة",
    "يُقبل وصل الأنس بلقاء الحارث بمفاجأة غيابه بعد أن أوهم هلالًا بأنه نائم.",
    "المؤنس · الفصل الأوّل · ص ٥٧"
  ],
  "m1-72/0": [
    "رتّب مراحل التعامل مع الكتاب المترجم.",
    "نُقلت المؤلفات اليونانية إلى العربية، ثم درس العلماء ما نُقل وشرحوه، ثم صنّفوا كتبًا في موضوعاته ووسّعوا البحث فيها.",
    "تقديم النقل والترجمة على الدراسة والشرح/بيان الانتقال إلى التأليف في الموضوع",
    "يُقبل جمع الدرس والشرح في مرحلة واحدة بين الترجمة والتصنيف، من دون إلزام بذكر علم بعينه.",
    "المؤنس · الفصل الأوّل · ص ٧٣"
  ],
  "m1-72/1": [
    "قابل مثالًا فارسيًّا بطريقة اتصال بالهند.",
    "نقل ابن المقفّع عن الفارسية إلى العربية، ومن طرق الاتصال بالهند استقدام أطبّائها وحكمائها.",
    "تسمية مثال صحيح من الرافد الفارسي/تعيين طريق للاتصال بالهند",
    "تُقبل ترجمة آل نوبخت عن الفارسية مع التجارة أو ترجمة كتب الطب الهندية، دون حصر الاتصال بطريق واحد.",
    "المؤنس · الفصل الأوّل · ص ٧٤"
  ],
  "m1-76/0": [
    "في آية الخشية من سورة فاطر (٢٨)، كيف يبيّن ضبط لفظ الجلالة و«العلماء» مَن يخشى ومَن يُخشى؟",
    "«اللَّهَ» مفعول به مقدَّم منصوب بالفتحة، و«الْعُلَمَاءُ» فاعل مؤخّر مرفوع بالضمة. فالعلماء هم الذين يخشون الله.",
    "بيان أن فتحة لفظ الجلالة تدلّ على أنه المفعول به/بيان أن ضمّة «العلماء» تدلّ على أنهم مَن يخشون الله",
    "يُقبل أن يحدّد المخشيّ ومن يخشى بدلالة الفتحة والضمة دون اشتراط ذكر التقديم والتأخير.",
    "المؤنس · الفصل الأوّل · ص ٧٦،٨٠"
  ],
  "m1-76/1": [
    "تتبّع الصلة بين العبادة ورجاء الأجر.",
    "يتلو المؤمنون كتاب الله ويقيمون الصلاة وينفقون سرًّا وعلانية. ويرجون بهذه الأعمال تجارة لا تكسد، فيوفّيهم الله أجورهم ويزيدهم من فضله.",
    "ذكر عبادة من الأعمال المذكورة/ربط رجاء التجارة بتوفية الأجور والزيادة",
    "يُقبل تمثيل العبادة بعمل من المذكورات مع تفسير ربح التجارة بثواب محفوظ وزيادة من فضل الله.",
    "المؤنس · الفصل الأوّل · ص ٧٦"
  ],
  "m1-76/2": [
    "ميّز باعث الحمد من باعث الاستغاثة.",
    "يحمد أهل الجنة الله على إذهاب الحزن وإقامتهم في دار لا تعب فيها. ويستغيث أهل النار لشدة عذابهم طالبين الخروج ليعملوا صالحًا.",
    "تعليل الحمد بزوال الحزن أو دوام الراحة/تعليل الاستغاثة بطلب الخلاص وتدارك العمل",
    "يُقبل مقابلة نعمة الإقامة بلا مشقة بعذاب لا يخفّ يدفع أصحابه إلى طلب فرصة للعمل الصالح.",
    "المؤنس · الفصل الأوّل · ص ٧٧"
  ],
  "m1-81/0": [
    "رتّب الروايات وبيّن موقف الجاحظ منها.",
    "روى أن حيّة الدسّاس تلد، وأن الأُرْوِيّة تضع أفعى مع ولدها. ثم نقل قول من نفى ذلك عن الأُرْوِيّة وزعم أن النَّمِرة تلد وفي عنق وليدها أفعى. وتوقّف الجاحظ عن الجزم ومال إلى الإنكار.",
    "ترتيب خبر الدسّاس ثم الأُرْوِيّة ثم الرواية المخالفة عن النَّمِرة/الجمع بين التوقف عن الجزم والميل إلى الإنكار",
    "يُقبل اختصار الخبر الثالث إلى نقل الدعوى من الأُرْوِيّة إلى أنثى النمر مع بيان ترجيح الردّ دون القطع به.",
    "المؤنس · الفصل الأوّل · ص ٨١،٨٣"
  ],
  "m1-81/1": [
    "متى يكون التريث أجدى من الحسم؟",
    "عند تعارض الروايات أو ضعف سند الخبر يحسن تعليق الحكم، فيُفحص الدليل قبل التصديق أو التكذيب.",
    "تعيين حالة تبرّر التوقف/تفسير فائدته في التثبّت قبل الحكم",
    "يُقبل التمثيل بخبر الأُرْوِيّة والرواية المخالفة إذا رُبط اختلافهما بالحاجة إلى التثبّت.",
    "المؤنس · الفصل الأوّل · ص ٨١–٨٢"
  ],
  "m1-100/0": [
    "تتبّع الانتقال من السؤال إلى التعجب ثم التحذير.",
    "يسأل الشاعر نفسه لائمًا طمعها ومذكّرًا بالكفاف، ثم يستحسن الصبر والقناعة ويستنكر غفلة الناس. ويحذّرهم من الاغترار بالحياة فكلّ حيّ يذوق الموت.",
    "تتبّع لوم النفس ثم التعجّب من فضل القناعة أو غفلة الناس/تفسير التحذير بحتمية الموت",
    "يُقبل وصل سؤال الكفاف بالتعجّب من الانخداع بتعاقب الليل والنهار، ثم بيان دلالة كأس المنايا على المصير المحتوم.",
    "المؤنس · الفصل الأوّل · ص ١٠٠"
  ],
  "m1-100/1": [
    "بيّن كيف تتساند المرارة المحسوسة ومصائر الأثرياء.",
    "يشبّه الشاعر ما ذاقه من تقلّب الزمن بمرارة الصاب والسلع. ويؤكّد مصير الأثرياء قسوة هذا التقلّب، إذ ماتوا وخلّفوا الثروة التي جمعوها.",
    "تفسير المرارة الحسية بتجربة الزمن/تأييدها بمفارقة الأثرياء ما جمعوه",
    "يُقبل بيان أن طعم التجربة المرّ يمهّد للاعتبار بمن نفعه ما قدّمه لنفسه وترك ماله وراءه.",
    "المؤنس · الفصل الأوّل · ص ١٠٠–١٠٢"
  ],
  "m1-100/2": [
    "اربط زمن الحساب بمنطق الصورة الزراعية.",
    "يقصد بـ«غدًا» يوم البعث والحساب. فالعمل في الدنيا بمنزلة الزرع، والجزاء يومئذ بمنزلة حصاد ما زرع كل إنسان.",
    "تعيين زمن الحساب/مقابلة عمل الإنسان وجزائه بالزرع وحصاده",
    "تُقبل قراءة تبيّن أن المرء يلقى يوم القيامة نتيجة عمله كما يجني الزارع ثمرة بذره.",
    "المؤنس · الفصل الأوّل · ص ١٠١–١٠٢"
  ],
  "m1-100/3": [
    "كيف تغيّرت حال الجماعة، وما سبب ذلك في البيتين الأخيرين؟",
    "كان الناس جماعة واحدة، فعبثت بهم الأهواء والبدع وشتّتهم حبّ الدنيا، فصاروا فرقًا.",
    "وصف الانتقال من الاجتماع إلى التفرّق/تسمية ما فرّقهم في البيتين",
    "يُقبل التعبير بتحوّل الجماعة إلى شِيَع بسبب اتباع الأهواء أو التعلّق بالدنيا.",
    "المؤنس · الفصل الأوّل · ص ١٠١–١٠٢"
  ],
  "m1-100/4": [
    "رتّب ثلاثة سياقات لتطوّر المعنى الزهدي.",
    "تأمّل بعض شعراء الجاهلية زوال النعيم، ثم حثّ الإسلام على التقوى والعمل للآخرة، وفي العصر العباسي اتسع التأمل في الموت وما وراء الوجود مع تفاعل الثقافات.",
    "ترتيب ثلاثة عصور من سياقات الدرس/ربط كل عصر بملمح من الزهد فيه",
    "يُقبل إدراج العصر الأموي في موضعه بين صدر الإسلام والعصر العباسي، مع ذكر الوعظ في مواجهة الترف أو الزهد القائم على المحبة.",
    "المؤنس · الفصل الأوّل · ص ٩٧–٩٨"
  ],
  "m1-115/0": [
    "قارن مدلولي الحياة عند المغترب.",
    "المغترب حيّ بجسده، لكنه لفقد الأهل وبهجة الوطن كالميت شعورًا، فالموت المثبَت مجازي والمنفي حقيقي.",
    "تفسير بقاء الحياة الحسية/تفسير موت البهجة في الغربة",
    "تُقبل مقابلة سلامة الجسد بفقد الأنس بعيدًا عن الأحبة، دون اشتراط تسمية المجاز.",
    "المؤنس · الفصل الأوّل · ص ١١٥"
  ],
  "m1-115/1": [
    "اشرح التوتر بين «عسى» و«هيهات».",
    "تُحيي «عسى» أمل الشاعر في قرب الديار، وتردّه «هيهات» إلى واقع الفراق واستبعاد العودة.",
    "تفسير رجاء القرب في «عسى»/تفسير إحباط البين لذلك الرجاء في «هيهات»",
    "تُقبل مقابلة أمنية اللقاء بحكم الواقع ببُعده، مع نسبة المعنى إلى كل لفظ.",
    "المؤنس · الفصل الأوّل · ص ١١٥،١١٨"
  ],
  "m1-115/2": [
    "تتبّع انتقال الشاعر من سؤال السفن عن أخبار بلده إلى رجاء رسالة حبّ.",
    "يمرّ بالبحر مشتاقًا إلى بلده، فيسأل السفن عن أخباره ويعود ملوّعًا. ثم يتمنّى رسالة حبّ يستعين بها على سقامه.",
    "ربط سؤال السفن بطلب خبر الوطن وما أعقبه من لوعة/بيان رجائه أن تخفّف الرسالة ألمه",
    "تُقبل قراءة تبرز تحوّل الطلب من خبر عام عن البلد إلى كلمة حبّ تداوي شوقه.",
    "المؤنس · الفصل الأوّل · ص ١١٦"
  ],
  "m1-115/3": [
    "اجمع قيمة الأرض الحسية وقيمتها الوجدانية.",
    "يدعو للقيروان بمطر يحيي أرضها ويعيد خيراتها، ويشبّه هذا المطر بدموعه الغزيرة، فيجعل صورة السقيا تعبيرًا عن شدّة حنينه إليها.",
    "تحديد معنى حسّي للأرض أو سقياها/ربطه بصورة تدل على تعلّقه بها",
    "تُقبل صورة التربة كالمسك والحصى كالجواهر إذا فُسّرت بأنها تكشف نفاسة القيروان في قلب الشاعر.",
    "المؤنس · الفصل الأوّل · ص ١١٦–١١٧"
  ],
  "m1-115/4": [
    "فرّق بين اللوعة وتعداد المناقب والتأمل.",
    "الندب بثّ لوعة الفقد، والتأبين تعداد فضائل الراحل وبيان خسارة الجماعة، والعزاء انتقال من موت الفرد إلى التأمّل في مصير الإنسان.",
    "تمييز لوعة الندب من ثناء التأبين/تفسير انتقال العزاء من الفقد الفردي إلى تأمّل الحياة والموت",
    "يُقبل بيان الفرق بأمثلة تمثّل بكاء قريب، وتخليد مناقبه، والتفكّر في فناء الحياة، مع تعيين كل لون.",
    "المؤنس · الفصل الأوّل · ص ١١٢–١١٣"
  ],
  "m1-124/0": [
    "صِل بين العماد وقضية الإنصاف.",
    "يشبّه الفاسي المرأة بعماد يحمل بناء الأسرة. ولأن استقامة البناء تتوقف على عماده، فإن إنصافها وتحسين وضعها يحفظان الأسرة ويسهمان في إصلاح المجتمع.",
    "شرح وظيفة العماد في صورة الأسرة/ربط إنصاف المرأة بصلاح الأسرة والمجتمع",
    "يُقبل بيان أن ظلم المرأة يضعف أساس الأسرة ويعوق إصلاح المجتمع، استدلالًا بما يصيب البناء عند اختلال عماده.",
    "المؤنس · الفصل الأوّل · ص ١٢٤"
  ],
  "m1-124/1": [
    "بيّن التغيير المطلوب من المجتمع إلى جانب الإعداد.",
    "يدعو الكاتب إلى التخلّي عن التقاليد الجامدة التي تعوق إنصاف المرأة، وإفساح المجال لها لتتولّى أعمالًا اجتماعية واقتصادية وسياسية.",
    "بيان التغيير المطلوب في النظرة الموروثة/تحديد أثره العملي في إتاحة المشاركة",
    "يُقبل تعيين تغيير موقف الرجال من القيود الموروثة مع ذكر مجال واحد من مجالات العمل الواردة.",
    "المؤنس · الفصل الأوّل · ص ١٢٤–١٢٥"
  ],
  "m1-126/0": [
    "كيف تغيّر شعور إسماعيل حين عرف ما تقطّره أمّه في عينَي فاطمة؟",
    "بدأ إسماعيل متضايقًا من اختلاف ما يراه عمّا يألفه. وحين تألّمت فاطمة وعرف أن أمّه تقطّر زيت القنديل في عينيها قفز مذعورًا، وقد صدمه المشهد وهو طبيب عيون.",
    "تحديد شعوره الأول بالضيق أو الاغتراب/تعليل تحوّله إلى الفزع باكتشاف ما يُقطَّر في عيني فاطمة",
    "يُقبل البدء بحيرته من عصابة العينين ثم تفسير فزعه من الزيت بألم فاطمة وخبرته طبيبًا.",
    "المؤنس · الفصل الأوّل · ص ١٢٦"
  ],
  "m1-126/1": [
    "بيّن علاقة سرعة الأحداث بتعثّر الكلام.",
    "بعد جدال البيت انتزع إسماعيل الزجاجة ورماها، ثم اندفع إلى المقام وحطّم القنديل. لم يكد يردّد «أنا» حتى هجمت الجموع، فسبقت الأفعال السريعة قدرته على إتمام كلامه.",
    "تتبّع أفعال متعاقبة تُظهر تسارع الصدام/ربط هجوم الجموع بتكرار «أنا» وانقطاع الجملة",
    "يُقبل الاقتصار على تحطيم القنديل وهجوم الجموع عند تفسير كيف حُرم من إتمام عبارته.",
    "المؤنس · الفصل الأوّل · ص ١٢٧–١٢٨"
  ],
  "m1-129/0": [
    "كيف يتخفّى المستقبل في صورة الشبح، ومَن يضع القبعة؟",
    "نحن نضع بأيدينا قبعة الأمل على رأس المستقبل المصوَّر شبحًا، فيختفي عن أنظارنا.",
    "تفسير التخفي بقبعة الأمل/إسناد وضع القبعة إلينا نحن",
    "يُقبل القول إن الإنسان يحجب عن نفسه صورة المستقبل حين يُلبس الشبح قبعة الأمل.",
    "المؤنس · الفصل الأوّل · ص ١٢٩"
  ],
  "m1-129/1": [
    "بيّن كيف يجتمع التيسير والعمل في مثال النسيج.",
    "تعلّم الدولة المرء كيف يغزل القطن والصوف، ثم يختار هو ما ينسجه ويعمل بيديه. فالتيسير بتعليم المهارة، والعمل باستعمالها في صنع ما يحتاج إليه.",
    "تحديد دور الدولة في تعليم الغزل/بيان دور المواطن في اختيار ما ينسجه وإنتاجه",
    "يُقبل بيان أنّ الدولة تتيح تعلّم مهارة الغزل، ويختار الفرد نسيجه ويصنعه بجهده.",
    "المؤنس · الفصل الأوّل · ص ١٣٠–١٣١"
  ],
  "m1-132/0": [
    "حدّد طرفي المفارقة ونوع الدليل الناقص.",
    "يمكن تتبّع تاريخ عُمان إلى عصور بعيدة، ويظلّ عمر نمط موسيقي يُمارس اليوم غير محسوم. نحتاج شاهدًا مؤرَّخًا على أداء ذلك النمط بعينه.",
    "بيان الفرق بين معرفة تاريخ عُمان وتعذّر تأريخ النمط/تحديد دليل تاريخي يخص النمط نفسه",
    "تُقبل وثيقة مؤرّخة تصف أداء النمط وصفًا يميّزه، دون عدّ قدم البلاد وحده برهانًا على عمره.",
    "المؤنس · الفصل الأوّل · ص ١٣٢"
  ],
  "m1-132/1": [
    "قابل بين فنّ يرافق العمل وآخر يصاحب الاحتفال.",
    "المديمة من غناء البحّارة المصاحب للعمل في البحر، والشبّانية غناء ورقص يؤدَّيان احتفالًا بعودة البحّارة سالمين.",
    "تسمية فنّ وبيان سياق العمل الذي يصاحبه/تسمية فنّ وبيان مناسبة الاحتفال به",
    "يُقبل الجمع بين المديمة في العمل البحري وأغاني الأعراس في الاحتفال بالزواج الواردة ص١٣٥.",
    "المؤنس · الفصل الأوّل · ص ١٣٣،١٣٥"
  ],
  "m1-138/0": [
    "كيف تنتقل من فعل التكليف إلى خطة الموضوع؟",
    "أحدّد من الفعل نوع العمل المطلوب، ثم أستخرج الكلمات المفتاحية وأرتّب العناصر وفقه. فإذا طُلب مني سرد حدث رتّبت وقائعه من البداية إلى النهاية.",
    "فهم نوع الكتابة من فعل التكليف/ترتيب عناصر الخطة بما يخدم ذلك النوع",
    "يُقبل تحديد أن «حلّل» تقتضي تفكيك فكرة إلى عناصر وشرح الروابط بينها، أو خطة مناسبة لوصف مشهد.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٣٨–١٣٩،١٤١"
  ],
  "m1-138/1": [
    "رتّب خطوات تحرير الموضوع قبل مراجعة اللغة واذكر وظيفة كلّ خطوة.",
    "أمهّد للقضية وأعرض عناصرها في المقدّمة، ثم أفصّلها بالتتابع في فقرات مترابطة، وأختم بخلاصة تفتح بابًا لمزيد من التفكير.",
    "تقديم تمهيد الموضوع ثم تفصيل عناصره في الجوهر/إنهاء التحرير بخاتمة تلخّص أهم الأفكار",
    "يُقبل ترتيب المقدمة ثم العرض المتدرّج ثم الخاتمة مع وصف موجز لوظيفة كل قسم.",
    "المؤنس · الفصل الأوّل · ص ١٣٩–١٤١"
  ],
  "m1-143/0": [
    "اشرح وظيفة عناوين الفقرات والكلمات المحورية.",
    "يلخّص العنوان فكرة الفقرة فيسهل ترتيب الأفكار، وتدلّ الكلمات المحورية على ما يتصل بجوهر النص فيُصان عند الاختصار.",
    "تحديد وظيفة العنوان في تمثيل فكرة الفقرة/بيان دور الكلمات المحورية في حفظ المعنى الأساسي",
    "يُقبل أن العناوين ترسم بنية النص، وأن الكلمات تُعين على تمييز الجمل الجوهرية من التفاصيل.",
    "المؤنس · الفصل الأوّل · ص ١٤٣–١٤٤"
  ],
  "m1-143/1": [
    "ميّز ما يُختصَر وما لا يُستغنى عنه في الثناء على الشاعر.",
    "أجمع تعداد الذاكرة والخيال واللغة في عبارة «مواهب المتنبّي». وأُبقي أنه استوعب خصائص الشعر العربي مضمونًا وأداءً، ثم وسّع بما لديه مجال الإبداع فيه.",
    "تحديد تفصيل يمكن اختصاره أو حذفه/حفظ العلاقة بين استيعاب الخصائص والإضافة إليها",
    "تُقبل صياغة تجمع الأغراض والمعاني والصور في «خصائص الشعر»، وتحفظ تميّز المتنبّي بتمثّلها وإغنائها.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٤٥"
  ],
  "m1-146/0": [
    "ضع مخططًا يربط المرأة بالأسرة والمجتمع.",
    "١. المرأة أساس الأسرة. ٢. تحسين أحوالها يدعم استقامة الأسرة. ٣. لذلك يُعَدّ تحسين أحوال المرأة شرطًا لإصلاح المجتمع.",
    "بيان أثر حال المرأة في الأسرة/وصل هذا الأثر بإصلاح المجتمع في تسلسل واضح",
    "يُقبل مخطط من خطوتين أو جملة سببية تصل دور المرأة في الأسرة بضرورة إنصافها لإصلاح المجتمع.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٤٦،١٤٨–١٤٩"
  ],
  "m1-146/1": [
    "ماذا تراجع بعد حذف تفصيل من الحجة؟",
    "أراجع بقاء الفكرة ورابطها بعد الحذف. فحذف وصف انهيار البناء جائز ما دمتُ أبيّن أن تحسين حال المرأة لازم لإصلاح المجتمع لأنها أساس الأسرة.",
    "التحقّق من بقاء الفكرة الأساسية/التحقّق من بقاء العلاقة بين السبب والنتيجة",
    "يُقبل مثال آخر يبيّن ما أمكن حذفه وكيف ظلّ استدلال الكاتب مفهومًا بعده، أو إعادة التفصيل إن لزم.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٤٨–١٤٩"
  ],
  "m1-150/0": [
    "رتّب الانتقال من القضية إلى تصنيف الشهادات.",
    "أحدّد ما أبحثه في أوقات فراغ الشباب، ثم أجمع شهادات عن أنشطتهم وأسجّلها وأتحقّق منها، وأصنّفها بحسب تشابه الأنشطة واختلافها.",
    "تحديد القضية ثم جمع الشهادات والتحقّق منها/تصنيف الشهادات بمعيار يخدم القضية",
    "يُقبل التصنيف بحسب الوقت المخصّص للنشاط أو العوائق المشتركة إذا سبقه جمع منضبط مرتبط بسؤال التحقيق.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٥٠،١٥٢"
  ],
  "m1-150/1": [
    "اربط مدخل التحقيق وخاتمته بما جُمع من بيانات.",
    "أفتتح بمشهد موثّق من يوم شاب يبيّن كيف يقضي فراغه، وأختم بخلاصة ما اتّفقت عليه الشهادات وما اختلفت فيه بشأن استثمار الوقت.",
    "بناء مدخل يستند إلى مادة التحقيق/ربط الخاتمة بما كشفته البيانات أو الآراء",
    "يُقبل البدء باقتباس موثّق أو خلاصة للبيانات، مع خاتمة تربط النتائج بالقضية أو تعود إلى المشهد الافتتاحي.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٥١–١٥٢"
  ],
  "m1-153/0": [
    "بيّن أثر تقسيم المعنى في الوقف والتنغيم.",
    "أقف عند اكتمال وحدة المعنى كي يسمعها المتلقّي مترابطة، وأغيّر نبرتي عند الانتقال من سؤال إلى جواب ليُدرك اختلاف المقصد.",
    "جعل الوقف تابعًا لاكتمال المعنى/تفسير تغيّر النبرة بتغيّر المقصد",
    "يُقبل مثال آخر يجمع وقفة تحفظ ترابط العبارة ونبرة تميّز معناها، كتعجّب يتبعه تقرير.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٥٥–١٥٦"
  ],
  "m1-153/1": [
    "وزّع النبرة والوقفة بين صوتي الحوار.",
    "أسأل بصوت ليلى عن دموع قيس بنبرة تجمع الدهشة والقلق، وأقف قليلًا بعد السؤال. ثم أبدأ جواب قيس بصوت حنون متألّم حين يذكر سقمها.",
    "تمييز نبرة السؤال من نبرة الجواب بما يناسب المعنى/تحديد وقفة تفصل الصوتين عند انتقال الدور",
    "يُقبل اختيار تبادل آخر من حوار ص١٥٧–١٥٨ وتعيين نبرتين تلائمانه ووقفة عند تبدّل المتكلم.",
    "تطبيق على المؤنس · الفصل الأوّل · ص ١٥٦–١٥٨"
  ],
  "m1-159/0": [
    "قابل بين قناعة تضبط الرغبة وأخرى تعطل العمل.",
    "القناعة التي تكبح الطمع تهذّب الرغبة وتعين على السعادة، أما اتخاذ القناعة ذريعة لترك السعي فيُورث الخمول ويزيد الإنسان كدرًا.",
    "ربط ضبط الشهوات بأثره المحمود/ربط تعطيل السعي بالخمول أو الشقاء",
    "يُقبل بيان أن الأولى تمنع الانقياد للطمع مع بقاء العمل، والثانية توقف المبادرة وتُبعد عن السعادة.",
    "المؤنس · الفصل الأوّل · ص ١٥٩–١٦٠"
  ],
  "m1-161/0": [
    "تتبّع موقع الشاهد من القراءة إلى فقرة العرض.",
    "أعيد القراءة في ضوء الأسئلة، وأحدّد وحدات النص وأختار عبارة دالّة من كلّ وحدة. وفي فقرة العرض أبيّن كيف يخدم أسلوب العبارة معنى الوحدة.",
    "اختيار الشاهد الملائم للوحدة بعد القراءة/شرح صلة أسلوب الشاهد بالمعنى في العرض",
    "يُقبل وصف اختيار صورة أو تركيب من النص ثم توظيفه في الفقرة دليلًا مفسَّرًا على الفكرة.",
    "المؤنس · الفصل الأوّل · ص ١٦٢–١٦٣"
  ],
  "m1-161/1": [
    "افصل المكان الحاضر عن الماضي المستعاد.",
    "يلتقي الشاعر دليلتَه عند مدخل قصر الحمراء في غرناطة. وتستعيد ذاكرته بيتَه القديم في دمشق وماضي العرب في الأندلس بما فيه من رايات أميّة.",
    "تعيين غرناطة أو مدخل الحمراء مكانًا للقاء الحاضر/تعيين ماضٍ مستعاد مع علامة تدل عليه",
    "يُقبل ربط الحمراء الحاضرة بالأندلس زمن طارق بن زياد، أو بدمشق التي عادت إلى الذاكرة في صورة البيت والأم.",
    "المؤنس · الفصل الأوّل · ص ١٦٤–١٦٧"
  ],
  "m2-12/0": [
    "اشرح العلاقة بين الانفعال ونهاية السطر.",
    "ينهي الشاعر سطره حيث يقتضي انفعاله، فيطول السطر أو يقصر بتغيّر عدد التفعيلات مع بقاء تفعيلة الرَّمَل في المثال.",
    "ربط موضع الوقف بانفعال الشاعر/تفسير اختلاف طول السطر بعدد التفعيلات",
    "يُقبل التمثيل بسطر من «فاعلاتن» واحدة وآخر من أربع إذا ربط تفاوت الطول بالتجربة الشعورية.",
    "المؤنس · الفصل الثاني · ص ١٣–١٤"
  ],
  "m2-12/1": [
    "كيف حوّل التشخيص الفيضان إلى تجربة إنسانية؟",
    "تخيّلت نازك دجلة عاشقًا يطوّق المدينة بذراعيه. وقُبَله من طين الفيضان، فجمع المشهد حنان العناق وخطر الغرق.",
    "تعيين فعل إنساني أسندته الشاعرة إلى النهر/تفسير أثره الوجداني في مشهد الفيضان",
    "تُقبل قراءة القُبَل الطينية عاطفةً مؤذية إذا فسّر الطالب صلتها بغمر المراعي.",
    "المؤنس · الفصل الثاني · ص ١٤"
  ],
  "m2-12/2": [
    "حدّد ما يفعله القارئ أمام علاقة لغوية غير مألوفة.",
    "يقرأ العبارة في سياقها ويبحث عن قرينة تفسّر العدول عن المعنى المعتاد، ثم يختبر ما فهمه في بقية النص.",
    "البحث عن قرينة من السياق/توظيفها في تفسير المعنى غير المألوف",
    "يُقبل أن يقترح احتمالين ثم يرجّح أحدهما بصورة مجاورة أو لفظ يتكرّر.",
    "المؤنس · الفصل الثاني · ص ١٥"
  ],
  "m2-16/0": [
    "تتبّع أثر الابتسام من العينين إلى الطبيعة.",
    "حين تبتسم العينان تورق الكروم وترقص الأضواء كالأقمار التي يهزّ انعكاسها مجداف في النهر.",
    "ربط الابتسام بإيراق الكروم/تتبّع حركته في الأضواء",
    "يُقبل وصف اهتزاز الضوء على الماء بعد اخضرار الكروم دون تسمية المجداف.",
    "المؤنس · الفصل الثاني · ص ١٦"
  ],
  "m2-16/1": [
    "بمَ وصفت الطبيعة حزن الطفل وإعياء الانتظار؟",
    "تتساقط من الغيوم دموع ثقيلة توحي بحزن الطفل على أمّه، ويتثاءب المساء كأنّه تعب من انتظار عودتها.",
    "ربط دموع الغيوم بالحزن/ربط تثاؤب المساء بإعياء الانتظار",
    "يُقبل ربط استمرار انهمار الدموع بطول الانتظار إذا بيّن أثر تثاؤب المساء أيضًا.",
    "المؤنس · الفصل الثاني · ص ١٧"
  ],
  "m2-16/2": [
    "اشرح كيف تغيّر نطاق الصوت بتكرار «أكاد أسمع».",
    "بعد نشيج المزاريب وضياع الوحيد يكاد الشاعر يسمع العراق يدّخر الرعود. وعند تكرار العبارة يسمع النخيل والقرى والمهاجرين، فيتّسع الحزن الفردي ليشمل جماعة بأسرها.",
    "تحديد صوت العراق عند ورود العبارة أول مرة/بيان تعدّد الأصوات عند تكرارها",
    "يُقبل وصف الانتقال من صوت الوطن مجملًا إلى أنين القرى وإنشاد المهاجرين مفصّلًا.",
    "المؤنس · الفصل الثاني · ص ١٧–١٨"
  ],
  "m2-16/3": [
    "كيف تفتح أجنة الزهر بابًا للأمل بعد صور الألم؟",
    "يحمل المطر بدايات زهر لم يتفتّح بعد. وعلى مثاله تحمل دموع الجياع والدماء المراقة إمكان ابتسامة في الغد، فكأنّ الحياة تنبت من الألم.",
    "تفسير الأجنّة بإمكان النمو/ربط صور الألم بابتسام الغد",
    "يُقبل جعل الهطول الأخير وعدًا بتجدّد الحياة إذا استدلّ الطالب بالزهر وبصورة ألم واحدة.",
    "المؤنس · الفصل الثاني · ص ١٨"
  ],
  "m2-16/4": [
    "حدّد قرينتين نباتيّتين تسوّغان تأويل العينين برمز الخصب.",
    "تورق الكروم حين تبتسم العينان، وتظهر أجنّة الزهر في قطرات المطر. توحي الصورتان بالخصب وتؤيّدان قراءة العينين في ضوء رمز عشتار.",
    "قرينة نباتية متصلة بالنموّ/قرينة نباتية ثانية تؤيد الخصب",
    "يُقبل شرب النخيل للمطر مع إيراق الكروم أو أجنّة الزهر إذا بيّن الطالب دلالة الارتواء على الحياة.",
    "المؤنس · الفصل الثاني · ص ١٦،١٨،٢١–٢٢"
  ],
  "m2-24/0": [
    "قارن دور الماضي والمضارع في استحضار الطفولة.",
    "يثبّت الماضي في «تمدّدتُ» لحظة اللقاء الأول بالشاطئ. ويجعل المضارع في «يشبه» و«أُطلِق» المكان وذكريات الطفولة كأنّها حاضرة الآن.",
    "تفسير أثر الماضي في تحديد لحظة الذكرى/تفسير أثر المضارع في إحيائها",
    "يُقبل الاستشهاد بـ«ترعى» لدوام مشهد المكان مع تعيين الفعل الماضي الذي افتتح الذكرى.",
    "المؤنس · الفصل الثاني · ص ٢٤"
  ],
  "m2-24/1": [
    "رتّب مشاهد أهل المكان والعاصفة والعابرين بحسب ورودها في القصيدة، وسمِّ الفئات بالترتيب.",
    "تمزّق العواصف أشرعة المراكب، ثم يمرّ ذكر القراصنة فالتجّار والغزاة، ثم الأطفال والقرويين، وينتهي المشهد بصباحات الحطّابين.",
    "تقديم العواصف ومن عبر الميناء بالترتيب/تحديد من يليهم من أهل المكان بالترتيب",
    "يُقبل تعداد الفئات بعد العاصفة دون تفصيل أفعالها، القراصنة فالتجّار فالغزاة ثم الأطفال والقرويّون فالحطّابون.",
    "المؤنس · الفصل الثاني · ص ٢٥"
  ],
  "m2-24/2": [
    "بيّن أثر الانتقال من اتساع البحر إلى حركة صغيرة.",
    "يبدو البحر كأيقونة في كفّ عفريت، ثم لا يعرف الطفل إلا ارتجافة عصفور في خَصْر المدينة. تختزل الحركة الهشّة رهبة المشهد في إحساس طفل.",
    "تعيين الانتقال من البحر إلى ارتجافة العصفور/تفسير أثره في تصوير إحساس الطفل",
    "تُقبل قراءة الارتجافة ذكرى دقيقة تقاوم النسيان إذا رُبطت باتّساع المشهد السابق.",
    "المؤنس · الفصل الثاني · ص ٢٥"
  ],
  "m2-38/0": [
    "حوّل التردد إلى حركة وبيّن ما تكشفه.",
    "يمدّ الممثّل يده ليطرق الباب ثم يسحبها. تكشف الحركة صراعًا بين الرغبة في لقاء مَن بالداخل والخوف من مواجهته.",
    "اقتراح حركة مرئية توحي بالتردّد/تفسير ما تكشفه من دافعين متعارضين",
    "يُقبل أن يهمّ بتسليم رسالة ثم يخفيها إذا ربط الطالب ذلك بالحيرة بين البوح والكتمان.",
    "تطبيق على المؤنس · الفصل الثاني · ص ٤٠"
  ],
  "m2-38/1": [
    "ميّز الاقتباس من دراسة أصول الفن ثم معالجة فكرة.",
    "اقتبس مارون النقّاش «البخيل» من موليير، ودرس جورج أبيض أصول المسرح في فرنسا، ثم عالج توفيق الحكيم في مسرحه الذهني فكرةً مجرّدة، هي علاقة الإنسان بالزمن.",
    "تمييز اقتباس النقّاش من دراسة جورج أبيض/ربط الحكيم بمعالجة قضية ذهنية",
    "تُقبل علاقة الإنسان بالقدر مثالًا لفكرة ذهنية إذا اتّضح الفرق بين الاقتباس وتعلّم أصول الفن.",
    "المؤنس · الفصل الثاني · ص ٣٨–٣٩"
  ],
  "m2-38/2": [
    "قارن موضوع الملهاة ونبرتها بنهاية المأساة.",
    "تعالج الملهاة مشكلات الحياة اليومية، غالبًا الاجتماعية، بروح فكِهة. أمّا المأساة فتنتهي بفاجعة.",
    "تعيين موضوع الملهاة ونبرتها/بيان طبيعة ختام المأساة",
    "يُقبل وصف الملهاة بتصوير مواقف الناس المعتادة تصويرًا مضحكًا، والمأساة بانتهاء الصراع إلى كارثة.",
    "المؤنس · الفصل الثاني · ص ٤٠"
  ],
  "m2-43/0": [
    "انسب علامتين جسديتين إلى صاحبيهما.",
    "لاحظ مشلينيا أنّ لحيته طالت بعدما دخل الكهف حليقًا، ولاحظ يمليخا طول أظافره عند إخراج قطعة الفضّة.",
    "نسبة علامة إلى صاحبها في الحوار/نسبة علامة ثانية إلى شخصية أخرى",
    "يُقبل بدل أحدهما مرنوش إذ تحسّس رأسه وتعجّب من كثرة الشعر في رأسه ولحيته ص٤٤.",
    "المؤنس · الفصل الثاني · ص ٤٣–٤٤"
  ],
  "m2-43/1": [
    "كيف تبدّل الخوف بين الفتية والداخلين؟ رتّب ما رأوه وما سمعوه وبيّن سبب الفرار.",
    "سمع الفتية ضجّة الناس فخافوا الحصار. أضاءت المشاعل الكهف، وحين رأى الداخلون الفتية ظنّوهم أشباحًا وفرّوا مذعورين.",
    "تقديم الضجّة وخوف الفتية على انكشاف هيئاتهم/تعيين انتقال الخوف إلى الداخلين وسبب فرارهم",
    "يُقبل ترتيب الأصوات ثم الضوء ثم صياح الداخلين عن الموتى وتراجعهم إذا اتّضح انقلاب الخوف.",
    "المؤنس · الفصل الثاني · ص ٤٥"
  ],
  "m2-52/0": [
    "حدّد من عاش ومن يروي وما أثر المسافة الزمنية.",
    "عاش طه حسين طفولته ويرويها بنفسه بعد أن كبر. تتيح له المسافة الزمنية تأمّل الصبي الذي كانه كأنّه يراقب شخصًا آخر.",
    "بيان اتّحاد صاحب التجربة وراويها/تفسير أثر البعد الزمني في نظرته إلى ماضيه",
    "يُقبل تعليل انتقاء الكاتب ذكريات الطفولة بقدرته لاحقًا على إدراك أثرها في شخصيته، مع اتّحاد الكاتب والراوي.",
    "المؤنس · الفصل الثاني · ص ٥٢–٥٣"
  ],
  "m2-52/1": [
    "فسّر كيف يُنسَب القِدم والحداثة إلى السيرة باعتبارين.",
    "تبدو السيرة قديمة إذا اعتبرنا كتابة المرء عن حياته كما فعل ابن خلدون، وحديثة إذا اشترطنا ظهورها جنسًا أدبيًّا بمفهومه الاصطلاحي الدقيق.",
    "تحديد القِدم بوجود نماذج من الكتابة عن الذات/تحديد الحداثة باستقرار المفهوم الأدبي",
    "يُقبل الاستشهاد بأسامة بن منقذ للكتابة القديمة و«الأيام» للاتجاه الحديث إذا وضح اختلاف المعيار.",
    "المؤنس · الفصل الثاني · ص ٥٤"
  ],
  "m2-55/0": [
    "كيف تهيّئ الأسئلة للمفارقة بين الرغبتين؟",
    "تستدرج أسئلة الأب ابنته إلى الإقرار بأنها تتمنّى حياة تشبه طفولته، ثم يفاجئها بأنه يبذل كل ما يستطيع ليجنّبها تلك الحياة.",
    "بيان كيف تستدعي الأسئلة موافقة البنت/كشف التعارض بين أمنيتها وحرص الأب",
    "يُقبل تفسير الأسئلة ببناء توقّع السعادة ثم نقضه بكشف الشقاء الذي يريد الأب أن يقي ابنته منه.",
    "المؤنس · الفصل الثاني · ص ٥٥"
  ],
  "m2-55/1": [
    "تتبّع انتقال الوصف من الثياب إلى المشي والإصغاء.",
    "يبدأ الأب بعباءة الصبي القذرة ونعليه المرقّعتين، ثم يصف سيره السريع الثابت إلى الأزهر، وينتهي بإصغائه المبتسم إلى الشيخ وانشغاله بكل كلمة.",
    "وصف الثياب ثم هيئة السير/تحديد هيئة الإصغاء في ختام التتابع",
    "يُقبل البدء بالطاقية التي اسودّ بياضها ثم ثبات الخطو ثم انصرافه إلى كلام الشيخ عن لهو الصبيان.",
    "المؤنس · الفصل الثاني · ص ٥٦"
  ],
  "m2-55/2": [
    "اربط تصرف الصبي مع والديه بعناية الأب بمشاعر ابنته.",
    "أوهم الصبي والديه بأنّه يعيش في رغد لئلّا يحزنا لحرمانه. وحين صار أبًا اختار ما يرويه لابنته خشية أن يؤلمها، فالرفق بالأهل يجمع الموقفين.",
    "تفسير إخفاء الصبي حرمانه عن والديه/ربطه بتحفّظ الأب مراعاة لشعور ابنته",
    "يُقبل الربط بين كتمانه ضيق عيشه واختياره حديثًا يلائم سنّ ابنته، مع بيان الدافع المشترك.",
    "المؤنس · الفصل الثاني · ص ٥٥–٥٦"
  ],
  "m2-60/0": [
    "ميّز ما استجاب به الراوي للحاضر وما ادّخره للطريق.",
    "بعد نفاد الذرة اشترى الراوي طعامًا، فأعطى كلّ حمّال ما يكفيه ستة أيام وأبقى بقيّة المؤونة للطريق.",
    "تحديد ما وزّع على كل شخص ومدّته/بيان ما أبقاه للحاجة المقبلة",
    "يُقبل التعبير بحصّة ستة أيام لكل فرد واحتياطي من الباقي من غير تقدير كميته.",
    "المؤنس · الفصل الثاني · ص ٦٠"
  ],
  "m2-60/1": [
    "بيّن الفرق بين استعادة الحمّالين والإصغاء إلى خبرتهم.",
    "حشد الراوي رجالًا وسلاحًا ليجمع الحمّالين المتفرّقين، لكنّه مضى إلى السامو رغم تحذيرهم من الغدر وشهادة عمر بتجربة سابقة. حرص على عودتهم وأهمل مشورتهم.",
    "تحديد وسيلة جمع الحمّالين/تفسير موقفه من تحذيرهم بقراره متابعة السير",
    "يُقبل الاستدلال بإظهارهم الطاعة للقوة ثم مضيّه رغم تنبيههم إلى خطر إغراء المسافرين بالعاج.",
    "المؤنس · الفصل الثاني · ص ٦١"
  ],
  "m2-60/2": [
    "قارن أول اللقاء بما انتهى إليه.",
    "يروي المغامر أنّ حاشية السامو أحسنت استقبالهم وأرتهم العاج، ثم باغتهم الهجوم فأصابته السهام وردّ رجاله بإطلاق النار.",
    "وصف الحفاوة الأولى بمثال/بيان تحوّل اللقاء إلى قتال بمثال",
    "تُقبل مقابلة الدعوة إلى القرية بما تلاها من إصابات واشتباك، مع بقاء الوصف في حدود رواية المغامر.",
    "المؤنس · الفصل الثاني · ص ٦١–٦٢"
  ],
  "m2-72/0": [
    "اشرح صلة ترتيب الوقائع بحدود معرفة الراوي.",
    "ترتبط الوقائع بأسبابها، لكنّ الراوي المحدود قد يروي النتيجة أولًا ثم يكشف السبب حين يعرفه. والراوي العليم يستطيع تقديم السبب منذ البداية.",
    "بيان علاقة الوقائع بعضها ببعض/تفسير توقيت كشف المعلومة بحدود معرفة الراوي",
    "يُقبل مثال راوٍ يرى خلافًا ثم يعرف سببه من شاهد، إذا فُرّق بين وقوع السبب ومعرفته.",
    "المؤنس · الفصل الثاني · ص ٧٤"
  ],
  "m2-72/1": [
    "اربط المظهر الخارجي بأحد أبعاد الشخصية الأخرى.",
    "في قصّة عن نجّار، يصف الكاتب خشونة كفّيه ثم يَصِف عمله اليومي في صقل الخشب. هكذا يربط بين صفة جسدية ومهنة، وهي من البعد الاجتماعي.",
    "تعيين سمة جسدية/ربطها بقرينة اجتماعية أو نفسية في سياق الشخصية",
    "يُقبل ربط ارتجاف اليد بخوف الشخصية عند سماع تهديد، إذا اتّضحت قرينة الخوف في الموقف.",
    "تطبيق على المؤنس · الفصل الثاني · ص ٧٤–٧٥"
  ],
  "m2-76/0": [
    "ما الذي نقل المشهد من الهدوء إلى الاتهام بإنكار القرابة؟",
    "نادى رجلٌ «يا محمد» فلم يجبه أحمد لاختلاف اسمه. وحين قال إنّه لا يعرف الرجل، اتّهمه الرجل بإنكار أخيه.",
    "تحديد النداء وسبب عدم الرد/ربط نفي المعرفة باتّهام أحمد بإنكار أخيه",
    "يُقبل تتبّع الاعتراض على الاسم ثم قول أحمد إنّه لم ير الرجل من قبل وما أثاره ذلك من ادّعاء الأخوّة.",
    "المؤنس · الفصل الثاني · ص ٧٦"
  ],
  "m2-76/1": [
    "بيّن كيف تراجع أثر الحجج أمام القوة.",
    "احتجّ أحمد بأنه معلّم يعيش وحده منذ استأجر غرفته، فردّ الرجل بالسخرية والاتّهام ثم أمسك بكتفه وشدّه إلى أعلى وأجبره على السير معه. حسم الإكراه ما عجز عنه الحوار.",
    "تعيين حجّة دافع بها أحمد عن هويّته/بيان كيف أبطل الإكراه أثرها بفعل محدّد",
    "يُقبل دفاع أحمد عن شراء ثيابه من راتبه، مع ذكر إجباره جسديًّا على الوقوف أو السير.",
    "المؤنس · الفصل الثاني · ص ٧٧"
  ],
  "m2-76/2": [
    "ما الفرق بين التحوّل الذي لخّصه الراوي والخسارة التي كشفها مشهد الجريدة؟",
    "اختصر الراوي انتقاله إلى أسرة وبيت وعمل جديد في جملة. ثم روى اشتياقه إلى تلاميذه وكتبه وعثوره على جريدة كشفت أنّ المعلّم نفسه صار يجهل القراءة.",
    "تعيين التغيّر الخارجي الذي لخّصه السرد/تفسير ما كشفه مشهد الجريدة عن خسارة المعلّم",
    "يُقبل وصف الفرق بتبدّل أحواله دفعة واحدة ثم انكشاف فقد مهارته السابقة عند محاولة القراءة.",
    "المؤنس · الفصل الثاني · ص ٧٧"
  ],
  "m2-82/0": [
    "صِل غياب العمل بما يبحث عنه الطفلان في السوق.",
    "لم يجد أحد من أفراد الأسرة عملًا، فكان الطفلان يجمعان ما يتساقط من الخضار قرب الدكاكين والشاحنات ليكون طعام الجميع في اليوم التالي.",
    "تفسير الحاجة إلى الجمع بغياب العمل/تعيين ما يجمعانه وغايته",
    "يُقبل ذكر ملفوف ممزّق أو حزمة بصل متروكة إذا رُبط ذلك بعجز الأسرة عن تأمين طعامها لغياب العمل.",
    "المؤنس · الفصل الثاني · ص ٨٢–٨٣"
  ],
  "m2-82/1": [
    "ميّز منظرًا رآه الطفل مما ضخّمه خياله.",
    "رأى طرف ورقة نقدية تحت حذاء الشرطي، لكنّه صوّر العالم كلّه يركض وراءه بعدما التقطها. ضخّم الخوف عدد المطاردين في خياله.",
    "تحديد مشهد حسّي رآه الصبي/تمييز المبالغة في وصف المطاردة",
    "يُقبل ذكر تعرّفه إلى قيمة الورقة حين رآها ثم مبالغته في أنّ أحدًا في جميع الكواكب لن يمسكه.",
    "المؤنس · الفصل الثاني · ص ٨٣"
  ],
  "m2-82/2": [
    "ما صلة طول الاحتفاظ بالنقود بما شعر به بعد الحادث؟",
    "حرس الصبي الليرات الخمس في جيبه خمسة أسابيع، فدلّ ذلك على شدّة تعلّقه بها. وحين أفاق في المستشفى تفقّدها أولًا ولم يُحزنه إلا فقدها.",
    "الاستدلال بطول الحفظ على التعلّق بالمال/ربط التعلّق بأوّل ما فعله أو شعر به بعد الحادث",
    "يُقبل تفسير حزنه بضياع ما ظلّ يحميه ليلًا ونهارًا، مع قرينة امتداد الحراسة وتفقّد المال عند الإفاقة.",
    "المؤنس · الفصل الثاني · ص ٨٤"
  ],
  "m2-96/0": [
    "اربط ملاحظة بكار بتحذير دودو.",
    "يرى بكّار أنّ اضطراب التركيب قد يلتبس معه المعنى. وهذا يفسّر تحذير دودو من النقل القاموسي، فقد تؤدّي الكلمات مجتمعة معنًى يضيع إذا تُرجمت كلّ كلمة وحدها.",
    "تفسير علاقة التركيب بوضوح المعنى عند بكّار/بيان كيف يهدّد النقل الحرفي دلالة الجملة عند دودو",
    "يُقبل الربط بين سلامة الصياغة العربية وأمانة نقل العبارة في سياقها مع توضيح عيب الاكتفاء بمعاني المفردات.",
    "المؤنس · الفصل الثاني · ص ٩٦–٩٧"
  ],
  "m2-96/1": [
    "ميّز سبب شيوع لغة المصدر من سبب تفضيل نصّ بعينه.",
    "يكثر النقل عن الإنجليزية والفرنسية لتوافر مَن يتقنهما قياسًا بلغات أخرى. أمّا اختيار عمل بعينه فقد يدفع إليه تقارب قضاياه مع واقع المترجم ومجتمعه، كما رأى محمّد مواعدة.",
    "ردّ شيوع لغة المصدر إلى توافر المترجمين/تعيين دافع فكري لاختيار نص بعينه",
    "يُقبل تعليل اختيار النص بأنّ المترجم يجد فيه شيئًا من نفسه، مع التمييز بين ذلك وتوافر الكفاية اللغوية.",
    "المؤنس · الفصل الثاني · ص ٩٨–٩٩"
  ],
  "m2-100/0": [
    "قارن قياس الساعة بإحساس المسافر بالزمن.",
    "تقسّم الساعة الزمن إلى وحدات ثابتة، أمّا المسافر فمع تمايل الإبل يحسّه يجري متّصلًا كسائل لا ينقسم، وتنساب أفكاره كالموسيقى.",
    "وصف الزمن المقيس بوحدات محدّدة/تفسير إحساس المسافر باستمرار الزمن مع إيقاع الإبل",
    "يُقبل تقابل الحساب الدقيق والزمن المنساب كأنّه لحن، مع إظهار صلة ذلك بإيقاع السير.",
    "المؤنس · الفصل الثاني · ص ١٠١"
  ],
  "m2-100/1": [
    "تتبّع تغيّر الظن والشعور بين الأفق والمبيت.",
    "حسب الراوي الامتداد الزهري بحرًا ثم اكتشف أنّه رمل تثيره عاصفة مخيفة. وفرح في داخله بخوض التجربة، ثم شعر بالارتياح عند المبيت حول النار.",
    "تتبّع تصحيح الظن من البحر إلى العاصفة/تفسير تغيّر الشعور من رهبة التجربة وسرورها إلى الراحة",
    "يُقبل الاستدلال باضطراب الجمال وفرحه باكتساب تجربة ثم هدوئه بعد التخييم، مع تصحيح ظنّه الأول.",
    "المؤنس · الفصل الثاني · ص ١٠١–١٠٢"
  ],
  "m2-100/2": [
    "كيف تتصل الصلاة ولقاء القافلة بشعور التقارب؟",
    "تأثّر الرحّالة بصلاة رفاقه، ولما ردّد الشهادة فرح طعمة وضغط على يده. وعند لقاء القافلة بدّدت التحية والمصافحة غربة الطريق، فشعر بما يجمع الإنسان بأخيه.",
    "ربط مشهد الصلاة بتجاوب الرحّالة ورفيقه/تفسير أثر تبادل التحية في لقاء القافلتين",
    "يُقبل الاستدلال بمشاركة النداء بعد الصلاة ثم تبادل السؤال عن الأحوال بين الغرباء، مع بيان أثرهما في الألفة.",
    "المؤنس · الفصل الثاني · ص ١٠٢"
  ],
  "m2-114/0": [
    "اذكر شرطين يحفظان الحوار مع بقاء الاختلاف.",
    "يتحاور الطرفان على قدم المساواة، ويحترم كلّ منهما خصوصية الآخر وإن اختلف معه.",
    "تحديد شرط منصوص عليه للتفاهم/تحديد شرط آخر مستقلّ يحفظ الحوار",
    "يُقبل الأخذ والعطاء أو تنمية نقاط الالتقاء مع شرط آخر مختلف كتكافؤ الطرفين.",
    "المؤنس · الفصل الثاني · ص ١١٥"
  ],
  "m2-114/1": [
    "اشرح كيف ينشأ واجب عملي من الإحساس بوحدة المصير.",
    "إذا أدركت الشعوب أنّ خطر التجارب الذرية يهدّد حياة الجميع، صارت حماية الحياة مسؤولية مشتركة تُلزمها بالتفاهم والتعاون لمواجهة الخطر.",
    "تعيين خطر أو حاجة تمسّ الشعوب جميعًا/تفسير نشوء واجب التعاون بسبب اشتراكها في المصير",
    "يُقبل ربط حاجة الجميع إلى الغذاء بمسؤولية الشعوب عن التعاون لتوفيره.",
    "المؤنس · الفصل الثاني · ص ١١٥"
  ],
  "m2-117/0": [
    "رتّب وسائل النقل وبيّن من تصل بينهم.",
    "حملت القوافل اللُّبان من ظفار برًّا إلى غزّة، ثم حملته السفن من ساحلها إلى أوروبا. وهكذا اتّصل أهل ظفار بتجّار غزّة ومشتري اللُّبان في روما.",
    "ترتيب القوافل قبل السفن عند ساحل غزّة/تعيين طرفي الصلة التجارية بين ظفار وأوروبا",
    "يُقبل وصف انتقال اللُّبان من أهل ظفار بالقوافل إلى أهل غزّة ومنها بحرًا إلى الرومان.",
    "المؤنس · الفصل الثاني · ص ١١٧–١١٨"
  ],
  "m2-117/1": [
    "اربط طريقة الجني بتعدّد وجوه الانتفاع.",
    "تُجرح الشجرة على مراحل حتى يجمع العمّال من التجريح الثالث لُبانًا جيّد النوعية. وهذه المادّة تُحرَق بخورًا في المناسبات وتدخل في صناعة العطور.",
    "توضيح التجريح المتدرّج للحصول على اللُّبان/بيان وجهين مختلفين للانتفاع بالمادّة المجموعة",
    "يُقبل وصف خروج السائل وتجمّده وتكرار التجريح، مع مثالين كالتبخير وصناعة الشموع.",
    "المؤنس · الفصل الثاني · ص ١١٨–١٢٠"
  ],
  "m2-121/0": [
    "قارن مشاركة الأسرة بتنوّع الفرص المدرسية.",
    "تجمع الأسرة أبناءها في وقت مشترك كرحلة عائلية تقوّي صلاتهم. وتنوّع المدرسة الأنشطة بين الرياضة والرسم والتمثيل ليكتشف كل طالب ميوله وينمّيها.",
    "توضيح أثر المشاركة العائلية في تقوية الروابط/تفسير فائدة تنوّع الأنشطة المدرسية في اكتشاف الميول",
    "يُقبل نشاط أسري مشترك داخل البيت، مع بيان كيف يتيح الاختيار بين التصوير والموسيقى اكتشاف الموهبة.",
    "المؤنس · الفصل الثاني · ص ١٢١–١٢٢"
  ],
  "m2-121/1": [
    "اقترح نشاطًا يناسب زملاءك. رتّب ما يسبق اختيارك وما تكتبه بعده عن النتيجة المتوقّعة.",
    "أتعرّف أولًا إلى اهتمامات زملائي. فإن أحبّوا اكتشاف بيئتهم اقترحت رحلة تصوير، ثم أبيّن في التقرير النتيجة المرجوّة منها، كأن يتعرّفوا إلى معالم حيّهم ويوثّقوها.",
    "تحديد اهتمام يسبق الاقتراح واختيار نشاط يلائمه/تعيين نتيجة متوقعة بعد عرض الاقتراح",
    "يُقبل استطلاع الميل إلى التعاون ثم اقتراح مسرحية صفّية وذكر النتيجة المرجوّة مثل تحسّن توزيع الأدوار.",
    "تطبيق على المؤنس · الفصل الثاني · ص ١٢٢–١٢٣"
  ],
  "m2-124/0": [
    "اربط دافع الربح لدى المنتج بأثر محتمل في المشاهد كما يراه منتقدو السينما.",
    "قد يدفع طلب الربح المنتج إلى حشو الفيلم بمثيرات تستميل جمهورًا واسعًا. ويخشى النقّاد أن يكتفي المشاهد بالتسلية فتضعف عادته في التفكير الحرّ.",
    "تفسير أثر دافع الربح في اختيار مادّة الفيلم/تحديد أثر محتمل في المشاهد كما يراه النقّاد",
    "يُقبل ربط إرضاء السوق بالإفراط في التسلية ثم انصراف المشاهد عن مشكلاته الواقعية أو القراءة الجادّة.",
    "المؤنس · الفصل الثاني · ص ١٢٤–١٢٥"
  ],
  "m2-124/1": [
    "فرّق بين أثر التلقي في الجهد وأثره في استقلال الرأي.",
    "يرى المنتقدون أنّ تدفّق الصور قد يقلّل جهد الاختيار والبحث عن المعنى. ويخشون أيضًا أن تتشابه آراء المشاهدين إذا تلقّوا المادة نفسها، فتضعف استقلالية الحكم.",
    "تفسير انخفاض جهد الاختيار والفهم/تفسير تهديد استقلال الرأي بتشابه ما يتلقّاه الجمهور",
    "يُقبل إبراز جهد القارئ في اكتشاف المعاني مقابل سهولة المتابعة، مع تعليل خشية ذوبان الرأي الفردي في رأي الجماعة.",
    "المؤنس · الفصل الثاني · ص ١٢٥–١٢٧"
  ],
  "m2-130/0": [
    "قارن عمل الباحث في النص الأصلي بعمله في دراسة سابقة.",
    "يحلّل الباحث حوار شخصيات مسرحية لشوقي مثل «مجنون ليلى» ليستخرج شواهده. وفي دراسة سابقة يفحص تفسير باحث آخر ويقارنه بما وجده في النص.",
    "بيان عمل الباحث في المصدر الأصلي/توضيح كيف يفيد نقديًّا من دراسة سابقة",
    "يُقبل استخراج شواهد من شعر المتنبّي ثم موازنتها بما قرأه الباحث في «مع المتنبّي» لطه حسين.",
    "المؤنس · الفصل الثاني · ص ١٣٠"
  ],
  "m2-130/1": [
    "وزّع الدافع والشاهد والنتيجة على أقسام البحث.",
    "أذكر دافع اختيار الموضوع في المقدّمة، وأعرض الشاهد عند مناقشة فكرته في متن البحث، وأوجز النتيجة في الخاتمة.",
    "وضع الدافع في المقدّمة والنتيجة في الخاتمة/إلحاق الشاهد بفكرته في المتن",
    "يُقبل تسمية المتن «هيكل البحث» أو «فصوله» إذا وضع الشاهد مع المناقشة ووزّع الدافع والنتيجة في موضعيهما.",
    "المؤنس · الفصل الثاني · ص ١٣١"
  ],
  "m2-132/0": [
    "قارن ما يمكن إعداده مسبقًا بما يستدعيه الإصغاء.",
    "قبل اللقاء يطّلع الصحفي على أعمال ضيفه ويُعدّ أسئلة متدرّجة. وأثناء الإصغاء يلتقط من إجابة الضيف ما يستدعي سؤال متابعة لم يُعدّه من قبل.",
    "تحديد ما يهيّئه الصحفي قبل المقابلة/بيان كيف تولّد الإجابة سؤالًا جديدًا",
    "يُقبل ذكر قراءة حوارات سابقة للضيف ثم تدوين سؤال توضيحي أثارته إحدى إجاباته.",
    "المؤنس · الفصل الثاني · ص ١٣٣"
  ],
  "m2-132/1": [
    "حدّد ضابط الانتقاء ووظيفة العنوان.",
    "ينتقي الصحفي من التسجيل ما يتّصل بموضوع الحوار ويصلح للنشر. ويضع عنوانًا يعرّف القارئ بالضيف باسمه ويدلّه على مضمون الحديث.",
    "تحديد ضابط لاختيار المادة المنشورة/تفسير دلالة العنوان على الضيف ومضمون الحوار",
    "يُقبل استبعاد الاستطرادات الجانبية ثم اقتراح عنوان يجمع اسم الضيف وفكرة بارزة من حديثه.",
    "المؤنس · الفصل الثاني · ص ١٣٣–١٣٤"
  ],
  "m2-136/0": [
    "بيّن وظيفة العقبة وموقف الأم في وصل طرفي القصة.",
    "تهدّد وفاة الأب حلم تعليم يوسف. يمكن أن تعمل فاطمة بالخياطة لتوفّر لوازم دراسته وتتابع تعلّمه، فتجعل نجاحه ونفعه للناس في الخاتمة ثمرة مفهومة لكفاحها.",
    "ربط وفاة الأب بعقبة تهدّد مستقبل يوسف/اقتراح فعل للأم يفسّر بلوغ الخاتمة",
    "تُقبل عقبة أخرى بعد الوفاة وحلّ تتولّاه الأم إذا اتّصل بمستقبل يوسف وخدمته للناس.",
    "تطبيق على المؤنس · الفصل الثاني · ص ١٣٦–١٣٧"
  ],
  "m2-138/0": [
    "صِل بين دعوة إلى التفكر وشاهد تاريخي ثم حدّد وظيفة الخاتمة.",
    "من صور الاستجابة لدعوة التفكّر في الخلق دراسة النبات، ومثالها اهتمام ابن سينا بخصائص اللُّبان. وتلخّص الخاتمة كيف يقترن تقدير العقل في الإسلام بإسهام العلماء في المعرفة الإنسانية.",
    "وصل الدعوة إلى التفكّر بشاهد تاريخي محدّد ذي صلة/تحديد وظيفة الخاتمة في جمع نتيجتَي الاستدلال",
    "يُقبل إنجاز علمي تاريخي موثّق آخر إذا بيّن الطالب وجه إعمال العقل فيه وختم بما يربط قيمة العقل بأثرها في المعرفة.",
    "تطبيق على المؤنس · الفصل الثاني · ص ١١٩،١٣٨–١٣٩"
  ],
  "m2-140/0": [
    "فرّق بين سؤال يستوضح المقصود وتعليق يستند إلى دليل.",
    "الاستيضاح يطلب تحديد المعنى، مثل «ماذا تقصد بجميع أشكاله؟». والتعليق يبدي رأيًا معلّلًا، مثل «أرى أنّ الحكم عامّ لأنّ عبارة جميع أشكاله لم تستثنِ أيّ صورة».",
    "تمييز سؤال يطلب بيان المقصود/تمييز رأي مؤيّد بدليل مناسب",
    "يُقبل توضيح الوظيفة دون مثال إذا بيّن الطالب أنّ الأول يستكشف مراد المتكلّم والثاني يعلّق على رأيه بحجّة.",
    "تطبيق على المؤنس · الفصل الثاني · ص ١٤٠–١٤١"
  ],
  "m2-142/0": [
    "كيف بنى الكاتب حجّته عن الوقت؟ رتّب مشكلة الهدر وقيمة الوقت وثمرة الانتفاع به، موضحًا فكرة كلّ منها.",
    "يفتتح الكاتب بأنّ الوقت مادّة الحياة. ثم يبيّن أنّ إهدار الفراغ يضيّع جزءًا من العمر ويضرّ المجتمع. ويخلص إلى أنّ الانتفاع به، كالقراءة، ينمّي عقل الفرد ويرفع ثقافة المجتمع.",
    "بيان قيمة الزمن قبل مشكلة هدره/تحديد ثمرة الانتفاع بالوقت في ختام الخطة",
    "يُقبل ذكر استعادة النشاط بالترويح المتوازن ونفعه للعمل، إذا سبقته صلة الزمن بالحياة وضرر إضاعته.",
    "المؤنس · الفصل الثاني · ص ١٤٢–١٤٣"
  ],
  "m2-144/0": [
    "ما البيانات التي تكتبها في محضر اجتماع؟ رتّبها من بدايته إلى ختامه.",
    "أبدأ باسم اللجنة وزمان الاجتماع ومكانه ورئيسه والحاضرين وجهاتهم والمعتذرين والغائبين. ثم أدوّن بنود الجدول وموجز المداولات والمقترحات وما اتُّخذ من قرارات، وأختم بوقت الانتهاء وموعد الاجتماع التالي.",
    "ترتيب تعريف الاجتماع والمشاركين قبل جدول الأعمال/ذكر المداولات والقرارات ثم بيانات الختام",
    "تُقبل قائمة مرتّبة تبدأ بتعريف الاجتماع والمشاركين والمعتذرين والغائبين، ثم البنود وموجز المداولات والقرارات، فوقت الانتهاء وموعد الاجتماع التالي.",
    "المؤنس · الفصل الثاني · ص ١٤٤–١٤٥"
  ],
  "m2-144/1": [
    "قابل بندًا من جدول الأعمال بما ينبغي إثباته بعد المداولة.",
    "مثال لبند في الجدول «اختيار موعد معرض المدرسة». وبعد المداولة أدوّن «قرّرت اللجنة إقامة المعرض يوم الخميس من الأسبوع المقبل».",
    "صياغة بند يصلح للمداولة/إثبات نتيجة محدّدة تجيب عن البند نفسه",
    "يُقبل قرار بتأجيل تحديد الموعد إلى اجتماع معلوم أو قرار في شأن بند مدرسي آخر إذا اتّضح ارتباطهما.",
    "تطبيق على المؤنس · الفصل الثاني · ص ١٤٤–١٤٥"
  ],
  "m2-146/0": [
    "ما الذي ينقل ذكر صناعة السفن من التعداد إلى البرهنة؟",
    "أربط صناعة السفن بفكرة أنّ إتقان العمل يخدم مستقبل عُمان، وأفسّر الصلة بأنّ نقل خبرة بناء السفن إلى الشباب يمكّنهم من تجهيز قوارب الصيد والانتفاع بثروات البحر.",
    "تحديد الدعوى التي تسندها صناعة السفن/شرح كيف يخدم إتقان الحرفة مستقبل الأجيال",
    "يُقبل ربط تعلّم صناعة السفن باستمرار خبرة الأجداد، إذا وضّح الطالب كيف يستفيد منها الجيل المقبل.",
    "تطبيق على المؤنس · الفصل الثاني · ص ١٤٦–١٤٧"
  ],
  "f1-14/0": [
    "مِمَّ تركّب خبر «ما» وما موقع «الأرضَ» منه؟",
    "خبر «ما» هو جملة «أجملَ الأرضَ». تتألف من فعل التعجّب «أجملَ» وفاعله المستتر وجوبًا «هو» العائد على «ما»، و«الأرضَ» مفعول به منصوب بالفتحة.",
    "تعيين الفعل وفاعله المستتر في جملة الخبر/إعراب «الأرضَ» مفعولًا به منصوبًا",
    "يُقبل تفكيك الخبر إلى فعل وضمير مستتر ومفعول به مع تعيين كل منها في المثال.",
    "المفيد · الفصل الأوّل · ص ١٨"
  ],
  "f1-14/1": [
    "لماذا نحتاج إلى فعل مساعد مع الخضرة؟",
    "صفة اللون «أخضر» مؤنثها «خضراء»، وهذا يمنع التعجّب المباشر. لذلك نقدّم «أشدَّ» على المصدر فنقول «ما أشدَّ خُضرتَكِ!»",
    "ربط تعذّر الصياغة المباشرة بوزن صفة اللون «أفعل» ومؤنثه «فعلاء»",
    "يُقبل ذكر «أخضر وخضراء» بدل اسمي الوزنين إذا بيّن أثرهما في اختيار المساعد.",
    "المفيد · الفصل الأوّل · ص ١٦–١٧"
  ],
  "f1-14/2": [
    "اربط ألفاظ الخطاب بموقف المتكلّم من الأرض.",
    "يخاطب الأرض كأنها تسمعه، فيناديها «أيّتها الأرض» ويتعجّب قائلًا «لله درّكِ». بذلك يُظهر إعجابه بكرمها على الرغم من إساءة الإنسان إليها.",
    "تعيين لفظ خطاب موجّه إلى الأرض/ربطه بإعجاب المتكلّم بعطائها أو صبرها",
    "يُقبل الاستدلال بكاف «صبركِ» على تعظيم حلم الأرض مع ذكر الإساءة التي تصبر عليها.",
    "المفيد · الفصل الأوّل · ص ١٤–١٥"
  ],
  "f1-23/0": [
    "فرّق في الإعراب بين الأولى والثانية في «الصلاةَ الصلاةَ».",
    "«الصلاةَ» الأولى مفعول به منصوب على الإغراء لفعل محذوف وجوبًا تقديره «الزمْ». والثانية توكيد لفظي منصوب للأولى.",
    "إعراب الأولى مفعولًا به لفعل محذوف وجوبًا/إعراب الثانية توكيدًا لفظيًّا منصوبًا",
    "يُقبل تقدير «الزما» مراعاةً للوصية إلى الابنين، أو «الزموا» لاتّساع الخطاب إلى الأهل ومن بلغته الوصية، مع بيان وظيفة كل اسم.",
    "المفيد · الفصل الأوّل · ص ٢٣،٢٥–٢٦"
  ],
  "f1-23/1": [
    "قارن ضبط اسم الضرر بعد الواو وبعد «مِن».",
    "بعد الواو نقول «إيّاكم والتقاطعَ» بالنصب، وبعد «مِن» نقول «إيّاكم مِن التقاطعِ» بالجرّ.",
    "نصب «التقاطعَ» بعد الواو/جرّ «التقاطعِ» بعد «مِن»",
    "يُقبل ضبط آخر الاسم في الصورتين بالفتحة والكسرة دون اشتراط إعراب الواو.",
    "تطبيق على المفيد · الفصل الأوّل · ص ٢٦–٢٨"
  ],
  "f1-33/0": [
    "ميّز وظيفة «الولدُ» من وظيفة «ولدٌ» وأثر جملة الطاعة.",
    "«الولدُ» فاعل «نِعْمَ» مرفوع، و«ولدٌ» مخصوص بالمدح مرفوع. وجملة «أطاع والدَه» نعت لـ«ولدٌ» يخصّ المدح بالولد المطيع.",
    "التمييز بين الفاعل والمخصوص بالمدح/بيان أن جملة الطاعة تصف المخصوص وتحدّده",
    "يُقبل إعراب «ولدٌ» مبتدأً مؤخرًا أو خبرًا لمبتدأ محذوف إذا تبيّن أنه الممدوح وأن جملة الطاعة نعته.",
    "المفيد · الفصل الأوّل · ص ٣٤–٣٧"
  ],
  "f1-33/1": [
    "ما الذي يتبدّل عند دخول «لا» وما الذي يثبت؟",
    "تُحوّل «لا» المدح بـ«حبّذا» إلى ذمّ وصيّة التاجر. يظلّ «حبَّ» فعلًا جامدًا و«ذا» فاعله، وتبقى «وصيّةُ» مرفوعةً وهي المخصوص بالذمّ.",
    "تحوّل الحكم من المدح إلى الذمّ/ثبات «ذا» فاعلًا وبقاء المخصوص مرفوعًا",
    "يُقبل تحديد الثابت بموقع اسم الإشارة ورفع «وصيّةُ» دون تفصيل إعراب «الوصايا».",
    "المفيد · الفصل الأوّل · ص ٣٤–٣٧"
  ],
  "f1-41/0": [
    "افصل بين ما يعيّن الجماعة وما يصف حالها.",
    "«الهاشميّينَ» اسم مختصّ يعيّن المقصود بـ«نحن»، أمّا «نُصابُ في أبصارنا» فجملة تخبر عنهم بالإصابة في البصر.",
    "تعيين «الهاشميّينَ» مفسّرًا للضمير/تحديد جملة الإصابة في البصر خبرًا عنهم",
    "يُقبل شرح المعنى بأن المتكلّم يعني بني هاشم ويخبر عن إصابة أبصارهم، من غير اشتراط إعراب مفصّل.",
    "المفيد · الفصل الأوّل · ص ٤١–٤٣"
  ],
  "f1-41/1": [
    "قارن وسيلة التعريف في «شباب المستقبل» و«الجنود».",
    "تعرّف «شبابَ» بإضافته إلى المعرفة «المستقبلِ»، وتعرّف «الجنودَ» بدخول «أل» عليه مباشرةً.",
    "تمييز تعريف «شباب» بالإضافة إلى معرفة/تمييز تعريف «الجنود» بأل",
    "يُقبل بيان أن «أل» في التركيب الأول دخلت على المضاف إليه وفي الثاني على المختصّ نفسه.",
    "المفيد · الفصل الأوّل · ص ٤٢–٤٣"
  ],
  "f1-48/0": [
    "مثّل للتعدية بالهمزة وبيّن وجه الشبه بالتضعيف.",
    "في «نَضِجَتِ الثِّمارُ» فعلٌ لازم، وبالهمزة نقول «أَنْضَجَتِ الشمسُ الثِّمارَ». صارت الثمار مفعولًا به، كما صار الابن مفعولًا به عند تضعيف الراء في «فَرَّحَ الأبُ ابنَه».",
    "مثال تنقل فيه الهمزة الفعل إلى التعدّي/بيان أن التضعيف أدّى الأثر نفسه في «فرَّح»",
    "يُقبل «جلسَ الطفلُ، أجلسَ الأبُ الطفلَ» مع بيان أنّ الطفل صار مفعولًا به كما صار الابن مفعولًا به في «فرّح».",
    "تطبيق على المفيد · الفصل الأوّل · ص ٤٨–٥٠"
  ],
  "f1-48/1": [
    "في النصّ يشارك الطفلُ العصافيرَ شدوها، ويهمّ بالتوقّف ثم يواصل قطف البرتقال. فرّق بين دلالتَي «شارك» و«واصل» بقرينة لكلّ منهما.",
    "أفاد «شارك» المشاركة، فالطفل يشدو مع العصافير. وأفاد «واصل» المتابعة، فقد همّ بالتوقّف ثم استمرّ في القطف حتى بلغ سبعين برتقالة.",
    "تفسير المشاركة بوجود الطفل والعصافير معًا في الشدو/تفسير المتابعة باستمرار القطف بعد الهمّ بالتوقّف",
    "يُقبل الاستشهاد بذكر العصافير طرفًا آخر وببلوغ عدد البرتقال سبعين دليلًا على استمرار القطف، مع تسمية الدلالتين.",
    "المفيد · الفصل الأوّل · ص ٤٨،٥٠"
  ],
  "f1-48/2": [
    "شرّق الطفلُ في عَدْوِه وغرّب، وقطف برتقالاتٍ ثم قشّرها. كيف يساعدك سياق العَدْو والمفعول به في «قشّرها» على تحديد دلالة التضعيف؟",
    "العدو بين الأشجار يدلّ على أنّ «شرّق» و«غرّب» يفيدان الاتّجاه شرقًا وغربًا. وفي «قشّرها» يعود المفعول به على البرتقالات، فيدلّ التضعيف على إزالة قشرها.",
    "ربط «شرّق» و«غرّب» باتّجاه العدو/ربط ضمير المفعول في «قشّرها» بإزالة قشر البرتقال",
    "يُقبل وصف حركة الطفل نحو جهتين مقابل نزع غلاف الثمرة إذا تبيّنت قرينة الحركة والشيء الذي وقع عليه التقشير.",
    "المفيد · الفصل الأوّل · ص ٤٨،٥٠"
  ],
  "f1-53/0": [
    "وازن بين «افترش» و«اشترك» في الوزن والمعنى.",
    "كلاهما على وزن «اِفْتَعَلَ». أفاد «افترش» الاتّخاذ، إذ اتّخذ أرض الحقل فراشًا. وأفاد «اشترك» المشاركة في إنشاء المصنع مع أخيه.",
    "تعيين الوزن المشترك «افتعل»/تمييز الاتّخاذ في الأول من المشاركة في الثاني",
    "يُقبل شرح الفعلين بعبارتي «جعل الأرض فراشًا» و«أنشأ المصنع مع شقيقه» مع تسمية الوزن.",
    "المفيد · الفصل الأوّل · ص ٥٣–٥٤"
  ],
  "f1-53/1": [
    "فسّر دلالة الزيادة في «اخضرّ» و«احولّ».",
    "يفيد «اخضرَّ» اشتداد خضرة العشب، ويفيد «احْوَلَّ» اشتداد الحَوَل في العين. في الأول مبالغة في اللون، وفي الثاني مبالغة في وصف عيب خِلقيّ.",
    "بيان اشتداد اللون في «اخضرّ»/بيان اشتداد الحَوَل في «احولّ»",
    "يُقبل تعبير «شدة الخضرة وشدة انحراف العين» ولو لم يسمِّ الطالب الوزن.",
    "المفيد · الفصل الأوّل · ص ٥٣–٥٥"
  ],
  "f1-57/0": [
    "ميّز بين طلب الرأي وعدّ الشيء حسنًا في صيغتي «استفعل».",
    "في «أستشيرُك» يطلب الأرنب رأي الأسد، فالماضي «استشار» يفيد الطلب. وفي «أستحسنُ عشبَه» يحكم الأرنب على العشب بأنّه حسن، فالماضي «استحسن» يفيد الاعتقاد.",
    "إسناد طلب المشورة إلى «استشار»/إسناد الحكم بالحُسن إلى «استحسن»",
    "يُقبل «ألتمس منك رأيًا» مقابل «أرى العشب حسنًا» إذا عُيّن الفعل المقابل لكلّ معنى.",
    "المفيد · الفصل الأوّل · ص ٥٧–٥٨"
  ],
  "f1-57/1": [
    "بيّن طريق الوصول إلى وزني «اخضوضر» و«احمارّت».",
    "أقابل «اخضوضر» بجذره «خ ض ر». زِيدت همزة الوصل وكُرّرت الضاد وفُصل بين الضادين بواو، فوزنه «اِفْعَوْعَلَ». وأعزل تاء التأنيث من «احمارَّتْ» لأزن «احمارَّ». زِيدت همزة الوصل وألف بعد الميم وضُعِّفت الراء، فوزنه «اِفْعَالَّ».",
    "استخراج «افعوعل» بتكرير العين والفصل بالواو مع همزة الوصل/استخراج «افعالّ» بعد عزل تاء التأنيث وتعيين الهمزة والألف وتضعيف اللام",
    "يُقبل وزن اللفظ المتصل «اِفْعَالَّتْ» إذا فُصلت تاء التأنيث عن زيادات الفعل وبُيِّن بناء «افعوعل» كذلك.",
    "المفيد · الفصل الأوّل · ص ٥٧–٥٩"
  ],
  "f1-70/0": [
    "في «رفعَ الصبيُّ القرشَ من الأرض» و«أجابَ القرشُ»، إلى مَن أُسند كلّ فعل؟",
    "أُسنِد الرفع إلى الصبيّ، فهو الفاعل والقرش مفعول به. وأُسنِد الجواب إلى القرش، فصار هو الفاعل.",
    "إسناد الرفع إلى الصبيّ/إسناد الجواب إلى القرش",
    "يُقبل تعبير «الطفل هو الذي رفع القطعة النقدية، والقطعة هي التي أجابت» إذا اتّضح صاحب كل فعل.",
    "المفيد · الفصل الأوّل · ص ٧٠–٧٢"
  ],
  "f1-70/1": [
    "قارن عمل «كان» و«إنّ» في الاسم والخبر، موضّحًا الضبط بمثال لكلّ منهما.",
    "في «كان الطفلُ غافلًا» جاء اسم كان مرفوعًا وخبرها منصوبًا، وفي «إنَّ القرشَ عتيقٌ» جاء اسم إنّ منصوبًا وخبرها مرفوعًا.",
    "ضبط اسم كان بالرفع وخبرها بالنصب في مثال/ضبط اسم إنّ بالنصب وخبرها بالرفع في مثال",
    "يُقبل تطبيق الضبط على جملة واحدة مع الناسخين، مثل «كان الطفلُ غافلًا» و«إنَّ الطفلَ غافلٌ».",
    "المفيد · الفصل الأوّل · ص ٧١–٧٣"
  ],
  "f1-70/2": [
    "ما الذي ناب عن الفاعل بعد بناء «نقش» للمجهول؟",
    "ناب «اسمُ» عن الفاعل في «نُقِشَ اسمُ بلادِك»، فهو نائب فاعل مرفوع، أُسند إليه النقش.",
    "تعيين «اسمُ» رأسًا للتركيب النائب عن الفاعل",
    "يُقبل تعيين «اسمُ بلادِك» كاملًا نائبًا عن الفاعل إذا لم يُنسب الرفع إلى «بلادِ» وحدها.",
    "المفيد · الفصل الأوّل · ص ٧١–٧٣"
  ],
  "f1-77/0": [
    "قارن رتبة النعت في «طفلةٌ صغيرةٌ» برتبة الخبر في «في البيت طفلةٌ».",
    "يتأخّر النعت «صغيرةٌ» عن منعوته «طفلةٌ» ورتبته محفوظة. ورتبة الخبر غير محفوظة عمومًا، فقد تقدّم «في البيت» على المبتدأ «طفلةٌ» هنا.",
    "بيان لزوم تأخّر النعت عن منعوته/تمييز مرونة رتبة الخبر وتقدّمه في المثال",
    "يُقبل بيان أنّ الموصوف يسبق صفته، وأن شبه الجملة خبر مقدّم هنا. لا يُشترط تعليل وجوب تقديمه.",
    "تطبيق على المفيد · الفصل الأوّل · ص ٧٧–٧٨"
  ],
  "f1-77/1": [
    "في قصة الطفلة التي خرج أبوها إلى العمل، ما أثر تقديم «عليها» في «عليها تمريضُ الأمِّ» في بيان توزيع المسؤوليات؟",
    "يُبرز تقديم «عليها» أنّ البنت هي التي تتولّى تمريض أمّها وشؤون البيت، فيما يخرج الأب إلى عمله.",
    "إبراز التقديم مَن يتولّى التمريض/ربط رعاية البنت لأمها بتفرّغ أبيها للعمل",
    "يُقبل فهم التقديم على الاختصاص بالبنت في توزيع العمل داخل هذه الأسرة، مع بيان دور الأب.",
    "المفيد · الفصل الأوّل · ص ٧٨–٧٩"
  ],
  "f1-77/2": [
    "قابل أثر تأخير بيان المعدود في «ثلاثةٌ تشرق الدنيا ببهجتها» إلى الشطر الثاني بأثر تقديم «العفو» في «العفوُ عنك صدر».",
    "ذكر «ثلاثةٌ» وأخّر تسميتهم فشوّق السامع إلى معرفتهم. أمّا «العفوُ عنك صدر» فقدّم البُشرى نفسها فعجّل مسرّة المخاطَب.",
    "ربط تأخير بيان الثلاثة بالتشويق/ربط تقديم العفو بتعجيل المسرّة",
    "يُقبل وصف انتظار السامع مَن هم الثلاثة، مقابل فرحه بأول كلمة في إعلان القرار.",
    "المفيد · الفصل الأوّل · ص ٧٩–٨٠"
  ],
  "f1-86/0": [
    "بيّن بمَ يُختبر قول «لجأتُ إليك» ولماذا يختلف «سامِحْني».",
    "أتحقّق من وقوع اللجوء. فإن وقع صدق خبر «لجأتُ إليك»، وإلّا كان كاذبًا. أمّا «سامِحْني» فطلبٌ للمسامحة، فلا يُحكم عليه بالصدق أو الكذب.",
    "اختبار خبر اللجوء بمطابقته للواقع/تعليل امتناع التصديق والتكذيب في طلب المسامحة",
    "يُقبل بيان أنّ وقوع المسامحة أو عدمه استجابة للطلب أو رفض له، مع تطبيق معيار الصدق على خبر اللجوء.",
    "تطبيق على المفيد · الفصل الأوّل · ص ٨٦–٨٧"
  ],
  "f1-86/1": [
    "قارن سؤال العيد بالتعجّب من جماله.",
    "في «بأيّة حالٍ عُدتَ يا عيدُ؟» استفهام عن الحال ونداء، وهما إنشاء طلبي. وفي «ما أجملَ العيدَ!» تعجّب يعبّر عن الإعجاب من غير طلب، فهو إنشاء غير طلبي.",
    "تصنيف الاستفهام في سؤال العيد إنشاءً طلبيًّا/تصنيف التعجّب إنشاءً غير طلبيّ",
    "يُقبل ذكر الاستفهام وحده في الطرف الأول إذا تبيّن أنّه طلب معرفة الحال، وأنّ التعجّب يُظهر الإعجاب من غير طلب.",
    "تطبيق على المفيد · الفصل الأوّل · ص ٨٦–٨٨،٩٠"
  ],
  "f1-93/0": [
    "رتّب أخبار وصول المسافر من خالي الذهن إلى المتردّد فالمنكر. الصيغ هي «واللهِ لقد وصلَ المسافرُ»، و«وصل المسافرُ»، و«إنَّ المسافرَ وصلَ».",
    "الأقلّ توكيدًا «وصل المسافرُ» لخالي الذهن، ثم «إنَّ المسافرَ وصلَ» للمتردّد، ثم «واللهِ لقد وصلَ المسافرُ» للمنكر.",
    "تقديم الصيغة الخالية من التوكيد ثم ذات المؤكّد الواحد/تأخير الصيغة ذات المؤكّدات المتعدّدة لتناسب المنكر",
    "يُقبل ترقيم الصيغ المعروضة ٣، ١، ٢ إذا بيّن أن ١ لخالي الذهن و٢ للمتردّد و٣ للمنكر.",
    "تطبيق على المفيد · الفصل الأوّل · ص ٩٣–٩٤"
  ],
  "f1-93/1": [
    "أخبرتُ زميلًا غائبًا بفوز صديقه قبل أن تبلغه النتيجة، وأخبرتُ الفائز بفوزه بعد تسلّمه الجائزة. قارن ما كان يعرفه كلٌّ منهما وما أفاده كلامي.",
    "الغائب يجهل النتيجة فيعرف منّي أنّ زميله فاز، وهذه فائدة الخبر. أمّا الفائز فيعرف النتيجة من قبل، ويعلم من كلامي أنّني عرفتُها أيضًا، وهذا لازم الفائدة.",
    "ربط جهل الغائب السابق بالنتيجة بفائدة الخبر/ربط علم الفائز السابق بإفادته علم المتكلّم، وهو لازم الفائدة",
    "يُقبل بيان الفرق بما أضافه الكلام إلى كلّ سامع، ولو عُبّر عن المصطلحين بمعناهما.",
    "تطبيق على المفيد · الفصل الأوّل · ص ٩٥،٩٧"
  ],
  "f1-93/2": [
    "كيف وجّه تضاد اللفظين فهم غرض الخبر؟",
    "قابل الشاعر سرورَها بوصول كتابه بغمّه لموتها. يُظهر هذا التحوّل من فرحتها به إلى حزنه عليها شدّة تحسّره على فَقْدها.",
    "ربط «سرورًا» بفرحتها و«غمًّا» بحزنه/استنتاج غرض التحسّر على الفقد من التضادّ",
    "يُقبل «إظهار اللوعة» أو «بثّ الحزن» إذا استند إلى اختلاف شعورها وشعور الشاعر.",
    "المفيد · الفصل الأوّل · ص ٩٧،١٠٣"
  ],
  "f1-106/0": [
    "قارن إثبات التنوين بفكّ المشدّد في الوصل.",
    "في الوصل نكتب التنوين نونًا ساكنة فنكتب «أَسَدُنْ». ونفكّ الشدّة في «رَقَّ» إلى قاف ساكنة تليها قاف مفتوحة فنكتب «رَقْقَ».",
    "تمثيل التنوين بنون ساكنة عند الوصل/تفكيك القاف المشدّدة إلى ساكنة فمفتوحة",
    "يُقبل تمثيل التغيّرين بالكتابة العروضية المضبوطة للمثالين ولو لم تُسمَّ القاعدتان.",
    "المفيد · الفصل الأوّل · ص ١٠٦"
  ],
  "f1-106/1": [
    "فرّق بين «كَمْ» و«لَكَ» و«نَعَمْ» بالمتحرك والساكن.",
    "«كَمْ» متحرّك فساكن، و«لَكَ» متحرّكان. يبدأ «نَعَمْ» بمتحرّكين مثل «لَكَ» ويزيد عليهما ساكنًا.",
    "تمييز متحرّك وساكن في «كَمْ» من متحرّكين في «لَكَ»/تحديد متحرّكين فساكن في «نَعَمْ»",
    "يُقبل ترميز الحركات والسكون بعلامات واضحة إذا ظهر ترتيب عناصر كلّ مقطع، أو تسميتها سببًا خفيفًا وسببًا ثقيلًا ووتدًا مجموعًا على الترتيب.",
    "المفيد · الفصل الأوّل · ص ١٠٧"
  ],
  "f1-106/2": [
    "سمِّ التفعيلة الأخيرة من كلّ شطر، وما الاسم الذي يُطلق على سائر تفعيلات البيت؟",
    "آخر تفعيلة من الصدر هي العَروض، وآخر تفعيلة من العجز هي الضَّرْب. وما عداهما من التفعيلات هو الحشو.",
    "تسمية آخر الصدر بالعَروض وآخر العجز بالضرب/تحديد سائر التفعيلات بوصفها حشوًا",
    "يُقبل تحديد المواقع على بيت مقطّع بوسم التفعيلتين الأخيرتين باسميهما وجمع سائر التفعيلات تحت «الحشو».",
    "المفيد · الفصل الأوّل · ص ١٠٨"
  ],
  "f1-110/0": [
    "فسّر اختلاف عدد التفعيلات في التام والمجزوء.",
    "في الوافر التام ثلاث تفعيلات في كلّ شطر، أي ستّ في البيت. وفي المجزوء تُحذف تفعيلة من آخر كلّ شطر، فتبقى تفعيلتان في كلّ منهما، أي أربع في البيت.",
    "إحصاء ثلاث تفعيلات في كلّ شطر من التام/تعليل بقاء أربع في المجزوء بحذف واحدة من كلّ شطر",
    "يُقبل تمثيل التام بثلاث خانات لكلّ شطر وشطب الأخيرة من كلّ منهما لبيان سبب نقص العدد.",
    "المفيد · الفصل الأوّل · ص ١١٠–١١١"
  ],
  "f1-110/1": [
    "في بيت «زماني كلُّه غضبٌ وعتبُ … وأنتَ عليَّ والأيّامُ إِلْبُ» ص١١٠، ما الذي تغيّر في «مُفَاعَلَتُنْ»؟ حدّد موضعَي التغيير بترتيب التفعيلة داخل كلّ شطر.",
    "سكنت اللام، وهي الحرف الخامس، فصارت «مُفَاعَلَتُنْ» على صورة «مُفَاعَلْتُنْ». وقع ذلك في أولى تفعيلات الصدر وثانية تفعيلات العجز، أي الأولى والخامسة عند عدّ البيت كلّه.",
    "تعيين تسكين اللام الخامسة/تحديد أولى الصدر وثانية العجز معًا",
    "يُقبل التأشير على الخانتين الصحيحتين وإن سُمّيت ثانية العجز بالرابعة تبعًا للرقم المطبوع تحتها. يُعتدّ بالموقع عند التباس الترقيم.",
    "المفيد · الفصل الأوّل · ص ١١٠–١١١"
  ],
  "f1-115/0": [
    "كيف تتعرف إلى مجزوء الرمل بالمقارنة مع أصله النظري؟",
    "أقارن عدد التفعيلات في كلّ شطر بأصل الرمل، وهو «فاعلاتن» ثلاث مرّات. فإذا بقيت تفعيلتان في كلّ شطر فالبيت مجزوء، كما في المثال (ج).",
    "تحديد ثلاث تفعيلات للشطر في الأصل النظري/تمييز المجزوء ببقاء تفعيلتين في كلّ شطر",
    "يُقبل عدّ الستّ في البيت التام والأربع في المجزوء إذا أوضح الطالب أن النقص وقع بالتساوي في الشطرين.",
    "المفيد · الفصل الأوّل · ص ١١٥–١١٧"
  ],
  "f1-115/1": [
    "قابل «فَاعِلَاتُنْ» و«فَعِلَاتُنْ» ثم بيّن ما تعدّه للتحقق من الجزء.",
    "حُذفت الألف الساكنة، وهي ثاني «فَاعِلَاتُنْ»، فصارت «فَعِلَاتُنْ». وتُحسَب كلّ صورة تفعيلةً واحدة. أعدّ التفعيلات في كلّ شطر، فإن وجدتُ اثنتين في كلّ منهما فالرمل مجزوء.",
    "تعيين حذف الحرف الثاني الساكن من «فاعلاتن»/عدّ التفعيلات مع إثبات اثنتين في كلّ شطر للمجزوء",
    "يُقبل بيان قِصَر المقطع الأول من «فا» إلى «فَ» مع احتساب التفعيلة المتغيّرة كاملة وعدّ أربع تفعيلات موزّعة بالتساوي للمجزوء.",
    "المفيد · الفصل الأوّل · ص ١١٥–١١٧"
  ],
  "f2-124/0": [
    "في «عادتِ الوحوشُ الأسدَ إلّا ثعلبًا» ما المستثنى؟ ولمَ نُصب؟",
    "ثعلبًا هو المستثنى. ذُكر المستثنى منه «الوحوش» والكلام مثبت، فوجب النصب بعد «إلّا».",
    "تعيين الثعلب/تعليل النصب بتمام الكلام وإثباته",
    "تُقبل عبارة «تامّ موجب» أو ما يبيّن ذكر المجموعة وغياب النفي.",
    "المفيد · الفصل الثاني · ص ١٢٤–١٢٦"
  ],
  "f2-124/1": [
    "في «لم يتخلّف عن عيادة الأسد إلّا ثعلبٌ»، قدّر أصل الجملة دون النفي وأداة الحصر، وبيّن وظيفة «ثعلب».",
    "التقدير «تخلّف ثعلبٌ عن عيادة الأسد». «ثعلبٌ» فاعل مرفوع لأن الفعل أُسند إليه.",
    "تقدير الجملة المثبتة/تعيين الفاعل المرفوع",
    "يُقبل «تخلّف عن عيادة الأسد ثعلبٌ». لا يكفي وصفه بالمستثنى.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٢٧–١٢٨"
  ],
  "f2-124/2": [
    "في «ما رأيتُ عند الثعلب سوى أرنبٍ» بيّن موقع «سوى» وموقع «أرنب».",
    "«سوى» مفعول به منصوب بفتحة مقدّرة على الألف، وهي مضافة. و«أرنبٍ» مضاف إليه مجرور بالكسرة.",
    "موقع «سوى» مفعولًا به/موقع «أرنب» مضافًا إليه",
    "يكفي ذكر الوظيفتين دون بيان علامتي الإعراب. لا تُنسب وظيفة المفعول به إلى أرنب.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٢٧–١٢٨"
  ],
  "f2-134/0": [
    "قارن نوع الجواب عن «أعربيٌّ أنت؟» بنوعه عن «أعربيٌّ أنت أم أعجميٌّ؟».",
    "الأول للتصديق، فيكفي إثبات العروبة أو نفيها بنعم أو لا. والثاني للتصوّر، فيُعيَّن أحد الخيارين كقولك «عربيّ».",
    "تحديد جواب التصديق/تحديد جواب التعيين",
    "تُقبل أمثلة صحيحة للجوابين ولو لم تُذكر المصطلحات. لا تكفي نعم للسؤال الثاني.",
    "المفيد · الفصل الثاني · ص ١٣٤،١٣٦،١٤٠"
  ],
  "f2-134/1": [
    "عيّن محلّ «ما» مستعينًا بالجواب في «ما صناعتُك؟» و«ما تصنعُ العربُ بالتطبيب؟».",
    "في الأولى في محل رفع خبر مقدّم، فالتقدير «صناعتي الطبُّ». وفي الثانية في محل نصب مفعول به، نحو «تصنع العربُ شيئًا».",
    "محل الخبر المقدّم في الأولى/محل المفعول به في الثانية",
    "يقبل تقدير ملائم يحلّ فيه الجواب محل اسم الاستفهام، مع تعيين موقعه في كل جملة.",
    "المفيد · الفصل الثاني · ص ١٣٤،١٤٠"
  ],
  "f2-146/0": [
    "كيف دلّ نداء الأمّ «يا قرّةَ العين» ثم «يا بُنيّ» على سعة استعمال «يا»؟",
    "نادته وهو في حضنها ثم نادته بعد موته، فاستعملت «يا» للقريب والبعيد.",
    "بيان قرب الابن عند ضمّه/بيان بُعده بعد موته مع بقاء «يا»",
    "يكفي تقريب الفرق بالحضور والغياب مع ربطه بنداء الأم في الحالتين.",
    "المفيد · الفصل الثاني · ص ١٤٦،١٤٨"
  ],
  "f2-146/1": [
    "قارن حكم «إبراهيم» في «يا إبراهيمُ» وحكم «قرّة» في «يا قرّةَ العينِ»، مع بيان السبب.",
    "«إبراهيمُ» علم مفرد مبني على الضم في محل نصب، و«قرّةَ» منادى مضاف منصوب بالفتحة.",
    "بناء إبراهيم على الضم لأنه علم مفرد/نصب قرّة لأنها مضافة",
    "يُقبل «مبني على الضم» دون اشتراط تفصيل المحل. لا يُشترط إعراب العين.",
    "المفيد · الفصل الثاني · ص ١٤٩"
  ],
  "f2-155/0": [
    "قارن ظهور فعل القسم في «أُقسِم بالله» وفي «واللهِ ما عرفتُك»، وقدّر المحذوف.",
    "ظهر الفعل «أُقسم» في الأولى، وحُذف في الثانية وتقديره «أُقسم»، وتعلّق به الجار والمجرور.",
    "تعيين الفعل المذكور/تقدير الفعل المحذوف في الثانية",
    "يُقبل «أحلف» تقديرًا يؤدي معنى القسم. «عرفت» فعل الجواب.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٥٥،١٥٨–١٦٠"
  ],
  "f2-155/1": [
    "قارن توكيد جواب القسم في «تاللهِ لقد تفحّصتُ ملامحك» و«واللهِ لَأصدُقَنَّ».",
    "في الماضي المثبت «لقد تفحّصتُ» جاءت اللام و«قد». وفي المضارع المثبت الدال على الاستقبال «لأصدقنّ» جاءت اللام ونون التوكيد.",
    "اللام وقد للماضي هنا/اللام ونون التوكيد للمضارع هنا",
    "يُقبل تعيين الحروف بالإشارة إلى موضع كل منها في الفعلين. ذكر الزمن وحده لا يعيّن التوكيد.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٥٥،١٥٩–١٦١"
  ],
  "f2-165/0": [
    "أين يظهر الجزم في «متى تُهْمِلْهُ يُهْمِلْكَ»؟ وقارن عمل «متى» بعمل «كلّما» في «كلّما أبحر ناصر».",
    "السكون على اللام في الفعلين قبل الهاء والكاف. تجزم «متى» فعل الشرط وجوابه، أما «كلّما» فغير جازمة.",
    "تعيين سكون اللامين قبل الضميرين/المقارنة بين الأداتين في الجزم",
    "يُقبل ضبط الفعلين ضبطًا واضحًا مع بيان الفرق في العمل، ولا يُشترط شرح الزمن والتكرار.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٦٥،١٦٧–١٦٨"
  ],
  "f2-165/1": [
    "في «مَن يسعَ إلى الخير فسعيُه مشكورٌ»، لِمَ حُذفت ألف «يسعى»؟ ولِمَ اقترن الجواب بالفاء؟",
    "«مَن» تجزم فعل الشرط، فحُذفت ألف «يسعى» لأنه معتلّ الآخر. واقترن جوابه بالفاء لأنه جملة اسمية.",
    "تعليل حذف الألف بالجزم/تعليل الفاء باسمية الجواب",
    "تُقبل عبارة حذف حرف العلة في المجزوم. لا يُطلب تعداد سائر مواضع الفاء.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٦٨–١٦٩"
  ],
  "f2-176/0": [
    "ردّ «اتّصل» إلى ما قبل الإبدال ثم رتّب التحوّلين.",
    "على وزن افتعل نقول «اِوْتَصَلَ». أُبدلت الواو تاءً فصارت «اِتْتَصَلَ»، ثم أُدغمت التاء في التاء فصارت «اِتَّصَلَ».",
    "ردّ الكلمة إلى اِوْتَصَلَ/ترتيب الإبدال ثم الإدغام",
    "يقبل وصف المرحلتين دون كتابة الصورة الوسطى ما دام الأصل صحيحًا والترتيب واضحًا.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٧٦–١٧٨"
  ],
  "f2-176/1": [
    "فسّر ما طرأ على تاء الافتعال في «اصطبر» و«ازدجر» بالنظر إلى الحرف السابق لها.",
    "أُبدلت التاء طاءً لوقوعها بعد الصاد في «اصطبر»، ودالًا لوقوعها بعد الزاي في «ازدجر».",
    "إبدال التاء طاء بعد الصاد/إبدالها دالًا بعد الزاي",
    "يُقبل ردّهما إلى «اصتبر» و«ازتجر» مع إظهار الحرف المتغيّر في كل منهما.",
    "المفيد · الفصل الثاني · ص ١٧٦–١٧٨"
  ],
  "f2-181/0": [
    "قارن ما أصاب الواو في «قال» وفي «يقول» من حيث القلب ونقل الحركة.",
    "قُلبت واو «قَوَلَ» ألفًا في «قال». وفي «يَقْوُلُ» نُقلت ضمة الواو إلى القاف فبقيت الواو ساكنة في «يقول».",
    "بيان قلب الواو ألفًا في الماضي/بيان انتقال الضمّة إلى القاف وبقاء الواو في المضارع",
    "يُقبل بيان التحولين دون افتراض وجوب كتابة الصورتين قبل الإعلال.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٨١–١٨٢،١٨٤–١٨٥"
  ],
  "f2-181/1": [
    "بيّن موقع المحذوف في «يَعِدُ» و«بِعْ» وكيف تستردّه.",
    "حُذفت الواو، فاء الفعل، في «يَعِدُ» ويكشفها «وَعَدَ». وحُذفت الياء، عين الفعل، في «بِعْ» ويكشفها «يبيع».",
    "تعيين الواو وموقعها مع شاهد الاسترداد/تعيين الياء وموقعها مع شاهد الاسترداد",
    "يُقبل ذكر الحرف الأول والأوسط بدل فاء الفعل وعينه مع أصل صحيح مثل «الوعد» و«البيع».",
    "المفيد · الفصل الثاني · ص ١٨٤"
  ],
  "f2-188/0": [
    "علّل ظهور اللامين قبل التاء في «ضَلَلْتُ».",
    "التاء في «ضَلَلْتُ» ضمير رفع متحرّك اتصل بالفعل المضعّف، فوجب فك الإدغام وظهرت اللامان.",
    "تعليل فك الإدغام باتصال الفعل بتاء الفاعل",
    "يُقبل تعيين تاء المتكلم أو وصفها بضمير رفع متحرك. لا تكفي الإشارة إلى تاء غير محددة.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٨٨،١٩٠"
  ],
  "f2-188/1": [
    "قارن «رُدَّ» و«اُرْدُدْ» في النطق والرسم.",
    "في «رُدَّ» أُدغمت الدالان فنلفظ دالًا مشدّدة ونكتب شدّة دون همزة وصل. وفي «اُرْدُدْ» ننطق الدالين مفكوكتين ونكتبهما مع همزة الوصل في البدء.",
    "وصف النطق والرسم في المدغم/وصف النطق والرسم في المفكوك",
    "يكفي إظهار الفرق بين الدال المشدّدة والدالين المفكوكتين وضبط الابتداء في الصورتين. الوجهان جائزان.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٩١"
  ],
  "f2-198/0": [
    "قابل «أكملتَ القراءةَ» و«أكمِلِ القراءةَ» من حيث احتمال الصدق والكذب في الكلام ذاته.",
    "«أكملتَ القراءة» خبر يمكن تصديقه أو تكذيبه بحسب الواقع. و«أكمِلِ القراءة» أمر يطلب فعلًا فلا يصدق أو يكذب في ذاته.",
    "بيان احتمال الخبر الصدق والكذب/بيان انتفاء هذا الاحتمال عن الأمر",
    "يقبل تفسير الأولى بإمكان فحص وقوع الفعل، والثانية بطلب وقوعه. لا يلزم الحكم بأن الخبر صادق بالفعل.",
    "تطبيق على المفيد · الفصل الثاني · ص ١٩٨"
  ],
  "f2-198/1": [
    "صنّف النداء والذمّ بحسب الحاجة إلى مطلوب.",
    "النداء إنشاء طلبي يُطلب به إقبال المنادى. والذمّ إنشاء غير طلبي يتحقّق معناه عند التلفّظ به ولا يستدعي حصول فعل.",
    "تصنيف النداء مع بيان الطلب/تصنيف الذم مع بيان انتفاء الطلب",
    "يُقبل «لفت انتباه المخاطب» في النداء و«إنشاء معنى الذمّ نفسه» في الثاني.",
    "المفيد · الفصل الثاني · ص ١٩٩"
  ],
  "f2-200/0": [
    "قارن صيغة الأمر في «صِلِ الرَّحمَ» وصيغته في «صبرًا على نوائب الدهر».",
    "«صِلْ» فعل أمر، و«صبرًا» مصدر منصوب ناب عن فعل الأمر «اصبرْ».",
    "تعيين فعل الأمر صِلْ/تعيين المصدر النائب عن فعل الأمر",
    "تُقبل «مصدر بمعنى اصبر» ولا يكفي وصفه باسم فعل أمر.",
    "المفيد · الفصل الثاني · ص ٢٠٠–٢٠٢"
  ],
  "f2-200/1": [
    "في «لا تُكْثِرِ الكلامَ» ما عمل «لا»؟ وما سبب كسر الراء عند الوصل؟",
    "«لا» ناهية تجزم المضارع، وأصل آخره السكون «لا تُكْثِرْ». حُرّكت الراء بالكسر في الوصل لالتقاء الساكنين.",
    "جزم المضارع بلا الناهية/تعليل الكسر العارض بالتقاء الساكنين",
    "يُقبل تفسير كسر الراء بالتخلّص من سكونها مع لام التعريف الساكنة. الكسر هنا ليس علامة الجزم.",
    "تطبيق على المفيد · الفصل الثاني · ص ٢٠٠،٢٠٤"
  ],
  "f2-212/0": [
    "كيف يختلف الجواب المطلوب في «أنت يتيم؟» عن المطلوب في «كم عمرك؟» بغض النظر عما يعرفه الصبي؟",
    "سؤال اليُتم يطلب التصديق أو النفي، وسؤال العمر يطلب عدد السنين، وإن أجاب الصبي بأنه لا يدري.",
    "تمييز جواب اليتم بنعم أو لا/تحديد المطلوب بكم عددًا",
    "يُقبل مثال لسنّ مفترضة إذا بُيّن أنها تمثيل. لا تُنسب إلى الصبي سنّ لم يذكرها النص.",
    "المفيد · الفصل الثاني · ص ٢١٢،٢١٧"
  ],
  "f2-212/1": [
    "يعلم المعلّم أن التلميذ أحسن العمل، ويريد أن يسمع ذلك منه أمام زملائه، فيسأله «ألم تُحسنِ العملَ؟». ما غرض السؤال؟ وما قرينتك؟",
    "من يجهل الواقعة قد يطلب العلم بها. أمّا علم المعلّم بالإحسان مع دعوته الطالب إلى الاعتراف به فقرينة على التقرير هنا.",
    "تعيين التقرير غرضًا للاستفهام/تفسيره بعلم المعلّم السابق وقصده أن يسمع الإقرار",
    "يُقبل «يريد أن يسمع منه اعترافًا بما يعلم» مع نفي طلب المعلومة. لا يحدّد العلم وحده كل غرض.",
    "تطبيق على المفيد · الفصل الثاني · ص ٢١٧"
  ],
  "f2-223/0": [
    "مَن طلب النجدة ثم ناداه إسحاق بكنيته «يا أبا مالك»؟ فسّر غرض إسحاق بالاستناد إلى المقابلة بين هيبته وخضوعه للقسّ.",
    "المستغيث هو الأخطل. استوقفه إسحاق ليُبدي دهشته من خضوعه للقسّ مع أن الناس يهابونه.",
    "تعيين الأخطل/تفسير غرض إسحاق بما يسنده من المقابلة",
    "تُقبل قراءة الاستفسار عن سبب الخضوع أو التعجّب منه إذا رُبطت بسؤال إسحاق. إسحاق هو القائل «يا أبا مالك»، والأخطل هو المخاطَب.",
    "المفيد · الفصل الثاني · ص ٢٢٣–٢٢٤"
  ],
  "f2-223/1": [
    "قارن أثر اختيار المنادى في «أيا قبرَ مَعْنٍ» وفي «يا فلذةَ كبدي» في سياق كلّ منهما.",
    "نداء القبر يستحضر مَن غيّبه الموت فيدل على التحسّر، ونداء القريب بفلذة الكبد يُظهر المودّة والتحبّب.",
    "تفسير التحسر بذكر القبر والفقد/تفسير التحبب بصورة فلذة الكبد",
    "يقبل الحزن على المرثي والعطف على المخاطب إذا رُبط كل غرض بلفظ المنادى.",
    "المفيد · الفصل الثاني · ص ٢٢٥–٢٢٦"
  ],
  "f2-239/0": [
    "في «جِئْناهُ والشَّمسُ» أين تقع الشين الأولى في التقطيع العروضي؟ رتّب أطوال مقاطع التفعيلة الأولى.",
    "تُضمّ الشين الساكنة إلى الواو قبلها في «وَشْ» فتختم التفعيلة. مقاطع «جِئْ، نَا، هُ، وَشْ» طويل ثم طويل ثم قصير ثم طويل.",
    "تعيين الشين في نهاية المقطع الرابع/ترتيب أطوال المقاطع الأربعة",
    "تقبل الرموز العروضية المكافئة بالترتيب مع تحديد موضع الشين. لا يكفي اسم التفعيلة وحده.",
    "المفيد · الفصل الثاني · ص ٢٣٩"
  ],
  "f2-239/1": [
    "رتّب صور الرجز تنازليًّا بعدد التفعيلات.",
    "التام ستّ تفعيلات، فالمجزوء أربع، فالمشطور ثلاث، فالمنهوك اثنتان في البيت.",
    "ترتيب التام والمجزوء أولًا/ترتيب المشطور والمنهوك بعدهما",
    "يُقبل ترتيب الأسماء الأربعة تنازليًا بلا أعداد إذا اتضح الترتيب. ترتيب الأعداد بلا أسماء لا يعيّن الصور.",
    "المفيد · الفصل الثاني · ص ٢٣٩–٢٤١"
  ],
  "f2-246/0": [
    "في تفعيلة «أيا واهًا» كيف تكتب التنوين عند الوصل؟ وكم تفعيلة تبقى في كل شطر من الهزج المستعمل؟",
    "يُكتب التنوين نونًا ساكنة، وتنتهي التفعيلة بالمقطع الطويل «هَنْ». تبقى تفعيلتان في كل شطر.",
    "إظهار نون التنوين في الوصل/تعيين تفعيلتين في كل شطر",
    "تُقبل صورة «أيا واهَنْ» وبيان أن التفعيلات الأربع موزعة بالتساوي على الشطرين.",
    "تطبيق على المفيد · الفصل الثاني · ص ٢٤٦–٢٤٧"
  ],
  "f2-246/1": [
    "قارن أثر حذف السبب الأخير من «مفاعيلن» في المثال ب بأثر حذف ساكنه وحده في المثال ج.",
    "في ب تبقى «مفاعي» وتساوي «فعولن» في الوزن. وفي ج تبقى اللام متحرّكة فتصير التفعيلة «مفاعيلُ».",
    "تعيين مفاعي أو مكافئها فعولن/تعيين مفاعيلُ بعد سقوط الساكن وحده",
    "تُقبل «فعولن» في الأولى دون اشتراط كتابة «مفاعي». ينبغي تمييز حركة اللام عن نون «مفاعيلن» في الثانية.",
    "المفيد · الفصل الثاني · ص ٢٤٦–٢٤٧"
  ]
}
const changedRc4 = new Set(["m1-12/0/1/1/v2","m1-12/1/1/1/v2","m1-28/0/1/1/v2","m1-28/0/2/2/v2","m1-28/1/1/1/v2","m1-28/2/1/1/v2","m1-32/0/1/1/v2","m1-32/1/1/1/v2","m1-32/2/1/1/v2","m1-42/0/1/1/v2","m1-42/1/1/1/v2","m1-47/0/1/1/v2","m1-47/1/1/1/v2","m1-47/1/2/2/v2","m1-47/2/1/1/v2","m1-55/0/1/1/v2","m1-55/0/2/2/v2","m1-55/1/1/1/v2","m1-55/2/1/1/v2","m1-55/2/2/2/v2","m1-72/0/1/1/v2","m1-72/0/2/2/v2","m1-72/1/1/1/v2","m1-76/0/1/1/v2","m1-76/1/1/1/v2","m1-76/2/1/1/v2","m1-81/0/1/1/v2","m1-81/1/1/1/v2","m1-100/0/1/1/v2","m1-100/1/1/1/v2","m1-100/2/1/1/v2","m1-100/2/2/2/v2","m1-100/3/0/1/v2","m1-100/3/0/2/v2","m1-100/3/1/1/v2","m1-100/3/1/2/v2","m1-100/3/2/2/v2","m1-100/4/1/1/v2","m1-115/0/1/1/v2","m1-115/1/1/1/v2","m1-115/1/2/2/v2","m1-115/2/0/2/v2","m1-115/2/1/1/v2","m1-115/2/1/2/v2","m1-115/2/2/2/v2","m1-115/3/1/1/v2","m1-115/4/1/1/v2","m1-124/0/1/1/v2","m1-124/1/1/1/v2","m1-126/0/1/1/v2","m1-126/0/2/2/v2","m1-126/1/1/1/v2","m1-129/0/1/1/v2/r3","m1-129/1/1/1/v2","m1-132/0/1/1/v2","m1-132/1/1/1/v2","m1-138/0/1/1/v2","m1-138/0/2/2/v2","m1-138/1/1/1/v2","m1-143/0/1/1/v2","m1-143/1/1/1/v2","m1-146/0/1/1/v2","m1-146/1/1/1/v2","m1-150/0/1/1/v2","m1-150/1/1/1/v2","m1-150/1/2/2/v2","m1-153/0/1/1/v2","m1-153/1/1/1/v2","m1-159/0/1/1/v2","m1-161/0/1/1/v2","m1-161/1/1/1/v2","m2-12/0/1/1/v2","m2-12/1/1/1/v2/r3","m2-12/2/1/1/v2","m2-16/0/1/1/v2","m2-16/1/1/1/v2","m2-16/2/1/1/v2","m2-16/3/1/1/v2","m2-16/4/1/1/v2","m2-24/0/1/1/v2","m2-24/0/2/2/v2","m2-24/1/1/1/v2","m2-24/2/1/1/v2","m2-38/0/1/1/v2","m2-38/1/1/1/v2","m2-38/2/1/1/v2","m2-43/0/1/1/v2","m2-43/0/2/2/v2","m2-43/1/1/1/v2","m2-52/0/1/1/v2","m2-52/1/1/1/v2","m2-55/0/1/1/v2","m2-55/1/1/1/v2","m2-55/2/1/1/v2","m2-60/0/1/1/v2","m2-60/1/1/1/v2","m2-60/2/1/1/v2","m2-72/0/1/1/v2","m2-72/1/1/1/v2","m2-76/0/1/1/v2","m2-76/0/2/2/v2","m2-76/1/1/1/v2","m2-76/2/1/1/v2","m2-82/0/1/1/v2","m2-82/1/1/1/v2","m2-82/2/1/1/v2","m2-96/0/1/1/v2","m2-96/1/1/1/v2","m2-100/0/1/1/v2","m2-100/1/1/1/v2","m2-100/2/1/1/v2","m2-114/0/1/1/v2","m2-114/0/2/2/v2","m2-114/1/0/0","m2-114/1/0/2/v2","m2-114/1/1/0","m2-114/1/1/1/v2","m2-114/1/2/2/v2","m2-117/0/1/1/v2","m2-117/1/1/1/v2","m2-117/1/2/2/v2","m2-121/0/1/1/v2","m2-121/0/2/2/v2","m2-121/1/1/1/v2","m2-124/0/0/1/v2","m2-124/0/0/2/v2","m2-124/0/1/1/v2","m2-124/0/1/2/v2","m2-124/0/2/0","m2-124/0/2/2/v2","m2-124/1/1/1/v2","m2-124/1/2/2/v2","m2-130/0/1/1/v2","m2-130/1/1/1/v2","m2-132/0/1/1/v2","m2-132/1/1/1/v2","m2-136/0/1/1/v2","m2-138/0/1/1/v2","m2-140/0/1/1/v2","m2-142/0/1/1/v2","m2-144/0/1/1/v2","m2-144/1/1/1/v2","m2-146/0/1/1/v2","f1-14/0/1/1/v2","f1-14/1/1/1/v2","f1-14/2/1/1/v2","f1-23/0/1/1/v2","f1-23/1/1/1/v2","f1-33/0/1/1/v2","f1-33/1/1/1/v2","f1-41/0/1/1/v2","f1-41/1/1/1/v2","f1-48/0/1/1/v2","f1-48/1/0/2/v2","f1-48/1/1/1/v2","f1-48/1/1/2/v2","f1-48/2/1/1/v2","f1-53/0/1/1/v2","f1-53/1/1/1/v2","f1-57/0/1/1/v2","f1-57/1/1/1/v2","f1-70/0/1/1/v2","f1-70/1/1/1/v2","f1-70/2/1/1/v2","f1-77/0/1/1/v2","f1-77/1/1/1/v2","f1-77/2/1/1/v2","f1-86/0/1/1/v2","f1-86/1/1/1/v2","f1-93/0/1/1/v2","f1-93/1/1/1/v2","f1-93/2/1/1/v2","f1-106/0/1/1/v2","f1-106/1/1/1/v2","f1-106/2/1/1/v2","f1-110/0/1/1/v2","f1-110/1/0/2/v2","f1-110/1/1/1/v2","f1-115/0/1/1/v2","f1-115/1/1/1/v2","f2-124/0/0/2/v2","f2-124/0/1/1/v2","f2-124/0/2/0","f2-124/1/1/1/v2","f2-124/2/1/1/v2","f2-134/0/1/1/v2","f2-134/1/1/1/v2","f2-146/0/1/1/v2","f2-146/1/1/1/v2","f2-155/0/1/1/v2","f2-155/1/1/1/v2","f2-165/0/1/1/v2","f2-165/1/1/1/v2","f2-176/0/1/1/v2","f2-176/1/1/1/v2","f2-181/0/1/1/v2","f2-181/1/1/1/v2","f2-188/0/1/1/v2","f2-188/1/1/1/v2","f2-198/0/1/1/v2","f2-198/1/1/1/v2","f2-200/0/1/1/v2","f2-200/1/1/1/v2","f2-212/0/1/1/v2","f2-212/1/1/1/v2","f2-223/0/1/1/v2","f2-223/1/0/0","f2-223/1/1/1/v2","f2-223/1/2/1","f2-239/0/1/1/v2","f2-239/1/1/1/v2","f2-246/0/1/1/v2","f2-246/1/1/1/v2"])
// END RC4
// BEGIN RC5
const connectionKeys = {
  "m1-12/0": [
    "اكتساب اللغة",
    "أخذ المتنبي اللغة بالسماع من أعراب السماوة، فكانت المخالطة وسيلته إلى الفصاحة."
  ],
  "m1-12/1": [
    "ازدواج دور الأمير",
    "يشكو الشاعر الأمير إليه، فيجمع الأمير دور الخصم ودور الحَكَم."
  ],
  "m1-22/0": [
    "تجديد المعنى",
    "يُعيد الشاعر صياغة المعنى الموروث في ضوء تجربته فتظهر بصمته."
  ],
  "m1-22/1": [
    "حدود التجديد",
    "يمكن تغيير مدخل القصيدة مع إبقاء وزنها، فالتجديد في طريقة البدء هنا."
  ],
  "m1-24/0": [
    "سرّ الإعجاب",
    "يعجب القارئ بعلوّ همة الشاعر لما في طموحه من صورة للنفس القويّة."
  ],
  "m1-24/1": [
    "تجدّد القراءة",
    "تدفع المفاجأة كل جيل إلى طرح أسئلة جديدة، فيتعدّد تأويل القصيدة."
  ],
  "m1-28/0": [
    "السلطة والمدينة",
    "جعل عبد الرحمن الداخل قرطبة عاصمة لدولته فصارت مركز حكمه."
  ],
  "m1-28/1": [
    "قديم الموشّح وجديده",
    "يتجدّد بناء الموشّح الإيقاعي ويظلّ الغزل غرضًا مألوفًا."
  ],
  "m1-28/2": [
    "خصائص الأسلوب",
    "يقلّ عدد الألفاظ بالإيجاز مع العناية بأداء المعنى، فلا يلزم من القصر فقر الدلالة."
  ],
  "m1-32/0": [
    "هيئة المتكلم",
    "«مشتاقًا» حال تبيّن هيئة المتكلم حين ذكر محبوبته، وصاحبها تاء «ذكرتُ»."
  ],
  "m1-32/1": [
    "صورة الزهر",
    "جعل الشاعر قطرات الندى دموعًا للزهر فشاركته الطبيعة حزنه."
  ],
  "m1-32/2": [
    "الوفاء للذكرى",
    "الدعاء على القلب الذي يجفو الذكرى يدلّ على شدة تمسّك الشاعر بها."
  ],
  "m1-38/0": [
    "مجالس الأنس",
    "هيّأت الرياض مجالس للأنس، فتجاور في التجربة جمال المشهد ومتعة اللقاء."
  ],
  "m1-42/0": [
    "وظيفة الفصاحة",
    "تحوّلت فصاحة أبي الفتح إلى وسيلة يستميل بها سامعيه طلبًا للرزق."
  ],
  "m1-42/1": [
    "حدود الصنعة",
    "قد يطغى الحرص على السجع على تصوير تطوّر الشخصيات، فتبرز الصنعة أكثر من التحوّل."
  ],
  "m1-47/0": [
    "بداية الحكاية",
    "يحدّد عيسى مكان نزوله بجرجان، ويمهّد بذلك لاجتماع الرفقة وبدء الخبر."
  ],
  "m1-47/1": [
    "الموازنة بين الشاعرين",
    "يلائم جرير النسيب برقة تعبيره، في مقابل جزالة الفرزدق في الفخر."
  ],
  "m1-47/2": [
    "أثر الرجز",
    "حوّل الشاب وصف فقره إلى رجز استعطف به القوم حتى أعطوه."
  ],
  "m1-55/0": [
    "موقع الراوي",
    "هلال بن إياس يروي انتقال الركب إلى صحار بوصفه مشاركًا في الرحلة."
  ],
  "m1-55/1": [
    "تعدّد المخاطَبين",
    "الوصايا موجّهة في ظاهرها إلى الابن، لكنّ إسماعها للحاضرين يُهيّئهم للتعاطف."
  ],
  "m1-55/2": [
    "طريقة الانسلال",
    "أوهم الشيخ الحاضرين أنّه نائم ليتمكّن من الانسلال خفيةً."
  ],
  "m1-63/0": [
    "أصل الإسناد",
    "انتقلت صيغ التحديث من رواية الحديث والخبر إلى حكاية تُبنى على الخيال."
  ],
  "m1-63/1": [
    "ثبات البناء",
    "يرى الناقد أنّ طول عمر المقامة لم يصاحبه تجدّد مماثل في بناء شخصياتها."
  ],
  "m1-65/0": [
    "تطوّر الدلالة",
    "انتقل اسم المكان الذي يُجتمع فيه إلى الجماعة الحاضرة فيه، ثم إلى كلامها."
  ],
  "m1-65/1": [
    "الراوي والبطل",
    "يتتبّع الراوي أبا الهيثم، بينما يغيّر البطل سلوكه بما يخدم حيلته."
  ],
  "m1-72/0": [
    "انتقال العلوم",
    "نقلت الترجمة علومًا يونانية كالفلك والطب وأتاحت دراستها."
  ],
  "m1-72/1": [
    "طرق الاتصال",
    "التجارة طريق محتمل للاتصال بالهند يضاف إلى نقل الكتب، فلا تنحصر الصلة في طريق واحد."
  ],
  "m1-76/0": [
    "الضبط والمعنى",
    "رفع «العلماءُ» يجعلهم فاعل الخشية، ولفظ الجلالة هو المفعول به المقدّم."
  ],
  "m1-76/1": [
    "صورة الثواب",
    "صُوّر رجاء الأجر في الطاعة برجاء ربح تجارة لا تبور."
  ],
  "m1-76/2": [
    "سبب الحمد",
    "يحمد أهل الجنة ربّهم إذ أذهب عنهم الحزن، فالحمد أثر زواله."
  ],
  "m1-81/0": [
    "اختلاف الرواية",
    "ينقل الجاحظ قولًا ينسب الخبر إلى أنثى النمر خلافًا لمن نسبه إلى الأُرْوِيّة."
  ],
  "m1-81/1": [
    "حدود الثقة",
    "يقابل اعتزاز أحد المتحاورين باليقين اعتزاز الآخر بالشك، فيُسأل عن أساس كل موقف."
  ],
  "m1-86/0": [
    "وظيفة الجدل",
    "وضع رأيين متعارضين جنبًا إلى جنب يتيح وزن الأدلة قبل الترجيح."
  ],
  "m1-86/1": [
    "مسار الاستقراء",
    "ينطلق الباحث من ملاحظات جزئية متعددة ليبني منها حكمًا عامًا."
  ],
  "m1-89/0": [
    "موضوع النظر",
    "الموجودات مجال التأمل عند ابن رشد، والدعوة إلى تأمّلها تسند حجّته."
  ],
  "m1-89/1": [
    "وظيفة التشبيه",
    "يشبّه وسائل النظر بآلات العمل لأنّ كليهما أداة يُستعان بها لتحقيق غرض."
  ],
  "m1-91/0": [
    "البحث عن اللفظ",
    "يحدّد الباحث المعنى أولًا ليهتدي إلى العنوان الفرعي الذي تندرج تحته الألفاظ."
  ],
  "m1-100/0": [
    "صراع النفس",
    "يضع الشاعر طلب المزيد في مقابل الرضا بما يكفي ليعاتب نفسه على الطمع."
  ],
  "m1-100/1": [
    "تجسيد التجربة",
    "يقرّب طعم النباتين المرّ ما عاناه الشاعر، فيتحوّل الألم المعنوي إلى مذاق محسوس."
  ],
  "m1-100/2": [
    "تكرار الزمن",
    "تكرار «غدًا» يلفت النظر إلى قرب الحساب ويربط العمل بعاقبته."
  ],
  "m1-100/3": [
    "تفرّق الجماعة",
    "يَعُدّ الشاعر البدع والأهواء من أسباب انقسام الناس بعدما اجتمعوا."
  ],
  "m1-100/4": [
    "سياق الزهد",
    "مجاورة الترف والحرمان في المجتمع العباسي تفسّر جانبًا من حضور الوعظ فيه."
  ],
  "m1-104/0": [
    "تفسير الشكعة",
    "يرى الشكعة في الإقبال على الزهد استجابة معاكسة للإفراط في طلب اللذّة."
  ],
  "m1-104/1": [
    "أثر الصيغة",
    "يوجّه الأمر المخاطب إلى التحلّي بالصبر فيحوّل الموعظة إلى سلوك مطلوب."
  ],
  "m1-107/0": [
    "صورة التفاوت",
    "اختلاف الأرض بين السهل والوعر يقرّب تفاوت العقول بصورة تدركها الحواس."
  ],
  "m1-115/0": [
    "شرط البهجة",
    "يعلّق الشاعر طيب العيش على اجتماع الأحبة فتتأثر بهجته بفراقهم."
  ],
  "m1-115/1": [
    "التردّد النفسي",
    "تفتح «عسى» باب الرجاء في العودة ويزاحمه استبعادها، فيبدو الشاعر متردّدًا."
  ],
  "m1-115/2": [
    "تصاعد الشوق",
    "يتجاوز طلب خبر من السفن إلى تمنّي رسالة حبّ تخفف سقمه."
  ],
  "m1-115/3": [
    "قيمة المكان",
    "مقارنة التربة بالمسك توحي بطيب المكان في نفس الشاعر واعتزازه به."
  ],
  "m1-115/4": [
    "اتّساع الرثاء",
    "رثاء ابن الرومي للبصرة مثال على انتقال الرثاء من فقد إنسان إلى نكبة مدينة."
  ],
  "m1-120/0": [
    "أثر الشرط",
    "يُفصّل تكرار الشرط حالتين، الكلام والصمت، ويجمعهما استمرار الحزن."
  ],
  "m1-120/1": [
    "مفارقة الحضور",
    "قد يحضر المرء بجسمه ويغيب أثره في نفس الآخر، فيزول التناقض الظاهري."
  ],
  "m1-122/0": [
    "هوية الدليلة",
    "يُقابِل الشاعر مولد الدليلة في غرناطة بما قرأه في ملامحها من شبه دمشقيّ."
  ],
  "m1-122/1": [
    "استدعاء التاريخ",
    "تنقل راية الأمويين الشاعر من الذاكرة الخاصة إلى ماضي أمّته."
  ],
  "m1-122/2": [
    "دلالة العناق",
    "يتخيّل الشاعر في عناق الدليلة عناق طارق، فيتداخل اللقاء الحاضر والفتح القديم."
  ],
  "m1-124/0": [
    "صورة الأسرة",
    "تقوم الأسرة بالمرأة كما يقوم البناء بعماده، ومن هنا ربط الكاتب صلاحهما."
  ],
  "m1-124/1": [
    "شروط ممارسة الحق",
    "لا يكفي الإقرار بالحق في رأي الكاتب، إذ يحتاج صاحبه إلى إعداد يُمكّنه من ممارسته."
  ],
  "m1-126/0": [
    "نقطة التحوّل",
    "رأى إسماعيل أمّه تقطّر من الزجاجة في عينَي فاطمة، فلمّا عرف أنّها تستعمل زيت القنديل قفز فزعًا."
  ],
  "m1-126/1": [
    "أثر المواجهة",
    "أضعف الاتهام القاسي فرصة الحوار، وفي المقام انقطع كلام إسماعيل مع هجوم الجموع فلم يتمّ حجّته."
  ],
  "m1-129/0": [
    "وظيفة التوجيه",
    "التوجيه الأريب يوقظ وعي الإنسان بما يلزمه للحراك الاجتماعي فيضعه على سكة المستقبل."
  ],
  "m1-129/1": [
    "تكامل الدورين",
    "تتيح الدولة تعلّم المهارة ويُنتج المواطن بجهده، فتلتقي مسؤولية التهيئة ومسؤولية العمل."
  ],
  "m1-132/0": [
    "مشكلة البحث",
    "يقارن الباحث ما نعرفه عن تاريخ عُمان بما نعرفه عن موسيقاها ليحدّد موضع النقص."
  ],
  "m1-132/1": [
    "تصنيف الفنون",
    "تُميّز مناسبة الأداء فنون العمل البحري من الفنون التي ترافق الاستقبال والاحتفال."
  ],
  "m1-138/0": [
    "بناء المناقشة",
    "يُنظّم الكاتب أفكاره في المناقشة بتتابع الحجج كما ينظّم السرد بتتابع الأحداث."
  ],
  "m1-138/1": [
    "مراجعة النص",
    "تشمل المراجعة سلامة الترقيم لأن مواضع الوقف تعين على إدراك صلات الأفكار."
  ],
  "m1-143/0": [
    "القيد الكمّي",
    "يحدّد الربع طول الملخّص المستهدف، وتبقى سلامة المعنى شرطًا لقبوله."
  ],
  "m1-143/1": [
    "جوهر الخلاصة",
    "تجمع الخلاصة بين استيعاب الشاعر لتراث العربية وما أضافه إليه من تجديد."
  ],
  "m1-146/0": [
    "الترابط السببي",
    "يحفظ الملخّص الصلة بين إنصاف المرأة وإصلاح المجتمع، فلا يكتفي بجمع ألفاظ الموضوع."
  ],
  "m1-146/1": [
    "حدود الحذف",
    "يُحذف التكرار الذي لا يضيف معنى، وتُستبقى العبارة التي تتوقف عليها الحجة."
  ],
  "m1-150/0": [
    "أمانة الجمع",
    "طلب إذن أصحاب الشهادات يحفظ حقّهم عند جمع أقوالهم في التحقيق."
  ],
  "m1-150/1": [
    "اختيار العنوان",
    "يلخّص العنوان ما تكشفه الأدلة ويثير الاهتمام من غير أن يَعِد بما لا يثبته التحقيق."
  ],
  "m1-153/0": [
    "توقيت الوقف",
    "يفصل الوقف بين وحدات المعنى المكتملة فلا ينقطع الكلام قبل تمام فكرته."
  ],
  "m1-153/1": [
    "نبرة الحوار",
    "تُظهر نبرة الاستغراب في سؤال ليلى عن الدموع ما وراء الاستفهام من انفعال."
  ],
  "m1-159/0": [
    "القناعة والعمل",
    "القناعة التي تضبط الرغبة تختلف عن التذرّع بها لتسويغ الكسل."
  ],
  "m1-161/0": [
    "تقديم النص",
    "تعريف النص وذكر مصدره في المدخل يهيّئان القارئ لفهم التحليل اللاحق."
  ],
  "m1-161/1": [
    "الحاضر والماضي",
    "يستثير اللقاء في غرناطة ذاكرة الأندلس، فيتجاوز الوصفُ المشهدَ الحاضر."
  ],
  "m2-12/0": [
    "إيقاع السطر",
    "يتغيّر عدد التفعيلات من واحدة إلى أربع في المثال، فتتفاوت أطوال الأسطر مع بقاء الوحدة الإيقاعية."
  ],
  "m2-12/1": [
    "تشخيص النهر",
    "منح النهر يدين يلفّهما حول المدينة، فصار الفيضان في الصورة أشبه بعناق إنسان."
  ],
  "m2-12/2": [
    "حدود التأويل",
    "تتيح القرائن للقارئ تفسير الصورة الغامضة، وغيابها يجعل ترجيح قراءة بعينها أصعب."
  ],
  "m2-16/0": [
    "العينان والطبيعة",
    "تشبيه العينين بغابتي نخيل في السحر يفتح المشهد على حياة الطبيعة."
  ],
  "m2-16/1": [
    "تشخيص المساء",
    "نقل الشاعر التثاؤب من الإنسان إلى المساء فأوحى بطول الانتظار وثقله."
  ],
  "m2-16/2": [
    "صوت المطر",
    "تحوّل صوت الماء إلى نشيج في سمع الشاعر، فعبّر المشهد الخارجي عن ألم الوحيد."
  ],
  "m2-16/3": [
    "تحوّل الدلالة",
    "تجاور قطرة الدم وقطرة المطر ودمعة الجائع يمهّد لرجاء الغد في صورة أجنة الزهر."
  ],
  "m2-16/4": [
    "قرائن الخصب",
    "إيراق الكروم قرينة على تجدّد الحياة تسند تأويل العينين برمز الخصب."
  ],
  "m2-24/0": [
    "صورة الشاطئ",
    "صوّر الشاعر الشاطئ قلبًا وجعل نبضاته منارات، فبدت أضواء الميناء علامة حياة."
  ],
  "m2-24/1": [
    "دلالة التكرار",
    "تفيد «كم» الخبرية التكثير، وبتكرارها يتتابع ذكر من مرّ بالميناء."
  ],
  "m2-24/2": [
    "تحوّل المنظور",
    "تنتقل الصورة من اتّساع البحر إلى ارتجافة عصفور في عالم الطفل، فتقوى دلالة الضعف."
  ],
  "m2-30/0": [
    "بداية المشهد",
    "اقترن طرق الصديق للجدار بهطول المطر، فاجتمع الصوتان في لحظة واحدة."
  ],
  "m2-30/1": [
    "عمل المخيّلة",
    "يرى قاسم حدّاد أن المخيّلة تعيد تشكيل الواقع، فلا يقتصر الشعر على تسجيله."
  ],
  "m2-34/0": [
    "مفارقة الاسم",
    "يوحي اسم «سرور» بالفرح بينما تبرز في التجربة صور الوجع والكوابيس."
  ],
  "m2-34/1": [
    "حدود التجديد",
    "يصير نموذج التفعيلة قيدًا حين يتحوّل التجديد إلى شرط يلزم به كل شاعر."
  ],
  "m2-38/0": [
    "تجسيد التردّد",
    "تكشف المناجاة الصراع الداخلي وتترجمه حركة الممثّل إلى فعل يراه المشاهد."
  ],
  "m2-38/1": [
    "مصدر الاقتباس",
    "يمثّل اقتباس النقّاش عن موليير طريقًا لانتقال التجربة المسرحية إلى المسرح العربي."
  ],
  "m2-38/2": [
    "اختلاف النوعين",
    "تستعين الملهاة بالفكاهة في معالجة الموقف، في مقابل النهاية المفجعة في المأساة."
  ],
  "m2-43/0": [
    "قرائن الزمن",
    "يتّخذ مشلينيا من طول لحيته دليلاً على مرور الزمن ويعضده طول أظافر يمليخا."
  ],
  "m2-43/1": [
    "تبادل الخوف",
    "أفزعت أصوات القادمين الفتية أولاً ثم أفزعت هيئات الفتية الداخلين."
  ],
  "m2-49/0": [
    "تجسيد الزمن",
    "اكتشاف مرنوش أنّ ابنه مات شيخًا يحوّل مرور الزمن إلى خسارة شخصية."
  ],
  "m2-52/0": [
    "موقع السارد",
    "ينظر الراوي من حاضره إلى حياته الماضية فينتقي منها ما يرويه ويفسّره."
  ],
  "m2-52/1": [
    "تباين الأحكام",
    "يختلف حكم النقاد على العمل حين تختلف المقاييس التي ينطلقون منها."
  ],
  "m2-55/0": [
    "زاوية النظر",
    "ينطلق الأب من نظرة الطفلة في التاسعة إلى أبويها ليحاورها عن السعادة."
  ],
  "m2-55/1": [
    "تغيّر الانطباع",
    "يغيّر خطو الصبيّ الواثق وإصغاؤه إلى الشيخ الانطباع الأوّل الذي توحي به ثيابه البالية."
  ],
  "m2-55/2": [
    "صنع الرواية",
    "يختلق الصبي صورًا للعيش الرغيد حين يسأله والداه، فتظهر المسافة بين قوله وتجربته."
  ],
  "m2-60/0": [
    "تدبير المؤونة",
    "خصّص الراوي نصيب ستة أيام واحتفظ بالباقي ليستعد لما بقي من الطريق."
  ],
  "m2-60/1": [
    "حجّة التحذير",
    "يستند عمر إلى تجربة سابقة فتمنح شهادته التحذير سببًا ملموسًا."
  ],
  "m2-60/2": [
    "دلالة اللقب",
    "يُفسَّر اللقب بأصوات السلاح في الهجوم، فتظل الواقعة حاضرة في تسمية صاحبها."
  ],
  "m2-66/0": [
    "مسار التعلّم",
    "يمثّل الانتقال من القرية إلى الجامعة مسافة الصعود التي قطعها طه حسين."
  ],
  "m2-68/0": [
    "سبب الشهرة",
    "أبرزت حاجة المستكشفين إلى أدلّاء خبرة من يعرفون طرق البلاد."
  ],
  "m2-72/0": [
    "بناء الحبكة",
    "يربط الصراع بين الوقائع، فتصير كل واقعة خطوة في تطوّره."
  ],
  "m2-72/1": [
    "تفسير السلوك",
    "تفسّر دوافع الشخصية تصرّفها وتساعد القارئ على فهم اتّساقه مع ظروفها."
  ],
  "m2-76/0": [
    "اضطراب الهوية",
    "ينادي الرجل محمدًا، فلا ينهض أحمد إذ لا يرى الاسم دالًّا عليه."
  ],
  "m2-76/1": [
    "وسيلة الدفاع",
    "يذكر أحمد مدة استئجاره الغرفة ليستدلّ بتفصيل من حياته على هويّته."
  ],
  "m2-76/2": [
    "وقع المفاجأة",
    "يكشف الشوق إلى المدرسة والكتب صلته بالقراءة، لذلك تفاجئنا خسارة تلك المهارة."
  ],
  "m2-82/0": [
    "ضيق المسكن",
    "اشتراك ثمانية عشر شخصًا في بيت واحد يقرّب للقارئ شدّة الازدحام."
  ],
  "m2-82/1": [
    "التفاوت بين الطرفين",
    "يقابل حفاء الصبي ثقل حذاء الشرطي فتتجلّى هشاشته أمام القوة."
  ],
  "m2-82/2": [
    "التعلّق بالنقود",
    "يدلّ دفاع الصبي عن نقوده واحتفاظه بها أسابيع على شدّة حرصه عليها."
  ],
  "m2-88/0": [
    "الاكتشاف بالكتابة",
    "تنمو الفكرة في أثناء الكتابة، فيكتشف الكاتب ما لم يتّضح له عند البدء."
  ],
  "m2-88/1": [
    "بناء العالم القصصي",
    "ينتقي القاص تفاصيل متفرّقة ويعيد وصلها ليجعل العالم المتخيّل متماسكًا."
  ],
  "m2-91/0": [
    "مفارقة الحكم",
    "أهدر الحَكَم عسلًا حقيقيًّا بسبب نزاع متخيّل، فكشف من حمقه مثل ما عابه على المتخاصمين."
  ],
  "m2-91/1": [
    "أثر التكثيف",
    "تُركّز قلّة الكلمات الانتباه على لحظة الومضة فتزيد أثر الدهشة."
  ],
  "m2-96/0": [
    "حدود المعجم",
    "قد يضيّع نقل الكلمات منفردة ما ينشأ عن اجتماعها من إيحاء."
  ],
  "m2-96/1": [
    "اتجاهات الترجمة",
    "توافر المترجمين عن الإنجليزية والفرنسية يعين على تفسير كثرة النقل عنهما."
  ],
  "m2-100/0": [
    "تفاصيل الرحلة",
    "يُبرز وصف الرعاة الثلاثة دور رفاق الرحلة في الحماية عند الخطر."
  ],
  "m2-100/1": [
    "تصحيح المشاهدة",
    "حسب الرحّالة ما يراه بحرًا ثم تبيّن له أنّه أثر عاصفة رملية، فتغيّر تفسيره للمشهد."
  ],
  "m2-100/2": [
    "وظيفة الحاشية",
    "تتيح الإحالة إلى طرفة موازنة وصف الناقة في الرحلة بوصفها في الشعر القديم."
  ],
  "m2-108/0": [
    "دليل الكرم",
    "يستدلّ الرحّالة بتقديم القهوة والتمر على ترحيب أهل الصحراء بضيفهم."
  ],
  "m2-108/1": [
    "صوت الرحّالة",
    "بنقل قول الرحّالة عن الميناء الشرقي يُسمع كاتب السيرة القارئ صوت صاحب التجربة."
  ],
  "m2-114/0": [
    "شرط الحوار",
    "تمنح المساواة الطرفين فرصة المشاركة فيتحوّل الحوار إلى سبيل للتعاون."
  ],
  "m2-114/1": [
    "المصلحة المشتركة",
    "ما يهدّد الحياة ويتخطّى حدود البلد لا يكفي لمواجهته جهد بلد واحد، فيلزم التعاون."
  ],
  "m2-117/0": [
    "مسار التجارة",
    "أكملت السفينة رحلة القوافل من الساحل إلى الأسواق البعيدة، فربطت البرّ بالبحر."
  ],
  "m2-117/1": [
    "تنوّع الاستعمال",
    "دخول اللُّبان في صناعة العطور يبيّن كيف تتعدّد أوجه الطلب عليه."
  ],
  "m2-121/0": [
    "اختيار النشاط",
    "إشراك الشاب في اختيار رحلة لوقت الفراغ يلبّي رغبته في الاستقلال والتجديد."
  ],
  "m2-121/1": [
    "بناء المقترح",
    "توجّه حاجة الزملاء اختيار النشاط، وتُقاس ملاءمته بما يُرجى أن يحقّقه لهم."
  ],
  "m2-124/0": [
    "تأثير السوق",
    "يخشى منتقدو السينما أن يدفع طلب الربح المتحكّمين في الإنتاج إلى تغليب الإثارة على التفكير."
  ],
  "m2-124/1": [
    "أثر المشاهدة",
    "يخشى أصحاب الاعتراض أن يؤدّي توحّد ما يشاهده الناس إلى تشابه آرائهم."
  ],
  "m2-130/0": [
    "مراتب المصادر",
    "مسرحيات شوقي هي المادة الأصلية التي يحلّلها الباحث، والدراسات عنها تعينه على التفسير."
  ],
  "m2-130/1": [
    "توقيت كتابة المقدّمة",
    "قد يكتب الباحث المقدّمة في نهاية العمل حتى تطابق خطة البحث ونتائجه الفعلية، وإن قرأها القارئ أوّلًا."
  ],
  "m2-132/0": [
    "الاستعداد للحوار",
    "قراءة أعمال الضيف قبل اللقاء تُعين الصحفي على صياغة أسئلة تتصل بتجربته."
  ],
  "m2-132/1": [
    "الأمانة في التحرير",
    "يُختار عنوان يجذب القارئ ويؤدّي معنى كلام الضيف دون تحريفه."
  ],
  "m2-136/0": [
    "وصل أحداث القصة",
    "تربط معالجة المشكلة التي تعقب وفاة الأب بين بداية القصة وخاتمتها في إكمال ممكن."
  ],
  "m2-138/0": [
    "الاستدلال التاريخي",
    "تصلح إنجازات العلماء في التاريخ الإسلامي شواهد على توظيف العقل إذا بُيّنت صلتها بالدعوى."
  ],
  "m2-140/0": [
    "ضبط الحوار",
    "تحديد المقصود منذ البداية يجعل المتحاورين يناقشان الرأي نفسه قبل الاعتراض عليه."
  ],
  "m2-142/0": [
    "ثمرة الوقت",
    "تنمّي القراءة عقل الفرد، وبانتشارها ترتفع ثقافة المجتمع، فهي مثال لثمرة استثمار الوقت."
  ],
  "m2-144/0": [
    "دور أمين السر",
    "يوثّق أمين السر القرارات في المحضر ليُعرف ما انتهى إليه الاجتماع."
  ],
  "m2-144/1": [
    "دقّة التدوين",
    "تعني الحيادية فصل ما عُرض في المداولة عمّا تقرّر من غير إدخال رأي المقرّر."
  ],
  "m2-146/0": [
    "بناء الحجة",
    "يُربط الادّعاء بمثال من واقع عُمان، فينتقل الكاتب من طرح رأي إلى إسناده بشاهد."
  ],
  "f1-14/0": [
    "وظيفة ما",
    "«ما» التعجّبية نكرة تامّة في محل رفع مبتدأ، والجملة الفعلية بعدها خبرها."
  ],
  "f1-14/1": [
    "التعجّب من اللون",
    "للدلالة على الخضرة نأتي بفعل مساعد مستوفٍ للشروط ثم نذكر المصدر، نحو «ما أشدَّ خضرةَ الأرضِ!»."
  ],
  "f1-14/2": [
    "قرينة الانفعال",
    "اقتران الكرم بالخضرة في خطاب الأرض يرجّح الإعجاب بما تفيض به من عطاء."
  ],
  "f1-23/0": [
    "تقدير العامل",
    "حُذِف فعل الإغراء في تكرار «الصلاةَ»، ويناسب خطاب الاثنين تقدير «الزما»."
  ],
  "f1-23/1": [
    "بناء التحذير",
    "«إيّاكم» ضمير منفصل في محل نصب مفعول به، فالمحذَّر يُنصَب بفعل محذوف."
  ],
  "f1-33/0": [
    "فاعل المدح",
    "«الولدُ» هو المسند إليه فعل المدح «نعم» فجاء فاعلاً مرفوعًا معرّفًا بأل."
  ],
  "f1-33/1": [
    "ثبات الفاعل",
    "يلزم «ذا» في «حبّذا» صورة المفرد المذكّر لأنّه فاعل ملازم لهذه الصيغة مهما تغيّر المخصوص."
  ],
  "f1-41/0": [
    "علامة الاختصاص",
    "نُصب «الهاشميّين» على الاختصاص، وكانت العلامة الياء لأنه جمع مذكّر سالم."
  ],
  "f1-41/1": [
    "تعريف المختصّ",
    "أكسبت إضافة «شباب» إلى «المستقبل» الاسم المختصّ تعريفه."
  ],
  "f1-48/0": [
    "انتقال الفعل",
    "بتضعيف الراء في «فرّح» صار في وسع الفعل أن ينصب مفعولاً به بعد أن كان لازمًا."
  ],
  "f1-48/1": [
    "دلالة الزيادة",
    "الألف بعد فاء «شارك» جزء من صيغة فاعل، والسياق دلّ على المشاركة في الشدو."
  ],
  "f1-48/2": [
    "قرينة الاتجاه",
    "حركة الصبي بين الأشجار تفسّر «شرّق» و«غرّب» بالتوجّه نحو جهتين."
  ],
  "f1-53/0": [
    "تعدّد دلالات تفاعل",
    "دلّ «تعاون» على المشاركة، وقد يدلّ وزن تفاعل في سياق آخر على التظاهر أو التدرّج."
  ],
  "f1-53/1": [
    "بنية فعل اللون",
    "تكرّرت لام الفعل في «اخضرَّ» فكان على وزن افعلّ الدال هنا على اللون."
  ],
  "f1-57/0": [
    "ردّ المضارع إلى الماضي",
    "ردّ «أستشير» إلى «استشار» يميّز همزة المضارعة من همزة الوصل التي تبدأ بها صيغة الماضي."
  ],
  "f1-57/1": [
    "وزن الفعل",
    "في «اخضوضر» تكرّرت الضاد وهي عين الفعل وفصلت الواو بين الضادين."
  ],
  "f1-66/0": [
    "مقتضى المقام",
    "في حال الخطر يحقّق اختصار التحذير في «انتبه» سرعة التنبيه."
  ],
  "f1-66/1": [
    "سعة مفهوم البلاغة",
    "يعدّ ابن المقفّع السكوت والاستماع من البلاغة، فقد يكون حسن تلقّي الكلام أبلغ من الرد عليه."
  ],
  "f1-68/0": [
    "العلاقة بين المعنى والتركيب",
    "تُفهم عناية الجرجاني بالمعاني من أثر ترتيب الكلام في الدلالة، وهذا تفسير تؤيّده أمثلة التقديم."
  ],
  "f1-70/0": [
    "تغيّر الإسناد",
    "رفع الصبيُّ القرشَ فكان القرش مفعولًا به، ثم أُسند إليه فعل الجواب فصار فاعلًا."
  ],
  "f1-70/1": [
    "عمل الناسخ",
    "دخلت «كان» على الجملة الاسمية فنُصب خبرها «غافلًا» وبقي اسمها مرفوعًا."
  ],
  "f1-70/2": [
    "الإسناد بعد البناء للمجهول",
    "الفعل «نُقِشَ» هو المسند ويُسند بعد البناء للمجهول إلى نائب الفاعل."
  ],
  "f1-77/0": [
    "الرتبة المحفوظة",
    "تقدّمت «طفلة» على «صغيرة» لأن النعت تابع يجيء بعد الموصوف."
  ],
  "f1-77/1": [
    "موضع الخبر",
    "شبه الجملة «عليها» في موضع الخبر المقدّم، والمبتدأ «تمريضُ» متأخّر عنه."
  ],
  "f1-77/2": [
    "أثر التأخير",
    "بذكر العدد وتأخير بيان المعدود إلى العجز يتشوّق السامع لمعرفة ما يليه."
  ],
  "f1-86/0": [
    "الإنشاء الطلبي",
    "يُنشئ المتكلم بطلب «سامِحْني» رغبة في حصول المسامحة دون الإخبار بوقوعها."
  ],
  "f1-86/1": [
    "أسلوبا الخطاب",
    "يطلب الاستفهام تعيين الحال ويطلب النداء إقبال المخاطب، فهما من الإنشاء الطلبي."
  ],
  "f1-93/0": [
    "مراعاة المخاطب",
    "يناسب المتردّد أن يُقوّى له الخبر بمؤكّد مثل «إنّ»."
  ],
  "f1-93/1": [
    "لازم الفائدة",
    "حين يخبر المتكلّم الفائز بما يعرفه أصلًا، قد يفيده أنّ المتكلّم أيضًا يعلم بالنتيجة."
  ],
  "f1-93/2": [
    "غرض الخبر",
    "مقابلة موتها سرورًا بموته غمًّا تبرز الحسرة التي يحملها الخبر."
  ],
  "f1-106/0": [
    "المنطوق في الوزن",
    "يُكتب التنوين عند الوصل نونًا ساكنة في الكتابة العروضية لأن الميزان يتبع النطق."
  ],
  "f1-106/1": [
    "بنية السبب",
    "يتتابع المتحرّكان في «لَكَ» فيتكوّن سبب ثقيل، بخلاف «كَمْ» المنتهية بساكن."
  ],
  "f1-106/2": [
    "حدود البيت",
    "تُسمّى آخر تفعيلة في العجز الضرب، وتقابلها العَروض في نهاية الصدر."
  ],
  "f1-110/0": [
    "بناء شطر الوافر",
    "في نموذج الوافر التامّ تنتهي كلّ مجموعة من ثلاث تفعيلات بفعولن بعد تفعيلتَي مفاعلتن."
  ],
  "f1-110/1": [
    "موضع العصب",
    "يسكّن العَصْب اللام، وهي الخامس المتحرّك في مُفَاعَلَتُنْ، دون إسقاط تفعيلة."
  ],
  "f1-115/0": [
    "عدد التفعيلات",
    "بقاء تفعيلتين في كل شطر من المثال الثالث هو علامة الجزء، بخلاف تغيّر آخر تفعيلة فقط."
  ],
  "f1-115/1": [
    "تغيّر الرمل",
    "بحذف الألف، وهي الثاني الساكن من فاعلاتن، تنتقل التفعيلة إلى فَعِلاتن."
  ],
  "f2-124/0": [
    "حكم الاستثناء",
    "ذُكرت الوحوش وجاء الكلام مثبتًا، فكان الاستثناء تامًّا موجبًا ونُصب «ثعلبًا»."
  ],
  "f2-124/1": [
    "تعيين الوظيفة",
    "يظهر الفاعل في التقدير «تخلّف ثعلبٌ»، فالحصر لم يغيّر وظيفة الاسم في الجملة المفرّغة."
  ],
  "f2-124/2": [
    "تقدير الحركة",
    "تُقدّر الحركة على ألف «سوى» للتعذّر، ويُعرف موقعها من عمل ما قبلها."
  ],
  "f2-134/0": [
    "نوع المطلوب",
    "تطلب «هل» التصديق بنسبة أو نفيها، فيكون الجواب بنعم أو لا في السؤال المثبت."
  ],
  "f2-134/1": [
    "الاستدلال بالجواب",
    "وقع «الطبُّ» خبرًا في الجواب «صناعتي الطبُّ»، فتكون «ما» التي سألنا بها عنه في محل رفع خبر مقدّم."
  ],
  "f2-146/0": [
    "طرفا النداء",
    "ينادي الراوي إبراهيم، فالراوي هو المتكلّم وإبراهيم هو المنادى و«يا» أداة النداء."
  ],
  "f2-146/1": [
    "تعيين المنادى",
    "قصد المتكلم أمًّا بعينها فبنى المنادى المفرد في «يا أمُّ» على الضم في محل نصب."
  ],
  "f2-155/0": [
    "عمل حرف القسم",
    "الباء حرف قسم وجرّ، فتجرّ الاسم الذي يُقسَم به."
  ],
  "f2-155/1": [
    "توكيد الجواب",
    "اقتران الماضي المثبت باللام و«قد» في الشاهد يؤكّد وقوع الفعل المقسَم عليه."
  ],
  "f2-165/0": [
    "معنى الأداة وعملها",
    "تربط «متى» تحقق الجواب بزمن وقوع الشرط، وهي تجزم فعلين في المثال."
  ],
  "f2-165/1": [
    "علامة الجزم",
    "أصل «يسعَ» يسعى، فحُذفت الألف للجزم وبقيت الفتحة قبلها."
  ],
  "f2-176/0": [
    "أصل التاء",
    "الواو فاء الفعل في أصل «اتّقى»، أُبدلت تاءً وأُدغمت في تاء الافتعال."
  ],
  "f2-176/1": [
    "أثر الصاد",
    "مجيء تاء الافتعال بعد الصاد في «اصطبر» أدّى إلى إبدالها طاءً."
  ],
  "f2-181/0": [
    "سبب القلب",
    "أصل «قال» قَوَلَ، فتحرّكت الواو وانفتح ما قبلها فقُلِبت ألفًا."
  ],
  "f2-181/1": [
    "ردّ المحذوف",
    "تظهر الياء في «يبيع» فتدلّ على عين الفعل التي حُذفت من الأمر «بِعْ»."
  ],
  "f2-188/0": [
    "أصل الشدّة",
    "في «ضَلَّ» اجتمعت لامان متماثلتان فأُدغمتا، وتظهران مستقلّتين في «ضَلَلْتُ»."
  ],
  "f2-188/1": [
    "الابتداء بعد الإدغام",
    "في «رُدَّ» تحرّكت الراء فاستُغني عن همزة الوصل اللازمة للبدء بالراء الساكنة في «اُرْدُدْ»."
  ],
  "f2-198/0": [
    "قصد النهي",
    "يطلب المعرّي الكفّ عن الظلم، ولذلك لا يُحكم على النهي بالصدق أو الكذب."
  ],
  "f2-198/1": [
    "وجه الطلب",
    "التمنّي طلب ما يُحبّ حصوله، فيندرج ضمن الإنشاء الطلبي في تصنيف كتاب الطالب."
  ],
  "f2-200/0": [
    "صيغة الأمر",
    "تفيد «عليكَ» طلب اللزوم في المثال، فهي اسم فعل أمر بمعنى «الزمْ»."
  ],
  "f2-200/1": [
    "الحركة العارضة",
    "كُسرت الراء عند الوصل دفعًا لالتقاء الساكنين، ويظل الفعل مجزومًا بالسكون."
  ],
  "f2-212/0": [
    "مطلوب الاستفهام",
    "تطلب «كم» عدد السنين، أمّا قول الصبي إنه لا يدري فيكشف جهله بالعدد."
  ],
  "f2-212/1": [
    "غرض السؤال",
    "علم المعلّم بإحسان تلميذه ورغبته في سماع اعترافه قرينتان على التقرير."
  ],
  "f2-223/0": [
    "التمهيد للطلب",
    "مهّد الأخطل لطلب الشفاعة بالثناء على إسحاق ليستميله إلى مساعدته."
  ],
  "f2-223/1": [
    "دلالة النداء",
    "تصوير المخاطَب فلذةً من كبد المنادي يوحي بشدّة قربه منه فيفيد النداء التحبّب."
  ],
  "f2-232/0": [
    "الصورة والقصد",
    "جاء الكلام على صورة فعل ماضٍ، غير أن المتكلّم أراد الدعاء بالرحمة."
  ],
  "f2-236/0": [
    "تعليم الخليل",
    "ذكر حمزة الأصفهاني تعليم الخليل سيبويه من آداب العربية ضمن ثلاثة أعمال، فظهرت صلته بنقل العلم."
  ],
  "f2-236/1": [
    "صوت الراوي",
    "تفسير المصير بربط رجحان العقل بالزهد تعقيب من الراوي، فيتميّز عن كلام المتحاورين."
  ],
  "f2-239/0": [
    "مقاطع التفعيلة",
    "توالي مقطعين طويلين ثم قصير فطويل في «جِئْ، نا، هُ، وَشْ» يحقّق وزن مستفعلن."
  ],
  "f2-239/1": [
    "عدد التفعيلات",
    "يقوم مشطور الرجز على ثلاث تفعيلات، أي مقدار شطر من التام ذي التفعيلات الست."
  ],
  "f2-246/0": [
    "بداية الهزج",
    "«أَ» مقطع قصير و«يا» طويل، ثم يأتي طويلان في «وا، هَنْ» فيكتمل إيقاع مفاعيلن."
  ],
  "f2-246/1": [
    "التكافؤ الوزني",
    "بعد حذف السبب الأخير يبقى «مفاعي» وهو يساوي فعولن في ترتيب المتحرّكات والسواكن."
  ],
  "f2-251/0": [
    "مراعاة المقام",
    "ترك إسماعيل للخليفة اختيار الإيجاز أو الإطالة قبل تفصيل حاجته مراعاةً لمقام المخاطب."
  ],
  "f2-251/1": [
    "علامة الجرّ",
    "«المؤمنين» مضاف إليه بعد «أمير» وعلامة جرّه الياء لأنه جمع مذكّر سالم."
  ],
  "f2-251/2": [
    "وظيفة الهمزة",
    "همزة «أَوْجَزَ» من صيغة أفعل، وهمزة «أُوجِزُ» حرف مضارعة يدلّ على المتكلّم."
  ],
  "f2-251/3": [
    "أثر الوصل في الوزن",
    "عند وصل «قصّةٍ» بما بعدها تظهر نون التنوين ساكنة في التقطيع فيُحسب صوتها."
  ]
}
const reviewedItems = {
  "m1-12/1/2/1": {
    "a": "يبقى «يا أعدل الناس»، فيسمع الأمير ثناءً مطلقًا في النداء. ويعيد الاستثناء إلى الثناء عتابًا يطالبه بإنصاف الشاعر.",
    "mark": "إبقاء النداء بعد حذف الاستثناء/تفسير تحوّله إلى ثناء مطلق عند عزله عن بقية البيت",
    "alt": "يكفي ذكر النداء المختصر مع وصف دلالته قبل استئناف بقية البيت."
  },
  "m1-24/0/0/0": {
    "q": "أيّ الناقدين علّل ذيوع شعر المتنبّي بأنّ الباحث عن معنى في نفسه يجد غالبًا بيتًا يعبّر عنه؟",
    "mark": "تسمية شكيب أرسلان",
    "alt": "يُقبل «أرسلان» أو «الأمير شكيب»."
  },
  "m1-28/2/1/0": {
    "a": "جارى الأندلسيون أهل المشرق في أساليب الإنشاء وصنوف التعبير، واتبعوهم في نظام الدواوين.",
    "mark": "بيان وجه صحيح لاتباع كتّاب المشرق",
    "alt": "يكفي ذكر محاكاة أساليب الرسائل أو نظام الدواوين أو استيزار الكتّاب والشعراء."
  },
  "m1-63/1/2/0": {
    "q": "قدّم حجّة تدافع عن تكرار الراوي واستدلّ بملمح من بناء المقامات.",
    "a": "يثبّت الراوي منظورًا مألوفًا يساعدنا على مقارنة الحيل. ففي مقامات الهمذاني يظلّ عيسى بن هشام راويًا، ويتنوّع ظهور أبي الفتح بين خطيب ومشعوذ.",
    "mark": "بيان فائدة فنية لتكرار الراوي/تأييدها بملمح من بناء المقامات",
    "alt": "يُقبل الاستدلال بثبات هلال في مقامات البرواني وتغيّر أدوار أبي الهيثم إذا بُيّنت فائدة ذلك للمقارنة."
  },
  "m1-65/0/0/2/v2": {
    "q": "اقرأ الفقرة وحدها ثم احكم على الدعوى الآتية. «دلّت المقامة على الكلام الملقى قبل أن تدلّ على موضع الاجتماع»"
  },
  "m1-86/0/2/1": {
    "a": "لم يقتصر الجاحظ على نقد واحد ممّن أفاد منهم، بل راجع رأي أرسطو ورأي النظّام، فتكرّر الدليل على استقلال حكمه.",
    "mark": "تفسير كيف يقوّي تعدّد الأمثلة دلالة الاستقلال مع الإفادة من أصحابها",
    "alt": "تُقبل صياغة تجمع أخذه عنهما بقدرته على مخالفتهما دون اشتراط تحديد صلته الشخصية بأيّ منهما."
  },
  "m1-89/0/2/0": {
    "mark": "بيان دعوة الشرع إلى الاعتبار/ربط استخراج المجهول من المعلوم بضرورة معرفة القياس",
    "alt": "يُقبل البدء بالدعوة إلى النظر ثم بيان حاجته إلى تعلّم طرق الاستدلال الصحيح.",
    "a": "يدعو الشرع إلى النظر والاعتبار في الموجودات، والاعتبار استخراج المجهول من المعلوم بالقياس، فتقتضي هذه الدعوة معرفة القياس."
  },
  "m1-89/1/2/0": {
    "mark": "تحديد وجه الشبه بين أدوات النظر وآلات العمل/بيان أثر التشبيه في تبرير تعلّم الأدوات قبل استعمالها",
    "alt": "يُقبل بيان كيف يقرّب إعداد أداة محسوسة معنى الاستعداد للنظر بمعرفة القياس."
  },
  "m1-100/0/1/0": {
    "a": "يلوم الشاعر نفسه ويقرّعها على تماديها في الطمع.",
    "mark": "تعيين لوم النفس أو تقريعها على الطمع",
    "alt": "يُقبل العتاب أو إنكار التمادي في الطمع بالمعنى نفسه."
  },
  "m1-100/0/2/1": {
    "q": "صف كيف تنطق سؤال المطلع بنبرة عتاب ثم بنبرة استعلام عن الوقت. أيّهما ترجّح؟ ولماذا؟",
    "a": "أشدّد على «حتى متى» في العتاب، وألقي السؤال بهدوء كمن ينتظر تحديد موعد في الاستعلام. أرجّح العتاب لأن الشاعر يقابل الطمع بالكفاف.",
    "mark": "وصف الفرق بين أداء العتاب وأداء الاستعلام/ترجيح العتاب بقرينة من السياق",
    "alt": "تُقبل طريقة نطق أخرى تميّز المقصدين مع قرينة كاستحسان الصبر والقناعة."
  },
  "m1-100/3/1/0": {
    "a": "فرّقتهم الأهواء والبدع، وشتّت حبّ الدنيا جماعتهم.",
    "mark": "ذكر سبب صريح لتفرّق الجماعة في الخاتمة",
    "alt": "يكفي اتّباع الأهواء أو البدع أو حبّ الدنيا، ويُقبل الجمع بينها."
  },
  "m1-100/3/2/1": {
    "q": "اقترح عنوانًا للبيتين الأخيرين يبرز انتقال الشاعر من الحديث عن نفسه إلى الحديث عن الجماعة، وعلّله.",
    "a": "«من طمع الفرد إلى انقسام الجماعة» لأن الشاعر يبدأ بعتاب نفسه على الطمع ويختم بوصف ما أحدثته الأهواء من تفرّق الناس.",
    "mark": "عنوان يُظهر الانتقال من الفرد إلى الجماعة/تعليل يناسب المطلع والخاتمة",
    "alt": "يُقبل ربط محاسبة النفس بتشخيص أثر حبّ الدنيا في المجتمع."
  },
  "m1-100/3/2/2/v2/r6": {
    "a": "أوّلًا «الترف» في سياق الزهد، فالتمهيد يصوّر تجاور الترف والحرمان في المجتمع العباسي. ثم «اجتماع الناس» في خاتمة القصيدة، إذ يصف الشاعر كيف مزّقت الأهواء وحدتهم.",
    "mark": "تقديم الترف مع ربطه ببيئة الزهد/إتباعه باجتماع الناس وتفسير تفرّقهم في الخاتمة",
    "alt": "تُقبل الإشارة إلى موضع التمهيد ثم البيتين الأخيرين مع توزيع اللفظين وشرح صلتهما دون أرقام الصفحات."
  },
  "m1-115/3/0/0": {
    "a": "دعا بالسقيا، وبكفّ أيدي المفسدين، وعودة الخيرات. يكفي واحد منها.",
    "mark": "ذكر دعاء واحد صحيح للقيروان",
    "alt": "يُقبل طلب المطر أو الخصب أو الحماية والأمن."
  },
  "m1-115/3/2/2/v2": {
    "a": "أوّلًا «المدينة المنكوبة» في سياق الرثاء، ويُمثّل لها ابن الرومي في رثاء البصرة. ثم «تربتها» في دعاء الحصري للقيروان، إذ يشبّهها بالمسك إظهارًا لقيمتها في نفسه.",
    "mark": "تقديم المدينة المنكوبة وربطها برثاء البلدان/إتباعها بتربة القيروان وربطها بصورة المسك",
    "alt": "تُقبل الإشارة إلى تمهيد الرثاء قبل خاتمة الحصري مع تفسير كل لفظ في موضعه."
  },
  "m1-120/1/1/1/v2/r4": {
    "a": "يحضر الغريب بجسده ويغيب أثره عن الناس. ثم يشفق عليه التوحيدي بقوله «يا رحمتا للغريب» ويعدّد ما طال من سفره وبلائه.",
    "alt": "تُقبل الإشارة إلى الترحّم أو وصف طول بلائه دون اشتراط نقل العبارة."
  },
  "m1-126/1/2/1": {
    "q": "وازن بين تحطيم القنديل وانقطاع كلام إسماعيل من حيث أثرهما في الصراع.",
    "a": "صعّد إسماعيل المواجهة حين ضرب القنديل بعصاه، ثم عجز عن إتمام كلامه مع هجوم الجموع، فضاعت فرصة شرح موقفه.",
    "mark": "بيان أثر تحطيم القنديل في تصعيد الصراع/تفسير أثر انقطاع الكلام في تعذّر الإقناع",
    "alt": "تُقبل مقابلة اندفاع الفعل بالعجز عن إيصال الحجة، مع تمييز القنديل من زجاجة الأم."
  },
  "m1-138/0/2/1": {
    "mark": "افتتاحية تسرد حدثًا من تجربة المناظرة/افتتاحية تطرح قضية جدوى المناظرة للنقاش",
    "alt": "تُقبل بداية سردية تصوّر لحظة من الحدث، وقضية مطروحة في صيغة سؤال أو رأي قابل للمناقشة."
  },
  "m1-138/1/2/1": {
    "q": "كيف تعيد تنظيم فقرة تبدأ بحلّ لمشكلة ثم تقفز إلى مشكلة أخرى دون تفسير؟",
    "mark": "ربط الحل بالمشكلة الأولى/معالجة الانتقال إلى المشكلة الأخرى",
    "alt": "يُقبل نقل المشكلة الأخرى إلى فقرة مستقلة مع رابط، أو حذفها إن لم تتصل بالموضوع."
  },
  "m1-143/0/2/1": {
    "mark": "بيان بلوغ الربع مع فقد النتيجة/اقتراح استعادة النتيجة مع الحفاظ على الإيجاز",
    "alt": "يُقبل دمج النتيجة بمقدّماتها وحذف تكرار أو تفصيل غير أساسي."
  },
  "m1-143/1/2/1": {
    "mark": "تحديد غياب إسهام المتنبي في التجديد/إكمال الخلاصة بعبارة موجزة تجمع التمثّل والإضافة",
    "alt": "تكفي إضافة نحو «وزاد على ما أخذ» بعد تعيين النقص في الخلاصة المقترحة."
  },
  "m1-146/1/0/2/v2": {
    "q": "اقرأ الفقرة وحدها ثم احكم على الدعوى الآتية. «تُبقي الخلاصة موقف الكاتب ولا تُقحم رأي الملخِّص»"
  },
  "m1-150/0/0/0": {
    "a": "الملاحظة وتسجيل ما يُشاهَد.",
    "mark": "ذكر وسيلة مناسبة لجمع المعلومات",
    "alt": "تُقبل المقابلة أو الاستبانة أو غيرهما من وسائل جمع البيانات الملائمة للتحقيق."
  },
  "m1-150/1/2/1": {
    "q": "قال طالب إن المساء يتّسع لهواياته، وقال آخر إن الواجبات تستغرق مساءه. صغ مدخلًا لتحقيق يراعي حدود هاتين الشهادتين.",
    "a": "يرى أحد الطالبين أنّ المساء يتّسع لهواياته، ويجد الآخر أنّ الواجبات تستأثر به. فكيف يختلف توزيع الوقت بينهما؟",
    "mark": "إبراز الاختلاف بين الشهادتين/حصر الحكم في نطاقهما دون تعميم",
    "alt": "تُقبل مقدّمة موجزة أو استفهامية تلتزم بما قاله الطالبان."
  },
  "m1-153/1/2/0": {
    "mark": "بيان كيفية اختبار تمييز صوتي الشخصيتين/تحديد معيار لمقارنة جودة الأداء",
    "alt": "تُقبل مقارنة وضوح تبدّل الدور مع ملاءمة الوقف أو النبرة لمقصد كل متكلم."
  },
  "m1-153/1/2/1": {
    "q": "صف نبرة سؤال ليلى عن الدموع إذا صدر عن استغراب ثم عن عتاب. أيهما ترجّح في ضوء ردّ قيس؟",
    "a": "أُظهر الدهشة عند سؤالها «أمن فرح» في الاستغراب، وأشدّد على الدمع بنبرة لوم في العتاب. أرجّح الاستغراب، فقيس يفسّر تأثّره بما أصاب ليلى من سقم وذبول.",
    "mark": "وصف فرق مسموع بين نبرتي الاستغراب والعتاب/ترجيح إحداهما بقرينة من جواب قيس",
    "alt": "تُقبل نبرة أخرى في أداء كل مقصد، وترجيح العتاب إن بُيّن وجهه بدليل من الرد."
  },
  "m1-161/0/2/0": {
    "q": "ما الأسلوب التصويري في ابتسام الروض عند ابن زيدون؟ بيّن أثره في المعنى.",
    "mark": "تحديد التشخيص في إسناد الابتسام إلى الروض/ربط الصورة بشعور الشاعر أو ذكرياته",
    "alt": "تُقبل الاستعارة المكنية مع تفسير إحياء الروض لمشهد الأنس الماضي أو إبراز التباين بين الفرح والشوق."
  },
  "m2-16/2/2/1": {
    "a": "يلقي قارئ واحد «أكاد أسمع» في المرتين، ثم تتناوب أصوات على ذكر القرى والمهاجرين وتجتمع عند لازمة «مطر». بذلك نسمع انتقال الإصغاء من الفرد إلى الجماعة.",
    "mark": "اقتراح توزيع واضح للإلقاء بين الأصوات/تعليل الأداء باتساع دائرة الإصغاء أو قرينة أخرى من المقطع",
    "alt": "يُقبل ترديد المجموعة العبارة بعد القارئ إن علّل ذلك ببروز التكرار وتعدّد الأصوات."
  },
  "m2-24/0/2/1": {
    "mark": "اقتراح وصف مكاني يبيّن امتداد الشاطئ/بيان ما غاب من نبض الحياة أو تشخيص المكان",
    "alt": "تُقبل أيّ عبارة تصف شكل الشاطئ أو موقعه وصفًا مجردًا مع بيان ما فقدته الصورة."
  },
  "m2-38/1/2/0": {
    "mark": "تمثيل مرحلة أولى بعمل أو تجربة من روادها/تمثيل مرحلة أخرى بما يدلّ على تطوّر المسرح",
    "alt": "تُقبل مرحلة النضج ممثّلة بدراسة جورج أبيض أصول المسرح مع مثال مناسب للنشأة أو الازدهار."
  },
  "m2-38/2/2/0": {
    "mark": "بناء موقف يجمع ما يُضحك وما يُحزن/توضيح أثر اجتماعهما في المتلقي",
    "alt": "يُقبل مثال آخر إذا أظهر وجهَي الموقف وبيّن أثرهما في المشاهد."
  },
  "m2-52/0/2/1": {
    "a": "«كنتُ أبتسم وأنا أشعر بالخجل، وأدرك اليوم أنني كنت أريد أن أُخفي ارتباكي عنهم».",
    "mark": "التعبير عن شعور الصبي وقت الابتسام/إضافة تفسير الراوي البالغ لهذا السلوك",
    "alt": "يُقبل أي إحساس ممكن مع تفسير لاحق يميّز بين اللحظتين."
  },
  "m2-55/2/0/0": {
    "a": "أخفى حرمانه وضيق عيشه، ومنه اقتصاره على صنف واحد من الطعام في المساء.",
    "mark": "تحديد الحرمان الذي أخفاه عن والديه",
    "alt": "يُقبل وصف ضيق العيش أو الإشارة إلى اقتصاره على صنف واحد مساءً."
  },
  "m2-60/0/2/1": {
    "q": "ما الخطر الذي قد يتفاداه احتفاظ الراوي ببعض المؤونة؟ وما الذي يؤجّل توزيعه بهذا القرار؟",
    "a": "يحتاط لاحتمال تأخّر التزوّد في الطريق، ويؤجّل توزيع ما زاد على حصة الأيام الستة.",
    "mark": "تحديد خطر محتمل يواجهه الاحتياط/تعيين ما أبقاه بعد توزيع حصة الأيام الستة",
    "alt": "يُقبل احتمال طول الطريق. لا يُشترط تقدير كمية الباقي."
  },
  "m2-60/2/2/1": {
    "mark": "اقتراح عنوان يعبّر عن منظور الراوي/اقتراح عنوان ينسب الخبر إلى مصدره ويتحفّظ في الحكم",
    "alt": "تُقبل صياغتان أخريان تميّزان بين تجربة المشارك ونقل المؤرخ لروايته."
  },
  "m2-72/0/2/1": {
    "mark": "بناء مطلع يصوّر جوّ الصمت/توليد فعل يحرّك الحبكة بسبب الصمت",
    "alt": "يُقبل أي مطلع يتيح فيه الصمت سماع ما يستدعي تحرّك الشخصيات أو يدفعها إلى التقصّي."
  },
  "m2-72/1/2/0": {
    "mark": "إظهار بُعد من الشخصية بقرينة وصفية أو سلوكية دون تسميته/إظهار بُعد مختلف بقرينة أخرى دون تسميته",
    "alt": "تُقبل قرينتان جسمية واجتماعية أو نفسية وجسمية أو نفسية واجتماعية."
  },
  "m2-76/0/0/2/v2": {
    "q": "اقرأ الفقرة وحدها ثم احكم على الدعوى الآتية. «نهض أحمد من مجلسه فور سماع النداء باسم محمد»"
  },
  "m2-76/0/1/0": {
    "a": "لأن الرجل يقصد أحمد ويناديه باسم محمد رغم تصريحه بأنه أحمد، ثم يصرّ على أنه أخوه.",
    "mark": "بيان أن الرجل ينادي الراوي باسم غير اسمه",
    "alt": "يُقبل بيان أن أحمد لم يظن أن النداء يعنيه ثم فوجئ بإصرار الرجل على أنه المقصود."
  },
  "m2-76/1/2/0": {
    "a": "لا يظهر أنه اقتنع. ظلّ ينفي الأخوّة، ثم أمسكه الرجل من كتفه وشدّه إلى أعلى وأرغمه على الوقوف والسير معه.",
    "mark": "تمييز الإذعان من الاقتناع/الاستدلال باستمرار النفي أو بإجباره على السير",
    "alt": "تُقبل دلالة الإكراه على غياب الدليل على الاقتناع وإن لم يُذكر الكتف."
  },
  "m2-76/1/2/1": {
    "q": "ما الفرق بين حسم الموقف وإثبات صحّة الادّعاء حين أمسك الرجل أحمد من كتفه؟",
    "mark": "تعيين الإكراه الذي أنهى الجدال/بيان أن القوة لا تثبت الأخوّة"
  },
  "m2-76/2/2/1": {
    "mark": "اقتراح نهاية يقرأ فيها الراوي الجريدة/تفسير أثر بقاء قدرته على القراءة في دلالة الفقد",
    "alt": "يُقبل أن يظل فقد الاسم أو العمل صادمًا مع بيان ما بقي للراوي من صلة بحياته السابقة."
  },
  "m2-82/0/0/0": {
    "q": "اذكر شيئًا واحدًا مما يلتقطه الطفلان من بقايا السوق في ص٨٢.",
    "a": "رأس ملفوف ممزّق أو حزمة بصل، وربّما تفّاحة.",
    "mark": "تسمية شيء واحد ممّا يلتقطانه في هذا المشهد",
    "alt": "يكفي ذكر الملفوف أو البصل أو التفاح. لا يُشترط جمع الأصناف الثلاثة."
  },
  "m2-88/0/2/1": {
    "q": "انتهت حكاية بوضع رجل هديّة عند الباب وانصرافه. غيّر الخاتمة لتكشف دافعًا خفيًّا للواهب.",
    "mark": "بناء خاتمة بديلة تتضمن فعلًا كاشفًا/إظهار الدافع الخفي للواهب من خلال الفعل",
    "alt": "يُقبل أن يعود الرجل لمحو اسمه إذا دلّ ذلك على رغبته في إخفاء فضله."
  },
  "m2-100/0/2/1": {
    "mark": "إعادة وصف تمايل الإبل بلسان من يخشى التأخر/بيان أثر القلق في إدراك الزمن",
    "alt": "تُقبل صورة البطء أو تسارع الدقائق إذا فسّر الطالب صلتها بخوفه من فوات الموعد."
  },
  "m2-100/1/2/0": {
    "a": "ضرب الرمل وجهه وجرحه واختلّ توازن الإبل، ومع ذلك فرح سرًّا لأنه أضاف تجربة العاصفة الرهيبة إلى تجاربه.",
    "mark": "تحديد مظهر من مظاهر الخطر/بيان سبب فرح الرحالة رغم الخطر",
    "alt": "تُقبل الإشارة إلى انحراف الطريق أو تعثّر الإبل مع تعليل سروره بخبرة جديدة."
  },
  "m2-121/0/0/2/v2": {
    "q": "اقرأ الفقرة وحدها ثم احكم على الدعوى الآتية. «لا تستطيع الأسرة إشراك الشاب في اختيار الرحلة»"
  },
  "m2-121/0/2/0": {
    "mark": "تصميم نشاط مدرسي يجمع الاكتشاف والعمل المشترك/تحديد مؤشر يمكن رصده للحكم على النجاح",
    "alt": "تُقبل مشاركة كلّ عضو في إنتاج جماعي وشرحه ما اكتشفه، أو أي مؤشر مماثل يتصل بالهدف."
  },
  "m2-121/1/2/1": {
    "mark": "بيان حدود الاستدلال بالحضور وحده/اقتراح قرينة أدقّ على اكتشاف الميل",
    "alt": "يُقبل الاستمرار طوعًا في نوع مختار من التصوير مع تفسير سبب الاختيار."
  },
  "m2-124/1/0/0": {
    "q": "ما الشرطان اللذان تتطلّبهما الثقافة في رأي المنتقدين؟",
    "mark": "تعيين الاختيار/تعيين المجهود الذهني",
    "alt": "تُقبل عبارتا الانتقاء وبذل الجهد في الفهم، بأي ترتيب."
  },
  "m2-130/0/0/0": {
    "q": "ما أول ما تختاره عند إعداد البحث في نشاط الكتاب ص١٣١؟",
    "a": "أختار موضوعًا أدبيًّا أو شخصية أدبية من كتاب المؤنس.",
    "mark": "تحديد موضوع البحث أو الشخصية الأدبية محلّ الدراسة",
    "alt": "يكفي اختيار موضوع مناسب مثل مسرح شوقي، ولا يُشترط صياغة سؤال مستقل."
  },
  "m2-130/1/2/1": {
    "mark": "اقتراح حلّ يحقّق الاتساق بين المقدمة والمتن/اقتراح حلّ ثانٍ مختلف يحقّق الاتساق نفسه",
    "alt": "يُقبل مثلًا توسيع المتن بما يفي بالوعد أو تضييق نطاق الوعد بما يطابق المتن."
  },
  "m2-132/1/0/0": {
    "q": "ما العنصران اللذان تتضمنهما مقدمة الحوار الصحفي؟",
    "mark": "التعريف بالضيف/تقديم موضوع الحوار",
    "alt": "يكفي تعريف مختصر بالضيف وتحديد قضية اللقاء، ولا تُشترط سيرة كاملة."
  },
  "m2-132/1/2/0": {
    "mark": "اختيار عنوان يذكر مريم ويعبّر عن موضوع الأمثال/صياغة تمهيد يعرّف بالمترجمة وما سيتناوله الحوار",
    "alt": "يُقبل مثلًا «مريم ورحلة المثل بين لغتين» مع تعريف موجز بعملها وموضوع اللقاء."
  },
  "m2-138/0/2/0": {
    "mark": "ذكر شاهد قرآني وتوضيح صلته بالنظر أو العلم/إيراد مثال تاريخي محدّد وبيان وجه التفكير فيه",
    "alt": "إحالتا آل عمران وابن الهيثم مثالان إثرائيان خارج هذه الصفحات. يُقبل ربط التأمّل في تنوّع ألوان الثمرات وذكر العلماء في فاطر ٢٧–٢٨ (المؤنس ف١ ص٧٦) باهتمام ابن سينا بخصائص اللُّبان (المؤنس ف٢ ص١١٩) نموذجًا للنظر في النبات.",
    "q": "اقترح شاهدًا قرآنيًّا وآخر من التاريخ الإسلامي وبيّن صلة كلٍّ منهما بمنزلة العقل في الإسلام."
  },
  "m2-138/0/2/1": {
    "alt": "مثال ابن الهيثم إثراء خارج الدرس. يَصلح أن يبيّن الطالب أن ذكر اسم ابن سينا وحده لا يكشف ممارسة التفكير، ويفسّر اهتمامه بخصائص اللُّبان ص١١٩ بوصفه مثالًا للنظر في النبات."
  },
  "m2-140/0/2/0": {
    "q": "قال متحدث في الحوار إن إمكان تنفيذ أمر يكفي للحكم بجوازه. صُغ سؤالًا يكشف فجوة الاستدلال.",
    "a": "ما الدليل على أن قدرتنا على تنفيذ أمر تعني أنه جائز؟",
    "mark": "صياغة سؤال يكشف الحاجة إلى دليل يصل الإمكان بالجواز",
    "alt": "يُقبل سؤال يختبر كفاية المعيار أو يطلب مبرّر الانتقال من القدرة إلى الجواز. لا يُطلب جواب عن السؤال."
  },
  "m2-144/0/2/1": {
    "mark": "إثبات إقامة المعرض في المقترحات/حصر القرار في دراسة التكلفة دون اعتماد إقامة المعرض",
    "alt": "تُقبل صياغة محضر موجزة تبيّن أن الموافقة على الدراسة وحدها."
  },
  "m2-146/0/2/1": {
    "mark": "بيان منفعة محدّدة للموارد البحرية/ربط دوام المنفعة بمسؤولية الأجيال عن صونها",
    "alt": "تُقبل حجة تربط موردًا بحريًّا بالعمل وبنقله إلى الأجيال التالية على وجه يضمن استمراره."
  },
  "m2-146/0/2/2/v2": {
    "a": "حين يتعلّم فتى عُماني بناء هيكل سفينة على يد صانع متمرّس، يكتسب مهارة يمكنه تعليمها لمن بعده، فيحفظ انتقال الخبرة الحرفة من الاندثار.",
    "mark": "توظيف مشهد تعلّم الفتى صناعة السفن/تفسير قيمة نقل المهارة في إبقاء الحرفة أو خدمة المجتمع",
    "alt": "يُقبل بيان أثر نقل الخبرة في تأهيل صنّاع جدد أو توفير عمل أو استمرار خدمة البحارة."
  },
  "f1-23/1/0/0": {
    "q": "ما المحذَّر منه بعد «التواصلَ والتباذلَ» مباشرةً في وصيّة ص٢٣؟"
  },
  "f1-23/1/2/1": {
    "mark": "تحذير صحيح من التقاطع باستعمال «من»/بيان جرّ «التقاطع» بمن"
  },
  "f1-33/0/2/0": {
    "mark": "بناء جملة مدح فاعلها مضاف إلى معرّف بأل/إعراب الفاعل مرفوعًا وبيان الإضافة"
  },
  "f1-33/0/2/2/v2": {
    "mark": "إعراب «الصدقُ» مخصوصًا بالمدح مرفوعًا على أحد وجهي الكتاب/تعيين «الخُلُقُ» فاعلًا لنعم لنفي فاعلية الصدق",
    "alt": "يُقبل مبتدأ مؤخر أو خبر لمبتدأ محذوف وفق هامش ص٣٧، مع بيان أن «الخُلُقُ» فاعل «نِعمَ»."
  },
  "f1-33/1/0/0": {
    "q": "أيّ التعبيرين يفيد الذمّ، «حبّذا» أم «لا حبّذا»؟"
  },
  "f1-41/0/2/1": {
    "mark": "تحويل «الهاشميين» إلى الخبر المرفوع «الهاشميّون»/بيان غياب خبر الإصابة بعد الاقتصار على النسب"
  },
  "f1-48/1/1/0": {
    "q": "اشتقّ من «س ب ق» فعلًا مزيدًا بحرف واحد يدلّ على المشاركة."
  },
  "f1-53/0/2/2/v2": {
    "a": "«تناوم» على تفاعل، يدل هنا على التظاهر بالنوم لقرينة «لم ينم». لا يذكر السياق طرفًا آخر يبادل الحارس فعلًا، فلا قرينة على المشاركة.",
    "mark": "تعيين دلالة التظاهر وقرينتها/تفسير غياب المشاركة في السياق"
  },
  "f1-57/0/2/1": {
    "mark": "توظيف استفعل في طلب/إتباعه بفعل على استفعل يفيد تقويم الرأي"
  },
  "f1-57/1/2/1": {
    "mark": "تعيين التاء علامة تأنيث لا زيادة صرفية في بنية الفعل/اختبار الحذف بمثال مذكر يبقى فيه وزن افعالّ"
  },
  "f1-66/1/0/0/r4": {
    "alt": "تُقبل الإشارة أو السكوت أو الاستماع، ولا يُشترط الجمع بينها."
  },
  "f1-68/0/1/0": {
    "alt": "يُطلب عنوان دلائل الإعجاز، أمّا المفتاح فكتاب السكاكي."
  },
  "f1-70/0/2/2/v2": {
    "mark": "تحويل العبارة إلى جملة فعلية صحيحة/بيان بقاء الطفل مسندًا إليه"
  },
  "f1-70/1/0/0": {
    "q": "ما اسم «كان» في «كان الطفل غافلًا»؟"
  },
  "f1-70/2/2/1": {
    "a": "نَقَشَ النقّاشُ اسمَ بلادِك. صار «اسمَ» مفعولًا به منصوبًا بعدما كان نائب فاعل مرفوعًا.",
    "mark": "إسناد الفعل المعلوم إلى النقّاش/ضبط «اسمَ» بالفتحة بعد تحوّله إلى مفعول به"
  },
  "f1-70/2/2/2/v2": {
    "mark": "بناء «كُتِبَ اسمُه» للمجهول/تعيين «كُتِبَ» مسندًا و«اسمُه» مسندًا إليه"
  },
  "f1-77/1/2/2/v2": {
    "mark": "البدء بتمريض الأم مع بقاء الخبر عليها/تحديد خفوت إبراز الشخص المكلَّف"
  },
  "f1-77/2/2/2/v2": {
    "mark": "افتتاحية تبادر بإعلان النجاح/افتتاحية تؤخر إعلان النجاح لإثارة الترقب"
  },
  "f1-86/0/2/2/v2": {
    "q": "هل يصحّ تكذيب «سامِحْني» لأنّ السامع رفض؟ حوّلها إلى خبر يمكن تكذيبه.",
    "a": "الرفض لا يكذّب الطلب. أما «سامَحَني صديقي أمسِ» فخبر يُمتحن بمطابقته للواقع.",
    "mark": "نفي التكذيب عن الطلب/صياغة خبر قابل للتصديق أو التكذيب عن المسامحة"
  },
  "f1-86/1/0/0": {
    "a": "«عيدُ» في «يا عيدُ». المقصود هو العيد.",
    "alt": "يُقبل «عيد» أو «العيد» لتعيين المخاطَب دون اشتراط ضبط أو إعراب."
  },
  "f1-93/0/0/0": {
    "q": "أيّ الأخبار يخلو من التوكيد، «واللهِ لقد وصلَ المسافرُ» أم «وصل المسافرُ» أم «إنّ المسافرَ وصلَ»؟"
  },
  "f1-93/1/0/0": {
    "q": "أعلنتُ الفوز لغائب لم تبلغه النتيجة، ثم أخبرتُ الفائز بعد تسلّمه الجائزة. مَن عرف نتيجة المسابقة من كلامي؟"
  },
  "f1-93/1/2/0": {
    "mark": "تحديد غرض سياقي مناسب كالفرح/تعيين نبرة التهلّل قرينةً عليه"
  },
  "f1-106/1/2/2/v2": {
    "mark": "تمييز «قدْ» سببًا خفيفًا و«بكَ» سببًا ثقيلًا/تصنيف «أجلْ» وتدًا مجموعًا",
    "alt": "يُقبل توضيح النوع بترتيب الحركة والسكون متى عُيّن المقطع المقصود."
  },
  "f1-115/1/2/2/v2": {
    "mark": "تعيين الألف التي تلي الفاء حرفًا ساقطًا/إثبات بقاء اللام في الصورتين"
  },
  "f2-124/0/2/2/v2": {
    "q": "توسعة خارج أمثلة ص١٢٤–١٢٨. حوّل «حضر الزملاءُ إلّا سعيدًا» إلى نفي تامّ، وأظهر الوجهين مع التعليل.",
    "mark": "رفع سعيد على البدلية مع تعليل جوازه في التام المنفي المتصل/نصبه على الاستثناء وبيان وجه النصب"
  },
  "f2-124/1/2/0": {
    "q": "ضع «غير» مكان «إلّا» في «ما عاد الأسدَ إلّا ثعلبٌ» واضبط «غير» وما بعدها.",
    "mark": "رفع غير/جرّ ثعلب"
  },
  "f2-124/2/2/0": {
    "a": "ما ظهر عند الثعلب سوى أرنبٍ. انتقلت «سوى» من المفعول به إلى الفاعل وحركتها مقدّرة، وبقي «أرنبٍ» مجرورًا بالإضافة. ويصحّ «ما ظهر عند الثعلب غيرُ أرنبٍ».",
    "alt": "يُقبل الرفع المقدّر في «سوى» والظاهر في «غيرُ» مع تفسير تغيّر الموقع."
  },
  "f2-124/2/2/1": {
    "mark": "رفع غير/جرّ رسول"
  },
  "f2-134/0/0/2/v2": {
    "rationale": "تنقصنا معلومة عن الحاضرين. لا يُعدّ سكوت الفقرة عن التفصيل نفيًا له."
  },
  "f2-134/0/2/1": {
    "q": "لو أجاب الحارث بنعم عن «أعربيٌّ أنت أم أعجميٌّ؟»، فهل يكفي جوابه؟ علّل.",
    "mark": "الحكم بعدم الكفاية/تفسير الحاجة إلى تعيين أحد البديلين"
  },
  "f2-134/1/2/1": {
    "q": "صُغ سؤالين جوابهما «عالجتُ المريضَ»، أحدهما عن الفاعل والآخر عن المفعول به.",
    "mark": "سؤال صحيح عن الفاعل/سؤال صحيح عن المفعول به"
  },
  "f2-146/1/2/0": {
    "mark": "ضمّ المقصودة/نصب غير المقصودة مع التنوين"
  },
  "f2-146/1/2/2/v2": {
    "mark": "ضمّ «طالبُ» المقصود/فتح «طالبَ» المضاف"
  },
  "f2-155/0/2/0": {
    "mark": "إظهار فعل القسم مع الباء/جرّ لفظ الجلالة بالكسرة"
  },
  "f2-155/0/2/1": {
    "mark": "إبقاء «إنّي ما رأيتُه» بعد استبعاد القسم/تعيين إنّ للتوكيد"
  },
  "f2-155/1/2/1": {
    "mark": "صياغة قسم ينفي التفحص في الماضي/تعيين اللام وقد أداتين محذوفتين"
  },
  "f2-155/1/2/2/v2": {
    "mark": "قسم ينفي الإهمال في الماضي/قسم يثبت الاجتهاد في المستقبل باللام ونون التوكيد"
  },
  "f2-165/0/2/1": {
    "q": "ضع «إنْ» مكان «متى» في وصيّة البحر. ما الذي يتغيّر في المعنى؟",
    "mark": "صياغة الشرط بإن مع بقاء الجزم/بيان غياب التخصيص الزمني"
  },
  "f2-165/1/2/0": {
    "q": "أكمل «إنْ تركبِ البحرَ…» مرّتين. اجعل الجواب طلبًا ثم مضارعًا مجرّدًا مجزومًا."
  },
  "f2-165/1/2/1": {
    "mark": "الربط بالفاء مع السين/حذف السين وجزم المضارع في الجواب"
  },
  "f2-181/1/2/0": {
    "mark": "حذف فاء «وعد» بين الياء المفتوحة والكسرة/حذف عين «يقول» لالتقاء الساكنين"
  },
  "f2-181/1/2/1": {
    "mark": "الاستدلال بوعد على حذف الفاء/الاستدلال بيبيع على حذف العين"
  },
  "f2-188/0/2/0": {
    "q": "لمَ وجب فكّ الإدغام عند إسناد «مدّ» إلى المتكلّم في «مَدَدْتُ»؟"
  },
  "f2-188/1/2/1": {
    "q": "أعد كتابة «اُرْدُدِ الأمانةَ» بالإدغام. ما مصير همزة الوصل في الفعل؟",
    "mark": "إدغام الدالين في «رُدَّ الأمانةَ»/بيان سقوط همزة الوصل من الفعل"
  },
  "f2-198/1/2/1": {
    "mark": "صياغة التعجّب من الوفاء/بيان بقاء الإنشاء غير طلبي"
  },
  "f2-200/0/2/2/v2": {
    "mark": "صياغة طلب للغائب بلام الأمر/تعيين السكون علامة الجزم في «ليبدأْ»"
  },
  "f2-200/1/2/1": {
    "mark": "تعيين لا الناهية عاملاً للجزم وإظهار السكون عند الوقف/تعليل كسرة الوصل بالتخلّص من التقاء الساكنين",
    "q": "قرأتَ «لا تُكْثِرِ الكلامَ» بالكسر، فأنكر زميلك الجزم. بيّن عامل الجزم وفسّر الفرق بين الوقف والوصل.",
    "a": "لا الناهية تجزم المضارع، فنقف «لا تُكْثِرْ». وفي الوصل كُسرت الراء للتخلّص من التقاء الساكنين.",
    "alt": "يُقبل الاستدلال ببقاء السكون وصلًا في «لا تُكْثِرْ كلامًا»، ولا يكفي سكون الوقف وحده لإثبات الجزم."
  },
  "f2-212/0/2/1": {
    "mark": "سؤال تصديق عن عدد مفترض من الكتب/سؤال يطلب تعيين العدد بكم"
  },
  "f2-212/1/1/0": {
    "q": "شاهد المعلّم إتقان تلميذه العمل فأراد أن يسمع منه اعترافًا بما أنجز. ما غرض قوله «ألم تُحسنِ العملَ؟»؟"
  },
  "f2-212/1/2/2/v2": {
    "mark": "سياق يتضمن استنكار الأذى/قرينة تدلّ على علم المتكلم بوقوعه"
  },
  "f2-223/0/2/1": {
    "q": "احذف «يا أبا مالك» من كلام إسحاق في نهاية ص٢٢٣. كيف يتأثّر فهم تحوّل الأدوار؟",
    "a": "يبقى «فقلت له» دليلًا على عودة إسحاق إلى الكلام، وتغيب كنية الأخطل التي توضح أنه صار المخاطَب بعد أن كان المنادِي."
  },
  "f2-223/1/2/2/v2": {
    "mark": "استعمال اسم علم وحده بعد حرف النداء/تعيين خفوت قرينة التحبّب"
  },
  "f2-232/0/1/0": {
    "q": "عبّر عن معنى «هل يستوي المجتهد والمهمل؟» بجملة خبريّة عند قصد نفي المساواة."
  },
  "f2-232/0/2/0": {
    "q": "قارن اتجاه التحوّل في «هل يستوي المجتهد والمهمل؟» عند نفي المساواة بما في «رحم اللهُ فلانًا» حين يُقصد الدعاء."
  },
  "f2-236/1/0/0": {
    "alt": "يُقبل «ابن المقفّع» ولو دون الاسم الأول."
  },
  "f2-239/0/1/0": {
    "q": "ما ترتيب الأسباب والأوتاد في تفعيلة الرجز الأصلية؟"
  },
  "f2-239/1/2/0": {
    "a": "شطر الرجز التام جزء من بيت له شطر آخر، سواء أكان صدرًا أم عجزًا. أمّا المشطور فتستقلّ تفعيلاته الثلاث بيتًا."
  },
  "f2-239/1/2/1": {
    "mark": "زيادة أربع تفعيلات للمنهوك/زيادة ثلاث تفعيلات للمشطور"
  },
  "f2-246/1/2/0": {
    "mark": "تعيين سقوط «لُنْ» في مفاعي/تعيين سقوط النون وحدها في مفاعيلُ"
  },
  "f2-246/1/2/2/v2": {
    "q": "قارن موضع التغيّر في المثال (ب) بموضعيه في المثال (ج) ص٢٤٦–٢٤٧. هل يقتصر التغيّر على آخر الشطر؟",
    "a": "في (ب) تغيّرت الرابعة في نهاية العجز، وفي (ج) تغيّرت الأولى والثالثة في أوّل الشطرين، فيجوز وقوع التغيّر في بداية الشطر أيضًا.",
    "mark": "تعيين الرابعة في نهاية العجز في المثال ب/تعيين الأولى والثالثة في المثال ج والاستدلال بهما على التغيّر في بداية الشطر"
  }
}
const reviewedRefs = {
  "m1-65/1": "ص ٦٦–٦٧ • الراوي والبطل والفضاء",
  "m1-63/0": "ص ٦٣ • صيغ الرواية",
  "m1-32/2": "الأبيات ١٠–١٥ • خاتمة القصيدة",
  "m1-86/0": "ص ٨٦–٨٧ • نقد من تأثّر بهم",
  "m1-89/0": "ص ٨٩ • النظر في الموجودات",
  "m1-100/2": "البيتان ١٤–١٥ • عاقبة العمل",
  "m1-104/1": "ص ١٠٦ • الشاهد الشعري",
  "m1-115/2": "الأبيات ١٠–١٤ • لوعة الغربة",
  "m1-115/3": "الأبيات ١٥–١٧ • الخاتمة",
  "m1-122/0": "الأسطر ١–٨ • مشهد اللقاء",
  "m1-122/2": "الأسطر ٢٩–٤٠ • الوداع",
  "m1-124/0": "ص ١٢٤ • افتتاح المقال",
  "m2-34/0": "ص ٣٤–٣٥ • اسم القرية والأسفار",
  "m2-60/2": "ص ٦١–٦٣ • مشهد الهجوم والحاشية",
  "m2-88/1": "ص ٨٩–٩٠ • مصادر القصة",
  "f1-66/1": "ص ٦٧ • جواب ابن المقفّع",
  "f1-68/0": "ص ٦٨–٦٩ • نشأة علم المعاني",
  "f2-236/1": "ص ٢٣٨ • اللقاء في خاتمة النص",
  "f2-246/1": "ص ٢٤٦–٢٤٧ • المثالان ب وج"
}
const changedRc5=new Set(["m1-12/0/1/2/v2","m1-12/0/2/2/v2","m1-12/1/1/2/v2","m1-12/1/2/1","m1-12/1/2/2/v2","m1-22/0/1/2/v2","m1-22/0/2/2/v2","m1-22/1/1/2/v2","m1-22/1/2/2/v2","m1-24/0/0/0","m1-24/0/1/2/v2","m1-24/0/2/2/v2","m1-24/1/1/2/v2","m1-24/1/2/2/v2","m1-28/0/1/2/v2","m1-28/0/2/2/v2/r6","m1-28/1/1/2/v2","m1-28/1/2/2/v2","m1-28/2/0/1/v2","m1-28/2/0/2/v2","m1-28/2/1/0","m1-28/2/1/2/v2","m1-28/2/2/2/v2","m1-32/0/1/2/v2","m1-32/0/2/2/v2","m1-32/1/1/2/v2","m1-32/1/2/2/v2","m1-32/2/1/2/v2","m1-32/2/2/2/v2","m1-38/0/1/2/v2","m1-42/0/1/2/v2","m1-42/0/2/2/v2","m1-42/1/1/2/v2","m1-42/1/2/2/v2","m1-47/0/1/2/v2","m1-47/0/2/2/v2","m1-47/1/1/2/v2","m1-47/1/2/2/v2/r6","m1-47/2/1/2/v2","m1-47/2/2/2/v2","m1-55/0/1/2/v2","m1-55/0/2/2/v2/r6","m1-55/1/1/2/v2","m1-55/1/2/2/v2","m1-55/2/1/2/v2","m1-55/2/2/2/v2/r6","m1-63/0/1/2/v2","m1-63/0/2/2/v2","m1-63/1/1/2/v2","m1-63/1/2/0","m1-63/1/2/2/v2","m1-65/0/0/2/v2","m1-65/0/1/2/v2","m1-65/0/2/2/v2","m1-65/1/1/2/v2","m1-65/1/2/2/v2","m1-72/0/1/2/v2","m1-72/0/2/2/v2/r6","m1-72/1/1/2/v2","m1-72/1/2/2/v2","m1-76/0/1/2/v2","m1-76/0/2/2/v2","m1-76/1/1/2/v2","m1-76/1/2/2/v2","m1-76/2/1/2/v2","m1-76/2/2/2/v2","m1-81/0/1/2/v2","m1-81/0/2/2/v2","m1-81/1/1/2/v2","m1-81/1/2/2/v2","m1-86/0/1/2/v2","m1-86/0/2/1","m1-86/0/2/2/v2","m1-86/1/1/2/v2","m1-86/1/2/2/v2","m1-89/0/1/2/v2","m1-89/0/2/0","m1-89/0/2/2/v2","m1-89/1/1/2/v2","m1-89/1/2/0","m1-89/1/2/2/v2","m1-91/0/1/2/v2","m1-100/0/1/0","m1-100/0/1/2/v2","m1-100/0/2/1","m1-100/0/2/2/v2","m1-100/1/1/2/v2","m1-100/1/2/2/v2","m1-100/2/1/2/v2","m1-100/2/2/2/v2/r6","m1-100/3/1/0","m1-100/3/1/2/v2/r6","m1-100/3/2/1","m1-100/3/2/2/v2/r6","m1-100/4/1/2/v2","m1-100/4/2/2/v2","m1-104/0/1/2/v2","m1-104/0/2/2/v2","m1-104/1/1/2/v2","m1-104/1/2/2/v2","m1-107/0/1/2/v2","m1-115/0/1/2/v2","m1-115/0/2/2/v2","m1-115/1/1/2/v2","m1-115/1/2/2/v2/r6","m1-115/2/1/2/v2/r6","m1-115/2/2/2/v2/r6","m1-115/3/0/0","m1-115/3/1/2/v2","m1-115/3/2/2/v2","m1-115/4/1/2/v2","m1-115/4/2/2/v2","m1-120/0/1/2/v2/r5","m1-120/0/2/2/v2","m1-120/1/0/2/v2","m1-120/1/1/1/v2/r4","m1-120/1/1/2/v2","m1-120/1/2/2/v2","m1-122/0/1/2/v2","m1-122/0/2/2/v2","m1-122/1/1/2/v2","m1-122/1/2/2/v2","m1-122/2/1/2/v2","m1-122/2/2/2/v2","m1-124/0/1/2/v2","m1-124/0/2/2/v2","m1-124/1/1/2/v2","m1-124/1/2/2/v2","m1-126/0/0/1/v2","m1-126/0/0/2/v2","m1-126/0/1/2/v2","m1-126/0/2/2/v2/r6","m1-126/1/1/2/v2","m1-126/1/2/1","m1-126/1/2/2/v2","m1-129/0/1/2/v2/r3","m1-129/0/2/2/v2/r3","m1-129/1/1/2/v2","m1-129/1/2/2/v2","m1-132/0/1/2/v2","m1-132/0/2/2/v2","m1-132/1/1/2/v2","m1-132/1/2/2/v2","m1-138/0/1/2/v2","m1-138/0/2/1","m1-138/0/2/2/v2/r6","m1-138/1/1/2/v2","m1-138/1/2/1","m1-138/1/2/2/v2","m1-143/0/1/2/v2","m1-143/0/2/1","m1-143/0/2/2/v2","m1-143/1/1/2/v2","m1-143/1/2/1","m1-143/1/2/2/v2","m1-146/0/1/2/v2","m1-146/0/2/2/v2","m1-146/1/0/2/v2","m1-146/1/1/2/v2","m1-146/1/2/2/v2","m1-150/0/0/0","m1-150/0/1/2/v2","m1-150/0/2/2/v2","m1-150/1/1/2/v2","m1-150/1/2/1","m1-150/1/2/2/v2/r6","m1-153/0/1/2/v2","m1-153/0/2/2/v2","m1-153/1/1/2/v2","m1-153/1/2/0","m1-153/1/2/1","m1-153/1/2/2/v2","m1-159/0/1/2/v2","m1-161/0/1/2/v2","m1-161/0/2/0","m1-161/0/2/2/v2","m1-161/1/1/2/v2","m1-161/1/2/2/v2","m2-12/0/1/2/v2","m2-12/0/2/2/v2","m2-12/1/1/2/v2/r3","m2-12/1/2/2/v2/r3","m2-12/2/1/2/v2","m2-12/2/2/2/v2","m2-16/0/1/2/v2","m2-16/0/2/2/v2","m2-16/1/1/2/v2","m2-16/1/2/2/v2","m2-16/2/1/2/v2","m2-16/2/2/1","m2-16/2/2/2/v2","m2-16/3/1/2/v2","m2-16/3/2/2/v2","m2-16/4/1/2/v2","m2-16/4/2/2/v2","m2-24/0/0/1/v2","m2-24/0/0/2/v2","m2-24/0/1/2/v2","m2-24/0/2/1","m2-24/0/2/2/v2/r6","m2-24/1/1/2/v2","m2-24/1/2/2/v2","m2-24/2/1/2/v2","m2-24/2/2/2/v2","m2-30/0/1/2/v2","m2-30/0/2/2/v2","m2-30/1/1/2/v2","m2-30/1/2/2/v2","m2-34/0/1/2/v2","m2-34/0/2/2/v2","m2-34/1/1/2/v2","m2-34/1/2/2/v2/r4","m2-38/0/1/2/v2","m2-38/0/2/2/v2","m2-38/1/1/2/v2","m2-38/1/2/0","m2-38/1/2/2/v2","m2-38/2/1/2/v2","m2-38/2/2/0","m2-38/2/2/2/v2","m2-43/0/1/2/v2","m2-43/0/2/2/v2/r6","m2-43/1/1/2/v2","m2-43/1/2/2/v2","m2-49/0/1/2/v2","m2-52/0/1/2/v2","m2-52/0/2/1","m2-52/0/2/2/v2","m2-52/1/1/2/v2","m2-52/1/2/2/v2","m2-55/0/1/2/v2","m2-55/0/2/2/v2","m2-55/1/1/2/v2","m2-55/1/2/2/v2","m2-55/2/0/0","m2-55/2/1/2/v2","m2-55/2/2/2/v2","m2-60/0/1/2/v2","m2-60/0/2/1","m2-60/0/2/2/v2","m2-60/1/1/2/v2","m2-60/1/2/2/v2","m2-60/2/1/2/v2","m2-60/2/2/1","m2-60/2/2/2/v2","m2-66/0/1/2/v2","m2-68/0/1/2/v2","m2-72/0/1/2/v2","m2-72/0/2/1","m2-72/0/2/2/v2","m2-72/1/1/2/v2","m2-72/1/2/0","m2-72/1/2/2/v2","m2-76/0/0/2/v2","m2-76/0/1/0","m2-76/0/1/2/v2","m2-76/0/2/2/v2/r6","m2-76/1/1/2/v2","m2-76/1/2/0","m2-76/1/2/1","m2-76/1/2/2/v2","m2-76/2/1/2/v2","m2-76/2/2/1","m2-76/2/2/2/v2","m2-82/0/0/0","m2-82/0/1/2/v2","m2-82/0/2/2/v2","m2-82/1/1/2/v2","m2-82/1/2/2/v2","m2-82/2/1/2/v2","m2-82/2/2/2/v2","m2-88/0/1/2/v2","m2-88/0/2/1","m2-88/0/2/2/v2","m2-88/1/1/2/v2","m2-88/1/2/2/v2","m2-91/0/1/2/v2","m2-91/0/2/2/v2","m2-91/1/1/2/v2","m2-91/1/2/2/v2","m2-96/0/1/2/v2","m2-96/0/2/2/v2","m2-96/1/1/2/v2","m2-96/1/2/2/v2","m2-100/0/1/2/v2","m2-100/0/2/1","m2-100/0/2/2/v2","m2-100/1/1/2/v2","m2-100/1/2/0","m2-100/1/2/2/v2","m2-100/2/1/2/v2","m2-100/2/2/2/v2","m2-108/0/1/2/v2","m2-108/0/2/2/v2","m2-108/1/1/2/v2","m2-108/1/2/2/v2","m2-114/0/1/2/v2","m2-114/0/2/2/v2/r6","m2-114/1/1/2/v2","m2-114/1/2/2/v2/r6","m2-117/0/1/2/v2","m2-117/0/2/2/v2","m2-117/1/1/2/v2","m2-117/1/2/2/v2/r6","m2-121/0/0/2/v2","m2-121/0/1/2/v2","m2-121/0/2/0","m2-121/0/2/2/v2/r6","m2-121/1/1/2/v2","m2-121/1/2/1","m2-121/1/2/2/v2","m2-124/0/1/2/v2/r6","m2-124/0/2/2/v2/r6","m2-124/1/0/0","m2-124/1/1/2/v2","m2-124/1/2/2/v2/r6","m2-130/0/0/0","m2-130/0/1/2/v2","m2-130/0/2/2/v2","m2-130/1/1/2/v2","m2-130/1/2/1","m2-130/1/2/2/v2","m2-132/0/1/2/v2","m2-132/0/2/2/v2","m2-132/1/0/0","m2-132/1/1/2/v2","m2-132/1/2/0","m2-132/1/2/2/v2","m2-136/0/1/2/v2","m2-138/0/1/2/v2","m2-138/0/2/0","m2-140/0/1/2/v2","m2-140/0/2/0","m2-142/0/1/2/v2","m2-144/0/1/2/v2","m2-144/0/2/1","m2-144/0/2/2/v2","m2-144/1/1/2/v2","m2-144/1/2/2/v2","m2-146/0/1/2/v2","m2-146/0/2/1","m2-146/0/2/2/v2","f1-14/0/1/2/v2","f1-14/1/1/2/v2","f1-14/2/1/2/v2","f1-23/0/1/2/v2","f1-23/1/0/0","f1-23/1/1/2/v2","f1-23/1/2/1","f1-33/0/1/2/v2","f1-33/0/2/0","f1-33/0/2/2/v2","f1-33/1/0/0","f1-33/1/1/2/v2","f1-41/0/1/2/v2","f1-41/0/2/1","f1-41/1/1/2/v2","f1-48/0/1/2/v2","f1-48/1/1/0","f1-48/1/1/2/v2/r6","f1-48/2/1/2/v2","f1-53/0/1/2/v2","f1-53/0/2/2/v2","f1-53/1/1/2/v2","f1-57/0/1/2/v2","f1-57/0/2/1","f1-57/1/1/2/v2","f1-57/1/2/1","f1-66/0/1/2/v2","f1-66/1/1/2/v2","f1-68/0/0/1/v2","f1-68/0/0/2/v2","f1-68/0/1/2/v2","f1-70/0/1/2/v2","f1-70/0/2/2/v2","f1-70/1/0/0","f1-70/1/1/2/v2","f1-70/2/1/2/v2","f1-70/2/2/1","f1-70/2/2/2/v2","f1-77/0/1/2/v2","f1-77/1/1/2/v2","f1-77/1/2/2/v2","f1-77/2/1/2/v2","f1-77/2/2/2/v2","f1-86/0/1/2/v2","f1-86/0/2/2/v2","f1-86/1/0/0","f1-86/1/1/2/v2","f1-93/0/0/0","f1-93/0/1/2/v2","f1-93/1/0/0","f1-93/1/1/2/v2","f1-93/1/2/0","f1-93/2/1/2/v2","f1-106/0/1/2/v2","f1-106/1/1/2/v2","f1-106/1/2/2/v2","f1-106/2/1/2/v2","f1-110/0/1/2/v2","f1-110/1/1/2/v2","f1-115/0/1/2/v2","f1-115/1/1/2/v2","f1-115/1/2/2/v2","f2-124/0/1/2/v2","f2-124/0/2/2/v2","f2-124/1/1/2/v2","f2-124/1/2/0","f2-124/2/1/2/v2","f2-124/2/2/0","f2-124/2/2/1","f2-134/0/1/2/v2","f2-134/0/2/1","f2-134/1/1/2/v2","f2-134/1/2/1","f2-146/0/0/1/v2","f2-146/0/0/2/v2","f2-146/0/1/2/v2","f2-146/1/1/2/v2","f2-146/1/2/0","f2-146/1/2/2/v2","f2-155/0/1/2/v2","f2-155/0/2/0","f2-155/0/2/1","f2-155/1/1/2/v2","f2-155/1/2/1","f2-155/1/2/2/v2","f2-165/0/1/2/v2","f2-165/0/2/1","f2-165/1/1/2/v2","f2-165/1/2/0","f2-165/1/2/1","f2-176/0/1/2/v2","f2-176/1/1/2/v2","f2-181/0/1/2/v2","f2-181/1/1/2/v2","f2-181/1/2/0","f2-181/1/2/1","f2-188/0/1/2/v2","f2-188/0/2/0","f2-188/1/1/2/v2","f2-188/1/2/1","f2-198/0/1/2/v2","f2-198/1/1/2/v2","f2-198/1/2/1","f2-200/0/1/2/v2","f2-200/0/2/2/v2","f2-200/1/1/2/v2","f2-200/1/2/1","f2-212/0/1/2/v2","f2-212/0/2/1","f2-212/1/1/0","f2-212/1/1/2/v2","f2-212/1/2/2/v2","f2-223/0/1/2/v2","f2-223/0/2/1","f2-223/1/1/2/v2","f2-223/1/2/2/v2","f2-232/0/1/0","f2-232/0/1/2/v2","f2-232/0/2/0","f2-236/0/1/2/v2","f2-236/1/1/2/v2","f2-239/0/1/0","f2-239/0/1/2/v2","f2-239/1/1/2/v2","f2-239/1/2/0","f2-239/1/2/1","f2-246/0/1/2/v2","f2-246/1/1/2/v2","f2-246/1/2/0","f2-246/1/2/2/v2","f2-251/0/1/2/v2","f2-251/1/1/2/v2","f2-251/2/1/2/v2","f2-251/3/1/2/v2"])
// END RC5
const directGuidedKeys = {
  "m1-22/0": [
    "يأخذ المتنبي معنى من سابقيه ويطبعه بتجربته، ثم يلقى القارئ في حكمته ما يعبّر عن تجربته هو.",
    "مسار المعنى من السابقين إلى تجربة الشاعر/صلة الحكمة بتجربة القارئ"
  ],
  "m1-22/1": [
    "يبقى من موسيقى القدماء ما استحسنه الشاعر، ويتغيّر المطلع وطريقة بلوغ الغرض.",
    "تعيين الثابت كالموسيقى أو الهيكل الموروث/وجه التجديد كاختصار مرحلة أو تغيير المطلع أو طريقة بلوغ الغرض"
  ],
  "m1-24/0": [
    "يجذب القارئَ، عند أحمد أمين، طموحُ المتنبي واعتداده بنفسه، وعند شكيب أرسلان تُعجبه الحكمة التي تُوجز ما في نفسه.",
    "وجه الجذب في الشخصية/وجه الجذب في القول"
  ],
  "m1-24/1": [
    "يفاجئ البيتُ القارئَ بما يخالف توقّعه، فيعيد قراءته بحثًا عن معنى آخر، وقد يرى فيه قارئ لاحق ما فاته.",
    "تفسير كيف يفتح خرق التوقّع باب التأويل"
  ],
  "m1-38/0": [
    "كثرت مجالس الأُنس في الرياض، ومن وصف ابن زيدون للزهر قوله «بكت لما بي»، فقد صوّر الندى دموعًا تشاركه حزنه.",
    "سبب اجتماعي مناسب/شاهد فني من النص، ويُقبل شاهد مكافئ من وصف الرياض"
  ],
  "m1-63/0": [
    "يُسند الراوي الخبر إلى ناقله توثيقًا له، ويستعير صاحب المقامة صيغة الإسناد ليوهم بوقوع حكاية متخيّلة.",
    "مقصد الإسناد في الخبر/مقصده في المقامة"
  ],
  "m1-63/1": [
    "لأن الأدوات والشخصيات تكرّرت، وانصرف الجهد إلى تنميق العبارة على حساب تجديد الحكاية.",
    "ربط محدودية التجديد بتكرار الأدوات أو غلبة التنميق"
  ],
  "m1-65/0": [
    "المجلس، ثم مَن يجتمعون فيه، ثم ما يُلقى عليهم من كلام كالموعظة.",
    "تعيين الدلالات الثلاث/ترتيبها الصحيح"
  ],
  "m1-65/1": [
    "يتنقّل الراوي هلال بن إياس من مكان إلى آخر، أمّا البطل أبو الهيثم فيغيّر هيئته أو دوره بحسب الحيلة.",
    "حركة هلال في المكان/تغيّر هيئة أبي الهيثم أو دوره"
  ],
  "m1-86/0": [
    "حين يقرأ المرء الرأي والاعتراض عليه يستطيع أن يوازن بين حجّتيهما ويختار أقواهما دليلًا.",
    "تفسير دور الرأي والاعتراض في تمكين القارئ من الموازنة"
  ],
  "m1-86/1": [
    "يُمتحن الخبر بمقارنته بما يُلاحظ في الواقع، ثم تُجمع الوقائع التي ثبتت صحتها ويُستنبط منها حكم عام.",
    "طريقة امتحان الخبر/بناء الحكم على ما ثبت"
  ],
  "m1-89/0": [
    "الاعتبار أن نهتدي من معلوم إلى مجهول، والقياس يحقّق ذلك باستنتاج نتيجة من مقدّمات معلومة.",
    "معنى الاعتبار/صلته باستنتاج النتيجة من المقدمات"
  ],
  "m1-89/1": [
    "يعرف العامل غرض الأداة قبل استعمالها، وكذلك الدارس يفحص طرق القياس ويستعين بعمل السابقين إذا اتّحد المقصد.",
    "شرط الانتفاع بالأداة/نظيره في عمل الدارس"
  ],
  "m1-91/0": [
    "أبحث في فصل «عقل» عن عنوان «العقل والسمع»، ثم أقرأ اسم السورة ورقم الآية تحت العنوان وأراجع الموضع، مثل البقرة ٧.",
    "تعيين الباب والعنوان/استعمال اسم السورة ورقم الآية للتحقق"
  ],
  "m1-104/0": [
    "يقرّ أبو نواس بأن ذنوبه عظيمة، لكن قوله «عفوك أعظم» يجعل سعة العفو سببًا للرجاء رغم كثرتها.",
    "الإقرار بعِظَم الذنب/ربط الرجاء بسعة العفو"
  ],
  "m1-104/1": [
    "يطلب «تصبّر» من المخاطَب أن يمارس الصبر بكفّ نفسه عن الشهوات وتحمّل ما يكره.",
    "تفسير انتقال الموعظة إلى ممارسة الصبر بالأمر"
  ],
  "m1-107/0": [
    "كان وجه الشاعر «معرفة» يألفه صاحبه، فصار «نكرة» كأنه وجه غريب، فيوحي التقابل بانقلاب الودّ جفاءً.",
    "دلالة المعرفة في الألفة/دلالة النكرة في الجفاء"
  ],
  "m1-120/0": [
    "يفتقد الغريب من يألفه، فينطق حزينًا متقطّعًا ويسكت حيرانَ، ويظلّ وحيدًا وإن أحاط به الناس.",
    "تفسير بقاء الوحدة بين الناس بسبب غياب الألفة"
  ],
  "m1-120/1": [
    "يحضر الغريب بجسده ويغيب أثره عن الناس. ثم يشفق عليه التوحيدي بقوله «يا رحمتا للغريب» ويعدّد ما طال من سفره وبلائه.",
    "بيان مفارقة الحضور والغياب/تتبّع التعاطف في الخاتمة"
  ],
  "m1-122/0": [
    "قالت الدليلة إنها وُلدت في غرناطة، أمّا الوجه الدمشقي الذي رآه الشاعر في ملامحها فمن خياله.",
    "ما تصرّح به الدليلة/ما يتخيّله الشاعر"
  ],
  "m1-122/1": [
    "تُعيد نجوم الياسمينة إلى عينه صورة البيت القديم، وتستحضر راية أميّة في خياله دمشق وتاريخها.",
    "ربط الرمز الحسي بالبيت/ربط الرمز التاريخي بالمدينة"
  ],
  "m1-122/2": [
    "يدهشه جمال القصر كطفل، ويؤلمه أن تسمّيه الدليلة مجد أجدادها وهو يستحضر عند الوداع طارق بن زياد ومجدًا ضائعًا.",
    "تفسير الدهشة/تفسير الألم"
  ],
  "f1-66/0": [
    "عند الخطر يحتاج السامع إلى تحذير خاطف مثل «انتبه»، وللنجاة يحتاج إلى تفصيل الطريق خطوةً خطوةً.",
    "تعيين ما يناسب التنبيه/ما تحتاج إليه النجاة من تفصيل"
  ],
  "f1-66/1": [
    "يكون بليغًا إذا ناسب المقام، كأن يسكت السامع ليُتمّ المتكلّم حجّته من غير مقاطعة.",
    "تحديد سياق مناسب يحقق فيه السكوت غرضه"
  ],
  "f1-68/0": [
    "يبحث الجرجاني كيف ينشأ المعنى من ترتيب الكلام وعلاقات أجزائه، وينظّم السكاكي المباحث في أبواب مثل أحوال المخاطَب والفصل والوصل.",
    "تفسير عناية الجرجاني بالنظم/تحديد عمل السكاكي في التبويب"
  ],
  "m2-30/0": [
    "هطل المطر فطرق الصديق الجدار، وخرجا إلى الساحل حيث طلب من الراوي قراءة الأنشودة، وتكرّر اللقاء مع المطر.",
    "ترتيب المطر والطرق والخروج/ربط القراءة بتكرار الموعد"
  ],
  "m2-30/1": [
    "عرض السياب قصيدته متواضعًا يرجو صلاحيتها للنشر، ثم غدت في رأي حدّاد أساسًا لتجديد الشعر العربي المعاصر وبقي أثرها بعد رحيله.",
    "تواضع الرسالة/مصير القصيدة في نظر حدّاد"
  ],
  "m2-34/0": [
    "يوحي اسم «سرور» بالفرح، فيما يمتلئ عالم الشاعر المنتمي إليها بالألم والكوابيس، فتشتدّ المفارقة بين الاسم والتجربة.",
    "دلالة اسم القرية/مقابلتها بعالم الكوابيس"
  ],
  "m2-34/1": [
    "يقارن بناء الصورة ووظيفة اللغة وطاقاتها، فالجِدّة تُعرف بما يكشفه النص من تطوّر في أدوات الشاعر، ولا يكفي تاريخ النشر.",
    "تعيين المحورين، الصورة واللغة/بيان صلتهما بالحكم على التجديد"
  ],
  "m2-49/0": [
    "عاد مرنوش يرجو لقاء ابنه فعلم أنه مات في الستين، فأحسّ بطول الزمن من خلال ألم الفقد واستحالة اللقاء.",
    "تفسير كيف يُشعر فقد الابن مرنوش بوطأة الزمن"
  ],
  "m2-66/0": [
    "يرى جابر عصفور أن طه حسين واجه الجدل حول «في الشعر الجاهلي» باستعادة كفاحه من القرية إلى الجامعة، فغدت سيرته مثالًا لتجاوز العوائق.",
    "بيان ظروف استعادة الماضي/تفسير دلالة التجربة على القدوة"
  ],
  "m2-68/0": [
    "أتاحت حاجة المستكشفين إلى أدلّاء فرصة للشهرة، وظهرت نزعة المرجبي إلى القيادة في رفضه صغيرًا وضع البضاعة تحت إمرة تاجر خبير.",
    "تعيين الدافع التاريخي/تعيين الصفة الشخصية"
  ],
  "m2-88/0": [
    "يبدأ بفكرة يريد التعبير عنها، وقد تكشف له الكتابة شيئًا عن نفسه أو العالم لم يكن يعرفه حين بدأ.",
    "تعيين ما يبدأ به الكاتب/ما قد يكتشفه أثناء الكتابة"
  ],
  "m2-88/1": [
    "ينتقي القاص من الواقع ما يخدم حكايته، ويربط كلّ حدث بسببه حتى يفهم القارئ لماذا وقع ويصدّق تسلسل الأحداث.",
    "دور اختيار الأحداث/دور الربط السببي في الإقناع"
  ],
  "m2-91/0": [
    "لم يملك الرجلان الغنم والذئاب التي تخاصما عليها إلا في الخيال، أمّا الحَكَم فأراق على التراب عسلًا حقيقيًّا كان يحمله.",
    "خسارة الحَكَم الفعلية/موضوع النزاع المتخيّل"
  ],
  "m2-91/1": [
    "يترك الإيجاز للقارئ أن يقارن بين إراقة العسل الحقيقي والنزاع المتخيّل، فيكتشف بنفسه أن الحَكَم شريك الرجلين في الحمق.",
    "تفسير دور الإيجاز في ترك اكتشاف المفارقة للقارئ"
  ],
  "m2-108/0": [
    "يرى الرحّالة في ادّخار السكر والقهوة والتمر للغريب كرمًا يتجلّى في الاستعداد لإكرام الضيف قبل وصوله.",
    "تفسير ادّخار المؤن بكرم الضيافة والاستعداد لها"
  ],
  "m2-108/1": [
    "الألفة التي يبعثها الميناء الشرقي في النفس انطباع كازانتزاكيس، والحكم بإيمانه بالإنسان من تعقيب علا العمر.",
    "نسبة انطباع الميناء/نسبة الحكم الختامي"
  ],
  "f2-236/0": [
    "بحسب الرواية، أعانت معرفة الإيقاع الخليلَ على ضبط أوزان الشعر بالعروض، واتّخذ من مخارج الحروف أساسًا لترتيب «العين».",
    "صلة الإيقاع بالوزن/صلة المخارج بترتيب المعجم"
  ],
  "f2-236/1": [
    "رأى الخليل أن علم ابن المقفّع أرجح من عقله، ورأى ابن المقفّع أن عقل الخليل أرجح من علمه. والراوي يربط عقل الخليل بزهده وجهل ابن المقفّع بمقتله.",
    "تعيين ما دار بين الرجلين/تمييز تعليق الراوي"
  ],
  "f2-251/0": [
    "ذكر المبلغ جملةً، فلمّا استكثره الخليفة بيّن نصيب كلّ حاجة، ألفًا للدَّين وألفًا لتزويج من أدرك من ولده وألفًا لشراء أرض.",
    "تعيين الطلب المجمل/بيان تفصيل الحاجات الذي يسوّغه"
  ],
  "f2-251/1": [
    "في «تولّاك الله» حُذفت «يا»، وبقي «أميرَ» منادًى مضافًا منصوبًا و«المؤمنين» مضافًا إليه مجرورًا بالياء. وتظهر الأداة في دعاء آخر ص٢٥٢.",
    "تعيين حذف الأداة في «تولّاك الله»/بيان ثبات إعراب اللقب"
  ],
  "f2-251/2": [
    "همزة «أَوْجَزَ» زائدة في بناء «أَفْعَلَ» على الجذر و ج ز، وهمزة «أُوجِزُ» للمضارعة وتدلّ على المتكلّم المفرد.",
    "تحديد همزة الزيادة في الماضي/تمييز حرف المضارعة في أُوجِزُ"
  ],
  "f2-251/3": [
    "أفكّ الصاد المشدّدة إلى صاد ساكنة وأخرى مفتوحة، ثم أكتب تنوين الكسر نونًا ساكنةً عند الوصل، فتكون الكتابة «وَكَمْ مِنْ قِصْصَتِنْ».",
    "فكّ شدّة الصاد/إثبات التنوين نونًا ساكنة عند الوصل"
  ]
}
function practiceBank(row, index, level) {
  const [title, cue, ex, q0, a0, q1, a1, q2, a2] = row.axes[index]
  const [key, wrong1, wrong2, claim, initialQuestion, missing, link] = practiceCases[row.id][index]
  const reviewed=reviewedGuided[row.id+'/'+index]
  const guided=reviewed?.[0] || initialQuestion
  const kind = fieldFor(row, index)
  const [domain, hint, skill] = taskKinds[kind] || [
    'النصّ',
    'اقرأ ما يسبق الشاهد وما يليه، وراقب تغيّر الألفاظ.',
    'تفسير الدلالة في سياقها',
  ]
  const ref = [
    row.book.startsWith('f') ? 'المفيد' : 'المؤنس',
    row.book.endsWith('1') ? 'الفصل الأوّل' : 'الفصل الثاني',
    row.t,
    'بداية الدرس ص ' + row.p,
    assessmentCue(row,index),
  ].join(' · ')
  const make = (q, a, h, c, o, extra = {}) => ({
    q, a, hint: h, criteria: c, objective: o + ' في «' + title + '»', ref, level, index, ...extra,
  })
  const primaryQ = [q0, q1, q2][level]
  const items = [
    make(primaryQ, [a0, a1, a2][level], hint,
      level === 1 ? targetRubric(intermediateMarks[row.id][index]) : promptRubric(primaryQ, level, kind),
      ['تحديد المطلوب', skill, 'معالجة مسألة جديدة'][level]),
  ]
  if(!level && supportCriteria[row.id+'/'+index])items[0].criteria=supportCriteria[row.id+'/'+index]
  if(row.id==='f1-66' && index===1 && !level)
    items[0].criteria='درجتان لوجه واحد صحيح كالإشارة أو السكوت أو الاستماع، وصفر لغيره. تُقبل العبارة المكافئة.'
  if(row.id==='f1-14' && index===0 && !level)
    items[0].criteria='درجتان لتعيين الأرض، وصفر لغير ذلك. لا يُطلب الإعراب.'
  if(row.id==='f1-14' && index===0 && level===2)
    items[0].criteria='درجة لتمييز التعجّب من الطلب، وأخرى لإعراب المتعجّب منه على وجه مقبول في الكتاب.'
  if(row.id==='m1-124' && index===1 && !level)
    items[0].criteria='درجتان لذكر مجال واحد صحيح من ص ١٢٥. يُقبل التعبير المكافئ ولا يُطلب جمع المجالات الثلاثة.'
  if(row.id==='m1-115' && index===1 && level===1)
    items[0].passage='من البيت الثامن، ص ١١٥ · «لئن بَعُدتُم وحال البحر دونكم»'
  if(row.id==='f2-146' && index===0 && level===2)
    items[0].passage='من مشهد الأم وابنها ص ١٤٦ · «فضمّته إلى صدرها»'
  if(row.id==='m1-129' && index===0 && !level)
    items[0].passage='ص ١٢٩ · استعن بموضع «سكة المستقبل» في كتابك، وحدّد ما يهيّئ الإنسان للحراك الاجتماعي.'
  const sentences = ex.split(/(?<=\.)\s+/u)
  const line = sentences.find(s => s.includes(key)) || ex
  const otherLine = sentences.find(s => s.includes(link)) || ex
  const seed = Number(row.p) + index
  if (level === 0) {
    const mask = line.split(key).join('……')
    items.push(make(
      'أكمل معنى الجملة من شرح المحور. ' + mask,
      key,
      'انظر إلى «' + link + '» في الشرح، واستبعد ما لا يلائم المعنى أو التركيب.',
      'درجتان للاختيار الصحيح وصفر لغيره. موضع التحقّق في الشرح هو «' + line + '»',
      'تحديد اللفظ المناسب للسياق',
      { options: orderOptions([key, wrong1, wrong2], seed) },
    ))
    const decision = evidenceMarks[claim[0]]
    const rationale = missing
      ? 'تنقصنا معلومة عن ' + missing + '. لا يُعدّ سكوت الفقرة عن التفصيل نفيًا له.'
      : claim[0] === '+'
        ? 'تسند الفقرة هذه القراءة. ' + ex
        : 'تخالف الدعوى ما تقرّره الفقرة. ' + ex
    items.push(make(
      'اقرأ الفقرة وحدها ثم احكم على الدعوى الآتية. «' + claim.slice(1) + '»',
      decision,
      'فرّق بين معلومة لها ما ينقضها وتفصيل لا تذكره الفقرة أصلًا.',
      'درجتان لتصنيف الدعوى تصنيفًا صحيحًا وصفر لغيره.',
      'التمييز بين الدليل والنفي وغياب المعلومة',
      { options: orderOptions(Object.values(evidenceMarks), 2 * seed + 1), passage: ex, rationale },
    ))
  } else if (level === 1) {
    items.push(make(
      guided, reviewed?.[1] || directGuidedKeys[row.id+'/'+index]?.[0] || (row.id==='f2-232' ? 'الماضي في الأولى خبر في صورته يُقصد به الدعاء، والاستفهام في الثانية إنشاء في صورته يُقصد به نفي المساواة.' : ''),
      hint, promptRubric(guided, level, kind), skill,
      reviewed ? { rationale: reviewed[3], passage: reviewed[4] } : {},
    ))
    const [focus,model]=connectionKeys[row.id+'/'+index]
    items.push(make(
      'اكتب هامشًا عن «'+focus+'». بيّن الصلة بين «'+key+'» و«'+link+'» مستندًا إلى تفصيل من شرح المحور.',
      model,
      'حدّد دور كلّ لفظ في الفكرة ثم اربطهما بجملة من عندك.',
      targetRubric('بيان الصلة بين «'+key+'» و«'+link+'» في سياق '+focus+'/تفصيل مناسب من الشرح يسند العلاقة'),
      'ربط دليلين من المحور',
      {rationale:'تُقبل العبارة المكافئة التي تفسّر العلاقة وتدلّ عليها. لا يكفي جمع اللفظين في جملة.'}
    ))
  } else {
    const transfer =
      transferTasks[row.id]?.[index] ??
      moreTransfer[row.id]?.[index] ??
      literaryTransfer[row.id]?.[index] ??
      proseTransfer[row.id]?.[index]
    items.push(make(...transfer, hint,
      promptRubric(transfer[0], level, kind), 'اختبار تأويل أو تطبيق بديل'))
    const applied = appliedCases[row.id]?.[index]
    if (applied) {
      items.push(make(...applied, hint,
        promptRubric(applied[0], level, kind), 'نقل المهارة إلى موقف جديد'))
    } else {
      const next = (index + 1) % row.axes.length
      // Two different tasks even when the lesson has just two sections.
      const pair=[index,next].map(i=>{
        const [focus,model]=connectionKeys[row.id+'/'+i]
        return {focus,model,i}
      })
      const compare=index%2===0
      const [left,right]=pair
      const task=compare
        ? 'قارن بين المحورين. وضّح «'+left.focus+'» في المحور الحالي و«'+right.focus+'» في المحور '+String(next+1).replace(/\d/g,n=>'٠١٢٣٤٥٦٧٨٩'[n])+'. أسند كلّ وجه بتفصيل.'
        : 'اكتب بطاقتين عن «'+right.focus+'» و«'+left.focus+'». رتّبهما وفق ورودهما في الكتاب، وبيّن ما يربط كلّ فكرة بموضعها.'
      if(!compare) {
        const pageOrder={'m1-100/3':true,'m1-115/3':true}
        if(pageOrder[row.id+'/'+index]||index>next)pair.reverse()
      }
      items.push(make(
        task+' واستعن أيضًا بهذا الموضع «'+assessmentCue(row,next)+'».',
        pair.map(({focus,model},i)=>(compare?(i?'وفي المقابل، ':''):(i?'ثانيًا، ':'أوّلًا، '))+'«'+focus+'» — '+model).join('\n'),
        compare ? 'ركّز على الفرق بين الفكرتين واستدلّ على كلّ منهما.' : 'استعن بتسلسل الفقرات أو الأبيات، وخصّ كل بطاقة بفكرة.',
        targetRubric(pair.map(t=>(compare?'تفسير ':'وضع بطاقة ')+ '«'+t.focus+'»'+(compare?' مع قرينته':' في موضعها مع التعليل')).join('/')),
        compare ? 'التمييز بين وظيفتَي شاهدين' : 'إعادة بناء تتابع الأفكار',
        {relatedIndex:next,rationale:'تُقبل صياغة بديلة تستوفي المطلوب بدليل من كلّ محور، ولا يُشترط نقل ألفاظ النموذج.'},
      ))
    }
  }
  if(row.id==='m1-129' && index===0 && level===1)
    items[1].criteria='درجة لبيان أنّ قبعة الأمل تخفي الشبح وأخرى لتحديد أنّنا نضعها بأيدينا.'
  return items.map((item, n) => {
    const same = n === 0 || (level === 2 && n === 1)
    // Keep identifiers only for unchanged questions so a previous score cannot
    // be attributed to an exercise introduced in this revision.
    const id = [row.id, index, level, n].join('/') + (same ? '' : '/v2')
    // Keep previous attempts readable without comparing a different prompt against them.
    const revised=(row.id==='m2-12' && ((index===1 && (n>0 || level>0)) || (index===2 && level===2 && n===1))) ||
      (row.id==='m1-129' && index===0 && !(level===2&&n===0)) ||
      (row.id==='m2-16' && index===2 && !level && n===2)
    const renewed=id==='f2-251/1/1/1/v2'||(row.id==='m1-120' && index===0 && ((level===0 && n!==0)||(level===1&&n===2)))
    const oldId=renewed?id+'/r5':revised?id+'/r3':rewordedPrompts.has(id)?id+'/r4':id
    const rc4Id=changedRc4.has(oldId)?oldId+'/r6':oldId
    const finalId=changedRc5.has(rc4Id)?rc4Id+'/r7':rc4Id
    const change=reviewedItems[rc4Id]
    const guidedMark=level===1 && n===1 && (reviewed?.[2] || directGuidedKeys[row.id+'/'+index]?.[1])
    const criteria=change?.mark?targetRubric(change.mark):guidedMark?targetRubric(guidedMark):splitTargets[oldId]?targetRubric(splitTargets[oldId]):item.criteria
    const partial = !item.options
    if(change) {
      for(const field of ['q','a','passage','rationale'])if(change[field])item[field]=change[field]
      if(change.alt)item.rationale=[item.rationale,change.alt].filter(Boolean).join(' ')
    }
    return { ...item, criteria, partial, id:finalId }
  })
}
function bankAnswer(item) {
  return box(esc(item.a)) +
    (item.rationale ? '<p>' + esc(item.rationale) + '</p>' : '') +
    '<p>' + esc(item.criteria) + '</p>'
}
function bankPassage(item) {
  return item.passage ? '<p class="reading">' + esc(item.passage) + '</p>' : ''
}

function questionBlock(item, n, key = false) {
  return (
    '<div class="module"><small>' +
    N(n + 1) +
    ' · ' +
    levels[item.level] +
    ' · '+N(item.max)+' درجة</small><h3>' +
    esc(item.q) +
    '</h3>' +
    bankPassage(item) +
    (item.options ? '<ol>' + item.options.map((x) => '<li>' + esc(x) + '</li>').join('') + '</ol>' : '') +
    (key
      ? bankAnswer(item) + '<small>' + esc(item.objective) + '</small>'
      : '<div class="writing"></div>') +
    '</div>'
  )
}

// Keep the teaching cue on the explanation and the key, but do not supply recall answers on student papers.
const neutralRefs = {
  ...reviewedRefs,
  'm1-12/0':'ص ١٢–١٤ • نشأة الشاعر ورحلاته ومجلس الأمير',
  'm1-28/0':'ص ٢٨–٢٩ • التحولات السياسية',
  'm1-47/1':'ص ٤٧–٤٨ • الموازنة بين الشعراء',
  'm1-55/0':'ص ٥٥ • مطلع المقامة',
  'm1-55/2':'ص ٥٧ • خاتمة المقامة',
  'm1-72/0':'ص ٧٢–٧٣ • منابع الثقافة',
  'm1-76/0':'سورة فاطر • الآيتان ٢٧–٢٨',
  'm1-115/4':'ص ١١٢–١١٤ • ألوان الرثاء',
  'm1-126/1':'ص ١٢٧–١٢٨ • المواجهة داخل الدار وخارجها',
  'm1-129/1':'ص ١٣٠–١٣١ • المثال وأسئلة النقاش',
  'm1-153/1':'ص ١٥٧–١٥٨ • الحوار',
  'm1-161/1':'ص ١٦٤–١٦٧ • مشهد اللقاء',
  'm2-12/0':'ص ١٣–١٤ • المثال الإيقاعي',
  'm2-12/1':'ص ١٢–١٤ • صورة الفيضان',
  'm2-55/0':'ص ٥٥ • مطلع الخطاب',
  'm2-60/0':'ص ٦٠ • شراء المؤونة',
  'm2-60/1':'ص ٦١ • البحث عن الحمّالين',
  'm2-76/2':'ص ٧٧ • الفقرة الختامية',
  'm2-82/2':'ص ٨٤ • ما بعد الحادث',
  'm2-117/0':'ص ١١٧–١١٨ • تجارة قديمة',
  'm2-117/1':'ص ١١٨–١٢٠ • طريقة الحصاد',
  'm2-130/1':'ص ١٣١ • بناء البحث',
  'f1-23/1':'ص ٢٣، ٢٦–٢٩ • موضع التحذير في الوصية',
  'f1-106/2':'ص ١٠٨–١٠٩ • مواضع التفعيلات في البيت'
}
function assessmentCue(row,index) {
  return neutralRefs[row.id+'/'+index] || row.axes[index][1]
}


function bankPaper(row, teacher, only = -1, variant = -1) {
  let n = 0
  return (
    '<p>' +
    (teacher ? 'دليل التصحيح · إجابات مقترحة' : 'رمز الطالب ................................ · تدريب بكتاب مفتوح. ارجع إلى النص في الكتاب وفق موضع كل محور.') +
    '</p>' +
    row.axes
      .map(
        (a, index) =>
          '<h2>' +
          (teacher ? esc(a[0]) : 'المحور '+N(index+1)) +
          '</h2><small>' +
          esc(teacher?a[1]:assessmentCue(row,index)) +
          '</small>' +
          levels
            .map((_, l) =>
              only >= 0 && l !== only
                ? ''
                : bankFor(row, index, l)
                    .filter((it, j) => variant === -1 || j === variant)
                    .map((it) => questionBlock(it, n++, teacher))
                    .join(''),
            )
            .join(''),
      )
      .join('')
  )
}

const assessmentState = { lesson: null, mode: 1, n: 0, sheet: [], count: 3, level: -1 }
function shuffled(list) {
  const out = list.slice()
  for (let i = out.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
function makeExam(row, count, level = -1) {
  // Each section contributes at most one prompt: avoid answers embedded in related tasks.
  const axes = shuffled(row.axes.map((_, i) => i))
  const order = shuffled([0, 1, 2])
  return axes.slice(0, count).map((i, n) => {
    const t = level < 0 ? order[n % 3] : level
    return shuffled(bankFor(row, i, t))[0]
  })
}
function examBuild() {
  const s = assessmentState
  s.count = +$('#examSize').value
  s.level = +$('#examLevel').value
  s.sheet = makeExam(course, s.count, s.level)
  showAnswers = false
  renderC()
}
function examBuilder() {
  const s = assessmentState
  return (
    '<div class="noprint"><p>سؤال عشوائي واحد لكل محور يُختار، لتجنّب كشف الإجابات بين الأسئلة. يُجمع الحد الأعلى من معايير الأسئلة.</p><div class="actions"><label>عدد المحاور <select id="examSize">' +
    course.axes
      .map(
        (_, n) =>
          '<option value="' +
          (n + 1) +
          '" ' +
          (n + 1 === Math.min(course.axes.length, s.count) ? 'selected' : '') +
          '>' +
          N(n + 1) +
          '</option>',
      )
      .join('') +
    '</select></label><label>المستوى <select id="examLevel">' +
    ['متنوّع', ...levels]
      .map(
        (v, j) =>
          '<option value="' + (j - 1) + '" ' + (j - 1 === s.level ? 'selected' : '') + '>' + v + '</option>',
      )
      .join('') +
    '</select></label>' +
    B('توليد نموذج', 'examBuild()', 'primary') +
    '</div></div>' +
    (!s.sheet.length
      ? ''
      : '<div class="actions">' +
        B(showAnswers ? 'نسخة الطالب' : 'إظهار مفتاح التصحيح', 'showAnswers=!showAnswers;renderC()') +
        B('طباعة النسخة المعروضة', 'print()') +
        '</div><h2>' +
        (showAnswers ? 'مفتاح التصحيح' : 'اختبار تدريبي') +
        ' · الدرجة الكليّة ' +
        N(s.sheet.reduce((total,q)=>total+q.max,0)) +
        '</h2>' +
        '<p>تدريب بكتاب مفتوح. استعن بالمقرر من بداية الدرس ص '+N(course.p)+' واتبع موضع الشاهد مع كل سؤال.</p>' +
        s.sheet
          .map(
            (it, j) =>
              '<h3>' +
              (showAnswers?esc(course.axes[it.index][0]):'المحور '+N(it.index+1)) +
              '</h3><small>' +
              esc(assessmentCue(course,it.index)) +
              '</small>' +
              questionBlock(it, j, showAnswers),
          )
          .join(''))
  )
}
function resetAssessment() {
  Object.assign(assessmentState, { lesson: course.id, mode: 1, n: 0, sheet: [] })
}
function chooseAssessment(m) {
  if(m===3)return Learning.open('exam')
  Learning.go(['pre','practice','post'][m],group,tier)
}
function markAssessment(){Learning.grade()}
function activeQuestion(){return Learning.active()}
function checkBankOption(index){Learning.choose(index)}
function assessmentC(){return Learning.render()}

;
// ---- prosody.js ----
// Private teaching notes for the independent poem on printed page 255.
// Spaces mark syllables, | separates feet. Every long vowel is written.
const bayanMetre = (() => {
  const patterns = {
    '12112': 'مُفَاعَلَتُنْ',
    '1222': 'مُفَاعَلْتُنْ',
    '122': 'فَعُولُنْ',
  }
  const verses = [
    [
      'وذي غرف كساكنه رهيب',
      'تجهّم للرياء وعنه صاما',
      'وَ ذِي غُ رَ فِنْ|كَ سَا كِ نِ هِي|رَ هِي بِنْ',
      'تَ جَهْ هَ مَ لِرْ|رِ يَا ءِ وَ عَنْ|هُ صَا مَا',
      'ماذا تسمع عند وصل «غرفٍ» بالكاف؟ وأين تقع الراء الأولى من «للرّياء»؟',
      'قُرئت «رهيبٍ» على أنها نعت لـ«ذي» المجرورة، فأُثبت التنوين في قراءة الوصل. أُشبعت كسرة هاء «ساكنه» ياءً. في العجز فُكّت شدّة الهاء، وأُدغمت لام التعريف في الراء. ختمت الراء الساكنة التفعيلة الأولى وبدأت المتحرّكة الثانية.',
    ],
    [
      'سعيت إليه لما ضلّ سعيي',
      'وأخلفت المنى عامًا فعاما',
      'سَ عَيْ تُ إِ لَيْ|هِ لَمْ مَا ضَلْ|لَ سَعْ يِي',
      'وَ أَخْ لَ فَ تِلْ|مُ نَى عَا مَنْ|فَ عَا مَا',
      'تتبّع اللام المشدّدة وانتبه إلى الوصل في «أخلفت المنى».',
      'انتهت التفعيلة الثانية باللام الساكنة من «ضلّ». وُصلت تاء التأنيث مكسورةً بلام «المنى» بعد سقوط همزة الوصل. في «عامًا» الأولى تنوين منطوق، وفي نهاية البيت ألف مدّ.',
    ],
    [
      'سعيت إليه أعمره بروحي',
      'وأنزل فيه صبًّا مستهاما',
      'سَ عَيْ تُ إِ لَيْ|هِ أَعْ مُ رُ هُو|بِ رُو حِي',
      'وَ أَنْ زِ لُ فِي|هِ صَبْ بَنْ مُسْ|تَ هَا مَا',
      'وازن بين الهاء في «إليه» والهاء في «أعمره».',
      'لم تُشبع هاء «إليه» هنا، وأُشبعت ضمّة هاء «أعمره» واوًا. يظهر في «صَبًّا» ساكنان مختلفان، الباء الأولى من التشديد ثم نون التنوين.',
    ],
    [
      'فألفي ملء ساحته قبولا',
      'وأبصر في مسالكه اهتماما',
      'فَ أُلْ فِي مِلْ|ءَ سَا حَ تِ هِي|قَ بُو لَا',
      'وَ أُبْ صِ رُ فِي|مَ سَا لِ كِ هِهْ|تِ مَا مَا',
      'جرّب وصل «مسالكه» بمصدر الفعل «اهتمّ». أيّ صوت يسقط؟',
      'انفصلت همزة «مِلْءَ» عن لامها عند حدّ التفعيلة. وفي «مسالكهِ اهتمامًا» سقطت همزة الوصل فاجتمعت هاء الضمير المتحرّكة والهاء الساكنة من المصدر.',
    ],
    [
      'وألمح في طويته عتابا',
      'وأقرأ في محيّاه كلاما',
      'وَ أَلْ مَ حُ فِي|طَ وِيْ يَ تِ هِي|عِ تَا بَا',
      'وَ أَقْ رَ أُ فِي|مُ حَيْ يَا هُو|كَ لَا مَا',
      'فكّ الياء المشدّدة في الكلمتين، ثم جرّب مقدار المدّ في هاء الضمير.',
      'في «طَوِيَّته» و«مُحَيَّاه» ياء ساكنة فأخرى متحرّكة. يستقيم العجز في هذا الوجه بإشباع ضمّة هاء «محيّاهُ» بعد الألف. هذا توجيه إنشادي لهذا الموضع يُراجع مع المعلّمة.',
    ],
    [
      'فألبس فيه ظلًّا شاعريا',
      'وأرجع فيه كالماضي غلاما',
      'فَ أَلْ بَ سُ فِي|هِ ظِلْ لَنْ شَا|عِ رِيْ يَا',
      'وَ أَرْ جِ عُ فِي|هِ كَلْ مَا ضِي|غُ لَا مَا',
      'تأمّل الصفة المنسوبة في آخر الصدر، ثم صِل الكاف بأل التعريف في العجز.',
      'قُرئ آخر الصدر بالوقف على «شاعريًّا» مع فكّ ياء النسب. وفي «كالماضي» تُوصَل الكاف باللام الساكنة.',
    ],
    [
      'وكم من قصّة مثلت فيه',
      'شفت بدءًا ولم تحمد ختاما',
      'وَ كَمْ مِنْ قِصْ|صَ تِنْ مَثْ ثَلْ|تُ فِي هِي',
      'شَ فَتْ بَدْ ءَنْ|وَ لَمْ تُحْ مَدْ|خِ تَا مَا',
      'أين تنتهي الصاد الأولى؟ جرّب إسناد «مثّلتُ» إلى المتكلّم، كما في «سعيتُ».',
      'في «قِصَّةٍ» صادان، وتُسمع التاء ونون التنوين. رجّحنا «مَثَّلْتُ» مع استمرار صوت المتكلّم وأشبعنا هاء «فيهِ» آخر الصدر. قُرئ العجز «شَفَتْ بَدْءًا وَلَمْ تُحْمَدْ خِتَامًا». الرسم قليل الضبط، والوزن وحده لا يعيّن كلّ حركة.',
    ],
  ]
  const analyse = part => part.split('|').map(group => {
    const sounds = group.split(' ')
    const pattern = sounds.map(s => s.length === 2 ? '1' : '2').join('')
    return { sounds, pattern, foot: patterns[pattern] }
  })
  function half(part, label) {
    return '<h4>' + label + '</h4>' + analyse(part).map(({sounds,pattern,foot},index) => {
      const role = index < 2 ? 'الحشو' : label === 'الصدر' ? 'العَروض' : 'الضَّرْب'
      const marks = [...pattern].map(k => k === '1' ? 'ب' : 'ـ').join(' ')
      return '<div class="box"><b>' + esc(sounds.join(' · ')) +
        '</b><br><span role="img" dir="rtl" aria-label="' +
        [...pattern].map(k => k === '1' ? 'قصير' : 'طويل').join('، ') +
        '">' + marks + '</span><br>' + esc(foot) + ' · ' + role +
        (pattern === '1222' ? ' · عَصْب' : '') + '</div>'
    }).join('')
  }
  function details(row) {
    if (row?.id !== 'f2-251') return ''
    return '<section aria-label="ورشة العَروض"><h2>كيف نَزِنُ القطعة؟</h2>' +
      '<p>المفيد، الفصل الثاني، ص ٢٥٥. اكتب الأبيات السبعة بحسب النطق، ثم حلّل الأوّل والأخير كاملين. ابدأ بالمحاولة قبل فتح التلميح أو التقطيع المقترح.</p>' +
      '<p>راجع المفيد ف٢ ص ٢٥٥ والنموذج في ف١ ص ١١٠ في كتابك.</p>' +
      '<p>اقرأ المقاطع من اليمين. يرمز «ب» إلى مقطع قصير و«ـ» إلى طويل. تفصل النقطة بين المقاطع، وقد تنقسم الكلمة بين تفعيلتين.</p>' +
      verses.map(([a,b,c,d,hint,note],j) =>
        '<article><h3>البيت ' + N(j+1) + '</h3><p>' + esc(a) + '<br>' + esc(b) + '</p>' +
        D('تلميح للبيت ' + N(j+1),esc(hint)) +
        D('اعرض تقطيع البيت ' + N(j+1),
          '<p>' + esc(note) + '</p><div class="split"><div>' + half(c,'الصدر') +
          '</div><div>' + half(d,'العجز') + '</div></div>' +
          (j===0 || j===6 ? '<p>الوافر التام. في كلّ شطر تفعيلتان في الحشو ثم فَعُولُنْ في نهايته. العَروض والضَّرْب مقطوفان.</p>' +
            (j===0 ? '<p>سَلِمَ الحشو كلّه في هذا البيت.</p>' : '<p>دخل العَصْب التفعيلات الأربع في الحشو، فسكنت اللام في مُفَاعَلْتُنْ.</p>') : '')) +
        '</article>'
      ).join('') + D('كيف يثبت البحر بالمقارنة؟',
        '<p>في الأوّل تظهر مُفَاعَلَتُنْ سالمة. وفي الأخير صارت مُفَاعَلْتُنْ بتسكين الخامس، وهو العَصْب. تساوي هذه الصورة مَفَاعِيلُنْ صوتًا. يحسم المقارنة وجود ثلاث تفعيلات في كل شطر، وآخرها فَعُولُنْ، مع ظهور الصورة السالمة في القطعة. أمّا الهزج في نماذج الكتاب فله تفعيلتان في كل شطر.</p>' +
        '<p>العَروض خاتمة الصدر، والضَّرْب خاتمة العجز. وفي القَطْف يسكن الخامس ويسقط السبب الخفيف الأخير من مُفَاعَلَتُنْ، فيبقى مُفَاعَلْ وهو بوزن فَعُولُنْ.</p>' +
        '<p>للتقويم المقترح أربع درجات لكلّ من البيتين المطلوبين. درجة للرسم بحسب الوصل، وأخرى لحدود التفعيلات، وثالثة لتسمية البحر وتحديد العَروض والضرب، ورابعة لتعليل سلامة الحشو أو تغيّره.</p>') +
      '<small>توجيه بَيان للمراجعة. راجع الكتابة والوزن في المفيد، الفصل الأوّل ص ١٠٦–١١١، والمقارنة في الفصل الثاني ص ٢٤٦–٢٤٨.</small></section>'
  }
  return {verses,analyse,details}
})()
function prosodyDetails(row) {
  return bayanMetre.details(row)
}

const PATH_VERSION="f07a2db2cb92dce2";
;
// ---- path-model.js ----
// Core bank and progression rules. No DOM, network, storage or system clock here.
const PathModel = (() => {
 const levels=['دعم','متوسط','متقدّم']
 const stage={pre:'تشخيص قبلي',model:'مثال محلول',practice:'تدريب موجّه',post:'تطبيق ختامي',exit:'بطاقة خروج',retry:'إعادة قياس',review:'مراجعة مؤجّلة'}
 const defaults={threshold:80,required:2,days:[1,3,7]}
 const edition={m1:'الأولى ٢٠٢٦',m2:'الأولى ٢٠٢٢',f1:'الأولى ٢٠٢٦',f2:'الأولى ٢٠٢٦'}
 const source=row=>(row.book[0]==='m'?'المؤنس':'المفيد')+' · الفصل '+(row.book[1]==='1'?'الأول':'الثاني')+' · '+edition[row.book]+' · بداية الدرس ص '+N(row.p)
 function rubric(x){
  const [name,weak,part,full]=Array.isArray(x)?x:[x]
  return {name,essential:true,points:[0,1,2],descriptions:[
   weak||'غاب المطلوب أو خالف الشاهد.',
   part||'تحقّق بعض المطلوب مع نقص في الدقة أو الدليل.',
   full||'تحقّق «'+name+'» كاملًا وفق سياق المهمة.']}
 }
 function finish(x){
  x.max=x.rubric.reduce((v,c)=>v+c.points.at(-1),0)
  x.partial=x.rubric.length>1||x.rubric.some(c=>c.points.length>2)
  x.version=PATH_VERSION
  return x
 }
 function words(s){return s.trim().split(/\s+/u).filter(w=>/[\p{L}\p{N}]/u.test(w)).length}
 function score(item,marks){
  if(marks.length!==item.rubric.length||!item.rubric.every((r,i)=>r.points.includes(marks[i])))throw Error('أكمل تقدير كل معيار.')
  const k=marks.reduce((a,b)=>a+b,0)
  return {k,max:item.max,essential:item.rubric.every((r,i)=>!r.essential||marks[i]>0)}
 }
 function practice(row,index,level){
  if(row.id!=='m1-16')return practiceBank(row,index,level)
  return [0,1,2].map(n=>{
   const [ref,q,a]=items[[2,14,26][index]+3*level+n]
   return {id:[row.id,index,level,n,'poem'].join('/'),ref:'الأبيات '+ref,q,a,hint:poemHintFor(q),
    passage:passageForVerseRange(ref),criteria:poemRubricFor(q),index,level}
  })
 }
 function feedback(row,i,item,entry){
  const f={},key=item.a,choice=item.options,ex=row.axes[i][2]
  if(!choice)return f
  const evidence=!!item.passage
  const norm=t=>t.normalize('NFC').replace(/[\u064b-\u065f\u0670]/gu,'').replace(/[أإآ]/g,'ا')
  const claim=new Set(norm(evidence?practiceCases[row.id][i][3].slice(1):item.q).split(/[^ء-ي]+/).filter(x=>x.length>3))
  const matches=line=>norm(line).split(/[^ء-ي]+/).filter(x=>claim.has(x)).length
  const lines=evidence?ex.split(/(?<=\.)\s+/u):[]
  const weight=Math.max(0,...lines.map(matches))
  const sentence=weight>=2?lines.filter(s=>matches(s)>0).join(' '):ex
  const closeRead=evidence&&(item.rationale.startsWith('تنقصنا')?
   'ما الذي ثبت في الفقرة، وما الذي لم تذكره عن '+practiceCases[row.id][i][5]+'؟':
   'وازن بين حدود الدعوى وقول الشرح «'+sentence+'».')
  const clue=evidence?{
   'يؤيّدها الشرح':'تشابه الألفاظ قد يوحي بالتأييد. ابحث عن عبارة تثبت الدعوى بكل قيودها.',
   'يناقضها الشرح':'غياب التفصيل قد يبدو نفيًا. ابحث عن نصّ يثبت العكس قبل أن تحكم بالتناقض.',
   'لا يكفي الشرح للحكم عليها':'قد يختلف التعبير وتبقى الدلالة واضحة. قارن معنى الجملة بما يقرره الشرح، حتى إن اختلف اللفظ.'
  }:entry.wrong
  for(const v of choice){
   if(v===key){
    f[v]=evidence?item.rationale:'يستقيم المعنى باختيار «'+key+'». '+ex
    if(row.id==='f1-14'&&i===1&&!evidence)f[v]='«المصدر» يسمّي الحدث الذي نتعجّب منه. في «ما أشدَّ اخضرارَ الحقلِ!» وقع «اخضرارَ» مفعولًا به منصوبًا للفعل المساعد، وفاعله ضمير مستتر. صُغ الآن تعجبًا من ازدحام الميناء.'
   }else{
    f[v]=clue?.[v]
    if(f[v])f[v]+=' '+(evidence?closeRead:entry.recallHint|| (row.id==='f1-14'&&i===1?'':'أعد قراءة موضع الفراغ. '+entry.hint))+' جرّب اختيارًا آخر.'
   }
  }
  return f
 }
 function guided(row,i,level,e,base){
  return practice(row,i,level).map((p,n)=>{
   const binary=!!p.options
   const c=binary?{name:'اختيار البديل الموافق للسياق',essential:true,points:[0,2],descriptions:['اختيار يخالف السياق.','اختيار يوافق السياق.']}:
    rubric(['استيفاء المطلوب في «'+row.axes[i][0]+'»','لم يُحدَّد المطلوب أو خولف النص.','تحقّق جزء صحيح من المطلوب وبقي جزء أو قيد غير مستوفى.','إجابة مستوفية وفق المفتاح أو بديل مكافئ.'])
   if(!binary&&row.id==='m2-136'&&level===2&&n===0)Object.assign(c,rubric(['بناء المشهد','لم تظهر عقبة ولا فعل يمهّد للنهاية.','عرض عقبة أو فعل الشخصية دون صلة سببية كافية.','عقبة واضحة وفعل من الشخصية يعالجها ويمهّد للخاتمة.']))
   // Closed recall with one fact differs from an open answer with two
   // independently checkable components. Never infer the scale from its prose.
   const splitSupport=row.id!=='m1-16'&&(Object.hasOwn(supportCriteria,base.axis)||['m2-124/1','m2-132/1'].includes(base.axis))
   if(!binary&&(row.id==='m1-16'&&i===0&&level===0||level===1&&!n&&['m1-143/0','m1-115/1','m1-63/0','m1-146/1','m1-153/0','m1-76/0','m1-153/1','f1-68/0','f1-77/0','f1-77/2','f1-110/1','f1-115/0','f1-115/1','m2-138/0','m2-140/0','f2-165/1','f2-236/0','f2-236/1','f2-239/1','f2-251/0','f2-251/1'].includes(base.axis)))
    Object.assign(c,{name:'تحديد الجواب في «'+row.axes[i][0]+'»',points:[0,2],descriptions:['غاب الجواب أو لم يوافق السياق.','تحديد صحيح بحسب نصّ السؤال، وتُقبل عبارة مكافئة.']})
   if(!binary&&!level&&!n&&row.id!=='m1-16'){
    if(splitSupport)Object.assign(c,rubric(['استيفاء عناصر «'+row.axes[i][0]+'»','غابت الأجزاء الصحيحة.','ورد جزء صحيح من الإجابة وبقي المطلوب الآخر. '+p.criteria,'استوفى جميع العناصر وفق المفتاح أو ما يكافئه.']))
    else Object.assign(c,{name:'تعيين المطلوب في «'+row.axes[i][0]+'»',points:[0,2],descriptions:['غاب التحديد الصحيح أو خالف الشاهد.','تحديد صحيح أو عبارة تؤدي معناه.']})
   }
   const original=p.criteria
   return finish({...base,...p,stage:'practice',source:'تدريب بَيان على موضع من الكتاب · '+(p.ref||base.ref),
    stimulus:p.passage||'',rubric:[c],feedback:feedback(row,i,p,e),independent:false,
    criteria:binary?p.criteria:c.descriptions.map((x,i)=>N(c.points[i])+' · '+x).join(' / '),keyDetail:binary?'':original,
    exposure:'practice/'+p.id,alternatives:binary?[p.a]:base.alternatives})
  })
 }
 function bank(row,index,level,phase,entry){
  const axis=row.axes[index],key=row.id+'/'+index
  const base={lesson:row.id,index,axis:key,level,stage:phase,skill:entry.skill,ref:source(row),refs:entry.refs,
   alternatives:['تُقبل صياغة مكافئة، ورأي مخالف متى فسّر صاحبه علاقته بالشواهد.']}
  if(phase==='practice')return guided(row,index,level,entry,base)
  if(phase==='model'||phase==='exit'){
   const example=practice(row,index,level)[0],poem=row.id==='m1-16'
   const ex=poem?V[axes[index][1]-1][2]:axis[2]
   const model=phase==='model'
   return [finish({...base,id:[key,phase,level].join('/'),source:'شرح بَيان · '+base.ref,independent:false,
    exposure:key+'/'+phase,stimulus:model?(example.passage||axis[1]||''):'في «'+axis[0]+'»',
    q:model?example.q:entry.exit,
    exitTip:model?'':level===0?'قبل أن تكتب، استرجع الخطوة التي استعملتها في المثال. '+entry.model:level===2?'بعد إجابتك، اقترح تغييرًا واحدًا يجعلها غير مناسبة، وعلّل حكمك.':'',
    a:model?example.a:entry.exitKey,
    hint:entry.hint,rationale:model?entry.model:entry.hint,context:ex,
    alternatives:model?base.alternatives:['يُقبل جواب يحقّق المطلوب نفسه ويوافق سياق البطاقة.'],
    rubric:[rubric(model?'تفسير الإجابة':['تطبيق المهارة في بطاقة الخروج','غاب الجواب أو خالف معطيات البطاقة.','بدأ الحل بداية صحيحة وبقي جزء من المطلوب أو خطأ في التطبيق.','استوفى المطلوب بما يوافق المفتاح أو ببديل تؤيده المعطيات.'])]})]
  }
  const ns={pre:[0],post:[1],retry:[2],review:[3,4,5]}[phase]
  if(!ns||!levels[level])throw Error('مرحلة أو مستوى غير معرّف')
  const make=(n,opts)=>{
   const [stimulus,answer,over={}]=entry.cases[n]
   const o={...entry,stimulus,answer,...over,...opts}
   const alternatives=key==='f1-14/0'?
    [entry.accept,'يُقبل وجه آخر في هامش ص ١٨. الفعل ماضٍ جامد جاء على صورة الأمر، والاسم مجرور لفظًا بالباء الزائدة، مرفوع محلًّا على الفاعلية. يكفي أحد الوجهين مع ضبط الاسم وبيان موقعه في الصيغتين.']:
    [entry.accept]
   if(key==='f1-14/0')o.answer=o.answer.replace('مجرور لفظًا بالباء الزائدة، مرفوع محلًّا على الفاعلية.',
    'اسم مجرور بالباء، وشبه الجملة في محل نصب مفعول به والفاعل ضمير مستتر، وفق متن ص ١٨.')
   if(entry.sources)alternatives.push(...entry.sources[n].map(([title])=>'مرجع المراجعة · '+title))
   const criteria=o.criteria.map(rubric)
   const neutral={
    'm1-159/0':['تحديد الفارق بين الموقفين'],
    'm2-76/1':['مقارنة الدليل بالردّ عليه'],
    'f1-14/1':['اختيار بناء سليم وضبط أجزائه','تعليل اختيار طريقة الصياغة'],
    'f1-33/1':['صيغة الحكم وضبط المخصوص','تفسير صورة اسم الإشارة ووظيفته'],
    'f1-23/0':['ضبط اسمي الخُلُق','تقدير العامل وحكمه'],
    'f1-23/1':['اختيار الضمير والضبط','تفسير العلامة في كل صياغة'],
    'f1-53/1':['سلامة الصيغة والجذر','تفسير أثر الزيادة في المعنى'],
    'f1-70/2':['دقة التحويل وضبط الاسم','تمييز الحكم من صاحبه'],
    'f1-77/1':['ترتيب الطرفين وضبطهما','تفسير ما يبرزه الترتيب'],
    'f1-110/1':['المقاطع وحدود التفعيلة','تحديد موضع التغيير وسببه'],
    'f1-115/1':['تعيين الحدود والنطق','تفسير الفرق وضبط موقعه'],
    'f2-176/0':['تطبيق افتعل على الجذر','تفسير ما طرأ على الصيغة'],
    'f2-124/2':['إعراب غير وسوى','تفسير علامة الاسم التالي'],
    'f2-165/1':['صياغة الجواب','تعليل الوصل بين الجزأين'],
    'f2-181/0':['تقدير الأصلين','بيان التغيّر وسببه'],
    'f2-188/0':['صياغة الفعل وضبطه','تفسير حكم التحويل'],
    'f2-188/1':['ضبط الأمر بالوجهين','تفسير اختلاف البداية'],
    'f2-200/1':['ضبط الفعل وتعليله','الغرض بدليل المقام'],
    'f2-246/0':['التقطيع المنطوق','مقارنة العدد بالنظري'],
    'f2-246/1':['ضبط النهاية وتقطيعها','تفسير الفرق بين التغييرين'],
    'f2-251/1':['إعراب الاسمين وضبطهما','أثر اللقب في الطلب'],
    'f2-251/2':['وظيفة الهمزتين','الوزن والزيادة','أثر الحرف في الحجة']
   }[key]
   if(neutral)criteria.forEach((c,j)=>c.name=neutral[j]||c.name)
   const challenge=entry.challenge
   let extra=''
   if(level===2&&!opts&&!o.words&&row.id!=='m2-136'){
    extra=' '+challenge+' استند إلى تفصيل محدّد لتفسير النتيجة.'
    criteria.push({...rubric(['تعليل النتيجة بدليل من التطبيق','غاب التعليل أو خالف المعطيات.','ذكر نتيجة معقولة وأغفل دليلها أو أثر التغيير.','بيّن النتيجة وربطها بتفصيل دقيق يفسّرها في المثال.']),essential:false})
   }
   if(level===2&&!opts&&o.words)extra=' '+challenge+' ناقش سبب اختيارك شفويًا بعد التنقيح، واكتب الملخص وحده في حقل الإجابة.'
   if(level===2&&!opts&&row.id==='m2-136')extra=' '+challenge
   if(extra)alternatives.push((o.words?'مناقشة خارج عدد الكلمات · ':row.id==='m2-136'?'التنقيح ضمن سلم القصة · ':'دليل تقدير التعمّق · ')+entry.depth)
   const steps=level===0&&!opts?entry.scaffold+' راجع «'+criteria[0].name+'» ثم «'+criteria[1].name+'». ':''
   const variant=opts?'short':n
   return finish({...base,id:[key,phase,level,variant].join('/'),exposure:exposure(key,variant),
    ...(entry.sources?{citations:entry.sources[n]}:{}),
    ...(entry.objections?{paired:true}:{}),
    source:entry.sources?'مهمّة من إعداد بَيان تعتمد النصّ والشاهد المبينين أدناه':o.source||'نصّ أو موقف موازٍ من إعداد بَيان',stimulus:o.stimulus,q:steps+o.ask+extra,
    a:o.answer,alternatives,hint:o.hint,words:o.words,independent:!opts,variant,rubric:criteria,
    rationale:'',
    criteria:criteria.map(c=>c.name).join(' · ')})
  }
  const list=ns.map(n=>make(n))
  if(phase==='post'&&level===2&&entry.short)list.push(make(1,entry.short))
  return list
 }
 function exposure(key,n){return key+(key==='m2-138/0'?'/cited/':'/')+n}
 function progress(history,now,config=defaults){
  // The old written dialogue log stays readable, but cannot prove oral performance.
  const records=history.filter(x=>x.independent&&(x.axis!=='m2-140/0'||x.by==='المستمع · أداء شفهي')&&
   (x.axis!=='m2-138/0'||x.exposure?.startsWith('m2-138/0/cited/')))
  const successful=x=>x.essential&&x.k*100>=config.threshold*x.max
  let wins=[],step=0,due=0
  for(const x of records){
   if(!successful(x)){wins=[];step=0}
   else{
    if(!wins.some(y=>y.exposure===x.exposure))wins.push(x)
    if(x.delayed)step=Math.min(step+1,config.days.length-1)
   }
   due=x.at+config.days[step]*86400000
  }
  const done=records.filter(x=>x.delayed).length>=config.days.length
  if(done)due=0
  const mastered=wins.length>=config.required&&wins.some(x=>x.delayed)
  const failed=records.length>0&&!wins.length
  const state=mastered?'متقن':failed?'يحتاج تدريبًا':wins.length?'نجاح مستقل':history.length?'تعلّم بمساعدة':'لم تُقَس'
  const next=mastered?'جرّب مهمة أعمق وادفع اعتراضًا بدليل.':failed?'راجع المثال القصير ثم أعد القياس بمثير جديد.':
    wins.length?'يلزم نجاح مستقل ثانٍ ومراجعة مؤجّلة مع استيفاء المعايير الأساسية.':'ابدأ بتشخيص قصير دون مساعدة.'
  return {state,next:done?'اكتملت المراجعات الثلاث. استخدم نصًا جديدًا مع المعلّم للقياس اللاحق.':next,done,wins:wins.length,step,due,ready:!!due&&now>=due,mastered,failed}
 }
 return {bank,exposure,progress,score,defaults,stage,levels,words,source}
})()
function bankFor(row,index,level,phase='practice'){
 const entry=PathData[row.id+'/'+index]
 // Other lessons may be queried by the old planning and materials tools.
 if(!entry&&phase==='practice'&&row.id!=='m1-16')return practiceBank(row,index,level)
 return PathModel.bank(row,index,level,phase,entry)
}

;
// ---- path.js ----
// Local records have a separate namespace. Answers never enter localStorage.
const PathData=Object.create(null)
const Learning=window.Learning=(()=>{
 const M=PathModel, stages=Object.keys(M.stage), cfg={...M.defaults}
 const row=()=>isPoem?catalog.find(x=>x.id==='m1-16'):course
 const lesson=()=>row().id, route=k=>isPoem?openTool(k):toolC(k)
 const now=()=>Date.now(), localKey='skills.1', tmpKey='bayan-session:'+new URL('.',location.href).pathname
 const reserved=q=>data.active?.[q.exposure]>now()||Object.values(session.practice||{}).some(f=>!f.show&&now()<f.end&&f.tasks.some(t=>t.exposure===q.exposure))
 const locked='المثير جزء من تدريب مؤقّت جارٍ على هذا الجهاز. أكمل تسليم التدريب أو انتظر انتهاء وقته.'
 let lost=false,unreadable=false,unsaved=false
 function read(){
  try{
   const x=JSON.parse(bayanShelfStore.getItem(localKey)||'{"profiles":{},"revealed":{}}')
   if(!x?.profiles||!x.revealed||Object.values(x.profiles).some(p=>!Array.isArray(p.log)||!p.seen))throw Error()
   // Earlier banks reused the same text across all four skills.
   if(!x.split251){
    const old=Object.keys(x.revealed).concat(...Object.values(x.profiles).map(p=>Object.keys(p.seen)))
    for(const id of old)if(/^f2-251\/[012]\/[0-5]$/.test(id))x.revealed['f2-251/3/'+id.at(-1)]=true
    x.split251=true
   }
   return x
  }catch{unreadable=lost=true;return {profiles:{},revealed:{}}}
 }
 let data=read(), session={code:'١',drafts:{}}
 try{const x=JSON.parse(sessionStorage.getItem(tmpKey));if(x?.code&&x.drafts)session=x}catch{unsaved=true}
 function keep(){try{sessionStorage.setItem(tmpKey,JSON.stringify(session));unsaved=false}catch{unsaved=true}}
 function save(){
  if(!unreadable)try{bayanShelfStore.setItem(localKey,JSON.stringify(data));lost=false;return true}catch{lost=true}
  return false
 }
 function warning(){
  return (lost?'<p role="alert">تعذّر حفظ سجلّ المهارة. تبقى التغييرات مؤقتة، نزّل السجل قبل المغادرة.</p>':'')+
   (unsaved?'<p role="alert">تعذّر حفظ المسودة في الجلسة. انسخ إجابتك قبل إغلاق الصفحة.</p>':'')
 }
 const current=()=>data.profiles['p'+session.code]??={log:[],seen:{}}
 const history=key=>current().log.filter(x=>x.axis===key)
 const progress=key=>M.progress(history(key),now(),cfg)
 const code=()=>esc(session.code)
 const uid=()=>Math.random().toString(36).slice(2)+'-'+now()
 const key=()=>lesson()+'/'+s.index
 const state=()=>({index:0,level:1,n:0,phase:'pre',legacy:false,view:'task',feedback:'',sheet:null})
 let s=state(), teacher=true, exam=null
 const loads=new Map()
 function load(id){
  if(PathData[id+'/0'])return Promise.resolve()
  if(!loads.has(id))loads.set(id,new Promise((ok,fail)=>{
   const script=document.createElement('script')
   script.src='banks/'+id+'.js'
   script.onload=()=>{if(PathData[id+'/0'])ok();else fail(Error('version'))}
   script.onerror=()=>fail(Error('load'))
   document.head.appendChild(script)
  }).catch(e=>{loads.delete(id);throw e}))
  return loads.get(id)
 }
 const btn=(label,fn,kind='')=>B(label,'Learning.'+fn,kind)
 const action=x=>'<div class="actions noprint">'+x+'</div>'
 const role=()=>teacher?'مساحة المعلّم':'معاينة الطالب'
 const today=()=>[...new Set(current().log.map(x=>x.axis))].filter(k=>progress(k).ready)
 const tools=k=>isPoem?'openTool('+k+')':'toolC('+k+')'
 function home(old){
  s=state()
  if(classroom)return old
  const list=today()
  let next=row().axes.findIndex((a,i)=>!progress(lesson()+'/'+i).mastered)
  if(next<0)next=0
  const selected=list.find(k=>k.startsWith(lesson()+'/'))
  if(selected)next=Number(selected.split('/')[1])
  const target=lesson()+'/'+next, p=progress(target)
  const start=selected?'review':p.failed?'model':p.wins?'exit':history(target).length?'post':'pre'
  const heading='<div class="heading"><h2 class="section">'+role()+'</h2>'+btn(teacher?'معاينة الطالب':'العودة للمعلّم','toggle()','plain')+'</div>'
  const common=btn('تقدّمي ومراجعة اليوم · '+N(list.length),"open('log')")+btn('ملف الطالب · '+code(),'profile()','plain')+btn('تدريب الدبلوم',"open('exam')")
  return '<div class="pathHome">'+heading+warning()+(teacher?
   '<div class="lessonDesk private"><div class="deskLead"><span class="eyebrow">تعلّم بمشاركة الصف</span><h3>هل أصاب المصنّف؟</h3><p>اقترحوا عبارة، وافحصوا اختيار الذكاء الاصطناعي بدليل من الدرس.</p><div class="actions"><button class="primary" onclick="TeacherDesk.start()">فتح النشاط</button><button onclick="TeacherDesk.start(3)">سجلّ الحصّة</button></div></div><div class="deskLinks">'+
    B(ic(ico[7])+' تحضير الحصّة',tools(7))+B(ic(ico[2])+' استمع للدرس',isPoem?'i=1;openTool(2)':'toolC(2)')+
    B(ic(ico[6])+' ورقة العمل',tools(6))+btn(ic(ico[5])+' بناء اختبار ومحاكاة','open("exam")')+'</div></div>'+
    '<div class="deskRecord">'+btn('سجل المهارات','open("log")')+btn('تصحيح محاولة','resumeGrade()')+btn('ملف الطالب · '+code(),'profile()')+'</div>'+old:
   '<section class="pathCard"><small>المحور '+N(next+1)+' · '+p.state+'</small><h3>'+esc(row().axes[next][0])+'</h3>'+
   action(btn('ابدأ · '+M.stage[start],"go('"+start+"',"+next+")",'primary')+btn('تدريب موجّه',"go('practice',"+next+")")+btn('تطبيق مستقل',"go('post',"+next+")")+B('استمع للدرس',isPoem?'i=1;openTool(2)':'toolC(2)'))+
   '<small>'+p.next+'</small></section>'+action(common)+
   D('الشرح والقراءة والأنشطة',action([0,1,2,3,4].map(j=>B(ic(ico[j])+names[j],tools(j))).join('')+(isPoem?btn('أسئلة القصيدة','old()'):''))))+'</div>'
 }
 function dashboard(){if(isPoem)window.home();else lessonC()}
 function toggle(){if(!classroom){teacher=!teacher;dashboard()}}
 function profilePicker(){
  if(classroom)return
  modal('<h2>ملف الطالب</h2><p>استخدم رمزًا مستعارًا على هذا الجهاز. يستطيع مستخدم الجهاز نفسه فتح الملفات. لا تدخل اسمك.</p>'+
   '<label>رمز الملف<input id="pathWho" maxlength="16" autocomplete="off" value="'+code()+'"></label>'+
   action(btn('فتح الملف','switchTo()','primary')+btn('مسح مسودّات هذا الملف','clearDrafts()')))
 }
 function switchTo(){
  const v=$('#pathWho').value.trim()
  if(!v||classroom)return
  session.code=v;keep();closePop();dashboard()
 }
 function clearDrafts(){
  if(!classroom&&confirm('مسح مسودات هذا الملف من الجلسة؟')){
   for(const k in session.drafts)if(k.startsWith(JSON.stringify(session.code)+'|'))delete session.drafts[k]
   keep();closePop();dashboard()
  }
 }
 const item=()=>bankFor(row(),s.index,s.level,s.phase)[s.n]
 const taskFamily=version=>typeof equivalentTaskVersion==='function'?equivalentTaskVersion(version):version
 const draftKey=q=>JSON.stringify(session.code)+'|'+taskFamily(q.version)+'|'+q.id
 function draft(q){
  const k=JSON.stringify(session.code)+'|'+taskFamily(q.version)+'|'+q.exposure
  session.tokens??={}
  return session.drafts[draftKey(q)]??={text:'',token:session.tokens[k]??=uid(),submitted:false}
 }
 function expose(q){
  const d=draft(q),p=current()
  if(q.independent&&q.level===0&&!data.revealed[q.exposure]){data.support??={};data.support[q.exposure]=true;save()}
  if(!p.seen[q.exposure]){p.seen[q.exposure]=d.token;save()}
  keep()
 }
 // Help in a different view or profile can affect an unfinished attempt.
 // Do not touch a submitted attempt or a stimulus that has never been shown.
 const exposures=k=>Array.from({length:6},(_,n)=>M.exposure(k,n))
 const busy=k=>exposures(k).some(exposure=>reserved({exposure}))
 const unfinished=k=>exposures(k).filter(x=>!data.revealed[x]&&Object.values(data.profiles).some(p=>p.seen[x]&&p.seen[x]!=='closed'))
 function learnWithHelp(k){
  const used=unfinished(k)
  if(!used.length)return
  for(const x of used)data.revealed[x]=true
  save()
 }
 function unlockPlan(i){
  const k=lesson()+'/'+i
  if(!teacher||classroom||busy(k)||!row().axes[i])return
  learnWithHelp(k)
  const root=$('.axisPlans')
  if(!root)return
  root.outerHTML=plan()
  const card=$('[data-plan="'+i+'"]')
  if(card){card.open=true;card.querySelector('summary').focus()}
 }
 function independent(q,d){
  const p=current()
  return !lost&&q.independent&&(q.level===0||!data.support?.[q.exposure])&&
    (!q.paired||!data.spoken?.[q.exposure]||data.spoken[q.exposure]===d.turnId)&&!d.help&&!d.edited&&!data.revealed[q.exposure]&&
    p.seen[q.exposure]===d.token&&!p.log.some(x=>x.exposure===q.exposure)&&
    (q.stage!=='review'||(progress(q.axis).ready&&d.due))
 }
 function open(view){
  s.view=view;s.legacy=false
  route(5)
 }
 function old(){s.legacy=true;route(5)}
 function go(phase,index=s.index,level=s.level,n){
  const k=lesson()+'/'+index
  let spent=false
  if(phase==='review'&&n==null){
   const ids=[3,4,5].map(v=>M.exposure(k,v))
   const can=x=>!data.revealed[x]&&!reserved({exposure:x})
   const opened=ids.findIndex(x=>can(x)&&current().seen[x]&&current().seen[x]!=='closed')
   n=opened>=0?opened:ids.findIndex(x=>can(x)&&!current().seen[x])
   if(n<0){spent=true;n=0}
  }
  s={...state(),phase,index,level,n:n??0,spent}
  if(!isPoem){group=index;tier=level}
  if((isPoem?page:tabNo)===5)refresh()
  else open('task')
 }
 function fresh(){
  const p=progress(key())
  for(const ph of p.ready?['review','post','retry','pre']:['post','retry','pre','review']){
   if(ph==='review'&&!p.ready)continue
   const list=bankFor(row(),s.index,s.level,ph)
   const n=list.findIndex(q=>q.independent&&!current().seen[q.exposure]&&!data.revealed[q.exposure]&&!reserved(q))
   if(n>=0)return go(ph,s.index,s.level,n)
  }
  modal('<h2>اكتملت المثيرات المتاحة الآن</h2><p>حافظ على التدريب، وانتظر المراجعة المؤجّلة أو اطلب من معلمك نصًا جديدًا. التكرار لا يثبت الإتقان.</p>')
 }
 function newMeasure(index){
  s.index=index;s.level=1
  const retry=bankFor(row(),index,1,'retry')[0]
  if(!current().seen[retry.exposure]&&!data.revealed[retry.exposure]&&!reserved(retry))return go('retry',index,1)
  return fresh()
 }
 function refresh(){
  if(!$('.panel'))return
  if(isPoem)draw();else renderC()
  const h=$('#pathTitle')
  if(h){h.focus({preventScroll:true});if(h.getBoundingClientRect().top<0)h.scrollIntoView({block:'start'})}
 }
 function render(){
  if(classroom)return '<h3>تدريب صفي</h3>'+row().axes.map((a,i)=>box(esc(isPoem?axes[i][3]:a[5]))).join('')
  if(s.legacy&&isPoem)return action(btn('مسار التعلّم','go("pre")'))+legacyExam()
  if(s.legacy&&teacher&&!isPoem)return action(btn('العودة إلى المحاكاة','open("exam")'))+examBuilder()
  if(!PathData[lesson()+'/0']){
   const id=lesson()
   load(id).then(()=>{if($('#pathLoad')&&row()?.id===id)refresh()}).catch(()=>{if($('#pathLoad'))$('#pathLoad').innerHTML='تعذّر تحميل أنشطة الدرس. '+btn('إعادة المحاولة','refresh()')})
   return '<p id="pathLoad" role="status">جارٍ تجهيز المسار…</p>'
  }
  const content=s.view==='log'?ledger():s.view==='exam'?simulator():task()
  return '<div class="learning" data-view="'+s.view+'" dir="rtl"><div class="noprint pathMeta"><b>'+role()+' · '+code()+'</b>'+
   btn('تبديل الملف','profile()','plain')+btn(s.view==='task'?'تقدّمي':'التدريب',s.view==='task'?'open("log")':'go("practice")','plain')+'</div>'+
   warning()+content+'</div>'
 }
 function selectors(q){
  const ix=(label,v,sel)=>btn(esc(label),v,sel?'selected':'').replace('<button ','<button aria-pressed="'+!!sel+'" ')
  return '<div class="noprint"><div class="pathChoices"><label>المحور<select id="pathAxis" onchange="Learning.go(\''+s.phase+'\',+this.value)">'+
   row().axes.map((a,i)=>'<option value="'+i+'" '+(i===s.index?'selected':'')+'>'+N(i+1)+(q.independent?'':' · '+esc(a[0]))+'</option>').join('')+'</select></label>'+
   '<div role="group" aria-label="المستوى">'+action(M.levels.map((v,i)=>ix(v,"go('"+s.phase+"',"+s.index+','+i+')',s.level===i)).join(''))+'</div></div>'+
   '<div class="pathStages" role="group" aria-label="مراحل التعلّم">'+stages.map(p=>ix(M.stage[p],"go('"+p+"')",s.phase===p)).join('')+'</div>'+
   (q.stage==='practice'?action([0,1,2].map(n=>ix('تمرين '+N(n+1),"go('practice',"+s.index+','+s.level+','+n+')',s.n===n)).join('')):'')+
   (s.phase==='post'&&s.level===2&&PathData[key()].short?action(ix('القصة الممتدة · ١٠',"go('post',0,2,0)",!s.n)+ix('مشهد قصير · ٢',"go('post',0,2,1)",s.n===1)):'')+'</div>'
 }
 const text=t=>'<p class="pathText">'+esc(t)+'</p>'
 function goal(q){
  const note=q.lesson==='f1-77'?' · يحمل الدرس وسم «للمطالعة» في ص ٧٧، ويرد في الفهرس ضمن دروس البلاغة. راجع التعميم الساري لمعرفة المطلوب.':
    /إثراء|ملحق|للمطالعة/.test(row().cat+row().t)?' · نشاط إثرائي، لا يفترض دخوله في الامتحان':''
  const objective=q.independent&&!draft(q).submitted?'أطبّق المهارة في موقف جديد. أتحقّق من '+q.rubric.filter(x=>x.essential).map(x=>x.name).join('، ')+'.':q.skill
  return '<p class="pathGoal"><strong>الهدف</strong> '+esc(objective)+note+'</p>'
 }
 const maxima=q=>q.max===2?'درجتان':N(q.max)+(q.max<=10?' درجات':' درجة')
 function prompt(q){
  const words=q.words?'<p>الطول وحده لا يحدّد الدرجة.</p>':''
  return '<small>'+esc(q.source)+(q.stage==='practice'?' · أحضر الكتاب عند الإحالة إلى النص.':'')+'</small>'+
   (q.stimulus?'<div class="pathPassage">'+text(q.stimulus)+'</div>':'')+'<h3>'+esc(q.q)+'</h3>'+words+
   '<p class="success"><b>معيار النجاح · '+maxima(q)+'</b><br>'+q.rubric.map(c=>esc(c.name)+' ('+N(c.points.at(-1))+')').join(' · ')+'</p>'
 }
 function breakdown(q){
  return q.rubric.map(c=>'<section class="markLine"><b>'+esc(c.name)+'</b>'+c.points.map((v,i)=>'<p>'+N(v)+' — '+esc(c.descriptions[i])+'</p>').join('')+'</section>').join('')
 }
 function listening(e){
  const h=e.live
  if(!h)return ''
  const name=s.index?'dialogue':'mountain'
  return '<section class="pathCard"><h3>قارن أداءين مسموعين</h3><p>نموذج تدريبي بصوت آلي. العبارة من إعداد بَيان.</p>'+
   text(h.line)+text(h.q)+['a','b'].map((v,i)=>'<p>الأداء '+(i?'ب':'أ')+'</p><audio controls preload="none" style="max-width:100%" aria-label="الأداء '+(i?'ب':'أ')+'" src="media/'+name+'-'+v+'.wav"></audio>').join('')+
   D('قراءة حيّة مع شريك · تعليمات القارئ',text(h.reader))+D('بعد الاستماع · وصف الفروق وأثرها',text(h.feedback))+'</section>'
 }
 function extension(e){
  if(!e.extension)return ''
  return D('مواقف إضافية للتمرّن على بناء الحجة',e.extension.map(([q,ask,a])=>text(q)+text(ask)+D('نموذج بعد الكتابة',text(a))).join(''))
 }
 function diagnosis(e){
  if(!e.diagnostic||s.phase!=='practice')return ''
  const z=e.diagnostic
  return '<section class="pathCard" id="earlyCheck"><h3>أميّز سبب الخطأ</h3>'+text(z.q)+action(z.options.map((v,i)=>btn(esc(v),'diagnose('+i+')')).join(''))+
   '<p role="status" id="diagFeedback"></p><div id="diagFollow"></div></section>'
 }
 function diagnose(i){
  const z=PathData[key()]?.diagnostic,area=$('#diagFollow')
  if(!area||!z?.options[i]||classroom)return
  if($('#diagTry'))s.why=$('#diagTry').value
  $('#diagFeedback').textContent=z.feedback[i]+(i===z.correct?'':' أعد المحاولة.')
  area.innerHTML=i!==z.correct?'':'<label>'+esc(z.follow)+'<textarea id="diagTry" rows="2">'+esc(s.why||'')+'</textarea></label>'+action(btn('قارن تعليلك','diagKey()'))+'<p id="diagKey" role="status"></p>'
 }
 function diagKey(){
  if(classroom||!$('#diagTry'))return
  $('#diagKey').textContent=$('#diagTry').value.trim()?PathData[key()].diagnostic.key:'اكتب تعليلك أولًا.'
 }
 function oral(q,d){
  if(!q.paired)return ''
  const line=PathData[q.axis].objections[q.variant][0]
  return '<section id="oral" class="pathCard"><h3>حوار مع مستمع</h3><p>يقرأ شريكك الموقف بصوته. استوضح رأيه، ثم أعد حجّته وناقشها بمثال. سلّم الجهاز لشريكك كي يقرأ لك سؤال المتابعة دون أن تراه.</p>'+
   (d.turn===1?'<div class="noprint"><b>للمحاور وحده</b>'+text(line)+text('اقرأه بصوتك ثم أخفِه قبل إعادة الجهاز.')+action(btn('أخفي السؤال بعد إلقائه','turn(2)'))+'</div>':
    d.turn===2?'<p>أجب شفهيًا قبل تدوين الخلاصة. يقدّر المستمع ما سمعه حتى عند مخالفة التدوين له.</p><label class="noprint"><input id="observed" type="checkbox" '+(d.witness?'checked':'')+' onchange="Learning.witness(this.checked)"> بصفتي المستمع أشهد أنني طرحت سؤال المتابعة وسمعت الردّ الفوري قبل عرض الحلّ.</label>':
    action(btn('أنا المحاور · افتح سؤال المتابعة','turn(1)'))) +
   '<p>دون مستمع، اكتب الحوار كاملًا للتدريب. لا تثبت الكتابة وحدها إتقان الحوار الشفهي. لا يُسجَّل أي صوت.</p></section>'
 }
 function turn(n){
  const q=item(),d=draft(q)
  if(!q.paired||classroom||d.submitted||reserved(q)||(d.turn||0)+1!==n)return
  if(n===1){
   d.turnId=uid();data.spoken??={}
   if(data.spoken[q.exposure])data.spoken[q.exposure]='repeated'
   else data.spoken[q.exposure]=d.turnId
   save()
  }
  d.turn=n;keep();refresh()
  $('#oral button,#observed')?.focus()
 }
 function witness(v){
  const q=item(),d=draft(q)
  if(!q.paired||classroom||d.submitted||reserved(q)||d.turn!==2)return
  d.witness=!!v;keep()
 }
 function joint(){
  if(!teacher||classroom||lesson()!=='f2-251')return
  if(!$('#simTime').checkValidity()||!$('#simTime').value)return $('#simError').textContent='راجع المدة.'
  const r=row(),level=$('#simLevel').selectedIndex,n=$('#jointVersion').selectedIndex
  if(r.axes.some((_,i)=>busy(r.id+'/'+i)))return $('#simError').textContent=locked
  const phase=['pre','post','retry','review','review','review'][n]
  const tasks=r.axes.map(([title],i)=>{
   const e=PathData[r.id+'/'+i],q=M.bank(r,i,level,phase,{...e,cases:e.joint})[Math.max(0,n-3)]
   return {...q,branch:title,id:q.id+'/joint',independent:false,exposure:r.id+'/3/'+n}
  })
  for(const q of tasks)learnWithHelp(q.axis)
  config.minutes=+$('#simTime').value
  setExam(tasks)
 }
 function jointSelect(){
  if(!teacher||lesson()!=='f2-251')return ''
  return '<label>نصّ الورقة التكاملية<select id="jointVersion">'+['الأول','الثاني','الثالث','الرابع','الخامس','السادس'].map(x=>'<option>'+x+'</option>').join('')+'</select></label><p>يحوي كل نموذج أربع مهارات على نصّ واحد. عرضه يحوّل النص المعروض وأيّ محاولة مفتوحة في هذا الدرس إلى تدريب.</p>'+action(btn('ورقة متكاملة بأربع مهارات','joint()'))
 }
 function workshop(e){
  const w=e.workshop
  if(!w)return ''
  const links=(w.links||[]).map(([title,url])=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(title)+'</a>').join(' ')
  return '<section class="pathWorkshop"><h3>'+esc(w.name)+'</h3>'+text(w.task)+
   (links?'<p class="bookPages">مصادر خارجية تحتاج اتصالًا '+links+'</p>':'')+
   '<small>'+(w.oral?'لا يسجّل التطبيق صوتك. تُقيّم خطة الأداء المكتوبة وحدها في مسار القياس.':'نشاط موجّه خارج درجة القياس المستقل.')+'</small>'+
   D('بعد المحاولة · كيف أتحقّق؟',text(w.check))+'</section>'
 }
 function bookLinks(e){
  return '<p class="bookPages"><span>شواهد الكتاب على موقع الوزارة</span> '+e.refs.map(([p,url])=>'<a href="'+esc(url)+'" rel="noopener noreferrer" target="_blank">ص '+N(p)+'</a>').join(' ')+'</p>'
 }
 function solution(q){
  return '<div class="pathSolution"><h3>نموذج مفسّر</h3>'+text(q.a)+text(q.rationale||'')+
   (q.stage==='practice'&&!isPoem?text(row().axes[q.index][2]):'')+text(q.alternatives.filter(v=>!q.citations||!v.startsWith('مرجع المراجعة · ')).join(' '))+
   (q.citations?'<p class="bookPages">'+q.citations.map(([t,u])=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(u)+'">'+esc('مرجع المراجعة · '+t)+'</a>').join(' ')+'</p>':'')+
   (q.keyDetail?D('تفصيل مفتاح التدريب الأصلي',esc(q.keyDetail)):'')+
   D('كيف تُوزَّع الدرجة؟',breakdown(q))+bookLinks(q)+'</div>'
 }
 function task(){
  const q=item(),pr=progress(key()),e=PathData[key()]
  if(s.spent)return selectors(q)+box(pr.done?pr.next:busy(q.axis)?locked:'استُنفدت نصوص المراجعة المستقلة. استخدم نصًّا جديدًا مع المعلّم.')+action(btn('السجل والمراجعة','open("log")'))
  if(reserved(q)||busy(q.axis)&&(!q.independent||draft(q).submitted))return selectors(q)+box(locked)+action(btn('تدريب الدبلوم','open("exam")'))
  if(!q.independent||draft(q).submitted)learnWithHelp(q.axis)
  const head=selectors(q)+'<h2 tabindex="-1" id="pathTitle">'+M.stage[s.phase]+' · '+M.levels[s.level]+'</h2>'+goal(q)
  if(s.phase==='model')return head+'<small>شرح بَيان · '+esc(q.ref)+' · ارجع إلى النصّ في الكتاب عند الحاجة.</small>'+text(q.stimulus)+
   '<ol class="pathSteps"><li>أحدّد المطلوب. '+esc(e.skill)+'</li><li>أفكّر بصوت مسموع. '+esc(q.rationale)+'</li><li>'+esc(q.q)+text(q.a)+'</li></ol>'+
   D('العودة إلى الشرح والشواهد',text(q.context)+bookLinks(e))+listening(e)+workshop(e)+extension(e)+
   action(btn('جرّب بنفسك',"go('practice',"+s.index+","+s.level+",1)",'primary'))
  const d=draft(q)
  if(s.phase==='review'&&!d.submitted&&!d.edited){
   if(pr.done)return head+box(pr.next)+action(btn('السجل والمراجعة','open("log")'))
   if(!pr.ready)return head+box(pr.due?'موعد المراجعة '+date(pr.due)+'، وسنحتفظ بالمثير الجديد حتى ذلك الوقت.':'ابدأ بتطبيق مستقل لتحديد موعد المراجعة.')+action(btn('تطبيق مستقل','fresh()','primary'))
  }
  if(!d.started){d.due=pr.ready;d.started=now()}
  expose(q)
  const isFree=!q.options
  const banner=!d.submitted&&q.independent&&!independent(q,d)?
   box('هذا المثير معروض سابقًا أو تعذّر توثيق استقلاله. يُسجّل تدريبًا فقط.')+action(btn('اختر مثيرًا جديدًا','fresh()')):''
  const next={pre:'model',practice:'post',post:'exit',retry:'exit',exit:'review',review:'exit'}[s.phase]
  const buttons=action(btn(M.stage[next],"go('"+next+"')",'primary')+
   (s.phase==='practice'&&s.n<2?btn('التمرين التالي',"go('practice',"+s.index+','+s.level+','+(s.n+1)+')'):'')+
   (d.submitted?btn('مثير جديد','fresh()'):'')+btn('السجل والمراجعة','open("log")'))
  if(d.submitted&&s.repair!==undefined&&d.saved&&q.independent)return head+repairPanel(q,d,e)
  if(d.submitted){
   return head+prompt(q)+'<section class="pathResponse"><h3>محاولتك</h3>'+text(d.text)+
    (d.first!==undefined?D('مقارنة بالمسودة الأولى',text(d.first)):'')+'</section>'+
    (isFree?'':text(q.feedback[d.text]))+solution(q)+
    (isFree&&!d.saved?markForm(q):result(q,d))+
    (isFree?action(btn('نقّح وأعد الكتابة','edit()')):'')+buttons
  }
  return head+banner+diagnosis(e)+prompt(q)+oral(q,d)+(isFree?'<label>إجابتك<textarea id="pathAnswer" rows="5" autocomplete="off" oninput="Learning.type(this.value)">'+esc(d.text)+'</textarea></label>'+
    (q.words?'<span id="wordCount" role="status">'+N(M.words(d.text))+' كلمة</span>':'')+
    '<p id="pathMessage" role="status"></p><small class="noprint">مسودة في هذه الجلسة فقط. يُحفظ التقدير دون نص الإجابة.</small>'+
    action(btn('تسليم الإجابة','submit()','primary')+btn('مراجعة المسودة','compare()'))+
    (d.first!==undefined?D('المسودة الأولى',text(d.first)):'')+(d.previousMark?coaching(q,d.previousMark):''):
    '<div class="actions">'+q.options.map((v,i)=>btn(esc(v),'choose('+i+')','opt')).join('')+'</div><p id="bankFeedback" role="status">'+esc(s.feedback)+'</p>')+
   (q.stage==='practice'?D('تلميح للتدريب',q.options&&!q.passage&&e.recallHint?esc(e.recallHint):q.passage&&q.options?esc(q.hint):esc(q.hint)+' '+esc(e.hint))+
      (d.tried?action(btn('اعرض الحل بعد المحاولة','submit()')):''):'')+
    (q.stage==='exit'?(q.exitTip?D(q.level===0?'أستعين بخطوات المثال':'تحدٍّ اختياري خارج الدرجة',text(q.exitTip)):'')+buttons:'')+action(btn('طباعة المهمة','printTask()'))
 }
 function type(v){
  const d=draft(item());d.text=v;keep()
  if($('#wordCount'))$('#wordCount').textContent=N(M.words(v))+' كلمة'
  if(unsaved)$('#pathMessage').textContent='تعذّر حفظ المسودة مؤقتًا. انسخها قبل المغادرة.'
 }
 function compare(){
  const d=draft(item())
  if(!d.text.trim())return $('#pathMessage').textContent='اكتب محاولة أولًا.'
  d.first??=d.text;keep()
  modal('<h2>المراجعة قبل التسليم</h2><h3>الأولى</h3>'+text(d.first)+'<h3>الحالية</h3>'+text(d.text)+'<p>أغلق هذه النافذة لتنقيح النص.</p>')
 }
 function choose(i){
  const q=item(),d=draft(q)
  if(classroom||d.submitted||!q.options?.[i])return
  d.text=q.options[i];d.tried=true
  if(d.text===q.a)return submit()
  s.feedback=q.feedback[d.text];keep()
  if(!d.missed){d.missed=d.text;record(q,d,[0],'اختيار',true);keep()}
  refresh()
 }
 function submit(){
  const q=item(),d=draft(q)
  if(classroom||d.submitted)return
  if(q.independent&&reserved(q))return refresh()
  if(!d.text.trim())return $('#pathMessage').textContent='اكتب إجابة قبل التسليم.'
  if(q.paired&&d.turn===1)return $('#pathMessage').textContent='أخفِ سؤال المتابعة أولًا.'
  d.independent=independent(q,d)&&(!q.paired||d.turn===2&&!!d.witness);d.submitted=true
  if(q.independent)data.revealed[q.exposure]??=d.token
  if(!q.options)session.pending=[session.code,lesson(),s.phase,s.index,s.level,s.n]
  current().seen[q.exposure]='closed';save()
  if(q.options&&(!d.saved||d.text===q.a))record(q,d,[d.text===q.a?q.max:0],'اختيار',true)
  keep();refresh()
 }
 function resumeGrade(){
  const p=session.pending
  if(p&&p[0]===session.code&&p[1]===lesson())return go(...p.slice(2))
  modal('<h2>تصحيح محاولة</h2><p>على الطالب تسليم إجابته أولًا. اختر ملفه في هذا الدرس وعلى علامة التبويب نفسها، ثم افتح التصحيح قبل التقييم الذاتي.</p>')
 }
 function repair(j){
  const q=item(),d=draft(q)
  if(classroom||!q.independent||!d.saved||!d.submitted||reserved(q))return
  const misses=q.rubric.flatMap((c,n)=>d.saved.marks[n]<c.points.at(-1)?[n]:[])
  if(!misses.length)return
  s.repair=misses.includes(j)?j:misses[0]
  d.revised??=d.text
  keep();refresh()
  $('#repairText')?.focus()
 }
 function revise(value){
  if(classroom||s.repair===undefined)return
  const d=draft(item())
  d.revised=value;keep()
  if(unsaved)$('#repairNote').textContent='تعذّر حفظ التنقيح مؤقتًا. انسخ نصك قبل المغادرة.'
 }
 function applyRepair(){
  if(classroom||s.repair===undefined)return
  const q=item(),d=draft(q)
  if(!d.revised?.trim()||d.revised.trim()===d.text.trim()){
   $('#repairNote').textContent='أدخل تعديلًا في إجابتك أو ارجع إلى التقدير.'
   return
  }
  d.first??=d.text;d.text=d.revised
  edit()
 }
 function returnToGrade(){delete s.repair;refresh()}
 function contrastPanel(e){
  if(!e.contrast)return ''
  const [question,options]=e.contrast
  return '<section class="pathContrast"><h3>ميّز بين الاحتمالات</h3>'+text(question)+
   action(options.map(([v],i)=>btn(esc(v),'contrast('+i+')')).join(''))+
   '<p role="status" id="contrastNote"></p></section>'
 }
 function contrast(n){
  if(classroom||s.repair===undefined||!$('#contrastNote'))return
  const [,options,k,extend]=PathData[key()].contrast
  $('#contrastNote').textContent=options[n][1]+' '+(n===k?extend:'أعد الاختيار.')
 }
 function repairPanel(q,d,e){
  const j=s.repair,c=q.rubric[j],mark=d.saved.marks[j]
  return '<section class="pathCard pathRepair"><h3>تدريب على «'+esc(c.name)+'»</h3>'+
   action(q.rubric.map((r,n)=>d.saved.marks[n]<r.points.at(-1)?btn(esc(r.name),'repair('+n+')',j===n?'selected':''):'').join(''))+
   text(q.stimulus)+text(q.q)+'<b>في المحاولة السابقة</b>'+text(c.descriptions[c.points.indexOf(mark)])+
   '<b>ما أحتاج إلى إظهاره</b>'+text(c.descriptions.at(-1))+
   text(c.essential?(mark===0?e.scaffold:e.hint):e.challenge)+contrastPanel(e)+
   '<label>عدّل الجزء المتعلّق بالمعيار في إجابتك<textarea rows="5" id="repairText" oninput="Learning.revise(this.value)">'+esc(d.revised)+'</textarea></label>'+
   D('قارن بمحاولتك قبل التنقيح',text(d.text))+D('اختبر وجهًا آخر للحل',text(e.accept)+text(q.a))+
   '<p id="repairNote" role="status">التنقيح تدريب. لا يحتسب نجاحًا مستقلًا.</p>'+
   action(btn('راجع النسخة المنقّحة','applyRepair()','primary')+btn('العودة للتقدير','returnToGrade()')+btn('قياس بمثير جديد','fresh()'))+'</section>'
 }
 function edit(){
  const q=item(),d=draft(q)
  delete s.repair;delete d.revised
  if(d.saved)d.previousMark=d.saved
  if(item().paired){delete d.turn;delete d.witness}
  d.first??=d.text;d.edited=true;d.saved=null;d.submitted=false;keep();refresh()
 }
 function markForm(q){
  return '<section class="pathMark noprint"><h3>'+(q.paired&&draft(q).witness?'تقدير المستمع لما سمعه':q.paired?'محاكاة كتابية للتدريب فقط':teacher?'تقدير المعلّم':'تقييم ذاتي')+'</h3><p>اختر وصفًا لكل معيار. لا تُصحَّح الكتابة آليًا.</p>'+
   q.rubric.map((c,i)=>'<fieldset><legend>'+esc(c.name)+'</legend>'+c.points.map((v,j)=>'<label><input type="radio" name="rub'+i+'" value="'+v+'" onchange="Learning.total()"> '+N(v)+' · '+esc(c.descriptions[j])+'</label>').join('')+'</fieldset>').join('')+
   '<p id="pathTotal" role="status">الحد الأعلى '+N(q.max)+'</p>'+action(btn('حفظ التقدير','grade()','primary'))+'</section>'
 }
 function marks(q){return q.rubric.map((c,i)=>Number($('input[name="rub'+i+'"]:checked')?.value))}
 function total(){
  const q=item()
  $('#pathTotal').textContent='المجموع '+N(marks(q).filter(Number.isFinite).reduce((a,b)=>a+b,0))+' من '+N(q.max)
 }
 function grade(){
  const q=item(),d=draft(q)
  if(classroom||!d.submitted||d.saved||q.options)return
  try{record(q,d,marks(q),q.paired?(d.witness?'المستمع · أداء شفهي':'محاكاة كتابية') :teacher?'المعلّم':'ذاتي',true);delete session.pending}catch(e){$('#pathTotal').textContent=e.message;return}
  keep();refresh()
 }
 function record(q,d,vals,by,final){
  const pr=progress(q.axis),sum=M.score(q,vals)
  const independent=!!d.independent&&(!q.paired||data.spoken?.[q.exposure]===d.turnId)&&!lost&&!d.edited&&data.revealed[q.exposure]===d.token&&!history(q.axis).some(x=>x.exposure===q.exposure)
  const attempt={...sum,at:now(),axis:q.axis,exposure:q.exposure,stage:q.stage,level:q.level,id:q.id,version:q.version,marks:vals,by,independent,
   delayed:independent&&q.stage==='review'&&pr.ready&&!!d.due,
   mistake:q.options&&vals[0]===0?d.text:undefined,
   snapshot:{q:q.q,stimulus:q.stimulus,a:q.a,source:q.source,rubric:q.rubric,skill:q.skill,options:q.options,alternatives:q.alternatives,citations:q.citations}}
  current().log.push(attempt)
  if(final)d.saved={...sum,by,independent,marks:vals}
  save()
 }
 // Give a revision task for the criteria actually marked down, without inferring a
 // diagnosis from the student's text or showing an answer on a fresh attempt.
 function coaching(q,t){
  if(q.options||!q.independent||t.k===q.max)return ''
  const poem=isPoem?[
   ['حدّد هل تنسب إلى الزمن أو الظاهرة قصدًا أم تصف ما وقع فقط. ضع حكمك في جملة تحتمل الاعتراض.',
    'استخرج من العبارة الأولى ما يوحي بموقف من الحدث، ومن الثانية ما يثبّت ذلك الموقف أو يغيّره.',
    'بعد كل شاهد اكتب لماذا يؤيد رأيك أو يحدّ منه. ثم بيّن هل تصمد قراءتك أمام الشاهدين معًا.'],
   ['احكم على أثر توقّع الفقد. هل أعان المتكلم عند وقوعه؟ تجنّب الاكتفاء بسرد ما حدث.',
    'ضع علامة عند ما يكشف حاله قبل الفقد وأخرى عند ما يكشف حاله بعده. انتق عبارتين قصيرتين.',
    'اشرح كيف تغيّرت دلالة التفصيل بين الزمنين، ثم صِل التحوّل بموقفك من الحزن.'],
   ['سمّ وجه العزّة الذي تراه في الموقفين. ميّز بين ما يقوله المتكلم عن نفسه وما تكشفه أفعاله.',
    'اختر من كل عبارة لفظًا يدل على قرار أو فعل. تحقّق أن الشاهد الثاني يضيف معنى.',
    'بيّن ما يعتزّ به المتكلّم في كل موقف، وما يضيفه الموقف الآخر إلى تفسيرك.']
  ][q.index]:null
  if(poem)poem.push('اقترح قراءة أخرى ووازن بين قوة شاهدها وشاهد قراءتك ثم علّل الترجيح.')
  const parts=q.rubric.flatMap((c,j)=>{
   const v=t.marks[j],max=c.points.at(-1)
   if(v===max)return []
   const step=poem?.[j]||(c.essential?c.descriptions.at(-1):'أعد النظر في الجزء الأخير من المطلوب، وفسّر أثر التغيير الذي اقترحته بدليل.')
   return ['<li><b>'+esc(c.name)+' · '+N(v)+' من '+N(max)+'</b> '+esc(c.descriptions[c.points.indexOf(v)])+' — '+esc(step)+'</li>']
  })
  const lessonEntry=PathData[q.axis]
  return '<section class="pathCard pathCoaching"><h3>ما الذي أنقّحه؟</h3><ol>'+parts.join('')+'</ol>'+text(q.hint)+
   D('كيف أختبر تعديلي؟',text(lessonEntry.scaffold)+text(lessonEntry.accept))+'<small>نقّح المسودة وقارنها بالأولى، ثم اختر مثيرًا جديدًا للقياس.</small></section>'
 }
 function result(q,d){
  if(!d.saved)return ''
  const t=d.saved,p=progress(key())
  return box('<strong>'+N(t.k)+' من '+N(t.max)+' · '+esc(t.by)+' · '+(t.independent?'مستقل':'تدريب')+'</strong>'+
    text(p.state+' · '+p.next)+q.rubric.map((r,i)=>text(r.name+' — '+r.descriptions[r.points.indexOf(t.marks[i])])).join(''))+
   coaching(q,t)+(t.essential&&t.k*100>=cfg.threshold*t.max&&t.independent&&q.stage==='pre'?action(btn('تجاوز الشرح وانتقل للتطبيق','fresh()','primary')):'')+
   (t.k<q.max?action(btn('مثال أقصر',"go('model',"+s.index+",0)")+btn('عالج الخطأ',q.independent?'repair()':"go('practice',"+s.index+",0,1)")):'')
 }
 function date(t){return new Date(t).toLocaleDateString('ar-EG')}
 function locate(k){
  const [id,n]=k.split('/'),r=catalog.find(x=>x.id===id)
  return [r,+n]
 }
 function jumpAxis(k,ph){
  const [r,index]=locate(k)
  if(r.id===lesson())return go(ph,index)
  session.next=[r.id,index,ph,teacher];keep()
  if(isPoem)location.href='index.html#'+r.id
  else openC(r.id)
 }
 function resume(){
  if(session.next?.[0]!==lesson()||classroom)return
  const [,i,p,mode]=session.next;teacher=!!mode;delete session.next;keep();go(p,i)
 }
 function revisit(index,record){
  const h=history(lesson()+'/'+index),t=h[record]
  if(!t||classroom)return
  if(taskFamily(t.version)===taskFamily(PATH_VERSION)&&M.stage[t.stage]&&['pre','post','retry','review'].includes(t.stage)){
   const list=bankFor(row(),index,t.level,t.stage),n=list.findIndex(q=>q.id===t.id)
   if(n>=0&&draft(list[n]).saved&&!reserved(list[n])){
    go(t.stage,index,t.level,n)
    return repair()
   }
  }
  go('model',index,0)
 }
 function ledger(){
  const log=current().log
  const rows=today().map(k=>{
   const [r,i]=locate(k)
   return btn(esc(r.t+' · '+r.axes[i][0]),"jumpAxis('"+k+"','review')")
  }).join('')
  return '<h2 id="pathTitle" tabindex="-1">سجل المهارات · '+code()+'</h2><h3>مراجعة اليوم</h3>'+(rows?action(rows):'<p>لا توجد مراجعة مستحقّة اليوم.</p>')+
   '<small>قاعدة تجريبية · '+N(cfg.threshold)+'٪ في مهمتين مستقلتين مختلفتين، إحداهما مؤجّلة، مع تحقيق جزء على الأقل من كل معيار جوهري. يظهر نوع التقدير بجوار النتيجة.</small>'+
   row().axes.map((a,i)=>{
    const k=lesson()+'/'+i,p=progress(k),h=history(k),recent=h.at(-1)
    if(busy(k))return '<article class="pathCard"><h3>'+esc(a[0])+'</h3>'+box(locked)+'</article>'
    if(h.length)learnWithHelp(k)
    const lastSuccess=h.findLastIndex(x=>x.independent&&x.k===x.max)
    const miss=h.slice(lastSuccess+1).filter(x=>x.k<x.max).at(-1)
    return '<article class="pathCard"><h3>'+esc(a[0])+' · '+p.state+'</h3>'+text(p.next)+
     '<p>نجاحات مستقلة متتالية · '+N(p.wins)+(p.due?' · المراجعة '+date(p.due):'')+'</p>'+
     (miss?'<p><b>موضع التعثّر</b> '+esc(miss.mistake||miss.snapshot.rubric.filter((c,j)=>miss.marks[j]<c.points.at(-1)).map(c=>c.name).join('، '))+'</p>'+text(miss.mistake&&bankFor(row(),i,miss.level).find(t=>t.id===miss.id)?.feedback?.[miss.mistake]||PathData[k].hint):'')+
     action(btn(p.ready?'راجع الآن':p.mastered?'تعمّق':p.failed?'شرح قصير':'تابع',"go('"+(p.ready?'review':p.mastered?'practice':p.failed?'model':recent?'post':'pre')+"',"+i+','+(p.mastered?2:1)+')','primary')+
      (miss?btn('تدرّب على الخطأ',miss.stage==='practice'?"go('practice',"+i+','+miss.level+','+Math.max(0,bankFor(row(),i,miss.level).findIndex(x=>x.id===miss.id))+')':'revisit('+i+','+h.indexOf(miss)+')')+btn('أعد القياس',"newMeasure("+i+")"):'') )+
     h.slice().reverse().map(x=>reserved(x)?box(locked):D(M.stage[x.stage]+' · '+N(x.k)+' من '+N(x.max)+' · '+esc(x.by)+' · '+(x.independent?'مستقل':'تدريب')+' · '+date(x.at),
      text(x.snapshot.stimulus)+text(x.snapshot.q)+text(x.snapshot.a)+x.snapshot.rubric.map((r,j)=>text(r.name+' · '+N(x.marks[j])+' · '+r.descriptions[r.points.indexOf(x.marks[j])])).join(''))).join('')+'</article>'
   }).join('')+action(btn('تنزيل سجل الملف JSON','exportLog()')+btn('طباعة نتائج الدرس','printTask()'))+
   '<small>النسخة تتضمن الدرجات والمفاتيح دون إجاباتك الشخصية. سجل الدروس السابق في مساحة المعلّم.</small>'
 }
 function download(name,data){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}))
  a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 function exportLog(){
  if(classroom)return
  if(current().log.some(reserved))return modal(locked)
  download('bayan-skills',{profile:session.code,records:current().log})
 }
 function printTask(){window.print()}
 const fields=['المطالعة','الأدب والنصوص','النحو','الصرف','البلاغة','العروض','التعبير','تطبيق متكامل']
 let config={semester:1,minutes:60,counts:[1,1,1,1,1,1,1,0],level:1}
 function pool(semester,field){
  return catalog.filter(r=>r.book.endsWith(String(semester))&&r.cat.startsWith(field)&&!/للمطالعة/.test(r.t)&&r.id!=='f1-77')
 }
 function simulator(){
  const live=session.practice?.['p'+session.code]
  if(!teacher&&live&&taskFamily(live.version)===taskFamily(PATH_VERSION))return timed(live)
  return '<h2 id="pathTitle" tabindex="-1">تدريب من إعداد بَيان</h2><section class="noprint"><p>محاكاة قابلة للضبط. لم يُثبت سريان مواصفة النهائي لعام ٢٠٢٦/٢٠٢٧. الأعداد والوقت هنا للتدريب. تتغيّر الدرجات بحسب معايير كل سؤال.</p>'+
    '<div class="pathGrid"><label>الفصل<select id="simTerm" onchange="Learning.term(+this.value)">'+[1,2].map(v=>'<option value="'+v+'" '+(config.semester===v?'selected':'')+'>'+N(v)+'</option>').join('')+'</select></label>'+
    '<label>الدقائق<input id="simTime" type="number" min="5" max="300" value="'+config.minutes+'"></label>'+
    '<label>المستوى<select id="simLevel">'+M.levels.map((v,i)=>'<option '+(config.level===i?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+
    fields.map((f,i)=>{
     const n=pool(config.semester,f).length
     return '<label>'+f+'<input class="simCount" type="number" min="0" max="'+n+'" value="'+Math.min(config.counts[i],n)+'" '+(!n?'disabled':'')+'></label>'
    }).join('')+'</div>'+(teacher?'<label>محور الورقة المفردة<select id="singleAxis">'+row().axes.map((a,i)=>'<option value="'+i+'">'+esc(a[0])+'</option>').join('')+'</select></label>':'')+'<p>اختر عدد المهام في كل فرع. عند عرض نموذج تُصنّف مثيراته كتدريب في هذا الجهاز، ولو بدّلت الملف.</p><p role="alert" id="simError"></p>'+
    action(btn(teacher?'تجميع نموذج جديد':'بدء التدريب المؤقّت','buildExam()','primary')+(teacher?btn('ورقة المحور الحالي','single()')+(!isPoem?btn('منشئ أسئلة الكتاب','old()'):btn('تدريبات القصيدة','old()')):''))+
    jointSelect()+(teacher?standardsPanel():'')+'</section>'+(teacher&&exam?paper():'')
 }
 function term(n){config.semester=n;exam=null;refresh()}
 function single(){
  if(!teacher||classroom)return
  const set=bankFor(row(),+$('#singleAxis').value,$('#simLevel').selectedIndex,'post')
  if(!$('#simTime').checkValidity()||!$('#simTime').value)return $('#simError').textContent='راجع المدة.'
  config.minutes=+$('#simTime').value
  setExam(set.map(q=>({...q,branch:row().cat})))
 }
 function setExam(tasks){
  if(tasks.some(reserved))return $('#simError').textContent=locked
  for(const q of tasks)data.revealed[q.exposure]=true
  const form={tasks,minutes:config.minutes,show:false,marks:tasks.reduce((n,q)=>n+q.max,0)}
  if(teacher)exam=form
  else{
   session.practice??={}
   session.practice['p'+session.code]={...form,answers:[],end:now()+config.minutes*60000,version:PATH_VERSION}
   data.active??={}
   for(const q of tasks)data.active[q.exposure]=session.practice['p'+session.code].end
   keep()
  }
  save()
  refresh()
 }
 async function buildExam(){
  if(classroom)return
  const err=$('#simError')
  if(!$$('.simCount,#simTime').every(x=>x.value!==''&&x.checkValidity())){err.textContent='راجع النطاق وعدد الدروس المتاحة في الفرع.';return}
  config.minutes=+$('#simTime').value;config.level=$('#simLevel').selectedIndex
  const picked=[]
  config.counts=$$('.simCount').map((inp,i)=>{
   const list=pool(config.semester,fields[i])
   for(let n=0;n<+inp.value;n++)picked.push([fields[i],list.splice(Math.floor(Math.random()*list.length),1)[0]])
   return +inp.value
  })
  if(!picked.length){err.textContent='اختر فرعًا واحدًا على الأقل.';return}
  err.textContent='جارٍ جمع الأسئلة…'
  try{
   await Promise.all(picked.map(([,r])=>load(r.id)))
   if(!err.isConnected||classroom)return
   setExam(picked.map(([branch,r])=>{
    const idx=Math.floor(Math.random()*r.axes.length)
    const opts=['pre','post','retry'].map(ph=>bankFor(r,idx,config.level,ph)[0]).filter(q=>!reserved(q))
    if(!opts.length)throw Error('reserved')
    const unused=opts.filter(q=>!data.revealed[q.exposure]&&!current().seen[q.exposure])
    const list=unused.length?unused:opts
    return {...list[Math.floor(Math.random()*list.length)],branch,repeated:!unused.length}
   }))
  }catch(e){err.textContent=e.message==='reserved'?locked:'تعذّر تحميل أحد البنوك. أعد المحاولة بعد اكتمال التخزين.'}
 }
 let ticker
 function timed(form){
  clearInterval(ticker)
  if(now()>=form.end)form.show=true
  if(!form.show)ticker=setInterval(()=>{
   const clock=$('#simClock')
   if(!clock||classroom)return clearInterval(ticker)
   const left=Math.max(0,Math.ceil((form.end-now())/1000))
   clock.textContent='المتبقي '+N(Math.floor(left/60))+' دقيقة و'+N(left%60)+' ثانية'
   if(!left)finishPaper()
  },500)
  return '<h2 id="pathTitle" tabindex="-1">تدريب من إعداد بَيان</h2><h3>المجموع '+N(form.marks)+' · '+N(form.minutes)+' دقيقة</h3>'+
   (form.tasks.some(q=>q.repeated)?box('يتضمن هذا التدريب مثيرًا سبق عرضه على الجهاز. لا يُحتسب للإتقان.'):'')+
   (form.show?'<p>انتهى التدريب. قيّم كل معيار بمقارنة إجابتك بالنموذج، مع قبول البدائل المسندة.</p>':'<p id="simClock" role="timer">بدأ الوقت. تُغلق الإجابات عند انتهاء المدة.</p>')+
   form.tasks.map((q,i)=>'<section class="pathCard"><b>'+N(i+1)+' · '+esc(q.branch)+'</b>'+prompt(q)+
    (form.show?text(form.answers[i]||'لم تُكتب إجابة.')+solution(q)+q.rubric.map((c,j)=>'<label>'+esc(c.name)+'<select class="examScore" onchange="Learning.scorePaper()"><option value="">اختر التقدير</option>'+
     c.points.map((v,k)=>'<option value="'+v+'" '+(form.values?.[i]?.[j]===v?'selected':'')+'>'+N(v)+' · '+esc(c.descriptions[k])+'</option>').join('')+'</select></label>').join(''):
     '<label>إجابتك<textarea oninput="Learning.writePaper('+i+',this.value)" rows="4">'+esc(form.answers[i])+'</textarea></label>')+'</section>').join('')+
   (form.show?'<p id="examResult" role="status">'+esc(form.result)+'</p>'+action(btn('طباعة النتيجة','printTask()')+btn('إنهاء وفتح نموذج آخر','resetPaper()')):
    action(btn('تسليم جميع الإجابات','finishPaper()','primary')))
 }
 function writePaper(i,value){
  const form=session.practice['p'+session.code]
  if(!classroom&&!form.show&&now()<form.end){form.answers[i]=value;keep()}
 }
 function finishPaper(){
  if(teacher||classroom)return
  const f=session.practice['p'+session.code]
  f.show=true
  for(const q of f.tasks)if(data.active?.[q.exposure]===f.end)delete data.active[q.exposure]
  save();keep();refresh()
 }
 function scorePaper(){
  const form=session.practice['p'+session.code],inputs=$$('.examScore')
  if(!form.show||classroom)return
  let k=0,complete=true
  form.values=form.tasks.map(q=>q.rubric.map(c=>{
   const val=inputs.shift().value
   if(val===''||!c.points.includes(+val)){complete=false;return null}
   k+=+val;return +val
  }))
  form.result=(complete?'تقييم ذاتي · ':'التقدير غير مكتمل · ')+N(k)+' من '+N(form.marks)
  $('#examResult').textContent=form.result;keep()
 }
 function resetPaper(){
  if(!confirm('سيُمسح نص التدريب المؤقّت ودرجته من هذه الجلسة. هل انتهيت من المراجعة؟'))return
  delete session.practice['p'+session.code];keep();refresh()
 }
 function paper(){
  if(exam.tasks.some(reserved))return box(locked)
  const names=[...new Set(exam.tasks.map(q=>q.branch))]
  const dist=names.map(b=>b+' '+N(exam.tasks.filter(q=>q.branch===b).reduce((a,q)=>a+q.max,0))).join(' · ')
  return '<div id="pathPaper"><h3>'+(exam.show?'دليل التصحيح':'ورقة الطالب')+' · '+N(exam.minutes)+' دقيقة · المجموع '+N(exam.marks)+'</h3>'+text(dist)+
   action(btn(exam.show?'نسخة الطالب':'مفتاح التصحيح','showKey()')+btn('طباعة النموذج','printTask()')+btn('تصدير النموذج JSON','exportExam()')+btn('تنزيل Word','examWord()'))+
   exam.tasks.map((q,i)=>'<section class="pathCard"><b>'+N(i+1)+' · '+esc(q.branch)+'</b>'+prompt(q)+(exam.show?text(q.a)+text(q.alternatives.join(' '))+breakdown(q):'<div class="writing"></div>')+'</section>').join('')+'</div>'
 }
 function showKey(){if(teacher&&!classroom&&!exam.tasks.some(reserved)){exam.show=!exam.show;refresh()}}
 async function examWord(){
  if(classroom||!teacher||exam.tasks.some(reserved))return
  const sheet=exam,key=sheet.show
  try{
   await requireExport('word')
   if(classroom||!teacher||sheet!==exam||key!==exam.show||exam.tasks.some(reserved))return
   await writeDoc({id:'practice',title:'تدريب من إعداد بَيان · '+N(sheet.minutes)+' دقيقة · المجموع '+N(sheet.marks),
    source:'محاكاة تدريبية قابلة للضبط',practice:true,
    parts:sheet.tasks.map((q,i)=>({title:N(i+1)+' · '+q.branch,ref:q.source,qs:[{...q,passage:q.stimulus,
     criteria:q.rubric.map(c=>c.name+' — '+c.descriptions.map((v,j)=>N(c.points[j])+' '+v).join(' / ')).join(' • ')+' '+q.alternatives.join(' ')}]}))},key)
  }catch{modal('تعذّر تصدير المستند. تتوفر طباعة النموذج من هذه الصفحة.')}
 }
 function exportExam(){
  if(classroom||!teacher||exam.tasks.some(reserved))return
  const tasks=exam.show?exam.tasks:exam.tasks.map(({id,version,q,stimulus,branch,source,max,rubric})=>({id,version,q,stimulus,branch,source,max,criteria:rubric.map(r=>r.name)}))
  download('bayan-practice',{...exam,tasks})
 }
 function plan(){
  if(classroom)return ''
  const r=row(),id=r.id
  if(!PathData[id+'/0']){
   load(id).then(()=>{const target=$('#planLoading');if(target&&row()?.id===id)target.outerHTML=plan()})
    .catch(()=>{if($('#planLoading'))$('#planLoading').textContent='تعذّر تجهيز توقيت المحاور. أعد فتح التحضير.'})
   return '<div id="planLoading" role="status">تجهيز توقيت المحاور…</div>'
  }
  const links=PathData[id+'/0'].guide.map(([p,note,url])=>'<li><a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">ص '+N(p)+'</a> · '+esc(note)+'</li>').join('')
  return '<section class="axisPlans"><h2>خطة لكل محور</h2>'+
   r.axes.map((a,i)=>{
    const e=PathData[id+'/'+i],full=[5,10,15,10,5],quick=[2,4,6,6,2]
    const k=id+'/'+i
    if(busy(k)||unfinished(k).length)return '<details data-plan="'+i+'" data-protected><summary>المحور '+N(i+1)+'</summary>'+
      '<p>خطة ٤٥ دقيقة · خطة ٢٠ دقيقة</p>'+(busy(k)?box(locked):box('توجد محاولة مفتوحة لهذا المحور على الجهاز. سيحوّل عرض الإرشادات المحاولات المفتوحة إلى تدريب، وتبقى مسوّداتها متاحة.')+
       action(btn('حوّل إلى تدريب واعرض التحضير','unlockPlan('+i+')')))+'</details>'
    const stages=['أستكشف المعرفة السابقة · '+e.ask,'أنمذج التفكير · '+e.model,'عمل ثنائي · '+e.scaffold,'تطبيق فردي على مثير جديد · '+e.skill,'بطاقة خروج · '+e.exit]
    return '<details data-plan="'+i+'"><summary>'+N(i+1)+' · '+esc(a[0])+'</summary>'+text(e.skill)+bookLinks(e)+
     [full,quick].map(t=>'<h3>خطة '+N(t.reduce((a,b)=>a+b))+' دقيقة</h3><ol>'+t.map((m,j)=>'<li>'+N(m)+' د · '+esc(stages[j])+'</li>').join('')+'</ol>').join('')+
     '<h3>كيف أتابع التعلّم؟</h3>'+text('عند التعثّر · '+e.hint)+text('عند الإتقان · '+e.challenge)+text('قبول الإجابة في التطبيق · '+e.accept)+text('مفتاح الخروج · '+e.exitKey)+workshop(e)+'</details>'
   }).join('')+(links?D('دليل المعلّم التجريبي ٢٠٢٠ · '+esc(r.guide.type),text(r.guide.evidence)+text(r.guide.limit)+'<ul>'+links+'</ul>'):'')+'</section>'
 }
 function resetRole(){
  teacher=true;exam=null;s=state()
 }
 // The portable gallery has no access to this workspace or its assessment state.
 // Preserve open work here. Only a specific lesson can identify its affected drafts.
 function filmShelfWarning(){
  const stored=read()
  if([data,stored].some(d=>Object.values(d.active||{}).some(end=>end>now()))||
     Object.values(session.practice||{}).some(r=>!r.show&&r.end>now()))return locked
  if([data,stored].some(d=>Object.values(d.profiles).some(p=>Object.entries(p.seen).some(([k,v])=>v&&v!=='closed'&&!d.revealed[k]))))
   return 'لديك محاولة غير مكتملة. افتح الفيلم من صفحة الدرس لحفظ إجابتك ومتابعة التدريب، أو أتمّ المحاولة أولًا.'
  return ''
 }
 function contentAccess(tool){
  if(tool<0||[5,7,9,10].includes(tool))return true
  const all=row().axes.map((a,i)=>lesson()+'/'+i)
  if(all.some(busy))return false
  for(const k of all)learnWithHelp(k)
  return true
 }
 function useForClass(q){
  if(!teacher||!q||q.lesson!==lesson()||busy(q.axis))return false
  learnWithHelp(q.axis)
  data.revealed[q.exposure]=true
  return save()
 }
 function begin(){
  if(!row())return
  const r=row()
  load(r.id).catch(()=>{})
  resume()
 }
 function classChange(){
  if(classroom){exam=null;s=state();$('#popup').replaceChildren()}
  if(row()&&(isPoem?page:tabNo)<0)dashboard()
 }
 function privacy(){
  if(classroom)return
  if(teacher)return isPoem?info():aboutC()
  modal('<h2>مسار الطالب</h2><p>افتح درسًا للوصول إلى ملفك ومراجعة اليوم. تظهر أدوات التحضير والطباعة والسجل في مساحة المعلّم داخل الدرس.</p><p>هذا تدريب على جهاز مشترك. لا تُدخل بيانات شخصية. لا تُرفع إجاباتك.</p><button data-add-bayan>إضافة بَيان للشاشة الرئيسية</button>')
 }
 function backToPractice(index,level,n){s={...state(),phase:'practice',index,level,n};open('task')}
 function legacy(){s.legacy=true}
 function essay(){
  session.essays??={}
  return session.essays['p'+session.code]??={fields:{},submitted:false}
 }
 function keepEssay(el){
  if(classroom)return
  essay().fields[el.id]=el.value;keep()
 }
 function finishEssay(){
  if(classroom)return
  const a=essay()
  if(!a.fields.mc||[1,2,3,4].some(i=>!a.fields['essay'+i]?.trim()))return modal('أكمل إجابات الأسئلة الخمسة قبل التسليم.')
  a.submitted=true;keep();refresh()
 }
 window.addEventListener('storage',ev=>{
  if(ev.key?.endsWith(':'+localKey)&&!lost)data=read()
 })
 window.addEventListener('beforeunload',ev=>{if(unsaved&&Object.values(session.drafts).some(d=>d.text&&!d.saved)){ev.preventDefault();ev.returnValue=true}})
 return {go,resetRole,filmShelfWarning,contentAccess,useForClass,busy,download,lessonRow:row,locked,diagnose,diagKey,turn,witness,joint,refresh,render,home,old,toggle,profile:profilePicker,switchTo,clearDrafts,open,choose,submit,type,compare,edit,repair,contrast,revise,applyRepair,returnToGrade,total,grade,exportLog,printTask,jumpAxis,fresh,revisit,newMeasure,buildExam,showKey,term,exportExam,single,plan,unlockPlan,begin,classChange,privacy,legacy,backToPractice,resumeGrade,
  essay,keepEssay,finishEssay,finishPaper,resetPaper,scorePaper,writePaper,examWord,active:item,load,teacher:()=>teacher,showTeacher:()=>{teacher=true},reset:()=>{s=state()},get state(){return s}}
})()

;
// ---- skill-match.js ----
// Local nearest-example classifier. The catalogue is immutable during a session.
// Only explanation vectors are cached. A phrase and its ranking live for one call.
const SkillMatch = (() => {
  const models = new WeakMap()
  const normalize = text => text.normalize('NFKC')
    .replace(/[\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed]/g, '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي')
  const common = new Set(normalize(
    'هذا هذه هؤلاء هذان ذلك تلك هنا هناك الذي التي الذين اللاتي منها منه ومن إلى على وفي فيه فيها ' +
    'وهو وهي وما وقد كان كانت يكون تكون عليه عليها عنها عند قبل بعد بين حين حتى كيف لماذا ماذا ' +
    'كذلك نفسه نفسها لأن أنه أنها كما إذا بما أما ولكن لكن دون مثل بينما حول أكثر أحد آخر ' +
    'بعض نفس شرح درس مثال كلمة عبارة فكرة معنى سؤال إجابة لغة عربية'
  ).split(' '))

  function terms(text) {
    const counts = new Map(), spelling = new Map()
    const add = term => counts.set(term, (counts.get(term) || 0) + 1)
    let previous = ''
    for (const raw of text.match(/[ء-غف-يٱ\u0610-\u061a\u0640\u064b-\u065f\u0670\u06d6-\u06ed]+/g) || []) {
      // Strip the article, including attached conjunctions and prepositions,
      // only if at least three letters remain. Keep the actual spelling as a clue.
      const term = normalize(raw).replace(/^[وف]?(?:[بك]?ال|لل)(?=.{3})/, '')
      if (term.length < 3 || common.has(term)) {
        previous = ''
        continue
      }
      add(term)
      if (!spelling.has(term)) spelling.set(term, raw)
      if (previous) add(previous + ' ' + term)
      previous = term
    }
    return { counts, spelling }
  }

  function vector(counts, idf) {
    const weights = new Map()
    let squared = 0
    for (const [term, count] of counts) {
      if (!idf.has(term)) continue
      // Adjacent pairs help distinguish expressions sharing a single word.
      const weight = (1 + Math.log(count)) * idf.get(term) * (term.includes(' ') ? 0.65 : 1)
      weights.set(term, weight)
      squared += weight * weight
    }
    if (squared) for (const [term, weight] of weights) weights.set(term, weight / Math.sqrt(squared))
    return weights
  }

  function train(catalog) {
    const samples = [], frequency = new Map(), idf = new Map()
    for (const row of catalog) {
      row.axes.forEach((axis, index) => {
        const label = { key: row.id + '/' + index, title: axis[0], lesson: row.t }
        // The poem has title-only catalogue entries. Its actual explanations
        // are per verse, with one-based inclusive boundaries in axes.js.
        const texts = row.id === 'm1-16'
          ? V.slice(axes[index][1] - 1, axes[index][2]).map(verse => verse[2])
          : [axis[2]]
        for (const text of texts) {
          const { counts, spelling } = terms(text)
          for (const term of counts.keys()) frequency.set(term, (frequency.get(term) || 0) + 1)
          samples.push({ label, counts, spelling })
        }
      })
    }
    for (const [term, n] of frequency) idf.set(term, 1 + Math.log((1 + samples.length) / (1 + n)))
    const examples = samples.map(({ label, counts, spelling }) => ({
      label, spelling, weights: vector(counts, idf)
    }))
    return { examples, idf, frequency }
  }

  function predict(catalog, phrase) {
    if (typeof phrase !== 'string' || !phrase.trim()) return []
    if (!models.has(catalog)) models.set(catalog, train(catalog))
    const { examples, idf, frequency } = models.get(catalog)
    const { counts, spelling } = terms(phrase)
    const query = vector(counts, idf)
    if (!query.size) return []
    const best = new Map()
    for (const example of examples) {
      const { label, weights } = example
      let value = 0
      const matched = []
      for (const [term, weight] of query) {
        if (!weights.has(term)) continue
        const contribution = weight * weights.get(term)
        value += contribution
        if (!term.includes(' ')) matched.push({ term, contribution })
      }
      // Abstain on incidental overlap. A lone word must be distinctive and
      // account for a meaningful share of the group's wording.
      if (!matched.length || matched.length * 8 < spelling.size) continue
      if (matched.length === 1) {
        const { term } = matched[0]
        if (frequency.get(term) > (term.length === 3 ? 1 : 3)) continue
      }
      if (value <= (best.get(label.key)?.value || 0)) continue
      const clues = matched.sort((a, b) => b.contribution - a.contribution)
        .slice(0, 3).map(({ term }) => example.spelling.get(term))
      best.set(label.key, { ...label, clues, value: Math.min(1, value) })
    }
    return [...best.values()].sort((a, b) => b.value - a.value).slice(0, 3)
  }

  return { predict }
})()

;
// ---- teacher-desk.js ----
// A lesson meeting is held in memory. Only a teacher's explicit save writes evidence.
const TeacherDesk=(()=>{
 // Keep the original storage key so previously saved class notes remain available.
 const row=()=>Learning.lessonRow(), storeKey='ejada.1', sessions=new Map()
 const stages=['سؤال البداية','جرّب المصنّف','سؤال الخروج','سجلّ الحصّة']
 const arabic=x=>String(x).replace(/\d/g,n=>'٠١٢٣٤٥٦٧٨٩'[n]).replace('.', '٫')
 const html=x=>esc(String(x??''))
 const button=(txt,fn,kind='')=>B(txt,'TeacherDesk.'+fn,kind)
 const note=x=>'<p class="labNote">'+html(x)+'</p>'
 let pos=0,i=0,opened=false,shown=false,selected=null,forLesson=''
 const axis=()=>row().id+'/'+i
 const current=()=>{
  if(!sessions.has(axis()))sessions.set(axis(),{version:PATH_VERSION,key:axis(),tries:[],date:new Date().toLocaleDateString('sv-SE'),used:[],size:'',pre:'',post:'',phrase:'',reason:'',next:''})
  return sessions.get(axis())
 }
 function history(){
  const data=JSON.parse(bayanShelfStore.getItem(storeKey)||'[]')
  if(!Array.isArray(data))throw Error('invalid data')
  return data
 }
 async function start(n=0){
  const r=row()
  if(!r||!Learning.teacher()||classroom)return
  try{await Learning.load(r.id)}catch{return modal('تعذّر فتح محتوى الدرس. أعد المحاولة بعد التحقّق من ملفات التطبيق.')}
  if(!Learning.teacher()||r.id!==row()?.id||classroom)return
  if(forLesson!==r.id){i=0;forLesson=r.id}
  selected=null;go(n)
 }
 function go(n){
  if(!Learning.teacher()||n<0||n>3||classroom&&n===3)return
  pos=n;shown=opened=false;selected=null;draw()
 }
 function leave(){
  if(classroom)projectMode(false)
  if(isPoem)home();else lessonC()
 }
 function project(){
  if(classroom||!Learning.teacher()||pos===3)return
  shown=false;selected=null;projectMode(true)
  if(classroom)draw()
 }
 function stop(){
  if(!classroom)return
  projectMode(false);shown=false;opened=false
  draw()
 }
 function change(n){
  if(!row().axes[n])return
  i=n;go(pos)
 }
 function msg(t){const a=$('#labStatus');if(a){a.textContent=t;a.focus()}}
 function field(k,v){
  if(!['size','pre','post','date','reason','next','phrase','goal'].includes(k)||classroom&&k!=='phrase')return
  current()[k]=v
 }
 function question(){return bankFor(row(),i,1,pos===0?'pre':'post')[0]}
 function reveal(){
  if(!Learning.teacher()||![0,2].includes(pos))return
  const q=question()
  if(!Learning.useForClass(q))return msg('تعذر توثيق عرض المهمّة. راجع حفظ البيانات أو أكمل التدريب المؤقّت أولًا.')
  opened=true
  const d=current()
  if(!d.used.includes(q.id))d.used.push(q.id)
  draw()
 }
 function answer(){
  if(!opened||classroom||![0,2].includes(pos))return
  shown=!shown;draw()
 }
 function assessment(){
  const q=question()
  const step=pos===0?'اطرح السؤال قبل النقاش. اطلب من كل طالب استجابة قصيرة.':'استخدم السؤال الجديد مع المجموعة نفسها، وبالمستوى والمعيار نفسيهما.'
  const controls=button(pos===0?'انتقل إلى تجربة الصف':'راجع سجلّ الحصّة','go('+(pos===0?1:3)+')')
  if(!opened)return '<h2>'+stages[pos]+'</h2><p>'+step+'</p>'+
    note('الفتح يعرض مهمة القياس المتوسطة على الصف. تصبح هذه الصيغة تدريبًا في المعاينة على هذا الجهاز، ويبقى البديل المستقل متاحًا.')+
    '<div class="actions">'+button('اعرض السؤال','reveal()','primary')+(pos===2&&classroom?'':controls)+'</div>'
  const oral=q.paired?'<p>استمع إلى كلّ ثنائي. بعد توضيح الرأي يضيف المحاور اعتراضًا جديدًا. احسب الردود الشفهية التي شهدتَها فقط.</p>':''
  return '<span class="eyebrow">'+stages[pos]+' · '+N(q.max)+' درجات</span><p class="labPrompt">'+html(q.stimulus)+'</p><h2>'+html(q.q)+'</h2>'+oral+
    '<div class="labCriteria">'+q.rubric.map(c=>'<span>'+html(c.name)+' · '+N(c.points.at(-1))+'</span>').join('')+'</div>'+
    (shown&&!classroom?'<aside class="private"><h3>للمعلّم بعد جمع الإجابات</h3><p>'+html(q.a)+'</p>'+q.rubric.map(c=>'<p><b>'+html(c.name)+'</b><br>'+c.descriptions.map((t,n)=>N(c.points[n])+' · '+html(t)).join('<br>')+'</p>').join('')+'</aside>':'')+
    '<div class="actions">'+(classroom?(pos===0?controls:button('إنهاء العرض','stop()','primary')):button(shown?'احجب دليل التصحيح':'دليل التصحيح بعد جمع الإجابات','answer()')+controls)+'</div>'
 }
 function example(){
  const a=row().axes[i]
  return (isPoem?V[axes[i][1]-1][2]:a[2]).split(/[.؟]/u).filter(t=>t.trim().length>10)[0]||PathData[axis()].model
 }
 function fill(){
  const el=$('#classPhrase')
  if(el){el.value=example().trim().slice(0,340);field('phrase',el.value);el.focus()}
 }
 function classify(){
  const phrase=current().phrase.trim()
  if(!phrase||!/[ء-غف-يٱ]{2,}/.test(phrase.normalize('NFKC').replace(/[ـً-ٰٟ]/gu,'')))return msg('اكتب عبارة عربية قصيرة قالها الصف أو جرّب مثال الدرس.')
  const d=current()
  if(d.tries.at(-1)?.phrase===phrase)return msg('عدّل العبارة لتلاحظ أثر التغيير في الترشيح.')
  const matches=SkillMatch.predict(catalog,phrase).map(({key,title,lesson,clues})=>({key,title,lesson,clues}))
  d.tries.push({phrase,matches,sample:phrase===example().trim().slice(0,340)})
  if(d.tries.length>6)d.tries.shift()
  draw()
  $('#labOutcome')?.focus()
 }
 function attempt(x){
  if(!x)return ''
  return '<article class="labMatch"><small>'+(x.sample?'مثال من الشرح':'عبارة أدخلها المعلّم')+'</small><p>«'+html(x.phrase)+'»</p>'+
    (x.matches.length?x.matches.map((m,n)=>'<div class="candidate"><b>'+N(n+1)+' · '+html(m.title)+'</b> <small>'+html(m.lesson)+'</small><p>قرائن اللفظ · '+m.clues.map(t=>'<mark>'+html(t)+'</mark>').join(' ')+'</p></div>').join(''):
     '<p>لم يجد المصنّف قرائن كافية. أضيفوا شاهدًا أدقّ أو ناقشوا ما أغفلته الكلمات.</p>')+'</article>'
 }
 function laboratory(){
  const d=current(),last=d.tries.at(-1)
  return '<h2>هل أصاب المصنّف؟</h2><p>اقترحوا عبارة من الدرس وتوقّعوا المهارة الأقرب. بعد ظهور الترشيح تدافع مجموعة عنه وتعترض أخرى بشاهد. غيّروا كلمة ثم قارنوا النتيجتين.</p>'+
    '<label for="classPhrase">عبارة الصف دون أسماء أو بيانات شخصية</label><textarea id="classPhrase" maxlength="340" rows="2" autocomplete="off" oninput="TeacherDesk.field(\'phrase\',this.value)">'+html(d.phrase)+'</textarea>'+
    '<div class="actions">'+button('صنّف العبارة','classify()','primary')+button('استخدم مثالًا من الشرح','fill()')+(last?button('انتقل إلى السؤال الجديد','go(2)'):'')+'</div>'+
    (last?'<section id="labOutcome" tabindex="-1"><h3>'+(d.tries.length>1?'كيف تغيّر الترشيح؟':'ما الدليل على قبول الترشيح أو ردّه؟')+'</h3><div class="labPair">'+d.tries.slice(-2).map(attempt).join('')+'</div></section>':'')+
    note('يقارن المصنّف المحلي ألفاظ العبارة بشروح ٢٢١ محورًا. قد يتشابه اللفظ ويختلف المعنى. لا يضع درجة ولا يرسل العبارة إلى أي خدمة.')+
    D('كيف يعمل؟',note('يتعلّم من أمثلة لها عناوين معروفة. يعطي الكلمات الأقل شيوعًا وأزواج الكلمات وزنًا أكبر باستخدام TF-IDF، ويرتّب الشروح بحسب تشابه جيب التمام. قد يمتنع عن الترشيح. قارنوا بين الجملة ونفيها لتكتشفوا حدود التصنيف.'))
 }
 function count(s){
  const raw=String(s).trim().replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace(/[۰-۹]/g,x=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(x))
  return /^\d{1,5}$/.test(raw)?Number(raw):NaN
 }
 function measure(d){
  const [n,a,b]=[d.size,d.pre,d.post].map(count)
  if(!n||![a,b].every(x=>Number.isInteger(x)&&x>=0&&x<=n))return null
  const fmt=v=>arabic(Number(v.toFixed(1)))
  return {size:n,pre:a,post:b,delta:100*(b-a)/n,summary:'قبل النشاط '+fmt(a)+' من '+fmt(n)+' ('+fmt(a*100/n)+'٪) · بعده '+fmt(b)+' من '+fmt(n)+' ('+fmt(b*100/n)+'٪) · '+(b===a?'لا تغيّر':(b>a?'ارتفاع':'انخفاض')+' بمقدار '+fmt(Math.abs((b-a)*100/n))+' نقطة مئوية')}
 }
 function recalculate(){
  const x=measure(current())
  $('#labResult').textContent=x?x.summary:'أدخل أعدادًا صحيحة للمجموعة نفسها. لا يتجاوز عدد الناجحين عدد المشاركين.'
 }
 function paper(d){
  const e=PathData[d.key],m=measure(d)
  return '<article class="labSheet"><small>بَيان · سجلّ الحصّة · '+html(d.date)+'</small><h2>'+html(row().t)+' · '+html(row().axes[i][0])+'</h2><p><b>الهدف</b> '+html(d.goal||e.skill)+'</p>'+
   '<p><b>أداة التحقّق</b> مقارنة اقتراح المصنّف المحلّي بشاهد من المنهج وتبرير القبول أو الاعتراض.</p>'+
   '<p>مهمّتان بالمستوى المتوسط للمجموعة نفسها. النجاح وفق قاعدة المسار، بلوغ ٨٠٪ مع جزء صحيح في كل معيار جوهري.</p>'+
   '<div class="labResult">'+html(m?.summary)+'</div><div class="labPair">'+d.tries.map(attempt).join('')+'</div>'+
   '<p><b>الدليل من نقاش الصف</b> '+html(d.reason)+'</p><p><b>الإجراء اللاحق</b> '+html(d.next)+'</p>'+
   '<p>المهمتان · '+html(d.used.join(' ، '))+'</p><small>سجّل المعلّم هذه الأعداد. لا يكفي الفرق بين النتيجتين لتحديد سبب التغيّر.</small></article>'
 }
 function evidence(){
  const d=current(),e=PathData[axis()],m=measure(d)
  const inp=(label,k,opts='')=>'<label>'+label+'<input autocomplete="off" '+opts+' value="'+html(d[k])+'" id="lab-'+k+'" oninput="TeacherDesk.field(\''+k+'\',this.value);TeacherDesk.recalculate()"></label>'
  let rows=[]
  try{rows=history().filter(x=>x.key===axis())}catch{return '<p role="alert">تعذّرت قراءة سجلّ الحصص. لن نكتب فوقه. تحقّق من إتاحة التخزين المحلي.</p>'}
  if(selected)return paper(selected)+'<div class="actions noprint">'+button('طباعة السجلّ','printSheet()','primary')+button('تنزيل بيانات الحصّة','exportOne()')+button('العودة إلى سجلّ الحصّة','go(3)')+'</div>'
  return '<h2>سجلّ الحصّة</h2>'+note('دوّن ما لاحظته في إجابات الطلبة دون أسماء أو بيانات شخصية. تُحفظ الملاحظات على هذا الجهاز فقط عند اختيار «حفظ السجلّ».')+
   (rows.length?'<div class="actions savedLab">'+rows.map((x,j)=>button('حصّة '+N(j+1)+' · '+html(x.date),'read('+j+')')).join('')+'</div>':'')+
   '<div class="labForm">'+inp('تاريخ الحصة','date','type="date"')+inp('عدد المشاركين','size','inputmode="numeric"')+inp('نجحوا في البداية','pre','inputmode="numeric"')+inp('نجحوا في الخروج','post','inputmode="numeric"')+'</div>'+
   '<div id="labResult" class="labResult" role="status">'+html(m?.summary||'لم تُدخل نتائج مكتملة بعد.')+'</div>'+
   note('احسب الطالب إذا بلغ ٨٠٪ مع جزء صحيح على الأقل في كل معيار جوهري. قارن المجموعة نفسها في المهمتين. لا يثبت الفرق سبب التحسّن.')+
   [['goal','هدف التعلّم',e.skill],['reason','كيف برّر الطلبة اختيارهم أو صحّحوا الخطأ؟ اذكر مثالًا من النقاش.',''],['next','ما الذي ستفعله في الحصّة التالية؟','']].map(([k,t,v])=>'<label>'+t+'<textarea rows="2" maxlength="550" id="lab-'+k+'" oninput="TeacherDesk.field(\''+k+'\',this.value)">'+html(d[k]??v)+'</textarea></label>').join('')+
   '<p>مقترح للمعلّم · '+html(m&&m.post===m.size?e.challenge:e.hint)+'</p>'+
   note('اعرض سؤالَي البداية والخروج وجرّب عبارة من الصف. يشمل السجلّ آخر محاولتين والأعداد وملاحظاتك.')+
   '<div class="actions">'+button('حفظ السجلّ','save()','primary')+button('مسوّدة جديدة','reset()')+'</div>'
 }
 function save(){
  if(classroom||!Learning.teacher()||selected||pos!==3)return
  const d=current(),m=measure(d)
  if(!m||!d.date||!d.reason.trim()||!d.next.trim()||!(d.goal??PathData[axis()].skill).trim())return msg('أكمل التاريخ والأعداد وهدف التعلّم ومثال النقاش والخطوة التالية.')
  if(d.used.length!==2||!d.tries.slice(-2).some(x=>!x.sample))return msg('اعرض سؤالَي القياس وجرّب عبارة حقيقية من الصف قبل حفظ السجلّ.')
  const record={...d,...m,tries:d.tries.slice(-2),goal:d.goal??PathData[axis()].skill}
  delete record.phrase
  try{
   const all=history()
   if(all.some(a=>JSON.stringify(a)===JSON.stringify(record)))return msg('هذا السجلّ محفوظ بالفعل.')
   const expected=JSON.stringify([...all,record])
   bayanShelfStore.setItem(storeKey,expected)
   if(bayanShelfStore.getItem(storeKey)!==expected)throw Error('storage')
   selected=record;draw()
  }catch{msg('تعذّر الحفظ. تبقى المسوّدة في الذاكرة حتى إغلاق الصفحة.');$('#labStatus')?.insertAdjacentHTML('afterend',button('نزّل المسوّدة','draftFile()'))}
 }
 function read(n){
  if(classroom||!Learning.teacher()||pos!==3)return
  selected=history().filter(x=>x.key===axis())[n];draw()
 }
 function reset(){
  if(!classroom&&confirm('بدء حصّة أخرى؟ ستُترك المسوّدة غير المحفوظة وتبقى سجلات الحصص المحفوظة.')){sessions.delete(axis());go(0)}
 }
 function printSheet(){if(selected&&pos===3&&!classroom)window.print()}
 function exportOne(){if(selected&&pos===3&&!classroom)Learning.download('bayan-'+row().id+'-'+selected.date,selected)}
 function draftFile(){if(pos===3&&!classroom)Learning.download('bayan-draft',current())}
 function draw(){
  if(!Learning.teacher()||!row()||row().id!==forLesson||classroom&&pos===3)return
  const options=row().axes.map(([t],j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+N(j+1)+' · '+html(t)+'</option>').join('')
  const block=row().axes.some((_,j)=>Learning.busy(row().id+'/'+j))
  if(!block&&pos===1)Learning.contentAccess(1)
  $('main').innerHTML='<section id="teachingLab" dir="rtl"><div class="heading noprint">'+(classroom?button('إنهاء العرض','stop()','primary'):button('أدوات الدرس','leave()','plain'))+
    '<strong>'+html(row().t)+'</strong>'+(!classroom&&pos!==3?button('عرض للصف','project()','primary'):'')+'</div>'+
    '<div class="labBar noprint"><label>المحور<select id="labAxis" onchange="TeacherDesk.change(+this.value)">'+options+'</select></label><div class="actions">'+stages.map((t,j)=>classroom&&j===3?'':button(N(j+1)+' · '+t,'go('+j+')',j===pos?'selected':'')).join('')+'</div></div>'+
    '<div class="labBody">'+(block?note(Learning.locked):pos===1?laboratory():pos===3?evidence():assessment())+'<p role="status" id="labStatus" tabindex="-1"></p></div></section>'
  focusMain()
 }
 return {start,go,change,leave,project,stop,fill,reveal,answer,classify,field,recalculate,save,read,reset,printSheet,exportOne,draftFile,measure}
})()

;
// ---- film-player.js ----
// Shared by the lesson workspace and the portable film library.
function createBayanPlayer(films,modal,root){
  const $=selector=>document.querySelector(selector)
  const $$=selector=>document.querySelectorAll(selector)
  const N=n=>String(n).replace(/\d/g,d=>'٠١٢٣٤٥٦٧٨٩'[d])
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const marker = '<svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M6 4v16M18 4v16M2 9h4M2 15h4M18 9h4M18 15h4"/><path fill="currentColor" stroke="none" d="M10 8.1v7.8l5.9-3.9z"/></svg>'
  let current = null
  function close(){
    if(!current)return
    const {player,dialog,mark}=current
    current=null
    mark.abort()
    player.pause()
    player.removeAttribute('src')
    player.load()
    if(dialog.open)dialog.close()
    dialog.classList.remove('filmTheatre')
    dialog.removeAttribute('aria-labelledby')
    if($('#filmRoom'))$('#popup').replaceChildren()
  }
  function open(row){
    if(current||!row||!Object.hasOwn(films,row.id))return
    const dialog=$('dialog')
    if(dialog.open)return
    for(const player of $$('audio,video'))player.pause()
    const frames=films[row.id]
    const url=root+row.id+'.mp4'
    const markup='<article id="filmRoom" dir="rtl">'+
      '<div class="filmHeading">'+marker+'<h2 id="filmTitle">'+esc(row.t)+'</h2></div>'+
      '<video id="filmPlayer" playsinline controls preload="metadata" dir="ltr" aria-label="'+esc(row.t)+'" aria-describedby="filmHelp"></video>'+
      '<div class="filmFoot"><div class="filmChapters" aria-label="مشاهد الفيلم" role="group">'+
        frames.map((lines,i)=>'<button type="button" data-frame="'+i+'" aria-label="المشهد '+N(i+1)+' · '+esc(lines[0])+'" title="'+esc(lines[0])+'">'+N(i+1)+'</button>').join('')+
      '</div><div class="filmOpts"><button type="button" id="filmRestart" aria-label="إعادة الفيلم من البداية" title="إعادة الفيلم من البداية"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4v6h6M3.5 10a9 9 0 1 1 1.7 8"/></svg></button><button type="button" id="filmQuestion">سؤال النقاش</button><a class="filmSave" download="Bayan-'+row.id+'.mp4" href="'+url+'">تنزيل الفيلم</a></div></div>'+
      '<p id="filmHelp" role="status" hidden></p>'+
      '<details id="filmTranscript"><summary>نصّ المشاهد</summary><ol>'+
       frames.map((lines,i)=>'<li><button type="button" data-frame="'+i+'" aria-label="انتقل إلى المشهد '+N(i+1)+'">'+N(i+1)+'</button><p>'+lines.map(esc).join('<br>')+'</p></li>').join('')+
      '</ol></details></article>'
    const mark=new AbortController(), opts={signal:mark.signal}
    dialog.classList.add('filmTheatre')
    dialog.setAttribute('aria-labelledby','filmTitle')
    modal(markup)
    const player=$('#filmPlayer'),info=$('#filmHelp'),transcript=$('#filmTranscript'),question=$('#filmQuestion')
    const ctx=current={player,dialog,mark}
    let scene=-1, target=null, failed=false, jump=0, stoppedSeek=null
    const fallback=()=>{
      if(current!==ctx)return
      failed=true
      player.hidden=true
      info.hidden=false
      info.textContent='تعذّر تشغيل الفيلم هنا. افتح ملف الفيديو من مجلّد الأفلام أو تابع نصّ المشاهد.'
      transcript.open=true
      for(const el of $$('#filmRoom [data-frame],#filmQuestion,#filmRestart'))el.disabled=true
    }
    function update(){
      const n=Math.min(7,Math.floor(player.currentTime/7.5))
      if(scene===n)return
      scene=n
      for(const el of $$('#filmRoom [data-frame]')){
        if(Number(el.dataset.frame)===n)el.setAttribute('aria-current','step')
        else el.removeAttribute('aria-current')
      }
    }
    function seek(n,hold=false){
      if(failed)return
      if(!Number.isFinite(player.duration)){target=[n,hold];return}
      target=null
      const serial=++jump,wasPlaying=!player.paused
      stoppedSeek=null
      player.pause()
      if(transcript.open){transcript.open=false;dialog.scrollTop=0}
      const place=()=>{
        if(current!==ctx||serial!==jump||failed||hold&&!player.paused)return
        // Land beyond the dissolve so even a paused discussion frame is legible.
        const time=n===0?0:n*7.5+(hold?3:2)
        if(hold)stoppedSeek={time,serial,retries:1}
        player.currentTime=time
        update()
        if(!hold)play()
      }
      // Let the audio clock settle before a stopped seek in WebKit.
      if(hold&&wasPlaying)requestAnimationFrame(()=>requestAnimationFrame(place))
      else place()
    }
    function play(){
      player.play()?.catch(err=>{
        if(current!==ctx||failed||err.name==='AbortError')return
        if(err.name==='NotSupportedError')return fallback()
        info.textContent='اضغط زرّ التشغيل في الفيديو للبدء.'
        info.hidden=false
      })
    }
    const on=(el,type,fn)=>el.addEventListener(type,fn,opts)
    on(dialog,'close',close)
    on(window,'pagehide',close)
    on(window,'hashchange',close)
    on(document,'visibilitychange',()=>{if(document.hidden)player.pause()})
    on(player,'error',fallback)
    on(player,'timeupdate',update)
    on(player,'seeked',()=>{
      if(player.seeking)return
      // A paused seek can inherit a tick of the old audio clock. Correct a
      // missed frame once, without snapping back a later manual seek.
      const pending=stoppedSeek
      stoppedSeek=null
      if(pending&&pending.serial===jump&&player.paused&&pending.retries){
        const drift=player.currentTime-pending.time
        if(Math.abs(drift)<0.25&&(drift < -1e-6||drift >= 1/24)){
          stoppedSeek={...pending,retries:0}
          player.currentTime=pending.time
        }
      }
      update()
    })
    on(player,'play',()=>{stoppedSeek=null})
    on(player,'loadedmetadata',()=>{if(target)seek(...target)})
    on(player,'playing',()=>{info.hidden=true})
    on(player,'ended',()=>seek(7,true))
    on(transcript,'toggle',()=>{if(transcript.open)player.pause()})
    on($('#filmRestart'),'click',()=>seek(0))
    on(question,'click',()=>seek(7,true))
    for(const el of $$('#filmRoom [data-frame]'))on(el,'click',()=>seek(Number(el.dataset.frame)))
    player.src=url
    update()
    play()
  }
  return {open,marker,close}
}

;
// ---- cinema.js ----
// The movie is deliberately loaded on request, never when the lesson is listed.
const BayanCinema = (() => {
  const films = {"m1-12":[["أبو الطيّب المتنبّي","بين شاعر وأمير","كيف ينقلب المدح عتابًا؟","المؤنس • الفصل الأوّل"],["من الكوفة إلى السماوة","خالط الصبيّ أعراب السماوة.","تلقّف من أفواههم","فصيح الكلام."],["في مجلس سيف الدولة","أُعجب بانتصارات الأمير،","فمدحه. وكان يرى لنفسه","منزلةً في ذلك المجلس."],["من عتابه للأمير","«يا أعدلَ الناسِ","إلّا في معاملتي»","توقّف قليلًا عند «إلّا»."],["موضع الخصومة","مدح عدلَ الأمير،","وشكا ما لقيه منه.","فمَن يُنصفه من الأمير؟"],["في مصر","ورجا من كافور ولايةً،","وطال انتظاره","دون أن يبلغ ما أراد."],["ما حملته الرحلة","أخذ من البادية لسانه،","وحمل إلى مجالس الأمراء","طموحًا يتجاوز قول الشعر."],["للنقاش • ص ١٢–١٤","أيّهما أجرأ في رأيك،","أن تطلب ولايةً أم تعاتب","أميرًا في عدله؟","دافع عن اختيارك من السيرة."]],"m1-16":[["[موسيقى] رسالة إلى جدّتي","كيف صار الفرح حزنًا؟"],["الكوفة. طال غياب الحفيد.","فكتبت الجدّة تشكو إليه شوقها وتنتظر أن تراه من جديد."],["تعذّر عليه بلوغ الكوفة، فكتب إليها من بغداد","يرجو أن تلحق به هناك."],["وصل الكتاب. قبّلت الجدّة رسالة حفيدها،","وغلبها الفرح حتى ماتت."],["أتاها كتابي بعد يأس وترحة","فماتت سرورًا بي فمُتُّ بها غمّا.","اقرأ العجز ثانيةً. مَن الذي يروي الحكاية؟"],["ماتت الجدّة حقًّا، أمّا الحفيد","فصوّر شدّة حزنه موتًا."],["كذا أنا يا دنيا إذا شئتِ فاذهبي","ويا نفسُ زيدي في كرائهها قُدُمًا.","يأمر الدنيا أن تذهب، ونفسه أن تتقدّم."],["هل انتهى الحزن؟ أم أن الفخر طريقة لمواجهته؟","استدلّ ببيتين من القصيدة."]],"m1-22":[["من خصائص شعر المتنبّي","صوتٌ بين أصوات","كيف نعرف ما أضافه الشاعر؟","المؤنس • الفصل الأوّل"],["في صحبة السابقين","يسمع القارئ في شعره","أصداء شعراء سبقوه،","ويجد للمتنبّي صوته."],["تجربة خاصّة","فقدَ جدّته.","بأيّ كلمة يبدأ رثاءها؟"],["مطلع المرثيّة","«ألا لا أرى الأحداث حمدًا","ولا ذمّا»","البيت الأوّل • ص ١٦"],["قبل حكاية الفقد","بدأ بحكمة في حوادث الدهر.","وقد يجد فيها من فقد عزيزًا","عبارةً عن حزنه."],["ما بقي من البناء","تتكرّر الميم رويًّا،","وتتوالى الأبيات","على وزن واحد."],["من أين دخل إلى غرضه؟","حافظ على الوزن والقافية،","واختار الحكمة مدخلًا","إلى خبر الفقد."],["للنقاش • ص ١٦ و٢٢–٢٣","لو بدأ بخبر موت جدّته،","ماذا كان سيتغيّر","في وقع الرثاء؟","قارِن بين المطلع وبيت الرسالة."]],"m1-24":[["ملأ الدنيا وشغل الناس","ديوانٌ لا يهدأ","لماذا نعود إلى المتنبّي؟","ثلاث قراءات • المؤنس"],["عند أحمد أمين","نقرأ في شعره طموحًا","وثقةً بالنفس،","فنُعجَب بصاحبهما."],["في نفس القارئ","لعلّ ما يفتن القارئ","صفةٌ يتمنّاها لنفسه.","فهل نحبّ كلّ بيت لهذا؟"],["عند شكيب أرسلان","ربّما سمعنا حكمةً","فوجدنا فيها ما نشعر به","وعجزنا عن قوله."],["لنجرّب القراءة","في مرثيّة الجدّة،","ماذا تتوقّع أن تسمع","بعد حكاية موتها؟"],["مفاجأة الخاتمة","يرتفع صوت الفخر.","لِمَ يفخر الشاعر هنا؟","سؤال يعيدنا إلى القصيدة."],["عند حسين الواد","حين يخالف البيت توقّعنا،","نعود نلتمس له تفسيرًا.","ويقرؤه جيلٌ آخر من جديد."],["للنقاش • ص ٢٤–٢٥","أيّ قراءة تفسّر تعلّقك","ببيت تتذكّره اليوم؟","أسمعنا البيت وعلّل اختيارك."]],"m1-28":[["من الأدب الأندلسي","مدينةٌ ومجالس كثيرة","إلى أين يحمل الشاعر شعره؟","المؤنس • الفصل الأوّل"],["من الولاة إلى الأمويين","اختار عبد الرحمن الداخل","قرطبة عاصمةً، وازدهرت","في عهد عبد الرحمن الثالث."],["عصر الطوائف","انقسمت البلاد،","وتعدّدت الممالك،","منها غرناطة وإشبيلية."],["لمن يُنشد الشاعر؟","بتعدّد البلاطات،","قد يتنافس الأمراء","في استمالة المادحين.","احتمالٌ نستنبطه من تغيّر الحكم."],["بين المشرق والأندلس","حاكى الشعراء أهل المشرق،","وغنّوا للحب.","فأين نسمع التجديد؟"],["في الموشّح","قد يبقى الغزل،","ويتبدّل الإيقاع","وتتنوّع القوافي."],["وقلم الكاتب؟","في الرسائل عنايةٌ بالمعنى","وميلٌ إلى الإيجاز،","وسجعٌ يرد أحيانًا."],["للنقاش • ص ٢٨–٣١","كيف تسمع صلةً بالمشرق،","ثم تميّز صوت الأندلس؟","اختر دليلًا من الشعر وآخر من النثر."]],"m1-32":[["ابن زيدون في الزهراء","حين يبتسم الروض","لِمَ تدمع عيون الزهر؟","«سلوتم وبقينا نحن عشّاقا»"],["قبل أن يصف المكان","يقول ابن زيدون «مشتاقًا».","بتلك العين يطلّ","على أفق الزهراء."],["رِقّة النسيم","يهبّ النسيم عليلًا،","فيخيّل إلى الشاعر","أنّه يشفق عليه."],["على صفحة الماء","يلمع الماء كالفضّة،","ويبدو الروض مبتسمًا.","فتعود ذكرى أيّام الوصل."],["ما اختلساه من الدهر","هنا مضت ساعات الأنس.","ما الذي يراه اليوم","حين ينظر إلى الزهر؟"],["عيونٌ ساهرة","تنقلب قطرات الندى دموعًا،","وكأنّ الزهر شاركه","أرَقَ الفراق."],["ثبات العهد","«سلوتم وبقينا نحن عشّاقا»","تأمّل ما بين «سلوتم» و«بقينا»."],["للنقاش • ص ٣٢–٣٣","ما الذي تمنّاه من النسيم","بعد أن رآه يُشفق عليه؟","استدلّ بموضعين من القصيدة."]],"m1-38":[["الطبيعة في شعر الأندلس","حديقةٌ تتكلّم","مَن علّم الزهر البكاء؟","المؤنس • الفصل الأوّل"],["حياةٌ بين الرياض","غرس أهل الأندلس الحدائق،","وعقدوا في ظلالها","مجالس الأُنس."],["ما تراه العين","مجرى ماءٍ بين الأشجار،","وضوءٌ على الزهر،","وقطرةٌ تكاد تسقط."],["تجربة في الوصف","على الزهرة قطرة ندى.","في عين الزهرة دمعة.","هل تغيّر المشهد؟"],["ما أضافه الخيال","منحنا الزهرة عينًا،","ثم حمّلنا قطرة الماء","حزن إنسان."],["في قصيدة ابن زيدون","يرى لدموع الزهر صلةً","بأرَقه وحنينه","إلى أيام الوصل."],["حين يمتزج الغزل بالوصف","هكذا يتسلّل الغزل","إلى وصف الروض،","وتحضر الغائبة في الزهر."],["للنقاش • ص ٣٨–٣٩","لو زال الشوق من القصيدة،","فأيّ مشهد يتغيّر معناه؟","اقرأ البيت وبيّن أثر لفظ واحد."]],"m1-42":[["أدب المقامات","مَن صاحب الحيلة؟","رجلٌ يحكي وآخر يكسب رزقه.","المؤنس • الفصل الأوّل"],["في مقامات الهمذاني","نتبع عيسى بن هشام،","نرى الناس بعينيه","ونسمع منه خبر المجلس."],["وجهٌ يتبدّل","يطلّ أبو الفتح الإسكندري","في هيئة، ثم يلقاه الراوي","في موضع آخر بهيئة جديدة."],["ما وراء البلاغة","يستميل الأسماع ببيانه،","ويمدّ الناس أيديهم","بشيءٍ من المال."],["الكُدْية","هنا يتّخذ البطل من فصاحته","وسيلةً لاستجداء العطاء.","فماذا صنع الراوي؟"],["عينُ الحكاية","الراوي يختار متى نعرف","مَن يقف في وسط المجلس.","وقد نُخدع معه لحظةً."],["وما الذي غاب؟","قد يأسرنا جرس السجع،","ثم ينفضّ المجلس","ونكاد نجهل خفايا البطل."],["للنقاش • ص ٤٢–٤٥","ماذا تكشف حيلة واحدة","عن حياة أهل ذلك العصر؟","وأين يقف دليلنا؟","اختبر رأيك بخاتمة مقامة قرأتها."]],"m1-47":[["المقامة القريضيّة","آخرُ مَن تكلّم","كيف استأثر بالمجلس؟","جرجان • حكاية عيسى بن هشام"],["على طرف المجلس","ينصت شابّ إلى حديث القوم.","يقول الراوي عنه","«كأنّه يفهم»."],["دارت المناظرة","يعرض الشاب أن يجيب.","فأيهما أشعر،","جرير أم الفرزدق؟"],["هو نفسه الذي صمت","يرى في نسيب جرير رِقّةً،","وفي فخر الفرزدق جزالةً.","اختلف الغرض فاختلف الحكم."],["والآن دور الشاب","يسألونه عن شعره وخبره،","فيجمعهما في رَجَزٍ","يشكو فيه تقلّب حاله."],["حين رقّت القلوب","يذكر عجوزًا في شعره،","فيمنحه القوم من مالهم.","وينصرف."],["حين تَبِعَه عيسى","تعرّف عيسى أبا الفتح.","وسأله عن عجوزٍ","لم يعهدها في قصّته.","«فأيُّ عجوزٍ لك…؟»"],["للنقاش • ص ٤٧–٤٨","بعد انكشاف الحيلة،","كيف تقرأ صمت الشابّ","في أوّل الحكاية؟","اربط تفصيلًا من البدء بآخر من الختام."]],"m1-55":[["المقامة الصحاريّة","ابتسامة في صحار","لماذا فرح هلال ثم احتار؟","المؤنس • الفصل الأوّل"],["من الطريق إلى المجلس","يدخل هلال بن إياس صحار،","ويلمح جمعًا من الناس","في وسطه شيخ يتكلّم."],["لِمَن يتكلّم الشيخ؟","يوجّه إلى ابنه وصايا،","والقوم يسمعون","ما يقوله في نثر مسجوع."],["التفاتة إلى الجمع","يخاطب الحاضرين،","ويشكو في شعره عُسرًا","أعقب يُسرًا."],["أوّل من أعطى","يمنحه هلال شيئًا من ماله،","ويتبعه الناس.","ثم يبتسم الشيخ."],["صاحبٌ قديم","يُطيل هلال النظر إليه.","إنّه أبو الهيثم!","ويسرّه أن يجتمعا من جديد."],["وقت القيلولة","يتظاهر الشيخ بالنوم.","يغفو هلال وحين يصحو","لا يجد صاحبه."],["للنقاش • ص ٥٥–٥٧","متى تغيّرت ثقتك بالشيخ؟","وهل سبقك هلال إلى الريبة؟","علّل رأيك بفعلين من الحكاية."]],"m1-63":[["السرد في المقامة","هل نصدّق كلّ حكاية","تبدأ بلفظة «حدّثنا»؟","المؤنس • الفصل الأوّل"],["خبرٌ له صاحب","يقول الراوي «حكى»","ثم يذكر مَن حكى له،","فيعرف السامع مصدر الخبر."],["من أين جاءت الصيغة؟","أخذ كتّاب المقامات","صيغ الإسناد من رواية","الحديث وتدوين الأخبار."],["حين تدخل عالم الخيال","تنسب المقامة الحكاية","إلى راوٍ مسمًّى،","فتبدو كأنّها وقعت."],["بين الأثر والبرهان","يشعر السامع أنّه في المجلس.","فهل يكفي هذا الشعور","لإثبات ما جرى فيه؟"],["سؤال عبد الملك مرتاض","عاشت المقامة زمنًا طويلًا.","فكم تغيّر بناؤها","على امتداد ذلك الزمن؟"],["البطل يبدّل ثيابه","يتكرّر البطل والراوي،","ويستوقفنا جمال اللفظ.","ماذا بقي خارج الضوء؟"],["للنقاش • ص ٦٣–٦٤","هل حجبت براعة اللغة","حياة الناس في المقامة؟","ناقش رأي مرتاض بمشهد قرأته."]],"m1-65":[["في مقامات البرواني","مجلسٌ أم حكاية؟","كيف اتّسعت كلمة «مقامة»؟","المؤنس • الفصل الأوّل"],["مَن ملأ المكان؟","هذا موضع يجتمع فيه الناس.","تدلّ المقامة على المجلس،","وقد يُراد بها أهله."],["وماذا سمع الحاضرون؟","ينتقل الاسم إلى ما يُلقى","على الجماعة من كلام.","ثم نقرأ «مقامة» فنًا أدبيًّا."],["متى نشأ الفنّ؟","اختلف الدارسون في بداياته.","وعند الهمذاني استقرّ","له بناء فنّيّ."],["في حكاية البرواني","يصل هلال بن إياس إلى صحار.","عرفنا المدينة،","فأين تدور الحكاية؟"],["داخل الإطار","من شوارعها إلى مجلس الشيخ،","ومن الجمع إلى صوت واحد.","يضيق المكان شيئًا فشيئًا."],["راوٍ يتنقّل وبطل يتلوّن","بخطى هلال نكتشف المدينة،","وبحيلة أبي الهيثم","نُعيد فهم ما رأيناه."],["للنقاش • ص ٦٥–٦٧","كيف يتغيّر خطاب الشيخ","لو خلا المجلس من الناس؟","استعن بموضعين من الصحاريّة."]],"m1-72":[["روافد الفكر الإسلاميّ","سيلٌ عظيمٌ في الوادي","من أين جاء ماؤه؟","صورة عند أنيس المقدسي"],["روافدُ المعرفة","تجتمع مياهٌ قليلةٌ في وادٍ،","فيقوى سيلُه، كما تلتقي","معارفُ أممٍ شتّى."],["من اليونانيّة","نُقلت إلى العربيّة مؤلّفات","في الطبّ والرياضيّات والفلك.","ماذا بعد الترجمة؟"],["ما يفعله القارئ بالكتاب","درس العلماء ما نُقل،","وشرحوا مسائله،","ثم ألّفوا في تلك العلوم."],["من الفارسيّة","يبرز اسم ابن المقفّع","بين من نقلوا عن الفارسيّة.","هنا نعرف اسم المترجم."],["وما طريق الرافد الهنديّ؟","يذكر الكاتب نقل الكتب","والاتصال بالتجارة،","ويحتمل وساطة اليونان."],["على رصيف الميناء","قد تكشف سفينة طريقًا","للاتّصال بين بلدين.","فهل تنفي سائر الطرق؟"],["للنقاش • ص ٧٢–٧٥","أين ينتهي نقل المعرفة","ويبدأ إغناؤها؟","استدلّ بفعلين وردا في النصّ."]],"m1-76":[["من سورة فاطر","من النظر إلى العمل","كيف تترك المعرفة أثرًا؟","تأمّل في معاني الآيات ٢٧–٣٨"],["ألوانٌ في الأرض","تدعونا الآيات إلى النظر","في اختلاف ألوان الثمار","والجبال والأحياء."],["مَن صاحب الخشية؟","في الآية الثامنة والعشرين","تقدّم المفعول به،","وتأخّر الفاعل."],["ما تكشفه الحركة","نُصب لفظ الجلالة،","ورُفع لفظ العلماء.","فما صلة العلم بالخشية؟"],["من التلاوة إلى البذل","يتلون الكتاب ويُقيمون الصلاة،","ويُنفقون ممّا رُزِقُوا","في الخفاء وعلى مرأى الناس."],["وارثو الكتاب","يتفاوتون في العمل،","فمنهم مَن يظلم نفسه،","ومقتصد ومبادر إلى الخير.","راجع معنى الآية ٣٢."],["مقابلةٌ بين مصيرين","يحمد أهل الجنّة ربّهم","على زوال الحزن، ويتمنّى","أهل النار الرجوع ليعملوا صالحًا."],["للنقاش • ص ٧٦–٧٧","كيف يتّصل النظر في الخلق","بمسؤوليّة الإنسان عن عمله؟","استدلّ بمعنيين من الآيات."]],"m1-81":[["الشكّ واليقين","خبرٌ يتبدّل","متى يتوقّف الجاحظ عن الحكم؟","المؤنس • الفصل الأوّل"],["رواية عجيبة","قيل إنّ الأُرْوِيّة تلد","مع صغيرها أفعى.","والأُرْوِيّة من ضأن الجبل.","خبرٌ ينقله الجاحظ ليفحصه."],["ورواية تخالفها","نسب آخرون ذلك","إلى أنثى النمر.","فبأيّ الروايتين نأخذ؟"],["موقف الجاحظ","يتوقّف عن الجزم،","ويميل إلى إنكار الخبر.","ما الفرق بين الميل واليقين؟"],["حوارٌ في مجلس","يفتخر أبو الجهم بيقينه،","ويفتخر المكّيّ بشكّه.","أيّهما أحقّ بالفخر؟"],["للشكّ موضعه","إذا اختلف الرواة،","فاسأل عمّا رآه كلٌّ منهم،","وما سمعه من غيره."],["ولليقين موضعه","إذا قامت الحجّة،","فما الذي يضيفه الإصرار","على الشكّ بعد ذلك؟"],["للنقاش • ص ٨١–٨٢","ما الذي يمنعك من الجزم","بصحّة الخبر أو بطلانه؟","وازن بين الروايتين واقترح دليلًا."]],"m1-86":[["المنحى العقلي عند الجاحظ","تلميذٌ يعترض","هل يمنع الإعجابُ النقدَ؟","المؤنس • الفصل الأوّل"],["مَن تعلّم منهم؟","أفاد الجاحظ من أرسطو","ومن أستاذه النظّام،","وناقش آراءهما."],["أمانة الناقد","يفهم رأي صاحبه،","ويعرضه على وجهه،","ثم يبيّن أين يعترض."],["إذا تعارض رأيان","نضع الحجّتين أمامنا.","أيّهما تشهد له الملاحظة؟","وما الذي بقي دون دليل؟"],["لِنجرّب الاستقراء","رأيتُ طائرًا يعود إلى عُشّه","مع الفجر.","أهكذا تفعل الطيور كلّها؟","مثالٌ للتأمّل"],["في الفجر التالي","أراقب أعشاشًا أخرى،","وأكرّر الملاحظة","في أوقات مختلفة."],["من الجزئيّ إلى العامّ","كلّما اتّسع الحكم،","ازددنا حاجةً إلى فحص","ما نُعمِّم عليه."],["للنقاش • ص ٨٦–٨٨","هل من حقّ القارئ أن يختبر","آراء الجاحظ بطريقته نفسها؟","صف كيف تفعل ذلك بمثال من النصّ."]],"m1-89":[["الشريعة والعقل","من المعلوم إلى المجهول","كيف بنى ابن رشد حجّته؟","المؤنس • الفصل الأوّل"],["بداية النظر","ينطلق من دعوة الشرع","إلى تأمّل الموجودات.","فماذا يعني الاعتبار؟"],["مثالٌ على القياس","كلّ مربّع رباعيّ الأضلاع،","وهذه البلاطة مربّعة.","فما الذي نعرفه الآن؟"],["خطوة بين حكمين","للبلاطة أربعة أضلاع.","من أمرين معلومين","استخرجنا نتيجةً تلزم عنهما."],["أداةٌ لها شروط","يرى ابن رشد أنّ النظر","يقتضي معرفة أنواع البراهين","وشروطها."],["هل نبدأ من جديد؟","يستعين الصانع بأداةٍ","صنعها غيره إذا صلحت لغرضه.","فكيف نقرأ كتب السابقين؟"],["قبل أن نأخذ برأيهم","نفحص ما بلغوه من نظر،","ونقدّر موافقته للحقّ","على ضوء الدليل."],["للنقاش • ص ٨٩–٩٠","أيّ جزء من مثال الصانع","يفسّر موقف ابن رشد","من عمل السابقين؟","اربطه بعبارة من النصّ."]],"m1-91":[["فصل «عقل» في المعجم","شاهدٌ في موضعين","هل نبحث عن لفظ أم معنى؟","المعجم المفهرس لمعاني القرآن الكريم"],["لنبدأ من المعنى","نبحث عن صلة العقل بالسمع.","أيّ عنوان فرعيّ","يقرّبنا من غايتنا؟"],["في العمود الأيسر","نفتح الصفحة ٩٢،","ونقصد «العقل والسمع»،","ثم نتتبّع الإحالات."],["علامتان للوصول","اسم السورة ورقم الآية.","من شواهد هذا الباب","الآية السابعة من البقرة."],["لنتتبّع الرقم نفسه","تأمّل العمود الأيمن","تحت عنوان «العقل والبصر».","أيّ إحالة عادت؟"],["مدخلان إلى شاهد واحد","تحت العنوانين إحالةٌ","إلى البقرة، الآية السابعة.","ما الذي يجمعهما؟"],["من الفهرس إلى السياق","نقرأ الآية في موضعها،","وننظر في صلتها بكلّ عنوان","قبل أن نفسّر التكرار."],["للنقاش • ص ٩١–٩٢","أيّ معنى نُغفله لو وقفنا","عند أوّل إحالة وجدناها؟","فسّر بالرجوع إلى سياق الآية."]],"m1-100":[["في غرور المطامع","ماذا يبقى لمن جمع؟","أبو العتاهية يحاسب نفسه.","المؤنس • الفصل الأوّل"],["في العصر العبّاسي","تجاور الترف والحرمان،","وعلا في شعر الزهد","صوتٌ يسائل الرغبة في المال."],["عتاب النفس","«حتّى متى يستفزّني الطمع؟»","لِمَ أطلب المزيد","وفيما يكفيني مُتّسع؟"],["مرارة التجربة","يلهج بمرارة نبتتين،","الصّاب والسَّلَع،","ليقرّب مرارة ما لقيه."],["رحل من جمعوا","تأمّل مَن خلّفوا الثروة.","أيُّ شيء منها صحبهم","إلى قبورهم؟"],["«غدًا» ثمّ «غدًا»","يتكرّر الوعد بالحساب،","ونرى مَن بذر حبًّا","يحصد ما زرع."],["من الفرد إلى الجماعة","بدأ الشاعر يسائل نفسه،","وها هو يرى حبّ الدنيا","يُفرّق شمل الناس."],["للنقاش • ص ١٠٠–١٠١","أيّ حصادٍ يمكن أن تجنيه","جماعة يملؤها الطمع؟","صِل صورة الزرع بخاتمة القصيدة."]],"m1-104":[["بين شاعرين زاهدين","بعد أن انفضّ المجلس","كيف يبدو الندم في الشعر؟","أبو نواس وأبو العتاهية"],["في قراءة مصطفى الشكعة","قد يدفع الإفراط في اللذّة","صاحبه إلى النفور منها،","فتلوح له فكرة الزهد."],["عند أبي نواس","في أيّام لهوه كان يندم،","ثم يعود إلى ما كان فيه.","فماذا تغيّر في آخر عمره؟"],["في آخر شعره","«يا ربِّ إن عظُمت ذنوبي","كثرةً، فلقد علمتُ","بأنّ عفوك أعظمُ»"],["من الاعتراف إلى الرجاء","أقرّ بعِظَم الذنب،","ثم تعلّق بالعفو.","قارن «عظُمت» و«أعظم»."],["عند أبي العتاهية","«تصبَّرْ عن الدنيا»","أين يقف القارئ","حين يسمع هذا الأمر؟"],["المخاطَب يتغيّر","نسمع شاعرًا يناجي ربّه،","ثم نسمع آخر يطلب منّا","أن ندرّب النفس على الصبر."],["للنقاش • ص ١٠٤–١٠٦","أيّ الصوتين أقرب إليك،","المناجاة أم الموعظة؟","استدلّ بصيغة لغويّة من كلّ شاهد."]],"m1-107":[["الصنعة عند أبي العتاهية","خريطةٌ للعقول","كيف نرسم ما لا نراه؟","المؤنس • الفصل الأوّل"],["كلمات من كلّ يوم","بابٌ يُغلَق، وبابٌ يُفتَح.","يكرّر الشاعر اللفظ","فتتجدّد أمامنا مداخل الدنيا."],["والآن تأمّل الطريق","سهلٌ منبسط إلى جوار أرض","وعرةٍ تصعب على الماشي.","ما صلة هذا باختلاف العقول؟"],["«من العقول سهول»","تمنحنا تضاريس الأرض","صورةً نقيس بها التفاوت","بين عقول الناس."],["صديقان تغيّر ما بينهما","«قد كان وجهي لديك معرفةً»","فماذا صار اليوم؟"],["من لغة النحو","يقابل المعرفة بالنكرة،","فيصوّر كيف غدا المألوف","غريبًا في عين صاحبه."],["من أين جاءت الدهشة؟","نعرف السهل والوعر،","ونعرف مصطلحَي النحو.","والشاعر يغيّر موضعهما."],["للنقاش • ص ١٠٧–١٠٨","لو قال إنّ العقول تختلف،","فماذا يضيع من الصورة؟","استشهد بلفظين من البيت."]],"m1-115":[["خراب القيروان","هل تُرثى مدينة؟","الحُصْريّ يسأل عن أحبّته.","المؤنس • الفصل الأوّل"],["ما الذي يُحيي الوطن؟","تطيب الحياة باجتماع الأحبّة.","وحين يتفرّقون،","بأيّ معنى يموت الحيّ؟"],["بين «عسى» و«هيهات»","يرجو قُرب الديار،","ثم يستبعد اللقاء.","يتنازعه الصوتان في بيت واحد."],["ما لا يقطعه البحر","يفصل البحر بين الأجساد،","وتتزاور الأرواح","حين يحلّ المنام."],["وحين يصحو؟","يضيق به العالم الواسع.","أين يجد خبرًا من بلده؟"],["على الشاطئ","«وأسألُ السُّفنَ عن أخبارها»","يرجو رسالة حبّ،","ويعود محمّلًا باللوعة."],["من السؤال إلى الدعاء","يدعو للقيروان بالغيث،","ويشبّه انهماره","بدمع المشتاق."],["للنقاش • ص ١١٥–١١٦","أين تسمع لوعة الفقد،","وأين ترى مناقب المدينة؟","اجمع شاهدًا للندب وآخر للتأبين."]],"m1-120":[["الغريب • أبو حيّان التوحيدي","غريبٌ بين أهله","كم يبعد الغريب عن وطنه؟","المؤنس • الفصل الأوّل"],["قد ينتهي السفر","يعود المسافر إلى داره،","ويجلس بين الناس.","فهل تزول الوحشة؟"],["«إن نطق»","يتقطّع حديثه من الحزن.","لعلّ الصمت يريحه","من عناء الكلام."],["«وإن سكت»","تستبدّ به الحيرة.","سدّ الكاتب عليه المخرجين","بتكرار الشرط."],["أمنيةٌ واحدة","يتمنّى إنسانًا","يُفضي إليه بما في نفسه،","ويألف النظر إليه."],["الحاضر الغائب","«إن حضر كان غائبًا»","أيّ حضور نراه بأعيننا؟","وأيّ غياب نحسّه؟"],["يتغيّر صوت الكاتب","«يا رحمتا للغريب»","كان يصف لنا محنته،","وها نحن نسمع شفقته عليه."],["للنقاش • ص ١٢٠–١٢١","أيّ عبارة تصف غربةً","لا ينهيها الرجوع إلى الدار؟","اشرح كيف بُنيت المفارقة فيها."]],"m1-122":[["غرناطة • نزار قبّاني","مدينتان في عينين","أين رأى الشاعر دمشق؟","المؤنس • الفصل الأوّل"],["لقاءٌ بلا موعد","عند مدخل الحمراء","يسأل دليلتَه عن موطنها،","فتخبره أنّها وُلدت بغرناطة."],["ما تراه الذاكرة","يلمح في وجهها ملامح دمشق،","فيعود إلى البيت القديم","وبركته والياسمينة."],["اتّسعت دائرة الذكرى","من بيت الطفولة","إلى راية بني أميّة.","تتداخل سيرته وتاريخ المكان."],["طفلٌ يحمل التاريخ","يمشي خلفها بدهشة طفل،","ويمشي وراءه التاريخ","بثقل الخسارة."],["عند جدران القصر","تقول الدليلة «أمجادي».","فيردّد في نفسه «أمجادها»!","ماذا فعل تغيّر الضمير؟"],["ما لم يقله عند الوداع","يصمت عن اعتراضه،","ويستحضر طارق بن زياد","في لحظة الوداع."],["للنقاش • ص ١٢٢","أيّ غرناطة روتها الدليلة؟","وأيّها صنعتها ذاكرة الشاعر؟","استدلّ بصورة وضمير."]],"m1-124":[["المرأة والمجتمع","من عماد البيت إلى المجتمع","كيف بنى علال الفاسي حجّته؟","المؤنس • الفصل الأوّل"],["«المرأة عماد الأسرة»","ما الذي يحمله العماد؟","ابدأ من صورة البناء،","ثم انظر إلى حال الأسرة."],["من الأسرة إلى المجتمع","إذا كان صلاح المجتمع","يتّصل بصلاح الأُسَر،","فكيف نغفل وضع المرأة؟"],["عادةٌ طال بها الزمن","يرى الكاتب أنّ من الناس","مَن يحسب أثر التقاليد","صفةً ثابتةً في المرأة."],["لنختبر الفكرة بمثال","أُتيح لامرأة أن تدرس","تصميم المباني.","أتكفيها الشهادة لتشارك؟"],["من الحقّ إلى الممارسة","يتطلّب العمل إعدادًا،","ويتطلّب أيضًا أن يُفسح","لصاحبة الكفاءة مجالٌ للعمل."],["مَن يغيّر نظرته؟","يحمّل الكاتب الرجال أيضًا","مسؤوليّة مراجعة العادات","التي تعوق المشاركة."],["للنقاش • ص ١٢٤–١٢٥","هل يثبت إعداد المهندسة","أنّ باب العمل مفتوح؟","أسند جوابك إلى شرطين من النصّ."]],"m1-126":[["إسماعيل والمجتمع","ليلة عودة الطبيب","لماذا انتهى اللقاء بصدام؟","من «قنديل أمّ هاشم» ليحيى حقّي"],["أوّل ما استوقفه","عاد إسماعيل طبيبَ عيون،","فوجد فاطمة معصوبة العينين.","ماذا حدث لها؟"],["ما في الزجاجة؟","يرى أمّه تُقطّر سائلًا","في عيني فاطمة،","فيسأل عمّا في الزجاجة."],["لحظة الصدمة","تقول إنّه زيت القنديل،","وإنّها تفعل ذلك كلّ مساء.","يفزع إسماعيل."],["أمام أهله","تطمئنّ الأمّ إلى عادتِها،","ويواجهها ابنها باتّهام قاسٍ.","ويخيّم الصمت على الدار."],["حين انقطع الحوار","ينتزع الزجاجة،","ويرميها من النافذة،","ثم يخرج غاضبًا."],["عند القنديل","يهوي بعصا أبيه على القنديل،","ثم يكرّر «أنا»","ولا يُتمّ جملتَه."],["للنقاش • ص ١٢٦–١٢٨","في أيّ لحظة خسر إسماعيل","فرصة إقناع أهله؟","استدلّ بفعلٍ واقترح بدايةً للحوار."]],"m1-129":[["صناعة المستقبل","مَن يحرّك النَّوْل؟","ومتى يبدأ الغد؟","مع صالح الفهدي"],["الخيط الأوّل","يردّ الكاتب ما نصير إليه","إلى ما نفعله الآن،","وإلى ما نتركه دون عمل."],["«قبّعة الأمل»","يتخيّل المستقبل شبحًا","نساعده بأيدينا على التخفّي.","متى يخدعنا الأمل؟"],["أمام قطعة نسيج","قد أتمنّى أن أملك مثلها،","وقد أسأل عن الطريق","إلى صنعها بنفسي."],["درسٌ في الغزل والنسيج","يتعلّم المرء كيف يغزل","القطن والصوف،","لينسج ما يشاء."],["في عُمان","تهيّئ الدولة فرص التعلّم","وتوفّر الوسائل،","فماذا يفعل صاحب الطموح؟"],["لحظة المبادرة","يتعلّم الصنعة ويجرّبها.","تلك أوّل حركة للنَّوْل،","وأمامنا نسيجٌ لم يكتمل."],["للنقاش • ص ١٢٩–١٣١","كيف نفرّق بين الأمل","الذي يُخفي الغد، والأمل","الذي يدفع إلى العمل؟","استعن بصورتين من المقال."]],"m1-132":[["الموسيقى التقليديّة في عُمان","عُمرُ الأغنية","هل نعرف متى بدأ هذا الفنّ؟","سؤالٌ يطرحه عصام الملّاح"],["من تاريخ البحر","عرف العُمانيّون الإبحار","منذ زمن بعيد.","فهل نُؤرّخ اللحن بعمر السفينة؟"],["ابحث عن المناسبة","قد يُسمَع الغناء","والبحّارة في عملهم،","وقد يعلو حين يعودون."],["المديمة","فنٌّ من تراث رجال البحر،","يُعبّر عن تقديرهم للبحر","وإجلالهم له."],["يوم العودة","بعد شهور الإبحار،","تقترب السفن من الساحل","وتخرج القرية للقاء العائدين."],["الشُّبانية","يجتمع الغناء والرقص","ترحيبًا بالبحّارة.","أيُّ حركة تصف فرح اللقاء؟"],["الرَّزحة","في صفوف الرزحة","تبرز مهارة حمل السيف.","تغيّرت المناسبة والحركة."],["للنقاش • ص ١٣٢–١٣٥","أيّ دليل يكشف وظيفة الفنّ؟","وماذا نحتاج لتقدير عُمره؟","اختر فنًّا واحدًا وفسّر الفرق."]],"m1-138":[["منهجيّة التعبير","جسرٌ وثلاث طُرُق للكتابة","بأيّ كلمة نبدأ التخطيط؟","مشهدٌ للتجربة"],["يوم افتتاح الجسر","عبَر الناس الوادي","في دقائق بعد أن كانوا","يدورون حوله."],["لو طُلب منك أن تَسرد","ابدأ من الطريق القديم،","ثم احكِ لحظة العبور","وما حدث بعدها."],["ولو طُلب منك أن تناقش","هل خفّف الجسر مشقّة السير؟","قارن المسافتين","وانظر مَن استفاد منه."],["وماذا لو وصفت؟","تتبّع بعينك امتداد الجسر،","ثم انزل إلى ظلّه في الوادي.","يقودك المكان هذه المرّة."],["عند التحرير","مهّد للقضيّة،","وأَفرِد لكلّ فكرة فقرةً","تقود إلى ما يليها."],["في الخاتمة","اجمع النتيجة في كلمات،","ثم اسأل مثلًا عن الطريق","الذي ما زال طويلًا."],["للنقاش • ص ١٣٨–١٤٢","أيّ جملة تصلح لبداية السرد","وتحتاج إلى تعديل في الوصف؟","اقترح صياغتين وعلّل الفرق."]],"m1-143":[["التلخيص الأوّل","ربعُ الكلمات","ماذا يجب أن يبقى؟","المؤنس • الفصل الأوّل"],["قبل أن تحذف","اقرأ النصّ كلّه،","وعرّف بنوعه وفكرته،","وقدّر حجمه."],["لو كان النصّ مئة كلمة","في هذا التدريب نطلب رُبعه.","فما الذي يستحقّ مكانًا","بين خمسٍ وعشرين كلمة؟"],["تطبيقٌ على المتنبّي","تتبّع كيف تمثّل الشاعر","خصائص العربيّة،","ثم كيف أضاف إليها."],["قائمةٌ طويلة","ذاكرة وخيال ولغة وطبع…","هل يلزم أن تنقل كلّ لفظ؟","ابحث عن كلمةٍ تجمعها."],["بكلمة «مواهب»","تختصر القائمة،","وتترك مساحةً لبيان","ما أنجزه الشاعر بمواهبه."],["صياغةٌ مقترحة","استوعب المتنبّي تراث الشعر،","ووسّع بمواهبه","آفاق التعبير فيه.","هذه خلاصة الفكرة."],["للنقاش • ص ١٤٣–١٤٥","لو اكتفينا بفعل «استوعب»،","فأيّ جانب من رأي الكاتب","سنفقده؟","ارجع إلى العبارة التي تثبت ذلك."]],"m1-146":[["تلخيص «المرأة والمجتمع»","ثلاث كلمات في الهامش","هل تكفي لنقل حجّة الكاتب؟","تطبيقٌ على نصّ علّال الفاسي"],["مفاتيح المقال","المرأة، الأسرة، المجتمع.","عرفنا ما يدور حوله النصّ.","فماذا يقول الكاتب؟"],["لنبحث عن الرابطة","تنهض الأسرة بالمرأة،","وإصلاح الأسرة ينعكس","على المجتمع."],["ما الذي يمكن حذفه؟","نختصر تفصيل صورة البناء،","ونُبقي العلاقة بين العماد","وما يستند إليه."],["صياغةٌ مقترحة","يرى الفاسي أنّ إنصاف المرأة","شرط لصلاح المجتمع،","وذلك لدورها في الأسرة."],["وماذا بقي من المقال؟","تؤثّر العادات في نظرة الناس","إلى المرأة.","فبمَ يقترح الكاتب مواجهتها؟"],["راجع موقف الكاتب","هل أبقيتَ على ضرورة الإعداد","وإتاحة فرص العمل؟","هل أضفت رأيًا من عندك؟"],["للنقاش • ص ١٤٦–١٤٩","أيّ عبارة يمكنك حذفها","دون أن تضيع عِلّة الحكم؟","اقرأ ما تبقّى من الفقرة وبرّر حذفك."]],"m1-150":[["التحقيق الصحفي","ماذا يفعل الشباب بعد الدرس؟","لدينا صورة، فهل تكفي؟","مشهدٌ متخيَّل للتدريب"],["على سطح النادي","وقف بعض الشبّان حول مِقراب.","هل نستنتج من هذا المشهد","أنّ الفلك هواية الحيّ؟"],["لنضبط السؤال","كيف يقضي شباب هذا الحيّ","ساعتين من وقت فراغهم","في نهاية الأسبوع؟"],["خارج إطار الصورة","نستأذن من نحاورهم،","ونسأل روّاد النادي","ومَن يقضون وقتهم خارجه."],["في دفتر المحقّق","ما الذي شاهدناه بأنفسنا؟","ماذا قال لنا المشاركون؟","نفحص الأخبار ثم نصنّفها."],["مدخلٌ ممكن","قد نفتتح التحقيق","بقصة راصدٍ على السطح","إذا تحقّقنا من تفاصيلها."],["من العرض إلى الخاتمة","نجمع الأنشطة المتشابهة،","ونعرض أوجه الاختلاف،","ونقصر النتيجة على مَن سألنا."],["للنقاش • ص ١٥٠–١٥٢","هل يصلح «حيٌّ يَهوى الفلك»","عنوانًا لهذا التحقيق؟","ناقش الدليل واقترح عنوانًا أدقّ."]],"m1-153":[["فنّ الإلقاء","صوتان ووقفة","متى يسمع الجمهورُ الصمت؟","مشهدٌ من حوار ليلى وقيس"],["قبل أن نرفع أصواتنا","نقرأ الحوار لنعرف","موضع السؤال ومَن يجيب،","ثم نتدرّب على مخارج الحروف."],["لحظةٌ للتنفّس","نختار موضع الوقف","بعد اكتمال المعنى،","ونجرّب طول النَّفَس."],["في دور ليلى","ترى الدمع على خدّي قيس،","فتسأله عن عينيه.","جرّب نبرة الدهشة."],["بين الصوتين","تفرغ ليلى من سؤالها،","ويصمت القارئان لحظةً.","من سيتكلّم الآن؟"],["في دور قيس","يذكر سُقْمَ ليلى وذُبولها.","كيف يتغيّر صوتك","وأنت تردّ على السؤال؟"],["من مقاعد الجمهور","أعيدوا الحوار مرّتين.","دعوا الإشارة ترافق الصوت","في إحداهما."],["للنقاش • ص ١٥٧–١٥٨","متى أدركتم أنّ الدور تبدّل؟","وما الذي أضافته الإشارة؟","استدلّوا بموضعٍ سمعتموه."]],"m1-159":[["تحليل فقرة في الزهد","رضيَ بما عنده","فهل نعرف كيف عاش؟","فقرةٌ لأنيس المقدسي"],["كلمةٌ تحتاج إلى شرح","ترد القناعة بمعنيين.","تضبط شَرَه الإنسان،","وقد تُتّخذ عذرًا لترك العمل."],["العنوان يكشف الفرق","«القناعة بين كبح الطمع","وتعطيل السعي»","ماذا نضيف بعد العنوان؟"],["مثالٌ من حياة صانع","يُتقن الخزّاف صنع جرّته،","ثم يرضى بما يكفيه","من ربحها."],["ولو قال إنّه قانعٌ","وهو يترك الطين مع قدرته","على العمل وحاجة الناس إليه؟","هل بقي معنى الرضا واحدًا؟"],["بأيّ شيء رضي؟","في الحال الأولى ضبط رغبته،","وفي الثانية اتّخذ الرضا","ذريعةً إلى القعود."],["شاهدٌ يوسّع الفكرة","يسأل أبو العتاهية","«أليس لي بالكفاف متّسع؟»","بأيّ المعنيين يتّصل هذا السؤال؟"],["للنقاش • ص ١٥٩–١٦٠","كيف تستدلّ على القناعة","دون أن تحكم من قلّة المال؟","صِل عبارةً من الفقرة بمثال من حياتك."]],"m1-161":[["تحليل نصّ أدبيّ","أعجبتني القصيدة… ثمّ ماذا؟","من الانطباع إلى الدليل.","تطبيقٌ على «غرناطة»"],["اقرأ قبل الأسئلة","اقرأ النصّ كاملًا،","ثم عُد إليه وابحث","عمّا يربط مشاهده."],["خذ من القصيدة صورة","يلقى الشاعر دليلتَه","عند الحمراء، ثم تلوح له","دمشق ودار الطفولة."],["في مدخل المقال","عرّف بقصيدة «غرناطة»","لنزار قبّاني واسأل كيف","يحضر الماضي في لحظة لقاء."],["في فقرة التحليل","في ذكرى منزله القديم","تظهر الياسمينة،","فتلتقي المدينتان في ذاكرته."],["من صورة إلى رمز","عند الوداع يذكر طارقًا.","يُدخل الاسم تاريخ الأندلس","في لحظة شخصيّة."],["حين تكتب الخاتمة","اجمع ما كشفته الشواهد،","ثم راجع فقراتك.","هل فسّرتَ أثر كلّ صورة؟"],["للنقاش • ص ١٦٤–١٦٧","لو غاب الاسم الأخير،","ماذا يخسر مشهد الوداع؟","صوغوا فقرةً تبدأ من شاهد."]],"f1-14":[["أسلوب التعجّب","دهشة الزارع","كيف ردّت الأرضُ الهديّة؟"],["بعد المطر","أودع الزارعُ الأرضَ","حفنةَ قمحٍ، وانتظر."],["أوّل الخُضرة","ما أَجْمَلَ الأَرْضَ!","أين ظهر النصب؟"],["دهشة بصيغة أخرى","أَجْمِلْ بِالأَرْضِ!","تغيّر البناء وبقي الإعجاب."],["حين بهره اللون","ما أَشَدَّ خُضْرَةَ الحَقْلِ!","لِلَّونِ هنا صفةٌ هي أَخْضَرُ."],["يوم الحصاد","حفنةٌ عند البذر،","وسلالٌ عند الحصاد!"],["على لسان الزارع","لِلَّهِ دَرُّ هذه الأرضِ!","تعجّبٌ سماعيّ."],["سؤال للنقاش","ما الذي أدهش جبران","في تعاقب الفصول؟","اختر قرينةً وصُغْ دهشتك بطريقتين."]],"f1-23":[["الإغراء والتحذير","جدارٌ بين جارَين","هل يُصلحانه معًا؟"],["نصيحة امرأةٍ لجارَيْن","الرِّفْقَ الرِّفْقَ!","دفعتْهما إلى خُلُقٍ محمود."],["الاثنان مخاطَبان","تقدير الفعل المحذوف","اِلْزَما الرِّفْقَ.","حُذِف وجوبًا مع التكرار."],["مرّتان لغاية واحدة","الرِّفْقَ الأولى مفعولٌ به،","والثانية توكيدٌ لفظيّ.","كلاهما منصوب."],["بابان موصَدان","ثم حذّرتْهما من الخصام.","إيّاكُما والتَّقاطُعَ!"],["ممَّ خافت؟","اجتنِبا التَّقاطُعَ.","كشف الفعلُ المقدّر سببَ النصب."],["عاد الخبز يعبر الباب","ابتدأ أحدُهما بالسلام،","وجاء الجار بخبز التنّور."],["سؤال للنقاش","كيف تحذّر الجارَيْن","مستعملًا «مِن»؟","اضبط آخر «التقاطع» وعلّل."]],"f1-33":[["المدح والذمّ","ضيفٌ على الباب","أيُّ خُلُقٍ يمدحه الأب؟"],["في حكايتنا","نِعْمَ الخُلُقُ الكَرَمُ!","سمع الابنُ أباه ففتح الباب."],["موضع الثناء","الخُلُقُ فاعلُ «نِعْمَ».","والكَرَمُ هو المقصود بالمدح."],["لو رُدَّ الضيف","بِئْسَ الخُلُقُ البُخْلُ!","المخصوص بالذمّ هو البخل."],["في مجلس الضيافة","حَبَّذا الضِّيافَةُ!","حَبَّذا المُضِيفونَ!"],["ماذا بقي ثابتًا؟","«ذا» فاعلٌ في العبارتين.","بقي مفردًا مذكّرًا."],["احجب الصينيّة لحظةً","لا حَبَّذا البُخْلُ!","قلبت «لا» المدحَ ذمًّا."],["عُد إلى وصيّة الإسكندريّ","هل كان سيستحسن","ما فعله ابنُ حكايتنا؟","استدلّ من موقفه من الكرم."]],"f1-41":[["أسلوب الاختصاص","نحن صنعناها!","مَن تعني «نحن» في الميناء؟"],["صوتٌ من الورشة","نحنُ النَّجّارينَ","نَصْقُلُ الخَشَبَ.","عيّن المتكلّمُ جماعتَه."],["احذف اسم الجماعة","نحنُ نَصْقُلُ الخَشَبَ.","بقيت الجملة التي تُخبر عنّا."],["فعلٌ لا نذكره","أعني النَّجّارينَ.","نُصب المختصّ بالياء. لماذا؟"],["صوتٌ من وراء الشراع","نحنُ صانعاتِ الأشرعةِ","نَخيطُ القِماشَ.","بمَ تعرّف الاسم هنا؟"],["حركتان متشابهتان","صانعاتِ منصوبةٌ بالكسرة،","والأشرعةِ مضافٌ إليه مجرور."],["اجتمع الفريقان","نحنُ أهلَ الميناءِ","نَحْتَفي بالسفينةِ.","اتّسع معنى الضمير."],["سؤال للنقاش","كيف تخصّ اثنين من النجّارين","بالكلام عن عملهما؟","ابدأ بـ«نحن»، وعلّل علامة النصب."]],"f1-48":[["المزيد بحرف واحد","نَغَمٌ من الماضي","كيف عاد الشيخُ طفلًا؟","في الذاكرة بستانُ برتقال."],["في البستان","نَضِجَ البُرْتُقالُ.","أَنْضَجَتِ الشَّمْسُ البُرْتُقالَ.","ما الذي فعلته الهمزة؟"],["من تمهيد الدرس","فَرِحَ الابنُ.","فَرَّحَ الأبُ ابنَهُ.","ضعّفنا الراء فتعدّى الفعل."],["مع العصافير","شارَكَ الصبيُّ العصافيرَ","في الغناء.","الألف هنا للمشاركة."],["بين الأشجار","شَرَّقَ الصبيُّ ثم غَرَّبَ.","التضعيف هنا للاتّجاه."],["سبعون برتقالةً","واصَلَ الصبيُّ القَطْفَ.","الألف للمتابعة هذه المرّة."],["ذكرى تُرافق الشيخ","قَشَّرَ الصبيُّ البرتقالَ،","فجفَّ تحت الشمس.","التضعيف هنا لإزالة القشر."],["سؤال للنقاش","كيف اختلف أثر التضعيف","في «فَرَّحَ» و«قَشَّرَ»؟","قارن بين فعل الأب وفعل الصبيّ."]],"f1-53":[["المزيد بحرفين","أخوان في الحقل","أيَكفي الوزن لنعرف المعنى؟","لنتخيّلْ ما جرى عند القناة."],["تحت الظلّ","اِفْتَرَشَ الأصغرُ الأرضَ.","اتّخذ الأرضَ فراشًا."],["صخرةٌ تسدّ الماء","اِشْتَرَكَ الأخَوانِ في رفعِها.","جَمَعَ العملُ بينهما."],["على وزن «اِفْتَعَلَ»","اِفْتَرَشَ للاتّخاذ،","واشْتَرَكَ للمشاركة.","اختلف المعنى والوزن واحد."],["يدٌ تُعين يدًا","تَعاوَنَ الأخَوانِ.","«تَفاعَلَ» للمشاركة هنا."],["شيئًا فشيئًا","تَزايَدَ الماءُ في القناةِ.","هنا أفاد الوزنُ التدرّج."],["بعد أيّام","اِخْضَرَّ العُشْبُ.","اشتدّ لونُه.","همزة الوصل وتكرير الراء."],["سؤال للنقاش","أيُّ فعلين جمعهما المعنى","واختلف وزناهما؟","استدلّ بما صنعه الأخوان معًا."]],"f1-57":[["المزيد بثلاثة أحرف","الماءُ للجميع","لماذا جفّ حقل الأرنب؟"],["في حقل جاره","اِخْضَوْضَرَ العشبُ هناك.","ما أشدَّ خُضرتَه!","تأمّلِ الواو بين الضادين."],["حُوِّلَ الماءُ عن حقل الأرنب","اِسْتَحْجَرَ الطينُ.","صار من اليُبس كالحجر.","اِسْتَفْعَلَ للتحوّل."],["إلى الأسد","أَسْتَشيرُ الأسدَ في أمري.","أراد الأرنبُ أن يطلب رأيًا."],["أعِدِ الفعل إلى الماضي","اِسْتَشارَ على «اِسْتَفْعَلَ».","همزة «أَستشير» للمضارعة."],["في حقل الأرنب قبل الجفاف","اِسْتَحْسَنَ الأرنبُ عُشْبَهُ.","أيْ عَدَّهُ حَسَنًا."],["حُكْمُ الأسد","استأثر الأرنبُ بالماءِ سنينَ،","فأمره الأسدُ أن يقتسمه","مع جاره."],["سؤال للنقاش","«استشار» و«استحجر».","أيُّهما أفادَ طلبًا؟","استدلّ بما أراده الأرنب من الأسد."]],"f1-66":[["أقوال في البلاغة","في ورشة الزجاج","متى تكفي كلمة؟"],["اقترب المتدرّب من الفرن","قِفْ!","أدرك المقصود في لحظته."],["في ميعاد الدرس","كيف يكتسب الزجاجُ لونَه؟","هل تكفيه كلمة الآن؟"],["قدر الكلام","يحتاج المتدرّب إلى شرح","يُبيّن ما أُضيفَ إلى الزجاج.","التفصيل هنا يخدم الفهم."],["علا ضجيج الورشة","دلَّه المعلّم بإصبعه","على الإناء الأزرق.","وصل المعنى دون صوت."],["سؤالٌ لم يتمّ بعد","أصغى المعلّم حتّى فرغ","المتدرّبُ من سؤاله.","للإصغاء موضعه أيضًا."],["مع ابن المقفّع","تتّسع البلاغة للسكوت","والاستماع والإشارة."],["سؤال للنقاش","متى تكون الإشارة أبلغ؟","ومتى تترك السامع حائرًا؟","قابل بين موقفين من الورشة."]],"f1-68":[["من تاريخ علم المعاني","كتابان وبابٌ واحد","كيف يتغيّر وقع الخبر؟"],["لسائلٍ لا يعلم","المكتبةُ مفتوحةٌ.","وصله الخبر لأوّل مرّة."],["لسائلٍ متردّد","إنَّ المكتبةَ مفتوحةٌ.","ما الذي زاد في العبارة؟"],["الباب واحد","لم تتغيّر حال المكتبة.","تغيّرت حال السامع.","ناسب التوكيدُ تردّدَه."],["دلائل الإعجاز","درس الجرجانيّ صلة المعنى","بطريقة نظم الكلام."],["مفتاح العلوم","بوّب السكّاكيّ مسائلَ منها","أحوال المخاطَب والتقديم."],["من المثال إلى الباب","أين تضع اختيارنا «إنَّ»","لهذا السائل؟","تذكّر وجه تردّده."],["سؤال للنقاش","كيف تغيّر الخبر حين","تغيّر المخاطَب؟","اشرح الأثر، ثم سمِّ باب البحث."]],"f1-70":[["المسند والمسند إليه","القِرْشُ يتكلّم!","مَن صاحب الفعل الآن؟"],["حكاية طفل وقطعة نقديّة","رَفَعَ الصبيُّ القِرْشَ.","أُسند الرفع إلى الصبيّ."],["ثمّ سُمِعَ الجواب","أَجابَ القِرْشُ.","انتقل القِرش من مفعولٍ إلى فاعل."],["قَبْلَ أن ينتبه","الطفلُ غافلٌ.","كانَ الطفلُ غافلًا.","ما الذي تغيّر في الخبر؟"],["دخلت «إنَّ»","إنَّ الطفلَ غافلٌ.","نُصب الاسم وبقي صاحبَ الحكم."],["تأمّل النقش","نُقِشَ رَسْمٌ على القِرْشِ.","أين مَن صنع النقش؟"],["غاب الفاعل","أُسند «نُقِشَ» إلى «رَسْمٌ».","صار الرسمُ نائبَ فاعل."],["سؤال للنقاش","قُلْ «رُفِعَ القِرْشُ».","إلى مَن أُسنِد الفعل؟","قارِنْه بالمشهد الأوّل مع الصبيّ."]],"f1-77":[["التقديم والتأخير","في البيت طفلةٌ","من سيتولّى رعاية الأمّ؟"],["أين نضع الوصف؟","في البيت طفلةٌ صغيرةٌ.","جاء النعت بعد الموصوف."],["قبل الوصف","«في البيتِ طِفْلَةٌ».","تقدّم الخبر وجوبًا هنا.","المبتدأ نكرةٌ محضة."],["لكلٍّ عمله","يخرج الأب إلى عمله.","فماذا تقترح الطفلة؟"],["تقسيم العمل","عليها تَمْريضُ الأمِّ.","مَن المقصودة بالضمير؟"],["مهمّة الطفلة","«عليها» خبرٌ مقدَّمٌ،","و«تمريضُ» مبتدأٌ مؤخَّرٌ.","بدأنا بمَن تتولّى الرعاية."],["غيّر الترتيب","تَمْريضُ الأمِّ عليها.","تقدّمتِ المهمّة هذه المرّة."],["سؤال للنقاش","أيّ ترتيبٍ تختار جوابًا عن","«على مَن تمريضُ الأمّ؟»","ادعم اختيارك بما برز أوّلًا."]],"f1-86":[["الخبر والإنشاء","جرّةٌ عند الباب","ماذا يصدق وماذا يُطْلَب؟"],["اعتراف الصانع","يا أخي، كسرتُ الجَرَّةَ.","سامِحْني.","تأمّل كلَّ جملة على حدة."],["كسرتُ الجرّةَ","هو خبرٌ يمكن أن يَصْدُقَ","أو يَكْذِبَ في ذاته.","كيف نتحقّق ممّن كسرها؟"],["سامِحْني","أنشأ بقوله طلبَ الصفح.","تأخّر الجواب.","هل صار الطلب كذبًا؟"],["لحظة انتظار","يا أخي، هل عفوتَ عنّي؟","نداءٌ واستفهام. ماذا يطلب بكلٍّ؟"],["عادا إلى العمل","ما أَجْمَلَ الصَّفْحَ!","تعجّبٌ لا يطلب جوابًا."],["في موقف الاستعطاف","يصف الصانع ما حدث،","ثم يطلب ما يرجو حدوثه."],["سؤال للنقاش","«عَفَوْتَ عنّي» و«اعْفُ عنّي».","أيّهما يقبل التكذيب؟","علّل من زمن الفعل ومقصود قائله."]],"f1-93":[["الخبر وأغراضه","رسالةٌ في الطريق","لِمَ نخبر مَن يعرف؟"],["لشخصٍ لم يبلغه الخبر","وَصَلَ الكِتابُ.","خبرٌ ابتدائيّ بلا توكيد."],["لمتردّدٍ في وصوله","إنَّ الكِتابَ وَصَلَ.","خبرٌ طلبيّ بمؤكِّد واحد."],["لمَن يُنكر وصوله","واللهِ لَقَدْ وَصَلَ الكِتابُ!","خبرٌ إنكاريّ تعدّدت مؤكِّداته."],["إلى مُرسِل الكتاب","وَصَلَ كِتابُكَ.","علم الآن بوصوله. هذه فائدة الخبر."],["إلى مُتلقّية الرسالة","أنتِ تسلَّمْتِ الكِتابَ.","عَرَفَتْ أنّي أعلم. هذا لازم الفائدة."],["ومن رثاء المتنبّي","فماتَتْ سُرورًا بي","فَمُتُّ بها غَمًّا","بعد أن وصلها كتابه."],["سؤال للنقاش","كيف كشف الخبرُ حسرةَ الشاعر","على جدّته؟","وازن بين لفظين من عجز البيت."]],"f1-106":[["مراجعة في العَروض","أسدٌ من الظلّ","هل نكتب كلَّ ما نسمع؟"],["قال الراوي","هٰذا أَسَدٌ يَزْأَرُ.","صِلْ كلمة «أسدٌ» بما بعدها."],["الكتابة العروضيّة","هَاذَا أَسَدُنْ يَزْأَرُ.","ظهرت ألف المدّ ونون التنوين."],["رَقَّ صوتُ الراوي","«رَقَّ» تُكتَب «رَقْقَ».","فككنا المشدّد إلى ساكن فمتحرّك."],["جرّب النقر","«كَمْ» متحرّكٌ فساكن.","«لَكَ» متحرّكان.","سببٌ خفيف ثم سببٌ ثقيل."],["زِدْ ساكنًا بعد حركتين","نَعَمْ.","هكذا يتكوّن الوتد المجموع."],["حين يُنشِد الراوي بيتًا","آخر تفعيلة في الصدر عَروض،","وآخر تفعيلة في العجز ضَرْب.","وما سواهما حَشْو."],["سؤال للنقاش","ماذا ينقص من «أَسَدُنْ»","إذا وقف الراوي على «أَسَدْ»؟","انطق الصورتين وعلّل الفرق."]],"f1-110":[["بحر الوافر","خطوةٌ ساكنة","هل قَصُرَ البيت؟"],["من شاهد الدرس","زَماني كُلُّهُ غَضَبٌ وَعَتْبُ","أشبِعْ ضمّة هاء «كلّهُ» هنا."],["التفعيلة الأولى","زَمَانِي كُلْ","مُفَاعَلْتُنْ","وقع الحدّ في وسط «كُلُّهُ»."],["قارن بالثانية","لُهُو غَضَبُنْ","مُفَاعَلَتُنْ","عادت اللام متحرّكةً في الميزان."],["العَصْب","مُفَاعَلَتُنْ ثم مُفَاعَلْتُنْ.","سكَن الخامس من غير حذف تفعيلة."],["آخر الصدر","وَعَتْبُو","فَعُولُنْ","هي الثالثة في شطر الوافر التامّ."],["ماذا لو جُزِئَ الوافر؟","تبقى تفعيلتان في كلّ شطر.","كم تفعيلةً تبقى في البيت؟"],["سؤال للنقاش","لماذا لا يكفي سكون اللام","للحكم بأنّ البيت مجزوء؟","استدلّ بعدد تفعيلات الشطر."]],"f1-115":[["بحر الرَّمَل","شطرٌ على الساحل","هل اختفت الموجة الثالثة؟"],["الرمل التامّ في أصله","فَاعِلَاتُنْ فَاعِلَاتُنْ فَاعِلَاتُنْ","ثلاث مرّات في كلّ شطر."],["من شاهد الدرس","نَحْنُ كُنَّا قَدْ عَلِمْتُمْ قَبْلَكُمْ","تتبّع الإيقاع حتّى النهاية."],["فُكَّ الشدّة","نَحْنُ كُنْنَا • قَدْ عَلِمْتُمْ","فَاعِلَاتُنْ • فَاعِلَاتُنْ","بقيت «قَبْلَكُمْ»."],["نهاية الصدر","قَبْلَكُمْ","فَاعِلُنْ","تغيّرت الثالثة وبقي موضعُها."],["تغيّرٌ آخر داخل الوزن","فَاعِلَاتُنْ تُصْبِحُ فَعِلَاتُنْ.","حُذِف الثاني الساكن. هذا الخَبْن."],["في مجزوء الرَّمَل","تفعيلتان في الصدر،","وتفعيلتان في العجز."],["سؤال للنقاش","اقرؤوا الشطرَ بصوتٍ مسموع.","أفيه ثلاثُ تفعيلاتٍ أم اثنتان؟","بيّنوا موضع «قَبْلَكُمْ» في الوزن."]],"m2-12":[["المؤنس  /  الشعر الجديد","أين ينتهي السطر؟","ولماذا يطول ثم يقصر؟"],["بحر الرَّمَل","اقرأ «فاعلاتن» أربع مرّات.","ثمّ دعها مرّةً واحدة","في سطرٍ مستقلّ."],["الأذن والعين","يتفاوت طول السطر،","وتبقى نبضةُ التفعيلة","مسموعةً في كلّ سطر.","ما الذي تغيّر إذن؟"],["موضع الوقفة","يختار الشاعر موضع الوقفة","بحسب انفعاله.","فكيف يجدّد صورةً مألوفة؟"],["دجلة في شعر نازك الملائكة","للنهر يدان.","يلفّهما حول المدينة","كما يعانق عاشقٌ حبيبته."],["ما تحمله القُبَل","في قُبَل النهر طينٌ.","ومع ارتفاع الماء يوشك","العناق أن يُغرق المدينة."],["قرينة في الصورة","كيف اجتمع الحبّ والخوف؟","يكشف الطينُ في العناق","خطرَ الفيضان."],["للنقاش  /  ص ١٢–١٥","لو غاب الطين عن الصورة،","فهل يبقى للعناق خطره؟","اختبر قراءتك بقرينة ثانية."]],"m2-16":[["السيّاب  /  أنشودة المطر","أنشودة المطر","أيبكي المطر أم يبتسم؟"],["على عتبة الانتظار","يسأل طفلٌ عن أمّه.","يَعِدونه بعودتها،","ويتهامسون بما يُخفونه عنه."],["قبل سؤال الطفل","في مطلع القصيدة عينان","كغابتَي نخيلٍ وقت السَّحَر.","تُورِق الكروم حين تبتسمان."],["مساءٌ مُتعَب","«تثاءب المساء»","كأنّ الوقت نفسه أرهقه","انتظار الأمّ مع الطفل."],["«أكاد أسمع»","يعلو فوق نشيج الوحيد","أنينُ القرى في العراق","وإنشادُ المهاجرين.","مَن صار يتكلّم في المطر؟"],["من قطرة إلى أخرى","قطرة مطر، ودمعة جائع،","وقطرة دم.","تجمعها كلمة «كلّ»."],["وعدٌ بالنموّ","كانت الكروم تُورِق،","وها هي أجنّة الزهر","تَعِدُ بابتسامة الغد."],["للنقاش  /  ص ١٦–١٨","هل يمحو الرجاءُ","حزنَ الطفل المنتظر؟","وازن بين صورتين من القصيدة."]],"m2-24":[["سيف الرحبي  /  مَطْرَح","قصيدة حبّ إلى مدينة","كيف ينبض شاطئٌ؟"],["لحظة اللقاء","تبدأ لحظة اللقاء","بظرفٍ وفعلٍ ماضٍ","«حين تمدّدتُ»."],["قلبٌ من ضوء","يشبه الشاطئ قلبًا،","ونبضاتُه مناراتٌ.","ما الذي تحرّكه الأفعال؟"],["ذاكرة الميناء","قراصنة وتجّار وأطفال…","تسبقهم «كم» مرّةً","بعد مرّة.","هل ينتظر جوابًا بالعدد؟"],["مَن أقاموا هنا","تستعيد «كم» الخبريّة","كثرة العابرين، ثمّ نرى","القرويّين والحطّابين."],["تحت القلاع","تتوالى رحلات الشاعر.","وتعيده القلاع إلى الطفل","الذي كانه في مَطْرَح."],["الخاتمة","بحرٌ في كفّ عفريت،","ثمّ ارتجافة عصفور.","ما أصغرها أمام البحر!"],["للنقاش  /  ص ٢٤–٢٥","أيّهما أبقى في ذاكرة الطفل،","هيبة البحر أم رجفة الطائر؟","استدلّ من مشهدين في القصيدة."]],"m2-30":[["قاسم حدّاد  /  قراءة","أنشودة المطر","مَن يطرق الجدار؟"],["موعدٌ بلا اتّفاق","يهطل المطر.","ويطرق صديق الراوي الجدار","ليخرج معه إلى الساحل."],["على الساحل","هناك يطلب الصديق","أن يسمع «أنشودة المطر».","فيقرأها له الراوي."],["في ذاكرة القارئ","يتكرّر اللقاء.","وكلّما هطل المطر استعاد","القارئ صوت القصيدة.","أيّهما يستدعي الآخر؟"],["أثر المخيّلة","في قراءة حدّاد،","غيّرت القصيدة ما يراه","الصديقان في المطر."],["من اللقاء إلى الرسالة","ينقل حدّاد رسالةً للسيّاب","إلى سهيل إدريس.","تُظهر الرسالة تواضع الشاعر."],["عند التشييع","هطل المطر يوم التشييع.","فقرأ حدّاد في هطوله","حضورًا للقصيدة بعد رحيله."],["للنقاش  /  ص ٣٠–٣٣","ما الذي أضافه خيال القارئ","إلى حدثٍ من أحداث الطقس؟","قارن يوم التشييع بلقاء الساحل."]],"m2-34":[["قاسم حدّاد  /  قراءة","رأس السيف المسافر","كيف تسافر قصيدة؟"],["مدنٌ تتبدّل","يتتبّع حدّاد أسفار الرحبي","بين المدن، ثمّ يبحث","عن أثر الرحلة في شعره."],["نقطة البدء","اسم قرية الشاعر «سُرور».","توقّف عند الاسم قليلًا.","أيّ شعورٍ يَعِدُ به؟"],["ليلٌ آخر","تُطلّ الكوابيس من القصيدة.","وبجوار الوجع نسمع","اسم «سُرور» على نحو آخر."],["من سفرٍ إلى سفر","تتغيّر المدن.","فهل يكفي أن يتغيّر المكان","كي تتجدّد القصيدة؟"],["ميزان الناقد","يقارن حدّاد بين الدواوين.","كيف تتشكّل الصورة؟","وماذا تفعل اللغة فيها؟"],["حين يتكرّر الجديد","حتى شعر التفعيلة","قد يصبح قيدًا إذا اشترطنا","على كلّ شاعر أن يتّبعه."],["للنقاش  /  ص ٣٤–٣٦","لو حلّ اسمٌ محايد","محلّ «سُرور»، فماذا نفقد؟","استدلّ بما وضعه الناقد بجوارها."]],"m2-38":[["الأدب المسرحي","حقيبةٌ على الخشبة","هل يقع صراعٌ بلا خصم؟","مشهدٌ متخيّل"],["مناجاة","أأرحل اليومَ لألحق بعملي،","وأترك أبي وحده؟","يتكلّم المسافر مع نفسه."],["إرشادٌ مسرحيّ","يرفع الحقيبة،","يمشي خطوتين،","ثمّ يعيدها إلى جوار الكرسيّ.","أيّ رغبةٍ غَلَبَت؟"],["من الورق إلى العرض","أسمعنا الكلامُ تردّده،","وأرتنا الحركةُ أثره.","جرّب تغيير الحركة الأخيرة."],["تجارب المسرح العربي","اقتبس مارون النقّاش","«البخيل» عن موليير،","ودرس جورج أبيض فنّ المسرح."],["صراعٌ مع الزمن","في «أهل الكهف»","جعل توفيق الحكيم الزمنَ","خصمًا على الخشبة."],["المأساة والملهاة","قد يُضحكنا المسافر،","ثمّ تفجعنا نهايته.","تختلط النبرتان في عمل واحد."],["دورك في الإخراج","كيف تجعل الحقيبة نفسها","سببًا للضحك أو للأسى؟","اقترح حركةً وفسّر أثرها."]],"m2-43":[["من مسرحيّة «أهل الكهف»","كم لبثنا في الكهف؟!","هل ترك الزمنُ شاهدًا؟","توفيق الحكيم"],["شكّ مشلينيا","يحكّ رأسه بظفره،","فينتبه إلى طول لحيته.","ألم يأتِ الكهف حليقًا؟"],["ملاحظة يمليخا","أمّا يمليخا فلاحظ","طول أظافره حين أخرج","قطعة الفضّة للرجل."],["بين أسبوع وشهر","اتّفقا على حدوث تغيّر،","واختلف تقدير المدّة.","أيُخبرنا الطول بعدد الأيّام؟"],["عند باب الكهف","ضجّةٌ في الخارج.","يقترب الناس فيظنّ الفتية","أنّهم محاصَرون."],["حين أُضيئت الخشبة","تكشف المشاعل هيئة الفتية.","يتراجع أوّل الداخلين،","ثمّ يفرّ الباقون."],["بعد الضجّة","بقي الفتية في ذهول.","كانوا يخافون القادمين،","فإذا بالقادمين يخافونهم."],["للنقاش  /  ص ٤٥","لو أطفأنا المشاعل،","فما الذي يصعب تفسيره؟","استدلّ بحركةٍ وعبارةٍ من المشهد."]],"m2-49":[["المسرح الذهني عند الحكيم","كيف نرى الزمن","على خشبة المسرح؟","قراءة السعيد الورقي"],["رغبة مرنوش","يخرج مرنوش من الكهف","ويريد أن يعود إلى بيته","وزوجته وولده."],["ثمن الغياب","مرّت قرونٌ وهو نائم.","فأين يجد أسرته الآن؟"],["عند القبر","يدلّه سائلٌ مسنٌّ على قبر ابنه.","مات الابن عن ستّين عامًا."],["ماذا خسر الأب؟","نستطيع عدّ السنين.","لكنّنا ندرك ثقلها حين نرى","أبًا فاتته حياة ابنه."],["حدود الاختيار","يرى الورقي أنّ الفكرة","تتحكّم في مصائر الشخصيّات،","حتى حين تبدو حرّة."],["امتحان الفكرة","يريد مرنوش استعادة أسرته.","ويمنعه الزمن من استعادتها.","هل يملك تغيير مصيره؟"],["للنقاش  /  ص ٤٩–٥٠","هل أقنعك رأي الناقد","في حرّيّة الشخصيّات؟","اختبره بمصير شخصيّة أخرى."]],"m2-52":[["أدب السيرة الذاتيّة","أنا أم هي؟","كيف أروي طفولتي؟","تجربة في الكتابة"],["ذكرى متخيّلة","وقفتْ عند باب المدرسة","تقبض على حزام حقيبتها.","خيّل إليها أنّها لن تدخل."],["صاحبة الذكرى","أعرف اليوم ما أخافها.","تلك الصغيرة عند الباب","هي أنا."],["زمنان في سيرة","خافت الطفلة في الماضي،","وتفهم الكاتبة اليوم","ما عجزت عن فهمه يومئذٍ."],["مسافةٌ يصنعها الضمير","تجعل «هي» الطفلةَ","كأنّها أمام عيني الكاتبة.","هل تغيّرت صاحبة الحكاية؟"],["هوية الراوي","في «الأيّام» يتحدّث الكاتب","عن نفسه بضمير الغائب.","وهو الراوي وبطل السيرة."],["كيف نؤرّخ للسيرة؟","استعاد ابن خلدون ماضيه.","فهل ظهور ملامح السيرة","وتبلور الفنّ حدثٌ واحد؟"],["تجربة ثانية","كيف تروي لحظةَ الوصول","إلى المدرسة بضمير المتكلّم؟","حدّد لفظًا تغيّر وبيّن أثره."]],"m2-55":[["طه حسين  /  عهد الطفولة","أمنيةُ ابنةٍ وخوفُ أب","لِمَ يخشى أن تشبهه؟"],["حين كان في الثالثة عشرة","تأمّل عباءة الصبيّ البالية","ونعلَيه.","ماذا تتوقّع من خُطاه؟"],["في طريقه إلى الأزهر","يُسرع مع قائده إلى الأزهر،","ويبتسم وهو يُصغي للشيخ.","أيّ شغفٍ تخفيه العباءة!"],["ابنته في التاسعة","تُعجَب الطفلة بأبويها.","أتحبّ أن تعيش كما عاش","أبوها في الثامنة؟"],["ما يستثنيه الأب","تتمنّى أن تكون مثله.","ويتمنّى أن تنجو","ممّا قاساه وهو صغير."],["طعام الصبيّ","كان طعامه صنفًا واحدًا.","وحين يسأله أبواه عن عيشه،","يروي لهما حكايات الرَّغَد."],["رفقٌ يتكرّر","رَفَقَ الصبيُّ بوالديه.","وها هو أبٌ يتردّد","في إيلام ابنته بحكايته."],["للنقاش  /  ص ٥٥–٥٦","متى يصبح إخفاء الحرمان","علامةً على الرفق؟","استدلّ من قول الصبيّ وحاله."]],"m2-60":[["مغامر عُماني في أفريقيا","كم يكفي من الزاد؟","وكم بقي من الطريق؟","من مذكّرات حمد المرجبي"],["بعد نفاد الذُّرة","اشتدّ الجوع على الحمّالين.","اشترى الراوي مؤونةً.","فكَم يعطي كلَّ واحد؟"],["قرارٌ للقافلة","وزّع ما يكفي ستّة أيّام،","واحتفظ بالباقي للطريق.","ما الذي يخشاه إن وزّع الكلّ؟"],["تحذيرٌ من الوجهة","تفرّق حمّالون في القرى.","وبعد عودتهم حذّروه","من الذهاب إلى السامو."],["شهادة عمر بن سعيد","في رحلةٍ سابقة","قُتل بعض رفاقه","ونُهبت بضاعتهم.","هل يعيد النظر في قراره؟"],["مفاجأة الاستقبال","واصل السير رغم التحذير.","أرَوهُ مخزونَ العاج،","ثمّ فوجئوا بهجوم."],["صوتٌ غائب","نعرف كيف رأى الراوي","تلك اللحظة.","فهل نعرف دوافع الطرف الآخر؟"],["للنقاش  /  ص ٦٠–٦٢","أيّ تفصيلٍ رواه المسافر،","وأيّ حكمٍ يحتاج إلى شاهد؟","اقترح سؤالًا لمن غاب صوته."]],"m2-66":[["جابر عصفور  /  قراءة","طه حسين في عين ناقد","متى تصبح السيرة قدوة؟"],["من القرية إلى الجامعة","يتتبّع عصفور مسيرة طه حسين","في التعليم.","ما دلالة الرحلة عنده؟"],["صوت الأب","في «عهد الطفولة»","يخشى الأب أن يُحزن ابنته","إن قصّ عليها ما قاساه."],["سؤال الناقد","لماذا استعاد الكاتب","تلك الأيّام من ماضيه","في ذلك الوقت بالذات؟"],["عودة إلى البدايات","يربط عصفور كتابة «الأيّام»","بالجدل الذي أثاره كتاب","«في الشعر الجاهلي»."],["الطريق مرّةً أخرى","يقرأ الناقد في بلوغ الجامعة","شاهدًا على قدرة الإنسان","على تجاوز العقبات."],["تبدّل زاوية النظر","يخشى الأب أن تتألّم طفلته.","وفي قراءة الناقد ما يُلهم","قارئًا يواجه عائقًا."],["للنقاش  /  ص ٦٦–٦٧","أيّ موقفٍ من طفولة الكاتب","يقوّي قراءة عصفور؟","اختره من «عهد الطفولة» وعلّل."]],"m2-68":[["المحروقي / أسطورة تيبوتيب","كيف يصير اسمُ مسافرٍ","حديثَ الرحّالة؟"],["زمن الكشوف","تتوالى الرحلات إلى الداخل","الأفريقي، ويحتاج المستكشفون","إلى مَن يدلّهم على الطريق."],["فرصة يشترك فيها كثيرون","لو كانت الحاجة إلى الأدلّاء","تكفي لصناعة الشهرة،","فلِمَ برز حمد المرجبي؟"],["ما يخصّ صاحب السيرة","يرى المحروقي في نشأته","ميلًا إلى القيادة","ظهر منذ الصغر."],["حين يلتقي العاملان","أتاح العصر فرصةً،","وأعانته قدرته على القيادة","على اغتنامها."],["من دفتر ستانلي","يتوقّف الرحّالة عند مظهره","وتفاصيل ثيابه.","هل نرى في الثوب قائدًا؟"],["شاهدٌ من المذكّرات","عند اشتداد الجوع","قسّم المرجبي المؤونة","واحتاط لما تبقّى من الطريق."],["للنقاش  /  ص ٦٠ و٦٨–٦٩","أيّهما أدلّ على القيادة،","وصف الرحّالة أم تدبير الزاد؟","بيّن ما يثبته كلّ شاهد."]],"m2-72":[["القصّة / مشهدٌ متخيّل","جرّةٌ تأخّرت عن السوق","ما الذي أوقف بيعها؟"],["في مشغل الفخّار","جاء المشتري قبل الغروب.","ناولَه الخزّاف الجرّة،","ثمّ استردّها على عَجَل."],["بعين المشتري","دَفَعْتُ الثمن كاملًا.","تُرى، هل طمع الرجلُ","في عرضٍ أفضل؟","ما الذي يجهله الراوي هنا؟"],["لنقترب من الخزّاف","قبل أن يُسلّم الجرّة","نقرها نَقْرةً خفيفة.","أقلقه صوتها المكتوم."],["سرّ الصوت","أدار الجرّة نحو الضوء.","لاح له شقٌّ رفيع","في جدارها الداخليّ."],["ما فعله الخزّاف","اختار للمشتري جرّةً أخرى.","بدأنا بشكٍّ في أمانته","وانتهينا بدليلٍ عليها."],["من أين يبدأ القاصّ؟","قد تبدأ الحكاية بحدث،","أو بشخصيّة،","أو بجوٍّ خاصّ.","ثلاثة مداخل يذكرها ستيفنسن."],["للنقاش  /  ص ٧٢–٧٥","كيف ربطت مهنة الخزّاف","بين الصوت وقراره؟","احذف النَّقرة واختبر تماسك الحدث."]],"m2-76":[["زكريّا تامر / اليوم الجديد","ماذا لو ناداك غريبٌ","باسمٍ لا يخصّك؟"],["نداءٌ في البستان","«يا محمّد»","يعلو النداء،","ويبقى الجالس في مكانه.","اسمه أحمد."],["حجّة أحمد","يعمل معلّمًا.","ويسكن وحده منذ أربعة أشهر","وثلاثة أيّام.","لِمَ يذكر الأيّام بدقّة؟"],["ما يفرضه الغريب","يدّعي أنّ أحمد أخوه،","ويجعل إنكاره دليلًا","على تنكّره لصلة الدم."],["حين تعجز الحجّة","يُمسك الرجل بكتف أحمد","ويُرغمه على السير معه.","هل دحض شيئًا ممّا قاله؟"],["بعد البستان","بيتٌ جديد وعملٌ جديد.","ويحنّ أحمد إلى تلاميذه","وكتبه المتكدّسة."],["على الأرض","يلتقط المعلّم جريدةً.","وإذ يحاول أن يقرأ،","يكتشف أنّه يجهل القراءة."],["للنقاش  /  ص ٧٦–٧٧","هل اقتصر ما خسره أحمد","على اسمه القديم؟","صِل مشهد الكتف بخاتمة الجريدة."]],"m2-82":[["غسّان كنفاني  /  زمن الفقر","خمس ليرات","كم تزن ورقةٌ في جيب طفل؟"],["قبل العصر بقليل","يلتقط عصام ما يسقط","من الخضار قرب الشاحنات،","ويَصُدّ رفيقُه المنافسين."],["طعام الغد","يحمل الراوي وعصام السلّة","إلى بيتٍ يضمّ ثمانية عشر","شخصًا بلا عمل."],["تحت حذاء الشرطيّ","يلمح الصبيّ طرف ورقة.","يترك السلّة، وينتزع المال،","ويركض حافيًا."],["مطاردةٌ في الخيال","كأنّ العالم يجري خلفه.","وحتى سكّان الكواكب","لن يلحقوا به!","ما الذي ضخّم المشهد؟"],["خمسة أسابيع في جيبه","يُصرّ على أنّ المال له.","ويخشى أن يكون قد أنفقه","وأنّ ما بجيبه وَهْمٌ."],["بعد حادث الشاحنة","يفيق في المستشفى.","يتفقّد الليرات فلا يجدها،","وكلّ حزنه عليها."],["للنقاش  /  ص ٨٢–٨٤","ترك السلّة من أجل ورقة،","ولم يُنفق الورقة. لماذا؟","اختبر تفسيرك من موقفه بعد الحادث."]],"m2-88":[["متعة الاكتشاف","القصّة القصيرة","ماذا يكتشف الكاتب","وهو يكتب؟","تجربة متخيّلة"],["بداية الحكاية","أردتُ أن أكتب عن أمّي،","وعن يديها السريعتين","وهما تخيطان قمصاننا."],["تفصيلٌ صغير","تذكّرتُ غُرَزًا معوجّةً","في كُمّ قميصٍ أزرق.","كانت أوّل ما خِطْتُ بيدي."],["سؤالٌ لم أتوقّعه","كانت أمّي تُصلح كلّ خطأ.","فلماذا تركت غُرَزي","على حالها؟"],["ما تكشّف للراوية","بدأتُ أصف مهارة أمّي،","فإذا بي أكتب عن فرحتها","بمحاولتي الأولى."],["اختبارٌ للحبكة","تخيّل أن تجد الراوية","القميص في صندوقٍ صغير","بعد غياب سنين.","ما الذي يُمهّد لظهوره؟"],["تفصيلٌ يمهّد للخاتمة","نُري القارئ كيف تُخَبِّئ الأمّ","في الصندوق أوّلَ قطعة","يصنعها كلٌّ من أولادها."],["للنقاش  /  قصّة القميص","لِمَ نصدّق الآن أن القميص","كان في الصندوق؟","اقترح تمهيدًا آخر وعلّل اختيارك."]],"m2-91":[["الأقصوصة  /  خبرٌ تراثي","خصومةٌ على قطيع","مَن الخاسر في الطريق؟"],["أمنيّة المسافر الأوّل","تمنّى أغنامًا كثيرة،","لينتفع بلبنها ولحمها","وصوفها."],["أمنيّة المسافر الثاني","تمنّى ذئابًا تأكل الأغنام.","واشتدّ الخصام حتى أمسك","كلٌّ منهما بتلابيب صاحبه."],["الحَكَم","اتّفقا أن يحكم بينهما","أوّلُ مَن يمرّ.","فأقبل شيخٌ يحمل زِقَّيْ عسلٍ."],["ما الذي ضاع؟","الأغنام في الخيال،","والذئاب في الخيال.","فما ثمن الخصومة؟"],["حُكمٌ يَسكُب العسل","أراق الشيخ عسله على التراب","ليؤكّد حماقة الرجلين.","توقّفت الحكاية هنا."],["ما تركه الراوي لنا","ذكر الراوي فعل الشيخ","وترك للقارئ أن يحكم","على الحَكَم نفسه."],["للنقاش  /  ص ٩١–٩٤","لو اكتفى الشيخ بتوبيخهما،","فهل نُدهَش بالقدر نفسه؟","بيّن أثر العسل الحقيقيّ في المفارقة."]],"m2-96":[["الترجمة الأدبيّة","هل يكفي القاموس","لنقل حفاوة المضيف؟"],["مثالٌ على الكناية","يترجم «فلانٌ كثيرُ الرَّماد»","حرفيًّا، فيتخيّل القارئ","موقدًا مُهمَلًا.","ما الذي غاب عن الترجمة؟"],["وراء الرَّماد","كثرة الرماد تعني هنا","كثرة الطبخ للضيوف.","فيمدح القائل كرم مضيفه."],["في حوار المترجمين","يُنبّه يوسف بكّار","إلى أثر التركيب في المعنى،","وينتقد دودو النقل القاموسيّ."],["ماذا يختار المترجم؟","إذا وصفه بالسخاء","نقل المدح،","فأين صورة الموقد؟"],["قبل نقل الكتاب","قد تتوافر ترجمات كثيرة","عن لغةٍ ما لكثرة مَن","يتقنون الترجمة عنها."],["ما الذي يعنينا؟","يلفت محمّد مواعدة نظرنا","إلى سبب اختيار الكتاب.","ما القضيّة التي تجمعنا بأهله؟"],["للنقاش  /  ص ٩٦–٩٩","كيف تنقل معنى الكرم","وتُبقي أثر الرماد في العبارة؟","اقترح صياغةً وبيّن ما حفظته."]],"m2-100":[["الصحراء العربيّة","هل يتغيّر الزمن","حين نركب الجمل؟","رحلة إلى سيناء"],["إيقاع السير","تميل الإبل في سيرها،","فيتمايل الجسد،","ثمّ تألف الروح الإيقاع."],["ما لا تقيسه الساعة","يصف الرحّالة الزمنَ","كأنّه سائلٌ يتدفّق،","يَصعُب فصل بعضه عن بعض."],["على امتداد البصر","ظهر في الأفق لونٌ زهريّ.","حسبه الرحّالة بحرًا.","فما الذي يقترب؟"],["عند هبوب الرمل","إنّها عاصفة رمليّة!","تدور الجِمال حول نفسها،","وتكاد تفقد توازنها."],["شعوران في العاصفة","هابَ العاصفةَ.","وفرح في سرّه بأن يضيف","هذه التجربة إلى رحلاته."],["بعد هدوء الريح","عند النار عجن طُعمةُ الطحين.","وكانوا يدّخرون للغريب","قهوةً وتمرًا رغم قلّة الزاد."],["للنقاش  /  ص ١٠١–١٠٣","أين ترى الرحلة بعين زائر؟","وأين تشعر بألفته مع رفاقه؟","استدلّ من وصفه وفعلٍ أعجبه."]],"m2-108":[["لمحة من سيرة كازانتزاكيس","متى يشعر المسافر","أنّه عاد إلى بيته؟"],["من لغة إلى أخرى","تجوّل الكاتب اليوناني","بين البلدان.","ونقل أعمالًا أدبيّة بالترجمة."],["لقاءٌ في سيناء","أعجبه أنّ رفاقه يدّخرون","للضيف بعض القهوة والتمر","وإن قلّ طعامهم."],["من اللقاء إلى الكتابة","في وصفه اقترنت قلّة الزاد","بسعة الكرم. وهكذا عرفنا","أهل المكان ممّا قدّموه."],["عند ميناء شرقيّ","برتقالٌ وبطّيخٌ متعفّن،","وزوارقُ في الميناء.","كيف تنشأ الألفة هنا؟"],["أيّ صوتٍ نسمع؟","يقول الرحّالة عن الشرق","إنّه وجد نفسه فيه.","مَن يُعلّق على التجربة؟"],["صوت كاتب السيرة","تختم السيرة بحكمٍ أوسع","عن إيمان الكاتب بالإنسان","وانتمائه إليه."],["للنقاش  /  ص ١١١–١١٢","أيّهما يُقوّي حكم السيرة،","مشهد الميناء أم ضيافة البدو؟","انسب كلّ قولٍ إلى صاحبه."]],"m2-114":[["حوار الشعوب","الخبر نفسه على شاشتين","هل بدأ الحوار؟"],["مثالٌ متخيّل","يشاهد فريقان في بلدين","بثًّا عن أسراب طيورٍ","تتوقّف على ساحلَيهما."],["اقتراحٌ من طرف واحد","يكتب الفريق الأوّل خطّة","لحماية الطيور، ويرسلها","إلى الثاني لينفّذها.","مَن صاغ القرار؟"],["ما فات الخطّة","للطّيور في الساحل الآخر","موعد وصول مختلف.","يقترح أهله تعديل وقت الرصد."],["بعد الإصغاء","يختار كلّ فريق موعدًا محليًّا","ويتّفقان على طريقة العدّ","ويتبادلان النتائج."],["موضع التكافؤ","تغيّرت الخطّة برأي الطرفين،","واحتفظ كلّ ساحل بخصوصيّته.","أيّ فرقٍ أحدثه حقّ الردّ؟"],["مصيرٌ مشترك","يعبر السرب الحدود.","فما يهدّده في محطّة","قد يُنقص عدده في التالية."],["للنقاش  /  ص ١١٤–١١٥","متى يصير اتّصال الشعوب","تعاونًا يحمي الحياة؟","اربط مثال السرب بمثال من المقال."]],"m2-117":[["شجرة التواصل الحضاريّ","رحلةُ حبّةِ لُبان","كيف وصلت من ظفار إلى روما؟","المؤنس   •   الفصل الثاني"],["ظفار   /   التوقيع","يَجرح الجامعُ لِحاءَ الشجرة.","يسمّي أهلُ ظفار","الضربةَ الأولى «التوقيع»."],["في انتظار القطرة","يتكرّر التجريح،","ويُترك السائلُ على الجذع","حتّى يتجمّد.","لماذا لا تُجمع القطرة فورًا؟"],["من الجذع إلى السوق","تُجمع الحبّات.","منها بخورٌ في الأعراس،","ومنها ما يدخل في العطور."],["طريق القوافل","من ظفار إلى غزّةَ","قطعت أحمالُ اللُّبان","طريقًا طويلًا على الإبل."],["عند الميناء","نُقل اللُّبانُ إلى السُّفن،","ومن غزّةَ مضى إلى أوروبا،","ومن أسواقها روما.","أين تبدّلت وسيلةُ النقل؟"],["أكثر من طريق","ينتظر البحّارُ القافلة،","ويحتاج مُنتجُ اللُّبان","إلى مَن ينقله إلى السوق."],["للنقاش   /   المؤنس ص ١١٧–١٢٠","لماذا سمّاها الكاتبُ","«شجرة التواصل الحضاري»؟","استدلّ بمحطّتين من رحلة اللُّبان."]],"m2-121":[["الشباب ووقت الفراغ","بعد الجرس","مَن يختار ما أفعله؟","حكاية نادي المدرسة"],["خياراتٌ كثيرة","تصويرٌ ومسرحٌ ورياضة.","وزّعت المدرسة الطلبة","دون أن تسألهم.","هل يكفي تنوّع الأنشطة؟"],["اقتراح من الطلبة","طلب ثلاثة زملاء","أن يتعلّموا معًا إيقاعًا","من فنون بلدهم."],["قرارٌ له أثر","أضاف النادي حلقة إيقاع،","واختار الزملاء بأنفسهم","موعد التمرين ودَوْر كلّ فرد."],["الغاية من التدريب","يريدون أن يضربوا الدفوف","في وقت واحد.","فكيف يعرفون مدى تقدّمهم؟"],["ماذا تقول الأرقام؟","زاد عدد الحاضرين.","أهذا دليل على الإقبال","أم على تحسّن العزف؟"],["تجربة للاستماع","يسجّلون النمط نفسه","قبل التدريب وبعده،","ويعدّون مرّات اختلال التزامن."],["للنقاش  /  ص ١٢١–١٢٣","ما النشاط الذي تختاره؟","كيف تعرف أنّك تقدّمت فيه؟","سمِّ أثرًا يُسمَع أو يُرى."]],"m2-124":[["السينما والأدب","مفتاحٌ في البحر","هل نشاهد الفيلم نفسه؟","مثالٌ متخيّل"],["من الصفحة إلى الشاشة","يتردّد بطل القصّة قبل أن","يرمي مفتاحه.","يرينا الفيلم المفتاح يغرق."],["أين ذهب التردّد؟","يريد المنتج مشهدًا سريعًا","يجذب روّاد السينما.","ويريد المخرج أن نُخَمِّن."],["من صاحب القرار؟","اختفى التردّد من الشاشة.","فهل نستطيع من اللقطة وحدها","أن نعرف دافع الحذف؟"],["من مخاوف النقّاد","ينقل فؤاد دوّارة خوف نقّادٍ","من أفلامٍ تُغري بالفرجة","وتهمل التفكير طلبًا للربح."],["عند الخروج","رأى مشاهدٌ في الغرق","وداعًا للماضي،","ورآه آخر إخفاءً لدليل."],["حدود المثال","أمامهما صورة واحدة","وقراءتان مختلفتان.","هل يختلف المشاهدون دائمًا؟"],["للنقاش  /  ص ١٢٤–١٢٧","أيّ تفصيلٍ لو أضفته","لرجّح إحدى القراءتين؟","صِف اللقطة وعلّل اختيارك."]],"m2-130":[["كيف تكتب بحثًا؟","مكتبةٌ كاملة أمامك.","بأيّ سؤالٍ تبدأ؟"],["من موضوعٍ إلى سؤال","شعر السيّاب موضوعٌ واسع.","كيف صوّر الانتظار في مشهد","الطفل في «أنشودة المطر»؟"],["مصدرٌ أوّل","عُد إلى القصيدة نفسها.","سجّل الشاهد ورقم صفحته","قبل أن تقرأ تفسير الناقد."],["مرجعٌ للدراسة","دراسةٌ للقصيدة كلّها،","وأخرى لإيقاعها فقط.","أيّهما أقرب إلى سؤالك؟","تأمّل ما تعالجه كلّ دراسة."],["في متن البحث","يتثاءب المساء وتدمع الغيوم.","تتعب الطبيعة وتحزن كالطفل.","تحقّق من ص ١٧."],["خاتمةٌ بقدر الدليل","وجدنا أثر الانتظار","في صورتين من هذا المشهد.","هل قرأنا شعر السيّاب كلّه؟"],["آخر ما نكتب","نعود إلى المقدّمة لنبيّن","سبب الاختيار وخطّة البحث،","ثمّ نُعِدّ الفهرس."],["دورك  /  ص ١٣٠–١٣١","اختر نصًّا من «المؤنس».","ما السؤال الذي ستبحث فيه؟","عيّن شاهدًا ومرجعًا ودور كلٍّ منهما."]],"m2-132":[["الحوار الصحفي","سؤالٌ لم أكتبه من قبل","كيف وُلد أثناء اللقاء؟","مقابلة متخيّلة"],["قبل المقابلة","شاهدت الصحفيّة معرض مريم.","ولفتتها سلالٌ صغيرة","من خوص النخيل."],["بداية الحديث","كيف تعلّمتِ نَسْج السلال؟","تتذكّر مريم جلستها الأولى","بجانب جدّتها."],["سؤالٌ أدقّ","بمَ تبدئين صنع السلّة؟","أُبلّل الخوص أحيانًا","قبل أن أثنيه."],["كلمةٌ تستحقّ المتابعة","«أحيانًا»؟","متى تحتاجين إلى تبليله؟","وُلد السؤال من الجواب."],["قيدٌ في الإجابة","تشرح مريم أنّها تُبلّله","حين يجفّ ويصعب ثنيه.","فهل تكتب الصحفيّة «دائمًا»؟"],["من التسجيل إلى الصفحة","مريم تحكي أسرار الخوص","عنوانٌ يجمع الاسم والموضوع.","ويظهر السؤال بخطّ أثقل."],["دورك  /  ص ١٣٢–١٣٥","كيف تواصل الحديث عن الخوص","من آخر إجابة لمريم؟","اختر لفظًا وابنِ عليه سؤالك."]],"m2-136":[["كتابة قصّة  /  أمّ مثاليّة","بين أوّل الحكاية وآخرها","سنواتٌ تنتظر قلمك.","كيف نكتبها؟"],["حيث يقف المطلع","يوسف يُقارب السادسة.","يتطلّع عبد الله وفاطمة","إلى يوم دخوله المدرسة."],["حيث تنتهي القصّة","نعرف أنّ كفاح فاطمة أثمر،","وأنّ يوسف نفع مجتمعه.","ماذا جرى بين اللحظتين؟"],["احتمالٌ لوسط الحكاية","توفّي عبد الله.","واقترب أوّل يوم دراسيّ","ولم تملك فاطمة ثمن الحقيبة."],["قرار فاطمة","باعت سلّتين من صنعها.","وحين عاد يوسف بحقيبته،","كان الخوص ينتظرها من جديد."],["كيف تمرّ السنوات؟","تتبدّل كتب يوسف كلّ عام،","وتظلّ أمّه تسهر","على نسج السلال."],["ثمرةٌ ممكنة","كبر يوسف وفتح مشغلًا","يدرّب فيه شباب قريته.","وعلّق فيه سلّةً قديمة."],["دورك  /  ص ١٣٦–١٣٧","اختر عقبةً أخرى لفاطمة.","كيف تتخطّاها؟","أظهِر أثر قرارها في مستقبل يوسف."]],"m2-138":[["العقل في الإسلام","ما الذي يجعل الشاهد","دليلًا على رأينا؟"],["الدعوى","للعقل مكانةٌ في الإسلام.","كيف نساند هذه الدعوى","بالقرآن والتاريخ؟"],["شاهدٌ من القرآن الكريم","اقرأ الآيتين ١٩٠ و١٩١","من سورة آل عمران.","بمَ وُصِف أولو الألباب؟"],["وجه الاستدلال","من صفاتهم التفكّر","في خَلْق السماوات والأرض.","وفي مدحهم تقديرٌ للتفكّر."],["شاهدٌ من تاريخ العلوم","في «كتاب المناظر»","استعان ابن الهيثم بالتجربة","في دراسته للضوء."],["الصلة بالدعوى","اختبارُ تفسيرٍ للظاهرة","صورةٌ من إعمال العقل","في طلب المعرفة."],["حدود الشاهد","عرفنا طريقة بحث الضوء","من تاريخ العلوم.","وعرفنا فضل التفكّر من الآيتين."],["دورك  /  ص ١٣٨–١٣٩","لو اكتفينا باسم العالم،","فأيّ حلقةٍ تسقط من الحجّة؟","أعِد بناءها مستندًا إلى إنجازه."]],"m2-140":[["الحوار حول قضيّة","سمعتُ رأيًا لا أوافقه.","بماذا أبدأ؟"],["القضيّة المطروحة","يعرض الكتاب رأيًا","يرفض الاستنساخ بكلّ أشكاله.","لنتوقّف عند كلمة «كلّ»."],["قبل أن أحكم","ما المقصود بالاستنساخ هنا؟","وهل تنطبق حجّتك","على جميع صُوَره؟","أنتظر الجواب قبل التعقيب."],["سؤالان مختلفان","هل نستطيع فعل شيءٍ ما؟","وهل يصحّ أن نفعله؟","ما الذي يثبته الجواب الأوّل؟"],["مثالٌ يوضّح الفرق","أستطيع نسخ عملٍ فنّيّ.","فهل يحقّ لي أن أعرضه","باسمي؟"],["لنُصغِ إلى القيد","حصر زميلي اعتراضه","في احتمال وقوع ضرر.","سألته عن دليله عليه."],["قبل الخلاصة","نتّفق على فحص الضرر.","ويبقى أن نعرف هل يلحق","بكلّ صورةٍ ناقشناها."],["حوارٌ شفهيّ  /  ص ١٤٠–١٤١","انقل سبب زميلك بأمانة،","ثمّ اسأله عن حدوده.","ما الدليل الذي قد يغيّر رأيك؟"]],"m2-142":[["التخطيط  /  أوقات الفراغ","لو اختفت عناوين المقال،","كيف نستردّ خطّته؟"],["صورة البداية","يُشكّل الصانع مادّته بيديه.","ويصوّر الكاتب الوقت مادّةً","نُشكّل منها حياتنا."],["من الصورة إلى المشكلة","إذا ضاع بعض الوقت،","ضاع بعض العمر معه.","لمن يمتدّ أثر هذا الضياع؟"],["الفرد والجماعة","يُهمل المرء عمله،","فيخسر من وقته،","ويخسر المجتمع من جهده."],["هل نملأ اليوم بالعمل؟","يُحذّر الكاتب أيضًا","من إنهاك الجسد.","فالراحة تُجدّد النشاط."],["بين الجدّ والراحة","نتتبّع ترتيب الفقرات.","عرض الكاتب ضرر الهدر،","ثمّ دعا إلى التوازن."],["في آخر المقال","يذكر القراءة ونفعها،","ثمّ يدعو الشباب إلى حُسن","استثمار وقتهم."],["دورك  /  ص ١٤٢–١٤٣","كيف ترتّب عناوين المقال","ليظهر انتقاله من فكرة لأخرى؟","برّر موضع القراءة في خطّتك."]],"m2-144":[["محاضر الاجتماعات","انتهى النقاش.","ما الذي تقرّر فعلًا؟","اجتماعٌ مدرسيّ متخيّل"],["مقعدان خاليان","اعتذر بدرٌ عن الحضور.","وغاب ناصر دون اعتذار.","كيف نُثبِت الفرق في المحضر؟"],["في صدر المحضر","نُثبت الزمان والمكان","والرئيس والحاضرين،","ونفصل المعتذرين عن الغائبين."],["على جدول الأعمال","اقترح سالمٌ غرس عشر شجرات","وإقامة معرض للحديقة.","هل أصبح المقترح قرارًا؟"],["ما أُقرّ","وافق الأعضاء على غرس خمس.","وكلّفوا سالمًا بإحضارها","قبل نهاية الأسبوع."],["ما أُجِّل","أُجّل النظر في المعرض.","ما الذي يتغيّر إذا كتبنا","أنّ الأعضاء رفضوه؟"],["قبل أن نتفرّق","نراجع القرار والمكلّف به","والمهلة، ثمّ نُثبت وقت الختام","وموعد اللقاء المقبل."],["دورك  /  ص ١٤٤–١٤٥","حرّر سطرًا للغرس","وآخر للمعرض.","بأيّ فعلٍ تميّز مصير كلّ بند؟"]],"m2-146":[["البرهنة  /  مستقبل عُمان","هل تكفي الإشارة إلى نخلة","لنبرهن على دور الشباب؟"],["الدعوى","يستطيع الشباب أن يخدموا","قُراهم بإتقان حرفة","تنتفع بمواردها."],["حالةٌ متخيّلة","في قرية عُمانيّة","تعلّمت شابّات من حرفيّة","كيف ينسجن سلال الخوص."],["ما أضافه العمل","كان السَّعْف متاحًا من قبل.","احتاجت السلال إلى خبرة","بالنسج وشدّ الحوافّ."],["أثرٌ نراه","وضع المزارعون تمورهم","في السلال المتينة","وحملوها إلى السوق."],["الرابط بينهما","بالعمل المتقَن صار الخوص","وعاءً يحفظ المحصول في نقله.","هنا تظهر خدمة القرية."],["إلى أيّ حدّ؟","صوّرنا نفعًا محتملًا.","فما الدليل من واقع القرية","على تحقّقه فعلًا؟"],["للنقاش  /  ص ١٤٦–١٤٧","اختر حرفةً من واقع عُمان.","ما الأثر الذي تستطيع إثباته؟","صِل بين موردٍ وعملٍ ونتيجة."]],"f2-124":[["أسلوب الاستثناء","الأسدُ مريضٌ","مَن غابَ عن عيادته؟"],["من حكاية الوحوش","عادَتِ الوُحوشُ الأَسَدَ","إلّا ثَعْلَبًا.","عادتْهُ أيْ زارتْه في مرضه."],["خارج حكم الزيارة","ذُكرتِ الوحوشُ، ولم يَرِدْ نفيٌ.","فوجب نصبُ «ثَعْلَبًا».","استثناءٌ تامّ مثبَت."],["المعنى نفسه بعبارة أخرى","لم يتخلّفْ عن عيادة الأسدِ","إلّا ثعلبٌ.","لماذا رُفع الاسم هذه المرّة؟"],["استثناء مفرَّغ","غابت المجموعةُ وسبق النفيُ.","جَرِّبْ «تخلَّفَ ثعلبٌ».","اتّضح موقع الفاعل."],["عند جُحْر الثعلب","ما رأيتُ عند الثعلبِ","سِوَى أَرْنَبٍ.","مَن الذي رآه الراوي؟"],["إعراب «سِوَى» وما بعدها","«سِوَى» مفعولٌ به هنا،","و«أَرْنَبٍ» مضافٌ إليه.","تُقدّر الفتحة على الألف."],["سؤال للنقاش","ما رأيتُ عند الثعلب إلّا …","كيف تضبط اسم الزائر؟","اذكره وعلّل اختلافه عن «أرنبٍ»."]],"f2-134":[["أسلوب الاستفهام","طبيبٌ في مجلس كِسرى","أيَكفي أن يُجيب بنَعَمْ؟"],["سؤالٌ عن الهويّة","أَعَرَبِيٌّ أَنْتَ؟","يطلب تصديق النسبة أو نفيها."],["لو عرضنا احتمالين","أَعَرَبِيٌّ أنتَ أم أَعْجَمِيٌّ؟","المطلوب تعيين أحدهما."],["بين الهمزة و«هل»","هَلْ أنتَ عَرَبِيٌّ؟","اختصّت «هل» بطلب التصديق."],["سؤالٌ عن المهنة","ما صِناعَتُكَ؟","صِناعَتي الطِّبُّ.","وقع الجواب خبرًا."],["جرّب الإحلال","في «ما صِناعَتُكَ؟»","تقدّم الخبر «ما».","محلّه الرفع."],["وتَغيَّر السؤال","ما يَحْمِلُ الطَّبيبُ؟","يَحْمِلُ الطَّبيبُ دَواءً.","تتبّع موقع الجواب."],["سؤال للنقاش","كيف اختلف محلُّ «ما»","في السؤالين الأخيرين؟","استدلّ بإعراب «الطبّ» و«دواء»."]],"f2-146":[["أسلوب النداء","قبيل السفر","هل يتغيّر النداء بالمسافة؟"],["والابن بجوار أمّه","أَعَلِيُّ، خُذْ زادَكَ.","الهمزة لنداء القريب."],["في آخر الطريق","أَيا عَلِيُّ، تَمَهَّلْ!","«أَيا» لنداء البعيد."],["أداةٌ للحالين","يا عَلِيُّ!","تصلح «يا» للقريب والبعيد."],["حين تناديه باسمه","يا عَلِيُّ، رافَقَتْكَ السَّلامةُ.","عَلَمٌ مفرد مبنيّ على الضمّ."],["أين محلّه؟","«عَلِيُّ» في محلّ نصب،","وإن ظهرت عليه الضمّة."],["ثمّ نادَتْه بما تحبّ","يا قُرَّةَ العَيْنِ!","نُصبت «قرّةَ» لأنّها مضافة."],["سؤال للنقاش","هل يكشف لفظ «يا» وحده","أنّ الابن صار بعيدًا؟","استدلّ من المشهد ومن أداة أخرى."]],"f2-155":[["أسلوب القسم","مفتاحٌ في التراب","كيف نؤكّد وعدًا بردّه؟"],["في السوق","أُقْسِمُ باللهِ","لَأَرُدَّنَّ المِفْتاحَ إلى صاحبه.","أين تنتهي جملة القسم؟"],["أُقْسِمُ باللهِ","ظهر الفعل وجرّتِ الباءُ","لفظَ الجلالةِ المقسَمَ به."],["لو اختصرنا القسم","واللهِ لَأَرُدَّنَّ المِفْتاحَ.","الواو للقسم وفعلُه محذوف."],["الوعد للمستقبل","لَأَرُدَّنَّ المِفْتاحَ.","جاء الجواب باللام ونون التوكيد."],["بعد أن وجد صاحبه","واللهِ لَقَدْ رَدَدْتُ المِفْتاحَ.","للماضي المثبَت هنا اللام و«قد»."],["حين اتُّهِمَ بإخفائه","واللهِ ما أَخْفَيْتُهُ.","سبق النفيُ الفعلَ الماضي."],["سؤال للنقاش","أيُّ جوابٍ يصلح قبل الردّ،","وأيُّهما يحكي ما تمّ؟","قارِنْ بين علامتَي التوكيد في كلٍّ."]],"f2-165":[["أسلوب الشرط","وصيّة النوخذة","كيف يردّ البحرُ ما نفعله؟"],["تتكرّر الرحلة والذكرى","كلّما أَبْحَرَ ناصرٌ","تَذَكَّرَ وصيّةَ أبيه.","«كلّما» للتكرار ولا تجزم."],["ومن وصيّته في البحر","مَتَى تُهْمِلْهُ يُهْمِلْكَ.","أين يظهر أثر «متى»؟"],["شرطٌ وجواب","تُهْمِلْهُ • يُهْمِلْكَ","جزمت «متى» الفعلين."],["تأمّل آخر الفعل","قبل الهاءِ وقبل الكافِ","لامٌ ساكنة.","تلك علامة الجزم في كلٍّ منهما."],["طَلَبٌ في الجواب","إنْ تُبْحِرْ فَافْحَصْ حِبالَكَ.","ربطتِ الفاءُ الأمرَ بالشرط."],["جوابٌ اسميّ","إنْ تُبْحِرْ فَأَنْتَ مَسْؤولٌ","عَنْ سَلامَةِ مَنْ مَعَكَ."],["سؤال للنقاش","هل نستغني عن الفاء","إذا بدأ الجواب بـ«أنتَ»؟","علّل، ثم صُغْ جوابًا فعليًّا مجزومًا."]],"f2-176":[["الإبدال","عباءةٌ تحت المطر","أين ذهبت واو «وَقَى»؟"],["على درب الجبل","وَقَى الصوفُ الراعيَ البردَ.","اِتَّقَى الراعي البردَ بعباءته."],["ابنِ من «وَقَى» على «افتعل»","الصورة قبل الإبدال","اِوْتَقَى.","تقابل الواوُ فاءَ الميزان."],["مِن واوٍ إلى تاء","اِتْتَقَى ثم اِتَّقَى.","أبدلنا الواو تاءً وأدغمنا التاءين."],["انتظر انقشاع الغيم","اِصْطَبَرَ الراعي.","أصله الصرفيّ «اِصْتَبَرَ»."],["نهرَ الجَدْيَ فكفَّ","اِزْدَجَرَ الجَدْيُ.","أصله الصرفيّ «اِزْتَجَرَ»."],["تغيّرت تاء الافتعال","بعد الصاد صارت طاءً،","وبعد الزاي صارت دالًا.","بقي الحرف الأوّل من الجذر."],["سؤال للنقاش","أيُّ حرفٍ تبدّل في «اِتَّقَى»","وأيُّ حرفٍ في «اِصْطَبَرَ»؟","استدلّ بمقابلة كلّ فعل بجذره."]],"f2-181":[["الإعلال","وَعْدُ الخزّاف","كم صورةً للواو هنا؟"],["قَالَ الخزّافُ","أصله الصرفيّ «قَوَلَ».","كيف دلّنا «يَقُولُ» على الأصل؟"],["في الفعل الماضي","تحرّكت الواو بعد فتحة،","فقُلِبت ألفًا في «قَالَ»."],["في المضارع","يَقْوُلُ قبل النقل.","يَقُولُ بعده.","انتقلت الضمّة إلى القاف الساكنة."],["ماذا بقي من الحرف؟","في «يَقُولُ» بقيت الواو،","وانتقلت حركتها وحدها."],["آن موعد التسليم","وَعَدَها بإناءٍ جديدٍ.","يَعِدُها بإناءٍ جديدٍ.","قارن أوّل الجذر في الفعلين."],["هذه المرّة حُذِفَتْ","اختفت الواو في «يَعِدُ».","يُعيدها التصريف إلى الماضي."],["سؤال للنقاش","ما الذي أصاب الواو في","«قَالَ» و«يَقُولُ» و«يَعِدُ»؟","عيّن موضع الحركة قبل النقل وبعده."]],"f2-188":[["الإدغام","صوتٌ في الوادي","كم لامًا في «ضَلَّ»؟"],["ضَلَّ الرَّحّالَةُ طريقَهُ","نسمع لامًا ساكنةً","تليها لامٌ متحرّكة.","رُسِمتا لامًا مشدّدة."],["صاح لصاحبه","ضَلَلْتُ طَرِيقي!","لماذا ظهرت اللامان؟"],["حين اتّصلت تاء الفاعل","ضَلَلْتُ. سكنَتِ اللامُ","الثانية فوجب فكُّ الإدغام."],["طَلَبَ جوابًا","رُدَّ عَلَيَّ!","أمرٌ لمخاطَب مفرد."],["وحين طال الانتظار","اُرْدُدْ عَلَيَّ!","جاز الفكّ هنا أيضًا."],["وصل الجواب","«رُدَّ» و«اُرْدُدْ».","الطلب واحد والوجهان جائزان.","تأمّل همزة الوصل عند الفكّ."],["سؤال للنقاش","لِمَ لزم الفكُّ في «ضَلَلْتُ»","وجاز في «اُرْدُدْ»؟","حدّد الضمير في الأولى وصيغة الثانية."]],"f2-198":[["الإنشاء","سراجُ النافذة","هل تُخبر الأمُّ أم تطلب؟"],["تصف عادة ابنها","أنتَ لا تُطْفِئُ سِراجَكَ","قبل عودة المسافرين.","خبرٌ يمكن التحقّق منه."],["تنتظر غائبًا الليلة","لا تُطْفِئْ سِراجَكَ!","أَنشأتْ نهيًا حين تكلّمت."],["ما الفرق بين «لا» و«لا»؟","تُطْفِئُ مع النافية،","وتُطْفِئْ مع الناهية.","صِلْ كلًّا منهما بكلمة «سِراجَكَ»."],["طال الانتظار","ليتَ الغائبَ يَعودُ!","أنشأت تمنّيًا. ما المطلوب؟"],["ثم انفتح الباب","ما أَجْمَلَ اللِّقاءَ!","تعجّبٌ من غير طلب."],["ليلةٌ واحدة","خبرٌ ونهيٌ وتمنٍّ وتعجّب.","بأيّها طلبت استمرار الضوء؟"],["سؤال للنقاش","أين الإنشاء الطلبيّ","في كلام الأمّ؟","اختر مثالين وبيّن مطلوبَ كلٍّ."]],"f2-200":[["الأمر والنهي","وصيّةٌ على عتبة المجلس","كيف ينصح الأب ابنه؟"],["مِن وصيّة المهلّب","عليكَ بالمعروفِ.","ما الفعل الذي يؤدّي معنى «عليك»؟"],["معنى العبارة","اِلْزَمِ المعروفَ.","«عليكَ» اسمُ فعلِ أمرٍ هنا."],["على طريق الوصيّة","صِلْ رَحِمَكَ.","لِتَبْدَأْ بالسّلامِ.","فعل أمر ثم مضارع بلام الأمر."],["إذا طال حديث الجليس","صَبْرًا!","مصدرٌ ينوب عن «اِصْبِرْ»."],["وممّا نهى عنه الأب","لا تُكْثِرِ الكَلامَ.","هنا يطلب الكفّ."],["اِقْرَأْ بالوصل","«لا» تجزم، فَلِمَ كُسِرَتِ الراء؟","للتخلّص من التقاء الساكنين."],["سؤال للنقاش","ما الذي يجعل الأمرَ والنهيَ","في هذه الوصيّة نُصحًا؟","استدلّ بعلاقة المتكلّم بالمخاطَب."]],"f2-212":[["الاستفهام في مقامه","الصبيُّ والفارس","مَن منهما يبحث عن جواب؟"],["سأل الفارس","كم عُمرُكَ؟","لم يَدْرِ الصبيُّ ما يقول.","أيطلب عددًا أم جوابًا بنَعَمْ؟"],["سؤالٌ آخر","أَأَنْتَ يَتِيمٌ؟","أجاب الصبيُّ بالإيجاب.","يكفي هنا جوابٌ بنَعَمْ أو لا."],["صار الصبيُّ هو السائل","أينَ ذلك المبنى الجميلُ؟","هذه المرّة يبحث عن مكان."],["تخيَّلْ تتمّةً للحوار","دلَّه الفارس على المدرسة،","وبلغ الطفلُ بابها."],["قال الفارس مُذكِّرًا","أَلَمْ أَدُلَّكَ على الطريقِ؟","يعرف الجواب وينتظر الإقرار."],["غَيِّرِ المقام","لو نَسِيَ الفارسُ ما جرى","وأراد التحقّق من فعله …"],["سؤال للنقاش","أيبقى السؤال للتقرير","إذا جهل السائلُ الجواب؟","استدلّ بالفرق بين المقامين."]],"f2-223":[["النداء في مقامه","صوتان في كنيسة دمشق","مَن ينادي مَن؟"],["الأخطل ينادي إسحاق","يا إسحاقُ!","سأل عنه فأُخبر بنَسَبِه."],["ماذا جاء بعد النداء؟","أثنى عليه ومهّد لطلبه.","كان يرجو أن يشفع له."],["بعد ردّ الأخطل على القسّ","يا أبا مالِكٍ!","هذه كنيةُ الأخطل."],["تبادل الأدوار","صار إسحاقُ هو المنادي","ليسأل عن خضوع الأخطل للقسّ.","بقيت «يا» وتغيّر القصد."],["وفي مقام الرثاء","أَيا قَبْرَ مَعْنٍ …","هل يُنتظَر أن يجيب القبر؟"],["أجابه إسحاقُ حين ناداه","أمّا عند القبر فيحمل النداء","حسرةَ الشاعر على مَن فقده."],["سؤال للنقاش","ما قرينة التحسّر في الرثاء؟","وما قرينةُ طلبِ الأخطل؟","استدلّ بالمخاطَب وما تلا النداء."]],"f2-232":[["تبادل الخبر والإنشاء","على نَوْل النسّاجة","أيقول اللفظ كلَّ شيء؟"],["تأمّلت الأمُّ الثوبَ فقالت","سَلِمَتْ يَداكِ!","أَتُخبر عن حادثةٍ ماضية؟"],["سَلِمَتْ يَداكِ","جاء الفعل ماضيًا،","وأرادت الدعاء بالسلامة.","الصورة خبريّة والمعنى إنشائيّ."],["أشارت إلى نسجتين","إحداهما مُحكَمة،","وفي الأُخرى خيوطٌ مُفكَّكة."],["قالت ولم تنتظر جوابًا","هل يَستوي الإتقانُ","والإهمالُ؟"],["المعنى الذي أرادته","لا يَستويانِ.","صورة استفهام ومعنى النفي."],["بدّل الموقف","رأيتَ النسّاجة بعد إصابة،","وعلمتَ أنّ يديها سالمتان."],["سؤال للنقاش","متى تصبح «سَلِمَتْ يداكِ»","خبرًا حقيقيًّا؟","غيّر غرض القائل واذكر القرينة."]],"f2-236":[["الخليل بن أحمد","أُذُنٌ تزن وتُرتِّب","ما صلة المعجم بالشِّعر؟"],["جرِّبْ صوتَين","عَيْنٌ • غَيْنٌ","أين يخرج كلّ صوت من الحلق؟"],["في كتاب «العين»","اعتنى الخليل بمخارج الحروف","في ترتيب مادّة المعجم."],["زِنْ كلَّ كلمةٍ في الوصل","عَيْنُنْ • غَيْنُنْ","اختلف الحرف واتّفق الإيقاع."],["في مِيزان الشعر","يربط السِّيرافيُّ بين معرفة","الإيقاع وابتكار العَروض."],["ومن أخبار الخليل","لقي ابنَ المقفّع، فرأى","أنّ عِلْمَ صاحبِه يَفوق عقلَه."],["وفي رأي ابن المقفّع","عَقْلُ الخليلِ يَفوق عِلْمَهُ.","ثم يعلّق الراوي على حياة الرجلين."],["سؤال للنقاش","أين ينتهي رأيُ كلٍّ منهما","ويبدأ تفسيرُ الراوي؟","حدِّد عبارةً في النصّ تصلك بالراوي."]],"f2-239":[["بحر الرَّجَز","بين خطوتين","أين تنتهي التفعيلة؟"],["من أوّل الشاهد","جِئْناهُ والشَّمْسُ قُبَيْلَ المَغْرِبِ","صِلِ الواو بما بعدها."],["عند الوصل","جِئْنَاهُ وَشْشَمْسُ …","صارت الشدّة شينين."],["توقَّفْ عند الشين الأولى","جِئْ • نَا • هُ • وَشْ","طويل، طويل، قصير، طويل."],["هذه مُسْتَفْعِلُنْ","دخلتِ الشينُ الساكنةُ","في التفعيلة الأولى.","وتبدأ التالية بالشين المتحرّكة."],["عُدَّ التفعيلات في البيت","سِتٌّ في الرجز التامّ،","وأربعٌ في مجزوئه."],["صورٌ أقصر","ثلاثٌ في المشطور،","واثنتان في المنهوك.","العدّ هنا للبيت كلّه."],["سؤال للنقاش","لِمَ لا نقف عند «جئناهُ»","حين نحدّد التفعيلة؟","انطق المقاطع وقابلها بمُسْتَفْعِلُنْ."]],"f2-246":[["بحر الهَزَج","على إيقاع المجداف","أربعٌ في البيت أم ستّ؟"],["مطلع الشاهد","أَيَا وَاهًا لِذِكْرِ …","صِلْ وانطق التنوينَ. ماذا سمعتَ؟"],["أَ • يَا • وَا • هَنْ","قصيرٌ ثمّ ثلاثةٌ طِوال.","أثبتنا التنوين نونًا ساكنة."],["مَفَاعِيلُنْ","تتكرّر نظريًّا ثلاث مرّات","في كلّ شطر.","ستٌّ في البيت."],["وفي الهزج المستعمَل","مَفَاعِيلُنْ مَفَاعِيلُنْ","في الصدر، ومثلهما في العجز.","أربعٌ في البيت المجزوء."],["ماذا نزعنا من آخرها؟","مَفَاعِيلُنْ ثم مَفَاعِي.","سقط «لُنْ»، فصارت بوزن فَعُولُنْ."],["تغيّرٌ أصغر","مَفَاعِيلُنْ ثم مَفَاعِيلُ.","سقطت النون الساكنة وحدها."],["سؤال للنقاش","أيُّ الصورتين فَقَدَتْ","سببًا خفيفًا كاملًا؟","رُدَّ المحذوف إلى موضعه وانطق الأصل."]],"f2-251":[["لُطْفُ السؤال ورِفْقُ المقال","أَفَأُوجِزُ أم أُطْنِبُ؟","كيف بدأ إسماعيلُ طَلَبَه؟"],["ترك للخليفة أن يختار","أَفَأُوجِزُ؟","بين همزتَي السؤال","والمضارعة فاءٌ.","زِيدَت في «أَوْجَزَ» همزةُ «أَفْعَلَ»."],["في خطاب الخليفة","يا أميرَ المؤمنين.","قد تغيب «يا» ويبقى اللقب.","لِمَ نُصِبَ «أميرَ»؟"],["بدأ بإجمال حاجته","إنَّ لي حوائجَ.","أكّد الخبر ثم ذكر ما يحتاج إليه."],["استكثر الخليفة المال","فبيّن إسماعيلُ لكلّ ألفٍ","وجهًا من وجوه الإنفاق."],["تَفصيلٌ بعد إجمال","قضاءُ دَيْنٍ، وتزويجُ مَن بلغ","من ولده، وشراءُ أرضٍ.","فأمر الخليفة بالعطاء وأثنى عليه."],["من تطبيقٍ مستقلّ","وَكَمْ مِنْ قِصَّةٍ …","وَكَمْ مِنْ قِصْ • صَتِنْ …","تتمّ «مفاعيلن» عند الصاد الأولى."],["سؤال للنقاش","ما الذي تغيّر بعد أن فصّل","إسماعيلُ وجوهَ حاجته؟","استدلّ بما قاله الخليفة قبلها وبعدها."]]}
  const player=createBayanPlayer(films,html=>modal(html),'films/')
  function button(inTool=false){
    if(!classroom&&!Learning.teacher())return ''
    return '<button class="filmLaunch '+(inTool?'':'glass')+'" onclick="BayanCinema.open()">'+player.marker+(inTool?'شاهد فيلم الدرس · دقيقة واحدة':'فيلم الدرس')+'</button>'
  }
  function open(){
    if((!Learning.teacher()&&!classroom)||$('dialog').open)return
    if(!Learning.contentAccess(0))return modal('<p role="alert">'+esc(Learning.locked)+'</p>')
    if(typeof BayanMotion!=='undefined')BayanMotion.pause()
    player.open(Learning.lessonRow())
  }
  return {open,button,close:player.close}
})()

;
// ---- teacher.js ----
/* All working state and teacher annotations live in the existing per-lesson record.
   Dates are local civil dates. No UTC shift when scheduling across a week boundary. */
const teacherUI = { range: 'semester', anchor: '', lesson: '', who: '', picked: null, search: '' }
const teacherSkills = {
  النحو: 'يضبط الطالب التركيب ويعلّل الإعراب',
  الصرف: 'يقارن الطالب بين الصيغة وأصلها ويعلّل التغيّر',
  البلاغة: 'يصل الطالب بين الأسلوب ومقام الخطاب ويبيّن أثره',
  العروض: 'يميّز الطالب النمط الإيقاعي بالقراءة والتقطيع',
  التعبير: 'ينتج الطالب نصًّا قصيرًا يراعي المقام وترتيب الأفكار',
  المطالعة: 'يميّز الطالب الفكرة الرئيسة من التفاصيل المؤيّدة',
  إثراء: 'يناقش الطالب الرأي ويختبر حجّته',
}
function teacherOutcome(row) {
  return (
    row.objective ||
    (teacherSkills[row.cat] || 'يستدلّ الطالب بقرينة من النصّ ويفسّر دلالتها') + ' في «' + row.t + '»'
  )
}
function teacherBase() {
  const a = course.axes[0],
    last = course.axes.at(-1)
  const poetry = course.id==='m2-12'
  return [
    'نواتج التعلّم',
    teacherOutcome(course) + '، ويجيب عن سؤال التطبيق مستندًا إلى دليل صحيح.',
    'المعرفة السابقة',
    'يسترجع كل طالب ما يعرفه عن «' + a[0] + '» ويكتب سؤالًا عنه.',
    'مصادر التعلّم',
    tag(course) + '، والشاهد «' + a[1] + '»، وخريطة «افهم».',
    'الاستراتيجية',
    'تفكير فردي ثم مراجعة ثنائية ومناقشة جماعية.',
    'التهيئة  ·  ٥ دقائق',
    a[3],
    'دور المعلمة  ·  ١٠ دقائق',
    'تقرأ الشاهد وتعرض نموذجًا للتعليل. ' + a[2],
    'دور الطلبة والتمايز  ·  ١٥ دقيقة',
    'تختار كل مجموعة محورًا وتناقش السؤال الملائم لها.',
    ...course.axes.map((x) => x[0] + '\nدعم — ' + x[3] + '\nتطبيق — ' + x[5] + '\nتعمّق — ' + x[7]),
    'التقويم التكويني  ·  ١٠ دقائق',
    poetry?'قارن عدد التفعيلات في الشطر العمودي وعددها في سطرين مختلفين من نموذج الرمل ص ١٣–١٤.\nدرجة لانتظام عددها في الأشطر المتناظرة، ودرجة لإثبات تفاوت العدد مع تكرار فاعلاتن في المثال.':
    last[5] + '\n' + bankFor(course, course.axes.length - 1, 1)[0].criteria,
    'الغلق  ·  ٥ دقائق',
    poetry?'بطاقة خروج · ما الذي ينتظم في أسطر النموذج وما الذي يتفاوت؟ استدلّ بسطرين.': 'يكتب الطالب استنتاجًا عن «' + last[0] + '» ويذكر قرينة تؤيّده.',
    'الواجب المنزلي',
    poetry?'اختر سطرين من نموذج ص ١٣–١٤. عيّن التفعيلة وعدد مرات تكرارها في كل سطر، ثم بيّن لماذا لا يكفي تقسيم النثر بصريًا ليصير شعر تفعيلة.':last[7],
    'تأمّل المعلمة بعد التنفيذ',
    'ما القرينة التي أحسن الطلبة توظيفها؟ ما الذي يحتاج إلى نمذجة أخرى؟',
  ].join('\n')
}
function teacherPrep() {
  const note = work.notes || teacherBase()
  return (
    Learning.plan()+'<h2>تحضير الحصّة</h2><p class="noprint">مسوّدة مقترحة لحصّة من ٤٥ دقيقة. عدّلي التوقيت والأنشطة بحسب الحصّة. تُحفظ التعديلات في المتصفّح.</p>' +
    '<textarea class="noprint" rows="18" aria-label="تحضير الحصة" oninput="work.notes=this.value;document.getElementById(\'printPrep\').textContent=this.value;persist()">' +
    esc(note) +
    '</textarea>' +
    '<div id="printPrep" class="printOnly paper">' +
    esc(note) +
    '</div><div class="actions">' +
    B('طباعة التحضير', 'print()', 'primary') + B('تنزيل تحضيري Word','prepFile(this)') +
    B('إضافة نشاط', 'toolC(8)') +
    B('جدولة الحصّة', 'toolC(9)') +
    B('استعادة المسوّدة', 'teacherReset()') +
    '</div>'
  )
}
function teacherReset() {
  if (confirm('ستحلّ المسوّدة المقترحة محلّ تحضير هذا الدرس. هل تريد المتابعة؟')) {
    work.notes = teacherBase()
    persist()
    renderC()
  }
}
function teacherDay(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
}
function teacherDate(v) {
  return typeof v === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    teacherDay(new Date(v + 'T12:00:00')) === v
    ? v
    : ''
}
function teacherLabel(v) {
  const d = teacherDate(v)
  return d
    ? new Date(d + 'T12:00:00').toLocaleDateString('ar-EG', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : 'دون موعد'
}
function teacherRecords(row) {
  return (profile.lessons[row.id] ??= { notes: '', done: [], sequence: [0, 1, 3, 4, 5], log: [] })
}
function teacherCount(row) {
  return row.axes.filter((a, i) => profile.lessons[row.id]?.done[i] === true).length
}
function teacherMinutes(data) {
  return Number.isInteger(data?.minutes) && data.minutes > 0 && data.minutes <= 360 ? data.minutes : 45
}
function teacherSetDate(index, v) {
  const row = catalog[index]
  teacherRecords(row).date = teacherDate(v)
  if (row === course) {
    teacherUI.anchor = v
    $('#classDate').value = v
  }
  persist()
  teacherCalendar()
}
function teacherScope(scope) {
  teacherUI.range = scope
  teacherUI.search = ''
  teacherCalendar()
}
function teacherCalendar() {
  const root = $('#calendarBayan')
  if (!root) return
  const anchor = teacherDate(teacherUI.anchor) || teacherDate(work.date) || teacherDay(new Date())
  const school = catalog
  const scope = teacherUI.range
  const weekStart = new Date(anchor + 'T12:00:00')
  weekStart.setDate(weekStart.getDate() - weekStart.getDay())
  const dates = Array.from({ length: 7 }, (_, n) => {
    const day = new Date(weekStart)
    day.setDate(day.getDate() + n)
    return teacherDay(day)
  })
  const upcoming = school.filter((r) =>
    scope === 'week'
      ? dates.includes(profile.lessons[r.id]?.date)
      : scope === 'year' || r.book[1] === course.book[1],
  )
  const total = upcoming.reduce((s, r) => s + r.axes.length, 0)
  const completed = upcoming.reduce((s, r) => s + teacherCount(r), 0)
  const booked = upcoming.filter((r) => teacherDate(profile.lessons[r.id]?.date))
  const time = booked.reduce((s, r) => s + teacherMinutes(profile.lessons[r.id]), 0)
  function schedule(row) {
    const date = teacherDate(profile.lessons[row.id]?.date)
    return (
      '<div class="teacherSlot"><div><b>' +
      esc(row.t) +
      '</b><small>' +
      tag(row) +
      ' · ' +
      N(teacherCount(row)) +
      ' من ' +
      N(row.axes.length) +
      ' محاور</small>' +
      '<small>' +
      esc(teacherOutcome(row)) +
      '</small></div><div><input class="noprint" type="date" aria-label="موعد ' +
      esc(row.t) +
      '" value="' +
      date +
      '" onchange="teacherSetDate(' +
      catalog.indexOf(row) +
      ',this.value)"><span class="printOnly">' +
      teacherLabel(date) +
      '</span></div></div>'
    )
  }
  const titlesByScope = { week: 'الأسبوع', semester: semester(course.book), year: 'العام الدراسي' }
  function list() {
    const shown = upcoming.filter((r) => norm(r.t + ' ' + r.cat).includes(norm(teacherUI.search)))
    return scope === 'week'
      ? dates
          .map(
            (d) =>
              '<h3>' +
              teacherLabel(d) +
              '</h3>' +
              (shown
                .filter((r) => profile.lessons[r.id]?.date === d)
                .map(schedule)
                .join('') || '<small>لا حصص مجدولة.</small>'),
          )
          .join('')
      : shown
          .sort((a, b) =>
            (teacherDate(profile.lessons[a.id]?.date) || '9999').localeCompare(
              teacherDate(profile.lessons[b.id]?.date) || '9999',
            ),
          )
          .map(schedule)
          .join('') || '<p>لا دروس مطابقة.</p>'
  }
  root.innerHTML =
    '<h2>تقويم ' +
    titlesByScope[scope] +
    '</h2><div class="actions">' +
    Object.entries(titlesByScope)
      .map(([key, s]) => B(s, "teacherScope('" + key + "')", key === scope ? 'selected' : ''))
      .join('') +
    '</div>' +
    (scope === 'week'
      ? '<label class="noprint">اختر يومًا من الأسبوع <input type="date" value="' +
        anchor +
        '" onchange="teacherUI.anchor=this.value;teacherCalendar()"></label>'
      : '') +
    box(
      'المواعيد ' +
        N(booked.length) +
        ' · الوقت المخطّط ' +
        N(time) +
        ' دقيقة<br>المحاور التي علّمتها المعلمة كمُنجزة ' +
        N(completed) +
        ' من ' +
        N(total) +
        (total
          ? '<progress value="' +
            completed +
            '" max="' +
            total +
            '" aria-label="عدد المحاور المنجزة"></progress>'
          : ''),
    ) +
    '<small>يعرض العام موضوعات الفصلين. يشمل التقويم موعدًا رئيسًا لكل درس. عدّلي مواعيد الدروس من عرض الفصل أو العام.</small>' +
    (scope === 'week'
      ? ''
      : '<label class="noprint">تصفية القائمة <input type="search" id="teacherFind" value="' +
        esc(teacherUI.search) +
        '" placeholder="عنوان أو فرع"></label>') +
    '<div id="teacherList">' +
    list() +
    '</div>'
  if ($('#teacherFind'))
    $('#teacherFind').oninput = (e) => {
      teacherUI.search = e.target.value
      $('#teacherList').innerHTML = list()
    }
}
function teacherPlan() {
  if (teacherUI.lesson !== course.id) {
    teacherUI.anchor = ''
    teacherUI.search = ''
    teacherUI.lesson = course.id
  }
  const privatePages = [7, 9, 10, 11]
  const current = catalog.indexOf(course)
  queueMicrotask(teacherCalendar)
  return (
    '<h2>موعد الحصّة</h2><div class="row"><label>التاريخ <input id="classDate" type="date" value="' +
    teacherDate(work.date) +
    '" onchange="teacherSetDate(' +
    current +
    ',this.value)"></label>' +
    '<label>المدة بالدقائق <input type="number" min="1" max="360" value="' +
    teacherMinutes(work) +
    '" onchange="if(this.value&&this.checkValidity()){work.minutes=+this.value;persist();teacherCalendar()}else this.value=teacherMinutes(work)"></label></div>' +
    '<h3>المحاور المنجزة</h3>' +
    course.axes
      .map(
        (a, k) =>
          '<label><input type="checkbox" ' +
          (work.done[k] ? 'checked' : '') +
          ' onchange="work.done[' +
          k +
          ']=this.checked;persist();teacherCalendar()"> ' +
          esc(a[0]) +
          '</label>',
      )
      .join('') +
    '<div class="teacherSection"><h2>مسار الحصة</h2>' +
    work.sequence
      .map(
        (k, j) =>
          '<div class="row">' +
          N(j + 1) +
          ' · ' +
          names[k] +
          (privatePages.includes(k) ? ' (خاصّ بالمعلمة)' : '') +
          '<div class="actions push">' +
          (j ? B('تقديم ' + names[k], 'swapC(' + j + ')') : '') +
          (work.sequence.length > 1
            ? B('إزالة ' + names[k], 'work.sequence.splice(' + j + ',1);persist();renderC()')
            : '') +
          '</div></div>',
      )
      .join('') +
    '<div class="actions">' +
    names
      .map((s, j) =>
        !privatePages.includes(j) && !work.sequence.includes(j)
          ? B('+ ' + s, 'work.sequence.push(' + j + ');persist();renderC()')
          : '',
      )
      .join('') +
    B('ابدأ الحصة', 'startSession()', 'primary') +
    B('طباعة الخطة', 'print()') +
    '</div></div><section id="calendarBayan" class="teacherSection"></section>'
  )
}
const teacherErrors = ['غير مُصنّف', 'فهم المطلوب', 'اختيار الشاهد', 'التعليل', 'ضبط اللغة', 'صياغة الجواب']
const teacherMethods = [
  'ارجع إلى ما يطلبه السؤال قبل تصحيح الجواب.',
  'عيّن المطلوب وأعد صياغته بعبارتك.',
  'حدّد الموضع الذي يثبت رأيك واستبعد التفصيل البعيد.',
  'اربط رأيك بالشاهد بجملة تبدأ بعبارة «لأنّ».',
  'اقرأ الكلمة في تركيبها واضبطها ثم فسّر الضبط.',
  'صغ إجابتك في جملتين متتابعتين واحذف الزيادة.',
]
function teacherError(entry) {
  return within(entry.error, teacherErrors.length) ? entry.error : 0
}
function teacherQuestion(entry) {
  return practiceBank(course, entry.group, entry.tier).find((q) => q.id === entry.questionId)
}
function teacherChart(label, rows) {
  if (!rows.length) return ''
  const sum = rows.reduce((v, r) => v + r.k, 0)
  return (
    '<div class="teacherBar"><b>' +
    esc(label) +
    '</b><small>' +
    N(sum) +
    ' من ' +
    N(rows.length * 2) +
    ' · عدد المحاولات ' +
    N(rows.length) +
    '</small><progress aria-label="' +
    esc(label) +
    '" value="' +
    sum +
    '" max="' +
    rows.length * 2 +
    '"></progress></div>'
  )
}
function teacherDelta(entry) {
  const same = work.log.filter(
    (r) =>
      !r.archived && !r.excluded &&
      r.who === entry.who &&
      r.questionId === entry.questionId &&
      r.group === entry.group &&
      r.tier === entry.tier,
  )
  const i = same.indexOf(entry)
  if (i <= 0 || !teacherQuestion(entry)) return ''
  const diff = entry.k - same[i - 1].k
  return (
    '<small>المحاولة السابقة للسؤال نفسه ' +
    N(same[i - 1].k) +
    ' من ٢ · ' +
    (!diff ? 'لم تتغيّر الدرجة' : (diff > 0 ? 'ارتفعت بمقدار ' : 'انخفضت بمقدار ') + N(Math.abs(diff))) +
    '</small>'
  )
}
function entryLabel(r,i){
  const stamp=Date.parse(r.date)
  return 'المحاولة '+N(i+1)+' · '+(r.who||'طالب')+' · '+N(r.k)+' من ٢ · '+
    (Number.isFinite(stamp)?new Date(stamp).toLocaleString('ar-EG'):'لا وقت موثّق')+
    ' · '+(teacherQuestion(r)?.q || 'صيغة سابقة للسؤال')
}
function reviewEntry(i){
  const record=work.log[i]
  if(classroom || tabNo!==10 || !record || record.archived)return
  const restore=!!record.excluded
  const owner=work
  modal('<h2>'+(restore?'استعادة المحاولة':'استبعاد محاولة واحدة')+'</h2><p>'+esc(course.t)+'</p>'+
    box(esc(entryLabel(record,i)))+
    '<p>يتغيّر احتساب هذه المحاولة فقط. يبقى السجل محفوظًا ويمكن عكس القرار.</p>'+
    '<div class="actions">'+B('إلغاء','closePop()')+'<button id="confirmEntry">'+(restore?'تأكيد الاستعادة':'تأكيد الاستبعاد')+'</button></div>')
  const commit=$('#confirmEntry')
  commit.addEventListener('click',()=>{
    if(classroom || tabNo!==10 || work!==owner || work.log[i]!==record || !commit.isConnected ||
      !$('dialog').open || !!record.excluded!==restore)return
    if(restore)delete record.excluded
    else record.excluded=true
    closePop()
    try {writeRecord(mem,profile)}
    catch{
      if(restore)record.excluded=true
      else delete record.excluded
      modal('لم يتغيّر السجلّ. تعذّر الحفظ المحلي.');return
    }
    teacherUI.picked=null;renderC()
  },{once:true})
}
function teacherReport() {
  const active = work.log.filter((r) => !r.archived && !r.excluded)
  const history = work.log.filter((r) => r.archived)
  const codes = [...new Set(active.map((r) => r.who || 'طالب'))]
  if (!codes.includes(teacherUI.who)) teacherUI.who = ''
  const selected = active.filter((r) => !teacherUI.who || (r.who || 'طالب') === teacherUI.who)
  const excluded=work.log.filter(r=>r.excluded&&!r.archived)
  const archived =
    (excluded.length?'<div class="noprint">'+D('محاولات مستبعدة · '+N(excluded.length),
       excluded.map(r=>'<p>'+esc(entryLabel(r,work.log.indexOf(r)))+'</p>'+B('استعادة المحاولة','reviewEntry('+work.log.indexOf(r)+')')).join(''))+'</div>':'')+
    (work.previousDone?.some(Boolean)
      ? D(
          'إنجازات النسخة السابقة',
          work.previousDone
            .map((v, j) =>
              v ? '<p>' + esc(earlierAxes[course.id]?.[j]?.slice(0, 2).join(' • ')) + '</p>' : '',
            )
            .join(''),
        )
      : '') +
    (history.length
      ? D(
          'أرشيف المنهج السابق · ' + N(history.length),
          '<p>المحاور التي تغيّرت حدودها مستبعدة من الحساب.</p>' +
            history
              .map((r) => '<p>' + esc(r.who) + ' · ' + esc(r.legacyTitle) + ' · ' + N(r.k) + ' من ٢</p>')
              .join(''),
        )
      : '')
  if (!active.length)
    return box('لا توجد تقديرات للمحاور الحالية بعد.') + B('بدء التقويم', 'toolC(5)', 'primary') + archived
  const failures = selected.filter((r) => r.k < 2)
  const questions = [...new Set(selected.map((r) => r.questionId).filter(Boolean))]
  const difficulty = questions
    .map((id) => selected.filter((r) => r.questionId === id))
    .filter((rows) => teacherQuestion(rows[0]))
  return (
    '<h2>التقديرات المسجّلة</h2><label class="noprint">نطاق التقرير <select onchange="teacherUI.who=this.value;renderC()"><option value="">كل الرموز</option>' +
    codes
      .map((v) => '<option ' + (teacherUI.who === v ? 'selected' : '') + '>' + esc(v) + '</option>')
      .join('') +
    '</select></label>' +
    '<p>' +
    esc(teacherUI.who || 'جميع الرموز') +
    ' · مجموع الدرجات المسجّلة، بما فيها الإعادات.</p>' +
    teacherChart('الدرس', selected) +
    '<h3>الأداء حسب المحور</h3>' +
    course.axes
      .map((a, j) =>
        teacherChart(
          a[0],
          selected.filter((r) => r.group === j),
        ),
      )
      .join('') +
    '<h3>مستويات التدريب</h3>' +
    levels
      .map((v, j) =>
        teacherChart(
          v,
          selected.filter((r) => r.tier === j),
        ),
      )
      .join('') +
    (difficulty.length
      ? D(
          'أداء الأسئلة ونواتجها',
          difficulty
            .map((rows) => {
              const q = teacherQuestion(rows[0])
              return teacherChart(q.objective, rows) + '<small>' + esc(q.q) + '</small>'
            })
            .join(''),
        )
      : '') +
    '<h3>مواضع الخطأ حسب تصنيف المعلمة</h3>' +
    (failures.length
      ? teacherErrors
          .map((v, i) => {
            const count = failures.filter((r) => teacherError(r) === i).length
            return count ? '<p>' + v + ' · ' + N(count) + '</p>' : ''
          })
          .join('')
      : '<p>كل الدرجات المسجّلة كاملة.</p>') +
    '<h3>السجل من الأحدث</h3>' +
    selected
      .slice()
      .reverse()
      .map((r) => {
        const i = work.log.indexOf(r)
        return (
          '<div class="module"><b>' +
          esc(r.who || 'طالب') +
          ' · ' +
          esc(course.axes[r.group][0]) +
          '</b> · ' +
          N(r.k) +
          ' من ٢' +
          '<small>' +
          esc(r.phase || 'تدريب') +
          ' · ' +
          levels[r.tier] +
          (typeof r.date === 'string' && Number.isFinite(Date.parse(r.date))
            ? ' · ' + new Date(r.date).toLocaleDateString('ar-EG')
            : '') +
          '</small>' +
          '<p>'+esc((teacherQuestion(r)?.q || 'محاولة سابقة بلا سؤال مطابق'))+'</p>'+
          (r.k===1 && teacherQuestion(r)?.partial===false ? '<p>درجة جزئية سابقة لا يتيحها السلم الحالي. راجعي المحاولة قبل اعتمادها.</p>' : '')+
          teacherDelta(r) +
          (r.k < 2
            ? '<label>نوع الخطأ <select onchange="work.log[' +
              i +
              '].error=this.selectedIndex;persist();renderC()">' +
              teacherErrors
                .map(
                  (name, k) =>
                    '<option ' + (teacherError(r) === k ? 'selected' : '') + '>' + name + '</option>',
                )
                .join('') +
              '</select></label>'
            : '') +
          B('توصية', 'teacherPick(' + i + ')') + B('استبعاد من الحساب', 'reviewEntry('+i+')') +
          '</div>'
        )
      })
      .join('') +
    B('طباعة التقرير', 'print()', 'primary') +
    (!teacherUI.who ? archived : '')
  )
}
function teacherPick(i) {
  teacherUI.picked = work.log[i]
  toolC(11)
}
function teacherRetry(i) {
  const r = work.log[i]
  group = r.group
  tier = r.tier
  work.who = r.who || 'طالب'
  teacherUI.picked = null
  Learning.backToPractice(group,tier,Math.max(0,bankFor(course,group,tier).findIndex(x=>x.id===r.questionId)))
}
function nextMethod(r,q){
  if(teacherError(r)!==1 || !q)return teacherMethods[teacherError(r)]
  const prompt=norm(q.q).trim()
  if(/^(?:من|ما|بم|بما|ماذا|كيف|لماذا|لم|هل|كم|متى|اي|اين|الى من|في اي|على ماذا|علام|مم)(?:\s|ّ|[؟،])/.test(prompt)){
    if(q.id==='f2-146/0/0/0')return 'حدّد ما تسأل عنه «مَن». هل تبحث عن الشخص المخاطَب أم عن الأداة التي تنبّهه؟ أعد السؤال بعبارتك.'
    return 'حدّد أداة الاستفهام وما تطلبه، ثم أعد السؤال بعبارتك وعيّن نوع الجواب المنتظر.'
  }
  return 'حدّد المطلوب في السؤال ثم صُغْه بعبارتك قبل الإجابة.'
}
function practiceForAttempt(r,q,set) {
  if(r.k<2 && q?.id==='f2-146/0/0/0')return {
    objective:'التمييز بين أداة النداء والمنادى',
    q:'في «يا مريمُ، انتبهي» ما أداة النداء؟ ومَن المنادى؟',
    hint:'افصل الكلمة التي تنبّه السامع عن اسم الشخص المخاطَب.',
    a:'«يا» أداة النداء، و«مريمُ» المنادى.',
    criteria:'درجة لتعيين الأداة ودرجة لتعيين المنادى.'
  }
  return set.find(x=>x.id!==r.questionId&&!x.options)||set[1]
}
function teacherDevelop() {
  const active = work.log.filter((r) => !r.archived && !r.excluded)
  const r = active.includes(teacherUI.picked) ? teacherUI.picked : active.at(-1)
  if (!r)
    return (
      box('لم يسجَّل تقدير حالي. اختر نشاطًا استكشافيًّا ثم سجّل التقدير لبناء خطة.') +
      groupsC() +
      levelsC() +
      pair(A(), tier) +
      B('بدء التقويم', 'toolC(5)', 'primary')
    )
  const recommended = Math.min(2, Math.max(0, r.tier + r.k - 1))
  const q = teacherQuestion(r)
  const a = course.axes[r.group]
  const set = bankFor(course, r.group, recommended)
  const activity = practiceForAttempt(r,q,set)
  return (
    '<h2>' +
    ['دعم موجّه', 'تثبيت الفهم', 'توسيع المهارة'][r.k] +
    '</h2>' +
    box(
      esc(r.who) + ' · ' + esc(a[0]) + ' · ' + levels[r.tier] + ' · ' + N(r.k) + ' من ٢' + teacherDelta(r),
    ) +
    (q ? '<p>' + esc(q.q) + '</p>' + D('معيار التصحيح', esc(q.criteria)) : '') +
    '<h3>الخطوة التالية</h3><p>' +
    (r.k < 2 ? nextMethod(r,q) : 'طبّق ما تعلّمته في سياق جديد ثم علّل اختيارك.') +
    '</p>' +
    box(esc(a[1])) +
    D('تذكّر الشرح', esc(a[2])) +
    '<h3>' +
    levels[recommended] +
    ' · ' +
    esc(activity.objective) +
    '</h3><p>' +
    esc(activity.q) +
    '</p>' +
    bankPassage(activity) +
    (activity.options
      ? '<ol>' + activity.options.map((v) => '<li>' + esc(v) + '</li>').join('') + '</ol>'
      : '') +
    D('تلميح', esc(activity.hint)) +
    D('إجابة مقترحة', bankAnswer(activity)) +
    '<div class="actions">' +
    B(
      q ? 'إعادة تقييم السؤال نفسه' : 'تقييم المحور',
      'teacherRetry(' + work.log.indexOf(r) + ')',
      'primary',
    ) +
    B('اختيار محاولة أخرى', 'teacherUI.picked=null;toolC(10)') +
    B('طباعة الخطة', 'print()') +
    '</div>'
  )
}

;
// ---- motion.js ----
/* Read the three focus terms as an interpretive path, not as word timings. */
const BayanMotion = (() => {
  const motifs = {
    'm1-12': 'الكوفة|السماوة|حلب',
    'm1-22': 'الموروث|صوت الشاعر|الحكمة',
    'm1-24': 'الحاجة|الإعجاب|الذيوع',
    'm1-28': 'قرطبة|المجالس|الشعر والنثر',
    'm1-32': 'بهجة|حنين|وفاء',
    'm1-38': 'المكان|الصورة|العاطفة',
    'm1-42': 'الراوي|البطل|الحيلة',
    'm1-47': 'المجلس|المفاضلة|الانكشاف',
    'm1-55': 'دخول|خطاب|مفارقة',
    'm1-63': 'الإسناد|التخييل|السرد',
    'm1-65': 'المجلس|الحكاية|الفنّ',
    'm1-72': 'معرفة|روافد|تفاعل',
    'm1-76': 'تنوّع|خشية|عمل',
    'm1-81': 'خبر|تمحيص|حكم',
    'm1-86': 'ملاحظة|نقد|استقلال',
    'm1-89': 'معلوم|استدلال|مجهول',
    'm1-91': 'معنى|مدخل|سياق',
    'm1-100': 'طمع|زمن|حساب',
    'm1-104': 'تجربة|زهد|موعظة',
    'm1-107': 'صوت|صورة|أثر',
    'm1-115': 'الوطن|الحنين|الدعاء',
    'm1-120': 'حضور|غياب|غربة',
    'm1-122': 'لقاء|ذاكرة|وداع',
    'm1-124': 'المرأة|الأسرة|المجتمع',
    'm1-126': 'عودة|حوار|صدام',
    'm1-129': 'مسؤولية|مبادرة|عمل',
    'm1-132': 'أداء|هوية|توثيق',
    'm1-138': 'مطلوب|مسوّدة|تنقيح',
    'm1-143': 'قراءة|اختزال|مراجعة',
    'm1-146': 'رأي|حجّة|خلاصة',
    'm1-150': 'سؤال|شهادات|تحقيق',
    'm1-153': 'نبرة|وقفة|إشارة',
    'm1-159': 'فكرة|توسيع|مثال',
    'm1-161': 'تمهيد|تحليل|تركيب',
    'm2-12': 'سطر|تفعيلة|إيقاع',
    'm2-16': 'العينان|العراق|الغد',
    'm2-24': 'الشاطئ|الميناء|الذاكرة',
    'm2-30': 'الصديق|المطر|القصيدة',
    'm2-34': 'الصوت|التميّز|الجِدّة',
    'm2-38': 'شخصية|صراع|موقف',
    'm2-43': 'الزمن|القرينة|الخوف',
    'm2-49': 'فكرة|حوار|صراع',
    'm2-52': 'الكاتب|الراوي|الشخصية',
    'm2-55': 'الأب|الطالب|الأبوان',
    'm2-60': 'الزاد|الطريق|المواجهة',
    'm2-66': 'تجربة|إرادة|قدوة',
    'm2-68': 'رحلة|شهرة|أسطورة',
    'm2-72': 'شخصية|حدث|بيئة',
    'm2-76': 'نداء|إنكار|فقد',
    'm2-82': 'الجوع|الورقة|الخسارة',
    'm2-88': 'دافع|مادّة|حكاية',
    'm2-91': 'إيجاز|تكثيف|إيحاء',
    'm2-96': 'لغة|ثقافة|معنى',
    'm2-100': 'رحلة|عاصفة|لقاء',
    'm2-108': 'رحلة|ثقافة|الآخر',
    'm2-114': 'اختلاف|تفاهم|مسؤولية',
    'm2-117': 'شجرة|لُبان|تجارة',
    'm2-121': 'وقت|نشاط|أثر',
    'm2-124': 'سينما|ربح|اختيار',
    'm2-130': 'سؤال|مصادر|نتائج',
    'm2-132': 'إعداد|لقاء|تحرير',
    'm2-136': 'شخصية|حدث|خاتمة',
    'm2-138': 'قضيّة|دليل|نتيجة',
    'm2-140': 'رأي|ردّ|مناقشة',
    'm2-142': 'هدف|وقت|خطّة',
    'm2-144': 'اجتماع|قرار|محضر',
    'm2-146': 'دعوى|حجّة|برهان',
    'f1-14': 'ما|أجملَ|الأرضَ!',
    'f1-23': 'موقف|حثّ|تحذير',
    'f1-33': 'نِعْمَ|الخُلُقُ|الصِّدْقُ',
    'f1-41': 'نحنُ|العربَ|نُكْرِمُ الضيفَ',
    'f1-48': 'فَرِحَ|تضعيف الراء|فَرَّحَ',
    'f1-53': 'جَمَعَ|اِفْتَعَلَ|اِجْتَمَعَ',
    'f1-57': 'غَفَرَ|اِسْتَفْعَلَ|اِسْتَغْفَرَ',
    'f1-66': 'مخاطَب|مقام|عبارة',
    'f1-68': 'نظم|مسائل|تبويب',
    'f1-70': 'العِلْمُ|نافِعٌ|حُكْمٌ',
    'f1-77': 'ترتيب|تقديم|أثر',
    'f1-86': 'عبارة|احتمال الصدق|تصنيف',
    'f1-93': 'حال السامع|توكيد|غرض',
    'f1-106': 'رَقَّ|رَقْقَ|فَكُّ الشدّة',
    'f1-110': 'مُفَاعَلَتُنْ|مُفَاعَلَتُنْ|فَعُولُنْ',
    'f1-115': 'فَاعِلَاتُنْ|فَاعِلَاتُنْ|فَاعِلَاتُنْ',
    'f2-124': 'حَضَرَ القومُ|إلّا|واحدًا',
    'f2-134': 'أَشِعْرًا|قرأتَ|أم نثرًا؟',
    'f2-146': 'يا|خالدُ|أَقْبِلْ',
    'f2-155': 'واللهِ|لَأَحْفَظَنَّ|العهدَ',
    'f2-165': 'إنْ|تجتهدْ|تنجحْ',
    'f2-176': 'صَبَرَ|اِفْتَعَلَ|اِصْطَبَرَ',
    'f2-181': 'يَقُولُ|جَزْمٌ|لَمْ يَقُلْ',
    'f2-188': 'مَدَدَ|إدغام|مَدَّ',
    'f2-198': 'صيغة|طلب|سياق',
    'f2-200': 'اكتبْ|فعل وكفّ|لا تكتبْ',
    'f2-212': 'سؤال|مقام|غرض',
    'f2-223': 'نداء|مخاطَب|دلالة',
    'f2-232': 'صورة|سياق|معنى',
    'f2-236': 'لغة|إيقاع|معجم',
    'f2-239': 'مُسْتَفْعِلُنْ|مُسْتَفْعِلُنْ|مُسْتَفْعِلُنْ',
    'f2-246': 'مَفَاعِيلُنْ|مَفَاعِيلُنْ|مجزوء الهزج',
    'f2-251': 'إيجاز|تفصيل|إقناع',
  }
  const roles = {
    'f1-14': 'مبتدأ|فعل التعجّب|مفعول به',
    'f1-33': 'فعل مدح|فاعل|مخصوص بالمدح',
    'f1-41': 'ضمير|اسم مختصّ|جملة الخبر',
    'f1-48': 'مجرّد|زيادة|مزيد',
    'f1-53': 'مجرّد|وزن المزيد|مزيد',
    'f1-57': 'مجرّد|وزن المزيد|مزيد',
    'f1-70': 'مسند إليه|مسند|نتيجة الإسناد',
    'f1-110': 'الحشو|الحشو|العَروض',
    'f1-115': 'الحشو|الحشو|العَروض النظريّة',
    'f2-124': 'جملة تامّة|أداة استثناء|مستثنى',
    'f2-134': 'الهمزة والأول|فعل وفاعل|أم والمعادِل',
    'f2-146': 'حرف نداء|منادى|أمر',
    'f2-155': 'القَسَم|توكيد الفعل|مفعول به',
    'f2-165': 'أداة جازمة|فعل الشرط|جواب الشرط',
    'f2-176': 'مجرّد|وزن المزيد|بعد الإبدال',
    'f2-181': 'مضارع مرفوع|عملية نحويّة|حذف الواو',
    'f2-188': 'قبل الإدغام|دمج المثلين|بعد الإدغام',
    'f2-200': 'أمر|وجه المقارنة|نهي',
    'f2-239': 'الحشو|الحشو|العَروض',
    'f2-246': 'الحشو|العَروض|نوع الشطر',
    'm2-16': 'المطلع|صوت الجماعة|الخاتمة',
    'm1-115': 'الحكمة|الشوق|الخاتمة',
    'm1-32': 'صورة المكان|الذكرى|حفظ العهد',
    'm2-24': 'الحسّ|الناس|مقاومة النسيان',
    'm1-122': 'الحاضر|الماضي|الفراق',
  }
  const headings = {
    النحو: 'تأمّل التركيب',
    الصرف: 'مسار الصيغة',
    البلاغة: 'من العبارة إلى المعنى',
    التعبير: 'خُطوات الكتابة والأداء',
    المطالعة: 'مفاتيح القراءة',
  }
  const special = {
    'f1-110': 'شطر الوافر التام',
    'f1-115': 'شطر الرمل في أصل الدائرة',
    'f2-239': 'شطر الرجز التام',
    'f2-246': 'صورتُه المستعملة في الشطر',
  }
  // Authored in axis order, linked to the lesson reference and explanation.
  // Encoded as kind|text~role~syllable lengths (1 short, 2 long). See tests/motion.cjs.
  const panels = {
    'm1-12': [
      'flow|السماوة~اكتساب اللغة|مجلس الأمير~إعجاب واعتزاز|أمل الولاية~خيبة',
      'join|يا أعدل الناس~ثناء|إلّا في معاملتي~استثناء|عتاب الممدوح~دفاع عن الحقّ',
    ],
    'm1-22': [
      'flow|الموروث|تجربة الشاعر|حكمة يتشاركها القرّاء',
      'branch|بناء القصيدة|الوزن~يمكن حفظه|مدخل الغرض~يمكن تجديده',
    ],
    'm1-24': [
      'join|قوّة النفس~أحمد أمين|صدى الحكمة~شكيب أرسلان|إعجاب القارئ~التقاء التفسيرين',
      'flow|توقّع مألوف|مفاجأة في البيت|تجدّد التأويل',
    ],
    'm1-28': [
      'flow|قرطبة~العاصمة|عصر الطوائف~تعدّد المراكز|إشبيلية وغرناطة~مثالان',
      'branch|الموشّح|إيقاع وقافية~تجديد|غزل~غرض مألوف',
      'branch|كتابة الرسائل|سجع|كتابة مرسلة',
    ],
    'm1-32': [
      'join|النسيم~رِقّة المشفِق|الماء الفضّي~ابتسامة الروض|الشوق~وجدان الشاعر',
      'flow|قطرات الندى|دموع الزهر|اشتداد الحنين',
      'join|سلوتم~المخاطَبون|بقينا عشّاقًا~صوت المحبّ|اختلال التنافس~في الوفاء',
    ],
    'm1-38': ['flow|بستان|عيون الزهر|لوعة المحبّ'],
    'm1-42': [
      'list|عيسى بن هشام~الراوي|أبو الفتح~البطل|كسب الرزق~غاية الحيلة',
      'branch|المقامة|صنعة المنثور~إيقاع السجع|صورة المجتمع~حيلة الاستجداء',
    ],
    'm1-47': [
      'flow|إصغاء الشاب|حُكم الراوي|ظهور الناقد',
      'branch|معيار المفاضلة|رِقّة جرير~النسيب|جزالة الفرزدق~الفخر',
      'flow|رَجَز الاستعطاف|عطاء القوم|كشف التناقض',
    ],
    'm1-55': [
      'flow|رَكْب مسافر|شوارع صحار|حلقة الشيخ',
      'flow|وصيّة للابن|شكوى للجماعة|استمالة بالشعر',
      'flow|هبة الراوي|ابتسامة التعارف|رحيل خفيّ',
    ],
    'm1-63': [
      'flow|صيغة التحديث|حكاية متخيّلة|إيهام بالواقع',
      'join|تكرار الأبطال|طغيان الصنعة|محدودية التجديد~رأي مرتاض',
    ],
    'm1-65': [
      'flow|موضع الاجتماع|الجماعة|الكلام الملقى',
      'list|هلال~الراوي|أبو الهيثم~صاحب الحيلة|المدينة~إطار الحكاية',
    ],
    'm1-72': [
      'flow|علوم يونانية|ترجمة وشرح|تأليف في العلوم',
      'branch|روافد المعرفة|فارسيّ~ابن المقفّع|هنديّ~كُتب وتجارة',
    ],
    'm1-76': [
      'flow|تنوع الألوان|التأمّل والعلم|الخشية',
      'list|تلاوة الكتاب|إقامة الصلاة|الإنفاق',
      'branch|مقابلة المصيرين|حمد~زوال الحزن|استغاثة~طلب الرجوع',
    ],
    'm1-81': [
      'flow|خبر الأُرْوِيّة|رأي مخالف|توقّف عن الجزم',
      'branch|قيمة الموقف|شكّ~عند الفحص|يقين~مع الدليل',
    ],
    'm1-86': [
      'flow|عرض الرأي|وجه الاعتراض|موازنة الأدلّة',
      'flow|ملاحظات جزئيّة|تمحيص|حكم عامّ',
    ],
    'm1-89': [
      'flow|معلوم|اعتبار وقياس|معرفة المجهول',
      'list|برهان|جدل|خطابة',
    ],
    'm1-91': ['write|حدِّد المعنى|تتبّع المدخل|طابِق السورة والآية'],
    'm1-100': [
      'flow|سؤال العتاب|قيمة القناعة|حتميّة الموت',
      'join|مال جُمِع|قبر بلا مال|عبرة من المصير',
      'join|زرع~صورة العمل|حصاد~صورة الجزاء|غدًا~يوم الحساب',
      'flow|اجتماع|اتّباع الأهواء|تفرّق',
      'list|فناء النعيم|الدعوة إلى التقوى|تجاور الترف والحرمان',
    ],
    'm1-104': [
      'flow|ندم عابر|اعتراف بالذنب|أمل في العفو',
      'list|تذكّر الموت|موازنة الدارين|محاسبة النفس',
    ],
    'm1-107': ['flow|سهل ووعر|تفاوت سطح الأرض|اختلاف العقول'],
    'm1-115': [
      'join|حياة الجسد|فقد بهجة العيش|مفارقة الغربة',
      'join|عسى~رجاء|هيهات~بُعْد|لقاء متخيَّل~في النوم',
      'flow|سؤال السفن|رجوع بلوعة|تمنّي رسالة',
      'list|المطر~دمع المشتاق|التربة~مِسك|الحصى~جواهر',
      'list|الندب~لوعة|التأبين~مناقب|العزاء~تأمّل',
    ],
    'm1-120': [
      'join|إن نطق|إن سكت|قَسوة الحكم',
      'join|حضور الجسد|غياب الأثر|مفارقة الحضور',
    ],
    'm1-122': [
      'flow|لقاء الدليلة|حديث الموطن|ملامح دمشق',
      'flow|ياسمينة القصر|بيت الطفولة|راية الأمويين',
      'flow|دهشة الطفل|خلاف الذاكرة|صمت الوداع',
    ],
    'm1-124': [
      'flow|المرأة~العماد|الأسرة~البناء|المجتمع~غاية الإصلاح',
      'join|إعداد المرأة|إتاحة الفرص|مشاركة فعليّة',
    ],
    'm1-126': [
      'flow|سؤال عن العينين|اقتراب الزجاجة|فزع الطبيب',
      'flow|عادة موروثة|اتهام قاسٍ|تعثّر الإقناع',
    ],
    'm1-129': [
      'flow|وعي|فعل حاضر|مستقبل يُصنع',
      'join|الدولة~أسباب العمل|المواطن~الجهد|صناعة المستقبل',
    ],
    'm1-132': [
      'join|تاريخ عُمان~قديم|عمر الفنّ~غير محسوم|حاجة إلى دليل~يخصّ الفنّ',
      'list|العمل البحري|استقبال العائدين|المهارة بالسيف',
    ],
    'm1-138': [
      'branch|فعل التكليف|اسردْ~رتّب الأحداث|ناقشْ~رتّب الحجج',
      'write|مهّد للقضيّة|اربط الفقرات|لخّص وراجع',
    ],
    'm1-143': [
      'write|سمِّ الفقرات|اجمع الأفكار|افحص بقاء المعنى',
      'join|استيعاب التراث|إضافة الشاعر|خلاصة مترابطة',
    ],
    'm1-146': [
      'flow|إنصاف المرأة|صلاح الأسرة|إصلاح المجتمع',
      'write|عيّن العائق والحلّ|احذف التكرار|راجِع حُجّة الكاتب',
    ],
    'm1-150': [
      'write|حدِّد سؤال التحقيق|استأذِن أصحاب الشهادات|صنِّف الأنشطة',
      'write|اختر المدخل|اعرض البيانات|راجع العنوان',
    ],
    'm1-153': [
      'write|قسِّم المعاني|عيّن الوقفات|نوِّع النبرة',
      'flow|استغراب ليلى|وقفة|جواب قيس',
    ],
    'm1-159': ['branch|القناعة|كبح الشهوات|عذر للكسل'],
    'm1-161': [
      'write|قدِّم النصّ|صِل الشاهد بأثره|اجمع النتائج',
      'join|غرناطة الحاضرة|الأندلس المستعادة|تمزّق الشاعر',
    ],
    'm2-12': [
      'join|تفعيلة واحدة~سطر قصير|أربع تفعيلات~سطر أطول|انتظام الوزن~مع تفاوت الأسطر',
      'flow|نهر دجلة|عناق المدينة|قُبَل طينية',
      'branch|العلاقة بين الألفاظ|قرائن للتأويل~غموض منتج|ضياع الرابط~تعمية',
    ],
    'm2-16': [
      'flow|العينان|غابتا نخيل|خصب وبكاء',
      'join|وعد معلَن|تهامس خافت|حزن الطفل',
      'flow|نشيج الوحيد|أنين العراق|إنشاد المهاجرين',
      'flow|دمع ودم|أجنّة الزهر|ابتسام الغد',
      'join|اخضرار الكروم|أجنّة الزهر|رمز الخصب~تأويل محتمل',
    ],
    'm2-24': [
      'flow|الشاطئ|قلب ينبض|عودة الطفولة',
      'flow|الإصغاء للميناء|تكرار «كم»|صور العابرين',
      'flow|القلاع|مخيّلة الطفل|ارتجافة عصفور',
    ],
    'm2-30': [
      'flow|طرق الجدار|الخروج في المطر|قراءة على الساحل',
      'branch|الشعر والواقع|نقل الواقع|تغييره بالمخيّلة',
    ],
    'm2-34': [
      'join|سرور~دلالة الاسم|كوابيس~تجربة الشاعر|مفارقة~قراءة حدّاد',
      'flow|تجديد|اتباع نموذج واحد|قيد جديد',
    ],
    'm2-38': [
      'flow|التردّد|مدّ اليد نحو الباب|التراجع',
      'flow|النقّاش~اقتباس|جورج أبيض~دراسة الأصول|الحكيم~قضايا مجرّدة',
      'join|مأساة~فجيعة|ملهاة~فكاهة|اجتماع النبرتين~مسافر ليل',
    ],
    'm2-43': [
      'join|طول اللحية~مشلينيا|طول الأظافر~يمليخا|مرور الزمن~قرينتان',
      'flow|خوف الفتية|ضوء المشاعل|فرار القادمين',
    ],
    'm2-49': ['flow|الزمن المجرّد|موت الابن شيخًا|خسارة مرنوش'],
    'm2-52': [
      'list|المؤلّف|الراوي|الشخصية المحورية',
      'branch|معيار النشأة|استعادة الحياة~قديم|استقرار الجنس~حديث',
    ],
    'm2-55': [
      'join|رغبة الطفلة~التشبّه بالأب|حرص الأب~تجنيبها الألم|مفارقة~في الحوار',
      'flow|ثياب بالية|خُطى واثقة|إصغاء بشغف',
      'flow|معاناة الصبيّ|حكايات الرغد|الرفق بالأبوين',
    ],
    'm2-60': [
      'branch|تقسيم المؤونة|نصيب ستة أيام~الحاجة العاجلة|الباقي~احتياط الطريق',
      'flow|تحذير الحمّالين|استهانة الراوي|شهادة عمر',
      'flow|ضيافة|هجوم مباغت|تفسير اللقب',
    ],
    'm2-66': ['flow|القرية|الجامعة|تجربة تُروى'],
    'm2-68': ['join|حاجة إلى أدلّاء~العامل التاريخيّ|نزعة القيادة~العامل الشخصيّ|شهرة تيبوتيب'],
    'm2-72': [
      'list|حبكة|شخصيّة|جوّ خاصّ',
      'list|الجسم~المظهر|المجتمع~العلاقات|النفس~الدوافع',
    ],
    'm2-76': [
      'flow|سكون البستان|نداء محمّد|ادّعاء الأخوّة',
      'flow|تفاصيل الهويّة|سخرية الرجل|غلبة القوّة',
      'flow|حياة جديدة|حنين إلى الكتب|فقد القراءة',
    ],
    'm2-82': [
      'flow|أسرة بلا عمل|البحث في السوق|طعام الغد',
      'flow|مال تحت الحذاء|تَرْك السلّة|مطاردة متخيّلة',
      'flow|التشبّث بالنقود|حادث العربة|حزن على المال',
    ],
    'm2-88': [
      'flow|فكرة سابقة|محاولة الكتابة|اكتشاف جديد',
      'flow|تفاصيل من الواقع|اختيار وربط|عالم مقنع',
    ],
    'm2-91': [
      'join|أغنام متخيَّلة|عسل حقيقيّ|مفارقة الحَكَم',
      'flow|كلمات قليلة|وصل الإشارات|اكتشاف المفارقة',
    ],
    'm2-96': [
      'join|تركيب العبارة~بكّار|خطر النقل الحرفيّ~دودو|حفظ الإيحاء~مهمّة المترجم',
      'branch|اختيار الترجمة|توافر المترجمين~اللغة|تشابه القضايا~النصّ',
    ],
    'm2-100': [
      'flow|تمايل الإبل|إحساس متّصل|زمن سائل',
      'flow|وهم البحر|عاصفة رمليّة|سكينة النار',
      'list|صلاة الرفاق|لقاء القافلة|رعاية الإبل',
    ],
    'm2-108': [
      'flow|السفر|القهوة والتمر|صورة الكرم',
      'branch|صوتان|الرحّالة~أُلفة الميناء|كاتب السيرة~تفسير الموقف',
    ],
    'm2-114': [
      'flow|اتصال|حوار متكافئ|تعاون',
      'flow|خطر التجارب الذرّيّة|مصير مشترك|مسؤوليّة مشتركة',
    ],
    'm2-117': [
      'flow|ظفار|قوافل اللُّبان|السفن والأسواق',
      'flow|تجريح الشجرة|جمع اللُّبان|صناعة العطور',
    ],
    'm2-121': [
      'branch|مشاركة الشابّ|الأسرة~اختيار رحلة|المدرسة~استكشاف ميوله',
      'write|عيّن الحاجة|اقترح نشاطًا|حدّد دليل النجاح',
    ],
    'm2-124': [
      'flow|تحكّم المنتج|طلب الربح|خطر استثارة الفضول',
      'branch|نقد التلقّي السلبيّ|تراجع الاختيار|تشابه الآراء',
    ],
    'm2-130': [
      'branch|مسرح شوقي|مسرحيّاته~مادّة أوليّة|الدراسات~قراءات الباحثين',
      'list|مقدّمة~سبب الاختيار|متن~ترتيب الشواهد|خاتمة~النتائج',
    ],
    'm2-132': [
      'write|اقرأ أعمال الضيف|تدرّج في الأسئلة|تابع ما تسمع',
      'write|راجِع التسجيل|ميّز السؤال|انتقِ العنوان',
    ],
    'm2-136': ['flow|قرب دخول المدرسة|وفاة الأب وكفاح الأمّ|ثمرة المثابرة'],
    'm2-138': ['join|الدعوة إلى التفكّر|إنجازات العلماء|أثر العقل في المعرفة'],
    'm2-140': ['write|حدّد المقصود|أصغِ للتعليل|علّق بدليل'],
    'm2-142': ['flow|قيمة الوقت|التوازن بين العمل والراحة|أثر القراءة'],
    'm2-144': [
      'write|أثبِت الحضور|افصل النقاش عن القرار|سجّل موعد اللقاء',
      'branch|بند الاجتماع|قرار مُتَّخذ|تأجيل البتّ',
    ],
    'm2-146': ['flow|دعوى~قيمة العمل|شاهد~صناعة السفن|تعليل~تنمية المجتمع'],
    'f1-14': [
      'parse|ما~مبتدأ|أجملَ~ماضٍ جامد|الأرضَ!~مفعول به',
      'form|اخضرَّ~مزيد|ما أشدَّ~فعل مساعد|اخضرارَ الحقلِ!~مصدر منصوب',
      'join|الكرم|الخضرة|الإعجاب بالعطاء~دلالة السياق',
    ],
    'f1-23': [
      'parse|اِلْزَما~فعل مقدّر|الصلاةَ~مفعول به|الصلاةَ~توكيد لفظيّ',
      'parse|إيّاكم~ضمير منصوب|الواو~رابط|التقاطعَ~اجتنبوا التقاطعَ',
    ],
    'f1-33': [
      'parse|نِعْمَ~فعل مدح|الولدُ~فاعل|ولدٌ أطاع والدَه~المخصوص وصفته',
      'parse|لا~تحوّل إلى الذمّ|حبَّ~فعل ماضٍ|ذا~فاعل',
    ],
    'f1-41': [
      'parse|نحنُ~مبتدأ|الهاشميّينَ~مختصّ|نُصابُ في أبصارنا~جملة الخبر',
      'branch|اسم مختصّ|شبابَ المستقبلِ~إضافة|الجنودَ~تعريف بأل',
    ],
    'f1-48': [
      'form|فَرِحَ~لزوم|تضعيف الراء~زيادة|فَرَّحَ~تعدية',
      'branch|فاعَلَ|شارَكَ~مشاركة|واصَلَ~متابعة',
      'list|شرَّقَ~اتّجاه|غرَّبَ~اتّجاه|قشَّرَ~إزالة',
    ],
    'f1-53': [
      'list|افترش~اتّخاذ|اشترك~مشاركة|تعاون~مشاركة',
      'form|خ ض ر~حروف الأصل|اِفْعَلَّ~الوزن|اِخْضَرَّ~شدّة اللون',
    ],
    'f1-57': [
      'list|استشار~طلب|استحجر~تحوّل|استحسن~اعتقاد',
      'branch|شدّة اللون|اِخْضَوْضَرَ~اِفْعَوْعَلَ|اِحْمَارَّ~اِفْعَالَّ',
    ],
    'f1-66': [
      'branch|حاجة السامع|عجلة~إيجاز التنبيه|شرح طريق~تفصيل الخطوات',
      'list|سكوت مناسب|استماع|إشارة مفهومة',
    ],
    'f1-68': ['flow|تداخل المباحث|النظم~الجرجاني|تبويب المسائل~السكّاكي'],
    'f1-70': [
      'branch|القِرش|رَفَعَ الصبيُّ القِرشَ~مفعول به|أجابَ القِرشُ~فاعل',
      'parse|كان~ناسخ|الطفلُ~مسند إليه|غافلًا~مسند',
      'parse|نُقِشَ~مسند|اسمُ~نائب فاعل|بلادِك~مضاف إليه',
    ],
    'f1-77': [
      'branch|الرتبة|طفلةٌ صغيرةٌ~النعت بعد الموصوف|في البيت طفلةٌ~تقديم واجب للخبر',
      'parse|عليها~خبر مقدّم|تمريضُ~مبتدأ مؤخّر|الأمِّ~مضاف إليه',
      'branch|أثر التقديم|العدد~تشويق|العفو~تعجيل المسرّة',
    ],
    'f1-86': [
      'branch|اختبار الصدق|لُذْتُ بعفوك~خبر|أذِقْني~طلب',
      'branch|إنشاء|نداء واستفهام~طلبيّ|مدح وتعجّب~غير طلبيّ',
    ],
    'f1-93': [
      'list|خالي الذهن~ابتدائيّ|متردّد~طلبيّ|منكِر~إنكاريّ',
      'branch|إعلان الفوز|إخبار الغائب~فائدة الخبر|إخبار العالِم بفوزه~لازم الفائدة',
      'join|سرورًا~الجدّة|غمًّا~الحفيد|الحسرة~غرض الخبر',
    ],
    'f1-106': [
      'list|هاذا~إثبات المدّ|أَسَدُنْ~إثبات التنوين|رَقْقَ~فكّ التشديد',
      'beats|كَمْ~سبب خفيف~2|لَكَ~سبب ثقيل~11|نَعَمْ~وتد مجموع~12',
      'list|العَروض~آخر الصدر|الضرب~آخر العجز|الحشو~ما بقي',
    ],
    'f1-110': [
      'beats|مُفَاعَلَتُنْ~الحشو~12112|مُفَاعَلَتُنْ~الحشو~12112|فَعُولُنْ~آخر الصدر~122',
      'form|مُفَاعَلَتُنْ~قبل العَصْب|تسكين اللام~الحرف الخامس|مُفَاعَلْتُنْ~بعد العَصْب',
    ],
    'f1-115': [
      'beats|فَاعِلَاتُنْ~الحشو~2122|فَاعِلَاتُنْ~الحشو~2122|فَاعِلَاتُنْ~آخر الصدر النظريّ~2122',
      'form|فَاعِلَاتُنْ~الأصل|حذف الألف~الثاني الساكن|فَعِلَاتُنْ~الناتج',
    ],
    'f2-124': [
      'parse|الوحوشُ~المستثنى منه|إلّا~أداة استثناء|ثعلبًا~مستثنى منصوب',
      'flow|لم يتخلّف~نفي|إلّا~حصر|ثعلبٌ~فاعل مرفوع',
      'parse|ما رأيتُ~نفي|سوى~مفعول به|أرنبٍ~مضاف إليه',
    ],
    'f2-134': [
      'branch|الهمزة|أعربيٌّ أنت؟~تصديق|أعربيٌّ أم أعجميّ؟~تصوّر',
      'flow|ما تصنع العربُ؟~السؤال|تصنع شيئًا~التعويض|مفعول به~محلّ «ما»',
    ],
    'f2-146': [
      'list|الهمزة وأَيْ~للقريب|يا~للقريب والبعيد|أيا وهيا~للبعيد',
      'list|يا أمُّ~نكرة مقصودة|يا إبراهيمُ~علم مفرد|يا قرّةَ العينِ~مضاف',
    ],
    'f2-155': [
      'parse|أُقسِم~فعل القسم|باللهِ~جارّ ومجرور|إنّي ما رأيتُ…~جواب القسم',
      'list|لقد تفحّصتُ~ماضٍ مثبت|لَأصدُقَنَّ~مضارع للمستقبل|ما كذبتُ~ماضٍ منفيّ',
    ],
    'f2-165': [
      'parse|متى~اسم شرط|تُهْمِلْهُ~فعل الشرط|يُهْمِلْكَ~جواب الشرط',
      'parse|مَن~اسم شرط|يسعَ إلى الخير~حذف الألف|فسعيُه مشكورٌ~فاء الربط',
    ],
    'f2-176': [
      'form|اِوْتَقَى~الأصل المقدّر|اِتْتَقَى~إبدال الواو تاءً|اِتَّقَى~إدغام',
      'branch|تاء الافتعال|اِصْطَبَرَ~إبدالها طاءً|اِزْدَجَرَ~إبدالها دالًا',
    ],
    'f2-181': [
      'form|يَقْوُلُ~الأصل المقدّر|نقل الضمّة~إلى القاف|يَقُولُ~بقاء الواو',
      'list|يَعِدُ~ماضيه وَعَدَ|بِعْ~مضارعه يَبيعُ|لَمْ يَقُلْ~قبل الجزم يَقُولُ',
    ],
    'f2-188': [
      'form|ضَلَّ~لام مشدّدة|تاء الفاعل~ضمير رفع متحرّك|ضَلَلْتُ~فكّ واجب',
      'branch|الأمر للمفرد|اُغْضُضْ~فكّ|غُضَّ~إدغام',
    ],
    'f2-198': [
      'branch|القراءة|أكملتَ~إخبار|أكمِلْ~طلب',
      'branch|إنشاء|اجتهدْ~طلبيّ|نِعْمَ الخُلُقُ الوفاءُ~غير طلبيّ',
    ],
    'f2-200': [
      'list|صِلْ~فعل أمر|عليكَ~اسم فعل أمر|صبرًا~مصدر نائب',
      'parse|لا~ناهية|تُكْثِرِ~كسر لالتقاء الساكنين|الكلامَ~مفعول به',
    ],
    'f2-212': [
      'list|كم عمرك؟~عدد|أنت يتيم؟~تصديق|أين المبنى؟~مكان',
      'flow|سائل رأى حُسن العمل|ألم تُحسنِ العملَ؟|استدراج للإقرار',
    ],
    'f2-223': [
      'branch|تبادل النداء|يا إسحاقُ~المتكلّم الأخطل|يا أبا مالكٍ~المتكلّم إسحاق',
      'branch|قرينة النداء|أيا قبرَ مَعْنٍ~تحسّر|يا فلذةَ كبدي~تحبّب',
    ],
    'f2-232': ['flow|رَحِمَ اللهُ فلانًا|خبر في الظاهر|دعاء في المقصد'],
    'f2-236': [
      'list|تعليم سيبويه|ميزان الشعر|معجم العين',
      'list|قول الخليل|قول ابن المقفّع|تعقيب الراوي',
    ],
    'f2-239': [
      'beats|جِئْ~طويل~2|نَا~طويل~2|هُ~قصير~1|وَشْ~طويل~2',
      'list|التامّ~ستّ تفعيلات|المجزوء~أربع|المشطور~ثلاث|المنهوك~اثنتان',
    ],
    'f2-246': [
      'beats|أَ~قصير~1|يَا~طويل~2|وَا~طويل~2|هَنْ~طويل~2',
      'branch|مَفَاعِيلُنْ|مَفَاعِي~حذف السبب الأخير|مَفَاعِيلُ~حذف الساكن الأخير',
    ],
    'f2-251': [
      'flow|استئذان|إجمال الحاجة|تفصيل أوجه الإنفاق',
      'parse|يا~أداة نداء|أميرَ~منادى مضاف|المؤمنينَ~مضاف إليه',
      'form|أُوجِزُ~همزة المضارعة|أَوْجَزَ~همزة الزيادة|و ج ز~حروف الأصل',
      'write|صِل الألفاظ|فُكّ الشدّة|أثبت التنوين',
    ],
  }

  // The scene is symbolic. Every shape is local vector artwork. Animation time
  // follows the player clock so a paused or sought scene never drifts.
  const drawings = {
    sea: '<circle class="bmSun" cx="69" cy="75" r="32" fill="#ffcf84"/><path d="M0 114L28 91L49 111L73 96L111 119H0Z" fill="#226763"/><g class="bmBoat"><path d="M161 24V134M156 34Q127 91 96 109L156 111Z" stroke="#ffdcad" stroke-width="3" fill="#e8c08a"/><path d="M169 53L204 110H169Z" fill="#fff3cd"/><path d="M88 119H226L202 138H116Z" fill="#b26c42"/></g><g class="bmWaves"><path d="M-20 126Q12 110 44 126T108 126T172 126T236 126T300 126V176H-20Z" fill="#349484"/><path d="M-20 143Q12 127 44 143T108 143T172 143T236 143T300 143V176H-20Z" fill="#146960"/><path d="M64 153H108M172 139H214M127 164H146" stroke="#aad6b8" stroke-width="3"/></g>',
    rain: '<circle cx="140" cy="82" r="72" fill="#1b5654"/><path d="M72 71A19 19 0 0 1 75 33Q99 3 128 23Q169 -6 189 35A18 18 0 0 1 193 71Z" fill="#c3e3d4"/><g stroke="#98ccca" stroke-width="3" class="bmRain"><path d="M78 77l-6 15M107 92l-4 10M138 72l-5 11M165 89l-4 13M194 74l-8 21M94 113l-4 10M130 111l-6 13M196 111l-5 14"/></g><ellipse class="bmRipple" cx="122" cy="145" rx="64" ry="10" fill="none" stroke="#a3d5c4" stroke-width="2"/><path d="M163 149Q164 118 139 111Q164 99 171 127Q183 97 204 106Q180 119 170 149Z" fill="#ffcd7a"/>',
    city: '<circle class="bmSun" cx="193" cy="70" r="44" fill="#ffd080"/><path d="M10 143V103H47V76H70V121H91V85H124V69H147V108H170V48H192V113H216V87H246V144Z" fill="#32776c"/><path d="M24 148V64H36V73H48V64H60V84H116V91H129V84H208V58H224V67H236V58H248V148Z" fill="#dfa568"/><path d="M108 148V128Q108 110 134 98Q160 110 160 128V148M36 94V85Q42 74 48 85V94M220 90V81Q226 70 232 81V90" fill="#154644"/><path stroke="#f7d49c" stroke-width="4" d="M5 149H264M34 158H203"/>',
    desert: '<circle class="bmSun" cx="72" cy="78" r="42" fill="#ffda90"/><path d="M0 124Q132 116 176 47L219 117L270 103V172H0Z" fill="#f3c881"/><path class="bmWaves" d="M-24 102Q96 97 168 151Q210 95 294 85V172H-24Z" fill="#b9784c"/><path d="M0 149Q64 133 154 152T270 140V172H0Z" fill="#5a5445"/><path class="bmTrace" fill="none" stroke="#fff1c0" stroke-width="2" stroke-dasharray="3 4" d="M190 152Q79 122 137 98T174 58"/>',
    scale: '<circle cx="135" cy="90" r="74" fill="#145552"/><path d="M135 29V144M79 150H191" stroke="#91cabc" stroke-width="7"/><path fill="#ffcf82" d="M122 143H148L141 109H129Z"/><g class="bmBalance"><path d="M48 48H222" stroke="#ffe1a9" stroke-width="5"/><path d="M12 112L48 50L84 112M186 112L222 50L258 112" stroke="#a0dbcb" stroke-width="2" fill="none"/><path d="M10 112H86Q48 159 10 112M184 112H260Q222 159 184 112" fill="#eeba70"/></g><circle cx="135" cy="48" r="9" fill="#9acfbf" stroke="#053334" stroke-width="4"/>',
    stage: '<path d="M22 144V24H248V144Z" fill="#195551"/><path d="M82 24L170 138H147L208 24Z" fill="#ffdb9629"/><path d="M23 148V23H114Q92 87 48 94Q73 109 75 148ZM247 148V23H156Q178 87 222 94Q197 109 195 148Z" fill="#b9724c"/><path class="bmTrace" pathLength="1" d="M72 90Q119 37 145 84T200 91M10 148H260" fill="none" stroke="#ffdb8c" stroke-width="4"/><path d="M55 155H215M95 162H175" stroke="#92cec3" stroke-width="4"/>',
    page: '<path fill="#439285" d="M33 32H235V147H33Z"/><path d="M45 19H223V133H45Z" fill="#f0d8ac"/><path d="M205 50H73M205 70H99M205 90H69M205 110H113" stroke="#7d6743" stroke-width="3" class="bmTrace" pathLength="1"/><g class="bmPen"><path d="M150 95L224 4L239 17L165 108L140 124Z" fill="#c27b46"/><path d="M150 95L165 108L140 124Z" fill="#ffe7bc"/><path d="M144 118L155 105" stroke="#3f5b58" stroke-width="3"/></g>',
    rhythm: '<circle cx="135" cy="86" r="74" fill="#175650"/><path d="M5 86H265" stroke="#61968b" stroke-width="2"/><path d="M261 86H232L221 68L205 106L185 37L168 134L150 58L135 107L118 72L97 93L86 80L65 88L46 50L28 113L15 86H4" fill="none" stroke="#ffd693" stroke-width="5" stroke-linejoin="round" pathLength="1" class="bmTrace"/><path class="bmScan" d="M249 19V153" stroke="#b4e7db" stroke-width="3"/>',
    syntax: '<g fill="none" stroke="#73c6b5" stroke-width="3"><path d="M135 52V78H49V107M135 78H221V107M135 78V107" class="bmTrace" pathLength="1"/></g><g fill="#f9cc80"><rect x="81" y="14" width="108" height="39" rx="12"/></g><g fill="#57a697"><rect x="11" y="106" width="76" height="39" rx="12"/><rect x="97" y="106" width="76" height="39" rx="12"/><rect x="183" y="106" width="76" height="39" rx="12"/></g><path d="M108 34H162M30 126H68M116 126H154M202 126H240" stroke="#164542" stroke-width="5"/>',
  }
  const sceneOf = (r) => {
    if (['m2-16','m2-30'].includes(r.id)) return 'rain'
    if (['m1-55','m2-24','m2-117','f2-165'].includes(r.id)) return 'sea'
    if (['m1-12','m2-60','m2-100','m2-108'].includes(r.id)) return 'desert'
    if (['m1-28','m1-32','m1-38','m1-115','m1-122','m1-161'].includes(r.id)) return 'city'
    if (['m2-38','m2-43','m2-49','m2-124'].includes(r.id)) return 'stage'
    if (r.cat === 'العروض' || ['m2-12','m1-132','m1-153'].includes(r.id)) return 'rhythm'
    if (['النحو','الصرف','البلاغة'].includes(r.cat)) return 'syntax'
    if (['إثراء','نص إثرائي'].includes(r.cat) || ['m1-81','m2-138','m2-146'].includes(r.id)) return 'scale'
    return 'page'
  }
  const diagramTitles = {
    keys: 'مفاتيح التمهيد', flow: 'تتبّع التحوّل', list: 'قارن العناصر', branch: 'فكرة وفرعان',
    join: 'وجهان يلتقيان', write: 'خطوات العمل', form: 'تحوّل الصيغة',
    parse: 'وظائف في التركيب', beats: 'المقاطع من اليمين إلى اليسار. الشريط الأطول للمقطع الطويل.',
  }
  function visual(r, n) {
    const [mode, ...labels] = n
      ? panels[r.id][n - 1].split('|')
      : ['keys', ...motifs[r.id].split('|').map((t, i) => [t, roles[r.id]?.split('|')[i] || ''].join('~'))]
    return {mode, nodes:labels.map(entry => entry.split('~'))}
  }
  function diagram(r, n) {
    const {mode,nodes} = visual(r,n)
    const steps = nodes.map(([label,role,beats],j) => {
      // A proportionate bar denotes one syllable. No verbal text is painted into the SVG.
      const rhythm = beats ? '<span class="bmRhythm" aria-label="' +
        [...beats].map(w => w==='1'?'قصير':'طويل').join('، ') +
        '" role="img">' + [...beats].map(w=>'<i style="--beats:'+w+'"></i>').join('') + '</span>' : ''
      return '<button type="button" class="bmNode" onclick="BayanMotion.point(' + j + ')">' +
        (mode === 'write' ? '<span class="bmNum">'+N(j+1)+'</span>' : '') +
        '<span>' + esc(label) + '</span>' + (role?'<small>'+esc(role)+'</small>':'') + rhythm + '</button>'
    }).join('')
    return '<div class="bmDiagram"><small class="bmLegend">'+diagramTitles[mode]+'</small>' +
      '<div role="group" aria-label="أوقف العرض عند عنصر من الرسم" class="bmGraph bm-' + mode +
      '" style="--count:' + nodes.length + '">' + steps + '</div></div>'
  }

  let state
  const q = (id) => document.querySelector('#bm' + id)
  const stamp = (t) => N(Math.floor(t / 60)) + ':' + N(Math.floor(t % 60)).padStart(2, '٠')
  function stop() {
    if (!state) return
    clearInterval(state.tick)
    if (state.audio) {
      state.audio.onended = state.audio.onloadedmetadata = state.audio.onerror = null
      state.audio.pause()
    }
    state = null
  }
  function render() {
    stop()
    const hasAudio = false
    const path = ''
    const overview = special[course.id] || headings[course.cat] || 'مفاتيح العرض'
    const parts = [[overview, 'تمهيد', hasAudio?(course.audioTranscript??course.idea):course.idea], ...course.axes]
    const current = state = {
      lesson: course, parts, n: 0, time: 0, playing: false, rate: 1, level: 1,
      cues: hasAudio ? (typeof cueList==='function' ? cueList(course.id) : null) : null,
      durations: parts.map((a) => Math.max(12, Math.ceil(a[2].length / 8))),
    }
    queueMicrotask(() => {
      if (current === state && q('Stage')) mount()
    })
    return (
      '<section class="bm" aria-label="عرض تعليمي متحرّك">' +
      (course.id==='f2-223'&&hasAudio&&typeof recordingNote==='function'?recordingNote('bmCredit'):'') +
      '<div id="bmStage" class="bmStage"><div id="bmCaption" aria-live="polite" aria-atomic="true"></div>' +
      '<div id="bmMap"></div>' +
      '<div class="bmClock"><input id="bmSeek" type="range" aria-label="موضع العرض في المقطع" min="0" max="1000" step="1" value="0" oninput="BayanMotion.seek(+this.value/1000)"><bdi id="bmStamp" dir="ltr"></bdi></div></div>' +
      '<div class="actions bmControls"><button id="bmPlay" class="primary" aria-describedby="'+(course.id==='f2-223'&&hasAudio?'bmCredit ':'')+'bmInfo" onclick="BayanMotion.toggle()">تشغيل العرض</button>' +
      (hasAudio?'<button id="bmMute" aria-pressed="false" onclick="BayanMotion.mute(this)">كتم صوت التمهيد</button>':'') +
      '<button id="bmPrevious" onclick="BayanMotion.move(-1)">السابق</button>' +
      '<button id="bmNext" onclick="BayanMotion.move(1)">التالي</button>' +
      B('أعِد المقطع', 'BayanMotion.replay()') +
      '<label>السرعة <select aria-label="سرعة العرض" onchange="BayanMotion.rate(+this.value)"><option value=".75">٠٫٧٥×</option><option selected value="1">١×</option><option value="1.25">١٫٢٥×</option></select></label></div>' +
      '<div class="bmChapters" role="group" aria-label="فصول العرض">' +
      parts.map((a, i) => B(i ? N(i) + '　' + esc(a[0]) : 'التمهيد', 'BayanMotion.go(' + i + ')')).join('') +
      '</div><label class="bmHold"><input id="bmHold" type="checkbox"> توقّف في نهاية كل مقطع للنقاش</label>' +
      '<div id="bmDiscussion" hidden><label>سؤال المشهد <select id="bmLevel" onchange="BayanMotion.ask(+this.value)">' +
      '<option value="0">دعم</option><option value="1" selected>متوسّط</option><option value="2">متقدّم</option></select></label>' +
      '<p id="bmPrompt" aria-live="polite"></p>' +
      '<button id="bmReveal" aria-expanded="false" aria-controls="bmAnswer" onclick="BayanMotion.reveal()">إظهار الإجابة المقترحة</button>' +
      '<p id="bmAnswer" hidden></p></div>' +
      '<small id="bmInfo" role="status">' +
      (hasAudio ? 'قراءة آليّة للتمهيد فقط. تظليل الجملة تقريبي والنطق قيد المراجعة. ' : '') +
      'هذا عرض تفاعلي للقراءة. لسماع التمهيد اختر «استمع». يوضّح الرسم العلاقات بتوقيت مستقلّ عن النطق. اختر عنصرًا لتثبيته.</small>' +
      '<details class="bmScript"><summary>النصّ الكامل للعرض</summary>' +
      parts.map(([title,ref,body],i) => '<h3>'+esc(title)+'</h3><small>'+esc(ref)+'</small><p>'+esc(body)+'</p>' +
        '<p>'+diagramTitles[visual(course,i).mode]+'　' +
        visual(course,i).nodes.map(([t,role])=>esc(t)+(role?' ('+esc(role)+')':'')).join('، ') + '</p>').join('') +
      '</details>' +
      (hasAudio ? '<audio id="bmAudio" preload="metadata" src="' + path + '"></audio>' : '') +
      '</section>'
    )
  }
  function audioFailed(s) {
    if (s !== state || !s.audio || !q('Stage')) return
    s.audio.pause()
    s.audio.onended = s.audio.onerror = s.audio.onloadedmetadata = null
    s.audio = s.cues = null
    if(q('Mute'))q('Mute').disabled=true
    q('Info').textContent = 'تعذّر الصوت. يستمرّ العرض بالنصّ المكتوب. اختر عنصرًا من الرسم لتثبيته.'
    paint()
  }
  function mount() {
    const s = state
    s.audio = null
    if (s.audio) {
      const update = () => {
        if (s !== state || !s.audio || !Number.isFinite(s.audio.duration) || s.audio.duration <= 0) return
        const progress = s.time / s.durations[0]
        s.durations[0] = s.audio.duration
        if (!s.n && progress && !s.playing) s.audio.currentTime = s.time = progress * s.audio.duration
        paint()
      }
      s.audio.onloadedmetadata = update
      s.audio.onended = () => {
        if (s === state && s.playing && s.n === 0 && s.audio?.ended) finish()
      }
      s.audio.onerror = () => audioFailed(s)
      if (s.audio.error) audioFailed(s)
      else update()
    }
    go(0)
  }
  function paint() {
    const s = state
    if (!s || !s.buttons) return
    const d = s.durations[s.n], fraction = Math.min(1, s.time / d)
    const slider = q('Seek')
    slider.value = Math.round(1000 * fraction)
    q('Stamp').textContent = stamp(s.time) + ' / ' + stamp(d)
    slider.setAttribute('aria-valuetext', N(Math.floor(s.time)) + ' من ' + N(Math.floor(d)) + ' ثانية')
    q('Stage').style.setProperty('--path', fraction)
    const count = s.buttons.length, index = Math.min(count - 1, Math.floor(fraction*count))
    s.buttons.forEach((el,j) => {
      const progress = Math.max(0, Math.min(1, fraction*count-j))
      el.style.setProperty('--node',progress)
      if (j === index) el.setAttribute('aria-current','step')
      else el.removeAttribute('aria-current')
      const beats = el.querySelectorAll('.bmRhythm i')
      let offset = 0
      const total = [...beats].reduce((sum,b)=>sum+Number(b.style.getPropertyValue('--beats')),0)
      beats.forEach(b=>{
        b.classList.toggle('bmHit', progress*total >= offset && fraction*count >= j)
        offset += Number(b.style.getPropertyValue('--beats'))
      })
    })
    const cue = s.cues ? s.cues.findLastIndex(t=>t<=s.time) : -1
    s.sentences.forEach((el,i) => el.classList.toggle('bmSpoken',i === cue))
  }
  function finish() {
    const s = state
    s.time = s.durations[s.n]
    if (q('Hold').checked || s.n === s.parts.length - 1) return setPlaying(false)
    go(s.n + 1)
  }
  function setPlaying(yes) {
    const s = state
    clearInterval(s.tick)
    s.playing = yes
    paint()
    q('Play').textContent = yes ? 'إيقاف مؤقت' :
      s.time >= s.durations[s.n] ? (s.n < s.parts.length-1 ? 'تابع إلى المقطع التالي' : 'إعادة العرض') :
      s.time ? 'متابعة العرض' : 'تشغيل العرض'
    if (!yes) {
      s.audio?.pause()
      return
    }
    conceal()
    s.last = performance.now()
    if (!s.n && s.audio) {
      s.audio.playbackRate = s.rate
      s.audio.play().catch((err) => {
        if (s !== state || !s.playing || s.n || err.name === 'AbortError') return
        audioFailed(s)
      })
    }
    s.tick = setInterval(() => {
      if (!q('Stage')) return stop()
      const now = performance.now()
      if (!s.n && s.audio) s.time = s.audio.currentTime
      else s.time += (s.rate * (now - s.last)) / 1000
      s.last = now
      if (s.time >= s.durations[s.n]) return finish()
      paint()
    }, 100)
  }
  function conceal() {
    q('Answer').hidden = true
    q('Answer').textContent = ''
    q('Reveal').setAttribute('aria-expanded','false')
    q('Reveal').textContent = 'إظهار الإجابة المقترحة'
  }
  function ask(level) {
    state.level = level
    setPlaying(false)
    updateQuestion()
  }
  function updateQuestion() {
    const s = state
    conceal()
    q('Discussion').hidden = !s.n
    q('Prompt').textContent = s.n ? s.parts[s.n][3 + 2*s.level] : ''
  }
  function reveal() {
    const s = state
    if (!s?.n) return
    if (!q('Answer').hidden) return conceal()
    setPlaying(false)
    q('Answer').textContent = s.parts[s.n][4 + 2*s.level]
    q('Answer').hidden = false
    q('Reveal').setAttribute('aria-expanded','true')
    q('Reveal').textContent = 'إخفاء الإجابة'
  }
  function go(n) {
    const s = state
    if (!s || n < 0 || n >= s.parts.length) return
    s.audio?.pause()
    if (s.audio) s.audio.currentTime = 0
    s.n = n
    s.time = 0
    const [title, ref, text] = s.parts[n]
    const art = n ? '' : '<svg class="bmArt" viewBox="0 0 270 172" aria-hidden="true" focusable="false">' + drawings[sceneOf(s.lesson)] + '</svg>'
    const caption = n ? esc(text) : text.trim().split(/(?<=[.؟!])\s+/u).map(t=>'<span>'+esc(t)+'</span>').join(' ')
    q('Caption').innerHTML = '<div class="bmFrame">' + art + '<small>' + esc(ref) + '　 /　 ' +
      N(n + 1) + ' من ' + N(s.parts.length) + '</small><h2>' +
      esc(title) + '</h2><p>' + caption + '</p></div>'
    q('Map').innerHTML = diagram(s.lesson,n)
    s.buttons = q('Map').querySelectorAll('.bmNode')
    s.sentences = q('Caption').querySelectorAll('p span')
    document.querySelectorAll('.bmChapters button').forEach((el,i)=>el.setAttribute('aria-pressed',i===n))
    q('Previous').disabled = n === 0
    q('Next').disabled = n === s.parts.length - 1
    updateQuestion()
    setPlaying(s.playing)
  }
  function seek(f) {
    const s = state
    s.time = Math.min(1,Math.max(0,f)) * s.durations[s.n]
    if (!s.n && s.audio) s.audio.currentTime = s.time
    if (s.playing) paint()
    else setPlaying(false)
  }
  function point(i) {
    setPlaying(false)
    seek((i+0.5)/state.buttons.length)
  }
  function toggle() {
    if (!state.playing && state.time >= state.durations[state.n])
      go(state.n === state.parts.length - 1 ? 0 : state.n + 1)
    setPlaying(!state.playing)
  }
  function replay() {
    if (state.playing) setPlaying(false)
    seek(0)
    setPlaying(true)
  }
  function rate(r) {
    state.rate = r
    if (state.audio) state.audio.playbackRate = r
  }
  function mute(button){
    if(!state?.audio)return
    state.audio.muted=!state.audio.muted
    button.setAttribute('aria-pressed',state.audio.muted)
  }
  return { render, stop, go, seek, toggle, rate, ask, reveal, point, replay, mute, pause:()=>{if(state?.playing)setPlaying(false)}, move: (delta) => go(state.n + delta) }
})()
function motionC() {
  return BayanCinema.button(true) + BayanMotion.render()
}
function stopMotion() {
  BayanMotion.stop()
}
