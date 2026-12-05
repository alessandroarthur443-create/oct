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
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
};
const ico = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${P[n] || ''}</svg>`;

/* ---------- Banco de dados local ---------- */
const DEFAULT_DB = () => ({
  version: 1,
  settings: {
    empresa: 'AR System',
    valorEmprestimo: 200,
    periodicidade: 'mensal',
    planos: [
      { id: 'p10', nome: 'Plano 10x', qtd: 10, valorParcela: 36 },
      { id: 'p24', nome: 'Plano 24x', qtd: 24, valorParcela: 10 },
    ],
  },
  users: [],
  clients: [],
});
let db = load();
function load() {
  try {
    const raw = JSON.parse(LS.getItem(STORE_KEY));
    if (raw && raw.settings && Array.isArray(raw.users)) return raw;
  } catch (e) { /* dados corrompidos: começa do zero */ }
  return DEFAULT_DB();
}
function save() { if (!REMOTE) LS.setItem(STORE_KEY, JSON.stringify(db)); }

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
    if (c[0]) db.settings = { ...DEFAULT_DB().settings, ...c[0].dados };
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
    if (!REMOTE) { db = data; save(); if (!currentUser()) SS.removeItem(SESSION_KEY); return; }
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
function buildLoan(plano, primeiroVenc, periodicidade) {
  const valor = +db.settings.valorEmprestimo;
  const total = plano.qtd * plano.valorParcela;
  const first = parseISO(primeiroVenc);
  return {
    valor, planoId: plano.id, planoNome: plano.nome, qtd: plano.qtd, valorParcela: plano.valorParcela,
    total, juros: total - valor, periodicidade, inicio: todayISO(),
    itens: Array.from({ length: plano.qtd }, (_, i) => ({
      n: i + 1, venc: toISO(addPeriod(first, periodicidade, i)), valor: plano.valorParcela, pago: false, pagoEm: null, pagoPor: null,
    })),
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
function allInstallments() {
  const out = [];
  db.clients.forEach(c => c.loan.itens.forEach(it => out.push({ c, it, st: instStatus(it) })));
  return out;
}
function waLink(c, it) {
  const tel = digits(c.telefone);
  if (!tel) return null;
  const st = instStatus(it);
  const quando = st === 'atrasada' ? `venceu em ${fmtDate(it.venc)}` : st === 'hoje' ? 'vence hoje' : `vence em ${fmtDate(it.venc)}`;
  const msg = `Olá, ${c.nome.split(' ')[0]}! Aqui é da ${db.settings.empresa}. Passando para lembrar que a parcela ${it.n}/${c.loan.qtd} no valor de ${brl(it.valor)} ${quando}. Qualquer dúvida, estamos à disposição.`;
  return `https://wa.me/${tel.length <= 11 ? '55' + tel : tel}?text=${encodeURIComponent(msg)}`;
}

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
    dashboard: viewDashboard, clientes: viewClientes, novo: viewForm, editar: viewForm, cliente: viewCliente,
    cobranca: viewCobranca, emprestimos: viewEmprestimos, usuarios: viewUsuarios, config: viewConfig,
  };
  let view = views[route] || viewDashboard;
  if (route === 'config' && !isAdmin()) view = viewDashboard;
  const v = view(arg, route);
  shell(app, user, route, v);
  v.mount?.();
  if (!opts.keepScroll) window.scrollTo(0, 0);
}

function shell(app, user, route, v) {
  const atrasadas = allInstallments().filter(x => x.st === 'atrasada').length;
  const nav = (r, icon, label, extra = '') => {
    const active = r === route || (r === 'clientes' && ['cliente', 'editar'].includes(route));
    return `<a href="#/${r}" class="${active ? 'active' : ''}">${ico(icon)}<span>${label}</span>${extra}</a>`;
  };
  app.innerHTML = `
  <div class="shell">
    <aside class="sidebar">
      ${brandHTML()}
      <nav class="nav">
        <div class="nav-label">Visão geral</div>
        ${nav('dashboard', 'dash', 'Dashboard')}
        ${nav('emprestimos', 'coins', 'Empréstimos')}
        <div class="nav-label">Operação</div>
        ${nav('clientes', 'users', 'Clientes')}
        ${nav('novo', 'plus', 'Nova ficha')}
        ${nav('cobranca', 'bell', 'Cobrança', atrasadas ? `<span class="badge b-bad plain">${atrasadas}</span>` : '')}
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
        <div class="sync ${REMOTE ? 'on' : ''}">${REMOTE ? 'Sincronizado online' : 'Salvo só neste navegador'}</div>
      </div>
    </aside>
    <div class="overlay" id="overlay"></div>
    <main class="main">
      <header class="topbar">
        <button class="btn icon-btn menu-btn" id="menu" aria-label="Menu">${ico('menu')}</button>
        <div><h1>${esc(v.title)}</h1>${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}</div>
        <div class="actions">${v.actions || ''}</div>
      </header>
      <section class="content">${v.html}</section>
    </main>
  </div>`;
  const sh = $('.shell');
  $('#menu').onclick = () => sh.classList.toggle('open');
  $('#overlay').onclick = () => sh.classList.remove('open');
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
      <div class="auth-foot">${REMOTE ? 'Os dados ficam salvos com segurança no banco de dados online.' : 'Os dados ficam salvos neste navegador.'}</div>
    </form></div></div>`;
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

  const html = `
  <div class="grid g-kpi">
    ${kpi('wallet', 'Capital emprestado', brl(emprestado), `${C.length} contrato(s)`, 'feature')}
    ${kpi('trend', 'Recebido', brl(recebido), `${totalContratos ? Math.round((recebido / totalContratos) * 100) : 0}% do total contratado`)}
    ${kpi('clock', 'A receber', brl(totalContratos - recebido), `${ativos} contrato(s) ativo(s)`)}
    ${kpi('alert', 'Em atraso', brl(atrasoV), `${atraso.length} parcela(s) vencida(s)`)}
    ${kpi('coins', 'Juros previstos', brl(jurosPrev), 'Lucro bruto dos contratos')}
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
    actions: `<a class="btn gold" href="#/novo">${ico('plus')}Nova ficha</a>`, html,
  };
}
const emptyHTML = (icon, title, text) => `<div class="empty"><div class="e-ico">${ico(icon)}</div><b>${esc(title)}</b>${esc(text)}</div>`;

/* ---------- Clientes ---------- */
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
      <td><div class="cell-user"><div class="avatar">${esc(initials(c.nome))}</div><div><b>${esc(c.nome)}</b><span>${esc(c.cpf)}</span></div></div></td>
      <td class="hide-sm">${esc(c.loan.planoNome)}<div class="muted" style="font-size:12px">${c.loan.qtd}× ${brl(c.loan.valorParcela)}</div></td>
      <td class="num">${brl(c.loan.valor)}</td>
      <td><div class="prog-cell"><div class="progress"><i style="width:${i.pct}%"></i></div>${i.pagas}/${c.loan.qtd}</div></td>
      <td class="num hide-sm">${brl(i.saldo)}</td>
      <td>${LOAN_BADGE[i.status]}</td>
      <td class="hide-sm">${esc(c.cadastradoPorNome)}</td></tr>`).join('');
  };
  const counts = { todos: db.clients.length, 'em-dia': 0, atraso: 0, quitado: 0 };
  db.clients.forEach(c => counts[loanInfo(c).status]++);
  const tab = (k, l) => `<button data-st="${k}" class="${clientFilter.st === k ? 'active' : ''}">${l}<span class="count">${counts[k]}</span></button>`;
  return {
    title: 'Clientes', sub: 'Fichas cadastrais e situação de cada contrato',
    actions: `<a class="btn gold" href="#/novo">${ico('plus')}Nova ficha</a>`,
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
  const firstDefault = toISO(addPeriod(new Date(), s.periodicidade, 1));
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
        <div class="field c-12"><label>Forma de pagamento <span class="req">*</span></label><div class="plans">${planCards}</div></div>
      </div>`;

  return {
    title: editing ? 'Editar ficha' : 'Nova ficha cadastral',
    sub: editing ? c.nome : 'Cadastro de cliente e contratação do empréstimo',
    actions: `<a class="btn ghost" href="${editing ? `#/cliente/${c.id}` : '#/clientes'}">${ico('back')}Voltar</a>`,
    html: `<form id="f" class="form-layout" novalidate>
      <div class="grid">
        <div class="card card-pad rise">
          <div class="section-title"><span class="n">1</span><div><h3>Dados pessoais</h3><p>Identificação do cliente</p></div></div>
          <div class="form-grid">
            <div class="field c-8"><label>Nome completo <span class="req">*</span></label><input name="nome" value="${v('nome')}" required autocomplete="off"></div>
            <div class="field c-4"><label>CPF <span class="req">*</span></label><input name="cpf" value="${v('cpf')}" inputmode="numeric" placeholder="000.000.000-00" required><span class="hint" id="cpf-hint"></span></div>
            <div class="field c-6"><label>Telefone / WhatsApp</label><input name="telefone" value="${v('telefone')}" inputmode="tel" placeholder="(00) 00000-0000"></div>
            <div class="field c-6"><label>Data de nascimento</label><input type="date" name="nascimento" value="${v('nascimento')}"></div>
          </div>
        </div>
        <div class="card card-pad rise">
          <div class="section-title"><span class="n">2</span><div><h3>Endereço</h3><p>Digite o CEP para preencher automaticamente</p></div></div>
          <div class="form-grid">
            <div class="field c-3"><label>CEP</label><input name="cep" value="${v('cep')}" inputmode="numeric" placeholder="00000-000"><span class="hint" id="cep-hint"></span></div>
            <div class="field c-6"><label>Rua / Logradouro <span class="req">*</span></label><input name="rua" value="${v('rua')}" required></div>
            <div class="field c-3"><label>Número <span class="req">*</span></label><input name="numero" value="${v('numero')}" required></div>
            <div class="field c-3"><label>Complemento</label><input name="complemento" value="${v('complemento')}"></div>
            <div class="field c-3"><label>Bairro <span class="req">*</span></label><input name="bairro" value="${v('bairro')}" required></div>
            <div class="field c-4"><label>Cidade <span class="req">*</span></label><input name="cidade" value="${v('cidade')}" required></div>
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
        e.target.classList.toggle('invalid', !ok);
        $('#cpf-hint').textContent = ok ? '' : 'CPF inválido';
        $('#cpf-hint').className = 'hint err';
      };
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
        $('#sum-fim').textContent = editing ? fmtDate(L.itens[L.itens.length - 1].venc) : (venc ? fmtDate(toISO(addPeriod(parseISO(venc), per, plano.qtd - 1))) : '—');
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
        const dup = db.clients.find(x => digits(x.cpf) === digits(d.cpf) && x.id !== c?.id);
        if (dup) return toast(`Este CPF já está cadastrado (${dup.nome}).`, true);
        const dados = {
          nome: d.nome.trim(), cpf: maskCPF(d.cpf), telefone: d.telefone, nascimento: d.nascimento,
          cep: d.cep, rua: d.rua.trim(), numero: d.numero.trim(), complemento: d.complemento.trim(), bairro: d.bairro.trim(), cidade: d.cidade.trim(), uf: d.uf,
        };
        if (editing) {
          Object.assign(c, dados, { atualizadoEm: new Date().toISOString() });
          persist(api.saveClient(c), 'Ficha atualizada.'); go(`#/cliente/${c.id}`);
        } else {
          const plano = s.planos.find(p => p.id === d.plano) || s.planos[0];
          const novo = { id: uid(), ...dados, criadoEm: new Date().toISOString(), cadastradoPor: user.id, cadastradoPorNome: user.nome, loan: buildLoan(plano, d.venc, d.periodicidade) };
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
      <a class="btn" href="#/editar/${c.id}">${ico('edit')}<span class="hide-sm">Editar</span></a>
      ${isAdmin() ? `<button class="btn danger" id="del">${ico('trash')}</button>` : ''}`,
    html: `
    <div class="card card-pad rise">
      <div class="profile"><div class="avatar">${esc(initials(c.nome))}</div><div style="flex:1"><h2>${esc(c.nome)}</h2><div class="muted">${esc(c.cpf)}${c.telefone ? ' · ' + esc(c.telefone) : ''}</div></div>${LOAN_BADGE[i.status]}</div>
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

/* ---------- Cobrança ---------- */
let cobTab = 'atrasada';
function viewCobranca() {
  const t = todayISO();
  const all = allInstallments().filter(x => !x.it.pago);
  const groups = {
    atrasada: all.filter(x => x.st === 'atrasada'),
    hoje: all.filter(x => x.st === 'hoje'),
    semana: all.filter(x => x.st === 'pendente' && daysBetween(t, x.it.venc) <= 7),
    todas: all,
  };
  const labels = { atrasada: 'Atrasadas', hoje: 'Vencem hoje', semana: 'Próximos 7 dias', todas: 'Todas em aberto' };
  const sum = a => a.reduce((s, x) => s + x.it.valor, 0);
  const rows = () => {
    const list = [...groups[cobTab]].sort((a, b) => a.it.venc.localeCompare(b.it.venc));
    if (!list.length) return `<tr><td colspan="6">${emptyHTML('check', 'Tudo em ordem por aqui', 'Nenhuma parcela nesta lista.')}</td></tr>`;
    return list.map(x => {
      const wa = waLink(x.c, x.it);
      const dias = daysBetween(x.it.venc, t);
      return `<tr><td><a class="cell-user" href="#/cliente/${x.c.id}"><div class="avatar">${esc(initials(x.c.nome))}</div><div><b>${esc(x.c.nome)}</b><span>${esc(x.c.telefone || x.c.cpf)}</span></div></a></td>
        <td>${x.it.n}/${x.c.loan.qtd}</td><td>${fmtDate(x.it.venc)}</td>
        <td>${x.st === 'atrasada' ? `<span class="badge b-bad">${dias} dia(s)</span>` : ST_BADGE[x.st]}</td>
        <td class="num"><b>${brl(x.it.valor)}</b></td>
        <td><div class="row-actions">${wa ? `<a class="btn sm wa" target="_blank" rel="noopener" href="${wa}">${ico('whats')}<span class="hide-sm">WhatsApp</span></a>` : ''}
        <button class="btn sm ok" data-pay="${x.c.id}:${x.it.n}">${ico('check')}Receber</button></div></td></tr>`;
    }).join('');
  };
  const kpi = (k, icon, cls = '') => `<div class="card kpi rise ${cls}"><div class="k-label"><span class="k-ico">${ico(icon)}</span>${labels[k]}</div><div class="k-value">${brl(sum(groups[k]))}</div><div class="k-foot">${groups[k].length} parcela(s)</div></div>`;
  return {
    title: 'Cobrança', sub: 'Parcelas em aberto, atrasos e lembretes por WhatsApp',
    html: `<div class="grid g-kpi">${kpi('atrasada', 'alert', 'feature')}${kpi('hoje', 'clock')}${kpi('semana', 'bell')}${kpi('todas', 'wallet')}</div>
    <div class="card mt rise"><div class="toolbar"><div class="tabs" id="tabs">${Object.keys(groups).map(k => `<button data-k="${k}" class="${k === cobTab ? 'active' : ''}">${labels[k]}<span class="count">${groups[k].length}</span></button>`).join('')}</div></div>
      <div class="table-wrap"><table><thead><tr><th>Cliente</th><th>Parcela</th><th>Vencimento</th><th>Situação</th><th class="num">Valor</th><th></th></tr></thead><tbody id="rows">${rows()}</tbody></table></div></div>`,
    mount() {
      const bind = () => $$('[data-pay]').forEach(b => { b.onclick = () => { const [cid, n] = b.dataset.pay.split(':'); payModal(db.clients.find(c => c.id === cid), +n); }; });
      bind();
      $$('#tabs button').forEach(b => { b.onclick = () => { cobTab = b.dataset.k; $$('#tabs button').forEach(x => x.classList.toggle('active', x === b)); $('#rows').innerHTML = rows(); bind(); }; });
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
        <div class="field c-3"><label>Periodicidade padrão</label><select name="periodicidade">${Object.entries(PERIODOS).map(([k, l]) => `<option value="${k}" ${k === s.periodicidade ? 'selected' : ''}>${l}</option>`).join('')}</select></div></div></div>
      <div class="card card-pad rise"><div class="section-title"><span class="n">2</span><div><h3>Formas de pagamento</h3><p>Valem para novos contratos; contratos existentes não mudam</p></div></div>${planRows}
        <div style="display:flex;justify-content:flex-end"><button class="btn primary">${ico('check')}Salvar configurações</button></div></div>
      <div class="card card-pad rise"><div class="section-title"><span class="n">3</span><div><h3>Backup dos dados</h3><p>${REMOTE ? 'Os dados estão no banco online. Um backup extra de vez em quando é sempre bom.' : 'Os dados ficam neste navegador. Faça backups com frequência.'}</p></div></div>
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
        Object.assign(s, { empresa: d.empresa.trim() || s.empresa, valorEmprestimo: valor, periodicidade: d.periodicidade, planos });
        render(); persist(api.saveSettings(), 'Configurações salvas.');
      };
      $('#exp').onclick = () => {
        const blob = new Blob([JSON.stringify({ ...db, users: db.users.map(({ salt, hash, ...u }) => (REMOTE ? u : { ...u, salt, hash })) }, null, 2)], { type: 'application/json' });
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
  try { await api.init(); }
  catch (e) {
    $('#app').innerHTML = `<div class="boot"><div class="card card-pad" style="max-width:460px;text-align:center"><h3 class="serif" style="font-weight:400;font-size:22px">Não foi possível conectar</h3><p class="muted">${esc(friendly(e))}</p><button class="btn primary" onclick="location.reload()">Tentar novamente</button></div></div>`;
    return;
  }
  render();
})();
