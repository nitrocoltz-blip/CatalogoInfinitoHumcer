const API_ROOT = "https://api.github.com";

function encodeBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

export async function syncCatalogToGitHub({ owner, repo, branch, token }, games, events) {
  const path = "public/data/catalog.json";
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const url = `${API_ROOT}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path}?ref=${encodeURIComponent(branch)}`;
  const existingResponse = await fetch(url, { headers });
  let sha;

  if (existingResponse.ok) {
    sha = (await existingResponse.json()).sha;
  } else if (existingResponse.status !== 404) {
    const error = await existingResponse.json().catch(() => ({}));
    throw new Error(error.message || "No se pudo acceder al repositorio.");
  }

  const content = JSON.stringify({ games, events }, null, 2);
  const response = await fetch(`${API_ROOT}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${path}`, {
    method: "PUT",
    headers: {
      ...headers,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      message: "Actualizar catálogo y calendario",
      content: encodeBase64(content),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || "No se pudo guardar el archivo en GitHub.");
  }

  return response.json();
}
