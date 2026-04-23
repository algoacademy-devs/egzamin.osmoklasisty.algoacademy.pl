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
            <span className="chip chip-accent" style={{ fontSize: 10 }}><Icon.spark/> Słabe miejsce</span>
            <span className="chip" style={{ fontSize: 10 }}>3 pkt · otwarte</span>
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
  const [level, setLevel] = React.useState('PP');
  const [status, setStatus] = React.useState('all');
  const [search, setSearch] = React.useState('');
  const [openYear, setOpenYear] = React.useState(2025);

  const matches = (t) => {
    if (t.level !== level) return false;
    if (status === 'unsolved' && t.status !== 'none') return false;
    if (status === 'wip' && t.status !== 'warn') return false;
    if (status === 'solved' && t.status !== 'ok') return false;
    if (search && !t.text.toLowerCase().includes(search.toLowerCase()) && !t.num.includes(search)) return false;
    return true;
  };
  const filtered = TASKS.filter(matches);
  const totalForLevel = TASKS.filter(t => t.level === level).length;

  // Synthetic year counts (pipeline has 541 tasks; demo TASKS has 12). Show plausible counts.
  const byYear = {};
  YEARS.forEach(y => { byYear[y] = { all: [], ok: 0, warn: 0, none: 0 }; });
  filtered.forEach(t => { if (byYear[t.year]) byYear[t.year].all.push(t); });
  const YEAR_COUNTS = { // plausible totals (PP ~34/year, PR ~15/year)
    PP: { 2025: 35, 2024: 35, 2023: 35, 2022: 34, 2021: 34, 2020: 34, 2019: 34, 2018: 34, 2017: 34, 2016: 34, 2015: 34 },
    PR: { 2025: 16, 2024: 16, 2023: 16, 2022: 15, 2021: 15, 2020: 15, 2019: 15, 2018: 15, 2017: 15, 2016: 15, 2015: 15 },
  };

  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      <div style={{ padding: '14px 18px 10px', background: 'var(--bg)', position: 'sticky', top: 0, zIndex: 5 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <div className="font-serif" style={{ fontSize: 26, lineHeight: 1.1 }}>Baza zadań</div>
          <div className="tabular" style={{ fontSize: 12, color: 'var(--ink-3)' }}>{totalForLevel} zadań</div>
        </div>

        {/* Level segmented control — the primary axis */}
        <div style={{
          marginTop: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0,
          padding: 3, background: 'var(--bg-2)', borderRadius: 10,
          border: '1px solid var(--line)',
        }}>
          {[
            { id: 'PP', label: 'Podstawa', sub: 'PP · obowiązkowa' },
            { id: 'PR', label: 'Rozszerzenie', sub: 'PR · dodatkowa' },
          ].map(l => (
            <button key={l.id} onClick={() => setLevel(l.id)} style={{
              padding: '8px 10px', borderRadius: 8, textAlign: 'center',
              background: level === l.id ? 'var(--surface)' : 'transparent',
              boxShadow: level === l.id ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
              transition: 'all .15s',
            }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: level === l.id ? 'var(--ink)' : 'var(--ink-2)' }}>{l.label}</div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 1 }}>{l.sub}</div>
            </button>
          ))}
        </div>

        {/* Search + status row */}
        <div style={{
          marginTop: 10, display: 'flex', alignItems: 'center', gap: 8,
          padding: '9px 12px', background: 'var(--surface)', border: '1px solid var(--line)',
          borderRadius: 10,
        }}>
          <Icon.search style={{ color: 'var(--ink-3)', width: 16, height: 16 }}/>
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Szukaj numeru lub treści…"
            style={{ flex: 1, border: 'none', outline: 'none', fontSize: 13, background: 'transparent' }}/>
        </div>

        <div style={{ display: 'flex', gap: 6, marginTop: 8, overflowX: 'auto' }}>
          {[
            { id: 'all', label: 'Wszystkie' },
            { id: 'unsolved', label: 'Nierozwiązane', dot: 'none' },
            { id: 'wip', label: 'Częściowo', dot: 'warn' },
            { id: 'solved', label: 'Wbite', dot: 'ok' },
          ].map(tab => (
            <button key={tab.id} onClick={() => setStatus(tab.id)} style={{
              padding: '5px 10px', borderRadius: 9999, fontSize: 11, fontWeight: 500,
              whiteSpace: 'nowrap',
              background: status === tab.id ? 'var(--ink)' : 'transparent',
              color: status === tab.id ? 'var(--bg)' : 'var(--ink-2)',
              border: '1px solid ' + (status === tab.id ? 'var(--ink)' : 'var(--line)'),
              display: 'inline-flex', alignItems: 'center', gap: 5,
            }}>
              {tab.dot && <span className={`dot dot-${tab.dot}`} style={{ opacity: status === tab.id ? 0.8 : 1 }}/>}
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Year-grouped list */}
      <div style={{ padding: '4px 14px 28px' }}>
        {YEARS.map(year => {
          const tasks = byYear[year]?.all || [];
          const total = YEAR_COUNTS[level][year];
          const isOpen = openYear === year;
          // rough status distribution synthesized for the year
          const seed = year * 17;
          const okCount = Math.round(total * ((seed % 30 + 15) / 100));
          const warnCount = Math.round(total * (8 / 100));
          const noneCount = total - okCount - warnCount;
          const pct = Math.round((okCount / total) * 100);

          return (
            <div key={year} style={{
              marginBottom: 8, background: 'var(--surface)',
              borderRadius: 12, border: '1px solid var(--line)', overflow: 'hidden',
            }}>
              <button onClick={() => setOpenYear(isOpen ? null : year)} style={{
                width: '100%', padding: '12px 14px', textAlign: 'left',
                display: 'flex', alignItems: 'center', gap: 12,
              }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                    <div className="font-serif tabular" style={{ fontSize: 20, lineHeight: 1 }}>{year}</div>
                    <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>
                      Matura {level} · <span className="tabular">{total}</span> zadań
                    </div>
                  </div>
                  {/* mini progress bar */}
                  <div style={{
                    marginTop: 7, height: 4, borderRadius: 2, overflow: 'hidden',
                    background: 'var(--line)', display: 'flex',
                  }}>
                    <div style={{ width: `${(okCount / total) * 100}%`, background: 'var(--ok)' }}/>
                    <div style={{ width: `${(warnCount / total) * 100}%`, background: 'var(--warn)' }}/>
                  </div>
                  <div style={{ display: 'flex', gap: 10, marginTop: 5, fontSize: 10, color: 'var(--ink-3)' }}>
                    <span><span className="dot dot-ok" style={{ marginRight: 3 }}/><span className="tabular">{okCount}</span> wbite</span>
                    <span><span className="dot dot-warn" style={{ marginRight: 3 }}/><span className="tabular">{warnCount}</span> częściowo</span>
                    <span className="tabular" style={{ marginLeft: 'auto', color: 'var(--ink-2)', fontWeight: 500 }}>{pct}%</span>
                  </div>
                </div>
                <div style={{
                  transform: isOpen ? 'rotate(180deg)' : 'none',
                  transition: 'transform .2s', color: 'var(--ink-3)', flexShrink: 0,
                }}>
                  <Icon.chevD/>
                </div>
              </button>

              {isOpen && (
                <div style={{ borderTop: '1px solid var(--line)', background: 'var(--bg)' }}>
                  {tasks.length > 0 ? tasks.map(t => (
                    <MobileTaskRow key={t.id} t={t} onClick={() => nav('detail', t)}/>
                  )) : null}
                  {/* placeholder rows to imply the full set */}
                  {tasks.length < total && (
                    <div style={{ padding: '12px 14px', fontSize: 11, color: 'var(--ink-3)', textAlign: 'center' }}>
                      + {total - tasks.length} więcej zadań z {year} {level}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MobileTaskRow({ t, onClick }) {
  const statusBg = t.status === 'ok' ? 'var(--ok-soft)' :
                   t.status === 'warn' ? 'var(--warn-soft)' : 'transparent';
  const statusDot = t.status === 'ok' ? 'var(--ok)' :
                    t.status === 'warn' ? 'var(--warn)' : 'var(--line-2)';
  return (
    <button onClick={onClick} style={{
      width: '100%', textAlign: 'left', padding: '12px 14px',
      display: 'flex', gap: 12, alignItems: 'flex-start',
      borderBottom: '1px solid var(--line)', background: 'transparent',
    }}>
      <div style={{
        width: 32, height: 32, borderRadius: 8, background: statusBg,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        border: t.status === 'none' ? '1px dashed var(--line-2)' : '1px solid transparent',
        flexShrink: 0,
      }}>
        <div className="tabular" style={{ fontSize: 12, fontWeight: 600, color: 'var(--ink)', lineHeight: 1 }}>{t.num}</div>
        <div style={{ width: 4, height: 4, borderRadius: '50%', background: statusDot, marginTop: 3 }}/>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, color: 'var(--ink)', lineHeight: 1.35, textWrap: 'pretty' }}>
          {t.text.length > 80 ? t.text.slice(0, 78) + '…' : t.text}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 5, fontSize: 10, color: 'var(--ink-3)' }}>
          <span>{t.type === 'Zamknięte ABCD' ? 'Zamknięte' : 'Otwarte'}</span>
          <span>·</span>
          <span className="tabular">{t.points} pkt</span>
        </div>
      </div>
      <div style={{ textAlign: 'right', flexShrink: 0 }}>
        <div className="tabular" style={{
          fontSize: 10, fontWeight: 600, color: 'var(--ink-2)',
          padding: '2px 6px', borderRadius: 4, background: 'var(--bg-2)', display: 'inline-block',
        }}>
          {t.difficulty}
        </div>
      </div>
    </button>
  );
}

window.MobileHome = MobileHome;
window.MobileList = MobileList;
window.MobileHeader = MobileHeader;

Object.assign(window, { MobileHeader, MobileHome, MobileList, MobileTaskRow });
