import { useEffect, useMemo, useState } from 'react';
import { Bell, Trash2 } from 'lucide-react';
import { getKindMeta } from '../data/editorial';
import { money, planPriceText, roundMoney } from '../lib/format';
import { getPlan } from '../lib/selectors';
import { useAppStore } from '../state/AppStore';
import { AppIcon } from './AppIcon';
import { Sheet } from './Sheet';

export function TargetPriceSheet() {
  const { alertTarget, catalog, closeTargetSheet, getWatchEntry, setTargetPrice, showToast } = useAppStore();
  const service = catalog?.services.find((item) => item.id === alertTarget?.serviceId) ?? null;
  const plan = getPlan(service, alertTarget?.planId);
  const entry = alertTarget ? getWatchEntry(alertTarget.serviceId) : undefined;
  const [input, setInput] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!alertTarget) return;
    setInput(entry?.targetPrice != null ? String(entry.targetPrice) : '');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alertTarget?.serviceId, alertTarget?.planId]);

  const quickTargets = useMemo(() => {
    if (!plan) return [];
    const factors = [0.9, 0.8, 0.7];
    const values = factors.map((f) => roundMoney(plan.price * f)).filter((v) => v > 0 && v < plan.price);
    return Array.from(new Set(values));
  }, [plan]);

  const parsed = Number(input);
  const valid = input.trim().length > 0 && Number.isFinite(parsed) && parsed > 0 && parsed < 100000;
  const reachesNow = valid && plan ? parsed >= plan.price : false;

  const handleSave = () => {
    if (!service || !plan) return;
    if (!valid) {
      setError('请输入大于 0 的目标价');
      return;
    }
    const ok = setTargetPrice(service.id, plan.id, roundMoney(parsed));
    if (!ok) {
      setError('保存失败，请稍后重试');
      return;
    }
    showToast(
      reachesNow ? `提醒已设置 · 当前价已满足目标价 ${money(parsed)}` : `已设置到价提醒 · 目标价 ${money(parsed)}`,
      'success',
    );
    closeTargetSheet();
  };

  const handleRemove = () => {
    if (!service || !plan) return;
    setTargetPrice(service.id, plan.id, null);
    showToast('已移除到价提醒');
    closeTargetSheet();
  };

  return (
    <Sheet
      open={Boolean(alertTarget)}
      onClose={closeTargetSheet}
      eyebrow="PRICE ALERT"
      title="设置到价提醒"
      footer={
        service && plan ? (
          <div className="sheet-actions">
            {entry?.targetPrice != null && service.id === entry.serviceId && entry.planId === plan.id ? (
              <button type="button" className="btn btn--ghost btn--danger btn--icon" onClick={handleRemove}>
                <Trash2 size={16} aria-hidden="true" />
                移除提醒
              </button>
            ) : null}
            <button type="button" className="btn btn--primary btn--grow" onClick={handleSave} disabled={!input.trim()}>
              <Bell size={16} aria-hidden="true" />
              保存提醒
            </button>
          </div>
        ) : undefined
      }
    >
      {!service || !plan ? (
        <div className="sheet-empty">
          <p>这个方案已经不在当前价格库里了，请返回后重新选择。</p>
        </div>
      ) : (
        <>
          <div className="target-app">
            <AppIcon service={service} size={48} eager />
            <div className="target-app__info">
              <div className="target-app__name">{service.name}</div>
              <div className="target-app__plan">{plan.name}</div>
              <div className="target-app__kind">{getKindMeta(plan.kind).fullLabel}</div>
            </div>
            <div className="target-app__price">
              <span className="target-app__price-label">当前价</span>
              <strong>{planPriceText(plan)}</strong>
            </div>
          </div>

          <div className="target-field">
            <label htmlFor="target-price-input" className="field-label">
              目标价
            </label>
            <div className={`target-input ${error ? 'has-error' : ''}`}>
              <span className="target-input__currency">¥</span>
              <input
                id="target-price-input"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.1"
                autoFocus
                placeholder={`输入低于 ${money(plan.price)} 的价格`}
                value={input}
                onChange={(event) => {
                  setInput(event.target.value);
                  if (error) setError('');
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleSave();
                }}
                aria-describedby="target-price-help"
              />
              <span className="target-input__unit">/{plan.cycle === 'year' ? '年' : plan.cycle === 'quarter' ? '季' : '月'}</span>
            </div>
            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : (
              <p id="target-price-help" className="field-help">
                {reachesNow
                  ? '当前价格已经达到或低于这个目标价，保存后会立即标记为「已达目标价」。'
                  : `低于当前价 ${money(plan.price)}，达到时会在关注清单与今日页提示你。`}
              </p>
            )}
          </div>

          {quickTargets.length > 0 && (
            <div className="quick-targets">
              <span className="quick-targets__label">快速选择</span>
              <div className="quick-targets__list">
                {quickTargets.map((value, index) => (
                  <button
                    key={value}
                    type="button"
                    className={`quick-chip ${input === String(value) ? 'is-active' : ''}`}
                    onClick={() => {
                      setInput(String(value));
                      setError('');
                    }}
                  >
                    {index === 0 ? '9 折' : index === 1 ? '8 折' : '7 折'} · {money(value)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {entry?.targetPrice != null && entry.planId === plan.id && (
            <div className="target-existing">
              <Bell size={14} aria-hidden="true" />
              已设置目标价 {money(entry.targetPrice)}
              {plan.price <= entry.targetPrice && <span className="target-existing__hit">已达目标价</span>}
            </div>
          )}

          <div className="target-note">
            <p>到价提醒在应用内生效：打开应用、刷新价格库或重新回到前台时会检查一次。系统级推送将在接入服务端后支持。</p>
          </div>
        </>
      )}
    </Sheet>
  );
}
