// LARR Act compliance gates panel — s.19(2), s.38, s.41(3), s.40.
// Read-only for citizens; interactive for officers when onSatisfy is provided.
import { GATE_DEFS, isUrgency } from '../../mock/complianceGates';
import { useLanguage } from '../i18n/LanguageProvider';

const STATUS_CHIP = {
  cleared:  'bg-green-100 text-green-700 border-green-300',
  pending:  'bg-amber-50 text-amber-700 border-amber-300',
  upcoming: 'bg-slate-100 text-slate-500 border-slate-200',
};

function gateStatus(gate, compliance) {
  const entry = compliance?.[gate.key];
  if (entry?.status === 'cleared') return 'cleared';
  if (entry?.status === 'pending') return 'pending';
  // Upcoming: gate applies but case hasn't reached the stage yet
  return 'upcoming';
}

export default function ComplianceGates({ app, onSatisfy, canSatisfy }) {
  const { t } = useLanguage();
  if (!app) return null;
  const applicable = GATE_DEFS.filter((g) => g.applies(app));
  if (!applicable.length) return null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-6">
      <h2 className="text-sm font-bold text-slate-900 mb-1 flex items-center gap-2">
        <span className="w-1 h-4 rounded-full bg-navy" /> {t('gates.title')}
      </h2>
      <p className="text-[11px] text-slate-400 mb-4">
        {t('gates.subtitle')}
      </p>

      {app.scheduledArea && (
        <div className="mb-4 rounded-lg bg-saffron/10 border border-saffron/30 px-3 py-2 text-xs text-saffron">
          {t('gates.scheduledArea', { strong: t('gates.scheduledAreaStrong') })}
        </div>
      )}

      {isUrgency(app) && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-300 px-3 py-2 text-xs text-red-700">
          ⚡ <strong>{t('gates.urgencyPath')}</strong> — {t('gates.urgencyDesc')} {t('gates.urgencyNote')}
        </div>
      )}

      <div className="space-y-4">
        {applicable.map((gate) => {
          const status = gate.stageIndex > app.stageIndex ? 'upcoming' : gateStatus(gate, app.compliance);
          const entry = app.compliance?.[gate.key];

          return (
            <div key={gate.key} className="rounded-lg border border-slate-200 p-4">
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <span className="text-xs font-bold text-navy">{gate.section}</span>
                  <h3 className="text-sm font-semibold text-slate-800">{gate.title}</h3>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded border uppercase ${STATUS_CHIP[status]}`}>
                  {status === 'cleared' ? `✓ ${t('gates.cleared')}` : status === 'pending' ? `🔒 ${t('gates.pending')}` : `○ ${t('gates.upcoming')}`}
                </span>
              </div>

              <ul className="text-xs text-slate-600 space-y-1 mb-3 ml-4 list-disc">
                {gate.checklist.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>

              <div className="text-[10px] text-slate-400 flex items-center gap-3 mb-2">
                {entry?.reference && <span>{t('gates.ref', { ref: entry.reference })}</span>}
                {entry?.clearedAt && (
                  <span className="text-green-600">{t('gates.clearedAt', { date: new Date(entry.clearedAt).toLocaleDateString('en-IN') })}</span>
                )}
                {/* satisfiedBy (officer name) intentionally not shown on public view */}
              </div>

              {status === 'pending' && gate.stageIndex === app.stageIndex && (!canSatisfy || canSatisfy(gate.key)) && typeof onSatisfy === 'function' && (
                <button
                  onClick={() => onSatisfy(gate.key)}
                  className="mt-1 text-xs font-semibold px-3 py-1.5 rounded bg-navy text-white hover:bg-navy/90 transition-colors"
                >
                  {t('gates.satisfy')}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}