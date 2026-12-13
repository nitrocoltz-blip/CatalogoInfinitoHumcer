import { useEffect, useState } from "react";
import { hashPassword, loadAdmin, saveAdmin, saveSession } from "./storage";

export default function AdminModal({ onClose, onLogin }) {
  const [admin, setAdmin] = useState(() => loadAdmin());
  const [username, setUsername] = useState(() => loadAdmin()?.username || "Humcer");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const passwordHash = await hashPassword(password);
      if (!admin) {
        if (!username.trim()) throw new Error("La identificación es obligatoria.");
        if (password.length < 8) throw new Error("La contraseña debe tener al menos 8 caracteres.");
        if (password !== confirmPassword) throw new Error("Las contraseñas no coinciden.");
        const newAdmin = { username: username.trim(), passwordHash };
        saveAdmin(newAdmin);
        setAdmin(newAdmin);
        saveSession(true);
        onLogin(newAdmin.username);
        return;
      }
      if (username.trim() !== admin.username || passwordHash !== admin.passwordHash) {
        throw new Error("Identificación o contraseña incorrectos.");
      }
      saveSession(true);
      onLogin(admin.username);
    } catch (submissionError) {
      setError(submissionError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal admin-modal" role="dialog" aria-modal="true" aria-labelledby="admin-title">
        <button className="modal-close" type="button" aria-label="Cerrar" onClick={onClose}>×</button>
        <p className="modal-kicker">{admin ? "Acceso privado" : "Primera configuración"}</p>
        <h2 id="admin-title">{admin ? "Iniciar sesión" : "Crear acceso administrador"}</h2>
        <p className="modal-copy">{admin ? "Accede para gestionar juegos y eventos del calendario." : "Crea tus credenciales en este navegador para administrar el catálogo."}</p>
        <form onSubmit={submit}>
          <label>
            Identificación
            <input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" required />
          </label>
          <label>
            Contraseña
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required />
          </label>
          {!admin && (
            <label>
              Confirmar contraseña
              <input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" required />
            </label>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-action" type="submit" disabled={busy}>
            {busy ? "Verificando…" : admin ? "Entrar" : "Crear acceso"}
          </button>
        </form>
        <p className="security-note">Las credenciales solo se guardan en este navegador. GitHub Pages no permite autenticación privada segura ni sincronizar la cuenta entre dispositivos.</p>
      </section>
    </div>
  );
}
