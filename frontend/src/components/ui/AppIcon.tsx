import { addCollection, Icon } from '@iconify/react';
import { iconNames } from './icon-registry';
import solarSubset from './solar-subset.json';

/**
 * Icon data is bundled locally (not fetched from the Iconify CDN) so icons
 * render offline — a PWA requirement — and paint without a network round-trip.
 *
 * IMPORTANT: we import a generated SUBSET (only the ~70 icons we reference),
 * not the full `@iconify-json/solar` collection. The full set is ~14 MB of JSON
 * and would bloat the initial bundle by an order of magnitude.
 * Regenerate the subset with `npm run icons:build` after editing the registry.
 */
addCollection(solarSubset as Parameters<typeof addCollection>[0]);

export type { IconName } from './icon-registry';

export interface AppIconProps {
  name: keyof typeof iconNames;
  size?: number | string;
  className?: string;
  /** Accessible label. Omit for decorative icons — they are hidden from AT. */
  label?: string;
}

export function AppIcon({ name, size = 20, className, label }: AppIconProps) {
  return (
    <Icon
      icon={iconNames[name]}
      width={size}
      height={size}
      className={className}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  );
}

/** Small inline icon for badges/chips where 14px is the right rhythm. */
export function ChipIcon({ name, className }: { name: keyof typeof iconNames; className?: string }) {
  return <AppIcon name={name} size={13} className={className} />;
}
