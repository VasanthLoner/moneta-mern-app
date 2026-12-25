import { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { GoogleLogin } from '@react-oauth/google';
import {
  ArrowDownLeft, ArrowUpRight, BadgeDollarSign, Bell, CalendarDays, Check, Moon,
  ChevronDown, CircleHelp, LayoutDashboard, LogOut, Plus, Search, Settings2,
  Palette, SlidersHorizontal, Sparkles, Sun, Wallet, X, Trash2, Pencil, Tags
} from 'lucide-react';
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis
} from 'recharts';
import {
  clearError, hydrateUser, loadAppData, removeExpense, saveCategories, saveExpense, setError, signIn, signOut
} from './store';

const colors = ['#7b72e9', '#42b8a7', '#f3a55b', '#e8798b', '#6598dc', '#b28be0', '#73be79'];
const accentOptions = [
  { id: 'violet', label: 'Violet', color: '#766be5' },
  { id: 'blue', label: 'Blue', color: '#4f83e3' },
  { id: 'teal', label: 'Teal', color: '#23a58e' },
  { id: 'rose', label: 'Rose', color: '#df6f91' },
  { id: 'amber', label: 'Amber', color: '#d88b2d' }
];
const isHexColor = (value) => /^#[0-9a-f]{6}$/i.test(value);
const getAccentColor = (accent) => accentOptions.find((option) => option.id === accent)?.color || (isHexColor(accent) ? accent : accentOptions[0].color);
const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0);
const moneyTick = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value || 0);
const dateLabel = (value) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

function AccentPicker({ accent, onChange, className = '' }) {
  const [open, setOpen] = useState(false);
  const selectedColor = getAccentColor(accent);
  return (
    <div className={`accent-picker-wrap ${className}`} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (event.key === 'Escape') setOpen(false);
    }}>
      <button className="icon-button accent-picker-button" type="button" aria-label="Choose site color" title="Choose site color" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Palette size={18} />
        <i style={{ background: selectedColor }} />
      </button>
      {open && <div className="accent-menu" role="menu" aria-label="Site color">
        {accentOptions.map((option) => <button key={option.id} className="accent-option" type="button" role="menuitemradio" aria-checked={accent === option.id} onClick={() => { onChange(option.id); setOpen(false); }}>
          <i style={{ background: option.color }} /><span>{option.label}</span>{accent === option.id && <Check size={15} />}
        </button>)}
        <label className="accent-custom-option">
          <span>Custom color</span>
          <input type="color" aria-label="Choose custom site color" value={isHexColor(accent) ? accent : selectedColor} onChange={(event) => onChange(event.target.value)} />
        </label>
      </div>}
    </div>
  );
}

function ThemeToggle({ theme, onToggle, className = '' }) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  return (
    <button className={`icon-button theme-toggle ${className}`} type="button" aria-label={`Switch to ${nextTheme} mode`} title={`Switch to ${nextTheme} mode`} onClick={onToggle}>
      {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

function UserAvatar({ user, className = '' }) {
  const [failedPicture, setFailedPicture] = useState('');
  const name = user.name?.trim() || 'Your account';
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  const imageClassName = `user-avatar ${className}`;
  if (user.picture && failedPicture !== user.picture) {
    return <img className={imageClassName} src={user.picture} alt="" referrerPolicy="no-referrer" onError={() => setFailedPicture(user.picture)} />;
  }
  return <span className={`${imageClassName} avatar-fallback`} aria-label={`${name} profile image`}>{initials}</span>;
}

function NotificationCenter({ alerts }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="notification-wrap" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button className="icon-button notification" type="button" aria-label={`Notifications${alerts.length ? `, ${alerts.length} spending alerts` : ''}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Bell size={18} />
        {alerts.length > 0 && <i />}
      </button>
      {open && <section className="notification-panel" role="dialog" aria-label="Spending notifications" aria-live="polite">
        <div className="notification-heading"><b>Spending nudges</b>{alerts.length > 0 && <span>{alerts.length}</span>}</div>
        {alerts.length ? alerts.map((alert) => <article className="spending-alert" key={alert.category}>
          <span className="spending-alert-icon"><Wallet size={16} /></span>
          <div><b>{alert.category} spending is adding up</b><p>{alert.count} expenses totaling <strong>{money(alert.total)}</strong> across all recorded transactions. Consider limiting this category if possible.</p></div>
        </article>) : <div className="notifications-empty"><b>No spending nudges right now</b><span>They’ll appear when a category has more than 10 expense transactions.</span></div>}
      </section>}
    </div>
  );
}

function AccountDropdown({ user, onSignOut }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="account-menu-wrap" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button className="avatar-button" type="button" aria-label="Open account menu" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <UserAvatar user={user} /><ChevronDown size={14} />
      </button>
      {open && <div className="account-menu" role="menu" aria-label="Account">
        <div className="account-menu-profile">
          <UserAvatar user={user} />
          <span><b>{user.name || 'Your account'}</b><small>{user.email}</small></span>
        </div>
        <button role="menuitem" className="account-logout" onClick={() => { setOpen(false); onSignOut(); }}><LogOut size={15} /> Sign out</button>
      </div>}
    </div>
  );
}

function Login({ busy, error, onLogin, onError, theme, onToggleTheme, accent, onAccentChange }) {
  return (
    <main className="login-screen">
      <AccentPicker accent={accent} onChange={onAccentChange} className="login-accent-picker" />
      <ThemeToggle theme={theme} onToggle={onToggleTheme} className="login-theme-toggle" />
      <div className="login-card">
        <div className="brand-mark"><Wallet size={23} strokeWidth={2.2} /></div>
        <span className="eyebrow">YOUR MONEY, IN FOCUS</span>
        <h1>Make room for<br /><em>what matters.</em></h1>
        <p>A calmer way to understand your spending, build good habits, and feel in control.</p>
        <div className="google-button-wrap">
          {import.meta.env.VITE_GOOGLE_CLIENT_ID
            ? <GoogleLogin onSuccess={(result) => onLogin(result.credential)} onError={onError} text="continue_with" shape="pill" />
            : <button className="google-button" disabled><span className="google-g">G</span>Configure Google sign-in</button>}
        </div>
        {busy && <small className="login-progress">Connecting your account…</small>}
        {error && <div className="error-box">{error}</div>}
        <small>Private by design. Your data belongs to you.</small>
      </div>
      <div className="login-art">
        <div className="art-glow" />
        <div className="art-label"><Sparkles size={16} /> A little more clarity, every day</div>
        <div className="art-card">
          <span className="art-card-label">THIS MONTH</span>
          <div className="art-amount">₹2,840<span>.50</span></div>
          <div className="art-chart">
            {[36, 48, 41, 69, 54, 79, 63, 91, 74, 100, 84, 112].map((height, index) =>
              <i key={index} style={{ height: `${height}px`, opacity: .38 + index * .045 }} />
            )}
          </div>
          <div className="art-footer"><span>Spending overview</span><span className="art-pill">↘ 12.8%</span></div>
        </div>
        <div className="floating-note"><span className="note-icon"><Check size={17} /></span><span><b>You're on track</b><small>Under your monthly budget</small></span></div>
      </div>
    </main>
  );
}

function ExpenseModal({ expense, categories, onClose, onSave }) {
  const [form, setForm] = useState(expense || {
    description: '', amount: '', type: 'expense', category: categories.find((item) => item.name !== 'Income')?.name || 'Food',
    subCategory: '', date: new Date().toISOString().slice(0, 10), note: ''
  });
  const category = categories.find((item) => item.name === form.category);
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <form className="modal" onSubmit={(event) => { event.preventDefault(); onSave({ ...form, amount: Number(form.amount) }); }}>
        <div className="modal-heading"><div><span className="eyebrow">YOUR MONEY, YOUR WAY</span><h2>{expense ? 'Edit transaction' : 'Add transaction'}</h2></div><button type="button" className="icon-button" onClick={onClose}><X size={19} /></button></div>
        <div className="type-toggle"><button type="button" className={form.type === 'expense' ? 'selected expense' : ''} onClick={() => set('type', 'expense')}><ArrowUpRight size={16} /> Expense</button><button type="button" className={form.type === 'income' ? 'selected income' : ''} onClick={() => set('type', 'income')}><ArrowDownLeft size={16} /> Income</button></div>
        <label className="field-label">Amount<div className="amount-input"><span>₹</span><input autoFocus required min="0.01" step="0.01" type="number" placeholder="0.00" value={form.amount} onChange={(event) => set('amount', event.target.value)} /></div></label>
        <label className="field-label">Description<input required placeholder="What was it for?" value={form.description} onChange={(event) => set('description', event.target.value)} /></label>
        <div className="form-row">
          <label className="field-label">Category<select value={form.category} onChange={(event) => { set('category', event.target.value); set('subCategory', ''); }}>{categories.map((item) => <option key={item.name}>{item.name}</option>)}</select></label>
          <label className="field-label">Subcategory<select value={form.subCategory || ''} onChange={(event) => set('subCategory', event.target.value)}><option value="">None</option>{(category?.subCategories || []).map((item) => <option key={item}>{item}</option>)}</select></label>
        </div>
        <label className="field-label">Date<input required type="date" value={form.date?.slice(0, 10)} onChange={(event) => set('date', event.target.value)} /></label>
        <label className="field-label">Note <span className="optional">(optional)</span><input placeholder="Add a note…" value={form.note || ''} onChange={(event) => set('note', event.target.value)} /></label>
        <div className="modal-actions"><button type="button" className="button-quiet" onClick={onClose}>Cancel</button><button className="button-primary" type="submit">{expense ? 'Save changes' : 'Add transaction'}<ArrowUpRight size={16} /></button></div>
      </form>
    </div>
  );
}

function CategoryManager({ categories, onSave, onClose }) {
  const [items, setItems] = useState(categories.map((item) => ({ ...item, subCategories: [...item.subCategories] })));
  const [newCategory, setNewCategory] = useState('');
  const [subInputs, setSubInputs] = useState({});
  const addCategory = () => {
    const name = newCategory.trim();
    if (!name || items.some((item) => item.name.toLowerCase() === name.toLowerCase())) return;
    setItems((current) => [...current, { name, subCategories: [] }]);
    setNewCategory('');
  };
  const addSubcategory = (name) => {
    const sub = (subInputs[name] || '').trim();
    if (!sub) return;
    setItems((current) => current.map((item) => item.name === name && !item.subCategories.includes(sub)
      ? { ...item, subCategories: [...item.subCategories, sub] } : item));
    setSubInputs((current) => ({ ...current, [name]: '' }));
  };
  return (
    <div className="modal-backdrop">
      <section className="modal category-modal">
        <div className="modal-heading"><div><span className="eyebrow">MAKE IT YOURS</span><h2>Manage categories</h2></div><button className="icon-button" onClick={onClose}><X size={19} /></button></div>
        <p className="modal-description">Organize spending into categories that make sense to you.</p>
        <div className="add-category"><input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="New category name" onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), addCategory())} /><button className="button-primary" onClick={addCategory}><Plus size={16} /> Add</button></div>
        <div className="category-list">{items.map((item, index) =>
          <div className="category-row" key={item.name}>
            <div className="category-topline"><span className="category-dot" style={{ background: colors[index % colors.length] }} /><b>{item.name}</b><button aria-label={`Remove ${item.name}`} className="sub-remove" disabled={items.length === 1} onClick={() => setItems((current) => current.filter((entry) => entry.name !== item.name))}><Trash2 size={15} /></button></div>
            <div className="subcategory-chips">{item.subCategories.map((sub) => <span className="subcategory-chip" key={sub}>{sub}<button onClick={() => setItems((current) => current.map((entry) => entry.name === item.name ? { ...entry, subCategories: entry.subCategories.filter((value) => value !== sub) } : entry))}>×</button></span>)}</div>
            <div className="add-subcategory"><input value={subInputs[item.name] || ''} onChange={(event) => setSubInputs((current) => ({ ...current, [item.name]: event.target.value }))} placeholder="Add a subcategory…" onKeyDown={(event) => event.key === 'Enter' && (event.preventDefault(), addSubcategory(item.name))} /><button className="small-add" onClick={() => addSubcategory(item.name)}><Plus size={14} /> Add subcategory</button></div>
          </div>
        )}</div>
        <div className="modal-actions"><button className="button-quiet" onClick={onClose}>Cancel</button><button className="button-primary" onClick={() => onSave(items)}><Check size={16} /> Save categories</button></div>
      </section>
    </div>
  );
}

function App() {
  const dispatch = useDispatch();
  const { user, expenses, categories, loading, error } = useSelector((state) => state.app);
  const [activePage, setActivePage] = useState('Overview');
  const [modal, setModal] = useState(null);
  const [dateRange, setDateRange] = useState('This month');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [theme, setTheme] = useState(() => localStorage.getItem('moneta_theme') === 'dark' ? 'dark' : 'light');
  const [accent, setAccent] = useState(() => {
    const savedAccent = localStorage.getItem('moneta_accent');
    return accentOptions.some((option) => option.id === savedAccent) || isHexColor(savedAccent) ? savedAccent : 'violet';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('moneta_theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.style.setProperty('--accent-color', getAccentColor(accent));
    localStorage.setItem('moneta_accent', accent);
  }, [accent]);

  useEffect(() => {
    if (localStorage.getItem('moneta_token')) {
      const profile = localStorage.getItem('moneta_profile');
      if (profile) {
        try { dispatch(hydrateUser(JSON.parse(profile))); } catch { /* token is validated by the API */ }
      }
      dispatch(loadAppData()).unwrap().catch(() => dispatch(signOut()));
    }
  }, [dispatch]);

  const isThisMonth = (date) => {
    const value = new Date(date);
    const now = new Date();
    return value.getMonth() === now.getMonth() && value.getFullYear() === now.getFullYear();
  };
  const monthExpenses = expenses.filter((item) => isThisMonth(item.date) && item.type !== 'income');
  const monthIncome = expenses.filter((item) => isThisMonth(item.date) && item.type === 'income');
  const totalSpent = monthExpenses.reduce((sum, item) => sum + item.amount, 0);
  const totalIncome = monthIncome.reduce((sum, item) => sum + item.amount, 0);
  const netBalance = totalIncome - totalSpent;
  const previousMonth = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
  const previousTotal = expenses.filter((item) => {
    const date = new Date(item.date);
    return date.getMonth() === previousMonth.getMonth() && date.getFullYear() === previousMonth.getFullYear() && item.type !== 'income';
  }).reduce((sum, item) => sum + item.amount, 0);
  const delta = previousTotal ? Math.round(((totalSpent - previousTotal) / previousTotal) * 100) : 0;
  const pieData = categories.map((item, index) => ({
    name: item.name,
    value: monthExpenses.filter((expense) => expense.category === item.name).reduce((sum, expense) => sum + expense.amount, 0),
    color: colors[index % colors.length]
  })).filter((item) => item.value > 0).sort((a, b) => b.value - a.value);
  const spendingAlerts = useMemo(() => {
    const categoryTotals = new Map();
    expenses.forEach((item) => {
      if (item.type !== 'expense') return;
      const current = categoryTotals.get(item.category) || { count: 0, total: 0 };
      current.count += 1;
      current.total += item.amount;
      categoryTotals.set(item.category, current);
    });
    return Array.from(categoryTotals, ([category, totals]) => ({ category, ...totals }))
      .filter((item) => item.count > 10)
      .sort((a, b) => b.total - a.total);
  }, [expenses]);
  const trendData = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return Array.from({ length: now.getDate() }, (_, index) => {
      const day = new Date(start);
      day.setDate(index + 1);
      const dayString = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      const amount = expenses.filter((item) => item.type !== 'income' && item.date.slice(0, 10) === dayString).reduce((sum, item) => sum + item.amount, 0);
      return { day: index + 1, amount };
    }).reduce((result, item) => {
      const previous = result[result.length - 1]?.total || 0;
      result.push({ day: item.day, total: previous + item.amount });
      return result;
    }, []);
  }, [expenses]);
  const recent = [...expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
  const filtered = recent.filter((item) => {
    const matchesText = `${item.description} ${item.category} ${item.subCategory || ''}`.toLowerCase().includes(search.toLowerCase());
    const matchesType = typeFilter === 'All' || item.type === typeFilter.toLowerCase();
    const itemDate = new Date(item.date);
    const matchesDate = dateRange === 'All time' || (dateRange === 'This month'
      ? isThisMonth(item.date)
      : itemDate.getMonth() === previousMonth.getMonth() && itemDate.getFullYear() === previousMonth.getFullYear());
    return matchesText && matchesType && matchesDate;
  });

  const handleSignIn = async (credential) => {
    try {
      const response = await dispatch(signIn(credential)).unwrap();
      localStorage.setItem('moneta_profile', JSON.stringify(response));
      await dispatch(loadAppData()).unwrap();
    } catch { /* Redux exposes the sign-in or loading error in the login view. */ }
  };
  const onSaveExpense = async (values) => {
    await dispatch(saveExpense(values)).unwrap();
    setModal(null);
  };
  const onSaveCategories = async (values) => {
    await dispatch(saveCategories(values)).unwrap();
    setModal(null);
  };
  if (!user) return <Login busy={loading} error={error} onLogin={handleSignIn} onError={() => dispatch(setError('Google sign-in failed. Please try again.'))} theme={theme} onToggleTheme={() => setTheme(theme === 'dark' ? 'light' : 'dark')} accent={accent} onAccentChange={setAccent} />;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setActivePage('Overview'); }}><span className="brand-mark"><Wallet size={20} /></span><span>moneta<span className="brand-period">.</span></span></a>
        <div className="workspace-label">WORKSPACE</div>
        <nav className="main-nav">
          <button className={activePage === 'Overview' ? 'nav-item active' : 'nav-item'} title="Overview" onClick={() => setActivePage('Overview')}><LayoutDashboard size={18} /> Overview</button>
          <button className={activePage === 'Transactions' ? 'nav-item active' : 'nav-item'} title="Transactions" onClick={() => setActivePage('Transactions')}><SlidersHorizontal size={18} /> Transactions</button>
          <button className={activePage === 'Categories' ? 'nav-item active' : 'nav-item'} title="Categories" onClick={() => setActivePage('Categories')}><Tags size={18} /> Categories</button>
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-tip"><span className="tip-spark"><Sparkles size={15} /></span><b>A gentle reminder</b><p>Small, mindful choices add up to big things.</p></div>
        <button className="nav-item support-link"><CircleHelp size={18} /> Help & support</button>
        <div className="profile-block"><UserAvatar user={user} /><span className="profile-name"><b>{user.name || 'Your account'}</b><small>{user.email}</small></span><button aria-label="Sign out" className="icon-button signout" onClick={() => { localStorage.removeItem('moneta_profile'); dispatch(signOut()); }}><LogOut size={16} /></button></div>
      </aside>
      <main className="main-content">
        <header className="topbar"><div className="breadcrumb">Your finances <span>/</span> <b>{activePage}</b></div><div className="top-actions"><span className="today-label"><CalendarDays size={15} /> {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span><AccentPicker accent={accent} onChange={setAccent} /><ThemeToggle theme={theme} onToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')} /><NotificationCenter alerts={spendingAlerts} /><AccountDropdown user={user} onSignOut={() => { localStorage.removeItem('moneta_profile'); dispatch(signOut()); }} /></div></header>
        <div className="page-content">
          {error && <div className="toast-error">{error}<button onClick={() => dispatch(clearError())}><X size={15} /></button></div>}
          {activePage === 'Categories' ? (
            <section className="page-heading"><div><span className="eyebrow">A SYSTEM THAT FITS YOU</span><h1>Your categories</h1><p>Shape your spending into a picture that makes sense.</p></div><button className="button-primary" onClick={() => setModal({ kind: 'categories' })}><Settings2 size={17} /> Customize categories</button>
              <div className="categories-grid">{categories.map((item, index) => {
                const amount = expenses.filter((entry) => entry.category === item.name && entry.type !== 'income').reduce((sum, entry) => sum + entry.amount, 0);
                return <article className="category-card" key={item.name}><div className="category-card-top"><span className="category-icon" style={{ color: colors[index % colors.length], background: `${colors[index % colors.length]}18` }}><Tags size={19} /></span><span className="category-count">{item.subCategories.length} subcategories</span></div><h3>{item.name}</h3><div className="category-total">{money(amount)}<small> spent this month</small></div><div className="category-card-chips">{item.subCategories.length ? item.subCategories.map((sub) => <span key={sub}>{sub}</span>) : <span className="muted-chip">No subcategories yet</span>}</div></article>;
              })}<button className="new-category-card" onClick={() => setModal({ kind: 'categories' })}><span><Plus size={20} /></span><b>Add a category</b><small>Make it your own</small></button></div>
            </section>
          ) : (
            <>
              <section className="page-heading"><div><span className="eyebrow">A FRESH LOOK AT YOUR FINANCES</span><h1>{activePage === 'Overview' ? <>Good to see you, <em>{(user.name || 'friend').split(' ')[0]}.</em></> : 'Your transactions'}</h1><p>{activePage === 'Overview' ? 'Here’s how your money is moving this month.' : 'Every little detail, all in one place.'}</p></div><button className="button-primary add-button" onClick={() => setModal({ kind: 'expense' })}><Plus size={17} /> Add transaction</button></section>
              {activePage === 'Overview' && <section className="stats-grid">
                <article className="stat-card"><div className="stat-top"><span className="stat-title">Total spending</span><span className="stat-icon violet"><ArrowUpRight size={17} /></span></div><div className="stat-value">{money(totalSpent)}</div><div className={`stat-change ${delta > 0 ? 'negative' : ''}`}>{delta <= 0 ? '↓' : '↑'} {Math.abs(delta)}% <span>vs. last month</span></div><div className="stat-line violet-line" /></article>
                <article className="stat-card"><div className="stat-top"><span className="stat-title">Income</span><span className="stat-icon green"><ArrowDownLeft size={17} /></span></div><div className="stat-value">{money(totalIncome)}</div><div className="stat-change positive">This month <span>so far</span></div><div className="stat-line green-line" /></article>
                <article className="stat-card"><div className="stat-top"><span className="stat-title">Balance</span><span className={`stat-icon ${netBalance < 0 ? 'orange' : 'green'}`}><BadgeDollarSign size={17} /></span></div><div className="stat-value">{money(netBalance)}</div><div className={`stat-change ${netBalance < 0 ? 'negative' : 'positive'}`}>{netBalance < 0 ? 'Deficit' : netBalance > 0 ? 'Surplus' : 'Break-even'} <span>this month</span></div><div className={`stat-line ${netBalance < 0 ? 'orange-line' : 'green-line'}`} /></article>
                <article className="stat-card"><div className="stat-top"><span className="stat-title">Daily average</span><span className="stat-icon blue"><CalendarDays size={16} /></span></div><div className="stat-value">{money(totalSpent / Math.max(new Date().getDate(), 1))}</div><div className="stat-change neutral">Based on <span>this month</span></div><div className="stat-line blue-line" /></article>
              </section>}
              {activePage === 'Overview' && <section className="charts-grid">
                <article className="panel trend-panel"><div className="panel-heading"><div><span className="panel-kicker">YOUR SPENDING</span><h2>A little perspective</h2></div><span className="period-button">This month</span></div><div className="chart-summary"><b>{money(totalSpent)}</b><span> spent this month</span><span className={`summary-trend ${delta > 0 ? 'down' : ''}`}>{delta <= 0 ? '↓' : '↑'} {Math.abs(delta)}% vs last month</span></div><div className="trend-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={trendData} margin={{ top: 12, right: 8, left: -20, bottom: 0 }}><defs><linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8176e8" stopOpacity={0.2} /><stop offset="100%" stopColor="#8176e8" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#f0eff5" vertical={false} /><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#9b9aaa', fontSize: 11 }} tickFormatter={(value) => value % 5 === 1 ? value : ''} /><YAxis tickLine={false} axisLine={false} tick={{ fill: '#9b9aaa', fontSize: 11 }} tickFormatter={(value) => moneyTick(value)} /><Tooltip formatter={(value) => [money(value), 'Total spent']} labelFormatter={(value) => `Day ${value}`} contentStyle={{ borderRadius: 12, border: '1px solid #eeedf3', boxShadow: '0 6px 24px #29204b12' }} /><Area type="monotone" dataKey="total" stroke="#8074e8" strokeWidth={2.5} fill="url(#spendFill)" activeDot={{ r: 5, fill: '#8074e8', stroke: '#fff', strokeWidth: 3 }} /></AreaChart></ResponsiveContainer></div><div className="chart-axis-caption"><span>{new Date().toLocaleDateString('en-US', { month: 'short' }).toUpperCase()} 1</span><span>{new Date().toLocaleDateString('en-US', { month: 'short' }).toUpperCase()} 10</span><span>{new Date().toLocaleDateString('en-US', { month: 'short' }).toUpperCase()} 20</span><span>TODAY</span></div></article>
                <article className="panel breakdown-panel"><div className="panel-heading"><div><span className="panel-kicker">WHERE IT GOES</span><h2>Spending mix</h2></div><button className="icon-button" onClick={() => setActivePage('Categories')} aria-label="View categories"><SlidersHorizontal size={17} /></button></div><div className="pie-wrap">{pieData.length ? <><div className="pie-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={4} stroke="none" cornerRadius={4}>{pieData.map((item) => <Cell key={item.name} fill={item.color} />)}</Pie><Tooltip formatter={(value) => money(value)} contentStyle={{ borderRadius: 10, border: '1px solid #eeedf3' }} /></PieChart></ResponsiveContainer></div><div className="pie-center"><b>{money(totalSpent)}</b><span>total spent</span></div></> : <div className="empty-pie"><div><Wallet size={21} /><span>No spending yet</span></div></div>}</div><div className="legend-list">{pieData.slice(0, 4).map((item) => <div className="legend-row" key={item.name}><span className="legend-name"><i style={{ background: item.color }} />{item.name}</span><b>{totalSpent ? Math.round(item.value / totalSpent * 100) : 0}%</b></div>)}</div></article>
              </section>}
              <section className="panel transactions-panel"><div className="panel-heading transaction-heading"><div><span className="panel-kicker">{activePage === 'Overview' ? 'THE LATEST' : 'YOUR MONEY STORY'}</span><h2>{activePage === 'Overview' ? 'Recent transactions' : 'All transactions'}</h2></div><button className="text-button" onClick={() => setActivePage('Transactions')}>View all <ArrowUpRight size={15} /></button></div><div className="transaction-toolbar"><div className="search-field"><Search size={16} /><input placeholder="Search transactions…" value={search} onChange={(event) => setSearch(event.target.value)} /></div><select className="filter-select" value={dateRange} onChange={(event) => setDateRange(event.target.value)}><option>This month</option><option>Last month</option><option>All time</option></select><select className="filter-select" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option>All</option><option>Expense</option><option>Income</option></select></div>
                <div className="table-wrap"><table><thead><tr><th>TRANSACTION</th><th>CATEGORY</th><th>DATE</th><th>AMOUNT</th><th></th></tr></thead><tbody>{filtered.slice(0, activePage === 'Overview' ? 5 : undefined).map((item) => {
                  const colorIndex = Math.max(categories.findIndex((category) => category.name === item.category), 0);
                  return <tr key={item._id}><td><div className="transaction-name"><span className={`transaction-icon ${item.type === 'income' ? 'income-bg' : ''}`} style={item.type === 'income' ? {} : { color: colors[colorIndex % colors.length], background: `${colors[colorIndex % colors.length]}18` }}>{item.type === 'income' ? <ArrowDownLeft size={17} /> : <Wallet size={17} />}</span><span><b>{item.description}</b><small>{item.note || item.subCategory || (item.type === 'income' ? 'Income' : 'Purchase')}</small></span></div></td><td><span className="category-pill" style={{ '--category-color': colors[colorIndex % colors.length] }}>{item.category}</span></td><td className="date-cell">{dateLabel(item.date)}</td><td className={`amount-cell ${item.type === 'income' ? 'amount-income' : ''}`}>{item.type === 'income' ? '+' : '−'}{money(item.amount)}</td><td><div className="row-actions"><button aria-label="Edit transaction" onClick={() => setModal({ kind: 'expense', expense: item })}><Pencil size={14} /></button><button aria-label="Delete transaction" onClick={() => dispatch(removeExpense(item._id))}><Trash2 size={14} /></button></div></td></tr>;
                })}</tbody></table>{filtered.length === 0 && <div className="empty-state"><div><Wallet size={23} /></div><b>No transactions found</b><span>Try changing your filters or add your first transaction.</span><button className="button-primary" onClick={() => setModal({ kind: 'expense' })}><Plus size={16} /> Add transaction</button></div>}</div>
              </section>
            </>
          )}
        </div>
      </main>
      {modal?.kind === 'expense' && <ExpenseModal expense={modal.expense} categories={categories} onClose={() => setModal(null)} onSave={onSaveExpense} />}
      {modal?.kind === 'categories' && <CategoryManager categories={categories} onClose={() => setModal(null)} onSave={onSaveCategories} />}
    </div>
  );
}

export default App;
