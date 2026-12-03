"""Serve the local prototype and its source archive on loopback."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import subprocess
from urllib.parse import quote, urlsplit

PROJECT = Path(__file__).resolve().parent
ARCHIVE = PROJECT.parent / "001 - original web site"


class ProjectHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            self.send_response(302)
            self.send_header("Location", f"/{quote(PROJECT.name)}/")
            self.end_headers()
            return
        super().do_GET()

    def send_head(self):
        path = Path(self.translate_path(urlsplit(self.path).path)).resolve()
        if not any(path == root or root in path.parents for root in (PROJECT, ARCHIVE)):
            self.send_error(404)
            return None
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)
        return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=int(os.environ.get("MASTERLES_PORT", "8140")),
                        help="порт сервера, 0 — выбрать свободный")
    parser.add_argument("--no-open", action="store_true", help="не открывать браузер")
    options = parser.parse_args()
    handler = partial(ProjectHandler, directory=PROJECT.parent)
    try:
        server = ThreadingHTTPServer(("127.0.0.1", options.port), handler)
    except OSError as error:
        parser.exit(1, f"Не удалось запустить сервер: {error}\n")
    with server:
        url = f"http://127.0.0.1:{server.server_port}/{quote(PROJECT.name)}/"
        print(f"Мастер Лес 014 · {url}\nОстановить сервер: Control + C", flush=True)
        if not options.no_open:
            urls = [url]
            subprocess.run(["open", *urls], check=False)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
