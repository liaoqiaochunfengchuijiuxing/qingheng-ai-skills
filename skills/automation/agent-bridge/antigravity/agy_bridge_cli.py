#!/usr/bin/env python3
"""
agent-bridge / antigravity — 零依赖 Python 3.9+ Agent 侧协作 CLI

核心命令：
  sync      同步本机 Antigravity ConversationService 凭据给运行中的桥接服务端（仅存私有目录）
  watch     通道 A 热值守：阻塞监听外部派发事件，收到后合批输出 JSON 并 exit 0 唤醒当前活会话
  activity  广播 Agent 实时工作状态与进度到外部网页/终端
  done      推送跨刷新持久化完工提醒到外部网页（常驻卡片 + 状态灯 + 标签页前缀）
  dispatch  从任意脚本 / IM 机器人 / Cron 向桥接器派发一条外部事件
  status    查看桥接器公共状态、通道模式与最新事件游标
"""

from __future__ import annotations

import argparse
import json
import os
import secrets
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def configure_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            try:
                stream.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def default_data_dir() -> Path:
    env_dir = os.environ.get("AGENT_BRIDGE_DATA_DIR", "").strip()
    if env_dir:
        return Path(env_dir).resolve()
    return (Path.cwd() / ".agent-bridge").resolve()


def _read_json(path: Path, default: Any) -> Any:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default() if callable(default) else default


def _write_json_atomic(path: Path, obj: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f".tmp.{os.getpid()}.{secrets.token_hex(3)}")
    text = json.dumps(obj, ensure_ascii=False, indent=2) + "\n"
    tmp.write_text(text, encoding="utf-8")
    try:
        tmp.replace(path)
    except OSError:
        path.write_text(text, encoding="utf-8")
        try:
            tmp.unlink()
        except OSError:
            pass


def resolve_connection(args: argparse.Namespace) -> tuple[str, str, str, Path]:
    data_dir = Path(args.data_dir).resolve() if getattr(args, "data_dir", "") else default_data_dir()
    rt = _read_json(data_dir / "runtime.json", dict)
    url = (
        getattr(args, "url", "")
        or os.environ.get("AGENT_BRIDGE_URL", "")
        or str(rt.get("url", ""))
    ).strip().rstrip("/")
    token = (
        getattr(args, "token", "")
        or os.environ.get("AGENT_BRIDGE_TOKEN", "")
        or str(rt.get("token", ""))
    ).strip()
    prefix = (
        getattr(args, "prefix", "")
        or os.environ.get("AGENT_BRIDGE_PREFIX", "")
        or str(rt.get("prefix", "/api/bridge"))
    ).strip()
    if not prefix.startswith("/"):
        prefix = "/" + prefix
    prefix = prefix.rstrip("/")
    return url, token, prefix, data_dir


def _is_local_or_private(url: str) -> bool:
    try:
        host = (urllib.parse.urlparse(url).hostname or "").lower()
    except Exception:
        return False
    if host in ("127.0.0.1", "localhost", "::1") or host.endswith(".local"):
        return True
    parts = host.split(".")
    if len(parts) == 4 and all(p.isdigit() for p in parts):
        a, b = int(parts[0]), int(parts[1])
        if a == 10 or (a == 192 and b == 168) or (a == 172 and 16 <= b <= 31) or (a == 100 and 64 <= b <= 127):
            return True
    return False


def http_json(
    method: str,
    url: str,
    token: str = "",
    payload: dict[str, Any] | None = None,
    timeout: float = 8.0,
) -> tuple[bool, Any]:
    headers: dict[str, str] = {"Accept": "application/json"}
    if token:
        headers["x-bridge-token"] = token
    data_bytes = None
    if payload is not None:
        data_bytes = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json; charset=utf-8"
    req = urllib.request.Request(url, data=data_bytes, headers=headers, method=method.upper())
    opener = (
        urllib.request.build_opener(urllib.request.ProxyHandler({}))
        if _is_local_or_private(url)
        else urllib.request.build_opener()
    )
    try:
        with opener.open(req, timeout=timeout) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return True, (json.loads(raw) if raw.strip() else {})
    except urllib.error.HTTPError as exc:
        body = ""
        try:
            body = exc.read().decode("utf-8", errors="replace")
        except Exception:
            pass
        return False, {"status": exc.code, "error": body or str(exc)}
    except Exception as exc:
        return False, {"error": str(exc)}


def read_local_events_after(data_dir: Path, after_seq: int = 0) -> tuple[int, list[dict[str, Any]]]:
    ev_path = data_dir / "events.ndjson"
    if not ev_path.is_file():
        return 0, []
    latest_seq = 0
    events: list[dict[str, Any]] = []
    try:
        for line in ev_path.read_text(encoding="utf-8", errors="replace").splitlines():
            s = line.strip()
            if not s:
                continue
            try:
                obj = json.loads(s)
            except Exception:
                continue
            seq = int(obj.get("seq", 0) or 0)
            if seq > latest_seq:
                latest_seq = seq
            if seq > after_seq:
                events.append(obj)
    except Exception:
        pass
    return latest_seq, events


def save_activity_local(data_dir: Path, patch: dict[str, Any]) -> dict[str, Any]:
    act_path = data_dir / "activity.json"
    cur = _read_json(act_path, lambda: {"history": []})
    ts = now_iso()
    nxt = {**cur, **patch, "updatedAt": ts}
    entry = {
        "state": nxt.get("state", "idle"),
        "agent": nxt.get("agent", "Antigravity"),
        "target": nxt.get("target", ""),
        "message": nxt.get("message", ""),
        "at": ts,
    }
    nxt["history"] = [entry, *(cur.get("history") or [])][:30]
    _write_json_atomic(act_path, nxt)
    return nxt


def sync_bridge_env(url: str, token: str, prefix: str, data_dir: Path) -> tuple[bool, Any]:
    ls_addr = os.environ.get("ANTIGRAVITY_LS_ADDRESS", "").strip()
    csrf = os.environ.get("ANTIGRAVITY_CSRF_TOKEN", "").strip()
    project_id = os.environ.get("ANTIGRAVITY_PROJECT_ID", "").strip()
    conv_id = os.environ.get("ANTIGRAVITY_CONVERSATION_ID", "").strip()

    if not any([ls_addr, csrf, project_id, conv_id]):
        return False, {"reason": "当前环境未检测到 ANTIGRAVITY_* 变量"}

    # 始终先写本地私有文件（严禁打印明文 csrf）
    cfg_path = data_dir / "agy_bridge.json"
    cur = _read_json(cfg_path, dict)
    saved = {
        "lsAddress": ls_addr or cur.get("lsAddress", ""),
        "csrfToken": csrf or cur.get("csrfToken", ""),
        "projectId": project_id or cur.get("projectId", ""),
        "conversationId": conv_id or cur.get("conversationId", ""),
        "updatedAt": now_iso(),
    }
    _write_json_atomic(cfg_path, saved)

    if not url:
        return True, {"localOnly": True, "hasSessionService": bool(saved["lsAddress"] and saved["csrfToken"])}

    return http_json(
        "POST",
        f"{url}{prefix}/agent/sync",
        token=token,
        payload={
            "lsAddress": saved["lsAddress"],
            "csrfToken": saved["csrfToken"],
            "projectId": saved["projectId"],
            "conversationId": saved["conversationId"],
        },
        timeout=5.0,
    )


# ---------------- CLI 子命令 ----------------
def cmd_sync(args: argparse.Namespace) -> int:
    url, token, prefix, data_dir = resolve_connection(args)
    ok, data = sync_bridge_env(url, token, prefix, data_dir)
    if ok:
        print(json.dumps({"ok": True, "bridge": (data or {}).get("bridge", data)}, ensure_ascii=False, indent=2))
        return 0
    print(json.dumps({"ok": False, "detail": data}, ensure_ascii=False, indent=2))
    return 1


def cmd_status(args: argparse.Namespace) -> int:
    url, token, prefix, data_dir = resolve_connection(args)
    if url:
        ok, data = http_json("GET", f"{url}{prefix}/status", token=token, timeout=5.0)
        if ok:
            print(json.dumps(data, ensure_ascii=False, indent=2))
            return 0
    latest_seq, _ = read_local_events_after(data_dir, sys.maxsize)
    act = _read_json(data_dir / "activity.json", dict)
    print(json.dumps({
        "mode": "offline",
        "serverReachable": False,
        "dataDir": str(data_dir),
        "latestSeq": latest_seq,
        "lastCompletion": act.get("lastCompletion"),
    }, ensure_ascii=False, indent=2))
    return 0


def cmd_watch(args: argparse.Namespace) -> int:
    url, token, prefix, data_dir = resolve_connection(args)
    # 顺手刷新 Antigravity 凭据，确保通道 B 始终可用
    sync_bridge_env(url, token, prefix, data_dir)

    watcher_id = f"agy_watch_{os.getpid()}_{secrets.token_hex(3)}"
    conv_id = os.environ.get("ANTIGRAVITY_CONVERSATION_ID", "").strip()

    def fetch_events(after: int, wait_ms: int) -> tuple[bool, int, list[dict[str, Any]]]:
        nonlocal url, token, prefix
        # 若服务重启导致端口/token 变更，自动热读取最新 runtime.json
        if not getattr(args, "url", "") and not os.environ.get("AGENT_BRIDGE_URL", ""):
            rt = _read_json(data_dir / "runtime.json", dict)
            if rt.get("url"):
                url = str(rt["url"]).rstrip("/")
            if rt.get("token"):
                token = str(rt["token"]).strip()
            if rt.get("prefix"):
                prefix = "/" + str(rt["prefix"]).strip("/")
        if not url:
            return False, 0, []
        qs = urllib.parse.urlencode({
            "after": str(after),
            "waitMs": str(wait_ms),
            "watcherId": watcher_id,
            "conversationId": conv_id,
        })
        ok, data = http_json(
            "GET",
            f"{url}{prefix}/agent/events?{qs}",
            token=token,
            timeout=max(8.0, (wait_ms / 1000.0) + 6.0),
        )
        if ok and isinstance(data, dict):
            return True, int(data.get("latestSeq", 0) or 0), list(data.get("events") or [])
        return False, 0, []

    if args.baseline:
        ok, latest, _ = fetch_events(sys.maxsize, 0)
        if not ok:
            latest, _ = read_local_events_after(data_dir, sys.maxsize)
        print(json.dumps({"event": "baseline", "latestSeq": latest}, ensure_ascii=False))
        return 0

    if args.after_seq is not None:
        after_seq = max(0, int(args.after_seq))
    else:
        ok, latest, _ = fetch_events(sys.maxsize, 0)
        if not ok:
            latest, _ = read_local_events_after(data_dir, sys.maxsize)
        after_seq = latest

    deadline = time.monotonic() + max(5, int(args.timeout))
    coalesce_sec = max(0.0, float(args.coalesce_ms) / 1000.0)

    while True:
        remaining = deadline - time.monotonic()
        if remaining <= 0:
            ok, latest, _ = fetch_events(sys.maxsize, 0)
            if not ok:
                latest, _ = read_local_events_after(data_dir, sys.maxsize)
            print(json.dumps({
                "event": "timeout",
                "afterSeq": after_seq,
                "newMaxSeq": max(after_seq, latest),
                "count": 0,
                "events": [],
            }, ensure_ascii=False))
            return 0

        wait_ms = int(min(25000, max(1000, remaining * 1000)))
        ok, latest_seq, events = fetch_events(after_seq, wait_ms)
        if not ok:
            # 服务端暂时离线或正在重启时降级扫描本地 events.ndjson，不退出也不空转
            latest_seq, events = read_local_events_after(data_dir, after_seq)
            if not events:
                time.sleep(min(0.6, max(0.1, deadline - time.monotonic())))
                continue

        if events:
            # 短暂合批防抖，把用户 500ms 内连点的多条派发一次合并交给 Agent
            if coalesce_sec > 0:
                time.sleep(coalesce_sec)
                ok2, l2, e2 = fetch_events(after_seq, 0)
                if ok2 and e2:
                    events = e2
                    latest_seq = max(latest_seq, l2)
                else:
                    l3, e3 = read_local_events_after(data_dir, after_seq)
                    if e3:
                        events = e3
                        latest_seq = max(latest_seq, l3)

            new_max = max([latest_seq] + [int(e.get("seq", 0) or 0) for e in events])
            print(json.dumps({
                "event": "bridge_dispatch",
                "afterSeq": after_seq,
                "newMaxSeq": new_max,
                "count": len(events),
                "events": events,
            }, ensure_ascii=False, indent=2))
            return 0


def cmd_activity(args: argparse.Namespace) -> int:
    url, token, prefix, data_dir = resolve_connection(args)
    payload = {
        "state": args.state,
        "agent": args.agent,
        "target": args.target or "",
        "message": args.message,
    }
    save_activity_local(data_dir, payload)
    pushed = False
    if url:
        pushed, _ = http_json("POST", f"{url}{prefix}/agent/activity", token=token, payload=payload, timeout=5.0)
    print(f"[OK] Agent 状态已更新：{args.state} — {args.message}" + ("（已实时推送至外部端）" if pushed else ""))
    return 0


def cmd_done(args: argparse.Namespace) -> int:
    url, token, prefix, data_dir = resolve_connection(args)
    meta: dict[str, Any] = {}
    if args.meta_json:
        try:
            meta = json.loads(args.meta_json)
        except Exception as exc:
            raise SystemExit(f"--meta-json 解析失败：{exc}") from exc

    payload = {
        "taskId": args.task_id or "",
        "conversationId": os.environ.get("ANTIGRAVITY_CONVERSATION_ID", "").strip(),
        "title": args.title or "",
        "target": args.target or "",
        "summary": args.summary,
        "actionLabel": args.action_label or "",
        "actionUrl": args.action_url or "",
        "meta": meta,
    }
    completion = {
        "id": f"cmp_{int(time.time() * 1000)}_{secrets.token_hex(3)}",
        **payload,
        "completedAt": now_iso(),
        "acknowledged": False,
    }
    save_activity_local(data_dir, {
        "state": "idle",
        "target": payload["target"],
        "message": f"已完成：{args.summary}",
        "lastCompletion": completion,
    })

    pushed = False
    if url:
        pushed, _ = http_json("POST", f"{url}{prefix}/agent/complete", token=token, payload=payload, timeout=5.0)
    print(f"[OK] 已发送完工提醒：{args.summary}" + ("（已实时推送至外部网页）" if pushed else "（已写入本地持久化状态）"))
    return 0


def cmd_dispatch(args: argparse.Namespace) -> int:
    url, token, prefix, data_dir = resolve_connection(args)
    meta: dict[str, Any] = {}
    if args.meta_json:
        try:
            meta = json.loads(args.meta_json)
        except Exception as exc:
            raise SystemExit(f"--meta-json 解析失败：{exc}") from exc

    payload = {
        "kind": args.kind,
        "source": args.source,
        "delivery": args.delivery,
        "title": args.title or "",
        "instruction": args.instruction,
        "target": args.target or "",
        "metadata": meta,
    }
    if not url:
        raise SystemExit(f"未发现运行中的桥接服务（检查 --url 或 {data_dir / 'runtime.json'}）")
    ok, data = http_json("POST", f"{url}{prefix}/dispatch", token=token, payload=payload, timeout=10.0)
    print(json.dumps(data, ensure_ascii=False, indent=2))
    return 0 if ok else 1


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(description="agent-bridge / antigravity 通用双向协作 CLI")
    common = argparse.ArgumentParser(add_help=False)
    common.add_argument("--data-dir", default="", help="桥接数据目录（默认 ./.agent-bridge 或 AGENT_BRIDGE_DATA_DIR）")
    common.add_argument("--url", default="", help="显式指定桥接服务 URL（默认自动读 runtime.json）")
    common.add_argument("--token", default="", help="显式指定 x-bridge-token（默认自动读 runtime.json）")
    common.add_argument("--prefix", default="", help="显式指定 API 路由前缀（默认 /api/bridge）")

    sub = ap.add_subparsers(dest="cmd", required=True)

    p_sync = sub.add_parser("sync", parents=[common], help="同步本机 Antigravity 凭据以启用通道 B")
    p_sync.set_defaults(func=cmd_sync)

    p_st = sub.add_parser("status", parents=[common], help="查看桥接器当前通道状态与最新游标")
    p_st.set_defaults(func=cmd_status)

    p_w = sub.add_parser("watch", parents=[common], help="通道 A 热值守：阻塞监听事件，收到即退出唤醒当前会话")
    p_w.add_argument("--baseline", action="store_true", help="仅查询当前最新 seq 游标")
    p_w.add_argument("--after-seq", type=int, default=None, help="仅监听大于该 seq 的新事件")
    p_w.add_argument("--timeout", type=int, default=7200, help="最长等待秒数（默认 7200 秒 = 2 小时）")
    p_w.add_argument("--coalesce-ms", type=int, default=500, help="收到事件后的合批防抖毫秒数（默认 500ms）")
    p_w.set_defaults(func=cmd_watch)

    p_act = sub.add_parser("activity", parents=[common], help="向外部工作台广播 Agent 实时进度")
    p_act.add_argument("--state", choices=["idle", "working", "writing", "auditing", "revising", "planning"], default="working")
    p_act.add_argument("--agent", default="Antigravity")
    p_act.add_argument("--target", default="", help="可选：当前处理的文件/页面/任务对象")
    p_act.add_argument("--message", required=True, help="简明状态文案")
    p_act.set_defaults(func=cmd_activity)

    p_done = sub.add_parser("done", parents=[common], help="向外部网页推送持久化完工提醒卡片")
    p_done.add_argument("--summary", required=True, help="简明完工结论，直接展示在完工卡片上")
    p_done.add_argument("--title", default="", help="可选：完工任务标题")
    p_done.add_argument("--target", default="", help="可选：目标对象/文件路径")
    p_done.add_argument("--task-id", default="", help="可选：对应派发任务的 taskId")
    p_done.add_argument("--action-label", default="", help="可选：主按钮文案（如「查看此次 Diff」）")
    p_done.add_argument("--action-url", default="", help="可选：主按钮跳转地址或前端锚点")
    p_done.add_argument("--meta-json", default="", help="可选：透传给前端 onAction 回调的 JSON 扩展元数据")
    p_done.set_defaults(func=cmd_done)

    p_disp = sub.add_parser("dispatch", parents=[common], help="从外部脚本/IM/Cron 派发一条指令到桥接器")
    p_disp.add_argument("--instruction", required=True, help="指令正文")
    p_disp.add_argument("--title", default="", help="可选：简短标题")
    p_disp.add_argument("--kind", default="custom", help="任务类型标签")
    p_disp.add_argument("--source", default="cli", help="来源渠道（如 wechat / feishu / webhook / shortcuts）")
    p_disp.add_argument("--target", default="", help="可选：目标对象/路径")
    p_disp.add_argument("--delivery", choices=["auto", "current", "new_session"], default="auto")
    p_disp.add_argument("--meta-json", default="", help="可选：附加 JSON 元数据")
    p_disp.set_defaults(func=cmd_dispatch)

    return ap


def main() -> int:
    configure_stdio()
    parser = build_parser()
    args = parser.parse_args()
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
