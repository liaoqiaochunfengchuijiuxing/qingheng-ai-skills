#!/usr/bin/env python3
"""检查记忆目录（MEMORY.md 索引加一组 Markdown 文件）。除了 backup 会新建备份目录，其余只读。

  memory_check.py check  <记忆目录>
  memory_check.py backup <记忆目录>
  memory_check.py lost   <记忆目录> <备份目录>
  memory_check.py drift  <记忆目录> <项目>      接手时用：状态文件写完之后，代码又变了什么
"""
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

INDEX = "MEMORY.md"
HARD_BYTES, HARD_LINES = 25_000, 200   # 超过的部分新对话读不到
SOFT_BYTES, LINE_BYTES = 20_000, 300
STATUS_BYTES = 8_192
ENTRY = re.compile(r"^- \[(?P<title>[^\]]+)\]\((?P<file>[^)]+\.md)\)(?: — (?P<hook>.*))?$")

STAMP = re.compile(r"`((?:[~/]|[A-Za-z]:[\\/])[^`]+)`\s+(\S+)@([0-9a-f]{7,40})\b")

# 一眼就能认出的密钥
SECRETS = [
    ("私钥", re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----")),
    ("GitHub 令牌", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})")),
    ("API 密钥", re.compile(r"\b(?:sk-[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|AIza[A-Za-z0-9_-]{30,}|xox[abprs]-[A-Za-z0-9-]{10,})")),
    ("JWT", re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")),
    ("带密码的地址", re.compile(r"\b[a-z][a-z0-9+]*://[^\s/:@`]+:[^\s/@`]{3,}@")),
]
# 写着“密码：xxx”这类，要人看一眼才知道是不是
MAYBE_SECRET = re.compile(
    r"(?:密码|口令|令牌|密钥|验证码|救援码|password|passwd|token|secret|api[_-]?key)[\"'`]?\s*(?:[:：=]|是|为)\s*[\"'`]?"
    r"(?=[A-Za-z0-9+/_!@#$%^&*.-]*\d)(?=[A-Za-z0-9+/_!@#$%^&*.-]*[A-Za-z])[A-Za-z0-9+/_!@#$%^&*.-]{8,}", re.I)


def read(path):
    return path.read_text(encoding="utf-8")


def topics(mem):
    return {p.name: read(p) for p in sorted(mem.glob("*.md")) if p.name != INDEX}


def worklines(text):
    """状态文件里的各条工作线：(标题, 内容)。"""
    parts = re.split(r"^(#{2,3}) (.+)$", text, flags=re.M)
    return [(parts[i + 1].strip(), parts[i + 2]) for i in range(1, len(parts), 3) if parts[i] == "###"]


def check(mem):
    must, should = [], []
    index, files = read(mem / INDEX), topics(mem)
    size, lines = len(index.encode()), index.splitlines()
    if size > HARD_BYTES or len(lines) > HARD_LINES:
        must.append(f"索引 {size} 字节、{len(lines)} 行，超过上限（{HARD_BYTES} 字节 / {HARD_LINES} 行）")
    elif size > SOFT_BYTES:
        should.append(f"索引 {size} 字节，超过建议的 {SOFT_BYTES}")

    listed = []
    for number, line in enumerate(lines, 1):
        if not line.startswith("- "):
            continue
        entry = ENTRY.match(line)
        if not entry:
            must.append(f"第 {number} 行格式不对：{line[:50]}")
            continue
        listed.append(entry["file"])
        if not entry["hook"]:
            should.append(f"第 {number} 行没有说明：{entry['file']}")
        if len(line.encode()) > LINE_BYTES:
            should.append(f"第 {number} 行 {len(line.encode())} 字节，超过 {LINE_BYTES}：{entry['title']}")

    must += [f"索引指向不存在的文件：{f}" for f in listed if f not in files]
    must += [f"文件没有列进索引：{f}" for f in files if f not in listed]
    must += [f"索引里重复：{f}" for f in sorted({f for f in listed if listed.count(f) > 1})]

    names = {Path(f).stem for f in files}
    heads = {}
    for name, text in files.items():
        parts = text.split("---", 2)
        heads[name] = head = parts[1] if text.startswith("---") and len(parts) == 3 else ""
        for field in ("name", "description", "type"):
            if not re.search(rf"^\s*{field}:\s*\S", head, re.M):
                must.append(f"{name} 开头缺 {field}")
        found = re.search(r"^name:\s*(.+)$", head, re.M)
        if found:
            names.add(found[1].strip())
        if name.startswith("status-") and len(text.encode()) > STATUS_BYTES:
            should.append(f"{name} {len(text.encode())} 字节，状态文件应在 {STATUS_BYTES} 以内")
    for name, text in files.items():
        for link in sorted(set(re.findall(r"\[\[([^\]]+)\]\]", text))):
            if link not in names:
                should.append(f"{name} 里的 [[{link}]] 还没有对应的记忆")

        if name.startswith("status-"):
            for title, body in worklines(text):
                if "已完成" not in title and not (STAMP.search(body) or re.search(r"代码：\s*无", body)):
                    should.append(f"{name} 的“{title}”没写“代码”那一行，接手时没法比对")
    for name, text in {INDEX: index, **files}.items():
        for number, line in enumerate(text.splitlines(), 1):
            kinds = [kind for kind, pattern in SECRETS if pattern.search(line)]
            if kinds:
                must.append(f"{name} 第 {number} 行像是{'、'.join(kinds)}")
            elif MAYBE_SECRET.search(line):
                should.append(f"{name} 第 {number} 行可能写了密码或令牌，看一眼")

    print(f"索引 {size} 字节、{len(lines)} 行、{len(listed)} 条；记忆文件 {len(files)} 个")
    for label, items in (("必须改", must), ("建议改", should)):
        print(f"{label}：{len(items)}")
        for item in items:
            print("  -", item)
    return 1 if must else 0


def backup(mem):
    target = mem.with_name(f"{mem.name}-backup-{time.strftime('%Y%m%d-%H%M%S')}")
    shutil.copytree(mem, target)
    print(target)
    return 0


def lost(mem, old):
    """旧索引里的编号、路径、日期、版本号，有哪些在现在的整个记忆里都找不到。"""
    now = "\n".join([read(mem / INDEX), *topics(mem).values()])
    missing = 0
    for line in read(old / INDEX).splitlines():
        entry = ENTRY.match(line)
        if not entry or not entry["hook"]:
            continue
        words = re.findall(r"[A-Za-z0-9][A-Za-z0-9._/\\:@#*-]{2,}|\d+(?:\.\d+)?%?", entry["hook"])
        gone = sorted({w.strip(".:-/*") for w in words if w.strip(".:-/*") not in now})
        if gone:
            missing += len(gone)
            print(f"{entry['file']}：{'、'.join(gone)}")
    print(f"找不到的共 {missing} 处")
    return 1 if missing else 0


def git(repo, *args):
    done = subprocess.run(["git", "--no-optional-locks", "-C", str(repo), *args], capture_output=True, encoding="utf-8", errors="replace")
    return done.stdout.rstrip("\n") if done.returncode == 0 else None


def show(label, lines, limit=8):
    print(f"  {label}：{len(lines)}")
    for line in lines[:limit]:
        print("   ", line)
    if len(lines) > limit:
        print(f"    ……还有 {len(lines) - limit} 条")


def drift(mem, project):
    status = mem / f"status-{project.removeprefix('status-').removesuffix('.md')}.md"
    if not status.is_file():
        have = sorted(p.stem.removeprefix("status-") for p in mem.glob("status-*.md"))
        print(f"没有 {status.name}；现有的项目：{'、'.join(have) or '无'}")
        return 2
    if not shutil.which("git"):
        print("这台电脑没装 git，没法比对代码版本，要自己核对")
        return 2
    changed = False
    for title, body in worklines(read(status)):
        print(f"## {title}")
        stamps = STAMP.findall(body)
        if not stamps and "已完成" not in title:
            print("  不涉及代码" if re.search(r"代码：\s*无", body) else "  没有记代码版本，要自己核对")
        for where, branch, sha in stamps:
            repo = Path(where).expanduser()
            print(f"  {where} 记录时在 {branch}@{sha}")
            head = git(repo, "rev-parse", "--short", "HEAD")
            if head is None:
                print("  这台电脑上没有这个仓库")
                changed = True
                continue
            if git(repo, "cat-file", "-e", f"{sha}^{{commit}}") is None:
                print("  仓库里找不到记录的提交：历史可能改写过，或者提交在别的电脑上")
                changed = True
                continue
            now = git(repo, "branch", "--show-current") or "（不在任何分支上）"
            if now != branch:
                print(f"  现在在 {now}@{head}，不是记录的分支")
                changed = True
            tip = branch if git(repo, "rev-parse", "--verify", "--quiet", f"refs/heads/{branch}") else "HEAD"
            if git(repo, "merge-base", "--is-ancestor", sha, tip) is None:
                print(f"  记录的提交已经不在 {tip} 的历史里：可能回退或改写过")
                changed = True
            new = (git(repo, "log", "--format=%h %ad %s", "--date=format:%m-%d %H:%M", f"{sha}..{tip}") or "").splitlines()
            dirty = (git(repo, "status", "--short") or "").splitlines()
            changed = changed or bool(new)
            show("之后的新提交", new)
            show("没提交的改动", dirty)
    print("代码有变化，动手前先看上面的不同" if changed else "记录的提交之后没有新提交")
    return 1 if changed else 0


def main(argv):
    commands = {"check": (check, 1), "backup": (backup, 1), "lost": (lost, 2), "drift": (drift, 2)}
    if len(argv) < 2 or argv[1] not in commands or len(argv) - 2 != commands[argv[1]][1]:
        print(__doc__)
        return 2
    args = [Path(a).expanduser() for a in argv[2:]]
    if argv[1] == "drift":
        args[1] = argv[3]
    for d in args:
        if isinstance(d, Path) and not (d / INDEX).is_file():
            print(f"{d} 里没有 {INDEX}")
            return 2
    return commands[argv[1]][0](*args)


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")
    sys.exit(main(sys.argv))
