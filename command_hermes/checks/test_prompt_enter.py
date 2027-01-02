"""Exercise the classic prompt's production bindings through prompt_toolkit."""
import os
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

from prompt_toolkit import Application
from prompt_toolkit.input import create_pipe_input
from prompt_toolkit.key_binding import KeyBindings
from prompt_toolkit.layout import Layout
from prompt_toolkit.output import DummyOutput
from prompt_toolkit.widgets import TextArea

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from cli_main import _bind_prompt_newline_keys, _bind_prompt_submit_keys


class PromptEnterTests(unittest.TestCase):
    def test_modified_enter_keeps_draft_and_plain_enter_submits(self):
        for sequence in ("\x1b[13;2u", "\x1b[13;3u", "\x1b[13;5u", "\x1b\r", "\n"):
            with self.subTest(sequence=sequence), patch.object(os, "environ", {**os.environ, "AIDIY_TERM_INPUT": "1"}):
                draft = TextArea(multiline=True)
                bindings = KeyBindings()

                def submit(event):
                    event.app.exit(result=event.current_buffer.text)

                _bind_prompt_submit_keys(bindings, submit, multiline_shortcuts_enabled=False)
                _bind_prompt_newline_keys(bindings, multiline_shortcuts_enabled=False)
                with create_pipe_input() as pipe:
                    app = Application(layout=Layout(draft), key_bindings=bindings,
                                      input=pipe, output=DummyOutput())
                    pipe.send_text("一行目" + sequence + "二行目\r")
                    self.assertEqual(app.run(), "一行目\n二行目")
