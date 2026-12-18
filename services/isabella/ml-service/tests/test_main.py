"""Directed tests for the fail-closed ML service surface (stdlib only)."""

import json
import os
import sys
import threading
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.main import create_server, status_payload  # noqa: E402


class MlServiceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = create_server("127.0.0.1", 0)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()

    def request(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(
            f"http://127.0.0.1:{self.port}{path}",
            data=data,
            method=method,
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                return resp.status, json.loads(resp.read())
        except urllib.error.HTTPError as err:
            return err.code, json.loads(err.read())

    def test_healthz_ok_and_no_model(self):
        status, body = self.request("GET", "/healthz")
        self.assertEqual(status, 200)
        self.assertEqual(body["status"], "ok")
        self.assertIs(body["model_loaded"], False)

    def test_status_declares_no_inference_capability(self):
        status, body = self.request("GET", "/status")
        self.assertEqual(status, 200)
        self.assertEqual(body["state"], "awaiting_model")
        self.assertIs(body["model_loaded"], False)
        self.assertIs(body["capabilities"]["inference"], False)
        self.assertIs(body["capabilities"]["predict"], False)

    def test_predict_fails_closed_without_model(self):
        status, body = self.request("POST", "/predict", {"input": [1, 2, 3]})
        self.assertEqual(status, 503)
        self.assertEqual(body["error"], "model_not_loaded")
        self.assertIs(body["model_loaded"], False)

    def test_predict_stays_closed_even_if_model_path_configured(self):
        # A configured path is not a loaded model: still 503, declared.
        with mock.patch.dict(os.environ, {"ISABELLA_ML_MODEL_PATH": "/tmp/model.bin"}):
            self.assertIs(status_payload()["model_configured"], True)
            self.assertIs(status_payload()["capabilities"]["inference"], False)
            status, body = self.request("POST", "/predict", {"input": "x"})
        self.assertEqual(status, 503)
        self.assertIs(body["model_configured"], True)

    def test_unknown_route_404_and_unsupported_method_405(self):
        self.assertEqual(self.request("GET", "/nope")[0], 404)
        self.assertEqual(self.request("PUT", "/predict", {})[0], 405)


if __name__ == "__main__":
    unittest.main()
