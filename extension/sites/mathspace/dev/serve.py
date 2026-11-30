"""DEV ONLY: serve the project folder with caching disabled, for dev/mock-dashboard.html.

Usage (from the project folder):  python dev/serve.py   then open http://127.0.0.1:8765/dev/mock-dashboard.html
"""
import functools
import http.server
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    handler = functools.partial(NoCacheHandler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("127.0.0.1", 8765), handler) as httpd:
        print("Serving", ROOT, "at http://127.0.0.1:8765/dev/mock-dashboard.html")
        httpd.serve_forever()
