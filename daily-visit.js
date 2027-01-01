(function (root) {
  'use strict';
  const storageKey = 'mebyazilim-daily-visit-v1';
  function istanbulDay(now) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(now);
    const part = type => parts.find(item => item.type === type).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  }
  function prepare(storage, now, createId) {
    try {
      const day = istanbulDay(now);
      let entry;
      try { entry = JSON.parse(storage.getItem(storageKey) || 'null'); } catch { entry = null; }
      if (!entry || entry.day !== day || typeof entry.id !== 'string') {
        const id = createId();
        if (!id) return null;
        entry = { day, id, counted: false };
        storage.setItem(storageKey, JSON.stringify(entry));
      }
      return {
        id: entry.id,
        counted: entry.counted === true,
        markCounted() {
          const current = JSON.parse(storage.getItem(storageKey) || 'null');
          if (current && current.day === day && current.id === entry.id) {
            current.counted = true;
            storage.setItem(storageKey, JSON.stringify(current));
          }
        }
      };
    } catch { return null; }
  }
  const api = { prepare };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.dailyVisit = api;
})(globalThis);
