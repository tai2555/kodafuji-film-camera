"""
Local dev server for KodaFuji Film Camera PWA.
Run: python start_server.py
Opens on http://localhost:8080 and prints LAN URL for iPhone testing.
"""
import http.server
import socket
import socketserver
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
ROOT = os.path.dirname(os.path.abspath(__file__))


class PWAHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".svg": "image/svg+xml",
    }


def get_lan_ip():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
        return ip
    except Exception:
        return "127.0.0.1"


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("0.0.0.0", PORT), PWAHandler) as httpd:
        lan_ip = get_lan_ip()
        print("====================================================")
        print("  KodaFuji Film Camera PWA Server is running!")
        print(f"  PC / Windows : http://localhost:{PORT}")
        print(f"  LAN (iPhone) : http://{lan_ip}:{PORT}")
        print("  Tip: Safari iOS can import photos over HTTP LAN.")
        print("  For Live Camera on iPhone, deploy via HTTPS")
        print("  (GitHub Pages / Cloudflare Pages / Vercel / ngrok).")
        print("====================================================")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")
