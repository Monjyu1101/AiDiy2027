//! Resolve session and launch service tiers against client preferences and the server catalog.

use codex_features::Feature;
use codex_features::Features;
use codex_protocol::config_types::SERVICE_TIER_DEFAULT_REQUEST_VALUE;
use codex_protocol::config_types::ServiceTier;
use codex_protocol::openai_models::ModelPreset;
use codex_protocol::openai_models::ModelServiceTier;
use codex_protocol::openai_models::ReasoningEffort;

// AiDiy: Persistent では OpenAI OAuth の Fast を引き継がない。
pub(crate) fn aidiy_persistent_requires_standard(
    model: &str,
    effort: Option<&ReasoningEffort>,
) -> bool {
    effort == Some(&ReasoningEffort::Persistent)
        && codex_app_server_client::aidiy_speed::is_oauth_model(model)
}

// AiDiy: Diag の区分付き ID を、同じモデルのサーバー側の Fast 能力と照合する。
// 独自の候補や別の区分には、同名でも優先処理を補完しない。
pub(crate) fn aidiy_oauth_fast_tier<'a>(
    model: &str,
    models: &'a [ModelPreset],
) -> Option<&'a ModelServiceTier> {
    let ("openai_oauth", slug) = codex_model_provider_info::split_aidiy_model(model)? else {
        return None;
    };
    if slug.contains('/') {
        return None;
    }
    models
        .iter()
        .find(|preset| preset.model == model && !preset.service_tiers.is_empty())
        .or_else(|| models.iter().find(|preset| preset.model == slug))?
        .service_tiers
        .iter()
        .find(|tier| tier.id == ServiceTier::Fast.request_value())
}

pub(crate) fn constrain_server_service_tiers(
    models: &mut [ModelPreset],
    requirements: &codex_app_server_protocol::ConfigRequirementsReadResponse,
) {
    let Some(features) = requirements
        .requirements
        .as_ref()
        .and_then(|requirements| requirements.feature_requirements.as_ref())
    else {
        return;
    };
    let fast_enabled = features.get("fast_mode") != Some(&false);
    // Older servers enforce Ultra Fast through their shared Fast mode gate.
    let ultrafast_enabled = features.get("ultrafast_mode") != Some(&false)
        && (requirements.supports_independent_speed_modes == Some(true) || fast_enabled);
    let tier_enabled = |tier: &str| match tier {
        "flex" => true,
        "ultrafast" => ultrafast_enabled,
        _ => fast_enabled,
    };
    for model in models {
        model.service_tiers.retain(|tier| tier_enabled(&tier.id));
        if model
            .default_service_tier
            .as_deref()
            .is_some_and(|tier| !tier_enabled(tier))
        {
            model.default_service_tier = None;
        }
    }
}

pub(crate) fn configured_service_tier(
    tier: Option<&str>,
    fast_default_opt_out: Option<bool>,
) -> Option<String> {
    tier.map(str::to_owned).or_else(|| {
        (fast_default_opt_out == Some(true)).then(|| SERVICE_TIER_DEFAULT_REQUEST_VALUE.to_string())
    })
}

/// Without a selected model, keep omission and an explicit reset distinct.
pub(crate) fn launch_service_tier(
    tier: Option<Option<String>>,
    fast_default_opt_out: Option<bool>,
    features: &Features,
) -> Option<Option<String>> {
    tier.filter(|tier| {
        tier.as_deref().is_none_or(|tier| {
            tier == SERVICE_TIER_DEFAULT_REQUEST_VALUE || features.service_tier_enabled(tier)
        })
    })
    .or_else(|| configured_service_tier(/*tier*/ None, fast_default_opt_out).map(Some))
}

pub(crate) fn effective_service_tier(
    tier: Option<&str>,
    fast_default_opt_out: Option<bool>,
    features: &Features,
    model: &str,
    models: &[ModelPreset],
) -> Option<String> {
    let configured = configured_service_tier(tier, fast_default_opt_out);
    // AiDiy: 区分を切り替えた際も、前の Fast を未対応の送信先に残さない。
    if configured
        .as_deref()
        .and_then(ServiceTier::from_request_value)
        == Some(ServiceTier::Fast)
        && (codex_model_provider_info::split_aidiy_model(model).is_some()
            || codex_model_provider_info::split_aidiy_cli_model(model).is_some())
    {
        let tier = aidiy_oauth_fast_tier(model, models)
            .filter(|tier| features.service_tier_enabled(&tier.id))
            .map_or(SERVICE_TIER_DEFAULT_REQUEST_VALUE, |tier| tier.id.as_str());
        return Some(tier.to_owned());
    }
    if configured.as_deref() == Some(ServiceTier::Flex.request_value()) {
        return configured;
    }
    let Some(preset) = models.iter().find(|preset| preset.model == model) else {
        return configured.filter(|tier| features.service_tier_enabled(tier));
    };

    match configured.as_deref() {
        Some(service_tier) if service_tier == SERVICE_TIER_DEFAULT_REQUEST_VALUE => configured,
        Some(service_tier) if model_supports_service_tier(preset, service_tier) => configured,
        Some(_) => None,
        None => preset
            .default_service_tier
            .clone()
            .filter(|service_tier| model_supports_service_tier(preset, service_tier)),
    }
    .filter(|tier| features.service_tier_enabled(tier))
}

pub(crate) fn service_tier_update_for_core(
    tier: Option<&str>,
    fast_default_opt_out: Option<bool>,
    features: &Features,
    model: &str,
    models: &[ModelPreset],
) -> Option<Option<String>> {
    let effective = effective_service_tier(tier, fast_default_opt_out, features, model, models);
    if let Some(service_tier) = effective {
        return Some(Some(service_tier));
    }

    if !features.enabled(Feature::FastMode) && !features.enabled(Feature::UltrafastMode) {
        return None;
    }

    if !models.iter().any(|preset| preset.model == model) {
        return None;
    }

    Some(Some(SERVICE_TIER_DEFAULT_REQUEST_VALUE.to_string()))
}

pub(crate) fn model_supports_service_tier(model: &ModelPreset, service_tier: &str) -> bool {
    model
        .service_tiers
        .iter()
        .any(|tier| tier.id == service_tier)
}

pub(crate) fn normalize_tier(tier: &str) -> String {
    ServiceTier::from_request_value(tier)
        .map_or_else(|| tier.to_owned(), |tier| tier.request_value().to_owned())
}
