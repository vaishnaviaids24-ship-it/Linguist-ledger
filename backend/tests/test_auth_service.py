import hashlib
import unittest

from app.services.auth_service import hash_password, needs_rehash, verify_password


class PasswordHashTests(unittest.TestCase):
    def test_password_hash_is_salted_and_verifies(self):
        first_hash = hash_password("correct horse battery staple")
        second_hash = hash_password("correct horse battery staple")

        self.assertNotEqual(first_hash, second_hash)
        self.assertTrue(verify_password("correct horse battery staple", first_hash))
        self.assertFalse(verify_password("wrong password", first_hash))
        self.assertFalse(needs_rehash(first_hash))

    def test_legacy_hash_verifies_and_is_marked_for_upgrade(self):
        password = "legacy password"
        legacy_hash = hashlib.sha256(password.encode()).hexdigest()

        self.assertTrue(verify_password(password, legacy_hash))
        self.assertFalse(verify_password("wrong password", legacy_hash))
        self.assertTrue(needs_rehash(legacy_hash))


if __name__ == "__main__":
    unittest.main()
