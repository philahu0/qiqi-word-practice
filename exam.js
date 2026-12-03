(function(){
  // 单词测试：选一个词表，抽 25 个词（不足 25 个就全测），每个词只考一个方向；
  // 测试中不显示对错，全部答完才出成绩；满分 100，88 分通过。
  const SIZE=25,PASS=88,app=document.querySelector('#app'),esc=window.LearningApp.escape,rank=window.WORD_RANK||{};
  const listName=n=>n>=21?'GW Unit '+(n-20):'List '+n;
  // 每个词表单独保存做到一半的测试：exam.going[词表号]；旧版的 exam.current 自动搬过来。
  function store(){let s=window.LearningApp.read();s.exam||={};s.exam.history||={};s.exam.going||={};let e=s.exam;if(e.current){if(e.current.list!=null&&!e.going[e.current.list])e.going[e.current.list]=e.current;delete e.current}return e}
  const validGoing=c=>c&&Array.isArray(c.items)&&c.items.length&&c.items.every(x=>byId(x.id));
  const wordsOf=n=>(window.VOCAB||[]).filter(w=>w.list===n);
  const lists=()=>[...new Set((window.VOCAB||[]).map(w=>w.list))].sort((a,b)=>a-b);
  const isGW=w=>w.list>=21;
  const shuffle=a=>{for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
  const byId=id=>(window.VOCAB||[]).find(w=>w.id===id);
  function passedIds(n){let ok=new Set();for(let t of store().history[n]||[])for(let it of t.items||[])if(it.ok)ok.add(it.id);return ok}
  // 挑词（参考学校默写卷）：以前没答对过的词优先；最简单的常用词（常用排名前 600，如 feel、same）放到最后；
  // 其余按「形容词/副词/动词/介词等 3 : 名词/词组 2」混合，同类里随机挑。
  const EASY_RANK=600,isEasy=w=>(rank[w.id]??6e4)<EASY_RANK,nonNoun=w=>/^(adj|adv|prep|conj|v|vt|vi|pron|num|aux)\./.test(w.chinese.trim());
  function pick(n){let ok=passedIds(n),ws=wordsOf(n),size=Math.min(SIZE,ws.length),out=[];
    let tiers=[ws.filter(w=>!ok.has(w.id)&&!isEasy(w)),ws.filter(w=>ok.has(w.id)&&!isEasy(w)),ws.filter(w=>!ok.has(w.id)&&isEasy(w)),ws.filter(w=>ok.has(w.id)&&isEasy(w))];
    for(let t of tiers){let a=shuffle(t.filter(nonNoun)),b=shuffle(t.filter(w=>!nonNoun(w)));for(let k=0;(a.length||b.length)&&out.length<size;k++){let src=(k%5<3?a:b).length?(k%5<3?a:b):(a.length?a:b);out.push(src.shift())}}
    let half=Math.floor(out.length/2),order=shuffle(out.map((w,i)=>i));
    return shuffle(out.map((w,i)=>({id:w.id,dir:isGW(w)?'cn':(order[i]<half?'cn':'en'),answer:null})))}
  function grade(item){let w=byId(item.id),a=String(item.answer||'').trim();if(!w||!a)return false;
    return item.dir==='cn'?normalize(a)===normalize(w.english):chineseParts(w.chinese).includes(a.replace(/[\s。.!！]/g,''))}
  function setNav(){document.querySelectorAll('header nav button').forEach(b=>b.classList.toggle('active',b.id==='exam-nav'))}
  function best(n){let h=store().history[n]||[];return h.length?Math.max(...h.map(t=>t.score)):null}
  function list(){window.LearningApp.leave();setNav();let e=store();
    app.innerHTML=`<div class="eyebrow">WORD TEST</div><h1>单词测试</h1><p>每次从一个词表里抽 25 个词，每个词考中译英或英译中其中一个方向。每题 4 分，满分 100，<strong>${PASS} 分通过</strong>。测试中不显示对错，25 题全部答完才出成绩。挑词参考学校默写：跳过最简单的词，形容词、副词、动词这类抽象词多考一些；测错的词下次会优先再考。</p>
    <div class="grid">${lists().map(n=>{let b=best(n),h=e.history[n]||[],cur=e.going[n],going=validGoing(cur),passed=h.some(t=>t.passed);return `<button class="list exam-list ${passed?'exam-passed':''}" data-exam-list="${n}"><div class="num">${n>=21?'GREAT WRITING':'WORD LIST '+String(n).padStart(2,'0')}</div><h2>${esc(listName(n))}</h2><p>${wordsOf(n).length} 词 · 每次 ${Math.min(SIZE,wordsOf(n).length)} 题</p><div class="list-bottom"><span>${b==null?'尚未测试':'最高 '+b+' 分 · 测过 '+h.length+' 次'}${passed?' · ✓ 通过':''}</span>${h.length?`<span class="exam-last" data-exam-last="${n}">上次成绩 ›</span>`:''}<span>${going?'继续测试 '+cur.items.filter(x=>x.answer!=null).length+'/'+cur.items.length+' →':'开始测试 →'}</span></div></button>`}).join('')}</div>`;
    app.querySelectorAll('[data-exam-list]').forEach(b=>b.onclick=ev=>{let n=Number(b.dataset.examList);if(ev.target.closest('[data-exam-last]')){let r=lastResult(n);if(r)return result(n,r)}start(n)})}
  function start(n){let e=store();if(!validGoing(e.going[n])){e.going[n]={list:n,items:pick(n),startedAt:Date.now()};window.LearningApp.commit()}question(n)}
  function question(ln){let e=store(),c=e.going[ln];if(!validGoing(c))return list();window.LearningApp.leave();setNav();
    let i=c.items.findIndex(x=>x.answer==null);if(i<0)return finish(ln);let it=c.items[i],w=byId(it.id),n=c.items.length;
    app.innerHTML=`<div class="practice"><button class="back" data-exam-back>← 退出测试（进度会保存）</button><div class="practice-head"><span>${esc(listName(c.list))} 测试 · ${it.dir==='cn'?'中 → 英':'英 → 中'}</span><span>第 ${i+1} / ${n} 题</span></div><div class="progress"><i style="width:${i/n*100}%"></i></div>
      <section class="card"><div class="eyebrow">${it.dir==='cn'?'写出对应的英文':'写出对应的中文意思'}</div><h1 class="prompt">${esc(it.dir==='cn'?w.chinese:w.english)}</h1>
      <form id="exam-form"><input class="answer" id="exam-answer" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${it.dir==='cn'?'输入英文':'输入中文意思'}"><div class="actions"><button class="primary">${i+1<n?'下一题 →':'交卷 ✓'}</button></div></form><p class="hint">测试中不显示对错，答完全部题目后统一出成绩。</p></section></div>`;
    let input=app.querySelector('#exam-answer');input.focus();
    app.querySelector('#exam-form').onsubmit=ev=>{ev.preventDefault();let v=input.value.trim();if(!v&&!confirm('这题空着不写吗？空白算答错。'))return;it.answer=v;it.at=Date.now();c.updatedAt=Date.now();window.LearningApp.commit();question(ln)};
    app.querySelector('[data-exam-back]').onclick=list}
  function finish(ln){let e=store(),c=e.going[ln];let dup=(e.history[ln]||[]).find(t=>t.startedAt&&t.startedAt===c.startedAt);if(dup){delete e.going[ln];window.LearningApp.commit();return result(ln,dup)}c.items.forEach(x=>x.ok=grade(x));let right=c.items.filter(x=>x.ok).length,n=c.items.length,score=Math.round(right*100/n),passed=score>=PASS;
    let rec={id:'t'+Date.now().toString(36),startedAt:c.startedAt,date:new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Hong_Kong'}),score,passed,right,total:n,items:c.items.map(x=>({id:x.id,dir:x.dir,answer:x.answer,ok:x.ok}))};
    (e.history[ln]||=[]).push(rec);delete e.going[ln];window.LearningApp.commit();result(ln,rec)}
  function rescore(rec){rec.right=rec.items.filter(x=>x.ok).length;rec.score=Math.round(rec.right*100/rec.total);rec.passed=rec.score>=PASS}
  function result(n,rec){window.LearningApp.leave();setNav();let wrong=rec.items.map((x,i)=>[x,i]).filter(([x])=>!x.ok),manual=rec.items.map((x,i)=>[x,i]).filter(([x])=>x.ok&&x.manual);
    let row=([x,i],fixed)=>{let w=byId(x.id);return `<div class="${fixed?'fixed':''}"><span class="q">${esc(x.dir==='cn'?w.chinese:w.english)}</span><span class="mine">你写的：${x.answer?esc(x.answer):'（空白）'}</span><span class="right">正确：${esc(x.dir==='cn'?w.english:w.chinese)}</span>${fixed?`<button class="exam-fix" data-exam-undo="${i}">撤销</button>`:x.dir==='en'&&x.answer?`<button class="exam-fix" data-exam-accept="${i}">意思对，算对</button>`:''}</div>`};
    app.innerHTML=`<div class="practice"><button class="back" data-exam-home>← 返回单词测试</button><section class="card exam-result ${rec.passed?'pass':'fail'}"><div class="eyebrow">${esc(listName(n))} 测试成绩</div><div class="exam-score">${rec.score}<small>分</small></div><h2>${rec.passed?'🎉 通过！':'还差一点，'+PASS+' 分通过'}</h2><p>答对 ${rec.right} / ${rec.total} 题${rec.total!==SIZE?'（本词表共 '+rec.total+' 题，按 100 分折算）':'，每题 4 分'}${manual.length?'，其中 '+manual.length+' 题为手动判对':''}</p>
      ${wrong.length?`<h3>需要再记一记的 ${wrong.length} 个词</h3><div class="exam-wrong">${wrong.map(r=>row(r,false)).join('')}</div>${wrong.some(([x])=>x.dir==='en'&&x.answer)?'<p class="hint">英译中写的是近义词、意思其实对的，可以点「意思对，算对」改判，分数会重新计算。</p>':''}`:'<p>全部答对，太厉害了！</p>'}
      ${manual.length?`<h3>手动判对的 ${manual.length} 题</h3><div class="exam-wrong">${manual.map(r=>row(r,true)).join('')}</div>`:''}
      <div class="actions"><button class="primary" data-exam-again>再测一次</button><button data-exam-home>返回单词测试</button></div></section></div>`;
    app.querySelectorAll('[data-exam-home]').forEach(b=>b.onclick=list);app.querySelector('[data-exam-again]').onclick=()=>start(n);
    app.querySelectorAll('[data-exam-accept],[data-exam-undo]').forEach(b=>b.onclick=()=>{let i=Number(b.dataset.examAccept??b.dataset.examUndo),x=rec.items[i];if(!x)return;
      if(b.dataset.examAccept!==undefined){x.ok=true;x.manual=true}else{x.ok=false;delete x.manual}rescore(rec);rec.updatedAt=Date.now();window.LearningApp.commit();result(n,rec)})}
  function lastResult(n){let h=store().history[n]||[];return h[h.length-1]}
  function merge(incoming){let e=store();
    let incGoing={...(incoming?.going||{})};if(incoming?.current?.list!=null&&!incGoing[incoming.current.list])incGoing[incoming.current.list]=incoming.current;for(let [n,arr] of Object.entries(incoming?.history||{})){if(!Array.isArray(arr))continue;let mine=e.history[n]||=[];for(let t of arr){if(!(t&&typeof t.id==='string'&&Number.isFinite(t.score)&&Array.isArray(t.items)))continue;let k=mine.findIndex(x=>x.id===t.id);if(k<0)mine.push(t);else if((t.updatedAt||0)>(mine[k].updatedAt||0))mine[k]=t}mine.sort((a,b)=>a.id.localeCompare(b.id))}
    for(let [n,c] of Object.entries(incGoing)){if(!validGoing(c))continue;let done=(e.history[n]||[]).some(t=>t.startedAt&&t.startedAt===c.startedAt),mine=e.going[n],cnt=x=>x.items.filter(i=>i.answer!=null).length;if(done)continue;if(!validGoing(mine)||(mine.startedAt===c.startedAt&&cnt(c)>cnt(mine)))e.going[n]=JSON.parse(JSON.stringify(c))}}
  const btn=document.createElement('button');btn.id='exam-nav';btn.textContent='单词测试';
  document.querySelector('#lists-nav').after(btn);btn.onclick=list;
  document.querySelector('header nav').addEventListener('click',ev=>{let b=ev.target.closest('button');if(b&&b!==btn)btn.classList.remove('active')},true);
  window.WordExam={list,start,merge,pick,grade};
})();
