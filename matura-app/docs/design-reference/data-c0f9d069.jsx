// Shared: onboarding, landing, admin, login
// ---------------------------------------------------------------

function Login() {
  return (
    <div style={{ height: '100%', background: 'var(--bg)', display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 24 }}>
      <div style={{ textAlign: 'center', marginBottom: 36 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <LogoMark/>
          <div className="font-serif" style={{ fontSize: 22 }}>matura<span style={{ color: 'var(--accent)' }}>.</span>algoacademy</div>
        </div>
        <div className="font-serif" style={{ fontSize: 28, lineHeight: 1.15, marginTop: 8 }}>
          Wracaj do nauki.
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-3)', marginTop: 6 }}>Dzień 147 przygotowań · 16 dni do matury</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn" style={{ width: '100%', padding: 14, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--line)', fontSize: 14, fontWeight: 500 }}>
          <GoogleG/> Zaloguj przez Google
        </button>
        <button className="btn btn-primary" style={{ width: '100%', padding: 14, borderRadius: 12, fontSize: 14 }}>
          Zaloguj e-mailem
        </button>
        <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--ink-3)', marginTop: 14 }}>
          Jesteś tu po raz pierwszy? <b style={{ color: 'var(--ink)' }}>Zacznij za darmo</b>
        </div>
      </div>
      <div style={{ marginTop: 40, padding: 14, background: 'var(--bg-2)', borderRadius: 12, fontSize: 11, color: 'var(--ink-3)', lineHeight: 1.5, textAlign: 'center' }}>
        Oficjalne zadania CKE 2015–2025 · Ocenianie AI zgodne z rubryką
      </div>
    </div>
  );
}

function GoogleG() {
  return <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.3l-6.2-5.2c-2 1.5-4.5 2.5-7.2 2.5-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.2 4.2-4.1 5.6l6.2 5.2C41 35.6 44 30.2 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>;
}

function LogoMark({ size = 28 }) {
  return (
    <div style={{
      width: size, height: size, borderRadius: 8, background: 'var(--ink)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'var(--bg)', fontFamily: 'var(--serif)', fontSize: size * 0.62, fontStyle: 'italic',
    }}>m</div>
  );
}

// ─── ONBOARDING (goal setting, short) ──────────────────────
function Onboarding({ onDone }) {
  const [step, setStep] = React.useState(0);
  const [level, setLevel] = React.useState('PR');
  const [target, setTarget] = React.useState(80);
  const [days, setDays] = React.useState(5);

  return (
    <div style={{ height: '100%', background: 'var(--bg)', display: 'flex', flexDirection: 'column' }}>
      {/* progress */}
      <div style={{ padding: '18px 18px 0', display: 'flex', gap: 4 }}>
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            flex: 1, height: 3, borderRadius: 2,
            background: i <= step ? 'var(--ink)' : 'var(--line)',
          }}/>
        ))}
      </div>

      <div className="scroll-area" style={{ flex: 1, padding: '28px 22px' }}>
        {step === 0 && (
          <div>
            <div className="font-serif" style={{ fontSize: 32, lineHeight: 1.1 }}>Która matura?</div>
            <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 8, marginBottom: 24 }}>
              Będziemy dobierać zadania pod Twój poziom.
            </div>
            {[
              { id: 'PP', name: 'Podstawowa', desc: 'Obowiązkowa. ~35 zadań, głównie z podstawy programowej.' },
              { id: 'PR', name: 'Rozszerzona', desc: 'Dla kierunków STEM. ~16 zadań, pochodne, całki, dowody.' },
              { id: 'both', name: 'Obie', desc: 'Zdajesz rozszerzoną, ale chcesz dopilnować podstawowej.' },
            ].map(o => (
              <button key={o.id} onClick={() => setLevel(o.id)} style={{
                width: '100%', textAlign: 'left', padding: 16, marginBottom: 8,
                background: level === o.id ? 'var(--accent-soft)' : 'var(--surface)',
                border: '1px solid ' + (level === o.id ? 'var(--accent)' : 'var(--line)'),
                borderRadius: 12,
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
                  <div style={{ fontSize: 16, fontWeight: 600 }}>{o.name}</div>
                  {level === o.id && <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--accent)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon.check style={{ width: 12, height: 12 }}/></div>}
                </div>
                <div style={{ fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.4 }}>{o.desc}</div>
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <div>
            <div className="font-serif" style={{ fontSize: 32, lineHeight: 1.1 }}>Jaki wynik celujesz?</div>
            <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 8, marginBottom: 32 }}>
              Ustal cel — pomożemy dojść. Możesz zmienić później.
            </div>
            <div style={{ textAlign: 'center', margin: '32px 0' }}>
              <div className="font-serif tabular" style={{ fontSize: 96, lineHeight: 1, color: 'var(--accent)' }}>{target}<span style={{ fontSize: 40, color: 'var(--ink-3)' }}>%</span></div>
            </div>
            <input type="range" min="30" max="100" value={target} onChange={e => setTarget(+e.target.value)}
              style={{ width: '100%', accentColor: 'var(--accent)' }}/>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--ink-3)', marginTop: 6 }}>
              <span>30%</span><span>100%</span>
            </div>
            <div style={{ marginTop: 24, padding: 14, background: 'var(--bg-2)', borderRadius: 10, fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.5 }}>
              {target < 50 ? 'Zdaj spokojnie — skupimy się na zadaniach łatwych i średnich.'
                : target < 80 ? 'Solidny cel. Rozsądny miks wszystkich tematów.'
                : 'Ambitny cel. Przygotujemy Cię też na zadania z górnej półki trudności.'}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="font-serif" style={{ fontSize: 32, lineHeight: 1.1 }}>Ile czasu masz?</div>
            <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 8, marginBottom: 24 }}>
              Ile dni w tygodniu możesz uczyć się na tej appce.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {[3, 4, 5, 6, 7].slice(0, 4).map(n => (
                <button key={n} onClick={() => setDays(n)} style={{
                  padding: '14px 0', borderRadius: 10,
                  background: days === n ? 'var(--ink)' : 'var(--surface)',
                  color: days === n ? 'var(--bg)' : 'var(--ink)',
                  border: '1px solid ' + (days === n ? 'var(--ink)' : 'var(--line)'),
                }}>
                  <div className="font-serif" style={{ fontSize: 22 }}>{n}</div>
                  <div style={{ fontSize: 10, opacity: 0.7 }}>dni/tydz.</div>
                </button>
              ))}
              <button onClick={() => setDays(7)} style={{
                padding: '14px 0', borderRadius: 10,
                background: days === 7 ? 'var(--ink)' : 'var(--surface)',
                color: days === 7 ? 'var(--bg)' : 'var(--ink)',
                border: '1px solid ' + (days === 7 ? 'var(--ink)' : 'var(--line)'),
              }}>
                <div className="font-serif" style={{ fontSize: 22 }}>7</div>
                <div style={{ fontSize: 10, opacity: 0.7 }}>codziennie</div>
              </button>
            </div>
            <div style={{ marginTop: 24, padding: 16, background: 'var(--accent-soft)', borderRadius: 12 }}>
              <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Twój plan</div>
              <div className="font-serif" style={{ fontSize: 22, marginTop: 4, lineHeight: 1.2 }}>
                Matura {level === 'both' ? 'PP + PR' : level} · cel {target}% · {days} dni w tygodniu
              </div>
              <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 6 }}>
                Około <b>{Math.round(days * 3)} zadań tygodniowo</b>. Zaczynamy od słabych tematów.
              </div>
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: 18, display: 'flex', gap: 8 }}>
        {step > 0 && <button onClick={() => setStep(step - 1)} className="btn btn-ghost" style={{ flex: 1, padding: 14 }}>Wróć</button>}
        <button onClick={step < 2 ? () => setStep(step + 1) : onDone} className="btn btn-accent" style={{ flex: 2, padding: 14 }}>
          {step < 2 ? 'Dalej' : 'Startuj'} <Icon.arrow style={{ width: 16, height: 16 }}/>
        </button>
      </div>
    </div>
  );
}

// ─── LANDING ──────────────────────────────────────────────
function Landing({ nav }) {
  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)', width: '100%' }}>
      {/* nav */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '18px 32px', maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <LogoMark size={26}/>
          <div className="font-serif" style={{ fontSize: 18 }}>matura<span style={{ color: 'var(--accent)' }}>.</span>algoacademy</div>
        </div>
        <div style={{ display: 'flex', gap: 20, alignItems: 'center', fontSize: 13 }}>
          <a style={{ color: 'var(--ink-2)' }}>Jak działa</a>
          <a style={{ color: 'var(--ink-2)' }}>Cennik</a>
          <a style={{ color: 'var(--ink-2)' }}>Dla korepetytorów</a>
          <button className="btn btn-primary" style={{ padding: '8px 14px' }}>Zaloguj</button>
        </div>
      </div>

      {/* hero */}
      <div style={{ padding: '48px 32px 32px', maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: '1.15fr 1fr', gap: 48, alignItems: 'center' }}>
        <div>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 12px', background: 'var(--accent-soft)', borderRadius: 9999, fontSize: 12, color: 'var(--accent-ink)', fontWeight: 500, marginBottom: 20 }}>
            <Icon.sparkle style={{ width: 12, height: 12 }}/> Beta · 16 dni do matury 2026
          </div>
          <h1 className="font-serif" style={{ fontSize: 64, lineHeight: 1.0, letterSpacing: '-0.02em', margin: 0 }}>
            Twój prywatny <em style={{ fontStyle: 'italic', color: 'var(--accent)' }}>korepetytor&nbsp;z&nbsp;matematyki</em> — 24/7, w telefonie.
          </h1>
          <p style={{ fontSize: 17, color: 'var(--ink-2)', lineHeight: 1.5, marginTop: 20, textWrap: 'pretty' }}>
            Rozwiąż oficjalne zadanie CKE, zrób zdjęcie rozwiązania. AI oceni je kryterium po kryterium — <b>zgodnie z rubryką CKE</b>, tak samo jak egzaminator.
          </p>
          <div style={{ display: 'flex', gap: 10, marginTop: 28 }}>
            <button className="btn btn-accent" style={{ padding: '14px 22px', fontSize: 15, borderRadius: 12 }}>
              Zacznij za darmo <Icon.arrow/>
            </button>
            <button className="btn btn-ghost" style={{ padding: '14px 22px', fontSize: 15, borderRadius: 12 }}>
              Zobacz demo
            </button>
          </div>
          <div style={{ marginTop: 24, display: 'flex', gap: 20, fontSize: 12, color: 'var(--ink-3)' }}>
            <div>✓ 541 oficjalnych zadań CKE</div>
            <div>✓ Rubryka jak u egzaminatora</div>
            <div>✓ Bez rejestracji</div>
          </div>
        </div>
        {/* hero visual — the grading moment */}
        <div style={{ position: 'relative', padding: '20px' }}>
          <div className="card" style={{ padding: 18, background: 'var(--surface)', boxShadow: 'var(--shadow-lg)', transform: 'rotate(-1.5deg)' }}>
            <div style={{ display: 'flex', gap: 6, marginBottom: 10 }}>
              <span className="chip chip-solid" style={{ fontSize: 10 }}>Zadanie 4</span>
              <span className="chip" style={{ fontSize: 10 }}>2025 PP · 3 pkt</span>
            </div>
            <div className="font-serif" style={{ fontSize: 16, lineHeight: 1.3, marginBottom: 14 }}>
              Dany jest trójkąt o wierzchołkach A = (−2, 1), B = (4, 3), C = (0, 5). Oblicz pole.
            </div>
            <div style={{ padding: 12, background: 'var(--ok-soft)', borderRadius: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
              <div className="font-serif tabular" style={{ fontSize: 36, lineHeight: 1, color: 'var(--ok)' }}>2<span style={{ fontSize: 16, color: 'var(--ink-3)' }}>/3</span></div>
              <div style={{ flex: 1, fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.4 }}>Dobrze policzone, brakuje uzasadnienia formalnego — typowy błąd CKE.</div>
            </div>
            <div style={{ marginTop: 14 }}>
              {[
                { ok: true, t: 'Obliczenie |AB| — 1/1' },
                { ok: true, t: 'Wzór na pole — 1/1' },
                { ok: false, t: 'Uzasadnienie — 0/1' },
              ].map((r, i) => (
                <div key={i} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '4px 0', fontSize: 12 }}>
                  <div style={{ width: 14, height: 14, borderRadius: '50%', background: r.ok ? 'var(--ok)' : 'var(--bad)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    {r.ok ? <Icon.check style={{ width: 10, height: 10 }}/> : <Icon.close style={{ width: 10, height: 10 }}/>}
                  </div>
                  <div style={{ color: 'var(--ink-2)' }}>{r.t}</div>
                </div>
              ))}
            </div>
          </div>
          {/* stamp */}
          <div style={{
            position: 'absolute', top: 0, right: -10, transform: 'rotate(8deg)',
            padding: '6px 12px', background: 'var(--ink)', color: 'var(--bg)',
            borderRadius: 6, fontSize: 11, fontFamily: 'var(--mono)', letterSpacing: 0.5,
          }}>OCENIONE · 14s</div>
        </div>
      </div>

      {/* how it works */}
      <div style={{ padding: '64px 32px', maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ fontSize: 12, color: 'var(--ink-3)', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 12 }}>Jak to działa</div>
        <h2 className="font-serif" style={{ fontSize: 40, lineHeight: 1.1, margin: 0 }}>Trzy kroki. Bez logowania.</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 36 }}>
          {[
            { n: '01', title: 'Wybierz zadanie', body: '541 oficjalnych zadań CKE z lat 2015–2025. Filtruj po temacie, roku, trudności. Sugerujemy, co ćwiczyć teraz.' },
            { n: '02', title: 'Rozwiąż i sfotografuj', body: 'Piszesz na kartce — jak na maturze. Zrób zdjęcie. Żadnego przepisywania, żadnego LaTeX.' },
            { n: '03', title: 'Dostajesz ocenę CKE', body: 'AI czyta pismo, sprawdza kryterium po kryterium wg oficjalnej rubryki. Widzisz, gdzie tracisz punkty.' },
          ].map(s => (
            <div key={s.n} className="card" style={{ padding: 24 }}>
              <div className="font-mono" style={{ fontSize: 12, color: 'var(--accent)', marginBottom: 10 }}>{s.n}</div>
              <div className="font-serif" style={{ fontSize: 22, marginBottom: 8 }}>{s.title}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.55 }}>{s.body}</div>
            </div>
          ))}
        </div>
      </div>

      {/* proof / stats strip */}
      <div style={{ padding: '48px 32px', maxWidth: 1200, margin: '0 auto' }}>
        <div className="card" style={{ padding: '32px 40px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 24 }}>
          {[
            ['541', 'oficjalnych zadań CKE'],
            ['11 lat', 'matur (2015–2025)'],
            ['~14 s', 'średni czas oceny'],
            ['25', 'tematów z podstawy programowej'],
          ].map(([n, t]) => (
            <div key={t}>
              <div className="font-serif tabular" style={{ fontSize: 38, lineHeight: 1 }}>{n}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 6 }}>{t}</div>
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <div style={{ padding: '48px 32px 72px', maxWidth: 900, margin: '0 auto', textAlign: 'center' }}>
        <h2 className="font-serif" style={{ fontSize: 44, lineHeight: 1.1, margin: 0 }}>
          16 dni to wciąż dużo — <em style={{ fontStyle: 'italic', color: 'var(--accent)' }}>jeśli dobrze je wykorzystasz</em>.
        </h2>
        <p style={{ fontSize: 15, color: 'var(--ink-2)', marginTop: 14 }}>Spróbuj 3 zadania bez rejestracji. Potem zdecyduj.</p>
        <button className="btn btn-accent" style={{ padding: '16px 28px', marginTop: 24, fontSize: 16, borderRadius: 12 }}>
          Rozwiąż pierwsze zadanie <Icon.arrow/>
        </button>
      </div>

      <div style={{ borderTop: '1px solid var(--line)', padding: '24px 32px', fontSize: 12, color: 'var(--ink-3)', display: 'flex', justifyContent: 'space-between', maxWidth: 1200, margin: '0 auto' }}>
        <div>© 2026 algoacademy.pl · Niezależny projekt, niezwiązany z CKE.</div>
        <div style={{ display: 'flex', gap: 16 }}><a>Regulamin</a><a>Prywatność</a><a>Kontakt</a></div>
      </div>
    </div>
  );
}

// ─── ADMIN PANEL ──────────────────────────────────────────
function AdminPanel() {
  const submissions = [
    { id: 'S-4821', user: 'maja.k@gmail.com', task: 'Zad. 4 · 2025 PP', model: 'gemini-flash', cost: '0.003', ai: 2, human: 2, match: true, time: '11:42', flagged: false },
    { id: 'S-4820', user: 'pawel.n@gmail.com', task: 'Zad. 12 · 2023 PR', model: 'gpt-4o', cost: '0.021', ai: 4, human: 6, match: false, time: '11:38', flagged: true },
    { id: 'S-4819', user: 'anna.w@gmail.com', task: 'Zad. 7 · 2024 PP', model: 'gemini-flash', cost: '0.002', ai: 1, human: 1, match: true, time: '11:31', flagged: false },
    { id: 'S-4818', user: 'tomek.m@gmail.com', task: 'Zad. 5 · 2025 PP', model: 'gemini-flash', cost: '0.004', ai: 3, human: 4, match: false, time: '11:28', flagged: false },
    { id: 'S-4817', user: 'kasia.d@gmail.com', task: 'Zad. 10 · 2024 PR', model: 'gpt-4o', cost: '0.018', ai: 5, human: 5, match: true, time: '11:22', flagged: false },
    { id: 'S-4816', user: 'jakub.z@gmail.com', task: 'Zad. 3 · 2025 PP', model: 'gemini-flash', cost: '0.002', ai: 2, human: 2, match: true, time: '11:19', flagged: false },
    { id: 'S-4815', user: 'ola.p@gmail.com', task: 'Zad. 8 · 2024 PP', model: 'gpt-4o', cost: '0.015', ai: 0, human: 2, match: false, time: '11:12', flagged: true },
  ];
  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)', width: '100%' }}>
      <div style={{ padding: '20px 28px', borderBottom: '1px solid var(--line)', background: 'var(--surface)' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase' }}>Admin</div>
        <div className="font-serif" style={{ fontSize: 26, lineHeight: 1.1 }}>Jakość oceniania AI</div>
      </div>
      {/* KPIs */}
      <div style={{ padding: '20px 28px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        {[
          { label: 'Dziś ocen AI', val: '1 284', sub: '+18% DoD' },
          { label: 'Zgodność z human-review', val: '87%', sub: 'n=312, 7 dni', tone: 'ok' },
          { label: 'Koszt / ocena', val: '0.004 $', sub: 'śr. 7 dni' },
          { label: 'Flag / 100', val: '3.2', sub: 'wymaga review', tone: 'warn' },
        ].map(k => (
          <div key={k.label} className="card" style={{ padding: 16 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>{k.label}</div>
            <div className="font-serif tabular" style={{ fontSize: 28, marginTop: 3 }}>{k.val}</div>
            <div className="tabular" style={{ fontSize: 11, color: k.tone === 'ok' ? 'var(--ok)' : k.tone === 'warn' ? 'var(--warn)' : 'var(--ink-3)', marginTop: 2 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* Model comparison */}
      <div style={{ padding: '8px 28px 8px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 10 }}>Modele — porównanie</div>
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr 1fr', padding: '10px 14px', background: 'var(--bg-2)', fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid var(--line)' }}>
            <div>Model</div><div>Dokładność</div><div>Koszt/ocena</div><div>Latencja</div><div>Wolumen 7d</div>
          </div>
          {[
            ['gemini-2.5-flash', '87%', '0.003 $', '11.4 s', '5 241', 'ok'],
            ['gemini-2.5-pro', '92%', '0.018 $', '18.2 s', '412', 'ok'],
            ['gpt-4o', '89%', '0.019 $', '14.1 s', '1 028', 'ok'],
            ['gpt-4o-mini', '71%', '0.002 $', '8.9 s', '96', 'warn'],
          ].map(([n, a, c, l, v, t], i, arr) => (
            <div key={n} style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr 1fr 1fr', padding: '12px 14px', fontSize: 13, borderBottom: i < arr.length - 1 ? '1px solid var(--line)' : 'none', alignItems: 'center' }}>
              <div className="font-mono" style={{ fontSize: 12 }}>{n}</div>
              <div className="tabular" style={{ color: t === 'warn' ? 'var(--warn)' : 'var(--ink)' }}>{a}</div>
              <div className="tabular">{c}</div>
              <div className="tabular">{l}</div>
              <div className="tabular">{v}</div>
            </div>
          ))}
        </div>
      </div>

      {/* recent submissions */}
      <div style={{ padding: '16px 28px 28px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 }}>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase' }}>Ostatnie oceny · live</div>
          <div style={{ display: 'flex', gap: 8, fontSize: 12 }}>
            <button className="chip chip-solid">Wszystkie</button>
            <button className="chip">Rozbieżne</button>
            <button className="chip">Flagowane</button>
          </div>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '64px 1.5fr 1.8fr 1.2fr 80px 80px 90px 80px', padding: '10px 14px', background: 'var(--bg-2)', fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid var(--line)' }}>
            <div>ID</div><div>Użytkownik</div><div>Zadanie</div><div>Model</div><div>AI</div><div>Human</div><div>Koszt</div><div></div>
          </div>
          {submissions.map((s, i, arr) => (
            <div key={s.id} style={{ display: 'grid', gridTemplateColumns: '64px 1.5fr 1.8fr 1.2fr 80px 80px 90px 80px', padding: '11px 14px', fontSize: 13, borderBottom: i < arr.length - 1 ? '1px solid var(--line)' : 'none', alignItems: 'center' }}>
              <div className="font-mono" style={{ fontSize: 11, color: 'var(--ink-3)' }}>{s.id}</div>
              <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.user}</div>
              <div style={{ fontSize: 12 }}>{s.task}</div>
              <div className="font-mono" style={{ fontSize: 11, color: 'var(--ink-2)' }}>{s.model}</div>
              <div className="tabular">{s.ai}</div>
              <div className="tabular">{s.human ?? '—'}</div>
              <div className="tabular" style={{ fontSize: 12 }}>{s.cost} $</div>
              <div style={{ display: 'flex', gap: 4 }}>
                {s.flagged && <span className="chip chip-bad" style={{ fontSize: 9 }}>flag</span>}
                {!s.match && !s.flagged && <span className="chip chip-warn" style={{ fontSize: 9 }}>diff</span>}
                {s.match && <span className="chip chip-ok" style={{ fontSize: 9 }}>ok</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

window.Login = Login;
window.Onboarding = Onboarding;
window.Landing = Landing;
window.AdminPanel = AdminPanel;
window.LogoMark = LogoMark;

Object.assign(window, { Login, LogoMark, Onboarding, Landing, AdminPanel, GoogleG });
