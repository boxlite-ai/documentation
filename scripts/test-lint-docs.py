"""Regression tests for the documentation linters."""
import importlib.util
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("lint_docs", Path(__file__).with_name("lint-docs.py"))
lint = importlib.util.module_from_spec(spec)
spec.loader.exec_module(lint)


class PageDiscoveryTests(unittest.TestCase):
    def test_lint_only_reports_site_content(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "docs.json").write_text("{}")
            ignored = [
                root / ".agents/state/audit-tasks/request.md",
                root / "node_modules/@mintlify/cli/README.md",
            ]
            page = root / "guides/example.mdx"
            for path in [page, *ignored]:
                path.parent.mkdir(parents=True)
                path.write_text("Coming soon: <YOUR_API_KEY>")

            for script in ("lint-docs.py", "check-structure.py"):
                with self.subTest(script=script):
                    result = subprocess.run(
                        [sys.executable, Path(__file__).with_name(script), root],
                        capture_output=True, text=True,
                    )
                    self.assertEqual(result.returncode, 1, result.stderr)
                    self.assertIn(str(page), result.stdout)
                    for path in ignored:
                        self.assertNotIn(str(path), result.stdout)


class SubscriptionStatusTests(unittest.TestCase):
    def test_only_exact_status_rows_on_plans_page_are_allowed(self):
        self.assertEqual(lint.SUBSCRIPTION_STATUS_LINES, {
            "| API key usage limits | — | — | Coming soon |",
            "| Enterprise SSO | — | — | Coming soon |",
        })
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / "cloud").mkdir()
            for relative, text, allowed in [
                ("cloud/plans.mdx", "\n".join(lint.SUBSCRIPTION_STATUS_LINES), True),
                ("cloud/other.mdx", "\n".join(lint.SUBSCRIPTION_STATUS_LINES), False),
                ("cloud/plans.mdx", "| New feature | — | — | Coming soon |", False),
                ("cloud/plans.mdx", "Enterprise SSO is coming soon", False),
            ]:
                with self.subTest(relative=relative, text=text):
                    path = root / relative
                    path.write_text(text)
                    self.assertEqual(not lint.check(path), allowed)


if __name__ == "__main__":
    unittest.main()
