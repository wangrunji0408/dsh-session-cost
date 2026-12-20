# Session cost

Shows estimated money instead of tokens in two places:

- the session-total pill under the composer (it replaces the built-in token pill
  and includes the cost of every local subagent descendant);
- a new per-turn badge in each finished assistant message's action row (this
  still covers only the current Session's turn).

## Install

Requires DSH `^0.3.0-rc.2` (tested with `0.3.0-rc.4`).

Install the packaged bundle into a DSH profile:

```sh
dsh plugin --profile <profile> add ./local-session-cost-1.2.1.tgz
```

The tarball is attached to the
[v1.2.1 release](https://github.com/wangrunji0408/dsh-session-cost/releases/tag/v1.2.1).
To work from a checkout instead:

```sh
git clone https://github.com/wangrunji0408/dsh-session-cost.git
dsh plugin --profile <profile> add ./dsh-session-cost
```

With HMR enabled the bundle applies immediately; otherwise restart the profile.

## What it does

The composer footer normally shows a pill like `35.1M tok · 缓存命中 99%`. This
plugin registers the same `conversation.composer.dock` cell (`usage`), so the
pill becomes `¥2.10 · 缓存命中 99%` instead. Clicking either badge opens a
dialog with the cost of each token class:

| Row | Tokens priced with |
| --- | --- |
| Cached input | `cacheReadTokens` at the cache-hit rate |
| Uncached input | `uncachedInputTokens` at the input rate |
| Cache write (only when non-zero) | `cacheWriteTokens` at the cache-write rate |
| Output | `outputTokens` at the output rate |

The session total adds the built-in `tokenUsage` of the current Session to the
own usage of every local descendant found through the `subagentCatalog`
projection. A line in its dialog shows how much of the total comes from those
subagents, the pill says `含子代理` / `incl. subagents` once any of them is
included, and its dialog warns when another descendant's usage is not loaded
yet. Forked children inherit their parent's log, so the plugin's Host half also
registers `sessionCostOwnUsage`, a projection that counts only events after the
fork-inherited prefix. That prevents inherited parent history from being priced
a second time. The per-turn badge keeps using only the current Session's
turn-tail `tokenUsage`. The plugin adds no model requests and writes no session
events.

The per-turn badge is registered in `conversation.chat.assistant-actions`, so it
renders at the end of the action row: after the built-in `用量 x tok` and the
message time. The clock sits inside the shipped usage wrapper, so a slot cannot
place the money between the count and the time. The built-in `用量 x tok`
label itself is part of the shipped turn-tail renderer and is not replaceable
through a slot: shadowing that renderer would also remove its child slots (action
cards, deliverables, plan and schedule cards, message feedback). To hide the
built-in label while keeping the per-turn money badge, set
**Settings → General → Performance & usage** to **Compact**; the trade-off is
that the composer activity pill then shows only speed.

## Prices

Prices are DeepSeek official list prices for `deepseek-flash` (CNY per 1M
tokens, 2026-12):

| Period | Cache-hit input | Cache-miss input | Output |
| --- | --- | --- | --- |
| Peak | ¥0.04 | ¥2 | ¥8 |
| Off-peak | ¥0.02 | ¥1 | ¥4 |

**Off-peak is the default.** The dialog's **按闲时价（半价）** /
**Off-peak price (half)** switch toggles between the two tables; the current
choice is stored in this browser under `dsh.sessionCost.priceMode` (`offPeak`
or `peak`) and shared by every badge on the page.

To use another model or a proxy's rates, edit the `PRICING` object at the top of
`client.js` and reload the page. The token projections are aggregated, so one
table covers every model used in a session or turn.

## Limitations

- The figure is an estimate, not a bill. It does not know the model route, the
  proxy's actual prices, discounts, or the exact time each request ran.
- Peak/off-peak is a manual switch. A session or turn that spans both periods is
  shown entirely at the selected rate.
- The built-in per-turn `用量 x tok` label remains; see above for why and for
  the Compact workaround.
- Subagents without a local Session (the `external` catalog mode) expose no
  usage to this plugin and are not included in the total.
- The per-turn badge does not include subagent usage; only the bottom session
  total does.
- Turning the plugin off restores the shipped composer pill and removes the
  per-turn money badge.
