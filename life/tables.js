// 欄位契約：「生活數據」有哪些分頁、每個分頁有哪些欄。只有資料，沒有程式。
// 新增分頁：試算表先加好分頁與第一列欄名，再在這裡加一行；store.js 不用改，讀、寫、檢查、離線補送就都認得。
// 前七欄（id、op、corrects_id、occurred_at、local_date、source、written_at）每張表都一樣，這裡不寫。
//   label 中文名　kind event 紀錄（可更正、作廢）、state 清單與設定（改內容＝同代號再新增）　prefix 編號前綴　key 代號欄（state 才有）
//   must 這一欄空著的列不算一版，照用前一版（別的入口漏填時，不會把好好的一筆蓋掉）
//   mint 頁面發給 AI 的編號，末段帶著這一欄的檢查碼：AI 寫錯代號或掛錯餐點時認得出來，不會蓋到別筆
//   parent 這一欄放「掛在哪一筆底下」的編號：那一筆還沒送成，這一筆就先等　follow 日期照那張表的那一筆、它作廢就跟著不見
//   cols 寫法：欄名（* 必填）:型別=限制。t 文字、dt 日期時間、d 日期、hm 時刻、i 整數、n 數字、b 是非；a|b 是取值，0~100 是上下限
export const DEFS = {
  meals: { label: '餐點', kind: 'event', prefix: 'meal', cols: 'meal_type:t=breakfast|lunch|dinner|snack|other title*:t eaten_pct:i=0~100 energy_kcal:n=0~ protein_g:n=0~ is_nutrition_complete:b place:t note:t fat_g:n=0~ carb_g:n=0~ fiber_g:n=0~ sodium_mg:n=0~ estimated_by:t suggested_min:i=0~ order_reason:t' },
  meal_items: { label: '餐點品項', kind: 'event', prefix: 'item', parent: 'meal_id', follow: 'meals', mint: 'meal_id', cols: 'meal_id*:t food_code:t item_name*:t servings*:n=0~ energy_kcal:n=0~ protein_g:n=0~ note:t fat_g:n=0~ carb_g:n=0~ fiber_g:n=0~ sodium_mg:n=0~ portion_desc:t est_bite_count:i=0~ chew_level:t=soft|medium|tough est_chew_sec:i=0~ eat_order:i=1~ confidence:t=high|medium|low' },
  foods: { label: '常吃清單', kind: 'state', prefix: 'food', key: ['food_code'], must: 'food_name', mint: 'food_code', cols: 'food_code*:t food_name*:t serving_desc:t energy_kcal:n=0~ protein_g:n=0~ place:t sort_order:i is_active*:b confirm_status*:t=pending|confirmed note:t fat_g:n=0~ carb_g:n=0~ fiber_g:n=0~ sodium_mg:n=0~ est_bite_count:i=0~ chew_level:t=soft|medium|tough est_chew_sec:i=0~ eat_order:i=1~ confidence:t=high|medium|low nutrition_basis:t=label|official|estimate estimated_by:t estimated_on:d' },
  meal_pace: { label: '吃飯節奏', kind: 'event', prefix: 'pace', parent: 'meal_id', cols: 'meal_id*:t ended_at*:dt total_min*:n=0~ paused_min:n=0~ planned_min:n=0~ planned_end_at:dt bite_count*:i=0~ pause_count*:i=0~ is_ended_early*:b finished_pct*:i=0~100 chew_sec:i=0~ rest_sec:i=0~ note:t' },
  supplements: { label: '保健品清單', kind: 'state', prefix: 'supp', key: ['supplement_code'], cols: 'supplement_code*:t supplement_name*:t category:t=supplement|medicine units_per_box:i=0~ stock_count:i=0~ stock_counted_at:dt low_stock_count:i=0~ sort_order:i is_active*:b confirm_status*:t=pending|confirmed note:t' },
  supplement_schedule: { label: '服用時刻', kind: 'state', prefix: 'sched', key: ['schedule_code'], cols: 'schedule_code*:t supplement_code*:t dose_time*:hm dose_count*:n=0~ time_label:t sort_order:i is_active*:b confirm_status*:t=pending|confirmed note:t' },
  supplement_logs: { label: '保健品', kind: 'event', prefix: 'dose', cols: 'supplement_code*:t supplement_name*:t schedule_code:t scheduled_at:dt dose_count*:n=0~ note:t' },
  water_logs: { label: '喝水', kind: 'event', prefix: 'water', cols: 'amount_ml*:i=1~ note:t' },
  body_feelings: { label: '身體感覺', kind: 'event', prefix: 'feel', cols: 'body_part_code:t body_part*:t feeling_code:t feeling*:t intensity*:i=0~10 note:t' },
  stretches: { label: '伸展', kind: 'event', prefix: 'stretch', cols: 'session_id*:t action_code:t action_name:t duration_sec:i=0~ is_timed*:b note:t' },
  naps: { label: '午休', kind: 'event', prefix: 'nap', cols: 'planned_min:i=0~ planned_wake_at:dt ended_at:dt duration_min:i=0~ note:t' },
  body_measurements: { label: '身體測量', kind: 'event', prefix: 'measure', cols: 'session_id*:t metric_code*:t metric_value*:n unit*:t note:t' },
  watch_daily: { label: '手錶每日數據', kind: 'event', prefix: 'watch', cols: 'sleep_min*:i=0~ deep_sleep_min:i=0~ rem_sleep_min:i=0~ sleep_score:i=0~100 sleep_stress_avg:i=0~100 hrv_last_night_avg:i=0~ hrv_7d_avg:i=0~ hrv_status:t resting_hr:i=0~ resting_hr_7d_avg:i=0~ body_battery_high:i=0~100 body_battery_latest:i=0~100 prev_day_stress_avg:i=0~100 prev_day_battery_charged:i=0~ prev_day_battery_drained:i=0~ readiness_level:t note:t' },
  photos: { label: '照片', kind: 'event', prefix: 'photo', parent: 'target_id', cols: 'target_table*:t=meals|body_feelings target_id*:t drive_file_id*:t status*:t=pending_analysis|analyzed|skipped mime_type:t width_px:i=1~ height_px:i=1~ size_bytes:i=1~ note:t' },
  expenses: { label: '花費', kind: 'event', prefix: 'exp', parent: 'meal_id', cols: 'amount*:n=0~ currency*:t category_code:t category*:t merchant:t payment_code:t payment_method:t meal_id:t account_code:t project_code:t note:t' },
  settings: { label: '設定', kind: 'state', prefix: 'set', key: ['setting_key', 'option_code'], cols: 'setting_key*:t option_code:t value_type*:t=integer|number|boolean|text setting_value:t unit:t sort_order:i is_active*:b confirm_status*:t=pending|confirmed description:t' },
};
