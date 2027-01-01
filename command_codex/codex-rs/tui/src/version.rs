// AiDiy: keep the dated label out of daemon comparisons, tooltips and status-line JSON.
use crate::width::display_width;
pub(crate) use codex_login::aidiy_settings::AIDIY_DISPLAY_VERSION;

/// Numeric Codex CLI version for protocols and compatibility checks.
pub const CODEX_CLI_VERSION: &str = env!("CARGO_PKG_VERSION");

/// Keep the date and the AiDiy suffix intact when the label needs more than one row.
pub(crate) fn display_version_rows(mut version: &str, width: usize) -> Vec<&str> {
    let mut rows = Vec::new();
    while display_width(version) > width {
        let Some((part, rest)) = version.split_once(' ') else {
            break;
        };
        rows.push(part);
        version = rest;
    }
    rows.push(version);
    rows
}
