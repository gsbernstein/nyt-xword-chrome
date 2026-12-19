(() => {
  'use strict';

  const FULLSCREEN_CLASS = 'xword-plus-fullscreen';
  const FULLSCREEN_SCROLL_CLASS = 'xword-plus-fullscreen-scroll';
  const BUTTON_ATTR = 'data-xword-plus-fullscreen';
  const TITLE_ATTR = 'data-xword-plus-title';
  const STORAGE_KEY = 'xword-plus-fullscreen';

  const MARK_ATTRS = [
    'data-xwp-ancestor',
    'data-xwp-hide',
    'data-xwp-main',
    'data-xwp-board-col',
    'data-xwp-board-wrap',
    'data-xwp-board-svg',
    'data-xwp-clue-bar',
    'data-xwp-clues-col',
    'data-xwp-toolbar-bar',
    'data-xwp-toolbar-left',
    'data-xwp-toolbar-timer',
    'data-xwp-toolbar-tools',
  ];

  const ENTER_ICON_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" pointer-events="none">' +
    '<polyline points="15 3 21 3 21 9"></polyline>' +
    '<polyline points="9 21 3 21 3 15"></polyline>' +
    '<line x1="21" y1="3" x2="14" y2="10"></line>' +
    '<line x1="3" y1="21" x2="10" y2="14"></line>' +
    '</svg>';

  const EXIT_ICON_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" pointer-events="none">' +
    '<polyline points="4 14 10 14 10 20"></polyline>' +
    '<polyline points="20 10 14 10 14 4"></polyline>' +
    '<line x1="14" y1="10" x2="21" y2="3"></line>' +
    '<line x1="3" y1="21" x2="10" y2="14"></line>' +
    '</svg>';

  let isFullscreen = false;
  let rafResizeId = null;
  let rafObserveId = null;

  function setAttr(el, name, val) {
    if (el && el.getAttribute(name) !== val) {
      el.setAttribute(name, val);
    }
  }

  function isProtectedOverlay(el) {
    if (!el || el.nodeType !== 1) {
      return true;
    }
    const tag = el.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'NOSCRIPT') {
      return true;
    }
    if (
      el.getAttribute('role') === 'dialog' ||
      el.getAttribute('aria-modal') === 'true'
    ) {
      return true;
    }
    const id = el.id || '';
    const cls =
      typeof el.className === 'string'
        ? el.className
        : el.getAttribute('class') || '';
    if (/modal|portal|dialog|menu|toast|overlay|popover/i.test(`${id} ${cls}`)) {
      return true;
    }
    return Boolean(
      el.querySelector(
        '[role="dialog"]:not([aria-hidden="true"]):not([hidden]), [aria-modal="true"]:not([aria-hidden="true"]):not([hidden])'
      )
    );
  }

  function findPencilButton() {
    const selectors = [
      'button[aria-label*="pencil" i]',
      '[role="button"][aria-label*="pencil" i]',
      'button[class*="pencil" i]',
    ];

    for (const selector of selectors) {
      const match = document.querySelector(selector);
      if (match) {
        return match;
      }
    }

    return null;
  }

  function findToolbar() {
    const tools = document.querySelector('[class*="xwd__toolbar--tools"]');
    if (tools) {
      return tools;
    }

    const pencilBtn = findPencilButton();
    if (!pencilBtn) {
      return null;
    }

    return (
      pencilBtn.closest('ul') || pencilBtn.closest('[class*="toolbar"]') || null
    );
  }

  function findBoardSvg() {
    const direct = document.querySelector(
      '[class*="xwd__board"] svg, svg[aria-label*="crossword" i]'
    );
    if (direct) {
      return direct;
    }

    const root =
      document.querySelector('main, #pz-game-root') || document.body;
    if (!root) {
      return null;
    }

    let best = null;
    let bestArea = 0;
    const svgs = root.querySelectorAll('svg[viewBox]');
    for (const svg of svgs) {
      const rect = svg.getBoundingClientRect();
      if (rect.width >= 150 && rect.height >= 150) {
        const area = rect.width * rect.height;
        if (area > bestArea) {
          bestArea = area;
          best = svg;
        }
      }
    }

    return best;
  }

  function findTimerNode(scope) {
    const root = scope || document;
    const candidates = root.querySelectorAll('[class*="timer"]');
    let fallback = null;
    for (const el of candidates) {
      if (
        isProtectedOverlay(el) ||
        el.closest('[role="dialog"], [aria-modal="true"]')
      ) {
        continue;
      }
      if (el.closest('[class*="toolbar"], header')) {
        return el;
      }
      if (!fallback) {
        fallback = el;
      }
    }
    if (fallback) {
      return fallback;
    }

    const pauseBtn = root.querySelector(
      'button[aria-label*="pause" i], button[aria-label*="timer" i]'
    );
    if (
      pauseBtn &&
      !pauseBtn.closest('[role="dialog"], [aria-modal="true"]')
    ) {
      return pauseBtn.parentElement || pauseBtn;
    }

    return null;
  }

  function findToolbarBar(toolbarTools, boardSvg) {
    const toolAnchor =
      findPencilButton() || document.querySelector(`[${BUTTON_ATTR}]`);
    const timerScope =
      (toolbarTools && toolbarTools.closest('[class*="toolbar"]')) || document;
    const timerNode = findTimerNode(timerScope);

    if (toolAnchor && timerNode) {
      const lca = findLowestCommonAncestor(timerNode, toolAnchor);
      if (
        lca &&
        lca !== document.body &&
        lca !== document.documentElement &&
        (!boardSvg || !lca.contains(boardSvg)) &&
        lca.getBoundingClientRect().height < 120
      ) {
        return lca;
      }
    }

    if (!toolbarTools) {
      return document.querySelector('[class*="xwd__toolbar"]');
    }

    let cur = toolbarTools.parentElement;
    let fallback = null;

    while (cur && cur !== document.body) {
      if (boardSvg && cur.contains(boardSvg)) {
        break;
      }

      const rect = cur.getBoundingClientRect();
      if (rect.height >= 120) {
        break;
      }

      fallback = cur;

      if (cur.children.length >= 2) {
        return cur;
      }

      cur = cur.parentElement;
    }

    return fallback || toolbarTools;
  }

  function findLowestCommonAncestor(a, b) {
    if (!a || !b) {
      return null;
    }
    const ancestors = new Set();
    let cur = a;
    while (cur) {
      ancestors.add(cur);
      cur = cur.parentElement;
    }
    cur = b;
    while (cur) {
      if (ancestors.has(cur)) {
        return cur;
      }
      cur = cur.parentElement;
    }
    return null;
  }

  function getDirectChildContaining(parent, target) {
    if (!parent || !target || parent === target) {
      return null;
    }
    let cur = target;
    while (cur && cur.parentElement !== parent) {
      cur = cur.parentElement;
    }
    return cur && cur.parentElement === parent ? cur : null;
  }

  function hideUnrelatedSiblings(parent, keepNodes) {
    if (!parent) {
      return;
    }
    for (const child of parent.children) {
      let keep = false;
      for (const node of keepNodes) {
        if (node && (child === node || child.contains(node))) {
          keep = true;
          break;
        }
      }
      if (keep || isProtectedOverlay(child)) {
        if (child.hasAttribute('data-xwp-hide')) {
          child.removeAttribute('data-xwp-hide');
        }
      } else {
        setAttr(child, 'data-xwp-hide', 'true');
      }
    }
  }

  function unhideAncestors(el) {
    let cur = el;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (cur.hasAttribute('data-xwp-hide')) {
        cur.removeAttribute('data-xwp-hide');
      }
      cur = cur.parentElement;
    }
  }

  function extractPuzzleTitle() {
    const selectors = [
      '[class*="xwd__details--container"]',
      '[class*="xwd__details"]',
      '[class*="pz-game-title-bar"]',
    ];
    let container = null;
    for (const selector of selectors) {
      const match = document.querySelector(selector);
      if (match) {
        container = match;
        break;
      }
    }

    if (container) {
      const walker = document.createTreeWalker(
        container,
        NodeFilter.SHOW_TEXT,
        {
          acceptNode(node) {
            const parent = node.parentElement;
            if (!parent) {
              return NodeFilter.FILTER_REJECT;
            }
            if (parent.closest('button, svg, script, style, [role="button"]')) {
              return NodeFilter.FILTER_REJECT;
            }
            return NodeFilter.FILTER_ACCEPT;
          },
        }
      );

      const parts = [];
      const seen = new Set();
      let pendingPrefix = null;
      let textNode;

      while ((textNode = walker.nextNode())) {
        const raw = (textNode.nodeValue || '').replace(/\s+/g, ' ').trim();
        if (!raw || /^print$/i.test(raw)) {
          continue;
        }

        const anchor = textNode.parentElement
          ? textNode.parentElement.closest('a')
          : null;
        if (anchor) {
          const isBylineAnchor = Boolean(
            pendingPrefix ||
              anchor.closest(
                '[class*="byline" i], [class*="author" i], [class*="constructor" i], [class*="editor" i]'
              )
          );
          if (!isBylineAnchor) {
            continue;
          }
        }

        if (/^(by|edited by)$/i.test(raw)) {
          pendingPrefix = raw;
          continue;
        }

        const combined = pendingPrefix ? `${pendingPrefix} ${raw}` : raw;
        pendingPrefix = null;

        const key = combined.toLowerCase();
        if (seen.has(key)) {
          continue;
        }
        seen.add(key);
        parts.push(combined);
      }

      if (parts.length > 0) {
        return parts.join(' · ');
      }
    }

    return document.title
      .replace(/\s*[-|–]\s*The New York Times.*$/i, '')
      .trim();
  }

  function markDomElements() {
    if (!isFullscreen) {
      return;
    }

    const toolbarTools = findToolbar();
    const boardSvg = findBoardSvg();
    const toolbarBar = findToolbarBar(toolbarTools, boardSvg);

    if (!boardSvg || !toolbarBar) {
      return;
    }

    const lca = findLowestCommonAncestor(toolbarBar, boardSvg);
    if (!lca) {
      return;
    }

    // 1. Walk from LCA up to document.body (exclusive): expand ancestors & hide unrelated siblings
    unhideAncestors(boardSvg);
    unhideAncestors(toolbarBar);

    let cur = lca;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      setAttr(cur, 'data-xwp-ancestor', 'true');
      const parent = cur.parentElement;
      if (parent && parent !== document.documentElement) {
        hideUnrelatedSiblings(parent, [cur]);
      }
      cur = parent;
    }

    // 2. Locate mainArea containing both boardSvg and clue lists (stopping at lca)
    let mainArea = null;
    cur = boardSvg.parentElement;
    while (cur && cur !== document.body) {
      const hasClueListClass = Boolean(
        cur.querySelector('[class*="clue-list"]')
      );
      const hasTwoOls = cur.querySelectorAll('ol').length >= 2;
      if (hasClueListClass || hasTwoOls) {
        mainArea = cur;
        break;
      }
      if (cur === lca) {
        break;
      }
      cur = cur.parentElement;
    }

    if (!mainArea) {
      mainArea = lca;
    }

    // Hide unrelated siblings inside LCA (keeping toolbarBar and board/clues branch)
    const keepInLca = [toolbarBar];
    const sharedLcaClueChildren = [];
    if (mainArea !== lca) {
      keepInLca.push(mainArea);
    } else {
      keepInLca.push(boardSvg);
      const toolbarLcaChild =
        toolbarBar.parentElement === lca
          ? toolbarBar
          : getDirectChildContaining(lca, toolbarBar);
      const boardLcaChild = getDirectChildContaining(lca, boardSvg);
      for (const child of lca.children) {
        if (
          child !== toolbarLcaChild &&
          child !== boardLcaChild &&
          !isProtectedOverlay(child) &&
          (child.querySelector('[class*="clue-list"]') ||
            child.querySelector('ol'))
        ) {
          keepInLca.push(child);
          sharedLcaClueChildren.push(child);
        }
      }
    }
    hideUnrelatedSiblings(lca, keepInLca);

    // Expand ancestors between mainArea and lca (exclusive) and hide their unrelated siblings
    if (mainArea !== lca) {
      cur = mainArea.parentElement;
      while (cur && cur !== lca && cur !== document.body) {
        setAttr(cur, 'data-xwp-ancestor', 'true');
        hideUnrelatedSiblings(cur, [toolbarBar, mainArea]);
        cur = cur.parentElement;
      }
    }

    // Expand ancestors between toolbarBar and lca (exclusive) and hide their unrelated siblings
    if (toolbarBar !== lca) {
      cur = toolbarBar.parentElement;
      while (cur && cur !== lca && cur !== document.body) {
        setAttr(cur, 'data-xwp-ancestor', 'true');
        hideUnrelatedSiblings(cur, keepInLca);
        cur = cur.parentElement;
      }
    }

    // 3. Mark mainArea, board column, board wrappers, clue bar, clue column, and SVG
    if (mainArea !== lca) {
      setAttr(mainArea, 'data-xwp-main', 'true');
    }

    const boardCol = getDirectChildContaining(mainArea, boardSvg);
    if (boardCol) {
      setAttr(boardCol, 'data-xwp-board-col', 'true');

      if (mainArea !== lca) {
        for (const child of mainArea.children) {
          if (child !== boardCol && !isProtectedOverlay(child)) {
            setAttr(child, 'data-xwp-clues-col', 'true');
          }
        }
      } else {
        for (const child of sharedLcaClueChildren) {
          setAttr(child, 'data-xwp-clues-col', 'true');
        }
      }

      const clueBar = boardCol.querySelector('[class*="clue-bar"]');
      if (clueBar) {
        setAttr(clueBar, 'data-xwp-clue-bar', 'true');
      }

      let wrap = boardSvg.parentElement;
      while (wrap && wrap !== boardCol) {
        if (clueBar && wrap.contains(clueBar)) {
          setAttr(wrap, 'data-xwp-board-col', 'true');
        } else {
          setAttr(wrap, 'data-xwp-board-wrap', 'true');
        }
        wrap = wrap.parentElement;
      }
    }

    setAttr(boardSvg, 'data-xwp-board-svg', 'true');

    // 4. Mark toolbar bar, tools, timer/pause, left controls, and inject inline title
    setAttr(toolbarBar, 'data-xwp-toolbar-bar', 'true');

    const timerNode = findTimerNode(toolbarBar);
    const timerChild = timerNode
      ? timerNode.parentElement === toolbarBar
        ? timerNode
        : getDirectChildContaining(toolbarBar, timerNode)
      : null;

    let toolsChild = null;
    if (timerChild) {
      setAttr(timerChild, 'data-xwp-toolbar-timer', 'true');
      if (timerNode && timerNode !== timerChild) {
        setAttr(timerNode, 'data-xwp-toolbar-timer', 'true');
      }

      let seenTimer = false;
      for (const child of toolbarBar.children) {
        if (child.hasAttribute(TITLE_ATTR) || isProtectedOverlay(child)) {
          continue;
        }
        if (child === timerChild) {
          seenTimer = true;
          continue;
        }
        if (!seenTimer) {
          setAttr(child, 'data-xwp-toolbar-left', 'true');
        } else {
          setAttr(child, 'data-xwp-toolbar-tools', 'true');
          if (!toolsChild) {
            toolsChild = child;
          }
        }
      }
    } else {
      toolsChild =
        (toolbarTools && getDirectChildContaining(toolbarBar, toolbarTools)) ||
        toolbarTools;
      if (toolsChild) {
        setAttr(toolsChild, 'data-xwp-toolbar-tools', 'true');
      }

      for (const child of toolbarBar.children) {
        if (
          child !== toolsChild &&
          !child.hasAttribute(TITLE_ATTR) &&
          !isProtectedOverlay(child)
        ) {
          setAttr(child, 'data-xwp-toolbar-left', 'true');
        }
      }
    }

    // Inject or update inline puzzle title between timer/pause and tools
    let titleEl = toolbarBar.querySelector(`[${TITLE_ATTR}]`);
    const titleText = extractPuzzleTitle();
    if (titleText) {
      const desiredTag = toolbarBar.tagName === 'UL' ? 'LI' : 'DIV';
      if (titleEl && titleEl.tagName !== desiredTag) {
        titleEl.remove();
        titleEl = null;
      }
      if (!titleEl) {
        titleEl = document.createElement(desiredTag.toLowerCase());
        titleEl.className = 'xword-plus-toolbar-title';
        titleEl.setAttribute(TITLE_ATTR, 'true');
      }
      if (titleEl.textContent !== titleText) {
        titleEl.textContent = titleText;
      }
      if (titleEl.getAttribute('title') !== titleText) {
        titleEl.setAttribute('title', titleText);
      }
      if (timerChild && timerChild.parentElement === toolbarBar) {
        if (timerChild.nextElementSibling !== titleEl) {
          toolbarBar.insertBefore(titleEl, timerChild.nextSibling);
        }
      } else if (toolsChild && toolsChild.parentElement === toolbarBar) {
        if (titleEl.nextElementSibling !== toolsChild) {
          toolbarBar.insertBefore(titleEl, toolsChild);
        }
      } else if (titleEl.parentElement !== toolbarBar) {
        toolbarBar.appendChild(titleEl);
      }
    }
  }

  function clearDomMarks() {
    const selector = MARK_ATTRS.map((attr) => `[${attr}]`).join(', ');
    const marked = document.querySelectorAll(selector);
    for (const el of marked) {
      for (const attr of MARK_ATTRS) {
        el.removeAttribute(attr);
      }
    }

    const titles = document.querySelectorAll(`[${TITLE_ATTR}]`);
    for (const el of titles) {
      el.remove();
    }
  }

  function syncButtonState(btn) {
    if (!btn) {
      return;
    }
    const nextPressed = String(isFullscreen);
    if (
      btn.getAttribute('aria-pressed') === nextPressed &&
      btn.firstElementChild
    ) {
      return;
    }
    const label = isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen';
    setAttr(btn, 'aria-pressed', nextPressed);
    setAttr(btn, 'aria-label', label);
    setAttr(btn, 'title', label);
    btn.innerHTML = isFullscreen ? EXIT_ICON_SVG : ENTER_ICON_SVG;
  }

  function updateLayoutMetrics() {
    if (!isFullscreen) {
      return;
    }

    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const toolbarBar = document.querySelector('[data-xwp-toolbar-bar="true"]');
    const clueBar = document.querySelector('[data-xwp-clue-bar="true"]');

    let toolbarH = 48;
    if (toolbarBar) {
      const h = toolbarBar.getBoundingClientRect().height;
      if (h > 20 && h < 120) {
        toolbarH = h;
      }
    }

    const clueBarH = clueBar ? clueBar.getBoundingClientRect().height || 0 : 0;

    // Account for padding: 16px 28px (32px vertical, 56px horizontal) and 28px gap
    const contentH = Math.max(0, Math.floor(vh - toolbarH));
    const availH = Math.floor(
      contentH - 32 - clueBarH - (clueBarH ? 12 : 0)
    );
    const availW = Math.floor((vw - 56 - 28) * 0.54);
    const minUsableBoard = 120;
    const needsScroll = availH < minUsableBoard || availW < minUsableBoard;
    const boardSize = needsScroll
      ? Math.max(
          minUsableBoard,
          Math.min(
            availH > 0 ? availH : minUsableBoard,
            availW > 0 ? availW : minUsableBoard
          )
        )
      : Math.min(availH, availW);

    document.documentElement.classList.toggle(
      FULLSCREEN_SCROLL_CLASS,
      needsScroll
    );

    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--xwp-content-height', `${contentH}px`);
    rootStyle.setProperty('--xwp-board-size', `${boardSize}px`);
  }

  function loadPreference() {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  function savePreference(enabled) {
    try {
      window.localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // Ignore storage errors (e.g. private browsing / restricted storage)
    }
  }

  function isHubPath() {
    const path = window.location.pathname.replace(/\/+$/, '');
    return path === '/crosswords';
  }

  function canUseFullscreen() {
    return !isHubPath() && Boolean(findToolbar() && findBoardSvg());
  }

  function syncSavedPreference() {
    if (!isFullscreen && loadPreference() && canUseFullscreen()) {
      setFullscreen(true, { persist: false });
    }
  }

  function setFullscreen(next, { persist = false } = {}) {
    isFullscreen = Boolean(next);
    document.documentElement.classList.toggle(FULLSCREEN_CLASS, isFullscreen);

    if (persist) {
      savePreference(isFullscreen);
    }

    if (isFullscreen) {
      markDomElements();
      updateLayoutMetrics();
      requestAnimationFrame(() => {
        if (!isFullscreen) {
          return;
        }
        markDomElements();
        updateLayoutMetrics();
      });
    } else {
      document.documentElement.classList.remove(FULLSCREEN_SCROLL_CLASS);
      clearDomMarks();
      const rootStyle = document.documentElement.style;
      rootStyle.removeProperty('--xwp-content-height');
      rootStyle.removeProperty('--xwp-board-size');
    }

    const btn = document.querySelector(`[${BUTTON_ATTR}]`);
    syncButtonState(btn);
  }

  function toggleFullscreen() {
    if (!isFullscreen && !canUseFullscreen()) {
      return;
    }
    setFullscreen(!isFullscreen, { persist: true });
  }

  function ensureButton() {
    const existing = document.querySelector(`[${BUTTON_ATTR}]`);
    if (existing && existing.isConnected) {
      syncButtonState(existing);
      return;
    }

    const toolbar = findToolbar();
    if (!toolbar) {
      return;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'xword-plus-fs-btn';
    btn.setAttribute(BUTTON_ATTR, 'true');

    btn.addEventListener('mousedown', (e) => {
      e.preventDefault();
      e.stopPropagation();
    });

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const prevFocus = document.activeElement;
      toggleFullscreen();

      if (
        prevFocus &&
        prevFocus !== btn &&
        prevFocus !== document.activeElement &&
        typeof prevFocus.focus === 'function'
      ) {
        prevFocus.focus();
      }
    });

    syncButtonState(btn);

    if (toolbar.tagName === 'UL') {
      const li = document.createElement('li');
      li.className = 'xword-plus-fs-item';
      li.appendChild(btn);
      toolbar.appendChild(li);
    } else {
      toolbar.appendChild(btn);
    }
  }

  function onResize() {
    if (!isFullscreen) {
      return;
    }
    if (rafResizeId !== null) {
      return;
    }
    rafResizeId = requestAnimationFrame(() => {
      rafResizeId = null;
      markDomElements();
      updateLayoutMetrics();
    });
  }

  function onMutation() {
    if (rafObserveId !== null) {
      return;
    }
    rafObserveId = requestAnimationFrame(() => {
      rafObserveId = null;
      ensureButton();
      if (isFullscreen) {
        if (!canUseFullscreen()) {
          setFullscreen(false, { persist: false });
        } else {
          markDomElements();
          updateLayoutMetrics();
        }
      } else {
        syncSavedPreference();
      }
    });
  }

  function init() {
    ensureButton();
    syncSavedPreference();

    if (document.body) {
      const observer = new MutationObserver(onMutation);
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  window.addEventListener('resize', onResize);

  if (document.body) {
    init();
  } else {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  }
})();
