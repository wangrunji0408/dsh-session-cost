window.__ModuleLoader__.load({
  id: '@local/session-cost',
  factory(require) {
    const React = require('react');
    const { createPortal } = require('react-dom');
    const h = React.createElement;

    const NS = 'session-cost';

    /**
     * DeepSeek official list prices (CNY per 1M tokens), 2026-12.
     * `deepseek-flash`: peak ¥2 input (cache miss), ¥0.04 cache-hit input,
     * ¥8 output; off-peak is half. Cache writes are not billed separately.
     *
     * Edit these two tables to match another model or a proxy's rates, then
     * reload the page. The `tokenUsage` projection is aggregated per session,
     * so one table applies to every model used in a session.
     */
    const PRICING = {
      currency: '¥',
      unit: 1000000,
      peak: { cacheHit: 0.04, input: 2, output: 8, cacheWrite: 0 },
      offPeak: { cacheHit: 0.02, input: 1, output: 4, cacheWrite: 0 },
    };

    /**
     * Browser-local price mode, shared by every badge on the page.
     * Off-peak is the default; only an explicit "peak" choice switches it.
     */
    const PRICE_MODE_KEY = 'dsh.sessionCost.priceMode';
    const OWN_USAGE_KEY = 'sessionCostOwnUsage';

    const zh = {
      'pill.title': '会话费用',
      'pill.titleSubagents': '会话费用（含子代理）',
      'pill.aria': '会话费用 {amount}',
      'pill.ariaSubagents': '会话费用 {amount}，含子代理',
      'pill.includesSubagents': '含子代理',
      'turn.title': '本轮费用',
      'turn.aria': '本轮费用 {amount}',
      'pill.cacheHit': '缓存命中 {percent}%',
      'row.cacheRead': '缓存命中输入',
      'row.input': '未缓存输入',
      'row.cacheWrite': '缓存写入',
      'row.output': '输出',
      'row.total': '合计',
      'cell.price': '{count} tok × ¥{price}/M',
      'note.estimate': '按 DeepSeek 官方价格估算，仅供参考。',
      'note.subagents.one': '已计入 1 个子代理的费用：{amount}。',
      'note.subagents.other': '已计入 {count} 个子代理的费用：{amount}。',
      'note.subagentsUnavailable.one': '另有 1 个子代理的用量未载入，未计入合计。',
      'note.subagentsUnavailable.other': '另有 {count} 个子代理的用量未载入，未计入合计。',
      'toggle.offPeak': '按闲时价（半价）',
    };

    const en = {
      'pill.title': 'Session cost',
      'pill.titleSubagents': 'Session cost (incl. subagents)',
      'pill.aria': 'Session cost {amount}',
      'pill.ariaSubagents': 'Session cost {amount}, including subagents',
      'pill.includesSubagents': 'incl. subagents',
      'turn.title': 'Turn cost',
      'turn.aria': 'Turn cost {amount}',
      'pill.cacheHit': 'Cache hit {percent}%',
      'row.cacheRead': 'Cached input',
      'row.input': 'Uncached input',
      'row.cacheWrite': 'Cache write',
      'row.output': 'Output',
      'row.total': 'Total',
      'cell.price': '{count} tok × ¥{price}/M',
      'note.estimate': 'Estimated from DeepSeek list prices. For reference only.',
      'note.subagents.one': 'Includes the cost of 1 local subagent: {amount}.',
      'note.subagents.other': 'Includes the cost of {count} local subagents: {amount}.',
      'note.subagentsUnavailable.one': 'Usage for 1 local subagent has not loaded yet and is not included.',
      'note.subagentsUnavailable.other': 'Usage for {count} local subagents has not loaded yet and is not included.',
      'toggle.offPeak': 'Off-peak price (half)',
    };

    const CSS = `
.dsc-anchor{min-width:0;font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);line-height:calc(20px + var(--dsh-content-font-delta-secondary,0px));display:inline-flex}
.dsc-pill{box-sizing:border-box;border-radius:var(--dsw-radius-sm);max-width:100%;color:var(--dsw-alias-label-tertiary);font:inherit;font-variant-numeric:tabular-nums;line-height:inherit;white-space:nowrap;background:0 0;border:none;align-items:center;gap:6px;padding:1px 8px;display:inline-flex;cursor:pointer}
.dsc-pill svg{flex:none;width:14px;height:14px}
.dsc-pill[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}
@media (hover:hover){.dsc-pill:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}}
.dsc-label{text-overflow:ellipsis;min-width:0;overflow:hidden}
.dsc-sep{color:var(--dsw-alias-separator-primary);margin:0 6px}
.dsc-turnAnchor{min-width:0;display:inline-flex;order:1}
.dsc-turnPill{box-sizing:border-box;min-width:0;height:calc(28px + var(--dsh-content-font-delta,0px));border-radius:var(--dsw-radius-sm);color:var(--dsw-alias-label-tertiary);font-size:calc(var(--dsh-content-font-size-secondary,13px) - 1px);font-variant-numeric:tabular-nums;line-height:calc(24px + var(--dsh-content-font-delta,0px));white-space:nowrap;cursor:pointer;background:0 0;border:none;align-items:center;gap:4px;padding:6px 8px;display:inline-flex}
.dsc-turnPill svg{width:calc(15px + var(--dsh-content-font-delta,0px));height:calc(15px + var(--dsh-content-font-delta,0px));flex:none}
.dsc-turnPill[aria-expanded=true]{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}
@media (hover:hover){.dsc-turnPill:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-tertiary)}}
.dsc-turnLabel{text-overflow:ellipsis;min-width:0;overflow:hidden}
.dsc-panel{z-index:1100;box-sizing:border-box;border-radius:var(--dsw-radius-lg);background:var(--dsw-specific-menu);backdrop-filter:var(--dsw-menu-backdrop-filter);--dsw-elevation-stroke-color:var(--dsw-alias-border-l1);box-shadow:var(--dsw-elevation-prominent);color:var(--dsw-alias-label-secondary);cursor:default;overflow:hidden auto;padding:16px;font-size:12px;line-height:18px;position:fixed}
.dsc-panelTitle{color:var(--dsw-alias-label-primary);justify-content:space-between;gap:16px;margin-bottom:8px;font-weight:500;display:flex}
.dsc-panelTitleLabel{align-items:center;gap:6px;min-width:0;display:inline-flex}
.dsc-panelTitleLabel svg{flex:none;width:14px;height:14px}
.dsc-panelTotal{font-variant-numeric:tabular-nums}
.dsc-rule{border-top:.5px solid var(--dsw-alias-border-l2);margin-bottom:10px}
.dsc-details{color:var(--dsw-alias-label-tertiary);grid-template-columns:minmax(76px,auto) minmax(0,1fr) auto;gap:6px 14px;margin:0;display:grid}
.dsc-details dt,.dsc-details dd{min-width:0;margin:0}
.dsc-details dd{color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.dsc-details dd.dsc-costCell{color:var(--dsw-alias-label-primary);text-align:right}
.dsc-details dt.dsc-totalRow{color:var(--dsw-alias-label-primary);border-top:.5px solid var(--dsw-alias-border-l2);margin-top:4px;padding-top:8px}
.dsc-details dd.dsc-totalRow{border-top:.5px solid var(--dsw-alias-border-l2);margin-top:4px;padding-top:8px}
.dsc-subagentNote{color:var(--dsw-alias-label-secondary);margin-top:8px;font-variant-numeric:tabular-nums}
.dsc-toggle{margin-top:12px;align-items:center;gap:7px;color:var(--dsw-alias-label-secondary);cursor:pointer;display:flex}
.dsc-toggle input{accent-color:var(--dsw-alias-brand-primary);margin:0}
.dsc-note{color:var(--dsw-alias-label-tertiary);margin-top:10px;font-size:11px;line-height:16px}
`;

    function CoinIcon() {
      return h(
        'svg',
        {
          viewBox: '0 0 16 16',
          width: 14,
          height: 14,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.2,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': true,
        },
        h('circle', { cx: 8, cy: 8, r: 6.4 }),
        h('path', { d: 'M5.7 4.7 8 7.6l2.3-2.9' }),
        h('path', { d: 'M8 7.6v3.8' }),
        h('path', { d: 'M6.1 9.1h3.8' }),
        h('path', { d: 'M6.1 10.6h3.8' }),
      );
    }

    function formatTokens(value) {
      if (!Number.isFinite(value) || value <= 0) return '0';
      if (value < 1000) return String(Math.round(value));
      const scaled = (next) => (next >= 100 ? String(Math.round(next)) : String(Math.round(next * 10) / 10));
      if (value < 1000000) return `${scaled(value / 1000)}K`;
      return `${scaled(value / 1000000)}M`;
    }

    function formatExact(value) {
      try {
        return new Intl.NumberFormat('en-US').format(Math.round(value));
      } catch {
        return String(Math.round(value));
      }
    }

    function formatMoney(value) {
      const safe = Number.isFinite(value) && value > 0 ? value : 0;
      const digits = safe < 0.01 ? 4 : safe < 1 ? 3 : 2;
      let text;
      try {
        text = new Intl.NumberFormat('en-US', {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        }).format(safe);
      } catch {
        text = safe.toFixed(digits);
      }
      return `${PRICING.currency}${text}`;
    }

    function formatPrice(value) {
      return String(value);
    }

    function ratesFor(mode) {
      return mode === 'offPeak' ? PRICING.offPeak : PRICING.peak;
    }

    function readPriceMode() {
      try {
        return window.localStorage.getItem(PRICE_MODE_KEY) === 'peak' ? 'peak' : 'offPeak';
      } catch {
        return 'offPeak';
      }
    }

    function writePriceMode(mode) {
      try {
        window.localStorage.setItem(PRICE_MODE_KEY, mode);
      } catch {
        /* A blocked storage area only makes the choice session-local. */
      }
    }

    let priceMode;
    const priceModeListeners = new Set();

    function currentPriceMode() {
      if (priceMode === undefined) priceMode = readPriceMode();
      return priceMode;
    }

    function setPriceMode(mode) {
      priceMode = mode;
      writePriceMode(mode);
      for (const listener of [...priceModeListeners]) listener();
    }

    function usePriceMode() {
      const [mode, setMode] = React.useState(currentPriceMode);
      React.useEffect(() => {
        const listener = () => setMode(currentPriceMode());
        priceModeListeners.add(listener);
        return () => {
          priceModeListeners.delete(listener);
        };
      }, []);
      return [mode, () => setPriceMode(currentPriceMode() === 'offPeak' ? 'peak' : 'offPeak')];
    }

    /** Shared shape for the session `tokenUsage` projection and a turn's `tokenUsage`. */
    function parts(usage, rates) {
      const cacheRead = usage.cacheReadTokens ?? 0;
      const uncached = usage.uncachedInputTokens ?? 0;
      const cacheWrite = usage.cacheWriteTokens ?? 0;
      const output = usage.outputTokens ?? 0;
      const per = (tokens, rate) => (tokens > 0 ? (tokens * rate) / PRICING.unit : 0);
      const rows = [];
      if (cacheRead > 0) {
        rows.push({
          key: 'cacheRead',
          label: 'row.cacheRead',
          tokens: cacheRead,
          rate: rates.cacheHit,
          cost: per(cacheRead, rates.cacheHit),
        });
      }
      rows.push({
        key: 'input',
        label: 'row.input',
        tokens: uncached,
        rate: rates.input,
        cost: per(uncached, rates.input),
      });
      if (cacheWrite > 0) {
        rows.push({
          key: 'cacheWrite',
          label: 'row.cacheWrite',
          tokens: cacheWrite,
          rate: rates.cacheWrite,
          cost: per(cacheWrite, rates.cacheWrite),
        });
      }
      rows.push({
        key: 'output',
        label: 'row.output',
        tokens: output,
        rate: rates.output,
        cost: per(output, rates.output),
      });
      return {
        rows,
        cacheRead,
        billedInput: cacheRead + uncached + cacheWrite,
        totalTokens: cacheRead + uncached + cacheWrite + output,
        cost: rows.reduce((sum, row) => sum + row.cost, 0),
      };
    }

    function addUsage(left, right) {
      const base = left ?? {
        uncachedInputTokens: 0,
        outputTokens: 0,
        cacheReadTokens: 0,
        cacheWriteTokens: 0,
      };
      if (right === null || right === undefined) return base;
      return {
        uncachedInputTokens: base.uncachedInputTokens + (right.uncachedInputTokens ?? 0),
        outputTokens: base.outputTokens + (right.outputTokens ?? 0),
        cacheReadTokens: base.cacheReadTokens + (right.cacheReadTokens ?? 0),
        cacheWriteTokens: base.cacheWriteTokens + (right.cacheWriteTokens ?? 0),
      };
    }

    /**
     * Walk this Session's local subagent tree and sum each descendant's own
     * provider usage. `sessionCostOwnUsage` excludes a fork child's inherited
     * prefix, so the parent's history is never priced twice.
     */
    function collectSubagentUsage(rootId, projections) {
      const seen = new Set([rootId]);
      const queue = [rootId];
      const ids = [];
      let usage = null;
      let includedCount = 0;
      let missingCount = 0;
      while (queue.length > 0) {
        const parentId = queue.shift();
        const catalog = projections[parentId]?.values?.subagentCatalog;
        if (!Array.isArray(catalog)) continue;
        for (const entry of catalog) {
          if (entry === null || typeof entry !== 'object' || typeof entry.id !== 'string') continue;
          if (entry.mode === 'external' || seen.has(entry.id)) continue;
          seen.add(entry.id);
          ids.push(entry.id);
          const own = projections[entry.id]?.values?.[OWN_USAGE_KEY];
          if (own === null || own === undefined) {
            missingCount += 1;
          } else {
            usage = addUsage(usage, own);
            includedCount += 1;
          }
          queue.push(entry.id);
        }
      }
      return {
        ids,
        usage: usage ?? addUsage(null, null),
        includedCount,
        missingCount,
      };
    }

    /**
     * Message id -> that turn's `tokenUsage`, indexed once per immutable Chat
     * snapshot. The assistant-actions seat receives only the message id; the
     * turn-tail node owns the per-turn usage.
     */
    const TURN_USAGE_INDEX = new WeakMap();

    function turnUsageIndex(snapshot) {
      if (snapshot === null || snapshot === undefined) return new Map();
      let index = TURN_USAGE_INDEX.get(snapshot);
      if (index !== undefined) return index;
      index = new Map();
      const nodes = snapshot.nodes;
      if (nodes !== undefined && nodes !== null) {
        const entries = typeof nodes.values === 'function' ? nodes.values() : Object.values(nodes);
        for (const node of entries) {
          if (node === null || node === undefined || node.kind !== 'turn-tail') continue;
          const data = node.data;
          const messageId = data === undefined || data === null ? undefined : data.closing?.finalNode?.messageId;
          if (messageId !== undefined && messageId !== null && data.tokenUsage !== undefined) {
            index.set(messageId, data.tokenUsage);
          }
        }
      }
      TURN_USAGE_INDEX.set(snapshot, index);
      return index;
    }

    function useCostPopover(usage) {
      const [mode, toggleMode] = usePriceMode();
      const [open, setOpen] = React.useState(false);
      const [anchor, setAnchor] = React.useState(null);
      const anchorRef = React.useRef(null);
      const panelRef = React.useRef(null);

      React.useEffect(() => {
        if (!open) return undefined;
        const measure = () => {
          const element = anchorRef.current;
          if (element === null) return;
          const rect = element.getBoundingClientRect();
          const width = Math.min(360, window.innerWidth - 24);
          const left = Math.min(Math.max(12, rect.left), Math.max(12, window.innerWidth - width - 12));
          const below = rect.top < 300 && rect.bottom + 300 < window.innerHeight;
          if (below) {
            const top = rect.bottom + 8;
            setAnchor({ left, width, top, maxHeight: Math.max(160, window.innerHeight - top - 12) });
          } else {
            const bottom = Math.max(12, window.innerHeight - rect.top + 8);
            setAnchor({ left, width, bottom, maxHeight: Math.max(160, window.innerHeight - bottom - 12) });
          }
        };
        measure();
        window.addEventListener('resize', measure);
        window.addEventListener('scroll', measure, true);
        return () => {
          window.removeEventListener('resize', measure);
          window.removeEventListener('scroll', measure, true);
        };
      }, [open]);

      React.useEffect(() => {
        if (!open) return undefined;
        const onKeyDown = (event) => {
          if (event.key === 'Escape') setOpen(false);
        };
        const onPointerDown = (event) => {
          if (!(event.target instanceof Node)) return;
          if (anchorRef.current?.contains(event.target) === true) return;
          if (panelRef.current?.contains(event.target) === true) return;
          setOpen(false);
        };
        document.addEventListener('keydown', onKeyDown);
        document.addEventListener('pointerdown', onPointerDown, true);
        return () => {
          document.removeEventListener('keydown', onKeyDown);
          document.removeEventListener('pointerdown', onPointerDown, true);
        };
      }, [open]);

      const snapshot = usage == null ? null : parts(usage, ratesFor(mode));
      return {
        mode,
        toggleMode,
        open,
        setOpen,
        anchor,
        anchorRef,
        panelRef,
        snapshot,
      };
    }

    function CostPanel({
      title,
      cost,
      t,
      subagentCount = 0,
      subagentUnavailableCount = 0,
      subagentAmount = '',
    }) {
      const snapshot = cost.snapshot;
      const amount = formatMoney(snapshot.cost);
      const rows = [];
      for (const row of snapshot.rows) {
        rows.push(
          h('dt', { key: `${row.key}-label` }, t(row.label)),
          h(
            'dd',
            { key: `${row.key}-tokens` },
            t('cell.price', { count: formatTokens(row.tokens), price: formatPrice(row.rate) }),
          ),
          h('dd', { key: `${row.key}-cost`, className: 'dsc-costCell' }, formatMoney(row.cost)),
        );
      }
      rows.push(
        h('dt', { key: 'total-label', className: 'dsc-totalRow' }, t('row.total')),
        h(
          'dd',
          { key: 'total-tokens', className: 'dsc-totalRow' },
          `${formatExact(snapshot.totalTokens)} tok`,
        ),
        h('dd', { key: 'total-cost', className: 'dsc-costCell dsc-totalRow' }, amount),
      );

      const { anchor } = cost;
      const style = {
        left: `${anchor.left}px`,
        width: `${anchor.width}px`,
        maxHeight: `${anchor.maxHeight}px`,
      };
      if (anchor.top !== undefined) style.top = `${anchor.top}px`;
      else style.bottom = `${anchor.bottom}px`;

      return createPortal(
        h(
          'div',
          {
            ref: cost.panelRef,
            role: 'dialog',
            'aria-label': title,
            className: 'dsc-panel',
            style,
          },
          h(
            'div',
            { className: 'dsc-panelTitle' },
            h('span', { className: 'dsc-panelTitleLabel' }, h(CoinIcon), title),
            h('span', { className: 'dsc-panelTotal' }, amount),
          ),
          h('div', { className: 'dsc-rule', 'aria-hidden': true }),
          h('dl', { className: 'dsc-details' }, rows),
          subagentCount > 0
            ? h(
                'div',
                { className: 'dsc-subagentNote' },
                t(
                  subagentCount === 1 ? 'note.subagents.one' : 'note.subagents.other',
                  { count: subagentCount, amount: subagentAmount },
                ),
              )
            : null,
          subagentUnavailableCount > 0
            ? h(
                'div',
                { className: 'dsc-subagentNote' },
                t(
                  subagentUnavailableCount === 1
                    ? 'note.subagentsUnavailable.one'
                    : 'note.subagentsUnavailable.other',
                  { count: subagentUnavailableCount },
                ),
              )
            : null,
          h(
            'label',
            { className: 'dsc-toggle' },
            h('input', { type: 'checkbox', checked: cost.mode === 'offPeak', onChange: cost.toggleMode }),
            h('span', null, t('toggle.offPeak')),
          ),
          h('div', { className: 'dsc-note' }, t('note.estimate')),
        ),
        document.body,
      );
    }

    function SessionCostPill({
      useProjection,
      useSessions,
      sessionId,
      refreshProjections,
      refreshSessionList,
      t,
    }) {
      const usage = useProjection('tokenUsage');
      const projections = useSessions((state) => state.projectionsBySession);
      const descendants = collectSubagentUsage(sessionId, projections);
      const cost = useCostPopover(addUsage(usage, descendants.usage));

      // Fill projections for children that have never been opened. A store
      // already marked ready by an older plugin build can still lack the new
      // key; refreshing the Session list heals that summary without a reload.
      const incompleteIds = descendants.ids.filter((id) => {
        const state = projections[id]?.state;
        return state !== 'ready' && state !== 'error' && state !== 'migration-required';
      });
      const incompleteKey = incompleteIds.join('\n');
      React.useEffect(() => {
        for (const id of incompleteIds) {
          void refreshProjections(id).catch(() => undefined);
        }
      }, [incompleteKey]);

      const staleIds = descendants.ids.filter((id) => {
        const projection = projections[id];
        return projection?.state === 'ready'
          && projection.values?.[OWN_USAGE_KEY] === undefined;
      });
      const staleKey = staleIds.join('\n');
      React.useEffect(() => {
        if (staleKey !== '') void refreshSessionList().catch(() => undefined);
      }, [staleKey]);

      if (cost.snapshot === null || cost.snapshot.totalTokens === 0) return null;

      const amount = formatMoney(cost.snapshot.cost);
      const subagentSnapshot = parts(
        descendants.usage,
        ratesFor(cost.mode),
      );
      const subagentCount = descendants.includedCount;
      const subagentUnavailableCount = descendants.missingCount;
      const cacheHit =
        cost.snapshot.billedInput > 0
          ? Math.round((cost.snapshot.cacheRead / cost.snapshot.billedInput) * 100)
          : null;
      const cacheHitText = cacheHit === null ? null : t('pill.cacheHit', { percent: cacheHit });

      return h(
        'span',
        { ref: cost.anchorRef, className: 'dsc-anchor', 'data-composer-stat': 'usage' },
        h('style', null, CSS),
        h(
          'button',
          {
            type: 'button',
            className: 'dsc-pill',
            'aria-haspopup': 'dialog',
            'aria-expanded': cost.open,
            title: subagentCount > 0
              ? t('pill.ariaSubagents', { amount })
              : t('pill.aria', { amount }),
            'aria-label': subagentCount > 0
              ? t('pill.ariaSubagents', { amount })
              : t('pill.aria', { amount }),
            onClick: () => cost.setOpen((previous) => !previous),
          },
          h(CoinIcon),
          h(
            'span',
            { className: 'dsc-label' },
            h('span', null, amount),
            cacheHitText === null
              ? null
              : h(
                  React.Fragment,
                  null,
                  h('span', { className: 'dsc-sep', 'aria-hidden': true }, '·'),
                  h('span', null, cacheHitText),
                ),
            subagentCount > 0
              ? h(
                  React.Fragment,
                  null,
                  h('span', { className: 'dsc-sep', 'aria-hidden': true }, '·'),
                  h('span', null, t('pill.includesSubagents')),
                )
              : null,
          ),
        ),
        cost.open && cost.anchor !== null
          ? h(CostPanel, {
              title: subagentCount > 0 ? t('pill.titleSubagents') : t('pill.title'),
              cost,
              t,
              subagentCount,
              subagentUnavailableCount,
              subagentAmount: formatMoney(subagentSnapshot.cost),
            })
          : null,
      );
    }

    function TurnCostAction({ messageId, useChat, t }) {
      const usage = useChat((snapshot) => turnUsageIndex(snapshot).get(messageId));
      const cost = useCostPopover(usage);
      if (cost.snapshot === null || cost.snapshot.totalTokens === 0) return null;

      const amount = formatMoney(cost.snapshot.cost);
      return h(
        'span',
        { ref: cost.anchorRef, className: 'dsc-turnAnchor' },
        h('style', null, CSS),
        h(
          'button',
          {
            type: 'button',
            className: 'dsc-turnPill',
            title: t('turn.aria', { amount }),
            'aria-haspopup': 'dialog',
            'aria-expanded': cost.open,
            'aria-label': t('turn.aria', { amount }),
            onClick: () => cost.setOpen((previous) => !previous),
          },
          h(CoinIcon),
          h('span', { className: 'dsc-turnLabel' }, amount),
        ),
        cost.open && cost.anchor !== null
          ? h(CostPanel, { title: t('turn.title'), cost, t })
          : null,
      );
    }

    return {
      inject: ['slots', 'locale', 'sessions'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'session-cost: dictionaries');
        const refreshProjections = (id) => ctx.sessions.refreshProjections(id);
        const refreshSessionList = () => ctx.sessions.refresh();
        const SessionCostPillWithRefresh = (props) =>
          h(SessionCostPill, { ...props, refreshProjections, refreshSessionList });
        ctx.slots.inject('conversation.composer.dock', () =>
          ctx.slots.register(
            {
              name: 'conversation.composer.dock',
              id: 'usage',
              // A lower priority shadows the shipped `usage` entry (lowest renders);
              // the same priority would be rejected as a duplicate id.
              priority: -1,
              order: 1,
              locale: NS,
            },
            SessionCostPillWithRefresh,
          ),
        );
        ctx.slots.inject('conversation.chat.assistant-actions', () =>
          ctx.slots.register(
            {
              name: 'conversation.chat.assistant-actions',
              id: 'session-cost-turn',
              order: 5,
              locale: NS,
            },
            TurnCostAction,
          ),
        );
      },
    };
  },
});
