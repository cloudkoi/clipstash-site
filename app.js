(() => {
  const translations = globalThis.ClipStashContent?.translations;
  const core = globalThis.ClipStashCore;
  if (!translations || !core) return;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const search = document.getElementById('clip-search');
  const cards = [...document.querySelectorAll('[data-clip]')];
  const empty = document.getElementById('demo-empty');
  const suggestions = document.getElementById('source-suggestions');
  const suggestionOptions = [...document.querySelectorAll('#source-suggestions [role="option"]')];
  const toast = document.getElementById('copy-toast');
  const languageButtons = [...document.querySelectorAll('[data-lang]')];
  let language = 'zh-CN';
  let toastTimer = 0;
  let demoTimers = [];
  let activeSuggestion = 0;

  const sourceLabel = (source) => {
    const keys = { safari: 'hero.sourceSafari', notes: 'hero.sourceNotes', finder: 'hero.sourceFinder' };
    return translations[language][keys[source]] || source;
  };

  const initialLanguage = () => {
    const requested = new URLSearchParams(window.location.search).get('lang');
    let stored = '';
    try { stored = window.localStorage.getItem('clipstash-language') || ''; } catch {}
    return core.resolveInitialLanguage(requested, stored);
  };

  const applyLanguage = (nextLanguage, updateUrl = true) => {
    language = core.normalizeLanguage(nextLanguage);
    const dictionary = translations[language];
    document.documentElement.lang = language;
    document.title = dictionary['meta.title'];
    document.querySelector('meta[name="description"]').setAttribute('content', dictionary['meta.description']);
    document.querySelector('meta[property="og:title"]').setAttribute('content', dictionary['meta.title']);
    document.querySelector('meta[property="og:description"]').setAttribute('content', dictionary['meta.description']);
    document.querySelectorAll('[data-i18n]').forEach((element) => {
      const value = dictionary[element.dataset.i18n];
      if (value) element.textContent = value;
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      const value = dictionary[element.dataset.i18nPlaceholder];
      if (value) element.setAttribute('placeholder', value);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
      const value = dictionary[element.dataset.i18nAria];
      if (value) element.setAttribute('aria-label', value);
    });
    languageButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.lang === language));
    });
    document.querySelector('.nav-toggle').setAttribute('aria-label', dictionary['nav.menu']);
    document.querySelector('.brand').setAttribute('aria-label', dictionary['meta.title']);
    const parsed = core.parseClipQuery(search.value);
    if (['safari', 'notes', 'finder'].includes(parsed.source)) {
      search.value = `@${sourceLabel(parsed.source)}${parsed.term ? ` ${parsed.term}` : ' '}`;
    }
    if (updateUrl) {
      const url = new URL(window.location.href);
      url.searchParams.set('lang', language);
      window.history.replaceState(null, '', url);
    }
    try { window.localStorage.setItem('clipstash-language', language); } catch {}
    applyFilter();
    refreshMenuDemo();
    refreshBatchDemo();
  };

  const getClips = () => cards.map((element) => ({
    element,
    title: element.querySelector('.clip-title').textContent.trim(),
    source: element.querySelector('.clip-source').textContent.trim(),
    sourceKey: element.dataset.source,
    tags: [...element.querySelectorAll('.tag')].map((tag) => tag.textContent.trim()),
    text: element.textContent.trim(),
  }));

  const hideSuggestions = () => {
    suggestions.hidden = true;
    search.setAttribute('aria-expanded', 'false');
    search.removeAttribute('aria-activedescendant');
    suggestionOptions.forEach((option) => {
      option.classList.remove('is-active');
      option.setAttribute('aria-selected', 'false');
    });
  };

  const updateSuggestions = () => {
    const mention = search.value.match(/^@([^\s]*)$/);
    if (!mention) {
      hideSuggestions();
      return;
    }
    const query = mention[1].toLocaleLowerCase();
    const visible = suggestionOptions.filter((option) => {
      const label = option.textContent.trim().toLocaleLowerCase();
      return !query || label.includes(query) || option.dataset.source.includes(query);
    });
    suggestionOptions.forEach((option) => { option.hidden = !visible.includes(option); });
    suggestions.hidden = visible.length === 0;
    activeSuggestion = 0;
    visible.forEach((option, index) => {
      const active = index === activeSuggestion;
      option.classList.toggle('is-active', active);
      option.setAttribute('aria-selected', String(active));
      if (active) search.setAttribute('aria-activedescendant', option.id);
    });
    search.setAttribute('aria-expanded', String(!suggestions.hidden));
    if (!visible.length) search.removeAttribute('aria-activedescendant');
  };

  const selectSuggestion = (option) => {
    search.value = `@${sourceLabel(option.dataset.source)} `;
    applyFilter();
    search.focus();
    search.setSelectionRange(search.value.length, search.value.length);
  };

  const applyFilter = () => {
    if (!search) return;
    const filtered = core.filterClips(getClips(), search.value);
    const visible = new Set(filtered.map((clip) => clip.element));
    cards.forEach((card) => card.classList.toggle('is-filtered-out', !visible.has(card)));
    empty.hidden = filtered.length > 0;
    updateSuggestions();
  };

  const showToast = (key) => {
    toast.dataset.i18n = key;
    toast.textContent = translations[language][key];
    window.clearTimeout(toastTimer);
    toast.classList.add('is-visible');
    toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2200);
  };

  const writeClipboard = async (text) => {
    if (window.navigator.clipboard?.writeText) {
      await window.navigator.clipboard.writeText(text);
      return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand('copy');
    textarea.remove();
    if (!copied) throw new Error('Clipboard write failed');
  };

  const setMessage = (element, key) => {
    element.dataset.i18n = key;
    element.textContent = translations[language][key];
  };

  const setupMenuWorkflow = () => {
    const demo = document.getElementById('menu-workflow');
    const rows = [...demo.querySelectorAll('[data-menu-kind]')];
    const inspector = document.getElementById('menu-inspector');
    const editor = document.getElementById('menu-editor');
    const preview = document.getElementById('menu-preview');
    const draft = document.getElementById('edit-body');
    const feedback = document.getElementById('menu-feedback');
    const discard = document.getElementById('edit-discard');
    const save = document.getElementById('edit-save');
    const copy = document.getElementById('edit-copy');
    const duplicate = document.getElementById('edit-duplicate');
    const saved = { text: null, url: null, rich: null };
    let kind = 'text';
    let rich = true;
    let initialDraft = '';
    const value = () => saved[kind] ?? translations[language][`menu.${kind}`];
    const clearFeedback = () => {
      delete feedback.dataset.i18n;
      feedback.textContent = '';
    };
    const validate = () => {
      const invalid = !draft.value.trim() || new TextEncoder().encode(draft.value).length > 65536;
      save.disabled = invalid;
      copy.disabled = invalid;
      duplicate.disabled = invalid;
      document.getElementById('edit-validation').hidden = !invalid;
      draft.setAttribute('aria-invalid', String(invalid));
    };
    const render = () => {
      rows.forEach(row => row.setAttribute('aria-pressed', String(row.dataset.menuKind === kind)));
      preview.textContent = value();
      setMessage(document.querySelector('#menu-item-rich small'), rich ? 'replica.filterRich' : 'replica.filterText');
      preview.classList.toggle('is-rich', kind === 'rich' && rich);
      const typeKey = kind === 'rich' && rich ? 'replica.filterRich' : 'replica.filterText';
      document.getElementById('menu-kind').textContent = kind === 'url' ? 'URL' : translations[language][typeKey];
      document.getElementById('edit-rich-note').hidden = !(kind === 'rich' && rich);
      duplicate.hidden = !(kind === 'rich' && rich);
    };
    const close = () => {
      editor.hidden = true;
      inspector.hidden = false;
      discard.hidden = true;
      rows.forEach(row => { row.disabled = false; });
      document.getElementById('menu-reset').disabled = false;
      render();
      document.getElementById('menu-edit').focus({ preventScroll: true });
    };
    rows.forEach(row => {
      const select = () => {
        if (!editor.hidden) return;
        kind = row.dataset.menuKind;
        clearFeedback();
        render();
      };
      row.addEventListener('click', select);
      row.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') select(); });
    });
    document.getElementById('menu-copy').addEventListener('click', async () => {
      try {
        await writeClipboard(value());
        setMessage(feedback, 'hero.copied');
      } catch { setMessage(feedback, 'hero.copyFailed'); }
    });
    document.getElementById('menu-edit').addEventListener('click', () => {
      initialDraft = value();
      draft.value = initialDraft;
      inspector.hidden = true;
      editor.hidden = false;
      rows.forEach(row => { row.disabled = true; });
      document.getElementById('menu-reset').disabled = true;
      clearFeedback();
      validate();
      render();
      draft.focus({ preventScroll: true });
    });
    draft.addEventListener('input', validate);
    save.addEventListener('click', () => {
      saved[kind] = draft.value;
      if (kind === 'rich') rich = false;
      close();
      setMessage(feedback, 'edit.saved');
    });
    duplicate.addEventListener('click', () => {
      document.getElementById('edit-copy-result').textContent = draft.value;
      document.getElementById('edit-copy-container').hidden = false;
      close();
      setMessage(feedback, 'edit.duplicated');
    });
    copy.addEventListener('click', async () => {
      try {
        await writeClipboard(draft.value);
        setMessage(feedback, 'edit.copied');
      } catch { setMessage(feedback, 'hero.copyFailed'); }
    });
    const cancel = () => {
      if (draft.value === initialDraft) close();
      else {
        discard.hidden = false;
        document.getElementById('edit-keep').focus({ preventScroll: true });
      }
    };
    document.getElementById('edit-cancel').addEventListener('click', cancel);
    document.getElementById('edit-keep').addEventListener('click', () => {
      discard.hidden = true;
      draft.focus({ preventScroll: true });
    });
    document.getElementById('edit-discard-confirm').addEventListener('click', close);
    editor.addEventListener('keydown', event => {
      if (event.isComposing) return;
      if (event.key === 'Escape') { event.preventDefault(); cancel(); }
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey) && !save.disabled) {
        event.preventDefault();
        save.click();
      }
    });
    document.getElementById('menu-reset').addEventListener('click', () => {
      Object.keys(saved).forEach(key => { saved[key] = null; });
      kind = 'text';
      rich = true;
      document.getElementById('edit-copy-container').hidden = true;
      clearFeedback();
      render();
    });
    render();
    return render;
  };

  const setupBatchWorkflow = () => {
    const choices = [...document.querySelectorAll('[name="batch-item"]')];
    const modes = [...document.querySelectorAll('[name="batch-mode"]')];
    const output = document.getElementById('batch-output');
    const copy = document.getElementById('batch-copy');
    const start = document.getElementById('queue-start');
    const next = document.getElementById('queue-next');
    const stop = document.getElementById('queue-stop');
    const status = document.getElementById('queue-status');
    const feedback = document.getElementById('batch-feedback');
    const slots = [document.getElementById('queue-slot-0'), document.getElementById('queue-slot-1')];
    let queue = [];
    let position = 0;
    let active = false;
    let statusKey = 'batch.ready';
    const selected = () => choices.filter(choice => choice.checked);
    const text = choice => translations[language][choice.value === 'url' ? 'menu.url' : `batch.${choice.value}`];
    const render = () => {
      const selection = selected();
      output.value = selection.map(text).join('\n');
      copy.disabled = !selection.length;
      const hasRich = selection.some(choice => choice.value === 'rich');
      start.disabled = active || !selection.length || hasRich;
      document.getElementById('queue-rich-note').hidden = !hasRich;
      choices.forEach(choice => { choice.disabled = active; });
      next.disabled = !active;
      stop.disabled = !active;
      status.hidden = !active && hasRich;
      status.textContent = active
        ? translations[language]['batch.remaining'].replace('{count}', queue.length - position)
        : translations[language][statusKey];
      const merge = modes.find(mode => mode.checked).value === 'merge';
      document.getElementById('batch-merge-panel').hidden = !merge;
      document.getElementById('batch-queue-panel').hidden = merge;
    };
    const clearFeedback = () => {
      delete feedback.dataset.i18n;
      feedback.textContent = '';
    };
    choices.forEach(choice => choice.addEventListener('change', () => {
      statusKey = 'batch.ready';
      slots.forEach(slot => { slot.value = ''; });
      clearFeedback();
      render();
    }));
    modes.forEach(mode => mode.addEventListener('change', () => {
      active = false;
      statusKey = 'batch.ready';
      slots.forEach(slot => { slot.value = ''; });
      clearFeedback();
      render();
    }));
    copy.addEventListener('click', async () => {
      try {
        await writeClipboard(output.value);
        setMessage(feedback, 'batch.copied');
      } catch { setMessage(feedback, 'batch.failed'); }
    });
    start.addEventListener('click', () => {
      queue = selected().map(text);
      position = 0;
      active = true;
      slots.forEach(slot => { slot.value = ''; });
      render();
      next.focus({ preventScroll: true });
    });
    next.addEventListener('click', () => {
      slots[position].value = queue[position];
      position++;
      active = position < queue.length;
      statusKey = 'batch.done';
      render();
      if (!active) start.focus({ preventScroll: true });
    });
    stop.addEventListener('click', () => {
      active = false;
      statusKey = 'batch.stopped';
      render();
      start.focus({ preventScroll: true });
    });
    render();
    return render;
  };

  const setupImageExample = () => {
    const example = document.querySelector('.image-example');
    const original = example.querySelector('#image-original');
    const transcript = example.querySelector('#image-result');
    const feedback = example.querySelector('.image-feedback');
    example.addEventListener('change', event => {
      const showText = event.target.value === 'text';
      original.hidden = showText;
      transcript.hidden = !showText;
      delete feedback.dataset.i18n;
      feedback.textContent = '';
    });
    example.querySelector('.image-copy').addEventListener('click', async () => {
      let message = 'image.copied';
      try {
        await writeClipboard(transcript.querySelector('[data-i18n="image.room"]').textContent);
      } catch {
        message = 'image.failed';
      }
      feedback.dataset.i18n = message;
      feedback.textContent = translations[language][message];
    });
  };

  const stopDemo = () => {
    demoTimers.forEach((timer) => window.clearTimeout(timer));
    demoTimers = [];
  };

  const resetDemo = () => {
    search.value = '';
    applyFilter();
    toast.classList.remove('is-visible');
  };

  const setupDemo = () => {
    if (reducedMotion.matches) return;
    [...'@Safari '].forEach((letter, index) => {
      demoTimers.push(window.setTimeout(() => {
        search.value += letter;
        applyFilter();
        hideSuggestions();
      }, 1600 + index * 150));
    });
    demoTimers.push(window.setTimeout(resetDemo, 5000));
    search.addEventListener('input', stopDemo);
    search.addEventListener('focus', stopDemo);
    cards.forEach((card) => card.addEventListener('pointerdown', stopDemo));
  };

  const setupSearchAndCopy = () => {
    document.querySelector('.hero-actions a[href="#clip-search"]').addEventListener('click', () => {
      resetDemo();
      stopDemo();
      search.focus();
    });
    document.querySelectorAll('[data-search-example]').forEach(button => {
      button.addEventListener('click', () => {
        stopDemo();
        search.value = button.dataset.searchExample;
        applyFilter();
        search.focus({ preventScroll: true });
      });
    });
    search?.addEventListener('input', applyFilter);
    search?.addEventListener('keydown', (event) => {
      if (suggestions.hidden) return;
      const visible = suggestionOptions.filter((option) => !option.hidden);
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        activeSuggestion = (activeSuggestion + (event.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length;
        visible.forEach((option, index) => {
          const active = index === activeSuggestion;
          option.classList.toggle('is-active', active);
          option.setAttribute('aria-selected', String(active));
          if (active) search.setAttribute('aria-activedescendant', option.id);
        });
      } else if (event.key === 'Enter' && visible[activeSuggestion]) {
        event.preventDefault();
        selectSuggestion(visible[activeSuggestion]);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        hideSuggestions();
      }
    });
    suggestionOptions.forEach((option) => option.addEventListener('click', () => selectSuggestion(option)));
    document.addEventListener('pointerdown', (event) => {
      if (!event.target.closest('.demo-search-wrap')) hideSuggestions();
    });
    cards.forEach((card) => {
      card.querySelector('.copy-button')?.addEventListener('click', async () => {
        stopDemo();
        try {
          await writeClipboard(card.querySelector('.clip-title').textContent.trim());
          showToast('hero.copied');
        } catch {
          showToast('hero.copyFailed');
        }
      });
    });
  };

  const setupHeader = () => {
    const header = document.querySelector('.site-header');
    const links = [...document.querySelectorAll('.guide-index a, .desktop-nav a, .mobile-nav a')];
    const sections = [...document.querySelectorAll('.guide-sections > section')];
    const update = () => {
      header.classList.toggle('is-scrolled', window.scrollY > 12);
      let current = '';
      for (const section of sections) {
        if (section.getBoundingClientRect().top > header.offsetHeight + 48) break;
        current = '#' + section.id;
      }
      if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
        current = '#' + sections[sections.length - 1].id;
      }
      links.forEach(link => {
        const active = link.hash === current;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  };

  const setupMobileNav = () => {
    const toggle = document.querySelector('.nav-toggle');
    const nav = document.getElementById('mobile-nav');
    const close = () => {
      toggle.setAttribute('aria-expanded', 'false');
      nav.hidden = true;
    };
    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      nav.hidden = !open;
    });
    nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', close));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 720) close();
    });
  };

  const setupPointerTilt = () => {
    const enabled = window.matchMedia('(min-width: 721px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const demo = document.querySelector('.hero-demo');
    const reset = () => {
      demo.style.setProperty('--rx', '1.5deg');
      demo.style.setProperty('--ry', '-3.6deg');
    };
    demo.addEventListener('pointermove', (event) => {
      if (!enabled.matches || event.pointerType === 'touch') return;
      const rect = demo.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      demo.style.setProperty('--rx', `${(-y * 4.5).toFixed(2)}deg`);
      demo.style.setProperty('--ry', `${(x * 6).toFixed(2)}deg`);
    });
    demo.addEventListener('pointerleave', reset);
    reset();
  };

  const setupPreferences = () => {
    const preview = document.querySelector('.settings-preview');
    const appearance = preview.querySelector('.rep-modes');
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    const themeColor = document.querySelector('meta[name="theme-color"]');
    const thumbnail = document.querySelector('.file-thumb img');
    const updateAppearance = () => {
      const mode = appearance.querySelector('input:checked').value;
      const dark = mode === 'dark' || (mode === 'system' && systemDark.matches);
      const scheme = dark ? 'dark' : 'light';
      document.documentElement.dataset.appearance = scheme;
      themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--color-paper').trim();
      thumbnail.src = `assets/main-window-${scheme}.webp`;
    };
    appearance.addEventListener('change', updateAppearance);
    systemDark.addEventListener('change', updateAppearance);
    updateAppearance();

    const exclusion = preview.querySelector('#exclude-safari');
    const example = preview.querySelector('#capture-preview');
    exclusion.addEventListener('change', () => {
      const key = exclusion.checked ? 'prefs.skipSafari' : 'prefs.recordSafari';
      example.dataset.i18n = key;
      example.textContent = translations[language][key];
    });
    for (const [id, outputId, off, on] of [
      ['preview-sequential', 'sequential-preview', 'prefs.sequentialOff', 'prefs.sequentialOn'],
      ['preview-recent', 'recent-preview', 'prefs.recentOff', 'prefs.recentOn'],
      ['exclude-text', 'text-rule-preview', 'prefs.textRuleOff', 'prefs.textRuleOn'],
    ]) {
      const control = document.getElementById(id);
      control.addEventListener('change', () => setMessage(document.getElementById(outputId), control.checked ? on : off));
    }
    const tabs = [...preview.querySelectorAll('[role="tab"]')];
    const shortcuts = document.querySelectorAll('[data-pref-jump]');
    const pages = preview.querySelector('.prefs-pages');
    let current = tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true');
    const select = (index, focus = false) => {
      if (index < 0 || index >= tabs.length || current === index) return;
      const direction = Math.sign(index - current);
      current = index;
      tabs.forEach((tab, i) => {
        const selected = i === current;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        tab.classList.toggle('is-on', selected);
        const pane = document.getElementById(tab.getAttribute('aria-controls'));
        pane.hidden = !selected;
        if (selected && !reducedMotion.matches) {
          pane.animate([{ transform: `translateX(${direction * 32}px)`, opacity: 0.3 },
            { transform: 'translateX(0)', opacity: 1 }], { duration: 220, easing: 'ease-out' });
        }
      });
      shortcuts.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.prefJump === tabs[index].id)));
      if (focus) tabs[index].focus({ preventScroll: true });
      const list = tabs[index].parentElement;
      if (list.scrollWidth > list.clientWidth) {
        list.scrollLeft += tabs[index].getBoundingClientRect().left - list.getBoundingClientRect().left;
      }
    };
    shortcuts.forEach(button => button.addEventListener('click', () => {
      const tab = document.getElementById(button.dataset.prefJump);
      select(tabs.indexOf(tab));
      tab.focus({ preventScroll: true });
      preview.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    }));
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(index));
      tab.addEventListener('keydown', event => {
        const next = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
          ArrowDown: (index + 1) % tabs.length, ArrowUp: (index + tabs.length - 1) % tabs.length,
          Home: 0, End: tabs.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        select(next, true);
      });
    });
    let start;
    pages.addEventListener('pointerdown', event => {
      if (event.pointerType === 'touch' && !event.target.closest('label, input, button, select')) start = { x: event.clientX, y: event.clientY };
    });
    pages.addEventListener('pointercancel', () => { start = null; });
    pages.addEventListener('pointerup', event => {
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      start = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) select(current - Math.sign(dx));
    });
  };

  setupPreferences();
  setupPointerTilt();

  const setupStory = () => {
    const choices = [...document.querySelectorAll('[name="story-view"]')];
    const scenes = choices.map(choice => document.getElementById(choice.getAttribute('aria-controls')));
    const playback = document.querySelector('.story-playback');
    const header = document.querySelector('.site-header');
    let current = 0;
    let automatic = !reducedMotion.matches;
    let timer = 0;

    const firstScene = scenes[0].querySelector('.scene');
    const syncVisibility = () => {
      const figure = scenes[current].querySelector('.scene');
      const bounds = figure.getBoundingClientRect();
      const top = header.getBoundingClientRect().bottom;
      const fullyVisible = bounds.top >= top - 1 && bounds.bottom <= window.innerHeight + 1;
      // In short landscape viewports the preview can fill the entire reading area.
      const fillsView = bounds.top <= top && bounds.bottom >= window.innerHeight;
      const visible = !document.hidden && (fullyVisible || fillsView);
      firstScene.classList.toggle('playing', current === 0 && fullyVisible && !document.hidden);
      if (!automatic || !visible) {
        window.clearTimeout(timer);
        timer = 0;
      } else if (!timer) {
        timer = window.setTimeout(() => {
          timer = 0;
          current++;
          automatic = current < scenes.length - 1;
          update();
        }, 6000);
      }
    };

    const update = () => {
      scenes.forEach((scene, index) => {
        scene.hidden = index !== current;
        choices[index].checked = index === current;
      });
      playback.dataset.i18n = automatic ? 'story.pause' : current === scenes.length - 1 ? 'story.replay' : 'story.play';
      playback.textContent = translations[language][playback.dataset.i18n];

      syncVisibility();
    };

    choices.forEach((choice, index) => {
      const choose = () => {
        automatic = false;
        firstScene.classList.remove('playback-paused');
        current = index;
        update();
      };
      choice.addEventListener('click', choose);
      choice.addEventListener('change', choose);
    });
    playback.addEventListener('click', () => {
      automatic = !automatic;
      firstScene.classList.toggle('playback-paused', !automatic);
      if (automatic && current === scenes.length - 1) current = 0;
      update();
    });
    reducedMotion.addEventListener('change', () => {
      automatic = !reducedMotion.matches && current < scenes.length - 1;
      update();
    });
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('scroll', syncVisibility, { passive: true });
    window.addEventListener('resize', syncVisibility);
    update();
  };
  setupStory();
  document.querySelectorAll('a[data-demo-control]').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      document.getElementById(link.dataset.demoControl).click();
    });
  });
  const refreshMenuDemo = setupMenuWorkflow();
  const refreshBatchDemo = setupBatchWorkflow();
  languageButtons.forEach((button) => button.addEventListener('click', () => applyLanguage(button.dataset.lang)));
  applyLanguage(initialLanguage(), false);
  setupSearchAndCopy();
  setupImageExample();
  setupHeader();
  setupMobileNav();
  setupDemo();
})();
