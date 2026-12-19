// =========================================================================
// PARCELCRAFT v4.8.0 — GLOBAL UNDO / REDO & TOAST RECOVERY CONTROLLER
// Supports reversible deletions & edits across Projects, Rooms, Site
// Features, Utilities, Equipment, Maintenance, Expenses & History.
// =========================================================================

(function () {
  "use strict";

  const MAX_GLOBAL_UNDO = 40;
  const _undoStack = [];
  const _redoStack = [];

  function _root() {
    if (typeof window !== "undefined") return window;
    if (typeof globalThis !== "undefined") return globalThis;
    return {};
  }

  function pushGlobalUndo(entry) {
    if (!entry || typeof entry.undo !== "function") return false;
    const rec = {
      label: String(entry.label || "item"),
      undo: entry.undo,
      redo: typeof entry.redo === "function" ? entry.redo : null,
      ts: Date.now()
    };
    _undoStack.push(rec);
    if (_undoStack.length > MAX_GLOBAL_UNDO) _undoStack.shift();
    _redoStack.length = 0;

    if (!entry.silent) {
      const r = _root();
      if (typeof r.showDesktopToast === "function") {
        r.showDesktopToast(
          `Removed: ${rec.label}`,
          "Click Undo or press Ctrl+Z to restore",
          {
            hideFileActions: true,
            durationMs: 8000,
            onUndo: () => undoGlobalAction()
          }
        );
      }
    }
    return true;
  }

  function undoGlobalAction() {
    if (!_undoStack.length) return false;
    const rec = _undoStack.pop();
    try {
      rec.undo();
    } catch (err) {
      if (typeof console !== "undefined" && console.warn) {
        console.warn("Global undo failed:", rec.label, err);
      }
      return false;
    }
    if (rec.redo) _redoStack.push(rec);
    const r = _root();
    if (typeof r.announceStatus === "function") r.announceStatus(`Undid removing ${rec.label}`);
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast(`Restored: ${rec.label}`, "Your item has been put back.", { hideFileActions: true, durationMs: 4000 });
    }
    return true;
  }

  function redoGlobalAction() {
    if (!_redoStack.length) return false;
    const rec = _redoStack.pop();
    try {
      if (rec.redo) rec.redo();
    } catch (err) {
      if (typeof console !== "undefined" && console.warn) {
        console.warn("Global redo failed:", rec.label, err);
      }
      return false;
    }
    _undoStack.push(rec);
    const r = _root();
    if (typeof r.announceStatus === "function") r.announceStatus(`Redid ${rec.label}`);
    if (typeof r.showDesktopToast === "function") {
      r.showDesktopToast(`Re-applied: ${rec.label}`, "", { hideFileActions: true, durationMs: 3500 });
    }
    return true;
  }

  function canUndoGlobal() {
    return _undoStack.length > 0;
  }

  function canRedoGlobal() {
    return _redoStack.length > 0;
  }

  function clearGlobalUndoHistory() {
    _undoStack.length = 0;
    _redoStack.length = 0;
  }

  function getGlobalUndoStackInfo() {
    return {
      undoCount: _undoStack.length,
      redoCount: _redoStack.length,
      lastLabel: _undoStack.length ? _undoStack[_undoStack.length - 1].label : null
    };
  }

  const api = {
    pushGlobalUndo,
    undoGlobalAction,
    redoGlobalAction,
    canUndoGlobal,
    canRedoGlobal,
    clearGlobalUndoHistory,
    getGlobalUndoStackInfo
  };

  if (typeof globalThis !== "undefined") {
    Object.assign(globalThis, api);
    globalThis.__pcUndoApi = api;
  }
  if (typeof window !== "undefined") {
    Object.assign(window, api);
    window.__pcUndoApi = api;
  }
})();
