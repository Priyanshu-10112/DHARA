// Shared activity timeline — replaces the hardcoded TrackApplication block.
import { useLanguage } from '../i18n/LanguageProvider';

export default function ActivityLog({ entries = [], title }) {
  const { t } = useLanguage();

  if (!entries.length) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
          <span className="w-1 h-4 rounded-full bg-navy" /> {title || t('activityLog.title')}
        </h2>
        <p className="text-sm text-slate-500">{t('activityLog.empty')}</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <h2 className="text-sm font-bold text-slate-900 mb-5 flex items-center gap-2">
        <span className="w-1 h-4 rounded-full bg-navy" /> {title || t('activityLog.title')}
        <span className="ml-auto text-[11px] font-semibold text-slate-400">{t('activityLog.events', { n: entries.length })}</span>
      </h2>
      <div className="space-y-3">
        {entries.map((e, i) => (
          <div key={i} className="flex gap-3 items-start text-sm relative">
            {/* Dot / connector */}
            <div className="flex flex-col items-center mt-1 shrink-0 w-2">
              <span className={`w-2.5 h-2.5 rounded-full border-2 ${i === 0 ? 'bg-navy border-navy' : 'bg-white border-navy/30'}`} />
              {i < entries.length - 1 && <span className="w-px bg-slate-200 flex-1 min-h-[28px] mt-1" />}
            </div>
            <div className="flex-1 pb-1">
              <div className="flex flex-wrap gap-x-2 gap-y-0.5 items-baseline">
                <span className="text-[11px] text-slate-400 min-w-[108px]">
                  {fmtTime(e.time)}
                </span>
                {e.stage && e.stage !== 'Manual update' && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-navy/5 text-navy font-bold uppercase tracking-wide">
                    {e.stage}
                  </span>
                )}
              </div>
              <p className="text-slate-700 mt-0.5 leading-relaxed">{e.action}</p>
              {/* Show role/function only — not personal officer names on public view */}
              {e.role && (
                <p className="text-[11px] text-slate-400">{e.role}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function fmtTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}