// Task detail + Solve flow (photo upload + AI grading result)

function MobileDetail({ task, nav }) {
  const [openRubric, setOpenRubric] = React.useState(false);
  const [openAnswer, setOpenAnswer] = React.useState(false);
  const mega = MEGA_TAGS.find(m => m.id === task.mega);
  const diffLabel = task.difficulty < 40 ? 'łatwe' : task.difficulty < 65 ? 'średnie' : 'trudne';
  const diffColor = task.difficulty < 40 ? 'var(--ok)' : task.difficulty < 65 ? 'var(--warn)' : 'var(--bad)';

  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      <div style={{ padding: '14px 18px 8px' }}>
        <button onClick={() => nav('list')} style={{ fontSize: 13, color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Icon.back style={{ width: 14, height: 14 }}/> Lista zadań
        </button>
      </div>

      {/* Task hero */}
      <div style={{ padding: '6px 18px 12px' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
          <span className="chip chip-solid">Zadanie {task.num}</span>
          <span className="chip">{task.year} · {task.level}</span>
          <span className="chip">{task.type}</span>
          <span className="chip">{task.points} pkt</span>
        </div>
        <div className="font-serif" style={{ fontSize: 24, lineHeight: 1.2, color: 'var(--ink)', textWrap: 'pretty' }}>
          {task.text}
        </div>

        {/* Primary CTA — the main action */}
        <button onClick={() => nav('solve', task)} className="btn btn-accent" style={{
          width: '100%', marginTop: 16, padding: '14px', fontSize: 15, borderRadius: 12,
        }}>
          <Icon.camera style={{ width: 18, height: 18 }}/> Rozwiąż i sprawdź z AI
        </button>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', textAlign: 'center', marginTop: 6 }}>
          Zrób zdjęcie swojego rozwiązania — ocena w ~15 sekund
        </div>
      </div>

      {/* Meta strip — 4 tiles */}
      <div style={{ padding: '0 18px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: 0.4, textTransform: 'uppercase' }}>Dział</div>
          <div style={{ fontSize: 13, fontWeight: 500, marginTop: 3, color: mega?.color }}>● {mega?.label}</div>
          <div style={{ fontSize: 11, color: 'var(--ink-2)', marginTop: 1 }}>{task.sub}</div>
        </div>
        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: 0.4, textTransform: 'uppercase' }}>Trudność</div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginTop: 3 }}>
            <div className="font-serif tabular" style={{ fontSize: 22, lineHeight: 1 }}>{task.difficulty}</div>
            <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>/ 100</div>
          </div>
          <div className="tabular" style={{ fontSize: 10, color: diffColor, marginTop: 2, fontWeight: 500 }}>{diffLabel}</div>
        </div>
        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: 0.4, textTransform: 'uppercase' }}>Rozwiązało</div>
          <div className="font-serif tabular" style={{ fontSize: 22, lineHeight: 1, marginTop: 3 }}>{task.solveRate}%</div>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>uczniów CKE</div>
        </div>
        <div className="card" style={{ padding: 12 }}>
          <div style={{ fontSize: 10, color: 'var(--ink-3)', letterSpacing: 0.4, textTransform: 'uppercase' }}>Twoje próby</div>
          <div className="font-serif tabular" style={{ fontSize: 22, lineHeight: 1, marginTop: 3 }}>{task.attempts}</div>
          <div className="tabular" style={{ fontSize: 10, color: 'var(--ink-3)', marginTop: 2 }}>
            najlepiej {task.best}/{task.points} pkt
          </div>
        </div>
      </div>

      {/* Materiały CKE — cleaner */}
      <div style={{ padding: '4px 18px 12px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>Oficjalne materiały CKE</div>
        <div className="card" style={{ overflow: 'hidden' }}>
          {[
            { label: 'Arkusz egzaminacyjny', meta: `str. ${4}`, icon: <Icon.pdf/> },
            { label: 'Zasady oceniania', meta: 'rubryka', icon: <Icon.book/> },
            { label: 'Sprawozdanie CKE', meta: 'statystyki', icon: <Icon.chart/> },
          ].map((row, i, arr) => (
            <button key={i} style={{
              width: '100%', textAlign: 'left', padding: '12px 14px',
              display: 'flex', alignItems: 'center', gap: 10,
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

      {/* Wymaganie CKE — much cleaner than current chip soup */}
      <div style={{ padding: '4px 18px 12px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>Wymaganie z podstawy CKE</div>
        <div className="card" style={{ padding: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span className="font-mono" style={{
              fontSize: 11, padding: '2px 7px', background: 'var(--ink)', color: 'var(--bg)',
              borderRadius: 4, fontWeight: 500,
            }}>{task.req}</span>
            <span style={{ fontSize: 12, color: 'var(--ink-3)' }}>Obszar I · Podstawa 2023</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            Zdający stosuje własności pierwiastków dowolnego stopnia, w tym związek pierwiastkowania z potęgowaniem oraz prawa działań na potęgach i pierwiastkach.
          </div>
        </div>
      </div>

      {/* Collapsibles */}
      <div style={{ padding: '4px 18px 28px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <Collapsible title="Odpowiedź i krótkie rozwiązanie" open={openAnswer} onToggle={() => setOpenAnswer(!openAnswer)}>
          <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            Odpowiedź: <b>C.</b> Zgodnie z własnością pierwiastków: √(a·b) = √a · √b, stąd √48 / √3 = √16 = 4.
          </div>
        </Collapsible>
        <Collapsible title="Pełna rubryka oceniania CKE" open={openRubric} onToggle={() => setOpenRubric(!openRubric)}>
          <div style={{ fontSize: 13, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            <div style={{ marginBottom: 10 }}><b>1 pkt</b> — poprawna odpowiedź C.</div>
            <div style={{ marginBottom: 10 }}><b>0 pkt</b> — odpowiedź błędna lub brak odpowiedzi.</div>
            <div style={{ padding: 10, background: 'var(--bg-2)', borderRadius: 8, fontSize: 12, color: 'var(--ink-3)' }}>
              Najczęstszy błąd: uczniowie mylą kolejność działań w pierwiastkach zagnieżdżonych.
            </div>
          </div>
        </Collapsible>
      </div>
    </div>
  );
}

function Collapsible({ title, open, onToggle, children }) {
  return (
    <div className="card" style={{ overflow: 'hidden' }}>
      <button onClick={onToggle} style={{
        width: '100%', padding: '12px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        textAlign: 'left', fontSize: 14, fontWeight: 500,
      }}>
        <span>{title}</span>
        <span style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s', color: 'var(--ink-3)' }}>
          <Icon.chevD/>
        </span>
      </button>
      {open && <div style={{ padding: '0 14px 14px' }}>{children}</div>}
    </div>
  );
}

// ─── SOLVE FLOW ──────────────────────────────────────────────
// Steps: intro → capture → grading (loading) → result
function MobileSolve({ task, nav }) {
  const [step, setStep] = React.useState('intro');

  if (step === 'intro') return <SolveIntro task={task} nav={nav} onStart={() => setStep('capture')} />;
  if (step === 'capture') return <SolveCapture task={task} nav={nav} onSubmit={() => setStep('grading')} />;
  if (step === 'grading') return <SolveGrading task={task} onDone={() => setStep('result')} />;
  if (step === 'result') return <SolveResult task={task} nav={nav} onRetry={() => setStep('capture')} />;
  return null;
}

function SolveIntro({ task, nav, onStart }) {
  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      <div style={{ padding: '14px 18px 8px' }}>
        <button onClick={() => nav('detail', task)} style={{ fontSize: 13, color: 'var(--ink-2)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Icon.back style={{ width: 14, height: 14 }}/> Wróć
        </button>
      </div>
      <div style={{ padding: '6px 18px 16px' }}>
        <div className="font-serif" style={{ fontSize: 26, lineHeight: 1.15 }}>
          Rozwiąż zadanie na kartce.
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.5 }}>
          Gdy skończysz — zrób zdjęcie. AI oceni je zgodnie z oficjalną rubryką CKE i pokaże, gdzie tracisz punkty.
        </div>
      </div>

      {/* Task card */}
      <div style={{ padding: '4px 18px 16px' }}>
        <div className="card" style={{ padding: 16 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
            <span className="chip">Zadanie {task.num} · {task.year} {task.level}</span>
            <span className="chip">{task.points} pkt</span>
          </div>
          <div className="font-serif" style={{ fontSize: 19, lineHeight: 1.3, color: 'var(--ink)' }}>
            {task.text}
          </div>
          <button style={{
            marginTop: 14, width: '100%', padding: '12px', borderRadius: 10,
            background: 'var(--bg-2)', border: '1px solid var(--line)',
            fontSize: 13, color: 'var(--ink-2)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          }}>
            <Icon.pdf style={{ width: 16, height: 16 }}/> Otwórz pełną treść w arkuszu — str. 4
          </button>
        </div>
      </div>

      {/* Tips for best grading */}
      <div style={{ padding: '4px 18px 16px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Wskazówki żeby AI oceniło Cię dobrze
        </div>
        <div className="card" style={{ padding: 14 }}>
          {[
            ['📄', 'Jedno zdjęcie = jedno zadanie. Nie łącz kilku.'],
            ['✏️', 'Pisz czytelnie. Drukowanymi, jeśli możesz.'],
            ['💡', 'Dobre światło, kartka w kadrze, bez pomiętej.'],
          ].map(([e, t]) => (
            <div key={t} style={{ display: 'flex', gap: 10, padding: '6px 0', fontSize: 13, color: 'var(--ink-2)' }}>
              <div style={{ width: 20, textAlign: 'center' }}>{e}</div>
              <div>{t}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: '4px 18px 28px' }}>
        <button onClick={onStart} className="btn btn-accent" style={{
          width: '100%', padding: '14px', borderRadius: 12, fontSize: 15,
        }}>
          <Icon.camera style={{ width: 18, height: 18 }}/> Zrób zdjęcie rozwiązania
        </button>
        <button style={{
          width: '100%', marginTop: 8, padding: '12px', borderRadius: 12,
          border: '1px solid var(--line)', background: 'var(--surface)', fontSize: 14,
        }}>
          Załącz z galerii
        </button>
      </div>
    </div>
  );
}

function SolveCapture({ task, nav, onSubmit }) {
  return (
    <div style={{ height: '100%', background: '#0a0a0a', display: 'flex', flexDirection: 'column' }}>
      {/* camera viewport */}
      <div style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        {/* fake captured solution */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'repeating-linear-gradient(0deg, oklch(0.98 0.005 80), oklch(0.98 0.005 80) 22px, oklch(0.90 0.01 80) 22px, oklch(0.90 0.01 80) 23px)',
          transform: 'perspective(800px) rotateX(3deg)',
        }}>
          <div style={{ padding: '60px 30px 20px', fontFamily: 'Caveat, cursive', fontSize: 19, lineHeight: '22px', color: '#1a1a1a' }}>
            <div style={{ marginBottom: 10 }}>Zadanie 4.</div>
            <div>A = (−2, 1), B = (4, 3), C = (0, 5)</div>
            <div style={{ marginTop: 22 }}>|AB| = √((4−(−2))² + (3−1)²)</div>
            <div>= √(36 + 4) = √40 = 2√10</div>
            <div style={{ marginTop: 22 }}>P = ½ · |x_A(y_B − y_C) + x_B(y_C − y_A) + x_C(y_A − y_B)|</div>
            <div style={{ marginTop: 22 }}>P = ½ · |−2(3−5) + 4(5−1) + 0(1−3)|</div>
            <div>= ½ · |4 + 16| = 10</div>
            <div style={{ marginTop: 22 }}>Odp: Pole trójkąta = <b>10</b></div>
          </div>
        </div>

        {/* viewfinder overlay */}
        <div style={{ position: 'absolute', inset: 18, pointerEvents: 'none' }}>
          {[
            { top: 0, left: 0, borderTop: '2px solid #fff', borderLeft: '2px solid #fff' },
            { top: 0, right: 0, borderTop: '2px solid #fff', borderRight: '2px solid #fff' },
            { bottom: 0, left: 0, borderBottom: '2px solid #fff', borderLeft: '2px solid #fff' },
            { bottom: 0, right: 0, borderBottom: '2px solid #fff', borderRight: '2px solid #fff' },
          ].map((s, i) => <div key={i} style={{ position: 'absolute', width: 20, height: 20, ...s }}/>)}
        </div>

        {/* top bar */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, padding: '16px 18px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          background: 'linear-gradient(180deg, rgba(0,0,0,0.5), transparent)', color: '#fff' }}>
          <button onClick={() => nav('detail', task)} style={{ color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 13 }}>
            <Icon.close style={{ width: 18, height: 18 }}/>
          </button>
          <div style={{ fontSize: 12, opacity: 0.85 }}>Zadanie {task.num} · {task.points} pkt</div>
          <div style={{ width: 20 }}/>
        </div>
      </div>

      {/* control bar */}
      <div style={{ padding: '16px 18px 20px', background: '#0a0a0a',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <button style={{ color: '#fff', fontSize: 12, opacity: 0.8 }}>Galeria</button>
        <button onClick={onSubmit} style={{
          width: 62, height: 62, borderRadius: '50%', background: '#fff',
          border: '4px solid rgba(255,255,255,0.3)', boxShadow: '0 0 0 2px rgba(255,255,255,0.9)',
        }}/>
        <button style={{ color: '#fff', fontSize: 12, opacity: 0.8 }}>Flash</button>
      </div>
    </div>
  );
}

function SolveGrading({ task, onDone }) {
  const [stage, setStage] = React.useState(0);
  const stages = [
    'Odczytuję Twoje pismo…',
    'Porównuję z rubryką CKE…',
    'Sprawdzam kryterium za kryterium…',
    'Gotowe.',
  ];
  React.useEffect(() => {
    if (stage < stages.length - 1) {
      const t = setTimeout(() => setStage(s => s + 1), 900);
      return () => clearTimeout(t);
    }
    const t = setTimeout(onDone, 500);
    return () => clearTimeout(t);
  }, [stage]);

  return (
    <div style={{ height: '100%', background: 'var(--bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div style={{
        width: 96, height: 96, borderRadius: '50%',
        background: 'var(--accent-soft)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        color: 'var(--accent)', marginBottom: 24,
        animation: 'pulse 1.5s ease-in-out infinite',
      }}>
        <Icon.sparkle style={{ width: 40, height: 40 }}/>
      </div>
      <div className="font-serif" style={{ fontSize: 22, marginBottom: 24, textAlign: 'center' }}>
        AI ocenia Twoje rozwiązanie
      </div>
      <div style={{ width: '100%', maxWidth: 300 }}>
        {stages.map((s, i) => (
          <div key={i} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0',
            opacity: i > stage ? 0.3 : 1, transition: 'opacity .3s',
          }}>
            <div style={{
              width: 18, height: 18, borderRadius: '50%',
              background: i < stage ? 'var(--ok)' : i === stage ? 'var(--accent)' : 'var(--line)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', flexShrink: 0,
            }}>
              {i < stage ? <Icon.check style={{ width: 12, height: 12 }}/> : null}
            </div>
            <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{s}</div>
          </div>
        ))}
      </div>
      <style>{`@keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.08); } }`}</style>
    </div>
  );
}

function SolveResult({ task, nav, onRetry }) {
  // Demo data — the student got 2/3 pkt on task 4
  const earned = 2, max = task.points;
  const pct = Math.round(earned / max * 100);
  const good = pct >= 80;
  const partial = pct >= 40 && pct < 80;

  const criteria = [
    { status: 'ok', points: '1/1', label: 'Obliczenie długości odcinka AB',
      note: 'Poprawnie: |AB| = 2√10. Zapis wzoru odległości bezbłędny.' },
    { status: 'ok', points: '1/1', label: 'Zastosowanie wzoru na pole z wyznacznika',
      note: 'Dobre podstawienie współrzędnych. Rachunki bez błędu.' },
    { status: 'bad', points: '0/1', label: 'Uzasadnienie formalne',
      note: 'Brakuje wyjaśnienia, dlaczego wzór jest uprawniony. CKE wymaga krótkiego komentarza lub uzasadnienia doboru metody.' },
  ];

  return (
    <div className="scroll-area" style={{ height: '100%', background: 'var(--bg)' }}>
      {/* hero */}
      <div style={{ padding: '18px 18px 20px', background: good ? 'var(--ok-soft)' : partial ? 'var(--warn-soft)' : 'var(--bad-soft)' }}>
        <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 4 }}>Zadanie {task.num} · {task.year} {task.level}</div>
        <div className="font-serif" style={{ fontSize: 26, lineHeight: 1.15 }}>
          {good ? 'Świetnie, ' + USER.name + '!' : partial ? 'Dobry kierunek.' : 'Spróbujmy jeszcze raz.'}
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 12 }}>
          <div className="font-serif tabular" style={{ fontSize: 56, lineHeight: 1 }}>{earned}</div>
          <div className="font-serif tabular" style={{ fontSize: 22, color: 'var(--ink-3)' }}>/ {max} pkt</div>
          <div style={{ marginLeft: 'auto', fontSize: 13, color: 'var(--ink-2)' }}>
            <Icon.trend style={{ width: 14, height: 14, display: 'inline', marginRight: 3 }}/>
            Geometria analityczna <b className="tabular">+7</b>
          </div>
        </div>
        <div style={{ fontSize: 13, color: 'var(--ink-2)', marginTop: 6, lineHeight: 1.5, textWrap: 'pretty' }}>
          {partial ? 'Masz dobry warsztat rachunkowy — zgubiłeś punkt na formalnym uzasadnieniu. Dokładamy 1 zadanie z tego tematu do listy.' : 'Pełne punkty. Przechodzimy dalej.'}
        </div>
      </div>

      {/* per-criterion breakdown */}
      <div style={{ padding: '18px 18px 8px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Oceniane kryteria — zgodnie z rubryką CKE
        </div>
        <div className="card" style={{ overflow: 'hidden' }}>
          {criteria.map((c, i) => (
            <div key={i} style={{
              padding: '14px', borderBottom: i < criteria.length - 1 ? '1px solid var(--line)' : 'none',
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <div style={{
                  width: 22, height: 22, borderRadius: '50%', flexShrink: 0,
                  background: c.status === 'ok' ? 'var(--ok)' : c.status === 'warn' ? 'var(--warn)' : 'var(--bad)',
                  color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {c.status === 'ok' ? <Icon.check style={{ width: 12, height: 12 }}/> : c.status === 'bad' ? <Icon.close style={{ width: 12, height: 12 }}/> : null}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, lineHeight: 1.35 }}>{c.label}</div>
                    <div className="tabular" style={{ fontSize: 12, fontWeight: 600, color: c.status === 'bad' ? 'var(--bad)' : 'var(--ok)' }}>
                      {c.points}
                    </div>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ink-2)', marginTop: 4, lineHeight: 1.45 }}>{c.note}</div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Your solution (photo) + correct answer side-by-side summary */}
      <div style={{ padding: '12px 18px 8px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Twoje rozwiązanie
        </div>
        <div className="card" style={{ padding: 12, display: 'flex', gap: 10 }}>
          <div style={{
            width: 76, aspectRatio: '3/4', borderRadius: 8, flexShrink: 0,
            background: 'repeating-linear-gradient(0deg, oklch(0.98 0.005 80), oklch(0.98 0.005 80) 8px, oklch(0.90 0.01 80) 8px, oklch(0.90 0.01 80) 9px)',
            border: '1px solid var(--line)',
          }}/>
          <div style={{ flex: 1, fontSize: 12, color: 'var(--ink-2)', lineHeight: 1.5 }}>
            AI odczytało Twoje pismo i porównało z rubryką. Stuknij, żeby zobaczyć zdjęcie z naniesionymi uwagami.
            <div style={{ marginTop: 8, fontSize: 12, color: 'var(--accent-ink)', fontWeight: 500 }}>Zobacz szczegóły →</div>
          </div>
        </div>
      </div>

      {/* next task suggestion */}
      <div style={{ padding: '12px 18px 8px' }}>
        <div style={{ fontSize: 11, color: 'var(--ink-3)', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 8 }}>
          Następne zadanie — dobrane do Ciebie
        </div>
        <button onClick={() => nav('detail', TASKS[2])} className="card" style={{
          width: '100%', textAlign: 'left', padding: 14, display: 'block',
        }}>
          <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
            <span className="chip chip-accent" style={{ fontSize: 10 }}>Podobny temat</span>
            <span className="chip" style={{ fontSize: 10 }}>2 pkt</span>
          </div>
          <div className="font-serif" style={{ fontSize: 16, lineHeight: 1.25 }}>
            Rozwiąż nierówność 2x² − 5x − 3 ≥ 0.
          </div>
          <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 6 }}>Zadanie 3 · 2025 PP</div>
        </button>
      </div>

      {/* actions */}
      <div style={{ padding: '16px 18px 28px', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button onClick={() => nav('detail', TASKS[2])} className="btn btn-accent" style={{ width: '100%', padding: 14, fontSize: 15, borderRadius: 12 }}>
          Kolejne zadanie <Icon.arrow style={{ width: 16, height: 16 }}/>
        </button>
        <button onClick={onRetry} className="btn btn-ghost" style={{ width: '100%', padding: 12, fontSize: 14, borderRadius: 12 }}>
          Prześlij inne zdjęcie tego samego zadania
        </button>
        <button onClick={() => nav('detail', task)} style={{ fontSize: 13, color: 'var(--ink-3)', padding: 6 }}>
          Wróć do zadania
        </button>
      </div>
    </div>
  );
}

window.MobileDetail = MobileDetail;
window.MobileSolve = MobileSolve;

Object.assign(window, { MobileDetail, MobileSolve, Collapsible, SolveIntro, SolveCapture, SolveGrading, SolveResult });
