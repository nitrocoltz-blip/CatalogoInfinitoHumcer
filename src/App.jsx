import { useEffect, useMemo, useRef, useState } from "react";
import { COVERS } from "./covers";
import { GAMES, LINKS } from "./data";
import AdminModal from "./AdminModal";
import Calendar from "./Calendar";
import GameEditor from "./GameEditor";
import GitHubSyncModal from "./GitHubSyncModal";
import ImportModal from "./ImportModal";
import { syncCatalogToGitHub } from "./github";
import {
  loadEvents,
  loadAdmin,
  loadSession,
  loadStoredGames,
  saveEvents,
  saveSession,
  saveStoredGames,
} from "./storage";

const PER_PAGE = 12;
const hasLocalCatalog = () => {
  try {
    return localStorage.getItem("humcer_games") !== null;
  } catch {
    return false;
  }
};

const hasLocalEvents = () => {
  try {
    return localStorage.getItem("humcer_events") !== null;
  } catch {
    return false;
  }
};

const STATUS_LABELS = {
  obtenido: "Obtenido",
  completado: "Completado",
  porconseguir: "Por Conseguir",
};

const normalizeGameName = (name) =>
  String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\b(the|game|demo|public test|edition|definitive edition)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const similarity = (a, b) => {
  const left = normalizeGameName(a);
  const right = normalizeGameName(b);
  if (!left || !right) return 0;
  if (left === right) return 1;
  if (left.includes(right) || right.includes(left)) return 0.9;
  const leftWords = new Set(left.split(" "));
  const rightWords = new Set(right.split(" "));
  const intersection = [...leftWords].filter((word) => rightWords.has(word)).length;
  return intersection / Math.max(leftWords.size, rightWords.size);
};

const coverUrls = (appid) => [
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/library_600x900.jpg`,
  `https://cdn.akamai.steamstatic.com/steam/apps/${appid}/library_600x900.jpg`,
  `https://cdn.cloudflare.steamstatic.com/steam/apps/${appid}/header.jpg`,
];

const proxyUrl = (url) => `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`;

async function jsonFetch(url) {
  for (const target of [url, proxyUrl(url)]) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 3000);
    try {
      const response = await fetch(target, {
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (response.ok) return await response.json();
    } catch (error) {
      if (error.name !== "AbortError") {
        console.warn("No se pudo cargar una fuente de portadas:", error);
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }
  return null;
}

function loadImage(src) {
  return new Promise((resolve) => {
    const image = new Image();
    const finish = (loaded) => {
      window.clearTimeout(timeout);
      image.onload = null;
      image.onerror = null;
      resolve(loaded);
    };
    const timeout = window.setTimeout(() => finish(false), 3000);
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = src;
  });
}

function preloadImage(src) {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
}

function SearchIcon() {
  return (
    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="14" cy="10" r="6" />
      <path d="M10 14l-7 7" />
    </svg>
  );
}

function SortIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l9 5v10l-9 5-9-5V7z" />
      <path d="M12 12l9-5M12 12v10M12 12L3 7" />
    </svg>
  );
}

function GameCard({ game, index, failed, isAdmin, onEdit, onImageError }) {
  const source = game.img || COVERS[game.name] || (game.appid ? coverUrls(game.appid)[0] : "");
  const completed = game.status === "completado";
  const wishlist = game.status === "porconseguir";
  const storeUrl =
    game.url ||
    (game.appid
      ? `https://store.steampowered.com/app/${game.appid}`
      : `https://store.steampowered.com/search/?term=${encodeURIComponent(game.name)}`);

  return (
    <article className="card">
      {isAdmin && (
        <button className="edit-game" type="button" onClick={() => onEdit(game)}>
          Editar
        </button>
      )}
      <div className="frame">
        {completed && (
          <div className="check" aria-label="Juego completado">
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 12.5l5 5L20 6.5" />
            </svg>
          </div>
        )}
        <div className="inner">
          {source && !failed ? (
            <img
              src={source}
              alt=""
              width="600"
              height="900"
              loading={index < 4 ? "eager" : "lazy"}
              fetchPriority={index < 2 ? "high" : "auto"}
              decoding="async"
              onError={() => onImageError(game)}
            />
          ) : (
            <div className={source ? "cover-unavailable" : "cover-loading"}>
              {source ? "Portada no disponible" : null}
            </div>
          )}
          <div className="info">
            <h3>{game.name}</h3>
            <div className="plat">{game.platform}</div>
            <div className="row">
              <span className={`st ${game.status}`}>{STATUS_LABELS[game.status]}</span>
              {wishlist && (
                <a className="go" href={storeUrl} target="_blank" rel="noopener noreferrer">
                  Ver en
                  <br />
                  Steam
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
      <span className="gem" aria-hidden="true" />
    </article>
  );
}

export default function App() {
  const [games, setGames] = useState(() => loadStoredGames(GAMES.map((game) => ({ ...game }))));
  const [events, setEvents] = useState(loadEvents);
  const [catalogReady, setCatalogReady] = useState(() => hasLocalCatalog() && hasLocalEvents());
  const [view, setView] = useState("catalog");
  const [isAdmin, setIsAdmin] = useState(loadSession);
  const [adminName, setAdminName] = useState(() => loadSession() ? (loadAdmin()?.username || "Administrador") : "");
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showGitHubSync, setShowGitHubSync] = useState(false);
  const [githubConfig, setGithubConfig] = useState(null);
  const [syncStatus, setSyncStatus] = useState("");
  const [editingGame, setEditingGame] = useState(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [filter, setFilter] = useState("todos");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("recientes");
  const [page, setPage] = useState(1);
  const [platformFilters, setPlatformFilters] = useState([]);
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);
  const [jumpPage, setJumpPage] = useState("1");
  const [failedCovers, setFailedCovers] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem("humcer_failed_covers") || "[]"));
    } catch {
      return new Set();
    }
  });
  const coverCacheRef = useRef({});
  const failedCoversRef = useRef(failedCovers);
  const gamesRef = useRef(games);
  const gridRef = useRef(null);
  gamesRef.current = games;
  failedCoversRef.current = failedCovers;

  useEffect(() => {
    if (!catalogReady) return;
    saveStoredGames(games);
  }, [catalogReady, games]);

  useEffect(() => {
    if (!catalogReady) return;
    saveEvents(events);
  }, [catalogReady, events]);

  useEffect(() => {
    if (!githubConfig || !catalogReady) return undefined;
    setSyncStatus("Guardando en GitHub…");
    const timeout = window.setTimeout(async () => {
      try {
        await syncCatalogToGitHub(githubConfig, games, events);
        setSyncStatus("Guardado en GitHub");
      } catch (error) {
        setSyncStatus(`Error: ${error.message}`);
      }
    }, 900);
    return () => window.clearTimeout(timeout);
  }, [catalogReady, events, games, githubConfig]);

  useEffect(() => {
    try {
      coverCacheRef.current = JSON.parse(localStorage.getItem("humcer_cover_cache") || "{}");
    } catch {
      coverCacheRef.current = {};
    }
  }, []);

  useEffect(() => {
    const needsGames = !hasLocalCatalog();
    const needsEvents = !hasLocalEvents();
    if (!needsGames && !needsEvents) return undefined;
    let cancelled = false;
    fetch(`${import.meta.env.BASE_URL}data/catalog.json`)
      .then((response) => {
        if (!response.ok) throw new Error("No se pudo cargar el catálogo publicado.");
        return response.json();
      })
      .then((catalog) => {
        if (!Array.isArray(catalog.games) || !Array.isArray(catalog.events)) {
          throw new Error("El catálogo publicado tiene un formato no válido.");
        }
        if (cancelled) return;
        if (needsGames) setGames(catalog.games);
        if (needsEvents) setEvents(catalog.events);
        setCatalogReady(true);
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn(error.message);
        setCatalogReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const platforms = useMemo(() => {
    const counts = new Map();
    games.forEach((game) => counts.set(game.platform, (counts.get(game.platform) || 0) + 1));
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b, "es"));
  }, [games]);

  const filteredGames = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const result = games.filter((game) => {
      const matchesQuery =
        !normalizedQuery || `${game.name} ${game.platform}`.toLowerCase().includes(normalizedQuery);
      const matchesStatus = filter === "todos" || game.status === filter;
      const matchesPlatform = !platformFilters.length || platformFilters.includes(game.platform);
      return matchesQuery && matchesStatus && matchesPlatform;
    });

    if (sort === "az") result.sort((a, b) => a.name.localeCompare(b.name, "es"));
    if (sort === "za") result.sort((a, b) => b.name.localeCompare(a.name, "es"));
    return result;
  }, [filter, games, platformFilters, query, sort]);

  const pages = Math.max(1, Math.ceil(filteredGames.length / PER_PAGE));
  const safePage = Math.min(page, pages);
  const visibleGames = filteredGames.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE);
  const coverTargetKey = visibleGames.map((game) => game.name).join("|");
  const calendarCoverKey = events
    .map((event) => event.game)
    .filter(Boolean)
    .filter((name, index, names) => names.indexOf(name) === index)
    .join("|");
  const total = games.filter((game) => game.status !== "porconseguir").length;
  const completed = games.filter((game) => game.status === "completado").length;
  const wishlist = games.filter((game) => game.status === "porconseguir").length;
  const progress = total ? Math.round((completed / total) * 100) : 0;

  useEffect(() => {
    if (page !== safePage) setPage(safePage);
  }, [page, safePage]);

  useEffect(() => {
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;
      if (platformMenuOpen) {
        setPlatformMenuOpen(false);
        document.getElementById("platformToggle")?.focus();
      }
      if (jumpOpen) {
        setJumpOpen(false);
        document.getElementById("jumpButton")?.focus();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [jumpOpen, platformMenuOpen]);

  useEffect(() => {
    let cancelled = false;
    const pending = new Map();

    const findSteamApp = async (name) => {
      const key = normalizeGameName(name);
      if (coverCacheRef.current[key]) return coverCacheRef.current[key];
      if (pending.has(key)) return pending.get(key);
      const request = (async () => {
        const data = await jsonFetch(
          `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(name)}&l=english&cc=US`,
        );
        const candidates = (data?.items || []).filter((item) => item?.id && item?.name);
        if (!candidates.length) return null;
        candidates.sort((a, b) => similarity(name, b.name) - similarity(name, a.name));
        const best = candidates[0];
        if (similarity(name, best.name) < 0.48) return null;
        const result = { appid: Number(best.id), name: best.name };
        coverCacheRef.current[key] = result;
        localStorage.setItem("humcer_cover_cache", JSON.stringify(coverCacheRef.current));
        return result;
      })();
      pending.set(key, request);
      const result = await request;
      pending.delete(key);
      return result;
    };

    const findWikipediaCover = async (name) => {
      const key = `wiki:${normalizeGameName(name)}`;
      if (coverCacheRef.current[key]) return coverCacheRef.current[key];
      const title = encodeURIComponent(name.replace(/\s+\(.*?\)$/g, "").trim());
      const data = await jsonFetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${title}`);
      const source = data?.thumbnail?.source || data?.originalimage?.source || "";
      if (!source) return null;
      const result = { img: source, name: data.title || name };
      coverCacheRef.current[key] = result;
      localStorage.setItem("humcer_cover_cache", JSON.stringify(coverCacheRef.current));
      return result;
    };

    const findWebCover = async (name) => {
      const key = `web:${normalizeGameName(name)}`;
      if (coverCacheRef.current[key]) return coverCacheRef.current[key];
      const query = encodeURIComponent(`${name} video game cover`);
      const data = await jsonFetch(`https://api.openverse.org/v1/images/?q=${query}&license_type=commercial&page_size=5`);
      const result = (data?.results || []).find((item) => item?.thumbnail && item?.url);
      if (!result) return null;
      const cover = {
        img: result.thumbnail,
        source: result.url,
        name: result.title || name,
      };
      coverCacheRef.current[key] = cover;
      localStorage.setItem("humcer_cover_cache", JSON.stringify(coverCacheRef.current));
      return cover;
    };

    const resolveCover = async (game) => {
      if (game.img || COVERS[game.name] || failedCoversRef.current.has(game.name)) return;
      const cached = coverCacheRef.current[normalizeGameName(game.name)];
      let appid = cached?.appid || game.appid;
      if (appid) {
        for (const source of coverUrls(appid)) {
          if (await loadImage(source)) {
            if (!cancelled) {
              setGames((current) =>
                current.map((item) =>
                  item.name === game.name
                    ? { ...item, appid, url: item.url || `https://store.steampowered.com/app/${appid}`, img: source }
                    : item,
                ),
              );
            }
            return;
          }
        }
      }

      const [steam, wiki, web] = await Promise.all([
        appid ? null : findSteamApp(game.name),
        findWikipediaCover(game.name),
        findWebCover(game.name),
      ]);
      if (steam) {
        for (const source of coverUrls(steam.appid)) {
          if (await loadImage(source)) {
            if (!cancelled) {
              setGames((current) =>
                current.map((item) =>
                  item.name === game.name
                    ? { ...item, appid: steam.appid, url: item.url || `https://store.steampowered.com/app/${steam.appid}`, img: source }
                    : item,
                ),
              );
            }
            return;
          }
        }
      }

      if (wiki?.img) {
        if (await loadImage(wiki.img) && !cancelled) {
          setGames((current) =>
            current.map((item) => (item.name === game.name ? { ...item, img: wiki.img } : item)),
          );
          return;
        }
      }

      if (web?.img && await loadImage(web.img)) {
        if (!cancelled) {
          setGames((current) =>
            current.map((item) => (item.name === game.name ? { ...item, img: web.img } : item)),
          );
        }
        return;
      } else if (!cancelled) {
        setFailedCovers((current) => {
          const next = new Set(current).add(game.name);
          localStorage.setItem("humcer_failed_covers", JSON.stringify([...next]));
          return next;
        });
      }
    };

    const currentGames = gamesRef.current;
    const calendarGames = calendarCoverKey
      ? calendarCoverKey.split("|").map((name) => currentGames.find((game) => game.name === name)).filter(Boolean)
      : [];
    const targets = [...calendarGames, ...visibleGames]
      .filter((game, index, items) => items.findIndex((item) => item.name === game.name) === index)
      .filter((game) => !game.img && !COVERS[game.name])
      .slice(0, 12);
    let next = 0;
    const workers = Array.from({ length: Math.min(4, targets.length) }, async () => {
      while (next < targets.length) {
        await resolveCover(targets[next++]);
      }
    });
    Promise.all(workers);

    const nextPageGames = currentGames
      .filter((game) => game.img && !visibleGames.includes(game))
      .slice(0, 4);
    nextPageGames.forEach((game) => preloadImage(game.img));

    return () => {
      cancelled = true;
    };
  }, [calendarCoverKey, coverTargetKey]);

  const updateFilter = (nextFilter) => {
    setFilter(nextFilter);
    setPage(1);
  };

  const goToPage = (nextPage) => {
    setPage(Math.max(1, Math.min(nextPage, pages)));
    gridRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const togglePlatform = (platform) => {
    setPlatformFilters((current) =>
      current.includes(platform) ? current.filter((item) => item !== platform) : [...current, platform],
    );
    setPage(1);
  };

  const submitJump = () => {
    const nextPage = Number.parseInt(jumpPage, 10);
    if (!Number.isFinite(nextPage) || nextPage < 1) return;
    setJumpOpen(false);
    goToPage(nextPage);
  };

  const saveGame = (game) => {
    setGames((current) => {
      const existingIndex = current.findIndex((item) => item.name === editingGame?.name);
      if (existingIndex === -1) return [...current, game];
      return current.map((item, index) => (index === existingIndex ? game : item));
    });
    setEditorOpen(false);
    setEditingGame(null);
  };

  const deleteGame = (game) => {
    setGames((current) => current.filter((item) => item.name !== game.name));
    setEditorOpen(false);
    setEditingGame(null);
  };

  const importGames = (incomingGames) => {
    setGames((current) => {
      const names = new Set(current.map((game) => game.name.toLowerCase()));
      const unique = incomingGames.filter((game) => !names.has(game.name.toLowerCase()));
      return [...current, ...unique];
    });
    setShowImport(false);
  };

  const logout = () => {
    saveSession(false);
    setIsAdmin(false);
    setAdminName("");
  };

  return (
    <>
      <div className="site-controls">
        <div className="view-tabs" aria-label="Secciones">
          <button type="button" className={view === "catalog" ? "active" : ""} onClick={() => setView("catalog")}>Catálogo</button>
          <button type="button" className={view === "calendar" ? "active" : ""} onClick={() => setView("calendar")}>Calendario</button>
        </div>
        {isAdmin ? (
          <div className="admin-status">
            <span>{adminName || "Administrador"}</span>
            <button type="button" onClick={logout}>Cerrar sesión</button>
          </div>
        ) : (
          <button className="admin-login" type="button" onClick={() => setShowAdminLogin(true)}>Iniciar sesión</button>
        )}
      </div>
      <header className="hero">
        <img className="sil sil-left" src={`${import.meta.env.BASE_URL}bulbasaur.png`} alt="" aria-hidden="true" />
        <img className="sil sil-right" src={`${import.meta.env.BASE_URL}bulbasaur.png`} alt="" aria-hidden="true" />
        <div className="hints" aria-hidden="true">
          <span><i>A</i>Seleccionar</span>
          <span><i>X</i>Vista de la caja</span>
          <span><i>Y</i>Modo de selección</span>
          <span><i>B</i>Atrás</span>
        </div>
        <div className="tag">LISTA DE JUEGOS</div>
        <h1>Biblioteca de <b>Humcer</b></h1>
        <p>Estos juegos son los que poseo a mano para jugar y stremear. Si deseas que los juegue comunícate conmigo para poderle dar espacio en los horarios.</p>
        <p>Para ser jugados sin esperar puedes usar los puntos de canal o subscribirte.</p>
        <nav className="links" aria-label="Enlaces de Humcer">
          <a className="btn steam" href={LINKS.steam} target="_blank" rel="noopener noreferrer">Mi perfil de Steam</a>
          <a className="btn discord" href={LINKS.discord} target="_blank" rel="noopener noreferrer">Servidor de Discord</a>
          <a className="btn twitch" href={LINKS.twitch} target="_blank" rel="noopener noreferrer">Volver a Twitch</a>
        </nav>
      </header>

      <main className="wrap">
        {view === "calendar" ? (
          <Calendar
            games={games}
            events={events}
            isAdmin={isAdmin}
            onAddEvent={(event) => setEvents((current) => [...current, event])}
            onDeleteEvent={(id) => setEvents((current) => current.filter((event) => event.id !== id))}
          />
        ) : (
          <>
        <section className="stats" aria-label="Resumen">
          <div className="stat"><strong>{String(total).padStart(2, "0")}</strong><span>Juegos en la lista</span></div>
          <div className="stat"><strong>{String(completed).padStart(2, "0")}</strong><span>Completados</span></div>
          <div className="stat"><strong>{String(wishlist).padStart(2, "0")}</strong><span>Por conseguir (Wishlist)</span></div>
        </section>
        <div className="bar" role="progressbar" aria-label="Progreso de juegos completados" aria-valuemin="0" aria-valuemax="100" aria-valuenow={progress}>
          <div style={{ width: `${progress}%` }} />
        </div>

        <div className="toolbar">
          {isAdmin && (
            <div className="admin-actions">
              <button type="button" className="primary-action compact" onClick={() => { setEditingGame(null); setEditorOpen(true); }}>Añadir juego</button>
              <button type="button" className="secondary-action compact" onClick={() => setShowImport(true)}>Agregar varios juegos</button>
              <button type="button" className="secondary-action compact" onClick={() => setShowGitHubSync(true)}>
                {githubConfig ? "GitHub conectado" : "Guardar en GitHub"}
              </button>
              {syncStatus && <span className={`sync-status${syncStatus.startsWith("Error") ? " error" : ""}`}>{syncStatus}</span>}
            </div>
          )}
          <div className="search">
            <label htmlFor="q"><SearchIcon />Búsqueda</label>
            <input id="q" type="search" placeholder="Buscar Juego..." autoComplete="off" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} />
          </div>

          <div className="filters">
            <label className="sort">
              <SortIcon />
              <span>Ordenar:</span>
              <select aria-label="Ordenar juegos" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
                <option value="recientes">recientes</option>
                <option value="az">A - Z</option>
                <option value="za">Z - A</option>
              </select>
            </label>
            {[
              ["todos", "Todos"],
              ["obtenido", "Obtenidos"],
              ["completado", "Completados"],
              ["porconseguir", "Por Conseguir"],
            ].map(([value, label]) => (
              <button key={value} className="pill" type="button" aria-pressed={filter === value} onClick={() => updateFilter(value)}>
                {label}
              </button>
            ))}
            <button
              className="pill platform-toggle"
              id="platformToggle"
              type="button"
              aria-expanded={platformMenuOpen}
              aria-controls="platformMenu"
              aria-pressed={platformFilters.length > 0}
              onClick={() => setPlatformMenuOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
              <span>Plataforma{platformFilters.length ? ` (${platformFilters.length})` : ""}</span>
            </button>
          </div>

          <div className="platform-menu" id="platformMenu" aria-label="Filtrar por plataforma" hidden={!platformMenuOpen}>
            <div className="platform-menu-header">
              <strong>Filtrar por plataforma</strong>
              <button className="platform-clear" type="button" onClick={() => { setPlatformFilters([]); setPage(1); }}>Limpiar</button>
            </div>
            <div className="platform-options">
              {platforms.map(([platform, count]) => (
                <label className="platform-option" key={platform}>
                  <input type="checkbox" value={platform} checked={platformFilters.includes(platform)} onChange={() => togglePlatform(platform)} />
                  <span>{platform} <small>{count}</small></span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <p className="count">
          {filteredGames.length
            ? `Mostrando ${(safePage - 1) * PER_PAGE + 1}-${(safePage - 1) * PER_PAGE + visibleGames.length} de ${filteredGames.length} juegos`
            : ""}
        </p>
        <div className="grid" ref={gridRef} aria-live="polite">
          {visibleGames.length ? (
            visibleGames.map((game, index) => (
              <GameCard
                key={game.name}
                game={game}
                index={index}
                failed={failedCovers.has(game.name)}
                isAdmin={isAdmin}
                onEdit={(selectedGame) => { setEditingGame(selectedGame); setEditorOpen(true); }}
                onImageError={(failedGame) => setFailedCovers((current) => new Set(current).add(failedGame.name))}
              />
            ))
          ) : (
            <div className="empty">No se encontraron juegos con ese filtro.</div>
          )}
        </div>

        <div className="pager">
          <img className="pager-sil pager-sil-left" src={`${import.meta.env.BASE_URL}bulbasaur-bottom-left.png`} alt="" aria-hidden="true" />
          <div className="pg">
            <button type="button" aria-label="Página anterior" disabled={safePage <= 1} onClick={() => goToPage(safePage - 1)}>◀</button>
            <span>Pag: {safePage}</span>
            <button type="button" aria-label="Página siguiente" disabled={safePage >= pages} onClick={() => goToPage(safePage + 1)}>▶</button>
          </div>
          <div className="jumpbox">
            <button id="jumpButton" className="jump" type="button" aria-label="Ir a una página" aria-expanded={jumpOpen} onClick={() => { setJumpOpen((open) => !open); setJumpPage(String(safePage)); }}>....</button>
            <div className="jp" hidden={!jumpOpen}>
              <input type="number" min="1" max={pages} inputMode="numeric" aria-label="Número de página" value={jumpPage} onChange={(event) => setJumpPage(event.target.value)} onKeyDown={(event) => {
                if (event.key === "Enter") submitJump();
                if (event.key === "Escape") setJumpOpen(false);
              }} />
              <button type="button" onClick={submitJump}>Ir</button>
            </div>
          </div>
          <img className="pager-sil pager-sil-right" src={`${import.meta.env.BASE_URL}bulbasaur-bottom-right.png`} alt="" aria-hidden="true" />
        </div>
          </>
        )}
      </main>

      <footer>&copy; Copyright. Creado por Nitrocolt</footer>
      {showAdminLogin && (
        <AdminModal
          onClose={() => setShowAdminLogin(false)}
          onLogin={(name) => {
            setAdminName(name);
            setIsAdmin(true);
            setShowAdminLogin(false);
          }}
        />
      )}
      {editorOpen && (
        <GameEditor
          game={editingGame}
          onClose={() => { setEditorOpen(false); setEditingGame(null); }}
          onSave={saveGame}
          onDelete={deleteGame}
        />
      )}
      {showImport && <ImportModal onClose={() => setShowImport(false)} onImport={importGames} />}
      {showGitHubSync && (
        <GitHubSyncModal
          onClose={() => setShowGitHubSync(false)}
          onConnect={(config) => {
            setGithubConfig(config);
            setShowGitHubSync(false);
          }}
        />
      )}
    </>
  );
}
