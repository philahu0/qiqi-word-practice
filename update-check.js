(function(){
  // 自动发现新版本：取线上最新的 index.html（不走缓存），比较里面脚本和样式的 ?v= 版本号。
  // 发现新版本时在顶部提示；不在默写中时，切回网页会自动刷新。记录都在本机，刷新前先同步云端。
  if(location.protocol==='file:')return;
  const sig=html=>[...html.matchAll(/(?:src|href)="([^"?]+\.(?:js|css))\?v=([^"]+)"/g)].map(m=>m[1]+'@'+m[2]).sort().join('|');
  const current=sig(document.documentElement.outerHTML);
  let found=false,checking=false;
  const practicing=()=>!!window.LearningApp?.practicing?.();
  async function reload(){try{await window.CloudSync?.flush?.()}catch{}let u=new URL(location.href);u.searchParams.set('v',Date.now().toString(36));location.replace(u.toString())}
  function banner(){if(document.querySelector('#update-banner'))return;let b=document.createElement('div');b.id='update-banner';b.setAttribute('role','status');
    b.innerHTML='<span>✨ 小网站有新版本</span><button type="button">点这里更新</button>';b.querySelector('button').onclick=reload;document.body.prepend(b)}
  async function check(){if(found||checking||!navigator.onLine)return;checking=true;
    try{let u=new URL('index.html',location.href);u.searchParams.set('check',Date.now());let r=await fetch(u,{cache:'no-store'});if(!r.ok)return;
      let latest=sig(await r.text());if(latest&&current&&latest!==current){found=true;banner()}}
    catch{}finally{checking=false}}
  document.addEventListener('visibilitychange',async()=>{if(document.visibilityState!=='visible')return;await check();if(found&&!practicing())reload()});
  setTimeout(check,4000);setInterval(check,10*60*1000);
  window.UpdateCheck={check};
})();
