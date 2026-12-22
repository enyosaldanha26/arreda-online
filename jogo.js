'use strict'
const $=id=>document.getElementById(id),board=$('board'),names=['','Cinza','Laranja'],at=id=>$(id).selectedIndex
let g,s,mode,me,type,level,turn,epoch=0,busy,worker,peer,conn,ready,selected,guest,version=0
const pos=i=>g.C[i].map(v=>v+.5),minus=(a,b)=>a.map((v,i)=>v-b[i]),plus=(a,b)=>a.map((v,i)=>v+b[i])
function piece(v){
 if(v===3)return '<path fill="#018779" stroke="#00584d" stroke-width=".024" d="M-.39 -.1L-.21 -.32H.21L.39 -.1L0 .36Z"/><path fill="none" stroke="#99f3cd" stroke-width=".03" d="M-.38 -.1H.38M-.21 -.32L0 .36L.21 -.32M-.14 -.1L0 -.32L.14 -.1"/>'
 return '<circle cy=".051" r=".365" fill="'+(v===1?'#132434':'#a33e10')+'"/><circle r=".365" fill="url(#p'+v+')"/><circle r=".305" fill="none" stroke="#ffffff38" stroke-width=".019"/>'+(v===1?'<circle r=".167" stroke="#e8e9df" fill="none" stroke-width=".05"/>':'<path fill="#fff8dc" d="M0 -.205L.186 0L0 .205L-.186 0Z"/>')
}
function group(p,content,attrs=''){return '<g transform="translate('+p.join(' ')+')" '+attrs+'>'+content+'</g>'}
function uai(angle){
 return '<g pointer-events="none" transform="rotate('+angle+') scale(.75)"><path d="M-.09 -.28V.28M.09 -.28V.28" stroke="#a53120" stroke-width=".104" stroke-linecap="round"/></g>'
}
const again=$('again')
let mine=false,theirs=false,series,round,score,starter,first,proposed
const drawStarter=()=>first||1+Math.floor(Math.random()*2)
const ended=()=>!series||Math.max(...score)>=2||round>=5
function resetSeries(start){
 round=1;score=[0,0,0];starter=start;setup()
}
function advance(){
 if(ended())resetSeries(mode===2?proposed:drawStarter())
 else{round++;starter=3-starter;setup()}
}
function offer(){
 if(mode===2&&mine&&theirs){advance();return}
 again.disabled=mode===2&&(!ready||mine)
 again.textContent=mine?'Aguardando o adversário…':!ended()?'Próxima partida':theirs?'Aceitar revanche':'Jogar novamente'
}
again.onclick=()=>{
 if(!(s.win||s.draw))return
 if(mode!==2){advance();return}
 if(!ready||mine)return
 mine=true
 if(!guest&&ended())proposed=drawStarter()
 conn.send({again:true,turn,proposed:guest?null:proposed});offer()
}
function active(){return !busy&&!s.win&&!s.draw&&(mode===1||s.p===me&&(mode===0||ready))}
function outside(i,d){
 let p=minus(pos(i),d)
 while(g.C.some(([x,y],k)=>g.initial.b[k]===3&&x+.5===p[0]&&y+.5===p[1]))p=minus(p,d)
 return p
}
function render(anim=false){
 const free=active(),moving=new Set(anim?s.steps.map(a=>a.to):[])
 let h='<defs><linearGradient id="p1" x2=".3" y2="1"><stop stop-color="#516276"/><stop offset="1" stop-color="#253743"/></linearGradient><linearGradient id="p2" x2=".3" y2="1"><stop stop-color="#ffa049"/><stop offset="1" stop-color="#ef5916"/></linearGradient></defs>'
 const nx=g.n,ny=g.C.at(-1)[1]+1
 board.setAttribute('viewBox','-1 -1 '+(nx+2)+' '+(ny+2))
 const moves=legal(g,s),entries=moves.filter(m=>m<0)
 g.C.forEach(([x,y],i)=>{
 let color=!anim&&s.line?.includes(i)?'#89dbb5':selected===i?'#ffdc93':s.steps?.some(t=>t.to===i)?'#ffe9bc':'#fffcf2'
 let hit=free&&(!s.b[i]||entries.some(m=>g.A[~m][0]===i))
 let name=String.fromCharCode(65+x)+(y+1)
 h+=group(pos(i),'<rect x="-.48" y="-.48" width=".96" height=".96" rx=".12" fill="'+color+'" stroke="#c8bfa5" stroke-width=".018"/>'+(s.b[i]&&!moving.has(i)?piece(s.b[i]):''),hit?'class="hit" tabindex="0" role="button" aria-label="'+name+'" data-i="'+i+'"':'')
 if(type===3&&(x===0||x===6||y===0||y===6))for(let side of [-.64,.64])h+=group(plus(pos(i),x===0||x===6?[0,side]:[side,0]),'<path d="M-.066 -.066L.066 .066M.066 -.066L-.066 .066" stroke="#b64427" stroke-width=".045" stroke-linecap="round"/>')
 })
 // Duas entradas podem compartilhar o mesmo recuo na borda do Diamante.
 const margins=g.A.map(([i,j])=>{let d=minus(pos(j),pos(i));return {point:outside(i,d),d}})
 function place(j){
 let {point,d}=margins[j],other=margins.find((a,k)=>k!==j&&a.point[0]===point[0]&&a.point[1]===point[1])
 return other?plus(point,d.map(v=>v*.273)):point
 }
 let lock='O primeiro Arreda ativa o bloqueio.'
 const axis=j=>{
 const path=g.A[2*j], [x,y]=g.C[path[0]], [u,v]=g.C[path.at(-1)], letter=n=>String.fromCharCode(65+n)
 const name=y===v?'Linha '+(y+1):'Coluna '+letter(x)
 return type>=4?name+' ('+(y===v?letter(x)+'–'+letter(u):(y+1)+'–'+(v+1))+')':name
 }
 if(s.u>=0){
 let [a,b]=g.A[s.u*2].map(pos),horizontal=a[1]===b[1]
 lock=axis(s.u)+' bloqueada nas duas pontas.'
 for(let j of [2*s.u,2*s.u+1]){
 const d=margins[j].d
 // Ancore as barras na borda da casa, sem cobrir as setas vizinhas.
 const anchor=plus(margins[j].point,d.map(x=>.32*x))
 h+=group(anchor,uai(horizontal?0:90))
 }
 }
 $('lock').textContent=lock
 const seq=s.seq
 $('pair').textContent=!seq?.first&&seq?.first!==0?'Dois empuxos seguidos formam um par.':axis(seq.first)+' → '+(seq.pending!=null?'aguardando o outro empuxo':axis(seq.second))
 if(free)for(let m of entries){
 let [i,j]=g.A[~m],d=minus(pos(j),pos(i)),p=place(~m)
 h+=group(p,'<g transform="rotate('+(Math.atan2(d[1],d[0])*180/Math.PI)+')" ><path d="M-.25 -.23H.23V.23H-.25Z" fill="transparent"/><path class="arrow" transform="scale(.75)" d="M-.17 0H.17L.035 -.135M.17 0L.035 .135" stroke="'+(s.p===1?'#354756':'#ed641c')+'" stroke-width=".078"  stroke-linejoin="round" fill="none" stroke-linecap="round"/></g>','tabindex="0" role="button" aria-label="Arreda por '+String.fromCharCode(65+g.C[i][0])+(g.C[i][1]+1)+' '+(d[0]?d[0]>0?'direita':'esquerda':d[1]>0?'baixo':'cima')+'" class="hit entry '+(selected===i?'hot':'')+'" data-m="'+m+'" data-tip="'+i+'"')
 }
 board.innerHTML=h
 $('round').textContent=series?'MD3 · Partida '+round:'Partida rápida'
 $('score').textContent=series?'Cinza '+score[1]+' × '+score[2]+' Laranja':''
 $('starter').textContent=(round===1&&!first?'Sorteio · ':'')+names[starter]+(turn?' começou':' começa')
 $('counter').textContent='Lance '+turn
 const count=s.seq?.count||0
 $('repeat').textContent='Pares '+count+'/3'
 $('dots').innerHTML=[1,2,3].map(n=>'<span class="'+(count>=n?'on':'')+'"></span>').join('')
 const over=!!(s.win||s.draw)
 $('result').hidden=!over
 if(over){
  $('phase').textContent='Fim da partida'
  $('status').textContent=s.win?names[s.win]+' venceu!':'Empate'
  $('hint').textContent=s.dual?'Alinhamento simultâneo. Quem arreda tem preferência!':s.win?'Fileira completa.':'O mesmo par de empuxos ocorreu três vezes seguidas.'
  if(s.win&&count===3)$('hint').textContent+=' A vitória prevalece sobre o empate por repetição.'
  if(series&&ended()){
   const leader=score[1]===score[2]?0:score[1]>score[2]?1:2
   $('phase').textContent=s.draw?'Partida empatada':names[s.win]+' venceu a partida'
   $('status').textContent=leader?names[leader]+' venceu a série!':'Série empatada'
  }else if(series)$('hint').textContent+=' '+names[3-starter]+' começa a próxima.'
 }
 for(const i of [1,2]){
  const e=$(i===1?'gray':'orange'), offline=mode===2&&!ready
  const current=!over&&!offline&&i===(busy?3-s.p:s.p)
  const role=mode===1?(me===i?'J1':'J2'):me===i?'Você':mode===0?'Bot':'Rival'
  e.classList.toggle('active',current)
  e.querySelector('h2').textContent=names[i]+' · '+role
  e.querySelector('span').textContent=([13,17,16,23,26,30,28,26,30,28][type]-s.b.filter(x=>x===i).length)+' na reserva'
  e.querySelector('small').textContent=over?(s.draw?'Empate':s.win===i?'Vitória':'Derrota'):offline?'Sem conexão':current?(busy?'Em movimento':'Vez de jogar'):'Aguardando'
  e.querySelector('.tip').textContent=!current?'':busy?'Movendo as peças…':!free?(mode===0?'O bot está pensando…':'Aguarde a outra pessoa.'):selected!=null?'Escolha uma seta para empurrar.':'Toque numa casa vazia ou use uma seta para arredar.'
 }
}
async function move(m,remote=false){
 if(busy||s.win||s.draw||!legal(g,s).includes(m))return
 if(mode===2&&!remote)conn.send({m,turn})
 let id=epoch;busy=true;selected=null;s=play(g,s,m,true);turn++

 if(s.win)score[s.win]++
 render(true)
 if(s.win||s.draw){offer();again.hidden=false}
 let dir=m<0?minus(pos(g.A[~m][1]),pos(g.A[~m][0])):[0,0]
 let list=s.steps.map(({v,from,to})=>{
 let a=from===-1?outside(to,dir):pos(from),b=to===-1?outside(from,dir.map(x=>-x)):pos(to)
 let el=document.createElementNS(board.namespaceURI,'g');el.innerHTML=piece(v);board.append(el)
 return {el,a,b,from,to}
 })
 let begin=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?1:m<0?645:262.5
 function frame(now){
 if(id!==epoch)return
 let t=Math.min(1,Math.max(0,(now-begin)/duration)),f=t*t*(3-2*t)
 for(let {el,a,b,from,to} of list){
 let p=a.map((x,i)=>x+(b[i]-x)*f),jump=Math.hypot(...minus(a,b))>1.1?Math.sin(t*Math.PI):0
 el.setAttribute('transform','translate('+p.join(' ')+') scale('+(m>=0?.6+.4*f:1+.19*jump)+')')
 el.style.opacity=to===-1?1-t:from===-1?Math.min(1,4*t):1
 }
 if(t<1)return requestAnimationFrame(frame)
 busy=false;render()
 think()
 }
 frame(begin)
}
function think(){
 if(mode||s.p===me||s.win||s.draw)return
 const id=epoch,args={g,s,lv:level},started=performance.now()
 // Repete o tempo de espera e cálculo sem alterar a busca.
 const done=m=>{
  if(id!==epoch)return
  setTimeout(()=>{if(id===epoch)move(m)},performance.now()-started)
 }
 setTimeout(()=>{
 if(id!==epoch)return
 let fallback=()=>done(bot(g,s,level))
 try{worker=new Worker('motor.js?v=10');worker.onmessage=e=>{if(id===epoch){worker.terminate();done(e.data)}};worker.onerror=e=>{e.preventDefault();fallback()};worker.postMessage(args)}catch{fallback()}
 },320)
}
function input(e){
 let target=e.target.closest('.hit');if(!active()||!target)return
 if(target.dataset.m){if($('quiet').checked&&e.pointerType==='touch'&&!target.classList.contains('hot'))return;return move(+target.dataset.m)}
 let i=+target.dataset.i
 if(!s.b[i])move(i);else {selected=selected===i?null:i;render()}
}
board.onclick=input
board.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();input(e)}}
board.onpointerover=e=>{let t=e.target.closest('.hit');if(!t)return;board.querySelectorAll('.entry').forEach(a=>a.classList.toggle('hot',a.dataset.tip===(t.dataset.i||t.dataset.tip)||+a.dataset.tip===selected))}
board.onpointerleave=()=>board.querySelectorAll('.entry').forEach(a=>a.classList.toggle('hot',+a.dataset.tip===selected))
$('quiet').onchange=()=>board.classList.toggle('quiet',$('quiet').checked)
$('help').onclick=()=>$('rules').showModal();$('close').onclick=()=>$('rules').close()
function setup(){
 proposed=null;mine=theirs=false;again.hidden=true;again.disabled=false
 epoch++;worker?.terminate();busy=false;selected=null;g=mapa(type);s={...g.initial,p:starter};turn=0
 $('title').textContent=$('map').options[type].text
 $('kind').textContent=mode===0?'Bot · '+$('level').options[level-1].text:mode===1?'Duas pessoas':'Partida online'
 render();think()
}
let joining=false
$('hostTab').onclick=()=>{joining=false;options()}
$('joinTab').onclick=()=>{joining=true;options();$('code').focus()}
$('code').oninput=()=>{$('code').value=$('code').value.replace(/[^0-9]/g,'').slice(0,4);options()}
$('code').onkeydown=e=>{if(e.key==='Enter')$('start').click()}
function options(){
 const online=at('mode')===2
 const join=online&&joining
 $('roomChoice').hidden=!online
 $('hostTab').setAttribute('aria-pressed',String(!join))
 $('joinTab').setAttribute('aria-pressed',String(join))
 $('menu').classList.toggle('joining',join)
 $('roomInput').hidden=!join
 $('options').hidden=join
 for(let id of ['format','first'])$(id).parentElement.hidden=join
 $('start').disabled=join&&!/^[0-9]{4}$/.test($('code').value)

 $('level').parentElement.hidden=at('mode')!==0
 $('colorLabel').textContent=at('mode')===1?'Cor do jogador 1':'Sua cor'
 $('formatInfo').hidden=join||at('format')!==1
 $('start').textContent=online?(join?'Entrar na sala':'Criar sala'):'Nova partida　↗'
}
$('mode').onchange=$('format').onchange=options
function start(room){
 $('menu').hidden=true;$('match').hidden=$('exit').hidden=false;window.scrollTo(0,0)
 version++;peer?.destroy();peer=conn=null;mode=at('mode');type=at('map');level=at('level')+1;ready=false;guest=!!room;me=at('color')+1
 series=at('format')===1;first=at('first')
 $('net').hidden=mode!==2;$('match').classList.toggle('waiting',mode===2)
 $('roomRow').hidden=$('retry').hidden=true;$('copy').hidden=false;$('copy').textContent='Copiar'
 if(!room)window.history.replaceState(null,'',location.pathname)
 resetSeries(guest?1:drawStarter());if(mode===2)online(room,version)
}
$('start').onclick=()=>start(at('mode')===2&&joining?$('code').value:null)
$('retry').onclick=()=>$('exit').click()
function note(t){$('notice').textContent=t}
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText($('roomNumber').textContent);$('copy').textContent='Copiado!'}
 catch{note('Selecione o número da sala e copie os quatro dígitos.')}
}
async function online(room,v,attempt=0){
 const host=!room
 const code=room||String(Math.floor(Math.random()*9000)+1000)
 const address='arreda-enyo-v8-'+code
 note(host?'Criando sala…':'Entrando na sala '+code+'…')
 if(!window.Peer)await new Promise(resolve=>{let a=document.createElement('script');a.src='peerjs.min.js';a.onload=a.onerror=resolve;document.head.append(a)})
 if(v!==version)return
 if(!window.Peer){note('Não foi possível carregar o modo online.');$('retry').hidden=false;return}
 const local=peer=host?new Peer(address):new Peer()
 let closed=false
 const stale=()=>closed||v!==version||peer!==local
 let timer=setTimeout(()=>fail('A conexão demorou demais. Confira a rede e tente de novo.'),25000)
 function fail(message){
  if(stale())return
  closed=true;clearTimeout(timer);ready=false;again.disabled=true
  $('retry').hidden=turn>0;$('roomRow').hidden=true
  note(typeof message==='string'?message:'Sem conexão. Crie uma nova sala ou tente outra rede.')
  local.destroy();render()
 }
 local.on('error',e=>{
  if(stale()||ready&&e.type==='peer-unavailable')return
  if(host&&e.type==='unavailable-id'&&attempt<12){
   closed=true;clearTimeout(timer);local.destroy();online(null,v,attempt+1);return
  }
  fail(e.type==='peer-unavailable'?'Sala não encontrada. Confira o número com quem criou a sala.':null)
 })
 function attach(ch){
 if(stale()){ch.close();return}
 if(conn){
  ch.on('error',()=>{})
  ch.on('open',()=>{ch.send({full:true});setTimeout(()=>ch.close(),750)})
  return
 }
 conn=ch
 ch.on('open',()=>{
 if(stale())return
 if(host){conn.send({type,protocol:8,series,first,starter,hostColor:me});joined()}
 })
 function joined(){
 clearTimeout(timer);ready=true;$('match').classList.remove('waiting')
 $('roomNumber').textContent=code;$('roomRow').hidden=false;$('copy').hidden=true
 note('Conectado. Você joga de '+names[me]+'.');render()
 }
 ch.on('data',d=>{
 if(stale()||!d)return
 if(!host&&!ready&&d.full)return fail('Sala cheia. Já há dois jogadores nessa partida.')
 if(!host&&!ready&&d.protocol!==8){note("Versões diferentes. Atualizem as duas páginas.");return}
 if(!host&&!ready&&Number.isInteger(d.type)&&d.type>=0&&d.type<$('map').length&&[1,2].includes(d.hostColor)&&[1,2].includes(d.starter)&&[0,1,2].includes(d.first)){
  type=d.type;me=3-d.hostColor;series=!!d.series;first=d.first
  $('map').selectedIndex=type;$('format').selectedIndex=+series;$('first').selectedIndex=first;$('color').selectedIndex=me-1
  resetSeries(d.starter);joined();return
 }
 if(ready&&d.again===true&&d.turn===turn&&(s.win||s.draw)){
  if(guest&&ended()){if(![1,2].includes(d.proposed))return;proposed=d.proposed}
  theirs=true;offer();return
 }
 if(ready&&d.turn===turn&&s.p!==me&&Number.isInteger(d.m)){
 let id=epoch;function receive(){if(epoch!==id||d.turn!==turn)return;if(busy)setTimeout(receive,50);else move(d.m,true)}receive()
 }
 })
 ch.on('close',fail);ch.on('error',fail)
 }
 local.on('connection',ch=>host?attach(ch):ch.close())
 local.on('open',()=>{
 if(stale())return
 if(!host)return attach(local.connect(address,{reliable:true}))
 clearTimeout(timer)
 $('roomNumber').textContent=code;$('roomRow').hidden=false
 note('Passe estes quatro dígitos ao adversário e mantenha a aba aberta. Aguardando jogador…')
 })
}
function chooseMap(t){
 $('map').selectedIndex=t
 if(t>=4)$('gems').checked=t<7
 const base=t>=7?t-3:t
 $('desc').textContent=['Quatro casas por lado. Complete uma linha, coluna ou diagonal.','As quatro pontas estendem duas linhas e duas colunas.','Cinco linhas de quatro casas, deslocadas em degraus.','A Joia fixa no centro vale para os dois jogadores. O empuxo salta a Joia.','Duas pontas na base e uma abertura entre elas.','Duas casas centrais ligam as metades da Colmeia.','Quatro torres nos cantos e duas passagens laterais.'][base]+(t>=4?(t>=7?' Sem Joias.':[' Duas Joias nas pontas.',' Duas Joias no centro.',' Quatro Joias nos cantos.'][t-4]):'')
 const cards=ids=>ids.map(i=>{
 let m=mapa(i>=4&&!$('gems').checked?i+3:i),chosen=base===i
 return '<button data-map="'+i+'" aria-pressed="'+chosen+'"><svg viewBox="0 0 '+m.n+' '+(m.C.at(-1)[1]+1)+'">'+m.C.map(([x,y],k)=>group([x+.5,y+.5],'<rect x="-.44" y="-.44" width=".88" height=".88" rx=".12" fill="'+(chosen?'#fff3d8':'#cddbd1')+'"/>'+(m.initial.b[k]===3?piece(3):''))).join('')+'</svg><b>'+$('map').options[i].text+'</b><span>'+m.C.length+' casas</span></button>'
 }).join('')
 $('maps').innerHTML=cards([0,1,2,3])
 $('tests').innerHTML=cards([4,5,6])
}
$('gems').onchange=()=>{const t=at('map');chooseMap(t<4?t:4+(t-4)%3+($('gems').checked?0:3))}
$('tests').onclick=e=>{const b=e.target.closest('button');if(b)chooseMap(+b.dataset.map+($('gems').checked?0:3))}
$('maps').onclick=e=>{let b=e.target.closest('button');if(b)chooseMap(+b.dataset.map)}

$('exit').onclick=()=>{
 if((turn||ready)&&!s.win&&!s.draw&&!confirm('Sair da partida e voltar ao menu?'))return
 epoch++;version++;worker?.terminate();peer?.destroy();conn=peer=null;ready=false;busy=false;turn=0
 $('match').hidden=$('exit').hidden=true;$('menu').hidden=false
 window.history.replaceState(null,'',location.pathname)
 chooseMap(type);options();window.scrollTo(0,0)
}
options();chooseMap(at('map'));

