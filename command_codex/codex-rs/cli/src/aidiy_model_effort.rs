// AiDiy: CLIの model,effort 省略指定。APIへ送るモデルIDにはサフィックスを残さない。
pub(super) fn take_model_effort(
    model: &mut Option<String>,
) -> Result<Option<String>, &'static str> {
    let Some(value) = model.as_deref() else {
        return Ok(None);
    };
    let Some((name, suffix)) = value.rsplit_once(',') else {
        return Ok(None);
    };
    let name = name.trim();
    let mut effort = suffix.trim().to_ascii_lowercase();
    if effort == "off" {
        effort = "none".to_owned();
    }
    if name.is_empty()
        || name.contains(',')
        || !matches!(
            effort.as_str(),
            "none"
                | "minimal"
                | "low"
                | "medium"
                | "high"
                | "xhigh"
                | "max"
                | "ultra"
                | "persistent"
        )
    {
        return Err(
            "--model は モデル名,high の形式で指定してください（none/minimal/low/medium/high/xhigh/max/ultra/persistent）。",
        );
    }
    *model = Some(name.to_owned());
    Ok(Some(format!("model_reasoning_effort=\"{effort}\"")))
}

#[cfg(test)]
mod tests {
    use super::take_model_effort;

    #[test]
    fn separates_effort_without_changing_route_or_model_tags() {
        for name in [
            "gpt-test",
            "openai_oauth/gpt-test",
            "openrt_chat/vendor/model:free",
            "ollama_chat/model:20b",
        ] {
            let mut model = Some(format!(" {name}, HIGH "));
            assert_eq!(
                take_model_effort(&mut model),
                Ok(Some("model_reasoning_effort=\"high\"".to_owned()))
            );
            assert_eq!(model.as_deref(), Some(name));
        }
        let mut model = Some("model,off".to_owned());
        assert_eq!(
            take_model_effort(&mut model),
            Ok(Some("model_reasoning_effort=\"none\"".to_owned()))
        );
    }

    #[test]
    fn preserves_plain_models_and_rejects_malformed_suffixes() {
        for value in [None, Some("vendor/model:free".to_owned())] {
            let mut model = value.clone();
            assert_eq!(take_model_effort(&mut model), Ok(None));
            assert_eq!(model, value);
        }
        for value in [",high", "model,", "model,hgih", "model,low,high"] {
            let mut model = Some(value.to_owned());
            assert!(take_model_effort(&mut model).is_err());
            assert_eq!(model.as_deref(), Some(value));
        }
    }
}
