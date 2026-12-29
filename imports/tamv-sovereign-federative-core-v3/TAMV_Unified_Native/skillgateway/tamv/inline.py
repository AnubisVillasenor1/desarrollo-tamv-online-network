"""Integracion opt-in con el CLI de Hermes; no modifica el turno foreground."""
from __future__ import annotations
from concurrent.futures import ThreadPoolExecutor

_POOL = ThreadPoolExecutor(max_workers=4, thread_name_prefix="tamv-plugin")

def _model(cli, event, text):
    if not cli.process_command(text):
        cli._should_exit = True
        if event.app.is_running:
            event.app.exit()

def _now(cli, event, text):
    cli.process_command(text)

def _beside(cli, event, text):
    # Solo plugins que Hermes ya autorizo con busy_policy=dispatch.
    _POOL.submit(cli._run_plugin_command_beside_turn, text)

_ROUTES = (
    ("_should_handle_model_command_inline", _model),
    ("_should_handle_steer_command_inline", _now),
    ("_should_handle_background_command_inline", _now),
    ("_should_handle_stop_command_inline", _now),
    ("_should_handle_plugin_command_inline", _beside),
)

def enter_inline_command(cli, event, text: str, has_images: bool) -> bool:
    """Primera ruta valida gana; False permite cola normal."""
    for predicate, handler in _ROUTES:
        check = getattr(cli, predicate, None)
        if callable(check) and check(text, has_images=has_images):
            try:
                handler(cli, event, text)
            finally:
                event.app.current_buffer.reset(append_to_history=True)
                event.app.invalidate()
            return True
    return False
