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
fn retired_command_names_require_an_explicit_root_prompt() {
    for name in ["cloud", "cloud-tasks", "apply", "a"] {
        for args in [
            vec!["codex", name],
            vec!["codex", name, "--help"],
            vec!["codex", name, "exec", "work"],
            vec!["codex", "--remote", "cloud", name, "exec", "--help"],
        ] {
            assert_eq!(
                try_parse_from(args).unwrap_err().kind(),
                clap::error::ErrorKind::InvalidSubcommand,
            );
        }
        let cli =
            try_parse_from(["codex", "--remote", "cloud", "--", name]).expect("explicit prompt");
        assert_eq!(cli.interactive.prompt.as_deref(), Some(name));
    }
}

#[test]
fn preserves_scoped_overrides_and_forwarded_arguments() {
    let mut cli = try_parse_from([
        "codex",
        "--config=features.unified_exec=true",
        "--disable",
        "unified_exec",
        "mcp",
        "-cmodel=example",
        "add",
        "example",
        "-c",
        "features.unified_exec=true",
        "--",
        "program",
        "-c",
        "payload",
    ])
    .expect("parse");
    assert_eq!(
        cli.config_overrides.raw_overrides,
        [
            "features.unified_exec=true",
            "model=example",
            "features.unified_exec=true"
        ]
    );
    super::expand_flags(&mut cli).expect("expand");
    let Some(Subcommand::Mcp(mut mcp)) = cli.subcommand else {
        panic!("expected mcp");
    };
    crate::prepend_config_flags(&mut mcp.config_overrides, cli.config_overrides);
    assert_eq!(
        mcp.config_overrides.raw_overrides,
        [
            "features.unified_exec=true",
            "model=example",
            "features.unified_exec=true",
            "features.unified_exec=false",
            "features.unified_exec=true"
        ]
    );
    let McpSubcommand::Add(add) = mcp.subcommand else {
        panic!("expected add");
    };
    assert_eq!(
        add.transport_args.stdio.expect("stdio transport").command,
        ["program", "-c", "payload"],
    );
}

#[test]
fn fork_keeps_explicit_overrides_in_a_single_prefix_for_usage_counting() {
    let mut cli = try_parse_from([
        "codex",
        "--disable",
        "unified_exec",
        "fork",
        "--last",
        "-c",
        "model=example",
    ])
    .expect("parse");
    cli.interactive.shared.override_usage =
        codex_utils_cli::OverrideUsage::capture(&cli.config_overrides).expect("capture");
    super::expand_flags(&mut cli).expect("expand");
    let Some(Subcommand::Fork(fork)) = cli.subcommand else {
        panic!("expected fork");
    };
    let tui = crate::finalize_fork_interactive(
        cli.interactive,
        cli.config_overrides,
        fork.session_id,
        fork.last,
        fork.all,
        fork.config_overrides.0,
    );
    assert_eq!(tui.shared.override_usage.explicit_entries(), 1);
    assert_eq!(
        tui.config_overrides.raw_overrides,
        ["model=example", "features.unified_exec=false"]
    );
}
