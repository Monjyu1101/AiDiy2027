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
    #[serde(rename = "値")]
    value: String,
    #[serde(rename = "無効", default)]
    disabled: bool,
}

fn blocked() -> CodexErr {
    CodexErr::InvalidRequest("AiDiy の保護設定を読み込めません。要求は送信していません。".into())
}

pub fn values(cwd: &Path) -> Result<Vec<String>> {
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
    let mut out = Vec::with_capacity(settings.entries.len());
    for entry in settings.entries {
        if !ids.insert(entry.id)
            || entry.value.trim().is_empty()
            || entry.value.chars().count() > 2048
            || entry.value.contains('\0')
        {
            return Ok(Vec::new());
        }
        if !entry.disabled {
            out.push(entry.value);
        }
    }
    Ok(out)
}

pub(crate) fn redact<'a>(text: &'a str, values: &[String]) -> Cow<'a, str> {
    let mut marks: Option<Vec<i32>> = None;
    for value in values {
        let Some(first) = value.chars().next() else { continue };
        let mut start = 0;
        while let Some(offset) = text[start..].find(value) {
            let at = start + offset;
            let marks = marks.get_or_insert_with(|| vec![0; text.len() + 1]);
            marks[at] += 1;
            marks[at + value.len()] -= 1;
            start = at + first.len_utf8();
        }
    }
    let Some(marks) = marks else { return Cow::Borrowed(text) };
    let mut active = 0;
    Cow::Owned(text.char_indices().map(|(i, ch)| {
        active += marks[i];
        if active > 0 { '*' } else { ch }
    }).collect())
}

fn replace(text: &mut String, values: &[String]) -> bool {
    if let Cow::Owned(masked) = redact(text, values) {
        *text = masked;
        true
    } else {
        false
    }
}

pub fn protect_items(input: &mut [ResponseItem], values: &[String]) {
    if values.is_empty() {
        return;
    }
    for item in input {
        match item {
            ResponseItem::AdditionalTools { tools, .. } => {
                for tool in std::sync::Arc::make_mut(tools) {
                    protect_descriptions(tool, values);
                }
            }
            ResponseItem::ToolSearchOutput { tools, .. } => {
                for tool in tools {
                    protect_descriptions(tool, values);
                }
            }
            ResponseItem::Message { content, encrypted_content, .. } => {
                for part in content {
                    match part {
                        ContentItem::InputText { text } => {
                            if replace(text, values) {
                                *encrypted_content = None;
                            }
                        }
                        ContentItem::OutputText { text, annotations, logprobs } => {
                            if replace(text, values) {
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
                        replace(text, values);
                    }
                }
            }
            ResponseItem::Reasoning { summary, content, encrypted_content, .. } => {
                let mut changed = false;
                for ReasoningItemReasoningSummary::SummaryText { text } in summary {
                    changed |= replace(text, values);
                }
                for item in content.iter_mut().flatten() {
                    let text = match item {
                        ReasoningItemContent::ReasoningText { text } | ReasoningItemContent::Text { text } => text,
                    };
                    changed |= replace(text, values);
                }
                if changed {
                    *encrypted_content = None;
                }
            }
            ResponseItem::WebSearchCall { action: Some(action), encrypted_content, .. } => {
                let changed = match action {
                    WebSearchAction::Search { query, queries } => {
                        let mut changed = query.as_mut().is_some_and(|value| replace(value, values));
                        for value in queries.iter_mut().flatten() {
                            changed |= replace(value, values);
                        }
                        changed
                    }
                    WebSearchAction::OpenPage { url } => url.as_mut().is_some_and(|value| replace(value, values)),
                    WebSearchAction::FindInPage { url, pattern } => {
                        let url_changed = url.as_mut().is_some_and(|value| replace(value, values));
                        url_changed | pattern.as_mut().is_some_and(|value| replace(value, values))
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
                    if protect_json(&mut json, values) {
                        *arguments = json.to_string();
                        *encrypted_content = None;
                        *encrypted_function_args = None;
                    }
                } else if replace(arguments, values) {
                    *encrypted_content = None;
                    *encrypted_function_args = None;
                }
            }
            ResponseItem::ToolSearchCall { arguments, encrypted_content, .. } => {
                if protect_json(arguments, values) {
                    *encrypted_content = None;
                }
            }
            ResponseItem::CustomToolCall { input, encrypted_content, .. } => {
                if replace(input, values) {
                    *encrypted_content = None;
                }
            }
            ResponseItem::FunctionCallOutput { output, .. }
            | ResponseItem::CustomToolCallOutput { output, .. } => match &mut output.body {
                FunctionCallOutputBody::Text(text) => { protect_json_text(text, values); }
                FunctionCallOutputBody::ContentItems(parts) => {
                    for part in parts {
                        if let FunctionCallOutputContentItem::InputText { text } = part {
                            protect_json_text(text, values);
                        }
                    }
                }
            },
            _ => {}
        }
    }
}

fn protect_json_text(text: &mut String, values: &[String]) {
    if let Ok(mut json @ (serde_json::Value::Object(_) | serde_json::Value::Array(_) | serde_json::Value::String(_))) =
        serde_json::from_str::<serde_json::Value>(text)
    {
        if protect_json(&mut json, values) {
            *text = json.to_string();
        }
        return;
    }
    replace(text, values);
}

fn protect_json(data: &mut serde_json::Value, values: &[String]) -> bool {
    match data {
        serde_json::Value::String(text) => replace(text, values),
        serde_json::Value::Array(items) => items.iter_mut().fold(false, |changed, item| protect_json(item, values) || changed),
        serde_json::Value::Object(items) => {
            let mut changed = false;
            for item in items.values_mut() {
                changed |= protect_json(item, values);
            }
            if items.keys().any(|key| matches!(redact(key, values), Cow::Owned(_))) {
                *items = std::mem::take(items)
                    .into_iter()
                    .map(|(key, item)| (redact(&key, values).into_owned(), item))
                    .collect();
                changed = true;
            }
            changed
        }
        _ => false,
    }
}

pub(crate) fn protect_descriptions(data: &mut serde_json::Value, values: &[String]) {
    match data {
        serde_json::Value::Array(items) => {
            for item in items {
                protect_descriptions(item, values);
            }
        }
        serde_json::Value::Object(items) => {
            for (key, item) in items {
                match (key.as_str(), item) {
                    ("description" | "title", serde_json::Value::String(text)) => {
                        replace(text, values);
                    }
                    (_, item) => protect_descriptions(item, values),
                }
            }
        }
        _ => {}
    }
}

#[cfg(test)]
mod tests {
    use super::{protect_descriptions, protect_json_text, redact};

    #[test]
    fn protects_decoded_tool_output_without_breaking_json() {
        let mut output = r#"{"database":"prod-key","prod\u002dkey":"data","count":7}"#.to_string();
        protect_json_text(&mut output, &["prod-key".into()]);
        assert_eq!(
            serde_json::from_str::<serde_json::Value>(&output).unwrap(),
            serde_json::json!({"database": "********", "********": "data", "count": 7}),
        );
    }

    #[test]
    fn masks_tool_and_schema_descriptions_without_changing_the_contract() {
        let mut tool = serde_json::json!({
            "name": "prod-key",
            "description": "Use prod-key.",
            "parameters": {"properties": {"prod-key": {"title": "prod-key", "type": "string"}}}
        });
        protect_descriptions(&mut tool, &["prod-key".into()]);
        assert_eq!(tool["description"], "Use ********.");
        assert_eq!(tool["name"], "prod-key");
        assert_eq!(tool["parameters"]["properties"]["prod-key"]["title"], "********");
    }

    #[test]
    fn masks_overlaps_and_counts_unicode_characters() {
        assert_eq!(redact("aba😀鍵! ABA", &["aba".into(), "a😀".into(), "😀鍵".into()]), "*****! ABA");
        assert_eq!(redact("aaaa", &["aa".into()]), "****");
    }
}
