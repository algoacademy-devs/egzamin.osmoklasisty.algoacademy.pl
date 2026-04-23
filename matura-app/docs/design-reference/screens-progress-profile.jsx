// Progress + Profile screens — same visual language as Home/List

function MobileProgress({ nav }) {
  const [megaFilter, setMegaFilter] = React.useState('all');
  const byMega = MEGA_TAGS.map(m => {
    const items = MASTERY.filter(x => x.mega === m.id);
    const avg = items.length ? Math.round(items.reduce((a, x) => a + x.score, 0) / items.length) : 0;
    return { ...m, items, avg };
  });
  const overallAvg = Math.round(MASTERY.reduce((a, x) => a + x.score, 0) / MASTERY.length);

  const filtered = megaFilter === 'all' ? MASTERY : MASTERY.filter(x => x.mega === megaFilter);
  const sorted = [...filtered].sort((a, b) => a.score - b.score);

  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      <div style={{ padding: '14px 18px 10px' }}>
        <div className="font-serif" style={{ fontSize: 26, lineHeight: 1.1 }}>Postęp</div>
        <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>
          Opanowanie tematów · zgodnie z wymaganiami CKE
        </div>
      </div>

      {/* Overall readiness hero */}
      <div style={{ padding: '6px 18px 16px' }}>
        <div className="card" style={{ padding: 16, background: 'linear-gradient(135deg, var(--accent-soft), var(--surface))' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase' }}>
              Gotowość do matury
            </div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>
              cel <span className="tabular" style={{ color: 'var(--ink-2)', fontWeight: 500 }}>{USER.goal.target}%</span>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, marginTop: 6 }}>
            <div className="font-serif tabular" style={{ fontSize: 52, lineHeight: 1 }}>{overallAvg}</div>
            <div className="font-serif" style={{ fontSize: 22, color: 'var(--ink-3)' }}>%</div>
            <div style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--ok)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Icon.trend style={{ width: 14, height: 14 }}/> <span className="tabular">+4</span> w tym tygodniu
            </div>
          </div>

          {/* progress bar with goal marker */}
          <div style={{ marginTop: 14, position: 'relative' }}>
            <div style={{ height: 8, borderRadius: 4, background: 'var(--line)' }}>
              <div style={{ width: `${overallAvg}%`, height: '100%', borderRadius: 4, background: 'var(--accent)' }}/>
            </div>
            <div style={{ position: 'absolute', top: -3, left: `${USER.goal.target}%`, width: 2, height: 14, background: 'var(--ink)', transform: 'translateX(-1px)' }}/>
          </div>
          <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 10, lineHeight: 1.45, textWrap: 'pretty' }}>
            Do celu brakuje <b className="tabular">{Math.max(0, USER.goal.target - overallAvg)} pkt procentowych</b>. W najbliższych 16 dniach skupiamy się na pochodnych i stereometrii.
          </div>
        </div>
      </div>

      {/* Mega-tag summary row */}
      <div style={{ padding: '4px 18px 12px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Działy
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          {byMega.map(m => (
            <button key={m.id} onClick={() => setMegaFilter(megaFilter === m.id ? 'all' : m.id)} className="card" style={{
              padding: 12, textAlign: 'left',
              border: megaFilter === m.id ? `1.5px solid ${m.color}` : '1px solid var(--line)',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--ink-3)' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: m.color }}/>
                {m.label}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 3, marginTop: 4 }}>
                <div className="font-serif tabular" style={{ fontSize: 24, lineHeight: 1 }}>{m.avg}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>%</div>
              </div>
              <div style={{ marginTop: 8, height: 4, borderRadius: 2, background: 'var(--line)', overflow: 'hidden' }}>
                <div style={{ width: `${m.avg}%`, height: '100%', background: m.color }}/>
              </div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 4 }}>{m.items.length} tematów</div>
            </button>
          ))}
        </div>
      </div>

      {/* Mastery list */}
      <div style={{ padding: '4px 18px 8px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 8 }}>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase' }}>
            {megaFilter === 'all' ? 'Wszystkie tematy' : MEGA_TAGS.find(m => m.id === megaFilter)?.label} · od słabych
          </div>
          {megaFilter !== 'all' && (
            <button onClick={() => setMegaFilter('all')} style={{ fontSize: 12, color: 'var(--ink-2)' }}>Pokaż wszystkie</button>
          )}
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          {sorted.map((m, i) => {
            const mega = MEGA_TAGS.find(x => x.id === m.mega);
            const pctOfTarget = Math.round((m.score / m.target) * 100);
            const statusColor = m.score < 40 ? 'var(--bad)' : m.score < 70 ? 'var(--warn)' : 'var(--ok)';
            const bgColor = m.score < 40 ? 'var(--bad-soft)' : m.score < 70 ? 'var(--warn-soft)' : 'var(--ok-soft)';
            return (
              <button key={m.tag} onClick={() => nav('list')} style={{
                width: '100%', textAlign: 'left', padding: '14px',
                display: 'flex', alignItems: 'center', gap: 12,
                borderBottom: i < sorted.length - 1 ? '1px solid var(--line)' : 'none',
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: 10, background: bgColor,
                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <div className="font-serif tabular" style={{ fontSize: 16, fontWeight: 600, color: statusColor, lineHeight: 1 }}>
                    {m.score}
                  </div>
                  <div style={{ fontSize: 9, color: statusColor, marginTop: 1 }}>%</div>
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--ink)', lineHeight: 1.3 }}>{m.tag}</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, fontSize: 11, color: 'var(--ink-3)' }}>
                    <span style={{ color: mega?.color }}>●</span>
                    <span>{mega?.label}</span>
                    <span>·</span>
                    <span className="tabular">{m.attempts} prób</span>
                  </div>
                  <div style={{ marginTop: 6, position: 'relative', height: 3, borderRadius: 2, background: 'var(--line)' }}>
                    <div style={{ width: `${Math.min(100, m.score)}%`, height: '100%', borderRadius: 2, background: statusColor }}/>
                    <div style={{ position: 'absolute', top: -2, left: `${m.target}%`, width: 1.5, height: 7, background: 'var(--ink)', transform: 'translateX(-1px)' }}/>
                  </div>
                </div>
                <Icon.chevR style={{ color: 'var(--ink-3)', flexShrink: 0 }}/>
              </button>
            );
          })}
        </div>
      </div>

      {/* 7-day activity */}
      <div style={{ padding: '16px 18px 28px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Ostatnie 7 dni
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6, height: 80 }}>
            {[
              { d: 'Pn', v: 4, pts: 7 },
              { d: 'Wt', v: 2, pts: 3 },
              { d: 'Śr', v: 6, pts: 12 },
              { d: 'Cz', v: 3, pts: 5 },
              { d: 'Pt', v: 8, pts: 16 },
              { d: 'Sb', v: 5, pts: 9 },
              { d: 'Nd', v: 7, pts: 14, today: true },
            ].map((b, i) => (
              <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div style={{ flex: 1, width: '100%', display: 'flex', alignItems: 'flex-end' }}>
                  <div style={{
                    width: '100%', height: `${(b.v / 8) * 100}%`,
                    background: b.today ? 'var(--accent)' : 'var(--ink-2)',
                    borderRadius: 4,
                    opacity: b.today ? 1 : 0.75,
                  }}/>
                </div>
                <div style={{ fontSize: 10, color: b.today ? 'var(--accent-ink)' : 'var(--ink-3)', fontWeight: b.today ? 600 : 400 }}>
                  {b.d}
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
            <div>
              <div className="tabular font-serif" style={{ fontSize: 22 }}>35</div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)' }}>zadań w tym tygodniu</div>
            </div>
            <div>
              <div className="tabular font-serif" style={{ fontSize: 22 }}>66</div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)' }}>punktów zdobytych</div>
            </div>
            <div>
              <div className="tabular font-serif" style={{ fontSize: 22 }}>42<span style={{ fontSize: 13, color: 'var(--ink-3)' }}>min</span></div>
              <div style={{ fontSize: 10, color: 'var(--ink-3)' }}>średnio dziennie</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── PROFILE ──────────────────────────────────────────────────
function MobileProfile({ nav }) {
  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      {/* profile hero */}
      <div style={{ padding: '18px 18px 18px', textAlign: 'center', background: 'linear-gradient(180deg, var(--accent-soft), var(--bg) 90%)' }}>
        <div style={{
          width: 76, height: 76, borderRadius: '50%', margin: '0 auto 10px',
          background: 'linear-gradient(135deg, var(--accent), oklch(0.72 0.15 55))',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          color: '#fff', fontSize: 32, fontFamily: 'var(--font-serif)', fontWeight: 500,
          boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
        }}>
          {USER.name[0]}
        </div>
        <div className="font-serif" style={{ fontSize: 24, lineHeight: 1.1 }}>{USER.name} Kowalska</div>
        <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 2 }}>IV LO im. Marii Skłodowskiej · klasa 3c</div>
      </div>

      {/* Exam goal card — the most important thing */}
      <div style={{ padding: '4px 18px 12px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Mój cel maturalny
        </div>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 52, height: 52, borderRadius: 14, background: 'var(--bg-2)',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
              border: '1px solid var(--line)', flexShrink: 0,
            }}>
              <div className="font-serif tabular" style={{ fontSize: 22, lineHeight: 1, color: 'var(--ink)' }}>16</div>
              <div style={{ fontSize: 8, color: 'var(--ink-3)', letterSpacing: 0.3, marginTop: 1, textTransform: 'uppercase' }}>dni</div>
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="font-serif" style={{ fontSize: 18, lineHeight: 1.2 }}>Matura {USER.goal.level}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 2 }}>
                {USER.goal.exam} · cel <b className="tabular">{USER.goal.target}%</b>
              </div>
            </div>
            <button style={{ fontSize: 12, color: 'var(--accent-ink)', fontWeight: 500, padding: '6px 10px' }}>
              Zmień
            </button>
          </div>
          <div style={{
            marginTop: 14, padding: 12, background: 'var(--bg-2)', borderRadius: 10,
            fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.45,
          }}>
            Żeby osiągnąć cel, rozwiąż <b>średnio 8 zadań dziennie</b> — z czego co najmniej 3 z działów uznanych za słabe.
          </div>
        </div>
      </div>

      {/* streak + stats */}
      <div style={{ padding: '4px 18px 12px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: 'var(--ink-3)' }}>
              <Icon.fire style={{ width: 12, height: 12, color: 'var(--accent)' }}/> SERIA
            </div>
            <div className="tabular font-serif" style={{ fontSize: 32, marginTop: 4, lineHeight: 1 }}>{USER.streak}</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 3 }}>dni z rzędu</div>
            <div style={{ marginTop: 10, display: 'flex', gap: 2 }}>
              {Array.from({ length: 14 }).map((_, i) => (
                <div key={i} style={{
                  flex: 1, height: 4, borderRadius: 1,
                  background: i < USER.streak ? 'var(--accent)' : 'var(--line)',
                }}/>
              ))}
            </div>
            <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 4 }}>rekord: 18 dni</div>
          </div>
          <div className="card" style={{ padding: 14 }}>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>ZADANIA</div>
            <div className="tabular font-serif" style={{ fontSize: 32, marginTop: 4, lineHeight: 1 }}>{USER.solvedCount}</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 3 }}>
              z 541 ·{' '}
              <span style={{ color: 'var(--ok)' }} className="tabular">
                {Math.round((USER.solvedCount / 541) * 100)}%
              </span>
            </div>
            <div style={{
              marginTop: 10, height: 4, borderRadius: 2, background: 'var(--line)', overflow: 'hidden',
            }}>
              <div style={{
                width: `${(USER.solvedCount / 541) * 100}%`, height: '100%', background: 'var(--ok)',
              }}/>
            </div>
            <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 4 }}>łącznie {USER.totalPoints} pkt</div>
          </div>
        </div>
      </div>

      {/* achievements — small strip */}
      <div style={{ padding: '4px 18px 12px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Odznaki
        </div>
        <div className="card" style={{ padding: 14, display: 'flex', gap: 14, overflowX: 'auto' }}>
          {[
            { icon: '🔥', label: '10 dni', got: true },
            { icon: '💯', label: '100 zadań', got: true },
            { icon: '🎯', label: 'Cel miesiąca', got: true },
            { icon: '⚡', label: 'Speedrun', got: false },
            { icon: '🏆', label: 'Mistrz PR', got: false },
          ].map((a, i) => (
            <div key={i} style={{ flexShrink: 0, textAlign: 'center', opacity: a.got ? 1 : 0.35 }}>
              <div style={{
                width: 48, height: 48, borderRadius: '50%',
                background: a.got ? 'var(--accent-soft)' : 'var(--bg-2)',
                border: a.got ? '1px solid var(--accent)' : '1px dashed var(--line-2)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 22, margin: '0 auto',
              }}>{a.icon}</div>
              <div style={{ fontSize: 10, color: 'var(--ink-2)', marginTop: 5, fontWeight: 500 }}>{a.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* settings list */}
      <div style={{ padding: '4px 18px 12px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Ustawienia
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          {[
            { icon: <Icon.target style={{ width: 18, height: 18 }}/>, label: 'Cel i poziom matury', meta: `${USER.goal.level} · ${USER.goal.target}%` },
            { icon: <Icon.sparkle style={{ width: 18, height: 18 }}/>, label: 'Przypomnienia', meta: '18:00 codziennie' },
            { icon: <Icon.book style={{ width: 18, height: 18 }}/>, label: 'Podręcznik CKE 2023', meta: 'podstawa programowa' },
            { icon: <Icon.chart style={{ width: 18, height: 18 }}/>, label: 'Eksportuj postęp', meta: 'PDF · CSV' },
          ].map((row, i, arr) => (
            <button key={i} style={{
              width: '100%', textAlign: 'left', padding: '13px 14px',
              display: 'flex', alignItems: 'center', gap: 12,
              borderBottom: i < arr.length - 1 ? '1px solid var(--line)' : 'none',
            }}>
              <div style={{ color: 'var(--ink-2)' }}>{row.icon}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 14 }}>{row.label}</div>
                <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>{row.meta}</div>
              </div>
              <Icon.chevR style={{ color: 'var(--ink-3)' }}/>
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '4px 18px 12px' }}>
        <div className="card" style={{ overflow: 'hidden' }}>
          {[
            { label: 'Pomoc i FAQ' },
            { label: 'O aplikacji' },
            { label: 'Wyloguj', danger: true },
          ].map((row, i, arr) => (
            <button key={i} style={{
              width: '100%', textAlign: 'left', padding: '13px 14px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              borderBottom: i < arr.length - 1 ? '1px solid var(--line)' : 'none',
              color: row.danger ? 'var(--bad)' : 'var(--ink)',
            }}>
              <div style={{ fontSize: 14 }}>{row.label}</div>
              {!row.danger && <Icon.chevR style={{ color: 'var(--ink-3)' }}/>}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding: '8px 18px 32px', textAlign: 'center', fontSize: 11, color: 'var(--ink-3)' }}>
        Matura Ready · wersja 1.4.2
      </div>
    </div>
  );
}

Object.assign(window, { MobileProgress, MobileProfile });
