'use client';

import { Input } from '@/components/ui/input';

/** Mirror of the backend post-display.schema.ts. */
export interface PostDisplay {
  accentColor?: string;
  width?: 'normal' | 'wide';
  hide?: string[];
  contentTitle?: string;
  contentTitleHi?: string;
  eligibilityTitle?: string;
  eligibilityTitleHi?: string;
}

const PARTS = [
  ['summary', 'Job details box'],
  ['dates', 'Important dates box'],
  ['tags', 'Tags box'],
  ['share', 'Share button'],
  ['eligibility', 'Eligibility section'],
  ['related', 'Related posts'],
] as const;

// all dark enough for white button text
const ACCENTS = [['Blue', '#1d4ed8'], ['Green', '#15803d'], ['Red', '#b91c1c'], ['Orange', '#c2410c'], ['Purple', '#7e22ce'], ['Teal', '#0f766e'], ['Slate', '#334155']];

const HEADINGS = [
  ['contentTitle', 'Heading of the main content', 'Official Details'],
  ['contentTitleHi', 'Same heading, Hindi page', 'हिन्दी'],
  ['eligibilityTitle', 'Heading of eligibility', 'Eligibility Criteria'],
  ['eligibilityTitleHi', 'Same heading, Hindi page', 'हिन्दी'],
] as const;

/** Drops blank values so an untouched post stores no design at all. */
export function cleanDisplay(d: PostDisplay): PostDisplay {
  return Object.fromEntries(
    Object.entries(d).filter(([, v]) => (Array.isArray(v) ? v.length : typeof v === 'string' ? v.trim() : v)),
  );
}

export function PageDesign({ value, onChange }: { value: PostDisplay; onChange: (v: PostDisplay) => void }) {
  const set = (patch: Partial<PostDisplay>) => onChange({ ...value, ...patch });
  const hidden = value.hide ?? [];
  return (
    <details className="rounded-lg border p-4" open={Object.keys(cleanDisplay(value)).length > 0}>
      <summary className="cursor-pointer text-lg font-medium">Page design <span className="text-sm font-normal text-gray-500">(this post only)</span></summary>
      <div className="mt-4 space-y-4">
        <div>
          <p className="text-sm font-medium mb-1">Accent colour</p>
          <div className="flex flex-wrap items-center gap-2">
            {[['Default', ''], ...ACCENTS].map(([name, hex]) => (
              <button key={name} type="button" title={name} aria-label={`Accent ${name}`} aria-pressed={(value.accentColor ?? '') === hex}
                onClick={() => set({ accentColor: hex || undefined })}
                className={`h-7 w-7 rounded-full border ${(value.accentColor ?? '') === hex ? 'ring-2 ring-offset-2 ring-blue-500' : ''}`}
                style={{ background: hex || 'linear-gradient(135deg,#fff 45%,#2563eb 55%)' }} />
            ))}
          </div>
        </div>
        <label className="block text-sm font-medium">
          Page width
          <select className="mt-1 block rounded-md border bg-white p-2 font-normal" value={value.width ?? 'normal'}
            onChange={(e) => set({ width: e.target.value === 'wide' ? 'wide' : undefined })}>
            <option value="normal">Normal</option>
            <option value="wide">Wide (large tables)</option>
          </select>
        </label>
        <fieldset>
          <legend className="text-sm font-medium mb-1">Show on the page</legend>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
            {PARTS.map(([key, label]) => (
              <label key={key} className="flex items-center gap-2">
                <input type="checkbox" checked={!hidden.includes(key)}
                  onChange={(e) => set({ hide: e.target.checked ? hidden.filter((h) => h !== key) : [...hidden, key] })} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {HEADINGS.map(([key, label, placeholder]) => (
            <label key={key} className="block text-sm font-medium">
              {label}
              <Input className="mt-1 font-normal" maxLength={120} value={value[key] ?? ''} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} />
            </label>
          ))}
        </div>
      </div>
    </details>
  );
}
