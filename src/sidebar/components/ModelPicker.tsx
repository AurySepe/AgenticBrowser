import { useEffect, useMemo, useRef, useState } from 'react';
import type { OpenCodeModelOption } from '../../../electron/types';

interface ModelPickerProps {
  models: OpenCodeModelOption[];
  selectedModelKey: string;
  disabled: boolean;
  onSelectModel: (key: string) => void;
}

export function ModelPicker({
  models,
  selectedModelKey,
  disabled,
  onSelectModel,
}: ModelPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredProviderId, setHoveredProviderId] = useState<string | null>(null);
  const [hoveredFamily, setHoveredFamily] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const groupedModels = useMemo(() => {
    const groups = new Map<
      string,
      { providerID: string; providerName: string; items: OpenCodeModelOption[] }
    >();
    for (const m of models) {
      let group = groups.get(m.providerID);
      if (!group) {
        group = { providerID: m.providerID, providerName: m.providerName, items: [] };
        groups.set(m.providerID, group);
      }
      group.items.push(m);
    }
    return Array.from(groups.values());
  }, [models]);

  const selectedModel = useMemo(
    () => models.find((m) => `${m.providerID}::${m.modelID}` === selectedModelKey),
    [models, selectedModelKey],
  );

  const activeGroup = useMemo(() => {
    const targetId = hoveredProviderId ?? selectedModel?.providerID ?? null;
    return groupedModels.find((g) => g.providerID === targetId) ?? null;
  }, [groupedModels, hoveredProviderId, selectedModel]);

  const familyGroups = useMemo(() => {
    if (!activeGroup) return [];
    const families = new Map<string, OpenCodeModelOption[]>();
    for (const m of activeGroup.items) {
      const fam = m.family || 'Other';
      const list = families.get(fam) ?? [];
      list.push(m);
      families.set(fam, list);
    }
    const entries = Array.from(families.entries()).map(([family, items]) => ({
      family,
      items,
    }));
    const hasOfficialFamilies = activeGroup.items.some((m) => Boolean(m.family));
    return hasOfficialFamilies && entries.length > 1 ? entries : [];
  }, [activeGroup]);

  const activeFamilyGroup = useMemo(() => {
    if (familyGroups.length === 0) return null;
    const target = hoveredFamily ?? (activeGroup?.providerID === selectedModel?.providerID ? selectedModel?.family : null) ?? null;
    return familyGroups.find((f) => f.family === target) ?? null;
  }, [activeGroup, familyGroups, hoveredFamily, selectedModel]);

  const visibleModels = useMemo(() => {
    const base = familyGroups.length > 0 ? (activeFamilyGroup?.items ?? []) : (activeGroup?.items ?? []);
    const q = searchQuery.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (m) => m.modelName.toLowerCase().includes(q) || m.modelID.toLowerCase().includes(q),
    );
  }, [activeFamilyGroup, activeGroup, familyGroups.length, searchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutsideClick);
    return () => window.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  return (
    <div className="model-picker" ref={containerRef}>
      <button
        type="button"
        className="model-trigger"
        disabled={disabled || models.length === 0}
        onClick={() => {
          setIsOpen((prev) => {
            if (!prev) {
              setHoveredProviderId(selectedModel?.providerID ?? null);
              setHoveredFamily(selectedModel?.family ?? null);
              setSearchQuery('');
            }
            return !prev;
          });
        }}
        title="Select model"
      >
        <span className="model-trigger-label">
          {selectedModel ? selectedModel.modelName : 'No model'}
        </span>
        <span className="model-trigger-caret">▾</span>
      </button>

      {isOpen && (
        <div className="model-popover">
          <div className="model-provider-list">
            <div className="model-menu-title">Provider</div>
            {groupedModels.map((group) => {
              const isActive = activeGroup?.providerID === group.providerID;
              return (
                <button
                  key={group.providerID}
                  type="button"
                  className={`model-provider-btn ${isActive ? 'active' : ''}`}
                  onMouseEnter={() => {
                    setHoveredProviderId(group.providerID);
                    setHoveredFamily(null);
                    setSearchQuery('');
                  }}
                  onClick={() => {
                    setHoveredProviderId(group.providerID);
                    setHoveredFamily(null);
                    setSearchQuery('');
                  }}
                >
                  <span className="model-provider-name">{group.providerName}</span>
                  <span className="model-provider-meta">
                    <span className="model-count">{group.items.length}</span>
                    <span>▸</span>
                  </span>
                </button>
              );
            })}
          </div>

          {activeGroup && familyGroups.length > 0 && (
            <div className="model-family-list">
              <div className="model-menu-title">Family</div>
              <div className="model-submenu-list">
                {familyGroups.map((fg) => {
                  const isActive = activeFamilyGroup?.family === fg.family;
                  return (
                    <button
                      key={fg.family}
                      type="button"
                      className={`model-provider-btn ${isActive ? 'active' : ''}`}
                      onMouseEnter={() => {
                        setHoveredFamily(fg.family);
                        setSearchQuery('');
                      }}
                      onClick={() => {
                        setHoveredFamily(fg.family);
                        setSearchQuery('');
                      }}
                    >
                      <span className="model-provider-name">{fg.family}</span>
                      <span className="model-provider-meta">
                        <span className="model-count">{fg.items.length}</span>
                        <span>▸</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeGroup && (familyGroups.length === 0 || activeFamilyGroup) && (
            <div className="model-submenu">
              <div className="model-menu-title">
                {activeFamilyGroup ? activeFamilyGroup.family : activeGroup.providerName}
              </div>
              {visibleModels.length > 6 || searchQuery ? (
                <input
                  type="text"
                  className="model-search-input"
                  placeholder="Filter models..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              ) : null}
              <div className="model-submenu-list">
                {visibleModels.map((m) => {
                  const key = `${m.providerID}::${m.modelID}`;
                  const isSelected = key === selectedModelKey;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`model-option-btn ${isSelected ? 'selected' : ''}`}
                      onClick={() => {
                        onSelectModel(key);
                        setIsOpen(false);
                      }}
                    >
                      <span className="model-option-name">{m.modelName}</span>
                      {isSelected && <span className="model-check">✓</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
