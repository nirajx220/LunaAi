import hashlib
import json
import math
import re
import sys
from collections import Counter

VECTOR_SIZE = 256


def tokenize(text):
    return re.findall(r"[a-z0-9]+", str(text).lower())


def hash_token(token):
    digest = hashlib.sha256(token.encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "big") % VECTOR_SIZE


def embed_text(text):
    vector = [0.0] * VECTOR_SIZE
    tokens = tokenize(text)
    counts = Counter(tokens)

    for token, count in counts.items():
        vector[hash_token(token)] += float(count)

    for left, right in zip(tokens, tokens[1:]):
        bigram = f"{left}_{right}"
        vector[hash_token(bigram)] += 0.5

    norm = math.sqrt(sum(value * value for value in vector))
    if norm:
        vector = [value / norm for value in vector]

    return vector


def main():
    payload = json.loads(sys.stdin.read() or "{}")
    texts = payload.get("texts", [])
    embeddings = [embed_text(text) for text in texts]
    json.dump({"embeddings": embeddings}, sys.stdout)


if __name__ == "__main__":
    main()