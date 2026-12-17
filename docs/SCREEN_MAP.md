# Screen Map (73 Stitch Design Exports)

Source directory: `screen-designs/`. Every ID maps 1:1 to a route or modal/sheet/state component in `apps/mobile`.

| ID   | Design Folder                              | Route / Component                                                     | Feature         | Status |
| :--- | :----------------------------------------- | :-------------------------------------------------------------------- | :-------------- | :----- |
| 1.1  | `1.1_splash_light`                         | `/splash` -> `SplashScreen`                                           | `auth`          | done   |
| 1.2  | `1.2_welcome_light`                        | `/welcome` -> `WelcomeScreen`                                         | `auth`          | done   |
| 2.1  | `2.1_sign_up_light`                        | `/auth/signup` -> `SignUpScreen`                                      | `auth`          | done   |
| 2.2  | `2.2_log_in_light`                         | `/auth/login` -> `LogInScreen`                                        | `auth`          | done   |
| 2.3  | `2.3_forgot_password_light`                | `/auth/forgot-password` -> `ForgotPasswordScreen`                     | `auth`          | done   |
| 2.4  | `2.4_check_your_email_light`               | `/auth/check-email` -> `CheckEmailScreen`                             | `auth`          | done   |
| 2.5  | `2.5_reset_password_light`                 | `/auth/reset-password` -> `ResetPasswordScreen`                       | `auth`          | done   |
| 2.6  | `2.6_verify_email_light`                   | `/auth/verify-email` -> `VerifyEmailScreen`                           | `auth`          | done   |
| 2.7  | `2.7_continue_without_account_light`       | `/auth/local-only` -> `ContinueLocalScreen`                           | `auth`          | done   |
| 2.8  | `2.8_auth_validation_errors_light`         | `/auth/login` -> `SignUpScreen` / `LogInScreen` inline errors         | `auth`          | done   |
| 3.1  | `3.1_age_gate_light`                       | `/onboarding/age-gate` -> `AgeGateStep`                               | `onboarding`    | done   |
| 3.2  | `3.2_about_you_light`                      | `/onboarding/about-you` -> `AboutYouStep`                             | `onboarding`    | done   |
| 3.3  | `3.3_body_measurements_light`              | `/onboarding/measurements` -> `MeasurementsStep`                      | `onboarding`    | done   |
| 3.4  | `3.4_goal_light`                           | `/onboarding/goal` -> `GoalStep`                                      | `onboarding`    | done   |
| 3.5  | `3.5_pace_light`                           | `/onboarding/pace` -> `PaceStep`                                      | `onboarding`    | done   |
| 3.6  | `3.6_activity_level_light`                 | `/onboarding/activity` -> `ActivityStep`                              | `onboarding`    | done   |
| 3.7  | `3.7_food_preferences_light`               | `/onboarding/food-prefs` -> `FoodPrefsStep`                           | `onboarding`    | done   |
| 3.8  | `3.8_daily_rhythm_light`                   | `/onboarding/rhythm` -> `DailyRhythmStep`                             | `onboarding`    | done   |
| 3.9  | `3.9_reminders_light`                      | `/onboarding/reminders` -> `RemindersStep`                            | `onboarding`    | done   |
| 3.10 | `3.10_smart_log_setup_light`               | `/onboarding/smart-log` -> `SmartLogSetupStep`                        | `onboarding`    | done   |
| 3.11 | `3.11_your_plan_light`                     | `/onboarding/plan` -> `YourPlanStep`                                  | `onboarding`    | done   |
| 3.12 | `3.12_all_set_light`                       | `/onboarding/all-set` -> `AllSetStep`                                 | `onboarding`    | done   |
| 3.13 | `3.13_coach_mark_tour_light`               | `/today` -> `CoachMarkTourOverlay`                                    | `onboarding`    | done   |
| 4.1  | `4.1_today_light`                          | `/today` -> `TodayScreen`                                             | `summary`       | done   |
| 4.2  | `4.2_meals_light`                          | `/meals` -> `MealsScreen`                                             | `meals`         | done   |
| 4.3  | `4.3_body_weight_light`                    | `/body` -> `BodyWeightScreen`                                         | `body`          | done   |
| 4.4  | `4.4_body_water_light`                     | `/body/water` -> `BodyWaterScreen`                                    | `body`          | done   |
| 4.5  | `4.5_body_steps_light`                     | `/body/steps` -> `BodyStepsScreen`                                    | `body`          | done   |
| 4.6  | `4.6_insights_light`                       | `/insights` -> `InsightsScreen`                                       | `insights`      | done   |
| 4.7  | `4.7_calendar_history_light`               | `/history` -> `CalendarHistoryScreen`                                 | `summary`       | done   |
| 4.8  | `4.8_day_detail_light`                     | `/history/:date` -> `DayDetailScreen`                                 | `summary`       | done   |
| 4.9  | `4.9_streak_milestones_light`              | `/streak` -> `StreakMilestonesScreen`                                 | `summary`       | done   |
| 5.1  | `5.1_log_meal_text_light`                  | `UnifiedLogSheet` (Meal -> Text tab)                                  | `logging`       | done   |
| 5.2  | `5.2_log_meal_text_photo_light`            | `UnifiedLogSheet` (Meal -> Text + Photo tab)                          | `logging`       | done   |
| 5.3  | `5.3_log_meal_recents_favorites_light`     | `UnifiedLogSheet` (Meal -> Saved & Recents tab)                       | `logging`       | done   |
| 5.4  | `5.4_ai_analyzing_light`                   | `UnifiedLogSheet` (analyzing state)                                   | `logging`       | done   |
| 5.5  | `5.5_meal_detail_light`                    | `/meals/:id` -> `MealDetailScreen`                                    | `meals`         | done   |
| 5.6  | `5.6_log_water_light`                      | `UnifiedLogSheet` (Water tab)                                         | `logging`       | done   |
| 5.7  | `5.7_log_steps_light`                      | `UnifiedLogSheet` (Steps tab)                                         | `logging`       | done   |
| 5.8  | `5.8_log_weight_light`                     | `UnifiedLogSheet` (Weight tab)                                        | `logging`       | done   |
| 5.9  | `5.9_edit_entry_light`                     | `/meals/:id` -> `MealDetailScreen` + `BodyWeightScreen` edit dialogs  | `meals`/`body`  | done   |
| 5.10 | `5.10_delete_undo_light`                   | `ToastViewport` (with Undo action)                                    | `components/ui` | done   |
| 5.11 | `5.11_date_picker_light`                   | `DatePicker`                                                          | `components/ui` | done   |
| 5.12 | `5.12_target_range_info_light`             | `/today` -> `TodayScreen` target range popover                        | `summary`       | done   |
| 6.1  | `6.1_food_library_light`                   | `/foods` -> `FoodLibraryScreen`                                       | `foods`         | done   |
| 6.2  | `6.2_create_custom_food_light`             | `/foods/new` -> `CreateCustomFoodScreen`                              | `foods`         | done   |
| 6.3  | `6.3_food_detail_light`                    | `/foods/:id` -> `FoodDetailScreen`                                    | `foods`         | done   |
| 7.1  | `7.1_settings_home_light`                  | `/settings` -> `SettingsHomeScreen`                                   | `settings`      | done   |
| 7.2  | `7.2_edit_profile_light`                   | `/settings/profile` -> `EditProfileScreen`                            | `settings`      | done   |
| 7.3  | `7.3_goals_light`                          | `/settings/goals` -> `GoalsSettingsScreen`                            | `settings`      | done   |
| 7.4  | `7.4_units_preferences_light`              | `/settings/units` -> `UnitsPreferencesScreen`                         | `settings`      | done   |
| 7.5  | `7.5_reminders_light`                      | `/settings/reminders` -> `RemindersSettingsScreen`                    | `settings`      | done   |
| 7.6  | `7.6_appearance_light`                     | `/settings/appearance` -> `AppearanceScreen`                          | `settings`      | done   |
| 7.7  | `7.7_smart_log_light`                      | `/settings/smart-log` -> `SmartLogSettingsScreen`                     | `settings`      | done   |
| 7.8  | `7.8_data_backups_light`                   | `/settings/data` -> `DataBackupsScreen`                               | `settings`      | done   |
| 7.9  | `7.9_restore_confirm_light`                | `/settings/data` -> `DataBackupsScreen` restore confirmation `Dialog` | `settings`      | done   |
| 7.10 | `7.10_privacy_security_light`              | `/settings/privacy` -> `PrivacySecurityScreen`                        | `settings`      | done   |
| 7.11 | `7.11_account_light`                       | `/settings/account` -> `AccountScreen`                                | `settings`      | done   |
| 7.12 | `7.12_log_out_confirm_light`               | `/settings/account` -> `LogOutConfirmDialog`                          | `auth`          | done   |
| 7.13 | `7.13_signed_out_light`                    | `/signed-out` -> `SignedOutScreen`                                    | `auth`          | done   |
| 7.14 | `7.14_delete_data_account_light`           | `/settings/delete-account` -> `DeleteAccountScreen`                   | `settings`      | done   |
| 7.15 | `7.15_help_support_light`                  | `/settings/help` -> `HelpSupportScreen`                               | `settings`      | done   |
| 7.16 | `7.16_about_light`                         | `/settings/about` -> `AboutScreen`                                    | `settings`      | done   |
| 7.17 | `7.17_send_feedback_light`                 | `/settings/feedback` -> `SendFeedbackScreen`                          | `settings`      | done   |
| 8.1  | `8.1_offline_banner_screen_light`          | `OfflineBanner` + `SyncStatusBadge`                                   | `system`        | done   |
| 8.2  | `8.2_ai_analysis_failed_light`             | `UnifiedLogSheet` (AI analysis error `Banner`)                        | `logging`       | done   |
| 8.3  | `8.3_missing_api_key_light`                | `UnifiedLogSheet` (missing Gemini key `Banner`)                       | `logging`       | done   |
| 8.4  | `8.4_rate_limit_reached_light`             | `UnifiedLogSheet` (Gemini rate limit `Banner`)                        | `logging`       | done   |
| 8.5  | `8.5_session_expired_light`                | `/session-expired` -> `SessionExpiredScreen`                          | `system`        | done   |
| 8.6  | `8.6_empty_states_light`                   | `EmptyState` across core tabs                                         | `components/ui` | done   |
| 8.7  | `8.7_notification_permission_denied_light` | `NotificationDeniedBanner`                                            | `system`        | done   |
| 8.8  | `8.8_success_states_light`                 | `SuccessStateCard`                                                    | `system`        | done   |
| 8.9  | `8.9_update_available_maintenance_light`   | `/maintenance` -> `MaintenanceUpdateScreen`                           | `system`        | done   |
