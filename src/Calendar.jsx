import { useMemo, useState } from "react";

const DAY_NAMES = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const STATUS_LABELS = {
  obtenido: "Obtenido",
  completado: "Completado",
  porconseguir: "Por conseguir",
};

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthDays(viewDate) {
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const first = new Date(year, month, 1);
  const mondayOffset = (first.getDay() + 6) % 7;
  const start = new Date(year, month, 1 - mondayOffset);
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

export default function Calendar({ games, events, isAdmin, onAddEvent, onDeleteEvent }) {
  const [viewDate, setViewDate] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [gameName, setGameName] = useState("");
  const [gameSearch, setGameSearch] = useState("");
  const [time, setTime] = useState("20:00");
  const [notes, setNotes] = useState("");
  const [draggedGame, setDraggedGame] = useState("");
  const [dropDate, setDropDate] = useState("");
  const days = useMemo(() => monthDays(viewDate), [viewDate]);
  const selectedEvents = events.filter((event) => event.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time));
  const monthLabel = new Intl.DateTimeFormat("es", { month: "long", year: "numeric" }).format(viewDate);
  const gameMatches = useMemo(() => {
    const search = gameSearch.trim().toLowerCase();
    if (!search) return games.slice(0, 8);
    return games
      .filter((game) => `${game.name} ${game.platform}`.toLowerCase().includes(search))
      .slice(0, 8);
  }, [gameSearch, games]);
  const selectedGame = games.find((game) => game.name === gameName);
  const gameByName = (name) => games.find((game) => game.name === name);

  const moveMonth = (amount) => {
    setViewDate((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1));
  };

  const submit = (event) => {
    event.preventDefault();
    if (!title.trim()) return;
    onAddEvent({
      id: crypto.randomUUID(),
      date: selectedDate,
      title: title.trim(),
      game: gameName,
      time,
      notes: notes.trim(),
    });
    setTitle("");
    setGameName("");
    setGameSearch("");
    setNotes("");
    setShowForm(false);
  };

  const addDraggedGame = (date, game) => {
    if (!game) return;
    onAddEvent({
      id: crypto.randomUUID(),
      date,
      title: `Stream: ${game.name}`,
      game: game.name,
      time: "20:00",
      notes: "",
    });
    setSelectedDate(date);
  };

  const handleDrop = (event, date) => {
    event.preventDefault();
    const gameNameFromDrop = event.dataTransfer.getData("text/plain") || draggedGame;
    const game = games.find((item) => item.name === gameNameFromDrop);
    addDraggedGame(date, game);
    setDraggedGame("");
    setDropDate("");
  };

  return (
    <section className="calendar-section">
      <div className="section-heading">
        <div>
          <p className="modal-kicker">Planificación de streams</p>
          <h2>Calendario de juegos</h2>
        </div>
        {isAdmin && (
          <button className="primary-action compact" type="button" onClick={() => setShowForm((open) => !open)}>
            {showForm ? "Cerrar formulario" : "Programar evento"}
          </button>
        )}
      </div>

      {isAdmin && (
        <section className="drag-games" aria-label="Juegos para arrastrar al calendario">
          <div>
            <p className="modal-kicker">Planificación rápida</p>
            <h3>Arrastra un juego a un día</h3>
          </div>
          <label className="drag-game-search">
            Buscar juego
            <input
              type="search"
              value={gameSearch}
              onChange={(event) => setGameSearch(event.target.value)}
              placeholder="Nombre o plataforma"
            />
          </label>
          <div className="drag-game-list">
            {gameMatches.length ? gameMatches.map((game) => (
              <button
                type="button"
                className={`drag-game${draggedGame === game.name ? " dragging" : ""}`}
                draggable
                key={game.name}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "copy";
                  event.dataTransfer.setData("text/plain", game.name);
                  setDraggedGame(game.name);
                }}
                onDragEnd={() => {
                  setDraggedGame("");
                  setDropDate("");
                }}
                onClick={() => {
                  setGameName(game.name);
                  setGameSearch(game.name);
                  setShowForm(true);
                }}
                title="Arrastra este juego a un día del calendario"
              >
                {game.img ? <img src={game.img} alt="" /> : <span className="drag-game-placeholder" aria-hidden="true">JUEGO</span>}
                <span>
                  <strong>{game.name}</strong>
                  <small>{game.platform}</small>
                  <em>{STATUS_LABELS[game.status]}</em>
                </span>
              </button>
            )) : <p className="no-game-results">No se encontraron juegos.</p>}
          </div>
          <p className="drag-help">También puedes tocar un juego para abrir el formulario manual.</p>
        </section>
      )}

      {showForm && isAdmin && (
        <form className="event-form" onSubmit={submit}>
          <label>
            Fecha
            <input type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} required />
          </label>
          <label>
            Título *
            <input value={title} onChange={(event) => setTitle(event.target.value)} required />
          </label>
          <label>
            Juego
            <input
              type="search"
              value={gameSearch}
              onChange={(event) => {
                setGameSearch(event.target.value);
                if (gameName && event.target.value !== gameName) setGameName("");
              }}
              placeholder="Buscar por nombre o plataforma"
              list="calendar-game-list"
              autoComplete="off"
            />
            <datalist id="calendar-game-list">
              {gameMatches.map((game) => <option key={game.name} value={game.name}>{game.platform}</option>)}
            </datalist>
            {gameSearch && (
              <div className="game-search-results">
                {gameMatches.length ? gameMatches.map((game) => (
                  <button
                    type="button"
                    key={game.name}
                    className={gameName === game.name ? "selected" : ""}
                    onClick={() => {
                      setGameName(game.name);
                      setGameSearch(game.name);
                    }}
                  >
                    <span>{game.name}</span>
                    <small>{game.platform}</small>
                  </button>
                )) : <span className="no-game-results">No se encontraron juegos.</span>}
              </div>
            )}
            {selectedGame && (
              <div className="selected-game-preview">
                {selectedGame.img ? <img src={selectedGame.img} alt="" /> : <span aria-hidden="true">JUEGO</span>}
                <div>
                  <strong>{selectedGame.name}</strong>
                  <small>{selectedGame.platform} · {STATUS_LABELS[selectedGame.status]}</small>
                  {selectedGame.genre && <em>{selectedGame.genre}</em>}
                </div>
              </div>
            )}
          </label>
          <label>
            Hora
            <input type="time" value={time} onChange={(event) => setTime(event.target.value)} required />
          </label>
          <label className="wide">
            Notas
            <textarea rows="3" value={notes} onChange={(event) => setNotes(event.target.value)} />
          </label>
          <button className="primary-action" type="submit">Guardar evento</button>
        </form>
      )}

      <div className="calendar-layout">
        <div className="calendar-card">
          <div className="calendar-toolbar">
            <button type="button" aria-label="Mes anterior" onClick={() => moveMonth(-1)}>◀</button>
            <h3>{monthLabel}</h3>
            <button type="button" aria-label="Mes siguiente" onClick={() => moveMonth(1)}>▶</button>
          </div>
          <div className="calendar-grid" role="grid" aria-label={monthLabel}>
            {DAY_NAMES.map((day) => <div className="calendar-day-name" key={day}>{day}</div>)}
            {days.map((date) => {
              const key = toDateKey(date);
              const dayEvents = events.filter((event) => event.date === key);
              const outside = date.getMonth() !== viewDate.getMonth();
              return (
                <button
                  className={`calendar-day${outside ? " outside" : ""}${key === selectedDate ? " selected" : ""}${dropDate === key ? " drop-target" : ""}`}
                  type="button"
                  key={key}
                  onClick={() => setSelectedDate(key)}
                  onDragOver={(event) => {
                    if (!isAdmin || !draggedGame) return;
                    event.preventDefault();
                    event.dataTransfer.dropEffect = "copy";
                    setDropDate(key);
                  }}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget)) setDropDate("");
                  }}
                  onDrop={(event) => handleDrop(event, key)}
                  aria-label={`${date.toLocaleDateString("es")}, ${dayEvents.length} eventos`}
                >
                  <span>{date.getDate()}</span>
                  {dayEvents.slice(0, 2).map((event) => {
                    const game = gameByName(event.game);
                    return (
                      <span className="calendar-event-chip" key={event.id}>
                        {game?.img && <img src={game.img} alt="" />}
                        <small>{event.time} · {game?.name || event.title}</small>
                      </span>
                    );
                  })}
                  {dayEvents.length > 2 && <small>+{dayEvents.length - 2} más</small>}
                </button>
              );
            })}
          </div>
        </div>

        <aside className="agenda">
          <p className="modal-kicker">Agenda</p>
          <h3>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}</h3>
          {selectedEvents.length ? selectedEvents.map((event) => {
            const game = gameByName(event.game);
            return (
              <article className="agenda-event" key={event.id}>
                {game?.img ? <img className="agenda-cover" src={game.img} alt="" /> : <span className="agenda-cover-placeholder" aria-hidden="true">JUEGO</span>}
                <div className="agenda-event-content">
                  <strong>{event.time}</strong>
                  <h4>{game?.name || event.title}</h4>
                  {game && <p>{game.platform} · {STATUS_LABELS[game.status]}</p>}
                  {game?.genre && <span className="agenda-genre">{game.genre}</span>}
                  {event.notes && <p>{event.notes}</p>}
                </div>
                {isAdmin && <button type="button" aria-label={`Eliminar ${event.title}`} onClick={() => onDeleteEvent(event.id)}>×</button>}
              </article>
            );
          }) : <p className="empty-agenda">No hay eventos programados para este día.</p>}
        </aside>
      </div>
    </section>
  );
}
