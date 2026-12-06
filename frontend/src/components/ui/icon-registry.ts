/**
 * Icon registry — Solar Bold Duotone (480 Design, CC BY 4.0) via YesIcon.
 *
 * Chosen over generic line-icon sets (Lucide/Feather) because the duotone fill
 * gives FitQuest a distinct game-UI identity. Every icon in the app must come
 * from this map so weight and style stay consistent.
 */
export const iconNames = {
  // ── Navigation ──
  home: 'solar:home-bold-duotone',
  workout: 'solar:dumbbell-bold-duotone',
  nutrition: 'solar:apple-bold-duotone',
  progress: 'solar:chart-2-bold-duotone',
  profile: 'solar:user-bold-duotone',

  // ── Actions ──
  add: 'solar:add-circle-bold-duotone',
  addPlain: 'solar:add-bold-duotone',
  close: 'solar:close-circle-bold-duotone',
  back: 'solar:alt-arrow-left-bold-duotone',
  forward: 'solar:alt-arrow-right-bold-duotone',
  check: 'solar:check-circle-bold-duotone',
  checkRead: 'solar:check-read-bold-duotone',
  delete: 'solar:trash-bin-trash-bold-duotone',
  edit: 'solar:pen-bold-duotone',
  refresh: 'solar:refresh-bold-duotone',
  upload: 'solar:upload-bold-duotone',
  search: 'solar:magnifer-bold-duotone',
  minus: 'solar:minus-bold-duotone',
  pin: 'solar:pin-bold-duotone',
  send: 'solar:plain-2-bold-duotone',
  sidebar: 'solar:panel-left-bold-duotone',
  skipNext: 'solar:skip-next-bold-duotone',
  loader: 'solar:loader-bold-duotone',
  scanner: 'solar:scanner-bold-duotone',
  wifiOff: 'solar:wi-fi-off-bold-duotone',

  // ── Fitness ──
  running: 'solar:running-bold-duotone',
  walking: 'solar:walking-bold-duotone',
  heartPulse: 'solar:heart-pulse-bold-duotone',
  heart: 'solar:heart-bold-duotone',
  fire: 'solar:fire-bold-duotone',
  medal: 'solar:medal-star-bold-duotone',
  trophy: 'solar:cup-star-bold-duotone',
  bolt: 'solar:bolt-bold-duotone',
  target: 'solar:target-bold-duotone',
  stopwatch: 'solar:stopwatch-bold-duotone',
  clock: 'solar:clock-circle-bold-duotone',
  play: 'solar:play-bold-duotone',
  pause: 'solar:pause-bold-duotone',
  history: 'solar:history-bold-duotone',
  graphUp: 'solar:graph-up-bold-duotone',
  graphDown: 'solar:graph-down-bold-duotone',
  percent: 'solar:percent-bold-duotone',

  // ── Nutrition ──
  chefHat: 'solar:chef-hat-bold-duotone',
  forkKnife: 'solar:fork-knife-bold-duotone',
  camera: 'solar:camera-bold-duotone',
  gallery: 'solar:gallery-bold-duotone',

  // ── System / misc ──
  bell: 'solar:bell-bold-duotone',
  settings: 'solar:settings-bold-duotone',
  shield: 'solar:shield-check-bold-duotone',
  chat: 'solar:chat-round-dots-bold-duotone',
  chatPlus: 'solar:chat-round-plus-bold-duotone',
  ai: 'solar:magic-stick-3-bold-duotone',
  star: 'solar:star-bold-duotone',
  crown: 'solar:crown-bold-duotone',
  document: 'solar:document-text-bold-duotone',
  info: 'solar:info-circle-bold-duotone',
  warning: 'solar:danger-triangle-bold-duotone',
  question: 'solar:question-circle-bold-duotone',
  logout: 'solar:logout-bold-duotone',
  moon: 'solar:moon-bold-duotone',
  sun: 'solar:sun-bold-duotone',
  water: 'solar:waterdrop-bold-duotone',
  bed: 'solar:bed-bold-duotone',
  calendar: 'solar:calendar-bold-duotone',
  scale: 'solar:scale-bold-duotone',
  ruler: 'solar:ruler-bold-duotone',
  brain: 'solar:brain-bold-duotone',
  body: 'solar:body-bold-duotone',
  userCircle: 'solar:user-circle-bold-duotone',
  global: 'solar:global-bold-duotone',
  lock: 'solar:lock-bold-duotone',
} as const;

export type IconName = keyof typeof iconNames;
