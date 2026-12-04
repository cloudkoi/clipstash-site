globalThis.ClipStashCore = {
  normalizeLanguage(value) {
    return typeof value === 'string' && /^en(?:[-_]|$)/i.test(value) ? 'en' : 'zh-CN';
  },

  resolveInitialLanguage(requested, stored) {
    return this.normalizeLanguage(requested || stored);
  },

  parseClipQuery(value) {
    const query = String(value || '').trim();
    const mention = query.match(/^@([^\s]+)(?:\s+([\s\S]*))?$/);
    if (!mention) return { term: query, source: '' };
    const source = mention[1].toLocaleLowerCase();
    const aliases = { safari: 'safari', notes: 'notes', '备忘录': 'notes', finder: 'finder' };
    return { term: (mention[2] || '').trim(), source: aliases[source] || source };
  },

  filterClips(clips, query) {
    const { term, source } = globalThis.ClipStashCore.parseClipQuery(query);
    const normalizedTerm = term.toLocaleLowerCase();
    return clips.filter((clip) => {
      if (source) {
        const clipSource = String(clip.sourceKey || clip.source || '').toLocaleLowerCase();
        const aliases = { safari: 'safari', notes: 'notes', '备忘录': 'notes', finder: 'finder' };
        if ((aliases[clipSource] || clipSource) !== source) return false;
      }
      if (!normalizedTerm) return true;
      return [clip.title, clip.source, clip.text, ...(clip.tags || [])]
        .join(' ')
        .toLocaleLowerCase()
        .includes(normalizedTerm);
    });
  },
};
