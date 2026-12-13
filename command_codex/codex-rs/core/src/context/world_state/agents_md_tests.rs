// AiDiy: Keep external Insta snapshot filenames short for Windows checkouts.
use super::super::PreviousSectionState;
use super::super::test_support::render_section_cases;
use super::*;

#[test]
fn snapshots() {
    use PreviousSectionState::Absent;
    use PreviousSectionState::Known;
    use PreviousSectionState::Unknown;

    let empty = AgentsMdState::default();
    let project_formatter = LoadedAgentsMd::from_text_for_testing("use the project formatter");
    let project_formatter = AgentsMdState::new(Some(&project_formatter));
    let old = LoadedAgentsMd::from_text_for_testing("old instructions");
    let old = AgentsMdState::new(Some(&old));
    let new = LoadedAgentsMd::from_text_for_testing("new instructions");
    let new = AgentsMdState::new(Some(&new));

    insta::with_settings!({prepend_module_to_snapshot => false}, {
        insta::assert_snapshot!("agents_md_snapshots", render_section_cases(&[
            (Absent, Absent),
            (Absent, Known(&empty)),
            (Absent, Known(&project_formatter)),
            (Known(&project_formatter), Known(&project_formatter)),
            (Known(&old), Known(&new)),
            (Known(&new), Known(&empty)),
            (Unknown, Known(&new)),
            (Unknown, Known(&empty)),
        ]))
    });
}
