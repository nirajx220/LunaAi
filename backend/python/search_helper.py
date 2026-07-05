import json
import os
import sys


def main():
    payload = json.loads(sys.stdin.read() or "{}")
    workspace_root = payload.get("workspaceRoot", "")
    query = str(payload.get("query", "")).lower()
    matches = []

    ignored_segments = {"node_modules", ".git", "dist", ".vite", "coverage"}
    search_roots = ["backend", "desktop", "frontend", "docs"]

    for search_root in search_roots:
        root_path = os.path.join(workspace_root, search_root)
        for root, dirs, files in os.walk(root_path):
            dirs[:] = [name for name in dirs if name not in ignored_segments]
            for filename in files:
                candidate = os.path.join(root, filename)
                relative_candidate = os.path.relpath(candidate, workspace_root)
                if query and query in relative_candidate.lower():
                    matches.append(relative_candidate)

    readme_candidate = os.path.join(workspace_root, "README.md")
    if query and query in "README.md".lower():
        matches.append("README.md")

    json.dump({"matches": matches[:25]}, sys.stdout)


if __name__ == "__main__":
    main()