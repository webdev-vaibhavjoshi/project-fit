import { useMemo, useState } from 'react';
import { Drawer } from '@mui/material';
import type { MealCategory, MealEntry } from '../types/nutrition';
import { formatShortDay, todayIsoDate } from '../utils/targets';

interface MealLogScreenProps {
  meals: MealEntry[];
  onOpenMealModal: (prefill?: Partial<MealEntry>) => void;
  onDeleteMeal: (id: string) => Promise<void>;
}

const CATEGORIES: Array<'All' | MealCategory> = ['All', 'Breakfast', 'Lunch', 'Dinner', 'Snack'];
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export function MealLogScreen({
  meals,
  onOpenMealModal,
  onDeleteMeal,
}: MealLogScreenProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | MealCategory>('All');
  const [dateFilter, setDateFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);

  const initialCalDate = meals[0]?.date ?? todayIsoDate();
  const [calYear, setCalYear] = useState(() => Number(initialCalDate.slice(0, 4)) || 2026);
  const [calMonth, setCalMonth] = useState(() => (Number(initialCalDate.slice(5, 7)) || 12) - 1);

  const mealDatesSet = useMemo(() => new Set(meals.map((m) => m.date)), [meals]);
  const uniqueDates = useMemo(
    () => Array.from(mealDatesSet).sort((a, b) => b.localeCompare(a)),
    [mealDatesSet],
  );

  const filteredMeals = useMemo(() => {
    const q = search.trim().toLowerCase();
    return meals.filter((m) => {
      if (dateFilter !== 'all' && m.date !== dateFilter) return false;
      if (categoryFilter !== 'All' && m.category !== categoryFilter) return false;
      if (q && !m.meal.toLowerCase().includes(q) && !m.date.includes(q)) return false;
      return true;
    });
  }, [meals, dateFilter, categoryFilter, search]);

  const totals = useMemo(
    () =>
      filteredMeals.reduce(
        (acc, m) => ({
          kcal: acc.kcal + m.calories,
          p: acc.p + m.protein,
          c: acc.c + m.carbs,
          f: acc.f + m.fat,
        }),
        { kcal: 0, p: 0, c: 0, f: 0 },
      ),
    [filteredMeals],
  );

  const calCells = useMemo(() => {
    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDay; i++) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [calYear, calMonth]);

  const monthLabel = new Date(calYear, calMonth, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  function shiftMonth(delta: number) {
    const d = new Date(calYear, calMonth + delta, 1);
    setCalYear(d.getFullYear());
    setCalMonth(d.getMonth());
  }

  return (
    <div className="screen-animate">
      <header className="screen-header">
        <div>
          <h1 className="num screen-title">Meal log</h1>
          <div className="screen-subtitle">
            {filteredMeals.length} {filteredMeals.length === 1 ? 'entry' : 'entries'} &middot;{' '}
            {totals.kcal.toLocaleString()} kcal (
            {dateFilter === 'all' ? 'All dates' : formatShortDay(dateFilter)})
          </div>
        </div>
        <button
          type="button"
          className={`icon-circle-btn ${dateFilter !== 'all' ? 'is-active' : ''}`}
          aria-label="Open calendar date picker"
          onClick={() => setCalendarOpen(true)}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="4" y="5" width="16" height="15" rx="3" />
            <path d="M8 3v4M16 3v4M4 10h16" />
          </svg>
        </button>
      </header>

      <main className="screen-main">
        {/* Themed Date Picker Strip */}
        <div className="scroll-strip" role="group" aria-label="Quick date filter">
          <button
            type="button"
            className={`cat-pill ${dateFilter === 'all' ? 'is-active' : ''}`}
            onClick={() => setDateFilter('all')}
          >
            All dates
          </button>
          {uniqueDates.slice(0, 7).map((dt) => (
            <button
              key={dt}
              type="button"
              className={`cat-pill ${dateFilter === dt ? 'is-active' : ''}`}
              onClick={() => setDateFilter(dt)}
            >
              {formatShortDay(dt)}
            </button>
          ))}
        </div>

        {/* Search & Category Chips */}
        <input
          type="search"
          className="glass-input"
          aria-label="Search meal log"
          placeholder="Search meals or dates (YYYY-MM-DD)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="scroll-strip" role="group" aria-label="Meal category filter">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`cat-pill ${categoryFilter === cat ? 'is-active' : ''}`}
              onClick={() => setCategoryFilter(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Filtered Stats Strip */}
        <section className="glass card-compact card-animate" aria-label="Filtered meal totals">
          <div className="meal-strip-stats">
            <div>
              <div className="lbl">Meals</div>
              <div className="num val">{filteredMeals.length}</div>
            </div>
            <div>
              <div className="lbl">Calories</div>
              <div className="num val">{totals.kcal.toLocaleString()}</div>
            </div>
            <div>
              <div className="lbl">Protein</div>
              <div className="num val">{totals.p}g</div>
            </div>
            <div>
              <div className="lbl">C / F</div>
              <div className="num val">
                {totals.c}/{totals.f}
              </div>
            </div>
          </div>
        </section>

        {/* Meal Entries */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filteredMeals.length > 0 ? (
            filteredMeals.map((m) => (
              <article key={m.id} className="glass meal-card card-animate interactive-press">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="meal-meta">
                    <span className="chip chip-neutral">{m.category}</span>
                    <span className="muted-note">{formatShortDay(m.date)}</span>
                  </div>
                  <div className="meal-name">{m.meal}</div>
                  <div className="meal-macros">
                    P {m.protein}g &middot; C {m.carbs}g &middot; F {m.fat}g
                  </div>
                </div>
                <div className="meal-right">
                  <div className="meal-kcal">
                    <span className="num">{m.calories}</span>
                    <span>kcal</span>
                  </div>
                  <button
                    type="button"
                    className="ghost-icon-btn interactive-press"
                    aria-label={`Edit ${m.meal}`}
                    onClick={() => onOpenMealModal(m)}
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className="ghost-icon-btn interactive-press"
                    aria-label={`Remove ${m.meal}`}
                    onClick={() => onDeleteMeal(m.id)}
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 7h14M10 11v6M14 11v6M7 7l1 12a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
                    </svg>
                  </button>
                </div>
              </article>
            ))
          ) : (
            <section className="glass card" style={{ textAlign: 'center' }}>
              <div className="muted-note">No meals match this filter.</div>
            </section>
          )}
        </div>
      </main>

      {/* Warm Glass Calendar Date Picker Drawer */}
      <Drawer
        anchor="bottom"
        open={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        PaperProps={{ className: 'glass-drawer-paper' }}
      >
        <div className="sheet-handle" />
        <div className="card-head-row" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className="ghost-icon-btn interactive-press"
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="m15 18-6-6 6-6" />
            </svg>
          </button>
          <h2 className="card-heading">{monthLabel}</h2>
          <button
            type="button"
            className="ghost-icon-btn interactive-press"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="m9 18 6-6-6-6" />
            </svg>
          </button>
        </div>

        <div className="cal-grid">
          {WEEKDAYS.map((w, i) => (
            <div key={i} className="cal-wd">
              {w}
            </div>
          ))}
          {calCells.map((cell, idx) => {
            if (!cell.day || !cell.iso) return <div key={`empty-${idx}`} />;
            const isSel = dateFilter === cell.iso;
            const hasMeals = mealDatesSet.has(cell.iso);
            return (
              <button
                key={cell.iso}
                type="button"
                className={`cal-day interactive-press ${isSel ? 'is-selected' : ''} ${hasMeals ? 'has-dot' : ''}`}
                onClick={() => {
                  setDateFilter(cell.iso!);
                  setCalendarOpen(false);
                }}
              >
                {cell.day}
              </button>
            );
          })}
        </div>

        <div className="grid-2" style={{ marginTop: 14 }}>
          <button
            type="button"
            className="btn-glass interactive-press"
            onClick={() => {
              setDateFilter('all');
              setCalendarOpen(false);
            }}
          >
            All dates
          </button>
          <button
            type="button"
            className="btn-primary interactive-press"
            onClick={() => {
              setDateFilter(uniqueDates[0] ?? todayIsoDate());
              setCalendarOpen(false);
            }}
          >
            Latest day
          </button>
        </div>
      </Drawer>
    </div>
  );
}
