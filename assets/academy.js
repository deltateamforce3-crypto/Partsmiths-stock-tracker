/* Partsmith Markets — Money Academy (HackOut · Finance track).
   Four tools that sit on top of the market dashboard:
     • Explain mode   (literacy)    plain-English definitions on the jargon all over the page
     • Hype check     (security)    a pump-and-dump warning meter per stock, plus a scam-tip checker
     • Practice       (access)      a $10,000 paper-money portfolio with fractional shares, scored vs. the S&P 500
     • Start small    (opportunity) what $25 a month can grow into, and what fees cost you
   Everything runs in the browser. The practice portfolio is saved in this browser and, when the
   visitor is logged in, to their account (Firestore users/{uid}.practice) so it follows them.
   Reads prices from app.js through window.pmApp; app.js fires pm:sheet / pm:insp after each render. */

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const usd = (n, d = 2) => n == null || !isFinite(n) ? '—' : (n < 0 ? '−' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const usd0 = n => usd(n, 0);
const pctTxt = n => n == null || !isFinite(n) ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2) + '%';
const cls = n => n == null ? 'flat' : n > 0 ? 'up' : n < 0 ? 'down' : 'flat';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const app = () => window.pmApp;
const D = () => app() && app().data;
const toast = msg => app() ? app().toast(msg) : console.log(msg);

const SRC = {
  pump: { name: 'SEC Investor.gov — Pump and Dump Schemes', url: 'https://www.investor.gov/protect-your-investments/fraud/types-fraud/pump-and-dump-schemes' },
  social: { name: 'SEC Investor.gov — Social Media Stock Scams', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/social-media-stock-scams' },
  ramp: { name: 'SEC Investor.gov — Pump and Dump Schemes Fueled by Relationship Investment Scams', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-alerts/pump-and-dump-schemes-fueled-relationship-investment-scams-investor-alert' },
  finraFlags: { name: 'FINRA — Watch for Red Flags', url: 'https://www.finra.org/investors/protect-your-money/watch-red-flags' },
  finraCrowd: { name: 'FINRA — Following the Crowd: Investing and Social Media', url: 'https://www.finra.org/investors/insights/following-crowd-investing-and-social-media' },
  finraGroups: { name: 'FINRA — Social Media "Investment Group" Imposter Scams', url: 'https://www.finra.org/investors/insights/investment-group-imposter-scams' },
  fraud: { name: 'SEC Investor.gov — What You Can Do to Avoid Investment Fraud', url: 'https://www.investor.gov/fraud' },
  brokercheck: { name: 'FINRA BrokerCheck — look up a broker or firm', url: 'https://brokercheck.finra.org/' },
  edgar: { name: 'SEC EDGAR — search company filings', url: 'https://www.sec.gov/edgar/search/' },
  tcr: { name: 'SEC — Report a tip or complaint', url: 'https://www.sec.gov/tcr' },
  compound: { name: 'SEC Investor.gov — Compound Interest Calculator', url: 'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator' },
  fees: { name: 'SEC Investor.gov — How Fees and Expenses Affect Your Portfolio', url: 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated' },
  glossary: { name: 'SEC Investor.gov — Glossary', url: 'https://www.investor.gov/introduction-investing/investing-basics/glossary' },
};
const link = k => `<a href="${esc(SRC[k].url)}" target="_blank" rel="noopener">${esc(SRC[k].name.split(' — ')[0])}: ${esc(SRC[k].name.split(' — ')[1] || '')}</a>`;
const shortLink = k => `<a href="${esc(SRC[k].url)}" target="_blank" rel="noopener" title="${esc(SRC[k].name)}">${esc(SRC[k].name.split(' — ')[0])}</a>`;

// ============================================================ prices
function rowOf(sym) {
  const d = D(); if (!d) return null;
  const w = d.watchlist.find(x => x.sym === sym);
  if (w) return w;
  const i = d.indices.find(x => x.sym === sym);
  if (i) return { sym: i.sym, name: i.name, px: i.last, pct: i.pct };
  return null;
}
const priceOf = sym => { const r = rowOf(sym); return r && r.px != null ? r.px : null; };
function universe() {
  const d = D(); if (!d) return [];
  const seen = new Set(), out = [];
  for (const r of [...d.indices.map(i => ({ sym: i.sym, name: i.name, px: i.last })), ...d.watchlist]) {
    if (r.px == null || seen.has(r.sym)) continue; seen.add(r.sym); out.push({ sym: r.sym, name: r.name, px: r.px });
  }
  return out;
}

// ============================================================ 1. HYPE CHECK (security)
// A transparent rule, not a fraud detector: it measures how much a price may be riding on attention
// rather than on the business, using the signals the SEC and FINRA say pump-and-dump promoters exploit
// (social-media buzz, sudden price spikes, small companies with little public information, low prices).
function parseMcap(w) {
  if (w.mcap) return +w.mcap;   // millions of USD from the updater
  const f = (w.facts || []).find(x => x[0] === 'Mkt cap'); if (!f) return null;
  const m = /\$([\d.]+)\s*([TBM])/.exec(f[1]); if (!m) return null;
  return +m[1] * ({ T: 1e6, B: 1e3, M: 1 })[m[2]];
}
function redditOf(w) {
  if (w.reddit) return w.reddit;
  const f = (w.facts || []).find(x => x[0] === 'Reddit 24h'); if (!f) return null;
  const m = /#(\d+)\s*·\s*([\d,]+)/.exec(f[1]); if (!m) return null;
  const r = { rank: +m[1], mentions: +m[2].replace(/,/g, '') };
  const p = (D().picks || []).find(p => p.sym === w.sym);   // pick write-ups carry the 24h change
  const c = p && p.thesis.map(t => /([+−-][\d.]+)% vs\. 24h earlier/.exec(t)).find(Boolean);
  if (c) r.change = parseFloat(c[1].replace('−', '-'));
  return r;
}
function hype(w) {
  const flags = [];
  const add = (pts, text) => flags.push({ pts, text });
  const rd = redditOf(w), mcap = parseMcap(w), mv = Math.abs(w.pct || 0);
  const change = rd && (rd.change != null ? rd.change : rd.prev ? (rd.mentions / rd.prev - 1) * 100 : null);
  if (change != null && change >= 200) add(30, `Reddit mentions are up ${Math.round(change)}% in 24 hours — attention is exploding.`);
  else if (change != null && change >= 50) add(18, `Reddit mentions are up ${Math.round(change)}% in 24 hours.`);
  if (rd && rd.rank <= 5) add(10, `One of the 5 most-discussed stocks on Reddit (#${rd.rank}).`);
  else if (rd && rd.rank <= 25) add(5, `In Reddit's 25 most-discussed stocks (#${rd.rank}).`);
  if ((w.tags || []).includes('social')) add(8, 'Trending on social media right now.');
  if (mv >= 15) add(25, `Moved ${mv.toFixed(1)}% today. Spikes this big are what pump-and-dump schemes create.`);
  else if (mv >= 8) add(15, `Moved ${mv.toFixed(1)}% today, far more than a normal day.`);
  else if (mv >= 4) add(7, `Moved ${mv.toFixed(1)}% today.`);
  if (mcap != null && mcap < 300) add(30, `Microcap (about ${usd0(mcap)}M). The SEC says these are most vulnerable to pump-and-dumps because little public information exists.`);
  else if (mcap != null && mcap < 2000) add(18, `Small company (about ${usd(mcap / 1000, 1)}B), so a crowd can move it more easily.`);
  else if (mcap != null && mcap < 10000) add(8, `Mid-size company (about ${usd(mcap / 1000, 1)}B).`);
  if (w.px != null && w.px < 5) add(15, `Trades under $5 a share, like a penny stock.`);
  let score = flags.reduce((a, f) => a + f.pts, 0);
  if (mcap != null && mcap >= 200000) { score -= 10; flags.push({ pts: -10, text: 'Very large company: it would take enormous money to push the price around.' }); }
  score = Math.max(0, Math.min(100, score));
  const level = score >= 70 ? 'extreme' : score >= 45 ? 'alert' : score >= 20 ? 'buzz' : 'calm';
  return { score, level, flags, label: { calm: 'Calm', buzz: 'Buzzing', alert: 'Hype alert', extreme: 'Extreme hype' }[level] };
}
const meter = h => `<span class="hype-meter ${h.level}" title="Hype check: ${h.score}/100"><i style="width:${h.score}%"></i></span>`;
const hypeChip = w => { const h = hype(w); return `<button type="button" class="hype-chip ${h.level}" data-hype="${esc(w.sym)}" title="Hype check: ${h.score}/100. Click to see why.">${meter(h)}<span>${h.label}</span></button>`; };

const SCAM_QS = [
  ['guarantee', 'It promises big or "guaranteed" returns with little or no risk.', 3],
  ['urgent', 'You\'re told to buy right now, before it\'s "too late".', 2],
  ['unsolicited', 'It came from a stranger: a DM, text, ad, or a group chat you were added to.', 2],
  ['group', 'You were invited into a private "investment group" or "club" (WhatsApp, Telegram, Discord…).', 3],
  ['influencer', 'An influencer or account is hyping it without saying whether they\'re paid or own shares.', 2],
  ['secret', 'It\'s pitched as insider or "secret" information.', 3],
  ['crowd', 'The pitch is mostly about how many other people are buying.', 1],
  ['tinyco', 'You can\'t find the company\'s filings, or it\'s a tiny company you\'d never heard of.', 2],
  ['pay', 'You\'re asked to send money by crypto, gift cards, wire, or to a new app or "platform".', 3],
  ['nolicense', 'The person can\'t be found on BrokerCheck or Investor.gov\'s professional search.', 3],
];
function scamVerdict(checked) {
  const pts = SCAM_QS.filter(q => checked.includes(q[0])).reduce((a, q) => a + q[2], 0);
  if (!checked.length) return { level: 'calm', title: 'Tick anything that matches the tip you saw.', body: 'Even with no red flags, check the company\'s filings and the seller\'s registration before you invest.' };
  if (pts >= 6 || checked.includes('pay') || checked.includes('group')) return { level: 'extreme', title: 'Stop. This has the hallmarks of an investment scam.', body: 'Don\'t send money or move to another app. The SEC and FINRA describe these exact patterns in pump-and-dump and "investment group" scams. If you\'ve already paid, report it.' };
  if (pts >= 3) return { level: 'alert', title: 'High risk. Verify everything before you act.', body: 'Several red flags line up. Look up the seller on BrokerCheck, read the company\'s filings on EDGAR, and never decide based only on social media.' };
  return { level: 'buzz', title: 'Some caution needed.', body: 'One red flag isn\'t proof of fraud, but it\'s a reason to slow down and do your own research.' };
}

function hypeSection() {
  const d = D();
  const rows = d.watchlist.filter(w => w.px != null).map(w => ({ w, h: hype(w) })).sort((a, b) => b.h.score - a.h.score).slice(0, 6);
  const checked = store.get('pm-scamcheck', []);
  const v = scamVerdict(checked);
  return `
    <div class="card-head">
      <div><div class="eyebrow">Security · protect your money</div><h2>Hype check &amp; scam radar</h2></div>
      <div class="sub">Built on SEC and FINRA fraud warnings. Not an accusation, just a reason to slow down.</div>
    </div>
    <div class="hype-grid">
      <div class="hype-col">
        <h3>Most-hyped stocks right now</h3>
        <p class="note">Each stock gets a 0–100 <b>hype score</b> from today's price spike, Reddit and social buzz, company size and share price. A high score means the price may be riding on attention more than on the business.</p>
        <ol class="hype-list">${rows.map(({ w, h }) => `
          <li><button type="button" class="hype-row" data-hype="${esc(w.sym)}">
            <span class="sym">${esc(w.sym)}</span><span class="nm">${esc(w.name)}</span>
            ${meter(h)}<span class="hype-n ${h.level}">${h.score}</span><span class="hype-l ${h.level}">${h.label}</span>
          </button></li>`).join('')}</ol>
        <p class="note">Click a stock to see each warning sign. Pump-and-dump schemes can happen even with stocks on major exchanges (${shortLink('ramp')}).</p>
      </div>
      <div class="hype-col">
        <h3>Got a stock tip online? Check it.</h3>
        <form class="scam-form" id="scamForm">
          ${SCAM_QS.map(([k, q]) => `<label class="scam-q"><input type="checkbox" name="${k}" ${checked.includes(k) ? 'checked' : ''}><span>${esc(q)}</span></label>`).join('')}
        </form>
        <div class="scam-verdict ${v.level}" id="scamVerdict" aria-live="polite"><b>${esc(v.title)}</b><p>${esc(v.body)}</p></div>
        <div class="scam-tools">
          <a class="btn sm" href="${SRC.brokercheck.url}" target="_blank" rel="noopener">Check a seller on BrokerCheck</a>
          <a class="btn sm" href="${SRC.edgar.url}" target="_blank" rel="noopener">Find company filings (EDGAR)</a>
          <a class="btn sm" href="${SRC.tcr.url}" target="_blank" rel="noopener">Report a scam to the SEC</a>
        </div>
      </div>
    </div>
    <div class="card-body note acad-src">Sources: ${['pump', 'social', 'finraFlags', 'finraGroups', 'fraud'].map(link).join(' · ')}</div>`;
}
function bindHype(sec) {
  const form = sec.querySelector('#scamForm');
  if (form) form.onchange = () => {
    const checked = [...form.querySelectorAll('input:checked')].map(i => i.name);
    store.set('pm-scamcheck', checked);
    const v = scamVerdict(checked), box = sec.querySelector('#scamVerdict');
    box.className = 'scam-verdict ' + v.level; box.innerHTML = `<b>${esc(v.title)}</b><p>${esc(v.body)}</p>`;
  };
}

// hype breakdown popover (from any [data-hype] button)
let hypeDlg;
function openHype(sym) {
  const w = rowOf(sym); if (!w) return;
  const h = hype(w);
  if (!hypeDlg) {
    hypeDlg = document.createElement('dialog'); hypeDlg.className = 'acad-dlg'; document.body.appendChild(hypeDlg);
    hypeDlg.addEventListener('click', e => { if (e.target === hypeDlg || e.target.closest('[data-close]')) hypeDlg.close(); });
  }
  hypeDlg.innerHTML = `
    <div class="eyebrow">Hype check</div>
    <h2>${esc(w.sym)} · ${esc(w.name)}</h2>
    <div class="hype-big ${h.level}">${meter(h)}<b>${h.score}/100</b><span>${h.label}</span></div>
    ${h.flags.length ? `<ul class="hype-flags">${h.flags.map(f => `<li class="${f.pts < 0 ? 'good' : ''}"><span class="pts">${f.pts > 0 ? '+' : '−'}${Math.abs(f.pts)}</span>${esc(f.text)}</li>`).join('')}</ul>`
      : '<p class="note">No warning signs today: a normal-sized move, no social-media surge, and a company big enough that a crowd can\'t easily push it around.</p>'}
    <p class="note"><b>What to do with this:</b> a high score isn't proof of fraud. It means the price may be moving on attention, and attention can vanish overnight. Before buying, read what the company actually does and how it makes money, and never buy just because others are.</p>
    <p class="note acad-src">${['pump', 'finraCrowd'].map(link).join(' · ')}</p>
    <div class="btn-row"><span style="flex:1"></span><button class="btn primary" type="button" data-close>Got it</button></div>`;
  hypeDlg.showModal();
}
document.addEventListener('click', e => { const b = e.target.closest('[data-hype]'); if (b) { e.preventDefault(); e.stopPropagation(); openHype(b.dataset.hype); } }, true);

// ============================================================ 2. PRACTICE PORTFOLIO (access)
const START_CASH = 10000;
const REASONS = [
  ['research', 'I read about the company and like its business'],
  ['study', 'It\'s on today\'s study list'],
  ['longterm', 'I want to hold it for years'],
  ['diversify', 'To spread my money out (diversify)'],
  ['buzz', 'Lots of people online are talking about it'],
  ['fomo', 'It\'s going up fast and I don\'t want to miss out'],
  ['test', 'Just trying it out'],
];
function freshPortfolio() {
  return { v: 1, cash: START_CASH, startedAt: new Date().toISOString(), startSPY: priceOf('SPY'), pos: {}, log: [], updatedAt: new Date().toISOString() };
}
let P = store.get('pm-practice', null);
let syncTimer = null, acctUser = null;
function savePractice() {
  P.updatedAt = new Date().toISOString();
  store.set('pm-practice', P);
  clearTimeout(syncTimer);
  if (acctUser && window.pmAccount) syncTimer = setTimeout(() => window.pmAccount.save({ practice: P }), 1200);
}
function onAccount(user, prefs) {
  acctUser = user || null;
  const remote = prefs && prefs.practice;
  if (acctUser && remote && (!P || (remote.updatedAt || '') > (P.updatedAt || ''))) { P = remote; store.set('pm-practice', P); renderPractice(true); }
  else if (acctUser && P && (!remote || (P.updatedAt || '') > (remote.updatedAt || ''))) savePractice();
  renderPracticeAccountNote();
}
document.addEventListener('pm:account', e => onAccount(e.detail && e.detail.user, e.detail && e.detail.prefs));

function portfolioValue() {
  let invested = 0, cost = 0;
  for (const [s, p] of Object.entries(P.pos)) { const px = priceOf(s) ?? p.last ?? p.avg; invested += p.sh * px; cost += p.sh * p.avg; }
  return { invested, cost, total: P.cash + invested };
}
function coach(sym, reason, dollars) {
  const w = rowOf(sym), h = w ? hype(w) : null, v = portfolioValue();
  const after = ((P.pos[sym] ? P.pos[sym].sh * priceOf(sym) : 0) + dollars) / v.total * 100;
  const notes = [];
  if ((reason === 'buzz' || reason === 'fomo') && h && h.score >= 45) notes.push(`⚠ You're buying because of the buzz, and ${sym}'s hype score is ${h.score}/100. This is exactly the pattern pump-and-dump schemes rely on. In real life, wait a day and research first.`);
  else if (reason === 'buzz' || reason === 'fomo') notes.push('Buying because others are, or because it\'s rising fast, is the most common way beginners lose money. FINRA\'s advice: check your emotions at the door.');
  if (after > 25) notes.push(`This puts about ${Math.round(after)}% of your money in one stock. Many beginners keep any single stock much smaller so one bad pick can't sink them.`);
  if (reason === 'diversify' && /^(SPY|DIA|QQQ|IWM)$/.test(sym)) notes.push(`Good thinking: one share of ${sym} spreads your money across many companies at once.`);
  if (reason === 'longterm') notes.push('Long-term holders don\'t have to react to every daily swing, and profits on investments held over a year are usually taxed at lower rates.');
  return notes;
}
function trade(side, sym, dollars, reason) {
  const px = priceOf(sym);
  if (px == null) return toast(`No price for ${sym} right now`);
  dollars = Math.round(dollars * 100) / 100;
  if (side === 'buy' && !(dollars >= 1)) return toast('Enter at least $1');
  if (!(dollars > 0)) return toast('Enter an amount');
  if (side === 'buy') {
    if (dollars > P.cash + 0.005) return toast(`You only have ${usd(P.cash)} of practice cash`);
    const sh = dollars / px, p = P.pos[sym] || { sh: 0, avg: 0 };
    p.avg = (p.sh * p.avg + dollars) / (p.sh + sh); p.sh += sh; p.last = px;
    P.pos[sym] = p; P.cash -= dollars;
  } else {
    const p = P.pos[sym]; if (!p) return toast(`You don't own any ${sym}`);
    const sh = Math.min(p.sh, dollars / px), got = sh * px;
    p.sh -= sh; P.cash += got; if (p.sh < 1e-6) delete P.pos[sym];
    dollars = got;
  }
  const notes = side === 'buy' ? coach(sym, reason, 0) : [];
  P.log.unshift({ t: new Date().toISOString(), side, sym, usd: dollars, px, why: reason, notes });
  P.log = P.log.slice(0, 50);
  savePractice(); renderPractice(true);
  toast(`${side === 'buy' ? 'Bought' : 'Sold'} ${usd(dollars)} of ${sym} (practice)`);
  return notes;
}
function practiceStats() {
  const v = portfolioValue(), ret = (v.total / START_CASH - 1) * 100;
  const spyNow = priceOf('SPY'), spyRet = P.startSPY && spyNow ? (spyNow / P.startSPY - 1) * 100 : null;
  const biggest = Object.entries(P.pos).map(([s, p]) => [s, p.sh * (priceOf(s) ?? p.avg) / v.total * 100]).sort((a, b) => b[1] - a[1])[0];
  return { ...v, ret, spyRet, biggest };
}
function practiceHTML() {
  if (!P) P = freshPortfolio();
  const st = practiceStats(), pos = Object.entries(P.pos);
  const U = universe();
  const sel = store.get('pm-practice-sym', (D().picks[0] || {}).sym || 'SPY');
  const lesson = st.spyRet == null || !pos.length ? '' : Math.abs(st.ret - st.spyRet) < 0.01 ? 'So far you\'re even with the S&P 500. Come back after the next price update to see who\'s ahead.' : st.ret > st.spyRet
    ? `You're beating the S&P 500 by ${(st.ret - st.spyRet).toFixed(2)} points. Over many years, most professional stock pickers don't.`
    : pos.length ? `An S&P 500 index fund (SPY) would have done ${(st.spyRet - st.ret).toFixed(2)} points better. That's why many investors start with index funds.` : '';
  return `
    <div class="card-head">
      <div><div class="eyebrow">Access · practice with zero risk</div><h2>Practice portfolio</h2></div>
      <div class="sub">$10,000 of pretend money at real market prices. Buy as little as $1 with fractional shares. <span id="practiceAcct"></span></div>
    </div>
    <div class="practice">
      <div class="pr-stats">
        <div class="stat"><div class="k">Total value</div><div class="v">${usd(st.total)}</div><div class="${cls(st.ret)}" style="font-family:var(--font-tech)">${pctTxt(st.ret)} since you started</div></div>
        <div class="stat"><div class="k">Cash left</div><div class="v">${usd(P.cash)}</div><div class="note">${Math.round(P.cash / st.total * 100)}% not invested</div></div>
        <div class="stat"><div class="k">S&amp;P 500 (SPY) same period</div><div class="v ${cls(st.spyRet)}">${pctTxt(st.spyRet)}</div><div class="note">Your benchmark</div></div>
        <div class="stat"><div class="k">Biggest holding</div><div class="v">${st.biggest ? esc(st.biggest[0]) : '—'}</div><div class="note">${st.biggest ? Math.round(st.biggest[1]) + '% of your money' : 'Nothing bought yet'}</div></div>
      </div>
      ${lesson ? `<p class="pr-lesson">${esc(lesson)}</p>` : ''}
      <form class="pr-trade" id="prForm">
        <label class="field"><span>Stock or fund</span><select id="prSym">${U.map(u => `<option value="${esc(u.sym)}" ${u.sym === sel ? 'selected' : ''}>${esc(u.sym)} · ${esc(u.name)} · ${usd(u.px)}</option>`).join('')}</select></label>
        <label class="field"><span>Amount ($)</span><input id="prAmt" type="number" min="1" step="any" value="${store.get('pm-practice-amt', 100)}" inputmode="decimal"></label>
        <label class="field grow"><span>Why are you buying? (be honest)</span><select id="prWhy">${REASONS.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join('')}</select></label>
        <div class="pr-btns"><button class="btn primary" type="submit" value="buy">Buy</button><button class="btn" type="submit" value="sell">Sell</button></div>
        <div class="pr-quote note" id="prQuote"></div>
      </form>
      <div class="pr-coach" id="prCoach" aria-live="polite"></div>
      ${pos.length ? `<div class="scroll"><table class="pr-table">
        <thead><tr><th>Holding</th><th class="n">Shares</th><th class="n">Avg cost</th><th class="n">Price</th><th class="n">Value</th><th class="n">Gain / loss</th><th></th></tr></thead>
        <tbody>${pos.map(([s, p]) => { const px = priceOf(s) ?? p.avg, val = p.sh * px, gl = val - p.sh * p.avg; const w = rowOf(s); return `<tr>
          <td><b class="tick">${esc(s)}</b> ${w ? hypeChip(w) : ''}</td><td class="n">${p.sh.toFixed(4)}</td><td class="n">${usd(p.avg)}</td><td class="n">${usd(px)}</td><td class="n">${usd(val)}</td>
          <td class="n ${cls(gl)}">${usd(gl)} (${pctTxt((px / p.avg - 1) * 100)})</td>
          <td><button type="button" class="btn sm" data-sellall="${esc(s)}">Sell all</button></td></tr>`; }).join('')}</tbody></table></div>`
        : '<p class="note pr-empty">No holdings yet. Try buying $100 of SPY (an S&amp;P 500 fund) and $100 of one of today\'s study picks, then compare them over the next week.</p>'}
      ${P.log.length ? `<details class="pr-log"><summary>Trade journal (${P.log.length})</summary><ol>${P.log.slice(0, 15).map(l => `<li><span class="note">${new Date(l.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span> ${l.side === 'buy' ? 'Bought' : 'Sold'} <b>${usd(l.usd)}</b> of <b>${esc(l.sym)}</b> at ${usd(l.px)}${l.why ? ` · <i>${esc((REASONS.find(r => r[0] === l.why) || [, ''])[1])}</i>` : ''}</li>`).join('')}</ol></details>` : ''}
      <div class="pr-foot note">Practice trades use the latest price on this page${D().mode === 'auto' ? ' (hourly on trading days, or live with a Finnhub key)' : ''}. Real trades can fill at a different price. <button type="button" class="linkbtn" id="prReset">Start over with $10,000</button></div>
    </div>`;
}
let practiceSec;
function renderPractice(force) {
  if (!practiceSec || !D()) return;
  // don't rebuild under someone who is typing; the next render (or their trade) catches up
  if (!force && practiceSec.contains(document.activeElement) && document.activeElement.matches('input,select')) return;
  const open = practiceSec.querySelector('.pr-log') && practiceSec.querySelector('.pr-log').open;
  const coachHTML = practiceSec.querySelector('#prCoach') ? practiceSec.querySelector('#prCoach').innerHTML : '';
  practiceSec.innerHTML = practiceHTML();
  if (open) practiceSec.querySelector('.pr-log').open = true;
  practiceSec.querySelector('#prCoach').innerHTML = coachHTML;
  bindPractice(); renderPracticeAccountNote();
}
function renderPracticeAccountNote() {
  const n = practiceSec && practiceSec.querySelector('#practiceAcct'); if (!n) return;
  n.textContent = acctUser ? 'Saved to your account.' : 'Saved in this browser. Log in to keep it on every device.';
}
function bindPractice() {
  const f = practiceSec.querySelector('#prForm'), symSel = f.querySelector('#prSym'), amt = f.querySelector('#prAmt'), q = f.querySelector('#prQuote');
  const upd = () => {
    store.set('pm-practice-sym', symSel.value); store.set('pm-practice-amt', +amt.value || 100);
    const px = priceOf(symSel.value), a = +amt.value || 0;
    q.innerHTML = px ? `${usd(a)} buys <b>${(a / px).toFixed(4)}</b> shares of ${esc(symSel.value)} at ${usd(px)}.${a < px ? ' That\'s a <b>fractional share</b>: you own part of one share.' : ''}` : '';
  };
  symSel.onchange = upd; amt.oninput = upd; upd();
  f.onsubmit = e => {
    e.preventDefault();
    const side = (e.submitter && e.submitter.value) || 'buy';
    const sym = symSel.value, dollars = +amt.value, why = f.querySelector('#prWhy').value;
    const notes = side === 'buy' ? coach(sym, why, dollars) : [];
    const res = trade(side, sym, dollars, why);
    if (res !== undefined) practiceSec.querySelector('#prCoach').innerHTML = notes.map(n => `<p>${esc(n)}</p>`).join('');
  };
  practiceSec.querySelectorAll('[data-sellall]').forEach(b => b.onclick = () => { const s = b.dataset.sellall, p = P.pos[s]; if (p) trade('sell', s, p.sh * (priceOf(s) ?? p.avg) + 0.01, ''); });
  const reset = practiceSec.querySelector('#prReset');
  reset.onclick = () => {
    if (reset.dataset.confirm) { P = freshPortfolio(); savePractice(); renderPractice(true); toast('Practice portfolio reset to $10,000'); }
    else { reset.dataset.confirm = '1'; reset.textContent = 'Click again to confirm reset'; setTimeout(() => { if (reset.isConnected) { delete reset.dataset.confirm; reset.textContent = 'Start over with $10,000'; } }, 4000); }
  };
}
function practiceBuy(sym, dollars = 100) {
  if (!P) P = freshPortfolio();
  const notes = coach(sym, 'study', dollars);
  trade('buy', sym, dollars, 'study');
  const c = practiceSec && practiceSec.querySelector('#prCoach'); if (c) c.innerHTML = notes.map(n => `<p>${esc(n)}</p>`).join('');
}
document.addEventListener('click', e => { const b = e.target.closest('[data-practice]'); if (!b) return; e.preventDefault(); e.stopPropagation(); practiceBuy(b.dataset.practice, +b.dataset.amt || 100); }, true);

// ============================================================ 3. START SMALL (opportunity)
function grow(monthly, start, years, ratePct, feePct = 0) {
  const r = (ratePct - feePct) / 100 / 12; let bal = start; const pts = [start];
  for (let m = 1; m <= years * 12; m++) { bal = bal * (1 + r) + monthly; if (m % 12 === 0) pts.push(bal); }
  return pts;
}
function smallHTML() {
  const s = store.get('pm-startsmall', { monthly: 25, start: 0, years: 10, save: 3, stock: 7 });
  return `
    <div class="card-head">
      <div><div class="eyebrow">Opportunity · you don't need to be rich to start</div><h2>Start small: what could $${s.monthly} a month become?</h2></div>
      <div class="sub">Compound growth, side by side. Change any number.</div>
    </div>
    <div class="small">
      <form class="small-in" id="smallForm">
        <label class="field"><span>Each month ($)</span><input name="monthly" type="number" min="0" step="5" value="${s.monthly}"></label>
        <label class="field"><span>To start ($)</span><input name="start" type="number" min="0" step="50" value="${s.start}"></label>
        <label class="field"><span>Years</span><input name="years" type="number" min="1" max="50" value="${s.years}"></label>
        <label class="field"><span>Savings account rate (% a year)</span><input name="save" type="number" min="0" max="15" step="0.1" value="${s.save}"></label>
        <label class="field"><span>Stock index fund return (% a year)</span><input name="stock" type="number" min="-10" max="20" step="0.5" value="${s.stock}"></label>
      </form>
      <div class="small-out" id="smallOut"></div>
    </div>
    <div class="card-body note acad-src">The rates are examples you can change, not predictions. Savings accounts are usually insured; stock funds aren't, and they can lose money, especially over short periods. Check your own bank's rate. Fees use the same idea as ${shortLink('fees')}'s example. Double-check any plan with ${link('compound')}.</div>`;
}
function smallRender(sec) {
  const f = sec.querySelector('#smallForm'), o = sec.querySelector('#smallOut');
  const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, Math.max(k === 'stock' ? -10 : 0, +x || 0)]));
  v.years = Math.min(50, Math.max(1, Math.round(v.years) || 1));
  store.set('pm-startsmall', v);
  sec.querySelector('h2').textContent = `Start small: what could $${v.monthly.toLocaleString('en-US')} a month become?`;
  const put = v.start + v.monthly * 12 * v.years;
  const S = { saved: grow(v.monthly, v.start, v.years, 0), bank: grow(v.monthly, v.start, v.years, v.save), cheap: grow(v.monthly, v.start, v.years, v.stock, 0.05), pricey: grow(v.monthly, v.start, v.years, v.stock, 1.0) };
  const last = a => a[a.length - 1];
  const lines = [['saved', 'Under the mattress', 'var(--ink-3)'], ['bank', `Savings account (${v.save}%)`, 'var(--s3)'], ['pricey', `Stock fund with a 1% fee`, 'var(--s2)'], ['cheap', `Low-fee index fund (0.05% fee)`, 'var(--s1)']];
  const W = 520, H = 200, m = { l: 52, r: 10, t: 10, b: 22 }, max = Math.max(...Object.values(S).map(last), 1);
  const x = i => m.l + i * (W - m.l - m.r) / v.years, y = val => m.t + (1 - val / max) * (H - m.t - m.b);
  const step = Math.pow(10, Math.floor(Math.log10(max / 3))), tick = [1, 2, 5, 10].map(k => k * step).find(t => max / t <= 5) || step;
  let g = '';
  for (let t = 0; t <= max; t += tick) g += `<line x1="${m.l}" x2="${W - m.r}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${m.l - 6}" y="${y(t) + 4}" text-anchor="end">${t >= 1000 ? '$' + Math.round(t / 1000) + 'k' : '$' + Math.round(t)}</text>`;
  for (let i = 0; i <= v.years; i += Math.max(1, Math.round(v.years / 5))) g += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${i === 0 ? 'Now' : i + 'y'}</text>`;
  for (const [k, , c] of lines) g += `<polyline fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" ${k === 'saved' ? 'stroke-dasharray="4 4"' : ''} points="${S[k].map((val, i) => x(i) + ',' + y(val)).join(' ')}"/>`;
  const feeCost = last(S.cheap) - last(S.pricey), r72 = v.stock > 0 ? Math.round(72 / v.stock) : null;
  o.innerHTML = `
    <div class="legend">${lines.map(([k, l, c]) => `<span><i style="background:${c}"></i>${esc(l)}: <b>${usd0(last(S[k]))}</b></span>`).join('')}</div>
    <svg viewBox="0 0 ${W} ${H}" class="small-chart" role="img" aria-label="Growth of ${usd0(v.monthly)} a month over ${v.years} years">${g}</svg>
    <ul class="small-facts">
      <li>You'd put in <b>${usd0(put)}</b>. In a low-fee index fund at ${v.stock}% a year, growth on top of that would add about <b>${usd0(last(S.cheap) - put)}</b>, because returns earn returns (compounding).</li>
      ${feeCost > 1 ? `<li>A 1% yearly fee instead of 0.05% would cost you about <b>${usd0(feeCost)}</b> over ${v.years} years. Check a fund's <i>expense ratio</i> before you buy.</li>` : ''}
      ${r72 ? `<li><b>Rule of 72:</b> at ${v.stock}% a year, money roughly doubles every ${r72} years (72 ÷ ${v.stock}).</li>` : ''}
      <li>Many brokers sell <b>fractional shares</b>, so $${Math.max(1, Math.min(25, v.monthly || 25))} can buy part of a fund share. Try it in the practice portfolio.</li>
    </ul>`;
}

// ============================================================ 4. EXPLAIN MODE (literacy)
// Plain-English definitions, written for first-time investors. [pattern, title, body, caseSensitive]
const GLOSSARY = [
  ['Mkt cap|Market cap(?:italization)?', 'Market cap', 'What the whole company is worth on the stock market: share price × number of shares. Under about $300M is a "microcap", which is riskier.'],
  ['Day range', 'Day range', 'The lowest and highest prices the stock traded at today.'],
  ['Prev\\. close|previous close', 'Previous close', 'The price at the end of the last trading day. Today\'s gain or loss is measured from here.'],
  ['After hours', 'After-hours trading', 'Trading after the 4 PM ET close. Fewer people trade then, so prices can jump around more and may not hold the next morning.', false],
  ['AH', 'AH (after hours)', 'The price in after-hours trading, after the 4 PM ET close.', true],
  ['ETFs?', 'ETF (exchange-traded fund)', 'A fund that trades like a single stock but holds many investments. One share of SPY spreads your money across about 500 companies.', true],
  ['index funds?', 'Index fund', 'A fund that simply holds every company in an index, like the S&P 500. Usually low fees and instant diversification.'],
  ['S&P 500', 'S&P 500', '500 large US companies. When people say "the market is up", they usually mean this index.', true],
  ['Dow', 'Dow Jones Industrial Average', '30 large, well-known US companies. Older and smaller than the S&P 500.', true],
  ['Nasdaq-100', 'Nasdaq-100', 'The 100 biggest non-financial companies on the Nasdaq exchange. Heavy in technology.', true],
  ['Russell 2000', 'Russell 2000', '2,000 smaller US companies. It often swings more than the big-company indexes.', true],
  ['Bullish', 'Bullish', 'Expecting prices to rise. (Think of a bull pushing its horns up.)'],
  ['Bearish', 'Bearish', 'Expecting prices to fall. (Think of a bear swiping down.)'],
  ['Catalyst', 'Catalyst', 'An event that could move a stock: an earnings report, a product launch, a lawsuit, big news.'],
  ['Price action', 'Price action', 'How the stock\'s price moved today, here compared with the whole market (SPY).'],
  ['Relative strength', 'Relative strength', 'A stock doing better than the overall market. It shows demand, but momentum can reverse quickly.'],
  ['earnings', 'Earnings', 'A company\'s profit, reported every 3 months. Stocks can jump or drop sharply on the day of the report.'],
  ['Buy or Strong Buy|analysts?', 'Analyst ratings', 'Researchers at banks and brokers rate stocks Buy, Hold or Sell. Useful as one input, but they tend to be optimistic and are often wrong.'],
  ['Treasuries', 'Treasuries', 'Loans you make to the US government. When interest rates rise, the prices of existing long-term Treasuries fall.'],
  ['Fear & Greed', 'Fear & Greed Index', 'CNN\'s 0–100 gauge of how scared or greedy investors are acting. Extreme readings often come before reversals.'],
  ['expense ratio', 'Expense ratio', 'The yearly fee a fund charges, as a % of what you invest. 0.05% costs $5 a year per $10,000; 1% costs $100.'],
  ['diversif(?:y|ication)', 'Diversification', 'Spreading money across many investments so one bad pick can\'t sink you.'],
  ['fractional shares?', 'Fractional share', 'Part of one share. It lets you invest $5 in a stock that costs $500.'],
  ['compounding', 'Compounding', 'Earning returns on your past returns, so growth speeds up over time.'],
  ['pump-and-dumps?|pump and dump', 'Pump and dump', 'A scam: promoters hype a stock to push its price up, sell their shares at the top, and the price collapses on everyone else.'],
  ['Microcap', 'Microcap', 'A very small public company, under about $300M. The SEC says these are the most common targets of pump-and-dump schemes.'],
  ['volatil(?:e|ity)', 'Volatility', 'How much and how fast a price swings. High volatility means bigger gains and bigger losses.'],
  ['Mega-cap', 'Mega-cap', 'The very largest companies, worth hundreds of billions of dollars or more.'],
];
const GL = GLOSSARY.map(([p, title, body, cs]) => ({ re: new RegExp(`(?<![\\w&-])(?:${p})(?![\\w-])`, cs ? '' : 'i'), title, body }));
let explainOn = store.get('pm-explain', true);
const SKIP = 'a,button,input,select,textarea,option,.gl,svg,code,kbd,.pick-sym,.wl-sym,.tick,.acad-dlg,.gl-pop,h1,.eyebrow,script,style';
function annotate(rootEl) {
  if (!explainOn || !rootEl) return;
  const blocks = rootEl.matches('#insp, #ribbon') ? [rootEl] : [...rootEl.querySelectorAll(':scope > section, :scope > .card')];
  for (const block of blocks) {
    const used = new Set([...block.querySelectorAll('.gl')].map(g => g.dataset.term));
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT, { acceptNode: n => n.nodeValue.trim().length > 1 && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      let text = node.nodeValue, best = null;
      for (let i = 0; i < GL.length; i++) {
        if (used.has(String(i))) continue;
        const m = GL[i].re.exec(text);
        if (m && (!best || m.index < best.m.index)) best = { i, m };
      }
      if (!best) continue;
      used.add(String(best.i));
      const after = node.splitText(best.m.index); after.splitText(best.m[0].length);
      const span = document.createElement('span');
      span.className = 'gl'; span.tabIndex = 0; span.dataset.term = best.i; span.setAttribute('role', 'button');
      span.setAttribute('aria-label', `${best.m[0]}: what does this mean?`);
      after.parentNode.replaceChild(span, after); span.appendChild(after);
    }
  }
}
function unannotate() { document.querySelectorAll('.gl').forEach(g => g.replaceWith(...g.childNodes)); }
const watched = ['#sheet', '#insp', '#ribbon'];
let mo = null, pending = false;
function annotateAll() {
  pending = false; if (!explainOn) return;
  if (mo) mo.disconnect();
  watched.forEach(s => annotate($(s)));
  if (mo) watched.forEach(s => { const el = $(s); if (el) mo.observe(el, { childList: true, subtree: true }); });
}
function startObserver() {
  mo = new MutationObserver(() => { if (!pending) { pending = true; requestAnimationFrame(annotateAll); } });
  annotateAll();
}
// popover
const pop = document.createElement('div');
pop.className = 'gl-pop'; pop.setAttribute('role', 'tooltip'); pop.hidden = true; document.body.appendChild(pop);
let popFor = null, popAt = 0;
function showPop(el) {
  const g = GL[+el.dataset.term]; if (!g) return;
  if (popFor !== el) popAt = Date.now();
  popFor = el;
  pop.innerHTML = `<b>${esc(g.title)}</b><p>${esc(g.body)}</p><a href="${SRC.glossary.url}" target="_blank" rel="noopener">More in the Investor.gov glossary</a>`;
  pop.hidden = false;
  const r = el.getBoundingClientRect(), pw = Math.min(300, innerWidth - 16);
  pop.style.width = pw + 'px';
  let left = Math.min(Math.max(8, r.left + r.width / 2 - pw / 2), innerWidth - pw - 8);
  let top = r.bottom + 8; const ph = pop.offsetHeight;
  if (top + ph > innerHeight - 8) top = r.top - ph - 8;
  pop.style.left = left + 'px'; pop.style.top = Math.max(8, top) + 'px';
}
function hidePop() { pop.hidden = true; popFor = null; }
// Touch screens fire fake mouse events after a tap; let taps (not those) open and close definitions.
let lastTouch = 0;
document.addEventListener('touchstart', () => { lastTouch = Date.now(); }, { capture: true, passive: true });
document.addEventListener('mouseover', e => { if (Date.now() - lastTouch < 800) return; const g = e.target.closest('.gl'); if (g && g !== popFor) showPop(g); else if (!g && popFor && !e.target.closest('.gl-pop')) hidePop(); });
document.addEventListener('focusin', e => { const g = e.target.closest('.gl'); if (g) showPop(g); });
document.addEventListener('click', e => { const g = e.target.closest('.gl'); if (g) { e.stopPropagation(); popFor === g && !pop.hidden && Date.now() - popAt > 600 ? hidePop() : showPop(g); } else if (!e.target.closest('.gl-pop')) hidePop(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') hidePop(); });
addEventListener('scroll', hidePop, true);

function setExplain(on) {
  explainOn = on; store.set('pm-explain', on);
  const b = $('#explainBtn'); if (b) b.setAttribute('aria-pressed', String(on));
  document.documentElement.classList.toggle('explain-on', on);
  if (on) annotateAll(); else { hidePop(); if (mo) mo.disconnect(); unannotate(); if (mo) watched.forEach(s => { const el = $(s); if (el) mo.observe(el, { childList: true, subtree: true }); }); }
}

// ============================================================ wiring into the dashboard
const LESSONS = {
  'Earnings catalyst': 'Earnings reports can move a stock 5–20% in a day, either way. Watch how it reacts compared with what was expected.',
  'News catalyst': 'News moves prices, but first moves often fade. Ask whether the headline changes how the company makes money.',
  'Relative strength': 'Rising while the market falls shows real demand, but momentum can reverse fast. Compare it with SPY over a week.',
  'Crowd favorite': 'Lots of buzz isn\'t the same as a good business. Check its hype score before trusting the crowd.',
  'Analyst favorite': 'Analysts tend to be optimistic and are often wrong. Treat ratings as one clue, not the answer.',
};
const sections = {};
function mk(id, html, bind) {
  let s = sections[id];
  if (!s) { s = document.createElement('section'); s.className = 'card acad'; s.id = id; sections[id] = s; s.innerHTML = html(); if (bind) bind(s); }
  return s;
}
function placeSections() {
  const sheet = $('#sheet'); if (!sheet || !D()) return;
  const picks = $('#picks', sheet), learn = $('#learn', sheet);
  const hypeSec = mk('hype', hypeSection, bindHype);
  if (!practiceSec) { practiceSec = document.createElement('section'); practiceSec.className = 'card acad'; practiceSec.id = 'practice'; sections.practice = practiceSec; }
  const small = mk('startsmall', smallHTML, s => { const f = s.querySelector('#smallForm'); f.oninput = () => smallRender(s); f.onsubmit = e => e.preventDefault(); smallRender(s); });
  const after = (ref, el) => ref ? ref.after(el) : sheet.appendChild(el);
  after(picks, practiceSec); after(picks, hypeSec); after(learn || practiceSec, small);
  // the hype list and practice prices follow the latest data (keep the scam checklist and calculator as typed)
  const list = hypeSec.querySelector('.hype-list'); if (list) { const tmp = document.createElement('div'); tmp.innerHTML = hypeSection(); hypeSec.querySelector('.hype-list').replaceWith(tmp.querySelector('.hype-list')); }
  renderPractice();
  // pick cards: rename to a study list, add a lesson, a hype chip and a practice button
  sheet.querySelectorAll('#picks .pick').forEach(card => {
    if (card.querySelector('.pick-lesson')) return;
    const sym = card.dataset.s, p = (D().picks || []).find(x => x.sym === sym), w = rowOf(sym);
    const risk = card.querySelector('.risk');
    const lesson = document.createElement('div'); lesson.className = 'pick-lesson';
    lesson.innerHTML = `<b>What this teaches</b> ${esc(LESSONS[p && p.role] || 'Study why this stock is moving before deciding anything.')}
      <div class="pick-acad">${w ? hypeChip(w) : ''}<button type="button" class="btn sm" data-practice="${esc(sym)}" data-amt="100">Practice-buy $100</button></div>`;
    if (risk) risk.before(lesson); else card.appendChild(lesson);
  });
  const h2 = $('#picks h2', sheet); if (h2) h2.textContent = '3 stocks to study today';
}
function augmentInspector() {
  const insp = $('#insp'), sym = ($('#inspFor') || {}).textContent; if (!insp || !sym || !D()) return;
  const w = rowOf(sym.trim()); if (!w || insp.querySelector('.acad-insp')) return;
  const h = hype(w), own = P && P.pos[w.sym];
  const box = document.createElement('div'); box.className = 'prop acad-insp';
  box.innerHTML = `<div class="prop-h">Beginner check</div>
    <div class="kv"><span class="k">Hype check</span><span class="v">${hypeChip(w)}</span>
    ${own ? `<span class="k">You own (practice)</span><span class="v">${own.sh.toFixed(4)} sh · ${usd(own.sh * (w.px ?? own.avg))}</span>` : ''}</div>
    <p style="padding-top:0"><button type="button" class="btn sm" data-practice="${esc(w.sym)}" data-amt="100">Practice-buy $100</button> <a href="#practice" class="note">Open practice portfolio</a></p>`;
  const first = insp.querySelector('.prop'); if (first) first.before(box); else insp.appendChild(box);
}

function addExplainButton() {
  const right = $('.appbar-right'); if (!right || $('#explainBtn')) return;
  const b = document.createElement('button');
  b.className = 'btn sm'; b.id = 'explainBtn'; b.type = 'button'; b.setAttribute('aria-pressed', String(explainOn));
  b.title = 'Explain mode: underlines investing jargon. Hover or tap a word to see what it means.';
  b.innerHTML = '<span class="ex-dot" aria-hidden="true">?</span>Explain';
  b.onclick = () => { setExplain(!explainOn); toast(explainOn ? 'Explain mode on: hover or tap an underlined word' : 'Explain mode off'); };
  right.prepend(b);
}

function boot() {
  addExplainButton(); setExplain(explainOn);
  if (!P && D()) { P = freshPortfolio(); store.set('pm-practice', P); }
  if (P && !P.startSPY && priceOf('SPY')) { P.startSPY = priceOf('SPY'); store.set('pm-practice', P); }
  placeSections(); augmentInspector(); startObserver();
  if (window.pmAccount && window.pmAccount.user) onAccount(window.pmAccount.user, window.pmAccount.prefs);
}
document.addEventListener('pm:sheet', () => { if (booted) { placeSections(); annotateAll(); } });
document.addEventListener('pm:insp', () => { if (booted) { augmentInspector(); annotateAll(); } });
let booted = false;
(function wait(n = 0) {
  if (D() && $('#picks')) { booted = true; boot(); return; }
  if (n < 400) setTimeout(() => wait(n + 1), 50);
})();
window.pmAcademy = { hype, openHype, practiceBuy, setExplain };
