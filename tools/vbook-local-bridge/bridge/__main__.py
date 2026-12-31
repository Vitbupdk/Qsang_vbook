"""CLI entrypoint: python3 -m bridge --config config.json"""

from __future__ import annotations

import argparse
import logging
import signal
import sys
from pathlib import Path

from .config import load_config
from .server import create_server


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="vBook Local HTTP Translation Bridge")
    parser.add_argument("--config", default=None, help="Path to config.json")
    parser.add_argument("--host", default=None, help="Override bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=None, help="Override bind port (default: 18765)")
    parser.add_argument("--db-path", default=None, help="Override SQLite db path")
    parser.add_argument("--log-level", default="INFO", help="Logging level")
    args = parser.parse_args(argv)

    logging.basicConfig(
        level=getattr(logging, args.log_level.upper(), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        stream=sys.stdout,
    )
    logger = logging.getLogger("vbook_bridge")

    cfg_path: Path | None = None
    if args.config:
        cfg_path = Path(args.config)
    else:
        for candidate in (Path("config.json"), Path("config.example.json")):
            if candidate.exists():
                cfg_path = candidate
                break

    config = load_config(
        cfg_path,
        host=args.host,
        port=args.port,
        db_path=args.db_path,
    )
    host = str(config.server["host"])
    port = int(config.server["port"])
    if host == "0.0.0.0" and not str(config.server.get("auth_token") or ""):
        logger.warning(
            "Binding to 0.0.0.0 without auth_token is insecure; set server.auth_token in config.json."
        )

    server = create_server(config, host=host, port=port)
    actual_host, actual_port = server.server_address[:2]
    logger.info(
        "vBook Local Bridge listening on http://%s:%s (config=%s, db=%s, default=%s)",
        actual_host,
        actual_port,
        str(cfg_path) if cfg_path else "defaults",
        str(config.db_path),
        config.translation.get("default_profile"),
    )

    def _shutdown(signum: int, _frame: object) -> None:
        logger.info("Received signal %s, shutting down...", signum)
        raise KeyboardInterrupt

    signal.signal(signal.SIGTERM, _shutdown)
    signal.signal(signal.SIGINT, _shutdown)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
        server.storage.close()
        logger.info("Bridge stopped.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
