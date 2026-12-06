use crate::api::client::KDriveClient;
use crate::error::AppError;
use crate::DRIVE_ID;
use axum::body::Body;
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::Router;
use rand::Rng;
use serde::Deserialize;
use std::sync::Arc;
use tokio::net::TcpListener;

#[derive(Clone)]
struct ProxyState {
    client: Arc<KDriveClient>,
    nonce: String,
}

fn allowed_cors_origin(headers: &HeaderMap) -> Option<HeaderValue> {
    let origin = headers.get("origin")?.to_str().ok()?;
    let allowed = matches!(
        origin,
        "http://tauri.localhost" | "https://tauri.localhost" | "tauri://localhost"
    ) || {
        #[cfg(debug_assertions)]
        {
            matches!(origin, "http://localhost:5173" | "http://127.0.0.1:5173")
        }
        #[cfg(not(debug_assertions))]
        {
            false
        }
    };
    allowed.then(|| HeaderValue::from_str(origin).ok()).flatten()
}

fn with_security_and_cors(
    mut builder: axum::http::response::Builder,
    headers: &HeaderMap,
) -> axum::http::response::Builder {
    builder = builder
        .header("x-content-type-options", "nosniff")
        .header("referrer-policy", "no-referrer");
    if let Some(origin) = allowed_cors_origin(headers) {
        builder = builder
            .header("access-control-allow-origin", origin)
            .header("vary", "Origin");
    }
    builder
}

fn sanitize_media_content_type(raw: Option<&HeaderValue>) -> (String, bool) {
    let ct = raw
        .and_then(|v| v.to_str().ok())
        .map(|s| s.trim())
        .filter(|s| !s.is_empty())
        .unwrap_or("application/octet-stream");
    let mime = ct
        .split(';')
        .next()
        .unwrap_or("")
        .trim()
        .to_ascii_lowercase();
    let is_active = matches!(
        mime.as_str(),
        "text/html"
            | "application/xhtml+xml"
            | "image/svg+xml"
            | "application/javascript"
            | "text/javascript"
            | "application/x-javascript"
            | "text/xml"
            | "application/xml"
    );
    if is_active {
        return ("application/octet-stream".to_string(), true);
    }
    let needs_sandbox = !(mime.starts_with("video/")
        || mime.starts_with("audio/")
        || mime.starts_with("image/")
        || mime == "application/pdf");
    (ct.to_string(), needs_sandbox)
}

#[derive(Deserialize)]
struct MediaQuery {
    nonce: Option<String>,
    mode: Option<String>,
}

pub struct MediaProxy {
    port: u16,
    nonce: String,
}

impl MediaProxy {
    pub async fn start(client: Arc<KDriveClient>) -> Result<Self, AppError> {
        let mut bytes = [0u8; 16];
        rand::rng().fill(&mut bytes);
        let nonce: String = bytes.iter().map(|b| format!("{b:02x}")).collect();

        let listener = TcpListener::bind("127.0.0.1:0").await?;
        let port = listener.local_addr()?.port();

        let state = ProxyState {
            client,
            nonce: nonce.clone(),
        };
        let app = Router::new()
            .route("/media/{file_id}", get(handle_media).head(handle_media))
            .with_state(state);

        tokio::spawn(async move {
            let _ = axum::serve(listener, app).await;
        });

        Ok(Self { port, nonce })
    }

    pub fn url_for_file(&self, file_id: u64, mode: &str) -> String {
        format!(
            "http://127.0.0.1:{}/media/{file_id}?mode={mode}&nonce={}",
            self.port, self.nonce
        )
    }

    pub fn port(&self) -> u16 {
        self.port
    }
}

async fn handle_media(
    State(state): State<ProxyState>,
    method: Method,
    Path(file_id): Path<u64>,
    Query(query): Query<MediaQuery>,
    headers: HeaderMap,
) -> Response {
    if query.nonce.as_deref() != Some(state.nonce.as_str()) {
        return (StatusCode::FORBIDDEN, "Forbidden").into_response();
    }

    let endpoint = match query.mode.as_deref() {
        Some("preview") => format!("/2/drive/{DRIVE_ID}/files/{file_id}/preview"),
        _ => format!("/2/drive/{DRIVE_ID}/files/{file_id}/download"),
    };

    let req_method = if method == Method::HEAD {
        reqwest::Method::HEAD
    } else {
        reqwest::Method::GET
    };
    let Ok(mut req) = state.client.authed(req_method, &endpoint) else {
        return (StatusCode::UNAUTHORIZED, "Auth required").into_response();
    };
    req = req.header("Accept-Encoding", "identity");
    if let Some(range) = headers.get("range").and_then(|v| v.to_str().ok()) {
        req = req.header("Range", range);
    }

    let Ok(upstream) = req.send().await else {
        return (StatusCode::BAD_GATEWAY, "Upstream error").into_response();
    };

    let status = StatusCode::from_u16(upstream.status().as_u16())
        .unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    let (safe_ct, needs_sandbox) = sanitize_media_content_type(upstream.headers().get("content-type"));
    let mut builder = with_security_and_cors(Response::builder().status(status), &headers)
        .header("content-type", safe_ct);
    if needs_sandbox {
        builder = builder.header("content-security-policy", "default-src 'none'; sandbox");
    }
    for name in ["content-length", "content-range", "accept-ranges"] {
        if let Some(val) = upstream.headers().get(name) {
            builder = builder.header(name, val);
        }
    }
    let body = if method == Method::HEAD {
        Body::empty()
    } else {
        Body::from_stream(upstream.bytes_stream())
    };
    builder
        .body(body)
        .unwrap_or_else(|_| (StatusCode::INTERNAL_SERVER_ERROR, "Body error").into_response())
}

#[cfg(test)]
mod tests {
    use super::*;
    use wiremock::matchers::{header, method, path};
    use wiremock::{Mock, MockServer, ResponseTemplate};

    #[tokio::test]
    async fn test_proxy_forwards_range_206() {
        let server = MockServer::start().await;
        Mock::given(method("GET"))
            .and(path(format!("/2/drive/{DRIVE_ID}/files/42/download")))
            .and(header("range", "bytes=0-1"))
            .respond_with(
                ResponseTemplate::new(206)
                    .insert_header("content-type", "video/mp4")
                    .insert_header("content-range", "bytes 0-1/10")
                    .insert_header("accept-ranges", "bytes")
                    .set_body_bytes(b"AB".to_vec()),
            )
            .mount(&server)
            .await;

        let client = Arc::new(KDriveClient::new(server.uri(), Some("tok".into())).unwrap());
        let proxy = MediaProxy::start(client).await.unwrap();
        let url = proxy.url_for_file(42, "download");

        let resp = reqwest::Client::new()
            .get(&url)
            .header("Range", "bytes=0-1")
            .send()
            .await
            .unwrap();

        assert_eq!(resp.status().as_u16(), 206);
        assert_eq!(
            resp.headers().get("content-range").unwrap().to_str().unwrap(),
            "bytes 0-1/10"
        );
        assert_eq!(resp.bytes().await.unwrap().as_ref(), b"AB");
    }
}
