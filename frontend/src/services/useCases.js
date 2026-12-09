import { createContext, useContext, useMemo, useSyncExternalStore } from 'react';
import { getAllLiveApps, subscribeCases } from './applicationService';
import { canViewCase, currentUser } from './workflow';

export const RemoteCasesContext = createContext(null);

export function useCases(scoped = true) {
  const remoteCases = useContext(RemoteCasesContext);
  const localCases = useSyncExternalStore(subscribeCases, getAllLiveApps, getAllLiveApps);
  const user = currentUser();
  const apps = remoteCases || localCases;
  const {role,id,state,district,org} = user;
  return useMemo(() => scoped ? apps.filter(a => canViewCase({role,id,state,district,org}, a)) : apps, [apps,scoped,role,id,state,district,org]);
}
