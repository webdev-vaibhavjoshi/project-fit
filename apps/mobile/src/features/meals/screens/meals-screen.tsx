/**
 * @file 4.2 Meals database screen with DatePicker, slot filter chips, macro totals & Undo delete.
 */
import type { MealSlot } from '@nutritrack/shared';
import { Utensils } from 'lucide-react';
import { useMemo, useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeaderBar, MainTabDock, PageShell } from '../../../components/layout';
import { Badge, Card, Chip, DatePicker, EmptyState, ListRow } from '../../../components/ui';
import { useLogSheetStore } from '../../../lib/log-sheet-store';
import { useDeleteMealWithUndo, useMealsForDate } from '../hooks/use-meals';

/**
 * 4.2 Filterable flat Meal Log screen supporting unlimited rows without card clutter.
 */
export function MealsScreen(): ReactElement {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [slotFilter, setSlotFilter] = useState<MealSlot | 'all'>('all');
  const openSheet = useLogSheetStore((s) => s.openSheet);

  const { data: meals = [], isLoading } = useMealsForDate(selectedDate);
  const deleteMutation = useDeleteMealWithUndo(selectedDate);

  const filtered = useMemo(
    () => (slotFilter === 'all' ? meals : meals.filter((m) => m.slot === slotFilter)),
    [meals, slotFilter],
  );

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, m) => ({
          kcal: acc.kcal + m.totalKcal,
          p: acc.p + m.totalProteinG,
          c: acc.c + m.totalCarbsG,
          f: acc.f + m.totalFatG,
        }),
        { kcal: 0, p: 0, c: 0, f: 0 },
      ),
    [filtered],
  );

  const slots: ReadonlyArray<{ id: MealSlot | 'all'; label: string }> = [
    { id: 'all', label: 'All' },
    { id: 'breakfast', label: 'Breakfast' },
    { id: 'lunch', label: 'Lunch' },
    { id: 'dinner', label: 'Dinner' },
    { id: 'snack', label: 'Snack' },
  ];

  return (
    <PageShell bottomDock={<MainTabDock activeTab="meals" logTab="meal" />}>
      <HeaderBar
        title="Meals"
        subtitle={`${filtered.length} entries · ${totals.kcal.toLocaleString()} kcal`}
        rightSlot={
          <button
            type="button"
            onClick={() => navigate('/foods')}
            className="cobalt-control min-h-[44px] rounded-full px-3.5 text-xs font-semibold text-primary"
          >
            Food library
          </button>
        }
      />

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <DatePicker value={selectedDate} onValueChange={setSelectedDate} />
          <Badge tone="neutral">
            P {Math.round(totals.p)} · C {Math.round(totals.c)} · F {Math.round(totals.f)}g
          </Badge>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {slots.map((s) => (
            <Chip key={s.id} selected={slotFilter === s.id} onClick={() => setSlotFilter(s.id)}>
              {s.label}
            </Chip>
          ))}
        </div>

        {isLoading ? (
          <Card>
            <p className="text-xs text-ink-muted">Loading meals…</p>
          </Card>
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Utensils className="h-5 w-5" aria-hidden="true" />}
            title="No meals on this date"
            description="Swipe left on any logged meal later to remove with Undo, or tap Log to add one."
            actionLabel="Log a meal"
            onAction={() => openSheet('meal', selectedDate)}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map((meal) => (
              <ListRow
                key={meal.id}
                title={meal.title}
                subtitle={`${meal.slot} · P ${Math.round(meal.totalProteinG)}g · C ${Math.round(meal.totalCarbsG)}g · F ${Math.round(meal.totalFatG)}g`}
                trailing={<Badge tone="primary">{meal.totalKcal} kcal</Badge>}
                onPress={() => navigate(`/meals/${meal.id}`)}
                onDelete={() => deleteMutation.mutate(meal.id)}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}
