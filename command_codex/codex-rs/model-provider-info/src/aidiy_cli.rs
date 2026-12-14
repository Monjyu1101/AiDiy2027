//! AiDiy: 外部 CLI の識別と Diag の全区分モデル一覧。
//! API / OAuth の認証は親、CLI 区分の認証は子 CLI が担当する。

use codex_protocol::openai_models::ModelPreset;
use codex_protocol::openai_models::ReasoningEffort;
use codex_protocol::openai_models::ReasoningEffortPreset;
use serde_json::Value;
use serde_json::json;

pub const AIDIY_CLI_PROVIDER: &str = "aidiy_cli";
pub const AIDIY_CLI_SECTIONS: &[&str] = &[
    "claude_cli",
    "antigravity_cli",
    "agy_cli",
    "codex_cli",
    "copilot_cli",
    "opencode_cli",
    "grok_cli",
    "muse_cli",
];

pub fn split_aidiy_cli_model(model: &str) -> Option<(&str, &str)> {
    let (section, model) = model.split_once('/')?;
    (AIDIY_CLI_SECTIONS.contains(&section)
        && !model.trim().is_empty()
        && model.len() <= 300
        && !model.chars().any(char::is_control))
    .then_some((section, model))
}

fn read_catalog() -> Option<Value> {
    use std::io::Read;

    const MAX_BYTES: usize = 8 * 1024 * 1024;
    let root = crate::aidiy_sections::aidiy_root()?;
    let file = std::fs::File::open(root.join("_AIDIY/aidiy_diag/aidiy_codex_models_info.json")).ok()?;
    let mut text = String::new();
    file.take((MAX_BYTES + 1) as u64).read_to_string(&mut text).ok()?;
    if text.len() > MAX_BYTES {
        return None;
    }
    serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()
}

/// AiDiy: Diag と同じ API / OAuth / CLI の全候補を返す。
pub fn aidiy_model_presets() -> Vec<ModelPreset> {
    read_catalog().as_ref().map_or_else(Vec::new, model_presets)
}

#[derive(Debug, Default)]
pub struct AidiyModelMetadata {
    pub max_tokens: Option<i64>,
    pub effort_list: Vec<ReasoningEffortPreset>,
}

/// AiDiy: 正確な接続区分/モデルIDに対してのみ、生成済み能力を適用する。
pub fn aidiy_model_metadata(model: &str) -> Option<AidiyModelMetadata> {
    split_aidiy_cli_model(model).or_else(|| crate::split_aidiy_model(model))?;
    model_metadata(&read_catalog()?, model)
}

fn model_metadata(catalog: &Value, route: &str) -> Option<AidiyModelMetadata> {
    let cli_route = split_aidiy_cli_model(route);
    let (section, id) = cli_route.or_else(|| crate::split_aidiy_model(route))?;
    if matches!(id, "auto" | "same") || id.len() > 300 || id.chars().any(char::is_control) {
        return None;
    }
    let entry = catalog.get(section)?;
    let label = entry.get("models")?.get(id)?;
    let row = entry
        .get("model_info")
        .and_then(|values| values.get(id))
        .filter(|value| value.is_object())
        .or_else(|| label.is_object().then_some(label))?;
    let max_tokens = row
        .get("max_tokens")
        .and_then(Value::as_i64)
        .filter(|n| *n > 0 && *n <= i64::MAX / 100);
    // 現在のリクエスト変換で推論設定を安全に送信できる区分だけ使用する。
    let mut effort_list = Vec::<ReasoningEffortPreset>::new();
    if (cli_route.is_some()
        || matches!(section, "openai_oauth" | "openai_chat" | "openrt_chat" | "openrt_free"))
        && let Some(values) = row.get("effort_list").and_then(Value::as_array)
    {
        for raw in values {
            let Some(raw) = raw.as_str() else { continue };
            // AiDiy: Persistent は OAuth の Astra 6.3 専用。公開 API や外部 CLI へ流用しない。
            if !matches!(raw, "none" | "minimal" | "low" | "medium" | "high" | "xhigh" | "max" | "ultra" | "persistent")
                || (raw == "ultra" && section != "openai_oauth")
                || (raw == "persistent" && (section, id) != ("openai_oauth", "gpt-6.3-astra"))
            {
                continue;
            }
            let Ok(effort) = raw.parse::<ReasoningEffort>() else { continue };
            if !effort_list.iter().any(|preset| preset.effort == effort) {
                effort_list.push(ReasoningEffortPreset { effort, description: raw.to_owned() });
            }
        }
    }
    // Delegation does not own the external CLI’s context window.
    let max_tokens = if cli_route.is_some() { None } else { max_tokens };
    Some(AidiyModelMetadata { max_tokens, effort_list })
}

pub fn aidiy_cli_presets() -> Vec<ModelPreset> {
    aidiy_model_presets()
        .into_iter()
        .filter(|p| split_aidiy_cli_model(&p.model).is_some())
        .collect()
}

fn compact_description(model: &str, route: &str, description: &str) -> String {
    let description = description.split_whitespace().collect::<Vec<_>>().join(" ");
    let duplicates = |label: &str| label == model || label == route;
    if duplicates(&description) {
        return String::new();
    }
    if let Some((date, label)) = description.split_once(" - ")
        && duplicates(label)
        && (date == "yyyy/mm/dd"
            || (date.len() == 10 && date.bytes().enumerate().all(|(index, byte)| {
                if matches!(index, 4 | 7) { byte == b'/' } else { byte.is_ascii_digit() }
            })))
    {
        return date.to_owned();
    }
    description
}

fn model_presets(catalog: &Value) -> Vec<ModelPreset> {
    let mut presets = Vec::new();
    let Some(sections) = catalog.as_object() else {
        return presets;
    };
    for (section, entry) in sections {
        let is_cli = AIDIY_CLI_SECTIONS.contains(&section.as_str());
        if !is_cli
            && section != crate::aidiy_sections::AIDIY_OPENAI_OAUTH_SECTION
            && !crate::aidiy_sections::AIDIY_SECTIONS.contains(&section.as_str())
        {
            continue;
        }
        let Some(models) = entry["models"].as_object() else {
            continue;
        };
        for (model, description) in models {
            let route = format!("{section}/{model}");
            if model.trim().is_empty()
                || model == "auto"
                || (!is_cli && model == "same")
                || model.len() > 300
                || model.chars().any(char::is_control)
                || (is_cli && split_aidiy_cli_model(&route).is_none())
            {
                continue;
            }
            let Some(description) = description.as_str().or_else(|| description.get("label").and_then(Value::as_str)) else {
                continue;
            };
            let supported = model_metadata(catalog, &route).map_or_else(Vec::new, |metadata| metadata.effort_list);
            let default = supported.iter().find(|preset| preset.effort == ReasoningEffort::Medium)
                .or_else(|| supported.first()).map_or(ReasoningEffort::Medium, |preset| preset.effort.clone());
            if let Ok(preset) = serde_json::from_value(json!({
                "id": route, "model": route, "display_name": route,
                "description": compact_description(model, &route, description),
                "default_reasoning_effort": default, "supported_reasoning_efforts": supported,
                "is_default": false, "upgrade": null, "show_in_picker": true,
                "availability_nux": null, "supported_in_api": true, "input_modalities": ["text"]
            })) {
                presets.push(preset);
            }
        }
    }
    presets
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picker_description_omits_redundant_model_names() {
        let route = "openai_oauth/gpt-test";
        assert_eq!(compact_description("gpt-test", route, "2026/10/05 - openai_oauth/gpt-test"), "2026/10/05");
        assert_eq!(compact_description("gpt-test", route, "yyyy/mm/dd - gpt-test"), "yyyy/mm/dd");
        assert_eq!(compact_description("gpt-test", route, route), "");
        assert_eq!(compact_description("gpt-test", route, "2026/10/05 - custom\nlabel"), "2026/10/05 - custom label");
    }

    #[test]
    fn persistent_is_read_only_for_oauth_astra_63() {
        let models = json!({
            "gpt-6.3-astra": {"label": "Astra", "effort_list": ["high", "persistent", "persistent"]},
            "gpt-6.2-sol": {"label": "Sol", "effort_list": ["high", "persistent"]}
        });
        let catalog = json!({
            "openai_oauth": {"models": models.clone()},
            "openai_chat": {"models": models.clone()},
            "codex_cli": {"models": models}
        });
        for (route, expected) in [
            ("openai_oauth/gpt-6.3-astra", vec![ReasoningEffort::High, ReasoningEffort::Persistent]),
            ("openai_oauth/gpt-6.2-sol", vec![ReasoningEffort::High]),
            ("openai_chat/gpt-6.3-astra", vec![ReasoningEffort::High]),
            ("codex_cli/gpt-6.3-astra", vec![ReasoningEffort::High]),
        ] {
            let metadata = model_metadata(&catalog, route).expect(route);
            assert_eq!(metadata.effort_list.into_iter().map(|level| level.effort).collect::<Vec<_>>(), expected);
        }
    }

    #[test]
    fn diag_metadata_is_exact_and_does_not_treat_output_limits_as_context() {
        let catalog = json!({
            "openai_chat": {"models": {"gpt-test": "API"}, "model_info": {
                "gpt-test": {"max_tokens": 1050000, "effort_list": ["high", "high", "max", "ultra"]},
                "orphan": {"max_tokens": 999999}
            }},
            "openai_oauth": {"models": {"gpt-test": {"label": "OAuth", "max_tokens": 500000}}},
            "claude_chat": {"models": {"claude-test": "Claude"}, "model_info": {
                "claude-test": {"max_output_tokens": 128000}
            }},
            "openrt_chat": {"models": {"vendor/gpt-test": "Router"}, "model_info": {
                "vendor/gpt-test": {"max_tokens": 200000, "effort_list": ["low", "high"]}
            }},
            "codex_cli": {"models": {"gpt-test": "delegated"}, "model_info": {
                "gpt-test": {"max_tokens": 1050000, "effort_list": ["high"]}
            }},
            "opencode_cli": {"models": {"vendor/gpt-test": {"label": "OpenCode", "effort_list": ["high"]}}}
        });
        let api = model_metadata(&catalog, "openai_chat/gpt-test").expect("API");
        assert_eq!(api.max_tokens, Some(1_050_000));
        assert_eq!(api.effort_list.iter().map(|preset| preset.effort.as_str()).collect::<Vec<_>>(), ["high", "max"]);
        assert_eq!(model_metadata(&catalog, "openai_oauth/gpt-test").expect("OAuth").max_tokens, Some(500_000));
        assert_eq!(model_metadata(&catalog, "claude_chat/claude-test").expect("Claude").max_tokens, None);
        assert_eq!(model_metadata(&catalog, "openrt_chat/vendor/gpt-test").expect("Router").max_tokens, Some(200_000));
        assert!(model_metadata(&catalog, "openai_chat/gpt-test-extra").is_none());
        assert!(model_metadata(&catalog, "openai_chat/orphan").is_none());
        let cli = model_metadata(&catalog, "codex_cli/gpt-test").expect("delegated CLI");
        assert_eq!(cli.max_tokens, None);
        assert_eq!(cli.effort_list[0].effort, ReasoningEffort::High);
        assert!(model_metadata(&catalog, "codex_cli/same").is_none());
        let opencode = model_metadata(&catalog, "opencode_cli/vendor/gpt-test").expect("OpenCode variant");
        assert_eq!(opencode.effort_list[0].effort, ReasoningEffort::High);
        let presets = model_presets(&catalog);
        let api = presets.iter().find(|preset| preset.model == "openai_chat/gpt-test").expect("API preset");
        assert_eq!(api.default_reasoning_effort, ReasoningEffort::High);
        assert_eq!(api.supported_reasoning_efforts.len(), 2);
    }

    #[test]
    fn routes_preserve_nested_models_and_disallow_recursive_harnesses() {
        assert_eq!(
            split_aidiy_cli_model("opencode_cli/openai/gpt-6-luna"),
            Some(("opencode_cli", "openai/gpt-6-luna"))
        );
        assert_eq!(
            split_aidiy_cli_model("codex_cli/same"),
            Some(("codex_cli", "same"))
        );
        assert_eq!(
            split_aidiy_cli_model("agy_cli/gemini-fixture"),
            Some(("agy_cli", "gemini-fixture"))
        );
        for invalid in [
            "aidiy_codex/codex_cli/same",
            "aidiy_pi/same",
            "codex_cli/",
            "codex_cli/a\nb",
        ] {
            assert!(split_aidiy_cli_model(invalid).is_none());
        }
    }

    #[test]
    fn picker_includes_api_oauth_and_cli_models_and_preserves_routes() {
        let presets = model_presets(&json!({
            "codex_cli": {"models": {"same": "変更なし", "auto": "自動", "gpt-6-luna": "Luna"}},
            "opencode_cli": {"models": {"openai/gpt-6-luna": "Luna"}},
            "openai_chat": {"models": {"gpt-6-luna": "API"}}
        }));
        assert_eq!(presets.len(), 4);
        assert!(presets.iter().any(|p| p.model == "openai_chat/gpt-6-luna"));
        assert!(presets.iter().any(|p| p.model == "codex_cli/same"));
        assert!(
            presets
                .iter()
                .any(|p| p.model == "opencode_cli/openai/gpt-6-luna")
        );
    }
}

#[cfg(test)]
mod catalog_tests {
    use super::*;

    #[test]
    fn all_supported_sections_are_visible_without_merging_same_named_models() {
        let mut catalog = serde_json::Map::new();
        for section in crate::aidiy_sections::AIDIY_SECTIONS
            .iter()
            .chain(std::iter::once(
                &crate::aidiy_sections::AIDIY_OPENAI_OAUTH_SECTION,
            ))
            .chain(AIDIY_CLI_SECTIONS.iter())
        {
            catalog.insert(
                (*section).into(),
                json!({"models": {"shared": "同名", "vendor/nested": "入れ子"}}),
            );
        }
        let presets = model_presets(&Value::Object(catalog));
        assert_eq!(
            presets.len(),
            (crate::aidiy_sections::AIDIY_SECTIONS.len() + 1 + AIDIY_CLI_SECTIONS.len()) * 2
        );
        let legacy = presets
            .iter()
            .position(|p| p.model == "antigravity_cli/shared")
            .unwrap();
        assert_eq!(presets[legacy + 1].model, "antigravity_cli/vendor/nested");
        assert_eq!(presets[legacy + 2].model, "agy_cli/shared");
        assert!(
            presets
                .iter()
                .all(|p| p.show_in_picker && p.model == p.display_name)
        );
    }

    #[test]
    fn invalid_entries_and_recursive_harnesses_are_excluded() {
        let presets = model_presets(&json!({
            "aidiy_codex": {"models": {"same": "再帰"}},
            "unknown": {"models": {"a": "未知"}},
            "openai_chat": {"models": {"": "空", "auto": "自動", "same": "既定", "bad\nname": "改行", "not-label": 2}},
            "copilot_cli": {"models": {"same": "既定"}}
        }));
        assert_eq!(presets.len(), 1);
        assert_eq!(presets[0].model, "copilot_cli/same");
    }
}
