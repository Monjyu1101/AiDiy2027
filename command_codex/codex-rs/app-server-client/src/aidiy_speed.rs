//! AiDiy: the embedded TUI and exec share one preference for explicit ChatGPT OAuth models.
//! Do not write a process-wide or upstream Codex default when selecting a speed.

use codex_login::aidiy_settings::AIDIY_SETTINGS_FILE;
use codex_protocol::config_types::SERVICE_TIER_DEFAULT_REQUEST_VALUE;
use codex_protocol::config_types::ServiceTier;
use std::io;
use std::path::PathBuf;

pub const OAUTH_FAST_KEY: &str = "openai_oauth_fast";

pub fn settings_path() -> io::Result<PathBuf> {
    Ok(std::env::current_exe()?.with_file_name(AIDIY_SETTINGS_FILE))
}

pub fn is_oauth_model(model: &str) -> bool {
    model.trim().strip_prefix("openai_oauth/")
        .is_some_and(|name| !name.trim().is_empty())
}

pub fn oauth_fast() -> Option<bool> {
    read_oauth_fast(&settings_path().ok()?)
}

pub fn read_oauth_fast(path: &std::path::Path) -> Option<bool> {
    let text = std::fs::read_to_string(path).ok()?;
    let settings: serde_json::Value = serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()?;
    settings.get(OAUTH_FAST_KEY)?.as_bool()
}

pub fn tier(fast: bool) -> &'static str {
    if fast {
        ServiceTier::Fast.request_value()
    } else {
        SERVICE_TIER_DEFAULT_REQUEST_VALUE
    }
}

/// Leave the native launch defaults intact until the first explicit selection.
/// An explicit Standard also supersedes Fast restored from an older thread.
pub fn launch_tier(model: Option<&str>) -> Option<String> {
    model.filter(|model| is_oauth_model(model))?;
    oauth_fast().map(|fast| tier(fast).to_owned())
}

/// Returning to a standard request when leaving OAuth keeps the preference
/// separate from API-key sessions and tools delegated to another CLI.
pub fn switch_tier(previous: &str, model: &str) -> Option<String> {
    launch_tier(Some(model)).or_else(|| {
        (is_oauth_model(previous) && !is_oauth_model(model)).then(|| tier(false).to_owned())
    })
}
