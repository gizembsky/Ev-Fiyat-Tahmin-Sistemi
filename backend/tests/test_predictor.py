import unittest
from app.services.predictor import ModelLimitError, Predictor, ValidationError

OK = dict(city="izmir", net_m2=120, rooms=4)


class PredictorTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.p = Predictor()

    def test_prediction_matches_manual_equation(self):
        r = self.p.predict(OK)
        b = r["breakdown"]
        manual = sum(b.values())
        self.assertAlmostEqual(r["price"], manual, delta=1)          # çıktı = denklem toplamı
        self.assertEqual(r["price_per_m2"], round(r["price"] / 120))
        self.assertEqual(set(b), {"intercept", "city_effect", "net_m2", "rooms"})   # yalnızca 3 girdi + sabit

    def test_features_change_price(self):
        base = self.p.predict(OK)["price"]
        self.assertGreater(self.p.predict({**OK, "net_m2": 200})["price"], base)
        self.assertNotEqual(self.p.predict({**OK, "rooms": 6})["price"], base)
        self.assertNotEqual(self.p.predict({**OK, "city": "antalya"})["price"], base)

    def test_unsupported_city_rejected(self):
        for c in ["istanbul", "İstanbul", "ankara", "atlantis"]:
            with self.assertRaises(ValidationError):
                self.p.predict({**OK, "city": c})

    def test_turkish_case_variants_accepted(self):
        self.assertEqual(self.p.predict({**OK, "city": " İzmir "})["price"], self.p.predict(OK)["price"])

    def test_out_of_range_rejected(self):
        for bad in [{"net_m2": 5}, {"net_m2": 5000}, {"rooms": 0}, {"rooms": 20}]:
            with self.assertRaises(ValidationError):
                self.p.predict({**OK, **bad})

    def test_no_fake_negative_price(self):
        r = self.p.ranges
        tiny = {**OK, "net_m2": r["net_m2"][0], "rooms": r["rooms"][1]}
        try:
            self.assertGreater(self.p.predict(tiny)["price"], 0)
        except ModelLimitError:
            pass                                                      # reddedilmesi de doğru davranış

    def test_compare(self):
        r = self.p.compare(OK, {**OK, "net_m2": 160, "rooms": 4})
        self.assertEqual(r["diff"]["net_m2"], 40)
        self.assertEqual(r["diff"]["price"], r["b"]["price"] - r["a"]["price"])

    def test_meta_matches_training_data(self):
        m = self.p.meta()
        self.assertEqual(len(m["cities"]), 41)
        self.assertTrue(all(c["rows"] >= 30 for c in m["cities"]))

    def test_analysis_from_real_data(self):
        a = self.p.analysis()
        self.assertEqual(a["rows"], self.p.report["clean_rows"])
        self.assertEqual(sum(a["price_hist"]["counts"]), a["rows"])
        self.assertGreater(a["corr_area_price"], 0.3)
        self.assertTrue(all(r["q1"] <= r["median"] <= r["q3"] for r in a["by_rooms"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
