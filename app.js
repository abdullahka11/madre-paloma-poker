
const cfg=window.MP_CONFIG;
const sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey);
let state={players:[],activeGame:null,gamePlayers:[],transactions:[],requests:[]};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const money=n=>new Intl.NumberFormat('en-SA',{maximumFractionDigits:0}).format(Number(n||0));
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2200)}
function showView(id){$$('.view').forEach(v=>v.classList.remove('active'));$('#'+id).classList.add('active');window.scrollTo(0,0);if(id==='playersView')loadPlayers();if(id==='newGameView')renderPlayerSelection();if(id==='historyView')loadHistory();if(id==='statsView')loadStats();}
$$('[data-view]').forEach(b=>b.onclick=()=>showView(b.dataset.view));$$('.back').forEach(b=>b.onclick=()=>showView('homeView'));
function modal(html){$('#modalBox').innerHTML=html;$('#modal').classList.remove('hidden');$('.close')?.addEventListener('click',closeModal)}
function closeModal(){$('#modal').classList.add('hidden')} $('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
async function loadPlayers(){
 const {data,error}=await sb.from('players').select('*').order('name'); if(error)return toast(error.message);
 state.players=data||[]; renderPlayers(); renderPlayerSelection();
}
function renderPlayers(){
 const q=($('#playerSearch').value||'').toLowerCase();
 $('#playersList').innerHTML=state.players.filter(p=>p.name.toLowerCase().includes(q)).map(p=>`
 <div class="row-card"><div class="row-top"><div><h3>${esc(p.name)}</h3><div class="muted">${esc(p.phone||'No phone')} · ${esc(p.preferred_payment||'Not set')}</div></div><span class="badge cash">Active</span></div>
 <div class="actions"><button class="chip-btn" onclick="editPlayer('${p.id}')">Edit</button><button class="chip-btn" onclick="sharePlayer('${p.token}','${escAttr(p.name)}')">Share Link</button><button class="chip-btn red" onclick="deletePlayer('${p.id}')">Delete</button></div></div>`).join('')||'<div class="row-card muted">No players yet.</div>';
}
$('#playerSearch').oninput=renderPlayers; $('#addPlayerBtn').onclick=()=>playerForm();
function playerForm(p={}){
 modal(`<div class="modal-title"><h3>${p.id?'Edit':'Add'} Player</h3><button class="close">×</button></div>
 <label>Name<input id="pfName" class="input" value="${escAttr(p.name||'')}"></label>
 <label>Phone<input id="pfPhone" class="input" value="${escAttr(p.phone||'')}"></label>
 <label>IBAN<input id="pfIban" class="input" value="${escAttr(p.iban||'')}"></label>
 <label>Preferred payment<input id="pfPay" class="input" value="${escAttr(p.preferred_payment||'')}"></label>
 <button id="savePlayer" class="primary wide">Save Player</button>`);
 $('#savePlayer').onclick=async()=>{const name=$('#pfName').value.trim();if(!name)return toast('Enter player name');
 const payload={name,phone:$('#pfPhone').value.trim(),iban:$('#pfIban').value.trim(),preferred_payment:$('#pfPay').value.trim()};
 const r=p.id?await sb.from('players').update(payload).eq('id',p.id):await sb.from('players').insert(payload); if(r.error)return toast(r.error.message);closeModal();loadPlayers();};
}
window.editPlayer=id=>playerForm(state.players.find(p=>p.id===id));
window.deletePlayer=async id=>{if(!confirm('Delete this player?'))return;const {error}=await sb.from('players').delete().eq('id',id);if(error)return toast(error.message);loadPlayers();}
window.sharePlayer=async(token,name)=>{const url=`${location.origin}${location.pathname.replace(/index\.html$/,'')}player.html?token=${token}`; if(navigator.share)await navigator.share({title:`${name} · Madre Paloma`,url});else{await navigator.clipboard.writeText(url);toast('Player link copied')}};
function renderPlayerSelection(){
 $('#selectPlayersList').innerHTML=state.players.map(p=>`<div class="row-card select-row"><input type="checkbox" value="${p.id}" id="sel-${p.id}"><label for="sel-${p.id}">${esc(p.name)}</label></div>`).join('')||'<div class="row-card muted">Add players first.</div>';
}
$('#startGameBtn').onclick=async()=>{
 const ids=$$('#selectPlayersList input:checked').map(x=>x.value), name=$('#gameName').value.trim();
 if(!name)return toast('Enter a game name'); if(ids.length<2)return toast('Select at least 2 players');
 const {data:g,error}=await sb.from('games').insert({name,location:$('#gameLocation').value.trim(),notes:$('#gameNotes').value.trim(),status:'live'}).select().single();
 if(error)return toast(error.message);
 const rows=ids.map(player_id=>({game_id:g.id,player_id})); const r=await sb.from('game_players').insert(rows); if(r.error)return toast(r.error.message);
 state.activeGame=g; await loadLiveGame(g.id); showView('liveGameView'); subscribeRealtime(g.id);
};
async function findActiveGame(){const {data}=await sb.from('games').select('*').eq('status','live').order('created_at',{ascending:false}).limit(1).maybeSingle();if(data){state.activeGame=data;$('#liveGameShortcut').innerHTML=`<button class="primary wide" id="resumeGame">Resume Live Game: ${esc(data.name)}</button>`;$('#resumeGame').onclick=async()=>{await loadLiveGame(data.id);showView('liveGameView');subscribeRealtime(data.id)}}}
async function loadLiveGame(gameId){
 const {data:g}=await sb.from('games').select('*').eq('id',gameId).single();state.activeGame=g;
 const {data:gp}=await sb.from('game_players').select('*,players(*)').eq('game_id',gameId);state.gamePlayers=gp||[];
 const {data:t}=await sb.from('transactions').select('*').eq('game_id',gameId).order('created_at');state.transactions=t||[];
 const {data:r}=await sb.from('requests').select('*,players(name)').eq('game_id',gameId).eq('status','pending').order('created_at');state.requests=r||[];
 renderLive();
}
function sumsFor(pid){const ts=state.transactions.filter(t=>t.player_id===pid);return{minus:ts.filter(t=>t.kind==='buyin'&&t.payment_type==='minus').reduce((a,b)=>a+Number(b.amount),0),cash:ts.filter(t=>t.kind==='buyin'&&t.payment_type==='cash').reduce((a,b)=>a+Number(b.amount),0)}}
function renderLive(){
 const g=state.activeGame;$('#liveGameTitle').textContent=g.name;$('#liveGameMeta').textContent=[g.location,new Date(g.created_at).toLocaleString('en-SA')].filter(Boolean).join(' · ');
 let tm=0,tc=0; state.gamePlayers.forEach(gp=>{const s=sumsFor(gp.player_id);tm+=s.minus;tc+=s.cash});$('#totalMinus').textContent=money(tm);$('#totalCash').textContent=money(tc);$('#totalChips').textContent=money(tm+tc);
 $('#requestBanner').innerHTML=state.requests.map(r=>`<div class="request"><div class="row-top"><div><b>${esc(r.players?.name||'Player')}</b><div class="muted">${money(r.amount)} · ${r.payment_type==='cash'?'Cash Paid':'Minus'}</div></div><span class="badge pending">Pending</span></div><div class="actions"><button class="primary small" onclick="approveRequest('${r.id}')">Accept</button><button class="danger small" onclick="rejectRequest('${r.id}')">Reject</button></div></div>`).join('');
 $('#livePlayersList').innerHTML=state.gamePlayers.map(gp=>{const p=gp.players,s=sumsFor(gp.player_id);return`<div class="row-card"><div class="row-top"><div><h3>${esc(p.name)}</h3><div class="muted">Default buy-in: Minus</div></div><button class="ghost small" onclick="openPlayer('${gp.player_id}')">Details</button></div><div class="player-metrics"><div><span>CHIPS</span><b>${money(s.minus+s.cash)}</b></div><div><span>MINUS</span><b class="negative">${money(s.minus)}</b></div><div><span>CASH PAID</span><b class="positive">${money(s.cash)}</b></div></div><div class="actions">${[500,1000,2000,3000,5000].map(a=>`<button class="chip-btn" onclick="quickBuyin('${gp.player_id}',${a})">+${money(a)}</button>`).join('')}</div></div>`}).join('');
}
window.quickBuyin=async(pid,amount)=>{const {error}=await sb.from('transactions').insert({game_id:state.activeGame.id,player_id:pid,kind:'buyin',amount,payment_type:'minus'});if(error)return toast(error.message);await loadLiveGame(state.activeGame.id);toast(`+${money(amount)} Minus`)};
window.openPlayer=pid=>{const gp=state.gamePlayers.find(x=>x.player_id===pid),s=sumsFor(pid),ts=state.transactions.filter(t=>t.player_id===pid).slice().reverse();
 modal(`<div class="modal-title"><h3>${esc(gp.players.name)}</h3><button class="close">×</button></div>
 <div class="summary-grid"><div class="metric"><span>Chips</span><b>${money(s.minus+s.cash)}</b></div><div class="metric"><span>Minus</span><b>${money(s.minus)}</b></div><div class="metric"><span>Cash</span><b>${money(s.cash)}</b></div></div>
 <label>Custom amount<input id="customAmt" type="number" class="input" placeholder="500"></label>
 <div class="actions"><button id="addMinus" class="primary">Add Minus</button><button id="addCash" class="chip-btn cash">Cash Paid</button></div>
 <h3 class="subhead">Transactions</h3><div class="stack">${ts.map(t=>`<div class="row-card"><div class="row-top"><div><b>${money(t.amount)}</b> <span class="badge ${t.payment_type==='cash'?'cash':'minus'}">${t.payment_type}</span></div><button class="chip-btn red" onclick="deleteTx('${t.id}','${pid}')">Delete</button></div></div>`).join('')||'<div class="muted">No transactions.</div>'}</div>`);
 const add=async(type)=>{const a=Number($('#customAmt').value);if(!a)return toast('Enter amount');const {error}=await sb.from('transactions').insert({game_id:state.activeGame.id,player_id:pid,kind:'buyin',amount:a,payment_type:type});if(error)return toast(error.message);closeModal();loadLiveGame(state.activeGame.id)};$('#addMinus').onclick=()=>add('minus');$('#addCash').onclick=()=>add('cash');
}
window.deleteTx=async(id,pid)=>{const {error}=await sb.from('transactions').delete().eq('id',id);if(error)return toast(error.message);closeModal();await loadLiveGame(state.activeGame.id);openPlayer(pid)}
window.approveRequest=async id=>{const r=state.requests.find(x=>x.id===id);const a=await sb.from('transactions').insert({game_id:r.game_id,player_id:r.player_id,kind:'buyin',amount:r.amount,payment_type:r.payment_type,request_id:id});if(a.error)return toast(a.error.message);await sb.from('requests').update({status:'approved',resolved_at:new Date().toISOString()}).eq('id',id);loadLiveGame(state.activeGame.id)}
window.rejectRequest=async id=>{await sb.from('requests').update({status:'rejected',resolved_at:new Date().toISOString()}).eq('id',id);loadLiveGame(state.activeGame.id)}
$('#finishGameBtn').onclick=()=>finishModal();
function finishModal(){modal(`<div class="modal-title"><h3>Finish Game</h3><button class="close">×</button></div><p class="muted">Enter each player's final cash-out amount.</p>${state.gamePlayers.map(gp=>`<label>${esc(gp.players.name)}<input class="input cashout" data-pid="${gp.player_id}" type="number" min="0" value="${gp.cashout||0}"></label>`).join('')}<button id="calcFinish" class="primary wide">Calculate & Finish</button>`);$('#calcFinish').onclick=finishGame}
async function finishGame(){
 const outs=$$('.cashout').map(x=>({player_id:x.dataset.pid,cashout:Number(x.value||0)}));
 for(const o of outs){const r=await sb.from('game_players').update({cashout:o.cashout}).eq('game_id',state.activeGame.id).eq('player_id',o.player_id);if(r.error)return toast(r.error.message)}
 const {error}=await sb.from('games').update({status:'finished',ended_at:new Date().toISOString()}).eq('id',state.activeGame.id);if(error)return toast(error.message);
 closeModal(); const result=computeSettlement(outs); showSettlement(result); state.activeGame=null;$('#liveGameShortcut').innerHTML='';
}
function computeSettlement(outs){
 const entities=[];let tableCash=0;
 for(const gp of state.gamePlayers){const s=sumsFor(gp.player_id),co=outs.find(x=>x.player_id===gp.player_id)?.cashout||0;tableCash+=s.cash;entities.push({name:gp.players.name,balance:co-s.minus,profit:co-(s.minus+s.cash)})}
 entities.push({name:'Table Cash',balance:-tableCash,profit:0});
 const debtors=entities.filter(x=>x.balance<-.001).map(x=>({...x,amt:-x.balance})), creditors=entities.filter(x=>x.balance>.001).map(x=>({...x,amt:x.balance}));const transfers=[];let i=0,j=0;
 while(i<debtors.length&&j<creditors.length){const a=Math.min(debtors[i].amt,creditors[j].amt);if(a>0)transfers.push({from:debtors[i].name,to:creditors[j].name,amount:a});debtors[i].amt-=a;creditors[j].amt-=a;if(debtors[i].amt<.001)i++;if(creditors[j].amt<.001)j++}
 return{entities:entities.filter(x=>x.name!=='Table Cash'),transfers};
}
function showSettlement(r){modal(`<div class="modal-title"><h3>Game Finished</h3><button class="close">×</button></div><h3 class="subhead">Player Results</h3>${r.entities.map(x=>`<div class="row-card row-top"><b>${esc(x.name)}</b><b class="${x.profit>=0?'positive':'negative'}">${x.profit>=0?'+':''}${money(x.profit)}</b></div>`).join('')}<h3 class="subhead">Settlement</h3>${r.transfers.map(x=>`<div class="settlement"><b>${esc(x.from)}</b> pays <b>${esc(x.to)}</b> <strong>${money(x.amount)}</strong></div>`).join('')||'<p class="muted">No transfers required.</p>'}<button class="primary wide" onclick="closeModal();showView('homeView');loadHistory()">Done</button>`)}
async function loadHistory(){
 const {data}=await sb.from('games').select('*,game_players(*,players(name)),transactions(*)').eq('status','finished').order('ended_at',{ascending:false});window.historyData=data||[];renderHistory();
}
function renderHistory(){const q=($('#historySearch').value||'').toLowerCase();const arr=(window.historyData||[]).filter(g=>(g.name+' '+(g.location||'')+' '+g.game_players.map(x=>x.players?.name).join(' ')).toLowerCase().includes(q));$('#historyList').innerHTML=arr.map(g=>`<div class="row-card"><div class="row-top"><div><h3>${esc(g.name)}</h3><div class="muted">${new Date(g.ended_at).toLocaleString('en-SA')} · ${esc(g.location||'')}</div></div><span class="badge cash">Finished</span></div><div class="muted" style="margin-top:9px">${g.game_players.map(x=>esc(x.players?.name)).join(' · ')}</div></div>`).join('')||'<div class="row-card muted">No finished games.</div>'} $('#historySearch').oninput=renderHistory;
async function loadStats(){
 const {data}=await sb.from('games').select('id,status,game_players(*,players(id,name)),transactions(*)').eq('status','finished');const m={};
 (data||[]).forEach(g=>g.game_players.forEach(gp=>{const p=gp.players;if(!p)return;m[p.id]??={name:p.name,games:0,profit:0,biggestWin:0,biggestLoss:0};const buy=g.transactions.filter(t=>t.player_id===p.id&&t.kind==='buyin').reduce((a,b)=>a+Number(b.amount),0);const pr=Number(gp.cashout||0)-buy;m[p.id].games++;m[p.id].profit+=pr;m[p.id].biggestWin=Math.max(m[p.id].biggestWin,pr);m[p.id].biggestLoss=Math.min(m[p.id].biggestLoss,pr)}));
 $('#statsList').innerHTML=Object.values(m).sort((a,b)=>b.profit-a.profit).map((x,i)=>`<div class="row-card"><div class="row-top"><div><h3>#${i+1} ${esc(x.name)}</h3><div class="muted">${x.games} games · Biggest win ${money(x.biggestWin)} · Biggest loss ${money(x.biggestLoss)}</div></div><b class="${x.profit>=0?'positive':'negative'}">${x.profit>=0?'+':''}${money(x.profit)}</b></div></div>`).join('')||'<div class="row-card muted">Statistics appear after finished games.</div>';
}
function subscribeRealtime(gameId){sb.channel('game-'+gameId).on('postgres_changes',{event:'*',schema:'public',table:'requests',filter:`game_id=eq.${gameId}`},()=>loadLiveGame(gameId)).on('postgres_changes',{event:'*',schema:'public',table:'transactions',filter:`game_id=eq.${gameId}`},()=>loadLiveGame(gameId)).subscribe()}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}function escAttr(s){return esc(s)}
let deferredPrompt;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferredPrompt=e;$('#installBtn').classList.remove('hidden')});$('#installBtn').onclick=async()=>{if(deferredPrompt){deferredPrompt.prompt();deferredPrompt=null}};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
(async()=>{await loadPlayers();await findActiveGame()})();
