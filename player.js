
const cfg=window.MP_CONFIG,sb=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey),$=s=>document.querySelector(s);
const token=new URLSearchParams(location.search).get('token');let player=null,game=null;
const money=n=>new Intl.NumberFormat('en-SA',{maximumFractionDigits:0}).format(Number(n||0));
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2200)}
function esc(s){return String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
async function init(){
 if(!token)return renderError('Invalid player link.');
 const {data:p,error}=await sb.from('players').select('*').eq('token',token).maybeSingle();if(error||!p)return renderError('Player link not found.');player=p;
 const {data:games}=await sb.from('games').select('*,game_players!inner(*)').eq('status','live').eq('game_players.player_id',p.id).order('created_at',{ascending:false}).limit(1);
 game=games?.[0];render();if(game)subscribe();
}
function renderError(t){$('#playerApp').innerHTML=`<h2>${esc(t)}</h2>`}
async function render(){
 if(!game){$('#playerApp').innerHTML=`<div class="monogram" style="margin:auto">MP</div><div class="big-name">${esc(player.name)}</div><p class="muted">You are not currently in a live game.</p>`;return}
 const {data:req}=await sb.from('requests').select('*').eq('game_id',game.id).eq('player_id',player.id).order('created_at',{ascending:false}).limit(8);
 $('#playerApp').innerHTML=`<div class="monogram" style="margin:auto">MP</div><div class="big-name">${esc(player.name)}</div><p class="muted">${esc(game.name)}${game.location?' · '+esc(game.location):''}</p>
 <h3 class="subhead">Request Buy-in</h3><p class="muted">Default payment type is Minus.</p>
 <div class="request-buttons">${[500,1000,2000,3000,5000].map(a=>`<button class="chip-btn" onclick="requestBuyin(${a},'minus')">+${money(a)}<br><small>Minus</small></button>`).join('')}</div>
 <label>Custom amount<input id="custom" type="number" class="input" placeholder="500"></label>
 <div class="actions"><button class="primary" onclick="customReq('minus')">Request Minus</button><button class="chip-btn cash" onclick="customReq('cash')">I Paid Cash</button></div>
 <h3 class="subhead">Recent Requests</h3><div class="stack">${(req||[]).map(r=>`<div class="row-card row-top"><div><b>${money(r.amount)}</b><div class="muted">${r.payment_type}</div></div><span class="badge ${r.status==='pending'?'pending':r.status==='approved'?'cash':'minus'}">${r.status}</span></div>`).join('')||'<p class="muted">No requests yet.</p>'}</div>`;
}
window.requestBuyin=async(amount,type='minus')=>{const {error}=await sb.from('requests').insert({game_id:game.id,player_id:player.id,request_type:'buyin',amount,payment_type:type,status:'pending'});if(error)return toast(error.message);toast('Request sent');render()}
window.customReq=type=>{const a=Number($('#custom').value);if(!a)return toast('Enter amount');requestBuyin(a,type)}
function subscribe(){sb.channel('player-'+player.id).on('postgres_changes',{event:'*',schema:'public',table:'requests',filter:`player_id=eq.${player.id}`},render).subscribe()}
init();
