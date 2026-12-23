
from pathlib import Path
import re

root = Path(".")
files = [
    ".gitignore",
    "README.md",
    "app/(protected)/dashboard/page.tsx",
    "app/(protected)/employees/[code]/page.tsx",
    "app/(protected)/layout.tsx",
    "app/(protected)/reports/overtime/page.tsx",
    "app/(protected)/reports/page.tsx",
    "app/(protected)/users/forms.tsx",
    "app/actions/admin.ts",
    "components/app-shell.tsx",
    "lib/supabase/middleware.ts",
    "lib/supabase/server.ts",
    "lib/time.ts",
    "package.json",
    "tsconfig.json",
]

for filename in files:
    path = root / filename
    content = path.read_text(encoding="utf-8")

    # Keep HEAD content and discard the other side.
    pattern = r"(?ms)^<<<<<<< HEAD\s*\n(.*?)^=======\s*\n.*?^>>>>>>> [^\n]*\n?"
    cleaned, count = re.subn(pattern, r"\1", content)

    if count:
        path.write_text(cleaned, encoding="utf-8")
        print(f"Cleaned {filename}: {count} conflict(s)")
    else:
        print(f"No matching conflict found: {filename}")

print("\nFinished.")
