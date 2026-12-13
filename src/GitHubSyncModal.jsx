import { useEffect, useState } from "react";

export default function GitHubSyncModal({ onClose, onConnect }) {
  const [owner, setOwner] = useState("");
  const [repo, setRepo] = useState("");
  const [branch, setBranch] = useState("main");
  const [token, setToken] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const submit = (event) => {
    event.preventDefault();
    if (!owner.trim() || !repo.trim() || !branch.trim() || !token.trim()) {
      setError("Completa todos los campos.");
      return;
    }
    onConnect({
      owner: owner.trim(),
      repo: repo.trim(),
      branch: branch.trim(),
      token: token.trim(),
    });
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal github-modal" role="dialog" aria-modal="true" aria-labelledby="github-sync-title">
        <button className="modal-close" type="button" aria-label="Cerrar" onClick={onClose}>×</button>
        <p className="modal-kicker">Sincronización automática</p>
        <h2 id="github-sync-title">Conectar con GitHub</h2>
        <p className="modal-copy">Los cambios crearán commits en <strong>public/data/catalog.json</strong>.</p>
        <form onSubmit={submit}>
          <label>
            Propietario
            <input value={owner} onChange={(event) => setOwner(event.target.value)} placeholder="usuario-u-organizacion" required />
          </label>
          <label>
            Repositorio
            <input value={repo} onChange={(event) => setRepo(event.target.value)} placeholder="CatalogoInfinitoHumcer-main" required />
          </label>
          <label>
            Rama
            <input value={branch} onChange={(event) => setBranch(event.target.value)} placeholder="main" required />
          </label>
          <label>
            Token de acceso fino
            <input type="password" value={token} onChange={(event) => setToken(event.target.value)} autoComplete="off" required />
            <span className="field-help">Debe tener permiso Contents: Read and write en este repositorio.</span>
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-action" type="submit">Conectar y guardar</button>
        </form>
        <p className="security-note">El token no se guarda en localStorage ni en el código. Se mantiene solo en memoria mientras esta página esté abierta. Cualquier JavaScript de la página podría leerlo; no es una solución segura para datos sensibles.</p>
      </section>
    </div>
  );
}
