# COPYRIGHT (C) 2014-2027 Mitsuo KONDOU and contributors.
# Licensed under "AiDiy 公開利用ライセンス v1.1". See LICENSE.
"""単独起動の Python CLI で、会話の表示とエージェントに同じ保存先を使う。

上流の SurfaceLabelReader が一覧・再開用の辞書に変換する。変更は同じ
Persistence ハンドルから行い、常駐ゲートウェイや旧 SessionDB を経由しない。
"""
from hermes_cli.gateway_session_store import SurfaceLabelReader
from persistence.conversation.messages import NewMessage
from persistence.conversation.sessions import NewSession
from persistence_assembly import open_persistence, profile_scope


class AiDiySessionStore(SurfaceLabelReader):
    def __init__(self):
        super().__init__(open_persistence(profile_scope(), eager=True))

    def close(self):
        self.persistence.close()

    def create_session(self, session_id, source, **kwargs):
        return self.persistence.sessions.create(NewSession(session_id=session_id, source=source, **kwargs))

    def end_session(self, session_id, reason):
        self.persistence.sessions.end(session_id, reason)

    def reopen_session(self, session_id):
        self.persistence.sessions.reopen(session_id)

    def set_session_title(self, session_id, title):
        return self.persistence.sessions.set_title(session_id, title)

    def set_session_yolo(self, session_id, enabled):
        self.persistence.sessions.set_yolo(session_id, enabled)

    def update_session_model(self, session_id, model):
        self.persistence.sessions.update_model(session_id, model)

    def patch_session_model_config(self, session_id, patch):
        self.persistence.sessions.patch_model_config(session_id, patch)

    def append_messages_batch(self, session_id, messages, *, chunk_rows=None):
        return self.persistence.messages.append_batch(
            session_id, [NewMessage.from_live(row) for row in messages], chunk_rows=chunk_rows)

    def rewind_user_turn(self, session_id, user_ordinal, *, warm_history=None, require_retryable=False):
        return self.persistence.messages.rewind_user_turn(
            session_id, user_ordinal, warm_history=warm_history, require_retryable=require_retryable)

    def request_handoff(self, session_id, platform):
        return self.persistence.coordination.request_handoff(session_id=session_id, platform=platform)

    def fail_handoff(self, session_id, reason, *, only_states=None):
        from persistence.authority.coordination import HandoffStatus
        states = None if only_states is None else tuple(HandoffStatus(state) for state in only_states)
        return self.persistence.coordination.fail_handoff(session_id=session_id, error=reason, only_states=states)

    def delete_session(self, session_id, sessions_dir=None):
        return self._remove(session_id, sessions_dir, empty_only=False)

    def delete_session_if_empty(self, session_id, sessions_dir=None):
        return self._remove(session_id, sessions_dir, empty_only=True)

    def _remove(self, session_id, sessions_dir, *, empty_only):
        from gateway.session_ingress_media import native_inputs_root
        from session_retention import after_sessions_removed
        store = self.persistence
        remove = store.sessions.delete_if_empty if empty_only else store.sessions.delete
        removed = remove(session_id, media_root=str(native_inputs_root()))
        if removed:
            after_sessions_removed(store, store.scope.profile_dir, removed, reason="delete",
                                   primary=session_id, sessions_dir=sessions_dir)
        return bool(removed)


def previous_route(session_id):
    """履歴から復元するのは区分とモデル名だけ。キーと接続先は毎回 AiDiy 側で解決する。"""
    from hermes_cli.aidiy_model_catalog import CHAT_PROVIDERS, normalize_chat_provider
    from persistence.conversation.sessions import parse_model_config
    from persistence_assembly import open_persistence_reader

    try:
        with open_persistence_reader(profile_scope().profile_dir) as store:
            tip = store.lineage.resolve_resume_target(session_id) or session_id
            session = store.sessions.get(tip)
            if not session or not session.model:
                return None
            config = parse_model_config(session.model_config)
            slug = normalize_chat_provider(config.get("aidiy_provider"))
            if slug in CHAT_PROVIDERS | {"local_chat", "ollama_chat", "openai_oauth", "grok_oauth"}:
                return slug, session.model
    except (OSError, ValueError, RuntimeError, TypeError, AttributeError):
        # 古い履歴、存在しない ID などの案内は既存の再開処理が行う。
        return None
    return None
