#!/usr/bin/env python3
"""Static server with no-store caching so phones always get fresh files."""
import http.server
import socketserver

PORT = 8337

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.send_header("Expires", "0")
        super().end_headers()

class Server(socketserver.TCPServer):
    allow_reuse_address = True

with Server(("0.0.0.0", PORT), Handler) as httpd:
    print(f"Serving on :{PORT}")
    httpd.serve_forever()
