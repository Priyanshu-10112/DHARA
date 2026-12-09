import { useCases } from '../services/useCases';
import { currentUser } from '../services/workflow';
// Compensation & R&R breakdown — LARR Act 2013, Third & Fourth Schedules.
// s.26: market value determination; s.29: structure value; s.30: solatium (100%);
// s.31(2): R&R award; s.37(3): compensation awarded to each individual is a
// mandatory public disclosure; s.77: payment / deposit of compensation.
import { USE_MOCK } from '../config/env';
import { MOCK_APPLICATIONS } from '../mock/applications';
import { useParams, Link } from 'react-router-dom';
import { buildCompensationPlan, RNR_STATUS_STYLE, buildIndividualAwards } from '../mock/compensation';
import { ROLE_DASHBOARD } from '../mock/users';
import PageHeader from '../components/ui/PageHeader';
import { useLanguage } from '../components/i18n/LanguageProvider';

const FMT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export default function CompensationPage() {
  const { id } = useParams();
  const { t } = useLanguage();
  const app = useCases(false).find(a=>a.id===id);
  if (!app) return <div className="p-6 text-center text-slate-500">{t('compensation.notFound')}</div>;

  const sample = USE_MOCK && (app.sample ?? MOCK_APPLICATIONS.some(a => a.id === app.id));
  const plan = app.compensationPlan || (USE_MOCK ? buildCompensationPlan(app) : null);
  const awards = app.individualAwards || (sample ? buildIndividualAwards(app) : []); // s.37(3) public disclosure
  const home = ROLE_DASHBOARD[currentUser().role] || '/';

  if (!plan) return <section className="p-6"><h1>{t('compensation.title')}</h1><p>{t('work.noAwards')}</p><Link to={'/track/' + id}>{t('compensation.back')}</Link></section>;
  return (
    <div className="min-h-[80vh] bg-slate-50">
      <PageHeader
        title={t('compensation.title')}
        subtitle={`${app.projectName} · ${app.district}, ${app.state}`}
        breadcrumbs={[{ label: t('compensation.breadcrumb.dashboard'), to: home }, { label: t('compensation.breadcrumb.project'), to: `/track/${id}` }, { label: t('compensation.title') }]}
        right={<Link to={`/track/${id}`} className="text-xs font-bold text-navy hover:underline">{t('compensation.back')}</Link>}
      />

      {/* Individual awards are a statutory public disclosure — no privacy tail.
          s.37(3) LARR Act: the compensation awarded to each individual must be
          publicly displayed along with the market value of the land. */}
      <div className="px-4 sm:px-6 lg:px-8 pb-6 max-w-6xl mx-auto">

      {USE_MOCK && <p className="mb-4 rounded bg-amber-50 p-3 text-sm">{t('work.estimatedAmounts')}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left — breakdown table */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-navy" /> {t('compensation.breakdown')}
            </h2>
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 pr-3">{t('compensation.component')}</th>
                  <th className="py-2.5 pr-3">{t('compensation.basis')}</th>
                  <th className="py-2.5 text-right">{t('compensation.amount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {plan.components.map((c, i) => (
                  <tr key={i}>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-slate-800">{c.name}</p>
                      <p className="text-[11px] text-slate-400">{c.note}</p>
                    </td>
                    <td className="py-3 pr-3 text-xs text-slate-500">{c.basis}</td>
                    <td className="py-3 text-right font-bold text-slate-800">
                      {c.amount}
                      {c.name === 'Solatium' && <span className="block text-[10px] font-semibold text-saffron">+100%</span>}
                    </td>
                  </tr>
                ))}
                <tr className="bg-navy/5">
                  <td className="py-3 pr-3 font-bold text-slate-900" colSpan={2}>{t('compensation.grossTotal')}</td>
                  <td className="py-3 text-right text-lg font-extrabold text-navy">₹{FMT.format(plan.grossTotal)}</td>
                </tr>
              </tbody>
            </table>
            </div>
          </div>

          {/* Disbursement timeline */}
          <div className="bg-white rounded-xl border border-slate-200 p-6">
            <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-saffron" /> {t('compensation.disbursement')}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { label: t('compensation.disb.awarded'), active: plan.stage >= 7, sub: t('compensation.disb.awardedSub') },
                { label: t('compensation.disb.deposited'), active: plan.stage >= 8, sub: t('compensation.disb.depositedSub') },
                { label: t('compensation.disb.paid'), active: plan.stage >= 9, sub: t('compensation.disb.paidSub') },
              ].map((step, i) => (
                <div key={i} className={`rounded-lg border p-4 text-center ${step.active ? 'bg-green-50 border-green-300' : 'bg-slate-50 border-slate-200'}`}>
                  <div className={`mx-auto w-8 h-8 rounded-full flex items-center justify-center text-sm mb-2 ${step.active ? 'bg-green-600 text-white' : 'bg-slate-300 text-white'}`}>
                    {step.active ? '✓' : i + 1}
                  </div>
                  <p className={`text-xs font-bold ${step.active ? 'text-green-700' : 'text-slate-500'}`}>{step.label}</p>
                  <p className="text-[10px] text-slate-400">{step.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right — R&R entitlements (Third/Fourth Schedule) */}
        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h2 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-green" /> {t('compensation.rnr')}
            </h2>
            <div className="space-y-3">
              {plan.rnr.map((row, i) => (
                <div key={i} className="rounded-lg border border-slate-100 bg-slate-50/50 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-700 leading-snug">{row.title}</p>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${RNR_STATUS_STYLE[row.status]}`}>
                      {row.status === 'disbursed' ? t('compensation.rnr.disbursed') : row.status === 'approved' ? t('compensation.rnr.approved') : t('compensation.rnr.due')}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">{row.when}</p>
                  {row.amountRaw > 0 && <p className="text-sm font-bold text-green mt-1">{row.amt}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
            <p className="text-xs text-slate-600">
              <strong className="text-navy">{t('compensation.legalBasis')}:</strong> {t('compensation.legalText')}{' '}
              <a
                href="/docs/larr-act-2013.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
              >
                {t('compensation.readAct')}
              </a>
            </p>
          </div>
        </div>
      </div>

      {/* s.37(3) — compensation awarded to each individual is publicly displayed */}
      <div className="mt-6 bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <span className="w-1 h-4 rounded-full bg-saffron" /> {t('compensation.individuals.title')}
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {t('compensation.individuals.desc')}
            </p>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-saffron/15 text-saffron-dark">{t('compensation.individuals.mandatory')}</span>
        </div>
        {awards.length === 0 ? <p className="p-5">{t('work.noAwards')}</p> : <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-2.5">{t('compensation.col.affected')}</th>
                <th className="px-5 py-2.5">{t('compensation.col.khasra')}</th>
                <th className="px-5 py-2.5">{t('compensation.col.village')}</th>
                <th className="px-5 py-2.5">{t('compensation.col.area')}</th>
                <th className="px-5 py-2.5">{t('compensation.col.marketValue')}</th>
                <th className="px-5 py-2.5">{t('compensation.col.solatium')}</th>
                <th className="px-5 py-2.5">{t('compensation.col.interest')}</th>
                <th className="px-5 py-2.5 text-right">{t('compensation.col.total')}</th>
                <th className="px-5 py-2.5 text-center">{t('compensation.col.paid')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {awards.map((a, i) => (
                <tr key={i} className="hover:bg-slate-50/50">
                  <td className="px-5 py-3 font-semibold text-slate-800">{a.owner}</td>
                  <td className="px-5 py-3">
                    <p className="font-mono text-xs text-slate-600">Khasra {a.khasra}</p>
                    <p className="font-mono text-[10px] text-slate-400">{a.ulpin}</p>
                  </td>
                  <td className="px-5 py-3 text-xs text-slate-600">{a.village}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">{a.areaAcres}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">₹{FMT.format(a.marketValue)}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">₹{FMT.format(a.solatium)}</td>
                  <td className="px-5 py-3 text-xs text-slate-600">₹{FMT.format(a.interest)}</td>
                  <td className="px-5 py-3 text-right font-bold text-navy">₹{FMT.format(a.gross)}</td>
                  <td className="px-5 py-3 text-center">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                      a.awarded ? 'bg-green/10 text-green' : 'bg-amber-100 text-amber-700'
                    }`}>
                      {a.awarded ? t('compensation.paidAward') : t('compensation.awardPending')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-50 border-t border-slate-200">
              <tr>
                <td className="px-5 py-3 font-bold text-slate-900" colSpan={7}>{t('compensation.aggregate')}</td>
                <td className="px-5 py-3 text-right font-extrabold text-navy">₹{FMT.format(awards.reduce((s, a) => s + a.gross, 0))}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>}
      </div>
      </div>
    </div>
  );
}