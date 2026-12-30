// Shared engine for all five experiments. Each HTML page supplies a config object C.
const $=s=>document.querySelector(s), esc=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const today=()=>new Date().toLocaleDateString('en-CA'), days=(a,b)=>Math.round((new Date(b)-new Date(a))/864e5);
const addDays=(d,n)=>new Date(new Date(d).getTime()+n*864e5).toISOString().slice(0,10);
let db=JSON.parse(localStorage.getItem(C.key)||'null')||{n:1,
 users:[{u:'admin',p:'admin123',admin:true,name:'Administrator',ans:'admin'}],
 items:C.seed.map((s,i)=>({id:i+1,...Object.fromEntries(C.fields.map((f,j)=>[f,s[j]]))})),
 books:[],msgs:[],mats:[],pages:{...C.pages}};
let me=null, page='home';
const save=()=>localStorage.setItem(C.key,JSON.stringify(db));
const item=id=>db.items.find(i=>i.id==id), title=i=>i?i[C.fields[0]]:'(removed)';
const lib=C.type==='library';
const free=(i,d)=>i.stock-db.books.filter(b=>b.item==i.id&&b.status==='Active'&&(lib||b.date===d)).reduce((s,b)=>s+b.qty,0);
const fine=b=>lib?Math.max(0,days(b.due,b.returned||today()))*5+(b.extra||0):0;
const form=(id,fields,label)=>`<form data-f="${id}">${fields.map(([n,t='text',v=''])=>
 `<label>${n}<input name="${n}" type="${t}" value="${esc(v)}" ${t==='file'?'':'required'}></label>`).join('')}<button>${label}</button></form>`;
const table=(head,rows)=>rows.length?`<div class="t"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`:'<p>No records.</p>';
const btn=(a,id,l)=>`<button data-a="${a}" data-id="${esc(id)}">${l}</button>`;

function bookRows(list,admin){return table(['Ref/PNR','User',C.item,lib?'Issue date':'Date',lib?'Due date':'Qty / Seat','Amount','Status',''],
 list.map(b=>[b.ref,esc(b.user),esc(title(item(b.item))),b.date,lib?b.due:`${b.qty} ${esc(b.seat||'')}`,
 lib?'Fine ₹'+fine(b):'₹'+b.amount+(b.refund!=null?` (refund ₹${b.refund})`:''),b.status,
 (b.status!=='Cancelled'&&b.status!=='Returned')?(lib?(admin?btn('return',b.ref,'Return')+btn('fine',b.ref,'Add fine'):''):
 btn('change',b.ref,'Change date')+btn('cancel',b.ref,'Cancel')+btn('print',b.ref,'Ticket')):'']))}

const views={
 home(){return `<h2>Search ${C.item}s</h2><input id="q" placeholder="Search by ${C.fields.filter(f=>f!=='stock').join(', ')}">
 ${lib?'':`<label>Travel / stay date<input id="d" type="date" min="${today()}" value="${today()}"></label>`}<div id="list"></div>`},
 history(){return `<h2>My history</h2>${bookRows(db.books.filter(b=>b.user===me.u))}`},
 profile(){return `<h2>My profile</h2>${form('profile',[['name','text',me.name],['email','email',me.email],['password','password',me.p]],'Save')}`},
 account(){return `<h2>Login</h2>${form('login',[['username'],['password','password']],'Login')}
 <h2>Register</h2>${form('register',[['username'],['name'],['email','email'],['password','password'],['security answer']],'Register')}
 <h2>Forgot password</h2>${form('forgot',[['username'],['security answer'],['new password','password']],'Reset')}`},
 info(){return Object.entries(db.pages).map(([k,v])=>`<h3>${esc(k)}</h3><p>${esc(v)}</p>`).join('')+`<h2>Contact / feedback</h2>${form('msg',[['name'],['message']],'Send')}`},
 status(){return `<h2>Check ${lib?'issue':'booking'} status</h2>${form('status',[['reference']],'Check')}<p id="out"></p>`},
 materials(){return `<h2>Study material</h2><input id="mq" placeholder="Filter by title, year or semester">
 ${me?.admin?form('mat',[['title'],['year'],['semester'],['file','file']],'Upload (under 1 MB)'):''}<div id="mats"></div>`},
 admin(){const total=db.books.filter(b=>b.status!=='Cancelled').reduce((s,b)=>s+(lib?fine(b):b.amount),0);
 return `<h2>Report</h2><p>Users: ${db.users.length-1} | Records: ${db.books.length} | ${lib?'Fines':'Revenue'}: ₹${total}</p>
 <h2>Add ${C.item}</h2>${form('add',C.fields.map(f=>[f]),'Add')}
 <h2>Inventory</h2>${table([...C.fields,''],db.items.map(i=>[...C.fields.map(f=>esc(i[f])),btn('edit',i.id,'Edit')+btn('del',i.id,'Delete')]))}
 ${lib?'<h2>Issue to student</h2>'+form('issue',[['username'],['book id','number']],'Issue'):''}
 <h2>All records</h2>${bookRows(db.books,true)}
 <h2>Users</h2>${table(['Username','Name','Email',''],db.users.filter(u=>!u.admin).map(u=>[esc(u.u),esc(u.name),esc(u.email),btn('deluser',u.u,'Delete')]))}
 <h2>Edit pages / news</h2>${Object.keys(db.pages).map(k=>btn('page',k,k)).join('')}
 <h2>Messages</h2>${table(['From','Message'],db.msgs.map(m=>[esc(m.name),esc(m.message)]))}`}
};

function render(){
 const nav=['home','info','status',...(lib?['materials']:[]),...(me?['history','profile']:['account']),...(me?.admin?['admin']:[])];
 $('#app').innerHTML=`<header style="background:${C.color}"><h1>${C.title}</h1><p>${C.tag}</p><nav>${nav.map(p=>btn('go',p,p)).join('')}${me?btn('logout','',`logout ${esc(me.u)}`):''}</nav></header><main>${page==='home'?C.art:''}${views[page]()}</main>`;
 if(page==='home')list(); if(page==='materials')mats();
}
function list(){const q=$('#q').value.toLowerCase(), d=$('#d')?.value;
 $('#list').innerHTML=db.items.filter(i=>C.fields.some(f=>String(i[f]).toLowerCase().includes(q))).map(i=>
 `<article>${C.fields.filter(f=>f!=='stock').map(f=>`<div><b>${f}:</b> ${esc(i[f])}</div>`).join('')}<div><b>available:</b> ${free(i,d)}</div>
 <div>${(i.reviews||[]).map(r=>`<small>${esc(r)}</small><br>`).join('')}</div>${btn('book',i.id,lib?'Borrow':'Book')}${btn('review',i.id,'Review')}</article>`).join('')||'<p>Nothing found.</p>'}
function mats(){const q=$('#mq').value.toLowerCase();
 $('#mats').innerHTML=table(['Title','Year','Semester','Download'],db.mats.filter(m=>`${m.title} ${m.year} ${m.semester}`.toLowerCase().includes(q))
 .map(m=>[esc(m.title),esc(m.year),esc(m.semester),`<a href="${esc(m.data)}" download="${esc(m.file)}">Download</a>`]))}

function book(user,i,date,qty=1,seat=''){
 const left=free(i,date);
 if(db.books.some(b=>lib&&b.user===user&&b.item==i.id&&b.status==='Active'))return alert('Already issued to this user');
 let status='Active';
 if(left<qty){if(!C.waitlist)return alert('Not available');status=db.books.filter(b=>b.item==i.id&&b.date===date&&b.status==='RAC').length<2?'RAC':'Waiting'}
 if(seat&&db.books.some(b=>b.item==i.id&&b.date===date&&b.seat===seat&&b.status==='Active'))return alert('Seat already taken');
 const ref=C.key.slice(0,2).toUpperCase()+String(1000+db.n++);
 db.books.push({ref,user,item:i.id,date,qty,seat,status,due:addDays(date,14),amount:(+i.price||0)*qty});
 save();alert(`Done. Reference: ${ref} (${status})`);
}

const submit={
 login(v){me=db.users.find(u=>u.u===v.username&&u.p===v.password)||null;if(!me)return alert('Wrong login');page='home'},
 register(v){if(db.users.some(u=>u.u===v.username))return alert('Username taken');
  db.users.push({u:v.username,p:v.password,name:v.name,email:v.email,ans:v['security answer']});alert('Registered. Please log in.')},
 forgot(v){const u=db.users.find(u=>u.u===v.username&&u.ans===v['security answer']);if(!u)return alert('Details do not match');u.p=v['new password'];alert('Password reset')},
 profile(v){Object.assign(me,{name:v.name,email:v.email,p:v.password});alert('Saved')},
 msg(v){db.msgs.push(v);alert('Sent')},
 status(v){const b=db.books.find(b=>b.ref===v.reference.trim().toUpperCase());$('#out').textContent=b?`${b.status}, date ${b.date}`:'Not found';return 'stay'},
 add(v){db.items.push({id:Math.max(0,...db.items.map(i=>i.id))+1,...v,stock:+v.stock})},
 issue(v){const i=item(v['book id']);if(!i||!db.users.some(u=>u.u===v.username))return alert('Unknown user or book');book(v.username,i,today())},
 mat(v,f){const file=f.elements.file.files[0];if(!file||file.size>1e6)return alert('Choose a file under 1 MB');
  const r=new FileReader();r.onload=()=>{db.mats.push({title:v.title,year:v.year,semester:v.semester,file:file.name,data:r.result});save();render()};r.readAsDataURL(file);return 'stay'}
};

const act={
 go(p){page=p},
 logout(){me=null;page='home'},
 book(id){if(!me){page='account';return}const i=item(id);
  if(lib)return book(me.u,i,today());
  const d=$('#d').value;if(!d||d<today())return alert('Choose a valid date');
  const qty=+prompt(`How many ${C.unit}?`,1);if(!Number.isInteger(qty)||qty<1)return;
  const names=prompt('Guest / passenger names and ages');if(!names)return;
  let seat='';if(C.seats&&qty===1){seat=prompt('Preferred seat number, e.g. 12');if(!seat)return}
  if(!confirm(`Pay ₹${i.price*qty}? (demo payment, no money is taken)`))return;
  book(me.u,i,d,qty,seat);const b=db.books.at(-1);if(b)b.names=names},
 review(id){if(!me){page='account';return}const t=prompt('Your review / comment');if(t)(item(id).reviews??=[]).push(`${me.u}: ${t}`)},
 cancel(ref){const b=db.books.find(b=>b.ref===ref),left=days(today(),b.date);
  if(!me.admin&&!C.refund&&left<3)return alert('Allowed only 3 or more days before the date');
  if(!confirm('Cancel this booking?'))return;
  b.refund=Math.round(b.amount*(left>=7?.9:left>=3?.5:left>=0?.25:0));b.status='Cancelled';
  const next=db.books.find(x=>x.item==b.item&&x.date===b.date&&(x.status==='RAC'||x.status==='Waiting')&&x.qty<=free(item(b.item),b.date));if(next)next.status='Active'},
 change(ref){const b=db.books.find(b=>b.ref===ref);if(!me.admin&&days(today(),b.date)<3)return alert('Allowed only 3 or more days before the date');
  const d=prompt('New date (YYYY-MM-DD)',b.date);if(!/^\d{4}-\d\d-\d\d$/.test(d||'')||d<today())return;
  if(free(item(b.item),d)<b.qty||db.books.some(x=>x!==b&&b.seat&&x.item==b.item&&x.date===d&&x.seat===b.seat&&x.status==='Active'))return alert('Not available on that date');
  b.date=d},
 print(ref){const b=db.books.find(b=>b.ref===ref),w=open('');if(!w)return;
  w.document.write(`<h2>${C.title}</h2><pre>${esc(`Reference: ${b.ref}\n${C.item}: ${title(item(b.item))}\nDate: ${b.date}\nNames: ${b.names||b.user}\nSeat: ${b.seat||'-'}\nPaid: ₹${b.amount}\nStatus: ${b.status}`)}</pre>`);w.print()},
 return(ref){const b=db.books.find(b=>b.ref===ref);b.returned=today();b.status='Returned';alert('Fine due: ₹'+fine(b))},
 fine(ref){const n=+prompt('Extra fine amount (damage etc.)');if(n>0){const b=db.books.find(b=>b.ref===ref);b.extra=(b.extra||0)+n}},
 edit(id){const i=item(id);for(const f of C.fields){const v=prompt(f,i[f]);if(v!==null&&v!=='')i[f]=f==='stock'?+v||0:v}},
 del(id){if(db.books.some(b=>b.item==id&&b.status==='Active'))return alert('It has active records');if(confirm('Delete?'))db.items=db.items.filter(i=>i.id!=id)},
 deluser(u){if(confirm('Delete user?'))db.users=db.users.filter(x=>x.u!==u)},
 page(k){const v=prompt(k,db.pages[k]);if(v)db.pages[k]=v}
};

document.addEventListener('click',e=>{const t=e.target.closest('[data-a]');if(!t)return;act[t.dataset.a](t.dataset.id);save();render()});
document.addEventListener('submit',e=>{e.preventDefault();const f=e.target;if(submit[f.dataset.f](Object.fromEntries(new FormData(f)),f)==='stay')return;save();render()});
document.addEventListener('input',e=>{if(e.target.id==='q'||e.target.id==='d')list();if(e.target.id==='mq')mats()});
render();
