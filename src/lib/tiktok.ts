import crypto from "node:crypto";

/**
 * Official TikTok Content Posting API helper (OAuth 2.0 + PKCE + FILE_UPLOAD direct post).
 * Docs: https://developers.tiktok.com/doc/content-posting-api-get-started
 */

export function generatePkcePair(): { codeVerifier: string; codeChallenge: string } {
  const codeVerifier = crypto.randomBytes(32).toString("base64url");
  const codeChallenge = crypto
    .createHash("sha256")
    .update(codeVerifier)
    .digest("base64url");
  return { codeVerifier, codeChallenge };
}

export function getTikTokConfig() {
  const clientKey = process.env.TIKTOK_CLIENT_KEY?.trim() || "";
  const clientSecret = process.env.TIKTOK_CLIENT_SECRET?.trim() || "";
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://advision-ai-studio.netlify.app";
  const redirectUri = `${appUrl}/api/integrations/tiktok/callback`;
  return {
    configured: Boolean(clientKey && clientSecret),
    clientKey,
    clientSecret,
    redirectUri,
  };
}

export function buildTikTokAuthUrl(state: string, codeChallenge: string): string {
  const cfg = getTikTokConfig();
  const params = new URLSearchParams({
    client_key: cfg.clientKey,
    scope: "user.info.basic,video.publish,video.upload",
    response_type: "code",
    redirect_uri: cfg.redirectUri,
    state,
    code_challenge: codeChallenge,
    code_challenge_method: "S256",
  });
  return `https://www.tiktok.com/v2/auth/authorize/?${params.toString()}`;
}

export async function exchangeTikTokCode(
  code: string,
  codeVerifier?: string
): Promise<{
  openId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  scope: string;
}> {
  const cfg = getTikTokConfig();
  const form = new URLSearchParams({
    client_key: cfg.clientKey,
    client_secret: cfg.clientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: cfg.redirectUri,
  });
  if (codeVerifier) {
    form.set("code_verifier", codeVerifier);
  }
  const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
  });

  const data = (await res.json()) as {
    open_id?: string;
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
    error_description?: string;
    error?: string;
  };

  if (!res.ok || !data.access_token || !data.open_id) {
    throw new Error(
      data.error_description || data.error || `Erreur OAuth TikTok (${res.status}).`
    );
  }

  return {
    openId: data.open_id,
    accessToken: data.access_token,
    refreshToken: data.refresh_token || "",
    expiresAt: new Date(Date.now() + (data.expires_in ?? 86400) * 1000).toISOString(),
    scope: data.scope || "",
  };
}

export async function refreshTikTokAccessToken(refreshToken: string): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}> {
  const cfg = getTikTokConfig();
  const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: cfg.clientKey,
      client_secret: cfg.clientSecret,
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    }),
  });
  const data = (await res.json()) as {
    access_token?: string;
    refresh_token?: string;
    expires_in?: number;
    error_description?: string;
  };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || "Impossible de rafraîchir le token TikTok.");
  }
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token || refreshToken,
    expiresAt: new Date(Date.now() + (data.expires_in ?? 86400) * 1000).toISOString(),
  };
}

export async function fetchTikTokDisplayName(accessToken: string): Promise<string | null> {
  const res = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) return null;
  const data = (await res.json()) as {
    data?: { user?: { display_name?: string } };
  };
  return data.data?.user?.display_name ?? null;
}

export async function publishVideoToTikTok(params: {
  accessToken: string;
  videoBuffer: Buffer;
  title: string;
  privacyLevel: "SELF_ONLY" | "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS";
}): Promise<{ publishId: string }> {
  const videoSize = params.videoBuffer.length;
  // Init direct post using FILE_UPLOAD (single chunk for typical < 64MB short ad videos)
  const initRes = await fetch(
    "https://open.tiktokapis.com/v2/post/publish/video/init/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title: params.title.slice(0, 2200),
          privacy_level: params.privacyLevel,
          disable_duet: false,
          disable_comment: false,
          disable_stitch: false,
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: videoSize,
          chunk_size: videoSize,
          total_chunk_count: 1,
        },
      }),
    }
  );

  const initData = (await initRes.json()) as {
    data?: { publish_id?: string; upload_url?: string };
    error?: { code?: string; message?: string };
  };

  if (!initRes.ok || !initData.data?.upload_url || !initData.data?.publish_id) {
    throw new Error(
      initData.error?.message ||
        `Erreur init TikTok (${initRes.status}) : ${initData.error?.code || "inconnue"}`
    );
  }

  const uploadRes = await fetch(initData.data.upload_url, {
    method: "PUT",
    headers: {
      "Content-Type": "video/mp4",
      "Content-Length": String(videoSize),
      "Content-Range": `bytes 0-${videoSize - 1}/${videoSize}`,
    },
    body: new Uint8Array(params.videoBuffer),
  });

  if (!uploadRes.ok) {
    throw new Error(`Échec de l’envoi du fichier MP4 vers TikTok (${uploadRes.status}).`);
  }

  return { publishId: initData.data.publish_id };
}
