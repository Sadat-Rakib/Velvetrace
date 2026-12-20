import json
import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from velvetrace import Velvetrace, hash_ratio  # noqa: E402


class FakeTransport:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def __call__(self, method, url, headers, body, timeout):
        self.calls.append((method, url, headers, body))
        status, payload = self.responses.pop(0) if self.responses else (200, {})
        return status, json.dumps(payload).encode()


class VelvetraceTest(unittest.TestCase):
    def make(self, transport, **kwargs):
        kwargs.setdefault("flush_interval", 0)
        kwargs.setdefault("retry_base", 0.001)
        return Velvetrace("site-1", base_url="https://velvetrace.example.com/",
                     transport=transport, **kwargs)

    def test_batch_of_every_capture_kind(self):
        transport = FakeTransport([(200, [{"cache": "tok"}])])
        velvetrace = self.make(transport, api_key="key-1")
        velvetrace.pageview(url="https://shop.example.com/pricing", title="Pricing")
        velvetrace.identify("user-9", {"plan": "pro"})
        velvetrace.group("company", "acme", {"seats": 12})
        velvetrace.track("signup", {"source": "docs"})
        velvetrace.revenue(49, currency="EUR")
        velvetrace.ai_generation(model="m1", prompt_tokens=10, completion_tokens=5)
        self.assertEqual(velvetrace.flush(), {"sent": 6, "dropped": 0})
        method, url, headers, body = transport.calls[0]
        self.assertEqual(url, "https://velvetrace.example.com/api/batch")
        self.assertEqual(headers["x-velvetrace-api-key"], "key-1")
        items = json.loads(body)
        self.assertEqual(items[0]["payload"]["hostname"], "shop.example.com")
        self.assertEqual(items[1]["type"], "identify")
        self.assertEqual(items[3]["payload"]["data"]["groupId"], "acme")
        self.assertEqual(items[4]["payload"]["data"]["revenue"], 49)
        self.assertEqual(items[5]["payload"]["data"]["totalTokens"], 15)
        velvetrace.shutdown()

    def test_opt_out_sends_nothing(self):
        transport = FakeTransport([])
        velvetrace = self.make(transport)
        velvetrace.track("a")
        velvetrace.opt_out()
        velvetrace.track("b")
        self.assertEqual(velvetrace.flush(), {"sent": 0, "dropped": 0})
        self.assertEqual(transport.calls, [])
        self.assertIsNone(velvetrace.evaluate_flag("x"))
        velvetrace.shutdown()

    def test_retry_then_cache_reuse(self):
        transport = FakeTransport([(500, {}), (200, {"cache": "tok-2"}),
                                   (200, {})])
        velvetrace = self.make(transport)
        velvetrace.track("a")
        self.assertEqual(velvetrace.flush(), {"sent": 1, "dropped": 0})
        velvetrace.track("b")
        velvetrace.flush()
        body = json.loads(transport.calls[2][3])
        self.assertEqual(body["payload"]["cache"], "tok-2")
        velvetrace.shutdown()

    def test_flag_evaluation_deterministic_one_exposure(self):
        config = {"experiments": [{"key": "checkout", "variants": [
            {"name": "control", "weight": 50},
            {"name": "treatment", "weight": 50}]}]}
        transport = FakeTransport([(200, config), (200, {})])
        velvetrace = self.make(transport)
        first = velvetrace.evaluate_flag("checkout", distinct_id="u1")
        second = velvetrace.evaluate_flag("checkout", distinct_id="u1")
        self.assertEqual(first, second)
        self.assertIn(first, ("control", "treatment"))
        self.assertIsNone(velvetrace.evaluate_flag("missing"))
        velvetrace.flush()
        sends = [c for c in transport.calls if c[1].endswith("/api/send")]
        self.assertEqual(len(sends), 1)
        self.assertEqual(json.loads(sends[0][3])["payload"]["name"],
                         "experiment-exposure")
        self.assertTrue(0 <= hash_ratio("x") < 1)
        velvetrace.shutdown()


if __name__ == "__main__":
    unittest.main()
