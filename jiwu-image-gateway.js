// Resolve stored JIWU image links locally. Public reads go straight to GitHub Raw.
(() => {
 'use strict';
 const prefix='https://raw.githubusercontent.com/jiwusales/imgh/';
 const versions=new Map();
 // The seven public product photos have verified, byte-identical GitHub copies.
 const publicPhotos=Object.freeze({
  "9b8ac8a8-44a6-4b93-bc08-568ea608f28f": "images/odm_591aaf9069e4ffb8.png",
  "d9830bab-df6d-4c83-ba02-aabc5253851b": "images/odm_23239336e342ffd4.png",
  "975e752c-d1b6-467c-92ef-9b214a9157bc": "images/odm_14f3414089d1ac29.png",
  "030200a1-addd-4080-b45a-bad7e8b83996": "images/odm_d96b23702497e219.png",
  "61311189-eaac-4994-b793-d179990c693d": "images/odm_8ca5757946a73081.png",
  "e2c433ff-3875-4d33-9a71-75a4d2f05056": "images/odm_0db9869558468f94.png",
  "611bf0a8-28a5-454b-aa3a-202930f84dc5": "images/odm_ce0b42a8ecdfd204.png"
});
 const photoIDs=new Map(Object.entries(publicPhotos).map(([id,path])=>[prefix+'main/'+path,id]));
 const databaseHost='jiwu-api.eu1.netbird.services';
 const relayHost='jiwu-mac-relay.jiwusales.workers.dev';
 const assetBase='/functions/v1/jiwu-admin-test/assets/';
 const assetPath=/^\/functions\/v1\/jiwu-admin-test\/assets\/([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i;
 const localSite=location.protocol==='http:'&&location.port==='7791';
 const mirror=id=>publicPhotos[id]?prefix+'main/'+publicPhotos[id]:'';
 function databaseImage(u){
  // Only route an exact, unsigned public asset path. Never forward API parameters.
  if(u.protocol!=='https:'||u.port||![relayHost,databaseHost].includes(u.hostname)||u.search||u.hash)return '';
  const match=assetPath.exec(u.pathname);
  if(!match)return '';
  return localSite?location.origin+u.pathname:mirror(match[1])||'https://'+databaseHost+u.pathname;
 }
 // Identifiers refer to the official Odaiba catalogue, in which the same name
 // occurs on several different designs. Never substitute by name or position.
 function odaibaProduct(u){
  if(u.origin!=='https://fujitv.itembox.cloud')return '';
  const m=u.pathname.match(/^\/product\/(106|107)\/(0000000(?:1069[89]|1070\d|1071[012]))\/\2-01\.jpg$/);
  if(!m||Math.floor(Number(m[2])/100)!==Number(m[1]))return '';
  return 'https://jiwusales.github.io/amnbk/assets/products/odaiba-2026.svg#sku'+Number(m[2]);
 }
 // The browser's fetch failover does not run for img. Retry known sources in
 // order and leave final failures to the product gallery's own handler.
 document.addEventListener('error',event=>{
  const image=event.target;
  if(image?.tagName!=='IMG'||!image.src||image.srcset)return;
  let u;
  try{u=new URL(image.src);}catch{return;}
  if(u.search||u.hash||u.username||u.password)return;
  const copyID=photoIDs.get(u.href),dbID=assetPath.exec(u.pathname)?.[1];
  let backup='';
  if(copyID)backup='https://'+databaseHost+assetBase+copyID;
  else if(dbID&&localSite&&u.origin===location.origin)backup=mirror(dbID)||'https://'+databaseHost+u.pathname;
  else if(dbID&&u.origin==='https://'+databaseHost)backup='https://'+relayHost+u.pathname;
  if(!backup)return;
  event.stopImmediatePropagation();
  image.src=backup;
 },true);
 function libraryURL(value) {
  if(typeof value!=='string'||!/^https?:\/\//i.test(value))return '';
  let u;
  try{u=new URL(value);}catch{return '';}
  if(u.username||u.password)return '';
  const database=databaseImage(u)||odaibaProduct(u);
  if(database)return database;
  if(u.protocol==='http:'&&!u.port&&['chiikawamogumogu.shop','chiikawamarket.jp','nagano-market.jp'].includes(u.hostname))return 'https://'+u.host+u.pathname+u.search;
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
