'use strict';

const PAGES = [
  {name:'Home',path:'/',type:'main'},
  {name:'Our Company',path:'/studio/',type:'main'},
  {name:'Process',path:'/process/',type:'main'},
  {name:'Projects',path:'/project/',type:'main'},
  {name:'Project Enquiry',path:'/project-enquiry/',type:'main'},
  {name:'Contact',path:'/contact/',type:'main'},
  {name:'Terms & Conditions',path:'/terms-and-conditions/',type:'main'},
  {name:'Privacy Policy',path:'/privacy-policy/',type:'main'},
  {name:'Aruma',path:'/projects/aruma/',type:'project'},
  {name:'Bajo El Sol',path:'/projects/bajo-el-sol/',type:'project'},
  {name:'Bal Harbour',path:'/projects/bal-harbour/',type:'project'},
  {name:'Bluejay',path:'/projects/bluejay/',type:'project'},
  {name:'Driver Crt',path:'/projects/driver-crt/',type:'project'},
  {name:'Glass House Mountains',path:'/projects/glass-house-mountains/',type:'project'},
  {name:'Guyra Projects',path:'/projects/guyra-projects/',type:'project'},
  {name:'Ikkina',path:'/projects/ikkina/',type:'project'},
  {name:'Keppel',path:'/projects/keppel/',type:'project'},
  {name:'Mallawa',path:'/projects/mallawa/',type:'project'},
  {name:'Murlong',path:'/projects/murlong/',type:'project'},
  {name:'Nalu',path:'/projects/nalu/',type:'project'},
  {name:'Ohana Beach House',path:'/projects/ohana-beach-house/',type:'project'},
  {name:'Rutledge',path:'/projects/rutledge/',type:'project'},
  {name:'Sandpiper',path:'/projects/sandpiper/',type:'project'},
  {name:'The Black Pearl',path:'/projects/the-black-pearl/',type:'project'},
  {name:'The Breeze House',path:'/projects/the-breeze-house/',type:'project'},
  {name:'The Kembali',path:'/projects/the-kembali/',type:'project'},
  {name:'The Loft House',path:'/projects/the-loft-house/',type:'project'}
];

const state = {
  view:'overview', page:null, textMode:false, mediaMode:false, selected:null,
  drafts:Object.create(null), uploaded:[], previewUrl:null, toastTimer:null,
  filter:'all', search:'', mediaPage:'/', token:null
};
const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => Array.from(root.querySelectorAll(selector));
const loginView=$('#login-view'), app=$('#cms-app'), iframe=$('#site-preview');
const mediaInput=$('#media-file-input'), libraryInput=$('#library-file-input');
const API_BASE='https://backend-ten-mauve-26.vercel.app';
const TEXT_SELECTOR='h1,h2,h3,h4,h5,h6,p,li,blockquote,label,figcaption,[role="text"],.text-size-regular,.text-size-tiny,[class*="heading-style-"]';

function sectionKey(path){return 'page_'+Array.from(path).map(ch=>ch.codePointAt(0).toString(16)).join('_')}
function textElements(doc){return $$(TEXT_SELECTOR,doc).filter(el=>el.textContent.trim()&&!el.closest('script,style,noscript,svg,template'))}
function snapshotPage(doc){
  return {
    texts:textElements(doc).map(el=>el.textContent),
    media:$$('img,video',doc).map(el=>({
      src:el.tagName==='VIDEO'?(el.querySelector('source')?.src||el.currentSrc||el.getAttribute('src')||''):(el.currentSrc||el.getAttribute('src')||el.getAttribute('data-src')||el.getAttribute('data-lazy-src')||''),
      alt:el.getAttribute('alt')||'',poster:el.getAttribute('poster')||''
    }))
  };
}
function applySnapshot(doc,data){
  if(!data||typeof data!=='object')return;
  const texts=textElements(doc),media=$$('img,video',doc);
  (Array.isArray(data.texts)?data.texts:[]).forEach((value,index)=>{if(typeof value==='string'&&texts[index])texts[index].textContent=value});
  (Array.isArray(data.media)?data.media:[]).forEach((item,index)=>{
    const el=media[index];if(!el||!item)return;
    if(item.src){if(el.tagName==='VIDEO'){const source=el.querySelector('source');if(source)source.src=item.src;else el.src=item.src;el.load()}else{el.src=item.src;el.removeAttribute('srcset');el.removeAttribute('data-src')}}
    if(el.tagName==='IMG'&&typeof item.alt==='string')el.alt=item.alt;
    if(el.tagName==='VIDEO'&&typeof item.poster==='string')el.poster=item.poster;
  });
}
async function apiRequest(path,options={}){
  const headers=new Headers(options.headers||{});headers.set('Accept','application/json');
  if(state.token)headers.set('Authorization',`Bearer ${state.token}`);
  if(options.body&&!(options.body instanceof FormData))headers.set('Content-Type','application/json');
  const response=await fetch(API_BASE+path,{...options,headers,credentials:'include',cache:'no-store'});
  const raw=await response.text();let payload={};try{payload=raw?JSON.parse(raw):{}}catch(_){payload={detail:raw}}
  if(!response.ok)throw new Error(payload.detail||`Request failed (${response.status})`);
  return payload;
}
async function bootstrapSitePages(){
  let inserted=0;
  for(let start=0;start<PAGES.length;start+=5){
    const batch=await Promise.all(PAGES.slice(start,start+5).map(async page=>{
      const response=await fetch(page.path,{cache:'no-store'});if(!response.ok)throw new Error(`Could not read ${page.path}`);
      const parsed=new DOMParser().parseFromString(await response.text(),'text/html');
      return {section_key:sectionKey(page.path),content_type:'section',title:page.name,data:snapshotPage(parsed),is_published:true};
    }));
    const result=await apiRequest('/api/cms/content/bootstrap',{method:'POST',body:JSON.stringify({items:batch})});
    inserted+=result.inserted_count||0;
  }
  return inserted;
}

function showToast(message){
  const toast=$('#toast'); toast.textContent=message; toast.classList.add('is-visible');
  clearTimeout(state.toastTimer); state.toastTimer=setTimeout(()=>toast.classList.remove('is-visible'),4200);
}
function pageByPath(path){return PAGES.find(p=>p.path===path)||PAGES[0]}
function pageIcon(page){return page.type==='project'?'▱':(page.path==='/'?'⌂':'▤')}
function setActiveNav(view){
  $$('.nav-item').forEach(button=>button.classList.toggle('is-active',button.dataset.view===view || (view==='editor'&&button.dataset.view==='pages')));
}
function setView(view){
  state.view=view;
  ['overview','pages','media','editor'].forEach(name=>{const el=$(`#${name}-view`);el.hidden=name!==view;});
  setActiveNav(view);
  const labels={overview:'Overview',pages:'Pages',media:'Media library',editor:state.page?state.page.name:'Editor'};
  $('#topbar-label').textContent=labels[view]||'Overview';
  if(view==='media') loadLibraryPage(state.mediaPage);
  window.scrollTo({top:0,behavior:'smooth'});
}
function renderSidebar(){
  const target=$('#sidebar-pages');target.replaceChildren();
  PAGES.forEach(page=>{
    const button=document.createElement('button');button.className='sidebar-page';button.title=page.name;button.innerHTML=`<span class="page-mini-icon">${pageIcon(page)}</span><span></span>`;button.lastElementChild.textContent=page.name;
    button.addEventListener('click',()=>openEditor(page));target.append(button);
  });
}
function pageCard(page,compact=false){
  const button=document.createElement('button');button.className=compact?'recent-card':'page-card';
  const route=page.path==='/'?'/':page.path;
  button.innerHTML=`<span class="route-dot">${pageIcon(page)}</span><strong></strong><small></small><span class="card-arrow" aria-hidden="true">↗</span>`;
  $('strong',button).textContent=page.name;$('small',button).textContent=route;
  button.addEventListener('click',()=>openEditor(page));return button;
}
function renderRecent(){
  const recent=['/','/studio/','/process/','/project/'].map(pageByPath);const target=$('#recent-pages');target.replaceChildren(...recent.map(p=>pageCard(p,true)));
}
function renderPages(){
  const target=$('#all-pages');target.replaceChildren();
  const filtered=PAGES.filter(page=>{
    const category=state.filter==='all'||page.type===state.filter;
    const query=(page.name+' '+page.path).toLowerCase().includes(state.search.toLowerCase());
    return category&&query;
  });
  if(!filtered.length){target.innerHTML='<div class="empty-state">No pages match that search.</div>';return;}
  let prev='';
  filtered.forEach(page=>{
    const group=page.type==='project'?'PROJECT DETAIL PAGES':'MAIN SITE PAGES';
    if(group!==prev){const label=document.createElement('div');label.className='page-group-label';label.textContent=group;target.append(label);prev=group;}
    target.append(pageCard(page));
  });
}
function openEditor(page){
  state.page=page;state.textMode=false;state.mediaMode=false;state.selected=null;
  $('#editor-title').textContent=page.name;$('#editor-path').textContent=page.path;
  $('#edit-text-toggle').classList.remove('is-on');$('#select-media-toggle').classList.remove('is-on');
  $('#edit-text-toggle').setAttribute('aria-pressed','false');$('#select-media-toggle').setAttribute('aria-pressed','false');
  $('#selection-hint').textContent='Choose an image or video';
  updateMediaButtons();
  setView('editor');
  $('#draft-state-text').textContent='Loading saved content…';
  const url=page.path+(page.path.includes('?')?'&':'?')+'cmsPreview=1';
  iframe.src=url;
  iframe.onload=()=>{
    if(state.previewUrl)URL.revokeObjectURL(state.previewUrl);
    state.previewUrl=null;
    const doc=getFrameDoc();
    apiRequest(`/api/cms/content/${encodeURIComponent(sectionKey(page.path))}/draft`).then(record=>{
      applySnapshot(doc,record.data);$('#draft-state-text').textContent=record.is_published?'Published version':'Saved draft';
      attachPreview();
    }).catch(error=>{
      $('#draft-state-text').textContent=error.message.includes('404')?'No saved changes':'Could not load saved changes';
      attachPreview();
    });
  };
}
function getFrameDoc(){try{return iframe.contentDocument||iframe.contentWindow.document}catch(_){return null}}
function attachPreview(){
  const doc=getFrameDoc();if(!doc||!doc.body)return;
  state.selected=null;
  const style=doc.createElement('style');style.id='tandz-cms-preview-style';
  style.textContent='.cms-admin-picked{outline:3px solid #3978ca!important;outline-offset:2px!important;cursor:crosshair!important}.cms-media-mode img,.cms-media-mode video{cursor:crosshair!important}.cms-text-mode h1,.cms-text-mode h2,.cms-text-mode h3,.cms-text-mode h4,.cms-text-mode h5,.cms-text-mode h6,.cms-text-mode p,.cms-text-mode li,.cms-text-mode blockquote,.cms-text-mode [role="text"],.cms-text-mode .text-size-regular,.cms-text-mode .text-size-tiny,.cms-text-mode [class*="heading-style-"]{cursor:text!important}.cms-text-mode h1:hover,.cms-text-mode h2:hover,.cms-text-mode h3:hover,.cms-text-mode h4:hover,.cms-text-mode h5:hover,.cms-text-mode h6:hover,.cms-text-mode p:hover,.cms-text-mode li:hover,.cms-text-mode blockquote:hover,.cms-text-mode [role="text"]:hover,.cms-text-mode .text-size-regular:hover,.cms-text-mode .text-size-tiny:hover,.cms-text-mode [class*="heading-style-"]:hover{outline:2px dashed #3978ca!important;outline-offset:3px!important}.cms-preview-added-asset{display:block;max-width:min(82vw,900px);height:auto;margin:28px auto;padding:8px;border:1px dashed #7b9ac3;background:#f5f8fd}.cms-preview-added-asset video{width:100%;max-height:70vh}.cms-text-editing{outline:2px solid #073b8c!important;outline-offset:3px!important;cursor:text!important;background-color:rgba(221,234,255,.16)!important}';
  doc.head.append(style);
  doc.addEventListener('click',handleFrameClick,true);
  doc.body.contentEditable='false';
  doc.body.classList.remove('cms-text-mode');
  doc.querySelectorAll('[contenteditable="true"]').forEach(el=>{el.removeAttribute('contenteditable');el.classList.remove('cms-text-editing');});
  doc.body.spellcheck=true;
  doc.body.classList.toggle('cms-media-mode',state.mediaMode);
  renderCurrentMedia();
  $('#preview-locale').textContent=(doc.documentElement.lang||'en').toLowerCase().startsWith('el')?'ΕΛΛΗΝΙΚΑ':'ENGLISH';
}
function handleFrameClick(event){
  const doc=getFrameDoc();if(!doc)return;
  if(state.mediaMode){
    const media=event.target.closest('img,video');
    if(media){event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();selectFrameMedia(media);return;}
    if(event.target.closest('a')){event.preventDefault();event.stopPropagation();return;}
  }
  if(state.textMode){
    const active=event.target.closest('[contenteditable="true"]');
    if(active)return;
    const editable=event.target.closest('h1,h2,h3,h4,h5,h6,p,li,blockquote,label,figcaption,[role="text"],.text-size-regular,.text-size-tiny,[class*="heading-style-"]');
    if(!editable||!editable.textContent.trim())return;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation();
    doc.querySelectorAll('.cms-text-editing').forEach(el=>{el.removeAttribute('contenteditable');el.classList.remove('cms-text-editing');});
    editable.setAttribute('contenteditable','true');editable.classList.add('cms-text-editing');editable.focus();
    const range=doc.createRange();range.selectNodeContents(editable);
    const selection=iframe.contentWindow.getSelection();selection.removeAllRanges();selection.addRange(range);
    showToast('Type to replace the selected text. When finished, choose Save draft.');
  }
}
function selectFrameMedia(media){
  const doc=getFrameDoc();if(!doc)return;
  $$('.cms-admin-picked',doc).forEach(el=>el.classList.remove('cms-admin-picked'));
  state.selected=media;media.classList.add('cms-admin-picked');
  $('#selection-hint').textContent=(media.tagName==='VIDEO'?'Video':'Image')+' selected';
  updateMediaButtons();renderCurrentMedia();
}
function updateMediaButtons(){
  const available=!!state.selected&&state.selected.isConnected;
  $('#replace-media').disabled=!available;$('#delete-media').disabled=!available;
}
function getMediaTitle(el){
  const src=el.currentSrc||el.getAttribute('src')||el.getAttribute('data-src')||el.getAttribute('poster')||'';
  let path='';try{path=new URL(src,iframe.contentWindow.location.href).pathname.split('/').pop()}catch(_){path=src.split('/').pop()}
  return el.getAttribute('alt')||el.getAttribute('aria-label')||decodeURIComponent(path||'Site media').slice(0,48)||'Site media';
}
function getFrameMedia(){const doc=getFrameDoc();return doc?$$('img,video',doc):[]}
function renderCurrentMedia(){
  const target=$('#current-media-list');target.replaceChildren();
  const items=getFrameMedia();$('#current-media-count').textContent=String(items.length);
  if(!items.length){target.innerHTML='<p class="empty-small">No image or video elements found on this page.</p>';return;}
  items.slice(0,60).forEach((media,index)=>{
    const button=document.createElement('button');button.className='current-media-row'+(state.selected===media?' is-selected':'');button.type='button';
    const thumb=media.tagName==='VIDEO'?'<span class="row-video">▶</span>':'<img alt="">';
    button.innerHTML=thumb+'<span class="row-copy"><strong></strong><small></small></span>';
    if(media.tagName!=='VIDEO')$('img',button).src=media.currentSrc||media.src||media.getAttribute('data-src')||'';
    $('strong',button).textContent=getMediaTitle(media);$('small',button).textContent=media.tagName==='VIDEO'?'VIDEO':`IMAGE · ${index+1}`;
    button.addEventListener('click',()=>{const doc=getFrameDoc();state.textMode=false;if(doc){doc.body.classList.remove('cms-text-mode');doc.querySelectorAll('[contenteditable="true"]').forEach(el=>{el.removeAttribute('contenteditable');el.classList.remove('cms-text-editing');});}$('#edit-text-toggle').classList.remove('is-on');$('#edit-text-toggle').setAttribute('aria-pressed','false');if(!state.mediaMode){state.mediaMode=true;$('#select-media-toggle').classList.add('is-on');$('#select-media-toggle').setAttribute('aria-pressed','true');if(doc)doc.body.classList.add('cms-media-mode');}selectFrameMedia(media);});target.append(button);
  });
  if(items.length>60){const more=document.createElement('p');more.className='empty-small';more.textContent=`And ${items.length-60} more visuals`;target.append(more);}
}
function setMode(which){
  const doc=getFrameDoc();if(!doc)return;
  if(which==='text'){
    state.textMode=!state.textMode;if(state.textMode)state.mediaMode=false;
    $('#edit-text-toggle').classList.toggle('is-on',state.textMode);$('#edit-text-toggle').setAttribute('aria-pressed',String(state.textMode));
    $('#select-media-toggle').classList.toggle('is-on',state.mediaMode);$('#select-media-toggle').setAttribute('aria-pressed',String(state.mediaMode));
    doc.body.contentEditable='false';doc.body.classList.toggle('cms-text-mode',state.textMode);doc.body.classList.toggle('cms-media-mode',state.mediaMode);
    doc.querySelectorAll('[contenteditable="true"]').forEach(el=>{el.removeAttribute('contenteditable');el.classList.remove('cms-text-editing');});
    showToast(state.textMode?'Edit mode on: click a heading or paragraph in the preview, type, then Save draft.':'Text edit mode is off.');
  }else{
    state.mediaMode=!state.mediaMode;if(state.mediaMode)state.textMode=false;
    state.selected=null;doc.body.contentEditable='false';doc.body.classList.remove('cms-text-mode');doc.body.classList.toggle('cms-media-mode',state.mediaMode);
    doc.querySelectorAll('[contenteditable="true"]').forEach(el=>{el.removeAttribute('contenteditable');el.classList.remove('cms-text-editing');});
    $('#select-media-toggle').classList.toggle('is-on',state.mediaMode);$('#select-media-toggle').setAttribute('aria-pressed',String(state.mediaMode));
    $('#edit-text-toggle').classList.toggle('is-on',state.textMode);$('#edit-text-toggle').setAttribute('aria-pressed',String(state.textMode));
    $('#selection-hint').textContent=state.mediaMode?'Click a page image or video':'Choose an image or video';
    updateMediaButtons();renderCurrentMedia();
    showToast(state.mediaMode?'Media select mode is on. Select an image or video in the page preview.':'Media select mode is off.');
  }
}
function fileUrl(file){return URL.createObjectURL(file)}
function makeMediaElement(file,url,old=null){
  const isVideo=file.type.startsWith('video/');const doc=getFrameDoc();let node;
  if(isVideo){node=doc.createElement('video');node.controls=true;node.playsInline=true;node.preload='metadata';node.setAttribute('aria-label',file.name);}
  else{node=doc.createElement('img');node.alt=old?.getAttribute('alt')||file.name;node.loading='lazy';}
  node.src=url;
  if(old){
    node.className=old.className.replace(/\bcms-admin-picked\b/g,'').trim();
    if(old.getAttribute('style'))node.setAttribute('style',old.getAttribute('style'));
    if(old.getAttribute('width'))node.setAttribute('width',old.getAttribute('width'));
    if(old.getAttribute('height'))node.setAttribute('height',old.getAttribute('height'));
    old.replaceWith(node);
  }else{
    node.className='cms-preview-added-asset';
    const target=doc.querySelector('.main-wrapper')||doc.body;target.append(node);
  }
  return node;
}
async function processMediaFile(file,fromLibrary=false){
  if(!file)return;
  if(!file.type.startsWith('image/')&&!file.type.startsWith('video/')){showToast('Please choose an image or video file.');return;}
  if(file.size>150*1024*1024){showToast('This preview accepts files up to 150 MB.');return;}
  const pagePath=fromLibrary?state.mediaPage:(state.page?.path||state.mediaPage);
  const form=new FormData();form.append('file',file);form.append('section_key',sectionKey(pagePath));form.append('alt_text',file.name);form.append('bind_to_content','false');
  let media;
  try{media=await apiRequest('/api/media/upload',{method:'POST',body:form})}
  catch(error){showToast(`Upload failed: ${error.message}`);return}
  const url=media.media.public_url;state.uploaded.push({name:file.name,type:file.type,url,page:pagePath});
  if(!fromLibrary){
    const doc=getFrameDoc();if(!doc){showToast('Open a page preview before adding media.');URL.revokeObjectURL(url);return;}
    if(state.selected&&state.selected.isConnected){state.selected=makeMediaElement(file,url,state.selected);state.selected.classList.add('cms-admin-picked');}
    else{state.textMode=false;doc.body.contentEditable='false';state.selected=makeMediaElement(file,url,null);state.selected.classList.add('cms-admin-picked');state.mediaMode=true;doc.body.classList.add('cms-media-mode');$('#edit-text-toggle').classList.remove('is-on');$('#edit-text-toggle').setAttribute('aria-pressed','false');$('#select-media-toggle').classList.add('is-on');$('#select-media-toggle').setAttribute('aria-pressed','true');}
    renderCurrentMedia();updateMediaButtons();$('#selection-hint').textContent=(file.type.startsWith('video/')?'Video':'Image')+' preview added';
    showToast(`${file.name} uploaded to the media library. Save the page draft to keep this change.`);
  }else{
    renderMediaGrid([],`Uploaded ${file.name} to the persistent media library.`);
    showToast(`${file.name} uploaded and stored in Supabase Storage.`);
  }
  if(state.view==='media')renderMediaGrid([],`Persistent uploads during this session: ${state.uploaded.length}.`);
}
function deleteSelected(){
  if(!state.selected||!state.selected.isConnected)return;
  const name=getMediaTitle(state.selected);state.selected.remove();state.selected=null;$('#selection-hint').textContent='Choose an image or video';updateMediaButtons();renderCurrentMedia();showToast(`Removed “${name}” from the preview. This does not delete the live-site file.`);
}
function cleanDraftHtml(doc){
  const copy=doc.body.cloneNode(true);copy.removeAttribute('contenteditable');copy.classList.remove('cms-media-mode','cms-text-mode');
  $$('[contenteditable],.cms-text-editing',copy).forEach(el=>{el.removeAttribute('contenteditable');el.classList.remove('cms-text-editing');});
  $$('.cms-text-editing',copy).forEach(el=>el.classList.remove('cms-text-editing'));
  $$('.cms-admin-picked',copy).forEach(el=>el.classList.remove('cms-admin-picked'));
  $('#tandz-cms-preview-style',doc)?.remove();
  const result=copy.innerHTML;
  const style=doc.createElement('style');style.id='tandz-cms-preview-style';style.textContent='.cms-admin-picked{outline:3px solid #3978ca!important;outline-offset:2px!important;cursor:crosshair!important}.cms-media-mode img,.cms-media-mode video{cursor:crosshair!important}.cms-preview-added-asset{display:block;max-width:min(82vw,900px);height:auto;margin:28px auto;padding:8px;border:1px dashed #7b9ac3;background:#f5f8fd}.cms-preview-added-asset video{width:100%;max-height:70vh}';doc.head.append(style);
  return result;
}
async function saveDraft(isPublished=false){
  const doc=getFrameDoc();if(!doc||!state.page)return;
  if(state.textMode){state.textMode=false;doc.body.contentEditable='false';doc.body.classList.remove('cms-text-mode');doc.querySelectorAll('[contenteditable="true"]').forEach(el=>{el.removeAttribute('contenteditable');el.classList.remove('cms-text-editing');});$('#edit-text-toggle').classList.remove('is-on');$('#edit-text-toggle').setAttribute('aria-pressed','false');}
  try{
    $('#save-draft').disabled=true;$('#publish-button').disabled=true;
    const result=await apiRequest(`/api/cms/content/${encodeURIComponent(sectionKey(state.page.path))}`,{
      method:'PUT',body:JSON.stringify({content_type:'section',title:state.page.name,data:snapshotPage(doc),is_published:isPublished})
    });
    $('#draft-state-text').textContent=isPublished?'Published':'Saved draft';
    showToast(isPublished?'Changes published to the live site.':'Draft saved to the database. Publish when ready.');
    return result;
  }catch(error){showToast(`Could not save changes: ${error.message}`)}
  finally{$('#save-draft').disabled=false;$('#publish-button').disabled=false;}
}
function renderMediaGrid(items=[],message=''){
  const grid=$('#media-grid');grid.replaceChildren();
  $('#media-count').textContent=state.uploaded.length?`${state.uploaded.length} temporary upload${state.uploaded.length===1?'':'s'}`:'Page media';
  $('#media-subtitle').textContent=message||'Media is previewed locally and is not uploaded to a server.';
  state.uploaded.forEach(upload=>{
    const card=document.createElement('article');card.className='media-card';const thumb=document.createElement('div');thumb.className='media-thumb'+(upload.type.startsWith('video/')?' video-thumb':'');
    if(upload.type.startsWith('video/')){thumb.textContent='▶';}else{const img=document.createElement('img');img.src=upload.url;img.alt='';thumb.append(img);}
    const meta=document.createElement('div');meta.className='media-meta';const title=document.createElement('strong');title.textContent=upload.name;const detail=document.createElement('small');detail.textContent=(upload.type.startsWith('video/')?'VIDEO':'IMAGE')+' · TEMPORARY';meta.append(title,detail);card.append(thumb,meta);grid.append(card);
  });
  items.forEach(item=>{
    const card=document.createElement('article');card.className='media-card';const thumb=document.createElement('div');thumb.className='media-thumb'+(item.type==='video'?' video-thumb':'');
    if(item.type==='video')thumb.textContent='▶';else{const img=document.createElement('img');img.src=item.src;img.alt='';img.loading='lazy';thumb.append(img);}
    const meta=document.createElement('div');meta.className='media-meta';const title=document.createElement('strong');title.textContent=item.title;const detail=document.createElement('small');detail.textContent=(item.type==='video'?'VIDEO':'IMAGE')+' · '+state.mediaPage;meta.append(title,detail);
    const actions=document.createElement('div');actions.className='media-actions';const button=document.createElement('button');button.className='button button-outline';button.textContent='Open page editor';button.addEventListener('click',()=>openEditor(pageByPath(state.mediaPage)));actions.append(button);card.append(thumb,meta,actions);grid.append(card);
  });
  if(!state.uploaded.length&&!items.length){const empty=document.createElement('div');empty.className='media-empty';empty.textContent=message||'No image or video elements found on this page.';grid.append(empty);}
}
async function loadLibraryPage(path){
  if(!$('#media-view')||$('#media-view').hidden)return;
  state.mediaPage=path;$('#media-page-select').value=path;
  renderMediaGrid([],`Loading media references for ${path}…`);
  try{
    const response=await fetch(path,{cache:'no-store'});if(!response.ok)throw new Error('Page unavailable');
    const html=await response.text();const parsed=new DOMParser().parseFromString(html,'text/html');const found=[];const seen=new Set();
    parsed.querySelectorAll('img,video,source').forEach(el=>{
      let src=el.getAttribute('src')||el.getAttribute('data-src')||el.getAttribute('data-lazy-src')||el.getAttribute('poster');
      if(!src||src.startsWith('data:')||src.startsWith('blob:'))return;
      try{src=new URL(src,response.url||location.origin+path).href}catch(_){return;}
      if(seen.has(src))return;seen.add(src);
      found.push({src,title:el.getAttribute('alt')||el.getAttribute('aria-label')||src.split('/').pop().split('?')[0]||'Site media',type:el.tagName==='VIDEO'||el.tagName==='SOURCE'&&el.closest('video')?'video':'image'});
    });
    const saved=await apiRequest(`/api/media?section_key=${encodeURIComponent(sectionKey(path))}`);
    const uploaded=(saved.items||[]).map(item=>({src:item.public_url,title:item.alt_text||item.file_name,type:item.media_kind}));
    renderMediaGrid([...uploaded,...found].slice(0,48),`${uploaded.length} saved upload${uploaded.length===1?'':'s'} and ${found.length} page media reference${found.length===1?'':'s'}. Choose “Open page editor” to edit this page.`);
  }catch(error){renderMediaGrid([],`Could not read media from this page: ${error.message}`);}
}
function initMediaSelect(){
  const select=$('#media-page-select');PAGES.forEach(page=>{const option=document.createElement('option');option.value=page.path;option.textContent=page.name;select.append(option);});select.value='/';
}

$('#login-form').addEventListener('submit',async event=>{
  event.preventDefault();if(!event.currentTarget.reportValidity())return;
  const submit=$('#login-form button[type="submit"]');submit.disabled=true;
  try{
    const auth=await apiRequest('/api/auth/login',{method:'POST',body:JSON.stringify({username:$('#admin-email').value.trim(),password:$('#admin-password').value})});
    state.token=auth.access_token;loginView.hidden=true;app.hidden=false;renderSidebar();renderRecent();renderPages();initMediaSelect();setView('overview');
    showToast('Signed in securely. Checking database content…');
    bootstrapSitePages().then(inserted=>{if(inserted)showToast(`Saved ${inserted} website pages to the database.`)}).catch(error=>showToast(`Page initialization did not finish: ${error.message}`));
  }catch(error){showToast(`Sign in failed: ${error.message}`)}
  finally{submit.disabled=false}
});
$$('.nav-item').forEach(button=>button.addEventListener('click',()=>setView(button.dataset.view)));
$$('[data-view="pages"].text-button').forEach(button=>button.addEventListener('click',()=>setView('pages')));
$$('.filter-chip').forEach(button=>button.addEventListener('click',()=>{$$('.filter-chip').forEach(el=>el.classList.remove('is-active'));button.classList.add('is-active');state.filter=button.dataset.filter;renderPages();}));
$('#page-search').addEventListener('input',event=>{state.search=event.target.value;renderPages();});
$('#back-to-pages').addEventListener('click',()=>setView('pages'));
$('#edit-text-toggle').addEventListener('click',()=>setMode('text'));
$('#select-media-toggle').addEventListener('click',()=>setMode('media'));
$('#replace-media').addEventListener('click',()=>mediaInput.click());
$('#add-media').addEventListener('click',()=>mediaInput.click());
$('#delete-media').addEventListener('click',deleteSelected);
mediaInput.addEventListener('change',event=>{processMediaFile(event.target.files[0],false);event.target.value='';});
$('#library-upload').addEventListener('click',()=>libraryInput.click());
libraryInput.addEventListener('change',event=>{Array.from(event.target.files||[]).forEach(file=>processMediaFile(file,true));event.target.value='';});
$('#media-page-select').addEventListener('change',event=>loadLibraryPage(event.target.value));
$('#save-draft').addEventListener('click',()=>saveDraft(false));
$('#publish-button').addEventListener('click',()=>saveDraft(true));
$('#reload-preview').addEventListener('click',()=>{if(state.page)openEditor(state.page);});
$('#sign-out').addEventListener('click',async()=>{try{await apiRequest('/api/auth/logout',{method:'POST'})}catch(_){}state.token=null;app.hidden=true;loginView.hidden=false;$('#login-form').reset();state.view='overview';});
document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='s'&&!app.hidden&&state.view==='editor'){event.preventDefault();saveDraft();}});
