/**
 * @file 5.5 Meal Detail screen and 5.9 Edit Entry bottom sheet.
 */
import type { MealSlot } from '@nutritrack/shared';
import { Pencil, Trash2 } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { HeaderBar, PageShell } from '../../../components/layout';
import {
  Badge,
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Input,
  ListRow,
  NumberField,
  Skeleton,
} from '../../../components/ui';
import { useDeleteMealWithUndo, useMealDetail, useUpdateMealMutation } from '../hooks/use-meals';

/**
 * 5.5 Detailed view for a single logged meal with 5.9 EditEntrySheet and Undo deletion.
 */
export function MealDetailScreen(): ReactElement {
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const { data: meal, isLoading } = useMealDetail(id);
  const updateMeal = useUpdateMealMutation();
  const deleteMeal = useDeleteMealWithUndo(
    meal?.localDate ?? new Date().toISOString().slice(0, 10),
  );

  const [editOpen, setEditOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [kcal, setKcal] = useState('0');
  const [protein, setProtein] = useState('0');
  const [carbs, setCarbs] = useState('0');
  const [fat, setFat] = useState('0');

  const openEdit = (): void => {
    if (!meal) return;
    setTitle(meal.title);
    setSlot(meal.slot);
    setKcal(String(meal.totalKcal));
    setProtein(String(meal.totalProteinG));
    setCarbs(String(meal.totalCarbsG));
    setFat(String(meal.totalFatG));
    setEditOpen(true);
  };

  return (
    <PageShell>
      <HeaderBar
        title="Meal detail"
        subtitle={meal ? `${meal.localDate} · ${meal.slot}` : ''}
        onBack={() => navigate(-1)}
        rightSlot={
          meal ? (
            <Button
              size="sm"
              variant="secondary"
              leftIcon={<Pencil className="h-3.5 w-3.5" />}
              onClick={openEdit}
            >
              Edit
            </Button>
          ) : null
        }
      />

      {isLoading ? (
        <Skeleton variant="card" />
      ) : !meal ? (
        <EmptyState
          icon={<Trash2 className="h-5 w-5" />}
          title="Meal not found"
          description="It may have been deleted."
          actionLabel="Back to Meals"
          onAction={() => navigate('/meals')}
        />
      ) : (
        <div className="flex flex-col gap-3.5">
          <Card className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-display text-lg font-extrabold text-ink">{meal.title}</h2>
              <Badge tone="primary">{meal.source}</Badge>
            </div>

            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="cobalt-panel rounded-md p-2.5">
                <span className="block text-[10px] text-ink-muted">Kcal</span>
                <span className="font-display text-sm font-bold text-ink">{meal.totalKcal}</span>
              </div>
              <div className="cobalt-panel rounded-md p-2.5">
                <span className="block text-[10px] text-ink-muted">Protein</span>
                <span className="font-display text-sm font-bold text-protein">
                  {Math.round(meal.totalProteinG)}g
                </span>
              </div>
              <div className="cobalt-panel rounded-md p-2.5">
                <span className="block text-[10px] text-ink-muted">Carbs</span>
                <span className="font-display text-sm font-bold text-carbs">
                  {Math.round(meal.totalCarbsG)}g
                </span>
              </div>
              <div className="cobalt-panel rounded-md p-2.5">
                <span className="block text-[10px] text-ink-muted">Fat</span>
                <span className="font-display text-sm font-bold text-fat">
                  {Math.round(meal.totalFatG)}g
                </span>
              </div>
            </div>
          </Card>

          <Card className="flex flex-col gap-2">
            <h3 className="font-display text-sm font-bold text-ink">
              Breakdown ({meal.items?.length ?? 0} items)
            </h3>
            {(meal.items ?? []).map((item) => (
              <ListRow
                key={item.id}
                title={`${item.qty} × ${item.itemName}`}
                subtitle={`${item.unit} · ${item.resolutionSource}`}
                trailing={<Badge tone="neutral">{Math.round(item.kcal)} kcal</Badge>}
              />
            ))}
          </Card>

          <Button
            variant="danger"
            fullWidth
            onClick={async () => {
              await deleteMeal.mutateAsync(meal.id);
              navigate('/meals', { replace: true });
            }}
          >
            Delete meal
          </Button>
        </div>
      )}

      {/* 5.9 Edit Entry Sheet */}
      <BottomSheet
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit meal entry"
        footer={
          <Button
            fullWidth
            loading={updateMeal.isPending}
            onClick={async () => {
              if (!meal) return;
              await updateMeal.mutateAsync({
                mealId: meal.id,
                title,
                slot,
                totalKcal: Number(kcal) || 0,
                totalProteinG: Number(protein) || 0,
                totalCarbsG: Number(carbs) || 0,
                totalFatG: Number(fat) || 0,
              });
              setEditOpen(false);
            }}
          >
            Save changes
          </Button>
        }
      >
        <div className="flex flex-col gap-3">
          <Input label="Meal title" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="flex flex-wrap gap-1.5">
            {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((s) => (
              <Chip key={s} selected={slot === s} onClick={() => setSlot(s)}>
                {s}
              </Chip>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Calories" unit="kcal" value={kcal} onValueChange={setKcal} />
            <NumberField label="Protein" unit="g" value={protein} onValueChange={setProtein} />
            <NumberField label="Carbs" unit="g" value={carbs} onValueChange={setCarbs} />
            <NumberField label="Fat" unit="g" value={fat} onValueChange={setFat} />
          </div>
        </div>
      </BottomSheet>
    </PageShell>
  );
}
