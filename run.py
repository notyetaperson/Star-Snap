#!/usr/bin/env python3
"""
Serve the Star Snap project root over HTTP so ES modules, import maps, and GLB assets load correctly.
Same role as: npx serve . -l 5173 --cors
"""

from __future__ import annotations

import argparse
import http.server
import os
import socketserver
import sys


def main() -> None:
    parser = argparse.ArgumentParser(description="Serve Star Snap static files")
    parser.add_argument(
        "-p",
        "--port",
        type=int,
        default=5173,
        help="Port to listen on (default: 5173)",
    )
    parser.add_argument(
        "--host",
        default="",
        help="Host to bind (default: all interfaces)",
    )
    args = parser.parse_args()

    root = os.path.dirname(os.path.abspath(__file__))
    os.chdir(root)

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=root, **kw)

        def end_headers(self) -> None:
            self.send_header("Access-Control-Allow-Origin", "*")
            super().end_headers()

    socketserver.TCPServer.allow_reuse_address = True
    try:
        with socketserver.TCPServer((args.host, args.port), Handler) as httpd:
            print(f"Serving {root}")
            if args.host:
                print(f"http://{args.host}:{args.port}/")
            else:
                print(f"http://127.0.0.1:{args.port}/  (listening on all interfaces)")
            httpd.serve_forever()
    except OSError as e:
        print(f"Could not bind {args.host or '*'}:{args.port} — {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
