(() => {
  'use strict';

  const DOUBLE_TAP_MS = 350;

  let shiftDown = false;
  let otherKeyPressed = false;
  let lastShiftTapTime = 0;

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

    const buttons = document.querySelectorAll('button');
    for (const btn of buttons) {
      const ariaLabel = btn.getAttribute('aria-label') || '';
      const title = btn.getAttribute('title') || '';
      const text = btn.textContent || '';
      if (
        /pencil/i.test(ariaLabel) ||
        /pencil/i.test(title) ||
        /pencil/i.test(text)
      ) {
        return btn;
      }

      const descendants = btn.querySelectorAll('[class]');
      for (const el of descendants) {
        const className =
          typeof el.className === 'string'
            ? el.className
            : el.getAttribute('class') || '';
        if (/pencil/i.test(className)) {
          return btn;
        }
      }
    }

    return null;
  }

  function togglePencil() {
    const btn = findPencilButton();
    if (!btn) {
      console.debug('[xword+] Pencil button not found on page');
      return;
    }

    const prevFocus = document.activeElement;
    btn.click();

    if (
      prevFocus &&
      prevFocus !== document.activeElement &&
      typeof prevFocus.focus === 'function'
    ) {
      prevFocus.focus();
    }
  }

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Shift') {
        if (e.repeat) {
          otherKeyPressed = true;
        } else if (!shiftDown) {
          shiftDown = true;
          otherKeyPressed = false;
        }
      } else {
        otherKeyPressed = true;
        lastShiftTapTime = 0;
      }
    },
    { capture: true }
  );

  window.addEventListener(
    'keyup',
    (e) => {
      if (e.key === 'Shift') {
        if (shiftDown && !otherKeyPressed) {
          const now = performance.now();
          if (now - lastShiftTapTime <= DOUBLE_TAP_MS) {
            lastShiftTapTime = 0;
            togglePencil();
          } else {
            lastShiftTapTime = now;
          }
        }
        shiftDown = false;
        otherKeyPressed = false;
      }
    },
    { capture: true }
  );

  window.addEventListener(
    'mousedown',
    () => {
      if (shiftDown) {
        otherKeyPressed = true;
        lastShiftTapTime = 0;
      }
    },
    { capture: true }
  );

  window.addEventListener(
    'blur',
    () => {
      shiftDown = false;
      otherKeyPressed = false;
      lastShiftTapTime = 0;
    },
    { capture: true }
  );
})();
