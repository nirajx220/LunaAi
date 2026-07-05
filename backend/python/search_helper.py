import json
import os
import sys


def main():
    payload = json.loads(sys.stdin.read() or "{}")
    workspace_root = payload.get("workspaceRoot", "")
    query = str(payload.get("query", "")).lower()
    matches = []

    for root, _, files in os.walk(workspace_root):
        for filename in files:
            candidate = os.path.join(root, filename)
            if query and query in candidate.lower():
                matches.append(os.path.relpath(candidate, workspace_root))

    json.dump({"matches": matches[:25]}, sys.stdout)


if __name__ == "__main__":
    main()