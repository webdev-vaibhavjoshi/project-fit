/**
 * @file Dev-only /__kitchen-sink showcase displaying all Cobalt Glass UI primitives in Light & Dark themes.
 */
import { Flame, Moon, Search, Sparkles, Sun, Utensils } from 'lucide-react';
import { useState, type ReactElement } from 'react';
import { HeaderBar, PageShell } from '../components/layout';
import {
  Avatar,
  Badge,
  Banner,
  BarChart,
  BottomSheet,
  Button,
  Card,
  Chip,
  DatePicker,
  Dialog,
  EmptyState,
  FloatingLogButton,
  IconButton,
  Input,
  ListRow,
  NumberField,
  ProgressBar,
  Ring,
  Segmented,
  Skeleton,
  Sparkline,
  Switch,
  TabBar,
  showToast,
  type MainTabId,
} from '../components/ui';
import { useThemeStore } from '../lib/theme-store';

/**
 * Interactive component gallery rendered only when `import.meta.env.DEV` is enabled.
 */
export function KitchenSinkScreen(): ReactElement {
  const { resolved, setPreference } = useThemeStore();
  const [segment, setSegment] = useState<'text' | 'photo' | 'saved'>('text');
  const [date, setDate] = useState('2026-12-17');
  const [weight, setWeight] = useState('92.4');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [switchOn, setSwitchOn] = useState(true);
  const [tab, setTab] = useState<MainTabId>('today');

  return (
    <PageShell
      bottomDock={
        <>
          <FloatingLogButton
            label="Log"
            onClick={() => showToast('Opening quick log', { tone: 'success' })}
          />
          <TabBar activeTab={tab} onSelectTab={setTab} />
        </>
      }
    >
      <HeaderBar
        title="Cobalt Glass UI"
        subtitle="Kitchen sink · Light & Dark parity"
        rightSlot={
          <IconButton
            aria-label={resolved === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}
            icon={
              resolved === 'dark' ? (
                <Sun className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Moon className="h-5 w-5" aria-hidden="true" />
              )
            }
          />
        }
      />

      <div className="flex flex-col gap-4">
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <Avatar name="Vaibhav Joshi" />
            <div className="flex gap-1.5">
              <Badge tone="primary" icon={<Sparkles className="h-3 w-3" aria-hidden="true" />}>
                AI Ready
              </Badge>
              <Badge tone="success">On target</Badge>
              <Badge tone="warning">Low</Badge>
              <Badge tone="danger">Over</Badge>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => setSheetOpen(true)}>Open Sheet</Button>
            <Button variant="secondary" onClick={() => setDialogOpen(true)}>
              Open Dialog
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                showToast('Entry removed', {
                  tone: 'default',
                  actionLabel: 'Undo',
                  onAction: () => showToast('Restored', { tone: 'success' }),
                })
              }
            >
              Show Toast
            </Button>
          </div>
        </Card>

        <Card className="flex items-center gap-4">
          <Ring value={1680} max={2300} ariaLabel="Calories ring">
            <span className="font-display text-2xl font-extrabold tabular-nums text-ink">
              1,680
            </span>
            <span className="text-[11px] font-medium text-ink-muted">of 2,300</span>
          </Ring>
          <div className="flex flex-1 flex-col gap-2">
            <ProgressBar value={112} max={150} tone="protein" ariaLabel="Protein" />
            <ProgressBar value={185} max={260} tone="carbs" ariaLabel="Carbs" />
            <ProgressBar value={54} max={75} tone="fat" ariaLabel="Fat" />
            <ProgressBar value={2.6} max={3.65} tone="water" ariaLabel="Water" />
          </div>
        </Card>

        <Card className="flex flex-col gap-3">
          <Segmented
            ariaLabel="Log input mode"
            value={segment}
            onValueChange={setSegment}
            options={[
              { value: 'text', label: 'Text' },
              { value: 'photo', label: 'Photo' },
              { value: 'saved', label: 'Saved' },
            ]}
          />
          <div className="flex flex-wrap gap-2">
            <Chip selected icon={<Flame className="h-3.5 w-3.5" aria-hidden="true" />}>
              Breakfast
            </Chip>
            <Chip>Lunch</Chip>
            <Chip>Dinner</Chip>
          </div>
          <Input
            label="Search foods"
            placeholder="e.g. Grilled paneer"
            leftAdornment={<Search className="h-4 w-4" aria-hidden="true" />}
          />
          <NumberField
            label="Weight"
            unit="kg"
            step={0.1}
            showSteppers
            value={weight}
            onValueChange={setWeight}
          />
          <div className="flex items-center justify-between gap-2">
            <DatePicker value={date} onValueChange={setDate} />
            <Switch
              checked={switchOn}
              onCheckedChange={setSwitchOn}
              ariaLabel="Meal reminders toggle"
            />
          </div>
        </Card>

        <Card className="flex flex-col gap-3">
          <Sparkline
            unit="kg"
            points={[
              { label: 'Mon', value: 93.4 },
              { label: 'Tue', value: 93.1 },
              { label: 'Wed', value: 92.8 },
              { label: 'Thu', value: 92.4 },
            ]}
          />
          <BarChart
            targetMin={2200}
            targetMax={2500}
            bars={[
              { label: 'M', value: 2290, tone: 'ok' },
              { label: 'T', value: 1850, tone: 'under' },
              { label: 'W', value: 2680, tone: 'over' },
              { label: 'Today', value: 2340, tone: 'ok', isToday: true },
            ]}
          />
        </Card>

        <Banner
          tone="ai"
          title="Estimated by Gemini"
          description="Review nutrition values before saving."
          onDismiss={() => {}}
        />

        <ListRow
          title="Masala Oats & Whey"
          subtitle="Breakfast · 420 kcal"
          trailing={<Badge tone="protein">32g P</Badge>}
          onDelete={() => showToast('Deleted', { actionLabel: 'Undo', onAction: () => {} })}
        />

        <Skeleton variant="card" />

        <EmptyState
          icon={<Utensils className="h-5 w-5" aria-hidden="true" />}
          title="No meals logged yet"
          description="Tap Log below to record your first meal of the day."
          actionLabel="Log Meal"
          onAction={() => setSheetOpen(true)}
        />
      </div>

      <BottomSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Sample BottomSheet"
        description="Cobalt Glass frosted drawer"
        footer={
          <Button fullWidth onClick={() => setSheetOpen(false)}>
            Done
          </Button>
        }
      >
        <p className="text-sm text-ink-muted">Swipe down or tap Done to close.</p>
      </BottomSheet>

      <Dialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        title="Confirm action"
        description="Example Radix modal dialog."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={() => setDialogOpen(false)}>
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-xs text-ink-muted">All UI controls use Cobalt Glass tokens.</p>
      </Dialog>
    </PageShell>
  );
}
