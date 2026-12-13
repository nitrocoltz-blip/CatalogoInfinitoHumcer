import { useEffect, useState } from "react";

const EMPTY_GAME = {
  name: "",
  platform: "Steam",
  status: "obtenido",
  img: "",
  url: "",
  appid: "",
  genre: "",
  releaseDate: "",
  playTime: "",
  description: "",
};

export default function ImportModal({ onClose, onImport }) {
  const [games, setGames] = useState([{ id: crypto.randomUUID(), ...EMPTY_GAME }]);
  const [error, setError] = useState("");

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const updateGame = (id, field, value) => {
    setGames((current) => current.map((game) => (
      game.id === id ? { ...game, [field]: value } : game
    )));
  };

  const addGame = () => {
    setGames((current) => [...current, { id: crypto.randomUUID(), ...EMPTY_GAME }]);
  };

  const removeGame = (id) => {
    setGames((current) => current.length === 1
      ? current
      : current.filter((game) => game.id !== id));
  };

  const submit = (event) => {
    event.preventDefault();
    const incomplete = games.find((game) => !game.name.trim() || !game.platform.trim());
    if (incomplete) {
      setError("Cada juego necesita un nombre y una plataforma.");
      return;
    }
    onImport(games.map(({ id, ...game }) => ({
      ...game,
      name: game.name.trim(),
      platform: game.platform.trim(),
      appid: game.appid ? Number(game.appid) : "",
    })));
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal import-modal" role="dialog" aria-modal="true" aria-labelledby="import-title">
        <button className="modal-close" type="button" aria-label="Cerrar" onClick={onClose}>×</button>
        <p className="modal-kicker">Añadir varios juegos</p>
        <h2 id="import-title">Agregar juegos por separado</h2>
        <p className="modal-copy">Completa los datos de cada juego. Puedes añadir tantas filas como necesites.</p>
        <form onSubmit={submit}>
          <div className="batch-games">
            {games.map((game, index) => (
              <fieldset className="batch-game" key={game.id}>
                <legend>Juego {index + 1}</legend>
                <div className="form-grid">
                  <label className="wide">
                    Nombre *
                    <input value={game.name} onChange={(event) => updateGame(game.id, "name", event.target.value)} placeholder="Nombre del juego" required />
                  </label>
                  <label>
                    Plataforma *
                    <input value={game.platform} onChange={(event) => updateGame(game.id, "platform", event.target.value)} list="batch-platform-list" required />
                  </label>
                  <label>
                    Estado *
                    <select value={game.status} onChange={(event) => updateGame(game.id, "status", event.target.value)}>
                      <option value="obtenido">Obtenido</option>
                      <option value="completado">Completado</option>
                      <option value="porconseguir">Por conseguir</option>
                    </select>
                  </label>
                  <label>
                    Género
                    <input value={game.genre} onChange={(event) => updateGame(game.id, "genre", event.target.value)} placeholder="Aventura, RPG…" />
                  </label>
                  <label>
                    Fecha de lanzamiento
                    <input type="date" value={game.releaseDate} onChange={(event) => updateGame(game.id, "releaseDate", event.target.value)} />
                  </label>
                  <label>
                    Tiempo de juego
                    <input value={game.playTime} onChange={(event) => updateGame(game.id, "playTime", event.target.value)} placeholder="Ej. 20 horas" />
                  </label>
                  <label>
                    App ID de Steam
                    <input type="number" min="1" value={game.appid} onChange={(event) => updateGame(game.id, "appid", event.target.value)} placeholder="Opcional" />
                  </label>
                  <label className="wide">
                    URL de la portada
                    <input type="url" value={game.img} onChange={(event) => updateGame(game.id, "img", event.target.value)} placeholder="https://…/portada.jpg" />
                  </label>
                  <label className="wide">
                    URL de la tienda
                    <input type="url" value={game.url} onChange={(event) => updateGame(game.id, "url", event.target.value)} placeholder="https://…" />
                  </label>
                  <label className="wide">
                    Descripción
                    <textarea rows="3" value={game.description} onChange={(event) => updateGame(game.id, "description", event.target.value)} placeholder="Notas, modalidades o descripción." />
                  </label>
                </div>
                {games.length > 1 && (
                  <button type="button" className="remove-batch-game" onClick={() => removeGame(game.id)}>
                    Eliminar este juego
                  </button>
                )}
              </fieldset>
            ))}
          </div>
          <datalist id="batch-platform-list">
            <option value="Steam" />
            <option value="Epic Games" />
            <option value="EA" />
            <option value="Nintendo Switch" />
          </datalist>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="batch-actions">
            <button type="button" className="secondary-action" onClick={addGame}>Añadir otro juego</button>
            <div>
              <button type="button" className="secondary-action" onClick={onClose}>Cancelar</button>
              <button type="submit" className="primary-action">Agregar {games.length} {games.length === 1 ? "juego" : "juegos"}</button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
