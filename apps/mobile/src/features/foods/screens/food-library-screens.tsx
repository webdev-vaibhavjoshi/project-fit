/**
 * @file 6.1 Food Library, 6.2 Create Custom Food, and 6.3 Food Detail screens.
 */
import { isPlausibleFoodNutrition } from '@nutritrack/shared';
import { Plus, Search, Star } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { HeaderBar, PageShell } from '../../../components/layout';
import {
  Badge,
  Banner,
  Button,
  Card,
  Chip,
  EmptyState,
  IconButton,
  Input,
  ListRow,
  NumberField,
  Skeleton,
} from '../../../components/ui';
import {
  useFoodDetail,
  useFoodLibrary,
  useSaveCustomFoodMutation,
  useToggleFoodFavoriteMutation,
} from '../hooks/use-foods';

/**
 * 6.1 Browseable & searchable Food Library (Seed + AI + User overrides).
 */
export function FoodLibraryScreen(): ReactElement {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [favOnly, setFavOnly] = useState(false);
  const { data: foods = [], isLoading } = useFoodLibrary(search, favOnly);
  const toggleFav = useToggleFoodFavoriteMutation();

  return (
    <PageShell>
      <HeaderBar
        title="Food library"
        subtitle={`${foods.length} items`}
        onBack={() => navigate('/meals')}
        rightSlot={
          <IconButton
            aria-label="Create custom food"
            variant="primary"
            onClick={() => navigate('/foods/new')}
            icon={<Plus className="h-5 w-5" aria-hidden="true" />}
          />
        }
      />

      <div className="flex flex-col gap-3">
        <Input
          placeholder="Search foods or aliases…"
          leftAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <div className="flex gap-2">
          <Chip selected={!favOnly} onClick={() => setFavOnly(false)}>
            All
          </Chip>
          <Chip selected={favOnly} onClick={() => setFavOnly(true)}>
            Favorites
          </Chip>
        </div>

        {isLoading ? (
          <Skeleton variant="card" />
        ) : foods.length === 0 ? (
          <EmptyState
            icon={<Search className="h-5 w-5" />}
            title="No matching foods"
            description="Create your own custom food entry so future logs resolve in one tap."
            actionLabel="Create custom food"
            onAction={() => navigate('/foods/new')}
          />
        ) : (
          <div className="flex flex-col gap-2">
            {foods.map((food) => (
              <ListRow
                key={food.id}
                title={food.name}
                subtitle={`${food.unit} · P ${food.proteinG}g · C ${food.carbsG}g · F ${food.fatG}g`}
                leading={
                  <button
                    type="button"
                    aria-label={food.isFavorite ? 'Remove favorite' : 'Favorite food'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFav.mutate(food.id);
                    }}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-panel"
                  >
                    <Star
                      className={
                        food.isFavorite ? 'h-4 w-4 fill-fat text-fat' : 'h-4 w-4 text-ink-muted'
                      }
                    />
                  </button>
                }
                trailing={<Badge tone="primary">{food.kcal} kcal</Badge>}
                onPress={() => navigate(`/foods/${food.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}

/**
 * 6.2 Create custom food form (`source = 'user'`).
 */
export function CreateCustomFoodScreen(): ReactElement {
  const navigate = useNavigate();
  const saveFoodMut = useSaveCustomFoodMutation();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('serving');
  const [grams, setGrams] = useState('100');
  const [kcal, setKcal] = useState('200');
  const [protein, setProtein] = useState('10');
  const [carbs, setCarbs] = useState('25');
  const [fat, setFat] = useState('6');
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (): Promise<void> => {
    if (!name.trim()) {
      setError('Food name is required.');
      return;
    }
    const payload = {
      name,
      unit,
      gramsPerUnit: Math.max(1, Number(grams) || 100),
      kcal: Math.max(0, Number(kcal) || 0),
      proteinG: Math.max(0, Number(protein) || 0),
      carbsG: Math.max(0, Number(carbs) || 0),
      fatG: Math.max(0, Number(fat) || 0),
    };
    if (!isPlausibleFoodNutrition(payload)) {
      setError('Calories do not match 4P + 4C + 9F macro energy range.');
      return;
    }
    setError(null);
    await saveFoodMut.mutateAsync(payload);
    navigate('/foods', { replace: true });
  };

  return (
    <PageShell>
      <HeaderBar title="New custom food" onBack={() => navigate(-1)} />
      <Card className="flex flex-col gap-3.5">
        {error ? <Banner tone="danger" title="Check values" description={error} /> : null}
        <Input
          label="Food name"
          placeholder="Homemade Paneer Paratha"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <Input label="Serving unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
          <NumberField label="Weight/unit" unit="g" value={grams} onValueChange={setGrams} />
          <NumberField label="Calories" unit="kcal" value={kcal} onValueChange={setKcal} />
          <NumberField label="Protein" unit="g" value={protein} onValueChange={setProtein} />
          <NumberField label="Carbs" unit="g" value={carbs} onValueChange={setCarbs} />
          <NumberField label="Fat" unit="g" value={fat} onValueChange={setFat} />
        </div>
        <Button fullWidth size="lg" loading={saveFoodMut.isPending} onClick={handleSave}>
          Save food
        </Button>
      </Card>
    </PageShell>
  );
}

/**
 * 6.3 Inspect and edit any food (`source = 'user'` highest priority on edit).
 */
export function FoodDetailScreen(): ReactElement {
  const navigate = useNavigate();
  const { id = '' } = useParams<{ id: string }>();
  const { data: food, isLoading } = useFoodDetail(id);
  const saveFoodMut = useSaveCustomFoodMutation();

  const [edits, setEdits] = useState<{
    kcal?: string;
    protein?: string;
    carbs?: string;
    fat?: string;
  }>({});

  const kcal = edits.kcal ?? String(food?.kcal ?? 0);
  const protein = edits.protein ?? String(food?.proteinG ?? 0);
  const carbs = edits.carbs ?? String(food?.carbsG ?? 0);
  const fat = edits.fat ?? String(food?.fatG ?? 0);

  return (
    <PageShell>
      <HeaderBar title={food?.name ?? 'Food detail'} onBack={() => navigate(-1)} />
      {isLoading ? (
        <Skeleton variant="card" />
      ) : !food ? (
        <EmptyState
          icon={<Search className="h-5 w-5" />}
          title="Food not found"
          description="Return to the Food Library to pick another entry."
          actionLabel="Food library"
          onAction={() => navigate('/foods')}
        />
      ) : (
        <Card className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-ink-muted">
              Per {food.unit} ({food.gramsPerUnit}g)
            </span>
            <Badge tone="primary">{food.source}</Badge>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="Calories"
              unit="kcal"
              value={kcal}
              onValueChange={(v) => setEdits((e) => ({ ...e, kcal: v }))}
            />
            <NumberField
              label="Protein"
              unit="g"
              value={protein}
              onValueChange={(v) => setEdits((e) => ({ ...e, protein: v }))}
            />
            <NumberField
              label="Carbs"
              unit="g"
              value={carbs}
              onValueChange={(v) => setEdits((e) => ({ ...e, carbs: v }))}
            />
            <NumberField
              label="Fat"
              unit="g"
              value={fat}
              onValueChange={(v) => setEdits((e) => ({ ...e, fat: v }))}
            />
          </div>
          <Button
            fullWidth
            loading={saveFoodMut.isPending}
            onClick={async () => {
              await saveFoodMut.mutateAsync({
                id: food.source === 'user' ? food.id : undefined,
                name: food.name,
                unit: food.unit,
                gramsPerUnit: food.gramsPerUnit,
                kcal: Number(kcal) || 0,
                proteinG: Number(protein) || 0,
                carbsG: Number(carbs) || 0,
                fatG: Number(fat) || 0,
              });
              navigate('/foods');
            }}
          >
            Save override as My Food
          </Button>
        </Card>
      )}
    </PageShell>
  );
}
