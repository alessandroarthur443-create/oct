/* ==========================================================
   AR System — Gestão de empréstimos e cobrança
   Os dados ficam salvos no navegador (localStorage).
   ========================================================== */
'use strict';

const STORE_KEY = 'lumen.credito.v1';
const SESSION_KEY = 'lumen.credito.session';

/* ---------- Armazenamento seguro (alguns navegadores bloqueiam) ---------- */
function safeStore(kind) {
  const mem = {};
  let st = null;
  try { st = window[kind]; const k = '__t'; st.setItem(k, k); st.removeItem(k); } catch (e) { st = null; }
  return {
    getItem: k => { try { return st ? st.getItem(k) : (mem[k] ?? null); } catch (e) { return mem[k] ?? null; } },
    setItem: (k, v) => { mem[k] = String(v); try { st && st.setItem(k, v); } catch (e) { /* cheio ou bloqueado: fica em memória */ } },
    removeItem: k => { delete mem[k]; try { st && st.removeItem(k); } catch (e) { /* ignora */ } },
  };
}
const LS = safeStore('localStorage');
const SS = safeStore('sessionStorage');

/* ---------- Utilitários ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = v => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(+v || 0);
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const digits = s => String(s || '').replace(/\D/g, '');
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => toISO(new Date());
const parseISO = s => { const [y, m, d] = s.slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const fmtDate = s => { if (!s) return '—'; const [y, m, d] = s.slice(0, 10).split('-'); return `${d}/${m}/${y}`; };
const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 86400000);
const initials = n => String(n || '?').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const PERIODOS = { diaria: 'Diária', semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' };

const maskCPF = v => digits(v).slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
const maskCEP = v => digits(v).slice(0, 8).replace(/(\d{5})(\d)/, '$1-$2');
const maskPhone = v => {
  const d = digits(v).slice(0, 11);
  if (d.length <= 10) return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
};
function cpfValid(v) {
  const c = digits(v);
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  for (let t = 9; t < 11; t++) {
    let s = 0;
    for (let i = 0; i < t; i++) s += +c[i] * (t + 1 - i);
    if (((s * 10) % 11) % 10 !== +c[t]) return false;
  }
  return true;
}

/* ---------- Ícones ---------- */
const P = {
  dash: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18M7 6h1v4M16.71 13.88l.7.71-2.82 2.82"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  wallet: '<path d="M20 12V8H6a2 2 0 0 1-2-2c0-1.1.9-2 2-2h12v4"/><path d="M4 6v12c0 1.1.9 2 2 2h14v-4"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
  trend: '<path d="m22 7-8.5 8.5-5-5L2 17"/><path d="M16 7h6v6"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  trash: '<path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  whats: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  key: '<circle cx="7.5" cy="15.5" r="5.5"/><path d="m21 2-9.6 9.6M15.5 7.5l3 3L22 7l-3-3"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 19c-6.5 0-10-7-10-7a18.4 18.4 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 1 1-4.24-4.24M2 2l20 20"/>',
  ban: '<circle cx="12" cy="12" r="10"/><path d="m4.9 4.9 14.2 14.2"/>',
  chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  userplus: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  excel: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13l4 5M12 13l-4 5"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

/* ---------- Banco de dados local ---------- */
const OLD_MSGS = ['Olá, {nome}! Lembrando da parcela de hoje, no valor de {valor} (parcela {parcela}). Vamos nos ajudar e agilizar o pagamento! 🙏\n{empresa}', 'Olá, {nome}! A parcela {parcela}, no valor de {valor}, venceu em {vencimento} e ainda está em aberto. Vamos nos ajudar e agilizar o pagamento! 🙏\n{empresa}'];
const DEFAULT_DB = () => ({
  version: 1,
  settings: {
    empresa: 'AR System',
    valorEmprestimo: 200,
    periodicidade: 'mensal',
    caixaInicial: 0,
    diasCobranca: [1, 2, 3, 4, 5, 6],
    meuWhats: '',
    cobranca: {
      ativo: true,
      hora: '10:00',
      msgHoje: 'Olá, {nome}! Lembrando da parcela de hoje, no valor de {valor} (parcela {parcela}) do seu empréstimo de {emprestimo}. Faltam {restante} para quitar. Vamos nos ajudar e agilizar o pagamento! 🙏\n{empresa}',
      msgAtraso: 'Olá, {nome}! A parcela {parcela}, no valor de {valor}, venceu em {vencimento} e ainda está em aberto. Do seu empréstimo de {emprestimo}, faltam {restante} para quitar. Vamos nos ajudar e agilizar o pagamento! 🙏\n{empresa}',
    },
    planos: [
      { id: 'p10', nome: 'Modalidade 1', qtd: 10, valorParcela: 32 },
      { id: 'p15', nome: 'Modalidade 2', qtd: 15, valorParcela: 25 },
    ],
  },
  users: [],
  clients: [],
});
let db = load();
function load() {
  try {
    const raw = JSON.parse(LS.getItem(STORE_KEY));
    if (raw && raw.settings && Array.isArray(raw.users)) return migrate(raw);
  } catch (e) { /* dados corrompidos: começa do zero */ }
  return DEFAULT_DB();
}
function migrate(d) {
  const old = JSON.stringify((d.settings.planos || []).map(p => [p.qtd, p.valorParcela]));
  if (old === '[[10,36],[24,10]]') d.settings.planos = DEFAULT_DB().settings.planos;
  if (d.settings.caixaInicial == null) d.settings.caixaInicial = 0;
  const def = DEFAULT_DB().settings;
  if (!Array.isArray(d.settings.diasCobranca) || !d.settings.diasCobranca.length) d.settings.diasCobranca = def.diasCobranca;
  if (d.settings.meuWhats == null) d.settings.meuWhats = '';
  d.settings.cobranca = { ...def.cobranca, ...(d.settings.cobranca || {}) };
  if (d.settings.cobranca.msgHoje === OLD_MSGS[0]) d.settings.cobranca.msgHoje = def.cobranca.msgHoje;
  if (d.settings.cobranca.msgAtraso === OLD_MSGS[1]) d.settings.cobranca.msgAtraso = def.cobranca.msgAtraso;
  return d;
}
function save() { if (CLOUD) return cloudSave(); if (!REMOTE) LS.setItem(STORE_KEY, JSON.stringify(db)); }

/* ---------- Camada de dados: navegador (local) ou online (Supabase) ---------- */
const CFG = window.LUMEN_CONFIG || {};
const REMOTE = !!(CFG.supabaseUrl && CFG.supabaseKey);
const EMAIL_DOMAIN = CFG.emailDomain || 'acesso.lumencredito.app';
const cleanUser = u => String(u || '').trim().toLowerCase();
const validUser = u => /^[a-z0-9._-]{3,30}$/.test(u);
const toEmail = u => `${cleanUser(u)}@${EMAIL_DOMAIN}`;
let sb = null, me = null, remoteHasUsers = false, channel = null, refreshTimer = null;

const loadScript = src => new Promise((ok, fail) => {
  const el = document.createElement('script');
  el.src = src; el.onload = ok; el.onerror = () => fail(new Error('Não foi possível carregar a biblioteca do banco de dados. Verifique a internet.'));
  document.head.appendChild(el);
});
const mapPerfil = r => ({ id: r.id, nome: r.nome, usuario: r.usuario, papel: r.papel, criadoEm: r.criado_em });
const must = r => { if (r.error) throw r.error; return r.data; };
function friendly(e) {
  const m = String(e?.message || e || 'Erro desconhecido');
  if (/already registered|already exists|duplicate key.*usuario/i.test(m)) return 'Este usuário já existe.';
  if (/invalid login credentials/i.test(m)) return 'Usuário ou senha incorretos.';
  if (/failed to fetch|network/i.test(m)) return 'Sem conexão com o banco de dados. Verifique a internet.';
  if (/row-level security|permission denied/i.test(m)) return 'Você não tem permissão para esta ação.';
  return m;
}
async function loadMe(id) {
  const rows = must(await sb.from('perfis').select('*').eq('id', id));
  me = rows[0] ? mapPerfil(rows[0]) : null;
}
function subscribe() {
  if (channel) return;
  const onChange = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => syncAndRender(), 400); };
  channel = sb.channel('lumen-dados');
  ['clientes', 'config', 'perfis'].forEach(t => channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, onChange));
  channel.subscribe();
}
/* Busca os dados mais recentes e redesenha a tela, sem atrapalhar quem está preenchendo um formulário. */
async function syncAndRender() {
  if (!REMOTE || !me) return;
  const before = JSON.stringify([db.clients, db.settings, db.users]);
  try { await api.refresh(); } catch (e) { return; }
  if (!me) { render(); return; }
  const route = location.hash.replace(/^#\/?/, '').split('/')[0];
  if (before === JSON.stringify([db.clients, db.settings, db.users])) return;
  if (['novo', 'editar', 'config'].includes(route) || $('#modal-root').innerHTML) return;
  render({ keepScroll: true });
}
/* Salva em segundo plano; se falhar, avisa e recarrega o estado real. */
async function persist(promise, okMsg) {
  try { await promise; if (okMsg) toast(okMsg); }
  catch (e) { toast(friendly(e), true); if (REMOTE) { await api.refresh().catch(() => {}); render({ keepScroll: true }); } }
}

const api = {
  async init() {
    if (!REMOTE) return;
    await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2');
    sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey);
    const { data: { session } } = await sb.auth.getSession();
    if (session) await loadMe(session.user.id);
    if (me) { remoteHasUsers = true; await api.refresh(); subscribe(); }
    else {
      if (session) await sb.auth.signOut();
      remoteHasUsers = !!must(await sb.rpc('tem_usuarios'));
    }
  },
  hasUsers: () => (REMOTE ? remoteHasUsers : db.users.length > 0),
  async refresh() {
    if (!REMOTE || !me) return;
    const [cfg, perfis, cli] = await Promise.all([
      sb.from('config').select('dados').eq('id', 1),
      sb.from('perfis').select('*').order('criado_em'),
      sb.from('clientes').select('dados'),
    ]);
    const c = must(cfg);
    if (c[0]) db.settings = migrate({ settings: { ...DEFAULT_DB().settings, ...c[0].dados } }).settings;
    db.users = must(perfis).map(mapPerfil);
    db.clients = must(cli).map(r => r.dados);
    me = db.users.find(u => u.id === me.id) || null;
    if (!me) await api.logout();
  },
  async setupAdmin({ nome, usuario, senha }) {
    usuario = cleanUser(usuario);
    if (!REMOTE) {
      const u = await makeUser({ nome, usuario, senha, papel: 'admin' });
      db.users.push(u); save(); SS.setItem(SESSION_KEY, u.id); return u;
    }
    const { data, error } = await sb.auth.signUp({ email: toEmail(usuario), password: senha });
    if (error) throw error;
    if (!data.session) throw new Error('No Supabase, desative "Confirm email" (Authentication → Sign In / Providers → Email) e tente novamente.');
    must(await sb.from('perfis').insert({ id: data.user.id, nome: nome.trim(), usuario, papel: 'admin' }));
    must(await sb.from('config').upsert({ id: 1, dados: db.settings }));
    await loadMe(data.user.id); remoteHasUsers = true;
    await api.refresh(); subscribe(); return me;
  },
  async login(usuario, senha) {
    usuario = cleanUser(usuario);
    if (!REMOTE) {
      const u = db.users.find(x => x.usuario === usuario);
      if (!u || (await hashPw(senha, u.salt)) !== u.hash) throw new Error('Usuário ou senha incorretos.');
      SS.setItem(SESSION_KEY, u.id); return u;
    }
    const { data, error } = await sb.auth.signInWithPassword({ email: toEmail(usuario), password: senha });
    if (error) throw error;
    await loadMe(data.user.id);
    if (!me) { await sb.auth.signOut(); throw new Error('Este usuário não tem mais acesso ao sistema.'); }
    await api.refresh(); subscribe(); return me;
  },
  async logout() {
    if (!REMOTE) { SS.removeItem(SESSION_KEY); return; }
    me = null;
    if (channel) { sb.removeChannel(channel); channel = null; }
    await sb.auth.signOut().catch(() => {});
    db = DEFAULT_DB();
  },
  async createUser({ nome, usuario, senha, papel }) {
    usuario = cleanUser(usuario);
    if (db.users.some(u => u.usuario === usuario)) throw new Error('Este usuário já existe.');
    if (!REMOTE) { db.users.push(await makeUser({ nome, usuario, senha, papel })); save(); return; }
    // Cliente separado para não trocar a sessão do administrador logado.
    const tmp = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'lumen-novo-usuario' } });
    const { data, error } = await tmp.auth.signUp({ email: toEmail(usuario), password: senha });
    if (error) throw error;
    if (!data.user || (data.user.identities && !data.user.identities.length)) throw new Error('Este usuário já existe.');
    must(await sb.from('perfis').insert({ id: data.user.id, nome: nome.trim(), usuario, papel }));
    await tmp.auth.signOut().catch(() => {});
    await api.refresh();
  },
  async setPassword(u, senha) {
    if (!REMOTE) { u.salt = uid() + uid(); u.hash = await hashPw(senha, u.salt); save(); return; }
    if (u.id === me.id) { const { error } = await sb.auth.updateUser({ password: senha }); if (error) throw error; }
    else must(await sb.rpc('definir_senha', { uid: u.id, senha }));
  },
  async removeUser(u) {
    db.users = db.users.filter(x => x.id !== u.id);
    if (!REMOTE) { save(); return; }
    must(await sb.rpc('remover_usuario', { uid: u.id }));
  },
  async saveClient(c) {
    if (!REMOTE) { save(); return; }
    must(await sb.from('clientes').upsert({ id: c.id, dados: c, atualizado_em: new Date().toISOString() }));
  },
  async removeClient(id) {
    db.clients = db.clients.filter(x => x.id !== id);
    if (!REMOTE) { save(); return; }
    must(await sb.from('clientes').delete().eq('id', id));
  },
  async saveSettings() {
    if (!REMOTE) { save(); return; }
    must(await sb.from('config').upsert({ id: 1, dados: db.settings }));
  },
  async importData(data) {
    if (!REMOTE) { db = migrate(data); save(); if (!currentUser()) SS.removeItem(SESSION_KEY); return; }
    db.settings = data.settings; db.clients = data.clients;
    must(await sb.from('config').upsert({ id: 1, dados: data.settings }));
    if (data.clients.length) must(await sb.from('clientes').upsert(data.clients.map(c => ({ id: c.id, dados: c, atualizado_em: new Date().toISOString() }))));
  },
  async clearClients() {
    db.clients = [];
    if (!REMOTE) { save(); return; }
    must(await sb.from('clientes').delete().neq('id', ''));
  },
};


/* ---------- Banco online da versão publicada (celular + computador com os mesmos dados) ---------- */
let CLOUD = false, cdb = null, cloudSaved = {}, cloudChain = Promise.resolve(), cloudTimer = null, cloudFailNotified = false;
const ONLINE = () => REMOTE || CLOUD;
const inClaude = () => typeof window.claude?.use === 'function';
const plain = o => JSON.parse(JSON.stringify(o));
function canon(v) {
  if (Array.isArray(v)) return '[' + v.map(canon).join(',') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}';
  return JSON.stringify(v === undefined ? null : v);
}
const metaBody = () => ({ settings: db.settings, users: db.users });
const byCriado = (a, b) => String(a.criadoEm || '').localeCompare(String(b.criadoEm || ''));
function cloudState() {
  const o = { meta: canon(metaBody()) };
  db.clients.forEach(c => { o['c:' + c.id] = canon(c); });
  return o;
}
const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('O banco online demorou para responder. Verifique a internet e tente de novo.')), ms))]);
async function cloudInit() {
  cdb = await timeout(window.claude.use('db'), 30000);
  if (!cdb) throw new Error('Não foi possível abrir o banco online. Confira se você está conectado na sua conta Claude e tente de novo.');
  const [m, cs] = await timeout(Promise.all([cdb.doc('sistema/principal').get(), cdb.collection('clientes').get()]), 30000);
  const d = DEFAULT_DB();
  if (m.exists) { const md = plain(m.data()); d.settings = { ...d.settings, ...(md.settings || {}) }; d.users = Array.isArray(md.users) ? md.users : []; }
  d.clients = cs.docs.map(x => plain(x.data()).dados).filter(c => c && c.id).sort(byCriado);
  db = migrate(d);
  cloudSaved = cloudState();
  CLOUD = true;
  cloudListen();
}
function cloudListen() {
  const softRender = () => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (!$('.shell')) { if (!currentUser()) render(); return; }
      const route = location.hash.replace(/^#\/?/, '').split('/')[0];
      if (['novo', 'editar', 'config'].includes(route) || $('#modal-root').innerHTML) return;
      render({ keepScroll: true });
    }, 300);
  };
  cdb.doc('sistema/principal').onSnapshot(snap => {
    if (snap.metadata.hasPendingWrites || !snap.exists) return;
    const md = plain(snap.data()); const k = canon({ settings: md.settings, users: md.users });
    if (k === cloudSaved.meta || k === canon(metaBody())) { cloudSaved.meta = k; return; }
    db.settings = migrate({ settings: { ...DEFAULT_DB().settings, ...(md.settings || {}) } }).settings;
    db.users = Array.isArray(md.users) ? md.users : db.users;
    cloudSaved.meta = canon(metaBody()); softRender();
  }, () => {});
  cdb.collection('clientes').onSnapshot(snap => {
    let changed = false;
    snap.docChanges().forEach(ch => {
      if (ch.doc.metadata.hasPendingWrites) return;
      const key = 'c:' + ch.doc.id;
      if (ch.type === 'removed') {
        if (cloudSaved[key] && db.clients.some(c => c.id === ch.doc.id)) { db.clients = db.clients.filter(c => c.id !== ch.doc.id); delete cloudSaved[key]; changed = true; }
        return;
      }
      const c = plain(ch.doc.data()).dados; if (!c || !c.id) return;
      const k = canon(c); const i = db.clients.findIndex(x => x.id === c.id);
      if (i >= 0 && canon(db.clients[i]) === k) { cloudSaved[key] = k; return; }
      if (i >= 0) db.clients[i] = c; else { db.clients.push(c); db.clients.sort(byCriado); }
      cloudSaved[key] = k; changed = true;
    });
    if (changed) softRender();
  }, () => {});
}
function cloudSave() {
  clearTimeout(cloudTimer);
  cloudTimer = setTimeout(() => { cloudChain = cloudChain.then(cloudFlush, cloudFlush); }, 250);
  return cloudChain;
}
async function cloudFlush() {
  const now = cloudState(); let failed = false;
  const jobs = [];
  for (const k of Object.keys(now)) {
    if (now[k] === cloudSaved[k]) continue;
    const ref = k === 'meta' ? cdb.doc('sistema/principal') : cdb.collection('clientes').doc(k.slice(2));
    const body = k === 'meta' ? plain(metaBody()) : { dados: plain(db.clients.find(c => 'c:' + c.id === k)), atualizadoEm: new Date().toISOString() };
    jobs.push(ref.set(body).then(() => { cloudSaved[k] = now[k]; }));
  }
  for (const k of Object.keys(cloudSaved)) {
    if (k in now || !k.startsWith('c:')) continue;
    jobs.push(cdb.collection('clientes').doc(k.slice(2)).delete().then(() => { delete cloudSaved[k]; }));
  }
  const res = await Promise.allSettled(jobs);
  failed = res.some(r => r.status === 'rejected');
  if (failed) {
    const err = res.find(r => r.status === 'rejected').reason;
    if (!cloudFailNotified) { toast(err?.code === 'quota_exceeded' ? 'O banco online está cheio. Exporte um backup e me avise.' : 'Sem conexão: não deu para salvar online. Vou tentar de novo sozinho.', true); cloudFailNotified = true; }
    setTimeout(() => save(), 8000);
  } else if (cloudFailNotified) { cloudFailNotified = false; toast('Tudo salvo online de novo.'); }
}

/* ---------- Autenticação ---------- */
async function hashPw(pw, salt) {
  const data = new TextEncoder().encode(`${salt}::${pw}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function makeUser({ nome, usuario, senha, papel }) {
  const salt = uid() + uid();
  return { id: uid(), nome: nome.trim(), usuario: usuario.trim().toLowerCase(), papel, salt, hash: await hashPw(senha, salt), criadoEm: new Date().toISOString() };
}
const currentUser = () => (REMOTE ? me : db.users.find(u => u.id === SS.getItem(SESSION_KEY)));
const isAdmin = () => currentUser()?.papel === 'admin';

/* ---------- Regras de negócio ---------- */
function addPeriod(base, per, k) {
  const d = new Date(base);
  if (per === 'diaria') d.setDate(d.getDate() + k);
  else if (per === 'semanal') d.setDate(d.getDate() + 7 * k);
  else if (per === 'quinzenal') d.setDate(d.getDate() + 15 * k);
  else {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + k);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
  }
  return d;
}
const DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const diasTxt = ds => (ds.length === 7 ? 'Todos os dias' : [1, 2, 3, 4, 5, 6, 0].filter(d => ds.includes(d)).map(d => DIAS[d]).join(', '));
const nextAllowed = (d, dias) => { const x = new Date(d); for (let i = 0; i < 7 && !dias.includes(x.getDay()); i++) x.setDate(x.getDate() + 1); return x; };
/* Datas de vencimento: na cobrança diária pula os dias sem cobrança;
   nas outras, se cair num dia sem cobrança, passa para o próximo dia permitido. */
function dueDates(primeiro, per, qtd, dias) {
  dias = dias && dias.length ? dias : [0, 1, 2, 3, 4, 5, 6];
  const out = [];
  if (per === 'diaria') {
    let d = nextAllowed(parseISO(primeiro), dias);
    while (out.length < qtd) { if (dias.includes(d.getDay())) out.push(toISO(d)); d.setDate(d.getDate() + 1); }
  } else {
    for (let i = 0; i < qtd; i++) out.push(toISO(nextAllowed(addPeriod(parseISO(primeiro), per, i), dias)));
  }
  return out;
}
function buildLoan(plano, primeiroVenc, periodicidade, dias) {
  const valor = +db.settings.valorEmprestimo;
  const total = plano.qtd * plano.valorParcela;
  const datas = dueDates(primeiroVenc, periodicidade, plano.qtd, dias);
  return {
    valor, planoId: plano.id, planoNome: plano.nome, qtd: plano.qtd, valorParcela: plano.valorParcela,
    total, juros: total - valor, periodicidade, dias: dias || [0, 1, 2, 3, 4, 5, 6], inicio: todayISO(),
    itens: datas.map((venc, i) => ({ n: i + 1, venc, valor: plano.valorParcela, pago: false, pagoEm: null, pagoPor: null })),
  };
}
function instStatus(it) {
  if (it.pago) return 'paga';
  const t = todayISO();
  if (it.venc < t) return 'atrasada';
  if (it.venc === t) return 'hoje';
  return 'pendente';
}
const ST_BADGE = {
  paga: '<span class="badge b-ok">Paga</span>',
  atrasada: '<span class="badge b-bad">Atrasada</span>',
  hoje: '<span class="badge b-warn">Vence hoje</span>',
  pendente: '<span class="badge b-info">A vencer</span>',
};
function loanInfo(c) {
  const L = c.loan;
  const pagas = L.itens.filter(i => i.pago);
  const atrasadas = L.itens.filter(i => instStatus(i) === 'atrasada');
  const recebido = pagas.reduce((s, i) => s + i.valor, 0);
  const prox = L.itens.find(i => !i.pago);
  let status = 'em-dia';
  if (pagas.length === L.itens.length) status = 'quitado';
  else if (atrasadas.length) status = 'atraso';
  return { pagas: pagas.length, atrasadas, valorAtraso: atrasadas.reduce((s, i) => s + i.valor, 0), recebido, saldo: L.total - recebido, prox, status, pct: Math.round((pagas.length / L.itens.length) * 100) };
}
const LOAN_BADGE = {
  'em-dia': '<span class="badge b-ok">Em dia</span>',
  atraso: '<span class="badge b-bad">Em atraso</span>',
  quitado: '<span class="badge b-gold">Quitado</span>',
};
/* Divisão de cada parcela entre capital (valor investido) e juros */
const capParcela = c => c.loan.valor / c.loan.qtd;
const jurParcela = c => c.loan.juros / c.loan.qtd;
/* Número do contrato: sequencial; fichas antigas recebem pela ordem de cadastro */
function contractNo(c) {
  if (c.contrato) return c.contrato;
  return [...db.clients].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm)).indexOf(c) + 1;
}
const nextContractNo = () => Math.max(0, ...db.clients.map(contractNo)) + 1;
const blocked = c => !!c.listaNegra;
/* Caixa = capital inicial − emprestado + recebido (ou só a parte de capital recebida) */
function caixa(modo) {
  let v = +db.settings.caixaInicial || 0;
  db.clients.forEach(c => {
    v -= c.loan.valor;
    const pagas = c.loan.itens.filter(i => i.pago).length;
    v += modo === 'capital' ? pagas * capParcela(c) : c.loan.itens.filter(i => i.pago).reduce((s, i) => s + i.valor, 0);
  });
  return v;
}
/* Memória do cliente: junta todos os contratos do mesmo CPF e classifica como pagador ou não pagador.
   Não pagador = está na lista negra OU tem parcela vencida sem pagamento. */
function cpfProfile(cpf, excludeId) {
  const d = digits(cpf);
  const recs = db.clients.filter(x => digits(x.cpf) === d && x.id !== excludeId).sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
  if (!recs.length) return null;
  let pagas = 0, atrasadas = 0, valorAtraso = 0, quitados = 0, pagasComAtraso = 0;
  recs.forEach(r => {
    const i = loanInfo(r);
    pagas += i.pagas; atrasadas += i.atrasadas.length; valorAtraso += i.valorAtraso;
    if (i.status === 'quitado') quitados++;
    pagasComAtraso += r.loan.itens.filter(it => it.pago && it.pagoEm > it.venc).length;
  });
  const neg = recs.find(blocked);
  return { recs, ult: recs[recs.length - 1], pagas, atrasadas, valorAtraso, quitados, pagasComAtraso, neg, pagador: !neg && !atrasadas };
}
function profileHTML(pr) {
  const motivo = pr.neg ? `Na lista negra: ${esc(pr.neg.listaNegra.motivo)}` : pr.atrasadas ? `${pr.atrasadas} parcela(s) em atraso · ${brl(pr.valorAtraso)}` : pr.quitados ? `${pr.quitados} empréstimo(s) quitado(s)` : 'Pagamentos em dia';
  return `<div class="memo ${pr.pagador ? 'good' : 'bad'}">
    <div class="memo-head">
      <div><div class="memo-title">${ico('users')}Cliente já cadastrado</div>
        <div class="memo-name">${esc(pr.ult.nome)}</div>
        <div class="memo-sub">${pr.recs.length} empréstimo(s) desde ${fmtDate(pr.recs[0].criadoEm)} · ${motivo}</div></div>
      <div class="memo-seal">${pr.pagador ? `${ico('check')}PAGADOR` : `${ico('ban')}NÃO PAGADOR`}</div>
    </div>
    <div class="memo-stats">
      <div><b>${pr.pagas}</b><span>parcelas pagas</span></div>
      <div><b class="${pr.atrasadas ? 't-bad' : ''}">${pr.atrasadas}</b><span>em atraso</span></div>
      <div><b>${pr.pagasComAtraso}</b><span>pagas com atraso</span></div>
      <div><b>${pr.quitados}</b><span>quitados</span></div>
    </div>
    <div class="memo-list">${pr.recs.map(r => `<a href="#/cliente/${r.id}">Contrato Nº ${contractNo(r)} · ${fmtDate(r.criadoEm)} · ${r.loan.qtd}× ${brl(r.loan.valorParcela)} ${blocked(r) ? '<span class="badge b-dark plain">Lista negra</span>' : LOAN_BADGE[loanInfo(r).status]}</a>`).join('')}</div>
  </div>`;
}
function allInstallments() {
  const out = [];
  db.clients.forEach(c => c.loan.itens.forEach(it => out.push({ c, it, st: instStatus(it) })));
  return out;
}
/* Monta a mensagem a partir do modelo das Configurações */
function fillMsg(tpl, c, it) {
  const v = {
    nome: c.nome.trim().split(/\s+/)[0], nome_completo: c.nome, valor: brl(it.valor), parcela: `${it.n}/${c.loan.qtd}`,
    vencimento: fmtDate(it.venc), dias_atraso: String(Math.max(0, daysBetween(it.venc, todayISO()))), empresa: db.settings.empresa,
    emprestimo: brl(c.loan.valor ?? db.settings.valorEmprestimo), total: brl(c.loan.total ?? 0),
    restante: brl(c.loan.itens ? c.loan.itens.filter(i => !i.pago).reduce((t, i) => t + i.valor, 0) : 0),
  };
  return String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
}
const msgFor = (c, it) => fillMsg(instStatus(it) === 'atrasada' ? db.settings.cobranca.msgAtraso : db.settings.cobranca.msgHoje, c, it);
const waNumber = tel => { const t = digits(tel); return t ? (t.length <= 11 ? '55' + t : t) : null; };
const waTo = (tel, msg) => { const n = waNumber(tel); return n ? `https://wa.me/${n}?text=${encodeURIComponent(msg)}` : null; };
const waLink = (c, it) => waTo(c.telefone, msgFor(c, it));

/* Quem já foi cobrado hoje (fica salvo neste aparelho) */
const SENT_KEY = 'ar.cobrados';
function sentToday() {
  try { const o = JSON.parse(LS.getItem(SENT_KEY) || '{}'); if (o.dia === todayISO() && Array.isArray(o.ids)) return o; } catch (e) { /* ignora */ }
  return { dia: todayISO(), ids: [] };
}
const keyOf = (c, it) => `${c.id}:${it.n}`;
const wasSent = (c, it) => sentToday().ids.includes(keyOf(c, it));
function markSent(c, it) { const o = sentToday(); if (!o.ids.includes(keyOf(c, it))) o.ids.push(keyOf(c, it)); LS.setItem(SENT_KEY, JSON.stringify(o)); }
/* Lista de cobrança do dia: vencem hoje + atrasadas (fora da lista negra) */
function chargeList() {
  const ord = { hoje: 0, atrasada: 1 };
  return allInstallments().filter(x => !x.it.pago && (x.st === 'hoje' || x.st === 'atrasada') && !blocked(x.c))
    .sort((a, b) => ord[a.st] - ord[b.st] || a.it.venc.localeCompare(b.it.venc) || a.c.nome.localeCompare(b.c.nome));
}
function summaryMsg(list) {
  const hoje = list.filter(x => x.st === 'hoje'), atr = list.filter(x => x.st === 'atrasada');
  const sum = a => brl(a.reduce((t, x) => t + x.it.valor, 0));
  const linhas = a => a.map(x => `• ${x.c.nome} — ${brl(x.it.valor)} (${x.it.n}/${x.c.loan.qtd})`).join('\n');
  return `📋 *Cobranças de ${fmtDate(todayISO())}* — ${db.settings.empresa}\n\n` +
    `*Vencem hoje:* ${hoje.length} · ${sum(hoje)}\n${linhas(hoje) || '—'}\n\n` +
    `*Atrasadas:* ${atr.length} · ${sum(atr)}\n${linhas(atr) || '—'}\n\n*Total a cobrar:* ${sum(list)}`;
}
function openChargePanel(auto = false) {
  const list = chargeList();
  const root = $('#modal-root');
  const row = x => {
    const wa = waLink(x.c, x.it), sent = wasSent(x.c, x.it);
    const quando = x.st === 'hoje' ? 'vence hoje' : `${daysBetween(x.it.venc, todayISO())} dia(s) de atraso`;
    return `<div class="ch-row ${sent ? 'sent' : ''}" data-k="${keyOf(x.c, x.it)}">
      <div class="avatar">${esc(initials(x.c.nome))}</div>
      <div class="grow"><b>${esc(x.c.nome)}</b><span>Parcela ${x.it.n}/${x.c.loan.qtd} · ${brl(x.it.valor)} · <em class="${x.st === 'atrasada' ? 't-bad' : ''}">${quando}</em></span>
        <p class="ch-msg">${esc(msgFor(x.c, x.it))}</p></div>
      ${wa ? `<a class="btn sm ${sent ? '' : 'wa-solid'}" target="_blank" rel="noopener" href="${wa}" data-send="${keyOf(x.c, x.it)}">${ico(sent ? 'check' : 'whats')}${sent ? 'Enviado' : 'Enviar'}</a>` : '<span class="muted" style="font-size:12px">Sem WhatsApp</span>'}
    </div>`;
  };
  const count = () => list.filter(x => wasSent(x.c, x.it)).length;
  const meu = waTo(db.settings.meuWhats, summaryMsg(list));
  root.innerHTML = `<div class="modal-bg"><div class="modal wide">
    <header><div class="ch-bell">${ico('bell')}</div><h3>${auto ? 'Hora da cobrança!' : 'Cobrar pelo WhatsApp'}</h3>
      <p>${list.length ? `${list.length} parcela(s) para cobrar hoje. Clique em <b>Enviar</b>: o WhatsApp abre com a mensagem pronta, é só apertar ➤.` : 'Nenhuma parcela para cobrar hoje. 🎉'}</p></header>
    ${list.length ? `<div class="ch-progress"><span id="ch-count">${count()} de ${list.length} enviadas</span><div class="progress"><i id="ch-bar" style="width:${(count() / list.length) * 100}%"></i></div></div>` : ''}
    <div class="m-body ch-list">${list.map(row).join('')}</div>
    <footer>${meu ? `<a class="btn" target="_blank" rel="noopener" href="${meu}">${ico('whats')}Resumo no meu WhatsApp</a>` : (isAdmin() ? `<a class="btn ghost" href="#/config" data-close>${ico('gear')}Cadastrar meu WhatsApp</a>` : '')}
      <button type="button" class="btn primary" data-close>Fechar</button></footer></div></div>`;
  const close = () => { root.innerHTML = ''; render({ keepScroll: true }); };
  $$('[data-close]', root).forEach(b => b.addEventListener('click', close));
  $$('[data-send]', root).forEach(a => {
    a.addEventListener('click', () => {
      const x = list.find(y => keyOf(y.c, y.it) === a.dataset.send);
      markSent(x.c, x.it);
      a.closest('.ch-row').classList.add('sent'); a.classList.remove('wa-solid'); a.innerHTML = `${ico('check')}Enviado`;
      $('#ch-count').textContent = `${count()} de ${list.length} enviadas`; $('#ch-bar').style.width = `${(count() / list.length) * 100}%`;
      const next = $$('.ch-row:not(.sent) [data-send]', root)[0];
      if (next) next.closest('.ch-row').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  });
}
/* Agendador: no horário configurado (ou ao abrir depois dele), mostra a cobrança do dia uma vez por dia */
const AUTO_KEY = 'ar.autoDia';
function checkSchedule() {
  const cfg = db.settings.cobranca;
  if (!cfg?.ativo || !currentUser() || !$('.shell')) return;
  const [h, m] = String(cfg.hora || '10:00').split(':').map(Number);
  const now = new Date();
  if (now.getHours() * 60 + now.getMinutes() < h * 60 + m) return;
  if (LS.getItem(AUTO_KEY) === todayISO() || $('#modal-root').innerHTML) return;
  LS.setItem(AUTO_KEY, todayISO());
  const list = chargeList();
  if (!list.length) return;
  try {
    if ('Notification' in window && Notification.permission === 'granted') new Notification('Hora da cobrança!', { body: `${list.length} parcela(s) para cobrar hoje no ${db.settings.empresa}.` });
  } catch (e) { /* notificações indisponíveis */ }
  openChargePanel(true);
}
setInterval(checkSchedule, 30000);

/* ---------- UI: toast e modal ---------- */
function toast(msg, err = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (err ? ' err' : '');
  el.innerHTML = ico(err ? 'alert' : 'check') + `<span>${esc(msg)}</span>`;
  $('#toast-root').appendChild(el);
  setTimeout(() => { el.style.transition = 'opacity .3s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2800);
}
function modal({ title, text = '', body = '', confirm = 'Confirmar', danger = false, onConfirm }) {
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-bg"><form class="modal" novalidate>
    <header><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}</header>
    ${body ? `<div class="m-body">${body}</div>` : ''}
    <footer><button type="button" class="btn ghost" data-close>Cancelar</button>
    <button class="btn ${danger ? 'danger' : 'primary'}">${esc(confirm)}</button></footer></form></div>`;
  const close = () => { root.innerHTML = ''; };
  const form = $('form', root);
  $('[data-close]', root).onclick = close;
  $('.modal-bg', root).addEventListener('mousedown', e => { if (e.target.classList.contains('modal-bg')) close(); });
  form.onsubmit = async e => {
    e.preventDefault();
    const r = await onConfirm?.(form);
    if (r !== false) close();
  };
  setTimeout(() => $('input', form)?.focus(), 50);
}

/* ---------- Roteamento ---------- */
const go = h => { location.hash = h; };
window.addEventListener('hashchange', () => { render(); syncAndRender(); });

function render(opts = {}) {
  const app = $('#app');
  if (!api.hasUsers()) return viewSetup(app);
  const user = currentUser();
  if (!user) return viewLogin(app);

  const [route = 'dashboard', arg] = location.hash.replace(/^#\/?/, '').split('/');
  const views = {
    dashboard: viewDashboard, faturamento: viewFaturamento, historico: viewHistorico, clientes: viewClientes, novo: viewForm, editar: viewForm, cliente: viewCliente,
    cobranca: viewCobranca, atrasados: viewAtrasados, listanegra: viewListaNegra, emprestimos: viewEmprestimos, usuarios: viewUsuarios, config: viewConfig,
  };
  let view = views[route] || viewDashboard;
  if (route === 'config' && !isAdmin()) view = viewDashboard;
  const v = view(arg, route);
  shell(app, user, route, v);
  v.mount?.();
  if (!opts.keepScroll) window.scrollTo(0, 0);
  setTimeout(checkSchedule, 600);
}

let caixaModo = LS.getItem('ar.caixa') || 'total';
let caixaOculto = LS.getItem('ar.oculto') === '1';
function shell(app, user, route, v) {
  const all = allInstallments();
  const t = todayISO();
  const nCob = all.filter(x => !x.it.pago && x.it.venc === t).length;
  const nAtr = all.filter(x => x.st === 'atrasada').length;
  const nNeg = db.clients.filter(blocked).length;
  const cnt = (n, cls) => (n ? `<span class="badge ${cls} plain">${n}</span>` : '');
  const nav = (r, icon, label, extra = '') => {
    const active = r === route || (r === 'clientes' && ['cliente', 'editar'].includes(route));
    return `<a href="#/${r}" class="${active ? 'active' : ''}">${ico(icon)}<span>${label}</span>${extra}</a>`;
  };
  const cx = caixa(caixaModo);
  app.innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      ${brandHTML()}
      <nav class="nav">
        <div class="nav-label">Menu</div>
        ${nav('dashboard', 'dash', 'Dashboard')}
        ${nav('faturamento', 'chart', 'Faturamento')}
        ${nav('emprestimos', 'coins', 'Empréstimos')}
        ${nav('historico', 'history', 'Histórico')}
        <div class="nav-label">Clientes</div>
        ${nav('novo', 'userplus', 'Adicionar cliente')}
        ${nav('clientes', 'users', 'Lista de clientes')}
        ${nav('listanegra', 'ban', 'Lista negra', cnt(nNeg, 'b-dark'))}
        <div class="nav-label">Cobrança</div>
        ${nav('cobranca', 'bell', 'Cobrança', cnt(nCob, 'b-info'))}
        ${nav('atrasados', 'alert', 'Atrasados', cnt(nAtr, 'b-bad'))}
        <div class="nav-label">Administração</div>
        ${nav('usuarios', 'shield', isAdmin() ? 'Usuários' : 'Minha conta')}
        ${isAdmin() ? nav('config', 'gear', 'Configurações') : ''}
      </nav>
      <div class="sidebar-foot">
        <div class="me">
          <div class="avatar">${esc(initials(user.nome))}</div>
          <div class="who"><b>${esc(user.nome)}</b><span>${user.papel === 'admin' ? 'Administrador' : 'Funcionário'}</span></div>
          <button class="btn ghost icon-btn" id="logout" title="Sair">${ico('logout')}</button>
        </div>
        <div class="sync ${ONLINE() ? 'on' : ''}">${ONLINE() ? 'Sincronizado online' : 'Salvo só neste navegador'}</div>
      </div>
    </aside>
    <div class="overlay" id="overlay"></div>
    <main class="main">
      <header class="topbar">
        <button class="btn icon-btn menu-btn" id="menu" aria-label="Menu">${ico('menu')}</button>
        <div class="caixa">
          <div class="cx-top"><span>Valor em caixa</span>
            <button class="cx-mode" id="cx-mode" title="Alternar">${caixaModo === 'capital' ? 'Só capital' : 'Capital + juros'}</button></div>
          <div class="cx-val"><b class="${cx < 0 ? 'neg' : ''}">${caixaOculto ? 'R$ ••••••' : brl(cx)}</b>
            <button class="btn ghost icon-btn" id="cx-eye" title="${caixaOculto ? 'Mostrar' : 'Ocultar'} valor">${ico(caixaOculto ? 'eyeoff' : 'eye')}</button></div>
        </div>
        <div class="actions">${v.actions || ''}${isAdmin() ? `<a class="btn icon-btn ${route === 'config' ? 'primary' : ''}" href="#/config" title="Configurações">${ico('gear')}</a>` : ''}</div>
      </header>
      <div class="page-head"><h1>${esc(v.title)}</h1>${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}</div>
      <section class="content">${v.html}</section>
    </main>
  </div>`;
  const sh = $('.shell');
  $('#menu').onclick = () => sh.classList.toggle('open');
  $('#overlay').onclick = () => sh.classList.remove('open');
  $('#cx-mode').onclick = () => { caixaModo = caixaModo === 'capital' ? 'total' : 'capital'; LS.setItem('ar.caixa', caixaModo); render({ keepScroll: true }); };
  $('#cx-eye').onclick = () => { caixaOculto = !caixaOculto; LS.setItem('ar.oculto', caixaOculto ? '1' : '0'); render({ keepScroll: true }); };
  $('#logout').onclick = async () => {
    await api.logout();
    // Trocar o endereço já redesenha a tela (evento hashchange); desenhar duas vezes apagaria o que for digitado.
    if (location.hash && location.hash !== '#/') go('#/'); else render();
  };
}
const LOGO_SVG = `<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><defs>
  <linearGradient id="lg-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1a3d"/><stop offset="1" stop-color="#071026"/></linearGradient>
  <linearGradient id="lg-au" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#00d4ff"/><stop offset=".5" stop-color="#2b8cff"/><stop offset="1" stop-color="#b5ff2e"/></linearGradient></defs>
  <rect width="48" height="48" rx="13" fill="url(#lg-bg)"/>
  <g fill="none" stroke="url(#lg-au)" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
  <path d="M9.5 34 17.5 14l8 20M12.6 26.5h9.8"/><path d="M28.5 34V14h5.6a5.6 5.6 0 0 1 0 11.2h-5.6M33.6 25.2 39 34"/></g></svg>`;
/* Monograma grande (só traço) usado como marca d'água na tela de login */
const MONO_SVG = `<svg class="mono" viewBox="0 0 48 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">
  <path d="M9.5 34 17.5 14l8 20M12.6 26.5h9.8"/><path d="M28.5 34V14h5.6a5.6 5.6 0 0 1 0 11.2h-5.6M33.6 25.2 39 34"/></g></svg>`;
const brandHTML = () => `<div class="brand"><div class="brand-mark">${LOGO_SVG}</div><div class="brand-name">${esc(db.settings.empresa)}<small>Gestão de crédito</small></div></div>`;

/* ---------- Telas de acesso ---------- */
function authArt() {
  const s = db.settings;
  const totals = s.planos.map(p => `<div class="auth-stat"><b>${p.qtd}× ${brl(p.valorParcela)}</b><span>${esc(p.nome)}</span></div>`).join('');
  return `<div class="auth-art">
    <div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div>${MONO_SVG}
    ${brandHTML()}
    <div>
      <h1>Crédito com <em>clareza</em>, cobrança com elegância.</h1>
      <p>Cadastre clientes, acompanhe cada parcela e veja o resultado da sua operação em tempo real, tudo em um só lugar.</p>
    </div>
    <div class="auth-stats"><div class="auth-stat"><b>${brl(s.valorEmprestimo)}</b><span>Valor por empréstimo</span></div>${totals}</div>
  </div>`;
}
function viewSetup(app) {
  app.innerHTML = `<div class="auth">${authArt()}
    <div class="auth-form"><form class="auth-card rise" id="f" novalidate>
      <span class="badge b-gold">Primeiro acesso</span>
      <h2>Crie o administrador</h2>
      <p class="lead">Esta conta poderá cadastrar funcionários e alterar as configurações do sistema.</p>
      <div class="field"><label>Nome completo</label><input name="nome" required autocomplete="name"></div>
      <div class="field"><label>Usuário</label><input name="usuario" required autocomplete="username" placeholder="ex.: admin"></div>
      <div class="field"><label>Senha</label><input name="senha" type="password" required autocomplete="new-password" placeholder="mínimo 6 caracteres"></div>
      <div class="field"><label>Confirmar senha</label><input name="senha2" type="password" required autocomplete="new-password"></div>
      <button class="btn primary">Criar conta e entrar</button>
      <label class="btn" style="cursor:pointer;justify-content:center">${ico('upload')}Já tenho um backup: importar<input type="file" id="imp0" accept="application/json,.json" hidden></label>
      <div class="auth-foot">${ONLINE() ? 'Os dados ficam salvos com segurança no banco de dados online.' : 'Os dados ficam salvos neste navegador.'}</div>
    </form></div></div>`;
  $('#imp0').onchange = async e => {
    const file = e.target.files[0]; if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.settings || !Array.isArray(data.users) || !Array.isArray(data.clients)) throw new Error();
      if (!data.users.some(u => u.hash && u.salt)) throw new Error('sem-senha');
      await api.importData(data);
      render(); toast(`Backup importado: ${data.clients.length} cliente(s). Entre com seu usuário e senha de sempre.`);
    } catch (err) { toast(err.message === 'sem-senha' ? 'Este backup não tem os usuários. Crie o administrador e importe em Configurações.' : 'Arquivo de backup inválido.', true); }
    e.target.value = '';
  };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    if (!f.nome.trim()) return toast('Preencha o nome.', true);
    if (!validUser(cleanUser(f.usuario))) return toast('Usuário: 3 a 30 letras, números, ponto, hífen ou _ (sem espaços).', true);
    if (f.senha.length < 6) return toast('A senha precisa ter ao menos 6 caracteres.', true);
    if (f.senha !== f.senha2) return toast('As senhas não conferem.', true);
    const btn = $('#f button'); btn.disabled = true;
    let u;
    try { u = await api.setupAdmin(f); } catch (err) { btn.disabled = false; return toast(friendly(err), true); }
    go('#/dashboard'); render();
    toast(`Bem-vindo(a), ${u.nome.split(' ')[0]}!`);
  };
}
function viewLogin(app) {
  app.innerHTML = `<div class="auth">${authArt()}
    <div class="auth-form"><form class="auth-card rise" id="f" novalidate>
      <span class="badge b-gold">Área restrita</span>
      <h2>Bem-vindo de volta</h2>
      <p class="lead">Entre com seu usuário e senha para continuar.</p>
      <div class="field"><label>Usuário</label><input name="usuario" required autocomplete="username"></div>
      <div class="field"><label>Senha</label><input name="senha" type="password" required autocomplete="current-password"></div>
      <button class="btn primary">Entrar</button>
      <div class="auth-foot">Esqueceu a senha? Peça ao administrador para redefini-la.</div>
    </form></div></div>`;
  $('#f').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const btn = $('#f button'); btn.disabled = true;
    try { await api.login(f.usuario, f.senha); } catch (err) { btn.disabled = false; return toast(friendly(err), true); }
    if (!location.hash || location.hash === '#/') go('#/dashboard');
    render();
  };
  setTimeout(() => $('input[name=usuario]')?.focus(), 50);
}

/* ---------- Dashboard ---------- */
function viewDashboard() {
  const C = db.clients;
  const all = allInstallments();
  const emprestado = C.reduce((s, c) => s + c.loan.valor, 0);
  const totalContratos = C.reduce((s, c) => s + c.loan.total, 0);
  const recebido = all.filter(x => x.it.pago).reduce((s, x) => s + x.it.valor, 0);
  const atraso = all.filter(x => x.st === 'atrasada');
  const atrasoV = atraso.reduce((s, x) => s + x.it.valor, 0);
  const jurosPrev = totalContratos - emprestado;
  const ativos = C.filter(c => loanInfo(c).status !== 'quitado').length;
  const t = todayISO();
  const prox = all.filter(x => !x.it.pago && x.it.venc >= t && daysBetween(t, x.it.venc) <= 7).sort((a, b) => a.it.venc.localeCompare(b.it.venc));

  const kpi = (icon, label, value, foot, cls = '') => `<div class="card kpi rise ${cls}"><div class="k-label"><span class="k-ico">${ico(icon)}</span>${label}</div><div class="k-value">${value}</div><div class="k-foot">${foot}</div></div>`;

  // Gráfico: últimos 6 meses (previsto x recebido)
  const now = new Date();
  const months = Array.from({ length: 6 }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1); return { key: `${d.getFullYear()}-${pad(d.getMonth() + 1)}`, label: MONTHS[d.getMonth()] }; });
  months.forEach(m => {
    m.prev = all.filter(x => x.it.venc.startsWith(m.key)).reduce((s, x) => s + x.it.valor, 0);
    m.rec = all.filter(x => x.it.pago && x.it.pagoEm?.startsWith(m.key)).reduce((s, x) => s + x.it.valor, 0);
  });
  const max = Math.max(50, ...months.map(m => Math.max(m.prev, m.rec)));
  const W = 560, H = 220, pl = 46, pb = 28, cw = (W - pl) / months.length, bw = 16;
  const y = v => H - pb - (v / max) * (H - pb - 14);
  let grid = '';
  for (let i = 0; i <= 4; i++) {
    const v = (max / 4) * i, yy = y(v);
    grid += `<line x1="${pl}" x2="${W}" y1="${yy}" y2="${yy}" stroke="#eaf0fa"/><text x="${pl - 8}" y="${yy + 4}" text-anchor="end" font-size="10.5" fill="#8792a8">${Math.round(v)}</text>`;
  }
  const bars = months.map((m, i) => {
    const cx = pl + cw * i + cw / 2;
    return `<rect x="${cx - bw - 2}" y="${y(m.prev)}" width="${bw}" height="${H - pb - y(m.prev)}" rx="5" fill="#d6e4ff"><title>Previsto: ${brl(m.prev)}</title></rect>
      <rect x="${cx + 2}" y="${y(m.rec)}" width="${bw}" height="${H - pb - y(m.rec)}" rx="5" fill="url(#gold)"><title>Recebido: ${brl(m.rec)}</title></rect>
      <text x="${cx}" y="${H - 8}" text-anchor="middle" font-size="11.5" fill="#475572">${m.label}</text>`;
  }).join('');
  const chart = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Previsto e recebido por mês"><defs><linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3f01f"/><stop offset="1" stop-color="#4a9a00"/></linearGradient></defs>${grid}${bars}</svg>`;

  // Donut de parcelas
  const cnt = { paga: 0, pendente: 0, atrasada: 0 };
  all.forEach(x => { cnt[x.st === 'hoje' ? 'pendente' : x.st]++; });
  const tot = all.length || 1;
  const seg = [['paga', '#7ccf00', 'Pagas'], ['pendente', '#0a5cff', 'A vencer'], ['atrasada', '#c0443b', 'Atrasadas']];
  let off = 0;
  const R = 52, CIRC = 2 * Math.PI * R;
  const arcs = seg.map(([k, color]) => {
    const len = (cnt[k] / tot) * CIRC;
    const s = `<circle r="${R}" cx="75" cy="75" fill="none" stroke="${color}" stroke-width="16" stroke-dasharray="${len} ${CIRC - len}" stroke-dashoffset="${-off}" transform="rotate(-90 75 75)"/>`;
    off += len; return all.length ? s : '';
  }).join('');
  const donut = `<svg viewBox="0 0 150 150"><circle r="${R}" cx="75" cy="75" fill="none" stroke="#edf2fa" stroke-width="16"/>${arcs}
    <text x="75" y="72" text-anchor="middle" font-family="Sora, sans-serif" font-size="26" font-weight="600" fill="#0b1430">${all.length}</text>
    <text x="75" y="92" text-anchor="middle" font-size="10.5" fill="#8792a8">parcelas</text></svg>`;

  // Ranking de funcionários
  const byEmp = {};
  C.forEach(c => { const k = c.cadastradoPorNome; byEmp[k] = byEmp[k] || { n: 0, v: 0 }; byEmp[k].n++; byEmp[k].v += c.loan.valor; });
  const ranking = Object.entries(byEmp).sort((a, b) => b[1].n - a[1].n).slice(0, 5);

  const jurosAReceber = all.filter(x => !x.it.pago).reduce((s, x) => s + jurParcela(x.c), 0);
  const jurosAtrasados = atraso.reduce((s, x) => s + jurParcela(x.c), 0);
  const ativosL = C.filter(c => loanInfo(c).status !== 'quitado');
  const nNeg = ativosL.filter(blocked).length;
  const nAtr = ativosL.filter(c => !blocked(c) && loanInfo(c).status === 'atraso').length;
  const nDia = ativosL.length - nNeg - nAtr;
  const pc = n => (ativosL.length ? Math.round((n / ativosL.length) * 100) : 0);
  const saude = !ativosL.length ? ['sem dados ainda', ''] : pc(nDia) >= 90 ? ['ótima', 'ok'] : pc(nDia) >= 75 ? ['boa', 'ok'] : pc(nDia) >= 50 ? ['em atenção', 'warn'] : ['crítica', 'bad'];
  const html = `
  <div class="grid g-kpi g-3">
    ${kpi('wallet', 'Investimento', brl(emprestado), `${C.length} contrato(s) · ${ativos} ativo(s)`, 'feature')}
    ${kpi('clock', 'Total a receber', brl(totalContratos - recebido), `de ${brl(totalContratos)} contratados`)}
    ${kpi('coins', 'Somente juros', brl(jurosAReceber), `de ${brl(jurosPrev)} em juros`)}
    ${kpi('trend', 'Recebido', brl(recebido), `${totalContratos ? Math.round((recebido / totalContratos) * 100) : 0}% do total contratado`)}
    ${kpi('alert', 'Em atraso', brl(atrasoV), `${atraso.length} parcela(s) vencida(s)`)}
    ${kpi('ban', 'Juros atrasados', brl(jurosAtrasados), 'Parte de juros das parcelas vencidas')}
  </div>
  <div class="card card-pad mt rise health">
    <div class="h-title">A saúde do seu negócio está <b class="t-${saude[1]}">${saude[0]}</b></div>
    <div class="h-bar"><i class="ok" style="width:${pc(nDia)}%"></i><i class="bad" style="width:${pc(nAtr)}%"></i><i class="dark" style="width:${pc(nNeg)}%"></i></div>
    <div class="h-legend"><span><i class="ok"></i>Em dia <b>${pc(nDia)}%</b></span><span><i class="bad"></i>Atrasados <b>${pc(nAtr)}%</b></span><span><i class="dark"></i>Lista negra <b>${pc(nNeg)}%</b></span><span class="muted">${ativosL.length} contrato(s) ativo(s)</span></div>
  </div>
  <div class="grid g-2 mt">
    <div class="card rise"><div class="card-head"><div><h3>Fluxo de recebimentos</h3><div class="muted">Últimos 6 meses</div></div>
      <div class="legend"><span><i style="background:#d6e4ff"></i>Previsto</span><span><i style="background:#4a9a00"></i>Recebido</span></div></div>
      <div class="chart">${chart}</div></div>
    <div class="card rise"><div class="card-head"><div><h3>Situação das parcelas</h3><div class="muted">Todos os contratos</div></div></div>
      <div class="donut-wrap">${donut}<div class="donut-list">${seg.map(([k, c, l]) => `<div><span><i style="background:${c}"></i>${l}</span><b>${cnt[k]}</b></div>`).join('')}</div></div></div>
  </div>
  <div class="grid g-2 mt">
    <div class="card rise"><div class="card-head"><div><h3>Próximos vencimentos</h3><div class="muted">Próximos 7 dias</div></div><a class="btn sm" href="#/cobranca">Ver cobrança</a></div>
      <div class="list" style="margin-top:10px">${prox.length ? prox.slice(0, 6).map(x => `
        <a class="list-item" href="#/cliente/${x.c.id}"><div class="avatar">${esc(initials(x.c.nome))}</div>
        <div class="grow"><b>${esc(x.c.nome)}</b><span>Parcela ${x.it.n}/${x.c.loan.qtd} · ${fmtDate(x.it.venc)}</span></div>
        ${ST_BADGE[x.st]}<b style="min-width:80px;text-align:right">${brl(x.it.valor)}</b></a>`).join('') : emptyHTML('clock', 'Nada vencendo nos próximos dias', 'Os vencimentos aparecerão aqui.')}</div></div>
    <div class="card rise"><div class="card-head"><div><h3>Cadastros por funcionário</h3><div class="muted">Quem mais cadastrou clientes</div></div></div>
      <div class="list" style="margin-top:10px">${ranking.length ? ranking.map(([nome, r]) => `
        <div class="list-item"><div class="avatar">${esc(initials(nome))}</div><div class="grow"><b>${esc(nome)}</b><span>${brl(r.v)} emprestados</span></div><span class="badge b-gold plain">${r.n} cliente(s)</span></div>`).join('') : emptyHTML('users', 'Nenhum cadastro ainda', 'Cadastre o primeiro cliente.')}</div></div>
  </div>`;
  return {
    title: 'Dashboard', sub: `Visão geral da operação · ${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' })}`,
    actions: `<button class="btn wa-solid" id="cob-all">${ico('whats')}<span class="hide-sm">Cobrar hoje</span></button><a class="btn gold" href="#/novo">${ico('userplus')}<span class="hide-sm">Adicionar cliente</span></a>`, html,
    mount() { $('#cob-all').onclick = () => openChargePanel(false); },
  };
}
const emptyHTML = (icon, title, text) => `<div class="empty"><div class="e-ico">${ico(icon)}</div><b>${esc(title)}</b>${esc(text)}</div>`;

/* ---------- Clientes ---------- */
let prefillCPF = null;
let clientFilter = { q: '', st: 'todos' };
function viewClientes() {
  const rowsHTML = () => {
    const q = clientFilter.q.toLowerCase(), qd = digits(clientFilter.q);
    const list = db.clients
      .map(c => ({ c, i: loanInfo(c) }))
      .filter(({ c, i }) => (!q || c.nome.toLowerCase().includes(q) || (qd && digits(c.cpf).includes(qd))) && (clientFilter.st === 'todos' || i.status === clientFilter.st))
      .sort((a, b) => b.c.criadoEm.localeCompare(a.c.criadoEm));
    if (!list.length) return `<tr><td colspan="7">${emptyHTML('users', db.clients.length ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado', db.clients.length ? 'Tente outra busca ou filtro.' : 'Clique em "Nova ficha" para começar.')}</td></tr>`;
    return list.map(({ c, i }) => `<tr class="click" data-id="${c.id}">
      <td><div class="cell-user"><div class="avatar">${esc(initials(c.nome))}</div><div><b>${esc(c.nome)}</b><span>Nº ${contractNo(c)} · ${esc(c.cpf)}</span></div></div></td>
      <td class="hide-sm">${esc(c.loan.planoNome)}<div class="muted" style="font-size:12px">${c.loan.qtd}× ${brl(c.loan.valorParcela)}</div></td>
      <td class="num">${brl(c.loan.valor)}</td>
      <td><div class="prog-cell"><div class="progress"><i style="width:${i.pct}%"></i></div>${i.pagas}/${c.loan.qtd}</div></td>
      <td class="num hide-sm">${brl(i.saldo)}</td>
      <td>${blocked(c) ? '<span class="badge b-dark plain">Lista negra</span>' : LOAN_BADGE[i.status]}</td>
      <td class="hide-sm">${esc(c.cadastradoPorNome)}</td></tr>`).join('');
  };
  const counts = { todos: db.clients.length, 'em-dia': 0, atraso: 0, quitado: 0 };
  db.clients.forEach(c => counts[loanInfo(c).status]++);
  const tab = (k, l) => `<button data-st="${k}" class="${clientFilter.st === k ? 'active' : ''}">${l}<span class="count">${counts[k]}</span></button>`;
  return {
    title: 'Lista de clientes', sub: 'Fichas cadastrais e situação de cada contrato',
    actions: `<a class="btn gold" href="#/novo">${ico('userplus')}<span class="hide-sm">Adicionar cliente</span></a>`,
    html: `<div class="card rise">
      <div class="toolbar"><div class="search">${ico('search')}<input id="q" placeholder="Buscar por nome ou CPF…" value="${esc(clientFilter.q)}"></div>
      <div class="tabs" id="tabs">${tab('todos', 'Todos')}${tab('em-dia', 'Em dia')}${tab('atraso', 'Em atraso')}${tab('quitado', 'Quitados')}</div></div>
      <div class="table-wrap"><table><thead><tr><th>Cliente</th><th class="hide-sm">Plano</th><th class="num">Emprestado</th><th>Parcelas pagas</th><th class="num hide-sm">Saldo</th><th>Status</th><th class="hide-sm">Cadastrado por</th></tr></thead>
      <tbody id="rows">${rowsHTML()}</tbody></table></div></div>`,
    mount() {
      const bind = () => $$('#rows tr[data-id]').forEach(tr => { tr.onclick = () => go(`#/cliente/${tr.dataset.id}`); });
      bind();
      $('#q').oninput = e => { clientFilter.q = e.target.value; $('#rows').innerHTML = rowsHTML(); bind(); };
      $$('#tabs button').forEach(b => { b.onclick = () => { clientFilter.st = b.dataset.st; $$('#tabs button').forEach(x => x.classList.toggle('active', x === b)); $('#rows').innerHTML = rowsHTML(); bind(); }; });
    },
  };
}

/* ---------- Ficha cadastral (novo / editar) ---------- */
function viewForm(id, route) {
  const editing = route === 'editar';
  const c = editing ? db.clients.find(x => x.id === id) : null;
  if (editing && !c) return notFound();
  const s = db.settings;
  const user = currentUser();
  const firstDefault = toISO(nextAllowed(addPeriod(new Date(), s.periodicidade, 1), s.diasCobranca));
  const diasChips = (sel, name = 'dia') => `<div class="days">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="day"><input type="checkbox" name="${name}" value="${d}" ${sel.includes(d) ? 'checked' : ''}><span>${DIAS[d]}</span></label>`).join('')}</div>`;
  const v = k => esc(c?.[k] ?? '');
  const planCards = s.planos.map((p, i) => {
    const total = p.qtd * p.valorParcela;
    return `<label class="plan ${i === 0 ? 'selected' : ''}"><input type="radio" name="plano" value="${p.id}" ${i === 0 ? 'checked' : ''}>
      <div class="p-top"><span class="p-name">${esc(p.nome)}</span><span class="p-check"></span></div>
      <div class="p-price">${p.qtd}× ${brl(p.valorParcela)}</div>
      <div class="p-meta"><span>Total ${brl(total)}</span><span>Juros ${brl(total - s.valorEmprestimo)}</span></div></label>`;
  }).join('');

  const loanSection = editing
    ? `<div class="notice">${ico('alert')}<div>As condições do empréstimo (${esc(c.loan.planoNome)} · ${c.loan.qtd}× ${brl(c.loan.valorParcela)}) não podem ser alteradas após o cadastro, para preservar o histórico de parcelas.</div></div>`
    : `<div class="form-grid">
        <div class="field c-4"><label>Valor emprestado</label><input value="${brl(s.valorEmprestimo)}" readonly></div>
        <div class="field c-4"><label>Primeiro vencimento <span class="req">*</span></label><input type="date" name="venc" value="${firstDefault}" required></div>
        <div class="field c-4"><label>Periodicidade</label><select name="periodicidade">${Object.entries(PERIODOS).map(([k, l]) => `<option value="${k}" ${k === s.periodicidade ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
        <div class="field c-12"><label>Dias de cobrança</label>${diasChips(s.diasCobranca)}<span class="hint">Os vencimentos só caem nos dias marcados.</span></div>
        <div class="field c-12"><label>Forma de pagamento <span class="req">*</span></label><div class="plans">${planCards}</div></div>
      </div>`;

  return {
    title: editing ? 'Editar ficha' : 'Adicionar cliente',
    sub: editing ? c.nome : 'Cadastro de cliente e contratação do empréstimo',
    actions: `<a class="btn ghost" href="${editing ? `#/cliente/${c.id}` : '#/clientes'}">${ico('back')}Voltar</a>`,
    html: `<form id="f" class="form-layout" novalidate>
      <div class="grid">
        <div class="card card-pad rise">
          <div class="section-title"><span class="n">1</span><div><h3>Dados pessoais</h3><p>Identificação do cliente</p></div></div>
          <div class="form-grid">
            <div class="field c-8"><label>Nome completo <span class="req">*</span></label><input name="nome" value="${v('nome')}" required autocomplete="off"></div>
            <div class="field c-4"><label>CPF <span class="req">*</span></label><input name="cpf" value="${v('cpf')}" inputmode="numeric" placeholder="000.000.000-00" required><span class="hint" id="cpf-hint"></span></div>
            <div class="field c-6"><label>Telefone / WhatsApp</label><input name="telefone" value="${v('telefone')}" inputmode="tel" placeholder="(00) 00000-0000"><span class="hint">Usado na cobrança pelo WhatsApp</span></div>
            <div class="field c-6"><label>Data de nascimento</label><input type="date" name="nascimento" value="${v('nascimento')}"></div>
            <div class="c-12" id="cpf-mem"></div>
          </div>
        </div>
        <div class="card card-pad rise">
          <div class="section-title"><span class="n">2</span><div><h3>Endereço <span class="opt">opcional</span></h3><p>Digite o CEP para preencher automaticamente</p></div></div>
          <div class="form-grid">
            <div class="field c-3"><label>CEP</label><input name="cep" value="${v('cep')}" inputmode="numeric" placeholder="00000-000"><span class="hint" id="cep-hint"></span></div>
            <div class="field c-6"><label>Rua / Logradouro</label><input name="rua" value="${v('rua')}"></div>
            <div class="field c-3"><label>Número</label><input name="numero" value="${v('numero')}"></div>
            <div class="field c-3"><label>Complemento</label><input name="complemento" value="${v('complemento')}"></div>
            <div class="field c-3"><label>Bairro</label><input name="bairro" value="${v('bairro')}"></div>
            <div class="field c-4"><label>Cidade</label><input name="cidade" value="${v('cidade')}"></div>
            <div class="field c-2"><label>UF</label><input name="uf" value="${v('uf')}" maxlength="2" style="text-transform:uppercase"></div>
          </div>
        </div>
        <div class="card card-pad rise">
          <div class="section-title"><span class="n">3</span><div><h3>Empréstimo</h3><p>Valor fixo e forma de pagamento parcelada</p></div></div>
          ${loanSection}
        </div>
      </div>
      <aside class="card card-pad summary rise">
        <div class="muted" style="font-size:12px;letter-spacing:.12em;text-transform:uppercase;font-weight:600">Resumo do contrato</div>
        <div class="s-total" id="sum-parcela">—</div>
        <div class="s-row"><span>Valor emprestado</span><b id="sum-valor">—</b></div>
        <div class="s-row"><span>Parcelas</span><b id="sum-qtd">—</b></div>
        <div class="s-row"><span>Total a pagar</span><b id="sum-total">—</b></div>
        <div class="s-row"><span>Juros</span><b id="sum-juros">—</b></div>
        <div class="s-row"><span>Dias de cobrança</span><b id="sum-dias">—</b></div>
        <div class="s-row"><span>Último vencimento</span><b id="sum-fim">—</b></div>
        <div class="s-row"><span>Funcionário</span><b>${esc(editing ? c.cadastradoPorNome : user.nome)}</b></div>
        <button class="btn primary" style="width:100%;justify-content:center;margin-top:16px;padding:13px">${ico('check')}${editing ? 'Salvar alterações' : 'Cadastrar cliente'}</button>
      </aside>
    </form>`,
    mount() {
      const f = $('#f');
      const el = n => f.elements[n];
      el('cpf').oninput = e => {
        e.target.value = maskCPF(e.target.value);
        const ok = digits(e.target.value).length < 11 || cpfValid(e.target.value);
        const full = digits(e.target.value).length === 11;
        const pr = ok && full ? cpfProfile(e.target.value, c?.id) : null;
        e.target.classList.toggle('invalid', !ok || !!pr?.neg);
        $('#cpf-hint').textContent = !ok ? 'CPF inválido' : pr?.neg ? '⚠ CPF na lista negra' : '';
        $('#cpf-hint').className = 'hint err';
        $('#cpf-mem').innerHTML = pr ? profileHTML(pr) : '';
        // Memória: preenche os campos vazios com os dados do último cadastro deste CPF
        if (pr && !editing) {
          ['nome', 'telefone', 'nascimento', 'cep', 'rua', 'numero', 'complemento', 'bairro', 'cidade', 'uf'].forEach(k => { if (!el(k).value && pr.ult[k]) el(k).value = pr.ult[k]; });
        }
      };
      if (!editing && prefillCPF) { el('cpf').value = prefillCPF; prefillCPF = null; }
      if (el('cpf').value) el('cpf').oninput({ target: el('cpf') });
      el('telefone').oninput = e => { e.target.value = maskPhone(e.target.value); };
      el('uf').oninput = e => { e.target.value = e.target.value.replace(/[^a-z]/gi, '').toUpperCase(); };
      el('cep').oninput = async e => {
        e.target.value = maskCEP(e.target.value);
        const cep = digits(e.target.value);
        if (cep.length !== 8) return;
        const hint = $('#cep-hint');
        hint.className = 'hint'; hint.textContent = 'Buscando…';
        try {
          const r = await (await fetch(`https://viacep.com.br/ws/${cep}/json/`)).json();
          if (r.erro) throw new Error();
          if (r.logradouro) el('rua').value = r.logradouro;
          if (r.bairro) el('bairro').value = r.bairro;
          el('cidade').value = r.localidade || ''; el('uf').value = r.uf || '';
          hint.textContent = 'Endereço encontrado ✓';
          el('numero').focus();
        } catch { hint.textContent = 'CEP não encontrado, preencha manualmente.'; }
      };

      const update = () => {
        const L = editing ? c.loan : null;
        let plano, venc, per;
        if (editing) { plano = { qtd: L.qtd, valorParcela: L.valorParcela }; }
        else {
          const pid = f.querySelector('input[name=plano]:checked')?.value;
          plano = s.planos.find(p => p.id === pid) || s.planos[0];
          venc = el('venc').value; per = el('periodicidade').value;
          $$('.plan', f).forEach(lb => lb.classList.toggle('selected', lb.querySelector('input').checked));
        }
        const total = plano.qtd * plano.valorParcela;
        const valor = editing ? L.valor : s.valorEmprestimo;
        $('#sum-parcela').innerHTML = `${plano.qtd}× ${brl(plano.valorParcela)}`;
        $('#sum-valor').textContent = brl(valor);
        $('#sum-qtd').textContent = `${plano.qtd} parcelas`;
        $('#sum-total').textContent = brl(total);
        $('#sum-juros').textContent = `${brl(total - valor)} (${Math.round(((total - valor) / valor) * 100)}%)`;
        const dias = editing ? null : $$('input[name=dia]:checked', f).map(i => +i.value);
        $('#sum-fim').textContent = editing ? fmtDate(L.itens[L.itens.length - 1].venc) : (venc && dias.length ? fmtDate(dueDates(venc, per, plano.qtd, dias).pop()) : '—');
        if ($('#sum-dias')) $('#sum-dias').textContent = editing ? diasTxt(L.dias || [0, 1, 2, 3, 4, 5, 6]) : (dias.length ? diasTxt(dias) : '—');
      };
      f.addEventListener('change', update);
      f.addEventListener('input', e => { if (e.target.name === 'venc') update(); });
      update();

      f.onsubmit = e => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(f));
        let firstBad = null;
        $$('input[required]', f).forEach(i => { const bad = !i.value.trim(); i.classList.toggle('invalid', bad); if (bad && !firstBad) firstBad = i; });
        if (firstBad) { firstBad.focus(); return toast('Preencha os campos obrigatórios.', true); }
        if (!cpfValid(d.cpf)) { el('cpf').classList.add('invalid'); el('cpf').focus(); return toast('CPF inválido.', true); }
        if (!editing && !$$('input[name=dia]:checked', f).length) return toast('Marque pelo menos um dia de cobrança.', true);
        const neg = db.clients.find(x => digits(x.cpf) === digits(d.cpf) && x.id !== c?.id && blocked(x));
        if (neg) return toast(`CPF na lista negra (${neg.nome}): ${neg.listaNegra.motivo}`, true);

        const dados = {
          nome: d.nome.trim(), cpf: maskCPF(d.cpf), telefone: d.telefone, nascimento: d.nascimento,
          cep: d.cep, rua: d.rua.trim(), numero: d.numero.trim(), complemento: d.complemento.trim(), bairro: d.bairro.trim(), cidade: d.cidade.trim(), uf: d.uf,
        };
        if (editing) {
          Object.assign(c, dados, { atualizadoEm: new Date().toISOString() });
          persist(api.saveClient(c), 'Ficha atualizada.'); go(`#/cliente/${c.id}`);
        } else {
          const plano = s.planos.find(p => p.id === d.plano) || s.planos[0];
          const novo = { id: uid(), contrato: nextContractNo(), ...dados, criadoEm: new Date().toISOString(), cadastradoPor: user.id, cadastradoPorNome: user.nome, loan: buildLoan(plano, d.venc, d.periodicidade, $$('input[name=dia]:checked', f).map(i => +i.value)) };
          db.clients.push(novo);
          persist(api.saveClient(novo), 'Cliente cadastrado com sucesso!'); go(`#/cliente/${novo.id}`);
        }
      };
    },
  };
}

/* ---------- Detalhe do cliente ---------- */
function notFound() {
  return { title: 'Não encontrado', html: `<div class="card">${emptyHTML('alert', 'Cliente não encontrado', 'Ele pode ter sido removido.')}</div>` };
}
function viewCliente(id) {
  const c = db.clients.find(x => x.id === id);
  if (!c) return notFound();
  const L = c.loan, i = loanInfo(c);
  const end = [c.rua && `${c.rua}, ${c.numero}`, c.complemento, c.bairro, c.cidade && `${c.cidade}${c.uf ? '/' + c.uf : ''}`, c.cep && `CEP ${c.cep}`].filter(Boolean).join(' · ');
  const rows = L.itens.map(it => {
    const st = instStatus(it), wa = !it.pago && st !== 'pendente' ? waLink(c, it) : null;
    const atraso = st === 'atrasada' ? `<div class="muted" style="font-size:12px">${daysBetween(it.venc, todayISO())} dia(s) de atraso</div>` : '';
    return `<tr><td><b>${it.n}</b><span class="muted">/${L.qtd}</span></td><td>${fmtDate(it.venc)}${atraso}</td><td class="num">${brl(it.valor)}</td><td>${ST_BADGE[st]}</td>
      <td class="hide-sm">${it.pago ? `${fmtDate(it.pagoEm)}<div class="muted" style="font-size:12px">por ${esc(it.pagoPor || '—')}</div>` : '—'}</td>
      <td><div class="row-actions">${wa ? `<a class="btn sm wa" target="_blank" rel="noopener" href="${wa}">${ico('whats')}Cobrar</a>` : ''}
      ${it.pago ? `<button class="btn sm ghost" data-undo="${it.n}" title="Desfazer pagamento">${ico('undo')}</button>` : `<button class="btn sm ok" data-pay="${it.n}">${ico('check')}Receber</button>`}</div></td></tr>`;
  }).join('');
  return {
    title: 'Ficha do cliente', sub: `Cadastrado em ${fmtDate(c.criadoEm)} por ${c.cadastradoPorNome}`,
    actions: `<a class="btn ghost" href="#/clientes">${ico('back')}Clientes</a>
      <button class="btn" onclick="window.print()">${ico('print')}<span class="hide-sm">Imprimir</span></button>
      ${blocked(c) ? '' : `<a class="btn gold" href="#/novo" id="reloan">${ico('plus')}<span class="hide-sm">Novo empréstimo</span></a>`}
      <a class="btn" href="#/editar/${c.id}">${ico('edit')}<span class="hide-sm">Editar</span></a>
      ${blocked(c) ? (isAdmin() ? `<button class="btn" id="unbl">${ico('ban')}<span class="hide-sm">Tirar da lista negra</span></button>` : '') : `<button class="btn danger" id="bl">${ico('ban')}<span class="hide-sm">Lista negra</span></button>`}
      ${isAdmin() ? `<button class="btn danger" id="del">${ico('trash')}</button>` : ''}`,
    html: `
    <div class="card card-pad rise">
      <div class="profile"><div class="avatar">${esc(initials(c.nome))}</div><div style="flex:1"><h2>${esc(c.nome)}</h2><div class="muted">Contrato Nº ${contractNo(c)} · ${esc(c.cpf)}${c.telefone ? ' · ' + esc(c.telefone) : ''}</div></div>${(() => { const pr = cpfProfile(c.cpf); return `<span class="seal ${pr.pagador ? 'good' : 'bad'}">${pr.pagador ? 'PAGADOR' : 'NÃO PAGADOR'}</span>`; })()}${blocked(c) ? '<span class="badge b-dark plain">Lista negra</span>' : ''}${LOAN_BADGE[i.status]}</div>
      ${blocked(c) ? `<div class="notice dark mt">${ico('ban')}<div><b>Na lista negra</b> desde ${fmtDate(c.listaNegra.em)} (por ${esc(c.listaNegra.por)}): ${esc(c.listaNegra.motivo)}</div></div>` : ''}
      <div class="kv" style="margin-top:22px;padding-top:20px;border-top:1px solid var(--line-2)">
        <div><span>Endereço</span><b>${esc(end || '—')}</b></div>
        <div><span>Nascimento</span><b>${fmtDate(c.nascimento)}</b></div>
        <div><span>Funcionário que cadastrou</span><b>${esc(c.cadastradoPorNome)}</b></div>
      </div>
    </div>
    <div class="grid g-kpi mt">
      <div class="card kpi feature rise"><div class="k-label"><span class="k-ico">${ico('wallet')}</span>Valor emprestado</div><div class="k-value">${brl(L.valor)}</div><div class="k-foot">${esc(L.planoNome)} · ${PERIODOS[L.periodicidade]}</div></div>
      <div class="card kpi rise"><div class="k-label"><span class="k-ico">${ico('coins')}</span>Valor da parcela</div><div class="k-value">${brl(L.valorParcela)}</div><div class="k-foot">${L.qtd} parcelas · total ${brl(L.total)}</div></div>
      <div class="card kpi rise"><div class="k-label"><span class="k-ico">${ico('trend')}</span>Recebido</div><div class="k-value">${brl(i.recebido)}</div><div class="k-foot"><div class="progress" style="margin-top:8px"><i style="width:${i.pct}%"></i></div></div></div>
      <div class="card kpi rise"><div class="k-label"><span class="k-ico">${ico('clock')}</span>Saldo devedor</div><div class="k-value">${brl(i.saldo)}</div><div class="k-foot">${i.atrasadas.length ? `<span style="color:var(--bad)">${brl(i.valorAtraso)} em atraso</span>` : 'Nenhuma parcela em atraso'}</div></div>
    </div>
    <div class="card mt rise"><div class="card-head"><div><h3>Parcelas</h3><div class="muted">${i.pagas} de ${L.qtd} pagas · juros do contrato ${brl(L.juros)}</div></div></div>
      <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Nº</th><th>Vencimento</th><th class="num">Valor</th><th>Status</th><th class="hide-sm">Pagamento</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>`,
    mount() {
      $$('[data-pay]').forEach(b => { b.onclick = () => payModal(c, +b.dataset.pay); });
      $$('[data-undo]').forEach(b => {
        b.onclick = () => modal({
          title: 'Desfazer pagamento?', text: `A parcela ${b.dataset.undo} voltará a ficar em aberto.`, confirm: 'Desfazer', danger: true,
          onConfirm() { const it = L.itens.find(x => x.n === +b.dataset.undo); Object.assign(it, { pago: false, pagoEm: null, pagoPor: null }); render({ keepScroll: true }); persist(api.saveClient(c), 'Pagamento desfeito.'); },
        });
      });
      $('#reloan') && ($('#reloan').onclick = () => { prefillCPF = c.cpf; });
      $('#bl') && ($('#bl').onclick = () => blacklistModal(c));
      $('#unbl') && ($('#unbl').onclick = () => unblacklist(c));
      $('#del') && ($('#del').onclick = () => modal({
        title: 'Excluir cliente?', text: `A ficha de ${c.nome} e todo o histórico de parcelas serão removidos. Essa ação não pode ser desfeita.`, confirm: 'Excluir', danger: true,
        onConfirm() { persist(api.removeClient(c.id), 'Cliente excluído.'); go('#/clientes'); },
      }));
    },
  };
}
function payModal(c, n) {
  const it = c.loan.itens.find(x => x.n === n);
  modal({
    title: 'Registrar pagamento', text: `${c.nome} · parcela ${n}/${c.loan.qtd} · ${brl(it.valor)}`, confirm: 'Confirmar recebimento',
    body: `<div class="field"><label>Data do pagamento</label><input type="date" name="data" value="${todayISO()}" max="${todayISO()}"></div>`,
    onConfirm(form) {
      const data = form.elements.data.value || todayISO();
      Object.assign(it, { pago: true, pagoEm: data, pagoPor: currentUser().nome });
      render({ keepScroll: true }); persist(api.saveClient(c), `Parcela ${n} recebida: ${brl(it.valor)}`);
    },
  });
}

/* ---------- Cobrança (cartões por dia) ---------- */
const COB_BADGE = {
  paga: '<span class="badge b-ok">Pago</span>', atrasada: '<span class="badge b-bad">Atrasado</span>',
  hoje: '<span class="badge b-info">Pendente</span>', pendente: '<span class="badge b-info">Pendente</span>',
};
function cobCard(x) {
  const { c, it, st } = x;
  const wa = !it.pago ? waLink(c, it) : null;
  const dias = st === 'atrasada' ? daysBetween(it.venc, todayISO()) : 0;
  return `<article class="cob-card ${st}">
    <div class="cc-head">${COB_BADGE[st]}${blocked(c) ? '<span class="badge b-dark plain">Lista negra</span>' : ''}${dias ? `<span class="cc-late">${dias} dia(s)</span>` : ''}
      <a class="cc-edit" href="#/editar/${c.id}" title="Editar ficha">${ico('edit')}</a></div>
    <a class="cc-name" href="#/cliente/${c.id}">${esc(c.nome)}</a>
    <div class="cc-sub">Contrato Nº ${contractNo(c)} · ${it.n}ª parcela de ${c.loan.qtd} · ${PERIODOS[c.loan.periodicidade]}</div>
    <a class="cc-link" href="#/cliente/${c.id}">Ver todas as parcelas</a>
    <dl class="cc-rows">
      <div><dt>${it.pago ? 'Pago em' : 'Deve ser pago em'}</dt><dd>${fmtDate(it.pago ? it.pagoEm : it.venc)}</dd></div>
      <div><dt>Valor investido</dt><dd>${brl(capParcela(c))}</dd></div>
      <div><dt>Juros a receber</dt><dd>${brl(jurParcela(c))}</dd></div>
      <div><dt>Funcionário</dt><dd>${esc(it.pago ? it.pagoPor || c.cadastradoPorNome : c.cadastradoPorNome)}</dd></div>
    </dl>
    <div class="cc-total"><span>Total da parcela</span><b>${brl(it.valor)}</b></div>
    <div class="cc-actions">${it.pago
      ? `<button class="btn sm ghost" data-undo="${c.id}:${it.n}">${ico('undo')}Desfazer</button>`
      : `${wa ? `<a class="btn sm wa" target="_blank" rel="noopener" href="${wa}" data-cobrar="${c.id}:${it.n}">${ico('whats')}${wasSent(c, it) ? 'Cobrado ✓' : 'Cobrar'}</a>` : ''}<button class="btn sm ok" data-pay="${c.id}:${it.n}">${ico('check')}Receber</button>`}</div>
  </article>`;
}
function bindCards(root = document) {
  $$('[data-cobrar]', root).forEach(a => { a.addEventListener('click', () => { const [cid, n] = a.dataset.cobrar.split(':'); const c = db.clients.find(x => x.id === cid); markSent(c, c.loan.itens.find(i => i.n === +n)); a.innerHTML = `${ico('whats')}Cobrado ✓`; }); });
  $$('[data-pay]', root).forEach(b => { b.onclick = () => { const [cid, n] = b.dataset.pay.split(':'); payModal(db.clients.find(c => c.id === cid), +n); }; });
  $$('[data-undo]', root).forEach(b => {
    b.onclick = () => {
      const [cid, n] = b.dataset.undo.split(':'); const c = db.clients.find(x => x.id === cid);
      modal({
        title: 'Desfazer pagamento?', text: `${c.nome} · parcela ${n} voltará a ficar em aberto.`, confirm: 'Desfazer', danger: true,
        onConfirm() { Object.assign(c.loan.itens.find(i => i.n === +n), { pago: false, pagoEm: null, pagoPor: null }); render({ keepScroll: true }); persist(api.saveClient(c), 'Pagamento desfeito.'); },
      });
    };
  });
}
let cob = { dia: null, tab: 'todos', atrasadas: true, q: '' };
function viewCobranca() {
  const t = todayISO();
  if (!cob.dia) cob.dia = t;
  const dia = cob.dia;
  const all = allInstallments();
  const doDia = all.filter(x => x.it.venc === dia);
  const atrasadas = cob.atrasadas ? all.filter(x => x.st === 'atrasada' && x.it.venc < dia) : [];
  const base = [...atrasadas, ...doDia];
  const sum = a => a.reduce((s, x) => s + x.it.valor, 0);
  const lists = { todos: base, pendentes: base.filter(x => !x.it.pago), pagos: base.filter(x => x.it.pago) };
  const shift = k => toISO(new Date(parseISO(dia).getTime() + k * 86400000));
  const cards = () => {
    const q = cob.q.toLowerCase();
    const list = lists[cob.tab].filter(x => !q || x.c.nome.toLowerCase().includes(q) || String(contractNo(x.c)) === q)
      .sort((a, b) => a.it.venc.localeCompare(b.it.venc) || a.c.nome.localeCompare(b.c.nome));
    return list.length ? list.map(cobCard).join('') : `<div class="card cc-empty">${emptyHTML('check', 'Nenhuma cobrança aqui', 'Escolha outro dia ou filtro.')}</div>`;
  };
  const dLabel = parseISO(dia).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  return {
    title: 'Cobrança', sub: `${dia === t ? 'Hoje · ' : ''}${dLabel}`,
    actions: `<button class="btn wa-solid" id="cob-all">${ico('whats')}<span class="hide-sm">Cobrar todos de hoje</span></button>`,
    html: `
    <div class="card rise cob-bar">
      <div class="cb-date">
        <button class="btn" data-shift="-1">${ico('left')}<span class="hide-sm">Dia anterior</span></button>
        <input type="date" id="cob-dia" value="${dia}">
        <button class="btn" data-shift="1"><span class="hide-sm">Próximo dia</span>${ico('right')}</button>
        ${dia !== t ? '<button class="btn primary" id="cob-hoje">Hoje</button>' : ''}
      </div>
      <div class="cb-sum"><div><span>A cobrar</span><b>${brl(sum(lists.pendentes))}</b></div><div><span>Recebido</span><b class="t-ok">${brl(sum(lists.pagos))}</b></div><div><span>Parcelas</span><b>${base.length}</b></div></div>
    </div>
    <div class="toolbar plain mt">
      <div class="tabs" id="tabs">${[['todos', 'Todos'], ['pendentes', 'Pendentes'], ['pagos', 'Pagos']].map(([k, l]) => `<button data-k="${k}" class="${k === cob.tab ? 'active' : ''}">${l}<span class="count">${lists[k].length}</span></button>`).join('')}</div>
      <label class="check"><input type="checkbox" id="cob-atr" ${cob.atrasadas ? 'checked' : ''}> Incluir atrasadas de dias anteriores</label>
      <div class="search">${ico('search')}<input id="q" placeholder="Buscar cliente ou nº do contrato…" value="${esc(cob.q)}"></div>
    </div>
    <div class="cards-grid" id="cards">${cards()}</div>`,
    mount() {
      bindCards();
      $('#cob-all').onclick = () => openChargePanel(false);
      const redraw = () => { $('#cards').innerHTML = cards(); bindCards($('#cards')); };
      $$('[data-shift]').forEach(b => { b.onclick = () => { cob.dia = shift(+b.dataset.shift); render({ keepScroll: true }); }; });
      $('#cob-dia').onchange = e => { if (e.target.value) { cob.dia = e.target.value; render({ keepScroll: true }); } };
      $('#cob-hoje') && ($('#cob-hoje').onclick = () => { cob.dia = t; render({ keepScroll: true }); });
      $('#cob-atr').onchange = e => { cob.atrasadas = e.target.checked; render({ keepScroll: true }); };
      $('#q').oninput = e => { cob.q = e.target.value; redraw(); };
      $$('#tabs button').forEach(b => { b.onclick = () => { cob.tab = b.dataset.k; $$('#tabs button').forEach(x => x.classList.toggle('active', x === b)); redraw(); }; });
    },
  };
}

/* ---------- Atrasados ---------- */
function viewAtrasados() {
  const list = allInstallments().filter(x => x.st === 'atrasada').sort((a, b) => a.it.venc.localeCompare(b.it.venc));
  const total = list.reduce((s, x) => s + x.it.valor, 0);
  const juros = list.reduce((s, x) => s + jurParcela(x.c), 0);
  const clientes = new Set(list.map(x => x.c.id)).size;
  const maior = list.length ? daysBetween(list[0].it.venc, todayISO()) : 0;
  const k = (icon, l, v, f, cls = '') => `<div class="card kpi rise ${cls}"><div class="k-label"><span class="k-ico">${ico(icon)}</span>${l}</div><div class="k-value">${v}</div><div class="k-foot">${f}</div></div>`;
  return {
    title: 'Atrasados', sub: 'Todas as parcelas vencidas e não pagas',
    html: `<div class="grid g-kpi">${k('alert', 'Total em atraso', brl(total), `${list.length} parcela(s)`, 'danger')}${k('coins', 'Juros atrasados', brl(juros), 'Parte de juros')}${k('users', 'Clientes', clientes, 'com parcelas vencidas')}${k('clock', 'Maior atraso', `${maior} dia(s)`, list.length ? `desde ${fmtDate(list[0].it.venc)}` : '—')}</div>
      <div class="cards-grid mt">${list.length ? list.map(cobCard).join('') : `<div class="card cc-empty">${emptyHTML('check', 'Nenhuma parcela atrasada', 'Tudo em dia por aqui!')}</div>`}</div>`,
    mount() { bindCards(); },
  };
}

/* ---------- Lista negra ---------- */
function blacklistModal(c) {
  modal({
    title: 'Adicionar à lista negra', text: `${c.nome} · CPF ${c.cpf}. Um novo cadastro com este CPF será bloqueado.`, confirm: 'Adicionar', danger: true,
    body: '<div class="field"><label>Motivo</label><input name="motivo" placeholder="Ex.: não paga há 3 meses, sumiu, golpe…" autocomplete="off"></div>',
    onConfirm(form) {
      const motivo = form.elements.motivo.value.trim();
      if (!motivo) { toast('Informe o motivo.', true); return false; }
      c.listaNegra = { motivo, em: todayISO(), por: currentUser().nome };
      render({ keepScroll: true }); persist(api.saveClient(c), 'Cliente adicionado à lista negra.');
    },
  });
}
function unblacklist(c) {
  modal({
    title: 'Remover da lista negra?', text: `${c.nome} voltará a poder fazer novos empréstimos.`, confirm: 'Remover',
    onConfirm() { c.listaNegra = null; render({ keepScroll: true }); persist(api.saveClient(c), 'Cliente removido da lista negra.'); },
  });
}
function viewListaNegra() {
  const list = db.clients.filter(blocked).sort((a, b) => b.listaNegra.em.localeCompare(a.listaNegra.em));
  const rows = list.map(c => `<tr>
    <td><a class="cell-user" href="#/cliente/${c.id}"><div class="avatar dark">${esc(initials(c.nome))}</div><div><b>${esc(c.nome)}</b><span>${esc(c.cpf)}</span></div></a></td>
    <td>${esc(c.listaNegra.motivo)}</td><td class="hide-sm">${fmtDate(c.listaNegra.em)}<div class="muted" style="font-size:12px">por ${esc(c.listaNegra.por)}</div></td>
    <td class="num">${brl(loanInfo(c).saldo)}</td>
    <td><div class="row-actions">${isAdmin() ? `<button class="btn sm" data-un="${c.id}">Remover</button>` : ''}</div></td></tr>`).join('');
  return {
    title: 'Lista negra', sub: 'Clientes bloqueados para novos empréstimos',
    html: `<div class="notice">${ico('ban')}<div>Para incluir alguém, abra a ficha do cliente e clique em <b>Lista negra</b>. Ao cadastrar um CPF que está na lista, o sistema bloqueia o novo empréstimo.</div></div>
    <div class="card mt rise"><div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Motivo</th><th class="hide-sm">Desde</th><th class="num">Saldo devedor</th><th></th></tr></thead>
    <tbody>${rows || `<tr><td colspan="5">${emptyHTML('ban', 'Lista negra vazia', 'Nenhum cliente bloqueado.')}</td></tr>`}</tbody></table></div></div>`,
    mount() { $$('[data-un]').forEach(b => { b.onclick = () => unblacklist(db.clients.find(c => c.id === b.dataset.un)); }); },
  };
}

/* ---------- Períodos (Faturamento e Histórico) ---------- */
const PERIODS = [['hoje', 'Hoje'], ['7d', '7 dias'], ['mes', 'Este mês'], ['ano', 'Este ano'], ['tudo', 'Tudo']];
function periodRange(k) {
  const t = new Date(), T = toISO(t);
  if (k === 'hoje') return [T, T];
  if (k === '7d') return [toISO(new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6)), T];
  if (k === 'mes') return [`${T.slice(0, 7)}-01`, T];
  if (k === 'ano') return [`${T.slice(0, 4)}-01-01`, T];
  return ['0000-00-00', '9999-12-31'];
}
const periodTabs = cur => `<div class="tabs" id="ptabs">${PERIODS.map(([k, l]) => `<button data-p="${k}" class="${k === cur ? 'active' : ''}">${l}</button>`).join('')}</div>`;

/* ---------- Faturamento ---------- */
let fatP = 'mes';
function viewFaturamento() {
  const [a, b] = periodRange(fatP);
  const all = allInstallments();
  const pagos = all.filter(x => x.it.pago && x.it.pagoEm >= a && x.it.pagoEm <= b);
  const previstas = all.filter(x => x.it.venc >= a && x.it.venc <= b);
  const rec = pagos.reduce((s, x) => s + x.it.valor, 0);
  const cap = pagos.reduce((s, x) => s + capParcela(x.c), 0);
  const jur = rec - cap;
  const prev = previstas.reduce((s, x) => s + x.it.valor, 0);
  const prevPago = previstas.filter(x => x.it.pago).reduce((s, x) => s + x.it.valor, 0);
  const novos = db.clients.filter(c => c.criadoEm.slice(0, 10) >= a && c.criadoEm.slice(0, 10) <= b);
  const pct = prev ? Math.round((prevPago / prev) * 100) : 0;
  const byEmp = {};
  pagos.forEach(x => { const k = x.it.pagoPor || '—'; byEmp[k] = byEmp[k] || { n: 0, v: 0 }; byEmp[k].n++; byEmp[k].v += x.it.valor; });
  const k = (icon, l, v, f, cls = '') => `<div class="card kpi rise ${cls}"><div class="k-label"><span class="k-ico">${ico(icon)}</span>${l}</div><div class="k-value">${v}</div><div class="k-foot">${f}</div></div>`;
  return {
    title: 'Faturamento', sub: 'Quanto entrou no caixa no período',
    html: `<div class="toolbar plain">${periodTabs(fatP)}</div>
    <div class="grid g-kpi">${k('trend', 'Recebido', brl(rec), `${pagos.length} parcela(s) paga(s)`, 'feature')}${k('wallet', 'Capital recuperado', brl(cap), 'Volta do valor investido')}${k('coins', 'Juros recebidos', brl(jur), 'Lucro no período')}${k('userplus', 'Novos empréstimos', brl(novos.reduce((s, c) => s + c.loan.valor, 0)), `${novos.length} cliente(s) novo(s)`)}</div>
    <div class="grid g-2e mt">
      <div class="card card-pad rise"><h3>Previsto x recebido</h3><div class="muted" style="font-size:12.5px">Parcelas com vencimento no período</div>
        <div class="big-pct">${pct}%</div><div class="progress lg"><i style="width:${pct}%"></i></div>
        <div class="summary" style="position:static;margin-top:10px"><div class="s-row"><span>Previsto</span><b>${brl(prev)}</b></div><div class="s-row"><span>Já recebido</span><b class="t-ok">${brl(prevPago)}</b></div><div class="s-row"><span>Falta receber</span><b>${brl(prev - prevPago)}</b></div></div></div>
      <div class="card rise"><div class="card-head"><div><h3>Recebimentos por funcionário</h3><div class="muted">Quem registrou os pagamentos</div></div></div>
        <div class="list" style="margin-top:10px">${Object.keys(byEmp).length ? Object.entries(byEmp).sort((x, y) => y[1].v - x[1].v).map(([n, r]) => `<div class="list-item"><div class="avatar">${esc(initials(n))}</div><div class="grow"><b>${esc(n)}</b><span>${r.n} parcela(s)</span></div><b>${brl(r.v)}</b></div>`).join('') : emptyHTML('chart', 'Nenhum recebimento no período', 'Escolha outro período.')}</div></div>
    </div>`,
    mount() { $$('#ptabs button').forEach(b => { b.onclick = () => { fatP = b.dataset.p; render({ keepScroll: true }); }; }); },
  };
}

/* ---------- Histórico de cobranças ---------- */
let hist = { p: 'mes', q: '' };
function viewHistorico() {
  const [a, b] = periodRange(hist.p);
  const q = hist.q.toLowerCase();
  const list = allInstallments().filter(x => x.it.pago && x.it.pagoEm >= a && x.it.pagoEm <= b && (!q || x.c.nome.toLowerCase().includes(q)))
    .sort((x, y) => y.it.pagoEm.localeCompare(x.it.pagoEm) || x.c.nome.localeCompare(y.c.nome));
  const tot = list.reduce((s, x) => s + x.it.valor, 0), cap = list.reduce((s, x) => s + capParcela(x.c), 0);
  const rows = list.map(x => `<tr class="click" data-id="${x.c.id}"><td>${fmtDate(x.it.pagoEm)}</td><td><b>${esc(x.c.nome)}</b><div class="muted" style="font-size:12px">Contrato Nº ${contractNo(x.c)}</div></td>
    <td>${x.it.n}/${x.c.loan.qtd}</td><td class="num">${brl(x.it.valor)}</td><td class="num hide-sm">${brl(capParcela(x.c))}</td><td class="num hide-sm">${brl(jurParcela(x.c))}</td><td class="hide-sm">${esc(x.it.pagoPor || '—')}</td></tr>`).join('');
  return {
    title: 'Histórico', sub: 'Todas as parcelas recebidas',
    actions: `<button class="btn" id="xls">${ico('excel')}<span class="hide-sm">Exportar Excel</span></button>`,
    html: `<div class="toolbar plain">${periodTabs(hist.p)}<div class="search">${ico('search')}<input id="q" placeholder="Buscar cliente…" value="${esc(hist.q)}"></div></div>
    <div class="card rise"><div class="table-wrap"><table><thead><tr><th>Pago em</th><th>Cliente</th><th>Parcela</th><th class="num">Valor</th><th class="num hide-sm">Capital</th><th class="num hide-sm">Juros</th><th class="hide-sm">Recebido por</th></tr></thead>
    <tbody>${rows || `<tr><td colspan="7">${emptyHTML('history', 'Nenhum pagamento no período', 'Os recebimentos aparecerão aqui.')}</td></tr>`}</tbody>
    ${list.length ? `<tfoot><tr><td colspan="3">${list.length} pagamento(s)</td><td class="num">${brl(tot)}</td><td class="num hide-sm">${brl(cap)}</td><td class="num hide-sm">${brl(tot - cap)}</td><td class="hide-sm"></td></tr></tfoot>` : ''}</table></div></div>`,
    mount() {
      $$('#ptabs button').forEach(b => { b.onclick = () => { hist.p = b.dataset.p; render({ keepScroll: true }); }; });
      $('#q').onchange = e => { hist.q = e.target.value; render({ keepScroll: true }); };
      $$('tr[data-id]').forEach(tr => { tr.onclick = () => go(`#/cliente/${tr.dataset.id}`); });
      $('#xls').onclick = () => {
        const n = v => v.toFixed(2).replace('.', ',');
        const csv = [['Pago em', 'Cliente', 'CPF', 'Contrato', 'Parcela', 'Valor', 'Capital', 'Juros', 'Recebido por'].join(';'),
          ...list.map(x => [fmtDate(x.it.pagoEm), x.c.nome, x.c.cpf, contractNo(x.c), `${x.it.n}/${x.c.loan.qtd}`, n(x.it.valor), n(capParcela(x.c)), n(jurParcela(x.c)), x.it.pagoPor || ''].map(v => `"${String(v).replace(/"/g, '""')}"`).join(';'))].join('\r\n');
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
        a.download = `historico-${todayISO()}.csv`; a.click(); URL.revokeObjectURL(a.href);
        toast('Planilha exportada.');
      };
    },
  };
}

/* ---------- Empréstimos (valor emprestado) ---------- */
function viewEmprestimos() {
  const s = db.settings;
  const plans = s.planos.map(p => {
    const total = p.qtd * p.valorParcela, juros = total - s.valorEmprestimo;
    const n = db.clients.filter(c => c.loan.planoId === p.id).length;
    return `<div class="card card-pad rise"><div class="p-top" style="display:flex;justify-content:space-between;align-items:center"><span class="badge b-gold plain">${esc(p.nome)}</span><span class="muted" style="font-size:12.5px">${n} contrato(s)</span></div>
      <div class="serif" style="font-size:36px;font-weight:600;margin:14px 0 2px">${p.qtd}× ${brl(p.valorParcela)}</div>
      <div class="muted">Parcelado em ${p.qtd} vezes</div>
      <div class="summary" style="position:static;margin-top:14px">
        <div class="s-row"><span>Valor emprestado</span><b>${brl(s.valorEmprestimo)}</b></div>
        <div class="s-row"><span>Total a receber</span><b>${brl(total)}</b></div>
        <div class="s-row"><span>Juros (fixo)</span><b style="color:var(--accent)">${brl(juros)}</b></div>
        <div class="s-row"><span>Taxa sobre o valor</span><b>${Math.round((juros / s.valorEmprestimo) * 100)}%</b></div>
      </div></div>`;
  }).join('');

  const list = [...db.clients].sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
  const tot = { valor: 0, total: 0, juros: 0, rec: 0, saldo: 0 };
  const rows = list.map(c => {
    const i = loanInfo(c);
    tot.valor += c.loan.valor; tot.total += c.loan.total; tot.juros += c.loan.juros; tot.rec += i.recebido; tot.saldo += i.saldo;
    return `<tr class="click" data-id="${c.id}"><td><b>${esc(c.nome)}</b><div class="muted" style="font-size:12px">${fmtDate(c.criadoEm)} · ${esc(c.cadastradoPorNome)}</div></td>
      <td class="hide-sm">${c.loan.qtd}× ${brl(c.loan.valorParcela)}</td><td class="num">${brl(c.loan.valor)}</td><td class="num hide-sm">${brl(c.loan.juros)}</td>
      <td class="num">${brl(c.loan.total)}</td><td class="num hide-sm">${brl(i.recebido)}</td><td class="num">${brl(i.saldo)}</td><td>${LOAN_BADGE[i.status]}</td></tr>`;
  }).join('');
  return {
    title: 'Empréstimos', sub: 'Valor emprestado, juros e condições de pagamento',
    actions: `<a class="btn gold" href="#/novo">${ico('plus')}Novo empréstimo</a>`,
    html: `<div class="grid g-kpi">
      <div class="card kpi feature rise"><div class="k-label"><span class="k-ico">${ico('wallet')}</span>Valor por empréstimo</div><div class="k-value">${brl(s.valorEmprestimo)}</div><div class="k-foot">Valor fixo liberado ao cliente</div></div>
      <div class="card kpi rise"><div class="k-label"><span class="k-ico">${ico('coins')}</span>Total emprestado</div><div class="k-value">${brl(tot.valor)}</div><div class="k-foot">${list.length} contrato(s)</div></div>
      <div class="card kpi rise"><div class="k-label"><span class="k-ico">${ico('trend')}</span>Juros contratados</div><div class="k-value">${brl(tot.juros)}</div><div class="k-foot">Retorno previsto</div></div>
      <div class="card kpi rise"><div class="k-label"><span class="k-ico">${ico('clock')}</span>Saldo a receber</div><div class="k-value">${brl(tot.saldo)}</div><div class="k-foot">${brl(tot.rec)} já recebidos</div></div>
    </div>
    <h3 class="serif mt" style="font-weight:400;font-size:21px;margin:30px 0 14px">Formas de pagamento</h3>
    <div class="grid g-2e">${plans}</div>
    <div class="card mt rise"><div class="card-head"><div><h3>Contratos</h3><div class="muted">Todos os empréstimos concedidos</div></div></div>
      <div class="table-wrap" style="margin-top:8px"><table><thead><tr><th>Cliente</th><th class="hide-sm">Plano</th><th class="num">Emprestado</th><th class="num hide-sm">Juros</th><th class="num">Total</th><th class="num hide-sm">Recebido</th><th class="num">Saldo</th><th>Status</th></tr></thead>
      <tbody>${rows || `<tr><td colspan="8">${emptyHTML('coins', 'Nenhum empréstimo ainda', 'Os contratos aparecerão aqui.')}</td></tr>`}</tbody>
      ${list.length ? `<tfoot><tr><td>Total</td><td class="hide-sm"></td><td class="num">${brl(tot.valor)}</td><td class="num hide-sm">${brl(tot.juros)}</td><td class="num">${brl(tot.total)}</td><td class="num hide-sm">${brl(tot.rec)}</td><td class="num">${brl(tot.saldo)}</td><td></td></tr></tfoot>` : ''}</table></div></div>`,
    mount() { $$('tr[data-id]').forEach(tr => { tr.onclick = () => go(`#/cliente/${tr.dataset.id}`); }); },
  };
}

/* ---------- Usuários ---------- */
function viewUsuarios() {
  const me = currentUser();
  const list = isAdmin() ? db.users : [me];
  const rows = list.map(u => {
    const n = db.clients.filter(c => c.cadastradoPor === u.id).length;
    return `<tr><td><div class="cell-user"><div class="avatar">${esc(initials(u.nome))}</div><div><b>${esc(u.nome)}${u.id === me.id ? ' <span class="muted">(você)</span>' : ''}</b><span>@${esc(u.usuario)}</span></div></div></td>
      <td>${u.papel === 'admin' ? '<span class="badge b-gold plain">Administrador</span>' : '<span class="badge plain">Funcionário</span>'}</td>
      <td class="hide-sm">${n} cliente(s)</td><td class="hide-sm">${fmtDate(u.criadoEm)}</td>
      <td><div class="row-actions"><button class="btn sm" data-pw="${u.id}">${ico('key')}<span class="hide-sm">Senha</span></button>
      ${isAdmin() && u.id !== me.id ? `<button class="btn sm danger" data-del="${u.id}">${ico('trash')}</button>` : ''}</div></td></tr>`;
  }).join('');
  return {
    title: isAdmin() ? 'Usuários' : 'Minha conta', sub: isAdmin() ? 'Funcionários com acesso ao sistema' : 'Seus dados de acesso',
    actions: isAdmin() ? `<button class="btn gold" id="add">${ico('plus')}Novo usuário</button>` : '',
    html: `<div class="card rise"><div class="table-wrap"><table><thead><tr><th>Usuário</th><th>Perfil</th><th class="hide-sm">Cadastros</th><th class="hide-sm">Desde</th><th></th></tr></thead><tbody>${rows}</tbody></table></div></div>
      ${isAdmin() ? `<div class="notice mt">${ico('shield')}<div><b>Perfis de acesso:</b> funcionários podem cadastrar clientes e registrar pagamentos. Administradores também gerenciam usuários, configurações e podem excluir fichas.</div></div>` : ''}`,
    mount() {
      $('#add') && ($('#add').onclick = () => modal({
        title: 'Novo usuário', text: 'O nome aparecerá nas fichas que esta pessoa cadastrar.', confirm: 'Criar usuário',
        body: `<div class="field"><label>Nome completo</label><input name="nome" required></div>
          <div class="field"><label>Usuário</label><input name="usuario" required autocomplete="off"></div>
          <div class="field"><label>Senha</label><input name="senha" type="password" autocomplete="new-password" placeholder="mínimo 6 caracteres"></div>
          <div class="field"><label>Perfil</label><select name="papel"><option value="funcionario">Funcionário</option><option value="admin">Administrador</option></select></div>`,
        async onConfirm(form) {
          const d = Object.fromEntries(new FormData(form));
          if (!d.nome.trim()) { toast('Preencha o nome.', true); return false; }
          if (!validUser(cleanUser(d.usuario))) { toast('Usuário: 3 a 30 letras, números, ponto, hífen ou _ (sem espaços).', true); return false; }
          if (d.senha.length < 6) { toast('A senha precisa ter ao menos 6 caracteres.', true); return false; }
          try { await api.createUser(d); } catch (e) { toast(friendly(e), true); return false; }
          render(); toast('Usuário criado.');
        },
      }));
      $$('[data-pw]').forEach(b => {
        b.onclick = () => {
          const u = db.users.find(x => x.id === b.dataset.pw);
          modal({
            title: 'Alterar senha', text: u.nome, confirm: 'Salvar senha',
            body: `<div class="field"><label>Nova senha</label><input name="senha" type="password" autocomplete="new-password"></div>
              <div class="field"><label>Confirmar nova senha</label><input name="senha2" type="password" autocomplete="new-password"></div>`,
            async onConfirm(form) {
              const { senha, senha2 } = Object.fromEntries(new FormData(form));
              if (senha.length < 6) { toast('A senha precisa ter ao menos 6 caracteres.', true); return false; }
              if (senha !== senha2) { toast('As senhas não conferem.', true); return false; }
              try { await api.setPassword(u, senha); } catch (e) { toast(friendly(e), true); return false; }
              toast('Senha alterada.');
            },
          });
        };
      });
      $$('[data-del]').forEach(b => {
        b.onclick = () => {
          const u = db.users.find(x => x.id === b.dataset.del);
          modal({
            title: 'Remover usuário?', text: `${u.nome} perderá o acesso. As fichas cadastradas por ele(a) continuam no sistema.`, confirm: 'Remover', danger: true,
            async onConfirm() { try { await api.removeUser(u); } catch (e) { toast(friendly(e), true); return false; } render(); toast('Usuário removido.'); },
          });
        };
      });
    },
  };
}

/* ---------- Configurações ---------- */
function viewConfig() {
  const s = db.settings;
  const planRows = s.planos.map((p, i) => `<div class="form-grid" style="margin-bottom:12px">
    <div class="field c-4"><label>Nome do plano</label><input name="pn${i}" value="${esc(p.nome)}"></div>
    <div class="field c-4"><label>Quantidade de parcelas</label><input name="pq${i}" type="number" min="1" max="120" value="${p.qtd}"></div>
    <div class="field c-4"><label>Valor da parcela (R$)</label><input name="pv${i}" type="number" min="1" step="0.01" value="${p.valorParcela}"></div></div>`).join('');
  return {
    title: 'Configurações', sub: 'Empresa, condições de empréstimo e backup',
    html: `<form id="f" class="grid" novalidate>
      <div class="card card-pad rise"><div class="section-title"><span class="n">1</span><div><h3>Empresa</h3><p>Nome exibido no sistema e nas mensagens de cobrança</p></div></div>
        <div class="form-grid"><div class="field c-6"><label>Nome da empresa</label><input name="empresa" value="${esc(s.empresa)}"></div>
        <div class="field c-3"><label>Valor do empréstimo (R$)</label><input name="valor" type="number" min="1" step="0.01" value="${s.valorEmprestimo}"></div>
        <div class="field c-3"><label>Capital inicial em caixa (R$)</label><input name="caixa" type="number" step="0.01" value="${+s.caixaInicial || 0}"></div>
        <div class="field c-3"><label>Periodicidade padrão</label><select name="periodicidade">${Object.entries(PERIODOS).map(([k, l]) => `<option value="${k}" ${k === s.periodicidade ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div></div>
      <div class="card card-pad rise"><div class="section-title"><span class="n">2</span><div><h3>Formas de pagamento</h3><p>Valem para novos contratos; contratos existentes não mudam</p></div></div>${planRows}
        <div style="display:flex;justify-content:flex-end"><button class="btn primary">${ico('check')}Salvar configurações</button></div></div>
      <div class="card card-pad rise"><div class="section-title"><span class="n">3</span><div><h3>Cobrança pelo WhatsApp</h3><p>Todo dia, no horário escolhido, o sistema mostra quem cobrar com a mensagem pronta</p></div></div>
        <div class="form-grid">
          <div class="field c-4"><label>Lembrete diário</label><label class="switch"><input type="checkbox" name="cobAtivo" ${s.cobranca.ativo ? 'checked' : ''}><span></span>Ativado</label></div>
          <div class="field c-4"><label>Horário da cobrança</label><input type="time" name="cobHora" value="${esc(s.cobranca.hora)}"></div>
          <div class="field c-4"><label>Meu WhatsApp (recebe o resumo)</label><input name="meuWhats" value="${esc(s.meuWhats)}" inputmode="tel" placeholder="(00) 00000-0000"></div>
          <div class="field c-12"><label>Dias de cobrança (padrão para novos contratos)</label>${[1, 2, 3, 4, 5, 6, 0].reduce((h, d) => h + `<label class="day"><input type="checkbox" name="diaPad" value="${d}" ${s.diasCobranca.includes(d) ? 'checked' : ''}><span>${DIAS[d]}</span></label>`, '<div class="days">') + '</div>'}</div>
          <div class="field c-6"><label>Mensagem: parcela que vence hoje</label><textarea name="msgHoje" rows="4">${esc(s.cobranca.msgHoje)}</textarea></div>
          <div class="field c-6"><label>Mensagem: parcela atrasada</label><textarea name="msgAtraso" rows="4">${esc(s.cobranca.msgAtraso)}</textarea></div>
          <div class="c-12 hint">Palavras que o sistema troca sozinho: <code>{nome}</code> <code>{nome_completo}</code> <code>{valor}</code> <code>{parcela}</code> <code>{vencimento}</code> <code>{dias_atraso}</code> <code>{emprestimo}</code> <code>{total}</code> <code>{restante}</code> <code>{empresa}</code></div>
          <div class="c-12 msg-preview"><span>Prévia</span><p id="msg-prev"></p></div>
        </div>
        <div style="display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap;margin-top:14px">
          <button type="button" class="btn" id="notif">${ico('bell')}Ativar notificação no computador</button>
          <button type="button" class="btn" id="test-wa">${ico('whats')}Testar no meu WhatsApp</button>
          <button class="btn primary">${ico('check')}Salvar configurações</button></div></div>
      <div class="card card-pad rise"><div class="section-title"><span class="n">4</span><div><h3>Backup dos dados</h3><p>${ONLINE() ? 'Os dados estão no banco online. Um backup extra de vez em quando é sempre bom.' : 'Os dados ficam neste navegador. Faça backups com frequência.'}</p></div></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap"><button type="button" class="btn" id="exp">${ico('download')}Exportar backup</button>
        <label class="btn" style="cursor:pointer">${ico('upload')}Importar backup<input type="file" id="imp" accept="application/json" hidden></label>
        <button type="button" class="btn danger" id="reset">${ico('trash')}Apagar todos os clientes</button></div></div>
    </form>`,
    mount() {
      $('#f').onsubmit = e => {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(e.target));
        const valor = +d.valor;
        if (!(valor > 0)) return toast('Informe um valor de empréstimo válido.', true);
        const planos = s.planos.map((p, i) => ({ ...p, nome: d[`pn${i}`].trim() || p.nome, qtd: Math.round(+d[`pq${i}`]), valorParcela: +d[`pv${i}`] }));
        if (planos.some(p => !(p.qtd > 0) || !(p.valorParcela > 0))) return toast('Revise as formas de pagamento.', true);
        const diasPad = $$('input[name=diaPad]:checked').map(i => +i.value);
        if (!diasPad.length) return toast('Marque pelo menos um dia de cobrança.', true);
        if (!/^\d{2}:\d{2}$/.test(d.cobHora || '')) return toast('Informe o horário da cobrança.', true);
        Object.assign(s, {
          empresa: d.empresa.trim() || s.empresa, caixaInicial: +d.caixa || 0, valorEmprestimo: valor, periodicidade: d.periodicidade, planos,
          diasCobranca: diasPad, meuWhats: d.meuWhats.trim(),
          cobranca: { ativo: !!d.cobAtivo, hora: d.cobHora, msgHoje: d.msgHoje.trim() || DEFAULT_DB().settings.cobranca.msgHoje, msgAtraso: d.msgAtraso.trim() || DEFAULT_DB().settings.cobranca.msgAtraso },
        });
        render(); persist(api.saveSettings(), 'Configurações salvas.');
      };
      const f = $('#f');
      const demo = { nome: 'Maria da Silva', loan: { qtd: s.planos[0].qtd, valor: s.valorEmprestimo, total: s.planos[0].qtd * s.planos[0].valorParcela, itens: Array.from({ length: s.planos[0].qtd }, (_, i) => ({ pago: i < 2, valor: s.planos[0].valorParcela })) } };
      const prev = () => { $('#msg-prev').textContent = fillMsg(f.elements.msgHoje.value, demo, { n: 3, valor: s.planos[0].valorParcela, venc: todayISO() }); };
      f.elements.msgHoje.addEventListener('input', prev); prev();
      f.elements.meuWhats.oninput = e => { e.target.value = maskPhone(e.target.value); };
      f.elements.meuWhats.value = maskPhone(f.elements.meuWhats.value);
      $('#test-wa').onclick = () => {
        const url = waTo(f.elements.meuWhats.value, fillMsg(f.elements.msgHoje.value, demo, { n: 3, valor: s.planos[0].valorParcela, venc: todayISO() }));
        if (!url) return toast('Preencha o campo "Meu WhatsApp".', true);
        window.open(url, '_blank', 'noopener');
      };
      $('#notif').onclick = async () => {
        try {
          if (!('Notification' in window)) throw new Error();
          const r = await Notification.requestPermission();
          if (r === 'granted') { new Notification('AR System', { body: `Pronto! Você será avisado às ${s.cobranca.hora} na hora da cobrança.` }); toast('Notificações ativadas.'); }
          else toast('O navegador não permitiu notificações.', true);
        } catch (e) { toast('Este navegador não suporta notificações.', true); }
      };
      $('#exp').onclick = async () => {
        const json = JSON.stringify({ ...db, users: db.users.map(({ salt, hash, ...u }) => (REMOTE ? u : { ...u, salt, hash })) }, null, 2);
        if (CLOUD) {
          const dl = await window.claude.use('downloads').catch(() => null);
          if (!dl) return toast('Este aparelho não permite baixar o backup aqui.', true);
          try { await dl.save({ filename: `backup-${todayISO()}.json`, data: json }); toast('Backup exportado.'); } catch (e) { toast('O backup não foi salvo.', true); }
          return;
        }
        const blob = new Blob([json], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = `backup-${todayISO()}.json`; a.click();
        URL.revokeObjectURL(a.href); toast('Backup exportado.');
      };
      $('#imp').onchange = async e => {
        const file = e.target.files[0]; if (!file) return;
        try {
          const data = JSON.parse(await file.text());
          if (!data.settings || !Array.isArray(data.users) || !Array.isArray(data.clients)) throw new Error();
          modal({
            title: 'Importar backup?', text: REMOTE ? `Configurações e ${data.clients.length} cliente(s) do arquivo serão gravados no banco online. Usuários não são importados.` : `Os dados atuais serão substituídos (${data.clients.length} cliente(s), ${data.users.length} usuário(s) no arquivo).`, confirm: 'Importar', danger: true,
            async onConfirm() { try { await api.importData(data); } catch (e) { toast(friendly(e), true); return false; } render(); toast('Backup importado.'); },
          });
        } catch { toast('Arquivo de backup inválido.', true); }
        e.target.value = '';
      };
      $('#reset').onclick = () => modal({
        title: 'Apagar todos os clientes?', text: 'Todas as fichas e parcelas serão removidas. Usuários e configurações são mantidos. Digite APAGAR para confirmar.', confirm: 'Apagar tudo', danger: true,
        body: '<div class="field"><input name="ok" placeholder="APAGAR" autocomplete="off"></div>',
        async onConfirm(form) {
          if (form.elements.ok.value.trim().toUpperCase() !== 'APAGAR') { toast('Digite APAGAR para confirmar.', true); return false; }
          try { await api.clearClients(); } catch (e) { toast(friendly(e), true); return false; } render(); toast('Clientes apagados.');
        },
      });
    },
  };
}

(async function boot() {
  $('#app').innerHTML = `<div class="boot"><div class="brand-mark">${LOGO_SVG}</div><span>Carregando…</span></div>`;
  try {
    if (!REMOTE && !inClaude() && /claude/i.test(location.hostname)) for (let i = 0; i < 20 && !inClaude(); i++) await new Promise(r => setTimeout(r, 100));
    if (!REMOTE && inClaude()) { $('#app').querySelector('span').textContent = 'Conectando ao banco online…'; await cloudInit(); }
    await api.init();
  }
  catch (e) {
    $('#app').innerHTML = `<div class="boot"><div class="card card-pad" style="max-width:460px;text-align:center"><h3 class="serif" style="font-weight:400;font-size:22px">Não foi possível conectar</h3><p class="muted">${esc(friendly(e))}</p><button class="btn primary" id="retry">Tentar novamente</button></div></div>`;
    $('#retry').onclick = () => boot();
    return;
  }
  render();
})();
