//! AiDiy: the speed belongs to explicit openai_oauth models, not shared Codex profiles.
use super::App;
use codex_app_server_client::aidiy_speed;
use codex_protocol::config_types::SERVICE_TIER_DEFAULT_REQUEST_VALUE;
use codex_protocol::config_types::ServiceTier;
use serde_json::Value;
use std::io;
use std::io::Write;
use std::path::Path;

pub(super) fn selection(tier: Option<&str>) -> Option<bool> {
    match tier? {
        SERVICE_TIER_DEFAULT_REQUEST_VALUE => Some(false),
        value if ServiceTier::from_request_value(value) == Some(ServiceTier::Fast) => Some(true),
        _ => None,
    }
}

fn save(path: &Path, fast: bool) -> io::Result<()> {
    // Merge only this field. Preserve a broken or hand-edited file if it cannot be parsed.
    let mut settings = match std::fs::read_to_string(path) {
        Ok(text) => serde_json::from_str::<serde_json::Map<String, Value>>(
            text.trim_start_matches('\u{feff}'),
        )?,
        Err(err) if err.kind() == io::ErrorKind::NotFound => serde_json::Map::new(),
        Err(err) => return Err(err),
    };
    if settings.get(aidiy_speed::OAUTH_FAST_KEY).and_then(Value::as_bool) == Some(fast) {
        return Ok(());
    }
    settings.insert(aidiy_speed::OAUTH_FAST_KEY.to_owned(), Value::Bool(fast));
    let dir = path.parent().ok_or(io::ErrorKind::InvalidInput)?;
    let mut tmp = tempfile::NamedTempFile::new_in(dir)?;
    serde_json::to_writer_pretty(&mut tmp, &settings)?;
    writeln!(tmp)?;
    tmp.as_file().sync_all()?;
    tmp.persist(path).map_err(|err| err.error)?;
    Ok(())
}

impl App {
    pub(super) fn save_aidiy_speed(&mut self, fast: bool) {
        let label = if fast { "Fast" } else { "標準" };
        match aidiy_speed::settings_path().and_then(|path| save(&path, fast)) {
            Ok(()) => self.chat_widget.add_info_message(
                format!("OpenAI OAuth の処理速度を「{label}」で保存しました。"),
                None,
            ),
            Err(_) => self.chat_widget.add_error_message(format!(
                "この会話では「{label}」を使います。次回の速度を保存できませんでした。aidiy_codex_settings.json の形式と書き込み権限を確認してください。"
            )),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use pretty_assertions::assert_eq;

    #[test]
    fn aidiy_speed_round_trip_preserves_settings_and_unknown_keys() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("aidiy_codex_settings.json");
        assert_eq!(aidiy_speed::read_oauth_fast(&path), None);
        let original = serde_json::json!({
            "aidiy_root": "C:/日本語の場所",
            "client_version": "0.169.0",
            "custom": {"keep": true}
        });
        std::fs::write(&path, format!("\u{feff}{original}")).unwrap();
        for fast in [true, false, false, true] {
            save(&path, fast).unwrap();
            assert_eq!(aidiy_speed::read_oauth_fast(&path), Some(fast));
            let mut actual: Value = serde_json::from_slice(&std::fs::read(&path).unwrap()).unwrap();
            actual.as_object_mut().unwrap().remove(aidiy_speed::OAUTH_FAST_KEY);
            assert_eq!(actual, original);
        }
        assert_eq!(std::fs::read_dir(dir.path()).unwrap().count(), 1);
    }

    #[test]
    fn aidiy_speed_corrupt_settings_are_not_overwritten() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("aidiy_codex_settings.json");
        save(&path, false).unwrap();
        assert_eq!(aidiy_speed::read_oauth_fast(&path), Some(false));
        for text in ["", "null", "[]", "{broken"] {
            std::fs::write(&path, text).unwrap();
            assert_eq!(aidiy_speed::read_oauth_fast(&path), None);
            assert!(save(&path, true).is_err());
            assert_eq!(std::fs::read_to_string(&path).unwrap(), text);
        }
    }

    #[test]
    fn aidiy_speed_requires_explicit_oauth_and_explicit_speed() {
        assert_eq!(selection(None), None);
        assert_eq!(selection(Some("ultrafast")), None);
        assert_eq!(selection(Some("flex")), None);
        assert_eq!(selection(Some("priority")), Some(true));
        assert_eq!(selection(Some("default")), Some(false));
        let oauth = "openai_oauth/gpt-6.3-astra";
        assert!(aidiy_speed::is_oauth_model(oauth));
        for model in ["gpt-6.3-astra", "openai_chat/gpt-6.3-astra", "openai_oauth/",
                      "grok_oauth/auto", "codex_cli/same", "google_chat/gemini"] {
            assert_eq!(aidiy_speed::launch_tier(Some(model)), None);
            assert_eq!(aidiy_speed::switch_tier(oauth, model).as_deref(), Some("default"));
        }
    }
}
