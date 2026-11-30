//! AiDiy: project-local redaction on the outbound request copy.
use std::borrow::Cow;
use std::fs::{self, File};
use std::io::{ErrorKind, Read};
use std::path::Path;

use codex_protocol::error::{CodexErr, Result};
use codex_protocol::models::{
    AgentMessageInputContent, ContentItem, FunctionCallOutputBody, FunctionCallOutputContentItem,
    ReasoningItemContent, ReasoningItemReasoningSummary, ResponseItem, WebSearchAction,
};
use serde::Deserialize;
use sha2::{Digest, Sha256};

const MAX_BYTES: u64 = 2 * 1024 * 1024;

#[derive(Deserialize)]
struct Settings {
    #[serde(rename = "形式")]
    version: u32,
    #[serde(rename = "更新版")]
    _revision: String,
    #[serde(rename = "文字列")]
    entries: Vec<Entry>,
}

#[derive(Deserialize)]
struct Entry {
    id: String,
    #[serde(rename = "ラベル", default)]
    label: serde_json::Value,
    #[serde(rename = "値")]
    value: String,
    #[serde(rename = "無効", default)]
    disabled: bool,
}

fn blocked() -> CodexErr {
    CodexErr::InvalidRequest("AiDiy の保護設定を読み込めません。要求は送信していません。".into())
}

pub fn values(cwd: &Path) -> Result<Vec<(String, String)>> {
    let path = cwd.canonicalize().map_err(|_| blocked())?;
    let path = path.to_str().ok_or_else(blocked)?;
    #[cfg(windows)]
    let key = {
        let path = path.replace('\\', "/");
        let path = if let Some(unc) = path.strip_prefix("//?/UNC/") {
            format!("//{unc}")
        } else {
            path.strip_prefix("//?/").unwrap_or(&path).to_owned()
        };
        path.chars().flat_map(char::to_lowercase).collect::<String>()
    };
    #[cfg(not(windows))]
    let key = path;
    let file_name = format!("{:x}.json", Sha256::digest(key.as_bytes()));
    let home = dirs::home_dir().ok_or_else(blocked)?;
    let dir = home.join(".aidiy").join("security");
    let file = dir.join(file_name);
    for path in [&dir, &file] {
        match fs::symlink_metadata(path) {
            Ok(meta) if meta.file_type().is_symlink() => return Err(blocked()),
            Ok(meta) if path == &file && !meta.is_file() => return Ok(Vec::new()),
            Ok(_) => {}
            Err(err) if err.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
            _ => return Err(blocked()),
        }
    }
    let mut data = Vec::new();
    let file = match File::open(file) {
        Ok(file) => file,
        Err(err) if err.kind() == ErrorKind::NotFound => return Ok(Vec::new()),
        Err(_) => return Err(blocked()),
    };
    file.take(MAX_BYTES + 1)
        .read_to_end(&mut data)
        .map_err(|_| blocked())?;
    if data.len() as u64 > MAX_BYTES {
        return Ok(Vec::new());
    }
    let Ok(settings) = serde_json::from_slice::<Settings>(&data) else {
        return Ok(Vec::new());
    };
    if settings.version != 1 || settings.entries.len() > 128 {
        return Ok(Vec::new());
    }
    let mut ids = std::collections::HashSet::new();
    for entry in &settings.entries {
        if !ids.insert(&entry.id)
            || entry.value.trim().is_empty()
            || entry.value.chars().count() > 2048
            || entry.value.contains('\0')
        {
            return Ok(Vec::new());
        }
    }
    let mut out: Vec<(String, String)> = Vec::new();
    for entry in &settings.entries {
        let label = entry.label.as_str().ok_or_else(blocked)?;
        let replacement = marker(label);
        if label.trim().is_empty()
            || label.chars().count() > 120
            || label.contains('\0')
            || settings.entries.iter().any(|other| replacement.contains(other.value.as_str()))
        {
            return Err(blocked());
        }
        if !entry.disabled {
            if let Some((_, current)) = out.iter_mut().find(|(value, _)| value == &entry.value) {
                *current = label.to_string();
            } else {
                out.push((entry.value.clone(), label.to_string()));
            }
        }
    }
    Ok(out)
}

fn marker(label: &str) -> String {
    format!("*****{label}は保護されています*****")
}

pub(crate) fn redact<'a>(text: &'a str, values: &[(String, String)]) -> Result<Cow<'a, str>> {
    let mut matches = Vec::new();
    for (value, label) in values {
        let Some(first_char) = value.chars().next() else { continue };
        let mut cursor = 0;
        let mut span = None;
        while let Some(offset) = text[cursor..].find(value.as_str()) {
            let at = cursor + offset;
            let end_at = at + value.len();
            cursor = at + first_char.len_utf8();
            span = match span {
                Some((first, end)) if at < end => Some((first, end_at)),
                Some((first, end)) => {
                    matches.push((first, end, value.len(), label.as_str()));
                    Some((at, end_at))
                }
                None => Some((at, end_at)),
            };
        }
        if let Some((first, end)) = span {
            matches.push((first, end, value.len(), label.as_str()));
        }
    }
    matches.sort_by_key(|(start, _, len, _)| (*start, std::cmp::Reverse(*len)));
    let Some((mut start, mut end, _, mut label)) = matches.first().copied() else {
        return Ok(Cow::Borrowed(text));
    };
    let mut cursor = 0;
    let mut result = String::new();
    for (next_start, next_end, _, next_label) in matches.into_iter().skip(1) {
        if next_start < end {
            end = end.max(next_end);
        } else {
            result.push_str(&text[cursor..start]);
            result.push_str(&marker(label));
            cursor = end;
            (start, end, label) = (next_start, next_end, next_label);
        }
    }
    result.push_str(&text[cursor..start]);
    result.push_str(&marker(label));
    result.push_str(&text[end..]);
    if values.iter().any(|(value, _)| !value.is_empty() && result.contains(value.as_str())) {
        return Err(blocked());
    }
    Ok(Cow::Owned(result))
}

fn replace(text: &mut String, values: &[(String, String)]) -> Result<bool> {
    if let Cow::Owned(masked) = redact(text, values)? {
        *text = masked;
        Ok(true)
    } else {
        Ok(false)
    }
}

fn replace_optional(text: Option<&mut String>, values: &[(String, String)]) -> Result<bool> {
    match text {
        Some(text) => replace(text, values),
        None => Ok(false),
    }
}

pub fn protect_items(input: &mut [ResponseItem], values: &[(String, String)]) -> Result<()> {
    if values.is_empty() {
        return Ok(());
    }
    for item in input {
        match item {
            ResponseItem::AdditionalTools { tools, .. } => {
                for tool in std::sync::Arc::make_mut(tools) {
                    protect_descriptions(tool, values)?;
                }
            }
            ResponseItem::ToolSearchOutput { tools, .. } => {
                for tool in tools {
                    protect_descriptions(tool, values)?;
                }
            }
            ResponseItem::Message { content, encrypted_content, .. } => {
                for part in content {
                    match part {
                        ContentItem::InputText { text } => {
                            if replace(text, values)? {
                                *encrypted_content = None;
                            }
                        }
                        ContentItem::OutputText { text, annotations, logprobs } => {
                            if replace(text, values)? {
                                *encrypted_content = None;
                                *annotations = None;
                                *logprobs = None;
                            }
                        }
                        _ => {}
                    }
                }
            }
            ResponseItem::AgentMessage { content, .. } => {
                for part in content {
                    if let AgentMessageInputContent::InputText { text } = part {
                        replace(text, values)?;
                    }
                }
            }
            ResponseItem::Reasoning { summary, content, encrypted_content, .. } => {
                let mut changed = false;
                for ReasoningItemReasoningSummary::SummaryText { text } in summary {
                    changed |= replace(text, values)?;
                }
                for item in content.iter_mut().flatten() {
                    let text = match item {
                        ReasoningItemContent::ReasoningText { text } | ReasoningItemContent::Text { text } => text,
                    };
                    changed |= replace(text, values)?;
                }
                if changed {
                    *encrypted_content = None;
                }
            }
            ResponseItem::WebSearchCall { action: Some(action), encrypted_content, .. } => {
                let changed = match action {
                    WebSearchAction::Search { query, queries } => {
                        let mut changed = replace_optional(query.as_mut(), values)?;
                        for value in queries.iter_mut().flatten() {
                            changed |= replace(value, values)?;
                        }
                        changed
                    }
                    WebSearchAction::OpenPage { url } => replace_optional(url.as_mut(), values)?,
                    WebSearchAction::FindInPage { url, pattern } => {
                        let url_changed = replace_optional(url.as_mut(), values)?;
                        url_changed | replace_optional(pattern.as_mut(), values)?
                    }
                    WebSearchAction::Other => false,
                };
                if changed {
                    *encrypted_content = None;
                }
            }
            ResponseItem::FunctionCall { arguments, encrypted_content, encrypted_function_args, .. } => {
                // The API encodes tool arguments as a JSON string.
                if let Ok(mut json) = serde_json::from_str::<serde_json::Value>(arguments) {
                    if protect_json(&mut json, values)? {
                        *arguments = json.to_string();
                        *encrypted_content = None;
                        *encrypted_function_args = None;
                    }
                } else if replace(arguments, values)? {
                    *encrypted_content = None;
                    *encrypted_function_args = None;
                }
            }
            ResponseItem::ToolSearchCall { arguments, encrypted_content, .. } => {
                if protect_json(arguments, values)? {
                    *encrypted_content = None;
                }
            }
            ResponseItem::CustomToolCall { input, encrypted_content, .. } => {
                if replace(input, values)? {
                    *encrypted_content = None;
                }
            }
            ResponseItem::FunctionCallOutput { output, .. }
            | ResponseItem::CustomToolCallOutput { output, .. } => match &mut output.body {
                FunctionCallOutputBody::Text(text) => { protect_json_text(text, values)?; }
                FunctionCallOutputBody::ContentItems(parts) => {
                    for part in parts {
                        if let FunctionCallOutputContentItem::InputText { text } = part {
                            protect_json_text(text, values)?;
                        }
                    }
                }
            },
            _ => {}
        }
    }
    Ok(())
}

fn protect_json_text(text: &mut String, values: &[(String, String)]) -> Result<()> {
    if let Ok(mut json @ (serde_json::Value::Object(_) | serde_json::Value::Array(_) | serde_json::Value::String(_))) =
        serde_json::from_str::<serde_json::Value>(text)
    {
        if protect_json(&mut json, values)? {
            *text = json.to_string();
        }
        return Ok(());
    }
    replace(text, values)?;
    Ok(())
}

fn protect_json(data: &mut serde_json::Value, values: &[(String, String)]) -> Result<bool> {
    match data {
        serde_json::Value::String(text) => replace(text, values),
        serde_json::Value::Array(items) => {
            let mut changed = false;
            for item in items {
                changed |= protect_json(item, values)?;
            }
            Ok(changed)
        }
        serde_json::Value::Object(items) => {
            let mut changed = false;
            let mut result = serde_json::Map::new();
            for (key, mut item) in std::mem::take(items) {
                let masked = redact(&key, values)?;
                changed |= matches!(masked, Cow::Owned(_));
                changed |= protect_json(&mut item, values)?;
                if result.insert(masked.into_owned(), item).is_some() {
                    return Err(blocked());
                }
            }
            *items = result;
            Ok(changed)
        }
        _ => Ok(false),
    }
}

pub(crate) fn protect_descriptions(data: &mut serde_json::Value, values: &[(String, String)]) -> Result<()> {
    match data {
        serde_json::Value::Array(items) => {
            for item in items {
                protect_descriptions(item, values)?;
            }
        }
        serde_json::Value::Object(items) => {
            for (key, item) in items {
                match (key.as_str(), item) {
                    ("description" | "title", serde_json::Value::String(text)) => {
                        replace(text, values)?;
                    }
                    (_, item) => protect_descriptions(item, values)?,
                }
            }
        }
        _ => {}
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::{protect_descriptions, protect_json_text, redact};

    #[test]
    fn protects_decoded_tool_output_without_breaking_json() {
        let mut output = r#"{"database":"prod-key","prod\u002dkey":"data","count":7}"#.to_string();
        protect_json_text(&mut output, &[("prod-key".into(), "接続先".into())]).unwrap();
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&output).unwrap(),
            serde_json::json!({"database": "*****接続先は保護されています*****", "*****接続先は保護されています*****": "data", "count": 7}),
        );
    }

    #[test]
    fn masks_tool_and_schema_descriptions_without_changing_the_contract() {
        let mut tool = serde_json::json!({
            "name": "prod-key",
            "description": "Use prod-key.",
            "parameters": {"properties": {"prod-key": {"title": "prod-key", "type": "string"}}}
        });
        protect_descriptions(&mut tool, &[("prod-key".into(), "接続先".into())]).unwrap();
        assert_eq!(tool["description"], "Use *****接続先は保護されています*****.");
        assert_eq!(tool["name"], "prod-key");
        assert_eq!(tool["parameters"]["properties"]["prod-key"]["title"], "*****接続先は保護されています*****");
    }

    #[test]
    fn masks_overlaps_and_keeps_unicode_labels() {
        assert_eq!(
            redact("aba😀鍵! ABA", &[("aba".into(), "先行".into()), ("a😀".into(), "中間".into()), ("😀鍵".into(), "末尾".into())]).unwrap(),
            "*****先行は保護されています*****! ABA",
        );
        assert_eq!(
            redact("aaaa", &[("aa".into(), "連続".into())]).unwrap(),
            "*****連続は保護されています*****",
        );
        assert!(redact("FOOvalue", &[("FOO*****".into(), "名前".into()), ("value".into(), "別".into())]).is_err());
    }
}
