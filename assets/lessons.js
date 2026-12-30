/* Partsmith Markets — Money Academy: six five-minute lessons with quizzes (HackOut · Finance · literacy).
   Each lesson has a short explainer, a "try it on the real market" button, and three questions.
   One question in most lessons is built from today's live data, so the quiz changes every day.
   Progress is saved in this browser and, when logged in, to the account (Firestore users/{uid}.academy).
   Finishing all six unlocks a printable certificate. */

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const D = () => window.pmApp && window.pmApp.data;
const toast = m => window.pmApp && window.pmApp.toast(m);
const usd0 = n => '$' + Math.round(n).toLocaleString('en-US');
const pct = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toFixed(2) + '%';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
// a stable shuffle per day, so answer positions vary but don't jump around on every re-render
const dayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
function seeded(str) {   // FNV-1a hash of the key, then mulberry32
  let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(arr, key) { const r = seeded(key + dayKey()), a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const SRC = {
  stocks: ['SEC Investor.gov — Stocks FAQs', 'https://www.investor.gov/introduction-investing/investing-basics/investment-products/stocks'],
  alloc: ['SEC Investor.gov — Asset Allocation and Diversification', 'https://www.investor.gov/introduction-investing/getting-started/asset-allocation'],
  compound: ['SEC Investor.gov — Compound Interest Calculator', 'https://www.investor.gov/financial-tools-calculators/calculators/compound-interest-calculator'],
  fees: ['SEC Investor.gov — How Fees and Expenses Affect Your Portfolio', 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins/updated'],
  pump: ['SEC Investor.gov — Pump and Dump Schemes', 'https://www.investor.gov/protect-your-investments/fraud/types-fraud/pump-and-dump-schemes'],
  flags: ['FINRA — Watch for Red Flags', 'https://www.finra.org/investors/protect-your-money/watch-red-flags'],
  glossary: ['SEC Investor.gov — Glossary', 'https://www.investor.gov/introduction-investing/investing-basics/glossary'],
};
const srcLink = k => `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${esc(SRC[k][0])}</a>`;

// helpers that read today's data
const wl = () => (D() ? D().watchlist.filter(w => w.px != null && w.pct != null) : []);
const spy = () => D() && D().indices.find(i => i.sym === 'SPY');
const mcapOf = w => { if (w.mcap) return +w.mcap; const f = (w.facts || []).find(x => x[0] === 'Mkt cap'); const m = f && /\$([\d.]+)\s*([TBM])/.exec(f[1]); return m ? +m[1] * { T: 1e6, B: 1e3, M: 1 }[m[2]] : null; };
const capTxt = m => m >= 1e6 ? `$${(m / 1e6).toFixed(2)} trillion` : m >= 1e3 ? `$${(m / 1e3).toFixed(1)} billion` : `$${Math.round(m)} million`;
function grow(monthly, years, rate) { const r = rate / 100 / 12; let b = 0; for (let i = 0; i < years * 12; i++) b = b * (1 + r) + monthly; return b; }
const go = id => { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
const openChart = sym => { const b = document.createElement('button'); b.dataset.chart = sym; b.hidden = true; document.body.appendChild(b); b.click(); b.remove(); };

// q(): { q, options: [{t, ok}], why, live? }
const LESSONS = [
  {
    id: 'stocks', title: 'What a stock really is', mins: 4, src: 'stocks',
    body: [
      'A <b>share of stock</b> is a tiny piece of ownership in a company. Own one share of Apple and you own a sliver of Apple.',
      'If the company grows its profits, people will usually pay more for its shares. If it struggles, the price can fall, sometimes a lot.',
      'Prices change all day while the US market is open (9:30 AM–4 PM New York time, weekdays) as buyers and sellers agree on a price.',
      'An <b>index</b> like the S&amp;P 500 follows a big group of companies, so it shows how "the market" is doing overall.',
    ],
    tryit: ['Open the S&P 500 growth chart', () => openChart('SPY')],
    qs: () => {
      const s = spy(), qs = [
        { q: 'If you own one share of a company, what do you own?', options: [{ t: 'A small piece of the company', ok: true }, { t: 'A loan you made to the company' }, { t: 'A promise of a fixed payment every month' }, { t: 'Nothing until you sell it' }],
          why: 'A share is part-ownership. A loan to a company is a bond, which is a different kind of investment.' },
        { q: 'When is the main US stock market open?', options: [{ t: '9:30 AM to 4 PM New York time, on weekdays', ok: true }, { t: '24 hours a day, every day' }, { t: '8 AM to 8 PM, including weekends' }, { t: 'Only on weekends' }],
          why: 'Regular trading runs 9:30 AM–4 PM ET, Monday to Friday, except market holidays. That\'s why this site updates on the hour during those times.' },
      ];
      if (s && s.pct != null) {
        const dir = Math.abs(s.pct) < 0.005 ? 'flat' : s.pct > 0 ? 'up' : 'down';
        qs.splice(1, 0, { live: true, q: `On the latest trading day, the S&P 500 fund SPY moved ${pct(s.pct)}. What did the overall market do?`,
          options: [{ t: 'It went up', ok: dir === 'up' }, { t: 'It went down', ok: dir === 'down' }, { t: 'It didn\'t move', ok: dir === 'flat' }],
          why: `SPY holds the 500 companies in the S&P 500, so its ${pct(s.pct)} move is a quick read on the whole market. A minus sign means it fell.` });
      }
      return qs.slice(0, 3);
    },
  },
  {
    id: 'diversify', title: 'Don\'t put all your eggs in one basket', mins: 4, src: 'alloc',
    body: [
      '<b>Diversification</b> means spreading money across many investments so one bad pick can\'t sink you.',
      'One share of an <b>index fund</b> like SPY holds about 500 companies at once. One share of a single company holds just that company.',
      'Index funds simply copy an index, so they usually charge very low fees, and most investors start with them.',
      'How much risk is right depends on <b>when you\'ll need the money</b> and how you\'d feel if it dropped.',
    ],
    tryit: ['Buy $100 of SPY in the practice portfolio', () => { go('practice'); setTimeout(() => { const s = $('#prSym'); if (s) { s.value = 'SPY'; s.dispatchEvent(new Event('change')); } }, 500); }],
    qs: () => [
      { q: 'Which is more diversified?', options: [{ t: 'One share of SPY (an S&P 500 index fund)', ok: true }, { t: 'One share of Nvidia' }, { t: 'They\'re the same' }],
        why: 'SPY spreads your money across about 500 companies. Nvidia is one company, so its ups and downs are all you get.' },
      { q: 'What does diversification mean?', options: [{ t: 'Spreading money among different investments to reduce risk', ok: true }, { t: 'Buying whatever stock is rising fastest' }, { t: 'Keeping all your money in cash' }, { t: 'Only investing in companies you use' }],
        why: 'The SEC describes diversification as spreading money among different investments to reduce risk.' },
      { q: 'In your practice portfolio, one stock is 80% of your money and it drops 30% in a day. Roughly how much does your whole portfolio drop?', options: [{ t: 'About 24%', ok: true }, { t: 'About 3%' }, { t: 'About 30%' }, { t: 'It doesn\'t change' }],
        why: '80% × 30% = 24%. When one stock is most of your money, its bad day becomes your bad day. The practice portfolio warns you above 25% in one stock.' },
    ],
  },
  {
    id: 'compound', title: 'Time, compounding and fees', mins: 5, src: 'compound',
    body: [
      '<b>Compounding</b> means your returns start earning returns of their own, so growth speeds up the longer you wait.',
      'That\'s why <b>starting early</b> with a small amount can beat starting late with a big one.',
      'Fees compound too, but against you. A fund\'s yearly fee is its <b>expense ratio</b>. A 1% fee costs about 20 times more than a 0.05% fee.',
      '<b>Rule of 72:</b> divide 72 by the yearly growth rate to see roughly how many years it takes money to double.',
    ],
    tryit: ['Open the Start small calculator', () => go('startsmall')],
    qs: () => {
      const v = grow(50, 20, 7), put = 50 * 12 * 20;
      return [
        { q: 'You invest $50 a month for 20 years, and it grows 7% a year. About how much do you end up with?',
          options: [{ t: `About ${usd0(Math.round(v / 1000) * 1000)}`, ok: true }, { t: `${usd0(put)}, exactly what you put in` }, { t: `About ${usd0(Math.round(v * 2.2 / 1000) * 1000)}` }, { t: `About ${usd0(Math.round(put * 0.7 / 1000) * 1000)}` }],
          why: `You'd put in ${usd0(put)}, and compounding adds about ${usd0(v - put)} on top. That's money earned by your earlier gains. Real returns vary, and stock funds can lose money.` },
        { q: 'Two funds hold the same stocks. Which one will likely leave you with more money after 20 years?', options: [{ t: 'The one with a 0.05% yearly fee', ok: true }, { t: 'The one with a 1% yearly fee' }, { t: 'No difference, fees are tiny' }],
          why: 'Fees come out every year and compound against you. The SEC shows small fee differences adding up to thousands of dollars over time.' },
        { q: 'Using the Rule of 72, money growing 8% a year doubles about every…', options: [{ t: '9 years', ok: true }, { t: '72 years' }, { t: '8 years' }, { t: '2 years' }],
          why: '72 ÷ 8 = 9. It\'s an estimate, not a promise, but it\'s handy for comparing growth rates.' },
      ];
    },
  },
  {
    id: 'risk', title: 'Risk and wild swings', mins: 4, src: 'alloc',
    body: [
      'Stock prices swing. How much and how fast they swing is called <b>volatility</b>.',
      'Investments that can grow faster usually come with bigger drops along the way. That\'s the trade-off between <b>risk and reward</b>.',
      'Money you\'ll need soon, like next year\'s tuition, usually belongs somewhere safer than stocks, such as a savings account.',
      'Losses are harder to recover from than they look: after a 50% drop, a stock has to <b>double</b> to get back to even.',
    ],
    tryit: ['See today\'s biggest movers', () => go('movers')],
    qs: () => {
      const qs = [
        { q: 'A stock falls 50%. How much does it have to rise to get back to where it started?', options: [{ t: '100%', ok: true }, { t: '50%' }, { t: '25%' }, { t: '75%' }],
          why: '$100 → $50 is a 50% drop, but $50 → $100 is a 100% gain. Big losses take big gains to repair.' },
        { q: 'You\'ll need $3,000 for college next fall. Where does that money usually belong?', options: [{ t: 'Somewhere safe, like an insured savings account', ok: true }, { t: 'In the stock that went up the most this week' }, { t: 'Spread across a few hyped stocks' }],
          why: 'Stocks can drop a lot in a single year. Money with a short deadline usually goes somewhere it won\'t shrink right before you need it.' },
      ];
      const w = wl().slice().sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct));
      if (w.length >= 6) {
        const top = w[0], calm = shuffle(w.slice(Math.floor(w.length / 2)), 'risk').slice(0, 2);
        qs.unshift({ live: true, q: 'Which of these stocks moved the most on the latest trading day, up or down?',
          options: [top, ...calm].map(x => ({ t: `${x.sym} (${x.name})`, ok: x === top, after: pct(x.pct) })),
          why: `${top.sym} moved ${pct(top.pct)}, the biggest swing on the watchlist. Big one-day moves are a sign of volatility, in either direction.` });
      }
      return qs.slice(0, 3);
    },
  },
  {
    id: 'hype', title: 'Hype, pump-and-dumps and scams', mins: 5, src: 'pump',
    body: [
      'In a <b>pump-and-dump</b>, promoters hype a stock, often a tiny one, push its price up, sell their shares at the top, and leave everyone else with the crash.',
      'Today, a lot of this happens in social media posts, group chats and private "investment groups".',
      'Red flags: guaranteed returns, pressure to buy right now, "secret" tips, strangers who reach out first, and requests to pay in crypto or gift cards.',
      'Before acting on any tip, look up the seller on <b>BrokerCheck</b> and the company\'s filings on <b>EDGAR</b>.',
    ],
    tryit: ['Open the Hype check & scam radar', () => go('hype')],
    qs: () => {
      const qs = [
        { q: 'A stranger in a group chat says a small stock will "definitely 10x this week" and you should buy now. What\'s the best move?', options: [{ t: 'Don\'t buy. Check the seller on BrokerCheck and report it if it looks like a scam', ok: true }, { t: 'Buy a little, just in case' }, { t: 'Buy a lot before the price goes up' }, { t: 'Invite friends so they don\'t miss out' }],
          why: 'Guaranteed returns and pressure to act fast are classic red flags in FINRA\'s and the SEC\'s fraud warnings.' },
        { q: 'In a pump-and-dump, who usually makes the money?', options: [{ t: 'The promoters, who sell their shares at the top', ok: true }, { t: 'People who buy after reading the hype' }, { t: 'Everyone who holds the stock' }],
          why: 'Promoters buy first, hype the stock, then sell to the people the hype attracted. Those late buyers are left with the losses.' },
      ];
      const H = window.pmAcademy && window.pmAcademy.hype;
      if (H && wl().length >= 6) {
        const scored = wl().map(w => ({ w, h: H(w) })).sort((a, b) => b.h.score - a.h.score);
        const top = scored[0];
        if (top.h.score >= 20) {
          const low = shuffle(scored.filter(x => x.h.score < top.h.score - 15), 'hype').slice(0, 2);
          if (low.length === 2) qs.unshift({ live: true, q: 'Which of these stocks has the highest hype score on this site right now?',
            options: [top, ...low].map(x => ({ t: `${x.w.sym} (${x.w.name})`, ok: x === top, after: `${x.h.score}/100` })),
            why: `${top.w.sym} scores ${top.h.score}/100. Signs: ${top.h.flags.filter(f => f.pts > 0).slice(0, 2).map(f => f.text.replace(/\.$/, '').toLowerCase()).join('; ')}. A high score isn't proof of fraud, but it means the price may be riding on attention.` });
        }
      }
      return qs.slice(0, 3);
    },
  },
  {
    id: 'numbers', title: 'Reading the numbers', mins: 4, src: 'glossary',
    body: [
      'A stock\'s daily % change compares today\'s price with the <b>previous close</b>, the last price of the last trading day.',
      '<b>Market cap</b> is what the whole company is worth: share price × number of shares. A high share price doesn\'t mean a big company.',
      '<b>Day range</b> is today\'s lowest and highest price. <b>After hours</b> is trading after 4 PM, when fewer people trade and prices jump more.',
      'Turn on <b>Explain</b> (top right) and every underlined word on this site shows a plain-English definition.',
    ],
    tryit: ['Turn on Explain mode', () => { const b = $('#explainBtn'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); else toast('Explain mode is on: hover or tap an underlined word'); }],
    qs: () => {
      const qs = [
        { q: 'What is market cap?', options: [{ t: 'Share price × the number of shares, so the whole company\'s value', ok: true }, { t: 'The highest price a stock is allowed to reach' }, { t: 'How much profit a company made this year' }, { t: 'The price of one share' }],
          why: 'Market cap = price × shares. It\'s the stock market\'s price tag for the whole company.' },
      ];
      const w = wl();
      const mover = w.slice().sort((a, b) => Math.abs(b.pct) - Math.abs(a.pct))[0];
      if (mover) qs.push({ live: true, q: `${mover.sym} shows ${pct(mover.pct)} today. That change is measured against…`,
        options: [{ t: 'Its previous closing price', ok: true }, { t: 'The price on the day it first listed' }, { t: 'Its price on January 1' }, { t: 'Its highest price ever' }],
        why: `Daily changes always compare with the previous close. For ${mover.sym}, that's the price at the end of the last trading day.` });
      // price isn't size: find a pair where the higher share price belongs to the SMALLER company
      const withCap = w.map(x => ({ x, m: mcapOf(x) })).filter(o => o.m);
      let pair = null;
      for (const a of withCap) for (const b of withCap) if (!pair && a.x.px > b.x.px * 1.5 && a.m * 3 < b.m) pair = [a, b];
      if (pair) {
        const [pricier, bigger] = pair;
        qs.push({ live: true, q: `${pricier.x.sym} costs $${pricier.x.px.toFixed(2)} a share. ${bigger.x.sym} costs $${bigger.x.px.toFixed(2)}. Which company is worth more overall?`,
          options: shuffle([{ t: `${bigger.x.sym}`, ok: true, after: capTxt(bigger.m) }, { t: `${pricier.x.sym}`, after: capTxt(pricier.m) }], 'cap'),
          why: `${bigger.x.sym} is worth about ${capTxt(bigger.m)}, versus ${capTxt(pricier.m)} for ${pricier.x.sym}. It has many more shares, so a lower price per share can still mean a bigger company.` });
      } else qs.push({ q: 'Stock A costs $500 a share, stock B costs $50. What can you tell about the companies\' size?', options: [{ t: 'Nothing yet: you need the market cap', ok: true }, { t: 'A is ten times bigger' }, { t: 'B is the bigger company' }],
        why: 'Size is price × number of shares. A $50 stock with many shares can be worth far more than a $500 one.' });
      return qs.slice(0, 3);
    },
  },
];

// ---------------------------------------------------------------- progress
let P = store.get('pm-academy', { done: {}, answers: {} });
if (!P.answers) P.answers = {};
let acctUser = null, syncT = null;
function save() {
  P.updatedAt = new Date().toISOString(); store.set('pm-academy', P);
  clearTimeout(syncT); if (acctUser && window.pmAccount) syncT = setTimeout(() => window.pmAccount.save({ academy: P }), 1200);
}
function onAccount(user, prefs) {
  acctUser = user || null;
  const r = prefs && prefs.academy;
  if (acctUser && r && (r.updatedAt || '') > (P.updatedAt || '')) { P = r; if (!P.answers) P.answers = {}; store.set('pm-academy', P); render(); }
  else if (acctUser && P.updatedAt && (!r || (P.updatedAt || '') > (r.updatedAt || ''))) save();
  render();
}
document.addEventListener('pm:account', e => onAccount(e.detail && e.detail.user, e.detail && e.detail.prefs));
const doneCount = () => LESSONS.filter(l => P.done[l.id]).length;
const totalRight = () => LESSONS.reduce((a, l) => a + (P.done[l.id] ? P.done[l.id].right : 0), 0);

// ---------------------------------------------------------------- UI
let sec = null, cur = store.get('pm-academy-cur', LESSONS[0].id), quizCache = {};
function questions(l) {
  // Once someone starts a lesson, its questions are saved with their answers, so live-data
  // questions don't change under them tomorrow. Unstarted lessons get today's questions.
  if (P.quiz && P.quiz[l.id] && P.answers[l.id]) return P.quiz[l.id];
  if (!quizCache[l.id]) quizCache[l.id] = l.qs().map((q, i) => ({ q: q.q, why: q.why, live: !!q.live, options: shuffle(q.options, l.id + i).map(o => ({ t: o.t, ok: !!o.ok, after: o.after || '' })) }));
  return quizCache[l.id];
}
function lessonHTML(l) {
  const qs = questions(l), ans = P.answers[l.id] || {}, answered = Object.keys(ans).length, right = qs.filter((q, i) => ans[i] != null && q.options[ans[i]] && q.options[ans[i]].ok).length;
  const idx = LESSONS.indexOf(l), next = LESSONS[idx + 1];
  return `
    <div class="ac-lesson-head"><div class="eyebrow">Lesson ${idx + 1} of ${LESSONS.length} · ${l.mins} min</div><h3>${esc(l.title)}</h3></div>
    <div class="ac-body">${l.body.map(p => `<p>${p}</p>`).join('')}</div>
    <div class="ac-try"><button type="button" class="btn sm" id="acTry">▸ Try it: ${esc(l.tryit[0])}</button><span class="note">Source: ${srcLink(l.src)}</span></div>
    <div class="ac-quiz">
      <div class="ac-quiz-head"><b>Quick check</b><span class="note">${answered}/${qs.length} answered${answered ? ` · ${right} right` : ''}</span></div>
      ${qs.map((q, i) => { const a = ans[i]; const locked = a != null; return `
        <fieldset class="ac-q${locked ? ' locked' : ''}" data-q="${i}">
          <legend>${i + 1}. ${esc(q.q)} ${q.live ? '<span class="ac-live" title="Built from today\'s real market data">LIVE DATA</span>' : ''}</legend>
          ${q.options.map((o, j) => `<button type="button" class="ac-opt${locked ? (o.ok ? ' ok' : j === a ? ' bad' : '') : ''}" data-o="${j}" ${locked ? 'disabled' : ''} aria-pressed="${a === j}">
            <span class="ac-mark" aria-hidden="true">${locked ? (o.ok ? '✓' : j === a ? '✕' : '') : String.fromCharCode(65 + j)}</span><span>${esc(o.t)}${locked && o.after ? ` <i class="note">· ${esc(o.after)}</i>` : ''}</span></button>`).join('')}
          ${locked ? `<p class="ac-why ${q.options[a] && q.options[a].ok ? 'ok' : 'bad'}"><b>${q.options[a] && q.options[a].ok ? 'Correct.' : 'Not quite.'}</b> ${esc(q.why)}</p>` : ''}
        </fieldset>`; }).join('')}
      <div class="ac-foot">
        ${answered === qs.length ? `<span class="ac-score">${right}/${qs.length} right${right === qs.length ? ' · perfect!' : ''}</span>` : '<span class="note">Pick an answer for each question.</span>'}
        <span style="flex:1"></span>
        ${answered ? '<button type="button" class="btn sm" id="acRetry">Retry this lesson</button>' : ''}
        ${next ? `<button type="button" class="btn sm primary" data-lesson="${next.id}" ${answered === qs.length ? '' : 'disabled'}>Next: ${esc(next.title)} ▸</button>`
          : (doneCount() === LESSONS.length ? '<button type="button" class="btn sm primary" id="acCert">Get your certificate ▸</button>' : '')}
      </div>
    </div>`;
}
function sectionHTML() {
  const n = doneCount(), right = totalRight(), all = LESSONS.length * 3;
  const l = LESSONS.find(x => x.id === cur) || LESSONS[0];
  return `
    <div class="card-head">
      <div><div class="eyebrow">Literacy · learn by doing</div><h2>Money Academy: 6 five-minute lessons</h2></div>
      <div class="ac-progress" title="${n} of ${LESSONS.length} lessons finished">
        <div class="ac-bar"><i style="width:${n / LESSONS.length * 100}%"></i></div>
        <span><b>${n}/${LESSONS.length}</b> lessons · ${right}/${all} answers right${acctUser ? ' · saved to your account' : ''}</span>
        ${n === LESSONS.length ? '<button type="button" class="btn sm primary" id="acCert2">Certificate</button>' : ''}
      </div>
    </div>
    <div class="academy">
      <ol class="ac-nav">${LESSONS.map((x, i) => { const d = P.done[x.id]; return `<li><button type="button" data-lesson="${x.id}" aria-current="${x.id === l.id}">
        <span class="ac-num ${d ? 'done' : ''}">${d ? '✓' : i + 1}</span><span class="ac-t">${esc(x.title)}<small>${d ? `${d.right}/${d.total} right` : `${x.mins} min`}</small></span></button></li>`; }).join('')}</ol>
      <div class="ac-panel" id="acPanel">${lessonHTML(l)}</div>
    </div>`;
}
function render() {
  if (!sec || !D()) return;
  const focusQ = document.activeElement && sec.contains(document.activeElement) ? document.activeElement.closest('[data-q]') : null;
  sec.innerHTML = sectionHTML();
  if (focusQ) { const f = sec.querySelector(`[data-q="${focusQ.dataset.q}"] .ac-opt:not([disabled]), [data-q="${focusQ.dataset.q}"] .ac-why`); if (f) f.focus && f.focus(); }
}
function answer(qi, oi) {
  const l = LESSONS.find(x => x.id === cur), qs = questions(l);
  P.answers[l.id] = P.answers[l.id] || {};
  if (P.answers[l.id][qi] != null) return;
  P.quiz = P.quiz || {}; P.quiz[l.id] = qs;
  P.answers[l.id][qi] = oi;
  const ans = P.answers[l.id];
  if (Object.keys(ans).length === qs.length) {
    const right = qs.filter((q, i) => q.options[ans[i]] && q.options[ans[i]].ok).length;
    const first = !P.done[l.id];
    P.done[l.id] = { right, total: qs.length, at: new Date().toISOString() };
    if (first) toast(doneCount() === LESSONS.length ? 'All 6 lessons done. Your certificate is ready!' : `Lesson finished: ${right}/${qs.length} right`);
  }
  save(); render();
}
function bind(s) {
  s.addEventListener('click', e => {
    const lb = e.target.closest('[data-lesson]');
    if (lb) { cur = lb.dataset.lesson; store.set('pm-academy-cur', cur); render(); const p = $('#acPanel'); if (p && lb.closest('.ac-foot')) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const o = e.target.closest('.ac-opt'); if (o && !o.disabled) { answer(+o.closest('[data-q]').dataset.q, +o.dataset.o); return; }
    if (e.target.closest('#acTry')) { const l = LESSONS.find(x => x.id === cur); l.tryit[1](); return; }
    if (e.target.closest('#acRetry')) { const l = LESSONS.find(x => x.id === cur); delete P.answers[l.id]; if (P.quiz) delete P.quiz[l.id]; delete quizCache[l.id]; save(); render(); return; }
    if (e.target.closest('#acCert, #acCert2')) openCert();
  });
}

// ---------------------------------------------------------------- certificate
let certDlg;
function openCert() {
  if (!certDlg) {
    certDlg = document.createElement('dialog'); certDlg.className = 'acad-dlg ac-cert-dlg'; document.body.appendChild(certDlg);
    certDlg.addEventListener('click', e => { if (e.target === certDlg || e.target.closest('[data-close]')) certDlg.close(); if (e.target.closest('#acPrint')) { document.documentElement.classList.add('printing-cert'); window.print(); setTimeout(() => document.documentElement.classList.remove('printing-cert'), 500); } });
    certDlg.addEventListener('input', e => { if (e.target.id === 'acName') { P.name = e.target.value.slice(0, 60); store.set('pm-academy', P); certDlg.querySelector('.ac-cert-name').textContent = P.name || 'Your name'; } });
    certDlg.addEventListener('change', e => { if (e.target.id === 'acName') save(); });
  }
  const u = window.pmAccount && window.pmAccount.user;
  const name = P.name || (u && (u.displayName || '').trim()) || '';
  const lastAt = LESSONS.map(l => P.done[l.id] && P.done[l.id].at).filter(Boolean).sort().pop();
  const when = lastAt ? new Date(lastAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
  const right = totalRight(), all = LESSONS.length * 3;
  certDlg.innerHTML = `
    <div class="ac-cert" id="acCertSheet">
      <div class="ac-cert-mark" aria-hidden="true"><svg viewBox="0 0 32 32"><rect x="3" y="3" width="26" height="26" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 21l5-6 4 3 7-9" fill="none" stroke="var(--accent)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg> Partsmith Markets · Money Academy</div>
      <div class="ac-cert-k">Certificate of completion</div>
      <div class="ac-cert-name">${esc(name || 'Your name')}</div>
      <p>completed all six Money Academy lessons: stocks, diversification, compounding and fees, risk, hype and scams, and reading the numbers. Score: <b>${right}/${all}</b> answers right.</p>
      <div class="ac-cert-foot"><span>${esc(when)}</span><span>partsmith.vercel.app</span></div>
    </div>
    <label class="field"><span>Name on the certificate</span><input id="acName" value="${esc(name)}" maxlength="60" autocomplete="name"></label>
    <div class="btn-row"><button type="button" class="btn" data-close>Close</button><span style="flex:1"></span><button type="button" class="btn primary" id="acPrint">Print or save as PDF</button></div>`;
  certDlg.showModal();
}

// ---------------------------------------------------------------- wiring
function place() {
  const sheet = $('#sheet'); if (!sheet || !D()) return;
  if (!sec) { sec = document.createElement('section'); sec.className = 'card acad'; sec.id = 'academy'; bind(sec); render(); }
  const first = sheet.querySelector(':scope > section');
  if (sec.parentNode !== sheet || sec.previousElementSibling !== first) { if (first) first.after(sec); else sheet.prepend(sec); }
}
document.addEventListener('pm:sheet', place);
(function wait(n = 0) {
  if (D() && $('#sheet section') && window.pmAcademy) { place(); if (window.pmAccount && window.pmAccount.user) onAccount(window.pmAccount.user, window.pmAccount.prefs); return; }
  if (n < 400) setTimeout(() => wait(n + 1), 50);
})();
window.pmLessons = { open: id => { cur = id || cur; render(); go('academy'); }, progress: () => ({ done: doneCount(), total: LESSONS.length }) };

// ---------------------------------------------------------------- About this project (for judges & new visitors)
let aboutSec = null;
function aboutHTML() {
  const d = D(), run = d.runInfo || {}, errs = (run.errors || []);
  const snap = new Date(d.snapshot).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' ET';
  const hist = d.historyRun || {};
  const pillar = (k, t, body, id) => `<div class="ab-pillar"><div class="ab-k">${k}</div><b>${t}</b><p>${body}</p><button type="button" class="btn sm" data-go-sec="${id}">Show me</button></div>`;
  return `
    <div class="card-head"><div><div class="eyebrow">About · built for HackOut, Finance track</div><h2>Why Partsmith Markets exists</h2></div>
      <div class="sub">Free, no ads, no account needed. Every number links to its source.</div></div>
    <div class="about">
      <div class="ab-problem">
        <p>Young people are learning to invest from social media, and scammers know it. A FINRA Foundation study found that <b>60% of investors under 35</b> use social media for investing information, and <b>29%</b> have bought meme stocks or other viral investments (<a href="https://www.finra.org/investors/alerts/following-crowd-investing-and-social-media" target="_blank" rel="noopener">FINRA</a>). FINRA also reports an FBI warning of an <b>at least 300% rise</b> in complaints about "ramp-and-dump" stock fraud (<a href="https://www.finra.org/investors/insights/investment-group-imposter-scams" target="_blank" rel="noopener">FINRA</a>).</p>
        <p>Real trading apps assume you already know the vocabulary, and your first lesson costs real money. Partsmith Markets is a classroom built on the <b>real, live market</b>, where mistakes cost nothing.</p>
      </div>
      <div class="ab-pillars">
        ${pillar('Literacy', 'Money Academy + Explain mode', '6 five-minute lessons with quizzes built from today\'s data, a certificate, and plain-English definitions on every piece of jargon.', 'academy')}
        ${pillar('Security', 'Hype check & scam radar', 'A transparent 0–100 pump-and-dump warning score for every stock, plus a checker for stock tips seen online, built on SEC and FINRA red flags.', 'hype')}
        ${pillar('Access', 'Practice portfolio', '$10,000 of pretend money at real prices, fractional shares from $1, coaching on every trade, and an S&amp;P 500 benchmark.', 'practice')}
        ${pillar('Opportunity', 'Start small', 'What $25 a month can grow into, how compounding works, and what a 1% fee quietly costs over the years.', 'startsmall')}
      </div>
      <div class="ab-tech">
        <div><b>Under the hood</b><ul>
          <li>Plain HTML, CSS and JavaScript on Vercel, installable as an app.</li>
          <li>A GitHub Action refreshes prices every hour on the hour (10 AM–5 PM ET) from Finnhub, with Reddit (ApeWisdom), Stocktwits and CNN Fear &amp; Greed sentiment.</li>
          <li>Full daily price history for the charts, back to each company's first trading day.</li>
          <li>Firebase accounts save your practice portfolio and lesson progress across devices.</li>
          <li>Your API keys stay in your own browser, and the site never trades or sees real money.</li>
        </ul></div>
        <div class="ab-health"><b>Data health, live</b>
          <div class="kv"><span class="k">Last update</span><span class="v">${esc(snap)}</span>
          <span class="k">Stocks tracked</span><span class="v">${d.watchlist.length}</span>
          <span class="k">Sources cited</span><span class="v">${Object.keys(d.sources || {}).length}</span>
          <span class="k">Last run</span><span class="v">${errs.length ? `<span class="flat">Running, ${errs.length} backup${errs.length === 1 ? '' : 's'} in use</span>` : '<span class="up">All sources OK</span>'}</span>
          ${hist.backfilled ? `<span class="k">Chart histories added</span><span class="v">${hist.backfilled}</span>` : ''}</div>
          ${errs.length ? `<p class="note">Not answering on the last run: ${esc(errs.join(' · '))}. The site uses backup sources and keeps the last good data, so nothing breaks.</p>` : ''}
        </div>
      </div>
    </div>`;
}
function placeAbout() {
  const sheet = $('#sheet'); if (!sheet || !D()) return;
  if (!aboutSec) {
    aboutSec = document.createElement('section'); aboutSec.className = 'card acad'; aboutSec.id = 'about';
    aboutSec.addEventListener('click', e => { const b = e.target.closest('[data-go-sec]'); if (b) go(b.dataset.goSec); });
  }
  aboutSec.innerHTML = aboutHTML();
  const ref = $('#sources', sheet);
  if (ref) ref.before(aboutSec); else sheet.appendChild(aboutSec);
}
document.addEventListener('pm:sheet', placeAbout);
(function waitAbout(n = 0) { if (D() && $('#sheet section')) { placeAbout(); return; } if (n < 400) setTimeout(() => waitAbout(n + 1), 50); })();
