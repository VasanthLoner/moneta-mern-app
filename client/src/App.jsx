import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { GoogleLogin } from '@react-oauth/google';
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  clearError, hydrateUser, loadAppData, removeExpense, saveCategories, saveExpense,
  setError, signIn, signOut, loadBudgets, saveBudget, removeBudget,
  loadAssets, saveAsset, removeAsset, loadGoals, saveGoal, removeGoal,
  loadDebts, saveDebt, removeDebt, addDebtRepayment, loadLiabilities,
  saveLiability, removeLiability, loadPreferences, savePreferences
} from './store';
import {
  Wallet, LayoutDashboard, ReceiptText, Tags, CalendarDays, PiggyBank,
  Coins, Target, HandCoins, Scale, Settings2, Plus, Trash2, Pencil,
  Menu, X, LogOut, Sun, Moon, Palette, ChevronLeft, ChevronRight,
  CheckCircle2, Bell, ArrowDownLeft, ArrowUpRight
} from 'lucide-react';

const NAV = [
  ['Overview', LayoutDashboard], ['Transactions', ReceiptText], ['Day-wise Activity', CalendarDays],
  ['Categories', Tags], ['Budget', PiggyBank], ['Assets & Goals', Coins],
  ['Debts', HandCoins], ['Liabilities', Scale], ['Appearance', Palette]
];
const PRESETS = ['#766be5', '#4f83e3', '#23a58e', '#df6f91', '#d88b2d'];
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n) || 0);
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const monthKey = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
const dateOf = v => iso(new Date(v || Date.now()));
const remaining = debt => Math.max(0, Number(debt.originalAmount || 0) - (debt.repayments || []).reduce((s,r)=>s+Number(r.amount||0),0));
const unwrap = action => action?.payload ?? action;

function Field({ label, children }) {
  return <label className="field-label" style={{display:'grid',gap:6,marginBottom:12}}><span>{label}</span>{children}</label>;
}
function Modal({ title, close, children }) {
  return <div className="modal-backdrop" onMouseDown={e=>e.target===e.currentTarget&&close()}><section className="modal" style={{maxWidth:560,width:'min(560px,94vw)',maxHeight:'88vh',overflowY:'auto'}}><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={close}><X size={18}/></button></div>{children}</section></div>;
}
function FormActions({ close, label='Save' }) {
  return <div className="modal-actions"><button type="button" className="button-quiet" onClick={close}>Cancel</button><button className="button-primary" type="submit">{label}</button></div>;
}
function Empty({ text }) { return <div className="empty-state"><Wallet size={24}/><b>{text}</b></div>; }

function App() {
  const dispatch = useDispatch();
  const app = useSelector(s=>s.app);
  const {user,expenses=[],categories=[],budgets=[],assets=[],goals=[],debts=[],liabilities=[],preferences={},error}=app;
  const [page,setPage] = useState('Overview');
  const [mobileOpen,setMobileOpen] = useState(false);
  const [modal,setModal] = useState(null);
  const [month,setMonth] = useState(()=>new Date());
  const [day,setDay] = useState(null);
  const [assetTab,setAssetTab] = useState('Assets');
  const [debtTab,setDebtTab] = useState('i_owe');
  const [theme,setTheme] = useState(()=>localStorage.getItem('moneta_theme')||'light');
  const [accent,setAccent] = useState(()=>localStorage.getItem('moneta_accent')||'#766be5');
  const [glassTint,setGlassTint] = useState(()=>localStorage.getItem('goindha_glass_tint')||'#b8a9f5');
  const [search,setSearch] = useState('');
  const [txType,setTxType] = useState('All');

  const refresh = async () => {
    await Promise.all([
      dispatch(loadAppData()), dispatch(loadBudgets()), dispatch(loadAssets()),
      dispatch(loadGoals()), dispatch(loadDebts()), dispatch(loadLiabilities()),
      dispatch(loadPreferences())
    ]);
  };
  useEffect(()=>{
    document.documentElement.dataset.theme=theme;
    document.documentElement.style.setProperty('--accent-color',accent);
    document.documentElement.style.setProperty('--glass-tint',glassTint);
    localStorage.setItem('moneta_theme',theme);
    localStorage.setItem('moneta_accent',accent);
    localStorage.setItem('goindha_glass_tint',glassTint);
  },[theme,accent,glassTint]);
  useEffect(()=>{
    if(localStorage.getItem('moneta_token')){
      const p=localStorage.getItem('moneta_profile');
      if(p){try{dispatch(hydrateUser(JSON.parse(p)));}catch{}}
      refresh().catch(()=>{});
    }
  },[dispatch]);
  useEffect(()=>{
    if(preferences.theme && preferences.theme!==theme) setTheme(preferences.theme);
    if(preferences.accent && preferences.accent!==accent) setAccent(preferences.accent);
    if(preferences.glassTint && preferences.glassTint!==glassTint) setGlassTint(preferences.glassTint);
  },[preferences]);

  const go = p => {setPage(p);setMobileOpen(false);setModal(null);};
  const signOutNow=()=>{localStorage.removeItem('moneta_profile');dispatch(signOut());};
  const login=async credential=>{
    try{const u=await dispatch(signIn(credential)).unwrap();localStorage.setItem('moneta_profile',JSON.stringify(u));await refresh();}
    catch{}
  };
  const save=async (thunk,payload)=>{await dispatch(thunk(payload)).unwrap();setModal(null);};
  const now=new Date();
  const currentMonth=monthKey(now);
  const thisMonthTx=expenses.filter(e=>dateOf(e.date).slice(0,7)===currentMonth);
  const spent=thisMonthTx.filter(e=>e.type!=='income').reduce((s,e)=>s+Number(e.amount||0),0);
  const income=thisMonthTx.filter(e=>e.type==='income').reduce((s,e)=>s+Number(e.amount||0),0);
  const monthId=monthKey(month);
  const monthTx=expenses.filter(e=>dateOf(e.date).slice(0,7)===monthId);
  const daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const firstDay=new Date(month.getFullYear(),month.getMonth(),1).getDay();
  const monthBudget=budgets.find(b=>b.monthKey===currentMonth) || budgets.find(b=>b.monthKey===monthId);
  const budgetRows=(monthBudget?.categories||[]).filter(row=>categories.some(c=>c.name===row.categoryName&&categoryType(c)==='expense')).map(row=>{
    const used=expenses.filter(e=>e.type!=='income'&&e.category===row.categoryName&&dateOf(e.date).slice(0,7)===monthId).reduce((s,e)=>s+Number(e.amount||0),0);
    return {...row,used,remaining:Number(row.limit||0)-used,pct:Number(row.limit)>0?used/Number(row.limit)*100:0};
  });
  const txFiltered=[...expenses].filter(e=>(`${e.description||''} ${e.category||''} ${e.note||''}`).toLowerCase().includes(search.toLowerCase())&&(txType==='All'||e.type===txType.toLowerCase())).sort((a,b)=>new Date(b.date)-new Date(a.date));
  const categoryColors=['#7b72e9','#42b8a7','#f3a55b','#e8798b','#6598dc','#b28be0','#73be79'];
  const pieData=categories.map((c,i)=>({
    name:c.name,
    value:thisMonthTx.filter(e=>e.type!=='income'&&e.category===c.name).reduce((s,e)=>s+Number(e.amount||0),0),
    color:categoryColors[i%categoryColors.length]
  })).filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
  const trendData=Array.from({length:now.getDate()},(_,i)=>{
    const d=new Date(now.getFullYear(),now.getMonth(),i+1);
    const key=iso(d);
    const daily= thisMonthTx.filter(e=>e.type!=='income'&&dateOf(e.date)===key).reduce((s,e)=>s+Number(e.amount||0),0);
    return {day:i+1,daily};
  }).reduce((acc,item)=>{
    const previous=acc.length?acc[acc.length-1].total:0;
    acc.push({day:item.day,total:previous+item.daily});
    return acc;
  },[]);

  if(!user) return <main className="login-screen"><div className="login-card"><div className="brand-mark"><Wallet/></div><span className="eyebrow">YOUR MONEY, IN FOCUS</span><h1>Make room for<br/><em>what matters.</em></h1><p>A calmer way to understand your spending, build good habits, and feel in control.</p>{import.meta.env.VITE_GOOGLE_CLIENT_ID?<GoogleLogin onSuccess={r=>login(r.credential)} onError={()=>dispatch(setError('Google sign-in failed. Please try again.'))}/>:<p>Set VITE_GOOGLE_CLIENT_ID to enable Google sign-in.</p>}{error&&<div className="error-box">{error}</div>}</div></main>;

  const nav=<nav className="main-nav">{NAV.map(([name,Icon])=><button key={name} className={`nav-item ${page===name?'active':''}`} onClick={()=>go(name)}><Icon size={18}/>{name}</button>)}</nav>;
  const header=(title,desc,action)=><section className="page-heading"><div><span className="eyebrow">GOINDHA · YOUR FINANCES</span><h1>{title}</h1><p>{desc}</p></div>{action}</section>;
  const card=(title,children,action)=><section className="panel" style={{padding:20,marginBottom:18}}><div className="panel-heading"><h2>{title}</h2>{action}</div>{children}</section>;
  const table=(headers,rows)=><div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows}</tbody></table></div>;
  const deleteButton=(fn)=><button className="icon-button" title="Delete" onClick={fn}><Trash2 size={15}/></button>;

  const transactionRows=txFiltered.map(e=><tr key={e._id}><td data-label="Transaction"><b>{e.description}</b><small>{e.note||e.subCategory||''}</small></td><td data-label="Category">{e.category}</td><td data-label="Date">{dateOf(e.date)}</td><td data-label="Amount" className={e.type==='income'?'amount-income':'amount-cell'}>{e.type==='income'?'+':'−'}{money(e.amount)}</td><td><button className="icon-button" onClick={()=>setModal({kind:'transaction',item:e})}><Pencil size={14}/></button>{deleteButton(()=>dispatch(removeExpense(e._id)))}</td></tr>);

  return <div className="app-shell">
    <aside className="sidebar"><a className="brand" href="#" onClick={e=>{e.preventDefault();go('Overview')}}><span className="brand-mark"><Wallet size={20}/></span><span>Goindha<span className="brand-period">.</span></span></a><div className="workspace-label">WORKSPACE</div>{nav}<div className="sidebar-spacer"/><div className="profile-block"><span className="avatar-fallback user-avatar">{(user.name||'U').slice(0,1)}</span><span className="profile-name"><b>{user.name||'Your account'}</b><small>{user.email}</small></span><button className="icon-button" onClick={signOutNow}><LogOut size={16}/></button></div></aside>
    {mobileOpen&&<button className="mobile-drawer-backdrop" onClick={()=>setMobileOpen(false)} aria-label="Close menu"/>}
    <aside className={`mobile-drawer ${mobileOpen?'open':''}`}><div className="mobile-drawer-heading"><b>Goindha.</b><button className="icon-button" onClick={()=>setMobileOpen(false)}><X/></button></div>{nav}<div className="mobile-drawer-profile"><b>{user.name}</b><button onClick={signOutNow}>Sign out</button></div></aside>
    <main className="main-content"><header className="topbar"><button className="icon-button mobile-menu-button" onClick={()=>setMobileOpen(true)}><Menu/></button><div className="breadcrumb">Your finances <span>/</span> <b>{page}</b></div><a className="mobile-topbar-brand" href="#" onClick={e=>{e.preventDefault();go('Overview')}}>Goindha.</a><div className="top-actions"><button className="icon-button" title="Toggle theme" onClick={()=>setTheme(t=>t==='dark'?'light':'dark')}>{theme==='dark'?<Sun/>:<Moon/>}</button><button className="avatar-button" onClick={signOutNow}>Sign out</button></div></header>
    <div className="page-content">{error&&<div className="toast-error">{error}<button onClick={()=>dispatch(clearError())}>×</button></div>}

    {page==='Overview'&&<>{header(<>Good to see you, <em>{(user.name||'friend').split(' ')[0]}.</em></>,'Here’s how your money is moving this month.',<button className="button-primary" onClick={()=>setModal({kind:'transaction'})}><Plus size={16}/> Add transaction</button>)}<section className="stats-grid"><article className="stat-card"><span>Total spending</span><div className="stat-value">{money(spent)}</div></article><article className="stat-card"><span>Income</span><div className="stat-value">{money(income)}</div></article><article className="stat-card"><span>Balance</span><div className="stat-value">{money(income-spent)}</div></article><article className="stat-card"><span>Assets value</span><div className="stat-value">{money(assets.reduce((s,a)=>s+Number(a.currentValue||0),0))}</div></article></section>
      <section className="charts-grid">
        <article className="panel trend-panel">
          <div className="panel-heading"><div><span className="panel-kicker">YOUR SPENDING</span><h2>Spending trend</h2></div><span className="period-button">This month</span></div>
          <div className="chart-summary"><b>{money(spent)}</b><span> spent this month</span></div>
          <div className="trend-chart" style={{height:260}}>
            {trendData.length ? <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{top:12,right:8,left:0,bottom:0}}>
                <defs><linearGradient id="goindhaSpendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent-color,#8176e8)" stopOpacity={0.24}/><stop offset="100%" stopColor="var(--accent-color,#8176e8)" stopOpacity={0.02}/></linearGradient></defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--chart-grid,#e9e7ef)"/>
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{fontSize:11,fill:'var(--muted-text,#999)'}}/>
                <YAxis tickLine={false} axisLine={false} tick={{fontSize:11,fill:'var(--muted-text,#999)'}} tickFormatter={v=>`₹${Number(v).toLocaleString('en-IN')}`}/>
                <Tooltip formatter={v=>[money(v),'Cumulative spend']} labelFormatter={v=>`Day ${v}`}/>
                <Area type="monotone" dataKey="total" stroke="var(--accent-color,#8176e8)" strokeWidth={2.5} fill="url(#goindhaSpendFill)" activeDot={{r:5}}/>
              </AreaChart>
            </ResponsiveContainer> : <Empty text="No spending recorded yet"/>}
          </div>
        </article>
        <article className="panel breakdown-panel">
          <div className="panel-heading"><div><span className="panel-kicker">WHERE IT GOES</span><h2>Spending mix</h2></div></div>
          <div className="pie-wrap" style={{position:'relative',height:240}}>
            {pieData.length ? <>
              <div className="pie-chart" style={{height:240}}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius="66%" outerRadius="90%" paddingAngle={3} stroke="none">
                    {pieData.map(item=><Cell key={item.name} fill={item.color}/>)}
                  </Pie><Tooltip formatter={v=>money(v)}/></PieChart>
                </ResponsiveContainer>
              </div>
              <div className="pie-center"><b>{money(spent)}</b><span>total spent</span></div>
            </> : <div className="empty-pie"><div><Wallet size={21}/><span>No spending yet</span></div></div>}
          </div>
          <div className="legend-list">{pieData.slice(0,5).map(item=><div className="legend-row" key={item.name}><span className="legend-name"><i style={{background:item.color}}/>{item.name}</span><b>{spent?Math.round(item.value/spent*100):0}%</b></div>)}</div>
        </article>
      </section>
      {card('Recent transactions',table(['TRANSACTION','CATEGORY','DATE','AMOUNT',''],transactionRows.slice(0,5)))}</>}

    {page==='Transactions'&&<>{header('Your transactions','Every income and expense in one place.',<button className="button-primary" onClick={()=>setModal({kind:'transaction'})}><Plus size={16}/> Add transaction</button>)}<div className="transaction-toolbar"><input className="search-field" placeholder="Search transactions…" value={search} onChange={e=>setSearch(e.target.value)}/><select className="filter-select" value={txType} onChange={e=>setTxType(e.target.value)}><option>All</option><option>Expense</option><option>Income</option></select></div>{card('All transactions',table(['TRANSACTION','CATEGORY','DATE','AMOUNT',''],transactionRows.length?transactionRows:<tr><td colSpan="5"><Empty text="No transactions found"/></td></tr>))}</>}

    {page==='Day-wise Activity'&&<>{header('Day-wise activity','Explore each day’s income and spending.')}<section className="panel" style={{padding:20}}><div className="panel-heading"><button className="icon-button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1))}><ChevronLeft/></button><h2>{month.toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2><button className="icon-button" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1))}><ChevronRight/></button></div><div style={{display:'grid',gridTemplateColumns:'repeat(7,minmax(0,1fr))',gap:8}}>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d=><b key={d} style={{textAlign:'center'}}>{d}</b>)}{Array.from({length:firstDay},(_,i)=><div key={'blank'+i}/>)}{Array.from({length:daysInMonth},(_,i)=>{const n=i+1;const key=iso(new Date(month.getFullYear(),month.getMonth(),n));const list=monthTx.filter(e=>dateOf(e.date)===key);const out=list.filter(e=>e.type!=='income').reduce((s,e)=>s+Number(e.amount||0),0);const inc=list.filter(e=>e.type==='income').reduce((s,e)=>s+Number(e.amount||0),0);return <button key={key} onClick={()=>setDay(key)} style={{minHeight:92,padding:8,border:'1px solid var(--glass-border,#ddd)',borderRadius:14,background:'var(--panel-bg,transparent)',textAlign:'left'}}><b>{n}</b>{out>0&&<small style={{display:'block',color:'#d66'}}>−{money(out)}</small>}{inc>0&&<small style={{display:'block',color:'#299b76'}}>+{money(inc)}</small>}</button>})}</div><div style={{display:'flex',justifyContent:'space-between',marginTop:18}}><b>Income: {money(monthTx.filter(e=>e.type==='income').reduce((s,e)=>s+Number(e.amount||0),0))}</b><b>Expenses: {money(monthTx.filter(e=>e.type!=='income').reduce((s,e)=>s+Number(e.amount||0),0))}</b></div></section>{day&&<Modal title={`Activity · ${day}`} close={()=>setDay(null)}>{monthTx.filter(e=>dateOf(e.date)===day).map(e=><p key={e._id}>{e.description} · {e.category} · {money(e.amount)} {e.type}</p>)}{!monthTx.some(e=>dateOf(e.date)===day)&&<Empty text="No activity on this day"/>}</Modal>}</>}

    {page==='Categories'&&<>{header('Your categories','Manage the categories used by your transactions.',<button className="button-primary" onClick={()=>setModal({kind:'categories'})}><Settings2 size={16}/> Manage</button>)}<div className="categories-grid">{categories.map(c=><article className="category-card" key={c.name}><h3>{c.name}</h3><small>{(c.subCategories||[]).join(' · ')||'No subcategories'}</small></article>)}</div></>}

    {page==='Budget'&&<>{header('Monthly budget','Set spending limits by category.')}<section className="panel" style={{padding:20,marginBottom:16}}><div className="panel-heading"><h2>{new Date().toLocaleDateString('en-US',{month:'long',year:'numeric'})}</h2><button className="button-primary" onClick={()=>setModal({kind:'budget'})}><Plus size={16}/> Set budgets</button></div>{budgetRows.length?budgetRows.map(r=><div key={r.categoryName} style={{padding:'12px 0'}}><div style={{display:'flex',justifyContent:'space-between',gap:10}}><b>{r.categoryName}</b><span>{money(r.used)} / {money(r.limit)}</span></div><div style={{height:9,background:'#ddd8',borderRadius:20,overflow:'hidden',margin:'8px 0'}}><div style={{height:'100%',width:`${Math.min(100,r.pct)}%`,background:r.pct>=90?'#dc6474':r.pct>=75?'#e5a23d':'var(--accent-color)',borderRadius:20}}/></div><small>{money(r.remaining)} {r.remaining>=0?'remaining':'over budget'} · {Math.round(r.pct)}%</small>{r.pct>=100&&<p style={{color:'#dc6474',fontWeight:600}}>100% budget reached · {money(Math.max(0,-r.remaining))} over budget</p>}{r.pct>=90&&r.pct<100&&<p style={{color:'#dc6474'}}>90% budget alert</p>}{r.pct>=75&&r.pct<90&&<p style={{color:'#bd8124'}}>75% budget alert</p>}</div>):<Empty text="No budgets set for this month"/>}</section></>}

    {page==='Assets & Goals'&&<>{header('Assets & goals','Track what you own and the milestones you’re working toward.')}<div className="type-toggle"><button className={assetTab==='Assets'?'selected':''} onClick={()=>setAssetTab('Assets')}>Assets</button><button className={assetTab==='Goals'?'selected':''} onClick={()=>setAssetTab('Goals')}>Goals</button></div>{assetTab==='Assets'?<>{card('Your assets',<>{assets.map(a=><div key={a._id} style={{display:'flex',justifyContent:'space-between',padding:12,borderBottom:'1px solid #ddd5'}}><span><b>{a.name}</b><small style={{display:'block'}}>{a.quantity} {a.unit} · {a.assetType}</small></span><b>{money(a.currentValue)}</b><span>{deleteButton(()=>dispatch(removeAsset(a._id)))}</span></div>)}{!assets.length&&<Empty text="No assets added yet"/>}</>,<button className="button-primary" onClick={()=>setModal({kind:'asset'})}><Plus size={16}/> Add asset</button>)}</>:card('Your goals',<>{goals.map(g=><div key={g._id} style={{display:'flex',justifyContent:'space-between',padding:12,borderBottom:'1px solid #ddd5'}}><span><b>{g.title}</b><small style={{display:'block'}}>{g.description} · {g.status}</small></span><span>{g.status==='completed'?<CheckCircle2 color="green"/>:<button className="button-primary" onClick={()=>dispatch(saveGoal({...g,status:'completed',completedAt:new Date().toISOString()}))}>Complete</button>}{deleteButton(()=>dispatch(removeGoal(g._id)))}</span></div>)}{!goals.length&&<Empty text="No goals yet"/>}</>,<button className="button-primary" onClick={()=>setModal({kind:'goal'})}><Plus size={16}/> Add goal</button>)}</>}

    {page==='Debts'&&<>{header('Debts','Keep track of money owed and money others owe you.')}<div className="type-toggle"><button className={debtTab==='i_owe'?'selected':''} onClick={()=>setDebtTab('i_owe')}>I owe</button><button className={debtTab==='they_owe_me'?'selected':''} onClick={()=>setDebtTab('they_owe_me')}>Owed to me</button></div>{card(debtTab==='i_owe'?'Payables':'Receivables',<>{debts.filter(d=>d.direction===debtTab).map(d=><div key={d._id} style={{padding:12,borderBottom:'1px solid #ddd5'}}><div style={{display:'flex',justifyContent:'space-between'}}><b>{d.title||d.person}</b><b>{money(remaining(d))} remaining</b></div><small>{d.person} · Original {money(d.originalAmount)}</small><div>{(d.repayments||[]).map((r,i)=><small key={r._id||i} style={{display:'block'}}>Repayment: {money(r.amount)} · {dateOf(r.date)}</small>)}</div><button className="button-quiet" onClick={()=>setModal({kind:'repayment',item:d})}>Record repayment</button>{deleteButton(()=>dispatch(removeDebt(d._id)))}</div>)}{!debts.some(d=>d.direction===debtTab)&&<Empty text="No debts recorded"/>}</>,<button className="button-primary" onClick={()=>setModal({kind:'debt'})}><Plus size={16}/> Add debt</button>)}</>}

    {page==='Liabilities'&&<>{header('Liabilities','Track outstanding financial obligations separately from debts.')} {card('Your liabilities',<>{liabilities.map(l=><div key={l._id} style={{display:'flex',justifyContent:'space-between',padding:12,borderBottom:'1px solid #ddd5'}}><span><b>{l.name}</b><small style={{display:'block'}}>{l.category||l.status||'Liability'}</small></span><b>{money(l.outstandingAmount)}</b>{deleteButton(()=>dispatch(removeLiability(l._id)))}</div>)}{!liabilities.length&&<Empty text="No liabilities recorded"/>}</>,<button className="button-primary" onClick={()=>setModal({kind:'liability'})}><Plus size={16}/> Add liability</button>)}</>}

    {page==='Appearance'&&<>{header('Appearance','Choose your theme, accent, and translucent glass tint.')}<section className="panel" style={{padding:22}}><h2>Theme</h2><div className="type-toggle"><button className={theme==='light'?'selected':''} onClick={()=>setTheme('light')}>Light</button><button className={theme==='dark'?'selected':''} onClick={()=>setTheme('dark')}>Dark</button></div><h2 style={{marginTop:24}}>Accent color</h2><div style={{display:'flex',gap:12,flexWrap:'wrap'}}>{PRESETS.map(c=><button key={c} aria-label={`Accent ${c}`} onClick={()=>setAccent(c)} style={{width:38,height:38,borderRadius:50,background:c,border:accent===c?'3px solid currentColor':'2px solid transparent'}}/>)}<input type="color" value={accent} onChange={e=>setAccent(e.target.value)}/></div><h2 style={{marginTop:24}}>Glass tint</h2><p>Controls the subtle translucent tint of glass panels, not a solid panel fill.</p><input type="color" value={glassTint} onChange={e=>setGlassTint(e.target.value)}/><div className="modal-actions"><button className="button-primary" onClick={()=>dispatch(savePreferences({theme,accent,glassTint}))}>Save appearance</button></div></section></>}</div></main>

    {modal?.kind==='transaction'&&<Modal title={modal.item?'Edit transaction':'Add transaction'} close={()=>setModal(null)}><TransactionForm item={modal.item} categories={categories} close={()=>setModal(null)} onSave={v=>save(saveExpense,v)}/></Modal>}
    {modal?.kind==='categories'&&<Modal title="Manage categories" close={()=>setModal(null)}><CategoryForm categories={categories} close={()=>setModal(null)} onSave={v=>save(saveCategories,v)}/></Modal>}
    {modal?.kind==='budget'&&<Modal title="Set monthly budgets" close={()=>setModal(null)}><BudgetForm categories={categories} monthKey={currentMonth} existing={budgets.find(b=>b.monthKey===currentMonth)} close={()=>setModal(null)} onSave={v=>save(saveBudget,v)}/></Modal>}
    {modal?.kind==='asset'&&<Modal title="Add asset" close={()=>setModal(null)}><GenericForm fields={['name','assetType','quantity','unit','purchaseValue','currentValue','acquiredAt','notes']} labels={{name:'Asset name',assetType:'Asset type',quantity:'Quantity',unit:'Unit (grams, units, etc.)',purchaseValue:'Purchase value',currentValue:'Current value',acquiredAt:'Acquired date',notes:'Notes'}} close={()=>setModal(null)} onSave={v=>save(saveAsset,v)}/></Modal>}
    {modal?.kind==='goal'&&<Modal title="Create an asset goal" close={()=>setModal(null)}><GenericForm fields={['title','description','targetAmount','targetQuantity','unit','targetDate']} labels={{title:'Goal title',description:'Description',targetAmount:'Target amount',targetQuantity:'Target quantity',unit:'Unit',targetDate:'Target date'}} close={()=>setModal(null)} onSave={v=>save(saveGoal,{...v,status:'active'})}/></Modal>}
    {modal?.kind==='debt'&&<Modal title="Add debt" close={()=>setModal(null)}><DebtForm direction={debtTab} close={()=>setModal(null)} onSave={v=>save(saveDebt,v)}/></Modal>}
    {modal?.kind==='repayment'&&<Modal title="Record repayment" close={()=>setModal(null)}><GenericForm fields={['amount','date','note']} labels={{amount:'Repayment amount',date:'Date',note:'Note'}} close={()=>setModal(null)} onSave={v=>save(addDebtRepayment,{debtId:modal.item._id,...v})}/></Modal>}
    {modal?.kind==='liability'&&<Modal title="Add liability" close={()=>setModal(null)}><GenericForm fields={['name','category','originalAmount','outstandingAmount','dueDate','notes']} labels={{name:'Name',category:'Category',originalAmount:'Original amount',outstandingAmount:'Outstanding amount',dueDate:'Due date',notes:'Notes'}} close={()=>setModal(null)} onSave={v=>save(saveLiability,v)}/></Modal>}
  </div>;
}

function categoryType(category) {
  return category.type === 'income' || (!category.type && category.name.toLowerCase() === 'income')
    ? 'income'
    : 'expense';
}
function TransactionForm({item,categories,close,onSave}) {
  const initialType = item?.type || 'expense';
  const available = categories.filter(c=>categoryType(c)===initialType);
  const initialCategory = item?.category && available.some(c=>c.name===item.category)
    ? item.category
    : available[0]?.name || '';
  const [v,set] = useState({
    description:item?.description||'',
    amount:item?.amount??'',
    type:initialType,
    category:initialCategory,
    subCategory:item?.subCategory||'',
    date:dateOf(item?.date),
    note:item?.note||'',
    ...(item?{_id:item._id}:{})
  });
  const typeCategories = categories.filter(c=>categoryType(c)===v.type);
  const selectedCategory = typeCategories.find(c=>c.name===v.category);
  const changeType = type => {
    const nextCategories = categories.filter(c=>categoryType(c)===type);
    set({...v,type,category:nextCategories[0]?.name||'',subCategory:''});
  };
  return <form onSubmit={e=>{e.preventDefault();onSave({...v,amount:Number(v.amount)});}}>
    <div className="type-toggle">
      <button type="button" className={v.type==='expense'?'selected expense':''} onClick={()=>changeType('expense')}><ArrowUpRight size={16}/> Expense</button>
      <button type="button" className={v.type==='income'?'selected income':''} onClick={()=>changeType('income')}><ArrowDownLeft size={16}/> Income</button>
    </div>
    <label className="field-label">Amount
      <div className="amount-input"><span>₹</span><input autoFocus required min="0.01" step="0.01" type="number" placeholder="0.00" value={v.amount} onChange={e=>set({...v,amount:e.target.value})}/></div>
    </label>
    <Field label="Description"><input required placeholder="What was it for?" value={v.description} onChange={e=>set({...v,description:e.target.value})}/></Field>
    <div className="form-row">
      <Field label="Category"><select required value={v.category} onChange={e=>set({...v,category:e.target.value,subCategory:''})}><option value="" disabled>Select category</option>{typeCategories.map(c=><option key={c.name} value={c.name}>{c.name}</option>)}</select></Field>
      <Field label="Subcategory"><select value={v.subCategory} onChange={e=>set({...v,subCategory:e.target.value})}><option value="">None</option>{(selectedCategory?.subCategories||[]).map(sub=><option key={sub} value={sub}>{sub}</option>)}</select></Field>
    </div>
    {!typeCategories.length&&<p className="form-hint">No {v.type} categories yet. Add one in Categories.</p>}
    <Field label="Date"><input required type="date" value={v.date} onChange={e=>set({...v,date:e.target.value})}/></Field>
    <Field label={<>Note <span className="optional">(optional)</span></>}><input placeholder="Add a note…" value={v.note} onChange={e=>set({...v,note:e.target.value})}/></Field>
    <FormActions close={close} label={item?'Save changes':'Add transaction'}/>
  </form>;
}
function CategoryForm({categories,close,onSave}) {
  const [items,setItems] = useState(categories.map(c=>({...c,subCategories:[...(c.subCategories||[])]})));
  const [newCategory,setNewCategory] = useState('');
  const [categoryTypeTab,setCategoryTypeTab] = useState('expense');
  const [subInputs,setSubInputs] = useState({});
  const addCategory = () => {
    const name = newCategory.trim();
    if(!name || items.some(c=>c.name.toLowerCase()===name.toLowerCase())) return;
    setItems(current=>[...current,{name,type:categoryTypeTab,subCategories:[]}]);
    setNewCategory('');
  };
  const addSubcategory = name => {
    const sub = (subInputs[name]||'').trim();
    if(!sub) return;
    setItems(current=>current.map(c=>c.name===name&&!c.subCategories.some(s=>s.toLowerCase()===sub.toLowerCase())?{...c,subCategories:[...c.subCategories,sub]}:c));
    setSubInputs(current=>({...current,[name]:''}));
  };
  return <div>
    <p className="modal-description">Keep income and expense categories separate, with their own subcategories.</p>
    <div className="type-toggle" style={{marginBottom:14}}>
      <button type="button" className={categoryTypeTab==='expense'?'selected expense':''} onClick={()=>setCategoryTypeTab('expense')}><ArrowUpRight size={16}/> Expense categories</button>
      <button type="button" className={categoryTypeTab==='income'?'selected income':''} onClick={()=>setCategoryTypeTab('income')}><ArrowDownLeft size={16}/> Income categories</button>
    </div>
    <div className="add-category">
      <input value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="New category name" onKeyDown={e=>e.key==='Enter'&&(e.preventDefault(),addCategory())}/>
      <button type="button" className="button-primary" onClick={addCategory}><Plus size={16}/> Add</button>
    </div>
    <div className="category-list">{items.filter(item=>categoryType(item)===categoryTypeTab).map((item,index)=><div className="category-row" key={item.name}>
      <div className="category-topline"><span className="category-dot" style={{background:['#7b72e9','#42b8a7','#f3a55b','#e8798b','#6598dc','#b28be0','#73be79'][index%7]}}/><b>{item.name}</b><button type="button" aria-label={`Remove ${item.name}`} className="sub-remove" disabled={items.length===1} onClick={()=>setItems(current=>current.filter(c=>c.name!==item.name))}><Trash2 size={15}/></button></div>
      <div className="subcategory-chips">{item.subCategories.map(sub=><span className="subcategory-chip" key={sub}>{sub}<button type="button" aria-label={`Remove ${sub}`} onClick={()=>setItems(current=>current.map(c=>c.name===item.name?{...c,subCategories:c.subCategories.filter(s=>s!==sub)}:c))}>×</button></span>)}</div>
      <div className="add-subcategory"><input value={subInputs[item.name]||''} onChange={e=>setSubInputs(current=>({...current,[item.name]:e.target.value}))} placeholder="Add a subcategory…" onKeyDown={e=>e.key==='Enter'&&(e.preventDefault(),addSubcategory(item.name))}/><button type="button" className="small-add" onClick={()=>addSubcategory(item.name)}><Plus size={14}/> Add subcategory</button></div>
    </div>)}</div>
    <div className="modal-actions"><button type="button" className="button-quiet" onClick={close}>Cancel</button><button type="button" className="button-primary" onClick={()=>onSave(items)}><CheckCircle2 size={16}/> Save categories</button></div>
  </div>;
}
function BudgetForm({categories,monthKey,existing,close,onSave}) {
  const expenseCategories=categories.filter(c=>categoryType(c)==='expense');
  const [limits,setLimits]=useState(Object.fromEntries((existing?.categories||[]).map(c=>[c.categoryName,c.limit])));
  return <form onSubmit={e=>{e.preventDefault();onSave({...(existing?{_id:existing._id}:{}),monthKey,categories:expenseCategories.map(c=>({categoryName:c.name,limit:Number(limits[c.name]||0)})).filter(c=>c.limit>0)});}}>{expenseCategories.map(c=><Field key={c.name} label={`${c.name} limit (₹)`}><input type="number" min="0" value={limits[c.name]||''} onChange={e=>setLimits({...limits,[c.name]:e.target.value})}/></Field>)}<FormActions close={close}/></form>;
}
function GenericForm({fields,labels,close,onSave}) {
  const [v,set]=useState({});
  return <form onSubmit={e=>{e.preventDefault();const out={...v};for(const k of fields)if(['quantity','purchaseValue','currentValue','targetAmount','targetQuantity','originalAmount','outstandingAmount','amount'].includes(k))out[k]=Number(out[k]||0);onSave(out);}}>{fields.map(k=><Field key={k} label={labels[k]||k}><input required={!['notes','description','unit','acquiredAt','dueDate','date','note'].includes(k)} type={k.toLowerCase().includes('date')?'date':['notes','description','note'].includes(k)?'text':'text'} value={v[k]||''} onChange={e=>set({...v,[k]:e.target.value})}/></Field>)}<FormActions close={close}/></form>;
}
function DebtForm({direction,close,onSave}) {
  const [v,set]=useState({person:'',title:'',originalAmount:'',dueDate:'',description:''});
  return <form onSubmit={e=>{e.preventDefault();onSave({...v,direction,originalAmount:Number(v.originalAmount),repayments:[]});}}>{[['person','Person'],['title','Title / reason'],['originalAmount','Amount (₹)'],['dueDate','Due date'],['description','Description']].map(([k,l])=><Field key={k} label={l}><input type={k==='dueDate'?'date':'text'} required={k==='person'||k==='originalAmount'} value={v[k]} onChange={e=>set({...v,[k]:e.target.value})}/></Field>)}<FormActions close={close}/></form>;
}
export default App;
