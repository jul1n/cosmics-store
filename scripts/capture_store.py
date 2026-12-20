#!/usr/bin/env python3
"""
Cosmics Store — Real PC & Mobile Screenshot Capture + Frugal Harness Audit
Generates lightweight JPEG/WebP screenshots (PC 1280x800, Mobile 390x844)
and measures real transfer size, third-party hosts, and mobile overflow.
"""

import json
import sys
import time
from datetime import date
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
STORE_PATH = ROOT / "data" / "store.json"
OUT_DIR = ROOT / "assets" / "screenshots"
REPORT_PATH = ROOT / "data" / "captures-report.json"


def launch_browser(p):
    for kwargs in (
        {"headless": True},
        {"headless": True, "channel": "chrome"},
        {"headless": True, "channel": "msedge"},
    ):
        try:
            return p.chromium.launch(**kwargs)
        except Exception:
            continue
    raise RuntimeError("Impossible de lancer Chromium/Chrome/Edge via Playwright.")


def capture_viewport(browser, url, out_path, width, height, is_mobile=False):
    context = browser.new_context(
        viewport={"width": width, "height": height},
        device_scale_factor=1.5 if is_mobile else 1,
        is_mobile=is_mobile,
        has_touch=is_mobile,
        locale="fr-FR",
    )
    page = context.new_page()

    origin_host = urlparse(url).hostname or ""
    total_bytes = 0
    third_party_hosts = set()
    req_count = 0

    def on_response(resp):
        nonlocal total_bytes, req_count
        req_count += 1
        try:
            h = urlparse(resp.url).hostname or ""
            if h and h != origin_host and not h.endswith("." + origin_host):
                third_party_hosts.add(h)
            cl = resp.headers.get("content-length")
            if cl and cl.isdigit():
                total_bytes += int(cl)
            else:
                body = resp.body()
                total_bytes += len(body)
        except Exception:
            pass

    page.on("response", on_response)

    status = None
    error = None
    overflow_px = 0

    try:
        resp = page.goto(url, wait_until="networkidle", timeout=25000)
        status = resp.status if resp else None
        # Short settle wait for fonts, maps, or canvas
        page.wait_for_timeout(1200)
        overflow_px = page.evaluate(
            "() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)"
        )
        if out_path is not None:
            raw_png = page.screenshot(type="png", full_page=False)
            from io import BytesIO
            from PIL import Image
            with Image.open(BytesIO(raw_png)) as im:
                im.save(out_path, "WEBP", quality=78, method=6)
    except Exception as exc:
        error = str(exc)
        if out_path is not None:
            try:
                raw_png = page.screenshot(type="png", full_page=False)
                from io import BytesIO
                from PIL import Image
                with Image.open(BytesIO(raw_png)) as im:
                    im.save(out_path, "WEBP", quality=75, method=4)
            except Exception:
                pass
    finally:
        context.close()

    return {
        "status": status,
        "error": error,
        "requests": req_count,
        "transferredKb": round(total_bytes / 1024, 1),
        "thirdPartyHosts": sorted(third_party_hosts),
        "overflowPx": overflow_px,
        "fileKb": round(out_path.stat().st_size / 1024, 1) if (out_path and out_path.exists()) else 0,
    }


def main():
    import sys
    metrics_only = "--metrics-only" in sys.argv
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    store = json.loads(STORE_PATH.read_text(encoding="utf-8"))
    today = date.today().isoformat()
    report = {"capturedAt": today, "apps": {}}

    with sync_playwright() as p:
        browser = launch_browser(p)
        try:
            for app in store["apps"]:
                app_id = app["id"]
                url = app["liveUrl"]
                print(f"[capture] {app_id} -> {url}", flush=True)

                pc_file = None if metrics_only else OUT_DIR / f"{app_id}-pc.webp"
                mob_file = None if metrics_only else OUT_DIR / f"{app_id}-mobile.webp"

                pc_res = capture_viewport(browser, url, pc_file, 1280, 800, is_mobile=False)
                mob_res = capture_viewport(browser, url, mob_file, 390, 844, is_mobile=True)

                report["apps"][app_id] = {"url": url, "pc": pc_res, "mobile": mob_res}

                if not metrics_only and pc_file and mob_file and pc_file.exists() and mob_file.exists():
                    app["screenshots"] = {
                        "pc": f"../assets/screenshots/{app_id}-pc.webp",
                        "mobile": f"../assets/screenshots/{app_id}-mobile.webp",
                        "capturedAt": today,
                    }
                if pc_res["status"]:
                    app["harness"]["measured"] = {
                        "capturedAt": today,
                        "pcTransferredKb": pc_res["transferredKb"],
                        "pcRequests": pc_res["requests"],
                        "thirdPartyHostCount": len(pc_res["thirdPartyHosts"]),
                        "mobileOverflowPx": mob_res["overflowPx"],
                        "httpStatus": pc_res["status"],
                    }
                print(
                    f"   PC: status={pc_res['status']} {pc_res['transferredKb']}KB ({pc_res['fileKb']}KB img) | "
                    f"Mobile: overflow={mob_res['overflowPx']}px ({mob_res['fileKb']}KB img)",
                    flush=True,
                )
        finally:
            browser.close()

    STORE_PATH.write_text(json.dumps(store, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    REPORT_PATH.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nTerminé ! Rapport écrit dans {REPORT_PATH}", flush=True)


if __name__ == "__main__":
    main()
