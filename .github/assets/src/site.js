'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number = value => new Intl.NumberFormat('ar').format(value);
const normalize = text => String(text ?? '').toLocaleLowerCase().normalize('NFKC').replace(/[\u064b-\u065f\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
const arrow = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M18 6H6v12M6 6l12 12"/></svg>';
const projectUrl = project => project.url || `${project.id}`;
const models = n => { const m = n % 100; if (n === 0) return 'لا توجد نماذج'; if (n === 1) return 'نموذج واحد'; if (n === 2) return 'نموذجان'; if (m >= 3 && m <= 10) return `${number(n)} نماذج`; if (m >= 11 && m <= 99) return `${number(n)} نموذجًا`; return `${number(n)} نموذج`; };
const ltrTimes = html => String(html).replace(/(\d[\d,.]*×)/g, '<bdi dir="ltr">$1</bdi>');
let data;
let toastTimer;

function toast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('visible'), 4800);
}

function initPlatformStrip() {
  const strip = $('#platform-strip');
  if (!strip) return;
  const toggle = $('[data-toggle-marquee]', strip);
  if (!toggle) return;
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    const paused = strip.dataset.paused !== 'true';
    strip.dataset.paused = String(paused);
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'تشغيل حركة شريط المنصات' : 'إيقاف حركة شريط المنصات');
    toggle.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paused ? 'm9 5 10 7-10 7Z' : 'M9 5v14M15 5v14'}"/></svg><span>${paused ? 'تشغيل الحركة' : 'إيقاف الحركة'}</span>`;
  });
}

function initNavigation() {
  const toggle = $('.menu-toggle');
  const nav = $('#site-nav');
  const close = () => {
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-label','فتح القائمة');
    nav.classList.remove('open');
  };
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open ? 'إغلاق القائمة' : 'فتح القائمة');
    nav.classList.toggle('open',open);
  });
  $$('a',nav).forEach(link => link.addEventListener('click',close));
  document.addEventListener('click',event => {
    if (!event.target.closest('.site-header')) close();
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape') {
      const wasOpen = toggle.getAttribute('aria-expanded') === 'true';
      close();
      if (wasOpen) toggle.focus();
    }
  });
  window.matchMedia('(min-width: 821px)').addEventListener?.('change', event => {
    if (event.matches) close();
  });
  let queued = false;
  const updateProgress = () => {
    const length = document.documentElement.scrollHeight - window.innerHeight;
    $('.scroll-progress').style.width = length > 0 ? `${Math.min(100,window.scrollY/length*100)}%` : '0';
    queued = false;
  };
  window.addEventListener('scroll', () => {
    if (!queued) { queued = true; requestAnimationFrame(updateProgress); }
  }, {passive:true});
  updateProgress();
}

function platformCounts() {
  return Object.fromEntries(Object.keys(data.platforms).map(key => [key,data.projects.filter(project => project.category===key).length]));
}

function renderFilters(container,selected,onSelect) {
  const counts = platformCounts();
  const options = [{id:'all',name:'كل المنصات',count:data.projects.length},
    ...Object.entries(data.platforms).map(([id,platform])=>({id,name:platform.name,count:counts[id]}))];
  container.innerHTML = options.map(option=>`<button class="filter-tab" type="button" data-category="${option.id}" aria-pressed="${selected===option.id}">${option.name}<span class="tab-count">${number(option.count)}</span></button>`).join('');
  $$('button',container).forEach(button=>button.addEventListener('click',()=>{
    $$('button',container).forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    onSelect(button.dataset.category);
  }));
}

const byPerformance = (a,b) => a.performanceRank-b.performanceRank || a.order-b.order;

function resultMetric(project) {
  return project.metric ? `<div class="result-metric"><div><bdi>${escapeHtml(project.metric.value)}</bdi><span>${escapeHtml(project.metric.label)}</span></div><p>${escapeHtml(project.metric.detail)}</p></div>` : '';
}

function collection(category, projects, total, home=false) {
  const platform=data.platforms[category];
  const heading = home ? 'h3' : 'h2';
  return `<section class="platform-collection" aria-labelledby="heading-${category}"><div class="collection-heading"><div><span class="collection-kicker" dir="ltr">${escapeHtml(platform.en)}</span><${heading} id="heading-${category}">${escapeHtml(platform.name)} <span>${models(total)}</span></${heading}></div>${home ? `<a class="text-link" href="portfolio-${category}">كل أعمال ${escapeHtml(platform.name)} ${arrow}</a>` : `<span class="collection-order">صور التقارير الأصلية</span>`}</div><div class="projects-grid ${home?'home-grid':'archive-grid'}">${projects.map(card).join('')}</div></section>`;
}

function card(project) {
  const platform = data.platforms[project.category];
  const duration = project.duration ? `${Math.floor(project.duration/60)}:${String(Math.round(project.duration%60)).padStart(2,'0')}` : '';
  return `<a class="project-card ${project.type==='video'?'is-video':''}" href="${projectUrl(project)}" style="--platform-color:${platform.color};--tint:${platform.color}">
    <div class="project-cover"><span class="cover-type">${escapeHtml(project.recordType||'صورة تقرير')}</span><img src="${escapeHtml(project.thumbnail)}" alt="${escapeHtml(project.title)}" loading="lazy" decoding="async" width="${project.width}" height="${project.height}">${project.type==='video'?'<span class="media-play" aria-hidden="true">▶</span>':''}<span class="cover-arrow" aria-hidden="true">↖</span></div>
    <div class="project-info">${resultMetric(project)}<div class="project-meta"><span class="project-platform" dir="ltr">${escapeHtml(platform.en)}</span><span>${duration || 'استكشف التفاصيل'}</span></div><h3>${ltrTimes(escapeHtml(project.title))}</h3><p>${escapeHtml(project.description)}</p></div></a>`;
}

function initHome() {
  const grid = $('#home-projects');
  const render = category => {
    const categories = category==='all' ? Object.keys(data.platforms) : [category];
    grid.innerHTML = categories.map(key=>{
      const items=data.projects.filter(project=>project.category===key).sort(byPerformance);
      return collection(key,items.slice(0,category==='all'?1:6),items.length,true);
    }).join('');
    window.MalekMotion?.refresh(grid);
  };
  renderFilters($('#home-filters'),'all',render);
  render('all');
  $('#work-count').textContent = `(${number(data.projects.length)})`;
}

function initBrief() {
  const form = $('#brief-form');
  if (!form) return;
  const next = $('#brief-next');
  const submit = $('button[type="submit"]',form);
  let started = false;
  let sentForCurrent = false;
  const fieldsChanged = () => {
    sentForCurrent = false;
    if (!started) { started = true; window.MGTrack?.('contact_form_start',{form_id:'brief'}); }
  };
  form.addEventListener('input',fieldsChanged);
  form.addEventListener('change',fieldsChanged);
  const goalCode = () => ({0:'free_review',1:'improve_campaigns',2:'launch_campaigns',3:'customer_journey',4:'ad_messaging'})[$('#brief-goal').selectedIndex] || 'other';
  const platformCode = () => ['','google_ads','meta','tiktok','snapchat','noon','multiple'][$('#brief-platform').selectedIndex] || 'undecided';
  const markSent = method => {
    if (sentForCurrent) return;
    sentForCurrent = true;
    window.MGTrack?.('contact_whatsapp_send_click',{form_id:'brief',lead_goal:goalCode(),lead_platform:platformCode(),send_method:method});
  };
  next.addEventListener('click',() => markSent('button'));
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if (!form.reportValidity()) return;
    const business = $('#brief-business').value.trim();
    if (!business) { $('#brief-business').focus(); return; }
    const goal = $('#brief-goal').value;
    const value = id => $(id)?.value.trim() || '';
    const details = [
      value('#brief-name') && `الاسم: ${value('#brief-name')}`,
      `النشاط أو المتجر: ${business}`,
      `هدفي الآن: ${goal}`,
      value('#brief-platform') && `المنصة: ${value('#brief-platform')}`,
      value('#brief-budget') && `الميزانية الإعلانية الشهرية: ${value('#brief-budget')}`,
      value('#brief-notes') && `تفاصيل إضافية: ${value('#brief-notes')}`
    ].filter(Boolean);
    const brief = `مرحبًا مالك، أود مناقشة مشروعي معك.\n${details.join('\n')}\nأود معرفة الخطوة المناسبة ونطاق العمل.`;
    const link = 'https://wa.me/972593208421?text=' + encodeURIComponent(brief);
    next.href = link;
    window.MGTrack?.('contact_form_submit',{form_id:'brief',lead_goal:goalCode(),lead_platform:platformCode()});
    // Open WhatsApp inside the same click so browsers treat it as user-initiated.
    let opened = null;
    try { opened = window.open(link,'_blank'); if (opened) opened.opener = null; } catch { opened = null; }
    if (opened) markSent('auto_open');
    next.hidden = false;
    next.classList.toggle('is-fallback', Boolean(opened));
    next.innerHTML = opened
      ? 'لم يفتح واتساب؟ اضغط هنا لفتح رسالتك <span aria-hidden="true">↗</span>'
      : 'افتح واتساب وأرسل رسالتك الجاهزة <span aria-hidden="true">↗</span>';
    if (!opened) { next.focus(); next.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}); }
    navigator.clipboard?.writeText?.(brief).catch(()=>{});
    toast(opened ? 'فتحنا واتساب برسالتك الجاهزة. راجعها ثم اضغط إرسال.' : 'رسالتك جاهزة. اضغط الزر الأخضر لفتح واتساب.');
  });
  submit.disabled = false;
}

function initServiceFinder() {
  const options = $$('[data-service-choice]');
  if (!options.length) return;
  const services = {
    launch: {title:'إدارة الحملات الإعلانية', text:'نبدأ صح من أول ريال: نحدد الهدف والجمهور والمنصة، ونطلق اختبارات صغيرة تكشف بسرعة وش يبيع قبل ما نكبّر الميزانية.', url:'services'},
    audit: {title:'مراجعة الحملات وتحليل الأداء', text:'نراجع حساباتك ومبيعات متجرك وهامشك، ونكشف وين يتسرّب الربح: تتبع، أو جمهور، أو رسالة، أو صفحة منتج. وبعدها نصلّح الأهم أولًا.', url:'campaign-audit'},
    strategy: {title:'استراتيجية التسويق ورحلة العميل', text:'نبدأ من منتجك وعميلك وعرضك، ونطلع بخطة واضحة: وش نقول، ولمين، ووين، وأي رقم نحكم فيه على النجاح.', url:'marketing-strategy'}
  };
  options.forEach(button => button.addEventListener('click', () => {
    const service = services[button.dataset.serviceChoice];
    if (!service) return;
    options.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
    $('#finder-result-title').textContent = service.title;
    $('#finder-result-copy').textContent = service.text;
    $('#finder-service-link').href = service.url;
    $('#finder-contact-link').href = 'https://wa.me/972593208421?text=' + encodeURIComponent(`مرحبًا مالك، أود مناقشة ${service.title} لمشروعي.`);
  }));
}

function initPortfolio() {
  const params = new URLSearchParams(window.location.search);
  const validCategory = category => category==='all'||Object.hasOwn(data.platforms,category);
  const clients=[...new Set(data.projects.map(project=>project.client).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
  const state = {category:validCategory(params.get('category'))?params.get('category'):'all',query:params.get('q')||'',client:clients.includes(params.get('client'))?params.get('client'):'all',sort:'performance',limit:6};
  const grid = $('#archive-projects');
  const input = $('#work-search');
  input.value = state.query;
  $('#work-client').innerHTML='<option value="all">جميع العملاء</option>'+clients.map(client=>`<option value="${escapeHtml(client)}">${escapeHtml(client)}</option>`).join('');
  $('#work-client').value=state.client;
  $('#archive-total').textContent = `${models(data.projects.length)} فعليًا`;
  const aliases = {meta:'فيسبوك فيسبوك انستغرام انستجرام ميتا facebook instagram',google:'قوقل جوجل غوغل google',tiktok:'تيك توك تيكتوك tiktok',snapchat:'سناب سنابشات سناب شات snapchat',stores:'متاجر متجر سلة مبيعات تجارة الكترونية salla ecommerce',noon:'نون noon' };
  const ordered = projects => [...projects].sort((a,b)=>state.sort==='name' ? a.title.localeCompare(b.title,'ar') : state.sort==='platform' ? a.category.localeCompare(b.category)||byPerformance(a,b) : byPerformance(a,b));
  const filtered = () => ordered(data.projects.filter(project=>{
    if (state.category!=='all'&&project.category!==state.category) return false;
    if (state.client!=='all'&&project.client!==state.client) return false;
    const haystack = normalize([project.title,project.description,project.client,project.platform,project.originalName,aliases[project.category]].join(' '));
    return normalize(state.query).split(/\s+/).filter(Boolean).every(word=>haystack.includes(word));
  }));
  const updateURL = () => {
    const next = new URL(window.location.href);
    if (state.category==='all') next.searchParams.delete('category'); else next.searchParams.set('category',state.category);
    if (state.query.trim()) next.searchParams.set('q',state.query.trim()); else next.searchParams.delete('q');
    if (state.client==='all') next.searchParams.delete('client'); else next.searchParams.set('client',state.client);
    window.history.replaceState(null,'',next);
  };
  const render = focusNew => {
    const projects = filtered();
    const previousIds = new Set($$('.project-card',grid).map(link=>link.getAttribute('href')));
    const categories = state.category==='all' ? Object.keys(data.platforms) : [state.category];
    const groups = categories.map(key=>({key,items:projects.filter(item=>item.category===key)})).filter(group=>group.items.length);
    const visible = groups.flatMap(group=>group.items.slice(0,state.limit));
    grid.innerHTML = groups.map(group=>collection(group.key,group.items.slice(0,state.limit),group.items.length)).join('');
    window.MalekMotion?.refresh(grid);
    $('#results-count').textContent = projects.length===0 ? 'لا توجد نماذج تطابق بحثك' : state.category==='all' ? `يعرض ${models(projects.length)}${state.query&&projects.length?' تطابق بحثك':''}` : `${data.platforms[state.category].name} · ${models(projects.length)}${state.query&&projects.length?' تطابق بحثك':''}`;
    $('#loaded-count').textContent = projects.length ? `عرض ${number(visible.length)} من ${number(projects.length)}` : '';
    $('#load-more').hidden = visible.length>=projects.length;
    $('#empty-state').hidden = projects.length!==0;
    $('#reset-filters').hidden = state.category==='all'&&!state.query&&state.client==='all';
    if (focusNew) {
      const link = $$('.project-card',grid).find(item=>!previousIds.has(item.getAttribute('href')));
      if (!link) return;
      link.focus({preventScroll:true});
      link.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
    }
    updateURL();
  };
  const reset = () => {
    state.category='all';state.query='';state.client='all';state.limit=6;
    input.value='';
    $('#work-client').value='all';
    renderFilters($('#archive-filters'),state.category,chooseCategory);
    render(false);
  };
  function chooseCategory(category) { state.category=category;state.limit=6;render(false); }
  renderFilters($('#archive-filters'),state.category,chooseCategory);
  input.addEventListener('input',()=>{state.query=input.value;state.limit=6;render(false);});
  $('#work-sort').addEventListener('change',event=>{state.sort=event.target.value;state.limit=6;render(false);});
  $('#work-client').addEventListener('change',event=>{state.client=event.target.value;state.limit=6;render(false);});
  $('#load-more').addEventListener('click',()=>{state.limit+=6;render(true);});
  $('#reset-filters').addEventListener('click',reset);
  $('#empty-reset').addEventListener('click',()=>{reset();input.focus();});
  document.addEventListener('keydown',event=>{
    if (event.key==='/'&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&!/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)&&!$('#media-dialog').open) {
      event.preventDefault();input.focus();
    }
  });
  render(false);
}

function initViewer() {
  const dialog = $('#media-dialog');
  const viewer = $('#viewer-body');
  const zoom = $('#zoom-image');
  const reset = () => { viewer.innerHTML='';viewer.classList.remove('zoomed');zoom.textContent='＋';zoom.setAttribute('aria-label','تكبير الصورة'); };
  const toggleZoom = () => {
    if (!$('img',viewer)) return;
    const enlarged = viewer.classList.toggle('zoomed');
    zoom.textContent = enlarged?'−':'＋';
    zoom.setAttribute('aria-label',enlarged?'تصغير الصورة':'تكبير الصورة');
  };
  const close = () => dialog.close();
  $('#close-viewer').addEventListener('click',close);
  zoom.addEventListener('click',toggleZoom);
  viewer.addEventListener('click',event=>{if(event.target.tagName==='IMG')toggleZoom();});
  dialog.addEventListener('close',reset);
  dialog.addEventListener('click',event=>{if(event.target===dialog)close();});
  return project => {
    reset();
    $('#viewer-title').textContent=project.title.replace(/(\d[\d,.]*×)/g,'\u2066$1\u2069');
    zoom.hidden=project.type==='video';
    $('.viewer-hint',dialog).textContent=project.type==='video'?'استخدم أزرار الفيديو للتحكم · Esc للإغلاق':'اضغط على الصورة للتكبير · Esc للإغلاق';
    const media=document.createElement(project.type==='video'?'video':'img');
    media.src=project.zoom || (project.type!=='video' && /^assets\/originals\//.test(project.image) ? project.image.replace(/^assets\/originals\/(.+)\.[a-z]+$/i,'assets/zoom/$1.webp') : project.image);
    if(project.type==='video') { media.controls=true;media.playsInline=true;media.preload='metadata';media.poster=project.thumbnail; }
    else { media.alt=project.title; }
    viewer.appendChild(media);
    dialog.showModal();
  };
}

function initProject() {
  const staticId = document.body?.dataset?.projectId;
  const requestedId = staticId || new URLSearchParams(window.location.search).get('id');
  const project = (data.allProjects||data.projects).find(item=>item.id===requestedId);
  const container = $('#project-content');
  if(!project) {
    container.innerHTML=`<div class="project-error"><p class="eyebrow">معرض الأعمال</p><h1>هذا النموذج غير موجود.</h1><p>يمكنك استكشاف بقية الأعمال من المعرض.</p><a class="button button-gold" href="portfolio">العودة إلى المعرض ${arrow}</a></div>`;
    return;
  }
  if (!staticId && project.url && typeof window.location.replace==='function') {
    window.location.replace(project.url);
    return;
  }
  if (container.dataset.prerendered==='true') {
    const show=initViewer();
    $$('[data-open-media]',container).forEach(button=>button.addEventListener('click',event=>{event.preventDefault();show(project);}));
    return;
  }
  const platform = data.platforms[project.category];
  document.title=`${project.title} — Malek Salah`;
  $('meta[name="description"]').setAttribute('content',project.description);
  const show = initViewer();
  const stage = project.type==='video'
    ? `<div class="project-stage is-video"><video controls playsinline preload="metadata" poster="${escapeHtml(project.thumbnail)}" aria-label="${escapeHtml(project.title)}"><source src="${escapeHtml(project.image)}" type="video/mp4">متصفحك لا يدعم تشغيل الفيديو.</video></div>`
    : `<div class="project-stage"><button class="report-image-button" data-open-media aria-label="عرض التقرير بالحجم الكامل"><img src="${escapeHtml(project.image)}" alt="${escapeHtml(project.title)} — التقرير الأصلي" width="${project.width}" height="${project.height}"></button><button class="stage-expand" data-open-media>↗ عرض بالحجم الكامل</button></div>`;
  const related=data.projects.filter(item=>item.id!==project.id&&item.category===project.category).sort((a,b)=>byPerformance(a,b)).slice(0,3);
  container.innerHTML=`<a class="breadcrumb" href="portfolio?category=${project.category}">معرض الأعمال <span>／</span> ${escapeHtml(platform.name)}</a><div class="project-title-row"><div><p class="project-category-label" style="--platform-color:${platform.color}"><span></span><bdi>${escapeHtml(platform.en)}</bdi> · ${escapeHtml(project.recordType||'صورة تقرير')}</p><h1>${escapeHtml(project.title)}</h1></div><a class="button button-outline" href="https://wa.me/972593208421?text=%D9%85%D8%B1%D8%AD%D8%A8%D9%8B%D8%A7%20%D9%85%D8%A7%D9%84%D9%83%D8%8C%20%D8%A3%D9%88%D8%AF%20%D8%A7%D9%84%D8%A7%D8%B3%D8%AA%D9%81%D8%B3%D8%A7%D8%B1%20%D8%B9%D9%86%20%D8%AE%D8%AF%D9%85%D8%A7%D8%AA%D9%83%20%D8%A7%D9%84%D8%AA%D8%B3%D9%88%D9%8A%D9%82%D9%8A%D8%A9%20%D9%88%D9%85%D9%86%D8%A7%D9%82%D8%B4%D8%A9%20%D9%85%D8%B4%D8%B1%D9%88%D8%B9%D9%8A." target="_blank" rel="noopener noreferrer">ناقش مشروعك ${arrow}</a></div><dl class="project-metadata"><div><dt>المنصة / الفئة</dt><dd>${escapeHtml(platform.en)}</dd></div><div><dt>نوع النموذج</dt><dd>${escapeHtml(project.recordType||'لقطة من التقرير الأصلي')}</dd></div><div><dt>الفترة</dt><dd>${escapeHtml(project.period)}</dd></div></dl>${resultMetric(project)}${stage}<div class="stage-caption"><span>${project.type==='video'?'تسجيل من ملفات معرض الأعمال.':'الصورة الأصلية، متاحة للتكبير وقراءة التفاصيل.'}</span><a href="${escapeHtml(project.image)}" target="_blank" rel="noopener noreferrer">فتح الملف الأصلي ↗</a></div><div class="project-detail-grid"><div><p class="eyebrow muted-eyebrow">عن هذا النموذج</p><h2>العمل من الداخل.</h2><p>${escapeHtml(project.description)}</p><div class="source-filename">اسم الملف في مكتبة الأعمال: <bdi>${escapeHtml(project.originalName)}</bdi></div></div><div><p class="eyebrow muted-eyebrow">ماذا تعرض الصورة؟</p><h2>قراءة النتيجة.</h2><p>${escapeHtml(project.reading)}</p>${project.note?`<p class="detail-note">${escapeHtml(project.note)}</p>`:''}</div></div><section class="related-section"><div class="section-heading"><h2>استكشف أيضًا.</h2><a class="text-link" href="portfolio?category=${project.category}">أعمال ${escapeHtml(platform.name)} ${arrow}</a></div><div class="projects-grid">${related.map(card).join('')}</div></section>`;
  $$('[data-open-media]',container).forEach(button=>button.addEventListener('click',()=>show(project)));
}


/* MG_TRACKING — pushes clean events to dataLayer for Google Tag Manager.
   Never sends names, phone numbers, store links or message text. */
(() => {
  const page = document.body.dataset.page || 'other';
  const blank = {cta_location:undefined,cta_type:undefined,service_name:undefined,form_id:undefined,lead_goal:undefined,lead_platform:undefined,send_method:undefined,work_id:undefined,work_platform:undefined,link_domain:undefined};
  const track = (event, params={}) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({...blank, ...params, event, page_type:page});
  };
  window.MGTrack = track;
  const locate = link => {
    const explicit = link.closest('[data-cta]');
    if (explicit) return explicit.dataset.cta;
    const map = [['.nav-cta','header'],['.mobile-dock','mobile_dock'],['.hero','hero'],['.content-hero','page_hero'],['.proof-section','results'],['.services-intro','services_intro'],['.finder-panel','service_finder'],['.contact-section','contact_section'],['.mini-contact','page_footer_cta'],['.project-title-row','work_header'],['.site-footer','footer'],['.reading-content','page_body']];
    for (const [selector,name] of map) if (link.closest(selector)) return name;
    return 'body';
  };
  const ctaType = href => {
    let text = '';
    try { text = new URL(href).searchParams.get('text') || ''; } catch {}
    if (/مراجعة مجانية/.test(text)) return 'free_review';
    if (/مراجعة الحملات|تحليل/.test(text)) return 'audit';
    return 'consultation';
  };
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a[href]');
    if (!link || link.id === 'brief-next') return;
    const href = link.href;
    if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) {
      const location = link.matches('[aria-label*="رقم واتساب"]') ? 'phone_number' : locate(link);
      track('whatsapp_click',{cta_location:location,cta_type:ctaType(href),service_name:document.body.dataset.service});
      if (page === 'service') track('service_cta_click',{cta_location:location,service_name:document.body.dataset.service,link_domain:'wa.me'});
    } else if (href.startsWith('tel:')) {
      track('phone_click',{cta_location:locate(link)});
    } else if (href.startsWith('mailto:')) {
      track('email_click',{cta_location:locate(link)});
    }
  }, true);
  if (page === 'project' && document.body.dataset.projectId) {
    track('portfolio_view',{work_id:document.body.dataset.projectId,work_platform:document.body.dataset.workPlatform});
  }
})();

initNavigation();
initPlatformStrip();
initServiceFinder();
initBrief();

const loadCatalogue = () => fetch('projects.json', {cache:'no-cache'})
  .then(response=>{if(!response.ok)throw new Error('Project catalogue unavailable');return response.json();})
  .then(result=>{
    if(!Array.isArray(result.projects)||!result.platforms)throw new Error('Invalid project catalogue');
    result.allProjects=result.projects;
    result.projects=result.projects.filter(project=>!project.hidden);
    data=result;
    if(document.body.dataset.page==='home')initHome();
    if(document.body.dataset.page==='portfolio')initPortfolio();
    if(document.body.dataset.page==='project')initProject();
  })
  .catch(()=>{
    $$('.loading-message').forEach(element=>{
      element.classList.add('error');
      element.textContent='تعذر تحميل الأعمال. أعد تحميل الصفحة للمحاولة مجددًا.';
    });
  });

const page = document.body.dataset.page;
const currentProject = $('#current-project');
if (page === 'project' && currentProject) {
  try {
    data = {projects:[JSON.parse(currentProject.textContent)],platforms:{}};
    initProject();
  } catch { loadCatalogue(); }
} else if (page === 'home' && !$('#home-projects')) {
  // the full gallery lives on /portfolio; nothing to load on the home page
} else if (page === 'home' && typeof IntersectionObserver !== 'undefined') {
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      loadCatalogue();
    }
  }, {rootMargin:'600px'});
  observer.observe($('#work'));
} else if (['home','portfolio','project'].includes(page)) loadCatalogue();

if(typeof module!=='undefined')module.exports={normalize,escapeHtml};
