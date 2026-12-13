// AiDiy: Keep external Insta snapshot filenames short for Windows checkouts.
use super::super::*;

#[test]
fn choice_labels_and_descriptions_keep_complete_url_destinations() {
    let label = "https://github.com/openai/codex/pull/12345?diff=split";
    let description = "https://example.com/releases/review/complete-destination";
    let mut snapshots = Vec::new();
    for prefix_label in [false, true] {
        for wrap_indent in [Some(0), None] {
            let mut row = GenericDisplayRow {
                name: format!("日本語 {label}"),
                description: Some(description.into()),
                wrap_indent,
                ..Default::default()
            };
            if prefix_label {
                row.name_prefix_spans = vec!["1. ".into(), std::mem::take(&mut row.name).bold()];
                row.description = None;
            }
            let rows = [row];
            for single_line in [false, true] {
                let area = Rect::new(0, 0, 48, if single_line { 1 } else { 12 });
                let mut buf = Buffer::empty(area);
                if single_line {
                    render_rows_single_line_with_col_width_mode(
                        area,
                        &mut buf,
                        &rows,
                        &ScrollState::new(),
                        /*max_results*/ 1,
                        "",
                        ColumnWidthConfig::default(),
                    );
                } else {
                    render_rows(
                        area,
                        &mut buf,
                        &rows,
                        &ScrollState::new(),
                        /*max_results*/ 1,
                        "",
                    );
                }
                let mut linked = 0;
                for cell in &buf.content {
                    if cell.symbol().contains("\x1b]8;;") {
                        linked += 1;
                        assert!(
                            [label, description].iter().any(|url| cell
                                .symbol()
                                .starts_with(&format!("\x1b]8;;{url}\x07")))
                        );
                        assert_ne!(crate::terminal_hyperlinks::strip_osc8(cell.symbol()), "…");
                    }
                }
                assert!(linked > 0);
                let urls = if prefix_label {
                    vec![label]
                } else {
                    vec![label, description]
                };
                for url in urls {
                    let visible = buf
                        .content
                        .iter()
                        .filter(|cell| cell.symbol().starts_with(&format!("\x1b]8;;{url}\x07")))
                        .map(|cell| crate::terminal_hyperlinks::strip_osc8(cell.symbol()))
                        .collect::<String>();
                    assert!(!visible.is_empty() && url.starts_with(&visible));
                }
                let visible = buf
                    .content
                    .chunks(48)
                    .map(|row| {
                        row.iter()
                            .map(|cell| crate::terminal_hyperlinks::strip_osc8(cell.symbol()))
                            .collect::<String>()
                            .trim_end()
                            .to_owned()
                    })
                    .collect::<Vec<_>>()
                    .join("\n");
                snapshots.push(format!(
                "prefix label: {prefix_label}, wrapped label: {}, single line: {single_line}\n{visible}",
                wrap_indent.is_some()
            ));
            }
        }
    }
    insta::with_settings!({prepend_module_to_snapshot => false}, {
        insta::assert_snapshot!("choice_wrapped_urls", snapshots.join("\n\n"))
    });
}


#[test]
fn single_line_layout_clips_long_model_descriptions_without_consuming_extra_rows() {
    let row = GenericDisplayRow {
        name: "openai_oauth/gpt-6.2-sol".into(),
        description: Some("2026/12/10 - 日本語の長いモデル説明".into()),
        ..Default::default()
    };
    let single_line = wrap_row_lines(&row, 26, 42, SelectionDescriptionLayout::SingleLine);
    assert_eq!(single_line.len(), 1);
    let display = single_line[0].line.to_string();
    assert!(display.starts_with(&row.name));
    assert!(display.contains("2026/12/10"));
    assert!(display.ends_with("…"));
    assert!(wrap_row_lines(&row, 26, 42, SelectionDescriptionLayout::Columns).len() > 1);
}
