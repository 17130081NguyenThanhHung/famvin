import React, { useMemo, useState } from 'react';
import { FileText, Search, Users } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { localizeSuperiorName, pickLocalized, uiLabel } from '../../lib/i18n';

export function HeritageSuperiorsView() {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const sorted = useMemo(
    () => [...cms.superiors].sort((a, b) => a.orderNumber - b.orderNumber),
    [cms.superiors]
  );

  const [selectedId, setSelectedId] = useState<string>(sorted[0]?.id ?? '');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((sup) => {
      const loc = pickLocalized(sup.translations, lang);
      if (!loc) return false;
      return (
        localizeSuperiorName(loc.fullName, lang).toLowerCase().includes(q) ||
        loc.fullName.toLowerCase().includes(q) ||
        loc.summaryBio.toLowerCase().includes(q) ||
        String(sup.termStartYear).includes(q) ||
        String(sup.orderNumber).includes(q)
      );
    });
  }, [sorted, query, lang]);

  const selected =
    sorted.find((s) => s.id === selectedId) ?? filtered[0] ?? sorted[0] ?? null;

  const selectedLoc = selected ? pickLocalized(selected.translations, lang) ?? null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--v-accent)' }}
          >
            {uiLabel(lang, 'supEyebrow')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold mt-1">
            {uiLabel(lang, 'supHeading', { n: sorted.length })}
          </h2>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--v-text-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={uiLabel(lang, 'supSearchPlaceholder')}
            aria-label={uiLabel(lang, 'supSearchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Chronological Timeline Selector */}
        <div
          className="lg:col-span-5 rounded-2xl border max-h-[620px] overflow-y-auto divide-y"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          {filtered.map((sup) => {
            const loc = pickLocalized(sup.translations, lang);
            if (!loc) return null;
            const active = selected?.id === sup.id;
            return (
              <button
                key={sup.id}
                type="button"
                onClick={() => setSelectedId(sup.id)}
                className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 transition-colors min-h-[56px]"
                style={{
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                }}
              >
                <div className="flex items-baseline gap-3 min-w-0">
                  <span
                    className="text-xs font-semibold tabular-nums shrink-0 w-7"
                    style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                  >
                    #{String(sup.orderNumber).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <div
                      className="text-sm font-semibold truncate"
                      style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
                    >
                      {localizeSuperiorName(loc.fullName, lang)}
                    </div>
                    <div className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                      {sup.termStartYear} – {sup.termEndYear ?? uiLabel(lang, 'supPresent')} ·{' '}
                      {sup.nationalityCode}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Detailed Profile Panel */}
        {selected && selectedLoc && (
          <article
            className="lg:col-span-7 rounded-2xl border p-6 sm:p-8 space-y-6"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <header className="pb-4 border-b space-y-2" style={{ borderColor: 'var(--v-border)' }}>
              <div
                className="text-xs font-semibold uppercase tracking-widest tabular-nums"
                style={{ color: 'var(--v-accent)' }}
              >
                {uiLabel(lang, 'supOrderTitle', { n: selected.orderNumber })}{' '}
                {selected.termStartYear} – {selected.termEndYear ?? uiLabel(lang, 'supPresent')}
              </div>
              <h3 className="text-2xl sm:text-3xl font-semibold">
                {localizeSuperiorName(selectedLoc.fullName, lang)}
              </h3>
              <p className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'supNationality')} {selected.nationalityCode}
                {selected.birthYear ? ` · ${uiLabel(lang, 'supBorn')} ${selected.birthYear}` : ''}
                {selected.deathYear ? ` · ${uiLabel(lang, 'supDied')} ${selected.deathYear}` : ''}
              </p>
            </header>

            <div className="space-y-2">
              <h4
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-rubric)' }}
              >
                {uiLabel(lang, 'supBioHeading')}
              </h4>
              <p className="font-reader leading-relaxed">{selectedLoc.summaryBio}</p>
            </div>

            {selected.generalAssemblies.length > 0 && (
              <div className="space-y-2.5">
                <h4
                  className="text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{uiLabel(lang, 'supAssembliesHeading')}</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {selected.generalAssemblies.map((ga, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg border px-3.5 py-2.5 text-sm"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      <div className="font-semibold">
                        {uiLabel(lang, 'supAssemblyItem', { n: ga.number })} ({ga.year})
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                        {ga.location}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedLoc.pastoralLetters.length > 0 && (
              <div className="space-y-2.5">
                <h4
                  className="text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{uiLabel(lang, 'supLettersHeading')}</span>
                </h4>
                <div className="space-y-3">
                  {selectedLoc.pastoralLetters.map((letter, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      <div className="text-sm font-semibold">
                        {letter.title} <span className="tabular-nums opacity-75">({letter.year})</span>
                      </div>
                      <p className="text-sm leading-relaxed italic" style={{ color: 'var(--v-text-muted)' }}>
                        “{letter.excerpt}”
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </article>
        )}
      </div>
    </div>
  );
}
