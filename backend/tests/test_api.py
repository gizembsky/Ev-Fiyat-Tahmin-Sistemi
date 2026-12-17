import unittest
try:
    from fastapi.testclient import TestClient
    from app.main import app
    HAVE = True
except ImportError:
    HAVE = False

OK = dict(city="izmir", net_m2=120, rooms=4)


@unittest.skipUnless(HAVE, "fastapi kurulu değil: pip install -r requirements.txt")
class ApiTests(unittest.TestCase):
    def test_flow(self):
        with TestClient(app) as c:
            self.assertEqual(c.get("/api/health").json()["model_loaded"], True)
            self.assertEqual(len(c.get("/api/meta").json()["cities"]), 41)
            r = c.post("/api/predict", json=OK); self.assertEqual(r.status_code, 200); self.assertGreater(r.json()["price"], 0)
            self.assertEqual(c.post("/api/predict", json={**OK, "city": "istanbul"}).status_code, 422)
            self.assertEqual(c.post("/api/predict", json={**OK, "net_m2": 9999}).status_code, 422)
            self.assertEqual(c.post("/api/predict", json={"city": "izmir"}).status_code, 422)
            self.assertEqual(c.post("/api/compare", json={"a": OK, "b": {**OK, "net_m2": 150}}).status_code, 200)
            self.assertIn("test", c.get("/api/performance").json())
            self.assertIn("coefficients", c.get("/api/regression").json())
            self.assertIn("price_hist", c.get("/api/analysis").json())


if __name__ == "__main__":
    unittest.main(verbosity=2)
