import { useCallback, useEffect, useState } from 'react';
import type { NavTab } from '../types';

const VALID_TABS: NavTab[] = [
  'dashboard',
  'editor',
  'teleprompter',
  'storyboard',
  'library',
  'generator',
  'shooting',
  'rehearsal',
  'scripts',
  'settings',
];

export interface RouteState {
  tab: NavTab;
  scriptId?: string;
}

function parseHash(): RouteState {
  const raw = window.location.hash.replace(/^#\/?/, '');
  if (!raw) return { tab: 'dashboard' };
  const [tabPart, idPart] = raw.split('/');
  const tab = VALID_TABS.includes(tabPart as NavTab) ? (tabPart as NavTab) : 'dashboard';
  return {
    tab,
    scriptId: idPart ? decodeURIComponent(idPart) : undefined,
  };
}

export function useHashRoute() {
  const [route, setRoute] = useState<RouteState>(() => parseHash());

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((tab: NavTab, scriptId?: string) => {
    const target = scriptId ? `#/${tab}/${encodeURIComponent(scriptId)}` : `#/${tab}`;
    if (window.location.hash !== target) {
      window.location.hash = target;
    } else {
      setRoute({ tab, scriptId });
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  return { route, navigate };
}
