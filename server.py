import functools
import http.server
import json
import os
import threading

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
DB_FILE = os.path.join(ROOT_DIR, "sigeca_db.json")
DB_LOCK = threading.Lock()


class SigecaRequestHandler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/api/db"):
            try:
                with DB_LOCK:
                    with open(DB_FILE, "rb") as f:
                        raw = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(raw)))
                self.end_headers()
                self.wfile.write(raw)
            except Exception as exc:
                self.send_error(500, str(exc))
            return
        super().do_GET()

    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0") or "0")
        body = self.rfile.read(length) if length > 0 else b"{}"

        if self.path.startswith("/api/log_error"):
            resp = b'{"ok":true}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(resp)))
            self.end_headers()
            self.wfile.write(resp)
            return

        if self.path.startswith("/api/db"):
            user_email = (self.headers.get("X-User-Email") or "").strip()
            user_role = (self.headers.get("X-User-Role") or "").strip().lower()
            if not user_email or user_email.lower() == "anonimo" or user_role == "invitado":
                resp = b'{"ok":true,"skipped":"unauthenticated"}'
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(resp)))
                self.end_headers()
                self.wfile.write(resp)
                return

            try:
                incoming = json.loads(body.decode("utf-8"))
                if isinstance(incoming, dict):
                    with DB_LOCK:
                        existing = {}
                        if os.path.exists(DB_FILE):
                            with open(DB_FILE, "r", encoding="utf-8") as f:
                                existing = json.load(f)

                        for k, v in incoming.items():
                            if v is None:
                                continue
                            if isinstance(v, list) and len(v) == 0 and isinstance(existing.get(k), list) and len(existing[k]) > 0:
                                continue
                            existing[k] = v

                        tmp_file = DB_FILE + ".tmp"
                        with open(tmp_file, "w", encoding="utf-8") as f:
                            json.dump(existing, f, ensure_ascii=False, indent=2)
                        os.replace(tmp_file, DB_FILE)

                resp = b'{"ok":true}'
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(resp)))
                self.end_headers()
                self.wfile.write(resp)
            except Exception as exc:
                self.send_error(500, str(exc))
            return

        self.send_error(404, "Endpoint not found")


if __name__ == "__main__":
    handler = functools.partial(SigecaRequestHandler, directory=ROOT_DIR)
    http.server.test(HandlerClass=handler, port=8000)
