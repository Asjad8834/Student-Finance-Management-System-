// Student Finance Management System
    // --- Utilities ---
    const $ = (id)=>document.getElementById(id);
    const money = (n)=>'₹'+Number(n||0).toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
    const todayISO = ()=>new Date().toISOString().slice(0,10);

    // --- Storage Keys ---
    const KEY_TXN = 'sfms_transactions_v1';
    const KEY_BUD = 'sfms_budgets_v1';

    // --- State ---
    let transactions = []; // {id,type,amount,category,date,notes}
    let budgets = {}; // {category:amount}

    // --- Init ---
    function init(){
      // restore
      try{ transactions = JSON.parse(localStorage.getItem(KEY_TXN)) || []; }
      catch(e){ transactions = []; }
      try{ budgets = JSON.parse(localStorage.getItem(KEY_BUD)) || {}; }
      catch(e){ budgets = {}; }

      // defaults
      if(!$('date').value) $('date').value = todayISO();
      if(!$('fromDate').value) $('fromDate').value = '';
      if(!$('toDate').value) $('toDate').value = '';

      renderAll();

      // event listeners
      $('txnForm').addEventListener('submit', e=>{e.preventDefault(); addTransaction();});
      $('resetForm').addEventListener('click', resetForm);
      $('setBudgetBtn').addEventListener('click', setBudget);
      $('exportCsv').addEventListener('click', exportCSV);
      $('clearAll').addEventListener('click', ()=>{ if(confirm('Clear all data?')){transactions=[];budgets={};saveAll();renderAll();}});
      $('genReport').addEventListener('click', genReport);
    }

    function saveAll(){
      localStorage.setItem(KEY_TXN, JSON.stringify(transactions));
      localStorage.setItem(KEY_BUD, JSON.stringify(budgets));
    }

    // --- CRUD ---
    function addTransaction(){
      const type = $('type').value;
      const amount = parseFloat($('amount').value);
      const category = $('category').value;
      const date = $('date').value || todayISO();
      const notes = $('notes').value.trim();
      if(!amount || amount<=0){ alert('Enter a valid amount'); return; }
      const id = 't_'+Date.now();
      const t = {id,type,amount,category,date,notes};
      transactions.push(t);
      saveAll();
      renderAll();
      resetForm();
      checkBudgets();
    }

    function editTransaction(id){
      const t = transactions.find(x=>x.id===id);
      if(!t) return;
      // fill form
      $('type').value = t.type;
      $('amount').value = t.amount;
      $('category').value = t.category;
      $('date').value = t.date;
      $('notes').value = t.notes;
      // remove old
      transactions = transactions.filter(x=>x.id!==id);
      saveAll();
      renderAll();
    }

    function deleteTransaction(id){
      if(!confirm('Delete transaction?')) return;
      transactions = transactions.filter(x=>x.id!==id);
      saveAll();
      renderAll();
      checkBudgets();
    }

    function resetForm(){
      $('txnForm').reset();
      $('date').value = todayISO();
    }

    // --- Budgets ---
    function setBudget(){
      const cat = $('budgetCat').value;
      const amt = parseFloat($('budgetAmt').value);
      if(!amt || amt<=0){ alert('Enter a valid budget amount'); return; }
      budgets[cat]=amt;
      saveAll();
      $('budgetAmt').value='';
      renderBudgets();
      checkBudgets();
    }

    function removeBudget(cat){ if(budgets[cat]!==undefined){ delete budgets[cat]; saveAll(); renderBudgets(); }}

    function getTotals(){
      let income=0, expense=0;
      for(const t of transactions){ if(t.type==='income') income+=Number(t.amount); else expense+=Number(t.amount); }
      return {income,expense,balance:income-expense};
    }

    // --- Rendering ---
    function renderAll(){ renderSummary(); renderTransactions(); renderBudgets(); renderCharts(); renderRecent(); }

    function renderSummary(){
      const {income,expense,balance} = getTotals();
      $('totalIncome').textContent = money(income);
      $('totalExpense').textContent = money(expense);
      $('balance').textContent = money(balance);
    }

    function renderTransactions(){
      const area = $('txnList'); area.innerHTML='';
      const sorted = transactions.slice().sort((a,b)=> new Date(b.date) - new Date(a.date));
      for(const t of sorted){
        const div = document.createElement('div'); div.className='txn';
        const left = document.createElement('div'); left.className='left';
        const circle = document.createElement('div'); circle.className='circle';
        circle.style.background = t.type==='income' ? 'linear-gradient(90deg,#0ea5a4,#10b981)' : 'linear-gradient(90deg,#fb7185,#f97316)';
        circle.textContent = t.category[0]||'•';
        const meta = document.createElement('div'); meta.className='meta';
        const name = document.createElement('div'); name.className='name'; name.textContent = t.category + ' • ' + t.date;
        const note = document.createElement('div'); note.className='muted'; note.style.fontSize='13px'; note.textContent = t.notes || '';
        meta.appendChild(name); meta.appendChild(note);
        left.appendChild(circle); left.appendChild(meta);

        const right = document.createElement('div'); right.style.display='flex'; right.style.alignItems='center'; right.style.gap='10px';
        const amt = document.createElement('div'); amt.className='amt'; amt.textContent = (t.type==='income'?'+ ':'- ')+money(t.amount);
        const editBtn = document.createElement('button'); editBtn.className='btn ghost'; editBtn.textContent='Edit'; editBtn.onclick = ()=>editTransaction(t.id);
        const delBtn = document.createElement('button'); delBtn.className='btn ghost'; delBtn.textContent='Delete'; delBtn.onclick = ()=>deleteTransaction(t.id);
        right.appendChild(amt); right.appendChild(editBtn); right.appendChild(delBtn);

        div.appendChild(left); div.appendChild(right);
        area.appendChild(div);
      }
    }

    function renderBudgets(){
      const area = $('budgetsArea'); area.innerHTML='';
      for(const cat of Object.keys(budgets)){
        const limit = budgets[cat];
        const used = transactions.filter(t=>t.type==='expense' && t.category===cat).reduce((s,t)=>s+Number(t.amount),0);
        const perc = Math.min(100, limit? Math.round((used/limit)*100):0);
        const row = document.createElement('div'); row.className='budget-row';
        const left = document.createElement('div'); left.style.width='65%';
        left.innerHTML = `<div style="font-weight:700">${cat}</div><div class=\"muted\">${money(used)} / ${money(limit)}</div><progress value="${perc}" max="100"></progress>`;
        const right = document.createElement('div'); right.style.display='flex'; right.style.flexDirection='column'; right.style.gap='6px';
        const rem = document.createElement('div'); rem.textContent = perc+'%'; rem.style.fontWeight='700';
        const rmBtn = document.createElement('button'); rmBtn.className='btn ghost'; rmBtn.textContent='Remove'; rmBtn.onclick = ()=>{ if(confirm('Remove budget for '+cat+'?')){ removeBudget(cat); }};
        right.appendChild(rem); right.appendChild(rmBtn);
        row.appendChild(left); row.appendChild(right);
        area.appendChild(row);
      }
    }

    // --- Notifications ---
    function checkBudgets(){
      for(const cat of Object.keys(budgets)){
        const limit = budgets[cat];
        const used = transactions.filter(t=>t.type==='expense' && t.category===cat).reduce((s,t)=>s+Number(t.amount),0);
        if(limit && used>=limit){ alert('Budget reached for '+cat+' (used '+money(used)+' / '+money(limit)+')'); }
        else if(limit && used>=0.9*limit){ console.info('Budget near limit for '+cat); }
      }
    }

    // --- Charts ---
    let pieChart=null, lineChart=null;
    function renderCharts(){
      const ctxP = $('pieChart').getContext('2d');
      const ctxL = $('lineChart').getContext('2d');
      // pie: expense by category
      const categories = [...new Set(transactions.map(t=>t.category))];
      const expenseCats = categories.filter(c=> transactions.some(t=>t.category===c && t.type==='expense'));
      const pieData = expenseCats.map(c=> transactions.filter(t=>t.type==='expense'&&t.category===c).reduce((s,t)=>s+Number(t.amount),0));
      const pieLabels = expenseCats;
      if(pieChart) pieChart.destroy();
      pieChart = new Chart(ctxP,{
        type:'pie', data:{labels:pieLabels,datasets:[{data:pieData}]}, options:{plugins:{legend:{position:'bottom'}}}
      });

      // line: balance over time (by date)
      const byDate = {};
      const sortedDates = [...new Set(transactions.map(t=>t.date))].sort();
      let running=0; const labels=[]; const data=[];
      for(const d of sortedDates){
        const dayTx = transactions.filter(t=>t.date===d);
        for(const t of dayTx){ running += t.type==='income'? Number(t.amount) : -Number(t.amount); }
        labels.push(d); data.push(Number(running.toFixed(2)));
      }
      if(lineChart) lineChart.destroy();
      lineChart = new Chart(ctxL,{type:'line',data:{labels, datasets:[{label:'Balance', data, tension:0.3, fill:true}]}, options:{plugins:{legend:{display:false}}}});
    }

    function renderRecent(){
      const area = $('recentArea'); area.innerHTML='';
      const recent = transactions.slice().sort((a,b)=> new Date(b.date)-new Date(a.date)).slice(0,5);
      for(const t of recent){ const el = document.createElement('div'); el.className='txn'; el.innerHTML = `<div class=\"left\"><div class=\"circle\">${t.category[0]||'•'}</div><div class=\"meta\"><div class=\"name\">${t.category} • ${t.date}</div><div class=\"muted\">${t.notes||''}</div></div></div><div class=\"amt\">${t.type==='income'?'+ ':'- '}${money(t.amount)}</div>`; area.appendChild(el);} 
    }

    // --- Reports ---
    function genReport(){
      const from = $('fromDate').value; const to = $('toDate').value;
      let filtered = transactions.slice();
      if(from) filtered = filtered.filter(t=>t.date>=from);
      if(to) filtered = filtered.filter(t=>t.date<=to);
      const income = filtered.filter(t=>t.type==='income').reduce((s,t)=>s+Number(t.amount),0);
      const expense = filtered.filter(t=>t.type==='expense').reduce((s,t)=>s+Number(t.amount),0);
      const html = `<div style=\"padding:10px;background:var(--glass);border-radius:8px\"><div><strong>From:</strong> ${from||'—'} <strong>To:</strong> ${to||'—'}</div><div style=\"margin-top:8px\"><strong>Income:</strong> ${money(income)} <strong style=\"margin-left:12px\">Expense:</strong> ${money(expense)} <strong style=\"margin-left:12px\">Net:</strong> ${money(income-expense)}</div></div>`;
      $('reportArea').innerHTML = html;
    }

    // --- Export CSV ---
    function exportCSV(){
      if(!transactions.length){ alert('No transactions to export'); return; }
      const header = ['id','type','amount','category','date','notes'];
      const rows = transactions.map(t=> header.map(h=>`"${(t[h]||'').toString().replace(/"/g,'""')}"`).join(','));
      const csv = [header.join(','), ...rows].join('\n');
      const blob = new Blob([csv], {type:'text/csv'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href=url; a.download = 'transactions.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    }

    // --- init page ---
    window.addEventListener('load', ()=>{ init(); setTimeout(()=>{ checkBudgets(); },800); });