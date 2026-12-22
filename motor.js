'use strict'
function mapaTeste(tipo){
 const rows=[
  ["#####","#####","#####","#####","##.##","*...*"],
  ["..###..",".#####.","###*###","###*###",".#####.","..###.."],
  ["*#..#*","######",".####.",".####.","######","*#..#*"]
 ][(tipo-4)%3].map(r=>tipo>=7?r.replaceAll('*','#'):r)
 // Cada trecho contínuo é independente. Joias contam na vitória e são puladas no empuxo.
 const C=[],A=[],W=[]
 rows.forEach((r,y)=>[...r].forEach((v,x)=>{if(v!=='.')C.push([x,y])}))
 for(let [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
 const at=(x,y)=>C.findIndex(([a,b])=>a===x&&b===y)
 for(let [x,y] of C.slice().sort((a,b)=>dx?a[1]-b[1]:a[0]-b[0])){
 if(at(x-dx,y-dy)>=0)continue
 let l=[]
 while(at(x,y)>=0){l.push(at(x,y));x+=dx;y+=dy}
 if(l.length>=4)W.push(l)
 if(!dx||!dy){
 let path=l.filter(i=>rows[C[i][1]][C[i][0]]!=='*')
 if(path.length>1)A.push(path,path.slice().reverse())
 }
 }}

 return {n:rows[0].length,C,A,W,initial:{u:-1,b:C.map(([x,y])=>rows[y][x]==='*'?3:0),p:1}}
}
function mapa(tipo){
 if(tipo>=4)return mapaTeste(tipo)
 const rows=[[4,4,4,4],[1,4,5,5,4,1],[4,4,4,4,4],[1,3,5,7,5,3,1]][Math.min(tipo,3)]
 const n=[4,6,6,7][Math.min(tipo,3)],C=[],A=[],W=[]
 rows.forEach((r,y)=>{let x=tipo===1?[3,1,1,0,1,2][y]:tipo===2?[0,0,1,2,2][y]:(n-r)/2
 for(let j=0;j<r;j++)C.push([x+j,y])})
 for(let d=0;d<4;d++)for(let k=-n;k<2*n;k++){
 let a=[];C.forEach(([x,y],i)=>{if([y,x,x+y,x-y][d]===k)a.push(i)})
 if(a.length>=4)W.push(a)
 if(d<2&&a.length>=2)A.push(a,a.slice().reverse())
 }
 let b=C.map((_,i)=>tipo===3&&i===12?3:0)
 return {C,A,W,n,initial:{b,u:-1,p:1}}
}
function legal(g,s){
 let moves=[]
 s.b.forEach((v,i)=>{if(!v)moves.push(i)})
 g.A.forEach((a,j)=>{if(s.b[a[0]]&&(j>>1)!==s.u)moves.push(~j)})
 return moves
}
// O primeiro empuxo após uma colocação inicia o par. O sentido não altera o eixo.
function sequence(s,m){
 if(m>=0)return {count:0}
 const axis=(~m)>>1,prev=s.seq||{count:0}
 if(prev.pending==null)return {pending:axis,count:prev.first===axis?prev.count:0,first:axis,second:prev.second}
 return {first:prev.pending,second:axis,count:prev.second===axis?prev.count+1:1}
}
function play(g,s,m,trace=false){
 const b=s.b.slice(),p=s.p,a=m<0?g.A[~m]:[m],u=m<0?(~m>>1):s.u
 let q=p,from=-1,steps=[]
 for(let i of a){
 if(b[i]===3)continue
 if(trace)steps.push({from,to:i,v:q})
 let old=b[i];b[i]=q;q=old;from=i;if(!q)break
 }
 if(q&&trace)steps.push({from,to:-1,v:q})
 let own=null,other=null
 for(let line of g.W){
 let mask=3
 for(let i of line){mask&=b[i];if(!mask)break}
 if(mask===p)own=line
 else if(mask===3-p)other=line
 }
 let lost=q===3,win=lost?3-p:own?p:other?3-p:0
 const seq=sequence(s,m)
 return {b,p:3-p,u,win,seq,draw:!win&&seq.count===3,line:lost?null:own||other,steps,lost,dual:!!(own&&other),m}
}
function evaluate(g,s){
 let score=0
 for(let a of g.W){
 let x=0,y=0
 for(let i of a){let v=s.b[i];if(v&s.p)x++;if(v&(3-s.p))y++}
 let val=[0,480,72,12,3,1,0,0]
 score+=(val[a.length-x]||0)/(1+(a.length-y-(a.length-x)>0?1:0))-(val[a.length-y]||0)/(1+(a.length-x-(a.length-y)>0?1:0))
 }
 return score
}
function bot(g,s,lv){
 let choices=legal(g,s),random=a=>a[Math.floor(Math.random()*a.length)]
 if(lv===1){
 let safe=choices.filter(m=>!play(g,s,m).lost)
 if(Math.random()<.72)return random(safe.length?safe:choices)
 }
 const deadline=performance.now()+[0,100,250,600,1400][lv],stop={},M=1e6
 let nodes=0,best=random(choices)
 function search(st,d,alpha,beta,root){
 if((++nodes&255)===0&&performance.now()>deadline)throw stop
 let list=[],value=-Infinity,ties=[]
 for(let m of legal(g,st)){
 let t=play(g,st,m)
 if(t.win===st.p){if(root)best=m;return M+d}
 list.push({m,t,v:t.win?-M-d:-evaluate(g,t)})
 }
 if(d>1)list.sort((a,b)=>b.v-a.v)
 for(let {m,t,v} of list){
 if(!t.win){
 if(t.draw)v=0
 else if(d>1)v=-search(t,d-1,root?-Infinity:-beta,root?Infinity:-alpha,false)
 }
 if(v>value){ties=[m];value=v}else if(v===value)ties.push(m)
 alpha=Math.max(alpha,v);if(alpha>=beta)break
 }
 if(root)best=random(ties)
 return value
 }
 try{for(let d=1;d<=[0,1,2,3,5][lv];d++)if(search(s,d,-Infinity,Infinity,true)>M)break}catch(e){if(e!==stop)throw e}
 return best
}
if(typeof document==='undefined'&&typeof self!=='undefined')self.onmessage=e=>{let {g,s,lv}=e.data;self.postMessage(bot(g,s,lv))}

