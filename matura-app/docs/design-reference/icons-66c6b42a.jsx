// Desktop shell — a single app view with sidebar + content.
// Shows the app at large sizes with proper info density.

function DesktopApp({ screen, nav, task }) {
  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', background: 'var(--bg)' }}>
      <DesktopSidebar current={screen} nav={nav}/>
      <div className="scroll-area" style={{ flex: 1, background: 'var(--bg)' }}>
        {screen === 'home' && <DesktopHome nav={nav}/>}
        {screen === 'list' && <DesktopList nav={nav}/>}
        {screen === 'detail' && <DesktopDetail task={task} nav={nav}/>}
        {screen === 'solve' && <DesktopSolve task={task} nav={nav}/>}
        {screen === 'progress' && <DesktopProgress/>}
        {screen === 'stats' && <DesktopStats/>}
      </div>
    </div>
  );
}

function DesktopSidebar({ current, nav }) {
  const items = [
    { id: 'home', label: 'Dzień dobry', icon: <Icon.sparkle/> },
    { id: 'list', label: 'Lista zadań', icon: <Icon.list/> },
    { id: 'progress', label: 'Postęp', icon: <Icon.grid/> },
    { id: 'stats', label: 'Statystyki', icon: <Icon.chart/> },
  ];
  return (
    <div style={{ width: 240, borderRight: '1px solid var(--line)', background: 'var(--surface)', padding: '20px 14px', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '0 6px 20px' }}>
        <LogoMark size={24}/>
        <div className="font-serif" style={{ fontSize: 16 }}>matura<span style={{ color: 'var(--accent)' }}>.</span>aa</div>
      </div>
      {items.map(i => (
        <button key={i.id} onClick={() => nav(i.id)} style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '9px 10px', borderRadius: 8,
          fontSize: 13, fontWeight: 500, textAlign: 'left',
          background: current === i.id ? 'var(--bg-2)' : 'transparent',
          color: current === i.id ? 'var(--ink)' : 'var(--ink-2)',
        }}>
          <span style={{ color: current === i.id ? 'var(--accent)' : 'var(--ink-3)' }}>{i.icon}</span>
          {i.label}
        </button>
      ))}
      <div style={{ flex: 1 }}/>
      {/* progress summary */}
      <div style={{ padding: 12, background: 'var(--bg-2)', borderRadius: 10, fontSize: 12 }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.3 }}>Do matury</div>
        <div className="font-serif" style={{ fontSize: 20, marginTop: 2 }}>16 dni</div>
        <div style={{ height: 4, background: 'var(--line)', borderRadius: 2, marginTop: 8, overflow: 'hidden' }}>
          <div style={{ width: '82%', height: '100%', background: 'var(--accent)' }}/>
        </div>
      </div>
      <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10, padding: '8px 6px' }}>
        <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--ink)', color: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600 }}>M</div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 500 }}>{USER.name}</div>
          <div style={{ fontSize: 10, color: 'var(--ink-3)' }}>Matura {USER.goal.level} · cel {USER.goal.target}%</div>
        </div>
      </div>
    </div>
  );
}

function DesktopHome({ nav }) {
  return (
    <div style={{ padding: '36px 48px 48px', maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>{USER.goal.exam} · Matura {USER.goal.level}</div>
      <h1 className="font-serif" style={{ fontSize: 52, lineHeight: 1.0, margin: '6px 0 0', letterSpacing: '-0.02em' }}>
        Zostało <em style={{ fontStyle: 'italic' }}>16 dni</em>, {USER.name}.
      </h1>
      <div style={{ fontSize: 15, color: 'var(--ink-2)', marginTop: 12 }}>
        Twój szacowany wynik to <b className="tabular">64%</b>. Do celu brakuje 16 punktów — poniżej co robić.
      </div>

      {/* Row: recommended + stats */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 20, marginTop: 32 }}>
        <button onClick={() => nav('detail', TASKS[3])} className="card" style={{ padding: 24, textAlign: 'left', background: 'linear-gradient(135deg, var(--surface), oklch(0.98 0.03 70) 150%)' }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
            <span className="chip chip-accent"><Icon.spark/> Na dziś</span>
            <span className="chip">Słaby temat — Geometria analityczna</span>
          </div>
          <div className="font-serif" style={{ fontSize: 28, lineHeight: 1.2, marginBottom: 10 }}>
            Dany jest trójkąt o wierzchołkach A = (−2, 1), B = (4, 3), C = (0, 5). Oblicz pole.
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
            <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>Zadanie 4 · 2025 PP · 3 pkt · średnie</div>
            <div className="btn btn-accent" style={{ padding: '10px 16px' }}>Zaczynamy <Icon.arrow style={{ width: 14, height: 14 }}/></div>
          </div>
        </button>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>Seria nauki</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
              <div className="font-serif tabular" style={{ fontSize: 36, lineHeight: 1 }}>{USER.streak}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>dni z rzędu</div>
            </div>
            <div style={{ display: 'flex', gap: 3, marginTop: 12 }}>
              {[1,1,1,1,1,1,1,1,1,1,1,0,0,0].map((d, i) => (
                <div key={i} style={{ flex: 1, height: 18, borderRadius: 3, background: d ? 'var(--accent)' : 'var(--line)' }}/>
              ))}
            </div>
          </div>
          <div className="card" style={{ padding: 18 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>Wbite zadania</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 4 }}>
              <div className="font-serif tabular" style={{ fontSize: 36, lineHeight: 1 }}>{USER.solvedCount}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-3)' }}>z 541</div>
            </div>
            <div style={{ height: 4, background: 'var(--line)', borderRadius: 2, marginTop: 14, overflow: 'hidden' }}>
              <div style={{ width: '23%', height: '100%', background: 'var(--ok)' }}/>
            </div>
          </div>
        </div>
      </div>

      {/* Weak topics grid */}
      <div style={{ marginTop: 40 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14 }}>
          <h2 className="font-serif" style={{ fontSize: 24, margin: 0 }}>Gdzie tracisz punkty</h2>
          <button onClick={() => nav('progress')} style={{ fontSize: 13, color: 'var(--ink-2)' }}>Pełny postęp →</button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
          {MASTERY.filter(m => m.score < 50).slice(0, 3).map(m => (
            <button key={m.tag} onClick={() => nav('list')} className="card" style={{ padding: 18, textAlign: 'left' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <div className="tabular" style={{ fontSize: 11, color: 'var(--ink-3)' }}>{MEGA_TAGS.find(x => x.id === m.mega)?.label}</div>
                <div className="tabular font-serif" style={{ fontSize: 24, color: 'var(--bad)' }}>{m.score}%</div>
              </div>
              <div style={{ fontSize: 15, fontWeight: 500, marginTop: 4 }}>{m.tag}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>{m.attempts} prób · cel {m.target}%</div>
              <div style={{ marginTop: 12, height: 4, background: 'var(--line)', borderRadius: 2, overflow: 'hidden' }}>
                <div style={{ width: `${m.score}%`, height: '100%', background: 'var(--bad)' }}/>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function DesktopList({ nav }) {
  const [filter, setFilter] = React.useState('all');
  const [topic, setTopic] = React.useState('all');
  const filtered = TASKS.filter(t => {
    if (filter === 'unsolved' && t.status !== 'none') return false;
    if (filter === 'solved' && t.status !== 'ok') return false;
    if (topic !== 'all' && t.mega !== topic) return false;
    return true;
  });
  return (
    <div style={{ padding: '36px 48px 48px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <div>
          <h1 className="font-serif" style={{ fontSize: 40, margin: 0, lineHeight: 1.1 }}>Zadania maturalne z matematyki</h1>
          <div style={{ fontSize: 14, color: 'var(--ink-3)', marginTop: 6 }}>541 oficjalnych zadań CKE · arkusze 2015–2025</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', border: '1px solid var(--line)', borderRadius: 8, background: 'var(--surface)' }}>
            <Icon.search style={{ width: 16, height: 16, color: 'var(--ink-3)' }}/>
            <input placeholder="Szukaj…" style={{ border: 'none', outline: 'none', fontSize: 13, width: 200, background: 'transparent' }}/>
          </div>
        </div>
      </div>

      {/* filters row */}
      <div style={{ display: 'flex', gap: 8, marginTop: 24, flexWrap: 'wrap' }}>
        {[
          { id: 'all', label: 'Wszystkie', n: 541 },
          { id: 'unsolved', label: 'Niewbite', n: 414, dot: 'none' },
          { id: 'wip', label: 'Ruszane', n: 23, dot: 'warn' },
          { id: 'solved', label: 'Wbite', n: 127, dot: 'ok' },
        ].map(tab => (
          <button key={tab.id} onClick={() => setFilter(tab.id)} style={{
            padding: '7px 14px', borderRadius: 9999, fontSize: 13, fontWeight: 500,
            background: filter === tab.id ? 'var(--ink)' : 'var(--surface)',
            color: filter === tab.id ? 'var(--bg)' : 'var(--ink-2)',
            border: '1px solid ' + (filter === tab.id ? 'var(--ink)' : 'var(--line)'),
            display: 'inline-flex', alignItems: 'center', gap: 6,
          }}>
            {tab.dot && <span className={`dot dot-${tab.dot}`}/>}
            {tab.label} <span className="tabular" style={{ opacity: 0.7 }}>{tab.n}</span>
          </button>
        ))}
        <div style={{ width: 1, background: 'var(--line)', margin: '0 4px' }}/>
        <button onClick={() => setTopic('all')} className={topic === 'all' ? 'chip chip-solid' : 'chip'}>Wszystkie działy</button>
        {MEGA_TAGS.map(m => (
          <button key={m.id} onClick={() => setTopic(m.id)} className={topic === m.id ? 'chip chip-solid' : 'chip'}>{m.label}</button>
        ))}
      </div>

      {/* table */}
      <div className="card" style={{ marginTop: 20, overflow: 'hidden' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '64px 2.2fr 1fr 1fr 100px 80px 80px', padding: '12px 18px', background: 'var(--bg-2)', fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.3, borderBottom: '1px solid var(--line)' }}>
          <div>#</div>
          <div>Treść zadania</div>
          <div>Temat</div>
          <div>Rok / poziom</div>
          <div>Trudność</div>
          <div>Punkty</div>
          <div>Status</div>
        </div>
        {filtered.map((t, i, arr) => {
          const mega = MEGA_TAGS.find(m => m.id === t.mega);
          return (
            <button key={t.id} onClick={() => nav('detail', t)} style={{
              display: 'grid', gridTemplateColumns: '64px 2.2fr 1fr 1fr 100px 80px 80px',
              padding: '14px 18px', textAlign: 'left', alignItems: 'center',
              borderBottom: i < arr.length - 1 ? '1px solid var(--line)' : 'none',
              background: 'transparent',
            }}>
              <div>
                <div style={{
                  width: 32, height: 32, borderRadius: 8,
                  background: t.status === 'ok' ? 'var(--ok-soft)' : t.status === 'warn' ? 'var(--warn-soft)' : 'transparent',
                  border: t.status === 'none' ? '1px dashed var(--line-2)' : '1px solid transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 12, fontWeight: 600,
                }}>
                  {t.num}
                </div>
              </div>
              <div style={{ fontSize: 14, color: 'var(--ink)', lineHeight: 1.4, paddingRight: 16 }}>{t.text}</div>
              <div style={{ fontSize: 12 }}>
                <div style={{ color: mega?.color, fontWeight: 500 }}>● {mega?.label}</div>
                <div style={{ color: 'var(--ink-3)', fontSize: 11 }}>{t.sub}</div>
              </div>
              <div className="tabular" style={{ fontSize: 13 }}>{t.year} <span style={{ color: 'var(--ink-3)' }}>{t.level}</span></div>
              <div>
                <div className="tabular" style={{ fontSize: 13, fontWeight: 500, color: t.difficulty > 60 ? 'var(--bad)' : t.difficulty > 40 ? 'var(--warn)' : 'var(--ok)' }}>{t.difficulty}</div>
                <div style={{ height: 3, background: 'var(--line)', borderRadius: 2, marginTop: 3, overflow: 'hidden', width: 50 }}>
                  <div style={{ width: `${t.difficulty}%`, height: '100%', background: t.difficulty > 60 ? 'var(--bad)' : t.difficulty > 40 ? 'var(--warn)' : 'var(--ok)' }}/>
                </div>
              </div>
              <div className="tabular" style={{ fontSize: 13 }}>{t.points}</div>
              <div>
                {t.status === 'ok' && <span className="chip chip-ok">Wbite</span>}
                {t.status === 'warn' && <span className="chip chip-warn">Częściowo</span>}
                {t.status === 'none' && <span className="chip">Niewbite</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Slim reuse of mobile components for detail/solve/progress/stats on desktop
function DesktopDetail({ task, nav }) {
  return (
    <div style={{ padding: '36px 48px 48px', maxWidth: 1100, margin: '0 auto' }}>
      <button onClick={() => nav('list')} style={{ fontSize: 13, color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 16 }}>
        <Icon.back style={{ width: 14, height: 14 }}/> Lista zadań
      </button>
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 32 }}>
        <div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 14 }}>
            <span className="chip chip-solid">Zadanie {task.num}</span>
            <span className="chip">{task.year} · {task.level}</span>
            <span className="chip">{task.type}</span>
            <span className="chip">{task.points} pkt</span>
          </div>
          <h1 className="font-serif" style={{ fontSize: 36, lineHeight: 1.2, margin: 0 }}>{task.text}</h1>
          <div style={{ display: 'flex', gap: 10, marginTop: 24 }}>
            <button onClick={() => nav('solve', task)} className="btn btn-accent" style={{ padding: '12px 20px', fontSize: 14 }}>
              <Icon.camera style={{ width: 16, height: 16 }}/> Rozwiąż i sprawdź z AI
            </button>
            <button className="btn btn-ghost" style={{ padding: '12px 20px', fontSize: 14 }}>
              <Icon.pdf style={{ width: 16, height: 16 }}/> Otwórz arkusz
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginTop: 32 }}>
            {[
              { l: 'Trudność', v: task.difficulty, unit: '/100', sub: task.difficulty < 40 ? 'łatwe' : task.difficulty < 65 ? 'średnie' : 'trudne' },
              { l: 'Rozwiązało', v: task.solveRate, unit: '%', sub: 'uczniów CKE' },
              { l: 'Twoje próby', v: task.attempts, unit: '', sub: `najlepiej ${task.best}/${task.points}` },
              { l: 'Wymaganie', v: task.req, unit: '', sub: 'CKE · Obszar I' },
            ].map(s => (
              <div key={s.l} className="card" style={{ padding: 14 }}>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>{s.l}</div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 2, marginTop: 4 }}>
                  <div className="font-serif tabular" style={{ fontSize: 24, lineHeight: 1 }}>{s.v}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-3)' }}>{s.unit}</div>
                </div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 3 }}>{s.sub}</div>
              </div>
            ))}
          </div>

          <div className="card" style={{ marginTop: 24, padding: 20 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 }}>Wymaganie z podstawy CKE</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <span className="font-mono" style={{ fontSize: 11, padding: '3px 8px', background: 'var(--ink)', color: 'var(--bg)', borderRadius: 4 }}>{task.req}</span>
              <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>Obszar I · Podstawa 2023</span>
            </div>
            <div style={{ fontSize: 14, color: 'var(--ink-2)', lineHeight: 1.55 }}>
              Zdający stosuje własności pierwiastków dowolnego stopnia, w tym związek pierwiastkowania z potęgowaniem oraz prawa działań na potęgach i pierwiastkach.
            </div>
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 }}>Oficjalne materiały</div>
          <div className="card" style={{ overflow: 'hidden' }}>
            {[
              { label: 'Arkusz egzaminacyjny', meta: 'str. 4', icon: <Icon.pdf/> },
              { label: 'Zasady oceniania', meta: 'rubryka CKE', icon: <Icon.book/> },
              { label: 'Sprawozdanie CKE', meta: 'statystyki', icon: <Icon.chart/> },
            ].map((row, i, arr) => (
              <button key={i} style={{
                width: '100%', textAlign: 'left', padding: '12px 14px',
                display: 'flex', alignItems: 'center', gap: 10,
                borderBottom: i < arr.length - 1 ? '1px solid var(--line)' : 'none',
              }}>
                <div style={{ color: 'var(--ink-2)' }}>{row.icon}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13 }}>{row.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>{row.meta}</div>
                </div>
                <Icon.chevR style={{ color: 'var(--ink-3)' }}/>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function DesktopSolve({ task, nav }) {
  // show the graded result layout on desktop
  const earned = 2, max = task.points;
  const criteria = [
    { status: 'ok', points: '1/1', label: 'Obliczenie długości odcinka AB', note: 'Poprawnie: |AB| = 2√10. Zapis wzoru odległości bezbłędny.' },
    { status: 'ok', points: '1/1', label: 'Zastosowanie wzoru na pole', note: 'Dobre podstawienie współrzędnych.' },
    { status: 'bad', points: '0/1', label: 'Uzasadnienie formalne', note: 'Brakuje wyjaśnienia, dlaczego wzór jest uprawniony.' },
  ];
  return (
    <div style={{ padding: '36px 48px 48px', maxWidth: 1100, margin: '0 auto' }}>
      <button onClick={() => nav('detail', task)} style={{ fontSize: 13, color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 16 }}>
        <Icon.back style={{ width: 14, height: 14 }}/> Wróć do zadania
      </button>
      <div style={{ padding: '28px 32px', borderRadius: 16, background: 'var(--warn-soft)' }}>
        <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>Zadanie {task.num} · {task.year} {task.level}</div>
        <div className="font-serif" style={{ fontSize: 32, lineHeight: 1.15, marginTop: 4 }}>Dobry kierunek, {USER.name}.</div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 14 }}>
          <div className="font-serif tabular" style={{ fontSize: 72, lineHeight: 1 }}>{earned}</div>
          <div className="font-serif tabular" style={{ fontSize: 28, color: 'var(--ink-3)' }}>/ {max} pkt</div>
          <div style={{ marginLeft: 16, fontSize: 14, color: 'var(--ink-2)', maxWidth: 500, lineHeight: 1.5 }}>
            Masz dobry warsztat rachunkowy — zgubiłeś punkt na formalnym uzasadnieniu. Geometria analityczna <b>+7</b> w ocenie opanowania.
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 20, marginTop: 24 }}>
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 }}>Oceniane kryteria — rubryka CKE</div>
          <div className="card" style={{ overflow: 'hidden' }}>
            {criteria.map((c, i) => (
              <div key={i} style={{ padding: 18, borderBottom: i < criteria.length - 1 ? '1px solid var(--line)' : 'none', display: 'flex', gap: 14 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
                  background: c.status === 'ok' ? 'var(--ok)' : 'var(--bad)',
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {c.status === 'ok' ? <Icon.check style={{ width: 14, height: 14 }}/> : <Icon.close style={{ width: 14, height: 14 }}/>}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: 14, fontWeight: 500 }}>{c.label}</div>
                    <div className="tabular" style={{ fontSize: 13, fontWeight: 600, color: c.status === 'bad' ? 'var(--bad)' : 'var(--ok)' }}>{c.points}</div>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.5 }}>{c.note}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 }}>Twoje rozwiązanie</div>
          <div className="card" style={{ padding: 12 }}>
            <div style={{
              width: '100%', aspectRatio: '3/4', borderRadius: 8,
              background: 'repeating-linear-gradient(0deg, oklch(0.98 0.005 80), oklch(0.98 0.005 80) 16px, oklch(0.90 0.01 80) 16px, oklch(0.90 0.01 80) 17px)',
              border: '1px solid var(--line)', position: 'relative', overflow: 'hidden',
            }}>
              <div style={{ padding: '30px 22px', fontFamily: 'Caveat, cursive', fontSize: 16, lineHeight: '17px', color: '#1a1a1a' }}>
                <div style={{ marginBottom: 8 }}>Zadanie 4.</div>
                <div>A=(−2,1), B=(4,3), C=(0,5)</div>
                <div style={{ marginTop: 16 }}>|AB|=√((4+2)²+(3-1)²)</div>
                <div>=√40=2√10</div>
                <div style={{ marginTop: 16 }}>P = ½ |4+16| = 10</div>
                <div style={{ marginTop: 16 }}>Odp: P = 10</div>
              </div>
              {/* AI annotation */}
              <div style={{
                position: 'absolute', top: '60%', right: 12, padding: '4px 8px',
                background: 'var(--bad)', color: '#fff', fontSize: 10, borderRadius: 4,
                transform: 'rotate(-3deg)',
              }}>brak uzasadnienia</div>
            </div>
          </div>

          <button onClick={() => nav('detail', TASKS[2])} className="card" style={{ marginTop: 16, padding: 16, textAlign: 'left', width: '100%' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 6 }}>Następne — podobny temat</div>
            <div className="font-serif" style={{ fontSize: 16, lineHeight: 1.3 }}>Rozwiąż nierówność 2x² − 5x − 3 ≥ 0</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>Zadanie 3 · 2025 PP · 2 pkt</div>
          </button>
        </div>
      </div>
    </div>
  );
}

function DesktopProgress() {
  return (
    <div style={{ padding: '36px 48px 48px' }}>
      <h1 className="font-serif" style={{ fontSize: 40, margin: 0, lineHeight: 1.1 }}>Postęp nauki</h1>
      <div style={{ fontSize: 14, color: 'var(--ink-3)', marginTop: 6 }}>Gdzie stoisz vs. gdzie chcesz być</div>

      <div className="card" style={{ marginTop: 24, padding: 24, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 24 }}>
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>Szacowany wynik</div>
          <div className="font-serif tabular" style={{ fontSize: 48, lineHeight: 1, marginTop: 4 }}>64<span style={{ fontSize: 22, color: 'var(--ink-3)' }}>%</span></div>
          <div style={{ fontSize: 12, color: 'var(--bad)', marginTop: 4 }}>−16 pkt do celu {USER.goal.target}%</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>Wbite</div>
          <div className="font-serif tabular" style={{ fontSize: 48, lineHeight: 1, marginTop: 4 }}>127</div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>z 541 zadań</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>Seria</div>
          <div className="font-serif tabular" style={{ fontSize: 48, lineHeight: 1, marginTop: 4 }}>{USER.streak}</div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>dni z rzędu</div>
        </div>
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4 }}>Punkty</div>
          <div className="font-serif tabular" style={{ fontSize: 48, lineHeight: 1, marginTop: 4 }}>284</div>
          <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 4 }}>z 512 możliwych</div>
        </div>
      </div>

      {/* mastery by mega tag */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginTop: 24 }}>
        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 }}>Opanowanie wg działów</div>
          <div className="card" style={{ overflow: 'hidden' }}>
            {MEGA_TAGS.map((m, i) => {
              const subs = MASTERY.filter(x => x.mega === m.id);
              const avg = Math.round(subs.reduce((s, x) => s + x.score, 0) / (subs.length || 1));
              return (
                <div key={m.id} style={{ padding: 18, borderBottom: i < MEGA_TAGS.length - 1 ? '1px solid var(--line)' : 'none' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: m.color }}/>
                      <div style={{ fontSize: 14, fontWeight: 500 }}>{m.label}</div>
                    </div>
                    <div className="font-serif tabular" style={{ fontSize: 20 }}>{avg}%</div>
                  </div>
                  <div style={{ height: 6, background: 'var(--line)', borderRadius: 3, marginTop: 10, overflow: 'hidden' }}>
                    <div style={{ width: `${avg}%`, height: '100%', background: m.color }}/>
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 6 }}>{subs.length} sub-tematów</div>
                </div>
              );
            })}
          </div>
        </div>

        <div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 }}>Arkusze PP</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {YEARS.slice(0, 6).map(y => {
              const grid = genYearGrid(y, 'PP');
              const ok = grid.filter(s => s === 'ok').length;
              return (
                <div key={y} className="card" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                    <div className="font-serif tabular" style={{ fontSize: 18 }}>{y}</div>
                    <div className="tabular" style={{ fontSize: 12 }}>{ok}/{grid.length}</div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${grid.length}, 1fr)`, gap: 3 }}>
                    {grid.map((s, i) => (
                      <div key={i} className={`cell ${s === 'ok' ? 'cell-ok' : s === 'warn' ? 'cell-warn' : s === 'bad' ? 'cell-bad' : ''}`} style={{ fontSize: 0, minHeight: 14 }}/>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function DesktopStats() {
  return (
    <div style={{ padding: '36px 48px 48px' }}>
      <h1 className="font-serif" style={{ fontSize: 40, margin: 0, lineHeight: 1.1 }}>Statystyki i wnioski</h1>
      <div style={{ fontSize: 14, color: 'var(--ink-3)', marginTop: 6 }}>Co robić dalej — zamiast surowych liczb</div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginTop: 28 }}>
        <InsightCardL icon="⚠️" tone="bad" title="Pochodne — największa dziura" body="28% skuteczności, tylko 2 próby. Na maturze PR ~8 pkt." cta="10 zadań →" />
        <InsightCardL icon="🎯" tone="warn" title="Stereometria — zaniedbana" body="3 próby w 2 tygodnie. Historycznie zadanie otwarte ~4 pkt." cta="Rozpocznij →" />
        <InsightCardL icon="📈" tone="ok" title="Funkcja liniowa — gotowe" body="91% skuteczności. Możesz odpuścić." cta="Zobacz →" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 20, marginTop: 24 }}>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 }}>Skuteczność w czasie (30 dni)</div>
          <TrendChart/>
        </div>
        <div className="card" style={{ padding: 24 }}>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 10 }}>Rozkład trudności Twoich prób</div>
          <div style={{ display: 'flex', gap: 4, alignItems: 'flex-end', height: 120 }}>
            {[8, 15, 22, 38, 52, 48, 40, 28, 18, 8].map((v, i) => (
              <div key={i} style={{ flex: 1, height: v * 1.7, borderRadius: 3,
                background: i < 3 ? 'var(--ok)' : i < 7 ? 'var(--warn)' : 'var(--bad)', opacity: 0.85 }}/>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 10, color: 'var(--ink-3)' }}>
            <span>łatwe</span><span>średnie</span><span>trudne</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function InsightCardL({ icon, tone, title, body, cta }) {
  const bgMap = { ok: 'var(--ok-soft)', warn: 'var(--warn-soft)', bad: 'var(--bad-soft)' };
  return (
    <div className="card" style={{ padding: 20, background: bgMap[tone] }}>
      <div style={{ fontSize: 24, marginBottom: 10 }}>{icon}</div>
      <div style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>{title}</div>
      <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>{body}</div>
      <button style={{ fontSize: 13, fontWeight: 500, color: 'var(--ink)', marginTop: 12 }}>{cta}</button>
    </div>
  );
}

window.DesktopApp = DesktopApp;

Object.assign(window, { DesktopApp, DesktopSidebar, DesktopHome, DesktopList, DesktopDetail, DesktopSolve, DesktopProgress, DesktopStats, InsightCardL });
