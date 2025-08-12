
// Demo data & session
const DEMO = {
  users:[
    {u:'Ahmedallam', p:'5781829', role:'dev'},
    {u:'Admin', p:'102030405060', role:'admin'}
  ],
  drivers:[
    {id:1,name:'محمود المصري',phone:'50000001'},
    {id:2,name:'سالم الداوود',phone:'50000002'},
    {id:3,name:'علي المطيري',phone:'50000003'}
  ],
  orders:[
    {id:1001, company:'مطاعم السعادة', customer:'عميل 101', status:'assigned', price:1.2, lat:29.375, lng:47.99},
    {id:1002, company:'بقالة الخير', customer:'عميل 102', status:'delivered', price:2.8, lat:29.37, lng:47.98},
    {id:1003, company:'مطاعم السعادة', customer:'عميل 103', status:'pending', price:0.7, lat:29.38, lng:48.02}
  ],
  shifts:[],
  oil:[{date:'2025-01-12', plate:'KWD-1123', km:15000, note:'مركز A'}],
  fuel:[{date:'2025-01-12', plate:'KWD-1123', liters:40, cost:12.5}],
  service:[{date:'2025-02-10', plate:'KWD-1123', item:'فرامل', cost:25}],
  accounting:[{date:'2025-08-10', type:'قبض', amount:120.5, note:'دفعة شركة السعادة'}],
  contracts:[{id:1, party:'شركة السعادة', type:'شركة', start:'2025-01-01', end:'2025-12-31'}]
};

function saveDemo(){
  localStorage.setItem('AT_DATA', JSON.stringify(DEMO));
}
function loadData(){
  const s = localStorage.getItem('AT_DATA');
  if(!s){ saveDemo(); return DEMO; }
  try{ return JSON.parse(s); } catch(e){ saveDemo(); return DEMO; }
}
function saveData(d){ localStorage.setItem('AT_DATA', JSON.stringify(d)); }

function setSession(user){ localStorage.setItem('AT_SESSION', JSON.stringify(user)); }
function getSession(){ try{ return JSON.parse(localStorage.getItem('AT_SESSION')||'null'); }catch(e){return null} }
function clearSession(){ localStorage.removeItem('AT_SESSION'); }

// ---------- LOGIN ----------
function initLogin(){
  document.documentElement.setAttribute('data-theme', localStorage.getItem('AT_THEME')||'light');
  const form = document.getElementById('loginForm');
  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const u = document.getElementById('username').value.trim();
    const p = document.getElementById('password').value.trim();
    const users = (loadData().users || DEMO.users);
    const found = users.find(x=>x.u.toLowerCase()===u.toLowerCase() && x.p===p);
    if(found){
      setSession(found);
      // splash 3s then go
      const sp = document.getElementById('splash');
      sp.classList.remove('hidden');
      setTimeout(()=>{ location.href = 'index.html'; }, 3000);
    }else{
      document.getElementById('loginError').hidden = false;
    }
  });
}

// ---------- APP ----------
let DATA = null, SESSION = null, MAP=null, CHART=null;

function initApp(){
  DATA = loadData();
  SESSION = getSession();
  if(!SESSION){ location.href='login.html'; return; }

  document.documentElement.setAttribute('data-theme', localStorage.getItem('AT_THEME')||'light');
  document.querySelector('.dev-only').style.display = (SESSION.role==='dev'?'block':'none');
  document.getElementById('welcomeUser').textContent = `مرحبًا ${SESSION.u}`;

  // routing
  document.querySelectorAll('.menu-item').forEach(b=>{
    b.addEventListener('click',()=>show(b.dataset.route));
  });
  document.getElementById('logout').onclick = ()=>{ clearSession(); location.href='login.html'; };


  // Accordion (collapsible menu groups)
  document.querySelectorAll('.menu-group.collapsible .menu-head').forEach(h=>{
    h.addEventListener('click',()=>{
      const g=h.parentElement;
      g.classList.toggle('open');
    });
  });

  // initial view
  show('home');
  bindHome();
  bindOrders();
  bindAssign();
  bindDrivers();
  bindShifts();
  bindMaint();
  bindAccounting();
  bindReports();
  bindSettings();
  bindDev();
}

// ---- views switch
function show(route){
  document.querySelectorAll('.menu-item').forEach(b=>b.classList.remove('active'));
  const btn = document.querySelector(`.menu-item[data-route="${route}"]`);
  if(btn) btn.classList.add('active');
  document.getElementById('currentRoute').textContent = btn ? btn.textContent : 'الرئيسية';
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('show'));
  const v = document.getElementById(`view-${route}`) || document.getElementById('view-home');
  v.classList.add('show');
  if(route==='home'){ setTimeout(()=>resizeChart(),100); }
}

// ---- Home (KPIs+Map+Chart)
function bindHome(){
  const total = DATA.orders.length;
  const delivered = DATA.orders.filter(o=>o.status==='delivered').length;
  const inprog = DATA.orders.filter(o=>o.status==='assigned').length;
  const pending = DATA.orders.filter(o=>o.status==='pending').length;
  document.getElementById('kpiTotal').textContent = total;
  document.getElementById('kpiDelivered').textContent = delivered;
  document.getElementById('kpiInProgress').textContent = inprog;
  document.getElementById('kpiPending').textContent = pending;
  document.getElementById('kpiRevenue').textContent = (DATA.orders.reduce((a,b)=>a+b.price,0)).toFixed(2);
  document.getElementById('kpiTop').textContent = `${DATA.drivers[0].name} / ${DATA.orders[0].company}`;

  // chart
  const ctx = document.getElementById('statusChart');
  CHART = new Chart(ctx, {
    type:'bar',
    data:{labels:['معلق','قيد','سلم'],datasets:[{label:'طلبات',data:[pending,inprog,delivered]}]},
    options:{plugins:{legend:{display:false}}, scales:{y:{beginAtZero:true}}}
  });

  // map
  MAP = L.map('liveMap').setView([29.375, 47.99], 11);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution:'&copy; OSM' }).addTo(MAP);
  DATA.orders.forEach(o=> L.marker([o.lat,o.lng]).addTo(MAP).bindPopup(`#${o.id} — ${o.company}`));
}
function resizeChart(){ if(CHART){ CHART.resize(); } }

// ---- Orders
function tableFrom(columns, rows){
  let html = `<table><thead><tr>${columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>`;
  rows.forEach(r=>{
    html += "<tr>"+columns.map(c=>`<td>${r[c]!==undefined?r[c]:""}</td>`).join('')+"</tr>";
  });
  html += "</tbody></table>";
  return html;
}
function bindOrders(){
  const wrap = document.getElementById('ordersTable');
  const qEl = document.getElementById('orderSearch');
  const stEl = document.getElementById('statusFilter');
  const minEl = document.getElementById('priceMin');
  function render(){
    const q=qEl.value.trim().toLowerCase();
    const st=stEl.value;
    const min=parseFloat(minEl.value||'0')||0;
    const rows = DATA.orders.filter(o=>{
      const txt = Object.values(o).join(' ').toLowerCase();
      const hitQ = !q || txt.includes(q);
      const hitS = !st || o.status===st;
      const hitP = (o.price||0) >= min;
      return hitQ && hitS && hitP;
    });
    wrap.innerHTML = tableFrom(['id','company','customer','status','price'], rows);
  }
  [qEl,stEl,minEl].forEach(el=> el && el.addEventListener('input',render));
  render();
}

// ---- Assign
function bindAssign(){
  const sel = document.getElementById('driverSelect');
  sel.innerHTML = DATA.drivers.map(d=>`<option value="${d.id}">${d.name}</option>`).join('');
  document.getElementById('assignBtn').onclick = ()=>{
    const rest = document.getElementById('restSearch').value.trim();
    const id = Date.now()%100000;
    if(!rest){ alert('اكتب اسم المطعم'); return; }
    DATA.orders.push({id, company:rest, customer:'—', status:'assigned', price:1.0, lat:29.37, lng:47.97});
    saveData(DATA);
    document.getElementById('assignMsg').hidden = false;
    bindHome(); bindOrders();
  }
}

// ---- Drivers
function bindDrivers(){
  const wrap = document.getElementById('driversTable');
  function render(q=""){
    const rows = DATA.drivers.filter(d=>Object.values(d).join(' ').includes(q));
    wrap.innerHTML = tableFrom(['id','name','phone'], rows);
  }
  document.getElementById('driverSearch').addEventListener('input',e=>render(e.target.value));
  render();
}

// ---- Shifts
function bindShifts(){
  const wrap = document.getElementById('shiftsTable');
  document.getElementById('addShift').onclick = ()=>{
    const s = document.getElementById('shiftStart').value, e = document.getElementById('shiftEnd').value;
    DATA.shifts.push({day:new Date().toLocaleDateString('ar'), start:s, end:e});
    saveData(DATA); render();
  }
  function render(){ wrap.innerHTML = tableFrom(['day','start','end'], DATA.shifts); }
  render();
}

// ---- Maintenance + Accounting
function bindMaint(){
  document.getElementById('oilTable').innerHTML = tableFrom(['date','plate','km','note'], DATA.oil);
  document.getElementById('fuelTable').innerHTML = tableFrom(['date','plate','liters','cost'], DATA.fuel);
  document.getElementById('serviceTable').innerHTML = tableFrom(['date','plate','item','cost'], DATA.service);
}
function bindAccounting(){
  document.getElementById('accTable').innerHTML = tableFrom(['date','type','amount','note'], DATA.accounting);
  document.getElementById('contractsTable').innerHTML = tableFrom(['id','party','type','start','end'], DATA.contracts);
}

// ---- Reports
function bindReports(){
  document.getElementById('genReport').onclick = ()=>{
    const f = document.getElementById('fromDate').value || '0000-01-01';
    const t = document.getElementById('toDate').value || '9999-12-31';
    const rows = DATA.orders.filter(o=>{
      const d = new Date(2025,0,1 + (o.id%28)); // fake date per id
      const s = d.toISOString().slice(0,10);
      return s>=f && s<=t;
    }).map(o=>({id:o.id, company:o.company, status:o.status, price:o.price}));
    document.getElementById('reportTable').innerHTML = tableFrom(['id','company','status','price'], rows);
  }
}

// ---- Settings
function bindSettings(){
  const themeSel = document.getElementById('themeSelect');
  themeSel.value = localStorage.getItem('AT_THEME') || 'light';
  themeSel.onchange = ()=>{
    localStorage.setItem('AT_THEME', themeSel.value);
    document.documentElement.setAttribute('data-theme', themeSel.value);
  };
  const blur = document.getElementById('blurRange');
  blur.value = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--blur'))||8;
  blur.oninput = ()=>{
    document.documentElement.style.setProperty('--blur', blur.value+'px');
  };
  const accent = document.getElementById('accent');
  accent.oninput = ()=>{
    document.documentElement.style.setProperty('--brand', accent.value);
  };
}

// ---- Dev
function bindDev(){
  if(SESSION.role!=='dev') return;
  const wrap = document.getElementById('usersTable');
  function render(){ wrap.innerHTML = tableFrom(['u','role'], DATA.users); }
  document.getElementById('addUser').onclick = ()=>{
    const u = document.getElementById('newUser').value.trim();
    const p = document.getElementById('newPass').value.trim();
    const r = document.getElementById('newRole').value;
    if(u && p){ DATA.users.push({u,p,role:r}); saveData(DATA); render(); }
  };
  document.getElementById('resetDemo').onclick = ()=>{ saveDemo(); DATA = loadData(); alert('تم تجديد البيانات'); initApp(); };
  render();
}
