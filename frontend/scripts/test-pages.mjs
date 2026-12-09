import assert from 'node:assert/strict';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { createServer } from 'vite';

function storage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key,value) => values.set(key,String(value)),
  };
}
globalThis.sessionStorage = storage();
Object.defineProperty(globalThis,'localStorage',{value:storage(),configurable:true});
const server = await createServer({
  define:{'import.meta.env.VITE_USE_MOCK':'"true"'},
  server:{middlewareMode:true,hmr:false,ws:false,watch:null},logLevel:'error',
});
try {
  const { LanguageProvider } = await server.ssrLoadModule('/src/components/i18n/LanguageProvider.jsx');
  const { ToastProvider } = await server.ssrLoadModule('/src/components/ui/Toast.jsx');
  const { officeUser } = await server.ssrLoadModule('/src/services/workflow.js');
  const { getAllLiveApps } = await server.ssrLoadModule('/src/services/applicationService.js');
  const cases = getAllLiveApps();
  const example = cases.find(app => app.grievances.length);
  assert.ok(example);
  const receipt = example.grievances[0];
  async function render(page, path, url, user = {}) {
    sessionStorage.setItem('user', JSON.stringify(user));
    const {default:Page} = await server.ssrLoadModule('/src/pages/' + page + '.jsx');
    const routes = h(Routes,null,h(Route,{path,element:h(Page)}));
    return renderToStaticMarkup(h(MemoryRouter,{initialEntries:[url]},
      h(LanguageProvider,null,h(ToastProvider,null,routes))));
  }
  const dashboards = {lrb:'LRB',pia:'PIA',lao:'LAO',district:'District',rr:'RR',state:'State',central:'Central',policy:'Policy'};
  const jobs = Object.entries(dashboards).map(([role,name]) => [role,'dashboards/' + name + 'Dashboard','/dashboard/'+role]);
  jobs.push(
    ['lao','Office/FieldWorks','/field'], ['lrb','Citizen/ApplyAcquisition','/apply'],
    ['policy','Officer/CaseDetail','/officer/cases/:id'], ['public','ReportsPage','/reports'],
    ['public','Citizen/TrackApplication','/track/:id'], ['public','CompensationPage','/track/:id/compensation'],
    ['public','GrievancePage','/grievances/:id'], ['public','Home/Home','/'], ['public','Auth/Login','/login'],
    ['public','NotificationsPage','/notifications'], ['public','Citizen/TrackList','/track'],
    ['public','Auth/Register','/register'], ['central','Admin/AdminDashboard','/admin'], ['lao','EarlyWarning','/early-warning'],
  );
  for (const [role,page,route] of jobs) {
    const path = page === 'GrievancePage' ? '/grievances/:appId' : route;
    const user = role === 'public' ? {} : officeUser(role,example.state,example.district);
    const html = await render(page,path,route.replace(':id',example.id),user);
    assert.ok(html.length > 180,'Incomplete render of '+page);
    assert.doesNotMatch(html,/work\.[a-z]+\b/,page);
  }
  const url = '/grievances/' + example.id;
  const publicInbox = await render('GrievancePage','/grievances/:appId',url);
  assert.ok(!publicInbox.includes(receipt.id),'Public inbox listed someone else’s receipt');
  const ownReceipt = await render('GrievancePage','/grievances/:appId',url+'?receipt='+encodeURIComponent(receipt.id));
  assert.ok(ownReceipt.includes(receipt.subject),'Receipt lookup did not open the matching grievance');
  const search = await render('Citizen/TrackList','/track','/track?q='+encodeURIComponent(receipt.id));
  assert.ok(search.includes(url+'?receipt='+encodeURIComponent(receipt.id)));
  const outside = await render('Officer/CaseDetail','/officer/cases/:id','/officer/cases/'+example.id,
    officeUser('district','other state',example.district));
  assert.ok(!outside.includes(example.projectName),'Case detail displayed an out-of-scope record');
  console.log('PASS: '+jobs.length+' stakeholder and public page renders, direct case scope and grievance receipt navigation.');
} finally {
  await server.close();
}
