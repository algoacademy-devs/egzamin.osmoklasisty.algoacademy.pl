// Shared data — tasks, topics, user progress mock
// ---------------------------------------------------------------

const MEGA_TAGS = [
  { id: 'algebra', label: 'Algebra', color: 'oklch(0.70 0.14 55)' },
  { id: 'funkcje', label: 'Funkcje i Ciągi', color: 'oklch(0.62 0.13 230)' },
  { id: 'geometria', label: 'Geometria', color: 'oklch(0.65 0.14 155)' },
  { id: 'dyskretna', label: 'Dyskretna', color: 'oklch(0.60 0.15 310)' },
];

const SUB_TAGS = {
  algebra: ['Potęgi i pierwiastki', 'Wartość bezwzględna', 'Wzory skróconego mnożenia', 'Równania kwadratowe', 'Układy równań', 'Nierówności', 'Liczby rzeczywiste'],
  funkcje: ['Funkcja liniowa', 'Funkcja kwadratowa', 'Funkcja wykładnicza i logarytmiczna', 'Funkcje trygonometryczne', 'Ciągi', 'Pochodne', 'Optymalizacja', 'Granice'],
  geometria: ['Planimetria', 'Geometria analityczna', 'Stereometria', 'Wektory', 'Trygonometria trójkąta', 'Okręgi i wielokąty'],
  dyskretna: ['Kombinatoryka', 'Prawdopodobieństwo', 'Statystyka', 'Rachunek różniczkowy'],
};

// Hand-picked sample tasks (abbreviated — in the real app there are 541)
const TASKS = [
  { id: 't1', num: '1', year: 2025, level: 'PP', type: 'Zamknięte ABCD', points: 1,
    text: 'Dokończ zdanie. Wybierz właściwą odpowiedź spośród podanych.',
    mega: 'algebra', sub: 'Potęgi i pierwiastki', req: 'I.3',
    difficulty: 39, solveRate: 71, attempts: 2, best: 1, status: 'ok' },
  { id: 't2', num: '2', year: 2025, level: 'PP', type: 'Zamknięte ABCD', points: 1,
    text: 'Liczba log₂ 48 − log₂ 3 jest równa...',
    mega: 'funkcje', sub: 'Funkcja wykładnicza i logarytmiczna', req: 'I.4',
    difficulty: 45, solveRate: 62, attempts: 1, best: 1, status: 'ok' },
  { id: 't3', num: '3', year: 2025, level: 'PP', type: 'Otwarte', points: 2,
    text: 'Rozwiąż nierówność 2x² − 5x − 3 ≥ 0.',
    mega: 'algebra', sub: 'Nierówności', req: 'II.4',
    difficulty: 62, solveRate: 43, attempts: 1, best: 1, status: 'warn' },
  { id: 't4', num: '4', year: 2025, level: 'PP', type: 'Otwarte', points: 3,
    text: 'Dany jest trójkąt o wierzchołkach A = (−2, 1), B = (4, 3), C = (0, 5). Oblicz pole.',
    mega: 'geometria', sub: 'Geometria analityczna', req: 'VIII.2',
    difficulty: 58, solveRate: 48, attempts: 0, best: 0, status: 'none' },
  { id: 't5', num: '5', year: 2025, level: 'PP', type: 'Otwarte', points: 4,
    text: 'Wykaż, że dla każdej liczby rzeczywistej x zachodzi nierówność x² + 4 ≥ 4x.',
    mega: 'algebra', sub: 'Nierówności', req: 'II.6',
    difficulty: 71, solveRate: 34, attempts: 0, best: 0, status: 'none' },
  { id: 't6', num: '6', year: 2024, level: 'PP', type: 'Zamknięte ABCD', points: 1,
    text: 'Dana jest funkcja f(x) = 2x + 3. Wartość f(−1) wynosi...',
    mega: 'funkcje', sub: 'Funkcja liniowa', req: 'III.1',
    difficulty: 32, solveRate: 78, attempts: 3, best: 1, status: 'ok' },
  { id: 't7', num: '7', year: 2024, level: 'PP', type: 'Otwarte', points: 2,
    text: 'Oblicz sinα jeśli cosα = 3/5 i α ∈ (0, π/2).',
    mega: 'funkcje', sub: 'Funkcje trygonometryczne', req: 'VI.3',
    difficulty: 55, solveRate: 51, attempts: 1, best: 1, status: 'warn' },
  { id: 't8', num: '8', year: 2024, level: 'PP', type: 'Otwarte', points: 4,
    text: 'W ciągu arytmetycznym a₃ = 11 i a₇ = 23. Wyznacz a₁ i różnicę r.',
    mega: 'funkcje', sub: 'Ciągi', req: 'V.1',
    difficulty: 48, solveRate: 57, attempts: 0, best: 0, status: 'none' },
  { id: 't9', num: '9', year: 2024, level: 'PP', type: 'Zamknięte ABCD', points: 1,
    text: 'Jakie jest prawdopodobieństwo wylosowania liczby podzielnej przez 3 z...',
    mega: 'dyskretna', sub: 'Prawdopodobieństwo', req: 'X.2',
    difficulty: 51, solveRate: 54, attempts: 1, best: 0, status: 'warn' },
  { id: 't10', num: '10', year: 2024, level: 'PR', type: 'Otwarte', points: 5,
    text: 'Wyznacz ekstrema lokalne funkcji f(x) = x³ − 6x² + 9x − 2.',
    mega: 'funkcje', sub: 'Pochodne', req: 'R6.3',
    difficulty: 74, solveRate: 28, attempts: 0, best: 0, status: 'none' },
  { id: 't11', num: '11', year: 2023, level: 'PP', type: 'Otwarte', points: 3,
    text: 'W okręgu o promieniu 5 wpisano trójkąt. Oblicz...',
    mega: 'geometria', sub: 'Planimetria', req: 'VII.2',
    difficulty: 66, solveRate: 39, attempts: 2, best: 2, status: 'ok' },
  { id: 't12', num: '12', year: 2023, level: 'PR', type: 'Otwarte', points: 6,
    text: 'Wykaż, że dla każdej liczby n naturalnej liczba n³ − n jest podzielna przez 6.',
    mega: 'algebra', sub: 'Liczby rzeczywiste', req: 'R1.4',
    difficulty: 81, solveRate: 21, attempts: 0, best: 0, status: 'none' },
];

// user profile
const USER = {
  name: 'Maja',
  goal: { level: 'PR', target: 80, exam: '6 maja 2026' },
  streak: 11,
  solvedCount: 127,
  totalPoints: 284,
  weakTopics: ['Pochodne', 'Optymalizacja', 'Stereometria'],
  strongTopics: ['Funkcja liniowa', 'Prawdopodobieństwo'],
};

// per-year progress grid
const YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016, 2015];

// generate fake year × task grid
function genYearGrid(year, level) {
  const count = level === 'PP' ? (year >= 2023 ? 35 : 34) : (year >= 2023 ? 16 : 15);
  const seed = year * (level === 'PP' ? 7 : 13);
  return Array.from({ length: count }, (_, i) => {
    const r = ((seed + i * 31) * 9301 + 49297) % 233280 / 233280;
    if (r < 0.45) return 'ok';
    if (r < 0.60) return 'warn';
    if (r < 0.68) return 'bad';
    return 'none';
  });
}

// mastery per sub-tag
const MASTERY = [
  { tag: 'Planimetria', mega: 'geometria', score: 78, attempts: 12, target: 85 },
  { tag: 'Funkcja kwadratowa', mega: 'funkcje', score: 82, attempts: 15, target: 85 },
  { tag: 'Prawdopodobieństwo', mega: 'dyskretna', score: 74, attempts: 9, target: 80 },
  { tag: 'Ciągi', mega: 'funkcje', score: 61, attempts: 8, target: 80 },
  { tag: 'Potęgi i pierwiastki', mega: 'algebra', score: 88, attempts: 14, target: 85 },
  { tag: 'Geometria analityczna', mega: 'geometria', score: 54, attempts: 6, target: 80 },
  { tag: 'Funkcja wykładnicza i logarytmiczna', mega: 'funkcje', score: 47, attempts: 5, target: 75 },
  { tag: 'Nierówności', mega: 'algebra', score: 69, attempts: 10, target: 80 },
  { tag: 'Stereometria', mega: 'geometria', score: 32, attempts: 3, target: 70 },
  { tag: 'Pochodne', mega: 'funkcje', score: 28, attempts: 2, target: 65 },
  { tag: 'Optymalizacja', mega: 'funkcje', score: 22, attempts: 1, target: 60 },
  { tag: 'Kombinatoryka', mega: 'dyskretna', score: 58, attempts: 6, target: 75 },
  { tag: 'Funkcje trygonometryczne', mega: 'funkcje', score: 65, attempts: 7, target: 80 },
  { tag: 'Funkcja liniowa', mega: 'funkcje', score: 91, attempts: 18, target: 90 },
  { tag: 'Wartość bezwzględna', mega: 'algebra', score: 72, attempts: 8, target: 80 },
];

Object.assign(window, { MEGA_TAGS, SUB_TAGS, TASKS, USER, YEARS, genYearGrid, MASTERY });
