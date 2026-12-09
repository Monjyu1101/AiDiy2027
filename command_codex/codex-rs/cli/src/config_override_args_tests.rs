//! Regression coverage for overrides split across CLI command boundaries.

use super::try_parse_from;
use crate::Subcommand;
use crate::mcp_cmd::McpSubcommand;
use pretty_assertions::assert_eq;

// AiDiy: parserからtypedモデルと設定への受け渡しを確認する。
#[test]
fn aidiy_model_effort_reaches_tui_exec_and_session_commands() {
    for prefix in [
        vec![],
        vec!["exec"],
        vec!["resume", "--last"],
        vec!["fork", "--last"],
    ] {
        for flags in [
            vec!["--model", "openai_oauth/gpt-test,high"],
            vec!["--model=openai_oauth/gpt-test,high"],
            vec!["-m", "openai_oauth/gpt-test,high"],
        ] {
            let args = [vec!["codex"], prefix.clone(), flags].concat();
            let cli = try_parse_from(args).expect("parse model effort");
            assert_eq!(
                cli.config_overrides
                    .raw_overrides
                    .first()
                    .map(String::as_str),
                Some("model_reasoning_effort=\"high\"")
            );
            let model = match &cli.subcommand {
                Some(Subcommand::Exec(exec)) => &exec.shared.model,
                Some(Subcommand::Resume(resume)) => &resume.config_overrides.0.shared.model,
                Some(Subcommand::Fork(fork)) => &fork.config_overrides.0.shared.model,
                _ => &cli.interactive.shared.model,
            };
            assert_eq!(model.as_deref(), Some("openai_oauth/gpt-test"));
        }
    }
}

#[test]
fn aidiy_explicit_effort_wins_and_prompt_is_unchanged() {
    for args in [
        vec![
            "codex",
            "-c",
            "model_reasoning_effort=\"low\"",
            "exec",
            "-m",
            "gpt-test,high",
            "本文,high",
        ],
        vec![
            "codex",
            "exec",
            "-m",
            "gpt-test,high",
            "-c",
            "model_reasoning_effort=\"low\"",
            "本文,high",
        ],
    ] {
        let cli = try_parse_from(args).expect("parse");
        assert_eq!(
            cli.config_overrides
                .raw_overrides
                .last()
                .map(String::as_str),
            Some("model_reasoning_effort=\"low\"")
        );
        let Some(Subcommand::Exec(exec)) = cli.subcommand else {
            panic!("exec");
        };
        assert_eq!(exec.prompt.as_deref(), Some("本文,high"));
    }
    assert!(try_parse_from(["codex", "--model", "gpt-test,hgih"]).is_err());
    let cli = try_parse_from(["codex", "--", "--model=gpt-test,high"]).expect("literal prompt");
    assert_eq!(
        cli.interactive.prompt.as_deref(),
        Some("--model=gpt-test,high")
    );
    assert!(cli.config_overrides.raw_overrides.is_empty());
}

#[test]
fn preserves_scoped_overrides_and_forwarded_arguments() {
    let cli = try_parse_from([
        "codex",
        "--config=a=1",
        "mcp",
        "-cb=2",
        "add",
        "example",
        "-c",
        "a=3",
        "--",
        "program",
        "-c",
        "payload",
    ])
    .expect("parse");
    assert_eq!(cli.config_overrides.raw_overrides, ["a=1", "b=2", "a=3"]);
    let Some(Subcommand::Mcp(mcp)) = cli.subcommand else {
        panic!("expected mcp");
    };
    assert_eq!(mcp.config_overrides.raw_overrides, ["a=3"]);
    let McpSubcommand::Add(add) = mcp.subcommand else {
        panic!("expected add");
    };
    assert_eq!(
        add.transport_args.stdio.expect("stdio transport").command,
        ["program", "-c", "payload"],
    );
}
