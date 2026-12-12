import unittest

from app.services.auth_service import _PostgresCompatConnection


class PostgresSQLTranslationTests(unittest.TestCase):
    def test_parameter_placeholders_are_converted(self):
        sql = _PostgresCompatConnection._translate_sql(
            "SELECT * FROM users WHERE email = ? AND id = ?"
        )
        self.assertEqual(
            sql,
            "SELECT * FROM users WHERE email = %s AND id = %s",
        )

    def test_insert_or_ignore_becomes_on_conflict_do_nothing(self):
        sql = _PostgresCompatConnection._translate_sql(
            "INSERT OR IGNORE INTO revoked_tokens (jti, expires_at) VALUES (?, ?)"
        )
        self.assertIn("INSERT INTO revoked_tokens", sql)
        self.assertIn("ON CONFLICT DO NOTHING", sql)
        self.assertNotIn("INSERT OR IGNORE", sql)

    def test_password_reset_replace_uses_email_conflict(self):
        sql = _PostgresCompatConnection._translate_sql(
            "INSERT OR REPLACE INTO password_resets (email, code_hash, expires_at) VALUES (?, ?, ?)"
        )
        self.assertIn("ON CONFLICT (email) DO UPDATE SET", sql)
        self.assertIn("code_hash = EXCLUDED.code_hash", sql)
        self.assertIn("expires_at = EXCLUDED.expires_at", sql)

    def test_patient_profile_replace_uses_user_id_conflict_and_jsonb(self):
        sql = _PostgresCompatConnection._translate_sql(
            "INSERT OR REPLACE INTO patient_profiles (user_id, profile_json, updated_at) VALUES (?, ?, ?)"
        )
        self.assertIn("ON CONFLICT (user_id) DO UPDATE SET", sql)
        self.assertIn("%s::jsonb", sql)

    def test_saved_places_replace_uses_composite_conflict_and_jsonb(self):
        sql = _PostgresCompatConnection._translate_sql(
            "INSERT OR REPLACE INTO saved_places (user_id, place_id, place_type, name, address, phone, place_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        )
        self.assertIn("ON CONFLICT (user_id, place_id) DO UPDATE SET", sql)
        self.assertIn("%s::jsonb", sql)

    def test_triage_jsonb_parameter_cast(self):
        sql = _PostgresCompatConnection._translate_sql(
            "INSERT INTO triage_history (user_id, primary_symptom, triage_category, urgency_level, severity, duration_days, result_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        )
        self.assertIn("%s::jsonb", sql)

    def test_doctor_handoff_jsonb_parameter_cast_accounts_for_literal_column(self):
        sql = _PostgresCompatConnection._translate_sql(
            "INSERT INTO doctor_handoffs (handoff_id, user_id, doctor_name, specialty, facility_name, chief_complaint, status, consent_confirmed, handoff_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?)"
        )
        self.assertIn("VALUES (%s, %s, %s, %s, %s, %s, %s, 1, %s::jsonb, %s)", sql)

    def test_analytics_metadata_jsonb_parameter_cast(self):
        sql = _PostgresCompatConnection._translate_sql(
            "INSERT INTO analytics_events (event_type, category, query_term, feature, status, latency_ms, metadata_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
        )
        self.assertIn("%s::jsonb", sql)


if __name__ == "__main__":
    unittest.main()
