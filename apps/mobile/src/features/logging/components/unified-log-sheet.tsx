/**
 * @file Unified LogSheet (5.1-5.8, 5.11, 8.2-8.4) shared across all screens for Meal, Water, Steps, and Weight.
 */
import {
  ErrorCode,
  calculateStepMetrics,
  toAppError,
  type AppError,
  type MealSlot,
} from '@nutritrack/shared';
import { Camera, Check, Loader2, Sparkles } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Badge,
  Banner,
  BottomSheet,
  Button,
  Chip,
  DatePicker,
  Input,
  ListRow,
  NumberField,
  Segmented,
} from '../../../components/ui';
import { useLogSheetStore, type LogSheetTab } from '../../../lib/log-sheet-store';
import { useLogWeightMutation, useQuickWaterMutation, useUpsertStepsMutation } from '../../body';
import {
  defaultNutritionEngine,
  resizeImageFileToJpegBase64,
  useFoodLibrary,
  type ResolvedMealItemDraft,
} from '../../foods';
import { useCreateMealMutation } from '../../meals';

type MealInputMode = 'text' | 'photo' | 'saved';

/**
 * Global unified Log bottom sheet mounted once in AppShell and opened from any `+ Log` CTA.
 */
export function UnifiedLogSheet(): ReactElement {
  const navigate = useNavigate();
  const {
    open,
    initialTab: activeTab,
    targetDate: logDate,
    setTab: setActiveTab,
    setTargetDate: setLogDate,
    closeSheet,
  } = useLogSheetStore();

  // Meal state
  const [mealMode, setMealMode] = useState<MealInputMode>('text');
  const [slot, setSlot] = useState<MealSlot>('lunch');
  const [mealText, setMealText] = useState('');
  const [photoNote, setPhotoNote] = useState('');
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<AppError | null>(null);
  const [aiBannerVisible, setAiBannerVisible] = useState(false);
  const [aiMarkedFields, setAiMarkedFields] = useState({
    kcal: false,
    p: false,
    c: false,
    f: false,
  });
  const [draftItems, setDraftItems] = useState<ResolvedMealItemDraft[]>([]);
  const [kcalInput, setKcalInput] = useState('');
  const [proteinInput, setProteinInput] = useState('');
  const [carbsInput, setCarbsInput] = useState('');
  const [fatInput, setFatInput] = useState('');

  // Water / Steps / Weight state
  const [waterMl, setWaterMl] = useState('350');
  const [stepsMode, setStepsMode] = useState<'add' | 'set'>('add');
  const [stepsVal, setStepsVal] = useState('2500');
  const [weightVal, setWeightVal] = useState('84.5');
  const [bodyNotes, setBodyNotes] = useState('');

  const { data: libraryFoods = [] } = useFoodLibrary('', false);
  const createMeal = useCreateMealMutation();
  const logWaterMut = useQuickWaterMutation(logDate);
  const upsertStepsMut = useUpsertStepsMutation(logDate);
  const logWeightMut = useLogWeightMutation(logDate);

  const applyDraftTotals = (items: ResolvedMealItemDraft[], fromAi: boolean): void => {
    setDraftItems(items);
    const totalK = Math.round(items.reduce((s, i) => s + i.kcalPerUnit * i.qty, 0));
    const totalP = Math.round(items.reduce((s, i) => s + i.proteinPerUnit * i.qty, 0) * 10) / 10;
    const totalC = Math.round(items.reduce((s, i) => s + i.carbsPerUnit * i.qty, 0) * 10) / 10;
    const totalF = Math.round(items.reduce((s, i) => s + i.fatPerUnit * i.qty, 0) * 10) / 10;
    setKcalInput(String(totalK));
    setProteinInput(String(totalP));
    setCarbsInput(String(totalC));
    setFatInput(String(totalF));
    if (fromAi) {
      setAiBannerVisible(true);
      setAiMarkedFields({ kcal: true, p: true, c: true, f: true });
    }
  };

  const handleEstimateText = async (): Promise<void> => {
    if (!mealText.trim()) return;
    setAnalyzing(true);
    setAiError(null);
    try {
      const items = await defaultNutritionEngine.resolveTextMeal(
        mealText,
        'local-anon-user',
        (localMatched) => applyDraftTotals(localMatched, false),
      );
      applyDraftTotals(
        items,
        items.some((i) => i.aiFilled),
      );
    } catch (err) {
      setAiError(toAppError(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePhotoSelect = async (file: File): Promise<void> => {
    setAnalyzing(true);
    setAiError(null);
    try {
      setPhotoPreviewUrl(URL.createObjectURL(file));
      const { base64, mimeType } = await resizeImageFileToJpegBase64(file);
      const items = await defaultNutritionEngine.analyzePhotoMeal(
        base64,
        mimeType,
        photoNote,
        'local-anon-user',
      );
      if (!mealText.trim()) {
        setMealText(items.map((i) => `${i.qty} ${i.itemName}`).join(', '));
      }
      applyDraftTotals(
        items,
        items.some((i) => i.aiFilled),
      );
    } catch (err) {
      setAiError(toAppError(err));
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSave = async (): Promise<void> => {
    if (activeTab === 'meal') {
      const kcal = Math.max(0, Number(kcalInput) || 0);
      const p = Math.max(0, Number(proteinInput) || 0);
      const c = Math.max(0, Number(carbsInput) || 0);
      const f = Math.max(0, Number(fatInput) || 0);
      const itemsToPersist =
        draftItems.length > 0
          ? draftItems.map((d) => ({
              foodId: d.foodId,
              itemName: d.itemName,
              qty: d.qty,
              unit: d.unit,
              grams: d.gramsPerUnit * d.qty,
              kcal: d.kcalPerUnit * d.qty,
              proteinG: d.proteinPerUnit * d.qty,
              carbsG: d.carbsPerUnit * d.qty,
              fatG: d.fatPerUnit * d.qty,
              resolutionSource: d.resolutionSource,
            }))
          : [
              {
                foodId: null,
                itemName: mealText.trim() || `${slot} meal`,
                qty: 1,
                unit: 'serving',
                grams: 0,
                kcal,
                proteinG: p,
                carbsG: c,
                fatG: f,
                resolutionSource: 'manual' as const,
              },
            ];

      await createMeal.mutateAsync({
        localDate: logDate,
        tzOffsetMin: -new Date().getTimezoneOffset(),
        slot,
        title: mealText.trim() || itemsToPersist.map((i) => i.itemName).join(', '),
        source: mealMode === 'photo' ? 'photo_ai' : aiBannerVisible ? 'text_ai' : 'manual',
        items: itemsToPersist,
      });
      setMealText('');
      setDraftItems([]);
      setAiBannerVisible(false);
      setAiMarkedFields({ kcal: false, p: false, c: false, f: false });
      closeSheet();
      return;
    }

    if (activeTab === 'water') {
      await logWaterMut.mutateAsync(Math.max(1, Number(waterMl) || 250));
      closeSheet();
      return;
    }

    if (activeTab === 'steps') {
      await upsertStepsMut.mutateAsync({
        steps: Math.max(0, Math.round(Number(stepsVal) || 0)),
        mode: stepsMode,
        notes: bodyNotes,
      });
      closeSheet();
      return;
    }

    await logWeightMut.mutateAsync({
      weightKg: Math.max(25, Math.min(400, Number(weightVal) || 75)),
      notes: bodyNotes,
    });
    closeSheet();
  };

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        if (!next) closeSheet();
      }}
      title="Log entry"
      description="Meal, water, steps, or weight check-in"
      footer={
        <Button
          fullWidth
          size="lg"
          loading={
            createMeal.isPending ||
            logWaterMut.isPending ||
            upsertStepsMut.isPending ||
            logWeightMut.isPending
          }
          onClick={handleSave}
        >
          Add
        </Button>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2">
          <Segmented<LogSheetTab>
            ariaLabel="Entry type"
            value={activeTab}
            onValueChange={setActiveTab}
            options={[
              { value: 'meal', label: 'Meal' },
              { value: 'water', label: 'Water' },
              { value: 'steps', label: 'Steps' },
              { value: 'weight', label: 'Weight' },
            ]}
          />
        </div>

        {/* 5.11 Unified Date Picker inside modal */}
        <DatePicker label="Date" value={logDate} onValueChange={setLogDate} />

        {activeTab === 'meal' ? (
          <div className="flex flex-col gap-3">
            <Segmented<MealInputMode>
              ariaLabel="Meal input mode"
              value={mealMode}
              onValueChange={setMealMode}
              options={[
                { value: 'text', label: 'Text' },
                { value: 'photo', label: 'Photo' },
                { value: 'saved', label: 'Saved' },
              ]}
            />

            {mealMode === 'text' ? (
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <Input
                    label="What did you eat?"
                    placeholder="e.g. 2 boiled eggs + 2 roti"
                    value={mealText}
                    onChange={(e) => setMealText(e.target.value)}
                  />
                </div>
                <Button
                  variant="secondary"
                  loading={analyzing}
                  leftIcon={<Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />}
                  onClick={handleEstimateText}
                >
                  Estimate
                </Button>
              </div>
            ) : mealMode === 'photo' ? (
              <div className="flex flex-col gap-2">
                <Input
                  label="Optional meal note"
                  placeholder="e.g. 1 bowl medium"
                  value={photoNote}
                  onChange={(e) => setPhotoNote(e.target.value)}
                />
                <label className="cobalt-control flex min-h-[52px] cursor-pointer items-center justify-center gap-2 rounded-md px-4 text-xs font-semibold text-primary">
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Choose / capture meal photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePhotoSelect(f);
                    }}
                  />
                </label>
                {photoPreviewUrl ? (
                  <img
                    src={photoPreviewUrl}
                    alt="Selected meal preview"
                    className="h-32 w-full rounded-md object-cover"
                  />
                ) : null}
              </div>
            ) : (
              <div className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
                {libraryFoods.slice(0, 12).map((f) => (
                  <ListRow
                    key={f.id}
                    title={f.name}
                    subtitle={`${f.unit} · P ${f.proteinG}g`}
                    trailing={<Badge tone="primary">{f.kcal} kcal</Badge>}
                    onPress={() => {
                      setMealText(f.name);
                      applyDraftTotals(
                        [
                          {
                            foodId: f.id,
                            itemName: f.name,
                            qty: 1,
                            unit: f.unit,
                            gramsPerUnit: f.gramsPerUnit,
                            kcalPerUnit: f.kcal,
                            proteinPerUnit: f.proteinG,
                            carbsPerUnit: f.carbsG,
                            fatPerUnit: f.fatG,
                            resolutionSource: 'exact',
                            similarity: 1,
                            needsConfirmation: false,
                            aiFilled: false,
                          },
                        ],
                        false,
                      );
                    }}
                  />
                ))}
              </div>
            )}

            {/* 5.4 AI Analyzing Spinner */}
            {analyzing ? (
              <div className="cobalt-panel flex items-center gap-2.5 rounded-md p-3 text-xs font-semibold text-primary">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Resolving local library &amp; estimating unknown items…</span>
              </div>
            ) : null}

            {/* Inline AI Result Banner (persistent until edit/close/Add, never over inputs!) */}
            {aiBannerVisible ? (
              <Banner
                tone="ai"
                title="Estimated by Gemini · review the values, then tap Add"
                onDismiss={() => setAiBannerVisible(false)}
              />
            ) : null}

            {/* 8.2 / 8.3 / 8.4 Inline AI Error States */}
            {aiError ? (
              <Banner
                tone={aiError.code === ErrorCode.AI_MISSING_KEY ? 'warning' : 'danger'}
                title={
                  aiError.code === ErrorCode.AI_MISSING_KEY
                    ? 'Gemini key missing'
                    : aiError.code === ErrorCode.AI_RATE_LIMITED
                      ? 'Rate limit reached'
                      : "Gemini couldn't estimate"
                }
                description={aiError.message}
                actionLabel={
                  aiError.code === ErrorCode.AI_MISSING_KEY ? 'Configure in Settings' : undefined
                }
                onAction={
                  aiError.code === ErrorCode.AI_MISSING_KEY
                    ? () => {
                        closeSheet();
                        navigate('/settings/smart-log');
                      }
                    : undefined
                }
              />
            ) : null}

            {/* Fuzzy Match Confirmation Prompts (< 0.90) */}
            {draftItems
              .filter((d) => d.needsConfirmation)
              .map((d, idx) => (
                <Banner
                  key={`${d.itemName}-${idx}`}
                  tone="info"
                  title={`Matched "${d.itemName}" (${Math.round(d.similarity * 100)}%)`}
                  description={`${d.kcalPerUnit} kcal per ${d.unit}`}
                  actionLabel="Looks right"
                  onAction={() => {
                    setDraftItems((prev) =>
                      prev.map((item) =>
                        item.itemName === d.itemName ? { ...item, needsConfirmation: false } : item,
                      ),
                    );
                  }}
                />
              ))}

            <div className="flex flex-wrap gap-1.5">
              {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((s) => (
                <Chip key={s} selected={slot === s} onClick={() => setSlot(s)}>
                  {s}
                </Chip>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <NumberField
                label={aiMarkedFields.kcal ? 'Calories (AI)' : 'Calories'}
                unit="kcal"
                aiHighlighted={aiMarkedFields.kcal}
                value={kcalInput}
                onValueChange={(v) => {
                  setKcalInput(v);
                  setAiMarkedFields((m) => ({ ...m, kcal: false }));
                  setAiBannerVisible(false);
                }}
              />
              <NumberField
                label={aiMarkedFields.p ? 'Protein (AI)' : 'Protein'}
                unit="g"
                aiHighlighted={aiMarkedFields.p}
                value={proteinInput}
                onValueChange={(v) => {
                  setProteinInput(v);
                  setAiMarkedFields((m) => ({ ...m, p: false }));
                  setAiBannerVisible(false);
                }}
              />
              <NumberField
                label={aiMarkedFields.c ? 'Carbs (AI)' : 'Carbs'}
                unit="g"
                aiHighlighted={aiMarkedFields.c}
                value={carbsInput}
                onValueChange={(v) => {
                  setCarbsInput(v);
                  setAiMarkedFields((m) => ({ ...m, c: false }));
                  setAiBannerVisible(false);
                }}
              />
              <NumberField
                label={aiMarkedFields.f ? 'Fat (AI)' : 'Fat'}
                unit="g"
                aiHighlighted={aiMarkedFields.f}
                value={fatInput}
                onValueChange={(v) => {
                  setFatInput(v);
                  setAiMarkedFields((m) => ({ ...m, f: false }));
                  setAiBannerVisible(false);
                }}
              />
            </div>
          </div>
        ) : activeTab === 'water' ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {[250, 350, 500, 750].map((ml) => (
                <Chip
                  key={ml}
                  selected={waterMl === String(ml)}
                  onClick={() => setWaterMl(String(ml))}
                >
                  +{ml} ml
                </Chip>
              ))}
            </div>
            <NumberField
              label="Amount"
              unit="ml"
              step={50}
              showSteppers
              value={waterMl}
              onValueChange={setWaterMl}
            />
          </div>
        ) : activeTab === 'steps' ? (
          <div className="flex flex-col gap-3">
            <Segmented<'add' | 'set'>
              ariaLabel="Steps entry mode"
              value={stepsMode}
              onValueChange={setStepsMode}
              options={[
                { value: 'add', label: 'Add steps' },
                { value: 'set', label: 'Set daily total' },
              ]}
            />
            <NumberField
              label="Steps"
              step={500}
              showSteppers
              value={stepsVal}
              onValueChange={setStepsVal}
            />
            <div className="cobalt-panel flex items-center justify-between rounded-md p-3 text-xs text-ink-muted">
              <span>Estimated impact</span>
              <span className="font-semibold text-ink">
                <Check className="mr-1 inline h-3.5 w-3.5 text-success" />
                {calculateStepMetrics(Number(stepsVal) || 0, 75).distanceKm} km ·{' '}
                {calculateStepMetrics(Number(stepsVal) || 0, 75).activeBurnKcal} kcal
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <NumberField
              label="Body weight"
              unit="kg"
              step={0.1}
              showSteppers
              value={weightVal}
              onValueChange={setWeightVal}
            />
            <Input
              label="Notes (optional)"
              placeholder="Morning fasted check-in"
              value={bodyNotes}
              onChange={(e) => setBodyNotes(e.target.value)}
            />
          </div>
        )}
      </div>
    </BottomSheet>
  );
}
