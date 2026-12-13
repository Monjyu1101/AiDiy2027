//! Collect explicit config arguments in order before expanding root launch flags.

use crate::MultitoolCli;
use crate::Subcommand;
use clap::CommandFactory;
use clap::FromArgMatches;
use codex_utils_cli::collect_config_overrides;
use std::ffi::OsString;

#[path = "aidiy_model_effort.rs"]
mod aidiy_model_effort;

pub(super) fn try_parse_from(
    args: impl IntoIterator<Item = impl Into<OsString>>,
) -> Result<MultitoolCli, clap::Error> {
    let args: Vec<OsString> = args.into_iter().map(Into::into).collect();
    let mut command = MultitoolCli::command();
    // A retired command can otherwise become a prompt, even in `cloud exec work`.
    // Let clap distinguish root prompts from option values and subcommand arguments.
    for (index, arg) in args
        .iter()
        .enumerate()
        .skip(1)
        .take_while(|(_, arg)| *arg != "--")
    {
        if let Some(name @ ("cloud" | "cloud-tasks" | "apply" | "a")) = arg.to_str()
            && let Ok(prefix) = command.clone().try_get_matches_from(&args[..=index])
            && prefix.subcommand().is_none()
            && prefix
                .get_one::<String>("prompt")
                .is_some_and(|prompt| prompt == name)
        {
            return Err(command.error(
                clap::error::ErrorKind::InvalidSubcommand,
                format!("unrecognized subcommand '{name}'"),
            ));
        }
    }
    let mut matches = command.try_get_matches_from_mut(&args)?;
    crate::queue_cmd::validate_options(&command, &matches)?;
    let mut cli = MultitoolCli::from_arg_matches_mut(&mut matches)
        .map_err(|error| error.format(&mut command))?;
    if cli.subcommand.is_some() && !cli.config_overrides.raw_overrides.is_empty() {
        // Keep child copies unchanged: dispatch merges apply them after feature overrides.
        cli.config_overrides = collect_config_overrides(MultitoolCli::command(), args)?;
    }

    // AiDiy: typed model fieldsだけを処理し、プロンプトや転送コマンドの引数は触らない。
    let root_effort = aidiy_model_effort::take_model_effort(&mut cli.interactive.shared.model)
        .map_err(|message| command.error(clap::error::ErrorKind::ValueValidation, message))?;
    let child_model = match &mut cli.subcommand {
        Some(crate::Subcommand::Exec(exec)) => Some(&mut exec.shared.model),
        Some(crate::Subcommand::Resume(resume)) => {
            Some(&mut resume.config_overrides.0.shared.model)
        }
        Some(crate::Subcommand::Fork(fork)) => Some(&mut fork.config_overrides.0.shared.model),
        _ => None,
    };
    let child_effort = child_model
        .map(aidiy_model_effort::take_model_effort)
        .transpose()
        .map_err(|message| command.error(clap::error::ErrorKind::ValueValidation, message))?
        .flatten();
    if let Some(effort) = child_effort.or(root_effort) {
        // 明示 -c model_reasoning_effort は、省略指定より常に優先する。
        cli.config_overrides.raw_overrides.insert(0, effort);
    }
    Ok(cli)
}

/// Before expansion, the root contains every explicit `-c` exactly once.
/// Child copies still participate in command-specific precedence during dispatch.
pub(super) fn expand_flags(cli: &mut MultitoolCli) -> anyhow::Result<()> {
    cli.config_overrides
        .raw_overrides
        .extend(cli.feature_toggles.to_overrides()?);
    if !matches!(
        cli.subcommand,
        None | Some(Subcommand::Agents(_) | Subcommand::Resume(_) | Subcommand::Fork(_))
    ) {
        cli.interactive
            .shared
            .take_auto_review_config_overrides(&mut cli.config_overrides);
    }
    Ok(())
}

#[cfg(test)]
#[path = "config_override_args_tests.rs"]
mod tests;
