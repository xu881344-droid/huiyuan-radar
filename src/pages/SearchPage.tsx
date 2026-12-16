import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ChevronLeft, Clock, Flame, Search, X } from 'lucide-react';
import { ServiceRow } from '../components/ServiceRow';
import { CATEGORIES, HOT_SEARCHES, getCategoryMeta } from '../data/editorial';
import { searchServices } from '../lib/selectors';
import { useAppStore } from '../state/AppStore';

const HISTORY_KEY = 'huiyuan.search.history.v1';

function readHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is string => typeof item === 'string').slice(0, 6);
  } catch {
    return [];
  }
}

export function SearchPage() {
  const { catalog } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [history, setHistory] = useState<string[]>(readHistory);
  const services = useMemo(
    () => [...(catalog?.services ?? [])].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)),
    [catalog],
  );

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  const results = useMemo(() => searchServices(services, query), [services, query]);
  const hasQuery = query.trim().length > 0;

  const remember = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    setHistory((prev) => [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 6));
  };

  const applyQuery = (value: string, save = true) => {
    setQuery(value);
    if (save) remember(value);
    inputRef.current?.focus();
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    remember(query);
  };

  const goBack = () => {
    if (location.key && location.key !== 'default') navigate(-1);
    else navigate('/');
  };

  const categoryTile = (id: string) => {
    const meta = getCategoryMeta(id);
    return { id, meta };
  };

  return (
    <div className="page search-page">
      <header className="search-topbar">
        <button type="button" className="nav-circle" onClick={goBack} aria-label="返回">
          <ChevronLeft size={22} />
        </button>
        <form className="search-field search-field--top" onSubmit={handleSubmit} role="search">
          <Search size={17} aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索应用、会员或订阅类型"
            aria-label="搜索应用、会员或订阅类型"
            enterKeyHint="search"
            autoComplete="off"
          />
          {hasQuery && (
            <button type="button" className="search-field__clear" onClick={() => setQuery('')} aria-label="清空搜索">
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </form>
        <button
          type="button"
          className="search-cancel"
          onClick={() => {
            if (hasQuery) setQuery('');
            else goBack();
          }}
        >
          {hasQuery ? '取消' : '返回'}
        </button>
      </header>

      {!hasQuery ? (
        <div className="search-discovery">
          {history.length > 0 && (
            <section className="search-section" aria-labelledby="recent-title">
              <div className="search-section__head">
                <h2 id="recent-title">
                  <Clock size={15} aria-hidden="true" /> 最近搜索
                </h2>
                <button type="button" className="inline-link inline-link--muted" onClick={() => setHistory([])}>
                  清空
                </button>
              </div>
              <div className="search-chip-wrap">
                {history.map((item) => (
                  <button key={item} type="button" className="search-chip" onClick={() => applyQuery(item, false)}>
                    {item}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section className="search-section" aria-labelledby="hot-title">
            <div className="search-section__head">
              <h2 id="hot-title">
                <Flame size={15} aria-hidden="true" /> 热门搜索
              </h2>
            </div>
            <div className="search-chip-wrap">
              {HOT_SEARCHES.map((item, index) => (
                <button
                  key={item}
                  type="button"
                  className={`search-chip ${index < 3 ? 'search-chip--hot' : ''}`}
                  onClick={() => applyQuery(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </section>

          <section className="search-section" aria-labelledby="browse-title">
            <div className="search-section__head">
              <h2 id="browse-title">按分类找</h2>
            </div>
            <div className="search-cats">
              {CATEGORIES.filter((item) => item.id !== 'all').map((meta) => (
                <button
                  key={meta.id}
                  type="button"
                  className="search-cat"
                  onClick={() => applyQuery(meta.label)}
                >
                  <span className="search-cat__icon" style={{ color: meta.color, background: meta.soft }}>
                    <meta.icon size={19} aria-hidden="true" />
                  </span>
                  <span className="search-cat__text">
                    <strong>{meta.fullLabel}</strong>
                    <small>{meta.description}</small>
                  </span>
                </button>
              ))}
            </div>
          </section>

          <p className="footnote">支持搜索应用名、开发者、会员方案、订阅类型（如「学生」「家庭」「含TV」）。</p>
        </div>
      ) : (
        <div className="search-results">
          <div className="search-results__head">
            <h1>
              {results.length > 0 ? (
                <>
                  找到 <strong>{results.length}</strong> 个相关会员
                </>
              ) : (
                '没有找到相关会员'
              )}
            </h1>
            <p>
              搜索「<span>{query.trim()}</span>」
            </p>
          </div>

          {results.length > 0 ? (
            <div className="app-list">
              {results.map((match) => {
                const hint =
                  match.matchedPlans.length > 0 ? (
                    <>
                      <span className="hint-label">匹配方案</span>
                      {match.matchedPlans
                        .slice(0, 2)
                        .map((plan) => plan.name)
                        .join(' / ')}
                      {match.matchedPlans.length > 2 ? ` 等 ${match.matchedPlans.length} 个` : ''}
                    </>
                  ) : undefined;
                return (
                  <ServiceRow
                    key={match.service.id}
                    service={match.service}
                    hint={hint}
                    onOpen={() => remember(query)}
                  />
                );
              })}
            </div>
          ) : (
            <div className="search-empty">
              <div className="search-empty__icon">
                <Search size={24} aria-hidden="true" />
              </div>
              <h2>换个关键词试试</h2>
              <p>可以搜索应用名，也可以试试「学生」「家庭」「年卡」「含TV」等订阅类型。</p>
              <div className="search-chip-wrap search-empty__chips">
                {HOT_SEARCHES.slice(0, 6).map((item) => (
                  <button key={item} type="button" className="search-chip" onClick={() => applyQuery(item)}>
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="footnote">价格库随官方公开信息更新，最终价格以应用内结算页为准。</p>
        </div>
      )}
    </div>
  );
}
