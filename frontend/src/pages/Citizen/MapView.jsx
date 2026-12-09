import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/ui/PageHeader';
import ParcelMap from '../../components/map/ParcelMap';
import { PARCELS } from '../../mock/parcels';
import { STATES, DISTRICTS } from '../../mock/states';
import { projectStatus } from '../../mock/parcelProjects';
import { getParcelsForLocation } from '../../mock/parcelFactory';
import { USE_MOCK } from '../../config/env';
import { useCases } from '../../services/useCases';
import { getApplication, ensureDemoProject } from '../../services/applicationService';
import { DEMO_ID, selectDemoParcel, getDemoSelectedParcel } from '../../mock/demoScenario';
import { useLanguage } from '../../components/i18n/LanguageProvider';

const statusBadge = (status) =>
  `px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
    status === 'Clear'
      ? 'bg-green/10 text-green'
      : status === 'Pending'
      ? 'bg-amber-100 text-amber-700'
      : 'bg-red-500/10 text-red-600'
  }`;

export default function MapView() {
  const { t } = useLanguage();
  const cases = useCases(false);
  const [selected, setSelected] = useState(PARCELS[0]);
  const [view, setView] = useState('map');
  const [basemap, setBasemap] = useState('light');
  const [hoveredParcel, setHoveredParcel] = useState(null);
  const [popupPos, setPopupPos] = useState({ x: 0, y: 0 });
  const [search, setSearch] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  // Global search: acquisition projects (live, incl. the demo) + parcels.
  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return { projects: [], parcels: [] };
    const projects = cases.filter((a) =>
      [a.projectName, a.id, a.village, a.tehsil, a.district, a.state, a.khasraNo]
        .join(' ').toLowerCase().includes(q)
    );
    // Search parcels across every drill-down location (deduplicated by khasra).
    const seen = new Set();
    const parcels = [];
    for (const d of DISTRICTS) {
      const fc = getParcelsForLocation(d.state, d.code);
      for (const f of fc.features) {
        const p = f.properties;
        const key = `${d.code}:${p.khasra}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const haystack = [String(p.khasra), p.ulpin, d.name, d.state].join(' ').toLowerCase();
        if (haystack.includes(q)) {
          parcels.push({ ...p, _state: d.state, _city: d.code, _cityName: d.name });
        }
      }
    }
    return { projects, parcels };
  }, [search, cases]);

  const jumpToParcel = (parcel) => {
    setGeoState(parcel._state);
    setGeoCity(parcel._city);
    setSelected(parcel);
    setSearch('');
    setSearchFocused(false);
  };

  // Geographic drill-down: India → State → City
  const [geoState, setGeoState] = useState(null); // state code or null (India)
  const [geoCity, setGeoCity] = useState(null);   // district code or null
  const [params, setSearchParams] = useSearchParams();

  // Live project alignment shown over the map (from a ?align= deep link).
  const [mapError,setMapError] = useState('');
  const [alignment, setAlignment] = useState(null); // LineString geometry
  const [alignmentInfo, setAlignmentInfo] = useState(null); // {projectId, label, filename}

  // Deep-link support: /map?state=MP&city=BPL drops the camera on that district
  // (used by the Track Application "View on map" link).
  useEffect(() => {
    const st = params.get('state');
    const ct = params.get('city');
    if (st) {
      setGeoState(st);
      setGeoCity(ct && DISTRICTS.some((d) => d.state === st && d.code === ct) ? ct : null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  // ?align=<appId> — open the project's saved alignment: drill to its
  // district and hand the corridor geometry to the map. For the demo
  // project the app may not have been "created" yet (deep link), so
  // we lazily bootstrap it first.
  useEffect(() => {
    const aid = params.get('align');
    if (!aid) return;
    let cancelled = false;
    (USE_MOCK && aid === DEMO_ID
      ? Promise.resolve(ensureDemoProject())
      : getApplication(aid)
    ).then((app) => {
      if (cancelled || !app) return;
      setMapError('');
      setGeoState(app.state);
      setGeoCity(app.districtCode);
      setAlignment(app.alignment?.geometry || null);
      setAlignmentInfo({
        projectId: app.id,
        label: app.projectName,
        filename: app.alignment?.filename || '',
      });
      // For the demo: pre-select a corridor parcel so the "affected person"
      // step always opens at the SAME parcel the officers already saw.
      if (app.id === DEMO_ID) {
        let sp = getDemoSelectedParcel();
        if (!sp) {
          const fc = getParcelsForLocation('MP', 'IND');
          const tagged = fc.features.find((f) => f.properties.projectId === DEMO_ID);
          if (tagged) sp = selectDemoParcel(tagged.properties);
        }
        if (sp && sp.id != null) setSelected(sp);
      }
    }).catch(err => { if (!cancelled) setMapError(err.message); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const closeAlignment = () => {
    setAlignment(null);
    setAlignmentInfo(null);
    const next = new URLSearchParams(params);
    next.delete('align');
    setSearchParams(next);
  };

  // Stable identity — only changes when the location actually moves, not on
  // every hover/popup re-render. Without useMemo the focus object literal
  // would be new each render and the map camera would refit on every update.
  const geoFocus = useMemo(() => {
    if (!geoState) return { level: 'india' };
    if (!geoCity) return { level: 'state', stateCode: geoState };
    return { level: 'city', stateCode: geoState, districtCode: geoCity };
  }, [geoState, geoCity]);

  const cityOptions = geoState ? DISTRICTS.filter((d) => d.state === geoState) : [];

  const basemapOptions = [
    { key: 'light',     label: t('map.basemap.light')    || 'Light' },
    { key: 'detailed',  label: t('map.basemap.detailed') || 'Detailed' },
    { key: 'satellite', label: t('map.basemap.satellite')|| 'Satellite' },
  ];

  const handleSelect = (props) => {
    setSelected(props);
    // Remember the exact parcel the judge clicked so the landowner step
    // (same project, same role switch) reopens at the SAME parcel.
    if (alignmentInfo?.projectId === DEMO_ID || props?.projectId === DEMO_ID) {
      selectDemoParcel(props);
    }
  };

  const handleHover = (props, event) => {
    if (props) {
      setHoveredParcel(props);
      setPopupPos({ x: event.originalEvent.clientX, y: event.originalEvent.clientY });
    } else {
      setHoveredParcel(null);
    }
  };

  return (
    <div className="min-h-[85vh] bg-slate-50">
      {/* Header */}
      {mapError && <p role="alert" className="p-3 text-red-700">{mapError}</p>}
      <PageHeader
        title={t('map.title')}
        subtitle={t('map.subtitle')}
        breadcrumbs={[{ label: t('map.breadcrumb') }]}
        right={
          <div className="flex items-center gap-2 text-xs">
            {[['Clear', t('map.status.clear')], ['Pending', t('map.status.pending')], ['Disputed', t('map.status.disputed')]].map(([s, label]) => (
              <span key={s} className="flex items-center gap-1.5 text-slate-600">
                <span
                  className="w-3 h-3 rounded-sm"
                  style={{ background: s === 'Clear' ? '#16a34a' : s === 'Pending' ? '#f59e0b' : '#dc2626' }}
                />
                {label}
              </span>
            ))}
          </div>
        }
      />

      {/* Search */}
      <div className="px-4 sm:px-6 lg:px-8 py-4">
        <div className="relative">
          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2.5 shadow-sm">
            <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              placeholder={t('map.searchPlaceholder')}
              className="flex-1 text-sm outline-none"
            />
            {search && (
              <button onClick={() => setSearch('')} className="text-slate-400 hover:text-slate-600 text-xs">{t('map.clear')}</button>
            )}
          </div>

          {searchFocused && search && (
            <div className="absolute z-30 mt-1 w-full bg-white rounded-xl shadow-xl border border-slate-200 max-h-80 overflow-y-auto">
              {searchResults.projects.length === 0 && searchResults.parcels.length === 0 ? (
                <div className="px-4 py-6 text-center text-sm text-slate-500">{t('map.noMatches')}</div>
              ) : (
                <div className="p-1.5">
                  {searchResults.projects.length > 0 && (
                    <>
                      <p className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">{t('map.acquisitionProjects')}</p>
                      {searchResults.projects.map((a) => {
                        const st = projectStatus(a.id, cases);
                        return (
                          <Link
                            key={a.id}
                            to={`/track/${a.id}`}
                            onMouseDown={() => setSearchFocused(false)}
                            className="flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-slate-50 transition"
                          >
                            <div>
                              <p className="text-sm font-bold text-slate-800">{a.projectName}</p>
                              <p className="text-[11px] text-slate-400">{a.village}, {a.district} · #{a.id.slice(0, 8).toUpperCase()}</p>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              st.status === 'Acquired' ? 'bg-green/10 text-green'
                                : st.status === 'Under Process' ? 'bg-amber-100 text-amber-700'
                                : 'bg-slate-100 text-slate-600'
                            }`}>{st.status}</span>
                          </Link>
                        );
                      })}
                    </>
                  )}
                  {searchResults.parcels.length > 0 && (
                    <>
                      <p className="px-2 py-1 text-[10px] font-bold uppercase text-slate-400">{t('map.parcels')}</p>
                      {searchResults.parcels.map((p) => (
                        <button
                          key={`${p._state}:${p._city}:${p.khasra}`}
                          onMouseDown={() => jumpToParcel(p)}
                          className="w-full text-left flex items-center justify-between gap-2 px-2 py-2 rounded-lg hover:bg-slate-50 transition"
                        >
                          <div>
                            <p className="text-sm font-bold text-slate-800">{t('map.khasraNo')} {p.khasra}</p>
                            <p className="text-[11px] text-slate-400">{p._cityName}, {p._state} · ULPIN {p.ulpin}</p>
                          </div>
                          {p.projectId && <span className="text-[10px] font-bold text-saffron-dark">🏗️ {t('map.inProject')}</span>}
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* View toggle */}
      <div className="px-4 sm:px-6 lg:px-8 py-4 flex gap-2">
        {['map', 'list'].map((v) => (
          <button
            key={v}
            onClick={() => setView(v)}
            className={`px-4 py-2 rounded-lg text-xs font-semibold capitalize transition-all ${
              view === v ? 'bg-navy text-white shadow-md' : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            {v === 'map' ? t('map.mapView') : t('map.listView')}
          </button>
        ))}
      </div>

      <div className="px-4 sm:px-6 lg:px-8 pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Map / List area */}
          <div className="lg:col-span-2">
            {view === 'map' ? (
              <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-lg h-[70vh] min-h-[500px] relative">
                <ParcelMap
                  onSelect={handleSelect}
                  onHover={handleHover}
                  selectedId={selected.id}
                  height="100%"
                  basemap={basemap}
                  focus={geoFocus}
                  alignment={alignment}
                  alignmentProjectId={alignmentInfo?.projectId || null}
                  alignmentLabel={alignmentInfo?.label || null}
                />
                {/* Alignment banner (project corridor is on screen) */}
                {alignmentInfo && (
                  <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[92%] sm:w-auto sm:max-w-[70%]">
                    <div className="flex items-center gap-3 bg-gradient-to-r from-saffron to-orange-500 text-white rounded-xl shadow-lg px-4 py-2.5">
                      <span className="text-lg shrink-0">🗺️</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate">
                          {t('map.alignment.banner')} · {alignmentInfo.filename || t('map.alignment.filename')}
                        </p>
                        <p className="text-[11px] text-white/85 truncate">{alignmentInfo.label}</p>
                      </div>
                      <Link
                        to={`/track/${alignmentInfo.projectId}`}
                        className="text-xs font-bold bg-white/20 hover:bg-white/30 rounded-lg px-3 py-1.5 shrink-0"
                      >
                        {t('map.alignment.openProject')}
                      </Link>
                      <button
                        onClick={closeAlignment}
                        aria-label={t('map.alignment.close')}
                        className="text-white/80 hover:text-white shrink-0 text-sm font-bold"
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                )}
                {/* Basemap switcher */}
                <div className="absolute top-3 left-3 z-10 flex items-center gap-1 bg-white/95 backdrop-blur rounded-lg shadow-md border border-slate-200 p-1">
                  {basemapOptions.map((o) => (
                    <button
                      key={o.key}
                      onClick={() => setBasemap(o.key)}
                      className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                        basemap === o.key ? 'bg-navy text-white' : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
                {/* Geographic drill-down: India → State → City */}
                <div className="absolute top-3 right-3 z-10 flex flex-wrap items-center gap-1 bg-white/95 backdrop-blur rounded-lg shadow-md border border-slate-200 p-1">
                  <button
                    onClick={() => { setGeoState(null); setGeoCity(null); }}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
                      !geoState ? 'bg-navy text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {t('map.india')}
                  </button>
                  <select
                    value={geoState ?? ''}
                    onChange={(e) => { setGeoState(e.target.value || null); setGeoCity(null); }}
                    className="text-xs font-semibold rounded-md border border-slate-200 bg-white px-2 py-1.5 text-slate-700 focus:outline-none focus:border-navy"
                  >
                    <option value="">{t('map.selectState')}</option>
                    {STATES.map((s) => (
                      <option key={s.code} value={s.code}>{s.name}</option>
                    ))}
                  </select>
                  <select
                    value={geoCity ?? ''}
                    onChange={(e) => setGeoCity(e.target.value || null)}
                    disabled={!geoState}
                    className={`text-xs font-semibold rounded-md border border-slate-200 bg-white px-2 py-1.5 text-slate-700 focus:outline-none focus:border-navy ${!geoState ? 'opacity-50 cursor-not-allowed' : ''}`}
                  >
                    <option value="">{geoState ? t('map.selectCity') : t('map.selectCity') || 'City'}</option>
                    {cityOptions.map((d) => (
                      <option key={d.code} value={d.code}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="card-gov divide-y divide-slate-100">
                {PARCELS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => { setSelected(p); setView('map'); setGeoState('MP'); setGeoCity('BPL'); }}
                    className={`w-full text-left px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 transition ${selected.id === p.id ? 'bg-navy/[0.03]' : ''}`}
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {t('map.khasraNo')} {p.khasra}
                        {p.projectId && <span className="ml-2 text-[10px] font-bold text-saffron">🏗️ {t('map.inProject')}</span>}
                      </div>
                      {/* Owner name omitted from public view — private personal data */}
                      <div className="text-xs text-slate-500">{p.areaAcres} {t('common.unit.acres')} · {p.village || '—'}</div>
                    </div>
                    <span className={statusBadge(p.status)}>{t(`map.status.${p.status.toLowerCase()}`) || p.status}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected parcel detail */}
          <div className="space-y-4">
            <div className="card-gov p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <span className="w-1 h-4 rounded-full bg-saffron"></span>
                  {t('map.parcelDetails')}
                </h2>
                <span className={statusBadge(selected.status)}>{t(`map.status.${selected.status.toLowerCase()}`) || selected.status}</span>
              </div>
              {selected.projectId && (() => {
                const st = projectStatus(selected.projectId, cases);
                return (
                  <div className="mb-4 rounded-lg bg-gradient-to-r from-saffron/15 to-saffron/5 border border-saffron/30 px-3 py-2.5">
                    <p className="text-[11px] font-bold text-saffron-dark">🏗️ {t('map.withinProject')}</p>
                    <p className="text-xs text-slate-700 mt-0.5">{selected.projectName}</p>
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        st.status === 'Acquired' ? 'bg-green/10 text-green'
                          : st.status === 'Under Process' ? 'bg-amber-100 text-amber-700'
                          : 'bg-slate-100 text-slate-600'
                      }`}>{st.status}</span>
                      {st.freeze && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-800 text-white">{t('map.frozen')}</span>
                      )}
                    </div>
                    <Link to={`/track/${selected.projectId}`} className="inline-block mt-1.5 text-xs font-bold text-navy underline hover:text-navy/70">
                      {t('map.viewProject')}
                    </Link>
                  </div>
                );
              })()}
              <dl className="space-y-3 text-sm">
                {/* NOTE: Private landowner details are NOT displayed publicly.
                    Only publicly releasable GIS information is shown here.
                    TODO (Backend): Return only public fields from the API. */}
                {[
                  [t('map.khasraNo'), selected.khasra],
                  [t('map.area'), `${selected.areaAcres} ${t('common.unit.acres')}`],
                  ['ULPIN', selected.ulpin || `29ABCD${String(selected.id).padStart(11, '0')}`],
                  [t('map.village'), selected.village || '—'],
                  [t('map.district'), selected.district ? `${selected.district}, ${selected.state || 'Madhya Pradesh'}` : 'Madhya Pradesh, India'],
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3 border-b border-slate-100 pb-2 last:border-0">
                    <dt className="text-slate-500">{k}</dt>
                    <dd className="font-semibold text-slate-800 text-right">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="card-gov p-5 bg-slate-50 border-slate-200">
              <h3 className="text-sm font-bold text-slate-900 mb-2">{t('map.howTo')}</h3>
              <ul className="space-y-2 text-xs text-slate-600">
                <li>{t('map.howToHover')}</li>
                <li>{t('map.howToClick')}</li>
                <li>{t('map.howToLegend')}</li>
                <li>{t('map.howToBasemap')}</li>
              </ul>
            </div>

            <Link to="/track" className="btn-gov-saffron w-full text-center !text-sm !py-3 inline-flex items-center justify-center gap-2">
              {t('map.trackAcquisition')}
            </Link>
          </div>
        </div>
      </div>

      {/* Hover Popup */}
      {hoveredParcel && (
        <div
          className="fixed z-50 pointer-events-none bg-white rounded-xl shadow-xl border border-slate-200 p-3 w-56"
          style={{ left: popupPos.x + 16, top: popupPos.y - 10 }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-navy">{t('map.khasraNo')} {hoveredParcel.khasra}</span>
            <span className={statusBadge(hoveredParcel.status)}>{t(`map.status.${hoveredParcel.status.toLowerCase()}`) || hoveredParcel.status}</span>
          </div>
          {hoveredParcel.projectId && (
            <p className="mb-1.5 text-[10px] font-bold text-saffron-dark">🏗️ {t('map.inProject')}</p>
          )}
          <div className="space-y-1 text-[11px] text-slate-600">
            {/* NOTE: Private owner details (name, phone, Aadhaar) are NOT shown
                publicly. Only publicly releasable GIS information is displayed. */}
            <div className="flex justify-between"><span>{t('map.area')}</span><span className="font-semibold text-slate-800">{hoveredParcel.areaAcres} {t('common.unit.acres')}</span></div>
            <div className="flex justify-between"><span>ULPIN</span><span className="font-mono text-[10px] text-slate-500">{hoveredParcel.ulpin || `29ABCD${String(hoveredParcel.id).padStart(11, '0')}`}</span></div>
            <div className="flex justify-between"><span>{t('map.village')}</span><span className="font-semibold text-slate-800">{hoveredParcel.village || '—'}</span></div>
            <div className="flex justify-between"><span>{t('map.district')}</span><span className="font-semibold text-slate-800">{hoveredParcel.district ? `${hoveredParcel.district}, ${hoveredParcel.state || 'Madhya Pradesh'}` : 'Madhya Pradesh, India'}</span></div>
          </div>
        </div>
      )}
    </div>
  );
}