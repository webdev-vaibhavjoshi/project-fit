# Nutrition Math & Smart Food Validation

## 1. Energy & Target Calculation (Mifflin–St Jeor + Safety Rails)

Replaces the old weight-only formulas using onboarding inputs (`sex`, `age >= 18`, `heightCm`, `weightKg`, `activityLevel`, `goalType`, `pacePreset`).

1. **BMR (kcal/day):**
   - Male: `(10 * weightKg) + (6.25 * heightCm) - (5 * age) + 5`
   - Female: `(10 * weightKg) + (6.25 * heightCm) - (5 * age) - 161`
   - Other: midpoint `-78`
2. **Activity Multipliers (TDEE = BMR * factor):**
   - `sedentary`: `1.20` | `light`: `1.375` | `moderate`: `1.55` | `very_active`: `1.725`
3. **Goal & Pace Adjustments (`7,700 kcal ≈ 1 kg` => `1,100 kcal/day` per `1 kg/wk`):**
   - `lose`:
     - `gentle`: `0.25–0.50 kg/wk` (`deficit 275–550 kcal/day`)
     - `moderate` (recommended): `0.5%–1.0%` of body weight/wk (`deficit 5.5W – 11.0W` capped cleanly)
     - `faster`: `1.0%–1.2%` of body weight/wk (triggers safety warning above `1.0%/wk`)
   - `maintain`: `TDEE ± 100 kcal` (`0 kg/wk`)
   - `gain`: `TDEE + 200 to +350 kcal` (`+0.20 to +0.35 kg/wk`)
4. **Safety Rails:**
   - **Calorie Floor:** Never below `1,500 kcal` (male) or `1,200 kcal` (female/other); flag `floorApplied: true` if clamped.
   - **Pace Cap Warning:** Flag `paceWarning: true` when weekly loss exceeds `1.0%` of current body weight.
   - **Low-BMI Target Warning:** Compute `targetBmi = targetWeightKg / (heightM ^ 2)`. If `targetBmi < 18.5`, flag `lowBmiWarning: true` and surface the Safety Check banner (`3.4`, `3.5`).

## 2. Macros, Hydration & Steps

- **Protein:** `1.6–2.0 g/kg` anchored to `min(currentWeightKg, targetWeightKg)` during fat loss (`1.8 g/kg` default; `1.6 g/kg` for maintenance; `1.8 g/kg` for gain).
- **Fat:** `25%–30%` (default `28%`) of midpoint target kcal `÷ 9`.
- **Carbs:** `(midpointKcal - proteinG * 4 - fatG * 9) ÷ 4` (clamped `>= 50 g`).
- **Water:** `35 mL/kg` (`round(weightKg * 0.035, 2)` L).
- **Steps:** `sedentary -> 7,500`, `light -> 9,000`, `moderate -> 10,400`, `very_active -> 12,000`.
- **Activity Burn Estimate (Steps screen):** `activeBurn = round(steps * 0.04 * (weightKg / 70))`, `distanceKm = round(steps * 0.00076, 2)`, `activeMin = round(steps / 100)`, `totalBurned = round(tdeeBase + activeBurn)`.

## 3. Smart Food Plausibility Check (F-01)

For any AI-returned food item (`kcal`, `proteinG`, `carbsG`, `fatG`):

- Expected Atwater energy: `atwater = 4 * proteinG + 4 * carbsG + 9 * fatG`.
- Reject as implausible if `kcal < 0`, any macro `< 0`, `kcal > 2500` per single unit, or `|kcal - atwater| > max(60, 0.30 * max(kcal, atwater))`.
