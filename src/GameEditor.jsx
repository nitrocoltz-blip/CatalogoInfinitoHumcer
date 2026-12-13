import { useEffect, useState } from "react";

const EMPTY_GAME = {
  name: "",
  platform: "Steam",
  status: "obtenido",
  img: "",
  url: "",
  appid: "",
  description: "",
  genre: "",
  releaseDate: "",
  playTime: "",
};

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("No se pudo leer la imagen."));
    reader.readAsDataURL(file);
  });
}

export default function GameEditor({ game, onClose, onSave, onDelete }) {
  const [form, setForm] = useState(() => ({ ...EMPTY_GAME, ...(game || {}) }));
  const [error, setError] = useState("");
  const [imageMode, setImageMode] = useState("upload");

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = (event) => {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("El nombre del juego es obligatorio.");
      return;
    }
    onSave({
      ...form,
      name: form.name.trim(),
      platform: form.platform.trim(),
      appid: form.appid ? Number(form.appid) : "",
    });
  };

  const uploadImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("El archivo seleccionado no es una imagen.");
      return;
    }
    if (file.size > 2_500_000) {
      setError("La imagen debe pesar menos de 2.5 MB.");
      return;
    }
    try {
      const image = await readFileAsDataUrl(file);
      setForm((current) => ({ ...current, img: image }));
      setError("");
    } catch (uploadError) {
      setError(uploadError.message);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal editor-modal" role="dialog" aria-modal="true" aria-labelledby="game-editor-title">
        <button className="modal-close" type="button" aria-label="Cerrar" onClick={onClose}>×</button>
        <p className="modal-kicker">{game ? "Editar catálogo" : "Nuevo juego"}</p>
        <h2 id="game-editor-title">{game ? "Actualizar juego" : "Añadir juego"}</h2>
        <p className="modal-copy">Completa lo esencial primero. Los demás datos son opcionales.</p>
        <form onSubmit={submit}>
          <fieldset className="form-section">
            <legend><span>1</span> Datos principales</legend>
            <div className="form-grid">
              <label className="wide">
                Nombre del juego *
                <input value={form.name} onChange={update("name")} placeholder="Ej. Hollow Knight" required autoFocus />
                <span className="field-help">Este nombre aparecerá en el catálogo.</span>
              </label>
              <label>
                Plataforma *
                <input value={form.platform} onChange={update("platform")} list="platform-list" required />
                <datalist id="platform-list">
                  <option value="Steam" />
                  <option value="Epic Games" />
                  <option value="EA" />
                  <option value="Nintendo Switch" />
                </datalist>
              </label>
              <label>
                Estado actual *
                <select value={form.status} onChange={update("status")}>
                  <option value="obtenido">Obtenido</option>
                  <option value="completado">Completado</option>
                  <option value="porconseguir">Por conseguir</option>
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend><span>2</span> Portada</legend>
            <div className="cover-editor">
              <div className="cover-preview">
                {form.img ? <img src={form.img} alt={`Vista previa de ${form.name || "la portada"}`} /> : <span>Vista previa<br />de la portada</span>}
              </div>
              <div className="cover-controls">
                <div className="image-mode-tabs" role="group" aria-label="Método para añadir portada">
                  <button type="button" className={imageMode === "upload" ? "active" : ""} onClick={() => setImageMode("upload")}>Subir foto</button>
                  <button type="button" className={imageMode === "url" ? "active" : ""} onClick={() => setImageMode("url")}>Usar enlace</button>
                </div>
                {imageMode === "upload" ? (
                  <label className="upload-zone">
                    <input type="file" accept="image/*" onChange={uploadImage} />
                    <strong>Seleccionar imagen</strong>
                    <span>JPG, PNG o WEBP · Máximo 2.5 MB</span>
                  </label>
                ) : (
                  <label>
                    URL de la portada
                    <input type="url" value={form.img} onChange={update("img")} placeholder="https://…/portada.jpg" />
                  </label>
                )}
                {form.img && (
                  <button type="button" className="remove-image" onClick={() => setForm((current) => ({ ...current, img: "" }))}>Quitar portada</button>
                )}
              </div>
            </div>
          </fieldset>

          <fieldset className="form-section">
            <legend><span>3</span> Información adicional</legend>
            <div className="form-grid">
              <label>
                Género
                <input value={form.genre} onChange={update("genre")} placeholder="Aventura, RPG…" />
              </label>
              <label>
                Fecha de lanzamiento
                <input type="date" value={form.releaseDate} onChange={update("releaseDate")} />
              </label>
              <label>
                Tiempo de juego
                <input value={form.playTime} onChange={update("playTime")} placeholder="Ej. 20 horas" />
              </label>
              <label>
                App ID de Steam
                <input type="number" min="1" value={form.appid} onChange={update("appid")} placeholder="Opcional" />
              </label>
              <label className="wide">
                URL de la tienda
                <input type="url" value={form.url} onChange={update("url")} placeholder="https://…" />
              </label>
              <label className="wide">
                Descripción o notas
                <textarea rows="4" value={form.description} onChange={update("description")} placeholder="Describe el juego, modalidades o notas para stream." />
              </label>
            </div>
          </fieldset>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="modal-actions">
            {game && (
              <button type="button" className="danger-action" onClick={() => {
                if (window.confirm(`¿Eliminar "${game.name}" del catálogo?`)) onDelete(game);
              }}>
                Eliminar
              </button>
            )}
            <button type="button" className="secondary-action" onClick={onClose}>Cancelar</button>
            <button type="submit" className="primary-action">{game ? "Guardar cambios" : "Añadir juego"}</button>
          </div>
        </form>
      </section>
    </div>
  );
}
