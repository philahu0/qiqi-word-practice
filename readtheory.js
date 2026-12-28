(function(){
  // 每日阅读有两个标签页：ReadTheory（输入 Knowledge Points）和 Achieve3000（输入累计完成的篇数）。
  // 任意一个比上次多，就算今天完成；两个共用连续天数、能量电池和企鹅，同一天最多领 1 只企鹅。
  // （2026-12-08 ReadTheory 曾改成 Achieve3000，旧 Knowledge Points 已清除，当时已领的企鹅记在 base 里；
  //   2026-12-28 加回 ReadTheory，Knowledge Points 从下一次输入重新起算。）
  // 每周（周一到周日）有 2 个能量电池，可以补上最近 7 天里漏掉的一天，连续天数不断。
  // 奖励是 99 只小企鹅贴纸：完成的那天领 1 只；能量电池只保住连续天数，不给企鹅。
  // 连续天数里程碑各再送 2 只，在输入新进度时发放（记在 bonus 里，已发的不会收回）。企鹅可以摆到小岛上。
  const SOURCES={
    rt:{nav:'rt-nav',name:'ReadTheory',url:'https://readtheory.org/app/student/dashboard',key:'kp',unit:'分',max:10000000,eyebrow:'READTHEORY · 每日阅读',
      task:'完成 ReadTheory 测验，让 Knowledge Points 涨起来',go:'在新窗口打开，登录过一次后会直接进入学生主页；做完测验后看一下 Knowledge Points，回来填上',
      label:'做完测验后，输入 ReadTheory 上现在的 Knowledge Points',placeholder:'例如 1250',what:'Knowledge Points',todo:'完成一篇测验',cheer:'今天的 Knowledge Points 涨了，真棒！',more:'比上次多了 '},
    a3k:{nav:'a3k-nav',name:'Achieve3000',url:'https://portal.achieve3000.com/',key:'art',unit:'篇',max:100000,eyebrow:'ACHIEVE3000 · 每日阅读',
      task:'在 Achieve3000 读完一篇新文章',go:'在新窗口打开；读完文章后看一下累计完成了几篇，回来填上',
      label:'读完文章后，输入 Achieve3000 上累计完成的文章篇数',placeholder:'例如 36',what:'累计完成篇数',todo:'读完一篇新文章',cheer:'今天又读完了新文章，真棒！',more:'比上次多读了 '}};
  const fmt=(n,src)=>(src.key==='kp'?n.toLocaleString('en-US'):String(n))+' '+src.unit;
  const DAILY=1,BATTERIES=2,app=document.querySelector('#app'),esc=window.LearningApp.escape;
  const PENGUINS=99,BONUS=2;
  const streakGoals=[[3,'连续3天'],[7,'连续一周'],[14,'连续两周'],[30,'连续一个月'],[60,'连续两个月']];
  const dayNum=d=>Date.UTC(+d.slice(0,4),+d.slice(5,7)-1,+d.slice(8,10))/864e5;
  const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Hong_Kong'});
  const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d);
  function store(){let state=window.LearningApp.read();state.readtheory||={};state.readtheory.days||={};state.readtheory.lexile||=[];state.readtheory.quizzes||=[];return state.readtheory}
  // 之前记录过的最大值（不含 before 当天及之后）；key 是 kp（ReadTheory）或 art（Achieve3000）
  // start 里是家长设好的起点（例如 ReadTheory 加回时的 186 分）：只当作“上次记录”，不算完成、不发企鹅
  const startOf=key=>{let x=store().start?.[key];return x&&valid(x.date)&&Number.isFinite(x.value)?x:null};
  const kpBefore=(before,key)=>{let st=startOf(key);return Math.max(st&&st.date<=before?st.value:0,...Object.entries(store().days).filter(([d,x])=>valid(d)&&d<before&&Number.isFinite(x?.[key])).map(([,x])=>x[key]))};
  const lastKpBefore=(before,key)=>{let e=Object.entries(store().days).filter(([d,x])=>valid(d)&&d<before&&Number.isFinite(x?.[key])).sort((a,b)=>b[0].localeCompare(a[0]))[0],st=startOf(key);if(e)return {date:e[0],kp:e[1][key]};return st&&st.date<=before?{date:st.date,kp:st.value}:null};
  const count=x=>Math.min(DAILY,Math.max(0,Math.floor(Number(x?.done)||0)));
  const done=x=>count(x)>=DAILY||!!x?.battery;
  const weekOf=d=>{let n=dayNum(d);return n-((new Date(n*864e5).getUTCDay()+6)%7)};
  const batteriesUsed=d=>{let w=weekOf(d),days=store().days;return Object.keys(days).filter(k=>valid(k)&&days[k]?.battery&&count(days[k])<DAILY&&weekOf(k)===w).length};
  const batteriesLeft=d=>Math.max(0,BATTERIES-batteriesUsed(d));
  function stats(){
    let days=store().days,list=Object.keys(days).filter(d=>valid(d)&&done(days[d])).map(dayNum).sort((a,b)=>a-b),best=0,run=0,prev=null;
    for(let d of list){run=prev!==null&&d-prev===1?run+1:1;best=Math.max(best,run);prev=d}
    let now=dayNum(today()),current=0;if(list.length&&now-list[list.length-1]<=1){current=1;for(let i=list.length-1;i>0&&list[i]-list[i-1]===1;i--)current++}
    return {total:list.length,best,current,todayDone:done(days[today()])};
  }
  const reached=(goals,v)=>goals.filter(g=>v>=g[0]).length;
  const kpDays=()=>Object.entries(store().days).filter(([d,x])=>valid(d)&&count(x)>=DAILY&&!x.base).length;
  // 改版：把当时已领的企鹅数和已发的连续奖励记成底数，清除 Knowledge Points；只做一次
  function migrate(){let m=store();if(!m.v2){let doneDays=Object.entries(m.days).filter(([d,x])=>valid(d)&&count(x)>=DAILY).length;
    if(!Array.isArray(m.bonus))m.bonus=streakGoals.filter(g=>stats().best>=g[0]).map(g=>'streak-'+g[0]);
    m.base={penguins:Math.min(PENGUINS,doneDays+BONUS*m.bonus.length),keys:[...m.bonus],at:today()};
    for(let x of Object.values(m.days)){if(x&&typeof x==='object'){if(count(x)>=DAILY)x.base=true;delete x.kp}}m.v2=true}
    // 2026-12-14：清除 Achieve3000 篇数记录（完成的天数和企鹅保留），下次输入的篇数作为新起点；只做一次
    if(!m.v3){for(let x of Object.values(m.days))if(x&&typeof x==='object')delete x.art;m.v3=true}
    // 2026-12-28：加回 ReadTheory，Knowledge Points 从下一次输入重新起算（不会带回改版前的旧分数）；只做一次
    //   家长给的当前分数 186 作为起点，之后输入大于 186 才算完成
    if(!m.v4){for(let x of Object.values(m.days))if(x&&typeof x==='object')delete x.kp;m.start||={};m.start.kp={value:186,date:'2026-12-28'};m.v4=true}}
  function bonusKeys(){let m=store();if(!Array.isArray(m.bonus)){m.bonus=streakGoals.filter(g=>stats().best>=g[0]).map(g=>'streak-'+g[0])}return m.bonus}
  function grantBonus(){let keys=bonusKeys(),best=stats().best;for(let g of streakGoals)if(best>=g[0]&&!keys.includes('streak-'+g[0]))keys.push('streak-'+g[0])}
  function penguinCount(){let b=store().base||{penguins:0,keys:[]},extra=bonusKeys().filter(k=>!b.keys.includes(k)).length;return Math.min(PENGUINS,(b.penguins||0)+kpDays()+BONUS*extra)}
  // 99 只企鹅的名字，按贴纸图上的顺序
  const NAMES=["刷刷","暖暖","困困","跳跳","呼噜","毛毛","莓莓","团扇","小画家","灯灯","鱼鱼","小渔","魔术师","闪闪","饼饼","欢欢","嗨嗨","咕嘟","博士","报报","航航","偷笑","叶叶","心心","甜甜","乖乖","嘻嘻","瓜瓜","侦探","大厨","光光","剑剑","远远","团团","酥酥","红红","蓝蓝","指挥家","摇摇","纺纺","琴琴","酷酷","未来","咔咔","嚓嚓","拍拍","围围","招招","布丁","糕糕","沙沙","堡堡","泡泡","咕咕","洋洋","熊熊","笑笑","彩彩","壶壶","茶茶","小法师","公主","涂涂","笔笔","算算","珠珠","数数","呆呆","盘盘","点点","钓钓","灰灰","球球","松松","糖糖","汤汤","码码","包包","安安","滑滑","板板","歌歌","唱唱","提提","弦弦","花火","杯杯","胖胖","豆豆","抱抱","果果","圆圆","拜拜","礼礼","冠军","花花","眨眨","飞飞","雪雪"];
  const pname=i=>NAMES[i]||'小企鹅';
  const penguin=(i,label)=>`<span class="rt-penguin" role="img" aria-label="${esc(label||pname(i))}" style="background-position:${(i%10)/9*100}% ${Math.floor(i/10)/9*100}%"></span>`;
  function goalRow(goals,value){return `<div class="rt-badges">${goals.map(([n,label])=>`<div class="rt-badge ${value>=n?'earned':''}"><span class="rt-badge-icon">${value>=n?penguin(1,'小企鹅'):'🔒'}</span><small>${label}${value>=n?' · +'+BONUS:''}</small></div>`).join('')}</div><p class="hint">每达成一个连续里程碑，多送 ${BONUS} 只小企鹅。用电池补上的日子，要等下次输入新的进度时才发。</p>`}
  function collection(){let n=penguinCount();return `<section class="card rt-section rt-collection"><h2><span class="rt-inline-penguin">${penguin(1,'')}</span>小企鹅收藏 · ${n} / ${PENGUINS}</h2><p class="hint">每天 ReadTheory 的 Knowledge Points 或 Achieve3000 的篇数比上次多，领 1 只新企鹅（一天最多 1 只），可以去小岛「布置装饰」里摆上。</p><div class="rt-penguins">${Array.from({length:n},(_,i)=>`<div class="rt-penguin-cell">${penguin(i)}<small>${esc(pname(i))}</small></div>`).join('')}${n<PENGUINS?`<div class="rt-penguin-cell locked">${penguin(n,'下一只企鹅')}<small>下一只</small></div>`:''}</div></section>`}
  // 蓝思值登山：山脚 0L（BR），山顶 1200L；输入蓝思值后企鹅爬到对应位置
  const LM=()=>window.LexileMountain,LEX_MAX=1200,LEX_STEP=200;
  const lexList=()=>store().lexile.filter(x=>x&&valid(x.date)&&Number.isFinite(x.value)).sort((a,b)=>a.date.localeCompare(b.date)||a.at-b.at);
  function lexileSection(){
    let list=lexList(),cur=list.at(-1)?.value,first=list[0]?.value,[px,py]=LM().point(cur||0),next=cur==null?LEX_STEP:Math.min(LEX_MAX,(Math.floor(cur/LEX_STEP)+1)*LEX_STEP),top=cur!=null&&cur>=LEX_MAX;
    return `<section class="card rt-section rt-mountain"><h2>🏔️ 蓝思值登山</h2>
      <div class="rt-mtn">${LM().svg(cur)}${cur!=null?`<div class="rt-climber ${top?'at-top':''}" style="left:${px/LM().W*100}%;top:${py/LM().H*100}%">${penguin(5,'登山的小企鹅')}<b class="rt-climber-label">${top?'🏆 ':''}${cur}L</b></div>`:''}</div>
      <div class="rt-lex-summary">${cur==null?'<p class="hint">还没有记录蓝思值。在 ReadTheory 或 Achieve3000 的个人进度里可以看到 Lexile，填进来，小企鹅就会开始爬山。</p>':`<strong>${cur}L</strong>${first!=null&&cur>first?`<em>比起点 +${cur-first}L</em>`:''}<p class="hint">${cur>=LEX_MAX?'已经登上山顶，太厉害了！':'再升 '+(next-cur)+'L 就到达 '+next+'L 小旗。'}</p>`}</div>
      <form id="rt-lex-form" class="rt-kp-form"><label>更新蓝思值（Lexile）<input name="lexile" inputmode="numeric" placeholder="例如 650L" autocomplete="off"></label><button class="primary">更新</button></form>
      <p id="rt-lex-message" class="hint" role="status">${list.length?'上次更新：'+esc(list.at(-1).date):''}</p>
    </section>`}
  function saveLexile(e){e.preventDefault();let raw=String(new FormData(e.target).get('lexile')||'').trim().toUpperCase().replace(/[\sL]/g,''),msg=document.querySelector('#rt-lex-message'),old=lexList().at(-1)?.value;
    let n=raw==='BR'?0:Number(raw);if(!/^(BR|\d{1,4})$/.test(raw)||n>2000){msg.textContent='请输入蓝思值，例如 650L（只填数字也可以）。';return}
    if(old!=null&&n<old&&!confirm('新的蓝思值比上次（'+old+'L）低，确定要更新吗？'))return;
    let m=store(),d=today(),same=m.lexile.find(x=>x.date===d);if(same){same.value=n;same.at=Date.now()}else m.lexile.push({date:d,value:n,at:Date.now()});
    window.LearningApp.commit();page();let flagsBefore=old==null?0:Math.floor(Math.min(old,LEX_MAX)/LEX_STEP),flagsNow=Math.floor(Math.min(n,LEX_MAX)/LEX_STEP),el=document.querySelector('#rt-lex-message');
    el.textContent=old==null?'小企鹅出发啦！目前在 '+n+'L。':n>old?'小企鹅往上爬了 '+(n-old)+'L！'+(flagsNow>flagsBefore?(flagsNow*LEX_STEP>=LEX_MAX?' 🏔️ 登上山顶啦！':' 🚩 到达 '+flagsNow*LEX_STEP+'L 小旗！'):''):'已更新为 '+n+'L。';
    document.querySelector('.rt-mountain')?.scrollIntoView({block:'nearest'})}
  function stickers(){return Array.from({length:penguinCount()},(_,i)=>({id:'rt-penguin-'+(i+1),kind:'readtheory',name:pname(i),index:i}))}
  if(window.ReadingRewards){let RR=window.ReadingRewards,baseInventory=RR.inventory,baseSprite=RR.sprite,baseDisplay=RR.display;
    RR.inventory=()=>[...baseInventory(),...stickers()];
    RR.sprite=item=>item?.kind==='readtheory'?penguin(item.index,item.name):baseSprite(item);
    RR.display=item=>item?.kind==='readtheory'?RR.sprite(item):baseDisplay(item)}
  function week(){let days=store().days,now=dayNum(today());return `<div class="rt-week">${[6,5,4,3,2,1,0].map(n=>{let d=new Date((now-n)*864e5).toISOString().slice(0,10),x=days[d],c=count(x),w='日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()],label=n?'周'+w:'今天';
      if(c>=DAILY)return `<div class="rt-day full"><small>${label}</small><span>⭐</span></div>`;
      if(x?.battery)return `<button class="rt-day battery" data-rt-battery="${d}" title="已用能量电池补打卡，点一下退回电池"><small>${label}</small><span>🔋</span></button>`;
      return `<div class="rt-day"><small>${label}</small><span>·</span></div>`}).join('')}</div>
`}
  // 漏打卡提醒：只从第一次打卡那天往后算，最近 7 天里没完成、且那一周还有电池的日子
  function missedDays(){let days=store().days,first=Object.keys(days).filter(d=>valid(d)&&(done(days[d])||(Number.isFinite(days[d]?.art)||Number.isFinite(days[d]?.kp)))).sort()[0];if(!first)return [];let now=dayNum(today()),out=[];
    for(let n=1;n<=6;n++){let d=new Date((now-n)*864e5).toISOString().slice(0,10);if(d>first&&!done(days[d])&&batteriesLeft(d))out.push(d)}return out.reverse()}
  function batteryReminder(){let list=missedDays();if(!list.length)return '';let wd=d=>'周'+'日一二三四五六'[new Date(d+'T00:00:00Z').getUTCDay()]+'（'+(+d.slice(5,7))+'/'+(+d.slice(8,10))+'）';
    return `<section class="card rt-section rt-battery-alert"><h2>🔋 有 ${list.length} 天忘记打卡了</h2><p>用能量电池补上，连续天数就不会断。每周有 ${BATTERIES} 个电池。</p><div class="rt-battery-list">${list.map(d=>`<button class="primary" data-rt-battery="${d}">用电池补上 ${wd(d)}</button>`).join('')}</div></section>`}
  // 领到新企鹅的弹窗
  function celebrate(from,got,newBonus,src){
    document.querySelector('.rt-celebrate')?.remove();
    let names=newBonus.map(k=>streakGoals.find(g=>'streak-'+g[0]===k)?.[1]).filter(Boolean);
    let box=document.createElement('div');box.className='rt-celebrate';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-label','获得新企鹅');
    box.innerHTML=`<div class="rt-celebrate-card"><div class="rt-confetti" aria-hidden="true">${Array.from({length:18},(_,i)=>`<i style="left:${(i*37)%100}%;animation-delay:${(i%6)*.12}s;background:${['#ffd23f','#ff7ab0','#4fd1c5','#7ad36f','#ff9f43','#8fb8ff'][i%6]}"></i>`).join('')}</div>
      <h2>🎉 获得 ${got} 只新企鹅！</h2>
      <div class="rt-celebrate-penguins">${Array.from({length:got},(_,i)=>`<div style="animation-delay:${.15+i*.18}s">${penguin(from+i)}<small>${esc(pname(from+i))}</small></div>`).join('')}</div>
      <p>${names.length?'今天读完 1 只，加上「'+names.join('、')+'」连续奖励 '+names.length*BONUS+' 只。':src.cheer}</p>
      <div class="rt-celebrate-actions"><button class="primary" data-celebrate="island">去小岛摆上</button><button data-celebrate="ok">好的</button></div></div>`;
    let close=()=>{box.remove();document.removeEventListener('keydown',esc_)},esc_=e=>{if(e.key==='Escape')close()};
    box.onclick=e=>{let b=e.target.closest('[data-celebrate]');if(e.target===box||b?.dataset.celebrate==='ok')close();if(b?.dataset.celebrate==='island'){close();document.querySelector('#mastered-nav')?.click()}};
    document.addEventListener('keydown',esc_);document.body.append(box);box.querySelector('[data-celebrate="ok"]').focus()}
  function setNav(src){document.querySelectorAll('header nav button').forEach(b=>b.classList.toggle('active',b.id===src.nav))}
  // 两个标签页共用今天的完成状态：任意一个完成，两个红点都消失
  function refreshDot(){let ok=stats().todayDone;for(let [id,src] of Object.entries(SOURCES)){let b=btns[id];b.classList.toggle('rt-due',!ok);b.title=ok?'今天的阅读已完成':'今天还没完成阅读（ReadTheory 或 Achieve3000 任选一个）'}}
  let current='rt';
  function page(id){migrate();if(!SOURCES[id])id=current;current=id;let src=SOURCES[id],key=src.key,other=Object.values(SOURCES).find(x=>x!==src);
    window.LearningApp.leave();setNav(src);
    let s=stats(),t=store().days[today()]||{},doneByOther=s.todayDone&&t[key]==null&&Number.isFinite(t[other.key]);
    app.innerHTML=`<div class="eyebrow">${src.eyebrow}</div><h1>${src.name} 阅读</h1>
    <section class="card rt-today ${s.todayDone?'complete':''}">
      <h2>${s.todayDone?'🎉 今天的阅读任务完成啦！':'📖 今天的阅读任务：'+src.task}</h2>
      ${doneByOther?`<p class="hint">今天已经在 ${other.name} 完成了。这里也可以记一下，但今天的企鹅已经领过了。</p>`:''}
      <div class="rt-go"><a class="button primary" href="${src.url}" target="_blank" rel="noopener">打开 ${src.name} ↗</a><span class="hint">${src.go}</span></div>
      <form id="rt-kp-form" class="rt-kp-form"><label>${src.label}<input name="kp" inputmode="numeric" pattern="[0-9,]*" placeholder="${src.placeholder}" autocomplete="off" value="${t[key]??''}"></label>
        <label class="rt-shot-pick">附上一张 ${src.name} 页面的截图（要能看到${src.what}）<input name="shot" type="file" accept="image/*"></label><button class="primary">${t[key]!=null?'更新':'提交'}</button></form>
      <p id="rt-kp-message" class="hint" role="status">${(l=>l?'上次记录：'+fmt(l.kp,src)+'（'+esc(l.date)+'）'+(t[key]!=null?' · 今天：'+fmt(t[key],src):''):'')(lastKpBefore(today(),key))}</p>
    </section>
    ${batteryReminder()}
    <div class="stats"><div><strong>${s.current}</strong><span>天连续完成</span></div><div><strong>${s.best}</strong><span>天最长连续</span></div><div><strong>${s.total}</strong><span>天累计完成</span></div></div>
    <section class="card rt-section"><h2>最近 7 天</h2>${week()}</section>
    <section class="card rt-section"><h2>连续完成 · 里程碑</h2>${goalRow(streakGoals,s.best)}${(n=>n?`<div class="progress"><i style="width:${Math.min(100,s.best/n[0]*100)}%"></i></div><p class="hint">再连续 ${n[0]-s.best} 天达成「${n[1]}」，再送 ${BONUS} 只企鹅</p>`:'<p class="hint">连续里程碑全部达成！</p>')(streakGoals.find(g=>s.best<g[0]))}</section>
    ${lexileSection()}
    ${collection()}
    ${shotsSection()}`;
    shotsBind();
    app.querySelectorAll('[data-rt-battery]').forEach(b=>b.onclick=()=>{let d=b.dataset.rtBattery;if(!valid(d)||d>=today())return;let m=store(),x=m.days[d]||={};if(x.battery)delete x.battery;else{if(count(x)>=DAILY||!batteriesLeft(d))return;x.battery=true}x.updatedAt=Date.now();window.LearningApp.commit();page(id)});
    app.querySelector('#rt-lex-form').onsubmit=saveLexile;
    app.querySelector('#rt-kp-form').onsubmit=async e=>{e.preventDefault();let form=e.target,file=new FormData(form).get('shot'),raw=String(new FormData(form).get('kp')||'').replace(/[,，\s]/g,''),n=Number(raw),msg=document.querySelector('#rt-kp-message'),d=today(),prev=kpBefore(d,key);
      if(!/^\d+$/.test(raw)||n>src.max){msg.textContent='请输入 '+src.name+' 上看到的'+src.what+'（只填数字）。';return}
      let m=store(),x=m.days[d]||={},first=!startOf(key)&&!Object.entries(m.days).some(([k,y])=>k<d&&Number.isFinite(y?.[key]));
      if(!first&&n<=prev){msg.textContent='这个数字没有比上次（'+fmt(prev,src)+'）多。先去 '+src.name+' '+src.todo+'，再回来输入吧。';return}
      if(!(file instanceof Blob)||!file.size){msg.textContent='还要附上一张 '+src.name+' 页面的截图，才能领企鹅。';return}
      let btn_=form.querySelector('button');btn_.disabled=true;msg.textContent='正在上传截图…';let path;
      try{path=await window.CloudSync?.uploadShot?.(await shrink(file),d+'-'+id+'-'+Date.now()+'.jpg');if(!path)throw Error('云端还没接通')}
      catch(err){btn_.disabled=false;msg.textContent='截图没有上传成功：'+(err?.message||err)+'。请稍后再试。';return}
      x=store().days[d]||={};(x.shots||=[]).push({src:id,path,value:n,at:Date.now()});
      let had=penguinCount(),bonusBefore=[...bonusKeys()];x[key]=n;x.done=DAILY;delete x.battery;x.updatedAt=Date.now();grantBonus();window.LearningApp.commit();page(id);let got=penguinCount()-had,h=app.querySelector('.rt-today h2');if(got>0)celebrate(had,got,bonusKeys().filter(k=>!bonusBefore.includes(k)),src);
      document.querySelector('#rt-kp-message').textContent=(first?'已记下起点：'+fmt(n,src)+'。':src.more+fmt(n-prev,src)+'，真棒！')+(got>0?' 获得 '+got+' 只新企鹅！':'');if(got>0)h.textContent+=' 获得 '+got+' 只新企鹅！'};
    refreshDot();
  }
  // 截图：缩小成最长边 1600 的 JPEG 再上传
  async function shrink(file){let img=await new Promise((ok,bad)=>{let i=new Image(),u=URL.createObjectURL(file);i.onload=()=>{URL.revokeObjectURL(u);ok(i)};i.onerror=()=>{URL.revokeObjectURL(u);bad(Error('这个文件不是图片'))};i.src=u});
    let k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    return await new Promise((ok,bad)=>c.toBlob(b=>b?ok(b):bad(Error('图片处理失败')),'image/jpeg',.8))}
  // 家长查看：最近 14 天的截图，展开时才去云端取图（链接 1 小时内有效）
  function shotList(){let days=store().days,from=new Date((dayNum(today())-13)*864e5).toISOString().slice(0,10);
    return Object.entries(days).filter(([d,x])=>valid(d)&&d>=from&&Array.isArray(x?.shots)).flatMap(([d,x])=>x.shots.filter(y=>y&&typeof y.path==='string'&&SOURCES[y.src]).map(y=>({...y,date:d}))).sort((a,b)=>b.at-a.at)}
  function shotsSection(){let list=shotList();return `<section class="card rt-section rt-shots"><details id="rt-shots"><summary><h2>📷 阅读截图（家长查看）· 最近 14 天 ${list.length} 张</h2></summary>
    ${list.length?`<div class="rt-shot-grid">${list.map(y=>`<figure><a target="_blank" rel="noopener" data-shot="${esc(y.path)}"><img alt="${esc(SOURCES[y.src].name)} 截图"></a><figcaption>${esc(y.date)} · ${esc(SOURCES[y.src].name)} · ${esc(fmt(y.value,SOURCES[y.src]))}</figcaption></figure>`).join('')}</div>`:'<p class="hint">还没有截图。</p>'}</details></section>`}
  function shotsBind(){let box=app.querySelector('#rt-shots');if(!box)return;box.addEventListener('toggle',async()=>{if(!box.open)return;for(let a of box.querySelectorAll('[data-shot]')){if(a.href)continue;let u=await window.CloudSync?.shotUrl?.(a.dataset.shot);if(u){a.href=u;a.querySelector('img').src=u}else a.querySelector('img').alt='（看不到：请先登录家庭账号）'}})}
  function merge(incoming){migrate();let m=store();if(incoming?.base&&Number.isFinite(incoming.base.penguins)&&incoming.base.penguins>(m.base?.penguins||0))m.base={penguins:incoming.base.penguins,keys:Array.isArray(incoming.base.keys)?[...incoming.base.keys]:[],at:incoming.base.at};
    if(Array.isArray(incoming?.bonus)){let keys=bonusKeys();for(let k of incoming.bonus)if(typeof k==='string'&&/^streak-\d+$/.test(k)&&!keys.includes(k))keys.push(k)}
    for(let [d,x] of Object.entries(incoming?.days||{})){if(!valid(d)||!x||typeof x!=='object')continue;let mine=m.days[d]||={};mine.done=Math.max(count(mine),count(x));if(Number.isFinite(x.art)&&incoming.v3)mine.art=Math.max(Number.isFinite(mine.art)?mine.art:0,x.art);if(Number.isFinite(x.kp)&&incoming.v4)mine.kp=Math.max(Number.isFinite(mine.kp)?mine.kp:0,x.kp);if(Array.isArray(x.shots))for(let y of x.shots)if(y&&typeof y.path==='string'&&SOURCES[y.src]&&!(mine.shots||=[]).some(z=>z.path===y.path))mine.shots.push({src:y.src,path:y.path,value:Number(y.value)||0,at:Number(y.at)||0});if(x.base)mine.base=true;if(x.battery)mine.battery=true;mine.updatedAt=Math.max(Number(mine.updatedAt)||0,Number(x.updatedAt)||0)}
    for(let [k,x] of Object.entries(incoming?.start||{}))if(/^(kp|art)$/.test(k)&&x&&valid(x.date)&&Number.isFinite(x.value)&&!startOf(k))(m.start||={})[k]={value:x.value,date:x.date};
    for(let x of incoming?.quizzes||[])if(x&&valid(x.date)&&Number.isFinite(x.total)&&!m.quizzes.some(y=>y.date===x.date&&y.total===x.total))m.quizzes.push({date:x.date,total:x.total,at:Number(x.at)||0});
    for(let x of incoming?.lexile||[])if(x&&valid(x.date)&&Number.isFinite(x.value)&&!m.lexile.some(y=>y.date===x.date&&y.value===x.value))m.lexile.push({date:x.date,value:x.value,at:Number(x.at)||0});
    refreshDot()}
  // 导航：阅读练习 → ReadTheory → Achieve3000
  const btns={};let after=document.querySelector('#reading-nav');
  for(let [id,src] of Object.entries(SOURCES)){let b=document.createElement('button');b.id=src.nav;b.textContent=src.name;b.onclick=()=>page(id);after.after(b);after=b;btns[id]=b}
  document.querySelector('header nav').addEventListener('click',e=>{let b=e.target.closest('button');if(b)for(let x of Object.values(btns))if(x!==b)x.classList.remove('active')},true);
  refreshDot();setInterval(refreshDot,60000);
  try{migrate();window.LearningApp.commit()}catch{}
  window.ReadTheoryPractice={page,stats,merge};
})();
