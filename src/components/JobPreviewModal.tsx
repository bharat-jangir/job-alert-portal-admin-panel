'use client';

import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { cleanSections } from '@/components/SectionsEditor';

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
const SITE_ORIGIN = new URL(SITE_URL).origin;
const DEVICES = [['desktop', Monitor, '100%'], ['tablet', Tablet, '768px'], ['mobile', Smartphone, '390px']] as const;

/**
 * Preview of the unsaved post. The public site renders it (frontend /preview), so it looks exactly
 * like the live page, including every block type and the post's page design.
 */
export function JobPreviewModal({ job, open, onOpenChange }: { job: any; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [device, setDevice] = useState<(typeof DEVICES)[number][0]>('desktop');
  const [tab, setTab] = useState<'page' | 'seo'>('page');
  const [connected, setConnected] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const jobRef = useRef(job);
  jobRef.current = job;

  useEffect(() => {
    if (!open) return;
    setConnected(false);
    const onReady = (e: MessageEvent) => {
      if (e.origin !== SITE_ORIGIN || e.source !== frame.current?.contentWindow || e.data?.type !== 'post-preview-ready') return;
      const draft = jobRef.current;
      setConnected(true);
      frame.current?.contentWindow?.postMessage(
        { type: 'post-preview', job: { ...draft, sections: cleanSections(draft.sections ?? []) } },
        SITE_ORIGIN,
      );
    };
    window.addEventListener('message', onReady);
    return () => window.removeEventListener('message', onReady);
  }, [open, tab]);

  if (!job) return null;
  const title = job.metaTitle || job.title || 'Untitled post';
  const description = job.metaDescription || String(job.description ?? '').replace(/<[^>]*>/g, ' ').trim().slice(0, 160);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[95vw] w-[1400px] h-[90vh] max-h-[90vh] p-0 flex flex-col gap-0 bg-slate-100 overflow-hidden">
        <DialogHeader className="m-0 flex shrink-0 flex-row items-center gap-4 border-b bg-white px-6 py-3 pr-14">
          <DialogTitle className="mr-auto truncate text-base">Preview (not saved)</DialogTitle>
          {(['page', 'seo'] as const).map((key) => (
            <button key={key} type="button" onClick={() => setTab(key)} className={cn('rounded-md px-3 py-1.5 text-xs font-medium', tab === key ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600')}>
              {key === 'page' ? 'Page' : 'Google snippet'}
            </button>
          ))}
          {tab === 'page' && DEVICES.map(([key, Icon]) => (
            <button key={key} type="button" aria-label={`${key} width`} aria-pressed={device === key} onClick={() => setDevice(key)} className={cn('rounded-md p-1.5', device === key ? 'bg-slate-200' : 'text-slate-500')}>
              <Icon className="h-4 w-4" />
            </button>
          ))}
        </DialogHeader>
        {tab === 'page' ? (
          <div className="flex min-h-0 flex-1 flex-col items-center overflow-auto">
            {!connected && <p className="p-3 text-xs text-slate-500">Loading the preview from {SITE_URL}. The public site must be running.</p>}
            <iframe ref={frame} src={`${SITE_URL}/preview`} title="Post preview" className="w-full flex-1 border-0 bg-white" style={{ maxWidth: DEVICES.find(([k]) => k === device)![2] }} />
          </div>
        ) : (
          <div className="m-6 max-w-2xl rounded-lg border bg-white p-5">
            <p className="truncate text-sm text-green-700">{SITE_URL}/jobs/{job.slug || 'generated-from-title'}</p>
            <p className="truncate text-xl text-blue-800">{title}</p>
            <p className="line-clamp-2 text-sm text-slate-600">{description || 'No description yet: add a meta description.'}</p>
            <p className="mt-3 text-xs text-slate-500">Title {title.length}/60 · Description {description.length}/160</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
