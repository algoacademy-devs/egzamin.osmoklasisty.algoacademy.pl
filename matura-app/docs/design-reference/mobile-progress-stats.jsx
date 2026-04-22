// Mobile screens — iOS-style layout, top header + bottom tab bar
// Each screen returns the scrollable body; the shell handles header/footer.

function MobileHeader({ title, subtitle, back, onBack, right }) {
  return (
    <div style={{
      padding: '14px 18px 10px', display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between',
      gap: 12, borderBottom: '1px solid var(--line)', background: 'var(--bg)',
    }}>
      <div style={{ minWidth: 0 }}>
        {back && (
          <button onClick={onBack} style={{
            display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13,
            color: 'var(--ink-2)', marginBottom: 4,
          }}>
            <Icon.back style={{ width: 14, height: 14 }} /> {back}
          </button>
        )}
        <div className="font-serif" style={{ fontSize: 26, lineHeight: 1.1, color: 'var(--ink)' }}>{title}</div>
        {subtitle && <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>{subtitle}</div>}
      </div>
      {right}
    </div>
  );
}

// ─── HOME / DASHBOARD ─────────────────────────────────────────
function MobileHome({ nav }) {
  const pct = Math.round((USER.totalPoints / 350) * 100);
  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      {/* hero — warm greeting */}
      <div style={{ padding: '20px 18px 18px', background: 'linear-gradient(180deg, var(--accent-soft), var(--bg) 70%)' }}>
        <div style={{ fontSize: 13, color: 'var(--ink-2)', letterSpacing: 0.2 }}>
          Cześć, {USER.name} · <span className="tabular">{USER.goal.exam}</span>
        </div>
        <div className="font-serif" style={{ fontSize: 32, lineHeight: 1.05, marginTop: 6, color: 'var(--ink)' }}>
          Zostało <em style={{ fontStyle: 'italic' }}>16 dni</em> do matury.
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 6 }}>
          Cel: matura {USER.goal.level} z wynikiem <span className="tabular">{USER.goal.target}%</span>
        </div>

        {/* streak + stats row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginTop: 16 }}>
          <div className="card" style={{ padding: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--ink-3)' }}>
              <Icon.fire style={{ width: 12, height: 12, color: 'var(--accent)' }} /> SERIA
            </div>
            <div className="tabular font-serif" style={{ fontSize: 28, marginTop: 2 }}>{USER.streak}</div>
            <div style={{ fontSize: 10, color: 'var(--ink-3)' }}>dni z rzędu</div>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>WBITE</div>
            <div className="tabular font-serif" style={{ fontSize: 28, marginTop: 2 }}>{USER.solvedCount}</div>
            <div style={{ fontSize: 10, color: 'var(--ink-3)' }}>z 541 zadań</div>
          </div>
          <div className="card" style={{ padding: 12 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>PUNKTY</div>
            <div className="tabular font-serif" style={{ fontSize: 28, marginTop: 2 }}>{USER.totalPoints}</div>
            <div style={{ fontSize: 10, color: 'var(--ink-3)' }}>łącznie</div>
          </div>
        </div>
      </div>

      {/* Today's recommendation — the hero card */}
      <div style={{ padding: '16px 18px 8px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Na dziś · dobrane do Ciebie
        </div>
        <button onClick={() => nav('detail', TASKS[3])} className="card" style={{
          width: '100%', padding: 16, textAlign: 'left', display: 'block',
          border: '1px solid var(--line)',
          background: 'linear-gradient(135deg, var(--surface), oklch(0.99 0.02 70))',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
            <span className="chip chip-accent" style={{ fontSize: 10 }}><Icon.spark/> Słaby temat</span>
            <span className="chip" style={{ fontSize: 10 }}>Geometria analityczna</span>
          </div>
          <div className="font-serif" style={{ fontSize: 20, lineHeight: 1.25, color: 'var(--ink)' }}>
            Dany jest trójkąt o wierzchołkach A = (−2, 1), B = (4, 3), C = (0, 5). Oblicz pole.
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 }}>
            <div style={{ display: 'flex', gap: 8, fontSize: 11, color: 'var(--ink-3)' }}>
              <span>Zadanie 4 · 2025 PP</span>
              <span>·</span>
              <span>3 pkt</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500, color: 'var(--accent-ink)' }}>
              Zaczynamy <Icon.arrow style={{ width: 16, height: 16 }}/>
            </div>
          </div>
        </button>
      </div>

      {/* Weak topics — actionable */}
      <div style={{ padding: '16px 18px 8px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase' }}>Słabe tematy</div>
          <button onClick={() => nav('progress')} style={{ fontSize: 12, color: 'var(--ink-2)' }}>Postęp →</button>
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          {USER.weakTopics.map((t, i) => {
            const m = MASTERY.find(x => x.tag === t) || { score: 30, attempts: 1 };
            return (
              <button key={t} onClick={() => nav('list')} style={{
                width: '100%', textAlign: 'left', padding: '12px 14px',
                display: 'flex', alignItems: 'center', gap: 10,
                borderBottom: i < USER.weakTopics.length - 1 ? '1px solid var(--line)' : 'none',
                background: 'transparent',
              }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--bad-soft)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 13, fontWeight: 600, color: 'var(--bad)' }} className="tabular">
                  {m.score}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500 }}>{t}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>{m.attempts} prób · poniżej celu</div>
                </div>
                <Icon.chevR style={{ color: 'var(--ink-3)' }} />
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent activity strip */}
      <div style={{ padding: '16px 18px 28px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Ostatnio
        </div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--ok)' }}/>
            <div style={{ flex: 1, fontSize: 13 }}>Zadanie 1 · 2025 PP <span style={{ color: 'var(--ink-3)' }}>— 1/1 pkt</span></div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>wczoraj</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--warn)' }}/>
            <div style={{ flex: 1, fontSize: 13 }}>Zadanie 7 · 2024 PP <span style={{ color: 'var(--ink-3)' }}>— 1/2 pkt</span></div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>wczoraj</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--ok)' }}/>
            <div style={{ flex: 1, fontSize: 13 }}>Zadanie 11 · 2023 PP <span style={{ color: 'var(--ink-3)' }}>— 3/3 pkt</span></div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>2 dni temu</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── TASK LIST ────────────────────────────────────────────────
function MobileList({ nav }) {
  const [filter, setFilter] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [topic, setTopic] = React.useState('all');

  const filtered = TASKS.filter(t => {
    if (filter === 'unsolved' && t.status !== 'none') return false;
    if (filter === 'wip' && t.status !== 'warn') return false;
    if (filter === 'solved' && t.status !== 'ok') return false;
    if (topic !== 'all' && t.mega !== topic) return false;
    if (search && !t.text.toLowerCase().includes(search.toLowerCase()) && !t.num.includes(search)) return false;
    return true;
  });

  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      <div style={{ padding: '14px 18px 10px' }}>
        <div className="font-serif" style={{ fontSize: 26, lineHeight: 1.1 }}>Lista zadań</div>
        <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>541 oficjalnych zadań CKE · 2015–2025</div>

        {/* search */}
        <div style={{
          marginTop: 12, display: 'flex', alignItems: 'center', gap: 8,
          padding: '10px 12px', background: 'var(--surface)', border: '1px solid var(--line)',
          borderRadius: 12,
        }}>
          <Icon.search style={{ color: 'var(--ink-3)', width: 18, height: 18 }}/>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Szukaj zadania, numeru, tematu…"
            style={{ flex: 1, border: 'none', outline: 'none', fontSize: 14, background: 'transparent' }}/>
        </div>

        {/* status tabs */}
        <div style={{ display: 'flex', gap: 6, marginTop: 10, overflowX: 'auto' }}>
          {[
            { id: 'all', label: 'Wszystkie', count: 541 },
            { id: 'unsolved', label: 'Niewbite', count: 414, dot: 'none' },
            { id: 'wip', label: 'Ruszane', count: 23, dot: 'warn' },
            { id: 'solved', label: 'Wbite', count: 127, dot: 'ok' },
          ].map(tab => (
            <button key={tab.id} onClick={() => setFilter(tab.id)} style={{
              padding: '7px 12px', borderRadius: 9999, fontSize: 12, fontWeight: 500,
              whiteSpace: 'nowrap',
              background: filter === tab.id ? 'var(--ink)' : 'var(--surface)',
              color: filter === tab.id ? 'var(--bg)' : 'var(--ink-2)',
              border: '1px solid ' + (filter === tab.id ? 'var(--ink)' : 'var(--line)'),
              display: 'inline-flex', alignItems: 'center', gap: 6,
            }}>
              {tab.dot && <span className={`dot dot-${tab.dot}`} style={{ opacity: filter === tab.id ? 0.8 : 1 }}/>}
              {tab.label} <span style={{ opacity: 0.6 }} className="tabular">{tab.count}</span>
            </button>
          ))}
        </div>

        {/* topic chips */}
        <div style={{ display: 'flex', gap: 6, marginTop: 8, overflowX: 'auto' }}>
          <button onClick={() => setTopic('all')} className={topic === 'all' ? 'chip chip-solid' : 'chip'} style={{ whiteSpace: 'nowrap' }}>Wszystkie działy</button>
          {MEGA_TAGS.map(m => (
            <button key={m.id} onClick={() => setTopic(m.id)} className={topic === m.id ? 'chip chip-solid' : 'chip'} style={{ whiteSpace: 'nowrap' }}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* task rows */}
      <div style={{ padding: '4px 12px 28px' }}>
        {filtered.map(t => <MobileTaskRow key={t.id} t={t} onClick={() => nav('detail', t)}/>)}
        {filtered.length === 0 && (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--ink-3)' }}>
            Nic nie pasuje. Wyczyść filtry.
          </div>
        )}
      </div>
    </div>
  );
}

function MobileTaskRow({ t, onClick }) {
  const statusBg = t.status === 'ok' ? 'var(--ok-soft)' :
                   t.status === 'warn' ? 'var(--warn-soft)' : 'transparent';
  const statusDot = t.status === 'ok' ? 'var(--ok)' :
                    t.status === 'warn' ? 'var(--warn)' : 'var(--line-2)';
  const mega = MEGA_TAGS.find(m => m.id === t.mega);
  return (
    <button onClick={onClick} style={{
      width: '100%', textAlign: 'left', padding: '14px 12px',
      display: 'flex', gap: 12, alignItems: 'flex-start',
      borderBottom: '1px solid var(--line)', background: 'transparent',
    }}>
      <div style={{
        width: 36, height: 36, borderRadius: 8, background: statusBg,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        border: t.status === 'none' ? '1px dashed var(--line-2)' : '1px solid transparent',
        flexShrink: 0,
      }}>
        <div className="tabular" style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)', lineHeight: 1 }}>{t.num}</div>
        <div style={{ width: 5, height: 5, borderRadius: '50%', background: statusDot, marginTop: 3 }}/>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 14, color: 'var(--ink)', lineHeight: 1.35, textWrap: 'pretty' }}>
          {t.text.length > 90 ? t.text.slice(0, 88) + '…' : t.text}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 6, fontSize: 11, color: 'var(--ink-3)', flexWrap: 'wrap' }}>
          <span>{t.year} {t.level}</span>
          <span>·</span>
          <span style={{ color: mega?.color }}>● {mega?.label}</span>
          <span>·</span>
          <span className="tabular">{t.points} pkt</span>
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div className="tabular" style={{
          fontSize: 11, fontWeight: 500, color: t.difficulty > 60 ? 'var(--bad)' : t.difficulty > 40 ? 'var(--warn)' : 'var(--ok)',
          padding: '2px 6px', borderRadius: 4, background: 'var(--bg-2)', display: 'inline-block',
        }}>
          {t.difficulty}
        </div>
        <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 3 }}>trudność</div>
      </div>
    </button>
  );
}

window.MobileHome = MobileHome;
window.MobileList = MobileList;
window.MobileHeader = MobileHeader;

Object.assign(window, { MobileHeader, MobileHome, MobileList, MobileTaskRow });
