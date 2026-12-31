import React, { useMemo, useState } from 'react';
import { BookOpen, Globe2, History, Sparkles } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';
import type { SaintProfile } from '../../types/heritage';
import type { HeritageSubTab } from '../../services/app-router';
import { HeritageLibraryView } from './HeritageLibraryView';
import { HeritageSaintsView } from './HeritageSaintsView';
import { HeritageSuperiorsView } from './HeritageSuperiorsView';
import { HeritageProvincesView } from './HeritageProvincesView';

interface HeritageWorkspaceProps {
  onSelectSaint: (saint: SaintProfile) => void;
  onJumpToFeastDate?: (month: number, day: number) => void;
  onOpenSaintInMissal?: (saint?: SaintProfile | null) => void;
  forcedSubTab?: HeritageSubTab;
  forcedSubTabNonce?: number;
  selectedSaintSlug?: string | null;
  onSelectSaintSlug?: (saint: SaintProfile) => void;
  onSubTabChange?: (subTab: HeritageSubTab) => void;
}

export function HeritageWorkspace({
  onSelectSaint,
  onJumpToFeastDate,
  onOpenSaintInMissal,
  forcedSubTab,
  forcedSubTabNonce,
  selectedSaintSlug,
  onSelectSaintSlug,
  onSubTabChange,
}: HeritageWorkspaceProps) {
  const { cms, t } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const tabs = useMemo(() => {
    const items: {
      id: HeritageSubTab;
      label: string;
      mobileLabel: string;
      icon: React.ReactNode;
      visible: boolean;
    }[] = [
      {
        id: 'LIBRARY',
        label: t('subLibrary', lang),
        mobileLabel: uiLabel(lang, 'heritageTabLibraryShort'),
        icon: <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
        visible: cms.moduleVisibility.heritageLibrary,
      },
      {
        id: 'SAINTS',
        label: `${t('subSaints', lang).replace(/^\d+\s*/, '')} (${cms.saints.length})`,
        mobileLabel: `${uiLabel(lang, 'heritageTabSaintsShort')} (${cms.saints.length})`,
        icon: <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
        visible: cms.moduleVisibility.heritageSaints,
      },
      {
        id: 'SUPERIORS',
        label: t('subSuperiors', lang),
        mobileLabel: uiLabel(lang, 'heritageTabSuperiorsShort'),
        icon: <History className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
        visible: cms.moduleVisibility.heritageSuperiors,
      },
      {
        id: 'PROVINCES',
        label: t('subProvinces', lang),
        mobileLabel: uiLabel(lang, 'heritageTabProvincesShort'),
        icon: <Globe2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />,
        visible: cms.moduleVisibility.heritageProvinces,
      },
    ];
    return items.filter((item) => item.visible);
  }, [cms.moduleVisibility, cms.saints.length, lang, t]);

  const [activeTab, setActiveTab] = useState<HeritageSubTab>(forcedSubTab ?? 'SAINTS');

  React.useEffect(() => {
    if (forcedSubTab && forcedSubTabNonce !== undefined) {
      setActiveTab(forcedSubTab);
    }
  }, [forcedSubTab, forcedSubTabNonce]);

  const effectiveTab = tabs.some((tab) => tab.id === activeTab)
    ? activeTab
    : tabs[0]?.id ?? 'SAINTS';

  const handleTabClick = (tabId: HeritageSubTab) => {
    setActiveTab(tabId);
    onSubTabChange?.(tabId);
  };

  return (
    <div className="space-y-4 sm:space-y-6 pb-10">
      <div
        data-testid="heritage-subtab-bar"
        className="flex flex-nowrap items-center gap-1.5 sm:gap-2 overflow-x-auto scrollbar-none pb-2.5 sm:pb-3 border-b snap-x"
        style={{ borderColor: 'var(--v-border)' }}
        role="tablist"
        aria-label={t('navHeritage', lang)}
      >
        {tabs.map((tab) => {
          const active = effectiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabClick(tab.id)}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 snap-start transition-colors min-h-[40px] sm:min-h-[44px]"
              style={{
                backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              {tab.icon}
              <span className="sm:hidden">{tab.mobileLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {effectiveTab === 'LIBRARY' && <HeritageLibraryView />}
      {effectiveTab === 'SAINTS' && (
        <HeritageSaintsView
          onSelectSaint={onSelectSaint}
          onJumpToFeastDate={onJumpToFeastDate}
          onOpenSaintInMissal={onOpenSaintInMissal}
          selectedSaintSlug={selectedSaintSlug}
          focusNonce={forcedSubTabNonce}
          onSelectSaintSlug={onSelectSaintSlug}
        />
      )}
      {effectiveTab === 'SUPERIORS' && <HeritageSuperiorsView />}
      {effectiveTab === 'PROVINCES' && <HeritageProvincesView />}
    </div>
  );
}
