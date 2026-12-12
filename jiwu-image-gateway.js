// Resolve stored JIWU image links locally. Public reads go straight to GitHub Raw.
(() => {
 'use strict';
 const prefix='https://raw.githubusercontent.com/jiwusales/imgh/';
 const versions=new Map();
 function libraryURL(value) {
  if(typeof value!=='string'||!/^https?:\/\//i.test(value))return '';
  let u;
  try{u=new URL(value);}catch{return '';}
  if(u.username||u.password)return '';
  let path,ref='main';
  if(u.origin==='https://img88.jiwusales.workers.dev'&&u.pathname.startsWith('/media/'))path=u.pathname.slice(7);
  else if(u.hostname==='jiwusales.github.io'&&u.pathname.startsWith('/imgh/'))path=u.pathname.slice(6);
  else if(u.origin===location.origin&&u.pathname.startsWith('/jiwu-images/media/'))path=u.pathname.slice('/jiwu-images/media/'.length);
  else{
   if(u.port)return '';
   const match=u.hostname==='raw.githubusercontent.com'
     ? u.pathname.match(/^\/jiwusales\/imgh\/(?:refs\/heads\/)?(main|[\da-f]{40})\/(.+)$/i)
     : ['cdn.jsdelivr.net','fastly.jsdelivr.net','testingcf.jsdelivr.net','gcore.jsdelivr.net'].includes(u.hostname)
       ? u.pathname.match(/^\/gh\/jiwusales\/imgh(?:@(main|[\da-f]{40}))?\/(.+)$/i)
       : u.hostname==='github.com'&&u.pathname.match(/^\/jiwusales\/imgh\/(?:raw|blob)\/(?:refs\/heads\/)?(main|[\da-f]{40})\/(.+)$/i);
   if(!match)return '';
   ref=match[1]||'main';path=match[2];
  }
  if(!/^(?:images|images_1350)\/.+\.(?:png|jpe?g|gif|webp|avif|ico)$/i.test(path))return '';
  let key;try{key=decodeURIComponent(path);}catch{return '';}
  if(key.split('/').some(part=>!part||part==='..'||part==='.'||/[\x00-\x1f\\]/.test(part)))return '';
  const updated=versions.get(key),v=updated||u.searchParams.get('v');
  return prefix+(updated?'main':ref)+'/'+path+(v&&/^[a-z0-9._-]{1,80}$/i.test(v)?'?v='+v:'');
 }
 window.jiwuProtectedImage=libraryURL;
 window.jiwuImageURL=value=>libraryURL(value)||value;
 function refresh(){
  try{
   const change=JSON.parse(localStorage.getItem('jiwu_image_updated')||'null');
   if(!change?.path||!/^[a-f0-9]{40}$/i.test(change.sha)||versions.get(change.path)===change.sha)return;
   versions.set(change.path,change.sha);
   for(const image of document.images){
    const src=image.getAttribute('src'),next=libraryURL(src);
    if(next&&src!==next)image.src=next;
   }
   window.dispatchEvent(new Event('jiwu-images-updated'));
  }catch{}
 }
 window.jiwuRefreshImages=async()=>refresh();
 if(document.currentScript?.hasAttribute('data-refresh')){
  window.addEventListener('pageshow',refresh);
  window.addEventListener('focus',refresh);
  window.addEventListener('storage',e=>{if(e.key==='jiwu_image_updated')refresh();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  refresh();
 }
})();
